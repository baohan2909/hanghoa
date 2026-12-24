// NS FLOW — Edge Function: bc-bao-cao (NEW - 3.243.0, SQL 398) — CHƯA TRIỂN KHAI (deploy khi anh duyệt; tắt kiểm JWT ở cổng như pt-bao-cao)
// Gửi BÁO CÁO DOANH THU & HÀNG HÓA (ngày / tuần / tháng, theo phạm vi quyền: Toàn hệ thống · khu vực · Online công ty · Online cửa hàng)
// đã duyệt sang nhóm Telegram: tin nhắn nhận định + tệp PDF A4.
//   App dựng PDF trên máy (pdfmake) rồi gửi lên đây cùng token đăng nhập app; hàm kiểm token + quyền phạm vi + quyền duyệt
//   bằng chiahang._fn_bc_in_gui_dl (chỉ service_role gọi được), lấy nhóm nhận + khoá bot trong cơ sở dữ liệu — app không thấy khoá.
//   Gửi xong ghi trạng thái "Đã gửi" + nhật ký bằng chiahang._fn_bc_in_gui_xong.
//   KHÔNG đụng pt-bao-cao (báo cáo Phân tích khu vực đang chạy).
const SB_URL = Deno.env.get("SUPABASE_URL") || "";
const SB_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
type J = Record<string, unknown>;
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const tra = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, "Content-Type": "application/json" } });
const H = { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}`, "Content-Type": "application/json", "Content-Profile": "chiahang", "Accept-Profile": "chiahang" };
async function rpc(fn: string, body: unknown): Promise<any> {   // eslint-disable-line @typescript-eslint/no-explicit-any
  const r = await fetch(`${SB_URL}/rest/v1/rpc/${fn}`, { method: "POST", headers: H, body: JSON.stringify(body) });
  const t = await r.text();
  let j: unknown = null; try { j = JSON.parse(t); } catch { /* */ }
  if (r.status >= 300) throw new Error(((j as J)?.message as string) || t.slice(0, 300));
  return j;
}
const anKhoa = (s: string) => String(s || "").replace(/bot\d+:[A-Za-z0-9_-]+/g, "bot***");
const esc = (s: string) => String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
async function tg(token: string, method: string, body: FormData | J): Promise<J> {
  let loi = "";
  for (let lan = 1; lan <= 4; lan++) {
    let r: Response;
    try {
      r = await fetch(`https://api.telegram.org/bot${token}/${method}`, body instanceof FormData
        ? { method: "POST", body, signal: AbortSignal.timeout(90000) }
        : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(30000) });
    } catch (e) {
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
const ngay = (s: string) => { const [y, m, d] = String(s).slice(0, 10).split("-"); return `${d}/${m}/${y}`; };
const KIEU: Record<string, [string, string]> = { ngay: ["NGÀY", "Báo cáo ngày"], tuan: ["TUẦN", "Báo cáo tuần"], thang: ["THÁNG", "Báo cáo tháng"] };
function kyChu(kieu: string, tu: string, den: string) {
  if (kieu === "ngay" || tu === den) return "Ngày " + ngay(den);
  if (kieu === "thang") {
    const [y, m, d] = String(den).slice(0, 10).split("-").map(Number);
    const cuoi = new Date(Date.UTC(y, m, 0)).getUTCDate();
    return `Tháng ${String(m).padStart(2, "0")}/${y}` + (d === cuoi ? "" : ` (${ngay(tu).slice(0, 5)} – ${ngay(den).slice(0, 5)})`);
  }
  return ngay(tu).slice(0, 5) + " – " + ngay(den);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return tra({ ok: false }, 405);
  try {
    const fd = await req.formData();
    const token = String(fd.get("token") || "");
    const id = Number(fd.get("id"));
    const tep = fd.get("pdf");
    if (!/^[0-9a-f-]{36}$/i.test(token) || !id) return tra({ ok: false, loi: "Thiếu thông tin" }, 400);
    if (!(tep instanceof File) || tep.size < 500 || tep.size > 20 * 1024 * 1024) return tra({ ok: false, loi: "Tệp PDF không hợp lệ" }, 400);
    let dl: J;
    try { dl = await rpc("_fn_bc_in_gui_dl", { p_token: token, p_id: id }); }
    catch (e) { return tra({ ok: false, loi: String((e as Error).message || e).slice(0, 200) }, 403); }
    const bot = String(dl.bot || "");
    if (!bot) return tra({ ok: false, loi: "Chưa cấu hình bot Telegram" }, 500);
    const [kieuHoa, kieuChu] = KIEU[String(dl.kieu)] || KIEU.tuan;
    const pv = String(dl.ten_pham_vi || dl.pham_vi || "");
    const ky = kyChu(String(dl.kieu), String(dl.tu), String(dl.den));
    const tieu = `<b>BÁO CÁO ${kieuHoa} · ${esc(pv.toUpperCase())}</b>\n${ky}`;
    // tin 1: nhận định (chia đoạn ≤ 3800 ký tự; dòng "Đề xuất:" / "Lưu ý:" in đậm nhãn); tin 2: tệp PDF
    const loi: string[] = [];
    const dong = String(dl.nhan_dinh || "").split("\n").filter((x) => x.trim());
    let doan = tieu + "\n";
    const doanDs: string[] = [];
    for (const x of dong) {
      const m = x.trim().match(/^(Đề xuất|Lưu ý)\s*:\s*(.*)$/i);
      const them = "\n• " + (m ? `<b>${esc(m[1])}:</b> ${esc(m[2])}` : esc(x.trim()));
      if ((doan + them).length > 3800) { doanDs.push(doan); doan = them.trimStart(); } else doan += them;
    }
    doanDs.push(doan);
    for (const d of doanDs) {
      const r = await tg(bot, "sendMessage", { chat_id: dl.chat, text: d, parse_mode: "HTML", disable_web_page_preview: true });
      if (!r.ok) loi.push(String(r.loi));
    }
    const f = new FormData();
    f.append("chat_id", String(dl.chat));
    f.append("caption", `${kieuChu} · ${pv} · ${ky} · duyệt bởi ${dl.ten_nguoi || dl.nguoi}`.slice(0, 1000));
    const ten = String(fd.get("ten") || `Bao cao ${String(dl.pham_vi || "")} ${String(dl.den)}.pdf`).replace(/[^\p{L}\p{N} ._-]/gu, "").slice(0, 120) || "bao-cao.pdf";
    f.append("document", new File([await tep.arrayBuffer()], ten.endsWith(".pdf") ? ten : ten + ".pdf", { type: "application/pdf" }));
    const r2 = await tg(bot, "sendDocument", f);
    if (!r2.ok) loi.push(String(r2.loi));
    if (!r2.ok) return tra({ ok: false, loi: "Không gửi được tệp PDF sang Telegram: " + loi.join(" | ").slice(0, 300) }, 502);
    await rpc("_fn_bc_in_gui_xong", { p_id: id, p_nguoi: String(dl.nguoi || ""), p_ten_nguoi: String(dl.ten_nguoi || ""), p_nhom: String(dl.ten_nhom || dl.chat) });
    return tra({ ok: true, nhom: dl.ten_nhom || dl.chat, canh_bao: loi.length ? loi.join(" | ").slice(0, 300) : null });
  } catch (e) {
    return tra({ ok: false, loi: anKhoa(String((e as Error)?.message || e)).slice(0, 300) }, 500);
  }
});
