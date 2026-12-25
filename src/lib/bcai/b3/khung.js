// NEW - 3.250.0: báo cáo khu vực mẫu 3 — khung trang và các mảnh vẽ dùng lại (tiêu đề, chú giải, thanh, ô số, ảnh sản phẩm).
import { Giay, KHO } from './ve.js';

export const X0 = 39.7, W = KHO.rong - 2 * X0, DAY = 806;   // lề trái, bề ngang nội dung, đáy nội dung
export const C = { chu: '#14213A', chu2: '#46525F', chu3: '#6B7683', ke: '#D9DEE3', ke2: '#E7EAED', nen: '#F3F5F6', chinh: '#1E5F63', sale: '#E3A62F', cu: '#C3CBD2', hong: '#D6006C', xanh: '#1B7A4B', do: '#B4232A', vang: '#8A5F0A', trang: '#FFFFFF' };
export const MAU_O = { t1: '#DDF0E5', t2: '#A5D6BA', t3: '#1B7A4B', g1: '#FBE4E2', g2: '#EFA9A4', g3: '#B4232A', xx: '#E3E7EA' };

/* ---------- số ---------- */
export const so = (v, n = 0) => { const a = Math.abs(v || 0).toFixed(n), [p, l] = a.split('.'); return (v < 0 && Number(a) ? '−' : '') + p.replace(/\B(?=(\d{3})+$)/g, '.') + (l ? ',' + l : ''); };
export const tr = (v) => so((v || 0) / 1e6, 1);
export const nghin = (v) => so((v || 0) / 1000) + ' nghìn';
export const tien = (v) => so((v || 0) / 1000);   // NEW - mẫu 4: tiền chỉ một kiểu, bỏ 3 số 0 cuối (nghìn đồng)
export const lech = (a, b) => (b > 0 ? (a / b - 1) * 100 : null);
export const pt = (p) => (p == null || !isFinite(p) ? 'mới bán' : p >= 100 ? 'gấp ' + so(1 + p / 100, 1) + ' lần' : (p > 0 ? '+' : p < 0 ? '−' : '') + so(Math.abs(p), 1) + '%');
export const mauLech = (p) => (p == null ? C.xanh : p > 0 ? C.xanh : p < 0 ? C.do : C.chu2);
export const hon = (p, n = 1) => (Math.abs(p) < 0.05 ? 'ngang' : `${p > 0 ? 'cao hơn' : 'thấp hơn'} ${so(Math.abs(p), n)}% so với`);
export const ddmm = (s) => `${s.slice(8, 10)}/${s.slice(5, 7)}`;
export const congNgay = (s, n) => new Date(Date.parse(s + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
export const noi = (ds) => ds.join(', ');
const sum = (ds, f) => ds.reduce((s, x) => s + (f(x) || 0), 0);
export { sum };

// giữ các cụm đi liền nhau, không xuống dòng giữa chừng
const CUM = /(cửa hàng|tháng 11|hàng sale|hàng chính|mỗi ngày|bán ra|đủ bán|mở sale|hôm trước|giờ công|nón vải|khu vực|mũ sale|sản phẩm|đơn hàng|7 ngày)/g;
export const dinh = (s) => String(s || '').replace(CUM, (x) => x.replace(/ /g, '\u00a0')).replace(/(\d) (triệu|nghìn|cửa|ngày|mẫu|chỗ|cái|việc|đơn|lần|người|giờ)/g, '$1\u00a0$2').replace(/(sản\u00a0phẩm|1\u00a0đơn) (\d)/g, '$1\u00a0$2');

export class To extends Giay {
  constructor(PDFDocument, phong, o) { super(PDFDocument, phong, o); this.o0 = true; this.kieu = o.kieu; this.noi = o.noi; }
  /* ---------- trang ---------- */
  moTrang(muc, tieu, phu) {
    if (!this.o0) this.them(); this.o0 = false;
    let y = 44;
    const w = this.chu('Nón Sơn', X0, y, { c: 11, k: 'B', m: C.hong }), n = this.rong(this.kieu, 9, 'S') + 14;
    this.hopTron(X0 + w + 10, y - 10, n, 14, 2, C.chu); this.chu(this.kieu, X0 + w + 17, y, { c: 9, k: 'S', m: C.trang });
    this.chuVua(muc, X0 + w + n + 20, y, W - w - n - 30 - this.rong(this.noi, 9), { c: 9, k: 'S' }); this.chu(this.noi, X0 + W, y, { c: 9, m: C.chu2, a: 'r' });
    y = 60; tieu = dinh(tieu); let ds = this.ngat(tieu, W, 23, 'B', 'B');
    if (ds.length > 1) for (let r = W * 0.62; r < W; r += 6) { const d = this.ngat(tieu, r, 23, 'B', 'B'); if (d.length === ds.length) { ds = d; break; } }
    ds.forEach((d) => { this.dong(d, X0, y + 20, { c: 23, m: C.chu }); y += 27.6; });
    y += 6; if (phu) y += this.doan(dinh(phu), X0, y, W, { c: 11, m: C.chu2, lh: 1.4 });
    this.y = y + 12;
  }
  con2() { return DAY - this.y; }
  /* ---------- hình ---------- */
  hopTron(x, y, w, h, r, m, goc = 'tpdt') {   // goc: 't' = bo góc theo thứ tự trên trái, trên phải, dưới phải, dưới trái ('0' = vuông)
    if (w <= 0 || h <= 0) return; r = Math.min(r, w / 2, h / 2); const k = r * 0.4477, [a, b, c, d] = [...goc].map((z) => (z === '0' ? 0 : r)), n = (v) => (Math.round(v * 100) / 100).toString();
    const q = (z) => (z ? k : 0);
    const p = [`${n(x + a)} ${n(y)} m ${n(x + w - b)} ${n(y)} l`, b && `${n(x + w - q(b))} ${n(y)} ${n(x + w)} ${n(y + q(b))} ${n(x + w)} ${n(y + b)} c`, `${n(x + w)} ${n(y + h - c)} l`, c && `${n(x + w)} ${n(y + h - q(c))} ${n(x + w - q(c))} ${n(y + h)} ${n(x + w - c)} ${n(y + h)} c`,
      `${n(x + d)} ${n(y + h)} l`, d && `${n(x + q(d))} ${n(y + h)} ${n(x)} ${n(y + h - q(d))} ${n(x)} ${n(y + h - d)} c`, `${n(x)} ${n(y + a)} l`, a && `${n(x)} ${n(y + q(a))} ${n(x + q(a))} ${n(y)} ${n(x + a)} ${n(y)} c`].filter(Boolean).join(' ');
    const v = parseInt(m.slice(1), 16); this.o.push(`${[v >> 16, (v >> 8) & 255, v & 255].map((z) => n(z / 255)).join(' ')} rg ${p} h f`);
  }
  thanh(x, y, w, h, m) { this.hopTron(x, y, Math.max(w, 1.5), h, 3, m, '0tt0'); }
  cot(x, y, w, h, m) { this.hopTron(x, y, w, Math.max(h, 1.5), 3, m, 'tt00'); }
  /* ---------- chữ ---------- */
  h2(t, { x = X0, r = W, nho = '', truoc = 14, m = C.chu, sau = 9 } = {}) { this.y += truoc; const h = this.doan(t, x, this.y, r, { c: 13, k: 'B', m, lh: 1.25 }); if (nho) this.chu(nho, x + this.rong(t, 13, 'B') + 7, this.y + 12.7, { c: 9, m: C.chu3 }); this.y += h + sau - 2; }
  h2o(t, x, y, r, { nho = '', m = C.chu, c = 13 } = {}) { const h = this.doan(t, x, y, r, { c, k: 'B', m, lh: 1.25 }); if (nho) { const w = this.rong(t, c, 'B'); if (w + this.rong(nho, 9) + 7 <= r) this.chu(nho, x + w + 7, y + c * 0.98, { c: 9, m: C.chu3 }); } return h; }
  h3(t, x, y, { m = C.chu, c = 10.5, r = W } = {}) { return this.doan(t, x, y, r, { c, k: 'S', m, lh: 1.3 }); }
  nhoChu(t, { x = X0, r = W, truoc = 6, y } = {}) { if (y == null) this.y += truoc; const h = this.doan(t, x, y ?? this.y, r, { c: 8.8, m: C.chu3, lh: 1.4 }); if (y == null) this.y += h; return h; }
  chuGiai(ds, phai = '', { x = X0, r = W, y } = {}) {   // ds = [[màu | [màu, màu], tên]]
    const y0 = y ?? this.y; let z = x;
    for (const [m, t] of ds) { for (const mm of [m].flat()) { this.hopTron(z, y0 + 1, 11, 11, 2, mm); z += 14; } z += 2 + this.chu(t, z + 2, y0 + 10, { c: 9.5, m: C.chu2 }) + 16; }
    if (phai) this.chu(phai, x + r, y0 + 10, { c: 9.5, m: C.chu2, a: 'r' }); if (y == null) this.y += 21; return 21;
  }
  // hai thanh: nay (đậm, số to) trên, cũ (xám, số nhỏ) dưới
  cap(x, y, r, nay, cu, mx, m, { h = 17, h0 = 10, c = 13, c0 = 9, f = tien } = {}) {
    const w = Math.max(nay, 0) / mx * r * 0.86; this.thanh(x, y, w, h, m); this.chu(f(nay), x + Math.max(w, 1.5) + 6, y + h / 2 + c * 0.36, { c, k: 'B' }); let y1 = y + h;
    if (cu > 0 && cu / mx > 0.004) { const w0 = cu / mx * r * 0.86; this.thanh(x, y1 + 3, w0, h0, C.cu); this.chu(f(cu), x + w0 + 6, y1 + 3 + h0 / 2 + c0 * 0.36, { c: c0, m: C.chu3 }); y1 += 3 + h0; } return y1 - y;
  }
  // thanh chia phần, luôn đủ 100%: ds = [[nhãn, phần, màu, màu chữ]]
  tram(x, y, r, h, ds, { c = 10, dem = 5 } = {}) {
    const t = sum(ds, (d) => Math.max(d[1], 0)) || 1; let z = x, con = 100; const v = ds.filter((d) => d[1] > 0);
    v.forEach(([n, a, m, mc = C.trang], i) => {
      const p = i === v.length - 1 ? con : Math.round(a / t * 1000) / 10, w = a / t * (r - 1.5 * (v.length - 1)); con = Math.round((con - p) * 10) / 10;
      this.hop(z, y, w, h, m); const ch = so(p, 1) + '%', d = [n ? n + ' ' + ch : ch, ch].find((s) => this.rong(s, c, 'S') + dem * 1.4 <= w); if (d) this.chu(d, z + dem, y + h / 2 + c * 0.36, { c, k: 'S', m: mc }); z += w + 1.5;
    });
  }
  // 4 ô số có kẻ trên dưới: ds = [[nhãn, số, dòng dưới | [[chữ, màu, đậm]…]]]
  bon(ds, { c = 17 } = {}) {
    const n = ds.length, g = 12, w = (W - g * (n - 1)) / n; this.ke(X0, this.y, X0 + W, this.y, C.ke, 0.6);
    ds.forEach(([a, b, d], i) => {
      const x = X0 + i * (w + g); this.chu(a, x, this.y + 18, { c: 9, m: C.chu2 }); this.chuVua(b, x, this.y + 37, w, { c, k: 'B' });
      let z = x; for (const [t, m = C.chu3, dam] of [d].flat(1)) z += this.chu(t, z, this.y + 50, { c: dam ? 9.2 : 8.3, k: dam ? 'B' : 'R', m }) + 2.5;
    });
    this.y += 59; this.ke(X0, this.y, X0 + W, this.y, C.ke, 0.6);
  }
  // ảnh sản phẩm + chữ: d = { mm, to, nho: [[chữ, màu, đậm]] }
  sp(x, y, w, d, { ha = 56, wa = 62 } = {}) {
    if (!this.hinh(d.mm, x, y, wa, ha)) { this.hopTron(x, y, wa, ha, 4, '#EEF1F3'); this.chu('Chưa có ảnh', x + wa / 2, y + ha / 2 + 3, { c: 7.5, m: C.chu3, a: 'g' }); }
    let z = y + ha + 13; this.chuVua(d.to, x, z, w, { c: 13, k: 'B' }); z += 11; this.chuVua(d.mm, x, z, w, { c: 8.8, k: 'S' });
    for (const [t, m = C.chu2, dam] of d.nho) { z += 10.2; this.chuVua(t, x, z, w, { c: 7.8, k: dam ? 'M' : 'R', m }); } return z + 4 - y;
  }
  hangSp(ten, ds, { mau, phai = '', ha, truocKe = true } = {}) {
    if (truocKe) this.ke(X0, this.y, X0 + W, this.y, C.ke, 0.6); let x = X0; const y = this.y + 6; if (mau) { this.hopTron(x, y + 2, 11, 11, 2, mau); x += 17; }
    this.chu(ten, x, y + 12.5, { c: 13, k: 'B' }); if (phai) this.chu(phai, X0 + W, y + 12, { c: 10, k: 'S', a: 'r' });
    const w = (W - 32) / 5; let h = 0; if (!ds.length) { this.chu('Không có mã nào.', X0, y + 32, { c: 10, m: C.chu3 }); h = 22; }
    ds.slice(0, 5).forEach((d, i) => { h = Math.max(h, this.sp(X0 + i * (w + 8), y + 19, w - 2, d, { ha })); }); this.y = y + 19 + h + 5;
  }
  // bảng nhỏ: cot = [[tên, rộng, canh 'l'|'r']]; dong = [[ô | [chữ, màu, đậm, cỡ] | [[chữ…],[chữ…]] ]]
  bang(x, y, r, cot, dong, { c = 9.4, cao = 17, dau = true } = {}) {
    const w0 = r - sum(cot, (k) => k[1] || 0); const vt = []; let z = x; cot.forEach(([, w], i) => { vt[i] = [z, w || w0]; z += w || w0; });
    if (dau) { cot.forEach(([t, , a = 'l'], i) => this.chu(t, a === 'r' ? vt[i][0] + vt[i][1] : vt[i][0], y + 9, { c: 8, m: C.chu3, a })); y += 14; }
    for (const d of dong) {
      this.ke(x, y, x + r, y, C.ke2, 0.6);
      d.forEach((o, i) => { const a = cot[i][2] || 'l', [vx, vw] = vt[i], ds = Array.isArray(o?.[0]) ? o : [Array.isArray(o) ? o : [o]], b = y + cao / 2 + c * 0.36;
        if (a === 'r') { let xr = vx + vw; for (const [t, m = C.chu, k = 'R', cc = c] of [...ds].reverse()) xr -= this.chu(t, xr, b, { c: cc, k, m, a: 'r' }) + 2.5; } else { let xl = vx; for (const [t, m = C.chu, k = 'M', cc = c] of ds) xl += this.chuVuaR(t, xl, b, vx + vw - xl - 3, { c: cc, k, m }) + 2.5; } });
      y += cao;
    } return y;
  }
  chuVuaR(s, x, y, r, o) { this.chuVua(s, x, y, r, o); return Math.min(this.rong(s, o.c, o.k), r); }
}
