// NEW - 3.243.0 (luồng In báo cáo): dựng PDF A4 "Báo cáo doanh thu & hàng hóa" theo PHẠM VI QUYỀN — ngày / tuần / tháng (SQL 398, bảng bc_bc).
// Chỉ dùng du_lieu đã chốt lúc lập (in lại bao nhiêu lần cũng đúng số lúc lập). Thiết kế cho GIẤY A4: bảng dài lặp tiêu đề cột, khối nhỏ không tách trang,
// tiêu đề mục sát chân trang thì tự sang trang mới. Mọi bảng có dòng Tổng khớp số tổng của báo cáo. Mọi số kèm TB/ngày.
// Doanh thu = Mũ bảo hiểm + Nón vải; phụ kiện tính riêng; túi / bao bì không tính.
import { TEN, DON_VI, ngh, moiNgay } from '../ten.js';
import { MAU, NUA, RONG, lech, muc, luoiKpi, thanhTyTrong, bieuDoCot, bang, khoi, haiCot, taiLieu, chuGiai } from '../../../lib/bao-cao/pdf.js';

const n0 = (v) => Number(v) || 0;
const so = (v, le = 0) => (v == null || !isFinite(Number(v)) ? '—' : Number(v).toLocaleString('vi', { minimumFractionDigits: le, maximumFractionDigits: le }));
const pt = (a, b, le = 1) => (n0(b) > 0 ? so((n0(a) / n0(b)) * 100, le) + '%' : '—');
const ngayVN = (s) => (s ? String(s).slice(0, 10).split('-').reverse().join('/') : '');
const ddmm = (s) => (s ? String(s).slice(8, 10) + '/' + String(s).slice(5, 7) : '');
const THU = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const thu = (s) => THU[new Date(String(s).slice(0, 10) + 'T12:00:00Z').getUTCDay()];
const luc = (s) => (s ? new Date(s).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }) : '');
const TRONG = { text: '' };
// so sánh với kỳ trước: không có số kỳ trước → '—' (không ghi "mới")
const lechK = (moi, cu, nguoc) => (cu == null ? { text: '—', color: MAU.mo } : lech(moi, cu, nguoc));

// màu dùng chung (design system Nón Sơn) — trùng KV_MAU / KENH_MAU / MAU trong src/screens/bcdt/chung.js
export const KV_MAU = { MB: '#E5484D', TTN: '#CBA45A', HCM: '#D6006C', DNB: '#4D8FD6', TNB: '#2FB36B', '': '#8C9BAB' };
export const KENH_MAU = { CH: '#1E5F63', DS: '#B07D2B', ONL_CTY: '#4D8FD6', ONL_CH: '#3FB6A8' };
const CC_MAU = { bh_c: '#1E5F63', bh_s: '#3FB6A8', nv_c: '#B07D2B', nv_s: '#CBA45A', pk: '#8C9BAB' };
// nhóm nguồn của Online công ty (biểu đồ ngày)
const NHOM_ONL = { TT: ['TikTok', '#1E5F63'], SHOPEE: ['Shopee', '#E8743B'], WEB: ['Website', '#CBA45A'], MXH: ['Mạng xã hội', '#4D8FD6'], KHAC: ['Kênh khác', '#8C9BAB'] };
const KENH_TEN = { CH: TEN.CH, DS: TEN.DS, ONL_CTY: TEN.ONL_CTY, ONL_CH: TEN.ONL_CH };
const SO_KY = { ngay: 'So cùng thứ tuần trước', tuan: 'So tuần trước', thang: 'So cùng kỳ tháng trước' };   // kỳ so sánh theo loại báo cáo
// kỳ ngắn cho dòng đầu trang 2 trở đi
const kyNganDau = (b) => (b.kieu === 'ngay' ? 'Ngày ' + ngayVN(b.den) : b.kieu === 'thang' ? 'Tháng ' + String(b.den).slice(5, 7) + '/' + String(b.den).slice(0, 4) : ddmm(b.tu) + ' – ' + ngayVN(b.den));
export const KIEU_TEN = { ngay: 'ngày', tuan: 'tuần', thang: 'tháng' };
const cham = (mau, chu, them = {}) => ({ text: [{ text: '• ', color: mau, bold: true, fontSize: 9 }, { text: chu }], ...them });
// pha màu với trắng (cột trước kỳ báo cáo vẽ nhạt)
const nhat = (hex, t = 0.62) => {
  const h = String(hex).replace('#', ''); const c = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  return '#' + c.map((x) => Math.round(x + (255 - x) * t).toString(16).padStart(2, '0')).join('');
};
// tiêu đề mục của bảng dài: được ghép vào bảng ngay sau nó làm hàng tiêu đề lặp lại ở mỗi trang (ganTieu bên dưới)
// → tiêu đề không bao giờ nằm trơ trọi cuối trang, sang trang mới vẫn thấy tên mục + tên cột.
const mucT = (tieu, phu, o) => ({ ...muc(tieu, phu, o), headlineLevel: 2 });
function ganTieu(ds) {
  const o = [];
  for (let i = 0; i < ds.length; i++) {
    const x = ds[i], y = ds[i + 1];
    if (!(x && x.headlineLevel === 2)) { o.push(x); continue; }
    delete x.unbreakable; delete x.pageBreak;
    if (y && y.table && Array.isArray(y.table.body) && y.layout && typeof y.layout === 'object') {
      const n = y.table.widths.length, L = y.layout;
      y.table.body.unshift([{ stack: [{ ...x, margin: [-4, 14, -4, 2] }], colSpan: n }, ...Array(n - 1).fill('')]);
      y.table.headerRows = 2; y.table.keepWithHeaderRows = 3;
      y.layout = { ...L,
        hLineWidth: (k, nd) => (k <= 1 ? 0 : L.hLineWidth(k - 1, nd)),
        hLineColor: (k, nd) => L.hLineColor(Math.max(0, k - 1), nd),
        fillColor: (k, nd, j) => (k === 0 ? null : L.fillColor(k - 1, nd, j)),
        paddingTop: (k, nd) => (k === 0 ? 0 : L.paddingTop(k - 1, nd)),
        paddingBottom: (k, nd) => (k === 0 ? 0 : L.paddingBottom(k - 1, nd)) };
      o.push(y); i++;
    } else o.push(khoi(x, y)), i++;
  }
  return o;
}
// biểu đồ cột của pdf.js vẽ bằng bảng: bỏ bề rộng đường kẻ mặc định (1pt/cột) để biểu đồ không tràn lề phải
const cotGon = (o) => { const t = o.stack?.find((x) => x && x.table); if (t) t.layout = { ...t.layout, vLineWidth: () => 0, hLineWidth: () => 0 }; return o; };
// pdfmake làm mất khối "unbreakable" lồng trong khối "unbreakable" khác (nhất là trong columns) khi khối phải sang trang mới → trang trắng.
// Chỉ giữ unbreakable ở khối ngoài cùng; bỏ ở mọi khối con.
function boLong(node, trong = false) {
  if (Array.isArray(node)) { node.forEach((x) => boLong(x, trong)); return node; }
  if (!node || typeof node !== 'object') return node;
  if (trong && node.unbreakable) delete node.unbreakable;
  const vao = trong || !!node.unbreakable;
  ['stack', 'columns', 'ul', 'ol'].forEach((k) => node[k] && boLong(node[k], vao));
  if (node.table?.body) node.table.body.forEach((r) => r.forEach((o) => boLong(o, vao)));
  return node;
}
// thanh tỷ trọng không kèm chú giải (bảng ngay bên dưới đã có chấm màu + tỷ trọng)
const thanhGon = (phan, o) => { const x = thanhTyTrong(phan, o); x.stack = [x.stack[0]]; return x; };

