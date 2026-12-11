// NEW - 3.187.0: QUẢN TRỊ — Báo cáo PDF khổ A4 (in giấy, trình bày) + Dữ liệu Excel, đúng kỳ đang xem.
import { MAU, so, tyTrong, lech, muc, dauTrang, luoiKpi, diemChinh as hopDiem, bieuDoCot, bang, taiLieu, taoPdfBlob } from '../../lib/bao-cao/pdf.js';
import { excelBlob } from '../../lib/bao-cao/excel.js';
import { fmt, tien, tbN, tbTien, ngayVN, ngayNgan, n0, pt, KHOI, KENH_BAN, NGANH_DS,
  tongKenh, theoNgay, maTran, theoDv, theoNganh, thangNay, canhBao, diemChinh } from './chung.js';

const ky = (c) => `${ngayVN(c.tu)} – ${ngayVN(c.den)} · ${c.n} ngày`;
const kyTruoc = (c) => `${ngayNgan(c.tu0)} – ${ngayNgan(c.den0)}`;
const tenFile = (c, duoi) => `Quan_tri_${String(c.tu).replace(/-/g, '')}_${String(c.den).replace(/-/g, '')}.${duoi}`;
const lechTxt = (moi, cu) => { const x = lech(moi, cu); return { text: x.text, color: x.color, bold: true }; };
const MUC_MAU = { do: MAU.do, vang: MAU.vang, xanh: MAU.xanh };

const cotDv = (n, { coDon = false, coSale = false, nhanTen = 'Đơn vị' } = {}) => [
  { ten: nhanTen, rong: '*', f: (r) => ({ text: r.ten, bold: true }) },
  { ten: 'Doanh thu', rong: 56, canh: 'center', f: (r) => tien(r.dt) },
  { ten: 'TB / ngày', rong: 48, canh: 'center', f: (r) => tbTien(r.dt, n) },
  { ten: 'So kỳ trước', rong: 44, canh: 'center', f: (r) => (r.dt0 ? lechTxt(r.dt, r.dt0) : '—') },
  { ten: 'SL', rong: 34, canh: 'center', f: (r) => so(r.sl) },
  { ten: 'BH', rong: 30, canh: 'center', f: (r) => so(r.BH) },
  { ten: 'NV', rong: 30, canh: 'center', f: (r) => so(r.NV) },
  ...(coSale ? [{ ten: '% sale', rong: 34, canh: 'center', f: (r) => pt(r.dt_sale, r.dt) }] : []),
  ...(coDon ? [{ ten: 'Đơn', rong: 34, canh: 'center', f: (r) => so(r.so_don) }, { ten: 'Huỷ / hoàn', rong: 40, canh: 'center', f: (r) => pt(r.dt_tra, r.dt + r.dt_tra) }]
    : [{ ten: 'Bán cuối', rong: 40, canh: 'center', f: (r) => (r.cuoi ? ngayNgan(r.cuoi) : '—') }]),
];
const tongDv = (ds, ten) => ds.reduce((o, r) => ({ ...o, dt: o.dt + r.dt, dt0: o.dt0 + r.dt0, sl: o.sl + r.sl, BH: o.BH + r.BH, NV: o.NV + r.NV,
  dt_sale: o.dt_sale + r.dt_sale, so_don: o.so_don + r.so_don, dt_tra: o.dt_tra + r.dt_tra }),
{ ten, dt: 0, dt0: 0, sl: 0, BH: 0, NV: 0, dt_sale: 0, so_don: 0, dt_tra: 0, cuoi: null });

