-- =====================================================================================================
-- 316 — ĐÃ CHẠY 03/12/2026 14:45 (đã nạp lại bảng đệm toàn bộ; đối chiếu hôm qua TikTok 871 = 871, Đội sale 2.879 = 2.879).
--   Đã chạy thử 03/12 trên Postgres tại chỗ với dữ liệu giả: tạo hàm, nạp bảng đệm, gọi đủ 8 hàm, màn hình mới đọc đúng.
--   NEW - 316: thêm KHU VỰC (tỉnh / thành người mua — đơn TikTok + Nhanh; chuẩn hoá về 34 tỉnh thành hiện hành),
--              so với kỳ trước (tính đến cùng giờ), báo cáo theo kênh / theo khu vực có sẵn sản phẩm bán chạy,
--              dữ liệu thẻ sản phẩm (xu hướng, tỷ trọng kênh, khu vực mua nhiều nhất) — không cần bấm vào mới thấy.
--   Đội sale bán trực tiếp và phần đơn Shopee bị sàn ẩn địa chỉ KHÔNG có tỉnh → kv = '' (báo cáo ghi rõ).
--   Sau khi chạy: nạp lại bảng đệm 1 lần (chữ ký thêm tỉnh) — câu cuối file.
-- =====================================================================================================
set search_path = chiahang, public;

alter table chiahang.xb_dong add column if not exists kv text not null default '';

-- Chuẩn hoá tên tỉnh (đủ kiểu viết: có dấu / không dấu / "Tỉnh…" / "Thành phố…" / tên cũ trước sáp nhập) → 34 tỉnh thành
create or replace function chiahang._fn_xb_tinh(p text)
returns text language sql immutable as $$
  select case
    when k.v = '' then ''
    when k.v in ('hochiminh', 'saigon', 'hcm', 'hochiminhville', 'binhduong', 'bariavungtau', 'vungtau') then 'TP. Hồ Chí Minh'
    when k.v = 'hanoi' then 'Hà Nội'
    when k.v in ('haiphong', 'haiduong') then 'Hải Phòng'
    when k.v in ('danang', 'quangnam') then 'Đà Nẵng'
    when k.v in ('hue', 'thuathienhue') then 'Huế'
    when k.v in ('cantho', 'soctrang', 'haugiang') then 'Cần Thơ'
    when k.v in ('tayninh', 'longan') then 'Tây Ninh'
    when k.v in ('dongnai', 'binhphuoc') then 'Đồng Nai'
    when k.v in ('angiang', 'kiengiang') then 'An Giang'
    when k.v in ('dongthap', 'tiengiang') then 'Đồng Tháp'
    when k.v in ('vinhlong', 'bentre', 'travinh') then 'Vĩnh Long'
    when k.v in ('camau', 'baclieu') then 'Cà Mau'
    when k.v in ('lamdong', 'daknong', 'dacnong', 'binhthuan') then 'Lâm Đồng'
    when k.v in ('khanhhoa', 'ninhthuan') then 'Khánh Hòa'
    when k.v in ('daklak', 'daclak', 'phuyen') then 'Đắk Lắk'
    when k.v in ('gialai', 'binhdinh') then 'Gia Lai'
    when k.v in ('quangngai', 'kontum') then 'Quảng Ngãi'
    when k.v in ('quangtri', 'quangbinh') then 'Quảng Trị'
    when k.v = 'nghean' then 'Nghệ An'
    when k.v = 'hatinh' then 'Hà Tĩnh'
    when k.v = 'thanhhoa' then 'Thanh Hóa'
    when k.v in ('ninhbinh', 'hanam', 'namdinh') then 'Ninh Bình'
    when k.v in ('hungyen', 'thaibinh') then 'Hưng Yên'
    when k.v in ('bacninh', 'bacgiang') then 'Bắc Ninh'
    when k.v in ('phutho', 'vinhphuc', 'hoabinh') then 'Phú Thọ'
    when k.v in ('thainguyen', 'backan', 'baccan') then 'Thái Nguyên'
    when k.v in ('laocai', 'yenbai') then 'Lào Cai'
    when k.v in ('tuyenquang', 'hagiang') then 'Tuyên Quang'
    when k.v = 'quangninh' then 'Quảng Ninh'
    when k.v = 'langson' then 'Lạng Sơn'
    when k.v = 'caobang' then 'Cao Bằng'
    when k.v = 'sonla' then 'Sơn La'
    when k.v = 'dienbien' then 'Điện Biên'
    when k.v = 'laichau' then 'Lai Châu'
    else 'Khác' end
  from (select regexp_replace(chiahang._fn_tt_kd(p), '^(tinh|thanhpho|tp|pho)', '') v) k
