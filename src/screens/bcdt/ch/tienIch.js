// NEW - 3.242.x: PHẦN 2 "HỆ THỐNG CỬA HÀNG" — gom số từ fn_bc_ch / fn_bc_ch_xh (SQL 395), hằng và định dạng dùng chung trong src/screens/bcdt/ch/*
// Kênh của phần này: CH (bán tại cửa hàng) + DS (đội sale đứng bán tại cửa hàng) — ONL_CH (TikTok của cửa hàng) chỉ xem, cột riêng, KHÔNG cộng vào doanh thu tại cửa hàng.
import { n0, fmt } from '../chung.js';

export const KENH_CHON = [['CH', 'Bán tại cửa hàng'], ['DS', 'Đội sale'], ['TAT', 'Cửa hàng + Đội sale']];   // NEW - 3.249.0: mặc định bán tại cửa hàng
export const kenhCua = (k) => (k === 'CH' ? ['CH'] : k === 'DS' ? ['DS'] : ['CH', 'DS']);
export const tenKenh = (k) => (KENH_CHON.find(([x]) => x === k) || KENH_CHON[0])[1];
export const NHOM_CHON = [['', 'Tất cả nhóm cửa hàng'], ['CHINH', 'Cửa hàng chính'], ['CH_CS', 'Chính + Sale'], ['SALE', 'Cửa hàng Sale']];
export const tenNhom = (k) => ({ CHINH: 'Cửa hàng chính', CH_CS: 'Chính + Sale', SALE: 'Cửa hàng Sale' }[k] || 'Chưa phân nhóm');

// số tiền trong bảng: triệu đồng (188,2 · 12 · 0,85)
export const tr = (v) => {
  const t = n0(v) / 1e6;
  if (!t) return '0';
  const le = Math.abs(t) >= 100 ? 0 : Math.abs(t) >= 1 ? 1 : 2;
  return t.toLocaleString('vi-VN', { minimumFractionDigits: le, maximumFractionDigits: le });
};
// nghìn đồng (giá trị đơn, giá bán TB): 632 · 1.154
export const ng = (v) => (v == null || !isFinite(v) ? '—' : fmt(Math.round(n0(v) / 1000)));
export const chia = (a, b) => (n0(b) ? n0(a) / n0(b) : null);
export const pt = (a, b) => (n0(b) ? (n0(a) / n0(b)) * 100 : null);
export const ptChu = (v, le = 1) => (v == null || !isFinite(v) ? '—' : fmt(v, le) + '%');
export const lech = (moi, cu) => (n0(cu) > 0 ? (n0(moi) / n0(cu) - 1) * 100 : null);
export const lop = (v, nguong = 0.5) => (v == null ? 'khong' : v > nguong ? 'len' : v < -nguong ? 'xuong' : 'bang');
export const lechChu = (v) => (v == null ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '±') + fmt(Math.abs(v), Math.abs(v) < 10 ? 1 : 0) + '%');

const z = () => ({ dt: 0, sl: 0, don: 0, bhc: 0, bhs: 0, nvc: 0, nvs: 0, sbhc: 0, sbhs: 0, snvc: 0, snvs: 0, pk: 0, spk: 0,
  dt0: 0, sl0: 0, don0: 0, dts0: 0, ch: 0, ds: 0, ch0: 0, ds0: 0, donCh: 0, donDs: 0, onl: 0, onlDon: 0, onl0: 0 });
export const cong = (a, b) => { for (const k of Object.keys(a)) if (typeof a[k] === 'number') a[k] += n0(b[k]); return a; };

// gom kỳ đang xem + kỳ trước theo cửa hàng (fn_bc_ch.ky / ky0), chỉ kênh đã chọn; CH / DS / TikTok tách riêng để xem
export function gopCuaHang(d, kenh) {
  const ks = kenhCua(kenh);
  const info = new Map((d?.ch || []).map(([ma, ten, kv, nhom, cd, bd, hd]) => [ma, { ma, ten, kv, nhom, cd, bat_dau: bd, hd }]));
  const m = new Map();
  const lay = (ma) => { if (!m.has(ma)) m.set(ma, { ...(info.get(ma) || { ma, ten: ma, kv: '' }), ...z() }); return m.get(ma); };
  info.forEach((_, ma) => lay(ma));
  for (const [ma, k, dt, sl, don, bhc, bhs, nvc, nvs, sbhc, sbhs, snvc, snvs, pk, spk] of d?.ky || []) {
    const o = lay(ma);
    if (k === 'ONL_CH') { o.onl += n0(dt); o.onlDon += n0(don); continue; }
    if (k === 'CH') { o.ch += n0(dt); o.donCh += n0(don); } else if (k === 'DS') { o.ds += n0(dt); o.donDs += n0(don); }
    if (!ks.includes(k)) continue;
    o.dt += n0(dt); o.sl += n0(sl); o.don += n0(don); o.bhc += n0(bhc); o.bhs += n0(bhs); o.nvc += n0(nvc); o.nvs += n0(nvs);
    o.sbhc += n0(sbhc); o.sbhs += n0(sbhs); o.snvc += n0(snvc); o.snvs += n0(snvs); o.pk += n0(pk); o.spk += n0(spk);
  }
  for (const [ma, k, dt, sl, don, dts] of d?.ky0 || []) {
    const o = lay(ma);
    if (k === 'ONL_CH') { o.onl0 += n0(dt); continue; }
    if (k === 'CH') o.ch0 += n0(dt); else if (k === 'DS') o.ds0 += n0(dt);
    if (!ks.includes(k)) continue;
    o.dt0 += n0(dt); o.sl0 += n0(sl); o.don0 += n0(don); o.dts0 += n0(dts);
  }
  return [...m.values()];
}
export const tongCua = (ds) => ds.reduce((a, b) => cong(a, b), z());

