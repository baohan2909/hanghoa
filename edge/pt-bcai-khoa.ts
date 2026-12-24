// NS FLOW — Edge Function pt-bcai · phần CHẠM TỚI KHÓA: khóa máy chủ, khóa AI, khóa bot, kho tệp (SQL 406)
// Mọi khóa đọc từ môi trường / Vault lúc chạy, không ghi trong mã, không in ra log (che() xóa khóa khỏi mọi thông báo lỗi).
export type J = Record<string, any>;   // eslint-disable-line @typescript-eslint/no-explicit-any
const U = Deno.env.get("SUPABASE_URL") || "", S = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
export const che = (s: unknown) => String(s ?? "").replace(/sk-[A-Za-z0-9_-]{8,}/g, "sk-***").replace(/bot\d+:[A-Za-z0-9_-]+/g, "bot***");
export async function rpc(fn: string, a: unknown, ms = 160000): Promise<any> {   // eslint-disable-line @typescript-eslint/no-explicit-any
  const h: Record<string, string> = { "Content-Type": "application/json", apikey: S, "Content-Profile": "chiahang", "Accept-Profile": "chiahang" };
  if (!S.startsWith("sb_")) h.Authorization = "Bearer " + S;
  const r = await fetch(`${U}/rest/v1/rpc/${fn}`, { method: "POST", headers: h, body: JSON.stringify(a), signal: AbortSignal.timeout(ms) });
  const t = await r.text();
  if (!r.ok) throw new Error(`${fn} ${r.status} ${t.slice(0, 200)}`);
  return t ? JSON.parse(t) : null;
}

