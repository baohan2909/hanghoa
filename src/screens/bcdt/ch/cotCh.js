// CỘT CỦA BẢNG CỬA HÀNG — một danh sách cột dùng chung cho bảng trên màn (DoanhThu.jsx), hộp in (InDoanhThu.jsx) và tệp in (pdfDoanhThu.js),
//   nên cột nào bật được khi xem thì in được đúng như vậy. Tên cột và cách ghi tiền lấy ở ../ten.js, không đặt tên riêng ở đây.
//   Nhân sự, giờ công: fn_bc_ns (SQL 452), theo chấm công; bán tại cửa hàng thì chỉ tính nhân viên cửa hàng, không gồm đội sale. Tháng 11: fn_bc_ch_t11 (SQL 453).
import { n0, fmt, soNgay } from '../chung.js';
import { TEN, ngh, nghDau, moiNgay, tenSo, tenKyTruoc } from '../ten.js';
import { gopCuaHang, cuaHangNgay, chia, pt, lech, lechChu } from './tienIch.js';

export const NHOM_COT = [['bang', TEN.dt], ['hang', 'Theo loại hàng'], ['sl', TEN.sl], ['don', 'Đơn hàng'], ['ns', 'Nhân sự, giờ công'], ['hq', 'Hiệu quả giờ công'], ['khac', 'Khác']];
// đánh giá: doanh thu so với kỳ trước × doanh thu mỗi giờ công so với kỳ trước
export const HQ = { 1: ['Tăng, hiệu quả', 'tot'], 2: ['Tăng, kém hiệu quả', 'vua'], 3: ['Giảm, hiệu quả hơn', 'nhe'], 4: ['Giảm, kém hiệu quả', 'xau'] };
export const xepHq = (dt, gio) => (dt == null || gio == null || !isFinite(dt) || !isFinite(gio) ? null : dt >= 0 ? (gio >= 0 ? 1 : 2) : gio >= 0 ? 3 : 4);
export const chuHq = (v) => (v ? HQ[5 - v][0] : '—');   // cột này xếp theo 5 − mã: cao đến thấp là tốt đến kém
export const T11_DEN = '2026-11-30';   // mốc "tháng 11": trung bình ngày tháng 11/2026, trước khi mở sale tại cửa hàng