// gom theo khu vực (giữ thứ tự KV_THU_TU), mỗi khu vực có danh sách cửa hàng
export function theoKv(ds, thuTu) {
  const m = new Map();
  for (const c of ds) {
    if (!m.has(c.kv)) m.set(c.kv, { kv: c.kv, ds: [], t: z(), so: 0 });
    const g = m.get(c.kv); g.ds.push(c); cong(g.t, c); if (c.hd !== false) g.so += 1;
  }
  return [...m.values()].sort((a, b) => thuTu.indexOf(a.kv) - thuTu.indexOf(b.kv));
}

// theo ngày cho kênh đã chọn: [{ ngay, dt, don, sl, bhc, bhs, nvc, nvs, pk, ch, ds, onl }]
export function theoNgay(d, kenh, dsNgayKy) {
  const ks = kenhCua(kenh);
  const m = new Map(dsNgayKy.map((x) => [x, { ngay: x, dt: 0, don: 0, sl: 0, bhc: 0, bhs: 0, nvc: 0, nvs: 0, pk: 0, ch: 0, ds: 0, onl: 0 }]));
  for (const [ngay, k, dt, sl, don, bhc, bhs, nvc, nvs, pk] of d?.nt || []) {
    const o = m.get(String(ngay).slice(0, 10)); if (!o) continue;
    if (k === 'ONL_CH') { o.onl += n0(dt); continue; }
    if (k === 'CH') o.ch += n0(dt); else if (k === 'DS') o.ds += n0(dt);
    if (!ks.includes(k)) continue;
    o.dt += n0(dt); o.sl += n0(sl); o.don += n0(don); o.bhc += n0(bhc); o.bhs += n0(bhs); o.nvc += n0(nvc); o.nvs += n0(nvs); o.pk += n0(pk);
  }
  return [...m.values()];
}
// cửa hàng × ngày cho kênh đã chọn: Map(ma → Float64Array(n) doanh thu)
export function cuaHangNgay(d, kenh, n) {
  const ks = kenhCua(kenh);
  const m = new Map();
  for (const [i, ma, k, dt] of d?.nc || []) {
    if (!ks.includes(k)) continue;
    if (!m.has(ma)) m.set(ma, new Float64Array(n));
    const a = m.get(ma); if (i >= 0 && i < n) a[i] += n0(dt);
  }
  return m;
}

// sắp xếp theo khoá; chuỗi so tiếng Việt
export function sapXep(ds, k, tang, lay = (r, kk) => r[kk]) {
  const a = [...ds];
  a.sort((x, y) => {
    const u = lay(x, k), v = lay(y, k);
    if (typeof u === 'string' || typeof v === 'string') return (tang ? 1 : -1) * String(u ?? '').localeCompare(String(v ?? ''), 'vi');
    const p = u == null || !isFinite(u) ? -Infinity : u, q = v == null || !isFinite(v) ? -Infinity : v;
    return tang ? p - q : q - p;
  });
  return a;
}
// mức điểm sức khỏe (như fn_pt_sk_bang)
export const MUC_SK = [['tot', 'Tốt', 80, '#2FB36B'], ['on', 'Ổn', 65, '#3FB6A8'], ['theo_doi', 'Theo dõi', 50, '#CBA45A'], ['chu_y', 'Chú ý', 35, '#F2A01E'], ['nguy', 'Nguy cơ', -1, '#E5484D']];
export const mucSk = (d) => (d == null ? null : MUC_SK.find(([, , nguong]) => n0(d) >= nguong) || MUC_SK[MUC_SK.length - 1]);
