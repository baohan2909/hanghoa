// NEW - 3.270.0: HÌNH BIỂU ĐỒ trợ lý gửi vào nhóm Zalo khi câu trả lời có nhiều số (anh Hân 29/12/2026: "không thể nào gửi vài chữ như vậy được").
//   veHinh(t) → { svg, rong, cao }. t = một trang do taoHinh.js xếp từ đúng kết quả công cụ, không có số nào do AI gõ.
//   kieu 'bang' : bảng xếp hạng có thanh, có thể kèm ảnh sản phẩm · 'chong' : mỗi dòng một thanh chia phần · 'cot' : cột theo ngày hoặc theo giờ, có thể chồng nhiều phần
import { C, chu, dai, fmt, ke, ngat, o, vua } from './svg.js';

const W = 1240, LE = 40, X = LE + 28, R = W - 2 * X;
export const MAU_PHAN = ['#1E5F63', '#E3A62F', '#4A8FD6', '#8F5BB8', '#C3CBD2'];

function dauHinh(t, r) {
  let y = 62; r.push(chu('NÓN SƠN', LE, y, 24, { m: C.hong, d: 700 }), chu(t.phai || '', W - LE, y, 24, { m: C.chu2, a: 'end' })); y += 14;
  for (const d of ngat(t.tieu, W - 2 * LE, 46, 700, 2)) { y += 52; r.push(chu(d, LE, y, 46, { d: 700 })); }
  if (t.phu) for (const d of ngat(t.phu, W - 2 * LE, 26, 500, 2)) { y += 36; r.push(chu(d, LE, y, 26, { m: C.chu2 })); }
  y += 28; const k = (t.so || []).slice(0, 4);
  if (k.length) {
    const g = 16, w = (W - 2 * LE - g * (k.length - 1)) / k.length;
    k.forEach((x, i) => { const z = LE + i * (w + g); r.push(o(z, y, w, 112, 16, C.trang, `stroke="${C.vien}" stroke-width="1.5"`), vua(x.nhan, z + 22, y + 40, w - 40, 23, { m: C.chu2 }), chu(x.v, z + 22, y + 89, Math.min(42, (42 * (w - 40)) / dai(x.v, 42)), { d: 700, m: x.m || (i ? C.chu : C.teal) })); });
    y += 112 + 20;
  }
  return y;
}
function cuoiHinh(t, r, y) {
  y += 12; for (const g of t.ghi || []) for (const d of ngat(g, W - 2 * LE - (t.trang?.[1] > 1 ? 150 : 0), 22, 500, 3)) { y += 31; r.push(chu(d, LE, y, 22, { m: C.chu2 })); }
  if (t.trang?.[1] > 1) r.push(chu(`Hình ${t.trang[0]} trên ${t.trang[1]}`, W - LE, y || 0, 22, { m: C.chu2, d: 600, a: 'end' }));
  return y + 34;
}
const goi = (r, cao) => ({ svg: `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${Math.ceil(cao)}" viewBox="0 0 ${W} ${Math.ceil(cao)}" font-family="Be Vietnam Pro">${o(0, 0, W, Math.ceil(cao), 0, C.nen)}${r.join('')}</svg>`, rong: W, cao: Math.ceil(cao) });
const mauLech = (v) => (/^\+/.test(v) ? C.tang : /^−/.test(v) ? C.giam : C.chu2);

/* ---------- bảng xếp hạng ----------
   cot = [{ ten, lech? }] các cột số bên phải · dong = [{ hang, ten, phu, phu2, anh, v, chu, o: [..], dam, m }] · chinh = tên cột có thanh · nhom = tiêu đề nhóm trên một dòng */
