// NS FLOW — Edge Function: pt-bcai  (BÁO CÁO AI KHU VỰC — trình Tổng Giám đốc · 3.243.0 · SQL 406)
//
// MÁY BƯỚC, chịu được đứt giữa chừng:  goi → tim_hieu → viet → phan_bien → chot → pdf → xong | loi   (bảng chiahang.pt_bcai)
//   Mỗi lần gọi { id } làm đúng MỘT bước (bước tìm hiểu có thể chia nhiều lần), ghi kết quả vào bảng rồi tự gọi bước kế;
//   nhịp lịch mỗi phút (_fn_bcai_nhip) gọi lại những bản bị đứt. Khóa thời hạn trong _fn_bcai_nhan chống chạy trùng.
//   Tối đa 3 lần mỗi bước; quá hạn / AI không dùng được → viết bằng luật (nguon = 'luat') để 00:00 vẫn có báo cáo.
//   (3.244: goi → tim_hieu → dao_sau → viet → so_ban → viet_cuoi → phan_bien → chot → cong → [sua_cong → cong] → pdf → xong; dao_sau, so_ban, phan_bien ở pt-bcai-sau; viet, viet_cuoi, chot, sua_cong ở pt-bcai-viet)
//   cong       CỔNG KIỂM SỐ độc lập (_fn_bcai_qua_cong). Không đạt: sửa một vòng → bản theo luật (cũng phải qua cổng) → vẫn không đạt thì KHÔNG phát hành, báo trong app cho Quản trị
//   goi        gói số liệu dh + hg + ns do SQL dựng (không qua AI)
//   tim_hieu   máy lập BẢNG SỰ THẬT (S1, S2…) và tự tra cứu bằng công cụ CHỈ ĐỌC (_fn_bcai_cc) theo tín hiệu trong ngày; không gọi AI
//   viet       một lượt: AI viết trọn bài, mỗi đoạn ghi mã sự thật
//   phan_bien  một lượt: mô hình kia soát TỪNG CÂU, trả câu sai và cách sửa
//   chot       một lượt: người viết sửa; phần nào vẫn không đạt máy kiểm thì thay bằng phần của BẢN THEO LUẬT (pt-bcai-luat.ts)
//   pdf        gọi pt-bcai-pdf
// Gọi: đầu x-bcai-khoa (Vault, kiểm bằng _fn_bcai_khoa_dung) — chỉ cơ sở dữ liệu gọi được. DEPLOY: verify_jwt = false.
//   { id }                     làm tiếp báo cáo (bước viet, phan_bien, chot do Edge pt-bcai-viet làm)
//   { viec:'kiem_khoa' }       kiểm từng khóa AI bằng GET /v1/models (không tốn token)
//   { viec:'gui', id | ids, kho } gửi Telegram; kho = true (mặc định) chỉ dựng tin, không gửi. Chỉ gửi bản ĐÃ QUA CỔNG KIỂM SỐ
// Bảo mật: khóa AI, khóa bot chỉ đọc qua service_role, không in ra log. Báo cáo không chứa tên cá nhân nhân viên.

import { ddmm, n0 } from "./pt-bcai-so.ts";
import { chonTra, lapSuThat, lapViec, type SuThat, suThatTra } from "./pt-bcai-su-that.ts";
import { baiLuat } from "./pt-bcai-luat.ts";
import { baiLuat2 } from "./pt-bcai-v2-luat.ts";
import { boCho, laV2, luatSach } from "./pt-bcai-v2.ts";   // báo cáo toàn diện (khuôn v2)
import { luc, luu, phucVu, tra } from "./pt-bcai-chung.ts";
import { che, goiHam, type J, kiemKhoa, nghi, rpc, taiKho, tele } from "./pt-bcai-khoa.ts";

