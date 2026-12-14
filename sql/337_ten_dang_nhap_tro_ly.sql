-- =====================================================================================================
-- 337 — ĐỔI TÊN ĐĂNG NHẬP + TẠO 6 TÀI KHOẢN TRỢ LÝ KHU VỰC (NEW - 337, app 3.198.1, 14/12/2026)
--   Anh: trợ lý đăng nhập bằng tên khu vực (dongnambo, hochiminh…); tài khoản Trần Anh Sơn đổi tên đăng nhập thành TGĐ.
--   Mã tài khoản (khoá chính ma_dang_nhap) KHÔNG đổi — phiên, quyền kênh, nhật ký vẫn gắn mã cũ → Trần Anh Sơn KHÔNG bị đăng xuất.
--   Thêm cột ten_dn = tên đăng nhập hiển thị / dùng để đăng nhập (trống = dùng mã tài khoản). Đổi được trong Quản lý tài khoản.
--   bao_ve = tài khoản luôn giữ đăng nhập (thay cho so tên cứng ở SQL 336 — đổi tên đăng nhập vẫn được bảo vệ).
--   ĐÃ CHẠY 14/12/2026 (Claude, qua Supabase): 6 trợ lý bactrungbo · hanoi · hochiminh · trungtaynguyen · taynambo · dongnambo;
--     TGĐ = tên đăng nhập của mã 'trần anh sơn' (2 phiên đang mở giữ nguyên); fn_dang_nhap đã so theo ten_dn.
--   Mật khẩu: em KHÔNG ghi mật khẩu anh gửi vào máy chủ. 6 tài khoản mới mang mật khẩu ngẫu nhiên (chưa ai đăng nhập được) —
--   anh đặt mật khẩu trong Quản lý tài khoản › Đặt mật khẩu (chọn nhiều tài khoản một lần).
-- =====================================================================================================
set search_path = chiahang, public, extensions;

alter table chiahang.nguoi_dung add column if not exists ten_dn text;
alter table chiahang.nguoi_dung add column if not exists bao_ve boolean not null default false;
update chiahang.nguoi_dung set bao_ve = true where ma_dang_nhap = 'trần anh sơn' and not bao_ve;

create or replace function chiahang._fn_tk_bao_ve(p_ma text)
returns boolean language sql stable set search_path = chiahang, public as $$
  select coalesce((select d.bao_ve from chiahang.nguoi_dung d where d.ma_dang_nhap = p_ma), false)
$$;

-- tên đăng nhập đang dùng (để so trùng): ten_dn nếu có, không thì mã tài khoản
create or replace function chiahang._fn_tk_dn(d chiahang.nguoi_dung)
returns text language sql stable as $$ select coalesce(nullif(btrim(d.ten_dn), ''), d.ma_dang_nhap) $$;

