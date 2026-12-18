-- NEW - 358 (18/12/2026): CÀI ĐẶT THEO TÀI KHOẢN (đi theo người đăng nhập, mở máy khác vẫn giữ)
--   Dùng trước cho: Chia hàng cửa hàng sale — danh sách cột cửa hàng đang chia + THỨ TỰ CỘT (kéo đổi chỗ) của từng tài khoản.
--   Bảng nguoi_cai_dat (người, khóa, giá trị) · fn_cai_dat_lay / fn_cai_dat_luu theo token đăng nhập (không truyền mã người từ app).
--   Khóa đang dùng: 'chia_sale.cot' = ["CH04042", "CH05090", …] theo thứ tự cột.
-- Không DROP, không DELETE.

create table if not exists chiahang.nguoi_cai_dat (
  nguoi text not null,
  khoa text not null,
  gia_tri jsonb,
  cap_nhat timestamptz not null default now(),
  primary key (nguoi, khoa));
alter table chiahang.nguoi_cai_dat enable row level security;   -- chỉ đọc / ghi qua hàm
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on chiahang.nguoi_cai_dat from anon, authenticated';
  end if;
end $$;

create or replace function chiahang.fn_cai_dat_lay(p_token uuid, p_khoa text)
returns jsonb language plpgsql stable security definer set search_path = chiahang, public as $$
declare u jsonb;
begin
  u := _fn_dt_u(p_token);
  return (select jsonb_build_object('gia_tri', c.gia_tri, 'cap_nhat', c.cap_nhat)
          from nguoi_cai_dat c where c.nguoi = u->>'ma' and c.khoa = p_khoa);
end $$;

create or replace function chiahang.fn_cai_dat_luu(p_token uuid, p_khoa text, p_gia_tri jsonb)
returns jsonb language plpgsql security definer set search_path = chiahang, public as $$
declare u jsonb;
begin
  u := _fn_dt_u(p_token);
  if coalesce(btrim(p_khoa), '') = '' or length(p_khoa) > 80 then raise exception 'Khóa cài đặt không hợp lệ'; end if;
  if p_gia_tri is not null and length(p_gia_tri::text) > 50000 then raise exception 'Cài đặt quá lớn'; end if;
  insert into nguoi_cai_dat (nguoi, khoa, gia_tri, cap_nhat) values (u->>'ma', p_khoa, p_gia_tri, now())
  on conflict (nguoi, khoa) do update set gia_tri = excluded.gia_tri, cap_nhat = now();
  return jsonb_build_object('ok', true);
end $$;

do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'grant execute on function chiahang.fn_cai_dat_lay(uuid, text) to anon, authenticated';
    execute 'grant execute on function chiahang.fn_cai_dat_luu(uuid, text, jsonb) to anon, authenticated';
  end if;
end $$;
notify pgrst, 'reload schema';
