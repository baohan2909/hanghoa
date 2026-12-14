-- =====================================================================================================
-- 335 — SALE CỬA HÀNG: HỒ SƠ 1 CỬA HÀNG (NEW - 335, app 3.196.0, 14/12/2026)
--   Anh: "khi click vào 1 cửa hàng, sẽ hiện full thông tin của cửa hàng đó, chi tiết hàng bán… tất cả các thông tin và có các bộ lọc phù hợp".
--   fn_sale_ch_ch(token, mã CH, từ, đến) → 1 gói dữ liệu cho hộp Hồ sơ cửa hàng:
--     ch    : thông tin CH (khu vực, nhóm sale, ngày triển khai, DT TB tháng theo file, cụm)
--     dong  : TỪNG DÒNG BÁN trong kỳ (ngày, giờ, số đơn, barcode, SL, giá, tiền) — app tự cộng theo lọc Hàng / Ngành
--     sp    : mọi mã có trong dòng bán kỳ này / kỳ trước + mã sale còn tồn tại CH: mã, mẫu, ngành, sale?, giá niêm yết,
--             giá sale chiến dịch, ảnh, tồn tại CH, SL / tiền kỳ trước (cùng số ngày), ngày bán gần nhất
--     ts    : trước / sau triển khai của riêng CH (30 ngày trước mốc → từ mốc đến hết kỳ), toàn bộ hàng + hàng sale
--     ve    : hàng sale điều chuyển về CH từ 7 ngày trước khi chiến dịch bắt đầu (phiếu, ngày, kho nguồn, nhu cầu / xuất / nhập, trạng thái)
--     xh    : xếp hạng doanh số + doanh số hàng sale của CH trong các CH chiến dịch, cùng kỳ
--   Chỉ ĐỌC. Quyền như báo cáo Sale cửa hàng (Điều phối / Quản trị).
--   ĐÃ CHẠY 14/12/2026: CH06070 183 ms (97 dòng bán, 255 mã, 148 dòng phiếu về) · DB04007 175 ms · CH05093 (chưa triển khai) 106 ms
--     · CH06070 kỳ 30 ngày 564 ms (193 dòng, 147 KB) — dưới giới hạn 3 giây của app.
-- =====================================================================================================
set search_path = chiahang, public;

create or replace function chiahang._fn_sale_ch_ch(p_ma_ch text, p_tu date default null, p_den date default null, p_chien_dich int default 1)
returns jsonb language plpgsql stable security definer set search_path = chiahang, public as $$
declare
  c sale_ch%rowtype; d sale_ch_ds%rowtype;
  v_moi date; v_den date; v_tu date; v_n int; v_tu0 date; v_den0 date; v_dau date;
  v_truoc constant int := 30;
  v_ma text[]; v_ds text[];
