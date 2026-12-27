// NEW - 26/12/2026 (3.259.0): BÁO CÁO PHÂN TÍCH TP.HCM, tệp riêng, tách khỏi báo cáo ngày (kieu 'pt' đi với báo cáo ngày, 'pt_tuan' đi với báo cáo tuần).
//   Tên trên báo cáo: "Báo cáo khu vực Sài Gòn" (anh Hân đặt 27/12). Thứ tự: bốn số chính → thông tin thêm từ cửa hàng → thực trạng và việc cần làm → ba nhóm theo dõi → từng cửa hàng → các phần phân tích khu vực.
//   Báo cáo ngày thì số chính ở mọi phần là số của NGÀY báo cáo, trung bình chỉ nằm ở một dòng để đối chiếu.
//   Ba nhóm theo dõi mỗi ngày (thay cách chia theo doanh thu 30 ngày): cao đặc biệt từ 7 triệu; thấp đặc biệt dưới 2 triệu, không tính nơi đội sale bán trên 15 triệu; 5 nơi hiệu quả giờ công cao nhất. Cùng tiêu chí với danh sách mời chia sẻ ở app Chấm công.
//   Câu ngắn, dễ hiểu, ít số, không câu nước đôi. Việc nào chưa có cách làm thì để dòng trống để ghi tay. Không nêu tên nhân viên.
import { To, X0, W, DAY, C, so, tien, lech, pt, mauLech, ddmm, congNgay, sum, noi } from './khung.js';
import { KHO } from './ve.js';
import { dungSo } from './so_lieu.js';
import { duLieu, viSaoGiam, viSaoTang, chamLai, hoa, cau, sv, LY } from './chu.js';
import { xepKe, rutRa, gioMay, don } from './cua_hang_bao.js';

const THU = ['Chủ nhật', 'thứ Hai', 'thứ Ba', 'thứ Tư', 'thứ Năm', 'thứ Sáu', 'thứ Bảy'], thu = (d) => THU[new Date(d + 'T12:00:00Z').getUTCDay()], B = (t) => `**${t}**`;
const X1 = '#EAF5EF', D1 = '#FCEDEC', TEN_BC = { HCM: 'Sài Gòn' }, tenBC = (S) => TEN_BC[S.kv] || S.tenKv;
const CAO = 7e6, THAP = 2e6, DOI_CAO = 15e6;   // ngưỡng ba nhóm theo dõi, theo doanh thu trong cửa hàng của ngày
const VIEC_HANG = 'Làm việc với phòng điều phối hàng hóa để chuyển hàng đến cửa hàng vào lần đi hàng gần nhất.';

/* ---------- khung vẽ ---------- */
const con = (g, h) => { if (g.y + h > DAY) trangTiep(g); };
function trangTiep(g) { g.moTrang('Tiếp theo', '', ''); g.y -= 14; }
function muc(g, S, ten, h = 70) { con(g, h); g.y += 8; g.hopTron(X0, g.y, 20, 20, 4, C.chu); g.chu(String(++g._stt), X0 + 10, g.y + 14.6, { c: 12, k: 'B', m: C.trang, a: 'g' }); g.chu(ten, X0 + 28, g.y + 15, { c: 14, k: 'B' }); g.y += 27; }
function oSo(g, S, ds) { con(g, 60); const n = ds.length, w = (W - 6 * (n - 1)) / n, y = g.y; ds.forEach(([t, v, p, m], i) => { const x = X0 + i * (w + 6); g.hopTron(x, y, w, 46, 4, C.nen); g.chuVua(t, x + 8, y + 13, w - 12, { c: 8.4, m: C.chu2 }); g.chuVua(v, x + 8, y + 30, w - 12, { c: 15.5, k: 'B', m: m && !p ? m : C.chu }); if (p) g.chuVua(p, x + 8, y + 41, w - 12, { c: 8, k: 'S', m: m || C.chu3 }); }); g.y += 53; }
function doan(g, S, t) { const h = g.ngat(t, W, 10.2).length * 10.2 * 1.5; con(g, Math.min(h, 60) + 2); g.y += g.doan(t, X0, g.y, W, { c: 10.2, lh: 1.5 }) + 5; }
function nhoMuc(g, S, t, h = 60) { con(g, h); g.y += 3; g.chu(t, X0, g.y + 10, { c: 11, k: 'B' }); g.y += 16; }
// một cửa hàng: khung số bên trái, lời phân tích bên phải
function the(g, S, ten, v, phu, mp, nhan, mn, loi, nen) {
  const xt = X0 + 134, r = W - 134 - 6, dg = g.ngat(loi, r, 9.7), h = Math.max(44, dg.length * 9.7 * 1.42 + (nhan ? 15 : 3) + 7); con(g, h + 4); const y = g.y; g.hopTron(X0, y, 124, h, 4, nen || C.nen); g.chuVua(ten, X0 + 8, y + 14, 110, { c: 10, k: 'B' }); g.chu(v, X0 + 8, y + 30, { c: 15, k: 'B' }); g.chuVua(phu, X0 + 8, y + 40.5, 110, { c: 8, k: 'S', m: mp || C.chu3 });
  let yt = y + 1; if (nhan) { g.chu(nhan, xt, y + 11, { c: 9.6, k: 'B', m: mn }); yt = y + 14; } g.doan(loi, xt, yt, r, { c: 9.7, lh: 1.42 }); g.y += h + 5;
}
// hai cột: tên ý bên trái, bên phải là một đoạn hoặc danh sách, mỗi cửa hàng một dòng
function yRut(g, ds) {
  const x = X0 + 128, r = W - 128, o = { c: 10, lh: 1.42 }; for (const [t, l] of ds) { const v = [l].flat(), hs = v.map((q) => g.caoDoan(q, r, o)), h = Math.max(27, sum(hs, (q) => q) + (v.length - 1) * 2.5 + 11); con(g, h); g.ke(X0, g.y, X0 + W, g.y, C.ke, 0.6); g.doan(t, X0, g.y + 5, 118, { c: 10.4, k: 'B', lh: 1.3 }); let y = g.y + 5; v.forEach((q, i) => { g.doan(q, x, y, r, o); y += hs[i] + 2.5; }); g.y += h; } g.ke(X0, g.y, X0 + W, g.y, C.ke, 0.6); g.y += 8;
}

