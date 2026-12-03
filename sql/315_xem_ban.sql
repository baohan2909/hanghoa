-- =====================================================================================================
-- 315 — PHÂN HỆ THEO DÕI HÀNG BÁN · GIAO DIỆN QUẢN TRỊ ĐẶC BIỆT (tài khoản XEM_BAN — Trần Anh Sơn)
--   NEW - 315: vai trò XEM_BAN chỉ xem; phiên đăng nhập KHÔNG BAO GIỜ hết hạn; không bị khoá bảo trì;
--              máy chủ chặn XEM_BAN khỏi mọi phân hệ khác (fn_kiem); chỉ thấy các nhóm kênh được cấp (xb_quyen).
--   Nguồn số liệu (đọc, không ghi):
--     TikTok  tt_don + tt_don_dong  — bỏ đơn huỷ, đơn mẫu, đơn đổi; SL = mua − trả − huỷ − quà
--     Đội sale ban_hang_doi_sale     — dòng âm = khách trả (tổng tính ròng; chuỗi bán chỉ hiện dòng bán)
--     Nhanh   nh_don + nh_don_dong   — chỉ đơn bán; bỏ huỷ / hoàn / thất bại; bỏ kênh 48 (trùng TikTok); tách combo 2 nón; HGG = 0
--     Cửa hàng ban_hang (CH*, DB*)   — chỉ khi được cấp quyền
--   Khoá sản phẩm chung mọi nguồn = mã mẹ _fn_nh_ma_me (bỏ NSxxx đầu, bỏ size cuối).
-- =====================================================================================================
set search_path = chiahang, public;

-- 1. Vai trò mới -------------------------------------------------------------------------------------
alter table chiahang.nguoi_dung drop constraint if exists nguoi_dung_vai_tro_check;
alter table chiahang.nguoi_dung add constraint nguoi_dung_vai_tro_check
  check (vai_tro = any (array['CH', 'DIEU_PHOI', 'ADMIN', 'KHO', 'XEM_BAN']));

-- 2. Quyền nhóm kênh cho từng tài khoản XEM_BAN -----------------------------------------------------------
create table if not exists chiahang.xb_quyen (
  ma_dang_nhap text primary key references chiahang.nguoi_dung(ma_dang_nhap) on delete cascade on update cascade,
  nhom text[] not null default '{}',
  cap_nhat timestamptz not null default now(),
  nguoi text);
alter table chiahang.xb_quyen enable row level security;
revoke all on chiahang.xb_quyen from anon, authenticated;

-- 3. Danh mục nhóm kênh (thứ tự hiển thị) ---------------------------------------------------------------
create or replace function chiahang._fn_xb_nhom_ds()
returns table(k text, ten text, stt int) language sql immutable as $$
  values ('tt:KENH', 'TikTok · Kênh công ty', 1), ('tt:CH', 'TikTok · Cửa hàng', 2), ('tt:DOISALE', 'TikTok · Đội sale', 3),
         ('tt:KOL', 'TikTok · Nhà sáng tạo ngoài', 4), ('tt:KHAC', 'TikTok · ID khác', 5),
         ('ds', 'Đội sale · bán trực tiếp', 6),
         ('nh:42', 'Shopee', 7), ('nh:10', 'Website', 8), ('nh:41', 'Lazada', 9), ('nh:web', 'Fanpage · Zalo · Tổng đài', 10),
         ('ch', 'Cửa hàng · bán tại quầy', 11)
$$;

create or replace function chiahang._fn_xb_tt_nhom(p_nb text, p_loai text, p_ma_ch text)
returns text language sql immutable as $$
  select 'tt:' || case when coalesce(p_nb, '') = '' then 'KENH'
                       when p_loai in ('CH', 'DOISALE', 'KENH', 'KOL', 'KHAC') then p_loai
                       when coalesce(p_ma_ch, '') like 'DOISALE%' then 'DOISALE'
                       when coalesce(p_ma_ch, '') <> '' then 'CH' else 'KHAC' end
$$;

create or replace function chiahang._fn_xb_nh_nhom(p_kenh int)
returns text language sql immutable as $$
  select case when p_kenh in (42, 10, 41) then 'nh:' || p_kenh else 'nh:web' end
$$;

create or replace function chiahang._fn_xb_con_ten(p_nhom text, p_con text)
returns text language sql stable set search_path = chiahang, public as $$
  select case
    when p_nhom like 'tt:%' then case when coalesce(p_con, '') = '' then 'Mua thẳng trên shop'
         else coalesce((select nullif(btrim(c.ten), '') from tt_creator c where c.handle = p_con), '@' || p_con) end
    when p_nhom in ('ds', 'ch') then coalesce((select h.ten from cua_hang h where h.ma_ch = p_con), p_con)
    when p_nhom like 'nh:%' then case p_con when '1' then 'Đơn nhập tay · tổng đài' when '10' then 'Website' when '20' then 'Facebook'
         when '41' then 'Lazada' when '42' then 'Shopee' when '49' then 'Zalo OA' when '60' then 'TikTok chat' else 'Kênh ' || p_con end
    else p_con end
$$;

-- 4. Tài khoản Trần Anh Sơn — mật khẩu ngẫu nhiên, Quản trị đặt mật khẩu thật ở Tham số (lưu băm bcrypt) --------
insert into chiahang.nguoi_dung (ma_dang_nhap, ten, vai_tro, ma_ch, mat_khau, hoat_dong)
values ('trần anh sơn', 'Trần Anh Sơn', 'XEM_BAN', null, extensions.crypt(gen_random_uuid()::text, extensions.gen_salt('bf')), true)
on conflict (ma_dang_nhap) do nothing;
insert into chiahang.xb_quyen (ma_dang_nhap, nhom, nguoi)
values ('trần anh sơn', array['tt:KENH', 'tt:CH', 'tt:DOISALE', 'tt:KOL', 'tt:KHAC', 'ds', 'nh:42', 'nh:10', 'nh:41', 'nh:web'], 'he_thong')
on conflict (ma_dang_nhap) do nothing;

