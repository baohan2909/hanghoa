-- =====================================================================================================
-- 328 — SALE CỬA HÀNG · HOÀN THIỆN (NEW - 328, app 3.186.0)
--   1) Đề nghị hàng: cửa hàng trong chiến dịch (đang chạy) được xin MỌI mã sale của chiến dịch,
--      kể cả mã đang khóa THU_HOI — giá hiện theo giá sale chiến dịch; mã sale kho tổng còn mà CH chưa có
--      được xếp ngay sau hàng của CH (trước các mã kho tổng khác), tình trạng "Hàng sale CH — được xin".
--      Mã CH đã bán → AI tự đề nghị bổ sung theo nhịp bán như mọi mã khác (không đổi tham số AI).
--      Cửa hàng KHÔNG thuộc chiến dịch: không thay đổi gì.
--   2) Quản lý chiến dịch trên app (Điều phối / Quản trị): thêm / gỡ / sửa cửa hàng, thêm / gỡ mã, đổi trạng thái.
--   3) Báo cáo v2: chọn nhóm cửa hàng, so kỳ trước, trước / sau triển khai theo TB / NGÀY (mốc riêng từng CH),
--      nhóm đối chứng (các CH còn lại của chuỗi), ABCD có hạng D = có tồn mà không bán, tồn tại CH + kho tổng.
--      Doanh số = số lượng × coalesce(nullif(gia_sale, 0), gia_ban) — đúng công thức chung của hệ thống.
--   4) Bảo mật: fn_sale_ch_nap (327) không kiểm đăng nhập → thu quyền gọi từ app; fn_sale_ch_kiem bỏ (thay bằng hàm mới).
-- ĐÃ CHẠY 09/12/2026
-- =====================================================================================================
set search_path = chiahang, public;

revoke execute on function chiahang.fn_sale_ch_nap(text, jsonb, int) from anon, authenticated, public;
drop function if exists chiahang.fn_sale_ch_kiem(text, int);

-- ===== 1) Mã sale được mở cho 1 cửa hàng: { barcode: giá sale } (rỗng nếu CH không thuộc chiến dịch đang chạy) =====
create or replace function chiahang.fn_sale_ch_mo(p_ma_ch text)
returns jsonb language sql stable security definer set search_path = chiahang, public as $$
  select coalesce(jsonb_object_agg(x.barcode, x.gia_sale), '{}'::jsonb)
  from (select s.barcode, min(s.gia_sale) gia_sale
        from sale_ch c
        join sale_ch_ds d on d.chien_dich_id = c.id and d.ma_ch = p_ma_ch
        join sale_ch_sp s on s.chien_dich_id = c.id
        where c.trang_thai = 'dang_chay'
        group by s.barcode) x;
$$;

-- Cho màn Đề nghị hàng: CH có thuộc chiến dịch không + danh sách mã (để lọc nhanh)
create or replace function chiahang.fn_sale_ch_cua_ch(p_ma_ch text)
returns jsonb language sql stable security definer set search_path = chiahang, public as $$
  select case when count(*) = 0 then null else jsonb_build_object(
    'ten', min(c.ten), 'bat_dau', min(coalesce(d.bat_dau, c.bat_dau)),
    'so_ma', (select count(*) from jsonb_object_keys(fn_sale_ch_mo(p_ma_ch))),
    'ds', (select coalesce(jsonb_agg(k), '[]') from jsonb_object_keys(fn_sale_ch_mo(p_ma_ch)) k)) end
  from sale_ch c join sale_ch_ds d on d.chien_dich_id = c.id and d.ma_ch = p_ma_ch
  where c.trang_thai = 'dang_chay';
$$;
grant execute on function chiahang.fn_sale_ch_cua_ch(text) to anon, authenticated;