/* ---------- thực trạng và việc cần làm: việc để trống thì có dòng chấm để ghi tay ---------- */
function bangViec(g, S, ds) {
  const cx = [X0 + 6, X0 + 120, X0 + 330], r1 = cx[2] - cx[1] - 14, r2 = X0 + W - cx[2], o = { c: 9.6, lh: 1.38 }, dau = () => { for (const [t, x] of [['Cửa hàng', cx[0]], ['Thực trạng', cx[1]], ['Việc cần làm để thay đổi', cx[2]]]) g.chu(t, x, g.y + 9, { c: 9, k: 'S', m: C.chu2 }); g.y += 15; };
  // chung = một câu cho cả nhóm, ghi một lần ở cột phải
  const nhom = [['Hàng sale', ds.filter((k) => k.viec.sale).map((k) => [k, ...k.viec.sale])], ['Hàng hóa', ds.filter((k) => k.viec.hang).map((k) => [k, k.viec.hang, '']), VIEC_HANG], ['Mặt tiền và lối vào', ds.filter((k) => k.viec.ngoai).map((k) => [k, k.viec.ngoai, ''])]].filter((x) => x[1].length); dau();
  for (const [ten, v, chung] of nhom) {
    v.sort((a, b) => a[0].q7 - b[0].q7); const cao = (x) => Math.max(g.caoDoan(x[1], r1, o) + 9, chung ? 24 : x[2] ? g.caoDoan(x[2], r2, o) + 9 : 38), hc = chung ? g.caoDoan(chung, r2, o) + 9 : 0; if (g.y + 18 + Math.max(cao(v[0]), hc) > DAY) { trangTiep(g); dau(); } g.hop(X0, g.y, W, 17, C.nen); g.chu(ten, cx[0], g.y + 12, { c: 10.2, k: 'B' }); g.y += 17; let y0 = g.y; if (chung) g.doan(chung, cx[2], g.y + 4, r2, { ...o, k: 'S' });
    v.forEach((x, i) => { const h = cao(x); if (g.y + h > DAY) { trangTiep(g); dau(); y0 = g.y; if (chung) g.doan(chung, cx[2], g.y + 4, r2, { ...o, k: 'S' }); } else if (i) g.ke(X0, g.y, chung ? cx[2] - 12 : X0 + W, g.y, C.ke, 0.6); g.chuVua(x[0].ten, cx[0], g.y + 14, cx[1] - cx[0] - 8, { c: 10, k: 'B' }); g.doan(x[1], cx[1], g.y + 4, r1, o); if (!chung) { if (x[2]) g.doan(x[2], cx[2], g.y + 4, r2, o); else for (const y of [g.y + h - 20, g.y + h - 5]) g.ke(cx[2], y, X0 + W, y, '#A9B3BC', 0.6, '1 2.4'); } g.y += h; }); g.y = Math.max(g.y, y0 + hc); g.ke(X0, g.y, X0 + W, g.y, C.ke, 0.6); g.y += 5; }
  g.y += 4;
}
/* ---------- ba nhóm cửa hàng theo dõi ---------- */
export function nhomTheoDoi(S, X) {   // chọn theo doanh thu trong cửa hàng của kỳ báo cáo
  const tb = (d) => S.goi.pt?.tb30?.[d.ma] ?? sum(d.ngay.slice(0, -1), (v) => v[0] + v[1]) / Math.max(1, d.ngay.length - 1) * 1000, v = X.ds.map((d) => ({ d, tb: tb(d), doi: d.doi?.nay || 0, gio: d.gc > 0 ? d.nay / d.gc : 0 }));
  const cao = v.filter((x) => x.d.nay >= CAO).sort((a, b) => b.d.nay - a.d.nay), thap = v.filter((x) => x.d.nay < THAP && x.doi <= DOI_CAO).sort((a, b) => a.d.nay - b.d.nay), gio = v.filter((x) => x.gio > 0).sort((a, b) => b.gio - a.gio).slice(0, 5), manh = new Set([...cao].filter((x) => x.d.nay > x.tb).sort((a, b) => (b.d.nay - b.tb) - (a.d.nay - a.tb)).slice(0, 5).map((x) => x.d.ma));
  const nhom = {}; for (const x of gio) nhom[x.d.ma] = 'gio'; for (const x of thap) nhom[x.d.ma] = 'thap'; for (const x of cao) nhom[x.d.ma] = 'cao'; return { cao, thap, gio, manh, nhom, hang: Object.fromEntries(gio.map((x, i) => [x.d.ma, i + 1])), v: Object.fromEntries(v.map((x) => [x.d.ma, x])) };
}
function bangNhom(g, S, T, daKe) {
  const cot = [['Doanh thu', 156], ['Hàng chính', 208], ['Hàng sale', 256], ['Số đơn', 292], ['Giờ công', 334], ['Bán/giờ công', 393], ['TB 30 ngày', 446], ['So với TB', W - 6]], H = 18, dau = () => { g.chu('Cửa hàng', X0 + 6, g.y + 9, { c: 8.6, k: 'S', m: C.chu2 }); for (const [t, x] of cot) g.chu(t, X0 + x, g.y + 9, { c: 8, k: 'S', m: C.chu2, a: 'r' }); g.y += 14; };
  const ds = [['Cao đặc biệt', `bán từ ${tien(CAO)} trở lên`, T.cao, C.xanh], ['Thấp đặc biệt', `bán dưới ${tien(THAP)}, không tính nơi có đội sale bán trên ${tien(DOI_CAO)}`, T.thap, C.do], ['Hiệu quả giờ công', '5 cửa hàng bán được nhiều nhất trên mỗi giờ công', T.gio, C.chinh]]; con(g, 80); dau();
  for (const [ten, phu, v, m] of ds) {
    if (g.y + 20 + H * Math.min(2, v.length) > DAY) { trangTiep(g); dau(); } g.hop(X0, g.y, W, 18, C.nen); g.hop(X0, g.y, 3, 18, m); const w = g.chu(ten, X0 + 9, g.y + 12.6, { c: 10.4, k: 'B' }); g.chu(v === T.gio ? phu : `${phu}, có ${v.length} cửa hàng`, X0 + 9 + w + 7, g.y + 12.6, { c: 9, m: C.chu2 }); g.y += 18;
    v.forEach((x, i) => { if (g.y + H > DAY) { trangTiep(g); dau(); } else if (i) g.ke(X0, g.y, X0 + W, g.y, C.ke2, 0.5); const q = x.d.x.q[S.P], p = lech(x.d.nay, x.tb), y = g.y + 12.6, ke = daKe.has(x.d.ma), manh = v === T.cao && T.manh.has(x.d.ma); if (manh) g.hopTron(X0 + W - 62, g.y + 2, 62, H - 4, 3, X1); g.chuVua(x.d.ten, X0 + 6, y, 116, { c: 9.8, k: ke ? 'B' : 'R' });
      const gt = [[tien(x.d.nay), 'B'], [tien(q.c)], [tien(q.s)], [so(q.d, S.NGAY ? 0 : 1)], [x.d.gc > 0 ? so(x.d.gc, 1) : '—'], [x.gio ? tien(x.gio) : '—', v === T.gio ? 'B' : 'R'], [tien(x.tb)], [pt(p), 'S', mauLech(p)]]; gt.forEach(([t, k, mm], j) => g.chu(t, X0 + cot[j][1], y, { c: j ? 9.4 : 10.2, k: k || 'R', m: mm || C.chu, a: 'r' })); g.y += H; }); g.ke(X0, g.y, X0 + W, g.y, C.ke, 0.6); g.y += 6; }
  g.y += 2;
}
/* ---------- hai hình: giờ khách mua, mức giá khách mua ---------- */
function haiHinh(g, S, ds) {
  const P = S.goi.pt || {}, tg = {}; for (const x of Object.values(P.gio || {})) for (const h in x) tg[h] = (tg[h] || 0) + x[h]; const gm = gioMay(tg), bh = P.gia?.BH, gia = [...(bh?.top || [])].slice(0, 5).sort((a, b) => a[0] - b[0]); if (!gm || gia.length < 3) return; con(g, 150); const y = g.y + 4, w1 = W * 0.58, w2 = W - w1 - 22, x2 = X0 + w1 + 22, H = 74;
  const hs = []; for (let h = 8; h <= 21; h++) hs.push([h, tg[h] || 0]); const mx = Math.max(...hs.map((v) => v[1])), bw = w1 / hs.length, yb = y + 30 + H, tong = sum(Object.values(tg), (v) => v);
  g.chu('Giờ khách mua của khu vực, % số đơn 30 ngày', X0, y + 9, { c: 10.4, k: 'B' }); hs.forEach(([h, n], i) => { const c = n / mx * H * 0.86, x = X0 + i * bw + 3, cao = h >= gm.tu && h < gm.den; g.cot(x, yb - c, bw - 6, c, cao ? C.chinh : C.cu); g.chu(so(n / tong * 100), x + (bw - 6) / 2, yb - c - 3, { c: 8.6, k: cao ? 'B' : 'R', a: 'g', m: cao ? C.chu : C.chu2 }); g.chu(String(h), x + (bw - 6) / 2, yb + 10, { c: 8.4, m: C.chu2, a: 'g' }); }); g.ke(X0, yb, X0 + w1, yb, C.ke, 0.6);
  g.chu('Mức giá mũ bán ra, % số mũ 7 ngày', x2, y + 9, { c: 10.4, k: 'B' }); const m2 = Math.max(...gia.map((v) => v[1])), hg = (H + 24) / gia.length; gia.forEach(([p, n], i) => { const z = y + 20 + i * hg, l = n / m2 * (w2 - 74); g.chu(so(p), x2 + 30, z + hg / 2 + 3, { c: 9.6, k: 'S', a: 'r' }); g.thanh(x2 + 36, z + 2, l, hg - 5, p < 450 ? C.sale : C.chinh); g.chu(`${so(n / bh.tong * 100)}%`, x2 + 36 + Math.max(l, 1.5) + 5, z + hg / 2 + 3, { c: 9.6, k: 'B' }); }); g.y = yb + 20;
}
/* ---------- thẻ từng cửa hàng: bốn ô số, rồi lời báo và nhận xét ---------- */
function bonO(S, k) {
  if (k.so) {   // báo cáo ngày: số của riêng ngày báo cáo
    const n = `ngày ${S.nhan.nay}`, ct = (h) => { const a = k.so.ct?.[`${h}_BH`]?.[1] || 0, b = k.so.ct?.[`${h}_NV`]?.[1] || 0, v = [a && `${so(a)} mũ bảo hiểm`, b && `${so(b)} nón vải`].filter(Boolean); return v.join(', ') || 'không bán'; };
    const a = [[k.dang ? 'Doanh thu trong cửa hàng' : `Doanh thu ${n}`, tien(k.so.nay), `hôm trước ${tien(k.so.hom)}`, k.so.hom > 0 ? lech(k.so.nay, k.so.hom) : null], ['Số đơn', so(k.so.don), `hôm trước ${so(k.so.donHom)}`, null]], dn = k.doiNay || 0;
    return k.dang ? [...a, [`Đội sale bán ${n}`, tien(dn), `trung bình ${tien(k.x.doi.dt)} mỗi ngày`, null], ['Đội sale bán từ', ddmm(k.px.doi?.tu || k.x.doi.tu), `${so(k.x.doi.n)} ngày`, null]] : [...a, ['Hàng chính', tien(k.so.c), ct('C'), null], ['Hàng sale', tien(k.so.s), ct('S'), null]];
  }   // [nhãn, số 7 ngày qua, dòng dưới, chênh lệch | null]
  const t11 = (v, f = tien) => `tháng 11: ${f(v)}`, dt = ['Doanh thu ngày', tien(k.s.dt7), t11(k.s.dt11), k.q7]; if (k.dang) { const q = k.px.doi; return [['Đội sale bán mỗi ngày', tien(k.x.doi.dt), `${so(k.x.doi.don)} đơn mỗi ngày`, null], q && q.n >= 12 ? ['Đội sale 7 ngày gần đây', tien(q.cuoi), `7 ngày đầu: ${tien(q.dau)}`, lech(q.cuoi, q.dau)] : ['Đội sale bán từ', ddmm(q?.tu || k.x.doi.tu), `${so(k.x.doi.n)} ngày`, null], ['Doanh thu trong cửa hàng', tien(k.s.dt7), t11(k.s.dt11), null], ['Số đơn trong cửa hàng', don(k.x.doi.trong), t11(k.s.don11, don), null]]; }
  return [dt, ['Số đơn ngày', don(k.s.don7), t11(k.s.don11, don), lech(k.s.don7, k.s.don11)], ...(k.ra ? [['Mũ bảo hiểm', tien(k.ra.bh), t11(k.ra.bh0), lech(k.ra.bh, k.ra.bh0)], ['Nón vải', tien(k.ra.nv), t11(k.ra.nv0), lech(k.ra.nv, k.ra.nv0)]] : [])];
}
function theKe(g, S, k, ngay, chiDo) {
  const xt = X0 + 128, r = W - 128, o = { c: g._gon ? 9.3 : 9.6, lh: g._gon ? 1.36 : 1.4 }, C1 = (ds) => ds.map((t) => hoa(t).replace(/[.\s]+$/, '') + '.').join(' '), gm = k.gioM, gio = [k.gioK && `cửa hàng đông khách vào ${k.gioK[0]}`, gm && `số đơn 30 ngày nhiều nhất từ ${gm.tu} đến ${gm.den} giờ`].filter(Boolean);
  const tbM = k.so && !k.dang ? `7 ngày qua ${tien(k.s.dt7)}${k.sale && k.sale.n >= 3 && k.sale.n !== 7 ? `, từ khi mở sale ${tien(k.sale.dt)}` : ''}, tháng 11 là ${tien(k.s.dt11)}.` : k.so ? `trong cửa hàng 7 ngày qua ${tien(k.s.dt7)}, tháng 11 là ${tien(k.s.dt11)}.` : '';
  const ds = [[`Chia sẻ từ cửa hàng${k.so && k.ngay !== S.D ? ` ngày ${ddmm(k.ngay)}` : ''}`, C1(k.ke)], ['Khách hỏi mua', C1(k.tim)], ['Tồn kho', C1(k.ton)], ['Giờ khách mua', C1(gio)], ['Trung bình mỗi ngày', tbM], ['Nhận xét', C1(k.so1)]].filter((x) => x[1]).map(([a, b]) => `**${a}:** ${b}`), HO = 41;
  const h = Math.max(96, 17 + HO + 5 + sum(ds, (t) => g.caoDoan(t, r, o) + 2.6) + 7); if (chiDo) return h; const y = g.y; g.hopTron(X0, y, 116, h - 6, 4, C.nen); g.chuVua(k.ten, X0 + 8, y + 15, 102, { c: 11, k: 'B' }); if (k.g) g.chuVua(k.g, X0 + 8, y + 27, 102, { c: 8.4, m: C.chu2 });
  // 14 ngày gần đây trong cửa hàng: hàng chính, hàng sale
  const D = (ngay || []).slice(-14), con = h - 6 - 34, mx = Math.max(...D.map((v) => Math.max(v[0], 0) + Math.max(v[1], 0)), 0); if (D.length === 14 && mx > 0 && con > 40) { const hb = Math.min(con - 26, 50), yb = y + h - 21, bw = 100 / 14; let cao = false; D.forEach((v, i) => { const a = Math.max(v[0], 0) / mx * hb, b = Math.max(v[1], 0) / mx * hb, x = X0 + 8 + i * bw; if (a > 0) g.hop(x, yb - a, bw - 1.6, a, C.chinh); if (b > 0) g.hop(x, yb - a - b, bw - 1.6, b, C.sale); if (!cao && a + b > hb - 0.01) { cao = true; const w = g.rong(so(mx), 8, 'S') / 2; g.chu(so(mx), Math.min(X0 + 108 - w, Math.max(X0 + 8 + w, x + bw / 2)), yb - hb - 2.5, { c: 8, k: 'S', m: C.chu2, a: 'g' }); } }); g.ke(X0 + 8, yb, X0 + 108, yb, '#B9C2CA', 0.6); g.chu(ddmm(congNgay(S.D, -13)), X0 + 8, yb + 10, { c: 8, m: C.chu3 }); g.chu(ddmm(S.D), X0 + 108, yb + 10, { c: 8, m: C.chu3, a: 'r' }); }
  g.chu(k.nhan, xt, y + 11.5, { c: 10.8, k: 'B', m: k.m }); const v = bonO(S, k), w = (r - 5 * (v.length - 1)) / v.length, yo = y + 17; v.forEach(([a, b, c, d], i) => { const x = xt + i * (w + 5); g.ke(x, yo + 1, x + w, yo + 1, C.ke, 0.8); g.chuVua(a, x, yo + 11.5, w, { c: 8.2, m: C.chu2 }); const wb = g.chu(b, x, yo + 25, { c: 13, k: 'B' }); if (d != null) g.chuVua(pt(d), x + wb + 5, yo + 25, w - wb - 5, { c: 8.4, k: 'S', m: mauLech(d) }); g.chuVua(c, x, yo + 35.5, w, { c: 8.2, m: C.chu3 }); });
  let z = yo + HO + 1; for (const t of ds) z += g.doan(t, xt, z, r, o) + 2.6; g.y += h + 1; return h;
}
// xếp thẻ vào trang: thẻ kế tiếp không vừa thì lấy thẻ gần sau đó vừa chỗ trống, để không bỏ trắng cuối trang
function xepThe(g, S, K, X) { const v = [...K], ng = (k) => X.cua(k.ma)?.ngay; while (v.length) { let i = v.slice(0, 5).findIndex((k) => g.y + theKe(g, S, k, null, true) <= DAY + 5); if (i < 0) { trangTiep(g); i = 0; } const [k] = v.splice(i, 1); theKe(g, S, k, ng(k)); } }

