// NEW - 3.243.0: BÁO CÁO AI — phần lõi 3/4 (nền): phần tử SVG, đo chữ, thang số. JS thuần, chỉ dùng hình cơ bản
// (rect, path, line, circle, text) vì bản PDF vẽ lại từng phần tử qua svg-to-pdfkit: không foreignObject, filter, biến css, clipPath.
import { so } from './du_lieu.js';

export const PHONG = 'Be Vietnam Pro';
export const M = {
  chu: '#14213A', chu2: '#4F5B6B', chu3: '#6E7986', luoi: '#E7EAEE', truc: '#AEB7C1', nen: '#F4F6F8',
  teal: '#1E5F63', tealSang: '#3FB6A8', tealNhat: '#8DB4B5', tealMo: '#DCEBEA', vang: '#CBA45A', vangDam: '#8A6A1F', vangNhat: '#E8D9B4', hong: '#D6006C',
  xanh: '#2FB36B', xanhDam: '#1B7A4B', do: '#E5484D', doDam: '#B4232A', xam: '#8C9BAB', xamNhat: '#CBD2D9',
};
const RONG_R = '23,28,32,81,65,85,74,18,44,44,50,61,30,61,29,50,68,39,65,66,71,66,68,59,63,68,29,30,56,73,56,57,100,74,67,78,73,62,63,78,71,26,47,68,62,85,73,83,64,82,67,64,65,73,71,100,72,67,66,46,49,46,56,70,20,64,65,61,65,60,39,64,58,26,27,56,26,89,57,64,65,65,39,51,43,57,58,87,56,58,50,43,41,43,47'.split(',').map(Number);
const RONG_B = '23,34,39,85,65,87,76,22,45,45,51,65,35,61,34,54,70,43,66,68,72,68,70,60,67,70,34,35,57,75,57,62,102,77,71,78,75,64,64,79,73,29,49,72,64,89,75,83,68,83,71,67,69,74,75,106,77,72,67,50,53,50,61,74,29,66,67,63,67,62,41,66,61,30,30,60,29,90,60,66,67,67,43,54,44,59,59,88,61,60,52,48,43,48,49'.split(',').map(Number);
const KHAC = { '–': 68, '−': 64, '—': 87, '·': 28, '…': 75, đ: 67, Đ: 79, ơ: 65, ư: 58, Ơ: 83, Ư: 75, '×': 60, '“': 40, '”': 43 };
// bề rộng chữ (đo từ chính phông Be Vietnam Pro): c = cỡ chữ, b = đậm
export function rongChu(s, c = 10, b = false) {
  const bang = b ? RONG_B : RONG_R; let w = 0;
  for (const ch of String(s ?? '')) {
    let k = ch.codePointAt(0);
    if (k >= 32 && k < 127) { w += bang[k - 32]; continue; }
    if (KHAC[ch] != null) { w += KHAC[ch]; continue; }
    const g = ch.normalize('NFD'); if (KHAC[g[0]] != null) { w += KHAC[g[0]]; continue; }
    k = g.codePointAt(0); w += k >= 32 && k < 127 ? bang[k - 32] : 62;
  }
  return (w * c) / 100;
}
// cắt cho vừa bề rộng (thêm …)
export function vua(s, r, c, b) {
  s = String(s ?? ''); if (rongChu(s, c, b) <= r) return s;
  while (s.length > 1 && rongChu(s + '…', c, b) > r) s = s.slice(0, -1);
  return s.replace(/[\s,.;-]+$/, '') + '…';
}
// ngắt dòng theo bề rộng; toi = số dòng tối đa
export function ngat(s, r, c, b, toi = 3) {
  const ra = [], cach = rongChu(' ', c, b); let d = '', w = 0;   // bề rộng cộng dồn theo từng chữ, không đo lại cả dòng
  for (const tu of String(s ?? '').split(/[^\S\u00a0]+/)) {   // khoảng trắng dính ('223 giờ') không ngắt, giống pdfmake
    const wt = rongChu(tu, c, b);
    if (d && w + cach + wt > r) { ra.push(d); d = tu; w = wt; } else { w = d ? w + cach + wt : wt; d = d ? d + ' ' + tu : tu; }
  }
  if (d) ra.push(d);
  if (ra.length > toi) { ra[toi - 1] = vua(ra.slice(toi - 1).join(' '), r, c, b); ra.length = toi; }
  return ra;
}

