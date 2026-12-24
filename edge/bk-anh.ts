// NS FLOW — Edge Function: bk-anh (NEW - SQL 434)
// Làm ảnh sản phẩm nhỏ cho báo cáo PDF: tải ảnh gốc của mã màu trên nonson.vn → cắt viền trắng → JPEG nền trắng 200×200 (≤ 12 KB)
// → lưu kho riêng tư `bk-anh` + bảng chiahang.bk_anh (kèm bản base64 để máy dựng PDF lấy 30–40 ảnh trong một lượt gọi).
//   · CHỈ máy chủ gọi: POST {mm:[…]} + đầu x-bcai-khoa (khóa nội bộ, kiểm bằng _fn_bcai_khoa_dung). Địa chỉ ảnh do máy chủ trả (_fn_bk_anh_nguon), không nhận địa chỉ từ người gọi.
//   · Giải mã PNG bằng zlib có sẵn của máy + JS thuần, không cần wasm, không dịch vụ ngoài: ~30–60 ms xử lý mỗi ảnh 500 px. Mỗi lượt tối đa 8 ảnh.
// TRIỂN KHAI: tệp này là index.ts, verify_jwt = false (tự xác thực như trên).
// deno-lint-ignore-file no-explicit-any
import jpeg from "npm:jpeg-js@0.4.4";
import { inflateSync } from "node:zlib";
import { Buffer } from "node:buffer";

const CANH = 200, TOI_DA = 12000, KHO = "bk-anh", MAY_CHU = new Set(["nonson.vn", "www.nonson.vn"]);

export type Anh = { w: number; h: number; d: Uint8Array };   // RGB, đã trải lên nền trắng

