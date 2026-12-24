// NEW - 3.243.0: hình vẽ riêng của trang Nhân sự và giờ công (SVG theo bề rộng thật, chữ cố định 12px)
import { useLayoutEffect, useRef, useState } from 'react';
import { fmt, n0, ddmm, tienNgan } from '../chung.js';

export const QUAY = '#1E5F63', DOI = '#3FB6A8', VANG = '#CBA45A', HONG = '#D6006C';
export const nghin = (d) => (d == null ? '—' : fmt(n0(d) / 1000));

export function useRong(ref, dau = 600) {
  const [w, setW] = useState(dau);
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return undefined;
    const d = () => { const x = Math.round(el.clientWidth); if (x > 0) setW((c) => (c === x ? c : x)); };
    d(); if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(d); ro.observe(el); return () => ro.disconnect();
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  return w;
}
const buoc = (max, n = 3) => { const t = max / n, m = 10 ** Math.floor(Math.log10(t || 1)), r = t / m; return (r <= 1 ? 1 : r <= 2 ? 2 : r <= 2.5 ? 2.5 : r <= 5 ? 5 : 10) * m; };
export function Giai({ ds }) {
  return <div className="ncns-giai">{ds.filter(Boolean).map(([ten, mau, kieu]) => <span key={ten}><i className={kieu || ''} style={{ '--m': mau }} />{ten}</span>)}</div>;
}
function Hop({ x, W, children }) {
  return <div className={'ncns-hop' + (x > W * 0.6 ? ' trai' : '')} style={{ left: x }}>{children}</div>;
}

// 12 khối 7 ngày: trên = doanh thu mỗi giờ công, dưới = giờ công (cửa hàng + đội sale)
// uoc: ngày bắt đầu có thực thu — khối 7 ngày chạm trước ngày này vẽ nét đứt, chấm rỗng
export function HinhTuan({ tuan, uoc }) {
  const ref = useRef(null), W = useRong(ref), [i, setI] = useState(null);
  const n = tuan.length, L = 44, R = W - 10, o = (R - L) / n, X = (k) => L + o * k + o / 2;
  const mD = Math.max(...tuan.map((t) => t.dt_gio)), bD = buoc(mD), tD = Math.ceil(mD / bD) * bD, YD = (v) => 134 - (v / tD) * 94;
  const mG = Math.max(...tuan.map((t) => t.gio)), bG = buoc(mG, 3), tG = Math.ceil(mG / bG) * bG, YG = (v) => 262 - (v / tG) * 96;
  const U = (t) => !!uoc && t.tu < uoc, nU = tuan.filter(U).length, nhan = new Set([n - 1]);
  const duong = (a, b) => tuan.slice(a, b).map((t, k) => (k ? 'L' : 'M') + X(a + k) + ' ' + YD(t.dt_gio)).join('');
  const bw = Math.min(40, o * 0.62), cach = Math.max(1, Math.ceil(n / Math.max(3, Math.floor((R - L) / 48))));
  return (
    <div className="ncns-hinh" ref={ref} onMouseLeave={() => setI(null)}>
      <svg width={W} height={284} role="img" aria-label="Doanh thu mỗi giờ công và giờ công theo tuần" onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); setI(Math.max(0, Math.min(n - 1, Math.floor((e.clientX - r.left - L) / o)))); }}>
        {[0, bD, 2 * bD, 3 * bD, 4 * bD].filter((v) => v <= tD).map((v) => <g key={v}><line x1={L} x2={R} y1={YD(v)} y2={YD(v)} stroke={v ? '#EEF0F2' : '#C9CFD6'} /><text x={L - 7} y={YD(v) + 4} textAnchor="end">{nghin(v)}</text></g>)}
        {[0, bG, 2 * bG, 3 * bG].filter((v) => v <= tG).map((v) => <g key={v}><line x1={L} x2={R} y1={YG(v)} y2={YG(v)} stroke={v ? '#EEF0F2' : '#C9CFD6'} /><text x={L - 7} y={YG(v) + 4} textAnchor="end">{fmt(v)}</text></g>)}
        {i != null && <rect x={L + o * i} y={10} width={o} height={254} fill="#F4F3EF" />}
        {nU > 0 && <path d={duong(0, nU + 1)} fill="none" stroke={HONG} strokeWidth="2" strokeDasharray="4 4" strokeOpacity=".6" />}
        <path d={duong(nU, n)} fill="none" stroke={HONG} strokeWidth="2.2" strokeLinejoin="round" />
        {tuan.map((t, k) => <circle key={k} cx={X(k)} cy={YD(t.dt_gio)} r={nhan.has(k) || i === k ? 4 : 2.8} fill={U(t) ? '#fff' : HONG} stroke={HONG} strokeWidth={U(t) ? 1.5 : 0} />)}
        {[...nhan].map((k) => <text key={k} className="dam" x={Math.min(X(k), R - 14)} y={YD(tuan[k].dt_gio) - 9} textAnchor="middle" style={{ fill: HONG }}>{nghin(tuan[k].dt_gio)}</text>)}
        {tuan.map((t, k) => { const hq = 262 - YG(t.gio_quay), hd = 262 - YG(t.gio_doi); return <g key={k}><rect x={X(k) - bw / 2} y={262 - hq} width={bw} height={Math.max(0, hq)} rx="2" fill={QUAY} /><rect x={X(k) - bw / 2} y={262 - hq - hd} width={bw} height={Math.max(0, hd - 1)} rx="2" fill={DOI} /></g>; })}
        {tuan.map((t, k) => (n - 1 - k) % cach === 0 && <text key={k} x={X(k)} y={279} textAnchor="middle">{ddmm(t.den)}</text>)}
        <text x={L} y={12} className="tieu">Nghìn đồng mỗi giờ công{nU > 0 ? ' (nét đứt: ước tính)' : ''}</text><text x={L} y={157} className="tieu">Giờ công mỗi ngày</text>
      </svg>
      {i != null && <Hop x={X(i)} W={W}><b>{ddmm(tuan[i].tu)} – {ddmm(tuan[i].den)}{U(tuan[i]) ? ' · ước tính' : ''}</b><span>Mỗi giờ công: <b>{nghin(tuan[i].dt_gio)} nghìn</b></span><span>Doanh thu: {tienNgan(tuan[i].dt_diem)} mỗi ngày (cả đội sale)</span><span>Giờ công: {fmt(tuan[i].gio)} (đội sale {fmt(tuan[i].gio_doi)})</span><span>Cửa hàng {nghin(tuan[i].dt_gio_quay)} · đội sale {nghin(tuan[i].dt_gio_doi)} nghìn mỗi giờ</span></Hop>}
    </div>);
}

