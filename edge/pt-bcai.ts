// NS FLOW — Edge Function: pt-bcai  (BÁO CÁO AI KHU VỰC — trình Tổng Giám đốc · 3.243.0 · SQL 406)
//
// MÁY BƯỚC, chịu được đứt giữa chừng:  goi → tim_hieu → viet → phan_bien → chot → pdf → xong | loi   (bảng chiahang.pt_bcai)
//   Mỗi lần gọi { id } làm đúng MỘT bước (bước tìm hiểu có thể chia nhiều lần), ghi kết quả vào bảng rồi tự gọi bước kế;
//   nhịp lịch mỗi phút (_fn_bcai_nhip) gọi lại những bản bị đứt. Khóa thời hạn trong _fn_bcai_nhan chống chạy trùng.
//   Tối đa 3 lần mỗi bước; quá hạn / AI không dùng được → viết bằng luật (nguon = 'luat') để 00:00 vẫn có báo cáo.
//   goi        gói số liệu dh + hg + ns do SQL dựng (không qua AI)
//   tim_hieu   máy lập BẢNG SỰ THẬT (S1, S2…) và tự tra cứu bằng công cụ CHỈ ĐỌC (_fn_bcai_cc) theo tín hiệu trong ngày; không gọi AI
//   viet       một lượt: AI viết trọn bài, mỗi đoạn ghi mã sự thật
//   phan_bien  một lượt: mô hình kia soát TỪNG CÂU, trả câu sai và cách sửa
//   chot       một lượt: người viết sửa; phần nào vẫn không đạt máy kiểm thì thay bằng phần của BẢN THEO LUẬT (pt-bcai-luat.ts)
//   pdf        gọi pt-bcai-pdf
// Gọi: đầu x-bcai-khoa (Vault, kiểm bằng _fn_bcai_khoa_dung) — chỉ cơ sở dữ liệu gọi được. DEPLOY: verify_jwt = false.
//   { id }                     làm tiếp báo cáo (bước viet, phan_bien, chot do Edge pt-bcai-viet làm)
//   { viec:'kiem_khoa' }       kiểm từng khóa AI bằng GET /v1/models (không tốn token)
//   { viec:'do', thu:[…] }     đo cổng AI bằng câu hỏi thử (loại khối, lượng dùng, tên mô hình)
//   { viec:'gui', id, kho }    gửi Telegram; kho = true (mặc định) chỉ dựng tin, không gửi
// Bảo mật: khóa AI, khóa bot chỉ đọc qua service_role, không in ra log. Báo cáo không chứa tên cá nhân nhân viên.

import { ddmm, n0 } from "./pt-bcai-so.ts";
import { chonTra, lapSuThat, lapViec, type SuThat, suThatTra } from "./pt-bcai-su-that.ts";
import { baiLuat } from "./pt-bcai-luat.ts";
import { luc, luu, phucVu, tra } from "./pt-bcai-chung.ts";
import { che, doCong, goiHam, type J, kiemKhoa, nghi, rpc, taiKho, tele } from "./pt-bcai-khoa.ts";

