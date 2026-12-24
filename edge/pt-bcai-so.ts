// NS FLOW — Edge Function pt-bcai · phần SỐ: gói số liệu rút gọn cho AI, máy kiểm số, máy soát văn, sửa theo đường dẫn (SQL 406)
// Thuần hàm, không gọi mạng: chạy thử được bằng node.
type J = Record<string, any>;   // eslint-disable-line @typescript-eslint/no-explicit-any
// công cụ của AI và lời dặn
export const cc = (name: string, description: string, p: J, req: string[] = []) => ({ name, description, input_schema: { type: "object", properties: p, ...(req.length ? { required: req } : {}) } });
export const ghepLoi = (o: J, k: string): string => String(o?.[k] || "").replace(/\{\{(\w+)\}\}/g, (_m, x) => String(o?.[x] || ""));
// AI hay nộp mảng dưới dạng chuỗi: đọc dễ tính, vá dấu nháy chưa thoát và xuống dòng trong chuỗi
function vaJson(s: string): string {
  let r = "", trong = false; for (let i = 0; i < s.length; i++) { const c = s[i]; if (!trong) { if (c === '"') trong = true; r += c; continue; } if (c === "\\") { r += c + (s[++i] ?? ""); continue; } if (c === "\n") { r += "\\n"; continue; } if (c === '"') { if (/^\s*(?:[}\]:]|$|,\s*(?:"|[{[]|-?\d|true|false|null))/.test(s.slice(i + 1, i + 40))) { trong = false; r += c; } else r += '\\"'; continue; } r += c; }
  return r.replace(/,\s*([}\]])/g, "$1");
}
export const doc = (v: unknown): any => { if (typeof v !== "string") return v; const s = v.trim(); if (!/^[[{]/.test(s)) return v; try { return JSON.parse(s); } catch { try { return JSON.parse(vaJson(s)); } catch { return v; } } };   // eslint-disable-line @typescript-eslint/no-explicit-any
export const mang = (v: unknown): any[] => { const x = doc(v); return Array.isArray(x) ? x.map(doc) : x && typeof x === "object" && Object.keys(x).length ? [x] : []; };   // eslint-disable-line @typescript-eslint/no-explicit-any
// ===========================================================================
// 2. ĐỌC SỐ, NGÀY
// ===========================================================================
export const n0 = (v: unknown) => { const x = Number(v); return Number.isFinite(x) ? x : 0; };
export const tr = (v: unknown, l = 2) => (v == null ? "-" : String(+(n0(v) / 1e6).toFixed(l)));
export const ddmm = (d: string) => (d ? d.slice(8, 10) + "/" + d.slice(5, 7) : "");
export const gon = (t: string) => String(t || "").replace(/^HCM\s+/, "").replace(/^DB\s+Hồ Chí Minh\s+\d+\s*-\s*/, "");

// số thô để AI tự soi: 35 ngày và từng cửa hàng (nhận định, tổng hợp đã nằm trong bảng sự thật)
// ===========================================================================
// 5. MÁY KIỂM SỐ
// ===========================================================================
// Mỗi con số trong dữ liệu mang theo NGỮ CẢNH: đơn vị, chỉ số nào, của cửa hàng nào, ngày nào, theo giờ hay không.
// Số trong bài chỉ được khớp với số cùng đơn vị và đúng ngữ cảnh của câu chứa nó — khớp "đâu đó trong gói" không tính.
type Muc = { v: number; o: "dong" | "pt" | "so"; k: string; ch?: string[]; d?: string; h?: number; nh?: string; w?: string; cx?: string; n: string };
const TIEN = /^(dt|gtd|gia|bh|nv_|chinh|sale|lech|v$|mat|gt$|ky_vong|truoc|sau|rong|diem_|doi_|quay_mat|don_gia|mong|them$|tb$)/;
function loaiKhoa(k: string, v: number): ["dong" | "pt" | "so", number] {
  if (/_tr(_|$)/.test(k)) return ["dong", 1e6];
  if (/_ng$/.test(k)) return ["dong", 1e3];
  if (/_pt$|_pt_|ty_le|^tt|top10|^pt$/.test(k)) return ["pt", 1];
  if (Math.abs(v) >= 5000 && TIEN.test(k)) return ["dong", 1];
  return ["so", 1];
}
// chỉ số thuộc khái niệm nào ⇒ câu văn phải nhắc tới khái niệm đó
const KN: [RegExp, RegExp][] = [
  [/onl|tiktok/, /tiktok/iu],
  [/doi(?!_pt)|dd$/, /đội/iu], [/diem/, /tổng|cộng|gộp|tính cả|kể cả|gồm|cả hai|cùng đội|và đội|toàn khu vực|cả khu vực|điểm bán/iu], [/gio|^nv|nguoi|_ng_|ca_tb|^c\d\d$|^g$|^ng/, /giờ|ca |người|nhân sự|hiệu suất|trực/iu], [/don/, /đơn|hóa đơn|lượt mua/iu], [/gtd|gia/, /giá|đơn|chi /iu],
  [/sale|_s$/, /sale|giảm giá|khuyến mãi/iu], [/chinh|_c$/, /hàng chính|chính/iu], [/^bh/, /mũ/iu], [/^nv_/, /nón/iu], [/sl|so_ma|ton|^du$/, /sản phẩm|chiếc|mã|hàng|cái|mũ|nón/iu], [/phien|mua|chot|khach/, /khách|lượt|chốt|mua/iu], [/het/, /hết|thiếu|lỡ/iu],
];
const hopKhaiNiem = (k: string, cau: string) => KN.every(([a, b]) => !a.test(k) || b.test(cau));
// danh từ đứng sau số đếm ⇒ khóa nào mới được khớp
const DT: [RegExp, RegExp][] = [
  [/^giờ/iu, /gio|^ng|cho|chua|can|lech|trung_vi|ca_tb|^g$|^tb$|nguoi/], [/^(đơn|hóa đơn)/iu, /don|^c$|so_don/], [/^(cửa hàng|điểm|nơi|quầy)/iu, /so_ch|^ch_|^so$|_ch$|so_mau|so_nhom/], [/^(người|lượt|nhân sự|nhân viên|khách)/iu, /nv|nguoi|^so$|luot|phien|mua|^c\d\d$|^so_/],
  [/^(sản phẩm|chiếc|cái|mã|mẫu|mũ|nón)/iu, /sl|so_ma|ton|^du$|^so$|het|so_cap|so_dong|^n\d\d$/], [/^(ngày)/iu, /ngay|con_bao|chuoi/], [/^(tuần|tháng|năm|km)/iu, /km|tuan|^n$/],
];
const tuDau = (x: string) => (x.toLowerCase().match(/^(cửa hàng|sản phẩm|nhân sự|giờ công|[\p{L}]+)/u) || [""])[0].replace("giờ công", "giờ");
const hopDanhTu = (m: Muc, sau: string) => { if (m.w !== undefined) { const a = tuDau(sau); return !a || !m.w || a === m.w || (/^(sản phẩm|chiếc|mã|cái)$/.test(a) && /^(sản phẩm|chiếc|mã|cái)$/.test(m.w)) || (/^(người|lượt|nhân)/.test(a) && /^(người|lượt|nhân)/.test(m.w)); } for (const [a, b] of DT) if (a.test(sau)) return b.test(m.k); return true; };
// phần trăm rất dễ trùng ngẫu nhiên: phải đúng chỉ số được nhắc gần nhất trước (hoặc ngay sau) con số
const CS_PT: [RegExp, RegExp][] = [[/doanh thu (của |cho )?mỗi giờ( công)?|mỗi giờ công|hiệu suất/giu, /dt_gio|chu|don_gio/], [/giờ công|số giờ|lượng giờ/giu, /^gio|^ng|^lech_pt$|chu|cho|chua/], [/giá trị (mỗi )?(hóa )?đơn|đơn bình quân/giu, /gtd|chu/], [/(số |lượng )?(hóa )?đơn/giu, /don|ty_trong|_pt|chu/], [/đội sale|của đội|người của đội/giu, /doi|dd|chu|_pt|^v$/], [/tổng cửa hàng và đội sale|cửa hàng và đội sale|tính cả đội( sale)?|điểm bán/giu, /diem|lech_pt|chu|dt$/], [/nhân sự|số người|người làm|lượt người/giu, /^nv|gio_pt|chu|_pt|so/], [/tỷ lệ (chốt|mua)|khách/giu, /chot|ty_le|chu|_pt/], [/quầy|doanh thu|cửa hàng (bán|đạt|thu)/giu, /^dt|lech|bh|nv_|sale|chinh|chu|tt|_pt|v$|top/]];
const hopPt = (k: string, truoc: string, sau: string) => { let xa = -1, re: RegExp | null = null; for (const [a, b] of CS_PT) { a.lastIndex = 0; for (const m of truoc.matchAll(a)) { const e = m.index! + m[0].length; if (e > xa) { xa = e; re = b; } } } for (const [a, b] of CS_PT.slice(0, 4)) if (new RegExp("^(số |tổng )?(?:" + a.source + ")", "iu").test(sau)) re = b; return !re || re.test(k); };
// nhãn riêng của bản ghi (tên mã hàng, nhóm hàng, khoảng giá): câu văn phải nhắc tới nó
const boDau = (x: string) => x.toLowerCase().normalize("NFC");
const chung = (nguon: string, cau: string) => { const tu = (x: string) => new Set(boDau(x).match(/[\p{L}]{3,}/gu) || []), a = tu(nguon), c = tu(cau); let n = 0; c.forEach((x) => { if (a.has(x)) n++; }); return n >= 3 && n / Math.max(1, Math.min(a.size, c.size)) >= 0.3; };
const hopNhan = (nh: string | undefined, cau: string) => { if (!nh) return true; const c = boDau(cau); return nh.split("¦").some((x) => { const t = boDau(x).match(/[\p{L}\d]{2,}/gu) || []; return t.length > 0 && t.filter((y) => c.includes(y)).length / t.length >= (t.length <= 2 ? 0.99 : 0.6); }); };

export type SoChu = { goc: string; v: number; sai: number; dv: "dong" | "pt" | "so"; vi: number; uoc: boolean; sau: string };
const BO_CHU = /\d{1,2}(?:\s*(?:,|và|đến|tới)\s*\d{1,2})*\s*(?:,|và|đến|tới)\s*\d{1,2}\/\d{1,2}(?:\/\d{4})?|\b(?:NS|MC|XH|BTG|ATG|BMP|CKT|SKT|DMP|EMP|AKT|AKE|SMP)[A-Z0-9]*[-A-ZĐa-z0-9.]*|\d{1,2}\s*[–-]\s*\d{1,2}\/\d{1,2}(?:\/\d{4})?|\d{1,2}\/\d{1,2}(?:\/\d{4})?|tháng\s+\d{1,2}(?:\/\d{4})?|năm\s+\d{4}|\b20\d\d\b|(?:lúc|khung|từ|đến|trước|sau|tới|vào|quá)?\s*\d{1,2}\s*(?:giờ\s*)?(?:[–-]|đến)\s*\d{1,2}\s*giờ(?!\s*(?:công|mỗi|một|có))|(?:lúc|trước|sau|đến|từ|tới|khoảng)\s+\d{1,2}\s*giờ(?!\s*(?:công|mỗi|một|có|trở))|(?:khung|sang)(?:\s+khung)?\s+\d{1,2}\s*[–-]\s*\d{1,2}(?![\d,.]*\s*(?:%|triệu|nghìn|đơn|giờ công))|mùng\s+\d+|quận\s+\d+|đường số\s+\d+|ca\s+\d\b/giu;
export function docSo(s: string, ten: string[] = []): SoChu[] {
  let x = s; for (const t of ten) x = x.split(t).join(" ".repeat(t.length));
  x = x.replace(/\*\*/g, "  ").replace(BO_CHU, (m) => " ".repeat(m.length)).replace(/[−–](?=\d)/g, "-");
  const r: SoChu[] = [], re = /(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d+))?(\s*(?:tỷ|triệu|nghìn|ngàn|k(?![\p{L}\d])|đ(?!\p{L})|đồng|%|phần trăm|điểm phần trăm))?/giu;
  for (const m of x.matchAll(re)) {
    const le = m[2] || "", d = (m[3] || "").trim().toLowerCase(), v0 = Number(m[1].replace(/\./g, "") + (le ? "." + le : "")), h = d === "tỷ" ? 1e9 : d === "triệu" ? 1e6 : d === "nghìn" || d === "ngàn" || d === "k" ? 1e3 : 1;
    const truoc = x.slice(Math.max(0, m.index! - 16), m.index!), uoc = /(khoảng|gần|hơn|trên|dưới|chừng|xấp xỉ|ngót|không quá|tối đa|quá)\s*$/iu.test(truoc);
    r.push({ goc: s.slice(m.index!, m.index! + m[0].length).trim(), v: v0 * h, sai: 0.501 * Math.pow(10, -le.length) * h, dv: h > 1 || /^đ/.test(d) && !/^điểm/.test(d) ? "dong" : d ? "pt" : "so", vi: m.index!, uoc, sau: x.slice(m.index! + m[0].length, m.index! + m[0].length + 26).trim() });
  }
  // "từ 118 xuống 86 triệu", "2,5 so với 6,7 triệu", "4,3 và 5,1 triệu": số đứng trước nhận đơn vị của số ngay sau
  for (let i = r.length - 2; i >= 0; i--) {
    const a = r[i], b = r[i + 1], giua = x.slice(a.vi + a.goc.length, b.vi);
    if (a.dv === "so" && b.dv !== "so" && giua.length <= 16 && /^\s*(xuống|lên|còn|thành|sang|và|so với|tới|đến|hay|hoặc|,|-|–|\+|trên|\/)\s*(còn|mức|gần|hơn)?\s*$/iu.test(giua)) { const h = b.dv === "dong" ? (/tỷ/i.test(b.goc) ? 1e9 : /triệu/i.test(b.goc) ? 1e6 : 1e3) : 1; a.v *= h; a.sai *= h; a.dv = b.dv; }
  }
  return r;
}
export function tinhBieuThuc(e: string): { v: number; so: number[] } | null {   // + - * / ( ) và số; không dùng eval
  const t = e.replace(/\s+/g, "").replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-").replace(/%/g, ""); if (!/^[\d.+\-*/()]+$/.test(t) || t.length > 400) return null;
  let i = 0; const so: number[] = [];
  const nt = (): number => { if (t[i] === "-") { i++; return -nt(); } if (t[i] === "(") { i++; const v = cg(); if (t[i] !== ")") throw 0; i++; return v; } const m = /^\d+(?:\.\d+)?/.exec(t.slice(i)); if (!m) throw 0; i += m[0].length; so.push(+m[0]); return +m[0]; };
  const nh = (): number => { let v = nt(); while (t[i] === "*" || t[i] === "/") { const p = t[i++], w = nt(); v = p === "*" ? v * w : v / w; } return v; };
  const cg = (): number => { let v = nh(); while (t[i] === "+" || t[i] === "-") { const p = t[i++], w = nh(); v = p === "+" ? v + w : v - w; } return v; };
  try { const v = cg(); return i === t.length && Number.isFinite(v) ? { v, so } : null; } catch { return null; }
}

export type Kho = { ds: Muc[]; suy: Muc[]; ten: string[]; ma: Map<string, string> };
export function lapKho(goi: J): Kho {
  const dh = goi.dh || {}, hg = goi.hg || {}, ns = goi.ns || {}, ds: Muc[] = [], suy: Muc[] = [];
  const ma = new Map<string, string>((dh.ch || []).map((c: J) => [c.ma, gon(c.ten)])), tenG = new Set(ma.values());
  const ten = [...new Set((dh.ch || []).flatMap((c: J) => [String(c.ten), gon(c.ten)]))].sort((a, b) => (b as string).length - (a as string).length) as string[];
  const timTen = (x: unknown): string | null => { if (typeof x !== "string") return null; if (ma.has(x)) return ma.get(x)!; const g = gon(x); return tenG.has(g) ? g : null; };
  type Nc = { ch?: string[]; d?: string; h?: number; nh?: string; n: string };
  const chuoi = (s: string, nc: Nc) => { const co = ten.filter((t) => t.length > 4 && s.includes(t)).map(gon); for (const x of docSo(s, ten)) ds.push({ v: x.v, o: x.dv, k: "chu", ...(x.dv === "so" ? { w: tuDau(x.sau) } : {}), ...nc, nh: undefined, cx: s.slice(0, 400), ...(co.length ? { ch: [...new Set([...(nc.ch || []), ...co])] } : {}) }); };
  const mot = (v: number, k: string, nc: Nc): Muc => { const [o, h] = loaiKhoa(k, v); const m: Muc = { v: v * h, o, k, ...nc }; ds.push(m); return m; };
  // cặp cùng chỉ số trong một bản ghi (nay / mốc): chênh lệch, phần trăm, tỷ lệ
  const cap = (a: Muc, b: Muc) => { if (a.o !== b.o || a.v === b.v) return; const nc = { k: a.k, ch: a.ch, d: a.d, h: a.h, nh: a.nh, n: a.n }; if (a.o !== "pt") { suy.push({ v: a.v - b.v, o: a.o, ...nc }); if (b.v) { suy.push({ v: (a.v / b.v - 1) * 100, o: "pt", ...nc }); if (a.v / b.v >= 1.3 || a.v / b.v <= 0.8) { suy.push({ v: a.v / b.v, o: "so", ...nc, k: "lan" }); if (a.v) suy.push({ v: b.v / a.v, o: "so", ...nc, k: "lan" }); } } } else suy.push({ v: a.v - b.v, o: "pt", ...nc }); };
  const goc = (k: string) => k.replace(/_(moc|tb7|t11|truoc|xua|tu_sale)(?=_|$)/, "").replace(/^(ky_)?(moc|nay)_/, "");
  const banGhi = (g: J, nc: Nc) => { const m = Object.entries(g).filter(([, v]) => typeof v === "number").map(([k, v]) => mot(v as number, k, nc)); for (const a of m) for (const b of m) if (a !== b && a.k !== b.k && goc(b.k) === a.k) cap(a, b); return m; };
  const di = (o: unknown, k: string, nc: Nc, cot?: string[]) => {
    if (o == null || typeof o === "boolean") return;
    if (typeof o === "number") { mot(o, k, nc); return; }
    if (typeof o === "string") { if (!/^(NS|CTV|CH\d|DB\d|MC|http|\d{4}-)/.test(o) && /\d/.test(o)) chuoi(o, nc); return; }
    if (Array.isArray(o)) {
      if (o.length && Array.isArray(o[0])) { for (const h of o) hang(h, k, nc, cot); return; }
      o.forEach((x) => di(x, k, nc)); return;
    }
    const g = o as J, t = timTen(g.ma) || timTen(g.ma_ch) || timTen(g.ten) || (typeof g.den === "string" ? timTen(g.den) : null), nc2: Nc = { ...nc, ...(t ? { ch: [t, ...(timTen(g.tu) ? [timTen(g.tu)!] : [])] } : {}), ...(typeof g.ngay === "string" && /^\d{4}-/.test(g.ngay) ? { d: ddmm(g.ngay) } : {}), ...(typeof g.h === "number" ? { h: g.h } : {}), ...(!t && (g.mm || g.mau || (typeof g.ten === "string" && !/^(TB|Kỳ|Hôm)/.test(g.ten))) ? { nh: [g.mm, g.mau && g.ten ? `${g.ten} ${g.mau}` : g.ten || g.mau].filter(Boolean).join("¦") } : {}) };
    banGhi(g, nc2);
    const c = Array.isArray(g.cot) ? g.cot.map(String) : undefined;
    for (const [q, x] of Object.entries(g)) { if (typeof x === "number" || q === "cot" || /^cot_|_cot$|^hinh$|^anh/.test(q)) continue; di(x, q, nc2, Array.isArray(g["cot_" + q]) ? g["cot_" + q] : Array.isArray(g[q + "_cot"]) ? g[q + "_cot"] : c); }
  };
  const hang = (h: unknown[], k: string, nc: Nc, cot?: string[]) => {
    const t = h.map(timTen).filter(Boolean) as string[], d = h.find((x) => typeof x === "string" && /^\d\d\/\d\d$/.test(x)) as string | undefined, gio = cot?.[0] === "gio", nhan = !t.length && !d && !gio && typeof h[0] === "string" ? String(h[0]).replace(/^\d\. /, "") : "";
    const nc2: Nc = { ...nc, ...(t.length ? { ch: [...(nc.ch || []), ...t] } : {}), ...(d && /ngay/.test(String(cot?.[h.indexOf(d)])) && !/sale_tu/.test(String(cot?.[h.indexOf(d)])) ? { d } : {}), ...(gio ? { h: Number(h[0]) } : {}), ...(nhan ? { nh: nhan } : {}) };
    const m = h.map((x, i) => (typeof x === "number" && !(gio && i === 0) ? mot(x, String(cot?.[i] || k), nc2) : null));
    for (const a of m) for (const b of m) if (a && b && a !== b && a.k !== b.k && goc(b.k) === goc(a.k) && b.k !== goc(b.k)) cap(a, b);
  };
  // gói điều hành
  const tb = banGhi(dh.tb || {}, { n: "goi" }); banGhi(dh.tong || {}, { n: "goi" }); for (const k of ["bh", "nv_", "chinh", "sale", "khach", "o"]) di(dh.tong?.[k], k, { n: "goi" });
  for (const m of Object.values(dh.moc || {}) as J[]) { const x = banGhi(m, { n: "goi" }); for (const a of tb) { const b = x.find((y) => y.k === a.k); if (b) cap(a, b); } }
  for (const k of ["vi_sao", "gio_cung_dt", "nhom", "boi_canh", "tin_hieu", "so_lieu", "ket_luan", "ngay", "gio", "cung_gio"]) di(dh[k], k, { n: "goi" });
  for (const c of dh.ch || []) { const nc = { ch: [gon(c.ten)], n: "goi" }; banGhi(c, nc); di(c.tru, "diem", nc); (c.ly_do || []).forEach((l: J) => di(l.chu, "chu", nc)); (c.sp14 || []).forEach((v: number) => mot(v, "dt", nc)); }
  di(hg, "hg", { n: "goi" }); { const { ch: _c, nv: _n, diem: _d, ...x } = ns; di(x, "ns", { n: "goi" }); }
  if (ns.tb) for (const m of Object.values(ns.moc || {}) as J[]) for (const k of Object.keys(ns.tb)) if (typeof ns.tb[k] === "number" && typeof m?.[k] === "number") { const [o, h] = loaiKhoa(k, ns.tb[k]); cap({ v: ns.tb[k] * h, o, k, n: "goi" }, { v: m[k] * h, o, k, n: "goi" }); }
  if (goi.onl) { const o = goi.onl; di(o, "onl", { n: "goi" }); for (const m of Object.values(o.moc || {}) as J[]) for (const k of ["dt_onl", "don_onl"]) if (typeof o.tb?.[k] === "number" && typeof m?.[k] === "number") { const [h, x] = loaiKhoa(k, o.tb[k]); cap({ v: o.tb[k] * x, o: h, k, n: "goi" }, { v: m[k] * x, o: h, k, n: "goi" }); } }
  // tra cứu
  for (const t of goi.tra_cuu || []) {
    const x = t.tham_so?.ch, mc = typeof x === "string" ? timTen(x) || ten.find((n) => n.toLowerCase().includes(x.toLowerCase())) || null : null, nc: Nc = { n: t.id, ...(mc ? { ch: [gon(mc)] } : {}), };
    di(t.kq, "kq", nc);
    if (t.kq?.ky_nay && t.kq?.ky_moc) for (const [k, v] of Object.entries(t.kq.ky_nay)) { const w = t.kq.ky_moc[k]; if (typeof v === "number" && typeof w === "number") { const [o, h] = loaiKhoa(k, v); cap({ v: v * h, o, k, ...nc }, { v: w * h, o, k, ...nc }); } }
  }
  return { ds, suy, ten, ma };
}
export const DUONG_CHU = (b: J): [string, string][] => {
  const r: [string, string][] = [["tieu_de", b.tieu_de], ["mot_cau", b.mot_cau]];
  if (b.hinh_chinh?.tieu) r.push(["hinh_chinh.tieu", b.hinh_chinh.tieu]);
  (b.tom_tat || []).forEach((x: J, i: number) => r.push([`tom_tat.${i}.chu`, x.chu]));
  (b.phan || []).forEach((p: J, i: number) => { r.push([`phan.${i}.tieu_de`, p.tieu_de]); (p.khoi || []).forEach((k: J, j: number) => {
    const d = `phan.${i}.khoi.${j}`; for (const f of ["chu", "tieu", "kiem"]) if (typeof k[f] === "string") r.push([`${d}.${f}`, k[f]]);
    for (const f of ["ung_ho", "phan_bac"]) (Array.isArray(k[f]) ? k[f] : []).forEach((x: unknown, n: number) => typeof x === "string" && r.push([`${d}.${f}.${n}`, x]));
    if (k.k === "y") (k.ds || []).forEach((x: J, n: number) => { if (x?.chu) r.push([`${d}.ds.${n}.chu`, x.chu]); if (x?.kiem) r.push([`${d}.ds.${n}.kiem`, x.kiem]); });
    if (k.k === "bang_rieng") (k.dong || []).forEach((h: unknown[], n: number) => (Array.isArray(h) ? h : []).forEach((o, q) => (typeof o === "string" || typeof o === "number") && r.push([`${d}.dong.${n}.${q}`, typeof o === "number" ? String(o).replace(".", ",") : o]))); }); });
  (b.viec || []).forEach((v: J, i: number) => { r.push([`viec.${i}.viec`, v.viec]); r.push([`viec.${i}.vi_sao`, v.vi_sao]); });
  (b.nhin_lai || []).forEach((v: J, i: number) => r.push([`nhin_lai.${i}.chu`, v.chu])); (b.gioi_han || []).forEach((v: string, i: number) => r.push([`gioi_han.${i}`, v]));
  return r.filter((x) => typeof x[1] === "string" && x[1]);
};
export const tenCo = (x: string, K: Kho): string[] => { let y = x; const r: string[] = []; for (const t of K.ten) if (t.length > 4 && y.includes(t)) { r.push(gon(t)); y = y.split(t).join(" "); } return [...new Set(r)]; };
export type LoiSo = { duong: string; so: string; cau: string; vi: string };
let DO: ((...a: unknown[]) => void) | null = null; export const datDo = (f: typeof DO) => { DO = f; };
const THUONG = new Set([1, 2, 3, 4, 5, 6, 7, 10, 14, 24, 28, 30, 35, 60, 100, 1000, 1000000]);
export function kiemSo(b: J, goi: J, kho0?: Kho, nguon?: Set<string>): { loi: LoiSo[]; tong: number; khai: { v: number; la: boolean }[] } {
  const K = kho0 || lapKho(goi), { ten, ma } = K, ds = nguon ? K.ds.filter((m) => nguon.has(m.n)) : K.ds, suy = nguon ? K.suy.filter((m) => nguon.has(m.n)) : K.suy, loi: LoiSo[] = []; let tong = 0;
  const gan = (v: number, x: number, sai: number) => Math.abs(Math.abs(x) - Math.abs(v)) <= sai;
  // phép tính AI khai: số hạng phải có thật trong dữ liệu (đúng tới 3 chữ số), máy tự tính lại kết quả
  const khai = (Array.isArray(b.phep_tinh) ? b.phep_tinh : []).map((p: J) => {
    if (Array.isArray(p.dem)) { const d = new Set(p.dem.map(String)); return { v: d.size, la: d.size > 0 && [...d].every((x) => ma.has(x as string) || ten.includes(x as string)), so: String(p.so || "") }; }
    const r = tinhBieuThuc(String(p.tinh || "")); if (!r) return { v: NaN, la: false, so: String(p.so || "") };
    const la = r.so.filter((x) => !THUONG.has(x)).every((x) => { const e = Math.max(0.00501, Math.abs(x) * 0.0005); return ds.some((m) => (m.o === "dong" ? [1, 1e3, 1e6] : [1]).some((h) => gan(x * h, m.v, m.o === "dong" ? Math.max(e * h, h === 1 ? 1 : 0) : Math.max(e, Math.abs(x) >= 100 ? 0.501 : 0.0501)))); });
    return { v: r.v, la, so: String(p.so || "") };
  });
  for (const [d, chu] of DUONG_CHU(b)) {
    const p = d.split("."), khoi = p[0] === "phan" && p[2] === "khoi" ? b.phan[+p[1]]?.khoi?.[+p[3]] : null, tieuPhan = p[0] === "phan" ? String(b.phan[+p[1]]?.tieu_de || "") : "", o = p[4] === "dong";
    const truocDo = khoi && p[4] === "chu" && +p[3] > 0 ? String(b.phan[+p[1]].khoi[+p[3] - 1]?.chu || "") : "", dongDau = o ? String(khoi.dong[+p[5]]?.[0] ?? "") : "", cotO = o ? String(khoi.cot?.[+p[6]] ?? "") : "";
    const kc: string[] = o ? [`${dongDau} ${cotO} ${khoi.tieu || ""} ${tieuPhan}`] : [];
    const tenKhoi = khoi ? [khoi.ma, khoi.ts?.ma_ch, ...(khoi.k === "bang" ? khoi.ds || [] : [])].filter(Boolean).map((x: string) => ma.get(x)).filter(Boolean) as string[] : [];
    const quen: SoChu[] = [];
    for (const s of docSo(chu, ten)) {
      tong++;
      const cau = cauChua(chu, s.vi), nguCanh = o ? kc[0] + " " + chu : `${chu} ${tieuPhan} ${truocDo}`, trong = (x: string) => ten.filter((t) => t.length > 4 && x.includes(t)).map(gon);
      if (o && s.dv === "so") { if (/triệu/iu.test(cotO)) { s.v *= 1e6; s.sai *= 1e6; s.dv = "dong"; } else if (/nghìn/iu.test(cotO)) { s.v *= 1e3; s.sai *= 1e3; s.dv = "dong"; } else if (/%|phần trăm|tỷ trọng|tỷ lệ/iu.test(cotO)) s.dv = "pt"; }
      if (s.dv === "so" && Number.isInteger(s.v) && s.v <= 3) continue;                                    // số rất nhỏ: để lượt phản biện soát
      if (s.dv === "so" && Number.isInteger(s.v) && (THUONG.has(s.v) || s.v <= 12) && /^(ngày|tuần|giờ (tới|sau|trước)|lần|phút|%)/iu.test(s.sau)) continue;   // khoảng thời gian thông dụng
      let ch = new Set(trong(cau)); if (!ch.size) ch = new Set(o ? trong(dongDau) : [...trong(chu), ...tenKhoi]); if (!ch.size && !o) ch = new Set(trong(truocDo + " " + tieuPhan));
      const coNgay = (nguCanh.match(/\d{1,2}\/\d{1,2}/g) || []).map((x) => x.split("/").map((y) => y.padStart(2, "0")).join("/")), gioNhac = [...nguCanh.matchAll(/(?<![–\-\d])\s(\d{1,2})\s*giờ(?!\s*(?:công|mỗi|một))/giu)].map((x) => +x[1]);
      const daiNgay = nguCanh.match(/(\d{1,2})\s*[–-]\s*(\d{1,2})\/(\d{1,2})/), trongDai = (x: string) => !!daiNgay && x.slice(3) === daiNgay[3].padStart(2, "0") && +x.slice(0, 2) >= +daiNgay[1] && +x.slice(0, 2) <= +daiNgay[2];
      const sai = s.uoc ? Math.max(s.sai, Math.abs(s.v) * 0.04) : s.sai;
      const hop = (m: Muc) => m.o === s.dv && gan(s.v, m.v, sai) && (!m.ch || m.ch.some((x) => ch.has(x))) && (!m.d || coNgay.includes(m.d) || trongDai(m.d) || /cao nhất|thấp nhất|kỷ lục|đỉnh|đáy/iu.test(nguCanh)) && (m.h === undefined || gioNhac.includes(m.h) || /giờ cao điểm|giờ đông nhất|giờ vắng nhất/iu.test(nguCanh)) && (m.o !== "so" || hopDanhTu(m, s.sau)) && (m.o !== "pt" || o || hopPt(m.k, cau.slice(0, Math.max(0, cau.indexOf(s.goc))), s.sau)) && (m.cx === undefined || chung(m.cx, nguCanh)) && hopNhan(m.nh, nguCanh) && hopKhaiNiem(m.k, nguCanh);
      let ok = ds.some(hop) || suy.some(hop); if (DO && ok) DO(d, s.goc, ds.find(hop) || suy.find(hop), cau);
      if (!ok) ok = khai.some((k) => k.la && (gan(s.v, k.v, sai) || (s.dv === "dong" && [1e3, 1e6, 1e9].some((h) => gan(s.v, k.v * h, sai)))));
      if (!ok) for (const a of quen.slice(-4)) for (const c of quen.slice(-4)) if (a !== c && !ok && a.dv === c.dv && cauChua(chu, a.vi) === cau) ok = (s.dv === a.dv && (gan(s.v, a.v - c.v, sai) || gan(s.v, a.v + c.v, sai))) || (c.v > 0 && s.dv === "pt" && a.dv !== "pt" && gan(s.v, (a.v / c.v - 1) * 100, sai)) || (c.v > 0 && s.dv === "so" && /^lần/iu.test(s.sau) && gan(s.v, a.v / c.v, Math.max(sai, 0.15)));
      if (ok) { quen.push(s); continue; }
      const saiPhep = khai.find((k) => k.so.includes(s.goc)), khac = ds.find((m) => m.o === s.dv && gan(s.v, m.v, s.sai) && m.ch);
      loi.push({ duong: d, so: s.goc, cau, vi: saiPhep ? (saiPhep.la ? `phép tính khai cho ra ${+saiPhep.v.toFixed(2)}, không khớp` : "phép tính khai có số hạng không có trong dữ liệu") : khac && ch.size ? `không phải số của ${[...ch].slice(0, 2).join(", ")}` : "không thấy trong gói hay tra cứu ở đúng ngữ cảnh (cửa hàng, ngày, chỉ số)" });
    }
  }
  return { loi, tong, khai };
}
export const tachCau = (s: string) => { const r: string[] = []; let d = 0; for (let i = 0; i < s.length; i++) if (/[.!?…]/.test(s[i]) && (i + 1 >= s.length || /[\s*"”)]/.test(s[i + 1]))) { let j = i + 1; while (j < s.length && /[\s*"”)]/.test(s[j]) && !(s[j] === "*" && s[j - 1] !== "*" && /\s/.test(s[j - 1] || ""))) j++; r.push(s.slice(d, j)); d = j; i = j - 1; } if (d < s.length) r.push(s.slice(d)); return r.length ? r : [s]; };
function cauChua(s: string, vi: number): string { let i = 0; for (const c of tachCau(s)) { if (vi < i + c.length) return c.trim(); i += c.length; } return s.slice(0, 200); }

// ---------- từ ngữ gần gũi và chuẩn (anh Hân chốt 24/12): từ cấm → từ thay ----------
let TU_CAM: [RegExp, string][] = [], SOT = /\b\B/gu, SAO = SOT, ANH = SOT;
export function datTu(o: J) {   // bảng từ ngữ từ tham_so 'pt_bcai_loi'
  const re = (s: unknown) => { try { return s ? new RegExp(String(s), "giu") : /\b\B/gu; } catch { return /\b\B/gu; } };
  TU_CAM = (Array.isArray(o?.tu_cam) ? o.tu_cam : []).map((x: string[]) => [re(x[0]), String(x[1] ?? "")]); SOT = re(o?.sot); SAO = re(o?.sao); ANH = re(o?.anh);
}
export const thayTu = (s: string) => { let x = s; for (const [a, b] of TU_CAM) x = x.replace(a, (m, ...g) => { const v = b.replace(/\$(\d)/g, (_z, i) => (typeof g[+i - 1] === "string" ? g[+i - 1] : "")); return /^\p{Lu}/u.test(m) && !/^TB/.test(m) ? v[0].toUpperCase() + v.slice(1) : v; }); return x.replace(/cửa hàng cửa hàng/giu, "cửa hàng").replace(/ {2,}/g, " "); };
export function thayTuCam(b: J): string[] {
  const r: string[] = [];
  for (const [d, s] of DUONG_CHU(b)) { const x = thayTu(s); if (x !== s) { dat(b, d, x); r.push(d); } }
  (b.phan || []).forEach((p: J) => (p.khoi || []).forEach((k: J) => { if (Array.isArray(k.cot) && k.k === "bang_rieng") k.cot = k.cot.map((x: unknown) => (typeof x === "string" ? thayTu(x) : x)); if (typeof k.nguon === "string") k.nguon = thayTu(k.nguon); if (k.k === "so") (k.ds || []).forEach((o: J) => { if (o?.ten) o.ten = thayTu(o.ten); }); }));
  (b.so_dau || []).forEach((o: J) => { if (o?.ten) o.ten = thayTu(o.ten); }); return r;
}

// ---------- soát văn phong bằng máy ----------
const LAI = /lợi nhuận|\blãi\b|\blời lỗ\b|\blỗ\b(?! thông)|biên lợi|sinh lời/giu;
export const apTu = (s: string) => s.replace(/\s*[→⇒]\s*/g, " thành ").replace(/~\s*(?=\d)/g, "khoảng ").replace(/[\u{1F000}-\u{1FAFF}]/gu, "").replace(/ {2,}/g, " ").trim();
export function soatChu(s: string): string[] {
  const r: string[] = [];
  for (const [re, t] of [[SAO, "sáo ngữ"], [ANH, "từ tiếng Anh"], [LAI, "nói về lời lỗ trong khi không có giá vốn"], [SOT, "từ không gần gũi"]] as [RegExp, string][]) { const m = (re === LAI ? s.replace(/(?:chưa|không) (?:có|tính|biết|rõ)[^.;]{0,24}(?:lãi|lời lỗ|lỗ|lợi nhuận)/giu, "") : s).match(re); if (m) r.push(`${t}: "${[...new Set(m.map((x) => x.trim()))].slice(0, 3).join('", "')}"`); }
  if (/[→⇒≥≤≈~]|[\u{1F000}-\u{1FAFF}]/u.test(s)) r.push("có ký hiệu không dùng trong văn viết");
  if (/\b(?:dt|gio|don|gtd|sale|tb|ch)_[a-z0-9_]+\b|\btc\d+\b|\b[SGVW]\d{1,2}\b/.test(s)) r.push("lộ tên khóa kỹ thuật hoặc mã sự thật");
  if (/\b(CH|DB)\d{5}\b/.test(s)) r.push("lộ mã cửa hàng trong lời văn");
  if ((s.match(/ [—–] /g) || []).length > 1) r.push("lạm dụng gạch ngang nối vế");
  if (/tháng 10\b|\d\/10\b/iu.test(s) && !/ước tính/iu.test(s)) r.push("nhắc số trước 01/11 mà không ghi là ước tính");
  return r;
}
export function soatBai(b: J, gan: J[]): string[] {   // soát cả bài: in đậm, mở đầu giống báo cáo gần đây
  const r: string[] = [], dam = DUONG_CHU(b).reduce((a, [, s]) => a + (s.match(/\*\*[^*]+\*\*/g) || []).length, 0); if (dam > 7) r.push(`in đậm ${dam} chỗ, chỉ giữ những chỗ thật cần`);
  const tu = (s: string) => new Set(String(s || "").toLowerCase().match(/[\p{L}]{3,}/gu) || []), a = tu(b.tieu_de + " " + b.mot_cau);
  for (const g of gan) { const c = tu(g.tieu_de + " " + g.mot_cau), n = [...a].filter((x) => c.has(x)).length / Math.max(8, Math.min(a.size, c.size)); if (n > 0.55) r.push(`mở đầu quá giống báo cáo ${ddmm(g.ngay)} ("${g.tieu_de}")`); }
  return r;
}
// ---------- đặt chữ theo đường dẫn ----------
export function dat(o: J, duong: string, v: string) { const p = duong.split("."); let x: any = o; for (let i = 0; i < p.length - 1; i++) { x = x?.[p[i]]; if (x == null || typeof x !== "object") return; } x[p[p.length - 1]] = v; }   // eslint-disable-line @typescript-eslint/no-explicit-any
