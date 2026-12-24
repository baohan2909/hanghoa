// NS FLOW — Edge Function: pt-cau-hoi  (PHÂN TÍCH KHU VỰC · CÂU HỎI CỬA HÀNG HẰNG NGÀY · SQL 388)
//
// Việc của hàm (mỗi lần gọi nhỏ, nhiều cửa hàng cùng lúc không nghẽn):
//   1. TẢI GHI ÂM   POST ?viec=tai&cau=<id câu>&ma=<mã bản ghi của máy>&giay=<số giây>
//                   đầu x-pt-token = token app · thân = tệp ghi âm (audio/mp4 | audio/webm | ...) tối đa 10 MB
//                   -> _fn_pt_ch_kiem_tai (token hợp lệ + câu thuộc đúng cửa hàng) -> lưu kho RIÊNG TƯ 'pt-ghi-am'
//                   bằng service role (không mở quyền ghi Storage cho anon) -> _fn_pt_ch_tep_ghi (chống trùng theo mã bản ghi).
//   2. NGHE LẠI     POST {viec:'nghe', token, cau_id} -> _fn_pt_ch_kiem_nghe -> URL ký tạm 30 phút cho từng tệp.
//   3. TỔNG HỢP AI  POST {viec:'tong_hop', token, bo_id} -> trả 202 ngay, chạy nền: AI viết lại "Báo cáo ngày của cửa hàng".
//                   AI lỗi / khoá hết hạn / quá trần token -> giữ nguyên bản theo luật (đã ghi khi cửa hàng bấm Gửi).
//   4. VIẾT CÂU AI  POST {viec:'viet', ngay} + đầu x-pt-khoa (Vault 'pt_ch_bi_mat', lịch 07:45 gọi) -> 202, chạy nền theo lô 6 cửa hàng:
//                   AI viết lại câu hỏi cho tự nhiên, GIỮ NGUYÊN mọi con số. Lỗi -> đánh dấu 'LUAT' cho các bộ còn lại, không treo.
// Bảo mật: khoá FableAI chỉ đọc qua fn_ai_khoa (service_role). Không in khoá ra log. DEPLOY: verify_jwt = false (app tự kiểm token).

type J = Record<string, any>;   // eslint-disable-line @typescript-eslint/no-explicit-any

const SB_URL = Deno.env.get("SUPABASE_URL") || "";
const SB_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const KHO = "pt-ghi-am";
const TOI_DA = 10 * 1024 * 1024;
const NGUOI = "PT_CAU_HOI";
const LOAI: Record<string, string> = {
  "audio/mp4": "m4a", "audio/x-m4a": "m4a", "audio/m4a": "m4a", "audio/aac": "aac", "audio/webm": "webm",
  "audio/ogg": "ogg", "audio/mpeg": "mp3", "audio/wav": "wav", "video/mp4": "mp4", "video/webm": "webm",
};

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-pt-token",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const tra = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { ...CORS, "Content-Type": "application/json" } });

function dau(json = true): Record<string, string> {
  const h: Record<string, string> = { apikey: SB_KEY };
  if (json) { h["Content-Type"] = "application/json"; h["Content-Profile"] = "chiahang"; h["Accept-Profile"] = "chiahang"; }
  if (!SB_KEY.startsWith("sb_")) h.Authorization = `Bearer ${SB_KEY}`;
  return h;
}
async function rpc(fn: string, body: unknown): Promise<any> {   // eslint-disable-line @typescript-eslint/no-explicit-any
  const r = await fetch(`${SB_URL}/rest/v1/rpc/${fn}`, { method: "POST", headers: dau(), body: JSON.stringify(body) });
  const t = await r.text();
  let j: unknown = null; try { j = JSON.parse(t); } catch { /* */ }
  if (r.status >= 300) throw new Error(((j as J)?.message as string) || t.slice(0, 300));
  return j;
}
const anKhoa = (s: string) => s.replace(/(sk-[A-Za-z0-9_-]{6})[A-Za-z0-9_-]+/g, "$1…").replace(/(x-api-key|Bearer)\s+\S+/gi, "$1 …");
const chayNen = async (p: Promise<unknown>) => {
  // deno-lint-ignore no-explicit-any
  const er = (globalThis as any).EdgeRuntime;
  if (er?.waitUntil) er.waitUntil(p); else await p;
};