-- 5. Đăng nhập: XEM_BAN gõ có dấu / không dấu / hoa / thường đều được; phiên XEM_BAN không hết hạn ------------
create or replace function chiahang.fn_dang_nhap(p_user text, p_pass text)
returns jsonb language plpgsql security definer set search_path = chiahang, public, extensions as $$
declare u nguoi_dung; v_token uuid;
begin
  select * into u from nguoi_dung
  where ma_dang_nhap = p_user and mat_khau = crypt(p_pass, mat_khau);
  if not found and coalesce(_fn_tt_kd(p_user), '') <> '' then   -- NEW - 315: tài khoản XEM_BAN so khớp bỏ dấu, bỏ khoảng trắng
    select * into u from nguoi_dung
    where vai_tro = 'XEM_BAN' and _fn_tt_kd(ma_dang_nhap) = _fn_tt_kd(p_user) and mat_khau = crypt(p_pass, mat_khau)
    limit 1;
  end if;
  if not found then return jsonb_build_object('ok', false, 'loi', 'Sai tài khoản hoặc mật khẩu'); end if;
  if not coalesce(u.hoat_dong, true) then
    return jsonb_build_object('ok', false, 'loi', 'Tài khoản đã bị khóa');
  end if;
  v_token := gen_random_uuid();
  if u.vai_tro = 'XEM_BAN' then   -- NEW - 315: phiên vĩnh viễn
    insert into phien (token, ma, het_han) values (v_token, u.ma_dang_nhap, 'infinity');
  else
    insert into phien (token, ma) values (v_token, u.ma_dang_nhap);
  end if;
  return jsonb_build_object('ok', true, 'token', v_token,
    'ten', u.ten, 'vai_tro', u.vai_tro, 'ma_ch', u.ma_ch, 'ma_dang_nhap', u.ma_dang_nhap);
end $$;

-- 6. Bảo trì không bao giờ khoá XEM_BAN -------------------------------------------------------------------
create or replace function chiahang._fn_bao_tri_khoa(p_vai_tro text)
returns jsonb language sql stable security definer set search_path = chiahang, public as $$
  select t.gia_tri from tham_so t
  where t.key = 'bao_tri' and t.pham_vi = 'GLOBAL' and coalesce((t.gia_tri->>'bat')::boolean, false)
    and coalesce(p_vai_tro, '') not in ('ADMIN', 'XEM_BAN')   -- NEW - 315
    and coalesce(t.gia_tri->'vai_tro', '[]'::jsonb) ? coalesce(p_vai_tro, '');
$$;

-- 7. Máy chủ chặn XEM_BAN khỏi mọi phân hệ khác (mọi RPC nghiệp vụ đều đi qua fn_kiem / _fn_dt_u) ------------
create or replace function chiahang.fn_kiem(p_token uuid)
returns chiahang.nguoi_dung language plpgsql stable security definer as $$
declare u nguoi_dung;
begin
  select nd.* into u from phien p join nguoi_dung nd on nd.ma_dang_nhap = p.ma
  where p.token = p_token and p.het_han > now();
  if not found then raise exception 'Phiên hết hạn — đăng nhập lại'; end if;
  if chiahang._fn_bao_tri_khoa(u.vai_tro) is not null then
    raise exception 'Hệ thống đang nâng cấp tính năng mới — app tạm khoá, sẽ có thông báo sau';
  end if;
  if u.vai_tro = 'XEM_BAN' then   -- NEW - 315
    raise exception 'Tài khoản này chỉ dùng màn Theo dõi hàng bán';
  end if;
  return u;
end $$;

-- 8. Bảng đệm dòng bán (đọc nhanh) — tự làm mới theo "chữ ký" từng ngày của từng nguồn, KHÔNG dùng cron ------------
--    Mỗi lần mở màn: so chữ ký ngày trong kỳ đang xem với nguồn gốc → ngày nào lệch (đơn mới, huỷ, trả, đổi người bán…)
--    thì nạp lại đúng ngày đó. Ngân sách 1,2 giây / lần gọi; còn dở thì lần gọi sau làm tiếp.
create table if not exists chiahang.xb_dong (
  id text primary key,                 -- t<mã đơn>:<sku> | d<id> | n<đơn>:<stt>:<i> | c<id>
  nguon char(1) not null,              -- t TikTok · d Đội sale · n Nhanh · c Cửa hàng
  ngay date not null,
  luc timestamptz not null,            -- làm tròn mili-giây (mốc phân trang chính xác)
  nhom text not null,
  con text not null,
  ma text not null,
  mm text not null,
  ng0 text not null,                   -- ngành theo dòng (dự phòng khi mã không có trong danh mục)
  sl int not null);
create index if not exists idx_xb_dong_ngay on chiahang.xb_dong (ngay, nhom);
create index if not exists idx_xb_dong_luc on chiahang.xb_dong (luc, id);
create index if not exists idx_xb_dong_mm on chiahang.xb_dong (mm, ngay);
create index if not exists idx_xb_dong_nguon on chiahang.xb_dong (nguon, ngay);
create table if not exists chiahang.xb_ky (
  nguon char(1) not null, ngay date not null, ky text not null, luc timestamptz not null default now(),
  primary key (nguon, ngay));
create table if not exists chiahang.xb_sp (
  mm text primary key, hinh text, ng text, n3 text, ten text,
  k text,                              -- chuỗi tìm (bỏ dấu): mã + tên + nhóm hàng
  km text);                            -- mã mẹ bỏ dấu (tìm theo mã có size)
alter table chiahang.xb_dong enable row level security;
alter table chiahang.xb_ky enable row level security;
alter table chiahang.xb_sp enable row level security;
revoke all on chiahang.xb_dong, chiahang.xb_ky, chiahang.xb_sp from anon, authenticated;
-- chữ ký ngày Đội sale đọc thẳng từ chỉ mục (không đụng bảng)
create index if not exists idx_bhds_ngay_ky on chiahang.ban_hang_doi_sale (ngay) include (id, so_luong);

-- 9. Người xem + nhóm kênh được phép --------------------------------------------------------------------
create or replace function chiahang._fn_xb_u(p_token uuid)
returns jsonb language plpgsql stable security definer set search_path = chiahang, public as $$
declare v_ma text; v_ten text; v_vt text; v text[];
begin
  if p_token is null then raise exception 'Chưa đăng nhập'; end if;
  select nd.ma_dang_nhap, nd.ten, nd.vai_tro into v_ma, v_ten, v_vt
  from phien p join nguoi_dung nd on nd.ma_dang_nhap = p.ma
  where p.token = p_token and p.het_han > now();
  if not found then raise exception 'Phiên đăng nhập không còn hiệu lực'; end if;
  if v_vt = 'XEM_BAN' then
    select array_agg(n.k order by n.stt) into v
    from _fn_xb_nhom_ds() n where n.k = any(coalesce((select q.nhom from xb_quyen q where q.ma_dang_nhap = v_ma), '{}'));
  elsif v_vt in ('ADMIN', 'DIEU_PHOI') then
    if _fn_bao_tri_khoa(v_vt) is not null then raise exception 'Hệ thống đang nâng cấp — app tạm khoá'; end if;
    select array_agg(n.k order by n.stt) into v from _fn_xb_nhom_ds() n;
  else
    raise exception 'Tài khoản không xem được màn Theo dõi hàng bán';
  end if;
  return jsonb_build_object('ma', v_ma, 'ten', v_ten, 'vai_tro', v_vt, 'nhom', to_jsonb(coalesce(v, '{}'::text[])));
