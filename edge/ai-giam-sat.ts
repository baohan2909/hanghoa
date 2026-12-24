// NS FLOW — Edge Function: ai-giam-sat  (AI GIÁM SÁT SALE CỬA HÀNG · SQL 381)
//
// Luồng:  pg_cron -> chiahang.fn_sgs_nhip('SANG' | 'GIO')  (luật SQL phát hiện tín hiệu, ghi sgs_bao_cao)
//         -> net.http_post tới hàm này { bao_id }  (đầu x-sgs-khoa = khoá nội bộ trong Vault 'sgs_bi_mat')
//         -> trả 202 ngay, xử lý nền: AI (FableAI, Opus) viết nhận định -> vẽ 4 biểu đồ PNG -> gửi Telegram
//         -> _fn_sgs_bao_xong. AI lỗi / quá trần token -> _fn_sgs_bao_loi gửi bản tự động theo luật.
// Vẽ biểu đồ: mỗi ảnh một lần gọi lại chính hàm này { ve, d } để không vượt giới hạn CPU của một lần gọi.
// Bảo mật: khoá FableAI chỉ đọc qua fn_ai_khoa (service_role); token Telegram qua _fn_sgs_tg (service_role).
//          Không in khoá ra log. Không gửi số liệu cho dịch vụ bên thứ ba ngoài FableAI và Telegram.
// Chế độ thử (bao.thu = true): chạy đủ AI + vẽ ảnh nhưng KHÔNG gửi Telegram.

import * as B from "./sgs-bieu-do.ts";

type J = Record<string, any>;   // eslint-disable-line @typescript-eslint/no-explicit-any
const tra = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json" } });

const SB_URL = Deno.env.get("SUPABASE_URL") || "";
const SB_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const H = { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, "Content-Type": "application/json", "Content-Profile": "chiahang", "Accept-Profile": "chiahang" };
async function rpc(fn: string, body: unknown): Promise<any> {   // eslint-disable-line @typescript-eslint/no-explicit-any
  const r = await fetch(`${SB_URL}/rest/v1/rpc/${fn}`, { method: "POST", headers: H, body: JSON.stringify(body) });
  const t = await r.text();
  let j: unknown = null; try { j = JSON.parse(t); } catch { /* */ }
  if (r.status >= 300) throw new Error(((j as J)?.message as string) || t.slice(0, 300));
  return j;
}
async function layKhoa(): Promise<string> {
  const env = Deno.env.get("AI_FABLE_KEY");
  if (env) return env;
  const k = await rpc("fn_ai_khoa", {});
  return typeof k === "string" ? k : "";
}
const NGUOI = "AI_GIAM_SAT";
const homNay = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
const gioVN = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(11, 16);

// ---------------------------------------------------------------------------
// VẼ PNG (resvg-wasm + Be Vietnam Pro)
// ---------------------------------------------------------------------------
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
// gọi lại chính hàm để vẽ 1 ảnh (mỗi lần gọi có hạn mức CPU riêng)
async function veAnh(khoa: string, ve: number, d: J, chuoi: J[], cfg: J): Promise<Uint8Array> {
  let loi = "";
  for (let lan = 1; lan <= 2; lan++) {
    try {
      const r = await fetch(`${SB_URL}/functions/v1/ai-giam-sat`, {
        method: "POST", signal: AbortSignal.timeout(60000),
        headers: { "Content-Type": "application/json", "x-sgs-khoa": khoa },
        body: JSON.stringify({ ve, d, chuoi, cfg }),
      });
      if (r.ok && (r.headers.get("content-type") || "").includes("image/png")) return new Uint8Array(await r.arrayBuffer());
      loi = "ảnh " + ve + ": " + r.status + " " + (await r.text()).slice(0, 160);
    } catch (e) { loi = "ảnh " + ve + ": " + String((e as Error)?.message || e).slice(0, 160); }
  }
  throw new Error(loi);
}

