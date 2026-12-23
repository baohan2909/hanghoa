// NEW - 3.186.0: SALE CỬA HÀNG — Báo cáo PDF khổ A4 (để in giấy) + Dữ liệu Excel, đúng phạm vi / kỳ đang xem.
// NEW - 3.212.0: LÀM LẠI theo bộ báo cáo mới (SQL 349): fn_sale_ch_bc_dt · fn_sale_ch_bc_hq · fn_sale_ch_bc_sp
//   Cùng nguyên tắc với màn: doanh thu mỗi cửa hàng CHỈ tính từ ngày triển khai (t1); ngày trước triển khai vẫn in (số nhạt, nền xám) nhưng không cộng.
//   TB / ngày = dt ÷ n (số ngày sale thực tế) · TB kỳ trước = dt0 ÷ n · Tăng / giảm = (dt − dt0) ÷ dt0.
//   PDF: 1) đầu trang + 5 ô doanh thu · 2) chỉ số bán hàng từng cửa hàng · 3) hiệu quả chiến dịch (4 ô, chỉ số trước / sau, theo nhóm, từng cửa hàng)
//        · 4) sản phẩm bán chạy (60 mẫu) · 5) CUỐI: doanh thu từng cửa hàng theo ngày (≤ 16 ngày: trang dọc · 17–31: trang ngang · > 31: gộp tuần)
//   Excel: Doanh thu theo ngày · Chỉ số cửa hàng · Hiệu quả từng cửa hàng · Hiệu quả theo nhóm · Chỉ số trước - sau · Sản phẩm
import { MAU, RONG, so, muc, dauTrang, luoiKpi, bang, taiLieu, taoPdfBlob } from '../../lib/bao-cao/pdf.js';
import { excelBlob } from '../../lib/bao-cao/excel.js';
import { ngayVN, ngayNgan, tenNhomSale, cotKy, gopKv, tenKv } from './chung.jsx';
// NEW - 3.212.1: TIỀN = NGHÌN ĐỒNG trong cả file PDF — chỉ bỏ 3 số 0 cuối (8.300.000 → 8.300)
const nghin = (v) => { const n = Math.round((Number(v) || 0) / 1000); return (n < 0 ? '−' : '') + Math.abs(n).toLocaleString('vi'); };
const tien = nghin, trieu = nghin;
import { tangDc, gop, moiCh } from './tinhHq.js';

const n0 = (v) => Number(v) || 0;
const fmtTb = (v) => Number(v || 0).toLocaleString('vi', { maximumFractionDigits: Math.abs(v) >= 10 ? 0 : Math.abs(v) >= 1 ? 1 : 2 });
const tyLe = (a, b) => (b > 0 ? (a - b) / b : null);
// tiền gọn cho ô bảng hẹp: 1,25 tỷ · 45,2 tr · 982k
const tienK = nghin;
// NEW - 3.212.1: bảng có kẻ dọc mảnh, mờ · dòng Tổng nền xanh đậm chữ trắng để nhìn là nhận ra
const KE = '#E3E7EE', NEN_TONG = '#1E5F63';
function bangG(cot, dong, o = {}) {
  const t = bang(cot, dong, o);
  const n = t.table.body.length, f = t.layout.fillColor;
  t.layout.vLineWidth = (i, node) => (i === 0 || i === node.table.widths.length ? 0 : 0.35);
  t.layout.vLineColor = () => KE;
  if (o.tong && dong.length) {
    t.layout.fillColor = (i, ...r) => (i === n - 1 ? NEN_TONG : f(i, ...r));
    t.table.body[n - 1] = t.table.body[n - 1].map((c) => (typeof c === 'object' ? { ...c, color: '#FFFFFF', bold: true } : { text: c, color: '#FFFFFF', bold: true }));
  }
  return t;
}
const tienKs = (v) => ((v >= 0 ? '+' : '−') + tienK(Math.abs(v)));
// tăng / giảm (phân số) → chữ có màu
const ptDoi = (v) => {
  if (v === null || v === undefined || !Number.isFinite(v)) return { text: '—', color: MAU.mo };
  const p = Math.round(v * 1000) / 10;
  if (Math.abs(p) < 0.05) return { text: '0%', color: MAU.mo, bold: true };
  if (p >= 1000) return { text: 'gấp ' + (1 + v).toLocaleString('vi', { maximumFractionDigits: 0 }) + ' lần', color: MAU.xanh, bold: true };   // kỳ trước rất nhỏ → ghi gấp N lần cho dễ đọc
  return { text: (p > 0 ? '+' : '−') + Math.abs(p).toLocaleString('vi', { maximumFractionDigits: 1 }) + '%', color: p > 0 ? MAU.xanh : MAU.do, bold: true };
};
const diem = (v) => (v === null || v === undefined || !Number.isFinite(v) ? { text: '—', color: MAU.mo }
  : { text: (v >= 0 ? '+' : '−') + Math.abs(Math.round(v * 1000) / 10).toLocaleString('vi') + ' điểm %', color: v >= 0 ? MAU.xanh : MAU.do, bold: true });