// mỗi chấm = một ngày của khu vực: doanh thu × giờ công. Hình này chỉ để thấy XU HƯỚNG theo tháng;
// số giờ chênh lệch chính là cung_dt (cộng từng cửa hàng) ở đầu trang, không nêu thêm một con số khác ở đây.
// trả { cuoi: tháng mới, cu: [tháng cũ], pt: % số ngày tháng mới dùng nhiều giờ hơn mức giữa của các ngày cũ bán được tương đương (±10%), so }
export function xuHuongThang(diem) {
  const th = [...new Set(diem.map((d) => d.ngay.slice(0, 7)))], cuoi = [...th].reverse().find((t) => diem.filter((d) => d.ngay.startsWith(t)).length >= 5);
  const cu = th.filter((t) => t < cuoi), xet = diem.filter((d) => d.ngay.startsWith(cuoi)); if (!cuoi || !cu.length) return null;
  let cao = 0, so = 0;
  xet.forEach((d) => { const g = diem.filter((x) => x.ngay < cuoi && Math.abs(x.dt / d.dt - 1) <= 0.1).map((x) => x.gio).sort((p, q) => p - q); if (g.length < 3) return; so += 1; if (d.gio > g[Math.floor(g.length / 2)]) cao += 1; });
  return so >= 5 && so * 2 >= xet.length ? { cuoi: Number(cuoi.slice(5)), cu: cu.map((t) => Number(t.slice(5))), pt: (cao / so) * 100, so } : null;
}
export function HinhDiem({ diem, uoc }) {
  const ref = useRef(null), W = useRong(ref), [d, setD] = useState(null);
  const L = 46, R = W - 12, T = 14, B = 246, dts = diem.map((x) => x.dt), gs = diem.map((x) => x.gio);
  const x0 = Math.min(...dts) * 0.95, x1 = Math.max(...dts) * 1.03, bY = buoc(Math.max(...gs) - Math.min(...gs), 4), y0 = Math.floor(Math.min(...gs) / bY) * bY, y1 = Math.ceil(Math.max(...gs) / bY) * bY;
  const X = (v) => L + ((v - x0) / (x1 - x0)) * (R - L), Y = (v) => B - ((v - y0) / (y1 - y0 || 1)) * (B - T);
  const bX = buoc(x1 - x0, Math.max(3, Math.floor(W / 100))), tx = []; for (let v = Math.ceil(x0 / bX) * bX; v <= x1; v += bX) tx.push(v);
  const ty = []; for (let v = y0; v <= y1; v += bY) ty.push(v);
  const thang = [...new Set(diem.map((x) => x.ngay.slice(0, 7)))], mT = ['#B9C1C9', VANG, QUAY], mau = (x) => (x.ky ? HONG : mT[Math.max(0, mT.length - (thang.length - thang.indexOf(x.ngay.slice(0, 7))))]);
  return (
    <div className="ncns-hinh" ref={ref} onMouseLeave={() => setD(null)}>
      <Giai ds={[...thang.slice(-3).map((t, k, a) => ['Tháng ' + Number(t.slice(5)) + (uoc && t < uoc.slice(0, 7) ? ' (ước tính)' : ''), mT[mT.length - a.length + k], 'tron']), ['Kỳ xem', HONG, 'tron']]} />
      <svg width={W} height={274} role="img" aria-label="Mỗi chấm là một ngày: doanh thu và giờ công">
        {ty.map((v) => <g key={v}><line x1={L} x2={R} y1={Y(v)} y2={Y(v)} stroke="#EEF0F2" /><text x={L - 7} y={Y(v) + 4} textAnchor="end">{fmt(v)}</text></g>)}
        {tx.map((v) => <text key={v} x={X(v)} y={264} textAnchor="middle">{fmt(v / 1e6)}</text>)}
        {diem.map((x) => <circle key={x.ngay} cx={X(x.dt)} cy={Y(x.gio)} r={x.ky ? 6 : 4.2} fill={mau(x)} fillOpacity={x.ky ? 1 : 0.72} stroke="#fff" strokeWidth="1" onMouseEnter={() => setD(x)} />)}
        <text x={L} y={10} className="tieu">Giờ công trong ngày</text><text x={R} y={B - 6} textAnchor="end" className="tieu vien">Doanh thu, gồm đội sale (triệu đồng)</text>
      </svg>
      {d && <Hop x={X(d.dt)} W={W}><b>{ddmm(d.ngay)}{uoc && d.ngay < uoc ? ' · ước tính' : ''}</b><span>{tienNgan(d.dt)} · {fmt(d.gio)} giờ công</span><span>{nghin(d.dt / d.gio)} nghìn mỗi giờ</span></Hop>}
    </div>);
}

