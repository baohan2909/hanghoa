-- NEW - 3.203.0 (15/12/2026): THEO DÕI HÀNG BÁN — mục "CỬA HÀNG"
--   Doanh thu từng cửa hàng trong phạm vi xem (trợ lý: khu vực của mình · TGĐ: mọi khu vực)
--   + hồ sơ 1 cửa hàng: doanh thu gồm gì (ngành, giá chính / sale / tặng, theo ngày / giờ, mẫu)
--   + sức bán TỪNG MẪU tại cửa hàng (30 ngày gần nhất), tồn, đủ bán, so với trung bình khu vực, từng size.
-- Nguồn: xb_dong nhóm 'ch' (bán tại quầy, đã trừ hàng trả = số thực) · ton_kho.ton_hien_tai · san_pham (mã vạch → mã → mẫu, giá niêm yết).
-- Kỳ (tu/den) + ngành (BH/NV/PK) lấy theo bộ lọc chung của màn (p_loc) — bỏ qua lọc kênh (mục này chỉ là bán tại cửa hàng).
-- Không DROP, không DELETE.

-- 1) Cửa hàng trong phạm vi xem của tài khoản
create or replace function chiahang._fn_xb_ch_pv(u jsonb)
returns table(ma_ch text, ten text, kv text)
language sql stable security definer set search_path = chiahang, public as $$
  select h.ma_ch, h.ten, h.khu_vuc
  from cua_hang h
  where h.khu_vuc like 'Khu vực %' and coalesce(h.hoat_dong, true)
    and 'ch' in (select jsonb_array_elements_text(coalesce(u->'nhom', '[]'::jsonb)))
    and (jsonb_typeof(u->'pv') is distinct from 'array' or h.ma_ch in (select jsonb_array_elements_text(u->'pv')))
$$;
revoke execute on function chiahang._fn_xb_ch_pv(jsonb) from public, anon, authenticated;

-- 2) Mã vạch → mã (size) → mẫu, giá niêm yết, ngành, hình
create or replace function chiahang._fn_xb_sp_map()
returns table(barcode text, ma text, mm text, gny int, ng text, hinh text)
language sql stable security definer set search_path = chiahang, public as $$
  select s.barcode, s.ma_tham_chieu, coalesce(nullif(_fn_nh_ma_me(s.ma_tham_chieu), ''), s.ma_tham_chieu),
         round(s.gia_niem_yet)::int,
         case s.nganh_1 when 'Mũ bảo hiểm' then 'BH' when 'Nón vải' then 'NV' when 'Phụ kiện' then 'PK' end,
         s.hinh_url
  from san_pham s where s.ma_tham_chieu is not null
$$;
revoke execute on function chiahang._fn_xb_sp_map() from public, anon, authenticated;

