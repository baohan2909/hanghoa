// NS FLOW — Edge Function pt-bcai, pt-bcai-viet, pt-bcai-sau · BÁO CÁO TOÀN DIỆN (khuôn v2, SQL 436): AI viết nhận xét TỪNG PHẦN, rồi phần đầu + đề xuất, rồi phản biện
// Số, bảng, hình do máy chủ và máy dựng PDF làm. AI chỉ viết lời. Phần nào AI viết không đạt thì lấy câu theo luật (pt-bcai-v2-luat.ts), không để cả bài hỏng.
import { cc, dat, ddmm, docSo, ghepLoi, mang, n0 } from "./pt-bcai-so.ts";
import { chu, kyBc, luc, luu, phan, toiCua, viecCu } from "./pt-bcai-chung.ts";
import { baiLuat2, ghiChu2, KHOA2, nhinLai2, TEN2, Y_CHUNG } from "./pt-bcai-v2-luat.ts";
import { type Ctx, goiCoCauTruc, type J, rpc, type Vai } from "./pt-bcai-khoa.ts";
export const laV2 = (b: J) => b.kieu === "ngay" || b.kieu === "tuan";
const NGUON: Record<string, string[]> = { tong: ["tong", "danh_gia", "kenh"] }, nguonCua = (k: string) => NGUON[k] || [k];
export const phanCo = (b: J): string[] => { const bk = b.goi?.bk || {}; return KHOA2.filter((k) => bk[k]); };

// ---------- số liệu gọn cho AI: cùng cách với _fn_bk_gon trong máy chủ ----------
const trieu = (n: number) => (Math.abs(n) >= 1e6 ? (n / 1e6).toFixed(1).replace(".", ",") + " triệu" : n), BO = /(^|_)tb7(_|$)/, ANH = new Set(["hinh", "hex", "anh"]);
export function gonBk(p: unknown, sau = 0, bo?: Set<string>): unknown {
  if (typeof p === "number") return trieu(p); if (p == null || typeof p !== "object") return p;
  if (Array.isArray(p)) {
    if (p.length >= 3 && p.every((x) => x && typeof x === "object" && !Array.isArray(x))) { const cot: string[] = []; for (const x of p as J[]) for (const k in x) if (x[k] != null && !ANH.has(k) && !BO.test(k) && !bo?.has(k) && !cot.includes(k)) cot.push(k); return { cot, dong: (p as J[]).map((x) => cot.map((k) => gonBk(x[k] ?? null, sau + 1, bo))) }; }
    return p.map((x) => gonBk(x, sau + 1, bo));
  }
  const r: J = {}; for (const [k, v] of Object.entries(p as J)) { if (v == null || ANH.has(k) || BO.test(k) || bo?.has(k) || (!sau && (k === "v" || k === "kv")) || (typeof v === "object" && !Object.keys(v).length)) continue; r[k] = gonBk(v, sau + 1, bo); } return r;
}
const TUAN_CUA: Record<string, string[]> = { tong: ["the", "kenh"], ch: ["ch"], doi: ["doi"], online: ["online"], hang: ["nhom"], cong: ["cong"] };
// bản tuần: các dòng so tuần này với tuần trước, đúng phần đang viết
const soTuan = (b: J, ks: string[]) => { const t = b.goi?.bk?.tuan; if (!t) return ""; const kh = [...new Set(ks.flatMap((k) => TUAN_CUA[k] || []))].filter((k) => t[k]); return kh.length ? `### So tuần này với tuần trước (khóa tuan)\n${b.loi_dan?.bk_khoa?.tuan ? "Nghĩa các khóa: " + b.loi_dan.bk_khoa.tuan + "\n" : ""}${JSON.stringify(gonBk({ nhan: t.nhan, ...Object.fromEntries(kh.map((k) => [k, t[k]])) }, 1))}\n\n` : ""; };
const soLieu = (b: J, ks: string[]) => soTuan(b, ks) + ks.filter((k) => b.goi?.bk?.[k]).map((k) => `### ${TEN2[k]} (khóa ${k})\n${b.loi_dan?.bk_khoa?.[k] ? "Nghĩa các khóa: " + b.loi_dan.bk_khoa[k] + "\n" : ""}${JSON.stringify(gonBk(b.goi.bk[k], 0, new Set(mang(b.loi_dan?.bk_bo?.[k]).map(String))))}`).join("\n\n");
const dauBai = (b: J) => `${kyBc(b)}, khu vực ${b.goi?.bk?.tong?.ten_kv || b.ten_kv || b.kv}.${b.kieu === "tuan" && b.loi_dan?.v2_tuan ? "\n\n" + b.loi_dan.v2_tuan : ""}`;