export const kyChu = (b) => {
  const v = b.du_lieu || {}; const n = n0(v.so_ngay) || 1;
  if (b.kieu === 'ngay') return 'Ngày ' + ngayVN(b.den) + ' (' + thu(b.den) + ')';
  if (b.kieu === 'thang') {
    const cuoi = new Date(Date.UTC(Number(String(b.den).slice(0, 4)), Number(String(b.den).slice(5, 7)), 0)).getUTCDate();
    const du = Number(String(b.den).slice(8, 10)) === cuoi;
    return 'Tháng ' + String(b.den).slice(5, 7) + '/' + String(b.den).slice(0, 4) + (du ? ' · ' + n + ' ngày' : ' · ' + ddmm(b.tu) + ' – ' + ddmm(b.den) + ' (' + n + ' ngày)');
  }
  return ddmm(b.tu) + ' – ' + ngayVN(b.den) + ' · ' + n + ' ngày';
};
const boDau = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
export const tenTep = (b) => {
  const pv = b.pham_vi === 'TONG' ? 'Toan he thong' : b.pham_vi === 'ONL_CTY' ? 'Online cong ty' : b.pham_vi === 'ONL_CH' ? 'Online cua hang'
    : 'KV ' + String(b.pham_vi || '').replace(/^KV:/, '').replace(/\+/g, '-');
  return `Bao cao ${boDau(KIEU_TEN[b.kieu] || b.kieu)} ${pv} ${String(b.den).slice(0, 10)}.pdf`;
};
export const tieuDe = (b) => `Báo cáo ${KIEU_TEN[b.kieu] || ''} · ${b.ten_pham_vi || b.du_lieu?.ten_pham_vi || ''}`;

// mô tả phạm vi trên đầu trang
function moTaPhamVi(v) {
  const dn = 'Mũ bảo hiểm + Nón vải (không tính túi, bao bì; phụ kiện tính riêng)';
  if (v.loai === 'TONG') return `${so(v.so_ch)} cửa hàng · 4 kênh: bán tại cửa hàng, đội sale, Online công ty, Online cửa hàng · ${dn}`;
  if (v.loai === 'KV') return `${so(v.so_ch)} cửa hàng · ${(v.kenh || []).length <= 1 ? 'bán tại cửa hàng' : 'bán tại cửa hàng + đội sale + Online cửa hàng'} · ${dn}`;
  if (v.loai === 'ONL_CTY') return `TikTok kênh công ty, shop phụ, KOL, Shopee, Lazada, Website, Mạng xã hội · ${dn}`;
  return `Tài khoản TikTok đã gắn mã cửa hàng (khu vực theo cửa hàng chủ tài khoản) · ${dn}`;
}

// đầu trang 1 (nền navy vẽ ở background): thương hiệu · tiêu đề · kỳ · phạm vi · người lập + thời điểm số liệu
function dauTrangIn({ tieu, ky, soSanh, phamVi, lap }) {
  return {
    margin: [0, -20, 0, 0], stack: [
      { text: 'NÓN SƠN  ·  BÁO CÁO DOANH THU & HÀNG HÓA', color: MAU.teal, bold: true, fontSize: 8, characterSpacing: 1.6 },
      { text: tieu, color: '#FFFFFF', bold: true, fontSize: tieu.length > 40 ? 17 : tieu.length > 32 ? 19 : 22, margin: [0, 6, 0, 2] },
      { text: [{ text: ky, color: '#FFFFFF', bold: true, italics: true }, soSanh ? { text: '   ·   so với ' + soSanh, color: '#B9C2D3' } : '', { text: '   ·   ' + DON_VI, color: MAU.vang, bold: true }], fontSize: 10 },
      { margin: [0, 7, 0, 0], fontSize: 7.6, text: [{ text: 'Phạm vi   ', color: MAU.teal, bold: true, italics: true }, { text: phamVi, color: '#DCE3EE' }] },
      { margin: [0, 2, 0, 0], fontSize: 7.6, text: [{ text: 'Lập          ', color: MAU.teal, bold: true, italics: true }, { text: lap, color: '#DCE3EE' }] },
    ],
  };
}

