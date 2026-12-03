-- =====================================================================================================
-- 315c — Theo dõi hàng bán: làm mới bảng đệm GỌN hơn (NEW - 315c)
--   • Chữ ký chỉ đổi khi SỐ BÁN thật đổi: TikTok chỉ xét huỷ / không huỷ (không xét chờ giao / đã giao);
--     Nhanh xét theo dòng hàng + nhóm huỷ/hoàn/thất bại (không xét giờ đồng bộ nap_luc).
--   • 35 ngày gần nhất soát mỗi lần mở; ngày cũ hơn soát tối đa 6 giờ / lần; lô 4 ngày; ngân sách 0,8 giây.
--   • Tổng quan / thống kê / so sánh chỉ đọc cột cần (nhẹ bộ nhớ).
--   Sau khi chạy: nạp lại bảng đệm 1 lần (chữ ký đổi công thức) — câu cuối file.
-- =====================================================================================================
set search_path = chiahang, public;

create or replace function chiahang._fn_xb_ky(p_nguon text, p_tu date, p_den date)
returns table(ngay date, ky text) language sql stable set search_path = chiahang, public as $$
  select d.ngay, count(*) || ':' || sum(hashtext(l.ma_don || '|' || coalesce(l.sku_id, '') || '|' || coalesce(l.seller_sku, '') || '|'
           || coalesce(l.ma_me, '') || '|' || coalesce(l.creator, '') || '|' || coalesce(c.loai, '') || '|' || coalesce(c.ma_ch, '') || '|'
           || (d.tt is not distinct from 'huy') || coalesce(d.la_mau, false) || coalesce(d.la_doi, false) || '|' || coalesce(extract(epoch from d.tao_luc)::bigint, 0) || '|'
           || (l.so_luong - coalesce(l.sl_tra, 0) - coalesce(l.sl_huy, 0) - coalesce(l.sl_qua, 0)))::bigint)
  from tt_don d join tt_don_dong l on l.ma_don = d.ma_don left join tt_creator c on c.handle = l.creator
  where p_nguon = 't' and d.ngay between p_tu and p_den group by 1
  union all
  select b.ngay, count(*) || ':' || sum(b.so_luong) || ':' || sum(b.id)
  from ban_hang_doi_sale b where p_nguon = 'd' and b.ngay between p_tu and p_den group by 1
  union all
  select d.ngay, count(*) || ':' || sum(hashtext(d.id || '|' || coalesce(d.sale_channel, 0) || '|' || coalesce(d.loai, 0) || '|'
           || (_fn_nh_tt_nhom(d.trang_thai) in ('huy', 'hoan', 'tb')) || '|' || coalesce(extract(epoch from d.tao_luc)::bigint, 0) || '|'
           || coalesce(l.stt, 0) || '|' || coalesce(l.ma, '') || '|' || coalesce(l.so_luong, 0))::bigint)
  from nh_don d left join nh_don_dong l on l.don_id = d.id where p_nguon = 'n' and d.ngay between p_tu and p_den group by 1
  union all
  select b.ngay, count(*) || ':' || sum(b.so_luong)
  from ban_hang b where p_nguon = 'c' and b.ngay between p_tu and p_den
    and (coalesce(b.ma_ch, '') like 'CH%' or coalesce(b.ma_ch, '') like 'DB%') group by 1
$$;

create or replace function chiahang._fn_xb_lam(L jsonb, p_ngan_sach interval default interval '800 milliseconds')
returns int language plpgsql security definer set search_path = chiahang, public as $$
declare t0 timestamptz := clock_timestamp(); v_tu date := (L->>'tu')::date; v_den date := (L->>'den')::date;
  v_moc date := (now() at time zone 'Asia/Ho_Chi_Minh')::date - 35; v_a date; v_xa boolean; v_cho0 int;
  v_g text[]; v_n text; v_ngay date[]; v_ky jsonb; v_cho int := 0; i int; v_lo date[];
