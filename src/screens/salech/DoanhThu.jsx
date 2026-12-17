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
import { tenNhomSale } from './chung.jsx';

const n0 = (v) => Number(v) || 0;
const fmt = (n) => Number(n || 0).toLocaleString('vi-VN');
const fmtTb = (v) => Number(v || 0).toLocaleString('vi-VN', { maximumFractionDigits: v >= 10 ? 0 : v >= 1 ? 1 : 2 });
export const tien = (v) => {
  const a = Math.abs(Number(v || 0)); const s = v < 0 ? '−' : '';
  if (a >= 1e9) return s + (Math.round(a / 1e7) / 100).toLocaleString('vi-VN') + ' tỷ';
  if (a >= 1e6) return s + (Math.round(a / 1e5) / 10).toLocaleString('vi-VN') + 'tr';
  if (a >= 1e3) return s + Math.round(a / 1e3) + 'k';
  return s + fmt(a);
};
const trieu = (v) => {
  const t = Number(v || 0) / 1e6;
  return t.toLocaleString('vi-VN', { maximumFractionDigits: Math.abs(t) >= 10 ? 0 : Math.abs(t) >= 1 ? 1 : 2 });
};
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

export default function DoanhThu({ d, onChon }) {
  const [xem, setXem] = useState('ngay');
  const [tim, setTim] = useState('');
  const [sx, setSx] = useState({ k: 'dt', tang: false });
  const ngay = useMemo(() => cacNgay(d.tu, d.den), [d]);
  const nKy = ngay.length;
  const theo = useMemo(() => {
    const m = {};
    (d.ngay || []).forEach(([ma, ng, dt]) => { (m[ma] ||= {})[String(ng).slice(0, 10)] = n0(dt); });
    return m;
  }, [d]);
  const ds = useMemo(() => (d.ds || []).map((x) => ({ ...x, kv: x.kv || '',
    tb: x.n > 0 ? x.dt / x.n : null, tb0: x.n > 0 ? x.dt0 / x.n : null, doi: x.n > 0 ? tyLe(x.dt, x.dt0) : null })), [d]);
  const hang = useMemo(() => Object.fromEntries([...ds].sort((a, b) => b.dt - a.dt).map((x, i) => [x.ma, i + 1])), [ds]);
  const loc = ds.filter((x) => !tim || kd(x.ten + ' ' + x.ma + ' ' + x.kv).includes(kd(tim)));
  const coSale = loc.filter((x) => x.n > 0);
  const T = coSale.reduce((s, x) => { ['dt', 'dt0', 'n', 'sl', 'don', 'dt_hs', 'sl_hs', 'ton', 'dut', 'sap', 'ton_sale'].forEach((k) => { s[k] += n0(x[k]); }); return s; },
    { dt: 0, dt0: 0, n: 0, sl: 0, don: 0, dt_hs: 0, sl_hs: 0, ton: 0, dut: 0, sap: 0, ton_sale: 0 });
  const soTang = coSale.filter((x) => x.doi !== null && x.doi > 0).length;
  const soGiam = coSale.filter((x) => x.doi !== null && x.doi < 0).length;
  const lay = { hang: (x) => -hang[x.ma], ten: (x) => x.ten, gtb: (x) => (x.sl > 0 ? x.dt / x.sl : null), gdon: (x) => (x.don > 0 ? x.dt / x.don : null),
    pt: (x) => (x.dt > 0 ? x.dt_hs / x.dt : null) };
  ngay.forEach((s) => { lay['d:' + s] = (x) => (s >= x.t1 ? theo[x.ma]?.[s] || 0 : null); });
  const dong = sapXep(loc, sx, lay);
  const tongNgay = ngay.map((s) => coSale.reduce((t, x) => t + (s >= x.t1 ? theo[x.ma]?.[s] || 0 : 0), 0));
  const soChNgay = ngay.map((s) => coSale.filter((x) => s >= x.t1).length);
  const coTruoc = loc.some((x) => x.t1 > d.tu);
  const nhieu = nKy > 16;

  return (
    <div className="sc5-trang">
      <div className="sc5-kpi">
        <div className="sc5-k chinh"><span>Tổng doanh thu</span><b>{tien(T.dt)}</b>
          <em>{fmt(coSale.length)} cửa hàng · {fmt(T.n)} ngày bán sale</em></div>
        <div className="sc5-k"><span>Trung bình / cửa hàng / ngày</span><b>{T.n ? tien(T.dt / T.n) : '—'}</b>
          <em>Kỳ trước {T.n ? tien(T.dt0 / T.n) : '—'}</em></div>
        <div className="sc5-k"><span>So với kỳ trước</span><b className="sc5-k-doi"><Doi v={tyLe(T.dt, T.dt0)} /></b>
          <em>{fmt(soTang)} cửa hàng tăng · {fmt(soGiam)} cửa hàng giảm</em></div>
        <div className="sc5-k"><span>Hàng sale chiến dịch</span><b>{tien(T.dt_hs)}</b>
          <em>{T.dt > 0 ? Math.round(T.dt_hs / T.dt * 100) : 0}% doanh thu · {fmt(T.sl_hs)} sản phẩm</em></div>
        <div className="sc5-k"><span>Số đơn hàng</span><b>{fmt(T.don)}</b>
          <em>Giá trị TB {T.don ? tien(T.dt / T.don) : '—'} / đơn · {T.don ? fmtTb(T.sl / T.don) : '—'} sản phẩm / đơn</em></div>
      </div>

      <section className="sc5-khung">
        <div className="sc5-khung-dau">
          <h2>{xem === 'ngay' ? 'Doanh thu theo ngày' : 'Chỉ số bán hàng'}<small>{ddmm(d.tu)} – {ddmm(d.den)} · {nKy} ngày{xem === 'ngay' ? ' · đơn vị: triệu đồng' : ''}</small></h2>
          <div className="sc5-seg" role="group" aria-label="Kiểu bảng">
            <button className={xem === 'ngay' ? 'on' : ''} onClick={() => setXem('ngay')}>Theo ngày</button>
            <button className={xem === 'chiso' ? 'on' : ''} onClick={() => setXem('chiso')}>Chỉ số bán hàng</button>
          </div>
          <label className="sc5-tim">
            <input value={tim} onChange={(e) => setTim(e.target.value)} placeholder="Tìm cửa hàng" aria-label="Tìm cửa hàng" />
            {tim && <button onClick={() => setTim('')} aria-label="Xóa nội dung tìm">×</button>}
          </label>
        </div>

        {xem === 'ngay' ? (
          <div className="sc5-bang-o keo">
            <table className={'sc5-bang sc5-ngay' + (nhieu ? ' nhieu' : '')} style={{ '--n': nKy }}>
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
                <Th k="tb0" sx={sx} onSx={setSx} title="Trung bình / ngày của kỳ trước có cùng số ngày">TB kỳ trước</Th>
                <Th k="doi" sx={sx} onSx={setSx} title="TB / ngày so với TB kỳ trước">Tăng / giảm</Th>
              </tr></thead>
              <tbody>
                <tr className="tong">
                  <td className="dinh d1" /><td className="trai dinh d2"><b>Tổng {fmt(coSale.length)} cửa hàng</b></td>
                  {tongNgay.map((v, i) => <td key={ngay[i]} className="so" title={`${soChNgay[i]} cửa hàng đang bán sale`}>{v ? trieu(v) : '—'}</td>)}
                  <td className="so dam">{trieu(T.dt)}</td>
                  <td className="so tb">{T.n ? trieu(T.dt / T.n) : '—'}</td>
                  <td className="so mo">{T.n ? trieu(T.dt0 / T.n) : '—'}</td>
                  <td><Doi v={tyLe(T.dt, T.dt0)} /></td>
                </tr>
                {dong.map((x) => (
                  <tr key={x.ma} onClick={() => onChon(x.ma)} tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') onChon(x.ma); }}>
                    <td className="hang dinh d1">{hang[x.ma]}</td>
                    <td className="trai ten dinh d2"><b>{x.ten}</b><small>{phuCh(x, nKy)}</small></td>
                    {ngay.map((s) => {
                      const truoc = s < x.t1;
                      const v = theo[x.ma]?.[s] || 0;
                      // chọn "Từ ngày triển khai": ngày trước triển khai để trống (không thuộc kỳ của cửa hàng); kỳ khác: hiện số xám để tham khảo
                      if (truoc && d.kieu === 'tk') return <td key={s} className="so truoc" title={`${x.ten} chưa triển khai ngày ${ddmm(s)}`} />;
                      return <td key={s} className={'so' + (truoc ? ' truoc' : '') + (!v ? ' khong' : '')}
                        title={`${x.ten} · ${ddmm(s)}: ${fmt(v)}đ${truoc ? ' · trước ngày triển khai, không tính' : ''}`}>{v ? trieu(v) : '—'}</td>;
                    })}
                    <td className="so dam">{x.n ? trieu(x.dt) : '—'}</td>
                    <td className="so tb">{x.tb !== null ? trieu(x.tb) : '—'}</td>
                    <td className="so mo">{x.tb0 !== null ? trieu(x.tb0) : '—'}</td>
                    <td><Doi v={x.doi} /></td>
                  </tr>))}
                {!dong.length && <tr><td colSpan={nKy + 6} className="sc5-trong">Không có cửa hàng nào khớp.</td></tr>}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="sc5-bang-o keo">
            <table className="sc5-bang sc5-cs">
              <colgroup><col className="c-so" /><col className="c-ten" />{Array.from({ length: 11 }, (_, i) => <col key={i} />)}</colgroup>
              <thead><tr>
                <Th k="hang" sx={sx} onSx={setSx} cls="dinh d1">#</Th>
                <Th k="ten" sx={sx} onSx={setSx} trai cls="dinh d2">Cửa hàng</Th>
                <Th k="dt" sx={sx} onSx={setSx}>Doanh thu</Th>
                <Th k="tb" sx={sx} onSx={setSx}>TB / ngày</Th>
                <Th k="don" sx={sx} onSx={setSx}>Số đơn</Th>
                <Th k="sl" sx={sx} onSx={setSx}>Sản phẩm</Th>
                <Th k="gtb" sx={sx} onSx={setSx} title="Doanh thu ÷ số sản phẩm bán">Giá bán TB</Th>
                <Th k="gdon" sx={sx} onSx={setSx} title="Doanh thu ÷ số đơn">Giá trị đơn TB</Th>
                <Th k="dt_hs" sx={sx} onSx={setSx} title="Doanh thu các mã sale của chiến dịch">Hàng sale</Th>
                <Th k="pt" sx={sx} onSx={setSx} title="Hàng sale trên tổng doanh thu cửa hàng">Tỷ trọng sale</Th>
                <Th k="ton" sx={sx} onSx={setSx} title="Tồn hiện tại tại cửa hàng (mọi mã)">Tồn</Th>
                <Th k="dut" sx={sx} onSx={setSx} title="Số mẫu đang bán trong 30 ngày mà hết tồn">Mẫu hết hàng</Th>
                <Th k="sap" sx={sx} onSx={setSx} title="Số mẫu còn đủ bán tối đa 7 ngày">Mẫu sắp hết</Th>
              </tr></thead>
              <tbody>
                <tr className="tong">
                  <td className="dinh d1" /><td className="trai dinh d2"><b>Tổng {fmt(coSale.length)} cửa hàng</b></td>
                  <td className="so dam">{tien(T.dt)}</td><td className="so tb">{T.n ? tien(T.dt / T.n) : '—'}</td>
                  <td className="so">{fmt(T.don)}</td><td className="so">{fmt(T.sl)}</td>
                  <td className="so">{T.sl ? tien(T.dt / T.sl) : '—'}</td><td className="so">{T.don ? tien(T.dt / T.don) : '—'}</td>
                  <td className="so">{tien(T.dt_hs)}</td><td className="so">{T.dt ? Math.round(T.dt_hs / T.dt * 100) + '%' : '—'}</td>
                  <td className="so">{fmt(T.ton)}</td><td className="so">{fmt(T.dut)}</td><td className="so">{fmt(T.sap)}</td>
                </tr>
                {dong.map((x) => (
                  <tr key={x.ma} onClick={() => onChon(x.ma)} tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') onChon(x.ma); }}>
                    <td className="hang dinh d1">{hang[x.ma]}</td>
                    <td className="trai ten dinh d2"><b>{x.ten}</b><small>{phuCh(x, nKy)}</small></td>
                    <td className="so dam">{x.n ? tien(x.dt) : '—'}</td><td className="so tb">{x.tb !== null ? tien(x.tb) : '—'}</td>
                    <td className="so">{fmt(x.don)}</td><td className="so">{fmt(x.sl)}</td>
                    <td className="so">{x.sl ? tien(x.dt / x.sl) : '—'}</td><td className="so">{x.don ? tien(x.dt / x.don) : '—'}</td>
                    <td className="so">{x.dt_hs ? tien(x.dt_hs) : '—'}</td><td className="so">{x.dt > 0 ? Math.round(x.dt_hs / x.dt * 100) + '%' : '—'}</td>
                    <td className="so">{fmt(x.ton)}</td>
                    <td>{x.dut > 0 ? <i className="sc5-the-so do">{fmt(x.dut)}</i> : <span className="sc5-mo">—</span>}</td>
                    <td>{x.sap > 0 ? <i className="sc5-the-so vang">{fmt(x.sap)}</i> : <span className="sc5-mo">—</span>}</td>
                  </tr>))}
                {!dong.length && <tr><td colSpan={13} className="sc5-trong">Không có cửa hàng nào khớp.</td></tr>}
              </tbody>
            </table>
          </div>)}

        <ul className="sc5-chu">
          {xem === 'ngay' && coTruoc && <li><i className="sc5-o-soc" />{d.kieu === 'tk' ? 'Ô kẻ sọc: ngày cửa hàng chưa triển khai sale, không tính.'
            : 'Ô kẻ sọc: ngày trước khi cửa hàng triển khai sale. Số liệu chỉ để tham khảo, không cộng vào Tổng và trung bình.'}</li>}
          <li>Doanh thu mỗi cửa hàng chỉ tính từ ngày triển khai. TB / ngày = Tổng ÷ số ngày bán sale thực tế của cửa hàng đó.</li>
          <li>TB kỳ trước = trung bình / ngày của khoảng liền trước, có cùng số ngày. Bấm tiêu đề cột để sắp xếp, bấm một cửa hàng để xem chi tiết.</li>
        </ul>
      </section>
    </div>);
}
