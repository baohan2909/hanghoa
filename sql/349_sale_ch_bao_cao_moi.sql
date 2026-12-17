-- NEW - 3.212.0 (17/12/2026): SALE CỬA HÀNG — bộ báo cáo làm lại toàn bộ
-- Nguyên tắc chung: doanh thu của mỗi cửa hàng CHỈ tính từ ngày triển khai của chính cửa hàng đó.
--   t1 = ngày bắt đầu tính của cửa hàng = (chọn "Từ ngày triển khai": ngày triển khai) | (chọn kỳ: max(từ ngày, ngày triển khai))
--   n  = số ngày sale thực tế trong kỳ = đến − t1 + 1 · kỳ trước của cửa hàng = n ngày liền trước t1 (cùng độ dài)
--   Ngày trong kỳ mà trước ngày triển khai vẫn trả về để giao diện hiện (có đánh dấu) nhưng KHÔNG cộng vào tổng / trung bình.
-- Hàm:
--   fn_sale_ch_khung     : chiến dịch + danh sách cửa hàng (bộ lọc) + ngày có số bán mới nhất
--   fn_sale_ch_bc_dt     : thẻ Doanh thu — từng cửa hàng × từng ngày, tổng / TB theo ngày sale, kỳ trước cùng độ dài, đơn, hàng sale, tồn
--   fn_sale_ch_bc_hq     : thẻ Hiệu quả chiến dịch — trước (30 ngày trước triển khai) / sau (từ triển khai) từng cửa hàng,
--                          đối chứng theo từng đợt (cửa hàng ngoài chiến dịch, cùng mốc ngày), doanh thu theo ngày so với ngày triển khai
--   fn_sale_ch_bc_sp     : thẻ Sản phẩm — theo mẫu: bán, kỳ trước, xu hướng, tỷ trọng theo khu vực, cửa hàng bán nhiều nhất, tồn, kho tổng
--   fn_sale_ch_bc_sp_ct  : chi tiết 1 mẫu — từng cửa hàng + từng mã (size)
-- Hàm nội bộ _fn_sale_ch_bc_* (không token, chỉ máy chủ gọi được) + hàm công khai fn_sale_ch_bc_* = kiểm quyền rồi gọi hàm nội bộ.
-- Chỉ Điều phối / Quản trị. Không DROP, không DELETE.

create or replace function chiahang._fn_sale_ch_quyen(p_token uuid)
returns void language plpgsql stable security definer set search_path = chiahang, public as $$
declare u jsonb;
begin
  u := _fn_dt_u(p_token);
  if not coalesce((u->>'ql')::boolean, false) then raise exception 'Chỉ Điều phối / Quản trị xem được báo cáo này'; end if;
end $$;
revoke execute on function chiahang._fn_sale_ch_quyen(uuid) from public, anon, authenticated;

-- 0) Khung: chiến dịch + danh sách cửa hàng
create or replace function chiahang.fn_sale_ch_khung(p_token uuid, p_chien_dich int default 1)
returns jsonb language plpgsql stable security definer set search_path = chiahang, public as $$
begin
  perform _fn_sale_ch_quyen(p_token);
  return jsonb_build_object(
    'chien_dich', (select to_jsonb(x) || jsonb_build_object(
        'so_ch', (select count(*) from sale_ch_ds where chien_dich_id = p_chien_dich),
        'so_ma', (select count(*) from sale_ch_sp where chien_dich_id = p_chien_dich)) from sale_ch x where x.id = p_chien_dich),
    'moi', (select max(ngay) from ban_hang where ngay between current_date - 10 and current_date),
    'hom_nay', current_date,
    'ds_ch', coalesce((select jsonb_agg(jsonb_build_object('ma', d.ma_ch, 'ten', c.ten, 'kv', d.khu_vuc, 'nhom', d.nhom, 'bat_dau', d.bat_dau) order by d.khu_vuc, c.ten)
        from sale_ch_ds d join cua_hang c on c.ma_ch = d.ma_ch where d.chien_dich_id = p_chien_dich), '[]'::jsonb));
end $$;

