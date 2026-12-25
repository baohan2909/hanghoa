// NEW - 3.250.0: báo cáo khu vực mẫu 3 — đổi gói số của máy chủ (_fn_b3) thành số dùng để vẽ. Mọi doanh thu là bán tại cửa hàng (hàng chính + hàng sale).
import { ddmm, congNgay, sum, tr } from './khung.js';

const THU = ['Chủ nhật', 'thứ Hai', 'thứ Ba', 'thứ Tư', 'thứ Năm', 'thứ Sáu', 'thứ Bảy'];
export const TEN_KV = { MB: 'Miền Bắc', TTN: 'Trung Tây Nguyên', HCM: 'TP.HCM', DNB: 'Đông Nam Bộ', TNB: 'Tây Nam Bộ', TAT: 'Toàn hệ thống' };
const KY = ['t11', 'tb7', 'truoc', 'n7', 'hom', 'nay'];

// tên cửa hàng dài: bỏ đuôi "(CH)"; nơi có mã tỉnh ba chữ giữ phần đầu (HPG Hải Phòng 2), điểm bán đánh số theo tỉnh thì lấy tên địa điểm (Đồng Nai 03 - Nhơn Trạch → Nhơn Trạch)
const gonCh = (t) => { t = String(t || '').replace(/\s*\((CH|DB)\)$/i, ''); const [a, b] = t.split(/\s*-\s+/); return !b || !/[A-Za-zÀ-ỹ]{2}/.test(b) ? t : /^[A-ZĐ]{3} /.test(a) ? (t.length > 19 ? a : t) : b; };
function thayTen(o, m) { if (Array.isArray(o)) return o.map((x) => (typeof x === 'string' ? m.get(x) || x : thayTen(x, m))); if (o && typeof o === 'object') { const r = {}; for (const k in o) r[k] = typeof o[k] === 'string' ? m.get(o[k]) || o[k] : thayTen(o[k], m); return r; } return o; }

export function dungSo(goi, kieu) {
  const doi = new Map(), dem = {}; for (const x of goi.ch?.ch || []) { const g = gonCh(x.ten); dem[g] = (dem[g] || 0) + 1; } for (const x of goi.ch?.ch || []) { const g = gonCh(x.ten); if (g !== x.ten && dem[g] === 1) doi.set(x.ten, g); } if (doi.size) goi = thayTen(goi, doi);
  const NGAY = kieu === 'ngay', D = goi.ngay, nam = D.slice(0, 4), kv = goi.kv, TAT = kv === 'TAT', them = goi.them || {};
  const d0 = (n) => ddmm(congNgay(D, n)), G = them.bang || {}, P = NGAY ? 'nay' : 'n7', T7 = NGAY ? 'tb7' : 'truoc';
  const khoang = (a, b) => { const x = d0(a), y = d0(b); return x.slice(3) === y.slice(3) ? `${x.slice(0, 2)}–${y}` : `${x}–${y}`; };
  const nhan = { t11: 'Tháng 11', tb7: khoang(-7, -1), truoc: khoang(-13, -7), n7: khoang(-6, 0), hom: d0(-1), nay: d0(0) };
  const bk = goi.ch || {}, sale = goi.sale || {}, mo = Object.fromEntries((sale.ch || []).map((x) => [x.ma, x]));
  const ch = (bk.ch || []).map((x) => {
    const m = x.ma, n11 = (them.n11 || {})[m], hs = n11 && n11 < 30 ? 30 / n11 : 1, q = {}, n = {};
    for (const k of KY) {
      const a = them.ch?.[m]?.[k] || {}, b = them.ns?.[m]?.[k] || {}, h = k === 't11' ? hs : 1;
      q[k] = { c: (a.c || 0) * h, s: (a.s || 0) * h, d: (a.d || 0) * h, sl: (a.sl || 0) * h, goc: (a.c || 0) + (a.s || 0) }; q[k].dt = q[k].c + q[k].s; n[k] = { nq: (b.nq || 0) * h, gq: (b.gq || 0) * h };
    }
    // khac = đang có đợt sale ghi doanh thu riêng: không đánh giá theo số bán tại cửa hàng
    return { ma: m, ten: x.ten, kv: x.kv, q, n, moi: hs !== 1 ? n11 : 0, khac: NGAY ? (x.dt_doi || 0) > 0 : (x.doi7 || 0) > 0, mo: mo[m] || null };
  });
  const dt = (x, k = P) => x.q[k].dt, moi = (x, k = P) => (x.n[k].gq > 0 ? x.q[k].dt / x.n[k].gq : null);   // doanh thu mỗi giờ công
  const tang = (v) => v.filter((x) => dt(x) > dt(x, 't11')).length;
  const goc = (v, k) => sum(v, (x) => x.q[k].goc), nsT = (v, k, f) => sum(v, (x) => them.ns?.[x.ma]?.[k]?.[f]);
  return {
    goi, kieu, NGAY, TAT, D, kv, P, T7, G, nhan, ch, dt, moi, tang, goc, nsT, them, sale, khoang, d0,
    A: G[P]?.tong || {}, B: G.t11?.tong || {}, v_mo: ch.filter((x) => x.mo), v_ch: ch.filter((x) => !x.mo),
    tenKv: TEN_KV[kv] || goi.ten_kv || kv, noi: TAT ? 'hệ thống' : 'khu vực', cua: TAT ? 'toàn hệ thống' : 'khu vực',
    ghi: them.ghi || {}, moiNgay: NGAY ? '' : ' mỗi ngày', kyTen: NGAY ? `Ngày ${nhan.nay}` : '7 ngày qua',
    ngayChu: NGAY ? `${THU[new Date(D + 'T12:00:00Z').getUTCDay()]} ${ddmm(D)}/${nam}` : `tuần ${nhan.n7}/${nam}`, tr,
  };
}
