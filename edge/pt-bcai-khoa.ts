// NS FLOW — Edge Function pt-bcai · phần CHẠM TỚI KHÓA: khóa máy chủ, khóa AI, khóa bot, kho tệp (SQL 406, 412)
// Mọi khóa đọc từ môi trường / Vault lúc chạy, không ghi trong mã, không in ra log (che() xóa khóa khỏi mọi thông báo lỗi).
// Gọi AI đi qua ai-goi.ts (dùng chung): mỗi khóa đi đúng địa chỉ của nó, khóa chính hãng không bao giờ gửi tới cổng trung gian.
import { boKhoiNghi, dsKhoa, goiMessages, type Khoa, khoiTraLai, moHinhCua, quaKhoa } from "./ai-goi.ts";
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

export class LoiAI extends Error { constructor(m: string, public http = 0) { super(m); } }
export type Kq = { khoi: J[]; dung: string; cat: boolean; vao: number; ra: number; mo_hinh: string; noi: string; ms: number };
export { khoiTraLai };
export async function taiKho(duong: string): Promise<Uint8Array | null> {
  const r = await fetch(`${U}/storage/v1/object/${duong}`, { headers: { apikey: S, ...(S.startsWith("sb_") ? {} : { Authorization: "Bearer " + S }) }, signal: AbortSignal.timeout(60000) });
  return r.ok ? new Uint8Array(await r.arrayBuffer()) : null;
}
export const goiHam = (ham: string, khoa: string, body: unknown, ms: number) => fetch(`${U}/functions/v1/${ham}`, { method: "POST", headers: { "Content-Type": "application/json", "x-bcai-khoa": khoa }, body: JSON.stringify(body), signal: AbortSignal.timeout(ms) });
export const tele = (bot: string, viec: string, body: FormData | J, ms: number) => fetch(`https://api.telegram.org/bot${bot}/${viec}`, body instanceof FormData ? { method: "POST", body, signal: AbortSignal.timeout(ms) } : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(ms) });

