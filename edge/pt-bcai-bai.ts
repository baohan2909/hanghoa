// NS FLOW — Edge Function pt-bcai-viet · BÀI VIẾT MỘT LƯỢT (SQL 406)
// AI nộp trọn bài (đoạn văn liền mạch, mỗi đoạn ghi mã sự thật) → máy tách câu để kiểm từng câu → mô hình kia phản biện → người viết sửa một lượt
// → phần nào vẫn không đạt máy kiểm thì thay bằng phần cùng chủ đề của BẢN THEO LUẬT, nên bài cuối không bao giờ dưới sàn.
// Thuần hàm, không gọi mạng: chạy thử được bằng node.
import { cc, doc, docSo, mang, tachCau, tenCo } from "./pt-bcai-so.ts";
import { apXet, type Cau, catHet, chinhViec, chotMay, demChu, donRong, dungBaoCao, duyet, KIEU, type LoiId, type Nen, RAO, saiThu, soat } from "./pt-bcai-thao.ts";
import { COT, coHinh, HINH, SO_DAU, timMa } from "./pt-bcai-su-that.ts";
import { CHU_DE } from "./pt-bcai-luat.ts";
type J = Record<string, any>;   // eslint-disable-line @typescript-eslint/no-explicit-any

// ---------- mẫu nộp ----------
const T = { type: "string" }, DS = (p: J, d?: string) => ({ type: "array", items: p, ...(d ? { description: d } : {}) }), O = (p: J, r: string[]) => ({ type: "object", properties: p, required: r });
export const NOP_BAI = cc("nop_bai", "Nộp trọn bài báo cáo.", {
  kieu_bc: { type: "string", enum: KIEU }, tieu_de: { type: "string", description: "một câu nêu phát hiện chính, tối đa 18 chữ" }, mot_cau: { type: "string", description: "kết luận quan trọng nhất mà tiêu đề chưa nói, một câu đầy đủ, tối đa 150 ký tự" },
  tom_tat: DS(O({ chu: T, loai: { type: "string", enum: ["can_cu", "gia_thuyet"] } }, ["chu", "loai"]), "3–4 ý, mỗi ý 1–2 câu đầy đủ, tối đa 170 ký tự"), so_dau: DS({ type: "string", enum: SO_DAU }, "các số đặt đầu trang, ngoài ba số luôn có (cửa hàng, đội sale, tổng hai phần): chọn 2–3 số phục vụ luận điểm"), hinh_chinh: O({ hinh: T, tieu: T }, ["hinh", "tieu"]),
  phan: DS(O({ chu_de: { type: "string", enum: CHU_DE }, tieu_de: { type: "string", description: "câu kết luận của phần, có chủ ngữ và vị ngữ" }, khoi: DS(O({
    loai: { type: "string", enum: ["doan", "hinh", "bang", "bang_so", "gia_thuyet", "ho_so", "nhan"] }, chu: { type: "string", description: "doan, ho_so, nhan: lời văn · gia_thuyet: điều đang ngờ" }, ma: DS(T, "các mã S… mà khối này dựa vào"),
    hinh: { type: "string", description: "hinh: mã hình" }, tieu: { type: "string", description: "hinh, bang, bang_so: tiêu đề" }, cua_hang: DS(T, "bang: tên các cửa hàng · ho_so: một tên"), bo_cot: { type: "string", enum: Object.keys(COT), description: "bang: bộ cột" }, cot: DS(T, "bang_so: tên cột, có ghi đơn vị"), dong: DS(DS(T), "bang_so: các dòng"),
    ung_ho: DS(T), phan_bac: DS(T), kiem: { type: "string", description: "gia_thuyet: xem số nào, ở đâu, tới ngày nào thì biết đúng sai" } }, ["loai"])) }, ["chu_de", "tieu_de", "khoi"]), "4–6 phần, mỗi phần một chủ đề khác nhau"),
  viec: DS(O({ v: { type: "string", description: "mã việc gợi ý V…" }, viec: { type: "string", description: "một câu, tối đa 120 ký tự, không kèm số và lý do" }, vi_sao: T, han_ngay: { type: "integer", description: "số ngày kể từ ngày báo cáo, 2–8" } }, ["v", "viec", "vi_sao", "han_ngay"]), "3–4 việc xếp theo mức ưu tiên, chọn trong danh sách việc gợi ý"),
}, ["kieu_bc", "tieu_de", "mot_cau", "tom_tat", "so_dau", "hinh_chinh", "phan", "viec"]);
export const NOP_SUA = cc("nop_sua", "Nộp các chỗ đã sửa.", { sua: DS(O({ id: { type: "string", description: "mã đoạn hoặc mã câu trong ngoặc vuông" }, chu: { type: "string", description: "toàn bộ chữ mới của đoạn hoặc câu đó" }, ma: DS(T, "chỉ khi dựa vào mã sự thật khác trước") }, ["id", "chu"])), xoa: DS(T, "mã các đoạn hoặc câu bỏ hẳn") }, ["sua"]);
export const thucDonBai = (g: J) => "HÌNH: " + Object.entries(HINH).filter(([k]) => coHinh(g, k)).map(([k, v]) => `${k} (${v[0]})`).join("; ") + ".\nBỘ CỘT CHO BẢNG CỬA HÀNG: " + Object.entries(COT).map(([k, v]) => `${k} (${v[0]})`).join("; ") + ".";

