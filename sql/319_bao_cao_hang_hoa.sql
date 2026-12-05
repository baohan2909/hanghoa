-- =====================================================================================================
-- 319 — PHÂN HỆ BÁO CÁO HÀNG HÓA 360° (NEW - 319, app 3.179.0) — ĐÃ CHẠY 05/12/2026 trên máy chủ thật
--   Nạp bảng đệm xong: cửa hàng 188 ngày (từ 01/06/2026), đội sale 122 ngày, Nhanh 74 ngày, TikTok 147 ngày.
--   Đối chiếu 30 ngày gần nhất với bảng gốc: cửa hàng 47.827 cái / đội sale 103.546 cái — khớp tuyệt đối số lượng và doanh thu.
--   Sau đó chạy tiếp 320 + 321 (tăng tốc) — các hàm fn_bc_* trong file này đã được thay bằng bản trong 320/321.
--   Đã chạy thử 05/12 trên Postgres tại chỗ với dữ liệu giả: tạo hàm, nạp bảng đệm + bảng tổng hợp, gọi đủ 5 hàm, màn hình + PDF + Excel đọc đúng;
--   đối chiếu: Đội 02 30 ngày 564 cái / 211.450.000đ = đúng bảng gốc.
--   Một màn: Phạm vi (Toàn hệ thống › Cửa hàng / Đội sale / Online / Kho tổng › … › từng đơn vị)
--            × Chế độ (Hàng bán · Tồn kho · Bán + Tồn) × Thời gian × Ngành × Cấp sản phẩm (Mẫu / Mẫu + màu / Mã chi tiết).
--   Bán   = bảng đệm xb_dong (đã có từ 315/316) + 3 cột mới: dt (doanh thu dòng), gia (đơn giá thật), don (mã đơn)
--           + 2 bảng tổng hợp ngày bc_d1 / bc_d0 (dựng cùng lúc với bảng đệm) — báo cáo chỉ đọc 2 bảng này.
--           Mã mẫu = phần trước dấu "-" đầu tiên của mẫu+màu (MC037A-XR2 → MC037A); mã chi tiết = mã bỏ tiền tố NSxxx.
--           Doanh thu: cửa hàng / đội sale = giá bán trên phiếu (giá sale nếu có, không thì giá bán) × SL;
--                      TikTok = (giá niêm yết − shop giảm) × phần hợp lệ (như mọi màn TikTok, SQL 283);
--                      Nhanh = thành tiền dòng (combo 2 nón chia đôi, SQL 291).
--           Túi / bao bì tặng kèm (phụ kiện giá 0đ) KHÔNG tính vào bán (báo riêng số lượng).
--   Tồn   = ton_kho (cửa hàng, đội sale, kho tổng) + nh_ton (kho online Nhanh) + đang về (fn_dang_ve);
--           giá trị tồn theo giá niêm yết; bỏ bao bì / hộp (giá niêm yết 0đ, không có trong danh mục).
--           Ảnh chụp tồn mỗi ngày (bc_ton_ngay) lấy ở lần mở báo cáo tồn đầu tiên trong ngày — KHÔNG dùng cron.
--   Quyền: Quản trị + Điều phối xem tất cả; tài khoản cửa hàng chỉ xem cửa hàng mình (máy chủ ép, không so với cửa hàng khác).
--   Chỉ ĐỌC số liệu gốc. Ghi: bảng đệm xb_dong / xb_ky (làm mới theo chữ ký như 315) và bc_ton_ngay.
--   Sau khi chạy: nạp lại bảng đệm 1 lần (câu cuối file, chạy riêng) — có thêm nguồn cửa hàng.
-- =====================================================================================================
set search_path = chiahang, public;

-- 1. Bảng đệm dòng bán: thêm doanh thu, đơn giá, mã đơn + 2 bảng tổng hợp ngày ---------------------------------
alter table chiahang.xb_dong add column if not exists dt numeric not null default 0;
alter table chiahang.xb_dong add column if not exists gia int not null default 0;
alter table chiahang.xb_dong add column if not exists don text not null default '';

-- Tổng hợp theo NGÀY (dựng lại cùng lúc với bảng đệm, trong _fn_xb_nap) — báo cáo đọc bảng này cho nhanh (máy chủ giới hạn 3 giây / lệnh)
--   bc_d1: ngày × nhóm kênh × đơn vị × mã (mẫu+màu, mã chi tiết) × mức giá (làm tròn 10.000đ) × ngành — đã bỏ túi / bao bì tặng
--   bc_d0: ngày × nhóm kênh × đơn vị × ngành ('*' = mọi ngành): SL, doanh thu, số đơn, trả, túi tặng, theo giờ, theo tỉnh
create table if not exists chiahang.bc_d1 (
  ngay date not null, nguon char(1) not null, nhom text not null, con text not null, mm text not null, mact text not null,
  g int not null, ng text not null, sl int not null, dt numeric not null, n int not null, tra int not null, cuoi timestamptz);
create index if not exists idx_bc_d1_ngay on chiahang.bc_d1 (ngay, nhom);
create index if not exists idx_bc_d1_nguon on chiahang.bc_d1 (nguon, ngay);
create table if not exists chiahang.bc_d0 (
  ngay date not null, nguon char(1) not null, nhom text not null, con text not null, ng text not null,
  sl int not null, dt numeric not null, don int not null, tra int not null, tang int not null, gio jsonb, kv jsonb,
  primary key (ngay, nhom, con, ng));
create index if not exists idx_bc_d0_nguon on chiahang.bc_d0 (nguon, ngay);
alter table chiahang.bc_d1 enable row level security;
alter table chiahang.bc_d0 enable row level security;
revoke all on chiahang.bc_d1, chiahang.bc_d0 from anon, authenticated;

-- 2. Nạp dòng bán vào bảng đệm (giữ nguyên cách lọc của 316, thêm dt / gia / don) ---------------------------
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
  with x as materialized (
    select x.ngay, x.nhom, x.con, x.mm, upper(regexp_replace(x.ma, '^NS[0-9]{3}', '', 'i')) mact, round(x.gia, -4)::int g,
      coalesce(s.ng, x.ng0) ng, x.sl, x.dt, x.don, x.kv, x.luc,
      extract(hour from x.luc at time zone 'Asia/Ho_Chi_Minh')::int h, (x.gia = 0 and coalesce(s.ng, x.ng0) = 'PK') tang
    from xb_dong x left join xb_sp s on s.mm = x.mm where x.nguon = p_nguon and x.ngay = any(p_ngay)),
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

-- 3. Ảnh chụp tồn mỗi ngày (theo đơn vị × ngành) — để xem diễn biến tồn -----------------------------------------
create table if not exists chiahang.bc_ton_ngay (
  ngay date not null, dv text not null, ng text not null, sl int not null, gt numeric not null default 0,
  luc timestamptz not null default now(), primary key (ngay, dv, ng));
alter table chiahang.bc_ton_ngay enable row level security;
revoke all on chiahang.bc_ton_ngay from anon, authenticated;

-- 4. Tiện ích -------------------------------------------------------------------------------------------------
create or replace function chiahang._fn_bc_arr(j jsonb)
returns text[] language sql immutable as $$
  select case when jsonb_typeof(j) = 'array' then array(select jsonb_array_elements_text(j)) end
$$;

-- người xem: Quản trị / Điều phối xem tất cả; cửa hàng chỉ cửa hàng mình
create or replace function chiahang._fn_bc_u(p_token uuid)
returns jsonb language plpgsql stable security definer set search_path = chiahang, public as $$
declare u nguoi_dung;
begin
  u := fn_kiem(p_token);
  if u.vai_tro not in ('ADMIN', 'DIEU_PHOI', 'CH') then raise exception 'Tài khoản này không xem được Báo cáo hàng hóa'; end if;
  if u.vai_tro = 'CH' and coalesce(u.ma_ch, '') = '' then raise exception 'Tài khoản cửa hàng chưa gắn mã cửa hàng'; end if;
  return jsonb_build_object('ma', u.ma_dang_nhap, 'vai_tro', u.vai_tro, 'ma_ch', u.ma_ch);
end $$;

-- Khoá phạm vi:  all · ch · ch:kv:<khu vực> · ch:<mã> · ds · ds:<mã> · on · on:tt · on:tt:<nhóm ID> · on:tt:<nhóm ID>:<ID | _>
--               · on:nh:42 (Shopee) · on:nh:10 (Website) · on:nh:41 (Lazada) · on:nh:web · on:nh:web:<kênh> · kho · kho:<mã>
create or replace function chiahang._fn_bc_cha(p_k text)
returns text language sql stable set search_path = chiahang, public as $$
  select case
    when p_k = 'all' then null
    when p_k in ('ch', 'ds', 'on', 'kho') then 'all'
    when p_k like 'ch:kv:%' then 'ch'
    when p_k like 'ch:%' then coalesce((select 'ch:kv:' || h.khu_vuc from cua_hang h where h.ma_ch = substr(p_k, 4) and coalesce(h.khu_vuc, '') <> ''), 'ch')
    when p_k like 'ds:%' then 'ds'
    when p_k like 'kho:%' then 'kho'
    when p_k = 'on:tt' then 'on'
    when p_k like 'on:nh:%' and split_part(p_k, ':', 4) = '' then 'on'
    when p_k like 'on:nh:web:%' then 'on:nh:web'
    when p_k like 'on:tt:%' and split_part(p_k, ':', 4) = '' then 'on:tt'
    when p_k like 'on:tt:%' then 'on:tt:' || split_part(p_k, ':', 3)
    else 'all' end