-- cửa sổ tính của từng cửa hàng (dùng chung 3 hàm dưới)
create or replace function chiahang._fn_sale_ch_cs(p_tu date, p_den date, p_ds_ch text[], p_chien_dich int)
returns table(ma_ch text, ten text, kv text, nhom text, bat_dau date, t1 date, n int)
language sql stable security definer set search_path = chiahang, public as $$
  select d.ma_ch, c.ten, d.khu_vuc, d.nhom, d.bat_dau, x.t1, greatest(p_den - x.t1 + 1, 0)::int
  from sale_ch_ds d join cua_hang c on c.ma_ch = d.ma_ch
  cross join lateral (select case when p_tu is null then coalesce(d.bat_dau, (select s.bat_dau from sale_ch s where s.id = p_chien_dich))
                                  else greatest(p_tu, coalesce(d.bat_dau, p_tu)) end t1) x
  where d.chien_dich_id = p_chien_dich and (p_ds_ch is null or d.ma_ch = any(p_ds_ch))
$$;
revoke execute on function chiahang._fn_sale_ch_cs(date, date, text[], int) from public, anon, authenticated;

-- 1) DOANH THU
create or replace function chiahang._fn_sale_ch_bc_dt(p_tu date default null, p_den date default null, p_ds_ch text[] default null, p_chien_dich int default 1)
returns jsonb language plpgsql stable security definer set search_path = chiahang, public set statement_timeout = '30s' as $$
declare v_moi date; v_den date; v_p date; v_tu date; v_min date; v_ch text[]; v_kt jsonb; v jsonb;
begin
  select max(ngay) into v_moi from ban_hang where ngay between current_date - 10 and current_date;
  v_den := least(coalesce(p_den, v_moi, current_date), current_date);
  v_p := case when p_tu is not null then least(p_tu, v_den) end;   -- null = từ ngày triển khai của từng cửa hàng (least() bỏ qua null nên phải dùng case)
  select array_agg(w.ma_ch), coalesce(v_p, min(w.t1) filter (where w.t1 <= v_den), v_den), min(w.t1 - greatest(w.n, 1))
    into v_ch, v_tu, v_min from _fn_sale_ch_cs(v_p, v_den, p_ds_ch, p_chien_dich) w;
  v_ch := coalesce(v_ch, '{}');
  v_kt := _fn_sale_ch_xb(v_ch, v_den, v_den, coalesce(v_moi, current_date));   -- tồn · mẫu hết / sắp hết / không bán 30 ngày (SQL 348)
  with w as materialized (select * from _fn_sale_ch_cs(v_p, v_den, p_ds_ch, p_chien_dich)),
  sp as (select s.barcode from sale_ch_sp s where s.chien_dich_id = p_chien_dich),
  b as materialized (
    select b.ma_ch, b.ngay, b.so_don, b.so_luong sl, b.so_luong * coalesce(nullif(b.gia_sale, 0), b.gia_ban, 0) dt, (s.barcode is not null) la_sale
    from ban_hang b left join sp s on s.barcode = b.barcode
    where b.ma_ch = any(v_ch) and b.ngay between least(coalesce(v_min, v_tu), v_tu) and v_den),
  ng as (select b.ma_ch, b.ngay, sum(b.dt) dt, sum(b.sl) sl, coalesce(sum(b.dt) filter (where b.la_sale), 0) dt_hs
         from b where b.ngay between v_tu and v_den group by 1, 2),
  k as (
    select w.ma_ch,
      sum(b.dt) filter (where b.ngay between w.t1 and v_den) dt,
      sum(b.sl) filter (where b.ngay between w.t1 and v_den) sl,
      count(distinct b.so_don) filter (where b.ngay between w.t1 and v_den and b.sl > 0) don,
      sum(b.dt) filter (where b.ngay between w.t1 and v_den and b.la_sale) dt_hs,
      sum(b.sl) filter (where b.ngay between w.t1 and v_den and b.la_sale) sl_hs,
      sum(b.dt) filter (where b.ngay between w.t1 - w.n and w.t1 - 1) dt0,
      sum(b.sl) filter (where b.ngay between w.t1 - w.n and w.t1 - 1) sl0,
      count(distinct b.so_don) filter (where b.ngay between w.t1 - w.n and w.t1 - 1 and b.sl > 0) don0
    from w left join b on b.ma_ch = w.ma_ch group by w.ma_ch),
  ts as (select t.ma_ch, sum(t.ton_hien_tai) ton_sale, count(*) so_ma_ton from ton_kho t join sp on sp.barcode = t.barcode
         where t.ma_ch = any(v_ch) and t.ton_hien_tai > 0 group by 1),
  xb as (select e->>'ma' ma, e from jsonb_array_elements(v_kt->'ds') e)
  select jsonb_build_object(
    'tu', v_tu, 'den', v_den, 'moi', v_moi, 'kieu', case when p_tu is null then 'tk' else 'ky' end, 'luc_ton', v_kt->'luc_ton',
    'ds', coalesce((select jsonb_agg(jsonb_build_object(
        'ma', w.ma_ch, 'ten', w.ten, 'kv', w.kv, 'nhom', w.nhom, 'bat_dau', w.bat_dau, 't1', w.t1, 'n', w.n,
        'dt', coalesce(k.dt, 0), 'sl', coalesce(k.sl, 0), 'don', coalesce(k.don, 0), 'dt_hs', coalesce(k.dt_hs, 0), 'sl_hs', coalesce(k.sl_hs, 0),
        'dt0', coalesce(k.dt0, 0), 'sl0', coalesce(k.sl0, 0), 'don0', coalesce(k.don0, 0),
        'ton', coalesce((xb.e->>'ton')::int, 0), 'dut', coalesce((xb.e->>'dut')::int, 0), 'sap', coalesce((xb.e->>'sap')::int, 0),
        'khong', coalesce((xb.e->>'khong')::int, 0), 'ton_sale', coalesce(ts.ton_sale, 0), 'so_ma_ton', coalesce(ts.so_ma_ton, 0))
        order by coalesce(k.dt, 0) desc, w.ten)
      from w left join k on k.ma_ch = w.ma_ch left join ts on ts.ma_ch = w.ma_ch left join xb on xb.ma = w.ma_ch), '[]'::jsonb),
    'ngay', coalesce((select jsonb_agg(jsonb_build_array(ng.ma_ch, ng.ngay, ng.dt, ng.sl, ng.dt_hs) order by ng.ma_ch, ng.ngay) from ng), '[]'::jsonb))
  into v;
  return v;
