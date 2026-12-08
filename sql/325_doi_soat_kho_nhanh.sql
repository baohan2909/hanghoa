-- =====================================================================================================
-- 325 — ĐÃ CHẠY 08/12/2026 — ĐỐI SOÁT KHO ↔ NHANH.VN (NEW - 325, app 3.183.0) — menu KHO & ĐƠN › "Đối soát Kho - Nhanh" (đổi tên từ "Phiếu nhập Nhanh")
--   Anh yêu cầu 08/12/2026: đối soát CẢ 2 chiều, kiểm soát dễ + trực quan:
--     (1) phiếu nhập trên Nhanh ↔ phiếu Odoo (đã làm ở 324)
--     (2) phiếu Odoo điều phối ĐÃ TẠO về kho online nhưng KHO CHƯA XUẤT và Nhanh CŨNG CHƯA NHẬP
--   Nguồn phiếu Odoo = odoo_phieu (+ odoo_phieu_dong từng mã) — đầy đủ hơn dieu_chuyen_kho (đo 20/11→nay: 98/98 phiếu, 30 ngày: 451 vs 164).
--   Kho online = kho_dich trong cấu hình Chia hàng Online (_fn_ol_cfg: KOL05001 nón vải · KOL05002 bảo hiểm + phụ kiện).
--   Ghép phiếu Nhanh ↔ Odoo: ghi chú phiếu Nhanh có mã PDCK… / XKDC… (phiếu xuất) / NKDC… (phiếu nhập Odoo) — đo 4 tuần: ~95% phiếu Odoo đã xuất ghép được.
--   Ngày của phiếu Odoo = ngày kho xuất xong (xk.xong); chưa xuất thì ngày dự kiến (date_planned) → không còn lẫn phiếu cũ do tao_luc là lúc app quét về.
--   fn_dskn_ds(p_token, p_tu, p_den) — CHỈ ĐỌC, 1 lần gọi trả đủ:
--     op   : phiếu Odoo về kho online — ngày trong khoảng xem, CỘNG mọi phiếu CHƯA XUẤT ≤ ngày đến (60 ngày gần nhất, để không sót phiếu treo)
--            {name, xuat (kho xuất), nhan (kho nhận), ngay, tao, xuat_luc, state, tt, ct, sl_yc, sl_xuat, nhanh:[id phiếu Nhanh], sl_nhanh, dong:[[barcode, yêu cầu, xuất, nhập Nhanh]]}
--     nh   : phiếu nhập Nhanh trong khoảng xem {…như 324…, odoo:[PDCK], sl_odoo (Odoo đã xuất các mã đó)}
--     sp   : {barcode: [nhóm hàng, ngành, hình, giá niêm yết, mã]}
--     kho  : {mã kho: tên kho}
--     lay  : lần lấy phiếu nhập Nhanh gần nhất
-- =====================================================================================================
set search_path = chiahang, public;

create or replace function chiahang.fn_dskn_ds(p_token uuid, p_tu date default null, p_den date default null)
returns jsonb language plpgsql stable security definer set search_path = chiahang, public as $$
declare u jsonb; v_den date := coalesce(p_den, current_date); v_tu date := coalesce(p_tu, coalesce(p_den, current_date) - 6);
        v_dich text[]; v_lay jsonb;