$$;

create or replace function chiahang._fn_bc_ten(p_k text)
returns text language sql stable set search_path = chiahang, public as $$
  select case
    when p_k = 'all' then 'Toàn hệ thống'
    when p_k = 'ch' then 'Cửa hàng'
    when p_k like 'ch:kv:%' then regexp_replace(substr(p_k, 7), '^Khu vực\s+', '')
    when p_k like 'ch:%' then coalesce((select h.ten from cua_hang h where h.ma_ch = substr(p_k, 4)), substr(p_k, 4))
    when p_k = 'ds' then 'Đội sale'
    when p_k like 'ds:%' then coalesce((select regexp_replace(h.ten, '^Đội SALE\s*', 'Đội ', 'i') from cua_hang h where h.ma_ch = substr(p_k, 4)), substr(p_k, 4))
    when p_k = 'on' then 'Online'
    when p_k = 'on:tt' then 'TikTok Shop'
    when p_k = 'on:tt:KENH' then 'Kênh công ty'
    when p_k = 'on:tt:CH' then 'ID cửa hàng'
    when p_k = 'on:tt:DOISALE' then 'ID đội sale'
    when p_k = 'on:tt:KOL' then 'Nhà sáng tạo ngoài'
    when p_k = 'on:tt:KHAC' then 'ID khác'
    when p_k like 'on:tt:%' then _fn_xb_con_ten('tt:' || split_part(p_k, ':', 3), nullif(split_part(p_k, ':', 4), '_'))
    when p_k = 'on:nh:42' then 'Shopee'
    when p_k = 'on:nh:10' then 'Website'
    when p_k = 'on:nh:41' then 'Lazada'
    when p_k = 'on:nh:web' then 'Fanpage · Zalo · Tổng đài'
    when p_k like 'on:nh:web:%' then _fn_xb_con_ten('nh:web', split_part(p_k, ':', 4))
    when p_k = 'kho' then 'Kho tổng'
    when p_k like 'kho:%' then coalesce((select h.ten from cua_hang h where h.ma_ch = substr(p_k, 5)), substr(p_k, 5))
    else p_k end
$$;

-- Khoá đơn vị con của 1 dòng bán theo cấp đang so sánh
create or replace function chiahang._fn_bc_k(p_cap text, p_nhom text, p_con text, p_kv text)
returns text language sql immutable as $$
  select case p_cap
    when 'g' then case when p_nhom = 'ch' then 'ch' when p_nhom = 'ds' then 'ds' else 'on' end
    when 'kv' then 'ch:kv:' || coalesce(p_kv, '?')
    when 'chd' then 'ch:' || p_con
    when 'dsd' then 'ds:' || p_con
    when 'onb' then case when p_nhom like 'tt:%' then 'on:tt' else 'on:' || p_nhom end
    when 'tts' then 'on:' || p_nhom
    when 'ttc' then 'on:' || p_nhom || ':' || coalesce(nullif(p_con, ''), '_')
    when 'nhc' then 'on:' || p_nhom || ':' || p_con
    else '' end
$$;
-- … và của 1 dòng tồn (đơn vị = mã kho; kho online không tách được theo kênh)
create or replace function chiahang._fn_bc_kt(p_cap text, p_nhom text, p_dv text, p_kv text)
returns text language sql immutable as $$
  select case p_cap
    when 'g' then p_nhom
    when 'kv' then 'ch:kv:' || coalesce(p_kv, '?')
    when 'chd' then 'ch:' || p_dv
    when 'dsd' then 'ds:' || p_dv
    when 'khod' then 'kho:' || p_dv
    else 'on' end
$$;

-- Giải phạm vi → nhóm kênh (gf), đơn vị bán (con), kho tồn (kho), kho online (onl), cấp con (cap), đường dẫn.
-- Phạm vi lá (1 cửa hàng / 1 đội / 1 ID…) → kèm "ss" = phạm vi cha để so với đơn vị cùng cấp (tài khoản cửa hàng: không).
create or replace function chiahang._fn_bc_pv(u jsonb, p_pv text, p_cha boolean default true)
returns jsonb language plpgsql stable security definer set search_path = chiahang, public as $$
declare k text := coalesce(nullif(btrim(p_pv), ''), 'all'); a text; b text; c text; d text;
  v_tt text[] := array['tt:KENH', 'tt:CH', 'tt:DOISALE', 'tt:KOL', 'tt:KHAC']; v_nh text[] := array['nh:42', 'nh:10', 'nh:41', 'nh:web'];
  v_gf text[] := '{}'; v_con text[]; v_kho text[] := '{}'; v_onl boolean := false; v_cap text; r jsonb;
begin
  if u->>'vai_tro' = 'CH' then k := 'ch:' || (u->>'ma_ch'); end if;
  a := split_part(k, ':', 1); b := split_part(k, ':', 2); c := split_part(k, ':', 3); d := split_part(k, ':', 4);
  if a = 'ch' and b = '' then
    v_gf := array['ch']; v_cap := 'kv';
    v_kho := array(select h.ma_ch from cua_hang h where h.ma_ch ~ '^(CH|DB)');
  elsif a = 'ch' and b = 'kv' then
    v_gf := array['ch']; v_cap := 'chd';
    v_con := array(select h.ma_ch from cua_hang h where h.ma_ch ~ '^(CH|DB)' and h.khu_vuc = substr(k, 7));
    v_kho := v_con;
  elsif a = 'ch' then
    v_gf := array['ch']; v_con := array[b]; v_kho := array[b];
  elsif a = 'ds' and b = '' then
    v_gf := array['ds']; v_cap := 'dsd'; v_kho := array(select h.ma_ch from cua_hang h where h.ma_ch like 'DOISALE%');
  elsif a = 'ds' then
    v_gf := array['ds']; v_con := array[b]; v_kho := array[b];
  elsif a = 'on' and b = '' then
    v_gf := v_tt || v_nh; v_cap := 'onb'; v_onl := true;
  elsif a = 'on' and b = 'tt' and c = '' then
    v_gf := v_tt; v_cap := 'tts'; v_onl := true;
  elsif a = 'on' and b = 'tt' and d = '' then
    v_gf := array['tt:' || c]; v_cap := 'ttc'; v_onl := true;
  elsif a = 'on' and b = 'tt' then
    v_gf := array['tt:' || c]; v_con := array[case when d = '_' then '' else substr(k, length('on:tt:' || c || ':') + 1) end]; v_onl := true;
  elsif a = 'on' and b = 'nh' and c = 'web' and d = '' then
    v_gf := array['nh:web']; v_cap := 'nhc'; v_onl := true;
  elsif a = 'on' and b = 'nh' and c = 'web' then
    v_gf := array['nh:web']; v_con := array[d]; v_onl := true;
  elsif a = 'on' and b = 'nh' and c in ('42', '10', '41') then
    v_gf := array['nh:' || c]; v_onl := true;
  elsif a = 'kho' and b = '' then
    v_cap := 'khod'; v_kho := array(select distinct t.ma_ch from ton_kho t where t.ma_ch !~ '^(CH|DB|DOISALE)' order by 1);
  elsif a = 'kho' then
    v_kho := array[b];
  else
    k := 'all'; v_gf := array['ch', 'ds'] || v_tt || v_nh; v_cap := 'g'; v_onl := true;
    v_kho := array(select distinct t.ma_ch from ton_kho t order by 1);
  end if;
  r := jsonb_build_object('k', k, 'ten', _fn_bc_ten(k), 'gf', to_jsonb(v_gf), 'con', to_jsonb(v_con), 'kho', to_jsonb(v_kho), 'onl', v_onl,
         'cap', v_cap, 'la', v_cap is null, 'cha', _fn_bc_cha(k));
  if p_cha then
    r := r || jsonb_build_object('duong', (
      with recursive w(k, i) as (select k, 0 union all select _fn_bc_cha(w.k), w.i + 1 from w where _fn_bc_cha(w.k) is not null and w.i < 6)
      select jsonb_agg(jsonb_build_array(w.k, _fn_bc_ten(w.k)) order by w.i desc) from w
      where u->>'vai_tro' <> 'CH' or w.i = 0));
    if v_cap is null and _fn_bc_cha(k) is not null and u->>'vai_tro' <> 'CH' then
      r := r || jsonb_build_object('ss', _fn_bc_pv(u, _fn_bc_cha(k), false));
    end if;
  end if;
  return r;
end $$;

