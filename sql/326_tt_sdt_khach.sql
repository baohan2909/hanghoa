-- =====================================================================================================
-- 326 — SĐT KHÁCH TIKTOK (NEW - 326, app 3.184.0) — menu KHO & ĐƠN › "Đơn TikTok · Liên hệ"
--   Anh cần SĐT khách TikTok Shop để liên hệ. API TikTok trả SĐT ẩn (*), chỉ bấm con mắt trên Seller
--   Center mới ra SĐT thật. Giải pháp: script chạy trên trình duyệt → gọi API nội bộ TikTok → gửi về DB.
--   Thêm cột ten_khach, sdt, dia_chi_ct vào tt_don + hàm lưu hàng loạt + hàm đọc cho app.
-- =====================================================================================================
set search_path = chiahang, public;

-- 1) Thêm cột SĐT + tên khách vào tt_don
alter table chiahang.tt_don add column if not exists ten_khach text;
alter table chiahang.tt_don add column if not exists sdt text;
alter table chiahang.tt_don add column if not exists dia_chi_ct text;
alter table chiahang.tt_don add column if not exists sdt_luc timestamptz;

create index if not exists idx_tt_don_sdt on chiahang.tt_don (sdt) where sdt is not null;

-- 2) Hàm lưu SĐT hàng loạt (script trình duyệt gọi)
--    p_ds = [{d: "mã_đơn", ten: "tên", sdt: "0906...", dc: "địa chỉ"}]
--    Không cần token (anon gọi được) nhưng cần p_khoa = khoa_noi_bo từ tt_api
create or replace function chiahang.fn_tt_luu_sdt(p_khoa text, p_ds jsonb)
returns jsonb language plpgsql security definer set search_path = chiahang, public as $$
declare
  v_khoa text;
  v_cap int := 0;
  v_bo int := 0;
  r jsonb;
begin
  select khoa_noi_bo into v_khoa from tt_api where id = 1;
  if v_khoa is null or p_khoa <> v_khoa then
    raise exception 'KHONG_CO_QUYEN';
  end if;

  for r in select * from jsonb_array_elements(coalesce(p_ds, '[]'::jsonb))
  loop
    update tt_don set
      ten_khach = coalesce(nullif(trim(r->>'ten'), ''), ten_khach),
      sdt = coalesce(nullif(trim(r->>'sdt'), ''), sdt),
      dia_chi_ct = coalesce(nullif(trim(r->>'dc'), ''), dia_chi_ct),
      sdt_luc = now()
    where ma_don = r->>'d'
      and (sdt is null or sdt <> nullif(trim(r->>'sdt'), ''));
    if found then v_cap := v_cap + 1; else v_bo := v_bo + 1; end if;
  end loop;

  return jsonb_build_object('cap_nhat', v_cap, 'bo_qua', v_bo);
end $$;

grant execute on function chiahang.fn_tt_luu_sdt(text, jsonb) to anon, authenticated;

-- 3) Hàm đọc đơn TikTok cho app (có SĐT, tên, sản phẩm, trạng thái)
create or replace function chiahang.fn_tt_don_lienhe(p_token uuid, p_tu date default null, p_den date default null, p_loc text default null)
returns jsonb language plpgsql stable security definer set search_path = chiahang, public as $$
declare
  u jsonb;
  v_den date := coalesce(p_den, current_date);
  v_tu date := coalesce(p_tu, current_date - 6);
  v_loc text := upper(coalesce(nullif(trim(p_loc), ''), ''));
begin
  u := _fn_dt_u(p_token);
  if not coalesce((u->>'ql')::boolean, false) then
    raise exception 'Chỉ Điều phối / Quản trị xem được';
  end if;
  if v_den - v_tu > 92 then v_tu := v_den - 92; end if;

  return (
    with ds as (
      select d.ma_don, d.ngay, d.trang_thai, d.tao_luc, d.giao_luc, d.tinh, d.phuong,
             d.tong_tien, d.thanh_toan, d.van_don, d.dvvc, d.kieu_giao,
             d.ten_khach, d.sdt, d.dia_chi_ct, d.sdt_luc,
             d.kenh, d.creator,
             coalesce((select jsonb_agg(jsonb_build_object(
               'ten', dd.ten_sp, 'sku', dd.seller_sku, 'pl', dd.phan_loai,
               'sl', dd.so_luong, 'gia', dd.tien_sau_giam
             ) order by dd.tien_sau_giam desc) from tt_don_dong dd where dd.ma_don = d.ma_don), '[]') sp
      from tt_don d
      where d.ngay between v_tu and v_den
        and d.trang_thai not in ('CANCELLED')
        and (v_loc = '' or d.ma_don like '%' || v_loc || '%'
          or upper(coalesce(d.ten_khach, '')) like '%' || v_loc || '%'
          or coalesce(d.sdt, '') like '%' || v_loc || '%'
          or upper(coalesce(d.tinh, '')) like '%' || v_loc || '%'
          or exists (select 1 from tt_don_dong dd where dd.ma_don = d.ma_don
            and (upper(dd.seller_sku) like '%' || v_loc || '%' or upper(dd.ten_sp) like '%' || v_loc || '%')))
      order by d.tao_luc desc
      limit 500
    )
    select jsonb_build_object(
      'tu', v_tu, 'den', v_den,
      'ds', coalesce(jsonb_agg(to_jsonb(ds)), '[]'),
      'tk', (select jsonb_build_object(
        'tong', count(*),
        'co_sdt', count(*) filter (where sdt is not null),
        'thieu_sdt', count(*) filter (where sdt is null),
        'tien', coalesce(sum(tong_tien), 0)
      ) from tt_don where ngay between v_tu and v_den and trang_thai not in ('CANCELLED'))
    ) from ds
  );
end $$;

grant execute on function chiahang.fn_tt_don_lienhe(uuid, date, date, text) to anon, authenticated;