// ===========================================================================
// 1. TÌM HIỂU: máy chủ lập bảng sự thật và tự tra cứu theo tín hiệu trong ngày, không gọi AI
// ===========================================================================
export const lapBang = (g: J, kieu: string, tc: J[]): SuThat[] => { const r = lapSuThat(g, kieu); suThatTra(tc).forEach((x) => r.push({ id: "S" + (r.length + 1), ...x })); return r; };
async function buocTimHieu(b: J): Promise<J> {
  const g = b.goi || {}, tc = await Promise.all(chonTra(g, b.kieu).map(async (x, i) => { let kq: J; try { kq = await rpc("_fn_bcai_cc", { p_kv: b.kv, p_den: b.ngay, p_ten: x.ten, p_ts: x.ts }, 30000); } catch (e) { kq = { loi: "Tra cứu lỗi: " + (e as Error).message.slice(0, 120) }; } return { id: "tc" + (i + 1), ten: x.ten, tham_so: x.ts, kq }; }));
  const st = lapBang(g, b.kieu, tc), g2 = { ...g, tra_cuu: tc }, nhap: J = { cfg: b.nhap?.cfg, su_that: st, viec_goi_y: lapViec(g2, st), san: baiLuat({ ...b, goi: g2 }, st) }; await luu(b.id, { buoc: "viet", nhap, tra_cuu: tc, lan_moi: true, mo: true, nhat: [{ luc: luc(), viec: "tim_hieu", su_that: st.length, tra: tc.map((x) => `${x.ten}${x.kq?.loi ? " lỗi" : ""}`) }] });
  return { ...b, goi: g2, nhap };
}
// ---------- bản theo luật: AI không dùng được, hết token, quá hạn ----------
async function luat(b: J, ly: string) {
  const bc = baiLuat(b, b.nhap?.su_that || lapSuThat(b.goi || {}, b.kieu), ly); bc.phan = bc.phan.map(({ cd: _c, ...x }: J) => x);
  await luu(b.id, { buoc: "pdf", nguon: "luat", loi: ly, bao_cao: bc, lan_moi: true, mo: true });
}
async function buocPdf(b: J, khoa: string): Promise<string | null> {
  const r = await goiHam("pt-bcai-pdf", khoa, { id: b.id }, 170000);
  const t = await r.text(); if (!r.ok) return `PDF ${r.status}: ${t.slice(0, 160)}`;
  let j: J = {}; try { j = JSON.parse(t); } catch { /* */ } return j.ok === false ? `PDF: ${j.loi || "lỗi"}` : null;
}

