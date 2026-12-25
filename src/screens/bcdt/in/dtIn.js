// NEW - 3.248.0: IN DOANH THU TỪNG CỬA HÀNG — gom số và định nghĩa cột dùng chung cho màn xem trước (InDoanhThu.jsx) và tệp in (pdfDoanhThu.js).
// Bảng in dùng cùng cột, cùng tên gọi, cùng cách sắp xếp với bảng trên màn (../ch/cotCh.js, ../ch/sapHai.js, ../ten.js). Tiền bỏ 3 số 0 cuối.
// Số lấy từ fn_bc_ch (SQL 395), gọi 2 lần: kỳ đang in và kỳ so sánh. Dòng Tổng = tổng doanh thu của các cửa hàng đang in.
// Cửa hàng bắt đầu bán từ giữa một mốc dài (tháng 11): trung bình tính trên số ngày đã bán (đánh dấu ¹).
import { n0, fmt, ddmm, ngayVN, congNgay, soNgay, dsNgay, thuCua, KV_TEN, KV_THU_TU } from '../chung.js';
import { gopCuaHang, cuaHangNgay } from '../ch/tienIch.js';
import { TEN, ngh, tenSo, tenKyTruoc } from '../ten.js';
import { cotGoc, dongCh, congDs, cauHq, HQ, COT_NS, COT_T11, NHOM_COT } from '../ch/cotCh.js';
import { xepHai, LOAI_CH } from '../ch/sapHai.js';
export { congDs, cauHq, COT_NS, COT_T11, NHOM_COT };

export const NHOM_IN = [['', 'Không chia nhóm'], ['kv', 'Theo khu vực'], ['sale', 'Theo loại cửa hàng'], ['tg', 'Tăng / giảm'], ['hq', 'Theo đánh giá']];
export const LOC_IN = [['', 'Tất cả'], ...Object.entries(HQ).map(([h, [t]]) => ['hq' + h, t])];

// kỳ so sánh: mỗi lựa chọn là một khoảng ngày
export function dsMoc(tu, den) {
  const n = soNgay(tu, den), mot = n === 1, cuoi = congNgay(tu.slice(0, 8) + '01', -1), dauT = cuoi.slice(0, 8) + '01';
  const o = [{ k: 'ky0', ten: mot ? 'Hôm trước' : `Kỳ trước (${fmt(n)} ngày liền trước)`, so: tenSo(n), cot: tenKyTruoc(n), tu: congNgay(tu, -n), den: congNgay(tu, -1) }];
  if (mot) o.push({ k: 'ct', ten: 'Cùng thứ tuần trước', so: 'So cùng thứ tuần trước', cot: 'cùng thứ tuần trước', tu: congNgay(tu, -7), den: congNgay(tu, -7) });
  if (n !== 7) o.push({ k: '7', ten: 'Trung bình 7 ngày trước', so: 'So 7 ngày trước', cot: '7 ngày trước', tu: congNgay(tu, -7), den: congNgay(tu, -1) });
  if (cuoi.slice(0, 7) !== '2026-11') o.push({ k: 'tt', ten: `Trung bình tháng ${cuoi.slice(5, 7)}/${cuoi.slice(0, 4)}`, so: `So tháng ${Number(cuoi.slice(5, 7))}`, cot: `tháng ${Number(cuoi.slice(5, 7))}`, tu: dauT, den: cuoi });
  o.push({ k: 't11', ten: 'Trung bình tháng 11/2026', so: TEN.t11, cot: 'tháng 11', tu: '2026-11-01', den: '2026-11-30' });
  return o;
}
export const kyChu = (tu, den) => (tu === den ? `${thuCua(tu)} ngày ${ngayVN(tu)}` : `${ddmm(tu)} – ${ngayVN(den)} (${fmt(soNgay(tu, den))} ngày)`);