begin
  if not pg_try_advisory_xact_lock(hashtext('chiahang.xb_lam')) then return -1; end if;
  perform _fn_xb_sp_lam();
  v_g := array(select jsonb_array_elements_text(L->'gf'))
      || array(select split_part(s, '|', 1) from jsonb_array_elements_text(coalesce(L->'sub', '[]')) s);
  foreach v_n in array array['t', 'd', 'n', 'c'] loop
    continue when not case v_n when 't' then v_g && array['tt:KENH', 'tt:CH', 'tt:DOISALE', 'tt:KOL', 'tt:KHAC']
                               when 'd' then 'ds' = any(v_g)
                               when 'n' then v_g && array['nh:42', 'nh:10', 'nh:41', 'nh:web']
                               else 'ch' = any(v_g) end;
    if clock_timestamp() - t0 > p_ngan_sach then v_cho := v_cho + 1; continue; end if;
    v_xa := v_tu < v_moc and not exists (select 1 from xb_ky x where x.nguon = v_n and x.ngay = date '2000-01-02'
                                         and x.luc > now() - interval '6 hours' and x.ky <= v_tu::text);
    v_a := case when v_xa then v_tu else greatest(v_tu, v_moc) end;
    continue when v_a > v_den;
    v_cho0 := v_cho;
    select coalesce(jsonb_object_agg(s.ngay::text, s.ky) filter (where s.ky is not null), '{}'), array_agg(s.ngay order by s.ngay desc)
      into v_ky, v_ngay
    from (select coalesce(a.ngay, b.ngay) ngay, a.ky
          from _fn_xb_ky(v_n, v_a, v_den) a
          full join (select x.ngay, x.ky from xb_ky x where x.nguon = v_n and x.ngay between v_a and v_den) b on b.ngay = a.ngay
          where a.ky is distinct from b.ky) s;
    if v_ngay is not null then
      i := 1;
      while i <= cardinality(v_ngay) loop
        if clock_timestamp() - t0 > p_ngan_sach then v_cho := v_cho + cardinality(v_ngay) - i + 1; exit; end if;
        v_lo := v_ngay[i : i + 3];
        perform _fn_xb_nap(v_n, v_lo);
        delete from xb_ky x where x.nguon = v_n and x.ngay = any(v_lo) and (v_ky->>(x.ngay::text)) is null;
        insert into xb_ky (nguon, ngay, ky, luc)
        select v_n, d, v_ky->>(d::text), now() from unnest(v_lo) d where (v_ky->>(d::text)) is not null
        on conflict (nguon, ngay) do update set ky = excluded.ky, luc = now();
        i := i + 4;
      end loop;
    end if;
    if v_xa and v_cho = v_cho0 then
      insert into xb_ky (nguon, ngay, ky, luc) values (v_n, date '2000-01-02', v_tu::text, now())
      on conflict (nguon, ngay) do update set ky = excluded.ky, luc = now();
    end if;
  end loop;
  return v_cho;
end $$;


create or replace function chiahang.fn_xb_tong(p_token uuid, p_loc jsonb)
returns jsonb language plpgsql security definer set search_path = chiahang, public set statement_timeout = '30s' as $$
declare u jsonb; L jsonb; v jsonb; v_cho int;
begin
  u := _fn_xb_u(p_token);
  L := _fn_xb_bo_loc(u, p_loc);
  v_cho := _fn_xb_lam(L);
  with x as materialized (select x.luc, x.ngay, x.nhom, x.mm, x.ng, x.sl from _fn_xb_dong(L) x),   -- NEW - 315c: chỉ cột cần
  sp as materialized (
    select x.mm, sum(x.sl) sl, max(x.luc) filter (where x.sl > 0) cuoi, count(distinct x.nhom) filter (where x.sl > 0) so_kenh
    from x group by x.mm having sum(x.sl) > 0)
  select jsonb_build_object(
    'tu', L->'tu', 'den', L->'den', 'hn', L->'hn', 'cho', v_cho,
    'so_ngay', greatest(least((L->>'den')::date, (L->>'hn')::date) - (L->>'tu')::date + 1, 1),
    'tong', coalesce((select sum(x.sl) from x), 0),
    'tra', coalesce((select -sum(x.sl) from x where x.sl < 0), 0),
    'so_ma', (select count(*) from sp),
    'sp', coalesce((select jsonb_agg(jsonb_build_array(sp.mm, sp.sl, floor(extract(epoch from sp.cuoi) * 1000), sp.so_kenh) order by sp.sl desc, sp.mm) from sp), '[]'),
    'kenh', coalesce((select jsonb_agg(jsonb_build_array(k.nhom, k.s) order by k.s desc) from (select x.nhom, sum(x.sl) s from x group by 1) k), '[]'),
    'ngay', coalesce((select jsonb_agg(jsonb_build_array(n.ngay, n.s) order by n.ngay) from (select x.ngay, sum(x.sl) s from x group by 1) n), '[]'),
    'ng', coalesce((select jsonb_object_agg(n.ng, n.s) from (select x.ng, sum(x.sl) s from x group by 1) n), '{}'),
    'spm', _fn_xb_spj(array(select sp.mm from sp)))
  into v;
  return v;
end $$;

