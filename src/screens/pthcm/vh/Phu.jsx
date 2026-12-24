// NEW - Phân tích khu vực · thẻ VẬN HÀNH — thành phần nhỏ dùng chung: tiêu đề cột sắp xếp, ảnh nhỏ + phóng to, vòng điểm, đường 14 ngày
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { MUC, mucCua } from './chung.js';
import { fmt } from '../chung.js';

// tiêu đề cột bấm để sắp xếp (c = chiều mặc định khi bấm lần đầu: -1 giảm dần, 1 tăng dần)
export function Th({ k, sx, bam, c = -1, trai, className = '', title, phu, children }) {
  const on = sx.k === k;
  return (
    <th className={`${trai ? 'trai ' : ''}${on ? 'on ' : ''}${className}`} aria-sort={on ? (sx.c > 0 ? 'ascending' : 'descending') : 'none'} title={title}>
      <button type="button" className="ptvh-th" onClick={() => bam(k, c)}>
        <span>{children}<i>{on ? (sx.c > 0 ? '▲' : '▼') : '↕'}</i></span>
        {phu && <small className="ptvh-toi">{phu}</small>}
      </button>
    </th>
  );
}

// vòng điểm sức khỏe
export function VongDiem({ diem, co = 44 }) {
  const m = MUC[mucCua(diem)] || MUC.theo_doi;
  const r = co / 2 - 4, cv = 2 * Math.PI * r, p = Math.max(0, Math.min(100, Number(diem) || 0)) / 100;
  return (
    <svg className="ptvh-vong" width={co} height={co} viewBox={`0 0 ${co} ${co}`} role="img" aria-label={`Điểm ${fmt(diem, 1)}`}>
      <circle cx={co / 2} cy={co / 2} r={r} fill="none" stroke="#EEF0F2" strokeWidth="4" />
      <circle cx={co / 2} cy={co / 2} r={r} fill="none" stroke={m.mau} strokeWidth="4" strokeLinecap="round"
        strokeDasharray={`${cv * p} ${cv}`} transform={`rotate(-90 ${co / 2} ${co / 2})`} />
      <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" style={{ font: `700 ${co > 50 ? 17 : 12.5}px var(--font-mono)`, fill: m.chu }}>{diem == null ? '—' : Math.round(diem)}</text>
    </svg>
  );
}

// đường điểm 14 ngày (nhỏ)
export function Duong14({ ds, rong = 84, cao = 24 }) {
  const a = (ds || []).map((v) => (v == null ? null : Number(v)));
  const co = a.filter((v) => v != null);
  if (co.length < 2) return <span className="ptvh-mo">—</span>;
  const lo = Math.min(...co, 40), hi = Math.max(...co, 90);
  const X = (i) => 2 + (i * (rong - 4)) / Math.max(1, a.length - 1);
  const Y = (v) => cao - 3 - ((v - lo) / (hi - lo || 1)) * (cao - 6);
  let d = ''; a.forEach((v, i) => { if (v != null) d += (d && a[i - 1] != null ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1); });
  const cuoi = a.length - 1;
  return (
    <svg width={rong} height={cao} viewBox={`0 0 ${rong} ${cao}`} aria-hidden="true">
      <line x1="2" x2={rong - 2} y1={Y(65)} y2={Y(65)} stroke="#EEF0F2" strokeDasharray="2 3" />
      <path d={d} fill="none" stroke="#1E5F63" strokeWidth="1.6" strokeLinejoin="round" />
      {a[cuoi] != null && <circle cx={X(cuoi)} cy={Y(a[cuoi])} r="2.6" fill={MUC[mucCua(a[cuoi])].mau} />}
    </svg>
  );
}

// ảnh nhỏ bấm phóng to (lật trái / phải, Esc để đóng)
export function AnhNho({ ds, toi = 4, co = 52 }) {
  const [mo, setMo] = useState(null);
  const a = (ds || []).filter(Boolean);
  if (!a.length) return null;
  return (
    <div className="ptvh-anh">
      {a.slice(0, toi).map((u, i) => (
        <button key={u + i} type="button" onClick={(e) => { e.stopPropagation(); setMo(i); }} style={{ width: co, height: co }} title="Bấm để phóng to">
          <img src={u} alt={`Ảnh ${i + 1}`} loading="lazy" />
          {i === toi - 1 && a.length > toi && <b>+{a.length - toi}</b>}
        </button>))}
      {mo != null && <PhongTo ds={a} i={mo} dong={() => setMo(null)} />}
    </div>
  );
}

function PhongTo({ ds, i: i0, dong }) {
  const [i, setI] = useState(i0);
  useEffect(() => {
    const h = (e) => {
      if (e.key === 'Escape') dong();
      if (e.key === 'ArrowRight') setI((x) => (x + 1) % ds.length);
      if (e.key === 'ArrowLeft') setI((x) => (x - 1 + ds.length) % ds.length);
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [ds.length, dong]);
  return createPortal(
    <div className="ptvh-pt" role="dialog" aria-label="Xem ảnh" onClick={dong}>
      <img src={ds[i]} alt={`Ảnh ${i + 1}`} onClick={(e) => e.stopPropagation()} />
      <div className="ptvh-pt-thanh" onClick={(e) => e.stopPropagation()}>
        {ds.length > 1 && <button type="button" onClick={() => setI((i - 1 + ds.length) % ds.length)}>Ảnh trước</button>}
        <span>{i + 1} / {ds.length}</span>
        {ds.length > 1 && <button type="button" onClick={() => setI((i + 1) % ds.length)}>Ảnh sau</button>}
        <a href={ds[i]} target="_blank" rel="noreferrer">Mở ảnh gốc</a>
        <button type="button" className="dong" onClick={dong}>Đóng</button>
      </div>
    </div>, document.body);
}

// chip mức điểm
export function ChipMuc({ diem, nho }) {
  const k = mucCua(diem); if (!k) return <span className="ptvh-mo">—</span>;
  const m = MUC[k];
  return <span className={`ptvh-muc${nho ? ' nho' : ''}`} style={{ background: m.nen, color: m.chu }}><i style={{ background: m.mau }} />{m.ten}</span>;
}
