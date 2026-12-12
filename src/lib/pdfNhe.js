// ============================================================================
// NEW - 3.191.0: BỘ GHI PDF NHẸ — vẽ thẳng từng trang (chữ, đường, ô màu, ảnh JPEG), không dàn trang tự động.
//   Dùng cho bản in rất dài (In báo cáo cửa hàng: ~1.400 trang, ~35.000 dòng có hình) mà pdfmake dựng quá chậm / quá
//   nặng bộ nhớ trên điện thoại. Không thêm thư viện: tự đọc phông TrueType (cmap + bề rộng chữ) và ghi cấu trúc PDF 1.5.
//   · Phông nhúng nguyên file (BeVietnamPro ~60 KB / kiểu), mã hoá Identity-H + bảng ToUnicode (chép / tìm chữ được).
//   · Ảnh: JPEG nhúng thẳng (DCTDecode), mỗi ảnh ghi 1 lần, dùng lại ở mọi trang.
//   · Toạ độ: gốc TRÊN-TRÁI, đơn vị pt (1 mm = 2,8346 pt); y của chữ là ĐƯỜNG CHÂN chữ.
//   · Nén nội dung bằng CompressionStream (trình duyệt cũ không có thì ghi không nén — file to hơn, vẫn đúng).
// ============================================================================
const enc = new TextEncoder();
const MM = 72 / 25.4;
export const mm = (v) => v * MM;
const so = (v) => { const s = (Math.round(v * 100) / 100).toString(); return s === '-0' ? '0' : s; };
const hex4 = (n) => n.toString(16).padStart(4, '0');

async function nen(u8) {
  if (typeof CompressionStream === 'undefined') return null;
  try {
    const s = new Blob([u8]).stream().pipeThrough(new CompressionStream('deflate'));
    return new Uint8Array(await new Response(s).arrayBuffer());
  } catch { return null; }
}

// ----- đọc phông TrueType: bảng mã → số hình chữ, bề rộng từng hình chữ, thông số dòng -----
function docPhong(u8) {
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  const n = dv.getUint16(4); const tb = {};
  for (let i = 0; i < n; i++) {
    const o = 12 + i * 16;
    tb[String.fromCharCode(u8[o], u8[o + 1], u8[o + 2], u8[o + 3])] = dv.getUint32(o + 8);
  }
  if (tb.glyf == null || tb.cmap == null || tb.hmtx == null) throw new Error('Phông không đúng định dạng TrueType');
  const upm = dv.getUint16(tb.head + 18);
  const k = 1000 / upm;
  const hop = [dv.getInt16(tb.head + 36), dv.getInt16(tb.head + 38), dv.getInt16(tb.head + 40), dv.getInt16(tb.head + 42)].map((v) => Math.round(v * k));
  const len = Math.round(dv.getInt16(tb.hhea + 4) * k), xuong = Math.round(dv.getInt16(tb.hhea + 6) * k);
  const soHM = dv.getUint16(tb.hhea + 34), soHinh = dv.getUint16(tb.maxp + 4);
  const rong = new Uint16Array(soHinh); let cuoi = 0;
  for (let g = 0; g < soHinh; g++) { if (g < soHM) cuoi = dv.getUint16(tb.hmtx + g * 4); rong[g] = Math.round(cuoi * k); }
  let hoa = Math.round(len * 0.72);
  if (tb['OS/2'] != null && dv.getUint16(tb['OS/2']) >= 2) hoa = Math.round(dv.getInt16(tb['OS/2'] + 88) * k) || hoa;
  // cmap: ưu tiên định dạng 12, không có thì định dạng 4 (đủ cho tiếng Việt)
  const c = tb.cmap, soBang = dv.getUint16(c + 2); let b4 = null, b12 = null;
  for (let i = 0; i < soBang; i++) {
    const pid = dv.getUint16(c + 4 + i * 8), eid = dv.getUint16(c + 6 + i * 8), off = c + dv.getUint32(c + 8 + i * 8), dd = dv.getUint16(off);
    if (dd === 12 && (pid === 0 || (pid === 3 && eid === 10))) b12 = off;
    if (dd === 4 && (pid === 0 || (pid === 3 && eid === 1)) && (b4 == null || pid === 3)) b4 = off;
  }
  const ma = new Map();
  if (b12 != null) {
    const ng = dv.getUint32(b12 + 12);
    for (let i = 0; i < ng; i++) { const o = b12 + 16 + i * 12, s = dv.getUint32(o), e = dv.getUint32(o + 4), g = dv.getUint32(o + 8); for (let ch = s; ch <= e; ch++) ma.set(ch, g + ch - s); }
  } else if (b4 != null) {
    const x2 = dv.getUint16(b4 + 6), eO = b4 + 14, sO = eO + x2 + 2, dO = sO + x2, rO = dO + x2;
    for (let i = 0; i < x2; i += 2) {
      const e = dv.getUint16(eO + i), s = dv.getUint16(sO + i), dl = dv.getInt16(dO + i), ro = dv.getUint16(rO + i);
      for (let ch = s; ch <= e && ch < 0xFFFF; ch++) {
        let g;
        if (ro === 0) g = (ch + dl) & 0xFFFF;
        else { g = dv.getUint16(rO + i + ro + (ch - s) * 2); if (g) g = (g + dl) & 0xFFFF; }
        if (g) ma.set(ch, g);
      }
    }
  } else throw new Error('Phông thiếu bảng mã chữ');
  return { u8, ma, rong, hop, len, xuong, hoa };
}

