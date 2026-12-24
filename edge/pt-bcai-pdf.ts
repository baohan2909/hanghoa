// NS FLOW — Edge Function: pt-bcai-pdf (NEW - 3.243.0, SQL 407; 25/12: trang đầu một phút, báo cáo tuần, giờ công hai cách tính, không in tên nhân viên — SQL 414)
// Dựng bản PDF A4 của BÁO CÁO AI (Phân tích khu vực) từ pt_bcai.goi + pt_bcai.bao_cao, lưu kho riêng tư `pt-bao-cao-ai`.
//   · Máy chủ gọi:  POST {id} + đầu x-bcai-khoa (khóa nội bộ, kiểm bằng _fn_bcai_khoa_dung) → dựng, lưu, ghi pt_bcai.pdf_duong / pdf_byte → {ok, duong, byte, trang, ms}; thêm link:true thì kèm url ký 10 phút
//   · App gọi:      POST {token, id} → kiểm quyền xem + khu vực bằng _fn_bcai_pdf_quyen; đã có bản thì trả link ký 10 phút, chưa có thì dựng ngay → {ok, url, ten}
// Tắt kiểm JWT ở cổng (tự xác thực như trên). Lõi dựng tài liệu (src/lib/bcai/*) nạp theo đúng một commit của repo công khai và được gói vào hàm LÚC TRIỂN KHAI: khi chạy không gọi GitHub, mã máy chủ luôn giống repo.
//
// TRIỂN KHAI: đẩy commit lên GitHub → node edge/dong-goi-bcai.mjs <thư mục ra> <mã commit đầy đủ> → triển khai tệp index.ts vừa tạo, verify_jwt = false. Sửa src/lib/bcai/* thì phải làm lại, nếu không PDF khác trang đọc.
// deno-lint-ignore-file no-explicit-any
import PdfPrinter from "npm:pdfmake@0.2.23";
import PDFDocument from "npm:@foliojs-fork/pdfkit@0.15.3";
import { Buffer } from "node:buffer";
// @ts-ignore: lõi JS thuần, không có khai báo kiểu
import * as loi from "https://cdn.jsdelivr.net/gh/baohan2909/hanghoa@__COMMIT__/src/lib/bcai/pdf.js";
// @ts-ignore: bản 2, báo cáo toàn diện khu vực (3.246.0, SQL 435): vẽ thẳng bằng pdfkit, có ảnh sản phẩm
import * as ban2 from "https://cdn.jsdelivr.net/gh/baohan2909/hanghoa@__COMMIT__/src/lib/bcai/bk/bao.js";
const { lapTaiLieu, PHONG_TEP, tenTepBcai } = loi as any;
const BAN = '__BAN__';

