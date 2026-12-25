// NEW - 3.253.0: CỘT CỦA BẢNG CỬA HÀNG — một danh sách cột dùng chung cho bảng trên màn (DoanhThu.jsx), hộp in (InDoanhThu.jsx) và tệp in (pdfDoanhThu.js),
//   nên cột nào bật được khi xem thì in được đúng như vậy. Tiền: trên màn ghi triệu, bản in ghi nghìn (bỏ 3 số 0).
//   Nhân sự, giờ công: fn_bc_ns (SQL 452), theo chấm công; bán tại cửa hàng thì chỉ tính nhân viên cửa hàng, không gồm đội sale.
import { n0, fmt, soNgay } from '../chung.js';
import { gopCuaHang, cuaHangNgay, chia, pt, lech } from './tienIch.js';

export const NHOM_COT = [['bang', 'Doanh thu'], ['hang', 'Theo loại hàng'], ['sl', 'Số lượng bán'], ['don', 'Đơn hàng'], ['ns', 'Nhân sự, giờ công'], ['hq', 'Hiệu quả giờ công'], ['khac', 'Khác']];
// đánh giá: doanh thu so với kỳ trước × doanh thu mỗi giờ công so với kỳ trước
export const HQ = { 1: ['Tăng, hiệu quả', 'tot'], 2: ['Tăng, kém hiệu quả', 'vua'], 3: ['Giảm, hiệu quả hơn', 'nhe'], 4: ['Giảm, kém hiệu quả', 'xau'] };
export const xepHq = (dt, gio) => (dt == null || gio == null || !isFinite(dt) || !isFinite(gio) ? null : dt >= 0 ? (gio >= 0 ? 1 : 2) : gio >= 0 ? 3 : 4);
export const chuHq = (v) => (v ? HQ[5 - v][0] : '—');   // cột này xếp theo 5 − mã: cao đến thấp là tốt đến kém