end $$;

-- 10. Bộ lọc chuẩn hoá: kỳ (tối đa 400 ngày), nhóm / kênh con giao với quyền, ngành, tìm → danh sách mã khớp --------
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
    'ng', case when jsonb_typeof(p_loc->'ng') = 'array' and jsonb_array_length(p_loc->'ng') > 0 then p_loc->'ng' end,
    'q', v_q, 'qm', v_qm);
end $$;

-- 11. Danh mục sản phẩm theo mã mẹ (hình, ngành, nhóm hàng) — làm mới khi san_pham đổi -------------------------
create or replace function chiahang._fn_xb_sp_lam()
returns void language plpgsql security definer set search_path = chiahang, public as $$
declare v_ky text;
begin
  select count(*) || ':' || coalesce(sum(hashtext(coalesce(s.ma_tham_chieu, '') || '|' || coalesce(s.hinh_url, '') || '|' || coalesce(s.nganh_1, '')
           || '|' || coalesce(s.nganh_3, ''))::bigint), 0)
    into v_ky from san_pham s;
  if exists (select 1 from xb_ky where nguon = 's' and ngay = date '2000-01-01' and ky = v_ky) then return; end if;
  with s as (
    select distinct on (x.k) x.k mm, x.h hinh, fn_nhom_nganh(x.nganh_1) ng, nullif(btrim(x.nganh_3), '') n3
    from (select _fn_nh_ma_me(p.ma_tham_chieu) k, case when p.hinh_url ~ '^https?://' then p.hinh_url end h, p.nganh_1, p.nganh_3, p.updated_at
          from san_pham p where coalesce(p.ma_tham_chieu, '') <> '') x
    where coalesce(x.k, '') <> ''
    order by x.k, (x.h is null), x.updated_at desc nulls last),
  them as (
    insert into xb_sp (mm, hinh, ng, n3, k, km)
    select s.mm, s.hinh, s.ng, s.n3, _fn_tt_kd(s.mm || ' ' || coalesce(s.n3, '')), _fn_tt_kd(s.mm) from s
    on conflict (mm) do update set hinh = excluded.hinh, ng = excluded.ng, n3 = excluded.n3,
      k = _fn_tt_kd(xb_sp.mm || ' ' || coalesce(xb_sp.ten, '') || ' ' || coalesce(excluded.n3, ''))
    where (xb_sp.hinh, xb_sp.ng, xb_sp.n3) is distinct from (excluded.hinh, excluded.ng, excluded.n3)
    returning 1)
  update xb_sp p set hinh = null, ng = null, n3 = null
  where (p.hinh is not null or p.ng is not null or p.n3 is not null) and not exists (select 1 from s where s.mm = p.mm);
  insert into xb_ky (nguon, ngay, ky, luc) values ('s', date '2000-01-01', v_ky, now())
  on conflict (nguon, ngay) do update set ky = excluded.ky, luc = now();
end $$;

-- 12. Chữ ký từng ngày của nguồn (đổi khi có dòng mới / huỷ / trả / đổi người bán / đổi nhóm ID) ------------------
create or replace function chiahang._fn_xb_ky(p_nguon text, p_tu date, p_den date)
returns table(ngay date, ky text) language sql stable set search_path = chiahang, public as $$
  select d.ngay, count(*) || ':' || sum(hashtext(l.ma_don || '|' || coalesce(l.sku_id, '') || '|' || coalesce(l.seller_sku, '') || '|'
           || coalesce(l.ma_me, '') || '|' || coalesce(l.creator, '') || '|' || coalesce(c.loai, '') || '|' || coalesce(c.ma_ch, '') || '|'
           || coalesce(d.tt, '') || '|' || coalesce(d.la_mau, false) || coalesce(d.la_doi, false) || '|' || coalesce(extract(epoch from d.tao_luc)::bigint, 0) || '|'
           || (l.so_luong - coalesce(l.sl_tra, 0) - coalesce(l.sl_huy, 0) - coalesce(l.sl_qua, 0)))::bigint)
  from tt_don d join tt_don_dong l on l.ma_don = d.ma_don left join tt_creator c on c.handle = l.creator
  where p_nguon = 't' and d.ngay between p_tu and p_den group by 1
  union all
  select b.ngay, count(*) || ':' || sum(b.so_luong) || ':' || sum(b.id)
  from ban_hang_doi_sale b where p_nguon = 'd' and b.ngay between p_tu and p_den group by 1
  union all
  select d.ngay, count(*) || ':' || coalesce(extract(epoch from max(d.nap_luc))::bigint, 0) || ':' || sum(coalesce(d.trang_thai, 0)) || ':' || sum(coalesce(d.sale_channel, 0))
  from nh_don d where p_nguon = 'n' and d.ngay between p_tu and p_den group by 1
  union all
  select b.ngay, count(*) || ':' || sum(b.so_luong)
  from ban_hang b where p_nguon = 'c' and b.ngay between p_tu and p_den
    and (coalesce(b.ma_ch, '') like 'CH%' or coalesce(b.ma_ch, '') like 'DB%') group by 1
$$;