export async function taoPdf(c, { nguoi }, bao) {
  bao('Đang dựng báo cáo…', 0.2);
  const n = c.n;
  const { ds, tong, tong0, pk } = tongKenh(c);
  const ngay = theoNgay(c);
  const mt = maTran(c);
  const th = thangNay(c);
  const cb = canhBao(c);
  const ch = theoDv(c, 'CH'), doi = theoDv(c, 'DOI'), onl = theoDv(c, 'ONL').filter((x) => x.dt || x.so_don || x.dt_tra);
  const ng = theoNganh(c);
  const noiDung = [
    dauTrang({ tieuDe: 'Quản Trị · Doanh thu toàn công ty', ky: ky(c), soSanh: `kỳ trước ${kyTruoc(c)}`, loc: 'Cửa hàng · Online · Đội sale — không gồm phụ kiện' }),
    luoiKpi([
      // 3.190.0: số lớn là TRUNG BÌNH / NGÀY, tổng kỳ ở dòng dưới (giống màn hình)
      { ten: 'Doanh thu · TB / ngày', so: tbTien(tong.dt, n), phu: `tổng ${tien(tong.dt)}`, lech: lech(tong.dt, tong0.dt) },
      { ten: 'Số lượng · TB / ngày', so: `${tbN(tong.sl, n)} cái`, phu: `tổng ${fmt(tong.sl)} cái`, lech: lech(tong.sl, tong0.sl) },
      ...ds.map((k) => ({ ten: `${k.ngan} · TB / ngày`, so: tbTien(k.x.dt, n), phu: `tổng ${tien(k.x.dt)} · ${tyTrong(k.x.dt, tong.dt)}`, lech: lech(k.x.dt, k.x0.dt) })),
      { ten: 'Phụ kiện (riêng)', so: fmt(pk.sl), phu: tien(pk.dt) },
      { ten: 'Cần xử lý', so: fmt(cb.filter((x) => x.muc === 'do').length), phu: `${fmt(cb.filter((x) => x.muc === 'vang').length)} điểm cần xem`, mau: cb.some((x) => x.muc === 'do') ? MAU.do : undefined },
    ]),
    hopDiem(diemChinh(c)),
    muc('Doanh thu theo ngày', 'chồng theo 4 kênh bán'),
    bieuDoCot(ngay.map((r) => ({ nhan: ngayNgan(r.ngay), nhanDu: ngayVN(r.ngay), phan: KENH_BAN.map((k) => ({ v: r[k.k], mau: k.mau })) })),
      { chuThich: KENH_BAN.map((k) => ({ ten: k.ngan, mau: k.mau })) }),
    muc('Kênh bán × ngành hàng', 'doanh thu · số lượng'),
    bang([
      { ten: 'Kênh bán', rong: '*', f: (r) => ({ text: r.ten, bold: true }) },
      ...NGANH_DS.filter((g) => g !== '?').map((g) => ({ ten: g, rong: 74, canh: 'center', f: (r) => (r[g].sl ? `${tien(r[g].dt)} · ${so(r[g].sl)}` : '—') })),
      { ten: 'Tổng (không PK)', rong: 84, canh: 'center', f: (r) => ({ text: `${tien(r.BH.dt + r.NV.dt + r['?'].dt)} · ${so(r.BH.sl + r.NV.sl + r['?'].sl)}`, bold: true }) },
    ], mt),
    muc('Tháng này', `${ngayVN(th.tu)} – ${ngayVN(th.den)} · đã qua ${th.qua} / ${th.tong} ngày`),
    bang([
      { ten: 'Khối', rong: '*', f: (r) => ({ text: r.ten, bold: r.khoi === 'TONG' }) },
      { ten: 'Đã đạt', rong: 60, canh: 'center', f: (r) => tien(r.dt) },
      { ten: 'Số lượng', rong: 46, canh: 'center', f: (r) => so(r.sl) },
      { ten: 'Mục tiêu', rong: 60, canh: 'center', f: (r) => (r.muc?.dt ? tien(r.muc.dt) : '—') },
      { ten: '% đạt', rong: 40, canh: 'center', f: (r) => (r.dat != null ? `${Math.round(r.dat * 100)}%` : '—') },
      { ten: 'Dự báo cuối tháng', rong: 66, canh: 'center', f: (r) => tien(r.du) },
      { ten: '% dự báo', rong: 44, canh: 'center', f: (r) => (r.datDu != null ? { text: `${Math.round(r.datDu * 100)}%`, bold: true, color: r.datDu < 0.9 ? MAU.do : MAU.xanh } : '—') },
      { ten: 'Cần / ngày', rong: 54, canh: 'center', f: (r) => (r.canNgay != null ? tien(r.canNgay) : '—') },
    ], th.dong),
    muc('Kiểm soát', `${cb.length} điểm`, { truocTrang: true }),
    bang([
      { ten: 'Mức', rong: 40, canh: 'center', f: (r) => ({ text: r.muc === 'do' ? 'Xử lý' : r.muc === 'vang' ? 'Xem' : 'Ổn', bold: true, color: MUC_MAU[r.muc] }) },
      { ten: 'Nhóm', rong: 58, k: 'nhom' },
      { ten: 'Nội dung', rong: '*', f: (r) => ({ stack: [{ text: r.tieu, bold: true }, { text: r.chi, color: MAU.ink2 },
        ...(r.ds?.length ? [{ text: r.ds.slice(0, 8).join(' · ') + (r.ds.length > 8 ? ` · và ${r.ds.length - 8} mục khác` : ''), color: MAU.mo }] : [])] }) },
    ], cb, { rongTrong: 'Không có điểm nào cần chú ý' }),
    muc('Cửa hàng', `${ch.length} cửa hàng / điểm bán · xếp theo doanh thu`, { truocTrang: true }),
    bang(cotDv(n, { coSale: true, nhanTen: 'Cửa hàng' }), ch, { tong: tongDv(ch, `Tổng ${ch.length} cửa hàng`) }),
    muc('Đội sale', `${doi.length} đội · mỗi đội tính như 1 cửa hàng`, { truocTrang: true }),
    bang(cotDv(n, { nhanTen: 'Đội' }), doi, { tong: tongDv(doi, `Tổng ${doi.length} đội`) }),
    muc('Online', `${onl.length} kênh / sàn`),
    bang(cotDv(n, { coDon: true, nhanTen: 'Kênh' }), onl, { tong: tongDv(onl, `Tổng ${onl.length} kênh`) }),
    muc('Ngành hàng', 'doanh thu · số lượng theo khối'),
    bang([
      { ten: 'Ngành', rong: '*', f: (r) => ({ text: r.ten || r.nganh, bold: true }) },
      { ten: 'Doanh thu', rong: 56, canh: 'center', f: (r) => tien(r.dt) },
      { ten: 'So kỳ trước', rong: 44, canh: 'center', f: (r) => (r.dt0 ? lechTxt(r.dt, r.dt0) : '—') },
      { ten: 'SL', rong: 40, canh: 'center', f: (r) => so(r.sl) },
      { ten: 'Giá TB', rong: 46, canh: 'center', f: (r) => tien(r.gia) },
      ...['CH', 'ONL', 'DOI'].map((k) => ({ ten: KHOI[k].ten, rong: 62, canh: 'center', f: (r) => (r[k + '_sl'] ? `${tien(r[k + '_dt'])} · ${so(r[k + '_sl'])}` : '—') })),
    ], ng),
  ];
  bao('Đang tạo file PDF…', 0.6);
  const blob = await taoPdfBlob(taiLieu({ tieuDeTrang: `Quản Trị · ${ky(c)}`, nguoi, luc: new Date().toLocaleString('vi'), noiDung, caoDau: 134 }));
  return { blob, ten: tenFile(c, 'pdf') };
}

