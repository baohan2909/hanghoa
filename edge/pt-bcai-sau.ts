// NS FLOW — Edge Function: pt-bcai-sau  (BÁO CÁO AI KHU VỰC · phần ĐIỀU TRA và PHẢN BIỆN · SQL 412)
// Các bước của NGƯỜI ĐỌC trong máy bước pt-bcai (người viết nằm ở pt-bcai-viet; tách hai hàm để hai máy Edge thay phiên, không phải chờ máy cũ hết giờ):
//   dao_sau    AI tự đặt câu hỏi, tự tra cứu bằng công cụ CHỈ ĐỌC (_fn_bcai_cc), thử bác bỏ rồi nộp phát hiện; máy dò từng con số với đúng lần tra cứu → thêm dòng vào BẢNG SỰ THẬT
//   doi_so     phần điều tra làm trước trên số tạm: dò lại từng câu với số vừa chốt (không gọi AI)
//   so_ban     đọc hai bản nháp độc lập, so từng phần, chọn phát hiện hay nhất của cả hai, lập dàn bài cho bản cuối
//   phan_bien  soát TỪNG CÂU của bản cuối, trả câu sai và cách sửa
// Gọi: { id }, đầu x-bcai-khoa. DEPLOY: verify_jwt = false (tự kiểm khóa nội bộ).
import { cc, ghepLoi, mang, n0 } from "./pt-bcai-so.ts";
import { bangSuThat, type SuThat } from "./pt-bcai-su-that.ts";
import { chu, ganDay, kyBc, luc, luu, phan, phucVu, toiCua, viecCu } from "./pt-bcai-chung.ts";
import { laV2, phanBien2 } from "./pt-bcai-v2.ts";
import { boNguon, doiSoChot, ghepPhatHien, xetPhatHien } from "./pt-bcai-dao.ts";
import { congCu, type Ctx, goiAI, goiCoCauTruc, type J, khoiTraLai, LoiAI, rpc } from "./pt-bcai-khoa.ts";

