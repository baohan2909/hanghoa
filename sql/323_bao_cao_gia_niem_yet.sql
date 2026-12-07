-- =====================================================================================================
-- 323 — BÁO CÁO HÀNG HÓA: MỨC GIÁ = GIÁ NIÊM YẾT (NEW - 323, app 3.180.1) — chạy sau 322 — ĐÃ CHẠY 07/12/2026 11:2x (đã đổi mức giá dữ liệu cũ; kiểm 06/12: số lượng giữ nguyên, mức giá ra 550k · 650k · 750k · 850k · 950k…)
--   Lý do (anh yêu cầu 07/12/2026): mức giá đang lấy theo GIÁ BÁN THẬT của từng dòng (giá sale đội / giá phiếu cửa hàng / thành tiền đơn online)
--   → 1 mẫu rơi vào nhiều mức lẻ (250k, 340k…). Phải lấy GIÁ NIÊM YẾT trong danh mục (san_pham.gia_niem_yet) mới chuẩn.
--   Sửa: (1) hàm nạp _fn_xb_nap ghi bc_d1.g = giá niêm yết theo mã chi tiết → mã mẹ → (không có trong danh mục) giá bán làm tròn 10.000đ.
--        (2) đổi luôn bc_d1.g của dữ liệu cũ đã nạp (không phải nạp lại) — giữ khóa nạp chung để không đụng lượt làm mới đang chạy.
--   Không đổi số lượng / doanh thu / hàng trả / túi tặng — chỉ đổi cột mức giá.
--   Đối chiếu 60 ngày gần nhất: 99,9% số lượng khớp mã chi tiết; mỗi mã chỉ có 1 giá niêm yết.
-- =====================================================================================================
set search_path = chiahang, public;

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
        greatest(l.so_luong - coalesce(l.sl_tra, 0) - coalesce(l.sl_huy, 0) - coalesce(l.sl_qua, 0), 0) sl, l.ten_sp ten, _fn_xb_tinh(d.tinh) kv,
        -- NEW - 319: doanh thu = (giá niêm yết − shop giảm) × phần hợp lệ (bỏ trả, huỷ) — đúng cách tính của màn TikTok
        round(case when coalesce(l.so_luong, 0) > 0
          then (coalesce(l.tien_truoc_giam, 0) - coalesce(l.giam_shop, 0)) * greatest(l.so_luong - coalesce(l.sl_tra, 0) - coalesce(l.sl_huy, 0), 0) / l.so_luong
          else 0 end) dt, l.ma_don don
      from tt_don d join tt_don_dong l on l.ma_don = d.ma_don left join tt_creator c on c.handle = l.creator
      where d.ngay = any(p_ngay) and d.tao_luc is not null
        and d.tt is distinct from 'huy' and not coalesce(d.la_mau, false) and not coalesce(d.la_doi, false)),
    ins as (
      insert into xb_dong (id, nguon, ngay, luc, nhom, con, ma, mm, ng0, sl, kv, dt, gia, don)
      select r.id, 't', r.ngay, r.luc, r.nhom, r.con, r.ma, r.mm, r.ng0, r.sl, r.kv, r.dt,
             case when r.sl > 0 then round(r.dt / r.sl)::int else 0 end, r.don from r where r.sl > 0
      on conflict (id) do update set nguon = excluded.nguon, ngay = excluded.ngay, luc = excluded.luc, nhom = excluded.nhom, con = excluded.con,
        ma = excluded.ma, mm = excluded.mm, ng0 = excluded.ng0, sl = excluded.sl, kv = excluded.kv,
        dt = excluded.dt, gia = excluded.gia, don = excluded.don returning 1)
    insert into xb_sp (mm, ten, k, km)
    select r.mm, max(r.ten), _fn_tt_kd(r.mm || ' ' || coalesce(max(r.ten), '')), _fn_tt_kd(r.mm) from r where r.sl > 0 group by r.mm
    on conflict (mm) do update set ten = excluded.ten, k = _fn_tt_kd(xb_sp.mm || ' ' || excluded.ten || ' ' || coalesce(xb_sp.n3, ''))
    where xb_sp.ten is null and excluded.ten is not null;
  elsif p_nguon = 'd' then
    with r as (
      select 'd' || b.id id, b.ngay, date_trunc('milliseconds', (b.ngay + coalesce(b.gio, time '12:00')) at time zone 'Asia/Ho_Chi_Minh') luc,
        'ds' nhom, coalesce(b.ma_ch, '') con, coalesce(b.ma_tham_chieu, '') ma,
        coalesce(nullif(_fn_nh_ma_me(b.ma_tham_chieu), ''), nullif(b.ma_tham_chieu, ''), '?') mm,
        case when b.nganh_1 ilike '%bảo hiểm%' then 'BH' when b.nganh_1 ilike 'phụ kiện%' then 'PK' else 'NV' end ng0, b.so_luong sl, ''::text kv,
        coalesce(nullif(b.gia_sale, 0), b.gia_ban, 0)::numeric gia, coalesce(b.so_don, '') don   -- NEW - 319: giá bán thật của đội = giá sale
      from ban_hang_doi_sale b where b.ngay = any(p_ngay) and coalesce(b.so_luong, 0) <> 0),
    ins as (
      insert into xb_dong (id, nguon, ngay, luc, nhom, con, ma, mm, ng0, sl, kv, dt, gia, don)
      select r.id, 'd', r.ngay, r.luc, r.nhom, r.con, r.ma, r.mm, r.ng0, r.sl, r.kv, r.gia * r.sl, round(r.gia)::int, r.don from r
      on conflict (id) do update set nguon = excluded.nguon, ngay = excluded.ngay, luc = excluded.luc, nhom = excluded.nhom, con = excluded.con,
        ma = excluded.ma, mm = excluded.mm, ng0 = excluded.ng0, sl = excluded.sl, kv = excluded.kv,
        dt = excluded.dt, gia = excluded.gia, don = excluded.don returning 1)
    insert into xb_sp (mm, k, km) select distinct r.mm, _fn_tt_kd(r.mm), _fn_tt_kd(r.mm) from r on conflict (mm) do nothing;
  elsif p_nguon = 'n' then
    with r as (
      select 'n' || l.don_id || ':' || l.stt || ':' || t.i id, d.ngay, date_trunc('milliseconds', d.tao_luc) luc,
        _fn_xb_nh_nhom(d.sale_channel) nhom, coalesce(d.sale_channel::text, '') con, coalesce(t.ma2, '') ma,
        coalesce(nullif(_fn_nh_ma_me(t.ma2), ''), nullif(t.ma2, ''), '?') mm,
        case when coalesce(l.ten, '') ilike '%bảo hiểm%' then 'BH' when coalesce(l.ma, '') ilike 'TUI%' or coalesce(l.ten, '') ilike '%túi%' then 'PK' else 'NV' end ng0,
        case when upper(btrim(coalesce(l.ma, ''))) = 'HGG' then 0 else coalesce(l.so_luong, 0) end sl, l.ten, _fn_xb_tinh(d.tinh_ten) kv,
        round(coalesce(l.thanh_tien, 0) * t.phan) dt, d.id::text don   -- NEW - 319: thành tiền dòng, combo 2 nón chia đôi (như SQL 291)
      from nh_don d join nh_don_dong l on l.don_id = d.id
      left join lateral (select regexp_match(upper(btrim(l.ma)), '^([A-Z0-9]+)-([^-]+)-(XS|S|M|L|XL|XXL|2XL)-(XS|S|M|L|XL|XXL|2XL)$') g) z on true
      cross join lateral (
        select 1 i, z.g[1] || '-' || z.g[2] || '-' || z.g[3] ma2, 0.5::numeric phan where z.g is not null
        union all select 2, z.g[1] || '-' || z.g[2] || '-' || z.g[4], 0.5::numeric where z.g is not null
        union all select 0, l.ma, 1::numeric where z.g is null) t
      where d.ngay = any(p_ngay) and d.tao_luc is not null and d.sale_channel is distinct from 48 and _fn_nh_la_ban(d.loai)
        and _fn_nh_tt_nhom(d.trang_thai) not in ('huy', 'hoan', 'tb')),
    ins as (
      insert into xb_dong (id, nguon, ngay, luc, nhom, con, ma, mm, ng0, sl, kv, dt, gia, don)
      select r.id, 'n', r.ngay, r.luc, r.nhom, r.con, r.ma, r.mm, r.ng0, r.sl, r.kv, r.dt,
             case when r.sl > 0 then round(r.dt / r.sl)::int else 0 end, r.don from r where r.sl > 0
      on conflict (id) do update set nguon = excluded.nguon, ngay = excluded.ngay, luc = excluded.luc, nhom = excluded.nhom, con = excluded.con,
        ma = excluded.ma, mm = excluded.mm, ng0 = excluded.ng0, sl = excluded.sl, kv = excluded.kv,
        dt = excluded.dt, gia = excluded.gia, don = excluded.don returning 1)
    insert into xb_sp (mm, ten, k, km)
    select r.mm, max(r.ten), _fn_tt_kd(r.mm || ' ' || coalesce(max(r.ten), '')), _fn_tt_kd(r.mm) from r where r.sl > 0 group by r.mm
    on conflict (mm) do update set ten = excluded.ten, k = _fn_tt_kd(xb_sp.mm || ' ' || excluded.ten || ' ' || coalesce(xb_sp.n3, ''))
    where xb_sp.ten is null and excluded.ten is not null;
  elsif p_nguon = 'c' then
    with r as (
      select 'c' || b.id id, b.ngay, date_trunc('milliseconds', (b.ngay + coalesce(b.gio, time '12:00')) at time zone 'Asia/Ho_Chi_Minh') luc,
        'ch' nhom, coalesce(b.ma_ch, '') con, coalesce(b.ma_tham_chieu, '') ma,
        coalesce(nullif(_fn_nh_ma_me(b.ma_tham_chieu), ''), nullif(b.ma_tham_chieu, ''), '?') mm,
        case when b.nganh_1 ilike '%bảo hiểm%' then 'BH' when b.nganh_1 ilike 'phụ kiện%' then 'PK' else 'NV' end ng0, b.so_luong sl, ''::text kv,
        coalesce(nullif(b.gia_sale, 0), b.gia_ban, 0)::numeric gia, coalesce(b.so_don, '') don   -- NEW - 319: giá trên phiếu cửa hàng
      from ban_hang b where b.ngay = any(p_ngay) and coalesce(b.so_luong, 0) <> 0
        and (coalesce(b.ma_ch, '') like 'CH%' or coalesce(b.ma_ch, '') like 'DB%')),
    ins as (
      insert into xb_dong (id, nguon, ngay, luc, nhom, con, ma, mm, ng0, sl, kv, dt, gia, don)
      select r.id, 'c', r.ngay, r.luc, r.nhom, r.con, r.ma, r.mm, r.ng0, r.sl, r.kv, r.gia * r.sl, round(r.gia)::int, r.don from r
      on conflict (id) do update set nguon = excluded.nguon, ngay = excluded.ngay, luc = excluded.luc, nhom = excluded.nhom, con = excluded.con,
        ma = excluded.ma, mm = excluded.mm, ng0 = excluded.ng0, sl = excluded.sl, kv = excluded.kv,
        dt = excluded.dt, gia = excluded.gia, don = excluded.don returning 1)
    insert into xb_sp (mm, k, km) select distinct r.mm, _fn_tt_kd(r.mm), _fn_tt_kd(r.mm) from r on conflict (mm) do nothing;
  end if;
  -- NEW - 319: tổng hợp ngày cho Báo cáo hàng hóa (đúng các ngày vừa nạp)
  delete from bc_d1 where nguon = p_nguon and ngay = any(p_ngay);
  delete from bc_d0 where nguon = p_nguon and ngay = any(p_ngay);
  -- NEW - 323: MỨC GIÁ = GIÁ NIÊM YẾT trong danh mục (san_pham) theo mã chi tiết → không có thì theo mã mẹ → không có nữa mới dùng giá bán thật (làm tròn 10.000đ)
  with gm as materialized (
    select upper(regexp_replace(p.ma_tham_chieu, '^NS[0-9]{3}', '', 'i')) mact, max(p.gia_niem_yet)::int gny
    from san_pham p where coalesce(p.gia_niem_yet, 0) > 0 and coalesce(btrim(p.ma_tham_chieu), '') <> '' group by 1),
  gmm as materialized (
    select coalesce(nullif(_fn_nh_ma_me(p.ma_tham_chieu), ''), p.ma_tham_chieu) mm, max(p.gia_niem_yet)::int gny
    from san_pham p where coalesce(p.gia_niem_yet, 0) > 0 and coalesce(btrim(p.ma_tham_chieu), '') <> '' group by 1),
  x0 as materialized (
    select x.*, upper(regexp_replace(x.ma, '^NS[0-9]{3}', '', 'i')) mact from xb_dong x where x.nguon = p_nguon and x.ngay = any(p_ngay)),
  x as materialized (
    select x.ngay, x.nhom, x.con, x.mm, x.mact, coalesce(gm.gny, gmm.gny, round(x.gia, -4)::int) g,
      coalesce(s.ng, x.ng0) ng, x.sl, x.dt, x.don, x.kv, x.luc,
      extract(hour from x.luc at time zone 'Asia/Ho_Chi_Minh')::int h, (x.gia = 0 and coalesce(s.ng, x.ng0) = 'PK') tang
    from x0 x left join xb_sp s on s.mm = x.mm left join gm on gm.mact = x.mact left join gmm on gmm.mm = x.mm),
  i1 as (
    insert into bc_d1 (ngay, nguon, nhom, con, mm, mact, g, ng, sl, dt, n, tra, cuoi)
    select x.ngay, p_nguon, x.nhom, x.con, x.mm, x.mact, x.g, x.ng, sum(x.sl), sum(x.dt), count(*) filter (where x.sl > 0),
      coalesce(-sum(x.sl) filter (where x.sl < 0), 0), max(x.luc) filter (where x.sl > 0)
    from x where not x.tang group by x.ngay, x.nhom, x.con, x.mm, x.mact, x.g, x.ng returning 1),
  g as (
    select x.ngay, x.nhom, x.con, case when grouping(x.ng) = 1 then '*' else x.ng end ng,
      coalesce(sum(x.sl) filter (where not x.tang), 0) sl, coalesce(sum(x.dt) filter (where not x.tang), 0) dt,
      count(distinct x.don) filter (where not x.tang and x.sl > 0) don, coalesce(-sum(x.sl) filter (where not x.tang and x.sl < 0), 0) tra,
      coalesce(sum(x.sl) filter (where x.tang), 0) tang
    from x group by grouping sets ((x.ngay, x.nhom, x.con, x.ng), (x.ngay, x.nhom, x.con))),
  hh as (
    select z.ngay, z.nhom, z.con, z.ng, jsonb_object_agg(z.h, z.s) o from (
      select x.ngay, x.nhom, x.con, case when grouping(x.ng) = 1 then '*' else x.ng end ng, x.h, sum(x.sl) s
      from x where not x.tang and x.sl > 0 group by grouping sets ((x.ngay, x.nhom, x.con, x.ng, x.h), (x.ngay, x.nhom, x.con, x.h))) z
    group by 1, 2, 3, 4),
  kk as (
    select z.ngay, z.nhom, z.con, z.ng, jsonb_object_agg(z.kv, z.s) o from (
      select x.ngay, x.nhom, x.con, case when grouping(x.ng) = 1 then '*' else x.ng end ng, x.kv, sum(x.sl) s
      from x where not x.tang and x.sl > 0 and x.kv <> '' group by grouping sets ((x.ngay, x.nhom, x.con, x.ng, x.kv), (x.ngay, x.nhom, x.con, x.kv))) z
    group by 1, 2, 3, 4)
  insert into bc_d0 (ngay, nguon, nhom, con, ng, sl, dt, don, tra, tang, gio, kv)
  select g.ngay, p_nguon, g.nhom, g.con, g.ng, g.sl, g.dt, g.don, g.tra, g.tang, hh.o, kk.o
  from g left join hh on hh.ngay = g.ngay and hh.nhom = g.nhom and hh.con = g.con and hh.ng = g.ng
         left join kk on kk.ngay = g.ngay and kk.nhom = g.nhom and kk.con = g.con and kk.ng = g.ng;