-- Kỳ xem + kỳ so sánh: truoc (liền trước, cùng độ dài) · tuan (lùi 7 ngày) · thang (lùi 1 tháng) · nam (lùi 1 năm)
create or replace function chiahang._fn_bc_loc(p_loc jsonb)
returns jsonb language plpgsql stable as $$
declare v_hn date := (now() at time zone 'Asia/Ho_Chi_Minh')::date; v_tu date; v_den date; v_n int; v_ss text; v_tu0 date; v_den0 date;
begin
  v_den := least(coalesce(nullif(p_loc->>'den', '')::date, v_hn), v_hn);
  v_tu := coalesce(nullif(p_loc->>'tu', '')::date, v_den);
  if v_tu > v_den then v_tu := v_den; end if;
  if v_den - v_tu > 400 then v_tu := v_den - 400; end if;
  v_n := v_den - v_tu + 1;
  v_ss := coalesce(p_loc->>'ss', 'truoc');
  if v_ss = 'tuan' and v_n <= 7 then v_tu0 := v_tu - 7; v_den0 := v_den - 7;
  elsif v_ss = 'thang' and v_n <= 31 then v_tu0 := (v_tu - interval '1 month')::date; v_den0 := (v_den - interval '1 month')::date;
  elsif v_ss = 'nam' then v_tu0 := (v_tu - interval '1 year')::date; v_den0 := (v_den - interval '1 year')::date;
  else v_ss := 'truoc'; v_tu0 := v_tu - v_n; v_den0 := v_tu - 1; end if;
  return jsonb_build_object('tu', v_tu, 'den', v_den, 'n', v_n, 'hn', v_hn, 'ss', v_ss, 'tu0', v_tu0, 'den0', v_den0,
    'nd', least(v_den, v_hn) - v_tu + 1,
    -- kỳ đang chạy dở (có hôm nay) → kỳ so sánh chỉ tính tới cùng giờ
    'moc', case when v_den >= v_hn then now() - make_interval(days => v_tu - v_tu0) end,
    'ng', case when jsonb_typeof(p_loc->'ng') = 'array' and jsonb_array_length(p_loc->'ng') > 0 then p_loc->'ng' end,
    'cap', case when p_loc->>'cap' in ('mau', 'mm', 'ma') then p_loc->>'cap' else 'mm' end);
end $$;

-- Ngày bắt đầu có số của các nguồn trong nhóm kênh (kỳ so sánh rơi trước ngày này → không so)
create or replace function chiahang._fn_bc_dau(p_gf text[])
returns date language sql stable security definer set search_path = chiahang, public as $$
  select coalesce(max(coalesce((select min(k.ngay) from xb_ky k where k.nguon = s.n and k.ngay > date '2000-01-05'),
                               (now() at time zone 'Asia/Ho_Chi_Minh')::date)), (now() at time zone 'Asia/Ho_Chi_Minh')::date)
  from (select distinct case when g like 'tt:%' then 't' when g = 'ds' then 'd' when g like 'nh:%' then 'n' when g = 'ch' then 'c' end n
        from unnest(p_gf) g) s
  where s.n is not null
$$;

-- Thông tin sản phẩm cho danh sách khoá (khoá = mẫu / mẫu+màu / mã chi tiết, kèm mã mẫu+màu đại diện)
create or replace function chiahang._fn_bc_spm(p jsonb)
returns jsonb language sql stable set search_path = chiahang, public as $$
  select coalesce(jsonb_object_agg(r.k, jsonb_build_array(s.hinh, s.ng, s.n3, s.ten)), '{}')
  from (select distinct on (e->>0) e->>0 k, e->>1 mm from jsonb_array_elements(coalesce(p, '[]')) e) r
  left join xb_sp s on s.mm = r.mm
$$;

-- 5. Dòng tồn: mã kho × mã hàng (tồn + đang về), đã quy về mẫu / mẫu+màu / mã chi tiết ----------------------------
create or replace function chiahang._fn_bc_ton_dong(p_kho text[], p_onl boolean, p_ve boolean)
returns table(dv text, nhom text, kv text, mact text, mm text, mau text, ng text, n3 text, gny numeric, ton int, ve int)
language sql stable security definer set search_path = chiahang, public as $$
  with sp as materialized (
    select s.barcode, upper(regexp_replace(s.ma_tham_chieu, '^NS[0-9]{3}', '', 'i')) mact,
      coalesce(nullif(_fn_nh_ma_me(s.ma_tham_chieu), ''), s.ma_tham_chieu) mm,
      fn_nhom_nganh(s.nganh_1) ng, coalesce(nullif(btrim(s.nganh_3), ''), 'Khác') n3, s.gia_niem_yet::numeric gny
    from san_pham s where coalesce(btrim(s.ma_tham_chieu), '') <> '' and coalesce(s.gia_niem_yet, 0) > 0 and s.barcode is not null),
  t as (
    select v.ma_ch dv, v.barcode, coalesce(v.ton, 0) ton, coalesce(v.ve, 0) ve
    from fn_dang_ve(p_kho) v where p_ve and cardinality(p_kho) > 0
    union all
    select t.ma_ch, t.barcode, greatest(t.ton_hien_tai, 0), 0 from ton_kho t where not p_ve and t.ma_ch = any(p_kho)
    union all
    select 'ONLINE', n.barcode, greatest(coalesce(n.con, 0), 0), 0 from nh_ton n where p_onl and n.barcode is not null)
  select t.dv, case when t.dv = 'ONLINE' then 'on' when t.dv ~ '^(CH|DB)' then 'ch' when t.dv like 'DOISALE%' then 'ds' else 'kho' end,
    h.khu_vuc, sp.mact, sp.mm, split_part(sp.mm, '-', 1), sp.ng, sp.n3, sp.gny, t.ton, t.ve
  from t join sp on sp.barcode = t.barcode left join cua_hang h on h.ma_ch = t.dv
  where t.ton > 0 or t.ve > 0
$$;

-- Ảnh chụp tồn đầu tiên trong ngày (gọi từ báo cáo tồn; mỗi ngày 1 lần, không cron)
create or replace function chiahang._fn_bc_chup()
returns void language plpgsql security definer set search_path = chiahang, public as $$
declare v_hn date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
begin
  if exists (select 1 from bc_ton_ngay where ngay = v_hn limit 1) then return; end if;
  if not pg_try_advisory_xact_lock(hashtext('chiahang.bc_chup')) then return; end if;
  insert into bc_ton_ngay (ngay, dv, ng, sl, gt)
  select v_hn, t.dv, t.ng, sum(t.ton), sum(t.ton * t.gny)
  from _fn_bc_ton_dong(array(select distinct x.ma_ch from ton_kho x), true, false) t group by 2, 3
  on conflict do nothing;
end $$;

-- 6. DANH MỤC PHẠM VI (cây chọn) ---------------------------------------------------------------------------
create or replace function chiahang.fn_bc_cay(p_token uuid)
returns jsonb language plpgsql security definer set search_path = chiahang, public as $$
declare u jsonb; v_hn date := (now() at time zone 'Asia/Ho_Chi_Minh')::date; v_ch boolean;
begin
  u := _fn_bc_u(p_token);
  v_ch := u->>'vai_tro' = 'CH';
  return jsonb_build_object(
    'vai_tro', u->>'vai_tro', 'ma_ch', u->>'ma_ch', 'hn', v_hn,
    'ten_ch', case when v_ch then _fn_bc_ten('ch:' || (u->>'ma_ch')) end,
    'kv', case when not v_ch then (
      select coalesce(jsonb_agg(jsonb_build_array(z.kv, z.ds) order by z.kv), '[]') from (
        select h.khu_vuc kv, jsonb_agg(jsonb_build_array(h.ma_ch, h.ten, coalesce(h.hoat_dong, true)) order by h.ma_ch) ds
        from cua_hang h where h.ma_ch ~ '^(CH|DB)' and coalesce(h.khu_vuc, '') <> '' group by 1) z) end,
    'doi', case when not v_ch then (
      select coalesce(jsonb_agg(jsonb_build_array(h.ma_ch, regexp_replace(h.ten, '^Đội SALE\s*', 'Đội ', 'i'), coalesce(h.hoat_dong, true)) order by h.ma_ch), '[]')
      from cua_hang h where h.ma_ch like 'DOISALE%') end,
    'kho', case when not v_ch then (
      select coalesce(jsonb_agg(jsonb_build_array(z.ma_ch, coalesce(h.ten, z.ma_ch)) order by z.ma_ch), '[]')
      from (select distinct t.ma_ch from ton_kho t where t.ma_ch !~ '^(CH|DB|DOISALE)') z left join cua_hang h on h.ma_ch = z.ma_ch) end,
    'tt', case when not v_ch then (
      select coalesce(jsonb_agg(jsonb_build_array(z.nhom, z.con, _fn_xb_con_ten(z.nhom, z.con), z.sl) order by z.nhom, z.sl desc), '[]')
      from (select d.nhom, d.con, sum(d.sl) sl, row_number() over (partition by d.nhom order by sum(d.sl) desc) r
            from bc_d0 d where d.nguon = 't' and d.ng = '*' and d.ngay > v_hn - 60 group by 1, 2 having sum(d.sl) > 0) z where z.r <= 80) end,
    'nhw', case when not v_ch then (
      select coalesce(jsonb_agg(jsonb_build_array(z.con, _fn_xb_con_ten('nh:web', z.con), z.sl) order by z.sl desc), '[]')
      from (select d.con, sum(d.sl) sl from bc_d0 d where d.nhom = 'nh:web' and d.ng = '*' and d.ngay > v_hn - 60 group by 1 having sum(d.sl) > 0) z) end,
    'dau', (select jsonb_object_agg(k.nguon, k.m) from (select k.nguon, min(k.ngay) m from xb_ky k where k.ngay > date '2000-01-05' and k.nguon in ('t', 'd', 'n', 'c') group by 1) k));
end $$;