// ---------- máy dò số: số trong câu phải có trong số liệu của phần (làm tròn theo cách viết) ----------
function laSo(x: unknown, r: Set<number>) { if (typeof x === "number") r.add(Math.abs(x)); else if (typeof x === "string") { for (const m of x.matchAll(/\d[\d.]*(?:,\d+)?/g)) { const v = Number(m[0].replace(/\./g, "").replace(",", ".")); if (Number.isFinite(v)) { r.add(v); if (/^\s*triệu/.test(x.slice((m.index || 0) + m[0].length))) r.add(v * 1e6); } } } else if (Array.isArray(x)) { r.add(x.length); x.forEach((y) => laSo(y, r)); } else if (x && typeof x === "object") Object.values(x).forEach((y) => laSo(y, r)); }
const KHO_SO = new WeakMap<object, Map<string, number[]>>();
function khoSo(b: J, ks: string[]): number[] { const bk = b.goi?.bk || {}; let m = KHO_SO.get(bk); if (!m) KHO_SO.set(bk, m = new Map()); const id = ks.join(); let a = m.get(id); if (!a) { const r = new Set<number>(); [...ks, "tuan"].forEach((k) => laSo(bk[k], r)); a = [...r].sort((p, q) => p - q); m.set(id, a); } return a; }
const coSo = (a: number[], v: number, sai: number) => { let i = 0, j = a.length; while (i < j) { const g = (i + j) >> 1; if (a[g] < v - sai) i = g + 1; else j = g; } return i < a.length && a[i] <= v + sai; };
export function soLa(b: J, cau: string, ks: string[]): string[] {
  const kho = khoSo(b, ks), ten = ((b.goi?.bk?.ch?.ch || []) as J[]).map((x) => String(x.ten || "")).filter((x) => /\d/.test(x)), r: string[] = [];
  for (const x of docSo(cau, ten)) { const v = Math.abs(x.v); if (x.dv === "so" && Number.isInteger(v) && (v <= 5 || [7, 14, 15, 25, 28, 30, 35].includes(v))) continue; if (coSo(kho, v, Math.max(x.sai, x.uoc ? v * 0.04 : 0) + 1e-9)) continue; r.push(x.goc); }
  return r;
}
// ---------- kiểm luật bằng đúng hàm của máy chủ, chỉ giữ lỗi của những đường dẫn đang xét ----------
export type Loi = { duong: string; vi: string; cau?: string; nang?: boolean };
export async function kiemMay(b: J, bc: J, giu?: (d: string) => boolean): Promise<Loi[]> {
  const bk = Object.fromEntries(phanCo(b).map((k) => [k, k === "sale" ? { sach: b.goi.bk.sale.sach || {}, sap_mo: b.goi.bk.sale.sap_mo || [] } : k === "luan" ? { goi_y: mang(b.goi.bk.luan.goi_y).filter((x) => x?.cs === "C").map((x) => ({ cs: "C", den: x.den })), nam_lai: { ch: mang(b.goi.bk.luan.nam_lai?.ch).map((x) => ({ chuyen: mang(x?.chuyen).map((y) => ({ den: y?.den })) })) } } : 1])), r = await rpc("_fn_bcai_kiem_khuon", { p_kv: b.kv, p_kieu: b.kieu, p: bc, p_goi: { bk } }, 30000).catch((e) => { console.error("kiểm khuôn", (e as Error).message); return []; });
  return mang(r).filter((x) => x?.nang && (!giu || giu(String(x.duong || "")))) as Loi[];
}
const T = { type: "string" }, DS = (p: J, d?: string) => ({ type: "array", items: p, ...(d ? { description: d } : {}) }), O = (p: J, r: string[]) => ({ type: "object", properties: p, required: r }), AI_LAM = ["Quản lý khu vực", "Cửa hàng trưởng", "Điều phối hàng hóa", "Phụ trách đội sale", "Phòng nhân sự", "Phụ trách bán online"];
const DX = O({ viec: { type: "string", description: "tối đa 140 ký tự" }, can_cu: { type: "string", description: "1–2 câu có số" }, dieu_kien: { type: "string", description: "vì sao làm được, cần gì" }, ai: { type: "string", enum: AI_LAM }, do: { type: "string", description: "đo bằng số nào, tới ngày nào" }, phan: { type: "string", enum: KHOA2, description: "việc này thuộc phần nào" }, sp: DS(T, "mã hàng nếu có"), ma_ch: DS(T, "mã cửa hàng CH…, DB… nếu có"), han: { type: "string", description: "yyyy-mm-dd" } }, ["viec", "can_cu", "dieu_kien", "ai", "do", "phan"]);
const NOP_PHAN = cc("nop_phan", "Nộp nhận xét của phần này.", { nhan: DS(T, "2–4 câu nhận xét, mỗi câu một phần tử, tối đa 200 ký tự, không có lời đề xuất"), ket: { type: "string", description: "1 dòng kết luận của phần, tối đa 160 ký tự" }, y_chinh: { type: "string", description: "1 ý đáng đưa lên trang đầu, tối đa 160 ký tự" }, de_xuat: DS(DX, "0–2 việc đáng làm rút ra từ phần này; không chắc làm được thì để trống") }, ["nhan", "ket", "y_chinh"]);
const NOP_DAU = cc("nop_dau", "Nộp phần đầu và phần đề xuất của báo cáo.", { tieu_de: { type: "string", description: "tối đa 90 ký tự" }, mot_cau: { type: "string", description: "tối đa 160 ký tự" }, y_chinh: DS(T, "5–7 ý, mỗi ý tối đa 160 ký tự"), de_xuat: DS(DX, "3–6 việc, việc đáng làm nhất đứng trước"), nhin_lai: DS(O({ viec: T, ket_qua: T }, ["viec", "ket_qua"]), "việc đã đề xuất trước đây kèm kết quả đo được; không có thì để trống"), sua: DS(O({ duong: { type: "string", description: "ví dụ nhan.ton.1 hoặc ket.hang" }, moi: T }, ["duong", "moi"]), "câu ở các phần cần viết lại vì mâu thuẫn hoặc lặp với phần khác; không có thì để trống") }, ["tieu_de", "mot_cau", "y_chinh", "de_xuat"]);
const NOP_XET = cc("nop_xet", "Nộp kết quả soát.", { xet: DS(O({ duong: { type: "string", description: "đường dẫn trong ngoặc vuông của đúng ô cần sửa; bỏ cả một việc đề xuất thì ghi de_xuat.N" }, ket: { type: "string", enum: ["sua", "bo"], description: "sua: viết lại · bo: sai hẳn hoặc vô ích, bỏ" }, moi: { type: "string", description: "câu thay thế, bắt buộc khi ket = sua" }, vi_sao: T }, ["duong", "ket", "vi_sao"])), mot_dong: T }, ["xet", "mot_dong"]);
const hieuChu = (b: J, ks?: string[]) => "HIỂU VẬN HÀNH (đứng trên mọi điều khác)\n" + mang(b.loi_dan?._hieu).filter((x) => !ks || !x.khoa || ["van", "de_xuat"].includes(x.khoa) || ks.includes(x.khoa)).map((x) => `- ${x.khoa && x.khoa !== "van" ? `[${x.phan}] ` : ""}${x.cua_hang ? `(${x.cua_hang}) ` : ""}${x.dieu}`).join("\n") + (b.loi_dan?.nghia2 ? "\n\n" + b.loi_dan.nghia2 : "");
export async function napHieu(b: J) { if (!b.loi_dan._hieu) b.loi_dan._hieu = await rpc("_fn_bcai_hieu_doc", { p_kv: b.kv }, 15000).catch(() => []); }
const sachKet = (x: unknown) => { const s = sach(x).replace(/^(kết luận\s*:\s*)?((phần này |tình trạng |tồn kho |luân chuyển |giờ công |online |bán online |chương trình sale |chương trình )?(đang |còn )?(chưa tốt|bình thường|tốt|cần chú ý|đáng chú ý|chú ý)\s*[:.]\s*)?/i, ""); return s ? s[0].toUpperCase() + s.slice(1) : ""; };
const mauChu = (b: J, k: string) => { const m = mang(b.loi_dan?.v2_mau?.[k]); return m.length ? `GIỌNG VĂN MẪU (lấy từ bài khác: số và tên đều giả; chỉ học cách viết, không chép ý, không chép số)\n${m.map((x) => (typeof x === "string" ? "- " + x : `- ${x.viec}\n  căn cứ: ${x.can_cu}\n  điều kiện: ${x.dieu_kien}\n  người làm: ${x.ai} · đo: ${x.do}`)).join("\n")}\n\n` : ""; };
const chuan = (t: string) => t.replace(/(cao|thấp|nhiều|ít) hơn (tháng 11|tuần trước|tháng trước) (?:là )?(\d(?:[\d.,]*\d)?(?:\s*%|\s(?:triệu|tỷ|nghìn|cái|giờ))?)/g, "$1 hơn $3 so với $2").replace(/(\d[\d.]*),(\d+)(?= giờ)/g, (m, a, l) => { const v = Number(a.replace(/\./g, "") + "." + l); return v >= 100 ? String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, ".") : m; }).replace(/^Xuất (?:kho )?ngay /, "Kho xuất trước ");   // cách nói so sánh, giờ công số tròn, việc cho kho
const sach = (x: unknown) => chuan(String(x ?? "").replace(/\s*[→⇒]\s*/g, " thành ").replace(/\s+/g, " ").replace(/^[-•]\s*/, "").trim()), sachDx = (x: J): J => ({ ...Object.fromEntries(["viec", "can_cu", "dieu_kien", "ai", "do", "phan"].map((k) => [k, sach(x?.[k])])), sp: mang(x?.sp).map(String).filter(Boolean).slice(0, 12), ma_ch: mang(x?.ma_ch).map(String).filter((y) => /^(CH|DB)\d+$/.test(y)).slice(0, 15), ...(/^\d{4}-\d{2}-\d{2}$/.test(String(x?.han)) ? { han: x.han } : {}) });
const hoi = <X>(a: X[], n: number, f: (x: X) => Promise<void>) => { let i = 0; return Promise.all(Array.from({ length: Math.min(n, a.length) }, async () => { while (i < a.length) await f(a[i++]); })); };   // chạy song song tối đa n việc
const sanCua = (b: J): J => (b.nhap?.san?.v === 2 ? b.nhap.san : baiLuat2(b));
const phanDu = (c: Ctx): J => { const { nhat: _n, ...r } = phan(c); return r; };