const cotDvX = (n, khoi) => [
  { ten: 'Mã', k: 'dv', w: 10 }, { ten: khoi === 'ONL' ? 'Kênh' : khoi === 'DOI' ? 'Đội' : 'Cửa hàng', k: 'ten', w: 26 },
  { ten: khoi === 'ONL' ? 'Nhóm' : 'Khu vực', k: 'kv', w: 16 },
  { ten: 'Doanh thu', k: 'dt', kieu: 'tien' }, { ten: 'TB / ngày', f: (r) => r.dt / n, kieu: 'tien' }, { ten: 'DT kỳ trước', k: 'dt0', kieu: 'tien' },
  { ten: 'Tăng / giảm', f: (r) => (r.lech == null ? null : r.lech / 100), kieu: 'pt' },
  { ten: 'Số lượng', k: 'sl', kieu: 'so' }, { ten: 'SL kỳ trước', k: 'sl0', kieu: 'so' },
  { ten: 'SL BH', k: 'BH', kieu: 'so' }, { ten: 'SL NV', k: 'NV', kieu: 'so' }, { ten: 'SL PK (riêng)', k: 'PK', kieu: 'so' }, { ten: 'DT PK (riêng)', k: 'dt_pk', kieu: 'tien' },
  { ten: 'DT bán chính', k: 'dt_chinh', kieu: 'tien' }, { ten: 'DT hàng sale', k: 'dt_sale', kieu: 'tien' }, { ten: '% sale', f: (r) => r.ty_sale, kieu: 'pt' },
  { ten: khoi === 'ONL' ? 'SL huỷ / hoàn' : 'SL trả', k: 'sl_tra', kieu: 'so' }, { ten: khoi === 'ONL' ? 'Giá trị huỷ / hoàn' : 'DT trả', k: 'dt_tra', kieu: 'tien' },
  { ten: 'SL dưới 70% giá', k: 'sl_dg', kieu: 'so' }, { ten: 'Chênh giá niêm yết', k: 'dt_ch', kieu: 'tien' },
  ...(khoi === 'ONL' ? [{ ten: 'Số đơn', k: 'so_don', kieu: 'so' }, { ten: 'Đơn huỷ / hoàn', k: 'don_huy', kieu: 'so' }, { ten: 'Giá trị TB / đơn', k: 'gtd', kieu: 'tien' }]
    : [{ ten: 'Bán cuối', k: 'cuoi', w: 11 }]),
];