export class LoiAI extends Error { constructor(m: string, public http = 0, public camMoHinh = false, public cho = 0) { super(m); } }
// số token đọc vào: cổng AI có lúc trả input_tokens đã gồm phần nhớ đệm, có lúc chưa
const tongVao = (u: J) => { const a = u.input_tokens || 0, b = (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0); return a > b ? a : a + b; };
export type Kq = { khoi: J[]; dung: string; mh_tra?: string; vao: number; dem: number; ra: number; mo_hinh: string; ms: number };
function sangOpenAI(b: J): J {
  const ms: J[] = [{ role: "system", content: typeof b.system === "string" ? b.system : (b.system || []).map((x: J) => x.text).join("\n\n") }];
  for (const m of b.messages) {
    const k: J[] = typeof m.content === "string" ? [{ type: "text", text: m.content }] : m.content;
    const chu = k.filter((x) => x.type === "text").map((x) => x.text).join("\n");
    if (m.role === "assistant") {
      const g = k.filter((x) => x.type === "tool_use").map((x) => ({ id: x.id, type: "function", function: { name: x.name, arguments: JSON.stringify(x.input ?? {}) } }));
      ms.push({ role: "assistant", content: chu || null, ...(g.length ? { tool_calls: g } : {}) });
    } else {
      k.filter((x) => x.type === "tool_result").forEach((x) => ms.push({ role: "tool", tool_call_id: x.tool_use_id, content: typeof x.content === "string" ? x.content : JSON.stringify(x.content) }));
      if (chu) ms.push({ role: "user", content: chu });
    }
  }
  const tc = b.tool_choice;
  return { model: b.model, max_tokens: b.max_tokens, messages: ms, ...(b.tools?.length ? { tools: b.tools.map((t: J) => ({ type: "function", function: { name: t.name, description: t.description, parameters: t.input_schema } })) } : {}),
    ...(tc ? { tool_choice: tc.type === "tool" ? { type: "function", function: { name: tc.name } } : tc.type === "any" ? "required" : "auto" } : {}) };
}
export async function goiMot(ai: J, khoa: string, body: J, ms: number): Promise<Kq> {
  const url = String(ai.url || "https://api.fableaiapi.com").replace(/\/+$/, ""), t0 = Date.now(), oa = ai.kieu === "openai";
  let r: Response;
  try {
    r = await fetch(url + (oa ? "/v1/chat/completions" : "/v1/messages"), { method: "POST", signal: AbortSignal.timeout(ms),
      headers: oa ? { "Content-Type": "application/json", Authorization: "Bearer " + khoa } : { "Content-Type": "application/json", "x-api-key": khoa, "anthropic-version": "2023-06-01" },
      body: JSON.stringify(oa ? sangOpenAI(body) : { ...body, stream: true }) });
  } catch (e) { throw new LoiAI("Không kết nối được cổng AI: " + che((e as Error)?.message).slice(0, 120)); }
  if (!r.ok) {
    const t = (await r.text()).replace(/\s+/g, " ").slice(0, 240);
    throw new LoiAI(`Cổng AI ${r.status}: ${che(t)}`, r.status, r.status === 403 && /not allowed|model/i.test(t) || r.status === 404, Number(r.headers.get("retry-after") || 0) * 1000);
  }
  if (oa || !(r.headers.get("content-type") || "").includes("event-stream")) {
    const j = JSON.parse(await r.text()), u = j.usage || {};
    if (oa) {
      const m = j.choices?.[0]?.message || {}, k: J[] = m.content ? [{ type: "text", text: String(m.content) }] : [];
      (m.tool_calls || []).forEach((x: J) => { let i = {}; try { i = JSON.parse(x.function?.arguments || "{}"); } catch { /* */ } k.push({ type: "tool_use", id: x.id, name: x.function?.name, input: i }); });
      return { khoi: k, dung: j.choices?.[0]?.finish_reason || "", vao: u.prompt_tokens || 0, dem: u.prompt_tokens_details?.cached_tokens || 0, ra: u.completion_tokens || 0, mo_hinh: body.model, ms: Date.now() - t0 };
    }
    return { khoi: j.content || [], dung: j.stop_reason || "", vao: tongVao(u), dem: u.cache_read_input_tokens || 0, ra: u.output_tokens || 0, mo_hinh: body.model, ms: Date.now() - t0 };
  }
  const khoi: J[] = [], tho: Record<number, string> = {}; let u: J = {}, dung = "", dem = "", mhTra = "";
  const d = new TextDecoder(), rd = r.body!.getReader();
  try {
    while (true) {
      const { done, value } = await rd.read(); if (done) break;
      dem += d.decode(value, { stream: true });
      let i: number;
      while ((i = dem.indexOf("\n")) >= 0) {
        const dong = dem.slice(0, i).trim(); dem = dem.slice(i + 1);
        if (!dong.startsWith("data:")) continue;
        let e: J; try { e = JSON.parse(dong.slice(5)); } catch { continue; }
        if (e.type === "message_start") { u = { ...(e.message?.usage || {}) }; mhTra = String(e.message?.model || ""); }
        else if (e.type === "content_block_start") { khoi[e.index] = { ...e.content_block }; if (e.content_block?.type === "tool_use") { tho[e.index] = ""; khoi[e.index].input = {}; } }
        else if (e.type === "content_block_delta") {
          const k = khoi[e.index] || (khoi[e.index] = { type: "text", text: "" }), x = e.delta || {};
          if (x.type === "text_delta") k.text = (k.text || "") + x.text;
          else if (x.type === "input_json_delta") tho[e.index] = (tho[e.index] || "") + (x.partial_json || "");
          else if (x.type === "thinking_delta") k.thinking = (k.thinking || "") + x.thinking;
          else if (x.type === "signature_delta") k.signature = (k.signature || "") + x.signature;
        } else if (e.type === "message_delta") { dung = e.delta?.stop_reason || dung; u = { ...u, ...(e.usage || {}) }; }
        else if (e.type === "error") throw new LoiAI("Cổng AI ngắt giữa chừng: " + che(e.error?.message).slice(0, 160), e.error?.type === "overloaded_error" ? 529 : 500);
      }
    }
  } catch (e) { if (e instanceof LoiAI) throw e; throw new LoiAI("Mất kết nối cổng AI giữa chừng: " + che((e as Error)?.message).slice(0, 120)); }
  for (const i of Object.keys(tho)) { try { khoi[+i].input = JSON.parse(tho[+i] || "{}"); } catch { khoi[+i].input = {}; khoi[+i].hong = true; } }
  if (!dung) throw new LoiAI("Cổng AI trả lời chưa trọn vẹn");
  return { khoi: khoi.filter(Boolean), dung, mh_tra: mhTra, vao: tongVao(u), dem: u.cache_read_input_tokens || 0, ra: u.output_tokens || 0, mo_hinh: body.model, ms: Date.now() - t0 };
}

