// NEW - 3.186.0: SALE CỬA HÀNG — Báo cáo PDF khổ A4 (để in giấy) + Dữ liệu Excel, đúng phạm vi / kỳ đang xem.
import { MAU, RONG, so, tyTrong, lech, muc, dauTrang, luoiKpi, diemChinh as hopDiem, bieuDoCot, bang, khoi, taiLieu, taoPdfBlob } from '../../lib/bao-cao/pdf.js';
import { excelBlob } from '../../lib/bao-cao/excel.js';
import { fmt, tien, tbN, tbTien, ngayVN, ngayNgan, n0, pt, giam, ngayHet, tinhTruocSau, theoKhuVuc, diemChinh, MAU_SALE, MAU_KHAC, tenNhomSale,
  gopCuaHang, doanhThuNgay, cotKy, trieu } from './chung.jsx';
// NEW - 3.195.0: nhóm sale + ngày triển khai trong báo cáo (CH chưa triển khai không vào trung bình trước / sau)
const nhomNgan = (r) => (!r.ma_ch ? '' : r.nhom ? 'N' + r.nhom : '—');   // dòng Tổng không có ma_ch → để trống

const ky = (d) => `${ngayVN(d.tu)} – ${ngayVN(d.den)} · ${d.so_ngay} ngày`;
const kyTruoc = (d) => `${ngayNgan(d.tu0)} – ${ngayNgan(d.den0)}`;
const tenFile = (d, duoi) => `Sale_cua_hang_${String(d.tu).replace(/-/g, '')}_${String(d.den).replace(/-/g, '')}.${duoi}`;
const lechTxt = (moi, cu) => { const x = lech(moi, cu); return { text: x.text, color: x.color, bold: true }; };

