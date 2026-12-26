// NEW - 3.254.0: TÊN GỌI và CÁCH GHI TIỀN dùng chung cho toàn bộ Báo cáo doanh thu & hàng hóa.
// Một số liệu chỉ có MỘT tên ở mọi bảng, mọi thẻ, bản in. Cần tên nào thì lấy ở đây, không tự đặt tên khác trong từng màn.
// Tiền: chỉ một kiểu duy nhất, BỎ 3 SỐ 0 CUỐI (nghìn đồng): 196.063.900 đ → 196.064. Không dùng triệu, tỷ, "tr", "k".
import { fmt } from '../pthcm/chung.js';

export const DON_VI = 'Đơn vị tiền: nghìn đồng';
export const ngh = (v) => (v == null || !isFinite(v) ? '—' : fmt(Math.round(v / 1000)));                         // 196.064
export const nghDau = (v) => (v == null || !isFinite(v) ? '—' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${fmt(Math.round(Math.abs(v) / 1000))}`);   // +1.234
// một ngày thì không ghi "/ ngày"
export const moiNgay = (ten, mot) => (mot ? ten : `${ten} / ngày`);
// kỳ so sánh gọi theo độ dài kỳ đang xem: 1 ngày → hôm trước, 7 ngày → tuần trước, còn lại → kỳ trước
export const tenKyTruoc = (n) => (n === 1 ? 'hôm trước' : n === 7 ? 'tuần trước' : 'kỳ trước');
export const tenSo = (n) => `So ${tenKyTruoc(n)}`;

export const TEN = {
  ch: 'Cửa hàng', kv: 'Khu vực', kenh: 'Kênh', soCh: 'Số cửa hàng',
  dt: 'Doanh thu', dtn: 'Doanh thu / ngày', dtCh: 'Doanh thu / cửa hàng', t11: 'So tháng 11', ty: 'Tỷ trọng', chenh: 'Chênh lệch',
  CH: 'Bán tại cửa hàng', DS: 'Đội sale', ONL_CTY: 'Online công ty', ONL_CH: 'Online cửa hàng',
  bh: 'Mũ bảo hiểm', bhc: 'Mũ bảo hiểm chính', bhs: 'Mũ bảo hiểm sale', nv: 'Nón vải', nvc: 'Nón vải chính', nvs: 'Nón vải sale',
  chinh: 'Hàng chính', sale: 'Hàng sale', psale: 'Tỷ trọng sale', pk: 'Phụ kiện',
  sl: 'Số lượng', slbh: 'Số lượng mũ bảo hiểm', slnv: 'Số lượng nón vải', don: 'Số đơn', gtd: 'TB 1 đơn', gsp: 'TB 1 sản phẩm', spd: 'Sản phẩm / đơn',
  ns: 'Nhân sự', gio: 'Giờ công', gion: 'Giờ / người', dtg: 'Doanh thu / giờ công', dtng: 'Doanh thu / người', hq: 'Đánh giá', sngay: 'Số ngày sale', mau: 'Mẫu',
  tk: 'Tài khoản', ng: 'Ngành hàng', ngayBan: 'Số ngày có đơn', hang: 'Hạng trong khu vực', sk: 'Điểm sức khỏe', sp: 'sản phẩm',
  ton: 'Tồn tại cửa hàng', gtt: 'Giá trị tồn', duBan: 'Đủ bán (ngày)', b30: 'Bán 30 ngày', b30n: 'Bán 30 ngày / ngày', tonDung: 'Tồn đứng (30 ngày không bán)', tbn: 'Trung bình ngày', caKy: 'Cả kỳ',
  tb7: 'Trung bình ngày (7 ngày)', tb30: 'Trung bình ngày (30 ngày)', tb11: 'Trung bình ngày (tháng 11)', dtKy: 'Doanh thu kỳ xếp bàn', moSale: 'Ngày mở sale', doiDung: 'Đội sale đang đứng',
};
