// Mở, tải, in một tệp PDF đã có sẵn trong bộ nhớ — dùng chung cho hộp In doanh thu và In tờ cửa hàng.
export const laIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const laChromeMay = () => /Chrome\//.test(navigator.userAgent) && !/Android|Mobile/.test(navigator.userAgent);
export function taiVe({ blob, ten }) {
  const u = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = u; a.download = ten; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 120000);
}
// máy tính (Chrome, Edge, Cốc Cốc): mở thẳng hộp in của trình duyệt
export function inThang(blob) {
  return new Promise((ok, loi) => {
    document.getElementById('idt-in')?.remove();
    const u = URL.createObjectURL(blob), f = document.createElement('iframe');
    f.id = 'idt-in'; f.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;border:0;visibility:hidden';
    f.onload = () => setTimeout(() => { try { f.contentWindow.focus(); f.contentWindow.print(); ok(); } catch (e) { loi(e); } }, 200);
    f.src = u; document.body.appendChild(f); setTimeout(() => URL.revokeObjectURL(u), 600000);
  });
}
