// NEW - 3.173: THÀNH PHẦN BÁO CÁO DÙNG CHUNG — chuyển nguyên vẹn từ BanOnline.jsx (Bán Online) để Đội Sale › Báo cáo dùng lại
//   Lech (▲▼ so kỳ trước) · useSap (bảng bấm tiêu đề sắp xếp) · useHienDan (hiện dần 300 dòng) · Khung · Dong (dòng có thanh) · AnhSp (ảnh rê phóng to)
import { useEffect, useId, useMemo, useRef, useState } from 'react';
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
// NEW - 3.195.2: BẢNG CÓ PHỄU LỌC Ở TIÊU ĐỀ CỘT — như useSap (bấm tiêu đề để xếp) + bấm phễu hiện ô gõ lọc dưới tiêu đề mọi cột.
//   Cột chữ: gõ là lọc "có chứa" (gõ không dấu cũng được); nhiều giá trị cách nhau dấu phẩy = lấy 1 trong các giá trị; có gợi ý giá trị sẵn.
//   Cột số: >5 · <2tr · >=300k · 1-3tr (khoảng) · gõ 1 số = bằng số đó (làm tròn như số đang hiện, vd 1,6tr). k = nghìn, tr = triệu, ty = tỷ.
//   Trả về [rows đã lọc + xếp, th(k, tên, lớp, { lay }), thanh (dòng "Đang lọc x/y · Bỏ lọc cột"), coLoc]. lay(r) = giá trị dùng để lọc cột đó (mặc định r[k]).
const boDau = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
const DON_VI = { k: 1e3, ng: 1e3, nghin: 1e3, tr: 1e6, trieu: 1e6, ty: 1e9 };
function docSo(t, dvMac) {
  const m = boDau(t).replace(/[\s%]+/g, '').match(/^(-?[\d.,]+)([a-z]*)$/);
  if (!m) return null;
  let s = m[1], tp = 0;
  if (s.includes(',')) { const [a, b = ''] = s.split(','); s = a.replace(/\./g, '') + '.' + b; tp = b.length; }
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  else if (s.includes('.')) tp = s.split('.')[1].length;
  const x = Number(s), dv = m[2] ? DON_VI[m[2]] : (dvMac || 1);
  if (!Number.isFinite(x) || !dv) return null;
  return { n: x * dv, buoc: dv * 10 ** -tp, dv: m[2] ? dv : null };
}
function khopSo(v, q) {
  const t = boDau(q).replace(/\s+/g, '');
  if (!t) return true;
  const x = Number(v);
  if (v == null || v === '' || !Number.isFinite(x)) return false;
  const bang = (a) => Math.abs(x - a.n) < a.buoc / 2 + 1e-9;
  let m = t.match(/^(>=|<=|>|<|=)(.+)$/);
  if (m) {
    const a = docSo(m[2]); if (!a) return true;
    return m[1] === '>' ? x > a.n : m[1] === '<' ? x < a.n : m[1] === '>=' ? x >= a.n : m[1] === '<=' ? x <= a.n : bang(a);
  }
  m = t.match(/^(-?[\d.,]+[a-z]*)-(-?[\d.,]+[a-z]*)$/);
  if (m) { const b = docSo(m[2]), a = docSo(m[1], b?.dv); if (a && b) return x >= Math.min(a.n, b.n) && x <= Math.max(a.n, b.n); }
  const a = docSo(t);
  return a ? bang(a) : true;
}
const khopChu = (v, q) => { const s = boDau(v); const ts = boDau(q).split(',').map((x) => x.trim()).filter(Boolean); return !ts.length || ts.some((x) => s.includes(x)); };

export function useSapLoc(ds, mac) {
  const [sap, setSap] = useState(mac);
  const [loc, setLoc] = useState({});
  const [mo, setMo] = useState(false);
  const lay = useRef({});
  const o = useRef({});
  const idG = useId().replace(/:/g, '');
  const g = (k) => lay.current[k] || ((r) => r[k]);
  const laSo = (k) => { const f = g(k); for (const r of ds || []) { const v = f(r); if (v != null && v !== '') return typeof v === 'number'; } return false; };
  const dk = Object.entries(loc).filter(([, q]) => q && q.trim());
  const coLoc = dk.length > 0;
  const rows = useMemo(() => {
    let a = [...(ds || [])];
    if (dk.length) {
      const ds2 = dk.map(([k, q]) => [g(k), q, laSo(k)]);
      a = a.filter((r) => ds2.every(([f, q, so]) => (so ? khopSo(f(r), q) : khopChu(f(r), q))));
    }
    a.sort((x, y) => { const u = x[sap.k] ?? '', v = y[sap.k] ?? ''; return (u < v ? -1 : u > v ? 1 : 0) * sap.d; });
    return a;
  }, [ds, sap, loc]);   // eslint-disable-line react-hooks/exhaustive-deps
  const th = (k, ten, cls = '', opt = {}) => {
    if (opt.lay) lay.current[k] = opt.lay;
    const q = loc[k] || '', so = laSo(k), co = !!q.trim();
    const goiY = !so && (mo || coLoc) ? [...new Set((ds || []).map((r) => g(k)(r)).filter((v) => v != null && v !== '').map(String))] : [];
    return (
      <th className={'sap loc-th ' + cls} onClick={() => setSap((s) => ({ k, d: s.k === k ? -s.d : -1 }))}>
        <span className="loc-dau">{ten}{sap.k === k ? (sap.d < 0 ? ' ↓' : ' ↑') : ''}
          <button type="button" className={'loc-pheu' + (co ? ' on' : '')} title="Lọc cột này" aria-label={'Lọc cột ' + ten}
            onClick={(e) => { e.stopPropagation(); setMo(true); setTimeout(() => o.current[k]?.focus(), 30); }}>
            <svg viewBox="0 0 24 24"><path d="M3 5h18l-7 8v6l-4-2v-4L3 5z" /></svg></button></span>
        {(mo || coLoc) && <input ref={(el) => { o.current[k] = el; }} className={'loc-o' + (so ? ' so' : '') + (co ? ' on' : '')} value={q}
          placeholder={so ? 'vd >5' : 'Lọc…'} list={goiY.length && goiY.length <= 60 ? idG + k : undefined} inputMode="text"
          onClick={(e) => e.stopPropagation()} onKeyDown={(e) => { if (e.key === 'Escape') setLoc((s) => ({ ...s, [k]: '' })); }}
          onChange={(e) => setLoc((s) => ({ ...s, [k]: e.target.value }))} />}
        {goiY.length > 0 && goiY.length <= 60 && <datalist id={idG + k}>{goiY.sort().map((v) => <option key={v} value={v} />)}</datalist>}
      </th>
    );
  };
  const thanh = mo || coLoc ? (
    <div className="loc-thanh">
      <span>{coLoc ? <>Đang lọc <b>{fmt(rows.length)}</b> / {fmt((ds || []).length)} dòng — tổng đã tính theo dòng đang lọc</> : 'Gõ vào ô dưới tiêu đề để lọc từng cột · cột số gõ >5, <2tr, 1-3tr'}</span>
      {coLoc && <button type="button" onClick={() => setLoc({})}>Bỏ lọc cột</button>}
      <button type="button" onClick={() => { setLoc({}); setMo(false); }}>Ẩn ô lọc</button>
    </div>) : null;
  return [rows, th, thanh, coLoc];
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
