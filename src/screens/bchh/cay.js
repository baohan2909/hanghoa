// ============================================================================
// NEW - 3.180.0: BÁO CÁO HÀNG HÓA — cây hàng hóa (dùng chung màn hình + PDF + Excel)
//   Máy chủ (SQL 322) trả `cay` = [[mẫu + màu, mức giá, SL kỳ này, SL kỳ so sánh]] đủ mọi mã + `sm` = {mẫu + màu: [ngành, nhóm hàng, hình]}.
//   Ở đây gộp lên 4 cấp xem: nhóm hàng (n3) · mức giá (gia) · mẫu — không màu (mau) · mẫu + màu (mm).
//   Mã MC037A-XR2 → mẫu = MC037A (phần trước gạch ngang đầu), màu = XR2.
// ============================================================================
import { hinhUrl } from './hinh.js';

export function docSp(d) {
  const spm = d.spm || {};
  return (d.sp || []).map((r) => {
    const m = spm[r[0]] || [];
    return { k: r[0], sl: +r[1] || 0, sl0: +r[3] || 0, n: +r[4] || 0, so_dv: +r[5] || 0, cuoi: r[6], g: r[7], spc: r[8], spz: r[9],
      tra: +r[10] || 0, ng: r[11], h: m[0], n3: m[2], ten: m[3] };
  });
}
export function docDv(d) {
  return (d.dv || []).map((r) => ({ k: r[0], ten: r[1], sl: +r[2] || 0, sl0: +r[5] || 0,
    so_ma: +r[7] || 0, ngay_ban: +r[8] || 0, top: r[9], top_s: +r[10] || 0, so_con: +r[11] || 0 }));
}

// dòng gốc: 1 dòng = 1 mẫu + màu × 1 mức giá
export function docCay(d) {
  const sm = d.sm || {};
  return (d.cay || []).map((r) => {
    const m = sm[r[0]] || [];
    const mm = r[0];
    return { mm, mau: String(mm).split('-')[0], g: +r[1] || 0, sl: +r[2] || 0, sl0: +r[3] || 0, dt: +r[4] || 0, ng: m[0] || 'NV', n3: m[1] || 'Khác', h: hinhUrl(m[2]) };   // NEW - 3.194.0: dt = doanh số kỳ (SQL 333)
  });
}

export const CAP_XEM = [['n3', 'Nhóm hàng'], ['gia', 'Mức giá'], ['mau', 'Mẫu'], ['mm', 'Mẫu + màu']];
export const CAP_XEM_TEN = Object.fromEntries(CAP_XEM);
const khoaCua = { n3: (r) => r.n3, gia: (r) => r.ng + '|' + r.g, mau: (r) => r.mau, mm: (r) => r.mm };

// gộp các dòng gốc theo 1 cấp → [{k, ten, sl, sl0, ng, n3, g (mức giá bán nhiều nhất), soMau, soMm, h, top (màu chạy nhất)}]
export function gop(rows, cap) {
  const f = khoaCua[cap] || khoaCua.mm;
  const m = new Map();
  for (const r of rows) {
    const k = f(r);
    let o = m.get(k);
    if (!o) { o = { k, sl: 0, sl0: 0, dt: 0, gs: 0, _ng: {}, _n3: {}, _g: {}, _mau: new Set(), _mm: {}, _h: {} }; m.set(k, o); }
    o.sl += r.sl; o.sl0 += r.sl0; o.dt += r.dt || 0; o.gs += r.g * r.sl;
    o._ng[r.ng] = (o._ng[r.ng] || 0) + r.sl; o._n3[r.n3] = (o._n3[r.n3] || 0) + r.sl; o._g[r.g] = (o._g[r.g] || 0) + r.sl;
    if (r.sl > 0) o._mau.add(r.mau);
    o._mm[r.mm] = (o._mm[r.mm] || 0) + r.sl;
    if (r.h && !o._h[r.mm]) o._h[r.mm] = r.h;
  }
  const dau = (obj) => { let b = null, v = -Infinity; for (const [k, s] of Object.entries(obj)) if (s > v) { v = s; b = k; } return b; };
  return [...m.values()].map((o) => {
    const mms = Object.entries(o._mm).sort((a, b) => b[1] - a[1]);
    const top = mms[0]?.[0];
    const g = +dau(o._g) || 0;
    const gs = Object.keys(o._g).map(Number).filter((x) => o._g[x] > 0);
    // NEW - 3.194.0: giá bán TB = doanh số ÷ số lượng (máy chủ cũ chưa có doanh số → TB theo mức giá); coGia = [[mức giá, số cái]] tăng dần
    const giaTb = o.sl > 0 ? (o.dt > 0 ? o.dt / o.sl : o.gs / o.sl) : 0;
    const coGia = Object.entries(o._g).map(([gg, s]) => [+gg, s]).filter((x) => x[1] > 0).sort((a, b) => a[0] - b[0]);
    return { k: o.k, sl: o.sl, sl0: o.sl0, dt: o.dt, giaTb, coGia, ng: dau(o._ng) || 'NV', n3: dau(o._n3), g, gMin: gs.length ? Math.min(...gs) : g, gMax: gs.length ? Math.max(...gs) : g,
      soGia: gs.length, soMau: o._mau.size, soMm: mms.filter((x) => x[1] > 0).length, top, topSl: mms[0]?.[1] || 0,
      h: o._h[top] || Object.values(o._h)[0] || null, ngs: o._ng };
  });
}

// mức giá của 1 ngành: [{g, sl, sl0, soMau, soMm}] tăng dần theo giá
export function giaNganh(rows, ng) {
  return gop(rows.filter((r) => r.ng === ng), 'gia').map((x) => ({ ...x, g: +String(x.k).split('|')[1] || 0 })).sort((a, b) => a.g - b.g);
}