-- ===== 2) Vá fn_goi_y_chia_hang (sửa đúng bản đang chạy, mỗi đoạn phải khớp đúng 1 lần; đã vá thì bỏ qua) =====
do $va$
declare
  d text := pg_get_functiondef('chiahang.fn_goi_y_chia_hang(text,date,date,integer)'::regprocedure);
  va text[][] := array[
    -- khai báo biến
    array['v_bh_c text; v_bh_s text; v_nv_c text; v_nv_s text; v_pk text;',
          'v_bh_c text; v_bh_s text; v_nv_c text; v_nv_s text; v_pk text; v_sale_gia jsonb := ''{}''; v_sale text[] := ''{}'';  -- NEW - 328 Sale cửa hàng'],
    -- nạp mã sale mở cho CH
    array['if not found then raise exception ''Không tìm thấy cửa hàng %'', p_ma_ch; end if;',
          'if not found then raise exception ''Không tìm thấy cửa hàng %'', p_ma_ch; end if;' || chr(10) ||
          '  v_sale_gia := fn_sale_ch_mo(p_ma_ch); v_sale := array(select jsonb_object_keys(v_sale_gia));  -- NEW - 328: mã sale chiến dịch mở cho CH'],
    -- giá hiện = giá sale chiến dịch
    array['q.gia_niem_yet, q.gia_sale, q.hinh_url,',
          'q.gia_niem_yet, coalesce((v_sale_gia->>q.barcode)::numeric, q.gia_sale), q.hinh_url,'],
    -- tình trạng
    array['when hd.loai = ''THU_HOI'' then ''Hàng thu hồi — ĐP xử lý''',
          'when q.nguon = ''KHO'' and q.barcode = any(v_sale) then ''Hàng sale CH — được xin''  -- NEW - 328' || chr(10) ||
          '      when hd.loai = ''THU_HOI'' then ''Hàng thu hồi — ĐP xử lý'''],
    -- bỏ khóa đặc biệt với mã sale của CH chiến dịch
    array['left join hang_dac_biet hd on hd.barcode = q.barcode',
          'left join hang_dac_biet hd on hd.barcode = q.barcode and not (q.barcode = any(v_sale))  -- NEW - 328'],
    -- thứ tự: mã sale kho tổng ngay sau hàng của CH, trước các mã kho tổng khác
    array['(case when hd.loai = ''THU_HOI'' then 1 else 0 end),',
          '(case when hd.loai = ''THU_HOI'' then 1 else 0 end),' || chr(10) ||
          '    (case when q.nguon = ''KHO'' and not (q.barcode = any(v_sale)) then 1 else 0 end),  -- NEW - 328']
  ];
  i int; so int;
begin
  if strpos(d, 'v_sale_gia') > 0 then raise notice 'fn_goi_y_chia_hang đã vá 328 — bỏ qua'; return; end if;
  for i in 1 .. array_length(va, 1) loop
    so := (length(d) - length(replace(d, va[i][1], ''))) / length(va[i][1]);
    if so <> 1 then raise exception 'Đoạn vá % khớp % lần (cần đúng 1): %', i, so, va[i][1]; end if;
    d := replace(d, va[i][1], va[i][2]);
  end loop;
  execute d;
end $va$;

-- ===== 3) QUẢN LÝ CHIẾN DỊCH =====
create or replace function chiahang._fn_sale_ch_ql_doc(p_chien_dich int default 1)
returns jsonb language plpgsql stable security definer set search_path = chiahang, public as $$
declare v_kho text[]; v_ma text[];
begin
  select array(select value from jsonb_each_text(gia_tri)) into v_kho from tham_so where key = 'kho_tong_ma' and pham_vi = 'GLOBAL';
  v_ma := array(select barcode from sale_ch_sp where chien_dich_id = p_chien_dich);
  return (
  with ton as (select t.ma_ch, t.barcode, t.ton_hien_tai ton from ton_kho t
               where t.barcode = any(v_ma) and t.ton_hien_tai > 0
                 and (t.ma_ch = any(v_kho) or t.ma_ch in (select ma_ch from sale_ch_ds where chien_dich_id = p_chien_dich)))
  select jsonb_build_object(
    'chien_dich', (select to_jsonb(c) from sale_ch c where c.id = p_chien_dich),
    'ds_ch', coalesce((select jsonb_agg(jsonb_build_object('ma_ch', d.ma_ch, 'ten', c.ten, 'kv', d.khu_vuc, 'bat_dau', d.bat_dau,
               'dt_tb', d.dt_tb_thang, 'ghi_chu', d.ghi_chu, 'ton', coalesce(t.ton, 0), 'so_ma', coalesce(t.so_ma, 0)) order by d.khu_vuc, c.ten)
             from sale_ch_ds d join cua_hang c on c.ma_ch = d.ma_ch
             left join (select ma_ch, sum(ton) ton, count(*) so_ma from ton group by ma_ch) t on t.ma_ch = d.ma_ch
             where d.chien_dich_id = p_chien_dich), '[]'),
    'ds_sp', coalesce((select jsonb_agg(jsonb_build_object('bc', s.barcode, 'sku', s.sku, 'mtc', coalesce(p.ma_tham_chieu, s.ma_tham_chieu),
               'ma_me', s.ma_me, 'nganh', s.nganh, 'gia_goc', s.gia_goc, 'gia', s.gia_sale, 'ngay', s.ngay_ap_dung,
               'dm', p.barcode is not null, 'th', exists (select 1 from hang_dac_biet h where h.barcode = s.barcode and h.loai = 'THU_HOI'),
               'kho', coalesce(k.ton, 0), 'ton_ch', coalesce(tc.ton, 0), 'so_ch', coalesce(tc.so_ch, 0)) order by s.nganh, s.ma_me, s.ma_tham_chieu)
             from sale_ch_sp s left join san_pham p on p.barcode = s.barcode
             left join (select barcode, sum(ton) ton from ton where ma_ch = any(v_kho) group by barcode) k on k.barcode = s.barcode
             left join (select barcode, sum(ton) ton, count(*) so_ch from ton where not (ma_ch = any(v_kho)) group by barcode) tc on tc.barcode = s.barcode
             where s.chien_dich_id = p_chien_dich), '[]'),
    'ch_khac', coalesce((select jsonb_agg(jsonb_build_object('ma_ch', c.ma_ch, 'ten', c.ten,
               'kv', nullif(regexp_replace(coalesce(c.khu_vuc, ''), '^Khu vực\s*', ''), '')) order by c.ten)
             from cua_hang c where c.hoat_dong and (c.ma_ch like 'CH%' or c.ma_ch like 'DB%')
               and not exists (select 1 from sale_ch_ds d where d.chien_dich_id = p_chien_dich and d.ma_ch = c.ma_ch)), '[]')
  ));
