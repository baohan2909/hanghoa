-- NEW - 359 (21/12/2026): NGÀY BẮT ĐẦU CHIẾN DỊCH SALE CỬA HÀNG = 08/12/2026 (anh xác nhận 8/12 mới đúng, trước đây lưu 07/12)
--   Ngày bắt đầu chiến dịch (sale_ch.bat_dau) đang là 07/12 → hiện "bắt đầu 07/12/2026" ở đầu màn và là mốc dự phòng khi chọn
--   "Từ ngày triển khai" cho cửa hàng chưa có ngày triển khai riêng (Doanh thu / Sản phẩm / Hồ sơ cửa hàng ra kỳ 07/12 – …).
--   Đợt triển khai sớm nhất của các cửa hàng là 08/12 (5 cửa hàng) — không cửa hàng nào triển khai 07/12.
--   (1) sale_ch.bat_dau 07/12 → 08/12 (nhật ký SQL 357 ghi lại).
--   (2) fn_sale_ch_nap: bỏ ngày cứng '2026-12-07' → lấy ngày bắt đầu của chiến dịch.
-- Đã chạy 21/12/2026.

do $$
declare d text; c text := 'coalesce((r->>''bat_dau'')::date, ''2026-12-07'')';
  m text := 'coalesce((r->>''bat_dau'')::date, (select s.bat_dau from sale_ch s where s.id = p_chien_dich))   /* NEW - 359 */';
  n int;
begin
  perform set_config('chiahang.nguoi', '{"ma":"NS00490","ten":"Claude (SQL) — theo yêu cầu anh Hân"}', true);
  update chiahang.sale_ch set bat_dau = '2026-12-08' where id = 1 and bat_dau = '2026-12-07';

  select pg_get_functiondef('chiahang.fn_sale_ch_nap(text, jsonb, integer)'::regprocedure) into d;
  if position('NEW - 359' in d) = 0 then
    n := (length(d) - length(replace(d, c, ''))) / length(c);
    if n <> 1 then raise exception 'fn_sale_ch_nap: tìm thấy % chỗ cần vá (phải đúng 1)', n; end if;
    execute replace(d, c, m);
  end if;
end $$;

select (select bat_dau from chiahang.sale_ch where id = 1) cd_bat_dau,
  (select min(bat_dau) from chiahang.sale_ch_ds where chien_dich_id = 1) dot_som_nhat,
  position('NEW - 359' in pg_get_functiondef('chiahang.fn_sale_ch_nap(text, jsonb, integer)'::regprocedure)) > 0 da_va_nap,
  (select jsonb_build_object('ai', nguoi_ten, 'truoc', truoc, 'sau', sau) from chiahang.sale_ch_nhat_ky where bang = 'cd' order by luc desc limit 1) nhat_ky;