// ---------- bài AI nộp → bản thảo có mã từng câu ----------
const maCua = (v: unknown, N: Nen): string[] => [...new Set((Array.isArray(v) ? v.map(String) : String(v || "").split(/[,;\s]+/)).flatMap((y) => y.match(/[SVW]\d+/g) || []))].filter((x) => N.dong.has(x));
const sach = (x: unknown) => String(x ?? "").replace(/\s*,?\s*(?:theo|xem|ở|từ|trong)\s+(?:mã\s+)?S\d{1,2}\b(?:\s*(?:,|và)\s*S\d{1,2}\b)*/gu, "").replace(/\s*[([](?:theo |xem )?(?:[SGVW]\d+(?:\s*[,;–-]\s*)?)+[)\]]/g, "").replace(/\s+/g, " ").trim();
export const tachDoan = (chu: unknown, ma: string[]): Cau[] => tachCau(sach(chu)).map((x) => x.trim()).filter(Boolean).map((x) => ({ chu: x, ma: [...ma], loai: RAO.test(x) && /có thể|có lẽ|nhiều khả năng|dường như|hình như|phải chăng/iu.test(x) ? "gia_thuyet" : "can_cu" }));
const mot = (chu: unknown, ma: string[], loai: Cau["loai"] = "can_cu"): Cau | null => { const c = sach(chu); return c ? { chu: c, ma: [...ma], loai } : null; };
export function docBai(x: J, N: Nen, tuan: boolean, san: J = {}): { t: J; loi: string[]; bu: string[] } {   // san: bản theo luật, bù chỗ AI nộp thiếu để khỏi viết lại cả bài
  const kiemThu = (y: string) => (y && !saiThu(y, String(N.goi.dh?.den || "")) ? y : "Theo dõi đúng chỉ số này trong 7 ngày tới, rồi so lại với trung bình cùng thứ.");   // cách kiểm ghi sai lịch thì thay bằng cách kiểm chung
  const loi: string[] = [], dung = new Set<string>(), hinh = (m: unknown) => { const k = String(m || "").replace(/^hinh:/, "").trim(); return HINH[k] && coHinh(N.goi, k) && !dung.has(k) ? (dung.add(k), { k: "bd", ...structuredClone(HINH[k][1]) }) : null; };
  const hc = doc(x.hinh_chinh) || {}, hk = hinh(hc.hinh), t: J = { kieu_bc: tuan ? "tuan" : KIEU.includes(x.kieu_bc) && x.kieu_bc !== "tuan" ? x.kieu_bc : "chuyen_de" };
  t.phan = mang(x.phan).map((p, i) => {
    const q: J = { cd: CHU_DE.includes(p?.chu_de) ? p.chu_de : "", khoi: [] }, tat = new Set<string>(); q.tieu = mot(p?.tieu_de, []); if (!q.tieu) { loi.push(`phần ${i + 1} thiếu tiêu đề`); q.tieu = { chu: "Số liệu trong ngày", ma: [], loai: "can_cu" }; }
    for (const k of mang(p?.khoi)) {
      const ma = maCua(k?.ma, N), l = String(k?.loai || ""); ma.forEach((m) => tat.add(m));
      if (l === "hinh") { const h = hinh(k.hinh ?? k.chu); if (h) q.khoi.push({ k: "hinh", khoi: h, tieu: mot(k.tieu, ma) || { chu: HINH[String(k.hinh || "").replace(/^hinh:/, "").trim()]?.[0]?.replace(/^./, (z) => z.toUpperCase()) || "Số liệu trong kỳ", ma, loai: "can_cu" } }); }
      else if (l === "bang") { const m = [...new Set(mang(k.cua_hang).map((z) => timMa(N.goi, String(z))).filter(Boolean) as string[])]; if (m.length >= 2 && COT[k.bo_cot]) q.khoi.push({ k: "bang", khoi: { k: "bang", loai: "ch", ds: m.slice(0, 8), cot: COT[k.bo_cot][1] }, tieu: mot(k.tieu, ma) || { chu: "Các cửa hàng được nhắc tới", ma, loai: "can_cu" } }); }
      else if (l === "bang_so") { const cot = mang(k.cot).map(String), dong = mang(k.dong).map((h) => mang(h).map((o) => (o == null ? "" : String(o)))).filter((h) => h.length === cot.length); if (cot.length >= 2 && cot.length <= 6 && dong.length >= 2) q.khoi.push({ k: "bang_tra", tieu: mot(k.tieu, ma) || { chu: "Số liệu chi tiết", ma, loai: "can_cu" }, cot, dong: dong.slice(0, 9), nguon: "số liệu bán hàng, chấm công và tồn kho trên hệ thống" }); }
      else if (l === "gia_thuyet") { const tach = !mang(k.ung_ho).length && String(k.chu || "").match(/^(?:Đang ngờ:?\s*)?(.+?)\s*Ủng hộ:\s*(.+?)\s*(?:Chưa ủng hộ|Đi ngược|Phản bác):\s*(.+)$/su); if (tach) { k.chu = tach[1].replace(/^./, (z: string) => z.toUpperCase()); k.ung_ho = [tach[2].replace(/^./, (z: string) => z.toUpperCase())]; k.phan_bac = [tach[3].replace(/^./, (z: string) => z.toUpperCase())]; }   // AI dồn cả ba mục vào một ô thì tách ra
        const c = mot(k.chu, ma, "gia_thuyet"), a = mang(k.ung_ho).map((z) => mot(z, ma)).filter(Boolean), b = mang(k.phan_bac).map((z) => mot(z, ma)).filter(Boolean); if (c && a.length && b.length) q.khoi.push({ k: "gia_thuyet", chu: c, ung_ho: a.slice(0, 3), phan_bac: b.slice(0, 3), kiem: kiemThu(sach(k.kiem)) }); else if (c) { if (!RAO.test(c.chu)) c.chu = "Có thể " + c.chu[0].toLowerCase() + c.chu.slice(1); q.khoi.push({ k: "van", cau: [c] }); } }
      else if (l === "ho_so") { const m = timMa(N.goi, String(mang(k.cua_hang)[0] ?? k.cua_hang ?? "")), c = tachDoan(k.chu, ma); if (c.length) q.khoi.push(m ? { k: "ho_so", ma: m, cau: c } : { k: "van", cau: c }); }
      else { const c = tachDoan(k?.chu, ma); if (c.length) q.khoi.push({ k: l === "nhan" ? "nhan" : "van", cau: c, ...(l === "nhan" ? { muc: "thuong" } : {}) }); }
    }
    q.tieu.ma = [...tat]; if (!q.khoi.some((k: J) => k.cau)) loi.push(`phần ${i + 1} không có đoạn văn nào`); return q;
  }).filter((p: J) => p.khoi.length);
  const tat = [...new Set(t.phan.flatMap((p: J) => p.tieu.ma))] as string[];
  t.tieu_de = mot(x.tieu_de, tat); t.mot_cau = mot(x.mot_cau, tat); t.tom_tat = mang(x.tom_tat).map((y) => (typeof y === "string" ? mot(y, tat) : mot(y?.chu, tat, y?.loai === "gia_thuyet" ? "gia_thuyet" : "can_cu"))).filter(Boolean).slice(0, 4);
  t.so_dau = [...new Set(["tb.dt", "tb.dt_doi", "tb.dt_diem", ...mang(x.so_dau).map(String).filter((y) => SO_DAU.includes(y)).slice(0, 3), "tb.dt_gio"])].slice(0, 6);   // ba số đầu luôn có: cửa hàng, đội sale, tổng hai phần
  if (hk) t.hinh_chinh = { khoi: hk, tieu: mot(hc.tieu, tat) || { chu: HINH[String(hc.hinh).trim()]?.[0] || "", ma: tat, loai: "can_cu" } };
  t.viec = mang(x.viec).slice(0, 4).map((v) => { const r = chinhViec({ ...v, vi_sao: { chu: v?.vi_sao, ma: [] } }, N); return typeof r === "string" ? null : r; }).filter(Boolean); t.gioi_han = [];
  const bu: string[] = [], ma = [...tat, ...N.st.slice(0, 12).map((s) => s.id)], bo = (k: string) => { if (!t[k] && san[k]) { t[k] = mot(san[k], ma); bu.push(k); } if (!t[k]) loi.push("thiếu " + k); }; bo("tieu_de"); bo("mot_cau");
  if (t.tom_tat.length < 3 && san.tom_tat?.length) { t.tom_tat = [...t.tom_tat, ...san.tom_tat.map((y: J) => mot(y.chu, N.st.map((s) => s.id), y.loai))].slice(0, 4); bu.push("tom_tat"); } if (t.tom_tat.length < 3) loi.push("tom_tat cần 3–4 ý");
  if (t.phan.length < 3) { const tho = typeof x.phan === "string" ? x.phan : JSON.stringify(x.phan ?? null); let vi = ""; try { JSON.parse(tho); } catch (e) { vi = ` (${(e as Error).message.slice(0, 90)})`; } loi.push(`cần 4–6 phần, đang đọc được ${t.phan.length}; phan phải là mảng thật${vi}`); } return { t, loi, bu };
}
// số đúng nhưng quên ghi mã: máy tìm dòng sự thật có đúng số đó (tiền hoặc số lớn, cùng cửa hàng, cùng ít nhất hai từ) rồi ghi thêm mã
export function boMa(t: J, N: Nen, ngay: string): number {
  let n = 0; const tu = (x: string) => new Set(x.toLowerCase().match(/[\p{L}]{3,}/gu) || []);
  for (const l of soat(t, N, ngay).loi) { if (!l.nang || !l.so || l.id.includes(".dong.")) continue; const o = duyet(t).find((x) => x.id === l.id)?.o; if (!o) continue; const q = docSo(o.chu, N.kho.ten).find((x) => x.goc === l.so); if (!q) continue;
    const ch = tenCo(o.chu, N.kho), a = tu(o.chu); for (const f of N.st) { if (o.ma.includes(f.id)) continue; const doan = f.chu.split(/;\s*/).find((d) => { const c = tenCo(d, N.kho); if (ch.length && c.length && !c.some((x) => ch.includes(x))) return false; let g = 0; tu(d + " " + f.chu.slice(0, 160)).forEach((x) => { if (a.has(x)) g++; }); return g >= (q.dv === "dong" || q.v >= 100 ? 2 : 4) && docSo(d, N.kho.ten).some((x) => x.dv === q.dv && Math.abs(Math.abs(x.v) - Math.abs(q.v)) <= q.sai); }); if (doan) { o.ma.push(f.id); n++; break; } } }
  return n;
}
// người viết sửa: theo mã đoạn (P2.1), mã tiêu đề (T, M, A1, P2, V.1) hoặc mã câu (P2.1.3)
export function apSua(t: J, r: J, N: Nen): { sua: number; xoa: number } {
  const kq = { sua: 0, xoa: 0 }, khoi = (id: string): J | null => { const m = id.match(/^P(\d+)\.(\d+)$/); return m ? t.phan[+m[1] - 1]?.khoi[+m[2] - 1] || null : null; }, chuan = (x: unknown) => String(x || "").replace(/[[\]]/g, "").trim();
  const goc = new Map(duyet(t).map((x) => [x.id, x])), bo: (() => void)[] = [];
  for (const y of mang(r?.sua)) { const id = chuan(y?.id), chu = sach(y?.chu), k = khoi(id), ma = maCua(y?.ma, N); if (!chu) continue;
    if (k?.cau) { k.cau = tachDoan(chu, ma.length ? ma : [...new Set(k.cau.flatMap((c: Cau) => c.ma))] as string[]); kq.sua++; continue; }
    const c = goc.get(id); if (!c) continue; c.o.chu = chu; if (ma.length) c.o.ma = ma; if (c.vt !== "gia_thuyet") c.o.loai = /có thể|nhiều khả năng|có lẽ|dường như/iu.test(chu) ? "gia_thuyet" : "can_cu"; delete c.o.tinh; kq.sua++; }
  for (const z of mang(r?.xoa)) { const id = chuan(typeof z === "string" ? z : z?.id), k = khoi(id); if (k) { bo.push(() => { t.phan.forEach((p: J) => { p.khoi = p.khoi.filter((q: J) => q !== k); }); }); kq.xoa++; continue; } const c = goc.get(id); if (c && !["tieu_de", "mot_cau", "tieu_phan", "tieu_hinh", "viec"].includes(c.vt)) { bo.push(c.xoa); kq.xoa++; } }
  bo.forEach((f) => f()); donRong(t); return kq;
}
// câu người phản biện chê mà người viết để nguyên: áp luôn cách sửa của người phản biện
export function apConLai(t: J, xet: J[], chuCu: Map<string, string>, N: Nen): J {
  const nay = duyet(t), r = xet.map((x) => { const cu = chuCu.get(String(x?.id || "").replace(/[[\]]/g, "").trim()), c = cu ? nay.find((y) => y.o.chu === cu) : null; return c ? { ...x, id: c.id } : null; }).filter(Boolean) as J[]; if (!r.length) return { ap: [], bo: [], sot: [] }; const k = apXet(t, r, N); return { ...k, sot: r.filter((x) => ["bo", "ha"].includes(x.ket) && k.bo.some((y) => y.startsWith(x.id + ":"))).map((x) => x.id) };
}

