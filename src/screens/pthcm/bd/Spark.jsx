// NEW - SQL 386: đường xu hướng nhỏ (14 ngày) cho khung chi tiết cửa hàng trên Bản đồ
import { useState } from 'react';
import { ddmm, thuCua, trieu, n0 } from '../chung.js';

export default function Spark({ nhan, gt, moc, cao = 86 }) {
  const W = 300, trai = 4, phai = W - 4, tren = 10, duoi = cao - 18;
  const so = gt.map((v) => (v == null ? null : n0(v)));
  const max = Math.max(1, n0(moc), ...so.filter((v) => v != null));
  const n = so.length;
  const X = (k) => (n <= 1 ? W / 2 : trai + (k * (phai - trai)) / (n - 1));
  const Y = (v) => duoi - (v / max) * (duoi - tren);
  const [i, setI] = useState(null);
  let d = '';
  so.forEach((v, k) => { if (v != null) d += (d && so[k - 1] != null ? 'L' : 'M') + X(k).toFixed(1) + ' ' + Y(v).toFixed(1); });
  const cuoi = so.reduce((a, v, k) => (v != null ? k : a), -1);
  const vung = cuoi > 0 ? `M${X(0)} ${duoi}` + so.slice(0, cuoi + 1).map((v, k) => `L${X(k).toFixed(1)} ${Y(n0(v)).toFixed(1)}`).join('') + `L${X(cuoi)} ${duoi}Z` : '';
  const re = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W;
    setI(Math.max(0, Math.min(n - 1, Math.round(((x - trai) / (phai - trai)) * (n - 1)))));
  };
  return (
    <div className="ptbd-spark">
      <svg viewBox={`0 0 ${W} ${cao}`} onMouseMove={re} onMouseLeave={() => setI(null)} role="img" aria-label="Doanh thu 14 ngày">
        {vung && <path d={vung} fill="rgba(63,182,168,.12)" />}
        {moc > 0 && <line x1={trai} x2={phai} y1={Y(moc)} y2={Y(moc)} stroke="#CBA45A" strokeDasharray="4 4" />}
        <path d={d} fill="none" stroke="#1E5F63" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {cuoi >= 0 && <circle cx={X(cuoi)} cy={Y(n0(so[cuoi]))} r="3.5" fill="#1E5F63" stroke="#fff" strokeWidth="1.5" />}
        {i != null && so[i] != null && <g><line x1={X(i)} x2={X(i)} y1={tren} y2={duoi} stroke="#C9CFD6" /><circle cx={X(i)} cy={Y(so[i])} r="3.5" fill="#3FB6A8" /></g>}
        <text x={trai} y={cao - 4} className="ptb-tk">{ddmm(nhan[0])}</text>
        <text x={phai} y={cao - 4} textAnchor="end" className="ptb-tk">{ddmm(nhan[n - 1])}</text>
      </svg>
      <div className="ptbd-spark-chu">
        {i != null
          ? <span>{thuCua(nhan[i])} {ddmm(nhan[i])}: <b>{so[i] == null ? 'chưa có số' : trieu(so[i], 2) + ' tr'}</b></span>
          : <span>Rê chuột để xem từng ngày{moc > 0 ? ' · nét đứt vàng: TB/ngày tháng 11' : ''}</span>}
      </div>
    </div>
  );
}