$$;

create or replace function chiahang._fn_xb_nap(p_nguon text, p_ngay date[])
returns void language plpgsql security definer set search_path = chiahang, public as $$
begin
  delete from xb_dong where nguon = p_nguon and ngay = any(p_ngay);
  if p_nguon = 't' then
    with r as (
      select 't' || l.ma_don || ':' || l.sku_id id, d.ngay, date_trunc('milliseconds', d.tao_luc) luc,
        _fn_xb_tt_nhom(l.creator, c.loai, c.ma_ch) nhom, coalesce(l.creator, '') con, coalesce(l.seller_sku, '') ma,
        coalesce(nullif(_fn_nh_ma_me(coalesce(_fn_tt_mame_gop(l.seller_sku, l.ma_me), l.seller_sku)), ''), nullif(l.seller_sku, ''), '?') mm,
        case when coalesce(l.ten_sp, '') ilike '%phụ kiện%' or coalesce(l.ma_me, l.seller_sku, '') ilike 'LUOI%' then 'PK'
             when coalesce(l.danh_muc, '') in ('Mũ bảo hiểm', 'Đồ bảo hộ') or coalesce(l.ten_sp, '') ilike '%bảo hiểm%' then 'BH' else 'NV' end ng0,
        greatest(l.so_luong - coalesce(l.sl_tra, 0) - coalesce(l.sl_huy, 0) - coalesce(l.sl_qua, 0), 0) sl, l.ten_sp ten, _fn_xb_tinh(d.tinh) kv
      from tt_don d join tt_don_dong l on l.ma_don = d.ma_don left join tt_creator c on c.handle = l.creator
      where d.ngay = any(p_ngay) and d.tao_luc is not null
        and d.tt is distinct from 'huy' and not coalesce(d.la_mau, false) and not coalesce(d.la_doi, false)),
    ins as (
      insert into xb_dong (id, nguon, ngay, luc, nhom, con, ma, mm, ng0, sl, kv)
      select r.id, 't', r.ngay, r.luc, r.nhom, r.con, r.ma, r.mm, r.ng0, r.sl, r.kv from r where r.sl > 0
      on conflict (id) do update set nguon = excluded.nguon, ngay = excluded.ngay, luc = excluded.luc, nhom = excluded.nhom, con = excluded.con,
        ma = excluded.ma, mm = excluded.mm, ng0 = excluded.ng0, sl = excluded.sl, kv = excluded.kv returning 1)
    insert into xb_sp (mm, ten, k, km)
    select r.mm, max(r.ten), _fn_tt_kd(r.mm || ' ' || coalesce(max(r.ten), '')), _fn_tt_kd(r.mm) from r where r.sl > 0 group by r.mm
    on conflict (mm) do update set ten = excluded.ten, k = _fn_tt_kd(xb_sp.mm || ' ' || excluded.ten || ' ' || coalesce(xb_sp.n3, ''))
    where xb_sp.ten is null and excluded.ten is not null;
  elsif p_nguon = 'd' then
    with r as (
      select 'd' || b.id id, b.ngay, date_trunc('milliseconds', (b.ngay + coalesce(b.gio, time '12:00')) at time zone 'Asia/Ho_Chi_Minh') luc,
        'ds' nhom, coalesce(b.ma_ch, '') con, coalesce(b.ma_tham_chieu, '') ma,
        coalesce(nullif(_fn_nh_ma_me(b.ma_tham_chieu), ''), nullif(b.ma_tham_chieu, ''), '?') mm,
        case when b.nganh_1 ilike '%bảo hiểm%' then 'BH' when b.nganh_1 ilike 'phụ kiện%' then 'PK' else 'NV' end ng0, b.so_luong sl, ''::text kv
      from ban_hang_doi_sale b where b.ngay = any(p_ngay) and coalesce(b.so_luong, 0) <> 0),
    ins as (
      insert into xb_dong (id, nguon, ngay, luc, nhom, con, ma, mm, ng0, sl, kv)
      select r.id, 'd', r.ngay, r.luc, r.nhom, r.con, r.ma, r.mm, r.ng0, r.sl, r.kv from r
      on conflict (id) do update set nguon = excluded.nguon, ngay = excluded.ngay, luc = excluded.luc, nhom = excluded.nhom, con = excluded.con,
        ma = excluded.ma, mm = excluded.mm, ng0 = excluded.ng0, sl = excluded.sl, kv = excluded.kv returning 1)
    insert into xb_sp (mm, k, km) select distinct r.mm, _fn_tt_kd(r.mm), _fn_tt_kd(r.mm) from r on conflict (mm) do nothing;
  elsif p_nguon = 'n' then
    with r as (
      select 'n' || l.don_id || ':' || l.stt || ':' || t.i id, d.ngay, date_trunc('milliseconds', d.tao_luc) luc,
        _fn_xb_nh_nhom(d.sale_channel) nhom, coalesce(d.sale_channel::text, '') con, coalesce(t.ma2, '') ma,
        coalesce(nullif(_fn_nh_ma_me(t.ma2), ''), nullif(t.ma2, ''), '?') mm,
        case when coalesce(l.ten, '') ilike '%bảo hiểm%' then 'BH' when coalesce(l.ma, '') ilike 'TUI%' or coalesce(l.ten, '') ilike '%túi%' then 'PK' else 'NV' end ng0,
        case when upper(btrim(coalesce(l.ma, ''))) = 'HGG' then 0 else coalesce(l.so_luong, 0) end sl, l.ten, _fn_xb_tinh(d.tinh_ten) kv
      from nh_don d join nh_don_dong l on l.don_id = d.id
      left join lateral (select regexp_match(upper(btrim(l.ma)), '^([A-Z0-9]+)-([^-]+)-(XS|S|M|L|XL|XXL|2XL)-(XS|S|M|L|XL|XXL|2XL)$') g) z on true
      cross join lateral (
        select 1 i, z.g[1] || '-' || z.g[2] || '-' || z.g[3] ma2 where z.g is not null
        union all select 2, z.g[1] || '-' || z.g[2] || '-' || z.g[4] where z.g is not null
        union all select 0, l.ma where z.g is null) t
      where d.ngay = any(p_ngay) and d.tao_luc is not null and d.sale_channel is distinct from 48 and _fn_nh_la_ban(d.loai)
        and _fn_nh_tt_nhom(d.trang_thai) not in ('huy', 'hoan', 'tb')),
    ins as (
      insert into xb_dong (id, nguon, ngay, luc, nhom, con, ma, mm, ng0, sl, kv)
      select r.id, 'n', r.ngay, r.luc, r.nhom, r.con, r.ma, r.mm, r.ng0, r.sl, r.kv from r where r.sl > 0
      on conflict (id) do update set nguon = excluded.nguon, ngay = excluded.ngay, luc = excluded.luc, nhom = excluded.nhom, con = excluded.con,
        ma = excluded.ma, mm = excluded.mm, ng0 = excluded.ng0, sl = excluded.sl, kv = excluded.kv returning 1)
    insert into xb_sp (mm, ten, k, km)
    select r.mm, max(r.ten), _fn_tt_kd(r.mm || ' ' || coalesce(max(r.ten), '')), _fn_tt_kd(r.mm) from r where r.sl > 0 group by r.mm
    on conflict (mm) do update set ten = excluded.ten, k = _fn_tt_kd(xb_sp.mm || ' ' || excluded.ten || ' ' || coalesce(xb_sp.n3, ''))
    where xb_sp.ten is null and excluded.ten is not null;
  elsif p_nguon = 'c' then
    with r as (
      select 'c' || b.id id, b.ngay, date_trunc('milliseconds', (b.ngay + coalesce(b.gio, time '12:00')) at time zone 'Asia/Ho_Chi_Minh') luc,
        'ch' nhom, coalesce(b.ma_ch, '') con, coalesce(b.ma_tham_chieu, '') ma,
        coalesce(nullif(_fn_nh_ma_me(b.ma_tham_chieu), ''), nullif(b.ma_tham_chieu, ''), '?') mm,
        case when b.nganh_1 ilike '%bảo hiểm%' then 'BH' when b.nganh_1 ilike 'phụ kiện%' then 'PK' else 'NV' end ng0, b.so_luong sl, ''::text kv
      from ban_hang b where b.ngay = any(p_ngay) and coalesce(b.so_luong, 0) <> 0
        and (coalesce(b.ma_ch, '') like 'CH%' or coalesce(b.ma_ch, '') like 'DB%')),
    ins as (
      insert into xb_dong (id, nguon, ngay, luc, nhom, con, ma, mm, ng0, sl, kv)
      select r.id, 'c', r.ngay, r.luc, r.nhom, r.con, r.ma, r.mm, r.ng0, r.sl, r.kv from r
      on conflict (id) do update set nguon = excluded.nguon, ngay = excluded.ngay, luc = excluded.luc, nhom = excluded.nhom, con = excluded.con,
        ma = excluded.ma, mm = excluded.mm, ng0 = excluded.ng0, sl = excluded.sl, kv = excluded.kv returning 1)
    insert into xb_sp (mm, k, km) select distinct r.mm, _fn_tt_kd(r.mm), _fn_tt_kd(r.mm) from r on conflict (mm) do nothing;
  end if;
