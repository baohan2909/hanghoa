-- NEW - 3.199.0 (14/12/2026): THEO DÕI HÀNG BÁN — ô TỒN trên thẻ Vừa bán của trợ lý
-- Mỗi thẻ = 1 sản phẩm bán ra tại 1 cửa hàng / đội sale → kèm TỒN HIỆN TẠI của đúng mã đó tại đúng nơi đó.
--   · mã bán (xb_dong.ma) = ma_tham_chieu → san_pham.barcode → ton_kho(ma_ch = cửa hàng / đội trên thẻ, barcode).ton_hien_tai
--   · không có dòng tồn = 0 (hết) · mã không khớp danh mục → không trả (thẻ không hiện ô tồn)
-- fn_xb_chuoi trả thêm khoá 'ton' = { m: { "<nơi>|<mã>": số }, luc: giờ chụp tồn mới nhất }.
-- Không DROP, không DELETE.

create or replace function chiahang._fn_xb_ton(p_khoa text[])
returns jsonb language sql stable security definer set search_path = chiahang, public as $$
  with c as (
    select k, split_part(k, '|', 1) con, substr(k, strpos(k, '|') + 1) ma
    from unnest(coalesce(p_khoa, '{}'::text[])) k where strpos(k, '|') > 0),
  b as (select distinct c.k, c.con, s.barcode from c join san_pham s on s.ma_tham_chieu = c.ma),
  t as (
    select b.k, sum(coalesce(t.ton_hien_tai, 0))::int n, max(t.snapshot_at) luc
    from b left join ton_kho t on t.ma_ch = b.con and t.barcode = b.barcode group by b.k)
  select jsonb_build_object('m', coalesce((select jsonb_object_agg(t.k, t.n) from t), '{}'::jsonb), 'luc', (select max(t.luc) from t))
$$;
revoke execute on function chiahang._fn_xb_ton(text[]) from public, anon, authenticated;

do $$
declare f text := pg_get_functiondef('chiahang.fn_xb_chuoi(uuid,jsonb,jsonb,text,integer)'::regprocedure);
  cu text := '''spm'', _fn_xb_spj(array(select distinct k2.mm from k k2))), count(*)';
  moi text := '''spm'', _fn_xb_spj(array(select distinct k2.mm from k k2)),'
           || ' ''ton'', _fn_xb_ton(array(select distinct k3.con || ''|'' || k3.ma from k k3))), count(*)';   -- NEW - 3.199.0
begin
  if f like '%_fn_xb_ton(%' then return; end if;   -- đã vá
  if (length(f) - length(replace(f, cu, ''))) / length(cu) <> 2 then raise exception 'Không thấy đúng 2 chỗ cần sửa'; end if;
  execute replace(f, cu, moi);
end $$;

-- Kiểm tra (1 bảng)
select pg_get_functiondef('chiahang.fn_xb_chuoi(uuid,jsonb,jsonb,text,integer)'::regprocedure) like '%_fn_xb_ton(%' da_va,
  has_function_privilege('anon', 'chiahang._fn_xb_ton(text[])', 'execute') anon_goi_truc_tiep;
