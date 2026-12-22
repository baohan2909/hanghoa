// ============================================================================
// NEW - 3.183.0: ĐỐI SOÁT KHO - NHANH (SQL 325 · fn_dskn_ds) — menu KHO & ĐƠN (đổi tên từ "Phiếu nhập Nhanh", id màn giữ 'phieunhap')
//   Đối soát CẢ 2 CHIỀU giữa phiếu Odoo về kho online (KOL05001 / KOL05002) và phiếu nhập kho trên Nhanh.vn:
//     Chiều 1 — Phiếu nhập Nhanh ↔ Odoo: khớp · lệch số · Nhanh nhập trước khi Odoo ghi xuất · nhập không có phiếu Odoo
//     Chiều 2 — Phiếu Odoo điều phối ĐÃ TẠO: kho CHƯA XUẤT (Nhanh cũng chưa nhập) · đã xuất mà Nhanh CHƯA NHẬP · lệch · khớp
//   Trực quan: "Dòng chảy phiếu" 3 bước (Điều phối tạo → Kho xuất → Nhanh nhập) + chỗ đứt giữa các bước, bấm là lọc;
//   6 thẻ trạng thái bấm = lọc; bảng bấm tiêu đề = sắp xếp; bấm 1 phiếu → chi tiết từng mã (yêu cầu / kho xuất / Nhanh nhập / lệch) có hình.
//   Ghép phiếu theo mã PDCK / XKDC / NKDC trong ghi chú phiếu Nhanh. Chỉ đọc — không ghi gì, không đổi lịch chạy.
// ============================================================================
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { sb } from '../lib/supabase.js';
import { Sel, DateBox, isoVN } from '../lib/ui.jsx';
import { useApp } from '../App.jsx';
import { IcRefresh, IcSearch, IcAlert } from '../lib/icons.jsx';
import { useSapLoc, useHienDan, AnhSp } from '../lib/bao-cao/thanhPhan.jsx';   // NEW - 3.197.1: phễu lọc cột + giữ tiêu đề như Sale cửa hàng
import { fmt, ngayVN, soNgayKy, tbN } from '../lib/bao-cao/hangSo.js';

const TIEN_TO_HINH = 'https://nonson.vn/vnt_upload/product/';
const hinh = (p) => (!p ? null : /^https?:/.test(p) ? p : TIEN_TO_HINH + p);
const KHO_NH = { 137071: 'Kho Online Nón Sơn' };
const tenKho = (k) => KHO_NH[k] || 'Kho Nhanh ' + k;
const KIEU = { 5: 'Nhà cung cấp', 10: 'Nhập khác', 3: 'Chuyển kho', 8: 'Kiểm kho' };
const tenKieu = (k) => KIEU[k] || 'Kiểu ' + k;
const gio = (s) => (s ? new Date(s).toLocaleString('vi', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) : '—');
const gioDu = (s) => (s ? new Date(s).toLocaleString('vi', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }) : '—');
const soNgayTu = (s) => (s ? Math.max(0, Math.floor((Date.now() - new Date(s).getTime()) / 864e5)) : null);
const truNgay = (n, tu = new Date()) => { const d = new Date(tu); d.setDate(d.getDate() - n); return isoVN(d); };
const NHANH = [
  ['Hôm nay', () => [isoVN(), isoVN()]],
  ['Hôm qua', () => [truNgay(1), truNgay(1)]],
  ['7 ngày', () => [truNgay(6), isoVN()]],
  ['30 ngày', () => [truNgay(29), isoVN()]],
  ['Tháng này', () => { const d = new Date(); return [isoVN(new Date(d.getFullYear(), d.getMonth(), 1)), isoVN()]; }],
  ['Tháng trước', () => { const d = new Date(); return [isoVN(new Date(d.getFullYear(), d.getMonth() - 1, 1)), isoVN(new Date(d.getFullYear(), d.getMonth(), 0))]; }],
];
const nho = { tu: null, den: null, xem: 'op' };

// ===== trạng thái 1 phiếu Odoo (chiều 2) =====
const TT_OP = {
  chua_xuat: { ten: 'Kho chưa xuất', mo: 'Điều phối đã tạo phiếu · kho chưa xuất · Nhanh chưa nhập', cls: 'do', mau: '#D6006C' },
  chua_nhap: { ten: 'Đã xuất · Nhanh chưa nhập', mo: 'Kho đã xuất trên Odoo nhưng kho online chưa nhập Nhanh', cls: 'cam', mau: '#D9822B' },
  nhanh_truoc: { ten: 'Nhanh nhập · Odoo chưa ghi xuất', mo: 'Kho online đã nhập Nhanh nhưng Odoo chưa xác nhận xuất', cls: 'vang', mau: '#CBA45A' },
  lech: { ten: 'Lệch số lượng', mo: 'Số Nhanh nhập khác số kho xuất (tổng hoặc từng mã)', cls: 'do', mau: '#B0115C' },
  khop: { ten: 'Khớp', mo: 'Kho xuất = Nhanh nhập, đủ từng mã', cls: 'ok', mau: '#1E5F63' },
};
function ttOp(o) {
  const xuat = o.tt === 'Đã xuất' || o.tt === 'Một phần' || (o.sl_xuat || 0) > 0;
  const coNh = (o.nhanh || []).length > 0;
  if (!xuat && !coNh) return 'chua_xuat';
  if (!xuat) return 'nhanh_truoc';
  if (!coNh) return 'chua_nhap';
  const lechDong = (o.dong || []).some((d) => (d[2] || 0) !== (d[3] || 0));
  return (o.sl_nhanh || 0) !== (o.sl_xuat || 0) || lechDong ? 'lech' : 'khop';
}
// ===== trạng thái 1 phiếu nhập Nhanh (chiều 1) =====
function doiChieu(p) {
  if (!p.odoo?.length) return { k: 'khac', ten: 'Không có phiếu Odoo', cls: 'xam' };
  if (p.sl_odoo == null || (p.sl_odoo === 0 && p.sl > 0)) return { k: 'cho', ten: 'Odoo chưa ghi xuất', cls: 'vang' };
  const l = p.sl - p.sl_odoo;
  const lechDong = (p.dong || []).some((d) => d[3] != null && d[2] !== d[3]) || (p.dong || []).some((d) => d[3] == null);
  if (l === 0 && !lechDong) return { k: 'khop', ten: 'Khớp Odoo', cls: 'ok' };
  return { k: 'lech', ten: l === 0 ? 'Lệch từng mã' : (l > 0 ? 'Nhập dư ' : 'Nhập thiếu ') + fmt(Math.abs(l)), cls: 'do' };
}

