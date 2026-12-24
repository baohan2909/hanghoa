// NS FLOW — Edge Function pt-bcai-sau và pt-bcai · DÒ BẰNG CHỨNG của bước điều tra: từng con số phải có trong đúng lần tra cứu đã ghi (SQL 412)
// Thuần hàm, không gọi mạng: chạy thử được bằng node.
import { kiemSo, lapKho, mang } from "./pt-bcai-so.ts";
import type { SuThat } from "./pt-bcai-su-that.ts";
type J = Record<string, any>;   // eslint-disable-line @typescript-eslint/no-explicit-any
export const boNguon = (x: unknown) => String(x ?? "").replace(/\s*[([](?:theo |xem |nguồn:? ?)?(?:(?:S|tc)\d+(?:\s*[,;và]+\s*)?)+[)\]]/giu, "").replace(/\b(?:S|tc)\d+\b(?:\s*(?:ghi rõ|ghi|nói))?:?\s*/gu, "").replace(/\s*\(?\bDOISALE\d+\b\)?/gu, "").trim();   // mã đội sale không vào câu chữ: gọi đội theo nơi đứng
export function xetPhatHien(n: J | undefined, tc: J[], st: SuThat[], goi: J): { ds: J[]; loi: string[]; hong: number; tong: number } {
  const loi: string[] = []; let hongN = 0, tong = 0; if (!n) return { ds: [], loi, hong: 0, tong: 0 }; const K = lapKho({ ...goi, tra_cuu: tc }), coTc = new Set(tc.map((x) => String(x.id)));
  const ds = mang(n.phat_hien).map((x, i) => {
    const t = `phát hiện ${i + 1}`; if (!x?.luan_diem) loi.push(`${t} thiếu luan_diem`);
    const bc = mang(x?.bang_chung).map((y, k) => {
      if (typeof y === "string") y = { chu: y, nguon: "", loai: "tuong_quan" }; const c = boNguon(y.chu), s = String(y.nguon || "").match(/tc\d+|S\d+/)?.[0] || ""; let h = "";
      if (!c) h = "trống"; else if (!s || (s[0] === "t" ? !coTc.has(s) : !st.some((q) => q.id === s))) h = `ghi nguồn "${y.nguon || ""}" không có`;
      else if (s[0] === "t") { const q = tc.find((z) => z.id === s); if (q?.kq?.loi) h = `${s} tra cứu bị lỗi, không có số`; else { const g = kiemSo({ tieu_de: "", mot_cau: "", tom_tat: [{ chu: c }], phan: [], viec: [] }, goi, K, new Set([s, "goi"])); if (g.loi.length) h = `số ${g.loi.slice(0, 3).map((z) => z.so).join(", ")} không khớp ${s}`; } }
      tong++; if (h) { hongN++; loi.push(`${t} bằng chứng ${k + 1}: ${h}`); } return { chu: c, nguon: s, loai: ["chac", "tuong_quan", "uoc_tinh"].includes(y.loai) ? y.loai : "tuong_quan", hong: h };
    });
    return { luan_diem: boNguon(x?.luan_diem), bang_chung: bc, phan_bac: mang(x?.phan_bac).map(boNguon).filter(Boolean), tin: x?.tin || "vua", quyet_dinh: boNguon(x?.quyet_dinh) };
  }).filter((x) => x.luan_diem && x.bang_chung.length);
  if (!ds.length) loi.push("phat_hien phải là một mảng các đối tượng, không phải chuỗi"); return { ds, loi, hong: hongN, tong };
}
// bằng chứng đã dò đúng → dòng mới trong bảng sự thật
export function ghepPhatHien(ds: J[], st: SuThat[]): { ph: J[]; st2: SuThat[] } {
  const st2 = [...st], ph = ds.map((x) => ({ ...x, bang_chung: x.bang_chung.filter((y: J) => !y.hong) })).filter((x) => x.bang_chung.length);
  ph.forEach((x) => x.bang_chung.forEach((y: J) => { if (y.nguon[0] !== "t") return; const id = "S" + (st2.length + 1); st2.push({ id, nhom: "Điều tra thêm", loai: y.loai, tc: y.nguon, chu: /[.!?]$/.test(y.chu) ? y.chu : y.chu + "." }); y.ma = id; })); return { ph, st2 };
}
// điều tra làm trên số tạm: tra cứu đã chạy lại trên số chốt, dò lại từng câu; mã sự thật cũ dò theo chữ đầu dòng; câu nào không còn khớp thì bỏ
export function doiSoChot(d: J, tc: J[], st: SuThat[], goi: J): { ds: J[]; loi: string[] } {
  const cu = new Map<string, string>(mang(d.st).map((x) => [x.id, x.dau])), ph = mang(d.phat_hien).map((x) => ({ ...x, bang_chung: mang(x.bang_chung).filter((y) => !y.hong).map((y) => (y.nguon?.[0] === "S" ? { ...y, nguon: st.find((q) => q.chu.startsWith(cu.get(y.nguon) || "?"))?.id || "S0" } : y)) })), r = xetPhatHien({ phat_hien: ph }, tc, st, goi); return { ds: r.ds, loi: r.loi };
}
