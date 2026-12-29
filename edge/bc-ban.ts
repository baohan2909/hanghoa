// NS FLOW — Edge Function: bc-ban (NEW - 3.267.0, SQL 479): làm tờ BÀN LÀM VIỆC của một khu vực (một ngày hoặc một khoảng ngày) và hình biểu đồ của trợ lý Zalo.
//   Máy chủ gọi {id} + đầu x-bcai-khoa → lấy số bc_hinh.goi → kho riêng tư `pt-bao-cao-ai` → ghi bc_hinh. Mỗi lần gọi chỉ làm MỘT tệp (máy giới hạn khoảng 2 giây xử lý).
//   NEW - 3.270.0 (SQL 484): loai 'ban' → tệp PDF A4 đúng như bản in trong app (docBan, pdfmake) thay cho hình PNG · loai 've' → hình PNG biểu đồ, bảng xếp hạng (veHinh, resvg); hỏng lần đầu thì lần sau vẽ nhỏ lại 80%.
// TRIỂN KHAI: node edge/dong-goi-ban.mjs (gói src/lib/ban-anh/loi.js thành một tệp) → triển khai index.ts + loi.js, verify_jwt = false (tự xác thực bằng khóa nội bộ).
// deno-lint-ignore-file no-explicit-any
import { Buffer } from "node:buffer";
// @ts-ignore: lõi JS thuần đã gói sẵn
import { docBan, docSo, veHinh } from "./loi.js";

const SB_URL = Deno.env.get("SUPABASE_URL") || "", SB_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "", KHO = "pt-bao-cao-ai", AUTH = { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` };
const tra = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json" } }), nghi = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
async function rpc(fn: string, body: unknown): Promise<any> {
  for (let l = 0; ; l++) {
    const r = await fetch(`${SB_URL}/rest/v1/rpc/${fn}`, { method: "POST", headers: { ...AUTH, "Content-Type": "application/json", "Content-Profile": "chiahang", "Accept-Profile": "chiahang" }, body: JSON.stringify(body) }).catch(() => null);
    if (!r || (r.status >= 502 && r.status <= 524)) { if (l >= 3) throw new Error("Cổng dữ liệu bận"); await nghi(1000 + l * 700); continue; }
    const t = await r.text(); let j: any = null; try { j = t ? JSON.parse(t) : null; } catch { /* */ } if (r.status >= 300) throw new Error(j?.message || t.slice(0, 200)); return j;
  }
}
const tai = async (ds: string[]) => { for (const u of ds) { try { const r = await fetch(u, { signal: AbortSignal.timeout(15000) }), b = new Uint8Array(await r.arrayBuffer()); if (r.ok && b.length > 20000) return b; } catch { /* nguồn sau */ } } throw new Error("Không tải được " + ds[0].split("/").pop()); };
const nho = new Map<string, Promise<any>>(), mot = (k: string, f: () => Promise<any>) => { if (!nho.has(k)) { const p = f(); nho.set(k, p); p.catch(() => nho.delete(k)); } return nho.get(k)!; };
const phong = (k: string): Promise<Uint8Array> => mot("f" + k, () => tai([`https://dphh.nonson.vn/fonts/BeVietnamPro-${k}.ttf`, `https://raw.githubusercontent.com/google/fonts/main/ofl/bevietnampro/BeVietnamPro-${k}.ttf`]));
async function lamPdf(d: any): Promise<{ byte: Uint8Array; rong: number; cao: number }> {
  const [M, ...F] = await Promise.all([mot("pdf", () => import("npm:pdfmake@0.2.23/src/printer.js")), ...["Regular", "Bold", "Medium", "SemiBold"].map((k) => phong(k).then((b) => Buffer.from(b)))]), l = new Date(Date.now() + 7 * 36e5).toISOString();
  const ds = docSo(d.goi).filter((b: any) => b.kv === d.kv); if (!ds.length) throw new Error("Bàn không có cửa hàng nào");
  const doc = new M.default({ BVP: { normal: F[0], bold: F[1], italics: F[2], bolditalics: F[3] } }).createPdfKitDocument(docBan({ ds, d: d.goi, nguoi: "", luc: `${l.slice(11, 16)} ${l.slice(8, 10)}/${l.slice(5, 7)}/${l.slice(0, 4)}` })), m: Uint8Array[] = [];
  await new Promise<void>((ok, hong) => { doc.on("data", (c: Uint8Array) => m.push(c)); doc.on("end", () => ok()); doc.on("error", hong); doc.end(); }); return { byte: Buffer.concat(m), rong: 595, cao: 842 };
}
async function lamHinh(d: any): Promise<{ byte: Uint8Array; rong: number; cao: number }> {
  const [R, ...F] = await Promise.all([mot("ve", async () => { const m = await import("npm:@resvg/resvg-wasm@2.6.2"); await m.initWasm(await tai(["https://cdn.jsdelivr.net/npm/@resvg/resvg-wasm@2.6.2/index_bg.wasm", "https://unpkg.com/@resvg/resvg-wasm@2.6.2/index_bg.wasm"])); return m.Resvg; }), ...["Medium", "SemiBold", "Bold"].map(phong)]);
  const x = veHinh(d.goi, d.anh || {}), k = Number(d.lan) >= 2 ? 0.8 : 1, r = new R(x.svg, { ...(k < 1 ? { fitTo: { mode: "zoom", value: k } } : {}), font: { fontBuffers: F, defaultFontFamily: "Be Vietnam Pro", loadSystemFonts: false } }), byte = r.render().asPng(); try { r.free?.(); } catch { /* */ }
  return { byte, rong: Math.round(x.rong * k), cao: Math.round(x.cao * k) };
}
Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return tra({ ok: false }, 405);
  let b: any = {}; try { b = await req.json(); } catch { /* */ } const id = Number(b.id) || 0;
  if (!id || (await rpc("_fn_bcai_khoa_dung", { p_khoa: req.headers.get("x-bcai-khoa") || "" }).catch(() => false)) !== true) return tra({ ok: false }, 401);
  try {
    const d = await rpc("_fn_hinh_lay", { p_id: id }); if (!d?.goi) throw new Error("Chưa có số liệu để vẽ");
    const t0 = performance.now(), ve = d.loai === "ve", x = ve ? await lamHinh(d) : await lamPdf(d);
    const duong = `${d.loai}/${d.kv}/${String(d.ngay).slice(0, 7)}/${d.ngay}-${id}.${ve ? "png" : "pdf"}`, s = await fetch(`${SB_URL}/storage/v1/object/${KHO}/${duong}`, { method: "POST", headers: { ...AUTH, "Content-Type": ve ? "image/png" : "application/pdf", "x-upsert": "true" }, body: x.byte as unknown as BodyInit });
    if (!s.ok) throw new Error("Không lưu được tệp: " + (await s.text()).slice(0, 160));
    await rpc("_fn_hinh_xong", { p_id: id, p: { duong, byte: x.byte.length, rong: x.rong, cao: x.cao } }); return tra({ ok: true, id, byte: x.byte.length, ms: Math.round(performance.now() - t0) });
  } catch (e) { const m = String((e as Error)?.message || e).slice(0, 300); console.error("bc-ban", id, m); await rpc("_fn_hinh_loi", { p_id: id, p_loi: m }).catch(() => {}); return tra({ ok: false, loi: m }, 500); }
});