// ---------------------------------------------------------------------------
// AI (FableAI, kiểu Anthropic Messages hoặc OpenAI) — cùng hạ tầng ai-giam-sat
// ---------------------------------------------------------------------------
async function goiMot(cfg: J, khoa: string, mo_hinh: string, sys: string, user: string, maxTok: number) {
  const url = String(cfg.url || "https://api.fableaiapi.com").replace(/\/+$/, "");
  let r: Response;
  try {
    if (cfg.kieu === "openai") {
      r = await fetch(url + "/v1/chat/completions", {
        method: "POST", signal: AbortSignal.timeout(90000),
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + khoa },
        body: JSON.stringify({ model: mo_hinh, max_tokens: maxTok, messages: [{ role: "system", content: sys }, { role: "user", content: user }] }),
      });
    } else {
      r = await fetch(url + "/v1/messages", {
        method: "POST", signal: AbortSignal.timeout(90000),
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
// gọi AI có kiểm: AI đang bật, trần token/ngày, có khoá. Thử lại 1 lần khi lỗi tạm, rồi mô hình dự phòng.
async function goiAI(sys: string, user: string, maxTok: number, loai: "viet" | "tong_hop") {
  const cfg: J = await rpc("_fn_pt_ch_ai_cfg", {});
  if (cfg.bat === false) throw new Error("AI đang tắt trong tham số 'ai'");
  if (loai === "viet" && cfg.pt?.ai_viet === false) throw new Error("Đã tắt AI viết lại câu hỏi");
  if (loai === "tong_hop" && cfg.pt?.ai_tong_hop === false) throw new Error("Đã tắt AI tổng hợp");
  const mo_hinh = String(cfg.mo_hinh || "claude-opus-5-5");
  const daDung = Number(await rpc("fn_ai_bd_token", { p_nguoi: NGUOI, p_mo_hinh: mo_hinh, p_vao: 0, p_ra: 0 })) || 0;
  const tran = Number(cfg.tran_token_ngay) || 0;
  if (tran > 0 && daDung >= tran) throw new Error(`Vượt trần token/ngày (${daDung}/${tran})`);
  const env = Deno.env.get("AI_FABLE_KEY");
  const khoa = env || String(await rpc("fn_ai_khoa", {}) || "");
  if (!khoa) throw new Error("Chưa có khoá FableAI");
  let kq: J;
  try { kq = await goiMot(cfg, khoa, mo_hinh, sys, user, maxTok); } catch (e) {
    if (!(e as J).thuLai) throw e;
    await new Promise((r) => setTimeout(r, 2500));
    try { kq = await goiMot(cfg, khoa, mo_hinh, sys, user, maxTok); } catch (e2) {
      const phu = String(cfg.mo_hinh_du_phong || "");
      if (!(e2 as J).thuLai || !phu || phu === mo_hinh) throw e2;
      kq = await goiMot(cfg, khoa, phu, sys, user, maxTok);
    }
  }
  await rpc("fn_ai_bd_token", { p_nguoi: NGUOI, p_mo_hinh: kq.mo_hinh, p_vao: kq.vao, p_ra: kq.ra }).catch(() => {});
  return kq;
}
function docJson(s: string): J | null {
  const a = s.indexOf("{"), b = s.lastIndexOf("}");
  if (a < 0 || b <= a) return null;
  try { return JSON.parse(s.slice(a, b + 1)); } catch { return null; }
}
// mọi con số của câu gốc phải còn nguyên trong câu viết lại
const so = (s: string) => (String(s).match(/\d[\d.,]*\d|\d/g) || []).map((x) => x.replace(/[.,]$/, ""));
const giuSo = (goc: string, moi: string) => so(goc).every((x) => moi.includes(x));
const sach = (x: unknown, dai = 400) => String(x ?? "").replace(/[<>*#|`]/g, "").replace(/\s+/g, " ").trim().slice(0, dai);

// ---------------------------------------------------------------------------
// 3. AI TỔNG HỢP BÁO CÁO NGÀY CỦA CỬA HÀNG
// ---------------------------------------------------------------------------
const DAN_TONG_HOP = [
  "Bạn là trợ lý phân tích vận hành của Nón Sơn (chuỗi cửa hàng mũ bảo hiểm và nón vải tại Việt Nam).",
  "Nhiệm vụ: từ số liệu hôm qua và các câu trả lời của nhân viên cửa hàng (chữ nói / gõ và các lựa chọn nhanh), viết BÁO CÁO NGÀY CỦA CỬA HÀNG cho Điều phối và Quản lý khu vực.",
  "QUY TẮC:",
  "- Chỉ tiếng Việt có dấu, văn viết trang trọng, không văn nói, không biểu tượng cảm xúc, không markdown.",
  "- Mọi con số phải lấy đúng từ dữ liệu (so_lieu của bộ, so_lieu từng câu); không bịa, không ước đoán. Tiền ghi dạng '4,2 triệu đ', dấu phẩy thập phân.",
  "- Chữ nói có thể sai chính tả do nhận dạng giọng nói: hiểu ý, viết lại cho đúng, không thêm ý mới.",
  "- 'dong': đúng tối đa 5 dòng: dòng 1 là kết quả bán hôm qua (doanh thu, so với trung bình 4 tuần cùng thứ, số hóa đơn, số sản phẩm mũ bảo hiểm / nón vải); 4 dòng sau là các ý chính cửa hàng trả lời, mỗi dòng mở đầu bằng chủ đề rồi dấu hai chấm.",
  "- 'y': các ý quan trọng cần Điều phối / Quản lý khu vực chú ý (sự cố, hết hàng, đối thủ, cơ sở vật chất hỏng, khách phàn nàn) — tối đa 5, có thể rỗng.",
  "- 'ho_tro': các việc cửa hàng cần hỗ trợ, cụ thể (ai làm, việc gì, mã hàng nếu có) — có thể rỗng.",
  "Trả về DUY NHẤT một đối tượng JSON: {\"dong\": [chuỗi], \"y\": [chuỗi], \"ho_tro\": [chuỗi]}.",
].join("\n");

async function tongHop(boId: number) {
  const d: J = await rpc("_fn_pt_ch_doc_ai", { p_bo_id: boId });
  const bo: J = d?.bo || {};
  if (bo.trang_thai !== "xong") return { ok: false, loi: "Báo cáo chưa gửi" };
  const goi = {
    cua_hang: bo.ten_ch, ngay: bo.ngay, so_lieu: bo.so_lieu,
    cau: (d.cau || []).map((c: J) => ({ tinh_huong: c.nhan, cau_hoi: c.cau_hoi, so_lieu: c.so_lieu, lua_chon: c.tl?.chon || [], tra_loi: c.tl?.van_ban || "" })),
  };
  const kq = await goiAI(DAN_TONG_HOP, JSON.stringify(goi), 1600, "tong_hop");
  const j = docJson(kq.text);
  if (!j || !Array.isArray(j.dong) || !j.dong.length) throw new Error("AI trả nội dung không đúng dạng");
  const tt = {
    nguon: "AI", mo_hinh: kq.mo_hinh, luc: new Date().toISOString(),
    tieu_de: bo.tom_tat?.tieu_de || `Báo cáo ngày của cửa hàng ${bo.ten_ch}`,
    dong: j.dong.slice(0, 5).map((x: unknown) => sach(x, 420)).filter(Boolean),
    y: (Array.isArray(j.y) ? j.y : []).slice(0, 5).map((x: unknown) => sach(x, 320)).filter(Boolean),
    ho_tro: (Array.isArray(j.ho_tro) ? j.ho_tro : []).slice(0, 6).map((x: unknown) => sach(x, 260)).filter(Boolean),
  };
  const ghi = await rpc("_fn_pt_ch_ai_ghi", { p_bo_id: boId, p_tom_tat: tt, p_gui_luc: bo.gui_luc });
  return { ok: ghi === true };
}

// ---------------------------------------------------------------------------
// 4. AI VIẾT LẠI CÂU HỎI (theo lô, có hạn giờ, tự gọi tiếp)
// ---------------------------------------------------------------------------
const DAN_VIET = [
  "Bạn biên tập câu hỏi khảo sát hằng ngày gửi nhân viên các cửa hàng Nón Sơn (mũ bảo hiểm, nón vải).",
  "Viết lại từng câu hỏi cho tự nhiên, rõ ràng, dễ trả lời bằng giọng nói trên điện thoại; giọng trang trọng, lịch sự, xưng 'cửa hàng' / 'anh chị', không văn nói suồng sã, không biểu tượng cảm xúc.",
  "BẮT BUỘC giữ NGUYÊN mọi con số, ngày, giờ, phần trăm, số tiền, mã sản phẩm, mã phiếu đúng như câu gốc (chép y nguyên ký tự). Không thêm số liệu mới. Không đổi ý câu hỏi. Tối đa 70 từ mỗi câu.",
  "Trả về DUY NHẤT JSON: {\"cau\": [{\"id\": số, \"cau_hoi\": chuỗi}]} cho mọi câu được gửi.",
].join("\n");

async function vietLai(ngay: string, khoa: string, luot: number) {
  const t0 = Date.now();
  for (;;) {
    const ds: J[] = await rpc("_fn_pt_ch_viet_ds", { p_ngay: ngay, p_so: 6 });
    if (!ds?.length) return { xong: true };
    if (Date.now() - t0 > 100000) {
      if (luot < 15) {
        await fetch(`${SB_URL}/functions/v1/pt-cau-hoi`, {
          method: "POST", headers: { "Content-Type": "application/json", "x-pt-khoa": khoa },
          body: JSON.stringify({ viec: "viet", ngay, luot: luot + 1 }), signal: AbortSignal.timeout(8000),
        }).catch(() => {});
      } else await rpc("_fn_pt_ch_viet_bo_qua", { p_ngay: ngay }).catch(() => {});
      return { xong: false, goi_tiep: luot < 15 };
    }
    const goi = ds.map((b) => ({ cua_hang: b.ten, cau: (b.cau || []).map((c: J) => ({ id: c.id, cau_hoi: c.cau_hoi })) }));
    let j: J | null = null;
    try {
      const kq = await goiAI(DAN_VIET, JSON.stringify(goi), 3500, "viet");
      j = docJson(kq.text);
      if (!j || !Array.isArray(j.cau)) throw new Error("AI trả nội dung không đúng dạng");
    } catch (e) {
      // AI không dùng được (khoá hết hạn, tắt, quá trần) -> giữ câu theo luật cho cả ngày, không treo
      const n = await rpc("_fn_pt_ch_viet_bo_qua", { p_ngay: ngay }).catch(() => 0);
      console.log("pt-cau-hoi viet: dùng câu theo luật", n, anKhoa(String((e as Error)?.message || e)).slice(0, 240));
      return { xong: true, ai: false };
    }
    const moi = new Map<number, string>();
    for (const c of j.cau) if (c && Number(c.id)) moi.set(Number(c.id), sach(c.cau_hoi, 900));
    for (const b of ds) {
      const cau = (b.cau || []).map((c: J) => {
        const m = moi.get(Number(c.id)) || "";
        return m.length >= 20 && giuSo(c.cau_hoi, m) ? { id: c.id, cau_hoi: m } : null;
      }).filter(Boolean);
      await rpc("_fn_pt_ch_viet_ghi", { p_bo_id: b.bo_id, p_lan: b.lan, p_cau: cau, p_nguon: cau.length ? "AI" : "LUAT" }).catch(() => {});
    }
  }
}

// ---------------------------------------------------------------------------
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return tra({ loi: "Chỉ nhận POST" }, 405);
  if (!SB_URL || !SB_KEY) return tra({ loi: "Thiếu cấu hình máy chủ" }, 500);
  const url = new URL(req.url);

  // 1) TẢI GHI ÂM
  if (url.searchParams.get("viec") === "tai") {
    const token = String(req.headers.get("x-pt-token") || "");
    if (!/^[0-9a-f-]{36}$/i.test(token)) return tra({ loi: "Chưa đăng nhập" }, 401);
    const cau = Number(url.searchParams.get("cau") || 0);
    const ma = String(url.searchParams.get("ma") || "").toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 40);
    const giay = Math.max(0, Math.min(3600, Math.round(Number(url.searchParams.get("giay") || 0))));
    if (!cau || ma.length < 8) return tra({ loi: "Thiếu mã câu hỏi" }, 400);
    const loai = String(req.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    const duoi = LOAI[loai];
    if (!duoi) return tra({ loi: "Định dạng ghi âm không hỗ trợ: " + loai }, 400);
    const dai = Number(req.headers.get("content-length") || 0);
    if (dai > TOI_DA) return tra({ loi: "Tệp ghi âm tối đa 10 MB" }, 413);
    let k: J;
    try { k = await rpc("_fn_pt_ch_kiem_tai", { p_token: token, p_cau_id: cau }); } catch (e) {
      return tra({ loi: String((e as Error)?.message || e).slice(0, 200) }, 403);
    }
    const buf = new Uint8Array(await req.arrayBuffer());
    if (!buf.length) return tra({ loi: "Tệp ghi âm rỗng" }, 400);
    if (buf.length > TOI_DA) return tra({ loi: "Tệp ghi âm tối đa 10 MB" }, 413);
    const path = `${k.ngay}/${k.ma_ch}/${cau}_${ma}.${duoi}`;
    const s = await fetch(`${SB_URL}/storage/v1/object/${KHO}/${path}`, {
      method: "POST", headers: { ...dau(false), "Content-Type": loai, "x-upsert": "true", "cache-control": "3600" }, body: buf,
    });
    if (!s.ok) return tra({ loi: "Không lưu được tệp ghi âm: " + (await s.text()).slice(0, 160) }, 502);
    try {
      const g = await rpc("_fn_pt_ch_tep_ghi", { p_cau_id: cau, p_tep: path, p_ma: ma, p_giay: giay, p_kb: Math.ceil(buf.length / 1024), p_nguoi: k.ma });
      return tra({ ok: true, tep: path, trang_thai: g?.trang_thai, kb: Math.ceil(buf.length / 1024) });
    } catch (e) {
      return tra({ loi: "Đã lưu tệp nhưng chưa ghi nhận được: " + String((e as Error)?.message || e).slice(0, 160) }, 500);
    }
  }

  let b: J = {};
  try { b = await req.json(); } catch { return tra({ loi: "Dữ liệu không hợp lệ" }, 400); }

  // 2) NGHE LẠI
  if (b.viec === "nghe") {
    const token = String(b.token || "");
    if (!/^[0-9a-f-]{36}$/i.test(token)) return tra({ loi: "Chưa đăng nhập" }, 401);
    let ds: J[];
    try { ds = await rpc("_fn_pt_ch_kiem_nghe", { p_token: token, p_cau_id: Number(b.cau_id) || 0 }); } catch (e) {
      return tra({ loi: String((e as Error)?.message || e).slice(0, 200) }, 403);
    }
    const out: J[] = [];
    for (const t of (ds || []).slice(-8)) {
      const s = await fetch(`${SB_URL}/storage/v1/object/sign/${KHO}/${t.tep}`, {
        method: "POST", headers: { ...dau(false), "Content-Type": "application/json" }, body: JSON.stringify({ expiresIn: 1800 }),
      });
      const j = await s.json().catch(() => ({}));
      const su = j?.signedURL || j?.signedUrl;
      if (s.ok && su) out.push({ url: `${SB_URL}/storage/v1${su}`, giay: t.giay, luc: t.luc, kb: t.kb });
    }
    return tra({ ok: true, ds: out });
  }

  // 3) AI TỔNG HỢP (nền)
  if (b.viec === "tong_hop") {
    const token = String(b.token || "");
    const boId = Number(b.bo_id) || 0;
    if (!/^[0-9a-f-]{36}$/i.test(token) || !boId) return tra({ loi: "Thiếu thông tin" }, 400);
    try { await rpc("_fn_pt_ch_kiem_bo", { p_token: token, p_bo_id: boId }); } catch (e) {
      return tra({ loi: String((e as Error)?.message || e).slice(0, 200) }, 403);
    }
    await chayNen(tongHop(boId).then((r) => console.log("pt-cau-hoi tong_hop", boId, JSON.stringify(r)))
      .catch((e) => console.log("pt-cau-hoi tong_hop: giữ bản theo luật", boId, anKhoa(String((e as Error)?.message || e)).slice(0, 240))));
    return tra({ ok: true, nhan: boId }, 202);
  }

  // 4) AI VIẾT LẠI CÂU HỎI (lịch 07:45, khoá nội bộ)
  if (b.viec === "viet") {
    const khoa = req.headers.get("x-pt-khoa") || "";
    const dung = await rpc("_fn_pt_ch_khoa_dung", { p_khoa: khoa }).catch(() => false);
    if (dung !== true) return tra({ ok: false }, 401);
    const ngay = /^\d{4}-\d{2}-\d{2}$/.test(String(b.ngay || "")) ? String(b.ngay) : new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
    await chayNen(vietLai(ngay, khoa, Number(b.luot) || 0).then((r) => console.log("pt-cau-hoi viet", ngay, JSON.stringify(r)))
      .catch(async (e) => {
        console.error("pt-cau-hoi viet loi", anKhoa(String((e as Error)?.message || e)).slice(0, 240));
        await rpc("_fn_pt_ch_viet_bo_qua", { p_ngay: ngay }).catch(() => {});
      }));
    return tra({ ok: true, ngay }, 202);
  }

  return tra({ loi: "Không rõ việc cần làm" }, 400);
});
