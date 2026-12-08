-- =====================================================================================================
-- 324 — PHIẾU NHẬP NHANH.VN (NEW - 324, app 3.181.0) — menu Online › thẻ "Phiếu nhập Nhanh.vn" — ĐÃ CHẠY 08/12/2026
--   Anh yêu cầu 08/12/2026: xem kho có vừa nhập phiếu nào vào Nhanh.vn không, nhập những gì; bấm phiếu ra chi tiết mã + số lượng.
--   Nguồn: bảng nh_nhap (Edge Function 'nhanh' đã tự lấy phiếu nhập kho Nhanh, type 1, cùng lượt lấy tồn ~20 phút/lần).
--   fn_nh_nhap_ds(p_token, p_tu, p_den) → 1 lần gọi trả đủ:
--     ds    : phiếu nhập trong khoảng ngày (mới nhất trước) — kèm từng dòng mã [barcode, mã, SL nhập, SL Odoo xuất]
--     sp    : {barcode: [nhóm hàng, ngành, hình, giá niêm yết]}
--     chua  : phiếu Odoo ĐÃ XUẤT về kho online (KOL…) trong khoảng ngày mà CHƯA thấy phiếu nhập Nhanh nào
--     lay   : lần lấy phiếu nhập gần nhất
--   Đối chiếu Odoo: ghi chú phiếu Nhanh có mã PDCK… hoặc XKDC… → tra ra phiếu PDCK → số đã xuất từng mã (dieu_chuyen_kho).
--   Chỉ ĐỌC, không ghi gì. Không đổi lịch chạy.
-- =====================================================================================================
set search_path = chiahang, public;

create or replace function chiahang.fn_nh_nhap_ds(p_token uuid, p_tu date default null, p_den date default null)
returns jsonb language plpgsql stable security definer set search_path = chiahang, public as $$
declare u jsonb; v_den date := coalesce(p_den, current_date); v_tu date := coalesce(p_tu, coalesce(p_den, current_date) - 6);
        v_dich text[]; v_lay jsonb;
