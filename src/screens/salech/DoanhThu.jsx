// =====================================================================================================
// NEW - 3.212.0: SALE CỬA HÀNG › DOANH THU (SQL 349 · fn_sale_ch_bc_dt)
//   Doanh thu mỗi cửa hàng CHỈ tính từ ngày triển khai của cửa hàng đó. Ngày trong kỳ mà trước ngày triển khai: ô kẻ sọc, số xám, không cộng.
//   Trung bình / ngày = tổng ÷ số ngày sale thực tế · Kỳ trước = cùng số ngày, liền trước ngày bắt đầu tính của cửa hàng.
//   1) 5 ô chỉ số · 2) Bảng "Theo ngày" (mỗi ngày 1 cột + Tổng · TB / ngày · TB kỳ trước · Tăng / giảm)
//      hoặc "Chỉ số bán hàng" (đơn, sản phẩm, giá TB, hàng sale, tồn, mẫu hết / sắp hết) — cùng danh sách, cùng sắp xếp.
//   Bấm một cửa hàng → chi tiết cửa hàng.
// =====================================================================================================
import { useEffect, useMemo, useState } from 'react';
import { laMayBang } from '../../lib/mayBang.js';
import { tenNhomSale, BangNganhSl, gopKv, tenKv } from './chung.jsx';
import { useBangXem, NutBang } from '../bcdt/BangXem.jsx';

