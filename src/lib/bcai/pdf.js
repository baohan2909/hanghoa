// NEW - 3.243.0: BÁO CÁO AI — phần lõi 4/4: dựng tài liệu A4 trình Tổng Giám đốc (docDefinition của pdfmake, dữ liệu thuần).
// lapTaiLieu({ goi, bao_cao, thong_tin }, dan) → doc. thong_tin = { nguon, mo_hinh, xong_luc, ten_kv }
//   dan(doc) = hàm của nơi gọi, chạy bộ dàn trang của pdfmake (không vẽ). Lượt 1 đo chiều cao thật của từng hàng trên một trang giấy dài vô tận,
//   lượt 2 co giãn các hình để mỗi trang đầy vừa phải, không để trống nửa trang. Không truyền dan thì dựng một lượt.
// Lưới trang: cột lề 106pt (số chính, tên hình, nhãn căn cứ / giả thuyết) + cột chính 384pt (lời văn ~70 ký tự / dòng).
// Trang đầu có 3 bố cục theo kieu_bc; các trang sau ghép khối theo nội dung AI chọn, không theo khuôn cố định.
import { goiDh, n0, coSo, so, soCd, tien, ddmm, ngayVN, kyChu, chuPt, ptLech, dauSo, dinhDang, oSo, soTrangDau, tenGon, timCh, tachDam, tenNguon, TEN_KIEU, TEN_LOAI, TEN_TIN, TEN_KQ, TEN_XEP, CHI_SO } from './du_lieu.js';
import { M, PHONG, rongChu, ngat, coSvg } from './ve_goc.js';
import { ve, tieuBd, hepDuoc, coDuLieu, layTop } from './ve.js';
import { chuan, chuanGoi } from './chuan.js';

export const KHO = { rong: 595.28, cao: 841.89, le: 44, tren: 58, duoi: 50 };
const R = KHO.rong - KHO.le * 2, LE = 106, KE = 17, CH = R - LE - KE, CO = 8.6;
const CAO_TRANG = KHO.cao - KHO.tren - KHO.duoi;
const MAU_KIEU = { chuyen_de: '#1E5F63', canh_bao: '#8E1F28', co_hoi: '#17603C', doi_chieu: '#14213A', tuan: '#14213A', diem_tin: '#1E5F63' };
const TH = 10.2, LH = 1.14;                                   // chữ thân

/* ---------- phần tử nhỏ ---------- */
const chay = (chu, them = {}) => tachDam(chu).map((x) => ({ text: x.t, ...(x.b ? { bold: true } : {}), ...them }));
const vanBan = (chu, o = {}) => ({ text: chay(chu), fontSize: TH, lineHeight: LH, color: M.chu, ...o });
const ke = (r = R, w = 0.7, m = '#CBD2D9', margin = [0, 0, 0, 0]) => ({ canvas: [{ type: 'line', x1: 0, y1: 0, x2: r, y2: 0, lineWidth: w, lineColor: m }], margin });
const hinh = (s, margin = [0, 0, 0, 0]) => ({ svg: s.svg || s, margin, ...(s.i != null ? { _ih: s.i } : {}) });
// vẽ hình qua bộ đếm: st.cao[i] = chiều cao do lượt dàn trang quyết định; st.h[i] = chiều cao đã vẽ + giới hạn co giãn
const CO_DINH = new Set(['lech_ch', 'co_cau', 'nhom_ch', 'top_chinh', 'top_sale', 'khach_ly_do']);
function veH(st, loai, goi, o, gian = 1.32) {
  const i = st.h.length, cao = st.cao[i] ?? o.cao, s = ve(loai, goi, { ...o, cao });
  if (!s) return null;
  const h = coSvg(s).cao; st.h.push({ cao: h, min: CO_DINH.has(loai) ? h : Math.max(112, h * 0.78), max: CO_DINH.has(loai) ? h : h * gian });
  return { svg: s, i };
}
const hai = (a, b, { wa = LE, k = KE, margin = [0, 0, 0, 0], lien = true, ...o } = {}) => ({ columns: [{ width: wa, stack: [a].flat().filter(Boolean) }, { width: '*', stack: [b].flat().filter(Boolean) }], columnGap: k, margin, ...(lien ? { unbreakable: true } : {}), ...o });
const dongChu = (chu, r, c, b) => String(chu || '').split('\n').reduce((s, d) => s + Math.max(1, ngat(d.replace(/\*\*/g, ''), r, c, b, 999).length), 0);
const caoChu = (chu, r, c = TH, lh = LH, b = false) => dongChu(chu, r, c, b) * c * 1.265 * lh;   // chiều cao thật của đoạn chữ (đo theo phông)
// ký hiệu nhãn: vuông đặc = có căn cứ, vuông rỗng = giả thuyết (nhận ra khi in trắng đen)
const nhanLoai = (loai, tin, o = {}) => ({ stack: [{ columnGap: 0, columns: [{ width: 11, canvas: [loai === 'gia_thuyet' ? { type: 'rect', x: 0.6, y: 2.6, w: 6.4, h: 6.4, lineWidth: 1.2, lineColor: M.vangDam } : { type: 'rect', x: 0, y: 2, w: 7.6, h: 7.6, color: M.teal }] }, { width: '*', text: TEN_LOAI[loai], fontSize: 9, bold: true, color: loai === 'gia_thuyet' ? M.vangDam : M.teal }] }, tin ? { text: TEN_TIN[tin], fontSize: 8.4, color: M.chu3, margin: [11, 1, 0, 0] } : null].filter(Boolean), ...o });
// bề rộng nhỏ nhất vẫn giữ nguyên số dòng → các dòng dài gần bằng nhau, không rớt một chữ xuống dòng cuối
export function canDong(t, r, c, b = true) { const n = ngat(t, r, c, b, 99).length; if (n < 2) return r; let a = r * 0.5, z = r; for (let i = 0; i < 9; i++) { const g = (a + z) / 2; if (ngat(t, g, c, b, 99).length <= n) z = g; else a = g; } return Math.min(r, z * 1.02 + 3); }
const mauLech = (v, nguoc, trung) => (trung || v == null || Math.abs(v) < 0.5 ? M.chu2 : (nguoc ? v < 0 : v > 0) ? M.xanhDam : M.doDam);

