-- =====================================================================================================
-- 330 — IN BÁO CÁO HÀNG HÓA CỬA HÀNG (NEW - 330, app 3.191.0, 12/12/2026)
--   Màn BÁO CÁO › In báo cáo cửa hàng: chọn nhiều / tất cả cửa hàng → 1 file PDF A4 để in, mỗi cửa hàng in trọn rồi mới sang cửa hàng kế.
--   MÃ GỘP (_fn_in_ma): mũ bảo hiểm = bỏ size (NS008ATG-XM156-XL → NS008ATG-XM156);
--                        nón vải / phụ kiện = bỏ size + gộp mọi màu (MC029A-XR2-M → MC029A · XH001-116-KM4.KM2 → XH001-116).
--                        Đối chiếu file SALE CỬA HÀNG của anh: 729 / 729 mã nón vải ra đúng "mã mẹ" trong file.
--   SỨC BÁN: CHỈ lấy bán trong kỳ chọn (mặc định 01/10 → 30/11/2026), bán − trả, không âm. TB tháng / TB ngày tính ở app.
--   ĐÃ TỒN (tuổi tồn): theo các lần nhận hàng của cửa hàng (dieu_chuyen_kho, ngày xuất kho nguồn), nhập trước – xuất trước:
--                        phần tồn hiện tại = các lô nhận GẦN NHẤT cộng dồn cho đủ số tồn. Dữ liệu nhận hàng có từ 26/08/2026 —
--                        phần tồn không được lô nào giải thích = nhận TRƯỚC mốc đó → tuổi tính tối thiểu từ mốc, đánh dấu "+".
--   TỒN HỆ THỐNG = tồn hiện tại của mọi cửa hàng + điểm bán (CH…, DB…). KHO TỔNG = các kho trong tham số kho_tong_ma.
--   Tốc độ đo thật 12/12: fn_in_ch_ds (190 cửa hàng, 537 mã gộp) ~1,2 giây · fn_in_ch_bc 24 cửa hàng / lần 0,5 – 0,9 giây (8 lô, ~35.000 dòng).
-- ĐÃ CHẠY 12/12/2026 (kèm: drop hàm thử cũ chiahang._fn_in_ch_bc(text[], date, date, text[]))
-- =====================================================================================================
set search_path = chiahang, public;

-- Mã gộp để in. KHÔNG đặt search_path / FROM trong thân hàm để Postgres nội tuyến được (gọi cho ~3.900 mã mỗi lần)
create or replace function chiahang._fn_in_ma(p_mtc text, p_ng text) returns text language sql immutable as $$
  select case when p_ng = 'BH' then coalesce(substring(upper(btrim(p_mtc)) from '^NS[0-9]{3}'), '') || chiahang._fn_nh_ma_me(p_mtc)
              when strpos(chiahang._fn_nh_ma_me(p_mtc), '-') > 0 then regexp_replace(chiahang._fn_nh_ma_me(p_mtc), '-[^-]*$', '')
              else nullif(chiahang._fn_nh_ma_me(p_mtc), '') end
$$;

