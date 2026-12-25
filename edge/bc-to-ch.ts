// NS FLOW — Edge Function: bc-to-ch (NEW - tờ cửa hàng): mỗi cửa hàng một tờ A4 hai mặt, in theo khu vực để kẹp vào bảng doanh thu, không dùng AI.
//   · App gọi  {token, kv, den, n, ch}  → số liệu _fn_tch_app (tự kiểm quyền khu vực theo token) → ảnh sản phẩm → vẽ PDF
//     → lưu kho riêng tư `pt-bao-cao-ai` (tch/<khu vực>/<năm-tháng>/…) → link tải ký 10 phút {ok, url, xem, ten, trang, so_ch, canh}
//     ch rỗng = cả khu vực. Thiếu ảnh nào thì vẫn vẽ, không chờ.
//   · Máy chủ gọi {kv, den, n, ch} + đầu x-bcai-khoa → cùng việc, số liệu lấy thẳng _fn_tch, trả thêm thời gian từng bước
// Tắt kiểm JWT ở cổng (tự xác thực như trên). Phần vẽ (src/lib/bcai/tch/*) nạp theo đúng một commit của repo công khai, gói vào hàm lúc triển khai.
// TRIỂN KHAI: đẩy commit → thay __COMMIT__ bằng mã commit đầy đủ → triển khai index.ts, verify_jwt = false. Sửa phần vẽ thì phải triển khai lại.
// deno-lint-ignore-file no-explicit-any
import PDFDocument from "npm:@foliojs-fork/pdfkit@0.15.3";
import { Buffer } from "node:buffer";
// @ts-ignore: lõi JS thuần, không có khai báo kiểu
import * as loi from "https://cdn.jsdelivr.net/gh/baohan2909/hanghoa@__COMMIT__/src/lib/bcai/tch/to.js";
const { dungTo, maAnhTo, tenTepTo } = loi as any;

