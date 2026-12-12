// ============================================================================
// NEW - 3.191.0: IN BÁO CÁO CỬA HÀNG — lấy hình sản phẩm thu nhỏ (JPEG 240 × 240) để nhúng vào file PDF
//   nonson.vn KHÔNG cho trình duyệt đọc dữ liệu hình (không có CORS) và máy chủ khác cũng không tải được (lỗi chứng chỉ),
//   nên lấy qua dịch vụ thu nhỏ hình công cộng: wsrv.nl (trả JPEG ~5 KB) → hỏng thì i0.wp.com (PNG → đổi sang JPEG tại máy).
//   Đã kiểm 12/12/2026: cả hai đường trả đúng hình 240 × 240. Chỉ gửi đi ĐƯỜNG DẪN hình (hình công khai trên web).
//   Hình đã lấy được cất trong máy (IndexedDB "ns_in_hinh") → lần in sau có ngay, không tải lại.
// ============================================================================
import { docJpeg } from '../../lib/pdfNhe.js';

const CO = 240;
const quaWsrv = (u) => 'https://wsrv.nl/?url=' + encodeURIComponent(u) + `&w=${CO}&h=${CO}&fit=contain&cbg=white&output=jpg&q=82`;
const quaWp = (u) => 'https://i0.wp.com/' + u.replace(/^https?:\/\//, '') + `?fit=${CO}%2C${CO}&ssl=1`;

// ---- kho hình trong máy ----
let dbNho = null;
function moKho() {
  if (!dbNho) dbNho = new Promise((ok) => {
    try {
      const r = indexedDB.open('ns_in_hinh', 1);
      r.onupgradeneeded = () => { r.result.createObjectStore('anh'); };
      r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); r.onblocked = () => ok(null);
    } catch { ok(null); }
  });
  return dbNho;
}
async function docKho(ds) {
  const db = await moKho(); const kq = new Map();
  if (!db || !ds.length) return kq;
  await new Promise((ok) => {
    try {
      const tx = db.transaction('anh', 'readonly'), st = tx.objectStore('anh');
      ds.forEach((u) => { const r = st.get(u); r.onsuccess = () => { if (r.result instanceof Uint8Array && docJpeg(r.result)) kq.set(u, r.result); }; });
      tx.oncomplete = ok; tx.onerror = ok; tx.onabort = ok;
    } catch { ok(); }
  });
  return kq;
}
async function ghiKho(u, b) {
  const db = await moKho(); if (!db) return;
  try { db.transaction('anh', 'readwrite').objectStore('anh').put(b, u); } catch { /* đầy bộ nhớ → bỏ qua, lần sau tải lại */ }
}

async function tai(url, ms = 25000) {
  const c = new AbortController(); const h = setTimeout(() => c.abort(), ms);
  try { return await fetch(url, { credentials: 'omit', signal: c.signal }); } finally { clearTimeout(h); }
}
// hình bất kỳ → JPEG nền trắng CO × CO
async function veJpeg(blob) {
  let nguon = null, w = 0, h = 0, dong = null;
  if (typeof createImageBitmap === 'function') { try { nguon = await createImageBitmap(blob); w = nguon.width; h = nguon.height; dong = () => nguon.close && nguon.close(); } catch { nguon = null; } }
  if (!nguon) {
    const u = URL.createObjectURL(blob);
    nguon = await new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = u; });
    dong = () => URL.revokeObjectURL(u);
    if (!nguon) { dong(); return null; }
    w = nguon.naturalWidth; h = nguon.naturalHeight;
  }
  if (!w || !h) { dong(); return null; }
  const cv = document.createElement('canvas'); cv.width = CO; cv.height = CO;
  const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, CO, CO);
  const tl = Math.min(CO / w, CO / h); g.imageSmoothingQuality = 'high';
  g.drawImage(nguon, (CO - w * tl) / 2, (CO - h * tl) / 2, w * tl, h * tl); dong();
  const b = await new Promise((ok) => cv.toBlob(ok, 'image/jpeg', 0.85));
  return b ? new Uint8Array(await b.arrayBuffer()) : null;
}
async function taiMot(u) {
  try {
    const r = await tai(quaWsrv(u));
    if (r.ok) { const b = new Uint8Array(await r.arrayBuffer()); if (docJpeg(b)) return b; }
  } catch { /* thử đường 2 */ }
  try {
    const r = await tai(quaWp(u));
    if (r.ok) { const b = await veJpeg(await r.blob()); if (b && docJpeg(b)) return b; }
  } catch { /* không lấy được */ }
  return null;
}

const nhoPhien = new Map();   // hình đã lấy được trong phiên (hình lỗi KHÔNG nhớ — lần in sau thử lại)
// ds: danh sách đường dẫn hình (đủ https://…). bao(xong, tong, moi). Trả Map đường dẫn → Uint8Array JPEG.
export async function taiHinh(ds, bao) {
  const can = [...new Set(ds.filter(Boolean))];
  const kq = new Map();
  const chuaCo = can.filter((u) => { const b = nhoPhien.get(u); if (b) { kq.set(u, b); return false; } return true; });
  const kho = await docKho(chuaCo);
  kho.forEach((b, u) => { kq.set(u, b); nhoPhien.set(u, b); });
  const phaiTai = chuaCo.filter((u) => !kho.has(u));
  let xong = can.length - phaiTai.length, vt = 0;
  if (bao) bao(xong, can.length, phaiTai.length);
  const tho = async () => {
    while (vt < phaiTai.length) {
      const u = phaiTai[vt++];
      const b = await taiMot(u);
      if (b) { kq.set(u, b); nhoPhien.set(u, b); ghiKho(u, b); }
      xong++; if (bao) bao(xong, can.length, phaiTai.length);
    }
  };
  await Promise.all(Array.from({ length: Math.min(8, phaiTai.length) }, tho));
  return kq;
}