end $$;

create or replace function chiahang._fn_xb_ky(p_nguon text, p_tu date, p_den date)
returns table(ngay date, ky text) language sql stable set search_path = chiahang, public as $$
  select d.ngay, count(*) || ':' || sum(hashtext(l.ma_don || '|' || coalesce(l.sku_id, '') || '|' || coalesce(l.seller_sku, '') || '|'
           || coalesce(l.ma_me, '') || '|' || coalesce(l.creator, '') || '|' || coalesce(c.loai, '') || '|' || coalesce(c.ma_ch, '') || '|'
           || (d.tt is not distinct from 'huy') || coalesce(d.la_mau, false) || coalesce(d.la_doi, false) || '|' || coalesce(extract(epoch from d.tao_luc)::bigint, 0) || '|' || coalesce(d.tinh, '') || '|'
           || (l.so_luong - coalesce(l.sl_tra, 0) - coalesce(l.sl_huy, 0) - coalesce(l.sl_qua, 0)))::bigint)
  from tt_don d join tt_don_dong l on l.ma_don = d.ma_don left join tt_creator c on c.handle = l.creator
  where p_nguon = 't' and d.ngay between p_tu and p_den group by 1
  union all
  select b.ngay, count(*) || ':' || sum(b.so_luong) || ':' || sum(b.id)
  from ban_hang_doi_sale b where p_nguon = 'd' and b.ngay between p_tu and p_den group by 1
  union all
  select d.ngay, count(*) || ':' || sum(hashtext(d.id || '|' || coalesce(d.sale_channel, 0) || '|' || coalesce(d.loai, 0) || '|'
           || (_fn_nh_tt_nhom(d.trang_thai) in ('huy', 'hoan', 'tb')) || '|' || coalesce(extract(epoch from d.tao_luc)::bigint, 0) || '|'
           || coalesce(l.stt, 0) || '|' || coalesce(l.ma, '') || '|' || coalesce(l.so_luong, 0) || '|' || coalesce(d.tinh_ten, ''))::bigint)
  from nh_don d left join nh_don_dong l on l.don_id = d.id where p_nguon = 'n' and d.ngay between p_tu and p_den group by 1
  union all
  select b.ngay, count(*) || ':' || sum(b.so_luong)
  from ban_hang b where p_nguon = 'c' and b.ngay between p_tu and p_den
    and (coalesce(b.ma_ch, '') like 'CH%' or coalesce(b.ma_ch, '') like 'DB%') group by 1