-- 13. Nạp lại các ngày của 1 nguồn vào bảng đệm ----------------------------------------------------------------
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
        greatest(l.so_luong - coalesce(l.sl_tra, 0) - coalesce(l.sl_huy, 0) - coalesce(l.sl_qua, 0), 0) sl, l.ten_sp ten
      from tt_don d join tt_don_dong l on l.ma_don = d.ma_don left join tt_creator c on c.handle = l.creator
      where d.ngay = any(p_ngay) and d.tao_luc is not null
        and d.tt is distinct from 'huy' and not coalesce(d.la_mau, false) and not coalesce(d.la_doi, false)),
    ins as (
      insert into xb_dong (id, nguon, ngay, luc, nhom, con, ma, mm, ng0, sl)
      select r.id, 't', r.ngay, r.luc, r.nhom, r.con, r.ma, r.mm, r.ng0, r.sl from r where r.sl > 0
      on conflict (id) do update set nguon = excluded.nguon, ngay = excluded.ngay, luc = excluded.luc, nhom = excluded.nhom, con = excluded.con,
        ma = excluded.ma, mm = excluded.mm, ng0 = excluded.ng0, sl = excluded.sl returning 1)
    insert into xb_sp (mm, ten, k, km)
    select r.mm, max(r.ten), _fn_tt_kd(r.mm || ' ' || coalesce(max(r.ten), '')), _fn_tt_kd(r.mm) from r where r.sl > 0 group by r.mm
    on conflict (mm) do update set ten = excluded.ten, k = _fn_tt_kd(xb_sp.mm || ' ' || excluded.ten || ' ' || coalesce(xb_sp.n3, ''))
    where xb_sp.ten is null and excluded.ten is not null;
  elsif p_nguon = 'd' then
    with r as (
      select 'd' || b.id id, b.ngay, date_trunc('milliseconds', (b.ngay + coalesce(b.gio, time '12:00')) at time zone 'Asia/Ho_Chi_Minh') luc,
        'ds' nhom, coalesce(b.ma_ch, '') con, coalesce(b.ma_tham_chieu, '') ma,
        coalesce(nullif(_fn_nh_ma_me(b.ma_tham_chieu), ''), nullif(b.ma_tham_chieu, ''), '?') mm,
        case when b.nganh_1 ilike '%bảo hiểm%' then 'BH' when b.nganh_1 ilike 'phụ kiện%' then 'PK' else 'NV' end ng0, b.so_luong sl
      from ban_hang_doi_sale b where b.ngay = any(p_ngay) and coalesce(b.so_luong, 0) <> 0),
    ins as (
      insert into xb_dong (id, nguon, ngay, luc, nhom, con, ma, mm, ng0, sl)
      select r.id, 'd', r.ngay, r.luc, r.nhom, r.con, r.ma, r.mm, r.ng0, r.sl from r
      on conflict (id) do update set nguon = excluded.nguon, ngay = excluded.ngay, luc = excluded.luc, nhom = excluded.nhom, con = excluded.con,
        ma = excluded.ma, mm = excluded.mm, ng0 = excluded.ng0, sl = excluded.sl returning 1)
    insert into xb_sp (mm, k, km) select distinct r.mm, _fn_tt_kd(r.mm), _fn_tt_kd(r.mm) from r on conflict (mm) do nothing;
  elsif p_nguon = 'n' then
    with r as (
      select 'n' || l.don_id || ':' || l.stt || ':' || t.i id, d.ngay, date_trunc('milliseconds', d.tao_luc) luc,
        _fn_xb_nh_nhom(d.sale_channel) nhom, coalesce(d.sale_channel::text, '') con, coalesce(t.ma2, '') ma,
        coalesce(nullif(_fn_nh_ma_me(t.ma2), ''), nullif(t.ma2, ''), '?') mm,
        case when coalesce(l.ten, '') ilike '%bảo hiểm%' then 'BH' when coalesce(l.ma, '') ilike 'TUI%' or coalesce(l.ten, '') ilike '%túi%' then 'PK' else 'NV' end ng0,
        case when upper(btrim(coalesce(l.ma, ''))) = 'HGG' then 0 else coalesce(l.so_luong, 0) end sl, l.ten
      from nh_don d join nh_don_dong l on l.don_id = d.id
      left join lateral (select regexp_match(upper(btrim(l.ma)), '^([A-Z0-9]+)-([^-]+)-(XS|S|M|L|XL|XXL|2XL)-(XS|S|M|L|XL|XXL|2XL)$') g) z on true
      cross join lateral (
        select 1 i, z.g[1] || '-' || z.g[2] || '-' || z.g[3] ma2 where z.g is not null
        union all select 2, z.g[1] || '-' || z.g[2] || '-' || z.g[4] where z.g is not null
        union all select 0, l.ma where z.g is null) t
      where d.ngay = any(p_ngay) and d.tao_luc is not null and d.sale_channel is distinct from 48 and _fn_nh_la_ban(d.loai)
        and _fn_nh_tt_nhom(d.trang_thai) not in ('huy', 'hoan', 'tb')),
    ins as (
      insert into xb_dong (id, nguon, ngay, luc, nhom, con, ma, mm, ng0, sl)
      select r.id, 'n', r.ngay, r.luc, r.nhom, r.con, r.ma, r.mm, r.ng0, r.sl from r where r.sl > 0
      on conflict (id) do update set nguon = excluded.nguon, ngay = excluded.ngay, luc = excluded.luc, nhom = excluded.nhom, con = excluded.con,
        ma = excluded.ma, mm = excluded.mm, ng0 = excluded.ng0, sl = excluded.sl returning 1)
    insert into xb_sp (mm, ten, k, km)
    select r.mm, max(r.ten), _fn_tt_kd(r.mm || ' ' || coalesce(max(r.ten), '')), _fn_tt_kd(r.mm) from r where r.sl > 0 group by r.mm
    on conflict (mm) do update set ten = excluded.ten, k = _fn_tt_kd(xb_sp.mm || ' ' || excluded.ten || ' ' || coalesce(xb_sp.n3, ''))
    where xb_sp.ten is null and excluded.ten is not null;
  elsif p_nguon = 'c' then
    with r as (
      select 'c' || b.id id, b.ngay, date_trunc('milliseconds', (b.ngay + coalesce(b.gio, time '12:00')) at time zone 'Asia/Ho_Chi_Minh') luc,
        'ch' nhom, coalesce(b.ma_ch, '') con, coalesce(b.ma_tham_chieu, '') ma,
        coalesce(nullif(_fn_nh_ma_me(b.ma_tham_chieu), ''), nullif(b.ma_tham_chieu, ''), '?') mm,
        case when b.nganh_1 ilike '%bảo hiểm%' then 'BH' when b.nganh_1 ilike 'phụ kiện%' then 'PK' else 'NV' end ng0, b.so_luong sl
      from ban_hang b where b.ngay = any(p_ngay) and coalesce(b.so_luong, 0) <> 0
        and (coalesce(b.ma_ch, '') like 'CH%' or coalesce(b.ma_ch, '') like 'DB%')),
    ins as (
      insert into xb_dong (id, nguon, ngay, luc, nhom, con, ma, mm, ng0, sl)
      select r.id, 'c', r.ngay, r.luc, r.nhom, r.con, r.ma, r.mm, r.ng0, r.sl from r
      on conflict (id) do update set nguon = excluded.nguon, ngay = excluded.ngay, luc = excluded.luc, nhom = excluded.nhom, con = excluded.con,
        ma = excluded.ma, mm = excluded.mm, ng0 = excluded.ng0, sl = excluded.sl returning 1)
    insert into xb_sp (mm, k, km) select distinct r.mm, _fn_tt_kd(r.mm), _fn_tt_kd(r.mm) from r on conflict (mm) do nothing;
  end if;
