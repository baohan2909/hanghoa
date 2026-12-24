// NS FLOW — phần DÙNG CHUNG: gọi AI kiểu Anthropic (/v1/messages) có SUY NGHĨ. Dùng cho ai-giam-sat, pt-cau-hoi, sieu-tri-tue.
//
// Viết để chạy đúng ở CẢ HAI nơi:
//   · cổng trung gian (FableAI): không gửi tham số thinking thì AI KHÔNG suy nghĩ ⇒ luôn gửi thinking:{type:"adaptive"}
//   · API chính hãng của Anthropic (api.anthropic.com), Opus 5.5 / 5.6: luôn suy nghĩ; trả lỗi 400 nếu gửi "disabled", budget_tokens, temperature,
//     ép công cụ (tool_choice any / tool), hoặc khối thinking bị sửa / bị bỏ một phần.
//     Vì vậy: KHÔNG gửi budget_tokens; KHÔNG ép công cụ ở địa chỉ chính hãng (duocEp); trả lại NGUYÊN khối thinking kèm chữ ký; hội thoại chỉ được viết thêm vào cuối.
// Cổng báo lỗi 400 vì tham số nào thì bỏ đúng tham số đó, gọi lại, nhớ trong phiên máy.
//
// Tham số: tham_so key 'ai' → suy_nghi: { bat:true, muc:"high", <phần>:{ bat, muc, them } } ; phần: giam_sat · cau_hoi · tro_ly · tu_hoc
//   muc = output_config.effort (low | medium | high | xhigh | max) · them = số token cộng thêm vào max_tokens cho phần suy nghĩ. Thiếu khóa nào thì dùng mặc định trong mã.
declare const Deno: { env: { get(k: string): string | undefined } };
type J = Record<string, any>;   // eslint-disable-line @typescript-eslint/no-explicit-any
export type Nghi = { muc: string; them: number } | null;
const MUC = ["low", "medium", "high", "xhigh", "max"];
export function nghiCua(cfg: J, phan: string, md: { muc: string; them: number }): Nghi {
  const s = cfg?.suy_nghi, r = s?.[phan];
  if (s === false || s?.bat === false || r === false || r?.bat === false) return null;
  const muc = String(r?.muc || s?.muc || md.muc), them = Number(r?.them ?? md.them);
  return { muc: MUC.includes(muc) ? muc : md.muc, them: Number.isFinite(them) ? Math.max(1024, Math.min(60000, them)) : md.them };
}
// địa chỉ chính hãng không nhận ép công cụ ở Opus 5.5 / 5.6 ⇒ nơi gọi phải nhắc bằng lời thay cho ép
export const chinhHang = (url: unknown) => /(^|\.)anthropic\.com$/i.test((() => { try { return new URL(String(url)).hostname; } catch { return ""; } })());
type Tat = { ep: boolean; muc: boolean; nghi: boolean; dem: boolean };
const NHO: Record<string, Tat> = {};   // địa chỉ nào không nhận tham số nào thì nhớ trong phiên máy, riêng cho địa chỉ đó
const tat = (url: unknown): Tat => (NHO[String(url)] ||= { ep: false, muc: false, nghi: false, dem: false });
export const duocEp = (url: unknown) => !chinhHang(url) && !tat(String(url).replace(/\/+$/, "")).ep;

export class LoiGoi extends Error { constructor(m: string, public http = 0, public thuLai = false, public cho = 0) { super(m); } }
const laNghi = (b: J) => b?.type === "thinking" || b?.type === "redacted_thinking";
export const boKhoiNghi = (ms: J[]): J[] => ms.map((m) => {
  if (m.role !== "assistant" || !Array.isArray(m.content)) return m;
  const c = m.content.filter((b: J) => !laNghi(b)); return { ...m, content: c.length ? c : [{ type: "text", text: "(trống)" }] };
});
const coKhoiNghi = (ms: J[]) => ms.some((m) => Array.isArray(m.content) && m.content.some(laNghi));
const boDem = (x: J): J => { const { cache_control: _c, ...r } = x; return r; };
function thanBoDem(b: J): J {
  return { ...b, ...(Array.isArray(b.system) ? { system: b.system.map(boDem) } : {}), ...(b.tools ? { tools: b.tools.map(boDem) } : {}),
    messages: b.messages.map((m: J) => (Array.isArray(m.content) ? { ...m, content: m.content.map((x: J) => (laNghi(x) ? x : boDem(x))) } : m)) };
}
// khối để đưa vào lượt kế: giữ nguyên từng khối AI trả về, chỉ bỏ khối chữ trắng; không để khối suy nghĩ đứng cuối
export function khoiTraLai(blocks: J[]): J[] {
  const c = (blocks || []).filter((b) => b.type !== "text" || String(b.text || "").trim());
  return c.some((b) => !laNghi(b)) ? c : [...c, { type: "text", text: "(trống)" }];
}

