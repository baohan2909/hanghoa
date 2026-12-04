// NEW - 3.177.1 BỎ CON LĂN CHUỘT TRONG Ô NHẬP SỐ (anh yêu cầu 04/12/2026)
//   Trình duyệt máy tính: đang bấm vào ô số mà lăn chuột để cuộn trang → số tự tăng / giảm (vd Sức bán 1 → 3, số đề nghị đổi theo).
//   Cách chặn chung cho TOÀN APP: lăn chuột trên ô số đang được chọn → bỏ chọn ô (giữ nguyên số đã gõ, ô tự lưu như khi bấm ra ngoài),
//   trang vẫn cuộn bình thường. Áp dụng cho mọi ô <input type="number"> hiện có và làm sau này.
export function khoaConLan() {
  if (typeof document === 'undefined') return;
  document.addEventListener('wheel', (e) => {
    const t = document.activeElement;
    if (t && t.tagName === 'INPUT' && t.type === 'number' && (e.target === t || t.contains(e.target))) t.blur();
  }, { passive: true, capture: true });
}