end $$;

-- 14. Làm mới bảng đệm cho kỳ + nhóm đang xem (khoá cố vấn: 1 lượt làm mới tại 1 thời điểm; ngân sách thời gian) -------
create or replace function chiahang._fn_xb_lam(L jsonb, p_ngan_sach interval default interval '1200 milliseconds')
returns int language plpgsql security definer set search_path = chiahang, public as $$
declare t0 timestamptz := clock_timestamp(); v_tu date := (L->>'tu')::date; v_den date := (L->>'den')::date;
  v_g text[]; v_n text; v_ngay date[]; v_ky jsonb; v_cho int := 0; i int; v_lo date[];
begin
  if not pg_try_advisory_xact_lock(hashtext('chiahang.xb_lam')) then return -1; end if;
  perform _fn_xb_sp_lam();
  v_g := array(select jsonb_array_elements_text(L->'gf'))
      || array(select split_part(s, '|', 1) from jsonb_array_elements_text(coalesce(L->'sub', '[]')) s);
  foreach v_n in array array['t', 'd', 'n', 'c'] loop
    continue when not case v_n when 't' then v_g && array['tt:KENH', 'tt:CH', 'tt:DOISALE', 'tt:KOL', 'tt:KHAC']
                               when 'd' then 'ds' = any(v_g)
                               when 'n' then v_g && array['nh:42', 'nh:10', 'nh:41', 'nh:web']
                               else 'ch' = any(v_g) end;
    if clock_timestamp() - t0 > p_ngan_sach then v_cho := v_cho + 1; continue; end if;
    select coalesce(jsonb_object_agg(s.ngay::text, s.ky) filter (where s.ky is not null), '{}'), array_agg(s.ngay order by s.ngay desc)
      into v_ky, v_ngay
    from (select coalesce(a.ngay, b.ngay) ngay, a.ky
          from _fn_xb_ky(v_n, v_tu, v_den) a
          full join (select x.ngay, x.ky from xb_ky x where x.nguon = v_n and x.ngay between v_tu and v_den) b on b.ngay = a.ngay
          where a.ky is distinct from b.ky) s;
    continue when v_ngay is null;
    i := 1;
    while i <= cardinality(v_ngay) loop
      if clock_timestamp() - t0 > p_ngan_sach then v_cho := v_cho + cardinality(v_ngay) - i + 1; exit; end if;
      v_lo := v_ngay[i : i + 9];
      perform _fn_xb_nap(v_n, v_lo);
      delete from xb_ky x where x.nguon = v_n and x.ngay = any(v_lo) and (v_ky->>(x.ngay::text)) is null;
      insert into xb_ky (nguon, ngay, ky, luc)
      select v_n, d, v_ky->>(d::text), now() from unnest(v_lo) d where (v_ky->>(d::text)) is not null
      on conflict (nguon, ngay) do update set ky = excluded.ky, luc = now();
      i := i + 10;
    end loop;
  end loop;
  return v_cho;
end $$;

-- 15. Dòng bán đã lọc (đọc bảng đệm; hàm SQL thuần để bộ lập kế hoạch gộp thẳng vào truy vấn gọi) -----------------
create or replace function chiahang._fn_xb_dong(L jsonb)
returns table(id text, luc timestamptz, ngay date, nhom text, con text, ma text, mm text, ng text, sl int)
language sql stable as $$
  select x.id, x.luc, x.ngay, x.nhom, x.con, x.ma, x.mm, coalesce(s.ng, x.ng0), x.sl
  from chiahang.xb_dong x left join chiahang.xb_sp s on s.mm = x.mm
  where x.ngay between (L->>'tu')::date and (L->>'den')::date
    and (x.nhom = any(array(select jsonb_array_elements_text(L->'gf')))
         or (x.nhom || '|' || x.con) = any(array(select jsonb_array_elements_text(coalesce(L->'sub', '[]')))))
    and (jsonb_typeof(L->'ng') is distinct from 'array' or coalesce(s.ng, x.ng0) = any(array(select jsonb_array_elements_text(L->'ng'))))
    and (jsonb_typeof(L->'qm') is distinct from 'array' or x.mm = any(array(select jsonb_array_elements_text(L->'qm'))))
    and (L->>'mm' is null or x.mm = L->>'mm')
$$;

-- 16. Mô tả sản phẩm cho danh sách mã: {mm: [hình, ngành, nhóm hàng, tên]} ----------------------------------------
create or replace function chiahang._fn_xb_spj(p_mm text[])
returns jsonb language sql stable set search_path = chiahang, public as $$
  select coalesce(jsonb_object_agg(a.mm, jsonb_build_array(s.hinh, s.ng, s.n3, s.ten)), '{}')
  from (select distinct unnest(p_mm) mm) a left join xb_sp s on s.mm = a.mm
  where a.mm is not null
$$;

-- =====================================================================================================
-- RPC (đều kiểm phiên + quyền nhóm kênh ở máy chủ)
-- =====================================================================================================

