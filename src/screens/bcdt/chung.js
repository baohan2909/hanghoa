// NEW - 3.242.0: BÁO CÁO DOANH THU & HÀNG HÓA — hàm và hằng dùng chung cho 3 phần (src/screens/bcdt/*)
// QUY ƯỚC (mọi luồng phải theo):
//  · Mọi RPC của phân hệ có tiền tố fn_bc_ / fn_bcq_ / fn_bcn_, luôn truyền p_token; máy chủ kiểm quyền bằng _fn_bcq_u (SQL 392)
//    → tài khoản XEM_BAN (trợ lý khu vực, Sale cửa hàng) dùng được; số liệu ngoài phạm vi quyền KHÔNG BAO GIỜ được trả về.
//  · Doanh thu = thành tiền Mũ bảo hiểm + Nón vải; phụ kiện tách riêng, không cộng vào tổng; túi / bao bì không tính ở bất kỳ đâu.
//  · Số đơn = đơn có ít nhất 1 dòng Mũ BH / Nón vải. Mọi số đều kèm trung bình / ngày.
//  · Tách Mũ BH / Nón vải, rồi hàng chính / hàng sale. Bảng chi tiết cộng khớp số tổng.
//  · 5 khu vực: MB (Hà Nội + Bắc Trung Bộ) · TTN · HCM · DNB · TNB. 4 kênh: CH (bán tại cửa hàng) · DS (đội sale) · ONL_CTY · ONL_CH.
export { n0, fmt, trieu, tienNgan, tienDu, tyLe, ptLech, ptPhan, ngayVN, ddmm, isoNgay, congNgay, soNgay, thuCua, dsNgay, MAU, thongBao, goiPt, useTaiPt } from '../pthcm/chung.js';
import { congNgay, isoNgay } from '../pthcm/chung.js';

export const KV_MAU = { MB: '#E5484D', TTN: '#CBA45A', HCM: '#3FB6A8', DNB: '#4D8FD6', TNB: '#2FB36B' };
export const KV_TEN = { MB: 'Miền Bắc', TTN: 'Trung Tây Nguyên', HCM: 'TP.HCM', DNB: 'Đông Nam Bộ', TNB: 'Tây Nam Bộ' };
export const KV_THU_TU = ['MB', 'TTN', 'HCM', 'DNB', 'TNB'];
export const KENH_TEN = { CH: 'Bán tại cửa hàng', DS: 'Đội sale', ONL_CTY: 'Online công ty', ONL_CH: 'Online cửa hàng' };
export const KENH_MAU = { CH: '#1E5F63', DS: '#B07D2B', ONL_CTY: '#4D8FD6', ONL_CH: '#3FB6A8' };
export const PHAM_VI_TEN = { TONG: 'Toàn hệ thống', 'KV:MB': 'Khu vực Miền Bắc', 'KV:TTN': 'Khu vực Trung Tây Nguyên', 'KV:HCM': 'Khu vực TP.HCM',
  'KV:DNB': 'Khu vực Đông Nam Bộ', 'KV:TNB': 'Khu vực Tây Nam Bộ', ONL_CTY: 'Online công ty', ONL_CH: 'Online cửa hàng' };

// kỳ có sẵn — "đến" mặc định hết ngày hôm qua (đủ ngày); "Hôm nay" xem số đang bán trong ngày
export const KY = [['hn', 'Hôm nay'], ['hq', 'Hôm qua'], ['7', '7 ngày'], ['30', '30 ngày'], ['tn', 'Tháng này'], ['tt', 'Tháng trước']];
export function tinhKy(ky, tuTuy, denTuy, homNay = isoNgay()) {
  const hq = congNgay(homNay, -1);
  if (ky === 'hn') return [homNay, homNay];
  if (ky === 'hq') return [hq, hq];
  if (ky === '7') return [congNgay(hq, -6), hq];
  if (ky === '30') return [congNgay(hq, -29), hq];
  if (ky === 'tn') { const dau = homNay.slice(0, 8) + '01'; return [dau, hq < dau ? homNay : hq]; }
  if (ky === 'tt') { const dauNay = homNay.slice(0, 8) + '01'; const cuoi = congNgay(dauNay, -1); return [cuoi.slice(0, 8) + '01', cuoi]; }
  return [tuTuy || congNgay(hq, -6), denTuy || hq];
}
// kỳ liền trước cùng số ngày (để so sánh)
export function kyTruoc(tu, den) {
  const n = Math.round((new Date(den + 'T12:00:00Z') - new Date(tu + 'T12:00:00Z')) / 864e5) + 1;
  return [congNgay(tu, -n), congNgay(tu, -1)];
}
