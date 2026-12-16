-- NEW - 3.208.0 (16/12/2026): CHIA HÀNG CỬA HÀNG SALE — số BÁN theo khoảng thời gian cho cột THAM CHIẾU
--   Dùng chung 1 màn cho cả 2 nhu cầu:
--     · cửa hàng sale MỚI (chưa có số bán sale) → tham chiếu chỉ có tồn cửa hàng, hoặc mượn số bán của 1 cửa hàng cũ tương tự
--     · cửa hàng sale CŨ → bán trong kỳ + trung bình / ngày + tồn hiện tại của từng cửa hàng
--   Kỳ: p_so_ngay (7 / 14 / 30… ngày gần nhất có số liệu) · hoặc p_tu → p_den · để trống cả hai = TỪ NGÀY TRIỂN KHAI của từng cửa hàng.
--   Cửa hàng đã triển khai: kỳ không tính những ngày TRƯỚC ngày triển khai (đúng sức bán hàng sale).
--   Trả: { den, moi, ch: { ma_ch: { tu, den, n, b: [[barcode, số bán], …] } } } — số bán = bán − trả (chỉ mã trong danh sách hàng sale).
-- Chỉ đọc. Không DROP, không DELETE.
create or replace function chiahang.fn_chia_sale_ban(p_token uuid, p_ds_ch text[], p_so_ngay integer default null,
  p_tu date default null, p_den date default null, p_chien_dich integer default 1)
returns jsonb language plpgsql stable security definer set search_path = chiahang, public set statement_timeout = '30s' as $$
declare u jsonb; v_moi date; v_den date; v_cd date; v jsonb;
begin
  u := _fn_dt_u(p_token);
  if not coalesce((u->>'ql')::boolean, false) then raise exception 'Chỉ Điều phối / Quản trị dùng được chia hàng cửa hàng sale'; end if;
  if p_ds_ch is null or cardinality(p_ds_ch) = 0 then return jsonb_build_object('ch', '{}'::jsonb); end if;
  select bat_dau into v_cd from sale_ch where id = p_chien_dich;
  select max(ngay) into v_moi from ban_hang where ngay between current_date - 10 and current_date;
  v_den := least(coalesce(p_den, v_moi, current_date), current_date);
  with ky as (
    select d.ma_ch, d.bat_dau,
      case when p_tu is not null then greatest(p_tu, coalesce(d.bat_dau, p_tu))
           when coalesce(p_so_ngay, 0) > 0 then greatest(v_den - p_so_ngay + 1, coalesce(d.bat_dau, v_den - p_so_ngay + 1))
           else d.bat_dau end tu
    from sale_ch_ds d where d.chien_dich_id = p_chien_dich and d.ma_ch = any(p_ds_ch)),
  ma as materialized (select barcode from sale_ch_sp where chien_dich_id = p_chien_dich),
  b as (
    select k.ma_ch, h.barcode, sum(h.so_luong)::int sl
    from ky k join ban_hang h on h.ma_ch = k.ma_ch and h.ngay between k.tu and v_den
    where k.tu is not null and k.tu <= v_den and h.barcode in (select barcode from ma)
    group by 1, 2 having sum(h.so_luong) <> 0)
  select jsonb_object_agg(k.ma_ch, jsonb_build_object(
      'tu', k.tu, 'den', case when k.tu is null then null else v_den end,
      'n', case when k.tu is null or k.tu > v_den then 0 else v_den - k.tu + 1 end,
      'b', coalesce((select jsonb_agg(jsonb_build_array(b.barcode, b.sl) order by b.sl desc) from b where b.ma_ch = k.ma_ch), '[]'::jsonb)))
  into v from ky k;
  return jsonb_build_object('den', v_den, 'moi', v_moi, 'cd', v_cd, 'ch', coalesce(v, '{}'::jsonb));
end $$;
grant execute on function chiahang.fn_chia_sale_ban(uuid, text[], integer, date, date, integer) to anon, authenticated;
