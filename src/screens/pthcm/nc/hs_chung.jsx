// NEW - 3.243.0: hàm + thành phần nhỏ dùng riêng cho Hồ sơ cửa hàng trong ngày (HoSoNgay.jsx, hs_dong.jsx, hs_sp.jsx) — SQL 404
import { useLayoutEffect, useState } from 'react';
import { fmt, n0 } from '../chung.js';

export const tenDoi = (t) => { const m = /^DOI\s*SALE\s*(\d+)$/i.exec(String(t || '').trim()); return m ? 'Đội sale ' + m[1].padStart(2, '0') : t || 'Đội sale'; };
export const tenGon = (t) => String(t || '').replace(/^HCM\s+/, '').replace(/^DB\s+Hồ Chí Minh\s+\d+\s*-\s*/, '');
// tiền ngắn: 13.624.000 -> '13,6 tr' · 570.000 -> '570k'
const le1 = (v) => (Math.round(Math.abs(v) * 10) % 10 ? 1 : 0);      // 28,0 -> 28 · 30,4 giữ 1 số lẻ
export const tr = (d) => { if (d == null || !isFinite(d)) return '—'; const v = n0(d), a = Math.abs(v); return a >= 999500 ? fmt(v / 1e6, a < 1e8 ? le1(v / 1e6) : 0) + '\u00a0tr' : a >= 1000 ? fmt(v / 1000) + 'k' : fmt(v); };
export const coDau = (v, f = tr) => (v == null ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '') + f(Math.abs(v)));
export const so1 = (v) => (v == null ? '—' : fmt(v, le1(v)));
export const gioSo = (s) => { const [h, m] = String(s || '').split(':'); return h === '' || h == null ? null : +h + (+m || 0) / 60; };
export const gioChu = (x) => { const p = Math.round(x * 60); return String(Math.floor(p / 60)).padStart(2, '0') + ':' + String(p % 60).padStart(2, '0'); };
export const phutChu = (p) => (p >= 60 ? Math.floor(p / 60) + ' giờ' + (p % 60 ? ' ' + Math.round(p % 60) + ' phút' : '') : Math.round(p) + ' phút');
export const THU_DAI = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
export const thuGiua = (iso) => { const t = thuDai(iso); return t.startsWith('Chủ') ? t : t.charAt(0).toLowerCase() + t.slice(1); };   // giữa câu: 'thứ Hai', 'Chủ nhật'
export const thuDai = (iso) => THU_DAI[new Date(iso + 'T12:00:00Z').getUTCDay()];
// trước 01/11/2026 nguồn chưa có thành tiền: máy chủ quy hàng chính về thực thu ước tính -> phần nào có dùng ngày cũ thì ghi rõ
export const NGAY_THAT = '2026-11-01';
export const ghiUoc = (tu) => (tu && tu < NGAY_THAT ? ' Doanh thu trước 01/11/2026 là số ước tính, vì khi đó hệ thống chưa lưu số tiền thực thu.' : '');
export const lechPt = (a, b) => (n0(b) > 0 && a != null ? (n0(a) / n0(b) - 1) * 100 : null);

// bề rộng thật của phần tử: SVG vẽ đúng tỷ lệ 1:1 nên chữ không bị phóng to / thu nhỏ
export function useRong(ref, dau = 0) {
  const [w, setW] = useState(dau);
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return undefined;
    const do1 = () => { const x = Math.floor(el.clientWidth); if (x > 0) setW((c) => (c === x ? c : x)); };
    do1();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(do1); ro.observe(el); return () => ro.disconnect();
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  return w;
}
export const buocDep = (max, n = 4) => {
  if (!(max > 0)) return 1;
  const tho = max / n, mu = 10 ** Math.floor(Math.log10(tho)), r = tho / mu;
  return (r <= 1 ? 1 : r <= 2 ? 2 : r <= 2.5 ? 2.5 : r <= 5 ? 5 : 10) * mu;
};

// Ảnh sản phẩm: nền sáng, hỏng ảnh hoặc chưa có ảnh thì hiện ô màu của mã kèm tên mẫu
const TEN_LOAI = [[/^MBH/, 'Mũ bảo hiểm'], [/^Mũ BH/, 'Mũ bảo hiểm']];
export const tenLoai = (n2, ng) => { let t = String(n2 || ''); TEN_LOAI.forEach(([r, v]) => { t = t.replace(r, v); }); return t || (ng === 'NV' ? 'Nón vải' : 'Mũ bảo hiểm'); };
export const tenSp = (s) => [s?.mau_sx || s?.g, [s?.mau, s?.hoa_tiet].filter(Boolean).join(' ')].filter(Boolean).join(' · ');
export function AnhSp({ s, lop = '' }) {
  const [hong, setHong] = useState(false);
  if (s?.hinh && !hong) return <span className={'nchs-asp ' + lop}><img src={s.hinh} alt="" loading="lazy" decoding="async" onError={() => setHong(true)} /></span>;
  return (
    <span className={'nchs-asp trong ' + lop} style={{ '--mau': s?.hex || '#C9D0D8' }}>
      <svg viewBox="0 0 64 48" aria-hidden="true">{s?.ng === 'NV'
        ? <path d="M12 33c0-12 8-20 20-20s18 8 18 18l9 3c-2 4-8 5-14 4-9-3-22-3-33-1z" />
        : <path d="M9 36c0-15 9-26 24-26s22 10 22 22c0 3-1 5-3 5H38l-4-6H13z" />}</svg>
      <em>{s?.mau_sx || s?.g}</em>
    </span>);
}

// tiêu đề cột bấm sắp xếp
export function useSap(ds, dau) {
  const [s, setS] = useState(dau);        // { k, g: 1 | -1 }
  const v = (x) => { const y = typeof s.f === 'function' ? s.f(x) : x[s.k]; return y == null ? null : y; };
  const kq = [...ds].sort((a, b) => { const x = v(a), y = v(b); if (x == null) return 1; if (y == null) return -1; return (typeof x === 'string' ? x.localeCompare(y, 'vi') : x - y) * s.g; });
  const th = (k, chu, { f, lop, tang } = {}) => (
    <th key={k} className={lop} aria-sort={s.k === k ? (s.g > 0 ? 'ascending' : 'descending') : 'none'}>
      <button type="button" onClick={() => setS((c) => (c.k === k ? { ...c, g: -c.g } : { k, f, g: tang ? 1 : -1 }))}>{chu}<i className={s.k === k ? (s.g > 0 ? 'len' : 'xuong') : ''} /></button>
    </th>);
  return [kq, th];
}
