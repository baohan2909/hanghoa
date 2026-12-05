// NS FLOW — Edge Function: bao-cao-hh (NEW - v3.179.2)
// Báo cáo hàng hóa — ĐƯỜNG KỲ DÀI. App gọi bằng khoá anon bị giới hạn 3 giây / câu lệnh; báo cáo phạm vi rộng × kỳ dài
// (vd Toàn hệ thống 6 tháng) có thể cần 3–30 giây → chạy ở đây bằng kết nối thẳng cơ sở dữ liệu, giới hạn 90 giây / lệnh.
// Chỉ gọi đúng 5 hàm báo cáo (danh sách cố định); mỗi hàm tự kiểm token đăng nhập app + quyền (fn_kiem / _fn_bc_u):
//   Quản trị, Điều phối xem mọi phạm vi; tài khoản cửa hàng bị ép về cửa hàng mình.
//   (Tự xác thực bằng token app nên tắt kiểm JWT ở cổng — token là UUID ngẫu nhiên, sai là bị từ chối ngay.)
//   Tham số truyền dạng chữ rồi ép kiểu (::text::jsonb) — tránh thư viện tự mã hoá JSON 2 lần.
// fn_bc_lam: lặp làm mới bảng đệm từng lượt ngắn (mỗi lượt 1 giao dịch, ghi luôn) tới khi hết ngày cũ hoặc ~25 giây.
import postgres from "npm:postgres@3.4.5";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
const tra = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: cors });

let sql: ReturnType<typeof postgres> | null = null;
const db = () => (sql ??= postgres(Deno.env.get("SUPABASE_DB_URL")!, { prepare: false, max: 3, idle_timeout: 30, connect_timeout: 15 }));

type Kq = Record<string, unknown> & { cho?: number; nap?: number };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return tra({ ok: false, loi: "Chỉ nhận POST" }, 405);
  let b: Record<string, unknown> = {};
  try { b = await req.json(); } catch { return tra({ ok: false, loi: "Body không phải JSON" }, 400); }
  const ham = String(b.ham || "");
  const tok = String(b.p_token || "");
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(tok)) return tra({ ok: false, loi: "Phiên hết hạn — đăng nhập lại" }, 401);
  const loc = JSON.stringify(b.p_loc ?? {});
  const k = String(b.p_k ?? "");
  try {
    const s = db();
    if (ham === "fn_bc_lam") {
      const t0 = Date.now();
      let kq: Kq | null = null;
      for (let i = 0; i < 40; i++) {
        const r = await s.begin(async (t) => {
          await t`set local statement_timeout = '30s'`;
          return (await t`select chiahang.fn_bc_lam(${tok}::text::uuid, ${loc}::text::jsonb) kq`)[0].kq as Kq;
        });
        kq = kq ? { ...r, nap: (kq.nap || 0) + (r.nap || 0), kt: Number(kq.kt || 0) + Number(r.kt || 0) } : r;
        if (!((r.cho ?? 0) > 0) || Date.now() - t0 > 25000) break;   // cho = -1: người khác đang làm mới → trả luôn
      }
      return tra({ ok: true, kq });
    }
    const kq = await s.begin(async (t) => {
      await t`set local statement_timeout = '90s'`;
      switch (ham) {
        case "fn_bc_ban": return (await t`select chiahang.fn_bc_ban(${tok}::text::uuid, ${loc}::text::jsonb) kq`)[0].kq;
        case "fn_bc_ton": return (await t`select chiahang.fn_bc_ton(${tok}::text::uuid, ${loc}::text::jsonb) kq`)[0].kq;
        case "fn_bc_kh": return (await t`select chiahang.fn_bc_kh(${tok}::text::uuid, ${loc}::text::jsonb) kq`)[0].kq;
        case "fn_bc_sp": return (await t`select chiahang.fn_bc_sp(${tok}::text::uuid, ${loc}::text::jsonb, ${k}) kq`)[0].kq;
        default: throw Object.assign(new Error("Hàm không được phép"), { code: "HAM" });
      }
    });
    return tra({ ok: true, kq });
  } catch (e) {
    const er = e as { message?: string; code?: string };
    return tra({ ok: false, loi: String(er.message || e), ma: er.code || null }, er.code === "HAM" ? 400 : 500);
  }
});