const T = { type: "string" }, DS = (p: J, d?: string) => ({ type: "array", items: p, ...(d ? { description: d } : {}) }), O = (p: J, r: string[]) => ({ type: "object", properties: p, required: r });
const PHAN = "soat" as const;   // người so bản và phản biện là mô hình kia
// ===========================================================================
// 1. ĐIỀU TRA
// ===========================================================================
const NOP_PH = cc("nop_phat_hien", "Nộp kết quả điều tra khi đã đủ bằng chứng.", {
  phat_hien: DS(O({ luan_diem: { type: "string", description: "một câu, điều chưa có trong bảng sự thật" }, bang_chung: DS(O({ chu: { type: "string", description: "một câu trọn vẹn, đọc riêng vẫn hiểu, có tên cửa hàng, ngày, số và đơn vị" }, nguon: { type: "string", description: "đúng một nguồn: tc<số> hoặc S<số>" }, loai: { type: "string", enum: ["chac", "tuong_quan", "uoc_tinh"], description: "chac: đọc thẳng từ số · tuong_quan: hai việc đi cùng nhau · uoc_tinh" } }, ["chu", "nguon", "loai"])), phan_bac: DS(T, "điều đi ngược, cách giải thích khác, đã thử gì để bác bỏ"), tin: { type: "string", enum: ["cao", "vua", "thap"] }, quyet_dinh: { type: "string", description: "nếu đúng thì nên làm khác đi điều gì" } }, ["luan_diem", "bang_chung", "phan_bac", "tin"]), "3–5 phát hiện, giá trị quản lý cao trước"),
  da_bac_bo: DS(T, "giả thuyết đã thử và bị số liệu bác bỏ, kèm số"), goi_y_bai: { type: "string", description: "nếu chỉ được viết một chuyện hôm nay thì viết chuyện gì, vì sao, khác các báo cáo gần đây ở đâu" },
}, ["phat_hien", "goi_y_bai"]);
// điều tra trước trên SỐ TẠM (từ 23:05): giữ phát hiện và danh sách lần tra cứu, quay về bước lập gói để chờ giờ chốt số; pt-bcai chạy lại đúng các lần tra cứu đó trên số chốt rồi dò lại từng câu
const veChot = async (c: Ctx, dao: J | null): Promise<string> => { await luu(c.b.id, { buoc: "goi", nhap: { cfg: c.b.nhap?.cfg, su_that: c.b.nhap?.su_that, viec_goi_y: c.b.nhap?.viec_goi_y, ...(dao ? { dao_tam: dao } : {}) }, lan_moi: true, mo: true, ...phan(c) }); return "goi"; };
async function buocDaoSau(c: Ctx): Promise<string> {
  const b = c.b, g: J = b.goi || {}, st: SuThat[] = b.nhap?.su_that || [], tc: J[] = mang(g.tra_cuu), d: J = b.nhap?.dao?.msgs ? b.nhap.dao : { msgs: [], vong: 0, tra: 0, nhac: 0 }, vongMax = n0(c.cfg.dao_vong) || 5, traMax = n0(c.cfg.dao_tra) || 16, CC: J[] = mang(b.loi_dan?.cong_cu).map((x: J) => ({ name: x.name, description: x.description, input_schema: x.input_schema }));
  if (!d.msgs.length) { const gn: string[] = mang(b.loi_dan?.goc_nhin).map(String), k = Math.floor(Date.parse(b.ngay) / 864e5), nay = gn.length ? [0, 1, 2].map((i) => gn[(k * 3 + i) % gn.length]) : [];   // mỗi ngày gợi ba góc khác nhau, xoay vòng
    d.msgs = chu(`BẢNG SỰ THẬT (máy lập từ số liệu, dùng lại được, không cần tra lại)\n${bangSuThat(st)}\n\n${ganDay(b)}\n\n${viecCu(b)}\n\n${nay.length ? "BA GÓC NHÌN NÊN THỬ HÔM NAY\n" + nay.map((x) => "- " + x).join("\n") + "\n\n" : ""}Kỳ này: ${kyBc(b)} (tu ${b.tu}, den ${b.ngay}). Hãy điều tra.`); }
  const ghi = (them: J = {}) => luu(b.id, { nhap_ghep: { dao: d }, tra_cuu: tc, ...them, ...phan(c) });
  while (Date.now() - c.t0 < 215000) {
    if (b.nhap?.tam && b.chot && Date.now() > Date.parse(b.chot) + 30000) return await veChot(c, null);   // đã tới giờ chốt số mà chưa điều tra xong: thôi, sang viết
    const cuoi = d.vong >= vongMax - 1 || d.tra >= traMax || !!d.tra_lai;
    const kq = await goiAI(c, "dao_sau", { sys: ghepLoi(b.loi_dan, "dao"), cc: [...CC, NOP_PH], msgs: d.msgs, toi: toiCua(c, "dao_sau", 24000), muc: c.cfg.suy_nghi?.dao_sau, vai: c.cfg.nguoi_dao === "phu" ? "phu" : "chinh", mhCu: d.mh, ...(cuoi ? { ep: "nop_phat_hien" } : {}) });
    d.vong++; d.mh = kq.noi; const nop = congCu(kq, "nop_phat_hien"), xet = xetPhatHien(nop, tc, st, g), goi = kq.khoi.filter((x) => x.type === "tool_use" && x.name !== "nop_phat_hien").slice(0, 6);
    if (nop && xet.ds.length && (!xet.hong || d.tra_lai || xet.hong <= xet.tong * 0.3)) {   // vài bằng chứng hỏng thì bỏ riêng, hỏng nhiều mới trả lại
      if (b.nhap?.tam) return await veChot(c, { phat_hien: xet.ds, goi_y: boNguon(nop.goi_y_bai), bac_bo: mang(nop.da_bac_bo).map(boNguon), tra: tc.filter((x) => x.dao).map((x) => ({ id: x.id, ten: x.ten, tham_so: x.tham_so })), st: st.map((x) => ({ id: x.id, dau: x.chu.slice(0, 30) })) });
      const { ph, st2 } = ghepPhatHien(xet.ds, st);
      await luu(b.id, { buoc: "viet", nhap_ghep: { su_that: st2, dao: { vong: d.vong, tra: d.tra, bi_loai: xet.loi }, phat_hien: ph, goi_y: boNguon(nop.goi_y_bai), bac_bo: mang(nop.da_bac_bo).map(boNguon) }, tra_cuu: tc, lan_moi: true, mo: true, ...phan(c) }); return "viet"; }
    d.msgs = [...d.msgs, { role: "assistant", content: khoiTraLai(kq.khoi) }];
    if (!goi.length) {
      if (nop) { d.tra_lai = true; c.nhat.push({ luc: luc(), viec: "dao_sau", tra_lai: xet.loi.slice(0, 6).join("; ").slice(0, 400) }); } if (++d.nhac > 3) throw new LoiAI("AI không nộp được kết quả điều tra");
      d.msgs.push({ role: "user", content: [...kq.khoi.filter((x) => x.type === "tool_use").map((x) => ({ type: "tool_result", tool_use_id: x.id, is_error: true, content: `Chưa nhận: ${xet.loi.slice(0, 8).join("; ") || "thiếu nội dung"}.` })), { type: "text", text: nop ? "Sửa đúng các điểm trên rồi nộp lại đủ các mục. Số không có trong nguồn thì bỏ số hoặc bỏ bằng chứng đó." : "Hãy gọi công cụ để tra cứu, hoặc nộp kết quả bằng nop_phat_hien." }] }); await ghi(); continue; }
    const dau = Math.max(0, ...tc.map((t) => n0(String(t.id).slice(2)))), viec = goi.map((x, i) => ({ x, id: "tc" + (dau + 1 + i) })), kqs: J[] = [];
    for (let i = 0; i < viec.length; i += 3) kqs.push(...await Promise.all(viec.slice(i, i + 3).map(async ({ x, id }) => { let r: J; try { r = await rpc("_fn_bcai_cc", { p_kv: b.kv, p_den: b.ngay, p_ten: x.name, p_ts: x.input || {} }, 30000); } catch (e) { r = { loi: "Tra cứu lỗi: " + (e as Error).message.slice(0, 120) }; } return { id, ten: x.name, tham_so: x.input || {}, kq: r, dung: x.id }; })));
    d.tra += kqs.length; const het = d.vong >= vongMax - 1 || d.tra >= traMax;
    d.msgs.push({ role: "user", content: [...kq.khoi.filter((x) => x.type === "tool_use").map((x) => { const r = kqs.find((q) => q.dung === x.id); return { type: "tool_result", tool_use_id: x.id, content: r ? `[${r.id}] ${JSON.stringify(r.kq)}` : "Bỏ qua lần này: mỗi lượt tối đa 6 lần tra cứu." }; }), { type: "text", text: het ? "Đến lúc nộp kết quả bằng nop_phat_hien." : `Đã tra cứu ${d.tra} lần, còn ${traMax - d.tra}. Đào tiếp điều bất ngờ nhất và tìm cách bác bỏ giả thuyết đang có. Đủ căn cứ thì nộp.` }] });
    kqs.forEach(({ dung: _d, ...x }) => tc.push({ ...x, dao: true })); await ghi();
  }
  await ghi({ mo: true, lan_moi: true }); return "dao_sau";   // hết giờ của máy này: lượt sau làm tiếp
}
// số đã chốt: pt-bcai vừa chạy lại đúng các lần tra cứu; dò lại từng câu của phần điều tra trước, câu nào không còn khớp số chốt thì bỏ
async function buocDoiSo(c: Ctx): Promise<string> {
  const b = c.b, d: J = b.nhap?.dao_tam || {}, g: J = b.goi || {}, st: SuThat[] = b.nhap?.su_that || [], r = doiSoChot(d, mang(g.tra_cuu), st, g), { ph, st2 } = ghepPhatHien(r.ds, st);
  await luu(b.id, { buoc: "viet", nhap_ghep: { su_that: st2, phat_hien: ph, goi_y: d.goi_y, bac_bo: d.bac_bo, dao_tam: null, dao: { tu_so_tam: true, bi_loai: r.loi } }, lan_moi: true, mo: true, nhat: [{ luc: luc(), viec: "doi_so", giu: st2.length - st.length, bo: r.loi.length }] }); return "viet";
}
// ===========================================================================
// 2. SO HAI BẢN NHÁP
// ===========================================================================
const NOP_SB = cc("nop_so_ban", "Nộp kết quả so hai bản và dàn bài cho bản cuối.", {
  nhan_xet: DS(O({ ban: { type: "string", enum: ["1", "2"] }, manh: T, yeu: T }, ["ban", "manh", "yeu"])), luan_diem: { type: "string", description: "luận điểm mạnh nhất cho bản cuối, một câu, kèm mã S" }, tieu_de: DS(T, "2 tiêu đề gợi ý, tối đa 18 chữ"), mot_cau: T,
  phan: DS(O({ chu_de: T, tieu_de: { type: "string", description: "câu kết luận của phần" }, y_chinh: { type: "string", description: "lập luận của phần theo thứ tự, kèm mã S cho từng ý" }, lay_tu: { type: "string", enum: ["1", "2", "ca_hai", "moi"] }, hinh: { type: "string", description: "hình hoặc bảng nên đặt" } }, ["chu_de", "tieu_de", "y_chinh", "lay_tu"]), "4–6 phần theo mạch lập luận"),
  phai_giu: DS(T, "phát hiện hoặc câu hay nhất của từng bản, phải còn trong bản cuối, kèm mã S"), bo: DS(T, "ý sai, nói quá, lặp hoặc hiển nhiên phải bỏ, kèm lý do"), chua_ai_noi: DS(T, "điều quan trọng có trong bảng sự thật mà cả hai bản bỏ sót, kèm mã S"), viec: DS(T, "3–4 việc đáng làm nhất theo thứ tự, kèm mã V"),
}, ["nhan_xet", "luan_diem", "phan", "phai_giu", "bo"]);
async function buocSoBan(c: Ctx): Promise<string> {
  const b = c.b, n = b.nhap || {}, ban = ["a", "b"].map((k) => n.ban?.[k]).filter(Boolean) as J[], st: SuThat[] = n.su_that || [];
  const r = await goiCoCauTruc(c, "so_ban", { sys: ghepLoi(b.loi_dan, "so_ban"), cc: [NOP_SB], toi: toiCua(c, "so_ban", 24000), muc: c.cfg.suy_nghi?.so_ban, vai: PHAN, lan: 2, msgs: chu(`BẢNG SỰ THẬT\n${bangSuThat(st)}\n\nVIỆC GỢI Ý\n${n.viec_chu || ""}\n\n${ganDay(b)}\n\n${ban.map((x, i) => `===== BẢN ${i + 1}, ${kyBc(b)} =====\n${x.chu}\n\nMÁY THẤY Ở BẢN ${i + 1}:\n${x.loi || "(không có lỗi)"}`).join("\n\n")}\n\nHãy so hai bản và lập dàn bài cho bản cuối.`) }, "nop_so_ban", (x) => (mang(x.phan).length < 3 ? ["phan phải là mảng 4–6 phần"] : []), (x) => !!x.luan_diem);
  await luu(b.id, { buoc: "viet_cuoi", nhap_ghep: { so_ban: r }, lan_moi: true, mo: true, ...phan(c) }); return "viet_cuoi";
}
// ===========================================================================
// 3. PHẢN BIỆN TỪNG CÂU
// ===========================================================================
const NOP_X = cc("nop_xet", "Nộp kết quả soát từng câu.", { cham: { type: "object", description: "điểm 1–10", properties: { dang_doc: { type: "integer" }, can_cu: { type: "integer" }, loi_van: { type: "integer" }, hanh_dong: { type: "integer" } } }, mot_dong: { type: "string", description: "cảm nhận thật của người đọc, một câu" },
  xet: DS(O({ id: { type: "string", description: "mã câu trong ngoặc vuông" }, ket: { type: "string", enum: ["bo", "ha", "sua"], description: "bo: không suy ra được, bỏ · ha: chỉ là suy đoán, viết lại thành giả thuyết · sua: sai hoặc khó hiểu, viết lại" }, moi: { type: "string", description: "câu thay thế (bắt buộc với ha, sua)" }, vi_sao: T }, ["id", "ket", "vi_sao"])) }, ["xet", "mot_dong"]);