end $$;

create or replace function chiahang.fn_sale_ch_ql_doc(p_token uuid, p_chien_dich int default 1)
returns jsonb language plpgsql stable security definer set search_path = chiahang, public as $$
declare u jsonb;
begin
  u := _fn_dt_u(p_token);
  if not coalesce((u->>'ql')::boolean, false) then raise exception 'Chỉ Điều phối / Quản trị'; end if;
  return _fn_sale_ch_ql_doc(p_chien_dich);
end $$;
grant execute on function chiahang.fn_sale_ch_ql_doc(uuid, int) to anon, authenticated;

-- p_viec: them_ch {ma_ch, kv?, bat_dau?} · sua_ch {ma_ch, kv?, bat_dau?, ghi_chu?} · bo_ch {ma_ch}
--         them_sp {ds:[{ma, gia, gia_goc?, ngay?}]} (ma = barcode / SKU / mã tham chiếu) · bo_sp {ds:[barcode]}
--         chien_dich {ten?, trang_thai?, bat_dau?, mo_ta?}
create or replace function chiahang.fn_sale_ch_ql(p_token uuid, p_viec text, p_dl jsonb, p_chien_dich int default 1)
returns jsonb language plpgsql security definer set search_path = chiahang, public as $$
declare u jsonb; c sale_ch%rowtype; r jsonb; v_ch cua_hang%rowtype; p san_pham%rowtype; v_moi boolean;
  v_ma text; v_gia numeric; v_them int := 0; v_sua int := 0; v_khong jsonb := '[]'; n int;
