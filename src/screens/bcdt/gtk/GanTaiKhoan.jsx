// NEW - 3.242.0: GÁN TÀI KHOẢN TIKTOK (phần Online của Báo cáo doanh thu & hàng hóa) — chỉ Quản trị (SQL 396b)
// Hộp nổi (toàn màn trên iPhone): ánh xạ tài khoản TikTok → loại (Cửa hàng · Kênh công ty · KOL · Đội sale · Khác) + cửa hàng / đội sale.
// Lưu bằng fn_bc_gtk_luu: ghi tt_creator, nhật ký bc_gtk_nk, số cũ (bcn_ngay / bcn_sp) đi theo ánh xạ mới. Lưu xong gọi xong() để phần Online tải lại.
// Props: ctx (xem BaoCaoDTHH.jsx) · dong() đóng hộp · xong() báo phần Online tải lại số
import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Sel } from '../../../lib/ui.jsx';
import { n0, fmt, tienNgan, ngayVN, ddmm, congNgay, goiPt, KV_MAU, KV_TEN, KV_THU_TU } from '../chung.js';
import './gtk.css';

const LOAI = { CH: 'Cửa hàng', KENH: 'Kênh công ty', KOL: 'KOL', DOISALE: 'Đội sale', KHAC: 'Khác' };
const LOAI_MAU = { CH: '#3FB6A8', KENH: '#4D8FD6', KOL: '#CBA45A', DOISALE: '#B07D2B', KHAC: '#8C9BAB' };
// nhóm số liệu (nguồn bcn) mà tài khoản đang được tính vào
const NGUON = [['tt_kenh', 'Kênh công ty', '#4D8FD6'], ['tt_ch', 'TikTok cửa hàng', '#3FB6A8'], ['tt_doisale', 'Đội sale', '#B07D2B'],
  ['tt_kol', 'KOL', '#CBA45A'], ['tt_khac', 'Khác / chưa gán', '#8C9BAB']];