$$;

-- Bộ lọc chuẩn hoá: + lọc khu vực (kv), + kỳ trước liền kề cùng độ dài (tu0 … den0)
create or replace function chiahang._fn_xb_bo_loc(u jsonb, p_loc jsonb)
returns jsonb language plpgsql stable security definer set search_path = chiahang, public as $$
declare v_hn date := (now() at time zone 'Asia/Ho_Chi_Minh')::date; v_tu date; v_den date;
  v_cap text[]; v_chon text[]; v_gf text[]; v_sub text[]; v_q text; v_qm jsonb;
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
  return jsonb_build_object('tu', v_tu, 'den', v_den, 'hn', v_hn, 'gf', to_jsonb(v_gf), 'sub', to_jsonb(v_sub),
    'tu0', v_tu - (v_den - v_tu + 1), 'den0', v_tu - 1,   -- NEW - 316
    'ng', case when jsonb_typeof(p_loc->'ng') = 'array' and jsonb_array_length(p_loc->'ng') > 0 then p_loc->'ng' end,
    'kv', case when jsonb_typeof(p_loc->'kv') = 'array' and jsonb_array_length(p_loc->'kv') > 0 then p_loc->'kv' end,   -- NEW - 316
    'q', v_q, 'qm', v_qm);
end $$;

