// NEW - 3.240.0: PHÂN TÍCH KHU VỰC — hàm dùng chung cho mọi thẻ (src/screens/pthcm/*)
// Quy ước: mọi RPC của phân hệ có tiền tố fn_pt_ (SQL 383+), luôn truyền p_token; tiền tính bằng đồng (thành tiền).
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { sb } from '../../lib/supabase.js';
import { laMatMang } from '../../lib/mang.js';

export const n0 = (v) => Number(v) || 0;
export const fmt = (v, le = 0) => (v == null || !isFinite(Number(v)) ? '—'
  : Number(v).toLocaleString('vi-VN', { minimumFractionDigits: le, maximumFractionDigits: le }));
// tiền: 1.234.567 đ -> "1,23 tr" (triệu) / "1,2 tỷ"
export const trieu = (d, le = 1) => (d == null ? '—' : fmt(n0(d) / 1e6, le));
export const tienNgan = (d) => (d == null ? '—' : Math.abs(n0(d)) >= 1e9 ? fmt(n0(d) / 1e9, 2) + ' tỷ' : Math.abs(n0(d)) >= 1e6 ? fmt(n0(d) / 1e6, 1) + ' tr' : fmt(n0(d) / 1e3, 0) + 'k');
export const tienDu = (d) => (d == null ? '—' : fmt(Math.round(n0(d))) + ' đ');
export const tyLe = (a, b) => (n0(b) > 0 ? (n0(a) / n0(b) - 1) * 100 : null);
export const ptLech = (a, b) => { const v = tyLe(a, b); return v == null ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '±') + fmt(Math.abs(v), Math.abs(v) < 10 ? 1 : 0) + '%'; };
export const ptPhan = (a, b) => (n0(b) > 0 ? fmt((n0(a) / n0(b)) * 100, 1) + '%' : '—');
export const ngayVN = (iso) => (iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : '');
export const ddmm = (iso) => (iso ? String(iso).slice(8, 10) + '/' + String(iso).slice(5, 7) : '');
export const isoNgay = (d = new Date()) => new Date(d.getTime() + 7 * 3600000).toISOString().slice(0, 10);
export const congNgay = (iso, n) => { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const soNgay = (tu, den) => Math.round((new Date(den + 'T12:00:00Z') - new Date(tu + 'T12:00:00Z')) / 864e5) + 1;
export const THU = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
export const thuCua = (iso) => THU[new Date(iso + 'T12:00:00Z').getUTCDay()];
export const dsNgay = (tu, den) => { const a = []; for (let d = tu; d <= den; d = congNgay(d, 1)) a.push(d); return a; };

// màu dùng chung (design system Nón Sơn)
export const MAU = {
  tealDam: '#1E5F63', teal: '#3FB6A8', vang: '#CBA45A', hong: '#D6006C', xanh: '#2FB36B', do: '#E5484D', cam: '#F2A01E',
  xam: '#8C9BAB', xamNhat: '#E6E9EC', chu: '#14213A', chu2: '#5B6573',
  // ba nguồn doanh thu tại cửa hàng, dùng thống nhất ở mọi trang và PDF. Đội sale giữ xanh ngọc vì vàng #CBA45A đã là màu của mức so sánh (đường trung bình)
  cuaHang: '#1E5F63', doiSale: '#3FB6A8', tiktok: '#C8642B',
  bhC: '#1E5F63', bhS: '#3FB6A8', nvC: '#B07D2B', nvS: '#CBA45A', pk: '#8C9BAB',
};
export const NHOM_CH = { SALE: 'Cửa hàng Sale', CHINH: 'Cửa hàng chính', CH_CS: 'Cửa hàng: Chính + Sale' };

// NEW - SQL 399: 5 khu vực mới (MB = Khu vực Hà Nội + Khu vực Bắc Trung Bộ) — app gửi mã mới cho p_kv
// máy chủ vẫn nhận tên cũ; báo cáo / sự kiện cũ lưu theo tên ngắn cũ ('Hồ Chí Minh') hoặc 'Miền Bắc'
// NEW - SQL 444: TAT = Toàn hệ thống (gộp 5 khu vực), chỉ tài khoản được xem đủ 5 khu vực
export const KV_TEN = { MB: 'Miền Bắc', TTN: 'Trung Tây Nguyên', HCM: 'TP.HCM', DNB: 'Đông Nam Bộ', TNB: 'Tây Nam Bộ', TAT: 'Toàn hệ thống' };
export const KV_MAU = { MB: '#E5484D', TTN: '#CBA45A', HCM: '#D6006C', DNB: '#4D8FD6', TNB: '#2FB36B' };   // cùng màu với Báo cáo doanh thu
const KV_CU = {
  'Hồ Chí Minh': 'HCM', 'Khu vực Hồ Chí Minh': 'HCM', 'TP.HCM': 'HCM', 'Hà Nội': 'MB', 'Bắc Trung Bộ': 'MB', 'Miền Bắc': 'MB',
  'Khu vực Hà Nội': 'MB', 'Khu vực Bắc Trung Bộ': 'MB', 'Trung Tây Nguyên': 'TTN', 'Khu vực Trung Tây Nguyên': 'TTN',
  'Đông Nam Bộ': 'DNB', 'Khu vực Đông Nam Bộ': 'DNB', 'Tây Nam Bộ': 'TNB', 'Khu vực Tây Nam Bộ': 'TNB', 'Toàn hệ thống': 'TAT',
};
// tên cũ / mã -> mã mới ('' nếu không nhận ra)
export const kvMa = (v) => (KV_TEN[v] ? v : KV_CU[v] || '');
// tên hiển thị: mã mới hoặc tên lưu cũ -> 'TP.HCM', 'Miền Bắc'…; tên gốc khác giữ nguyên ('Hà Nội' vẫn là 'Hà Nội')
export const kvTen = (v) => (KV_TEN[v] || (v === 'Hồ Chí Minh' ? 'TP.HCM' : v || ''));

// NEW - SQL 444: xem Toàn hệ thống thì tên khu vực đi kèm từng cửa hàng; khung đặt bảng tra { mã cửa hàng: mã khu vực }, xem một khu vực thì null
let KV_CH = null;
export const datKvCh = (m) => { KV_CH = m; };
export const kvCh = (ma) => (KV_CH ? KV_TEN[KV_CH.get(ma)] || '' : '');
export const maCh = (ma) => (kvCh(ma) ? kvCh(ma) + ' · ' + ma : ma);

export const thongBao = (e) => {
  const m = e?.message || String(e || '');
  if (laMatMang(e)) return 'Máy này chưa kết nối được tới máy chủ. App đang tự thử lại, nếu chờ lâu thì kiểm tra mạng của máy.';
  if (/could not find|does not exist|PGRST202/i.test(m)) return 'Máy chủ chưa có phần này (chờ cập nhật SQL)';
  if (/statement timeout|canceling statement/i.test(m)) return 'Máy chủ xử lý quá lâu — thu hẹp khoảng ngày rồi thử lại';
  return m || 'Không tải được';
};

// gọi RPC 1 lần
export async function goiPt(fn, args) {
  const { data, error } = await sb.rpc(fn, args);
  if (error) throw new Error(thongBao(error));
  return data;
}

// NEW - 3.243.0: KHO TẠM trong phiên cho các hàm chỉ đọc của trang chính — chuyển qua lại giữa các trang hiện ngay, không tải lại, không nháy.
//   Khóa = tên hàm + tham số. Kỳ có hôm nay giữ 1 phút, kỳ đã qua giữ 10 phút; bấm Làm mới thì xóa sạch (xoaKho).
const KHO = new Map(), LUU_KHO = /^fn_nc_|^fn_pt_(kv|ch)_ds$/;
const khoaKho = (fn, args) => fn + JSON.stringify({ ...args, p_token: undefined });
const layKho = (fn, args) => {
  if (!LUU_KHO.test(fn)) return null;
  const x = KHO.get(khoaKho(fn, args)); if (!x) return null;
  const den = args?.p_den || args?.p_ngay, song = den && den >= isoNgay() ? 60e3 : 600e3;
  return Date.now() - x.luc < song ? x : null;
};
export const xoaKho = () => KHO.clear();

// số lượt đang tải: khung vẽ MỘT vạch chạy chung cho mọi trang
let dangTai = 0; const ngheTai = new Set();
const demTai = (n) => { dangTai = Math.max(0, dangTai + n); ngheTai.forEach((f) => f()); };
export const useDangTai = () => useSyncExternalStore((f) => { ngheTai.add(f); return () => ngheTai.delete(f); }, () => dangTai > 0);

// tải theo khoá: chỉ gọi khi bat = true; giữ dữ liệu cũ khi đang tải lại
export function useTaiPt(bat, fn, args, khoa) {
  const [s, setS] = useState(() => { const x = bat ? layKho(fn, args) : null; return { d: x ? x.d : null, loi: '', dang: false }; }), [thuLai, setThuLai] = useState(0);
  const lanRef = useRef(0), cu = useRef(null);
  useEffect(() => {
    if (!bat) return;
    const lan = ++lanRef.current, k = khoaKho(fn, args), epTai = cu.current === k;   // cùng tham số mà khoá đổi = người dùng bấm tải lại
    cu.current = k;
    const co = epTai ? null : layKho(fn, args);
    if (co) { setS({ d: co.d, loi: '', dang: false }); return; }
    setS((x) => ({ ...x, dang: true, loi: epTai && x.mang ? x.loi : '', mang: epTai && x.mang, cho: false })); demTai(1);
    // 3.282.1: mất mạng thì giữ số đang xem (cùng tham số), ghi mang = true để tự tải lại
    const hong = (e) => { const mang = laMatMang(e); setS((x) => ({ d: mang && epTai ? x.d : null, loi: thongBao(e), dang: false, mang, cho: mang })); };
    Promise.resolve(sb.rpc(fn, args)).then(({ data, error }) => {
      demTai(-1);
      if (!error && LUU_KHO.test(fn)) { if (KHO.size > 60) KHO.delete(KHO.keys().next().value); KHO.set(k, { d: data, luc: Date.now() }); }
      if (lan !== lanRef.current) return;
      if (error) hong(error); else setS({ d: data, loi: '', dang: false });
    }, (e) => { demTai(-1); if (lan === lanRef.current) hong(e); });
  }, [bat, fn, khoa, thuLai]);   // eslint-disable-line react-hooks/exhaustive-deps
  // mất mạng: có mạng lại là tải ngay, không thì 15 giây thử một lần
  useEffect(() => {
    if (!s.cho) return undefined;
    const f = () => setThuLai((x) => x + 1), h = setTimeout(f, 15000);
    window.addEventListener('online', f); return () => { clearTimeout(h); window.removeEventListener('online', f); };
  }, [s]);
  return s;
}

// NEW - 3.243.0: nhớ lựa chọn (bộ lọc, sắp xếp, mục đang mở…) khi rời trang rồi quay lại; mất khi tải lại ứng dụng
const NHO = new Map();
export function useNho(khoa, dau) {
  const [v, setV] = useState(() => (NHO.has(khoa) ? NHO.get(khoa) : dau));
  const dat = useCallback((x) => setV((c) => { const n = typeof x === 'function' ? x(c) : x; NHO.set(khoa, n); return n; }), [khoa]);
  return [v, dat];
}

// màn hẹp (điện thoại)
const HEP = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(max-width: 760px)') : null;
export const useHep = () => useSyncExternalStore((f) => { HEP?.addEventListener?.('change', f); return () => HEP?.removeEventListener?.('change', f); }, () => !!HEP?.matches);

// NEW - 3.243.0: nút / cử chỉ QUAY LẠI của điện thoại và trình duyệt đóng lớp đang mở (hồ sơ, ngăn sản phẩm) thay vì thoát ứng dụng.
//   Mỗi lớp mở thêm 1 mốc lịch sử; đóng bằng nút thì tự gỡ mốc của mình. dong() trả true = lớp còn mở (vd lùi về hồ sơ trước).
const LOP = []; let boQua = 0;
if (typeof window !== 'undefined') window.addEventListener('popstate', () => { if (boQua > 0) { boQua -= 1; return; } const l = LOP.pop(); if (l && l.dong() === true) { LOP.push(l); window.history.pushState({ ncLop: LOP.length }, ''); } });
export function useLui(dong) {
  const ref = useRef(dong); ref.current = dong;
  useLayoutEffect(() => {
    const l = { dong: () => ref.current() };
    LOP.push(l); try { window.history.pushState({ ncLop: LOP.length }, ''); } catch { /* */ }
    return () => { const i = LOP.indexOf(l); if (i < 0) return; LOP.splice(i, 1); boQua += 1; try { window.history.back(); } catch { boQua -= 1; } };
  }, []);
}

// NEW - 3.243.0: MỘT cách viết tên cửa hàng và tên đội cho mọi trang
// khu vực TP.HCM: tiền tố "HCM", "DB Hồ Chí Minh 06 - " lặp ở mọi dòng nên bỏ; khu vực khác giữ nguyên tên
export const tenGon = (t) => String(t || '').replace(/^HCM\s+/, '').replace(/^DB\s+Hồ Chí Minh\s+\d+\s*-\s*/, '');
// DOISALE03 -> Đội sale 03
export const tenDoi = (t) => { const m = /^DOI\s*SALE\s*0*(\d+)$/i.exec(String(t || '').trim()); return m ? 'Đội sale ' + m[1].padStart(2, '0') : /đội/i.test(t || '') ? t : t ? 'Đội ' + t : 'Đội sale'; };
// "hóa đơn" trong câu máy chủ -> "đơn": cả phân hệ dùng một chữ
export const donChu = (t) => String(t || '').replace(/hóa đơn/g, 'đơn').replace(/Hóa đơn/g, 'Đơn');
// tiền viết trong CÂU VĂN: đủ chữ "triệu", "nghìn" (ô bảng hẹp mới dùng tr, k)
export const tienChu = (d) => { const v = n0(d), a = Math.abs(v); return a >= 1e9 ? fmt(v / 1e9, 2) + ' tỷ' : a >= 999500 ? fmt(v / 1e6, a < 1e8 && Math.round(a / 1e5) % 10 ? 1 : 0) + ' triệu' : a >= 1000 ? fmt(v / 1e3) + ' nghìn' : fmt(v) + ' đồng'; };

// khoảng cách 2 toạ độ (km)
export function kmCach(a, b) {
  if (!a || !b || a.lat == null || b.lat == null) return null;
  const R = 6371, r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}
