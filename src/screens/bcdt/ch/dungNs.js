// NEW - 3.253.0, 3.254.0: tải số bổ sung cho bảng cửa hàng, chỉ khi bảng có bật cột cần tới. a: { tu, den, tu0, den0, kv, nhom, chon } (kv nhận nhiều mã "HCM,MB")
//   useNs: nhân sự, giờ công từng cửa hàng (fn_bc_ns, SQL 452) · useT11: mốc tháng 11 (fn_bc_ch_t11, SQL 453) · useNguoi: người đã làm ở từng cửa hàng (fn_bc_ns_nguoi, SQL 453; tên và ảnh do máy chủ quyết theo quyền)
import { useEffect, useState } from 'react';
import { sb } from '../../../lib/supabase.js';
import { thongBao } from '../chung.js';

function useGoi(bat, fn, args, khoaGoc, doi) {
  const khoa = bat ? khoaGoc : '', [st, setSt] = useState({ khoa: '', m: null, loi: '' });
  useEffect(() => {
    if (!khoa || st.khoa === khoa) return undefined;
    let con = true; const loi = (e) => { if (con) setSt({ khoa, m: null, loi: thongBao(e) }); };
    sb.rpc(fn, args).then(({ data, error }) => { if (error) loi(error); else if (con) setSt({ khoa, m: doi(data), loi: '' }); }, loi);
    return () => { con = false; };
  }, [khoa]);   // eslint-disable-line react-hooks/exhaustive-deps
  if (!khoa) return { m: null, loi: '', dang: false };
  return st.khoa === khoa ? { m: st.m, loi: st.loi, dang: false } : { m: null, loi: '', dang: true };
}
const loc = (a) => ({ p_kv: a.kv || '', p_nhom: a.nhom || '', p_ch: a.chon || '' });

export const useNs = (bat, token, a, lan = 0) => useGoi(bat && !!a.tu && !!a.den, 'fn_bc_ns', { p_token: token, p_tu: a.tu, p_den: a.den, p_tu0: a.tu0 || null, p_den0: a.den0 || null, ...loc(a) },
  [a.tu, a.den, a.tu0, a.den0, a.kv, a.nhom, a.chon, lan].join('|'), (d) => new Map((d?.ch || []).map((c) => [c[0], c])));

export const useT11 = (bat, token, a, lan = 0) => useGoi(bat, 'fn_bc_ch_t11', { p_token: token, ...loc(a) }, ['t', a.kv, a.nhom, a.chon, lan].join('|'),
  (d) => { const m = new Map(); (d?.ch || []).forEach(([ma, k, dt, , so]) => m.set(ma, { ...(m.get(ma) || {}), [k]: dt, n: so })); return m; });

// m = { xem (được xem tên, ảnh), ch: Map(mã cửa hàng → [{ ma_nv, ten, anh, chuc_vu, nq, gq, nd, gd }]) }
export const useNguoi = (bat, token, a, lan = 0) => useGoi(bat && !!a.tu && !!a.den, 'fn_bc_ns_nguoi', { p_token: token, p_tu: a.tu, p_den: a.den, ...loc(a) }, ['n', a.tu, a.den, a.kv, a.nhom, a.chon, lan].join('|'), (d) => {
  const ch = new Map(), goc = d?.anh_goc || '';
  (d?.ch || []).forEach(([ma, m, nq, gq, nd, gd]) => { const x = d.nv?.[m] || {}; if (!ch.has(ma)) ch.set(ma, []); ch.get(ma).push({ ma_nv: m, ten: x.t || m, chuc_vu: x.cv, anh: x.a ? (x.a.startsWith('http') ? x.a : goc + x.a) : null, nq, gq: Number(gq), nd, gd: Number(gd) }); });
  return { xem: !!d?.xem_ten, ch };
});