// ---------- 1. VIẾT TỪNG PHẦN, song song ----------
export async function vietPhan(c: Ctx): Promise<string> {
  const b = c.b, san = sanCua(b), xong: J = b.nhap?.phan2 || {}, can = phanCo(b).filter((k) => !xong[k]); await napHieu(b);
  const motPhan = async (k: string) => {
    const ks = nguonCua(k), cuaPhan = (d: string) => d === `nhan.${k}` || d === `ket.${k}` || d.startsWith(`nhan.${k}.`), doc = (r: J): J => ({ v: 2, nhan: { [k]: mang(r.nhan).map(sach).filter(Boolean).slice(0, 4) }, ket: { [k]: sachKet(r.ket) } });
    try {
      const r = await goiCoCauTruc(c, "phan_" + k, { sys: `${ghepLoi(b.loi_dan, "v2_phan")}\n\n${hieuChu(b)}`, cc: [NOP_PHAN], toi: toiCua(c, "phan2", 24000), muc: c.cfg.suy_nghi?.viet, vai: "chinh", lan: 2, gioi: 150000,
        msgs: chu(`${dauBai(b)}\n\nPHẦN CẦN VIẾT: ${TEN2[k]} (khóa ${k}).\n${b.loi_dan?.v2_goi_y?.[k] ? "Nên nhìn vào: " + b.loi_dan.v2_goi_y[k] + "\n" : ""}\nSỐ LIỆU\n${soLieu(b, ks)}\n\n${mauChu(b, k)}Hãy viết nhận xét của phần này.`) }, "nop_phan",
      async (x) => { const bc = doc(x), l = (await kiemMay(b, bc, cuaPhan)).map((y) => `${y.cau ? `"${String(y.cau).slice(0, 90)}": ` : ""}${y.vi}`); for (const q of [...bc.nhan[k], bc.ket[k]]) { const la = soLa(b, q, ks); if (la.length) l.push(`"${q.slice(0, 90)}": số ${la.join(", ")} không thấy trong số liệu của phần này, kiểm lại hoặc bỏ số`); } return l; }, () => true);
      const bc = doc(r), xau = new Set((await kiemMay(b, bc, cuaPhan)).map((y) => y.duong)), nhan: string[] = bc.nhan[k].filter((q: string, i: number) => !xau.has(`nhan.${k}.${i}`) && !xau.has(`nhan.${k}`) && !soLa(b, q, ks).length), ket = xau.has("ket." + k) || soLa(b, bc.ket[k], ks).length ? san.ket[k] : bc.ket[k];
      xong[k] = { nhan: nhan.length ? nhan : san.nhan[k], ket, y: sach(r.y_chinh), dx: mang(r.de_xuat).map(sachDx).filter((x) => x.viec).slice(0, 2), bo: bc.nhan[k].length - nhan.length, ...(nhan.length ? {} : { luat: true }) };
    } catch (e) { const m = String((e as Error).message).slice(0, 160); c.nhat.push({ luc: luc(), viec: "phan_" + k, dung_luat: m }); xong[k] = { nhan: san.nhan[k], ket: san.ket[k], y: "", dx: [], luat: true, loi: m }; }
    await luu(b.id, { nhap_ghep: { phan2: xong }, ...phan(c) });
  };
  if (can.length > 2) await motPhan(can.shift()!); await hoi(can, n0(c.cfg.song_song) || 6, motPhan);
  const ds = Object.values(xong) as J[], hong = ds.filter((x) => x.luat).length; if (!ds.length || ds.every((x) => x.loi)) { await luu(b.id, { nhap_ghep: { phan2: null } }); throw new Error("AI không viết được phần nào: " + String(ds.map((x) => x.loi).find(Boolean) || "không có số liệu").slice(0, 160)); }
  await luu(b.id, { buoc: "viet_cuoi", nhap_ghep: { phan2: xong }, lan_moi: true, mo: true, nhat: [{ luc: luc(), viec: "viet_phan", so: ds.length, dung_luat: hong }], ...phanDu(c) }); return "viet_cuoi";
}
const chuBai = (bc: J, ks?: string[]) => KHOA2.filter((k) => bc.nhan?.[k] && (!ks || ks.includes(k))).map((k) => `## ${TEN2[k]}\n${mang(bc.nhan[k]).map((x, i) => `[nhan.${k}.${i}] ${x}`).join("\n")}\n[ket.${k}] Kết luận: ${bc.ket?.[k] || ""}`).join("\n\n");
const chuDx = (a: J[], goc = 0) => a.map((x, i) => `Việc ${i + goc + 1}, thuộc phần ${TEN2[x.phan] || x.phan}\n[de_xuat.${i + goc}.viec] ${x.viec}\n[de_xuat.${i + goc}.can_cu] ${x.can_cu}\n[de_xuat.${i + goc}.dieu_kien] ${x.dieu_kien}\n[de_xuat.${i + goc}.do] ${x.do}\n  người làm: ${x.ai}${mang(x.sp).length ? ` · mã hàng: ${mang(x.sp).join(", ")}` : ""}${mang(x.ma_ch).length ? ` · cửa hàng: ${mang(x.ma_ch).join(", ")}` : ""}`).join("\n");

