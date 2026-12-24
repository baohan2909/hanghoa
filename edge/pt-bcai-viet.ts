// NS FLOW — Edge Function: pt-bcai-viet  (BÁO CÁO AI KHU VỰC · phần VIẾT · SQL 412)
// Các bước của NGƯỜI VIẾT trong máy bước pt-bcai (người điều tra và phản biện nằm ở pt-bcai-sau):
//   viet       HAI bản nháp độc lập, cùng lúc, mỗi mô hình một bản, mỗi bản một góc nhìn; hỏng một bản thì vẫn đi tiếp bằng bản kia
//   viet_cuoi  viết bản cuối từ hai bản nháp và dàn bài của người so bản
//   chot       sửa đúng các chỗ người phản biện nêu; máy kiểm số; phần nào vẫn hỏng thì thay bằng phần cùng chủ đề của bản theo luật
//   sua_cong   cổng kiểm số độc lập (_fn_bcai_cong) không cho qua: người viết sửa đúng các câu bị nêu, một lần duy nhất
// Gọi: { id }, đầu x-bcai-khoa. DEPLOY: verify_jwt = false (tự kiểm khóa nội bộ).
import { cc, dat, DUONG_CHU, ghepLoi, lapKho, n0, soatBai, thayTuCam } from "./pt-bcai-so.ts";
import { bangRutGon, bangSuThat, bangViec } from "./pt-bcai-su-that.ts";
import { chuThao, dungBaoCao, duyet, lapNen, mang, type Nen, soat } from "./pt-bcai-thao.ts";
import { apConLai, apSua, boMa, chotBai, docBai, NOP_BAI, NOP_SUA, thucDonBai } from "./pt-bcai-bai.ts";
import { chu, ganDay, kyBc, luc, luu, phan, phucVu, toiCua, viecCu } from "./pt-bcai-chung.ts";
import { chot2, laV2, suaCong2, vietDau, vietPhan } from "./pt-bcai-v2.ts";
import { che, type Ctx, goiCoCauTruc, type J, nghi } from "./pt-bcai-khoa.ts";
// 'chinh' = người viết (cfg.mh_viet, khóa chính hãng trước) · 'phu' = người viết nháp thứ hai và phản biện (cfg.mh_phan)
const VIET = "chinh" as const, KIA = "phu" as const, CHO_B = 215000;
const nenCua = (b: J): Nen => { const g = b.goi || {}, h = b.nhap || {}; return lapNen(g, h.su_that || [], [], h.viec_goi_y || [], lapKho(g), b.viec_cu || []); };
const chuLoi = (l: J[]) => l.map((x) => `[${x.id}] ${x.loi}`).join("\n") || "(không có)", dan = (t: J) => new Set<string>(["S1", "S2", "S3", "S4", ...duyet(t).flatMap((x) => x.o.ma)]);
const phatHien = (h: J) => mang(h.phat_hien).map((x, i) => `${i + 1}. ${x.luan_diem} Bằng chứng: ${mang(x.bang_chung).map((y) => y.ma || y.nguon).join(", ")}. Đi ngược hoặc chưa chắc: ${mang(x.phan_bac).join(" ") || "chưa thấy"}${x.quyet_dinh ? ` Nếu đúng: ${x.quyet_dinh}` : ""}`).join("\n");
const deBai = (b: J, N: Nen) => `${kyBc(b).replace(/^./, (x) => x.toUpperCase())}.\n\nBẢNG SỰ THẬT (máy chủ đã tính, đúng từng số)\n${bangSuThat(N.st)}\n\n${b.nhap?.phat_hien?.length ? `ĐIỀU TRA THÊM ĐÃ LÀM (luận điểm để cân nhắc; muốn dùng phải dẫn mã bằng chứng, chỗ chưa chắc phải nói là chưa chắc)\n${phatHien(b.nhap)}\n${mang(b.nhap.bac_bo).length ? "Đã thử và bị số liệu bác bỏ, không viết: " + mang(b.nhap.bac_bo).join(" ") + "\n" : ""}\n` : ""}${thucDonBai(N.goi)}\n\nVIỆC GỢI Ý\n${bangViec(N.viec)}\n\n${ganDay(b)}\n\n${viecCu(b)}`;
const goiBai = (c: Ctx, N: Nen, viec: string, sys: string, de: string, vai: "chinh" | "phu") => { const tuan = c.b.kieu === "tuan", san: J = c.b.nhap?.san || {}; return goiCoCauTruc(c, viec, { sys: ghepLoi(c.b.loi_dan, sys), cc: [NOP_BAI], msgs: chu(de), toi: toiCua(c, "viet", 40000), muc: c.cfg.suy_nghi?.[viec === "viet_cuoi" ? "viet_cuoi" : "viet"] || c.cfg.suy_nghi?.viet, vai, lan: 2, gioi: c.b.tu_dong ? (n0(c.cfg.giay_viet) || 270) * 1000 : 0 }, "nop_bai", (x) => docBai(x, N, tuan, san).loi, (x) => { const { t } = docBai(x, N, tuan, san); return t.phan.length >= 3 && t.tieu_de && t.mot_cau; }); };
const xetSan = (t: J, N: Nen, loi: J[]) => { const can = dan(t); return { dan: bangSuThat(N.st, can), khac: bangRutGon(N.st, can), chu: chuThao(t), loi: chuLoi(loi) }; };   // chữ dựng sẵn cho người phản biện

