// NEW - 3.254.0: nút "Sắp xếp" — chọn cột ưu tiên 1 và ưu tiên 2 cùng lúc. Bấm tiêu đề cột (DauHai) vẫn sắp nhanh.
// Props: sx [{k,tang},{k,tang}|null], dat(sx), cot (các cột đang hiện), nhieuKv
import { useEffect, useRef, useState } from 'react';
import { Sel } from '../../../lib/ui.jsx';
import { SX_THEM, laNhom, chuChieu, chieuDau } from './sapHai.js';

export function useSapXep(khoa, macDinh) {   // nhớ cách sắp xếp của từng bảng trên máy này
  const [sx, setSx] = useState(() => { try { const a = JSON.parse(localStorage.getItem(khoa) || 'null'); return Array.isArray(a) && a[0]?.k ? a : macDinh; } catch { return macDinh; } });
  const dat = (a) => { setSx(a); try { localStorage.setItem(khoa, JSON.stringify(a)); } catch { /* bỏ qua */ } };
  return [sx, dat];
}
// bấm tiêu đề: đang chia theo khu vực / loại cửa hàng thì sắp trong từng nhóm, còn lại sắp cả bảng; bấm lại thì đổi chiều
export function bamCot(sx, k) {
  const [a, b] = sx, doi = (c) => ({ k, tang: c?.k === k ? !c.tang : chieuDau(k) });
  return laNhom(a?.k) ? [a, doi(b)] : [doi(a), a?.k === k ? b : null];
}
export function DauHai({ k, sx, dat, children, cls = '' }) {
  const i = sx.findIndex((x) => x?.k === k), on = i >= 0;
  return (
    <th className={(cls + (on ? ' on' : '')).trim()} aria-sort={on ? (sx[i].tang ? 'ascending' : 'descending') : 'none'}>
      <button type="button" onClick={() => dat(bamCot(sx, k))}>{children}<i>{on ? (sx[i].tang ? '▲' : '▼') : '↕'}</i></button>
    </th>);
}

export default function SapXep({ sx, dat, cot, nhieuKv }) {
  const [mo, setMo] = useState(false), o = useRef(null);
  useEffect(() => {
    if (!mo) return undefined;
    const ngoai = (e) => { if (!o.current?.contains(e.target) && !e.target.closest?.('.sel-pop-fixed')) setMo(false); }, phim = (e) => { if (e.key === 'Escape') { e.stopPropagation(); setMo(false); } };
    document.addEventListener('mousedown', ngoai); document.addEventListener('touchstart', ngoai, { passive: true }); window.addEventListener('keydown', phim, true);
    return () => { document.removeEventListener('mousedown', ngoai); document.removeEventListener('touchstart', ngoai); window.removeEventListener('keydown', phim, true); };
  }, [mo]);
  const ds = [...(nhieuKv ? [['kv', SX_THEM.kv]] : []), ['mo', SX_THEM.mo], ['ten', SX_THEM.ten], ...cot.map((c) => [c.k, c.ten])], ten = (k) => ds.find(([x]) => x === k)?.[1] || '';
  const dt = cot.find((c) => c.k === 'dtn')?.k || cot[0]?.k, doi = (i, v) => { const a = [sx[0], sx[1] || null]; a[i] = v; if (a[0] && a[1]?.k === a[0].k) a[i ? 0 : 1] = null; dat(a[0] ? a : [a[1], null]); };
  const nhanh = [...(nhieuKv ? [[SX_THEM.kv + ', rồi doanh thu', [{ k: 'kv', tang: true }, { k: dt, tang: false }]]] : []), [SX_THEM.mo + ', rồi doanh thu', [{ k: 'mo', tang: false }, { k: dt, tang: false }]], ['Doanh thu cả bảng', [{ k: dt, tang: false }, null]]];
  const dong = (i, nhan) => { const c = sx[i] || null; return (
    <div className="sxep-dong"><span>{nhan}</span>
      <Sel value={c?.k || ''} onChange={(k) => doi(i, k ? { k, tang: chieuDau(k) } : null)} timKiem={false} options={[...(i ? [{ value: '', label: 'Không dùng' }] : []), ...ds.map(([k, t]) => ({ value: k, label: t }))]} />
      {c ? <button type="button" className="sxep-chieu" onClick={() => doi(i, { ...c, tang: !c.tang })} aria-label="Đổi chiều sắp xếp">{c.tang ? '▲' : '▼'} {((t) => t.charAt(0).toUpperCase() + t.slice(1))(chuChieu(c.k, c.tang))}</button> : <i />}
    </div>); };
  return (
    <div className={'cotc sxep' + (mo ? ' mo' : '')} ref={o}>
      <button type="button" className="sc5-nut cotc-nut" aria-expanded={mo} aria-haspopup="dialog" onClick={() => setMo((x) => !x)}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 5v14M7 19l-3-3M7 19l3-3M17 19V5M17 5l-3 3M17 5l3 3" /></svg>
        Sắp xếp <em>{[sx[0], sx[1]].filter(Boolean).map((x) => ten(x.k)).filter(Boolean).join(', ')}</em>
      </button>
      {mo && <><div className="cotc-nen" onClick={() => setMo(false)} /><div className="cotc-khung sxep-khung" role="dialog" aria-label="Sắp xếp bảng">
        <header><div><h3>Sắp xếp bảng</h3><p>Sắp theo ưu tiên 1 trước, bằng nhau thì theo ưu tiên 2.</p></div><button type="button" className="cotc-xong" onClick={() => setMo(false)}>Xong</button></header>
        <div className="cotc-than">
          {dong(0, 'Ưu tiên 1')}{dong(1, 'Ưu tiên 2')}
          <div><div className="cotc-ten"><span>Chọn nhanh</span></div><div className="cotc-chip">{nhanh.map(([t, v]) => { const on = JSON.stringify(v) === JSON.stringify([sx[0], sx[1] || null]); return <button key={t} type="button" className={on ? 'on' : ''} aria-pressed={on} onClick={() => dat(v)}>{t}</button>; })}</div></div>
        </div>
      </div></>}
    </div>);
}