// ----- đọc kích thước ảnh JPEG -----
export function docJpeg(u8) {
  if (!u8 || u8.length < 12 || u8[0] !== 0xFF || u8[1] !== 0xD8) return null;
  let i = 2;
  while (i + 9 < u8.length) {
    if (u8[i] !== 0xFF) { i++; continue; }
    const m = u8[i + 1];
    if (m === 0xFF) { i++; continue; }
    if (m === 0xD8 || m === 0x01 || (m >= 0xD0 && m <= 0xD7)) { i += 2; continue; }
    if (m === 0xD9 || m === 0xDA) return null;
    const dai = (u8[i + 2] << 8) | u8[i + 3];
    if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC) {
      const kq = { cao: (u8[i + 5] << 8) | u8[i + 6], rong: (u8[i + 7] << 8) | u8[i + 8], kenh: u8[i + 9] };
      return kq.cao > 0 && kq.rong > 0 && (kq.kenh === 1 || kq.kenh === 3) ? kq : null;
    }
    i += 2 + dai;
  }
  return null;
}

const mauTo = (m) => (m == null ? '0 g' : typeof m === 'number' ? `${so(m)} g` : `${so(m[0])} ${so(m[1])} ${so(m[2])} rg`);
const mauNet = (m) => (m == null ? '0 G' : typeof m === 'number' ? `${so(m)} G` : `${so(m[0])} ${so(m[1])} ${so(m[2])} RG`);
// '#1E5F63' → [r, g, b] thang 0..1
export const mauHex = (h) => { const v = parseInt(h.replace('#', ''), 16); return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255]; };

class Trang {
  constructor(pdf) { this.pdf = pdf; this.lenh = []; this.H = pdf.H; }
  // chữ 1 dòng. canh: 'trai' (x = mép trái) · 'giua' (x = tâm) · 'phai' (x = mép phải). Trả bề rộng chữ.
  chu(text, x, y, { f = 'r', co = 8, mau = 0, canh = 'trai' } = {}) {
    const t = text == null ? '' : String(text);
    if (!t) return 0;
    const ph = this.pdf.phong[f];
    const { hex, rong } = ph.maHoa(t);
    const w = (rong * co) / 1000;
    const x0 = canh === 'giua' ? x - w / 2 : canh === 'phai' ? x - w : x;
    this.lenh.push(`BT ${mauTo(mau)} /${ph.ten} ${so(co)} Tf 1 0 0 1 ${so(x0)} ${so(this.H - y)} Tm <${hex}> Tj ET`);
    return w;
  }
  duong(x1, y1, x2, y2, { day = 0.5, mau = 0 } = {}) {
    this.lenh.push(`${mauNet(mau)} ${so(day)} w ${so(x1)} ${so(this.H - y1)} m ${so(x2)} ${so(this.H - y2)} l S`);
  }
  hop(x, y, w, h, mau = 0.9) { this.lenh.push(`${mauTo(mau)} ${so(x)} ${so(this.H - y - h)} ${so(w)} ${so(h)} re f`); }
  vien(x, y, w, h, { day = 0.5, mau = 0 } = {}) { this.lenh.push(`${mauNet(mau)} ${so(day)} w ${so(x)} ${so(this.H - y - h)} ${so(w)} ${so(h)} re S`); }
  // ảnh đặt VỪA khung (giữ tỉ lệ, canh giữa). Trả false nếu chưa có ảnh với khoá này.
  anh(khoa, x, y, w, h) {
    const a = this.pdf.anh.get(khoa);
    if (!a) return false;
    const tl = Math.min(w / a.rong, h / a.cao), aw = a.rong * tl, ah = a.cao * tl;
    this.lenh.push(`q ${so(aw)} 0 0 ${so(ah)} ${so(x + (w - aw) / 2)} ${so(this.H - y - (h - ah) / 2 - ah)} cm /${a.ten} Do Q`);
    return true;
  }
}

