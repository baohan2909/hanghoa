// NEW - 3.243.0: BÁO CÁO AI — phần lõi 3/4: mỗi mã biểu đồ là một hàm thuần (dữ liệu gói → chuỗi SVG).
// ve(loai, goi, { rong, co, ts, cao }) → chuỗi '<svg …>' hoặc null khi thiếu dữ liệu (nơi gọi bỏ khối, không vẽ khung trống).
//   rong = bề rộng thật (pt trên giấy, px trên màn), co = cỡ chữ nền (giấy 8,5 · màn 12). Chữ không bao giờ bị phóng to thu nhỏ.
// Phân biệt được khi in trắng đen: cặp màu luôn khác độ sáng, có nhãn chữ trực tiếp, xếp loại có ký hiệu hình.
import { goiDh, n0, coSo, so, soCd, trieu, ddmm, chuPt, ptLech, tenGon, timCh, thuCua, tenMoc, TEN_XEP } from './du_lieu.js';
import { M, T, Tm, L, O, cotDung, thanh, duong, vung, cham, dauXep, nhom, svg, buocDep, chuGiai, lucNgang, rongChu, vua, ngat, esc } from './ve_goc.js';

const nghin = (v) => so(v / 1e3, 0);
const trongKy = (dh, ngay) => ngay >= (dh.tu || dh.den) && ngay <= dh.den;
const coDoi = (ds) => ds.some((x) => n0(x.dt_doi) > 0);
// TikTok của tài khoản cửa hàng: kênh riêng, luôn là đường thứ ba, không cộng vào cột hay tổng
const CAM = '#C8642B', DUT_TT = '1.8 2.6', coOnl = (ds) => ds.filter((x) => n0(x.dt_onl) > 0).length * 2 >= Math.max(2, ds.length);
// vùng bắt chuột / chạm mang chú thích (chỉ khi vẽ cho màn hình: man = true) — dòng đầu là tiêu đề, các dòng cách nhau bằng |
const bat = (man, x, y, w, h, tt) => (man ? `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${Math.max(0, w).toFixed(1)}" height="${Math.max(0, h).toFixed(1)}" fill="transparent" data-tt="${esc(tt)}"/>` : '');
const ngayTt = (iso) => `${thuCua(iso)}, ${ddmm(iso)}`;
const hoaDau = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const thuongDau = (s) => s.charAt(0).toLowerCase() + s.slice(1);

/* ===================== 1. Doanh thu theo ngày ===================== */
const NGAY_CS = { dt: ['Doanh thu cửa hàng', 1e6, 'triệu đồng'], dt_diem: ['Tổng cửa hàng và đội sale', 1e6, 'triệu đồng'], dt_onl: ['TikTok cửa hàng', 1e6, 'triệu đồng'], don: ['Số đơn', 1, 'đơn'], don_diem: ['Số đơn', 1, 'đơn'], sl: ['Số sản phẩm', 1, 'sản phẩm'], gio: ['Giờ công', 1, 'giờ'], nv: ['Nhân sự có mặt', 1, 'lượt'], dt_gio: ['Doanh thu mỗi giờ công', 1e3, 'nghìn đồng'], gtd: ['Giá trị mỗi đơn', 1e3, 'nghìn đồng'] };
const layNgay = (x, k) => (k === 'gtd' ? (n0(x.don) > 0 ? n0(x.dt) / n0(x.don) : null) : k === 'dt_diem' ? (coSo(x.dt_diem) ? Number(x.dt_diem) : n0(x.dt) + n0(x.dt_doi)) : coSo(x[k]) ? Number(x[k]) : null);
function catNgay(dh, n) { return (dh.ngay || []).filter((x) => x?.ngay && x.ngay <= dh.den).slice(-(Number(n) || 35)); }

function dtNgay(goi, { rong: W, co: c, ts, cao, man }) {
  const dh = goiDh(goi), ds = catNgay(dh, ts.n), n = ds.length;
  const cs = NGAY_CS[ts.chi_so] ? ts.chi_so : 'dt';
  const [ten, chia, dv] = NGAY_CS[cs];
  // cách xếp chồng: cửa hàng + đội sale (mặc định khi có đội) · hàng chính + hàng sale (ts.tach = 'sale') · một màu
  const tach = cs !== 'dt' ? null : ts.tach === 'sale' ? 'sale' : ts.tach === 'khong' ? null : coDoi(ds) ? 'doi' : ds.some((x) => n0(x.sale) > 0) ? 'sale' : null;
  const lop = tach === 'doi' ? [['Cửa hàng', (x) => n0(x.dt), M.teal, M.tealNhat], ['Đội sale tại cửa hàng', (x) => n0(x.dt_doi), M.vang, M.vangNhat]]
    : tach === 'sale' ? [['Hàng chính', (x) => n0(x.chinh ?? x.dt), M.teal, M.tealNhat], ['Hàng sale', (x) => n0(x.sale), M.vang, M.vangNhat]] : [[ten, (x) => n0(layNgay(x, cs)), M.teal, M.tealNhat]];
  const onl = ts.onl !== false && (tach === 'doi' || cs === 'dt_diem' || ts.onl === true) && coOnl(ds) ? ds.map((x) => n0(x.dt_onl)) : null;
  const tong = ds.map((x) => lop.reduce((s, l) => s + Math.max(0, l[1](x)), 0));
  const m = dh.moc?.[ts.moc || 'cung_thu'];
  const mk = tach === 'doi' ? 'dt_diem' : cs;
  const mocV = m && (coSo(m[mk]) ? Number(m[mk]) : mk === 'dt_diem' && coSo(m.dt_doi) ? n0(m.dt) + n0(m.dt_doi) : null);
  const cg = chuGiai([...(lop.length > 1 ? lop.map((l) => ({ ten: l[0], mau: l[2] })) : []), onl && { ten: 'TikTok cửa hàng', mau: CAM, kieu: 'duong', dut: DUT_TT }, mocV && { ten: `${tenMoc(dh, ts.moc || 'cung_thu')}: ${so(mocV / chia)}`, mau: M.chu, kieu: 'duong', dut: '3.5 2' }], 0, c, W, c);
  const H = cao || Math.max(150, Math.min(230, W * 0.36)) + Math.max(0, cg.cao - c * 1.6);   // chú giải hai hàng thì hình cao thêm
  const tren = cg.cao + c * 2.9, duoi = H - c * 1.9, trai = c * 3, phai = W;
  const max = Math.max(...tong, mocV || 0, ...(onl || [])), b = buocDep(max, H > 190 ? 5 : 3), tran = Math.ceil((max * 1.02) / b) * b;
  const Y = (v) => duoi - (v / tran) * (duoi - tren), o = (phai - trai) / n, w = Math.min(24, Math.max(2.5, o * 0.7));
  let s = cg.s + lucNgang({ trai, phai, Y, tran, b, c: c * 0.92, f: (v) => so(v / chia), dv });
  // mốc bắt đầu chiến dịch sale
  const iS = dh.boi_canh?.sale?.tu ? ds.findIndex((x) => x.ngay === dh.boi_canh.sale.tu) : -1;
  if (iS > 0) { const x = trai + o * iS; const vua1 = (z) => x + 4 + rongChu(z, c * 0.92) < W, d0 = ddmm(ds[iS].ngay), t = [`${d0}: bắt đầu chiến dịch sale`, `${d0}: chiến dịch sale`, `${d0}: bán sale`].find(vua1) || `${d0}: bắt đầu chiến dịch sale`, phaiO = vua1(t); s += L(x, tren - c * 1.6, x, duoi, M.chu3, 0.9, '2.5 2.5') + T(phaiO ? x + 4 : x - 4, tren - c * 0.75, t, { c: c * 0.92, f: M.chu2, a: phaiO ? 'start' : 'end' }); }
  let nhan = '';
  const iMax = tong.indexOf(Math.max(...tong));
  ds.forEach((x, i) => {
    const nay = trongKy(dh, x.ngay), X = trai + o * i + (o - w) / 2; let y = duoi;
    lop.forEach((l, k) => { const h = (Math.max(0, l[1](x)) / tran) * (duoi - tren); if (h <= 0) return; y -= h; const ho = k > 0 ? 0.9 : 0; s += (k === lop.length - 1 ? cotDung(X, y, w, h - ho, nay ? l[2] : l[3], 1.8) : O(X, y, w, h, nay ? l[2] : l[3])); });
    const cuoi = i === n - 1; nhan += bat(man, trai + o * i, tren, o, duoi - tren, [ngayTt(x.ngay), ...lop.map((l) => `${l[0]}: ${so(l[1](x) / chia, chia > 1e3 ? 1 : 0)}`), lop.length > 1 ? `Cộng: ${so(tong[i] / chia, 1)} ${dv}` : dv, onl && `TikTok cửa hàng: ${so(onl[i] / chia, 1)}`, x.sk || ''].filter(Boolean).join('|'));
    if ((n - 1 - i) % 7 === 0) nhan += Tm(X + w / 2, duoi + c * 1.35, ddmm(x.ngay), W, { c: c * 0.92, f: cuoi ? M.hong : M.chu3, b: cuoi });
    if (cuoi || (i === iMax && n - 1 - i > 3)) nhan += T(Math.min(phai - rongChu(so(tong[i] / chia), c * 1.05, true) / 2, X + w / 2), y - c * 0.45, so(tong[i] / chia), { c: c * (cuoi ? 1.1 : 0.95), b: cuoi, f: cuoi ? M.hong : M.chu2, a: 'middle' });
  });
  if (mocV) s += L(trai, Y(mocV), phai, Y(mocV), M.chu, 1.1, '5 3');
  if (onl) { const pt = onl.map((v, i) => [trai + o * i + o / 2, Y(v)]); s += duong(pt, '#FFFFFF', 4) + duong(pt, CAM, 2, DUT_TT) + cham(pt[n - 1][0], pt[n - 1][1], 2.8, CAM); }
  return svg(W, H, s + nhan, `${ten} theo ngày, ${n} ngày gần nhất`);
}