-- Dòng bán đã lọc: + cột kv, + lọc theo khu vực (đổi kiểu trả về → phải xoá rồi tạo lại)
drop function if exists chiahang._fn_xb_dong(jsonb);
create function chiahang._fn_xb_dong(L jsonb)
returns table(id text, luc timestamptz, ngay date, nhom text, con text, ma text, mm text, ng text, sl int, kv text)
language sql stable as $$
  select x.id, x.luc, x.ngay, x.nhom, x.con, x.ma, x.mm, coalesce(s.ng, x.ng0), x.sl, x.kv
  from chiahang.xb_dong x left join chiahang.xb_sp s on s.mm = x.mm
  where x.ngay between (L->>'tu')::date and (L->>'den')::date
    and (x.nhom = any(array(select jsonb_array_elements_text(L->'gf')))
         or (x.nhom || '|' || x.con) = any(array(select jsonb_array_elements_text(coalesce(L->'sub', '[]')))))
    and (jsonb_typeof(L->'ng') is distinct from 'array' or coalesce(s.ng, x.ng0) = any(array(select jsonb_array_elements_text(L->'ng'))))
    and (jsonb_typeof(L->'qm') is distinct from 'array' or x.mm = any(array(select jsonb_array_elements_text(L->'qm'))))
    and (jsonb_typeof(L->'kv') is distinct from 'array' or x.kv = any(array(select jsonb_array_elements_text(L->'kv'))))
    and (L->>'mm' is null or x.mm = L->>'mm')
$$;

-- B. TỔNG QUAN KỲ (đầu trang + Tổng quan + Sản phẩm)
--    sp: [mã, SL, lần bán cuối (ms), SL kỳ trước, {ô xu hướng: SL}, {nhóm kênh: SL}, khu vực mua nhiều nhất, SL khu vực đó]
create or replace function chiahang.fn_xb_tong(p_token uuid, p_loc jsonb)
returns jsonb language plpgsql security definer set search_path = chiahang, public set statement_timeout = '30s' as $$
declare u jsonb; L jsonb; L0 jsonb; v jsonb; v_cho int; v_tu date; v_den date; v_n int; v_nb int; v_moc timestamptz;
begin
  u := _fn_xb_u(p_token);
  L := _fn_xb_bo_loc(u, p_loc);
  v_tu := (L->>'tu')::date; v_den := (L->>'den')::date; v_n := v_den - v_tu + 1;
  L0 := L || jsonb_build_object('tu', L->'tu0', 'den', L->'den0');
  v_cho := _fn_xb_lam(L || jsonb_build_object('tu', L->'tu0'));
  v_moc := now() - make_interval(days => v_n);          -- kỳ trước chỉ tính đến cùng giờ (kỳ đang chạy dở so cho công bằng)
  v_nb := least(v_n, 12);                               -- số ô xu hướng trên thẻ sản phẩm
  with a as materialized (
    select x.ngay, x.nhom, x.mm, x.kv, x.ng, sum(x.sl) sl, coalesce(sum(x.sl) filter (where x.sl < 0), 0) tra,
           max(x.luc) filter (where x.sl > 0) cuoi
    from _fn_xb_dong(L) x group by 1, 2, 3, 4, 5),
  p as materialized (
    select x.nhom, x.mm, x.kv, sum(x.sl) sl from _fn_xb_dong(L0) x where x.luc <= v_moc group by 1, 2, 3),
  sp as materialized (select a.mm, sum(a.sl) sl, max(a.cuoi) cuoi from a group by a.mm having sum(a.sl) > 0),
  sp0 as materialized (select p.mm, sum(p.sl) sl from p group by 1),
  spk as (select t.mm, jsonb_object_agg(t.nhom, t.sl) o
          from (select a.mm, a.nhom, sum(a.sl) sl from a group by 1, 2 having sum(a.sl) > 0) t group by t.mm),
  spv as (select distinct on (t.mm) t.mm, t.kv, t.sl
          from (select a.mm, a.kv, sum(a.sl) sl from a where a.kv not in ('', 'Khác') group by 1, 2 having sum(a.sl) > 0) t
          order by t.mm, t.sl desc, t.kv),
  spc as (select t.mm, jsonb_object_agg(t.b, t.sl) o
          from (select a.mm, ((a.ngay - v_tu) * v_nb / v_n) b, sum(a.sl) sl from a group by 1, 2 having sum(a.sl) <> 0) t group by t.mm),
  kn as (select coalesce(c.nhom, d.nhom) nhom, coalesce(c.sl, 0) sl, coalesce(d.sl, 0) sl0
         from (select a.nhom, sum(a.sl) sl from a group by 1) c full join (select p.nhom, sum(p.sl) sl from p group by 1) d on d.nhom = c.nhom),
  kvv as (select coalesce(c.kv, d.kv) kv, coalesce(c.sl, 0) sl, coalesce(d.sl, 0) sl0
          from (select a.kv, sum(a.sl) sl from a group by 1) c full join (select p.kv, sum(p.sl) sl from p group by 1) d on d.kv = c.kv),
  gm as (select d.mm, coalesce(s.sl, 0) sl, d.sl sl0 from sp0 d left join sp s on s.mm = d.mm
         where d.sl - coalesce(s.sl, 0) > 0 order by d.sl - coalesce(s.sl, 0) desc, d.mm limit 12)
  select jsonb_build_object(
    'tu', L->'tu', 'den', L->'den', 'hn', L->'hn', 'tu0', L->'tu0', 'den0', L->'den0', 'cho', v_cho, 'nb', v_nb,
    'so_ngay', greatest(least(v_den, (L->>'hn')::date) - v_tu + 1, 1),
    'tong', coalesce((select sum(a.sl) from a), 0),
    'tong0', coalesce((select sum(p.sl) from p), 0),
    'tra', coalesce((select -sum(a.tra) from a), 0),
    'so_ma', (select count(*) from sp),
    'so_ma0', (select count(*) from sp0 where sp0.sl > 0),
    'ngay', coalesce((select jsonb_agg(jsonb_build_array(n.ngay, n.s) order by n.ngay) from (select a.ngay, sum(a.sl) s from a group by 1) n), '[]'),
    'gio', case when v_n = 1 then coalesce((select jsonb_agg(jsonb_build_array(n.h, n.s) order by n.h) from (
              select extract(hour from x.luc at time zone 'Asia/Ho_Chi_Minh')::int h, sum(x.sl) s from _fn_xb_dong(L) x where x.sl > 0 group by 1) n), '[]') end,
    'kenh', coalesce((select jsonb_agg(jsonb_build_array(kn.nhom, kn.sl, kn.sl0) order by kn.sl desc, kn.nhom) from kn), '[]'),
    'kv', coalesce((select jsonb_agg(jsonb_build_array(kvv.kv, kvv.sl, kvv.sl0) order by kvv.sl desc, kvv.kv) from kvv where kvv.kv <> ''), '[]'),
    'kv_khong', coalesce((select kvv.sl from kvv where kvv.kv = ''), 0),
    'ng', coalesce((select jsonb_object_agg(n.ng, n.s) from (select a.ng, sum(a.sl) s from a group by 1) n), '{}'),
    'sp', coalesce((select jsonb_agg(jsonb_build_array(sp.mm, sp.sl, floor(extract(epoch from sp.cuoi) * 1000), coalesce(sp0.sl, 0),
              coalesce(spc.o, '{}'), coalesce(spk.o, '{}'), spv.kv, spv.sl) order by sp.sl desc, sp.mm)
            from sp left join sp0 on sp0.mm = sp.mm left join spk on spk.mm = sp.mm left join spv on spv.mm = sp.mm left join spc on spc.mm = sp.mm), '[]'),
    'giam', coalesce((select jsonb_agg(jsonb_build_array(gm.mm, gm.sl, gm.sl0) order by gm.sl0 - gm.sl desc, gm.mm) from gm), '[]'),
    'spm', _fn_xb_spj(array(select sp.mm from sp) || array(select gm.mm from gm)))
  into v;
  return v;
