-- =====================================================================================================
-- 332 — BÁO CÁO HÀNG HÓA › ĐỘI SALE › THEO CỬA HÀNG SALE (NEW - 332, app 3.193.0, 12/12/2026)
--   Anh yêu cầu 12/12/2026: trong Đội sale chọn được "cửa hàng sale" — mỗi đội đi sale lớn ở 1 cửa hàng nào đó,
--   1 đội có thể qua nhiều nơi. Sheet DATA (file DỰ ÁN SẢN PHẨM - PHÂN TÍCH + file THÁNG n): dòng của đội sale có
--   cột K "TÊN ĐỘI" = tên cửa hàng nơi đội đứng sale (vd Đội SALE 01 → STG Sóc Trăng 2).
--   Làm:
--     (1) ban_hang_doi_sale.noi_ban = cột K (Apps Script APP HÀNG HÓA gửi lên, bản GAS v3.30.0). xb_dong.noi = mã cửa hàng.
--     (2) _fn_ds_noi(tên) → mã cửa hàng theo tên trong cua_hang; tên không khớp giữ "?<tên>" để vẫn thấy, không mất số.
--     (3) _fn_xb_nap nguồn 'd': ghi noi vào xb_dong; dựng thêm bản sao nhóm 'dsc' (con = cửa hàng sale) trong bc_d1 / bc_d0.
--         Nhóm 'dsc' KHÔNG nằm trong phạm vi Toàn hệ thống / Đội sale → không cộng trùng số.
--     (4) Phạm vi mới: 'ds:ch' (Theo cửa hàng sale, đơn vị = từng cửa hàng) và 'ds:ch:<mã CH>'; giá theo giá sale (khớp 'ds:%' của SQL 331).
--         Tồn: phạm vi này không có kho riêng (hàng nằm ở kho đội) → để trống.
--     (5) fn_bc_cay trả thêm 'dsc' = cửa hàng có đội sale bán trong 120 ngày [mã, tên, số cái].
--   Sửa hàm bằng cách thay chuỗi trên định nghĩa đang chạy — mỗi chuỗi phải khớp đúng 1 lần, không thì dừng cả lệnh.
-- ĐÃ CHẠY 12/12/2026 13:1x. Apps Script APP HÀNG HÓA lên v3.33.0 (gửi cột K ở 4 chỗ dựng dòng bán; postBan_ bỏ trường này khỏi dòng cửa hàng),
--   chạy napLaiBanDoiSale 2 lượt → XONG (94.111 dòng tháng 8 – 12). Dựng lại xb/bc nguồn 'd' toàn bộ ngày (theo lô ≤ 15 ngày, khóa chiahang.xb_lam).
--   Kiểm: số cái nhóm dsc = nhóm ds từng tháng: T8 6.651 · T9 16.452 · T10 55.220 · T11 67.873 / 67.874 · T12 27.611 / 30.192
--   (thiếu = ngày 11/12 chưa có trong file THÁNG 12, sẽ tự bù khi file tháng có dòng); 0 tên cửa hàng không khớp; 46 cửa hàng có đội đứng bán T11.
-- =====================================================================================================
set search_path = chiahang, public;

alter table chiahang.ban_hang_doi_sale add column if not exists noi_ban text;
alter table chiahang.xb_dong add column if not exists noi text;

create or replace function chiahang._fn_ds_noi(p text) returns text language sql stable set search_path = chiahang, public as $$
  select case when nullif(btrim(p), '') is null then null
    else coalesce((select h.ma_ch from cua_hang h where upper(btrim(h.ten)) = upper(btrim(p)) order by (h.ma_ch ~ '^(CH|DB)') desc, h.ma_ch limit 1),
                  '?' || btrim(p)) end
$$;

create or replace function pg_temp._thay(p_ham regprocedure, p_cap text[][])
returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_ham); i int; n int;
begin
  for i in 1 .. array_length(p_cap, 1) loop
    n := (length(d) - length(replace(d, p_cap[i][1], ''))) / length(p_cap[i][1]);
    if n <> 1 then raise exception '332: % — chuỗi % khớp % lần', p_ham, i, n; end if;
    d := replace(d, p_cap[i][1], p_cap[i][2]);
  end loop;
  execute d;
end $$;