create or replace function chiahang.fn_xb_tk(p_token uuid, p_loc jsonb, p_buoc text default 'ngay', p_top int default 60)
returns jsonb language plpgsql security definer set search_path = chiahang, public set statement_timeout = '30s' as $$
declare u jsonb; L jsonb; v jsonb; v_top int := least(greatest(coalesce(p_top, 60), 6), 400); v_cho int;
begin
  u := _fn_xb_u(p_token);
  L := _fn_xb_bo_loc(u, p_loc);
  v_cho := _fn_xb_lam(L);
  with x as materialized (select x.ngay, x.mm, x.sl from _fn_xb_dong(L) x),   -- NEW - 315c: chỉ cột cần
  b as materialized (
    select case p_buoc when 'tuan' then date_trunc('week', x.ngay)::date when 'thang' then date_trunc('month', x.ngay)::date else x.ngay end k,
           x.mm, sum(x.sl) sl
    from x group by 1, 2),
  bt as (select b.k, sum(b.sl) tong, count(*) filter (where b.sl > 0) so_ma from b group by b.k),
  br as materialized (select b.*, row_number() over (partition by b.k order by b.sl desc, b.mm) r from b where b.sl > 0)
  select jsonb_build_object(
    'buoc', p_buoc, 'tu', L->'tu', 'den', L->'den', 'hn', L->'hn', 'cho', v_cho,
    'ky', coalesce((select jsonb_agg(jsonb_build_array(bt.k, bt.tong, bt.so_ma,
            coalesce((select jsonb_agg(jsonb_build_array(br.mm, br.sl) order by br.r) from br where br.k = bt.k and br.r <= v_top), '[]'))
            order by bt.k desc) from bt), '[]'),
    'spm', _fn_xb_spj(array(select distinct br.mm from br where br.r <= v_top)))
  into v;
  return v;
end $$;

create or replace function chiahang.fn_xb_ss(p_token uuid, p_loc jsonb, p_theo text default 'ngay', p_mm jsonb default null, p_top int default 20)
returns jsonb language plpgsql security definer set search_path = chiahang, public set statement_timeout = '30s' as $$
declare u jsonb; L jsonb; v jsonb; v_top int := least(greatest(coalesce(p_top, 20), 3), 60); v_cho int;
  v_mm text[] := case when jsonb_typeof(p_mm) = 'array' and jsonb_array_length(p_mm) > 0 then array(select jsonb_array_elements_text(p_mm)) end;
begin
  u := _fn_xb_u(p_token);
  L := _fn_xb_bo_loc(u, p_loc);
  v_cho := _fn_xb_lam(L);
  with x as materialized (
    select x.ngay, x.nhom, x.mm, x.sl, case p_theo when 'tuan' then date_trunc('week', x.ngay)::date::text when 'thang' then to_char(x.ngay, 'YYYY-MM')
                            when 'kenh' then x.nhom else x.ngay::text end c
    from _fn_xb_dong(L) x),
  h as materialized (
    select x.mm, sum(x.sl) tong from x group by 1
    having (v_mm is null and sum(x.sl) > 0) or x.mm = any(v_mm)
    order by (v_mm is not null and x.mm = any(v_mm)) desc, sum(x.sl) desc, x.mm limit greatest(v_top, coalesce(cardinality(v_mm), 0))),
  cc as (select x.c, sum(x.sl) tong from x group by 1),
  o as (select h.mm, x.c, sum(x.sl) s from x join h on h.mm = x.mm group by 1, 2)
  select jsonb_build_object(
    'theo', p_theo, 'tu', L->'tu', 'den', L->'den', 'hn', L->'hn', 'cho', v_cho,
    'cot', coalesce((select jsonb_agg(jsonb_build_array(cc.c, cc.tong) order by case when p_theo = 'kenh' then -cc.tong end, cc.c) from cc), '[]'),
    'hang', coalesce((select jsonb_agg(jsonb_build_array(h.mm, h.tong,
              coalesce((select jsonb_object_agg(o.c, o.s) from o where o.mm = h.mm), '{}')) order by h.tong desc, h.mm) from h), '[]'),
    'spm', _fn_xb_spj(array(select h.mm from h)))
  into v;
  return v;
end $$;

revoke execute on function chiahang._fn_xb_lam(jsonb, interval), chiahang._fn_xb_ky(text, date, date) from public, anon, authenticated;

-- Chạy riêng sau khi áp dụng (chữ ký đổi công thức → nạp lại bảng đệm 1 lần, ~40 giây):
-- select chiahang._fn_xb_lam(jsonb_build_object('tu', date '2024-10-01', 'den', current_date, 'gf', jsonb_build_array('tt:KENH','tt:CH','tt:DOISALE','tt:KOL','tt:KHAC','ds','nh:42','nh:10','nh:41','nh:web'), 'sub', '[]'::jsonb), interval '10 minutes');

-- =====================================================================================================
-- 315d (ĐÃ CHẠY 03/12): mỗi nguồn soát phần gần tối đa 1 lần / phút (mốc xb_ky ngày giả 2000-01-03).
-- 315e (CHỜ ANH ĐỒNG Ý — máy chủ hỏi xác nhận chưa ai bấm): soát 3 tầng — 3 ngày gần nhất 1 phút / lần,
--   từ ngày thứ 4 đến 35 ngày trước 10 phút / lần, cũ hơn 6 giờ / lần; ngân sách 0,6 giây. Bản đầy đủ: sql/315e_xem_ban_soat_3_tang.sql
-- =====================================================================================================