export default function DoiSoatKhoNhanh() {
  const { user, baoToast } = useApp();
  const [tu, setTu] = useState(nho.tu || truNgay(6));
  const [den, setDen] = useState(nho.den || isoVN());
  const [xem, setXem] = useState(nho.xem);
  useEffect(() => { nho.tu = tu; nho.den = den; nho.xem = xem; }, [tu, den, xem]);
  const [d, setD] = useState(null);
  const [loi, setLoi] = useState('');
  const [dang, setDang] = useState(false);
  const [lan, setLan] = useState(0);
  const [q, setQ] = useState('');
  const [khoXuat, setKhoXuat] = useState('');
  const [khoNhan, setKhoNhan] = useState('');
  const [locOp, setLocOp] = useState('');
  const [locNh, setLocNh] = useState('');
  const [moOp, setMoOp] = useState(null);
  const [moNh, setMoNh] = useState(null);

  useEffect(() => {
    let huy = false;
    setDang(true); setLoi('');
    sb.rpc('fn_dskn_ds', { p_token: user.token, p_tu: tu, p_den: den }).then(({ data, error }) => {
      if (huy) return;
      setDang(false);
      if (error) setLoi(error.message || 'Không tải được'); else setD(data);
    });
    return () => { huy = true; };
  }, [tu, den, lan, user.token]);

  // NEW - 3.228.0: màn TỰ CẬP NHẬT — máy chủ lấy phiếu Nhanh ~20 phút / lần nhưng màn chỉ tải 1 lần lúc mở (anh thấy "11:31" mãi).
  //   Nay: đang mở màn thì cứ 5 phút tải lại số đối soát (không nháy màn, giữ nguyên bộ lọc); quay lại tab sau ≥ 5 phút cũng tải lại.
  const napLuc = useRef(Date.now());
  useEffect(() => { napLuc.current = Date.now(); }, [d]);
  useEffect(() => {
    const lamMoi = () => {
      if (document.hidden || Date.now() - napLuc.current < 290000) return;
      napLuc.current = Date.now();
      sb.rpc('fn_dskn_ds', { p_token: user.token, p_tu: tu, p_den: den }).then(({ data, error }) => { if (!error && data) setD(data); });
    };
    const h = setInterval(lamMoi, 60000);
    document.addEventListener('visibilitychange', lamMoi);
    return () => { clearInterval(h); document.removeEventListener('visibilitychange', lamMoi); };
  }, [tu, den, user.token]);

  const sp = d?.sp || {};
  const tenKhoOdoo = (k) => (d?.kho?.[k] ? `${k} · ${d.kho[k]}` : k || '—');
  const nKy = soNgayKy(d?.tu || tu, d?.den || den);
  const t = q.trim().toUpperCase();

  // ----- chiều 2: phiếu Odoo -----
  const opAll = useMemo(() => (d?.op || []).map((o) => {
    const k = ttOp(o);
    const treo = k === 'chua_xuat' ? soNgayTu(o.tao || o.ngay) : k === 'chua_nhap' ? soNgayTu(o.xuat_luc || o.ngay) : null;
    return { ...o, k, treo, lech: o.sl_xuat != null && (o.nhanh || []).length ? (o.sl_nhanh || 0) - (o.sl_xuat || 0) : null,
      so_ma: (o.dong || []).filter((x) => (x[1] || 0) > 0 || (x[3] || 0) > 0).length, xk_txt: (o.xk || []).join(', '), nh_txt: (o.nhanh || []).map((x) => '#' + x).join(', ') };
  }), [d]);
  const opKho = useMemo(() => opAll.filter((o) => (!khoXuat || o.xuat === khoXuat) && (!khoNhan || o.nhan === khoNhan)
    && (!t || o.name.toUpperCase().includes(t) || o.xk_txt.toUpperCase().includes(t) || o.nh_txt.includes(t) || String(o.ghi || '').toUpperCase().includes(t)
      || (o.dong || []).some((x) => String(x[0]).includes(t) || String(sp[x[0]]?.[4] || '').toUpperCase().includes(t)))), [opAll, khoXuat, khoNhan, t, sp]);
  const demOp = useMemo(() => {
    const o = {}; Object.keys(TT_OP).forEach((k) => { o[k] = { n: 0, sl: 0, treo: 0 }; });
    opKho.forEach((x) => { const z = o[x.k]; z.n++; z.sl += x.k === 'chua_xuat' ? (x.sl_yc || 0) : (x.sl_xuat || 0); z.treo = Math.max(z.treo, x.treo || 0); });
    return o;
  }, [opKho]);
  const opLoc = useMemo(() => opKho.filter((o) => !locOp || o.k === locOp), [opKho, locOp]);
  const [opRows, thOp, thanhOp] = useSapLoc(opLoc, { k: 'ngay', d: -1 });
  const [opHien, opChan] = useHienDan(opRows, 200);

  // dòng chảy 3 bước (trên các phiếu Odoo đang xem theo kho / tìm)
  const luong = useMemo(() => {
    const tao = { n: opKho.length, sl: opKho.reduce((s, o) => s + (o.sl_yc || 0), 0) };
    const xuat = opKho.filter((o) => o.k !== 'chua_xuat' && o.k !== 'nhanh_truoc');
    const nhap = opKho.filter((o) => (o.nhanh || []).length);
    return { tao, xuat: { n: xuat.length, sl: xuat.reduce((s, o) => s + (o.sl_xuat || 0), 0) }, nhap: { n: nhap.length, sl: nhap.reduce((s, o) => s + (o.sl_nhanh || 0), 0) } };
  }, [opKho]);

  // ----- chiều 1: phiếu nhập Nhanh -----
  const nhAll = useMemo(() => (d?.nh || []).map((p) => { const dc = doiChieu(p); return { ...p, dc, dck: dc.k, so_ma: (p.dong || []).filter((x) => x[2] > 0).length, odoo_txt: (p.odoo || []).join(', '), lech: p.sl_odoo == null ? null : p.sl - p.sl_odoo }; }), [d]);
  const nhTim = useMemo(() => nhAll.filter((p) => !t || String(p.id).includes(t) || String(p.mo_ta || '').toUpperCase().includes(t) || p.odoo_txt.toUpperCase().includes(t)
    || String(p.nguoi || '').toUpperCase().includes(t) || (p.dong || []).some((x) => String(x[1] || '').toUpperCase().includes(t) || String(x[0] || '').includes(t))), [nhAll, t]);
  const demNh = useMemo(() => { const o = { khop: 0, lech: 0, cho: 0, khac: 0, sl_khac: 0 }; nhTim.forEach((p) => { o[p.dck]++; if (p.dck === 'khac') o.sl_khac += p.sl || 0; }); return o; }, [nhTim]);
  const nhLoc = useMemo(() => nhTim.filter((p) => !locNh || p.dck === locNh), [nhTim, locNh]);
  const [nhRows, thNh, thanhNh] = useSapLoc(nhLoc, { k: 'luc', d: -1 });
  const [nhHien, nhChan] = useHienDan(nhRows, 200);
  const Tnh = useMemo(() => nhRows.reduce((o, p) => ({ sl: o.sl + (p.sl || 0), od: o.od + (p.sl_odoo || 0) }), { sl: 0, od: 0 }), [nhRows]);
  const Top = useMemo(() => opRows.reduce((o, p) => ({ yc: o.yc + (p.sl_yc || 0), xuat: o.xuat + (p.sl_xuat || 0), nh: o.nh + (p.sl_nhanh || 0) }), { yc: 0, xuat: 0, nh: 0 }), [opRows]);

  const optKho = (k, ten) => [{ value: '', label: ten }, ...[...new Set(opAll.map((o) => o[k]).filter(Boolean))].sort().map((v) => ({ value: v, label: tenKhoOdoo(v) }))];
  const coLoc = !!(q || khoXuat || khoNhan || locOp || locNh);
  const chonOp = (k) => { setXem('op'); setLocOp((x) => (x === k ? '' : k)); };

  const layMoi = async () => {
    const { data, error } = await sb.rpc('fn_nh_chay', { p_token: user.token, p_viec: 'ton' });
    if (error) { baoToast('Chưa lấy được: ' + error.message); return; }
    if (data?.kq === 'dang_chay') { baoToast(`Nhanh đang chạy lượt khác — thử lại sau ${data.con_giay || 60} giây`); return; }
    baoToast('Đang lấy phiếu nhập mới từ Nhanh (~1 phút) — xong tự đối soát lại');
    setTimeout(() => setLan((x) => x + 1), 70000);
  };

  const xuatExcel = async () => {
    const { excelBlob } = await import('../lib/bao-cao/excel.js');
    const ghi = `Từ ${ngayVN(d.tu)} đến ${ngayVN(d.den)} · lấy phiếu Nhanh lúc ${gioDu(d.lay?.luc || d.lay?.ton_luc)}`;
    const dongOp = []; opKho.forEach((o) => (o.dong || []).forEach((x) => dongOp.push({ o, x, s: sp[x[0]] || [] })));
    const dongNh = []; nhTim.forEach((p) => (p.dong || []).forEach((x) => dongNh.push({ p, x, s: sp[x[0]] || [] })));
    const blob = await excelBlob([
      { ten: 'Phiếu Odoo', tieuDe: 'ĐỐI SOÁT KHO - NHANH · PHIẾU ODOO VỀ KHO ONLINE', ghiChu: ghi, dong: opKho,
        cot: [{ ten: 'Ngày', k: 'ngay', w: 11 }, { ten: 'Phiếu Odoo', k: 'name', w: 17 }, { ten: 'Phiếu xuất', k: 'xk_txt', w: 18 }, { ten: 'Kho xuất', f: (o) => tenKhoOdoo(o.xuat), w: 30 },
          { ten: 'Kho nhận', f: (o) => tenKhoOdoo(o.nhan), w: 30 }, { ten: 'Trạng thái Odoo', k: 'tt', w: 15 }, { ten: 'Số mã', k: 'so_ma', kieu: 'so', w: 8 },
          { ten: 'SL yêu cầu', k: 'sl_yc', kieu: 'so', w: 10 }, { ten: 'Kho xuất (cái)', k: 'sl_xuat', kieu: 'so', w: 12 }, { ten: 'Nhanh nhập', k: 'sl_nhanh', kieu: 'so', w: 11 },
          { ten: 'Lệch', k: 'lech', kieu: 'so', w: 8 }, { ten: 'Treo (ngày)', k: 'treo', kieu: 'so', w: 10 }, { ten: 'Phiếu Nhanh', k: 'nh_txt', w: 18 }, { ten: 'Đối soát', f: (o) => TT_OP[o.k].ten, w: 26 }] },
      { ten: 'Chi tiết mã Odoo', tieuDe: 'TỪNG MÃ — PHIẾU ODOO', ghiChu: ghi, dong: dongOp,
        cot: [{ ten: 'Phiếu Odoo', f: (r) => r.o.name, w: 17 }, { ten: 'Mã hàng', f: (r) => r.s[4] || '', w: 24 }, { ten: 'Barcode', f: (r) => r.x[0], w: 16 },
          { ten: 'Nhóm hàng', f: (r) => r.s[0] || '', w: 28 }, { ten: 'Yêu cầu', f: (r) => r.x[1], kieu: 'so', w: 9 }, { ten: 'Kho xuất', f: (r) => r.x[2], kieu: 'so', w: 9 },
          { ten: 'Nhanh nhập', f: (r) => r.x[3], kieu: 'so', w: 10 }, { ten: 'Lệch', f: (r) => (r.x[3] == null ? null : (r.x[3] || 0) - (r.x[2] || 0)), kieu: 'so', w: 8 },
          { ten: 'Đối soát', f: (r) => TT_OP[r.o.k].ten, w: 26 }] },
      { ten: 'Phiếu nhập Nhanh', tieuDe: 'PHIẾU NHẬP KHO NHANH.VN', ghiChu: ghi, dong: nhTim,
        cot: [{ ten: 'Ngày', k: 'ngay', w: 11 }, { ten: 'Giờ tạo', f: (p) => gio(p.luc), w: 13 }, { ten: 'Phiếu Nhanh', k: 'id', w: 12 }, { ten: 'Người nhập', k: 'nguoi', w: 22 },
          { ten: 'Ghi chú', k: 'mo_ta', w: 34 }, { ten: 'Phiếu Odoo', k: 'odoo_txt', w: 18 }, { ten: 'Số mã', k: 'so_ma', kieu: 'so', w: 8 }, { ten: 'SL nhập', k: 'sl', kieu: 'so', w: 10 },
          { ten: 'Odoo xuất', k: 'sl_odoo', kieu: 'so', w: 10 }, { ten: 'Lệch', k: 'lech', kieu: 'so', w: 8 }, { ten: 'Đối chiếu', f: (p) => p.dc.ten, w: 18 }] },
      { ten: 'Chi tiết mã Nhanh', tieuDe: 'TỪNG MÃ — PHIẾU NHẬP NHANH', ghiChu: ghi, dong: dongNh,
        cot: [{ ten: 'Phiếu Nhanh', f: (r) => r.p.id, w: 12 }, { ten: 'Phiếu Odoo', f: (r) => r.p.odoo_txt, w: 18 }, { ten: 'Mã hàng', f: (r) => r.x[1] || r.s[4] || '', w: 24 },
          { ten: 'Barcode', f: (r) => r.x[0], w: 16 }, { ten: 'Nhóm hàng', f: (r) => r.s[0] || '', w: 28 }, { ten: 'SL nhập', f: (r) => r.x[2], kieu: 'so', w: 9 },
          { ten: 'Odoo xuất', f: (r) => r.x[3], kieu: 'so', w: 10 }, { ten: 'Lệch', f: (r) => (r.x[3] == null ? null : r.x[2] - r.x[3]), kieu: 'so', w: 8 }] },
    ]);
    const u = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = u; a.download = `DoiSoat_Kho_Nhanh_${d.tu}_${d.den}.xlsx`; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 60000);
  };

  const pt = (a, b) => (b > 0 ? Math.round((a / b) * 100) + '%' : '—');
  const opMo = moOp ? opAll.find((o) => o.name === moOp) : null;
  const nhMo = moNh ? nhAll.find((p) => p.id === moNh) : null;

  return (
    <>
      <div className="cmdbar dh-cmd">
        <div className="dh-cmd-chu">
          <h1>Đối soát Kho - Nhanh</h1>
          <div className="sub">Điều phối tạo phiếu Odoo → kho xuất → kho online nhập Nhanh.vn — phiếu nào đứt ở bước nào hiện ngay, bấm là thấy từng mã.</div>
        </div>
        <div className="dh-cmd-nut">
          <button className="dh-nut-trang" onClick={layMoi} title="Lấy ngay tồn online + phiếu nhập mới từ Nhanh (~1 phút)"><IcRefresh /> Lấy phiếu mới</button>
          <button className="dh-nut-trang" disabled={!d} onClick={xuatExcel}>Xuất Excel</button>
        </div>
      </div>

      <div className="odn tts bo pnn">
        <div className="odn-loc">
          <label className="odn-tim"><IcSearch />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Mã PDCK / XKDC / NKDC, số phiếu Nhanh, mã hàng, barcode, người nhập…" /></label>
          <DateBox label="Từ" value={tu} onChange={(v) => setTu(v > den ? den : v)} />
          <DateBox label="Đến" value={den} onChange={(v) => setDen(v < tu ? tu : v)} />
          <Sel value={khoXuat} onChange={setKhoXuat} placeholder="Kho xuất" options={optKho('xuat', 'Mọi kho xuất')} />
          <Sel value={khoNhan} onChange={setKhoNhan} placeholder="Kho nhận" options={optKho('nhan', 'Mọi kho online')} />
          {coLoc && <button className="odn-nut-phu" onClick={() => { setQ(''); setKhoXuat(''); setKhoNhan(''); setLocOp(''); setLocNh(''); }}>Bỏ lọc</button>}
        </div>
        <div className="tts-nhanh">
          {NHANH.map(([ten, f]) => { const [a, b] = f(); return <button key={ten} className={tu === a && den === b ? 'on' : ''} onClick={() => { setTu(a); setDen(b); }}>{ten}</button>; })}
          <span className="odn-phu">Lấy phiếu từ Nhanh lần gần nhất: <b className="dskn-xanh">{gioDu(d?.lay?.luc || d?.lay?.ton_luc)}</b> · máy chủ tự lấy ~20 phút / lần · màn tự cập nhật 5 phút / lần</span>
          {dang && <span className="odn-phu">Đang đối soát…</span>}
        </div>

        {loi && <div className="odn-bao do"><IcAlert /> Không tải được: {loi} <button onClick={() => setLan((x) => x + 1)}>Thử lại</button></div>}

        {/* ===== DÒNG CHẢY PHIẾU: 3 bước + chỗ đứt ===== */}
        <section className="dskn-luong">
          <div className="dskn-buoc">
            <span className="so">1</span>
            <div><small>Điều phối tạo phiếu Odoo</small><b>{d ? fmt(luong.tao.n) : '…'}<i> phiếu</i></b><em>{fmt(luong.tao.sl)} cái yêu cầu · TB {tbN(luong.tao.n, nKy)} phiếu/ngày</em></div>
          </div>
          <button className={'dskn-dut' + (demOp.chua_xuat.n ? ' co' : '') + (locOp === 'chua_xuat' ? ' on' : '')} onClick={() => chonOp('chua_xuat')} disabled={!demOp.chua_xuat.n}>
            <span className="mui" /><b>{demOp.chua_xuat.n ? `${fmt(demOp.chua_xuat.n)} phiếu kho chưa xuất` : 'Kho đã xuất hết'}</b>
            {demOp.chua_xuat.n > 0 && <em>{fmt(demOp.chua_xuat.sl)} cái · treo lâu nhất {demOp.chua_xuat.treo} ngày</em>}
          </button>
          <div className="dskn-buoc">
            <span className="so">2</span>
            <div><small>Kho đã xuất</small><b>{d ? fmt(luong.xuat.n) : '…'}<i> phiếu</i></b><em>{fmt(luong.xuat.sl)} cái · {pt(luong.xuat.n, luong.tao.n)} số phiếu</em></div>
          </div>
          <button className={'dskn-dut' + (demOp.chua_nhap.n ? ' co cam' : '') + (locOp === 'chua_nhap' ? ' on' : '')} onClick={() => chonOp('chua_nhap')} disabled={!demOp.chua_nhap.n}>
            <span className="mui" /><b>{demOp.chua_nhap.n ? `${fmt(demOp.chua_nhap.n)} phiếu chưa nhập Nhanh` : 'Nhanh đã nhập đủ'}</b>
            {demOp.chua_nhap.n > 0 && <em>{fmt(demOp.chua_nhap.sl)} cái · treo lâu nhất {demOp.chua_nhap.treo} ngày</em>}
          </button>
          <div className="dskn-buoc">
            <span className="so">3</span>
            <div><small>Kho online đã nhập Nhanh</small><b>{d ? fmt(luong.nhap.n) : '…'}<i> phiếu</i></b><em>{fmt(luong.nhap.sl)} cái · {pt(luong.nhap.n, luong.tao.n)} số phiếu</em></div>
          </div>
        </section>

        {/* ===== THẺ TRẠNG THÁI (bấm = lọc) ===== */}
        <div className="odn-kpi dskn-tt">
          {Object.entries(TT_OP).map(([k, x]) => (
            <button key={k} className={'odn-k' + (xem === 'op' && locOp === k ? ' on' : '')} onClick={() => chonOp(k)} title={x.mo}>
              <span><i className="dh-cham" style={{ background: x.mau }} />{x.ten}</span>
              <b>{d ? fmt(demOp[k].n) : '…'}<small> phiếu</small></b>
              <em>{fmt(demOp[k].sl)} cái{(k === 'chua_xuat' || k === 'chua_nhap') && demOp[k].treo ? ` · lâu nhất ${demOp[k].treo} ngày` : ''}</em>
            </button>
          ))}
          <button className={'odn-k' + (xem === 'nh' && locNh === 'khac' ? ' on' : '')} onClick={() => { setXem('nh'); setLocNh((x) => (x === 'khac' ? '' : 'khac')); }}
            title="Phiếu nhập trên Nhanh mà ghi chú không có mã phiếu Odoo (nhập thùng, nhập khác…)">
            <span><i className="dh-cham" style={{ background: '#A7B0BF' }} />Nhanh nhập không có phiếu Odoo</span>
            <b>{d ? fmt(demNh.khac) : '…'}<small> phiếu</small></b><em>{fmt(demNh.sl_khac)} cái · nhập thùng / nhập khác</em>
          </button>
        </div>

        {/* ===== CHỌN GÓC NHÌN ===== */}
        <div className="odn-loc">
          <div className="tss-seg">
            <button className={xem === 'op' ? 'on' : ''} onClick={() => setXem('op')}>Theo phiếu Odoo · {fmt(opKho.length)}</button>
            <button className={xem === 'nh' ? 'on' : ''} onClick={() => setXem('nh')}>Theo phiếu nhập Nhanh · {fmt(nhTim.length)}</button>
          </div>
          {xem === 'nh' && (
            <div className="tts-nhanh">
              {[['', 'Tất cả', nhTim.length], ['khop', 'Khớp Odoo', demNh.khop], ['lech', 'Lệch', demNh.lech], ['cho', 'Odoo chưa ghi xuất', demNh.cho], ['khac', 'Không có phiếu Odoo', demNh.khac]].map(([k, ten, so]) => (
                <button key={k || 'all'} className={locNh === k ? 'on' : ''} onClick={() => setLocNh(k)}>{ten} <i className="dskn-dem">{fmt(so)}</i></button>))}
            </div>)}
          {xem === 'op' && locOp && <span className="odn-phu">Đang lọc: <b>{TT_OP[locOp].ten}</b> — {TT_OP[locOp].mo}</span>}
        </div>

        {xem === 'op' ? (<>
          {thanhOp}
          <div className="odn-bang-khung giu-dau">
            {!d ? <div className="odn-trong">{dang ? 'Đang đối soát…' : 'Chưa có số liệu'}</div>
              : !opLoc.length ? <div className="odn-trong">Không có phiếu Odoo nào {locOp ? `ở trạng thái "${TT_OP[locOp].ten}"` : 'về kho online'} trong khoảng ngày này</div> : (
              <table className="odn-bang pnn-bang">
                <thead><tr>
                  {thOp('ngay', 'Ngày', '', { lay: (o) => ngayVN(o.ngay) })}{thOp('name', 'Phiếu Odoo', '', { lay: (o) => `${o.name} ${o.xk_txt} ${o.nh_txt}` })}
                  {thOp('xuat', 'Kho xuất → nhận', '', { lay: (o) => `${o.xuat} ${o.nhan} ${d?.kho?.[o.xuat] || ''} ${d?.kho?.[o.nhan] || ''}` })}{thOp('tt', 'Trạng thái Odoo', '', { lay: (o) => `${o.tt || ''} ${o.ct || ''}` })}
                  {thOp('sl_yc', 'Yêu cầu', 'g')}{thOp('sl_xuat', 'Kho xuất', 'g')}{thOp('sl_nhanh', 'Nhanh nhập', 'g')}{thOp('lech', 'Lệch', 'g')}{thOp('treo', 'Treo (ngày)', 'g')}
                  {thOp('k', 'Đối soát', 'g', { lay: (o) => TT_OP[o.k]?.ten || '' })}
                </tr></thead>
                <tbody>{opHien.map((o) => (
                  <tr key={o.name} className={'bam' + (o.k === 'chua_xuat' || o.k === 'chua_nhap' ? ' pnn-lech' : '')} onClick={() => setMoOp(o.name)} title="Bấm xem từng mã">
                    <td><b>{ngayVN(o.ngay).slice(0, 5)}</b><small>{o.xuat_luc ? 'xuất ' + gio(o.xuat_luc) : o.tao ? 'tạo ' + gio(o.tao) : ''}</small></td>
                    <td><b className="pnn-so">{o.name}</b><small>{o.xk_txt || '—'}{o.nh_txt ? ' · Nhanh ' + o.nh_txt : ''}</small></td>
                    <td><b className="dskn-kho">{o.xuat}</b> → <b className="dskn-kho">{o.nhan}</b><small>{d?.kho?.[o.xuat] || ''}</small></td>
                    <td>{o.tt || '—'}<small>{o.ct || ''}</small></td>
                    <td className="g">{fmt(o.sl_yc)}</td>
                    <td className="g">{o.sl_xuat ? fmt(o.sl_xuat) : '—'}</td>
                    <td className="g">{(o.nhanh || []).length ? <b className="pnn-sl">{fmt(o.sl_nhanh)}</b> : '—'}</td>
                    <td className="g">{o.lech == null ? '—' : o.lech === 0 ? <span className="odn-chip ok">0</span> : <span className="odn-chip do">{o.lech > 0 ? '+' : ''}{fmt(o.lech)}</span>}</td>
                    <td className="g">{o.treo != null ? <span className={'odn-chip ' + (o.treo >= 3 ? 'do' : 'vang')}>{o.treo} ngày</span> : '—'}</td>
                    <td className="g"><span className={'odn-chip ' + TT_OP[o.k].cls}>{TT_OP[o.k].ten}</span></td>
                  </tr>))}</tbody>
                <tfoot><tr>
                  <td colSpan={4}><b>Tổng {fmt(opRows.length)} phiếu</b> · TB {tbN(Top.xuat, nKy)} cái xuất / ngày</td>
                  <td className="g">{fmt(Top.yc)}</td><td className="g">{fmt(Top.xuat)}</td><td className="g"><b>{fmt(Top.nh)}</b></td><td className="g">{fmt(Top.nh - Top.xuat)}</td><td /><td />
                </tr></tfoot>
              </table>)}
            {opChan}
          </div>
        </>) : (<>
          {thanhNh}
          <div className="odn-bang-khung giu-dau">
            {!d ? <div className="odn-trong">{dang ? 'Đang đối soát…' : 'Chưa có số liệu'}</div>
              : !nhLoc.length ? <div className="odn-trong">Không có phiếu nhập Nhanh nào trong khoảng ngày này{coLoc ? ' (theo bộ lọc đang chọn)' : ''}</div> : (
              <table className="odn-bang pnn-bang">
                <thead><tr>
                  {thNh('luc', 'Giờ tạo', '', { lay: (p) => `${gio(p.luc)} ${tenKho(p.kho)} ${tenKieu(p.kieu)}` })}{thNh('id', 'Phiếu Nhanh', '', { lay: (p) => '#' + p.id })}
                  {thNh('nguoi', 'Người nhập')}{thNh('mo_ta', 'Ghi chú · Phiếu Odoo', '', { lay: (p) => `${p.mo_ta || ''} ${p.odoo_txt} ${p.tt_odoo || ''}` })}
                  {thNh('so_ma', 'Số mã', 'g')}{thNh('sl', 'SL nhập', 'g')}{thNh('sl_odoo', 'Odoo xuất', 'g')}{thNh('dck', 'Đối chiếu', 'g', { lay: (p) => p.dc.ten })}
                </tr></thead>
                <tbody>{nhHien.map((p) => (
                  <tr key={p.id} className="bam" onClick={() => setMoNh(p.id)} title="Bấm xem chi tiết phiếu">
                    <td><b>{gio(p.luc)}</b><small>{tenKho(p.kho)} · {tenKieu(p.kieu)}</small></td>
                    <td className="pnn-so">#{p.id}</td>
                    <td>{p.nguoi || '—'}</td>
                    <td className="pnn-ghi"><span>{p.mo_ta || '—'}</span>{p.odoo_txt && <small>Odoo: {p.odoo_txt}{p.tt_odoo ? ' · ' + p.tt_odoo : ''}</small>}</td>
                    <td className="g">{fmt(p.so_ma)}</td>
                    <td className="g"><b className="pnn-sl">{fmt(p.sl)}</b></td>
                    <td className="g">{p.sl_odoo == null ? '—' : fmt(p.sl_odoo)}</td>
                    <td className="g"><span className={'odn-chip ' + p.dc.cls}>{p.dc.ten}</span></td>
                  </tr>))}</tbody>
                <tfoot><tr>
                  <td colSpan={5}><b>Tổng {fmt(nhRows.length)} phiếu</b> · TB {tbN(Tnh.sl, nKy)} cái nhập / ngày</td>
                  <td className="g"><b>{fmt(Tnh.sl)}</b></td><td className="g">{fmt(Tnh.od)}</td><td />
                </tr></tfoot>
              </table>)}
            {nhChan}
          </div>
        </>)}
      </div>

      {opMo && <ChiTietOdoo o={opMo} sp={sp} tenKhoOdoo={tenKhoOdoo} moNhanh={(id) => { setMoOp(null); setMoNh(id); }} dong={() => setMoOp(null)} />}
      {nhMo && <ChiTietNhanh p={nhMo} sp={sp} dong={() => setMoNh(null)} />}
    </>
  );
}

