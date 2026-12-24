// NS FLOW — biểu đồ PNG cho báo cáo AI giám sát Sale cửa hàng (SQL 381 · Edge ai-giam-sat)
// Chỉ dựng SVG thuần (không thư viện) — Edge ai-giam-sat đổi sang PNG bằng resvg-wasm + phông Be Vietnam Pro; app dùng lại y nguyên để hiện trên màn.
// Không gửi số liệu cho dịch vụ vẽ biểu đồ bên thứ ba. Khổ 1080px, chữ tối thiểu 22px để đọc trên điện thoại.
// Phông không có ký tự ▲ ▼ → ✓ : mũi tên/tam giác vẽ bằng hình, không dùng ký tự.

type J = Record<string, any>;   // eslint-disable-line @typescript-eslint/no-explicit-any

// ---------- bảng màu: nền navy tối, nhấn teal / vàng đồng (design system Nón Sơn) ----------
export const M = {
  nen1: "#0A1520", nen2: "#0F2433", the: "#13283A", vien: "#22405A",
  chu: "#EEF4F6", chu2: "#A9BCC8", chu3: "#71889A",
  teal: "#3FB6A8", tealDam: "#1E5F63", vang: "#CBA45A", xam: "#8C9BAB",
  do: "#EF5350", cam: "#F5A524", lam: "#4C9BE8", xanh: "#34C27A",
};
export const MUC_MAU: Record<string, string> = { KHAN: M.do, CANH_BAO: M.cam, THONG_TIN: M.lam, TICH_CUC: M.xanh };

