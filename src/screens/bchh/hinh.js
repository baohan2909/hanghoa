// NEW - 3.180.0: đường dẫn hình sản phẩm — máy chủ bỏ tiền tố chung cho gọn, ở đây ghép lại
const TIEN_TO_HINH = 'https://nonson.vn/vnt_upload/product/';
export const hinhUrl = (p) => (!p ? null : /^https?:/.test(p) ? p : TIEN_TO_HINH + p);