/* ---------- báo cáo ---------- */
// tiêu đề và câu đầu của từng cửa hàng theo ngày báo cáo, để biết vì sao nơi đó được theo dõi
function theoNgay(S, X, T, k) {
  const t = T.nhom[k.ma], d = X.cua(k.ma), n = `ngày ${S.nhan.nay}`, so7 = ['giu', 'nv', 'mat', 'mat2', 're', 'giam'].includes(k.loai), moc = k.sale && k.sale.n >= 3 ? [k.sale.dt, 'từ khi mở sale'] : d?.tr > 0 ? [d.tr, '7 ngày trước'] : null, p = moc && lech(k.so.nay, moc[0]);
  k.g = { cao: 'Nhóm cao đặc biệt', thap: 'Nhóm thấp đặc biệt', gio: 'Nhóm hiệu quả giờ công' }[t] || null; k.doiNay = d?.doi?.nay || 0; if (so7 && k.so1[0]) k.so1 = [`7 ngày qua ${k.so1[0]}`, ...k.so1.slice(1)];
  if (p != null && !k.dang && k.loai !== 'sale_moi' && Math.abs(p) >= 5) k.so1 = [`${n} bán ${sv(p)} so với trung bình ${moc[1]}`, ...k.so1]; if (t === 'gio' || (T.hang[k.ma] && t !== 'thap')) k.so1.push(`mỗi giờ công bán ${tien(T.v[k.ma].gio)}, đứng thứ ${T.hang[k.ma]} khu vực`);
  if (k.dang || k.loai === 'sale_moi') return; [k.nhan, k.m] = t === 'cao' ? [T.manh.has(k.ma) ? 'Doanh thu tăng mạnh' : 'Doanh thu cao', C.xanh] : t === 'gio' ? ['Bán hiệu quả trên giờ công', C.xanh] : t === 'thap' ? (k.sale ? [k.so.nay < k.sale.dt * 0.9 ? `Đang sale, ${n} bán thấp` : 'Đang sale, doanh thu còn thấp', C.vang] : ['Doanh thu thấp, chưa mở sale', C.do]) : [k.nhan, k.m];
}
function veHet(g, S) {
  g._stt = 0; const X = duLieu(S), { ds, M } = X, { G, P, A, NGAY } = S, T7 = S.T7, nay = NGAY ? `ngày ${S.nhan.nay}` : '7 ngày qua', moi = NGAY ? '' : ' mỗi ngày', T = nhomTheoDoi(S, X), K0 = xepKe(S), daKe = new Set(K0.map((k) => k.ma)), th = { cao: 0, gio: 1, thap: 2 }, vt = (k) => th[T.nhom[k.ma]] ?? 3;
  if (NGAY && !S._theoNgay) { S._theoNgay = true; for (const k of K0) theoNgay(S, X, T, k); } const K = NGAY ? [...K0].sort((a, b) => vt(a) - vt(b) || b.so.nay - a.so.nay) : K0;
  const daNoi = (v) => { const t = v.filter((d) => daKe.has(d.ma)); return t.length ? `${noi(t.map((d) => d.ten))}: xem ở phần Từng cửa hàng.` : ''; }, conLai = (v) => v.filter((d) => !daKe.has(d.ma));
  g.moTrang('Tổng hợp', `Báo cáo ${NGAY ? '' : 'tuần '}khu vực ${tenBC(S)} ${NGAY ? S.nhan.nay : S.nhan.n7}/${S.D.slice(0, 4)}`, '');

  // bốn số chính
  const gc = S.nsT(S.ch, P, 'gq'), ng = S.nsT(S.ch, P, 'nq'), gc11 = S.nsT(S.ch, 't11', 'gq'), dg = A.dt / gc, dg11 = S.B.dt / gc11, p11 = lech(A.dt, S.B.dt), p7 = lech(A.dt, G[T7].tong.dt), ph = lech(A.dt, G.hom.tong.dt), n7 = (S.goi.tong?.ngay35 || []).slice(-7), tb = sum(n7, (x) => x.dt) / (n7.length || 1);
  oSo(g, S, [[`Doanh thu khu vực ${nay}`, tien(A.dt), `${pt(p11)} so với TB ngày tháng 11`, mauLech(p11)], NGAY ? ['So với hôm trước', pt(ph), `hôm trước ${tien(G.hom.tong.dt)}`, mauLech(ph)] : ['So với 7 ngày trước đó', pt(p7), `${tien(G[T7].tong.dt)} mỗi ngày`, mauLech(p7)], [`Giờ công${moi}`, so(gc), `${so(ng)} lượt người làm`, C.chu3], ['Doanh thu / giờ công', tien(dg), `${pt(lech(dg, dg11))} so với tháng 11`, mauLech(lech(dg, dg11))]]);
  g.y += g.doan('Cửa hàng, khu vực nào cần hỗ trợ hoặc có thắc mắc thì liên hệ để cùng xử lý.', X0, g.y, W, { c: 10.2, k: 'M', m: C.chu2, lh: 1.4 }) + 2;
  if (K.length) { muc(g, S, 'Thông tin thêm từ cửa hàng'); yRut(g, rutRa(S, K0)); haiHinh(g, S, K); if (K.some((k) => k.viec.sale || k.viec.hang || k.viec.ngoai)) { muc(g, S, 'Thực trạng và việc cần làm', 130); bangViec(g, S, K); } }

  // ba nhóm theo dõi
  const soV = NGAY ? '7 ngày trước' : '7 ngày trước đó', the7 = (d) => [lech(d.nay, d.tr) >= 100 ? `${pt(lech(d.nay, d.tr))} ${soV}` : `${pt(lech(d.nay, d.tr))} so với ${soV}`, mauLech(lech(d.nay, d.tr))];
  muc(g, S, 'Các nhóm cửa hàng cần theo dõi', 150); doan(g, S, `Chọn theo doanh thu trong cửa hàng ${NGAY ? `của ${nay}` : 'trung bình mỗi ngày của 7 ngày qua'}, gồm cả hàng chính và hàng sale.${K.length ? ` ${B('Tên in đậm')} là cửa hàng đã gửi chia sẻ, ô xanh là 5 nơi tăng mạnh nhất. Cửa hàng được mời chia sẻ gồm 5 nơi tăng mạnh nhất trong nhóm cao, các nơi thuộc nhóm thấp và 5 nơi hiệu quả giờ công.` : ''}`); bangNhom(g, S, T, daKe);
  const caoC = conLai(T.cao.map((x) => x.d)), thapC = conLai(T.thap.map((x) => x.d)); if (caoC.length) { nhoMuc(g, S, `Vì sao bán cao${K.length ? ', các nơi chưa có chia sẻ' : ''}`); for (const d of caoC.slice(0, 8)) the(g, S, d.ten, tien(d.nay), ...the7(d), null, null, d.nay < d.tr * 0.95 ? cau(['vẫn thuộc nhóm cao nhưng đang giảm', ...viSaoGiam(S, d)]) : cau(viSaoTang(S, d)), X1); }
  if (thapC.length) { nhoMuc(g, S, `Vì sao bán thấp${K.length ? ', các nơi chưa có chia sẻ' : ''}`); for (const d of thapC.slice(0, 8)) the(g, S, d.ten, tien(d.nay), ...the7(d), null, null, cau(viSaoGiam(S, d)), D1); }

  // từng cửa hàng
  if (K.length) { muc(g, S, 'Từng cửa hàng', 170); g.y -= 3; g.nhoChu(NGAY ? `Số to là số của ngày ${S.nhan.nay}. Hình nhỏ là doanh thu 14 ngày trong cửa hàng: xanh là hàng chính, vàng là hàng sale.` : 'Số to là trung bình mỗi ngày của 7 ngày qua, số nhỏ bên dưới là trung bình mỗi ngày của tháng 11. Hình nhỏ là doanh thu 14 ngày trong cửa hàng: xanh là hàng chính, vàng là hàng sale.', { truoc: 0 }); g.y += 6; xepThe(g, S, K, X); }

  // doanh thu khu vực
  muc(g, S, 'Doanh thu khu vực', 180); const hd = S.goi.ngoai?.hom_do || {}, k0 = NGAY ? 'hom' : T7, dc = G[P].c.dt - G[k0].c.dt, dsl = G[P].s.dt - G[k0].s.dt, mocT = NGAY ? 'hôm trước' : '7 ngày trước đó', so0 = ds.filter((d) => !(d.nay > 0)), so0t = so0.filter((d) => !d.coDoi && d.nguoi > 0), giamH = ds.filter((d) => !d.coDoi && d.hom - d.nay > 0).sort((a, b) => (b.hom - b.nay) - (a.hom - a.nay)).slice(0, 3);
  doan(g, S, `${hoa(nay)} khu vực bán ${B(tien(A.dt))}${moi}, ${B(sv(p11))} so với trung bình ngày của tháng 11, ${NGAY ? `${B(sv(ph))} so với hôm trước` : `${B(sv(p7))} so với 7 ngày trước đó`}. So với ${mocT}, hàng chính ${dc < 0 ? 'giảm' : 'tăng'} ${tien(Math.abs(dc))}, hàng sale ${dsl < 0 ? 'giảm' : 'tăng'} ${tien(Math.abs(dsl))}${moi}.`);
  if (n7.length === 7) { con(g, 92); const y = g.y + 4, bw = W / 7, mx = Math.max(...n7.map((x) => x.dt)), hb = 46, yb = y + hb + 14; n7.forEach((x, i) => { const c = Math.max(x.bh_c + x.nv_c, 0) / mx * hb, s = Math.max(x.bh_s + x.nv_s, 0) / mx * hb, z = X0 + i * bw + 8, w = bw - 16, cu = x.ngay === S.D; g.hop(z, yb - c, w, c, C.chinh); g.hop(z, yb - c - s, w, s, C.sale); g.chu(`${x.thu === 'CN' ? 'Chủ nhật' : hoa(thu(x.ngay))} ${ddmm(x.ngay)}`, z + w / 2, yb + 11, { c: 8.2, k: cu ? 'B' : 'R', m: cu ? C.chu : C.chu3, a: 'g' }); }); const yt = yb - tb / mx * hb; g.ke(X0, yt, X0 + W, yt, '#8C97A3', 0.8, '3 2'); n7.forEach((x, i) => { const z = X0 + i * bw + bw / 2, y1 = yb - Math.max(x.dt, 0) / mx * hb - 4, w = g.rong(tien(x.dt), 10, 'B'); g.hop(z - w / 2 - 3, y1 - 9, w + 6, 11, C.trang); g.chu(tien(x.dt), z, y1, { c: 10, k: 'B', a: 'g' }); }); g.y = yb + 16; g.chuGiai([[C.chinh, 'Hàng chính'], [C.sale, 'Hàng sale']], `Đường đứt là trung bình 7 ngày, ${tien(tb)}`); }
  const l2 = []; if (NGAY && dc + dsl < 0 && giamH.length === 3) l2.push(['Giảm nhiều nhất so với hôm trước', `${noi(giamH.map((d) => `${d.ten} giảm ${tien(d.hom - d.nay)}`))}.`]);
  if (NGAY && so0t.length) l2.push(['Không có đơn', `${B(`${so0t.length} cửa hàng`)} có người làm nhưng cả ngày không có đơn: ${noi(so0t.map((d) => d.ten))}.`]);
  if (NGAY && ((hd.su_kien || []).length || hd.tt?.mua >= 5 || hd.tt?.khac_thuong)) l2.push(['Ngày đặc biệt', [(hd.su_kien || []).length && `${hoa(nay)} là ${noi(hd.su_kien.map((x) => x.ten))}.`, (hd.tt?.mua >= 5 || hd.tt?.khac_thuong) && `Thời tiết: ${String(hd.tt_chu || '').replace(/[.\s]+$/, '')}.`].filter(Boolean).join(' ')]); if (l2.length) yRut(g, l2);

  // giảm nhiều nhất
  const giam = ds.filter((d) => d.tr - d.nay > 0).sort((a, b) => (b.tr - b.nay) - (a.tr - a.nay)).slice(0, 7);
  muc(g, S, `Giảm nhiều nhất so với ${soV}`, 110); const daNeu = new Set([...caoC.slice(0, 8), ...thapC.slice(0, 8)].map((d) => d.ma)), giamN = giam.filter((d) => daNeu.has(d.ma)); for (const d of conLai(giam)) if (!daNeu.has(d.ma)) the(g, S, d.ten, tien(d.nay), ...the7(d), null, null, cau(viSaoGiam(S, d)), D1); if (daNoi(giam)) doan(g, S, daNoi(giam)); if (giamN.length) doan(g, S, `${noi(giamN.map((d) => d.ten))}: xem ở phần Các nhóm cửa hàng cần theo dõi.`);

  // giờ công
  const t7 = S.nsT(S.ch, 'n7', 'gq'); muc(g, S, 'Hiệu quả giờ công', 120);
  doan(g, S, `${hoa(nay)} khu vực có ${B(`${so(ng)} lượt người`)} làm ${B(`${so(gc)} giờ công`)}${moi}, mỗi giờ công bán ${B(tien(dg))}, tháng 11 là ${tien(dg11)}. Trong 7 ngày qua, giờ công ${sv(lech(t7, gc11))} và doanh thu ${sv(lech(G.n7.tong.dt, S.B.dt))} so với tháng 11${lech(G.n7.tong.dt, S.B.dt) > lech(t7, gc11) ? '' : ', giờ công tăng nhanh hơn doanh thu'}.`);
  const q0 = (d) => d.x.q[P], loiHay = (d) => cau([`${so(d.nguoi, NGAY ? 0 : 1)} người làm ${so(d.gc, 1)} giờ công${moi}, bán ${tien(d.nay)} với ${so(q0(d).d, NGAY ? 0 : 1)} đơn`, d.sale ? `mở sale từ ${ddmm(d.sale.bat_dau)}, hàng sale ${so(q0(d).s / (d.nay || 1) * 100)}% doanh thu` : `chủ yếu bán hàng chính, trung bình một sản phẩm ${tien(d.nay / (q0(d).sl || 1))}`, d.f.hang?.[0] && NGAY && d.f.hang[0][1] >= 2 ? `bán nhiều nhất là ${d.f.hang[0][0]}, ${so(d.f.hang[0][1])} cái` : null]);
  nhoMuc(g, S, `5 cửa hàng hiệu quả nhất trên giờ công, mức chung của khu vực là ${tien(dg)}`); for (const { d, gio } of T.gio) the(g, S, d.ten, tien(gio), 'một giờ công', C.xanh, null, null, loiHay(d), X1);

  // sản phẩm, giá, tỷ trọng
  muc(g, S, 'Sản phẩm, giá bán và tỷ trọng', 120); const q = (k, h = P) => G[h][k], ty = (a, b) => (b ? a / b * 100 : 0), bh = ty(q('bh').dt, A.dt), sa = ty(q('s').dt, A.dt), saSl = ty(q('s').sl, A.sl);
  oSo(g, S, [['TB 1 sản phẩm', tien(A.gia), `tháng 11 là ${tien(S.B.gia)}`], ['TB 1 đơn', tien(A.gtd), `tháng 11 là ${tien(S.B.gtd)}`], ['Mũ bảo hiểm / nón vải', `${so(bh)}% / ${so(100 - bh)}%`, `tháng 11 là ${so(ty(q('bh', 't11').dt, S.B.dt))}% / ${so(100 - ty(q('bh', 't11').dt, S.B.dt))}%`], ['Hàng sale', `${so(sa)}%`, `${so(saSl)}% số lượng bán ra`]]);
  const gc0 = lech(q('c').gia, q('c', 't11').gia), kh = S.goi.khach?.so || {}, ld = (S.goi.khach?.ly_do || []).filter((x) => LY[x.ten]).sort((a, b) => b.n7 - a.n7), tp = (k) => S.goi.hang?.top?.[k]?.[0], ls = [];
  const giaGiu = Math.abs(gc0) < 8, tt = ['bh_c', 'bh_s', 'nv_c', 'nv_s'].map((k) => [k, tp(k)]).filter((x) => x[1]), tk = { bh_c: 'Mũ bảo hiểm chính', bh_s: 'Mũ bảo hiểm sale', nv_c: 'Nón vải chính', nv_s: 'Nón vải sale' };
  ls.push(['Giá bán', `TB 1 sản phẩm ${A.gia < S.B.gia ? 'giảm' : 'tăng'} từ ${tien(S.B.gia)} ${A.gia < S.B.gia ? 'còn' : 'lên'} ${B(tien(A.gia))} vì ${B(`${so(saSl)}% số lượng`)} bán ra là hàng sale. Hàng chính TB 1 sản phẩm ${tien(q('c').gia)}, ${giaGiu ? 'gần như không đổi' : sv(gc0)} so với tháng 11.`]);
  ls.push(['Mũ bảo hiểm', `Chiếm ${B(`${so(bh)}%`)} doanh thu, trong đó hàng sale ${so(ty(q('bh_s').dt, q('bh').dt))}%.`], ['Nón vải', `Chiếm ${B(`${so(100 - bh)}%`)} doanh thu, trong đó hàng sale ${so(ty(q('nv_s').dt, q('nv').dt))}%. Doanh thu nón vải ${sv(lech(q('nv').dt, q('nv', 't11').dt))} so với tháng 11.`]);
  if (tt.length) ls.push(['Bán chạy nhất 7 ngày', tt.map(([k, x]) => `${tk[k]}: ${B(x.mm)}, ${so(x.sl_7n ?? x.sl_n7 * 7)} cái.`)]);
  if (kh.n7?.khong_pt != null && kh.t11?.khong_pt != null) ls.push(['Khách không mua', `Cứ 100 khách vào có ${B(so(kh.n7.khong_pt))} người không mua, tháng 11 là ${so(kh.t11.khong_pt)}.${ld[0] ? ` Lý do nhiều nhất: ${noi(ld.slice(0, 2).map((x) => LY[x.ten]))}.` : ''}`]);
  yRut(g, ls);

  // cửa hàng mở sale
  phanSale(g, S, { X, q });
}
function phanSale(g, S, { X, q }) {
  const { ds } = X, sl = S.sale.ch || []; if (!sl.length) return; muc(g, S, 'Cửa hàng đã mở sale', 130); const hq2 = sl.filter((x) => x.xep === 'hieu_qua' || (['tach', 'chua_du'].includes(x.xep) && x.pt > 0)).sort((a, b) => b.pt - a.pt), ch2 = sl.filter((x) => !hq2.includes(x)).sort((a, b) => a.pt - b.pt), a1 = sum(sl, (x) => x.tu_tk), a0 = sum(sl, (x) => x.t11), c0 = sum(sl, (x) => x.chinh_t11 - x.chinh_tk), s1 = sum(sl, (x) => x.sale_tk), kc = S.sale.sach?.chua_mo;
  oSo(g, S, [['Đã mở sale', `${sl.length} cửa hàng`, `trong ${S.ch.length} cửa hàng`], ['Từ khi mở sale', tien(a1), `${pt(lech(a1, a0))} so với tháng 11`, mauLech(lech(a1, a0))], ['Có hiệu quả', `${hq2.length} cửa hàng`, `${ch2.length} nơi chưa hiệu quả`], ['Hàng sale bù được', c0 > 0 ? `${so(s1 / c0, 1)} lần` : '—', 'phần hàng chính giảm']]);
  const bs = q('bh_s', 'n7'), ns = q('nv_s', 'n7'), cl = ds.filter((d) => d.sale && !d.coDoi).map((d) => [d, chamLai(S, d)]).filter((x) => x[1]).sort((a, b) => b[0].r - a[0].r).slice(0, 4), ls = [];
  ls.push(['Kết quả chung', `${sl.length} cửa hàng bán ${B(tien(a1))} mỗi ngày từ khi mở sale, tháng 11 là ${tien(a0)}.${kc?.pt != null ? ` Các cửa hàng chưa mở sale ${sv(kc.pt)} so với tháng 11.` : ''}`]);
  ls.push(['Hàng sale bán mỗi ngày', [`Mũ bảo hiểm: ${so(bs.sl)} cái, doanh thu ${tien(bs.dt)}, TB 1 sản phẩm ${tien(bs.gia)}.`, `Nón vải: ${so(ns.sl)} cái, doanh thu ${tien(ns.dt)}, TB 1 sản phẩm ${tien(ns.gia)}.`]]);
  const dong = (x) => { const d = X.cua(x.ma); return `${B(`${x.ten}:`)} ${tien(x.tu_tk)} mỗi ngày, tháng 11 là ${tien(x.t11)}${d?.coDoi ? ', đang có đội sale' : x.so_ngay <= 2 || (x.so_ngay <= 7 && x.pt < 20) ? `, mới mở ${x.so_ngay} ngày` : ''}.`; };
  ls.push(['Hiệu quả nhất', hq2.slice(0, 5).map(dong)]); if (ch2.length) ls.push(['Chưa hiệu quả', ch2.slice(0, 6).map(dong)]); if (cl.length) ls.push(['Cần để ý', `${noi(cl.map(([d]) => d.ten))}: hàng sale bán chậm lại so với 3 ngày đầu mở sale.`]); yRut(g, ls);
}