// cách ghi từng loại số, giống nhau trên màn và trên giấy
const co = (v) => v != null && isFinite(v);
export const GHI = {
  tien: ngh, chenh: nghDau, lech: lechChu, hq: chuHq, pt: (v) => (co(v) ? fmt(v, v > 0 && v < 10 ? 1 : 0) + '%' : '—'),
  le1: (v) => (co(v) && v ? fmt(v, 1) : '—'), le2: (v) => (co(v) ? fmt(v, 2) : '—'), gio: (v) => (co(v) && v ? fmt(v, v < 100 ? 1 : 0) : '—'), dem: (v) => (v == null ? '' : fmt(v)), dem0: (v) => (v ? fmt(v) : '—'),
};
const thuong = (s) => s.charAt(0).toLowerCase() + s.slice(1);
// n: số ngày đang xem · so, cu: tên kỳ so sánh ("So tuần trước", "tuần trước"); cuMot: kỳ so sánh chỉ một ngày · nhieuKv: đang xem nhiều khu vực · t11Het: So tháng 11 cho cả cửa hàng chưa triển khai sale
// mỗi cột: k khóa · o nhóm trong nút Cột · ten · loai cách ghi · lay lấy số · phu số nhỏ ghi dưới (chỉ trên màn; boPhu: có cột này rồi thì thôi) · mau xanh đỏ theo dấu · dam đậm · giua canh giữa
export function cotGoc({ n = 7, so = tenSo(n), cu = tenKyTruoc(n), cuMot = n === 1, tat = false, nhieuKv = false, t11Het = false } = {}) {
  const mot = n === 1, ng = (t) => moiNgay(t, mot), ds = [
    ...(mot ? [] : [{ k: 'tong', o: 'bang', ten: TEN.dt, loai: 'tien', lay: (r) => r.dt }]),
    { k: 'dtn', o: 'bang', ten: ng(TEN.dt), loai: 'tien', lay: (r) => r.dtn, dam: true, phu: mot ? null : (r) => `cả kỳ ${ngh(r.dt)}`, boPhu: 'tong' },
    { k: 'lech', o: 'bang', ten: so, loai: 'lech', lay: (r) => r.lech, mau: true, phu: (r) => ngh(r.moc) },
    { k: 't11', o: 'bang', ten: TEN.t11, loai: 'lech', lay: (r) => (t11Het ? r.t11a : r.t11), mau: true, phu: (r) => { const v = t11Het ? r.t11am : r.t11m; return v ? ngh(v) : ''; } },
    { k: 'moc', o: 'bang', ten: `${moiNgay(TEN.dt, cuMot)} ${cu}`, loai: 'tien', lay: (r) => r.moc },
    { k: 'chenh', o: 'bang', ten: ng(TEN.chenh), loai: 'chenh', lay: (r) => r.chenh, mau: true },
    ...(nhieuKv ? [{ k: 'tbch', o: 'bang', ten: ng(TEN.dtCh), loai: 'tien', lay: (r) => (r.so ? r.dtn / r.so : null) }] : []),
    ...(tat ? [{ k: 'chn', o: 'bang', ten: ng(TEN.CH), loai: 'tien', lay: (r) => r.chn }, { k: 'dsn', o: 'bang', ten: ng(TEN.DS), loai: 'tien', lay: (r) => r.dsn }] : []),
    { k: 'bh', o: 'hang', ten: ng(TEN.bh), loai: 'tien', lay: (r) => r.bh },
    { k: 'bhc', o: 'hang', ten: ng(TEN.bhc), loai: 'tien', lay: (r) => r.bhcn },
    { k: 'bhs', o: 'hang', ten: ng(TEN.bhs), loai: 'tien', lay: (r) => r.bhsn },
    { k: 'nv', o: 'hang', ten: ng(TEN.nv), loai: 'tien', lay: (r) => r.nv },
    { k: 'nvc', o: 'hang', ten: ng(TEN.nvc), loai: 'tien', lay: (r) => r.nvcn },
    { k: 'nvs', o: 'hang', ten: ng(TEN.nvs), loai: 'tien', lay: (r) => r.nvsn },
    { k: 'chinh', o: 'hang', ten: ng(TEN.chinh), loai: 'tien', lay: (r) => r.chinh },
    { k: 'sale', o: 'hang', ten: ng(TEN.sale), loai: 'tien', lay: (r) => r.sale },
    { k: 'psale', o: 'hang', ten: TEN.psale, loai: 'pt', lay: (r) => r.psale },
    { k: 'sln', o: 'sl', ten: ng(TEN.sl), loai: 'sl', lay: (r) => r.sln },
    { k: 'slbh', o: 'sl', ten: ng(TEN.slbh), loai: 'sl', lay: (r) => r.slbh },
    { k: 'slnv', o: 'sl', ten: ng(TEN.slnv), loai: 'sl', lay: (r) => r.slnv },
    { k: 'don', o: 'don', ten: ng(TEN.don), loai: 'sl', lay: (r) => r.donn },
    { k: 'gtd', o: 'don', ten: TEN.gtd, loai: 'tien', lay: (r) => r.gtd },
    { k: 'gsp', o: 'don', ten: TEN.gsp, loai: 'tien', lay: (r) => r.gsp },
    { k: 'spd', o: 'don', ten: TEN.spd, loai: 'le2', lay: (r) => r.spd },
    { k: 'nvk', o: 'ns', ten: TEN.ns, loai: 'dem0', lay: (r) => r.nvk, giua: true },   // số người khác nhau đã làm trong kỳ; trên màn kèm ảnh nếu tài khoản được xem
    ...(mot ? [] : [{ k: 'nguoi', o: 'ns', ten: ng(TEN.ns), loai: 'le1', lay: (r) => r.nguoi }]),
    { k: 'gio', o: 'ns', ten: ng(TEN.gio), loai: 'le1', lay: (r) => r.gio, phu: mot ? null : (r) => (r.giot ? `cả kỳ ${GHI.gio(r.giot)}` : ''), boPhu: 'giot' },
    ...(mot ? [] : [{ k: 'giot', o: 'ns', ten: TEN.gio, loai: 'gio', lay: (r) => r.giot }]),
    { k: 'gion', o: 'ns', ten: ng(TEN.gion), loai: 'le1', lay: (r) => r.gion },
    { k: 'giol', o: 'ns', ten: `${TEN.gio} ${thuong(so)}`, loai: 'lech', lay: (r) => r.giol },
    { k: 'dtg', o: 'hq', ten: TEN.dtg, loai: 'tien', lay: (r) => r.dtg, dam: true },
    { k: 'dtg0', o: 'hq', ten: `${TEN.dtg} ${cu}`, loai: 'tien', lay: (r) => r.dtg0 },
    { k: 'dtgl', o: 'hq', ten: `${TEN.dtg} ${thuong(so)}`, loai: 'lech', lay: (r) => r.dtgl, mau: true },
    { k: 'dtng', o: 'hq', ten: ng(TEN.dtng), loai: 'tien', lay: (r) => r.dtng },
    { k: 'hq', o: 'hq', ten: TEN.hq, loai: 'hq', lay: (r) => (r.hq ? 5 - r.hq : null), giua: true },
    { k: 'sngay', o: 'khac', ten: TEN.sngay, loai: 'dem', lay: (r) => r.sngay, giua: true },
  ];
  return ds.map((c) => ({ ...c, in: c.loai === 'sl' ? (v) => (co(v) ? fmt(v, mot || v >= 100 ? 0 : 1) : '—') : c.k === 't11' ? (v) => (v == null ? '' : lechChu(v)) : GHI[c.loai] }));   // So tháng 11 để trống ở nơi chưa triển khai sale
}
export const COT_T11 = ['t11'];   // cột cần mốc tháng 11
export const COT_NS = ['nvk', 'nguoi', 'gio', 'giot', 'gion', 'giol', 'dtg', 'dtg0', 'dtgl', 'dtng', 'hq'];   // các cột cần fn_bc_ns

