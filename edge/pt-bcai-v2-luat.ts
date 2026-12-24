// NS FLOW — Edge Function pt-bcai · BÁO CÁO TOÀN DIỆN (khuôn v2), BẢN THEO LUẬT: câu nhận xét ghép từ số trong goi.bk, không dùng AI (SQL 436)
// Lưới an toàn: AI hỏng, quá hạn, hoặc một phần AI viết không đạt thì lấy câu ở đây. Thiếu số thì bỏ câu, không đoán.
import { ddmm, n0 } from "./pt-bcai-so.ts";
import { s } from "./pt-bcai-su-that.ts";
type J = Record<string, any>;   // eslint-disable-line @typescript-eslint/no-explicit-any
export const KHOA2 = ["tong", "ch", "sale", "doi", "online", "hang", "gu", "khach", "ton", "luan", "cong", "ngoai"];
export const TEN2: Record<string, string> = { tong: "Tổng quan khu vực", danh_gia: "Đánh giá 360 độ khu vực", kenh: "Các cách bán của khu vực", ch: "Doanh thu và tăng trưởng từng cửa hàng", sale: "Chương trình sale tại cửa hàng", doi: "Đội sale tại cửa hàng", online: "Bán online và livestream", hang: "Hàng hóa và sản phẩm bán chạy", gu: "Khách hàng ưa chuộng: màu, size, dòng", khach: "Khách không mua", ton: "Tồn kho và phân bổ", luan: "Luân chuyển hàng hóa", cong: "Giờ công và nhân sự", ngoai: "Tác động bên ngoài" };
export const tien = (v: unknown) => { const x = n0(v), a = Math.abs(x); return a >= 1e9 ? s(x / 1e9, 1) + " tỷ" : a >= 1e6 ? s(x / 1e6, 1) + " triệu" : a >= 1e3 ? s(Math.round(x / 1e3)) + " nghìn" : s(x) + " đồng"; };
const duong = (v: unknown) => tien(Math.abs(n0(v)));
const muc = (p: unknown) => { const x = n0(p); return Math.abs(x) < 1 ? "" : `${x > 0 ? "cao hơn" : "thấp hơn"} ${s(Math.abs(x), 1)}%`; };
export const hon = (p: unknown) => (muc(p) ? muc(p) + " so với tháng 11" : "ngang tháng 11");
const co = (...v: unknown[]) => v.every((x) => x != null && Number.isFinite(Number(x)));
const cau = (x: string | false | null | undefined, dai = 200) => (x && x.length <= dai ? x.replace(/\s+/g, " ").trim() : null);
const loc = (a: (string | null | false | undefined)[], n = 4) => a.filter((x): x is string => !!x).slice(0, n);
const ten = (a: J[], n: number, f: (x: J) => string) => a.slice(0, n).map(f).join(", ");

