// NEW - 3.248.0: IN DOANH THU TỪNG CỬA HÀNG — gom số và định nghĩa cột dùng chung cho màn xem trước (InDoanhThu.jsx) và tệp in (pdfDoanhThu.js).
// Bảng in giống bảng "Doanh thu từng cửa hàng theo ngày": Cả kỳ, TB / ngày, So kỳ trước, Số ngày sale, rồi từng ngày (hoặc từng tuần). Tiền ghi nghìn đồng.
// Số lấy từ fn_bc_ch (SQL 395), gọi 2 lần: kỳ đang in và kỳ so sánh. Dòng Tổng = tổng doanh thu của các cửa hàng đang in.
// Cửa hàng bắt đầu bán từ giữa một mốc dài (tháng 11): trung bình tính trên số ngày đã bán (đánh dấu ¹).
import { n0, fmt, ddmm, ngayVN, congNgay, soNgay, dsNgay, thuCua, KV_TEN, KV_THU_TU } from '../chung.js';
import { gopCuaHang, cuaHangNgay, sapXep, chia, pt, lech, lechChu } from '../ch/tienIch.js';

export const NHOM_IN = [['', 'Không chia nhóm'], ['kv', 'Theo khu vực'], ['sale', 'Đã sale / chưa sale'], ['tg', 'Tăng / giảm']];
export const LOC_IN = [['', 'Tất cả'], ['co', 'Đã sale'], ['chua', 'Chưa sale']];

const ngh = (v) => (v == null || !isFinite(v) ? '—' : fmt(Math.round(v / 1000)));   // bỏ 3 số 0
const dauNgh = (v) => (v == null || !isFinite(v) ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '') + ngh(Math.abs(v)));
const dem = (v) => (v == null ? '' : fmt(v));
const le1 = (v) => (v == null || !isFinite(v) || !v ? '—' : fmt(v, 1));
export const COT_NS = ['nguoi', 'gio', 'giot', 'dtg'];   // cần thêm fn_nc_ns (nhân sự, giờ công)
export const NHOM_COT = [['bang', 'Theo bảng'], ['hang', 'Doanh thu theo hàng'], ['sl', 'Số lượng bán'], ['ns', 'Nhân sự'], ['don', 'Đơn hàng'], ['khac', 'So sánh, ghi chú']];

// kỳ so sánh: mỗi lựa chọn là một khoảng ngày
export function dsMoc(tu, den) {
  const n = soNgay(tu, den), mot = n === 1, cuoi = congNgay(tu.slice(0, 8) + '01', -1), dauT = cuoi.slice(0, 8) + '01';
  const o = [{ k: 'ky0', ten: mot ? 'Hôm trước' : `Kỳ trước (${fmt(n)} ngày liền trước)`, so: mot ? 'So hôm trước' : 'So kỳ trước', cot: mot ? 'hôm trước' : 'kỳ trước', tu: congNgay(tu, -n), den: congNgay(tu, -1) }];
  if (mot) o.push({ k: 'ct', ten: 'Cùng thứ tuần trước', so: 'So tuần trước', cot: 'cùng thứ tuần trước', tu: congNgay(tu, -7), den: congNgay(tu, -7) });
  if (n !== 7) o.push({ k: '7', ten: 'Trung bình 7 ngày trước', so: 'So 7 ngày trước', cot: '7 ngày trước', tu: congNgay(tu, -7), den: congNgay(tu, -1) });
  if (cuoi.slice(0, 7) !== '2026-11') o.push({ k: 'tt', ten: `Trung bình tháng ${cuoi.slice(5, 7)}/${cuoi.slice(0, 4)}`, so: `So tháng ${Number(cuoi.slice(5, 7))}`, cot: `tháng ${Number(cuoi.slice(5, 7))}`, tu: dauT, den: cuoi });
  o.push({ k: 't11', ten: 'Trung bình tháng 11/2026', so: 'So tháng 11', cot: 'tháng 11', tu: '2026-11-01', den: '2026-11-30' });
  return o;
}
export const kyChu = (tu, den) => (tu === den ? `${thuCua(tu)} ngày ${ngayVN(tu)}` : `${ddmm(tu)} – ${ngayVN(den)} (${fmt(soNgay(tu, den))} ngày)`);

