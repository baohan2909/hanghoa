// NEW - 3.250.0: BÁO CÁO KHU VỰC MẪU 3 (mẫu anh Hân duyệt 25/12/2026) — ghép các trang thành một tệp A4 dọc.
// Dùng chung cho máy chủ (Edge bc-b3) và cho bản dựng thử: dungB3(gói số _fn_b3, 'ngay' | 'tuan', PDFDocument, phông, { anh }) → { doc, trang, canh }.
// Mỗi trang một câu hỏi, câu trả lời là tiêu đề. Doanh thu chỉ tính bán tại cửa hàng. Trang nào thiếu số thì bỏ qua, không làm hỏng cả bản.
import { To, X0, W, C, ddmm } from './khung.js';
import { KHO } from './ve.js';
import { dungSo, TEN_KV } from './so_lieu.js';
import * as ban from './trang_ban.js';
import * as hang from './trang_hang.js';
import * as nhom from './trang_nhom.js';
import { dungPT } from './phan_tich.js';
import { dungHQ } from './hieu_qua.js';
import { baoDong, canGoi } from './trang_bao.js';

// NEW - 28/12/2026 (anh Hân đặt tên): bản số liệu tự gửi lúc 0 giờ (kieu 'ngay', 'tuan') tên là "Số liệu chi tiết"; bản có chia sẻ của cửa hàng (kieu 'pt', 'pt_tuan') tên là "Báo cáo ngày", "Báo cáo tuần" khu vực Sài Gòn.
export const MAU = 4;
export { dungPT, dungHQ };
export const laPT = (kieu) => kieu === 'pt' || kieu === 'pt_tuan';   // NEW - 26/12/2026: báo cáo phân tích riêng của TP.HCM
// NEW - 3.265.0 (anh Hân 29/12/2026): tên tệp để khu vực đứng trước, ngắn gọn, vì điện thoại chỉ hiện được đoạn đầu. "Dong Nam Bo - So lieu chi tiet 28-12.pdf"
const TEP_KV = { TAT: 'Toan he thong', HCM: 'Ho Chi Minh', MB: 'Mien Bac', TTN: 'Trung Tay Nguyen', DNB: 'Dong Nam Bo', TNB: 'Tay Nam Bo' }, TEP_KIEU = { ngay: 'So lieu chi tiet', tuan: 'So lieu chi tiet tuan', pt: 'Bao cao ngay', pt_tuan: 'Bao cao tuan', hq: 'Hieu qua cua hang' };
export const laHQ = (kieu) => kieu === 'hq';   // một trang "Cửa hàng nào hiệu quả nhất"; 3.270.0: đủ 5 khu vực, một ngày hoặc một khoảng ngày
export const tenTep = (kv, ngay, kieu, tu) => `${TEP_KV[kv] || kv} - ${TEP_KIEU[kieu] || kieu} ${tu ? `${tu.slice(8, 10)}-${tu.slice(5, 7)} den ` : ''}${ngay.slice(8, 10)}-${ngay.slice(5, 7)}.pdf`;
export { TEN_KV };

const dsTrang = (S) => [['tổng quan', ban.tongQuan], ['báo động', baoDong], ['4 nhóm cửa hàng', nhom.bonNhom], ['cao đặc biệt', nhom.caoDacBiet], ['thấp đặc biệt', nhom.thapDacBiet], ['hàng chính, hàng sale', ban.canDoi], ['giá trị', ban.giaTri], ...(S.TAT ? [['từng cửa hàng', ban.moiCh]] : [['đã mở sale', ban.daMo], ['chưa mở sale', ban.chuaMo]]), ['giờ công', ban.gioCong], ['chương trình sale', ban.hieuQuaSale],
  ['bán chạy', hang.banChay], ['size, màu', hang.sizeMau], ['tồn kho', hang.tonKho], ['thiếu mẫu', hang.thieuMau], ['hàng nằm yên', hang.namYen]];

