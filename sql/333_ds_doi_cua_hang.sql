-- =====================================================================================================
-- 333 — BÁO CÁO HÀNG HÓA › ĐỘI SALE: ĐỘI ↔ CỬA HÀNG SALE + GIÁ BÁN TB (NEW - 333, app 3.194.0, 12/12/2026)
--   Anh yêu cầu 12/12/2026: chọn đội xong phải chọn được cửa hàng sale của đội; phân tích hàng hóa có giá bán TB từng sản phẩm.
--   (1) Nhóm 'dsc' (SQL 332): đơn vị đổi từ "cửa hàng" thành "đội|cửa hàng" (vd DOISALE07|CH04003); dòng chưa rõ cửa hàng = "đội|?"
--       → tổng nhóm dsc LUÔN bằng tổng đội sale, và tách được đội × cửa hàng.
--   (2) Phạm vi:  ds:<đội>          = 1 đội, đơn vị con = các cửa hàng đội đã đứng sale (đổi từ nhóm ds sang dsc, số tổng không đổi; tồn vẫn = kho đội)
--                 ds:<đội>:<mã CH>  = 1 đội tại 1 cửa hàng (tồn = kho đội)
--                 ds:ch             = theo cửa hàng sale (đơn vị = cửa hàng)
--                 ds:ch:<mã CH>     = 1 cửa hàng sale, đơn vị con = các đội đã đứng bán ở đó
--   (3) fn_bc_cay: 'dsc' gộp theo cửa hàng; thêm 'dst' = [đội, mã CH, tên CH, số cái, ngày cuối] trong 120 ngày.
--   (4) fn_bc_ban: 'cay' thêm cột doanh số (dt) để app tính GIÁ BÁN TB = doanh số ÷ số lượng cho từng mã.
--   Sau khi sửa: dựng lại xb/bc nguồn 'd' mọi ngày (theo lô ≤ 15 ngày, khóa chiahang.xb_lam).
-- ĐÃ CHẠY 12/12/2026 ~14:45 + dựng lại toàn bộ ngày. Kiểm: tổng dsc = tổng ds từng tháng (T8 6.651 · T9 16.452 · T10 55.220 · T11 67.874 · T12 30.284);
--   dòng chưa rõ cửa hàng: T11 1 cái, T12 2.581 cái (ngày 11/12 — file THÁNG 12 chưa có dòng, tự bù sau). Đội 01: STG Sóc Trăng 3 (T8) → DB Cần Thơ
--   Mậu Thân (T9) → BLU Bạc Liêu 1 (T10) → CMU Cà Mau 2 (T11) → STG Sóc Trăng 2 (T12).
-- =====================================================================================================
set search_path = chiahang, public;

create or replace function pg_temp._thay(p_ham regprocedure, p_cap text[][])
returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_ham); i int; n int;
begin
  for i in 1 .. array_length(p_cap, 1) loop
    n := (length(d) - length(replace(d, p_cap[i][1], ''))) / length(p_cap[i][1]);
    if n <> 1 then raise exception '333: % — chuỗi % khớp % lần', p_ham, i, n; end if;
    d := replace(d, p_cap[i][1], p_cap[i][2]);
  end loop;
  execute d;
end $$;

select pg_temp._thay('chiahang._fn_xb_nap(text, date[])', array[
  [E'      select xb.ngay, xb.luc, ''dsc'', xb.noi, xb.ma, xb.mm, xb.ng0, xb.sl, '''', xb.dt, xb.gia, xb.don from xb_dong xb\n      where p_nguon = ''d'' and xb.nguon = ''d'' and xb.ngay = any(p_ngay) and xb.noi is not null) x),',
   E'      select xb.ngay, xb.luc, ''dsc'', xb.con || ''|'' || coalesce(xb.noi, ''?''), xb.ma, xb.mm, xb.ng0, xb.sl, '''', xb.dt, xb.gia, xb.don from xb_dong xb\n      where p_nguon = ''d'' and xb.nguon = ''d'' and xb.ngay = any(p_ngay)) x),   -- NEW - 333: đơn vị = đội|cửa hàng (? = chưa rõ)']]);