// ---------------------------------------------------------------------------
// AI (FableAI, kiểu Anthropic Messages)
// ---------------------------------------------------------------------------
async function goiMot(cfg: J, khoa: string, mo_hinh: string, sys: string, user: string, maxTok: number) {
  const url = String(cfg.url || "https://api.fableaiapi.com").replace(/\/+$/, "");
  let r: Response;
  try {
    if (cfg.kieu === "openai") {
      r = await fetch(url + "/v1/chat/completions", {
        method: "POST", signal: AbortSignal.timeout(170000),
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + khoa },
        body: JSON.stringify({ model: mo_hinh, max_tokens: maxTok, messages: [{ role: "system", content: sys }, { role: "user", content: user }] }),
      });
    } else {
      r = await fetch(url + "/v1/messages", {
        method: "POST", signal: AbortSignal.timeout(170000),
        headers: { "Content-Type": "application/json", "x-api-key": khoa, "anthropic-version": "2023-06-01" },
        body: JSON.stringify({ model: mo_hinh, max_tokens: maxTok, system: sys, messages: [{ role: "user", content: user }] }),
      });
    }
  } catch (e) {
    throw Object.assign(new Error("Không kết nối được FableAI: " + String((e as Error)?.message || e).slice(0, 120)), { thuLai: true });
  }
  const t = await r.text();
  if (!r.ok) throw Object.assign(new Error("FableAI " + r.status + ": " + t.replace(/\s+/g, " ").slice(0, 200)), { thuLai: r.status === 429 || r.status >= 500 });
  const j = JSON.parse(t);
  if (cfg.kieu === "openai") return { text: String(j?.choices?.[0]?.message?.content || ""), vao: j?.usage?.prompt_tokens || 0, ra: j?.usage?.completion_tokens || 0, mo_hinh };
  const u = j?.usage || {};
  return {
    text: (j?.content || []).filter((b: J) => b.type === "text").map((b: J) => b.text).join("\n"),
    vao: (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0), ra: u.output_tokens || 0, mo_hinh,
  };
}
async function goiAI(cfg: J, khoa: string, chinh: string, sys: string, user: string, maxTok: number) {
  try { return await goiMot(cfg, khoa, chinh, sys, user, maxTok); } catch (e) {
    if (!(e as J).thuLai) throw e;
    await new Promise((r) => setTimeout(r, 3000));
    try { return await goiMot(cfg, khoa, chinh, sys, user, maxTok); } catch (e2) {
      const phu = String(cfg.mo_hinh_du_phong || "");
      if (!(e2 as J).thuLai || !phu || phu === chinh) throw e2;
      return await goiMot(cfg, khoa, phu, sys, user, maxTok);
    }
  }
}

