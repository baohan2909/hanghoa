-- NEW - 3.198.2 (14/12/2026, đã chạy): màn "Quản lý tài khoản" cứ báo "Đang tải…"
-- Nguyên nhân: fn_tk_xb_lay quá 3 giây (giới hạn của anon) → lỗi 57014 hết thời gian.
--   lateral (select _fn_xb_cd(d.chuc_danh) c) bị bung vào truy vấn con đếm cửa hàng (so_ch)
--   → _fn_xb_cd chạy lại cho TỪNG dòng cua_hang của từng tài khoản: ~17,9 giây.
-- Sửa: thêm "offset 0" để chức danh chỉ tính 1 lần / tài khoản → ~65 ms.
-- Không DROP, không DELETE: vá đúng 1 chỗ trong định nghĩa hàm.
do $$
declare f text := pg_get_functiondef('chiahang.fn_tk_xb_lay(uuid)'::regprocedure);
  cu text := 'cross join lateral (select _fn_xb_cd(d.chuc_danh) c) c';
  moi text := 'cross join lateral (select _fn_xb_cd(d.chuc_danh) c offset 0) c  -- NEW - 3.198.2: offset 0 = tính chức danh 1 lần/tài khoản (không bung vào truy vấn con)';
begin
  if f like '%offset 0) c%' then return; end if;   -- đã vá rồi
  if (length(f) - length(replace(f, cu, ''))) / length(cu) <> 1 then raise exception 'Không thấy đúng 1 chỗ cần sửa'; end if;
  execute replace(f, cu, moi);
end $$;

-- Kiểm tra
select pg_get_functiondef('chiahang.fn_tk_xb_lay(uuid)'::regprocedure) like '%offset 0) c%' da_va;
