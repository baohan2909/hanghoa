-- NEW - 3.210.2 (17/12/2026): LẤY LẠI số đang chia (giữ nháp) của chính mình khi mở màn Chia hàng cửa hàng sale
--   Lý do: số chia lưu trên máy (trình duyệt). Mở máy khác / trình duyệt khác / thẻ khác → máy đó trống, lần gửi đầu sẽ XOÁ nháp trên hệ thống.
--   Nay màn mở ra lấy nháp của mình trên hệ thống GỘP vào máy trước (ô nào máy đã có thì giữ số trên máy), xong mới bắt đầu gửi.
--   Trả: [[kho, ma_ch, barcode, sl], …] — chỉ nháp còn hạn. Chỉ đọc.
create or replace function chiahang.fn_giu_nhap_cua_toi(p_token uuid, p_man text)
returns jsonb language plpgsql stable security definer set search_path = chiahang, public as $$
declare u jsonb;
begin
  u := _fn_dt_u(p_token);
  if not coalesce((u->>'ql')::boolean, false) then raise exception 'Chỉ Điều phối / Quản trị dùng được giữ hàng khi chia'; end if;
  return coalesce((select jsonb_agg(jsonb_build_array(g.kho, g.ma_ch, g.barcode, g.sl) order by g.ma_ch, g.barcode)
    from giu_nhap g where g.man = p_man and g.nguoi = u->>'ma' and g.het_han > now()), '[]'::jsonb);
end $$;
grant execute on function chiahang.fn_giu_nhap_cua_toi(uuid, text) to anon, authenticated;