// người có mặt từng giờ so với số người nên có theo giờ bán được nhiều
export function HinhGio({ gio }) {
  const ref = useRef(null), W = useRong(ref, 900), [i, setI] = useState(null);
  const ds = gio.filter((g) => g.h >= 8 && g.h <= 21), n = ds.length, hep = W < 520, L = hep ? 30 : 40, R = W - 6, o = (R - L) / n, bw = Math.min(54, o * (hep ? 0.78 : 0.68)), B = 222, T = 16;
  const m = Math.max(...ds.map((g) => Math.max(g.ng, g.can))), b = buoc(m, 4), t = Math.ceil(m / b) * b, Y = (v) => B - (v / t) * (B - T), X = (k) => L + o * k + o / 2;
  const mG = Math.max(...ds.map((g) => g.dt_g || 0)); const ty = []; for (let v = 0; v <= t + 1e-9; v += b) ty.push(v);
  return (
    <div className="ncns-hinh" ref={ref} onMouseLeave={() => setI(null)}>
      <Giai ds={[['Người của cửa hàng', QUAY], ds.some((g) => g.ng_doi > 0) && ['Người đội sale', DOI], ['Dư so với lượng khách', '#9DB9BB'], ['Số người nên có', VANG, 'net'], ['Còn thiếu', VANG, 'khung']]} />
      <svg width={W} height={290} role="img" aria-label="Số người có mặt và số người nên có theo giờ" onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); setI(Math.max(0, Math.min(n - 1, Math.floor((e.clientX - r.left - L) / o)))); }}>
        {ty.map((v) => <g key={v}><line x1={L} x2={R} y1={Y(v)} y2={Y(v)} stroke={v ? '#EEF0F2' : '#C9CFD6'} /><text x={L - 6} y={Y(v) + 4} textAnchor="end">{fmt(v)}</text></g>)}
        {ds.map((g, k) => { const q = g.ng - g.ng_doi, x = X(k) - bw / 2; return (
          <g key={g.h} opacity={i == null || i === k ? 1 : 0.6}>
            <rect x={x} y={Y(q)} width={bw} height={B - Y(q)} fill={QUAY} /><rect x={x} y={Y(g.ng)} width={bw} height={Math.max(0, Y(q) - Y(g.ng) - 1)} fill={DOI} />
            {g.ng > g.can && <rect x={x} y={Y(g.ng)} width={bw} height={Y(g.can) - Y(g.ng)} fill="#fff" fillOpacity=".58" />}
            {g.can > g.ng && <rect x={x + 0.75} y={Y(g.can)} width={bw - 1.5} height={Y(g.ng) - Y(g.can)} fill={VANG} fillOpacity=".16" stroke={VANG} strokeWidth="1.5" strokeDasharray="4 3" />}
            <line x1={X(k) - o / 2 + 1} x2={X(k) + o / 2 - 1} y1={Y(g.can)} y2={Y(g.can)} stroke="#A8803A" strokeWidth="2.4" />
            <text x={X(k)} y={B + 16} textAnchor="middle">{g.h}{hep ? '' : ' giờ'}</text>
            <rect x={X(k) - o / 2 + 1} y={B + 40} width={o - 2} height={24} rx="4" fill={QUAY} fillOpacity={0.06 + 0.5 * ((g.dt_g || 0) / (mG || 1))} />
            <text className={hep ? 'dam nho' : 'dam'} x={X(k)} y={B + 56.5} textAnchor="middle" style={{ fill: '#14213A' }}>{nghin(g.dt_g)}</text>
          </g>); })}
        <text x={L} y={B + 34} className="tieu">Nghìn đồng mỗi giờ công ở từng khung giờ</text>
        <text x={L} y={10} className="tieu">Số người có mặt</text>
      </svg>
      {i != null && <Hop x={X(i)} W={W}><b>{ds[i].h}–{ds[i].h + 1} giờ</b><span>Có mặt: {fmt(ds[i].ng, 0)} người{ds[i].ng_doi > 0 ? ` (đội sale ${fmt(ds[i].ng_doi, 0)})` : ''}</span><span>Nên có: {fmt(ds[i].can, 0)} người</span><span>{fmt(ds[i].dt_pt, 1)}% doanh thu · {fmt(ds[i].ng_pt, 1)}% giờ công</span></Hop>}
    </div>);
}