/* ---------- số ---------- */
const dvNgan = (d) => ({ 'triệu đồng': 'triệu', 'nghìn đồng': 'nghìn', 'tỷ đồng': 'tỷ' }[d] || d);
function oDung(x) {   // ô số xếp dọc ở cột lề trang đầu
  return { margin: [0, 0, 0, 11], stack: [ke(LE, 0.7, '#AEB7C1', [0, 0, 0, 5]), { text: x.ten, fontSize: 8.8, color: M.chu2, lineHeight: 1 },
    { text: [{ text: x.so, fontSize: 21, bold: true, color: M.chu }, { text: x.dv === '%' ? '%' : ' ' + dvNgan(x.dv), fontSize: 8.8, color: M.chu2 }], lineHeight: 1, margin: [0, 1, 0, 1] },
    x.moc ? { text: [{ text: chuPt(x.moc.pt), bold: true, color: mauLech(x.moc.pt, x.moc.nguoc, x.moc.trung) }, { text: ` so với ${x.moc.ten}, ${x.moc.chu.replace(/ /g, '\u00a0')}`, color: M.chu2 }], fontSize: 8.4, lineHeight: 1.05 } : null, x.ghi ? { text: x.ghi, fontSize: 8.2, color: M.chu3, lineHeight: 1.05, margin: [0, 1, 0, 0] } : null].filter(Boolean) };
}
function daiSo(ds, { co = 19, margin = [0, 0, 0, 0], ke: vien = true } = {}) {   // dải số ngang, ngăn bằng vạch đứng
  // ba hàng riêng (tên, số, so sánh) để các số luôn thẳng hàng dù tên dài ngắn khác nhau
  const w = R / ds.length - 14.5, haiD = ds.some((x) => ngat(x.ten, w, 8.8, false, 9).length > 1);
  const hang = [ds.map((x) => ({ text: haiD && ngat(x.ten, w, 8.8, false, 9).length < 2 ? '\n' + x.ten : x.ten, fontSize: 8.8, color: M.chu2, lineHeight: 1 })),
    ds.map((x) => ({ text: [{ text: x.so, fontSize: co, bold: true, color: M.chu }, { text: x.dv === '%' ? '%' : ' ' + dvNgan(x.dv), fontSize: 8.6, color: M.chu2 }], lineHeight: 1 })),
    ds.map((x) => (x.moc ? { text: [{ text: chuPt(x.moc.pt), bold: true, color: mauLech(x.moc.pt, x.moc.nguoc, x.moc.trung) }, { text: ' so với ' + x.moc.chu.replace(/ /g, '\u00a0'), color: M.chu2 }], fontSize: 8.4, lineHeight: 1.05 } : { text: ' ', fontSize: 8.4 }))];
  const cung = [...new Set(ds.map((x) => x.moc?.ten).filter(Boolean))], ghi = ds.filter((x) => x.ghi).map((x) => `${x.so} ${dvNgan(x.dv)} ${x.ghi}`);
  return { margin, unbreakable: true, stack: [{ table: { widths: ds.map(() => '*'), body: hang }, layout: { hLineWidth: (i) => (vien && (i === 0 || i === 3) ? 0.8 : 0), hLineColor: () => '#AEB7C1', vLineWidth: (i, n) => (i === 0 || i === n.table.widths.length ? 0 : 0.6), vLineColor: () => '#CBD2D9', paddingLeft: (i) => (i ? 9 : 0), paddingRight: () => 6, paddingTop: (i) => (i === 0 ? 7 : 1.5), paddingBottom: (i) => (i === 2 ? 7 : 0) } },
    cung.length === 1 ? { text: `So sánh với ${cung[0] === 'trung bình cùng thứ' ? 'trung bình 4 tuần cùng thứ' : cung[0]}`, fontSize: 8.2, color: M.chu3, margin: [0, 3, 0, 0] } : null, ...ghi.map((t) => ({ text: t, fontSize: 8.2, color: M.chu2, margin: [0, 2, 0, 0] }))].filter(Boolean) };
}