export type KqGoi = { content: J[]; dung: string; u: J; vao: number; ra: number; cat: boolean };
// đọc dòng sự kiện: suy nghĩ lâu vẫn không bị cổng cắt vì chờ quá 100 giây
async function docDong(r: Response): Promise<{ content: J[]; dung: string; u: J }> {
  const khoi: J[] = [], tho: Record<number, string> = {}; let u: J = {}, dung = "", dem = "";
  const d = new TextDecoder(), rd = r.body!.getReader();
  while (true) {
    const { done, value } = await rd.read(); if (done) break;
    dem += d.decode(value, { stream: true }); let i: number;
    while ((i = dem.indexOf("\n")) >= 0) {
      const dong = dem.slice(0, i).trim(); dem = dem.slice(i + 1);
      if (!dong.startsWith("data:")) continue;
      let e: J; try { e = JSON.parse(dong.slice(5)); } catch { continue; }
      if (e.type === "message_start") u = { ...(e.message?.usage || {}) };
      else if (e.type === "content_block_start") { khoi[e.index] = { ...e.content_block }; if (e.content_block?.type === "tool_use") { tho[e.index] = ""; khoi[e.index].input = {}; } }
      else if (e.type === "content_block_delta") {
        const b = khoi[e.index] || (khoi[e.index] = { type: "text", text: "" }), x = e.delta || {};
        if (x.type === "text_delta") b.text = (b.text || "") + x.text;
        else if (x.type === "input_json_delta") tho[e.index] = (tho[e.index] || "") + (x.partial_json || "");
        else if (x.type === "thinking_delta") b.thinking = (b.thinking || "") + x.thinking;
        else if (x.type === "signature_delta") b.signature = (b.signature || "") + x.signature;
      } else if (e.type === "message_delta") { dung = e.delta?.stop_reason || dung; u = { ...u, ...(e.usage || {}) }; }
      else if (e.type === "error") throw new LoiGoi("Cổng AI ngắt giữa chừng: " + String(e.error?.message || "").slice(0, 160), 500, true, 1500);
    }
  }
  for (const i of Object.keys(tho)) if (tho[+i]) { try { khoi[+i].input = JSON.parse(tho[+i]); } catch { dung = "max_tokens"; } }   // tham số công cụ dở dang = bị cắt
  if (!dung) throw new LoiGoi("Cổng AI trả lời chưa trọn vẹn", 500, true, 1500);
  return { content: khoi.filter(Boolean), dung, u };
}
function loiCua(s: number, t: string, cho: number): LoiGoi {
  const g = t.replace(/sk-[A-Za-z0-9_-]{8,}/g, "sk-***").replace(/\s+/g, " ").slice(0, 200);
  const nhip = s === 429 || (s === 403 && /rate.?limit/i.test(t));   // FableAI báo quá nhịp bằng 403 kèm rate_limit_error: không phải khoá hỏng
  const giay = Number(/try again in (\d+)/i.exec(t)?.[1] || 0);
  if (nhip) return new LoiGoi("Cổng AI đang giới hạn tốc độ, thử lại sau ít giây", 429, true, Math.min(30000, Math.max(cho, giay * 1000 + 1000, 1500)));
  if (s >= 500) return new LoiGoi("Cổng AI lỗi máy chủ (" + s + ")", s, true, Math.max(cho, 1500));
  return new LoiGoi("Cổng AI " + s + ": " + g, s);
}
// body: { model, max_tokens (chưa cộng phần suy nghĩ), system, messages, tools?, tool_choice? }
export async function goiMessages(o: { url: string; khoa: string; body: J; nghi: Nghi; ms: number }): Promise<KqGoi> {
  const { nghi } = o, TAT = tat(o.url.replace(/\/+$/, "")); let b: J = { ...o.body };
  if (nghi) { b.max_tokens = b.max_tokens + nghi.them; if (!TAT.nghi) b.thinking = { type: "adaptive" }; if (!TAT.muc) b.output_config = { effort: nghi.muc }; }
  if (b.tool_choice && ["any", "tool"].includes(b.tool_choice.type) && !duocEp(o.url)) delete b.tool_choice;
  if (TAT.dem) b = thanBoDem(b);
  let daCach = false, tangTran = 0, vaoCu = 0, raCu = 0;
  for (let lan = 0; lan < 8; lan++) {
    let r: Response, kq: { content: J[]; dung: string; u: J };
    try {
      r = await fetch(o.url.replace(/\/+$/, "") + "/v1/messages", { method: "POST", signal: AbortSignal.timeout(o.ms),
        headers: { "Content-Type": "application/json", "x-api-key": o.khoa, "anthropic-version": "2023-06-01" }, body: JSON.stringify({ ...b, stream: true }) });
      if (r.ok) {
        if ((r.headers.get("content-type") || "").includes("event-stream")) kq = await docDong(r);
        else { const j = JSON.parse(await r.text()); kq = { content: j.content || [], dung: j.stop_reason || "", u: j.usage || {} }; }
        const ra = kq.u.output_tokens || 0, cat = kq.dung === "max_tokens" || (ra > 0 && ra >= b.max_tokens);   // cổng có lúc báo end_turn / tool_use dù đã chạm trần
        const vao = (kq.u.input_tokens || 0) + (kq.u.cache_read_input_tokens || 0) + (kq.u.cache_creation_input_tokens || 0);
        if (cat && tangTran < 1 && b.max_tokens < 64000) { tangTran++; vaoCu += vao; raCu += ra; b.max_tokens = Math.min(64000, b.max_tokens * 2); continue; }
        return { ...kq, cat, vao: vao + vaoCu, ra: ra + raCu };
      }
    } catch (e) {
      if (e instanceof LoiGoi) throw e;
      throw new LoiGoi("Không kết nối được cổng AI: " + String((e as Error)?.message || e).slice(0, 120), 0, true, 1500);
    }
    const t = await r.text();
    if (r.status !== 400) throw loiCua(r.status, t, Math.min(30000, Number(r.headers.get("retry-after") || 0) * 1000));
    console.error("AI 400, lùi:", t.replace(/\s+/g, " ").slice(0, 200));
    if (/credit balance|billing/i.test(t)) throw loiCua(400, t, 0);   // hết tiền: để nơi gọi sang khoá kế
    if (b.tool_choice && /tool_choice/i.test(t)) { TAT.ep = true; delete b.tool_choice; continue; }
    if (b.output_config && /output_config|effort/i.test(t) && !/thinking\.type/i.test(t)) { TAT.muc = true; delete b.output_config; continue; }
    if (b.thinking && /thinking\.type|adaptive|budget/i.test(t)) { TAT.nghi = true; delete b.thinking; b.messages = boKhoiNghi(b.messages); continue; }
    if (coKhoiNghi(b.messages) && /thinking|signature|different conversation/i.test(t)) { b.messages = boKhoiNghi(b.messages); continue; }
    if (/cache/i.test(t) && !TAT.dem) { TAT.dem = true; b = thanBoDem(b); continue; }
    if (!daCach && (b.thinking || b.output_config)) { daCach = true; delete b.thinking; delete b.output_config; b.messages = boKhoiNghi(b.messages); continue; }   // lỗi 400 không rõ vì đâu: thử một lần theo cách cũ
    throw loiCua(400, t, 0);
  }
  throw new LoiGoi("Cổng AI không nhận lời gọi", 400);
}