begin
  u := _fn_dt_u(p_token);
  if not coalesce((u->>'ql')::boolean, false) then raise exception 'Chỉ Điều phối / Quản trị xem được đối soát Kho - Nhanh'; end if;
  if v_tu > v_den then v_tu := v_den; end if;
  if v_den - v_tu > 92 then v_tu := v_den - 92; end if;
  select array_agg(distinct v) into v_dich from jsonb_each_text(_fn_ol_cfg()->'kho_dich') e(k, v);
  select jsonb_build_object('luc', to_jsonb(a)->'nhap_luc', 'ton_luc', to_jsonb(a)->'ton_luc') into v_lay from nh_api a where a.id = 1;

  return (
  with
  -- ===== phiếu Odoo về kho online =====
  opa as materialized (
    select p.*, (select max((x->>'xong')::timestamptz) from jsonb_array_elements(coalesce(p.xk, '[]')) x where x->>'state' = 'done') xuat_luc
    from odoo_phieu p where p.kho_yeu_cau = any (v_dich) and p.state <> 'cancel'),
  opd as materialized (
    select o.*, coalesce((o.xuat_luc at time zone 'Asia/Ho_Chi_Minh')::date, (o.date_planned at time zone 'Asia/Ho_Chi_Minh')::date, (o.tao_luc at time zone 'Asia/Ho_Chi_Minh')::date) ngay
    from opa o),
  op as materialized (
    select * from opd
    where ngay between v_tu and v_den
       or (coalesce(tt_kho, '') not in ('Đã xuất', 'Một phần') and ngay <= v_den and ngay > v_den - 60)),
  -- mã nhận diện của từng phiếu Odoo: chính nó (PDCK) + phiếu xuất (XKDC) + phiếu nhập (NKDC)
  opm as (select o.name, upper(o.name) m from opd o
          union select o.name, upper(x->>'name') from opd o cross join jsonb_array_elements(coalesce(o.xk, '[]') || coalesce(o.nk, '[]')) x where coalesce(x->>'name', '') <> ''),
  -- ===== phiếu nhập Nhanh (rộng hơn khoảng xem để ghép đủ) =====
  na as materialized (select * from nh_nhap where ngay >= v_tu - 70),
  nam as (select z.id, upper(m[1]) m from na z cross join lateral regexp_matches(upper(coalesce(z.mo_ta, '')), '((?:PDCK|XKDC|NKDC)[0-9]+)', 'g') m
          union select z.id, upper(c) from na z cross join unnest(z.ma_odoo) c),
  khop as materialized (select distinct nam.id, opm.name from nam join opm on opm.m = nam.m),
  nal as materialized (select z.id, s->>'barcode' bc, max(s->>'ma') ma, sum(coalesce((s->>'sl')::int, 0))::int sl
                       from na z cross join jsonb_array_elements(coalesce(z.sp, '[]')) s group by 1, 2),
  -- ===== dòng phiếu Odoo + số Nhanh đã nhập theo từng mã =====
  odl as materialized (select d.name, d.barcode, sum(coalesce(d.nhu_cau, 0))::int yc, sum(coalesce(d.xuat, 0))::int xuat
                       from odoo_phieu_dong d where d.name in (select name from op union select name from khop) and d.barcode is not null group by 1, 2),
  -- phiếu Nhanh ghép NHIỀU phiếu Odoo (nhập gộp): chỉ tính các mã có trong phiếu Odoo đó; ghép 1-1 thì tính cả mã Odoo không có (= nhập dư mã lạ)
  opnh as (select k.name, l.bc, sum(l.sl)::int sl, bool_and(km.n = 1) don from khop k join (select id, count(*) n from khop group by 1) km on km.id = k.id
           join nal l on l.id = k.id group by 1, 2),
  opdong as (select coalesce(d.name, h.name) name, coalesce(d.barcode, h.bc) bc, d.yc, d.xuat, h.sl nh
             from (select * from odl where name in (select name from op)) d
             full join (select * from opnh where name in (select name from op)) h on h.name = d.name and h.bc = d.barcode
             where d.name is not null or coalesce(h.don, false)),
  opj as (select o.name, o.kho_cung_ung, o.kho_yeu_cau, o.ngay, o.date_planned, o.xuat_luc, o.state, o.tt_kho, o.tt_ct, o.ghi_chu,
                 coalesce(o.sl_nhu_cau, (select sum(yc) from odl where odl.name = o.name))::int sl_yc,
                 coalesce(o.sl_xuat, (select sum(xuat) from odl where odl.name = o.name))::int sl_xuat,
                 (select coalesce(jsonb_agg(distinct k.id), '[]') from khop k where k.name = o.name) nhanh,
                 (select sum(z.so_luong) from na z where z.id in (select k.id from khop k where k.name = o.name)) sl_nhanh_phieu,
                 (select sum(x.nh) from opdong x where x.name = o.name) sl_nhanh_ma,
                 (select coalesce(jsonb_agg(jsonb_build_array(x.bc, x.yc, x.xuat, x.nh) order by coalesce(x.yc, 0) desc, x.bc), '[]') from opdong x where x.name = o.name) dong,
                 (select coalesce(jsonb_agg(x->>'name'), '[]') from jsonb_array_elements(coalesce(o.xk, '[]')) x where x->>'state' <> 'cancel') xk
          from op o),
  -- ===== phiếu nhập Nhanh trong khoảng xem (chiều 1) =====
  n as materialized (select * from na where ngay between v_tu and v_den),
  nod as (select k.id, l.barcode, sum(l.xuat)::int sl from khop k join odl l on l.name = k.name where k.id in (select id from n) group by 1, 2),
  ndong as (select coalesce(a.id, b.id) id, coalesce(a.bc, b.barcode) bc, a.ma, coalesce(a.sl, 0) sl, b.sl sl_odoo
            from (select * from nal where id in (select id from n)) a full join nod b on b.id = a.id and b.barcode = a.bc),
  nj as (select n.id, n.ngay, n.tao_luc, n.nguoi, n.mo_ta, n.depot_id, n.kieu, n.so_luong,
                (select coalesce(jsonb_agg(distinct k.name), '[]') from khop k where k.id = n.id) odoo,
                (select case when count(*) > 0 then sum(b.sl) end from nod b where b.id = n.id) sl_odoo,
                (select string_agg(distinct o.tt_kho, ', ') from opa o where o.name in (select k.name from khop k where k.id = n.id)) tt_odoo,
                (select coalesce(jsonb_agg(jsonb_build_array(d.bc, d.ma, d.sl, d.sl_odoo) order by d.sl desc, d.ma), '[]') from ndong d where d.id = n.id) dong
         from n),
  bcs as (select distinct bc from ndong where bc is not null union select distinct bc from opdong where bc is not null)
  select jsonb_build_object(
    'tu', v_tu, 'den', v_den, 'lay', v_lay, 'kho_dich', to_jsonb(v_dich),
    'op', coalesce((select jsonb_agg(jsonb_build_object('name', j.name, 'xuat', j.kho_cung_ung, 'nhan', j.kho_yeu_cau, 'ngay', j.ngay, 'tao', j.date_planned,
              'xuat_luc', j.xuat_luc, 'state', j.state, 'tt', j.tt_kho, 'ct', j.tt_ct, 'ghi', j.ghi_chu, 'sl_yc', j.sl_yc, 'sl_xuat', j.sl_xuat,
              'nhanh', j.nhanh, 'sl_nhanh', coalesce(j.sl_nhanh_ma, j.sl_nhanh_phieu), 'xk', j.xk, 'dong', j.dong)
            order by j.ngay desc, j.name desc) from opj j), '[]'),
    'nh', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'ngay', x.ngay, 'luc', x.tao_luc, 'nguoi', x.nguoi, 'mo_ta', x.mo_ta, 'kho', x.depot_id, 'kieu', x.kieu,
              'sl', x.so_luong, 'odoo', x.odoo, 'sl_odoo', x.sl_odoo, 'tt_odoo', x.tt_odoo, 'dong', x.dong)
            order by x.tao_luc desc nulls last, x.id desc) from nj x), '[]'),
    'sp', coalesce((select jsonb_object_agg(s.barcode, jsonb_build_array(s.nganh_3, s.nganh_1, s.hinh_url, s.gia_niem_yet, s.ma_tham_chieu))
            from san_pham s where s.barcode in (select bc from bcs)), '{}'),
    'kho', coalesce((select jsonb_object_agg(h.ma_ch, h.ten) from cua_hang h
            where h.ma_ch in (select kho_cung_ung from op union select kho_yeu_cau from op)), '{}'))
  );
end $$;

grant execute on function chiahang.fn_dskn_ds(uuid, date, date) to anon, authenticated;