// hai đường: đồng mỗi giờ công của cửa hàng và của đội sale, 12 khối 7 ngày
export function HinhHai({ tuan, uoc }) {
  const ref = useRef(null), W = useRong(ref), [i, setI] = useState(null), n = tuan.length, L = 40, R = W - 34, X = (k) => L + ((R - L) * k) / Math.max(1, n - 1);
  const D = [['dt_gio_doi', DOI, 'Đội sale'], ['dt_gio_quay', QUAY, 'Nhân viên cửa hàng']], m = Math.max(1, ...tuan.flatMap((t) => D.map(([k]) => n0(t[k])))), b = buoc(m, 2), t1 = Math.ceil(m / b) * b, Y = (v) => 122 - (v / t1) * 100;
  const ty = []; for (let v = 0; v <= t1; v += b) ty.push(v);
  return (
    <div className="ncns-hinh" ref={ref} onMouseLeave={() => setI(null)}>
      <Giai ds={D.map(([, mau, ten]) => [ten, mau, 'net'])} />
      <svg width={W} height={144} role="img" aria-label="Doanh thu mỗi giờ công của cửa hàng và đội sale theo tuần" onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); setI(Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left - L) / (R - L)) * (n - 1))))); }}>
        {ty.map((v) => <g key={v}><line x1={L} x2={R} y1={Y(v)} y2={Y(v)} stroke={v ? '#EEF0F2' : '#C9CFD6'} /><text x={L - 6} y={Y(v) + 4} textAnchor="end">{nghin(v)}</text></g>)}
        {i != null && <line x1={X(i)} x2={X(i)} y1={18} y2={122} stroke="#C9CFD6" />}
        {D.map(([k, mau]) => <g key={k}><path d={tuan.map((t, j) => (t[k] == null ? '' : (j && tuan[j - 1][k] != null ? 'L' : 'M') + X(j) + ' ' + Y(t[k]))).join('')} fill="none" stroke={mau} strokeWidth="2.2" strokeLinejoin="round" />
          {tuan[n - 1][k] != null && <><circle cx={X(n - 1)} cy={Y(tuan[n - 1][k])} r="3.5" fill={mau} /><text className="dam" x={X(n - 1) + 7} y={Y(tuan[n - 1][k]) + 4}>{nghin(tuan[n - 1][k])}</text></>}</g>)}
        <text x={L} y={10} className="tieu">Nghìn đồng mỗi giờ công theo tuần</text>
        {[0, Math.floor((n - 1) / 2), n - 1].map((k) => <text key={k} x={X(k)} y={140} textAnchor="middle">{ddmm(tuan[k].den)}</text>)}
      </svg>
      {i != null && <Hop x={X(i)} W={W}><b>{ddmm(tuan[i].tu)} – {ddmm(tuan[i].den)}</b><span>Đội sale: {nghin(tuan[i].dt_gio_doi)} nghìn</span><span>Nhân viên cửa hàng: {nghin(tuan[i].dt_gio_quay)} nghìn{uoc && tuan[i].tu < uoc ? ' (ước tính)' : ''}</span></Hop>}
    </div>);
}

