// NS FLOW — Edge Function pt-bcai · BẢN THẢO CÓ CẤU TRÚC: mọi câu đều mang mã sự thật nó dựa vào (SQL 406)
// dàn ý → từng phần → bản thảo (câu + mã + mức chắc chắn) → máy kiểm dạng, kiểm số, kiểm mức chắc chắn → bao_cao cho web và PDF.
// Thuần hàm, không gọi mạng: chạy thử được bằng node.
import { apTu, doc, docSo, gon, kiemSo, type Kho, mang, n0, soatChu, tachCau, tenCo, thayTu } from "./pt-bcai-so.ts";
import { CHUC, coTikTok, haiCach, type SuThat, tieuLuat, timMa, type Viec } from "./pt-bcai-su-that.ts";
type J = Record<string, any>;   // eslint-disable-line @typescript-eslint/no-explicit-any
export type Cau = { chu: string; ma: string[]; loai: "can_cu" | "gia_thuyet"; tinh?: string };
export const KIEU = ["diem_tin", "chuyen_de", "canh_bao", "co_hoi", "doi_chieu", "tuan"];
export const demChu = (s: string) => String(s || "").trim().split(/\s+/).filter((x) => /[\p{L}\d]/u.test(x)).length;

// ---------- đọc dễ tính, kiểm chặt ----------
export { mang };
export function docCau(v: unknown): Cau | null {
  const x = doc(v); if (typeof x === "string") return x.trim() ? { chu: x.trim(), ma: [], loai: "can_cu" } : null; if (!x || typeof x !== "object") return null;
  const chu = String(x.chu ?? x.cau ?? x.noi_dung ?? "").replace(/\s*[([](?:[SGVW]\d+(?:,\s*)?)+[)\]]/g, "").trim(); if (!chu) return null;
  const ma = (Array.isArray(x.ma) ? x.ma.map(String) : String(x.ma || "").split(/[,;\s]+/)).flatMap((y: string) => y.match(/[SGVW]\d+/g) || []);
  return { chu, ma: [...new Set<string>(ma)], loai: x.loai === "gia_thuyet" ? "gia_thuyet" : "can_cu", ...(x.tinh ? { tinh: String(x.tinh) } : {}) };
}
const soSo = (s: string, N: Nen) => docSo(s, N.kho.ten).filter((x) => !(x.dv === "so" && x.v <= 12)).length;   // số thật sự phải nhớ, không kể số đếm nhỏ
export type Nen = { goi: J; st: SuThat[]; gia: J[]; viec: Viec[]; kho: Kho; dong: Map<string, { chu: string; loai: string }> };
export function lapNen(goi: J, st: SuThat[], gia: J[], viec: Viec[], kho: Kho, viecCu: J[] = []): Nen {
  const dong = new Map<string, { chu: string; loai: string }>(); st.forEach((x) => dong.set(x.id, x)); gia.forEach((x) => dong.set(x.id, { chu: `${x.chu} ${x.phan_bac.join(" ")} ${x.kiem} ${x.viec}`, loai: "gia" })); viec.forEach((x) => dong.set(x.id, { chu: `${x.viec}. ${x.quy_tac}`, loai: "chac" })); viecCu.forEach((x, i) => dong.set("W" + (i + 1), { chu: JSON.stringify(x), loai: "chac" }));
  return { goi, st, gia, viec, kho, dong };
}
export const RAO = /có thể|có lẽ|nhiều khả năng|khả năng|dường như|ước tính|ước chừng|khoảng|chưa chắc|chưa rõ|chưa chứng minh|giả thuyết|nếu |phải chăng|\?|lẽ ra|hình như/iu;
export function chinhViec(v: J, N: Nen): J | string {
  const g = N.viec.find((y) => y.id === String(v?.v || v?.ma || "").trim()), han = Math.min(8, Math.max(2, Math.round(n0(v?.han_ngay)) || 3)), vs = docCau(v?.vi_sao);
  if (g) { if (vs && !vs.ma.length) vs.ma = g.dan.length ? g.dan : [g.id]; const chu = String(v.viec || "").trim(); return { viec: { chu: chu || g.viec, ma: [g.id, ...g.dan], loai: "can_cu" }, ai: g.ai, han, ma_ch: g.ma_ch, chi_so: g.chi_so, huong: g.huong, muc_tieu: g.muc_tieu, vi_sao: vs }; }
  const chu = String(v?.viec || "").trim(); if (!chu) return "phải chọn mã V… hoặc viết việc tự đề xuất"; if (!CHUC.includes(v.ai)) return `người làm phải là một trong: ${CHUC.join(", ")}`;
  const ma_ch = v.cua_hang ? timMa(N.goi, String(v.cua_hang)) : null; let mt: number | null = null;
  if (v.chi_so && v.muc_tieu_tinh) { const t = kiemSo({ tieu_de: "", mot_cau: "", tom_tat: [], phan: [], viec: [], phep_tinh: [{ so: "", tinh: v.muc_tieu_tinh }] }, N.goi, N.kho).khai?.[0]; if (!t?.la || !Number.isFinite(t.v)) return `muc_tieu_tinh "${v.muc_tieu_tinh}" dùng số không có trong dữ liệu`; mt = t.v * (["dt", "dt_doi", "dt_diem", "dt_onl"].includes(v.chi_so) && t.v < 1e5 ? 1e6 : ["dt_gio", "gtd"].includes(v.chi_so) && t.v < 1e4 ? 1e3 : 1); }
  return { viec: { chu, ma: vs?.ma || [], loai: "can_cu" }, ai: v.ai, han, ma_ch, chi_so: mt != null ? v.chi_so : null, huong: v.chi_so === "gio" ? "giam" : "tang", muc_tieu: mt, vi_sao: vs };
}
// ---------- bản thảo ⇄ báo cáo ----------
export type Tro = { id: string; o: Cau; duong: string; vt: string; xoa: () => void };
const loc = (a: J[], x: unknown) => { const i = a.indexOf(x as J); if (i >= 0) a.splice(i, 1); };
export function duyet(t: J): Tro[] {
  const r: Tro[] = [], them = (id: string, o: Cau | null | undefined, duong: string, vt: string, xoa: () => void = () => {}) => { if (o?.chu) r.push({ id, o, duong, vt, xoa }); };
  them("T", t.tieu_de, "tieu_de", "tieu_de"); them("M", t.mot_cau, "mot_cau", "mot_cau"); them("H", t.hinh_chinh?.tieu, "hinh_chinh.tieu", "tieu_hinh"); (t.tom_tat || []).forEach((c: Cau, i: number) => them("A" + (i + 1), c, `tom_tat.${i}.chu`, "tom_tat", () => loc(t.tom_tat, c)));
  (t.phan || []).forEach((p: J, i: number) => { const a = `P${i + 1}`, d = `phan.${i}`; them(a, p.tieu, d + ".tieu_de", "tieu_phan"); p.khoi.forEach((k: J, j: number) => {
    const b = `${a}.${j + 1}`, e = `${d}.khoi.${j}`; if (k.tieu) them(b, k.tieu, e + ".tieu", "tieu_hinh");
    (k.cau || []).forEach((c: Cau, n: number) => them(`${b}.${n + 1}`, c, k.k === "y" ? `${e}.ds.${n}.chu` : e + ".chu", k.k, () => loc(k.cau, c)));
    if (k.k === "gia_thuyet") { them(b, k.chu, e + ".chu", "gia_thuyet"); k.ung_ho.forEach((c: Cau, n: number) => them(`${b}.u${n + 1}`, c, `${e}.ung_ho.${n}`, "bang_chung", () => loc(k.ung_ho, c))); k.phan_bac.forEach((c: Cau, n: number) => them(`${b}.b${n + 1}`, c, `${e}.phan_bac.${n}`, "bang_chung", () => loc(k.phan_bac, c))); } }); });
  (t.viec || []).forEach((v: J, i: number) => { them(`V.${i + 1}`, v.viec, `viec.${i}.viec`, "viec"); them(`V.${i + 1}.vs`, v.vi_sao, `viec.${i}.vi_sao`, "vi_sao"); });
  return r;
}
export function donRong(t: J) {   // câu bị bỏ hết thì khối, phần cũng bỏ
  t.phan = (t.phan || []).map((p: J) => ({ ...p, khoi: p.khoi.filter((k: J) => !(["van", "y", "nhan", "ho_so"].includes(k.k) && !k.cau.length) && !(k.k === "gia_thuyet" && !k.chu?.chu)) })).filter((p: J) => p.khoi.some((k: J) => ["van", "y", "ho_so", "gia_thuyet", "nhan"].includes(k.k)));
}
const noi = (c: Cau[]) => c.map((x) => (/[.!?…]\*{0,2}$/.test(x.chu.trim()) ? x.chu.trim() : x.chu.trim() + ".")).join(" "), khongCham = (s: string) => s.trim().replace(/\.$/, "");
export function dungBaoCao(t: J, ngay: string): J {
  const han = (n: number) => new Date(Date.parse(ngay) + n * 864e5).toISOString().slice(0, 10), bc: J = { v: 1, kieu_bc: t.kieu_bc, tieu_de: khongCham(t.tieu_de.chu), mot_cau: t.mot_cau.chu, so_dau: (t.so_dau || []).map((d: string) => ({ d })), ...(t.hinh_chinh ? { hinh_chinh: { loai: t.hinh_chinh.khoi.loai, tieu: khongCham(t.hinh_chinh.tieu.chu), ...(t.hinh_chinh.khoi.ts ? { ts: t.hinh_chinh.khoi.ts } : {}) } } : {}), tom_tat: (t.tom_tat || []).map((c: Cau) => ({ chu: c.chu, loai: c.loai })) };
  bc.phan = (t.phan || []).map((p: J) => ({ tieu_de: khongCham(p.tieu.chu), khoi: p.khoi.map((k: J) => k.k === "so" ? k.khoi : k.k === "van" ? { k: "van", chu: noi(k.cau) } : k.k === "nhan" ? { k: "nhan", chu: noi(k.cau), muc: k.muc } : k.k === "ho_so" ? { k: "ho_so", ma: k.ma, chu: noi(k.cau) } : k.k === "y" ? { k: "y", ds: k.cau.map((c: Cau) => ({ chu: c.chu, loai: c.loai })) } : k.k === "gia_thuyet" ? { k: "gia_thuyet", chu: k.chu.chu, ung_ho: k.ung_ho.map((c: Cau) => c.chu), phan_bac: k.phan_bac.map((c: Cau) => c.chu), kiem: k.kiem } : k.k === "bang_tra" ? { k: "bang_rieng", tieu: khongCham(k.tieu.chu), cot: k.cot, dong: k.dong, nguon: k.nguon || "" } : { ...k.khoi, tieu: khongCham(k.tieu.chu) }) }));
  bc.viec = (t.viec || []).map((v: J) => ({ viec: khongCham(v.viec.chu), ai: v.ai, han: han(v.han), ma_ch: v.ma_ch || null, chi_so: v.chi_so || null, huong: v.huong, muc_tieu: v.muc_tieu ?? null, vi_sao: v.vi_sao?.chu || "" })); bc.nhin_lai = t.nhin_lai || []; bc.gioi_han = t.gioi_han || [];
  bc.phep_tinh = duyet(t).filter((x) => x.o.tinh).map((x) => ({ so: x.o.chu, tinh: x.o.tinh })); return bc;
}
// số trong câu có nằm trong đúng sự thật đã dẫn không (đúng đơn vị; dòng liệt kê nhiều cửa hàng thì phải đúng cửa hàng)
function trongMa(goc: string, o: Cau, N: Nen): boolean {
  const s = docSo(o.chu, N.kho.ten).find((x) => x.goc === goc); if (!s) return false; const cc0 = tenCo(o.chu, N.kho);
  return o.ma.some((m) => { const f = N.dong.get(m); if (!f) return false; let doan = f.chu.split(/;\s*|\s*\((?=\p{Lu})/u); doan = doan.flatMap((d) => (tenCo(d, N.kho).length > 1 ? d.split(/,(?=\s)/) : [d]));
    return doan.some((d) => { const t = tenCo(d, N.kho); if (cc0.length && t.length === 1 && !cc0.includes(t[0])) return false; return docSo(d, N.kho.ten).some((x) => x.dv === s.dv && Math.abs(Math.abs(x.v) - Math.abs(s.v)) <= Math.max(s.sai, s.uoc ? Math.abs(s.v) * 0.04 : 0)); }); });
}
// số đó trong sự thật đã dẫn đứng cạnh tên cửa hàng nào
function cuaAi(s: { v: number; dv: string; sai: number }, o: Cau, N: Nen): string | null { for (const m of o.ma) for (const d of (N.dong.get(m)?.chu || "").split(/;\s*|,(?=\s)/)) { const t = tenCo(d, N.kho); if (t.length === 1 && docSo(d, N.kho.ten).some((x) => x.dv === s.dv && Math.abs(x.v - s.v) <= s.sai)) return t[0]; } return null; }
// ô trong bảng lập từ một lần tra cứu: chỉ cần có mặt trong đúng lần tra cứu đó
function trongTraCuu(duong: string, t: J, N: Nen, so: string): boolean {
  const p = duong.split("."), k = t.phan[+p[1]]?.khoi[+p[3]], tc = (N.goi.tra_cuu || []).find((x: J) => x.id === k?.tc); if (!tc) return false; const s = docSo(so)[0]; if (!s) return false; const dv = s.dv === "dong" ? (/tỷ/i.test(so) ? 1e9 : /triệu/i.test(so) ? 1e6 : /nghìn|ngàn/i.test(so) ? 1e3 : 1) : 1, v = Math.abs(s.v / dv), sai = s.sai / dv; let co = false;
  const di = (o: unknown) => { if (co || o == null) return; if (typeof o === "number") co = Math.abs(Math.abs(o) - v) <= sai; else if (typeof o === "object") Object.values(o as J).forEach(di); }; di(tc.kq); return co;
}
// ô trong bảng AI tự lập từ bảng sự thật: số phải có trong các dòng đã dẫn (đơn vị nằm ở đầu cột)
function trongBang(duong: string, t: J, N: Nen, so: string): boolean {
  const p = duong.split("."), k = t.phan[+p[1]]?.khoi[+p[3]], q = docSo(so)[0]; if (!q || !k) return false;
  return (k.tieu?.ma || []).some((m: string) => docSo(N.dong.get(m)?.chu || "", N.kho.ten).some((x) => [1, 1e3, 1e6].some((h) => Math.abs(Math.abs(x.v) - Math.abs(q.v) * h) <= q.sai * h)));
}
const KEM = /kém hiệu quả|không hiệu quả|thừa (?:giờ|người)|dùng thừa|lãng phí|chưa hiệu quả/iu, CHUA = /chưa thể|không thể|chưa chắc|chưa đủ|chưa (?:kết luận|nói)|không (?:có nghĩa|phải)/iu;
const DU_BAO = /thành mức mới|(?:kẹt|giữ|dừng|nằm) (?:lại )?ở mức|nếu (?:không|chưa) (?:xử lý|làm|sửa|thay đổi)|(?:sẽ|nhiều khả năng|có thể)[^.;]{0,70}(?:đến|tới|trước|trong|sang) (?:dịp )?(?:Tết|cuối (?:tháng|năm)|tuần (?:sau|tới)|tháng (?:sau|tới)|năm (?:sau|mới))|(?<![\p{L}])sẽ (?:giảm|tăng|mất|giữ|còn|tiếp tục|đảo|kiệt|trượt|thành)/iu;
// "thứ Năm 29/12" mà ngày đó là thứ Ba: AI hay tự đoán lịch
const THU = ["chủ nhật", "thứ hai", "thứ ba", "thứ tư", "thứ năm", "thứ sáu", "thứ bảy"];
export function saiThu(x: string, ngay: string): string | null {
  for (const m of x.matchAll(/(thứ (?:hai|ba|tư|năm|sáu|bảy)|chủ nhật)[^.;:\d]{0,12}((?:\d{1,2}\/\d{1,2}(?:\s*(?:,|và)\s*)?)+)/giu)) for (const n of m[2].match(/\d{1,2}\/\d{1,2}/g) || []) {
    const [d, th] = n.split("/").map(Number), nam = +ngay.slice(0, 4), gan = [nam - 1, nam, nam + 1].map((y) => Date.UTC(y, th - 1, d)).sort((a, b) => Math.abs(a - Date.parse(ngay)) - Math.abs(b - Date.parse(ngay)))[0], dung = THU[new Date(gan).getUTCDay()]; if (dung !== m[1].toLowerCase()) return `${m[1]} ${n} (đúng là ${dung})`; }
  return null;
}
// ---------- câu rút ra nguyên nhân, kết luận ("cho thấy", "tức là", "là nguyên nhân"…) phải có sự thật mức chắc đỡ ----------
const KET = /(?:cho thấy|tức là|nghĩa là|có nghĩa(?: là)?|chứng tỏ)\s+|là nguyên nhân(?: chính)?(?: của| khiến| làm)?\s*|không (?:đến từ|phải do|phải vì)\s+|(?:chủ yếu|phần lớn|toàn bộ)(?: là)? (?:do|nhờ|vì|đến từ)\s+/iu;
const tuNghia = (x: string) => new Set((x.toLowerCase().match(/[\p{L}]{2,}/gu) || []).filter((y) => !/^(?:là|và|của|cho|các|những|một|này|đó|ở|tại|với|trong|không|được|đã|đang|có|vẫn|thì|mà|khi|từ|còn|nên|phần|lớn)$/.test(y)));
export function vuotMuc(cau: string, ma: string[], N: Nen): boolean {
  const m = KET.exec(cau); if (!m || RAO.test(cau.slice(m.index)) || /chưa (?:chắc|rõ|biết|thể|đủ|có số liệu)|không thể (?:nói|quy|kết luận)/iu.test(cau)) return false; const sau = tuNghia(cau.slice(m.index + m[0].length)), v = sau.size >= 3 ? sau : tuNghia(cau); if (v.size < 3) return false;
  return !ma.some((x) => { const f = N.dong.get(x); if (!f || f.loai !== "chac") return false; const c = tuNghia(f.chu); let n = 0; v.forEach((y) => { if (c.has(y)) n++; }); return n / v.size >= 0.72; });
}
// bỏ vế suy diễn, giữ vế nêu sự thật; cả câu là suy diễn thì bỏ câu
export const catSuyDien = (chu: string, ma: string[], N: Nen): string => tachCau(chu).map((x) => { if (!vuotMuc(x, ma, N)) return x.trim(); const m = x.match(/^(.{25,}?)\s*[,;:]\s*(?:điều này |nên |và )?(?:cho thấy|tức là|nghĩa là|có nghĩa(?: là)?|chứng tỏ)\s/iu); return m ? m[1].trim() + "." : ""; }).filter(Boolean).join(" ");
// bỏ mọi vế suy diễn trong bài; trả danh sách câu gốc đã bị cắt để ghi nhật ký
export function catHet(t: J, N: Nen): string[] {
  const suy: string[] = []; for (const x of duyet(t)) { if (!["van", "y", "tom_tat", "nhan", "ho_so", "bang_chung", "mot_cau", "vi_sao"].includes(x.vt)) continue; const y = catSuyDien(x.o.chu, x.o.ma, N); if (y === x.o.chu.trim()) continue; suy.push(`${x.id}: ${x.o.chu}`); if (y) x.o.chu = y; else if (!["mot_cau", "vi_sao"].includes(x.vt)) x.xoa(); } donRong(t); return suy;
}
export type LoiId = { id: string; loi: string; so?: string; nang: boolean };
export function soat(t: J, N: Nen, ngay: string): { loi: LoiId[]; tong: number; bc: J } {
  const bc = dungBaoCao(t, ngay), k = kiemSo(bc, N.goi, N.kho), tro = duyet(t), loi: LoiId[] = [];
  for (const l of k.loi) { if (l.duong.includes(".dong.")) { if (trongTraCuu(l.duong, t, N, l.so) || trongBang(l.duong, t, N, l.so)) continue; loi.push({ id: l.duong, loi: `ô "${l.so}" không khớp kết quả tra cứu`, so: l.so, nang: true }); continue; } const c = tro.filter((x) => x.duong === l.duong && docSo(x.o.chu, N.kho.ten).some((q) => q.goc === l.so));   // đúng con số đó, không phải chữ số nằm trong số khác ("8" trong "198,4")
    if (!c.length) continue; for (const x of c) if (!trongMa(l.so, x.o, N)) loi.push({ id: x.id, loi: `số "${l.so}" không có trong ${x.o.ma.join(", ") || "sự thật nào"}`, so: l.so, nang: true }); }
  for (const x of tro) { const t0 = tenCo(x.o.chu, N.kho); if (!t0.length || loi.some((l) => l.id === x.id && l.nang)) continue; for (const q of docSo(x.o.chu, N.kho.ten)) { if (q.dv !== "dong" || trongMa(q.goc, x.o, N)) continue; const cua = cuaAi(q, x.o, N); if (cua && !t0.includes(cua)) loi.push({ id: x.id, loi: `số "${q.goc}" là của ${cua}`, so: q.goc, nang: true }); } }
  let tk = 0; for (const x of tro) {
    const c = x.o, co = c.ma.map((m) => N.dong.get(m)).filter(Boolean) as { loai: string }[], ngan = ["tieu_de", "tieu_phan", "tieu_hinh"].includes(x.vt);
    if (c.loai === "gia_thuyet" && !RAO.test(c.chu) && x.vt !== "gia_thuyet") loi.push({ id: x.id, loi: "là giả thuyết nhưng viết như điều chắc chắn, thêm mức độ (có thể, nhiều khả năng…)", nang: false });
    if (c.loai === "can_cu" && !ngan && co.length && co.every((y) => y.loai === "uoc_tinh") && !RAO.test(c.chu)) loi.push({ id: x.id, loi: "dựa vào số ước tính mà không nói là ước tính", nang: false });
    if (x.vt === "tieu_de" && /(?<![\p{L}])tổng(?! (?:cửa hàng và đội sale|doanh thu|giờ|số|hai|cả))(?![\p{L}])/iu.test(c.chu)) loi.push({ id: x.id, loi: "tiêu đề nói \"tổng\" mà không rõ tổng của cái gì: viết đủ \"tổng cửa hàng và đội sale\"", nang: false }); if (x.vt === "tieu_de" && demChu(c.chu) > 18) loi.push({ id: x.id, loi: `dài ${demChu(c.chu)} chữ, tối đa 18`, nang: false }); const nSo = Math.max(...tachCau(c.chu).map((y) => soSo(y, N))); if (nSo > 2 && !["bang_chung", "viec"].includes(x.vt)) loi.push({ id: x.id, loi: `một câu có ${nSo} con số, tối đa 2: tách câu hoặc bỏ bớt số`, nang: false });
    for (const y of soatChu(c.chu)) loi.push({ id: x.id, loi: y, nang: false });
    // sự thật có điều phải nói kèm: cả phần chưa nhắc thì báo
    for (const m of c.ma) { const f = N.st.find((z) => z.id === m); if (!f?.kem || ngan || ["mot_cau", "tom_tat", "viec", "vi_sao"].includes(x.vt)) continue; const p = x.id.split(".")[0], re = new RegExp(f.kem[0], "iu"); if (!tro.some((z) => (z.id === p || z.id.startsWith(p + ".")) && re.test(z.o.chu))) loi.push({ id: x.id, loi: `dẫn ${m} thì phải nói kèm: ${f.kem[1]}`, nang: false }); }
    // giờ công dùng cho ba việc: chỉ nói kém hiệu quả khi cả hai cách tính đều kém
    if (KEM.test(c.chu) && !CHUA.test(c.chu)) { const ds = tenCo(c.chu, N.kho).map((t) => (N.goi.dh?.ch || []).find((y: J) => N.kho.ma.get(y.ma) === t)).filter(Boolean) as J[], oan = ds.filter((y) => y.co_tt && y.gio_kl !== "kem");
      if (oan.length) loi.push({ id: x.id, loi: `nói ${N.kho.ma.get(oan[0].ma)} dùng giờ công kém hiệu quả trong khi tính cả TikTok thì không kém; viết lại: một phần giờ công đang dùng cho phát trực tiếp, chưa thể nói là kém hiệu quả`, nang: true }); else if (!ds.length && haiCach(N.goi.dh?.tb, N.goi.dh?.moc?.cung_thu) === "tiktok_giai_thich" && !/cửa hàng (?:này|đó)/iu.test(c.chu)) loi.push({ id: x.id, loi: "nói giờ công khu vực kém hiệu quả trong khi tính cả TikTok thì không kém", nang: true }); }
    // báo cáo khu vực không phân tích sâu TikTok
    if (/tiktok|phát trực tiếp/iu.test(c.chu)) { tk++; if (["tieu_de", "mot_cau"].includes(x.vt) || (x.vt === "tieu_phan" && !/giờ công/iu.test(c.chu))) loi.push({ id: x.id, loi: "TikTok không được làm tiêu đề hay luận điểm của báo cáo khu vực; chỉ nêu đủ để xét hiệu quả giờ công", nang: true }); else if (tk === 7) loi.push({ id: x.id, loi: "nhắc TikTok quá nhiều (hơn 6 chỗ): chỉ giữ chỗ cần để xét hiệu quả giờ công", nang: false }); }
    if (x.vt === "mot_cau" && c.chu.length > 160) loi.push({ id: x.id, loi: `dài ${c.chu.length} ký tự, tối đa 150: giữ đúng một ý`, nang: false }); if (x.vt === "tieu_de" && c.chu.length > 90) loi.push({ id: x.id, loi: `dài ${c.chu.length} ký tự, tối đa 80`, nang: false }); if (x.vt === "tom_tat" && c.chu.length > 190) loi.push({ id: x.id, loi: `dài ${c.chu.length} ký tự, tối đa 170`, nang: false }); if (x.vt === "viec" && c.chu.length > 135) loi.push({ id: x.id, loi: `dài ${c.chu.length} ký tự, tối đa 120: con số và lý do để ở phần vì sao`, nang: false });
    // số khách mua, không mua chỉ có ở một phần cửa hàng; kỳ so sánh không có trong bảng sự thật
    if (/không mua|lượt khách|khách vào/iu.test(c.chu) && /\d/.test(c.chu) && !ngan && !/có ghi nhận|được ghi/iu.test(c.chu)) loi.push({ id: x.id, loi: "số khách chỉ có ở một phần cửa hàng: phải nói rõ là của mấy cửa hàng có ghi nhận", nang: true });
    const ky = /trung bình tháng (?:12|mười hai)|cùng kỳ năm|tháng này năm trước/iu.exec(c.chu); if (ky) loi.push({ id: x.id, loi: `"${ky[0]}" không có trong bảng sự thật: chỉ có trung bình 4 tuần cùng thứ, 7 ngày trước, từ 08/12, tháng 11`, nang: true });
    if (!ngan && !["viec"].includes(x.vt) && tachCau(c.chu).some((y) => vuotMuc(y, c.ma, N))) loi.push({ id: x.id, loi: "rút ra nguyên nhân hoặc kết luận mà không dòng sự thật nào nói thẳng: hạ thành \"có thể\" hoặc bỏ vế đó", nang: false });
    const st0 = saiThu(c.chu, ngay); if (st0) loi.push({ id: x.id, loi: `sai thứ trong tuần: ${st0}`, nang: true });
    // cấm dự báo không có căn cứ; phần "cách kiểm chứng" của giả thuyết không nằm trong danh sách này
    if (DU_BAO.test(c.chu)) loi.push({ id: x.id, loi: "dự báo tương lai không có căn cứ; chỉ nói xu hướng đã xảy ra và số cần theo dõi", nang: true });
    // chê cửa hàng có TikTok lớn thì trong cùng phần phải nhắc khoản TikTok
    const yeu = /yếu|kém|thừa|nhiều giờ|giảm|ít hơn|thấp|báo động|chậm/iu.test(c.chu) ? tenCo(c.chu, N.kho) : []; for (const y of yeu) { const m = [...N.kho.ma].find((z) => z[1] === y)?.[0], p = x.id.split(".")[0]; if (m && coTikTok(N.goi, m) && !tro.some((z) => (z.id === p || z.id.startsWith(p + ".")) && /tiktok/iu.test(z.o.chu))) loi.push({ id: x.id, loi: `nói ${y} yếu mà chưa nhắc cửa hàng này còn bán TikTok, trung bình ${Math.round(coTikTok(N.goi, m) / 1e5) / 10} triệu mỗi ngày`.replace(/(\d)\.(\d)/, "$1,$2"), nang: false }); }
  }
  return { loi, tong: k.tong, bc };
}
export const chuThao = (t: J, N?: Nen): string => {   // bản đọc của bản thảo, mỗi câu kèm mã
  const r: string[] = [], tro = duyet(t), co = new Set<string>(); const ghi = (x: Tro) => `[${x.id}] {${x.o.ma.join(",")}${x.o.loai === "gia_thuyet" ? "; giả thuyết" : ""}} ${x.o.chu}`;
  const dau: J = { tieu_de: "TIÊU ĐỀ", mot_cau: "MỘT CÂU", tieu_hinh: "hình", tom_tat: "tóm tắt", tieu_phan: "\nPHẦN", van: "", y: "ý", nhan: "câu nhấn", ho_so: "khung cửa hàng", gia_thuyet: "giả thuyết", bang_chung: "bằng chứng", viec: "\nVIỆC", vi_sao: "vì sao" };
  for (const x of tro) { r.push(`${dau[x.vt] ? dau[x.vt] + " " : ""}${ghi(x)}`); co.add(x.id); }
  (t.phan || []).forEach((p: J, i: number) => p.khoi.forEach((k: J, j: number) => { if (k.k === "bang_tra") r.push(`(bảng P${i + 1}.${j + 1}: ${k.cot.join(" | ")} // ${k.dong.map((h: string[]) => h.join(" | ")).join(" // ")})`); if (k.k === "gia_thuyet") r.push(`(cách kiểm chứng P${i + 1}.${j + 1}: ${k.kiem})`); })); void N; return r.join("\n");
};
// lỗi nặng của riêng một câu (không kiểm lại cả bài: máy Edge chỉ có 2 giây CPU cho mỗi lần gọi)
function nangMot(o: Cau, N: Nen): string[] {
  const r = kiemSo({ tieu_de: "", mot_cau: "", tom_tat: [{ chu: o.chu }], phan: [], viec: [] }, N.goi, N.kho).loi.filter((l) => !trongMa(l.so, o, N)).map((l) => `số "${l.so}" không có trong ${o.ma.join(", ") || "sự thật nào"}`); if (DU_BAO.test(o.chu)) r.push("dự báo tương lai không có căn cứ"); return r;
}
// áp nhận xét; chỉ nhận câu mới khi số của nó khớp
export function apXet(t: J, xet: J[], N: Nen): { ap: J[]; bo: string[] } {
  const tro = new Map(duyet(t).map((x) => [x.id, x])), ap: J[] = [], bo: string[] = [], xoa: Tro[] = [];
  for (const x of xet) { const c = tro.get(String(x?.id || "").replace(/[[\]]/g, "").trim()); if (!c) continue; const cu = { ...c.o }, moi = String(x.moi || "").trim();
    if (x.ket === "bo" && !moi) { if (["tieu_de", "mot_cau", "tieu_phan", "tieu_hinh", "viec", "vi_sao", "gia_thuyet"].includes(c.vt)) { bo.push(`${c.id}: ${x.vi_sao}`); continue; } xoa.push(c); ap.push({ id: c.id, ket: "bo", cu: cu.chu, vi_sao: x.vi_sao }); continue; }
    if (!moi || moi === cu.chu) continue; c.o.chu = moi; if (x.ket === "ha") c.o.loai = RAO.test(moi) ? "gia_thuyet" : "can_cu"; delete c.o.tinh; const l = nangMot(c.o, N);
    if (l.length) { Object.assign(c.o, cu); bo.push(`${c.id}: câu thay thế có ${l[0]}`); } else ap.push({ id: c.id, ket: x.ket, cu: cu.chu, moi, vi_sao: x.vi_sao }); }
  xoa.forEach((x) => x.xoa()); donRong(t); return { ap, bo };
}
// lượt cuối bằng máy: số vẫn sai thì bỏ câu; giả thuyết chưa rào thì thêm "Có thể"; thay từ
const cauNgan = (t: string) => { const a = tachCau(t)[0].trim(); return demChu(a) <= 36 ? a : a.split(/[;:(]/)[0].trim().replace(/[,\s]+$/, "") + "."; };
export function chotMay(t: J, N: Nen, ngay: string): J {
  const bo: string[] = [], rao: string[] = [], thay: string[] = [];
  for (let v = 0; v < 3; v++) {
    const s = soat(t, N, ngay), nang = s.loi.filter((x) => x.nang); if (!nang.length) break; const tro = new Map(duyet(t).map((x) => [x.id, x]));
    for (const l of nang) { if (l.id.includes(".dong.")) { const [, i, , j, , a, b] = l.id.split("."); const k = t.phan[+i]?.khoi[+j]; if (k?.dong?.[+a]) k.dong[+a][+b] = "—"; bo.push(l.id); continue; }
      const x = tro.get(l.id); if (!x) continue; bo.push(`${x.id}: ${x.o.chu}`);
      if (["tom_tat", "van", "y", "nhan", "ho_so", "bang_chung"].includes(x.vt)) x.xoa(); else { const f = N.st.find((q) => x.o.ma.includes(q.id)); x.o.chu = x.vt === "tieu_de" ? tieuLuat(N.goi) : x.vt === "mot_cau" ? cauNgan(f?.chu || N.st[0]?.chu || "") : x.vt === "tieu_hinh" ? "Số liệu của kỳ báo cáo" : x.vt === "viec" ? (N.viec.find((q) => x.o.ma.includes(q.id))?.viec || x.o.chu.replace(l.so || "", "").replace(/\s+/g, " ")) : cauNgan(f?.chu || ""); delete x.o.tinh; } }
    donRong(t);
  }
  for (const x of duyet(t)) { if (x.o.loai === "gia_thuyet" && !RAO.test(x.o.chu) && !/\d/.test(x.o.chu) && ["van", "y", "ho_so", "nhan"].includes(x.vt)) {   // câu có số là câu nêu sự thật: gắn "Có thể" vào sẽ sai nghĩa
      x.o.chu = "Có thể " + (/^(?:TikTok|\p{Lu}{2}|\p{Lu}\p{L}*\s+\p{Lu})/u.test(x.o.chu) ? x.o.chu : x.o.chu[0].toLowerCase() + x.o.chu.slice(1)); rao.push(x.id); } const y = apTu(thayTu(x.o.chu)); if (y !== x.o.chu) { x.o.chu = y; thay.push(x.id); } }
  (t.phan || []).forEach((p: J) => p.khoi.forEach((k: J) => { if (k.kiem) k.kiem = apTu(thayTu(k.kiem)); if (k.cot) k.cot = k.cot.map((c: string) => thayTu(c)); })); t.gioi_han = (t.gioi_han || []).map((c: string) => apTu(thayTu(c)));
  return { bo, rao, thay };
}
void gon;
