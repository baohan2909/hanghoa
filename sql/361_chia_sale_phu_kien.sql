-- NEW - 361 (21/12/2026): Chia hàng cửa hàng sale — thêm mục PHỤ KIỆN
--   fn_chia_sale_du_lieu: thêm các mã phụ kiện (ngành PK, bỏ "Phụ kiện (Không sử dụng)") xuất từ kho PK_CHINH (PK05001),
--     tồn khả dụng lấy như kho sale; 'kho' trả thêm PK. Mỗi (kho nguồn × cửa hàng) = 1 đơn nên phụ kiện thành đơn riêng.
--   fn_chia_sale_ban: số bán tham chiếu tính cả mã phụ kiện.
--   Vá bằng thay chuỗi, kiểm đúng 1 chỗ mỗi lần thay; đã có NEW - 361 thì bỏ qua.
do $$
declare d text; n int; i int;
  a text[] := array[
    'declare u jsonb; v_kho jsonb; v_bh text; v_nv text; v jsonb;',
    'v_bh := v_kho->>''BH_SALE''; v_nv := v_kho->>''NV_SALE'';',
    '    where s.chien_dich_id = p_chien_dich),
  kd as materialized (select * from _fn_ton_kd(array[v_bh, v_nv], array(select sp.barcode from sp))),',
    '''kho'', jsonb_build_object(''BH'', v_bh, ''NV'', v_nv),'];
  b text[] := array[
    'declare u jsonb; v_kho jsonb; v_bh text; v_nv text; v_pk text; v jsonb;',
    'v_bh := v_kho->>''BH_SALE''; v_nv := v_kho->>''NV_SALE''; v_pk := v_kho->>''PK_CHINH'';   -- NEW - 361: kho phụ kiện',
    '    where s.chien_dich_id = p_chien_dich
    union all   -- NEW - 361: PHỤ KIỆN (kho PK_CHINH) — không thuộc danh sách mã sale
    select x.barcode, x.ma, split_part(x.ma, ''-'', 1), ''PK'', x.sku, x.ten, x.hinh, x.gia_goc, 0, v_pk
    from (select distinct on (p.barcode) p.barcode, coalesce(nullif(p.ma_tham_chieu, ''''), p.barcode) ma, coalesce(nullif(p.sku, ''''), dm.sku, '''') sku,
            dm.ten, p.hinh_url hinh, round(coalesce(p.gia_niem_yet, 0))::int gia_goc
          from san_pham p left join sp_danh_muc dm on dm.barcode = p.barcode
          where v_pk is not null and fn_nganh(p.barcode, p.sku, p.nganh_1) = ''PK'' and coalesce(p.nganh_1, '''') not ilike ''%không sử dụng%''
            and not exists (select 1 from sale_ch_sp s2 where s2.chien_dich_id = p_chien_dich and s2.barcode = p.barcode)
          order by p.barcode) x),
  kd as materialized (select * from _fn_ton_kd(array_remove(array[v_bh, v_nv, v_pk], null), array(select sp.barcode from sp))),',
    '''kho'', jsonb_build_object(''BH'', v_bh, ''NV'', v_nv, ''PK'', v_pk),'];
  a2 text := 'ma as materialized (select barcode from sale_ch_sp where chien_dich_id = p_chien_dich),';
  b2 text := 'ma as materialized (select barcode from sale_ch_sp where chien_dich_id = p_chien_dich
         union select p.barcode from san_pham p where fn_nganh(p.barcode, p.sku, p.nganh_1) = ''PK'' and coalesce(p.nganh_1, '''') not ilike ''%không sử dụng%''),   -- NEW - 361: cả phụ kiện';
begin
  select pg_get_functiondef('chiahang.fn_chia_sale_du_lieu(uuid, integer)'::regprocedure) into d;
  if position('NEW - 361' in d) = 0 then
    for i in 1 .. array_length(a, 1) loop
      n := (length(d) - length(replace(d, a[i], ''))) / length(a[i]);
      if n <> 1 then raise exception 'fn_chia_sale_du_lieu chỗ %: % (phải 1)', i, n; end if;
      d := replace(d, a[i], b[i]);
    end loop;
    execute d;
  end if;
  select pg_get_functiondef('chiahang.fn_chia_sale_ban(uuid, text[], integer, date, date, integer)'::regprocedure) into d;
  if position('NEW - 361' in d) = 0 then
    n := (length(d) - length(replace(d, a2, ''))) / length(a2);
    if n <> 1 then raise exception 'fn_chia_sale_ban: % (phải 1)', n; end if;
    execute replace(d, a2, b2);
  end if;
end $$;
