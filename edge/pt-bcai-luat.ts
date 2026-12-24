// NS FLOW — Edge Function pt-bcai · BẢN THEO LUẬT: bài báo cáo máy tự viết từ số liệu, không cần AI (SQL 406)
// Là SÀN CHẤT LƯỢNG: AI không chạy được thì dùng cả bài; AI viết hỏng phần nào thì thay bằng phần cùng chủ đề ở đây.
// Mỗi câu nhiều nhất hai con số, đủ chủ ngữ vị ngữ; câu nào cũng có điều kiện theo dấu của số liệu, không có số thì bỏ câu.
// Thuần hàm, không gọi mạng: chạy thử được bằng node.
import { ddmm, gon, n0, thayTuCam } from "./pt-bcai-so.ts";
import { coTikTok, dangBanSale, ds, lapViec, ng, nhomBan, pt, s, type SuThat, tieuLuat, tr, type Viec } from "./pt-bcai-su-that.ts";
type J = Record<string, any>;   // eslint-disable-line @typescript-eslint/no-explicit-any
export const CHU_DE = ["tong", "doi_sale", "tiktok", "gio_cong", "hang_hoa", "cua_hang"];

const hoa = (x: string) => x.replace(/^./, (y) => y.toUpperCase());
const tl = (a: unknown, b: unknown) => (n0(b) ? n0(a) / n0(b) - 1 : 0);
const cau = (...x: (string | false | null | undefined | 0)[]) => x.filter(Boolean).join(" ");
const dem = (x: number) => ["", "Một", "Hai", "Ba", "Bốn", "Năm", "Sáu", "Bảy", "Tám", "Chín"][x] || String(x);   // số đầu câu viết bằng chữ
const phanTram = (x: number) => s(Math.abs(x) * 100) + "%";

