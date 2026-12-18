-- 354 · 18/12/2026 — thêm cột THÀNH TIỀN (cột I sheet bán: đã trừ giảm giá, hàng tặng = 0). GAS SyncHangHoa v3.34.0 gửi lên.
alter table chiahang.ban_hang add column if not exists thanh_tien numeric;
alter table chiahang.ban_hang_doi_sale add column if not exists thanh_tien numeric;
notify pgrst, 'reload schema';

-- 355 · 18/12/2026 — báo cáo Sale cửa hàng tính doanh thu theo THÀNH TIỀN (khớp file CHIẾN DỊCH SALE CH).
-- Thay biểu thức doanh thu trong 7 hàm; dòng chưa có thành tiền thì tạm lấy số lượng × giá như cũ.
do $do$
declare f text; n int; fn text; cu text := 'b.so_luong * coalesce(nullif(b.gia_sale, 0), b.gia_ban, 0)';
  moi text := 'coalesce(b.thanh_tien, b.so_luong * coalesce(nullif(b.gia_sale, 0), b.gia_ban, 0)) /* NEW - 355: thành tiền */';
begin
  foreach fn in array array['_fn_sale_ch_bc', '_fn_sale_ch_bc_dt', '_fn_sale_ch_bc_hq', '_fn_sale_ch_bc_sp', '_fn_sale_ch_bc_sp_ct', '_fn_sale_ch_ch', '_fn_sale_ch_xb'] loop
    select pg_get_functiondef(p.oid) into f from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'chiahang' and p.proname = fn;
    if position('NEW - 355' in f) > 0 then continue; end if;
    n := (length(f) - length(replace(f, cu, ''))) / length(cu);
    if n = 0 then raise exception 'Khong thay bieu thuc doanh thu trong %', fn; end if;
    execute replace(f, cu, moi);
  end loop;
end $do$;
-- Dữ liệu (đã chạy trực tiếp, có sao lưu ở ban_hang_sao_luu): đồng bộ lại 01–17/12 theo file THÁNG 12 (353),
-- xoá 37 dòng không còn trong file, khôi phục 65 dòng của 2 điểm bán đã đóng (DB01004, DB06013) kèm thành tiền,
-- sửa 3 dòng trùng bị tách lô khi nạp lại.
