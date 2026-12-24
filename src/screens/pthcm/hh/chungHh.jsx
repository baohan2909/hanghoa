// NEW - Phân tích khu vực · Hàng hóa và thị hiếu — hàm và thành phần dùng riêng cho thẻ (tiền tố CSS pthh-)
import { useEffect, useState } from 'react';
import { fmt, n0, tyLe, ptLech } from '../chung.js';

// màn hẹp (iPad dọc, điện thoại): ẩn bớt cột phụ — bỏ cả thẻ <col> tương ứng để bảng chia lại độ rộng
export function useHep(px = 900) {
  const q = `(max-width: ${px}px)`;
  const [h, setH] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.(q).matches);
  useEffect(() => {
    const m = window.matchMedia?.(q); if (!m) return undefined;
    const f = () => setH(m.matches); f();
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, [q]);
  return h;
}

export const NG_TEN = { BH: 'Mũ bảo hiểm', NV: 'Nón vải', PK: 'Phụ kiện' };

// số / ngày: dưới 10 hiện 1 số lẻ
export const moiNgay = (v, n) => { const x = n0(v) / Math.max(1, n0(n)); return fmt(x, Math.abs(x) < 10 ? 1 : 0); };
export const pt = (a, b, le = 1) => (n0(b) > 0 ? fmt((n0(a) / n0(b)) * 100, le) + '%' : '—');
export const giaK = (v) => (v == null ? 'Chưa có giá' : fmt(n0(v) / 1e3, n0(v) % 1e3 ? 1 : 0) + 'k');   // 650k · 1.250k · 1.499k

// % so kỳ trước (xanh tăng / đỏ giảm)
export function Lech({ a, b, chip = false }) {
  const v = tyLe(a, b);
  if (v == null) return <span className="pthh-mo">{n0(a) > 0 ? 'Mới' : '—'}</span>;
  const cls = v > 0.5 ? 'tang' : v < -0.5 ? 'giam' : 'xam';
  if (chip) return <span className={'pt-chip ' + cls}>{ptLech(a, b)}</span>;
  return <span className={cls === 'tang' ? 'pt-tang' : cls === 'giam' ? 'pt-giam' : 'pthh-mo'}>{ptLech(a, b)}</span>;
}

// màu thật: màu quá sáng cần viền để thấy trên nền trắng
export const mauHex = (hex) => (/^#[0-9a-f]{6}$/i.test(hex || '') ? hex : '#C9CFD6');
export const sangQua = (hex) => {
  const h = mauHex(hex); const r = parseInt(h.slice(1, 3), 16), g = parseInt(h.slice(3, 5), 16), b = parseInt(h.slice(5, 7), 16);
  return 0.299 * r + 0.587 * g + 0.114 * b > 215;
};
export function OMau({ hex, to }) {
  return <i className={'pthh-omau' + (to ? ' pthh-omau-to' : '') + (sangQua(hex) ? ' pthh-omau-vien' : '')} style={{ background: mauHex(hex) }} />;
}

// tiêu đề cột bấm sắp xếp
export function Th({ k, sx, onSx, children, trai, title, cls = '' }) {
  const on = sx.k === k;
  return (
    <th className={(trai ? 'trai ' : '') + (on ? 'on ' : '') + cls} aria-sort={on ? (sx.tang ? 'ascending' : 'descending') : 'none'} title={title}>
      <button type="button" onClick={() => onSx(on ? { k, tang: !sx.tang } : { k, tang: false })}>{children}<i>{on ? (sx.tang ? '▲' : '▼') : '↕'}</i></button>
    </th>);
}
export const sapXep = (ds, sx, lay = {}) => {
  const f = lay[sx.k] || ((x) => x[sx.k]);
  return [...ds].sort((a, b) => {
    const va = f(a), vb = f(b);
    if (typeof va === 'string' || typeof vb === 'string') return (sx.tang ? 1 : -1) * String(vb ?? '').localeCompare(String(va ?? ''), 'vi');
    const na = va == null || !isFinite(va) ? -Infinity : va, nb = vb == null || !isFinite(vb) ? -Infinity : vb;
    return sx.tang ? na - nb : nb - na;
  });
};

// hình sản phẩm (thiếu hình thì hiện ô chữ)
export function Anh({ src, ten, cls = '', xem }) {
  const [hong, setHong] = useState(false);
  const c = 'pthh-anh' + (cls ? ' pthh-anh-' + cls : '');
  if (!src || hong) return <span className={c + ' pthh-anh-trong'}>{['lon', 'keo', 'vua'].includes(cls) ? 'Chưa có hình' : '—'}</span>;
  return (
    <span className={c}
      onMouseEnter={xem ? (e) => xem.vao(src, ten, e.currentTarget) : undefined} onMouseLeave={xem ? xem.ra : undefined}>
      <img src={src} alt={ten || ''} loading="lazy" onError={() => setHong(true)} />
    </span>);
}

// rê chuột phóng to hình (khung nổi đặt cạnh hình, không tràn màn hình)
export function useXemAnh() {
  const [x, setX] = useState(null);
  const vao = (src, ten, el) => {
    if (window.matchMedia && !window.matchMedia('(hover: hover)').matches) return;
    const r = el.getBoundingClientRect(), W = 300, H = 340, vw = window.innerWidth, vh = window.innerHeight;
    let left = r.right + 10; if (left + W > vw - 8) left = r.left - W - 10; if (left < 8) left = Math.max(8, Math.min(vw - W - 8, r.left));
    const top = Math.max(8, Math.min(vh - H - 8, r.top + r.height / 2 - H / 2));
    setX({ src, ten, left, top });
  };
  const ra = () => setX(null);
  const phan = x ? (
    <div className="pthh-phong" style={{ left: x.left, top: x.top }} aria-hidden="true">
      <img src={x.src} alt="" /><span>{x.ten}</span>
    </div>) : null;
  return { vao, ra, phan };
}

// tên mẫu bỏ phần mã (tên gốc thường kèm mã gộp)
export const tenGon = (ten, ma) => { const t = String(ten || '').replace(ma || '\u0000', '').replace(/\s{2,}/g, ' ').trim(); return t && t !== ma ? t : ''; };
export const tenCh = (ctx, ma) => (ctx.dsChTat || []).find((c) => c.ma === ma)?.ten || ma;

// thanh tỷ trọng nằm trong ô bảng
export function Thanh({ gt, max, mau = '#3FB6A8', nhan }) {
  const w = max > 0 ? Math.max(0, Math.min(100, (n0(gt) / max) * 100)) : 0;
  return <span className="pthh-thanh"><span><i style={{ width: w + '%', background: mau }} /></span><em>{nhan}</em></span>;
}