end $$;

-- 2) HIỆU QUẢ CHIẾN DỊCH
create or replace function chiahang._fn_sale_ch_bc_hq(p_den date default null, p_ds_ch text[] default null, p_chien_dich int default 1)
returns jsonb language plpgsql stable security definer set search_path = chiahang, public set statement_timeout = '30s' as $$
declare v_moi date; v_den date; v_nt constant int := 30; v_dau date; v_ch text[]; v jsonb;
begin
  select max(ngay) into v_moi from ban_hang where ngay between current_date - 10 and current_date;
  v_den := least(coalesce(p_den, v_moi, current_date), current_date);
  select array_agg(d.ma_ch), min(d.bat_dau) into v_ch, v_dau from sale_ch_ds d
   where d.chien_dich_id = p_chien_dich and d.bat_dau <= v_den and (p_ds_ch is null or d.ma_ch = any(p_ds_ch));
  v_ch := coalesce(v_ch, '{}');
  with w as materialized (
    select d.ma_ch, c.ten, d.khu_vuc kv, d.nhom, d.bat_dau b, (v_den - d.bat_dau + 1) n_sau
    from sale_ch_ds d join cua_hang c on c.ma_ch = d.ma_ch where d.chien_dich_id = p_chien_dich and d.ma_ch = any(v_ch)),
  sp as (select s.barcode from sale_ch_sp s where s.chien_dich_id = p_chien_dich),
  b as materialized (
    select b.ma_ch, b.ngay, b.so_don, b.so_luong sl, b.so_luong * coalesce(nullif(b.gia_sale, 0), b.gia_ban, 0) dt, (s.barcode is not null) la_sale
    from ban_hang b left join sp s on s.barcode = b.barcode
    where b.ma_ch = any(v_ch) and b.ngay between v_dau - v_nt and v_den),
  k as (
    select w.ma_ch,
      jsonb_build_array(coalesce(sum(b.dt) filter (where b.ngay < w.b), 0), coalesce(sum(b.dt) filter (where b.ngay < w.b and b.la_sale), 0),
        coalesce(sum(b.sl) filter (where b.ngay < w.b), 0), coalesce(sum(b.sl) filter (where b.ngay < w.b and b.la_sale), 0),
        count(distinct b.so_don) filter (where b.ngay < w.b and b.sl > 0)) t,
      jsonb_build_array(coalesce(sum(b.dt) filter (where b.ngay >= w.b), 0), coalesce(sum(b.dt) filter (where b.ngay >= w.b and b.la_sale), 0),
        coalesce(sum(b.sl) filter (where b.ngay >= w.b), 0), coalesce(sum(b.sl) filter (where b.ngay >= w.b and b.la_sale), 0),
        count(distinct b.so_don) filter (where b.ngay >= w.b and b.sl > 0)) s
    from w left join b on b.ma_ch = w.ma_ch and b.ngay between w.b - v_nt and v_den group by w.ma_ch),
  kn as (select w.ma_ch, (b.ngay - w.b) kk, sum(b.dt) dt from w join b on b.ma_ch = w.ma_ch and b.ngay between w.b - v_nt and v_den group by 1, 2),
  -- đối chứng: cửa hàng ngoài chiến dịch đang hoạt động, có bán ở cả 2 giai đoạn của từng đợt
  dot as (select distinct d.bat_dau b from sale_ch_ds d where d.chien_dich_id = p_chien_dich and d.bat_dau <= v_den),
  dc_ch as (select c3.ma_ch from cua_hang c3 where c3.hoat_dong and (c3.ma_ch like 'CH%' or c3.ma_ch like 'DB%')
              and not exists (select 1 from sale_ch_ds d where d.chien_dich_id = p_chien_dich and d.ma_ch = c3.ma_ch)),
  dcd as materialized (
    select b.ma_ch, b.ngay, sum(b.so_luong * coalesce(nullif(b.gia_sale, 0), b.gia_ban, 0)) dt, sum(b.so_luong) sl,
           count(distinct b.so_don) filter (where b.so_luong > 0) don
    from ban_hang b where b.ma_ch in (select ma_ch from dc_ch) and b.ngay between (select min(b) from dot) - v_nt and v_den group by 1, 2),
  dcs as (
    select dot.b, d.ma_ch,
      sum(d.dt) filter (where d.ngay < dot.b) t_dt, sum(d.sl) filter (where d.ngay < dot.b) t_sl, sum(d.don) filter (where d.ngay < dot.b) t_don,
      sum(d.dt) filter (where d.ngay >= dot.b) s_dt, sum(d.sl) filter (where d.ngay >= dot.b) s_sl, sum(d.don) filter (where d.ngay >= dot.b) s_don
    from dot join dcd d on d.ngay between dot.b - v_nt and v_den group by 1, 2
    having sum(d.dt) filter (where d.ngay < dot.b) > 0 and sum(d.dt) filter (where d.ngay >= dot.b) > 0),
  dc as (select dcs.b, count(*) so_ch, sum(t_dt) t_dt, sum(t_sl) t_sl, sum(t_don) t_don, sum(s_dt) s_dt, sum(s_sl) s_sl, sum(s_don) s_don from dcs group by 1),
  dcn as (select dcs.b, (d.ngay - dcs.b) kk, sum(d.dt) dt from dcs join dcd d on d.ma_ch = dcs.ma_ch and d.ngay between dcs.b - v_nt and v_den group by 1, 2)
  select jsonb_build_object(
    'den', v_den, 'n_truoc', v_nt,
    'ds', coalesce((select jsonb_agg(jsonb_build_object('ma', w.ma_ch, 'ten', w.ten, 'kv', w.kv, 'nhom', w.nhom, 'bat_dau', w.b, 'n_sau', w.n_sau, 't', k.t, 's', k.s) order by w.kv, w.ten)
        from w join k on k.ma_ch = w.ma_ch), '[]'::jsonb),
    'ngay', coalesce((select jsonb_agg(jsonb_build_array(kn.ma_ch, kn.kk, kn.dt)) from kn), '[]'::jsonb),
    'dc', coalesce((select jsonb_agg(jsonb_build_object('b', dc.b, 'so_ch', dc.so_ch, 'n_sau', v_den - dc.b + 1,
        't', jsonb_build_array(dc.t_dt, dc.t_sl, dc.t_don), 's', jsonb_build_array(dc.s_dt, dc.s_sl, dc.s_don),
        'ngay', (select jsonb_agg(jsonb_build_array(x.kk, x.dt) order by x.kk) from dcn x where x.b = dc.b)) order by dc.b) from dc), '[]'::jsonb),
    'chua', coalesce((select jsonb_agg(jsonb_build_object('ma', d.ma_ch, 'ten', c.ten, 'bat_dau', d.bat_dau) order by c.ten)
        from sale_ch_ds d join cua_hang c on c.ma_ch = d.ma_ch
        where d.chien_dich_id = p_chien_dich and (p_ds_ch is null or d.ma_ch = any(p_ds_ch)) and (d.bat_dau is null or d.bat_dau > v_den)), '[]'::jsonb))
  into v;
  return v;