const LUAT_CHUNG = [
  "You are the AI operations analyst of Nón Sơn (Vietnamese chain of helmet 'mũ bảo hiểm' = BH and fabric hat 'nón vải' = NV stores). You monitor the store SALE campaign: deployed stores sell discounted 'hàng sale' codes next to main 'hàng chính'.",
  "Data units: money in THOUSAND VND (nghìn đồng) unless the key says otherwise; write money to readers in 'triệu đồng' with a comma decimal (350.123 nghìn -> 350,1 triệu đ). Thousands separator is a dot. Quantities in sản phẩm (sp).",
  "Field glossary: tb_ch = avg revenue per store per day; tb_ch_7ngay = 7-day avg; tb_ch_truoc_tk = 30-day avg before deployment; tb_ch_sau_tk = avg since deployment; doi_chung = non-sale stores (comparison group); hang = sale-goods stock health (ma_het out-of-stock codes, ma_sap_het < 3 days cover, ma_du no sale 14 days, can_bo_sung units needed for target cover, kho_sale_kd sellable units in sale warehouses, ban_ngay_7 units/day); cua_hang.cot names the columns of cua_hang.dong; ma_ban_chay = top merged codes (size suffix removed) with size map {size: [units/day, store stock, warehouse stock]}; ngay_con_ban = days of cover; tin_hieu = signals already detected by rules (muc KHAN = urgent, CANH_BAO = warning, THONG_TIN = info, TICH_CUC = positive) with their own numbers and proposals; chuoi = 14-day series [date, sale-store revenue total, sale stores with sales, non-sale avg per store].",
  "STRICT RULES:",
  "- Write ONLY in Vietnamese with full diacritics, formal written style (văn viết, không văn nói). Address readers as 'Ban điều hành' / 'anh chị' only if needed; never use 'em'.",
  "- Every number must come from the data. Never invent, never estimate beyond simple arithmetic you can show (sums, ratios, days of cover = stock ÷ units/day, stockout date = report date + days of cover). Always show the per-day average (TB/ngày) next to totals.",
  "- Explain WHY (likely cause visible in data: stock-outs of best sellers, low sale-goods share, region trend, weekday) and WHAT TO DO (concrete action, who: Điều phối / Quản lý khu vực / Cửa hàng, with exact quantities and codes).",
  "- Group similar small items instead of listing dozens (e.g. 'Có 9 cửa hàng hết 1–2 mã bán chậm (dưới 0,5 sp/ngày)…') but name the important stores and codes.",
  "- Output format: Telegram HTML. Allowed tags ONLY <b>, <i>, <code>. No markdown (#, *, **, |), no tables, no links. Escape & < > in text as &amp; &lt; &gt;. Use line breaks and the emoji markers given. Store names exactly as given (keep store code in <code> only when useful).",
].join("\n");

const DAN_SANG = [
  LUAT_CHUNG,
  "TASK: the MORNING REPORT for management about yesterday (key 'ngay'), sent at 07:30 together with 4 chart images (overview KPIs, 14-day trend, regions, top codes) — do not just repeat the charts, interpret them.",
  "Structure exactly (skip a section only if it has nothing):",
  "<b>🧠 NHẬN ĐỊNH CHUNG</b> — 3 to 5 lines: overall result, trend vs 7-day avg and vs before deployment, gap vs non-sale stores, the single most important issue today.",
  "<b>🔴 KHẨN CẤP</b> — items: <b>name</b> — problem with numbers — <i>Đề xuất:</i> action with quantities.",
  "<b>🟠 CẢNH BÁO</b> — same item format.",
  "<b>🔵 THÔNG TIN</b> — excess stock and transfer suggestions (from → to, code, quantity), structural notes.",
  "<b>🟢 TÍCH CỰC</b> — best performers and what to replicate.",
  "<b>✅ VIỆC CẦN LÀM HÔM NAY</b> — numbered 1. 2. 3. at most 7, each concrete: who, what, which codes/stores, how many.",
  "<b>🔮 DỰ BÁO 7 NGÀY</b> — 2 to 4 lines: revenue outlook from the trend, codes/stores likely to run out with the expected date, warehouse codes that cannot cover demand.",
  "Length: 2.500–3.800 characters. Dense, scannable, no filler, no greetings, no sign-off.",
].join("\n");

const DAN_GIO = [
  LUAT_CHUNG,
  "TASK: an INTRADAY ALERT (key 'gio' = time now). Only the signals in tin_hieu are NEW or ESCALATED since the last alert; tong is today so far.",
  "Structure: first line <b>⚡ CẢNH BÁO SALE CỬA HÀNG · {gio}</b>; one context line (today so far vs same hour 7-day avg if available); then each important signal as '🔴' or '🟠' + <b>name</b> — what happened with numbers — <i>Xử lý ngay:</i> concrete action with quantities. Group minor ones in one line.",
  "Length: at most 1.500 characters.",
].join("\n");