-- 7. BÁO CÁO HÀNG BÁN (đọc bảng tổng hợp ngày bc_d0 / bc_d1) -------------------------------------------------
--   p_loc: { pv, tu, den, ss, ng:[BH|NV|PK] (1 ngành), cap: mau|mm|ma }
--   Kỳ đang chạy dở (có hôm nay): ngày tương ứng ở kỳ so sánh chỉ tính tới cùng giờ (theo phân bố giờ bán của từng đơn vị ngày đó).
create or replace function chiahang.fn_bc_ban(p_token uuid, p_loc jsonb)
returns jsonb language plpgsql security definer set search_path = chiahang, public set work_mem = '64MB' as $$
declare u jsonb; L jsonb; P jsonb; S jsonb; v jsonb;
  v_tu date; v_den date; v_tu0 date; v_den0 date; v_n int; v_nb int; v_moc timestamptz; v_mocd date; v_moch int; v_cap text; v_ng text[]; v_ng1 text;
  v_gf text[]; v_con text[]; v_sgf text[]; v_scon text[]; v_scap text; v_co0 boolean; v_cho int; v_dau date;
begin
  u := _fn_bc_u(p_token);
  L := _fn_bc_loc(p_loc);
  P := _fn_bc_pv(u, p_loc->>'pv');
  S := coalesce(P->'ss', P);
  v_tu := (L->>'tu')::date; v_den := (L->>'den')::date; v_tu0 := (L->>'tu0')::date; v_den0 := (L->>'den0')::date;
  v_n := (L->>'n')::int; v_nb := least(v_n, 12); v_moc := (L->>'moc')::timestamptz;
  v_mocd := (v_moc at time zone 'Asia/Ho_Chi_Minh')::date; v_moch := extract(hour from v_moc at time zone 'Asia/Ho_Chi_Minh')::int;
  v_cap := L->>'cap'; v_ng := _fn_bc_arr(L->'ng'); v_ng1 := case when cardinality(v_ng) = 1 then v_ng[1] end;
  v_gf := coalesce(_fn_bc_arr(P->'gf'), '{}'); v_con := _fn_bc_arr(P->'con'); v_sgf := coalesce(_fn_bc_arr(S->'gf'), '{}'); v_scon := _fn_bc_arr(S->'con');
  v_scap := case when P->'ss' is not null or not (P->>'la')::boolean then S->>'cap' end;
  if cardinality(v_gf) = 0 then
    return jsonb_build_object('pv', P - 'ss', 'L', L, 'khong_ban', true);
  end if;
  v_dau := _fn_bc_dau(v_sgf);
  v_co0 := v_tu0 >= v_dau;
  v_cho := _fn_xb_lam(jsonb_build_object('tu', case when v_co0 then least(v_tu0, v_tu) else v_tu end, 'den', v_den,
                                         'gf', to_jsonb(v_sgf), 'sub', '[]'::jsonb));
  with
  hs as materialized (   -- hệ số "tới cùng giờ" của ngày so sánh tương ứng với hôm nay
    select d.nhom, d.con, coalesce((select sum(e.value::numeric) from jsonb_each_text(d.gio) e where e.key::int <= v_moch), 0)
             / nullif((select sum(e.value::numeric) from jsonb_each_text(d.gio) e), 0) f
    from bc_d0 d where v_moc is not null and v_mocd < v_tu and d.ngay = v_mocd and d.ng = '*' and d.nhom = any(v_sgf)),
  d0 as materialized (
    select d.ngay, d.nhom, d.con, d.ng, d.ngay >= v_tu ky, coalesce(hs.f, 1) f, d.sl, d.dt, d.don, d.tra, d.tang, d.gio, d.kv,
      (d.nhom = any(v_gf) and (v_con is null or d.con = any(v_con))) p,
      _fn_bc_k(v_scap, d.nhom, d.con, h.khu_vuc) dv
    from bc_d0 d left join hs on d.ngay = v_mocd and hs.nhom = d.nhom and hs.con = d.con
    left join cua_hang h on v_scap = 'kv' and h.ma_ch = d.con
    where (d.ngay between v_tu and v_den or (v_co0 and d.ngay between v_tu0 and v_den0))
      and d.nhom = any(v_sgf) and (v_scon is null or d.con = any(v_scon))),
  t0 as materialized (select * from d0 where d0.ng = coalesce(v_ng1, '*')),
  x as materialized (
    select d.ngay, d.nhom, d.con, d.mm, case v_cap when 'mau' then split_part(d.mm, '-', 1) when 'ma' then d.mact else d.mm end k,
      d.ng, coalesce(nullif(btrim(s.n3), ''), 'Khác') n3, d.g, substring(d.mact from '-(XS|S|M|L|XL|XXL|2XL|3XL)$') sz,
      d.ngay >= v_tu ky, d.sl * coalesce(hs.f, 1) sl, d.dt * coalesce(hs.f, 1) dt, d.n, d.tra, d.cuoi,
      (d.nhom = any(v_gf) and (v_con is null or d.con = any(v_con))) p,
      _fn_bc_k(v_scap, d.nhom, d.con, h.khu_vuc) dv
    from bc_d1 d left join xb_sp s on s.mm = d.mm
    left join hs on d.ngay = v_mocd and hs.nhom = d.nhom and hs.con = d.con
    left join cua_hang h on v_scap = 'kv' and h.ma_ch = d.con
    where (d.ngay between v_tu and v_den or (v_co0 and d.ngay between v_tu0 and v_den0))
      and d.nhom = any(v_sgf) and (v_scon is null or d.con = any(v_scon))
      and (v_ng is null or d.ng = any(v_ng))),
  a as materialized (select * from x where x.p),
  kp as (select t0.ky, round(sum(t0.sl * t0.f)) sl, round(sum(t0.dt * t0.f)) dt, round(sum(t0.don * t0.f)) don, round(sum(t0.tra * t0.f)) tra,
           count(distinct t0.nhom || '|' || t0.con) filter (where t0.sl > 0) so_dv, count(distinct t0.ngay) filter (where t0.sl > 0) ngay_ban
         from t0 where t0.p group by 1),
  kpn as (select d0.ky, jsonb_object_agg(d0.ng, d0.s) o from (select d0.ky, d0.ng, round(sum(d0.sl * d0.f)) s from d0 where d0.p and d0.ng <> '*' group by 1, 2) d0 group by 1),
  sp as materialized (
    select a.k, round(coalesce(sum(a.sl) filter (where a.ky), 0)) sl, round(coalesce(sum(a.dt) filter (where a.ky), 0)) dt,
      round(coalesce(sum(a.sl) filter (where not a.ky), 0)) sl0, coalesce(sum(a.n) filter (where a.ky), 0) n,
      count(distinct a.nhom || '|' || a.con) filter (where a.ky and a.sl > 0) so_dv, max(a.cuoi) filter (where a.ky) cuoi,
      coalesce(sum(a.tra) filter (where a.ky), 0) tra, max(a.ng) ng, round(coalesce(sum(a.dt) filter (where not a.ky), 0)) dt0
    from a group by 1),
  chon as materialized (
    (select sp.k from sp where sp.sl > 0 order by sp.sl desc, sp.k limit 500)
    union (select sp.k from sp where sp.sl > 0 order by sp.sl, sp.k limit 120)
    union (select sp.k from sp where sp.sl0 > sp.sl order by sp.sl0 - sp.sl desc, sp.k limit 60)),
  ac as materialized (select a.* from a join chon on chon.k = a.k where a.ky),
  spg as (select distinct on (t.k) t.k, t.g from (select ac.k, ac.g, sum(ac.sl) s from ac where ac.sl > 0 group by 1, 2) t order by t.k, t.s desc, t.g),
  spz as (select t.k, jsonb_object_agg(t.sz, t.s) o from (select ac.k, ac.sz, round(sum(ac.sl)) s from ac where ac.sz is not null group by 1, 2 having sum(ac.sl) > 0) t group by 1),
  spc as (select t.k, jsonb_object_agg(t.b, t.s) o from (select ac.k, ((ac.ngay - v_tu) * v_nb / v_n) b, round(sum(ac.sl)) s from ac group by 1, 2 having sum(ac.sl) <> 0) t group by 1),
  -- đơn vị so sánh (con của phạm vi, hoặc anh em cùng cấp khi đang xem 1 đơn vị)
  dv as (select t.dv, round(coalesce(sum(t.sl * t.f) filter (where t.ky), 0)) sl, round(coalesce(sum(t.dt * t.f) filter (where t.ky), 0)) dt,
           round(coalesce(sum(t.don * t.f) filter (where t.ky), 0)) don, round(coalesce(sum(t.sl * t.f) filter (where not t.ky), 0)) sl0,
           round(coalesce(sum(t.dt * t.f) filter (where not t.ky), 0)) dt0, count(distinct t.ngay) filter (where t.ky and t.sl > 0) ngay_ban,
           count(distinct t.con) filter (where t.ky and t.sl > 0) so_con
         from t0 t where v_scap is not null group by 1),
  dvk as materialized (select x.dv, x.k, sum(x.sl) s from x where x.ky and v_scap is not null group by 1, 2),
  dvm as (select dvk.dv, count(*) filter (where dvk.s > 0) so_ma from dvk group by 1),
  dvt as (select distinct on (dvk.dv) dvk.dv, dvk.k, round(dvk.s) s from dvk order by dvk.dv, dvk.s desc, dvk.k),
  dvn as (select t.dv, jsonb_agg(jsonb_build_array(t.ngay, t.s) order by t.ngay) o from (
            select t0.dv, t0.ngay, sum(t0.sl) s from t0 where t0.ky and v_scap is not null
              and t0.dv in (select dv.dv from dv order by dv.sl desc limit 8) group by 1, 2) t group by 1),
  gl as (select a.g, round(coalesce(sum(a.sl) filter (where a.ky), 0)) sl, round(coalesce(sum(a.dt) filter (where a.ky), 0)) dt,
           count(distinct a.k) filter (where a.ky and a.sl > 0) so_ma, round(coalesce(sum(a.sl) filter (where not a.ky), 0)) sl0,
           count(distinct a.nhom || '|' || a.con) filter (where a.ky and a.sl > 0) so_dv
         from a group by 1),
  gtop as (select gl.g from gl order by gl.sl desc limit 8),
  pk as materialized (select x.k, x.mm, coalesce(sum(x.sl) filter (where x.ky and x.p), 0) s, sum(x.sl) s2 from x
                      where x.k in (select chon.k from chon) or x.k in (select dvt.k from dvt) group by 1, 2),
  rep as (select distinct on (pk.k) pk.k, pk.mm from pk order by pk.k, pk.s desc, pk.s2 desc, pk.mm)
  select jsonb_build_object(
    'pv', P - 'ss', 'L', L, 'cho', v_cho, 'co0', v_co0, 'dau', v_dau, 'luc', now(),
    'tang', coalesce((select sum(d0.tang) from d0 where d0.p and d0.ky and d0.ng = '*'), 0),
    'k', coalesce((select to_jsonb(kp) - 'ky' from kp where kp.ky), '{}') || jsonb_build_object('so_ma', (select count(*) from sp where sp.sl > 0),
           'ng', coalesce((select kpn.o from kpn where kpn.ky), '{}')),
    'k0', coalesce((select to_jsonb(kp) - 'ky' from kp where not kp.ky), '{}') || jsonb_build_object('so_ma', (select count(*) from sp where sp.sl0 > 0),
           'ng', coalesce((select kpn.o from kpn where not kpn.ky), '{}')),
    'ngay', coalesce((select jsonb_agg(jsonb_build_array(n.ngay, n.sl, n.dt, n.don) order by n.ngay) from (
              select t0.ngay, sum(t0.sl) sl, sum(t0.dt) dt, sum(t0.don) don from t0 where t0.p and t0.ky group by 1) n), '[]'),
    'ngay0', coalesce((select jsonb_agg(jsonb_build_array(n.ngay, n.sl, n.dt) order by n.ngay) from (
              select t0.ngay, round(sum(t0.sl * t0.f)) sl, round(sum(t0.dt * t0.f)) dt from t0 where t0.p and not t0.ky group by 1) n), '[]'),
    'gio', coalesce((select jsonb_agg(jsonb_build_array(n.h, n.sl) order by n.h) from (
              select e.key::int h, sum(e.value::numeric) sl from t0, jsonb_each_text(t0.gio) e where t0.p and t0.ky group by 1) n), '[]'),
    'thu', coalesce((select jsonb_agg(jsonb_build_array(n.t, n.sl, n.dt) order by n.t) from (
              select extract(isodow from t0.ngay)::int t, sum(t0.sl) sl, sum(t0.dt) dt from t0 where t0.p and t0.ky group by 1) n), '[]'),
    'tinh', coalesce((select jsonb_agg(jsonb_build_array(n.kv, n.sl) order by n.sl desc, n.kv) from (
              select e.key kv, sum(e.value::numeric) sl from t0, jsonb_each_text(t0.kv) e where t0.p and t0.ky and e.key <> 'Khác'
              group by 1 order by 2 desc limit 15) n), '[]'),
    'kenh', coalesce((select jsonb_agg(jsonb_build_array(n.nhom, n.sl, n.dt, n.sl0) order by n.sl desc) from (
              select t0.nhom, coalesce(sum(t0.sl) filter (where t0.ky), 0) sl, coalesce(sum(t0.dt) filter (where t0.ky), 0) dt,
                round(coalesce(sum(t0.sl * t0.f) filter (where not t0.ky), 0)) sl0 from t0 where t0.p group by 1) n), '[]'),
    'gia', coalesce((select jsonb_agg(jsonb_build_array(gl.g, gl.sl, gl.dt, gl.so_ma, gl.sl0, gl.so_dv) order by gl.g) from gl where gl.sl <> 0 or gl.sl0 <> 0), '[]'),
    'ng', coalesce((select jsonb_agg(jsonb_build_array(n.ng, n.sl, n.dt, n.sl0, n.dt0, n.so_ma) order by n.sl desc) from (
              select a.ng, round(coalesce(sum(a.sl) filter (where a.ky), 0)) sl, round(coalesce(sum(a.dt) filter (where a.ky), 0)) dt,
                round(coalesce(sum(a.sl) filter (where not a.ky), 0)) sl0, round(coalesce(sum(a.dt) filter (where not a.ky), 0)) dt0,
                count(distinct a.k) filter (where a.ky and a.sl > 0) so_ma from a group by 1) n), '[]'),
    'n3', coalesce((select jsonb_agg(jsonb_build_array(n.n3, n.ng, n.sl, n.dt, n.sl0, n.so_ma) order by n.sl desc) from (
              select a.n3, max(a.ng) ng, round(coalesce(sum(a.sl) filter (where a.ky), 0)) sl, round(coalesce(sum(a.dt) filter (where a.ky), 0)) dt,
                round(coalesce(sum(a.sl) filter (where not a.ky), 0)) sl0, count(distinct a.k) filter (where a.ky and a.sl > 0) so_ma from a group by 1) n
              where n.sl <> 0 or n.sl0 <> 0), '[]'),
    'size', coalesce((select jsonb_agg(jsonb_build_array(n.sz, n.sl, n.sl0)) from (
              select a.sz, round(coalesce(sum(a.sl) filter (where a.ky), 0)) sl, round(coalesce(sum(a.sl) filter (where not a.ky), 0)) sl0
              from a where a.sz is not null group by 1) n), '[]'),
    'sp_n', (select count(*) from sp where sp.sl > 0),
    'sp', coalesce((select jsonb_agg(jsonb_build_array(sp.k, sp.sl, sp.dt, sp.sl0, sp.n, sp.so_dv, floor(extract(epoch from sp.cuoi) * 1000),
              spg.g, coalesce(spc.o, '{}'), coalesce(spz.o, '{}'), sp.tra, sp.ng, sp.dt0) order by sp.sl desc, sp.k)
            from chon join sp on sp.k = chon.k left join spg on spg.k = sp.k left join spc on spc.k = sp.k left join spz on spz.k = sp.k), '[]'),
    'dv', coalesce((select jsonb_agg(jsonb_build_array(dv.dv, _fn_bc_ten(dv.dv), dv.sl, dv.dt, dv.don, dv.sl0, dv.dt0, coalesce(dvm.so_ma, 0), dv.ngay_ban,
              dvt.k, dvt.s, dv.so_con) order by dv.sl desc, dv.dv)
            from dv left join dvm on dvm.dv = dv.dv left join dvt on dvt.dv = dv.dv), '[]'),
    'dvn', coalesce((select jsonb_object_agg(dvn.dv, dvn.o) from dvn), '{}'),
    'dvg', coalesce((select jsonb_agg(jsonb_build_array(t.dv, t.g, t.s)) from (
              select x.dv, x.g, round(sum(x.sl)) s from x where x.ky and v_scap is not null and x.g in (select gtop.g from gtop) group by 1, 2 having sum(x.sl) <> 0) t), '[]'),
    'dvng', coalesce((select jsonb_agg(jsonb_build_array(t.dv, t.ng, t.s)) from (
              select d0.dv, d0.ng, sum(d0.sl) s from d0 where d0.ky and v_scap is not null and d0.ng <> '*' group by 1, 2 having sum(d0.sl) <> 0) t), '[]'),
    'spm', _fn_bc_spm((select jsonb_agg(jsonb_build_array(rep.k, rep.mm)) from rep))
  ) into v;
  return v;
