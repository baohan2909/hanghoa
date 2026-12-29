// NEW - 3.270.0: các phần vẽ mà Edge bc-ban cần, gói thành một tệp bằng edge/dong-goi-ban.mjs:
//   docBan = tờ Bàn làm việc A4 đúng như bản in trong app (pdfmake) · veHinh = hình biểu đồ, bảng xếp hạng trợ lý gửi vào nhóm Zalo (SVG)
export { docBan } from '../../screens/bcdt/ch/ban/pdfBan.js';
export { docSo } from '../../screens/bcdt/ch/ban/duLieuBan.js';
export { veHinh } from './veHinh.js';