end $$;

-- H. BÁO CÁO THEO NHÓM: p_theo 'kenh' (nhóm kênh + kênh con) | 'kv' (tỉnh / thành) — mỗi dòng kèm sản phẩm bán chạy
--    ds: [khoá 1, khoá 2, tên, SL, SL kỳ trước, số mã, [[mã, SL]…]]
create or replace function chiahang.fn_xb_nhom(p_token uuid, p_loc jsonb, p_theo text default 'kenh', p_top int default 6)
returns jsonb language plpgsql security definer set search_path = chiahang, public set statement_timeout = '30s' as $$
declare u jsonb; L jsonb; L0 jsonb; v jsonb; v_cho int; v_n int; v_moc timestamptz; v_kv boolean := (p_theo = 'kv');
  v_top int := least(greatest(coalesce(p_top, 6), 3), 12);
begin
  u := _fn_xb_u(p_token);
  L := _fn_xb_bo_loc(u, p_loc);
  v_n := (L->>'den')::date - (L->>'tu')::date + 1;
  L0 := L || jsonb_build_object('tu', L->'tu0', 'den', L->'den0');
  v_cho := _fn_xb_lam(L || jsonb_build_object('tu', L->'tu0'));
  v_moc := now() - make_interval(days => v_n);
  with a as materialized (
    select case when v_kv then x.kv else x.nhom end k1, case when v_kv then '' else x.con end k2, x.mm, sum(x.sl) sl
    from _fn_xb_dong(L) x group by 1, 2, 3),
  p as materialized (
    select case when v_kv then x.kv else x.nhom end k1, case when v_kv then '' else x.con end k2, sum(x.sl) sl
    from _fn_xb_dong(L0) x where x.luc <= v_moc group by 1, 2),
  g as materialized (select a.k1, a.k2, sum(a.sl) sl, count(*) filter (where a.sl > 0) so_ma from a group by 1, 2 having sum(a.sl) > 0),
  r as materialized (select a.k1, a.k2, a.mm, a.sl, row_number() over (partition by a.k1, a.k2 order by a.sl desc, a.mm) r from a where a.sl > 0),
  rt as (select r.k1, r.k2, jsonb_agg(jsonb_build_array(r.mm, r.sl) order by r.r) t from r where r.r <= v_top group by 1, 2)
  select jsonb_build_object(
    'theo', p_theo, 'tu', L->'tu', 'den', L->'den', 'hn', L->'hn', 'tu0', L->'tu0', 'den0', L->'den0', 'cho', v_cho,
    'tong', coalesce((select sum(g.sl) from g), 0),
    'ds', coalesce((select jsonb_agg(jsonb_build_array(g.k1, g.k2, case when v_kv then g.k1 else _fn_xb_con_ten(g.k1, g.k2) end,
              g.sl, coalesce(p.sl, 0), g.so_ma, coalesce(rt.t, '[]')) order by g.sl desc, g.k1, g.k2)
            from g left join p on p.k1 = g.k1 and p.k2 = g.k2 left join rt on rt.k1 = g.k1 and rt.k2 = g.k2), '[]'),
    'spm', _fn_xb_spj(array(select distinct r.mm from r where r.r <= v_top)))
  into v;
  return v;