/* ---------- bảng ---------- */
const BANG = { hLineWidth: (i, n) => (i === 0 ? 0 : i === 1 ? 0.9 : i === n.table.body.length ? 0.7 : 0.4), hLineColor: (i) => (i === 1 ? M.chu : '#DDE2E7'), vLineWidth: () => 0, paddingLeft: (i) => (i ? 4 : 0), paddingRight: (i, n) => (i === n.table.widths.length - 1 ? 0 : 4), paddingTop: () => 3.6, paddingBottom: () => 3.6 };
const COT = {   // ten, rộng, canh, hàm vẽ ô
  xep: ['Xếp loại', 62, 'left', (c) => ({ text: TEN_XEP[c.xep] || '—', bold: c.xep !== 'thuong', color: c.xep === 'tot' ? M.xanhDam : c.xep === 'bao_dong' ? M.doDam : M.chu2 })],
  dt: ['Doanh thu, triệu', 52, 'right', (c) => soCd(n0(c.dt) / 1e6)], dt_doi: ['Đội sale, triệu', 48, 'right', (c) => (n0(c.dt_doi) > 0 ? soCd(c.dt_doi / 1e6) : '—')], dt_onl: ['TikTok cửa hàng, triệu', 58, 'right', (c) => (n0(c.dt_onl) > 0 ? soCd(c.dt_onl / 1e6) : '—')], dt_diem: ['Cửa hàng và đội sale, triệu', 62, 'right', (c) => soCd((c.dt_diem ?? n0(c.dt) + n0(c.dt_doi)) / 1e6)], doi: ['Đội sale', 60, 'left', (c) => c.doi || '—'],
  dt_moc: ['Trung bình cùng thứ, triệu', 60, 'right', (c) => soCd(n0(c.dt_moc) / 1e6)], dt_truoc: ['Kỳ trước, triệu', 50, 'right', (c) => soCd(n0(c.dt_truoc) / 1e6)], dt_tb7: ['Trung bình 7 ngày, triệu', 60, 'right', (c) => soCd(n0(c.dt_tb7) / 1e6)], dt_t11: ['Trung bình tháng 11, triệu', 62, 'right', (c) => soCd(n0(c.dt_t11) / 1e6)],
  lech: ['Chênh lệch, triệu', 54, 'right', (c) => ({ text: dauSo(n0(c.dt) - n0(c.dt_moc), (v) => soCd(v / 1e6)), color: mauLech(c.dt - c.dt_moc), bold: true })],
  lech_pt: ['So với trung bình', 58, 'center', (c) => { const v = ptLech(c.dt, c.dt_moc); return { text: chuPt(v), color: mauLech(v), bold: true }; }],
  don: ['Đơn', 32, 'center', (c) => so(c.don)], sl: ['Sản phẩm', 42, 'center', (c) => so(c.sl)], gtd: ['Nghìn mỗi đơn', 48, 'right', (c) => so(n0(c.gtd) / 1e3)], spd: ['Sản phẩm mỗi đơn', 50, 'center', (c) => soCd(c.spd, 2)],
  gio: ['Giờ công', 40, 'center', (c) => soCd(c.gio)], gio_moc: ['Giờ công trung bình', 50, 'center', (c) => soCd(c.gio_moc)], gio_xua: ['Giờ công trước đây', 50, 'center', (c) => soCd(c.gio_xua)],
  gio_lech: ['Giờ công chênh lệch', 50, 'center', (c) => ({ text: dauSo(c.gio_lech, (v) => soCd(v)), color: mauLech(c.gio_lech, true), bold: true })],
  nv: ['Người', 34, 'center', (c) => so(c.nv)], nv_moc: ['Người, trung bình', 48, 'center', (c) => so(c.nv_moc, 1)], dt_gio: ['Nghìn mỗi giờ công', 54, 'right', (c) => so(n0(c.dt_gio) / 1e3)], dt_gio_moc: ['Nghìn mỗi giờ công, trung bình', 62, 'right', (c) => so(n0(c.dt_gio_moc) / 1e3)],
  bh_pt: ['Mũ bảo hiểm', 44, 'center', (c) => so(c.bh_pt) + '%'], sale_pt: ['Doanh thu sale', 46, 'center', (c) => so(c.sale_pt) + '%'], sale_sl_pt: ['Sản phẩm sale', 48, 'center', (c) => so(c.sale_sl_pt) + '%'],
  het: ['Mã hết hàng', 42, 'center', (c) => so(c.het)], phien: ['Lượt khách', 40, 'center', (c) => so(c.phien)], mua: ['Khách mua', 40, 'center', (c) => so(c.mua)],
  ly_do: ['Lý do chính', '*', 'left', (c) => ({ text: (c.ly_do || []).map((x) => x?.chu).find(Boolean) || '—', fontSize: 8.4, color: M.chu2 })],
  sp14: ['14 ngày', 58, 'left', (c) => vet(c.sp14)],
};
function vet(ds, w = 54, h = 12) {   // đường nhỏ 14 ngày (canvas nhẹ hơn svg)
  const a = (ds || []).map(n0); if (a.length < 3) return '—'; const mx = Math.max(...a, 1);
  const p = a.map((v, i) => ({ x: (i * (w - 4)) / (a.length - 1), y: h - 1 - (v / mx) * (h - 3) }));
  return { canvas: [{ type: 'polyline', lineWidth: 1, lineColor: M.teal, points: p }, { type: 'ellipse', x: p[p.length - 1].x, y: p[p.length - 1].y, r1: 1.8, r2: 1.8, color: M.hong }], margin: [0, 1, 0, 0] };
}
const dauBang = (cot) => cot.map(([t, , a]) => ({ text: t, fontSize: 8.4, bold: true, color: M.chu2, alignment: a, lineHeight: 1 }));
function bangKhung(cot, dong, { co = 9.2, margin = [0, 0, 0, 0] } = {}) {
  const o = (v, a) => (v && typeof v === 'object' ? { alignment: a, ...v } : { text: v == null || v === '' ? '—' : String(v), alignment: a });
  return { margin, fontSize: co, color: M.chu, lineHeight: 1.02, table: { headerRows: 1, dontBreakRows: true, keepWithHeaderRows: 2, widths: cot.map((c) => c[1]), body: [dauBang(cot), ...dong.map((r) => r.map((v, i) => o(v, cot[i][2])))] }, layout: BANG };
}
export function dongBangCh(goi, k) {
  const ch = goiDh(goi).ch || [];
  if (k.ds.length) return k.ds.map((m) => ch.find((c) => c.ma === m)).filter(Boolean);
  return ch.slice(0, k.n);
}
const COT_MAC = { ch: ['xep', 'dt', 'lech_pt', 'gio', 'dt_gio', 'sp14'], ch_xep: ['xep', 'dt', 'lech_pt', 'ly_do'] };   // hiện nhóm và lý do, không xếp hạng theo điểm
export const cotBangCh = (k) => (k.cot.length ? k.cot : COT_MAC[k.loai] || COT_MAC.ch);
// bảng nhân sự: có chỉ định cửa hàng → người làm trong ngày của cửa hàng đó; không → những người làm liền nhiều ngày cần được nghỉ
// (doanh thu theo từng người chỉ là ước tính nên không đưa vào bảng, không xếp hạng cá nhân)
export function bangNs(goi, k) {
  const ns = goi?.ns || {}, ten = (m) => ns.nv?.[m]?.t || m || '—', ch = Array.isArray(ns.ch) ? ns.ch.filter(Boolean) : [], tenCh = (m) => tenGon(timCh(goi, m)?.ten || ch.find((c) => c.ma === m)?.ten || m);
  const chon = ch.filter((c) => k.ds.includes(c.ma));
  if (chon.length) return { cot: [['Nhân sự', 't'], ['Cửa hàng', 't'], ['Thuộc', 't'], ['Giờ công', 'g'], ['Giờ chờ duyệt', 'g']], dong: chon.flatMap((c) => (Array.isArray(c.ns) ? c.ns : []).map((x) => [ten(x.m), tenCh(c.ma), x.d ? 'Đội sale' : 'Cửa hàng', soCd(x.g), n0(x.gc) > 0 ? soCd(x.gc) : '—'])).slice(0, Math.max(k.n, 16)) };
  return { cot: [['Nhân sự', 't'], ['Cửa hàng', 't'], ['Số ngày làm liền', 'g'], ['Giờ công mỗi ngày', 'g'], ['Ngày làm trong 30 ngày', 'g']], dong: (ns.nguoi?.can_nghi || []).filter(Boolean).slice(0, k.n).map((x) => [ten(x.m), tenCh(x.ma), x.chuoi >= 120 ? 'từ 120' : so(x.chuoi), soCd(x.tb), so(x.n30)]) };
}
function khoiBang(goi, k) {
  const tieu = k.tieu ? { text: k.tieu, fontSize: 10.4, bold: true, color: M.chu, margin: [0, 0, 0, 5], lineHeight: 1.05 } : null;
  let b;
  if (k.k === 'bang_rieng') {
    const laSo = k.cot.map((_, i) => k.dong.every((r) => typeof r[i] === 'number' || /^[−+-]?[\d.,]+\s*(%|triệu|tỷ|nghìn|giờ|đơn|tr)?$|^—$/.test(String(r[i]))));
    const cot = k.cot.map((t, i) => [t, i === 0 ? '*' : 'auto', i === 0 || !laSo[i] ? 'left' : 'right']);
    b = bangKhung(cot, k.dong.map((r) => r.map((v) => (typeof v === 'number' ? so(v, Number.isInteger(v) ? 0 : 1) : { text: chay(v) }))));
    const w0 = Math.max(92, Math.min(190, Math.max(...k.dong.map((r) => rongChu(r[0], 9.2)), rongChu(k.cot[0], 8.4, true)) + 8));
    // bảng nhiều cột: mỗi cột đủ chỗ cho nội dung dài nhất, phần còn dư chia đều
    const can = k.cot.map((t, i) => Math.max(...String(t).split(' ').map((z) => rongChu(z, 8.4, true)), Math.min(rongChu(t, 8.4, true), 74), ...k.dong.map((r) => rongChu(typeof r[i] === 'number' ? so(r[i], 1) : String(r[i]).replace(/\*\*/g, ''), 9.2, /\*\*/.test(String(r[i]))))) * 1.02 + 2), du = R - 8 * (k.cot.length - 1) - can.reduce((s, x) => s + x, 0);
    b.table.widths = k.cot.length > 4 && du >= 0 ? can.map((x) => x + du / k.cot.length) : k.cot.length <= 4 ? cot.map((c, i) => (i === 0 ? '*' : laSo[i] ? 78 : '*')) : cot.map((c, i) => (i === 0 ? w0 : !laSo[i] ? '*' : 74));
    return { tieu, b, phu: k.nguon ? { text: 'Nguồn: ' + k.nguon, fontSize: 8.2, color: M.chu3, margin: [0, 4, 0, 0] } : null };
  }
  if (k.loai === 'ch' || k.loai === 'ch_xep') {
    const cot = cotBangCh(k).map((c) => COT[c]).filter(Boolean), ds = dongBangCh(goi, k);
    b = bangKhung([['Cửa hàng', '*', 'left'], ...cot], ds.map((c) => [tenGon(c.ten), ...cot.map((x) => x[3](c))]));
    if (cot.some((x) => x[1] === '*')) b.table.widths = [118, ...cot.map((x) => x[1])];
  } else if (k.loai === 'sp_chinh' || k.loai === 'sp_sale') {
    const ds = layTop(goi, k.loai === 'sp_sale' ? 'sale' : 'chinh').slice(0, k.n);
    b = bangKhung([['Sản phẩm', '*', 'left'], ['Số lượng', 50, 'center'], ['Doanh thu, triệu', 62, 'right'], ['Giá bán bình quân, nghìn', 78, 'right'], ...(ds.some((x) => x.so_ch) ? [['Cửa hàng bán', 56, 'center']] : [])], ds.map((x) => [{ text: [x.ten && x.ten !== x.ma ? x.ten + '  ' : '', { text: x.ma, color: M.chu2 }] }, so(x.sl), soCd(x.dt / 1e6), so(n0(x.gia) / 1e3), ...(ds.some((q) => q.so_ch) ? [so(x.so_ch)] : [])]));
  } else {
    const x = bangNs(goi, k);
    b = bangKhung(x.cot.map(([t, a], i) => [t, i === 0 ? '*' : i === 1 ? 126 : 66, a === 't' ? 'left' : 'center']), x.dong);
  }
  return { tieu, b, phu: null };
}

