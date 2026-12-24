// NEW - 3.242.x: HỒ SƠ CỬA HÀNG DÙNG CHUNG — hàm riêng (SQL 395b · fn_bc_hs)
import { useMemo, useState } from 'react';
import { fmt, n0, dsNgay } from '../chung.js';

// tiền: triệu đồng ("19,9 tr") · nghìn đồng cho ô bảng ("16.300") · "632k" cho giá trị đơn / giá bán
export const tr = (d, le = 1) => (d == null || !isFinite(Number(d)) ? '—' : fmt(n0(d) / 1e6, le) + ' tr');
export const nghin = (d) => (d == null || !isFinite(Number(d)) ? '—' : fmt(Math.round(n0(d) / 1000)) + 'k');
export const ng = (d) => (d == null || !isFinite(Number(d)) ? '—' : fmt(Math.round(n0(d) / 1000)));
export const chia = (a, b) => (n0(b) > 0 ? n0(a) / n0(b) : null);
export const ptSo = (a, b) => (a == null || b == null || !(n0(b) > 0) ? null : (n0(a) / n0(b) - 1) * 100);
export const ptChu = (v) => {
  if (v == null || !isFinite(v)) return '—';
  if (v > 999) return '> +999%';
  const a = Math.abs(v);
  return (v > 0.05 ? '+' : v < -0.05 ? '−' : '±') + fmt(a, a < 10 ? 1 : 0) + '%';
};
export const lopPt = (v, nguong = 1) => (v == null ? 'xam' : v >= nguong ? 'tang' : v <= -nguong ? 'giam' : 'xam');
export const diemChu = (v) => (v == null || !isFinite(v) ? '—' : (v > 0.05 ? '+' : v < -0.05 ? '−' : '±') + fmt(Math.abs(v), 1) + ' điểm');
export const tyLe = (a, b, le = 1) => (n0(b) > 0 ? fmt((n0(a) / n0(b)) * 100, le) + '%' : '—');
export const thuTV = (iso) => ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][new Date(iso + 'T12:00:00Z').getUTCDay()];
export const NG_TEN = { BH: 'Mũ bảo hiểm', NV: 'Nón vải', PK: 'Phụ kiện' };
export const TT_PHIEU = { MOI: 'Chờ phòng ban xử lý', PB_XONG: 'Phòng ban đã xử lý, chờ cửa hàng xác nhận', HOAN_TAT: 'Hoàn tất', HUY: 'Đã huỷ' };
export const MUC_PHIEU = { 1: ['Khẩn cấp', 'do'], 2: ['Quan trọng', 'cam'], 3: ['Cần thiết', 'xam'] };
export const LOAI_TT = { CH: 'Cửa hàng', DOISALE: 'Đội sale', KENH: 'Kênh công ty', KOL: 'KOL' };

// gộp mảng ngày của máy chủ → mỗi ngày 1 dòng (đủ mọi ngày trong kỳ, ngày không bán = 0)
//   ngay: [ngay, kenh, dt, sl, don, dt_bh, dt_nv, dt_sale, dt_pk, sl_bh, sl_nv]
const O = () => ({ dt: 0, sl: 0, don: 0, bh: 0, nv: 0, sale: 0, pk: 0, sbh: 0, snv: 0 });
const cong = (a, r) => { a.dt += n0(r[2]); a.sl += n0(r[3]); a.don += n0(r[4]); a.bh += n0(r[5]); a.nv += n0(r[6]); a.sale += n0(r[7]); a.pk += n0(r[8]); a.sbh += n0(r[9]); a.snv += n0(r[10]); };
export function gopNgay(d) {
  if (!d) return { ds: [], T: { ch: O(), ds: O(), tt: O(), cua: O() } };
  const m = new Map(dsNgay(d.tu, d.den).map((x) => [x, { ngay: x, ch: O(), ds: O(), tt: O() }]));
  for (const r of d.ngay || []) {
    const x = m.get(String(r[0]).slice(0, 10)); if (!x) continue;
    cong(r[1] === 'CH' ? x.ch : r[1] === 'DS' ? x.ds : x.tt, r);
  }
  const ds = [...m.values()].map((x) => {
    const cua = O(); for (const k of Object.keys(cua)) cua[k] = x.ch[k] + x.ds[k];
    return { ...x, cua };
  });
  const T = { ch: O(), ds: O(), tt: O(), cua: O() };
  for (const x of ds) for (const g of ['ch', 'ds', 'tt', 'cua']) for (const k of Object.keys(T[g])) T[g][k] += x[g][k];
  return { ds, T };
}
// kỳ trước: ky0 [kenh, dt, sl, don, dt_sale, dt_pk, sl_bh, sl_nv] → cửa hàng (CH + DS) + TikTok
export function gopKy0(d) {
  const z = () => ({ dt: 0, sl: 0, don: 0, sale: 0, pk: 0, sbh: 0, snv: 0 });
  const o = { cua: z(), tt: z() };
  for (const r of d?.ky0 || []) {
    const x = r[0] === 'ONL_CH' ? o.tt : o.cua;
    x.dt += n0(r[1]); x.sl += n0(r[2]); x.don += n0(r[3]); x.sale += n0(r[4]); x.pk += n0(r[5]); x.sbh += n0(r[6]); x.snv += n0(r[7]);
  }
  return o;
}

// sắp xếp bảng: bấm tiêu đề lần 1 giảm dần (số) / tăng dần (chữ), lần 2 đảo chiều
export function useSx(ds, k0, tang0 = false) {
  const [sx, setSx] = useState({ k: k0, tang: tang0 });
  const kq = useMemo(() => {
    if (!sx.k) return ds;
    const lay = (r) => (typeof sx.k === 'function' ? sx.k(r) : r[sx.k]);
    return [...ds].sort((x, y) => {
      const p = lay(x), q = lay(y);
      if (p == null && q == null) return 0;
      if (p == null) return 1;
      if (q == null) return -1;
      const r = typeof p === 'string' ? p.localeCompare(q, 'vi') : p - q;
      return sx.tang ? r : -r;
    });
  }, [ds, sx]);
  const bam = (k, chu = false) => setSx((s) => (s.k === k ? { k, tang: !s.tang } : { k, tang: chu }));
  return { ds: kq, sx, bam };
}
