// ============================================================================
// NEW - 3.187.0: QUẢN TRỊ (SQL 330) — bàn điều khiển của lãnh đạo, mở bằng key riêng.
//   Cổng key: chỉ Điều phối / Quản trị nhập được; sai 5 lần khoá 15 phút; phiên tự đóng sau 8 giờ.
//   Mọi lần mở khoá, mở thẻ, xem số, in, xuất, đổi key, đặt mục tiêu đều ghi nhật ký (không sửa / xoá được).
//   Ba khối bán: Cửa hàng (bán chính + sale tại cửa hàng) · Online (kênh, sàn) · Đội sale (mỗi đội = 1 cửa hàng).
//   Thẻ: Tổng quan · Cửa hàng · Online · Đội sale · Ngành hàng · Kiểm soát · Nhật ký · Cài đặt. Xuất: Báo cáo PDF A4 + Excel.
//   Quy ước: tổng doanh thu / số lượng KHÔNG gồm Phụ kiện (hiện riêng).
// ============================================================================
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { sb } from '../lib/supabase.js';
import { useApp } from '../App.jsx';
import { DateBox, isoVN } from '../lib/ui.jsx';
import { IcRefresh, IcAlert, IcShield } from '../lib/icons.jsx';
import NutXuat from '../lib/bao-cao/NutXuat.jsx';
import { fmt, tien, tbN, tbTien, ngayVN, pt, chuan, tongKenh, thangNay, canhBao } from './quantri/chung.js';
import { TongQuan, CuaHang, DoiSale, Online, NganhHang, KiemSoat, TheSo } from './quantri/Tab.jsx';
import NhatKy from './quantri/NhatKy.jsx';
import CaiDat from './quantri/CaiDat.jsx';

const SS = 'ns_qt_v1';      // phiên Quản Trị: chỉ giữ trong thẻ trình duyệt này (đóng thẻ = khoá lại)
const LS = 'ns_qt_loc_v1';  // bộ lọc kỳ + thẻ đang xem
const docJ = (st, k) => { try { return JSON.parse(st.getItem(k)) || null; } catch { return null; } };
const ghiJ = (st, k, v) => { try { if (v == null) st.removeItem(k); else st.setItem(k, JSON.stringify(v)); } catch { /* bỏ qua */ } };
const truNgay = (iso, n) => { const d = new Date(iso + 'T00:00:00'); d.setDate(d.getDate() - n); return isoVN(d); };
const dauThang = (iso) => iso.slice(0, 8) + '01';
const cuoiThangTruoc = (iso) => truNgay(dauThang(iso), 1);
const gioPhut = (s) => (s ? new Date(s).toLocaleString('vi', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) : '');
const THE = [['tq', 'Tổng quan'], ['ch', 'Cửa hàng'], ['onl', 'Online'], ['doi', 'Đội sale'], ['ng', 'Ngành hàng'], ['ks', 'Kiểm soát'], ['nk', 'Nhật ký'], ['cd', 'Cài đặt']];

export default function QuanTri() {
  const { user, baoToast } = useApp();
  const [phien, setPhien] = useState(() => {
    const p = docJ(sessionStorage, SS);
    return p && p.ma === user.ma_dang_nhap && Date.parse(p.het_han) > Date.now() ? p : null;
  });
  const [kiemXong, setKiemXong] = useState(!phien);
  const khoa = useCallback((thongBao) => {
    ghiJ(sessionStorage, SS, null); setPhien(null); setKiemXong(true);
    if (thongBao) baoToast?.(thongBao, 'warn');
  }, [baoToast]);

  // Phiên còn trên máy → hỏi máy chủ phiên còn sống không (có thể đã bị đóng / đổi key)
  useEffect(() => {
    if (!phien || kiemXong) return;
    sb.rpc('fn_qt_kiem', { p_token: user.token, p_qt: phien.qt }).then(({ data, error }) => {
      if (error || !data?.ok) { khoa(error && /QT_HET_PHIEN/.test(error.message) ? 'Phiên Quản Trị đã hết — nhập lại key' : null); return; }
      const p = { ...phien, chu: !!data.chu, het_han: data.het_han };
      ghiJ(sessionStorage, SS, p); setPhien(p); setKiemXong(true);
    });
  }, [phien, kiemXong, user.token, khoa]);

  // Tự khoá khi tới giờ hết hạn
  useEffect(() => {
    if (!phien) return undefined;
    const t = setTimeout(() => khoa('Phiên Quản Trị đã hết giờ — nhập lại key'), Math.max(0, Date.parse(phien.het_han) - Date.now()));
    return () => clearTimeout(t);
  }, [phien, khoa]);

  const goi = useCallback(async (fn, args = {}) => {
    if (!phien) return { data: null, error: { message: 'Chưa mở khoá' } };
    const r = await sb.rpc(fn, { p_token: user.token, p_qt: phien.qt, ...args });
    if (r.error && /QT_HET_PHIEN/.test(r.error.message || '')) {
      khoa(r.error.message.replace(/^.*QT_HET_PHIEN:\s*/, '') || 'Phiên Quản Trị đã hết');
      return { data: null, error: { message: 'Phiên Quản Trị đã hết' } };
    }
    return r;
  }, [phien, user.token, khoa]);

  if (!phien) return <Cong user={user} moKhoa={(p) => { ghiJ(sessionStorage, SS, p); setPhien(p); setKiemXong(true); }} />;
  if (!kiemXong) return <div className="odn-trong">Đang kiểm tra phiên Quản Trị…</div>;
  return <BanDieuKhien user={user} phien={phien} goi={goi} baoToast={baoToast}
    thoat={async () => { await sb.rpc('fn_qt_thoat', { p_token: user.token, p_qt: phien.qt }); khoa(); }} />;
}

