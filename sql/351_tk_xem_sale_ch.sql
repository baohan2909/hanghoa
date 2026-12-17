-- NEW - 351 (17/12/2026): LOẠI TÀI KHOẢN "SALE CỬA HÀNG" — chỉ xem báo cáo Sale cửa hàng (kiểu tài khoản trợ lý)
--   Tài khoản vai_tro = XEM_BAN, chức danh đúng "Sale cửa hàng". Đăng nhập vào thẳng màn Sale cửa hàng (không menu, không thẻ Quản lý),
--   phiên không tự hết hạn như tài khoản trợ lý. Không xem được màn Theo dõi hàng bán. Mật khẩu do Quản trị đặt ở Quản lý tài khoản.
-- Không DROP, không DELETE.

-- 1) Quyền xem báo cáo Sale cửa hàng: Điều phối / Quản trị như cũ + tài khoản XEM_BAN chức danh "Sale cửa hàng"
create or replace function chiahang._fn_sale_ch_quyen(p_token uuid)
returns void language plpgsql stable security definer set search_path = chiahang, public as $$
declare u jsonb; v_vt text; v_cd text; v_ok boolean;
begin
  if p_token is null then raise exception 'Chưa đăng nhập'; end if;
  select nd.vai_tro, nd.chuc_danh, coalesce(nd.hoat_dong, true) and not coalesce(nd.da_xoa, false)
    into v_vt, v_cd, v_ok
  from phien p join nguoi_dung nd on nd.ma_dang_nhap = p.ma
  where p.token = p_token and p.het_han > now() limit 1;
  if v_vt = 'XEM_BAN' then
    if v_ok and lower(btrim(coalesce(v_cd, ''))) = 'sale cửa hàng' then return; end if;
    raise exception 'Tài khoản này không xem được báo cáo Sale cửa hàng';
  end if;
  u := _fn_dt_u(p_token);
  if not coalesce((u->>'ql')::boolean, false) then raise exception 'Chỉ Điều phối / Quản trị xem được báo cáo này'; end if;
end $$;
revoke execute on function chiahang._fn_sale_ch_quyen(uuid) from public, anon, authenticated;

-- 2) Chi tiết cửa hàng dùng chung hàm quyền trên
create or replace function chiahang.fn_sale_ch_ch(p_token uuid, p_ma_ch text, p_tu date default null, p_den date default null, p_chien_dich int default 1)
returns jsonb language plpgsql stable security definer set search_path = chiahang, public as $$
begin
  perform _fn_sale_ch_quyen(p_token);
  return _fn_sale_ch_ch(p_ma_ch, p_tu, p_den, p_chien_dich);
end $$;

-- 3) Đăng nhập trả thêm chức danh (app biết mở thẳng màn Sale cửa hàng) · 4) chặn tài khoản này ở Theo dõi hàng bán
do $$
declare f text; cu text; moi text;
begin
  f := pg_get_functiondef('chiahang.fn_dang_nhap(text,text)'::regprocedure);
  cu := '''ma_dang_nhap'', u.ma_dang_nhap)';
  moi := '''ma_dang_nhap'', u.ma_dang_nhap, ''chuc_danh'', u.chuc_danh)';
  if position('''chuc_danh'', u.chuc_danh' in f) = 0 then
    if (length(f) - length(replace(f, cu, ''))) / length(cu) <> 1 then raise exception 'fn_dang_nhap khong khop'; end if;
    execute replace(f, cu, moi);
  end if;
  f := pg_get_functiondef('chiahang._fn_xb_u(uuid)'::regprocedure);
  cu := 'c := _fn_xb_cd(v_cd);';
  moi := 'if lower(btrim(coalesce(v_cd, ''''))) = ''sale cửa hàng'' then raise exception ''Tài khoản này chỉ xem báo cáo Sale cửa hàng''; end if;   -- NEW - 351
      c := _fn_xb_cd(v_cd);';
  if position('NEW - 351' in f) = 0 then
    if (length(f) - length(replace(f, cu, ''))) / length(cu) <> 1 then raise exception '_fn_xb_u khong khop'; end if;
    execute replace(f, cu, moi);
  end if;
end $$;

-- 5) Tạo sẵn tài khoản nguyenthanhtu (Nguyễn Thanh Tú) loại "Sale cửa hàng" — mật khẩu ngẫu nhiên, KHÓA ĐĂNG NHẬP
--    cho tới khi Quản trị đặt mật khẩu ở Quản lý tài khoản (em không nhập mật khẩu thay anh).
insert into chiahang.nguoi_dung (ma_dang_nhap, ten, vai_tro, mat_khau, hoat_dong, chuc_danh, sua_luc, sua_nguoi)
select 'nguyenthanhtu', 'Nguyễn Thanh Tú', 'XEM_BAN', extensions.crypt(gen_random_uuid()::text, extensions.gen_salt('bf')), true, 'Sale cửa hàng', now(), 'NS00490'
where not exists (select 1 from chiahang.nguoi_dung where lower(ma_dang_nhap) = 'nguyenthanhtu');
