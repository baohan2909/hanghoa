-- ============================================================================
-- 314 · NEW - 3.175.0: TikTok Shop › SO SÁNH KÊNH
--   So sánh các NHÓM người bán với nhau (Cửa hàng / Kênh công ty / Đội sale / Nhà sáng tạo ngoài /
--   Không qua người bán / Khác / Chưa gán) — tổng thể hoặc từng MẢNG (LIVE / Video / Trưng bày / Chưa rõ nguồn),
--   theo NGÀY / TUẦN / THÁNG (1 ngày → theo GIỜ), kèm KỲ TRƯỚC cùng độ dài để so ▲▼.
--   Doanh thu = MỘT LOẠI DUY NHẤT như mọi nơi (SQL 283): giá niêm yết − shop giảm, chỉ phần hợp lệ (× hs).
--   Nhóm của 1 dòng đơn = nhóm của ID người bán (tt_creator): loai CH/DOISALE/KENH/KOL/KHAC;
--     chưa có loai mà có cửa hàng → DOISALE… = Đội sale, còn lại = Cửa hàng; không có ID = KHONG; có ID chưa gán = CHUA_GAN.
--   Chỉ ĐỌC. Nhớ kết quả trong tt_bc_nho (khoá 'ss|…') như fn_tt_bao_cao.
-- ============================================================================