export function maAnh(goi) {   // các mã cần ảnh sản phẩm
  const s = new Set(), t = goi.hang?.top || {}, L = goi.them || {}; for (const k of ['bh_c', 'bh_s', 'nv_c', 'nv_s']) for (const x of t[k] || []) s.add(x.mm); for (const x of goi.hang?.ket || []) s.add(x.mm); for (const x of (goi.ton?.ma_het || []).slice(0, 12)) s.add(x.mm);
  for (const n of [L.lau, L.lau_sale]) for (const k of ['bh', 'nv']) for (const x of n?.[k]?.top || []) s.add(x[0]); const bo = new Set(L.bo_anh || []); return [...s].filter((x) => x && !bo.has(x));
}
export function dungB3(goi, kieu, PDFDocument, phong, { anh = new Map() } = {}) {
  const S = dungSo(goi, kieu), canh = []; for (const x of S.ch) x.makv = S.them.kv_ch?.[x.ma] || S.kv; if (!(S.A.dt > 0) || !(S.B.dt > 0)) throw new Error('Gói số chưa có doanh thu của kỳ báo cáo');
  const ten = `${S.TAT ? '' : 'Khu vực '}${S.tenKv}`, g = new To(PDFDocument, phong, { anh, tieu: `Số liệu chi tiết ${S.TAT ? 'toàn hệ thống' : `khu vực ${S.tenKv}`} ${S.NGAY ? 'ngày' : 'tuần'} ${ddmm(S.D)}/${S.D.slice(0, 4)}`, kieu: `Số liệu chi tiết ${S.NGAY ? 'ngày' : 'tuần'}`, noi: `${ten}, ${S.ngayChu}` });
  for (const [t, f] of dsTrang(S)) { const n = g.tr.length, o0 = g.o0, dai = g.o.length; try { f(g, S); if (g.y > 812) canh.push(`Trang ${g.tr.length} (${t}) tràn ${Math.round(g.y - 806)} điểm`); } catch (e) { canh.push(`Trang ${t} không vẽ được: ${String(e?.message || e).slice(0, 160)}`); g.tr.length = n; g.o = g.tr[n - 1]; g.o.length = dai; g.o0 = o0; } }
  const chan = (o, i, n) => { o.chu('Doanh thu bán tại cửa hàng, gồm hàng chính và hàng sale. Đơn vị tiền: nghìn đồng.', X0, KHO.cao - 20, { c: 8, m: C.chu3 }); o.chu(`Trang ${i}/${n}`, X0 + W, KHO.cao - 20, { c: 8, m: C.chu3, a: 'r' }); };
  return { doc: g.ghi(chan), trang: g.tr.length, canh: [...canh, ...g.canh] };
}
// tệp riêng để cầm đi gọi: bảng báo động toàn hệ thống, rồi từng khu vực gồm trang báo động và danh sách cần gọi. gois = { TAT, MB, … } các gói số cùng một ngày
export function dungGoi(gois, PDFDocument, phong) {
  const canh = [], ds = ['TAT', 'HCM', 'MB', 'TTN', 'DNB', 'TNB'].filter((k) => gois[k]).map((k) => { const S = dungSo(gois[k], 'ngay'); for (const x of S.ch) x.makv = S.them.kv_ch?.[x.ma] || S.kv; return S; }), D = ds[0].D;
  const g = new To(PDFDocument, phong, { anh: new Map(), tieu: `Danh sách cần gọi ${ddmm(D)}/${D.slice(0, 4)}`, kieu: 'Danh sách cần gọi', noi: '' });
  for (const S of ds) { g.noi = `${S.TAT ? '' : 'Khu vực '}${S.tenKv}, ${S.ngayChu}`; for (const f of [baoDong, canGoi]) { f(g, S); if (g.y > 812) canh.push(`${S.kv} tràn ${Math.round(g.y - 806)} điểm`); } }
  const chan = (o, i, n) => { o.chu('Doanh thu bán tại cửa hàng, gồm hàng chính và hàng sale. Đơn vị tiền: nghìn đồng.', X0, KHO.cao - 20, { c: 8, m: C.chu3 }); o.chu(`Trang ${i}/${n}`, X0 + W, KHO.cao - 20, { c: 8, m: C.chu3, a: 'r' }); };
  return { doc: g.ghi(chan), trang: g.tr.length, canh: [...canh, ...g.canh] };
}
