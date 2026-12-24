// NS FLOW — Edge Function pt-bcai và pt-bcai-viet · PHẦN DÙNG CHUNG: chữ đưa cho AI, khung chạy một bước (SQL 406)
import { datTu, ddmm, n0 } from "./pt-bcai-so.ts";
import { che, type Ctx, daDung, goiHam, type J, rpc } from "./pt-bcai-khoa.ts";
export const tra = (o: unknown, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "Content-Type": "application/json" } });
export const ganDay = (b: J) => (b.gan_day?.length ? "CÁC BÁO CÁO GẦN ĐÂY (mới trước), không lặp lại:\n" + b.gan_day.map((g: J) => `• ${ddmm(g.ngay)} [${g.kieu_bc}] "${g.tieu_de}". ${g.mot_cau}\n  Tóm tắt: ${(g.tom_tat || []).join(" | ")}\n  Bố cục: ${(g.phan || []).map((p: J) => `${p.tieu_de} {${p.khoi}}`).join(" / ")}`).join("\n") : "Chưa có báo cáo nào trước đó.");
export const viecCu = (b: J) => (b.viec_cu?.length ? "VIỆC ĐÃ ĐỀ XUẤT KỲ TRƯỚC\n" + b.viec_cu.map((v: J, i: number) => `W${i + 1} (${ddmm(v.ngay_de_xuat)}, hạn ${ddmm(v.han || "")}) ${v.viec}. Người làm: ${v.ai}.${v.chi_so ? ` Lúc đề xuất ${v.moc}, mục tiêu ${v.muc_tieu ?? "-"}, đo được ${v.gia_tri_do_duoc ?? "chưa tới hạn"}.` : ""} Kết quả: ${({ dat: "đạt", chua: "chưa đạt", khong_do: "không đo được" } as J)[v.ket_qua] || "chưa tới hạn"}`).join("\n") : "");
export const luu = (id: number, p: J) => rpc("_fn_bcai_luu", { p_id: id, p });
export const phan = (c: Ctx) => ({ vao: c.vao, ra: c.ra, nhat: c.nhat.splice(0) });
export const luc = () => new Date().toISOString();
const nam = (x: unknown) => String(x || "").slice(0, 4);
export const kyBc = (b: J) => (b.kieu === "tuan" ? `báo cáo TUẦN từ ${ddmm(b.tu)}/${nam(b.tu)} đến ${ddmm(b.ngay)}/${nam(b.ngay)}` : `báo cáo ngày ${ddmm(b.ngay)}/${nam(b.ngay)}`);   // luôn ghi cả năm: thiếu năm thì AI tự đoán sai năm
export const chu = (t: string): J[] => [{ role: "user", content: [{ type: "text", text: t }] }];
export const nen = (p: Promise<unknown>) => { const w = p.catch((e) => console.error("pt-bcai", che((e as Error)?.message || e).slice(0, 300))); const er = (globalThis as J).EdgeRuntime; if (er?.waitUntil) er.waitUntil(w); return w; };

// máy Edge bị tắt 400 giây sau khi KHỞI ĐỘNG (không phải sau mỗi lời gọi) và được dùng lại cho nhiều bước ⇒ tính giờ từ lúc khởi động
const SINH = Date.now();
// bước nào thuộc Edge nào
const CAN_AI = ["viet", "phan_bien", "chot"];
const NHA: Record<string, string> = { goi: "pt-bcai", tim_hieu: "pt-bcai", pdf: "pt-bcai", viet: "pt-bcai-viet", phan_bien: "pt-bcai-viet", chot: "pt-bcai-viet" };
export const goiTiep = (id: number, khoa: string, buoc: string) => goiHam(NHA[buoc] || "pt-bcai", khoa, { id }, 20000).then((r) => r.body?.cancel()).catch((e) => console.error("gọi tiếp", che((e as Error).message)));   // gọi thẳng, không qua hàng đợi pg_net; hụt thì nhịp lịch gọi lại
export type Buoc = { nha: string; lam: (c: Ctx, khoa: string) => Promise<string | null>; bo: (c: Ctx, ly: string, khoa: string) => Promise<string | null> };   // trả tên bước kế, null = dừng
export async function lamBuoc(id: number, khoa: string, o: Buoc) {
  const tuoi = Date.now() - SINH, dang: string | null = await rpc("_fn_bcai_buoc", { p_id: id }); if (!dang || !NHA[dang]) return; if (NHA[dang] !== o.nha) { await goiTiep(id, khoa, dang); return; }
  if (CAN_AI.includes(dang) && tuoi > 170000) { await luu(id, { cho_giay: Math.ceil((402000 - tuoi) / 1000) + 2 }); return; }   // máy sắp hết giờ: đợi máy mới, nhịp lịch gọi lại; đỡ mất token vì bị tắt giữa chừng
  const b: J | null = await rpc("_fn_bcai_nhan", { p_id: id }); if (!b) return;
  b.loi_dan = b.loi_dan || {}; datTu(b.loi_dan); const c: Ctx = { b, ai: b.ai || {}, cfg: { ...(b.cfg || {}), ...(b.nhap?.cfg || {}) }, t0: SINH, khoa: null, vao: 0, ra: 0, dem: 0, nhat: [], mo_hinh: "", moc: SINH };
  let tiep: string | null = null;
  try {
    const can = CAN_AI.includes(b.buoc);
    if (can && (b.qua_han || n0(b.lan) > 3 || c.ai.bat === false || c.ai.dung_khan)) tiep = await o.bo(c, b.qua_han ? "Quá hạn hoàn thành" : String(b.loi || "AI không dùng được"), khoa);
    else {
      const dung = can ? await daDung() : 0, tran = Math.min(n0(c.ai.tran_token_ngay) || 1e12, n0(c.cfg.tran_token_ngay) || 1e12);
      if (can && dung >= tran) tiep = await o.bo(c, `Vượt trần token trong ngày (${dung}/${tran})`, khoa);
      else { tiep = await o.lam(c, khoa); if (can) await luu(id, { mo: true, loi: null }); }
    }
  } catch (e) {
    const m = che((e as Error)?.message || e).slice(0, 400); console.error("pt-bcai", id, b.buoc, m);
    await luu(id, { loi: m, mo: true, cho_giay: n0(b.lan) < 2 ? 40 : 150, ...phan(c) }).catch(() => {}); tiep = null;
  }
  if (tiep) await goiTiep(id, khoa, tiep);
}
// khung nhận lời gọi: kiểm khóa nội bộ, trả 202 rồi làm nền
export const phucVu = (o: Buoc, rieng?: (b: J, khoa: string) => Promise<Response | null>) => async (req: Request): Promise<Response> => {
  if (req.method !== "POST") return tra({ ok: false }, 405);
  const khoa = req.headers.get("x-bcai-khoa") || "";
  if ((await rpc("_fn_bcai_khoa_dung", { p_khoa: khoa }).catch(() => false)) !== true) return tra({ ok: false }, 403);
  const b: J = await req.json().catch(() => ({})); if (b.viec && rieng) { const r = await rieng(b, khoa); if (r) return r; }
  const id = Number(b.id); if (!id) return tra({ ok: false, loi: "Thiếu id" }, 400);
  nen(lamBuoc(id, khoa, o)); return tra({ ok: true, nhan: id }, 202);
};