// ───────── PNG: đủ mọi kiểu màu, 1–16 bit, có hoặc không đan xen ─────────
export function giaiPng(b: Uint8Array): Anh {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let p = 8, w = 0, h = 0, sau = 8, kieu = 6, dan = 0, bang: Uint8Array | null = null, trong: Uint8Array | null = null; const nen: Uint8Array[] = [];
  while (p + 8 <= b.length) {
    const n = v.getUint32(p), t = String.fromCharCode(b[p + 4], b[p + 5], b[p + 6], b[p + 7]), o = p + 8;
    if (t === "IHDR") { w = v.getUint32(o); h = v.getUint32(o + 4); sau = b[o + 8]; kieu = b[o + 9]; dan = b[o + 12]; }
    else if (t === "PLTE") bang = b.subarray(o, o + n);
    else if (t === "tRNS") trong = b.subarray(o, o + n);
    else if (t === "IDAT") nen.push(b.subarray(o, Math.min(o + n, b.length)));
    else if (t === "IEND") break;
    p = o + n + 4;
  }
  if (!w || !h || !nen.length) throw new Error("tệp PNG hỏng");
  if (w * h > 16e6) throw new Error(`ảnh quá lớn ${w}×${h}`);
  const kenh = ({ 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 } as any)[kieu]; if (!kenh) throw new Error("kiểu PNG lạ");
  const s = new Uint8Array(inflateSync(Buffer.concat(nen as any)) as any), bit = kenh * sau, bpp = Math.max(1, bit >> 3), ra = new Uint8Array(w * h * 3).fill(255);
  const nac = sau < 8 ? 255 / ((1 << sau) - 1) : 1, b2 = sau === 16 ? 2 : 1;
  const tr16 = (i: number) => trong && trong.length > i * 2 + 1 ? (trong[i * 2] << 8) | trong[i * 2 + 1] : -1, t0 = tr16(0), t1 = tr16(1), t2 = tr16(2);
  let q = 0;
  const lop = (x0: number, y0: number, dx: number, dy: number) => {
    const lw = Math.ceil((w - x0) / dx), lh = Math.ceil((h - y0) / dy); if (lw <= 0 || lh <= 0) return;
    const dai = (lw * bit + 7) >> 3; let tren = new Uint8Array(dai);
    for (let y = 0; y < lh; y++) {
      const loc = s[q++], d = s.subarray(q, q + dai); q += dai;
      if (d.length < dai) return;   // tệp cụt: phần còn lại để trắng
      if (loc === 1) for (let i = bpp; i < dai; i++) d[i] += d[i - bpp];
      else if (loc === 2) for (let i = 0; i < dai; i++) d[i] += tren[i];
      else if (loc === 3) for (let i = 0; i < dai; i++) d[i] += ((i >= bpp ? d[i - bpp] : 0) + tren[i]) >> 1;
      else if (loc === 4) for (let i = 0; i < dai; i++) {
        const a = i >= bpp ? d[i - bpp] : 0, c = tren[i], e = i >= bpp ? tren[i - bpp] : 0, g = a + c - e;
        const pa = Math.abs(g - a), pb = Math.abs(g - c), pc = Math.abs(g - e);
        d[i] += pa <= pb && pa <= pc ? a : pb <= pc ? c : e;
      }
      tren = d;
      let r = ((y0 + y * dy) * w + x0) * 3; const buoc = dx * 3;
      for (let x = 0; x < lw; x++, r += buoc) {
        let R: number, G: number, B: number, A = 255;
        if (kieu === 6 || kieu === 2) {
          const i = x * kenh * b2; R = d[i]; G = d[i + b2]; B = d[i + 2 * b2];
          if (kieu === 6) A = d[i + 3 * b2];
          else if (t0 >= 0 && (sau === 16 ? ((R << 8) | d[i + 1]) === t0 && ((G << 8) | d[i + 3]) === t1 && ((B << 8) | d[i + 5]) === t2 : R === t0 && G === t1 && B === t2)) A = 0;
        } else {
          let c: number;
          if (sau >= 8) c = d[x * kenh * b2]; else { const k = x * sau; c = (d[k >> 3] >> (8 - sau - (k & 7))) & ((1 << sau) - 1); }
          if (kieu === 3) { if (!bang) throw new Error("PNG thiếu bảng màu"); R = bang[c * 3]; G = bang[c * 3 + 1]; B = bang[c * 3 + 2]; if (trong && c < trong.length) A = trong[c]; }
          else {
            if (kieu === 4) A = d[x * 2 * b2 + b2]; else if (t0 >= 0 && (sau === 16 ? (c << 8) | d[x * 2 + 1] : c) === t0) A = 0;
            R = G = B = Math.round(c * nac);
          }
        }
        if (A === 255) { ra[r] = R; ra[r + 1] = G; ra[r + 2] = B; }
        else if (A) { const k = 255 - A; ra[r] = (R * A + 255 * k + 127) / 255; ra[r + 1] = (G * A + 255 * k + 127) / 255; ra[r + 2] = (B * A + 255 * k + 127) / 255; }
      }
    }
  };
  if (dan) for (const [a, c, e, f] of [[0, 0, 8, 8], [4, 0, 8, 8], [0, 4, 4, 8], [2, 0, 4, 4], [0, 2, 2, 4], [1, 0, 2, 2], [0, 1, 1, 2]]) lop(a, c, e, f);
  else lop(0, 0, 1, 1);
  return { w, h, d: ra };
}
function giaiJpg(b: Uint8Array): Anh {
  const j: any = (jpeg as any).decode(b, { useTArray: true, formatAsRGBA: false, maxMemoryUsageInMB: 200, maxResolutionInMP: 16 });
  return { w: j.width, h: j.height, d: j.data };
}
export function giai(b: Uint8Array): Anh {
  if (b[0] === 0x89 && b[1] === 0x50) return giaiPng(b);
  if (b[0] === 0xff && b[1] === 0xd8) return giaiJpg(b);
  if (b[0] === 0x52 && b[8] === 0x57) throw new Error("ảnh WebP, chưa đọc được");
  throw new Error("không phải tệp ảnh");
}