// kiểm khóa bằng danh sách mô hình (không tốn token). Danh sách này KHÔNG nói lên mô hình được phép: cái đó xem ai_khoa_tt.dung_mh.
export const xemKhoa = (url: string, khoa: string) => fetch(url + "/v1/models", { headers: { "x-api-key": khoa, Authorization: "Bearer " + khoa, "anthropic-version": "2023-06-01" }, signal: AbortSignal.timeout(20000) });
export async function taiKho(duong: string): Promise<Uint8Array | null> {
  const r = await fetch(`${U}/storage/v1/object/${duong}`, { headers: { apikey: S, ...(S.startsWith("sb_") ? {} : { Authorization: "Bearer " + S }) }, signal: AbortSignal.timeout(60000) });
  return r.ok ? new Uint8Array(await r.arrayBuffer()) : null;
}
export const goiHam = (ham: string, khoa: string, body: unknown, ms: number) => fetch(`${U}/functions/v1/${ham}`, { method: "POST", headers: { "Content-Type": "application/json", "x-bcai-khoa": khoa }, body: JSON.stringify(body), signal: AbortSignal.timeout(ms) });
export const tele = (bot: string, viec: string, body: FormData | J, ms: number) => fetch(`https://api.telegram.org/bot${bot}/${viec}`, body instanceof FormData ? { method: "POST", body, signal: AbortSignal.timeout(ms) } : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(ms) });

// ---------- chọn khóa, đổi khóa, nhớ đệm, ghi lượng dùng ----------
const NGUOI = "PT_BCAI";
export const nghi = (ms: number) => new Promise((r) => setTimeout(r, ms));
export type Ctx = { b: J; ai: J; cfg: J; t0: number; khoa: J[] | null; vao: number; ra: number; dem: number; nhat: J[]; mo_hinh: string; moc: number };
const DEM = { type: "ephemeral" };