// ===========================================================================
// 1. TÌM HIỂU: máy chủ lập bảng sự thật và tự tra cứu theo tín hiệu trong ngày, không gọi AI
// ===========================================================================
export const lapBang = (g: J, kieu: string, tc: J[]): SuThat[] => { const r = lapSuThat(g, kieu); suThatTra(tc).forEach((x) => r.push({ id: "S" + (r.length + 1), ...x })); return r; };
async function buocTimHieu(b: J): Promise<J> {
  const g = b.goi || {}, dt: J | null = b.nhap?.dao_tam || null, tc = await Promise.all([...chonTra(g, b.kieu), ...(dt?.tra || []).map((x: J) => ({ ten: x.ten, ts: x.tham_so, id: x.id }))].map(async (x: J, i) => { let kq: J; try { kq = await rpc("_fn_bcai_cc", { p_kv: b.kv, p_den: b.ngay, p_ten: x.ten, p_ts: x.ts }, 30000); } catch (e) { kq = { loi: "Tra cứu lỗi: " + (e as Error).message.slice(0, 120) }; } return { id: x.id || "tc" + (i + 1), ten: x.ten, tham_so: x.ts, kq, ...(x.id ? { dao: true } : {}) }; }));
  const st = lapBang(g, b.kieu, tc.filter((x: J) => !x.dao)), g2 = { ...g, tra_cuu: tc }, v2 = laV2(b), nhap: J = { cfg: b.nhap?.cfg, tam: v2 ? undefined : b.nhap?.tam, lap_lai: b.nhap?.lap_lai, ...(dt && !v2 ? { dao_tam: dt } : {}), su_that: st, viec_goi_y: lapViec(g2, st), san: v2 ? baiLuat2({ ...b, goi: g2 }) : baiLuat({ ...b, goi: g2 }, st) }; await luu(b.id, { buoc: v2 ? (b.nhap?.tam ? "goi" : "viet") : dt ? "doi_so" : b.cfg?.dao_sau === false || b.nhap?.lap_lai || (b.tu_dong && !b.nhap?.tam) ? "viet" : "dao_sau", nhap, tra_cuu: tc, lan_moi: true, mo: true, nhat: [{ luc: luc(), viec: "tim_hieu", su_that: st.length, tra: tc.map((x) => `${x.ten}${x.kq?.loi ? " lỗi" : ""}`) }] });
  return { ...b, goi: g2, nhap, tam2: v2 && !!b.nhap?.tam };
}
// ---------- các phần của báo cáo toàn diện (goi.bk): mỗi phần một lượt gọi, chạy song song; phần lỗi hoặc quá 45 giây thì bỏ trống và báo động, báo cáo vẫn đi ----------
async function napBk(id: number): Promise<J> {
  const con: string[] = await rpc("_fn_bcai_bk_con", { p_id: id }, 15000).catch(() => []) || [], mot = async (k: string) => { for (let l = 0; l < 2; l++) { const t0 = Date.now(); try { await rpc("_fn_bcai_bk_mot", { p_id: id, p_chuong: k }, 48000); return; } catch (e) { const m0 = che((e as Error).message), m = (/"message":"((?:[^"\\]|\\.)+)"/.exec(m0)?.[1] || m0).slice(0, 160); if (l || Date.now() - t0 > 15000) { await rpc("_fn_bcai_bk_ghi", { p_id: id, p_chuong: k, p: null, p_ly: /timeout|timed out|57014/i.test(m) ? "quá 45 giây" : m, p_giay: Math.round((Date.now() - t0) / 1000) }, 20000).catch(() => {}); return; } await nghi(1500); } } };
  const ds = con.filter((k) => k !== "danh_gia"); let i = 0; await Promise.all(Array.from({ length: 5 }, async () => { while (i < ds.length) await mot(ds[i++]); })); if (con.includes("danh_gia")) await mot("danh_gia");   // bảng đánh giá 360 độ chấm sau cùng, dùng các phần vừa nạp
  const hong: J = await rpc("_fn_bcai_bk_thieu", { p_id: id }, 15000).catch(() => ({})); for (const k of ["tong", "kenh", "ch"]) if (hong?.[k]) await mot(k);   // ba phần gốc của báo cáo: hỏng thì thử thêm một lượt
  return await rpc("_fn_bcai_bk_xong", { p_id: id }, 15000).catch((e) => ({ loi: che((e as Error).message).slice(0, 120) }));
}
// ---------- cổng kiểm số ----------
async function buocCong(b: J): Promise<string | null> {
  const k: J = await rpc("_fn_bcai_qua_cong", { p_id: b.id }, 60000); const ghi = { luc: luc(), viec: "cong", dat: !!k?.dat, so_kiem: k?.so_kiem, loi: (k?.loi || []).length, ly: k?.ly }; if (k?.ky_thuat && n0(b.lan) < 4) throw new Error("Cổng kiểm số chưa chạy được: " + String(k.ly || "").slice(0, 200));   // lỗi kỹ thuật: thử lại, không coi là sai số
  if (k?.dat) { await luu(b.id, { buoc: "pdf", lan_moi: true, mo: true, nhat: [ghi] }); return "pdf"; }
  if (k?.can_lap_lai_goi && !b.nhap?.lap_lai && !b.qua_han) { await luu(b.id, { buoc: "goi", nhap: { cfg: b.nhap?.cfg, lap_lai: true, dao_tam: b.nhap?.phat_hien?.length ? { phat_hien: b.nhap.phat_hien, goi_y: b.nhap.goi_y, bac_bo: b.nhap.bac_bo, tra: (b.goi?.tra_cuu || []).filter((x: J) => x.dao).map((x: J) => ({ id: x.id, ten: x.ten, tham_so: x.tham_so })), st: (b.nhap.su_that || []).map((x: J) => ({ id: x.id, dau: String(x.chu).slice(0, 30) })) } : undefined }, lan_moi: true, mo: true, nhat: [{ ...ghi, viec: "cong: số nguồn đã đổi, lập lại gói" }] }); return "goi"; }
  if (b.nguon !== "luat" && !k?.can_lap_lai_goi && n0(b.nhap?.sua_cong?.lan) < (laV2(b) ? 2 : 1) && !b.qua_han && (k?.loi || []).length) { await luu(b.id, { buoc: "sua_cong", lan_moi: true, mo: true, nhat: [ghi] }); return "sua_cong"; }
  if (b.nguon === "luat" && laV2(b) && b.bao_cao && !k?.ky_thuat && n0(b.nhap?.sua_luat) < 3) {   // bản theo luật: bỏ đúng câu bị nêu rồi qua cổng lại
    const bc = structuredClone(b.bao_cao), n = boCho(b, bc, (k?.loi || []).filter((x: J) => x?.nang !== false).map((x: J) => String(x.duong || ""))); if (n) { await luu(b.id, { buoc: "cong", bao_cao: bc, nhap_ghep: { sua_luat: n0(b.nhap?.sua_luat) + 1 }, lan_moi: true, mo: true, nhat: [{ ...ghi, bo_cau: n }] }); return "cong"; } }
  if (b.nguon !== "luat" && !k?.ky_thuat) { await luu(b.id, { buoc: "luat", nhap_ghep: { ly_luat: "Bài AI viết không qua cổng kiểm số" }, lan_moi: true, mo: true, nhat: [ghi] }); return "luat"; }
  await luu(b.id, { buoc: "loi", loi: `Không phát hành: ${(k?.loi || []).length} con số chưa khớp số nguồn. ${(k?.loi || []).slice(0, 3).map((x: J) => `"${x.so}" (${x.vi})`).join("; ") || k?.ly || ""}`, mo: true, nhat: [ghi] }); return null;
}
// ---------- bản theo luật: AI không dùng được, hết token, quá hạn ----------
async function luat(b: J, ly: string) {
  if (laV2(b)) { await luu(b.id, { buoc: "cong", nguon: "luat", loi: ly, bao_cao: await luatSach(b, ly), lan_moi: true, mo: true }); return; }
  const bc = baiLuat(b, b.nhap?.su_that || lapSuThat(b.goi || {}, b.kieu), ly); bc.phan = bc.phan.map(({ cd: _c, ...x }: J) => x);
  await luu(b.id, { buoc: "cong", nguon: "luat", loi: ly, bao_cao: bc, lan_moi: true, mo: true });
}
async function buocPdf(b: J, khoa: string): Promise<string | null> {
  let r = await goiHam("pt-bcai-pdf", khoa, { id: b.id }, 60000), t = await r.text();
  for (let l = 0; l < 3 && !r.ok && r.status >= 500; l++) { await nghi(4000 + 3000 * l); r = await goiHam("pt-bcai-pdf", khoa, { id: b.id }, 45000); t = await r.text(); }   // 546: máy dựng hết bộ nhớ vì vừa dựng tệp khác, đợi vài giây là được
  if (!r.ok) return `PDF ${r.status}: ${t.slice(0, 160)}`;
  let j: J = {}; try { j = JSON.parse(t); } catch { /* */ } return j.ok === false ? `PDF: ${j.loi || "lỗi"}` : null;
}

// ===========================================================================
// 2. KIỂM KHÓA · GỬI TELEGRAM
// ===========================================================================
const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
async function gui(id: number, kho: boolean): Promise<J> {
  const g: J = await rpc("_fn_bcai_gui_dl", { p_id: id }); if (!g?.id) return { ok: false, loi: "Không có báo cáo đã xong" };
  const that = !kho && g.gui_that === true && !g.thu && !g.gui_luc && g.cong_dat === true, bc = g.bao_cao || {}, so = (v: number, l = 0) => v.toFixed(l).replace(".", ","), d = g.so || {};
  const lech = (a: unknown, m: unknown) => (n0(m) > 0 ? ` (${n0(a) >= n0(m) ? "+" : "−"}${so(Math.abs((n0(a) / n0(m) - 1) * 100))}% so với ${g.ten_moc})` : "");
  const chu = [`<b>${esc(bc.tieu_de)}</b>`, `<i>${g.kieu === "tuan" ? "Báo cáo tuần" : "Báo cáo ngày"} ${esc(g.ten_kv)} · ${g.kieu === "tuan" ? ddmm(g.tu) + "–" : ""}${ddmm(g.ngay)}/${String(g.ngay).slice(0, 4)}</i>`, "", esc(bc.mot_cau), "",
    ...(Array.isArray(g.so2) && g.so2.length ? g.so2.filter((x: J) => x?.v != null).map((x: J) => { const t = (v: unknown) => (n0(v) >= 1e6 ? so(n0(v) / 1e6, 1) + " triệu" : so(n0(v) / 1e3) + " nghìn"), pt = x.pt == null ? "" : `${n0(x.pt) >= 0 ? "+" : "−"}${so(Math.abs(n0(x.pt)), 1)}% so với ${g.kieu === "tuan" ? "tuần trước" : "tháng 11"}`; return g.kieu === "tuan" ? `• ${esc(x.ten)}: <b>${t(x.v)}</b>${pt ? ` (${pt})` : ""}` : `• ${esc(x.ten)}: <b>${t(x.v)}</b>${x.n7 == null ? "" : `; 7 ngày qua ${t(x.n7)}${pt ? ` (${pt})` : ""}`}`; }) : [
    `• Doanh thu cửa hàng${g.kieu === "tuan" ? " mỗi ngày" : ""}: <b>${so(n0(d.dt) / 1e6, 1)} triệu</b>${lech(d.dt, d.dt_moc)}`, `• Tổng cửa hàng và đội sale: <b>${so(n0(d.dt_diem) / 1e6, 1)} triệu</b>${lech(d.dt_diem, d.dt_diem_moc)}`, `• Doanh thu mỗi giờ công: <b>${so(n0(d.dt_gio) / 1e3)} nghìn</b>${lech(d.dt_gio, d.dt_gio_moc)}`, ...(n0(d.dt_gio_ca) && n0(d.dt_gio_ca_moc) ? [`• Tính cả TikTok của cửa hàng: <b>${so(n0(d.dt_gio_ca) / 1e3)} nghìn</b>${lech(d.dt_gio_ca, d.dt_gio_ca_moc)}`] : [])])].join("\n").slice(0, 1020);
  const ten = `Bao cao AI ${String(g.kv).replace(/[^A-Z]/g, "")} ${g.kieu === "tuan" ? "tuan " : ""}${g.ngay}.pdf`;
  let tep: Uint8Array | null = null;
  if (g.pdf_duong) tep = await taiKho(`pt-bao-cao-ai/${g.pdf_duong}`);
  if (!kho && !that) return { ok: false, loi: g.gui_luc ? "Bản này đã gửi rồi" : g.cong_dat !== true ? "Bản này chưa qua cổng kiểm số nên không gửi" : g.thu ? "Bản thử, không gửi" : "Đang tắt gửi thật" };
  const kq: J = { ok: true, kho: !that, cong_dat: g.cong_dat, nhom: g.nhom?.ten, chu, tep: tep ? ten : null, byte: tep?.length || 0, co_bot: !!g.bot, co_chat: !!g.nhom?.chat };
  if (that) {
    if (!g.bot || !g.nhom?.chat) return { ok: false, loi: "Chưa cấu hình bot hoặc nhóm nhận" };
    if (!tep) { kq.ok = false; kq.loi = "Chưa tải được tệp PDF"; kq.thu_lai = true; }   // không gửi tin thiếu tệp: nhịp phút sau thử lại
    else if (!(await rpc("_fn_bcai_gui_giu", { p_id: id }))) return { ok: false, loi: "Đã có nơi khác gửi" };   // khóa theo ngày + kiểu + nhóm
    else for (let l = 0; l < 4; l++) {
      kq.loi = "";
      try {
        const f = new FormData(); f.append("chat_id", String(g.nhom.chat)); f.append("caption", chu); f.append("parse_mode", "HTML"); f.append("document", new File([tep as unknown as BlobPart], ten, { type: "application/pdf" }));
        const r = await tele(g.bot, "sendDocument", f, 120000), j = await r.json().catch(() => ({})); if (j.ok) { kq.ok = true; kq.msg = j.result?.message_id; delete kq.loi; delete kq.thu_lai; break; }   // chỉ coi là đã gửi khi Telegram trả ok
        kq.ok = false; kq.loi = `Telegram ${r.status} ${String(j.description || "").slice(0, 120)}`; kq.thu_lai = r.status === 429 || r.status >= 500; if (!kq.thu_lai) break; await nghi(Math.min(30, n0(j.parameters?.retry_after) || 4 * (l + 1)) * 1000);
      } catch (e) {   // chưa nối được máy chủ Telegram: chắc chắn chưa gửi, thử lại. Đứt sau khi đã đẩy tệp đi: không rõ tới hay chưa, KHÔNG tự gửi lại, báo Quản trị
        const m = che((e as Error).message).slice(0, 160); kq.ok = false; kq.loi = m; kq.thu_lai = /dns|resolve|refused|unreachable|connect error|tcp connect|tls handshake/i.test(m); if (!kq.thu_lai) { kq.khong_ro = true; break; } await nghi(5000 * (l + 1));
      }
    }
  }
  await rpc("_fn_bcai_gui_xong", { p_id: id, p: kq }); return kq;
}
// ===========================================================================
Deno.serve(phucVu({
  nha: "pt-bcai",
  lam: async (c, khoa) => {
    const b = c.b;
    if (b.buoc === "goi") { const k = await rpc("_fn_bcai_lam_goi", { p_id: b.id }); if (k?.cho) { await luu(b.id, { lan_moi: true, mo: true, cho_giay: k.cho, nhat: [{ luc: luc(), viec: "cho_so", ...k }] }); return null; } const bk = laV2(b) ? await napBk(b.id) : null; await luu(b.id, { buoc: "tim_hieu", lan_moi: true, mo: true, nhat: [{ luc: luc(), viec: "goi", ...k, ...(bk ? { bk } : {}) }] }); return "tim_hieu"; }
    if (b.buoc === "tim_hieu") { if (!n0(b.goi?.dh?.tb?.dt_diem)) { await luu(b.id, { buoc: "loi", loi: "Ngày này chưa có doanh thu, không lập báo cáo", mo: true }); return null; }
      const x = await buocTimHieu(b); if (c.cfg.chi_luat || b.qua_han) { await luat(x, b.qua_han ? "Quá hạn hoàn thành" : "Chỉ chạy bản theo luật"); return "cong"; } return laV2(b) ? (x.tam2 ? "goi" : "viet") : "dao_sau"; }   // cfg.chi_luat: không gọi AI, không tốn token
    if (b.buoc === "luat") { await luat(b, String(b.nhap?.ly_luat || "AI không dùng được")); return "cong"; }
    if (b.buoc === "cong") return await buocCong(b);
    const loi = await buocPdf(b, khoa).catch((e) => "PDF: " + che((e as Error).message).slice(0, 160));
    if (loi && n0(b.lan) < 3) { await luu(b.id, { loi, mo: true, cho_giay: 45 }); return null; }
    await rpc("_fn_bcai_xong", { p_id: b.id, p_loi: loi || (b.nguon === "luat" || b.nhap?.chot?.voi ? b.loi : null) }); return null;
  },
  bo: async (c, ly) => { await luat(c.b, ly); return "cong"; },
}, async (b, khoa) => {
  if (b.viec === "kiem_khoa") return tra({ ok: true, kq: await kiemKhoa() });
  if (b.viec === "gui") { const ids = (Array.isArray(b.ids) ? b.ids : [b.id]).map(Number).filter(Boolean).slice(0, 4), kq: J[] = []; if (!ids.length) return tra({ ok: false }, 400);   // nhiều bản (Chủ nhật: ngày rồi tuần) thì gửi lần lượt, đúng thứ tự
    for (const id of ids) kq.push({ id, ...(await gui(id, b.kho !== false).catch((e) => ({ ok: false, loi: che((e as Error).message).slice(0, 200) }))) }); return tra(kq.length === 1 ? kq[0] : { ok: kq.every((x) => x.ok), kq }); }
  return null;
}));
