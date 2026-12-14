-- =====================================================================================================
-- 336 — TÀI KHOẢN TRỢ LÝ KHU VỰC xem hàng bán + QUẢN LÝ TÀI KHOẢN riêng (NEW - 336, app 3.198.0, 14/12/2026)
--   Anh: tài khoản có chức danh "Trợ lý - <Khu vực>" = trợ lý khu vực đó; chức danh "Trợ lý" (không khu vực) = xem mọi khu vực.
--     Trợ lý chỉ xem hàng bán CỬA HÀNG + ĐỘI SALE thuộc khu vực mình (trợ lý không khu vực: mọi cửa hàng + đội sale).
--     Đội sale tính theo NƠI ĐỨNG BÁN (cột K TÊN ĐỘI = cửa hàng sale → khu vực của cửa hàng đó).
--   Chức danh tạo / sửa ngay trong app bằng tài khoản Quản trị (màn Quản lý tài khoản mới, thay khối cũ ở Tham số).
--   Quy tắc giữ nguyên: tài khoản Trần Anh Sơn TUYỆT ĐỐI không bị đăng xuất → máy chủ không cho khoá / xoá / đăng xuất tài khoản này.
--   ĐÃ CHẠY 14/12/2026 (anh chạy ở SQL Editor). Kiểm tra: đọc chức danh đúng 8 / 8 mẫu; lọc Khu vực Hồ Chí Minh 7 ngày ra 2.194 dòng
--     cửa hàng + 5.236 dòng đội sale = đúng bằng đối chiếu trực tiếp; pv rỗng → 0 dòng; tài khoản Trần Anh Sơn được bảo vệ.
--   Không xoá cứng dữ liệu: đăng xuất = cho phiên hết hạn ngay; xoá tài khoản = xoá mềm (da_xoa) — tạo lại đúng tên đăng nhập là khôi phục.
-- =====================================================================================================
set search_path = chiahang, public;

-- 1. Cột mới (để trống = như cũ) ----------------------------------------------------------------------
alter table chiahang.nguoi_dung add column if not exists chuc_danh text;
alter table chiahang.nguoi_dung add column if not exists sua_luc timestamptz;
alter table chiahang.nguoi_dung add column if not exists sua_nguoi text;
alter table chiahang.nguoi_dung add column if not exists da_xoa boolean not null default false;   -- xoá mềm: ẩn khỏi danh sách, không đăng nhập được, khôi phục được

-- 2. Đọc chức danh → phạm vi xem ----------------------------------------------------------------------
--   "Trợ lý" / "Trợ lý -"            → tro_ly, mọi khu vực
--   "Trợ lý - Hồ Chí Minh"           → tro_ly, kv = 'Khu vực Hồ Chí Minh' (gõ có / không dấu, có / không chữ "Khu vực" đều nhận)
--   "Trợ lý - <không có khu vực này>" → tro_ly, hop_le = false (máy chủ cho xem 0 cửa hàng, màn quản lý báo đỏ)
--   chức danh khác / trống             → không phải trợ lý (xem theo "Kênh được xem" như cũ)
create or replace function chiahang._fn_xb_cd(p text)
returns jsonb language plpgsql stable security definer set search_path = chiahang, public as $$
declare t text := btrim(regexp_replace(coalesce(p, ''), '\s+', ' ', 'g')); v_vt int; v_trai text; v_phai text; v_kv text;
begin
  if t = '' then return jsonb_build_object('tro_ly', false); end if;
  v_vt := position('-' in t);
  if v_vt = 0 then
    if _fn_tt_kd(t) = 'troly' then return jsonb_build_object('tro_ly', true, 'hop_le', true, 'kv', null, 'ten', 'Mọi khu vực'); end if;
    return jsonb_build_object('tro_ly', false);
  end if;
  v_trai := btrim(left(t, v_vt - 1));
  v_phai := btrim(substr(t, v_vt + 1));
  if _fn_tt_kd(v_trai) <> 'troly' then return jsonb_build_object('tro_ly', false); end if;
  if _fn_tt_kd(v_phai) = '' then return jsonb_build_object('tro_ly', true, 'hop_le', true, 'kv', null, 'ten', 'Mọi khu vực'); end if;
  select z.k into v_kv from (select distinct h.khu_vuc k from cua_hang h where h.khu_vuc like 'Khu vực %') z
  where regexp_replace(_fn_tt_kd(z.k), '^khuvuc', '') = regexp_replace(_fn_tt_kd(v_phai), '^khuvuc', '') limit 1;
  if v_kv is null then return jsonb_build_object('tro_ly', true, 'hop_le', false, 'kv', null, 'ten', v_phai); end if;
  return jsonb_build_object('tro_ly', true, 'hop_le', true, 'kv', v_kv, 'ten', regexp_replace(v_kv, '^Khu vực\s*', ''));