select pg_temp._thay('chiahang._fn_xb_nap(text, date[])', array[
  [E'\n      from ban_hang_doi_sale b where b.ngay = any(p_ngay) and coalesce(b.so_luong, 0) <> 0),',
   E', _fn_ds_noi(b.noi_ban) noi   -- NEW - 332: cửa hàng nơi đội đứng sale\n      from ban_hang_doi_sale b where b.ngay = any(p_ngay) and coalesce(b.so_luong, 0) <> 0),'],
  [E'insert into xb_dong (id, nguon, ngay, luc, nhom, con, ma, mm, ng0, sl, kv, dt, gia, don)\n      select r.id, ''d'', r.ngay, r.luc, r.nhom, r.con, r.ma, r.mm, r.ng0, r.sl, r.kv, r.gia * r.sl, round(r.gia)::int, r.don from r',
   E'insert into xb_dong (id, nguon, ngay, luc, nhom, con, ma, mm, ng0, sl, kv, dt, gia, don, noi)\n      select r.id, ''d'', r.ngay, r.luc, r.nhom, r.con, r.ma, r.mm, r.ng0, r.sl, r.kv, r.gia * r.sl, round(r.gia)::int, r.don, r.noi from r'],
  [E'don = excluded.don returning 1)\n    insert into xb_sp (mm, k, km) select distinct r.mm, _fn_tt_kd(r.mm), _fn_tt_kd(r.mm) from r on conflict (mm) do nothing;\n  elsif p_nguon = ''n'' then',
   E'don = excluded.don, noi = excluded.noi returning 1)\n    insert into xb_sp (mm, k, km) select distinct r.mm, _fn_tt_kd(r.mm), _fn_tt_kd(r.mm) from r on conflict (mm) do nothing;\n  elsif p_nguon = ''n'' then'],
  [E'    select x.*, upper(regexp_replace(x.ma, ''^NS[0-9]{3}'', '''', ''i'')) mact from xb_dong x where x.nguon = p_nguon and x.ngay = any(p_ngay)),',
   E'    select x.*, upper(regexp_replace(x.ma, ''^NS[0-9]{3}'', '''', ''i'')) mact from (\n'
   || E'      select xb.ngay, xb.luc, xb.nhom, xb.con, xb.ma, xb.mm, xb.ng0, xb.sl, xb.kv, xb.dt, xb.gia, xb.don from xb_dong xb where xb.nguon = p_nguon and xb.ngay = any(p_ngay)\n'
   || E'      union all   -- NEW - 332: bản sao dòng đội sale theo cửa hàng sale (nhóm dsc, đơn vị = cửa hàng nơi đội đứng bán) — không nằm trong phạm vi tổng\n'
   || E'      select xb.ngay, xb.luc, ''dsc'', xb.noi, xb.ma, xb.mm, xb.ng0, xb.sl, '''', xb.dt, xb.gia, xb.don from xb_dong xb\n'
   || E'      where p_nguon = ''d'' and xb.nguon = ''d'' and xb.ngay = any(p_ngay) and xb.noi is not null) x),']]);

select pg_temp._thay('chiahang._fn_bc_ng(text[])', array[
  ['when g = ''ds'' then ''d''', 'when g in (''ds'', ''dsc'') then ''d'''],
  ['or g = ''ds'' or', 'or g in (''ds'', ''dsc'') or']]);
select pg_temp._thay('chiahang._fn_bc_dau(text[])', array[
  ['when g = ''ds'' then ''d''', 'when g in (''ds'', ''dsc'') then ''d''']]);
select pg_temp._thay('chiahang._fn_bc_k(text, text, text, text)', array[
  ['when ''dsd'' then ''ds:'' || p_con', E'when ''dsd'' then ''ds:'' || p_con\n    when ''dscd'' then ''ds:ch:'' || p_con']]);
select pg_temp._thay('chiahang._fn_bc_kt(text, text, text, text)', array[
  ['when ''dsd'' then ''ds:'' || p_dv', E'when ''dsd'' then ''ds:'' || p_dv\n    when ''dscd'' then ''ds:ch:'' || p_dv']]);
select pg_temp._thay('chiahang._fn_bc_cha(text)', array[
  ['when p_k like ''ds:%'' then ''ds''', E'when p_k like ''ds:ch:%'' then ''ds:ch''\n    when p_k like ''ds:%'' then ''ds''']]);
select pg_temp._thay('chiahang._fn_bc_ten(text)', array[
  ['    when p_k like ''ds:%'' then coalesce(',
   E'    when p_k = ''ds:ch'' then ''Theo cửa hàng sale''\n'
   || E'    when p_k like ''ds:ch:%'' then coalesce((select h.ten from cua_hang h where h.ma_ch = substr(p_k, 7)), ltrim(substr(p_k, 7), ''?''))\n'
   || '    when p_k like ''ds:%'' then coalesce(']]);
select pg_temp._thay('chiahang._fn_bc_pv(jsonb, text, boolean)', array[
  [E'  elsif a = ''ds'' then\n',
   E'  elsif a = ''ds'' and b = ''ch'' and c = '''' then   -- NEW - 332: đội sale theo cửa hàng sale\n'
   || E'    v_gf := array[''dsc'']; v_cap := ''dscd'';\n'
   || E'  elsif a = ''ds'' and b = ''ch'' then\n'
   || E'    v_gf := array[''dsc'']; v_con := array[substr(k, 7)];\n'
   || E'  elsif a = ''ds'' then\n']]);
select pg_temp._thay('chiahang.fn_bc_cay(uuid)', array[
  [E'    ''kho'', case when not v_ch then (',
   E'    ''dsc'', case when not v_ch then (   -- NEW - 332: cửa hàng có đội sale đứng bán trong 120 ngày\n'
   || E'      select coalesce(jsonb_agg(jsonb_build_array(z.con, coalesce(h.ten, ltrim(z.con, ''?'')), z.sl) order by z.sl desc), ''[]'')\n'
   || E'      from (select d.con, sum(d.sl) sl from bc_d0 d where d.nhom = ''dsc'' and d.ng = ''*'' and d.ngay > v_hn - 120 group by 1 having sum(d.sl) > 0) z\n'
   || E'      left join cua_hang h on h.ma_ch = z.con) end,\n'
   || E'    ''kho'', case when not v_ch then (']]);

select 'ok' kq;
