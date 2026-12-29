// NS FLOW — Edge Function: bc-b3 (NEW - 3.250.0, SQL 448): báo cáo khu vực mẫu 3 (ngày, tuần; 5 khu vực và toàn hệ thống), không dùng AI.
//   · Máy chủ gọi  {id}                + đầu x-bcai-khoa → lấy gói số bc3.goi, ảnh sản phẩm, vẽ PDF, lưu kho riêng tư `pt-bao-cao-ai`, ghi bc3
//   · Máy chủ gọi  {viec:'gui', ids, thu} + đầu x-bcai-khoa → một tin tóm tắt và các tệp PDF vào nhóm Telegram đã chọn trong tham_so 'b3'
//   · App gọi      {token, id}         → kiểm quyền khu vực (_fn_b3_quyen) → link tải ký 10 phút
// Tắt kiểm JWT ở cổng (tự xác thực như trên). Phần vẽ (src/lib/bcai/b3/*) nạp theo đúng một commit của repo công khai, gói vào hàm lúc triển khai.
// TRIỂN KHAI: đẩy commit → thay __COMMIT__ bằng mã commit đầy đủ → triển khai index.ts, verify_jwt = false. Sửa phần vẽ thì phải triển khai lại.
// deno-lint-ignore-file no-explicit-any
import PDFDocument from "npm:@foliojs-fork/pdfkit@0.15.3";
import { Buffer } from "node:buffer";
// @ts-ignore: lõi JS thuần, không có khai báo kiểu
import * as loi from "https://cdn.jsdelivr.net/gh/baohan2909/hanghoa@__COMMIT__/src/lib/bcai/b3/bao.js";
const { dungB3, dungPT, dungHQ, laPT, laHQ, maAnh, tenTep, TEN_KV } = loi as any;   // NEW - 26/12/2026: laPT = báo cáo phân tích riêng của TP.HCM (kieu 'pt', 'pt_tuan')

