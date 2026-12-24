// NEW - 3.247.0: BÁO CÁO TOÀN DIỆN KHU VỰC (bản 2) trên trang web. Cùng mã vẽ các phần với bản PDF (phan_*.js), nhưng mỗi khối trả ra DỮ LIỆU
//   (tiêu đề, bảng, ô số, hình SVG…) để React dựng: bảng là bảng HTML đọc được trên điện thoại, hình vẽ theo bề rộng thật của màn.
// Các hàm trong khoi.js thấy g.web thì gọi vào đây thay vì vẽ lên trang giấy.
import { Giay, M, KHO, R } from './ve.js';
import { soan, chay } from './bao.js';
import { mang } from './khoi.js';

export const TL = 1.3;   // hình vẽ theo đơn vị của bản in rồi phóng lên từng này để chữ đủ đọc trên màn
const DAM = { R: 400, M: 500, S: 600, B: 700 }, n1 = (v) => Math.round(v * 10) / 10, thoat = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
let ctx = null; const rongKy = new Map();
function doKy(ch, k) { const kh = k + ch; let v = rongKy.get(kh); if (v === undefined) { ctx ||= document.createElement('canvas').getContext('2d'); ctx.font = `${DAM[k] || 400} 100px "Be Vietnam Pro", sans-serif`; v = ctx.measureText(ch).width / 100; rongKy.set(kh, v); } return v; }

