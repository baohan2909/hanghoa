// NS FLOW — Edge Function: pt-bcai-viet  (BÁO CÁO AI KHU VỰC · phần VIẾT · SQL 406)
// Ba bước giữa của máy bước pt-bcai (xem pt-bcai.ts), mỗi bước đúng MỘT lượt gọi AI:
//   viet       một mô hình viết TRỌN BÀI trên bảng sự thật do máy lập (đoạn văn liền mạch, mỗi đoạn ghi mã sự thật)
//   phan_bien  mô hình KIA soát từng câu, trả danh sách câu sai và cách sửa. Bài chưa qua bước này không bao giờ được phát hành.
//   chot       người viết sửa đúng các chỗ bị nêu; máy kiểm số lần cuối; phần nào vẫn hỏng thì thay bằng phần cùng chủ đề của bản theo luật
// Gọi: { id }, đầu x-bcai-khoa. DEPLOY: verify_jwt = false (tự kiểm khóa nội bộ).
import { ghepLoi, lapKho, n0, soatBai, thayTuCam } from "./pt-bcai-so.ts";
import { bangRutGon, bangSuThat, bangViec } from "./pt-bcai-su-that.ts";
import { chuThao, dungBaoCao, duyet, lapNen, mang, type Nen, NOP_X, soat } from "./pt-bcai-thao.ts";
import { apConLai, apSua, boMa, chotBai, docBai, NOP_BAI, NOP_SUA, thucDonBai } from "./pt-bcai-bai.ts";
import { chu, ganDay, kyBc, luc, luu, phan, phucVu, viecCu } from "./pt-bcai-chung.ts";
import { che, type Ctx, goiCoCauTruc, goiHam, type J } from "./pt-bcai-khoa.ts";
// người viết chính và người phản biện là hai mô hình khác nhau; cfg.nguoi_viet = 'phu' đổi vai
const VIET = (c: Ctx): "chinh" | "phu" => (c.cfg.nguoi_viet === "phu" ? "phu" : "chinh"), PHAN = (c: Ctx): "chinh" | "phu" => (VIET(c) === "phu" ? "chinh" : "phu");
const nenCua = (b: J): Nen => { const g = b.goi || {}, h = b.nhap || {}; return lapNen(g, h.su_that || [], [], h.viec_goi_y || [], lapKho(g), b.viec_cu || []); };
const chuLoi = (l: J[]) => l.map((x) => `[${x.id}] ${x.loi}`).join("\n") || "(không có)";
const kiemXet = (r: J) => (typeof r.xet === "string" && r.xet.trim().length > 4 && !mang(r.xet).some((x) => x?.id) ? ["xet phải là một mảng các đối tượng {id, ket, moi, vi_sao}, không phải chuỗi"] : []);
const dan = (t: J) => new Set<string>(["S1", "S2", "S3", "S4", ...duyet(t).flatMap((x) => x.o.ma)]);

