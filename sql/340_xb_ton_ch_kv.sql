-- NEW - 3.200.0 (14/12/2026): THEO DÕI HÀNG BÁN — tồn CỬA HÀNG │ tồn KHU VỰC trên thẻ Vừa bán + tồn trong mục Kênh
-- 1) _fn_xb_ton2(p_ch, p_kv): thay _fn_xb_ton (3.199.x)
--      m  = { "<cửa hàng / đội>|<mã>": tồn tại đó }              (chỉ nhóm ch + ds — kênh online không có tồn cửa hàng)
--      r  = { "<cửa hàng>|<mã>": tổng tồn các cửa hàng cùng khu vực } (đội sale: lấy khu vực của cửa hàng nơi đội đứng bán)
--      kv = { "<cửa hàng>": "Hồ Chí Minh" } · luc = giờ chụp tồn mới nhất
--    Sửa luôn lỗi 3.199.1: thẻ TikTok / Shopee của TGĐ bị hiện "Hết" (trước đây tính tồn cho cả kênh online).
-- 2) fn_xb_chuoi: mỗi dòng thêm phần tử thứ 8 = nơi đứng bán (noi) — bản app cũ bỏ qua, không lỗi.
-- 3) _fn_xb_ton_mm + fn_xb_nhom: mục Kênh → tồn của MẪU (gộp mọi size) tại từng cửa hàng / đội, cho các mẫu bán chạy hiện dưới mỗi dòng.
-- Tồn = ton_kho.ton_hien_tai (mã bán = san_pham.ma_tham_chieu → barcode). Tồn khu vực cộng phần dương của từng cửa hàng "Khu vực …".
-- Không DROP, không DELETE.

create or replace function chiahang._fn_xb_ton2(p_ch text[], p_kv text[])
returns jsonb language sql stable security definer set search_path = chiahang, public as $$
  with c as (
    select k, split_part(k, '|', 1) con, substr(k, strpos(k, '|') + 1) ma
    from unnest(coalesce(p_ch, '{}'::text[])) k where strpos(k, '|') > 0),
  cb as (select distinct c.k, c.con, s.barcode from c join san_pham s on s.ma_tham_chieu = c.ma),
  ct as (
    select cb.k, sum(coalesce(t.ton_hien_tai, 0))::int n, max(t.snapshot_at) luc
    from cb left join ton_kho t on t.ma_ch = cb.con and t.barcode = cb.barcode group by cb.k),
  v as (
    select k, split_part(k, '|', 1) noi, substr(k, strpos(k, '|') + 1) ma
    from unnest(coalesce(p_kv, '{}'::text[])) k where strpos(k, '|') > 0),
  vk as materialized (
    select v.k, v.noi, v.ma, h.khu_vuc kv from v join cua_hang h on h.ma_ch = v.noi where h.khu_vuc like 'Khu vực %'),
  kb as materialized (
    select distinct z.kv, z.ma, s.barcode from (select distinct kv, ma from vk) z join san_pham s on s.ma_tham_chieu = z.ma),
  kt as (
    select kb.kv, kb.ma, sum(greatest(t.ton_hien_tai, 0))::int n
    from kb join ton_kho t on t.barcode = kb.barcode join cua_hang h on h.ma_ch = t.ma_ch and h.khu_vuc = kb.kv group by 1, 2)
  select jsonb_build_object(
    'm', coalesce((select jsonb_object_agg(ct.k, ct.n) from ct), '{}'::jsonb),
    'r', coalesce((select jsonb_object_agg(vk.k, coalesce(kt.n, 0)) from vk left join kt on kt.kv = vk.kv and kt.ma = vk.ma
                   where exists (select 1 from kb where kb.kv = vk.kv and kb.ma = vk.ma)), '{}'::jsonb),
    'kv', coalesce((select jsonb_object_agg(z.noi, regexp_replace(z.kv, '^Khu vực\s*', '')) from (select distinct vk.noi, vk.kv from vk) z), '{}'::jsonb),
    'luc', (select max(ct.luc) from ct))
$$;
revoke execute on function chiahang._fn_xb_ton2(text[], text[]) from public, anon, authenticated;