export async function dsKhoa(c: Ctx): Promise<J[]> {   // mỗi khóa chỉ được phép một số mô hình (ai_khoa_tt.dung_mh)
  if (c.khoa) return c.khoa;
  let ds: J[] = [];
  try { ds = (await rpc("fn_ai_khoa_ds", {})) || []; } catch { /* bản cũ chưa có danh sách */ }
  if (!ds.length) { const k = await rpc("fn_ai_khoa", {}); if (k) ds = [{ ten: "", khoa: String(k), tot: true }]; }
  if (!ds.length) throw new LoiAI("Chưa có khóa AI");
  const chinh = String(c.ai.mo_hinh || "claude-opus-5-5"), phep = c.b.khoa_mh || {};
  return (c.khoa = ds.map((k) => { const m: string[] = Array.isArray(phep[k.ten]) && phep[k.ten].length ? phep[k.ten] : [chinh]; return { ...k, mh: m.includes(chinh) ? chinh : m[0] }; }));
}
let khongEp = false, khongMuc = false, khongDem = false;   // cổng AI không nhận tham số nào thì nhớ trong phiên máy
// vai: 'chinh' = khóa chạy mô hình đã cài (viết, chốt) · 'phu' = khóa còn lại (nhánh tìm hiểu thứ hai, phản biện độc lập). Khóa này hỏng thì khóa kia làm thay.
export async function goiAI(c: Ctx, viec: string, o: { sys: string; cc?: J[]; msgs: J[]; toi: number; ep?: string; muc?: string; vai?: "chinh" | "phu"; mhCu?: string }): Promise<Kq> {
  const chinh = String(c.ai.mo_hinh || "claude-opus-5-5"); let doi = 0, loi: LoiAI = new LoiAI("AI không trả lời");
  for (let lan = 0; lan < 7; lan++) {
    const con = 385000 - (Date.now() - c.t0); if (con < 25000) break;
    const tat = await dsKhoa(c), song = tat.filter((x) => x.tot && !x.cam), hang = (song.length ? song : tat.filter((x) => x.tot)).sort((a, b) => (o.vai === "phu" ? -1 : 1) * (Number(b.mh === chinh) - Number(a.mh === chinh)));
    if (!hang.length) throw new LoiAI("Mọi khóa AI đều hỏng hoặc hết hạn: " + loi.message, loi.http);
    const k = hang[doi % hang.length], mh = k.mh as string;
    let msgs = o.msgs; if (o.mhCu && o.mhCu !== mh) msgs = msgs.map((m) => (m.role === "assistant" && Array.isArray(m.content) ? { ...m, content: m.content.filter((x: J) => !/thinking/.test(x.type)) } : m));   // đổi mô hình giữa chừng: bỏ phần suy nghĩ của mô hình cũ
    if (!khongDem && c.ai.kieu !== "openai") msgs = msgs.map((m, i) => (i !== msgs.length - 1 || !Array.isArray(m.content) || !m.content.length ? m : { ...m, content: m.content.map((x: J, q: number) => (q === m.content.length - 1 ? { ...x, cache_control: DEM } : x)) }));
    const body: J = { model: mh, max_tokens: o.toi, system: khongDem ? o.sys : [{ type: "text", text: o.sys, cache_control: DEM }], messages: msgs };
    if (o.cc?.length) body.tools = o.cc.map((t, i) => (i === o.cc!.length - 1 && !khongDem ? { ...t, cache_control: DEM } : t));
    if (o.ep && o.cc?.length) body.tool_choice = khongEp || c.cfg.ep === "mem" ? { type: "auto" } : { type: "tool", name: o.ep };   // "mem": để AI được suy nghĩ trước khi nộp, thiếu thì goiCoCauTruc nhắc lại
    if (c.cfg.thinking) body.thinking = c.cfg.thinking;
    if (o.muc && !khongMuc && c.ai.kieu !== "openai") body.output_config = { effort: o.muc };
    try {
      const kq = await goiMot(c.ai, k.khoa, body, Math.min(con - 8000, 300000));
      c.vao += kq.vao; c.ra += kq.ra; c.dem += kq.dem; c.mo_hinh = kq.mo_hinh;
      c.nhat.push({ luc: new Date().toISOString(), viec, mo_hinh: kq.mo_hinh, ...(kq.mh_tra && kq.mh_tra !== kq.mo_hinh ? { cong_tra: kq.mh_tra } : {}), vao: kq.vao, dem: kq.dem, ra: kq.ra, giay: Math.round(kq.ms / 1000), dung: kq.dung, ...(lan ? { lan: lan + 1 } : {}) });
      await rpc("fn_ai_bd_token", { p_nguoi: NGUOI, p_mo_hinh: kq.mo_hinh, p_vao: kq.vao, p_ra: kq.ra }).catch(() => {});
      return kq;
    } catch (e) {
      loi = e instanceof LoiAI ? e : new LoiAI(che((e as Error)?.message));
      c.nhat.push({ luc: new Date().toISOString(), viec, loi: loi.message.slice(0, 160), mo_hinh: mh });
      if (loi.http === 400) {
        if (/tool_choice/i.test(loi.message) && !khongEp) { khongEp = true; continue; }
        if (/output_config|effort/i.test(loi.message) && !khongMuc) { khongMuc = true; continue; }
        if (/cache/i.test(loi.message) && !khongDem) { khongDem = true; continue; }
        throw loi;
      }
      if (loi.camMoHinh) { if (song.length > 1) k.cam = true; else await nghi(4000 * (lan + 1)); continue; }   // 403 "not allowed": không phải khóa hỏng
      if ([401, 402, 403].includes(loi.http)) { k.tot = false; if (k.ten) await rpc("fn_ai_khoa_bao", { p_ten: k.ten, p_ok: false, p_loi: loi.message.slice(0, 180) }).catch(() => {}); continue; }
      if (hang.length > 1 && (loi.http === 429 || lan >= 1)) { doi++; if (loi.http === 429 && lan < hang.length) continue; }
      await nghi(Math.min(40000, Math.max(loi.cho, loi.http === 429 ? 12000 * (lan + 1) : 4000 * (lan + 1))));
    }
  }
  throw loi;
}
export const congCu = (kq: Kq, ten: string) => kq.khoi.find((x) => x.type === "tool_use" && x.name === ten && !x.hong)?.input as J | undefined;
const chuCua = (kq: Kq) => kq.khoi.filter((x) => x.type === "text").map((x) => x.text).join("\n").trim();
function docJson(s: string): J | null { const i = s.indexOf("{"), j = s.lastIndexOf("}"); if (i < 0 || j <= i) return null; try { return JSON.parse(s.slice(i, j + 1)); } catch { return null; } }
// gọi và bắt buộc nhận được kết quả có cấu trúc. kiem(r) trả danh sách lỗi dạng (rỗng = đạt): hỏng thì trả lại đúng lượt đó kèm lỗi, tối đa 3 lần.
// Lần cuối vẫn còn lỗi: nhan(r) = true thì nhận (lỗi nhẹ, máy tự sửa được), không thì báo hỏng.
export async function goiCoCauTruc(c: Ctx, viec: string, o: { sys: string; cc: J[]; msgs: J[]; toi: number; muc?: string; vai?: "chinh" | "phu"; lan?: number }, ten: string, kiem?: (r: J) => string[], nhan?: (r: J) => boolean): Promise<J> {
  let msgs = o.msgs, cuoi: J | null = null, mhCu: string | undefined, vi = ""; const lan = o.lan || 3;
  for (let i = 0; i < lan; i++) {
    const kq = await goiAI(c, i ? `${viec}#${i + 1}` : viec, { ...o, msgs, ep: ten, mhCu }); mhCu = kq.mo_hinh;
    let r = congCu(kq, ten) as J | null | undefined, tuChu = false; if (!r || !Object.keys(r).length) { const j = docJson(chuCua(kq)); r = j && Object.keys(j).length > 1 ? j : null; tuChu = !!r; }
    if (r) { cuoi = r; const loi = kiem ? kiem(r) : []; if (!loi.length) return r; vi = loi.slice(0, 8).join("; "); c.nhat.push({ luc: new Date().toISOString(), viec, tra_lai: vi.slice(0, 400) }); }
    else if (kq.dung === "max_tokens") { o = { ...o, toi: Math.min(o.toi * 2, 32000) }; continue; }
    const cu = kq.khoi.find((x) => x.type === "tool_use" && x.name === ten);
    msgs = r && cu && !tuChu
      ? [...o.msgs, { role: "assistant", content: kq.khoi.filter((x) => x.type !== "text" || x.text).filter((x) => x.type !== "tool_use" || x === cu).map(({ hong: _h, ...x }) => x) }, { role: "user", content: [{ type: "tool_result", tool_use_id: cu.id, is_error: true, content: `Chưa nhận. ${vi}` }, { type: "text", text: "Sửa đúng các điểm trên rồi nộp lại trọn vẹn." }] }]
      : [...o.msgs, { role: "assistant", content: [{ type: "text", text: chuCua(kq).slice(0, 400) || "(chưa nộp)" }] }, { role: "user", content: [{ type: "text", text: `${vi ? "Chưa nhận: " + vi + ". " : ""}Hãy nộp kết quả bằng cách gọi công cụ ${ten}, không trả lời bằng lời.` }] }];
  }
  if (cuoi && (!nhan || nhan(cuoi))) return cuoi;
  throw new LoiAI(`AI không nộp được kết quả ${ten}${vi ? ": " + vi.slice(0, 160) : ""}`);
}