export function docBaoCao(b, { nguoi, luc: lucXuat }) {
  const v = b.du_lieu || {};
  const t = v.tong || {};
  const cc = v.co_cau || {};
  const n = n0(v.so_ngay) || 1;
  const nTr = n0(v.truoc?.so_ngay) || 1;
  const duTr = !!v.truoc?.du;
  const motNgay = n === 1;
  const loai = v.loai, motKenh = loai === 'KV' && (v.kenh || []).length <= 1;   // NEW - 3.249.0 (SQL 442): khu vực chỉ tính bán tại cửa hàng, bỏ các mục phân tích phụ
  const tbN = (x) => n0(x) / n;                                     // trung bình / ngày của kỳ
  const tbT = (x) => (duTr && x != null ? n0(x) / nTr : null);       // trung bình / ngày của kỳ trước
  const mn = (x) => moiNgay(x, motNgay), soKy = SO_KY[v.kieu || b.kieu] || 'So kỳ trước';
  const dt = n0(t.dt), don = n0(t.don), sl = n0(t.sl);
  const dtTr = duTr ? t.dt_tr : null, donTr = duTr ? t.don_tr : null, slTr = duTr ? t.sl_tr : null;
  const soSanh = duTr ? `${v.truoc?.nhan || 'kỳ trước'} (${v.truoc?.nhan_ky || ''})` : 'kỳ trước (chưa đủ số liệu)';
  const tieu = tieuDe(b);
  const ky = kyChu(b);
  const t11 = v.t11?.du && n0(t.dt_11) > 0 && b.tu > '2026-11-30' ? n0(t.dt_11) / 30 : null;   // mốc TB/ngày tháng 11 (chỉ cho kỳ sau tháng 11)

  // 1) lưới chỉ số (8 ô) — mỗi ô có TB/ngày + so kỳ trước
  const bh = n0(cc.bh_c?.dt) + n0(cc.bh_s?.dt), nv = n0(cc.nv_c?.dt) + n0(cc.nv_s?.dt);
  const bhTr = duTr ? n0(cc.bh_c?.dt_tr) + n0(cc.bh_s?.dt_tr) : null, nvTr = duTr ? n0(cc.nv_c?.dt_tr) + n0(cc.nv_s?.dt_tr) : null;
  const bhSl = n0(cc.bh_c?.sl) + n0(cc.bh_s?.sl), nvSl = n0(cc.nv_c?.sl) + n0(cc.nv_s?.sl);
  const sale = dt > 0 ? (n0(t.sale_dt) / dt) * 100 : null;
  const saleTr = duTr && n0(dtTr) > 0 ? (n0(t.sale_dt_tr) / n0(dtTr)) * 100 : null;
  const diem = sale != null && saleTr != null ? sale - saleTr : null;
  const kpi = luoiKpi([
    { ten: mn(TEN.dt), so: ngh(tbN(dt)), lech: lechK(tbN(dt), tbT(dtTr)),
      phu: [motNgay ? '' : `cả kỳ ${ngh(dt)}`, duTr ? `kỳ trước ${ngh(tbT(dtTr))}` : '', t11 != null ? `tháng 11 ${ngh(t11)}` : ''].filter(Boolean).join(' · ') },
    { ten: mn(TEN.don), so: so(tbN(don), motNgay || tbN(don) >= 10 ? 0 : 1), lech: lechK(tbN(don), tbT(donTr)),
      phu: [motNgay ? '' : `cả kỳ ${so(don)}`, duTr ? `kỳ trước ${so(tbT(donTr), 0)}` : ''].filter(Boolean).join(' · ') },
    { ten: TEN.gtd, so: ngh(dt / (don || NaN)), lech: lechK(dt / (don || NaN), duTr && n0(donTr) ? n0(dtTr) / n0(donTr) : null),
      phu: duTr && n0(donTr) ? `kỳ trước ${ngh(n0(dtTr) / n0(donTr))}` : '' },
    { ten: TEN.gsp, so: ngh(dt / (sl || NaN)), lech: lechK(dt / (sl || NaN), duTr && n0(slTr) ? n0(dtTr) / n0(slTr) : null),
      phu: `${TEN.spd}: ${so(sl / (don || NaN), 2)}` },
    { ten: mn(TEN.bh), so: ngh(tbN(bh)), mau: CC_MAU.bh_c, lech: lechK(tbN(bh), tbT(bhTr)), phu: `${so(tbN(bhSl), motNgay ? 0 : 1)} cái · ${pt(bh, bh + nv)} doanh thu` },
    { ten: mn(TEN.nv), so: ngh(tbN(nv)), mau: CC_MAU.nv_c, lech: lechK(tbN(nv), tbT(nvTr)), phu: `${so(tbN(nvSl), motNgay ? 0 : 1)} cái · ${pt(nv, bh + nv)} doanh thu` },
    { ten: TEN.psale, so: sale == null ? '—' : so(sale, 1) + '%',
      lech: diem == null ? null : { text: (diem >= 0 ? '+' : '−') + so(Math.abs(diem), 1) + ' điểm', color: MAU.ink2 }, phu: saleTr != null ? `kỳ trước ${so(saleTr, 1)}%` : '' },
    motKenh && t11 != null ? { ten: 'Trung bình tháng 11', so: ngh(t11), mau: MAU.ink2, lech: lechK(tbN(dt), t11), phu: 'kỳ này so với tháng 11' } : { ten: mn(TEN.pk) + ' (tính riêng)', so: ngh(tbN(t.pk_dt)), mau: MAU.ink2, lech: lechK(tbN(t.pk_dt), tbT(t.pk_dt_tr)),
      phu: `${so(tbN(t.pk_sl), motNgay ? 0 : 1)} sản phẩm · không cộng vào doanh thu` },
  ]);
  kpi.margin = [0, 40, 0, 0];

  // 2) nhận định + đề xuất + dòng duyệt
  const dong = String(b.nhan_dinh || '').split('\n').map((x) => x.trim()).filter(Boolean);
  const laDx = (x) => /^Đề xuất\s*:/i.test(x), laLy = (x) => /^Lưu ý\s*:/i.test(x);
  const hoa = (x) => x.charAt(0).toUpperCase() + x.slice(1);
  const nd = dong.filter((x) => !laDx(x) && !laLy(x));
  const ly = dong.filter(laLy).map((x) => hoa(x.replace(/^Lưu ý\s*:\s*/i, '')));
  const dx = dong.filter(laDx).map((x) => hoa(x.replace(/^Đề xuất\s*:\s*/i, '')));
  const hopChu = (tieuHop, ds, vien, nen, cham2) => (ds.length ? {
    margin: [0, 10, 0, 0], unbreakable: ds.length <= 14,
    table: { widths: [3, '*'], body: [[{ text: '', fillColor: vien }, {
      stack: [{ text: tieuHop, bold: true, fontSize: 9.5, color: MAU.ink, margin: [0, 0, 0, 4] },
        { ul: ds.map((c) => ({ text: c, margin: [0, 1.4, 0, 1.4] })), fontSize: 8.4, color: MAU.ink, markerColor: cham2 }],
      fillColor: nen, margin: [10, 8, 10, 8],
    }]] },
    layout: 'noBorders',
  } : null);
  const dongDuyet = {
    margin: [0, 6, 0, 0], fontSize: 7.6, color: MAU.ink2,
    text: b.trang_thai === 'nhap'
      ? [{ text: 'Bản nháp', bold: true, color: MAU.do }, ' — chưa duyệt. Lập bởi ' + (b.ten_nguoi_tao || b.nguoi_tao || '') + ' lúc ' + luc(b.tao_luc) + '.']
      : [{ text: 'Đã duyệt', bold: true, color: MAU.xanh }, `: ${b.ten_nguoi_duyet || b.nguoi_duyet || ''}${b.nguoi_duyet && b.ten_nguoi_duyet ? ' (' + b.nguoi_duyet + ')' : ''}${b.duyet_luc ? ' lúc ' + luc(b.duyet_luc) : ''}.`,
        b.gui_luc ? `  Đã gửi nhóm ${b.gui_tg || ''} lúc ${luc(b.gui_luc)}.` : '', `  Lập bởi ${b.ten_nguoi_tao || b.nguoi_tao || ''} lúc ${luc(b.tao_luc)}.`],
  };

  // 3) cơ cấu theo kênh (Toàn hệ thống / khu vực)
  const kenh = v.kenh || [];
  const bangKenh = (loai === 'TONG' || (loai === 'KV' && !motKenh)) ? khoi(
    muc('Cơ cấu theo kênh', mn(TEN.dt).toLowerCase()),
    bang([
      { ten: TEN.kenh, rong: '*', f: (r) => (r.tong ? 'Tổng' : cham(KENH_MAU[r.ma], r.ten)) },
      { ten: mn(TEN.dt), rong: 50, canh: 'right', f: (r) => ngh(tbN(r.dt)) },
      { ten: TEN.ty, rong: 38, canh: 'center', f: (r) => pt(r.dt, dt) },
      { ten: soKy, rong: 44, canh: 'center', f: (r) => { const l = lechK(tbN(r.dt), tbT(r.dt_tr)); return { text: l.text, color: l.color, bold: true }; } },
      { ten: mn(TEN.don), rong: 38, canh: 'center', f: (r) => so(tbN(r.don), motNgay ? 0 : 0) },
      { ten: TEN.gtd, rong: 42, canh: 'right', f: (r) => ngh(n0(r.dt) / (n0(r.don) || NaN)) },
      { ten: TEN.bhc, rong: 40, canh: 'right', f: (r) => (n0(r.bh_c) ? ngh(tbN(r.bh_c)) : TRONG) },
      { ten: TEN.bhs, rong: 40, canh: 'right', f: (r) => (n0(r.bh_s) ? ngh(tbN(r.bh_s)) : TRONG) },
      { ten: TEN.nvc, rong: 38, canh: 'right', f: (r) => (n0(r.nv_c) ? ngh(tbN(r.nv_c)) : TRONG) },
      { ten: TEN.nvs, rong: 36, canh: 'right', f: (r) => (n0(r.nv_s) ? ngh(tbN(r.nv_s)) : TRONG) },
    ], kenh, { coChu: 7.4, tong: { tong: true, dt, don, dt_tr: dtTr, ...['bh_c', 'bh_s', 'nv_c', 'nv_s'].reduce((o, k) => ({ ...o, [k]: kenh.reduce((s, r) => s + n0(r[k]), 0) }), {}) } }),
    { margin: [0, 6, 0, 0], stack: [thanhTyTrong(kenh.map((r) => ({ ten: r.ten, v: n0(r.dt), mau: KENH_MAU[r.ma] })), { cao: 8 })] },
  ) : null;

  // 4) cơ cấu theo nguồn (Online: bảng chính; Toàn hệ thống: chi tiết)
  const nguon = v.nguon || [];
  const bangNguon = nguon.length && (loai === 'TONG' || loai === 'ONL_CTY') ? [
    mucT(loai === 'TONG' ? 'Chi tiết theo nguồn bán' : 'Cơ cấu theo nguồn', mn(TEN.dt).toLowerCase()),
    bang([
      { ten: 'Nguồn', rong: '*', f: (r) => (r.tong ? 'Tổng' : r.ten) },
      ...(loai === 'TONG' ? [{ ten: TEN.kenh, rong: 70, f: (r) => (r.tong ? TRONG : cham(KENH_MAU[r.kenh] || MAU.mo, KENH_TEN[r.kenh] || '')) }] : []),
      { ten: mn(TEN.dt), rong: 50, canh: 'right', f: (r) => ngh(tbN(r.dt)) },
      { ten: TEN.ty, rong: 40, canh: 'center', f: (r) => pt(r.dt, dt) },
      { ten: soKy, rong: 46, canh: 'center', f: (r) => { const l = lechK(tbN(r.dt), tbT(r.dt_tr)); return { text: l.text, color: l.color, bold: true }; } },
      { ten: mn(TEN.don), rong: 40, canh: 'center', f: (r) => so(tbN(r.don), 0) },
      { ten: TEN.gtd, rong: 44, canh: 'right', f: (r) => ngh(n0(r.dt) / (n0(r.don) || NaN)) },
      { ten: TEN.spd, rong: 34, canh: 'center', f: (r) => so(n0(r.sl) / (n0(r.don) || NaN), 2) },
    ], nguon, { coChu: 7.4, tong: { tong: true, dt, don, sl, dt_tr: dtTr } }),
  ] : null;

  // 5) cơ cấu ngành hàng + diễn biến ngày
  const phan = [
    { k: 'bh_c', ten: TEN.bhc }, { k: 'bh_s', ten: TEN.bhs }, { k: 'nv_c', ten: TEN.nvc }, { k: 'nv_s', ten: TEN.nvs },
  ].map((p) => ({ ...p, mau: CC_MAU[p.k], v: n0(cc[p.k]?.dt), sl: n0(cc[p.k]?.sl), dt_tr: duTr ? n0(cc[p.k]?.dt_tr) : null }));
  const rongCc = v.kieu === 'thang' ? RONG : NUA;
  const khoiCc = [
    muc('Cơ cấu ngành hàng', '', { rong: rongCc }),
    thanhGon(phan, { rong: rongCc, cao: 9 }),
    { margin: [0, 6, 0, 0], stack: [bang([
      { ten: TEN.ng, rong: '*', f: (r) => (r.tong ? 'Tổng' : cham(r.mau, r.ten)) },
      { ten: mn(TEN.dt), rong: 44, canh: 'right', f: (r) => ngh(tbN(r.v)) },
      { ten: mn(TEN.sl), rong: 38, canh: 'center', f: (r) => so(tbN(r.sl), motNgay ? 0 : 1) },
      { ten: TEN.ty, rong: 36, canh: 'center', f: (r) => pt(r.v, dt) },
      { ten: soKy, rong: 42, canh: 'center', f: (r) => { const l = lechK(tbN(r.v), tbT(r.dt_tr)); return { text: l.text, color: l.color, bold: true }; } },
    ], phan, { coChu: 7.2, tong: { tong: true, v: dt, sl, dt_tr: dtTr } })] },
    { text: `${mn(TEN.pk)} (tính riêng, không cộng vào tổng): ${ngh(tbN(t.pk_dt))}.`, style: 'ghi', margin: [0, 4, 0, 0] },
  ];
  const chuoi = v.chuoi || [];
  const khoaP = loai === 'TONG' ? ['CH', 'DS', 'ONL_CTY', 'ONL_CH'] : loai === 'KV' ? ['CH', 'DS', 'ONL_CH'] : loai === 'ONL_CTY' ? ['TT', 'SHOPEE', 'WEB', 'MXH', 'KHAC'] : ['ONL_CH'];
  const mauP = (k) => (loai === 'ONL_CTY' ? NHOM_ONL[k]?.[1] : KENH_MAU[k]) || MAU.mo;
  const tenP = (k) => (loai === 'ONL_CTY' ? NHOM_ONL[k]?.[0] : KENH_TEN[k]) || k;
  const coP = khoaP.filter((k) => chuoi.some((c) => n0(c.p?.[k]) > 0));
  const rongBd = v.kieu === 'thang' ? RONG : NUA;
  const khoiBd = [
    muc('Diễn biến theo ngày', v.kieu === 'thang' ? 'doanh thu trong tháng' : 'doanh thu 14 ngày', { rong: rongBd }),
    cotGon(bieuDoCot(chuoi.map((c) => {
      const trong = c.ngay >= b.tu && c.ngay <= b.den;
      return { nhan: ddmm(c.ngay).slice(0, 2), nhanDu: thu(c.ngay) + ' ' + ddmm(c.ngay), phan: coP.map((k) => ({ v: n0(c.p?.[k]), mau: trong ? mauP(k) : nhat(mauP(k)) })) };
    }), { cao: v.kieu === 'thang' ? 110 : 104, rong: rongBd, dinhDang: ngh, nhanMoi: chuoi.length > 20 ? 2 : 1 })),
    chuGiai(coP.map((k) => ({ ten: tenP(k), mau: mauP(k) })), { coChu: 6.8 }),
    { text: (v.kieu !== 'thang' ? 'Cột màu nhạt: các ngày trước kỳ báo cáo. ' : '') + (duTr ? `Trung bình kỳ trước: ${ngh(tbT(dtTr))}.` : ''), style: 'ghi', margin: [0, 3, 0, 0] },
  ];
  const khoiCcBd = v.kieu === 'thang' ? [khoi(...khoiCc), khoi(...khoiBd)] : [haiCot(khoiCc, khoiBd)];

  // 6) bảng khu vực (Toàn hệ thống · nhiều khu vực · Online cửa hàng)
  const kvb = (v.kv_bang || []).filter((r) => loai === 'TONG' || r.ma !== '' || n0(r.dt) !== 0);
  const tkKv = {}; (v.tk || []).forEach((r) => { if (n0(r.dt) > 0) tkKv[r.ma_kv || ''] = (tkKv[r.ma_kv || ''] || 0) + 1; });
  let bangKv = null;
  if (kvb.length && (loai === 'TONG' || loai === 'ONL_CH' || (loai === 'KV' && (v.kv || []).length > 1))) {
    const tongKv = kvb.reduce((o, r) => { ['ch', 'ds', 'onl_ch', 'onl_cty', 'dt', 'don', 'so_ch'].forEach((k) => { o[k] = n0(o[k]) + n0(r[k]); }); if (duTr) o.dt_tr = n0(o.dt_tr) + n0(r.dt_tr); return o; }, { tong: true });
    const cotSo = (k, ten, rong = 44) => ({ ten, rong, canh: 'right', f: (r) => ngh(tbN(r[k])) });
    const cotChung = [
      { ten: TEN.ty, rong: 36, canh: 'center', f: (r) => pt(loai === 'ONL_CH' ? r.onl_ch : r.dt, loai === 'ONL_CH' ? tongKv.onl_ch : tongKv.dt) },
      { ten: soKy, rong: 44, canh: 'center', f: (r) => { const l = lechK(tbN(r.dt), tbT(r.dt_tr)); return { text: l.text, color: l.color, bold: true }; } },
    ];
    const cot = loai === 'ONL_CH' ? [
      { ten: 'Khu vực (theo cửa hàng chủ tài khoản)', rong: '*', f: (r) => (r.tong ? 'Tổng' : cham(KV_MAU[r.ma] || MAU.mo, r.ten)) },
      cotSo('onl_ch', mn(TEN.dt), 52), ...cotChung,
      { ten: mn(TEN.don), rong: 40, canh: 'center', f: (r) => so(tbN(r.don), 0) },
      { ten: 'Tài khoản có đơn', rong: 52, canh: 'center', f: (r) => so(r.tong ? Object.values(tkKv).reduce((s, x) => s + x, 0) : tkKv[r.ma] || 0) },
    ] : [
      { ten: TEN.kv, rong: '*', f: (r) => (r.tong ? 'Tổng' : cham(KV_MAU[r.ma] || MAU.mo, r.ten)) },
      ...(motKenh ? [] : [cotSo('ch', TEN.CH, 44), cotSo('ds', TEN.DS, 40), cotSo('onl_ch', TEN.ONL_CH, 42)]),
      ...(loai === 'TONG' ? [cotSo('onl_cty', TEN.ONL_CTY, 42)] : []),
      { ten: mn(TEN.dt), rong: 50, canh: 'right', f: (r) => ({ text: ngh(tbN(r.dt)), bold: true }) }, ...cotChung,
      { ten: TEN.soCh, rong: 32, canh: 'center', f: (r) => (r.ma === '' && !r.tong ? TRONG : so(r.so_ch)) },
      { ten: mn(TEN.dtCh), rong: 44, canh: 'right', f: (r) => (n0(r.so_ch) > 0 ? ngh(tbN(n0(r.dt) - n0(r.onl_cty)) / n0(r.so_ch)) : TRONG) },
    ];
    bangKv = khoi(
      muc(loai === 'ONL_CH' ? 'Online cửa hàng theo khu vực' : 'So sánh khu vực', mn(TEN.dt).toLowerCase()),
      bang(cot, kvb, { coChu: 7.4, tong: tongKv }),
      loai === 'TONG' ? { text: 'Dòng "Không theo khu vực" gồm Online công ty và đơn không gắn cửa hàng, để cột Doanh thu khớp toàn hệ thống. Doanh thu / cửa hàng = (bán tại cửa hàng + đội sale + Online cửa hàng) ÷ số cửa hàng.', style: 'ghi', margin: [0, 4, 0, 0] } : null,
    );
  }

  // 7) bảng từng cửa hàng (phạm vi khu vực) — đủ mọi cửa hàng, nhiều khu vực thì có dòng nhóm
  let bangCh = null;
  if (loai === 'KV') {
    const ds = v.ch || [];
    const nhieu = (v.kv || []).length > 1;
    const tenKv = Object.fromEntries((v.kv_bang || []).map((r) => [r.ma, r.ten]));
    let dong2 = [];
    if (nhieu) {
      for (const ma of v.kv) {
        const nhom = ds.filter((c) => c.ma_kv === ma);
        if (!nhom.length) continue;
        const g = nhom.reduce((o, c) => { ['ch', 'ds', 'onl', 'dt', 'don'].forEach((k) => { o[k] = n0(o[k]) + n0(c[k]); }); if (duTr) o.dt_tr = n0(o.dt_tr) + n0(c.dt_tr); return o; }, { laNhom: true, ma_kv: ma, ten: (tenKv[ma] || ma) + ' · ' + nhom.length + ' cửa hàng' });
        dong2.push(g, ...nhom.map((c, i) => ({ ...c, stt: i + 1 })));
      }
      const khac = ds.filter((c) => !v.kv.includes(c.ma_kv));
      if (khac.length) dong2.push({ laNhom: true, ten: 'Khác', ...khac.reduce((o, c) => { ['ch', 'ds', 'onl', 'dt', 'don'].forEach((k) => { o[k] = n0(o[k]) + n0(c[k]); }); return o; }, {}) }, ...khac.map((c, i) => ({ ...c, stt: i + 1 })));
    } else dong2 = ds.map((c, i) => ({ ...c, stt: i + 1 }));
    const tongCh = ds.reduce((o, c) => { ['ch', 'ds', 'onl', 'dt', 'don'].forEach((k) => { o[k] = n0(o[k]) + n0(c[k]); }); if (duTr) o.dt_tr = n0(o.dt_tr) + n0(c.dt_tr); return o; }, { tong: true });
    const dam = (r, x) => (r.laNhom ? { text: x, bold: true } : x);
    bangCh = [
      mucT('Doanh thu từng cửa hàng', `${ds.length} cửa hàng · xếp theo doanh thu`),
      bang([
        { ten: '#', rong: 16, canh: 'center', f: (r) => (r.tong || r.laNhom ? TRONG : r.stt) },
        { ten: TEN.ch, rong: '*', f: (r) => (r.tong ? 'Tổng ' + ds.length + ' cửa hàng' : r.laNhom ? { text: [{ text: '• ', color: KV_MAU[r.ma_kv] || MAU.mo, fontSize: 9 }, r.ten], bold: true } : r.ten) },
        ...(motKenh ? [] : [{ ten: TEN.CH, rong: 44, canh: 'right', f: (r) => dam(r, ngh(tbN(r.ch))) },
          { ten: TEN.DS, rong: 38, canh: 'right', f: (r) => dam(r, n0(r.ds) ? ngh(tbN(r.ds)) : TRONG) },
          { ten: TEN.ONL_CH, rong: 42, canh: 'right', f: (r) => dam(r, n0(r.onl) ? ngh(tbN(r.onl)) : TRONG) }]),
        { ten: mn(TEN.dt), rong: motKenh ? 60 : 46, canh: 'right', f: (r) => ({ text: ngh(tbN(r.dt)), bold: true }) },
        { ten: soKy, rong: 44, canh: 'center', f: (r) => { if (!r.tong && !r.laNhom && n0(r.dt) === 0) return motKenh ? { text: 'không có đơn', color: MAU.mo } : { text: 'không bán', color: MAU.do, bold: true }; const l = lechK(tbN(r.dt), tbT(r.dt_tr)); return { text: l.text, color: l.color, bold: true }; } },
        { ten: mn(TEN.don), rong: 32, canh: 'center', f: (r) => dam(r, so(tbN(r.don), motNgay || r.tong || r.laNhom ? 0 : 1)) },
        { ten: TEN.gtd, rong: 40, canh: 'right', f: (r) => dam(r, ngh(n0(r.dt) / (n0(r.don) || NaN))) },
        ...(!motNgay ? [{ ten: TEN.ngayBan, rong: 34, canh: 'center', f: (r) => (r.tong || r.laNhom ? TRONG : `${so(r.ngay_ban)}/${n}`) }] : []),
      ], dong2, { coChu: 7, tong: tongCh, nenDong: (r) => (r.laNhom ? '#F4F6F9' : n0(r.dt) === 0 && !motKenh ? '#FDF2F2' : null) }),
    ];
  }

  // 8) bảng tài khoản (Online) — nhóm theo nguồn (Online công ty) / theo khu vực (Online cửa hàng)
  let bangTk = null;
  if (loai === 'ONL_CTY' || loai === 'ONL_CH') {
    const ds = v.tk || [];
    const khoaNhom = (r) => (loai === 'ONL_CTY' ? r.nguon : r.ma_kv || '');
    const thuTu = loai === 'ONL_CTY' ? nguon.map((x) => x.ma) : ['MB', 'TTN', 'HCM', 'DNB', 'TNB', ''];
    const tenNhom = (k) => (loai === 'ONL_CTY' ? nguon.find((x) => x.ma === k)?.ten || k : (v.kv_bang || []).find((x) => x.ma === k)?.ten || (k ? k : 'Chưa gắn khu vực'));
    const dong2 = [];
    const cac = [...new Set([...thuTu, ...ds.map(khoaNhom)])];
    for (const k of cac) {
      const nhom = ds.filter((r) => khoaNhom(r) === k);
      if (!nhom.length) continue;
      const g = nhom.reduce((o, r) => { ['dt', 'don', 'sl'].forEach((z) => { o[z] = n0(o[z]) + n0(r[z]); }); if (duTr) o.dt_tr = n0(o.dt_tr) + n0(r.dt_tr); return o; }, { laNhom: true, k, ten: tenNhom(k) + ' · ' + nhom.length + ' tài khoản' });
      dong2.push(g, ...nhom.map((r, i) => ({ ...r, stt: i + 1 })));
    }
    const dam = (r, x) => (r.laNhom ? { text: x, bold: true } : x);
    bangTk = [
      mucT(loai === 'ONL_CTY' ? 'Doanh thu theo tài khoản / shop' : 'Doanh thu từng tài khoản TikTok cửa hàng', `${ds.length} tài khoản`),
      bang([
        { ten: '#', rong: 16, canh: 'center', f: (r) => (r.tong || r.laNhom ? TRONG : r.stt) },
        { ten: TEN.tk, rong: '*', f: (r) => (r.tong ? 'Tổng ' + ds.length + ' tài khoản' : r.laNhom
          ? { text: [{ text: '• ', color: loai === 'ONL_CH' ? KV_MAU[r.k] || MAU.mo : MAU.tealDam, fontSize: 9 }, r.ten], bold: true } : (r.ten || r.ma)) },
        ...(loai === 'ONL_CH' ? [{ ten: TEN.ch, rong: 112, f: (r) => (r.tong || r.laNhom ? TRONG : r.ten_ch || r.ma_ch || '—') }] : []),
        { ten: mn(TEN.dt), rong: 48, canh: 'right', f: (r) => ({ text: ngh(tbN(r.dt)), bold: !!(r.tong || r.laNhom) }) },
        { ten: TEN.ty, rong: 36, canh: 'center', f: (r) => dam(r, pt(r.dt, dt)) },
        { ten: soKy, rong: 44, canh: 'center', f: (r) => { if (!r.tong && !r.laNhom && n0(r.dt) === 0) return { text: 'không bán', color: MAU.do, bold: true }; const l = lechK(tbN(r.dt), tbT(r.dt_tr)); return { text: l.text, color: l.color, bold: true }; } },
        { ten: mn(TEN.don), rong: 34, canh: 'center', f: (r) => dam(r, so(tbN(r.don), motNgay || r.tong || r.laNhom ? 0 : 1)) },
        { ten: TEN.gtd, rong: 42, canh: 'right', f: (r) => dam(r, ngh(n0(r.dt) / (n0(r.don) || NaN))) },
      ], dong2, { coChu: 7, tong: { tong: true, dt, don, sl, dt_tr: dtTr }, nenDong: (r) => (r.laNhom ? '#F4F6F9' : null) }),
    ];
  }

  // 9) biến động bất thường + tăng / giảm mạnh so với kỳ trước
  const donVi = loai === 'TONG' || loai === 'KV' ? TEN.ch : TEN.tk;
  const bd = v.bien_dong || {};
  let khoiBdg = null;
  if (v.kieu !== 'thang') {
    const ds = bd.ds || [];
    khoiBdg = khoi(
      muc(v.kieu === 'ngay' ? 'Biến động bất thường ngày ' + ngayVN(b.den) : 'Biến động bất thường trong tuần',
        (v.kieu === 'ngay' ? 'so với trung bình 4 tuần cùng thứ' : 'trung bình ngày so với 4 tuần trước') + ' · lệch từ 2 độ lệch chuẩn'),
      !bd.du ? { text: 'Chưa đủ 4 tuần số liệu để so sánh.', style: 'ghi' }
        : ds.length ? bang([
          { ten: donVi, rong: '*', k: 'ten' },
          { ten: mn(TEN.dt), rong: 72, canh: 'right', f: (r) => ngh(r.x) },
          { ten: 'Trung bình 4 tuần', rong: 60, canh: 'right', f: (r) => ngh(r.tb) },
          { ten: TEN.chenh, rong: 50, canh: 'center', f: (r) => ({ text: (n0(r.pt) > 0 ? '+' : '−') + so(Math.abs(n0(r.pt))) + '%', color: n0(r.pt) > 0 ? MAU.xanh : MAU.do, bold: true }) },
          { ten: 'Mức', rong: 52, canh: 'center', f: (r) => (r.loai === 'tang' ? 'Tăng mạnh' : 'Giảm mạnh') },
        ], ds, { coChu: 7.2 }) : { text: `Không có ${donVi.toLowerCase()} biến động bất thường.`, style: 'ghi' },
      n0(bd.so) > ds.length ? { text: `Có ${so(bd.so)} ${donVi.toLowerCase()} biến động bất thường; bảng liệt kê ${ds.length} trường hợp lệch nhiều nhất.`, style: 'ghi', margin: [0, 3, 0, 0] } : null,
    );
  }
  const tg = v.don_vi || {};
  const bangTg = (ds, tang) => (ds.length ? bang([
    { ten: donVi, rong: '*', k: 'ten' },
    { ten: 'Kỳ này', rong: 38, canh: 'right', f: (r) => ngh(r.x) },
    { ten: 'Kỳ trước', rong: 38, canh: 'right', f: (r) => ngh(r.y) },
    { ten: TEN.chenh, rong: 48, canh: 'center', f: (r) => ({ text: (tang ? '+' : '−') + so(Math.abs(n0(r.pt)), 1) + '%', color: tang ? MAU.xanh : MAU.do, bold: true }) },
  ], ds, { coChu: 7 }) : { text: duTr ? 'Không có.' : 'Chưa đủ số liệu kỳ trước.', style: 'ghi' });
  const khoiTg = (tg.tang || []).length || (tg.giam || []).length ? [khoi(
    muc(`${donVi} tăng / giảm mạnh nhất`, `${mn(TEN.dt).toLowerCase()} so với ${v.truoc?.nhan || 'kỳ trước'} · chỉ tính nơi kỳ trước có từ 300`),
    haiCot([{ text: 'Tăng mạnh nhất', bold: true, fontSize: 8.5, color: MAU.xanh, margin: [0, 0, 0, 3] }, bangTg(tg.tang || [], true)],
      [{ text: 'Giảm mạnh nhất', bold: true, fontSize: 8.5, color: MAU.do, margin: [0, 0, 0, 3] }, bangTg(tg.giam || [], false)]),
  )] : null;
  const khongBan = (tg.khong_ban || []);
  const khoiKb = khongBan.length ? khoi(
    muc('Cửa hàng không phát sinh doanh thu', `${khongBan.length} cửa hàng đang hoạt động`),
    { text: khongBan.map((x) => x.ten).join(' · '), fontSize: 8, color: MAU.ink, lineHeight: 1.4 },
  ) : null;

  // 10) hàng hóa: top 10 mẫu Mũ bảo hiểm / Nón vải + phần còn lại + tổng; màu
  const hh = v.hh || {};
  const bangMa = (g) => {
    const top = g?.top || []; const tong = g?.tong || {}; const khac = g?.khac || {};
    const dongMa = [...top.map((r, i) => ({ ...r, stt: i + 1 })), ...(n0(khac.so) > 0 ? [{ khac: true, mm: `Các mẫu khác (${so(khac.so)} mẫu)`, sl: khac.sl, dt: khac.dt }] : [])];
    return bang([
      { ten: '#', rong: 12, canh: 'center', f: (r) => (r.tong || r.khac ? TRONG : r.stt) },
      { ten: TEN.mau, rong: '*', f: (r) => (r.tong ? `Tổng ${so(tong.so)} mẫu` : r.khac ? { text: r.mm, italics: true, color: MAU.ink2 }
        : { stack: [{ text: r.mm, bold: true }, r.n3 ? { text: r.n3, fontSize: 6, color: MAU.mo } : ''] }) },
      { ten: mn(TEN.sl), rong: 36, canh: 'center', f: (r) => so(tbN(r.sl), tbN(r.sl) >= 10 || motNgay ? 0 : 1) },
      { ten: mn(TEN.dt), rong: 40, canh: 'right', f: (r) => ngh(tbN(r.dt)) },
      { ten: TEN.ty, rong: 32, canh: 'center', f: (r) => pt(r.sl, tong.sl) },
    ], dongMa, { coChu: 6.9, tong: { tong: true, sl: tong.sl, dt: tong.dt } });
  };
  // 3.266.0 (SQL 478): tỷ trọng theo ngành hàng cấp 3 và theo giá bán (giá trên tem, tách chính / sale)
  const bangTy = (ng, ds, tenDau, laGia) => {
    const a = (ds || []).filter((r) => r.ng === ng), T = { sl: a.reduce((s, r) => s + n0(r.sl), 0), dt: a.reduce((s, r) => s + n0(r.dt), 0) };
    const top = [...a].sort((x, y) => n0(y.sl) - n0(x.sl) || n0(y.dt) - n0(x.dt)).slice(0, 10), du = a.filter((r) => !top.includes(r));
    const dong = [...(laGia ? a.filter((r) => top.includes(r)) : top), ...(du.length ? [{ khac: true, so: du.length, sl: du.reduce((s, r) => s + n0(r.sl), 0), dt: du.reduce((s, r) => s + n0(r.dt), 0) }] : [])];
    return bang([
      { ten: tenDau, rong: '*', f: (r) => (r.tong ? 'Tổng' : r.khac ? { text: `Còn lại (${so(r.so)})`, italics: true, color: MAU.ink2 } : laGia ? { text: [{ text: n0(r.gia) ? ngh(r.gia) : 'Chưa có giá', bold: true }, { text: r.cs === 'S' ? '  sale' : '  chính', color: r.cs === 'S' ? '#B4004F' : MAU.tealDam }] } : { text: r.n3, bold: true }) },
      { ten: mn(TEN.sl), rong: 36, canh: 'center', f: (r) => so(tbN(r.sl), tbN(r.sl) >= 10 || motNgay ? 0 : 1) },
      { ten: '% số lượng', rong: 34, canh: 'center', f: (r) => pt(r.sl, T.sl) },
      { ten: mn(TEN.dt), rong: 40, canh: 'right', f: (r) => ngh(tbN(r.dt)) },
      { ten: '% doanh thu', rong: 36, canh: 'center', f: (r) => pt(r.dt, T.dt) },
    ], dong, { coChu: 6.9, tong: { tong: true, ...T } });
  };
  const haiTy = (tieu, phu, ds, tenDau, laGia) => ((ds || []).length ? khoi(muc(tieu, phu),
    haiCot([{ text: TEN.bh, bold: true, fontSize: 9, color: MAU.tealDam, margin: [0, 0, 0, 3] }, bangTy('BH', ds, tenDau, laGia)],
      [{ text: TEN.nv, bold: true, fontSize: 9, color: '#B07D2B', margin: [0, 0, 0, 3] }, bangTy('NV', ds, tenDau, laGia)])) : null);
  const mau = hh.mau || [];
  const mauKhac = n0(hh.mau_tong) - mau.reduce((s, m) => s + n0(m.sl), 0);
  const khoiHh = [
    khoi(muc('Mẫu bán chạy', 'top 10 theo số lượng'),
      haiCot([{ text: TEN.bh, bold: true, fontSize: 9, color: MAU.tealDam, margin: [0, 0, 0, 3] }, bangMa(hh.bh)],
        [{ text: TEN.nv, bold: true, fontSize: 9, color: '#B07D2B', margin: [0, 0, 0, 3] }, bangMa(hh.nv)])),
    haiTy('Theo ngành hàng cấp 3', '10 ngành hàng bán nhiều nhất', hh.nhom3, 'Ngành hàng', false),
    haiTy('Theo giá bán', 'giá trên tem: hàng sale lấy giá sale, hàng chính lấy giá niêm yết', hh.gia, 'Giá bán', true),
    mau.length ? khoi(muc('Màu được chọn nhiều', 'Mũ bảo hiểm + Nón vải, theo số lượng'),
      thanhTyTrong([...mau.map((m) => ({ ten: m.ten, v: n0(m.sl), mau: m.hex && m.hex.toUpperCase() !== '#F2F2F2' ? m.hex : m.hex ? '#D9DDE3' : MAU.mo })),
        ...(mauKhac > 0 ? [{ ten: 'Màu khác', v: mauKhac, mau: '#EEF1F5' }] : [])], { cao: 10 })) : null,
  ];

  // 11) phiếu hỗ trợ cửa hàng đang mở
  const sc = v.su_co;
  let khoiSc = null;
  if (sc && (loai === 'KV' || loai === 'TONG')) {
    const KVT = Object.fromEntries((v.kv_bang || []).map((r) => [r.ma, r.ten]));
    khoiSc = loai === 'KV'
      ? [mucT('Phiếu hỗ trợ cửa hàng đang mở', `${so(sc.mo || 0)} phiếu`), (sc.ds || []).length ? bang([
        { ten: TEN.ch, rong: 112, k: 'ten' },
        { ten: 'Hạng mục', rong: '*', k: 'hang_muc' },
        { ten: 'Mức độ', rong: 110, f: (r) => String(r.muc_do || '').replace(/:.*$/, '') },
        { ten: 'Trạng thái', rong: 62, canh: 'center', f: (r) => (r.trang_thai === 'PB_XONG' ? 'Chờ cửa hàng xác nhận' : r.trang_thai === 'MOI' ? 'Mới' : r.trang_thai || '') },
        { ten: 'Tạo lúc', rong: 56, canh: 'center', f: (r) => (r.tao_luc ? ngayVN(r.tao_luc) : '—') },
      ], sc.ds, { coChu: 7 }) : { text: 'Không còn phiếu hỗ trợ nào đang mở.', style: 'ghi' }]
      : [khoi(muc('Phiếu hỗ trợ cửa hàng đang mở', `${so(sc.mo || 0)} phiếu`), (sc.theo_kv || []).length ? bang([
        { ten: TEN.kv, rong: '*', f: (r) => (r.tong ? 'Tổng' : cham(KV_MAU[r.ma] || MAU.mo, KVT[r.ma] || r.ma)) },
        { ten: 'Số phiếu đang mở', rong: 90, canh: 'center', k: 'so' },
      ], sc.theo_kv, { coChu: 7.2, tong: { tong: true, so: sc.mo } }) : { text: 'Không còn phiếu hỗ trợ nào đang mở.', style: 'ghi' })];
  }

  const ghiChu = { unbreakable: true, margin: [0, 8, 0, 0], fontSize: 6.8, color: MAU.mo, lineHeight: 1.3, text:
    DON_VI + '. Cách tính: doanh thu = thành tiền Mũ bảo hiểm + Nón vải; phụ kiện tính riêng, không cộng vào tổng; túi, bao bì không tính ở bất kỳ đâu (kể cả số đơn). '
    + 'Số đơn = đơn có ít nhất 1 sản phẩm Mũ bảo hiểm / Nón vải; mỗi đơn chỉ tính một lần theo kênh bán ra. Hàng sale = dòng bán có giá sale. '
    + 'Trung bình ngày chia cho số ngày của kỳ (kể cả ngày không bán). Số liệu được chốt lúc lập báo cáo.'
    // ghi chú độ đủ số liệu của máy chủ mà nhận định đã bị xoá bớt → vẫn ghi ở cuối báo cáo
    + (v.ghi_chu || []).filter((g) => !ly.some((x) => x.includes(String(g).slice(0, 40)))).map((g) => ' Lưu ý: ' + g).join('') };

  const lap = `${b.ten_nguoi_tao || b.nguoi_tao || nguoi || ''} · lập lúc ${luc(b.tao_luc || v.lap_luc)} · số liệu bán đến ${ngayVN(v.ngay_moi)}${v.cap_nhat ? ' (cập nhật ' + luc(v.cap_nhat) + ')' : ''}`
    + (v.du_ky === false ? ' · ngày cuối kỳ chưa đủ số liệu' : '');
  const noiDung = [
    dauTrangIn({ tieu, ky, soSanh, phamVi: `${b.ten_pham_vi || v.ten_pham_vi} — ${moTaPhamVi(v)}`, lap }),
    kpi,
    hopChu('Nhận định', nd, MAU.teal, '#F2FAF9', MAU.tealDam),
    hopChu('Lưu ý về số liệu', ly, '#E8743B', '#FDF3EC', '#C25A1F'),
    // Đề xuất + dòng duyệt đi liền một khối (dòng duyệt không bị tách sang trang sau); cách tính ngay dưới
    khoi(hopChu('Đề xuất', dx, MAU.vang, '#FBF6EA', '#B07D2B'), dongDuyet),
    ghiChu,
    bangKenh,
    ...(loai === 'TONG' ? [bangKv] : []),
    ...khoiCcBd,
    ...(loai !== 'TONG' ? [bangKv] : []),
    ...(bangNguon || []),
    ...(bangCh || []),
    ...(bangTk || []),
    ...(motKenh ? khoiHh : [khoiBdg, ...(khoiTg || []), khoiKb, ...khoiHh, ...(khoiSc || [])]),
  ];
  // không dùng pageBreakBefore của pdfmake: khi nó dàn trang lại, khối có columns (2 cột) bị mất → trang trắng
  const doc = taiLieu({ tieuDeTrang: tieu + ' · ' + kyNganDau(b), nguoi, luc: lucXuat, noiDung: boLong(ganTieu(noiDung.filter(Boolean))), caoDau: 152 });
  doc.info = { ...doc.info, subject: (b.ten_pham_vi || '') + ' · ' + ky, keywords: 'Nón Sơn, báo cáo doanh thu, ' + (b.pham_vi || '') };
  return doc;
}