// các cột chọn được: danh sách chung ở ch/cotCh.js, thêm cách ghi trên giấy; nhom 'ngay': các cột từng ngày / từng tuần
export function dsCot({ tu, den, moc, tuan, tat, nhieuKv, t11Het }) {
  const n = soNgay(tu, den), mot = n === 1, o = cotGoc({ n, so: moc.so, cu: moc.cot, cuMot: moc.tu === moc.den, tat, nhieuKv, t11Het }).filter((c) => c.k !== 't11' || moc.k !== 't11');   // đang so với tháng 11 thì không lặp cột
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
export const COT_DAU = ['tong', 'dtn', 'lech', 't11', 'sngay', 'ngay'];

// d1 = fn_bc_ch kỳ in · d0 = fn_bc_ch kỳ so sánh · ns = Map mã cửa hàng → dòng fn_bc_ns (nhân sự, giờ công của kỳ in và kỳ so sánh; null = chưa tải) → { ds, n, nMoc }
// Bán tại cửa hàng thì lấy nhân viên cửa hàng, không gồm đội sale.
export function gomIn(d1, d0, { kenh, tu, den, moc, ns, t11 }) {
  const n = soNgay(tu, den), n0d = soNgay(moc.tu, moc.den);
  const cu = new Map(gopCuaHang(d0, kenh).map((c) => [c.ma, c.dt])), ngay = cuaHangNgay(d1, kenh, n);
  const coDs = new Set((d1?.ky || []).filter(([, k, dt]) => k === 'DS' && n0(dt) > 0).map(([ma]) => ma));
  const dauBan = new Map();
  (d0?.nc || []).forEach(([i, ma, k, dt]) => { if (k !== 'ONL_CH' && n0(dt) > 0 && (!dauBan.has(ma) || i < dauBan.get(ma))) dauBan.set(ma, i); });
  const ds = gopCuaHang(d1, kenh).map((c) => {
    const i0 = n0d >= 28 ? dauBan.get(c.ma) ?? 0 : 0, moiMo = i0 >= 7;
    return dongCh(c, { mocT: cu.get(c.ma), ngay: ngay.get(c.ma), s: ns?.get(c.ma), t11: t11?.get(c.ma), kenh, den, n, n0d: moiMo ? n0d - i0 : n0d, them: { dangSale: kenh === 'CH' && coDs.has(c.ma), moiMo: moiMo ? { tu: congNgay(moc.tu, i0), n: n0d - i0 } : null } });
  });
  return { ds, n, nMoc: n0d };
}

// lọc, sắp xếp, chia nhóm → { nhom: [{ ten, ds, tong }], tong, so }
export function xepIn({ ds, n, nMoc }, { loc, boTrong, sx, cot, chia: kieu }) {
  let a = ds.filter((r) => (loc?.startsWith('hq') ? r.hq === Number(loc[2]) : true));
  a = a.filter((r) => (boTrong ? r.dt !== 0 : r.hd !== false || r.dt || r.mocT));
  a = xepHai(a, sx, (r, k) => cot.find((x) => x.k === k)?.lay(r));   // sắp hai cột cùng lúc
  const tong = congDs(a, n, nMoc);
  const nh = (ten, d) => ({ ten, ds: d, tong: congDs(d, n, nMoc) });
  let nhom;
  if (kieu === 'kv') nhom = KV_THU_TU.map((k) => nh(KV_TEN[k] || k, a.filter((r) => r.kv === k)));
  else if (kieu === 'sale') nhom = [nh(LOAI_CH[0][1], a.filter((r) => r.mo)), nh(LOAI_CH[1][1], a.filter((r) => !r.mo))];
  else if (kieu === 'tg') nhom = [nh('Tăng', a.filter((r) => n0(r.chenh) > 0)), nh('Giảm', a.filter((r) => n0(r.chenh) <= 0))];
  else if (kieu === 'hq') nhom = [...Object.entries(HQ).map(([h, [t]]) => nh(t, a.filter((r) => r.hq === Number(h)))), nh('Chưa đủ số để đánh giá', a.filter((r) => !r.hq))];
  else nhom = [{ ten: '', ds: a, tong }];
  return { nhom: nhom.filter((g) => g.ds.length), tong, so: a.length, hq: cauHq(a), tang: a.filter((r) => n0(r.chenh) > 0).length, giam: a.filter((r) => n0(r.chenh) < 0).length };
}
export const dauTen = (r) => (r.dangSale ? '*' : '') + (r.moiMo ? '¹' : '');
export function ghiChu(ds, moc, { cot, den, kenhTen, kenh }) {
  const o = [], co = (k) => cot.some((c) => c.k === k);
  if (co('sngay')) o.push(`Số ngày sale: tính từ ngày cửa hàng bắt đầu chương trình sale đến ${ddmm(den)}; để trống là chưa sale.`);
  if (co('t11')) o.push(`So tháng 11: so với trung bình ngày tháng 11${cot.t11Het ? '' : ', chỉ cửa hàng đang triển khai sale'}.`);
  if (COT_NS.some(co)) o.push(`Nhân sự và giờ công theo chấm công${kenh === 'CH' ? ', chỉ nhân viên cửa hàng, không gồm đội sale' : ''}; gồm cả giờ chờ duyệt và chưa giải trình. Cửa hàng không có giờ công trong kỳ thì không tính vào doanh thu / giờ công.${co('nvk') ? ' Nhân sự: số người đã làm trong kỳ, người làm ở hai cửa hàng được tính ở cả hai.' : ''}`);
  if (co('hq') || co('dtgl')) o.push(`Đánh giá: so doanh thu mỗi giờ công với ${moc.cot}. Tăng, kém hiệu quả là doanh thu tăng nhưng mỗi giờ công bán ít hơn.`);
  if (ds.some((r) => r.dangSale)) o.push('* Có đội sale bán tại cửa hàng trong kỳ, phần đó không nằm trong bảng này.');
  const mm = ds.filter((r) => r.moiMo);
  if (mm.length && (co('lech') || co('moc') || co('chenh'))) o.push(`¹ Mở bán giữa ${moc.cot}${mm.length === 1 ? ` (từ ${ddmm(mm[0].moiMo.tu)})` : ''}: trung bình tính trên số ngày đã bán; dòng Tổng chia đủ ${fmt(soNgay(moc.tu, moc.den))} ngày.`);
  o.push(`Doanh thu ${kenhTen.toLowerCase()}, gồm mũ bảo hiểm và nón vải; không tính TikTok, phụ kiện, túi và bao bì.`);
  return o;
}