const SB_URL = Deno.env.get("SUPABASE_URL") || "";
const SB_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const KHO_TEP = "pt-bao-cao-ai";
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const tra = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, "Content-Type": "application/json" } });
const AUTH = { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` };
const nghi = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
// cổng dữ liệu có lúc trả 502 / 503 / 504 trong chốc lát: gọi lại tối đa 3 lần
async function rpc(fn: string, body: unknown): Promise<any> {
  for (let lan = 0; ; lan++) { try { return await rpc1(fn, body); } catch (e) { if (lan >= 3 || !(e as any).tam) throw e; await nghi(1000 + lan * 700); } }
}
async function rpc1(fn: string, body: unknown): Promise<any> {
  const r = await fetch(`${SB_URL}/rest/v1/rpc/${fn}`, { method: "POST", headers: { ...AUTH, "Content-Type": "application/json", "Content-Profile": "chiahang", "Accept-Profile": "chiahang" }, body: JSON.stringify(body) }).catch((e) => { throw Object.assign(new Error(String(e?.message || e)), { tam: true }); });
  const t = await r.text(); let j: any = null; try { j = t ? JSON.parse(t) : null; } catch { /* */ }
  if (r.status >= 300) throw Object.assign(new Error(j?.message || t.slice(0, 300)), { tam: [502, 503, 504, 520, 522, 524].includes(r.status) });
  return j;
}

// pdfmake mở lại tệp phông ở MỖI đoạn chữ trong hình SVG khi phông là dữ liệu nhị phân (rất tốn CPU) → đăng ký một lần cho mỗi tài liệu
const goc = (PDFDocument as any).prototype.font, daDk = new WeakMap<object, Map<unknown, string>>();
(PDFDocument as any).prototype.font = function (src: any, fam: any, size: any) {
  if (src && typeof src !== "string") {
    let m = daDk.get(this); if (!m) daDk.set(this, m = new Map());
    let t = m.get(src); if (!t) { t = "BVP" + m.size; m.set(src, t); this.registerFont(t, src); }
    return goc.call(this, t, typeof fam === "number" ? fam : size);
  }
  return goc.call(this, src, fam, size);
};
let phong: Promise<Record<string, Buffer>> | null = null;
const NGUON = ["https://dphh.nonson.vn/fonts/", "https://raw.githubusercontent.com/google/fonts/main/ofl/bevietnampro/"];
function napPhong() {
  if (!phong) {
    phong = Promise.all(Object.entries(PHONG_TEP as Record<string, string>).map(async ([k, f]) => {
      for (const g of NGUON) {
        try {
          const r = await fetch(g + f, { signal: AbortSignal.timeout(12000) }); const b = new Uint8Array(await r.arrayBuffer());
          if (r.ok && b.length > 20000 && b[0] === 0 && b[1] === 1) return [k, Buffer.from(b)] as const;   // đúng tệp TrueType
        } catch { /* thử nguồn sau */ }
      }
      throw new Error("Không tải được phông " + f);
    })).then((x) => Object.fromEntries(x) as Record<string, Buffer>);
    phong.catch(() => { phong = null; });
  }
  return phong;
}

async function dung(id: number) {
  const t0 = performance.now();
  const [d, F] = await Promise.all([rpc("_fn_bcai_pdf_lay", { p_id: id }), napPhong()]);
  if (!d?.bao_cao) throw new Error("Báo cáo chưa có nội dung");
  const laB2 = (ban2 as any).laBan2(d.goi, d.bao_cao), anh = new Map<string, Buffer>();
  if (laB2) { const mm = (ban2 as any).maAnh(d.goi, d.bao_cao); const a = mm.length ? await rpc("_fn_bk_anh_b64", { p_mm: mm }).catch(() => ({})) : {}; for (const [k, v] of Object.entries(a || {})) anh.set(k, Buffer.from(String(v).split(",")[1] || "", "base64")); }   // thiếu ảnh thì ô ghi mã, không làm hỏng báo cáo
  const t1 = performance.now();
  const may = () => new (PdfPrinter as any)({ "Be Vietnam Pro": F });
  let pdf: any, trang: number | null; const canh: string[] = [];
  if (laB2) { const x = (ban2 as any).dungBk({ goi: d.goi, bao_cao: d.bao_cao, ten_kv: d.ten_kv }, PDFDocument, { R: F.normal, M: F.italics, S: F.bolditalics, B: F.bold }, { anh, baoLoi: (k: string, e: any) => canh.push(`Phần ${k} không vẽ được: ${String(e?.message || e).slice(0, 160)}`) }); pdf = x.doc; trang = x.trang; canh.push(...x.canh); }
  else {
    const doc = lapTaiLieu({ goi: d.goi, bao_cao: d.bao_cao, thong_tin: { nguon: d.nguon, mo_hinh: d.mo_hinh, xong_luc: d.xong_luc, ten_kv: d.ten_kv, ten_nguoi: d.ten_nguoi } }, (x: unknown) => may().createPdfKitDocument(x, { bufferPages: true }));
    pdf = may().createPdfKitDocument(doc, { bufferPages: true }); trang = pdf.bufferedPageRange?.().count ?? null;
  }
  for (const c of canh) console.warn("pt-bcai-pdf", id, c);
  const manh: Uint8Array[] = [];
  await new Promise<void>((ok, loi) => { pdf.on("data", (c: Uint8Array) => manh.push(c)); pdf.on("end", () => ok()); pdf.on("error", loi); pdf.end(); });
  const tep = Buffer.concat(manh as any);
  const t2 = performance.now();
  const duong = `${d.kv}/${String(d.ngay).slice(0, 7)}/${d.ngay}-${d.kieu}-${d.id}.pdf`;
  const r = await fetch(`${SB_URL}/storage/v1/object/${KHO_TEP}/${duong}`, { method: "POST", headers: { ...AUTH, "Content-Type": "application/pdf", "x-upsert": "true" }, body: tep as unknown as BodyInit });
  if (!r.ok) throw new Error("Không lưu được tệp PDF: " + (await r.text()).slice(0, 200));
  await rpc("_fn_bcai_pdf_xong", { p_id: id, p_duong: duong, p_byte: tep.length });
  if (d.ten_nguoi?.length) console.warn("pt-bcai-pdf", id, "lời văn có", d.ten_nguoi.length, "tên nhân viên, đã thay trong PDF");
  return { duong, ten: tenTepBcai(d), byte: tep.length, trang, ...(laB2 ? { anh: anh.size, canh } : {}), ms: { lay: Math.round(t1 - t0), dung: Math.round(t2 - t1), luu: Math.round(performance.now() - t2) } };
}
async function linkKy(duong: string, ten: string) {
  const r = await fetch(`${SB_URL}/storage/v1/object/sign/${KHO_TEP}/${duong}`, { method: "POST", headers: { ...AUTH, "Content-Type": "application/json" }, body: JSON.stringify({ expiresIn: 600 }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.signedURL) throw new Error("Không tạo được đường tải");
  return `${SB_URL}/storage/v1${j.signedURL}&download=${encodeURIComponent(ten)}`;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return tra({ ok: false }, 405);
  let b: any = {}; try { b = await req.json(); } catch { /* */ }
  const id = Number(b.id);
  if (!id) return tra({ ok: false, loi: "Thiếu mã báo cáo" }, 400);
  try {
    const khoa = req.headers.get("x-bcai-khoa") || "";
    if (khoa) {
      if ((await rpc("_fn_bcai_khoa_dung", { p_khoa: khoa })) !== true) return tra({ ok: false }, 401);   // cổng dữ liệu lỗi thì trả 500 để nơi gọi thử lại, không trả 401
      const x = await dung(id);
      return tra({ ok: true, id, ban: BAN, ...x, ...(b.link ? { url: await linkKy(x.duong, x.ten) } : {}) });
    }
    if (!/^[0-9a-f-]{36}$/i.test(String(b.token || ""))) return tra({ ok: false, loi: "Phiên đăng nhập không hợp lệ" }, 401);
    let q: any;
    try { q = await rpc("_fn_bcai_pdf_quyen", { p_token: b.token, p_id: id }); } catch (e) { return tra({ ok: false, loi: String((e as Error).message).slice(0, 200) }, 403); }
    const duong = q.pdf_duong || (await dung(id)).duong;
    const ten = tenTepBcai(q);
    return tra({ ok: true, url: await linkKy(duong, ten), ten });
  } catch (e) {
    console.error("pt-bcai-pdf", id, String((e as Error)?.message || e).slice(0, 300));
    return tra({ ok: false, loi: String((e as Error)?.message || e).slice(0, 300) }, 500);
  }
});