// các cột chọn được; mau: tô xanh / đỏ theo dấu; nhom 'ngay': các cột từng ngày / từng tuần
export function dsCot({ tu, den, moc, tuan }) {
  const mot = tu === den, tb = mot ? '' : ' / ngày', sl = (v) => fmt(v, mot || v >= 100 ? 0 : 1);
  const o = [
    ...(mot ? [] : [{ k: 'tong', o: 'bang', ten: 'Cả kỳ', lay: (r) => r.dt, in: ngh }]),
    { k: 'dtn', o: 'bang', ten: mot ? 'Doanh thu' : 'TB / ngày', lay: (r) => r.dtn, in: ngh, dam: true },
    { k: 'lech', o: 'bang', ten: moc.so, lay: (r) => r.lech, in: lechChu, mau: true },
    { k: 'sngay', o: 'bang', ten: 'Số ngày sale', lay: (r) => r.sngay, in: dem, giua: true },
    { k: 'moc', o: 'khac', ten: `TB ${moc.cot}`, lay: (r) => r.moc, in: ngh },
    { k: 'chenh', o: 'khac', ten: 'Chênh lệch' + tb, lay: (r) => r.chenh, in: dauNgh, mau: true },
    { k: 'bh', o: 'hang', ten: 'Mũ bảo hiểm' + tb, lay: (r) => r.bh, in: ngh },
    { k: 'nv', o: 'hang', ten: 'Nón vải' + tb, lay: (r) => r.nv, in: ngh },
    { k: 'chinh', o: 'hang', ten: 'Hàng chính' + tb, lay: (r) => r.chinh, in: ngh },
    { k: 'sale', o: 'hang', ten: 'Hàng sale' + tb, lay: (r) => r.sale, in: ngh },
    { k: 'psale', o: 'hang', ten: 'Tỷ trọng sale', lay: (r) => r.psale, in: (v) => (v == null || !isFinite(v) ? '—' : fmt(v, 0) + '%') },
    { k: 'slbh', o: 'sl', ten: 'Số mũ bảo hiểm' + tb, lay: (r) => r.slbh, in: sl },
    { k: 'slnv', o: 'sl', ten: 'Số nón vải' + tb, lay: (r) => r.slnv, in: sl },
    { k: 'nguoi', o: 'ns', ten: mot ? 'Nhân sự' : 'Nhân sự / ngày', lay: (r) => r.nguoi, in: le1 },
    ...(mot ? [] : [{ k: 'gio', o: 'ns', ten: 'Giờ công / ngày', lay: (r) => r.gio, in: le1 }]),
    { k: 'giot', o: 'ns', ten: 'Tổng giờ công', lay: (r) => r.giot, in: (v) => (v ? fmt(v, v < 100 ? 1 : 0) : '—') },
    { k: 'dtg', o: 'ns', ten: 'Doanh thu / giờ công', lay: (r) => r.dtg, in: ngh },
    { k: 'don', o: 'don', ten: mot ? 'Số đơn' : 'Đơn / ngày', lay: (r) => r.donn, in: (v) => fmt(v, mot || v >= 100 ? 0 : 1) },
    { k: 'gtd', o: 'don', ten: 'TB 1 đơn', lay: (r) => r.gtd, in: ngh },
    { k: 'gsp', o: 'don', ten: 'TB 1 sản phẩm', lay: (r) => r.gsp, in: ngh },
  ];
  if (!mot) {
    const ds = dsNgay(tu, den);
    if (!tuan) ds.forEach((s, i) => o.push({ k: 'd' + i, o: 'bang', nhom: 'ngay', ten: thuCua(s), dv: ddmm(s), cuoi: ['T7', 'CN'].includes(thuCua(s)), lay: (r) => r.ngay[i], in: ngh }));
    else {
      const w = [];
      ds.forEach((s, i) => { if (!w.length || thuCua(s) === 'T2') w.push({ i, ds: [], tu: s }); const x = w[w.length - 1]; x.ds.push(i); x.den = s; });
      w.forEach((x) => o.push({ k: 'w' + x.i, o: 'bang', nhom: 'ngay', ten: 'Tuần', dv: `${ddmm(x.tu).slice(0, 2)}–${ddmm(x.den)}`, lay: (r) => x.ds.reduce((s, i) => s + r.ngay[i], 0), in: ngh }));
    }
  }
  o.push({ k: 'gc', o: 'khac', ten: 'Ghi chú', lay: () => null, in: () => '', trong: true });
  return o;
}
export const COT_DAU = ['tong', 'dtn', 'lech', 'sngay', 'ngay'];

const TINH = ['dt', 'mocT', 'don', 'sl', 'bhc', 'bhs', 'nvc', 'nvs', 'sbhc', 'sbhs', 'snvc', 'snvs', 'nguoi', 'gio', 'dtCo'];
function xong(r, n, n0d) {
  r.dtn = r.dt / n; r.moc = n0d ? r.mocT / n0d : null; r.chenh = r.moc == null ? null : r.dtn - r.moc; r.lech = lech(r.dtn, r.moc);
  r.chinh = (r.bhc + r.nvc) / n; r.sale = (r.bhs + r.nvs) / n; r.psale = pt(r.bhs + r.nvs, r.dt); r.bh = (r.bhc + r.bhs) / n; r.nv = (r.nvc + r.nvs) / n;
  r.donn = r.don / n; r.gtd = chia(r.dt, r.don); r.gsp = chia(r.dt, r.sl);
  r.slbh = (r.sbhc + r.sbhs) / n; r.slnv = (r.snvc + r.snvs) / n; r.giot = r.gio * n; r.dtg = chia(r.dtCo, r.giot);
  return r;
}
export function congDs(ds, n, n0d) {
  const t = { ngay: new Float64Array(n), so: ds.length, sngay: null }; TINH.forEach((k) => { t[k] = ds.reduce((s, r) => s + n0(r[k]), 0); });
  ds.forEach((r) => r.ngay.forEach((v, i) => { t.ngay[i] += v; }));
  return xong(t, n, n0d);
}