end $$;

-- 3. Người xem: trợ lý → nhóm kênh chỉ ds + ch, kèm danh sách cửa hàng của khu vực (pv) -------------------
create or replace function chiahang._fn_xb_u(p_token uuid)
returns jsonb language plpgsql stable security definer set search_path = chiahang, public as $$
declare v_ma text; v_ten text; v_vt text; v_hd boolean; v_xoa boolean; v_cd text; v text[]; c jsonb; v_pv text[];
begin
  if p_token is null then raise exception 'Chưa đăng nhập'; end if;
  select nd.ma_dang_nhap, nd.ten, nd.vai_tro, nd.hoat_dong, nd.da_xoa, nd.chuc_danh into v_ma, v_ten, v_vt, v_hd, v_xoa, v_cd
  from phien p join nguoi_dung nd on nd.ma_dang_nhap = p.ma
  where p.token = p_token and p.het_han > now();
  if not found then raise exception 'Phiên đăng nhập không còn hiệu lực'; end if;
  if v_vt = 'XEM_BAN' then
    if not coalesce(v_hd, true) or v_xoa then raise exception 'Tài khoản đã bị khoá — liên hệ quản trị'; end if;
    c := _fn_xb_cd(v_cd);
    if coalesce((c->>'tro_ly')::boolean, false) then                       -- NEW - 336: trợ lý
      v := array['ds', 'ch'];
      if c->>'kv' is not null then v_pv := array(select h.ma_ch from cua_hang h where h.khu_vuc = c->>'kv');
      elsif not coalesce((c->>'hop_le')::boolean, false) then v_pv := '{}';
      end if;
    else
      select array_agg(n.k order by n.stt) into v
      from _fn_xb_nhom_ds() n where n.k = any(coalesce((select q.nhom from xb_quyen q where q.ma_dang_nhap = v_ma), '{}'));
      c := null;
    end if;
  elsif v_vt in ('ADMIN', 'DIEU_PHOI') then
    if _fn_bao_tri_khoa(v_vt) is not null then raise exception 'Hệ thống đang nâng cấp — app tạm khoá'; end if;
    select array_agg(n.k order by n.stt) into v from _fn_xb_nhom_ds() n;
  else
    raise exception 'Tài khoản không xem được màn Theo dõi hàng bán';
  end if;
  return jsonb_build_object('ma', v_ma, 'ten', v_ten, 'vai_tro', v_vt, 'nhom', to_jsonb(coalesce(v, '{}'::text[])),
    'pv', to_jsonb(v_pv), 'chuc_danh', v_cd, 'pham_vi', c);
end $$;

-- 4. Bộ lọc mang theo pv (mọi hàm đọc đều đi qua đây: L và L0 = L || …) -----------------------------------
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
  v_ng := array(select distinct case when g like 'tt:%' then 't' when g = 'ds' then 'd' when g like 'nh:%' then 'n' else 'c' end
                from unnest(v_gf || array(select split_part(s, '|', 1) from unnest(v_sub) s)) g);
  select max(m) into v_dl from (select (select min(k.ngay) from xb_ky k where k.nguon = n and k.ngay > date '2000-01-05') m from unnest(v_ng) n) z;
  v_tu0 := v_tu - (v_den - v_tu + 1); v_den0 := v_tu - 1;
  if v_dl is null or v_tu0 < v_dl then v_tu0 := v_tu; v_den0 := v_tu - 1; end if;
  return jsonb_build_object('tu', v_tu, 'den', v_den, 'hn', v_hn, 'gf', to_jsonb(v_gf), 'sub', to_jsonb(v_sub),
    'tu0', v_tu0, 'den0', v_den0,
    'ng', case when jsonb_typeof(p_loc->'ng') = 'array' and jsonb_array_length(p_loc->'ng') > 0 then p_loc->'ng' end,
    'kv', case when jsonb_typeof(p_loc->'kv') = 'array' and jsonb_array_length(p_loc->'kv') > 0 then p_loc->'kv' end,
    'q', v_q, 'qm', v_qm,
    'pv', case when jsonb_typeof(u->'pv') = 'array' then u->'pv' end);        -- NEW - 336: phạm vi cửa hàng của trợ lý