export const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const p = (v) => String(Math.round(v * 10) / 10);
export const T = (x, y, s, { c = 9, b = false, f = M.chu, a } = {}) => (s === '' || s == null ? '' : `<text x="${p(x)}" y="${p(y)}" font-size="${p(c)}"${b ? ' font-weight="700"' : ''} fill="${f}"${a ? ` text-anchor="${a}"` : ''}>${esc(s)}</text>`);
export const L = (x1, y1, x2, y2, m = M.luoi, w = 0.8, dut) => `<line x1="${p(x1)}" y1="${p(y1)}" x2="${p(x2)}" y2="${p(y2)}" stroke="${m}" stroke-width="${w}"${dut ? ` stroke-dasharray="${dut}"` : ''}/>`;
export const O = (x, y, w, h, m) => (w <= 0 || h <= 0 ? '' : `<rect x="${p(x)}" y="${p(y)}" width="${p(w)}" height="${p(h)}" fill="${m}"/>`);
// cột đứng: đầu trên bo nhẹ, chân vuông · thanh ngang: huong = 1 (sang phải) | -1 (sang trái)
export function cotDung(x, y, w, h, m, r = 2) {
  if (h <= 0.05 || w <= 0) return ''; r = Math.min(r, w / 2, h);
  return `<path d="M${p(x)} ${p(y + h)}V${p(y + r)}Q${p(x)} ${p(y)} ${p(x + r)} ${p(y)}H${p(x + w - r)}Q${p(x + w)} ${p(y)} ${p(x + w)} ${p(y + r)}V${p(y + h)}Z" fill="${m}"/>`;
}
export function thanh(x, y, w, h, m, huong = 1, r = 2) {
  if (w <= 0.05) return ''; r = Math.min(r, h / 2, w);
  return huong >= 0
    ? `<path d="M${p(x)} ${p(y)}H${p(x + w - r)}Q${p(x + w)} ${p(y)} ${p(x + w)} ${p(y + r)}V${p(y + h - r)}Q${p(x + w)} ${p(y + h)} ${p(x + w - r)} ${p(y + h)}H${p(x)}Z" fill="${m}"/>`
    : `<path d="M${p(x)} ${p(y)}H${p(x - w + r)}Q${p(x - w)} ${p(y)} ${p(x - w)} ${p(y + r)}V${p(y + h - r)}Q${p(x - w)} ${p(y + h)} ${p(x - w + r)} ${p(y + h)}H${p(x)}Z" fill="${m}"/>`;
}
export const duong = (ds, m, w = 1.8, dut) => { let d = ''; ds.forEach((q, i) => { if (q) d += (d && ds[i - 1] ? 'L' : 'M') + p(q[0]) + ' ' + p(q[1]); }); return d ? `<path d="${d}" fill="none" stroke="${m}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"${dut ? ` stroke-dasharray="${dut}"` : ''}/>` : ''; };
export const vung = (ds, y0, m, o = 0.12) => { const q = ds.filter(Boolean); return q.length < 2 ? '' : `<path d="M${p(q[0][0])} ${p(y0)}${q.map((z) => 'L' + p(z[0]) + ' ' + p(z[1])).join('')}L${p(q[q.length - 1][0])} ${p(y0)}Z" fill="${m}" fill-opacity="${o}"/>`; };
export const cham = (x, y, r, m, vien = '#FFFFFF', w = 1.4) => `<circle cx="${p(x)}" cy="${p(y)}" r="${p(r)}" fill="${m}" stroke="${vien}" stroke-width="${w}"/>`;
// ký hiệu xếp loại, phân biệt được khi in trắng đen: tốt = tam giác lên, bình thường = tròn rỗng, báo động = tam giác xuống đặc
export function dauXep(x, y, r, xep) {
  if (xep === 'tot') return `<path d="M${p(x)} ${p(y - r)}L${p(x + r)} ${p(y + r * 0.8)}H${p(x - r)}Z" fill="${M.xanhDam}" stroke="#FFFFFF" stroke-width="1"/>`;
  if (xep === 'bao_dong') return `<path d="M${p(x)} ${p(y + r)}L${p(x + r)} ${p(y - r * 0.8)}H${p(x - r)}Z" fill="${M.doDam}" stroke="#FFFFFF" stroke-width="1"/>`;
  return `<circle cx="${p(x)}" cy="${p(y)}" r="${p(r * 0.82)}" fill="#FFFFFF" stroke="${M.xam}" stroke-width="1.5"/>`;
}
export const nhom = (ma, than) => (ma ? `<g data-ma="${esc(ma)}">${than}</g>` : than);
export const svg = (rong, cao, than, ten = '') => `<svg xmlns="http://www.w3.org/2000/svg" width="${p(rong)}" height="${p(cao)}" viewBox="0 0 ${p(rong)} ${p(cao)}" font-family="${PHONG}"${ten ? ` role="img" aria-label="${esc(ten)}"` : ''}>${than}</svg>`;
// chữ căn giữa tại x nhưng không tràn mép [0, W]
export const Tm = (x, y, s, W, o = {}) => { const w = rongChu(s, o.c || 9, o.b) / 2; return T(Math.max(w, Math.min(W - w, x)), y, s, { ...o, a: 'middle' }); };
export const coSvg = (s) => { const m = /width="([\d.]+)" height="([\d.]+)"/.exec(s || ''); return m ? { rong: Number(m[1]), cao: Number(m[2]) } : null; };

