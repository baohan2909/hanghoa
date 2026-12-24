// NEW - SQL 386: hàm dùng riêng cho thẻ "Bản đồ" và "Thời tiết và sự kiện" (Phân tích khu vực)
import { fmt, n0 } from '../chung.js';

// toạ độ cua_hang có dòng mất dấu thập phân (vd 1.0769e16) -> đưa về khoảng Việt Nam (giống _fn_pt_bd_toa)
export const toaChuan = (v, kinh) => {
  const x = Number(v);
  if (!x || !isFinite(x)) return null;
  return x / 10 ** Math.floor(Math.log10(Math.abs(x) / (kinh ? 24 : 2.4)));
};

// mô tả thời tiết từ symbol_code của MET Norway
const TT_TEN = {
  clearsky: 'Trời quang', fair: 'Ít mây', partlycloudy: 'Mây rải rác', cloudy: 'Nhiều mây', fog: 'Sương mù',
  lightrainshowers: 'Mưa rào nhẹ', rainshowers: 'Mưa rào', heavyrainshowers: 'Mưa rào to',
  lightrainshowersandthunder: 'Mưa rào nhẹ, có dông', rainshowersandthunder: 'Mưa rào có dông', heavyrainshowersandthunder: 'Mưa rào to có dông',
  lightrain: 'Mưa nhỏ', rain: 'Mưa', heavyrain: 'Mưa to',
  lightrainandthunder: 'Mưa nhỏ có dông', rainandthunder: 'Mưa có dông', heavyrainandthunder: 'Mưa to có dông',
};
export const tenTT = (ma) => {
  if (!ma) return '—';
  const k = String(ma).replace(/_(day|night|polartwilight)$/, '');
  return TT_TEN[k] || 'Khác';
};

// mức mưa theo lượng mm (trong 1 giờ)
export const MUC_MUA = [
  { ten: 'Không mưa', mau: '#D5DCE2' },
  { ten: 'Mưa nhỏ (dưới 1 mm/giờ)', mau: '#A9CBEF' },
  { ten: 'Mưa vừa (1–4 mm/giờ)', mau: '#4D8FD6' },
  { ten: 'Mưa to (từ 4 mm/giờ)', mau: '#1F5FA8' },
];
// mưa dùng thang xanh dương riêng để không lẫn với viền teal của cửa hàng Sale
export const MAU_MUA = '#4D8FD6';
export const mucMua = (mm) => (mm == null ? null : mm < 0.1 ? 0 : mm < 1 ? 1 : mm < 4 ? 2 : 3);
export const mmChu = (v) => (v == null ? '—' : fmt(n0(v), n0(v) < 10 ? 1 : 0) + ' mm');

export const KHUNG = [
  { k: 'tong', ten: 'Cả ngày (6–22 giờ)', ngan: 'Cả ngày' },
  { k: 's', ten: 'Sáng (6–11 giờ)', ngan: 'Sáng' },
  { k: 'tr', ten: 'Trưa (11–14 giờ)', ngan: 'Trưa' },
  { k: 'c', ten: 'Chiều (14–18 giờ)', ngan: 'Chiều' },
  { k: 't', ten: 'Tối (18–22 giờ)', ngan: 'Tối' },
];

export const LOAI_SK = {
  le: { ten: 'Lễ, Tết', mau: '#CBA45A' },
  luong: { ten: 'Ngày lương', mau: '#3FB6A8' },
  hoc: { ten: 'Học sinh', mau: '#1E5F63' },
  khac: { ten: 'Khác', mau: '#8C9BAB' },
};

// sắp xếp bảng: trả hàm so sánh theo khoá
export function soSanh(k, tang) {
  return (a, b) => {
    const p = a[k], q = b[k];
    if (p == null && q == null) return 0;
    if (p == null) return 1;
    if (q == null) return -1;
    const r = typeof p === 'string' ? p.localeCompare(q, 'vi') : p - q;
    return tang ? r : -r;
  };
}

// giờ / ngày theo giờ Việt Nam từ chuỗi thời gian ISO (máy chủ có thể trả múi giờ khác)
export const gioVN = (iso) => (iso ? new Date(iso).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Ho_Chi_Minh' }) : '');
export const ngayCuaVN = (iso) => (iso ? new Date(new Date(iso).getTime() + 7 * 3600000).toISOString().slice(0, 10) : null);

// nhãn tên cửa hàng ngắn (bỏ tiền tố HCM / DB)
export const tenNgan = (t) => String(t || '').replace(/^(HCM|DB|ĐB)\s+/, '').replace(/^Hồ Chí Minh\s*\d*\s*-\s*/, '');
