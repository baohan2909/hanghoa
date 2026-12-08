import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { sb } from '../lib/supabase.js';
import { useApp } from '../App.jsx';
import { Sel } from '../lib/ui.jsx';
import { IcSearch, IcRefresh, IcAlert, IcCheck, IcClock, IcTruck, IcBox, IcMoRong, IcGuiLen, IcTeam } from '../lib/icons.jsx';
import OdooDon from './OdooDon.jsx';
import TonKho from './TonKho.jsx';
import { BanTinTheoDoi } from '../lib/BanTin.jsx';
import TheBar from '../lib/TheBar.jsx';
import { SUPABASE_URL, SUPABASE_ANON } from '../config.js';

/* ============================================================================
   PHÒNG ĐIỀU HÀNH — NEW - 3.182.0: LÀM LẠI TOÀN BỘ GIAO DIỆN theo hệ thiết kế SÁNG của app
   Anh chê bản v4 (v3.116): tự che kín màn (position fixed, che menu trái), đầu trang navy riêng, màu xanh dương lạ,
   thanh thẻ riêng → không đồng bộ menu, màu sắc, lại xấu. Bản này:
     · Nằm TRONG khung app như mọi màn khác — menu trái giữ nguyên, không còn nút "Thoát".
     · Đầu trang = .cmdbar chuẩn (gradient navy→teal + bong bóng) · thanh thẻ = TheBar 1 hàng (giống Online / TikTok Shop).
     · Thẻ số = .odn-k (số to màu magenta, chữ đơn cách), khung = trắng bo 12px viền --line, bảng = .odn-bang (bấm tiêu đề = sắp xếp),
       nút chọn = .tss-seg (đang chọn nền #1E5F63), chip = .odn-chip, ngăn chi tiết cửa hàng = ngăn phải .bh-ct như Báo cáo hàng hoá.
     · 5 bậc sức khoẻ dùng đúng bảng màu app: Khỏe #1E5F63 · Ổn định #3FB6A8 · Theo dõi #CBA45A · Cảnh báo #D9822B · Nguy kịch #D6006C.
   Số liệu + cách tính GIỮ NGUYÊN: fn_dieu_hanh_tong / _ch / _ma_tong / _ma_ch (SQL 159 — cache, đã loại thu hồi + phụ kiện)
     + fn_dh_luong (phiếu điều chuyển từ Odoo) + fn_odoo_tong_quan (đơn app tạo trên Odoo) + Edge Function dieu-hanh-lam-moi (tính lại).
============================================================================ */

export const BAC = (d) =>
  d >= 90 ? { h: 1, ten: 'Khỏe', mau: '#1E5F63' } :
  d >= 75 ? { h: 2, ten: 'Ổn định', mau: '#3FB6A8' } :
  d >= 55 ? { h: 3, ten: 'Theo dõi', mau: '#CBA45A' } :
  d >= 35 ? { h: 4, ten: 'Cảnh báo', mau: '#D9822B' } :
            { h: 5, ten: 'Nguy kịch', mau: '#D6006C' };
const MAU_BAC = { 1: '#1E5F63', 2: '#3FB6A8', 3: '#CBA45A', 4: '#D9822B', 5: '#D6006C' };
const TEN_BAC = { 1: ['Khỏe', '≥ 90 điểm'], 2: ['Ổn định', '75–89'], 3: ['Theo dõi', '55–74'], 4: ['Cảnh báo', '35–54'], 5: ['Nguy kịch', '< 35'] };

const fmtNgay = (s) => (s ? String(s).slice(8, 10) + '/' + String(s).slice(5, 7) : '—');
const fmtSo = (n) => (n == null || n === '' ? '—' : Number(n).toLocaleString('vi-VN'));
const tbNgay = (n, d) => { const v = (Number(n) || 0) / Math.max(1, d); return v >= 10 ? Math.round(v).toLocaleString('vi-VN') : v.toLocaleString('vi-VN', { maximumFractionDigits: 1 }); };
const gioPhut = (s) => (s ? new Date(s).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) : '—');
const khoangCach = (a, b) => {
  if (a?.lat == null || b?.lat == null) return null;
  const R = 6371, r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s)));
};
// 4 trụ điểm — ưu tiên số máy chủ (SQL 159), thiếu thì ước tính (giữ nguyên công thức cũ)
const truDiem = (c) => ([
  { ten: 'Tồn kho / định mức', ts: '35%', v: c.diem_ton ?? c.ton_dat },
  { ten: 'Hết hàng', ts: '25%', v: c.diem_het ?? Math.max(0, 100 - (c.so_het || 0) * 8 - (c.ngay_het_lau || 0) * 3) },
  { ten: 'Kỷ luật lịch đề nghị', ts: '20%', v: c.diem_lich ?? (c.tuan_thu != null ? Math.max(0, Math.min(100, c.tuan_thu - (c.tre_lich || 0) * 10)) : null) },
  { ten: 'Chất lượng đề nghị', ts: '20%', v: c.diem_cldn ?? ({ A: 92, B: 77, C: 62, D: 45 }[c.cldn] ?? null) },
]);
const viecLam = (c) => {
  const v = [];
  if (c.so_het > 0) v.push({ loai: 'chuyen', txt: `Điều chuyển ${c.so_het} mã đang hết` + (c.ngay_het_lau ? ` — lâu nhất ${c.ngay_het_lau} ngày` : '') });
  if (c.ton_dat != null && c.ton_dat < 60 && c.sl_thieu > 0) v.push({ loai: 'bosung', txt: `Bổ sung ${fmtSo(c.sl_thieu)} SP — mới đạt ${c.ton_dat}% định mức` });
  if (c.bo_lich) v.push({ loai: 'nhac', txt: 'Nhắc gửi đề nghị — đang bỏ lịch kỳ này' });
  else if (c.tre_lich > 0) v.push({ loai: 'nhac', txt: `Nhắc kỷ luật — ${c.tre_lich} lần gửi trễ trong 30 ngày` });
  if (!v.length) v.push({ loai: 'ok', txt: 'Ổn định — không cần can thiệp' });
  return v;
};
const CHIP_VIEC = { chuyen: 'do', bosung: 'vang', nhac: 'vang', ok: 'ok', sx: 'do' };
// Luồng phiếu điều chuyển (fn_dh_luong)
const LUONG = [
  ['nhap', 'Chờ gửi duyệt', 'quá 1 ngày'], ['cho_duyet', 'Chờ duyệt', 'quá 1 ngày'], ['cho_xuat', 'Chờ xuất kho', 'quá 2 ngày'],
  ['dang_giao', 'Đang giao', 'quá 3 ngày từ lúc xuất'], ['da_nhan', 'Cửa hàng đã nhận', ''],
];
const TEN_LUONG = Object.fromEntries(LUONG.map(([k, t]) => [k, t]));
const MAU_LUONG = ['#A7B0BF', '#CBA45A', '#D9822B', '#3FB6A8', '#1E5F63'];
const SO_NGAY_LUONG = 14;