// ---------- khoá AI: mỗi khoá đi kèm ĐÚNG địa chỉ của nó (fn_ai_khoa_ds2); khoá chính hãng tuyệt đối không gửi tới cổng trung gian ----------
export type Khoa = { ten: string; khoa: string; url: string; chinh_hang: boolean; dung_mh: string[] | null };
type Rpc = (fn: string, b: unknown) => Promise<any>;   // eslint-disable-line @typescript-eslint/no-explicit-any
const GOC = "https://api.fableaiapi.com";
// viec: giam_sat · cau_hoi · tro_ly · bao_cao. Máy chủ quyết định việc nào được dùng khoá chính hãng (tham_so 'ai' → chinh_hang_cho)
export async function dsKhoa(rpc: Rpc, urlChung: unknown, viec: string): Promise<Khoa[]> {
  try {
    const d = await rpc("fn_ai_khoa_ds2", { p_viec: viec });
    if (Array.isArray(d)) {
      const ds = d.map((k: J) => ({ ten: String(k.ten || ""), khoa: String(k.khoa || ""), url: String(k.url || urlChung || GOC), chinh_hang: !!k.chinh_hang, dung_mh: Array.isArray(k.dung_mh) && k.dung_mh.length ? k.dung_mh : null, tot: k.tot !== false }))
        .filter((k) => k.khoa.length >= 20 && (!k.chinh_hang || chinhHang(k.url)));   // khoá chính hãng mà địa chỉ không phải anthropic.com thì bỏ, không gọi
      const tot = ds.filter((k) => k.tot); if (ds.length) return tot.length ? tot : ds;
    }
  } catch { /* máy chủ chưa có fn_ai_khoa_ds2: dùng đường cũ */ }
  const k = Deno.env.get("AI_FABLE_KEY") || await rpc("fn_ai_khoa", {}).catch(() => "");   // đường cũ chỉ trả khoá của cổng trung gian
  return typeof k === "string" && k ? [{ ten: "", khoa: k, url: String(urlChung || GOC), chinh_hang: false, dung_mh: null }] : [];
}
const duocMh = (k: Khoa, mh: string) => !k.dung_mh || k.dung_mh.includes(mh);
export const moHinhCua = (k: Khoa, mh: string) => (duocMh(k, mh) ? mh : k.dung_mh![0]);
// gọi lần lượt từng khoá: lỗi tạm thì thử lại, rồi mô hình dự phòng (nếu khoá cho phép), rồi khoá kế; khoá hỏng hoặc hết tiền thì báo máy chủ và sang khoá kế
export async function quaKhoa<T>(rpc: Rpc, ds: Khoa[], cfg: J, mo_hinh: string, han: number, goi: (k: Khoa, mh: string) => Promise<T>): Promise<T> {
  const t0 = Date.now(), phu = String(cfg.mo_hinh_du_phong || ""); let loi: unknown = new LoiGoi("Chưa có khoá AI", 401);
  for (const k of [...ds]) {
    const mh = moHinhCua(k, mo_hinh), ke = [mh, mh, ...(phu && phu !== mh && duocMh(k, phu) ? [phu] : [])];
    for (let i = 0; i < ke.length; i++) {
      if (Date.now() - t0 > han) throw loi;
      try { return await goi(k, ke[i]); } catch (e) {
        loi = e; const x = e as LoiGoi, m = String(x?.message || "");
        const hong = x.http === 401 || x.http === 402 || (x.http === 403 && !/not allowed/i.test(m)) || (x.http === 400 && /credit balance|billing/i.test(m));   // chính hãng báo hết tiền bằng lỗi 400
        if (hong) { if (k.ten) await rpc("fn_ai_khoa_bao", { p_ten: k.ten, p_ok: false, p_loi: m.slice(0, 180) }).catch(() => {}); if (ds.length > 1) ds.splice(ds.indexOf(k), 1); break; }
        if (x.http === 403 || x.http === 404) break;   // khoá này không mở mô hình đó
        if (!x.thuLai) throw e;                        // lỗi do nội dung gửi đi: đổi khoá cũng vậy
        if (i < ke.length - 1) await new Promise((r) => setTimeout(r, Math.max(1500, x.cho || 0)));
      }
    }
  }
  throw loi;
}