// ───────── Cắt viền trắng, thu nhỏ theo trung bình diện tích, đặt giữa khung vuông trắng ─────────
export function vuong(a: Anh, canh = CANH): Uint8Array {
  const { w, h, d } = a, hang = new Uint32Array(h), cot = new Uint32Array(w);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 3) if (d[i] < 242 || d[i + 1] < 242 || d[i + 2] < 242) { hang[y]++; cot[x]++; }
  const bien = (m: Uint32Array): [number, number] => { let i = 0, j = m.length - 1; while (i < j && m[i] < 3) i++; while (j > i && m[j] < 3) j--; return i < j ? [i, j + 1] : [0, m.length]; };
  const [x0, x1] = bien(cot), [y0, y1] = bien(hang), cw = x1 - x0, ch = y1 - y0, le = Math.round(canh * 0.02), tl = Math.min((canh - 2 * le) / Math.max(cw, ch), 1);
  const nw = Math.max(1, Math.round(cw * tl)), nh = Math.max(1, Math.round(ch * tl));
  const trong = (n: number, goc: number, tu: number) => Array.from({ length: n }, (_, i) => {   // trọng số từng điểm gốc góp vào điểm mới
    const f = i * goc / n, t = (i + 1) * goc / n, a = Math.floor(f), b = Math.min(goc, Math.ceil(t)), k = new Float32Array(b - a);
    for (let x = a; x < b; x++) k[x - a] = (Math.min(t, x + 1) - Math.max(f, x)) / (t - f);
    return { a: a + tu, k };
  });
  const kx = trong(nw, cw, x0), ky = trong(nh, ch, y0), g = new Float32Array(nw * ch * 3);
  for (let y = 0; y < ch; y++) for (let x = 0, r = y * nw * 3; x < nw; x++, r += 3) {
    const { a, k } = kx[x]; let i = ((y + y0) * w + a) * 3, R = 0, G = 0, B = 0;
    for (let n = 0; n < k.length; n++, i += 3) { R += d[i] * k[n]; G += d[i + 1] * k[n]; B += d[i + 2] * k[n]; }
    g[r] = R; g[r + 1] = G; g[r + 2] = B;
  }
  const ra = new Uint8Array(canh * canh * 4).fill(255), ox = (canh - nw) >> 1, oy = (canh - nh) >> 1;
  for (let y = 0; y < nh; y++) {
    const { a, k } = ky[y];
    for (let x = 0; x < nw; x++) {
      let R = 0, G = 0, B = 0;
      for (let n = 0; n < k.length; n++) { const i = ((a - y0 + n) * nw + x) * 3; R += g[i] * k[n]; G += g[i + 1] * k[n]; B += g[i + 2] * k[n]; }
      const o = ((y + oy) * canh + x + ox) * 4; ra[o] = R + 0.5; ra[o + 1] = G + 0.5; ra[o + 2] = B + 0.5;
    }
  }
  return ra;
}
export function nen(p: Uint8Array, canh = CANH): Uint8Array {
  for (let cl = 84; ; cl -= 9) { const o = (jpeg as any).encode({ data: p, width: canh, height: canh }, cl).data as Uint8Array; if (o.length <= TOI_DA || cl < 40) return new Uint8Array(o); }
}

