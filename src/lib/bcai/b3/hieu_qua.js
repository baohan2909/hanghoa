// NEW - 3.265.0 (anh Hân yêu cầu 29/12/2026): "Cửa hàng nào hiệu quả nhất", một trang mỗi ngày cho khu vực Sài Gòn, tự gửi cùng các báo cáo lúc 0 giờ (kieu 'hq').
// Theo trang 2 của thẻ nhớ doanh thu Sài Gòn: xếp theo doanh thu trên một giờ công, vạch trung bình nằm giữa bảng.
// Giờ công, nhân sự đã bỏ Cơ động. Nơi có đội sale trong ngày thì cộng người và doanh thu cả trong lẫn ngoài, xếp riêng phía dưới. Gói số: SQL _fn_b3_hq.
import { To, C, X0, W, so, ddmm, congNgay } from './khung.js';
import { KHO } from './ve.js';

const HONG = '#B8156A', NEN_HONG = '#FCEAF4', CAM = '#A85F00', NHAT = '#DDB27A', MO = '#7C8696', DU_GIO = 6;   // DU_GIO: dưới 6 giờ công là chấm công chưa đủ, không xếp hạng
const s1 = (v) => so((v || 0) / 1e6, 1), g1 = (v) => so(v || 0, 1), n0 = (v) => so(v || 0), cong = (ds, f) => ds.reduce((a, x) => a + (f(x) || 0), 0);
const thu = (d) => ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'][new Date(d + 'T12:00:00Z').getUTCDay()];
const gon = (t) => String(t).replace(/^(Tỉnh Lộ 8) - 2$/, '$1');
const h = (dt, gio) => (gio > 0 ? dt / gio / 1000 : null);