async function buocViet(c: Ctx): Promise<string> {
  const b = c.b, N = nenCua(b), tuan = b.kieu === "tuan", san: J = b.nhap?.san || {}, ban: J = b.nhap?.ban || {}, de = deBai(b, N), can = (c.cfg.mot_ban ? ["a"] : ["a", "b"]).filter((k) => !ban[k]);
  const r = await Promise.allSettled(can.map(async (k) => {
    const goi = goiBai(c, N, "viet_" + k, "viet_bai", `${de}\n\n${b.loi_dan?.["goc_" + k] || ""}\n\nHãy viết trọn bài.`, k === "a" ? VIET : KIA), x = k === "a" ? await goi : await Promise.race([goi, nghi(CHO_B - (Date.now() - c.t0)).then(() => { throw new Error("Bản nháp thứ hai chưa xong, viết tiếp bằng bản thứ nhất"); })]), { t, loi, bu } = docBai(x, N, tuan, san); boMa(t, N, b.ngay);
    ban[k] = { goc: x, thao: t, chu: chuThao(t), loi: chuLoi(soat(t, N, b.ngay).loi), doc_bai: { loi, bu } }; await luu(b.id, { nhap_ghep: { ban, viec_chu: bangViec(N.viec) }, ...phan(c) });
  }));
  const loi = r.map((x) => (x.status === "rejected" ? (x.reason as Error) : null)).find(Boolean), co = ["a", "b"].filter((k) => ban[k]); const gap = !!b.han && Date.parse(b.han) - Date.now() < 15 * 60000; if (loi && (!co.length || (!ban.a && n0(b.lan) < 2 && !gap))) throw loi;   // bản chính hỏng mà còn lượt, còn giờ thì làm lại đúng bản đó; bản thứ hai hỏng hoặc quá chậm thì không chờ
  if (co.length > 1) { await luu(b.id, { buoc: "so_ban", lan_moi: true, mo: true, ...phan(c) }); return "so_ban"; }
  const t = ban[co[0]].thao; await luu(b.id, { buoc: "phan_bien", nhap_ghep: { thao: t, bai_goc: ban[co[0]].goc, xet_san: xetSan(t, N, soat(t, N, b.ngay).loi) }, lan_moi: true, mo: true, ...phan(c) }); return "phan_bien";
}
async function buocVietCuoi(c: Ctx): Promise<string> {
  const b = c.b, N = nenCua(b), h: J = b.nhap || {}, s: J | null = h.so_ban || null, ban = ["a", "b"].map((k) => h.ban?.[k]).filter(Boolean) as J[], ds = (x: unknown) => mang(x).map((y) => "- " + (typeof y === "string" ? y : JSON.stringify(y))).join("\n");
  const dan1 = s ? `Ý KIẾN NGƯỜI SO HAI BẢN\nLuận điểm nên theo: ${s.luan_diem}\nTiêu đề gợi ý: ${mang(s.tieu_de).join(" / ")}\n${mang(s.nhan_xet).map((x) => `Bản ${x.ban}. Mạnh: ${x.manh} Yếu: ${x.yeu}`).join("\n")}\nDàn bài:\n${mang(s.phan).map((p, i) => `${i + 1}. [${p.chu_de}] ${p.tieu_de}. ${p.y_chinh} (lấy từ ${({ "1": "bản 1", "2": "bản 2", ca_hai: "cả hai bản", moi: "viết mới" } as J)[p.lay_tu] || p.lay_tu}${p.hinh ? `; hình ${p.hinh}` : ""})`).join("\n")}\nPhải giữ:\n${ds(s.phai_giu)}\nPhải bỏ:\n${ds(s.bo)}\n${mang(s.chua_ai_noi).length ? `Cả hai bản bỏ sót:\n${ds(s.chua_ai_noi)}\n` : ""}${mang(s.viec).length ? `Việc nên chọn:\n${ds(s.viec)}` : ""}` : "";
  const x = await goiBai(c, N, "viet_cuoi", "viet_cuoi", `${deBai(b, N)}\n\n${ban.map((y, i) => `===== BẢN NHÁP ${i + 1} =====\n${y.chu}\n\nMáy thấy ở bản ${i + 1}:\n${y.loi}`).join("\n\n")}\n\n${dan1}\n\nHãy viết bản cuối.`, VIET);
  const { t, loi, bu } = docBai(x, N, b.kieu === "tuan", h.san || {}), them = boMa(t, N, b.ngay), l = soat(t, N, b.ngay).loi;
  await luu(b.id, { buoc: "phan_bien", nhap_ghep: { thao: t, bai_goc: x, doc_bai: { loi, bu, bo_ma: them }, xet_san: xetSan(t, N, l) }, lan_moi: true, mo: true, ...phan(c) }); return "phan_bien";
}
const sangLuat = async (b: J, ly: string, them: J = {}): Promise<string> => { await luu(b.id, { ...them, buoc: "luat", nhap_ghep: { ...(them.nhap_ghep || {}), ly_luat: ly }, lan_moi: true, mo: true }); return "luat"; };
async function buocChot(c: Ctx, dungAi: boolean, ly: string | null): Promise<string> {
  const b = c.b, N = nenCua(b), nh = b.nhap, t: J = structuredClone(nh.thao), nx: J = nh.nhan_xet || {}, xet: J[] = nx.xet || [], ghi: J = {}, cu = new Map<string, string>(duyet(t).map((x) => [x.id, x.o.chu])), con = (n0(c.cfg.tran_token_bao) || 1e6) - n0(b.vao) - n0(b.ra);
  const loi = soat(t, N, b.ngay).loi, ca = soatBai(dungBaoCao(t, b.ngay), b.gan_day || []);
  if (dungAi && (xet.length || loi.length) && con > 40000) try {
    const r = await goiCoCauTruc(c, "sua_bai", { sys: ghepLoi(b.loi_dan, "sua_bai"), cc: [NOP_SUA], toi: toiCua(c, "chot", 32000), muc: c.cfg.suy_nghi?.chot, vai: VIET, lan: 1, msgs: chu(`SỰ THẬT ĐƯỢC DẪN TRONG BÀI\n${bangSuThat(N.st, dan(t))}\n\nBÀI CỦA BẠN, ${kyBc(b)}\n${chuThao(t)}\n\nNGƯỜI PHẢN BIỆN: ${nx.mot_dong || ""}\n${xet.map((x) => `[${x.id}] ${({ bo: "không suy ra được, bỏ", ha: "chỉ là suy đoán, hạ mức", sua: "cần sửa" } as J)[x.ket] || ""}: ${x.vi_sao}${x.moi ? ` Gợi ý: ${x.moi}` : ""}`).join("\n")}\n\nMÁY KIỂM\n${chuLoi(loi)}\n${ca.map((x) => "- cả bài: " + x).join("\n")}\n\nHãy sửa.`) }, "nop_sua");
    ghi.sua = apSua(t, r, N);
  } catch (e) { if (n0(b.lan) < 2) throw e; ghi.loi_ai = che((e as Error).message).slice(0, 160); }
  else ghi.khong_sua_ai = ly || (con <= 40000 ? `còn ${con} token cho bản này` : "không có lỗi nào");
  ghi.phan_bien = apConLai(t, xet, cu, N);
  const san: J = nh.san || {}, k = chotBai(t, N, b.ngay, san, san.gioi_han || [], ghi.phan_bien.sot);   // sàn: bản theo luật, pt-bcai lập sẵn ở bước tìm hiểu
  thayTuCam(k.bc); Object.assign(ghi, k.ghi); const nhap_ghep: J = { thao: t, chot: { ...ghi, ...(ly ? { voi: ly } : {}) } };
  if (k.ghi.ty_le_thay > 0.5 || !k.ghi.dat) return await sangLuat(b, k.ghi.dat ? "Bài AI viết không đạt máy kiểm ở quá nửa số phần" : "Bài AI viết còn lỗi nặng sau khi sửa", { nhap_ghep, ...phan(c) });
  await luu(b.id, { buoc: "cong", bao_cao: k.bc, nhap_ghep, ...(ly ? { loi: ly } : {}), lan_moi: true, mo: true, ...phan(c) }); return "cong";
}
// ---------- cổng kiểm số không cho qua: sửa đúng các câu bị nêu, theo đường dẫn trong bao_cao ----------
const NOP_SC = cc("nop_sua_cong", "Nộp các chỗ đã sửa.", { sua: { type: "array", items: { type: "object", properties: { duong: { type: "string", description: "đường dẫn đúng như được nêu" }, chu: { type: "string", description: "toàn bộ chữ mới của đúng chỗ đó" } }, required: ["duong", "chu"] } } }, ["sua"]);
async function buocSuaCong(c: Ctx): Promise<string> {
  const b = c.b, N = nenCua(b), bc: J = structuredClone(b.bao_cao || {}), loi: J[] = mang(b.cong?.loi), D = new Map(DUONG_CHU(bc)), nhom = new Map<string, J[]>(); loi.forEach((x) => { const d = String(x.duong || ""); if (D.has(d)) nhom.set(d, [...(nhom.get(d) || []), x]); });
  const r = await goiCoCauTruc(c, "sua_cong", { sys: ghepLoi(b.loi_dan, "sua_cong"), cc: [NOP_SC], toi: toiCua(c, "chot", 32000), muc: c.cfg.suy_nghi?.chot, vai: VIET, lan: 2, msgs: chu(`BẢNG SỰ THẬT\n${bangSuThat(N.st)}\n\n${kyBc(b).toUpperCase()}: CÁC CHỖ CỔNG KIỂM SỐ KHÔNG CHO QUA\n${[...nhom].map(([d, l]) => `[${d}] ${D.get(d)}\n${l.map((x) => `  - số "${x.so}": ${x.vi}${x.dung != null && x.dung !== "" ? ` Số đúng: ${x.dung}.` : ""}`).join("\n")}`).join("\n\n")}\n\nHãy sửa từng chỗ.`) }, "nop_sua_cong", (x) => (mang(x.sua).some((y) => y?.duong && y?.chu) ? [] : ["sua phải là mảng {duong, chu}"]));
  let n = 0; for (const x of mang(r.sua)) { const d = String(x?.duong || "").replace(/[[\]]/g, "").trim(); if (D.has(d) && String(x.chu || "").trim()) { dat(bc, d, String(x.chu).trim()); n++; } } thayTuCam(bc);
  await luu(b.id, { buoc: "cong", bao_cao: bc, nhap_ghep: { sua_cong: { lan: n0(b.nhap?.sua_cong?.lan) + 1, sua: n, loi_truoc: loi.slice(0, 30) } }, lan_moi: true, mo: true, ...phan(c) }); return "cong";
}