// thanh ngang so các mức đồng / giờ
export function ThanhGio({ ds }) {
  const m = Math.max(1, ...ds.map((d) => Math.abs(d.v)));
  return <div className="ncns-tg">{ds.map((d) => (
    <div key={d.ten}><span>{d.ten}{d.phu ? <small>{d.phu}</small> : null}</span><i><u style={{ width: Math.max(1, (Math.max(0, d.v) / m) * 100) + '%', background: d.mau }} /></i><b>{d.v < 0 ? '−' : d.them ? '+' : ''}{nghin(Math.abs(d.v))}</b></div>))}</div>;
}

// một thanh chia phần, chú giải kèm số
export function ThanhChia({ ds, donVi = '' }) {
  const t = ds.reduce((s, d) => s + d.v, 0) || 1;
  return (
    <div className="ncns-chia">
      <div>{ds.map((d) => d.v > 0 && <i key={d.ten} style={{ flex: d.v, background: d.mau }} title={`${d.ten}: ${fmt(d.v)}${donVi}`} />)}</div>
      <ul>{ds.map((d) => d.v > 0 && <li key={d.ten}><i style={{ background: d.mau }} />{d.ten}<b>{d.chu ?? fmt((d.v / t) * 100) + '%'}</b></li>)}</ul>
    </div>);
}