/* ---------- từng khối của phần thân ---------- */
const KC = 13;   // khoảng cách giữa các khối
const RONG_HET = new Set(['dt_ngay', 'quay_doi', 'ma_tran', 'nhom_ch', 'co_cau']);   // hình cần trọn bề ngang
const tieuHinh = (k, goi, r) => ({ stack: [{ text: tieuBd(k, goi), fontSize: 10.4, bold: true, color: M.chu, lineHeight: 1.05 }, k.chu ? { text: chay(k.chu), fontSize: 9.2, color: M.chu2, lineHeight: 1.08, margin: [0, 4, 0, 0] } : null].filter(Boolean), ...(r ? { width: r } : {}) });

function khoiHinh(k, goi, st) {
  if (RONG_HET.has(k.loai)) { const s = veH(st, k.loai, goi, { rong: R, co: CO, ts: k.ts }); return s && { unbreakable: true, margin: [0, 0, 0, KC], stack: [{ ...tieuHinh(k, goi), margin: [0, 0, 0, 6] }, hinh(s)] }; }
  const s = veH(st, k.loai, goi, { rong: CH, co: CO, ts: k.ts }); return s && hai(tieuHinh(k, goi), hinh(s), { margin: [0, 0, 0, KC] });
}
// hình nửa trang + lời đi cặp; trai = hình nằm bên trái
function capHinhLoi(k, loi, goi, trai, st) {
  const rH = 292, rL = R - rH - 19;
  const s = veH(st, k.loai, goi, { rong: rH, co: CO, ts: k.ts }); if (!s) return null;
  const a = { width: rH, stack: [{ text: tieuBd(k, goi), fontSize: 10.4, bold: true, lineHeight: 1.05, margin: [0, 0, 0, 5] }, hinh(s), k.chu ? { text: chay(k.chu), fontSize: 9, color: M.chu2, lineHeight: 1.06, margin: [0, 4, 0, 0] } : null].filter(Boolean) };
  const b = { width: rL, stack: loi.map((l, i) => (l.k === 'van' ? vanBan(l.chu, { margin: [0, i ? 6 : 0, 0, 0] }) : khoiNhan(l, true))) };
  return { columns: trai ? [a, b] : [b, a], columnGap: 19, unbreakable: true, margin: [0, 0, 0, KC], _loi: loi.reduce((h, l) => h + (l.k === 'van' ? caoChu(l.chu, rL) + 6 : caoChu(l.chu, rL - 14, 11, 1.08) + 24), 0) };
}
const MAU_MUC = { tot: [M.xanhDam, 'Điểm sáng'], xau: [M.doDam, 'Điểm cần chú ý'], thuong: [M.chu, 'Điểm chính'] };
function khoiNhan(k, hepL) {
  const [m, ten] = MAU_MUC[k.muc] || MAU_MUC.thuong;
  return { unbreakable: true, margin: hepL ? [0, 8, 0, 0] : [0, 2, 0, KC + 2], table: { widths: ['*'], body: [[{ stack: [{ text: ten, fontSize: 8.8, bold: true, color: m, margin: [0, 0, 0, 2] }, { text: chay(k.chu), italics: true, fontSize: hepL ? 11 : 13, lineHeight: 1.08, color: M.chu, margin: [0, 0, hepL ? 0 : Math.max(0, R - 14 - canDong(k.chu.replace(/\*\*/g, ''), R - 24, 13.2, false) - 6), 0] }] }]] },
    layout: { hLineWidth: () => 0, vLineWidth: (i) => (i === 0 ? 3 : 0), vLineColor: () => m, paddingLeft: () => 11, paddingRight: () => 0, paddingTop: () => 1, paddingBottom: () => 1 } };
}
const khoiY = (ds) => ds.map((y, i) => hai(nhanLoai(y.loai, y.tin, { margin: [0, 5, 0, 0] }), [ke(CH, 0.5, '#DDE2E7', [0, 0, 0, 5]), vanBan(y.chu), y.kiem ? { text: [{ text: 'Cách kiểm chứng: ', bold: true }, y.kiem], fontSize: 9.2, color: M.chu2, lineHeight: 1.08, margin: [0, 3, 0, 0] } : null], { margin: [0, 0, 0, i === ds.length - 1 ? KC : 6] }));
function khoiGia(k) {
  const cot = (t, ds) => (ds.length ? { width: '*', stack: [{ text: t, fontSize: 9, bold: true, color: M.vangDam, margin: [0, 0, 0, 2] }, ...ds.map((x) => ({ columnGap: 0, columns: [{ width: 9, text: '–', color: M.chu3 }, { width: '*', text: chay(x) }], fontSize: 9.4, lineHeight: 1.08, margin: [0, 1.5, 0, 1.5] }))] } : null);
  const c2 = [cot('Số liệu ủng hộ', k.ung_ho), cot('Số liệu chưa ủng hộ', k.phan_bac)].filter(Boolean);
  return { unbreakable: true, margin: [0, 2, 0, KC], table: { widths: [LE - 10, '*'], body: [[{ stack: [nhanLoai('gia_thuyet'), { text: 'Chưa phải kết luận, cần kiểm chứng', fontSize: 8.4, color: M.chu2, lineHeight: 1.05, margin: [0, 3, 0, 0] }] },
    { stack: [{ text: chay(k.chu), fontSize: 10.8, italics: true, lineHeight: 1.1 }, c2.length ? { columns: c2, columnGap: 14, margin: [0, 7, 0, 0] } : null, k.kiem ? { text: [{ text: 'Cách kiểm chứng: ', bold: true }, ...chay(k.kiem)], fontSize: 9.4, lineHeight: 1.08, margin: [0, 7, 0, 0] } : null].filter(Boolean) }]] },
    layout: { fillColor: () => '#FBF7EC', hLineWidth: () => 0.9, vLineWidth: (i, n) => (i === 0 || i === n.table.widths.length ? 0.9 : 0), hLineColor: () => M.vang, vLineColor: () => M.vang, hLineStyle: () => ({ dash: { length: 3.5, space: 2.5 } }), vLineStyle: () => ({ dash: { length: 3.5, space: 2.5 } }), paddingLeft: () => 11, paddingRight: () => 11, paddingTop: () => 10, paddingBottom: () => 10 } };
}
function khoiHoSo(k, goi, st) {
  const c = timCh(goi, k.ma); const p = ptLech(c.dt, c.dt_moc);
  const dong = [['Doanh thu cửa hàng', tien(c.dt), p == null ? '' : chuPt(p), mauLech(p)], n0(c.dt_doi) > 0 ? ['Đội sale tại cửa hàng', tien(c.dt_doi), '', M.chu2] : null, n0(c.dt_onl) >= 1e6 ? ['TikTok cửa hàng, tính riêng', tien(c.dt_onl), '', M.chu2] : null, ['Giờ công', soCd(c.gio) + ' giờ', coSo(c.gio_lech) && Math.abs(c.gio_lech) >= 1 ? dauSo(c.gio_lech, (v) => so(v)) + ' giờ' : '', mauLech(c.gio_lech, true)], ['Mỗi giờ công', tien(c.dt_gio), coSo(c.dt_gio_moc) ? chuPt(ptLech(c.dt_gio, c.dt_gio_moc)) : '', mauLech(ptLech(c.dt_gio, c.dt_gio_moc))]].filter(Boolean);
  const s = veH(st, 'ns_ch', goi, { rong: CH, co: CO, ts: { ma_ch: k.ma }, cao: Array.isArray(c.gio14) ? 176 : 118 });
  const mx = c.xep === 'tot' ? M.xanhDam : c.xep === 'bao_dong' ? M.doDam : M.chu2;
  return hai([{ text: tenGon(c.ten), fontSize: 12, bold: true, lineHeight: 1.02 }, c.xep ? { text: TEN_XEP[c.xep], fontSize: 9, bold: true, color: mx, margin: [0, 2, 0, 6] } : null,
    ...dong.map(([a, b, l, m]) => ({ margin: [0, 0, 0, 4], stack: [{ text: a, fontSize: 8.4, color: M.chu2, lineHeight: 1 }, { text: [{ text: b, bold: true, fontSize: 10.4 }, l ? { text: '  ' + l, fontSize: 8.8, bold: true, color: m } : ''], lineHeight: 1.02 }] }))],
  [ke(CH, 0.7, '#AEB7C1', [0, 1, 0, 7]), k.chu ? vanBan(k.chu, { margin: [0, 0, 0, s ? 8 : 0] }) : null, s ? hinh(s) : null], { margin: [0, 2, 0, KC] });
}