/* ===================== cửa hàng, đội sale và TikTok cửa hàng: hai hoặc ba đường ===================== */
function quayDoi(goi, { rong: W, co: c, ts, cao, man }) {
  const dh = goiDh(goi), ds = catNgay(dh, ts.n), n = ds.length;
  const tb = ts.tb7 === false ? null : 7;
  // đường mảnh = từng ngày, đường đậm = trung bình trượt 7 ngày (khử nhịp cuối tuần)
  const chuoi = [['Cửa hàng', ds.map((x) => n0(x.dt)), M.teal, undefined, M.tealNhat], ['Đội sale tại cửa hàng', ds.map((x) => n0(x.dt_doi)), M.vangDam, '9 5', '#D3C196']];
  if (ts.onl !== false && coOnl(ds)) chuoi.push(['TikTok cửa hàng', ds.map((x) => n0(x.dt_onl)), CAM, DUT_TT, '#EBC3A8']);
  const tr = (a) => a.map((_, i) => (i < tb - 1 ? null : a.slice(i - tb + 1, i + 1).reduce((s, v) => s + v, 0) / tb));
  const cN = c * 1.02, wP = Math.max(...chuoi.map((k) => rongChu(k[0], cN, true))), phaiCh = W > 380 ? wP + 12 : 0;
  const cg = phaiCh ? { s: T(0, c, 'Đường đậm: trung bình 7 ngày. Đường nhạt: từng ngày. Đơn vị: triệu đồng', { c: c * 0.95, f: M.chu3 }), cao: c * 1.4 } : chuGiai(chuoi.map((k) => ({ ten: k[0], mau: k[2], kieu: 'duong', dut: k[3] === '9 5' ? '4 2' : k[3] })), 0, c, W, c);
  const H = cao || Math.max(150, Math.min(220, W * 0.38)) + Math.max(0, cg.cao - c * 1.6);
  const tren = cg.cao + c * 1.9, duoi = H - c * 1.9, trai = c * 3, phai = W - phaiCh - c;
  const max = Math.max(...chuoi.flatMap((k) => k[1])), b = buocDep(max, 5), tran = Math.ceil(max / b) * b;
  const X = (i) => trai + (i * (phai - trai)) / Math.max(1, n - 1), Y = (v) => duoi - (v / tran) * (duoi - tren);
  let s = cg.s + lucNgang({ trai, phai, Y, tran, b, c: c * 0.92, f: (v) => so(v / 1e6) });
  const iS = dh.boi_canh?.sale?.tu ? ds.findIndex((x) => x.ngay === dh.boi_canh.sale.tu) : -1;
  if (iS > 0) s += L(X(iS), tren - c * 1.3, X(iS), duoi, M.chu3, 0.9, '2.5 2.5') + T(X(iS) - 4, tren - c * 0.6, `${ddmm(ds[iS].ngay)}: bắt đầu chiến dịch sale`, { c: c * 0.92, f: M.chu2, a: 'end' });
  const cuoi = [];
  chuoi.forEach(([, a, , , nhat]) => { s += duong(a.map((v, i) => [X(i), Y(v)]), nhat, 0.9); });   // từng ngày: nhạt, nằm dưới
  chuoi.forEach(([ten, a, m, dut]) => {
    const t = tr(a), q = t.map((v, i) => (v == null ? null : [X(i), Y(v)]));
    s += duong(q, m, 2.6, dut);
    cuoi.push({ ten, v: a[n - 1], t: t[n - 1], y: Y(a[n - 1]), m });
  });
  cuoi.forEach((k) => { s += cham(X(n - 1), k.y, 3.2, k.m); });
  if (phaiCh) {
    cuoi.sort((a, b2) => a.y - b2.y); const cachT = c * 2.7;
    const yy = cuoi.map((k) => k.y), m = yy.length - 1; yy[0] = Math.max(tren + c, yy[0]);      // giãn nhãn: đẩy xuống, chạm đáy thì đẩy ngược lên
    for (let i = 1; i <= m; i++) yy[i] = Math.max(yy[i], yy[i - 1] + cachT);
    yy[m] = Math.min(yy[m], duoi); for (let i = m - 1; i >= 0; i--) yy[i] = Math.min(yy[i], yy[i + 1] - cachT);
    yy.forEach((y, i) => { s += T(phai + c, y, cuoi[i].ten, { c: cN, b: true, f: cuoi[i].m }) + T(phai + c, y + c * 1.2, `${trieu(cuoi[i].v)} triệu`, { c: c * 0.98, f: M.chu2 }); });
  }
  for (let i = n - 1; i >= 0; i -= 7) s += Tm(X(i), duoi + c * 1.35, ddmm(ds[i].ngay), W, { c: c * 0.92, f: i === n - 1 ? M.hong : M.chu3, b: i === n - 1 });
  const oN = (phai - trai) / Math.max(1, n - 1); ds.forEach((x, i) => { s += bat(man, X(i) - oN / 2, tren, oN, duoi - tren, `${ngayTt(x.ngay)}|Cửa hàng: ${trieu(x.dt)} triệu|Đội sale: ${trieu(x.dt_doi)} triệu${chuoi[2] ? `|TikTok cửa hàng: ${trieu(x.dt_onl)} triệu` : ''}`); });
  return svg(W, H, s, `Doanh thu cửa hàng${chuoi[2] ? ', đội sale và TikTok cửa hàng' : ' và đội sale tại cửa hàng'} theo ngày`);
}