end $$;

-- 3) SẢN PHẨM theo mẫu
create or replace function chiahang._fn_sale_ch_bc_sp(p_tu date default null, p_den date default null, p_ds_ch text[] default null, p_chien_dich int default 1)
returns jsonb language plpgsql stable security definer set search_path = chiahang, public set statement_timeout = '30s' as $$
declare v_moi date; v_den date; v_p date; v_tu date; v_min date; v_ch text[]; v_kho text[]; v_nb int; v_d int; v jsonb;
begin
  select max(ngay) into v_moi from ban_hang where ngay between current_date - 10 and current_date;
  v_den := least(coalesce(p_den, v_moi, current_date), current_date);
  v_p := case when p_tu is not null then least(p_tu, v_den) end;
  select array_agg(w.ma_ch), coalesce(v_p, min(w.t1) filter (where w.t1 <= v_den), v_den), min(w.t1 - greatest(w.n, 1))
    into v_ch, v_tu, v_min from _fn_sale_ch_cs(v_p, v_den, p_ds_ch, p_chien_dich) w;
  v_ch := coalesce(v_ch, '{}');
  select array(select value from jsonb_each_text(gia_tri)) into v_kho from tham_so where key = 'kho_tong_ma' and pham_vi = 'GLOBAL';
  v_d := v_den - v_tu + 1; v_nb := least(v_d, 14);
  with w as materialized (select * from _fn_sale_ch_cs(v_p, v_den, p_ds_ch, p_chien_dich)),
  spm as materialized (select * from _fn_xb_sp_map()),
  sp as materialized (select s.barcode, s.gia_sale, s.gia_goc, m.mm from sale_ch_sp s left join spm m on m.barcode = s.barcode where s.chien_dich_id = p_chien_dich),
  b as materialized (
    select b.ma_ch, w.ten, w.kv, b.ngay, b.barcode, m.mm, m.ng, b.so_luong sl, b.so_luong * coalesce(nullif(b.gia_sale, 0), b.gia_ban, 0) dt,
           (b.ngay >= w.t1) ky
    from ban_hang b join w on w.ma_ch = b.ma_ch join spm m on m.barcode = b.barcode
    where b.ma_ch = any(v_ch) and b.ngay between least(coalesce(v_min, v_tu), v_tu) and v_den
      and (b.ngay between w.t1 and v_den or b.ngay between w.t1 - w.n and w.t1 - 1)),
  a as (select b.mm, max(b.ng) ng, sum(b.sl) filter (where b.ky) sl, sum(b.dt) filter (where b.ky) dt, sum(b.sl) filter (where not b.ky) sl0,
               count(distinct b.ma_ch) filter (where b.ky and b.sl > 0) so_ch, count(distinct b.barcode) filter (where b.ky and b.sl > 0) so_ma
        from b group by b.mm),
  xh as (select b.mm, least(((b.ngay - v_tu) * v_nb) / v_d, v_nb - 1) o, sum(b.sl) sl from b where b.ky group by 1, 2),
  kv as (select b.mm, b.kv, sum(b.sl) sl from b where b.ky group by 1, 2 having sum(b.sl) > 0),
  tch as (select distinct on (b.mm) b.mm, b.ten, sum(b.sl) sl from b where b.ky group by b.mm, b.ten having sum(b.sl) > 0 order by b.mm, sum(b.sl) desc),
  ton as (select m.mm, sum(t.ton_hien_tai) ton, count(distinct t.ma_ch) so_ch_ton from ton_kho t join spm m on m.barcode = t.barcode
          where t.ma_ch = any(v_ch) and t.ton_hien_tai > 0 group by 1),
  kho as (select m.mm, sum(t.ton_hien_tai) kho from ton_kho t join spm m on m.barcode = t.barcode
          where t.ma_ch = any(v_kho) and t.ton_hien_tai > 0 group by 1),
  gsp as (select sp.mm, min(sp.gia_sale) g1, max(sp.gia_sale) g2, max(sp.gia_goc) goc from sp where sp.mm is not null group by 1),
  mau as (select coalesce(a.mm, g.mm) mm from a full join gsp g on g.mm = a.mm),
  m1 as (select distinct on (mm) mm, ng, hinh, gny from spm order by mm, gny desc nulls last)
  select jsonb_build_object('tu', v_tu, 'den', v_den, 'nb', v_nb, 'so_ngay', v_d,
    'ds', coalesce((select jsonb_agg(jsonb_build_array(
        mau.mm, coalesce(a.ng, m1.ng), m1.hinh, coalesce(a.sl, 0), coalesce(a.dt, 0), coalesce(a.sl0, 0),
        (select jsonb_agg(coalesce(x.sl, 0) order by g) from generate_series(0, v_nb - 1) g left join xh x on x.mm = mau.mm and x.o = g),
        (select jsonb_object_agg(kv.kv, kv.sl) from kv where kv.mm = mau.mm),
        tch.ten, tch.sl, (g.mm is not null), g.g1, g.g2, coalesce(g.goc, m1.gny),
        coalesce(a.so_ch, 0), coalesce(ton.ton, 0), coalesce(ton.so_ch_ton, 0), coalesce(kho.kho, 0), coalesce(a.so_ma, 0))
        order by coalesce(a.sl, 0) desc, mau.mm)
      from mau left join a on a.mm = mau.mm left join gsp g on g.mm = mau.mm left join m1 on m1.mm = mau.mm
        left join tch on tch.mm = mau.mm left join ton on ton.mm = mau.mm left join kho on kho.mm = mau.mm
      -- bỏ túi giấy / hàng tặng (doanh thu 0); giữ mã sale còn tồn mà chưa bán
      where coalesce(a.dt, 0) > 0 or (coalesce(a.sl0, 0) > 0 and coalesce(m1.gny, 0) > 0) or (g.mm is not null and coalesce(ton.ton, 0) > 0)), '[]'::jsonb))
  into v;
  return v;