begin
  u := _fn_dt_u(p_token);
  if not coalesce((u->>'ql')::boolean, false) then raise exception 'Chỉ Điều phối / Quản trị xem được phiếu nhập Nhanh.vn'; end if;
  if v_tu > v_den then v_tu := v_den; end if;
  if v_den - v_tu > 92 then v_tu := v_den - 92; end if;   -- tối đa ~3 tháng mỗi lần xem
  select array_agg(distinct v) into v_dich from jsonb_each_text(_fn_ol_cfg()->'kho_dich') e(k, v);
  select jsonb_build_object('luc', to_jsonb(a)->'nhap_luc', 'kq', to_jsonb(a)->'nhap_kq', 'ton_luc', to_jsonb(a)->'ton_luc') into v_lay from nh_api a where a.id = 1;

  return (
  with
  -- phiếu nhập Nhanh: trong khoảng xem (n) và rộng hơn để biết phiếu Odoo nào đã được nhập (na)
  na as materialized (select n.id, n.ngay, n.ma_odoo, n.mo_ta, n.sp from nh_nhap n where n.ngay >= v_tu - 1),
  n  as materialized (select * from nh_nhap where ngay between v_tu and v_den),
  -- mã XKDC trong ghi chú → phiếu PDCK (odoo_phieu.xk)
  nx as (select z.id, m[1] xk from na z cross join lateral regexp_matches(upper(coalesce(z.mo_ta, '')), '(XKDC[0-9]+)', 'g') m),
  xkp as materialized (select x->>'name' xk, p.name pdck from odoo_phieu p cross join jsonb_array_elements(coalesce(p.xk, '[]')) x
                       where x->>'name' in (select xk from nx)),
  np as materialized (select z.id, unnest(z.ma_odoo) pdck from na z where cardinality(z.ma_odoo) > 0
                      union select nx.id, xkp.pdck from nx join xkp on xkp.xk = nx.xk),
  -- số Odoo đã xuất theo từng mã của các phiếu PDCK gắn với phiếu nhập đang xem
  dck as materialized (select d.ma_phieu, d.barcode, sum(coalesce(d.sl_da_xuat, 0))::int sl
                       from dieu_chuyen_kho d where d.ma_phieu in (select pdck from np where id in (select id from n)) and d.barcode is not null
                       group by 1, 2),
  od as (select np.id, dck.barcode, sum(dck.sl)::int sl from np join dck on dck.ma_phieu = np.pdck where np.id in (select id from n) group by 1, 2),
  nl as (select n.id, s->>'barcode' bc, max(s->>'ma') ma, sum(coalesce((s->>'sl')::int, 0))::int sl
         from n cross join jsonb_array_elements(coalesce(n.sp, '[]')) s group by 1, 2),
  dong as (select coalesce(nl.id, od.id) id, coalesce(nl.bc, od.barcode) bc, nl.ma, coalesce(nl.sl, 0) sl, od.sl sl_odoo
           from nl full join od on od.id = nl.id and od.barcode = nl.bc),
  ph as (select n.id, n.ngay, n.tao_luc, n.nguoi, n.mo_ta, n.depot_id, n.kieu, n.so_luong,
                (select coalesce(jsonb_agg(distinct np.pdck), '[]') from np where np.id = n.id) odoo,
                (select coalesce(jsonb_agg(distinct nx.xk), '[]') from nx where nx.id = n.id) xk,
                (select case when count(od.*) > 0 then sum(od.sl) end from od where od.id = n.id) sl_odoo,
                (select string_agg(distinct d.trang_thai, ', ') from dieu_chuyen_kho d where d.ma_phieu in (select np.pdck from np where np.id = n.id)) tt_odoo,
                (select coalesce(jsonb_agg(jsonb_build_array(d.bc, d.ma, d.sl, d.sl_odoo) order by d.sl desc, d.ma), '[]') from dong d where d.id = n.id) dong
         from n),
  -- phiếu Odoo đã xuất về kho online mà chưa có phiếu nhập Nhanh nào
  ox as (select d.ma_phieu, max(d.ma_ch) den, max(d.ten_kho_nguon) nguon, max(d.ngay_xuat) ngay_xuat, max(d.trang_thai) tt,
                sum(coalesce(d.sl_da_xuat, 0))::int sl, count(distinct d.barcode)::int so_ma
         from dieu_chuyen_kho d
         where d.ma_ch = any (v_dich) and d.trang_thai in ('Đã xuất', 'Một phần') and d.ngay_xuat between v_tu and v_den
           and coalesce(d.trang_thai_chi_tiet, '') not in ('Bị hủy', 'Bị từ chối')
         group by 1),
  oxk as (select p.name pdck, x->>'name' xk from odoo_phieu p cross join jsonb_array_elements(coalesce(p.xk, '[]')) x where p.name in (select ma_phieu from ox)),
  chua as (select ox.* from ox
           where not exists (select 1 from na z where ox.ma_phieu = any (z.ma_odoo))
             and not exists (select 1 from oxk join na z on upper(coalesce(z.mo_ta, '')) like '%' || upper(oxk.xk) || '%' where oxk.pdck = ox.ma_phieu)),
  bcs as (select distinct bc from dong where bc is not null)
  select jsonb_build_object(
    'tu', v_tu, 'den', v_den, 'lay', v_lay,
    'ds', coalesce((select jsonb_agg(jsonb_build_object('id', ph.id, 'ngay', ph.ngay, 'luc', ph.tao_luc, 'nguoi', ph.nguoi, 'mo_ta', ph.mo_ta,
                      'kho', ph.depot_id, 'kieu', ph.kieu, 'sl', ph.so_luong, 'odoo', ph.odoo, 'xk', ph.xk, 'sl_odoo', ph.sl_odoo, 'tt_odoo', ph.tt_odoo, 'dong', ph.dong)
                    order by ph.tao_luc desc nulls last, ph.id desc) from ph), '[]'),
    'sp', coalesce((select jsonb_object_agg(s.barcode, jsonb_build_array(s.nganh_3, s.nganh_1, s.hinh_url, s.gia_niem_yet, s.ma_tham_chieu))
                    from san_pham s where s.barcode in (select bc from bcs)), '{}'),
    'chua', coalesce((select jsonb_agg(jsonb_build_object('pdck', c.ma_phieu, 'den', c.den, 'nguon', c.nguon, 'ngay_xuat', c.ngay_xuat, 'tt', c.tt,
                      'sl', c.sl, 'so_ma', c.so_ma) order by c.ngay_xuat desc, c.ma_phieu desc) from chua c), '[]'))
  );
end $$;

grant execute on function chiahang.fn_nh_nhap_ds(uuid, date, date) to anon, authenticated;