/* ================= CHI TIẾT 1 PHIẾU ODOO ================= */
function ChiTietOdoo({ o, sp, tenKhoOdoo, moNhanh, dong }) {
  useEffect(() => {
    const h = (e) => { if (e.key === 'Escape') dong(); };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  }, [dong]);
  const coNh = (o.nhanh || []).length > 0;
  const ds = useMemo(() => (o.dong || []).map((x) => {
    const s = sp[x[0]] || [];
    return { bc: x[0], ma: s[4] || x[0], yc: x[1], xuat: x[2], nh: x[3], lech: coNh ? (x[3] || 0) - (x[2] || 0) : null, n3: s[0] || '', ng: s[1] || '', h: hinh(s[2]) };
  }), [o, sp, coNh]);
  const [rows, th, thanhLoc] = useSapLoc(ds, { k: 'yc', d: -1 });
  const T = ds.reduce((a, r) => ({ yc: a.yc + (r.yc || 0), xuat: a.xuat + (r.xuat || 0), nh: a.nh + (r.nh || 0) }), { yc: 0, xuat: 0, nh: 0 });
  const TL = rows.reduce((a, r) => ({ yc: a.yc + (r.yc || 0), xuat: a.xuat + (r.xuat || 0), nh: a.nh + (r.nh || 0) }), { yc: 0, xuat: 0, nh: 0 });   // dòng Tổng theo dòng đang lọc
  const soLech = ds.filter((r) => r.lech != null && r.lech !== 0).length;
  const x = TT_OP[o.k];
  return createPortal(
    <div className="modal-nen" onClick={dong}>
      <div className="modal-hop pnn-hop" role="dialog" aria-label={'Phiếu Odoo ' + o.name} onClick={(e) => e.stopPropagation()}>
        <div className="modal-dau">
          <b>Phiếu Odoo <span className="pnn-so">{o.name}</span> <span className={'odn-chip ' + x.cls}>{x.ten}</span></b>
          <button className="modal-x" onClick={dong} aria-label="Đóng">✕</button>
        </div>
        <div className="modal-than">
          <div className={'dskn-giai ' + x.cls}><b>{x.ten}</b> — {x.mo}{o.treo != null ? ` · đã treo ${o.treo} ngày` : ''}</div>
          <div className="pnn-tt">
            <div><span>Kho xuất</span><b>{tenKhoOdoo(o.xuat)}</b></div>
            <div><span>Kho nhận (online)</span><b>{tenKhoOdoo(o.nhan)}</b></div>
            <div><span>Ngày tạo / dự kiến</span><b>{gioDu(o.tao)}</b></div>
            <div><span>Kho xuất xong</span><b>{o.xuat_luc ? gioDu(o.xuat_luc) : 'Chưa xuất'}</b></div>
            <div><span>Trạng thái Odoo</span><b>{o.tt || '—'}{o.ct ? ' · ' + o.ct : ''}</b></div>
            <div><span>Phiếu xuất</span><b>{(o.xk || []).join(', ') || '—'}</b></div>
            <div className="rong"><span>Phiếu nhập Nhanh</span><b>{coNh ? o.nhanh.map((id) => <button key={id} className="dskn-link" onClick={() => moNhanh(id)}>#{id}</button>) : 'Chưa có'}</b></div>
            {o.ghi && <div className="rong"><span>Ghi chú Odoo</span><b>{o.ghi}</b></div>}
          </div>
          <div className="odn-kpi pnn-kpi">
            <div className="odn-k"><b>{fmt(T.yc || o.sl_yc)}</b><span>Yêu cầu (cái)</span><em>{fmt(ds.length)} mã</em></div>
            <div className="odn-k"><b>{o.sl_xuat ? fmt(o.sl_xuat) : '—'}</b><span>Kho đã xuất</span><em>{o.sl_yc ? Math.round(((o.sl_xuat || 0) / o.sl_yc) * 100) + '% yêu cầu' : ''}</em></div>
            <div className="odn-k"><b>{coNh ? fmt(o.sl_nhanh) : '—'}</b><span>Nhanh đã nhập</span><em>{coNh ? o.nhanh.length + ' phiếu nhập' : 'chưa nhập'}</em></div>
            <div className={'odn-k' + (soLech ? ' do' : '')}><b>{coNh ? fmt(soLech) : '—'}</b><span>Mã lệch</span><em>{coNh ? ((o.sl_nhanh || 0) - (o.sl_xuat || 0) === 0 ? 'tổng khớp' : 'chênh ' + ((o.sl_nhanh || 0) - (o.sl_xuat || 0) > 0 ? '+' : '') + fmt((o.sl_nhanh || 0) - (o.sl_xuat || 0)) + ' cái') : ''}</em></div>
          </div>
          {thanhLoc}
          <div className="odn-bang-khung trong giu-dau">
            {!ds.length ? <div className="odn-trong">Chưa có dòng mã của phiếu này (Odoo chưa đồng bộ chi tiết)</div> : (
            <table className="odn-bang pnn-bang">
              <thead><tr>
                <th className="g">Hình</th>{th('ma', 'Mã hàng', '', { lay: (r) => `${r.ma} ${r.bc}` })}{th('n3', 'Nhóm hàng', '', { lay: (r) => `${r.n3} ${r.ng}` })}{th('yc', 'Yêu cầu', 'g')}{th('xuat', 'Kho xuất', 'g')}{th('nh', 'Nhanh nhập', 'g')}{th('lech', 'Lệch', 'g')}
              </tr></thead>
              <tbody>{rows.map((r) => (
                <tr key={r.bc} className={r.lech != null && r.lech !== 0 ? 'pnn-lech' : ''}>
                  <td className="g"><AnhSp url={r.h} ma={r.ma} ten={r.n3} co={52} /></td>
                  <td><b>{r.ma}</b><small>{r.bc}</small></td>
                  <td>{r.n3 || '—'}<small>{r.ng}</small></td>
                  <td className="g">{fmt(r.yc)}</td>
                  <td className="g">{r.xuat ? fmt(r.xuat) : '—'}</td>
                  <td className="g">{r.nh != null ? <b className="pnn-sl">{fmt(r.nh)}</b> : '—'}</td>
                  <td className="g">{r.lech == null ? '—' : r.lech === 0 ? <span className="odn-chip ok">khớp</span> : <span className="odn-chip do">{r.lech > 0 ? '+' : ''}{fmt(r.lech)}</span>}</td>
                </tr>))}</tbody>
              <tfoot><tr>
                <td colSpan={3}><b>Tổng {fmt(rows.length)} mã</b></td>
                <td className="g">{fmt(TL.yc)}</td><td className="g">{fmt(TL.xuat)}</td><td className="g"><b>{coNh ? fmt(TL.nh) : '—'}</b></td>
                <td className="g">{coNh ? (TL.nh - TL.xuat === 0 ? '✓' : (TL.nh - TL.xuat > 0 ? '+' : '') + fmt(TL.nh - TL.xuat)) : '—'}</td>
              </tr></tfoot>
            </table>)}
          </div>
          <div className="pnn-nut"><button className="odn-nut-phu" onClick={dong}>Đóng</button></div>
        </div>
      </div>
    </div>, document.body);
}

/* ================= CHI TIẾT 1 PHIẾU NHẬP NHANH ================= */
function ChiTietNhanh({ p, sp, dong }) {
  useEffect(() => {
    const h = (e) => { if (e.key === 'Escape') dong(); };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  }, [dong]);
  const coOdoo = (p.odoo || []).length > 0;
  const ds = useMemo(() => (p.dong || []).map((x) => {
    const s = sp[x[0]] || [];
    return { bc: x[0], ma: x[1] || s[4] || x[0], sl: x[2] || 0, od: x[3], lech: x[3] == null ? null : (x[2] || 0) - x[3], n3: s[0] || '', ng: s[1] || '', h: hinh(s[2]), gia: s[3] };
  }), [p, sp]);
  const [rows, th, thanhLoc] = useSapLoc(ds, { k: 'sl', d: -1 });
  const T = ds.reduce((o, r) => ({ sl: o.sl + r.sl, od: o.od + (r.od || 0) }), { sl: 0, od: 0 });
  const TL = rows.reduce((o, r) => ({ sl: o.sl + r.sl, od: o.od + (r.od || 0) }), { sl: 0, od: 0 });   // dòng Tổng theo dòng đang lọc
  const soLech = ds.filter((r) => coOdoo && r.lech !== 0).length;

  const inPhieu = () => {
    const w = window.open('', '_blank');
    if (!w) return;
    const e = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const dongHtml = rows.map((r, i) => `<tr><td class="g">${i + 1}</td><td><b>${e(r.ma)}</b><br><small>${e(r.bc)}</small></td><td>${e(r.n3)}</td><td>${e(r.ng)}</td>`
      + `<td class="g">${r.gia ? fmt(r.gia) : ''}</td><td class="g"><b>${fmt(r.sl)}</b></td>${coOdoo ? `<td class="g">${r.od == null ? '—' : fmt(r.od)}</td><td class="g">${r.lech == null ? 'không có trên Odoo' : r.lech === 0 ? '✓' : (r.lech > 0 ? '+' : '') + fmt(r.lech)}</td>` : ''}</tr>`).join('');
    w.document.write(`<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Phiếu nhập Nhanh #${p.id}</title><style>
      @page{size:A4;margin:12mm} body{font:12px/1.45 Arial,sans-serif;color:#1d2433;margin:0}
      h1{font-size:18px;margin:0 0 2px} .phu{color:#5a6782;margin-bottom:10px}
      .tt{display:grid;grid-template-columns:repeat(4,1fr);gap:6px 14px;border:1px solid #cfd6e0;border-radius:6px;padding:8px 10px;margin-bottom:10px}
      .tt span{color:#5a6782;font-size:11px}.tt b{display:block;font-size:13px;color:#1d2433}
      table{width:100%;border-collapse:collapse}th,td{border:1px solid #cfd6e0;padding:4px 6px;vertical-align:top}th{background:#eef2f5;font-size:11px}
      td.g,th.g{text-align:center} small{color:#5a6782} tfoot td{font-weight:700;background:#f6f8fa}
      .ky{display:flex;justify-content:space-around;margin-top:28px;text-align:center}.ky div{width:30%}.ky small{display:block;margin-top:52px}
    </style></head><body>
      <h1>PHIẾU NHẬP KHO NHANH.VN #${p.id}</h1><div class="phu">In lúc ${gioDu(new Date())}</div>
      <div class="tt"><div><span>Ngày giờ tạo</span><b>${gioDu(p.luc)}</b></div><div><span>Kho nhập</span><b>${e(tenKho(p.kho))}</b></div>
        <div><span>Người nhập</span><b>${e(p.nguoi || '—')}</b></div><div><span>Kiểu</span><b>${e(tenKieu(p.kieu))}</b></div>
        <div style="grid-column:span 2"><span>Ghi chú</span><b>${e(p.mo_ta || '—')}</b></div>
        <div style="grid-column:span 2"><span>Phiếu Odoo</span><b>${e((p.odoo || []).join(', ') || 'Không có')}${p.tt_odoo ? ' · ' + e(p.tt_odoo) : ''}</b></div></div>
      <table><thead><tr><th class="g">#</th><th>Mã hàng</th><th>Nhóm hàng</th><th>Ngành</th><th class="g">Giá niêm yết</th><th class="g">SL nhập</th>${coOdoo ? '<th class="g">Odoo xuất</th><th class="g">Lệch</th>' : ''}</tr></thead>
      <tbody>${dongHtml}</tbody><tfoot><tr><td colspan="5">Tổng ${fmt(ds.filter((r) => r.sl > 0).length)} mã</td><td class="g">${fmt(T.sl)}</td>${coOdoo ? `<td class="g">${fmt(T.od)}</td><td class="g">${T.sl - T.od === 0 ? '✓' : (T.sl - T.od > 0 ? '+' : '') + fmt(T.sl - T.od)}</td>` : ''}</tr></tfoot></table>
      <div class="ky"><div><b>Người nhập</b><small>(ký, ghi rõ họ tên)</small></div><div><b>Người kiểm</b><small>(ký, ghi rõ họ tên)</small></div></div>
      <script>window.onload=function(){window.print()}</script></body></html>`);
    w.document.close();
  };

  return createPortal(
    <div className="modal-nen" onClick={dong}>
      <div className="modal-hop pnn-hop" role="dialog" aria-label={'Phiếu nhập Nhanh ' + p.id} onClick={(e) => e.stopPropagation()}>
        <div className="modal-dau">
          <b>Phiếu nhập Nhanh.vn <span className="pnn-so">#{p.id}</span> <span className={'odn-chip ' + p.dc.cls}>{p.dc.ten}</span></b>
          <button className="modal-x" onClick={dong} aria-label="Đóng">✕</button>
        </div>
        <div className="modal-than">
          <div className="pnn-tt">
            <div><span>Ngày giờ tạo</span><b>{gioDu(p.luc)}</b></div>
            <div><span>Kho nhập</span><b>{tenKho(p.kho)}</b></div>
            <div><span>Người nhập</span><b>{p.nguoi || '—'}</b></div>
            <div><span>Kiểu</span><b>{tenKieu(p.kieu)}</b></div>
            <div className="rong"><span>Ghi chú</span><b>{p.mo_ta || '—'}</b></div>
            <div className="rong"><span>Phiếu Odoo</span><b>{coOdoo ? p.odoo.join(', ') : 'Không có (nhập khác)'}{p.tt_odoo ? ' · ' + p.tt_odoo : ''}</b></div>
          </div>
          <div className="odn-kpi pnn-kpi">
            <div className="odn-k"><b>{fmt(ds.filter((r) => r.sl > 0).length)}</b><span>Mã hàng</span></div>
            <div className="odn-k"><b>{fmt(T.sl)}</b><span>SL nhập (cái)</span></div>
            <div className="odn-k"><b>{coOdoo ? fmt(T.od) : '—'}</b><span>Odoo đã xuất</span></div>
            <div className={'odn-k' + (soLech ? ' do' : '')}><b>{coOdoo ? fmt(soLech) : '—'}</b><span>Mã lệch Odoo</span><em>{coOdoo ? (T.sl - T.od === 0 ? 'tổng khớp' : 'chênh ' + (T.sl - T.od > 0 ? '+' : '') + fmt(T.sl - T.od) + ' cái') : ''}</em></div>
          </div>
          {thanhLoc}
          <div className="odn-bang-khung trong giu-dau">
            <table className="odn-bang pnn-bang">
              <thead><tr>
                <th className="g">Hình</th>{th('ma', 'Mã hàng', '', { lay: (r) => `${r.ma} ${r.bc}` })}{th('n3', 'Nhóm hàng', '', { lay: (r) => `${r.n3} ${r.ng}` })}{th('gia', 'Giá niêm yết', 'g')}{th('sl', 'SL nhập', 'g')}
                {coOdoo && th('od', 'Odoo xuất', 'g')}{coOdoo && th('lech', 'Lệch', 'g')}
              </tr></thead>
              <tbody>{rows.map((r) => (
                <tr key={r.bc} className={coOdoo && r.lech !== 0 ? 'pnn-lech' : ''}>
                  <td className="g"><AnhSp url={r.h} ma={r.ma} ten={r.n3} co={52} /></td>
                  <td><b>{r.ma}</b><small>{r.bc}</small></td>
                  <td>{r.n3 || '—'}<small>{r.ng}</small></td>
                  <td className="g">{r.gia ? fmt(r.gia) : '—'}</td>
                  <td className="g"><b className="pnn-sl">{fmt(r.sl)}</b></td>
                  {coOdoo && <td className="g">{r.od == null ? '—' : fmt(r.od)}</td>}
                  {coOdoo && <td className="g">{r.lech == null ? <span className="odn-chip do">không có trên Odoo</span> : r.lech === 0 ? <span className="odn-chip ok">khớp</span>
                    : <span className="odn-chip do">{r.lech > 0 ? '+' : ''}{fmt(r.lech)}</span>}</td>}
                </tr>))}</tbody>
              <tfoot><tr>
                <td colSpan={4}><b>Tổng {fmt(rows.filter((r) => r.sl > 0).length)} mã</b></td>
                <td className="g"><b>{fmt(TL.sl)}</b></td>
                {coOdoo && <td className="g">{fmt(TL.od)}</td>}{coOdoo && <td className="g">{TL.sl - TL.od === 0 ? '✓' : (TL.sl - TL.od > 0 ? '+' : '') + fmt(TL.sl - TL.od)}</td>}
              </tr></tfoot>
            </table>
          </div>
          <div className="pnn-nut">
            <button className="odn-nut-phu" onClick={inPhieu}>In phiếu</button>
            <button className="odn-nut-phu" onClick={dong}>Đóng</button>
          </div>
        </div>
      </div>
    </div>, document.body);
}