-- A. Danh mục kênh được phép + kênh con có bán 45 ngày gần nhất + giờ dữ liệu về gần nhất
create or replace function chiahang.fn_xb_kenh(p_token uuid)
returns jsonb language plpgsql security definer set search_path = chiahang, public set statement_timeout = '30s' as $$
declare u jsonb; L jsonb; v_cap text[]; v_hn date := (now() at time zone 'Asia/Ho_Chi_Minh')::date; v_cho int;
begin
  u := _fn_xb_u(p_token);
  v_cap := array(select jsonb_array_elements_text(u->'nhom'));
  L := _fn_xb_bo_loc(u, jsonb_build_object('tu', v_hn - 44, 'den', v_hn));
  v_cho := _fn_xb_lam(L);
  return jsonb_build_object(
    'toi', jsonb_build_object('ma', u->>'ma', 'ten', u->>'ten', 'vai_tro', u->>'vai_tro'),
    'hom_nay', v_hn, 'cho', v_cho,
    'nhom', (select coalesce(jsonb_agg(jsonb_build_array(n.k, n.ten) order by n.stt), '[]') from _fn_xb_nhom_ds() n where n.k = any(v_cap)),
    'con', (select coalesce(jsonb_object_agg(a.nhom, a.ds), '{}') from (
        select b.nhom, jsonb_agg(jsonb_build_array(b.con, _fn_xb_con_ten(b.nhom, b.con), b.sl) order by b.sl desc, b.con) ds
        from (select x.nhom, x.con, sum(x.sl) sl from xb_dong x
              where x.ngay between v_hn - 44 and v_hn and x.nhom = any(v_cap) group by 1, 2 having sum(x.sl) > 0) b
        group by b.nhom) a),
    'cap_nhat', jsonb_build_object(
      'tt', case when v_cap && array['tt:KENH', 'tt:CH', 'tt:DOISALE', 'tt:KOL', 'tt:KHAC'] then (select max(d.nap_luc) from tt_don d where d.ngay >= v_hn - 2) end,
      'nh', case when v_cap && array['nh:42', 'nh:10', 'nh:41', 'nh:web'] then (select max(d.nap_luc) from nh_don d where d.ngay >= v_hn - 2) end,
      'ds', case when 'ds' = any(v_cap) then (select max((b.ngay + b.gio) at time zone 'Asia/Ho_Chi_Minh') from ban_hang_doi_sale b where b.ngay >= v_hn - 2) end,
      'ch', case when 'ch' = any(v_cap) then (select max((b.ngay + b.gio) at time zone 'Asia/Ho_Chi_Minh') from ban_hang b where b.ngay >= v_hn - 2) end));
end $$;

-- B. Tổng quan kỳ: tổng (ròng), đã trừ trả, số mã, theo nhóm, theo ngày, theo ngành, danh sách sản phẩm gộp
create or replace function chiahang.fn_xb_tong(p_token uuid, p_loc jsonb)
returns jsonb language plpgsql security definer set search_path = chiahang, public set statement_timeout = '30s' as $$
declare u jsonb; L jsonb; v jsonb; v_cho int;
begin
  u := _fn_xb_u(p_token);
  L := _fn_xb_bo_loc(u, p_loc);
  v_cho := _fn_xb_lam(L);
  with x as materialized (select * from _fn_xb_dong(L)),
  sp as materialized (
    select x.mm, sum(x.sl) sl, max(x.luc) filter (where x.sl > 0) cuoi, count(distinct x.nhom) filter (where x.sl > 0) so_kenh
    from x group by x.mm having sum(x.sl) > 0)
  select jsonb_build_object(
    'tu', L->'tu', 'den', L->'den', 'hn', L->'hn', 'cho', v_cho,
    'so_ngay', greatest(least((L->>'den')::date, (L->>'hn')::date) - (L->>'tu')::date + 1, 1),
    'tong', coalesce((select sum(x.sl) from x), 0),
    'tra', coalesce((select -sum(x.sl) from x where x.sl < 0), 0),
    'so_ma', (select count(*) from sp),
    'sp', coalesce((select jsonb_agg(jsonb_build_array(sp.mm, sp.sl, floor(extract(epoch from sp.cuoi) * 1000), sp.so_kenh) order by sp.sl desc, sp.mm) from sp), '[]'),
    'kenh', coalesce((select jsonb_agg(jsonb_build_array(k.nhom, k.s) order by k.s desc) from (select x.nhom, sum(x.sl) s from x group by 1) k), '[]'),
    'ngay', coalesce((select jsonb_agg(jsonb_build_array(n.ngay, n.s) order by n.ngay) from (select x.ngay, sum(x.sl) s from x group by 1) n), '[]'),
    'ng', coalesce((select jsonb_object_agg(n.ng, n.s) from (select x.ng, sum(x.sl) s from x group by 1) n), '{}'),
    'spm', _fn_xb_spj(array(select sp.mm from sp)))
  into v;
  return v;
end $$;

-- C. Chuỗi bán theo đúng thứ tự thời gian: từng dòng bán (SL > 0), phân trang theo mốc (lúc, id)
--    p_huong 'cu' = cũ hơn mốc (mới → cũ) · 'moi' = mới hơn mốc (cũ → mới; cũng dùng để lấy lượt bán mới về)
create or replace function chiahang.fn_xb_chuoi(p_token uuid, p_loc jsonb, p_moc jsonb default null, p_huong text default 'cu', p_so int default 300)
returns jsonb language plpgsql security definer set search_path = chiahang, public set statement_timeout = '30s' as $$
declare u jsonb; L jsonb; v_luc timestamptz; v_id text; v_moi boolean := (p_huong = 'moi');
  v_so int := least(greatest(coalesce(p_so, 300), 20), 800); v jsonb; v_n int; v_l0 timestamptz; v_l1 timestamptz; v_cho int := 0;
begin
  u := _fn_xb_u(p_token);
  L := _fn_xb_bo_loc(u, p_loc);
  if jsonb_typeof(p_moc) = 'object' and (p_moc->>'luc') is not null then
    v_luc := to_timestamp((p_moc->>'luc')::numeric / 1000); v_id := coalesce(p_moc->>'id', '');
  end if;
  if v_luc is null or v_moi then v_cho := _fn_xb_lam(L); end if;   -- trang sau (cũ hơn) không cần làm mới
  v_l0 := ((L->>'tu')::date - 1)::timestamp at time zone 'Asia/Ho_Chi_Minh';
  v_l1 := ((L->>'den')::date + 2)::timestamp at time zone 'Asia/Ho_Chi_Minh';
  if v_moi then
    with k as (
      select x.* from _fn_xb_dong(L) x
      where x.sl > 0 and x.luc >= v_l0 and x.luc < v_l1 and (v_luc is null or (x.luc, x.id) > (v_luc, v_id))
      order by x.luc, x.id limit v_so)
    select jsonb_build_object(
      'dong', coalesce(jsonb_agg(jsonb_build_array(floor(extract(epoch from k.luc) * 1000), k.id, k.nhom, k.con, k.ma, k.mm, k.sl) order by k.luc, k.id), '[]'),
      'spm', _fn_xb_spj(array(select distinct k2.mm from k k2))), count(*)
    into v, v_n from k;
  else
    with k as (
      select x.* from _fn_xb_dong(L) x
      where x.sl > 0 and x.luc >= v_l0 and x.luc < v_l1 and (v_luc is null or (x.luc, x.id) < (v_luc, v_id))
      order by x.luc desc, x.id desc limit v_so)
    select jsonb_build_object(
      'dong', coalesce(jsonb_agg(jsonb_build_array(floor(extract(epoch from k.luc) * 1000), k.id, k.nhom, k.con, k.ma, k.mm, k.sl) order by k.luc desc, k.id desc), '[]'),
      'spm', _fn_xb_spj(array(select distinct k2.mm from k k2))), count(*)
    into v, v_n from k;
  end if;
  return v || jsonb_build_object('het', v_n < v_so, 'cho', v_cho);
