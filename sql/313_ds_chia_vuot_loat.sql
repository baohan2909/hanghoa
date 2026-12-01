-- ============================================================================
-- 313 · NEW - 3.174.0: Chia hàng mới (loai 'loat') được CHIA VƯỢT tồn kho SA như Chia từng đội (3.155)
--   Trước: fn_ds_xac_nhan chỉ cho cho_vuot khi loai = 'doi' → Chia hàng mới luôn bị chặn 'vuot_ton'.
--   Nay:   loai 'doi' hoặc 'loat' — vẫn bắt buộc (1) người dùng đã xem bảng cảnh báo (cho_vuot = true)
--          và (2) token tài khoản Điều phối / Quản trị (_fn_dt_u → ql). Tài khoản khác vẫn chặn.
--   Đội mới · chia trước dùng loai 'doi' nên đã được phép sẵn (chỉ sửa app).
--   Chỉ đổi đúng 1 dòng điều kiện; phần còn lại giữ nguyên.
-- ============================================================================
do $$
declare d text; a text; b text;
begin
  select pg_get_functiondef(p.oid) into d from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'chiahang' and p.proname = 'fn_ds_xac_nhan';
  a := $q$if not coalesce((p->>'cho_vuot')::boolean, false) or coalesce(p->>'loai', 'doi') <> 'doi' then$q$;
  b := $q$if not coalesce((p->>'cho_vuot')::boolean, false) or coalesce(p->>'loai', 'doi') not in ('doi', 'loat') then   -- NEW - 313: + Chia hàng mới$q$;
  if (length(d) - length(replace(d, a, ''))) / length(a) <> 1 then
    raise exception '313: không tìm thấy đúng 1 chỗ điều kiện cho_vuot trong fn_ds_xac_nhan';
  end if;
  execute replace(d, a, b);
end $$;