// ghép các khối của một phần thành các hàng; trả mảng hàng (hàng đầu được dán với tiêu đề)
function hangCuaPhan(ds, goi, st) {
  const ra = [];
  for (let i = 0; i < ds.length; i++) {
    const k = ds[i];
    if (k.k === 'bd' && hepDuoc(k.loai)) {
      // hình hẹp + 1–2 đoạn lời kế tiếp đủ ngắn → đặt cạnh nhau, đổi bên cho mỗi lần
      const loi = []; let h = 0;
      for (let j = i + 1; j < ds.length && loi.length < 2; j++) { const l = ds[j]; if (l.k !== 'van' && l.k !== 'nhan') break; const c = l.k === 'van' ? caoChu(l.chu, 196) + 6 : caoChu(l.chu, 180, 11, 1.08) + 24; if (h + c > 235) break; h += c; loi.push(l); }
      if (h > 62) { const c = capHinhLoi(k, loi, goi, st.trai, st); if (c) { st.trai = !st.trai; ra.push(c); i += loi.length; continue; } }
    }
    switch (k.k) {
      case 'van': k.chu.split(/\n{1,}/).filter((x) => x.trim()).forEach((d) => ra.push(hai(null, vanBan(d), { margin: [0, 0, 0, 8], lien: caoChu(d, CH) < 90 }))); if (ra.length) ra[ra.length - 1].margin = [0, 0, 0, KC]; break;
      case 'y': ra.push(...khoiY(k.ds)); break;
      case 'so': { const o = k.ds.map((x) => oSo(goi, x)).filter(Boolean); if (o.length) ra.push(daiSo(o, { co: 17, margin: [0, 0, 0, KC] })); break; }
      case 'bd': { const h = khoiHinh(k, goi, st); if (h) ra.push(h); break; }
      case 'bang': case 'bang_rieng': {
        const { tieu, b, phu } = khoiBang(goi, k), n = b.table.body.length;
        const hepB = k.k === 'bang_rieng' && k.cot.length <= 4;
        if (hepB) ra.push(hai([tieu, phu], b, { margin: [0, 0, 0, KC], lien: n < 16 }));
        else ra.push({ stack: [tieu, b, phu].filter(Boolean), margin: [0, 0, 0, KC], unbreakable: n < 18 });
        break;
      }
      case 'ho_so': ra.push(khoiHoSo(k, goi, st)); break;
      case 'gia_thuyet': ra.push(khoiGia(k)); break;
      case 'nhan': ra.push(khoiNhan(k)); break;
      default:
    }
  }
  return ra;
}
const tieuPhan = (t, mau) => ({ stack: [{ canvas: [{ type: 'rect', x: 0, y: 0, w: R, h: 0.8, color: M.chu }, { type: 'rect', x: 0, y: 0, w: LE, h: 3, color: mau }] }, { text: t, fontSize: 15.5, bold: true, lineHeight: 1.02, color: M.chu, margin: [0, 8, R - canDong(t, R - 30, 15.5), 9] }], margin: [0, 9, 0, 0] });
const phan = (t, hang, mau) => (hang.length ? [{ unbreakable: true, stack: [tieuPhan(t, mau), hang[0]] }, ...hang.slice(1)] : []);