end $$;

-- E. SO SÁNH: sản phẩm × (ngày | tuần | tháng | nhóm kênh | khu vực)
create or replace function chiahang.fn_xb_ss(p_token uuid, p_loc jsonb, p_theo text default 'ngay', p_mm jsonb default null, p_top int default 20)
returns jsonb language plpgsql security definer set search_path = chiahang, public set statement_timeout = '30s' as $$
declare u jsonb; L jsonb; v jsonb; v_top int := least(greatest(coalesce(p_top, 20), 3), 60); v_cho int;
  v_mm text[] := case when jsonb_typeof(p_mm) = 'array' and jsonb_array_length(p_mm) > 0 then array(select jsonb_array_elements_text(p_mm)) end;
begin
  u := _fn_xb_u(p_token);
  L := _fn_xb_bo_loc(u, p_loc);
  v_cho := _fn_xb_lam(L);
  with x as materialized (
    select t.mm, t.c, sum(t.sl) sl from (
      select x.mm, x.sl, case p_theo when 'tuan' then date_trunc('week', x.ngay)::date::text when 'thang' then to_char(x.ngay, 'YYYY-MM')
                              when 'kenh' then x.nhom when 'kv' then x.kv else x.ngay::text end c
      from _fn_xb_dong(L) x) t
    where p_theo <> 'kv' or t.c <> ''
    group by 1, 2),
  h as materialized (
    select x.mm, sum(x.sl) tong from x group by 1
    having (v_mm is null and sum(x.sl) > 0) or x.mm = any(v_mm)
    order by (v_mm is not null and x.mm = any(v_mm)) desc, sum(x.sl) desc, x.mm limit greatest(v_top, coalesce(cardinality(v_mm), 0))),
  cc as (select x.c, sum(x.sl) tong from x group by 1),
  o as (select h.mm, jsonb_object_agg(x.c, x.sl) o from x join h on h.mm = x.mm group by 1)
  select jsonb_build_object(
    'theo', p_theo, 'tu', L->'tu', 'den', L->'den', 'hn', L->'hn', 'cho', v_cho,
    'cot', coalesce((select jsonb_agg(jsonb_build_array(cc.c, cc.tong) order by case when p_theo in ('kenh', 'kv') then -cc.tong end, cc.c) from cc), '[]'),
    'hang', coalesce((select jsonb_agg(jsonb_build_array(h.mm, h.tong, coalesce(o.o, '{}')) order by h.tong desc, h.mm) from h left join o on o.mm = h.mm), '[]'),
    'spm', _fn_xb_spj(array(select h.mm from h)))
  into v;
  return v;
end $$;