end $$;

-- 8. BÁO CÁO TỒN KHO ---------------------------------------------------------------------------------------
--   Tồn hiện tại (+ đang về khi xem ≤ 60 kho); giá trị theo giá niêm yết;
--   đội sale xem cơ cấu theo GIÁ BÁN của đội (giá sale bán nhiều nhất 60 ngày của mẫu+màu đó).
create or replace function chiahang.fn_bc_ton(p_token uuid, p_loc jsonb)
returns jsonb language plpgsql security definer set search_path = chiahang, public set work_mem = '64MB' as $$
declare u jsonb; L jsonb; P jsonb; S jsonb; v jsonb; v_hn date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
  v_cap text; v_ng text[]; v_kho text[]; v_onl boolean; v_pkho text[]; v_ponl boolean; v_scap text; v_gds boolean; v_luc timestamptz; v_ve boolean;
begin
  u := _fn_bc_u(p_token);
  L := _fn_bc_loc(p_loc);
  P := _fn_bc_pv(u, p_loc->>'pv');
  S := coalesce(P->'ss', P);
  v_cap := L->>'cap'; v_ng := _fn_bc_arr(L->'ng');
  v_kho := coalesce(_fn_bc_arr(S->'kho'), '{}'); v_onl := coalesce((S->>'onl')::boolean, false);
  v_pkho := coalesce(_fn_bc_arr(P->'kho'), '{}'); v_ponl := coalesce((P->>'onl')::boolean, false);
  v_scap := case when P->'ss' is not null or not (P->>'la')::boolean then S->>'cap' end;
  v_gds := (P->>'k') = 'ds' or (P->>'k') like 'ds:%';
  v_ve := cardinality(v_kho) <= 60;
  perform _fn_bc_chup();
  select max(t.snapshot_at) into v_luc from ton_kho t where t.ma_ch = any(v_kho);
  if v_onl then v_luc := greatest(v_luc, (select max(n.luc) from nh_ton n)); end if;
  with t as materialized (
    select t.dv, t.nhom, t.mm, t.ng, t.n3, t.gny, t.ton, t.ve,
      case v_cap when 'mau' then t.mau when 'ma' then t.mact else t.mm end k,
      substring(t.mact from '-(XS|S|M|L|XL|XXL|2XL|3XL)$') sz,
      (t.dv = any(v_pkho) or (v_ponl and t.dv = 'ONLINE')) p,
      _fn_bc_kt(v_scap, t.nhom, t.dv, t.kv) dvk
    from _fn_bc_ton_dong(v_kho, v_onl, v_ve) t
    where v_ng is null or t.ng = any(v_ng)),
  dg as materialized (
    select d.mm, (array_agg(d.g order by d.s desc, d.g))[1] g from (
      select d.mm, d.g, sum(d.sl) s from bc_d1 d where v_gds and d.nguon = 'd' and d.ngay > v_hn - 60 and d.g > 0 and d.sl > 0 group by 1, 2) d group by 1),
  a as materialized (select t.*, round(case when v_gds then coalesce(dg.g, t.gny) else t.gny end, -4)::int g
                     from t left join dg on dg.mm = t.mm where t.p),
  sp as materialized (
    select a.k, sum(a.ton) ton, sum(a.ve) ve, sum(a.ton * a.gny) gt, count(distinct a.dv) filter (where a.ton > 0) so_dv,
      max(a.ng) ng, max(a.gny) gny, max(a.g) g
    from a group by 1),
  chon as materialized ((select sp.k from sp order by sp.ton desc, sp.k limit 600) union (select sp.k from sp where sp.ve > 0 order by sp.ve desc limit 60)),
  spz as (select z.k, jsonb_object_agg(z.sz, z.s) o from (select a.k, a.sz, sum(a.ton) s from a join chon on chon.k = a.k
            where a.sz is not null group by 1, 2 having sum(a.ton) > 0) z group by 1),
  dv as (select t.dvk, sum(t.ton) ton, sum(t.ve) ve, sum(t.ton * t.gny) gt, count(distinct t.k) filter (where t.ton > 0) so_ma,
           count(distinct t.dv) filter (where t.ton > 0) so_kho
         from t where v_scap is not null group by 1),
  dvt as (select distinct on (z.dvk) z.dvk, z.k, z.s from (select t.dvk, t.k, sum(t.ton) s from t where v_scap is not null group by 1, 2) z
          order by z.dvk, z.s desc, z.k),
  pk as materialized (select t.k, t.mm, sum(t.ton + t.ve) s from t where t.k in (select chon.k from chon) or t.k in (select dvt.k from dvt) group by 1, 2),
  rep as (select distinct on (pk.k) pk.k, pk.mm from pk order by pk.k, pk.s desc, pk.mm)
  select jsonb_build_object(
    'pv', P - 'ss', 'L', L, 'luc', v_luc, 'gds', v_gds, 've_co', v_ve,
    'k', (select jsonb_build_object('ton', coalesce(sum(a.ton), 0), 've', coalesce(sum(a.ve), 0), 'gt', coalesce(sum(a.ton * a.gny), 0),
            'so_ma', count(distinct a.k) filter (where a.ton > 0), 'so_dv', count(distinct a.dv) filter (where a.ton > 0),
            'bh', coalesce(sum(a.ton) filter (where a.ng = 'BH'), 0), 'nv', coalesce(sum(a.ton) filter (where a.ng = 'NV'), 0),
            'pk', coalesce(sum(a.ton) filter (where a.ng = 'PK'), 0)) from a),
    'ng', coalesce((select jsonb_agg(jsonb_build_array(n.ng, n.ton, n.gt, n.so_ma, n.ve) order by n.ton desc) from (
            select a.ng, sum(a.ton) ton, sum(a.ton * a.gny) gt, count(distinct a.k) filter (where a.ton > 0) so_ma, sum(a.ve) ve from a group by 1) n), '[]'),
    'n3', coalesce((select jsonb_agg(jsonb_build_array(n.n3, n.ng, n.ton, n.gt, n.so_ma) order by n.ton desc) from (
            select a.n3, max(a.ng) ng, sum(a.ton) ton, sum(a.ton * a.gny) gt, count(distinct a.k) filter (where a.ton > 0) so_ma from a group by 1 having sum(a.ton) > 0) n), '[]'),
    'gia', coalesce((select jsonb_agg(jsonb_build_array(n.g, n.ton, n.gt, n.so_ma, n.ve) order by n.g) from (
            select a.g, sum(a.ton) ton, sum(a.ton * a.gny) gt, count(distinct a.k) filter (where a.ton > 0) so_ma, sum(a.ve) ve from a group by 1) n), '[]'),
    'size', coalesce((select jsonb_agg(jsonb_build_array(n.sz, n.ton)) from (select a.sz, sum(a.ton) ton from a where a.sz is not null group by 1) n), '[]'),
    'nhom', coalesce((select jsonb_agg(jsonb_build_array(n.nhom, n.ton, n.gt, n.ve)) from (
            select a.nhom, sum(a.ton) ton, sum(a.ton * a.gny) gt, sum(a.ve) ve from a group by 1) n), '[]'),
    'sp_n', (select count(*) from sp where sp.ton > 0),
    'sp', coalesce((select jsonb_agg(jsonb_build_array(sp.k, sp.ton, sp.ve, sp.gt, sp.so_dv, sp.gny, sp.g, coalesce(spz.o, '{}'), sp.ng) order by sp.ton desc, sp.k)
            from chon join sp on sp.k = chon.k left join spz on spz.k = sp.k), '[]'),
    'dv', coalesce((select jsonb_agg(jsonb_build_array(dv.dvk, case when dv.dvk = 'on' then 'Kho online' else _fn_bc_ten(dv.dvk) end,
              dv.ton, dv.ve, dv.gt, dv.so_ma, dvt.k, dvt.s, dv.so_kho) order by dv.ton desc, dv.dvk)
            from dv left join dvt on dvt.dvk = dv.dvk), '[]'),
    'dvng', coalesce((select jsonb_agg(jsonb_build_array(z.dvk, z.ng, z.s)) from (
            select t.dvk, t.ng, sum(t.ton) s from t where v_scap is not null group by 1, 2 having sum(t.ton) > 0) z), '[]'),
    'ls', coalesce((select jsonb_agg(jsonb_build_array(z.ngay, z.sl, z.gt) order by z.ngay) from (
            select b.ngay, sum(b.sl) sl, sum(b.gt) gt from bc_ton_ngay b
            where b.ngay > v_hn - 120 and (b.dv = any(v_pkho) or (v_ponl and b.dv = 'ONLINE')) and (v_ng is null or b.ng = any(v_ng))
            group by 1) z), '[]'),
    'spm', _fn_bc_spm((select jsonb_agg(jsonb_build_array(rep.k, rep.mm)) from rep))
  ) into v;
  return v;
