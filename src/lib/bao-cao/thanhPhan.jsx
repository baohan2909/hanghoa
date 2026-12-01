// NEW - 3.173: THÀNH PHẦN BÁO CÁO DÙNG CHUNG — chuyển nguyên vẹn từ BanOnline.jsx (Bán Online) để Đội Sale › Báo cáo dùng lại
//   Lech (▲▼ so kỳ trước) · useSap (bảng bấm tiêu đề sắp xếp) · useHienDan (hiện dần 300 dòng) · Khung · Dong (dòng có thanh) · AnhSp (ảnh rê phóng to)
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { fmt, tyLe } from './hangSo.js';

export function Lech({ moi, cu, nguoc }) {
  const v = tyLe(Number(moi) || 0, Number(cu) || 0);
  if (v == null) return <span className="tts-lech moi" title="Kỳ trước chưa có số">mới</span>;
  if (Math.abs(v) < 0.5) return <span className="tts-lech bang" title="So với kỳ trước">= 0%</span>;
  const tot = nguoc ? v < 0 : v > 0;
  return <span className={'tts-lech ' + (tot ? 'tang' : 'giam')} title="So với kỳ trước">{v > 0 ? '▲' : '▼'} {Math.abs(v).toLocaleString('vi', { maximumFractionDigits: Math.abs(v) >= 100 ? 0 : 1 })}%</span>;
}

export function useSap(ds, mac) {
  const [sap, setSap] = useState(mac);
  const rows = useMemo(() => {
    const a = [...(ds || [])];
    a.sort((x, y) => { const u = x[sap.k] ?? '', v = y[sap.k] ?? ''; return (u < v ? -1 : u > v ? 1 : 0) * sap.d; });
    return a;
  }, [ds, sap]);
  const th = (k, ten, cls = '') => (
    <th className={'sap ' + cls} onClick={() => setSap((s) => ({ k, d: s.k === k ? -s.d : -1 }))}>{ten}{sap.k === k ? (sap.d < 0 ? ' ↓' : ' ↑') : ''}</th>
  );
  return [rows, th];
}
export function useHienDan(ds, buoc = 300) {
  const [n, setN] = useState(buoc);
  useEffect(() => { setN(buoc); }, [ds, buoc]);
  const hien = ds.length > n ? ds.slice(0, n) : ds;
  const chan = ds.length > n ? (
    <div className="odn-chan-bang tts-hien-them">
      <span>Đang hiện {fmt(n)}/{fmt(ds.length)} dòng — sắp xếp và tổng đã tính trên đủ {fmt(ds.length)} dòng</span>
      <button className="tts-link" onClick={() => setN((x) => x + buoc)}>Hiện thêm {fmt(Math.min(buoc, ds.length - n))}</button>
      <button className="tts-link" onClick={() => setN(ds.length)}>Hiện tất cả</button>
    </div>) : null;
  return [hien, chan];
}
export function Khung({ tieu, phu, children, cls = '', them }) {
  return (
    <div className={'tts-khung ' + cls}>
      <div className="tts-khung-dau"><b>{tieu}</b>{phu && <span>{phu}</span>}{them}</div>
      {children}
    </div>
  );
}
export function Dong({ ten, so, phu, ty, mau, onClick }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag className={'tts-dong' + (onClick ? ' bam' : '')} onClick={onClick}>
      <div className="tts-dong-tren"><span className="tts-dong-ten">{ten}</span><b>{so}</b></div>
      <div className="tts-dong-duoi"><div className="tts-dong-thanh"><i style={{ width: Math.min(100, Math.max(ty || 0, 0)) + '%', background: mau }} /></div>{phu && <small>{phu}</small>}</div>
    </Tag>
  );
}

// ô hình sản phẩm (hình nonson.vn trong danh mục) — rê chuột phóng to, bấm xem lớn
export function AnhSp({ url, ma, ten, co = 40 }) {
  const [loi, setLoi] = useState(false);
  const [phong, setPhong] = useState(null);
  const [xem, setXem] = useState(false);
  useEffect(() => {
    if (!xem) return undefined;
    const h = (e) => { if (e.key === 'Escape') setXem(false); };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  }, [xem]);
  const kt = { width: co, height: co };
  if (!url || loi) return <span className="tts-anh trong" style={kt} />;
  const viTri = (e) => setPhong({ x: e.clientX, y: e.clientY });
  return (<>
    <img className="tts-anh" style={kt} src={url} alt={ma} loading="lazy" decoding="async" onError={() => setLoi(true)}
      onMouseEnter={viTri} onMouseMove={viTri} onMouseLeave={() => setPhong(null)}
      onClick={(e) => { e.stopPropagation(); setPhong(null); setXem(true); }} />
    {phong && !xem && createPortal(<img className="sp-zoom" src={url} alt=""
      style={{ left: Math.min(phong.x + 18, window.innerWidth - 206), top: Math.max(8, Math.min(phong.y - 95, window.innerHeight - 206)) }} />, document.body)}
    {xem && createPortal(<div className="img-lightbox tts-anh-xem" onClick={(e) => { e.stopPropagation(); setXem(false); }}>
      <figure><img src={url} alt={ma} /><figcaption><b>{ma}</b>{ten ? <span>{ten}</span> : null}</figcaption></figure></div>, document.body)}
  </>);
}