export async function taoExcel(c, bao) {
  bao('Đang dựng dữ liệu…', 0.3);
  const n = c.n, ghi = `${ky(c)} · không gồm phụ kiện trừ cột ghi "riêng"`;
  const { ds, tong, tong0, pk } = tongKenh(c);
  const blob = await excelBlob([
    { ten: 'Kênh bán', tieuDe: 'Quản Trị — 4 kênh bán', ghiChu: ghi, dong: [...ds.map((k) => ({ ten: k.ten, ...k.x, dt0: k.x0.dt, sl0: k.x0.sl })),
      { ten: 'Phụ kiện (riêng)', ...pk, dt0: tongKenh(c).pk0.dt, sl0: tongKenh(c).pk0.sl }], cot: [
      { ten: 'Kênh bán', k: 'ten', w: 30 }, { ten: 'Doanh thu', k: 'dt', kieu: 'tien' }, { ten: 'TB / ngày', f: (r) => r.dt / n, kieu: 'tien' },
      { ten: 'Tỷ trọng', f: (r) => (r.ten.startsWith('Phụ') || !tong.dt ? null : r.dt / tong.dt), kieu: 'pt' },
      { ten: 'DT kỳ trước', k: 'dt0', kieu: 'tien' }, { ten: 'Số lượng', k: 'sl', kieu: 'so' }, { ten: 'SL kỳ trước', k: 'sl0', kieu: 'so' },
      { ten: 'SL trả / huỷ', k: 'sl_tra', kieu: 'so' }, { ten: 'DT trả / huỷ', k: 'dt_tra', kieu: 'tien' }],
      tong: { ten: 'TỔNG (không PK)', dt: tong.dt, dt0: tong0.dt, sl: tong.sl, sl0: tong0.sl, sl_tra: tong.sl_tra, dt_tra: tong.dt_tra } },
    { ten: 'Theo ngày', tieuDe: 'Doanh thu theo ngày × kênh bán', ghiChu: ghi, dong: theoNgay(c), cot: [
      { ten: 'Ngày', k: 'ngay', w: 11 }, { ten: 'Doanh thu', k: 'dt', kieu: 'tien' }, { ten: 'Số lượng', k: 'sl', kieu: 'so' },
      ...KENH_BAN.map((k) => ({ ten: k.ngan, k: k.k, kieu: 'tien' }))] },
    { ten: 'Kênh x Ngành', tieuDe: 'Kênh bán × ngành hàng', ghiChu: ghi, dong: maTran(c), cot: [
      { ten: 'Kênh bán', k: 'ten', w: 30 },
      ...NGANH_DS.flatMap((g) => [{ ten: `DT ${g}`, f: (r) => r[g].dt, kieu: 'tien' }, { ten: `SL ${g}`, f: (r) => r[g].sl, kieu: 'so' }])] },
    { ten: 'Tháng này', tieuDe: `Tiến độ tháng · đã qua ${thangNay(c).qua} / ${thangNay(c).tong} ngày`, ghiChu: ghi, dong: thangNay(c).dong, cot: [
      { ten: 'Khối', k: 'ten', w: 18 }, { ten: 'Đã đạt', k: 'dt', kieu: 'tien' }, { ten: 'Số lượng', k: 'sl', kieu: 'so' },
      { ten: 'Mục tiêu DT', f: (r) => r.muc?.dt ?? null, kieu: 'tien' }, { ten: 'Mục tiêu SL', f: (r) => r.muc?.sl ?? null, kieu: 'so' },
      { ten: '% đạt', f: (r) => r.dat, kieu: 'pt' }, { ten: 'Dự báo cuối tháng', k: 'du', kieu: 'tien' }, { ten: '% dự báo', f: (r) => r.datDu, kieu: 'pt' },
      { ten: 'Cần / ngày còn lại', f: (r) => r.canNgay, kieu: 'tien' }] },
    { ten: 'Cửa hàng', tieuDe: 'Theo cửa hàng / điểm bán', ghiChu: ghi, dong: theoDv(c, 'CH'), cot: cotDvX(n, 'CH') },
    { ten: 'Đội sale', tieuDe: 'Theo đội sale (mỗi đội = 1 cửa hàng)', ghiChu: ghi, dong: theoDv(c, 'DOI'), cot: cotDvX(n, 'DOI') },
    { ten: 'Online', tieuDe: 'Theo kênh / sàn online', ghiChu: ghi, dong: theoDv(c, 'ONL'), cot: cotDvX(n, 'ONL') },
    { ten: 'Ngành hàng', tieuDe: 'Theo ngành hàng (gồm phụ kiện)', ghiChu: `${ky(c)}`, dong: theoNganh(c), cot: [
      { ten: 'Ngành', k: 'nganh', w: 8 }, { ten: 'Tên', k: 'ten', w: 18 }, { ten: 'Doanh thu', k: 'dt', kieu: 'tien' }, { ten: 'DT kỳ trước', k: 'dt0', kieu: 'tien' },
      { ten: 'Số lượng', k: 'sl', kieu: 'so' }, { ten: 'SL kỳ trước', k: 'sl0', kieu: 'so' }, { ten: 'Giá TB', k: 'gia', kieu: 'tien' }, { ten: 'DT hàng sale', k: 'dt_sale', kieu: 'tien' },
      ...['CH', 'ONL', 'DOI'].flatMap((k) => [{ ten: `DT ${KHOI[k].ten}`, k: k + '_dt', kieu: 'tien' }, { ten: `SL ${KHOI[k].ten}`, k: k + '_sl', kieu: 'so' }])] },
    { ten: 'Kiểm soát', tieuDe: 'Các điểm kiểm soát', ghiChu: ky(c), dong: canhBao(c), cot: [
      { ten: 'Mức', f: (r) => (r.muc === 'do' ? 'Cần xử lý' : r.muc === 'vang' ? 'Cần xem' : 'Ổn'), w: 11 }, { ten: 'Nhóm', k: 'nhom', w: 12 },
      { ten: 'Nội dung', k: 'tieu', w: 50 }, { ten: 'Giải thích', k: 'chi', w: 50 }, { ten: 'Chi tiết', f: (r) => (r.ds || []).join('\n'), w: 70 }] },
  ]);
  return { blob, ten: tenFile(c, 'xlsx') };
}
export { n0 };
