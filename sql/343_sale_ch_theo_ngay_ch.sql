-- NEW - 3.205.0 (16/12/2026, đã chạy): SALE CỬA HÀNG — bảng theo ngày (mỗi ngày 1 cột)
-- _fn_sale_ch_bc trả thêm 'ch_ngay' = [[ma_ch, ngay, sl, dt, sl_sale, dt_sale], …] — từng cửa hàng × từng ngày trong kỳ (chỉ ngày có bán).
-- Cùng cách tính với 'theo_ch' / 'theo_ngay' (dt = SL × giá sale nếu có, không thì giá bán). Không DROP, không DELETE.
do $$
declare f text := pg_get_functiondef('chiahang._fn_sale_ch_bc(date,date,text[],text,integer)'::regprocedure);
  cu1 text := '  ts as (select ch.ma_ch, ch.ten, ch.kv, ch.bat_dau, ch.nhom,';
  moi1 text := '  ch_ngay as (select ma_ch, ngay, sum(sl) sl, sum(dt) dt, coalesce(sum(sl) filter (where la_sale), 0) sl_sale,   -- NEW - 3.205.0: từng cửa hàng × từng ngày
                     coalesce(sum(dt) filter (where la_sale), 0) dt_sale from ky group by 1, 2),
  ts as (select ch.ma_ch, ch.ten, ch.kv, ch.bat_dau, ch.nhom,';
  cu2 text := '''truoc_sau'', coalesce(';
  moi2 text := '''ch_ngay'', coalesce((select jsonb_agg(jsonb_build_array(x.ma_ch, x.ngay, x.sl, x.dt, x.sl_sale, x.dt_sale) order by x.ma_ch, x.ngay) from ch_ngay x), ''[]''),
    ''truoc_sau'', coalesce(';
begin
  if f like '%ch_ngay%' then return; end if;
  if (length(f) - length(replace(f, cu1, ''))) / length(cu1) <> 1 then raise exception 'cu1'; end if;
  if (length(f) - length(replace(f, cu2, ''))) / length(cu2) <> 1 then raise exception 'cu2'; end if;
  execute replace(replace(f, cu1, moi1), cu2, moi2);
end $$;
-- Kiểm tra: tổng theo ngày từng cửa hàng phải khớp tổng kỳ
with r as (select chiahang._fn_sale_ch_bc(null, null, null, null, 1) v)
select jsonb_array_length(v->'ch_ngay') so_dong,
  (select sum((e->>3)::numeric) from jsonb_array_elements(v->'ch_ngay') e) = (v->'tq'->>'dt')::numeric khop_dt,
  (select sum((e->>5)::numeric) from jsonb_array_elements(v->'ch_ngay') e) = (v->'tq'->>'dt_sale')::numeric khop_dt_sale
from r;
