// NEW - 3.242.x: TỔNG QUAN HỆ THỐNG — hằng + hàm riêng của phần 1 (SQL 394: fn_bc_tq / fn_bc_tq_hh)
import { fmt, n0, ddmm } from '../chung.js';

// ô "So sánh với" (mặc định TB/ngày tháng 11)
export const SS = [['t11', 'TB/ngày tháng 11'], ['truoc', 'Kỳ trước cùng độ dài'], ['thang', 'Cùng kỳ tháng trước']];
// tên kỳ so sánh theo kết quả máy chủ (máy chủ có thể đổi 'thang' → 'truoc' khi kỳ > 31 ngày)
export const tenSs = (ky, dai = false) => {
  if (!ky) return '';
  if (ky.ss === 't11') return 'TB/ngày tháng 11';
  const ten = ky.ss === 'thang' ? 'cùng kỳ tháng trước' : 'kỳ trước';
  return dai ? `${ten} (${ddmm(ky.ss_tu)} – ${ddmm(ky.ss_den)})` : ten;
};
export const hoa = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');
export const ganSs = (ky) => (!ky ? '' : ky.ss === 't11' ? 'tháng 11' : ky.ss === 'thang' ? 'tháng trước' : 'kỳ trước');

// tiền: triệu đồng 1 chữ số lẻ ("2.099,6 tr"); ≥ 10 tỷ hiện tỷ
export const tr = (d, le = 1) => (d == null || !isFinite(Number(d)) ? '—' : fmt(n0(d) / 1e6, le) + ' tr');
export const soTr = (d, le = 1) => (d == null || !isFinite(Number(d)) ? '—' : fmt(n0(d) / 1e6, le));
export const tyTy = (d) => (d == null ? '—' : Math.abs(n0(d)) >= 1e9 ? fmt(n0(d) / 1e9, 2) + ' tỷ' : tr(d));
export const nghin = (d) => (d == null || !isFinite(Number(d)) ? '—' : fmt(Math.round(n0(d) / 1000)) + 'k');
// % chênh a so với b (b ≤ 0 → null)
export const ptSo = (a, b) => (a == null || b == null || !(n0(b) > 0) ? null : (n0(a) / n0(b) - 1) * 100);
export const ptChu = (v) => {
  if (v == null || !isFinite(v)) return '—';
  if (v > 999) return '> +999%';
  const a = Math.abs(v);
  return (v > 0.05 ? '+' : v < -0.05 ? '−' : '±') + fmt(a, a < 10 ? 1 : 0) + '%';
};
export const lopPt = (v, nguong = 1) => (v == null ? 'xam' : v >= nguong ? 'tang' : v <= -nguong ? 'giam' : 'xam');
export const diem = (a, b) => (a == null || b == null ? null : n0(a) - n0(b));
export const diemChu = (v) => (v == null ? '—' : (v > 0.05 ? '+' : v < -0.05 ? '−' : '±') + fmt(Math.abs(v), 1) + ' điểm');

export const NG_TEN = { BH: 'Mũ bảo hiểm', NV: 'Nón vải', PK: 'Phụ kiện' };
export const CS_TEN = { C: 'Hàng chính', S: 'Hàng sale' };
export const MAU_LAT = { BHC: '#1E5F63', BHS: '#3FB6A8', NVC: '#B07D2B', NVS: '#CBA45A', PKC: '#8C9BAB', PKS: '#8C9BAB' };
export const KENH_THU_TU = ['CH', 'DS', 'ONL_CTY', 'ONL_CH'];

// gộp 2 lát (vd BHC + BHS → Mũ bảo hiểm): cộng dt/sl; số đơn không cộng được giữa các lát → null
export function gopLat(a, b) {
  const x = a || {}, y = b || {};
  const c = (k) => (x[k] == null && y[k] == null ? null : n0(x[k]) + n0(y[k]));
  return { dt: c('dt'), sl: c('sl'), dt_tb: c('dt_tb'), sl_tb: c('sl_tb'), dt_ss: c('dt_ss'), sl_ss: c('sl_ss'), don: null, don_tb: null, don_ss: null };
}

// sắp xếp: { k, tang } · lay(dong, k) → giá trị (null xuống cuối)
export const sapXep = (a, lay, sx) => (!sx?.k ? a : [...a].sort((x, y) => {
  const p = lay(x, sx.k), q = lay(y, sx.k);
  if (p == null && q == null) return 0;
  if (p == null) return 1;
  if (q == null) return -1;
  const r = typeof p === 'string' ? p.localeCompare(q, 'vi') : p - q;
  return sx.tang ? r : -r;
}));
// bấm tiêu đề: lần 1 giảm dần (số) / tăng dần (chữ), lần 2 đảo chiều, lần 3 về thứ tự gốc
export const doiSx = (sx, k, chu = false) => (sx.k !== k ? { k, tang: chu } : sx.tang === chu ? { k, tang: !chu } : { k: null, tang: false });

export const thuTV = (iso) => ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][new Date(iso + 'T12:00:00Z').getUTCDay()];
export const congNgayIso = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