export async function kiemKhoa(): Promise<J[]> {
  const ds: J[] = (await rpc("fn_ai_khoa_ds", {})) || [], cfg = await rpc("_fn_bcai_ai", {}).catch(() => ({})), url = String(cfg?.url || "https://api.fableaiapi.com").replace(/\/+$/, ""), kq: J[] = [];
  for (const k of ds) {
    try {
      const r = await xemKhoa(url, k.khoa), t = await r.text();
      if (r.ok) { let j: J = {}; try { j = JSON.parse(t); } catch { /* */ } const mh = (j.data || j.models || []).map((m: J) => m.id || m.name).filter(Boolean); await rpc("fn_ai_khoa_bao", { p_ten: k.ten, p_ok: true, p_loi: null, p_mo_hinh: mh }); kq.push({ ten: k.ten, tot: true, mo_hinh: mh }); }
      else if ([401, 402, 403].includes(r.status)) { await rpc("fn_ai_khoa_bao", { p_ten: k.ten, p_ok: false, p_loi: `HTTP ${r.status}` }); kq.push({ ten: k.ten, tot: false, http: r.status }); }
      else kq.push({ ten: k.ten, bo_qua: r.status });   // 429 / 5xx: không kết luận khóa hỏng
    } catch (e) { kq.push({ ten: k.ten, bo_qua: che((e as Error).message).slice(0, 80) }); }
  }
  return kq;
}