const SB_URL = Deno.env.get("SUPABASE_URL") || "", SB_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const AUTH = { apikey: SB_KEY, Authorization: `Bearer ${SB_KEY}` };
const tra = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json" } });
async function rpc(fn: string, body: unknown): Promise<any> {
  const r = await fetch(`${SB_URL}/rest/v1/rpc/${fn}`, { method: "POST", headers: { ...AUTH, "Content-Type": "application/json", "Content-Profile": "chiahang", "Accept-Profile": "chiahang" }, body: JSON.stringify(body) });
  const t = await r.text(); let j: any = null; try { j = t ? JSON.parse(t) : null; } catch { /* */ }
  if (r.status >= 300) throw new Error(j?.message || t.slice(0, 300));
  return j;
}
// Máy đứng trước nonson.vn chỉ gửi chứng chỉ chính, thiếu chứng chỉ trung gian Let's Encrypt. VẪN KIỂM chứng chỉ đầy đủ (cùng cách với hàm anh-web-nonson):
// gọi bình thường trước; chỉ khi lỗi chứng chỉ mới nạp chứng chỉ trung gian công khai từ lencr.org, chỉ nhận bản khớp đúng dấu SHA-256 dưới đây (hạn 02/09/2028).
const TRUNG_GIAN: Record<string, string> = {
  yr1: "13949634d99cd6fd6aa80bc034fefacceb1969feef986586713ecdbb05758d3f", yr2: "238b85a0099c65b970477d5724f1a1d475ce5058cffe4efa8733899bdb863c47", yr3: "35500cb63b8d9769528d65d87220f51c069807a595acbf2fb6eca38fbe0a4bd2",
  ye1: "a2372d06431e9716365eeed47ec020351497d182fcc038e457e58168a03cac07", ye2: "97658de8c68dfa98ace1e5028a63d54a1aae911b3e21471076c6850cd08cbab4", ye3: "82bcfc482cc19f71e6f98f4a027616ebda6d47096d408b336160d1c0ef8b995a",
};
let khach: Promise<any> | null = null;
function khachTrungGian() {
  khach ??= Promise.all(Object.entries(TRUNG_GIAN).map(async ([ten, dau]) => {
    try {
      const r = await fetch(`http://${ten}.i.lencr.org/`, { signal: AbortSignal.timeout(8000) }), der = new Uint8Array(await r.arrayBuffer());
      if (r.ok && Buffer.from(await crypto.subtle.digest("SHA-256", der)).toString("hex") === dau) return "-----BEGIN CERTIFICATE-----\n" + Buffer.from(der).toString("base64").match(/.{1,64}/g)!.join("\n") + "\n-----END CERTIFICATE-----\n";
    } catch { /* bỏ qua bản này */ }
    return "";
  })).then((x) => { const ds = x.filter(Boolean); if (!ds.length) throw new Error("không nạp được chứng chỉ trung gian"); return (Deno as any).createHttpClient({ caCerts: ds }); });
  khach.catch(() => { khach = null; });
  return khach;
}
async function lay(u: URL): Promise<Response> {
  const goi = (client?: any) => fetch(u, { signal: AbortSignal.timeout(20000), redirect: "error", headers: { "User-Agent": "NonSon-HangHoa/1.0" }, ...(client ? { client } : {}) } as any);
  if (!khach) try { return await goi(); } catch (e) { if (!/certificate|issuer|tls|ssl/i.test(String(e))) throw e; }
  return goi(await khachTrungGian());
}
async function tai(url: string): Promise<Uint8Array> {
  const u = new URL(url); if (u.protocol !== "https:" || !MAY_CHU.has(u.hostname)) throw new Error("nguồn ảnh ngoài nonson.vn");
  const r = await lay(u);
  if (!r.ok) { await r.body?.cancel(); throw new Error("nonson.vn trả mã " + r.status); }
  const b = new Uint8Array(await r.arrayBuffer()); if (b.length < 200) throw new Error("tệp rỗng"); if (b.length > 12e6) throw new Error("tệp quá nặng");
  return b;
}
async function mot(x: any) {
  const t0 = performance.now(); let loi = "chưa có ảnh trên nonson.vn";
  for (const url of (x.url || []) as string[]) {
    try {
      const goc = await tai(url), t1 = performance.now(), a = giai(goc), j = nen(vuong(a)), t2 = performance.now();
      const r = await fetch(`${SB_URL}/storage/v1/object/${KHO}/${x.duong}`, { method: "POST", headers: { ...AUTH, "Content-Type": "image/jpeg", "x-upsert": "true", "Cache-Control": "max-age=3600" }, body: j as unknown as BodyInit });
      if (!r.ok) throw new Error("không lưu được: " + (await r.text()).slice(0, 120));
      await r.body?.cancel().catch(() => {});
      return { mm: x.mm, nguon: x.goc, duong: x.duong, rong: CANH, cao: CANH, byte: j.length, b64: Buffer.from(j).toString("base64"), goc: `${a.w}x${a.h}/${goc.length}`, ms: [Math.round(t1 - t0), Math.round(t2 - t1)] };
    } catch (e) { loi = String((e as Error)?.message || e).slice(0, 200); }
  }
  return { mm: x.mm, nguon: x.goc ?? null, loi };
}

if (import.meta.main) Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return tra({ ok: false }, 405);
  if ((await rpc("_fn_bcai_khoa_dung", { p_khoa: req.headers.get("x-bcai-khoa") || "" }).catch(() => false)) !== true) return tra({ ok: false }, 401);
  let b: any = {}; try { b = await req.json(); } catch { /* */ }
  const mm = (Array.isArray(b.mm) ? b.mm : []).filter((x: unknown) => typeof x === "string" && x).slice(0, 8);
  if (!mm.length) return tra({ ok: false, loi: "Thiếu mã màu" }, 400);
  try {
    const ds = await rpc("_fn_bk_anh_nguon", { p_mm: mm }) as any[], ra: any[] = [];
    for (const x of ds) { const k = await mot(x); await rpc("_fn_bk_anh_ghi", { p: k }); delete (k as any).b64; ra.push(k); }   // ghi từng ảnh: lượt gọi bị ngắt giữa chừng vẫn giữ được phần đã xong
    return tra({ ok: true, ra });
  } catch (e) { console.error("bk-anh", String((e as Error)?.message || e).slice(0, 300)); return tra({ ok: false, loi: String((e as Error)?.message || e).slice(0, 300) }, 500); }
});
