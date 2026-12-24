// NEW - 3.243.0: BỘ THÀNH PHẦN GIAO DIỆN chung cho các trang mới của Phân tích khu vực (Điều hành · Cửa hàng · Nhân sự · Hàng hóa · Báo cáo AI)
// Nguyên tắc: mỗi khối mở đầu bằng MỘT CÂU KẾT LUẬN (prop y), sau đó mới tới biểu đồ / bảng. Ít chữ, số to, một khối trả lời một câu hỏi.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { fmt, n0, tyLe, useHep, useNho } from '../chung.js';
import './nc.css';

export const XEP = {
  tot: { ten: 'Phát triển tốt', ngan: 'Tốt', mau: '#1B7A4B', nen: '#E7F6EE' },
  thuong: { ten: 'Hoạt động bình thường', ngan: 'Bình thường', mau: '#5B6573', nen: '#F1F0EC' },
  bao_dong: { ten: 'Báo động — cần theo dõi', ngan: 'Báo động', mau: '#C23A3F', nen: '#FDECEC' },
};
const HINH_XEP = { tot: 'M8 3l5 9H3z', thuong: 'M8 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8z', bao_dong: 'M8 13L3 4h10z' };
export function XepChip({ xep, gon }) {
  const x = XEP[xep]; if (!x) return null;
  return <span className={'nc-xep ' + xep} style={{ background: x.nen, color: x.mau }}><svg viewBox="0 0 16 16" aria-hidden="true"><path d={HINH_XEP[xep]} fill="currentColor" /></svg>{gon ? x.ngan : x.ten}</span>;
}

// chữ của mức chênh lệch: từ 4 lần trở lên nói "gấp mấy lần", không viết +1.365%
export const chuLech = (v, le) => (v >= 300 ? `gấp ${fmt(1 + v / 100, v < 900 ? 1 : 0)} lần` : (v > 0 ? '+' : v < 0 ? '−' : '') + fmt(Math.abs(v), le ?? (Math.abs(v) < 10 ? 1 : 0)) + '%');
// % chênh lệch: nguoc = tăng là xấu (vd giờ công thừa). Không có mốc -> '—'
export function Lech({ a, b, nguoc, ten, le }) {
  const v = tyLe(a, b);
  if (v == null || !isFinite(v)) return <span className="nc-lech xam">—{ten ? <em>{ten}</em> : null}</span>;
  const nho = Math.abs(v) < 0.5, tot = nguoc ? v < 0 : v > 0;
  return (
    <span className={'nc-lech ' + (nho ? 'xam' : tot ? 'tang' : 'giam')}>
      {nho ? '±0%' : chuLech(v, le)}{ten ? <em>{ten}</em> : null}
    </span>);
}

export function TroGiup({ chu }) {
  const [mo, setMo] = useState(false), [day, setDay] = useState(0);
  const ref = useRef(null), hop = useRef(null);
  useEffect(() => {
    if (!mo) return undefined;
    const d = (e) => { if (!ref.current?.contains(e.target)) setMo(false); }, k = (e) => { if (e.key === 'Escape') { e.stopPropagation(); setMo(false); } };
    document.addEventListener('pointerdown', d); document.addEventListener('keydown', k, true);
    return () => { document.removeEventListener('pointerdown', d); document.removeEventListener('keydown', k, true); };
  }, [mo]);
  // hộp chữ luôn nằm trong màn hình
  useLayoutEffect(() => { if (!mo) { setDay(0); return; } const r = hop.current.getBoundingClientRect(), W = document.documentElement.clientWidth; setDay(r.right > W - 10 ? W - 10 - r.right : r.left < 10 ? 10 - r.left : 0); }, [mo]);
  return (
    <span className="nc-tg" ref={ref}>
      <button type="button" aria-label="Cách tính" aria-expanded={mo} onClick={(e) => { e.stopPropagation(); setMo((x) => !x); }}>?</button>
      {mo && <span className="nc-tg-hop" ref={hop} style={{ marginLeft: day }} role="note">{chu}</span>}
    </span>);
}

