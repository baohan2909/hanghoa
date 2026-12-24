// NEW - 3.240.0: PHÂN TÍCH KHU VỰC (TP.HCM) — hàm dùng chung cho mọi thẻ (src/screens/pthcm/*)
// Quy ước: mọi RPC của phân hệ có tiền tố fn_pt_ (SQL 383+), luôn truyền p_token; tiền tính bằng đồng (thành tiền).
import { useEffect, useRef, useState } from 'react';
import { sb } from '../../lib/supabase.js';

export const n0 = (v) => Number(v) || 0;
export const fmt = (v, le = 0) => (v == null || !isFinite(Number(v)) ? '—'
  : Number(v).toLocaleString('vi-VN', { minimumFractionDigits: le, maximumFractionDigits: le }));
// tiền: 1.234.567 đ -> "1,23 tr" (triệu) / "1,2 tỷ"
export const trieu = (d, le = 1) => (d == null ? '—' : fmt(n0(d) / 1e6, le));
export const tienNgan = (d) => (d == null ? '—' : Math.abs(n0(d)) >= 1e9 ? fmt(n0(d) / 1e9, 2) + ' tỷ' : Math.abs(n0(d)) >= 1e6 ? fmt(n0(d) / 1e6, 1) + ' tr' : fmt(n0(d) / 1e3, 0) + 'k');
export const tienDu = (d) => (d == null ? '—' : fmt(Math.round(n0(d))) + ' đ');
export const tyLe = (a, b) => (n0(b) > 0 ? (n0(a) / n0(b) - 1) * 100 : null);
export const ptLech = (a, b) => { const v = tyLe(a, b); return v == null ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '±') + fmt(Math.abs(v), Math.abs(v) < 10 ? 1 : 0) + '%'; };
export const ptPhan = (a, b) => (n0(b) > 0 ? fmt((n0(a) / n0(b)) * 100, 1) + '%' : '—');
export const ngayVN = (iso) => (iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : '');
export const ddmm = (iso) => (iso ? String(iso).slice(8, 10) + '/' + String(iso).slice(5, 7) : '');
export const isoNgay = (d = new Date()) => new Date(d.getTime() + 7 * 3600000).toISOString().slice(0, 10);
export const congNgay = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const soNgay = (tu, den) => Math.round((new Date(den + 'T12:00:00Z') - new Date(tu + 'T12:00:00Z')) / 864e5) + 1;
export const THU = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
export const thuCua = (iso) => THU[new Date(iso + 'T12:00:00Z').getUTCDay()];
export const dsNgay = (tu, den) => { const a = []; for (let d = tu; d <= den; d = congNgay(d, 1)) a.push(d); return a; };

// màu dùng chung (design system Nón Sơn)
export const MAU = {
  tealDam: '#1E5F63', teal: '#3FB6A8', vang: '#CBA45A', hong: '#D6006C', xanh: '#2FB36B', do: '#E5484D', cam: '#F2A01E',
  xam: '#8C9BAB', xamNhat: '#E6E9EC', chu: '#14213A', chu2: '#5B6573',
  bhC: '#1E5F63', bhS: '#3FB6A8', nvC: '#B07D2B', nvS: '#CBA45A', pk: '#8C9BAB',
};
export const NHOM_CH = { SALE: 'Cửa hàng Sale', CHINH: 'Cửa hàng chính', CH_CS: 'Cửa hàng: Chính + Sale' };

// NEW - SQL 399: 5 khu vực mới (MB = Khu vực Hà Nội + Khu vực Bắc Trung Bộ) — app gửi mã mới cho p_kv
// máy chủ vẫn nhận tên cũ; báo cáo / sự kiện cũ lưu theo tên ngắn cũ ('Hồ Chí Minh') hoặc 'Miền Bắc'
export const KV_TEN = { MB: 'Miền Bắc', TTN: 'Trung Tây Nguyên', HCM: 'TP.HCM', DNB: 'Đông Nam Bộ', TNB: 'Tây Nam Bộ' };
const KV_CU = {
  'Hồ Chí Minh': 'HCM', 'Khu vực Hồ Chí Minh': 'HCM', 'TP.HCM': 'HCM', 'Hà Nội': 'MB', 'Bắc Trung Bộ': 'MB', 'Miền Bắc': 'MB',
  'Khu vực Hà Nội': 'MB', 'Khu vực Bắc Trung Bộ': 'MB', 'Trung Tây Nguyên': 'TTN', 'Khu vực Trung Tây Nguyên': 'TTN',
  'Đông Nam Bộ': 'DNB', 'Khu vực Đông Nam Bộ': 'DNB', 'Tây Nam Bộ': 'TNB', 'Khu vực Tây Nam Bộ': 'TNB',
};
// tên cũ / mã -> mã mới ('' nếu không nhận ra)
export const kvMa = (v) => (KV_TEN[v] ? v : KV_CU[v] || '');
// tên hiển thị: mã mới hoặc tên lưu cũ -> 'TP.HCM', 'Miền Bắc'…; tên gốc khác giữ nguyên ('Hà Nội' vẫn là 'Hà Nội')
export const kvTen = (v) => (KV_TEN[v] || (v === 'Hồ Chí Minh' ? 'TP.HCM' : v || ''));

export const thongBao = (e) => {
  const m = e?.message || String(e || '');
  if (/could not find|does not exist|PGRST202/i.test(m)) return 'Máy chủ chưa có phần này (chờ cập nhật SQL)';
  if (/statement timeout|canceling statement/i.test(m)) return 'Máy chủ xử lý quá lâu — thu hẹp khoảng ngày rồi thử lại';
  return m || 'Không tải được';
};

// gọi RPC 1 lần
export async function goiPt(fn, args) {
  const { data, error } = await sb.rpc(fn, args);
  if (error) throw new Error(thongBao(error));
  return data;
}

// tải theo khoá: chỉ gọi khi bat = true; giữ dữ liệu cũ khi đang tải lại
export function useTaiPt(bat, fn, args, khoa) {
  const [s, setS] = useState({ d: null, loi: '', dang: false });
  const lanRef = useRef(0);
  useEffect(() => {
    if (!bat) return;
    const lan = ++lanRef.current;
    setS((x) => ({ ...x, dang: true, loi: '' }));
    sb.rpc(fn, args).then(({ data, error }) => {
      if (lan !== lanRef.current) return;
      setS(error ? { d: null, loi: thongBao(error), dang: false } : { d: data, loi: '', dang: false });
    });
  }, [bat, fn, khoa]);   // eslint-disable-line react-hooks/exhaustive-deps
  return s;
}

// khoảng cách 2 toạ độ (km)
export function kmCach(a, b) {
  if (!a || !b || a.lat == null || b.lat == null) return null;
  const R = 6371, r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}