// dữ kiện để đề xuất không trái kế hoạch mở sale và phần Luân chuyển
const xetMo = (b: J) => { const s = b.goi?.bk?.sale, l = b.goi?.bk?.luan; if (!s) return ""; const den = [...new Set([...mang(l?.goi_y).filter((x) => x?.cs === "C").map((x) => x.den_ten), ...mang(l?.nam_lai?.ch).flatMap((x) => mang(x?.chuyen).map((y) => y?.den_ten))].filter(Boolean))]; return `DỮ KIỆN ĐỂ XÉT ĐỀ XUẤT VỀ CHƯƠNG TRÌNH SALE (kết quả của MỌI nơi, không chọn nơi đẹp)\n${mang(s.ch).map((x) => `- ${x.ten} (${x.ma}): ${x.cach}, ${x.so_ngay} ngày, ${x.pt_xep == null ? "chưa so được" : (n0(x.pt_xep) >= 0 ? "tăng " : "giảm ") + String(Math.abs(n0(x.pt_xep))).replace(".", ",") + "% so với tháng 11"}`).join("\n")}\nĐã có kế hoạch mở: ${mang(s.sap_mo).map((x) => x.ten).join(", ") || "không có"}.\nCửa hàng đang được gợi ý nhận thêm hàng chính (không đề xuất mở sale hay rút hàng chính ở đây): ${den.join(", ") || "không có"}.\n\n`; };
// ---------- 2. PHẦN ĐẦU + ĐỀ XUẤT ----------
export async function vietDau(c: Ctx): Promise<string> {
  const b = c.b, san = sanCua(b), p: J = b.nhap?.phan2 || {}, ks = phanCo(b).filter((k) => p[k]); await napHieu(b);
  const bc: J = { v: 2, tieu_de: "", mot_cau: "", y_chinh: [], nhan: Object.fromEntries(ks.map((k) => [k, p[k].nhan])), ket: Object.fromEntries(ks.map((k) => [k, p[k].ket])), de_xuat: [], nhin_lai: [], ghi_chu: ghiChu2(b.goi?.bk || {}) };
  const goi = ks.flatMap((k) => mang(p[k].dx)), tatCa = [...ks, "danh_gia", "kenh"];
  const ap = (r: J): J => { const x: J = structuredClone(bc); x.tieu_de = sach(r.tieu_de).replace(/\.$/, ""); x.mot_cau = sach(r.mot_cau); x.y_chinh = mang(r.y_chinh).map((y) => sach(typeof y === "string" ? y : y?.chu)).filter(Boolean).slice(0, 7); x.de_xuat = mang(r.de_xuat).map(sachDx).filter((y) => y.viec).slice(0, 6); x.nhin_lai = mang(r.nhin_lai).map((y) => ({ viec: sach(y?.viec), ket_qua: sach(y?.ket_qua) })).filter((y) => y.viec && y.ket_qua).slice(0, 5); for (const s of mang(r.sua)) if (/^(nhan\.\w+\.\d+|ket\.\w+)$/.test(String(s?.duong)) && s?.moi && !soLa(b, sach(s.moi), nguonCua(String(s.duong).split(".")[1])).length) dat(x, s.duong, sach(s.moi)); return x; };
  const soDau = (x: J): string[] => ([["tieu_de", x.tieu_de], ["mot_cau", x.mot_cau], ...x.y_chinh.map((y: string, i: number) => ["y_chinh." + i, y]), ...x.de_xuat.flatMap((y: J, i: number) => [["de_xuat." + i + ".viec", y.viec], ["de_xuat." + i + ".can_cu", y.can_cu]])] as [string, string][]).flatMap(([d, q]) => { const la = soLa(b, q, tatCa); return la.length ? [`[${d}] số ${la.join(", ")} không có trong số liệu, kiểm lại hoặc bỏ`] : []; });
  let x: J;
  try {
    const r = await goiCoCauTruc(c, "viet_dau", { sys: `${ghepLoi(b.loi_dan, "v2_dau")}\n\n${hieuChu(b)}`, cc: [NOP_DAU], toi: toiCua(c, "viet", 40000), muc: c.cfg.suy_nghi?.viet, vai: "chinh", lan: 2, gioi: 210000,
      msgs: chu(`${dauBai(b)}\n\nCÁC PHẦN ĐÃ VIẾT\n${chuBai(bc)}\n\nÝ CÁC PHẦN GỢI CHO TRANG ĐẦU\n${ks.map((k) => (p[k].y ? `- (${TEN2[k]}) ${p[k].y}` : "")).filter(Boolean).join("\n")}\n\nĐỀ XUẤT CÁC PHẦN GỢI Ý\n${chuDx(goi) || "(không có)"}\n\nĐỀ XUẤT MÁY LẬP TỪ SỐ LIỆU (đủ căn cứ, dùng được)\n${chuDx(san.de_xuat || [])}\n\n${viecCu(b) || "Chưa có việc nào đề xuất trước đây."}\n\n${xetMo(b)}SỐ LIỆU CHUNG\n${soLieu(b, ["tong", "danh_gia", "kenh"])}\n\n${mauChu(b, "dau")}${mauChu(b, "de_xuat")}Hãy viết phần đầu và phần đề xuất.`) }, "nop_dau",
    async (y) => { const z = ap(y), l = await kiemMay(b, z); return [...l.map((q) => `[${q.duong}] ${q.vi}`), ...soDau(z)]; }, () => true); x = ap(r);
  } catch (e) { if (n0(b.lan) < 2 && (!b.han || Date.parse(b.han) - Date.now() > 420000)) throw e; c.nhat.push({ luc: luc(), viec: "viet_dau", dung_luat: String((e as Error).message).slice(0, 160) }); x = { ...bc, tieu_de: san.tieu_de, mot_cau: san.mot_cau, y_chinh: [...san.y_chinh], de_xuat: [...san.de_xuat], nhin_lai: san.nhin_lai }; }
  x = await vaBangSan(b, x, san, soDau); await luu(b.id, { buoc: "phan_bien", nhap_ghep: { bai2: x }, lan_moi: true, mo: true, ...phan(c) }); return "phan_bien";
}
// chỗ nào còn sai luật thì lấy câu theo luật của đúng chỗ đó; không bao giờ để cả bài hỏng vì một câu
export async function vaBangSan(b: J, bc: J, san: J, soDau?: (x: J) => string[]): Promise<J> {
  for (let l = 0; l < 5; l++) {
    const loi: Loi[] = [...await kiemMay(b, bc), ...(soDau ? soDau(bc).map((y) => ({ duong: y.match(/^\[([^\]]+)\]/)?.[1] || "", vi: y })) : [])]; if (!loi.length) return bc;
    const xoaDx = new Set<number>(), xoaY = new Set<number>();
    for (const x of loi) { const q = x.duong.split("."), k = q[1];
      if (q[0] === "nhan" && k && q[2] == null && /nhắc "đội sale"/.test(x.vi) && mang(bc.nhan[k]).length) { const co = (s: unknown) => /đội sale/i.test(String(s)); if (co(bc.ket[k]) && san.ket?.[k] && !co(san.ket[k])) bc.ket[k] = san.ket[k]; else { const a = mang(bc.nhan[k]), i = a.reduce((v, s, j) => (co(s) ? j : v), -1); if (i >= 0 && a.length > 1) a[i] = ""; else if (co(bc.ket[k])) delete bc.ket[k]; else bc.nhan[k] = mang(san.nhan?.[k]).filter((s) => !co(s)); } }
      else if (q[0] === "nhan" && k) { const a = mang(bc.nhan[k]); if (q[2] != null && a.filter(Boolean).length > 1 && a[+q[2]] != null) { a[+q[2]] = ""; bc.nhan[k] = a; } else if (san.nhan?.[k]) bc.nhan[k] = [...san.nhan[k]]; else delete bc.nhan[k]; }
      else if (q[0] === "ket" && k) { if (san.ket?.[k]) bc.ket[k] = san.ket[k]; else delete bc.ket[k]; }
      else if (q[0] === "de_xuat") { if (k != null) xoaDx.add(+k); } else if (q[0] === "y_chinh") { if (k != null) xoaY.add(+k); }
      else if (q[0] === "nhin_lai") bc.nhin_lai = nhinLai2(b.viec_cu || []); else if (["tieu_de", "mot_cau"].includes(q[0])) bc[q[0]] = san[q[0]]; }
    for (const k of Object.keys(bc.nhan)) { bc.nhan[k] = mang(bc.nhan[k]).filter(Boolean); if (!bc.nhan[k].length) bc.nhan[k] = [...(san.nhan?.[k] || [])]; }
    if (xoaDx.size) bc.de_xuat = bc.de_xuat.filter((_x: J, i: number) => !xoaDx.has(i)); if (xoaY.size) bc.y_chinh = bc.y_chinh.filter((_x: string, i: number) => !xoaY.has(i)); buDu(bc, san);
  }
  return bc;
}
function buDu(bc: J, san: J) { bc.de_xuat = mang(bc.de_xuat).slice(0, 6); for (const x of san.de_xuat || []) if (bc.de_xuat.length < 3 && !bc.de_xuat.some((y: J) => y.viec === x.viec)) bc.de_xuat.push(x); bc.y_chinh = mang(bc.y_chinh).slice(0, 7); for (const x of san.y_chinh || []) if (bc.y_chinh.length < 5 && !bc.y_chinh.includes(x)) bc.y_chinh.push(x); }