const n0 = (v) => Number(v) || 0;
const fmt = (n) => Number(n || 0).toLocaleString('vi-VN');
const fmtTb = (v) => Number(v || 0).toLocaleString('vi-VN', { maximumFractionDigits: v >= 10 ? 0 : v >= 1 ? 1 : 2 });
// NEW - 3.212.1: TIỀN = NGHÌN ĐỒNG — chỉ bỏ 3 số 0 cuối (8.300.000 → 8.300), dùng chung cả phần Sale cửa hàng
export const tien = (v) => {
  const n = Math.round(Number(v || 0) / 1000);
  return (n < 0 ? '−' : '') + Math.abs(n).toLocaleString('vi-VN');
};
const trieu = tien;
const ddmm = (s) => (s ? s.slice(8, 10) + '/' + s.slice(5, 7) : '');
const THU = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const thuCua = (s) => new Date(s + 'T00:00:00').getDay();
const kd = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
export const cacNgay = (tu, den) => {
  const a = [];
  if (!tu || !den) return a;
  for (let x = new Date(tu + 'T00:00:00'); ; x.setDate(x.getDate() + 1)) {
    const s = `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
    if (s > den) break; a.push(s);
  }
  return a;
};
export const tyLe = (a, b) => (b > 0 ? (a - b) / b : null);

// tăng / giảm: mũi tên + số, không chỉ dựa vào màu
export function Doi({ v, nho }) {
  if (v === null || v === undefined || !Number.isFinite(v)) return <span className="sc5-doi khong">—</span>;
  const p = Math.round(v * 1000) / 10;
  if (p === 0) return <span className="sc5-doi bang">0%</span>;
  return <span className={'sc5-doi ' + (p > 0 ? 'len' : 'xuong') + (nho ? ' nho' : '')}>{p > 0 ? '▲' : '▼'} {Math.abs(p).toLocaleString('vi-VN', { maximumFractionDigits: Math.abs(p) >= 10 ? 0 : 1 })}%</span>;
}

export function Th({ k, sx, onSx, children, trai, title, cls }) {
  const on = sx.k === k;
  return (
    <th className={(trai ? 'trai ' : '') + (on ? 'on ' : '') + (cls || '')} aria-sort={on ? (sx.tang ? 'ascending' : 'descending') : 'none'} title={title}>
      <button type="button" onClick={() => onSx(on ? { k, tang: !sx.tang } : { k, tang: !!trai })}>{children}<i>{on ? (sx.tang ? '▲' : '▼') : '↕'}</i></button>
    </th>);
}
export const sapXep = (ds, sx, lay) => {
  const f = lay[sx.k] || ((x) => x[sx.k]);
  return [...ds].sort((a, b) => {
    const va = f(a); const vb = f(b);
    if (typeof va === 'string' || typeof vb === 'string') return (sx.tang ? 1 : -1) * String(va ?? '').localeCompare(String(vb ?? ''), 'vi');   // chữ: tăng = A → Z
    const na = va === null || va === undefined || Number.isNaN(va) ? -Infinity : va; const nb = vb === null || vb === undefined || Number.isNaN(vb) ? -Infinity : vb;
    return sx.tang ? na - nb : nb - na;
  });
};
export function useHep(rong = 699) {
  const q = laMayBang() ? `(max-width: ${rong}px)` : '(max-width: 1000px)';
  const [hep, setHep] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q); const h = () => setHep(m.matches);
    m.addEventListener('change', h); return () => m.removeEventListener('change', h);
  }, [q]);
  return hep;
}
// dòng phụ dưới tên cửa hàng
export const phuCh = (x, nKy) => [x.nhom ? tenNhomSale(x.nhom) : 'Chưa phân nhóm',
  x.bat_dau ? `từ ${ddmm(x.bat_dau)}` : 'chưa triển khai',
  nKy && x.n < nKy ? `${x.n}/${nKy} ngày` : null].filter(Boolean).join(' · ');

// NEW - 3.212.4: 2 dòng nhỏ dưới số tổng — hàng sale (hồng nhạt) · hàng chính (xám)
function Tach({ s, t }) {
  if (!t) return null;
  return <span className="sc5-tach"><i className="s">{tien(s)}</i><i className="c">{tien(t - s)}</i></span>;
}
const LS_TACH = 'ns_salech_tach';

// NEW - 3.227.0: ô số lượng + dòng nhỏ TB / ngày (n = số ngày bán sale)
const oSl = (v, n, cls = '') => <td className={'so sc5-cs-ng ' + cls}>{n ? fmt(v) : '—'}{n > 0 && <small>{fmtTb(n0(v) / n)} / ngày</small>}</td>;

// NEW - 3.237.0: TỔNG QUAN THEO KHU VỰC — cửa hàng + điểm bán tính chung; mỗi khu vực: số cửa hàng, doanh thu, TB / cửa hàng / ngày,
//   so với kỳ trước, tỷ trọng sale, Bảo hiểm / Nón vải tách Chính · Sale · Tổng (dòng nhỏ: TB / cửa hàng / ngày). Bấm khu vực → lọc cả màn theo khu vực đó.
function BangKv({ ds, kyTen, onKv }) {
  const bx = useBangXem('cd_kv', 'Chiến dịch sale: tổng quan theo khu vực');
  const [sx, setSx] = useState({ k: 'dt', tang: false });
  const kvs = useMemo(() => gopKv(ds), [ds]);
  const T = useMemo(() => kvs.reduce((s, x) => { Object.keys(s).forEach((k) => { s[k] += n0(x[k]); }); return s; },
    { so: 0, n: 0, dt: 0, dt0: 0, dt_hs: 0, sl_bh: 0, sl_bh_hs: 0, sl_nv: 0, sl_nv_hs: 0 }), [kvs]);
  if (kvs.length < 2) return null;
  const lay = { kv: (x) => tenKv(x.kv), tb: (x) => (x.n ? x.dt / x.n : null), doi: (x) => tyLe(x.dt, x.dt0), pt: (x) => (x.dt ? x.dt_hs / x.dt : null),
    bh_c: (x) => x.sl_bh - x.sl_bh_hs, nv_c: (x) => x.sl_nv - x.sl_nv_hs };
  const dong = sapXep(kvs, sx, lay);
  const tyTrong = (r) => <td className="so sc5-cs-ng">{r.dt > 0 ? Math.round(r.dt_hs / r.dt * 100) + '%' : '—'}{r.dt > 0 && <small>{tien(r.dt_hs)}</small>}</td>;
  const soLuong = (r) => (<>
    {oSl(n0(r.sl_bh) - n0(r.sl_bh_hs), r.n, 'sc5-cs-g1')}{oSl(r.sl_bh_hs, r.n, 'sc5-cs-s')}{oSl(r.sl_bh, r.n, 'dam')}
    {oSl(n0(r.sl_nv) - n0(r.sl_nv_hs), r.n, 'sc5-cs-g1')}{oSl(r.sl_nv_hs, r.n, 'sc5-cs-s')}{oSl(r.sl_nv, r.n, 'dam')}</>);
  return (
    <section className="sc5-khung" aria-label="Tổng quan theo khu vực">
      <div className="sc5-khung-dau">
        <h2>Tổng quan theo khu vực<small>{kvs.length} khu vực · cửa hàng và điểm bán tính chung · tiền: nghìn đồng · dòng nhỏ dưới số lượng: TB / cửa hàng / ngày</small></h2>
        <NutBang b={bx} />
      </div>
      <div className="sc5-bang-o keo" ref={bx.ref}>
        <table className="sc5-bang sc5-cs sc5-kvb">
          <colgroup><col className="c-ten" /><col className="c-ch" /><col className="c-dt" /><col className="c-dt" /><col className="c-doi" /><col className="c-pt" />
            {Array.from({ length: 6 }, (_, i) => <col key={i} />)}</colgroup>
          <thead>
            <tr className="nhom-cot"><th colSpan={6} /><th colSpan={3} className="sc5-cs-g">Bảo hiểm</th><th colSpan={3} className="sc5-cs-g">Nón vải</th></tr>
            <tr>
              <Th k="kv" sx={sx} onSx={setSx} trai>Khu vực</Th>
              <Th k="so" sx={sx} onSx={setSx} title="Số cửa hàng và điểm bán đã triển khai, có ngày bán sale trong kỳ">Cửa hàng</Th>
              <Th k="dt" sx={sx} onSx={setSx}>Doanh thu</Th>
              <Th k="tb" sx={sx} onSx={setSx} title="Doanh thu ÷ tổng số ngày bán sale của các cửa hàng trong khu vực">TB / cửa hàng / ngày</Th>
              <Th k="doi" sx={sx} onSx={setSx} title={'Trung bình / ngày so với ' + kyTen}>So với {kyTen}</Th>
              <Th k="pt" sx={sx} onSx={setSx} title="Doanh thu hàng sale ÷ doanh thu khu vực · dòng nhỏ: doanh thu hàng sale">Tỷ trọng sale</Th>
              <Th k="bh_c" sx={sx} onSx={setSx} cls="sc5-cs-g1" title="Mũ bảo hiểm hàng chính">Chính</Th>
              <Th k="sl_bh_hs" sx={sx} onSx={setSx} cls="sc5-cs-s" title="Mũ bảo hiểm hàng sale chiến dịch">Sale</Th>
              <Th k="sl_bh" sx={sx} onSx={setSx} title="Tổng mũ bảo hiểm = chính + sale">Tổng</Th>
              <Th k="nv_c" sx={sx} onSx={setSx} cls="sc5-cs-g1" title="Nón vải hàng chính">Chính</Th>
              <Th k="sl_nv_hs" sx={sx} onSx={setSx} cls="sc5-cs-s" title="Nón vải hàng sale chiến dịch">Sale</Th>
              <Th k="sl_nv" sx={sx} onSx={setSx} title="Tổng nón vải = chính + sale">Tổng</Th>
            </tr>
          </thead>
          <tbody>
            <tr className="tong">
              <td className="trai"><b>Tổng {fmt(kvs.length)} khu vực</b></td>
              <td className="so">{fmt(T.so)}</td>
              <td className="so dam">{tien(T.dt)}</td>
              <td className="so tb">{T.n ? tien(T.dt / T.n) : '—'}</td>
              <td><Doi v={tyLe(T.dt, T.dt0)} /></td>
              {tyTrong(T)}
              {soLuong(T)}
            </tr>
            {dong.map((x) => (
              <tr key={x.kv} className={onKv ? 'bam' : ''} onClick={onKv ? () => onKv(x.kv) : undefined} tabIndex={onKv ? 0 : undefined}
                onKeyDown={onKv ? (e) => { if (e.key === 'Enter') onKv(x.kv); } : undefined} title={onKv ? `Bấm để xem riêng ${x.kv || 'khu vực này'}` : undefined}>
                <td className="trai ten"><b>{tenKv(x.kv)}</b><small title={`${x.tang} cửa hàng tăng · ${x.giam} cửa hàng giảm so với ${kyTen}`}>{x.tang} tăng · {x.giam} giảm</small></td>
                <td className="so dam">{fmt(x.so)}</td>
                <td className="so dam">{tien(x.dt)}</td>
                <td className="so tb">{x.n ? tien(x.dt / x.n) : '—'}</td>
                <td><Doi v={tyLe(x.dt, x.dt0)} /></td>
                {tyTrong(x)}
                {soLuong(x)}
              </tr>))}
          </tbody>
        </table>
      </div>
    </section>);
}

export default function DoanhThu({ d, onChon, tk, onKv }) {
  const [xem, setXem] = useState('ngay');
  const [tach, setTach] = useState(() => { try { return localStorage.getItem(LS_TACH) !== '0'; } catch { return true; } });
  const doiTach = (v) => { setTach(v); try { localStorage.setItem(LS_TACH, v ? '1' : '0'); } catch { /* bỏ qua */ } };
  const [tim, setTim] = useState('');
  const [sx, setSx] = useState({ k: 'dt', tang: false });
  const bxNg = useBangXem('cd_ngay', 'Chiến dịch sale: doanh thu theo ngày'), bxCs = useBangXem('cd_cs', 'Chiến dịch sale: chỉ số bán hàng');
  const ngay = useMemo(() => cacNgay(d.tu, d.den), [d]);
  const nKy = ngay.length;
  const [theo, theoHs] = useMemo(() => {   // NEW - 3.212.4: thêm doanh thu hàng sale từng ngày để tách hàng sale / hàng chính
    const m = {}, h = {};
    (d.ngay || []).forEach(([ma, ng, dt, , hs]) => { const k = String(ng).slice(0, 10); (m[ma] ||= {})[k] = n0(dt); (h[ma] ||= {})[k] = n0(hs); });
    return [m, h];
  }, [d]);
  const ds = useMemo(() => (d.ds || []).map((x) => ({ ...x, kv: x.kv || '',
    tb: x.n > 0 ? x.dt / x.n : null, tb0: x.n > 0 ? x.dt0 / x.n : null, doi: x.n > 0 ? tyLe(x.dt, x.dt0) : null,
    tb_hs: x.n > 0 ? n0(x.dt_hs) / x.n : null, tb0_hs: x.n > 0 ? n0(x.dt0_hs) / x.n : null })), [d]);
  const hang = useMemo(() => Object.fromEntries([...ds].sort((a, b) => b.dt - a.dt).map((x, i) => [x.ma, i + 1])), [ds]);
  const loc = ds.filter((x) => !tim || kd(x.ten + ' ' + x.ma + ' ' + x.kv).includes(kd(tim)));
  const coSale = loc.filter((x) => x.n > 0);
  const soSau = ds.filter((x) => !(x.n > 0)).length;   // NEW - 3.237.0: đã triển khai nhưng ngày triển khai sau kỳ đang xem
  const giaTb = (dt, sl) => (sl > 0 ? tien(dt / sl) : '—');   // NEW - 3.238.1
  const T = coSale.reduce((s, x) => { ['dt', 'dt0', 'dt0_hs', 'n', 'sl', 'don', 'dt_hs', 'sl_hs', 'ton', 'dut', 'sap', 'ton_sale', 'sl_bh', 'sl_nv', 'sl_bh_hs', 'sl_nv_hs', 'dt_bh', 'dt_bh_hs', 'dt_nv', 'dt_nv_hs'].forEach((k) => { s[k] += n0(x[k]); }); return s; },
    { dt: 0, dt0: 0, dt0_hs: 0, n: 0, sl: 0, don: 0, dt_hs: 0, sl_hs: 0, ton: 0, dut: 0, sap: 0, ton_sale: 0, sl_bh: 0, sl_nv: 0, sl_bh_hs: 0, sl_nv_hs: 0, dt_bh: 0, dt_bh_hs: 0, dt_nv: 0, dt_nv_hs: 0 });   // NEW - 3.238.0: + doanh thu ngành (SQL 380)   // NEW - 3.227.0: + hàng sale theo ngành (SQL 372)   // NEW - 3.216.0: + số lượng bảo hiểm / nón vải
  // NEW - 3.212.4: kỳ trong tháng 12/2026 → "kỳ trước" = TB / ngày tháng 11 (SQL 352); từ 01/2027 tự quay về kỳ trước cùng số ngày
  const t11 = d.ky0 === 't11' && coSale.length > 0 && coSale.every((x) => x.kt);
  const kyTen = t11 ? 'TB tháng 11' : 'TB kỳ trước';
  const soTang = coSale.filter((x) => x.doi !== null && x.doi > 0).length;
  const soGiam = coSale.filter((x) => x.doi !== null && x.doi < 0).length;
  const lay = { hang: (x) => -hang[x.ma], ten: (x) => x.ten, gtb: (x) => (x.sl > 0 ? x.dt / x.sl : null), gdon: (x) => (x.don > 0 ? x.dt / x.don : null),
    pt: (x) => (x.dt > 0 ? x.dt_hs / x.dt : null),
    bh_c: (x) => n0(x.sl_bh) - n0(x.sl_bh_hs), nv_c: (x) => n0(x.sl_nv) - n0(x.sl_nv_hs) };   // NEW - 3.227.0
  ngay.forEach((s) => { lay['d:' + s] = (x) => (s >= x.t1 ? theo[x.ma]?.[s] || 0 : null); });
  const dong = sapXep(loc, sx, lay);
  const tongNgay = ngay.map((s) => coSale.reduce((t, x) => t + (s >= x.t1 ? theo[x.ma]?.[s] || 0 : 0), 0));
  const tongNgayHs = ngay.map((s) => coSale.reduce((t, x) => t + (s >= x.t1 ? theoHs[x.ma]?.[s] || 0 : 0), 0));
  const soChNgay = ngay.map((s) => coSale.filter((x) => s >= x.t1).length);
  const coTruoc = loc.some((x) => x.t1 > d.tu);
  const nhieu = nKy > 16;

  return (
    <div className="sc5-trang">
      <div className={'sc5-kpi' + (tk ? ' sau' : '')}>
        {tk && (   /* NEW - 3.237.0: số cửa hàng đã triển khai trong phạm vi đang xem (cửa hàng + điểm bán) */
          <div className="sc5-k"><span>Cửa hàng triển khai</span><b>{fmt(tk.so)}</b>
            <em>{fmt(tk.dot)} đợt{tk.chua ? ` · ${fmt(tk.chua)} cửa hàng chưa triển khai` : ''}
              {soSau > 0 ? ` · ${fmt(soSau)} cửa hàng triển khai sau ngày ${ddmm(d.den)}` : ''}</em></div>)}
        <div className="sc5-k chinh"><span>Tổng doanh thu</span><b>{tien(T.dt)}</b>
          <em>{fmt(coSale.length)} cửa hàng · {fmt(T.n)} ngày bán sale</em></div>
        <div className="sc5-k"><span>Trung bình / cửa hàng / ngày</span><b>{T.n ? tien(T.dt / T.n) : '—'}</b>
          <em>{t11 ? 'TB tháng 11' : 'Kỳ trước'} {T.n ? tien(T.dt0 / T.n) : '—'}</em></div>
        <div className="sc5-k"><span>{t11 ? 'So với TB tháng 11' : 'So với kỳ trước'}</span><b className="sc5-k-doi"><Doi v={tyLe(T.dt, T.dt0)} /></b>
          <em>{fmt(soTang)} cửa hàng tăng · {fmt(soGiam)} cửa hàng giảm</em></div>
        <div className="sc5-k"><span>Doanh thu hàng sale</span><b>{tien(T.dt_hs)}</b>
          <em>{T.dt > 0 ? Math.round(T.dt_hs / T.dt * 100) : 0}% tổng doanh thu · {fmt(T.sl_hs)} cái</em></div>
        {/* NEW - 3.238.0 (anh Hân): thay thẻ Số đơn hàng = giá bán TB / sản phẩm theo Bảo hiểm / Nón vải × chính / sale (SQL 380) */}
        {/* 3.238.1: số lớn = giá TB chung Bảo hiểm + Nón vải (chính + sale) · dòng dưới: BH / NV chính / sale */}
        <div className="sc5-k"><span>Giá bán TB / sản phẩm</span>
          <b title={`(${tien(T.dt_bh + T.dt_nv)}) ÷ ${fmt(T.sl_bh + T.sl_nv)} cái bảo hiểm + nón vải`}>{T.sl_bh + T.sl_nv > 0 ? tien((T.dt_bh + T.dt_nv) / (T.sl_bh + T.sl_nv)) : '—'}</b>
          <em className="sc5-gtb">BH Chính/Sale: <b>{giaTb(T.dt_bh - T.dt_bh_hs, T.sl_bh - T.sl_bh_hs)}</b> / <b className="sale">{giaTb(T.dt_bh_hs, T.sl_bh_hs)}</b>
            <br />NV Chính/Sale: <b>{giaTb(T.dt_nv - T.dt_nv_hs, T.sl_nv - T.sl_nv_hs)}</b> / <b className="sale">{giaTb(T.dt_nv_hs, T.sl_nv_hs)}</b></em></div>
      </div>

      {/* NEW - 3.227.0: tách sẵn Bảo hiểm / Nón vải × Hàng chính / Hàng sale (theo danh sách cửa hàng đang xem) */}
      <BangNganhSl bh={T.sl_bh} bhS={T.sl_bh_hs} nv={T.sl_nv} nvS={T.sl_nv_hs} n={T.n} tbTen="/ cửa hàng / ngày"
        phu={`${fmt(coSale.length)} cửa hàng · đơn vị: cái`} />

      <BangKv ds={ds} kyTen={kyTen} onKv={onKv} />

      <section className="sc5-khung">
        <div className="sc5-khung-dau">
          <h2>{xem === 'ngay' ? 'Doanh thu theo ngày' : 'Chỉ số bán hàng'}<small>{ddmm(d.tu)} – {ddmm(d.den)} · {nKy} ngày · tiền: nghìn đồng</small></h2>
          <div className="sc5-seg" role="group" aria-label="Kiểu bảng">
            <button className={xem === 'ngay' ? 'on' : ''} onClick={() => setXem('ngay')}>Theo ngày</button>
            <button className={xem === 'chiso' ? 'on' : ''} onClick={() => setXem('chiso')}>Chỉ số bán hàng</button>
          </div>
          {xem === 'ngay' && (
            <div className="sc5-seg" role="group" aria-label="Cách hiện doanh thu">
              <button className={!tach ? 'on' : ''} onClick={() => doiTach(false)}>Chỉ tổng</button>
              <button className={tach ? 'on' : ''} onClick={() => doiTach(true)}>Tách hàng sale / hàng chính</button>
            </div>)}
          <label className="sc5-tim">
            <input value={tim} onChange={(e) => setTim(e.target.value)} placeholder="Tìm cửa hàng" aria-label="Tìm cửa hàng" />
            {tim && <button onClick={() => setTim('')} aria-label="Xóa nội dung tìm">×</button>}
          </label>
          {xem === 'ngay' ? <NutBang key="ngay" b={bxNg} /> : <NutBang key="cs" b={bxCs} />}
        </div>

        {xem === 'ngay' ? (<>
          {tach && <div className="sc5-tach-chu">Dưới mỗi số: <b className="s">hàng sale chiến dịch</b> · <b className="c">hàng chính</b></div>}
          <div className="sc5-bang-o keo" ref={bxNg.ref}>
            <table className={'sc5-bang sc5-ngay' + (nhieu ? ' nhieu' : '') + (tach ? ' tach' : '')} style={{ '--n': nKy }}>
              <colgroup>
                <col className="c-so" /><col className="c-ten" />
                {ngay.map((s) => <col key={s} />)}
                <col className="c-tong" /><col className="c-tb" /><col className="c-tb" /><col className="c-doi" />
              </colgroup>
              <thead><tr>
                <Th k="hang" sx={sx} onSx={setSx} cls="dinh d1">#</Th>
                <Th k="ten" sx={sx} onSx={setSx} trai cls="dinh d2">Cửa hàng</Th>
                {ngay.map((s) => (
                  <Th key={s} k={'d:' + s} sx={sx} onSx={setSx} cls={'ngay' + ([0, 6].includes(thuCua(s)) ? ' cuoi-tuan' : '')} title={`Doanh thu ngày ${ddmm(s)}`}>
                    <span className="sc5-th2"><small>{THU[thuCua(s)]}</small>{ddmm(s)}</span>
                  </Th>))}
                <Th k="dt" sx={sx} onSx={setSx} title="Tổng doanh thu các ngày bán sale trong kỳ">Tổng</Th>
                <Th k="tb" sx={sx} onSx={setSx} title="Tổng ÷ số ngày bán sale thực tế">TB / ngày</Th>
                <Th k="tb0" sx={sx} onSx={setSx} title={t11 ? 'Trung bình / ngày tháng 11/2026 (tổng tháng 11 ÷ 30)' : 'Trung bình / ngày của kỳ trước có cùng số ngày'}>{kyTen}</Th>
                <Th k="doi" sx={sx} onSx={setSx} title={'TB / ngày so với ' + kyTen}>Tăng / giảm</Th>
              </tr></thead>
              <tbody>
                <tr className="tong">
                  <td className="dinh d1" /><td className="trai dinh d2"><b>Tổng {fmt(coSale.length)} cửa hàng</b></td>
                  {tongNgay.map((v, i) => <td key={ngay[i]} className="so" title={`${soChNgay[i]} cửa hàng đang bán sale`}>{v ? trieu(v) : '—'}{tach && <Tach s={tongNgayHs[i]} t={v} />}</td>)}
                  <td className="so dam">{trieu(T.dt)}{tach && <Tach s={T.dt_hs} t={T.dt} />}</td>
                  <td className="so tb">{T.n ? trieu(T.dt / T.n) : '—'}{tach && T.n > 0 && <Tach s={T.dt_hs / T.n} t={T.dt / T.n} />}</td>
                  <td className="so mo">{T.n ? trieu(T.dt0 / T.n) : '—'}{tach && T.n > 0 && <Tach s={T.dt0_hs / T.n} t={T.dt0 / T.n} />}</td>
                  <td><Doi v={tyLe(T.dt, T.dt0)} /></td>
                </tr>
                {dong.map((x) => (
                  <tr key={x.ma} onClick={() => onChon(x.ma)} tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') onChon(x.ma); }}>
                    <td className="hang dinh d1">{hang[x.ma]}</td>
                    <td className="trai ten dinh d2"><b>{x.ten}</b><small>{phuCh(x, nKy)}</small></td>
                    {ngay.map((s) => {
                      const truoc = s < x.t1;
                      const v = theo[x.ma]?.[s] || 0;
                      const hs = theoHs[x.ma]?.[s] || 0;
                      // chọn "Từ ngày triển khai": ngày trước triển khai để trống (không thuộc kỳ của cửa hàng); kỳ khác: hiện số xám để tham khảo
                      if (truoc && d.kieu === 'tk') return <td key={s} className="so truoc" title={`${x.ten} chưa triển khai ngày ${ddmm(s)}`} />;
                      return <td key={s} className={'so' + (truoc ? ' truoc' : '') + (!v ? ' khong' : '')}
                        title={`${x.ten} · ${ddmm(s)}: ${fmt(v)}đ${v ? ` (hàng sale ${fmt(hs)}đ · hàng chính ${fmt(v - hs)}đ)` : ''}${truoc ? ' · trước ngày triển khai, không tính' : ''}`}>
                        {v ? trieu(v) : '—'}{tach && !truoc && <Tach s={hs} t={v} />}</td>;
                    })}
                    <td className="so dam">{x.n ? trieu(x.dt) : '—'}{tach && x.n > 0 && <Tach s={x.dt_hs} t={x.dt} />}</td>
                    <td className="so tb">{x.tb !== null ? trieu(x.tb) : '—'}{tach && x.tb !== null && <Tach s={x.tb_hs} t={x.tb} />}</td>
                    <td className="so mo">{x.tb0 !== null ? trieu(x.tb0) : '—'}{tach && x.tb0 !== null && <Tach s={x.tb0_hs} t={x.tb0} />}</td>
                    <td><Doi v={x.doi} /></td>
                  </tr>))}
                {!dong.length && <tr><td colSpan={nKy + 6} className="sc5-trong">Không có cửa hàng nào khớp.</td></tr>}
              </tbody>
            </table>
          </div>
        </>) : (
          <div className="sc5-bang-o keo" ref={bxCs.ref}>
            <table className="sc5-bang sc5-cs">
              <colgroup><col className="c-so" /><col className="c-ten" />{Array.from({ length: 16 }, (_, i) => <col key={i} />)}</colgroup>
              <thead>
                {/* NEW - 3.227.0: nhóm cột — Bảo hiểm / Nón vải tách Chính · Sale · Tổng (SQL 372); Số đơn · Giá trị đơn TB · Giá bán TB đứng cạnh nhau */}
                <tr className="nhom-cot"><th colSpan={5} /><th colSpan={3} className="sc5-cs-g">Bảo hiểm</th><th colSpan={3} className="sc5-cs-g">Nón vải</th><th colSpan={7} /></tr>
                <tr>
                <Th k="hang" sx={sx} onSx={setSx} cls="dinh d1">#</Th>
                <Th k="ten" sx={sx} onSx={setSx} trai cls="dinh d2">Cửa hàng</Th>
                <Th k="dt" sx={sx} onSx={setSx}>Doanh thu</Th>
                <Th k="tb" sx={sx} onSx={setSx}>TB / ngày</Th>
                <Th k="sl" sx={sx} onSx={setSx} title="Tổng số nón bán (bảo hiểm + nón vải), không tính phụ kiện">Sản phẩm</Th>
                <Th k="bh_c" sx={sx} onSx={setSx} cls="sc5-cs-g1" title="Mũ bảo hiểm hàng chính (không thuộc chiến dịch sale)">Chính</Th>
                <Th k="sl_bh_hs" sx={sx} onSx={setSx} cls="sc5-cs-s" title="Mũ bảo hiểm hàng sale chiến dịch">Sale</Th>
                <Th k="sl_bh" sx={sx} onSx={setSx} title="Tổng mũ bảo hiểm = chính + sale">Tổng</Th>
                <Th k="nv_c" sx={sx} onSx={setSx} cls="sc5-cs-g1" title="Nón vải hàng chính (không thuộc chiến dịch sale)">Chính</Th>
                <Th k="sl_nv_hs" sx={sx} onSx={setSx} cls="sc5-cs-s" title="Nón vải hàng sale chiến dịch">Sale</Th>
                <Th k="sl_nv" sx={sx} onSx={setSx} title="Tổng nón vải = chính + sale">Tổng</Th>
                <Th k="don" sx={sx} onSx={setSx} cls="sc5-cs-g1">Số đơn</Th>
                <Th k="gdon" sx={sx} onSx={setSx} title="Doanh thu ÷ số đơn">Giá trị đơn TB</Th>
                <Th k="gtb" sx={sx} onSx={setSx} title="Doanh thu ÷ số sản phẩm bán">Giá bán TB</Th>
                <Th k="dt_hs" sx={sx} onSx={setSx} title="Doanh thu các mã sale của chiến dịch">Doanh thu hàng sale</Th>
                <Th k="pt" sx={sx} onSx={setSx} title="Doanh thu hàng sale trên tổng doanh thu cửa hàng">Tỷ trọng sale</Th>
                <Th k="ton" sx={sx} onSx={setSx} title="Tồn hiện tại tại cửa hàng (mọi mã)">Tồn</Th>
                <Th k="dut" sx={sx} onSx={setSx} title="Số mẫu đang bán trong 30 ngày mà hết tồn">Mẫu hết hàng</Th>
              </tr></thead>
              <tbody>
                <tr className="tong">
                  <td className="dinh d1" /><td className="trai dinh d2"><b>Tổng {fmt(coSale.length)} cửa hàng</b></td>
                  <td className="so dam">{tien(T.dt)}</td><td className="so tb">{T.n ? tien(T.dt / T.n) : '—'}</td>
                  {oSl(T.sl, T.n)}
                  {oSl(T.sl_bh - T.sl_bh_hs, T.n, 'sc5-cs-g1')}{oSl(T.sl_bh_hs, T.n, 'sc5-cs-s')}{oSl(T.sl_bh, T.n, 'dam')}
                  {oSl(T.sl_nv - T.sl_nv_hs, T.n, 'sc5-cs-g1')}{oSl(T.sl_nv_hs, T.n, 'sc5-cs-s')}{oSl(T.sl_nv, T.n, 'dam')}
                  <td className="so sc5-cs-g1">{fmt(T.don)}</td><td className="so">{T.don ? tien(T.dt / T.don) : '—'}</td><td className="so">{T.sl ? tien(T.dt / T.sl) : '—'}</td>
                  <td className="so">{tien(T.dt_hs)}</td><td className="so">{T.dt ? Math.round(T.dt_hs / T.dt * 100) + '%' : '—'}</td>
                  <td className="so">{fmt(T.ton)}</td><td className="so">{fmt(T.dut)}</td>
                </tr>
                {dong.map((x) => (
                  <tr key={x.ma} onClick={() => onChon(x.ma)} tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') onChon(x.ma); }}>
                    <td className="hang dinh d1">{hang[x.ma]}</td>
                    <td className="trai ten dinh d2"><b>{x.ten}</b><small>{phuCh(x, nKy)}</small></td>
                    <td className="so dam">{x.n ? tien(x.dt) : '—'}</td><td className="so tb">{x.tb !== null ? tien(x.tb) : '—'}</td>
                    {oSl(x.sl, x.n)}
                    {oSl(n0(x.sl_bh) - n0(x.sl_bh_hs), x.n, 'sc5-cs-g1')}{oSl(x.sl_bh_hs, x.n, 'sc5-cs-s')}{oSl(x.sl_bh, x.n, 'dam')}
                    {oSl(n0(x.sl_nv) - n0(x.sl_nv_hs), x.n, 'sc5-cs-g1')}{oSl(x.sl_nv_hs, x.n, 'sc5-cs-s')}{oSl(x.sl_nv, x.n, 'dam')}
                    <td className="so sc5-cs-g1">{fmt(x.don)}</td><td className="so">{x.don ? tien(x.dt / x.don) : '—'}</td><td className="so">{x.sl ? tien(x.dt / x.sl) : '—'}</td>
                    <td className="so">{x.dt_hs ? tien(x.dt_hs) : '—'}</td><td className="so">{x.dt > 0 ? Math.round(x.dt_hs / x.dt * 100) + '%' : '—'}</td>
                    <td className="so">{fmt(x.ton)}</td>
                    <td>{x.dut > 0 ? <i className="sc5-the-so do">{fmt(x.dut)}</i> : <span className="sc5-mo">—</span>}</td>
                  </tr>))}
                {!dong.length && <tr><td colSpan={18} className="sc5-trong">Không có cửa hàng nào khớp.</td></tr>}
              </tbody>
            </table>
          </div>)}

        <ul className="sc5-chu">
          {xem === 'ngay' && coTruoc && <li><i className="sc5-o-soc" />{d.kieu === 'tk' ? 'Ô kẻ sọc: ngày cửa hàng chưa triển khai sale, không tính.'
            : 'Ô kẻ sọc: ngày trước khi cửa hàng triển khai sale. Số liệu chỉ để tham khảo, không cộng vào Tổng và trung bình.'}</li>}
          <li>Doanh thu mỗi cửa hàng chỉ tính từ ngày triển khai. TB / ngày = Tổng ÷ số ngày bán sale thực tế của cửa hàng đó.</li>
          {xem !== 'ngay' && <li>Bảo hiểm / Nón vải: Chính = mã không thuộc chiến dịch sale, Sale = mã thuộc chiến dịch sale, Tổng = Chính + Sale; dòng nhỏ là trung bình / ngày. Cột Sản phẩm = nón bảo hiểm + nón vải, không tính phụ kiện (túi, bao, kính, lưới…); doanh thu vẫn gồm tiền phụ kiện bán có giá.</li>}
          <li>{t11 ? 'TB tháng 11 = tổng doanh thu tháng 11/2026 của cửa hàng ÷ 30 ngày (áp dụng cho các kỳ trong tháng 12/2026; từ tháng 1/2027 so với kỳ liền trước cùng số ngày).'
            : 'TB kỳ trước = trung bình / ngày của khoảng liền trước, có cùng số ngày.'} Bấm tiêu đề cột để sắp xếp, bấm một cửa hàng để xem chi tiết.</li>
          {xem === 'ngay' && tach && <li>Hàng sale = các mã thuộc chiến dịch sale; hàng chính = các mã còn lại. Hai dòng nhỏ cộng lại bằng số tổng phía trên.</li>}
        </ul>
      </section>
    </div>);
}