-- 1. Đăng nhập: tài khoản xem hàng bán so khớp bỏ dấu theo TÊN ĐĂNG NHẬP (ten_dn) — sửa đúng 1 chỗ của hàm đang chạy
do $$
declare v text := pg_get_functiondef('chiahang.fn_dang_nhap(text, text)'::regprocedure);
  a text := '_fn_tt_kd(ma_dang_nhap) = _fn_tt_kd(p_user)';
  b text := '_fn_tt_kd(coalesce(nullif(btrim(ten_dn), ''''), ma_dang_nhap)) = _fn_tt_kd(p_user)';
begin
  if position(b in v) > 0 then return; end if;                                   -- đã sửa rồi
  if (length(v) - length(replace(v, a, ''))) / length(a) <> 1 then raise exception 'fn_dang_nhap: không thấy đúng 1 chỗ cần sửa'; end if;
  execute replace(v, a, b);
end $$;

-- 2. Danh sách tài khoản: thêm tên đăng nhập (dn), bảo vệ theo cột, bỏ tài khoản đã xoá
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
              'ma', d.ma_dang_nhap, 'dn', _fn_tk_dn(d), 'ten', d.ten, 'chuc_danh', d.chuc_danh, 'hoat_dong', coalesce(d.hoat_dong, true),
              'nhom', coalesce(to_jsonb(q.nhom), '[]'), 'pv', c.c,
              'so_ch', case when c.c->>'kv' is not null then (select count(*) from cua_hang h where h.khu_vuc = c.c->>'kv' and h.hoat_dong) end,
              'so_phien', (select count(*) from phien p where p.ma = d.ma_dang_nhap and p.het_han > now()),
              'sua_luc', coalesce(d.sua_luc, q.cap_nhat), 'sua_nguoi', coalesce(d.sua_nguoi, q.nguoi),
              'bao_ve', d.bao_ve) order by (c.c->>'tro_ly')::boolean desc nulls last, d.ten), '[]')
           from nguoi_dung d left join xb_quyen q on q.ma_dang_nhap = d.ma_dang_nhap
           cross join lateral (select _fn_xb_cd(d.chuc_danh) c) c
           where d.vai_tro = 'XEM_BAN' and not d.da_xoa));
end $$;

-- 3. Lưu: thêm đổi tên đăng nhập (p.dn) — không trùng (bỏ dấu, bỏ khoảng trắng) với bất kỳ tài khoản nào
create or replace function chiahang.fn_tk_xb_luu(p_token uuid, p jsonb)
returns jsonb language plpgsql security definer set search_path = chiahang, public, extensions as $$
declare u jsonb; v_ma text := btrim(coalesce(p->>'ma', '')); v_tao boolean := coalesce((p->>'tao')::boolean, false);
  v_ten text := nullif(btrim(coalesce(p->>'ten', '')), '');
  v_cd text := nullif(btrim(regexp_replace(coalesce(p->>'chuc_danh', ''), '\s+', ' ', 'g')), '');
  v_dn text := nullif(btrim(coalesce(p->>'dn', '')), '');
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
    if exists (select 1 from nguoi_dung d where d.ma_dang_nhap = v_ma and d.vai_tro = 'XEM_BAN' and d.da_xoa) then
      update nguoi_dung set ten = v_ten, chuc_danh = v_cd, ten_dn = null, mat_khau = crypt(v_mk, gen_salt('bf')), hoat_dong = true, da_xoa = false,
        sua_luc = now(), sua_nguoi = u->>'ma' where ma_dang_nhap = v_ma;
    else
      select d.ma_dang_nhap into v_trung from nguoi_dung d
      where d.ma_dang_nhap = v_ma or _fn_tt_kd(d.ma_dang_nhap) = _fn_tt_kd(v_ma) or _fn_tt_kd(_fn_tk_dn(d)) = _fn_tt_kd(v_ma) limit 1;
      if v_trung is not null then raise exception 'Tên đăng nhập trùng với tài khoản đang có'; end if;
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
    if v_dn is not null then
      if _fn_tt_kd(v_dn) = '' then raise exception 'Tên đăng nhập phải có chữ hoặc số'; end if;
      select d.ma_dang_nhap into v_trung from nguoi_dung d
      where d.ma_dang_nhap <> v_ma and (_fn_tt_kd(d.ma_dang_nhap) = _fn_tt_kd(v_dn) or _fn_tt_kd(_fn_tk_dn(d)) = _fn_tt_kd(v_dn)) limit 1;
      if v_trung is not null then raise exception 'Tên đăng nhập "%" trùng với tài khoản đang có', v_dn; end if;
    end if;
    update nguoi_dung set ten = coalesce(v_ten, ten),
      chuc_danh = case when p ? 'chuc_danh' then v_cd else chuc_danh end,
      ten_dn = case when v_dn is null then ten_dn when v_dn = ma_dang_nhap then null else v_dn end,
      hoat_dong = case when p ? 'hoat_dong' then coalesce((p->>'hoat_dong')::boolean, true) else hoat_dong end,
      sua_luc = now(), sua_nguoi = u->>'ma'
    where ma_dang_nhap = v_ma;
    if v_mk <> '' then update nguoi_dung set mat_khau = crypt(v_mk, gen_salt('bf')) where ma_dang_nhap = v_ma; end if;
    if p ? 'hoat_dong' and not coalesce((p->>'hoat_dong')::boolean, true) then update phien set het_han = now() where ma = v_ma and het_han > now(); end if;
  end if;
  if jsonb_typeof(p->'nhom') = 'array' then
    insert into xb_quyen (ma_dang_nhap, nhom, cap_nhat, nguoi)
    values (v_ma, array(select n.k from _fn_xb_nhom_ds() n where (p->'nhom') ? n.k order by n.stt), now(), u->>'ma')
    on conflict (ma_dang_nhap) do update set nhom = excluded.nhom, cap_nhat = now(), nguoi = excluded.nguoi;
  end if;
  return fn_tk_xb_lay(p_token);
end $$;

-- 4. Trần Anh Sơn: tên đăng nhập mới TGĐ (mã tài khoản giữ nguyên → phiên đang mở vẫn dùng tiếp)
update chiahang.nguoi_dung set ten_dn = 'TGĐ', sua_luc = now(), sua_nguoi = 'NS00490'
where ma_dang_nhap = 'trần anh sơn' and coalesce(ten_dn, '') <> 'TGĐ';

-- 5. 6 trợ lý khu vực — tên đăng nhập = tên khu vực viết liền không dấu; mật khẩu ngẫu nhiên, anh đặt lại trong app
insert into chiahang.nguoi_dung (ma_dang_nhap, ten, vai_tro, mat_khau, hoat_dong, chuc_danh, sua_luc, sua_nguoi)
select z.dn, 'Trợ lý ' || z.kv, 'XEM_BAN', crypt(gen_random_uuid()::text || clock_timestamp()::text, gen_salt('bf')), true, 'Trợ lý - ' || z.kv, now(), 'NS00490'
from (values ('bactrungbo', 'Bắc Trung Bộ'), ('hanoi', 'Hà Nội'), ('hochiminh', 'Hồ Chí Minh'), ('trungtaynguyen', 'Trung Tây Nguyên'),
             ('taynambo', 'Tây Nam Bộ'), ('dongnambo', 'Đông Nam Bộ')) z(dn, kv)
where not exists (select 1 from chiahang.nguoi_dung d where chiahang._fn_tt_kd(d.ma_dang_nhap) = z.dn or chiahang._fn_tt_kd(chiahang._fn_tk_dn(d)) = z.dn);

revoke execute on function chiahang._fn_tk_dn(chiahang.nguoi_dung), chiahang._fn_tk_bao_ve(text) from public, anon, authenticated;
grant execute on function chiahang.fn_tk_xb_lay(uuid), chiahang.fn_tk_xb_luu(uuid, jsonb) to anon, authenticated;

-- KIỂM TRA (1 bảng)
select d.ma_dang_nhap ma, chiahang._fn_tk_dn(d) ten_dang_nhap, d.ten, d.chuc_danh, d.bao_ve,
  (chiahang._fn_xb_cd(d.chuc_danh))->>'kv' khu_vuc, (select count(*) from chiahang.phien p where p.ma = d.ma_dang_nhap and p.het_han > now()) phien_con
from chiahang.nguoi_dung d where d.vai_tro = 'XEM_BAN' order by d.bao_ve desc, d.ma_dang_nhap;