end $$;

-- 9. BÁN + TỒN: sức bán trong kỳ so với hàng đang có (đủ bán bao nhiêu ngày) ------------------------------------
create or replace function chiahang.fn_bc_kh(p_token uuid, p_loc jsonb)
returns jsonb language plpgsql security definer set search_path = chiahang, public set work_mem = '64MB' as $$
declare u jsonb; L jsonb; P jsonb; S jsonb; v jsonb; v_hn date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
  v_tu date; v_den date; v_cap text; v_ng text[]; v_gf text[]; v_con text[]; v_sgf text[]; v_scon text[]; v_scap text;
  v_kho text[]; v_onl boolean; v_pkho text[]; v_ponl boolean; v_gds boolean; v_cho int := 0; v_ve boolean;
begin
  u := _fn_bc_u(p_token);
  L := _fn_bc_loc(p_loc);
  P := _fn_bc_pv(u, p_loc->>'pv');
  S := coalesce(P->'ss', P);
  v_tu := (L->>'tu')::date; v_den := (L->>'den')::date; v_cap := L->>'cap'; v_ng := _fn_bc_arr(L->'ng');
  v_gf := coalesce(_fn_bc_arr(P->'gf'), '{}'); v_con := _fn_bc_arr(P->'con'); v_sgf := coalesce(_fn_bc_arr(S->'gf'), '{}'); v_scon := _fn_bc_arr(S->'con');
  v_kho := coalesce(_fn_bc_arr(S->'kho'), '{}'); v_onl := coalesce((S->>'onl')::boolean, false);
  v_pkho := coalesce(_fn_bc_arr(P->'kho'), '{}'); v_ponl := coalesce((P->>'onl')::boolean, false);
  v_scap := case when P->'ss' is not null or not (P->>'la')::boolean then S->>'cap' end;
  v_gds := (P->>'k') = 'ds' or (P->>'k') like 'ds:%';
  v_ve := cardinality(v_kho) <= 60;
  if cardinality(v_sgf) > 0 then
    v_cho := _fn_xb_lam(jsonb_build_object('tu', v_tu, 'den', v_den, 'gf', to_jsonb(v_sgf), 'sub', '[]'::jsonb));
  end if;
  with b as materialized (
    select case v_cap when 'mau' then split_part(d.mm, '-', 1) when 'ma' then d.mact else d.mm end k, d.mm, d.ng,
      coalesce(nullif(btrim(s.n3), ''), 'Khác') n3, d.sl, d.dt, d.g, substring(d.mact from '-(XS|S|M|L|XL|XXL|2XL|3XL)$') sz,
      (d.nhom = any(v_gf) and (v_con is null or d.con = any(v_con))) p,
      _fn_bc_k(v_scap, d.nhom, d.con, h.khu_vuc) dv, d.nhom || '|' || d.con dvb
    from bc_d1 d left join xb_sp s on s.mm = d.mm left join cua_hang h on v_scap = 'kv' and h.ma_ch = d.con
    where d.ngay between v_tu and v_den and d.nhom = any(v_sgf) and (v_scon is null or d.con = any(v_scon))
      and (v_ng is null or d.ng = any(v_ng))),
  t as materialized (
    select case v_cap when 'mau' then t.mau when 'ma' then t.mact else t.mm end k, t.mm, t.ng, t.n3, t.gny, t.ton, t.ve, t.dv,
      substring(t.mact from '-(XS|S|M|L|XL|XXL|2XL|3XL)$') sz,
      (t.dv = any(v_pkho) or (v_ponl and t.dv = 'ONLINE')) p, _fn_bc_kt(v_scap, t.nhom, t.dv, t.kv) dvk
    from _fn_bc_ton_dong(v_kho, v_onl, v_ve) t where v_ng is null or t.ng = any(v_ng)),
  dg as materialized (
    select d.mm, (array_agg(d.g order by d.s desc, d.g))[1] g from (
      select d.mm, d.g, sum(d.sl) s from bc_d1 d where v_gds and d.nguon = 'd' and d.ngay > v_hn - 60 and d.g > 0 and d.sl > 0 group by 1, 2) d group by 1),
  bp as materialized (select b.k, b.mm, b.ng, b.n3, b.g, b.sz, b.sl, b.dt, b.dvb from b where b.p),
  tp as materialized (select t.k, t.mm, t.ng, t.n3, t.ton, t.ve, t.dv, t.sz, round(case when v_gds then coalesce(dg.g, t.gny) else t.gny end, -4)::int g
                      from t left join dg on dg.mm = t.mm where t.p),
  sb as (select bp.k, sum(bp.sl) sl, sum(bp.dt) dt, count(distinct bp.dvb) filter (where bp.sl > 0) dv_ban, max(bp.ng) ng from bp group by 1),
  st as (select tp.k, sum(tp.ton) ton, sum(tp.ve) ve, count(distinct tp.dv) filter (where tp.ton > 0) dv_ton, max(tp.ng) ng from tp group by 1),
  j as materialized (select coalesce(sb.k, st.k) k, coalesce(sb.sl, 0) sl, coalesce(sb.dt, 0) dt, coalesce(st.ton, 0) ton, coalesce(st.ve, 0) ve,
                       coalesce(sb.dv_ban, 0) dv_ban, coalesce(st.dv_ton, 0) dv_ton, coalesce(sb.ng, st.ng) ng
                     from sb full join st on st.k = sb.k
                     where coalesce(sb.sl, 0) <> 0 or coalesce(st.ton, 0) > 0 or coalesce(st.ve, 0) > 0),
  chon as materialized (select j.k from j order by greatest(j.sl, 0) + j.ton desc, j.k limit 4000),
  rp as (select distinct on (z.k) z.k, z.mm from (
           select bp.k, bp.mm, sum(bp.sl) s from bp group by 1, 2 union all select tp.k, tp.mm, sum(tp.ton) from tp group by 1, 2) z
         where z.k in (select chon.k from chon) order by z.k, z.s desc, z.mm)
  select jsonb_build_object(
    'pv', P - 'ss', 'L', L, 'cho', v_cho, 'gds', v_gds, 've_co', v_ve, 'luc', (select max(x.snapshot_at) from ton_kho x where x.ma_ch = any(v_kho)),
    'k', (select jsonb_build_object('sl', coalesce(sum(j.sl), 0), 'dt', coalesce(sum(j.dt), 0), 'ton', coalesce(sum(j.ton), 0), 've', coalesce(sum(j.ve), 0),
            'so_ma_ban', count(*) filter (where j.sl > 0), 'so_ma_ton', count(*) filter (where j.ton > 0)) from j),
    'sp_n', (select count(*) from j),
    'sp', coalesce((select jsonb_agg(jsonb_build_array(j.k, j.sl, j.dt, j.ton, j.ve, j.dv_ban, j.dv_ton, j.ng) order by greatest(j.sl, 0) + j.ton desc, j.k)
            from chon join j on j.k = chon.k), '[]'),
    'dv', coalesce((select jsonb_agg(jsonb_build_array(z.dv, case when z.dv = 'on' then 'Online' else _fn_bc_ten(z.dv) end, z.sl, z.dt, z.ton, z.ve) order by z.sl desc, z.dv) from (
            select coalesce(m.dv, n.dvk) dv, coalesce(m.sl, 0) sl, coalesce(m.dt, 0) dt, coalesce(n.ton, 0) ton, coalesce(n.ve, 0) ve
            from (select b.dv, sum(b.sl) sl, sum(b.dt) dt from b where v_scap is not null group by 1) m
            full join (select t.dvk, sum(t.ton) ton, sum(t.ve) ve from t where v_scap is not null group by 1) n on n.dvk = m.dv) z), '[]'),
    'gia', coalesce((select jsonb_agg(jsonb_build_array(z.g, z.sl, z.ton, z.ve) order by z.g) from (
            select coalesce(m.g, n.g) g, coalesce(m.sl, 0) sl, coalesce(n.ton, 0) ton, coalesce(n.ve, 0) ve
            from (select bp.g, sum(bp.sl) sl from bp group by 1) m full join (select tp.g, sum(tp.ton) ton, sum(tp.ve) ve from tp group by 1) n on n.g = m.g) z), '[]'),
    'ng', coalesce((select jsonb_agg(jsonb_build_array(z.ng, z.sl, z.ton, z.ve)) from (
            select coalesce(m.ng, n.ng) ng, coalesce(m.sl, 0) sl, coalesce(n.ton, 0) ton, coalesce(n.ve, 0) ve
            from (select bp.ng, sum(bp.sl) sl from bp group by 1) m full join (select tp.ng, sum(tp.ton) ton, sum(tp.ve) ve from tp group by 1) n on n.ng = m.ng) z), '[]'),
    'n3', coalesce((select jsonb_agg(jsonb_build_array(z.n3, z.ng, z.sl, z.ton, z.ve) order by z.sl desc) from (
            select coalesce(m.n3, n.n3) n3, coalesce(m.ng, n.ng) ng, coalesce(m.sl, 0) sl, coalesce(n.ton, 0) ton, coalesce(n.ve, 0) ve
            from (select bp.n3, max(bp.ng) ng, sum(bp.sl) sl from bp group by 1) m
            full join (select tp.n3, max(tp.ng) ng, sum(tp.ton) ton, sum(tp.ve) ve from tp group by 1) n on n.n3 = m.n3) z), '[]'),
    'size', coalesce((select jsonb_agg(jsonb_build_array(z.sz, z.sl, z.ton)) from (
            select coalesce(m.sz, n.sz) sz, coalesce(m.sl, 0) sl, coalesce(n.ton, 0) ton
            from (select bp.sz, sum(bp.sl) sl from bp where bp.sz is not null group by 1) m
            full join (select tp.sz, sum(tp.ton) ton from tp where tp.sz is not null group by 1) n on n.sz = m.sz) z), '[]'),
    'spm', _fn_bc_spm((select jsonb_agg(jsonb_build_array(rp.k, rp.mm)) from rp))
  ) into v;
  return v;