function goiNhan(bao: J): string {
  const d = bao.du_lieu || {};
  const goi: J = {
    ngay: d.ngay, ngay_bao: homNay(), gio: d.gio || null, ngay_phu_muc_tieu: d.ngay_phu_muc_tieu,
    tong: d.tong, doi_chung: d.doi_chung, hang: d.hang, khu_vuc: d.khu_vuc,
    tin_hieu: (d.tin_hieu || []).map((x: J) => ({ muc: x.muc, loai: x.loai, ma_ch: x.ma_ch, tieu_de: x.tieu_de, chi_tiet: x.chi_tiet, de_xuat: x.de_xuat })),
  };
  if (bao.kieu === "SANG") { goi.cua_hang = d.cua_hang; goi.ma_ban_chay = d.ma_ban_chay; goi.chuoi = bao.chuoi; }
  else goi.tin_hieu = goi.tin_hieu.filter((x: J, i: number) => (d.tin_hieu[i] || {}).moi !== false);
  return "DATA (JSON):\n" + JSON.stringify(goi);
}

// ---------------------------------------------------------------------------
// BẢN THEO LUẬT (AI lỗi / quá trần): vẫn đủ số liệu + tín hiệu + đề xuất
// ---------------------------------------------------------------------------
const e = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const tr = (n: number, le = 1) => B.so((Number(n) || 0) / 1000, le);
export function banLuat(d: J, sang: boolean, lyDo: string): string {
  const T = d.tong || {}, Hg = d.hang || {}, Dc = d.doi_chung || {};
  const dsTh = ((d.tin_hieu || []) as J[]).filter((x) => sang || x.moi !== false);
  const ngay = String(d.ngay || "").split("-").reverse().join("/");
  const dong: string[] = [];
  if (sang) {
    const hq = T.tb_ch_truoc_tk ? (T.tb_ch_sau_tk / T.tb_ch_truoc_tk - 1) * 100 : 0;
    dong.push("<b>🧠 TÓM TẮT</b> <i>(bản tự động theo luật — AI tạm lỗi)</i>");
    dong.push(`Doanh thu ngày ${ngay}: <b>${tr(T.dt)} triệu đ</b> · ${B.so(T.so_ch_co_ban)}/${B.so(T.so_ch)} cửa hàng có bán`);
    dong.push(`TB/cửa hàng/ngày: <b>${tr(T.tb_ch, 2)} triệu đ</b> (TB 7 ngày ${tr(T.tb_ch_7ngay, 2)}) · cửa hàng không sale ${tr(Dc.tb_ch, 2)}`);
    dong.push(`Từ khi triển khai: ${tr(T.tb_ch_truoc_tk, 2)} → ${tr(T.tb_ch_sau_tk, 2)} triệu đ/CH/ngày (${hq >= 0 ? "+" : ""}${B.so(hq, 0)}%)`);
    dong.push(`Bán ra: BH sale ${B.so(T.bh_sale)} · BH chính ${B.so(T.bh_chinh)} · NV sale ${B.so(T.nv_sale)} · NV chính ${B.so(T.nv_chinh)} sp`);
    dong.push(`Hàng sale: hết ${B.so(Hg.ma_het)} mã · sắp hết ${B.so(Hg.ma_sap_het)} mã · cần bổ sung ${B.so(Hg.can_bo_sung)} sp · kho sale ${B.so(Hg.kho_sale_kd)} sp`);
  } else {
    dong.push(`<b>⚡ CẢNH BÁO SALE CỬA HÀNG · ${e(d.gio || gioVN())}</b>`);
    dong.push(`<i>Bản tự động theo luật (AI tạm lỗi)</i> · hôm nay đến giờ: ${tr(T.dt)} triệu đ · TB ${tr(T.tb_ch, 2)} triệu đ/CH`);
  }
  const MUC = [["KHAN", "🔴 KHẨN CẤP"], ["CANH_BAO", "🟠 CẢNH BÁO"], ["THONG_TIN", "🔵 THÔNG TIN"], ["TICH_CUC", "🟢 TÍCH CỰC"]];
  for (const [k, ten] of MUC) {
    const ds = dsTh.filter((x) => x.muc === k);
    if (!ds.length || (!sang && (k === "THONG_TIN" || k === "TICH_CUC"))) continue;
    const toiDa = k === "KHAN" ? 10 : 7;
    dong.push("", `<b>${ten} (${ds.length})</b>`);
    ds.slice(0, toiDa).forEach((x) => {
      dong.push(`• <b>${e(x.tieu_de)}</b>`);
      if (x.de_xuat) dong.push(`  <i>Đề xuất:</i> ${e(x.de_xuat)}`);
    });
    if (ds.length > toiDa) dong.push(`  … và ${ds.length - toiDa} tín hiệu khác (xem trong app)`);
  }
  void lyDo;   // lý do lỗi chỉ lưu trong app (cột loi), không đưa vào nhóm Telegram
  return dong.join("\n");
}

