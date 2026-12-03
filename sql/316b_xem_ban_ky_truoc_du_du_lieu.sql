-- =====================================================================================================
-- 316b — Theo dõi hàng bán: chỉ so kỳ trước khi kỳ trước CÓ ĐỦ dữ liệu (NEW - 316b)
--   Đo 03/12 trên số thật: dữ liệu bắt đầu TikTok 22/04/2026, Đội sale 06/08/2026, Nhanh 01/10/2026.
--   Xem 90 ngày → kỳ trước rơi vào lúc chưa có dữ liệu → "tăng 3.000%" sai. Nay: kỳ trước bắt đầu trước ngày
--   có dữ liệu của bất kỳ nguồn nào đang xem → kỳ trước rỗng (tu0 = tu, den0 = tu − 1) → màn không hiện so sánh.
-- =====================================================================================================
create or replace function chiahang._fn_xb_bo_loc(u jsonb, p_loc jsonb)
returns jsonb language plpgsql stable security definer set search_path = chiahang, public as $$
declare v_hn date := (now() at time zone 'Asia/Ho_Chi_Minh')::date; v_tu date; v_den date;
  v_cap text[]; v_chon text[]; v_gf text[]; v_sub text[]; v_q text; v_qm jsonb; v_ng text[]; v_dl date; v_tu0 date; v_den0 date;
begin
  v_den := least(coalesce(nullif(p_loc->>'den', '')::date, v_hn), v_hn + 1);
  v_tu := coalesce(nullif(p_loc->>'tu', '')::date, v_den);
  if v_tu > v_den then v_tu := v_den; end if;
  if v_den - v_tu > 400 then v_tu := v_den - 400; end if;
  v_cap := array(select jsonb_array_elements_text(u->'nhom'));
  v_chon := case when jsonb_typeof(p_loc->'kenh') = 'array' then array(select jsonb_array_elements_text(p_loc->'kenh')) else '{}' end;
  if cardinality(v_chon) = 0 then
    v_gf := v_cap; v_sub := '{}';
  else
    v_gf := array(select s from unnest(v_chon) s where position('|' in s) = 0 and s = any(v_cap));
    v_sub := array(select s from unnest(v_chon) s where position('|' in s) > 0 and split_part(s, '|', 1) = any(v_cap)
                   and not split_part(s, '|', 1) = any(v_chon));
  end if;
  v_q := nullif(_fn_tt_kd(p_loc->>'q'), '');
  if v_q is not null then
    select coalesce(jsonb_agg(p.mm), '[]') into v_qm from xb_sp p
    where p.k like '%' || v_q || '%' or (length(p.km) >= 4 and v_q like p.km || '%');
  end if;
  -- NEW - 316b: ngày bắt đầu có dữ liệu của các nguồn đang xem (đọc khoá chính xb_ky — rất nhanh)
  v_ng := array(select distinct case when g like 'tt:%' then 't' when g = 'ds' then 'd' when g like 'nh:%' then 'n' else 'c' end
                from unnest(v_gf || array(select split_part(s, '|', 1) from unnest(v_sub) s)) g);
  select max(m) into v_dl from (select (select min(k.ngay) from xb_ky k where k.nguon = n and k.ngay > date '2000-01-05') m from unnest(v_ng) n) z;
  v_tu0 := v_tu - (v_den - v_tu + 1); v_den0 := v_tu - 1;
  if v_dl is null or v_tu0 < v_dl then v_tu0 := v_tu; v_den0 := v_tu - 1; end if;   -- kỳ trước rỗng
  return jsonb_build_object('tu', v_tu, 'den', v_den, 'hn', v_hn, 'gf', to_jsonb(v_gf), 'sub', to_jsonb(v_sub),
    'tu0', v_tu0, 'den0', v_den0,
    'ng', case when jsonb_typeof(p_loc->'ng') = 'array' and jsonb_array_length(p_loc->'ng') > 0 then p_loc->'ng' end,
    'kv', case when jsonb_typeof(p_loc->'kv') = 'array' and jsonb_array_length(p_loc->'kv') > 0 then p_loc->'kv' end,
    'q', v_q, 'qm', v_qm);
end $$;
revoke execute on function chiahang._fn_xb_bo_loc(jsonb, jsonb) from public, anon, authenticated;