create or replace function chiahang._fn_tt_ss(p_tu date, p_den date, p_buoc text, p_dm jsonb default null)
returns jsonb language plpgsql stable set search_path = chiahang, public set work_mem = '64MB' as $$
declare v_t0 date := p_tu - (p_den - p_tu + 1); v_loc jsonb; v_kq jsonb;
begin
  v_loc := jsonb_build_object('tu', v_t0, 'den', p_den)
        || case when jsonb_typeof(p_dm) = 'array' and jsonb_array_length(p_dm) > 0 then jsonb_build_object('dm', p_dm) else '{}'::jsonb end;
  with l as materialized (   -- kỳ này + kỳ trước, 1 dòng / dòng đơn
    select x.ma_don, x.sku_id, x.ngay, x.tao_luc, coalesce(x.ma_me, x.seller_sku, '?') ma, x.ten_sp, coalesce(x.danh_muc, '?') nganh,
      x.kenh m, x.nb, x.gt, x.la_huy, x.sl_ban sl, (x.tien_truoc_giam - coalesce(x.giam_shop, 0)) * x.hs dt, x.ma_ch,
      case when x.nb = '' then 'KHONG' when x.loai in ('CH', 'DOISALE', 'KENH', 'KOL', 'KHAC') then x.loai
           when x.ma_ch like 'DOISALE%' then 'DOISALE' when x.ma_ch <> '' then 'CH' else 'CHUA_GAN' end g,
      x.ngay >= p_tu ky
    from _fn_tt_dong(v_loc) x),
  c as materialized (
    select l.*, case when p_buoc = 'gio' then lpad(extract(hour from l.tao_luc at time zone 'Asia/Ho_Chi_Minh')::int::text, 2, '0')
                     when p_buoc = 'tuan' then date_trunc('week', l.ngay)::date::text
                     when p_buoc = 'thang' then to_char(l.ngay, 'YYYY-MM') else l.ngay::text end k,
      extract(hour from l.tao_luc at time zone 'Asia/Ho_Chi_Minh')::int h
    from l where l.ky),
  s as (select case when grouping(g) = 1 then '*' else g end g, k, case when grouping(m) = 1 then '*' else m end m,
          round(sum(dt)) dt, sum(sl) sl, count(distinct ma_don) filter (where not la_huy) don
        from c group by grouping sets ((g, k, m), (g, k), (k, m), (k))),
  tg as (select ky, case when grouping(g) = 1 then '*' else g end g, case when grouping(m) = 1 then '*' else m end m,
          round(sum(dt)) dt, sum(sl) sl, count(distinct ma_don) filter (where not la_huy) don,
          count(distinct ma_don) filter (where la_huy) huy,
          count(distinct nb) filter (where nb <> '' and not la_huy and sl > 0) so_id,
          round(coalesce(sum(dt) filter (where gt), 0)) dt_gt,
          count(distinct ma) filter (where not la_huy and sl > 0) so_ma
        from l group by grouping sets ((ky, g, m), (ky, g), (ky, m), (ky))),
  gi as (select case when grouping(g) = 1 then '*' else g end g, case when grouping(m) = 1 then '*' else m end m, h,
          round(sum(dt)) dt, sum(sl) sl
        from c group by grouping sets ((g, m, h), (g, h), (m, h), (h))),
  ng as (select case when grouping(g) = 1 then '*' else g end g, case when grouping(m) = 1 then '*' else m end m, nganh,
          round(sum(dt)) dt, sum(sl) sl
        from c group by grouping sets ((g, m, nganh), (g, nganh), (m, nganh), (nganh))),
  idx as (select nb, ky, case when grouping(m) = 1 then '*' else m end m, max(g) g, max(ma_ch) ma_ch,
          round(sum(dt)) dt, sum(sl) sl, count(distinct ma_don) filter (where not la_huy) don
        from l where nb <> '' group by grouping sets ((nb, ky, m), (nb, ky))),
  idj as (select nb, max(g) g, max(ma_ch) ma_ch,
          coalesce(jsonb_object_agg(m, jsonb_build_array(dt, sl, don)) filter (where ky), '{}'::jsonb) a,
          coalesce(jsonb_object_agg(m, jsonb_build_array(dt, sl, don)) filter (where not ky), '{}'::jsonb) b
        from idx group by nb),
  spx as (select case when grouping(g) = 1 then '*' else g end g, case when grouping(m) = 1 then '*' else m end m, ma,
          max(ten_sp) ten, round(sum(dt)) dt, sum(sl) sl
        from c where not la_huy group by grouping sets ((g, m, ma), (g, ma), (m, ma), (ma))),
  spr as (select g, m, ma, ten, dt, sl, row_number() over (partition by g, m order by dt desc nulls last, sl desc, ma) r from spx where sl > 0),
  vd as (select l.ky, case when grouping(l.g) = 1 then '*' else l.g end g, count(distinct dd.nd_id) so_video
        from l join tt_don_dong dd on dd.ma_don = l.ma_don and dd.sku_id = l.sku_id
        where l.m = 'video' and not l.la_huy and l.sl > 0 and dd.nd_id is not null
        group by grouping sets ((l.ky, l.g), (l.ky))),
  lv as (select ky, case when grouping(g) = 1 then '*' else g end g, count(*) so_phien, coalesce(sum(xem), 0) xem
        from (select tl.ngay >= p_tu ky, tl.nguoi_xem xem,
                case when cr.loai in ('CH', 'DOISALE', 'KENH', 'KOL', 'KHAC') then cr.loai when cr.ma_ch like 'DOISALE%' then 'DOISALE'
                     when cr.ma_ch is not null then 'CH' else 'CHUA_GAN' end g
              from tt_live tl left join tt_creator cr on cr.handle = tl.username
              where tl.ngay between v_t0 and p_den and tl.username is not null) z
        group by grouping sets ((ky, g), (ky))),
  kvx as (select kv, ky, case when grouping(m) = 1 then '*' else m end m, round(sum(dt)) dt, sum(sl) sl,
          count(distinct nb) filter (where sl > 0) so_id
        from (select coalesce(ch.khu_vuc, 'Chưa rõ khu vực') kv, l.* from l join cua_hang ch on ch.ma_ch = l.ma_ch where l.g = 'CH') z
        group by grouping sets ((kv, ky, m), (kv, ky)))
  select jsonb_build_object(
    'tu', p_tu, 'den', p_den, 'tu_truoc', v_t0, 'den_truoc', p_tu - 1, 'buoc', p_buoc,
    'ky', (select coalesce(jsonb_agg(jsonb_build_array(k, n) order by k), '[]'::jsonb) from (
        select case when p_buoc = 'gio' then lpad(h::text, 2, '0') else k end k, n from (
          select case p_buoc when 'tuan' then date_trunc('week', d)::date::text when 'thang' then to_char(d, 'YYYY-MM') else d::date::text end k,
                 count(*)::int n, null::int h
          from generate_series(p_tu, p_den, interval '1 day') d where p_buoc <> 'gio' group by 1
          union all select null, 1, h from generate_series(0, 23) h where p_buoc = 'gio') y) z),
    's', (select coalesce(jsonb_agg(jsonb_build_array(g, k, m, dt, sl, don)), '[]'::jsonb) from s),
    'tong', (select coalesce(jsonb_agg(jsonb_build_array(g, m, dt, sl, don, huy, so_id, dt_gt, so_ma)), '[]'::jsonb) from tg where ky),
    'truoc', (select coalesce(jsonb_agg(jsonb_build_array(g, m, dt, sl, don, huy, so_id, dt_gt, so_ma)), '[]'::jsonb) from tg where not ky),
    'gio', (select coalesce(jsonb_agg(jsonb_build_array(g, m, h, dt, sl)), '[]'::jsonb) from gi),
    'nganh', (select coalesce(jsonb_agg(jsonb_build_array(g, m, nganh, dt, sl)), '[]'::jsonb) from ng),
    'id', (select coalesce(jsonb_agg(jsonb_build_object('nb', i.nb, 'g', i.g, 'ma_ch', nullif(i.ma_ch, ''), 'ten', cr.ten, 'ten_ch', ch.ten,
              'kv', ch.khu_vuc, 'a', i.a, 'b', i.b)), '[]'::jsonb)
           from idj i left join tt_creator cr on cr.handle = i.nb left join cua_hang ch on ch.ma_ch = nullif(i.ma_ch, '')),
    'sp', (select coalesce(jsonb_agg(jsonb_build_array(g, m, ma, ten, dt, sl)), '[]'::jsonb) from spr where r <= 10),
    'nd', (select coalesce(jsonb_object_agg(g, o), '{}'::jsonb) from (
        select coalesce(a.g, b.g) g, jsonb_build_object(
            'so_video', coalesce(max(a.so_video) filter (where a.ky), 0), 'so_video0', coalesce(max(a.so_video) filter (where not a.ky), 0),
            'so_phien', coalesce(max(b.so_phien) filter (where b.ky), 0), 'so_phien0', coalesce(max(b.so_phien) filter (where not b.ky), 0),
            'xem', coalesce(max(b.xem) filter (where b.ky), 0), 'xem0', coalesce(max(b.xem) filter (where not b.ky), 0)) o
        from vd a full join lv b on b.g = a.g and b.ky = a.ky group by 1) z),
    'kv', (select coalesce(jsonb_agg(jsonb_build_array(kv, m, a.dt, a.sl, a.so_id, b.dt, b.sl)), '[]'::jsonb) from (
        select kv, m, max(dt) filter (where ky) dt, max(sl) filter (where ky) sl, max(so_id) filter (where ky) so_id from kvx group by 1, 2) a
        full join (select kv, m, max(dt) filter (where not ky) dt, max(sl) filter (where not ky) sl from kvx group by 1, 2) b using (kv, m))
  ) into v_kq;
  return v_kq;
