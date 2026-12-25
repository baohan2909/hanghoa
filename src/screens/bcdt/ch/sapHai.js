// NEW - 3.254.0: sắp xếp hai cột cùng lúc, dùng cho bảng trên màn và bản in. sx = [{ k, tang }, { k, tang } | null]
//   k: 'kv' khu vực · 'mo' loại cửa hàng (đang / chưa triển khai sale) · 'ten' tên cửa hàng · còn lại là khóa cột trong cotCh.js.
//   Ưu tiên 1 là khu vực hoặc loại cửa hàng thì bảng chia nhóm, mỗi nhóm có dòng tổng.
import { KV_TEN, KV_THU_TU } from '../chung.js';
import { TEN } from '../ten.js';
import { congDs } from './cotCh.js';

export const LOAI_CH = [['CD', 'Đang triển khai sale'], ['KCD', 'Chưa triển khai sale']];
export const tenLoai = (k) => (LOAI_CH.find(([x]) => x === k) || ['', ''])[1];
export const SX_THEM = { kv: TEN.kv, mo: 'Loại cửa hàng', ten: 'Tên cửa hàng' };
export const laNhom = (k) => k === 'kv' || k === 'mo';
export const chuChieu = (k, tang) => (k === 'ten' ? (tang ? 'A đến Z' : 'Z đến A') : k === 'kv' ? (tang ? 'Bắc vào Nam' : 'Nam ra Bắc') : k === 'mo' ? (tang ? 'chưa sale trước' : 'đang sale trước') : k === 'hq' ? (tang ? 'kém đến tốt' : 'tốt đến kém') : tang ? 'thấp đến cao' : 'cao đến thấp');
export const chieuDau = (k) => k === 'ten' || k === 'kv';   // chiều mặc định khi mới chọn

const layGoc = (r, k) => (k === 'kv' ? KV_THU_TU.indexOf(r.kv) : k === 'mo' ? (r.mo ? 1 : 0) : k === 'ten' ? r.ten : undefined);
export function xepHai(ds, sx, lay) {
  const kh = (sx || []).filter(Boolean), g = (r, k) => (k === 'kv' || k === 'mo' || k === 'ten' ? layGoc(r, k) : lay(r, k));
  return [...ds].sort((a, b) => {
    for (const { k, tang } of kh) {
      const u = g(a, k), v = g(b, k); let s;
      if (typeof u === 'string' || typeof v === 'string') s = String(u ?? '').localeCompare(String(v ?? ''), 'vi', { numeric: true });
      else { const p = u == null || !isFinite(u) ? null : u, q = v == null || !isFinite(v) ? null : v; if (p == null || q == null) { if (p === q) continue; return p == null ? 1 : -1; } s = p - q; }   // ô trống luôn xuống cuối
      if (s) return tang ? s : -s;
    }
    return String(a.ten || '').localeCompare(String(b.ten || ''), 'vi', { numeric: true });
  });
}
// → [{ k, ten, kv, ds, tong }]; không chia nhóm thì một nhóm ten = ''
export function chiaNhom(ds, sx, lay, n, n0d) {
  const a = xepHai(ds, sx, lay), k = sx?.[0]?.k; if (!laNhom(k)) return [{ k: '', ten: '', ds: a }];
  const m = new Map(); a.forEach((r) => { const x = k === 'kv' ? r.kv : r.mo ? 'CD' : 'KCD'; if (!m.has(x)) m.set(x, []); m.get(x).push(r); });
  return [...m].map(([x, d]) => ({ k: x, kv: k === 'kv' ? x : '', ten: k === 'kv' ? KV_TEN[x] || x || 'Chưa rõ khu vực' : tenLoai(x), ds: d, tong: congDs(d, n, n0d) }));
}