export async function taoPdf(d, { pham, nguoi }, bao) {
  bao('Đang dựng báo cáo…', 0.2);
  const n = d.so_ngay || 1, tq = d.tq || {}, tq0 = d.tq0 || {};
  const ts = tinhTruocSau(d);
  const kv = theoKhuVuc(d.theo_ch);
  const sp = d.theo_sp || [];
  const tonSale = (d.theo_ch || []).reduce((s, c) => s + n0(c.ton_sale), 0);
  const noiDung = [
    dauTrang({ tieuDe: 'Sale cửa hàng', ky: ky(d), soSanh: `kỳ trước ${kyTruoc(d)}`, loc: pham }),
    luoiKpi([
      { ten: 'Doanh số', so: tien(tq.dt), phu: `TB ${tbTien(tq.dt, n)} / ngày`, lech: lech(tq.dt, tq0.dt) },
      { ten: 'Số lượng bán', so: fmt(tq.sl), phu: `TB ${tbN(tq.sl, n)} / ngày`, lech: lech(tq.sl, tq0.sl) },
      { ten: 'Doanh số hàng sale', so: tien(tq.dt_sale), phu: `${pt(tq.dt_sale, tq.dt)} · TB ${tbTien(tq.dt_sale, n)} / ngày`, lech: lech(tq.dt_sale, tq0.dt_sale), mau: MAU_SALE },
      { ten: 'Số lượng hàng sale', so: fmt(tq.sl_sale), phu: `TB ${tbN(tq.sl_sale, n)} cái / ngày`, lech: lech(tq.sl_sale, tq0.sl_sale), mau: MAU_SALE },
      { ten: 'Mã sale có bán', so: fmt(tq.so_ma_ban), phu: `trên ${fmt(sp.length)} mã có hàng / có bán` },
      { ten: 'Cửa hàng có bán sale', so: `${fmt((d.theo_ch || []).filter((c) => n0(c.sl_sale)).length)} / ${fmt(d.so_ch_chon)}`, phu: 'cửa hàng trong phạm vi' },
      { ten: 'Tồn hàng sale tại CH', so: fmt(tonSale), phu: ngayHet(tonSale, tq.sl_sale, n) ? `đủ bán ~${fmt(ngayHet(tonSale, tq.sl_sale, n))} ngày` : 'cái' },
      { ten: 'Hiệu quả riêng chiến dịch', so: ts.chenh == null ? '—' : `${ts.chenh >= 0 ? '+' : '−'}${Math.abs(ts.chenh).toLocaleString('vi', { maximumFractionDigits: 1 })} điểm %`, phu: 'tăng trưởng so với đối chứng' },
    ]),
    hopDiem(diemChinh(d)),
    muc('Doanh số theo ngày', 'cam = hàng sale chiến dịch · xanh = hàng thường'),
    bieuDoCot((d.theo_ngay || []).map((r) => ({ nhan: ngayNgan(r.ngay), nhanDu: ngayVN(r.ngay), phan: [{ v: n0(r.dt) - n0(r.dt_sale), mau: MAU_KHAC }, { v: n0(r.dt_sale), mau: MAU_SALE }] })),
      { chuThich: [{ ten: 'Hàng sale chiến dịch', mau: MAU_SALE }, { ten: 'Hàng thường', mau: MAU_KHAC }] }),
    muc('Trước / sau triển khai', `TB / cửa hàng / ngày · trước = ${ts.nT} ngày trước mốc${ts.chua.length ? ` · ${ts.chua.length} CH chưa triển khai không tính` : ''}`),
    bang([
      { ten: 'Nhóm', rong: '*', f: (r) => ({ text: r.ten, bold: true }) },
      { ten: 'Số CH', rong: 40, canh: 'center', f: (r) => fmt(r.so_ch) },
      { ten: 'DS / ngày trước', rong: 70, canh: 'center', f: (r) => tien(r.x.tb_truoc) },
      { ten: 'DS / ngày sau', rong: 70, canh: 'center', f: (r) => (r.x.tb_sau == null ? '—' : tien(r.x.tb_sau)) },
      { ten: 'Tăng / giảm', rong: 56, canh: 'center', f: (r) => (r.x.tb_sau == null ? '—' : lechTxt(r.x.tb_sau, r.x.tb_truoc)) },
      { ten: 'SL / ngày trước', rong: 58, canh: 'center', f: (r) => tbN(r.x.sl_truoc, 1) },
      { ten: 'SL / ngày sau', rong: 58, canh: 'center', f: (r) => (r.x.sl_sau == null ? '—' : tbN(r.x.sl_sau, 1)) },
    ], [{ ten: 'Nhóm Sale cửa hàng', so_ch: ts.ds.length, x: ts.nhom }, { ten: 'Đối chứng (cửa hàng còn lại)', so_ch: ts.doiChung.so_ch, x: ts.doiChung }]),
    { text: '', margin: [0, 6, 0, 0] },
    bang([
      { ten: 'Cửa hàng', rong: '*', f: (r) => r.ten },
      { ten: 'Khu vực', rong: 66, f: (r) => r.kv },
      { ten: 'Nhóm', rong: 28, canh: 'center', f: (r) => nhomNgan(r) },
      { ten: 'Triển khai', rong: 40, canh: 'center', f: (r) => ngayNgan(r.bat_dau) },
      { ten: 'DS / ngày trước', rong: 60, canh: 'center', f: (r) => tien(r.tb_dt_truoc) },
      { ten: 'DS / ngày sau', rong: 60, canh: 'center', f: (r) => (r.tb_dt_sau == null ? '—' : tien(r.tb_dt_sau)) },
      { ten: 'Tăng / giảm', rong: 50, canh: 'center', f: (r) => (r.tb_dt_sau == null ? '—' : lechTxt(r.tb_dt_sau, r.tb_dt_truoc)) },
      { ten: 'DS sale / ngày', rong: 54, canh: 'center', f: (r) => (r.tb_dt_sale_sau == null ? '—' : tien(r.tb_dt_sale_sau)) },
    ], [...ts.ds].sort((a, b) => (b.tang ?? -1e9) - (a.tang ?? -1e9))),
    muc('Theo khu vực', `${kv.length} khu vực`, { truocTrang: true }),
    bang([
      { ten: 'Khu vực', rong: '*', f: (r) => ({ text: r.kv, bold: true }) },
      { ten: 'Số CH', rong: 34, canh: 'center', f: (r) => r.so_ch },
      { ten: 'Doanh số', rong: 56, canh: 'center', f: (r) => tien(r.dt) },
      { ten: 'TB / CH / ngày', rong: 56, canh: 'center', f: (r) => tbTien(r.dt / r.so_ch, n) },
      { ten: 'So kỳ trước', rong: 50, canh: 'center', f: (r) => lechTxt(r.dt, r.dt_truoc) },
      { ten: 'DS sale', rong: 52, canh: 'center', f: (r) => tien(r.dt_sale) },
      { ten: '% sale', rong: 36, canh: 'center', f: (r) => tyTrong(r.dt_sale, r.dt) },
      { ten: 'SL sale / ngày', rong: 46, canh: 'center', f: (r) => tbN(r.sl_sale, n) },
      { ten: 'CH chưa bán', rong: 40, canh: 'center', f: (r) => r.ch_chua_ban },
    ], kv),
    muc('Sản phẩm sale bán chạy (hạng A, B)', 'xếp theo doanh số hàng sale trong kỳ'),
    bang(spCot(n), sp.filter((r) => r.hang === 'A' || r.hang === 'B').slice(0, 60)),
    muc('Có hàng tại cửa hàng mà chưa bán (hạng D)', 'nhiều tồn nhất trước — xem lại trưng bày / điều chuyển'),
    bang([
      { ten: 'Mã', rong: '*', f: (r) => r.mtc }, { ten: 'Ngành', rong: 30, canh: 'center', k: 'nganh' },
      { ten: 'Giá sale', rong: 52, canh: 'center', f: (r) => so(r.gia_sale) }, { ten: 'Tồn tại CH', rong: 48, canh: 'center', f: (r) => so(r.ton_ch) },
      { ten: 'Số CH có tồn', rong: 50, canh: 'center', f: (r) => so(r.so_ch_ton) }, { ten: 'Kho tổng', rong: 48, canh: 'center', f: (r) => so(r.kho) },
    ], sp.filter((r) => r.hang === 'D').sort((a, b) => n0(b.ton_ch) - n0(a.ton_ch)).slice(0, 50), { rongTrong: 'Không có mã nào tồn mà chưa bán' }),
    ...xepHangPdf(d, n),       // NEW - 3.211.0: xếp hạng cửa hàng như Báo cáo DT khu vực
    ...theoNgayPdf(d, n),      // NEW - 3.211.0: doanh thu từng cửa hàng theo từng ngày (để cuối vì có thể là trang ngang)
  ];
  bao('Đang tạo file PDF…', 0.6);
  const blob = await taoPdfBlob(taiLieu({ tieuDeTrang: `Sale cửa hàng · ${ky(d)}`, nguoi, luc: new Date().toLocaleString('vi'), noiDung, caoDau: 134 }));
  return { blob, ten: tenFile(d, 'pdf') };
}
// tiền gọn cho ô bảng hẹp: dưới 1 triệu ghi theo nghìn (982k), từ 1 triệu như cũ (45,2 tr)
const tienK = (v) => (Math.abs(Number(v) || 0) >= 1e6 ? tien(v) : Math.round((Number(v) || 0) / 1e3).toLocaleString('vi') + 'k');
// NEW - 3.211.0: XẾP HẠNG CỬA HÀNG — cột giống Báo cáo DT của trợ lý khu vực (+ Hàng sale), xếp theo doanh thu
const tenChPdf = (r) => ({ text: [{ text: r.ten, bold: true }, { text: '\n' + [r.kv, r.nhom ? 'N' + r.nhom : null, r.bat_dau ? 'từ ' + ngayNgan(r.bat_dau) : 'chưa triển khai'].filter(Boolean).join(' · '), fontSize: 5.8, color: MAU.mo }] });
function xepHangPdf(d, n) {
  const ds = gopCuaHang(d).sort((a, b) => b.dt - a.dt).map((r, i) => ({ ...r, hang: i + 1 }));
  const T = ds.reduce((s, x) => { ['dt', 'sl', 'don', 'dt0', 'dt_sale', 'ton', 'dut', 'sap'].forEach((k) => { s[k] += x[k]; }); return s; },
    { dt: 0, sl: 0, don: 0, dt0: 0, dt_sale: 0, ton: 0, dut: 0, sap: 0 });
  const cot = [
    { ten: '#', rong: 12, canh: 'center', f: (r) => (r.hang ? { text: String(r.hang), color: MAU.mo } : '') },
    { ten: 'Cửa hàng', rong: '*', f: (r) => (r.hang ? tenChPdf(r) : { text: r.ten, bold: true }) },
    { ten: 'Doanh thu', rong: 42, canh: 'center', f: (r) => ({ text: tienK(r.dt), bold: true }) },
    ...(n > 1 ? [{ ten: 'TB / ngày', rong: 36, canh: 'center', f: (r) => tienK(r.dt / n) }] : []),
    { ten: 'So kỳ trước', rong: 37, canh: 'center', f: (r) => lechTxt(r.dt, r.dt0) },
    { ten: 'Sản phẩm', rong: 28, canh: 'center', f: (r) => so(r.sl) },
    { ten: 'Đơn', rong: 24, canh: 'center', f: (r) => so(r.don) },
    { ten: 'Giá TB / sp', rong: 30, canh: 'center', f: (r) => (r.sl > 0 ? tienK(r.dt / r.sl) : '—') },
    { ten: 'Hàng sale', rong: 42, canh: 'center', f: (r) => (r.dt_sale > 0 ? { text: [{ text: tienK(r.dt_sale) }, { text: ' ' + Math.round(r.dt_sale / Math.max(1, r.dt) * 100) + '%', color: MAU_SALE, fontSize: 6 }] } : '—') },
    { ten: 'Tồn', rong: 30, canh: 'center', f: (r) => so(r.ton) },
    { ten: 'Hết hàng', rong: 26, canh: 'center', f: (r) => (r.dut > 0 ? { text: so(r.dut), color: MAU.do, bold: true } : '—') },
    { ten: 'Sắp hết', rong: 24, canh: 'center', f: (r) => (r.sap > 0 ? so(r.sap) : '—') },
  ];
  return [
    muc('Xếp hạng cửa hàng', `${n === 1 ? 'ngày ' + ngayVN(d.den) : ky(d)} · xếp theo doanh thu`, { truocTrang: true }),
    bang(cot, ds, { coChu: 7, tong: { ten: `Tổng ${ds.length} cửa hàng`, ...T } }),
    { text: 'Hàng sale = doanh thu các mã sale của chiến dịch (% trên doanh thu cửa hàng). Hết hàng = số mẫu đang bán trong 30 ngày mà hết tồn · Sắp hết = mẫu còn đủ bán ≤ 7 ngày.', style: 'ghi', margin: [0, 4, 0, 0] },
  ];
}

