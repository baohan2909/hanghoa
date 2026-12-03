-- =====================================================================================================
-- 317 — PHIẾU XOÁ THẲNG TRÊN ODOO → APP TRẢ LẠI TỒN NHANH (NEW - 317, anh yêu cầu 03/12: huỷ / xoá phải trả tồn ngay)
--   Đo 03/12: phiếu huỷ trên Odoo đã trả tồn ngay lúc app hỏi thấy (HOAN cùng phút). Phiếu XOÁ thì chậm:
--     • phải 2 lần hỏi liền không thấy — lần hỏi kế tiếp cách 10 phút (phiếu ≤ 3 ngày)
--     • VÀ báo cáo Sheet mất phiếu ≥ 30 phút — chưa đủ 30 phút thì bỏ qua; tới lần hỏi thứ 3 mà vẫn chưa đủ
--       thì phiếu thôi không được hỏi nữa → hàng giữ KẸT luôn.
--   Sửa:
--     1. _fn_odoo_da_xoa: bỏ điều kiện "Sheet mất ≥ 30 phút".
--     2. An toàn bù lại: phải 3 lần hỏi LIỀN (mỗi lần cách ≥ 50 giây, Odoo trả "success" + có danh sách) đều không có phiếu
--        mới coi là xoá (trước 2 lần). Lỗi API / hết giờ KHÔNG tính. Thấy lại 1 lần là đếm lại từ đầu.
--     3. _fn_odoo_pk_chon: phiếu vừa bị "không thấy" → hỏi lại ngay phút sau (ưu tiên đầu hàng), không chờ 10 phút.
--   Kết quả: xoá trên Odoo → app trả tồn khoảng 2 phút sau lần hỏi đầu tiên không thấy (lần hỏi đầu: tối đa 10 phút).
--   KHÔNG đổi tham số quét của anh (lo 25, so_lo 2, chu kỳ 10 phút).
-- =====================================================================================================
create or replace function chiahang._fn_odoo_da_xoa(p_name text) returns jsonb
language plpgsql security definer set search_path to chiahang, public as $$
declare v_dck int := 0; v_tra int := 0; v_don int := 0;
begin
  if nullif(btrim(coalesce(p_name, '')), '') is null then return jsonb_build_object('bo_qua', 'khong_ten'); end if;
  -- NEW - 317: bỏ chờ Sheet 30 phút (đã làm kẹt hàng giữ) — 3 lần API success liền không thấy là đủ
  update odoo_phieu set state = 'cancel', tt_ct = 'Đã xoá', doi_luc = now()
  where name = p_name and coalesce(tt_ct, '') <> 'Đã xoá';
  delete from dieu_chuyen_kho where ma_phieu = p_name;
  get diagnostics v_dck = row_count;
  v_tra := _fn_ton_tra(p_name, 'Odoo đã xoá phiếu (làm thẳng trên Odoo) — app tự trả lại hàng đang giữ', 'he_thong');
  with u as (
    update odoo_don set odoo_ct = 'Đã xoá', odoo_thay_luc = coalesce(odoo_thay_luc, now()), odoo_tt_luc = now()
    where name = p_name and trang_thai = 'thanh_cong' and coalesce(odoo_ct, '') <> 'Đã xoá'
    returning id, odoo_tt)
  insert into odoo_su_kien (don_id, loai, noi_dung, du_lieu, nguoi)
  select u.id, 'odoo_tt', 'Odoo không còn phiếu này (đã xoá thẳng trên Odoo) — app bỏ theo: không tính đang về, trả lại hàng giữ',
         jsonb_build_object('tt', u.odoo_tt, 'ct', 'Đã xoá', 'dong_dck_bo', v_dck, 'dong_tra_giu', v_tra), 'he_thong'
  from u;
  get diagnostics v_don = row_count;
  return jsonb_build_object('ok', true, 'dck', v_dck, 'tra_giu', v_tra, 'don', v_don);
end $$;
revoke all on function chiahang._fn_odoo_da_xoa(text) from public, anon, authenticated;

do $do$
declare d text;
  o1 text := E'    where (x.lay_luc is null)\n';
  n1 text := E'    where (x.lay_luc is null)\n'
          || E'       -- NEW - 317: vừa "không thấy" 1 lần -> hỏi lại ngay phút sau để xác nhận xoá, trả tồn sớm\n'
          || E'       or (x.khong_thay between 1 and 2 and coalesce(x.tt_kho, '''') <> ''Đã nhận'' and coalesce(x.state, '''') not in (''done'', ''cancel'') and x.lay_luc < now() - interval ''50 seconds'')\n';
  o2 text := E'    order by case when x.lay_luc is null then x.uu when x.state = ''done'' then 5 else 2 end';
  n2 text := E'    order by case when x.khong_thay between 1 and 2 and coalesce(x.state, '''') not in (''done'', ''cancel'') then -1 when x.lay_luc is null then x.uu when x.state = ''done'' then 5 else 2 end';
begin
  d := pg_get_functiondef('chiahang._fn_odoo_pk_chon(integer)'::regprocedure);
  if (length(d) - length(replace(d, o1, ''))) / length(o1) <> 1 then raise exception '_fn_odoo_pk_chon: mốc 1 không duy nhất'; end if;
  if (length(d) - length(replace(d, o2, ''))) / length(o2) <> 1 then raise exception '_fn_odoo_pk_chon: mốc 2 không duy nhất'; end if;
  execute replace(replace(d, o1, n1), o2, n2);
end $do$;

do $do$
declare d text;
  o3 text := E'where op.name in (select jsonb_array_elements_text(v_thay)) and op.khong_thay >= 2;';
  n3 text := E'where op.name in (select jsonb_array_elements_text(v_thay)) and op.khong_thay >= 3;   -- NEW - 317: 3 lần liền (bỏ chờ Sheet 30 phút)';
begin
  d := pg_get_functiondef('chiahang._fn_odoo_pk_xu_ly(bigint)'::regprocedure);
  if (length(d) - length(replace(d, o3, ''))) / length(o3) <> 1 then raise exception '_fn_odoo_pk_xu_ly: mốc không duy nhất'; end if;
  execute replace(d, o3, n3);
end $do$;
