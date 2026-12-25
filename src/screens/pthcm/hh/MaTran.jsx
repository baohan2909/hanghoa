// NEW - Hàng hóa và thị hiếu · ma trận thị hiếu cửa hàng × (màu | dòng | size) + nhóm cửa hàng có thị hiếu giống nhau
// Chỉ số thị hiếu = tỷ trọng tại cửa hàng ÷ tỷ trọng khu vực (1 = giống khu vực). Ô trống: chưa đủ mẫu (máy chủ lọc).
import { useMemo, useState } from 'react';
import { fmt, n0 } from '../chung.js';
import { BdNhiet } from '../BieuDo.jsx';
import { tenCh, OMau } from './chungHh.jsx';

const DIM = [['mau', 'Màu'], ['dong', 'Dòng sản phẩm'], ['size', 'Size']];

// đổi chỉ số → mức tô của BdNhiet (thang 'mot'): < 0,7 nhạt · 0,7–1,3 vừa · > 1,3 đậm; có hàm ngược để hiện đúng số
const toMuc = (cs) => (cs < 0.7 ? (cs / 0.7) * 0.1 : cs <= 1.3 ? 0.1 + ((cs - 0.7) / 0.6) * 0.5 : 0.6 + 0.4 * (1 - Math.exp(-(cs - 1.3) / 0.7)));
const veCs = (f) => (f < 0.1 ? f * 7 : f <= 0.6 ? 0.7 + ((f - 0.1) / 0.5) * 0.6 : 1.3 - 0.7 * Math.log(Math.max(1e-9, 1 - (f - 0.6) / 0.4)));
const fmtCs = (v) => fmt(v, 2);

// nhóm cửa hàng theo thị hiếu (k-means trên log chỉ số đã làm mịn của màu + dòng), khởi tạo cố định → kết quả ổn định
function nhomThiHieu(mt) {
  const chs = (mt.ch || []).filter((c) => n0(c.sl) >= 30);
  if (chs.length < 8) return null;
  const truc = [];
  for (const dim of ['mau', 'dong']) (mt[dim]?.cot || []).forEach((c, j) => { if (n0(c.tt) >= 0.03) truc.push({ dim, j, ten: c.ten, hex: c.hex, tt: n0(c.tt) }); });
  if (truc.length < 3) return null;
  const vec = chs.map((c) => truc.map((t) => {
    const o = mt[t.dim].o?.[c.ma]?.[t.j]; const sl = n0(o?.[0]);
    return Math.log((sl + 0.5) / (n0(c.sl) * t.tt + 0.5));
  }));
  const k = chs.length >= 18 ? 3 : 2;
  const kc = (a, b) => a.reduce((s, v, i) => s + (v - b[i]) ** 2, 0);
  const tam = [vec[0].slice()];
  while (tam.length < k) {
    let xa = -1, iXa = 0;
    vec.forEach((v, i) => { const d = Math.min(...tam.map((t) => kc(v, t))); if (d > xa) { xa = d; iXa = i; } });
    tam.push(vec[iXa].slice());
  }
  let gan = vec.map(() => 0);
  for (let lap = 0; lap < 30; lap++) {
    const moi = vec.map((v) => { let b = 0, bd = Infinity; tam.forEach((t, i) => { const d = kc(v, t); if (d < bd) { bd = d; b = i; } }); return b; });
    const doi = moi.some((g, i) => g !== gan[i]); gan = moi;
    tam.forEach((t, i) => { const tv = vec.filter((_, j) => gan[j] === i); if (tv.length) for (let q = 0; q < t.length; q++) t[q] = tv.reduce((s, v) => s + v[q], 0) / tv.length; });
    if (!doi && lap > 0) break;
  }
  return tam.map((t, i) => {
    const tv = chs.filter((_, j) => gan[j] === i);
    const dt = truc.map((x, q) => ({ ...x, cs: Math.exp(t[q]) })).sort((a, b) => b.cs - a.cs);
    return { ds: tv, sl: tv.reduce((s, c) => s + n0(c.sl), 0), cao: dt.filter((x) => x.cs >= 1.15).slice(0, 3), thap: dt.filter((x) => x.cs <= 0.85).reverse().slice(0, 2) };
  }).filter((g) => g.ds.length).sort((a, b) => b.ds.length - a.ds.length);
}