export function buocDep(max, n = 4) {
  if (!(max > 0)) return 1;
  const tho = max / n, mu = 10 ** Math.floor(Math.log10(tho)), r = tho / mu;
  return (r <= 1 ? 1 : r <= 2 ? 2 : r <= 2.5 ? 2.5 : r <= 5 ? 5 : 10) * mu;
}
// chú giải: hàng ngang, tự xuống dòng → { s, cao }
export function chuGiai(ds, x, y, r, c) {
  let cx = x, cy = y, s = '';
  for (const g of ds.filter(Boolean)) {
    const w = (g.kieu === 've' ? g.w + 2 : 13) + rongChu(g.ten, c) + 14;
    if (cx > x && cx + w - 14 > x + r) { cx = x; cy += c * 1.55; }
    if (g.kieu === 've') { s += g.ve(cx, cy) + T(cx + g.w + 2, cy, g.ten, { c, f: M.chu2 }); cx += w; continue; }
    if (g.kieu === 'chu') { s += T(cx, cy, g.ten, { c, f: M.chu2 }); cx += w - 13; continue; }
    if (g.kieu === 'duong') s += L(cx, cy - c * 0.32, cx + 10, cy - c * 0.32, g.mau, g.dut ? 1.3 : 2, g.dut);
    else if (g.kieu === 'vach') s += L(cx + 1, cy - c * 0.32, cx + 10, cy - c * 0.32, g.mau, 2.2);
    else if (g.xep) s += dauXep(cx + 5, cy - c * 0.34, c * 0.44, g.xep);
    else s += O(cx, cy - c * 0.72, 9, c * 0.72, g.mau);
    s += T(cx + 13, cy, g.ten, { c, f: M.chu2 }); cx += w;
  }
  return { s, cao: cy - y + c * 1.2 };
}
// trục tung + lưới ngang
export function lucNgang({ trai, phai, Y, tran, b, san = 0, c, f, dv }) {
  let s = '';
  for (let v = san; v <= tran + b * 1e-6; v += b) s += L(trai, Y(v), phai, Y(v), v === san ? M.truc : M.luoi, v === san ? 0.9 : 0.7) + T(trai - 5, Y(v) + c * 0.34, (f || so)(v), { c, f: M.chu3, a: 'end' });
  return s + (dv ? T(0, Y(tran) - c * 0.95, dv, { c: c * 0.92, f: M.chu3 }) : '');
}