// ---------- 3. PHẢN BIỆN: ba nhóm phần kèm đủ số liệu, một nhóm phần đầu; chạy song song ----------
const NHOM: [string, string[]][] = [["ban_hang", ["tong", "ch", "sale", "doi", "online"]], ["hang_hoa", ["hang", "gu", "khach", "ton", "luan"]], ["van_hanh", ["cong", "ngoai"]]];
export async function phanBien2(c: Ctx): Promise<string> {
  const b = c.b, bc: J = b.nhap?.bai2, da: J = b.nhap?.xet2 || {}; await napHieu(b); if (!bc) { await luu(b.id, { buoc: "viet_cuoi", lan_moi: true, mo: true }); return "viet_cuoi"; }
  let ds: J[] = mang(b.nhap?.do_so) as J[];   // máy dò số (cổng) chạy trước trên bài nháp: người soát đọc cả lỗi lẫn cảnh báo
  if (!b.nhap?.do_so) { const k: J = await rpc("_fn_bcai_cong_xem", { p_bc_id: b.id, p_bao_cao: bc }, 60000).catch((e) => ({ hong: String((e as Error).message).slice(0, 120) })); ds = [...mang(k?.loi), ...mang(k?.canh_bao)].filter((x) => x?.duong && x?.vi).slice(0, 60).map((x) => ({ duong: x.duong, so: x.so, vi: x.vi, ...(x.dung ? { dung: x.dung } : {}), ...(x.nang ? { nang: true } : {}) })); await luu(b.id, { nhap_ghep: { do_so: ds }, nhat: [{ luc: luc(), viec: "do_so", loi: mang(k?.loi).length, canh_bao: mang(k?.canh_bao).length, ...(k?.hong ? { hong: k.hong } : {}) }] }); }
  const lan2 = n0(b.lan) > 1, viec = ([...NHOM.map(([t, ks]) => [t, ks.filter((k) => bc.nhan[k])]).filter(([, ks]) => ks.length), ["dau", []]] as [string, string[]][]).filter(([t]) => !da[t]);
  await hoi(viec, 4, async ([t, ks]) => {
    const dau = t === "dau", nguon = dau ? ["tong", "danh_gia", "kenh"] : ks.flatMap(nguonCua), dx = (mang(bc.de_xuat).map((x, i) => [x, i]) as [J, number][]).filter(([x]) => !dau && ks.includes(x.phan));
    const than = dau ? `[tieu_de] ${bc.tieu_de}\n[mot_cau] ${bc.mot_cau}\n${bc.y_chinh.map((x: string, i: number) => `[y_chinh.${i}] ${x}`).join("\n")}\n\nĐỀ XUẤT\n${chuDx(bc.de_xuat)}\n\nTHÂN BÀI (để đối chiếu, không cần soát lại)\n${chuBai(bc)}` : `${chuBai(bc, ks)}${dx.length ? `\n\nĐỀ XUẤT THUỘC CÁC PHẦN NÀY\n${dx.map(([x, i]) => chuDx([x], i)).join("\n")}` : ""}`;
    const cua = ds.filter((x) => { const q = String(x.duong).split("."); return ["nhan", "ket"].includes(q[0]) ? ks.includes(q[1]) : dau; }), neu = cua.length ? `\n\nMÁY DÒ SỐ NÊU (chỗ ghi SAI phải sửa; các chỗ khác xem lại từng số với số liệu gốc, đúng rồi thì bỏ qua)\n${cua.map((x) => `[${x.duong}]${x.nang ? " SAI" : ""} ${x.so ? `"${x.so}": ` : ""}${x.vi}${x.dung ? `; số đúng: ${x.dung}` : ""}`).join("\n")}` : "";
    try {
      const r = await goiCoCauTruc(c, "xet_" + t, { sys: `${ghepLoi(b.loi_dan, "v2_xet")}\n\n${hieuChu(b, dau ? undefined : [...ks, "de_xuat"])}`, cc: [NOP_XET], toi: toiCua(c, "phan_bien", 32000), muc: c.cfg.suy_nghi?.phan_bien, vai: "soat" as Vai, lan: 2, gioi: (dau && !lan2 ? n0(c.cfg.giay_soat) || 240 : 170) * 1000, ...(dau && c.cfg.mh_soat && !lan2 ? { mh: String(c.cfg.mh_soat) } : lan2 ? { mh: String(c.cfg.mh_viet || "claude-opus-5-6") } : {}),
        msgs: chu(`${dauBai(b)}\n\nBÀI VIẾT\n${than}${neu}\n\nSỐ LIỆU GỐC\n${soLieu(b, nguon)}\n\nHãy soát từng câu.`) }, "nop_xet");
      const thuoc = (d: string) => { const q = d.replace(/[[\]\s]/g, "").split("."); return ["nhan", "ket"].includes(q[0]) ? ks.includes(q[1]) : q[0] === "de_xuat" ? dau || dx.some(([, i]) => i === +q[1]) : dau; };   // nhóm nào chỉ sửa phần của nhóm đó
      da[t] = { xet: mang(r.xet).filter((x) => x?.duong && x?.ket && thuoc(String(x.duong))).slice(0, 25), mot_dong: sach(r.mot_dong) };
    } catch (e) { c.nhat.push({ luc: luc(), viec: "xet_" + t, bo_qua: String((e as Error).message).slice(0, 160) }); if (lan2) da[t] = { xet: [], hong: true }; }
    await luu(b.id, { nhap_ghep: { xet2: da }, ...phan(c) });
  });
  if (viec.some(([t]) => !da[t]) && (!b.han || Date.parse(b.han) - Date.now() > 300000)) { await luu(b.id, { mo: true }); return "phan_bien"; }   // còn nhóm hỏng và còn giờ: làm lại đúng nhóm đó bằng mô hình viết
  await luu(b.id, { buoc: "chot", nhap_ghep: { xet2: da }, lan_moi: true, mo: true, ...phan(c) }); return "chot";
}
// ---------- 4. CHỐT: áp ý kiến phản biện bằng máy, câu mới cũng phải qua luật ----------
const layCho = (bc: J) => (d: string) => String(d || "").split(".").reduce((o: any, k) => o?.[k], bc);   // eslint-disable-line @typescript-eslint/no-explicit-any
export async function chot2(c: Ctx): Promise<string> {
  const b = c.b, san = sanCua(b), bc: J = structuredClone(b.nhap?.bai2 || san), tatCa = [...phanCo(b), "danh_gia", "kenh"], ghi = { sua: 0, bo: 0, tu_choi: 0 }, xoa: string[] = [], xet = Object.values(b.nhap?.xet2 || {}).flatMap((x) => mang((x as J).xet)), lay = layCho(bc);
  for (const x of xet) { let d = String(x.duong).replace(/[[\]\s]/g, ""); if (/^de_xuat\.\d+$/.test(d) && x.ket === "sua") d += ".viec"; const cu = lay(d); if (cu == null) continue; const ng = /^(nhan|ket)\./.test(d) ? (NHOM.find(([, a]) => a.includes(d.split(".")[1]))?.[1] || [d.split(".")[1]]).flatMap(nguonCua) : tatCa;
    if (x.ket === "bo") { if (!xoa.includes(d)) xoa.push(d); continue; } if (typeof cu !== "string") continue; const m = /^ket\./.test(d) ? sachKet(x.moi) : sach(x.moi); if (!m || soLa(b, m, ng).length > soLa(b, cu, ng).length) { ghi.tu_choi++; continue; }
    dat(bc, d, m); const cha = "nhan." + d.split(".")[1], l = await kiemMay(b, bc, (y) => y === d || (/^(nhan|ket)\./.test(d) && y === cha)); if (l.length) { dat(bc, d, cu); ghi.tu_choi++; } else ghi.sua++; }
  const boY = new Set<number>(), boDx = new Set<number>(); for (const d of xoa) { const q = d.split("."); ghi.bo++; if (q[0] === "nhan" && q[2] != null && mang(bc.nhan[q[1]]).filter(Boolean).length > 1) bc.nhan[q[1]][+q[2]] = ""; else if (q[0] === "nhan") bc.nhan[q[1]] = [...(san.nhan[q[1]] || [])]; else if (q[0] === "ket") bc.ket[q[1]] = san.ket[q[1]]; else if (q[0] === "y_chinh") boY.add(+q[1]); else if (q[0] === "de_xuat") boDx.add(+q[1]); else if (["tieu_de", "mot_cau"].includes(q[0])) bc[q[0]] = san[q[0]]; }
  for (const k of Object.keys(bc.nhan)) bc.nhan[k] = mang(bc.nhan[k]).filter(Boolean); bc.y_chinh = bc.y_chinh.filter((_x: string, i: number) => !boY.has(i)); bc.de_xuat = bc.de_xuat.filter((_x: J, i: number) => !boDx.has(i)); buDu(bc, san);
  const cuoi = await vaBangSan(b, bc, san); await luu(b.id, { buoc: "cong", nguon: "ai", mo_hinh: String(c.cfg.mh_chinh_hang || c.cfg.mh_viet || "claude-opus-5-6"), bao_cao: cuoi, nhap_ghep: { chot2: ghi }, lan_moi: true, mo: true, nhat: [{ luc: luc(), viec: "chot", ...ghi }], ...phanDu(c) }); return "cong";
}
// ---------- 5. SỬA THEO CỔNG KIỂM SỐ ----------
const NOP_SC = cc("nop_sua_cong", "Nộp các chỗ đã sửa.", { sua: DS(O({ duong: T, chu: T }, ["duong", "chu"])) }, ["sua"]);
export async function suaCong2(c: Ctx): Promise<string> {
  const b = c.b, san = sanCua(b), bc: J = structuredClone(b.bao_cao || {}), loi = mang(b.cong?.loi).filter((x) => x?.nang !== false).slice(0, 30), lay = layCho(bc), duong = [...new Set(loi.map((x) => String(x.duong || "")))].filter((d) => typeof lay(d) === "string"), da = new Set<string>(); await napHieu(b);
  const ks = [...new Set(duong.map((d) => { const q = d.split("."); return ["nhan", "ket"].includes(q[0]) ? q[1] : q[0] === "de_xuat" ? String(bc.de_xuat?.[+q[1]]?.phan || "tong") : "tong"; }))];
  try {
    if (duong.length && !n0(b.nhap?.sua_cong?.lan)) { const r = await goiCoCauTruc(c, "sua_cong", { sys: `${ghepLoi(b.loi_dan, "v2_sua")}\n\n${hieuChu(b, [...ks, "de_xuat"])}`, cc: [NOP_SC], toi: toiCua(c, "chot", 32000), muc: c.cfg.suy_nghi?.chot, vai: "chinh", lan: 1, gioi: 150000, msgs: chu(`${kyBc(b)}.\n\nCÁC CHỖ KHÔNG QUA CỔNG\n${duong.map((d) => `[${d}] ${lay(d)}\n${loi.filter((x) => x.duong === d).map((x) => `  - ${x.so ? `số "${x.so}" ` : ""}${x.vi}${x.dung ? `; số đúng: ${x.dung}` : ""}`).join("\n")}`).join("\n")}\n\nSỐ LIỆU\n${soLieu(b, ks.flatMap(nguonCua))}\n\nHãy sửa đúng các chỗ trên.`) }, "nop_sua_cong");
      for (const x of mang(r.sua)) if (duong.includes(String(x?.duong)) && x?.chu) { dat(bc, x.duong, sach(x.chu)); da.add(String(x.duong)); } }
  } catch (e) { c.nhat.push({ luc: luc(), viec: "sua_cong", loi: String((e as Error).message).slice(0, 160) }); }
  const boDx = new Set<number>(), boY = new Set<number>(); for (const d of duong) if (!da.has(d)) { const q = d.split("."); if (q[0] === "nhan" && mang(bc.nhan[q[1]]).filter(Boolean).length > 1) bc.nhan[q[1]][+q[2]] = ""; else if (q[0] === "nhan") bc.nhan[q[1]] = [...(san.nhan[q[1]] || [])]; else if (q[0] === "ket") bc.ket[q[1]] = san.ket[q[1]]; else if (q[0] === "de_xuat") boDx.add(+q[1]); else if (q[0] === "y_chinh") boY.add(+q[1]); else if (["tieu_de", "mot_cau"].includes(q[0])) bc[q[0]] = san[q[0]]; }
  for (const k of Object.keys(bc.nhan || {})) bc.nhan[k] = mang(bc.nhan[k]).filter(Boolean); bc.y_chinh = mang(bc.y_chinh).filter((_x, i) => !boY.has(i)); bc.de_xuat = mang(bc.de_xuat).filter((_x, i) => !boDx.has(i)); buDu(bc, san);
  const cuoi = await vaBangSan(b, bc, san); await luu(b.id, { buoc: "cong", bao_cao: cuoi, nhap_ghep: { sua_cong: { lan: n0(b.nhap?.sua_cong?.lan) + 1, so: duong.length, ai: da.size } }, lan_moi: true, mo: true, ...phan(c) }); return "cong";
}
// ---------- BẢN THEO LUẬT: câu nào không qua kiểm thì bỏ đúng câu đó, không bao giờ rơi cả bản ----------
const XEM = "Số liệu của phần này nằm trong bảng bên trên.";
export function boCho(b: J, bc: J, duong: string[]): number {
  const y = new Set<number>(), dx = new Set<number>(), nl = new Set<number>(), gc = new Set<number>(); let n = 0;
  for (const d of new Set(duong)) { const q = d.split("."), k = q[1]; if (!q[0]) continue; n++;
    if (q[0] === "nhan" && k && bc.nhan?.[k]) { const a = mang(bc.nhan[k]); let i = q[2] != null ? +q[2] : a.reduce((v, s, j) => (/đội sale/i.test(String(s)) ? j : v), a.length - 1); if (!(i >= 0 && i < a.length)) i = a.length - 1; a[i] = ""; if (q[2] == null && /đội sale/i.test(String(bc.ket?.[k])) && !a.some((s) => /đội sale/i.test(String(s)))) bc.ket[k] = XEM; bc.nhan[k] = a; }
    else if (q[0] === "ket" && k) bc.ket[k] = XEM; else if (q[0] === "y_chinh") y.add(+k); else if (q[0] === "de_xuat") dx.add(+k); else if (q[0] === "nhin_lai") nl.add(+k); else if (q[0] === "ghi_chu") gc.add(+k);
    else if (q[0] === "tieu_de") bc.tieu_de = b.kieu === "tuan" ? `Báo cáo tuần của khu vực, tới ngày ${ddmm(b.ngay)}` : `Báo cáo khu vực ngày ${ddmm(b.ngay)}`; else if (q[0] === "mot_cau") bc.mot_cau = "Số liệu chi tiết của từng phần nằm trong các bảng bên dưới."; }
  for (const k of Object.keys(bc.nhan || {})) { bc.nhan[k] = mang(bc.nhan[k]).filter(Boolean); if (!bc.nhan[k].length) bc.nhan[k] = [XEM]; }
  const loc = (a: unknown, s: Set<number>) => mang(a).filter((_x, i) => !s.has(i)); bc.y_chinh = loc(bc.y_chinh, y); bc.de_xuat = loc(bc.de_xuat, dx); bc.nhin_lai = loc(bc.nhin_lai, nl); bc.ghi_chu = loc(bc.ghi_chu, gc);
  for (const t of Y_CHUNG) if (bc.y_chinh.length < 5 && !bc.y_chinh.includes(t)) bc.y_chinh.push(t); return n;
}
export async function luatSach(b: J, ly?: string | null): Promise<J> {
  const bc = baiLuat2(b, ly); for (let i = 0; i < 6; i++) { const l = await kiemMay(b, bc); if (!l.length || !boCho(b, bc, l.map((x) => String(x.duong || "")))) break; } return bc;
}
