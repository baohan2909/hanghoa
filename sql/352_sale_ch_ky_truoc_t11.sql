-- 352 · Sale cửa hàng — thẻ Doanh thu (17/12/2026)
--   1) Kỳ tính kết thúc trong tháng 12/2026 và cửa hàng bắt đầu tính từ 01/12 trở đi → "kỳ trước" = TB / ngày tháng 11/2026 (tổng tháng 11 ÷ 30).
--      dt0 / sl0 / don0 trả về = TB tháng 11 × số ngày sale, nên TB kỳ trước = dt0 ÷ n như cũ. Từ 01/2027 tự quay về kỳ trước cùng độ dài.
--      'ky0' = 't11' | 'ky' (cấp báo cáo), 'kt' = true khi cửa hàng đó đang so với tháng 11.
--   2) Thêm dt0_hs (doanh thu hàng sale của kỳ trước) để tách hàng sale / hàng chính ở cột TB kỳ trước.
create or replace function chiahang._fn_sale_ch_bc_dt(p_tu date default null, p_den date default null, p_ds_ch text[] default null, p_chien_dich int default 1)
returns jsonb language plpgsql stable security definer set search_path = chiahang, public set statement_timeout = '30s' as $$
declare v_moi date; v_den date; v_p date; v_tu date; v_min date; v_ch text[]; v_kt jsonb; v jsonb; v_t11 boolean;
begin
  select max(ngay) into v_moi from ban_hang where ngay between current_date - 10 and current_date;
  v_den := least(coalesce(p_den, v_moi, current_date), current_date);
  v_p := case when p_tu is not null then least(p_tu, v_den) end;   -- null = từ ngày triển khai của từng cửa hàng (least() bỏ qua null nên phải dùng case)
  v_t11 := v_den between date '2026-12-01' and date '2026-12-31';   -- NEW - 352: kỳ tính trong tháng 12/2026 → so với TB / ngày tháng 11 (từ 01/2027 tự quay về kỳ trước cùng độ dài)
  select array_agg(w.ma_ch), coalesce(v_p, min(w.t1) filter (where w.t1 <= v_den), v_den), min(w.t1 - greatest(w.n, 1))
    into v_ch, v_tu, v_min from _fn_sale_ch_cs(v_p, v_den, p_ds_ch, p_chien_dich) w;
  v_ch := coalesce(v_ch, '{}');
  v_kt := _fn_sale_ch_xb(v_ch, v_den, v_den, coalesce(v_moi, current_date));   -- tồn · mẫu hết / sắp hết / không bán 30 ngày (SQL 348)
  with w as materialized (select * from _fn_sale_ch_cs(v_p, v_den, p_ds_ch, p_chien_dich)),
  sp as (select s.barcode from sale_ch_sp s where s.chien_dich_id = p_chien_dich),
  b as materialized (
    select b.ma_ch, b.ngay, b.so_don, b.so_luong sl, b.so_luong * coalesce(nullif(b.gia_sale, 0), b.gia_ban, 0) dt, (s.barcode is not null) la_sale
    from ban_hang b left join sp s on s.barcode = b.barcode
    where b.ma_ch = any(v_ch) and b.ngay between least(coalesce(v_min, v_tu), v_tu, case when v_t11 then date '2026-11-01' end) and v_den),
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
      count(distinct b.so_don) filter (where b.ngay between w.t1 - w.n and w.t1 - 1 and b.sl > 0) don0,
      sum(b.dt) filter (where b.ngay between w.t1 - w.n and w.t1 - 1 and b.la_sale) dt0_hs,   -- NEW - 352: tách hàng sale / hàng chính của kỳ trước
      sum(b.dt) filter (where v_t11 and b.ngay between date '2026-11-01' and date '2026-11-30') dt11,
      sum(b.sl) filter (where v_t11 and b.ngay between date '2026-11-01' and date '2026-11-30') sl11,
      count(distinct b.so_don) filter (where v_t11 and b.ngay between date '2026-11-01' and date '2026-11-30' and b.sl > 0) don11,
      sum(b.dt) filter (where v_t11 and b.ngay between date '2026-11-01' and date '2026-11-30' and b.la_sale) dt11_hs
    from w left join b on b.ma_ch = w.ma_ch group by w.ma_ch),
  ts as (select t.ma_ch, sum(t.ton_hien_tai) ton_sale, count(*) so_ma_ton from ton_kho t join sp on sp.barcode = t.barcode
         where t.ma_ch = any(v_ch) and t.ton_hien_tai > 0 group by 1),
  xb as (select e->>'ma' ma, e from jsonb_array_elements(v_kt->'ds') e)
  select jsonb_build_object(
    'tu', v_tu, 'den', v_den, 'moi', v_moi, 'kieu', case when p_tu is null then 'tk' else 'ky' end, 'luc_ton', v_kt->'luc_ton', 'ky0', case when v_t11 then 't11' else 'ky' end,
    'ds', coalesce((select jsonb_agg(jsonb_build_object(
        'ma', w.ma_ch, 'ten', w.ten, 'kv', w.kv, 'nhom', w.nhom, 'bat_dau', w.bat_dau, 't1', w.t1, 'n', w.n,
        'dt', coalesce(k.dt, 0), 'sl', coalesce(k.sl, 0), 'don', coalesce(k.don, 0), 'dt_hs', coalesce(k.dt_hs, 0), 'sl_hs', coalesce(k.sl_hs, 0),
        -- NEW - 352: t11 = so với TB / ngày tháng 11 × số ngày sale (để TB kỳ trước = dt0 ÷ n = TB tháng 11, các phép tính phía app giữ nguyên)
        'kt', z.t11,
        'dt0', case when z.t11 then round(coalesce(k.dt11, 0) * greatest(w.n, 0) / 30.0) else coalesce(k.dt0, 0) end,
        'sl0', case when z.t11 then round(coalesce(k.sl11, 0) * greatest(w.n, 0) / 30.0, 1) else coalesce(k.sl0, 0) end,
        'don0', case when z.t11 then round(coalesce(k.don11, 0) * greatest(w.n, 0) / 30.0, 1) else coalesce(k.don0, 0) end,
        'dt0_hs', case when z.t11 then round(coalesce(k.dt11_hs, 0) * greatest(w.n, 0) / 30.0) else coalesce(k.dt0_hs, 0) end,
        'ton', coalesce((xb.e->>'ton')::int, 0), 'dut', coalesce((xb.e->>'dut')::int, 0), 'sap', coalesce((xb.e->>'sap')::int, 0),
        'khong', coalesce((xb.e->>'khong')::int, 0), 'ton_sale', coalesce(ts.ton_sale, 0), 'so_ma_ton', coalesce(ts.so_ma_ton, 0))
        order by coalesce(k.dt, 0) desc, w.ten)
      from w left join k on k.ma_ch = w.ma_ch left join ts on ts.ma_ch = w.ma_ch left join xb on xb.ma = w.ma_ch
      cross join lateral (select v_t11 and w.t1 >= date '2026-12-01' t11) z), '[]'::jsonb),
    'ngay', coalesce((select jsonb_agg(jsonb_build_array(ng.ma_ch, ng.ngay, ng.dt, ng.sl, ng.dt_hs) order by ng.ma_ch, ng.ngay) from ng), '[]'::jsonb))
  into v;
  return v;
end $$;

