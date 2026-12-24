// NS FLOW — Edge Function: pt-ai-do  (BỘ ĐO MÔ HÌNH AI: khóa nào dùng được mô hình nào, mức suy nghĩ, tốc độ, chất lượng)
// Chỉ cơ sở dữ liệu gọi được: đầu x-bcai-khoa (Vault, kiểm bằng _fn_bcai_khoa_dung). DEPLOY: verify_jwt = false.
//   { viec:'do',  lo, thu:[{ ten, khoa, body }], song }                     gửi nguyên thân lời gọi, lưu loại khối / lượng dùng / lỗi
//   { viec:'de',  lo, cau_hinh:[{ ten, khoa, body }], ds:[mã đề], lan, song } chạy bộ đề (bảng ai_do_de) trên từng cấu hình, lưu câu trả lời
//   { viec:'vong', lo, thu:[{ ten, khoa, body, tra:'nguyen'|'bo'|'sua' }] }  hai lượt có công cụ: trả lại khối suy nghĩ nguyên vẹn / bỏ / sửa
// Trả 202 ngay, chạy nền, kết quả vào bảng ai_do. Không in khóa; mọi thông báo lỗi đều qua che(). Lượng dùng ghi riêng người 'AI_DO'.
type J = Record<string, any>;   // eslint-disable-line @typescript-eslint/no-explicit-any
const U = Deno.env.get("SUPABASE_URL") || "", S = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const che = (s: unknown) => String(s ?? "").replace(/sk-[A-Za-z0-9_-]{8,}/g, "sk-***");
const tra = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json" } });
async function rpc(fn: string, a: unknown): Promise<any> {   // eslint-disable-line @typescript-eslint/no-explicit-any
  const h: Record<string, string> = { "Content-Type": "application/json", apikey: S, "Content-Profile": "chiahang", "Accept-Profile": "chiahang" };
  if (!S.startsWith("sb_")) h.Authorization = "Bearer " + S;
  const r = await fetch(`${U}/rest/v1/rpc/${fn}`, { method: "POST", headers: h, body: JSON.stringify(a), signal: AbortSignal.timeout(30000) });
  const t = await r.text(); if (!r.ok) throw new Error(`${fn} ${r.status} ${t.slice(0, 200)}`);
  return t ? JSON.parse(t) : null;
}
const SINH = Date.now();
let KHOA: J[] = [];   // mỗi khoá đi kèm đúng địa chỉ của nó; khoá chính hãng mà địa chỉ không phải anthropic.com thì bỏ
async function napKhoa() { KHOA = ((await rpc("fn_ai_khoa_ds2", { p_viec: "bao_cao" })) || []).filter((k: J) => k.khoa && /^https:\/\//.test(k.url || "") && (!k.chinh_hang || new URL(k.url).hostname === "api.anthropic.com")); }

// một lời gọi, đọc theo dòng để không bị cắt khi suy nghĩ lâu; đo lúc có chữ đầu tiên
async function goi(tenKhoa: string, body: J, ms: number, beta = ""): Promise<J> {
  const k = KHOA.find((x) => x.ten === tenKhoa), t0 = Date.now(), giay = () => +((Date.now() - t0) / 1000).toFixed(1);
  if (!k) return { http: 0, loi: "chưa có khóa " + tenKhoa };
  try {
    const r = await fetch(String(k.url).replace(/\/+$/, "") + "/v1/messages", { method: "POST", signal: AbortSignal.timeout(ms),
      headers: { "Content-Type": "application/json", "x-api-key": k.khoa, "anthropic-version": "2023-06-01", ...(beta ? { "anthropic-beta": beta } : {}) }, body: JSON.stringify({ stream: true, ...body }) });
    const dau: J = {}; r.headers.forEach((v, n) => { if (/server|via|model|request-id|anthropic|x-powered|cf-ray|ratelimit/i.test(n)) dau[n] = v.slice(0, 60); });
    if (!r.ok) return { http: r.status, giay: giay(), loi: che(await r.text()).replace(/\s+/g, " ").slice(0, 400), dau };
    if (!(r.headers.get("content-type") || "").includes("event-stream")) {
      const j = JSON.parse(await r.text()); return { http: 200, giay: giay(), mh: j.model, ma: String(j.id || "").slice(0, 14), khoi: j.content || [], dung: j.stop_reason, u: j.usage, dau };
    }
    const khoi: J[] = [], tho: Record<number, string> = {}; let u: J = {}, dung = "", mh = "", ma = "", dem = "", chuDau = 0, nghiDau = 0, loi = "";
    const d = new TextDecoder(), rd = r.body!.getReader();
    while (true) {
      const { done, value } = await rd.read(); if (done) break; dem += d.decode(value, { stream: true }); let i: number;
      while ((i = dem.indexOf("\n")) >= 0) {
        const dong = dem.slice(0, i).trim(); dem = dem.slice(i + 1); if (!dong.startsWith("data:")) continue;
        let e: J; try { e = JSON.parse(dong.slice(5)); } catch { continue; }
        if (e.type === "message_start") { u = { ...(e.message?.usage || {}) }; mh = String(e.message?.model || ""); ma = String(e.message?.id || "").slice(0, 14); }
        else if (e.type === "content_block_start") { khoi[e.index] = { ...e.content_block }; if (e.content_block?.type === "tool_use") { tho[e.index] = ""; khoi[e.index].input = {}; } if (/thinking/.test(e.content_block?.type) && !nghiDau) nghiDau = giay(); }
        else if (e.type === "content_block_delta") {
          const b = khoi[e.index] || (khoi[e.index] = { type: "text", text: "" }), x = e.delta || {};
          if (x.type === "text_delta") { if (!chuDau) chuDau = giay(); b.text = (b.text || "") + x.text; }
          else if (x.type === "input_json_delta") { if (!chuDau) chuDau = giay(); tho[e.index] = (tho[e.index] || "") + (x.partial_json || ""); }
          else if (x.type === "thinking_delta") b.thinking = (b.thinking || "") + x.thinking;
          else if (x.type === "signature_delta") b.signature = (b.signature || "") + x.signature;
        } else if (e.type === "message_delta") { dung = e.delta?.stop_reason || dung; u = { ...u, ...(e.usage || {}) }; }
        else if (e.type === "error") loi = che(JSON.stringify(e.error)).slice(0, 200);
      }
    }
    for (const i of Object.keys(tho)) { try { khoi[+i].input = JSON.parse(tho[+i] || "{}"); } catch { khoi[+i].hong = true; } }
    return { http: 200, giay: giay(), chu_dau: chuDau, nghi_dau: nghiDau, mh, ma, khoi: khoi.filter(Boolean), dung, u, dau, ...(loi ? { loi } : {}) };
  } catch (e) { return { http: 0, giay: giay(), loi: che((e as Error)?.message).slice(0, 200) }; }
}
// bỏ chữ suy nghĩ và chữ ký khi lưu, chỉ giữ độ dài
const gon = (k: J) => { const { khoi, ...x } = k, ds: J[] = khoi || []; return { ...x, khoi: ds.map((b) => ({ loai: b.type, dai: String(b.text ?? b.thinking ?? JSON.stringify(b.input ?? "")).length, ...(b.signature ? { ky: String(b.signature).length } : {}) })),
  chu: ds.filter((b) => b.type === "text").map((b) => b.text).join("\n") || undefined, cc: ds.filter((b) => b.type === "tool_use").map((b) => ({ ten: b.name, vao: b.input })) }; };
async function luu(lo: string, ten: string, de: string | null, lan: number, cfg: J, kq: J) {
  await rpc("_fn_ai_do_luu", { p: { lo, ten, de, lan, cfg, kq: gon(kq) } });
  const u = kq.u || {}, a = u.input_tokens || 0, b = (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0);
  if (kq.http === 200) await rpc("fn_ai_bd_token", { p_nguoi: "AI_DO", p_mo_hinh: cfg.model || "?", p_vao: a > b ? a : a + b, p_ra: u.output_tokens || 0 }).catch(() => {});
}
async function song(ds: (() => Promise<void>)[], n: number) {
  let i = 0; await Promise.all(Array.from({ length: Math.max(1, Math.min(n, 10)) }, async () => { while (i < ds.length) { const f = ds[i++]; if (Date.now() - SINH > 330000) return; await f().catch((e) => console.error("pt-ai-do", che((e as Error)?.message).slice(0, 200))); } }));
}
const hanGoi = () => Math.max(20000, 385000 - (Date.now() - SINH));

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return tra({ ok: false }, 405);
  if ((await rpc("_fn_bcai_khoa_dung", { p_khoa: req.headers.get("x-bcai-khoa") || "" }).catch(() => false)) !== true) return tra({ ok: false }, 403);
  const b: J = await req.json().catch(() => ({})), lo = String(b.lo || "").slice(0, 40); if (!lo) return tra({ ok: false, loi: "Thiếu lo" }, 400);
  await napKhoa();
  const viec: (() => Promise<void>)[] = [];
  if (b.viec === "do") for (const t of (b.thu || []) as J[]) viec.push(async () => { await luu(lo, t.ten, null, 1, { khoa: t.khoa, ...(t.body || {}), messages: undefined }, await goi(t.khoa, t.body || {}, hanGoi(), t.beta)); });
  if (b.viec === "de") {
    const de: J[] = (await rpc("_fn_ai_do_de", { p_ds: b.ds || null })) || [];
    for (let l = 1; l <= (Number(b.lan) || 1); l++) for (const d of de) for (const c of (b.cau_hinh || []) as J[]) viec.push(async () => {
      const sys = [d.sys, c.them_sys].filter(Boolean).join("\n\n"), body = { ...c.body, ...(sys ? { system: sys } : {}), messages: [{ role: "user", content: d.de }] };
      let k = await goi(c.khoa, body, hanGoi()); if (k.http === 429 || k.http >= 500 || k.http === 0 || (k.http === 403 && /rate.?limit/i.test(k.loi || ""))) { await new Promise((r) => setTimeout(r, k.http === 403 ? 25000 : 6000)); k = await goi(c.khoa, body, hanGoi()); }
      await luu(lo, c.ten, d.ma, (Number(b.lan_tu) || 0) + l, { khoa: c.khoa, ...c.body }, k);
    });
  }
  if (b.viec === "vong") for (const t of (b.thu || []) as J[]) viec.push(async () => {
    const k1 = await goi(t.khoa, t.body, hanGoi()); await luu(lo, t.ten + "#1", null, 1, { khoa: t.khoa, ...t.body, messages: undefined, tools: undefined }, k1);
    const cc = (k1.khoi || []).filter((x: J) => x.type === "tool_use"); if (!cc.length) return;
    let tl: J[] = k1.khoi; if (t.tra === "bo") tl = tl.filter((x) => !/thinking/.test(x.type)); if (t.tra === "sua") tl = tl.map((x) => (x.signature ? { ...x, signature: "AAAA" + String(x.signature).slice(4) } : x));
    const msgs = [...t.body.messages, { role: "assistant", content: tl }, { role: "user", content: cc.map((x: J) => ({ type: "tool_result", tool_use_id: x.id, content: t.kq || "5" })) }];
    await luu(lo, t.ten + "#2", null, 1, { khoa: t.khoa, ...t.body, messages: undefined, tools: undefined }, await goi(t.khoa_2 || t.khoa, { ...t.body, ...(t.body_2 || {}), messages: msgs }, hanGoi()));
  });
  const w = song(viec, Number(b.song) || 4), er = (globalThis as J).EdgeRuntime; if (er?.waitUntil) er.waitUntil(w); else await w;
  return tra({ ok: true, so: viec.length }, 202);
});