begin
  select * into c from sale_ch where id = p_chien_dich;
  if not found then raise exception 'Không có chiến dịch %', p_chien_dich; end if;
  select * into d from sale_ch_ds where chien_dich_id = p_chien_dich and ma_ch = p_ma_ch;
  if not found then raise exception 'Cửa hàng % không thuộc chiến dịch', p_ma_ch; end if;
  select max(ngay) into v_moi from ban_hang where ngay between current_date - 10 and current_date;
  v_den := least(coalesce(p_den, v_moi, current_date), current_date);
  v_tu := coalesce(p_tu, c.bat_dau);
  if v_tu > v_den then v_tu := v_den; end if;
  v_n := v_den - v_tu + 1; v_den0 := v_tu - 1; v_tu0 := v_tu - v_n;
  v_ma := array(select barcode from sale_ch_sp where chien_dich_id = p_chien_dich);
  v_ds := array(select ma_ch from sale_ch_ds where chien_dich_id = p_chien_dich);
  v_dau := least(v_tu0, coalesce(d.bat_dau, v_tu0) - v_truoc);

  return (
  with
  b0 as materialized (
    select b.ngay, b.gio, b.so_don, b.barcode, b.so_luong sl, coalesce(nullif(b.gia_sale, 0), b.gia_ban, 0) gia,
           b.so_luong * coalesce(nullif(b.gia_sale, 0), b.gia_ban, 0) dt, (b.barcode = any(v_ma)) la_sale, b.nganh_1, b.ma_tham_chieu
    from ban_hang b where b.ma_ch = p_ma_ch and b.ngay between v_dau and v_den),
  ky as (select * from b0 where ngay between v_tu and v_den),
  kt as (select barcode, sum(sl) sl, sum(dt) dt from b0 where ngay between v_tu0 and v_den0 group by barcode),
  cuoi as (select barcode, max(ngay) lan_cuoi from b0 group by barcode),
  ton as (select barcode, ton_hien_tai ton from ton_kho where ma_ch = p_ma_ch),
  bc as (select barcode from ky union select barcode from kt
         union select t.barcode from ton t where t.ton > 0 and t.barcode = any(v_ma)),
  dl as (select distinct on (barcode) barcode, nganh_1, ma_tham_chieu from b0 order by barcode, ngay desc),
  sp as (select x.barcode bc,
                coalesce(p.ma_tham_chieu, s.ma_tham_chieu, l.ma_tham_chieu, x.barcode) mtc,
                coalesce(s.ma_me, split_part(coalesce(p.ma_tham_chieu, l.ma_tham_chieu, ''), '-', 1)) mau,
                case when coalesce(p.nganh_1, l.nganh_1, '') like 'Mũ%' or s.nganh = 'BH' then 'BH'
                     when coalesce(p.nganh_1, l.nganh_1, '') like 'Nón%' or s.nganh = 'NV' then 'NV'
                     when coalesce(p.nganh_1, l.nganh_1, '') like 'Phụ%' then 'PK' else '' end ng,
                (s.barcode is not null) sale, p.gia_niem_yet gia_ny, s.gia_goc, s.gia_sale, p.hinh_url hinh,
                coalesce(t.ton, 0) ton, coalesce(k.sl, 0) sl0, coalesce(k.dt, 0) dt0, cu.lan_cuoi
         from bc x left join san_pham p on p.barcode = x.barcode
         left join sale_ch_sp s on s.chien_dich_id = p_chien_dich and s.barcode = x.barcode
         left join dl l on l.barcode = x.barcode left join ton t on t.barcode = x.barcode
         left join kt k on k.barcode = x.barcode left join cuoi cu on cu.barcode = x.barcode),
  ts as (select
           coalesce(sum(dt) filter (where ngay between d.bat_dau - v_truoc and d.bat_dau - 1), 0) dt_truoc,
           coalesce(sum(sl) filter (where ngay between d.bat_dau - v_truoc and d.bat_dau - 1), 0) sl_truoc,
           coalesce(sum(dt) filter (where la_sale and ngay between d.bat_dau - v_truoc and d.bat_dau - 1), 0) dt_sale_truoc,
           coalesce(sum(dt) filter (where ngay between d.bat_dau and v_den), 0) dt_sau,
           coalesce(sum(sl) filter (where ngay between d.bat_dau and v_den), 0) sl_sau,
           coalesce(sum(dt) filter (where la_sale and ngay between d.bat_dau and v_den), 0) dt_sale_sau,
           coalesce(sum(sl) filter (where la_sale and ngay between d.bat_dau and v_den), 0) sl_sale_sau,
           v_truoc n_truoc, case when d.bat_dau is null then 0 else greatest(v_den - d.bat_dau + 1, 0) end n_sau
         from b0 where d.bat_dau is not null),
  ve as (select k.ma_phieu, k.ngay_tao, k.ngay_xuat, k.barcode bc, coalesce(k.ma_tham_chieu, s.ma_tham_chieu) mtc, k.ten_kho_nguon kho,
                k.sl_nhu_cau nhu_cau, k.sl_da_xuat xuat, k.sl_da_nhap nhap, k.trang_thai tt, k.trang_thai_chi_tiet tt_ct
         from dieu_chuyen_kho k join sale_ch_sp s on s.chien_dich_id = p_chien_dich and s.barcode = k.barcode
         where k.ma_ch = p_ma_ch and k.ngay_tao >= c.bat_dau - 7),
  xh0 as (select b.ma_ch, sum(b.so_luong * coalesce(nullif(b.gia_sale, 0), b.gia_ban, 0)) dt,
                 sum(b.so_luong * coalesce(nullif(b.gia_sale, 0), b.gia_ban, 0)) filter (where b.barcode = any(v_ma)) dt_sale
          from ban_hang b where b.ma_ch = any(v_ds) and b.ngay between v_tu and v_den group by b.ma_ch),
  xh as (select count(*) filter (where coalesce(dt, 0) > coalesce((select dt from xh0 where ma_ch = p_ma_ch), 0)) + 1 dt,
                count(*) filter (where coalesce(dt_sale, 0) > coalesce((select dt_sale from xh0 where ma_ch = p_ma_ch), 0)) + 1 dt_sale
         from xh0)
  select jsonb_build_object(
    'tu', v_tu, 'den', v_den, 'so_ngay', v_n, 'tu0', v_tu0, 'den0', v_den0, 'moi', v_moi, 'n_truoc', v_truoc,
    'ch', (select jsonb_build_object('ma_ch', d.ma_ch, 'ten', h.ten, 'kv', d.khu_vuc, 'nhom', d.nhom, 'bat_dau', d.bat_dau,
                  'dt_tb', d.dt_tb_thang, 'ghi_chu', d.ghi_chu, 'cum', h.cum, 'cd_bat_dau', c.bat_dau, 'cd_ten', c.ten)
           from cua_hang h where h.ma_ch = d.ma_ch),
    'dong', coalesce((select jsonb_agg(jsonb_build_object('ngay', ngay, 'gio', to_char(gio, 'HH24:MI'), 'don', so_don, 'bc', barcode,
                       'sl', sl, 'gia', gia, 'dt', dt) order by ngay desc, gio desc nulls last, so_don) from ky), '[]'),
    'sp', coalesce((select jsonb_agg(to_jsonb(sp) order by sp.mtc) from sp), '[]'),
    'ts', (select to_jsonb(ts) from ts),
    've', coalesce((select jsonb_agg(to_jsonb(ve) order by ve.ngay_tao desc, ve.ma_phieu, ve.mtc) from ve), '[]'),
    'xh', (select jsonb_build_object('dt', xh.dt, 'dt_sale', xh.dt_sale, 'so', cardinality(v_ds)) from xh)
  ));
end $$;

create or replace function chiahang.fn_sale_ch_ch(p_token uuid, p_ma_ch text, p_tu date default null, p_den date default null, p_chien_dich int default 1)
returns jsonb language plpgsql stable security definer set search_path = chiahang, public as $$
declare u jsonb;
begin
  u := _fn_dt_u(p_token);
  if not coalesce((u->>'ql')::boolean, false) then raise exception 'Chỉ Điều phối / Quản trị xem được báo cáo này'; end if;
  return _fn_sale_ch_ch(p_ma_ch, p_tu, p_den, p_chien_dich);
end $$;
grant execute on function chiahang.fn_sale_ch_ch(uuid, text, date, date, int) to anon, authenticated;
revoke execute on function chiahang._fn_sale_ch_ch(text, date, date, int) from anon, authenticated, public;
