// NEW - 3.246.0: BÁO CÁO TOÀN DIỆN KHU VỰC (bản 2) — phần 1/3: bộ vẽ trang A4.
// Vẽ thẳng theo tọa độ, mỗi trang là một dãy lệnh; ghi vào PDF ở bước cuối (ghi()). Không dàn trang thử nhiều lần nên 12 trang có ảnh vẫn nhẹ với máy chủ.
// JS thuần: không phụ thuộc trình duyệt hay máy chủ. PDFDocument, phông và ảnh do nơi gọi đưa vào.
export const M = {
  chu: '#14213A', chu2: '#46525F', chu3: '#6B7683', ke: '#D9DEE3', keDam: '#9AA5B1', nen: '#F4F6F7', nen2: '#EAF1F1', trang: '#FFFFFF',
  teal: '#1E5F63', tealSang: '#7FB0AF', tealNhat: '#CFE2E1', vang: '#B98A32', vangNhat: '#EAD9B2', hong: '#D6006C',
  xanh: '#1B7A4B', xanhNhat: '#CFE9DB', do: '#B4232A', doNhat: '#F6D5D3', xam: '#8C97A3', xamNhat: '#CDD4DA',
};
export const KHO = { rong: 595.28, cao: 841.89, le: 36, tren: 47, duoi: 36 };
export const R = KHO.rong - 2 * KHO.le;
const n2 = (v) => (Math.round(v * 100) / 100).toString();
const mau = (h) => { const v = parseInt(h.slice(1), 16); return [v >> 16, (v >> 8) & 255, v & 255].map((x) => n2(x / 255)).join(' '); };
const nhoMau = new Map(), mr = (h) => { let v = nhoMau.get(h); if (!v) nhoMau.set(h, v = mau(h)); return v; };