end $$;

-- 10. CHI TIẾT 1 SẢN PHẨM trong phạm vi: theo ngày, theo đơn vị (bán + tồn), theo biến thể (màu / size), mức giá, giờ ------
create or replace function chiahang.fn_bc_sp(p_token uuid, p_loc jsonb, p_k text)
returns jsonb language plpgsql security definer set search_path = chiahang, public as $$
declare u jsonb; L jsonb; P jsonb; S jsonb; v jsonb;
  v_tu date; v_den date; v_tu0 date; v_den0 date; v_cap text; v_gf text[]; v_con text[]; v_sgf text[]; v_scon text[]; v_scap text;
  v_kho text[]; v_onl boolean; v_pkho text[]; v_ponl boolean; v_co0 boolean; v_mms text[];
begin
  u := _fn_bc_u(p_token);
  L := _fn_bc_loc(p_loc);
  P := _fn_bc_pv(u, p_loc->>'pv');
  S := coalesce(P->'ss', P);
  v_tu := (L->>'tu')::date; v_den := (L->>'den')::date; v_tu0 := (L->>'tu0')::date; v_den0 := (L->>'den0')::date; v_cap := L->>'cap';
  v_gf := coalesce(_fn_bc_arr(P->'gf'), '{}'); v_con := _fn_bc_arr(P->'con'); v_sgf := coalesce(_fn_bc_arr(S->'gf'), '{}'); v_scon := _fn_bc_arr(S->'con');
  v_kho := coalesce(_fn_bc_arr(S->'kho'), '{}'); v_onl := coalesce((S->>'onl')::boolean, false);
  v_pkho := coalesce(_fn_bc_arr(P->'kho'), '{}'); v_ponl := coalesce((P->>'onl')::boolean, false);
  v_scap := case when P->'ss' is not null or not (P->>'la')::boolean then S->>'cap' end;
  v_co0 := cardinality(v_sgf) > 0 and v_tu0 >= _fn_bc_dau(v_sgf);
  v_mms := array(select distinct d.mm from bc_d1 d where d.ngay between v_tu and v_den and d.nhom = any(v_gf) and (v_con is null or d.con = any(v_con))
                   and case v_cap when 'mau' then split_part(d.mm, '-', 1) when 'ma' then d.mact else d.mm end = p_k);
  with _bc_x as materialized (
    select d.ngay, d.nhom, d.con, d.mm, d.mact, d.g, d.sl, d.dt, d.ngay >= v_tu ky,
      (d.nhom = any(v_gf) and (v_con is null or d.con = any(v_con))) p, _fn_bc_k(v_scap, d.nhom, d.con, h.khu_vuc) dv,
      case v_cap when 'mau' then d.mm when 'mm' then d.mact else coalesce(substring(d.mact from '-(XS|S|M|L|XL|XXL|2XL|3XL)$'), d.mact) end bt
    from bc_d1 d left join cua_hang h on v_scap = 'kv' and h.ma_ch = d.con
    where (d.ngay between v_tu and v_den or (v_co0 and d.ngay between v_tu0 and v_den0))
      and d.nhom = any(v_sgf) and (v_scon is null or d.con = any(v_scon))
      and case v_cap when 'mau' then split_part(d.mm, '-', 1) when 'ma' then d.mact else d.mm end = p_k),
  t as materialized (
    select t.*, (t.dv = any(v_pkho) or (v_ponl and t.dv = 'ONLINE')) p, _fn_bc_kt(v_scap, t.nhom, t.dv, t.kv) dvk,
      case v_cap when 'mau' then t.mm when 'mm' then t.mact else coalesce(substring(t.mact from '-(XS|S|M|L|XL|XXL|2XL|3XL)$'), t.mact) end bt
    from _fn_bc_ton_dong(v_kho, v_onl, cardinality(v_kho) <= 60) t
    where case v_cap when 'mau' then t.mau when 'ma' then t.mact else t.mm end = p_k)
  select jsonb_build_object(
    'k', p_k, 'cap', v_cap, 'pv', P - 'ss', 'L', L, 'co0', v_co0,
    'tong', (select jsonb_build_object('sl', coalesce(sum(x.sl) filter (where x.ky), 0), 'dt', coalesce(sum(x.dt) filter (where x.ky), 0),
              'sl0', coalesce(sum(x.sl) filter (where not x.ky), 0), 'ngay_ban', count(distinct x.ngay) filter (where x.ky and x.sl > 0)) from _bc_x x where x.p),
    'ton', (select jsonb_build_object('ton', coalesce(sum(t.ton), 0), 've', coalesce(sum(t.ve), 0), 'gny', max(t.gny), 'so_dv', count(distinct t.dv) filter (where t.ton > 0)) from t where t.p),
    'ngay', coalesce((select jsonb_agg(jsonb_build_array(n.ngay, n.sl, n.dt) order by n.ngay) from (
              select x.ngay, sum(x.sl) sl, sum(x.dt) dt from _bc_x x where x.p and x.ky group by 1) n), '[]'),
    'dv', coalesce((select jsonb_agg(jsonb_build_array(z.dv, case when z.dv = 'on' then 'Online' else _fn_bc_ten(z.dv) end, z.sl, z.dt, z.ton, z.ve, z.sl0) order by z.sl desc, z.ton desc) from (
              select coalesce(m.dv, n.dvk) dv, coalesce(m.sl, 0) sl, coalesce(m.dt, 0) dt, coalesce(m.sl0, 0) sl0, coalesce(n.ton, 0) ton, coalesce(n.ve, 0) ve
              from (select x.dv, coalesce(sum(x.sl) filter (where x.ky), 0) sl, coalesce(sum(x.dt) filter (where x.ky), 0) dt, coalesce(sum(x.sl) filter (where not x.ky), 0) sl0
                    from _bc_x x where v_scap is not null group by 1) m
              full join (select t.dvk, sum(t.ton) ton, sum(t.ve) ve from t where v_scap is not null group by 1) n on n.dvk = m.dv) z), '[]'),
    'bt', coalesce((select jsonb_agg(jsonb_build_array(z.bt, z.sl, z.ton, z.ve) order by z.sl desc, z.ton desc) from (
              select coalesce(m.bt, n.bt) bt, coalesce(m.sl, 0) sl, coalesce(n.ton, 0) ton, coalesce(n.ve, 0) ve
              from (select x.bt, sum(x.sl) sl from _bc_x x where x.p and x.ky group by 1) m
              full join (select t.bt, sum(t.ton) ton, sum(t.ve) ve from t where t.p group by 1) n on n.bt = m.bt) z), '[]'),
    'gia', coalesce((select jsonb_agg(jsonb_build_array(n.g, n.sl, n.dt) order by n.g) from (
              select x.g, sum(x.sl) sl, sum(x.dt) dt from _bc_x x where x.p and x.ky group by 1 having sum(x.sl) <> 0) n), '[]'),
    'kenh', coalesce((select jsonb_agg(jsonb_build_array(n.nhom, n.sl) order by n.sl desc) from (
              select x.nhom, sum(x.sl) sl from _bc_x x where x.p and x.ky group by 1 having sum(x.sl) <> 0) n), '[]'),
    'gio', coalesce((select jsonb_agg(jsonb_build_array(n.h, n.sl) order by n.h) from (
              select extract(hour from y.luc at time zone 'Asia/Ho_Chi_Minh')::int h, sum(y.sl) sl from xb_dong y
              where y.mm = any(v_mms) and y.ngay between v_tu and v_den and y.sl > 0 and y.nhom = any(v_gf) and (v_con is null or y.con = any(v_con))
                and case v_cap when 'ma' then upper(regexp_replace(y.ma, '^NS[0-9]{3}', '', 'i')) = p_k else true end
              group by 1) n), '[]'),
    'spm', _fn_bc_spm((select jsonb_agg(jsonb_build_array(p_k, z.mm)) from (
              select x.mm from _bc_x x where x.p group by 1 order by sum(x.sl) desc limit 1) z)),
    'btm', _fn_bc_spm(case when v_cap = 'mau' then (select jsonb_agg(jsonb_build_array(z.mm, z.mm)) from (select distinct x.mm from _bc_x x union select t.mm from t) z) end)
  ) into v;
  return v;