export class GiayWeb {
  constructor({ rong, anh = {} }) { this.web = true; this.rongMan = rong; this.anhWeb = anh; this.y = 0; this.o = []; this.tr = [this.o]; this.muc = []; this.canh = []; this.phan = []; this.khoi = []; this.hep = false; }
  con() { return 1e9; } can() { return false; } them() {}
  rong(s, c = 9, k = 'R') { let w = 0; for (const ch of String(s ?? '').normalize('NFC')) w += doKy(ch, k); return w * c; }
  /* nét vẽ → SVG */
  chu(s, x, y, { c = 9, k = 'R', m = M.chu, a = 'l' } = {}) { s = String(s ?? ''); if (!s) return 0; this.o.push(`<text x="${n1(x)}" y="${n1(y)}" font-size="${n1(c)}" font-weight="${DAM[k] || 400}" fill="${m}"${a === 'r' ? ' text-anchor="end"' : a === 'g' ? ' text-anchor="middle"' : ''}>${thoat(s)}</text>`); return this.rong(s, c, k); }
  hop(x, y, w, h, m, { vien, dv = 0.6 } = {}) { if (w > 0 && h > 0) this.o.push(`<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" fill="${m || 'none'}"${vien ? ` stroke="${vien}" stroke-width="${dv}"` : ''}/>`); }
  ke(x1, y1, x2, y2, m = M.ke, w = 0.5, dut) { this.o.push(`<line x1="${n1(x1)}" y1="${n1(y1)}" x2="${n1(x2)}" y2="${n1(y2)}" stroke="${m}" stroke-width="${w}"${dut ? ` stroke-dasharray="${dut}"` : ''}/>`); }
  duong(ds, m, w = 1, dut) { let s = '', noi = false; for (const p of ds) { if (!p) { noi = false; continue; } s += `${noi ? 'L' : 'M'}${n1(p[0])} ${n1(p[1])}`; noi = true; } if (s) this.o.push(`<path d="${s}" fill="none" stroke="${m}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"${dut ? ` stroke-dasharray="${dut}"` : ''}/>`); }
  da(ds, m) { if (ds.length > 2) this.o.push(`<polygon points="${ds.map((p) => p.map(n1).join(',')).join(' ')}" fill="${m}"/>`); }
  tron(x, y, r, m, vien, dv = 0.8) { this.o.push(`<circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(r)}" fill="${m || 'none'}"${vien ? ` stroke="${vien}" stroke-width="${dv}"` : ''}/>`); }
  hinh(ma, x, y, w, h) { const u = this.anhWeb[ma]; if (!u) return false; this.o.push(`<image href="${thoat(u)}" x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" preserveAspectRatio="xMidYMid meet"/>`); return true; }
  // đoạn chữ vẽ thẳng (ngoài hình và ô bảng) → một đoạn văn
  doan(s, x, y, r, o = {}) { if (!this.trongHinh) { this.day({ k: 'van', s }); return 0; } return Giay.prototype.doan.call(this, s, x, y, r, o); }
  /* khối */
  moPhan(so, ten) { this.khoi = []; this.phan.push({ so, ten, khoi: this.khoi }); this.muc.push([so, ten, 0, 0]); }
  day(k) { this.khoi.push(this.hep ? { ...k, hep: 1 } : k); }
  gom(f) { const cu = this.khoi; this.khoi = []; f(); const ra = this.khoi; this.khoi = cu; return ra; }
  veRieng(w, h, f) { const cu = this.o, y = this.y, t = this.trongHinh; this.o = []; this.y = 0; this.trongHinh = true; let s; try { f(this); s = { svg: this.o.join(''), w: n1(w), h: n1(h ?? this.y) }; } finally { this.o = cu; this.y = y; this.trongHinh = t; } return s; }
  hinhWeb(f) { const w = Math.max(250, this.rongMan / TL); const s = this.veRieng(w, null, () => f(w)); if (s.svg) this.day({ k: 'hinh', ...s }); }
  bangWeb(cot, dong, { r = R, cao = 12.6, tong = 0, nen } = {}) {
    cot = mang(cot).filter(Boolean); dong = mang(dong); if (!dong.length || !cot.length) return;
    const coVe = (k) => k.ve && !k.v, rC = (k) => (typeof k.w === 'number' ? k.w : 150), chuan = (v) => (v === null || v === undefined || v === '' ? null : typeof v === 'object' ? { s: String(v.s ?? ''), m: v.m, k: v.k } : { s: String(v) });
    const ds = dong.map((d, i) => {
      if (d._nhom) return { nhom: d._nhom, phu: d._phu, m: d.m }; const laTong = i >= dong.length - tong, h = Math.min(30, typeof cao === 'function' ? cao(d) : cao);
      const o = cot.map((k) => { if (k.ve && !(laTong && k.v && !k.veTong)) { const x = this.veRieng(rC(k), h, (q) => k.ve(q, d, 0, 0, rC(k), h, i)); return x.svg ? x : null; } const v = chuan(k.v?.(d, i)); return v && { ...v, m: v.m || k.m, k: v.k || k.k }; });
      return { o, tong: laTong || undefined, nen: !laTong && nen?.(d, i) ? 1 : undefined, ma: /^[A-Z]{2}\d{5}$/.test(d.ma || '') ? d.ma : undefined };
    });
    const giu = cot.map((k, j) => !(k.w <= 6 && !k.t) && (k.t || ds.some((d) => d.o?.[j])));   // cột đệm của bản in thì bỏ
    const cs = cot.map((k) => ({ t: String(k.t || '').replace(/-\n/g, '').replace(/\n/g, ' '), a: coVe(k) ? 'v' : k.a || 'l', w: k.w, nhom: k.nhom || '', dai: k.nhieu ? 1 : undefined })).filter((_, j) => giu[j]);
    this.day({ k: 'bang', cot: cs, dong: ds.map((d) => (d.o ? { ...d, o: d.o.filter((_, j) => giu[j]) } : d)), ...(r < R * 0.7 ? { hep: 1 } : {}) });
  }
}
for (const n of ['vua', 'chuVua', 'ngat', 'dong', 'caoDoan']) GiayWeb.prototype[n] = Giay.prototype[n];

// { goi, bao_cao, ten_kv }, bề rộng vùng đọc (px), ảnh { mã: đường dẫn } → { dau, phan: [{ so, ten, khoi }] }
export function dungWeb({ goi, bao_cao, ten_kv }, { rong, anh, baoLoi } = {}) {
  const s = soan({ goi, bao_cao, ten_kv }), g = new GiayWeb({ rong, anh }); g.ngayBc = s.ngayBc; g.tuan = s.bk.tuan || null;
  chay(g, s, baoLoi); return { dau: s.dau, phan: g.phan, canh: g.canh };
}
export { KHO };