const SB_URL = Deno.env.get("SUPABASE_URL") || "", SB_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "", KHO = "pt-bao-cao-ai";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const tra = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, "Content-Type": "application/json" } });
const AUTH = { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` }, nghi = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
const che = (s: string) => String(s).replace(/bot\d+:[\w-]+/g, "bot***");   // không để lộ khóa bot trong nhật ký
async function rpc(fn: string, body: unknown): Promise<any> {
  for (let l = 0; ; l++) {
    const r = await fetch(`${SB_URL}/rest/v1/rpc/${fn}`, { method: "POST", headers: { ...AUTH, "Content-Type": "application/json", "Content-Profile": "chiahang", "Accept-Profile": "chiahang" }, body: JSON.stringify(body) }).catch(() => null);
    if (!r || (r.status >= 502 && r.status <= 524)) { if (l >= 3) throw new Error("Cổng dữ liệu bận"); await nghi(1000 + l * 700); continue; }
    const t = await r.text(); let j: any = null; try { j = t ? JSON.parse(t) : null; } catch { /* */ } if (r.status >= 300) throw new Error(j?.message || t.slice(0, 200)); return j;
  }
}
let phong: Promise<Record<string, Buffer>> | null = null;
function napPhong() {
  if (!phong) { phong = Promise.all([["R", "Regular"], ["M", "Medium"], ["S", "SemiBold"], ["B", "Bold"]].map(async ([k, f]) => {
    for (const g of ["https://dphh.nonson.vn/fonts/", "https://raw.githubusercontent.com/google/fonts/main/ofl/bevietnampro/"]) { try { const r = await fetch(`${g}BeVietnamPro-${f}.ttf`, { signal: AbortSignal.timeout(12000) }), b = new Uint8Array(await r.arrayBuffer()); if (r.ok && b.length > 20000 && b[0] === 0 && b[1] === 1) return [k, Buffer.from(b)] as const; } catch { /* nguồn sau */ } }
    throw new Error("Không tải được phông " + f); })).then((x) => Object.fromEntries(x) as Record<string, Buffer>); phong.catch(() => { phong = null; }); }
  return phong;
}
async function ve(id: number) {
  const [d, F] = await Promise.all([rpc("_fn_b3_lay", { p_id: id }), napPhong()]); if (!d?.goi) throw new Error("Chưa có gói số");
  const rieng = laPT(d.kieu), hq = laHQ(d.kieu), laNgay = d.kieu === "ngay" || d.kieu === "pt", mm: string[] = rieng || hq ? [] : maAnh(d.goi), a = mm.length ? await rpc("_fn_bk_anh_b64", { p_mm: mm }).catch(() => ({})) : {}, anh = new Map<string, Buffer>(); for (const [k, v] of Object.entries(a || {})) anh.set(k, Buffer.from(String(v).split(",")[1] || "", "base64"));
  const thieu = mm.filter((m) => !anh.has(m)); if (thieu.length && await rpc("_fn_b3_cho_anh", { p_id: id, p_mm: thieu }).catch(() => false)) return { cho_anh: thieu.length };
  const t0 = performance.now(), x = hq ? dungHQ(d.goi, PDFDocument, F) : rieng ? dungPT(d.goi, d.kieu, PDFDocument, F) : dungB3(d.goi, d.kieu, PDFDocument, F, { anh }), manh: Uint8Array[] = []; await new Promise<void>((ok, hong) => { x.doc.on("data", (c: Uint8Array) => manh.push(c)); x.doc.on("end", () => ok()); x.doc.on("error", hong); x.doc.end(); });
  const tep = Buffer.concat(manh as any), duong = `b3/${d.kv}/${String(d.ngay).slice(0, 7)}/${d.ngay}-${d.kieu}-${id}.pdf`, r = await fetch(`${SB_URL}/storage/v1/object/${KHO}/${duong}`, { method: "POST", headers: { ...AUTH, "Content-Type": "application/pdf", "x-upsert": "true" }, body: tep as unknown as BodyInit });
  if (!r.ok) throw new Error("Không lưu được tệp: " + (await r.text()).slice(0, 160));
  const B = d.goi.them.bang, p = laNgay ? "nay" : "n7", tom = hq ? d.goi.tom : { dt: B[p].tong.dt, don: B[p].tong.don, t11: B.t11.tong.dt, truoc: B[laNgay ? "tb7" : "truoc"].tong.dt, sale: B[p].s.dt };
  for (const c of x.canh) console.warn("bc-b3", id, c); await rpc("_fn_b3_xong", { p_id: id, p: { duong, byte: tep.length, trang: x.trang, canh: x.canh, tom } }); return { duong, byte: tep.length, trang: x.trang, canh: x.canh.length, thieu_anh: thieu.length, ms: Math.round(performance.now() - t0) };
}
const so = (v: number, n = 0) => { const [p, l] = Math.abs(v).toFixed(n).split("."); return (v < 0 ? "−" : "") + p.replace(/\B(?=(\d{3})+$)/g, ".") + (l ? "," + l : ""); };
const pt = (a: number, b: number) => (b > 0 ? `${a >= b ? "tăng" : "giảm"} ${so(Math.abs(a / b - 1) * 100, 1)}%` : "");
async function gui(ids: number[], thu: boolean) {
  const g = await rpc("_fn_b3_gui_lay", { p_ids: ids }); if (!g?.bot || !g.chat || !g.ds?.length) throw new Error("Thiếu nhóm nhận hoặc chưa có tệp");
  const d0 = g.ds[0], ngay = String(d0.ngay).split("-").reverse().join("/"), tuan = d0.kieu === "tuan" || d0.kieu === "pt_tuan", coPT = g.ds.some((x: any) => laPT(x.kieu)), coHQ = g.ds.some((x: any) => laHQ(x.kieu)), rieng = g.ds.filter((x: any) => laPT(x.kieu) || laHQ(x.kieu)).slice(0, 1), chinh = g.ds.filter((x: any) => !laPT(x.kieu) && !laHQ(x.kieu)), tom = chinh.length ? chinh : rieng, tat = tom.find((x: any) => x.kv === "TAT"), kv = tom.filter((x: any) => x.kv !== "TAT"), tu = new Date(Date.parse(d0.ngay + "T12:00:00Z") - 6 * 864e5).toISOString().slice(8, 10) + "/" + new Date(Date.parse(d0.ngay + "T12:00:00Z") - 6 * 864e5).toISOString().slice(5, 7);
  const dong = (x: any, dam = false) => `${dam ? "<b>" : ""}${TEN_KV[x.kv]}: ${so(x.tom.dt / 1000)}${tuan ? " mỗi ngày" : ""}${dam ? "</b>" : ""}, ${pt(x.tom.dt, x.tom.t11)}`;
  const chu = [`<b>${thu ? "[Bản thử] " : ""}${chinh.length ? "Số liệu chi tiết các khu vực " : coPT ? "Báo cáo khu vực Sài Gòn " : "Hiệu quả cửa hàng Sài Gòn "}${tuan ? `tuần ${tu} đến ${ngay}` : `ngày ${ngay}`}</b>`, "Doanh thu bán tại cửa hàng, so với trung bình tháng 11. Đơn vị tiền: nghìn đồng.", "", ...(tat ? [dong(tat, true)] : []), ...kv.map((x: any) => dong(x)), ...(chinh.length && rieng.length ? ["", `Kèm ${[coPT && `báo cáo ${tuan ? "tuần" : "ngày"}`, coHQ && "trang hiệu quả cửa hàng"].filter(Boolean).join(" và ")} khu vực Sài Gòn.`] : []), "", g.ds.length > 1 ? `Chi tiết trong ${g.ds.length} tệp bên dưới.` : "Chi tiết trong tệp bên dưới.", "Khu vực nào cần hỗ trợ hoặc có thắc mắc thì liên hệ để cùng xử lý nha mọi người."].join("\n");
  const tele = (m: string, body: BodyInit, h = {}) => fetch(`https://api.telegram.org/bot${g.bot}/${m}`, { method: "POST", headers: h, body, signal: AbortSignal.timeout(120000) });
  const tep = await Promise.all(g.ds.map(async (x: any) => { const r = await fetch(`${SB_URL}/storage/v1/object/${KHO}/${x.duong}`, { headers: AUTH }); if (!r.ok) throw new Error("Không đọc được tệp " + x.kv); return new File([await r.arrayBuffer()], tenTep(x.kv, x.ngay, x.kieu), { type: "application/pdf" }); }));
  const kq: any = { ok: false, luc: new Date().toISOString() };
  try {
    const r1 = await tele("sendMessage", JSON.stringify({ chat_id: g.chat, text: chu, parse_mode: "HTML" }), { "Content-Type": "application/json" }), j1 = await r1.json().catch(() => ({})); if (!j1.ok) { kq.loi = `Telegram ${r1.status} ${String(j1.description || "").slice(0, 120)}`; kq.thu_lai = r1.status === 429 || r1.status >= 500; throw 0; } kq.tin = j1.result?.message_id;
    const f = new FormData(); f.append("chat_id", String(g.chat)); f.append("media", JSON.stringify(tep.map((_, i) => ({ type: "document", media: `attach://t${i}` })))); tep.forEach((t, i) => f.append(`t${i}`, t));
    if (tep.length === 1) { const f1 = new FormData(); f1.append("chat_id", String(g.chat)); f1.append("document", tep[0]); const r = await tele("sendDocument", f1), j = await r.json().catch(() => ({})); kq.ok = !!j.ok; if (!j.ok) kq.loi = `Telegram ${r.status} ${String(j.description || "").slice(0, 120)}`; }
    else { const r = await tele("sendMediaGroup", f), j = await r.json().catch(() => ({})); kq.ok = !!j.ok; if (j.ok) kq.tep = j.result?.map((m: any) => m.message_id); else kq.loi = `Telegram ${r.status} ${String(j.description || "").slice(0, 120)}`; }
  } catch (e) { if (e !== 0) kq.loi = che((e as Error)?.message || String(e)).slice(0, 160); }
  await rpc("_fn_b3_gui_xong", { p_ids: ids, p: kq }); return kq;   // đã nhắn tin tóm tắt mà tệp hỏng thì không tự gửi lại, tránh nhắn trùng
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors }); if (req.method !== "POST") return tra({ ok: false }, 405);
  let b: any = {}; try { b = await req.json(); } catch { /* */ } const khoa = req.headers.get("x-bcai-khoa") || "", id = Number(b.id) || 0;
  try {
    if (khoa) { if ((await rpc("_fn_bcai_khoa_dung", { p_khoa: khoa })) !== true) return tra({ ok: false }, 401); if (b.viec === "gui") return tra(await gui((b.ids || []).map(Number).filter(Boolean), b.thu === true)); return tra({ ok: true, id, ...(await ve(id)) }); }
    if (!id || !/^[0-9a-f-]{36}$/i.test(String(b.token || ""))) return tra({ ok: false, loi: "Phiên đăng nhập không hợp lệ" }, 401);
    let q: any; try { q = await rpc("_fn_b3_quyen", { p_token: b.token, p_id: id }); } catch (e) { return tra({ ok: false, loi: String((e as Error).message).slice(0, 200) }, 403); }
    const ten = tenTep(q.kv, q.ngay, q.kieu, q.tu), r = await fetch(`${SB_URL}/storage/v1/object/sign/${KHO}/${q.duong}`, { method: "POST", headers: { ...AUTH, "Content-Type": "application/json" }, body: JSON.stringify({ expiresIn: 600 }) }), j = await r.json().catch(() => ({})); if (!r.ok || !j.signedURL) throw new Error("Không tạo được đường tải");
    return tra({ ok: true, url: `${SB_URL}/storage/v1${j.signedURL}${b.xem ? "" : `&download=${encodeURIComponent(ten)}`}`, ten });
  } catch (e) { const m = che((e as Error)?.message || String(e)).slice(0, 300); console.error("bc-b3", id, m); if (khoa && id) await rpc("_fn_b3_loi", { p_id: id, p_loi: m }).catch(() => {}); return tra({ ok: false, loi: m }, 500); }
});