/* ===================== 2. Nhịp bán trong ngày ===================== */
const gioMo = (dh) => { const g = (dh.gio || []).filter((x) => coSo(x.h)); const co = g.filter((x) => n0(x.dt) > 0 || n0(x.dt_moc) > 0 || n0(x.ng_gio) > 1); return co.length ? g.filter((x) => x.h >= co[0].h && x.h <= co[co.length - 1].h) : []; };
function gioTrongNgay(goi, { rong: W, co: c, ts, cao, man }) {
  const dh = goiDh(goi), g = gioMo(dh), n = g.length, don = ts.chi_so === 'don';
  const V = (x) => (don ? n0(x.don) : n0(x.dt)), Mv = (x) => (don ? n0(x.don_moc) : n0(x.dt_moc)), chia = don ? 1 : 1e6;
  const coMoc = g.some((x) => Mv(x) > 0);
  const H = cao || Math.max(140, Math.min(210, W * 0.36));
  const cg = chuGiai([{ ten: dh.mot_ngay === false || n0(dh.n) > 1 ? 'Kỳ này, trung bình ngày' : `Ngày ${ddmm(dh.den)}`, mau: M.teal }, coMoc && { ten: tenMoc(dh), mau: M.vangDam, kieu: 'vach' }], 0, c, W, c);
  const tren = cg.cao + c * 2.6, duoi = H - c * 1.9, trai = c * 2.6, phai = W;
  const max = Math.max(...g.map(V), ...g.map(Mv)), b = buocDep(max, 3), tran = Math.ceil((max * 1.02) / b) * b;
  const Y = (v) => duoi - (v / tran) * (duoi - tren), o = (phai - trai) / n, w = Math.min(24, o * 0.62);
  let s = cg.s + lucNgang({ trai, phai, Y, tran, b, c: c * 0.92, f: (v) => so(v / chia, b / chia < 1 ? 1 : 0), dv: don ? 'đơn' : `triệu đồng${coDoi(dh.ngay || []) ? ', gồm cửa hàng và đội sale' : ''}` });
  const cao3 = [...g].sort((a, b2) => V(b2) - V(a)).slice(0, 2).map((x) => x.h);
  const buocN = o < rongChu('20h', c * 0.92) + 3 ? 2 : 1;
  g.forEach((x, i) => {
    const X = trai + o * i + (o - w) / 2, cx = X + w / 2;
    s += cotDung(X, Y(V(x)), w, duoi - Y(V(x)), M.teal);
    if (coMoc) s += L(X - o * 0.12, Y(Mv(x)), X + w + o * 0.12, Y(Mv(x)), '#FFFFFF', 3.6) + L(X - o * 0.12, Y(Mv(x)), X + w + o * 0.12, Y(Mv(x)), M.vangDam, 2);
    if (cao3.includes(x.h)) s += T(cx, (Y(V(x)) - Y(Mv(x)) > c * 1.7 ? Y(V(x)) : Math.min(Y(V(x)), Y(Mv(x)))) - c * 0.5, don ? so(V(x)) : W < 330 ? so(V(x) / chia) : soCd(V(x) / chia), { c, b: true, a: 'middle' });
    if (i % buocN === 0) s += T(cx, duoi + c * 1.35, x.h + 'h', { c: c * 0.92, f: M.chu3, a: 'middle' });
    s += bat(man, trai + o * i, tren, o, duoi - tren, `${x.h} giờ|${don ? 'Số đơn' : 'Doanh thu'}: ${so(V(x) / chia, don ? 0 : 1)}${don ? '' : ' triệu'}|${tenMoc(dh)}: ${so(Mv(x) / chia, 1)}`);
  });
  return svg(W, H, s, 'Doanh thu theo giờ trong ngày');
}

/* ===================== 3. Cầu tăng giảm (thác nước) ===================== */
function dsCau(goi, ts) {
  const v = goiDh(goi).vi_sao; if (!v) return null;
  const theo = ts.theo || (ts.chi_so === 'hang' ? 'hang' : ts.chi_so);
  const ds = (theo === 'hang' ? v.hang : v.he_so) || [];
  const d = ds.filter((x) => coSo(x.v)); return d.length ? { theo: theo === 'hang' ? 'hang' : 'he_so', ds: d, v } : null;
}
const GON_NT = { gio: 'Giờ công', don_gio: 'Đơn mỗi giờ công', don: 'Số đơn', gtd: 'Giá trị mỗi đơn', bh_c: 'Mũ bảo hiểm chính', bh_s: 'Mũ bảo hiểm sale', nv_c: 'Nón vải chính', nv_s: 'Nón vải sale', doi: 'Đội sale tại cửa hàng' };
const NT_SO = { gio: (x) => so(x), don: (x) => so(x), don_gio: (x) => soCd(x, 2), gtd: (x) => nghin(x) };
function viSaoCau(goi, { rong: W, co: c, ts, cao }) {
  const dh = goiDh(goi), k = dsCau(goi, ts); if (!k) return null;
  const m = dh.moc?.[k.v.moc || 'cung_thu'] || {}, kyTb = dh.tb || dh.tong || {};
  const tongV = k.ds.reduce((s, x) => s + n0(x.v), 0);
  // điểm đầu – cuối: tính cả đội sale nếu các phần cộng lại khớp chênh lệch chung, không thì chỉ cửa hàng
  const cap = [[m.dt_diem, kyTb.dt_diem], [m.dt, kyTb.dt]].filter(([a, b]) => coSo(a) && coSo(b)).map(([a, b]) => [Number(a), Number(b)]).sort((a, b) => Math.abs(a[1] - a[0] - tongV) - Math.abs(b[1] - b[0] - tongV))[0];
  if (!cap) return null;
  const [dau, cuoi] = cap, cot = [{ ten: hoaDau(tenMoc(dh, k.v.moc || 'cung_thu', true)), dau: 0, het: dau, loai: 'moc' }]; let chay = dau;
  for (const x of k.ds) { cot.push({ ten: (GON_NT[x.k] || x.ten) + (x.k === 'gtd' ? ', nghìn' : ''), dau: chay, het: chay + n0(x.v), v: n0(x.v), phu: NT_SO[x.k] && coSo(x.tu) && coSo(x.den) ? [NT_SO[x.k](x.tu), NT_SO[x.k](x.den)] : null }); chay += n0(x.v); }
  cot.push({ ten: n0(dh.n) > 1 ? 'Kỳ này' : `Ngày ${ddmm(dh.den)}`, dau: 0, het: cuoi, loai: 'ky' });
  const n = cot.length, o = W / n, cN = c * (o < 62 ? 0.92 : 1); if (o < 52) cot.forEach((x) => { x.ten = x.loai === 'moc' ? 'Trung bình' : x.ten === GON_NT.doi ? 'Đội sale' : x.ten; });
  const nh = cot.map((x) => ngat(x.ten, o - 6, cN, false, 3)), dongN = Math.max(...nh.map((x) => x.length));
  const coPhu = cot.some((x) => x.phu), phuW = (x) => rongChu(x.phu[0], cN * 0.94) + rongChu(x.phu[1], cN * 0.94) + c * 1.7, xep2 = cot.some((x) => x.phu && phuW(x) > o - 3), H = cao || Math.max(168, Math.min(240, W * 0.42));
  const duoi = H - (dongN * c * 1.2 + (coPhu ? c * (xep2 ? 2.55 : 1.35) : 0) + c * 0.7), tren = c * 3.1;
  const muc = cot.flatMap((x) => (x.loai ? [x.het] : [x.dau, x.het])), lon = Math.max(...muc), be = Math.min(...muc);
  const bd = lon - be || lon * 0.1, buoc = buocDep(lon, 6), cat = be > lon * 0.55 ? Math.max(0, Math.floor((be - bd * 0.9) / buoc) * buoc) : 0;
  const Y = (v) => duoi - ((v - cat) / (lon * 1.0 - cat)) * (duoi - tren - c * 0.6), w = Math.min(46, o * 0.6);
  let s = L(0, duoi, W, duoi, M.truc, 0.9);
  cot.forEach((x, i) => {
    const X = o * i + (o - w) / 2, cx = X + w / 2, yA = Y(Math.max(x.dau || cat, x.het)), yB = x.loai ? duoi : Y(Math.min(x.dau, x.het));
    const tang = n0(x.v) >= 0, mau = x.loai === 'ky' ? M.teal : x.loai ? M.xam : tang ? M.xanh : M.do;
    const h = Math.max(1.2, yB - yA);
    s += x.loai ? cotDung(X, yA, w, h, mau) : O(X, yA, w, h, mau);
    if (x.loai && cat > 0) { const yc = duoi - (duoi - yA) * 0.16; s += `<path d="M${X - 3} ${yc + 3}L${X + w / 3} ${yc - 3}L${X + (2 * w) / 3} ${yc + 3}L${X + w + 3} ${yc - 3}" fill="none" stroke="#FFFFFF" stroke-width="3"/>`; }
    if (i < n - 1) { const y = Y(x.het); s += L(X + w, y, o * (i + 1) + (o - w) / 2, y, M.chu3, 0.7, '2 2'); }
    s += T(cx, yA - c * 0.5, x.loai ? soCd(x.het / 1e6) : (tang ? '+' : '−') + soCd(Math.abs(x.v) / 1e6), { c: c * (x.loai ? 1.15 : 1.08), b: true, a: 'middle', f: x.loai ? M.chu : tang ? M.xanhDam : M.doDam });
    nh[i].forEach((d, j) => { s += T(cx, duoi + c * 1.35 + j * c * 1.2, d, { c: cN, f: M.chu, b: !!x.loai, a: 'middle' }); });
    if (x.phu) {
      const [a, b] = x.phu, cp = cN * 0.94, wa = rongChu(a, cp), wb = rongChu(b, cp), tongW = wa + wb + c * 1.7, y = duoi + c * 1.35 + dongN * c * 1.2 + c * 0.15; let x0 = cx - tongW / 2;
      if (!xep2) { s += T(x0, y, a, { c: cp, f: M.chu3 }) + L(x0 + wa + c * 0.35, y - cp * 0.33, x0 + wa + c * 1.2, y - cp * 0.33, M.chu3, 0.9) + `<path d="M${(x0 + wa + c * 1.45).toFixed(1)} ${(y - cp * 0.33).toFixed(1)}l-3.4 -2.2v4.4z" fill="${M.chu3}"/>` + T(x0 + wa + c * 1.7, y, b, { c: cp, f: M.chu2 }); }
      else s += T(cx, y, 'từ ' + a, { c: cp, f: M.chu3, a: 'middle' }) + T(cx, y + c * 1.15, 'đến ' + b, { c: cp, f: M.chu2, a: 'middle' });
    }
  });
  s += T(0, c, (n0(m.dt_doi) > 0 && dau === Number(m.dt_diem) ? 'Triệu đồng, gồm cửa hàng và đội sale' : 'Triệu đồng') + (cat > 0 ? `. Trục đứng bắt đầu từ ${so(cat / 1e6)}` : ''), { c: c * 0.92, f: M.chu3 });
  return svg(W, H, s, 'Các phần làm doanh thu tăng giảm so với ' + tenMoc(dh, k.v.moc || 'cung_thu'));
}