// ---------- chọn khóa, đổi khóa, nhớ đệm, ghi lượng dùng ----------
const NGUOI = "PT_BCAI";
export const nghi = (ms: number) => new Promise((r) => setTimeout(r, ms));
export type Ctx = { b: J; ai: J; cfg: J; t0: number; khoa: Khoa[] | null; tien: number; so: J; vao: number; ra: number; dem: number; nhat: J[]; mo_hinh: string; moc: number };
export type Vai = "chinh" | "phu" | "soat";
const DEM = { type: "ephemeral" };
// giá chính hãng, đô la mỗi triệu token (platform.claude.com, xem 25/12/2026): vào, ghi đệm, đọc đệm, ra. Chỉ tính cho khóa chính hãng
const GIA = (m: string): number[] => (/fable/.test(m) ? [8, 10, 0.2, 40] : [4, 5, 0.2, 20]);
// vai 'chinh' = NGƯỜI VIẾT: khóa chính hãng đứng đầu, rồi khóa mở mô hình viết, rồi khóa còn lại làm dự phòng · 'phu' = NHÁP PHỤ, PHẢN BIỆN: khóa cổng trung gian mở mô hình phản biện trước, khóa chính hãng đứng cuối · 'soat' = SO BẢN, PHẢN BIỆN: như 'phu', hoặc khóa chính hãng đứng đầu khi cfg.soat_chinh = true
const mhCua = (c: Ctx, vai: string) => String((vai === "chinh" ? c.cfg.mh_viet : c.cfg.mh_phan) || c.ai.mo_hinh || "claude-opus-5-6");
export async function goiAI(c: Ctx, viec: string, o: { sys: string; cc?: J[]; msgs: J[]; toi: number; ep?: string; muc?: string; vai?: Vai; mhCu?: string; gioi?: number; mh?: string; khongDem?: boolean }): Promise<Kq> {
  c.khoa ||= await dsKhoa(rpc, c.ai.url, "bao_cao"); if (!c.khoa.length) throw new LoiAI("Chưa có khóa AI");
  const vai = o.vai || "chinh", mh = o.mh || mhCua(c, vai), chinhTruoc = vai === "chinh" || (vai === "soat" && c.cfg.soat_chinh === true), diem = (k: Khoa) => (k.chinh_hang ? (chinhTruoc ? -4 : 4) : 0) + (moHinhCua(k, mh) === mh ? 0 : 1), hetTien = c.tien >= (Number(c.cfg.tran_tien_bao) || 8);   // vượt trần tiền của một báo cáo: phần còn lại chỉ dùng cổng trung gian
  const re = c.khoa.filter((k) => !(hetTien && k.chinh_hang)), ds = [...(re.length ? re : c.khoa)].sort((a, b) => diem(a) - diem(b)), dau = [...ds];
  const con = () => Math.min(385000 - (Date.now() - c.t0), c.b.han ? Date.parse(c.b.han) + 40000 - Date.now() : 1e9);   // không chạy lố hạn chốt, không để máy Edge bị tắt giữa chừng
  if (con() < 25000) throw new LoiAI("Hết giờ cho lượt gọi AI");
  try {
    return await quaKhoa(rpc, ds, {}, mh, Math.max(1000, con() - 60000), async (k, m0) => {
      const m = k.chinh_hang && vai === "chinh" && c.cfg.mh_chinh_hang ? String(c.cfg.mh_chinh_hang) : m0, noi = `${k.ten}|${m}`, ms = Math.min(con() - 8000, o.gioi || 1e9); if (ms < 15000) throw new LoiAI("Hết giờ cho lượt gọi AI");
      let msgs = o.mhCu && o.mhCu !== noi ? boKhoiNghi(o.msgs) : o.msgs;   // đổi khóa hoặc mô hình giữa chừng: bỏ phần suy nghĩ của nơi cũ (chữ ký không dùng lẫn được)
      if (!o.khongDem) msgs = msgs.map((x, i) => (i !== msgs.length - 1 || !Array.isArray(x.content) || !x.content.length ? x : { ...x, content: x.content.map((y: J, q: number) => (q === x.content.length - 1 ? { ...y, cache_control: DEM } : y)) }));
      const body: J = { model: m, max_tokens: o.toi, system: [{ type: "text", text: o.sys, cache_control: DEM }], messages: msgs };
      if (o.cc?.length) body.tools = o.cc.map((t, i) => (i === o.cc!.length - 1 ? { ...t, cache_control: DEM } : t));
      if (o.ep && c.cfg.ep === "ep") body.tool_choice = { type: "tool", name: o.ep };   // mặc định không ép: AI được suy nghĩ rồi mới nộp, thiếu thì goiCoCauTruc nhắc lại
      const t1 = Date.now(), nhan = k.chinh_hang ? "chính hãng" : "cổng trung gian";
      try {
        const r = await goiMessages({ url: k.url, khoa: k.khoa, body, nghi: { muc: o.muc || "max", them: 0 }, ms }), u = r.u || {}, [gv, gg, gd, gr] = GIA(m), doc = u.cache_read_input_tokens || 0, ghi = u.cache_creation_input_tokens || 0;
        const tien = k.chinh_hang ? (Math.max(0, r.vao - doc - ghi) * gv + ghi * gg + doc * gd + r.ra * gr) / 1e6 : 0; c.vao += r.vao; c.ra += r.ra; c.tien += tien; c.mo_hinh = m;
        const s0 = (c.so[noi] ||= { lan: 0, vao: 0, ra: 0, tien: 0 }); s0.lan++; s0.vao += r.vao; s0.ra += r.ra; s0.tien += tien;   // sổ chi phí theo từng khóa
        c.nhat.push({ luc: new Date().toISOString(), viec, mo_hinh: m, khoa: nhan, vao: r.vao, dem: doc, ra: r.ra, giay: Math.round((Date.now() - t1) / 1000), dung: r.dung, ...(tien ? { do_la: +tien.toFixed(3) } : {}), ...(r.cat ? { cat: true } : {}) });
        await rpc("fn_ai_bd_token", { p_nguoi: NGUOI, p_mo_hinh: m, p_vao: r.vao, p_ra: r.ra }).catch(() => {});
        return { khoi: r.content, dung: r.dung, cat: r.cat, vao: r.vao, ra: r.ra, mo_hinh: m, noi, ms: Date.now() - t1 };
      } catch (e) { c.nhat.push({ luc: new Date().toISOString(), viec, mo_hinh: m, khoa: nhan, loi: che((e as Error)?.message).slice(0, 160), giay: Math.round((Date.now() - t1) / 1000) }); if (/timed out|timeout|aborted/i.test(String((e as Error)?.message))) { if (k.chinh_hang) { const t = (o.toi * GIA(m)[3]) / 1e6; c.tien += t; const s0 = (c.so[noi] ||= { lan: 0, vao: 0, ra: 0, tien: 0 }); s0.lan++; s0.tien += t; s0.qua_gio = (s0.qua_gio || 0) + 1; } throw new LoiAI(`Quá giờ cho một lượt gọi AI (${Math.round((Date.now() - t1) / 1000)} giây)`); } throw e; }   // quá giờ: gọi lại cũng quá giờ, để bước tự quyết; tiền tính theo mức cao nhất vì không biết đã viết bao nhiêu chữ
    });
  } catch (e) { throw e instanceof LoiAI ? e : new LoiAI(che((e as Error)?.message || e).slice(0, 300), (e as J)?.http || 0); } finally { c.khoa = c.khoa.filter((k) => !dau.includes(k) || ds.includes(k)); }   // khóa vừa bị báo hỏng thì thôi dùng trong máy này
}
export const congCu = (kq: Kq, ten: string) => kq.khoi.find((x) => x.type === "tool_use" && x.name === ten)?.input as J | undefined;
const chuCua = (kq: Kq) => kq.khoi.filter((x) => x.type === "text").map((x) => x.text).join("\n").trim();
function docJson(s: string): J | null { const i = s.indexOf("{"), j = s.lastIndexOf("}"); if (i < 0 || j <= i) return null; try { return JSON.parse(s.slice(i, j + 1)); } catch { return null; } }
// gọi và bắt buộc nhận được kết quả có cấu trúc. kiem(r) trả danh sách lỗi dạng (rỗng = đạt): hỏng thì trả lại đúng lượt đó kèm lỗi, tối đa 3 lần.
// Lần cuối vẫn còn lỗi: nhan(r) = true thì nhận (lỗi nhẹ, máy tự sửa được), không thì báo hỏng.
export async function goiCoCauTruc(c: Ctx, viec: string, o: { sys: string; cc: J[]; msgs: J[]; toi: number; muc?: string; vai?: Vai; lan?: number; gioi?: number; mh?: string }, ten: string, kiem?: (r: J) => string[] | Promise<string[]>, nhan?: (r: J) => boolean): Promise<J> {
  let msgs = o.msgs, cuoi: J | null = null, mhCu: string | undefined, vi = ""; const lan = o.lan || 3;
  for (let i = 0; i < lan; i++) {
    const kq = await goiAI(c, i ? `${viec}#${i + 1}` : viec, { ...o, msgs, ep: ten, mhCu, khongDem: !kiem }); mhCu = kq.noi;
    if (kq.cat && i < lan - 1) { c.nhat.push({ luc: new Date().toISOString(), viec, tra_lai: `chạm trần ${o.toi} chữ, gọi lại với trần gấp đôi` }); o = { ...o, toi: Math.min(o.toi * 2, 128000) }; continue; }   // cổng báo "tool_use" cả khi bị cắt: không tin stop_reason
    let r = congCu(kq, ten) as J | null | undefined, tuChu = false; if (!r || !Object.keys(r).length) { const j = docJson(chuCua(kq)); r = j && Object.keys(j).length > 1 ? j : null; tuChu = !!r; }
    if (r) { cuoi = r; const loi = kiem ? await kiem(r) : []; if (!loi.length) return r; vi = loi.slice(0, 8).join("; "); c.nhat.push({ luc: new Date().toISOString(), viec, tra_lai: vi.slice(0, 400) }); }
    const cu = kq.khoi.find((x) => x.type === "tool_use" && x.name === ten);
    msgs = r && cu && !tuChu
      ? [...o.msgs, { role: "assistant", content: khoiTraLai(kq.khoi.filter((x) => x.type !== "tool_use" || x === cu)) }, { role: "user", content: [{ type: "tool_result", tool_use_id: cu.id, is_error: true, content: `Chưa nhận. ${vi}` }, { type: "text", text: "Sửa đúng các điểm trên rồi nộp lại trọn vẹn." }] }]
      : [...o.msgs, { role: "assistant", content: [{ type: "text", text: chuCua(kq).slice(0, 400) || "(chưa nộp)" }] }, { role: "user", content: [{ type: "text", text: `${vi ? "Chưa nhận: " + vi + ". " : ""}Hãy nộp kết quả bằng cách gọi công cụ ${ten}, không trả lời bằng lời.` }] }];
  }
  if (cuoi && (!nhan || nhan(cuoi))) return cuoi;
  throw new LoiAI(`AI không nộp được kết quả ${ten}${vi ? ": " + vi.slice(0, 160) : ""}`);
}