// d1 = fn_bc_ch kỳ in · d0 = fn_bc_ch kỳ so sánh · ns = Map mã cửa hàng → dòng fn_nc_ns (nhân sự, giờ công TB / ngày; null = chưa tải) → { ds, n, nMoc }
// Bán tại cửa hàng thì lấy nhân viên cửa hàng, không gồm đội sale.
export function gomIn(d1, d0, { kenh, tu, den, moc, ns }) {
  const n = soNgay(tu, den), n0d = soNgay(moc.tu, moc.den);
  const cu = new Map(gopCuaHang(d0, kenh).map((c) => [c.ma, c.dt])), ngay = cuaHangNgay(d1, kenh, n);
  const coDs = new Set((d1?.ky || []).filter(([, k, dt]) => k === 'DS' && n0(dt) > 0).map(([ma]) => ma)), hau = kenh === 'CH' ? '_quay' : kenh === 'DS' ? '_doi' : '';
  const dauBan = new Map();
  (d0?.nc || []).forEach(([i, ma, k, dt]) => { if (k !== 'ONL_CH' && n0(dt) > 0 && (!dauBan.has(ma) || i < dauBan.get(ma))) dauBan.set(ma, i); });
  const ds = gopCuaHang(d1, kenh).map((c) => {
    const i0 = n0d >= 28 ? dauBan.get(c.ma) ?? 0 : 0, moiMo = i0 >= 7, bd = c.cd && c.bat_dau ? String(c.bat_dau).slice(0, 10) : '', s = ns?.get(c.ma) || {};
    return xong({ ...c, mocT: n0(cu.get(c.ma)), ngay: ngay.get(c.ma) || new Float64Array(n), sngay: bd && bd <= den ? soNgay(bd, den) : null, nguoi: n0(s['nv' + hau]), gio: n0(s['gio' + hau]), dtCo: n0(s['gio' + hau]) ? c.dt : 0,
      mo: !!c.cd && (!bd || bd <= den), dangSale: kenh === 'CH' && coDs.has(c.ma), moiMo: moiMo ? { tu: congNgay(moc.tu, i0), n: n0d - i0 } : null }, n, moiMo ? n0d - i0 : n0d);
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
  else if (kieu === 'sale') nhom = [nh('Đã sale', a.filter((r) => r.mo)), nh('Chưa sale', a.filter((r) => !r.mo))];
  else if (kieu === 'tg') nhom = [nh('Tăng', a.filter((r) => n0(r.chenh) > 0)), nh('Giảm', a.filter((r) => n0(r.chenh) <= 0))];
  else nhom = [{ ten: '', ds: a, tong }];
  return { nhom: nhom.filter((g) => g.ds.length), tong, so: a.length, tang: a.filter((r) => n0(r.chenh) > 0).length, giam: a.filter((r) => n0(r.chenh) < 0).length };
}
export const dauTen = (r) => (r.dangSale ? '*' : '') + (r.moiMo ? '¹' : '');
export function ghiChu(ds, moc, { cot, den, kenhTen, kenh }) {
  const o = [], co = (k) => cot.some((c) => c.k === k);
  if (co('sngay')) o.push(`Số ngày sale: tính từ ngày cửa hàng bắt đầu chương trình sale đến ${ddmm(den)}; để trống là chưa sale.`);
  if (COT_NS.some(co)) o.push(`Nhân sự và giờ công theo chấm công${kenh === 'CH' ? ', chỉ nhân viên cửa hàng, không gồm đội sale' : ''}; gồm cả giờ chờ duyệt và chưa giải trình.`);
  if (ds.some((r) => r.dangSale)) o.push('* Có đội sale bán tại cửa hàng trong kỳ, phần đó không nằm trong bảng này.');
  const mm = ds.filter((r) => r.moiMo);
  if (mm.length && (co('lech') || co('moc') || co('chenh'))) o.push(`¹ Mở bán giữa ${moc.cot}${mm.length === 1 ? ` (từ ${ddmm(mm[0].moiMo.tu)})` : ''}: trung bình tính trên số ngày đã bán; dòng Tổng chia đủ ${fmt(soNgay(moc.tu, moc.den))} ngày.`);
  o.push(`Doanh thu ${kenhTen.toLowerCase()}, gồm mũ bảo hiểm và nón vải; không tính TikTok, phụ kiện, túi và bao bì.`);
  return o;
}
