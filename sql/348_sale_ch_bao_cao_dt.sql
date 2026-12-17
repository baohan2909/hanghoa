-- NEW - 3.211.0 (17/12/2026): SALE CỬA HÀNG — báo cáo doanh thu theo kiểu "Báo cáo DT" của trợ lý khu vực
-- _fn_sale_ch_bc trả thêm 'ch_xb' = { ds: [{ ma, don, dt_bh, dt_nv, dt_pk, ton, so_mau, sl30, dut, sap, khong, ton_khong }], luc_ton }
--   don        : số đơn trong kỳ (so_don khác nhau, dòng bán SL > 0)
--   dt_bh/nv/pk: doanh thu kỳ theo ngành (cùng cách tính dt của báo cáo: SL × giá sale nếu có, không thì giá bán)
--   tình trạng hàng TẠI CỬA HÀNG theo từng mẫu (giống mục Cửa hàng của Theo dõi hàng bán — SQL 342):
--     ton = tồn hiện tại · so_mau = số mẫu còn tồn · sl30 = bán 30 ngày gần nhất
--     dut = mẫu hết hàng (đang bán trong 30 ngày mà tồn ≤ 0) · sap = mẫu sắp hết (đủ bán ≤ 7 ngày)
--     khong = mẫu có tồn mà 30 ngày không bán · ton_khong = số cái của các mẫu đó
-- Danh sách cửa hàng = sale_ch_ds của chiến dịch (cửa hàng mới thêm vào chiến dịch tự vào báo cáo).
-- Không DROP, không DELETE. Chỉ THÊM 1 khoá vào kết quả — giao diện cũ không ảnh hưởng.

create or replace function chiahang._fn_sale_ch_xb(p_ch text[], p_tu date, p_den date, p_hn date)
returns jsonb language sql stable security definer set search_path = chiahang, public as $$
  with spm as materialized (select * from _fn_xb_sp_map()),
  b as materialized (
    select b.ma_ch, b.ngay, b.so_don, b.barcode, b.so_luong sl,
           b.so_luong * coalesce(nullif(b.gia_sale, 0), b.gia_ban, 0) dt, b.nganh_1
    from ban_hang b
    where b.ma_ch = any(p_ch) and b.ngay between least(p_tu, p_hn - 29) and greatest(p_den, p_hn)),
  k as (
    select b.ma_ch,
      count(distinct b.so_don) filter (where b.ngay between p_tu and p_den and b.sl > 0) don,
      sum(b.dt) filter (where b.ngay between p_tu and p_den and b.nganh_1 = 'Mũ bảo hiểm') dt_bh,
      sum(b.dt) filter (where b.ngay between p_tu and p_den and b.nganh_1 = 'Nón vải') dt_nv,
      sum(b.dt) filter (where b.ngay between p_tu and p_den and b.nganh_1 = 'Phụ kiện') dt_pk
    from b group by b.ma_ch),
  b30 as (
    select b.ma_ch con, m.mm, sum(b.sl) sl30
    from b join spm m on m.barcode = b.barcode
    where b.ngay between p_hn - 29 and p_hn group by 1, 2),
  t as (
    select t.ma_ch con, m.mm, sum(t.ton_hien_tai) ton
    from ton_kho t join spm m on m.barcode = t.barcode
    where t.ma_ch = any(p_ch) group by 1, 2),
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
  select jsonb_build_object(
    'hn', p_hn,
    'ds', coalesce(jsonb_agg(jsonb_build_object(
        'ma', c.ma, 'don', coalesce(k.don, 0),
        'dt_bh', coalesce(k.dt_bh, 0), 'dt_nv', coalesce(k.dt_nv, 0), 'dt_pk', coalesce(k.dt_pk, 0),
        'ton', coalesce(tt.ton, 0), 'so_mau', coalesce(tt.so_mau, 0), 'sl30', coalesce(tt.sl30, 0),
        'dut', coalesce(tt.dut, 0), 'sap', coalesce(tt.sap, 0), 'khong', coalesce(tt.khong, 0), 'ton_khong', coalesce(tt.ton_khong, 0))), '[]'::jsonb),
    'luc_ton', (select max(t2.snapshot_at) from ton_kho t2 where t2.ma_ch = any(p_ch)))
  from unnest(p_ch) c(ma) left join k on k.ma_ch = c.ma left join tt on tt.con = c.ma
$$;
revoke execute on function chiahang._fn_sale_ch_xb(text[], date, date, date) from public, anon, authenticated;

-- Gắn vào _fn_sale_ch_bc: thêm khoá 'ch_xb' ngay trước 'truoc_sau' (thay đúng 1 chỗ, chạy lại không sao)
do $$
declare f text := pg_get_functiondef('chiahang._fn_sale_ch_bc(date,date,text[],text,integer)'::regprocedure);
  cu text := '''truoc_sau'', coalesce(';
  moi text := '''ch_xb'', _fn_sale_ch_xb(v_ch, v_tu, v_den, coalesce(v_moi, current_date)),   -- NEW - 3.211.0
    ''truoc_sau'', coalesce(';
begin
  if f like '%_fn_sale_ch_xb%' then return; end if;
  if (length(f) - length(replace(f, cu, ''))) / length(cu) <> 1 then raise exception 'cu'; end if;
  execute replace(f, cu, moi);
end $$;

-- Kiểm tra: số cửa hàng trong ch_xb = số cửa hàng chọn; tổng doanh thu 3 ngành ≈ tổng doanh thu kỳ
with r as (select chiahang._fn_sale_ch_bc(null, null, null, null, 1) v)
select jsonb_array_length(v->'ch_xb'->'ds') = (v->>'so_ch_chon')::int khop_so_ch,
  (select sum((e->>'dt_bh')::numeric + (e->>'dt_nv')::numeric + (e->>'dt_pk')::numeric) from jsonb_array_elements(v->'ch_xb'->'ds') e) dt_3_nganh,
  (v->'tq'->>'dt')::numeric dt_ky,
  (select sum((e->>'don')::int) from jsonb_array_elements(v->'ch_xb'->'ds') e) so_don
from r;
