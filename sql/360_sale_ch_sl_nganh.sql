-- NEW - 360 (21/12/2026): Sale cửa hàng › Doanh thu › Chỉ số bán hàng — số lượng MŨ BẢO HIỂM / NÓN VẢI từng cửa hàng
--   _fn_sale_ch_bc_dt trả thêm sl_bh, sl_nv (số lượng bán trong kỳ, từ ngày triển khai của cửa hàng) — ngành theo fn_nganh(barcode, null, nganh_1).
--   Vá bằng thay chuỗi, kiểm đúng 1 chỗ mỗi lần thay. Chạy lại không sao (đã có NEW - 360 thì bỏ qua).
do $$
declare d text; n int;
  a1 text := '(s.barcode is not null) la_sale
    from ban_hang b left join sp s';
  b1 text := '(s.barcode is not null) la_sale, fn_nganh(b.barcode, null, b.nganh_1) ng   /* NEW - 360 */
    from ban_hang b left join sp s';
  a2 text := '      sum(b.sl) filter (where b.ngay between w.t1 and v_den and b.la_sale) sl_hs,
';
  b2 text := '      sum(b.sl) filter (where b.ngay between w.t1 and v_den and b.la_sale) sl_hs,
      sum(b.sl) filter (where b.ngay between w.t1 and v_den and b.ng = ''BH'') sl_bh,   -- NEW - 360: số lượng mũ bảo hiểm
      sum(b.sl) filter (where b.ngay between w.t1 and v_den and b.ng = ''NV'') sl_nv,   -- NEW - 360: số lượng nón vải
';
  a3 text := '''sl_hs'', coalesce(k.sl_hs, 0),';
  b3 text := '''sl_hs'', coalesce(k.sl_hs, 0), ''sl_bh'', coalesce(k.sl_bh, 0), ''sl_nv'', coalesce(k.sl_nv, 0),';
begin
  select pg_get_functiondef('chiahang._fn_sale_ch_bc_dt(date, date, text[], integer)'::regprocedure) into d;
  if position('NEW - 360' in d) > 0 then raise notice 'đã vá 360'; return; end if;
  n := (length(d) - length(replace(d, a1, ''))) / length(a1); if n <> 1 then raise exception 'chỗ 1: % (phải 1)', n; end if;
  n := (length(d) - length(replace(d, a2, ''))) / length(a2); if n <> 1 then raise exception 'chỗ 2: % (phải 1)', n; end if;
  n := (length(d) - length(replace(d, a3, ''))) / length(a3); if n <> 1 then raise exception 'chỗ 3: % (phải 1)', n; end if;
  execute replace(replace(replace(d, a1, b1), a2, b2), a3, b3);
end $$;
