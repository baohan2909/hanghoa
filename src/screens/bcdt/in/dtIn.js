// NEW - 3.247.0: IN DOANH THU CỬA HÀNG — gom số và định nghĩa cột dùng chung cho màn xem trước (InDoanhThu.jsx) và tệp in (pdfDoanhThu.js).
// Số lấy từ fn_bc_ch (SQL 395), gọi 2 lần: kỳ đang in và mốc so sánh. Mọi số là trung bình mỗi ngày, trừ cột "Cả kỳ" và các cột từng ngày.
// Cửa hàng bắt đầu bán từ giữa mốc: trung bình tính trên số ngày đã bán (đánh dấu ¹); dòng Tổng luôn là tổng doanh thu chia đủ số ngày.
import { n0, fmt, ddmm, ngayVN, congNgay, soNgay, dsNgay, thuCua, KV_TEN, KV_THU_TU } from '../chung.js';
import { gopCuaHang, cuaHangNgay, sapXep, chia, pt, lech } from '../ch/tienIch.js';

export const KENH_IN = [['CH', 'Bán tại cửa hàng'], ['TAT', 'Cửa hàng và đội sale'], ['DS', 'Riêng đội sale']];
export const NHOM_IN = [['', 'Không chia nhóm'], ['kv', 'Theo khu vực'], ['sale', 'Đã mở sale / chưa mở sale'], ['tg', 'Tăng / giảm']];
export const LOC_IN = [['', 'Tất cả'], ['co', 'Đã mở sale'], ['chua', 'Chưa mở sale']];
export const TOI_DA_COT = 12;   // khổ A4 dọc vừa tối đa 12 cột số