// Khối nội dung: ten = câu hỏi / tên khối · y = câu kết luận (1 câu) · phai = nút / chú giải bên phải · giup = cách tính
// gap = mã riêng của khối phụ: trên điện thoại chỉ hiện tên + câu kết luận, chạm mới mở hình và bảng (nhớ lựa chọn khi đổi trang)
export function Khung({ ten, y, phai, giup, lop = '', children, dang, gap, id }) {
  const hep = useHep(), [mo, setMo] = useNho('khung|' + (gap || ''), false), thu = !!gap && hep && !mo;
  return (
    <section id={id} className={'nc-khung ' + lop + (dang ? ' dang' : '') + (thu ? ' thu' : '')}>
      {(ten || phai) && (
        <header>
          <div><h2>{ten}{giup ? <TroGiup chu={giup} /> : null}</h2>{y ? <p>{y}</p> : null}</div>
          {phai && !thu ? <div className="nc-khung-phai">{phai}</div> : null}
        </header>)}
      {!thu && children}
      {gap && hep && <button type="button" className="nc-gap" aria-expanded={!thu} onClick={() => setMo((x) => !x)}>{thu ? 'Xem chi tiết' : 'Thu gọn'}<svg className={'nc-mui' + (thu ? '' : ' len')} viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 6l4.5 4.5L12.5 6" /></svg></button>}
    </section>);
}

// Mục lục dán dưới thanh trang (màn rộng) cho trang dài: ds = [[id, tên]]. Điện thoại không cần vì khối phụ đã gấp lại
const giamDong = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
export const cuonToi = (id) => document.getElementById(id)?.scrollIntoView({ behavior: giamDong() ? 'auto' : 'smooth', block: 'start' });
export function MucLuc({ ds }) {
  const hep = useHep(), [o, setO] = useState(ds[0]?.[0]), khoa = ds.map((x) => x[0]).join('|');
  useEffect(() => {
    if (hep) return undefined;
    let cho = 0;
    const tinh = () => { cho = 0; let m = ds[0]?.[0]; ds.forEach(([id]) => { const e = document.getElementById(id); if (e && e.getBoundingClientRect().top < 190) m = id; }); if (window.innerHeight + window.scrollY > document.documentElement.scrollHeight - 6) m = ds[ds.length - 1]?.[0]; setO(m); };
    const f = () => { if (!cho) cho = requestAnimationFrame(tinh); };
    window.addEventListener('scroll', f, { passive: true }); tinh();
    return () => { window.removeEventListener('scroll', f); if (cho) cancelAnimationFrame(cho); };
  }, [khoa, hep]);   // eslint-disable-line react-hooks/exhaustive-deps
  if (hep || ds.length < 3) return null;
  return <nav className="nc-mucluc" data-cuon aria-label="Các phần trong trang">{ds.map(([id, t]) => <button key={id} type="button" className={o === id ? 'on' : ''} aria-current={o === id ? 'true' : undefined} onClick={() => cuonToi(id)}>{t}</button>)}</nav>;
}

// Đường nhỏ: ds = [số|null] · nen = mức thường lệ (số) · to = tô điểm cuối
export function Spark({ ds = [], nen, rong = 96, cao = 26, mau = '#1E5F63' }) {
  const s = ds.filter((v) => v != null); if (s.length < 2) return <svg className="nc-spark" width={rong} height={cao} aria-hidden="true" />;
  const tat = nen != null ? [...s, nen] : s, mi = Math.min(...tat), ma = Math.max(...tat), d = ma - mi || 1;
  const X = (i) => 2 + (i * (rong - 6)) / (ds.length - 1), Y = (v) => cao - 3 - ((v - mi) / d) * (cao - 6);
  let p = ''; ds.forEach((v, i) => { if (v != null) p += (p && ds[i - 1] != null ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1); });
  const iC = ds.length - 1 - [...ds].reverse().findIndex((v) => v != null);
  return (
    <svg className="nc-spark" width={rong} height={cao} viewBox={`0 0 ${rong} ${cao}`} aria-hidden="true">
      {nen != null && <line x1="2" x2={rong - 4} y1={Y(nen)} y2={Y(nen)} stroke="#CBA45A" strokeWidth="1" strokeDasharray="3 3" />}
      <path d={p} fill="none" stroke={mau} strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={X(iC)} cy={Y(ds[iC])} r="2.4" fill={mau} />
    </svg>);
}

// Số lớn: ten, so (chuỗi đã định dạng), donVi, lech = [{a,b,ten,nguoc}], phu, spark
export function SoLon({ ten, so, donVi, lech = [], phu, spark, giup, chinh }) {
  return (
    <div className={'nc-so' + (chinh ? ' chinh' : '')}>
      <span className="nc-so-ten">{ten}{giup ? <TroGiup chu={giup} /> : null}</span>
      <b>{so}{donVi ? <i>{donVi}</i> : null}</b>
      {lech.length > 0 && <span className="nc-so-lech">{lech.map((l, i) => <Lech key={i} {...l} />)}</span>}
      {phu ? <small>{phu}</small> : null}
      {spark ? <span className="nc-so-sp">{spark}</span> : null}
    </div>);
}

// Thanh lệch hai phía: dương sang PHẢI (xanh), âm sang TRÁI (đỏ) — v là %, max là % lớn nhất của danh sách.
// Mốc 0 nằm ở 58% bề ngang: chữ của số dương đứng bên trái mốc và có thể dài ("gấp 9,6 lần"), đặt giữa ô thì đè sang cột trước.
export function DaiLech({ v, max = 100, nguoc, chu }) {
  if (v == null || !isFinite(v)) return <span className="nc-dl"><em className="k">—</em></span>;
  const w = Math.min(42, (Math.abs(v) / Math.max(1, max)) * 42), tot = nguoc ? v < 0 : v > 0;
  return (
    <span className="nc-dl" title={chu}>
      <i className="nc-dl-tam" />
      <i className={'nc-dl-th ' + (Math.abs(v) < 0.5 ? 'xam' : tot ? 'tang' : 'giam')} style={v >= 0 ? { left: '58%', width: w + '%' } : { right: '42%', width: w + '%' }} />
      <em className={v >= 0 ? 'p' : 't'}>{chuLech(v)}</em>
    </span>);
}

// Ảnh nhân sự hình tròn; rê chuột (hoặc chạm) phóng lớn kèm tên, chức vụ, giờ công. nv = { ma_nv, ten, anh, chuc_vu, gio, gio_cho }
const MAU_CHU = ['#1E5F63', '#2F6FB3', '#8A6A1F', '#7A4B2A', '#3C6E47', '#A23B5B'];
export const chuTat = (ten) => String(ten || '?').trim().split(/\s+/).slice(-2).map((x) => x[0]).join('').toUpperCase();
const CV = { TC: 'Trưởng ca', NV: 'Nhân viên', CTV: 'Cộng tác viên', CHT: 'Cửa hàng trưởng', CTC: 'Trưởng ca (cộng tác viên)', 'CĐ': 'Cơ động', TS: 'Tập sự', 'CTV-CU': 'Cộng tác viên cũ' };
export const chucVu = (c) => CV[c] || c || '';
export function AnhNv({ nv, co = 32, phu }) {
  const [o, setO] = useState(null);       // toạ độ hộp phóng lớn
  const [hong, setHong] = useState(false);
  const ref = useRef(null);
  const coAnh = nv?.anh && !hong;
  const mau = MAU_CHU[[...String(nv?.ma_nv || nv?.ten || '')].reduce((s, c) => s + c.charCodeAt(0), 0) % MAU_CHU.length];
  const mo = () => {
    const r = ref.current?.getBoundingClientRect(); if (!r) return;
    const R = 200, C = 268;
    setO({ x: Math.max(8, Math.min(window.innerWidth - R - 8, r.left + r.width / 2 - R / 2)), y: r.top > C + 12 ? r.top - C - 8 : Math.min(window.innerHeight - C - 8, r.bottom + 8) });
  };
  // chuột: rê vào thì mở, rời ra thì đóng. Chạm: bấm mở, bấm lại đóng (trình duyệt điện thoại giả lập rê chuột và tiêu điểm trước khi bấm, nên phải phân biệt). Bàn phím: theo :focus-visible
  const kieu = useRef('');
  useEffect(() => {
    if (!o) return undefined;
    const d = () => setO(null), ngoai = (e) => { if (!ref.current?.contains(e.target)) d(); }, k = (e) => { if (e.key === 'Escape') { e.stopPropagation(); d(); } };
    window.addEventListener('scroll', d, true); document.addEventListener('pointerdown', ngoai); document.addEventListener('keydown', k, true);
    return () => { window.removeEventListener('scroll', d, true); document.removeEventListener('pointerdown', ngoai); document.removeEventListener('keydown', k, true); };
  }, [o]);
  return (
    <>
      <button type="button" ref={ref} className="nc-anh" style={{ width: co, height: co, background: coAnh ? '#E6E9EC' : mau, fontSize: Math.max(9, co * 0.36) }}
        aria-label={nv?.ten} aria-expanded={!!o} onPointerEnter={(e) => { if (e.pointerType === 'mouse') mo(); }} onPointerLeave={(e) => { if (e.pointerType === 'mouse') setO(null); }}
        onFocus={(e) => { if (e.target.matches(':focus-visible')) mo(); }} onBlur={() => setO(null)} onPointerDown={(e) => { kieu.current = e.pointerType; }}
        onClick={(e) => { e.stopPropagation(); const chuot = kieu.current === 'mouse'; kieu.current = ''; if (o && !chuot) setO(null); else mo(); }}>
        {coAnh ? <img src={nv.anh} alt="" loading="lazy" onError={() => setHong(true)} /> : chuTat(nv?.ten)}
        {n0(nv?.gio_cho) > 0 && <i className="nc-anh-cho" title="Có giờ công chờ duyệt" />}
      </button>
      {o && createPortal(
        <div className="nc-anh-lon" style={{ left: o.x, top: o.y }} role="tooltip">
          <div className="nc-anh-khung" style={{ background: coAnh ? '#E6E9EC' : mau }}>{coAnh ? <img src={nv.anh} alt={nv.ten} /> : <span>{chuTat(nv?.ten)}</span>}</div>
          <b>{nv?.ten}</b>
          <span>{[chucVu(nv?.chuc_vu), nv?.ma_nv].filter(Boolean).join(' · ')}</span>
          {nv?.gio != null && <span>{fmt(nv.gio, 1)} giờ công{n0(nv.gio_cho) > 0 ? ` (${fmt(nv.gio_cho, 1)} giờ chờ duyệt)` : ''}</span>}
          {phu ? <span>{phu}</span> : null}
        </div>, document.body)}
    </>);
}
export function ChumAnh({ ds = [], toi = 4, co = 28 }) {
  if (!ds.length) return <span className="nc-chum-khong">—</span>;
  return (
    <span className="nc-chum">
      {ds.slice(0, toi).map((nv) => <AnhNv key={nv.ma_nv} nv={nv} co={co} />)}
      {ds.length > toi && <span className="nc-chum-them" style={{ height: co, minWidth: co }}>+{ds.length - toi}</span>}
    </span>);
}

// CƠ CẤU BỐN NHÓM HÀNG — một hình, một bộ màu cho mọi trang: mỗi hàng là một kỳ, bề ngang đúng bằng doanh thu, chia theo bốn nhóm
//   hang = [{ ten, gt: { bh_c, bh_s, nv_c, nv_s } (đồng) }]
export const O4 = [['bh_c', 'Mũ bảo hiểm hàng chính', '#1E5F63'], ['bh_s', 'Mũ bảo hiểm hàng sale', '#3FB6A8'], ['nv_c', 'Nón vải hàng chính', '#B07D2B'], ['nv_s', 'Nón vải hàng sale', '#CBA45A']];
export function CoCau4({ hang, giai = true }) {
  const T = (h) => O4.reduce((s, [k]) => s + Math.max(0, n0(h.gt[k])), 0), max = Math.max(1, ...hang.map(T));
  return (
    <div className="nc-cc">
      {hang.map((h) => { const t = T(h); return (
        <div key={h.ten} className="nc-cc-h"><span>{h.ten}</span>
          <div><div style={{ width: (100 * t) / max + '%' }}>{O4.map(([k, ten, mau]) => { const v = Math.max(0, n0(h.gt[k])), p = t > 0 ? (100 * v) / t : 0; return p > 0.3 ? <i key={k} style={{ flexGrow: v, background: mau, color: { bh_c: '#fff', bh_s: '#0B2E30' }[k] || '#241803' }} title={`${ten}: ${fmt(v / 1e6, 1)} triệu (${fmt(p, 1)}%)`}>{(p * t) / max > 9 ? fmt(p) + '%' : ''}</i> : null; })}</div></div>
          <b>{fmt(t / 1e6, 1)} tr</b></div>); })}
      {giai && <div className="nc-cc-g">{O4.filter(([k]) => hang.some((h) => n0(h.gt[k]) > 0)).map(([k, ten, mau]) => <span key={k}><i style={{ background: mau }} />{ten}</span>)}</div>}
    </div>);
}

// Nhóm nút chọn nhỏ
export function Nhom({ ds, v, chon, nhan }) {
  return <div className="nc-nhom" data-cuon role="group" aria-label={nhan}>{ds.map(([k, t]) => <button key={k} type="button" className={v === k ? 'on' : ''} aria-pressed={v === k} onClick={() => chon(k)}>{t}</button>)}</div>;
}
// lần tải đầu của mọi trang: giữ sẵn khung trắng đúng chỗ để nội dung không nhảy khi số về
export const KhungCho = ({ ten = 'Đang tải số liệu', so = 3 }) => (
  <div className="nc-trang" role="status" aria-label={ten}>{Array.from({ length: so }, (_, i) => <section key={i} className="nc-khung nc-cho"><i style={{ width: [38, 30, 46][i % 3] + '%' }} /><i style={{ width: [72, 58, 64][i % 3] + '%' }} /><i className="hinh" style={{ height: i ? 180 : 130 }} /></section>)}</div>);
export const Dang = ({ chu = 'Đang tải…' }) => <div className="nc-dang">{chu}</div>;
export const Loi = ({ chu, thuLai }) => <div className="nc-loi">{chu}{thuLai ? <button type="button" onClick={thuLai}>Thử lại</button> : null}</div>;