// ---------- ghép sàn chất lượng ----------
// xetSot: mã các câu người phản biện bảo bỏ hoặc hạ mức mà vẫn chưa xử lý được ⇒ coi như lỗi nặng
export function chotBai(t: J, N: Nen, ngay: string, san: J, gioiHan: string[], xetSot: string[] = []): { bc: J; ghi: J } {
  const cat = catHet(t, N); boMa(t, N, ngay); const nang = (l: LoiId[]) => l.filter((x) => x.nang), s0 = [...nang(soat(t, N, ngay).loi), ...xetSot.map((id) => ({ id, loi: "người phản biện bảo bỏ, chưa xử lý được", nang: true }))], ghi: J = { cat_suy_dien: cat, loi_truoc_chot: s0.map((x) => `${x.id}: ${x.loi}`).slice(0, 30), thay: [] as string[] };
  const hong = new Set<number>(s0.map((x) => (/^P(\d+)/.exec(x.id)?.[1] ? +/^P(\d+)/.exec(x.id)![1] - 1 : /^phan\.(\d+)\./.exec(x.id) ? +/^phan\.(\d+)\./.exec(x.id)![1] : -1)).filter((x) => x >= 0)), cdDung = new Set<string>(t.phan.map((p: J, i: number) => (hong.has(i) ? "" : p.cd)));
  const thay = new Map<J, J>(); hong.forEach((i) => { const p = t.phan[i], l = (san.phan || []).find((x: J) => x.cd === p.cd && !cdDung.has(x.cd)); if (l) { thay.set(p, l); cdDung.add(l.cd); ghi.thay.push(`phần ${i + 1} (${p.tieu.chu})`); } });
  const tatCa: J[] = [...t.phan], hongTD = s0.some((x) => x.id === "T") || demChu(t.tieu_de.chu) > 20, hongM = s0.some((x) => x.id === "M"), hongH = s0.some((x) => x.id === "H");
  t.tom_tat = t.tom_tat.filter((_c: Cau, i: number) => !s0.some((x) => x.id === "A" + (i + 1))); t.viec = t.viec.filter((_v: J, i: number) => !s0.some((x) => x.id === `V.${i + 1}` || x.id === `V.${i + 1}.vs`));
  t.phan = tatCa.filter((p) => !thay.has(p)); if (hongH) { delete t.hinh_chinh; } ghi.may = chotMay(t, N, ngay); const bc = dungBaoCao(t, ngay), giu: J[] = t.phan; delete bc.phep_tinh;
  // đặt lại đúng thứ tự: phần giữ lại theo tiêu đề gốc, phần hỏng thay bằng phần theo luật
  const theo = new Map(giu.map((p, i) => [p.cd + "|" + p.tieu.chu, bc.phan[i]])), ra: J[] = []; let j = 0; for (const p of tatCa) { if (thay.has(p)) { const { cd: _c, ...x } = thay.get(p)!; ra.push(x); continue; } const x = theo.get(p.cd + "|" + p.tieu.chu) || (j < bc.phan.length ? bc.phan[j] : null); if (x && !ra.includes(x)) ra.push(x); j++; }
  bc.phan = ra; for (const l of san.phan || []) { if (bc.phan.length >= 4) break; if (!cdDung.has(l.cd)) { const { cd, ...x } = l; bc.phan.push(x); cdDung.add(cd); ghi.thay.push(`thêm phần ${cd}`); } }
  if (hongTD) { bc.tieu_de = san.tieu_de; ghi.thay.push("tiêu đề"); } if (hongM) { bc.mot_cau = san.mot_cau; ghi.thay.push("một câu"); } if (!bc.hinh_chinh) bc.hinh_chinh = san.hinh_chinh;
  for (const x of san.tom_tat || []) { if (bc.tom_tat.length >= 4) break; bc.tom_tat.push(x); } const nguoi = new Set(bc.viec.map((x: J) => x.ai)); for (const x of san.viec || []) { if (bc.viec.length >= 3) break; if (!nguoi.has(x.ai)) bc.viec.push(x); }
  const daCo = new Set<string>([JSON.stringify([bc.hinh_chinh?.loai, bc.hinh_chinh?.ts || null])]); bc.phan = bc.phan.map((p: J) => ({ ...p, khoi: p.khoi.filter((k: J) => { if (k.k !== "bd") return true; const m = JSON.stringify([k.loai, k.ts || null]); return daCo.has(m) ? false : (daCo.add(m), true); }) }));   // ghép xong thì bỏ hình trùng
  bc.gioi_han = gioiHan; bc.nhin_lai = san.nhin_lai || []; ghi.ty_le_thay = tatCa.length ? thay.size / tatCa.length : 1; const cuoi = soat(t, N, ngay).loi; ghi.con_loi = cuoi.map((x) => `${x.id}: ${x.loi}`).slice(0, 30); ghi.con_nang = nang(cuoi).map((x) => `${x.id}: ${x.loi}`); ghi.dat = !ghi.con_nang.length;   // chỉ bản đạt mới được tự hiện
   return { bc, ghi };
}