// ---------- số kiểu Việt Nam ----------
export function so(v: number, le = 0): string {
  if (v == null || !isFinite(Number(v))) return "—";
  const am = v < 0; const [n, t] = Math.abs(v).toFixed(le).split(".");
  return (am ? "−" : "") + n.replace(/\B(?=(\d{3})+(?!\d))/g, ".") + (t && Number(t) !== 0 ? "," + t : "");
}
const trieu = (nghin: number, le = 1) => so((Number(nghin) || 0) / 1000, le);
const pt = (a: number, b: number) => (b ? (a / b - 1) * 100 : 0);
const ptTri = (v: number) => so(Math.abs(v), Math.abs(v) < 10 ? 1 : 0) + "%";
const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const ngayVN = (d: string) => { const [y, m, n] = String(d).slice(0, 10).split("-"); return `${n}/${m}/${y}`; };
const ngayNgan = (d: string) => { const [, m, n] = String(d).slice(0, 10).split("-"); return `${n}/${m}`; };
const THU = ["Chủ nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];
const thuCua = (d: string) => THU[new Date(String(d).slice(0, 10) + "T12:00:00Z").getUTCDay()];

// ước bề rộng chữ (em đo từ Be Vietnam Pro) để xếp chữ không đè nhau
export function rong(s: string, c: number, w = 400): number {
  let e = 0;
  for (const ch of String(s)) {
    if (/[0-9]/.test(ch)) e += 0.64;
    else if (/[,.·:;'!|]/.test(ch)) e += 0.3;
    else if (ch === " ") e += 0.27;
    else if (ch === "%") e += 0.88;
    else if (/[+−=]/.test(ch)) e += 0.62;
    else if (/[\/()\-]/.test(ch)) e += 0.44;
    else if (/[ilj]/.test(ch)) e += 0.28;
    else if (/[ftr]/.test(ch)) e += 0.42;
    else if (/[mwMW]/.test(ch)) e += 0.92;
    else if (ch === "I") e += 0.34;
    else if (ch === ch.toUpperCase() && ch !== ch.toLowerCase()) e += 0.74;
    else e += 0.62;
  }
  return e * c * (w >= 600 ? 1.04 : 1);
}

// ---------- phần tử ----------
function t(x: number, y: number, s: string, o: J = {}): string {
  return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="${o.c || 28}" font-weight="${o.w || 400}" fill="${o.f || M.chu}"${o.a ? ` text-anchor="${o.a}"` : ""}${o.ls ? ` letter-spacing="${o.ls}"` : ""}>${esc(s)}</text>`;
}
const tamGiac = (x: number, y: number, len: boolean, mau: string, k = 9) =>   // x,y = tâm
  `<path d="${len ? `M${x - k},${y + k * 0.75} L${x + k},${y + k * 0.75} L${x},${y - k * 0.85} Z` : `M${x - k},${y - k * 0.75} L${x + k},${y - k * 0.75} L${x},${y + k * 0.85} Z`}" fill="${mau}"/>`;
const muiTen = (x1: number, x2: number, y: number, mau: string) =>
  `<path d="M${x1},${y} L${x2 - 10},${y}" stroke="${mau}" stroke-width="3" stroke-linecap="round"/><path d="M${x2 - 12},${y - 8} L${x2},${y} L${x2 - 12},${y + 8} Z" fill="${mau}"/>`;
// viên thay đổi: tam giác + % + chữ; trả [svg, bề rộng]
function vienDelta(x: number, y: number, v: number, chu: string, c = 24, a: "start" | "end" = "start"): string {
  const mau = v >= 0 ? M.xanh : M.do;
  const s = ptTri(v) + (chu ? " " + chu : "");
  const w = 16 + 22 + rong(s, c, 600) + 18;
  const x0 = a === "end" ? x - w : x;
  return `<rect x="${x0}" y="${y - c - 8}" width="${w}" height="${c + 20}" rx="${(c + 20) / 2}" fill="${mau}" fill-opacity="0.15"/>` +
    tamGiac(x0 + 26, y - c * 0.36, v >= 0, mau, c * 0.34) + t(x0 + 44, y, s, { c, w: 600, f: mau });
}
const the = (x: number, y: number, w: number, h: number, vien = M.vien) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="22" fill="${M.the}" fill-opacity="0.82" stroke="${vien}" stroke-width="2"/>`;

function khung(w: number, h: number, nhan: string, tieuDe: string, phu: string, than: string, chan: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="Be Vietnam Pro">
<defs>
  <linearGradient id="bg" x1="0" y1="0" x2="0.35" y2="1"><stop offset="0" stop-color="${M.nen2}"/><stop offset="1" stop-color="${M.nen1}"/></linearGradient>
  <radialGradient id="bong" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${M.teal}" stop-opacity="0.16"/><stop offset="1" stop-color="${M.teal}" stop-opacity="0"/></radialGradient>
  <radialGradient id="bong2" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${M.vang}" stop-opacity="0.09"/><stop offset="1" stop-color="${M.vang}" stop-opacity="0"/></radialGradient>
  <linearGradient id="vach" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${M.tealDam}"/><stop offset="1" stop-color="${M.teal}"/></linearGradient>
</defs>
<rect width="${w}" height="${h}" fill="url(#bg)"/>
<circle cx="${w - 60}" cy="40" r="300" fill="url(#bong)"/>
<circle cx="-40" cy="${h - 40}" r="260" fill="url(#bong2)"/>
<rect x="56" y="54" width="56" height="6" rx="3" fill="url(#vach)"/>
${t(126, 65, nhan, { c: 23, w: 600, f: M.vang, ls: 3 })}
${t(w - 56, 65, "NÓN SƠN · NS FLOW", { c: 20, w: 600, f: M.chu3, a: "end", ls: 2 })}
${t(56, 130, tieuDe, { c: 46, w: 700 })}
${t(56, 176, phu, { c: 26, f: M.chu2 })}
${than}
<line x1="56" y1="${h - 74}" x2="${w - 56}" y2="${h - 74}" stroke="${M.vien}" stroke-width="2"/>
${t(56, h - 34, chan, { c: 21, f: M.chu3 })}
</svg>`;
}

// ============ 1) TỔNG QUAN ============
export function veTongQuan(d: J, cfg: J): string {
  const T = d.tong || {}, D = d.doi_chung || {}, H = d.hang || {};
  const W = 1080, X = 56, CW = W - 2 * X;
  let s = "";
  const kw = (CW - 24) / 2, kh = 236;
  const kpi = (i: number, nhan: string, so1: string, dv: string, mau: string, duoi: (x: number, y: number) => string) => {
    const x = X + (i % 2) * (kw + 24), y = 216 + Math.floor(i / 2) * (kh + 24);
    let o = the(x, y, kw, kh) + t(x + 30, y + 52, nhan, { c: 25, w: 600, f: M.chu2 });
    o += t(x + 30, y + 140, so1, { c: 76, w: 700, f: mau });
    if (dv) o += t(x + 30 + rong(so1, 76, 700) + 12, y + 140, dv, { c: 27, w: 600, f: M.chu2 });
    return o + duoi(x + 30, y + 200);
  };
  const tyLeHs = T.dt ? Math.round((T.dt_hang_sale / T.dt) * 100) : 0;
  s += kpi(0, "Doanh thu ngày " + ngayNgan(d.ngay), trieu(T.dt), "triệu đ", M.chu, (x, y) => t(x, y, `Hàng sale ${trieu(T.dt_hang_sale)} triệu đ · ${tyLeHs}%`, { c: 24, f: M.chu2 }));
  s += kpi(1, "TB / cửa hàng / ngày", trieu(T.tb_ch, 2), "triệu đ", M.chu, (x, y) => vienDelta(x, y, pt(T.tb_ch, T.tb_ch_7ngay), "so với TB 7 ngày", 23));
  const hq = pt(T.tb_ch_sau_tk, T.tb_ch_truoc_tk);
  s += kpi(2, "Tăng từ khi triển khai", (hq >= 0 ? "+" : "−") + ptTri(hq), "", hq >= 0 ? M.teal : M.do, (x, y) => {
    const a = trieu(T.tb_ch_truoc_tk, 2), b = trieu(T.tb_ch_sau_tk, 2) + " triệu đ/CH/ngày";
    const wa = rong(a, 24); return t(x, y, a, { c: 24, f: M.chu2 }) + muiTen(x + wa + 12, x + wa + 52, y - 8, M.chu2) + t(x + wa + 62, y, b, { c: 24, f: M.chu2 });
  });
  const tl = D.tb_ch ? Math.round((T.tb_ch / D.tb_ch) * 100) : 0;
  s += kpi(3, "So với cửa hàng không sale", tl + "%", "", tl >= 100 ? M.teal : M.vang, (x, y) => t(x, y, `Không sale: ${trieu(D.tb_ch, 2)} triệu đ/CH/ngày`, { c: 24, f: M.chu2 }));

  // sản phẩm bán ra
  let y = 216 + 2 * (kh + 24);
  const sp = [["Mũ bảo hiểm · Sale", T.bh_sale, M.teal], ["Mũ bảo hiểm · Chính", T.bh_chinh, M.xam], ["Nón vải · Sale", T.nv_sale, M.teal], ["Nón vải · Chính", T.nv_chinh, M.xam]] as [string, number, string][];
  const tongSp = sp.reduce((a, r) => a + (r[1] || 0), 0) || 1, maxSp = Math.max(...sp.map((r) => r[1] || 0), 1);
  const sh = 100 + sp.length * 62;
  s += the(X, y, CW, sh) + t(X + 30, y + 56, "Sản phẩm bán ra", { c: 30, w: 700 }) + t(X + CW - 30, y + 56, so(tongSp) + " sản phẩm", { c: 28, w: 700, f: M.teal, a: "end" });
  sp.forEach((r, i) => {
    const yy = y + 112 + i * 62, bx = X + 330, bw = CW - 330 - 200;
    s += t(X + 30, yy + 9, r[0], { c: 25, f: M.chu2 });
    s += `<rect x="${bx}" y="${yy - 13}" width="${bw}" height="24" rx="12" fill="${M.vien}" fill-opacity="0.55"/>`;
    s += `<rect x="${bx}" y="${yy - 13}" width="${Math.max(10, (bw * (r[1] || 0)) / maxSp)}" height="24" rx="12" fill="${r[2]}"/>`;
    s += t(X + CW - 30, yy + 9, `${so(r[1] || 0)} · ${Math.round(((r[1] || 0) / tongSp) * 100)}%`, { c: 25, w: 600, a: "end" });
  });

  // tồn kho hàng sale
  y += sh + 24;
  const th = 262;
  const duBan = H.ban_ngay_7 > 0 ? Math.round(H.ton_ch / H.ban_ngay_7) : null;
  s += the(X, y, CW, th) + t(X + 30, y + 56, "Tồn kho hàng sale", { c: 30, w: 700 });
  s += t(X + CW - 30, y + 56, `Tại cửa hàng ${so(H.ton_ch)} sp${duBan ? " · đủ bán ~" + duBan + " ngày" : ""}`, { c: 23, f: M.chu2, a: "end" });
  const o4 = [["Mã hết hàng", H.ma_het, M.do], ["Sắp hết < 3 ngày", H.ma_sap_het, M.cam], ["Cần bổ sung (sp)", H.can_bo_sung, M.vang], ["Kho sale khả dụng", H.kho_sale_kd, M.teal]] as [string, number, string][];
  const ow = (CW - 60 - 3 * 14) / 4;
  o4.forEach((r, i) => {
    const x = X + 30 + i * (ow + 14), yy = y + 88;
    const sz = rong(so(r[1] || 0), 50, 700) > ow - 24 ? 40 : 50;
    s += `<rect x="${x}" y="${yy}" width="${ow}" height="146" rx="16" fill="${r[2]}" fill-opacity="0.10" stroke="${r[2]}" stroke-opacity="0.45" stroke-width="2"/>`;
    s += t(x + ow / 2, yy + 78, so(r[1] || 0), { c: sz, w: 700, f: r[2], a: "middle" }) + t(x + ow / 2, yy + 120, r[0], { c: 21, f: M.chu2, a: "middle" });
  });

  // tín hiệu
  y += th + 24;
  const dem = d.dem_muc || {};
  s += the(X, y, CW, 156) + t(X + 30, y + 56, "Tín hiệu AI phát hiện", { c: 30, w: 700 }) + t(X + CW - 30, y + 56, "chi tiết ở tin nhắn bên dưới", { c: 22, f: M.chu3, a: "end" });
  const ds = [["KHAN", "Khẩn cấp"], ["CANH_BAO", "Cảnh báo"], ["THONG_TIN", "Thông tin"], ["TICH_CUC", "Tích cực"]];
  const cw4 = (CW - 60) / 4;
  ds.forEach(([k, ten], i) => {
    const x = X + 30 + i * cw4, yy = y + 116, n = so(dem[k] || 0);
    s += `<circle cx="${x + 13}" cy="${yy - 12}" r="12" fill="${MUC_MAU[k]}"/>` + t(x + 36, yy, n, { c: 36, w: 700, f: MUC_MAU[k] }) +
      t(x + 36 + rong(n, 36, 700) + 10, yy, ten, { c: 23, f: M.chu2 });
  });
  const h = y + 156 + 104;
  return khung(W, h, "AI GIÁM SÁT SALE CỬA HÀNG", "Báo cáo sáng · " + thuCua(d.ngay_bao || d.ngay) + " " + ngayVN(d.ngay_bao || d.ngay),
    `Số liệu ngày ${ngayVN(d.ngay)} · ${so(T.so_ch)} cửa hàng đã triển khai`, s,
    `Nguồn: bán hàng Odoo, tồn kho NS FLOW · mục tiêu tồn đủ bán ${cfg?.ngay_phu || 7} ngày`);
}

// ============ 2) XU HƯỚNG 14 NGÀY ============
export function veXuHuong(d: J, chuoi: J[]): string {
  const W = 1080, H = 1120, X0 = 120, X1 = W - 190, Y0 = 360, Y1 = 930;
  const pts = (chuoi || []).map((r: J) => ({ ng: String(r[0]), sale: Number(r[2]) > 0 ? Number(r[1]) / Number(r[2]) : null, dc: Number(r[3]) || null }));
  const vals = pts.flatMap((p) => [p.sale, p.dc]).filter((v) => v != null) as number[];
  const vMax = Math.max(1000, ...vals) * 1.1;
  const buoc = [500, 1000, 2000, 2500, 5000, 10000].find((b) => vMax / b <= 6) || 10000;
  const tran = Math.ceil(vMax / buoc) * buoc;
  const yv = (v: number) => Y1 - ((Y1 - Y0) * v) / tran;
  const xv = (i: number) => X0 + ((X1 - X0) * i) / Math.max(1, pts.length - 1);
  let s = "";
  s += `<rect x="56" y="214" width="40" height="8" rx="4" fill="${M.teal}"/>` + t(108, 226, "Cửa hàng sale", { c: 25, w: 600 });
  s += `<rect x="320" y="214" width="40" height="8" rx="4" fill="${M.xam}"/>` + t(372, 226, "Cửa hàng không sale", { c: 25, w: 600, f: M.chu2 });
  // dòng nhận định
  const cuoi = pts[pts.length - 1] || ({} as J);
  const dauK = pts.find((p) => p.sale != null);
  if (dauK && cuoi.sale != null) {
    const v = pt(cuoi.sale, dauK.sale as number), tl = Math.round(((cuoi.sale as number) / (cuoi.dc || 1)) * 100);
    s += `<rect x="56" y="254" width="${W - 112}" height="64" rx="16" fill="${M.the}" fill-opacity="0.8" stroke="${M.vien}" stroke-width="2"/>`;
    s += t(80, 296, "Cửa hàng sale 14 ngày:", { c: 24, f: M.chu2 });
    const x1 = 80 + rong("Cửa hàng sale 14 ngày:", 24) + 14;
    s += vienDelta(x1, 296, v, "", 24);
    const x2 = x1 + 16 + 22 + rong(ptTri(v), 24, 600) + 18 + 16;
    s += t(x2, 296, `· đạt ${tl}% mức cửa hàng không sale`, { c: 24, f: M.chu2 });
  }
  for (let v = 0; v <= tran; v += buoc) {
    s += `<line x1="${X0}" y1="${yv(v)}" x2="${X1}" y2="${yv(v)}" stroke="${M.vien}" stroke-width="${v === 0 ? 3 : 1.5}"${v === 0 ? "" : ' stroke-dasharray="4 8"'}/>`;
    s += t(X0 - 18, yv(v) + 8, so(v / 1000, buoc % 1000 ? 1 : 0), { c: 23, f: M.chu3, a: "end" });
  }
  pts.forEach((p, i) => { if ((pts.length - 1 - i) % 2 === 0) s += t(xv(i), Y1 + 44, ngayNgan(p.ng), { c: 22, f: M.chu3, a: "middle" }); });
  const duong = (k: "sale" | "dc", mau: string, day: number) => {
    const ds = pts.map((p, i) => [xv(i), p[k] == null ? null : yv(p[k] as number)]).filter((q) => q[1] != null) as number[][];
    if (ds.length < 2) return "";
    let o = "";
    if (k === "sale") o += `<path d="M${ds[0][0]},${Y1} ${ds.map((q) => `L${q[0]},${q[1]}`).join(" ")} L${ds[ds.length - 1][0]},${Y1} Z" fill="${mau}" fill-opacity="0.10"/>`;
    o += `<path d="${ds.map((q, i) => (i ? "L" : "M") + q[0].toFixed(1) + "," + q[1].toFixed(1)).join(" ")}" fill="none" stroke="${mau}" stroke-width="${day}" stroke-linejoin="round" stroke-linecap="round"/>`;
    const q = ds[ds.length - 1];
    return o + `<circle cx="${q[0]}" cy="${q[1]}" r="11" fill="${mau}" stroke="${M.nen1}" stroke-width="4"/>`;
  };
  s += duong("dc", M.xam, 5) + duong("sale", M.teal, 6);
  let ya = cuoi.sale != null ? yv(cuoi.sale) : null, yb = cuoi.dc != null ? yv(cuoi.dc) : null;
  if (ya != null && yb != null && Math.abs(ya - yb) < 64) { const g = (ya + yb) / 2; if (ya <= yb) { ya = g - 32; yb = g + 32; } else { ya = g + 32; yb = g - 32; } }
  if (ya != null) s += t(X1 + 26, ya + 11, trieu(cuoi.sale as number, 2), { c: 32, w: 700, f: M.teal });
  if (yb != null) s += t(X1 + 26, yb + 11, trieu(cuoi.dc as number, 2), { c: 30, w: 600, f: M.xam });
  return khung(W, H, "XU HƯỚNG DOANH THU", "TB / cửa hàng / ngày · 14 ngày", "Đơn vị: triệu đồng · chỉ tính cửa hàng có bán trong ngày", s,
    "Cửa hàng sale được tính từ ngày bắt đầu triển khai của từng cửa hàng");
}

// ============ 3) KHU VỰC ============
export function veKhuVuc(d: J): string {
  const kv = (d.khu_vuc || []) as J[];
  const W = 1080, X = 56, CW = W - 2 * X, RH = 176;
  const vMax = Math.max(1, ...kv.flatMap((k) => [k.tb_ch, k.tb_ch_7ngay, k.tb_ch_truoc_tk].map((v) => Number(v) || 0))) * 1.06;
  let s = "";
  s += `<rect x="${X}" y="212" width="34" height="18" rx="9" fill="${M.teal}"/>` + t(X + 46, 228, "Ngày " + ngayNgan(d.ngay), { c: 23, w: 600 });
  s += `<rect x="${X + 230}" y="206" width="6" height="30" rx="3" fill="${M.vang}"/>` + t(X + 248, 228, "TB 7 ngày", { c: 23, w: 600, f: M.chu2 });
  s += `<rect x="${X + 420}" y="206" width="6" height="30" rx="3" fill="${M.xam}"/>` + t(X + 438, 228, "Trước triển khai", { c: 23, w: 600, f: M.chu2 });
  kv.forEach((k, i) => {
    const y = 262 + i * (RH + 16);
    s += the(X, y, CW, RH);
    s += t(X + 30, y + 52, k.kv, { c: 31, w: 700 });
    const dong2 = `${so(k.so_ch)} cửa hàng · ${trieu(k.dt)} triệu đ`;
    s += t(X + 30, y + 90, dong2, { c: 23, f: M.chu2 });
    const hs = ` · hết ${so(k.het)} · sắp hết ${so(k.sap)} mã`;
    s += t(X + 30 + rong(dong2, 23) + 4, y + 90, hs, { c: 23, w: 600, f: (k.het || 0) + (k.sap || 0) > 0 ? M.cam : M.chu3 });
    const bx = X + 30, bw = CW - 60 - 190, by = y + 122;
    const xv = (v: number) => bx + (bw * Math.max(0, Number(v) || 0)) / vMax;
    s += `<rect x="${bx}" y="${by}" width="${bw}" height="24" rx="12" fill="${M.vien}" fill-opacity="0.5"/>`;
    s += `<rect x="${bx}" y="${by}" width="${Math.max(10, xv(k.tb_ch) - bx)}" height="24" rx="12" fill="${M.teal}"/>`;
    s += `<rect x="${xv(k.tb_ch_truoc_tk) - 3}" y="${by - 10}" width="6" height="44" rx="3" fill="${M.xam}"/>`;
    s += `<rect x="${xv(k.tb_ch_7ngay) - 3}" y="${by - 10}" width="6" height="44" rx="3" fill="${M.vang}"/>`;
    const xr = X + CW - 30;
    s += t(xr, y + 60, trieu(k.tb_ch, 2), { c: 44, w: 700, f: M.teal, a: "end" });
    s += t(xr, y + 92, "triệu đ/CH/ngày", { c: 21, f: M.chu3, a: "end" });
    s += vienDelta(xr, y + 146, pt(k.tb_ch, k.tb_ch_7ngay), "", 22, "end");
  });
  const h = 262 + kv.length * (RH + 16) + 96;
  return khung(W, h, "THEO KHU VỰC", "Doanh thu TB / cửa hàng / ngày", `Ngày ${ngayVN(d.ngay)} · so với TB 7 ngày và trước triển khai`, s,
    "Vạch vàng: TB 7 ngày gần nhất · vạch xám: TB 30 ngày trước triển khai · % so với TB 7 ngày");
}

// ============ 4) MÃ BÁN CHẠY & ĐỘ PHỦ TỒN ============
export function veMaBanChay(d: J): string {
  const ds = ((d.ma_ban_chay || []) as J[]).slice(0, 12);
  const W = 1080, X = 56, CW = W - 2 * X, RH = 122;
  const vMax = Math.max(1, ...ds.map((r) => Number(r.ban_ngay) || 0));
  let s = "";
  s += t(X, 230, "Bán / ngày (TB 7 ngày)", { c: 23, w: 600, f: M.chu2 }) + t(X + 560, 230, "Tồn cửa hàng · kho sale", { c: 23, w: 600, f: M.chu2 }) +
    t(X + CW, 230, "Đủ bán", { c: 23, w: 600, f: M.chu2, a: "end" });
  ds.forEach((r, i) => {
    const y = 252 + i * RH;
    if (i % 2 === 0) s += `<rect x="${X - 16}" y="${y}" width="${CW + 32}" height="${RH - 8}" rx="16" fill="${M.the}" fill-opacity="0.6"/>`;
    s += t(X + 6, y + 46, String(i + 1), { c: 25, w: 700, f: M.chu3 });
    s += t(X + 50, y + 46, r.ma_gop, { c: 31, w: 700 });
    const ng = r.nganh === "BH" ? "Mũ BH" : r.nganh === "NV" ? "Nón vải" : String(r.nganh || "");
    s += t(X + 50 + rong(r.ma_gop, 31, 700) + 14, y + 46, `${ng} · ${so((Number(r.gia_sale) || 0) / 1000)}k`, { c: 21, f: M.chu3 });
    const bx = X + 50, bw = 380, by = y + 70, bl = (bw * (Number(r.ban_ngay) || 0)) / vMax;
    s += `<rect x="${bx}" y="${by}" width="${Math.max(8, bl)}" height="20" rx="10" fill="${M.teal}"/>`;
    s += t(bx + bl + 14, by + 18, so(r.ban_ngay, 1), { c: 24, w: 700, f: M.teal });
    const sz = Object.entries(r.size || {}) as [string, number[]][];
    const thieu = sz.filter(([, v]) => (Number(v[0]) || 0) >= 3 && (Number(v[2]) || 0) <= 0).map(([k]) => k);
    s += t(X + 560, y + 46, `${so(r.ton_ch)} · ${so(r.kho_sale)}`, { c: 24, w: 600 });
    if (thieu.length) s += t(X + 560, y + 88, "Kho hết size " + thieu.join(", "), { c: 21, w: 700, f: M.do });
    else if (r.ch_het) s += t(X + 560, y + 88, so(r.ch_het) + " cửa hàng đang hết", { c: 21, w: 600, f: M.cam });
    const n = r.ngay_con_ban == null ? null : Number(r.ngay_con_ban), mau = n == null ? M.xam : n < 7 ? M.do : n < 14 ? M.cam : M.xanh;
    const nh = n == null ? "—" : so(n, n < 10 ? 1 : 0) + " ngày";
    s += `<rect x="${X + CW - 150}" y="${y + 33}" width="150" height="48" rx="24" fill="${mau}" fill-opacity="0.15" stroke="${mau}" stroke-opacity="0.5" stroke-width="2"/>`;
    s += t(X + CW - 75, y + 66, nh, { c: 25, w: 700, f: mau, a: "middle" });
  });
  const h = 252 + ds.length * RH + 92;
  return khung(W, h, "MÃ BÁN CHẠY", "Top mã sale · sức bán & độ phủ tồn", "Gộp các size · đủ bán = (tồn cửa hàng + kho sale) ÷ bán/ngày", s,
    "Đỏ dưới 7 ngày · cam 7–14 ngày · xanh từ 14 ngày · kho hết size: bán từ 3/ngày, kho sale bằng 0");
}
