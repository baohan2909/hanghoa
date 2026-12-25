// NEW - 3.253.0: tải nhân sự, giờ công từng cửa hàng (fn_bc_ns, SQL 452), chỉ khi bảng có bật cột cần tới. a: { tu, den, tu0, den0, kv, nhom, chon }
import { useEffect, useState } from 'react';
import { sb } from '../../../lib/supabase.js';
import { thongBao } from '../chung.js';

export function useNs(bat, token, a, lan = 0) {
  const [st, setSt] = useState({ khoa: '', m: null, loi: '' }), khoa = bat && a.tu && a.den ? [a.tu, a.den, a.tu0, a.den0, a.kv, a.nhom, a.chon, lan].join('|') : '';
  useEffect(() => {
    if (!khoa || st.khoa === khoa) return undefined;
    let con = true;
    sb.rpc('fn_bc_ns', { p_token: token, p_tu: a.tu, p_den: a.den, p_tu0: a.tu0 || null, p_den0: a.den0 || null, p_kv: a.kv || '', p_nhom: a.nhom || '', p_ch: a.chon || '' }).then(
      ({ data, error }) => { if (con) setSt({ khoa, m: error ? null : new Map((data?.ch || []).map((c) => [c[0], c])), loi: error ? thongBao(error) : '' }); },
      (e) => { if (con) setSt({ khoa, m: null, loi: thongBao(e) }); });
    return () => { con = false; };
  }, [khoa]);   // eslint-disable-line react-hooks/exhaustive-deps
  if (!bat) return { m: null, loi: '', dang: false };
  return st.khoa === khoa ? { m: st.m, loi: st.loi, dang: false } : { m: null, loi: '', dang: true };
}