end $$;

-- D. Thống kê theo kỳ: mỗi ngày / tuần / tháng — tổng + sản phẩm cao → thấp (tối đa p_top / kỳ)
create or replace function chiahang.fn_xb_tk(p_token uuid, p_loc jsonb, p_buoc text default 'ngay', p_top int default 60)
returns jsonb language plpgsql security definer set search_path = chiahang, public set statement_timeout = '30s' as $$
declare u jsonb; L jsonb; v jsonb; v_top int := least(greatest(coalesce(p_top, 60), 6), 400); v_cho int;
begin
  u := _fn_xb_u(p_token);
  L := _fn_xb_bo_loc(u, p_loc);
  v_cho := _fn_xb_lam(L);
  with x as materialized (select * from _fn_xb_dong(L)),
  b as materialized (
    select case p_buoc when 'tuan' then date_trunc('week', x.ngay)::date when 'thang' then date_trunc('month', x.ngay)::date else x.ngay end k,
           x.mm, sum(x.sl) sl
    from x group by 1, 2),
  bt as (select b.k, sum(b.sl) tong, count(*) filter (where b.sl > 0) so_ma from b group by b.k),
  br as materialized (select b.*, row_number() over (partition by b.k order by b.sl desc, b.mm) r from b where b.sl > 0)
  select jsonb_build_object(
    'buoc', p_buoc, 'tu', L->'tu', 'den', L->'den', 'hn', L->'hn', 'cho', v_cho,
    'ky', coalesce((select jsonb_agg(jsonb_build_array(bt.k, bt.tong, bt.so_ma,
            coalesce((select jsonb_agg(jsonb_build_array(br.mm, br.sl) order by br.r) from br where br.k = bt.k and br.r <= v_top), '[]'))
            order by bt.k desc) from bt), '[]'),
    'spm', _fn_xb_spj(array(select distinct br.mm from br where br.r <= v_top)))
  into v;
  return v;
end $$;

-- E. So sánh: sản phẩm × (ngày | tuần | tháng | nhóm kênh)
create or replace function chiahang.fn_xb_ss(p_token uuid, p_loc jsonb, p_theo text default 'ngay', p_mm jsonb default null, p_top int default 20)
returns jsonb language plpgsql security definer set search_path = chiahang, public set statement_timeout = '30s' as $$
declare u jsonb; L jsonb; v jsonb; v_top int := least(greatest(coalesce(p_top, 20), 3), 60); v_cho int;
  v_mm text[] := case when jsonb_typeof(p_mm) = 'array' and jsonb_array_length(p_mm) > 0 then array(select jsonb_array_elements_text(p_mm)) end;
begin
  u := _fn_xb_u(p_token);
  L := _fn_xb_bo_loc(u, p_loc);
  v_cho := _fn_xb_lam(L);
  with x as materialized (
    select x.*, case p_theo when 'tuan' then date_trunc('week', x.ngay)::date::text when 'thang' then to_char(x.ngay, 'YYYY-MM')
                            when 'kenh' then x.nhom else x.ngay::text end c
    from _fn_xb_dong(L) x),
  h as materialized (
    select x.mm, sum(x.sl) tong from x group by 1
    having (v_mm is null and sum(x.sl) > 0) or x.mm = any(v_mm)
    order by (v_mm is not null and x.mm = any(v_mm)) desc, sum(x.sl) desc, x.mm limit greatest(v_top, coalesce(cardinality(v_mm), 0))),
  cc as (select x.c, sum(x.sl) tong from x group by 1),
  o as (select h.mm, x.c, sum(x.sl) s from x join h on h.mm = x.mm group by 1, 2)
  select jsonb_build_object(
    'theo', p_theo, 'tu', L->'tu', 'den', L->'den', 'hn', L->'hn', 'cho', v_cho,
    'cot', coalesce((select jsonb_agg(jsonb_build_array(cc.c, cc.tong) order by case when p_theo = 'kenh' then -cc.tong end, cc.c) from cc), '[]'),
    'hang', coalesce((select jsonb_agg(jsonb_build_array(h.mm, h.tong,
              coalesce((select jsonb_object_agg(o.c, o.s) from o where o.mm = h.mm), '{}')) order by h.tong desc, h.mm) from h), '[]'),
    'spm', _fn_xb_spj(array(select h.mm from h)))
  into v;
  return v;
end $$;

