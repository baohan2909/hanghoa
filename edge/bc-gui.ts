// NS FLOW — Edge Function: bc-gui (NEW - 3.267.0, SQL 479): gửi TỆP số liệu và tờ bàn làm việc vào nhóm: số liệu sau giờ chốt 23 giờ, bàn làm việc 6 giờ sáng hôm sau (485, 486). Zalo có câu chào, câu nhắn trước các tờ bàn và lời chúc sau tệp cuối cùng (SQL 482, 485), không kèm tin nhắn nào khác.
//   NEW - 3.270.0 (SQL 484): bàn làm việc là tệp PDF; hình biểu đồ của câu trả lời (kieu 've') gửi thành ảnh, xem ngay trong khung chat.
//   Kênh do máy chủ quyết (_fn_gui_lay): 'zalo' (Zalo Bot) khi đã nối nhóm, chưa nối thì 'telegram'.
//   · Máy chủ gọi {viec:'gui', ds:[{b,id}]} + đầu x-bcai-khoa → gửi lần lượt, ghi kết quả từng tệp (_fn_gui_xong)
//   · Trợ lý gọi  {viec:'gui_hoi', ds:[số thứ tự zl_gui]} + đầu x-bcai-khoa → tệp người trong nhóm vừa nhờ (SQL 483)
//   · App gọi     {token, viec:'luu', ma}   → Quản trị dán mã token của bot: hỏi Zalo getMe, cất vào Vault, đặt địa chỉ nhận tin (setWebhook)
//   · App gọi     {token, viec:'thu'}       → gửi thử một tờ bàn và một tệp số liệu mới nhất
//   · App gọi     {token, viec:'mo', gid}   → mở tệp của lần hỏi thử trong app
//   · Zalo gọi    kèm đầu X-Bot-Api-Secret-Token → nối nhóm bằng mã 6 số; trong nhóm đã nối thì chuyển câu hỏi cho trợ lý zl-tro-ly (_fn_zl_nhan)
// Triển khai verify_jwt = false (tự xác thực như trên). Mã token không bao giờ trả về app hay ghi vào nhật ký.
// deno-lint-ignore-file no-explicit-any
declare const EdgeRuntime: any;
const SB_URL = Deno.env.get("SUPABASE_URL") || "", SB_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "", KHO = "pt-bao-cao-ai", AUTH = { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` };
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const tra = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, "Content-Type": "application/json" } }), nghi = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
const che = (s: unknown) => String((s as Error)?.message || s).replace(/bot[\w-]+:[\w-]+/g, "bot***").slice(0, 200);
async function rpc(fn: string, body: unknown): Promise<any> {
  for (let l = 0; ; l++) {
    const r = await fetch(`${SB_URL}/rest/v1/rpc/${fn}`, { method: "POST", headers: { ...AUTH, "Content-Type": "application/json", "Content-Profile": "chiahang", "Accept-Profile": "chiahang" }, body: JSON.stringify(body) }).catch(() => null);
    if (!r || (r.status >= 502 && r.status <= 524)) { if (l >= 3) throw new Error("Cổng dữ liệu bận"); await nghi(1000 + l * 700); continue; }
    const t = await r.text(); let j: any = null; try { j = t ? JSON.parse(t) : null; } catch { /* */ } if (r.status >= 300) throw new Error(j?.message || t.slice(0, 200)); return j;
  }
}
// tên tệp: khu vực đứng trước, ngắn gọn (điện thoại chỉ hiện được đoạn đầu); cùng cách đặt với tenTep của báo cáo mẫu 3
const TEP_KV: any = { TAT: "Toan he thong", HCM: "Ho Chi Minh", MB: "Mien Bac", TTN: "Trung Tay Nguyen", DNB: "Dong Nam Bo", TNB: "Tay Nam Bo" }, TEN_KV: any = { HCM: "Hồ Chí Minh", MB: "Miền Bắc", TTN: "Trung Tây Nguyên", DNB: "Đông Nam Bộ", TNB: "Tây Nam Bộ" };
const TEP_KIEU: any = { ngay: "So lieu chi tiet", tuan: "So lieu chi tiet tuan", pt: "Bao cao ngay", pt_tuan: "Bao cao tuan", hq: "Hieu qua cua hang", ban: "Ban lam viec" };
const nt = (s: string, g: string) => `${s.slice(8, 10)}${g}${s.slice(5, 7)}`;
const tenTep = (x: any) => x.kieu === "ve" ? "Hinh bieu do.png" : `${TEP_KV[x.kv] || x.kv} - ${TEP_KIEU[x.kieu] || x.kieu} ${x.tu ? nt(x.tu, "-") + " den " : ""}${nt(x.ngay, "-")}${x.hau_to ? " " + x.hau_to : ""}.${/\.png$/.test(x.duong || "") ? "png" : "pdf"}`;
const GOC: any = { zalo: "https://bot-api.zaloplatforms.com/bot", telegram: "https://api.telegram.org/bot" };
async function goi(kenh: string, bot: string, viec: string, body: FormData | any, ms = 60000): Promise<any> {
  try { const r = await fetch(`${GOC[kenh]}${bot}/${viec}`, { method: "POST", signal: AbortSignal.timeout(ms), ...(body instanceof FormData ? { body } : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }) }), j = await r.json().catch(() => ({})); return { ok: !!j.ok, result: j.result, ma: Number(j.error_code) || r.status, chu: String(j.description || "").slice(0, 160), cho: Number(j.parameters?.retry_after) || 0 }; }
  catch (e) { return { ok: false, ma: 0, chu: che(e) }; }
}
// một tệp: Zalo gửi hình thành ảnh (mở xem ngay) và PDF thành tệp; Telegram gửi hết dạng tệp để giữ nét
async function guiMot(g: any, x: any, im: boolean): Promise<any> {
  const kq: any = { ok: false, kenh: g.kenh, luc: new Date().toISOString() };
  try {
    const t = await fetch(`${SB_URL}/storage/v1/object/${KHO}/${x.duong}`, { headers: AUTH }); if (!t.ok) throw new Error("Không đọc được tệp");
    const ten = tenTep(x), hinh = /\.png$/.test(x.duong), tep = new File([await t.arrayBuffer()], ten, { type: hinh ? "image/png" : "application/pdf" });
    for (let l = 0; l < 3; l++) {
      const f = new FormData(); f.append("chat_id", String(g.chat)); let viec = "sendDocument";
      if (g.kenh === "zalo") { if (hinh) { viec = "sendPhoto"; f.append("photo", tep, ten); f.append("caption", x.kieu === "ve" ? String(x.ten || "") : `${TEN_KV[x.kv]} - Bàn làm việc ${x.tu ? `${nt(x.tu, "/")} đến ${nt(x.ngay, "/")}, trung bình một ngày` : nt(x.ngay, "/")}`); } else { viec = "sendFile"; f.append("file", tep, ten); f.append("file_name", ten); } }
      else { f.append("document", tep, ten); if (im) f.append("disable_notification", "true"); }
      const r = await goi(g.kenh, g.bot, viec, f, 90000); if (r.ok) return { ok: true, kenh: g.kenh, luc: new Date().toISOString(), tin: r.result?.message_id };
      kq.loi = `${g.kenh === "zalo" ? "Zalo" : "Telegram"} ${r.ma || ""} ${r.chu}`.trim(); kq.thu_lai = r.ma === 0 || r.ma >= 500 || (g.kenh === "telegram" && r.ma === 429);
      if (!kq.thu_lai || l === 2) break; await nghi(Math.min(30, r.cho || 3 + l * 4) * 1000);
    }
  } catch (e) { kq.loi = che(e); kq.thu_lai = true; }
  return kq;
}
// loiRieng = lời viết sẵn cho một lần gửi đặc biệt {chao, ban, cuoi, hau_to}; hau_to thêm vào tên tệp để phân biệt với tệp đã gửi trước (486)
async function gui(ds: any[], ghi = true, loiRieng: any = null) {
  const g = await rpc("_fn_gui_lay", { p_ds: ds }); if (!g?.bot || !g.chat || !g.ds?.length) { if (ghi) for (const e of ds) await rpc("_fn_gui_xong", { p_b: e.b, p_id: e.id, p: { ok: false, loi: "Chưa nối nhóm nhận hoặc chưa có tệp", thu_lai: true } }).catch(() => {}); throw new Error("Chưa nối nhóm nhận hoặc chưa có tệp"); }
  // 482: tệp số liệu trước, bàn làm việc sau; Zalo có câu chào đứng đầu và câu nhắn đứng trước các tờ bàn. Lời không gửi được thì vẫn gửi tệp
  g.ds = [...g.ds.filter((x: any) => x.kieu !== "ban"), ...g.ds.filter((x: any) => x.kieu === "ban")];
  if (loiRieng?.hau_to) for (const x of g.ds) x.hau_to = String(loiRieng.hau_to).replace(/[^\w ]/g, "").slice(0, 20);
  const loi: any = g.kenh === "zalo" ? loiRieng || await rpc("_fn_gui_loi", { p_ds: ds }).catch((e) => { console.error("bc-gui loi", che(e)); return {}; }) : {};
  const nhan = async (chu: any) => { if (!chu) return; const r = await goi("zalo", g.bot, "sendMessage", { chat_id: String(g.chat), text: String(chu).slice(0, 1990) }, 30000); if (!r.ok) console.error("bc-gui loi", r.ma, r.chu); await nghi(600); };
  await nhan(loi?.chao); let daBan = false;
  const kq: any[] = []; for (const [i, x] of g.ds.entries()) { if (x.kieu === "ban" && !daBan) { daBan = true; await nhan(loi?.ban); } const r = await guiMot(g, x, i > 0); kq.push({ ten: tenTep(x), ...r }); if (ghi) await rpc("_fn_gui_xong", { p_b: x.b, p_id: x.id, p: r }).catch((e) => console.error("bc-gui ghi", che(e))); await nghi(g.kenh === "telegram" ? 1200 : 500); }
  await nhan(loi?.cuoi); return kq;
}
// 483: tệp do người trong nhóm nhờ trợ lý gửi; mỗi dòng zl_gui một tệp, tệp làm hỏng thì báo lại một câu
// 487: bộ tệp gửi riêng anh Hân 6 giờ sáng cũng đi đường này: loi = {dau, cuoi} là lời trước và sau tệp, tệp hỏng thì máy tự gửi lại nên không xin lỗi
async function guiHoi(ids: number[], loi: any = null) {
  const g = await rpc("_fn_zl_gui_lay", { p_ids: ids }); if (!g?.bot || !g.ds?.length) return; const nhan = (chu: any) => (chu ? goi("zalo", g.bot, "sendMessage", { chat_id: String(g.ds[0].chat), text: String(chu).slice(0, 1990) }, 30000).then(() => nghi(600)) : null);
  await nhan(loi?.dau);
  for (const x of g.ds) {
    const r = x.hong || !x.duong ? { ok: false, loi: "Chưa tạo được tệp" } : await guiMot({ kenh: "zalo", bot: g.bot, chat: x.chat }, x, false);
    if (!r.ok && !loi) await goi("zalo", g.bot, "sendMessage", { chat_id: String(x.chat), text: `Dạ, em xin lỗi anh/chị, em chưa gửi được ${x.kieu === "ve" ? `hình "${x.ten}"` : `tệp ${tenTep(x)}`}. Anh/chị nhắn lại giúp em sau ít phút ạ.` }, 30000);
    await rpc("_fn_zl_gui_xong", { p_id: x.gid, p_ok: r.ok, p_loi: r.loi || null }).catch((e) => console.error("bc-gui hoi", che(e))); await nghi(500);
  }
  await nhan(loi?.cuoi);
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors }); if (req.method !== "POST") return tra({ ok: false }, 405);
  let b: any = {}; try { b = await req.json(); } catch { /* */ }
  const biMat = req.headers.get("x-bot-api-secret-token"), khoa = req.headers.get("x-bcai-khoa");
  try {
    if (biMat) { const r = await rpc("_fn_zl_nhan", { p_bi_mat: biMat, p: b?.result || b || {} }).catch(() => null); return tra({ ok: !!r?.ok }, r && !r.ok ? 403 : 200); }
    if (khoa) { if ((await rpc("_fn_bcai_khoa_dung", { p_khoa: khoa })) !== true) return tra({ ok: false }, 401); if (b.viec === "nhan") { const g = await rpc("_fn_zl_gui_lay", { p_ids: [] }), r = g?.bot && b.chat && b.chu ? await goi("zalo", g.bot, "sendMessage", { chat_id: String(b.chat), text: String(b.chu).slice(0, 1990) }, 30000) : { ok: false, chu: "Thiếu nơi nhận" }; return tra({ ok: r.ok, ma: (r as any).ma, loi: r.ok ? undefined : r.chu }); }   // 487: một câu nhắn riêng
      if (!["gui", "gui_hoi"].includes(b.viec) || !b.ds?.length) return tra({ ok: false }, 400); const v = (b.viec === "gui_hoi" ? guiHoi(b.ds, b.loi || null) : gui(b.ds, true, b.loi || null) as Promise<unknown>).catch((e) => console.error("bc-gui", che(e))); if (typeof EdgeRuntime !== "undefined") { EdgeRuntime.waitUntil(v); return tra({ ok: true, nhan: b.ds.length }); } await v; return tra({ ok: true }); }
    if (!/^[0-9a-f-]{36}$/i.test(String(b.token || ""))) return tra({ ok: false, loi: "Phiên đăng nhập không hợp lệ" }, 401);
    try { await rpc("_fn_zl_quyen_edge", { p_token: b.token }); } catch (e) { return tra({ ok: false, loi: che(e) }, 403); }
    if (b.viec === "luu") {
      const ma = String(b.ma || "").trim(); if (!/^[\w-]+:[\w-]{10,}$/.test(ma)) return tra({ ok: false, loi: "Mã token không đúng dạng. Mã đúng gồm một dãy số, dấu hai chấm, rồi một chuỗi chữ và số." }, 400);
      const me = await goi("zalo", ma, "getMe", {}, 20000); if (!me.ok) return tra({ ok: false, loi: me.ma ? "Zalo không nhận mã này. Chép lại nguyên mã trong tin nhắn Zalo gửi lúc tạo bot." : "Chưa kết nối được tới Zalo, thử lại sau ít phút" }, 400);
      const bot = { id: String(me.result?.id || ""), ten: me.result?.display_name || me.result?.account_name || "Bot Zalo", nhom_duoc: me.result?.can_join_groups ?? null };
      const s = await rpc("_fn_zl_luu", { p_token: b.token, p_ma: ma, p_bot: bot }), w = await goi("zalo", ma, "setWebhook", { url: `${SB_URL}/functions/v1/bc-gui`, secret_token: s }, 30000);
      return tra({ ok: true, bot, nghe: w.ok, loi: w.ok ? undefined : `Đã lưu mã nhưng chưa đặt được chỗ nhận tin: ${w.chu || w.ma}` });
    }
    if (b.viec === "mo") {   // tệp của lần hỏi thử trong app: đường mở tạm 10 phút
      const x = await rpc("_fn_zl_gui_tep", { p_gid: Number(b.gid) || 0 }); if (!x?.duong) return tra({ ok: false, loi: "Tệp chưa xong" }, 400);
      const k = await fetch(`${SB_URL}/storage/v1/object/sign/${KHO}/${x.duong}`, { method: "POST", headers: { ...AUTH, "Content-Type": "application/json" }, body: '{"expiresIn":600}' }), j = await k.json().catch(() => ({})); return j.signedURL ? tra({ ok: true, url: `${SB_URL}/storage/v1${j.signedURL}` }) : tra({ ok: false, loi: "Không mở được tệp" }, 500);
    }
    if (b.viec === "thu") {
      const ds = await rpc("_fn_gui_mau", {}); if (!ds?.length) return tra({ ok: false, loi: "Chưa có tệp nào để gửi thử" }, 400);
      const kq = await gui(ds, false), hong = kq.find((x: any) => !x.ok); await rpc("_fn_zl_dat", { p_k: "thu", p_v: { luc: new Date().toISOString(), ok: !hong, so: kq.filter((x: any) => x.ok).length, loi: hong?.loi || null, kenh: kq[0]?.kenh } }); return tra({ ok: !hong, so: kq.filter((x: any) => x.ok).length, loi: hong?.loi });
    }
    return tra({ ok: false, loi: "Việc không hợp lệ" }, 400);
  } catch (e) { const m = che(e); console.error("bc-gui", m); return tra({ ok: false, loi: m }, 500); }
});