end $$;

-- 5. Dòng bán: trợ lý khu vực chỉ thấy cửa hàng trong pv + đội sale đứng bán ở cửa hàng trong pv ---------------
create or replace function chiahang._fn_xb_dong(l jsonb)
returns table(id text, luc timestamptz, ngay date, nhom text, con text, ma text, mm text, ng text, sl integer, kv text)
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
    and (jsonb_typeof(L->'pv') is distinct from 'array'                                            -- NEW - 336
         or (x.nhom = 'ch' and x.con = any(array(select jsonb_array_elements_text(L->'pv'))))
         or (x.nhom = 'ds' and x.noi = any(array(select jsonb_array_elements_text(L->'pv')))))
$$;

-- 6. Danh sách kênh con (cửa hàng / đội) theo phạm vi + trả chức danh, phạm vi cho màn --------------------------
create or replace function chiahang.fn_xb_kenh(p_token uuid)
returns jsonb language plpgsql security definer set search_path = chiahang, public set statement_timeout = '30s' as $$
declare u jsonb; L jsonb; v_cap text[]; v_hn date := (now() at time zone 'Asia/Ho_Chi_Minh')::date; v_cho int; v_pv text[];
begin
  u := _fn_xb_u(p_token);
  v_cap := array(select jsonb_array_elements_text(u->'nhom'));
  v_pv := case when jsonb_typeof(u->'pv') = 'array' then array(select jsonb_array_elements_text(u->'pv')) end;
  L := _fn_xb_bo_loc(u, jsonb_build_object('tu', v_hn - 44, 'den', v_hn));
  v_cho := _fn_xb_lam(L);
  return jsonb_build_object(
    'toi', jsonb_build_object('ma', u->>'ma', 'ten', u->>'ten', 'vai_tro', u->>'vai_tro', 'chuc_danh', u->>'chuc_danh', 'pham_vi', u->'pham_vi',
           'so_ch', case when v_pv is not null then cardinality(v_pv) end),
    'hom_nay', v_hn, 'cho', v_cho,
    'nhom', (select coalesce(jsonb_agg(jsonb_build_array(n.k, n.ten) order by n.stt), '[]') from _fn_xb_nhom_ds() n where n.k = any(v_cap)),
    'con', (select coalesce(jsonb_object_agg(a.nhom, a.ds), '{}') from (
        select b.nhom, jsonb_agg(jsonb_build_array(b.con, _fn_xb_con_ten(b.nhom, b.con), b.sl) order by b.sl desc, b.con) ds
        from (select x.nhom, x.con, sum(x.sl) sl from xb_dong x
              where x.ngay between v_hn - 44 and v_hn and x.nhom = any(v_cap)
                and (v_pv is null or (x.nhom = 'ch' and x.con = any(v_pv)) or (x.nhom = 'ds' and x.noi = any(v_pv)))   -- NEW - 336
              group by 1, 2 having sum(x.sl) > 0) b
        group by b.nhom) a),
    'cap_nhat', jsonb_build_object(
      'tt', case when v_cap && array['tt:KENH', 'tt:CH', 'tt:DOISALE', 'tt:KOL', 'tt:KHAC'] then (select max(d.nap_luc) from tt_don d where d.ngay >= v_hn - 2) end,
      'nh', case when v_cap && array['nh:42', 'nh:10', 'nh:41', 'nh:web'] then (select max(d.nap_luc) from nh_don d where d.ngay >= v_hn - 2) end,
      'ds', case when 'ds' = any(v_cap) then (select max((b.ngay + b.gio) at time zone 'Asia/Ho_Chi_Minh') from ban_hang_doi_sale b where b.ngay >= v_hn - 2) end,
      'ch', case when 'ch' = any(v_cap) then (select max((b.ngay + b.gio) at time zone 'Asia/Ho_Chi_Minh') from ban_hang b where b.ngay >= v_hn - 2) end));
end $$;

-- 7. QUẢN LÝ TÀI KHOẢN (chỉ Quản trị) ------------------------------------------------------------------------
create or replace function chiahang._fn_tk_bao_ve(p_ma text)
returns boolean language sql immutable as $$ select chiahang._fn_tt_kd(p_ma) = chiahang._fn_tt_kd('trần anh sơn') $$;

