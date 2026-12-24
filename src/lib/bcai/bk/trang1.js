// NEW - 3.246.0: BÁO CÁO TOÀN DIỆN KHU VỰC (bản 2) — trang bìa kiêm tổng quan, đầu trang và chân trang.
import { M, KHO, R } from './ve.js';
import { ngayVN, thu, mang, ddmm } from './khoi.js';
export function dauBao(g, { ten_kv, ngay, chot, tieu_de, mot_cau, tuan }) {
  const x = KHO.le; let y = 34; g.chu('Nón Sơn', x, y + 8, { c: 14, k: 'B', m: M.hong });
  g.chu(tuan ? `Báo cáo tuần ${tuan}, khu vực ${ten_kv}` : 'Báo cáo ngày, khu vực ' + ten_kv, x + R, y + 1, { c: 10.4, k: 'B', a: 'r' }); g.chu(tuan ? `Thứ Hai tới Chủ nhật ${ngayVN(ngay)}` : `${thu(ngay)}, ${ngayVN(ngay)}`, x + R, y + 14, { c: 9.4, m: M.chu2, a: 'r' });
  if (chot) g.chu('Số liệu chốt lúc ' + chot, x, y + 21, { c: 8.8, m: M.chu3 });
  g.hop(x, y + 27, R, 2, M.chu); g.y = y + 41;
  const c = g.ngat(tieu_de, R, 21, 'B').length > 2 ? 17 : 19.5, ds = g.ngat(tieu_de, R, c, 'B').slice(0, 3); ds.forEach((d, i) => g.dong(d, x, g.y + c * 0.92 + i * c * 1.18, { c })); g.y += ds.length * c * 1.18 + 3;
  if (mot_cau) g.y += g.doan(mot_cau, x, g.y, R, { c: 11, m: M.chu2, lh: 1.34 }) + 6;
}
// ý chính bên trái, mục lục bên phải; mục lục ghi số trang nên vẽ ở bước cuối (trả về chỗ đứng)
// chua: chiều cao phải chừa lại dưới ý chính (hình Vì sao) để cả hai nằm gọn trong trang 1; thiếu chỗ thì thu cỡ chữ từng nấc
export function yMuc(g, ds, soMuc, chua = 0) {
  if (g.web) { g.day({ k: 'y', ds: mang(ds).slice(0, 7) }); return null; }
  const wM = 212, k = 14, wY = R - wM - k, x2 = KHO.le + wY + k, y0 = g.y, a = mang(ds).slice(0, 7), cC = [9.6, 9.3, 9.1, 8.9].find((c) => a.reduce((h, s) => h + g.caoDoan(s, wY - 12, { c, lh: 1.33 }) + 3.2, 26) <= g.con() - chua) || 9.6; g.chu('Ý chính', KHO.le, y0 + 10, { c: 11, k: 'B' }); let y = y0 + 18;
  for (const s of a) { g.hop(KHO.le, y + 3.6, 5, 5, M.teal); y += g.doan(s, KHO.le + 12, y, wY - 12, { c: cC, lh: 1.33 }) + 3.2; }
  const hM = 18 + soMuc * 13.2 + 6; g.hop(x2, y0 - 2, wM, hM + 4, M.nen); g.chu('Nội dung', x2 + 9, y0 + 11, { c: 10, k: 'B' });
  const cho = { o: g.o, x: x2 + 9, y: y0 + 18, w: wM - 18 }; g.y = Math.max(y, y0 + hM + 4) + 8; return cho;
}
export function vietMuc(g, cho) { const cu = g.o; g.o = cho.o; g.muc.forEach(([n, t, tg], i) => { const y = cho.y + i * 13.2 + 9.4; g.chu(String(n), cho.x + 10, y, { c: 9, k: 'S', m: M.teal, a: 'r' }); g.chuVua(t, cho.x + 16, y, cho.w - 34, { c: 9 }); g.chu(String(tg), cho.x + cho.w, y, { c: 9, k: 'S', m: M.chu2, a: 'r' }); }); g.o = cu; }
export const chanTrang = ({ ten_kv, ngay, tuan }) => (g, i, n) => {
  g.chu('Nón Sơn', KHO.le, KHO.cao - 20, { c: 8.8, k: 'B', m: M.hong }); g.chu('Tài liệu nội bộ', KHO.le + 44, KHO.cao - 20, { c: 8.8, m: M.chu3 }); g.chu(`Trang ${i} / ${n}`, KHO.le + R, KHO.cao - 20, { c: 8.8, m: M.chu2, a: 'r' });
  if (i > 1) {   // đầu trang: tên phần đang đọc, không lặp tiêu đề báo cáo
    const p = `Khu vực ${ten_kv}, ${tuan ? 'tuần ' + tuan : ngayVN(ngay)}`, w = g.rong(p, 8.8); g.chu(p, KHO.le + R, 30, { c: 8.8, m: M.chu2, a: 'r' }); const tai = g.muc.filter((m) => m[2] === i), truoc = g.muc.filter((m) => m[2] < i).pop(), ds = (tai.length && tai[0][3] <= KHO.tren + 2 ? tai : [truoc, ...tai]).filter(Boolean).map((m) => `${m[0]}. ${m[1]}`);
    let t = ds.join('   |   '); if (g.rong(t, 8.8, 'M') > R - w - 20) t = ds[0]; g.chu(t, KHO.le, 30, { c: 8.8, k: 'M', m: M.teal }); g.ke(KHO.le, 36, KHO.le + R, 36, M.ke, 0.5);
  }
};