// ---------------------------------------------------------------------------
// TELEGRAM
// ---------------------------------------------------------------------------
export function sachHtml(s: string): string {
  let x = String(s || "").replace(/\r/g, "").replace(/^```[a-z]*\n?|```$/gim, "").trim();
  x = x.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
  x = x.replace(/<br\s*\/?>/gi, "\n").replace(/<\/?(strong)>/gi, (m) => m.replace(/strong/i, "b")).replace(/<\/?(em)>/gi, (m) => m.replace(/em/i, "i"));
  x = x.replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/^#{1,6}\s*/gm, "");
  x = x.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  x = x.replace(/&lt;(\/?)(b|i|code)&gt;/g, "<$1$2>");
  // cân thẻ: thẻ mở thừa thì bỏ
  for (const tg of ["b", "i", "code"]) {
    const mo = (x.match(new RegExp(`<${tg}>`, "g")) || []).length, dong = (x.match(new RegExp(`</${tg}>`, "g")) || []).length;
    if (mo !== dong) x = x.replace(new RegExp(`</?${tg}>`, "g"), "");
  }
  return x.replace(/\n{3,}/g, "\n\n");
}
const boThe = (s: string) => s.replace(/<\/?(b|i|code)>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
export function chiaDoan(s: string, toiDa = 3800): string[] {
  const kq: string[] = []; let cur = "";
  for (const p of s.split(/\n(?=<b>|\n)/)) {
    if ((cur + "\n" + p).length > toiDa && cur) { kq.push(cur.trim()); cur = p; } else cur = cur ? cur + "\n" + p : p;
    while (cur.length > toiDa) { const cat = cur.lastIndexOf("\n", toiDa); const i = cat > 500 ? cat : toiDa; kq.push(cur.slice(0, i).trim()); cur = cur.slice(i); }
  }
  if (cur.trim()) kq.push(cur.trim());
  return kq;
}
// che khoá bot trong mọi thông báo lỗi (lỗi kết nối của fetch có chứa nguyên địa chỉ gọi)
export const anKhoa = (s: string) => String(s || "").replace(/bot\d+:[A-Za-z0-9_-]+/g, "bot***");
async function tg(token: string, method: string, body: FormData | J): Promise<J> {
  let loi = "";
  for (let lan = 1; lan <= 4; lan++) {
    let r: Response;
    try {
      r = await fetch(`https://api.telegram.org/bot${token}/${method}`, body instanceof FormData
        ? { method: "POST", body, signal: AbortSignal.timeout(90000) }
        : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(30000) });
    } catch (e) {   // NEW - 381f: lỗi kết nối (reset/timeout) -> thử lại, không ném ra ngoài
      loi = `${method} lỗi kết nối: ${anKhoa(String((e as Error)?.message || e)).slice(0, 120)}`;
      if (lan < 4) { await new Promise((x) => setTimeout(x, 2500 * lan)); continue; }
      return { ok: false, loi };
    }
    const j = await r.json().catch(() => ({}));
    if (j.ok) return j;
    if ((r.status === 429 || r.status >= 500) && lan < 4) { await new Promise((x) => setTimeout(x, Math.min(30, Number(j?.parameters?.retry_after) || 3) * 1000)); continue; }
    return { ok: false, loi: anKhoa(`${method} ${r.status} ${String(j?.description || "").slice(0, 160)}`) };
  }
  return { ok: false, loi: loi || method + " thất bại" };
}
async function guiChu(token: string, chat: string, html: string): Promise<string[]> {
  const loi: string[] = [];
  for (const doan of chiaDoan(html)) {
    let r = await tg(token, "sendMessage", { chat_id: chat, text: doan, parse_mode: "HTML", disable_web_page_preview: true });
    if (!r.ok) { r = await tg(token, "sendMessage", { chat_id: chat, text: boThe(doan), disable_web_page_preview: true }); }
    if (!r.ok) loi.push(r.loi);
  }
  return loi;
}