-- F. BÁO CÁO 1 SẢN PHẨM trong kỳ (giữ lọc kênh / khu vực; bỏ lọc ngành / tìm): + khu vực, + kỳ trước
create or replace function chiahang.fn_xb_sp(p_token uuid, p_loc jsonb, p_mm text)
returns jsonb language plpgsql security definer set search_path = chiahang, public set statement_timeout = '30s' as $$
declare u jsonb; L jsonb; L0 jsonb; v jsonb; v_n int;
begin
  u := _fn_xb_u(p_token);
  L := (_fn_xb_bo_loc(u, p_loc) - 'ng' - 'q' - 'qm') || jsonb_build_object('mm', p_mm);
  L0 := L || jsonb_build_object('tu', L->'tu0', 'den', L->'den0');
  v_n := (L->>'den')::date - (L->>'tu')::date + 1;
  with x as materialized (select * from _fn_xb_dong(L))
  select jsonb_build_object(
    'mm', p_mm, 'tu', L->'tu', 'den', L->'den', 'hn', L->'hn', 'tu0', L->'tu0', 'den0', L->'den0',
    'so_ngay', greatest(least((L->>'den')::date, (L->>'hn')::date) - (L->>'tu')::date + 1, 1),
    'tong', coalesce((select sum(x.sl) from x), 0),
    'tong0', coalesce((select sum(y.sl) from _fn_xb_dong(L0) y where y.luc <= now() - make_interval(days => v_n)), 0),
    'tra', coalesce((select -sum(x.sl) from x where x.sl < 0), 0),
    'ngay', coalesce((select jsonb_agg(jsonb_build_array(n.ngay, n.s) order by n.ngay) from (select x.ngay, sum(x.sl) s from x group by 1) n), '[]'),
    'nhom', coalesce((select jsonb_agg(jsonb_build_array(n.nhom, n.s) order by n.s desc) from (select x.nhom, sum(x.sl) s from x group by 1) n), '[]'),
    'kenh', coalesce((select jsonb_agg(jsonb_build_array(n.nhom, n.con, _fn_xb_con_ten(n.nhom, n.con), n.s) order by n.s desc)
              from (select x.nhom, x.con, sum(x.sl) s from x group by 1, 2 having sum(x.sl) > 0 order by 3 desc limit 40) n), '[]'),
    'kv', coalesce((select jsonb_agg(jsonb_build_array(n.kv, n.s) order by n.s desc, n.kv) from (select x.kv, sum(x.sl) s from x where x.kv <> '' group by 1 having sum(x.sl) > 0) n), '[]'),
    'kv_khong', coalesce((select sum(x.sl) from x where x.kv = ''), 0),
    'size', coalesce((select jsonb_agg(jsonb_build_array(n.ma, n.s) order by n.s desc) from (
              select upper(regexp_replace(x.ma, '^NS[0-9]{3}', '', 'i')) ma, sum(x.sl) s from x group by 1 having sum(x.sl) > 0) n), '[]'),
    'gio', coalesce((select jsonb_agg(jsonb_build_array(n.h, n.s) order by n.h) from (
              select extract(hour from x.luc at time zone 'Asia/Ho_Chi_Minh')::int h, sum(x.sl) s from x where x.sl > 0 group by 1) n), '[]'),
    'gan', coalesce((select jsonb_agg(jsonb_build_array(floor(extract(epoch from g.luc) * 1000), g.nhom, g.con, _fn_xb_con_ten(g.nhom, g.con), g.ma, g.sl, g.kv)
              order by g.luc desc, g.id desc) from (select * from x order by x.luc desc, x.id desc limit 40) g), '[]'),
    'spm', _fn_xb_spj(array[p_mm]))
  into v;
  return v;
end $$;

revoke execute on function chiahang._fn_xb_dong(jsonb), chiahang._fn_xb_bo_loc(jsonb, jsonb), chiahang._fn_xb_nap(text, date[]),
  chiahang._fn_xb_ky(text, date, date), chiahang._fn_xb_tinh(text) from public, anon, authenticated;
grant execute on function chiahang.fn_xb_tong(uuid, jsonb), chiahang.fn_xb_nhom(uuid, jsonb, text, int),
  chiahang.fn_xb_ss(uuid, jsonb, text, jsonb, int), chiahang.fn_xb_sp(uuid, jsonb, text) to anon, authenticated;

-- Xoá dấu "đã soát gần đây" của 3 tầng → lần nạp kế tiếp soát lại toàn bộ và điền khu vực cho cả lịch sử.
-- (Không xoá dấu thì ngày cũ phải chờ tới 6 giờ mới được soát lại — đã gặp khi chạy thử.)
delete from chiahang.xb_ky where ngay in (date '2000-01-02', date '2000-01-03', date '2000-01-04');

-- Nạp lại 1 lần (chạy RIÊNG sau khi file này xong, khoảng 1–3 phút):
-- select chiahang._fn_xb_lam(jsonb_build_object('tu', date '2024-10-01', 'den', current_date,
--   'gf', jsonb_build_array('tt:KENH','tt:CH','tt:DOISALE','tt:KOL','tt:KHAC','ds','nh:42','nh:10','nh:41','nh:web'), 'sub', '[]'::jsonb), interval '200 seconds');
