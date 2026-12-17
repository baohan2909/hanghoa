// NEW - 3.210.0: nhận biết MÁY BẢNG / ĐIỆN THOẠI (iPad, iPhone, Android) — dùng chung 1 giao diện kiểu "điện thoại"
//   (thanh mục dưới đáy, xếp hạng cửa hàng dạng thẻ) dù màn rộng bao nhiêu, xoay ngang hay dọc.
//   Trước đây chỉ dựa vào bề rộng: iPad mini dọc (744px) ra giao diện thẻ, iPad lớn / xoay ngang (≥ 1000px) ra giao diện bảng máy tính.
//   iPad đời mới báo mình là "Macintosh" — phân biệt với máy Mac thật bằng số điểm chạm (Mac = 0).
//   Máy tính (Windows, Mac) vẫn dùng giao diện bảng như cũ.
export function laMayBang() {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /iPad|iPhone|iPod|Android/i.test(ua) || (/Macintosh/i.test(ua) && (navigator.maxTouchPoints || 0) > 1);
}
export function ganLopMayBang() {
  try { if (laMayBang()) document.documentElement.classList.add('may-bang'); } catch { /* bỏ qua */ }
}
