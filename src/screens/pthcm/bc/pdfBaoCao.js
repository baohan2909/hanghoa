// NEW - 3.240.0: dựng PDF A4 "Báo cáo khu vực" (ngày / tuần) gửi Ban Thư ký — pdfmake, khung chung lib/bao-cao/pdf.js.
// Chỉ dùng du_lieu đã chốt trong pt_bc (SQL 389) — PDF in lại bao nhiêu lần cũng ra đúng số lúc tạo.
// Doanh thu / số đơn / số lượng = Mũ bảo hiểm + Nón vải (bỏ bao bì; phụ kiện tính riêng). Mọi số đều kèm TB/ngày.
import {
  MAU, NUA, lech, muc, dauTrang, luoiKpi, diemChinh, thanhTyTrong, bieuDoCot, bang, thanhO, khoi, haiCot, taiLieu, chuGiai,
} from '../../../lib/bao-cao/pdf.js';
import { kvTen } from '../chung.js';   // NEW - SQL 399: tên khu vực (mã mới hoặc tên lưu cũ)

const n0 = (v) => Number(v) || 0;
const so = (v, le = 0) => (v == null || !isFinite(Number(v)) ? '—' : Number(v).toLocaleString('vi', { minimumFractionDigits: le, maximumFractionDigits: le }));
const tr = (d, le = 1) => (d == null ? '—' : so(n0(d) / 1e6, le));
const ngan = (d) => (d == null ? '—' : so(n0(d) / 1e3, 0) + 'k');
const ngayVN = (s) => (s ? String(s).slice(0, 10).split('-').reverse().join('/') : '');
const ddmm = (s) => (s ? String(s).slice(8, 10) + '/' + String(s).slice(5, 7) : '');
const THU = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const thu = (s) => THU[new Date(String(s).slice(0, 10) + 'T12:00:00Z').getUTCDay()];
const MAU_CC = { bhC: '#1E5F63', bhS: '#3FB6A8', nvC: '#B07D2B', nvS: '#CBA45A' };
const NHOM = { SALE: 'Sale', CHINH: 'Chính', CH_CS: 'Chính + Sale' };
const TRONG = { text: '' };
export const kyChu = (b) => (b.tu === b.den ? 'Ngày ' + ngayVN(b.den) + ' (' + thu(b.den) + ')' : ddmm(b.tu) + ' – ' + ngayVN(b.den) + ' · ' + (b.du_lieu?.so_ngay || 7) + ' ngày');
export const tenTep = (b) => `Bao cao ${b.kieu === 'tuan' ? 'tuan' : 'ngay'} ${kvTen(b.kv)} ${String(b.den).slice(0, 10)}.pdf`;