// ---------------------------------------------------------------------------
// XỬ LÝ 1 BÁO CÁO
// ---------------------------------------------------------------------------
async function xuLy(id: number, khoaNoiBo: string) {
  const t0 = Date.now();
  const bao: J = await rpc("_fn_sgs_bao_doc", { p_id: id });
  if (!bao?.id || bao.trang_thai !== "CHO_AI") return;
  const ai: J = bao.ai || {}, sgs: J = bao.sgs || {};
  const d: J = bao.du_lieu || {};
  const mo_hinh = String(sgs.mo_hinh || ai.mo_hinh || "claude-opus-5-5");
  const sang = bao.kieu === "SANG";

  // 1) AI viết nhận định (có trần token/ngày). Lỗi -> bản theo luật, vẫn gửi kèm biểu đồ
  let html = "", loiAi = "", kq: J = { mo_hinh: "LUAT", vao: 0, ra: 0 };
  try {
    if (ai.bat === false) throw new Error("AI đang tắt trong tham số 'ai'");
    const daDung = Number(await rpc("fn_ai_bd_token", { p_nguoi: NGUOI, p_mo_hinh: mo_hinh, p_vao: 0, p_ra: 0 })) || 0;
    const tran = Number(ai.tran_token_ngay) || 0;
    if (tran > 0 && daDung >= tran) throw new Error(`Vượt trần token/ngày (${daDung}/${tran})`);
    const khoa = await layKhoa();
    if (!khoa) throw new Error("Chưa có khoá FableAI");
    kq = await goiAI(ai, khoa, mo_hinh, sang ? DAN_SANG : DAN_GIO, goiNhan(bao), sang ? 3200 : 1200);
    await rpc("fn_ai_bd_token", { p_nguoi: NGUOI, p_mo_hinh: kq.mo_hinh, p_vao: kq.vao, p_ra: kq.ra }).catch(() => {});
    html = sachHtml(kq.text);
    if (html.length < 80) throw new Error("AI trả nội dung rỗng/quá ngắn");
    if (!sang && !/^<b>⚡/.test(html)) html = `<b>⚡ CẢNH BÁO SALE CỬA HÀNG · ${d.gio || gioVN()}</b>\n` + html;
  } catch (er) {
    loiAi = String((er as Error)?.message || er).slice(0, 300);
    if (/khoá|key|expired|401|403/i.test(loiAi)) loiAi = "Khoá FableAI hết hạn hoặc sai — cập nhật ở SIÊU TRÍ TUỆ › Cài đặt. " + loiAi;
    html = banLuat(d, sang, loiAi);
    kq = { mo_hinh: "LUAT", vao: kq.vao || 0, ra: kq.ra || 0 };
  }

  // 2) ảnh (chỉ báo cáo sáng)
  const anh: Uint8Array[] = []; const loiAnh: string[] = [];
  if (sang) {
    const tinHieu = (d.tin_hieu || []) as J[];
    const dem: J = {}; tinHieu.forEach((x) => { dem[x.muc] = (dem[x.muc] || 0) + 1; });
    const dv = { ngay: d.ngay, ngay_bao: homNay(), tong: d.tong, doi_chung: d.doi_chung, hang: d.hang, khu_vuc: d.khu_vuc, ma_ban_chay: d.ma_ban_chay, dem_muc: dem };
    const ra = await Promise.allSettled([1, 2, 3, 4].map((v) => veAnh(khoaNoiBo, v, dv, bao.chuoi || [], sgs)));
    ra.forEach((r) => { if (r.status === "fulfilled") anh.push(r.value); else loiAnh.push(String(r.reason?.message || r.reason)); });
  }

  // 3) gửi Telegram (không gửi khi chạy thử)
  let gui = "";
  if (bao.thu) {
    gui = `THỬ · không gửi Telegram · ${anh.length} ảnh (${Math.round(anh.reduce((a, b) => a + b.length, 0) / 1024)} KB)` + (loiAnh.length ? " · lỗi: " + loiAnh.join(" | ") : "");
  } else {
    const dich: J = await rpc("_fn_sgs_tg", {});
    if (!dich?.token || !dich?.chat) throw new Error("Chưa cấu hình nhóm Telegram nhận");
    const loi: string[] = [...loiAnh];
    if (anh.length) {
      const fd = new FormData();
      fd.append("chat_id", String(dich.chat));
      const tieuDe = `📊 <b>BÁO CÁO SÁNG · SALE CỬA HÀNG</b>\n${homNay().split("-").reverse().join("/")} · số liệu ngày ${String(d.ngay).split("-").reverse().join("/")}`;
      fd.append("media", JSON.stringify(anh.map((_, i) => ({ type: "photo", media: `attach://a${i + 1}`, ...(i === 0 ? { caption: tieuDe, parse_mode: "HTML" } : {}) }))));
      anh.forEach((p, i) => fd.append(`a${i + 1}`, new Blob([p as unknown as BlobPart], { type: "image/png" }), `bao-cao-${i + 1}.png`));
      const r = await tg(String(dich.token), "sendMediaGroup", fd);
      // Telegram có thể tự thu nhỏ ảnh (bản cũ giới hạn 1280px) -> kiểm tra cỡ lớn nhất nhận được; nhỏ thì gửi kèm bản gốc dạng tệp
      const coLon = r.ok ? Math.max(0, ...((r.result || []) as J[]).map((x) => { const p = (x.photo || []).at(-1) || {}; return Math.max(p.width || 0, p.height || 0); })) : 0;
      if (r.ok) loi.push(`ảnh Telegram giữ ${coLon}px`);
      if (r.ok && coLon > 0 && coLon < 2000) {
        const fd2 = new FormData();
        fd2.append("chat_id", String(dich.chat));
        fd2.append("media", JSON.stringify(anh.map((_, i) => ({ type: "document", media: `attach://g${i + 1}`,
          ...(i === anh.length - 1 ? { caption: "<i>Bản gốc độ nét cao — bấm từng tệp để xem rõ chữ</i>", parse_mode: "HTML" } : {}) }))));
        const ten = ["1-tong-quan", "2-xu-huong", "3-khu-vuc", "4-ma-ban-chay"];
        anh.forEach((p, i) => fd2.append(`g${i + 1}`, new Blob([p as unknown as BlobPart], { type: "image/png" }), `bao-cao-sang-${ten[i] || i + 1}.png`));
        const r2 = await tg(String(dich.token), "sendMediaGroup", fd2);
        loi.push(r2.ok ? "đã gửi kèm bản gốc" : r2.loi);
      }
      if (!r.ok) {   // album lỗi -> gửi từng ảnh
        loi.push(r.loi);
        for (let i = 0; i < anh.length; i++) {
          const f1 = new FormData();
          f1.append("chat_id", String(dich.chat));
          if (i === 0) { f1.append("caption", tieuDe); f1.append("parse_mode", "HTML"); }
          f1.append("photo", new Blob([anh[i] as unknown as BlobPart], { type: "image/png" }), `bao-cao-${i + 1}.png`);
          const r1 = await tg(String(dich.token), "sendPhoto", f1);
          if (!r1.ok) loi.push(r1.loi);
        }
      }
    }
    loi.push(...await guiChu(String(dich.token), String(dich.chat), html));
    gui = `${dich.ten || dich.chat} · ${anh.length} ảnh · ` + (loi.length ? loi.join(" | ").slice(0, 400) : "OK");
  }
  await rpc("_fn_sgs_bao_ket", { p_id: id, p_kq: { noi_dung: html, mo_hinh: kq.mo_hinh, vao: kq.vao, ra: kq.ra, ms: Date.now() - t0, gui_tg: gui, loi: loiAi, ...(sang ? { chuoi: bao.chuoi || [] } : {}) } });
}

