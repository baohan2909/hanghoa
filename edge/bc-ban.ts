// NS FLOW — Edge Function: bc-ban (NEW - 3.267.0, SQL 479): vẽ hình BÀN LÀM VIỆC của một khu vực trong một ngày, gửi nhóm lúc 0 giờ.
//   Máy chủ gọi {id} + đầu x-bcai-khoa → lấy số bc_hinh.goi, vẽ SVG (src/lib/ban-anh/veBan.js) → PNG (resvg) → kho riêng tư `pt-bao-cao-ai` → ghi bc_hinh.
//   Mỗi lần gọi chỉ vẽ MỘT hình (máy vẽ giới hạn khoảng 2 giây xử lý); vẽ hỏng lần đầu thì lần sau vẽ nhỏ lại 80%.
// TRIỂN KHAI: node edge/dong-goi-ban.mjs (gói veBan.js thành một tệp) → triển khai index.ts + veban.js, verify_jwt = false (tự xác thực bằng khóa nội bộ).
// deno-lint-ignore-file no-explicit-any
import { initWasm, Resvg } from "npm:@resvg/resvg-wasm@2.6.2";
// @ts-ignore: lõi JS thuần đã gói sẵn
import { veBan } from "./veban.js";

const SB_URL = Deno.env.get("SUPABASE_URL") || "", SB_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "", KHO = "pt-bao-cao-ai", AUTH = { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` };
const tra = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json" } }), nghi = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
async function rpc(fn: string, body: unknown): Promise<any> {
  for (let l = 0; ; l++) {
    const r = await fetch(`${SB_URL}/rest/v1/rpc/${fn}`, { method: "POST", headers: { ...AUTH, "Content-Type": "application/json", "Content-Profile": "chiahang", "Accept-Profile": "chiahang" }, body: JSON.stringify(body) }).catch(() => null);
    if (!r || (r.status >= 502 && r.status <= 524)) { if (l >= 3) throw new Error("Cổng dữ liệu bận"); await nghi(1000 + l * 700); continue; }
    const t = await r.text(); let j: any = null; try { j = t ? JSON.parse(t) : null; } catch { /* */ } if (r.status >= 300) throw new Error(j?.message || t.slice(0, 200)); return j;
  }
}
let san: Promise<Uint8Array[]> | null = null;
function chuanBi() {
  if (!san) { san = (async () => {
    const tai = async (ds: string[]) => { for (const u of ds) { try { const r = await fetch(u, { signal: AbortSignal.timeout(15000) }), b = new Uint8Array(await r.arrayBuffer()); if (r.ok && b.length > 20000) return b; } catch { /* nguồn sau */ } } throw new Error("Không tải được " + ds[0].split("/").pop()); };
    const [w, ...f] = await Promise.all([tai(["https://cdn.jsdelivr.net/npm/@resvg/resvg-wasm@2.6.2/index_bg.wasm", "https://unpkg.com/@resvg/resvg-wasm@2.6.2/index_bg.wasm"]), ...["Medium", "SemiBold", "Bold"].map((k) => tai([`https://dphh.nonson.vn/fonts/BeVietnamPro-${k}.ttf`, `https://raw.githubusercontent.com/google/fonts/main/ofl/bevietnampro/BeVietnamPro-${k}.ttf`]))]);
    await initWasm(w); return f; })(); san.catch(() => { san = null; }); }
  return san;
}
Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return tra({ ok: false }, 405);
  let b: any = {}; try { b = await req.json(); } catch { /* */ } const id = Number(b.id) || 0;
  if (!id || (await rpc("_fn_bcai_khoa_dung", { p_khoa: req.headers.get("x-bcai-khoa") || "" }).catch(() => false)) !== true) return tra({ ok: false }, 401);
  try {
    const [d, phong] = await Promise.all([rpc("_fn_hinh_lay", { p_id: id }), chuanBi()]); if (!d?.goi) throw new Error("Chưa có số liệu bàn");
    const t0 = performance.now(), luc = new Date(Date.now() + 7 * 36e5).toISOString(), x = veBan(d.goi, d.kv, `lập lúc ${luc.slice(11, 16)} ngày ${luc.slice(8, 10)}/${luc.slice(5, 7)}`);
    const nho = Number(d.lan) >= 2 ? 0.8 : 1, r = new Resvg(x.svg, { ...(nho < 1 ? { fitTo: { mode: "zoom", value: nho } } : {}), font: { fontBuffers: phong, defaultFontFamily: "Be Vietnam Pro", loadSystemFonts: false } } as any), png = r.render().asPng(); try { r.free?.(); } catch { /* */ }
    const duong = `ban/${d.kv}/${String(d.ngay).slice(0, 7)}/${d.ngay}-${id}.png`, s = await fetch(`${SB_URL}/storage/v1/object/${KHO}/${duong}`, { method: "POST", headers: { ...AUTH, "Content-Type": "image/png", "x-upsert": "true" }, body: png as unknown as BodyInit });
    if (!s.ok) throw new Error("Không lưu được hình: " + (await s.text()).slice(0, 160));
    await rpc("_fn_hinh_xong", { p_id: id, p: { duong, byte: png.length, rong: Math.round(x.rong * nho), cao: Math.round(x.cao * nho) } }); return tra({ ok: true, id, byte: png.length, ms: Math.round(performance.now() - t0) });
  } catch (e) { const m = String((e as Error)?.message || e).slice(0, 300); console.error("bc-ban", id, m); await rpc("_fn_hinh_loi", { p_id: id, p_loi: m }).catch(() => {}); return tra({ ok: false, loi: m }, 500); }
});