// NEW - 3.211.0: DOANH THU TỪNG CỬA HÀNG THEO TỪNG NGÀY (đơn vị triệu) — ≤ 16 ngày: trang dọc · 17–31 ngày: trang ngang · dài hơn: gộp tuần
function theoNgayPdf(d, n) {
  if (n <= 1) return [];
  const ngang = n > 16 && n <= 31;
  const { ngay, theo } = doanhThuNgay(d);
  const cot = cotKy(ngay, n > 31 ? 'tuan' : 'ngay');
  const ds = gopCuaHang(d).sort((a, b) => b.dt - a.dt);
  const gt = (r, c) => c.ds.reduce((s, x) => s + (theo[r.ma]?.[x] || 0), 0);
  const rong = ngang ? 770 : RONG;
  const wTen = ngang ? 112 : 96;
  const wSo = Math.max(14, Math.floor((rong - wTen - 34 - 36 - (cot.length + 3) * 4 - 4) / cot.length));
  const coChu = cot.length > 20 ? 5.8 : cot.length > 12 ? 6.4 : 7;
  const dau = [{ text: 'Cửa hàng', style: 'bangDau' },
    ...cot.map((c) => ({ text: [{ text: c.t1 + '\n', fontSize: coChu - 1, color: MAU.mo }, { text: cot.length > 20 && c.tu === c.den ? c.tu.slice(8, 10) : c.t2 }], style: 'bangDau', alignment: 'center', fillColor: c.cuoiTuan ? '#E9EEF3' : null })),   // > 20 cột: chỉ ghi ngày (tháng xem ở tiêu đề)
    { text: 'TB / ngày', style: 'bangDau', alignment: 'center' }, { text: 'Tổng', style: 'bangDau', alignment: 'center' }];
  const dong = ds.map((r) => [
    { text: r.ten, bold: true, noWrap: false },
    ...cot.map((c) => { const v = gt(r, c); const truoc = !r.bat_dau || c.den < r.bat_dau;
      return { text: v ? trieu(v) : '—', alignment: 'center', color: !v ? MAU.vien : truoc ? MAU.mo : MAU.ink }; }),
    { text: trieu(r.dt / n), alignment: 'center', bold: true, color: MAU.hong },
    { text: trieu(r.dt), alignment: 'center', bold: true },
  ]);
  const tongDs = ds.reduce((s, r) => s + r.dt, 0);
  const tong = [{ text: `Tổng ${ds.length} cửa hàng`, bold: true },
    ...cot.map((c) => ({ text: trieu(ds.reduce((s, r) => s + gt(r, c), 0)), alignment: 'center', bold: true })),
    { text: trieu(tongDs / n), alignment: 'center', bold: true, color: MAU.hong }, { text: trieu(tongDs), alignment: 'center', bold: true }];
  const body = [dau, tong, ...dong];
  return [
    { ...muc('Doanh thu từng cửa hàng theo ' + (n > 31 ? 'tuần' : 'ngày'), `${ky(d)} · đơn vị: triệu đồng`, { truocTrang: true, rong }), ...(ngang ? { pageOrientation: 'landscape' } : {}) },
    { fontSize: coChu, color: MAU.ink,
      table: { headerRows: 2, widths: [wTen, ...cot.map(() => wSo), 34, 36], body, dontBreakRows: true },
      layout: {
        hLineWidth: (i) => (i === 1 || i === 2 ? 0.8 : i === 0 || i === body.length ? 0 : 0.4), vLineWidth: () => 0,
        hLineColor: (i) => (i === 1 || i === 2 ? MAU.ink : MAU.vien),
        fillColor: (i) => (i === 0 ? MAU.nen : i === 1 ? '#EEF6F5' : null),
        paddingLeft: () => 2, paddingRight: () => 2, paddingTop: () => 2.6, paddingBottom: () => 2.6,
      } },
    { text: `Số trong ô = doanh thu tính bằng triệu đồng (7,7 = 7.700.000đ). Số màu nhạt = ngày cửa hàng chưa triển khai sale. TB / ngày = tổng kỳ chia ${n} ngày.`, style: 'ghi', margin: [0, 4, 0, 0] },
  ];
}

