// NS FLOW — Edge Function: pt-bcai-nghe  (GÓP Ý BÁO CÁO QUA TELEGRAM · phần NHẬN TIN · SQL 438)
// Telegram gọi vào đây mỗi khi có tin gửi tới bot gửi báo cáo. Hàm này chỉ lọc và lưu, không gọi AI, không sửa báo cáo:
//   • sai mã bí mật (đầu X-Telegram-Bot-Api-Secret-Token) → từ chối
//   • rút gọn tin về đúng các trường cần, đưa cho _fn_bcai_ph_nhan: cơ sở dữ liệu quyết định có phải góp ý không, người gửi có được phép không
//   • chỉ nhắn lại khi cơ sở dữ liệu cho phép (duoc_nhan), và chỉ nhắn vào nhóm đã cấu hình, không bao giờ theo mã nhóm trong tin
// Chữ trong tin là dữ liệu không tin cậy: không chạy, không in ra log. Phần hiểu và sửa nằm ở pt-bcai-ph.
// DEPLOY: verify_jwt = false (Telegram không gửi JWT; tự kiểm mã bí mật).
declare const Deno: { env: { get(k: string): string | undefined }; serve(f: (r: Request) => Promise<Response>): void };
type J = Record<string, any>;   // eslint-disable-line @typescript-eslint/no-explicit-any
const U = Deno.env.get("SUPABASE_URL") || "", S = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const che = (s: unknown) => String(s ?? "").replace(/bot\d+:[A-Za-z0-9_-]+/g, "bot***").slice(0, 200);
async function rpc(fn: string, a: unknown): Promise<J> {
  const h: Record<string, string> = { "Content-Type": "application/json", apikey: S, "Content-Profile": "chiahang", "Accept-Profile": "chiahang" };
  if (!S.startsWith("sb_")) h.Authorization = "Bearer " + S;
  const r = await fetch(`${U}/rest/v1/rpc/${fn}`, { method: "POST", headers: h, body: JSON.stringify(a), signal: AbortSignal.timeout(15000) }), t = await r.text();
  if (!r.ok) throw new Error(`${fn} ${r.status}`);
  return t ? JSON.parse(t) : null;
}
const lonNhat = (a: J[]) => [...a].filter((x) => x?.file_id && (x.file_size || 0) < 5e6 && Math.max(x.width || 0, x.height || 0) <= 2000).sort((x, y) => (y.width || 0) - (x.width || 0))[0] || a[0];
// chỉ giữ các trường cần dùng
export function rutGon(u: J): J | null {
  const m: J | undefined = u?.message || u?.edited_message; if (!m?.chat?.id || !m.message_id || !m.from?.id) return null;
  const d: J | undefined = m.document, hinhTep = d && /^image\/(jpeg|png|webp)$/.test(String(d.mime_type || "")) && (d.file_size || 0) < 5e6, chuTep = d && (/^text\/plain/.test(String(d.mime_type || "")) || /\.txt$/i.test(String(d.file_name || ""))) && (d.file_size || 0) < 200000;
  const anh = Array.isArray(m.photo) && m.photo.length ? [lonNhat(m.photo).file_id] : hinhTep ? [d!.file_id] : null, r: J | undefined = m.reply_to_message;
  return {
    chat: m.chat.id, msg: m.message_id, luc: m.date, tu: { id: m.from.id, ten: [m.from.first_name, m.from.last_name].filter(Boolean).join(" ").slice(0, 80), ten_dn: m.from.username || null, bot: !!m.from.is_bot },
    chu: String(m.text ?? m.caption ?? "").slice(0, 8000), ...(r?.message_id ? { rep: r.message_id, rep_bot: String(r.from?.id || "") } : {}), ...(m.quote?.text ? { trich: String(m.quote.text).slice(0, 600) } : {}),
    ...(anh ? { anh } : {}), ...(chuTep ? { tep: d!.file_id } : {}), ...(m.voice || m.audio || m.video_note ? { thoai: true } : {}), ...(u.edited_message ? { sua: true } : {}), ...(m.migrate_to_chat_id ? { doi_nhom: String(m.migrate_to_chat_id) } : {}),
  };
}
async function nhan(tin: J[], goc: J): Promise<void> {
  const b = await rpc("_fn_bcai_ph_bot", {}); if (!b?.bot || !b.chat || b.tra_loi !== true) return;
  for (const t of tin.slice(0, 2)) {
    const r = await fetch(`https://api.telegram.org/bot${b.bot}/sendMessage`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chat_id: b.chat, text: t.chu, reply_parameters: { message_id: t.tra, allow_sending_without_reply: true } }), signal: AbortSignal.timeout(15000) }), j: J = await r.json().catch(() => ({}));
    if (j.ok) await rpc("_fn_bcai_ph_tin_ghi", { p_goc: t.goc ?? null, p_ph: goc.ph_id ?? null, p_msg: j.result?.message_id, p_loai: t.loai }); else console.error("pt-bcai-nghe: chưa nhắn được,", r.status);
  }
}
Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("", { status: 405 });
  const ma = req.headers.get("x-telegram-bot-api-secret-token") || ""; if (!/^[0-9a-f]{64}$/.test(ma)) return new Response("", { status: 401 });
  let p: J | null = null; try { p = rutGon(JSON.parse((await req.text()).slice(0, 200000))); } catch { /* gói hỏng: bỏ */ }
  if (!p) return new Response("ok");
  try {
    const k = await rpc("_fn_bcai_ph_nhan", { p_bi_mat: ma, p }); if (k?.tu_choi) return new Response("", { status: 401 });
    if (k?.duoc_nhan === true && k.tin?.length) await nhan(k.tin, k).catch((e) => console.error("pt-bcai-nghe: nhắn lại", che((e as Error)?.message)));
    return new Response("ok");
  } catch (e) { console.error("pt-bcai-nghe:", che((e as Error)?.message)); return new Response("", { status: 500 }); }   // Telegram tự gửi lại; tin trùng thì cơ sở dữ liệu bỏ qua
});