begin
  u := _fn_dt_u(p_token);
  if not coalesce((u->>'ql')::boolean, false) then raise exception 'Chỉ Điều phối / Quản trị'; end if;
  select * into c from sale_ch where id = p_chien_dich;
  if not found then raise exception 'Không có chiến dịch %', p_chien_dich; end if;

  if p_viec = 'them_ch' then
    select * into v_ch from cua_hang where ma_ch = p_dl->>'ma_ch';
    if not found then raise exception 'Không có cửa hàng %', p_dl->>'ma_ch'; end if;
    insert into sale_ch_ds (chien_dich_id, ma_ch, khu_vuc, bat_dau, ghi_chu)
    values (p_chien_dich, v_ch.ma_ch,
            coalesce(nullif(p_dl->>'kv', ''), nullif(regexp_replace(coalesce(v_ch.khu_vuc, ''), '^Khu vực\s*', ''), '')),
            coalesce(nullif(p_dl->>'bat_dau', '')::date, current_date), nullif(p_dl->>'ghi_chu', ''))
    on conflict (chien_dich_id, ma_ch) do update set khu_vuc = excluded.khu_vuc, bat_dau = excluded.bat_dau;
    return jsonb_build_object('ok', true, 'ma_ch', v_ch.ma_ch, 'ten', v_ch.ten);

  elsif p_viec = 'sua_ch' then
    update sale_ch_ds set
      khu_vuc = case when p_dl ? 'kv' then nullif(p_dl->>'kv', '') else khu_vuc end,
      bat_dau = case when p_dl ? 'bat_dau' then coalesce(nullif(p_dl->>'bat_dau', '')::date, bat_dau) else bat_dau end,
      ghi_chu = case when p_dl ? 'ghi_chu' then nullif(p_dl->>'ghi_chu', '') else ghi_chu end
    where chien_dich_id = p_chien_dich and ma_ch = p_dl->>'ma_ch';
    get diagnostics n = row_count;
    return jsonb_build_object('ok', n > 0);

  elsif p_viec = 'bo_ch' then
    delete from sale_ch_ds where chien_dich_id = p_chien_dich and ma_ch = p_dl->>'ma_ch';
    get diagnostics n = row_count;
    return jsonb_build_object('ok', n > 0);

  elsif p_viec = 'them_sp' then
    for r in select * from jsonb_array_elements(coalesce(p_dl->'ds', '[]'))
    loop
      v_ma := btrim(coalesce(r->>'ma', r->>'barcode', ''));
      v_gia := nullif(regexp_replace(coalesce(r->>'gia', ''), '[^0-9]', '', 'g'), '')::numeric;
      continue when v_ma = '';
      select * into p from san_pham sp where sp.barcode = v_ma limit 1;
      if not found then select * into p from san_pham sp where sp.sku = v_ma limit 1; end if;
      if not found then select * into p from san_pham sp where upper(sp.ma_tham_chieu) = upper(v_ma) limit 1; end if;
      if not found or coalesce(v_gia, 0) <= 0 then
        v_khong := v_khong || jsonb_build_object('ma', v_ma, 'ly_do', case when p.barcode is null then 'không có trong danh mục' else 'thiếu giá sale' end);
        continue;
      end if;
      insert into sale_ch_sp (chien_dich_id, barcode, sku, ma_tham_chieu, ma_me, nganh, gia_goc, gia_sale, ngay_ap_dung)
      values (p_chien_dich, p.barcode, p.sku, p.ma_tham_chieu, split_part(p.ma_tham_chieu, '-', 1),
              fn_nganh(p.barcode, p.sku, p.nganh_1),
              coalesce(nullif(regexp_replace(coalesce(r->>'gia_goc', ''), '[^0-9]', '', 'g'), '')::numeric, p.gia_niem_yet),
              v_gia, coalesce(nullif(r->>'ngay', '')::date, current_date))
      on conflict (chien_dich_id, barcode) do update set gia_sale = excluded.gia_sale, gia_goc = excluded.gia_goc,
        sku = excluded.sku, ma_tham_chieu = excluded.ma_tham_chieu, nganh = excluded.nganh
      returning (xmax = 0) into v_moi;
      if v_moi then v_them := v_them + 1; else v_sua := v_sua + 1; end if;
    end loop;
    return jsonb_build_object('ok', true, 'them', v_them, 'sua', v_sua, 'khong', v_khong);

  elsif p_viec = 'bo_sp' then
    delete from sale_ch_sp where chien_dich_id = p_chien_dich
      and barcode in (select jsonb_array_elements_text(coalesce(p_dl->'ds', '[]')));
    get diagnostics n = row_count;
    return jsonb_build_object('ok', true, 'bo', n);

  elsif p_viec = 'chien_dich' then
    if p_dl ? 'trang_thai' and p_dl->>'trang_thai' not in ('dang_chay', 'tam_dung', 'ket_thuc') then
      raise exception 'Trạng thái không hợp lệ';
    end if;
    update sale_ch set
      ten = coalesce(nullif(p_dl->>'ten', ''), ten),
      trang_thai = coalesce(nullif(p_dl->>'trang_thai', ''), trang_thai),
      bat_dau = coalesce(nullif(p_dl->>'bat_dau', '')::date, bat_dau),
      mo_ta = case when p_dl ? 'mo_ta' then nullif(p_dl->>'mo_ta', '') else mo_ta end
    where id = p_chien_dich;
    return jsonb_build_object('ok', true);
  end if;
  raise exception 'Việc không hợp lệ: %', p_viec;
end $$;
grant execute on function chiahang.fn_sale_ch_ql(uuid, text, jsonb, int) to anon, authenticated;

-- ===== 4) BÁO CÁO v2 =====
drop function if exists chiahang.fn_sale_ch_bao_cao(uuid, date, date, text, text, int);

create or replace function chiahang._fn_sale_ch_bc(p_tu date default null, p_den date default null,
  p_ds_ch text[] default null, p_khu_vuc text default null, p_chien_dich int default 1)
returns jsonb language plpgsql stable security definer set search_path = chiahang, public as $$
declare
  c sale_ch%rowtype;
  v_moi date; v_den date; v_tu date; v_n int; v_tu0 date; v_den0 date; v_dau date;
  v_truoc constant int := 30;          -- số ngày trước mốc triển khai dùng để so sánh
  v_ch text[]; v_ma text[]; v_kho text[];