async function buocViet(c: Ctx) {
  const b = c.b, N = nenCua(b), tuan = b.kieu === "tuan", san: J = b.nhap?.san || {};
  const de = `${kyBc(b).replace(/^./, (x) => x.toUpperCase())}.\n\nBẢNG SỰ THẬT (máy chủ đã tính, đúng từng số)\n${bangSuThat(N.st)}\n\n${thucDonBai(N.goi)}\n\nVIỆC GỢI Ý\n${bangViec(N.viec)}\n\n${ganDay(b)}\n\n${viecCu(b)}\n\nHãy viết trọn bài.`;
  const r = await goiCoCauTruc(c, "viet_bai", { sys: ghepLoi(b.loi_dan, "viet_bai"), cc: [NOP_BAI], msgs: chu(de), toi: 28000, muc: c.cfg.suy_nghi?.viet, vai: VIET(c), lan: 2 }, "nop_bai", (x) => docBai(x, N, tuan, san).loi, (x) => { const { t } = docBai(x, N, tuan, san); return t.phan.length >= 3 && t.tieu_de && t.mot_cau; });
  const { t, loi, bu } = docBai(r, N, tuan, san), them = boMa(t, N, b.ngay);
  await luu(b.id, { buoc: "phan_bien", nhap: { ...b.nhap, thao: t, bai_goc: r, doc_bai: { loi, bu, bo_ma: them } }, lan_moi: true, ...phan(c) });
}
async function buocPhanBien(c: Ctx) {
  const b = c.b, N = nenCua(b), t = b.nhap.thao, s = soat(t, N, b.ngay), can = dan(t);
  const nx = await goiCoCauTruc(c, "phan_bien", { sys: ghepLoi(b.loi_dan, "xet"), cc: [NOP_X], toi: 18000, muc: c.cfg.suy_nghi?.phan_bien, vai: PHAN(c), lan: 2, msgs: chu(`SỰ THẬT ĐƯỢC DẪN TRONG BÀI\n${bangSuThat(N.st, can)}\n\nCÁC SỰ THẬT KHÁC (rút gọn, dùng để thử bác bỏ)\n${bangRutGon(N.st, can)}\n\nBÀI VIẾT, ${kyBc(b)}\n${chuThao(t)}\n\nMÁY ĐÃ THẤY CÁC LỖI SAU\n${chuLoi(s.loi)}\n\nHãy soát từng câu.`) }, "nop_xet", kiemXet);
  nx.xet = mang(nx.xet).filter((x) => x?.id);
  await luu(b.id, { buoc: "chot", nhap: { ...b.nhap, nhan_xet: nx, loi_may: s.loi, tong_so: s.tong }, lan_moi: true, ...phan(c) });
}
async function buocChot(c: Ctx, khoa: string, dungAi: boolean, ly: string | null): Promise<string | null> {
  const b = c.b, N = nenCua(b), nh = b.nhap, boQua = !!c.cfg.khong_sua_ai && !!nh.bai_goc, t: J = boQua ? docBai(nh.bai_goc, N, b.kieu === "tuan", nh.san).t : structuredClone(nh.thao), nx: J = nh.nhan_xet || {}, xet: J[] = nx.xet || [], ghi: J = boQua ? { bo_ma: boMa(t, N, b.ngay) } : {}, cu = new Map<string, string>(duyet(t).map((x) => [x.id, x.o.chu])), tran = n0(c.cfg.tran_token_bao) || 130000, con = tran - n0(b.vao) - n0(b.ra);
  const loi = soat(t, N, b.ngay).loi, ca = soatBai(dungBaoCao(t, b.ngay), b.gan_day || []);
  if (dungAi && !boQua && (xet.length || loi.length) && con > 22000) try {
    const r = await goiCoCauTruc(c, "sua_bai", { sys: ghepLoi(b.loi_dan, "sua_bai"), cc: [NOP_SUA], toi: Math.min(14000, con - 14000), muc: c.cfg.suy_nghi?.chot, vai: VIET(c), lan: 1, msgs: chu(`SỰ THẬT ĐƯỢC DẪN TRONG BÀI\n${bangSuThat(N.st, dan(t))}\n\nBÀI CỦA BẠN, ${kyBc(b)}\n${chuThao(t)}\n\nNGƯỜI PHẢN BIỆN: ${nx.mot_dong || ""}\n${xet.map((x) => `[${x.id}] ${({ bo: "không suy ra được, bỏ", ha: "chỉ là suy đoán, hạ mức", sua: "cần sửa" } as J)[x.ket] || ""}: ${x.vi_sao}${x.moi ? ` Gợi ý: ${x.moi}` : ""}`).join("\n")}\n\nMÁY KIỂM\n${chuLoi(loi)}\n${ca.map((x) => "- cả bài: " + x).join("\n")}\n\nHãy sửa.`) }, "nop_sua");
    ghi.sua = apSua(t, r, N);
  } catch (e) { if (n0(b.lan) < 2) throw e; ghi.loi_ai = che((e as Error).message).slice(0, 160); }
  else ghi.khong_sua_ai = ly || (con <= 22000 ? `còn ${con} token cho bản này` : "không có lỗi nào");
  ghi.phan_bien = apConLai(t, xet, cu, N);
  const san: J = nh.san || {}, k = chotBai(t, N, b.ngay, san, san.gioi_han || [], ghi.phan_bien.sot);   // sàn: bản theo luật, pt-bcai lập sẵn ở bước tìm hiểu
  thayTuCam(k.bc); Object.assign(ghi, k.ghi);
  if (k.ghi.ty_le_thay > 0.5 || !k.ghi.dat) { await luu(b.id, { nhap: { ...nh, thao: t, chot: ghi }, ...phan(c) }); await goiHam("pt-bcai", khoa, { viec: "luat", id: b.id, ly: k.ghi.dat ? "Bài AI viết không đạt máy kiểm ở quá nửa số phần" : "Bài AI viết còn lỗi nặng sau khi sửa" }, 60000); return null; }
  await luu(b.id, { buoc: "pdf", bao_cao: k.bc, nhap: { ...nh, thao: t, chot: { ...ghi, ...(ly ? { voi: ly } : {}) } }, ...(ly ? { loi: ly } : {}), lan_moi: true, mo: true, ...phan(c) }); return "pdf";
}

Deno.serve(phucVu({
  nha: "pt-bcai-viet",
  lam: async (c, khoa) => { const b = c.b; c.nhat.push({ luc: luc(), viec: "bat_dau:" + b.buoc, vai: VIET(c) }); if (b.buoc === "viet") { await buocViet(c); return "phan_bien"; } if (b.buoc === "phan_bien") { await buocPhanBien(c); return "chot"; } return await buocChot(c, khoa, true, null); },
  bo: async (c, ly, khoa) => {   // hết hạn, hết token hoặc hỏng nhiều lần: bài ĐÃ qua phản biện thì máy áp nhận xét rồi chốt; chưa phản biện thì dùng bản theo luật (bài nháp vẫn giữ trong nhap)
    const b = c.b; if (b.buoc === "chot" && b.nhap?.nhan_xet && b.nhap?.thao?.phan?.length) return await buocChot(c, khoa, false, ly);
    await goiHam("pt-bcai", khoa, { viec: "luat", id: b.id, ly }, 60000); return null;
  },
}));
