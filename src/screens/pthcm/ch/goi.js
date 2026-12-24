// NEW - 3.240.x: CÂU HỎI CỬA HÀNG (SQL 388) — gọi máy chủ + hàng đợi ghi âm trên máy
//   RPC  : fn_pt_ch_hom_nay · fn_pt_ch_luu · fn_pt_ch_gui (cửa hàng) · fn_pt_ch_ngay · fn_pt_ch_xem · fn_pt_ch_tao_lai (quản lý)
//   Edge : pt-cau-hoi — tải ghi âm (kho riêng tư, kiểm token + đúng cửa hàng), nghe lại (URL ký tạm), AI tổng hợp (chạy nền)
//   Ghi âm chưa gửi được (mất mạng) nằm trong IndexedDB 'ns_ptch' và tự gửi lại khi có mạng.
import { sb } from '../../../lib/supabase.js';
import { SUPABASE_URL, SUPABASE_ANON } from '../../../config.js';

const FN = SUPABASE_URL + '/functions/v1/pt-cau-hoi';

export const TT_TEN = { da_ghi: 'Đã ghi', da_gui: 'Đã gửi', da_chuyen_chu: 'Đã chuyển chữ', da_tong_hop: 'Đã tổng hợp', chua: 'Chưa trả lời' };
export const BO_TEN = { cho: 'Chưa mở', dang: 'Đang trả lời', xong: 'Đã gửi', qua_han: 'Quá hạn', khong: 'Chưa có câu hỏi' };
export const CHU_DE = { doi_thu: 'Đối thủ quanh cửa hàng', via_he: 'Vỉa hè và lối vào', co_so: 'Cơ sở vật chất', tam_ly: 'Tâm lý khách hàng' };
export const nhanCau = (c) => (c?.tinh_huong === 'dinh_ky' && CHU_DE[c.chu_de] ? CHU_DE[c.chu_de] : c?.nhan || '');

const laLoiMang = (e) => /failed to fetch|network|load failed|fetch|mạng/i.test(String(e?.message || e || ''));
export const loiChu = (e) => {
  const m = e?.message || String(e || '');
  if (/could not find|does not exist|PGRST202/i.test(m)) return 'Máy chủ chưa có phần này (chờ cập nhật)';
  if (laLoiMang(e)) return 'Mất kết nối mạng';
  return m || 'Không tải được';
};

export async function rpc(fn, args) {
  const { data, error } = await sb.rpc(fn, args);
  if (error) { const e = new Error(loiChu(error)); e.mang = laLoiMang(error); throw e; }
  return data;
}

export const maMoi = () => {
  try { if (crypto?.randomUUID) return crypto.randomUUID(); } catch { /* */ }
  return 'x' + Date.now().toString(16) + '-' + Math.random().toString(16).slice(2, 10) + '-' + Math.random().toString(16).slice(2, 10);
};

// ---------- Edge pt-cau-hoi ----------
export async function taiGhiAm({ token, cau_id, ma, giay, blob, mime }) {
  const loai = String(mime || blob?.type || 'audio/mp4').split(';')[0].trim() || 'audio/mp4';
  let r;
  try {
    r = await fetch(`${FN}?viec=tai&cau=${encodeURIComponent(cau_id)}&ma=${encodeURIComponent(ma)}&giay=${Math.round(giay || 0)}`, {
      method: 'POST', headers: { 'Content-Type': loai, 'x-pt-token': token, apikey: SUPABASE_ANON }, body: blob,
    });
  } catch (e) { const x = new Error('Mất kết nối mạng'); x.mang = true; throw x; }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const x = new Error(j.loi || `Máy chủ trả lỗi ${r.status}`);
    x.mang = r.status >= 500 || r.status === 408 || r.status === 429;   // lỗi tạm -> giữ lại, gửi sau
    throw x;
  }
  return j;
}
export async function ngheLai({ token, cau_id }) {
  let r;
  try {
    r = await fetch(FN, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SUPABASE_ANON }, body: JSON.stringify({ viec: 'nghe', token, cau_id }) });
  } catch { throw new Error('Mất kết nối mạng'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.loi || `Máy chủ trả lỗi ${r.status}`);
  return j.ds || [];
}
// AI viết lại báo cáo ngày (chạy nền ở máy chủ; lỗi thì giữ bản theo luật) — không chờ, không báo lỗi
export function tongHopAI({ token, bo_id }) {
  try {
    fetch(FN, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SUPABASE_ANON }, body: JSON.stringify({ viec: 'tong_hop', token, bo_id }), keepalive: true })
      .catch(() => {});
  } catch { /* */ }
}

// ---------- hàng đợi ghi âm (IndexedDB; không có thì giữ trong bộ nhớ) ----------
const DB = 'ns_ptch', ST = 'cho';
const boNho = new Map();
let dbHua = null;
function moDb() {
  if (dbHua) return dbHua;
  dbHua = new Promise((ok) => {
    try {
      if (typeof indexedDB === 'undefined') { ok(null); return; }
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => { try { r.result.createObjectStore(ST, { keyPath: 'ma' }); } catch { /* */ } };
      r.onsuccess = () => ok(r.result);
      r.onerror = () => ok(null);
      r.onblocked = () => ok(null);
    } catch { ok(null); }
  });
  return dbHua;
}
const giaoDich = async (che, fn) => {
  const db = await moDb();
  if (!db) return fn(null);
  return new Promise((ok) => {
    try {
      const tx = db.transaction(ST, che);
      const st = tx.objectStore(ST);
      const kq = fn(st);
      tx.oncomplete = () => ok(kq?.result ?? kq);
      tx.onerror = () => ok(null);
      tx.onabort = () => ok(null);
    } catch { ok(fn(null)); }
  });
};
export const hangDoi = {
  async them(x) {
    boNho.set(x.ma, x);
    await giaoDich('readwrite', (st) => st?.put(x));
  },
  async tat() {
    const db = await moDb();
    if (!db) return [...boNho.values()];
    const ds = await new Promise((ok) => {
      try {
        const r = db.transaction(ST, 'readonly').objectStore(ST).getAll();
        r.onsuccess = () => ok(r.result || []);
        r.onerror = () => ok([]);
      } catch { ok([]); }
    });
    const m = new Map(ds.map((x) => [x.ma, x]));
    boNho.forEach((x, k) => { if (!m.has(k)) m.set(k, x); });
    return [...m.values()];
  },
  async xoa(ma) {
    boNho.delete(ma);
    await giaoDich('readwrite', (st) => st?.delete(ma));
  },
};

// ---------- định dạng ----------
const THU_DAI = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
export const ngayDai = (iso) => {
  if (!iso) return '';
  const d = new Date(String(iso).slice(0, 10) + 'T12:00:00Z');
  return `${THU_DAI[d.getUTCDay()]}, ${String(iso).slice(8, 10)}/${String(iso).slice(5, 7)}/${String(iso).slice(0, 4)}`;
};
export const gioPhut = (ts) => {
  if (!ts) return '';
  const d = new Date(ts);
  if (isNaN(d)) return '';
  return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Ho_Chi_Minh' });
};
export const dongHo = (giay) => {
  const s = Math.max(0, Math.round(Number(giay) || 0));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
export const coTraLoi = (x) => !!(x && ((x.v && String(x.v).trim()) || (x.c && x.c.length)));