/* ================== MÀN CHÍNH ================== */
export default function PhongDieuHanh() {
  const { user, baoToast } = useApp();
  const [tab, setTab] = useState(() => { try { return localStorage.getItem('pdh_tab') || 'tq'; } catch { return 'tq'; } });
  const [ds, setDs] = useState(null);
  const [dsMa, setDsMa] = useState(null);
  const [luong, setLuong] = useState(null);
  const [odoo, setOdoo] = useState(null);
  const [loiTai, setLoiTai] = useState(null);
  const [capNhat, setCapNhat] = useState(null);
  const [chon, setChon] = useState(null);
  const [hoMa, setHoMa] = useState(null);
  const [locCH, setLocCH] = useState({ kv: null, nhom: 'ALL', bac: null, boLich: false, q: '', ghim: false });
  const [locMa, setLocMa] = useState({ q: '', sx: false });
  const [locDc, setLocDc] = useState({ buoc: '', kho: '', q: '' });
  const [odooNhom, setOdooNhom] = useState('');
  const [view, setView] = useState(() => { try { const v = localStorage.getItem('pdh_view'); return ['bang', 'the', 'kv'].includes(v) ? v : 'bang'; } catch { return 'bang'; } });
  const [sort, setSort] = useState({ key: 'diem', dir: 'asc' });
  const [ghim, setGhim] = useState(() => { try { return new Set(JSON.parse(localStorage.getItem('nd2_ghim')) || []); } catch { return new Set(); } });
  const [tv, setTv] = useState(false);
  const [pal, setPal] = useState(false);
  const [gio, setGio] = useState(new Date());

  useEffect(() => { window.scrollTo?.({ top: 0 }); }, [tab]);
  useEffect(() => { try { localStorage.setItem('pdh_tab', tab); } catch { /* */ } }, [tab]);
  useEffect(() => { try { localStorage.setItem('pdh_view', view); } catch { /* */ } }, [view]);
  useEffect(() => { try { localStorage.setItem('nd2_ghim', JSON.stringify([...ghim])); } catch { /* */ } }, [ghim]);
  useEffect(() => { const t = setInterval(() => setGio(new Date()), 30000); return () => clearInterval(t); }, []);
  useEffect(() => {
    const h = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPal(true); } };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  }, []);
  // Trình chiếu: toàn màn hình + tự chuyển thẻ mỗi 15 giây
  useEffect(() => {
    if (!tv) return undefined;
    document.documentElement.requestFullscreen?.().catch(() => {});
    const VONG = ['tq', 'ch', 'dc', 'viec'];
    const id = setInterval(() => setTab((c) => VONG[(VONG.indexOf(c) + 1) % VONG.length]), 15000);
    const thoat = () => { if (!document.fullscreenElement) setTv(false); };
    document.addEventListener('fullscreenchange', thoat);
    return () => { clearInterval(id); document.removeEventListener('fullscreenchange', thoat); if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {}); };
  }, [tv]);

  const taiDs = useCallback(async () => {
    setLoiTai(null);
    try {
      const { data, error } = await sb.rpc('fn_dieu_hanh_tong', { p_token: user.token });
      if (error) throw new Error('[' + (error.code || '?') + '] ' + (error.message || 'RPC lỗi'));
      if (!Array.isArray(data)) throw new Error('Hàm trả về không phải mảng');
      if (!data.length) throw new Error('Chưa có dữ liệu trong cache — bấm "Tính lại số liệu"');
      setDs(data);
      try { const { data: cc } = await sb.from('dieu_hanh_cache').select('cap_nhat').eq('id', 1).single(); if (cc?.cap_nhat) setCapNhat(cc.cap_nhat); } catch { /* bỏ qua */ }
    } catch (e) { setDs(null); setLoiTai(e.message || String(e)); }
  }, [user.token]);
  const taiPhu = useCallback(async () => {
    const [m, l, o] = await Promise.all([
      sb.rpc('fn_dieu_hanh_ma_tong', { p_token: user.token }),
      sb.rpc('fn_dh_luong', { p_token: user.token, p_ngay: SO_NGAY_LUONG }),
      sb.rpc('fn_odoo_tong_quan', { p_token: user.token, p_loc: {} }),
    ]);
    setDsMa(!m.error && Array.isArray(m.data) ? m.data : []);
    setLuong(l.error ? { loi: l.error.message } : l.data);
    setOdoo(o.error ? { loi: o.error.message } : o.data);
  }, [user.token]);
  useEffect(() => { taiDs(); taiPhu(); }, [taiDs, taiPhu]);
  const lamMoi = () => { setDsMa(null); setLuong(null); setOdoo(null); taiDs(); taiPhu(); baoToast('Đã tải lại số liệu'); };

  // Số liệu cửa hàng là bản TÍNH SẴN (cache): cũ > 60 phút → nút "Tính lại số liệu" nổi bật; cũ > 3 giờ → tự tính lại 1 lần (Điều phối / Quản trị)
  const coQuyenTinh = user.vai_tro === 'ADMIN' || user.vai_tro === 'DIEU_PHOI';
  const tuoiPhut = capNhat ? Math.round((gio.getTime() - new Date(capNhat).getTime()) / 60000) : null;
  const [dangTinh, setDangTinh] = useState(false);
  const daTuTinh = useRef(false);
  const tinhLai = useCallback(async (tuDong = false) => {
    if (dangTinh) return;
    setDangTinh(true);
    try {
      const r = await fetch(SUPABASE_URL + '/functions/v1/dieu-hanh-lam-moi', { method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${SUPABASE_ANON}`, apikey: SUPABASE_ANON },
        body: JSON.stringify({ token: user.token }) });
      const j = await r.json().catch(() => ({ ok: false, loi: 'HTTP ' + r.status }));
      if (!j.ok) throw new Error(j.loi || 'Không tính lại được');
      await taiDs(); setDsMa(null); taiPhu();
      baoToast(j.bo_qua ? 'Số liệu vừa được tính lại — đã tải bản mới nhất' : `Đã tính lại số liệu ${j.ch?.so_ch ?? ''} cửa hàng · ${j.ma?.so_ma ?? ''} mã`);
    } catch (e) { if (!tuDong) baoToast('Tính lại số liệu lỗi: ' + (e.message || e)); }
    setDangTinh(false);
  }, [dangTinh, user.token, taiDs, taiPhu, baoToast]);
  useEffect(() => {
    if (!daTuTinh.current && coQuyenTinh && tuoiPhut != null && tuoiPhut > 180) { daTuTinh.current = true; tinhLai(true); }
  }, [tuoiPhut, coQuyenTinh, tinhLai]);

  /* ---- thống kê (giữ nguyên cách tính) ---- */
  const locCoBan = useMemo(() => (ds || []).filter((c) => (!locCH.kv || c.khu_vuc === locCH.kv) && (locCH.nhom === 'ALL' || String(c.nhom_ch) === locCH.nhom)), [ds, locCH.kv, locCH.nhom]);
  const tk = useMemo(() => {
    const g = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }; let thieu = 0, bo = 0, tong = 0, chHet = 0, maHet = 0;
    (ds || []).forEach((c) => { g[BAC(c.diem).h]++; thieu += c.sl_thieu || 0; bo += c.bo_lich ? 1 : 0; tong += c.diem; maHet += c.so_het || 0; if ((c.so_het || 0) > 0) chHet++; });
    const n = (ds || []).length;
    return { g, thieu, chHet, maHet, bo, tb: n ? Math.round(tong / n) : 0, n };
  }, [ds]);
  const dsKV = useMemo(() => {
    const m = {};
    (ds || []).forEach((c) => {
      if (!c.khu_vuc) return;
      const x = (m[c.khu_vuc] = m[c.khu_vuc] || { ten: c.khu_vuc, n: 0, sum: 0, yeu: 0, nguy: 0, canh: 0, thieu: 0, het: 0, chHet: 0 });
      const h = BAC(c.diem).h;
      x.n++; x.sum += c.diem; if (c.diem < 55) x.yeu++; if (h === 5) x.nguy++; if (h === 4) x.canh++;
      x.thieu += c.sl_thieu || 0; x.het += c.so_het || 0; if ((c.so_het || 0) > 0) x.chHet++;
    });
    return Object.values(m).map((x) => ({ ...x, tb: Math.round(x.sum / x.n) })).sort((a, b) => a.tb - b.tb);
  }, [ds]);
  const maSX = useMemo(() => (dsMa || []).filter((m) => !m.so_ch_con).sort((a, b) => b.so_ch_het - a.so_ch_het), [dsMa]);
  const maDC = useMemo(() => (dsMa || []).filter((m) => m.so_ch_het >= 2 && m.so_ch_con > 0).sort((a, b) => b.so_ch_het - a.so_ch_het), [dsMa]);
  const chNhac = useMemo(() => (ds || []).filter((c) => c.bo_lich || c.tre_lich > 0).sort((a, b) => (b.bo_lich - a.bo_lich) || (b.tre_lich || 0) - (a.tre_lich || 0)), [ds]);
  const chBS = useMemo(() => (ds || []).filter((c) => c.ton_dat != null && c.ton_dat < 50 && c.sl_thieu > 0).sort((a, b) => (b.sl_thieu || 0) - (a.sl_thieu || 0)), [ds]);
  const soViec = maSX.length + maDC.length + chNhac.length + chBS.length;

  /* ---- mở chi tiết ---- */
  const moHoSo = async (c) => {
    setChon({ ...c, ds_het: null, lich_su_xin: null, lich_toi: null });
    try {
      const { data, error } = await sb.rpc('fn_dieu_hanh_ch', { p_token: user.token, p_ma_ch: c.ma_ch });
      if (error) throw new Error('[' + (error.code || '?') + '] ' + (error.message || 'RPC lỗi'));
      if (!data) throw new Error('Hàm trả về null');
      const arr = (x) => (Array.isArray(x) ? x : (x ? [x] : []));
      setChon((p) => (p && p.ma_ch === c.ma_ch ? { ...p, ...data, ds_het: arr(data.ds_het), lich_su_xin: arr(data.lich_su_xin), lich_toi: arr(data.lich_toi) } : p));
    } catch (e) {
      setChon((p) => (p && p.ma_ch === c.ma_ch ? { ...p, _loi: e.message || String(e), ds_het: [], lich_su_xin: [], lich_toi: [] } : p));
    }
  };
  const moMa = async (m) => {
    setHoMa({ ...m, ds_het: [], ds_con: [], chonHet: null, _load: true });
    try {
      const { data, error } = await sb.rpc('fn_dieu_hanh_ma_ch', { p_token: user.token, p_barcode: m.barcode });
      if (error) throw new Error('[' + (error.code || '?') + '] ' + (error.message || 'RPC lỗi'));
      const arr = (x) => (Array.isArray(x) ? x : []);
      const d = data || {};
      setHoMa((p) => (p && p.barcode === m.barcode ? { ...p, ...d, ds_het: arr(d.ds_het), ds_con: arr(d.ds_con), _load: false } : p));
    } catch (e) { setHoMa((p) => (p && p.barcode === m.barcode ? { ...p, _load: false, _loi: e.message || String(e) } : p)); }
  };
  const copyText = async (t, msg) => {
    try { await navigator.clipboard.writeText(t); baoToast(msg); }
    catch { try { const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); baoToast(msg); } catch { baoToast('Trình duyệt chặn sao chép'); } }
  };
  const bcCH = (c) => {
    const b = BAC(c.diem);
    const dong = [
      `BÁO CÁO CỬA HÀNG — ${c.ten} (${c.ma_ch})`, `${c.khu_vuc} · Nhóm ${c.nhom_ch} · ${b.ten} ${c.diem} điểm`, 'Việc cần làm:',
      ...viecLam(c).map((v) => `• ${v.txt}`),
      `Mã đang hết: ${fmtSo(c.so_ma_het ?? c.so_het)} · SL thiếu định mức: ${fmtSo(c.sl_thieu)}`,
      `Tồn: ${fmtSo(c.tong_ton)}${c.so_ma_ton != null ? ` (${c.so_ma_ton} mã)` : ''}${c.gia_tri_ton != null ? ` · Giá trị tồn: ${fmtSo(c.gia_tri_ton)}đ` : ''}`,
      `Tuân thủ lịch: ${c.tuan_thu != null ? c.tuan_thu + '%' : '—'} · CLDN: ${c.cldn || '—'} · Xin cuối: ${fmtNgay(c.xin_cuoi)}`,
    ];
    if (Array.isArray(c.ds_het) && c.ds_het.length) {
      dong.push(`Sản phẩm đang hết (${c.ds_het.length}):`);
      c.ds_het.slice(0, 10).forEach((m) => dong.push(`• ${m.ma}${m.gia ? ` · ${fmtSo(m.gia)}đ` : ''} · hết ${m.so_ngay} ngày`));
      if (c.ds_het.length > 10) dong.push(`… và ${c.ds_het.length - 10} mã khác`);
    }
    dong.push(`(Phòng điều hành · ${gio.toLocaleString('vi-VN')})`);
    copyText(dong.join('\n'), 'Đã chép báo cáo cửa hàng — dán vào Zalo/Telegram');
  };
  const bcViec = () => {
    const kk = (tt, arr, fm) => (arr.length ? [`${tt} (${arr.length}):`, ...arr.slice(0, 10).map(fm), ...(arr.length > 10 ? [`… và ${arr.length - 10} mục khác`] : [])] : []);
    copyText([
      `VIỆC CẦN XỬ LÝ — Phòng điều hành (${gio.toLocaleString('vi-VN')})`,
      ...kk('Cần sản xuất / nhập', maSX, (m) => `• ${m.ma} — hết ở ${m.so_ch_het} CH, không nơi nào còn`),
      ...kk('Điều chuyển giữa cửa hàng', maDC, (m) => `• ${m.ma} — ${m.so_ch_het} CH hết · ${m.so_ch_con} CH còn (tồn ${fmtSo(m.tong_ton_con)})`),
      ...kk('Nhắc kỷ luật đề nghị', chNhac, (c) => `• ${c.ten} (${c.ma_ch}) — ${c.bo_lich ? 'bỏ lịch kỳ này' : c.tre_lich + ' lần trễ'}`),
      ...kk('Bổ sung tồn gấp', chBS, (c) => `• ${c.ten} (${c.ma_ch}) — thiếu ${fmtSo(c.sl_thieu)} SP, đạt ${c.ton_dat}%`),
    ].join('\n'), 'Đã chép danh sách việc');
  };

  /* ---- điều hướng từ Tổng quan ---- */
  const diToi = {
    ch: (loc) => { setLocCH((l) => ({ ...l, kv: null, bac: null, boLich: false, q: '', ghim: false, ...loc })); setTab('ch'); },
    ma: (loc) => { setLocMa((l) => ({ ...l, ...loc })); setTab('ma'); },
    dc: (loc) => { setLocDc((l) => ({ ...l, buoc: '', kho: '', q: '', ...loc })); setTab('dc'); },
    odoo: (nhom) => { setOdooNhom(nhom || ''); setTab('odoo'); },
    viec: () => setTab('viec'),
  };
  const odooCan = odoo?.dem?.can_xu_ly || 0;
  const cuQua = tuoiPhut != null && tuoiPhut > 60;

  return (
    <>
      <div className="cmdbar dh-cmd">
        <div className="dh-cmd-chu">
          <h1>Phòng điều hành</h1>
          <div className="sub">Cửa hàng · mã hàng · luồng điều chuyển · đơn Odoo — mở ra là biết đang vướng ở đâu, bấm là tới việc cần làm.</div>
        </div>
        <div className="dh-cmd-nut">
          <button className="dh-nut-trang" onClick={() => setPal(true)} title="Tìm nhanh cửa hàng / mã hàng"><IcSearch /> Tìm nhanh <kbd>Ctrl K</kbd></button>
          {coQuyenTinh && <button className={'dh-nut-trang' + (cuQua ? ' noi' : '')} disabled={dangTinh} onClick={() => tinhLai(false)} title="Tính lại số liệu cửa hàng & mã hàng ở máy chủ (~5 giây)">
            <IcClock /> {dangTinh ? 'Đang tính…' : 'Tính lại số liệu'}</button>}
          <button className="dh-nut-trang vuong" onClick={lamMoi} title="Tải lại số liệu"><IcRefresh /></button>
          <button className={'dh-nut-trang vuong' + (tv ? ' on' : '')} onClick={() => setTv(!tv)} title="Trình chiếu toàn màn hình — tự chuyển thẻ mỗi 15 giây"><IcMoRong /></button>
        </div>
      </div>

      <div className="odn tts bo dh">
        <div className="dh-moi">
          <span className={cuQua ? 'cu' : ''}><i />Cửa hàng & mã hàng: <b>{capNhat ? gioPhut(capNhat) : '…'}</b>{cuQua && <em>đã cũ {tuoiPhut > 1440 ? Math.round(tuoiPhut / 1440) + ' ngày' : Math.round(tuoiPhut / 60) + ' giờ'}</em>}</span>
          <span><i />Điều chuyển (Odoo): <b>{luong?.dck_luc ? gioPhut(luong.dck_luc) : '…'}</b></span>
          <span><i />Đơn Odoo đối chiếu: <b>{odoo?.dong_bo?.luc ? gioPhut(odoo.dong_bo.luc) : '…'}</b></span>
          <span className="phu">Đã loại hàng thu hồi và phụ kiện khỏi thống kê cửa hàng</span>
        </div>

        <TheBar nhan="Mục phòng điều hành" chon={tab} doi={setTab}
          ds={[['tq', 'Tổng quan'], ['ch', 'Cửa hàng', ds?.length || null], ['ma', 'Mã hàng', dsMa?.length || null], ['ton', 'Tồn khả dụng'],
            ['dc', 'Điều chuyển', luong?.so_qua_han || null, 'canh'], ['odoo', 'Đơn Odoo', odooCan || null, 'canh'], ['xn', 'Xác nhận đọc'], ['viec', 'Việc cần làm', soViec || null, 'canh']]} />

        {!ds && loiTai ? (
          <div className="odn-bao do dh-loi"><IcAlert /><div><b>Chưa nạp được số liệu cửa hàng</b><p>{loiTai}</p></div>
            <button className="odn-nut-phu" onClick={() => { taiDs(); taiPhu(); }}>Thử lại</button></div>
        ) : !ds ? (
          <div className="dh-cho"><span /><span /><span /><span /><span /><span className="dai" /><span className="dai" /><p>Đang mở phòng điều hành…</p></div>
        ) : tab === 'tq' ? (
          <TongQuan tk={tk} dsKV={dsKV} luong={luong} odoo={odoo} ds={ds} maSX={maSX} maDC={maDC} chNhac={chNhac} gio={gio}
            diToi={diToi} moHoSo={moHoSo} moMa={moMa} />
        ) : tab === 'ch' ? (
          <TabCuaHang ds={ds} locCoBan={locCoBan} tk={tk} dsKV={dsKV} loc={locCH} setLoc={setLocCH} view={view} setView={setView}
            sort={sort} setSort={setSort} ghim={ghim} setGhim={setGhim} moHoSo={moHoSo} chon={chon} />
        ) : tab === 'ma' ? (
          <TabMa dsMa={dsMa} loc={locMa} setLoc={setLocMa} moMa={moMa} />
        ) : tab === 'dc' ? (
          <TabDieuChuyen luong={luong} loc={locDc} setLoc={setLocDc} />
        ) : tab === 'odoo' ? (
          <div className="dh-nhung"><OdooDon nhung key={'odoo-' + odooNhom} locDau={odooNhom} /></div>
        ) : tab === 'ton' ? (
          <div className="dh-nhung"><TonKho nhung /></div>
        ) : tab === 'xn' ? (
          <div className="dh-nhung"><BanTinTheoDoi user={user} baoToast={baoToast} nhung /></div>
        ) : (
          <TabViec maSX={maSX} maDC={maDC} chNhac={chNhac} chBS={chBS} dangTaiMa={dsMa == null} moHoSo={moHoSo} moMa={moMa} bcViec={bcViec} />
        )}
      </div>

      {chon && <NganCH c={chon} dong={() => setChon(null)} bcCH={bcCH} />}
      {hoMa && <HopMa hoMa={hoMa} setHoMa={setHoMa} />}
      {pal && <TimNhanh ds={ds} dsMa={dsMa} dong={() => setPal(false)} chonCH={(c) => { setPal(false); moHoSo(c); }} chonMa={(m) => { setPal(false); moMa(m); }} />}
    </>
  );
}

/* ---------- khung trắng có tiêu đề (dùng chung trong màn) ---------- */
function Khoi({ tieu, phu, them, children, cls = '' }) {
  return (
    <section className={'dh-khoi ' + cls}>
      {(tieu || phu || them) && <div className="dh-khoi-dau"><h2>{tieu}</h2>{phu && <span>{phu}</span>}{them}</div>}
      {children}
    </section>
  );
}

/* ================== TỔNG QUAN ================== */
function TongQuan({ tk, dsKV, luong, odoo, ds, maSX, maDC, chNhac, gio, diToi, moHoSo, moMa }) {
  const lb = luong?.buoc || {};
  const dangXuLy = ['nhap', 'cho_duyet', 'cho_xuat', 'dang_giao'].reduce((s, k) => s + (lb[k]?.phieu || 0), 0);
  const tongPhieu = LUONG.reduce((s, [k]) => s + (lb[k]?.phieu || 0), 0);
  const odooCan = odoo?.dem?.can_xu_ly || 0;
  const canChuY = tk.g[4] + tk.g[5];
  const nguyKich = useMemo(() => (ds || []).filter((c) => BAC(c.diem).h === 5).sort((a, b) => a.diem - b.diem), [ds]);

  // Hàng đợi ưu tiên: mức 3 nghiêm trọng · 2 cần chú ý · 1 theo dõi
  const hangDoi = useMemo(() => {
    const v = [];
    if (odooCan > 0) v.push({ m: 3, ic: IcGuiLen, t: `${odooCan} phiếu Odoo cần xử lý`, c: [odoo.dem.loi && `${odoo.dem.loi} gửi lỗi`, odoo.dem.qua_han && `${odoo.dem.qua_han} quá hạn`, odoo.dem.da_giao_cho_nhan && `${odoo.dem.da_giao_cho_nhan} đã giao chưa nhận`, odoo.dem.chua_thay && `${odoo.dem.chua_thay} chưa thấy trên Odoo`].filter(Boolean).join(' · ') || 'Xem từng đơn', nut: 'Mở đơn', go: () => diToi.odoo('can_xu_ly') });
    const kho0 = (luong?.theo_kho || [])[0];
    if (lb.cho_xuat?.qua_han) v.push({ m: lb.cho_xuat.qua_han >= 20 ? 3 : 2, ic: IcBox, t: `${lb.cho_xuat.qua_han} phiếu chờ xuất kho quá 2 ngày`, c: kho0 ? `Nhiều nhất kho ${kho0.kho} (${kho0.qua_han} phiếu quá hạn)` : '', nut: 'Xem phiếu', go: () => diToi.dc({ buoc: 'cho_xuat' }) });
    if (lb.dang_giao?.qua_han) v.push({ m: 2, ic: IcTruck, t: `${lb.dang_giao.qua_han} phiếu đã xuất quá 3 ngày chưa nhận`, c: 'Kiểm tra vận chuyển, nhắc cửa hàng xác nhận nhận hàng', nut: 'Xem phiếu', go: () => diToi.dc({ buoc: 'dang_giao' }) });
    if (lb.nhap?.qua_han) v.push({ m: 2, ic: IcClock, t: `${lb.nhap.qua_han} phiếu nằm nháp quá 1 ngày`, c: 'Phiếu "Yêu cầu điều chuyển" chưa được gửi duyệt trên Odoo', nut: 'Xem phiếu', go: () => diToi.dc({ buoc: 'nhap' }) });
    nguyKich.slice(0, 3).forEach((c) => v.push({ m: 3, ic: IcAlert, t: `${c.ten} nguy kịch — ${c.diem} điểm`, c: viecLam(c)[0].txt, nut: 'Mở', go: () => moHoSo(c) }));
    if (nguyKich.length > 3) v.push({ m: 3, ic: IcAlert, t: `Còn ${nguyKich.length - 3} cửa hàng nguy kịch khác`, c: 'Lọc toàn bộ cửa hàng nguy kịch', nut: 'Xem', go: () => diToi.ch({ bac: 5 }) });
    if (maSX.length) v.push({ m: 2, ic: IcBox, t: `${maSX.length} mã hết mà không cửa hàng nào còn`, c: `Cần sản xuất / nhập — nhiều nhất ${maSX[0].ma} (hết ở ${maSX[0].so_ch_het} CH)`, nut: 'Xem mã', go: () => diToi.ma({ sx: true }) });
    if (maDC.length) v.push({ m: 1, ic: IcTruck, t: `${maDC.length} mã nên điều chuyển giữa cửa hàng`, c: `Ví dụ ${maDC[0].ma}: ${maDC[0].so_ch_het} CH hết, ${maDC[0].so_ch_con} CH còn`, nut: 'Xem việc', go: () => diToi.viec() });
    if (tk.bo) v.push({ m: 1, ic: IcTeam, t: `${tk.bo} cửa hàng bỏ lịch đề nghị kỳ này`, c: chNhac[0] ? `Ví dụ ${chNhac[0].ten}` : '', nut: 'Lọc', go: () => diToi.ch({ boLich: true }) });
    return v.sort((a, b) => b.m - a.m);
  }, [odoo, odooCan, luong, lb, nguyKich, maSX, maDC, tk.bo, chNhac, diToi, moHoSo]);

  const [moHet, setMoHet] = useState(false);
  const nang = hangDoi.filter((x) => x.m >= 3).length;
  const tomTat = hangDoi.filter((x) => x.m >= 2).slice(0, 3).map((x) => x.t);
  const b = BAC(tk.tb);

  return (
    <div className="dh-tq">
      {/* 1. Tình hình lúc này */}
      <section className={'dh-tinh-hinh' + (nang ? ' nang' : tomTat.length ? ' chu-y' : ' on-dinh')}>
        <span className="dh-th-ic">{nang ? <IcAlert /> : tomTat.length ? <IcClock /> : <IcCheck />}</span>
        <div>
          <h2>Tình hình lúc {gio.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</h2>
          <p>{tomTat.length ? <>Cần ưu tiên: <b>{tomTat.join(' · ')}</b></> : 'Không có vấn đề nổi cộm — hệ thống đang vận hành bình thường.'}</p>
        </div>
      </section>

      {/* 2. Chỉ số chính */}
      <div className="odn-kpi dh-kpi">
        <button className="odn-k" onClick={() => diToi.ch({})}>
          <span>Sức khoẻ cửa hàng</span><b style={{ color: b.mau }}>{tk.tb}<small>/100</small></b><em><i className="dh-cham" style={{ background: b.mau }} />{b.ten} · {tk.n} cửa hàng</em></button>
        <button className={'odn-k' + (canChuY ? ' dh-xau' : '')} onClick={() => diToi.ch({ bac: tk.g[5] ? 5 : 4 })}>
          <span>Cửa hàng cần chú ý</span><b>{fmtSo(canChuY)}</b><em>{tk.g[5]} nguy kịch · {tk.g[4]} cảnh báo</em></button>
        <button className="odn-k" onClick={() => diToi.ch({})}>
          <span>Cửa hàng có mã hết</span><b>{fmtSo(tk.chHet)}</b><em>{fmtSo(tk.maHet)} lượt mã hết · thiếu {fmtSo(tk.thieu)} SP</em></button>
        <button className={'odn-k' + ((luong?.so_qua_han || 0) > 0 ? ' dh-xau' : '')} onClick={() => diToi.dc({})}>
          <span>Phiếu điều chuyển đang xử lý</span><b>{luong ? fmtSo(dangXuLy) : '…'}</b>
          <em>{luong ? `${fmtSo(luong.so_qua_han)} quá hạn · TB ${tbNgay(tongPhieu, SO_NGAY_LUONG)} phiếu/ngày` : 'đang tải'}</em></button>
        <button className={'odn-k' + (odooCan ? ' dh-xau' : '')} onClick={() => diToi.odoo(odooCan ? 'can_xu_ly' : '')}>
          <span>Đơn hàng Odoo · 30 ngày</span><b>{odoo ? fmtSo(odoo.tong) : '…'}</b>
          <em>{odoo ? (odooCan ? `${odooCan} cần xử lý` : 'không có sự cố') + ` · TB ${tbNgay(odoo.tong, 30)} đơn/ngày` : 'đang tải'}</em></button>
      </div>

      {/* 3. Luồng hàng */}
      <Khoi tieu="Luồng phiếu điều chuyển" phu={`${SO_NGAY_LUONG} ngày gần nhất · theo trạng thái trên Odoo · bấm từng chặng để xem phiếu`}>
        <ThanhLuong luong={luong} onChon={(k) => diToi.dc({ buoc: k })} />
      </Khoi>

      {/* 4. Hàng đợi + sức khoẻ */}
      <div className="dh-hai">
        <Khoi tieu="Cần xử lý ngay" phu={hangDoi.length ? `${hangDoi.length} mục · xếp theo mức độ` : ''}>
          {hangDoi.length ? (<>
            <ol className="dh-hd">
              {(moHet ? hangDoi : hangDoi.slice(0, 7)).map((x, i) => { const Ic = x.ic; return (
                <li key={i} className={'m' + x.m}>
                  <span className="ic"><Ic /></span>
                  <div><b>{x.t}</b>{x.c && <p>{x.c}</p>}</div>
                  <button className="odn-nut-phu" onClick={x.go}>{x.nut}</button>
                </li>
              ); })}
            </ol>
            {hangDoi.length > 7 && <button className="dh-xem-them" onClick={() => setMoHet((v) => !v)}>{moHet ? 'Thu gọn' : `Xem thêm ${hangDoi.length - 7} mục`}</button>}
          </>) : <div className="dh-yen"><IcCheck /> Không có việc khẩn — các chỉ số đang trong ngưỡng.</div>}
        </Khoi>

        <Khoi tieu="Sức khoẻ cửa hàng" phu={`${tk.n} cửa hàng đang hoạt động · bấm để lọc`}>
          <div className="dh-phan-bo">
            {[1, 2, 3, 4, 5].map((h) => tk.g[h] > 0 && (
              <button key={h} style={{ flexGrow: tk.g[h], background: MAU_BAC[h] }} title={`${TEN_BAC[h][0]}: ${tk.g[h]} cửa hàng`} onClick={() => diToi.ch({ bac: h })} />
            ))}
          </div>
          <div className="dh-chu-giai">
            {[1, 2, 3, 4, 5].map((h) => (
              <button key={h} onClick={() => diToi.ch({ bac: h })}><i style={{ background: MAU_BAC[h] }} />{TEN_BAC[h][0]}<b>{tk.g[h]}</b></button>
            ))}
          </div>
          <h3 className="dh-tieu-phu">Khu vực yếu nhất</h3>
          <div className="dh-kv">
            {dsKV.slice(0, 6).map((k) => (
              <button key={k.ten} onClick={() => diToi.ch({ kv: k.ten })}>
                <span className="t">{k.ten}</span>
                <span className="thanh"><i style={{ width: k.tb + '%', background: BAC(k.tb).mau }} /></span>
                <b style={{ color: BAC(k.tb).mau }}>{k.tb}</b>
                <em>{k.yeu ? `${k.yeu}/${k.n} yếu` : `${k.n} CH`}</em>
              </button>
            ))}
          </div>
        </Khoi>
      </div>

      {/* 5. Kho chậm + mã */}
      <div className="dh-hai">
        <Khoi tieu="Kho đang giữ phiếu" phu="chờ xuất · quá hạn · đang giao — bấm kho để xem phiếu">
          {!luong ? <div className="dh-mo">Đang tải…</div> : luong.loi ? <div className="dh-mo">Chưa đọc được dữ liệu điều chuyển: {luong.loi}</div>
            : (luong.theo_kho || []).length ? (
              <div className="odn-bang-khung trong"><table className="odn-bang dh-bang">
                <thead><tr><th>Kho</th><th className="g">Chờ xuất</th><th className="g">Quá hạn</th><th className="g">Đang giao</th></tr></thead>
                <tbody>{luong.theo_kho.map((k) => (
                  <tr key={k.kho} className="bam" onClick={() => diToi.dc({ kho: k.kho })}>
                    <td><b>{k.kho}</b></td><td className="g">{fmtSo(k.cho_xuat)}</td>
                    <td className="g">{k.qua_han ? <span className="odn-chip vang">{fmtSo(k.qua_han)}</span> : '—'}</td><td className="g">{fmtSo(k.dang_giao)}</td>
                  </tr>))}</tbody>
                <tfoot><tr><td>Tổng {luong.theo_kho.length} kho</td>
                  <td className="g">{fmtSo(luong.theo_kho.reduce((s, k) => s + (k.cho_xuat || 0), 0))}</td>
                  <td className="g">{fmtSo(luong.theo_kho.reduce((s, k) => s + (k.qua_han || 0), 0))}</td>
                  <td className="g">{fmtSo(luong.theo_kho.reduce((s, k) => s + (k.dang_giao || 0), 0))}</td></tr></tfoot>
              </table></div>
            ) : <div className="dh-yen"><IcCheck /> Không kho nào đang giữ phiếu.</div>}
        </Khoi>
        <Khoi tieu="Mã hàng cần xử lý" phu={maSX.length || maDC.length ? `${maSX.length} cần sản xuất · ${maDC.length} nên điều chuyển` : ''}>
          <div className="dh-ma-hai">
            <div><h3 className="dh-tieu-phu">Cần sản xuất / nhập</h3>
              {maSX.slice(0, 6).map((m) => <button key={m.barcode} className="dh-ma-i" onClick={() => moMa(m)}><b>{m.ma}</b><span className="odn-chip do">hết {m.so_ch_het} CH</span></button>)}
              {!maSX.length && <p className="dh-mo">Không có mã nào</p>}
              {maSX.length > 6 && <button className="dh-xem-them" onClick={() => diToi.ma({ sx: true })}>Xem đủ {maSX.length} mã</button>}</div>
            <div><h3 className="dh-tieu-phu">Nên điều chuyển</h3>
              {maDC.slice(0, 6).map((m) => <button key={m.barcode} className="dh-ma-i" onClick={() => moMa(m)}><b>{m.ma}</b><span className="odn-chip vang">{m.so_ch_het} hết · {m.so_ch_con} còn</span></button>)}
              {!maDC.length && <p className="dh-mo">Không có mã nào</p>}
              {maDC.length > 6 && <button className="dh-xem-them" onClick={() => diToi.viec()}>Xem đủ {maDC.length} mã</button>}</div>
          </div>
        </Khoi>
      </div>
    </div>
  );
}

/* Thanh luồng: một dải = toàn bộ phiếu, chia đoạn theo chặng; phần quá hạn gạch chéo */
function ThanhLuong({ luong, onChon, chon }) {
  const [hien, setHien] = useState(false);
  useEffect(() => { const id = requestAnimationFrame(() => setHien(true)); return () => cancelAnimationFrame(id); }, [luong]);
  if (!luong) return <div className="dh-luong cho"><span /></div>;
  if (luong.loi) return <div className="dh-mo">Chưa đọc được dữ liệu điều chuyển: {luong.loi}</div>;
  const b = luong.buoc || {};
  const tong = LUONG.reduce((s, [k]) => s + (b[k]?.phieu || 0), 0) || 1;
  return (
    <div className="dh-luong">
      <div className="dh-luong-dai">
        {LUONG.map(([k], i) => {
          const n = b[k]?.phieu || 0; if (!n) return null;
          const qh = b[k]?.qua_han || 0;
          return (
            <button key={k} className="d" style={{ width: hien ? (n / tong) * 100 + '%' : 0, background: MAU_LUONG[i] }} onClick={() => onChon(k)} title={`${TEN_LUONG[k]}: ${n} phiếu${qh ? ` · ${qh} quá hạn` : ''}`}>
              {qh > 0 && <i style={{ width: (qh / n) * 100 + '%' }} />}
            </button>
          );
        })}
      </div>
      <div className="dh-luong-chang">
        {LUONG.map(([k, t, nguong], i) => {
          const x = b[k] || {};
          return (
            <button key={k} className={'c' + (x.qua_han ? ' tre' : '') + (chon === k ? ' on' : '')} onClick={() => onChon(k)}>
              <span className="t"><i style={{ background: MAU_LUONG[i] }} />{t}</span>
              <b>{fmtSo(x.phieu || 0)}<small> phiếu</small></b>
              <em>{x.qua_han ? `${x.qua_han} ${nguong}` : x.phieu ? `${fmtSo(x.sl)} cái · ${x.ch} CH` : 'không có'}</em>
            </button>
          );
        })}
      </div>
      {(b.dung?.phieu || 0) > 0 && <p className="dh-luong-ghi">Ngoài luồng: {b.dung.phieu} phiếu bị huỷ / từ chối trên Odoo.</p>}
    </div>
  );
}

/* ================== CỬA HÀNG ================== */
function TabCuaHang({ ds, locCoBan, tk, dsKV, loc, setLoc, view, setView, sort, setSort, ghim, setGhim, moHoSo, chon }) {
  const dat = (o) => setLoc((l) => ({ ...l, ...o }));
  const dsLoc = useMemo(() => locCoBan.filter((c) => (!loc.bac || BAC(c.diem).h === loc.bac) && (!loc.boLich || c.bo_lich === 1)
    && (!loc.ghim || ghim.has(c.ma_ch)) && (!loc.q || (c.ten + ' ' + c.ma_ch).toLowerCase().includes(loc.q.toLowerCase()))), [locCoBan, loc, ghim]);
  const dsSort = useMemo(() => {
    const a = [...dsLoc]; const d = sort.dir === 'asc' ? 1 : -1;
    const get = { diem: (c) => c.diem, so_het: (c) => c.so_het || 0, sl_thieu: (c) => c.sl_thieu || 0, ton_dat: (c) => c.ton_dat ?? -1,
      tuan_thu: (c) => c.tuan_thu ?? -1, ten: (c) => c.ten, xin_cuoi: (c) => c.xin_cuoi || '', khu_vuc: (c) => c.khu_vuc || '' }[sort.key] || ((c) => c.diem);
    a.sort((x, y) => { const gx = get(x), gy = get(y); return (gx < gy ? -1 : gx > gy ? 1 : 0) * d; });
    return ghim.size ? [...a.filter((c) => ghim.has(c.ma_ch)), ...a.filter((c) => !ghim.has(c.ma_ch))] : a;
  }, [dsLoc, sort, ghim]);
  const bamCot = (key, dm) => setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: dm }));
  const th = (key, ten, dm, cls = '') => <th className={'sap ' + cls} onClick={() => bamCot(key, dm)}>{ten}{sort.key === key ? (sort.dir === 'asc' ? ' ↑' : ' ↓') : ''}</th>;
  const coLoc = loc.kv || loc.bac || loc.boLich || loc.q || loc.nhom !== 'ALL' || loc.ghim;
  const doiGhim = (ma) => setGhim((g) => { const n = new Set(g); if (n.has(ma)) n.delete(ma); else n.add(ma); return n; });
  const T = dsLoc.reduce((o, c) => ({ het: o.het + (c.so_het || 0), thieu: o.thieu + (c.sl_thieu || 0), diem: o.diem + c.diem }), { het: 0, thieu: 0, diem: 0 });

  return (
    <div className="dh-tab">
      <div className="odn-kpi dh-bac">
        {[5, 4, 3, 2, 1].map((h) => (
          <button key={h} className={'odn-k' + (loc.bac === h ? ' on' : '')} onClick={() => dat({ bac: loc.bac === h ? null : h })}>
            <span><i className="dh-cham" style={{ background: MAU_BAC[h] }} />{TEN_BAC[h][0]}</span><b>{tk.g[h]}</b><em>{TEN_BAC[h][1]}</em>
          </button>
        ))}
        <button className={'odn-k' + (loc.boLich ? ' on' : '')} onClick={() => dat({ boLich: !loc.boLich })}>
          <span><i className="dh-cham" style={{ background: '#CBA45A' }} />Bỏ lịch đề nghị</span><b>{tk.bo}</b><em>kỳ này</em></button>
      </div>
      <div className="odn-loc">
        <label className="odn-tim"><IcSearch /><input value={loc.q} onChange={(e) => dat({ q: e.target.value })} placeholder="Tìm tên hoặc mã cửa hàng…" /></label>
        <Sel value={loc.kv || ''} onChange={(v) => dat({ kv: v || null })} options={[{ value: '', label: 'Mọi khu vực' }, ...dsKV.map((k) => ({ value: k.ten, label: `${k.ten} · ${k.tb} điểm` }))]} />
        <Sel value={loc.nhom} onChange={(v) => dat({ nhom: v })} options={[{ value: 'ALL', label: 'Mọi nhóm' }, { value: '1', label: 'Nhóm 1' }, { value: '2', label: 'Nhóm 2' }, { value: '3', label: 'Nhóm 3' }]} />
        <div className="tss-seg">
          {[['bang', 'Bảng'], ['the', 'Thẻ'], ['kv', 'Khu vực']].map(([k, t]) => <button key={k} className={view === k ? 'on' : ''} onClick={() => setView(k)}>{t}</button>)}
        </div>
        <button className={'odn-nut-phu' + (loc.ghim ? ' dh-on' : '')} onClick={() => dat({ ghim: !loc.ghim })} title="Chỉ hiện cửa hàng đang theo dõi">★ Theo dõi {ghim.size}</button>
        {coLoc && <button className="odn-nut-phu" onClick={() => setLoc({ kv: null, nhom: 'ALL', bac: null, boLich: false, q: '', ghim: false })}>Bỏ lọc</button>}
        <span className="odn-phu dh-dem">{dsLoc.length}/{ds.length} cửa hàng</span>
      </div>

      {view === 'kv' ? (
        <div className="odn-bang-khung"><table className="odn-bang dh-bang">
          <thead><tr><th>Khu vực</th><th className="g">Cửa hàng</th><th className="g">Sức khoẻ TB</th><th className="g">Nguy kịch</th><th className="g">Cảnh báo</th><th className="g">CH có mã hết</th><th className="g">Mã hết</th><th className="g">SP thiếu</th></tr></thead>
          <tbody>{dsKV.map((k) => (
            <tr key={k.ten} className="bam" onClick={() => { dat({ kv: k.ten }); setView('bang'); }}>
              <td><b>{k.ten}</b><small>{k.yeu} cửa hàng dưới 55 điểm</small></td><td className="g">{k.n}</td>
              <td className="g"><span className="dh-diem" style={{ '--m': BAC(k.tb).mau }}>{k.tb}</span></td>
              <td className="g">{k.nguy ? <span className="odn-chip do">{k.nguy}</span> : '—'}</td><td className="g">{k.canh ? <span className="odn-chip vang">{k.canh}</span> : '—'}</td>
              <td className="g">{k.chHet || '—'}</td><td className="g">{fmtSo(k.het)}</td><td className="g">{fmtSo(k.thieu)}</td>
            </tr>))}</tbody>
          <tfoot><tr><td>Tổng {dsKV.length} khu vực</td><td className="g">{fmtSo(tk.n)}</td><td className="g">{tk.tb}</td><td className="g">{tk.g[5]}</td><td className="g">{tk.g[4]}</td>
            <td className="g">{fmtSo(tk.chHet)}</td><td className="g">{fmtSo(tk.maHet)}</td><td className="g">{fmtSo(tk.thieu)}</td></tr></tfoot>
        </table></div>
      ) : view === 'the' ? (
        <div className="dh-luoi">
          {dsSort.map((c) => { const b = BAC(c.diem); const v = viecLam(c)[0]; return (
            <article key={c.ma_ch} className={'dh-the' + (chon?.ma_ch === c.ma_ch ? ' on' : '') + (ghim.has(c.ma_ch) ? ' ghim' : '')} onClick={() => moHoSo(c)} style={{ '--m': b.mau }}>
              <div className="dau">
                <div><b>{c.ten}</b><span>{c.ma_ch} · {c.khu_vuc}</span></div>
                <span className="dh-diem lon" style={{ '--m': b.mau }}>{c.diem}</span>
              </div>
              <div className="chi">
                <span><b className={c.so_het ? 'xau' : ''}>{fmtSo(c.so_het)}</b>mã hết</span>
                <span><b>{fmtSo(c.sl_thieu)}</b>SL thiếu</span>
                <span><b>{fmtNgay(c.xin_cuoi)}</b>xin cuối</span>
              </div>
              <div className="dinh-muc"><span>Tồn đạt {c.ton_dat != null ? c.ton_dat + '%' : '—'} định mức</span><div><i style={{ width: Math.min(100, c.ton_dat || 0) + '%', background: b.mau }} /></div></div>
              <span className={'odn-chip ' + CHIP_VIEC[v.loai]}>{v.txt}</span>
              <button className={'dh-sao' + (ghim.has(c.ma_ch) ? ' on' : '')} onClick={(e) => { e.stopPropagation(); doiGhim(c.ma_ch); }} title="Ghim theo dõi — nổi lên đầu">★</button>
            </article>
          ); })}
          {!dsSort.length && <div className="dh-mo">Không có cửa hàng khớp bộ lọc.</div>}
        </div>
      ) : (
        <div className="odn-bang-khung"><table className="odn-bang dh-bang">
          <thead><tr>
            <th className="g dh-cot-sao" />
            {th('ten', 'Cửa hàng', 'asc')}{th('diem', 'Điểm', 'asc', 'g')}{th('ton_dat', 'Tồn / định mức', 'asc', 'g')}
            {th('so_het', 'Mã hết', 'desc', 'g')}{th('sl_thieu', 'SL thiếu', 'desc', 'g')}{th('tuan_thu', 'Tuân thủ lịch', 'asc', 'g')}
            {th('xin_cuoi', 'Xin cuối', 'asc', 'g')}<th>Việc cần làm</th>
          </tr></thead>
          <tbody>{dsSort.map((c) => { const b = BAC(c.diem); const v = viecLam(c)[0]; return (
            <tr key={c.ma_ch} className={'bam' + (chon?.ma_ch === c.ma_ch ? ' on' : '')} onClick={() => moHoSo(c)}>
              <td className="g"><button className={'dh-sao' + (ghim.has(c.ma_ch) ? ' on' : '')} onClick={(e) => { e.stopPropagation(); doiGhim(c.ma_ch); }} title="Ghim theo dõi — nổi lên đầu">★</button></td>
              <td><b>{c.ten}</b><small>{c.ma_ch} · {c.khu_vuc} · Nhóm {c.nhom_ch}</small></td>
              <td className="g"><span className="dh-diem" style={{ '--m': b.mau }}>{c.diem}</span></td>
              <td className="g"><span className="dh-dm"><i style={{ width: Math.min(100, c.ton_dat || 0) + '%', background: b.mau }} /><b>{c.ton_dat != null ? c.ton_dat + '%' : '—'}</b></span></td>
              <td className="g">{c.so_het ? <b className="dh-so-xau">{fmtSo(c.so_het)}</b> : '—'}</td>
              <td className="g">{c.sl_thieu ? fmtSo(c.sl_thieu) : '—'}</td>
              <td className="g">{c.tuan_thu != null ? c.tuan_thu + '%' : '—'}</td>
              <td className="g">{fmtNgay(c.xin_cuoi)}</td>
              <td><span className={'odn-chip ' + CHIP_VIEC[v.loai]}>{v.txt}</span></td>
            </tr>
          ); })}
          {!dsSort.length && <tr><td colSpan={9} className="odn-trong">Không có cửa hàng khớp bộ lọc.</td></tr>}</tbody>
          {dsSort.length > 0 && <tfoot><tr><td /><td>Tổng {fmtSo(dsSort.length)} cửa hàng</td><td className="g">TB {Math.round(T.diem / dsSort.length)}</td><td />
            <td className="g">{fmtSo(T.het)}</td><td className="g">{fmtSo(T.thieu)}</td><td /><td /><td /></tr></tfoot>}
        </table></div>
      )}
    </div>
  );
}

/* ================== MÃ HÀNG ================== */
function TabMa({ dsMa, loc, setLoc, moMa }) {
  const ds = useMemo(() => (dsMa || []).filter((m) => (!loc.sx || !m.so_ch_con) && (!loc.q || (m.ma + ' ' + m.barcode).toLowerCase().includes(loc.q.toLowerCase()))), [dsMa, loc]);
  const [sort, setSort] = useState({ k: 'so_ch_het', d: -1 });
  const dsS = useMemo(() => [...ds].sort((a, b) => { const x = a[sort.k] ?? 0, y = b[sort.k] ?? 0; return (x < y ? -1 : x > y ? 1 : 0) * sort.d; }), [ds, sort]);
  const bam = (k) => setSort((s) => (s.k === k ? { k, d: -s.d } : { k, d: k === 'ma' ? 1 : -1 }));
  const th = (k, ten, cls = '') => <th className={'sap ' + cls} onClick={() => bam(k)}>{ten}{sort.k === k ? (sort.d === 1 ? ' ↑' : ' ↓') : ''}</th>;
  if (!dsMa) return <div className="dh-mo">Đang tải tổng hợp theo mã…</div>;
  const canSX = dsMa.filter((m) => !m.so_ch_con).length;
  return (
    <div className="dh-tab">
      <div className="odn-kpi dh-bac ba">
        <button className={'odn-k' + (!loc.sx ? ' on' : '')} onClick={() => setLoc((l) => ({ ...l, sx: false }))}><span>Mã đang hết</span><b>{fmtSo(dsMa.length)}</b><em>toàn hệ thống</em></button>
        <button className={'odn-k' + (loc.sx ? ' on' : '')} onClick={() => setLoc((l) => ({ ...l, sx: !l.sx }))}><span>Cần sản xuất / nhập</span><b>{fmtSo(canSX)}</b><em>không cửa hàng nào còn</em></button>
        <div className="odn-k"><span>Hết ở từ 3 cửa hàng</span><b>{fmtSo(dsMa.filter((m) => m.so_ch_het >= 3).length)}</b><em>nên điều chuyển / bổ sung</em></div>
      </div>
      <div className="odn-loc">
        <label className="odn-tim"><IcSearch /><input value={loc.q} onChange={(e) => setLoc((l) => ({ ...l, q: e.target.value }))} placeholder="Tìm mã sản phẩm hoặc barcode…" /></label>
        <span className="odn-phu dh-dem">{fmtSo(ds.length)} mã · bấm mã để xem cửa hàng hết / còn và khoảng cách</span>
      </div>
      <div className="odn-bang-khung"><table className="odn-bang dh-bang">
        <thead><tr>{th('ma', 'Mã sản phẩm')}{th('gia', 'Giá niêm yết', 'g')}{th('so_ch_het', 'CH hết', 'g')}{th('so_ch_con', 'CH còn', 'g')}{th('tong_ton_con', 'Tồn còn', 'g')}<th>Hướng xử lý</th></tr></thead>
        <tbody>{dsS.slice(0, 500).map((m) => (
          <tr key={m.barcode} className="bam" onClick={() => moMa(m)}>
            <td><b>{m.ma}</b><small>{m.barcode}</small></td>
            <td className="g">{m.gia ? fmtSo(m.gia) + 'đ' : '—'}</td>
            <td className="g"><b className="dh-so-xau">{m.so_ch_het}</b></td><td className="g">{m.so_ch_con || '—'}</td><td className="g">{fmtSo(m.tong_ton_con)}</td>
            <td>{!m.so_ch_con ? <span className="odn-chip do">Cần sản xuất / nhập</span> : m.so_ch_het >= 2 ? <span className="odn-chip vang">Điều chuyển từ CH còn hàng</span> : <span className="odn-chip xam">Theo dõi</span>}</td>
          </tr>))}
          {!dsS.length && <tr><td colSpan={6} className="odn-trong">Không có mã nào khớp.</td></tr>}</tbody>
        {dsS.length > 0 && <tfoot><tr><td>Tổng {fmtSo(dsS.length)} mã</td><td /><td className="g">{fmtSo(dsS.reduce((s, m) => s + (m.so_ch_het || 0), 0))}</td><td />
          <td className="g">{fmtSo(dsS.reduce((s, m) => s + (m.tong_ton_con || 0), 0))}</td><td /></tr></tfoot>}
      </table>{dsS.length > 500 && <p className="dh-mo">Đang hiện 500/{fmtSo(dsS.length)} mã — gõ để tìm mã cụ thể.</p>}</div>
    </div>
  );
}

/* ================== ĐIỀU CHUYỂN ================== */
function TabDieuChuyen({ luong, loc, setLoc }) {
  const [sort, setSort] = useState({ k: 'so_ngay', d: -1 });
  const ds = useMemo(() => (luong?.qua_han || []).filter((p) => (!loc.buoc || p.buoc === loc.buoc) && (!loc.kho || p.kho === loc.kho)
    && (!loc.q || (p.ma_phieu + ' ' + p.ma_ch + ' ' + (p.ten_ch || '')).toLowerCase().includes(loc.q.toLowerCase())))
    .sort((a, b) => { const x = a[sort.k] ?? '', y = b[sort.k] ?? ''; return (x < y ? -1 : x > y ? 1 : 0) * sort.d; }), [luong, loc, sort]);
  const bam = (k) => setSort((s) => (s.k === k ? { k, d: -s.d } : { k, d: ['ma_phieu', 'ten_ch', 'kho'].includes(k) ? 1 : -1 }));
  const th = (k, ten, cls = '') => <th className={'sap ' + cls} onClick={() => bam(k)}>{ten}{sort.k === k ? (sort.d === 1 ? ' ↑' : ' ↓') : ''}</th>;
  return (
    <div className="dh-tab">
      <Khoi tieu={`Luồng phiếu điều chuyển · ${SO_NGAY_LUONG} ngày`} phu={`Nguồn: dữ liệu điều chuyển đồng bộ từ Odoo · cập nhật ${luong?.dck_luc ? gioPhut(luong.dck_luc) : '…'}`}>
        <ThanhLuong luong={luong} chon={loc.buoc} onChon={(k) => setLoc((l) => ({ ...l, buoc: l.buoc === k ? '' : k }))} />
      </Khoi>
      {luong?.theo_ngay?.length > 0 && <BieuDoLuong ds={luong.theo_ngay} />}
      <Khoi tieu="Phiếu quá hạn" phu={`${fmtSo(luong?.so_qua_han)} phiếu · ngưỡng: nháp > 1 ngày · chờ duyệt > 1 ngày · chờ xuất > 2 ngày · đang giao > 3 ngày${(luong?.so_qua_han || 0) > 60 ? ' · hiện 60 phiếu lâu nhất' : ''}`}>
        <div className="odn-loc">
          <label className="odn-tim"><IcSearch /><input value={loc.q} onChange={(e) => setLoc((l) => ({ ...l, q: e.target.value }))} placeholder="Mã phiếu, cửa hàng…" /></label>
          <Sel value={loc.buoc} onChange={(v) => setLoc((l) => ({ ...l, buoc: v }))} options={[{ value: '', label: 'Mọi chặng' }, ...LUONG.slice(0, 4).map(([k, t]) => ({ value: k, label: t }))]} />
          <Sel value={loc.kho} onChange={(v) => setLoc((l) => ({ ...l, kho: v }))} options={[{ value: '', label: 'Mọi kho' }, ...(luong?.theo_kho || []).map((k) => ({ value: k.kho, label: `${k.kho} · ${k.qua_han} quá hạn` }))]} />
          {(loc.buoc || loc.kho || loc.q) && <button className="odn-nut-phu" onClick={() => setLoc({ buoc: '', kho: '', q: '' })}>Bỏ lọc</button>}
          <span className="odn-phu dh-dem">{fmtSo(ds.length)} phiếu</span>
        </div>
        <div className="odn-bang-khung trong"><table className="odn-bang dh-bang">
          <thead><tr>{th('ma_phieu', 'Phiếu')}{th('ten_ch', 'Cửa hàng nhận')}{th('kho', 'Kho')}<th>Chặng</th>{th('so_ngay', 'Số ngày', 'g')}{th('sl', 'Số lượng', 'g')}</tr></thead>
          <tbody>{ds.map((p) => (
            <tr key={p.ma_phieu}>
              <td><b className="dh-ma-phieu">{p.ma_phieu}</b><small>tạo {fmtNgay(p.ngay_tao)}{p.ngay_xuat ? ' · xuất ' + fmtNgay(p.ngay_xuat) : ''}</small></td>
              <td><b className="nhe">{p.ten_ch || p.ma_ch}</b><small>{p.ma_ch} · {p.khu_vuc || ''}</small></td>
              <td>{p.kho}</td>
              <td><span className="odn-chip xam">{TEN_LUONG[p.buoc] || p.buoc}</span><small>{p.tt}{p.ct ? ' · ' + p.ct : ''}</small></td>
              <td className="g"><span className={'odn-chip ' + (p.so_ngay >= 5 ? 'do' : 'vang')}>{p.so_ngay} ngày</span></td>
              <td className="g">{fmtSo(p.sl)}<small>{p.so_dong} dòng</small></td>
            </tr>))}
            {!ds.length && <tr><td colSpan={6} className="odn-trong">{luong ? 'Không có phiếu quá hạn khớp bộ lọc.' : 'Đang tải…'}</td></tr>}</tbody>
          {ds.length > 0 && <tfoot><tr><td>Tổng {fmtSo(ds.length)} phiếu</td><td /><td /><td /><td /><td className="g">{fmtSo(ds.reduce((s, p) => s + (p.sl || 0), 0))}</td></tr></tfoot>}
        </table></div>
      </Khoi>
    </div>
  );
}

function BieuDoLuong({ ds }) {
  const KEYS = [['da_nhan', 'Đã nhận', '#1E5F63'], ['dang_giao', 'Đang giao', '#3FB6A8'], ['cho_xuat', 'Chờ xuất', '#D9822B'], ['cho_duyet', 'Chờ duyệt', '#CBA45A'], ['nhap', 'Nháp', '#A7B0BF']];
  const max = Math.max(1, ...ds.map((d) => KEYS.reduce((s, [k]) => s + (d[k] || 0), 0)));
  const tong = ds.reduce((s, d) => s + KEYS.reduce((t, [k]) => t + (d[k] || 0), 0), 0);
  return (
    <Khoi tieu="Phiếu tạo theo ngày và trạng thái hiện tại" phu={`TB ${tbNgay(tong, ds.length)} phiếu / ngày`}
      them={<span className="dh-cg">{KEYS.map(([k, t, m]) => <i key={k}><u style={{ background: m }} />{t}</i>)}</span>}>
      <div className="dh-bd">
        {ds.map((d) => { const t = KEYS.reduce((s, [k]) => s + (d[k] || 0), 0); return (
          <div key={d.ngay} className="c" title={`${fmtNgay(d.ngay)}: ${t} phiếu — ` + KEYS.map(([k, n]) => `${n} ${d[k] || 0}`).join(', ')}>
            <b>{t || ''}</b>
            <div className="cot" style={{ height: (t / max) * 100 + '%' }}>{KEYS.slice().reverse().map(([k, , m]) => d[k] ? <i key={k} style={{ flexGrow: d[k], background: m }} /> : null)}</div>
            <span>{fmtNgay(d.ngay)}</span>
          </div>
        ); })}
      </div>
    </Khoi>
  );
}

/* ================== VIỆC CẦN LÀM ================== */
function TabViec({ maSX, maDC, chNhac, chBS, dangTaiMa, moHoSo, moMa, bcViec }) {
  const KhoiViec = ({ tieu, mo, ds, rong, render, mau }) => (
    <section className={'dh-khoi dh-viec ' + mau}>
      <div className="dh-khoi-dau"><h2>{tieu}<em>{ds == null ? '…' : fmtSo(ds.length)}</em></h2><span>{mo}</span></div>
      <div className="dh-viec-ds">{ds == null ? <p className="dh-mo">Đang tải…</p> : ds.length ? ds.map(render) : <p className="dh-mo">{rong}</p>}</div>
    </section>
  );
  return (
    <div className="dh-tab">
      <div className="odn-loc"><span className="odn-phu">Danh sách tự tổng hợp từ số liệu hiện tại — bấm từng dòng để mở chi tiết.</span>
        <span className="dh-gian" /><button className="odn-nut-phu" onClick={bcViec}>Chép danh sách việc</button></div>
      <div className="dh-bon">
        <KhoiViec tieu="Cần sản xuất / nhập thêm" mo="Mã đang hết mà không cửa hàng nào còn tồn" mau="do" ds={dangTaiMa ? null : maSX} rong="Không có mã nào."
          render={(m) => <button key={m.barcode} onClick={() => moMa(m)}><b>{m.ma}</b><span>hết ở {m.so_ch_het} cửa hàng{m.gia ? ` · ${fmtSo(m.gia)}đ` : ''}</span></button>} />
        <KhoiViec tieu="Điều chuyển giữa cửa hàng" mo="Mã hết ở từ 2 cửa hàng nhưng nơi khác còn hàng" mau="cam" ds={dangTaiMa ? null : maDC} rong="Không có mã nào cần điều chuyển gấp."
          render={(m) => <button key={m.barcode} onClick={() => moMa(m)}><b>{m.ma}</b><span>{m.so_ch_het} CH hết · {m.so_ch_con} CH còn (tồn {fmtSo(m.tong_ton_con)})</span></button>} />
        <KhoiViec tieu="Nhắc kỷ luật đề nghị" mo="Cửa hàng bỏ lịch hoặc gửi trễ trong 30 ngày" mau="vang" ds={chNhac} rong="Tất cả cửa hàng đúng kỷ luật."
          render={(c) => <button key={c.ma_ch} onClick={() => moHoSo(c)}><b>{c.ten}</b><span>{c.bo_lich ? 'đang bỏ lịch kỳ này' : `${c.tre_lich} lần gửi trễ`} · xin cuối {fmtNgay(c.xin_cuoi)}</span></button>} />
        <KhoiViec tieu="Bổ sung tồn gấp" mo="Cửa hàng dưới 50% định mức tối thiểu" mau="xanh" ds={chBS} rong="Không cửa hàng nào dưới 50% định mức."
          render={(c) => <button key={c.ma_ch} onClick={() => moHoSo(c)}><b>{c.ten}</b><span>thiếu {fmtSo(c.sl_thieu)} SP · đạt {c.ton_dat}% định mức</span></button>} />
      </div>
    </div>
  );
}

/* ================== NGĂN CHI TIẾT CỬA HÀNG (ngăn phải — cùng kiểu Báo cáo hàng hoá) ================== */
function NganCH({ c, dong, bcCH }) {
  useEffect(() => { const h = (e) => { if (e.key === 'Escape') dong(); }; window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, [dong]);
  const b = BAC(c.diem);
  return (
    <div className="modal-nen bh-ct-nen" onClick={dong}>
      <aside className="bh-ct" role="dialog" aria-label={'Cửa hàng ' + c.ten} onClick={(e) => e.stopPropagation()}>
        <div className="bh-ct-dau">
          <div className="dh-vong" style={{ '--m': b.mau, '--p': c.diem }}><b>{c.diem}</b></div>
          <div className="bh-ct-ten">
            <small>{c.ma_ch} · {c.khu_vuc} · Nhóm {c.nhom_ch}{c.chu_ky_ngay ? ` · chu kỳ ${c.chu_ky_ngay} ngày` : ''}</small>
            <b>{c.ten}</b>
            <span><span className="dh-nhan" style={{ '--m': b.mau }}>{b.ten}</span></span>
          </div>
          <button className="modal-x" onClick={dong} aria-label="Đóng">✕</button>
        </div>
        <div className="bh-ct-than">
          {c._loi && <div className="odn-bao do"><IcAlert /> Không tải được chi tiết — {c._loi}</div>}
          <div className="bh-ct-kpi">
            <div><span>Mã đang hết</span><b>{fmtSo(c.so_ma_het ?? c.so_het)}</b><em>{c.ngay_het_lau ? `lâu nhất ${c.ngay_het_lau} ngày` : ''}</em></div>
            <div><span>SL thiếu định mức</span><b>{fmtSo(c.sl_thieu)}</b><em>tồn đạt {c.ton_dat != null ? c.ton_dat + '%' : '—'}</em></div>
            <div><span>Tồn hiện có</span><b>{fmtSo(c.tong_ton)}</b><em>{c.so_ma_ton != null ? `${fmtSo(c.so_ma_ton)} mã` : ''}</em></div>
            <div><span>Giá trị tồn</span><b className="chu">{c.gia_tri_ton != null ? fmtSo(c.gia_tri_ton) : '—'}</b><em>đồng</em></div>
          </div>
          <div className="bh-ct-khoi"><b>Việc cần làm</b>
            {viecLam(c).map((v, i) => <p key={i} className={'dh-viec-i ' + v.loai}>{v.txt}</p>)}
            <div><button className="odn-nut-phu" onClick={() => bcCH(c)}>Chép báo cáo cửa hàng</button></div>
          </div>
          <div className="bh-ct-khoi"><b>Vì sao {c.diem} điểm</b>
            {truDiem(c).map((t, i) => { const m = t.v == null ? '#A7B0BF' : BAC(t.v).mau; return (
              <div key={i} className="dh-tru"><span>{t.ten}<em>{t.ts}</em></span><i><u style={{ width: (t.v ?? 0) + '%', background: m }} /></i><b style={{ color: m }}>{t.v ?? '—'}</b></div>
            ); })}
          </div>
          <div className="bh-ct-khoi"><b>Sản phẩm đang hết{c.so_ma_het ? ` · ${c.so_ma_het} mã` : ''}</b>
            {c.ds_het == null ? <p className="dh-mo">Đang tải…</p> : c.ds_het.length ? (
              <div className="odn-bang-khung trong dh-cuon"><table className="odn-bang dh-bang">
                <thead><tr><th>Mã sản phẩm</th><th className="g">Giá niêm yết</th><th className="g">Đã hết</th></tr></thead>
                <tbody>{c.ds_het.map((m, i) => <tr key={i}><td><b>{m.ma}</b></td><td className="g">{m.gia ? fmtSo(m.gia) + 'đ' : '—'}</td>
                  <td className="g"><span className={'odn-chip ' + (m.so_ngay >= 7 ? 'do' : m.so_ngay >= 3 ? 'vang' : 'xam')}>{m.so_ngay} ngày</span></td></tr>)}</tbody>
              </table></div>
            ) : <p className="dh-mo">Không có sản phẩm nào đang hết.</p>}
          </div>
          <div className="bh-ct-khoi"><b>Kỷ luật đề nghị · 60 ngày{c.tuan_thu != null ? ` · tuân thủ ${c.tuan_thu}%` : ''}</b>
            {c.lich_su_xin == null ? <p className="dh-mo">Đang tải…</p> : c.lich_su_xin.length ? (
              <ol className="dh-ls">{c.lich_su_xin.slice(0, 8).map((x, i) => (
                <li key={i}><span>{fmtNgay(x.ngay)}</span><span className={'odn-chip ' + (x.tre ? 'vang' : 'ok')}>{x.tre ? 'Gửi trễ' : 'Đúng hạn'}</span><em>{x.trang_thai}</em></li>))}</ol>
            ) : <p className="dh-mo">Chưa có đề nghị nào trong 60 ngày.</p>}
            {Array.isArray(c.lich_toi) && c.lich_toi.filter(Boolean).length > 0 && <p className="dh-lich-toi">Lịch đề nghị tới: <b>{c.lich_toi.filter(Boolean).map(fmtNgay).join(' · ')}</b></p>}
          </div>
        </div>
      </aside>
    </div>
  );
}

/* ================== HỘP MÃ HÀNG ================== */
function HopMa({ hoMa, setHoMa }) {
  useEffect(() => { const h = (e) => { if (e.key === 'Escape') setHoMa(null); }; window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, [setHoMa]);
  const chonHet = hoMa.chonHet;
  const dsCon = useMemo(() => {
    const a = (hoMa.ds_con || []).map((c) => ({ ...c }));
    if (chonHet) { a.forEach((c) => { c._km = khoangCach(chonHet, c); }); a.sort((x, y) => (x._km ?? 1e9) - (y._km ?? 1e9)); }
    return a;
  }, [hoMa.ds_con, chonHet]);
  return (
    <div className="modal-nen" onClick={() => setHoMa(null)}>
      <div className="modal-hop dh-hop-ma" role="dialog" aria-label={'Mã ' + hoMa.ma} onClick={(e) => e.stopPropagation()}>
        <div className="modal-dau"><b>{hoMa.ma}<small>{hoMa.gia ? 'Giá niêm yết ' + fmtSo(hoMa.gia) + 'đ · ' : ''}{(hoMa.ds_het || []).length} cửa hàng hết · {(hoMa.ds_con || []).length} cửa hàng còn hàng</small></b>
          <button className="modal-x" onClick={() => setHoMa(null)} aria-label="Đóng">✕</button></div>
        <div className="modal-than">
          {hoMa._loi && <div className="odn-bao do"><IcAlert /> {hoMa._loi}</div>}
          <p className="dh-huong">Chọn một cửa hàng <b>đang hết</b> — cột bên phải tự xếp cửa hàng <b>còn hàng</b> gần nhất lên đầu.</p>
          <div className="dh-hai-cot">
            <div><h3>Đang hết · {(hoMa.ds_het || []).length}</h3>
              <div className="dh-cuon">{hoMa._load ? <p className="dh-mo">Đang tải…</p> : (hoMa.ds_het || []).map((c) => (
                <button key={c.ma_ch} className={'dh-dc het' + (chonHet?.ma_ch === c.ma_ch ? ' on' : '')} onClick={() => setHoMa({ ...hoMa, chonHet: c })}>
                  <div><b>{c.ten}</b><span>{c.ma_ch} · {c.khu_vuc}</span></div><em>{c.so_ngay} ngày</em></button>))}</div></div>
            <div><h3>Còn hàng · {dsCon.length}{chonHet ? ` · gần ${chonHet.ten}` : ''}</h3>
              <div className="dh-cuon">{dsCon.map((c) => (
                <div key={c.ma_ch} className="dh-dc"><div><b>{c.ten}</b><span>{c.ma_ch} · {c.khu_vuc}</span></div>
                  <em><b>{fmtSo(c.ton)}</b>{c._km != null && <small>{c._km} km</small>}</em></div>))}
                {!dsCon.length && !hoMa._load && <p className="dh-mo">Không cửa hàng nào còn hàng — cần sản xuất.</p>}</div></div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ================== TÌM NHANH (Ctrl+K) ================== */
function TimNhanh({ ds, dsMa, dong, chonCH, chonMa }) {
  const [q, setQ] = useState('');
  const oRef = useRef(null);
  useEffect(() => { oRef.current?.focus(); const h = (e) => { if (e.key === 'Escape') dong(); }; window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, [dong]);
  const kq = useMemo(() => {
    const qq = q.trim().toLowerCase();
    return {
      ch: qq ? (ds || []).filter((c) => (c.ten + ' ' + c.ma_ch).toLowerCase().includes(qq)).slice(0, 7) : [...(ds || [])].sort((a, b) => a.diem - b.diem).slice(0, 6),
      ma: qq ? (dsMa || []).filter((m) => (m.ma + ' ' + m.barcode).toLowerCase().includes(qq)).slice(0, 5) : (dsMa || []).slice(0, 4),
    };
  }, [ds, dsMa, q]);
  return (
    <div className="modal-nen dh-tim-nen" onClick={dong}>
      <div className="dh-tim-nhanh" onClick={(e) => e.stopPropagation()}>
        <label><IcSearch /><input ref={oRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Gõ tên / mã cửa hàng hoặc mã sản phẩm"
          onKeyDown={(e) => { if (e.key === 'Enter') { if (kq.ch[0]) chonCH(kq.ch[0]); else if (kq.ma[0]) chonMa(kq.ma[0]); } }} /><kbd>Esc</kbd></label>
        <div className="ds">
          {kq.ch.length > 0 && <h4>{q.trim() ? 'Cửa hàng' : 'Cửa hàng yếu nhất'}</h4>}
          {kq.ch.map((c) => { const b = BAC(c.diem); return (
            <button key={c.ma_ch} onClick={() => chonCH(c)}><i style={{ background: b.mau }} /><b>{c.ten}</b><span>{c.ma_ch} · {c.khu_vuc}</span><em style={{ color: b.mau }}>{c.diem}</em></button>); })}
          {kq.ma.length > 0 && <h4>Mã đang hết</h4>}
          {kq.ma.map((m) => (
            <button key={m.barcode} onClick={() => chonMa(m)}><i style={{ background: '#D9822B' }} /><b>{m.ma}</b><span>{m.so_ch_het} CH hết · {m.so_ch_con} CH còn</span><em>{m.gia ? fmtSo(m.gia) + 'đ' : ''}</em></button>))}
          {!kq.ch.length && !kq.ma.length && <p className="dh-mo">Không tìm thấy — thử từ khoá khác.</p>}
        </div>
      </div>
    </div>
  );
}