const SB_URL = Deno.env.get("SUPABASE_URL") || "", SB_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "", KHO = "pt-bao-cao-ai", LO_ANH = 60;
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const tra = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, "Content-Type": "application/json" } });
const AUTH = { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` }, nghi = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
// không để lộ khóa máy chủ và mã phiên của người dùng trong nhật ký
const che = (s: string) => (SB_KEY ? String(s).replaceAll(SB_KEY, "***") : String(s)).replace(/eyJ[\w-]+\.[\w-]+\.[\w-]+/g, "***").replace(/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/gi, "***");
class LoiSo extends Error { ma: string; constructor(m: string, ma: string) { super(m); this.ma = ma; } }
async function rpc(fn: string, body: unknown, lai = 3): Promise<any> {
  for (let l = 0; ; l++) {
    const r = await fetch(`${SB_URL}/rest/v1/rpc/${fn}`, { method: "POST", headers: { ...AUTH, "Content-Type": "application/json", "Content-Profile": "chiahang", "Accept-Profile": "chiahang" }, body: JSON.stringify(body) }).catch(() => null);
    if (!r || (r.status >= 502 && r.status <= 524)) { if (l >= lai) throw new Error("Cổng dữ liệu bận"); await nghi(1000 + l * 700); continue; }
    const t = await r.text(); let j: any = null; try { j = t ? JSON.parse(t) : null; } catch { /* */ } if (r.status >= 300) throw new LoiSo(j?.message || t.slice(0, 200), String(j?.code || "")); return j;
  }
}
let phong: Promise<Record<string, Buffer>> | null = null;
function napPhong() {
  if (!phong) { phong = Promise.all([["R", "Regular"], ["M", "Medium"], ["S", "SemiBold"], ["B", "Bold"]].map(async ([k, f]) => {
    for (const g of ["https://dphh.nonson.vn/fonts/", "https://raw.githubusercontent.com/google/fonts/main/ofl/bevietnampro/"]) { try { const r = await fetch(`${g}BeVietnamPro-${f}.ttf`, { signal: AbortSignal.timeout(12000) }), b = new Uint8Array(await r.arrayBuffer()); if (r.ok && b.length > 20000 && b[0] === 0 && b[1] === 1) return [k, Buffer.from(b)] as const; } catch { /* nguồn sau */ } }
    throw new Error("Không tải được phông " + f); })).then((x) => Object.fromEntries(x) as Record<string, Buffer>); phong.catch(() => { phong = null; }); }
  return phong;
}
// ảnh nhỏ của sản phẩm, lấy từng lô vì gói lớn; lô nào hỏng thì bỏ qua lô đó
async function napAnh(mm: string[]) {
  const anh = new Map<string, Buffer>(), lo: string[][] = []; for (let i = 0; i < mm.length; i += LO_ANH) lo.push(mm.slice(i, i + LO_ANH));
  for (let i = 0; i < lo.length; i += 3) await Promise.all(lo.slice(i, i + 3).map(async (p) => {
    const a = await rpc("_fn_bk_anh_b64", { p_mm: p }, 1).catch((e) => { console.warn("bc-to-ch: thiếu một lô ảnh,", che(e?.message || e)); return null; });
    for (const [k, v] of Object.entries(a || {})) { const b = Buffer.from(String(v || "").split(",")[1] || "", "base64"); if (b.length) anh.set(k, b); }
  }));
  return anh;
}
const NGAY_HOM_NAY = () => new Date(Date.now() + 7 * 36e5).toISOString();
type Vao = { token: string; kv: string; den: string; n: number; ch: string[] | null };
// kiểm dữ liệu gửi lên; sai thì trả câu báo cho người dùng
function kiem(b: any, may = false): Vao | string {
  const token = may ? "" : String(b?.token || ""), kv = String(b?.kv || ""), den = String(b?.den || ""), n = Number(b?.n), ch = b?.ch == null ? [] : b.ch;
  if (!may && !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(token)) return "Phiên đăng nhập không hợp lệ";
  if (!["MB", "TTN", "HCM", "DNB", "TNB"].includes(kv)) return "Chưa chọn khu vực";
  const d = /^\d{4}-\d{2}-\d{2}$/.test(den) ? new Date(den + "T12:00:00Z") : null; if (!d || isNaN(+d) || d.toISOString().slice(0, 10) !== den) return "Ngày không hợp lệ";
  if (den > NGAY_HOM_NAY().slice(0, 10)) return "Ngày chọn chưa tới";
  if (!Number.isInteger(n) || n < 7 || n > 60) return "Số ngày phải từ 7 đến 60";
  if (!Array.isArray(ch) || ch.length > 60) return "Chỉ chọn được tối đa 60 cửa hàng một lần";
  if (!ch.every((m) => typeof m === "string" && /^(CH|DB)\d{5}$/.test(m))) return "Mã cửa hàng không hợp lệ";
  return { token, kv, den, n, ch: ch.length ? [...new Set(ch as string[])] : null };
}
async function lam(v: Vao) {
  const t0 = performance.now(), cho = napPhong(); cho.catch(() => {});
  const goi = await rpc(v.token ? "_fn_tch_app" : "_fn_tch", { ...(v.token ? { p_token: v.token } : {}), p_kv: v.kv, p_den: v.den, p_n: v.n, p_ch: v.ch }, 1), so_ch = goi?.ch?.length || 0; if (!so_ch) throw new LoiSo("Không có cửa hàng nào để in", "P0001");
  const t1 = performance.now(), mm = [...new Set((maAnhTo(goi) || []) as string[])], [F, anh] = await Promise.all([cho, napAnh(mm)]), t2 = performance.now();
  const thieu = mm.filter((m) => !anh.has(m)); if (thieu.length) await rpc("_fn_bk_anh_can", { p_mm: thieu }, 0).catch(() => {});   // xếp tải ảnh còn thiếu, lần in sau sẽ có
  const x = dungTo(goi, PDFDocument, F, { anh }), manh: Uint8Array[] = []; await new Promise<void>((ok, hong) => { x.doc.on("data", (c: Uint8Array) => manh.push(c)); x.doc.on("end", () => ok()); x.doc.on("error", hong); x.doc.end(); });
  const tep = Buffer.concat(manh as any), t3 = performance.now(), luc = NGAY_HOM_NAY(), duong = `tch/${v.kv}/${v.den.slice(0, 7)}/${v.den}-${v.n}-${luc.slice(11, 19).replace(/:/g, "")}-${crypto.randomUUID().slice(0, 4)}.pdf`;   // 4 ký tự cuối: hai người cùng tạo một giây không ghi đè nhau
  const r = await fetch(`${SB_URL}/storage/v1/object/${KHO}/${duong}`, { method: "POST", headers: { ...AUTH, "Content-Type": "application/pdf" }, body: tep as unknown as BodyInit }); if (!r.ok) throw new Error("Không lưu được tệp: " + (await r.text()).slice(0, 160));
  const k = await fetch(`${SB_URL}/storage/v1/object/sign/${KHO}/${duong}`, { method: "POST", headers: { ...AUTH, "Content-Type": "application/json" }, body: JSON.stringify({ expiresIn: 600 }) }), j = await k.json().catch(() => ({})); if (!k.ok || !j.signedURL) throw new Error("Không tạo được đường tải");
  const ten = tenTepTo(goi), xem = `${SB_URL}/storage/v1${j.signedURL}`, canh = x.canh || []; for (const c of canh.slice(0, 20)) console.warn("bc-to-ch", v.kv, c);
  console.log("bc-to-ch", JSON.stringify({ kv: v.kv, n: v.n, so_ch, trang: x.trang, byte: tep.length, anh: anh.size, thieu_anh: mm.length - anh.size, canh: canh.length, ms: { so: Math.round(t1 - t0), anh: Math.round(t2 - t1), ve: Math.round(t3 - t2) } }));
  return { url: `${xem}&download=${encodeURIComponent(ten)}`, xem, ten, trang: x.trang, so_ch, canh: canh.length, ...(v.token ? {} : { byte: tep.length, anh: anh.size, thieu_anh: mm.length - anh.size, canh_ds: canh.slice(0, 5), ms: [t1 - t0, t2 - t1, t3 - t2].map(Math.round) }) };
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors }); if (req.method !== "POST") return tra({ ok: false }, 405);
  let b: any = {}; try { b = await req.json(); } catch { /* */ }
  const khoa = req.headers.get("x-bcai-khoa") || ""; if (khoa && (await rpc("_fn_bcai_khoa_dung", { p_khoa: khoa }).catch(() => false)) !== true) return tra({ ok: false }, 401);
  const v = kiem(b, !!khoa); if (typeof v === "string") return tra({ ok: false, loi: v }, v.startsWith("Phiên") ? 401 : 400);
  try { return tra({ ok: true, ...(await lam(v)) }); } catch (e) {
    const ma = e instanceof LoiSo ? e.ma : "", m = che((e as Error)?.message || String(e)).slice(0, 300); console.error("bc-to-ch", v.kv, v.den, v.n, ma, m);
    // câu do hàm số liệu tự báo (không có quyền, hết phiên…) thì đưa nguyên văn; lỗi kỹ thuật thì nói gọn cho người dùng
    if (ma === "P0001" || (ma && /[à-ỹđ]/i.test(m))) return tra({ ok: false, loi: m }, 403);
    return tra({ ok: false, loi: ma === "57014" ? "Lấy số liệu quá lâu. Chọn ít ngày hoặc ít cửa hàng hơn rồi thử lại." : ma ? "Chưa lấy được số liệu, thử lại sau ít phút." : m }, 500);
  }
});