begin
  select * into c from sale_ch where id = p_chien_dich;
  if not found then raise exception 'Không có chiến dịch %', p_chien_dich; end if;
  select max(ngay) into v_moi from ban_hang where ngay between current_date - 10 and current_date;
  v_den := least(coalesce(p_den, v_moi, current_date), current_date);
  v_tu := coalesce(p_tu, c.bat_dau);
  if v_tu > v_den then v_tu := v_den; end if;
  v_n := v_den - v_tu + 1;
  v_den0 := v_tu - 1; v_tu0 := v_tu - v_n;
  v_ch := array(select d.ma_ch from sale_ch_ds d where d.chien_dich_id = p_chien_dich
                  and (p_ds_ch is null or cardinality(p_ds_ch) = 0 or d.ma_ch = any(p_ds_ch))
                  and (coalesce(p_khu_vuc, '') = '' or d.khu_vuc = p_khu_vuc));
  v_ma := array(select barcode from sale_ch_sp where chien_dich_id = p_chien_dich);
  select array(select value from jsonb_each_text(gia_tri)) into v_kho from tham_so where key = 'kho_tong_ma' and pham_vi = 'GLOBAL';
  v_dau := least(v_tu0, coalesce((select min(coalesce(d.bat_dau, c.bat_dau)) from sale_ch_ds d where d.chien_dich_id = p_chien_dich and d.ma_ch = any(v_ch)), c.bat_dau) - v_truoc);

  return (
  with
  b0 as materialized (
    select b.ngay, b.ma_ch, b.barcode, b.so_luong sl, b.so_luong * coalesce(nullif(b.gia_sale, 0), b.gia_ban, 0) dt, (b.barcode = any(v_ma)) la_sale
    from ban_hang b where b.ma_ch = any(v_ch) and b.ngay between v_dau and v_den),
  ky as (select * from b0 where ngay between v_tu and v_den),
  kt as (select * from b0 where ngay between v_tu0 and v_den0),
  tq as (select coalesce(sum(sl), 0) sl, coalesce(sum(dt), 0) dt,
                coalesce(sum(sl) filter (where la_sale), 0) sl_sale, coalesce(sum(dt) filter (where la_sale), 0) dt_sale,
                count(distinct ma_ch) so_ch_ban, count(distinct barcode) filter (where la_sale) so_ma_ban from ky),
  tq0 as (select coalesce(sum(sl), 0) sl, coalesce(sum(dt), 0) dt,
                 coalesce(sum(sl) filter (where la_sale), 0) sl_sale, coalesce(sum(dt) filter (where la_sale), 0) dt_sale,
                 count(distinct ma_ch) so_ch_ban, count(distinct barcode) filter (where la_sale) so_ma_ban from kt),
  theo_ngay as (select g::date ngay, coalesce(sum(k.sl), 0) sl, coalesce(sum(k.dt), 0) dt,
                       coalesce(sum(k.sl) filter (where k.la_sale), 0) sl_sale, coalesce(sum(k.dt) filter (where k.la_sale), 0) dt_sale
                from generate_series(v_tu, v_den, interval '1 day') g left join ky k on k.ngay = g::date group by g),
  ton_ch as (select t.ma_ch, t.barcode, t.ton_hien_tai ton from ton_kho t
             where t.ma_ch = any(v_ch) and t.barcode = any(v_ma) and t.ton_hien_tai > 0),
  kho as (select t.barcode, sum(t.ton_hien_tai) ton from ton_kho t
          where t.ma_ch = any(v_kho) and t.barcode = any(v_ma) and t.ton_hien_tai > 0 group by t.barcode),
  sp_b as (select barcode, sum(sl) sl, sum(dt) dt, count(distinct ma_ch) so_ch from ky where la_sale group by barcode),
  sp_b0 as (select barcode, sum(sl) sl from kt where la_sale group by barcode),
  sp_t as (select barcode, sum(ton) ton, count(*) so_ch_ton from ton_ch group by barcode),
  sp as (select s.barcode, coalesce(p.ma_tham_chieu, s.ma_tham_chieu) mtc, s.ma_me, s.nganh, s.gia_goc, s.gia_sale, p.hinh_url hinh,
                coalesce(a.sl, 0) sl, coalesce(a.dt, 0) dt, coalesce(a.so_ch, 0) so_ch, coalesce(a0.sl, 0) sl_truoc,
                coalesce(t.ton, 0) ton_ch, coalesce(t.so_ch_ton, 0) so_ch_ton, coalesce(k.ton, 0) kho
         from sale_ch_sp s left join san_pham p on p.barcode = s.barcode
         left join sp_b a on a.barcode = s.barcode left join sp_b0 a0 on a0.barcode = s.barcode
         left join sp_t t on t.barcode = s.barcode left join kho k on k.barcode = s.barcode
         where s.chien_dich_id = p_chien_dich and (a.sl > 0 or t.ton > 0 or a0.sl > 0)),
  sp_x as (select sp.*, sum(dt) over (order by dt desc, sl desc, barcode rows unbounded preceding) - dt dt_truoc_do,
                  sum(dt) over () dt_tong from sp),
  sp_h as (select x.barcode, x.mtc, x.ma_me, x.nganh, x.gia_goc, x.gia_sale, x.hinh, x.sl, x.dt, x.so_ch, x.sl_truoc, x.ton_ch, x.so_ch_ton, x.kho,
                  case when x.sl > 0 then case when x.dt_truoc_do < 0.7 * x.dt_tong then 'A' when x.dt_truoc_do < 0.9 * x.dt_tong then 'B' else 'C' end
                       when x.ton_ch > 0 then 'D' else '' end hang from sp_x x),
  ch as (select d.ma_ch, c2.ten, d.khu_vuc kv, coalesce(d.bat_dau, c.bat_dau) bat_dau, d.dt_tb_thang dt_tb_thang
         from sale_ch_ds d join cua_hang c2 on c2.ma_ch = d.ma_ch where d.chien_dich_id = p_chien_dich and d.ma_ch = any(v_ch)),
  ch_a as (select ma_ch, sum(sl) sl, sum(dt) dt, sum(sl) filter (where la_sale) sl_sale, sum(dt) filter (where la_sale) dt_sale,
                  count(distinct barcode) filter (where la_sale) so_ma_ban from ky group by ma_ch),
  ch_b as (select ma_ch, sum(sl) sl, sum(dt) dt, sum(dt) filter (where la_sale) dt_sale from kt group by ma_ch),
  ch_t as (select ma_ch, sum(ton) ton, count(*) so_ma_ton from ton_ch group by ma_ch),
  theo_ch as (select ch.ma_ch, ch.ten, ch.kv, ch.bat_dau,
                     coalesce(a.sl, 0) sl, coalesce(a.dt, 0) dt, coalesce(a.sl_sale, 0) sl_sale, coalesce(a.dt_sale, 0) dt_sale,
                     coalesce(a.so_ma_ban, 0) so_ma_ban, coalesce(b.sl, 0) sl_truoc, coalesce(b.dt, 0) dt_truoc, coalesce(b.dt_sale, 0) dt_sale_truoc,
                     coalesce(t.ton, 0) ton_sale, coalesce(t.so_ma_ton, 0) so_ma_ton
              from ch left join ch_a a on a.ma_ch = ch.ma_ch left join ch_b b on b.ma_ch = ch.ma_ch left join ch_t t on t.ma_ch = ch.ma_ch),
  ts as (select ch.ma_ch, ch.ten, ch.kv, ch.bat_dau, greatest(v_den - ch.bat_dau + 1, 0) n_sau,
                coalesce(sum(b.dt) filter (where b.ngay between ch.bat_dau - v_truoc and ch.bat_dau - 1), 0) dt_truoc,
                coalesce(sum(b.sl) filter (where b.ngay between ch.bat_dau - v_truoc and ch.bat_dau - 1), 0) sl_truoc,
                coalesce(sum(b.dt) filter (where b.la_sale and b.ngay between ch.bat_dau - v_truoc and ch.bat_dau - 1), 0) dt_sale_truoc,
                coalesce(sum(b.sl) filter (where b.la_sale and b.ngay between ch.bat_dau - v_truoc and ch.bat_dau - 1), 0) sl_sale_truoc,
                coalesce(sum(b.dt) filter (where b.ngay between ch.bat_dau and v_den), 0) dt_sau,
                coalesce(sum(b.sl) filter (where b.ngay between ch.bat_dau and v_den), 0) sl_sau,
                coalesce(sum(b.dt) filter (where b.la_sale and b.ngay between ch.bat_dau and v_den), 0) dt_sale_sau,
                coalesce(sum(b.sl) filter (where b.la_sale and b.ngay between ch.bat_dau and v_den), 0) sl_sale_sau
         from ch left join b0 b on b.ma_ch = ch.ma_ch group by ch.ma_ch, ch.ten, ch.kv, ch.bat_dau),
  -- Nhóm đối chứng: các CH / điểm bán đang hoạt động KHÔNG thuộc chiến dịch, cùng mốc ngày bắt đầu chiến dịch
  dc_ch as (select c3.ma_ch from cua_hang c3 where c3.hoat_dong and (c3.ma_ch like 'CH%' or c3.ma_ch like 'DB%')
              and not exists (select 1 from sale_ch_ds d where d.chien_dich_id = p_chien_dich and d.ma_ch = c3.ma_ch)),
  dc as (select (select count(*) from dc_ch) so_ch,
                coalesce(sum(b.so_luong * coalesce(nullif(b.gia_sale, 0), b.gia_ban, 0)) filter (where b.ngay < c.bat_dau), 0) dt_truoc,
                coalesce(sum(b.so_luong * coalesce(nullif(b.gia_sale, 0), b.gia_ban, 0)) filter (where b.ngay >= c.bat_dau), 0) dt_sau,
                coalesce(sum(b.so_luong) filter (where b.ngay < c.bat_dau), 0) sl_truoc,
                coalesce(sum(b.so_luong) filter (where b.ngay >= c.bat_dau), 0) sl_sau,
                v_truoc n_truoc, greatest(v_den - c.bat_dau + 1, 0) n_sau
         from ban_hang b where b.ngay between c.bat_dau - v_truoc and v_den and b.ma_ch in (select ma_ch from dc_ch))
  select jsonb_build_object(
    'tu', v_tu, 'den', v_den, 'so_ngay', v_n, 'tu0', v_tu0, 'den0', v_den0, 'moi', v_moi, 'n_truoc', v_truoc,
    'chien_dich', (select to_jsonb(x) || jsonb_build_object(
        'so_ch', (select count(*) from sale_ch_ds where chien_dich_id = p_chien_dich),
        'so_ma', (select count(*) from sale_ch_sp where chien_dich_id = p_chien_dich)) from sale_ch x where x.id = p_chien_dich),
    'so_ch_chon', cardinality(v_ch),
    'tq', (select to_jsonb(tq) from tq), 'tq0', (select to_jsonb(tq0) from tq0),
    'theo_ngay', coalesce((select jsonb_agg(to_jsonb(x) order by x.ngay) from theo_ngay x), '[]'),
    'theo_sp', coalesce((select jsonb_agg(to_jsonb(x) order by (x.hang = ''), x.hang, x.dt desc, x.sl desc, x.ton_ch desc) from sp_h x), '[]'),
    'theo_ch', coalesce((select jsonb_agg(to_jsonb(x) order by x.dt desc) from theo_ch x), '[]'),
    'truoc_sau', coalesce((select jsonb_agg(to_jsonb(x) order by x.kv, x.ten) from ts x), '[]'),
    'doi_chung', (select to_jsonb(dc) from dc),
    'ds_ch', coalesce((select jsonb_agg(jsonb_build_object('ma_ch', d.ma_ch, 'ten', c4.ten, 'kv', d.khu_vuc) order by d.khu_vuc, c4.ten)
              from sale_ch_ds d join cua_hang c4 on c4.ma_ch = d.ma_ch where d.chien_dich_id = p_chien_dich), '[]')
  ));