const TINH = ['dt', 'mocT', 'don', 'sl', 'bhc', 'bhs', 'nvc', 'nvs', 'sbhc', 'sbhs', 'snvc', 'snvs', 'ch', 'ds', 'nvk', 'luotT', 'gioT', 'gio0T', 'dtCo', 'dtCo0', 'm11', 'd11', 'm11a', 'd11a'];
// số suy ra từ các tổng; n: số ngày của kỳ, n0d: số ngày của kỳ so sánh
export function xong(r, n, n0d) {
  r.dtn = r.dt / n; r.moc = n0d ? r.mocT / n0d : null; r.chenh = r.moc == null ? null : r.dtn - r.moc; r.lech = lech(r.dtn, r.moc); r.chn = n0(r.ch) / n; r.dsn = n0(r.ds) / n;
  r.bhcn = r.bhc / n; r.bhsn = r.bhs / n; r.nvcn = r.nvc / n; r.nvsn = r.nvs / n; r.chinh = r.bhcn + r.nvcn; r.sale = r.bhsn + r.nvsn; r.psale = pt(r.bhs + r.nvs, r.dt); r.bh = r.bhcn + r.bhsn; r.nv = r.nvcn + r.nvsn;
  r.donn = r.don / n; r.gtd = chia(r.dt, r.don); r.gsp = chia(r.dt, r.sl); r.spd = chia(r.sl, r.don); r.sln = r.sl / n; r.slbh = (r.sbhc + r.sbhs) / n; r.slnv = (r.snvc + r.snvs) / n;
  r.nguoi = r.luotT / n; r.gio = r.gioT / n; r.giot = r.gioT; r.gion = chia(r.gioT, r.luotT); r.giol = n0d && r.gioT > 0 ? lech(r.gioT / n, r.gio0T / n0d) : null;
  r.dtg = chia(r.dtCo, r.gioT); r.dtg0 = chia(r.dtCo0, r.gio0T); r.dtgl = r.gioT > 0 ? lech(r.dtg, r.dtg0) : null; r.dtng = chia(r.dtCo, r.luotT); r.hq = xepHq(r.lech, r.dtgl);
  r.t11m = n0(r.m11) || null; r.t11 = r.t11m ? lech(r.d11 / n, r.m11) : null; r.t11am = n0(r.m11a) || null; r.t11a = r.t11am ? lech(r.d11a / n, r.m11a) : null;   // t11: chỉ cửa hàng đang triển khai sale · t11a: mọi cửa hàng
  return r;
}
export function congDs(ds, n, n0d) {
  const t = { ngay: new Float64Array(n), so: ds.filter((r) => r.hd !== false).length, sngay: null }; TINH.forEach((k) => { t[k] = ds.reduce((s, r) => s + n0(r[k]), 0); });
  ds.forEach((r) => r.ngay.forEach((v, i) => { t.ngay[i] += v; }));
  return xong(t, n, n0d);
}
// dòng fn_bc_ns → lượt người, giờ, số nhân viên theo kênh đang xem
export function nsCua(s, kenh) {
  if (!s) return { luotT: 0, gioT: 0, nvk: 0, gio0T: 0 }; const a = (i) => n0(s[i]), l = (q, d) => (kenh === 'CH' ? a(q) : kenh === 'DS' ? a(d) : a(q) + a(d));
  return { luotT: l(1, 4), gioT: l(2, 5), nvk: l(3, 6), gio0T: l(8, 11) };
}
// trung bình ngày tháng 11 theo kênh đang xem; cửa hàng mở bán giữa tháng 11 thì chia cho số ngày đã bán. t: { CH, DS, n }
const mocT11 = (t, kenh) => { if (!t) return 0; const v = kenh === 'CH' ? n0(t.CH) : kenh === 'DS' ? n0(t.DS) : n0(t.CH) + n0(t.DS); return v > 0 ? v / (t.n || 30) : 0; };
// một cửa hàng → dòng của bảng. c: dòng gopCuaHang · mocT: doanh thu kỳ so sánh · s: dòng fn_bc_ns · t11: mốc tháng 11 của cửa hàng
export function dongCh(c, { mocT, ngay, s, t11, kenh, den, n, n0d, them = {} }) {
  const bd = c.cd && c.bat_dau ? String(c.bat_dau).slice(0, 10) : '', x = nsCua(s, kenh), mo = !!c.cd && (!bd || bd <= den), m = den > T11_DEN ? mocT11(t11, kenh) : 0;
  return xong({ ...c, ...them, ...x, mocT: n0(mocT), ngay: ngay || new Float64Array(n), sngay: bd && bd <= den ? soNgay(bd, den) : null, so: c.hd !== false ? 1 : 0, mo, sale_tu: mo ? bd : '', m11: mo ? m : 0, d11: mo && m ? c.dt : 0, m11a: m, d11a: m ? c.dt : 0,
    dtCo: x.gioT > 0 ? c.dt : 0, dtCo0: x.gio0T > 0 ? n0(mocT) : 0 }, n, n0d);
}
// bảng trên màn: kỳ đang xem và kỳ liền trước cùng số ngày, đều có sẵn trong fn_bc_ch
export function gomXem(d, kenh, ns, t11) {
  const n = n0(d?.n) || 1, ng = cuaHangNgay(d, kenh, n);
  return gopCuaHang(d, kenh).map((c) => dongCh(c, { mocT: c.dt0, ngay: ng.get(c.ma), s: ns?.get(c.ma), t11: t11?.get(c.ma), kenh, den: String(d.den).slice(0, 10), n, n0d: n }));
}
export const demHq = (ds) => [1, 2, 3, 4].map((h) => [h, ds.filter((r) => r.hq === h).length]);
export const cauHq = (ds) => { const a = demHq(ds).filter(([, v]) => v); return a.length ? a.map(([h, v]) => `${fmt(v)} ${HQ[h][0].toLowerCase()}`).join('; ') + '.' : ''; };