/* ===================== 4. Chênh lệch theo cửa hàng, hai phía ===================== */
const LECH_CS = {
  dt: ['doanh thu cửa hàng', (c, m) => c[{ cung_thu: 'dt_moc', truoc: 'dt_truoc', tb7: 'dt_tb7', t11: 'dt_t11' }[m] || 'dt_moc'], (v) => soCd(Math.abs(v) / 1e6), 'triệu đồng'],
  dt_diem: ['doanh thu cửa hàng và đội sale', (c) => c.dt_diem_moc, (v) => soCd(Math.abs(v) / 1e6), 'triệu đồng'], dt_doi: ['doanh thu đội sale', (c) => c.dt_doi_moc, (v) => soCd(Math.abs(v) / 1e6), 'triệu đồng'], dt_onl: ['doanh thu TikTok cửa hàng', (c) => c.dt_onl_moc, (v) => soCd(Math.abs(v) / 1e6), 'triệu đồng'],
  dt_gio: ['doanh thu mỗi giờ công', (c) => c.dt_gio_moc, (v) => nghin(Math.abs(v)), 'nghìn đồng mỗi giờ'], gio: ['giờ công', (c) => c.gio_moc, (v) => soCd(Math.abs(v)), 'giờ', 1],
  gio_lech: ['giờ công so với trước đây ở cùng mức doanh thu', (c) => c.gio_xua, (v) => soCd(Math.abs(v)), 'giờ', 1], don: ['số đơn', (c) => c.don_moc, (v) => so(Math.abs(v)), 'đơn'],
};
function dsLech(goi, ts) {
  const cs = LECH_CS[ts.chi_so] ? ts.chi_so : 'dt', f = LECH_CS[cs], m = ts.moc || 'cung_thu', loc = Array.isArray(ts.ds) ? new Set(ts.ds.map(String)) : null;
  return (goiDh(goi).ch || []).filter((c) => !loc || loc.has(c.ma)).map((c) => { const a = cs === 'gio_lech' ? c.gio : c[cs], b = f[1](c, m); return coSo(a) && coSo(b) ? { c, v: cs === 'gio_lech' && coSo(c.gio_lech) ? Number(c.gio_lech) : a - b, pt: ptLech(a, b) } : null; }).filter((x) => x && Math.abs(x.v) > 0);
}
function lechCh(goi, { rong: W, co: c, ts }) {
  const dh = goiDh(goi), cs = LECH_CS[ts.chi_so] ? ts.chi_so : 'dt', f = LECH_CS[cs], tat = dsLech(goi, ts).sort((a, b) => b.v - a.v);
  if (tat.length < 2) return null;
  const nguong = Math.max(...tat.map((x) => Math.abs(x.v))) * 0.03; for (let i = tat.length - 1; i >= 0 && tat.length > 4; i--) if (Math.abs(tat[i].v) < nguong) tat.splice(i, 1);   // bỏ chênh lệch không đáng kể
  const n = Math.max(2, Math.min(15, Number(ts.n) || (W < 330 ? 5 : 7)));
  let tang = tat.filter((x) => x.v > 0).slice(0, n), giam = tat.filter((x) => x.v < 0).slice(-n);
  if (ts.huong === 'tang') giam = []; if (ts.huong === 'giam') tang = [];
  const ds = [...tang, ...giam], hang = c * 1.95, wT = Math.min(W * 0.36, Math.max(...ds.map((x) => rongChu(tenGon(x.c.ten), c))) + 6);
  const wPt = W > 330 ? Math.max(c * 4.2, ...ds.map((x) => rongChu(chuPt(x.pt), c) + c * 0.6)) : 0, wV = rongChu('+00,0', c, true) + 6, dau = c * 2.2, trai = wT + wV, phai = W - wPt - wV;
  const mxT = Math.max(0, ...tang.map((x) => x.v)), mxG = Math.max(0, ...giam.map((x) => -x.v)), ty = (phai - trai) / (mxT + mxG || 1), x0 = trai + mxG * ty;
  const H = dau + ds.length * hang + (tang.length && giam.length ? c * 0.9 : 0) + 4;
  let s = T(0, c, vua(`Chênh lệch ${f[0]}, ${f[3]}`, W - wPt - 6, c * 0.95), { c: c * 0.95, f: M.chu3 }) + (wPt ? T(W, c, 'Tỷ lệ', { c: c * 0.95, f: M.chu3, a: 'end' }) : '');
  let y = dau;
  ds.forEach((x, i) => {
    if (i === tang.length && tang.length && giam.length) y += c * 0.9;
    const w = Math.abs(x.v) * ty, tot = f[4] ? x.v < 0 : x.v > 0, h = c * 1.15, yc = y + hang / 2;
    s += nhom(x.c.ma, O(0, y, W, hang, '#FFFFFF') + T(0, yc + c * 0.35, vua(tenGon(x.c.ten), wT - 4, c), { c, f: M.chu }) + thanh(x0, yc - h / 2, Math.max(1, w), h, tot ? M.xanh : M.do, x.v > 0 ? 1 : -1)
      + T(x.v > 0 ? x0 + w + 4 : x0 - w - 4, yc + c * 0.35, (x.v > 0 ? '+' : '−') + f[2](x.v), { c, b: true, a: x.v > 0 ? 'start' : 'end' }) + (wPt ? T(W, yc + c * 0.35, chuPt(x.pt), { c, f: M.chu2, a: 'end' }) : ''));
    y += hang;
  });
  s += L(x0, dau - 2, x0, y + 1, M.truc, 1);
  return svg(W, H, s, `Cửa hàng tăng và giảm ${f[0]} nhiều nhất so với ${tenMoc(dh, ts.moc)}`);
}