end $$;

create or replace function chiahang.fn_sale_ch_bao_cao(p_token uuid, p_tu date default null, p_den date default null,
  p_ds_ch text[] default null, p_khu_vuc text default null, p_chien_dich int default 1)
returns jsonb language plpgsql stable security definer set search_path = chiahang, public as $$
declare u jsonb;
begin
  u := _fn_dt_u(p_token);
  if not coalesce((u->>'ql')::boolean, false) then raise exception 'Chỉ Điều phối / Quản trị xem được báo cáo này'; end if;
  return _fn_sale_ch_bc(p_tu, p_den, p_ds_ch, p_khu_vuc, p_chien_dich);
end $$;
grant execute on function chiahang.fn_sale_ch_bao_cao(uuid, date, date, text[], text, int) to anon, authenticated;
revoke execute on function chiahang._fn_sale_ch_bc(date, date, text[], text, int) from anon, authenticated, public;
revoke execute on function chiahang._fn_sale_ch_ql_doc(int) from anon, authenticated, public;

-- ===== 5) TikTok · Liên hệ (3.186.0): script lấy SĐT ghi bằng PHIÊN ĐĂNG NHẬP của người bấm (Điều phối / Quản trị)
--   thay cho khóa nội bộ — app không cần (và không được) đọc khóa nội bộ nữa (fn_tt_api_cfg vốn không mở cho app).
create or replace function chiahang.fn_tt_luu_sdt_tk(p_token uuid, p_ds jsonb)
returns jsonb language plpgsql security definer set search_path = chiahang, public as $$
declare u jsonb; v_khoa text;
begin
  u := _fn_dt_u(p_token);
  if not coalesce((u->>'ql')::boolean, false) then raise exception 'Chỉ Điều phối / Quản trị'; end if;
  select khoa_noi_bo into v_khoa from tt_api where id = 1;
  return fn_tt_luu_sdt(v_khoa, p_ds);
