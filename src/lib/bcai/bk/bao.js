// NEW - 3.246.0: BÁO CÁO TOÀN DIỆN KHU VỰC (bản 2) — ráp 12 phần thành tài liệu PDF.
import { Giay } from './ve.js';
import { chuong, ghi } from './khoi.js';
import { dauBao, chanTrang, vietMuc } from './trang1.js';
import { phanTong, phanTong2 } from './phan_tong.js';
import { phanCh, phanSale, phanDoi } from './phan_dh.js';
import { phanHang, phanTon } from './phan_hang.js';
import { phanOnline, phanGu, phanLuan, phanCong, phanNgoai, phanDeXuat } from './phan_khac.js';
export const PHONG_BK = { R: 'BeVietnamPro-Regular.ttf', M: 'BeVietnamPro-Medium.ttf', S: 'BeVietnamPro-SemiBold.ttf', B: 'BeVietnamPro-Bold.ttf' };
// THỨ TỰ CÁC PHẦN: đổi chỗ, thêm, bớt ở đây; số phần và mục lục tự sinh. co = khóa trong gói bk phải có thì phần mới hiện
export const THU_TU = [
  { k: 'tong', ten: 'Tổng quan khu vực', co: ['tong'], ve: phanTong, tiep: phanTong2 },
  { k: 'ch', ten: 'Doanh thu và tăng trưởng từng cửa hàng', co: ['ch'], ve: phanCh },
  { k: 'sale', ten: 'Chương trình sale tại cửa hàng', co: ['sale'], ve: phanSale },
  { k: 'doi', ten: 'Đội sale tại cửa hàng', co: ['doi'], ve: phanDoi },
  { k: 'online', ten: 'Bán online và livestream', co: ['online'], ve: phanOnline },
  { k: 'hang', ten: 'Hàng hóa và sản phẩm bán chạy', co: ['hang'], ve: phanHang },
  { k: 'gu', ten: 'Khách hàng ưa chuộng: màu, size, dòng', co: ['gu'], ve: phanGu },
  { k: 'ton', ten: 'Tồn kho và phân bổ', co: ['ton'], ve: phanTon },
  { k: 'luan', ten: 'Luân chuyển hàng hóa', co: ['luan'], ve: phanLuan },
  { k: 'cong', ten: 'Giờ công và nhân sự', co: ['cong'], ve: phanCong },
  { k: 'ngoai', ten: 'Tác động bên ngoài', co: ['ngoai'], ve: phanNgoai },
  { k: 'de_xuat', bao: 1, ve: phanDeXuat },   // lấy từ lời người viết, không cần gói số
];
// mọi mã hàng có trong gói và trong đề xuất, để nơi gọi lấy ảnh một lượt
export function maAnh(goi, bc) { const s = new Set(), di = (o) => { if (Array.isArray(o)) o.forEach(di); else if (o && typeof o === 'object') { if (typeof o.mm === 'string') s.add(o.mm); Object.values(o).forEach((v) => { if (v && typeof v === 'object') di(v); }); } }; di(goi?.bk); (bc?.de_xuat || []).forEach((v) => (v?.sp || []).forEach((m) => s.add(m))); return [...s]; }
export const laBan2 = (goi, bc) => Number(bc?.v) === 2 && !!goi?.bk;
const gioVN = (iso) => { const d = new Date(new Date(iso).getTime() + 7 * 3600e3); if (Number.isNaN(d.getTime())) return ''; const s = d.toISOString(); return `${s.slice(11, 16)} ngày ${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}`; };
// phông không có dấu mũi tên: “192 → 283 giờ” đổi thành “từ 192 lên 283 giờ”
const soVN = (t) => Number(t.replace(/\./g, '').replace(',', '.'));
const boMui = (o) => (typeof o === 'string' ? (o.includes('→') ? o.replace(/(từ )?(\d[\d.]*(?:,\d+)?)( [^\d→,;.]+?)? → (\d[\d.]*(?:,\d+)?)/g, (z, t, a, dv, b) => `từ ${a}${dv || ''} ${soVN(b) >= soVN(a) ? 'lên' : 'còn'} ${b}`).replace(/\s*→\s*/g, ' tới ') : o) : Array.isArray(o) ? o.map(boMui) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, boMui(v)])) : o);
// gói số + lời → những thứ mọi bản vẽ cần: số đã làm sạch, phần nào có, đầu trang
export function soan({ goi, bao_cao, ten_kv }) {
  const bk = boMui(goi.bk || {}), bc = { nhan: {}, ket: {}, ...boMui(bao_cao || {}) }, ngay = bk.tong?.ngay || goi.dh?.den, tk = ten_kv || bk.tong?.ten_kv || '', tuan = bk.tuan ? bk.tuan.nhan?.nay || 'này' : '';
  const thieu = (p) => (p.co || []).some((k) => bk._thieu && k in bk._thieu), coSoLieu = (p) => p.bao || p.co.some((k) => bk[k] && Object.keys(bk[k]).length);
  const co = THU_TU.filter((p) => (p.bao ? (bc.de_xuat || []).length || (bc.nhin_lai || []).length : coSoLieu(p) || thieu(p)));
  return { bk, bc, co, coSoLieu, ngay, tuan, tk, ngayBc: String(ngay || '').slice(8, 10), dau: { ten_kv: tk, ngay, chot: goi.chot_luc ? gioVN(goi.chot_luc) : '', tieu_de: bc.tieu_de || `Tình hình khu vực ${tk}`, mot_cau: bc.mot_cau, tuan } };
}
// chạy lần lượt các phần trên một "tờ giấy" (trang in hoặc web); một phần hỏng không làm mất cả báo cáo
export function chay(g, { bk, bc, co, coSoLieu }, baoLoi) {
  let cho = null; g.soPhan = Object.fromEntries(co.map((p, i) => [p.k, i + 1]));
  co.forEach((p, i) => { if (!coSoLieu(p)) { chuong(g, i + 1, p.ten, { can: 90 }); ghi(g, 'Chưa lấy được số liệu của phần này.'); g.y += 6; return; } for (const f of [p.ve, p.tiep]) if (f) { try { const r = f(g, bk, bc, i + 1, co.length); if (r?.o) cho = r; } catch (e) { baoLoi?.(p.k, e); } } });
  return cho;
}
// { goi, bao_cao, ten_kv }, PDFDocument, phong: { R, M, S, B }, anh: Map → { doc (pdfkit, chưa end), trang }
export function dungBk(vao, PDFDocument, phong, { anh, baoLoi } = {}) {
  const s = soan(vao), g = new Giay(PDFDocument, phong, { anh, tieu: s.bc.tieu_de || `Báo cáo khu vực ${s.tk}`, nho: `Báo cáo khu vực ${s.tk} ngày ${s.ngay}` });
  g.ngayBc = s.ngayBc; g.tuan = s.bk.tuan || null; dauBao(g, s.dau); const cho = chay(g, s, baoLoi); if (cho) vietMuc(g, cho);
  return { doc: g.ghi(chanTrang({ ten_kv: s.tk, ngay: s.ngay, tuan: s.tuan })), trang: g.tr.length, canh: g.canh };
}