// ===========================================================================
// 2. KIỂM KHÓA · GỬI TELEGRAM
// ===========================================================================
const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
async function gui(id: number, kho: boolean): Promise<J> {
  const g: J = await rpc("_fn_bcai_gui_dl", { p_id: id }); if (!g?.id) return { ok: false, loi: "Không có báo cáo đã xong" };
  const that = !kho && g.gui_that === true && !g.thu && !g.gui_luc, bc = g.bao_cao || {}, so = (v: number, l = 0) => v.toFixed(l).replace(".", ","), d = g.so || {};
  const lech = (a: unknown, m: unknown) => (n0(m) > 0 ? ` (${n0(a) >= n0(m) ? "+" : "−"}${so(Math.abs((n0(a) / n0(m) - 1) * 100))}% so với ${g.ten_moc})` : "");
  const chu = [`<b>${esc(bc.tieu_de)}</b>`, `<i>${g.kieu === "tuan" ? "Báo cáo tuần" : "Báo cáo ngày"} ${esc(g.ten_kv)} · ${g.kieu === "tuan" ? ddmm(g.tu) + "–" : ""}${ddmm(g.ngay)}/${String(g.ngay).slice(0, 4)}</i>`, "", esc(bc.mot_cau), "",
    `• Doanh thu cửa hàng${g.kieu === "tuan" ? " mỗi ngày" : ""}: <b>${so(n0(d.dt) / 1e6, 1)} triệu</b>${lech(d.dt, d.dt_moc)}`, `• Tổng cửa hàng và đội sale: <b>${so(n0(d.dt_diem) / 1e6, 1)} triệu</b>${lech(d.dt_diem, d.dt_diem_moc)}`, `• Doanh thu mỗi giờ công: <b>${so(n0(d.dt_gio) / 1e3)} nghìn</b>${lech(d.dt_gio, d.dt_gio_moc)}`].join("\n").slice(0, 1020);
  const ten = `Bao cao AI ${String(g.kv).replace(/[^A-Z]/g, "")} ${g.kieu === "tuan" ? "tuan " : ""}${g.ngay}.pdf`;
  let tep: Uint8Array | null = null;
  if (g.pdf_duong) tep = await taiKho(`pt-bao-cao-ai/${g.pdf_duong}`);
  const kq: J = { ok: true, kho: !that, nhom: g.nhom?.ten, chu, tep: tep ? ten : null, byte: tep?.length || 0, co_bot: !!g.bot, co_chat: !!g.nhom?.chat };
  if (that) {
    if (!g.bot || !g.nhom?.chat) return { ok: false, loi: "Chưa cấu hình bot hoặc nhóm nhận" };
    if (!(await rpc("_fn_bcai_gui_giu", { p_id: id }))) return { ok: false, loi: "Đã có nơi khác gửi" };   // giữ chỗ trước khi gửi: không gửi hai lần
    let loi = "";
    for (let l = 0; l < 3; l++) {
      try {
        let r: Response;
        if (tep) { const f = new FormData(); f.append("chat_id", String(g.nhom.chat)); f.append("caption", chu); f.append("parse_mode", "HTML"); f.append("document", new File([tep as unknown as BlobPart], ten, { type: "application/pdf" })); r = await tele(g.bot, "sendDocument", f, 90000); }
        else r = await tele(g.bot, "sendMessage", { chat_id: g.nhom.chat, text: chu, parse_mode: "HTML" }, 30000);
        const j = await r.json().catch(() => ({})); if (j.ok) { kq.msg = j.result?.message_id; loi = ""; break; }
        loi = `Telegram ${r.status} ${String(j.description || "").slice(0, 120)}`; if (r.status !== 429 && r.status < 500) break;
      } catch (e) { loi = che((e as Error).message).slice(0, 120); break; }   // mất kết nối: không rõ đã tới chưa, không gửi lại để tránh gửi đôi
      await nghi(4000 * (l + 1));
    }
    if (loi) { kq.ok = false; kq.loi = loi; }
  }
  await rpc("_fn_bcai_gui_xong", { p_id: id, p: kq }); return kq;
}
// ===========================================================================
Deno.serve(phucVu({
  nha: "pt-bcai",
  lam: async (c, khoa) => {
    const b = c.b;
    if (b.buoc === "goi") { const k = await rpc("_fn_bcai_lam_goi", { p_id: b.id }); await luu(b.id, { buoc: "tim_hieu", lan_moi: true, mo: true, nhat: [{ luc: luc(), viec: "goi", ...k }] }); return "tim_hieu"; }
    if (b.buoc === "tim_hieu") { if (!n0(b.goi?.dh?.tb?.dt_diem)) { await luu(b.id, { buoc: "loi", loi: "Ngày này chưa có doanh thu, không lập báo cáo", mo: true }); return null; }
      const x = await buocTimHieu(b); if (c.cfg.chi_luat) { await luat(x, "Chỉ chạy bản theo luật"); return "pdf"; } return "viet"; }   // cfg.chi_luat: không gọi AI, không tốn token
    const loi = await buocPdf(b, khoa).catch((e) => "PDF: " + che((e as Error).message).slice(0, 160));
    if (loi && n0(b.lan) < 3) { await luu(b.id, { loi, mo: true, cho_giay: 45 }); return null; }
    await rpc("_fn_bcai_xong", { p_id: b.id, p_loi: loi || (b.nguon === "luat" || b.nhap?.chot?.voi ? b.loi : null) }); return null;
  },
  bo: async (c, ly) => { await luat(c.b, ly); return "pdf"; },
}, async (b, khoa) => {
  if (b.viec === "do") return tra({ ok: true, kq: await doCong(Array.isArray(b.thu) ? b.thu.slice(0, 6) : []) });
  if (b.viec === "kiem_khoa") return tra({ ok: true, kq: await kiemKhoa() });
  if (b.viec === "gui") { if (!Number(b.id)) return tra({ ok: false }, 400); return tra(await gui(Number(b.id), b.kho !== false).catch((e) => ({ ok: false, loi: che((e as Error).message).slice(0, 200) }))); }
  if (b.viec === "luat" && Number(b.id)) { const id = Number(b.id), x: J | null = await rpc("_fn_bcai_xem_nb", { p_id: id }); if (!x || ["xong", "loi"].includes(x.buoc)) return tra({ ok: false }, 400); await luat(x, String(b.ly || "AI không dùng được")); await goiHam("pt-bcai", khoa, { id }, 20000).then((r) => r.body?.cancel()).catch(() => {}); return tra({ ok: true }); }
  return null;
}));