// lượng AI đã dùng hôm nay (cả đọc lẫn viết) của riêng phần báo cáo
export const daDung = async (): Promise<number> => Number(await rpc("fn_ai_bd_token", { p_nguoi: NGUOI, p_mo_hinh: "", p_vao: 0, p_ra: 0 }).catch(() => 0)) || 0;

// đo cổng AI: cùng một câu hỏi, đổi từng tham số; trả loại khối, lượng dùng thô, tên mô hình cổng tự khai, vài dòng chữ
export async function doCong(thu: J[]): Promise<J[]> {
  const ai = (await rpc("_fn_bcai_ai", {})) || {}, ds: J[] = ((await rpc("fn_ai_khoa_ds", {})) || []).filter((x: J) => x.tot), url = String(ai.url || "https://api.fableaiapi.com").replace(/\/+$/, "");
  return await Promise.all(thu.map(async (t) => {
    const k = ds.find((x) => x.ten === t.khoa) || ds[0], t0 = Date.now(), body = { model: ai.khoa_mh?.[k.ten]?.[0] || ai.mo_hinh, max_tokens: 3000, ...t.body };
    try {
      const r = await fetch(url + "/v1/messages", { method: "POST", signal: AbortSignal.timeout(120000), headers: { "Content-Type": "application/json", "x-api-key": k.khoa, "anthropic-version": "2023-06-01" }, body: JSON.stringify(body) }), s = await r.text();
      let j: J = {}; try { j = JSON.parse(s); } catch { /* */ }
      const dau: J = {}; r.headers.forEach((v, n) => { if (/server|via|model|request-id|anthropic|x-powered|cf-ray/i.test(n)) dau[n] = v.slice(0, 60); });
      return { ten: t.ten, http: r.status, giay: +((Date.now() - t0) / 1000).toFixed(1), mo_hinh_gui: body.model, mo_hinh_tra: j.model, ma: String(j.id || "").slice(0, 12), khoi: (j.content || []).map((x: J) => ({ loai: x.type, dai: JSON.stringify(x).length, ky: x.signature ? String(x.signature).length : undefined })), dung: j.stop_reason, dung_luong: j.usage, dau, chu: (j.content || []).filter((x: J) => x.type === "text").map((x: J) => x.text).join(" ").slice(0, 900) || undefined, cc: (j.content || []).filter((x: J) => x.type === "tool_use").map((x: J) => JSON.stringify(x.input).slice(0, 300)), loi: r.ok ? undefined : che(s).slice(0, 260) };
    } catch (e) { return { ten: t.ten, loi: che((e as Error).message).slice(0, 160) }; }
  }));
}