-- ===== 1) Danh sách cửa hàng + bảng mã gộp toàn hệ thống (hình, tồn hệ thống, kho tổng) =====
create or replace function chiahang._fn_in_ch_ds(p_tu date, p_den date, p_nganh text[])
returns jsonb language plpgsql stable security definer set search_path = chiahang, public set plan_cache_mode = force_custom_plan as $$
declare v_kho text[]; v_dau date; v_nay date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
begin
  select array(select value from jsonb_each_text(gia_tri)) into v_kho from tham_so where key = 'kho_tong_ma' and pham_vi = 'GLOBAL';
  select min(d.ngay_xuat) into v_dau from dieu_chuyen_kho d where d.sl_da_nhap > 0 and (d.ma_ch like 'CH%' or d.ma_ch like 'DB%');
  return (
  with g as materialized (
    select p.barcode, x.ng, _fn_in_ma(p.ma_tham_chieu, x.ng) ma, case when p.hinh_url ~ '^https?://' then p.hinh_url end hinh
    from san_pham p, lateral (select fn_nganh(p.barcode, p.sku, p.nganh_1) ng) x
    where coalesce(p.ma_tham_chieu, '') <> '' and x.ng = any(p_nganh)),
  ton0 as materialized (
    select t.ma_ch, t.barcode, t.ton_hien_tai ton, (t.ma_ch = any(v_kho)) la_kho from ton_kho t
    where t.ton_hien_tai > 0 and (t.ma_ch like 'CH%' or t.ma_ch like 'DB%' or t.ma_ch = any(v_kho))),
  ton as materialized (
    select t.ma_ch, t.la_kho, g.ng, g.ma, sum(t.ton) ton from ton0 t join g on g.barcode = t.barcode where g.ma is not null group by 1, 2, 3, 4),
  ban0 as materialized (
    select b.ma_ch, b.barcode, sum(b.so_luong) sl from ban_hang b
    where b.ngay between p_tu and p_den and (b.ma_ch like 'CH%' or b.ma_ch like 'DB%') group by 1, 2),
  ban as materialized (
    select b.ma_ch, g.ng, g.ma, greatest(sum(b.sl), 0) sl from ban0 b join g on g.barcode = b.barcode where g.ma is not null group by 1, 2, 3),
  hinh as materialized (   -- hình đại diện: biến thể (màu / size) bán nhiều nhất toàn hệ thống trong kỳ, có hình
    select distinct on (g.ng, g.ma) g.ng, g.ma, g.hinh
    from g left join (select barcode, sum(sl) sl from ban0 group by 1) s on s.barcode = g.barcode
    where g.hinh is not null and g.ma is not null order by g.ng, g.ma, coalesce(s.sl, 0) desc, g.barcode),
  nhom as materialized (
    select k.ng, k.ma, coalesce(t.ton_ht, 0) ton_ht, coalesce(t.kho, 0) kho, coalesce(b.sl, 0) ban_ht
    from (select ng, ma from ton where not la_kho union select ng, ma from ban) k
    left join (select ng, ma, sum(ton) filter (where not la_kho) ton_ht, sum(ton) filter (where la_kho) kho from ton group by 1, 2) t on t.ng = k.ng and t.ma = k.ma
    left join (select ng, ma, sum(sl) sl from ban group by 1, 2) b on b.ng = k.ng and b.ma = k.ma),
  ch as materialized (
    select c.ma_ch, c.ten, nullif(regexp_replace(coalesce(c.khu_vuc, ''), '^Khu vực\s*', ''), '') kv,
      coalesce(t.so_ma, 0) so_ma, coalesce(t.ton, 0) ton, coalesce(b.sl, 0) ban, coalesce(h.n, 0) so_het
    from cua_hang c
    left join (select ma_ch, count(*) so_ma, sum(ton) ton from ton where not la_kho group by 1) t on t.ma_ch = c.ma_ch
    left join (select ma_ch, sum(sl) sl from ban group by 1) b on b.ma_ch = c.ma_ch
    left join (select b2.ma_ch, count(*) n from ban b2 left join ton t2 on t2.ma_ch = b2.ma_ch and t2.ng = b2.ng and t2.ma = b2.ma
               where b2.sl > 0 and t2.ma_ch is null group by 1) h on h.ma_ch = c.ma_ch
    where (c.ma_ch like 'CH%' or c.ma_ch like 'DB%') and (c.hoat_dong or t.ton > 0))
  select jsonb_build_object(
    'tu', p_tu, 'den', p_den, 'so_ngay', p_den - p_tu + 1, 'nay', v_nay, 'nhap_tu', v_dau, 'kho_tong', to_jsonb(v_kho),
    'ton_luc', (select max(t.snapshot_at) from ton_kho t where t.ma_ch like 'CH%'),
    'nhom', coalesce((select jsonb_agg(jsonb_build_array(n.ng, n.ma, replace(h.hinh, 'https://nonson.vn/vnt_upload/product/', ''), n.ton_ht, n.kho, n.ban_ht))
                      from nhom n left join hinh h on h.ng = n.ng and h.ma = n.ma), '[]'),
    'ch', coalesce((select jsonb_agg(to_jsonb(ch) order by ch.kv, ch.ten) from ch), '[]')));