// loai: tien (triệu / nghìn) · nghin (nghìn cả hai nơi) · lech · pt · sl · le1 · le2 · dem · hq · trong ; mau: xanh đỏ theo dấu ; chi: chỉ có trên màn khi hợp cảnh
export function cotGoc({ mot = false, so = 'So kỳ trước', cu = 'kỳ trước', tat = false, nhieuKv = false } = {}) {
  const tb = mot ? '' : ' / ngày';
  return [
    ...(nhieuKv ? [{ k: 'so', o: 'khac', ten: 'Số cửa hàng', loai: 'dem', lay: (r) => r.so }] : []),
    ...(mot ? [] : [{ k: 'tong', o: 'bang', ten: 'Cả kỳ', loai: 'tien', lay: (r) => r.dt }]),
    { k: 'dtn', o: 'bang', ten: mot ? 'Doanh thu' : 'TB / ngày', tenDai: mot ? 'Doanh thu' : 'Doanh thu TB / ngày', loai: 'tien', lay: (r) => r.dtn, dam: true },
    { k: 'lech', o: 'bang', ten: so, loai: 'lech', lay: (r) => r.lech, mau: true },
    { k: 'moc', o: 'bang', ten: cu === 'hôm trước' ? 'Hôm trước' : `TB ${cu}`, loai: 'tien', lay: (r) => r.moc },
    { k: 'chenh', o: 'bang', ten: 'Chênh lệch' + tb, loai: 'chenh', lay: (r) => r.chenh, mau: true },
    ...(nhieuKv ? [{ k: 'tbch', o: 'bang', ten: 'TB / cửa hàng' + tb, loai: 'tien', lay: (r) => (r.so ? r.dtn / r.so : null) }] : []),
    ...(tat ? [{ k: 'chn', o: 'bang', ten: 'Cửa hàng' + tb, loai: 'tien', lay: (r) => r.chn }, { k: 'dsn', o: 'bang', ten: 'Đội sale' + tb, loai: 'tien', lay: (r) => r.dsn }] : []),
    { k: 'sngay', o: 'khac', ten: 'Số ngày sale', loai: 'dem', lay: (r) => r.sngay, giua: true },
    { k: 'bh', o: 'hang', ten: 'Mũ bảo hiểm' + tb, loai: 'tien', lay: (r) => r.bh },
    { k: 'bhc', o: 'hang', ten: 'Mũ bảo hiểm chính' + tb, loai: 'tien', lay: (r) => r.bhcn },
    { k: 'bhs', o: 'hang', ten: 'Mũ bảo hiểm sale' + tb, loai: 'tien', lay: (r) => r.bhsn },
    { k: 'nv', o: 'hang', ten: 'Nón vải' + tb, loai: 'tien', lay: (r) => r.nv },
    { k: 'nvc', o: 'hang', ten: 'Nón vải chính' + tb, loai: 'tien', lay: (r) => r.nvcn },
    { k: 'nvs', o: 'hang', ten: 'Nón vải sale' + tb, loai: 'tien', lay: (r) => r.nvsn },
    { k: 'chinh', o: 'hang', ten: 'Hàng chính' + tb, loai: 'tien', lay: (r) => r.chinh },
    { k: 'sale', o: 'hang', ten: 'Hàng sale' + tb, loai: 'tien', lay: (r) => r.sale },
    { k: 'psale', o: 'hang', ten: 'Tỷ trọng sale', loai: 'pt', lay: (r) => r.psale },
    { k: 'sln', o: 'sl', ten: 'Số sản phẩm' + tb, loai: 'sl', lay: (r) => r.sln },
    { k: 'slbh', o: 'sl', ten: 'Số mũ bảo hiểm' + tb, loai: 'sl', lay: (r) => r.slbh },
    { k: 'slnv', o: 'sl', ten: 'Số nón vải' + tb, loai: 'sl', lay: (r) => r.slnv },
    { k: 'don', o: 'don', ten: mot ? 'Số đơn' : 'Đơn / ngày', loai: 'sl', lay: (r) => r.donn },
    { k: 'gtd', o: 'don', ten: 'TB 1 đơn', loai: 'nghin', lay: (r) => r.gtd },
    { k: 'gsp', o: 'don', ten: 'TB 1 sản phẩm', loai: 'nghin', lay: (r) => r.gsp },
    { k: 'spd', o: 'don', ten: 'Sản phẩm / đơn', loai: 'le2', lay: (r) => r.spd },
    ...(mot ? [] : [{ k: 'nvk', o: 'ns', ten: 'Số nhân viên', loai: 'dem0', lay: (r) => r.nvk }]),   // xem một ngày thì trùng với Nhân sự
    { k: 'nguoi', o: 'ns', ten: mot ? 'Nhân sự' : 'Nhân sự / ngày', loai: mot ? 'dem0' : 'le1', lay: (r) => r.nguoi },
    { k: 'gio', o: 'ns', ten: mot ? 'Giờ công' : 'Giờ công / ngày', loai: 'le1', lay: (r) => r.gio },
    ...(mot ? [] : [{ k: 'giot', o: 'ns', ten: 'Tổng giờ công', loai: 'gio', lay: (r) => r.giot }]),
    { k: 'gion', o: 'ns', ten: mot ? 'Giờ / người' : 'Giờ / người / ngày', loai: 'le1', lay: (r) => r.gion },
    { k: 'giol', o: 'ns', ten: `Giờ công ${so.charAt(0).toLowerCase() + so.slice(1)}`, loai: 'lech', lay: (r) => r.giol },
    { k: 'dtg', o: 'hq', ten: 'Doanh thu / giờ công', loai: 'nghin', lay: (r) => r.dtg, dam: true },
    { k: 'dtg0', o: 'hq', ten: `Doanh thu / giờ công ${cu}`, loai: 'nghin', lay: (r) => r.dtg0 },
    { k: 'dtgl', o: 'hq', ten: `Doanh thu / giờ công ${so.charAt(0).toLowerCase() + so.slice(1)}`, loai: 'lech', lay: (r) => r.dtgl, mau: true },
    { k: 'dtng', o: 'hq', ten: mot ? 'Doanh thu / người' : 'Doanh thu / người / ngày', loai: 'tien', lay: (r) => r.dtng },
    { k: 'hq', o: 'hq', ten: 'Đánh giá', loai: 'hq', lay: (r) => (r.hq ? 5 - r.hq : null), giua: true },
  ];
}
export const COT_NS = ['nvk', 'nguoi', 'gio', 'giot', 'gion', 'giol', 'dtg', 'dtg0', 'dtgl', 'dtng', 'hq'];   // các cột cần fn_bc_ns