/* ===================== 5. Ma trận tăng trưởng × hiệu suất ===================== */
const giuaCua = (a) => { const b = [...a].sort((x, y) => x - y); return b.length ? (b.length % 2 ? b[(b.length - 1) / 2] : (b[b.length / 2 - 1] + b[b.length / 2]) / 2) : 0; };
function dsMaTran(goi, ts) { const mk = { truoc: 'dt_truoc', tb7: 'dt_tb7', t11: 'dt_t11' }[ts.moc] || 'dt_moc'; return (goiDh(goi).ch || []).map((c) => ({ c, x: ptLech(c.dt, c[mk]), y: coSo(c.dt_gio) ? Number(c.dt_gio) : null })).filter((d) => d.x != null && d.y != null && n0(c0(d).gio) > 0); }
const c0 = (d) => d.c;
function maTran(goi, { rong: W, co: c, ts, cao, man }) {
  const dh = goiDh(goi), ds = dsMaTran(goi, ts); if (ds.length < 6) return null;
  const H = cao || Math.max(240, Math.min(330, W * 0.6)), ap = (t) => rongChu(t, c * 0.95, true);
  const giuaV = coSo(dh.tb?.dt_gio) ? Number(dh.tb.dt_gio) : giuaCua(ds.map((d) => d.y));   // vạch ngang = doanh thu mỗi giờ công chung của khu vực
  const cg = chuGiai([{ ten: 'Phát triển tốt', xep: 'tot' }, { ten: 'Bình thường', xep: 'thuong' }, { ten: 'Báo động', xep: 'bao_dong' }, { ten: `Chung khu vực: ${nghin(giuaV)}`, mau: M.chu2, kieu: 'duong', dut: '3.5 2' }], 0, c, W, c);
  const dai = c * 1.7, tren = cg.cao + c * 2, duoi = H - c * 3.1, trai = c * 3, phai = W, le = c * 1.2;
  // trục ngang theo SỐ LẦN (log): giảm một nửa và tăng gấp đôi cách mốc 0 bằng nhau; quá 8 lần dồn về mép
  const lg = (v) => Math.max(-3, Math.min(3, Math.log2(Math.max(0.001, 1 + v / 100)))), ys = ds.map((d) => d.y).sort((a, b) => a - b);
  const y9 = Math.min(ys[ys.length - 1], ys[Math.max(0, Math.floor(ys.length * 0.96) - 1)] * 1.3), b = buocDep(y9, 4), tran = Math.max(b, Math.ceil(y9 / b) * b), giua = giuaV;
  const X = (v) => trai + le + ((lg(v) + 3) / 6) * (phai - trai - 2 * le), Y = (v) => duoi - dai - (Math.min(tran, v) / tran) * (duoi - tren - 2 * dai);
  let s = cg.s + O(trai, tren, X(0) - trai, duoi - tren, '#FBF4F3') + O(X(0), tren, phai - X(0), duoi - tren, '#F0F7F3');
  for (let v = 0; v <= tran + 1; v += b) s += L(trai, Y(v), phai, Y(v), '#E1E6EA', 0.7) + T(trai - 5, Y(v) + c * 0.34, nghin(v), { c: c * 0.92, f: M.chu3, a: 'end' });
  s += T(0, tren - c * 0.65, 'Nghìn đồng mỗi giờ công', { c: c * 0.92, f: M.chu3 });
  for (const [v, t] of [[-87.5, 'giảm 88%'], [-75, '−75%'], [-50, '−50%'], [0, 'không đổi'], [100, 'gấp 2'], [300, 'gấp 4'], [700, W > 400 ? 'gấp 8 trở lên' : 'gấp 8']]) if (W > 400 || ![-87.5, -75].includes(v)) s += Tm(X(v), duoi + c * 1.35, t, W, { c: c * 0.92, f: M.chu3 });
  s += L(trai, duoi, phai, duoi, M.truc, 0.9) + L(X(0), tren, X(0), duoi, M.truc, 1) + L(trai, Y(giua), phai, Y(giua), M.chu2, 1, '5 3');
  s += T((trai + phai) / 2, duoi + c * 2.75, `Doanh thu cửa hàng so với ${thuongDau(tenMoc(dh, ts.moc || 'cung_thu'))}`, { c: c * 0.95, f: M.chu2, a: 'middle' });
  const o = [], nho = W < 400, goc = [[trai + 5, tren + c * 1.15, nho ? 'Giảm, giờ công tốt' : 'Doanh thu giảm, mỗi giờ công bán tốt', 'start'], [phai - 5, tren + c * 1.15, nho ? 'Tăng, giờ công tốt' : 'Doanh thu tăng, mỗi giờ công bán tốt', 'end'], [trai + 5, duoi - c * 0.5, nho ? 'Giảm, giờ công kém' : 'Doanh thu giảm, mỗi giờ công bán kém', 'start'], [phai - 5, duoi - c * 0.5, nho ? 'Tăng, giờ công kém' : 'Doanh thu tăng, mỗi giờ công bán kém', 'end']];
  goc.forEach(([x, y, t, a]) => { s += T(x, y, t, { c: c * 0.95, f: M.chu2, b: true, a }); o.push({ x: a === 'end' ? x - ap(t) : x, y: y - c, w: ap(t), h: c * 1.3 }); });
  const mxDt = Math.max(...ds.map((d) => n0(d.c.dt)), 1), r = (d) => c * (0.42 + 0.5 * Math.sqrt(n0(d.c.dt) / mxDt));
  const pt = ds.map((d) => ({ ...d, px: X(d.x), py: Y(d.y), r: r(d) }));
  pt.forEach((d) => o.push({ x: d.px - d.r, y: d.py - d.r, w: d.r * 2, h: d.r * 2, diem: 1 }));
  o.push({ x: trai, y: Y(giua) - 1.5, w: phai - trai, h: 3 });   // tên cửa hàng không đè lên vạch ngang
  // ghi tên: cửa hàng AI nêu, nhóm báo động, điểm xa nhất; bỏ nhãn nào chồng lên chữ hay điểm khác
  const uu = new Set([...(Array.isArray(ts.ds) ? ts.ds : []), ts.ma_ch].filter(Boolean).map(String));
  const hang = [...pt].sort((a, b2) => (uu.has(b2.c.ma) - uu.has(a.c.ma)) || diemXa(b2) - diemXa(a));
  function diemXa(d) { return Math.abs(lg(d.x)) / 1.5 + Math.abs(d.y - giua) / (giua || 1) + (d.c.xep === 'bao_dong' ? 0.6 : 0) + n0(d.c.dt) / mxDt; }
  const chong = (a) => o.some((k) => a.x < k.x + k.w && a.x + a.w > k.x && a.y < k.y + k.h && a.y + a.h > k.y);
  let chuS = ''; const toi = W < 380 ? 8 : 14; let dem = 0;
  for (const d of hang) {
    if (dem >= toi) break;
    const t = tenGon(d.c.ten), w = rongChu(t, c * 0.95), h = c * 1.05;
    for (const [dx, dy] of [[d.r + 2, -h / 2], [-d.r - 2 - w, -h / 2], [-w / 2, -d.r - h - 1], [-w / 2, d.r + 1]]) {
      const k = { x: d.px + dx, y: d.py + dy, w, h }; if (k.x < trai + 2 || k.x + w > phai || k.y < tren || k.y + h > duoi) continue;
      if (!chong(k)) { o.push(k); chuS += T(k.x, k.y + c * 0.88, t, { c: c * 0.95, f: M.chu, b: uu.has(d.c.ma) }); dem++; break; }
    }
  }
  pt.sort((a, b2) => (a.c.xep === 'thuong' ? 0 : 1) - (b2.c.xep === 'thuong' ? 0 : 1)).forEach((d) => { s += nhom(d.c.ma, dauXep(d.px, d.py, d.r, d.c.xep) + bat(man, d.px - Math.max(9, d.r), d.py - Math.max(9, d.r), Math.max(18, d.r * 2), Math.max(18, d.r * 2), `${d.c.ten}|Doanh thu: ${trieu(d.c.dt)} triệu (${chuPt(d.x)})|${nghin(d.y)} nghìn đồng mỗi giờ công|${TEN_XEP[d.c.xep] || ''}`)); });
  return svg(W, H, s + chuS, 'Mỗi cửa hàng theo mức tăng doanh thu và doanh thu mỗi giờ công');
}

/* ===================== 6. Cơ cấu hàng ===================== */
const O4 = [['bh_c', 'Mũ bảo hiểm hàng chính', M.teal, '#FFFFFF'], ['bh_s', 'Mũ bảo hiểm hàng sale', '#7CCDC3', M.chu], ['nv_c', 'Nón vải hàng chính', M.vangDam, '#FFFFFF'], ['nv_s', 'Nón vải hàng sale', '#E3CF9F', M.chu], ['doi', 'Đội sale tại cửa hàng', '#C4CCD4', M.chu]];
function dsCoCau(goi, ts) {
  const dh = goiDh(goi), t = dh.tb || dh.tong || {}, n = n0(dh.n) || 1, o = {}; let co = 0;
  for (const x of dh.tong?.o || t.o || []) { const v = n0(x.dt) / (dh.tong?.o ? n : 1); if (O4.some((k) => k[0] === x.k)) { o[x.k] = v; co += v; } }
  if (!(co > 0)) return null;
  const doi = ts.doi && coSo(t.dt_doi); if (doi) o.doi = n0(t.dt_doi);
  const hang = [{ ten: n0(dh.n) > 1 ? 'Kỳ này' : `Ngày ${ddmm(dh.den)}`, o, dam: 1 }];
  const m = {}; let cm = 0; for (const x of dh.vi_sao?.hang || []) if (coSo(x.dt_moc) && (x.k !== 'doi' || doi)) { m[x.k] = n0(x.dt_moc); cm += n0(x.dt_moc); }
  if (cm > 0) hang.push({ ten: tenMoc(dh, dh.vi_sao.moc || 'cung_thu'), o: m });
  return hang;
}
function coCau(goi, { rong: W, co: c, ts }) {
  const hang = dsCoCau(goi, ts); if (!hang) return null;
  const k4 = O4.filter((k) => hang.some((h) => n0(h.o[k[0]]) > 0)), cg = chuGiai(k4.map((k) => ({ ten: k[1], mau: k[2] })), 0, c, W, c);
  const cT = c * 1.02, hop = c * 2.3, cach = c * 2.9, mx = Math.max(...hang.map((h) => k4.reduce((s, k) => s + n0(h.o[k[0]]), 0))), wS = rongChu('000,0 triệu', cT, true) + 6;
  const H = cg.cao + c * 0.9 + hang.length * (hop + cach) - c * 1.1; let s = cg.s, y = cg.cao + c * 1.6;
  for (const h of hang) {
    const tong = k4.reduce((a, k) => a + n0(h.o[k[0]]), 0), ty = (W - wS) / mx; let x = 0;
    s += T(0, y, h.ten, { c: cT, b: !!h.dam, f: h.dam ? M.chu : M.chu2 }); y += c * 0.6;
    for (const k of k4) {
      const v = n0(h.o[k[0]]); if (v <= 0) continue; const w = v * ty;
      s += O(x, y, Math.max(0.8, w - 1.6), hop, k[2]);
      const p = so((v / tong) * 100) + '%', d2 = soCd(v / 1e6), w1 = rongChu(p, c, true);
      if (w > rongChu(d2 + '  ' + p, c, true) + 12) s += T(x + 6, y + hop / 2 + c * 0.35, d2, { c, f: k[3], b: true }) + T(x + w - 8, y + hop / 2 + c * 0.35, p, { c, f: k[3], a: 'end' });
      else if (w > w1 + 6) s += T(x + (w - 1.6) / 2, y + hop / 2 + c * 0.35, p, { c, f: k[3], a: 'middle' });
      x += w;
    }
    s += T(x + 5, y + hop / 2 + c * 0.35, soCd(tong / 1e6) + ' triệu', { c: cT, b: true });
    y += hop + cach - c * 0.6;
  }
  return svg(W, H, s, 'Cơ cấu doanh thu theo mũ bảo hiểm, nón vải, hàng chính, hàng sale');
}

