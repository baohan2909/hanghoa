// NS FLOW — Edge Function: pt-thoi-tiet  (THỜI TIẾT cho Phân tích khu vực · SQL 386)
//
// Luồng:  pg_cron 'pt_thoi_tiet' (phút 5 mỗi giờ) -> chiahang.fn_pt_tt_nhip()
//         -> net.http_post tới hàm này (đầu x-pt-khoa = khoá nội bộ trong Vault 'pt_tt_bi_mat')
//         -> trả 202 ngay, xử lý nền: đọc điểm thời tiết (_fn_pt_tt_diem_ds) -> gọi MET Norway Locationforecast 2.0
//            (compact) cho từng điểm -> _fn_pt_tt_nhan upsert pt_tt_gio (giờ hiện tại + 48 giờ tới).
// Nguồn: MET Norway (api.met.no) — miễn phí, được phép dùng thương mại, bắt buộc ghi nguồn "Dữ liệu thời tiết: MET Norway".
// Điều khoản MET: User-Agent định danh, tôn trọng Expires (không gọi lại trước hạn) và If-Modified-Since (nhận 304),
//                 toạ độ tối đa 4 chữ số thập phân, không gọi dồn dập (ở đây gọi lần lượt, 3 điểm một lượt, nghỉ giữa lượt).
// Gọi tay để thử: body { cho: true } -> chờ xử lý xong rồi trả kết quả; { ep: true } -> bỏ qua Expires / If-Modified-Since.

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

const UA = "NonSon-NSFLOW/1.0 https://dphh.nonson.vn";
const MET = "https://api.met.no/weatherapi/locationforecast/2.0/compact";
const GIO_TOI = 49;   // lấy giờ hiện tại + 48 giờ tới
const ngu = (ms: number) => new Promise((r) => setTimeout(r, ms));
const isoGio = (ms: number) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, "Z");

// tách chuỗi thời gian MET -> [[ISO giờ, mưa mm, nhiệt độ °C, symbol_code], ...]
// Giờ có next_1_hours lấy thẳng; đoạn xa chỉ có next_6_hours thì chia đều lượng mưa cho 6 giờ (không đè giờ đã có).
function tachGio(j: J): unknown[][] {
  const ts: J[] = j?.properties?.timeseries || [];
  const dau = Math.floor(Date.now() / 3600000) * 3600000;
  const han = dau + GIO_TOI * 3600000;
  const m = new Map<number, unknown[]>();
  for (const t of ts) {
    const g = Date.parse(String(t?.time || ""));
    if (!isFinite(g) || g >= han) continue;
    const d = t.data || {};
    const nhiet = d.instant?.details?.air_temperature ?? null;
    if (d.next_1_hours) {
      if (g < dau) continue;
      m.set(g, [isoGio(g), d.next_1_hours.details?.precipitation_amount ?? null, nhiet, d.next_1_hours.summary?.symbol_code ?? null]);
    } else if (d.next_6_hours) {
      const p = d.next_6_hours.details?.precipitation_amount;
      for (let k = 0; k < 6; k++) {
        const gk = g + k * 3600000;
        if (gk < dau || gk >= han || m.has(gk)) continue;
        m.set(gk, [isoGio(gk), p == null ? null : Math.round((p / 6) * 100) / 100, k === 0 ? nhiet : null, d.next_6_hours.summary?.symbol_code ?? null]);
      }
    }
  }
  return [...m.keys()].sort((a, b) => a - b).map((k) => m.get(k)!);
}

async function layDiem(p: J, ep: boolean): Promise<J> {
  const id = Number(p.id);
  if (!ep && p.het_han && Date.parse(p.het_han) > Date.now()) return { diem: id, tt: "chua_het_han" };
  const lat = Number(p.lat).toFixed(4), lon = Number(p.lng).toFixed(4);
  const hd: Record<string, string> = { "User-Agent": UA, Accept: "application/json" };
  if (!ep && p.sua_doi) hd["If-Modified-Since"] = String(p.sua_doi);
  let r: Response;
  try {
    r = await fetch(`${MET}?lat=${lat}&lon=${lon}`, { headers: hd, signal: AbortSignal.timeout(25000) });
  } catch (e) {
    return { diem: id, tt: "loi", loi: "Không kết nối được MET: " + String((e as Error)?.message || e).slice(0, 160) };
  }
  const exp = r.headers.get("expires");
  const het_han = exp && isFinite(Date.parse(exp)) ? new Date(Date.parse(exp)).toISOString() : null;
  const sua_doi = r.headers.get("last-modified");
  if (r.status === 304) { await r.body?.cancel(); return { diem: id, tt: "304", het_han, sua_doi }; }
  if (!r.ok) return { diem: id, tt: "loi", het_han, loi: `MET ${r.status}: ${(await r.text()).replace(/\s+/g, " ").slice(0, 160)}` };
  let j: J;
  try { j = await r.json(); } catch { return { diem: id, tt: "loi", het_han, loi: "MET trả dữ liệu không đọc được" }; }
  const gio = tachGio(j);
  if (!gio.length) return { diem: id, tt: "loi", het_han, sua_doi, loi: "MET không có số liệu theo giờ" };
  return { diem: id, tt: "200", het_han, sua_doi, gio };
}

async function chay(ep: boolean): Promise<J> {
  const t0 = Date.now();
  const ds: J[] = (await rpc("_fn_pt_tt_diem_ds", {})) || [];
  const kq: J[] = [];
  for (let i = 0; i < ds.length; i += 3) {
    kq.push(...await Promise.all(ds.slice(i, i + 3).map((p) => layDiem(p, ep))));
    if (i + 3 < ds.length) await ngu(400);
  }
  const nhan = await rpc("_fn_pt_tt_nhan", { p_ds: kq });
  const dem: J = {};
  kq.forEach((x) => { dem[x.tt] = (dem[x.tt] || 0) + 1; });
  return { ok: true, ms: Date.now() - t0, diem: ds.length, trang_thai: dem, nhan, loi: kq.filter((x) => x.tt === "loi").map((x) => `${x.diem}: ${x.loi}`).slice(0, 5) };
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return tra({ ok: false }, 405);
  if (!SB_URL || !SB_KEY) return tra({ ok: false, loi: "Thiếu cấu hình máy chủ" }, 500);
  const khoa = req.headers.get("x-pt-khoa") || "";
  const dung = await rpc("_fn_pt_tt_khoa_dung", { p_khoa: khoa }).catch(() => false);
  if (dung !== true) return tra({ ok: false }, 401);
  let body: J = {};
  try { body = await req.json(); } catch { /* */ }
  const ep = body.ep === true;
  if (body.cho === true) {
    try { return tra(await chay(ep)); } catch (e) { return tra({ ok: false, loi: String((e as Error)?.message || e).slice(0, 300) }, 500); }
  }
  const viec = chay(ep)
    .then((k) => console.log("pt-thoi-tiet", JSON.stringify(k)))
    .catch((e) => console.error("pt-thoi-tiet loi", String((e as Error)?.message || e).slice(0, 300)));
  // deno-lint-ignore no-explicit-any
  const er = (globalThis as any).EdgeRuntime;
  if (er?.waitUntil) er.waitUntil(viec); else await viec;
  return tra({ ok: true, nhan: true }, 202);
});