/* ===================== CỔNG KEY ===================== */
function Cong({ user, moKhoa }) {
  const [key, setKey] = useState('');
  const [hien, setHien] = useState(false);
  const [dang, setDang] = useState(false);
  const [bao, setBao] = useState(null);   // { muc, chu }
  const o = useRef(null);
  const [tt, setTt] = useState(null);     // NEW - 3.189.0: { co_key, chu } — chưa có key thì chủ hệ thống cài key lần đầu ngay tại đây
  useEffect(() => { sb.rpc('fn_qt_trang_thai', { p_token: user.token }).then(({ data }) => setTt(data || { co_key: true }), () => setTt({ co_key: true })); }, [user.token]);
  useEffect(() => { o.current?.focus(); }, [tt]);
  const gui = async (e) => {
    e?.preventDefault();
    if (!key.trim() || dang) return;
    setDang(true); setBao(null);
    const { data, error } = await sb.rpc('fn_qt_vao', { p_token: user.token, p_key: key });
    setDang(false); setKey('');
    if (error) { setBao({ muc: 'do', chu: /khởi tạo/i.test(error.message) ? 'Quản Trị chưa được cài key. Liên hệ tài khoản quản trị chính.' : error.message }); return; }
    if (data?.ok) { moKhoa({ qt: data.qt, het_han: data.het_han, chu: !!data.chu, ma: user.ma_dang_nhap, ten: data.ten }); return; }
    if (data?.khoa) setBao({ muc: 'do', chu: data.loi });
    else if (data?.loi) setBao({ muc: 'do', chu: data.loi });
    else setBao({ muc: data?.con > 1 ? 'vang' : 'do', chu: data?.con > 0 ? `Key không đúng — còn ${data.con} lần thử trước khi tạm khoá.` : 'Key không đúng — Quản Trị đã tạm khoá với tài khoản này.' });
    o.current?.focus();
  };
  if (!tt) return <div className="odn-trong">Đang mở Quản Trị…</div>;
  if (!tt.co_key) return <CaiKeyDau user={user} chu={!!tt.chu} xong={() => setTt({ ...tt, co_key: true })} />;
  return (
    <div className="qt-cong">
      <form className="qt-cong-hop" onSubmit={gui}>
        <div className="qt-cong-ic"><IcShield /></div>
        <h1>Quản Trị</h1>
        <p>Khu vực kiểm soát doanh thu và bán hàng toàn công ty. Nhập key để mở. Mọi lần mở và thao tác đều được ghi lại.</p>
        <label className="qt-cong-o">
          <input ref={o} type={hien ? 'text' : 'password'} value={key} onChange={(e) => setKey(e.target.value)}
            autoComplete="off" autoCapitalize="off" spellCheck={false} placeholder="Nhập key Quản Trị" aria-label="Key Quản Trị" />
          <button type="button" className="tts-link" onClick={() => setHien((x) => !x)}>{hien ? 'Ẩn' : 'Hiện'}</button>
        </label>
        {bao && <div className={'odn-bao ' + bao.muc}><IcAlert /> {bao.chu}</div>}
        <button className="btn btn-ai" type="submit" disabled={!key.trim() || dang}>{dang ? 'Đang kiểm tra…' : 'Mở khoá'}</button>
        <small>Đăng nhập: {user.ten || user.ma_dang_nhap} · {user.ma_dang_nhap}</small>
      </form>
    </div>
  );
}