async function buocPhanBien(c: Ctx): Promise<string> {
  const b = c.b, x: J = b.nhap?.xet_san || {};
  const nx = await goiCoCauTruc(c, "phan_bien", { sys: ghepLoi(b.loi_dan, "xet"), cc: [NOP_X], toi: toiCua(c, "phan_bien", 32000), muc: c.cfg.suy_nghi?.phan_bien, vai: PHAN, lan: 2, ...(c.cfg.mh_soat && n0(b.lan) < 2 ? { mh: String(c.cfg.mh_soat), gioi: (n0(c.cfg.giay_soat) || 300) * 1000 } : c.cfg.mh_soat ? { mh: String(c.cfg.mh_viet || "claude-opus-5-6") } : {}), msgs: chu(`SỰ THẬT ĐƯỢC DẪN TRONG BÀI\n${x.dan}\n\nCÁC SỰ THẬT KHÁC (rút gọn, dùng để thử bác bỏ)\n${x.khac}\n\nBÀI VIẾT, ${kyBc(b)}\n${x.chu}\n\nMÁY ĐÃ THẤY CÁC LỖI SAU\n${x.loi}\n\n${ganDay(b)}\n\nHãy soát từng câu.`) }, "nop_xet", (r) => (typeof r.xet === "string" && r.xet.trim().length > 4 && !mang(r.xet).some((y) => y?.id) ? ["xet phải là một mảng các đối tượng {id, ket, moi, vi_sao}, không phải chuỗi"] : []));
  nx.xet = mang(nx.xet).filter((y) => y?.id); await luu(b.id, { buoc: "chot", nhap_ghep: { nhan_xet: nx }, lan_moi: true, mo: true, ...phan(c) }); return "chot";
}
Deno.serve(phucVu({
  nha: "pt-bcai-sau",
  lam: async (c) => { c.nhat.push({ luc: luc(), viec: "bat_dau:" + c.b.buoc }); if (laV2(c.b)) { if (c.b.buoc === "phan_bien") return await phanBien2(c); await luu(c.b.id, { buoc: "viet", lan_moi: true, mo: true }); return "viet"; } return c.b.buoc === "doi_so" ? await buocDoiSo(c) : c.b.buoc === "dao_sau" ? await buocDaoSau(c) : c.b.buoc === "so_ban" ? await buocSoBan(c) : await buocPhanBien(c); },
  // hỏng nhiều lần: bỏ qua bước này, bài vẫn viết được; riêng bản chưa phản biện thì không bao giờ được phát hành nên chuyển sang bản theo luật
  bo: async (c, ly) => { const b = c.b; if (laV2(b) && b.nhap?.bai2 && Object.values(b.nhap?.xet2 || {}).filter((x) => !(x as J).hong).length >= 2) { await luu(b.id, { buoc: "chot", loi: ly, lan_moi: true, mo: true }); return "chot"; } if (b.nhap?.tam) return await veChot(c, null); if (b.qua_han || b.buoc === "phan_bien" || /trần token/.test(ly)) { await luu(b.id, { buoc: "luat", nhap_ghep: { ly_luat: ly }, lan_moi: true, mo: true }); return "luat"; }
    if (b.buoc === "so_ban") { await luu(b.id, { buoc: "viet_cuoi", nhap_ghep: { so_ban: null }, loi: ly, lan_moi: true, mo: true }); return "viet_cuoi"; } await luu(b.id, { buoc: "viet", nhap_ghep: { dao: { bo: ly } }, loi: ly, lan_moi: true, mo: true }); return "viet"; },
}));