/* ---------- trang đầu ---------- */
// hình chủ đạo: AI chỉ định (hinh_chinh) hoặc hình hợp với kiểu báo cáo mà phần thân chưa dùng
const UU_TIEN = { chuyen_de: ['quay_doi', 'dt_ngay', 'vi_sao_cau', 'dt_gio_ngay'], canh_bao: ['lech_ch', 'dt_gio_ngay', 'dt_ngay'], co_hoi: ['ma_tran', 'dt_ngay', 'gio_trong_ngay'], doi_chieu: ['vi_sao_cau', 'co_cau', 'dt_ngay'], tuan: ['dt_ngay', 'quay_doi'], diem_tin: ['vi_sao_cau', 'gio_trong_ngay', 'dt_ngay'] };
export function hinhChinh(bc, goi) {
  const daCo = new Set(bc.phan.flatMap((p) => p.khoi).filter((k) => k.k === 'bd').map((k) => k.loai));
  const h = bc.hinh_chinh; if (h && !daCo.has(h.loai)) return { k: 'bd', ...h };
  const l = [...UU_TIEN[bc.kieu_bc], 'dt_ngay', 'dt_gio_ngay', 'gio_trong_ngay'].find((x) => !daCo.has(x) && coDuLieu(x, goi, {}));
  return l ? { k: 'bd', loai: l, tieu: '', chu: '', ts: {} } : null;
}
const thuongHieu = (tt, dh, kieu, sang) => ({ columns: [{ width: '*', stack: [{ text: 'Nón Sơn', bold: true, fontSize: 13, color: sang ? '#FFFFFF' : M.hong, lineHeight: 1 }, { text: `Phân tích khu vực ${dh.ten_kv || tt.ten_kv || ''}`, fontSize: 9.4, color: sang ? '#F0E3E3' : M.chu2, margin: [0, 2, 0, 0] }] },
  { width: 'auto', stack: [{ text: TEN_KIEU[kieu], fontSize: 10, bold: true, alignment: 'right', color: sang ? '#FFFFFF' : MAU_KIEU[kieu], margin: [0, 2.6, 0, 0] }, { text: kyChu(dh.tu, dh.den), fontSize: 9.4, alignment: 'right', color: sang ? '#F0E3E3' : M.chu2, margin: [0, 2, 0, 0] }] }] });
const coTieu = (t, r) => { for (const c of [27, 25, 23, 21, 19]) if (ngat(t, r, c, true, 99).length <= (c > 22 ? 3 : 4)) return c; return 17; };
const tomTat = (ds, r, goc = true) => ds.map((y, i) => ({ unbreakable: true, margin: [0, 0, 0, 7], columns: [{ width: goc ? 74 : 70, ...nhanLoai(y.loai, null, { margin: [0, i ? 6 : 1, 0, 0] }) }, { width: '*', stack: [i ? ke(r - (goc ? 82 : 78), 0.5, '#DDE2E7', [0, 0, 0, 5]) : null, vanBan(y.chu)].filter(Boolean) }], columnGap: 8 }));

function trangDau(bc, goi, tt, st) {
  const dh = goiDh(goi), kieu = bc.kieu_bc, mau = MAU_KIEU[kieu], h = hinhChinh(bc, goi), soD = soTrangDau(goi, { ...bc, so_dau: bc.so_dau }, 5);
  if (kieu === 'canh_bao' || kieu === 'co_hoi') {   // băng đậm tràn mép, dải số ngang, hình bên trái – tóm tắt bên phải
    const c = coTieu(bc.tieu_de, R - 10);
    const bang = { margin: [-KHO.le, -KHO.tren - 1, -KHO.le, 14], table: { widths: ['*'], body: [[{ fillColor: mau, margin: [KHO.le, 30, KHO.le, 20], stack: [thuongHieu(tt, dh, kieu, true), { text: bc.tieu_de, fontSize: c, bold: true, color: '#FFFFFF', lineHeight: 0.98, margin: [0, 24, R - canDong(bc.tieu_de, R - 10, c), bc.mot_cau ? 9 : 0] }, bc.mot_cau ? { text: chay(bc.mot_cau), fontSize: 11.6, lineHeight: 1.1, color: '#F7EDED', margin: [0, 0, 40, 0] } : null].filter(Boolean) }]] }, layout: { defaultBorder: false, paddingLeft: () => 0, paddingRight: () => 0, paddingTop: () => 0, paddingBottom: () => 0 } };
    const s = h && veH(st, h.loai, goi, { rong: R, co: CO + 0.2, ts: { ...h.ts, ...(h.loai === 'lech_ch' && !h.ts.n ? { n: 6 } : {}) } });
    return [bang, soD.length ? daiSo(soD, { margin: [0, 0, 0, 14], ke: false }) : null, ...tomTat(bc.tom_tat, R), s ? { unbreakable: true, margin: [0, 8, 0, KC], stack: [{ ...tieuHinh(h, goi), margin: [0, 0, 0, 6] }, hinh(s)] } : null];
  }
  const c = coTieu(bc.tieu_de, R);
  const dau = [thuongHieu(tt, dh, kieu), { canvas: [{ type: 'rect', x: 0, y: 0, w: R, h: 2.4, color: mau }], margin: [0, 8, 0, 16] }, { text: bc.tieu_de, fontSize: c, bold: true, lineHeight: 0.98, color: M.chu, margin: [0, 0, R - canDong(bc.tieu_de, R, c), 9] }, bc.mot_cau ? { text: chay(bc.mot_cau), fontSize: 12, lineHeight: 1.12, color: M.chu2, margin: [0, 0, 36, 16] } : null];
  dau[0].margin = [0, -26, 0, 0];
  if (kieu === 'tuan' || kieu === 'diem_tin') {   // dải số ngang, hình trọn bề ngang
    const s = h && veH(st, h.loai, goi, { rong: R, co: CO + 0.2, ts: { ...h.ts, ...(h.loai === 'dt_ngay' && !h.ts.n && kieu === 'tuan' ? { n: 28 } : {}) } });
    return [...dau, soD.length ? daiSo(soD, { margin: [0, 0, 0, 16] }) : null, s ? { unbreakable: true, margin: [0, 0, 0, 14], stack: [{ ...tieuHinh(h, goi), margin: [0, 0, 0, 6] }, hinh(s)] } : null, ...tomTat(bc.tom_tat, R)];
  }
  // chuyên đề, đối chiếu: cột lề mang 5 số chính, cột chính mang hình chủ đạo và tóm tắt
  const s = h && veH(st, h.loai, goi, { rong: CH, co: CO + 0.2, ts: h.ts, cao: CO_DINH.has(h.loai) ? undefined : 200 }, 1.7);
  return [...dau, { columns: [{ width: LE, stack: soD.map(oDung) }, { width: '*', stack: [s ? { margin: [0, 0, 0, 14], stack: [{ ...tieuHinh(h, goi), margin: [0, 0, 0, 5] }, hinh(s)] } : null, ...tomTat(bc.tom_tat, CH, false)].filter(Boolean) }], columnGap: KE }];
}