end $$;
grant execute on function chiahang.fn_tt_luu_sdt_tk(uuid, jsonb) to anon, authenticated;

-- ===== 6) TikTok · Liên hệ v2: lọc + phân trang trên máy chủ (bản cũ cắt cứng 500 đơn mà 1 ngày ~1.400 đơn),
--   thẻ trạng thái, TB / ngày, danh sách đơn THIẾU SĐT cho script tự lấy (không phụ thuộc trang đang mở trên TikTok)
create or replace function chiahang.fn_tt_lienhe(p_token uuid, p_tu date default null, p_den date default null,
  p_tim text default null, p_sdt text default '', p_tt text default '', p_trang int default 0, p_co int default 200)
returns jsonb language plpgsql stable security definer set search_path = chiahang, public as $$
declare u jsonb; v_den date := coalesce(p_den, current_date); v_tu date := coalesce(p_tu, current_date - 6);
  v_tim text := upper(coalesce(nullif(btrim(p_tim), ''), ''));
begin
  u := _fn_dt_u(p_token);
  if not coalesce((u->>'ql')::boolean, false) then raise exception 'Chỉ Điều phối / Quản trị xem được'; end if;
  if v_tu > v_den then v_tu := v_den; end if;
  if v_den - v_tu > 92 then v_tu := v_den - 92; end if;
  return (
  with g as materialized (
    select d.ma_don, d.ngay, d.trang_thai, d.tao_luc, d.tinh, d.phuong, d.tong_tien, d.thanh_toan, d.van_don, d.dvvc, d.kieu_giao,
           d.ten_khach, d.sdt, d.dia_chi_ct, d.sdt_luc
    from tt_don d
    where d.ngay between v_tu and v_den and d.trang_thai <> 'CANCELLED'
      and (v_tim = '' or d.ma_don like '%' || v_tim || '%' or upper(coalesce(d.ten_khach, '')) like '%' || v_tim || '%'
           or coalesce(d.sdt, '') like '%' || v_tim || '%' or upper(coalesce(d.tinh, '')) like '%' || v_tim || '%'
           or upper(coalesce(d.van_don, '')) like '%' || v_tim || '%'
           or exists (select 1 from tt_don_dong dd where dd.ma_don = d.ma_don
                      and (upper(coalesce(dd.seller_sku, '')) like '%' || v_tim || '%' or upper(coalesce(dd.ten_sp, '')) like '%' || v_tim || '%')))),
  l as (select * from g where (coalesce(p_tt, '') = '' or trang_thai = p_tt)
          and (coalesce(p_sdt, '') = '' or (p_sdt = 'co' and sdt is not null) or (p_sdt = 'thieu' and sdt is null))),
  trang as (select * from l order by tao_luc desc nulls last, ma_don offset greatest(p_trang, 0) * p_co limit p_co)
  select jsonb_build_object(
    'tu', v_tu, 'den', v_den, 'so_ngay', v_den - v_tu + 1,
    'tk', (select jsonb_build_object('tong', count(*), 'co_sdt', count(*) filter (where sdt is not null),
             'thieu_sdt', count(*) filter (where sdt is null), 'tien', coalesce(sum(tong_tien), 0),
             'lay_cuoi', max(sdt_luc)) from g),
    'tt', coalesce((select jsonb_agg(jsonb_build_object('tt', trang_thai, 'n', n, 'thieu', thieu) order by n desc)
             from (select trang_thai, count(*) n, count(*) filter (where sdt is null) thieu from g group by trang_thai) x), '[]'),
    'loc', (select jsonb_build_object('n', count(*), 'tien', coalesce(sum(tong_tien), 0), 'co_sdt', count(*) filter (where sdt is not null)) from l),
    'trang', greatest(p_trang, 0),
    'ds', coalesce((select jsonb_agg(to_jsonb(t) || jsonb_build_object('sp', coalesce((select jsonb_agg(jsonb_build_object(
               'ten', dd.ten_sp, 'sku', dd.seller_sku, 'pl', dd.phan_loai, 'sl', dd.so_luong, 'gia', dd.tien_sau_giam)
               order by dd.tien_sau_giam desc) from tt_don_dong dd where dd.ma_don = t.ma_don), '[]'))
             order by t.tao_luc desc nulls last, t.ma_don) from trang t), '[]')
  ));
end $$;
grant execute on function chiahang.fn_tt_lienhe(uuid, date, date, text, text, text, int, int) to anon, authenticated;

-- Danh sách mã đơn THIẾU SĐT (mới nhất trước) cho script lấy SĐT
create or replace function chiahang.fn_tt_lienhe_can_sdt(p_token uuid, p_tu date, p_den date, p_tt text default '', p_max int default 3000)
returns jsonb language plpgsql stable security definer set search_path = chiahang, public as $$
declare u jsonb;
begin
  u := _fn_dt_u(p_token);
  if not coalesce((u->>'ql')::boolean, false) then raise exception 'Chỉ Điều phối / Quản trị'; end if;
  return coalesce((select jsonb_agg(ma_don) from (
    select d.ma_don from tt_don d where d.ngay between p_tu and p_den and d.trang_thai <> 'CANCELLED' and d.sdt is null
      and (coalesce(p_tt, '') = '' or d.trang_thai = p_tt)
    order by d.tao_luc desc nulls last limit least(greatest(p_max, 1), 5000)) x), '[]');
end $$;
grant execute on function chiahang.fn_tt_lienhe_can_sdt(uuid, date, date, text, int) to anon, authenticated;
