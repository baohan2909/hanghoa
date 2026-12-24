// NEW - 3.242.x: PHẦN 3 ONLINE — hằng + hàm riêng (SQL 396: fn_bc_onl / fn_bc_onl_them)
//   Số doanh thu / đơn / sản phẩm đọc từ bcn_ngay / bcn_sp (khớp Tổng quan + Hệ thống cửa hàng).
//   Huỷ / hoàn, LIVE / Video / Trưng bày, vận chuyển, nhân viên chốt đơn đọc từ bảng gom bc_onl_ngay (fn_bc_onl_them).
//   Hàng sale = lát cs 'S' của bcn (cách tính sale đặt ở MỘT chỗ — hàm nạp bcn của luồng Dữ liệu; phần Online chỉ đọc).
import { fmt, n0, ddmm } from '../chung.js';

export const MOC_ONL = '2026-10-01';   // số online chỉ đủ từ ngày này

// tiền: triệu đồng ("308,9 tr"); tổng lớn hiện tỷ
export const tr = (d, le = 1) => (d == null || !isFinite(Number(d)) ? '—' : fmt(n0(d) / 1e6, le) + ' tr');
export const tyTy = (d) => (d == null ? '—' : Math.abs(n0(d)) >= 1e9 ? fmt(n0(d) / 1e9, 2) + ' tỷ' : tr(d));
export const nghin = (d) => (d == null || !isFinite(Number(d)) ? '—' : fmt(Math.round(n0(d) / 1000)) + 'k');
export const ptSo = (a, b) => (a == null || b == null || !(n0(b) > 0) ? null : (n0(a) / n0(b) - 1) * 100);
export const ptChu = (v) => {
  if (v == null || !isFinite(v)) return '—';
  if (v > 999) return '> +999%';
  const a = Math.abs(v);
  return (v > 0.05 ? '+' : v < -0.05 ? '−' : '±') + fmt(a, a < 10 ? 1 : 0) + '%';
};
export const lopPt = (v, nguong = 1) => (v == null ? 'xam' : v >= nguong ? 'tang' : v <= -nguong ? 'giam' : 'xam');
export const tyPt = (a, b, le = 1) => (n0(b) > 0 ? fmt((n0(a) / n0(b)) * 100, le) + '%' : '—');
export const tyLeSo = (a, b) => (n0(b) > 0 ? (n0(a) / n0(b)) * 100 : null);
export const diemChu = (v) => (v == null || !isFinite(v) ? '—' : (v > 0.05 ? '+' : v < -0.05 ? '−' : '±') + fmt(Math.abs(v), 1) + ' điểm');

// nguồn → màu (bảng màu Nón Sơn; không tím)
export const NGUON_MAU = {
  tt_kenh: '#1E5F63', tt_shop_phu: '#6FA3A6', tt_kol: '#3FB6A8', tt_doisale: '#B07D2B', tt_khac: '#A9B4BF',
  shopee: '#F2A01E', lazada: '#14213A', website: '#2FB36B', social: '#4D8FD6', khac: '#8C9BAB', tt_ch: '#3FB6A8',
};
export const NGUON_NGAN = {
  tt_kenh: 'TikTok kênh công ty', tt_shop_phu: 'TikTok shop phụ', tt_kol: 'TikTok KOL', tt_doisale: 'TikTok đội sale',
  tt_khac: 'TikTok chưa phân loại', shopee: 'Shopee', lazada: 'Lazada', website: 'Website', social: 'Mạng xã hội', khac: 'Kênh khác', tt_ch: 'TikTok cửa hàng',
};
export const NHOM_THU_TU = ['Sàn', 'Web', 'Mạng xã hội', 'Khác'];
// chuỗi biểu đồ Online công ty (gộp nguồn nhỏ vào "Khác")
export const CHUOI_CTY = [
  ['tt_kenh', 'TikTok kênh công ty', '#1E5F63', ['tt_kenh']],
  ['tt_shop_phu', 'TikTok shop phụ', '#6FA3A6', ['tt_shop_phu']],
  ['tt_kol', 'KOL', '#3FB6A8', ['tt_kol']],
  ['tt_doisale', 'TikTok đội sale', '#B07D2B', ['tt_doisale']],
  ['shopee', 'Shopee', '#F2A01E', ['shopee']],
  ['social', 'Mạng xã hội', '#4D8FD6', ['social']],
  ['website', 'Website', '#2FB36B', ['website']],
  ['khac', 'Khác (Lazada, TikTok chưa phân loại…)', '#A9B4BF', ['lazada', 'tt_khac', 'khac']],
];
export const ND_TEN = { live: 'LIVE', video: 'Video', the: 'Trưng bày', khac: 'Khác' };
export const ND_MAU = { live: '#D6006C', video: '#1E5F63', the: '#CBA45A', khac: '#A9B4BF' };
export const ND_THU_TU = ['live', 'video', 'the', 'khac'];

// cộng dồn 1 nhóm dòng bảng (bang của fn_bc_onl)
export const SO0 = () => ({ dt: 0, sl: 0, don: 0, dt0: 0, don0: 0, bh: 0, nv: 0, s: 0, pk: 0 });
export function cong(a, r) {
  a.dt += n0(r.dt); a.sl += n0(r.sl); a.don += n0(r.don); a.dt0 += n0(r.dt0); a.don0 += n0(r.don0);
  a.bh += n0(r.bh); a.nv += n0(r.nv); a.s += n0(r.s); a.pk += n0(r.pk);
  return a;
}
export const conSo = (r) => n0(r.dt) !== 0 || n0(r.don) !== 0 || n0(r.dt0) !== 0 || n0(r.don0) !== 0;

// huỷ / hoàn: dòng [kênh, nguồn, khu vực, kỳ, đặt, huỷ, hoàn] → { khoá: { c: {dat,huy,hoan}, t: {...} } }
export function gomHuy(huy, khoa) {
  const o = {};
  (huy || []).forEach(([k, n, kv, ky, dat, h, ho]) => {
    const id = khoa(k, n, kv); if (id == null) return;
    const x = (o[id] ||= { c: { dat: 0, huy: 0, hoan: 0 }, t: { dat: 0, huy: 0, hoan: 0 } })[ky === 'c' ? 'c' : 't'];
    x.dat += n0(dat); x.huy += n0(h); x.hoan += n0(ho);
  });
  return o;
}

export const ngayNgan = (iso, dai) => (dai ? ddmm(iso) + '/' + String(iso).slice(0, 4) : ddmm(iso));
export const gioChu = (g) => (g == null ? '—' : g >= 24 ? fmt(g / 24, 1) + ' ngày' : fmt(g, 0) + ' giờ');