export default function MaTran({ d, ctx }) {
  const [dim, setDim] = useState('mau');
  const mt = d.ma_tran || {};
  const nhom = useMemo(() => nhomThiHieu(mt), [mt]);
  const thuTu = useMemo(() => {   // xếp cửa hàng cùng nhóm cạnh nhau
    const m = {}; (nhom || []).forEach((g, i) => g.ds.forEach((c) => { m[c.ma] = i; }));
    return m;
  }, [nhom]);
  const bang = useMemo(() => {
    const D = mt[dim] || { cot: [], o: {} };
    const cotCo = D.cot.map((_, j) => (mt.ch || []).some((c) => D.o?.[c.ma]?.[j]?.[1] != null));
    const cot = D.cot.filter((_, j) => cotCo[j]);
    const jdx = D.cot.map((_, j) => j).filter((j) => cotCo[j]);
    const hang = (mt.ch || []).filter((c) => jdx.some((j) => D.o?.[c.ma]?.[j]?.[1] != null))
      .sort((a, b) => (thuTu[a.ma] ?? 9) - (thuTu[b.ma] ?? 9) || n0(b.sl) - n0(a.sl));
    const thieu = (mt.ch || []).length - hang.length;
    return { cot, hang, thieu, gt: hang.map((c) => jdx.map((j) => { const v = D.o?.[c.ma]?.[j]?.[1]; return v == null ? null : toMuc(n0(v)); })) };
  }, [mt, dim, thuTu]);
  const nguong = mt.nguong || { sl_ch: 15, ky_vong: 3 };
  if (!(mt.ch || []).length) return null;
  const nhanCot = (c) => (dim === 'mau' ? c.ten : c.ten.replace(/^MBH /, ''));
  return (
    <section className="pt-the">
      <div className="pt-the-dau">
        <h2>Ma trận thị hiếu cửa hàng</h2>
        <div className="sc5-seg" role="group" aria-label="Chiều so sánh">
          {DIM.map(([k, t]) => <button key={k} type="button" className={dim === k ? 'on' : ''} onClick={() => setDim(k)}>{t}</button>)}
        </div>
      </div>
      <p className="pthh-ghi">Chỉ số = tỷ trọng tại cửa hàng ÷ tỷ trọng chung của các cửa hàng đang xem. Lớn hơn 1,3 (ô đậm): cửa hàng chuộng hơn mức chung; nhỏ hơn 0,7 (ô nhạt): ít chọn hơn.
        Chỉ tính cửa hàng bán từ {nguong.sl_ch} cái trở lên và ô có kỳ vọng từ {nguong.ky_vong} cái trở lên. Bấm ô để lọc theo cửa hàng.</p>
      {dim === 'mau' && <div className="pthh-mt-mau">{bang.cot.map((c) => <span key={c.k}><OMau hex={c.hex} />{c.ten} <em>{fmt(n0(c.tt) * 100, 1)}%</em></span>)}</div>}
      {dim !== 'mau' && <div className="pthh-mt-mau">{bang.cot.map((c) => <span key={c.k}>{nhanCot(c)} <em>{fmt(n0(c.tt) * 100, 1)}%</em></span>)}</div>}
      {bang.hang.length ? (
        <div className="pthh-nhiet">
          <BdNhiet hang={bang.hang.map((c) => tenCh(ctx, c.ma))} cot={bang.cot.map(nhanCot)} gt={bang.gt}
            fmtO={(v) => fmtCs(veCs(v))} onBam={(i) => ctx.setChon(bang.hang[i].ma)}
            chuThich={bang.thieu > 0 ? `${bang.thieu} cửa hàng chưa đủ số lượng để tính chỉ số trong khoảng ngày này.` : null} />
        </div>) : <div className="pt-trong">Chưa đủ số lượng để tính chỉ số — chọn khoảng ngày dài hơn.</div>}
      {nhom && nhom.length > 1 && (
        <>
          <h3 className="pthh-h3">Nhóm cửa hàng có thị hiếu giống nhau</h3>
          <p className="pthh-ghi">Gom cửa hàng bán từ 30 cái trở lên theo cơ cấu màu và dòng sản phẩm; số trong ngoặc là chỉ số TB của nhóm so với mức chung.</p>
          <div className="pthh-nhom">
            {nhom.map((g, i) => (
              <div key={i} className="pthh-nhom-the">
                <b>Nhóm {i + 1} · {g.ds.length} cửa hàng</b>
                <span className="pthh-nhom-dt">
                  {g.cao.length ? <>Chuộng: {g.cao.map((x) => <em key={x.dim + x.j} className="pthh-cao">{x.dim === 'mau' && <OMau hex={x.hex} />}{x.ten} ({fmt(x.cs, 2)})</em>)}</> : <>Gần giống mức chung</>}
                </span>
                {g.thap.length > 0 && <span className="pthh-nhom-dt">Ít chọn: {g.thap.map((x) => <em key={x.dim + x.j} className="pthh-thap">{x.dim === 'mau' && <OMau hex={x.hex} />}{x.ten} ({fmt(x.cs, 2)})</em>)}</span>}
                <span className="pthh-nhom-ch">{g.ds.map((c) => <button key={c.ma} type="button" onClick={() => ctx.setChon(c.ma)}>{tenCh(ctx, c.ma)}</button>)}</span>
              </div>))}
          </div>
        </>)}
    </section>);
}