export function baiLuat(b: J, st: SuThat[], lyDo?: string): J {
  const g: J = b.goi || {}, d: J = g.dh || {}, hg: J = g.hg || {}, n: J = g.ns || {}, tb: J = d.tb || {}, ct: J = d.moc?.cung_thu || {}, ch: J[] = d.ch || [], tuan = b.kieu === "tuan", moi = tuan ? " mỗi ngày" : "", vs: J = d.vi_sao || {};
  const ten = (c: J) => gon(c.ten), tim = (m: string) => ch.find((c) => c.ma === m), hom = tuan ? "Tuần này" : `Ngày ${ddmm(d.den || b.ngay)}`, phan: J[] = [], tom: J[] = [];
  const them = (cd: string, tieu_de: string, khoi: (J | false | null | undefined)[]) => { const k = khoi.filter((x) => x && (x.k !== "van" || x.chu)) as J[]; if (k.some((x) => ["van", "y", "bang", "bang_rieng"].includes(x.k))) phan.push({ cd, tieu_de, khoi: k }); }, van = (...x: (string | false | null | undefined | 0)[]): J => ({ k: "van", chu: cau(...x) });
  const y = (chu: string, loai = "can_cu") => { if (chu) tom.push({ chu, loai }); };
  if (!n0(tb.dt_diem)) throw new Error("Gói số liệu không có doanh thu, không lập được báo cáo");
  const dT = tl(tb.dt_diem, ct.dt_diem), ngang = Math.abs(dT) < 0.02, nguoc = n0(vs.lech_ch) * n0(vs.lech_doi) < 0, huongT = ngang ? "gần như không đổi" : `${dT > 0 ? "tăng" : "giảm"} ${phanTram(dT)}`, dG = tl(tb.gio, ct.gio);

  // 1. TỔNG KHU VỰC: hai phần cộng lại, rồi tách theo cách bán
  let daRoi = false; const nb = nhomBan(g), sale: J = (d.tin_hieu || []).find((x: J) => x.k === "sale_lan_chinh")?.so || {}, nhomTot = nb.filter((x) => tl(x.diem, x.diem_moc) > 0.05), nhomXau = nb.filter((x) => tl(x.diem, x.diem_moc) < -0.05), le = nb.find((x) => x.ten.startsWith("không bán sale"));
  const gioDt = (x: (typeof nb)[0]) => [x.diem / (x.gio || 1) / 1e3, x.diem_moc / (x.gio_moc || 1) / 1e3];
  const cauNhom = (x: (typeof nb)[0]) => `${x.ch.length} cửa hàng ${x.ten}`;
  them("tong", nguoc && ngang ? `Phần ${n0(vs.lech_ch) > 0 ? "cửa hàng" : "đội sale"} bán thêm chỉ vừa bù phần ${n0(vs.lech_ch) > 0 ? "đội sale" : "cửa hàng"} bán ít đi` : `Tổng cửa hàng và đội sale ${dT >= 0 ? "tăng" : "giảm"} ${tr(Math.abs(n0(tb.dt_diem) - n0(ct.dt_diem)))}`, [
    van(`Cửa hàng bán ${tr(tb.dt)}${moi}, ${pt(tb.dt, ct.dt)} so với trung bình 4 tuần cùng thứ.`, n0(ct.dt_doi) > 0 && `Cùng lúc, đội sale bán ${tr(tb.dt_doi)}, ${pt(tb.dt_doi, ct.dt_doi)}.`, `Cộng cả hai phần, khu vực bán ${tr(tb.dt_diem)}, **${huongT}**.`),
    { k: "bd", loai: "vi_sao_cau", tieu: `Doanh thu ${tuan ? "tuần này" : "ngày " + ddmm(d.den || b.ngay)} tăng giảm do đâu`, ts: { theo: "hang" } },
    n0(sale.sale) > 0 && van(`Ở các cửa hàng đang bán sale, doanh thu hàng sale từ ${tr(sale.sale_moc)} lên ${tr(sale.sale)}.`, n0(sale.chinh) < n0(sale.chinh_moc) && `Hàng chính ở chính những nơi này lại giảm từ ${tr(sale.chinh_moc)} còn ${tr(sale.chinh)}.`, n0(sale.khac_chinh_pt) < -5 && `Các cửa hàng còn lại cũng bán hàng chính ít hơn ${s(Math.abs(n0(sale.khac_chinh_pt)))}%, nên không thể nói hàng chính giảm chỉ vì hàng sale.`),
    nb.length > 2 && van(ngang && nhomTot.length > 0 && nhomXau.length > 0 && "Con số chung đứng yên, nhưng bên trong khu vực đang có nhóm tăng mạnh và nhóm giảm mạnh.", `Bảng dưới chia ${ch.length} cửa hàng theo cách bán, cộng cả đội sale.`),
    nb.length > 2 && { k: "bang_rieng", tieu: `${nb.length} nhóm cửa hàng, ${tuan ? "trung bình mỗi ngày trong tuần" : "ngày " + ddmm(d.den || b.ngay)} so với trung bình 4 tuần cùng thứ`, cot: ["Nhóm cửa hàng", "Tổng cửa hàng và đội sale, triệu", "Tăng giảm", "Giờ công", "Mỗi giờ công bán được, nghìn"], dong: nb.map((x) => [hoa(cauNhom(x)), `${s(x.diem / 1e6, 1)} (trước ${s(x.diem_moc / 1e6, 1)})`, pt(x.diem, x.diem_moc), `${s(x.gio)} (trước ${s(x.gio_moc)})`, `${s(gioDt(x)[0])} (trước ${s(gioDt(x)[1])})`]), nguon: "trang Cửa hàng, mỗi cửa hàng chỉ nằm trong một nhóm. Chưa gồm TikTok cửa hàng" },
    le && le.ch.length > 4 && tl(le.dt, le.dt_moc) < -0.1 && van(`Nhóm cần để ý là ${cauNhom(le)}: ${tuan ? "tuần này" : "ngày này"} bán ít đi ${phanTram(tl(le.dt, le.dt_moc))}${tl(le.gio, le.gio_moc) > 0.05 ? `, trong khi giờ công tăng ${phanTram(tl(le.gio, le.gio_moc))}` : ""}.`, !tuan && Math.abs(tl(le.tb7, le.t11)) < 0.12 && `Trung bình 7 ngày trước, nhóm này vẫn bán ${tr(le.tb7)} mỗi ngày, gần bằng mức tháng 11. Vì vậy phần doanh thu giảm mới là chuyện của một ngày, chưa phải xu hướng.`),
  ]);
  if (n0(ct.dt_doi) > 0) y(nguoc ? `Cửa hàng bán ${n0(vs.lech_ch) > 0 ? "thêm" : "ít đi"} ${tr(Math.abs(n0(vs.lech_ch)))}, đội sale bán ${n0(vs.lech_doi) > 0 ? "thêm" : "ít đi"} ${tr(Math.abs(n0(vs.lech_doi)))} so với trung bình 4 tuần cùng thứ. Cộng hai phần, doanh thu **${huongT}**.` : `Cửa hàng và đội sale cùng ${n0(vs.lech_ch) >= 0 ? "bán thêm" : "bán ít đi"}. Cộng hai phần, doanh thu **${huongT}** so với trung bình 4 tuần cùng thứ.`);
  if (nhomTot.length && nhomXau.length) { const a = [...nhomTot].sort((p, q) => q.diem - q.diem_moc - p.diem + p.diem_moc)[0], c = [...nhomXau].sort((p, q) => p.diem - p.diem_moc - q.diem + q.diem_moc)[0]; y(`Các nhóm cửa hàng đi ngược chiều nhau: ${cauNhom(a)} có tổng doanh thu tăng ${phanTram(tl(a.diem, a.diem_moc))}, còn ${cauNhom(c)} giảm ${phanTram(tl(c.diem, c.diem_moc))}.`); daRoi = c.ten.startsWith("đội sale đã"); }

  // 2. ĐỘI SALE
  const co = nb.find((x) => x.ten.startsWith("đang có")), roi = nb.find((x) => x.ten.startsWith("đội sale đã")), dd: J = (d.tin_hieu || []).find((x: J) => x.k === "doi_doi")?.so || {}, nd: J = n.doi || {}, mot = n0(dd.diem) ? n0(dd.dt_doi) / n0(dd.diem) : 0, mot0 = n0(dd.diem_moc) ? n0(dd.moc) / n0(dd.diem_moc) : 0;
  const tuBan = (roi?.ch || []).filter((c) => dangBanSale(c, d.den)).length;
  const vang = tuan ? [] : (co?.ch || []).filter((c) => !n0(c.dt) && !n0(c.don) && n0(c.gio_quay) > 5), hoSo = (co?.ch || []).filter((c) => n0(c.dt_moc) >= 3e6 && n0(c.dt) < n0(c.dt_moc) * 0.6).sort((p, q) => n0(p.dt) - n0(p.dt_moc) - n0(q.dt) + n0(q.dt_moc))[0], tuDoi = hoSo && (nd.ds || []).find((x: J) => x.ma === hoSo.ma);
  if (co || roi) them("doi_sale", roi && roi.ch.length > 1 && roi.diem < roi.diem_moc * 0.95 ? `Đội sale rời ${roi.ch.length} nơi, cửa hàng ở đó tự bán tăng nhưng chưa bù đủ` : `Đội sale ${pt(tb.dt_doi, ct.dt_doi)} so với trung bình cùng thứ`, [
    van(mot > 0 && mot0 > 0 && Math.abs(mot / mot0 - 1) < 0.08 && Math.abs(n0(dd.diem) - n0(dd.diem_moc)) >= 1 ? `Đội sale đang đứng ở ${s(n0(dd.diem), 0)} cửa hàng, trước đây trung bình ${s(n0(dd.diem_moc), 1)} cửa hàng. Mỗi đội vẫn bán được gần như trước, khoảng ${tr(mot)}, nên phần ${n0(dd.dt_doi) < n0(dd.moc) ? "giảm là do ít nơi có đội hơn" : "tăng là do nhiều nơi có đội hơn"}.` : mot > 0 && mot0 > 0 && `Mỗi đội sale bán trung bình ${tr(mot)}, trước đây ${tr(mot0)}.`,
      roi && roi.ch.length > 1 && `Tại ${roi.ch.length} nơi đội đã rời đi${tuBan > 1 ? `, trong đó ${tuBan} nơi đã tự bán sale` : ""}, doanh thu cửa hàng ${roi.dt > roi.dt_moc ? "tăng" : "giảm"} từ ${tr(roi.dt_moc)} ${roi.dt > roi.dt_moc ? "lên" : "còn"} ${tr(roi.dt)}.`, roi && roi.ch.length > 1 && (roi.diem < roi.diem_moc * 0.95 ? `Dù vậy, trước đây cộng cả đội sale thì các nơi này bán ${tr(roi.diem_moc)}, nên tổng doanh thu tại chỗ vẫn **giảm ${phanTram(tl(roi.diem, roi.diem_moc))}**.` : `Tổng doanh thu tại các nơi này không giảm so với khi còn đội sale.`)),
    van(roi && roi.ch.length > 1 && gioDt(roi)[0] > gioDt(roi)[1] * 1.05 && `Đổi lại, giờ công tại các nơi đội đã rời đi giảm ${phanTram(tl(roi.gio, roi.gio_moc))}, nên mỗi giờ công bán được ${s(gioDt(roi)[0])} nghìn đồng, trước đây ${s(gioDt(roi)[1])} nghìn.`,
      co && co.ch.length > 1 && gioDt(co)[0] < gioDt(co)[1] * 0.95 && `Ở ${co.ch.length} nơi đang có đội đứng${roi && gioDt(roi)[0] > gioDt(roi)[1] * 1.05 ? " thì ngược lại" : ""}: tổng doanh thu ${pt(co.diem, co.diem_moc)} nhưng giờ công ${pt(co.gio, co.gio_moc)}. Mỗi giờ công ở đây chỉ còn bán được ${s(gioDt(co)[0])} nghìn đồng, trước đây ${s(gioDt(co)[1])} nghìn.`),
    { k: "bd", loai: "lech_ch", tieu: "Đội sale tại từng cửa hàng, tăng giảm so với trung bình cùng thứ", ts: { chi_so: "dt_doi", n: 7 } },
    n0(nd.so) >= 5 && n0(nd.quay_pt) < -10 && van(`Khi có đội sale đứng, cửa hàng thường bán ít đi. Trong ${nd.so} cửa hàng so được với chính mình trước khi đội đến, ${nd.giam} cửa hàng đều như vậy, tính chung **thấp hơn ${s(Math.abs(n0(nd.quay_pt)))}%** so với mức lẽ ra bán được.`, "Mức giảm này là chắc, còn lý do thì chưa biết."),
    n0(nd.so) >= 5 && n0(nd.quay_pt) < -10 && { k: "gia_thuyet", chu: "Cửa hàng bán ít đi vì khách chuyển sang mua của đội sale, hoặc vì đơn của khách vào cửa hàng được ghi cho đội.", ung_ho: [vang.length > 1 ? `${hom}, ${vang.length} trong ${co!.ch.length} cửa hàng có đội sale không có đơn nào của cửa hàng, dù vẫn có nhân viên cửa hàng làm việc.` : `${nd.giam} trong ${nd.so} cửa hàng cùng bán ít đi sau khi đội sale đến.`], phan_bac: ["Số liệu chỉ cho biết đơn ghi cho ai, chưa cho biết khách đến vì ai, nên chưa tách được hai lý do."], kiem: `Trong 7 ngày, ghi riêng đơn của khách tự vào cửa hàng mà đội sale bán${vang.length ? `, làm trước ở ${ds(vang.sort((p, q) => n0(q.dt_doi) - n0(p.dt_doi)).slice(0, 2).map(ten))}` : ""}.` },
    hoSo && { k: "ho_so", ma: hoSo.ma, chu: cau(`${ten(hoSo)} là nơi cần xem trước.`, `Cửa hàng chỉ bán ${tr(hoSo.dt)}${moi}, trong khi trung bình cùng thứ là ${tr(hoSo.dt_moc)}.`, tuDoi?.toi && `Đội sale đứng ở đây từ ngày ${ddmm(tuDoi.toi)}. Giờ công ${tuan ? "mỗi ngày trong tuần" : "trong ngày"} là ${s(n0(hoSo.gio))} giờ, kể cả người của đội, trong khi trung bình cùng thứ chỉ ${s(n0(hoSo.gio_moc))} giờ.`, n0(hoSo.dt_diem) > n0(hoSo.dt_diem_moc) && "Tổng cửa hàng và đội sale vẫn cao hơn trước, nên điều cần tính là đặt đội ở đâu, chưa phải bỏ đội.", coTikTok(g, hoSo.ma) && `Các số này chưa gồm TikTok của cửa hàng, trung bình ${tr(coTikTok(g, hoSo.ma))} mỗi ngày.`) },
  ]);
  if (roi && roi.ch.length > 1 && roi.diem < roi.diem_moc * 0.95) { const r = gioDt(roi); y(daRoi && r[0] > r[1] * 1.05 ? `Tại những nơi đội sale đã rời đi, giờ công giảm nhiều hơn doanh thu, nên mỗi giờ công bán được ${s(r[0])} nghìn đồng, trước đây ${s(r[1])} nghìn.` : !daRoi ? `Tại ${roi.ch.length} nơi đội sale đã rời đi, cửa hàng tự bán tăng nhưng tổng doanh thu tại chỗ vẫn giảm ${phanTram(tl(roi.diem, roi.diem_moc))}.` : ""); }

  // 3. TIKTOK CỬA HÀNG
  const ol: J = g.onl || {}, t0 = n0(ol.moc?.cung_thu?.dt_onl), t7 = n0(ol.moc?.tb7?.dt_onl), tk = n0(ol.tb?.dt_onl), lon = (ol.ch || []).map((x: J) => ({ ...x, l: n0(x.dt_onl) - n0(x.dt_onl_moc) })).sort((p: J, q: J) => p.l - q.l), dTk = tl(tk, t0), giamTk = lon.filter((x: J) => x.l < -1e6).slice(0, 3), tangTk = lon.filter((x: J) => x.l > 1e6).slice(-2).reverse();
  if (tk > 0 && t0 > 0) {
    them("tiktok", Math.abs(dTk) < 0.08 ? "TikTok cửa hàng gần mức trung bình cùng thứ, nhưng dồn vào vài cửa hàng" : `TikTok cửa hàng ${dTk > 0 ? "tăng" : "giảm"} ${tr(Math.abs(tk - t0))}${dTk < 0 && giamTk.length ? `, nhiều nhất ở ${ds(giamTk.slice(0, 2).map((x: J) => gon(x.ten)))}` : ""}`, [
      van("TikTok cửa hàng là khoản riêng, không nằm trong hai phần ở trên.", `${hom}, ${ol.tb.so_ch_onl} cửa hàng bán được **${tr(tk)}**, ${pt(tk, t0)} so với trung bình 4 tuần cùng thứ.`, t7 > 0 && !tuan && Math.abs(tl(tk, t7)) > 0.1 && `So với trung bình 7 ngày trước thì ${pt(tk, t7)}.`, lon.length > 3 && (() => { const x = [...lon].sort((p: J, q: J) => n0(q.dt_onl) - n0(p.dt_onl)); return `Hai cửa hàng ${gon(x[0].ten)} và ${gon(x[1].ten)} chiếm ${s((n0(x[0].dt_onl) + n0(x[1].dt_onl)) / tk * 100)}% số này.`; })()),
      { k: "bd", loai: "lech_ch", tieu: "TikTok từng cửa hàng so với trung bình cùng thứ", ts: { chi_so: "dt_onl", n: 6 } },
      van(giamTk[0] && `${gon(giamTk[0].ten)} giảm nhiều nhất, từ ${tr(giamTk[0].dt_onl_moc)} còn ${tr(giamTk[0].dt_onl)}.`, tangTk[0] && `${gon(tangTk[0].ten)} tăng nhiều nhất, từ ${tr(tangTk[0].dt_onl_moc)} lên ${tr(tangTk[0].dt_onl)}.`, (giamTk[0] || tangTk[0]) && "Chưa có số liệu để biết vì sao tăng giảm."),
    ]);
    y(`TikTok cửa hàng được tính riêng, bán ${tr(tk)}${moi}, ${pt(tk, t0)} so với trung bình cùng thứ.`);
  }

  // 4. GIỜ CÔNG
  const cd: J = n.cung_dt || {}, gi: J[] = (d.gio || []).filter((x: J) => n0(x.ng_gio) > 0), T = gi.reduce((a, x) => a + n0(x.dt), 0), G = gi.reduce((a, x) => a + n0(x.ng_gio), 0), khung = (p: number, q: number) => { const z = gi.filter((x) => x.h >= p && x.h < q); return [z.reduce((a, x) => a + n0(x.ng_gio), 0) / (G || 1), z.reduce((a, x) => a + n0(x.dt), 0) / (T || 1)]; }, k1 = khung(12, 16), k2 = khung(18, 22), doiCa = (n.viec || []).find((x: J) => x.k === "doi_ca"), thua = n0(cd.lech) > 30;
  them("gio_cong", dG > 0.03 && dT < dG - 0.03 ? `Giờ công tăng ${phanTram(dG)} nhưng doanh thu ${ngang ? "không tăng theo" : dT > 0 ? "tăng chậm hơn" : "lại giảm"}` : `Mỗi giờ công bán được ${ng(tb.dt_gio)} đồng, ${pt(tb.dt_gio, ct.dt_gio)} so với trung bình cùng thứ`, [
    thua && van(`Khu vực dùng ${s(n0(tb.gio))} giờ công${moi}, ${pt(tb.gio, ct.gio)} so với trung bình cùng thứ.`, `So từng cửa hàng với chính nó ở những ngày bán được tương đương, ${cd.so_ch} cửa hàng trước đây dùng ${s(n0(cd.gio_xua))} giờ công, nay **nhiều hơn ${s(n0(cd.lech))} giờ**.`, cd.don_pt != null && `Nếu so ở những ngày có cùng số đơn thì giờ công tăng ít hơn, ${s(n0(cd.don_pt), 1)}%.`),
    { k: "so", ds: [{ d: "tb.dt_gio_quay", ten: "Nhân viên cửa hàng, mỗi giờ công" }, { d: "tb.dt_gio_doi", ten: "Đội sale, mỗi giờ công" }, { d: "tb.gio_quay" }, { d: "tb.gio_doi" }] },
    { k: "bd", loai: "dt_gio_ngay", tieu: "Doanh thu mỗi giờ công theo ngày" },
    T > 0 && k1[0] > k1[1] + 0.05 && k2[1] > k2[0] + 0.05 && van(`Khung 12–16 giờ dùng ${s(k1[0] * 100)}% giờ công nhưng chỉ bán được ${s(k1[1] * 100)}% doanh thu.`, `Khung 18–22 giờ thì ngược lại: ${s(k2[0] * 100)}% giờ công, ${s(k2[1] * 100)}% doanh thu.`, doiCa && `Có thể sửa bằng cách dời khoảng ${s(n0(n.nhip?.doi_gio))} giờ công ở ${doiCa.so} cửa hàng sang buổi tối, **không cần thêm người**.`),
    T > 0 && { k: "bd", loai: "nguoi_theo_gio", tieu: "Số người có mặt và khách mua theo giờ" },
  ]);
  if (thua) y(`Bán được mức tương đương nhưng ${cd.so_ch} cửa hàng so được đang dùng thêm **${s(n0(cd.lech))} giờ công** một ngày, tăng ${s(n0(cd.lech_pt), 1)}%.`);

  // 5. HÀNG HÓA VÀ ĐƠN HÀNG
  const dv: unknown[][] = (g.tra_cuu || []).find((x: J) => x.ten === "co_cau_don" && !x.kq?.loi)?.kq?.theo_gia_tri_don || [], dv0 = dv[0], dvc = dv[dv.length - 1], giuLon = dv.length > 2 && n0(dvc[1]) >= n0(dvc[5]) * 0.9, nhd: J[] = (hg.nhan_dinh || []).filter((x: J) => ["het_hang", "nam_lai", "sale_han", "mau", "hang_chinh"].includes(x.k)), hh: J = hg.het_hang || {}, dai = (x: unknown[]) => String(x[0]).replace(/^\d+\.\s*/, "");
  them("hang_hoa", dv.length > 2 && n0(dv0[1]) > n0(dv0[5]) * 1.5 ? `Đơn nhỏ tăng rất nhanh, ${giuLon ? "đơn lớn chưa thấy mất đi" : "đơn lớn cũng ít đi"}` : n0(tb.don) > n0(ct.don) * 1.05 && n0(tb.gtd) < n0(ct.gtd) * 0.95 ? "Cửa hàng có nhiều đơn hơn, nhưng mỗi đơn ít tiền hơn" : `Số đơn của cửa hàng ${pt(tb.don, ct.don)}, giá trị mỗi đơn ${pt(tb.gtd, ct.gtd)}`, [
    n0(ct.don) > 0 && van(`Cửa hàng có ${s(n0(tb.don))} đơn${moi}, trước đây ${s(n0(ct.don))} đơn.`, n0(tb.gtd) < n0(ct.gtd) * 0.9 && `Nhưng mỗi đơn chỉ còn ${ng(tb.gtd)} đồng, trước đây ${ng(ct.gtd)}.`, dv.length > 2 && `Phần tăng nhiều nhất là đơn ${dai(dv0)}: ${s(n0(dv0[1]))} đơn, trước đây ${s(n0(dv0[5]))} đơn.`, dv.length > 2 && `Đơn ${dai(dvc)} là ${s(n0(dvc[1]))}, trước đây ${s(n0(dvc[5]))}.`, dv.length > 2 && giuLon && "Tức là hàng sale đem thêm khách mua đơn nhỏ, chưa thấy khách mua đơn lớn bỏ đi."),
    { k: "bd", loai: "co_cau", tieu: "Doanh thu cửa hàng theo nhóm hàng" },
    nhd.length > 0 && { k: "y", ds: nhd.sort((p, q) => ["het_hang", "nam_lai", "sale_han", "hang_chinh", "mau"].indexOf(p.k) - ["het_hang", "nam_lai", "sale_han", "hang_chinh", "mau"].indexOf(q.k)).slice(0, 3).map((x) => ({ chu: `${x.tieu}${x.k === "het_hang" && hh.ghi_chu && !/tạm tính/.test(x.tieu) ? " (tạm tính)" : ""}. ${String(x.chu).split(/(?<=\.)\s/).slice(0, x.k === "sale_han" ? 4 : 2).join(" ")}`, loai: x.loai === "tuong_quan" ? "gia_thuyet" : "can_cu" })) },
  ]);

  // 6. CỬA HÀNG CẦN XEM TRƯỚC
  const bdg = ch.filter((c) => c.xep === "bao_dong").sort((p, q) => n0(p.dt_diem) - n0(p.dt_diem_moc) - n0(q.dt_diem) + n0(q.dt_diem_moc)), moiBd = (d.nhom?.doi || []).filter((x: J) => x.den === "bao_dong"), coTk = bdg.filter((c) => coTikTok(g, c.ma)), khongSale: J | undefined = (d.tin_hieu || []).find((x: J) => x.k === "tang_khong_sale");
  if (bdg.length > 1) them("cua_hang", `${bdg.length} cửa hàng cần xem trước`, [
    van(`Hệ thống đang xếp ${bdg.length} cửa hàng ở mức báo động, dựa trên doanh thu, đà tăng giảm và giờ công.`, moiBd.length > 0 && `${moiBd.length === 1 ? "Nơi vừa chuyển sang mức này là" : `${dem(moiBd.length)} nơi vừa chuyển sang mức này là`} ${ds(moiBd.map((x: J) => gon(x.ten)), 4)}.`, "Xếp loại này chỉ để chọn nơi cần đến xem trước, không phải bảng xếp hạng."),
    { k: "bang", loai: "ch", tieu: "Các cửa hàng ở mức báo động, giảm nhiều đứng trước", ds: bdg.slice(0, 8).map((c) => c.ma), cot: ["dt", "dt_moc", "dt_doi", "dt_onl", "dt_gio"] },
    van(coTk.length > 0 && `${ds(coTk.slice(0, 3).map(ten))} còn bán TikTok, nên phải nhìn cả khoản đó trước khi kết luận cửa hàng yếu.`, khongSale && (khongSale.ma_ch || []).length > 0 && `Chiều ngược lại, ${ds(khongSale.ma_ch.map((m: string) => tim(m)).filter(Boolean).map(ten), 3)} tăng mạnh mà không bán sale, nên đến tìm hiểu cách làm.`),
  ]);

  const cat = (x: string, toi: number) => { const w = x.split(/\s+/); return w.length <= toi ? x : w.slice(0, toi).join(" "); };
  const ra: J = { v: 1, kieu_bc: tuan ? "tuan" : "chuyen_de", tieu_de: cat(tieuLuat(g), 18),
    mot_cau: cau(n0(ct.dt_doi) > 0 ? `Cộng cả hai phần, khu vực bán ${tr(tb.dt_diem)}${moi}, ${huongT} so với trung bình 4 tuần cùng thứ` : `Khu vực bán ${tr(tb.dt_diem)}${moi}, ${huongT} so với trung bình 4 tuần cùng thứ`) + (Math.abs(dG) > 0.03 ? `, trong khi giờ công ${dG > 0 ? "tăng" : "giảm"} ${phanTram(dG)}.` : "."),
    so_dau: ["tb.dt", "tb.dt_doi", "tb.dt_diem", tk > 0 ? "tb.dt_onl" : "tb.don", "tb.dt_gio"].map((x) => ({ d: x })), hinh_chinh: { loai: n0(ct.dt_doi) > 0 ? "quay_doi" : "dt_ngay", tieu: n0(ct.dt_doi) > 0 ? "Doanh thu cửa hàng và đội sale, 35 ngày gần nhất" : "Doanh thu cửa hàng, 35 ngày gần nhất" },
    tom_tat: tom.slice(0, 5), phan, viec: viecLuat(b, lapViec(g, st)),
    nhin_lai: (b.viec_cu || []).filter((x: J) => ["dat", "chua"].includes(x.ket_qua)).slice(0, 3).map((x: J) => ({ viec: x.viec, ket_qua: x.ket_qua, chu: x.ket_qua === "dat" ? "Đã đạt mục tiêu khi đo lại tới hạn." : "Chưa đạt mục tiêu khi đo lại tới hạn." })),
    gioi_han: gioiHan(g, tuan, lyDo) };
  thayTuCam(ra); return ra;
}
// 3–4 việc, mỗi việc một người làm khác nhau; lý do viết thành câu
function viecLuat(b: J, v: Viec[]): J[] {
  const sau = (k: number) => new Date(Date.parse(b.ngay) + k * 864e5).toISOString().slice(0, 10), dung = new Set<string>(), r: J[] = [], uu = [/^Xem lại chỗ đứng/, /^Dời khoảng/, /^Tìm nguyên nhân TikTok/, /^Chuyển hàng chính/, /^Bổ sung mã/, /^Đến làm việc/, /^Xếp ngày nghỉ/, /^Luân chuyển/];
  const lyDo = (x: Viec) => /^Dời khoảng/.test(x.viec) ? "Buổi trưa đông người làm mà ít khách, buổi tối thì ngược lại. Tổng giờ công giữ nguyên, chỉ đổi giờ vào ca." : /^Xem lại chỗ/.test(x.viec) ? "Đây là nơi cửa hàng giảm nhiều nhất từ khi đội sale đến. Sau 3 ngày, so tổng cửa hàng và đội sale ở cả hai nơi rồi mới quyết định." : /^Tìm nguyên nhân/.test(x.viec) ? "Xem lại số buổi phát, giờ phát và quảng cáo của các tài khoản này." : /^Chuyển hàng chính/.test(x.viec) ? "Hàng này gần như không bán được ở nơi chỉ còn bán sale, trong khi có cửa hàng khác đang hết đúng mã." : /^Bổ sung mã/.test(x.viec) ? "Theo ước tính, đây là nơi hết hàng làm mất nhiều doanh thu nhất." : /^Xếp ngày nghỉ/.test(x.viec) ? String((b.goi?.ns?.viec || []).find((z: J) => z.k === "nghi")?.chu || "").replace(/;\s*ca/, ", ca") : /^Đến làm việc/.test(x.viec) ? "Nghe cửa hàng nói lý do trước, rồi mới chọn cách sửa." : "";
  for (const q of uu) { const x = v.find((z) => q.test(z.viec) && !dung.has(z.ai)); if (!x || r.length >= 4) continue; dung.add(x.ai); r.push({ viec: x.viec, ai: x.ai, han: sau(/^(Xem lại|Tìm)/.test(x.viec) ? 3 : 5), ma_ch: x.ma_ch, chi_so: x.chi_so, huong: x.huong, muc_tieu: x.muc_tieu, vi_sao: cau(lyDo(x), x.chi_so && x.muc_tieu != null && `Mục tiêu: ${x.quy_tac}.`) }); }
  return r;
}
export function gioiHan(g: J, tuan: boolean, lyDo?: string): string[] {
  const d = g.dh || {}, r: string[] = [], sl: string[] = d.so_lieu || [], hh = g.hg?.het_hang || {}; void tuan;
  if (lyDo !== undefined) r.push("Bản này do hệ thống tự lập theo quy tắc, chưa có phần phân tích của AI" + (/hạn hoàn/.test(lyDo) ? " vì đã đến giờ gửi." : /token/.test(lyDo) ? " vì đã dùng hết lượng AI của ngày." : "."));
  const lay = (re: RegExp) => sl.find((x) => re.test(x)); const a = lay(/sơ bộ/), c = lay(/chưa giải trình/); if (a || c) r.push(cau(a, c)); const e = lay(/còn gồm các tuần trước/); if (e) r.push(e); if (hh.ghi_chu) r.push(`Về hết hàng: ${String(hh.ghi_chu).replace(/^./, (x) => x.toLowerCase())}`); return r.slice(0, 4);
}