export class Giay {
  // phong = { R, M, S, B } dữ liệu tệp TrueType; anh = Map(mã → Buffer JPEG)
  constructor(PDFDocument, phong, { anh = new Map(), tieu = '', nho = '' } = {}) {
    this.doc = new PDFDocument({ size: [KHO.rong, KHO.cao], margin: 0, autoFirstPage: false, bufferPages: true, compress: true, info: { Title: tieu, Author: 'Nón Sơn', Subject: nho, Creator: 'Điều phối hàng hóa Nón Sơn' } });
    this.f = {}; for (const [k, b] of Object.entries(phong)) { this.doc.registerFont(k, b); this.doc.font(k); this.f[k] = { o: this.doc._font, c: new Map() }; }
    this.anh = anh; this.anhMo = new Map(); this.tr = []; this.y = KHO.tren; this.muc = []; this.canh = [];   // canh = cảnh báo số không khớp, trả về nơi gọi
    this.them();
  }
  get cuoi() { return KHO.cao - KHO.duoi; }
  them() { const v = this.tieuVua; if (v && v.o === this.o && Math.abs(v.y - this.y) < 0.01) this.canh.push(`Tiêu đề “${v.t}” đứng trơ cuối trang ${this.tr.length}`); this.o = []; this.tr.push(this.o); this.y = KHO.tren; }
  con() { return this.cuoi - this.y; }
  // đủ chỗ cao h thì thôi, không đủ thì sang trang mới; trả true nếu vừa sang trang
  can(h) { if (this.y + h <= this.cuoi) return false; this.them(); return true; }
  kt(ch, k) {   // một chữ cái → mã trong phông + bề rộng (nhớ lại, không chạy bộ xếp chữ)
    const f = this.f[k]; let g = f.c.get(ch); if (g) return g;
    const cp = ch.codePointAt(0), gl = f.o.font.glyphForCodePoint(cp), id = f.o.subset.includeGlyph(gl.id), w = gl.advanceWidth * f.o.scale;
    if (f.o.widths[id] == null) f.o.widths[id] = w; if (f.o.unicode[id] == null) f.o.unicode[id] = [cp];
    f.c.set(ch, g = { h: id.toString(16).padStart(4, '0'), w: w / 1000 }); return g;
  }
  rong(s, c = 9, k = 'R') { let w = 0; for (const ch of String(s ?? '').normalize('NFC')) w += this.kt(ch, k).w; return w * c; }
  vua(s, r, c, k) { s = String(s ?? ''); if (this.rong(s, c, k) <= r + 0.01) return s; while (s.length > 1 && this.rong(s + '…', c, k) > r) s = s.slice(0, -1); return s.replace(/[\s,.;:-]+$/, '') + '…'; }
  // chữ một dòng trong bề rộng r: dài hơn thì thu cỡ chữ tới 82%, vẫn dài mới cắt bằng dấu ba chấm
  chuVua(s, x, y, r, { c = 9, k = 'R', ...o } = {}) { const w = this.rong(s, c, k), c1 = w > r ? Math.max(c * 0.82, 7.2, (c * r) / w - 0.01) : c; return this.chu(this.vua(s, r, c1, k), x, y, { c: c1, k, ...o }); }
  // chữ một dòng; y là đường chân chữ. a: 'l' trái | 'r' phải (x là mép phải) | 'g' giữa
  chu(s, x, y, { c = 9, k = 'R', m = M.chu, a = 'l' } = {}) {
    s = String(s ?? '').normalize('NFC'); if (!s) return 0;
    let h = '', w = 0; for (const ch of s) { const g = this.kt(ch, k); h += g.h; w += g.w; } w *= c;
    this.o.push(`BT ${mr(m)} rg /${this.f[k].o.id} ${c} Tf 1 0 0 -1 ${n2(a === 'r' ? x - w : a === 'g' ? x - w / 2 : x)} ${n2(y)} Tm <${h}> Tj ET`);
    (this.o.f ||= new Set()).add(k); return w;
  }
  hop(x, y, w, h, m, { vien, dv = 0.6 } = {}) { if (w <= 0 || h <= 0) return; this.o.push(`${m ? mr(m) + ' rg ' : ''}${vien ? `${mr(vien)} RG ${dv} w ` : ''}${n2(x)} ${n2(y)} ${n2(w)} ${n2(h)} re ${m && vien ? 'B' : m ? 'f' : 'S'}`); }
  ke(x1, y1, x2, y2, m = M.ke, w = 0.5, dut) { this.o.push(`${mr(m)} RG ${w} w ${dut ? `[${dut}] 0 d ` : ''}${n2(x1)} ${n2(y1)} m ${n2(x2)} ${n2(y2)} l S${dut ? ' [] 0 d' : ''}`); }
  duong(ds, m, w = 1, dut) { let s = '', noi = false; for (const p of ds) { if (!p) { noi = false; continue; } s += `${n2(p[0])} ${n2(p[1])} ${noi ? 'l' : 'm'} `; noi = true; } if (s) this.o.push(`${mr(m)} RG ${w} w 1 j 1 J ${dut ? `[${dut}] 0 d ` : ''}${s}S 0 j 0 J${dut ? ' [] 0 d' : ''}`); }
  da(ds, m) { if (ds.length > 2) this.o.push(`${mr(m)} rg ${ds.map((p, i) => `${n2(p[0])} ${n2(p[1])} ${i ? 'l' : 'm'}`).join(' ')} h f`); }
  tron(x, y, r, m, vien, dv = 0.8) {
    const q = r * 0.5523, a = [[x + r, y], [x + r, y + q, x + q, y + r, x, y + r], [x - q, y + r, x - r, y + q, x - r, y], [x - r, y - q, x - q, y - r, x, y - r], [x + q, y - r, x + r, y - q, x + r, y]];
    this.o.push(`${m ? mr(m) + ' rg ' : ''}${vien ? `${mr(vien)} RG ${dv} w ` : ''}${a.map((v, i) => v.map(n2).join(' ') + (i ? ' c' : ' m')).join(' ')} h ${m && vien ? 'B' : m ? 'f' : 'S'}`);
  }
  // ảnh vừa khít trong ô, giữ tỷ lệ; không có ảnh thì trả false
  hinh(ma, x, y, w, h) {
    let im = this.anhMo.get(ma);
    if (im === undefined) { const b = this.anh.get(ma); try { im = b ? this.doc.openImage(b) : null; if (im) im.embed(this.doc); } catch { im = null; } this.anhMo.set(ma, im); }
    if (!im) return false;
    const t = Math.min(w / im.width, h / im.height), iw = im.width * t, ih = im.height * t, ix = x + (w - iw) / 2, iy = y + (h - ih) / 2;
    this.o.push(`q ${n2(iw)} 0 0 ${n2(-ih)} ${n2(ix)} ${n2(iy + ih)} cm /${im.label} Do Q`); (this.o.a ||= new Set()).add(im); return true;
  }
  /* ----- đoạn chữ có **đậm** ----- */
  ngat(s, r, c = 9.6, k = 'R', kd = 'B') {   // → các dòng, mỗi dòng là dãy [chữ, phông]
    const tu = []; String(s ?? '').normalize('NFC').split('**').forEach((d, i) => d.split(/[ \n]+/).forEach((t, j, a) => { if (t) tu.push([t, i % 2 ? kd : k, j > 0 || !tu.length || (i > 0 && d.startsWith(' ')) || (j === 0 && tu._cach)]); if (j === a.length - 1) tu._cach = t === ''; }));
    const ra = []; let d = [], w = 0; const cach = this.rong(' ', c, k);
    for (const [t, p, moi] of tu) {
      const wt = this.rong(t, c, p), g = d.length && moi ? cach : 0;
      if (d.length && w + g + wt > r && moi) { ra.push(d); d = [[t, p]]; w = wt; }
      else { if (d.length && d[d.length - 1][1] === p) d[d.length - 1][0] += (g ? ' ' : '') + t; else d.push([(g ? ' ' : '') + t, p]); w += g + wt; }
    }
    if (d.length) ra.push(d); return ra;
  }
  dong(d, x, y, o) { for (const [t, k] of d) x += this.chu(t, x, y, { ...o, k }); return x; }
  // vẽ đoạn văn từ y (mép trên), trả chiều cao
  doan(s, x, y, r, { c = 9.6, k = 'R', m = M.chu, lh = 1.36, toi = 99 } = {}) { const ds = this.ngat(s, r, c, k).slice(0, toi), h = c * lh; ds.forEach((d, i) => this.dong(d, x, y + h * i + c * 0.98, { c, m })); return ds.length * h; }
  caoDoan(s, r, { c = 9.6, k = 'R', lh = 1.36 } = {}) { return this.ngat(s, r, c, k).length * c * lh; }
  /* ----- ghi ra PDF ----- */
  ghi(chan) {   // chan(giay, trang, tổng) vẽ đầu và chân trang
    const n = this.tr.length;
    this.tr.forEach((o, i) => { this.o = o; chan?.(this, i + 1, n); });
    for (const o of this.tr) {
      this.doc.addPage(); const p = this.doc.page;
      for (const k of o.f || []) p.fonts[this.f[k].o.id] = this.f[k].o.ref();
      for (const im of o.a || []) p.xobjects[im.label] = im.obj;
      this.doc.addContent(o.join('\n'));
    }
    return this.doc;
  }
}