/* ---------- dựng tệp ---------- */
export const tenTepPT = (kv, ngay, kieu) => `Bao cao ${kieu === 'pt_tuan' ? 'tuan ' : ''}khu vuc ${{ HCM: 'Sai Gon' }[kv] || kv} ${ngay.slice(8, 10)}-${ngay.slice(5, 7)}-${ngay.slice(0, 4)}.pdf`;
export function dungPT(goi, kieu, PDFDocument, phong) {
  const S = dungSo(goi, kieu === 'pt_tuan' ? 'tuan' : 'ngay'); if (!(S.A.dt > 0) || !(S.B.dt > 0)) throw new Error('Gói số chưa có doanh thu của kỳ báo cáo'); if (!goi.nn?.ch || !goi.nhom?.ch) throw new Error('Gói số thiếu phần nguyên nhân hoặc nhóm cửa hàng');
  const ve = (gon) => { const g = new To(PDFDocument, phong, { anh: new Map(), tieu: `Báo cáo khu vực ${tenBC(S)} ${ddmm(S.D)}/${S.D.slice(0, 4)}`, kieu: 'Báo cáo khu vực', noi: `Khu vực ${tenBC(S)}, ${S.ngayChu}` }); g._gon = gon; veHet(g, S); return g; };
  let g = ve(false); if (g.y < 330) { const g2 = ve(true); if (g2.tr.length < g.tr.length) g = g2; }   // trang cuối chỉ có vài dòng thì vẽ lại cho gọn hơn một trang
  const chan = (o, i, n) => { o.chu('Doanh thu bán tại cửa hàng, gồm hàng chính và hàng sale. Đơn vị tiền: nghìn đồng.', X0, KHO.cao - 20, { c: 8, m: C.chu3 }); o.chu(`Trang ${i}/${n}`, X0 + W, KHO.cao - 20, { c: 8, m: C.chu3, a: 'r' }); };
  return { doc: g.ghi(chan), trang: g.tr.length, canh: g.canh, ds: xepKe(S) };
}