end $$;

create or replace function chiahang.fn_in_ch_ds(p_token uuid, p_tu date default '2026-10-01', p_den date default '2026-11-30', p_nganh text[] default '{BH,NV}')
returns jsonb language plpgsql stable security definer set search_path = chiahang, public as $$
declare u jsonb;
begin
  u := _fn_dt_u(p_token);
  if not coalesce((u->>'ql')::boolean, false) then raise exception 'Chỉ Điều phối / Quản trị in được báo cáo này'; end if;
  if p_tu is null or p_den is null or p_den < p_tu or p_den - p_tu > 400 then raise exception 'Kỳ tính sức bán không hợp lệ'; end if;
  return _fn_in_ch_ds(p_tu, p_den, coalesce(p_nganh, '{BH,NV}'));
end $$;
grant execute on function chiahang.fn_in_ch_ds(uuid, date, date, text[]) to anon, authenticated;
revoke execute on function chiahang._fn_in_ch_ds(date, date, text[]) from anon, authenticated, public;

-- ===== 2) Dòng in của từng cửa hàng (gọi theo lô ≤ 40 cửa hàng): { ma_ch: [[ngành, mã, tồn, bán kỳ, tuổi TB, cũ nhất, có phần trước mốc, số biến thể]] }
--   đã xếp bán nhiều → ít (hòa: tồn nhiều trước)
create or replace function chiahang._fn_in_ch_bc(p_ch text[], p_tu date, p_den date, p_nganh text[], p_nhap_tu date default null)
returns jsonb language plpgsql stable security definer set search_path = chiahang, public set plan_cache_mode = force_custom_plan as $$
declare v_nay date := (now() at time zone 'Asia/Ho_Chi_Minh')::date; v_dau date := p_nhap_tu; v_cu int;
begin
  if v_dau is null then
    select min(d.ngay_xuat) into v_dau from dieu_chuyen_kho d where d.sl_da_nhap > 0 and (d.ma_ch like 'CH%' or d.ma_ch like 'DB%');
  end if;
  v_cu := greatest(v_nay - coalesce(v_dau, v_nay), 0);   -- tuổi tối thiểu của phần tồn nhận trước mốc dữ liệu
  return (
  with g as materialized (
    select p.barcode, x.ng, _fn_in_ma(p.ma_tham_chieu, x.ng) ma
    from san_pham p, lateral (select fn_nganh(p.barcode, p.sku, p.nganh_1) ng) x
    where coalesce(p.ma_tham_chieu, '') <> '' and x.ng = any(p_nganh)),
  ton0 as materialized (select t.ma_ch, t.barcode, t.ton_hien_tai ton from ton_kho t where t.ma_ch = any(p_ch) and t.ton_hien_tai > 0),
  ton as materialized (select t.ma_ch, t.barcode, g.ng, g.ma, t.ton from ton0 t join g on g.barcode = t.barcode where g.ma is not null),
  nhap as materialized (
    select d.ma_ch, d.barcode, d.ngay_xuat ngay, sum(d.sl_da_nhap) sl from dieu_chuyen_kho d
    where d.ma_ch = any(p_ch) and d.sl_da_nhap > 0 and d.ngay_xuat is not null group by 1, 2, 3),
  lop as materialized (
    select n.ma_ch, n.barcode, n.ngay, n.sl, sum(n.sl) over (partition by n.ma_ch, n.barcode order by n.ngay desc) - n.sl truoc from nhap n),
  tuoi as materialized (
    select t.ma_ch, t.barcode, t.ng, t.ma, t.ton,
      coalesce(sum(least(l.sl, t.ton - l.truoc)) filter (where l.truoc < t.ton), 0) sl_lop,
      coalesce(sum(least(l.sl, t.ton - l.truoc) * (v_nay - l.ngay)) filter (where l.truoc < t.ton), 0) ngay_lop,
      max(v_nay - l.ngay) filter (where l.truoc < t.ton) cu
    from ton t left join lop l on l.ma_ch = t.ma_ch and l.barcode = t.barcode
    group by 1, 2, 3, 4, 5),
  tg as (
    select u.ma_ch, u.ng, u.ma, sum(u.ton) ton, count(*) bt,
      round((sum(u.ngay_lop) + sum(u.ton - u.sl_lop) * v_cu)::numeric / sum(u.ton)) tuoi_tb,
      greatest(coalesce(max(u.cu), 0), case when bool_or(u.ton > u.sl_lop) then v_cu else 0 end) cu_nhat,
      bool_or(u.ton > u.sl_lop) cong
    from tuoi u group by 1, 2, 3),
  ban0 as materialized (
    select b.ma_ch, b.barcode, sum(b.so_luong) sl from ban_hang b where b.ma_ch = any(p_ch) and b.ngay between p_tu and p_den group by 1, 2),
  ban as (
    select b.ma_ch, g.ng, g.ma, greatest(sum(b.sl), 0) sl from ban0 b join g on g.barcode = b.barcode where g.ma is not null group by 1, 2, 3),
  x as (
    select coalesce(t.ma_ch, b.ma_ch) ma_ch, coalesce(t.ng, b.ng) ng, coalesce(t.ma, b.ma) ma, coalesce(t.ton, 0) ton, coalesce(b.sl, 0) sl,
      t.tuoi_tb, t.cu_nhat, coalesce(t.cong, false) cong, coalesce(t.bt, 0) bt
    from tg t full join ban b on b.ma_ch = t.ma_ch and b.ng = t.ng and b.ma = t.ma)
  select jsonb_build_object('nay', v_nay, 'nhap_tu', v_dau, 'ch', coalesce(jsonb_object_agg(y.ma_ch, y.ds), '{}')) from (
    select x.ma_ch, jsonb_agg(jsonb_build_array(x.ng, x.ma, x.ton, x.sl, x.tuoi_tb, x.cu_nhat, x.cong::int, x.bt) order by x.sl desc, x.ton desc, x.ma) ds
    from x where x.ton > 0 or x.sl > 0 group by 1) y);