export class PdfNhe {
  constructor({ rong = 595.28, cao = 841.89, tieuDe = '', tacGia = 'Nón Sơn — NS FLOW' } = {}) {
    this.W = rong; this.H = cao; this.tieuDe = tieuDe; this.tacGia = tacGia;
    this.khoi = []; this.vt = 0; this.viTri = [0, 0, 0];   // số 1 = Catalog, 2 = Pages (ghi sau cùng)
    this.phong = {}; this.anh = new Map(); this.trang = [];
    this._ghi('%PDF-1.5\n'); this._ghiB(new Uint8Array([0x25, 0xE2, 0xE3, 0xCF, 0xD3, 0x0A]));
    this.soTaiNguyen = this._so();
  }
  _so() { this.viTri.push(0); return this.viTri.length - 1; }
  _ghiB(u8) { this.khoi.push(u8); this.vt += u8.length; }
  _ghi(s) { this._ghiB(enc.encode(s)); }
  _dt(n, tuDien, luong) {
    this.viTri[n] = this.vt;
    if (luong) { this._ghi(`${n} 0 obj\n<< ${tuDien} /Length ${luong.length} >>\nstream\n`); this._ghiB(luong); this._ghi('\nendstream\nendobj\n'); }
    else this._ghi(`${n} 0 obj\n${tuDien}\nendobj\n`);
  }
  async _dtNen(n, tuDien, u8) {
    const z = await nen(u8);
    if (z && z.length < u8.length) this._dt(n, `${tuDien} /Filter /FlateDecode`, z); else this._dt(n, tuDien, u8);
  }

  // khoa: 'r' (thường) · 'b' (đậm)…; u8 = nội dung file .ttf
  themPhong(khoa, tenPs, u8) {
    const p = docPhong(u8);
    const ph = { ...p, ten: 'F' + (Object.keys(this.phong).length + 1), tenPs, so: this._so(), dung: new Map(), nho: new Map() };
    ph.maHoa = (t) => {
      let kq = ph.nho.get(t);
      if (kq) return kq;
      let hex = '', rong = 0;
      for (const ch of t.normalize('NFC')) {
        const cp = ch.codePointAt(0), g = p.ma.get(cp) || p.ma.get(0x3F) || 0;
        if (!ph.dung.has(g)) ph.dung.set(g, p.ma.has(cp) ? cp : 0x3F);
        hex += hex4(g); rong += p.rong[g] || 0;
      }
      kq = { hex, rong };
      if (ph.nho.size < 60000) ph.nho.set(t, kq);
      return kq;
    };
    this.phong[khoa] = ph;
    return ph;
  }
  rongChu(text, f = 'r', co = 8) { return (this.phong[f].maHoa(String(text ?? '')).rong * co) / 1000; }
  // cỡ chữ lớn nhất (không dưới coMin) để chữ vừa bề rộng
  coVua(text, rong, f, co, coMin) { const w = this.rongChu(text, f, co); return w <= rong ? co : Math.max(coMin, Math.floor((co * rong / w) * 10) / 10); }

  themAnh(khoa, u8) {
    if (this.anh.has(khoa)) return true;
    const k = docJpeg(u8);
    if (!k) return false;
    const n = this._so(), ten = 'I' + (this.anh.size + 1);
    this._dt(n, `/Type /XObject /Subtype /Image /Width ${k.rong} /Height ${k.cao} /ColorSpace /${k.kenh === 1 ? 'DeviceGray' : 'DeviceRGB'} /BitsPerComponent 8 /Filter /DCTDecode`, u8);
    this.anh.set(khoa, { so: n, ten, rong: k.rong, cao: k.cao });
    return true;
  }
  coAnh(khoa) { return this.anh.has(khoa); }

  trangMoi() { const t = new Trang(this); this.trang.push(t); return t; }
  get soTrang() { return this.trang.length; }