create or replace function chiahang.fn_tk_xb_lay(p_token uuid)
returns jsonb language plpgsql stable security definer set search_path = chiahang, public as $$
declare u jsonb;
begin
  u := _fn_dt_u(p_token);
  if not coalesce((u->>'admin')::boolean, false) then raise exception 'Chỉ Quản trị xem được'; end if;
  return jsonb_build_object(
    'nhom', (select jsonb_agg(jsonb_build_array(n.k, n.ten) order by n.stt) from _fn_xb_nhom_ds() n),
    'kv', (select coalesce(jsonb_agg(jsonb_build_array(z.k, regexp_replace(z.k, '^Khu vực\s*', ''), z.n) order by z.k), '[]')
           from (select h.khu_vuc k, count(*) filter (where h.hoat_dong) n from cua_hang h where h.khu_vuc like 'Khu vực %' group by 1) z),
    'tk', (select coalesce(jsonb_agg(jsonb_build_object(
              'ma', d.ma_dang_nhap, 'ten', d.ten, 'chuc_danh', d.chuc_danh, 'hoat_dong', coalesce(d.hoat_dong, true),
              'nhom', coalesce(to_jsonb(q.nhom), '[]'), 'pv', c.c,
              'so_ch', case when c.c->>'kv' is not null then (select count(*) from cua_hang h where h.khu_vuc = c.c->>'kv' and h.hoat_dong) end,
              'so_phien', (select count(*) from phien p where p.ma = d.ma_dang_nhap and p.het_han > now()),
              'sua_luc', coalesce(d.sua_luc, q.cap_nhat), 'sua_nguoi', coalesce(d.sua_nguoi, q.nguoi),
              'bao_ve', _fn_tk_bao_ve(d.ma_dang_nhap)) order by (c.c->>'tro_ly')::boolean desc nulls last, d.ten), '[]')
           from nguoi_dung d left join xb_quyen q on q.ma_dang_nhap = d.ma_dang_nhap
           cross join lateral (select _fn_xb_cd(d.chuc_danh) c) c
           where d.vai_tro = 'XEM_BAN' and not d.da_xoa));
end $$;

-- p = { ma, tao (true = tạo mới), ten, chuc_danh, mat_khau, nhom [..], hoat_dong }
create or replace function chiahang.fn_tk_xb_luu(p_token uuid, p jsonb)
returns jsonb language plpgsql security definer set search_path = chiahang, public, extensions as $$
declare u jsonb; v_ma text := btrim(coalesce(p->>'ma', '')); v_tao boolean := coalesce((p->>'tao')::boolean, false);
  v_ten text := nullif(btrim(coalesce(p->>'ten', '')), '');
  v_cd text := nullif(btrim(regexp_replace(coalesce(p->>'chuc_danh', ''), '\s+', ' ', 'g')), '');
  v_mk text := coalesce(p->>'mat_khau', ''); v_trung text; c jsonb;