-- 3) Bảng cửa hàng: doanh thu kỳ + kỳ trước + cơ cấu + tình trạng hàng (30 ngày)
create or replace function chiahang.fn_xb_ch_ds(p_token uuid, p_loc jsonb)
returns jsonb language plpgsql security definer set search_path = chiahang, public set statement_timeout = '30s' as $$
declare u jsonb; L jsonb; v_tu date; v_den date; v_tu0 date; v_den0 date; v_hn date; v_ng text[]; v jsonb;
begin
  u := _fn_xb_u(p_token);
  L := _fn_xb_bo_loc(u, p_loc);
  v_tu := (L->>'tu')::date; v_den := (L->>'den')::date; v_tu0 := (L->>'tu0')::date; v_den0 := (L->>'den0')::date; v_hn := (L->>'hn')::date;
  v_ng := case when jsonb_typeof(L->'ng') = 'array' then array(select jsonb_array_elements_text(L->'ng')) end;
  with pv as materialized (select * from _fn_xb_ch_pv(u)),
  spm as materialized (select * from _fn_xb_sp_map()),
  gm as materialized (select m.ma, max(m.gny) gny from spm m group by m.ma),
  x as materialized (
    select x.con, x.ngay, x.mm, x.ma, x.sl, coalesce(x.dt, 0) dt, coalesce(x.gia, 0) gia, x.don, coalesce(s.ng, x.ng0) ng
    from xb_dong x join pv on pv.ma_ch = x.con left join xb_sp s on s.mm = x.mm
    where x.nhom = 'ch' and x.ngay between least(v_tu0, v_hn - 29) and greatest(v_den, v_hn)
      and (v_ng is null or coalesce(s.ng, x.ng0) = any(v_ng))),
  k as (
    select x.con,
      sum(x.dt) filter (where x.ngay between v_tu and v_den) dt,
      sum(x.sl) filter (where x.ngay between v_tu and v_den) sl,
      count(distinct x.don) filter (where x.ngay between v_tu and v_den and x.sl > 0) don,
      sum(x.dt) filter (where x.ngay between v_tu0 and v_den0) dt0,
      sum(x.sl) filter (where x.ngay between v_tu0 and v_den0) sl0,
      sum(x.dt) filter (where x.ngay between v_tu and v_den and x.ng = 'BH') dt_bh,
      sum(x.dt) filter (where x.ngay between v_tu and v_den and x.ng = 'NV') dt_nv,
      sum(x.dt) filter (where x.ngay between v_tu and v_den and x.ng = 'PK') dt_pk,
      sum(x.dt) filter (where x.ngay between v_tu and v_den and x.gia > 0 and x.gia < gm.gny) dt_sale,
      sum(x.sl) filter (where x.ngay between v_tu and v_den and x.gia > 0 and x.gia < gm.gny) sl_sale
    from x left join gm on gm.ma = x.ma group by x.con),
  b30 as (select x.con, x.mm, sum(x.sl) sl30 from x where x.ngay between v_hn - 29 and v_hn group by 1, 2),
  t as (
    select t.ma_ch con, m.mm, sum(t.ton_hien_tai) ton
    from ton_kho t join pv on pv.ma_ch = t.ma_ch join spm m on m.barcode = t.barcode left join xb_sp s on s.mm = m.mm
    where v_ng is null or coalesce(s.ng, m.ng) = any(v_ng)
    group by 1, 2),
  cm as (
    select coalesce(t.con, b.con) con, coalesce(t.mm, b.mm) mm, greatest(coalesce(t.ton, 0), 0) ton, coalesce(b.sl30, 0) sl30
    from t full join b30 b on b.con = t.con and b.mm = t.mm),
  tt as (
    select cm.con, sum(cm.ton) ton, count(*) filter (where cm.ton > 0) so_mau, sum(greatest(cm.sl30, 0)) sl30,
      count(*) filter (where cm.ton <= 0 and cm.sl30 > 0) dut,
      count(*) filter (where cm.ton > 0 and cm.sl30 > 0 and cm.ton * 30.0 / cm.sl30 <= 7) sap,
      count(*) filter (where cm.ton > 0 and cm.sl30 <= 0) khong,
      sum(cm.ton) filter (where cm.ton > 0 and cm.sl30 <= 0) ton_khong
    from cm group by cm.con)
  select jsonb_build_object('tu', v_tu, 'den', v_den, 'tu0', v_tu0, 'den0', v_den0, 'hn', v_hn, 'so_ngay', v_den - v_tu + 1,
    'ds', coalesce(jsonb_agg(jsonb_build_object(
        'ma', pv.ma_ch, 'ten', pv.ten, 'kv', regexp_replace(pv.kv, '^Khu vực\s*', ''),
        'dt', coalesce(k.dt, 0), 'sl', coalesce(k.sl, 0), 'don', coalesce(k.don, 0), 'dt0', coalesce(k.dt0, 0), 'sl0', coalesce(k.sl0, 0),
        'dt_bh', coalesce(k.dt_bh, 0), 'dt_nv', coalesce(k.dt_nv, 0), 'dt_pk', coalesce(k.dt_pk, 0),
        'dt_sale', coalesce(k.dt_sale, 0), 'sl_sale', coalesce(k.sl_sale, 0),
        'ton', coalesce(tt.ton, 0), 'so_mau', coalesce(tt.so_mau, 0), 'sl30', coalesce(tt.sl30, 0),
        'dut', coalesce(tt.dut, 0), 'sap', coalesce(tt.sap, 0), 'khong', coalesce(tt.khong, 0), 'ton_khong', coalesce(tt.ton_khong, 0))
      order by coalesce(k.dt, 0) desc, pv.ten), '[]'::jsonb),
    'luc_ton', (select max(t2.snapshot_at) from ton_kho t2 where t2.ma_ch in (select p2.ma_ch from pv p2)))
  into v
  from pv left join k on k.con = pv.ma_ch left join tt on tt.con = pv.ma_ch;
  return v;
end $$;