/* ===================== 7. Hiệu suất giờ công theo ngày ===================== */
function dtGioNgay(goi, { rong: W, co: c, ts, cao, man }) {
  const dh = goiDh(goi), ds = catNgay(dh, ts.n).map((x) => ({ ...x, v: coSo(x.dt_gio) && n0(x.gio) > 0 ? Number(x.dt_gio) : null })), n = ds.length;
  const H = cao || Math.max(140, Math.min(205, W * 0.34)), duoi = H - c * 1.9, trai = c * 3, phai = W - c * 2.6;
  const gt = ds.map((x) => x.v).filter((v) => v != null), mocs = [['cung_thu', M.chu, '5 3', '3.5 2'], ['t11', M.chu3, '1.5 2.5', '1.5 1.8']].map(([k, m, d, d2]) => ({ k, m, d, d2, v: dh.moc?.[k]?.dt_gio })).filter((x) => coSo(x.v));
  const cg = chuGiai([{ ten: 'Nghìn đồng mỗi giờ công', mau: M.teal, kieu: 'duong' }, ...mocs.map((x) => ({ ten: `${tenMoc(dh, x.k)}: ${nghin(x.v)}`, mau: x.m, kieu: 'duong', dut: x.d2 }))], 0, c, W, c), tren = cg.cao + c * 0.9;
  const max = Math.max(...gt, ...mocs.map((x) => x.v)), b = buocDep(max, 4), tran = Math.ceil(max / b) * b;
  const X = (i) => trai + (i * (phai - trai)) / Math.max(1, n - 1), Y = (v) => duoi - (v / tran) * (duoi - tren);
  let s = cg.s + lucNgang({ trai, phai, Y, tran, b, c: c * 0.92, f: nghin });
  const q = ds.map((x, i) => (x.v == null ? null : [X(i), Y(x.v)]));
  s += vung(q, duoi, M.tealSang, 0.14) + duong(q, M.teal, 2);
  ds.forEach((x, i) => { if (q[i] && (n - 1 - i) % 7 === 0 && i < n - 1) s += cham(q[i][0], q[i][1], 2.3, M.teal, '#FFFFFF', 1); });
  mocs.forEach((x) => { s += L(trai, Y(x.v), phai, Y(x.v), x.m, 1.1, x.d); });
  for (let i = n - 1; i >= 0; i -= 7) s += Tm(X(i), duoi + c * 1.35, ddmm(ds[i].ngay), W, { c: c * 0.92, f: i === n - 1 ? M.hong : M.chu3, b: i === n - 1 });
  const z = q[n - 1]; if (z) s += cham(z[0], z[1], 3.6, M.hong) + T(z[0] + 6, z[1] + c * 0.35, nghin(ds[n - 1].v), { c: c * 1.1, b: true, f: M.hong });
  const oN = (phai - trai) / Math.max(1, n - 1); ds.forEach((x, i) => { if (x.v != null) s += bat(man, X(i) - oN / 2, tren, oN, duoi - tren, `${ngayTt(x.ngay)}|${nghin(x.v)} nghìn đồng mỗi giờ công|${so(x.gio)} giờ công`); });
  return svg(W, H, s, 'Doanh thu mỗi giờ công theo ngày');
}

/* ===================== 8. Người có mặt × nhịp bán (tỷ trọng, cùng một trục) ===================== */
function nguoiTheoGio(goi, { rong: W, co: c, cao, man }) {
  const dh = goiDh(goi), g = gioMo(dh), n = g.length, tD = g.reduce((s, x) => s + n0(x.dt), 0), tN = g.reduce((s, x) => s + n0(x.ng_gio), 0);
  if (!(tD > 0 && tN > 0)) return null;
  const a = g.map((x) => ({ h: x.h, d: (n0(x.dt) / tD) * 100, n: (n0(x.ng_gio) / tN) * 100 }));
  const H = cao || Math.max(165, Math.min(230, W * 0.42)), cg = chuGiai([{ ten: 'Phần giờ công trong ngày', mau: '#D3DAE0' }, { ten: 'Phần doanh thu trong ngày', mau: M.teal, kieu: 'duong' }], 0, c, W, c);
  const dai = c * 2.5, tren = cg.cao + c * 1.4, duoi = H - c * 1.9 - dai, trai = c * 2.8, phai = W;
  const max = Math.max(...a.flatMap((x) => [x.d, x.n])), b = buocDep(max, 3), tran = Math.ceil((max * 1.04) / b) * b, Y = (v) => duoi - (v / tran) * (duoi - tren), o = (phai - trai) / n, w = o * 0.78;
  let s = cg.s + lucNgang({ trai, phai, Y, tran, b, c: c * 0.92, f: (v) => so(v) + '%' });
  a.forEach((x, i) => { s += cotDung(trai + o * i + (o - w) / 2, Y(x.n), w, duoi - Y(x.n), '#D3DAE0', 2); });
  const q = a.map((x, i) => [trai + o * (i + 0.5), Y(x.d)]); s += duong(q, '#FFFFFF', 4.4) + duong(q, M.teal, 2.2); q.forEach((z) => { s += cham(z[0], z[1], 2.6, M.teal, '#FFFFFF', 1); });
  // dải kết luận dưới trục: giờ thiếu người (bán > người) / thừa người
  const buocN = o < rongChu('20h', c * 0.92) + 3 ? 2 : 1;
  a.forEach((x, i) => { if (i % buocN === 0) s += T(trai + o * (i + 0.5), duoi + c * 1.35, x.h + 'h', { c: c * 0.92, f: M.chu3, a: 'middle' }); });
  const yD = duoi + c * 2.1, hD = c * 1.6, loai = a.map((x) => (x.d - x.n > 1.2 ? 1 : x.n - x.d > 1.2 ? -1 : 0));
  let i = 0; while (i < n) { let j = i; while (j + 1 < n && loai[j + 1] === loai[i]) j++; if (loai[i]) { const x = trai + o * i + 1, w2 = o * (j - i + 1) - 2, t = loai[i] > 0 ? ['Đông khách mua hơn giờ công', 'Đông khách mua', 'Đông khách'] : ['Nhiều giờ công, ít khách mua', 'Nhiều giờ công', 'Nhiều giờ'], tt = t.find((z) => rongChu(z, c * 0.95, true) < w2 - 4); if (tt) s += O(x, yD, w2, hD, loai[i] > 0 ? M.teal : '#D3DAE0') + (tt ? T(x + w2 / 2, yD + hD * 0.72, tt, { c: c * 0.95, b: true, a: 'middle', f: loai[i] > 0 ? '#FFFFFF' : M.chu }) : ''); } i = j + 1; }
  a.forEach((x, k) => { s += bat(man, trai + o * k, tren, o, duoi - tren, `${x.h} giờ|Giờ công: ${so(x.n, 1)}% (${so(g[k].ng_gio, 1)} giờ)|Doanh thu: ${so(x.d, 1)}% (${trieu(g[k].dt)} triệu)`); });
  return svg(W, H, s, 'Tỷ trọng giờ công và doanh thu theo giờ trong ngày');
}