  async xuat(bao) {
    // 1) nội dung từng trang (nén theo lô để không chặn màn hình)
    const soTrang = [];
    const LO = 40;
    for (let i = 0; i < this.trang.length; i += LO) {
      const lo = this.trang.slice(i, i + LO).map((t) => enc.encode(t.lenh.join('\n')));
      const z = await Promise.all(lo.map((u) => nen(u)));
      lo.forEach((u, j) => {
        const nd = this._so(), tr = this._so();
        if (z[j] && z[j].length < u.length) this._dt(nd, '/Filter /FlateDecode', z[j]); else this._dt(nd, '', u);
        this._dt(tr, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${so(this.W)} ${so(this.H)}] /Contents ${nd} 0 R /Resources ${this.soTaiNguyen} 0 R >>`);
        soTrang.push(tr);
        this.trang[i + j].lenh = null;
      });
      if (bao) bao(Math.min(1, (i + LO) / this.trang.length));
    }
    // 2) phông
    for (const ph of Object.values(this.phong)) {
      const cid = this._so(), mt = this._so(), file = this._so(), uni = this._so();
      const gs = [...ph.dung.keys()].sort((a, b) => a - b);
      const w = gs.map((g) => `${g} [${ph.rong[g] || 0}]`).join(' ');
      this._dt(ph.so, `<< /Type /Font /Subtype /Type0 /BaseFont /${ph.tenPs} /Encoding /Identity-H /DescendantFonts [${cid} 0 R] /ToUnicode ${uni} 0 R >>`);
      this._dt(cid, `<< /Type /Font /Subtype /CIDFontType2 /BaseFont /${ph.tenPs} /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ${mt} 0 R /DW 1000 /W [${w}] /CIDToGIDMap /Identity >>`);
      this._dt(mt, `<< /Type /FontDescriptor /FontName /${ph.tenPs} /Flags 4 /FontBBox [${ph.hop.join(' ')}] /ItalicAngle 0 /Ascent ${ph.len} /Descent ${ph.xuong} /CapHeight ${ph.hoa} /StemV 80 /FontFile2 ${file} 0 R >>`);
      await this._dtNen(file, `/Length1 ${ph.u8.length}`, ph.u8);
      const dong = gs.filter((g) => g > 0).map((g) => { const cp = ph.dung.get(g); return `<${hex4(g)}> <${cp > 0xFFFF ? hex4(0xD800 + ((cp - 0x10000) >> 10)) + hex4(0xDC00 + ((cp - 0x10000) & 0x3FF)) : hex4(cp)}>`; });
      let cmap = '/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /Adobe-Identity-UCS def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n';
      for (let i = 0; i < dong.length; i += 100) { const p = dong.slice(i, i + 100); cmap += `${p.length} beginbfchar\n${p.join('\n')}\nendbfchar\n`; }
      cmap += 'endcmap\nCMapName currentdict /CMap defineresource pop\nend\nend\n';
      await this._dtNen(uni, '', enc.encode(cmap));
    }
    // 3) tài nguyên dùng chung, cây trang, thông tin, bảng tham chiếu
    this._dt(this.soTaiNguyen, `<< /ProcSet [/PDF /Text /ImageB /ImageC] /Font << ${Object.values(this.phong).map((p) => `/${p.ten} ${p.so} 0 R`).join(' ')} >> /XObject << ${[...this.anh.values()].map((a) => `/${a.ten} ${a.so} 0 R`).join(' ')} >> >>`);
    this._dt(2, `<< /Type /Pages /Count ${soTrang.length} /Kids [${soTrang.map((n) => n + ' 0 R').join(' ')}] >>`);
    this._dt(1, '<< /Type /Catalog /Pages 2 0 R >>');
    const tin = this._so();
    const u16 = (s) => { let h = 'FEFF'; for (let i = 0; i < s.length; i++) h += hex4(s.charCodeAt(i)); return `<${h}>`; };
    const d = new Date(), p2 = (v) => String(v).padStart(2, '0');
    this._dt(tin, `<< /Title ${u16(this.tieuDe)} /Author ${u16(this.tacGia)} /Producer (NS FLOW) /CreationDate (D:${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}) >>`);
    const xref = this.vt, N = this.viTri.length;
    let b = `xref\n0 ${N}\n0000000000 65535 f \n`;
    for (let i = 1; i < N; i++) b += String(this.viTri[i]).padStart(10, '0') + ' 00000 n \n';
    b += `trailer\n<< /Size ${N} /Root 1 0 R /Info ${tin} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    this._ghi(b);
    const blob = new Blob(this.khoi, { type: 'application/pdf' });
    this.khoi = [];
    return blob;
  }
}
