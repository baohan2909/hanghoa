// NEW - 3.240.x: tiện ích riêng của thẻ Doanh thu + Tổng quan (Phân tích khu vực) — SQL 384
import { useEffect, useRef, useState } from 'react';
import { fmt, n0 } from '../chung.js';

// 4 nhóm hàng chính (Mũ bảo hiểm / Nón vải × hàng chính / hàng sale) + phụ kiện tính riêng
export const NHOM_HANG = [
  { k: 'bh_c', ten: 'Mũ BH chính', tenDay: 'Mũ bảo hiểm — hàng chính', mau: '#1E5F63' },
  { k: 'bh_s', ten: 'Mũ BH sale', tenDay: 'Mũ bảo hiểm — hàng sale', mau: '#3FB6A8' },
  { k: 'nv_c', ten: 'Nón vải chính', tenDay: 'Nón vải — hàng chính', mau: '#B07D2B' },
  { k: 'nv_s', ten: 'Nón vải sale', tenDay: 'Nón vải — hàng sale', mau: '#CBA45A' },
];
export const MUC_GT = ['Dưới 300k', '300k – 600k', '600k – 1 triệu', 'Từ 1 triệu'];
export const MAU_MUC = ['#CFE9E5', '#8FD0C6', '#3FB6A8', '#1E5F63'];

export const LOAI_BD = {
  giam_manh: { ten: 'Giảm mạnh', lop: 'giam' },
  giam_3_ngay: { ten: 'Giảm 3 ngày liền', lop: 'hong' },
  tang_manh: { ten: 'Tăng mạnh', lop: 'tang' },
};

// "+8,4%" / "−12%" từ số phần trăm
export const ptChu = (v) => (v == null || !isFinite(Number(v)) ? '—'
  : (v > 0 ? '+' : v < 0 ? '−' : '±') + fmt(Math.abs(v), Math.abs(v) < 10 ? 1 : 0) + '%');
// lớp chip theo dấu (ngưỡng 1% coi như ngang)
export const lopPt = (v, nguong = 1) => (v == null ? 'xam' : v >= nguong ? 'tang' : v <= -nguong ? 'giam' : 'xam');
// % chênh a so với b
export const ptSo = (a, b) => (n0(b) > 0 && a != null ? (n0(a) / n0(b) - 1) * 100 : null);
// tiền gọn có dấu: +14,7 tr / −850k
export const tienDau = (d) => {
  if (d == null || !isFinite(d)) return '—';
  const a = Math.abs(d), s = d > 0 ? '+' : d < 0 ? '−' : '±';
  return s + (a >= 1e9 ? fmt(a / 1e9, 2) + ' tỷ' : a >= 1e6 ? fmt(a / 1e6, 1) + ' tr' : fmt(a / 1e3, 0) + 'k');
};
export const trTr = (d, le = 1) => (d == null ? '—' : fmt(n0(d) / 1e6, le) + ' tr');

// Phân rã chênh lệch doanh thu/ngày = phần do số đơn + phần do giá trị TB/hóa đơn (trung điểm — cộng khớp tuyệt đối)
export function phanRa(don, gtri, don0, gtri0) {
  const a = n0(don), g = n0(gtri), a0 = n0(don0), g0 = n0(gtri0);
  return { don: ((a - a0) * (g + g0)) / 2, gtri: ((g - g0) * (a + a0)) / 2, tong: a * g - a0 * g0 };
}

// theo dõi bề rộng phần tử (để bảng tự chọn số cột ngày vừa màn hình)
export function useRong() {
  const ref = useRef(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current; if (!el) return undefined;
    const ro = new ResizeObserver((e) => setW(Math.round(e[0].contentRect.width)));
    ro.observe(el); setW(Math.round(el.getBoundingClientRect().width));
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

// sắp xếp dùng chung: { k, tang }
export const sapXep = (a, lay, sx) => [...a].sort((x, y) => {
  const p = lay(x, sx.k), q = lay(y, sx.k);
  if (p == null && q == null) return 0;
  if (p == null) return 1;
  if (q == null) return -1;
  const r = typeof p === 'string' ? p.localeCompare(q, 'vi') : p - q;
  return sx.tang ? r : -r;
});