/* ===================== 9. Sản phẩm bán chạy ===================== */
// gói hàng hóa do luồng hg rút gọn: dò các vị trí thường gặp để không phụ thuộc một tên khóa
export function layTop(goi, loai) {
  const h = goi?.hg || {}, k = loai === 'sale' ? 'sale' : 'chinh';
  const ds = [h['top_' + k], h.top?.[k], h[k]?.top, h['sp_' + k], h.sp?.[k], h[k]?.sp, h['ban_chay_' + k], h.ban_chay?.[k], h.top?.[k]?.ds].find((x) => Array.isArray(x) && x.length);
  if (!ds) return [];
  return ds.map((x) => ({ ma: x.mm || x.ma || x.ma_tc || x.ma_gop || x.mau || '', ten: x.ten || x.ten_sp || x.mm || x.ma || '', sl: n0(x.sl ?? x.so_luong), dt: n0(x.dt ?? x.doanh_thu), sl_moc: coSo(x.sl_moc) ? Number(x.sl_moc) : coSo(x.sl_truoc) ? Number(x.sl_truoc) : null, so_ch: x.so_ch ?? null, gia: coSo(x.gia) ? Number(x.gia) : n0(x.sl ?? x.so_luong) > 0 ? n0(x.dt ?? x.doanh_thu) / n0(x.sl ?? x.so_luong) : null, ng: x.ng || '' })).filter((x) => x.sl > 0 || x.dt > 0);
}
function top(goi, { rong: W, co: c, ts }, loai) {
  const n = Math.max(3, Math.min(12, Number(ts.n) || 8)), ds = layTop(goi, loai).slice(0, n); if (ds.length < 2) return null;
  const hang = c * 2.75, dau = c * 2, wV = rongChu('000,0', c, true) + 8, wS = rongChu('Số lượng', c * 0.92) + 6, wT = Math.min(W * 0.42, 190 * (c / 8.5)), x0 = wT + 8, phai = W - wV - wS, mx = Math.max(...ds.map((x) => x.dt), 1);
  let s = T(x0, c, n0(goi?.hg?.n) > 1 ? `Doanh thu ${so(goi.hg.n)} ngày, triệu đồng` : 'Doanh thu, triệu đồng', { c: c * 0.92, f: M.chu3 }) + T(W, c, 'Số lượng', { c: c * 0.92, f: M.chu3, a: 'end' }), y = dau;
  for (const x of ds) {
    const w = Math.max(1, (x.dt / mx) * (phai - x0)), yc = y + hang / 2, coTen = x.ten && x.ten !== x.ma;
    s += T(0, coTen ? yc - c * 0.12 : yc + c * 0.35, vua(coTen ? x.ten : x.ma, wT, c), { c }) + (coTen ? T(0, yc + c * 1.02, vua(x.ma, wT, c * 0.88), { c: c * 0.88, f: M.chu3 }) : '') + thanh(x0, yc - c * 0.62, w, c * 1.24, loai === 'sale' ? M.vang : M.teal) + T(x0 + w + 4, yc + c * 0.35, soCd(x.dt / 1e6), { c, b: true }) + T(W, yc + c * 0.35, so(x.sl), { c, a: 'end', f: M.chu2 });
    y += hang; s += L(0, y, W, y, M.luoi, 0.6);
  }
  return svg(W, y + 2, s, loai === 'sale' ? 'Hàng sale bán chạy' : 'Hàng chính bán chạy');
}

/* ===================== 10. Ba nhóm cửa hàng ===================== */
function nhomCh(goi, { rong: W, co: c }) {
  const dh = goiDh(goi), g = dh.nhom; if (!g) return null;
  const ds = ['tot', 'thuong', 'bao_dong'].map((k) => ({ k, ...(g[k] || {}) })).filter((x) => n0(x.so) > 0); if (!ds.length) return null;
  const wT = Math.min(W * 0.3, rongChu('Phát triển tốt', c * 1.1, true) + 10), r = c * 0.5, buoc = r * 2 + 3.4, wL = W * 0.36, moiH = Math.max(6, Math.floor(wL / buoc)), x2 = wT + moiH * buoc + 14, wS = W - x2, mx = Math.max(...ds.flatMap((x) => [n0(x.dt), n0(x.dt_moc)]), 1);
  let s = T(wT, c, W < 380 ? 'Mỗi ký hiệu: 1 cửa hàng' : 'Mỗi ký hiệu là một cửa hàng', { c: c * 0.92, f: M.chu3 }) + T(x2, c, vua(`Doanh thu, triệu đồng. Vạch: ${tenMoc(dh, 'cung_thu', true)}`, W - x2, c * 0.92), { c: c * 0.92, f: M.chu3 }), y = c * 2.2;
  for (const x of ds) {
    const sd = Math.ceil(x.so / moiH), H1 = Math.max(c * 3.4, sd * buoc + 6), yc = y + H1 / 2;
    s += T(0, yc - c * 0.1, TEN_XEP[x.k], { c: c * 1.05, b: true }) + T(0, yc + c * 1.15, so(x.so) + ' cửa hàng', { c, f: M.chu2 });
    for (let i = 0; i < x.so; i++) s += dauXep(wT + r + (i % moiH) * buoc, yc - ((sd - 1) * buoc) / 2 + Math.floor(i / moiH) * buoc, r, x.k);
    const wB = wS - rongChu('000,0  −00%', c, true) - 6, w = (n0(x.dt) / mx) * wB;
    s += thanh(x2, yc - c * 0.75, w, c * 1.5, x.k === 'tot' ? M.xanh : x.k === 'bao_dong' ? M.do : M.xam); const p = ptLech(x.dt, x.dt_moc);
    if (n0(x.dt_moc) > 0) { const xm = x2 + (n0(x.dt_moc) / mx) * wB; s += L(xm, yc - c * 1.15, xm, yc + c * 1.15, '#FFFFFF', 4) + L(xm, yc - c * 1.15, xm, yc + c * 1.15, M.chu, 1.8); }
    s += T(W, yc + c * 0.35, `${soCd(n0(x.dt) / 1e6)}${p == null ? '' : '  ' + chuPt(p)}`, { c, b: true, a: 'end' });
    y += H1; s += L(0, y, W, y, M.luoi, 0.6); y += 2;
  }
  return svg(W, y, s, 'Ba nhóm cửa hàng');
}

/* ===================== 11. Lý do khách không mua ===================== */
const lyDo = (goi) => { const k = goiDh(goi).tong?.khach || goiDh(goi).tb?.khach; const ds = (k?.ly_do || []).filter((x) => n0(x.so) > 0).sort((a, b) => b.so - a.so); return n0(k?.phien) >= 50 && ds.length ? { k, ds } : null; };
function khachLyDo(goi, { rong: W, co: c, ts }) {
  const q = lyDo(goi); if (!q) return null;
  const ds = q.ds.slice(0, Number(ts.n) || 6), tong = q.ds.reduce((s, x) => s + n0(x.so), 0), wT = Math.min(W * 0.46, Math.max(...ds.map((x) => rongChu(x.ten, c))) + 8), hang = c * 2.05, wV = rongChu('000 (00%)', c, true) + 6, mx = ds[0].so;
  let s = T(0, c, `Theo ${so(q.k.so_ch)} cửa hàng có ghi nhận, ${so(q.k.khong_mua ?? tong)} khách không mua trên ${so(q.k.phien)} lượt`, { c: c * 0.95, f: M.chu3 }), y = c * 1.9;
  ds.forEach((x, i) => { const yc = y + hang / 2, w = Math.max(1, (x.so / mx) * (W - wT - wV)); s += T(0, yc + c * 0.35, vua(x.ten, wT - 6, c), { c }) + thanh(wT, yc - c * 0.6, w, c * 1.2, i === 0 ? M.teal : M.tealNhat) + T(wT + w + 4, yc + c * 0.35, `${so(x.so)} (${so((x.so / tong) * 100)}%)`, { c, b: i === 0 }); y += hang; });
  return svg(W, y + 2, s, 'Lý do khách không mua');
}