export function dungHQ(goi, PDFDocument, phong) {
  const D = goi.ngay, ds = (goi.ch || []).filter((x) => x.n); if (!(cong(ds, (x) => x.n.dt) > 0)) throw new Error('Gói số chưa có doanh thu của ngày báo cáo');
  const quay = [], doi = [], thieu = [];
  for (const x of ds) {
    const { n, t } = x; x.ten = gon(x.ten);
    if (n.dd > 0) doi.push({ ten: x.ten, a: n.dt + n.dd, b: n.dd, c: n.dt, d: (t.dt + t.dd) / 7, ng: n.nq + n.nd, gio: n.gq + n.gd, h: h(n.dt + n.dd, n.gq + n.gd), h7: h(t.dt + t.dd, t.gq + t.gd) });
    else (n.gq >= DU_GIO ? quay : thieu).push({ ten: x.ten, a: n.dt, b: n.c, c: n.s, d: t.dt / 7, ng: n.nq, gio: n.gq, h: n.gq >= DU_GIO ? h(n.dt, n.gq) : null, h7: h(t.dt, t.gq), T: n.onl >= 2e6, Đ: t.n7 > 0 });
  }
  const xep = (l) => l.sort((p, q) => (q.h ?? -1) - (p.h ?? -1) || q.a - p.a); xep(quay); xep(doi); xep(thieu);
  const tb = (l) => { const k = l.length || 1; return { ten: '', a: cong(l, (x) => x.a) / k, b: cong(l, (x) => x.b) / k, c: cong(l, (x) => x.c) / k, d: cong(l, (x) => x.d) / k, ng: cong(l, (x) => x.ng) / k, gio: cong(l, (x) => x.gio) / k, h: h(cong(l, (x) => x.a), cong(l, (x) => x.gio)) }; };
  const Q = tb(quay), O = tb(doi), maQ = new Set(quay.map((x) => x.ten)), maO = new Set(doi.map((x) => x.ten)), h7 = (co) => { const l = ds.filter((x) => co.has(x.ten)), d = co === maO; return h(cong(l, (x) => x.t.dt + (d ? x.t.dd : 0)), cong(l, (x) => x.t.gq + (d ? x.t.gd : 0))); }; Q.h7 = h7(maQ); O.h7 = h7(maO);
  const g = new To(PDFDocument, phong, { anh: new Map(), tieu: `Hiệu quả cửa hàng khu vực Sài Gòn ${ddmm(D)}/${D.slice(0, 4)}`, kieu: 'Hiệu quả cửa hàng', noi: `Khu vực Sài Gòn, ${thu(D)} ${ddmm(D)}/${D.slice(0, 4)}` });
  g.moTrang('', '', ''); g.chu('Cửa hàng nào hiệu quả nhất', X0, 78, { c: 19, k: 'B', m: C.chu }); g.y = 88;
  g.chu(`Ngày ${ddmm(D)}, doanh thu tính bằng triệu đồng. Xếp theo doanh thu trên một giờ công.`, X0, g.y + 4, { c: 10, m: C.chu2 }); g.y += 15;
  // ba số chung của các cửa hàng không có đội
  const w3 = W / 3; [[n0(Q.h), 'nghìn đồng', `một giờ công bán được, 7 ngày qua ${n0(Q.h7)}`], [g1(Q.ng), 'người', 'trung bình một cửa hàng'], [g1(Q.gio), 'giờ công', 'trung bình một cửa hàng']].forEach(([a, b, c], i) => { const x = X0 + i * w3; g.hop(x, g.y, 2.6, 27, C.chinh); const r = g.chu(a, x + 9, g.y + 14, { c: 18, k: 'B', m: C.chinh }); g.chu(b, x + 13 + r, g.y + 14, { c: 9.5, m: C.chu2 }); g.chuVua(c, x + 9, g.y + 25.5, w3 - 14, { c: 8.6, m: C.chu2 }); }); g.y += 33;
  const cot = [16, 110, 41, 41, 37, 42, 37, 38], vt = []; let z = X0; for (const c of cot) { z += c; vt.push(z); } const xb = z + 13, wb = X0 + W - 34 - xb - 27, mx = Math.max(...quay.map((x) => x.h || 0), ...doi.map((x) => x.h || 0), 1);
  const nho = [[Q.gio ? 1 : 0, 'Chỉ tính người và doanh thu của cửa hàng, đã bỏ Cơ động.'], [quay.some((x) => x.T), '**T**: trong ngày có bán TikTok từ 2 triệu. Người phát trực tiếp cũng tính vào giờ công, nên hiệu quả thực tế cao hơn.'], [quay.some((x) => x.Đ), '**Đ**: trong 7 ngày qua có ngày đội sale đứng bán, cột 7 ngày qua chỉ tính phần của cửa hàng.'], [thieu.length, `Chưa đủ giờ công trong ngày nên không xếp hạng: ${thieu.map((x) => `${x.ten} (bán ${s1(x.a)} triệu)`).join(', ')}.`]].filter((x) => x[0]).map((x) => x[1]);
  const caoNho = cong(nho, (t) => g.ngat(t, W, 8.2, 'R', 'B').length) * 11 + 6, soHang = quay.length + 1.25 + (doi.length ? doi.length + 1.25 : 0), H = Math.min(15, (808 - g.y - caoNho - 22 - (doi.length ? 28 : 0)) / soHang), c = Math.min(9.8, Math.max(8.2, H * 0.84));
  const dau = (ten, ten2, m) => { const y = g.y + 18; g.chuVua(ten, X0, y, vt[1] - X0 + 2, { c: 10.4, k: 'B', m }); ten2.forEach(([p, q], i) => { if (p) g.chu(p, vt[i + 2], y - 9.5, { c: 7.8, m: C.chu2, a: 'r' }); g.chu(q, vt[i + 2], y, { c: 7.8, m: C.chu2, a: 'r' }); }); g.chu('Doanh thu một giờ công', xb, y - 9.5, { c: 7.8, m: C.chu2 }); g.chu('(nghìn đồng)', xb, y, { c: 7.8, m: C.chu2 }); g.chu('7 ngày', X0 + W, y - 9.5, { c: 7.8, m: C.chu2, a: 'r' }); g.chu('qua', X0 + W, y, { c: 7.8, m: C.chu2, a: 'r' }); g.y += 22; };
  const hang = (x, i, moc, m1) => {
    const y = g.y, b = y + H / 2 + c * 0.36; g.ke(X0, y, X0 + W, y, C.ke2, 0.6); g.chu(String(i), X0 + 12, b, { c: c - 1, m: MO, a: 'r' });
    let r = Math.min(g.rong(x.ten, c, 'M'), cot[1] - 20); g.chuVua(x.ten, X0 + 16, b, cot[1] - 20, { c, k: 'M' }); for (const [co, t, m] of [[x.T, 'T', C.chu2], [x.Đ, 'Đ', CAM]]) if (co) r += 2 + g.chu(t, X0 + 18 + r, b - 2.6, { c: 6.2, k: 'B', m });
    [[x.a ? s1(x.a) : '0', 'B', C.chu], [x.b ? s1(x.b) : '0', 'R', m1 ? CAM : C.chu], [x.c ? s1(x.c) : '0', 'R', C.chu], [s1(x.d), 'R', MO], [n0(x.ng), 'R', C.chu], [g1(x.gio), 'R', C.chu]].forEach(([t, k, m], j) => g.chu(t, vt[j + 2], b, { c, k, m, a: 'r' }));
    if (x.h != null) { const w = Math.max(x.h / mx * wb, 1.2), hb = Math.min(8, H * 0.62); g.hopTron(xb, y + (H - hb) / 2, w, hb, 1.6, x.h >= moc ? C.chinh : NHAT, '0tt0'); g.chu(n0(x.h), xb + w + 4, b, { c, k: 'S' }); } if (x.h7 != null) g.chu(n0(x.h7), X0 + W, b, { c, m: MO, a: 'r' }); g.y += H;
  };
  const vach = (t, x) => {
    const y = g.y, k = H * 1.25, b = y + k / 2 + c * 0.36; g.hop(X0, y, W, k, NEN_HONG); g.ke(X0, y, X0 + W, y, HONG, 1); g.ke(X0, y + k, X0 + W, y + k, HONG, 1); g.chuVua(t, X0 + 3, b, vt[1] - X0 + 6, { c, k: 'B', m: HONG });
    [s1(x.a), s1(x.b), s1(x.c), s1(x.d), g1(x.ng), g1(x.gio)].forEach((v, j) => g.chu(v, vt[j + 2], b, { c, k: 'B', m: HONG, a: 'r' })); const w = Math.max((x.h || 0) / mx * wb, 1.2), hb = Math.min(8, H * 0.62); g.hopTron(xb, y + (k - hb) / 2, w, hb, 1.6, HONG, '0tt0'); g.chu(n0(x.h), xb + w + 4, b, { c, k: 'B', m: HONG }); if (x.h7 != null) g.chu(n0(x.h7), X0 + W, b, { c, k: 'B', m: HONG, a: 'r' }); g.y += k;
  };
  const bang = (l, x, t, m1) => { let da = false; l.forEach((r, i) => { if (!da && r.h < x.h) { vach(t, x); da = true; } hang(r, i + 1, x.h, m1); }); if (!da && l.length) vach(t, x); g.ke(X0, g.y, X0 + W, g.y, C.ke2, 0.6); };
  dau(`${quay.length} cửa hàng`, [['Doanh', 'thu'], ['Hàng', 'chính'], ['Hàng', 'sale'], ['7 ngày', 'qua'], ['Nhân', 'sự'], ['Giờ', 'công']], C.chu); bang(quay, Q, 'Trung bình một cửa hàng');
  if (doi.length) { g.y += 6; dau(`${doi.length} nơi có đội sale`, [['Cộng', 'lại'], ['Đội', 'sale'], ['Cửa', 'hàng'], ['7 ngày', 'qua'], ['Nhân', 'sự'], ['Giờ', 'công']], CAM); bang(doi, O, 'Trung bình một nơi', true); }
  g.y += 4; for (const t of nho) { const l = g.ngat(t, W, 8.2, 'R', 'B').length; g.doan(t, X0, g.y, W, { c: 8.2, m: C.chu2, lh: 1.34 }); g.y += l * 11; }
  const canh = g.y > 812 ? [`Trang hiệu quả tràn ${Math.round(g.y - 806)} điểm`] : [];
  const chan = (o, i, n) => { o.chu(`7 ngày qua: trung bình một ngày, từ ${ddmm(congNgay(D, -6))} đến ${ddmm(D)}.`, X0, KHO.cao - 20, { c: 8, m: C.chu3 }); o.chu(`Trang ${i}/${n}`, X0 + W, KHO.cao - 20, { c: 8, m: C.chu3, a: 'r' }); };
  return { doc: g.ghi(chan), trang: g.tr.length, canh: [...canh, ...g.canh] };
}