const TINH = ['dt', 'mocT', 'don', 'sl', 'bhc', 'bhs', 'nvc', 'nvs', 'sbhc', 'sbhs', 'snvc', 'snvs', 'ch', 'ds', 'nvk', 'luotT', 'gioT', 'gio0T', 'dtCo', 'dtCo0'];
// số suy ra từ các tổng; n: số ngày của kỳ, n0d: số ngày của kỳ so sánh
export function xong(r, n, n0d) {
  r.dtn = r.dt / n; r.moc = n0d ? r.mocT / n0d : null; r.chenh = r.moc == null ? null : r.dtn - r.moc; r.lech = lech(r.dtn, r.moc); r.chn = n0(r.ch) / n; r.dsn = n0(r.ds) / n;
  r.bhcn = r.bhc / n; r.bhsn = r.bhs / n; r.nvcn = r.nvc / n; r.nvsn = r.nvs / n; r.chinh = r.bhcn + r.nvcn; r.sale = r.bhsn + r.nvsn; r.psale = pt(r.bhs + r.nvs, r.dt); r.bh = r.bhcn + r.bhsn; r.nv = r.nvcn + r.nvsn;
  r.donn = r.don / n; r.gtd = chia(r.dt, r.don); r.gsp = chia(r.dt, r.sl); r.spd = chia(r.sl, r.don); r.sln = r.sl / n; r.slbh = (r.sbhc + r.sbhs) / n; r.slnv = (r.snvc + r.snvs) / n;
  r.nguoi = r.luotT / n; r.gio = r.gioT / n; r.giot = r.gioT; r.gion = chia(r.gioT, r.luotT); r.giol = n0d && r.gioT > 0 ? lech(r.gioT / n, r.gio0T / n0d) : null;
  r.dtg = chia(r.dtCo, r.gioT); r.dtg0 = chia(r.dtCo0, r.gio0T); r.dtgl = r.gioT > 0 ? lech(r.dtg, r.dtg0) : null; r.dtng = chia(r.dtCo, r.luotT); r.hq = xepHq(r.lech, r.dtgl);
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
// một cửa hàng → dòng của bảng. c: dòng gopCuaHang · mocT: doanh thu kỳ so sánh · s: dòng fn_bc_ns
export function dongCh(c, { mocT, ngay, s, kenh, den, n, n0d, them = {} }) {
  const bd = c.cd && c.bat_dau ? String(c.bat_dau).slice(0, 10) : '', x = nsCua(s, kenh);
  return xong({ ...c, ...them, ...x, mocT: n0(mocT), ngay: ngay || new Float64Array(n), sngay: bd && bd <= den ? soNgay(bd, den) : null, so: c.hd !== false ? 1 : 0, mo: !!c.cd && (!bd || bd <= den),
    dtCo: x.gioT > 0 ? c.dt : 0, dtCo0: x.gio0T > 0 ? n0(mocT) : 0 }, n, n0d);
}
// bảng trên màn: kỳ đang xem và kỳ liền trước cùng số ngày, đều có sẵn trong fn_bc_ch
export function gomXem(d, kenh, ns) {
  const n = n0(d?.n) || 1, ng = cuaHangNgay(d, kenh, n);
  return gopCuaHang(d, kenh).map((c) => dongCh(c, { mocT: c.dt0, ngay: ng.get(c.ma), s: ns?.get(c.ma), kenh, den: String(d.den).slice(0, 10), n, n0d: n }));
}
export const demHq = (ds) => [1, 2, 3, 4].map((h) => [h, ds.filter((r) => r.hq === h).length]);
export const cauHq = (ds) => { const a = demHq(ds).filter(([, v]) => v); return a.length ? a.map(([h, v]) => `${fmt(v)} ${HQ[h][0].toLowerCase()}`).join('; ') + '.' : ''; };