const spCot = (n) => [
  { ten: 'Hạng', rong: 24, canh: 'center', f: (r) => ({ text: r.hang, bold: true, color: r.hang === 'A' ? MAU.tealDam : MAU.ink2 }) },
  { ten: 'Mã', rong: '*', f: (r) => r.mtc }, { ten: 'Ngành', rong: 28, canh: 'center', k: 'nganh' },
  { ten: 'Giá sale', rong: 44, canh: 'center', f: (r) => so(r.gia_sale) },
  { ten: 'SL', rong: 28, canh: 'center', f: (r) => so(r.sl) }, { ten: 'TB / ngày', rong: 38, canh: 'center', f: (r) => tbN(r.sl, n) },
  { ten: 'Doanh số', rong: 48, canh: 'center', f: (r) => tien(r.dt) }, { ten: 'Số CH bán', rong: 38, canh: 'center', f: (r) => so(r.so_ch) },
  { ten: 'Tồn CH', rong: 34, canh: 'center', f: (r) => so(r.ton_ch) }, { ten: 'Kho tổng', rong: 38, canh: 'center', f: (r) => so(r.kho) },
];

export async function taoExcel(d, { pham }, bao) {
  bao('Đang dựng dữ liệu…', 0.3);
  const n = d.so_ngay || 1, ghi = `${ky(d)} · ${pham}`;
  const ts = tinhTruocSau(d);
  const xbm = Object.fromEntries(gopCuaHang(d).map((x) => [x.ma, x]));   // NEW - 3.211.0: đơn, tồn, hết / sắp hết (SQL 348)
  const { ngay, theo } = doanhThuNgay(d);
  const tongNgay = {}; Object.values(theo).forEach((m) => Object.entries(m).forEach(([x, v]) => { tongNgay[x] = (tongNgay[x] || 0) + v; }));
  const blob = await excelBlob([
    { ten: 'Cửa hàng', tieuDe: 'Sale cửa hàng — theo cửa hàng', ghiChu: ghi, dong: d.theo_ch || [], cot: [
      { ten: 'Mã CH', k: 'ma_ch', w: 10 }, { ten: 'Cửa hàng', k: 'ten', w: 24 }, { ten: 'Khu vực', k: 'kv', w: 16 }, { ten: 'Nhóm sale', f: (r) => (r.ma_ch ? tenNhomSale(r.nhom) : null), w: 14 }, { ten: 'Ngày triển khai', k: 'bat_dau', w: 13 },
      { ten: 'Doanh số', k: 'dt', kieu: 'tien' }, { ten: 'DS TB / ngày', f: (r) => n0(r.dt) / n, kieu: 'tien' }, { ten: 'DS kỳ trước', k: 'dt_truoc', kieu: 'tien' },
      { ten: 'Số lượng', k: 'sl', kieu: 'so' }, { ten: 'DS hàng sale', k: 'dt_sale', kieu: 'tien' }, { ten: 'SL hàng sale', k: 'sl_sale', kieu: 'so' },
      { ten: 'SL sale TB / ngày', f: (r) => n0(r.sl_sale) / n, kieu: 'thap' }, { ten: 'Mã sale đã bán', k: 'so_ma_ban', kieu: 'so' },
      { ten: 'Tồn sale tại CH', k: 'ton_sale', kieu: 'so' }, { ten: 'Số mã sale có tồn', k: 'so_ma_ton', kieu: 'so' },
      { ten: 'Số đơn', f: (r) => xbm[r.ma_ch]?.don, kieu: 'so' }, { ten: 'Giá TB / sp', f: (r) => (n0(r.sl) > 0 ? n0(r.dt) / n0(r.sl) : null), kieu: 'tien' },
      { ten: 'Tồn tại CH (mọi mã)', f: (r) => xbm[r.ma_ch]?.ton, kieu: 'so' }, { ten: 'Mẫu hết hàng', f: (r) => xbm[r.ma_ch]?.dut, kieu: 'so' },
      { ten: 'Mẫu sắp hết', f: (r) => xbm[r.ma_ch]?.sap, kieu: 'so' }, { ten: 'Mẫu không bán 30 ngày', f: (r) => xbm[r.ma_ch]?.khong, kieu: 'so' }] },
    // NEW - 3.211.0: doanh thu từng cửa hàng × từng ngày (đồng), cuối là TB / ngày + Tổng
    { ten: 'Doanh thu từng ngày', tieuDe: 'Sale cửa hàng — doanh thu từng cửa hàng theo từng ngày (đồng)', ghiChu: ghi,
      dong: [...(d.theo_ch || [])].sort((a, b) => n0(b.dt) - n0(a.dt)), cot: [
        { ten: 'Mã CH', k: 'ma_ch', w: 10 }, { ten: 'Cửa hàng', k: 'ten', w: 24 }, { ten: 'Khu vực', k: 'kv', w: 16 }, { ten: 'Ngày triển khai', k: 'bat_dau', w: 13 },
        ...ngay.map((x) => ({ ten: ngayNgan(x), f: (r) => (r.laTong ? tongNgay[x] : theo[r.ma_ch]?.[x]) || 0, kieu: 'tien', w: 11 })),
        { ten: 'TB / ngày', f: (r) => n0(r.dt) / n, kieu: 'tien' }, { ten: 'Tổng', k: 'dt', kieu: 'tien' }],
      tong: { laTong: true, ma_ch: '', ten: `TỔNG ${(d.theo_ch || []).length} cửa hàng`, dt: (d.theo_ch || []).reduce((t, r) => t + n0(r.dt), 0) } },
    { ten: 'Sản phẩm', tieuDe: 'Sale cửa hàng — mã sale (ABCD)', ghiChu: ghi, dong: d.theo_sp || [], cot: [
      { ten: 'Hạng', k: 'hang', w: 6 }, { ten: 'Barcode', k: 'barcode', w: 15 }, { ten: 'Mã', k: 'mtc', w: 22 }, { ten: 'Mẫu', k: 'ma_me', w: 12 }, { ten: 'Ngành', k: 'nganh', w: 7 },
      { ten: 'Giá gốc', k: 'gia_goc', kieu: 'tien' }, { ten: 'Giá sale', k: 'gia_sale', kieu: 'tien' }, { ten: '% giảm', f: (r) => (giam(r.gia_goc, r.gia_sale) ?? 0) / 100, kieu: 'pt', w: 8 },
      { ten: 'SL bán', k: 'sl', kieu: 'so' }, { ten: 'SL TB / ngày', f: (r) => n0(r.sl) / n, kieu: 'thap' }, { ten: 'SL kỳ trước', k: 'sl_truoc', kieu: 'so' },
      { ten: 'Doanh số', k: 'dt', kieu: 'tien' }, { ten: 'Số CH bán', k: 'so_ch', kieu: 'so' }, { ten: 'Tồn tại CH', k: 'ton_ch', kieu: 'so' },
      { ten: 'Số CH có tồn', k: 'so_ch_ton', kieu: 'so' }, { ten: 'Kho tổng', k: 'kho', kieu: 'so' }] },
    { ten: 'Trước - Sau', tieuDe: `Trước / sau triển khai — TB / ngày (trước = ${ts.nT} ngày trước mốc)`, ghiChu: ghi, dong: ts.ds, cot: [
      { ten: 'Mã CH', k: 'ma_ch', w: 10 }, { ten: 'Cửa hàng', k: 'ten', w: 24 }, { ten: 'Khu vực', k: 'kv', w: 16 }, { ten: 'Nhóm sale', f: (r) => (r.ma_ch ? tenNhomSale(r.nhom) : null), w: 14 }, { ten: 'Ngày triển khai', k: 'bat_dau', w: 13 },
      { ten: 'Số ngày sau', k: 'n_sau', kieu: 'so' }, { ten: 'DS / ngày trước', k: 'tb_dt_truoc', kieu: 'tien' }, { ten: 'DS / ngày sau', k: 'tb_dt_sau', kieu: 'tien' },
      { ten: 'Tăng / giảm', f: (r) => (r.tang == null ? null : r.tang / 100), kieu: 'pt' }, { ten: 'SL / ngày trước', k: 'tb_sl_truoc', kieu: 'thap' },
      { ten: 'SL / ngày sau', k: 'tb_sl_sau', kieu: 'thap' }, { ten: 'DS sale / ngày trước', k: 'tb_dt_sale_truoc', kieu: 'tien' },
      { ten: 'DS sale / ngày sau', k: 'tb_dt_sale_sau', kieu: 'tien' }, { ten: 'SL sale / ngày sau', k: 'tb_sl_sale_sau', kieu: 'thap' }],
      tong: { ten: 'CẢ NHÓM (TB / CH)', tb_dt_truoc: ts.nhom.tb_truoc, tb_dt_sau: ts.nhom.tb_sau, tang: ts.nhom.tang, tb_sl_truoc: ts.nhom.sl_truoc, tb_sl_sau: ts.nhom.sl_sau, tb_dt_sale_sau: ts.nhom.sale_sau } },
    { ten: 'Theo ngày', tieuDe: 'Doanh số theo ngày', ghiChu: ghi, dong: d.theo_ngay || [], cot: [
      { ten: 'Ngày', k: 'ngay', w: 11 }, { ten: 'Doanh số', k: 'dt', kieu: 'tien' }, { ten: 'Số lượng', k: 'sl', kieu: 'so' },
      { ten: 'DS hàng sale', k: 'dt_sale', kieu: 'tien' }, { ten: 'SL hàng sale', k: 'sl_sale', kieu: 'so' }, { ten: '% sale', f: (r) => (n0(r.dt) ? n0(r.dt_sale) / n0(r.dt) : 0), kieu: 'pt' }] },
    { ten: 'Khu vực', tieuDe: 'Theo khu vực', ghiChu: ghi, dong: theoKhuVuc(d.theo_ch), cot: [
      { ten: 'Khu vực', k: 'kv', w: 18 }, { ten: 'Số CH', k: 'so_ch', kieu: 'so' }, { ten: 'Doanh số', k: 'dt', kieu: 'tien' },
      { ten: 'DS TB / CH / ngày', f: (r) => r.dt / r.so_ch / n, kieu: 'tien' }, { ten: 'DS kỳ trước', k: 'dt_truoc', kieu: 'tien' },
      { ten: 'DS hàng sale', k: 'dt_sale', kieu: 'tien' }, { ten: 'SL hàng sale', k: 'sl_sale', kieu: 'so' }, { ten: 'Tồn sale', k: 'ton_sale', kieu: 'so' },
      { ten: 'CH chưa bán sale', k: 'ch_chua_ban', kieu: 'so' }] },
  ]);
  return { blob, ten: tenFile(d, 'xlsx') };
}
export { khoi, RONG };