begin
  u := _fn_dt_u(p_token);
  if not coalesce((u->>'admin')::boolean, false) then raise exception 'Chỉ Quản trị thao tác được'; end if;
  if v_ma = '' then raise exception 'Chưa nhập tên đăng nhập'; end if;
  if v_mk <> '' and length(v_mk) < 6 then raise exception 'Mật khẩu tối thiểu 6 ký tự'; end if;
  c := _fn_xb_cd(v_cd);
  if coalesce((c->>'tro_ly')::boolean, false) and not coalesce((c->>'hop_le')::boolean, false) then
    raise exception 'Không có khu vực "%" — chọn khu vực trong danh sách', c->>'ten';
  end if;
  if v_tao then
    if _fn_tt_kd(v_ma) = '' then raise exception 'Tên đăng nhập phải có chữ hoặc số'; end if;
    if v_ten is null then raise exception 'Chưa nhập tên hiển thị'; end if;
    if v_mk = '' then raise exception 'Tài khoản mới cần mật khẩu (tối thiểu 6 ký tự)'; end if;
    -- đăng nhập XEM_BAN so khớp bỏ dấu + bỏ khoảng trắng → không được trùng (kể cả với mã tài khoản cửa hàng / nhân viên)
    if exists (select 1 from nguoi_dung d where d.ma_dang_nhap = v_ma and d.vai_tro = 'XEM_BAN' and d.da_xoa) then   -- tạo lại tài khoản đã xoá = khôi phục
      update nguoi_dung set ten = v_ten, chuc_danh = v_cd, mat_khau = crypt(v_mk, gen_salt('bf')), hoat_dong = true, da_xoa = false,
        sua_luc = now(), sua_nguoi = u->>'ma' where ma_dang_nhap = v_ma;
    else
      select d.ma_dang_nhap into v_trung from nguoi_dung d where d.ma_dang_nhap = v_ma or _fn_tt_kd(d.ma_dang_nhap) = _fn_tt_kd(v_ma) limit 1;
      if v_trung is not null then raise exception 'Tên đăng nhập trùng với tài khoản đang có: %', v_trung; end if;
      insert into nguoi_dung (ma_dang_nhap, ten, vai_tro, mat_khau, hoat_dong, chuc_danh, sua_luc, sua_nguoi)
      values (v_ma, v_ten, 'XEM_BAN', crypt(v_mk, gen_salt('bf')), true, v_cd, now(), u->>'ma');
    end if;
  else
    if not exists (select 1 from nguoi_dung where ma_dang_nhap = v_ma and vai_tro = 'XEM_BAN' and not da_xoa) then
      raise exception 'Không tìm thấy tài khoản xem hàng bán';
    end if;
    if p ? 'hoat_dong' and not coalesce((p->>'hoat_dong')::boolean, true) and _fn_tk_bao_ve(v_ma) then
      raise exception 'Tài khoản này luôn giữ đăng nhập — không khoá được';
    end if;
    update nguoi_dung set ten = coalesce(v_ten, ten),
      chuc_danh = case when p ? 'chuc_danh' then v_cd else chuc_danh end,
      hoat_dong = case when p ? 'hoat_dong' then coalesce((p->>'hoat_dong')::boolean, true) else hoat_dong end,
      sua_luc = now(), sua_nguoi = u->>'ma'
    where ma_dang_nhap = v_ma;
    if v_mk <> '' then update nguoi_dung set mat_khau = crypt(v_mk, gen_salt('bf')) where ma_dang_nhap = v_ma; end if;
    if p ? 'hoat_dong' and not coalesce((p->>'hoat_dong')::boolean, true) then update phien set het_han = now() where ma = v_ma and het_han > now(); end if;   -- khoá = thoát mọi máy
  end if;
  if jsonb_typeof(p->'nhom') = 'array' then
    insert into xb_quyen (ma_dang_nhap, nhom, cap_nhat, nguoi)
    values (v_ma, array(select n.k from _fn_xb_nhom_ds() n where (p->'nhom') ? n.k order by n.stt), now(), u->>'ma')
    on conflict (ma_dang_nhap) do update set nhom = excluded.nhom, cap_nhat = now(), nguoi = excluded.nguoi;
  end if;
  return fn_tk_xb_lay(p_token);
end $$;

-- p_viec: 'dang_xuat' (thoát mọi máy) | 'xoa' (xoá hẳn tài khoản) — không áp cho tài khoản luôn giữ đăng nhập
create or replace function chiahang.fn_tk_xb_viec(p_token uuid, p_ma text, p_viec text)
returns jsonb language plpgsql security definer set search_path = chiahang, public as $$
declare u jsonb;
begin
  u := _fn_dt_u(p_token);
  if not coalesce((u->>'admin')::boolean, false) then raise exception 'Chỉ Quản trị thao tác được'; end if;
  if not exists (select 1 from nguoi_dung where ma_dang_nhap = p_ma and vai_tro = 'XEM_BAN' and not da_xoa) then raise exception 'Không tìm thấy tài khoản xem hàng bán'; end if;
  if _fn_tk_bao_ve(p_ma) then raise exception 'Tài khoản này luôn giữ đăng nhập — không đăng xuất / xoá được'; end if;
  if p_viec = 'dang_xuat' then
    update phien set het_han = now() where ma = p_ma and het_han > now();
  elsif p_viec = 'xoa' then
    update phien set het_han = now() where ma = p_ma and het_han > now();
    update nguoi_dung set da_xoa = true, hoat_dong = false, sua_luc = now(), sua_nguoi = u->>'ma' where ma_dang_nhap = p_ma and vai_tro = 'XEM_BAN';
  else
    raise exception 'Việc không hợp lệ: %', p_viec;
  end if;
  return fn_tk_xb_lay(p_token);
end $$;

revoke execute on function chiahang._fn_xb_cd(text), chiahang._fn_xb_u(uuid), chiahang._fn_xb_bo_loc(jsonb, jsonb), chiahang._fn_tk_bao_ve(text)
  from public, anon, authenticated;
grant execute on function chiahang.fn_tk_xb_lay(uuid), chiahang.fn_tk_xb_luu(uuid, jsonb), chiahang.fn_tk_xb_viec(uuid, text, text),
  chiahang.fn_xb_kenh(uuid) to anon, authenticated;