end $$;

revoke all on function chiahang._fn_tt_ss(date, date, text, jsonb) from public, anon, authenticated;

create or replace function chiahang.fn_tt_so_sanh(p_token uuid, p_loc jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = chiahang, public
set work_mem = '64MB' set statement_timeout = '60s' as $$
declare u jsonb; v_loc jsonb; v_tu date; v_den date; v_n int; v_buoc text; v_kq jsonb; v_pb text; v_khoa text;
begin
  u := _fn_dt_u(p_token);
  if not coalesce((u->>'ql')::boolean, false) then raise exception 'Chỉ Điều phối / Quản trị xem được TikTok Shop'; end if;
  v_loc := _fn_tt_loc(p_loc);
  v_tu := (v_loc->>'tu')::date; v_den := (v_loc->>'den')::date;
  if v_den - v_tu > 399 then v_tu := v_den - 399; end if;
  v_n := v_den - v_tu + 1;
  v_buoc := nullif(p_loc->>'buoc', '');
  if v_n = 1 then v_buoc := 'gio';
  elsif v_buoc is null or v_buoc not in ('ngay', 'tuan', 'thang') or v_buoc = 'gio'
     or (v_buoc = 'ngay' and v_n > 120) then
    v_buoc := case when v_n > 120 then 'thang' when v_n > 45 then 'tuan' else 'ngay' end;
  end if;
  v_pb := concat_ws('|', (select max(cap_nhat_luc) from tt_don where ngay between v_tu - v_n and v_den), (select max(cap_nhat_luc) from tt_creator));
  v_khoa := md5('ss|' || v_tu || '|' || v_den || '|' || v_buoc || '|' || coalesce(p_loc->'dm', 'null'::jsonb)::text || '|314');
  select kq || jsonb_build_object('nho_luc', luc) into v_kq from tt_bc_nho
   where khoa = v_khoa and (pb = v_pb or luc > now() - interval '10 minutes');
  if v_kq is not null then return v_kq; end if;
  v_kq := _fn_tt_ss(v_tu, v_den, v_buoc, p_loc->'dm');
  insert into tt_bc_nho (khoa, pb, kq, luc) values (v_khoa, v_pb, v_kq, now())
    on conflict (khoa) do update set pb = excluded.pb, kq = excluded.kq, luc = excluded.luc;
  return v_kq || jsonb_build_object('nho_luc', now());
end $$;

grant execute on function chiahang.fn_tt_so_sanh(uuid, jsonb) to anon, authenticated;