end $$;

create or replace function chiahang.fn_in_ch_bc(p_token uuid, p_ch text[], p_tu date default '2026-10-01', p_den date default '2026-11-30',
  p_nganh text[] default '{BH,NV}', p_nhap_tu date default null)
returns jsonb language plpgsql stable security definer set search_path = chiahang, public as $$
declare u jsonb;
begin
  u := _fn_dt_u(p_token);
  if not coalesce((u->>'ql')::boolean, false) then raise exception 'Chỉ Điều phối / Quản trị in được báo cáo này'; end if;
  if p_tu is null or p_den is null or p_den < p_tu or p_den - p_tu > 400 then raise exception 'Kỳ tính sức bán không hợp lệ'; end if;
  if coalesce(cardinality(p_ch), 0) = 0 then return jsonb_build_object('ch', '{}'::jsonb); end if;
  if cardinality(p_ch) > 40 then raise exception 'Mỗi lần tối đa 40 cửa hàng'; end if;
  return _fn_in_ch_bc(p_ch, p_tu, p_den, coalesce(p_nganh, '{BH,NV}'), p_nhap_tu);
end $$;
grant execute on function chiahang.fn_in_ch_bc(uuid, text[], date, date, text[], date) to anon, authenticated;
revoke execute on function chiahang._fn_in_ch_bc(text[], date, date, text[], date) from anon, authenticated, public;