create or replace function chiahang._fn_xb_ton_mm(p_khoa text[])
returns jsonb language sql stable security definer set search_path = chiahang, public as $$
  with c as (
    select k, split_part(k, '|', 1) con, substr(k, strpos(k, '|') + 1) mm
    from unnest(coalesce(p_khoa, '{}'::text[])) k where strpos(k, '|') > 0),
  sp as materialized (
    select coalesce(nullif(_fn_nh_ma_me(s.ma_tham_chieu), ''), s.ma_tham_chieu) mm, s.barcode
    from san_pham s where s.ma_tham_chieu is not null),
  cb as (select distinct c.k, c.con, sp.barcode from c join sp on sp.mm = c.mm),
  ct as (
    select cb.k, sum(coalesce(t.ton_hien_tai, 0))::int n, max(t.snapshot_at) luc
    from cb left join ton_kho t on t.ma_ch = cb.con and t.barcode = cb.barcode group by cb.k)
  select jsonb_build_object('m', coalesce((select jsonb_object_agg(ct.k, ct.n) from ct), '{}'::jsonb), 'luc', (select max(ct.luc) from ct))
$$;
revoke execute on function chiahang._fn_xb_ton_mm(text[]) from public, anon, authenticated;

-- fn_xb_chuoi: tồn cửa hàng + khu vực, thêm nơi đứng bán (đội sale) vào mỗi dòng
-- Lưu ý: _fn_xb_dong KHÔNG trả cột noi → lấy noi từ xb_dong theo id (khoá chính) sau khi đã cắt 300 dòng.
do $$
declare f text := pg_get_functiondef('chiahang.fn_xb_chuoi(uuid,jsonb,jsonb,text,integer)'::regprocedure);
  cu1 text := '''ton'', _fn_xb_ton(array(select distinct k3.con || ''|'' || k3.ma from k k3))';
  moi1 text := '''ton'', _fn_xb_ton2(array(select distinct k3.con || ''|'' || k3.ma from k k3 where k3.nhom in (''ch'', ''ds'')),'
            || ' array(select distinct coalesce(d4.noi, k4.con) || ''|'' || k4.ma from k k4 left join xb_dong d4 on k4.nhom = ''ds'' and d4.id = k4.id'
            || ' where k4.nhom = ''ch'' or (k4.nhom = ''ds'' and d4.noi is not null)))';   -- NEW - 3.200.0
  cu2 text := 'k.id, k.nhom, k.con, k.ma, k.mm, k.sl)';
  moi2 text := 'k.id, k.nhom, k.con, k.ma, k.mm, k.sl, case when k.nhom = ''ds'' then (select d.noi from xb_dong d where d.id = k.id) end)';
begin
  if f like '%_fn_xb_ton2(%' then return; end if;
  if (length(f) - length(replace(f, cu1, ''))) / length(cu1) <> 2 then raise exception 'fn_xb_chuoi: không thấy đúng 2 chỗ tồn'; end if;
  if (length(f) - length(replace(f, cu2, ''))) / length(cu2) <> 2 then raise exception 'fn_xb_chuoi: không thấy đúng 2 chỗ dòng'; end if;
  execute replace(replace(f, cu1, moi1), cu2, moi2);
end $$;

-- fn_xb_nhom: mục Kênh → tồn mẫu tại từng cửa hàng / đội
do $$
declare f text := pg_get_functiondef('chiahang.fn_xb_nhom(uuid,jsonb,text,integer)'::regprocedure);
  cu text := '''spm'', _fn_xb_spj(array(select distinct r.mm from r where r.r <= v_top)))';
  moi text := '''spm'', _fn_xb_spj(array(select distinct r.mm from r where r.r <= v_top)),'
           || ' ''ton'', case when v_kv then null else _fn_xb_ton_mm(array(select distinct r.k2 || ''|'' || r.mm from r'
           || ' where r.r <= v_top and r.k1 in (''ch'', ''ds''))) end)';   -- NEW - 3.200.0
begin
  if f like '%_fn_xb_ton_mm(%' then return; end if;
  if (length(f) - length(replace(f, cu, ''))) / length(cu) <> 1 then raise exception 'fn_xb_nhom: không thấy đúng 1 chỗ'; end if;
  execute replace(f, cu, moi);
end $$;

-- Kiểm tra (1 bảng)
select pg_get_functiondef('chiahang.fn_xb_chuoi(uuid,jsonb,jsonb,text,integer)'::regprocedure) like '%d4.noi%' chuoi_da_va,
  pg_get_functiondef('chiahang.fn_xb_nhom(uuid,jsonb,text,integer)'::regprocedure) like '%_fn_xb_ton_mm(%' nhom_da_va,
  has_function_privilege('anon', 'chiahang._fn_xb_ton2(text[],text[])', 'execute') or has_function_privilege('anon', 'chiahang._fn_xb_ton_mm(text[])', 'execute') anon_goi_truc_tiep;