-- 4) Hồ sơ 1 cửa hàng: doanh thu gồm gì + sức bán từng mẫu (kèm size, so khu vực, 30 ngày từng ngày)
create or replace function chiahang.fn_xb_ch_sp(p_token uuid, p_loc jsonb, p_ma_ch text)
returns jsonb language plpgsql security definer set search_path = chiahang, public set statement_timeout = '30s' as $$
declare u jsonb; L jsonb; v_tu date; v_den date; v_tu0 date; v_den0 date; v_hn date; v_ng text[]; v jsonb; v_ten text; v_kv text;
begin
  u := _fn_xb_u(p_token);
  L := _fn_xb_bo_loc(u, p_loc);
  v_tu := (L->>'tu')::date; v_den := (L->>'den')::date; v_tu0 := (L->>'tu0')::date; v_den0 := (L->>'den0')::date; v_hn := (L->>'hn')::date;
  v_ng := case when jsonb_typeof(L->'ng') = 'array' then array(select jsonb_array_elements_text(L->'ng')) end;
  select p.ten, p.kv into v_ten, v_kv from _fn_xb_ch_pv(u) p where p.ma_ch = p_ma_ch;
  if not found then raise exception 'Cửa hàng này nằm ngoài phạm vi xem của tài khoản'; end if;
  with spm as materialized (select * from _fn_xb_sp_map()),
  gm as materialized (select m.ma, max(m.gny) gny from spm m group by m.ma),
  x as materialized (
    select x.ngay, x.luc, x.mm, x.ma, x.sl, coalesce(x.dt, 0) dt, coalesce(x.gia, 0) gia, x.don, coalesce(s.ng, x.ng0) ng
    from xb_dong x left join xb_sp s on s.mm = x.mm
    where x.nhom = 'ch' and x.con = p_ma_ch and x.ngay between least(v_tu0, v_hn - 119) and greatest(v_den, v_hn)
      and (v_ng is null or coalesce(s.ng, x.ng0) = any(v_ng))),
  t as materialized (
    select m.ma, max(m.mm) mm, sum(t.ton_hien_tai)::int ton, max(coalesce(s.ng, m.ng)) ng
    from ton_kho t join spm m on m.barcode = t.barcode left join xb_sp s on s.mm = m.mm
    where t.ma_ch = p_ma_ch and (v_ng is null or coalesce(s.ng, m.ng) = any(v_ng))
    group by 1),
  bm as (
    select x.ma, max(x.mm) mm, max(x.ng) ng,
      sum(x.sl) filter (where x.ngay between v_tu and v_den) sl,
      sum(x.dt) filter (where x.ngay between v_tu and v_den) dt,
      sum(x.sl) filter (where x.ngay between v_tu0 and v_den0) sl0,
      sum(x.sl) filter (where x.ngay between v_hn - 29 and v_hn) sl30,
      max(x.ngay) filter (where x.sl > 0) cuoi
    from x group by x.ma),
  mz as materialized (
    select coalesce(b.ma, t.ma) ma, coalesce(b.mm, t.mm) mm, coalesce(b.ng, t.ng) ng, coalesce(t.ton, 0) ton,
      coalesce(b.sl, 0) sl, coalesce(b.dt, 0) dt, coalesce(b.sl0, 0) sl0, coalesce(b.sl30, 0) sl30, b.cuoi
    from bm b full join t on t.ma = b.ma),
  mmz as materialized (
    select mz.mm, max(mz.ng) ng, max(gm.gny) gny, sum(greatest(mz.ton, 0))::int ton, sum(mz.sl)::int sl, sum(mz.dt)::bigint dt,
      sum(mz.sl0)::int sl0, sum(mz.sl30)::int sl30, max(mz.cuoi) cuoi,
      jsonb_agg(jsonb_build_array(mz.ma, greatest(mz.ton, 0), mz.sl, mz.sl30) order by mz.ma) sizes
    from mz left join gm on gm.ma = mz.ma
    group by mz.mm
    having sum(greatest(mz.ton, 0)) > 0 or sum(mz.sl) <> 0 or sum(mz.sl30) <> 0),
  dd as (select x.mm, x.ngay, sum(x.sl) sl from x where x.ngay between v_hn - 29 and v_hn group by 1, 2),
  sp30 as (
    select m.mm, array_agg(coalesce(dd.sl, 0)::int order by g.d) spark
    from (select mmz.mm from mmz where mmz.sl30 <> 0) m cross join generate_series(v_hn - 29, v_hn, interval '1 day') g(d)
    left join dd on dd.mm = m.mm and dd.ngay = g.d::date
    group by m.mm),
  kvch as materialized (select h.ma_ch from cua_hang h where h.khu_vuc = v_kv and coalesce(h.hoat_dong, true)),
  kx as (
    select x.mm, x.con, sum(x.sl) sl30 from xb_dong x
    where x.nhom = 'ch' and x.ngay between v_hn - 29 and v_hn and x.con in (select kvch.ma_ch from kvch)
      and x.mm in (select mmz.mm from mmz) group by 1, 2),
  kt as (
    select m.mm, t.ma_ch con, sum(t.ton_hien_tai) ton from ton_kho t join kvch on kvch.ma_ch = t.ma_ch join spm m on m.barcode = t.barcode
    where m.mm in (select mmz.mm from mmz) group by 1, 2),
  kv as (
    select coalesce(kx.mm, kt.mm) mm, sum(coalesce(kx.sl30, 0))::int sl30, sum(greatest(coalesce(kt.ton, 0), 0))::int ton,
      count(*) filter (where coalesce(kt.ton, 0) > 0 or coalesce(kx.sl30, 0) > 0)::int so_ch
    from kx full join kt on kt.mm = kx.mm and kt.con = kx.con group by 1),
  hinh as (select m.mm, max(m.hinh) hinh from spm m where m.mm in (select mmz.mm from mmz) group by 1)
  select jsonb_build_object(
    'ch', jsonb_build_object('ma', p_ma_ch, 'ten', v_ten, 'kv', regexp_replace(v_kv, '^Khu vực\s*', ''),
            'so_ch_kv', (select count(*) from kvch)),
    'tu', v_tu, 'den', v_den, 'tu0', v_tu0, 'den0', v_den0, 'hn', v_hn, 'so_ngay', v_den - v_tu + 1,
    'tq', (select jsonb_build_object(
             'sl', coalesce(sum(x.sl) filter (where x.ngay between v_tu and v_den), 0),
             'dt', coalesce(sum(x.dt) filter (where x.ngay between v_tu and v_den), 0),
             'don', count(distinct x.don) filter (where x.ngay between v_tu and v_den and x.sl > 0),
             'tra', coalesce(-sum(x.sl) filter (where x.ngay between v_tu and v_den and x.sl < 0), 0),
             'sl0', coalesce(sum(x.sl) filter (where x.ngay between v_tu0 and v_den0), 0),
             'dt0', coalesce(sum(x.dt) filter (where x.ngay between v_tu0 and v_den0), 0),
             'sl30', coalesce(sum(x.sl) filter (where x.ngay between v_hn - 29 and v_hn), 0)) from x),
    'ngay', (select coalesce(jsonb_agg(jsonb_build_array(z.ngay, z.sl, z.dt) order by z.ngay), '[]'::jsonb)
             from (select x.ngay, sum(x.sl) sl, sum(x.dt) dt from x where x.ngay between v_tu and v_den group by 1) z),
    'gio', (select coalesce(jsonb_agg(jsonb_build_array(z.h, z.sl, z.dt) order by z.h), '[]'::jsonb)
            from (select extract(hour from x.luc at time zone 'Asia/Ho_Chi_Minh')::int h, sum(x.sl) sl, sum(x.dt) dt
                  from x where x.ngay between v_tu and v_den group by 1) z),
    'nganh', (select coalesce(jsonb_agg(jsonb_build_array(z.ng, z.sl, z.dt) order by z.dt desc), '[]'::jsonb)
              from (select coalesce(x.ng, '?') ng, sum(x.sl) sl, sum(x.dt) dt from x where x.ngay between v_tu and v_den group by 1) z),
    'gia', (select coalesce(jsonb_agg(jsonb_build_array(z.loai, z.sl, z.dt)), '[]'::jsonb)
            from (select case when x.gia <= 0 then 'tang' when gm.gny > 0 and x.gia < gm.gny then 'sale' else 'chinh' end loai,
                         sum(x.sl) sl, sum(x.dt) dt
                  from x left join gm on gm.ma = x.ma where x.ngay between v_tu and v_den group by 1) z),
    'sp', (select coalesce(jsonb_agg(jsonb_build_array(m.mm, m.ng, m.gny, m.ton, m.sl, m.dt, m.sl0, m.sl30, m.cuoi,
               coalesce(kv.sl30, 0), coalesce(kv.so_ch, 0), coalesce(kv.ton, 0), s.spark, m.sizes, h.hinh)
             order by m.dt desc, m.sl30 desc, m.mm), '[]'::jsonb)
           from mmz m left join kv on kv.mm = m.mm left join sp30 s on s.mm = m.mm left join hinh h on h.mm = m.mm),
    'spm', _fn_xb_spj(array(select mmz.mm from mmz)),
    'luc_ton', (select max(t2.snapshot_at) from ton_kho t2 where t2.ma_ch = p_ma_ch))
  into v;
  return v;
end $$;

grant execute on function chiahang.fn_xb_ch_ds(uuid, jsonb), chiahang.fn_xb_ch_sp(uuid, jsonb, text) to anon, authenticated;

-- Kiểm tra (1 bảng)
select to_regprocedure('chiahang.fn_xb_ch_ds(uuid,jsonb)') is not null co_ds,
  to_regprocedure('chiahang.fn_xb_ch_sp(uuid,jsonb,text)') is not null co_sp,
  has_function_privilege('anon', 'chiahang._fn_xb_sp_map()', 'execute') anon_goi_phu;