const ph = (s) => { const [a, b] = String(s).split(':').map(Number); return a + b / 60; };
const TT = { duyet: ['#1E5F63', 'Đã duyệt'], cho: ['#F2A01E', 'Chờ duyệt'], chua: ['#E5484D', 'Chưa giải trình'], dang_lam: ['#3FB6A8', 'Đang làm'] };
export const tenTT = (k) => TT[k]?.[1] || '';
export const mauTT = (k) => TT[k]?.[0] || '#8C9BAB';
// bán theo giờ của cửa hàng (cột) đặt ngay trên ca của từng người (dòng), CÙNG trục giờ 7–23
export function CaTheoGio({ nhip, nguoi }) {
  const ref = useRef(null), W = useRong(ref, 700), hep = W < 480, L = hep ? 40 : 172, R = W - 6, X = (h) => L + ((Math.max(7, Math.min(23, h)) - 7) / 16) * (R - L);
  const dt = nhip?.dt || [], m = Math.max(1, ...dt), cao = 70 + nguoi.length * 34 + 22, ds = hep ? [8, 12, 16, 20] : [8, 10, 12, 14, 16, 18, 20, 22];
  return (
    <div className="ncns-ca" ref={ref}>
      <svg width={W} height={cao} role="img" aria-label="Bán theo giờ và ca làm từng người">
        {ds.map((h) => <g key={h}><line x1={X(h)} x2={X(h)} y1={6} y2={cao - 18} stroke="#EEF0F2" /><text x={X(h)} y={cao - 4} textAnchor="middle">{h} giờ</text></g>)}
        {dt.map((v, k) => <rect key={k} x={X(7 + k) + 1} y={58 - (v / m) * 48} width={Math.max(1, X(8 + k) - X(7 + k) - 2)} height={(v / m) * 48} rx="2" fill={VANG} fillOpacity=".75" />)}
        <line x1={L} x2={R} y1={58} y2={58} stroke="#C9CFD6" /><text x={hep ? 0 : L - 12} y={hep ? 10 : 50} textAnchor={hep ? 'start' : 'end'} className="tieu vien">Bán theo giờ (28 ngày)</text>
        {nguoi.map((p, i) => { const y = 70 + i * 34; return <g key={p.m}>
          {(p.ca || []).map((c, k) => { const a = c.vao ? ph(c.vao) : null, z = c.ra ? ph(c.ra) : null, dl = c.tt === 'dang_lam', x1 = a != null ? X(a) : X((z || 22) - n0(c.gio)), x2 = z != null ? X(z) : X((a || 8) + n0(c.gio)); return (
            <g key={k}><rect x={x1} y={y + 8} width={Math.max(3, x2 - x1)} height={14} rx="4" fill={c.tt === 'duyet' && c.doi ? DOI : mauTT(c.tt)} fillOpacity={c.tt === 'chua' ? 0.16 : 1} stroke={c.tt === 'chua' ? '#E5484D' : 'none'} strokeDasharray="4 3" />
              {x2 - x1 > 86 && <text x={x1 + 6} y={y + 19} className="trong" style={{ fill: c.tt === 'chua' ? '#B3363B' : c.tt === 'cho' || c.doi || dl ? '#14213A' : '#fff' }}>{c.vao || '?'} – {dl ? 'đang làm' : c.ra || '?'}</text>}</g>); })}</g>; })}
      </svg>
      <div className="ncns-ca-ten" style={{ top: 70, width: L - 8 }}>{nguoi.map((p) => <div key={p.m}>{p.anh}{!hep && <span><b>{p.ten}</b></span>}</div>)}</div>
    </div>);
}
// nhiều ngày: bán theo giờ × người có mặt trung bình của cửa hàng
export function NhipCh({ nhip }) {
  const ref = useRef(null), W = useRong(ref, 420), L = 26, R = W - 4, n = 16, o = (R - L) / n, m = Math.max(1, ...nhip.ng, ...nhip.can), mD = Math.max(1, ...nhip.dt);
  const Y = (v) => 118 - (v / Math.ceil(m)) * 100, Z = (v) => 118 - (v / mD) * 100;
  return (
    <div className="ncns-hinh" ref={ref}>
      <Giai ds={[['Bán theo giờ', VANG], ['Người có mặt', QUAY, 'net'], ['Số người nên có', '#8C9BAB', 'dut']]} />
      <svg width={W} height={138} role="img" aria-label="Bán theo giờ và người có mặt">
        {[0, Math.ceil(m)].map((v) => <g key={v}><line x1={L} x2={R} y1={Y(v)} y2={Y(v)} stroke={v ? '#EEF0F2' : '#C9CFD6'} /><text x={L - 5} y={Y(v) + 4} textAnchor="end">{v}</text></g>)}
        {nhip.dt.map((v, k) => <rect key={k} x={L + o * k + 1.5} y={Z(v)} width={Math.max(1, o - 3)} height={118 - Z(v)} rx="2" fill={VANG} fillOpacity=".6" />)}
        {[['can', '#8C9BAB', '4 3', 1.6], ['ng', QUAY, '', 2.2]].map(([k, c, d, w]) => <path key={k} d={nhip[k].map((v, j) => (j ? 'L' : 'M') + (L + o * j + o / 2) + ' ' + Y(v)).join('')} fill="none" stroke={c} strokeWidth={w} strokeDasharray={d} strokeLinejoin="round" />)}
        {[8, 11, 14, 17, 20].map((h) => <text key={h} x={L + o * (h - 7) + o / 2} y={134} textAnchor="middle">{h} giờ</text>)}
      </svg>
    </div>);
}