-- F. Lịch sử bán 1 sản phẩm trong kỳ (giữ lọc kênh, bỏ lọc ngành / tìm): theo ngày, nhóm, kênh con, size, giờ, lượt gần nhất
create or replace function chiahang.fn_xb_sp(p_token uuid, p_loc jsonb, p_mm text)
returns jsonb language plpgsql security definer set search_path = chiahang, public set statement_timeout = '30s' as $$
declare u jsonb; L jsonb; v jsonb;
begin
  u := _fn_xb_u(p_token);
  L := (_fn_xb_bo_loc(u, p_loc) - 'ng' - 'q' - 'qm') || jsonb_build_object('mm', p_mm);
  with x as materialized (select * from _fn_xb_dong(L))
  select jsonb_build_object(
    'mm', p_mm, 'tu', L->'tu', 'den', L->'den', 'hn', L->'hn',
    'tong', coalesce((select sum(x.sl) from x), 0),
    'tra', coalesce((select -sum(x.sl) from x where x.sl < 0), 0),
    'ngay', coalesce((select jsonb_agg(jsonb_build_array(n.ngay, n.s) order by n.ngay) from (select x.ngay, sum(x.sl) s from x group by 1) n), '[]'),
    'nhom', coalesce((select jsonb_agg(jsonb_build_array(n.nhom, n.s) order by n.s desc) from (select x.nhom, sum(x.sl) s from x group by 1) n), '[]'),
    'kenh', coalesce((select jsonb_agg(jsonb_build_array(n.nhom, n.con, _fn_xb_con_ten(n.nhom, n.con), n.s) order by n.s desc)
              from (select x.nhom, x.con, sum(x.sl) s from x group by 1, 2 order by 3 desc limit 40) n), '[]'),
    'size', coalesce((select jsonb_agg(jsonb_build_array(n.ma, n.s) order by n.s desc) from (
              select upper(regexp_replace(x.ma, '^NS[0-9]{3}', '', 'i')) ma, sum(x.sl) s from x group by 1) n), '[]'),
    'gio', coalesce((select jsonb_agg(jsonb_build_array(n.h, n.s) order by n.h) from (
              select extract(hour from x.luc at time zone 'Asia/Ho_Chi_Minh')::int h, sum(x.sl) s from x where x.sl > 0 group by 1) n), '[]'),
    'gan', coalesce((select jsonb_agg(jsonb_build_array(floor(extract(epoch from g.luc) * 1000), g.nhom, g.con, _fn_xb_con_ten(g.nhom, g.con), g.ma, g.sl)
              order by g.luc desc, g.id desc) from (select * from x order by x.luc desc, x.id desc limit 60) g), '[]'),
    'spm', _fn_xb_spj(array[p_mm]))
  into v;
  return v;
end $$;

-- G. Quản trị: xem / đặt mật khẩu + cấp nhóm kênh cho tài khoản XEM_BAN (chỉ ADMIN; mật khẩu băm bcrypt, không bao giờ trả về)
create or replace function chiahang.fn_xb_tk_lay(p_token uuid)
returns jsonb language plpgsql stable security definer set search_path = chiahang, public as $$
declare u jsonb;
begin
  u := _fn_dt_u(p_token);
  if not coalesce((u->>'admin')::boolean, false) then raise exception 'Chỉ Quản trị xem được'; end if;
  return jsonb_build_object(
    'nhom', (select jsonb_agg(jsonb_build_array(n.k, n.ten) order by n.stt) from _fn_xb_nhom_ds() n),
    'tk', (select coalesce(jsonb_agg(jsonb_build_object('ma', d.ma_dang_nhap, 'ten', d.ten,
              'nhom', coalesce(to_jsonb(q.nhom), '[]'), 'cap_nhat', q.cap_nhat, 'nguoi', q.nguoi,
              'so_phien', (select count(*) from phien p where p.ma = d.ma_dang_nhap and p.het_han > now())) order by d.ten), '[]')
           from nguoi_dung d left join xb_quyen q on q.ma_dang_nhap = d.ma_dang_nhap where d.vai_tro = 'XEM_BAN'));
end $$;

create or replace function chiahang.fn_xb_tk_luu(p_token uuid, p_ma text, p_ten text default null, p_mat_khau text default null, p_nhom jsonb default null)
returns jsonb language plpgsql security definer set search_path = chiahang, public, extensions as $$
declare u jsonb;
begin
  u := _fn_dt_u(p_token);
  if not coalesce((u->>'admin')::boolean, false) then raise exception 'Chỉ Quản trị thao tác được'; end if;
  if not exists (select 1 from nguoi_dung where ma_dang_nhap = p_ma and vai_tro = 'XEM_BAN') then
    raise exception 'Không tìm thấy tài khoản theo dõi hàng bán';
  end if;
  if nullif(btrim(coalesce(p_ten, '')), '') is not null then
    update nguoi_dung set ten = btrim(p_ten) where ma_dang_nhap = p_ma;
  end if;
  if coalesce(p_mat_khau, '') <> '' then
    if length(p_mat_khau) < 6 then raise exception 'Mật khẩu tối thiểu 6 ký tự'; end if;
    update nguoi_dung set mat_khau = crypt(p_mat_khau, gen_salt('bf')) where ma_dang_nhap = p_ma;
  end if;
  if jsonb_typeof(p_nhom) = 'array' then
    insert into xb_quyen (ma_dang_nhap, nhom, cap_nhat, nguoi)
    values (p_ma, array(select n.k from _fn_xb_nhom_ds() n where p_nhom ? n.k order by n.stt), now(), u->>'ma')
    on conflict (ma_dang_nhap) do update set nhom = excluded.nhom, cap_nhat = now(), nguoi = excluded.nguoi;
  end if;
  return fn_xb_tk_lay(p_token);
end $$;

-- Quyền gọi: hàm nội bộ không gọi trực tiếp được từ ngoài
revoke execute on function chiahang._fn_xb_u(uuid), chiahang._fn_xb_bo_loc(jsonb, jsonb), chiahang._fn_xb_dong(jsonb),
  chiahang._fn_xb_spj(text[]), chiahang._fn_xb_con_ten(text, text), chiahang._fn_xb_sp_lam(), chiahang._fn_xb_ky(text, date, date),
  chiahang._fn_xb_nap(text, date[]), chiahang._fn_xb_lam(jsonb, interval)
  from public, anon, authenticated;
grant execute on function chiahang.fn_xb_kenh(uuid), chiahang.fn_xb_tong(uuid, jsonb), chiahang.fn_xb_chuoi(uuid, jsonb, jsonb, text, int),
  chiahang.fn_xb_tk(uuid, jsonb, text, int), chiahang.fn_xb_ss(uuid, jsonb, text, jsonb, int), chiahang.fn_xb_sp(uuid, jsonb, text),
  chiahang.fn_xb_tk_lay(uuid), chiahang.fn_xb_tk_luu(uuid, text, text, text, jsonb)
  to anon, authenticated;

-- Nạp sẵn toàn bộ lịch sử TikTok · Đội sale · Nhanh vào bảng đệm (Cửa hàng nạp dần khi được cấp quyền và mở xem)
select chiahang._fn_xb_lam(jsonb_build_object('tu', date '2024-10-01', 'den', (now() at time zone 'Asia/Ho_Chi_Minh')::date,
  'gf', jsonb_build_array('tt:KENH', 'tt:CH', 'tt:DOISALE', 'tt:KOL', 'tt:KHAC', 'ds', 'nh:42', 'nh:10', 'nh:41', 'nh:web'), 'sub', '[]'::jsonb),
  interval '10 minutes');