/* ---------- việc, nhìn lại, giới hạn ---------- */
export function dichViec(v, goi) {   // mô tả thước đo: 'Doanh thu mỗi giờ công tăng, mục tiêu 215 nghìn'
  if (!v.chi_so) return '';
  const f = coSo(v.muc_tieu) ? dinhDang(v.chi_so, v.muc_tieu) : null;
  return `${CHI_SO[v.chi_so][0]} ${v.huong === 'giam' ? 'giảm' : 'tăng'}${f ? `, mục tiêu ${f.chu}` : ''}`;
}
function khoiViec(ds, goi, mau) {
  const hang = ds.map((v, i) => ({ unbreakable: true, margin: [0, 0, 0, 9], stack: [i ? ke(R, 0.5, '#CBD2D9', [0, 0, 0, 8]) : null, { columnGap: 12, columns: [
    { width: 20, text: String(i + 1), fontSize: 19, bold: true, color: mau, lineHeight: 0.9 },
    { width: '*', stack: [{ text: chay(v.viec), fontSize: 10.8, bold: true, lineHeight: 1.08, margin: [0, 0, 325 - canDong(v.viec.replace(/\*\*/g, ''), 322, 10.8), 0] }, v.vi_sao ? { text: chay(v.vi_sao), fontSize: 9.6, color: M.chu2, lineHeight: 1.1, margin: [0, 3, 0, 0] } : null].filter(Boolean) },
    { width: 138, stack: [['Phụ trách', v.ai], ['Hạn', v.han ? ngayVN(v.han) : ''], ['Nơi thực hiện', v.ma_ch ? tenGon(timCh(goi, v.ma_ch)?.ten) : ''], ['Đo bằng', dichViec(v, goi)]].filter((x) => x[1]).map(([a, b]) => ({ text: [{ text: a + ': ', color: M.chu3 }, { text: b, bold: true }], fontSize: 9, lineHeight: 1.08, margin: [0, 0, 0, 2] })) }] }].filter(Boolean) }));
  return phan('Việc đề xuất', hang, mau);
}
const KQ = { dat: [M.xanhDam, 'M0 4.5 L3 7.5 L8.5 1'], chua: [M.doDam, 'M1 1 L8 8 M8 1 L1 8'], khong_do: [M.chu3, 'M1 4.5 L8 4.5'] };
function khoiNhinLai(ds, mau) {
  const hang = ds.map((v) => hai({ margin: [0, 5, 0, 0], columnGap: 5, columns: [{ width: 10, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 9 9"><path d="${KQ[v.ket_qua][1]}" fill="none" stroke="${KQ[v.ket_qua][0]}" stroke-width="1.8"/></svg>`, margin: [0, 1.5, 0, 0] }, { width: '*', text: TEN_KQ[v.ket_qua], fontSize: 9, bold: true, color: KQ[v.ket_qua][0] }] },
    [ke(CH, 0.5, '#DDE2E7', [0, 0, 0, 5]), { text: chay(v.viec), fontSize: TH, bold: true, lineHeight: LH }, v.chu ? { text: chay(v.chu), fontSize: 9.6, color: M.chu2, lineHeight: 1.1, margin: [0, 2, 0, 0] } : null], { margin: [0, 0, 0, 7] }));
  return phan('Nhìn lại việc đã đề xuất kỳ trước', hang, mau);
}

const coIh = (n, ds = []) => { if (!n || typeof n !== 'object') return ds; if (Array.isArray(n)) n.forEach((x) => coIh(x, ds)); else { if (n._ih != null) ds.push(n._ih); for (const k of ['stack', 'columns']) if (n[k]) coIh(n[k], ds); if (n.table) coIh(n.table.body, ds); } return ds; };
const loiCua = (n) => (n?._loi != null ? n._loi : (n?.stack || []).reduce((s, x) => s ?? loiCua(x), null));

function cacHang(bc, goi, tt, cao) {   // toàn bộ hàng của tài liệu, dựng lại được y hệt với chiều cao hình khác
  const dh = goiDh(goi), mau = MAU_KIEU[bc.kieu_bc], st = { trai: true, h: [], cao: cao || [] };
  const dau = trangDau(bc, goi, tt, st).filter(Boolean);
  const than = bc.phan.flatMap((p) => phan(p.tieu_de, hangCuaPhan(p.khoi, goi, st), mau));
  const gh = [...bc.gioi_han]; if (dh.tam_tinh) gh.unshift('Số liệu tạm tính vì kỳ báo cáo có ngày chưa kết thúc.');
  const nguonChu = `${tenNguon(tt.nguon)}${tt.xong_luc ? `, hoàn thành lúc ${gioVN(tt.xong_luc)}` : ''}. Doanh thu là thành tiền của mũ bảo hiểm và nón vải do cửa hàng bán, không tính túi và phụ kiện.${n0(dh.tb?.dt_doi) > 0 ? ' Doanh thu mỗi giờ công tính cả phần bán và giờ công của đội sale đứng tại cửa hàng.' : ''}${n0(dh.tb?.dt_onl) > 0 ? ' TikTok cửa hàng là khoản riêng, không nằm trong doanh thu cửa hàng và chưa tính vào doanh thu mỗi giờ công.' : ''}`;
  const cuoi = { unbreakable: true, margin: [0, 12, 0, 0], stack: [ke(R, 0.8, '#AEB7C1', [0, 0, 0, 7]), hai({ text: 'Giới hạn số liệu', fontSize: 9, bold: true, color: M.chu2 }, [...gh.map((x) => ({ columnGap: 0, columns: [{ width: 9, text: '–' }, { width: '*', text: chay(x) }], fontSize: 8.8, color: M.chu2, lineHeight: 1.08, margin: [0, 0, 0, 2] })), { text: nguonChu, fontSize: 8.8, color: M.chu3, lineHeight: 1.08, margin: [0, gh.length ? 4 : 0, 0, 0] }], { lien: false })] };
  const yKien = bc.viec.length && bc.kieu_bc !== 'diem_tin' ? { unbreakable: true, margin: [0, 18, 0, 0], stack: [{ text: 'Ý kiến chỉ đạo', fontSize: 9.6, bold: true, color: M.chu2, margin: [0, 0, 0, 4] }, { canvas: [1, 2, 3].map((i) => ({ type: 'line', x1: 0, x2: R, y1: i * 23, y2: i * 23, lineWidth: 0.6, lineColor: '#AEB7C1', dash: { length: 1, space: 2.5 } })) }] } : null;
  // báo cáo dài: trang đầu đứng riêng, phần thân sang trang mới
  const rieng = than.length && ['chuyen_de', 'doi_chieu', 'tuan'].includes(bc.kieu_bc); if (rieng) than[0].pageBreak = 'before';
  return { rows: [...dau, ...than, ...(bc.nhin_lai.length ? khoiNhinLai(bc.nhin_lai, mau) : []), ...(bc.viec.length ? khoiViec(bc.viec, goi, mau) : []), cuoi, yKien].filter(Boolean), soDau: dau.length, rieng, h: st.h };
}

// chọn chiều cao từng hình để trang đầy: cao[] = chiều cao từng hàng (đo thật), trả { cao: [chiều cao hình], trang, dayCuoi }
function xepTrang(kh, hr, tyLe = 1) {
  const cap = CAO_TRANG - 5, n = hr.length, ih = kh.rows.map((r) => coIh(r)), moi = kh.h.map((x) => Math.max(x.min, x.cao * tyLe));
  const loi = kh.rows.map(loiCua);
  // chiều cao hàng khi hình đổi: phần lời đứng cạnh dài hơn hình thì hàng không thấp hơn được nữa
  const caoH = (r) => { const d = ih[r].reduce((s, i) => s + moi[i] - kh.h[i].cao, 0); return loi[r] != null ? Math.max(hr[r] + d, Math.min(hr[r], loi[r] + 14)) : hr[r] + d; };
  let r = 0, trang = 0, day = 0;
  while (r < n) {
    trang++; const ds = []; let t = 0;
    const het = trang === 1 && kh.rieng ? kh.soDau : n;
    while (r < het && t + caoH(r) <= cap) { ds.push(r); t += caoH(r); r++; }
    if (!ds.length) { ds.push(r); t += caoH(r); r++; }
    const doi = (cac, delta) => {   // chia delta cho các hình theo phần còn co / giãn được
      const p = cac.map((i) => (delta < 0 ? moi[i] - kh.h[i].min : kh.h[i].max - moi[i])), tong = p.reduce((a, b) => a + b, 0); if (tong <= 0) return;
      const k = Math.min(1, Math.abs(delta) / tong); cac.forEach((i, j) => { moi[i] += Math.sign(delta) * p[j] * k; });
    };
    if (r < het) {
      const thieu = t + caoH(r) - cap, cac = [...ds, r].flatMap((x) => ih[x]), co = cac.reduce((s, i) => s + moi[i] - kh.h[i].min, 0);
      if (co >= thieu + 4) { const luu = [...moi]; doi(cac, -(thieu + 4)); const t2 = [...ds, r].reduce((s, x) => s + caoH(x), 0); if (t2 <= cap) { ds.push(r); r++; t = t2; } else luu.forEach((v, i) => { moi[i] = v; }); }
    }
    const conHang = r < n;
    if (conHang && cap - t > 14) { const cac = ds.flatMap((x) => (loi[x] != null ? [] : ih[x])); doi(cac.length ? cac : ds.flatMap((x) => ih[x]), cap - t - 8); }
    day = t / cap;
  }
  return { cao: moi, trang, day };
}

function docTu(rows, bc, goi, them = {}) {
  const dh = goiDh(goi), d1 = ngat(bc.tieu_de, R - 156, 8.4, false, 99), tieuNgan = d1.length > 1 ? d1[0].replace(/[\s,.:;–-]+$/, '') + '…' : d1[0] || '';   // cắt ở ranh giới chữ
  return {
    pageSize: 'A4', pageMargins: [KHO.le, KHO.tren, KHO.le, KHO.duoi], compress: true,
    info: { title: bc.tieu_de, author: 'Nón Sơn', subject: `Phân tích khu vực ${dh.ten_kv || ''} ${kyChu(dh.tu, dh.den)}`, creator: 'Điều phối hàng hóa Nón Sơn' },
    header: (t) => (t === 1 ? null : { margin: [KHO.le, 24, KHO.le, 0], stack: [{ columns: [{ width: '*', text: tieuNgan, fontSize: 8.4, color: M.chu2 }, { width: 'auto', text: `Khu vực ${dh.ten_kv || ''}, ${dh.tu && dh.tu !== dh.den ? ddmm(dh.tu) + ' – ' : ''}${ngayVN(dh.den)}`, fontSize: 8.4, color: M.chu2 }] }, ke(R, 0.5, '#CBD2D9', [0, 5, 0, 0])] }),
    footer: (t, n) => ({ margin: [KHO.le, 18, KHO.le, 0], columns: [{ width: '*', text: [{ text: 'Nón Sơn', bold: true, color: M.hong }, { text: '   Tài liệu nội bộ', color: M.chu3 }], fontSize: 8.4 }, { width: 'auto', text: `Trang ${t} / ${n}`, fontSize: 8.4, color: M.chu2 }] }),
    content: rows, defaultStyle: { font: PHONG, fontSize: TH, color: M.chu, lineHeight: 1.1 }, ...them,
  };
}

export function lapTaiLieu({ goi: goiTho, bao_cao, thong_tin = {} } = {}, dan) {
  const goi = chuanGoi(goiTho);
  const bc = chuan(bao_cao, goi), tt = thong_tin || {};
  let kh = cacHang(bc, goi, tt);
  if (dan) {
    try {
      const n = kh.rows.length, moc = Array.from({ length: n + 1 }, () => ({ canvas: [{ type: 'line', x1: 0, y1: 0, x2: 0.1, y2: 0, lineWidth: 0.1, lineColor: '#FFFFFF' }] }));
      // lượt đo: hình thay bằng ô trống cùng cỡ, một trang rất cao, không vẽ (maxPagesNumber = 0)
      const trong = (x) => { if (Array.isArray(x)) return x.map(trong); if (!x || typeof x !== 'object') return x; if (x.svg) { const c = coSvg(x.svg); return { margin: x.margin, width: x.width, canvas: [{ type: 'rect', x: 0, y: 0, w: c.rong, h: c.cao }] }; } const o = { ...x }; delete o.pageBreak; for (const k of ['stack', 'columns']) if (o[k]) o[k] = trong(o[k]); if (o.table) o.table = { ...o.table, body: trong(o.table.body) }; return o; };
      dan(docTu(kh.rows.flatMap((r, i) => [moc[i], trong(r)]).concat(moc[n]), bc, goi, { pageSize: { width: KHO.rong, height: 40000 }, header: undefined, footer: undefined, maxPagesNumber: 0 }));
      const y = moc.map((m) => m.positions[0].top), hr = y.slice(1).map((v, i) => v - y[i]);
      let x = xepTrang(kh, hr);
      if (x.trang > 1 && x.day < (x.trang > 2 ? 0.4 : 0.3)) for (const k of [0.93, 0.86, 0.8]) { const z = xepTrang(kh, hr, k); if (z.trang < x.trang) { x = z; break; } }   // trang cuối quá vơi: co hình toàn bài để bớt một trang
      kh = cacHang(bc, goi, tt, x.cao.map((v) => Math.round(v * 10) / 10));
    } catch (e) { if (tt.gio_loi) throw e; kh = cacHang(bc, goi, tt); }
  }
  return docTu(kh.rows, bc, goi);
}
export const gioVN = (iso) => { const d = new Date(new Date(iso).getTime() + 7 * 3600e3); if (Number.isNaN(d.getTime())) return ''; const s = d.toISOString(); return `${s.slice(11, 16)} ngày ${ngayVN(s)}`; };
export const taiLieuBcai = lapTaiLieu;
export const tenTepBcai = (r) => `Bao cao AI ${r?.kv || goiDh(r?.goi).kv || ''} ${String(r?.ngay || goiDh(r?.goi).den || '')}.pdf`.replace(/\s+/g, ' ');
// italics = Medium, bolditalics = SemiBold (hai độ đậm trung gian, không phải chữ nghiêng)
export const PHONG_TEP = { normal: 'BeVietnamPro-Regular.ttf', bold: 'BeVietnamPro-Bold.ttf', italics: 'BeVietnamPro-Medium.ttf', bolditalics: 'BeVietnamPro-SemiBold.ttf' };