const LOC_LOAI = [{ value: '', label: 'Tất cả loại' }, ...Object.entries(LOAI).map(([k, t]) => ({ value: k, label: t })), { value: '-', label: 'Chưa gán loại' }];
const OPT_LOAI = [...Object.entries(LOAI).map(([k, t]) => ({ value: k, label: t })), { value: '', label: '— Bỏ gán (chưa gán loại) —' }];
const COT = [
  ['ten', 'Tài khoản', 'trai'], ['loai', 'Loại', 'giua'], ['ch', 'Cửa hàng / đội', 'trai'],
  ['tb', 'Doanh thu TB/ngày', 'phai'], ['dt', 'Doanh thu kỳ', 'phai'], ['dn', 'Đơn TB/ngày', 'giua'], ['don', 'Đơn kỳ', 'giua'],
  ['gtd', 'Giá trị TB/đơn', 'phai'], ['lan', 'Lần bán cuối', 'giua'],
];
const boDau = (x) => String(x ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
const gioPhut = (ts) => (ts ? String(ts).slice(11, 16) : '');

function useHep() {
  const q = '(max-width: 760px)';
  const [hep, setHep] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches);
  useEffect(() => { const m = window.matchMedia(q); const f = () => setHep(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  return hep;
}

export default function GanTaiKhoan({ ctx, dong, xong }) {
  const admin = !!ctx?.q?.admin;
  const hep = useHep();
  const [kyGtk, setKyGtk] = useState('bc');
  const [tu, den] = kyGtk === '30' ? [congNgay(ctx.homQua, -29), ctx.homQua] : kyGtk === '90' ? [congNgay(ctx.homQua, -89), ctx.homQua] : [ctx.tu, ctx.den];
  const [d, setD] = useState(null);
  const [loi, setLoi] = useState('');
  const [dang, setDang] = useState(false);
  const [nk, setNk] = useState(null);
  const [tim, setTim] = useState('');
  const [locLoai, setLocLoai] = useState('');
  const [chip, setChip] = useState('');   // '' | chua_loai | chua_ch | nghi_kol
  const [chiCoDon, setChiCoDon] = useState(false);
  const [sap, setSap] = useState({ k: 'tb', tang: false });
  const [sua, setSua] = useState(null);   // { handle, loai, ma }
  const [loiSua, setLoiSua] = useState('');
  const [dangLuu, setDangLuu] = useState(false);
  const [vuaSua, setVuaSua] = useState(() => new Map());   // handle → kết quả lưu (dòng vừa sửa ở lại bộ lọc hiện tại)
  const [chTab, setChTab] = useState('chua');
  const [moNk, setMoNk] = useState(false);

  const tai = useCallback(async (em) => {
    if (!admin) return;
    if (!em) setDang(true);
    try { setD(await goiPt('fn_bc_gtk_ds', { p_token: ctx.user.token, p_tu: tu, p_den: den })); setLoi(''); }
    catch (e) { setLoi(e.message); }
    finally { setDang(false); }
  }, [admin, ctx.user.token, tu, den]);
  const taiNk = useCallback(async () => {
    if (!admin) return;
    try { setNk(await goiPt('fn_bc_gtk_nk', { p_token: ctx.user.token })); } catch (e) { setNk({ loi: e.message }); }
  }, [admin, ctx.user.token]);
  useEffect(() => { tai(false); }, [tai, ctx.lan]);
  useEffect(() => { taiNk(); }, [taiNk]);

  // khoá cuộn trang phía sau, Esc để đóng
  useEffect(() => {
    const cu = document.body.style.overflow; document.body.style.overflow = 'hidden';
    const k = (e) => { if (e.key === 'Escape' && !document.querySelector('.sel-pop-fixed')) dong?.(); };
    window.addEventListener('keydown', k);
    return () => { document.body.style.overflow = cu; window.removeEventListener('keydown', k); };
  }, [dong]);

  const n = Math.max(1, n0(d?.n) || 1);
  const chTheoMa = useMemo(() => new Map((d?.ch || []).map((c) => [c.ma, c])), [d]);
  const doiTheoMa = useMemo(() => new Map((d?.doi || []).map((c) => [c.ma, c])), [d]);
  const tk = d?.tk || [];
  const dem = useMemo(() => tk.reduce((s, r) => ({
    chua_loai: s.chua_loai + (r.chua_loai ? 1 : 0), chua_ch: s.chua_ch + (r.chua_ch ? 1 : 0), nghi_kol: s.nghi_kol + (r.nghi_kol ? 1 : 0),
    co_don: s.co_don + (n0(r.don) > 0 ? 1 : 0),
  }), { chua_loai: 0, chua_ch: 0, nghi_kol: 0, co_don: 0 }), [tk]);
  const coCau = useMemo(() => NGUON.map(([k, t, mau]) => {
    const ds = tk.filter((r) => r.nguon === k);
    return { k, t, mau, so: ds.length, coDon: ds.filter((r) => n0(r.don) > 0).length, dt: ds.reduce((s, r) => s + n0(r.dt), 0), don: ds.reduce((s, r) => s + n0(r.don), 0) };
  }), [tk]);
  const tongTk = coCau.reduce((s, x) => s + x.dt, 0);

  const ds = useMemo(() => {
    const q = boDau(tim.trim());
    const kq = tk.filter((r) => {
      if (vuaSua.has(r.handle)) return true;
      if (locLoai === '-' ? r.loai : locLoai && r.loai !== locLoai) return false;
      if (chip && !r[chip]) return false;
      if (chiCoDon && !(n0(r.don) > 0)) return false;
      if (q && !boDau(`${r.handle} ${r.ten || ''} ${r.ten_ch || ''} ${r.ma_ch || ''}`).includes(q)) return false;
      return true;
    });
    const gt = (r) => ({ ten: r.ten || r.handle, loai: LOAI[r.loai] || 'zz', ch: r.ten_ch || doiTheoMa.get(r.ma_ch)?.ten || 'zz', tb: n0(r.dt), dt: n0(r.dt), dn: n0(r.don), don: n0(r.don),
      gtd: n0(r.don) ? n0(r.dt) / n0(r.don) : -1, lan: r.lan_cuoi || '' })[sap.k];
    return kq.sort((a, b) => { const x = gt(a), y = gt(b); const c = typeof x === 'string' ? x.localeCompare(y, 'vi') : x - y; return (sap.tang ? c : -c) || a.handle.localeCompare(b.handle); });
  }, [tk, tim, locLoai, chip, chiCoDon, sap, vuaSua, doiTheoMa]);
  const tong = useMemo(() => ds.reduce((s, r) => ({ dt: s.dt + n0(r.dt), don: s.don + n0(r.don), sl: s.sl + n0(r.sl) }), { dt: 0, don: 0, sl: 0 }), [ds]);
  const doiLoc = (f) => { f(); setVuaSua(new Map()); setSua(null); };
  const bamCot = (k) => setSap((s) => (s.k === k ? { k, tang: !s.tang } : { k, tang: ['ten', 'loai', 'ch'].includes(k) }));

  const chOpt = useMemo(() => (d?.ch || []).map((c) => ({ value: c.ma, label: c.ten,
    sub: `${c.ma} · ${KV_TEN[c.kv] || c.kv}${n0(c.so_tk) ? ` · đã có ${c.so_tk} tài khoản` : ' · chưa có tài khoản'}` })), [d]);
  const doiOpt = useMemo(() => [{ value: '', label: '— Không gắn đội —' }, ...(d?.doi || []).map((c) => ({ value: c.ma, label: c.ten, sub: c.ma }))], [d]);

  const batSua = (r) => { setLoiSua(''); setSua({ handle: r.handle, loai: r.loai || '', ma: r.loai === 'CH' || r.loai === 'DOISALE' ? r.ma_ch || '' : '' }); };
  const doiLoaiSua = (v) => setSua((s) => ({ ...s, loai: v, ma: v === 'CH' ? (chTheoMa.has(s.ma) ? s.ma : '') : v === 'DOISALE' ? (doiTheoMa.has(s.ma) ? s.ma : '') : '' }));
  const luu = async (r) => {
    if (!sua) return;
    if (sua.loai === 'CH' && !sua.ma) { setLoiSua('Loại Cửa hàng phải chọn cửa hàng'); return; }
    setDangLuu(true); setLoiSua('');
    try {
      const kq = await goiPt('fn_bc_gtk_luu', { p_token: ctx.user.token, p_handle: r.handle, p_loai: sua.loai || null, p_ma_ch: sua.ma || null });
      setSua(null);
      if (kq?.khong_doi) { ctx.baoToast?.('Không có thay đổi'); return; }
      setD((x) => x && ({ ...x, tk: x.tk.map((t) => (t.handle === r.handle ? { ...t, loai: kq.loai, ma_ch: kq.ma_ch, ten_ch: kq.ten_ch, ma_kv: kq.ma_kv, nguon: kq.nguon,
        tu_dong: false, nguoi: kq.nguoi, chua_loai: !!kq.chua_loai, chua_ch: !!kq.chua_ch, nghi_kol: !!kq.nghi_kol, cho_gan: !!kq.cho_gan } : t)) }));
      setVuaSua((m) => new Map(m).set(r.handle, kq));
      ctx.baoToast?.(`Đã lưu @${r.handle}: ${kq.loai ? LOAI[kq.loai] : 'chưa gán loại'}${kq.ten_ch ? ' · ' + kq.ten_ch : ''}`
        + (kq.cho_gan ? ' — số cũ sẽ được chuyển ở lần mở sau' : ''));
      tai(true); taiNk(); xong?.();
    } catch (e) { setLoiSua(e.message); }
    finally { setDangLuu(false); }
  };

  const chuaCo = useMemo(() => (d?.ch || []).filter((c) => (chTab === 'chua' ? !n0(c.so_tk) : n0(c.so_tk) > 0 && !n0(c.so_tk_don))), [d, chTab]);
  const demChua = (d?.ch || []).filter((c) => !n0(c.so_tk)).length;
  const demKhongDon = (d?.ch || []).filter((c) => n0(c.so_tk) > 0 && !n0(c.so_tk_don)).length;
  const theoKv = KV_THU_TU.map((k) => ({ k, ds: chuaCo.filter((c) => c.kv === k), tong: (d?.ch || []).filter((c) => c.kv === k).length }));

  // ===== ô hiển thị dùng chung bảng / thẻ =====
  const theLoai = (r) => (r.loai
    ? <span className="bcgtk-loai" style={{ '--m': LOAI_MAU[r.loai] }}>{LOAI[r.loai] || r.loai}</span>
    : <span className="bcgtk-loai chua">Chưa gán loại</span>);
  const cuaHang = (r) => {
    if (r.loai === 'DOISALE') return <span className="bcgtk-ch"><i style={{ background: '#B07D2B' }} /><span>{doiTheoMa.get(r.ma_ch)?.ten || r.ma_ch || <em>Chưa gắn đội</em>}</span></span>;
    if (r.ten_ch) return <span className="bcgtk-ch"><i style={{ background: KV_MAU[r.ma_kv] || '#C9CED6' }} /><span>{r.ten_ch}</span><small>{r.ma_ch}{r.ma_kv ? ' · ' + (KV_TEN[r.ma_kv] || r.ma_kv) : ''}</small></span>;
    if (r.loai === 'CH') return <span className="bcgtk-co do">Chưa gán cửa hàng</span>;
    return <span className="bcgtk-ch mo">—</span>;
  };
  const co = (r) => {
    const kq = vuaSua.get(r.handle);
    return (<>
      {r.nghi_kol && <span className="bcgtk-co vang" title="Tên có chữ nonson nhưng đang là KOL — kiểm lại là nhân viên hay người ngoài">Nghi nhầm KOL</span>}
      {r.cho_gan && <span className="bcgtk-co xam" title="Lúc lưu máy chủ đang nạp số — số cũ sẽ được chuyển ở lần mở sau">Chờ chuyển số cũ</span>}
      {kq && <span className="bcgtk-co xanh">Đã lưu{n0(kq.so_dong) ? ` · chuyển ${fmt(kq.so_dong)} dòng số cũ` : ''}</span>}
    </>);
  };
  const oNhap = (r) => (
    <div className="bcgtk-sua">
      <Sel value={sua.loai} placeholder="Chọn loại" onChange={doiLoaiSua} options={OPT_LOAI} />
      {sua.loai === 'CH' && <Sel value={sua.ma} placeholder="Chọn cửa hàng" timKiem onChange={(v) => setSua((s) => ({ ...s, ma: v }))} options={chOpt} />}
      {sua.loai === 'DOISALE' && <Sel value={sua.ma} placeholder="Chọn đội sale" timKiem onChange={(v) => setSua((s) => ({ ...s, ma: v }))} options={doiOpt} />}
      {sua.loai && sua.loai !== 'CH' && sua.loai !== 'DOISALE' && <span className="bcgtk-sua-ghi">Không gắn cửa hàng</span>}
      {!sua.loai && <span className="bcgtk-sua-ghi">Tính vào nhóm Khác</span>}
      <div className="bcgtk-sua-nut">
        <button className="bcgtk-nut dam" disabled={dangLuu} onClick={() => luu(r)}>{dangLuu ? 'Đang lưu…' : 'Lưu'}</button>
        <button className="bcgtk-nut" disabled={dangLuu} onClick={() => { setSua(null); setLoiSua(''); }}>Huỷ</button>
      </div>
      {loiSua && <div className="bcgtk-loi">{loiSua}</div>}
    </div>);
  const lanCuoi = (r) => (r.lan_cuoi ? (String(r.lan_cuoi).slice(0, 4) === String(ctx.homNay).slice(0, 4) ? ddmm(r.lan_cuoi) : ngayVN(r.lan_cuoi)) : '—');

  const noiDung = !admin ? (
    <div className="bcgtk-trong">Chỉ Quản trị dùng được phần gán tài khoản TikTok.</div>
  ) : (
    <>
      {loi && <div className="odn-bao do">Không tải được danh sách tài khoản: {loi}</div>}
      {!d && !loi && <div className="bcgtk-trong">Đang tải danh sách tài khoản…</div>}
      {d && (<>
        {/* cơ cấu: tài khoản đang được tính vào nhóm nào */}
        <section className="bcgtk-cc" aria-label="Tài khoản theo nhóm số liệu">
          {coCau.map((x) => (
            <div key={x.k} className="bcgtk-cc-o" style={{ '--m': x.mau }}>
              <div className="bcgtk-cc-t"><i />{x.t}</div>
              <b>{tienNgan(x.dt / n)}<small>/ngày</small></b>
              <span>{fmt(x.coDon)} / {fmt(x.so)} tài khoản có đơn · {tongTk ? fmt(x.dt / tongTk * 100, 1) : '0'}%</span>
            </div>))}
        </section>

        {/* bộ lọc */}
        <section className="bcgtk-loc" aria-label="Bộ lọc tài khoản">
          <div className="bcgtk-loc-hang">
            <input className="bcgtk-tim" type="search" placeholder="Tìm tài khoản, tên gọi, cửa hàng…" value={tim} onChange={(e) => doiLoc(() => setTim(e.target.value))} />
            <Sel value={locLoai} onChange={(v) => doiLoc(() => setLocLoai(v))} options={LOC_LOAI} style={{ width: 190 }} />
            <div className="bcgtk-nhom" role="group" aria-label="Kỳ tính số">
              {[['bc', `Kỳ báo cáo ${ddmm(ctx.tu)}${ctx.tu !== ctx.den ? '–' + ddmm(ctx.den) : ''}`], ['30', '30 ngày'], ['90', '90 ngày']].map(([k, t]) => (
                <button key={k} className={kyGtk === k ? 'on' : ''} onClick={() => setKyGtk(k)}>{t}</button>))}
            </div>
          </div>
          <div className="bcgtk-loc-hang">
            <div className="bcgtk-nhom" role="group" aria-label="Lọc nhanh">
              {[['chua_loai', 'Chưa gán loại', dem.chua_loai], ['chua_ch', 'Chưa gán cửa hàng', dem.chua_ch], ['nghi_kol', 'Nghi nhầm KOL', dem.nghi_kol]].map(([k, t, c]) => (
                <button key={k} className={chip === k ? 'on' : ''} onClick={() => doiLoc(() => setChip(chip === k ? '' : k))}>{t}<em>{fmt(c)}</em></button>))}
              <button className={chiCoDon ? 'on' : ''} onClick={() => doiLoc(() => setChiCoDon(!chiCoDon))}>Chỉ tài khoản có đơn<em>{fmt(dem.co_don)}</em></button>
            </div>
            <span className="bcgtk-dem">{fmt(ds.length)} / {fmt(tk.length)} tài khoản{dang ? ' · đang tải…' : ''}</span>
          </div>
        </section>

        {/* bảng tài khoản */}
        {!hep ? (
          <div className="bcgtk-khung">
            <table className="bcgtk-bang">
              <thead><tr>
                <th className="giua">#</th>
                {COT.map(([k, t, canh]) => (
                  <th key={k} className={canh + (sap.k === k ? ' on' : '')} onClick={() => bamCot(k)} aria-sort={sap.k === k ? (sap.tang ? 'ascending' : 'descending') : 'none'}>
                    {t}{sap.k === k ? <span className="bcgtk-mui">{sap.tang ? '▲' : '▼'}</span> : null}</th>))}
                <th className="giua">Gán</th>
              </tr></thead>
              <tbody>
                {ds.map((r, i) => {
                  const dangSua = sua?.handle === r.handle;
                  return (
                    <Fragment key={r.handle}>
                      <tr className={(dangSua ? 'sua ' : '') + (vuaSua.has(r.handle) ? 'moi' : '')}>
                        <td className="giua so-tt">{i + 1}</td>
                        <td className="trai"><div className="bcgtk-tk">{r.ten || '@' + r.handle}</div>
                          <div className="bcgtk-phu">{[r.ten ? '@' + r.handle : '', !r.loai ? 'tính vào nhóm Khác' : '', r.nguoi ? 'gán bởi ' + r.nguoi : r.tu_dong ? 'tự khớp' : ''].filter(Boolean).join(' · ')}</div>
                          <div className="bcgtk-cos">{co(r)}</div></td>
                        <td className="giua">{theLoai(r)}</td>
                        <td className="trai">{cuaHang(r)}</td>
                        <td className="phai dam">{n0(r.dt) ? tienNgan(n0(r.dt) / n) : '—'}</td>
                        <td className="phai">{n0(r.dt) ? tienNgan(r.dt) : '—'}</td>
                        <td className="giua">{n0(r.don) ? fmt(n0(r.don) / n, 1) : '—'}</td>
                        <td className="giua">{n0(r.don) ? fmt(r.don) : '—'}</td>
                        <td className="phai">{n0(r.don) ? tienNgan(n0(r.dt) / n0(r.don)) : '—'}</td>
                        <td className="giua">{lanCuoi(r)}</td>
                        <td className="giua">{!dangSua && <button className="bcgtk-nut nho" onClick={() => batSua(r)}>Sửa</button>}</td>
                      </tr>
                      {dangSua && <tr className="sua-o"><td /><td colSpan={COT.length + 1}>{oNhap(r)}</td></tr>}
                    </Fragment>);
                })}
                {!ds.length && <tr><td colSpan={COT.length + 2} className="giua bcgtk-rong">Không có tài khoản khớp bộ lọc</td></tr>}
              </tbody>
              <tfoot><tr>
                <td />
                <td className="trai">Tổng {fmt(ds.length)} tài khoản</td><td /><td />
                <td className="phai">{tienNgan(tong.dt / n)}</td>
                <td className="phai">{tienNgan(tong.dt)}</td>
                <td className="giua">{fmt(tong.don / n, 1)}</td>
                <td className="giua">{fmt(tong.don)}</td>
                <td className="phai">{tong.don ? tienNgan(tong.dt / tong.don) : '—'}</td>
                <td /><td />
              </tr></tfoot>
            </table>
          </div>
        ) : (
          <div className="bcgtk-the-ds">
            <div className="bcgtk-the tong">
              <div className="bcgtk-the-dau"><b>Tổng {fmt(ds.length)} tài khoản</b></div>
              <div className="bcgtk-the-so">
                <span><em>TB/ngày</em>{tienNgan(tong.dt / n)}</span><span><em>Đơn/ngày</em>{fmt(tong.don / n, 1)}</span>
                <span><em>Giá trị/đơn</em>{tong.don ? tienNgan(tong.dt / tong.don) : '—'}</span><span><em>Kỳ</em>{tienNgan(tong.dt)}</span>
              </div>
            </div>
            <div className="bcgtk-sap-hep">
              <span>Sắp xếp</span>
              <Sel value={sap.k} onChange={(v) => setSap({ k: v, tang: ['ten', 'loai', 'ch'].includes(v) })}
                options={[['tb', 'Doanh thu'], ['don', 'Số đơn'], ['gtd', 'Giá trị TB/đơn'], ['lan', 'Lần bán cuối'], ['ten', 'Tên tài khoản'], ['ch', 'Cửa hàng']].map(([v, l]) => ({ value: v, label: l }))} />
            </div>
            {ds.map((r) => {
              const dangSua = sua?.handle === r.handle;
              return (
                <div key={r.handle} className={'bcgtk-the' + (dangSua ? ' sua' : '') + (vuaSua.has(r.handle) ? ' moi' : '')}>
                  <div className="bcgtk-the-dau">
                    <div><div className="bcgtk-tk">{r.ten || '@' + r.handle}</div>
                      <div className="bcgtk-phu">{[r.ten ? '@' + r.handle : '', !r.loai ? 'tính vào nhóm Khác' : '', r.nguoi ? 'gán bởi ' + r.nguoi : r.tu_dong ? 'tự khớp' : ''].filter(Boolean).join(' · ')}</div></div>
                    <div className="bcgtk-the-phai">{theLoai(r)}{!dangSua && <button className="bcgtk-nut nho" onClick={() => batSua(r)}>Sửa</button>}</div>
                  </div>
                  {(r.ten_ch || r.loai === 'CH' || r.loai === 'DOISALE') && <div className="bcgtk-the-ch">{cuaHang(r)}</div>}
                  <div className="bcgtk-the-so">
                    <span><em>TB/ngày</em>{n0(r.dt) ? tienNgan(n0(r.dt) / n) : '—'}</span>
                    <span><em>Đơn/ngày</em>{n0(r.don) ? fmt(n0(r.don) / n, 1) : '—'}</span>
                    <span><em>Giá trị/đơn</em>{n0(r.don) ? tienNgan(n0(r.dt) / n0(r.don)) : '—'}</span>
                    <span><em>Bán cuối</em>{lanCuoi(r)}</span>
                  </div>
                  {(r.nghi_kol || r.cho_gan || vuaSua.has(r.handle)) && <div className="bcgtk-cos">{co(r)}</div>}
                  {dangSua && oNhap(r)}
                </div>);
            })}
            {!ds.length && <div className="bcgtk-trong">Không có tài khoản khớp bộ lọc</div>}
          </div>
        )}
        {(n0(d.ngoai?.mua_thang_dt) > 0 || n0(d.ngoai?.shop_phu_dt) > 0) && (
          <div className="bcgtk-ngoai">Đơn TikTok không qua tài khoản nào (không cần gán): mua thẳng trên shop {tienNgan(n0(d.ngoai.mua_thang_dt) / n)}/ngày ({fmt(d.ngoai.mua_thang_don)} đơn)
            · 2 shop TikTok phụ {tienNgan(n0(d.ngoai.shop_phu_dt) / n)}/ngày ({fmt(d.ngoai.shop_phu_don)} đơn).</div>)}

        {/* cửa hàng chưa có tài khoản */}
        <section className="bcgtk-khoi" aria-label="Cửa hàng chưa có tài khoản TikTok">
          <div className="bcgtk-khoi-dau">
            <div><h3>Cửa hàng chưa có tài khoản TikTok</h3>
              <p>{fmt(demChua)} / {fmt((d.ch || []).length)} điểm bán chưa gán tài khoản nào · {fmt(demKhongDon)} điểm bán có tài khoản nhưng không phát sinh đơn trong kỳ</p></div>
            <div className="bcgtk-nhom" role="group" aria-label="Danh sách cửa hàng">
              <button className={chTab === 'chua' ? 'on' : ''} onClick={() => setChTab('chua')}>Chưa có tài khoản<em>{fmt(demChua)}</em></button>
              <button className={chTab === 'khong' ? 'on' : ''} onClick={() => setChTab('khong')}>Có tài khoản, không có đơn<em>{fmt(demKhongDon)}</em></button>
            </div>
          </div>
          <div className="bcgtk-kv-luoi">
            {theoKv.map((g) => (
              <div key={g.k} className="bcgtk-kv" style={{ '--m': KV_MAU[g.k] }}>
                <div className="bcgtk-kv-dau"><i />{KV_TEN[g.k]}<b>{fmt(g.ds.length)}<small> / {fmt(g.tong)}</small></b></div>
                <div className="bcgtk-kv-thanh"><span style={{ width: (g.tong ? g.ds.length / g.tong * 100 : 0) + '%' }} /></div>
                <ul>{g.ds.map((c) => <li key={c.ma}><span>{c.ten}</span><small>{c.ma}{chTab === 'khong' ? ` · ${fmt(c.so_tk)} tài khoản` : ''}</small></li>)}
                  {!g.ds.length && <li className="het">Không có</li>}</ul>
              </div>))}
          </div>
        </section>

        {/* nhật ký */}
        <section className={'bcgtk-khoi bcgtk-nk' + (moNk ? ' mo' : '')} aria-label="Nhật ký gán tài khoản">
          <button className="bcgtk-nk-dau" onClick={() => setMoNk(!moNk)} aria-expanded={moNk}>
            <h3>Nhật ký gán tài khoản</h3><span>{Array.isArray(nk) ? `${fmt(nk.length)} lần gần nhất` : nk?.loi ? 'không tải được' : 'đang tải…'}</span><b>{moNk ? 'Thu gọn' : 'Xem'}</b>
          </button>
          {moNk && (Array.isArray(nk) ? (nk.length ? (
            <ol className="bcgtk-nk-ds">
              {nk.map((x) => (
                <li key={x.id}>
                  <time>{ddmm(x.luc)} {gioPhut(x.luc)}</time>
                  <div><b>@{x.handle}</b>: {x.loai_cu ? LOAI[x.loai_cu] || x.loai_cu : 'chưa gán loại'}{x.ten_ch_cu || x.ma_ch_cu ? ` (${x.ten_ch_cu || x.ma_ch_cu})` : ''}
                    <span className="bcgtk-mui-nk">→</span>{x.loai_moi ? LOAI[x.loai_moi] || x.loai_moi : 'chưa gán loại'}{x.ten_ch_moi || x.ma_ch_moi ? ` (${x.ten_ch_moi || x.ma_ch_moi})` : ''}
                    <small>{x.ten_nguoi || x.nguoi}{x.cho_gan ? ' · chờ chuyển số cũ' : n0(x.so_dong) ? ` · chuyển ${fmt(x.so_dong)} dòng số cũ` : ''}</small></div>
                </li>))}
            </ol>) : <div className="bcgtk-rong">Chưa có lần gán nào.</div>) : <div className="bcgtk-rong">{nk?.loi || 'Đang tải…'}</div>)}
        </section>
      </>)}
    </>
  );

  return createPortal(
    <div className="bcgtk-nen" onMouseDown={(e) => { if (e.target === e.currentTarget) dong?.(); }}>
      <div className="bcgtk-hop" role="dialog" aria-modal="true" aria-label="Gán tài khoản TikTok">
        <header className="bcgtk-dau">
          <div><h2>Gán tài khoản TikTok</h2>
            <p>{ddmm(tu)}{tu !== den ? ` – ${ddmm(den)}` : ''} · {fmt(d?.n || 0)} ngày<span className="bcgtk-dai"> · số tính theo ánh xạ hiện tại; đổi loại / cửa hàng thì số cũ đi theo</span></p></div>
          <button className="bcgtk-nut" onClick={dong}>Đóng</button>
        </header>
        <div className="bcgtk-than">{noiDung}</div>
      </div>
    </div>, document.body);
}