end $$;

-- 4) Chi tiết 1 mẫu: từng cửa hàng + từng mã
create or replace function chiahang._fn_sale_ch_bc_sp_ct(p_mm text, p_tu date default null, p_den date default null, p_ds_ch text[] default null, p_chien_dich int default 1)
returns jsonb language plpgsql stable security definer set search_path = chiahang, public set statement_timeout = '20s' as $$
declare v_moi date; v_den date; v_tu date; v_min date; v_ch text[]; v jsonb;
begin
  select max(ngay) into v_moi from ban_hang where ngay between current_date - 10 and current_date;
  v_den := least(coalesce(p_den, v_moi, current_date), current_date);
  v_tu := case when p_tu is not null then least(p_tu, v_den) end;
  select array_agg(w.ma_ch), min(w.t1 - greatest(w.n, 1)) into v_ch, v_min from _fn_sale_ch_cs(v_tu, v_den, p_ds_ch, p_chien_dich) w;
  v_ch := coalesce(v_ch, '{}');
  with w as materialized (select * from _fn_sale_ch_cs(v_tu, v_den, p_ds_ch, p_chien_dich)),
  bc as materialized (select m.barcode, m.ma from _fn_xb_sp_map() m where m.mm = p_mm),
  b as (select b.ma_ch, b.barcode, b.so_luong sl, b.so_luong * coalesce(nullif(b.gia_sale, 0), b.gia_ban, 0) dt, (b.ngay >= w.t1) ky
        from ban_hang b join w on w.ma_ch = b.ma_ch join bc on bc.barcode = b.barcode
        where b.ma_ch = any(v_ch) and b.ngay between v_min and v_den and (b.ngay between w.t1 and v_den or b.ngay between w.t1 - w.n and w.t1 - 1)),
  t as (select t.ma_ch, t.barcode, t.ton_hien_tai ton from ton_kho t join bc on bc.barcode = t.barcode where t.ma_ch = any(v_ch) and t.ton_hien_tai > 0)
  select jsonb_build_object('mm', p_mm,
    'ch', coalesce((select jsonb_agg(jsonb_build_object('ma', w.ma_ch, 'ten', w.ten, 'kv', w.kv, 'n', w.n,
          'sl', coalesce((select sum(b.sl) from b where b.ma_ch = w.ma_ch and b.ky), 0),
          'dt', coalesce((select sum(b.dt) from b where b.ma_ch = w.ma_ch and b.ky), 0),
          'sl0', coalesce((select sum(b.sl) from b where b.ma_ch = w.ma_ch and not b.ky), 0),
          'ton', coalesce((select sum(t.ton) from t where t.ma_ch = w.ma_ch), 0)))
        from w where exists (select 1 from b where b.ma_ch = w.ma_ch) or exists (select 1 from t where t.ma_ch = w.ma_ch)), '[]'::jsonb),
    'ma', coalesce((select jsonb_agg(jsonb_build_object('bc', bc.barcode, 'ma', bc.ma,
          'sl', coalesce((select sum(b.sl) from b where b.barcode = bc.barcode and b.ky), 0),
          'ton', coalesce((select sum(t.ton) from t where t.barcode = bc.barcode), 0),
          'gia_sale', (select s.gia_sale from sale_ch_sp s where s.chien_dich_id = p_chien_dich and s.barcode = bc.barcode)) order by bc.ma)
        from bc where exists (select 1 from b where b.barcode = bc.barcode) or exists (select 1 from t where t.barcode = bc.barcode)), '[]'::jsonb))
  into v;
  return v;
