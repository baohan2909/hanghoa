// NEW - 3.242.x: PHẦN ONLINE — mảnh giao diện dùng chung (khối, nút chọn, tiêu đề cột sắp xếp, mũi tên mở dòng, hình sản phẩm, chip %)
import { useState } from 'react';
import { ptChu, lopPt } from './chung.js';

export function Khoi({ ten, phu, phai, children, lop = '', id }) {
  return (
    <section className={'bconl-khoi ' + lop} id={id}>
      {(ten || phai) && (
        <header className="bconl-khoi-dau">
          <div className="bconl-khoi-ten"><h2>{ten}</h2>{phu && <p>{phu}</p>}</div>
          {phai && <div className="bconl-khoi-phai">{phai}</div>}
        </header>)}
      {children}
    </section>);
}

export function Seg({ ds, v, doi, nhan, nho }) {
  return (
    <div className={'bconl-seg' + (nho ? ' nho' : '')} role="group" aria-label={nhan}>
      {ds.map(([k, t]) => <button key={k} type="button" className={v === k ? 'on' : ''} aria-pressed={v === k} onClick={() => doi(k)}>{t}</button>)}
    </div>);
}

export const Chip = ({ v, sau, nguong }) => <span className={'bconl-chip ' + lopPt(v, nguong)}>{ptChu(v)}{sau ? ' ' + sau : ''}</span>;
export const Pt = ({ v }) => <span className={'bconl-pt ' + lopPt(v)}>{ptChu(v)}</span>;

// sắp xếp: { k, tang } · bấm lại cùng cột → đảo chiều; cột chữ mặc định tăng, cột số mặc định giảm
export function useSx(dau = { k: 'dt', tang: false }) {
  const [sx, setSx] = useState(dau);
  const doi = (k, chu) => setSx((s) => (s.k === k ? { k, tang: !s.tang } : { k, tang: !!chu }));
  return [sx, doi];
}
export function sapXep(ds, sx, lay) {
  const a = [...ds];
  a.sort((x, y) => {
    const u = lay(x, sx.k), v = lay(y, sx.k);
    if (typeof u === 'string' || typeof v === 'string') return (sx.tang ? 1 : -1) * String(u ?? '').localeCompare(String(v ?? ''), 'vi');
    const p = u == null || !isFinite(u) ? -Infinity : u, q = v == null || !isFinite(v) ? -Infinity : v;
    return sx.tang ? p - q : q - p;
  });
  return a;
}

export function ThSx({ k, sx, doi, chu, canh = 'giua', children, phu, lop = '' }) {
  const on = sx.k === k;
  return (
    <th className={`${canh} ${lop}`} aria-sort={on ? (sx.tang ? 'ascending' : 'descending') : 'none'}>
      <button type="button" onClick={() => doi(k, chu)} className={on ? 'on' : ''}>
        <span className="bconl-th-chu"><b>{children}</b>{phu && <small>{phu}</small>}</span>
        <svg viewBox="0 0 10 14" width="8" height="12" aria-hidden="true" className="bconl-th-mui">
          <path d="M5 1 1.5 5h7z" opacity={on && sx.tang ? 1 : 0.28} /><path d="M5 13 1.5 9h7z" opacity={on && !sx.tang ? 1 : 0.28} />
        </svg>
      </button>
    </th>);
}

export function Chev({ mo }) {
  return (
    <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" className={'bconl-chev' + (mo ? ' mo' : '')}>
      <path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>);
}

export function Hinh({ url, ma, co = 40 }) {
  const [loi, setLoi] = useState(false);
  return (
    <span className="bconl-hinh" style={{ width: co, height: co }}>
      {url && !loi ? <img src={url} alt={ma} loading="lazy" decoding="async" onError={() => setLoi(true)} /> : <em>{String(ma || '').split('-')[0]}</em>}
    </span>);
}

// thanh tỷ trọng nhiều lát: ds [{ k, v, mau, ten }]
export function ThanhTy({ ds, cao = 8 }) {
  const tong = ds.reduce((s, x) => s + Math.max(0, x.v || 0), 0);
  if (!(tong > 0)) return <span className="bconl-thanh trong" style={{ height: cao }} />;
  return (
    <span className="bconl-thanh" style={{ height: cao }} title={ds.map((x) => `${x.ten}: ${((Math.max(0, x.v || 0) / tong) * 100).toFixed(1).replace('.', ',')}%`).join(' · ')}>
      {ds.map((x) => x.v > 0 && <i key={x.k} style={{ width: (x.v / tong) * 100 + '%', background: x.mau }} />)}
    </span>);
}

export const ChamMau = ({ mau }) => <i className="bconl-cham" style={{ background: mau }} />;