export async function kiemKhoa(): Promise<J[]> {   // kiểm khóa bằng danh sách mô hình của đúng nơi cấp khóa (không tốn token)
  const cfg = await rpc("_fn_bcai_ai", {}).catch(() => ({})), ds: J[] = (await rpc("fn_ai_khoa_ds2", { p_viec: "bao_cao" })) || [], kq: J[] = [];
  for (const k of ds) {
    try {
      const url = String(k.url || cfg?.url || "").replace(/\/+$/, ""), r = await fetch(url + "/v1/models", { headers: { "x-api-key": k.khoa, ...(k.chinh_hang ? {} : { Authorization: "Bearer " + k.khoa }), "anthropic-version": "2023-06-01" }, signal: AbortSignal.timeout(20000) }), t = await r.text();
      if (r.ok) { let j: J = {}; try { j = JSON.parse(t); } catch { /* */ } const mh = (j.data || j.models || []).map((m: J) => m.id || m.name).filter(Boolean); await rpc("fn_ai_khoa_bao", { p_ten: k.ten, p_ok: true, p_loi: null, p_mo_hinh: mh }); kq.push({ ten: k.ten, tot: true, mo_hinh: mh }); }
      else if ([401, 402, 403].includes(r.status) && !/rate.?limit/i.test(t)) { await rpc("fn_ai_khoa_bao", { p_ten: k.ten, p_ok: false, p_loi: `HTTP ${r.status}` }); kq.push({ ten: k.ten, tot: false, http: r.status }); }
      else kq.push({ ten: k.ten, bo_qua: r.status });   // 429 / 5xx / quá nhịp: không kết luận khóa hỏng
    } catch (e) { kq.push({ ten: k.ten, bo_qua: che((e as Error).message).slice(0, 80) }); }
  }
  return kq;
}

// lượng AI đã dùng hôm nay (cả đọc lẫn viết) của riêng phần báo cáo
export const daDung = async (): Promise<number> => Number(await rpc("fn_ai_bd_token", { p_nguoi: NGUOI, p_mo_hinh: "", p_vao: 0, p_ra: 0 }).catch(() => 0)) || 0;