end $$;


-- đổi mức giá dữ liệu cũ (cùng khóa với lượt làm mới → chờ lượt đang chạy xong)
do $do$
begin
  perform pg_advisory_xact_lock(hashtext('chiahang.xb_lam'));
  create temp table _gm on commit drop as
    select upper(regexp_replace(p.ma_tham_chieu, '^NS[0-9]{3}', '', 'i')) mact, max(p.gia_niem_yet)::int gny
    from chiahang.san_pham p where coalesce(p.gia_niem_yet, 0) > 0 and coalesce(btrim(p.ma_tham_chieu), '') <> '' group by 1;
  create temp table _gmm on commit drop as
    select coalesce(nullif(chiahang._fn_nh_ma_me(p.ma_tham_chieu), ''), p.ma_tham_chieu) mm, max(p.gia_niem_yet)::int gny
    from chiahang.san_pham p where coalesce(p.gia_niem_yet, 0) > 0 and coalesce(btrim(p.ma_tham_chieu), '') <> '' group by 1;
  update chiahang.bc_d1 d set g = m.gny from _gm m where m.mact = d.mact and d.g is distinct from m.gny;
  update chiahang.bc_d1 d set g = m.gny from _gmm m
    where m.mm = d.mm and d.g is distinct from m.gny and not exists (select 1 from _gm where _gm.mact = d.mact);
end $do$;