const thuong = (x: unknown) => String(x || "").replace(/^./u, (c) => c.toLowerCase());   // tên hàng đứng giữa câu
type Phan = { nhan: string[]; ket: string | null; y?: string | null };
const LAM: Record<string, (bk: J) => Phan> = {
  tong: (bk) => {
    const t = bk.kenh?.tong || {}, g = bk.kenh?.giai_thich || {}, the = (k: string): J => (bk.tong?.the || []).find((x: J) => x.k === k) || {}, d = ddmm(String(bk.ngay || bk.tong?.ngay || "")), dt = the("dt"), them = (v: unknown) => (n0(v) >= 0 ? "thêm " : "bớt ") + duong(v), sale = n0(bk.hang?.sale?.tt_n7) || ((bk.tong?.nhom || []) as J[]).filter((x) => /_s$/.test(x.k)).reduce((a, x) => a + n0(x.ty_n7), 0);
    return { nhan: loc([
      cau(co(t.dt, t.n7, t.pt) && `Ngày ${d} tổng khu vực bán ${tien(t.dt)}. Trung bình 7 ngày là ${tien(t.n7)} mỗi ngày, ${hon(t.pt)}.`),
      cau(co(g.cua_hang, g.doi_sale, g.online) && `So với tháng 11, mỗi ngày cửa hàng ${them(g.cua_hang)}, đội sale ${them(g.doi_sale)}, bán online ${them(g.online)}.`),
      cau(co(dt.v, dt.n7, dt.pt_n7) && `Riêng doanh thu cửa hàng ngày ${d} là ${tien(dt.v)}; trung bình 7 ngày ${tien(dt.n7)}, ${hon(dt.pt_n7)}.`),
      cau(sale > 0 && `Hàng sale chiếm ${s(sale, 1)}% doanh thu cửa hàng trong 7 ngày qua, phần còn lại là hàng chính.`)]),
      ket: cau(co(t.n7, t.pt) && `Tổng khu vực trung bình 7 ngày ${tien(t.n7)} mỗi ngày, ${hon(t.pt)}.`, 160), y: cau(co(t.dt, t.n7, t.pt) && `Tổng khu vực ngày ${d} bán ${tien(t.dt)}; trung bình 7 ngày ${tien(t.n7)}, ${hon(t.pt)}.`, 160) };
  },
  ch: (bk) => {
    const c = bk.ch || {}, t = c.tong || {}, x = ((c.ch || []) as J[]).filter((z) => co(z.lech_xep) && !z.sao).sort((a, b) => n0(b.lech_xep) - n0(a.lech_xep)).map((z) => ({ ten: z.ten, lech: z.lech_xep })), o = c.o || {}, tang: J[] = c.tang_nhieu || x.filter((z) => n0(z.lech) > 0), giam: J[] = c.giam_nhieu || x.filter((z) => n0(z.lech) < 0).reverse(), so = n0(t.so_giam) + n0(t.so_tang);
    return { nhan: loc([
      cau(co(t.so_giam, t.so_tang, t.giam_tien, t.tang_tien) && `${t.so_tang} cửa hàng bán cao hơn tháng 11, cộng lại thêm ${duong(t.tang_tien)} mỗi ngày. ${t.so_giam} cửa hàng thấp hơn, bớt ${duong(t.giam_tien)}.`),
      cau(tang.length > 2 && `Tăng nhiều nhất so với tháng 11: ${ten(tang, 3, (z) => `${z.ten} thêm ${tien(z.lech)}`)} mỗi ngày.`),
      cau(giam.length > 2 && `Giảm nhiều nhất so với tháng 11: ${ten(giam, 3, (z) => `${z.ten} bớt ${duong(z.lech)}`)} mỗi ngày.`),
      cau(co(o.cao_giam?.so, o.thap_giam?.so) && `${o.cao_giam.so} cửa hàng doanh thu cao nhưng đang thấp hơn tháng 11, ${o.thap_giam.so} cửa hàng vừa thấp vừa giảm.`)]),
      ket: cau(co(t.so_giam) && so > 0 && `${t.so_giam} trong ${so} cửa hàng đang bán thấp hơn tháng 11.`, 160), y: cau(co(t.so_giam) && giam.length > 1 && `${t.so_giam} cửa hàng bán thấp hơn tháng 11, nhiều nhất là ${giam[0].ten} và ${giam[1].ten}.`, 160) };
  },
  sale: (bk) => {
    const x = bk.sale || {}, k = (x.khu_vuc || []).find((z: J) => z.kv === x.kv) || {}, m = x.sach?.da_mo || k.sach_da_mo || {}, c = x.sach?.chua_mo || k.sach_chua_mo || {};
    return { nhan: loc([
      cau(co(k.so_ch, k.tong_ch, k.hieu_qua, k.chua, k.chua_du) && `Đã mở ở ${k.so_ch} trong ${k.tong_ch} cửa hàng: ${k.hieu_qua} hiệu quả, ${k.chua} chưa hiệu quả, ${k.chua_du} chưa đủ 5 ngày${n0(k.tach) ? `, ${k.tach} nơi xét riêng vì có đội sale đến hoặc rời đi` : ""}.`),
      cau(co(m.so_ch, m.n7, m.pt) && `Trong nhóm so được với nhau, ${m.so_ch} cửa hàng đã mở bán ${tien(m.n7)} mỗi ngày, ${hon(m.pt)}${co(m.so_tang) ? `; ${m.so_tang} cửa hàng tăng` : ""}.`),
      cau(co(c.so_ch, c.n7, c.pt) && `${c.so_ch} cửa hàng chưa mở trong nhóm so sánh bán ${tien(c.n7)} mỗi ngày, ${hon(c.pt)}.`),
      cau(co(m.pt_chinh) && n0(m.pt_chinh) < 0 && `Ở các cửa hàng đã mở của nhóm này, hàng chính ${hon(m.pt_chinh)}.`)]),
      ket: cau(co(m.pt, c.pt) && `Nơi đã mở chương trình ${hon(m.pt)}, nơi chưa mở ${hon(c.pt)}.`, 160), y: cau(co(k.so_ch, k.tong_ch, m.pt, c.pt) && `Chương trình sale đã mở ở ${k.so_ch} trong ${k.tong_ch} cửa hàng; nơi đã mở ${hon(m.pt)}, nơi chưa mở ${hon(c.pt)}.`, 160) };
  },
  doi: (bk) => {
    const x = bk.doi || {}, t = x.tong || {}, m = x.so_ch_moi_ngay || {}, tb = (v: unknown, n: unknown) => (n0(n) ? n0(v) / n0(n) : null), kn = x.nhip?.khu_vuc || {}, a = kn.n7?.dt_luot ?? tb(t.doi7, m.n7), b = kn.t11?.dt_luot ?? tb(t.doi_t11, m.t11), ch = ((x.ch || []) as J[]).filter((z) => co(z.tong7)).sort((p, q) => n0(q.tong7) - n0(p.tong7));
    return { nhan: loc([
      cau(co(t.doi7, t.pt_doi) && `Đội sale bán trung bình ${tien(t.doi7)} mỗi ngày trong 7 ngày qua, ${hon(t.pt_doi)}.`),
      cau(co(m.n7, m.t11) && `Mỗi ngày có ${s(n0(m.n7), 1)} cửa hàng có đội sale, tháng 11 là ${s(n0(m.t11), 1)}.`),
      cau(a != null && b != null && `Tính trên 1 cửa hàng có đội sale, mỗi ngày đội bán ${tien(a)}, tháng 11 là ${tien(b)}.`),
      cau(ch.length > 2 && `Tổng cửa hàng và đội sale cao nhất 7 ngày qua: ${ten(ch, 3, (z) => `${z.ten} (${tien(z.tong7)})`)} mỗi ngày.`)]),
      ket: cau(co(t.pt_tong) && `Tổng doanh thu tại các cửa hàng có đội sale ${hon(t.pt_tong)}.`, 160), y: cau(co(t.doi7, t.pt_doi) && `Đội sale tại cửa hàng bán ${tien(t.doi7)} mỗi ngày, ${hon(t.pt_doi)}.`, 160) };
  },
  online: (bk) => {
    const x = bk.online || {}, the = (k: string): J => (x.the || []).find((z: J) => z.k === k) || {}, d = the("dt_onl"), l = the("live"), v = the("video"), h = (x.live || []).find((z: J) => z.k === "gio") || {}, g = (x.live || []).find((z: J) => z.k === "dt_gio") || {}, q = x.xep_dem || {}, ng = ddmm(String(x.ngay || "")), so = co(d.n7, d.pt_n7_t11) ? `; trung bình 7 ngày ${tien(d.n7)}, ${hon(d.pt_n7_t11)}` : co(d.pt_t11) ? `, ${hon(d.pt_t11)}` : "";
    return { nhan: loc([
      cau(co(d.v) && `Ngày ${ng} bán online ${tien(d.v)}${so}.`),
      cau(co(l.v, v.v) && `Bán qua video ${tien(v.v)}, qua livestream ${tien(l.v)} trong ngày ${ng}.`),
      cau(co(h.n7, h.t11, g.n7) && `Trung bình 7 ngày livestream ${s(n0(h.n7), 1)} giờ mỗi ngày, tháng 11 là ${s(n0(h.t11), 1)} giờ; mỗi giờ livestream bán ${tien(g.n7)}.`),
      cau(co(q.hieu_qua, q.chua) && `Theo 30 ngày, ${q.hieu_qua} cửa hàng livestream hiệu quả, ${q.chua} cửa hàng chưa hiệu quả.`)]),
      ket: cau(co(d.n7, d.pt_n7_t11) && `Bán online trung bình 7 ngày ${tien(d.n7)} mỗi ngày, ${hon(d.pt_n7_t11)}.`, 160) || cau(co(d.v) && `Bán online ngày ${ng} đạt ${tien(d.v)}${so}.`, 160), y: cau(co(d.n7, d.pt_n7_t11, h.n7) && `Bán online ${tien(d.n7)} mỗi ngày, ${hon(d.pt_n7_t11)}; livestream ${s(n0(h.n7), 1)} giờ mỗi ngày.`, 160) || cau(co(d.v) && `Bán online ngày ${ng} đạt ${tien(d.v)}.`, 160) };
  },
  hang: (bk) => {
    const x = bk.hang || {}, n = (k: string): J => (x.nhom || []).find((z: J) => z.k === k) || {}, c = x.chinh || {}, sl = x.sale || {}, t = x.top || {}, dau = (k: string) => (t[k] || [])[0], tn = (z: J) => `${thuong(z.ten)} (${z.mm})`, gi = (x.giam_chinh || [])[0];
    return { nhan: loc([
      cau(co(c.dt_n7, c.n7_so_t11, sl.dt_n7, sl.tt_n7) && `Hàng chính bán ${tien(c.dt_n7)} mỗi ngày, ${hon(c.n7_so_t11)}; hàng sale ${tien(sl.dt_n7)}, chiếm ${s(n0(sl.tt_n7), 1)}% doanh thu cửa hàng.`),
      cau(co(n("bh_c").n7_so_t11, n("nv_c").n7_so_t11) && `Trong hàng chính, mũ bảo hiểm ${hon(n("bh_c").n7_so_t11)}, nón vải ${hon(n("nv_c").n7_so_t11)}.`),
      cau(!!dau("bh_c") && !!dau("bh_s") && `Mũ bảo hiểm bán chạy nhất 7 ngày: hàng chính ${tn(dau("bh_c"))} ${s(n0(dau("bh_c").sl_7n))} cái, hàng sale ${tn(dau("bh_s"))} ${s(n0(dau("bh_s").sl_7n))} cái.`),
      cau(!!gi && co(gi.sl_n7, gi.sl_goc) && `Mã hàng chính giảm nhiều nhất là ${tn(gi)}: mỗi ngày ${s(n0(gi.sl_n7), 1)} cái, tháng 11 là ${s(n0(gi.sl_goc), 1)} cái.`)]),
      ket: cau(co(c.n7_so_t11, sl.tt_n7) && `Hàng chính ${hon(c.n7_so_t11)}, hàng sale chiếm ${s(n0(sl.tt_n7), 1)}% doanh thu cửa hàng.`, 160), y: cau(co(c.n7_so_t11) && !!dau("bh_s") && `Hàng chính ${hon(c.n7_so_t11)}; mũ sale bán chạy nhất là ${tn(dau("bh_s"))}, ${s(n0(dau("bh_s").sl_7n))} cái trong 7 ngày.`, 160) };
  },
  gu: (bk) => {
    const x = bk.gu || {}, m = ((x.mau_bh || []) as J[]).filter((z) => co(z.ban_pt, z.ton_pt)), z7 = ((x.size || []) as J[]).filter((z) => co(z.ban_pt, z.ton_pt)), top = (a: J[]) => [...a].sort((p, q) => n0(q.ban_pt) - n0(p.ban_pt)), thieu = (a: J[]) => [...a].sort((p, q) => n0(q.ban_pt) - n0(q.ton_pt) - n0(p.ban_pt) + n0(p.ton_pt))[0], a = top(m), b = top(z7), tm = thieu(m), ts = thieu(z7);
    return { nhan: loc([
      cau(a.length > 2 && `Mũ bảo hiểm bán nhiều nhất theo màu: ${ten(a, 3, (z) => `${String(z.k).toLowerCase()} ${s(n0(z.ban_pt), 1)}%`)}.`),
      cau(b.length > 2 && `Theo size: ${ten(b, 3, (z) => `${z.k} ${s(n0(z.ban_pt), 1)}%`)} số mũ bán ra.`),
      cau(!!tm && n0(tm.ban_pt) - n0(tm.ton_pt) >= 3 && `Màu ${String(tm.k).toLowerCase()} chiếm ${s(n0(tm.ban_pt), 1)}% số mũ bán nhưng chỉ ${s(n0(tm.ton_pt), 1)}% số mũ đang tồn.`),
      cau(!!ts && n0(ts.ban_pt) - n0(ts.ton_pt) >= 3 && `Size ${ts.k} chiếm ${s(n0(ts.ban_pt), 1)}% số mũ bán, ${s(n0(ts.ton_pt), 1)}% số mũ đang tồn.`)]),
      ket: cau(a.length > 1 && b.length > 1 && `Khách ở đây mua nhiều nhất màu ${String(a[0].k).toLowerCase()}, ${String(a[1].k).toLowerCase()} và size ${b[0].k}, ${b[1].k}.`, 160) };
  },
  khach: (bk) => {
    const x = bk.khach || {}, n = x.so?.n7 || {}, l = ((x.ly_do || []) as J[]).filter((z) => z.ten !== "Khác" && n0(z.n7) > 0);
    return { nhan: loc([cau(co(n.khong_mua, n.so_ch) && `7 ngày qua, ${n.so_ch} cửa hàng có ghi nhận ${s(n0(n.khong_mua))} lượt khách không mua.`), cau(l.length > 1 && `Lý do nhiều nhất: ${ten(l, 2, (z) => `${String(z.ten).toLowerCase()} ${s(n0(z.pt), 1)}%`)}.`)], 2), ket: cau(l.length > 0 && `Lý do khách không mua nhiều nhất là ${String(l[0].ten).toLowerCase()}.`, 160) };
  },
  ton: (bk) => {
    const x = bk.ton || {}, t = x.tong || {}, h = ((x.ma_het || []) as J[])[0];
    return { nhan: loc([
      cau(co(t.ton, t.du) && `Cửa hàng đang tồn ${s(n0(t.ton))} sản phẩm, đủ bán khoảng ${s(n0(t.du))} ngày${co(t.du_bh, t.du_nv) ? `: mũ bảo hiểm ${s(n0(t.du_bh))} ngày, nón vải ${s(n0(t.du_nv))} ngày` : ""}.`),
      cau(co(t.thieu, t.vua, t.thua) && `${t.thieu} cửa hàng thiếu hàng, ${t.vua} cửa hàng đủ, ${t.thua} cửa hàng dư.`),
      cau(co(t.het, t.ban_deu, t.het_pt) && `${s(n0(t.het))} lượt mã đang hết trong ${s(n0(t.ban_deu))} lượt mã bán đều, tức ${s(n0(t.het_pt), 1)}%.`),
      cau(!!h && co(h.so_ch) && `Mã hết ở nhiều nơi nhất là ${thuong(h.ten)}${String(h.ten).toLowerCase().includes(String(h.mau || "?").toLowerCase()) ? "" : " " + String(h.mau || "").toLowerCase()} (${h.mm}): ${h.so_ch} cửa hàng${co(h.kho) ? `, kho tổng còn ${s(n0(h.kho))}` : ""}.`)]),
      ket: cau(co(t.thieu, t.thua) && `Hàng phân bổ chưa đều: ${t.thieu} cửa hàng thiếu trong khi ${t.thua} cửa hàng dư.`, 160), y: cau(co(t.thieu, t.thua, t.het_pt) && `${t.thieu} cửa hàng thiếu hàng, ${t.thua} cửa hàng dư; ${s(n0(t.het_pt), 1)}% mã bán đều đang hết tại cửa hàng.`, 160) };
  },
  luan: (bk) => {
    const x = bk.luan || {}, l = x.lau || {}, p = x.phieu || {}, g = x.goi_y_tong || {}, nl = (x.nam_lai?.ch || []) as J[];
    return { nhan: loc([
      cau(co(l.sl, l.ton_pt, l.gt) && `${s(n0(l.sl))} sản phẩm nằm lâu không bán, bằng ${s(n0(l.ton_pt), 1)}% số tồn, giá niêm yết ${tien(l.gt)}.`),
      cau(nl.length > 0 && `${nl.length} cửa hàng đã chuyển hẳn sang bán sale còn giữ ${s(nl.reduce((a, z) => a + n0(z.sl), 0))} sản phẩm hàng chính.`),
      cau(co(p.tao?.sl, p.cho?.sl) && `7 ngày qua lập phiếu chuyển ${s(n0(p.tao.sl))} sản phẩm; còn ${s(n0(p.cho.sl))} sản phẩm chờ xuất kho.`),
      cau(co(g.sl) && n0(g.sl) > 0 && `Có ${s(n0(g.sl))} sản phẩm đang dư ở nơi này mà nơi khác trong khu vực đang thiếu.`)]),
      ket: cau(co(l.ton_pt) && `${s(n0(l.ton_pt), 1)}% số hàng tồn ở cửa hàng nằm lâu không bán.`, 160), y: cau(co(l.sl, l.ton_pt) && `${s(n0(l.sl))} sản phẩm nằm lâu không bán ở cửa hàng, bằng ${s(n0(l.ton_pt), 1)}% số tồn.`, 160) };
  },
  cong: (bk) => {
    const c = bk.cong || {}, a = c.so?.n7 || {}, b = c.so?.t11 || {}, p = c.so?.pt_n7_t11 || {}, u = c.chua || {};
    return { nhan: loc([
      cau(co(a.gio, p.gio, a.nv, b.nv) && `Trung bình 7 ngày dùng ${s(n0(a.gio))} giờ công mỗi ngày, ${hon(p.gio)}; ${s(n0(a.nv))} người làm mỗi ngày, tháng 11 là ${s(n0(b.nv))}.`),
      cau(co(a.dt_gio, b.dt_gio, p.dt_gio) && `Mỗi giờ công bán ${tien(a.dt_gio)}, tháng 11 là ${tien(b.dt_gio)}${muc(p.dt_gio) ? `, ${muc(p.dt_gio)}` : ""}.`),
      cau(co(a.dt_gio_ca, p.dt_gio_ca) && `Tính cả bán online thì mỗi giờ công bán ${tien(a.dt_gio_ca)}, ${hon(p.dt_gio_ca)}.`),
      cau(co(u.gio, u.gio_cho) && `Ngày này còn ${s(n0(u.gio_cho), 1)} giờ chờ duyệt và ${s(n0(u.gio), 1)} giờ chưa giải trình, đều đã tính.`)]),
      ket: cau(co(p.gio, p.dt_gio) && `Giờ công ${hon(p.gio)}, còn doanh thu mỗi giờ công ${hon(p.dt_gio)}.`, 160), y: cau(co(a.dt_gio, p.dt_gio, a.live_gio) && `Mỗi giờ công bán ${tien(a.dt_gio)}, ${hon(p.dt_gio)}; mỗi ngày có ${s(n0(a.live_gio), 1)} giờ livestream.`, 160) };
  },
  ngoai: (bk) => {
    const y = ((bk.ngoai?.y || []) as unknown[]).map((x) => String(x).replace(/\s*(Không có|Chưa có) số liệu thời tiết[^.]*\./, "").trim()).filter(Boolean), m = bk.ngoai?.muc || {}, tach = y.flatMap((x) => (x.length <= 200 ? [x] : x.split(/(?<=[.;])\s+/).filter((q) => q.length <= 200 && q.length > 25))).map((x) => x.replace(/;$/, "."));
    return { nhan: loc(tach.map((x) => cau(x))), ket: cau(m.chu, 160) || cau(co(m.thuc, m.muc) && `Doanh thu cửa hàng ${tien(m.thuc)}, mức thường của ngày như vậy là ${tien(m.muc)}.`, 160) || cau(tach[0], 160) };
  },
};
// đề xuất theo luật: chỉ việc có sẵn hàng, sẵn nơi, đủ căn cứ trong số
function deXuat(bk: J, ngay: string): J[] {
  const r: J[] = [], han = (k: number) => new Date(Date.parse(ngay) + k * 864e5).toISOString().slice(0, 10), het = ((bk.ton?.ma_het || []) as J[]).filter((x) => n0(x.kho) > 0 && n0(x.so_ch) > 1).slice(0, 3), nl = (bk.luan?.nam_lai?.ch || []) as J[], g = bk.luan?.goi_y_tong || {}, gy = ((bk.luan?.goi_y || []) as J[]).slice(0, 5), chua = ((bk.sale?.ch || []) as J[]).filter((x) => x.xep === "chua").sort((a, b) => n0(a.pt_xep) - n0(b.pt_xep)), cho = bk.luan?.phieu?.cho || {};
  const maCh = (a: unknown[]) => [...new Set(a.map(String).filter((x) => /^(CH|DB)\d+$/.test(x)))].slice(0, 12);
  if (het.length) r.push({ viec: `Xuất kho ${het.length} mã đang hết ở nhiều cửa hàng: ${het.map((x) => x.mm).join(", ")}`, can_cu: `${het.map((x) => `${x.mm} hết ở ${x.so_ch} cửa hàng, kho tổng còn ${s(n0(x.kho))}`).join("; ")}.`, dieu_kien: "Kho tổng còn hàng, chỉ cần xuất và giao.", ai: "Điều phối hàng hóa", do: `Số cửa hàng còn hết các mã này, tới ngày ${ddmm(han(3))}`, phan: "ton", sp: het.map((x) => x.mm), ma_ch: maCh(het.flatMap((x) => (x.noi || []).map((y: J) => y.ma))), han: han(3) });
  if (n0(cho.sl) > 0) r.push({ viec: `Xuất kho ${s(n0(cho.sl))} sản phẩm của ${s(n0(cho.phieu))} phiếu đang chờ, ưu tiên cửa hàng thiếu hàng`, can_cu: `Phiếu đã lập nhưng kho chưa xuất: ${s(n0(cho.sl))} sản phẩm.${n0(bk.ton?.tong?.thieu) ? ` ${bk.ton.tong.thieu} cửa hàng đang thiếu hàng.` : ""}`, dieu_kien: "Phiếu đã lập sẵn, kho cần xếp thứ tự xuất.", ai: "Điều phối hàng hóa", do: `Số sản phẩm còn chờ xuất, tới ngày ${ddmm(han(4))}`, phan: "luan", sp: [], ma_ch: [], han: han(4) });
  if (nl.length) r.push({ viec: `Thu hồi hàng chính còn nằm ở ${nl.length} cửa hàng đã chuyển hẳn sang bán sale`, can_cu: `Còn ${s(nl.reduce((a, x) => a + n0(x.sl), 0))} sản phẩm; nhiều nhất là ${nl.slice(0, 2).map((x) => `${x.ten} (${s(n0(x.sl))})`).join(", ")}.`, dieu_kien: "Các cửa hàng này không còn bán hàng chính.", ai: "Điều phối hàng hóa", do: `Số hàng chính còn lại ở các cửa hàng này, tới ngày ${ddmm(han(7))}`, phan: "luan", sp: [], ma_ch: maCh(nl.map((x) => x.ma)), han: han(7) });
  if (gy.length && n0(g.sl)) r.push({ viec: `Chuyển ${s(n0(g.sl))} sản phẩm từ nơi dư sang nơi thiếu trong khu vực theo danh sách gợi ý`, can_cu: `Ví dụ ${gy.slice(0, 2).map((x) => `${x.mm} từ ${x.tu_ten} sang ${x.den_ten}${n0(x.km) ? `, cách ${s(n0(x.km), 1)} km` : ""}`).join("; ")}.`, dieu_kien: "Nơi chuyển còn dư, nơi nhận đang bán được mã đó.", ai: "Điều phối hàng hóa", do: `Số sản phẩm đã chuyển, tới ngày ${ddmm(han(5))}`, phan: "luan", sp: [...new Set(gy.map((x) => String(x.mm)))], ma_ch: maCh(gy.map((x) => x.den)), han: han(5) });
  if (chua.length) r.push({ viec: `Xem lại hàng trưng bày và mã đang có ở ${chua.length} cửa hàng chưa hiệu quả của chương trình sale`, can_cu: `So với tháng 11: ${chua.slice(0, 3).map((x) => `${x.ten} ${muc(x.pt_xep) || "ngang"}`).join("; ")}.`, dieu_kien: "Quản lý khu vực đến tận nơi, chưa cần thêm người hay thêm hàng.", ai: "Quản lý khu vực", do: `Doanh thu cửa hàng trung bình 7 ngày so với tháng 11, tới ngày ${ddmm(han(7))}`, phan: "sale", sp: [], ma_ch: maCh(chua.map((x) => x.ma)), han: han(7) });
  const cq = bk.cong?.chua || {}; if (r.length < 5 && n0(cq.gio) + n0(cq.gio_cho) > 0) r.push({ viec: "Duyệt và giải trình hết giờ công còn treo trong ngày", can_cu: `Còn ${s(n0(cq.gio_cho), 1)} giờ chờ duyệt ở ${n0(cq.so_ch_cho)} cửa hàng và ${s(n0(cq.gio), 1)} giờ chưa giải trình ở ${n0(cq.so_ch)} cửa hàng.`, dieu_kien: "Làm ngay trên App Chấm công.", ai: "Quản lý khu vực", do: `Số giờ còn treo, tới ngày ${ddmm(han(2))}`, phan: "cong", sp: [], ma_ch: [], han: han(2) });
  return r.filter((x) => String(x.viec).length <= 140).slice(0, 6);
}
export const nhinLai2 = (v: J[]): J[] => { const da = new Set<string>(); return (v || []).filter((x) => { const k = String(x.viec || "").slice(0, 40); if (!x.viec || da.has(k) || !["dat", "chua"].includes(x.ket_qua) || /dời|vào ca|bớt|nhân viên/i.test(x.viec)) return false; da.add(k); return true; }).slice(0, 4).map((x) => ({ viec: String(x.viec).slice(0, 290), ket_qua: `${x.ket_qua === "dat" ? "Đạt" : "Chưa đạt"}, đo tới ngày ${ddmm(x.han || "")}.` })); };
export function ghiChu2(bk: J): string[] {
  const g: string[] = [], c = bk.cong?.chua || {}, thieu = Object.keys(bk._thieu || {}).filter((k) => TEN2[k]); if (thieu.length) g.push(`Chưa lấy được số liệu của phần: ${thieu.map((k) => TEN2[k]).join(", ")}.`);
  g.push(bk.tuan?.nhan ? `Tuần này là ${bk.tuan.nhan.nay}, tuần trước là ${bk.tuan.nhan.truoc}, mọi số là trung bình mỗi ngày. Tháng 11 là trung bình mỗi ngày từ 01/11 đến 30/11.` : "Trung bình 7 ngày là 7 ngày gần nhất, gồm cả ngày báo cáo. Tháng 11 là trung bình mỗi ngày từ 01/11 đến 30/11."); if (n0(c.gio) || n0(c.gio_cho)) g.push("Giờ công là số sơ bộ, gồm cả giờ chờ duyệt và chưa giải trình.");
  if (bk.online) g.push("Doanh thu online tính riêng, không nằm trong doanh thu cửa hàng và đội sale. Đơn online mới đặt còn có thể hủy."); if (bk.ton?.ton_kieu === "hien_tai") g.push("Số tồn kho là số hiện tại lúc lập báo cáo."); return g.slice(0, 5);
}
export const Y_CHUNG = ["Số liệu chi tiết nằm trong bảng của từng phần.", "Phần nào chưa lấy được số liệu thì có ghi ở cuối báo cáo.", "Mức so sánh chính là trung bình tháng 11.", "Trung bình 7 ngày gồm cả ngày báo cáo.", "Đề xuất nằm ở cuối báo cáo."];
// ---------- BẢN TUẦN: câu so tuần này với tuần trước đứng đầu từng phần, bỏ câu nói riêng ngày cuối tuần ----------
const honT = (p: unknown) => (p == null ? "" : muc(p) ? muc(p) + " so với tuần trước" : "ngang tuần trước"), dong = (a: unknown, k: string): J => ((a || []) as J[]).find((x) => x.k === k) || {}, them = (v: unknown) => (n0(v) >= 0 ? "thêm " : "bớt ") + duong(v);
const TUAN: Record<string, (t: J) => (string | false)[]> = {
  tong: (t) => { const k = dong(t.kenh, "tong"), ds = ((t.kenh || []) as J[]).filter((x) => !["tong", "lon"].includes(x.k) && co(x.lech)).sort((a, b) => Math.abs(n0(b.lech)) - Math.abs(n0(a.lech))); return [co(k.nay, k.pt) && `Tuần này tổng khu vực bán ${tien(k.nay)} mỗi ngày, ${honT(k.pt)}.`, ds.length > 1 && `Thay đổi nhiều nhất so với tuần trước: ${ds.slice(0, 3).map((x) => `${thuong(x.ten)} ${them(x.lech)}`).join(", ")} mỗi ngày.`]; },
  ch: (t) => { const a = ((t.ch || []) as J[]).filter((x) => co(x.lech)), g = a.filter((x) => n0(x.lech) > 0), h = a.filter((x) => n0(x.lech) < 0).reverse(); return [a.length > 0 && `So với tuần trước, ${g.length} cửa hàng bán cao hơn, ${h.length} cửa hàng thấp hơn.`, g.length > 1 && h.length > 1 && `Tăng nhiều nhất trong tuần: ${g.slice(0, 2).map((x) => `${x.ten} ${them(x.lech)}`).join(", ")}. Giảm nhiều nhất: ${h.slice(0, 2).map((x) => `${x.ten} ${them(x.lech)}`).join(", ")} mỗi ngày.`]; },
  hang: (t) => { const a = ((t.nhom || []) as J[]).filter((x) => co(x.pt)); return [a.length > 1 && `So với tuần trước: ${a.map((x) => `${thuong(x.ten)} ${muc(x.pt) || "không đổi"}`).join(", ")}.`]; },
  online: (t) => { const k = dong(t.online, "dt_onl"), l = dong(t.online, "live"); return [co(k.nay, k.pt) && `Tuần này bán online ${tien(k.nay)} mỗi ngày, ${honT(k.pt)}${co(l.nay, l.pt) ? `; riêng livestream ${tien(l.nay)}, ${honT(l.pt)}` : ""}.`]; },
  doi: (t) => { const k = dong(t.doi, "doi7"), s1 = dong(t.doi, "so_ch"); return [co(k.nay, k.pt) && `Tuần này đội sale bán ${tien(k.nay)} mỗi ngày, ${honT(k.pt)}${co(s1.nay, s1.truoc) ? `; mỗi ngày có mặt ở ${s(n0(s1.nay), 1)} cửa hàng, tuần trước ${s(n0(s1.truoc), 1)}` : ""}.`]; },
  cong: (t) => { const g = dong(t.cong, "gio"), d = dong(t.cong, "dt_gio"); return [co(g.nay, g.pt, d.nay, d.pt) && `Tuần này dùng ${s(Math.round(n0(g.nay)))} giờ công mỗi ngày, ${honT(g.pt)}; mỗi giờ công bán ${tien(d.nay)}, ${honT(d.pt)}.`]; },
};
function theoTuan(k: string, p: Phan, bk: J, ngay: string): Phan {
  const rieng = new RegExp(`(ngày|đến) ${ddmm(ngay)}|^${ddmm(ngay)} là|ngày này|một ngày như vậy`, "i"), bo = (x: string) => !rieng.test(x), t = bk.tuan ? loc((TUAN[k]?.(bk.tuan) || []).map((x) => cau(x))) : [], con = p.nhan.filter(bo), ngan = t.find((x) => x.length <= 160);
  return { nhan: [...t, ...con].slice(0, 4), ket: p.ket && bo(p.ket) ? p.ket : ngan || con.find((x) => x.length <= 160) || null, y: ngan || (p.y && bo(p.y) ? p.y : null) };
}
// bản theo luật trọn vẹn; lyDo: vì sao không có phần AI viết (null = chỉ dùng làm câu dự phòng)
export function baiLuat2(b: J, lyDo?: string | null): J {
  const bk = b.goi?.bk || {}, nhan: J = {}, ket: J = {}, yP: J = {};
  for (const k of KHOA2) { if (!bk[k]) continue; let p: Phan = { nhan: [], ket: null }; try { p = LAM[k](bk); } catch (e) { console.error("luật v2", k, (e as Error).message); }
    if (b.kieu === "tuan") p = theoTuan(k, p, bk, String(b.ngay));
    if (!p.nhan.length) p.nhan = ["Số liệu của phần này nằm trong bảng bên trên."]; nhan[k] = p.nhan; ket[k] = p.ket || p.nhan.find((x) => x.length <= 160) || "Xem số liệu trong bảng bên trên."; yP[k] = p.y; }
  const y = [...new Set([...["tong", "ch", "sale", "hang", "ton", "cong", "online"].map((k) => yP[k]), yP.luan, yP.doi, ...Object.values(ket)].filter((x) => x && String(x).length <= 160).map(String))].slice(0, 7);
  while (y.length < 5) y.push(Y_CHUNG[y.length]);
  const t = bk.kenh?.tong || {}, c = bk.ch?.tong || {}, dx = deXuat(bk, String(b.ngay)), tuan = b.kieu === "tuan", kt = dong(bk.tuan?.kenh, "tong"), ky = `${ddmm(String(b.tu))}–${ddmm(String(b.ngay))}`;
  return { v: 2, tieu_de: tuan ? (co(kt.nay, kt.pt) ? `Tuần ${ky} khu vực bán ${tien(kt.nay)} mỗi ngày, ${honT(kt.pt)}` : `Báo cáo tuần ${ky} của khu vực`) : co(t.n7, t.pt) ? `Tổng khu vực 7 ngày qua bán ${tien(t.n7)} mỗi ngày, ${hon(t.pt)}` : `Báo cáo khu vực ngày ${ddmm(String(b.ngay))}`, mot_cau: cau(co(c.so_giam, c.so_tang) && `${c.so_tang} cửa hàng bán cao hơn tháng 11, ${c.so_giam} cửa hàng thấp hơn.`, 160) || "Số liệu chi tiết của từng phần nằm trong các bảng bên dưới.", y_chinh: y, nhan, ket, de_xuat: dx, nhin_lai: nhinLai2(b.viec_cu || []), ghi_chu: [...(lyDo ? ["Phần nhận xét của bản này do máy ghép từ số liệu, chưa có AI viết."] : []), ...ghiChu2(bk)] };
}