/* ===================== 12. Một cửa hàng: doanh thu và giờ công 14 ngày ===================== */
function nsCh(goi, { rong: W, co: c, ts, cao }) {
  const dh = goiDh(goi), ch = timCh(goi, ts.ma_ch); if (!ch || !Array.isArray(ch.sp14) || ch.sp14.length < 5) return null;
  const a = ch.sp14.map(n0), g = Array.isArray(ch.gio14) && ch.gio14.length === a.length ? ch.gio14.map(n0) : null, d14 = Array.isArray(ch.diem14) && ch.diem14.length === a.length ? ch.diem14.map((v, i) => Math.max(0, n0(v) - a[i])) : null, doi = d14?.some((v) => v > 0) ? d14 : null, n = a.length;
  const ngay = a.map((_, i) => { const d = new Date(dh.den + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - (n - 1 - i)); return d.toISOString().slice(0, 10); });
  const H = cao || (g ? Math.max(190, Math.min(240, W * 0.44)) : 150), tT = c * 1.5, h1 = g ? (H - c * 1.9) * 0.56 : H - c * 1.9, trai = c * 2.8, phai = W - 2, o = (phai - trai) / n, w = Math.min(20, o * 0.62);
  const o1 = (y1, y2, ds, ds2, f, ten, mau, mau2, moc, tenM) => {
    const t = ds.map((v, i) => v + (ds2 ? ds2[i] : 0)), mx = Math.max(...t, n0(moc)), b = buocDep(mx, 2), tran = Math.ceil((mx * 1.05) / b) * b || 1, Y = (v) => y2 - (v / tran) * (y2 - y1);
    let s = T(0, y1 - c * 1.1, ten, { c: c * 0.98, b: true, f: M.chu2 }) + lucNgang({ trai, phai, Y, tran, b, c: c * 0.9, f });
    ds.forEach((v, i) => { const X = trai + o * i + (o - w) / 2, cu = i === n - 1; s += ds2 ? O(X, Y(v), w, y2 - Y(v), cu ? mau[0] : mau[1]) + cotDung(X, Y(t[i]), w, Y(v) - Y(t[i]) - 0.8, cu ? mau2[0] : mau2[1]) : cotDung(X, Y(v), w, y2 - Y(v), cu ? mau[0] : mau[1]); if (cu) s += T(X + w / 2, (n0(moc) > t[i] && Y(t[i]) - Y(moc) < c * 1.5 ? Y(moc) : Y(t[i])) - c * 0.4, f(t[i], 1), { c, b: true, f: M.hong, a: 'middle' }); });
    if (n0(moc) > 0) s += L(trai, Y(moc), phai, Y(moc), M.chu, 1, '5 3') + T(W, y1 - c * 1.1, [`Vạch đứt, ${tenM}: ${f(moc, 1)}`, `Vạch đứt, trung bình: ${f(moc, 1)}`, `Vạch đứt: ${f(moc, 1)}`].find((z) => rongChu(z, c * 0.92) < W - rongChu(ten, c * 0.98, true) - 10) || '', { c: c * 0.92, f: M.chu2, a: 'end' });
    return s;
  };
  let s = o1(tT + c * 1.3, h1, a, doi, (v, l) => so(v / 1e6, l ? 1 : v < 5e6 ? 1 : 0), doi ? 'Triệu đồng: cửa hàng (đậm), đội sale (nhạt)' : 'Doanh thu, triệu đồng', [M.teal, M.tealNhat], [M.vang, M.vangNhat], doi ? ch.dt_diem_moc : ch.dt_moc, thuongDau(tenMoc(dh)));
  if (g) s += o1(h1 + c * 3, H - c * 1.9, g, null, (v) => so(v), 'Giờ công', ['#5B6B7B', '#BAC4CD'], null, ch.gio_xua, 'trước đây ở cùng doanh thu');
  for (let i = n - 1; i >= 0; i -= o < rongChu('00/00', c * 0.92) + 4 ? 2 : 1) s += Tm(trai + o * (i + 0.5), H - c * 0.55, ddmm(ngay[i]), W, { c: c * 0.92, f: i === n - 1 ? M.hong : M.chu3, b: i === n - 1 });
  return svg(W, H, s, `Doanh thu và giờ công 14 ngày của ${ch.ten}`);
}

/* ===================== danh mục ===================== */
// hep: vẽ đẹp ở nửa bề rộng trang (đặt cạnh lời văn được)
const DS = {
  dt_ngay: { ten: 'Doanh thu theo ngày', ve: dtNgay, co: (g, ts) => catNgay(goiDh(g), ts.n).length >= 5 },
  quay_doi: { ten: 'Doanh thu cửa hàng và đội sale', ve: quayDoi, co: (g, ts) => { const d = catNgay(goiDh(g), ts.n); return d.length >= 10 && coDoi(d); } },
  gio_trong_ngay: { ten: 'Doanh thu theo giờ trong ngày', hep: 1, ve: gioTrongNgay, co: (g) => gioMo(goiDh(g)).filter((x) => n0(x.dt) > 0).length >= 4 },
  vi_sao_cau: { ten: 'Vì sao doanh thu tăng giảm', hep: 1, ve: viSaoCau, co: (g, ts) => !!dsCau(g, ts) && !!goiDh(g).moc },
  lech_ch: { ten: 'Cửa hàng tăng và giảm nhiều nhất', hep: 1, ve: lechCh, co: (g, ts) => dsLech(g, ts).length >= 2 },
  ma_tran: { ten: 'Doanh thu tăng giảm và doanh thu mỗi giờ công', ve: maTran, co: (g, ts) => dsMaTran(g, ts).length >= 6 },
  co_cau: { ten: 'Doanh thu cửa hàng theo nhóm hàng', ve: coCau, co: (g, ts) => !!dsCoCau(g, ts) },
  dt_gio_ngay: { ten: 'Doanh thu mỗi giờ công theo ngày', hep: 1, ve: dtGioNgay, co: (g, ts) => catNgay(goiDh(g), ts.n).filter((x) => coSo(x.dt_gio) && n0(x.gio) > 0).length >= 5 },
  nguoi_theo_gio: { ten: 'Số người có mặt và khách mua theo giờ', hep: 1, ve: nguoiTheoGio, co: (g) => { const x = gioMo(goiDh(g)); return x.some((k) => n0(k.ng_gio) > 0) && x.some((k) => n0(k.dt) > 0); } },
  top_chinh: { ten: 'Hàng chính bán chạy', hep: 1, ve: (g, o) => top(g, o, 'chinh'), co: (g) => layTop(g, 'chinh').length >= 2 },
  top_sale: { ten: 'Hàng sale bán chạy', hep: 1, ve: (g, o) => top(g, o, 'sale'), co: (g) => layTop(g, 'sale').length >= 2 },
  nhom_ch: { ten: 'Ba nhóm cửa hàng', ve: nhomCh, co: (g) => ['tot', 'thuong', 'bao_dong'].some((k) => n0(goiDh(g).nhom?.[k]?.so) > 0) },
  khach_ly_do: { ten: 'Lý do khách không mua', hep: 1, ve: khachLyDo, co: (g) => !!lyDo(g) },
  ns_ch: { ten: 'Doanh thu và giờ công của cửa hàng', hep: 1, ve: nsCh, co: (g, ts) => (timCh(g, ts.ma_ch)?.sp14 || []).length >= 5 },
};
export const LOAI_BD = Object.keys(DS);
export const TEN_BD = Object.fromEntries(LOAI_BD.map((k) => [k, DS[k].ten]));
export const hepDuoc = (loai) => !!DS[loai]?.hep;
export function coDuLieu(loai, goi, ts = {}) {
  if (loai === 'ns_bang') return (Array.isArray(goi?.ns?.nguoi?.can_nghi) && goi.ns.nguoi.can_nghi.length > 0) || (Array.isArray(ts?.ds) && ts.ds.length > 0 && Array.isArray(goi?.ns?.ch) && goi.ns.ch.some((c) => ts.ds.includes(c?.ma)));
  try { return !!DS[loai]?.co(goi, ts || {}); } catch { return false; }
}
export function ve(loai, goi, { rong = 511, co = 8.5, ts = {}, cao, man = false } = {}) {
  if (!coDuLieu(loai, goi, ts)) return null;
  try { const s = DS[loai].ve(goi, { rong, co, ts: ts || {}, cao, man }); return s && !/NaN|undefined|Infinity/.test(s) ? s : null; } catch { return null; }
}
// tiêu đề tự đặt khi AI bỏ trống
export const tieuBd = (k, goi) => k.tieu || (k.loai === 'ns_ch' ? `Doanh thu và giờ công của ${tenGon(timCh(goi, k.ts?.ma_ch)?.ten)}` : k.loai === 'quay_doi' && k.ts?.onl !== false && coOnl(catNgay(goiDh(goi), k.ts?.n)) ? 'Doanh thu cửa hàng, đội sale và TikTok cửa hàng' : TEN_BD[k.loai]);