Deno.serve(phucVu({
  nha: "pt-bcai-viet",
  lam: async (c) => { const b = c.b; c.nhat.push({ luc: luc(), viec: "bat_dau:" + b.buoc }); if (laV2(b)) return b.buoc === "viet" ? await vietPhan(c) : b.buoc === "viet_cuoi" ? await vietDau(c) : b.buoc === "sua_cong" ? await suaCong2(c) : await chot2(c); return b.buoc === "viet" ? await buocViet(c) : b.buoc === "viet_cuoi" ? await buocVietCuoi(c) : b.buoc === "sua_cong" ? await buocSuaCong(c) : await buocChot(c, true, null); },
  bo: async (c, ly) => {   // hết hạn, hết token hoặc hỏng nhiều lần: bài ĐÃ qua phản biện thì máy áp nhận xét rồi chốt; bản cuối hỏng thì dùng bản nháp tốt; chưa phản biện mà hết giờ thì dùng bản theo luật (bài nháp vẫn giữ trong nhap)
    const b = c.b; if (laV2(b)) return b.buoc === "chot" && b.nhap?.bai2 ? await chot2(c) : await sangLuat(b, ly); if (b.buoc === "chot" && b.nhap?.nhan_xet && b.nhap?.thao?.phan?.length) return await buocChot(c, false, ly);
    const k = ["a", "b"].find((x) => b.nhap?.ban?.[x]); if (b.buoc === "viet_cuoi" && k && !b.qua_han && !/trần token/.test(ly)) { const N = nenCua(b), t = b.nhap.ban[k].thao; await luu(b.id, { buoc: "phan_bien", nhap_ghep: { thao: t, bai_goc: b.nhap.ban[k].goc, xet_san: xetSan(t, N, soat(t, N, b.ngay).loi) }, loi: ly, lan_moi: true, mo: true }); return "phan_bien"; }
    return await sangLuat(b, ly);
  },
}));