// "Phân tích ngay" từ app: lệnh quét nặng (10–20 giây) vượt giới hạn thời gian của một lần gọi từ app,
// nên app chỉ gửi yêu cầu; hàm này chạy quét bằng kết nối thẳng tới cơ sở dữ liệu (SUPABASE_DB_URL, không giới hạn 3–8 giây).
async function chayQuet(kieu: string, thu: boolean, nguoi: string) {
  const url = Deno.env.get("SUPABASE_DB_URL");
  if (!url) throw new Error("Thiếu SUPABASE_DB_URL");
  // index.ts triển khai nạp sẵn npm:postgres vào globalThis.__postgres (mô-đun từ xa không tự nạp npm)
  const postgres = (globalThis as J).__postgres || (await import("npm:" + "postgres@3.4.4")).default;
  const sql = postgres(url, { max: 1, prepare: false, idle_timeout: 5, connect_timeout: 20 });
  try {
    const r = await sql`select chiahang.fn_sgs_nhip(${kieu}, ${thu}, ${nguoi}) as kq`;
    return r[0]?.kq;
  } finally { await sql.end({ timeout: 5 }).catch(() => {}); }
}

// ---------------------------------------------------------------------------
Deno.serve(async (req) => {
  if (req.method !== "POST") return tra({ ok: false }, 405);
  if (!SB_URL || !SB_KEY) return tra({ ok: false, loi: "Thiếu cấu hình máy chủ" }, 500);
  const khoa = req.headers.get("x-sgs-khoa") || "";
  const dung = await rpc("_fn_sgs_khoa_dung", { p_khoa: khoa }).catch(() => false);
  if (dung !== true) return tra({ ok: false }, 401);
  let body: J = {};
  try { body = await req.json(); } catch { /* */ }

  // vẽ 1 ảnh
  if (body.ve != null) {
    try {
      const png = await sangPng(svgCua(Number(body.ve), body.d || {}, body.chuoi || [], body.cfg || {}));
      return new Response(png as unknown as BodyInit, { headers: { "Content-Type": "image/png" } });
    } catch (e) { return tra({ ok: false, loi: String((e as Error)?.message || e).slice(0, 300) }, 500); }
  }

  // chạy quét theo yêu cầu (nút "Phân tích ngay")
  if (body.chay) {
    const kieu = body.chay === "GIO" ? "GIO" : "SANG";
    const viecQ = chayQuet(kieu, body.thu !== false, String(body.nguoi || "app").slice(0, 80))
      .then((kq) => console.log("sgs chay", kieu, JSON.stringify(kq)))
      .catch((e) => console.error("sgs chay loi", anKhoa(String((e as Error)?.message || e)).slice(0, 300)));
    // deno-lint-ignore no-explicit-any
    const er0 = (globalThis as any).EdgeRuntime;
    if (er0?.waitUntil) er0.waitUntil(viecQ); else await viecQ;
    return tra({ ok: true, chay: kieu }, 202);
  }

  const id = Number(body.bao_id);
  if (!id) return tra({ ok: false, loi: "Thiếu bao_id" }, 400);
  const viec = xuLy(id, khoa).catch(async (e) => {
    const m = anKhoa(String((e as Error)?.message || e));
    console.error("ai-giam-sat", id, m.slice(0, 300));
    await rpc("_fn_sgs_bao_loi", { p_id: id, p_loi: m.slice(0, 480) }).catch(() => {});
  });
  // deno-lint-ignore no-explicit-any
  const er = (globalThis as any).EdgeRuntime;
  if (er?.waitUntil) er.waitUntil(viec); else await viec;
  return tra({ ok: true, nhan: id }, 202);
});