select pg_temp._thay('chiahang._fn_bc_pv(jsonb, text, boolean)', array[
  [E'  elsif a = ''ds'' and b = ''ch'' then\n    v_gf := array[''dsc'']; v_con := array[substr(k, 7)];\n  elsif a = ''ds'' then\n    v_gf := array[''ds'']; v_con := array[b]; v_kho := array[b];\n',
   E'  elsif a = ''ds'' and b = ''ch'' then   -- NEW - 333: 1 cửa hàng sale → các đội đã đứng bán ở đó\n'
   || E'    v_gf := array[''dsc'']; v_cap := ''dsx'';\n'
   || E'    v_con := array(select distinct x.con from bc_d0 x where x.nhom = ''dsc'' and x.ng = ''*'' and split_part(x.con, ''|'', 2) = substr(k, 7));\n'
   || E'  elsif a = ''ds'' and c = '''' then   -- NEW - 333: 1 đội → các cửa hàng đội đã đứng sale (tồn = kho đội)\n'
   || E'    v_gf := array[''dsc'']; v_cap := ''dsx''; v_kho := array[b];\n'
   || E'    v_con := array(select distinct x.con from bc_d0 x where x.nhom = ''dsc'' and x.ng = ''*'' and split_part(x.con, ''|'', 1) = b);\n'
   || E'  elsif a = ''ds'' then   -- NEW - 333: 1 đội tại 1 cửa hàng sale\n'
   || E'    v_gf := array[''dsc'']; v_con := array[b || ''|'' || substr(k, length(''ds:'' || b || '':'') + 1)]; v_kho := array[b];\n']]);

select pg_temp._thay('chiahang._fn_bc_k(text, text, text, text)', array[
  ['when ''dscd'' then ''ds:ch:'' || p_con',
   E'when ''dscd'' then ''ds:ch:'' || split_part(p_con, ''|'', 2)\n    when ''dsx'' then ''ds:'' || split_part(p_con, ''|'', 1) || '':'' || split_part(p_con, ''|'', 2)']]);
select pg_temp._thay('chiahang._fn_bc_kt(text, text, text, text)', array[
  ['when ''dscd'' then ''ds:ch:'' || p_dv', E'when ''dscd'' then ''ds:ch:'' || p_dv\n    when ''dsx'' then ''ds:'' || p_dv']]);
select pg_temp._thay('chiahang._fn_bc_cha(text)', array[
  ['when p_k like ''ds:ch:%'' then ''ds:ch''', E'when p_k like ''ds:ch:%'' then ''ds:ch''\n    when p_k like ''ds:%:%'' then ''ds:'' || split_part(p_k, '':'', 2)']]);
select pg_temp._thay('chiahang._fn_bc_ten(text)', array[
  ['ltrim(substr(p_k, 7), ''?''))',
   E'case when substr(p_k, 7) = ''?'' then ''Chưa rõ cửa hàng'' else ltrim(substr(p_k, 7), ''?'') end)\n'
   || E'    when p_k like ''ds:%:%'' then coalesce((select h.ten from cua_hang h where h.ma_ch = split_part(p_k, '':'', 3)),\n'
   || E'      case when split_part(p_k, '':'', 3) = ''?'' then ''Chưa rõ cửa hàng'' else ltrim(split_part(p_k, '':'', 3), ''?'') end)']]);

select pg_temp._thay('chiahang.fn_bc_cay(uuid)', array[
  ['coalesce(h.ten, ltrim(z.con, ''?''))', 'coalesce(h.ten, case when z.con = ''?'' then ''Chưa rõ cửa hàng'' else ltrim(z.con, ''?'') end)'],
  [E'      from (select d.con, sum(d.sl) sl from bc_d0 d where d.nhom = ''dsc'' and d.ng = ''*'' and d.ngay > v_hn - 120 group by 1 having sum(d.sl) > 0) z\n      left join cua_hang h on h.ma_ch = z.con) end,\n',
   E'      from (select split_part(d.con, ''|'', 2) con, sum(d.sl) sl from bc_d0 d where d.nhom = ''dsc'' and d.ng = ''*'' and d.ngay > v_hn - 120 group by 1 having sum(d.sl) > 0) z\n'
   || E'      left join cua_hang h on h.ma_ch = z.con) end,\n'
   || E'    ''dst'', case when not v_ch then (   -- NEW - 333: đội → cửa hàng sale đã đứng bán (120 ngày) [đội, mã CH, tên CH, số cái, ngày cuối]\n'
   || E'      select coalesce(jsonb_agg(jsonb_build_array(z.doi, z.ch, coalesce(h.ten, case when z.ch = ''?'' then ''Chưa rõ cửa hàng'' else ltrim(z.ch, ''?'') end), z.sl, z.cuoi)\n'
   || E'        order by z.doi, z.cuoi desc, z.sl desc), ''[]'')\n'
   || E'      from (select split_part(d.con, ''|'', 1) doi, split_part(d.con, ''|'', 2) ch, sum(d.sl) sl, max(d.ngay) cuoi from bc_d0 d\n'
   || E'            where d.nhom = ''dsc'' and d.ng = ''*'' and d.ngay > v_hn - 120 group by 1, 2 having sum(d.sl) > 0) z\n'
   || E'      left join cua_hang h on h.ma_ch = z.ch) end,\n']]);

select pg_temp._thay('chiahang.fn_bc_ban(uuid, jsonb)', array[
  [E'jsonb_build_array(z.mm, z.g, z.sl, z.sl0)) from (\n              select a.mm, a.g, round(coalesce(sum(a.sl) filter (where a.ky), 0)) sl, round(coalesce(sum(a.sl) filter (where not a.ky), 0)) sl0\n',
   E'jsonb_build_array(z.mm, z.g, z.sl, z.sl0, z.dt)) from (   -- NEW - 333: + doanh số để tính giá bán TB\n              select a.mm, a.g, round(coalesce(sum(a.sl) filter (where a.ky), 0)) sl, round(coalesce(sum(a.sl) filter (where not a.ky), 0)) sl0,\n                round(coalesce(sum(a.dt) filter (where a.ky), 0)) dt\n']]);

select 'ok' kq;
