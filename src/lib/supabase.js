import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_ANON } from '../config.js';
import { laMatMang } from './mang.js';

// NEW - 3.163.0: máy chủ bận (lệnh quá giờ — mã 57014) → tự thử lại tối đa 2 lần (sau 1,5 giây rồi 4 giây) trước khi báo lỗi.
//   Lệnh bị huỷ vì quá giờ thì máy chủ đã huỷ trọn (không ghi dở) nên gửi lại an toàn. Chỉ áp cho gọi dữ liệu (/rest/v1/).
const CHO_THU_LAI = [1500, 4000];
// NEW - 3.282.1: máy chớp mạng (vừa mở máy, Wi-Fi rớt) → lệnh CHỈ ĐỌC tự gửi lại sau 1, 3, 6 giây. Lệnh ghi không gửi lại vì có thể đã tới máy chủ rồi.
const CHO_MANG = [1000, 3000, 6000];
const CHI_DOC = /\/rpc\/fn_(b3_ds|bc_(banlv_xep|ch|ch_dm|ch_hh2|ch_t11|ch_xh|gtk_ds|gtk_nk|hs|in_ds|in_xem|ns|ns_nguoi|onl|onl_sp|sgs|tq|tq_hh3)|bcai_(bao_dong|ds|xem)|bcn_tt|bcq_(lay|toi)|nc_(dh|hg|hg_ct|hs|hs_sp|ns)|pt_(bc_ds|bc_xem|bd|ch_ds|ch_ngay|ch_xem|dt|hh|hh_ct|hh_ma|hh_mau_ds|hh_pb|kv_ds|map_ds|sk_bang|tq_tin_hieu|tt|tt_sk_ds|vh)|sd_(ch|tong|xep))(\?|$)/;
async function goiMang(input, init) {
  const url = typeof input === 'string' ? input : input?.url || '', doc = url.includes('/rest/v1/') && ((init?.method || 'GET') === 'GET' || CHI_DOC.test(url));
  for (let lan = 0; ; lan++) {
    try { return await fetch(input, init); } catch (e) {
      if (!doc || lan >= CHO_MANG.length || init?.signal?.aborted || !laMatMang(e)) throw e;
      await new Promise((ok) => setTimeout(ok, CHO_MANG[lan]));
      if (init?.signal?.aborted) throw e;
    }
  }
}
async function fetchThuLai(input, init) {
  for (let lan = 0; ; lan++) {
    const r = await goiMang(input, init);
    if (r.status < 500 || lan >= CHO_THU_LAI.length) return r;
    const url = typeof input === 'string' ? input : input?.url || '';
    // NEW - 3.179.2: hàm Báo cáo hàng hóa (fn_bc_*) không thử lại — quá giờ là chuyển ngay sang đường kỳ dài (bchh/goi.js)
    if (!url.includes('/rest/v1/') || url.includes('/rpc/fn_bc_') || init?.signal?.aborted) return r;
    let t = '';
    try { t = await r.clone().text(); } catch { return r; }
    if (!/57014|statement timeout/i.test(t)) return r;
    await new Promise((ok) => setTimeout(ok, CHO_THU_LAI[lan]));
    if (init?.signal?.aborted) return r;
  }
}

export const sb = createClient(SUPABASE_URL, SUPABASE_ANON, {
  db: { schema: 'chiahang' },
  auth: { persistSession: false },
  global: { fetch: fetchThuLai },
});

export const fmt = (n) => (n ?? 0).toLocaleString('vi-VN');
export const fmtVND = (n) => (n ? Number(n).toLocaleString('vi-VN') + 'đ' : '—');
export const fmtDT = (s) => s ? new Date(s).toLocaleString('vi-VN',
  { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—';

// Reason code -> câu tiếng Việt hiển thị cho nhân viên
export const LY_DO = {
  BAN_NHANH: 'Bán nhanh',
  BAN_HET: 'Đã bán hết',
  HET_HANG_GIUA_KY: 'Hết hàng giữa kỳ — tốc độ đã hiệu chỉnh',
  DU_TON_KHONG_CAP: 'Đủ tồn, chưa cần cấp',
  HANG_MOI_THEO_NHOM: 'Hàng mới — tính theo nhóm ngành',
  SO_LIEU_MONG_DUA_NHOM: 'Số liệu mỏng — dựa nhóm ngành',
  DANG_DI_DUONG: 'Có hàng đang đi đường',
  VUOT_MAX_DA_CAT: 'Vượt định mức tối đa — đã cắt',
  KHO_DANG_SAN: 'Kho tổng đang sẵn — đa dạng mẫu',
};
export const TRANG_THAI = {
  GUI: 'Đã gửi', DUYET: 'Điều phối can thiệp', XUAT_FILE: 'Đã xuất file',
  LEN_ODOO: 'Đã lên Odoo', KHO_NHAN: 'Kho đã tiếp nhận', KHO_LAY: 'Kho đã lấy',
  BAN_GIAO_VC: 'Bàn giao VC', DANG_GIAO: 'Đang giao', DA_NHAN: 'Đã nhận',
  HOAN: 'Hoàn', NHAP: 'Nháp',
};

// Gọi RPC lấy HẾT dữ liệu, tự phân trang chống giới hạn 1000 dòng của PostgREST.
// Dùng cho mọi RPC có thể trả > 1000 dòng.
export async function rpcHet(fn, args, trang = 1000) {
  let tat = [];
  for (let i = 0; i < 30; i++) {
    const { data, error } = await sb.rpc(fn, args).range(i * trang, (i + 1) * trang - 1);
    if (error) return { data: null, error };
    tat = tat.concat(data || []);
    if (!data || data.length < trang) break;
  }
  return { data: tat, error: null };
}