end $$;

revoke execute on function chiahang._fn_bc_u(uuid), chiahang._fn_bc_pv(jsonb, text, boolean), chiahang._fn_bc_loc(jsonb), chiahang._fn_bc_dau(text[]),
  chiahang._fn_bc_ton_dong(text[], boolean, boolean), chiahang._fn_bc_chup(), chiahang._fn_bc_spm(jsonb), chiahang._fn_bc_cha(text),
  chiahang._fn_bc_ten(text), chiahang._fn_bc_k(text, text, text, text), chiahang._fn_bc_kt(text, text, text, text), chiahang._fn_bc_arr(jsonb),
  chiahang._fn_xb_nap(text, date[]) from public, anon, authenticated;
grant execute on function chiahang.fn_bc_cay(uuid), chiahang.fn_bc_ban(uuid, jsonb), chiahang.fn_bc_ton(uuid, jsonb),
  chiahang.fn_bc_kh(uuid, jsonb), chiahang.fn_bc_sp(uuid, jsonb, text) to anon, authenticated;

-- 11. Nạp lại bảng đệm để điền doanh thu / đơn giá / mã đơn cho toàn bộ lịch sử và thêm nguồn cửa hàng:
--     xoá chữ ký ngày + dấu soát 3 tầng (dòng cũ vẫn giữ tới khi được nạp lại → màn Theo dõi hàng bán không bị trống).
delete from chiahang.xb_ky where nguon in ('t', 'd', 'n', 'c');

-- Nạp lại (chạy RIÊNG sau khi file này xong, lặp tới khi trả về 0):
-- select chiahang._fn_xb_lam(jsonb_build_object('tu', date '2024-10-01', 'den', current_date,
--   'gf', jsonb_build_array('tt:KENH','tt:CH','tt:DOISALE','tt:KOL','tt:KHAC','ds','nh:42','nh:10','nh:41','nh:web','ch'), 'sub', '[]'::jsonb), interval '150 seconds');