/* NEW - 3.189.0: Cài key lần đầu — chỉ tài khoản chủ hệ thống (NS00490), chỉ khi Quản Trị chưa có key.
   Máy chủ (fn_qt_khoi_tao) tự từ chối nếu đã có key hoặc không phải chủ; mọi lần thử đều ghi nhật ký. */
function CaiKeyDau({ user, chu, xong }) {
  const [moi, setMoi] = useState('');
  const [lai, setLai] = useState('');
  const [hien, setHien] = useState(false);
  const [dang, setDang] = useState(false);
  const [bao, setBao] = useState(null);
  const gui = async (e) => {
    e.preventDefault(); setBao(null);
    if (!/^\S{6,32}$/.test(moi)) { setBao({ muc: 'do', chu: 'Key cần 6–32 ký tự, không có khoảng trắng.' }); return; }
    if (moi !== lai) { setBao({ muc: 'do', chu: 'Hai lần nhập key chưa khớp.' }); return; }
    setDang(true);
    const { data, error } = await sb.rpc('fn_qt_khoi_tao', { p_token: user.token, p_key_moi: moi });
    setDang(false);
    if (error || !data?.ok) { setBao({ muc: 'do', chu: error?.message || data?.loi || 'Không cài được key' }); return; }
    setMoi(''); setLai(''); xong();
  };
  return (
    <div className="qt-cong">
      <form className="qt-cong-hop" onSubmit={gui}>
        <div className="qt-cong-ic"><IcShield /></div>
        <h1>Cài key Quản Trị</h1>
        {chu ? <>
          <p>Quản Trị chưa có key. Anh đặt key lần đầu tại đây; từ lần sau mọi người phải nhập key này mới vào được. Đổi key về sau ở thẻ Cài đặt.</p>
          <label className="qt-cong-o">
            <input type={hien ? 'text' : 'password'} value={moi} onChange={(e) => setMoi(e.target.value)} autoFocus
              autoComplete="new-password" autoCapitalize="off" spellCheck={false} placeholder="Key mới (6–32 ký tự)" aria-label="Key mới" />
            <button type="button" className="tts-link" onClick={() => setHien((x) => !x)}>{hien ? 'Ẩn' : 'Hiện'}</button>
          </label>
          <label className="qt-cong-o">
            <input type={hien ? 'text' : 'password'} value={lai} onChange={(e) => setLai(e.target.value)}
              autoComplete="new-password" autoCapitalize="off" spellCheck={false} placeholder="Nhập lại key" aria-label="Nhập lại key" />
          </label>
          {bao && <div className={'odn-bao ' + bao.muc}><IcAlert /> {bao.chu}</div>}
          <button className="btn btn-ai" type="submit" disabled={dang || !moi || !lai}>{dang ? 'Đang cài…' : 'Cài key'}</button>
        </> : <p>Quản Trị chưa có key. Tài khoản quản trị chính cần cài key lần đầu trước khi mọi người vào được.</p>}
        <small>Đăng nhập: {user.ten || user.ma_dang_nhap} · {user.ma_dang_nhap}</small>
      </form>
    </div>
  );
}

