// ============================================================================
// NEW - 3.179.2: BÁO CÁO HÀNG HÓA — gọi máy chủ 2 đường
//   Đường nhanh: RPC thường (khoá anon, giới hạn 3 giây / lệnh).
//   Đường kỳ dài: Edge Function bao-cao-hh (kết nối thẳng cơ sở dữ liệu, giới hạn 90 giây) — tự chuyển sang khi
//   đường nhanh quá 3 giây, hoặc đi thẳng khi biết trước là nặng (phạm vi rộng × kỳ dài). KHÔNG bao giờ báo "bận" rồi bỏ.
// ============================================================================
import { sb } from '../../lib/supabase.js';
import { SUPABASE_URL, SUPABASE_ANON } from '../../config.js';

const FN = SUPABASE_URL + '/functions/v1/bao-cao-hh';

export const laQuaGio = (e) => !!e && (e.code === '57014' || /statement timeout|canceling statement|quá giờ/i.test(e.message || ''));

export async function goiDai(ham, args) {
  try {
    const r = await fetch(FN, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${SUPABASE_ANON}`, apikey: SUPABASE_ANON },
      body: JSON.stringify({ ham, ...args }),
    });
    const j = await r.json().catch(() => ({ ok: false, loi: 'Máy chủ trả lỗi ' + r.status }));
    if (!j.ok) return { data: null, error: { message: j.loi || 'Không tải được báo cáo', code: j.ma || null } };
    return { data: j.kq, error: null };
  } catch (e) {
    return { data: null, error: { message: 'Mất kết nối mạng — ' + (e?.message || e) } };
  }
}

// dai = true: đi thẳng đường kỳ dài; khiDai(): báo màn hình "đang tính kỹ" khi chuyển đường
export async function goiBc(ham, args, { dai = false, khiDai } = {}) {
  if (!dai) {
    const r = await sb.rpc(ham, args);
    if (!laQuaGio(r.error)) return r;
  }
  if (khiDai) khiDai();
  return goiDai(ham, args);
}