function bang(t, anh) {
  const r = [], y0 = dauHinh(t, r), coAnh = t.dong.some((d) => d.anh && anh[d.anh]), cw = t.cot.map((c, i) => Math.max(...c.ten.split('\n').map((x) => dai(x, 21, 600)), ...t.dong.map((d) => dai(d.o?.[i] ?? '', 27, 600))) + 30), wc = cw.reduce((a, b) => a + b, 0);
  const xn = X + 56 + (coAnh ? 104 : 0), conLai = R - (xn - X) - wc, wn = Math.min(Math.max(...t.dong.map((d) => Math.max(dai(d.ten, 29, 700), coAnh ? dai(d.phu || '', 21) * 0.56 : dai(d.phu || '', 21))), 200) + 18, Math.max(conLai * (t.khongThanh ? 1 : 0.56), 250)), xb = xn + wn, wb = t.khongThanh ? 0 : conLai - wn, wv = t.khongThanh ? 0 : Math.max(...t.dong.map((d) => dai(d.chu, 30, 700))) + 14, mx = Math.max(...t.dong.map((d) => d.v || 0), 1e-9);
  let y = y0 + 16; const xCot = []; { let z = X + R - wc; for (const w of cw) { z += w; xCot.push(z); } }
  const dauCot = (yy) => { if (t.dauTen) r.push(chu(t.dauTen, xn, yy + 40, 21, { m: C.chu2, d: 600 })); if (!t.khongThanh) t.chinh.split('\n').forEach((s, i, a) => r.push(chu(s, xb, yy + 40 - (a.length - 1 - i) * 25, 21, { m: C.chu2, d: 600 }))); t.cot.forEach((c, i) => c.ten.split('\n').forEach((s, j, a) => r.push(chu(s, xCot[i], yy + 40 - (a.length - 1 - j) * 25, 21, { m: C.chu2, d: 600, a: 'end' })))); };
  const than = []; const giu = r.splice(0); dauCot(y); than.push(...r.splice(0)); y += 58;
  t.dong.forEach((d, i) => {
    if (d.nhom) { than.push(o(LE + 1, y, W - 2 * LE - 2, 56, 0, '#EAF2F1'), chu(d.nhom, X, y + 38, 26, { d: 700, m: C.teal })); y += 56; if (!d.ten) return; }
    const phu2 = d.phu2 ? ngat(d.phu2, R - (xn - X) - 6, 20.5, 500, 2) : [], h = (coAnh ? 104 : d.phu ? 74 : 58) + phu2.length * 27, hc = h - phu2.length * 27, g = y + hc / 2;
    if (d.dam) than.push(o(LE + 1, y, W - 2 * LE - 2, h, 0, '#FCEAF4')); else if (i) than.push(ke(X, y, X + R, y));
    if (d.hang) { const top = d.hang <= 3 && !t.nguoc && !t.khongThanh; if (top) than.push(`<circle cx="${X + 19}" cy="${g}" r="19" fill="${C.teal}"/>`); than.push(chu(d.hang, X + 19, g + 8.5, 24, { d: 700, m: top ? C.trang : C.mo, a: 'middle' })); }
    if (coAnh) { const a = d.anh && anh[d.anh]; than.push(o(X + 52, y + 9, 86, 86, 12, a ? '#FFFFFF' : '#EEF1F3', `stroke="${C.vien}" stroke-width="1.5"`)); if (a) than.push(`<image x="${X + 56}" y="${y + 13}" width="78" height="78" preserveAspectRatio="xMidYMid meet" xlink:href="${a}"/>`); }
    const pl = !d.phu ? [] : coAnh ? ngat(d.phu, wn - 14, 21, 500, 2) : null, dt = pl?.length > 1 ? 13 : 0; than.push(vua(d.ten, xn, d.phu ? g - 3 - dt : g + 10, wn - 12, 29, { d: 700, m: d.dam ? C.hong : C.chu })); if (pl) pl.forEach((q, j) => than.push(chu(q, xn, g + 26 - dt + j * 25, 21, { m: C.chu2 }))); else than.push(vua(d.phu, xn, g + 26, wn - 12, 21, { m: C.chu2 }));
    if (!t.khongThanh) { const w = Math.max((d.v || 0) / mx * (wb - wv - 16), 3); than.push(o(xb, g - 14, w, 28, 5, d.m || (d.dam ? C.hong : C.teal)), chu(d.chu, xb + w + 10, g + 10.5, 30, { d: 700 })); }
    (d.o || []).forEach((v, j) => than.push(chu(v ?? '', xCot[j], g + 9.5, 27, { d: 600, a: 'end', m: t.cot[j].lech ? mauLech(v || '') : t.cot[j].do && v !== '0' ? C.giam : C.chu })));
    phu2.forEach((s, j) => than.push(chu(s, xn, y + hc + 14 + j * 27, 20.5, { m: C.giam }))); y += h;
  });
  y += 14; r.push(...giu, o(LE, y0, W - 2 * LE, y - y0, 18, C.trang, `stroke="${C.vien}" stroke-width="1.5"`), ...than);
  y = cuoiHinh(t, r, y + 6); return goi(r, y);
}
/* ---------- thanh chia phần: phan = [tên], dong = [{ ten, phu, p: [số], tong, o: [chữ từng phần], chu }] ---------- */
// chú giải các phần; dài quá một dòng thì xuống dòng, trả về y của dòng cuối
const rongGiai = (ten) => ten.reduce((a, s) => a + 70 + dai(s, 24, 600), 0), chuGiai = (r, ten, x0, y) => { let x = x0; ten.forEach((s, i) => { const w = 34 + dai(s, 24, 600); if (x > x0 && x + w > x0 + R) { x = x0; y += 38; } r.push(o(x, y - 19, 24, 24, 5, MAU_PHAN[i]), chu(s, x + 34, y, 24, { m: C.chu, d: 600 })); x += w + 36; }); return y; };
function chong(t) {
  const r = [], y0 = dauHinh(t, r), than = [], wn = Math.min(Math.max(...t.dong.map((d) => dai(d.ten, 29, 700))) + 26, 340), wt = Math.max(...t.dong.map((d) => dai(d.chu, 31, 700)), dai('Tổng', 21, 600)) + 26, wb = R - wn - wt; let y = y0 + 52;
  if (rongGiai(t.phan) + dai(t.chinh, 21, 600) > R) { than.push(chu(t.chinh, X + R, y, 21, { m: C.chu2, d: 600, a: 'end' })); y = chuGiai(than, t.phan, X, y + 42); } else { chuGiai(than, t.phan, X, y); than.push(chu(t.chinh, X + R, y, 21, { m: C.chu2, d: 600, a: 'end' })); } y += 30;
  t.dong.forEach((d, i) => {
    const h = 106, xb = X + wn, tg = d.p.reduce((a, b) => a + Math.max(b, 0), 0) || 1; if (d.dam) than.push(o(LE + 1, y, W - 2 * LE - 2, h, 0, '#FCEAF4')); else if (i) than.push(ke(X, y, X + R, y));
    than.push(vua(d.ten, X, y + 52, wn - 16, 29, { d: 700, m: d.dam ? C.hong : C.chu })); if (d.phu) than.push(vua(d.phu, X, y + 80, wn - 16, 21, { m: mauLech(d.phu) }));
    let z = xb; d.p.forEach((v, j) => { const w = Math.max(v, 0) / tg * wb; if (w < 0.5) return; than.push(o(z, y + 20, Math.max(w - 2, 1), 40, 4, MAU_PHAN[j])); const pc = fmt(v / tg * 100, v / tg < 0.1 ? 1 : 0) + '%'; if (dai(pc, 23) + 14 < w) than.push(chu(pc, z + 11, y + 48.5, 23, { d: 700, m: j === 1 || j === 4 ? C.chu : C.trang })); const s = d.o[j]; if (dai(s, 22, 600) + 6 < w || j === d.p.length - 1) than.push(chu(s, j === d.p.length - 1 && dai(s, 22, 600) + 6 >= w ? xb + wb - 2 : z + 3, y + 86, 22, { d: 600, m: C.chu2, a: j === d.p.length - 1 && dai(s, 22, 600) + 6 >= w ? 'end' : 'start' })); z += w; });
    than.push(chu(d.chu, X + R, y + 51, 31, { d: 700, a: 'end' })); y += h;
  });
  y += 10; r.push(o(LE, y0, W - 2 * LE, y - y0, 18, C.trang, `stroke="${C.vien}" stroke-width="1.5"`), ...than); y = cuoiHinh(t, r, y + 6); return goi(r, y);
}
/* ---------- cột theo ngày, theo giờ: dong = [{ ten, ten2, v, chu, p?: [..], nen? }], tb = { v, chu } ---------- */
function cot(t) {
  const r = [], y0 = dauHinh(t, r), than = [], n = t.dong.length, H = 560, o0 = R / n, b = Math.min(74, o0 * 0.68), mx = Math.max(...t.dong.map((d) => d.v), t.tb?.v || 0, 1e-9) * 1.02; let y = y0 + 46;
  than.push(chu(t.chinh, X, y, 23, { m: C.chu2, d: 600 })); if (t.tb) than.push(ke(X + R - dai(t.tb.chu, 23, 700) - 74, y - 8, X + R - dai(t.tb.chu, 23, 700) - 14, y - 8, C.vang, 4, '10 7'), chu(t.tb.chu, X + R, y, 23, { d: 700, a: 'end', m: '#7A5200' }));
  if (t.phan?.length) y = chuGiai(than, t.phan, X, y + 44);
  const dung = o0 < 62, cs = dung ? Math.min(23, o0 * 0.62) : Math.min(27, (o0 - 6) / Math.max(...t.dong.map((d) => dai(d.chu, 1, 700)))), top = y + 34 + (dung ? Math.max(...t.dong.map((d) => dai(d.chu, cs, 700))) : cs), day = top + H, max = Math.max(...t.dong.map((d) => d.v));
  t.dong.forEach((d, i) => { if (d.nen) than.push(o(X + i * o0, top - 20, o0, H + 20 + 66, 8, '#F6F3EC')); });
  than.push(ke(X, day, X + R, day, '#B8C1CB', 2)); if (t.tb) { const yy = day - t.tb.v / mx * H; than.push(ke(X, yy, X + R, yy, C.vang, 3, '10 8')); }
  t.dong.forEach((d, i) => {
    const cx = X + i * o0 + o0 / 2, h = Math.max(d.v, 0) / mx * H, cao = d.v === max && !t.phan?.length; let z = day;
    if (d.p) d.p.forEach((v, j) => { const k = Math.max(v, 0) / mx * H; if (k > 0.4) { than.push(o(cx - b / 2, z - k, b, Math.max(k - 1.5, 0.8), j === 0 ? 0 : 0, MAU_PHAN[j])); z -= k; } }); else than.push(o(cx - b / 2, day - h, b, h, Math.min(6, b / 4), cao ? C.hong : C.teal));
    if (d.chu) than.push(dung ? chu(d.chu, cx + cs * 0.35, day - h - 9, cs, { d: 700, m: cao ? C.hong : C.chu, xoay: -90, vien: C.trang }) : chu(d.chu, cx, day - h - 11, cs, { d: 700, m: cao ? C.hong : C.chu, a: 'middle', vien: C.trang }));
    const c2 = Math.min(23, o0 * 0.4 + 4); if (o0 > 30 || i % 2 === 0 || n - 1 === i) than.push(chu(d.ten, cx, day + 32, Math.min(c2, (o0 * (o0 > 30 ? 1 : 2) - 3) / dai(d.ten, 1, 600)), { d: 600, a: 'middle' })); if (d.ten2 && o0 > 26) than.push(chu(d.ten2, cx, day + 58, Math.min(20, o0 * 0.5), { m: C.chu2, a: 'middle' }));
  });
  y = day + (t.dong.some((d) => d.ten2) ? 84 : 58); r.push(o(LE, y0, W - 2 * LE, y - y0, 18, C.trang, `stroke="${C.vien}" stroke-width="1.5"`), ...than); y = cuoiHinh(t, r, y + 6); return goi(r, y);
}
export const maAnhHinh = (t) => [...new Set((t.dong || []).map((d) => d.anh).filter(Boolean))];
export function veHinh(t, anh = {}) { return t.kieu === 'chong' ? chong(t) : t.kieu === 'cot' ? cot(t) : bang(t, anh); }