end $$;

revoke execute on function chiahang._fn_sale_ch_bc_dt(date, date, text[], int) from public, anon, authenticated;
revoke execute on function chiahang._fn_sale_ch_bc_hq(date, text[], int) from public, anon, authenticated;
revoke execute on function chiahang._fn_sale_ch_bc_sp(date, date, text[], int) from public, anon, authenticated;
revoke execute on function chiahang._fn_sale_ch_bc_sp_ct(text, date, date, text[], int) from public, anon, authenticated;

-- Hàm công khai: kiểm quyền rồi gọi hàm nội bộ
create or replace function chiahang.fn_sale_ch_bc_dt(p_token uuid, p_tu date default null, p_den date default null, p_ds_ch text[] default null, p_chien_dich int default 1)
returns jsonb language plpgsql stable security definer set search_path = chiahang, public as $$
begin perform _fn_sale_ch_quyen(p_token); return _fn_sale_ch_bc_dt(p_tu, p_den, p_ds_ch, p_chien_dich); end $$;
create or replace function chiahang.fn_sale_ch_bc_hq(p_token uuid, p_den date default null, p_ds_ch text[] default null, p_chien_dich int default 1)
returns jsonb language plpgsql stable security definer set search_path = chiahang, public as $$
begin perform _fn_sale_ch_quyen(p_token); return _fn_sale_ch_bc_hq(p_den, p_ds_ch, p_chien_dich); end $$;
create or replace function chiahang.fn_sale_ch_bc_sp(p_token uuid, p_tu date default null, p_den date default null, p_ds_ch text[] default null, p_chien_dich int default 1)
returns jsonb language plpgsql stable security definer set search_path = chiahang, public as $$
begin perform _fn_sale_ch_quyen(p_token); return _fn_sale_ch_bc_sp(p_tu, p_den, p_ds_ch, p_chien_dich); end $$;
create or replace function chiahang.fn_sale_ch_bc_sp_ct(p_token uuid, p_mm text, p_tu date default null, p_den date default null, p_ds_ch text[] default null, p_chien_dich int default 1)
returns jsonb language plpgsql stable security definer set search_path = chiahang, public as $$
begin perform _fn_sale_ch_quyen(p_token); return _fn_sale_ch_bc_sp_ct(p_mm, p_tu, p_den, p_ds_ch, p_chien_dich); end $$;