const tr1 = (v) => (v == null || !isFinite(v) ? '—' : (n0(v) / 1e6).toLocaleString('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 }));
const dau = (v, f) => (v == null || !isFinite(v) ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '') + f(Math.abs(v)));
const ngh = (v) => (v == null || !isFinite(v) ? '—' : fmt(Math.round(v / 1000)));
const ptc = (v) => (v == null || !isFinite(v) ? '—' : fmt(v, 0) + '%');

// mốc so sánh: mỗi mốc là một khoảng ngày
export function dsMoc(tu, den) {
  const n = soNgay(tu, den), cuoi = congNgay(tu.slice(0, 8) + '01', -1), dauT = cuoi.slice(0, 8) + '01';
  const o = [{ k: 't11', ten: 'Tháng 11/2026', cot: 'Tháng 11', tu: '2026-11-01', den: '2026-11-30' }];
  if (cuoi.slice(0, 7) !== '2026-11') o.push({ k: 'tt', ten: `Tháng ${cuoi.slice(5, 7)}/${cuoi.slice(0, 4)}`, cot: `Tháng ${Number(cuoi.slice(5, 7))}`, tu: dauT, den: cuoi });
  if (n !== 7) o.push({ k: '7', ten: '7 ngày trước đó', cot: `${ddmm(congNgay(tu, -7))}–${ddmm(congNgay(tu, -1))}`, tu: congNgay(tu, -7), den: congNgay(tu, -1) });
  const a = congNgay(tu, -n), b = congNgay(tu, -1);
  o.push({ k: 'ky0', ten: n === 1 ? 'Hôm trước' : `${fmt(n)} ngày trước đó`, cot: n === 1 ? ddmm(a) : `${ddmm(a)}–${ddmm(b)}`, tu: a, den: b });
  return o;
}
export const kyChu = (tu, den) => (tu === den ? `${thuCua(tu)} ngày ${ngayVN(tu)}` : `${ddmm(tu)} – ${ngayVN(den)} (${fmt(soNgay(tu, den))} ngày)`);

// các cột chọn được; mau: tô xanh / đỏ theo dấu
export function dsCot({ tu, den, moc }) {
  const n = soNgay(tu, den), mot = n === 1;
  const o = [
    { k: 'dtn', ten: mot ? 'Doanh thu' : 'Doanh thu / ngày', dv: 'triệu', lay: (r) => r.dtn, in: tr1, dam: true },
    { k: 'moc', ten: `Trung bình ${moc.cot.toLowerCase()}`, dv: 'triệu / ngày', lay: (r) => r.moc, in: tr1 },
    { k: 'chenh', ten: 'Chênh lệch', dv: 'triệu', lay: (r) => r.chenh, in: (v) => dau(v, tr1), mau: true },
    { k: 'lech', ten: 'Tăng giảm', dv: '%', lay: (r) => r.lech, in: (v) => dau(v, (x) => fmt(x, x < 100 ? 1 : 0) + '%'), mau: true },
    ...(mot ? [] : [{ k: 'tong', ten: 'Cả kỳ', dv: 'triệu', lay: (r) => r.dt, in: tr1 }]),
    { k: 'chinh', ten: 'Hàng chính', dv: mot ? 'triệu' : 'triệu / ngày', lay: (r) => r.chinh, in: tr1 },
    { k: 'sale', ten: 'Hàng sale', dv: mot ? 'triệu' : 'triệu / ngày', lay: (r) => r.sale, in: tr1 },
    { k: 'psale', ten: 'Tỷ trọng sale', dv: '%', lay: (r) => r.psale, in: ptc },
    { k: 'bh', ten: 'Mũ bảo hiểm', dv: mot ? 'triệu' : 'triệu / ngày', lay: (r) => r.bh, in: tr1 },
    { k: 'nv', ten: 'Nón vải', dv: mot ? 'triệu' : 'triệu / ngày', lay: (r) => r.nv, in: tr1 },
    { k: 'don', ten: 'Số đơn', dv: mot ? 'đơn' : 'đơn / ngày', lay: (r) => r.donn, in: (v) => fmt(v, mot ? 0 : 1) },
    { k: 'gtd', ten: 'Trung bình 1 đơn', dv: 'nghìn', lay: (r) => r.gtd, in: ngh },
    { k: 'gsp', ten: 'Trung bình 1 sản phẩm', dv: 'nghìn', lay: (r) => r.gsp, in: ngh },
  ];
  if (n >= 2 && n <= 7) dsNgay(tu, den).forEach((s, i) => o.push({ k: 'd' + i, nhom: 'ngay', ten: ddmm(s), dv: thuCua(s), lay: (r) => r.ngay[i], in: tr1 }));
  o.push({ k: 'gc', ten: 'Ghi chú', dv: '', lay: () => null, in: () => '', trong: true });
  return o;
}
export const COT_DAU = ['dtn', 'moc', 'chenh', 'lech'];

const TINH = ['dt', 'mocT', 'don', 'sl', 'bhc', 'bhs', 'nvc', 'nvs'];
function xong(r, n, n0d) {
  r.dtn = r.dt / n; r.moc = n0d ? r.mocT / n0d : null; r.chenh = r.moc == null ? null : r.dtn - r.moc; r.lech = lech(r.dtn, r.moc);
  r.chinh = (r.bhc + r.nvc) / n; r.sale = (r.bhs + r.nvs) / n; r.psale = pt(r.bhs + r.nvs, r.dt); r.bh = (r.bhc + r.bhs) / n; r.nv = (r.nvc + r.nvs) / n;
  r.donn = r.don / n; r.gtd = chia(r.dt, r.don); r.gsp = chia(r.dt, r.sl);
  return r;
}
export function congDs(ds, n, n0d) {
  const t = { ngay: new Float64Array(n), so: ds.length }; TINH.forEach((k) => { t[k] = ds.reduce((s, r) => s + n0(r[k]), 0); });
  ds.forEach((r) => r.ngay.forEach((v, i) => { t.ngay[i] += v; }));
  return xong(t, n, n0d);
}

// d1 = fn_bc_ch kỳ in · d0 = fn_bc_ch mốc so sánh → { ds, n, nMoc }
export function gomIn(d1, d0, { kenh, tu, den, moc }) {
  const n = soNgay(tu, den), n0d = soNgay(moc.tu, moc.den);
  const cu = new Map(gopCuaHang(d0, kenh).map((c) => [c.ma, c.dt])), ngay = cuaHangNgay(d1, kenh, n);
  const coDs = new Set((d1?.ky || []).filter(([, k, dt]) => k === 'DS' && n0(dt) > 0).map(([ma]) => ma));
  const dauBan = new Map();   // ngày bán đầu tiên trong mốc: bắt đầu bán từ giữa mốc thì đánh dấu
  (d0?.nc || []).forEach(([i, ma, k, dt]) => { if (k !== 'ONL_CH' && n0(dt) > 0 && (!dauBan.has(ma) || i < dauBan.get(ma))) dauBan.set(ma, i); });
  const ds = gopCuaHang(d1, kenh).map((c) => {
    const i0 = n0d >= 28 ? dauBan.get(c.ma) ?? 0 : 0, moiMo = i0 >= 7;
    return xong({ ...c, mocT: n0(cu.get(c.ma)), ngay: ngay.get(c.ma) || new Float64Array(n), mo: !!c.cd && (!c.bat_dau || c.bat_dau <= den),
      dangSale: kenh === 'CH' && coDs.has(c.ma), moiMo: moiMo ? { tu: congNgay(moc.tu, i0), n: n0d - i0 } : null }, n, moiMo ? n0d - i0 : n0d);
  });
  return { ds, n, nMoc: n0d };
}

// lọc, sắp xếp, chia nhóm → { nhom: [{ ten, ds, tong }], tong, so }
export function xepIn({ ds, n, nMoc }, { loc, boTrong, sx, cot, chia: kieu }) {
  let a = ds.filter((r) => (loc === 'co' ? r.mo : loc === 'chua' ? !r.mo : true));
  a = a.filter((r) => (boTrong ? r.dt !== 0 : r.hd !== false || r.dt || r.mocT));
  const c = cot.find((x) => x.k === sx.k);
  a = sapXep(a, sx.k, sx.tang, (r, k) => (k === 'ten' || !c ? r.ten : c.lay(r)));
  const tong = congDs(a, n, nMoc);
  const nh = (ten, d) => ({ ten, ds: d, tong: congDs(d, n, nMoc) });
  let nhom;
  if (kieu === 'kv') nhom = KV_THU_TU.map((k) => nh(KV_TEN[k] || k, a.filter((r) => r.kv === k)));
  else if (kieu === 'sale') nhom = [nh('Đã mở sale', a.filter((r) => r.mo)), nh('Chưa mở sale', a.filter((r) => !r.mo))];
  else if (kieu === 'tg') nhom = [nh('Tăng', a.filter((r) => n0(r.chenh) > 0)), nh('Giảm', a.filter((r) => n0(r.chenh) <= 0))];
  else nhom = [{ ten: '', ds: a, tong }];
  return { nhom: nhom.filter((g) => g.ds.length), tong, so: a.length, tang: a.filter((r) => n0(r.chenh) > 0).length, giam: a.filter((r) => n0(r.chenh) < 0).length };
}
export const dauTen = (r) => (r.dangSale ? '*' : '') + (r.moiMo ? '¹' : '');
export function ghiChu(ds, moc) {
  const o = [];
  if (ds.some((r) => r.dangSale)) o.push('* Có đợt sale tại cửa hàng trong kỳ, doanh thu đợt sale ghi riêng, không nằm trong bảng này.');
  const mm = ds.filter((r) => r.moiMo);
  if (mm.length) o.push(`¹ Bắt đầu bán từ ${mm.length === 1 ? ddmm(mm[0].moiMo.tu) : 'giữa kỳ so sánh'}: trung bình tính trên ${mm.length === 1 ? fmt(mm[0].moiMo.n) + ' ' : 'số '}ngày đã bán; dòng tổng chia đủ ${fmt(soNgay(moc.tu, moc.den))} ngày.`);
  o.push('Doanh thu gồm mũ bảo hiểm và nón vải, không tính phụ kiện, túi và bao bì.');
  return o;
}
