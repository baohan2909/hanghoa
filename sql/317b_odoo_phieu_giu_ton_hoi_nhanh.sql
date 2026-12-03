-- =====================================================================================================
-- 317b — PHIẾU ĐANG GIỮ TỒN ĐƯỢC HỎI ODOO TRƯỚC + DÀY HƠN (NEW - 317b, anh duyệt 03/12 15:05 cùng lúc tăng so_lo 2 → 4)
--   Đo 03/12 15:10: hàng chờ hỏi 1.793 phiếu (1.498 phiếu đã xong hỏi lại hằng ngày); 144 phiếu ĐANG GIỮ TỒN phải xếp chung
--   với các phiếu khác → có phiếu 30 phút chưa được hỏi lại → huỷ / xoá trên Odoo mà app trả tồn chậm.
--   Sửa _fn_odoo_pk_chon: phiếu còn giữ tồn (ton_cam_ket giu_cho / cho_xuat / tam_giu / nhap)
--     • hỏi lại sau 4 phút (trước 10 phút)   • xếp ngay sau phiếu đang xác nhận xoá, trước mọi phiếu khác.
--   Thêm: phiếu chưa xong ≤ 3 ngày xếp trước phiếu cũ hơn (trước đây xếp theo "hỏi lâu nhất" → phiếu 1–4 tháng
--   chiếm chỗ, phiếu mới tạo hôm nay chờ > 30 phút — vd DSC20261203-PK05001-DOISALE13-01 huỷ mà Đội 13 vẫn hiện +300).
--   Sức chứa sau khi tăng: 4 lô × 25 = 100 phiếu / phút; ~290 phiếu giữ tồn / 4 phút ≈ 72 phiếu / phút → còn dư cho phiếu khác.
-- =====================================================================================================
do $do$
declare d text;
  o1 text := E'    select g.name, g.uu, p.lay_luc,';
  n1 text := E'    select g.name, g.uu, p.lay_luc, exists (select 1 from ton_cam_ket k where k.name = g.name and k.trang_thai in (''giu_cho'', ''cho_xuat'', ''tam_giu'', ''nhap'')) giu,';
  o2 text := E'when x.tuoi <= interval ''3 days'' then interval ''10 minutes''';
  n2 text := E'when x.giu then interval ''4 minutes'' /* NEW - 317b */ when x.tuoi <= interval ''3 days'' then interval ''10 minutes''';
  o3 text := E'when x.state = ''done'' then 5 else 2 end';
  n3 text := E'when x.state = ''done'' then 5 when x.giu then 1 when x.tuoi <= interval ''3 days'' then 2 else 3 end';
begin
  d := pg_get_functiondef('chiahang._fn_odoo_pk_chon(integer)'::regprocedure);
  if (length(d) - length(replace(d, o1, ''))) / length(o1) <> 1 then raise exception 'mốc 1 không duy nhất'; end if;
  if (length(d) - length(replace(d, o2, ''))) / length(o2) <> 1 then raise exception 'mốc 2 không duy nhất'; end if;
  if (length(d) - length(replace(d, o3, ''))) / length(o3) <> 1 then raise exception 'mốc 3 không duy nhất'; end if;
  execute replace(replace(replace(d, o1, n1), o2, n2), o3, n3);
end $do$;