const ptSo = (a, b) => (b > 0 ? Math.round(a / b * 100) + '%' : '—');
const NGANH = { BH: 'Mũ bảo hiểm', NV: 'Nón vải', PK: 'Phụ kiện' };
const cacNgay = (tu, den) => {
  const a = [];
  if (!tu || !den) return a;
  for (let x = new Date(tu + 'T00:00:00'); ; x.setDate(x.getDate() + 1)) {
    const s = `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
    if (s > den) break; a.push(s);
  }
  return a;
};
const tenFile = (tu, den, duoi) => `Sale_cua_hang_${String(tu || den).replace(/-/g, '')}_${String(den).replace(/-/g, '')}.${duoi}`;
const ghiChu = (text, margin = [0, 4, 0, 0]) => ({ text, style: 'ghi', margin });
const tieuPhu = (text) => ({ text, bold: true, fontSize: 9, color: MAU.ink, margin: [0, 10, 0, 4] });

/* ---------------- tải số liệu còn thiếu (chạy song song) ---------------- */
async function layDuLieu(ctx, bao) {
  const { sb, token, tu, den, ds } = ctx;
  const out = { dt: ctx.the?.dt || null, hq: ctx.the?.hq || null, sp: ctx.the?.sp || null };
  const TEN = { dt: 'doanh thu', hq: 'hiệu quả chiến dịch', sp: 'sản phẩm' };
  const goi = async (k, fn, args) => {
    if (out[k]) return;
    const { data, error } = await sb.rpc(fn, args);
    if (error) throw new Error(`Không tải được số liệu ${TEN[k]}: ${error.message || 'lỗi máy chủ'}`);
    out[k] = data;
  };
  bao('Đang lấy số liệu…', 0.1);
  await Promise.all([
    goi('dt', 'fn_sale_ch_bc_dt', { p_token: token, p_tu: tu, p_den: den, p_ds_ch: ds }),
    goi('hq', 'fn_sale_ch_bc_hq', { p_token: token, p_den: den, p_ds_ch: ds }),
    goi('sp', 'fn_sale_ch_bc_sp', { p_token: token, p_tu: tu, p_den: den, p_ds_ch: ds }),
  ]);
  return out;
}

/* ---------------- tính toán dùng chung PDF + Excel ---------------- */
function tinhDt(dt) {
  const ngay = cacNgay(dt.tu, dt.den);
  const theo = {};
  (dt.ngay || []).forEach(([ma, ng, v]) => { (theo[ma] ||= {})[String(ng).slice(0, 10)] = n0(v); });
  const ds = (dt.ds || []).map((x) => ({ ...x, kv: x.kv || '', tb: x.n > 0 ? n0(x.dt) / x.n : null, tb0: x.n > 0 ? n0(x.dt0) / x.n : null, doi: x.n > 0 ? tyLe(n0(x.dt), n0(x.dt0)) : null }))
    .sort((a, b) => n0(b.dt) - n0(a.dt));
  const coSale = ds.filter((x) => x.n > 0);
  const T = coSale.reduce((s, x) => { ['dt', 'dt0', 'dt0_hs', 'n', 'sl', 'don', 'dt_hs', 'sl_hs', 'ton', 'dut', 'sap', 'khong', 'ton_sale', 'sl_bh', 'sl_nv', 'sl_bh_hs', 'sl_nv_hs', 'dt_bh', 'dt_bh_hs', 'dt_nv', 'dt_nv_hs'].forEach((k) => { s[k] += n0(x[k]); }); return s; },
    { dt: 0, dt0: 0, dt0_hs: 0, n: 0, sl: 0, don: 0, dt_hs: 0, sl_hs: 0, ton: 0, dut: 0, sap: 0, khong: 0, ton_sale: 0, sl_bh: 0, sl_nv: 0, sl_bh_hs: 0, sl_nv_hs: 0, dt_bh: 0, dt_bh_hs: 0, dt_nv: 0, dt_nv_hs: 0 });   // NEW - 3.238.0   // NEW - 3.216.0 · 3.227.0: + hàng sale theo ngành
  // NEW - 3.212.4: kỳ trong tháng 12/2026 → so với TB / ngày tháng 11 (SQL 352)
  const t11 = dt.ky0 === 't11' && coSale.length > 0 && coSale.every((x) => x.kt);
  return { ngay, theo, ds, coSale, T, t11, kyTen: t11 ? 'TB tháng 11' : 'TB kỳ trước', kyNgan: t11 ? 'TB tháng 11' : 'kỳ trước',
    kyGiai: t11 ? 'TB tháng 11 = tổng doanh thu tháng 11/2026 ÷ 30 ngày' : 'TB kỳ trước = trung bình / ngày của khoảng liền trước có cùng số ngày',
    soTang: coSale.filter((x) => x.doi !== null && x.doi > 0).length, soGiam: coSale.filter((x) => x.doi !== null && x.doi < 0).length };
}
const phuCh = (x, nKy) => [x.nhom ? tenNhomSale(x.nhom) : 'Chưa phân nhóm', x.bat_dau ? `từ ${ngayNgan(x.bat_dau)}` : 'chưa triển khai',
  nKy && x.n < nKy ? `${x.n}/${nKy} ngày` : null].filter(Boolean).join(' · ');

function tinhHq(hq) {
  const nT = hq.n_truoc || 30;
  const gdc = tangDc(hq.dc, nT);
  const ds = (hq.ds || []).filter((x) => x.n_sau > 0).map((x) => moiCh(x, gdc, nT));
  const G = gop(ds, gdc, nT);
  // chỉ số trước / sau — y như thẻ Hiệu quả chiến dịch
  const S = (f) => ds.reduce((s, x) => s + f(x), 0);
  const N = S((x) => x.n_sau) || 1;
  const tr = (i) => S((x) => n0(x.t[i]) / nT * x.n_sau) / N, sa = (i) => S((x) => n0(x.s[i])) / N;
  const kv = (i, j) => S((x) => n0(x.t[i]) / nT * (1 + (gdc[x.bat_dau]?.[j] || 0)) * x.n_sau) / N;
  const dong = (ten, a, b, c, kieu) => ({ ten, kieu, truoc: a, sau: b, tang: a > 0 ? b / a - 1 : null, xu: c !== null && a > 0 ? c / a - 1 : null });
  const tl = (x, y) => (y > 0 ? x / y : 0);
  const chiSo = ds.length ? [
    dong('Doanh thu', tr(0), sa(0), kv(0, 0), 'tien'),
    dong('Doanh thu hàng sale', tr(1), sa(1), null, 'tien'),
    dong('Doanh thu hàng thường', tr(0) - tr(1), sa(0) - sa(1), null, 'tien'),
    dong('Số lượng hàng bán', tr(2), sa(2), kv(2, 1), 'so'),
    dong('Số lượng hàng sale', tr(3), sa(3), null, 'so'),
    dong('Số đơn hàng', tr(4), sa(4), kv(4, 2), 'so'),
    dong('Giá bán TB / sản phẩm', tl(tr(0), tr(2)), tl(sa(0), sa(2)), tl(kv(0, 0), kv(2, 1)), 'tien'),
    dong('Giá trị TB / đơn', tl(tr(0), tr(4)), tl(sa(0), sa(4)), tl(kv(0, 0), kv(4, 2)), 'tien'),
    dong('Số sản phẩm / đơn', tl(tr(2), tr(4)), tl(sa(2), sa(4)), tl(kv(2, 1), kv(4, 2)), 'so'),
  ] : [];
  const nhomTheo = (kieu) => {
    const khoa = kieu === 'nhom' ? (x) => (x.nhom ? tenNhomSale(x.nhom) : 'Chưa phân nhóm') : kieu === 'dot' ? (x) => x.bat_dau : (x) => x.kv || 'Chưa có khu vực';
    const m = new Map();
    ds.forEach((x) => { const k = khoa(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); });
    const a = [...m.entries()].map(([k, v]) => ({ k: kieu === 'dot' ? 'Đợt ' + ngayNgan(k) : k, sx: k, ...gop(v, gdc, nT) }));
    return a.sort((x, y) => (kieu === 'kv' ? y.A - x.A : x.sx > y.sx ? 1 : -1));
  };
  const nSs = ds.map((x) => x.n_sau);
  return { nT, gdc, ds, G, chiSo, nhom: { nhom: nhomTheo('nhom'), dot: nhomTheo('dot'), kv: nhomTheo('kv') },
    nMin: nSs.length ? Math.min(...nSs) : 0, nMax: nSs.length ? Math.max(...nSs) : 0, soDc: Math.max(0, ...(hq.dc || []).map((c) => c.so_ch)) };
}

const docSp = (r, nNgay) => {
  const [mm, ng, , sl, dt, sl0, , , topTen, topSl, sale, g1, g2, goc, soCh, ton, soChTon, kho, soMa] = r;
  const tb = n0(sl) / Math.max(1, nNgay);
  return { mm, ng, sl: n0(sl), dt: n0(dt), sl0: n0(sl0), topTen, topSl: n0(topSl), sale: !!sale, g1: n0(g1), g2: n0(g2), goc: n0(goc),
    soCh: n0(soCh), ton: n0(ton), soChTon: n0(soChTon), kho: n0(kho), soMa: n0(soMa), tb, du: tb > 0 ? n0(ton) / tb : null, doi: tyLe(n0(sl), n0(sl0)) };
};
const chuDu = (v) => (v === null ? '—' : v > 365 ? 'trên 1 năm' : Math.max(1, Math.round(v)).toLocaleString('vi') + ' ngày');
const giaTxt = (x) => (x.sale ? (x.g1 === x.g2 ? tienK(x.g1) : `${tienK(x.g1)}–${tienK(x.g2)}`) : x.goc ? tienK(x.goc) : '—');

/* ===================================== PDF ===================================== */
export async function taoPdf(ctx, meta, bao) {
  const D = await layDuLieu(ctx, bao);
  bao('Đang dựng báo cáo…', 0.35);
  const A = tinhDt(D.dt);
  const H = tinhHq(D.hq);
  const nKy = A.ngay.length;
  const { T } = A;
  const kyChu = meta.ky || `${ngayVN(D.dt.tu)} – ${ngayVN(D.dt.den)} · ${nKy} ngày`;

  const gTb = (dt, sl) => (sl > 0 ? tienK(dt / sl) : '—');   // NEW - 3.238.1
  const noiDung = [
    dauTrang({ tieuDe: 'Sale cửa hàng', ky: kyChu, soSanh: A.t11 ? 'trung bình / ngày tháng 11/2026 của từng cửa hàng' : 'kỳ trước cùng số ngày của từng cửa hàng', loc: meta.pham }),
    luoiKpi([
      { ten: 'Tổng doanh thu', so: tien(T.dt), phu: `${A.coSale.length} cửa hàng · ${T.n.toLocaleString('vi')} ngày bán sale`, mau: MAU.hong },
      { ten: 'TB / cửa hàng / ngày', so: T.n ? tien(T.dt / T.n) : '—', phu: `${A.kyNgan} ${T.n ? tien(T.dt0 / T.n) : '—'}` },
      { ten: A.t11 ? 'So với TB tháng 11' : 'So với kỳ trước', so: ptDoi(tyLe(T.dt, T.dt0)).text, mau: ptDoi(tyLe(T.dt, T.dt0)).color, phu: `${A.soTang} cửa hàng tăng · ${A.soGiam} giảm` },
      { ten: 'Doanh thu hàng sale', so: tien(T.dt_hs), phu: `${ptSo(T.dt_hs, T.dt)} tổng doanh thu · ${so(T.sl_hs)} cái` },
      // NEW - 3.238.0: thay Số đơn hàng = giá bán TB / sản phẩm (nghìn đồng)
      { ten: 'Giá bán TB / sản phẩm', so: T.sl_bh + T.sl_nv > 0 ? tien((T.dt_bh + T.dt_nv) / (T.sl_bh + T.sl_nv)) : '—',
        phu: `BH Chính/Sale: ${gTb(T.dt_bh - T.dt_bh_hs, T.sl_bh - T.sl_bh_hs)} / ${gTb(T.dt_bh_hs, T.sl_bh_hs)} · NV Chính/Sale: ${gTb(T.dt_nv - T.dt_nv_hs, T.sl_nv - T.sl_nv_hs)} / ${gTb(T.dt_nv_hs, T.sl_nv_hs)}` },
    ], 5),
    ghiChu(`Doanh thu mỗi cửa hàng chỉ tính từ ngày triển khai của cửa hàng đó. TB / ngày = tổng ÷ số ngày bán sale thực tế; ${A.kyGiai}.`, [0, 8, 0, 0]),
    ...nganhPdf(A),   // NEW - 3.227.0: số lượng tách sẵn ngành × chính / sale
    ...kvPdf(A),      // NEW - 3.237.0: tổng quan theo khu vực
    ...chiSoPdf(A, nKy),
    ...nganhChPdf(A, nKy),
    ...hieuQuaPdf(D.hq, H),
    ...sanPhamPdf(D.sp),
    ...theoNgayPdf(D.dt, A, kyChu),
  ];
  bao('Đang tạo file PDF…', 0.6);
  const blob = await taoPdfBlob(taiLieu({ tieuDeTrang: `Sale cửa hàng · ${kyChu}`, nguoi: meta.nguoi, luc: new Date().toLocaleString('vi'), noiDung, caoDau: 134 }));
  return { blob, ten: tenFile(D.dt.tu, D.dt.den, 'pdf') };
}

// NEW - 3.227.0: SỐ LƯỢNG THEO NGÀNH — Bảo hiểm / Nón vải (+ Phụ kiện) × Hàng chính / Hàng sale, kèm TB / cửa hàng / ngày
const slTb = (v, nn, dam, nhat) => ({ text: [{ text: so(v), bold: true, fontSize: dam ? 8.6 : 8 }, { text: '\n' + (nn > 0 ? fmtTb(n0(v) / nn) : '—') + ' / ngày', fontSize: 5.8, color: nhat ? '#CFE3E3' : MAU.mo, bold: false }], alignment: 'center' });
function nganhPdf(A) {
  const { T } = A;
  const dong = [{ ten: 'Nón bảo hiểm', t: T.sl_bh, s: T.sl_bh_hs }, { ten: 'Nón vải', t: T.sl_nv, s: T.sl_nv_hs }];   // NEW - 3.232.0: bỏ dòng Phụ kiện
  const cot = [
    { ten: 'Ngành', rong: '*', f: (r) => ({ text: r.ten, bold: true }) },
    { ten: 'Hàng chính', rong: 82, canh: 'center', f: (r) => slTb(r.t - r.s, T.n, false, r.laTong) },
    { ten: 'Hàng sale', rong: 82, canh: 'center', f: (r) => ({ ...slTb(r.s, T.n, false, r.laTong), color: '#A83E72' }) },
    { ten: 'Tổng', rong: 82, canh: 'center', f: (r) => ({ ...slTb(r.t, T.n, true, r.laTong), color: r.laTong ? undefined : MAU.hong }) },
    { ten: 'Tỷ lệ hàng sale', rong: 70, canh: 'center', f: (r) => ({ text: ptSo(r.s, r.t), bold: true }) },
  ];
  return [
    muc('Số lượng bán theo ngành', 'tách sẵn hàng chính / hàng sale · đơn vị: cái · dòng nhỏ: TB / cửa hàng / ngày'),
    bangG(cot, dong, { coChu: 8, tong: { laTong: true, ten: 'Tổng cộng', t: n0(T.sl_bh) + n0(T.sl_nv), s: n0(T.sl_bh_hs) + n0(T.sl_nv_hs) } }),
    ghiChu('Hàng sale = mã thuộc chiến dịch sale; hàng chính = các mã còn lại. Dòng Tổng cộng = nón bảo hiểm + nón vải (không tính phụ kiện).'),
  ];
}
// NEW - 3.237.0: TỔNG QUAN THEO KHU VỰC — cửa hàng + điểm bán tính chung (giống bảng trên màn)
function kvPdf(A) {
  const kvs = gopKv(A.ds);
  if (kvs.length < 2) return [];
  const T = kvs.reduce((s, x) => { Object.keys(s).forEach((k) => { s[k] += n0(x[k]); }); return s; },
    { so: 0, n: 0, dt: 0, dt0: 0, dt_hs: 0, sl_bh: 0, sl_bh_hs: 0, sl_nv: 0, sl_nv_hs: 0 });
  const o = (f, dam) => (r) => slTb(f(r), r.n, dam, r.laTong);
  const cot = [
    { ten: 'Khu vực', rong: '*', f: (r) => ({ text: r.laTong ? `Tổng ${kvs.length} khu vực` : tenKv(r.kv), bold: true }) },
    { ten: 'Cửa hàng', rong: 30, canh: 'center', f: (r) => ({ text: so(r.so), bold: true }) },
    { ten: 'Doanh thu', rong: 44, canh: 'center', f: (r) => ({ text: tienK(r.dt), bold: true }) },
    { ten: 'TB / CH / ngày', rong: 38, canh: 'center', f: (r) => (r.n ? { text: tienK(r.dt / r.n), bold: true, color: r.laTong ? undefined : MAU.hong } : '—') },
    { ten: A.t11 ? 'So với TB tháng 11' : 'So với kỳ trước', rong: 40, canh: 'center', f: (r) => ptDoi(tyLe(r.dt, r.dt0)) },
    { ten: 'Tỷ trọng sale', rong: 32, canh: 'center', f: (r) => ptSo(r.dt_hs, r.dt) },
    { ten: 'Bảo hiểm chính', rong: 38, canh: 'center', f: o((r) => n0(r.sl_bh) - n0(r.sl_bh_hs)) },
    { ten: 'Bảo hiểm sale', rong: 38, canh: 'center', f: o((r) => n0(r.sl_bh_hs)) },
    { ten: 'Bảo hiểm tổng', rong: 38, canh: 'center', f: o((r) => n0(r.sl_bh), true) },
    { ten: 'Nón vải chính', rong: 38, canh: 'center', f: o((r) => n0(r.sl_nv) - n0(r.sl_nv_hs)) },
    { ten: 'Nón vải sale', rong: 38, canh: 'center', f: o((r) => n0(r.sl_nv_hs)) },
    { ten: 'Nón vải tổng', rong: 38, canh: 'center', f: o((r) => n0(r.sl_nv), true) },
  ];
  return [
    muc('Tổng quan theo khu vực', 'cửa hàng và điểm bán tính chung · tiền: nghìn đồng · dòng nhỏ: TB / cửa hàng / ngày'),
    bangG(cot, kvs, { coChu: 7, tong: { laTong: true, ...T } }),
    ghiChu('Cửa hàng = số cửa hàng và điểm bán đã triển khai có ngày bán sale trong kỳ. TB / CH / ngày = doanh thu ÷ tổng số ngày bán sale của các cửa hàng trong khu vực.'),
  ];
}

// NEW - 3.227.0: từng cửa hàng — Bảo hiểm / Nón vải tách Chính · Sale · Tổng, mỗi ô kèm TB / ngày
function nganhChPdf(A, nKy) {
  const { T } = A;
  const ten = (r) => (r.laTong ? { text: r.ten, bold: true }
    : { text: [{ text: r.ten, bold: true }, { text: '\n' + phuCh(r, nKy), fontSize: 5.6, color: MAU.mo }] });
  const o = (f, dam) => (r) => (r.laTong || r.n > 0 ? slTb(f(r), r.n, dam, r.laTong) : '—');
  const cot = [
    { ten: 'Cửa hàng', rong: '*', f: ten },
    { ten: 'Bảo hiểm chính', rong: 44, canh: 'center', f: o((r) => n0(r.sl_bh) - n0(r.sl_bh_hs)) },
    { ten: 'Bảo hiểm sale', rong: 44, canh: 'center', f: o((r) => n0(r.sl_bh_hs)) },
    { ten: 'Bảo hiểm tổng', rong: 44, canh: 'center', f: o((r) => n0(r.sl_bh), true) },
    { ten: 'Nón vải chính', rong: 44, canh: 'center', f: o((r) => n0(r.sl_nv) - n0(r.sl_nv_hs)) },
    { ten: 'Nón vải sale', rong: 44, canh: 'center', f: o((r) => n0(r.sl_nv_hs)) },
    { ten: 'Nón vải tổng', rong: 44, canh: 'center', f: o((r) => n0(r.sl_nv), true) },
    { ten: 'Tổng sản phẩm', rong: 46, canh: 'center', f: o((r) => n0(r.sl), true) },
  ];
  const tong = { laTong: true, ten: `Tổng ${A.coSale.length} cửa hàng`, n: T.n, sl: T.sl, sl_bh: T.sl_bh, sl_bh_hs: T.sl_bh_hs, sl_nv: T.sl_nv, sl_nv_hs: T.sl_nv_hs };
  return [
    muc('Số lượng theo ngành từng cửa hàng', 'xếp theo doanh thu · đơn vị: cái · dòng nhỏ: TB / ngày (tổng: TB / cửa hàng / ngày)', { truocTrang: true }),
    bangG(cot, A.ds, { coChu: 6.8, tong }),
    ghiChu('Chính = mã không thuộc chiến dịch sale; Sale = mã thuộc chiến dịch sale; Tổng = Chính + Sale. Tổng sản phẩm = nón bảo hiểm + nón vải, không tính phụ kiện.'),
  ];
}

// 2) Chỉ số bán hàng từng cửa hàng
function chiSoPdf(A, nKy) {
  const { T } = A;
  const ten = (r) => (r.laTong ? { text: r.ten, bold: true }
    : { text: [{ text: r.ten, bold: true }, { text: '\n' + phuCh(r, nKy), fontSize: 5.6, color: MAU.mo }] });
  const cot = [
    { ten: 'Cửa hàng', rong: '*', f: ten },
    { ten: 'Doanh thu', rong: 40, canh: 'center', f: (r) => (r.n > 0 || r.laTong ? { text: tienK(r.dt), bold: true } : '—') },
    { ten: 'TB / ngày', rong: 36, canh: 'center', f: (r) => (r.tb !== null ? { text: tienK(r.tb), bold: true, color: MAU.hong } : '—') },
    { ten: A.kyTen, rong: 36, canh: 'center', f: (r) => (r.tb0 !== null ? { text: tienK(r.tb0), color: MAU.ink2 } : '—') },
    { ten: 'Tăng / giảm', rong: 34, canh: 'center', f: (r) => ptDoi(r.doi) },
    { ten: 'Số đơn', rong: 26, canh: 'center', f: (r) => so(r.don) },
    { ten: 'Giá trị TB / đơn', rong: 34, canh: 'center', f: (r) => (n0(r.don) ? tienK(n0(r.dt) / n0(r.don)) : '—') },
    { ten: 'Hàng sale', rong: 36, canh: 'center', f: (r) => (n0(r.dt_hs) ? tienK(r.dt_hs) : '—') },
    { ten: 'Tỷ trọng sale', rong: 30, canh: 'center', f: (r) => (n0(r.dt) ? ptSo(n0(r.dt_hs), n0(r.dt)) : '—') },
    { ten: 'Tồn', rong: 30, canh: 'center', f: (r) => so(r.ton) },
    { ten: 'Mẫu hết hàng', rong: 30, canh: 'center', f: (r) => (n0(r.dut) ? { text: so(r.dut), color: MAU.do, bold: true } : '—') },
  ];
  const tong = { laTong: true, ten: `Tổng ${A.coSale.length} cửa hàng`, n: T.n, dt: T.dt, tb: T.n ? T.dt / T.n : null, tb0: T.n ? T.dt0 / T.n : null,
    doi: tyLe(T.dt, T.dt0), don: T.don, dt_hs: T.dt_hs, ton: T.ton, dut: T.dut };
  return [
    muc('Chỉ số bán hàng từng cửa hàng', 'xếp theo doanh thu · tiền: nghìn đồng'),
    bangG(cot, A.ds, { coChu: 6.8, tong }),
    ghiChu('Hàng sale = doanh thu các mã sale của chiến dịch; Tỷ trọng sale = hàng sale ÷ doanh thu cửa hàng. Tồn = tồn hiện tại tại cửa hàng (mọi mã). Mẫu hết hàng = số mẫu bán trong 30 ngày gần nhất mà đã hết tồn.'),
  ];
}

// 3) Hiệu quả chiến dịch
function hieuQuaPdf(hq, H) {
  const { G } = H;
  const dau = muc('Hiệu quả chiến dịch', `tính đến ${ngayVN(hq.den)}`, { truocTrang: true });
  if (!H.ds.length) return [dau, ghiChu(`Các cửa hàng đang chọn chưa có ngày nào sau triển khai tính đến ${ngayVN(hq.den)}.`)];
  const kpi = luoiKpi([
    { ten: 'Tăng trưởng doanh thu', so: ptDoi(G.tang).text, mau: ptDoi(G.tang).color, phu: `${tienK(G.tbTruoc)} → ${tienK(G.tbSau)} / CH / ngày` },
    { ten: 'Cửa hàng không sale', so: ptDoi(G.xu).text, mau: ptDoi(G.xu).color, phu: `mức tăng / giảm của ${H.soDc} cửa hàng ngoài chiến dịch, cùng thời gian` },
    { ten: 'Hiệu quả riêng của chiến dịch', so: diem(G.rieng).text, mau: G.rieng >= 0 ? MAU.hong : MAU.do, phu: 'mức tăng của cửa hàng sale trừ mức tăng của cửa hàng không sale' },
    { ten: 'Doanh thu tăng thêm', so: tienKs(G.them), phu: `ước tính · ${G.N ? tienKs(G.them / G.N) : '—'} / CH / ngày · hàng sale chiếm ${G.ptSale !== null ? Math.round(G.ptSale * 100) : 0}%` },
  ], 4);
  const cotChiSo = [
    { ten: 'Chỉ số (TB / cửa hàng / ngày)', rong: '*', f: (r) => ({ text: r.ten, bold: true }) },
    { ten: 'Trước', rong: 60, canh: 'center', f: (r) => ({ text: r.kieu === 'tien' ? tienK(r.truoc) : fmtTb(r.truoc), color: MAU.ink2 }) },
    { ten: 'Sau', rong: 60, canh: 'center', f: (r) => ({ text: r.kieu === 'tien' ? tienK(r.sau) : fmtTb(r.sau), bold: true }) },
    { ten: 'Tăng / giảm', rong: 56, canh: 'center', f: (r) => ptDoi(r.tang) },
    { ten: 'Cửa hàng không sale', rong: 56, canh: 'center', f: (r) => (r.xu !== null ? ptDoi(r.xu) : '—') },
    { ten: 'Chênh lệch', rong: 66, canh: 'center', f: (r) => (r.xu !== null && r.tang !== null ? diem(r.tang - r.xu) : '—') },
  ];
  const cotNhom = (tenCot) => [
    { ten: tenCot, rong: '*', f: (r) => ({ text: r.k, bold: true }) },
    { ten: 'Số cửa hàng', rong: 34, canh: 'center', f: (r) => so(r.so) },
    { ten: 'TB trước', rong: 40, canh: 'center', f: (r) => ({ text: tienK(r.tbTruoc), color: MAU.ink2 }) },
    { ten: 'TB sau', rong: 40, canh: 'center', f: (r) => ({ text: tienK(r.tbSau), bold: true }) },
    { ten: 'Tăng / giảm', rong: 38, canh: 'center', f: (r) => ptDoi(r.tang) },
    { ten: 'Cửa hàng không sale', rong: 40, canh: 'center', f: (r) => ptDoi(r.xu) },
    { ten: 'Hiệu quả riêng', rong: 56, canh: 'center', f: (r) => diem(r.rieng) },
    { ten: 'Doanh thu tăng thêm', rong: 50, canh: 'center', f: (r) => tienKs(r.them) },
    { ten: 'Tỷ trọng sale', rong: 34, canh: 'center', f: (r) => (r.ptSale !== null ? Math.round(r.ptSale * 100) + '%' : '—') },
  ];
  const tatCa = { k: 'Tất cả', ...G };
  const cotCh = [
    { ten: 'Cửa hàng', rong: '*', f: (r) => ({ text: [{ text: r.ten, bold: true }, { text: '\n' + [r.kv, r.nhom ? tenNhomSale(r.nhom) : null].filter(Boolean).join(' · '), fontSize: 5.6, color: MAU.mo }] }) },
    { ten: 'Triển khai', rong: 32, canh: 'center', f: (r) => ngayNgan(r.bat_dau) },
    { ten: 'Số ngày', rong: 26, canh: 'center', f: (r) => (r.n_sau < 3 ? { text: String(r.n_sau), color: '#8A5300', bold: true } : String(r.n_sau)) },
    { ten: 'TB trước', rong: 38, canh: 'center', f: (r) => ({ text: tienK(r.tbTruoc), color: MAU.ink2 }) },
    { ten: 'TB sau', rong: 38, canh: 'center', f: (r) => ({ text: tienK(r.tbSau), bold: true }) },
    { ten: 'Tăng / giảm', rong: 38, canh: 'center', f: (r) => ptDoi(r.tang) },
    { ten: 'Hiệu quả riêng', rong: 56, canh: 'center', f: (r) => diem(r.rieng) },
    { ten: 'Hàng sale / ngày', rong: 40, canh: 'center', f: (r) => (r.saleNgay ? tienK(r.saleNgay) : '—') },
    { ten: 'Tỷ trọng sale', rong: 34, canh: 'center', f: (r) => (r.ptSale !== null ? Math.round(r.ptSale * 100) + '%' : '—') },
  ];
  return [
    dau,
    ghiChu(`So sánh trung bình mỗi ngày của ${H.ds.length} cửa hàng: ${H.nT} ngày trước ngày triển khai và từ ngày triển khai đến ${ngayNgan(hq.den)} (${H.nMin === H.nMax ? `${H.nMax} ngày` : `${H.nMin} – ${H.nMax} ngày tùy đợt`}). Cửa hàng không sale là ${H.soDc} cửa hàng ngoài chiến dịch, tính trên cùng mốc thời gian của từng đợt để so sánh.`, [0, 0, 0, 0]),
    { ...kpi, margin: [0, 8, 0, 0] },
    tieuPhu('Chỉ số trước và sau triển khai'),
    bangG(cotChiSo, H.chiSo, { coChu: 7.2 }),
    ghiChu('Hàng thường = các mã không nằm trong danh sách sale. Nếu doanh thu hàng thường giảm mạnh, hàng sale đang lấy bớt doanh thu của hàng thường. Chênh lệch = tăng / giảm trừ mức tăng của cửa hàng không sale.'),
    { stack: [tieuPhu('Hiệu quả theo nhóm sale'), bangG(cotNhom('Nhóm sale'), H.nhom.nhom, { coChu: 7, tong: tatCa })], unbreakable: true },
    { stack: [tieuPhu('Hiệu quả theo đợt triển khai'), bangG(cotNhom('Đợt triển khai'), H.nhom.dot, { coChu: 7, tong: tatCa })], unbreakable: true },
    { stack: [tieuPhu('Hiệu quả theo khu vực'), bangG(cotNhom('Khu vực'), H.nhom.kv, { coChu: 7, tong: tatCa })], unbreakable: true },
    muc('Hiệu quả từng cửa hàng', 'xếp theo hiệu quả riêng · doanh thu TB / ngày'),
    bangG(cotCh, [...H.ds].sort((a, b) => (b.rieng ?? -1e9) - (a.rieng ?? -1e9)), { coChu: 6.8 }),
    ghiChu(`Số ngày tô vàng: mới triển khai 1 – 2 ngày, số liệu chưa ổn định. Hiệu quả riêng = tăng trưởng của cửa hàng trừ mức tăng của cửa hàng không sale cùng đợt.${hq.chua?.length ? ` Chưa tính ${hq.chua.length} cửa hàng chưa triển khai hoặc triển khai sau ${ngayNgan(hq.den)}.` : ''}`),
  ];
}

// 4) Sản phẩm bán chạy
function sanPhamPdf(sp) {
  const nNgay = sp.so_ngay || 1;
  const tat = (sp.ds || []).map((r) => docSp(r, nNgay));
  const top = [...tat].sort((a, b) => b.sl - a.sl || b.dt - a.dt).slice(0, 60);
  const T = tat.reduce((s, x) => ({ sl: s.sl + x.sl, sl0: s.sl0 + x.sl0, dt: s.dt + x.dt, ton: s.ton + x.ton, kho: s.kho + x.kho }), { sl: 0, sl0: 0, dt: 0, ton: 0, kho: 0 });
  const cot = [
    { ten: 'Mẫu', rong: '*', f: (r) => (r.laTong ? { text: r.mm, bold: true }
      : { text: [{ text: r.mm, bold: true }, { text: '\n' + (NGANH[r.ng] || 'Khác') + (r.sale ? ' · ' : ''), fontSize: 5.6, color: MAU.mo }, r.sale ? { text: 'hàng sale', fontSize: 5.6, color: MAU.hong, bold: true } : ''] }) },
    { ten: 'Giá bán', rong: 50, canh: 'center', f: (r) => (r.laTong ? { text: '' } : r.sale ? { text: [{ text: giaTxt(r), color: MAU.hong, bold: true }, r.goc > r.g2 ? { text: ' ' + tienK(r.goc), decoration: 'lineThrough', color: MAU.mo, fontSize: 5.6 } : ''] } : giaTxt(r)) },
    { ten: 'Số lượng bán', rong: 34, canh: 'center', f: (r) => ({ text: so(r.sl), bold: true }) },
    { ten: 'TB / ngày', rong: 30, canh: 'center', f: (r) => fmtTb(r.sl / nNgay) },
    { ten: 'So kỳ trước', rong: 40, canh: 'center', f: (r) => ptDoi(tyLe(r.sl, r.sl0)) },
    { ten: 'Doanh thu', rong: 36, canh: 'center', f: (r) => (r.dt ? tienK(r.dt) : '—') },
    { ten: 'Số cửa hàng bán', rong: 32, canh: 'center', f: (r) => (r.laTong ? { text: '' } : so(r.soCh)) },
    { ten: 'Tồn tại cửa hàng', rong: 34, canh: 'center', f: (r) => so(r.ton) },
    { ten: 'Đủ bán', rong: 34, canh: 'center', f: (r) => (r.laTong ? chuDu(r.sl ? r.ton / (r.sl / nNgay) : null) : r.sl ? (r.du !== null && r.du <= 7 ? { text: chuDu(r.du), color: MAU.do, bold: true } : chuDu(r.du)) : { text: 'chưa bán', color: MAU.mo }) },
    { ten: 'Kho tổng', rong: 32, canh: 'center', f: (r) => so(r.kho) },
  ];
  return [
    muc('Sản phẩm bán chạy', `${Math.min(60, tat.length)} mẫu bán nhiều nhất / ${tat.length} mẫu · ${ngayNgan(sp.tu)} – ${ngayNgan(sp.den)} · ${nNgay} ngày`, { truocTrang: true }),
    bangG(cot, top, { coChu: 6.8, tong: { laTong: true, mm: `Tổng ${tat.length} mẫu`, ...T } }),
    ghiChu('Số bán theo mẫu (gộp mọi size), chỉ tính từ ngày triển khai của từng cửa hàng; so kỳ trước = cùng số ngày liền trước. Túi giấy và hàng tặng không tính. Đủ bán = tồn tại các cửa hàng ÷ số bán TB / ngày. Dòng Tổng tính trên mọi mẫu.'),
  ];
}

// 5) CUỐI: doanh thu từng cửa hàng theo ngày (tiền: nghìn đồng)
function theoNgayPdf(dt, A, kyChu) {
  const nKy = A.ngay.length;
  if (nKy <= 1) return [];
  const tuan = nKy > 31;
  const ngang = !tuan && nKy > 16;
  const cot = cotKy(A.ngay, tuan ? 'tuan' : 'ngay');
  const ds = A.ds;
  const gt = (x, c, chiTinh) => c.ds.reduce((s, ng) => s + (!chiTinh || ng >= x.t1 ? A.theo[x.ma]?.[ng] || 0 : 0), 0);
  const truocCa = (x, c) => c.den < x.t1;            // cả cột nằm trước ngày triển khai
  const rong = ngang ? 770 : RONG;
  const coDinh = [30, 28, 28, 36];                    // Tổng · TB / ngày · TB kỳ trước · Tăng / giảm
  const dem = 1.5;
  const conLai = rong - coDinh.reduce((a, b) => a + b, 0) - (cot.length + 5) * dem * 2 - 2;
  const wSo = Math.max(12, Math.min(30, Math.floor((conLai - (ngang ? 96 : 84)) / cot.length)));   // cột ngày tối đa 30pt, phần dư dành cho tên cửa hàng
  const wTen = Math.floor(conLai - wSo * cot.length);
  const coChu = cot.length > 20 ? 5.4 : cot.length > 12 ? 5.9 : 6.6;
  const dau = [{ text: 'Cửa hàng', style: 'bangDau' },
    ...cot.map((c) => ({ text: [{ text: c.t1 + '\n', fontSize: coChu - 0.8, color: MAU.mo }, { text: cot.length > 20 && !tuan ? c.tu.slice(8, 10) : c.t2 }], style: 'bangDau', alignment: 'center', fillColor: c.cuoiTuan ? '#ECEAE3' : null })),
    { text: 'Tổng', style: 'bangDau', alignment: 'center' }, { text: 'TB / ngày', style: 'bangDau', alignment: 'center' },
    { text: A.kyTen, style: 'bangDau', alignment: 'center' }, { text: 'Tăng / giảm', style: 'bangDau', alignment: 'center' }];
  const dong = ds.map((x) => [
    { text: [{ text: x.ten, bold: true }, x.n < nKy ? { text: '\n' + (x.bat_dau ? `từ ${ngayNgan(x.bat_dau)} · ${x.n} ngày` : 'chưa triển khai'), fontSize: coChu - 1.2, color: MAU.mo } : ''] },
    ...cot.map((c) => {
      const tr = truocCa(x, c);
      const v = tr ? gt(x, c, false) : gt(x, c, true);
      return { text: v ? trieu(v) : '—', alignment: 'center', color: tr ? MAU.mo : v ? MAU.ink : MAU.vien, fillColor: tr ? '#F1F3F6' : null };
    }),
    { text: x.n > 0 ? trieu(x.dt) : '—', alignment: 'center', bold: true },
    { text: x.tb !== null ? trieu(x.tb) : '—', alignment: 'center', bold: true, color: MAU.hong },
    { text: x.tb0 !== null ? trieu(x.tb0) : '—', alignment: 'center', color: MAU.ink2 },
    { ...ptDoi(x.doi), alignment: 'center' },
  ]);
  const { T } = A;
  const tong = [{ text: `Tổng ${A.coSale.length} cửa hàng`, bold: true },
    ...cot.map((c) => ({ text: trieu(A.coSale.reduce((s, x) => s + gt(x, c, true), 0)), alignment: 'center', bold: true })),
    { text: trieu(T.dt), alignment: 'center', bold: true }, { text: T.n ? trieu(T.dt / T.n) : '—', alignment: 'center', bold: true },
    { text: T.n ? trieu(T.dt0 / T.n) : '—', alignment: 'center' }, { ...ptDoi(tyLe(T.dt, T.dt0)), alignment: 'center', color: '#FFFFFF' }];
  const body = [dau, tong.map((c) => ({ ...c, color: '#FFFFFF' })), ...dong];
  const tieu = muc('Doanh thu từng cửa hàng theo ' + (tuan ? 'tuần' : 'ngày'), `${kyChu} · tiền: nghìn đồng`, { truocTrang: true, rong });
  return [
    ngang ? { ...tieu, pageOrientation: 'landscape' } : tieu,
    { fontSize: coChu, color: MAU.ink,
      table: { headerRows: 2, widths: [wTen, ...cot.map(() => wSo), ...coDinh], body, dontBreakRows: true },
      layout: {
        hLineWidth: (i) => (i === 1 || i === 2 ? 0.8 : i === 0 || i === body.length ? 0 : 0.4), vLineWidth: (i) => (i === 0 || i === cot.length + 5 ? 0 : 0.35),
        hLineColor: (i) => (i === 1 || i === 2 ? MAU.ink : MAU.vien), vLineColor: () => KE,
        fillColor: (i) => (i === 0 ? MAU.nen : i === 1 ? NEN_TONG : null),
        paddingLeft: () => dem, paddingRight: () => dem, paddingTop: () => 2.4, paddingBottom: () => 2.4,
      } },
    ghiChu(`Tiền tính bằng nghìn đồng (7.700 = 7.700.000 đồng). Ô nền xám, số nhạt = ngày trước khi cửa hàng triển khai sale: chỉ để tham khảo, không cộng vào Tổng và trung bình. TB / ngày = Tổng ÷ số ngày bán sale của từng cửa hàng; ${A.kyGiai}.${tuan ? ' Kỳ dài hơn 31 ngày nên gộp theo tuần (thứ Hai – Chủ nhật).' : ''}`),
  ];
}

/* ===================================== EXCEL ===================================== */
export async function taoExcel(ctx, meta, bao) {
  const D = await layDuLieu(ctx, bao);
  bao('Đang dựng dữ liệu…', 0.4);
  const A = tinhDt(D.dt);
  const H = tinhHq(D.hq);
  const nKy = A.ngay.length;
  const ghi = `${meta.ky || ''} · ${meta.pham || ''}`;
  const { T } = A;
  const cotCh = [
    { ten: 'Mã CH', k: 'ma', w: 10 }, { ten: 'Cửa hàng', k: 'ten', w: 26 }, { ten: 'Khu vực', k: 'kv', w: 16 },
    { ten: 'Nhóm sale', f: (r) => (r.laTong ? null : tenNhomSale(r.nhom)), w: 14 }, { ten: 'Ngày triển khai', f: (r) => (r.laTong ? null : r.bat_dau ? ngayVN(r.bat_dau) : 'Chưa triển khai'), w: 14 },
    { ten: 'Số ngày sale', k: 'n', kieu: 'so', w: 10 },
  ];
  const tongCh = { laTong: true, ma: '', ten: `TỔNG ${A.coSale.length} cửa hàng`, n: T.n, dt: T.dt, dt0: T.dt0, tb: T.n ? T.dt / T.n : null, tb0: T.n ? T.dt0 / T.n : null,
    doi: tyLe(T.dt, T.dt0), sl: T.sl, don: T.don, dt_hs: T.dt_hs, sl_hs: T.sl_hs, ton: T.ton, ton_sale: T.ton_sale, dut: T.dut, sap: T.sap, khong: T.khong, sl_bh: T.sl_bh, sl_nv: T.sl_nv, sl_bh_hs: T.sl_bh_hs, sl_nv_hs: T.sl_nv_hs };
  const tongNgay = Object.fromEntries(A.ngay.map((s) => [s, A.coSale.reduce((t, x) => t + (s >= x.t1 ? A.theo[x.ma]?.[s] || 0 : 0), 0)]));
  const hqTatCa = { laTong: true, ma: '', ten: 'TẤT CẢ', ...H.G, tbTruoc: H.G.tbTruoc, tbSau: H.G.tbSau, n_sau: H.G.N };
  const nhomDong = [['Nhóm sale', H.nhom.nhom], ['Đợt triển khai', H.nhom.dot], ['Khu vực', H.nhom.kv]].flatMap(([theo, a]) => [...a.map((r) => ({ theo, ...r })), { theo, k: 'Tất cả', ...H.G }]);
  const nNgaySp = D.sp.so_ngay || 1;
  const kvDong = gopKv(A.ds);   // NEW - 3.237.0
  const sp = (D.sp.ds || []).map((r) => docSp(r, nNgaySp)).sort((a, b) => b.sl - a.sl || b.dt - a.dt);
  const blob = await excelBlob([
    { ten: 'Doanh thu theo ngày', tieuDe: 'Sale cửa hàng — doanh thu từng cửa hàng theo từng ngày (đồng)',
      ghiChu: ghi + ' · ô trống = ngày trước khi cửa hàng triển khai (không tính)', dong: A.ds, cot: [
        ...cotCh,
        ...A.ngay.map((s) => ({ ten: ngayNgan(s), f: (r) => (r.laTong ? tongNgay[s] : s < r.t1 ? null : A.theo[r.ma]?.[s] || 0), kieu: 'tien', w: 11 })),
        { ten: 'Tổng', f: (r) => (r.laTong || r.n > 0 ? r.dt : null), kieu: 'tien', w: 13 }, { ten: 'TB / ngày', k: 'tb', kieu: 'tien', w: 12 },
        { ten: A.kyTen, k: 'tb0', kieu: 'tien', w: 12 }, { ten: 'Tăng / giảm', k: 'doi', kieu: 'pt', w: 11 },
        // NEW - 3.212.4: tách hàng sale / hàng chính
        { ten: 'Tổng hàng sale', f: (r) => (r.laTong || r.n > 0 ? n0(r.dt_hs) : null), kieu: 'tien', w: 13 },
        { ten: 'Tổng hàng chính', f: (r) => (r.laTong || r.n > 0 ? n0(r.dt) - n0(r.dt_hs) : null), kieu: 'tien', w: 13 },
        { ten: 'TB / ngày hàng sale', f: (r) => (r.n > 0 ? n0(r.dt_hs) / r.n : null), kieu: 'tien', w: 14 },
        { ten: 'TB / ngày hàng chính', f: (r) => (r.n > 0 ? (n0(r.dt) - n0(r.dt_hs)) / r.n : null), kieu: 'tien', w: 14 }],
      tong: tongCh },
    // NEW - 3.237.0: tổng quan theo khu vực (cửa hàng + điểm bán tính chung)
    ...(kvDong.length > 1 ? [{ ten: 'Theo khu vực', tieuDe: 'Sale cửa hàng — tổng quan theo khu vực (cửa hàng và điểm bán tính chung)', ghiChu: ghi, dong: kvDong, cot: [
      { ten: 'Khu vực', f: (r) => (r.laTong ? `TỔNG ${kvDong.length} khu vực` : tenKv(r.kv)), w: 20 }, { ten: 'Số cửa hàng', k: 'so', kieu: 'so', w: 11 },
      { ten: 'Số ngày sale', k: 'n', kieu: 'so', w: 11 }, { ten: 'Doanh thu', k: 'dt', kieu: 'tien', w: 14 },
      { ten: 'TB / cửa hàng / ngày', f: (r) => (r.n ? r.dt / r.n : null), kieu: 'tien', w: 16 }, { ten: A.kyTen + ' / cửa hàng', f: (r) => (r.n ? r.dt0 / r.n : null), kieu: 'tien', w: 16 },
      { ten: 'Tăng / giảm', f: (r) => tyLe(r.dt, r.dt0), kieu: 'pt', w: 11 }, { ten: 'Doanh thu hàng sale', k: 'dt_hs', kieu: 'tien', w: 15 },
      { ten: 'Tỷ trọng sale', f: (r) => (r.dt ? r.dt_hs / r.dt : null), kieu: 'pt', w: 11 },
      ...[['Bảo hiểm', 'sl_bh', 'sl_bh_hs'], ['Nón vải', 'sl_nv', 'sl_nv_hs']].flatMap(([ten, kt, ks]) => [
        ['chính', (r) => n0(r[kt]) - n0(r[ks])], ['sale', (r) => n0(r[ks])], ['tổng', (r) => n0(r[kt])],
      ].flatMap(([loai, g]) => [
        { ten: `${ten} ${loai}`, f: g, kieu: 'so', w: 12 },
        { ten: `${ten} ${loai} TB / CH / ngày`, f: (r) => (r.n ? g(r) / r.n : null), kieu: 'thap', w: 18 },
      ]))],
      tong: { laTong: true, ...kvDong.reduce((s, x) => { Object.keys(s).forEach((k) => { s[k] += n0(x[k]); }); return s; },
        { so: 0, n: 0, dt: 0, dt0: 0, dt_hs: 0, sl_bh: 0, sl_bh_hs: 0, sl_nv: 0, sl_nv_hs: 0 }) } }] : []),
    { ten: 'Chỉ số cửa hàng', tieuDe: 'Sale cửa hàng — chỉ số bán hàng từng cửa hàng', ghiChu: ghi, dong: A.ds, cot: [
      ...cotCh,
      { ten: 'Doanh thu', f: (r) => (r.laTong || r.n > 0 ? r.dt : null), kieu: 'tien', w: 13 }, { ten: 'TB / ngày', k: 'tb', kieu: 'tien' }, { ten: A.kyTen, k: 'tb0', kieu: 'tien' },
      { ten: 'Tăng / giảm', k: 'doi', kieu: 'pt', w: 11 }, { ten: 'Số đơn', k: 'don', kieu: 'so', w: 9 }, { ten: 'Sản phẩm bán', k: 'sl', kieu: 'so', w: 11 },
      // NEW - 3.216.0: số lượng bảo hiểm / nón vải + trung bình / ngày
      // NEW - 3.227.0: tách sẵn Bảo hiểm / Nón vải × Chính / Sale / Tổng, mỗi số kèm TB / ngày (SQL 372)
      ...[['Bảo hiểm', 'sl_bh', 'sl_bh_hs'], ['Nón vải', 'sl_nv', 'sl_nv_hs']].flatMap(([ten, kt, ks]) => [
        ['chính', (r) => n0(r[kt]) - n0(r[ks])], ['sale', (r) => n0(r[ks])], ['tổng', (r) => n0(r[kt])],
      ].flatMap(([loai, g]) => [
        { ten: `${ten} ${loai}`, f: (r) => (r.laTong || r.n > 0 ? g(r) : null), kieu: 'so', w: 12 },
        { ten: `${ten} ${loai} TB / ngày`, f: (r) => (r.n > 0 ? g(r) / r.n : null), kieu: 'thap', w: 15 },
      ])),
      { ten: 'Giá TB / sản phẩm', f: (r) => (n0(r.sl) ? n0(r.dt) / n0(r.sl) : null), kieu: 'tien', w: 14 }, { ten: 'Giá trị TB / đơn', f: (r) => (n0(r.don) ? n0(r.dt) / n0(r.don) : null), kieu: 'tien', w: 13 },
      { ten: 'Hàng sale (doanh thu)', k: 'dt_hs', kieu: 'tien', w: 15 }, { ten: 'Hàng sale (sản phẩm)', k: 'sl_hs', kieu: 'so', w: 15 },
      { ten: 'Tỷ trọng sale', f: (r) => (n0(r.dt) ? n0(r.dt_hs) / n0(r.dt) : null), kieu: 'pt', w: 11 },
      { ten: 'Tồn tại cửa hàng', k: 'ton', kieu: 'so', w: 13 }, { ten: 'Tồn hàng sale', k: 'ton_sale', kieu: 'so', w: 12 },
      { ten: 'Mẫu hết hàng', k: 'dut', kieu: 'so', w: 11 }, { ten: 'Mẫu không bán 30 ngày', k: 'khong', kieu: 'so', w: 17 }],
      tong: tongCh },
    { ten: 'Hiệu quả từng cửa hàng', tieuDe: `Hiệu quả chiến dịch — từng cửa hàng (trước = ${H.nT} ngày trước triển khai · sau = từ triển khai đến ${ngayVN(D.hq.den)})`, ghiChu: ghi,
      dong: [...H.ds].sort((a, b) => (b.rieng ?? -1e9) - (a.rieng ?? -1e9)), cot: [
        { ten: 'Mã CH', k: 'ma', w: 10 }, { ten: 'Cửa hàng', k: 'ten', w: 26 }, { ten: 'Khu vực', k: 'kv', w: 16 },
        { ten: 'Nhóm sale', f: (r) => (r.laTong ? null : tenNhomSale(r.nhom)), w: 14 }, { ten: 'Ngày triển khai', f: (r) => (r.laTong ? null : ngayVN(r.bat_dau)), w: 14 },
        { ten: 'Số ngày sau', k: 'n_sau', kieu: 'so', w: 11 }, { ten: 'Doanh thu TB / ngày trước', k: 'tbTruoc', kieu: 'tien', w: 18 }, { ten: 'Doanh thu TB / ngày sau', k: 'tbSau', kieu: 'tien', w: 18 },
        { ten: 'Tăng / giảm', k: 'tang', kieu: 'pt', w: 11 }, { ten: 'Cửa hàng không sale', f: (r) => (r.laTong ? r.xu : H.gdc[r.bat_dau]?.[0] ?? null), kieu: 'pt', w: 13 },
        { ten: 'Hiệu quả riêng (điểm %)', f: (r) => (r.rieng === null || r.rieng === undefined ? null : r.rieng * 100), kieu: 'thap', w: 18 },
        { ten: 'Doanh thu tăng thêm', k: 'them', kieu: 'tien', w: 16 }, { ten: 'Hàng sale TB / ngày', k: 'saleNgay', kieu: 'tien', w: 15 },
        { ten: 'Tỷ trọng sale', k: 'ptSale', kieu: 'pt', w: 11 }, { ten: 'Số lượng TB / ngày trước', k: 'slTruoc', kieu: 'thap', w: 18 }, { ten: 'Số lượng TB / ngày sau', k: 'slSau', kieu: 'thap', w: 18 }],
      tong: hqTatCa },
    { ten: 'Hiệu quả theo nhóm', tieuDe: 'Hiệu quả chiến dịch — theo nhóm sale, đợt triển khai, khu vực (TB / cửa hàng / ngày)', ghiChu: ghi, dong: nhomDong, cot: [
      { ten: 'Chia theo', k: 'theo', w: 15 }, { ten: 'Nhóm', k: 'k', w: 20 }, { ten: 'Số cửa hàng', k: 'so', kieu: 'so', w: 11 },
      { ten: 'TB trước', k: 'tbTruoc', kieu: 'tien', w: 13 }, { ten: 'TB sau', k: 'tbSau', kieu: 'tien', w: 13 }, { ten: 'Tăng / giảm', k: 'tang', kieu: 'pt', w: 11 },
      { ten: 'Cửa hàng không sale', k: 'xu', kieu: 'pt', w: 13 }, { ten: 'Hiệu quả riêng (điểm %)', f: (r) => (r.rieng === null ? null : r.rieng * 100), kieu: 'thap', w: 18 },
      { ten: 'Doanh thu tăng thêm', k: 'them', kieu: 'tien', w: 16 }, { ten: 'Tỷ trọng sale', k: 'ptSale', kieu: 'pt', w: 11 }] },
    { ten: 'Chỉ số trước - sau', tieuDe: 'Hiệu quả chiến dịch — chỉ số trước và sau triển khai (TB / cửa hàng / ngày)', ghiChu: ghi, dong: H.chiSo, cot: [
      { ten: 'Chỉ số', k: 'ten', w: 26 }, { ten: 'Trước', k: 'truoc', kieu: 'thap', w: 14 }, { ten: 'Sau', k: 'sau', kieu: 'thap', w: 14 },
      { ten: 'Tăng / giảm', k: 'tang', kieu: 'pt', w: 12 }, { ten: 'Cửa hàng không sale', k: 'xu', kieu: 'pt', w: 14 },
      { ten: 'Chênh lệch (điểm %)', f: (r) => (r.xu !== null && r.tang !== null ? (r.tang - r.xu) * 100 : null), kieu: 'thap', w: 17 }] },
    { ten: 'Sản phẩm', tieuDe: `Sale cửa hàng — sản phẩm theo mẫu (${ngayVN(D.sp.tu)} – ${ngayVN(D.sp.den)} · ${nNgaySp} ngày)`, ghiChu: ghi, dong: sp, cot: [
      { ten: 'Mẫu', k: 'mm', w: 18 }, { ten: 'Ngành', f: (r) => NGANH[r.ng] || 'Khác', w: 13 }, { ten: 'Loại hàng', f: (r) => (r.sale ? 'Hàng sale' : 'Hàng thường'), w: 12 },
      { ten: 'Giá sale thấp nhất', f: (r) => (r.sale ? r.g1 : null), kieu: 'tien', w: 15 }, { ten: 'Giá sale cao nhất', f: (r) => (r.sale ? r.g2 : null), kieu: 'tien', w: 15 },
      { ten: 'Giá gốc', k: 'goc', kieu: 'tien', w: 11 }, { ten: 'Số lượng bán', k: 'sl', kieu: 'so', w: 12 }, { ten: 'TB / ngày', k: 'tb', kieu: 'thap', w: 10 },
      { ten: 'Kỳ trước', k: 'sl0', kieu: 'so', w: 10 }, { ten: 'Tăng / giảm', k: 'doi', kieu: 'pt', w: 11 }, { ten: 'Doanh thu', k: 'dt', kieu: 'tien', w: 13 },
      { ten: 'Số cửa hàng bán', k: 'soCh', kieu: 'so', w: 13 }, { ten: 'Số mã có bán', k: 'soMa', kieu: 'so', w: 11 }, { ten: 'Tồn tại cửa hàng', k: 'ton', kieu: 'so', w: 14 },
      { ten: 'Số cửa hàng có tồn', k: 'soChTon', kieu: 'so', w: 15 }, { ten: 'Đủ bán (ngày)', f: (r) => (r.du === null ? null : Math.round(r.du)), kieu: 'so', w: 12 },
      { ten: 'Kho tổng', k: 'kho', kieu: 'so', w: 10 }, { ten: 'Cửa hàng bán nhiều nhất', k: 'topTen', w: 26 }, { ten: 'Số lượng tại đó', k: 'topSl', kieu: 'so', w: 13 }] },
  ]);
  return { blob, ten: tenFile(D.dt.tu, D.dt.den, 'xlsx') };
}