export function docBaoCao(b, { nguoi, luc }) {
  const v = b.du_lieu || {};
  const t = v.tong || {};
  const cc = v.co_cau || {};
  const nNgay = n0(v.so_ngay) || 1;
  const tuan = b.kieu === 'tuan';
  const tieu = `Báo cáo ${tuan ? 'tuần' : 'ngày'} · khu vực ${kvTen(b.kv)}`;

  // 1) chỉ số — mỗi ô có TB/ngày + so TB tháng 11
  const kpi = luoiKpi([
    { ten: tuan ? 'Doanh thu TB/ngày' : 'Doanh thu trong ngày', so: tr(t.dt_ngay) + ' tr', lech: lech(t.dt_ngay, t.t11_ngay), phu: `T11: ${tr(t.t11_ngay)} tr${tuan ? ` · cả kỳ ${tr(t.dt, 0)} tr` : ''}` },
    { ten: tuan ? 'Số đơn TB/ngày' : 'Số đơn trong ngày', so: so(t.don_ngay, 0), lech: lech(t.don_ngay, t.t11_don_ngay), phu: `T11: ${so(t.t11_don_ngay, 0)}${tuan ? ` · cả kỳ ${so(t.don)}` : ''}` },
    { ten: 'Giá trị TB/hóa đơn', so: ngan(t.gtri_don), lech: lech(t.gtri_don, t.t11_gtri_don), phu: `T11: ${ngan(t.t11_gtri_don)}` },
    { ten: 'Giá bán TB/sản phẩm', so: ngan(t.gia_sp), phu: `${so(t.sp_don, 2)} sản phẩm/hóa đơn (T11: ${so(t.t11_sp_don, 2)})` },
  ]);

  // 2) cơ cấu doanh thu
  const phan = [
    { ten: 'Mũ bảo hiểm chính', v: n0(cc.bh_c?.dt), mau: MAU_CC.bhC },
    { ten: 'Mũ bảo hiểm sale', v: n0(cc.bh_s?.dt), mau: MAU_CC.bhS },
    { ten: 'Nón vải chính', v: n0(cc.nv_c?.dt), mau: MAU_CC.nvC },
    { ten: 'Nón vải sale', v: n0(cc.nv_s?.dt), mau: MAU_CC.nvS },
  ];
  const tongCc = phan.reduce((s, p) => s + p.v, 0);
  const bangCc = bang([
    { ten: 'Nhóm hàng', rong: '*', f: (r) => ({ text: [{ text: '• ', color: r.mau, bold: true }, r.ten] }) },
    { ten: 'DT TB/ngày (tr)', rong: 50, canh: 'right', f: (r) => tr(r.v / nNgay) },
    { ten: 'SL TB/ngày', rong: 40, canh: 'center', f: (r) => so(r.sl / nNgay, 1) },
    { ten: 'Tỷ trọng', rong: 36, canh: 'center', f: (r) => (tongCc ? so((r.v / tongCc) * 100, 1) + '%' : '—') },
  ], phan.map((p, i) => ({ ...p, sl: n0([cc.bh_c, cc.bh_s, cc.nv_c, cc.nv_s][i]?.sl) })),
  { coChu: 7.2, tong: { ten: 'Tổng', mau: MAU.ink, v: tongCc, sl: ['bh_c', 'bh_s', 'nv_c', 'nv_s'].reduce((s, k) => s + n0(cc[k]?.sl), 0) } });

  // 3) diễn biến 14 ngày
  const chuoi = v.chuoi || [];
  // 4) bảng cửa hàng — đủ mọi cửa hàng, hàng Tổng khớp số tổng
  const ds = v.ch || [];
  const maxDt = Math.max(1, ...ds.map((c) => n0(c.dt_ngay)));
  const tongCh = ds.reduce((s, c) => s + n0(c.dt_ngay), 0);
  const tongT11 = ds.reduce((s, c) => s + n0(c.t11_ngay), 0);
  const bangCh = bang([
    { ten: '#', rong: 14, canh: 'center', f: (r) => (r.tong ? TRONG : r.stt) },
    { ten: 'Cửa hàng', rong: '*', f: (r) => (r.tong ? 'Tổng ' + ds.length + ' cửa hàng' : r.ten) },
    { ten: 'Nhóm', rong: 52, canh: 'center', f: (r) => (r.tong ? TRONG : NHOM[r.nhom] || r.nhom || '') },
    { ten: 'Doanh thu TB/ngày (tr)', rong: 62, canh: 'right', f: (r) => tr(r.dt_ngay, 2) },
    { ten: '', rong: 58, f: (r) => (r.tong ? TRONG : thanhO(n0(r.dt_ngay), maxDt, MAU.teal, 54)) },
    { ten: 'TB tháng 11 (tr)', rong: 52, canh: 'right', f: (r) => tr(r.t11_ngay, 2) },
    { ten: 'So T11', rong: 42, canh: 'center', f: (r) => { const l = lech(r.dt_ngay, r.t11_ngay); return { text: n0(r.dt_ngay) === 0 && !r.tong ? 'không bán' : l.text, color: l.color, bold: true }; } },
    ...(tuan ? [{ ten: 'Ngày có bán', rong: 40, canh: 'center', f: (r) => (r.tong ? TRONG : `${so(r.ngay_ban)}/${nNgay}`) }] : []),
  ], ds.map((c, i) => ({ ...c, stt: i + 1 })), { tong: { tong: true, dt_ngay: tongCh, t11_ngay: tongT11 }, coChu: 7.2 });

  // bản ngày: 2 bảng cạnh nhau cho gọn trang, dòng tổng bên dưới
  const nua = Math.ceil(ds.length / 2);
  const cotNho = [
    { ten: '#', rong: 13, canh: 'center', k: 'stt' },
    { ten: 'Cửa hàng', rong: '*', k: 'ten' },
    { ten: 'DT (tr)', rong: 30, canh: 'right', f: (r) => tr(r.dt_ngay, 2) },
    { ten: 'TB T11 (tr)', rong: 32, canh: 'right', f: (r) => tr(r.t11_ngay, 2) },
    { ten: 'So T11', rong: 38, canh: 'center', f: (r) => { const l = lech(r.dt_ngay, r.t11_ngay); return { text: n0(r.dt_ngay) === 0 ? 'không bán' : l.text, color: l.color, bold: true }; } },
  ];
  const dsStt = ds.map((c, i) => ({ ...c, stt: i + 1 }));
  const bangHai = { unbreakable: true, stack: [
    { columns: [{ width: '*', stack: [bang(cotNho, dsStt.slice(0, nua), { coChu: 6.8 })] }, { width: '*', stack: [bang(cotNho, dsStt.slice(nua), { coChu: 6.8 })] }], columnGap: 12 },
    { margin: [0, 6, 0, 0], fontSize: 8, bold: true, text: [`Tổng ${ds.length} cửa hàng: ${tr(tongCh, 2)} triệu đ · TB tháng 11: ${tr(tongT11, 2)} triệu đ/ngày · `, { text: lech(tongCh, tongT11).text, color: lech(tongCh, tongT11).color }] },
  ] };

  // 5) biến động bất thường
  const bdg = v.bien_dong || [];
  const bangBd = bdg.length ? bang([
    { ten: 'Cửa hàng', rong: '*', k: 'ten' },
    { ten: `Doanh thu ${ddmm(b.den)} (tr)`, rong: 66, canh: 'right', f: (r) => tr(r.dt, 2) },
    { ten: 'TB 4 tuần cùng thứ (tr)', rong: 76, canh: 'right', f: (r) => tr(r.tb, 2) },
    { ten: 'Chênh lệch', rong: 50, canh: 'center', f: (r) => ({ text: (n0(r.pt) > 0 ? '+' : '−') + so(Math.abs(n0(r.pt))) + '%', color: n0(r.pt) > 0 ? MAU.xanh : MAU.do, bold: true }) },
    { ten: 'Mức', rong: 52, canh: 'center', f: (r) => (r.loai === 'tang_manh' ? 'Tăng mạnh' : 'Giảm mạnh') },
  ], bdg, { coChu: 7.2 }) : { text: 'Không có cửa hàng biến động bất thường (lệch quá 2 độ lệch chuẩn so với 4 tuần cùng thứ).', style: 'ghi' };

  // 6) hàng hóa
  const hh = v.hh || {};
  const bangMa = (dsMa) => bang([
    { ten: 'Mã gộp (mẫu + màu)', rong: '*', k: 'ma' },
    { ten: 'SL TB/ngày', rong: 46, canh: 'center', f: (r) => so(n0(r.sl) / nNgay, 1) },
    { ten: 'DT TB/ngày (tr)', rong: 52, canh: 'right', f: (r) => tr(n0(r.dt) / nNgay, 2) },
  ], dsMa || [], { coChu: 7.2 });
  const mau = hh.mau || [];

  // 7) sự cố + câu hỏi cửa hàng
  const sc = v.su_co || {};
  const bangSc = (sc.ds || []).length ? bang([
    { ten: 'Cửa hàng', rong: 120, k: 'ten' },
    { ten: 'Hạng mục', rong: '*', k: 'hang_muc' },
    { ten: 'Mức độ', rong: 60, canh: 'center', k: 'muc_do' },
    { ten: 'Tạo lúc', rong: 64, canh: 'center', f: (r) => (r.tao_luc ? ddmm(r.tao_luc) + ' ' + String(r.tao_luc).slice(11, 16) : '—') },
  ], sc.ds, { coChu: 7.2 }) : { text: 'Không còn phiếu hỗ trợ nào đang mở.', style: 'ghi' };
  const chq = v.cau_hoi;
  const sk = (v.sk || []).slice(0, 8);

  const nd = String(b.nhan_dinh || '').split('\n').map((x) => x.trim()).filter(Boolean);
  const noiDung = [
    dauTrang({ tieuDe: tieu, ky: kyChu(b), soSanh: 'TB/ngày tháng 11/2026', loc: `${so(v.so_ch)} cửa hàng · Mũ bảo hiểm + Nón vải (bỏ bao bì, phụ kiện tính riêng) · số bán đến ${ngayVN(v.ngay_moi)}` }),
    kpi,
    diemChinh(nd, 'Nhận định'),
    { margin: [0, 4, 0, 0], fontSize: 7.5, color: MAU.ink2, text: b.trang_thai === 'nhap' ? 'Bản nháp — chưa duyệt.' : [{ text: 'Đã duyệt', bold: true }, `${b.nguoi_duyet ? ': ' + b.nguoi_duyet : ''}${b.duyet_luc ? ' lúc ' + new Date(b.duyet_luc).toLocaleString('vi-VN') : ''}`] },
    haiCot(
      [muc('Cơ cấu doanh thu', 'TB/ngày', { rong: NUA }), thanhTyTrong(phan, { rong: NUA, cao: 10 }), { margin: [0, 6, 0, 0], stack: [bangCc] },
        { text: `Phụ kiện (tính riêng): ${tr(n0(cc.pk?.dt) / nNgay, 2)} triệu đ/ngày`, style: 'ghi', margin: [0, 4, 0, 0] }],
      [muc('Diễn biến 14 ngày', 'doanh thu/ngày', { rong: NUA }), bieuDoCot(chuoi.map((c) => ({
        nhan: ddmm(c.ngay).slice(0, 2), nhanDu: thu(c.ngay) + ' ' + ddmm(c.ngay),
        phan: [{ v: n0(c.dt), mau: c.ngay >= b.tu && c.ngay <= b.den ? MAU.tealDam : '#BFD9D6' }],
      })), { cao: 96, rong: NUA, dinhDang: (x) => tr(x) + ' tr', nhanMoi: 1 }),
      chuGiai([{ ten: 'Trong kỳ', mau: MAU.tealDam }, { ten: 'Trước kỳ', mau: '#BFD9D6' }]),
      { text: `TB tháng 11: ${tr(t.t11_ngay)} tr/ngày · ${so(t.t11_don_ngay, 0)} đơn/ngày`, style: 'ghi', margin: [0, 3, 0, 0] }],
    ),
    muc('Biến động bất thường ngày ' + ngayVN(b.den), 'so với TB 4 tuần cùng thứ'),
    bangBd,
    tuan ? muc('Doanh thu từng cửa hàng', `${ds.length} cửa hàng · TB/ngày`) : null,
    tuan ? bangCh : khoi(muc('Doanh thu từng cửa hàng', `${ds.length} cửa hàng · trong ngày`), bangHai),
    haiCot(
      [muc('Mũ bảo hiểm bán chạy', 'top 5', { rong: NUA }), bangMa(hh.bh)],
      [muc('Nón vải bán chạy', 'top 5', { rong: NUA }), bangMa(hh.nv)],
    ),
    mau.length ? khoi(muc('Màu được chọn nhiều', 'Mũ bảo hiểm + Nón vải, theo số lượng'),
      thanhTyTrong(mau.map((m) => ({ ten: m.ten, v: n0(m.sl), mau: m.hex || MAU.mo })), { cao: 10 })) : null,
    sk.length ? khoi(muc('Cửa hàng cần chú ý', 'điểm sức khỏe thấp nhất'), bang([
      { ten: 'Cửa hàng', rong: 130, k: 'ten' },
      { ten: 'Điểm', rong: 36, canh: 'center', f: (r) => so(r.diem) },
      { ten: 'Lý do', rong: '*', f: (r) => (Array.isArray(r.ly_do) ? r.ly_do.join('; ') : r.ly_do || '') },
    ], sk, { coChu: 7.2 })) : null,
    khoi(muc('Phiếu hỗ trợ đang mở', `${so(sc.mo || 0)} phiếu`), bangSc),
    chq && (chq.ds || []).length ? khoi(muc('Cửa hàng báo cáo nhanh', `${so(chq.so_xong)}/${so(chq.so_bo)} bộ câu hỏi đã trả lời`),
      { ul: chq.ds.slice(0, 12).map((x) => ({ text: [{ text: x.ten + ': ', bold: true }, String(x.tom_tat || '').split('\n')[0]] })), fontSize: 8, margin: [0, 2, 0, 0] }) : null,
  ];
  return taiLieu({ tieuDeTrang: tieu + ' · ' + kyChu(b), nguoi, luc, noiDung, caoDau: 134 });
}
