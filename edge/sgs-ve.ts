// NS FLOW — Edge Function: sgs-ve  (máy vẽ biểu đồ PNG cho AI giám sát Sale cửa hàng · SQL 381)
// Nhận { ve: 1..4, d, chuoi, cfg } + đầu x-sgs-khoa (khoá nội bộ Vault 'sgs_bi_mat') -> trả ảnh PNG.
// Vẽ SVG (edge/sgs-bieu-do.ts) -> PNG bằng resvg-wasm + phông Be Vietnam Pro, nét gấp ~2 lần (cạnh dài tối đa 2560px).
// Tách khỏi ai-giam-sat để giới hạn CPU của việc vẽ không làm dừng hàm điều phối.

import * as B from "./sgs-bieu-do.ts";

type J = Record<string, any>;   // eslint-disable-line @typescript-eslint/no-explicit-any
const tra = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json" } });
const SB_URL = Deno.env.get("SUPABASE_URL") || "";
const SB_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
let khoaDung = { v: "", luc: 0 };
async function kiemKhoa(k: string): Promise<boolean> {
  if (!k) return false;
  if (khoaDung.v && khoaDung.v === k && Date.now() - khoaDung.luc < 600000) return true;
  const r = await fetch(`${SB_URL}/rest/v1/rpc/_fn_sgs_khoa_dung`, { method: "POST",
    headers: { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, "Content-Type": "application/json", "Content-Profile": "chiahang", "Accept-Profile": "chiahang" },
    body: JSON.stringify({ p_khoa: k }) });
  const ok = r.ok && (await r.json().catch(() => false)) === true;
  if (ok) khoaDung = { v: k, luc: Date.now() };
  return ok;
}

let san: Promise<{ Resvg: any; fonts: Uint8Array[] }> | null = null;   // eslint-disable-line @typescript-eslint/no-explicit-any
const PHONG = ["Regular", "SemiBold", "Bold"].map((w) => `https://raw.githubusercontent.com/google/fonts/main/ofl/bevietnampro/BeVietnamPro-${w}.ttf`);
const WASM = "https://cdn.jsdelivr.net/npm/@resvg/resvg-wasm@2.6.2/index_bg.wasm";
function chuanBi() {
  if (!san) {
    san = (async () => {
      // index.ts của hàm (bản triển khai) nạp sẵn npm:@resvg/resvg-wasm vào globalThis.__resvg (mô-đun từ xa không tự nạp npm)
      const ten = "npm:" + "@resvg/resvg-wasm@2.6.2";
      const mod = (globalThis as J).__resvg || await import(ten);
      const tai = (u: string) => fetch(u, { signal: AbortSignal.timeout(20000) }).then((r) => { if (!r.ok) throw new Error("tải " + u.split("/").pop() + " " + r.status); return r.arrayBuffer(); });
      const [w, ...fs] = await Promise.all([tai(WASM), ...PHONG.map(tai)]);
      await mod.initWasm(w);
      return { Resvg: mod.Resvg, fonts: fs.map((b) => new Uint8Array(b)) };
    })();
    san.catch(() => { san = null; });
  }
  return san;
}
async function sangPng(svg: string): Promise<Uint8Array> {
  const { Resvg, fonts } = await chuanBi();
  // NEW - 381g: vẽ nét gấp ~2 lần (cạnh dài tối đa 2560px = mức ảnh HD lớn nhất Telegram giữ lại) để chữ không mờ
  const m = svg.match(/<svg[^>]*\swidth="(\d+)"[^>]*\sheight="(\d+)"/);
  const canh = m ? Math.max(Number(m[1]), Number(m[2])) : 1280;
  const zoom = Math.max(1, Math.min(2, 2560 / canh));
  const r = new Resvg(svg, { font: { fontBuffers: fonts, defaultFontFamily: "Be Vietnam Pro", loadSystemFonts: false }, fitTo: { mode: "zoom", value: zoom } });
  const png = r.render().asPng();
  try { r.free?.(); } catch { /* */ }
  return png;
}
function svgCua(ve: number, d: J, chuoi: J[], cfg: J): string {
  if (ve === 1) return B.veTongQuan(d, cfg);
  if (ve === 2) return B.veXuHuong(d, chuoi);
  if (ve === 3) return B.veKhuVuc(d);
  return B.veMaBanChay(d);
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return tra({ ok: false }, 405);
  if (!(await kiemKhoa(req.headers.get("x-sgs-khoa") || "").catch(() => false))) return tra({ ok: false }, 401);
  let body: J = {};
  try { body = await req.json(); } catch { /* */ }
  try {
    const png = await sangPng(svgCua(Number(body.ve), body.d || {}, body.chuoi || [], body.cfg || {}));
    return new Response(png as unknown as BodyInit, { headers: { "Content-Type": "image/png" } });
  } catch (e) { return tra({ ok: false, loi: String((e as Error)?.message || e).slice(0, 300) }, 500); }
});