/* ===================== BÀN ĐIỀU KHIỂN ===================== */
function BanDieuKhien({ user, phien, goi, baoToast, thoat }) {
  const homNay = isoVN(), homQua = truNgay(homNay, 1);
  const ls0 = useMemo(() => docJ(localStorage, LS) || {}, []);
  const [tu, setTu] = useState(ls0.tu || dauThang(homNay));
  const [den, setDen] = useState(ls0.den || homNay);
  const [the, setThe] = useState(ls0.the || 'tq');
  const [d, setD] = useState(null);
  const [dang, setDang] = useState(false);
  const [loi, setLoi] = useState('');
  const [lan, setLan] = useState(0);
  const lanGoi = useRef(0);
  useEffect(() => { ghiJ(localStorage, LS, { tu, den, the }); }, [tu, den, the]);

  // Số liệu: chỉ tải cho các thẻ số (Nhật ký, Cài đặt tự tải phần mình)
  const canSo = !['nk', 'cd'].includes(the);
  useEffect(() => {
    if (!canSo) return;
    const l = ++lanGoi.current;
    setDang(true); setLoi('');
    goi('fn_qt_tong', { p_tu: tu, p_den: den }).then(({ data, error }) => {
      if (l !== lanGoi.current) return;
      setDang(false);
      if (error) { setLoi(error.message || 'Không tải được'); return; }
      setD(data);
    });
  }, [tu, den, lan, goi, canSo]);

  // Nhật ký: mở thẻ
  const daGhi = useRef('');
  useEffect(() => {
    if (daGhi.current === the) return;
    daGhi.current = the;
    goi('fn_qt_ghi', { p_hanh_dong: 'mo_man', p_man: the, p_chi_tiet: null });
  }, [the, goi]);

  const c = useMemo(() => chuan(d), [d]);
  const tk = useMemo(() => (c ? tongKenh(c) : null), [c]);
  const th = useMemo(() => (c ? thangNay(c) : null), [c]);
  const cb = useMemo(() => (c ? canhBao(c) : []), [c]);
  const nDo = cb.filter((x) => x.muc === 'do').length;
  const n = c?.n || 1;
  const t = tk?.tong || {}, t0 = tk?.tong0 || {};
  const don = c ? [...c.don.entries()].filter(([k]) => k.startsWith('ONL:')).reduce((s, [, v]) => ({ so: s.so + v.so, huy: s.huy + v.huy }), { so: 0, huy: 0 }) : null;
  const tTh = th?.dong[0];

  const NHANH = [
    ['Hôm nay', homNay, homNay], ['Hôm qua', homQua, homQua], ['7 ngày qua', truNgay(homQua, 6), homQua],
    ['Tháng này', dauThang(homNay), homNay], ['Tháng trước', dauThang(cuoiThangTruoc(homNay)), cuoiThangTruoc(homNay)], ['30 ngày qua', truNgay(homQua, 29), homQua],
  ];
  const kyChu = c ? `${ngayVN(c.tu)} – ${ngayVN(c.den)} · ${n} ngày` : '';
  const ghi = (hd, ct) => goi('fn_qt_ghi', { p_hanh_dong: hd, p_man: the, p_chi_tiet: ct });

  return (
    <>
      <div className="cmdbar dh-cmd">
        <div className="dh-cmd-chu">
          <h1>Quản Trị</h1>
          <div className="sub">
            Doanh thu và bán hàng toàn công ty · cửa hàng, online, đội sale
            <span className="odn-chip ok qt-phien"><IcShield /> {phien.ten || user.ten} · mở đến {gioPhut(phien.het_han)}</span>
          </div>
        </div>
        <div className="dh-cmd-nut">
          {canSo && <button className="dh-nut-trang" onClick={() => setLan((x) => x + 1)} disabled={dang}><IcRefresh /> {dang ? 'Đang tải…' : 'Tải lại'}</button>}
          <button className="dh-nut-trang" onClick={thoat}>Khoá Quản Trị</button>
        </div>
      </div>

      <div className="odn tts bo sch qt">
        {canSo && (<>
          <div className="odn-loc">
            <DateBox label="Từ" value={tu} onChange={(v) => { setTu(v); if (v > den) setDen(v); }} />
            <DateBox label="Đến" value={den} onChange={(v) => { setDen(v); if (v < tu) setTu(v); }} />
            <span className="sch-day" />
            <NutXuat sanSang={!!c && !dang}
              taoBaoCao={async (bao) => { ghi('in_bao_cao', { ky: kyChu }); return (await import('./quantri/xuat.js')).taoPdf(c, { nguoi: user.ten || user.ma_dang_nhap }, bao); }}
              taoDuLieu={async (bao) => { ghi('xuat_excel', { ky: kyChu }); return (await import('./quantri/xuat.js')).taoExcel(c, bao); }}
              ghiChu="Xuất đúng kỳ đang xem · mỗi lần xuất được ghi nhật ký" />
          </div>
          <div className="tts-nhanh">
            {NHANH.map(([ten, a, b]) => <button key={ten} className={tu === a && den === b ? 'on' : ''} onClick={() => { setTu(a); setDen(b); }}>{ten}</button>)}
            {c && <span className="odn-phu">{kyChu} · so với {ngayVN(c.tu0).slice(0, 5)} – {ngayVN(c.den0).slice(0, 5)}</span>}
          </div>
          {loi && <div className="odn-bao do"><IcAlert /> Không tải được: {loi} <button onClick={() => setLan((x) => x + 1)}>Thử lại</button></div>}
          {/* 3.190.0: ô tổng hợp — TB / NGÀY là số lớn; tổng kỳ và so kỳ trước ở dòng dưới */}
          <div className="qt-kpi">
            <TheSo lon ten="Doanh thu · trung bình mỗi ngày" so={c ? tbTien(t.dt, n) : '…'} donVi="/ ngày"
              tong={c ? `Tổng ${tien(t.dt)} trong ${n} ngày` : ''} moi={t.dt} cu={c ? t0.dt : null}
              phu={c ? `Không gồm phụ kiện (${fmt(tk.pk.sl)} cái · ${tien(tk.pk.dt)} tính riêng)` : ''} />
            <TheSo lon ten="Số lượng bán · trung bình mỗi ngày" so={c ? tbN(t.sl, n) : '…'} donVi="cái / ngày"
              tong={c ? `Tổng ${fmt(t.sl)} cái` : ''} moi={t.sl} cu={c ? t0.sl : null}
              phu={c && t.sl ? `Giá trị TB ${tien(t.dt / t.sl)} / cái · kỳ trước ${t0.sl ? tien(t0.dt / t0.sl) : '—'}` : ''} />
            <TheSo ten="Tháng này" muc={tTh?.datDu != null ? (tTh.datDu >= 1 ? 'ok' : tTh.datDu >= 0.9 ? 'vang' : 'do') : ''}
              so={tTh ? (tTh.muc?.dt ? `${Math.round(tTh.dat * 100)}%` : tien(tTh.dt)) : '…'} donVi={tTh?.muc?.dt ? 'mục tiêu' : ''}
              tong={tTh ? (tTh.muc?.dt ? `Đạt ${tien(tTh.dt)} / ${tien(tTh.muc.dt)}` : `TB ${tien(tTh.dt / Math.max(1, th.qua))} / ngày`) : ''}
              phu={tTh ? (tTh.muc?.dt ? `Dự báo cuối tháng ${Math.round(tTh.datDu * 100)}%` : `Dự báo cuối tháng ${tien(tTh.du)}`) : ''} />
            <TheSo ten="Đơn online" so={don ? fmt(don.so) : '…'} donVi="đơn"
              tong={don ? `TB ${tbN(don.so, n)} đơn / ngày` : ''} phu={don ? `Huỷ / hoàn ${fmt(don.huy)} đơn · ${pt(don.huy, don.so + don.huy)}` : ''} />
            <TheSo ten="Cần xử lý" muc={nDo ? 'do' : c ? 'ok' : ''} so={c ? fmt(nDo) : '…'} donVi="điểm"
              tong={c ? `${fmt(cb.length - nDo)} điểm theo dõi khác` : ''} phu={c ? 'Bấm để xem thẻ Kiểm soát' : ''} onClick={c ? () => setThe('ks') : undefined} />
          </div>
        </>)}

        <div className="tss-seg sch-the">
          {THE.map(([k, ten]) => <button key={k} className={the === k ? 'on' : ''} onClick={() => setThe(k)}>
            {ten}{k === 'ks' && nDo ? <i className="qt-dem">{nDo}</i> : null}</button>)}
        </div>

        {the === 'nk' ? <NhatKy goi={goi} />
          : the === 'cd' ? <CaiDat goi={goi} phien={phien} baoToast={baoToast} doi={() => setLan((x) => x + 1)} />
            : !c ? <div className="odn-trong">{dang ? 'Đang tải số liệu…' : 'Chưa có số liệu'}</div>
              : the === 'tq' ? <TongQuan c={c} chonThe={setThe} />
                : the === 'ch' ? <CuaHang c={c} />
                  : the === 'onl' ? <Online c={c} />
                    : the === 'doi' ? <DoiSale c={c} />
                      : the === 'ng' ? <NganhHang c={c} />
                        : <KiemSoat c={c} />}
        {c && canSo && <p className="sch-ghi">Số liệu tự làm mới mỗi 15 phút. Cửa hàng có số từ 01/06/2026, đội sale từ 06/08/2026, online từ 01/10/2026.
          {c.du_lieu?.CH ? ` Số bán cửa hàng mới nhất ${ngayVN(c.du_lieu.CH)}.` : ''}</p>}
      </div>
    </>
  );
}
