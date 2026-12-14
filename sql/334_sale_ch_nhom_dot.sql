-- =====================================================================================================
-- 334 — SALE CỬA HÀNG: NHÓM SALE + ĐỢT TRIỂN KHAI (NEW - 334, app 3.195.0, 14/12/2026)
--   Anh gửi danh sách giấy 74 cửa hàng (14/12/2026): khu vực · cửa hàng · DT TB tháng · PHÂN NHÓM SALE (Nhóm 1 / Nhóm 2) · NGÀY TRIỂN KHAI.
--   Anh chốt: thêm cả 34 cửa hàng mới vào chiến dịch, mở xin hàng sale ngay; "10.11" = 10/12/2026.
--   (1) sale_ch_ds.nhom ('1' / '2' / trống = chưa phân nhóm); bat_dau = NGÀY TRIỂN KHAI thật của từng cửa hàng, TRỐNG = chưa triển khai
--       (trước đây mọi CH mặc định 07/12). Xin hàng sale KHÔNG phụ thuộc ngày triển khai (anh chọn mở ngay).
--   (2) Nạp dữ liệu: 40 CH Nhóm 1 đã có + 33 CH mới (31 Nhóm 2 + HCM Phạm Văn Đồng + CMU Năm Căn chưa phân nhóm).
--       "HNI Đường Láng - Sale" KHÔNG có mã trong danh sách cửa hàng → chưa thêm được.
--   (3) Báo cáo: trả nhom / bat_dau / dt_tb trong ds_ch, theo_ch, truoc_sau để app lọc theo Nhóm sale + Đợt triển khai;
--       Trước / Sau chỉ tính CH đã triển khai (mốc riêng từng CH), CH chưa triển khai báo riêng.
--   (4) Quản lý: thêm / sửa CH nhận nhom; sửa ngày triển khai được để trống (= chưa triển khai).
--   ĐÃ CHẠY 14/12/2026: 73 CH (Nhóm 1: 40 · Nhóm 2: 31 · chưa phân nhóm: 2) · 27 CH đã triển khai, 5 đợt 08/12 · 10/12 · 12/12 · 13/12 · 14/12.
--     _fn_sale_ch_bc: lần đầu 2.176 ms; sau đó toàn bộ 838 ms · riêng Nhóm 2 425 ms · kỳ ngắn 340 ms. truoc_sau có 27 CH có số ngày sau.
-- =====================================================================================================
set search_path = chiahang, public;

alter table chiahang.sale_ch_ds add column if not exists nhom text;

create or replace function pg_temp._thay(p_ham regprocedure, p_cap text[][])
returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_ham); i int; n int;
begin
  for i in 1 .. array_length(p_cap, 1) loop
    n := (length(d) - length(replace(d, p_cap[i][1], ''))) / length(p_cap[i][1]);
    if n <> 1 then raise exception '334: % — chuỗi % khớp % lần', p_ham, i, n; end if;
    d := replace(d, p_cap[i][1], p_cap[i][2]);
  end loop;
  execute d;
end $$;

-- ===== báo cáo =====
select pg_temp._thay('chiahang._fn_sale_ch_bc(date, date, text[], text, integer)', array[
  ['ch as (select d.ma_ch, c2.ten, d.khu_vuc kv, coalesce(d.bat_dau, c.bat_dau) bat_dau, d.dt_tb_thang dt_tb_thang',
   'ch as (select d.ma_ch, c2.ten, d.khu_vuc kv, d.bat_dau bat_dau, d.dt_tb_thang dt_tb_thang, d.nhom nhom   -- NEW - 334: bat_dau = ngày triển khai, trống = chưa'],
  ['theo_ch as (select ch.ma_ch, ch.ten, ch.kv, ch.bat_dau,', 'theo_ch as (select ch.ma_ch, ch.ten, ch.kv, ch.bat_dau, ch.nhom, ch.dt_tb_thang dt_tb,'],
  ['ts as (select ch.ma_ch, ch.ten, ch.kv, ch.bat_dau, greatest(v_den - ch.bat_dau + 1, 0) n_sau,',
   'ts as (select ch.ma_ch, ch.ten, ch.kv, ch.bat_dau, ch.nhom, coalesce(greatest(v_den - ch.bat_dau + 1, 0), 0) n_sau,'],
  ['group by ch.ma_ch, ch.ten, ch.kv, ch.bat_dau),', 'group by ch.ma_ch, ch.ten, ch.kv, ch.bat_dau, ch.nhom),'],
  ['jsonb_build_object(''ma_ch'', d.ma_ch, ''ten'', c4.ten, ''kv'', d.khu_vuc)',
   'jsonb_build_object(''ma_ch'', d.ma_ch, ''ten'', c4.ten, ''kv'', d.khu_vuc, ''nhom'', d.nhom, ''bat_dau'', d.bat_dau, ''dt_tb'', d.dt_tb_thang)']]);

-- ===== quản lý =====
select pg_temp._thay('chiahang._fn_sale_ch_ql_doc(integer)', array[
  ['''kv'', d.khu_vuc, ''bat_dau'', d.bat_dau,', '''kv'', d.khu_vuc, ''nhom'', d.nhom, ''bat_dau'', d.bat_dau,']]);

select pg_temp._thay('chiahang.fn_sale_ch_ql(uuid, text, jsonb, integer)', array[
  ['insert into sale_ch_ds (chien_dich_id, ma_ch, khu_vuc, bat_dau, ghi_chu)', 'insert into sale_ch_ds (chien_dich_id, ma_ch, khu_vuc, bat_dau, ghi_chu, nhom)'],
  ['coalesce(nullif(p_dl->>''bat_dau'', '''')::date, current_date), nullif(p_dl->>''ghi_chu'', ''''))',
   'coalesce(nullif(p_dl->>''bat_dau'', '''')::date, current_date), nullif(p_dl->>''ghi_chu'', ''''), nullif(p_dl->>''nhom'', ''''))'],
  ['on conflict (chien_dich_id, ma_ch) do update set khu_vuc = excluded.khu_vuc, bat_dau = excluded.bat_dau;',
   'on conflict (chien_dich_id, ma_ch) do update set khu_vuc = excluded.khu_vuc, bat_dau = excluded.bat_dau, nhom = coalesce(excluded.nhom, sale_ch_ds.nhom);'],
  ['bat_dau = case when p_dl ? ''bat_dau'' then coalesce(nullif(p_dl->>''bat_dau'', '''')::date, bat_dau) else bat_dau end,',
   E'bat_dau = case when p_dl ? ''bat_dau'' then nullif(p_dl->>''bat_dau'', '''')::date else bat_dau end,   -- NEW - 334: để trống = chưa triển khai\n'
   || E'      nhom = case when p_dl ? ''nhom'' then nullif(p_dl->>''nhom'', '''') else nhom end,']]);

-- ===== dữ liệu theo danh sách giấy 14/12/2026 =====
with v(ma_ch, kv, dt, nhom, ngay) as (values
  -- Nhóm 1 (40 CH đã có trong chiến dịch)
  ('CH02021','Bắc Trung Bộ',33868750,'1',null),('CH02034','Bắc Trung Bộ',39185500,'1',null),('CH02035','Bắc Trung Bộ',45882750,'1',null),
  ('CH02040','Bắc Trung Bộ',47504000,'1',null),('CH02038','Bắc Trung Bộ',54104193,'1',null),
  ('DB04005','Đông Nam Bộ',28325450,'1','2026-12-10'),('DB04009','Đông Nam Bộ',29085000,'1','2026-12-10'),('DB04006','Đông Nam Bộ',32322250,'1','2026-12-10'),
  ('DB04007','Đông Nam Bộ',41011500,'1','2026-12-10'),('DB04004','Đông Nam Bộ',48678750,'1','2026-12-10'),('CH04052','Đông Nam Bộ',57740000,'1','2026-12-10'),
  ('CH04036','Đông Nam Bộ',59092500,'1','2026-12-10'),
  ('CH01031','Hà Nội',40136250,'1',null),('CH01008','Hà Nội',40472750,'1',null),('DB01002','Hà Nội',55852800,'1',null),
  ('CH05085','Hồ Chí Minh',31397500,'1','2026-12-08'),('CH05018','Hồ Chí Minh',35753750,'1','2026-12-08'),('CH05088','Hồ Chí Minh',43032250,'1',null),
  ('CH05061','Hồ Chí Minh',44207250,'1','2026-12-08'),('CH05049','Hồ Chí Minh',45962500,'1','2026-12-08'),('DB05006','Hồ Chí Minh',51947500,'1','2026-12-08'),
  ('CH05073','Hồ Chí Minh',52485750,'1',null),
  ('DB06003','Tây Nam Bộ',17979000,'1','2026-12-13'),('DB06011','Tây Nam Bộ',20105000,'1','2026-12-12'),('CH06061','Tây Nam Bộ',39433120,'1','2026-12-12'),
  ('DB06004','Tây Nam Bộ',42317500,'1','2026-12-12'),('DB06012','Tây Nam Bộ',44276500,'1','2026-12-14'),('CH06058','Tây Nam Bộ',44691500,'1','2026-12-12'),
  ('CH06067','Tây Nam Bộ',45809250,'1','2026-12-12'),('CH06034','Tây Nam Bộ',50354000,'1','2026-12-12'),
  ('DB02005','Trung Tây Nguyên',20788750,'1',null),('CH03043','Trung Tây Nguyên',27152500,'1',null),('DB03001','Trung Tây Nguyên',31800500,'1',null),
  ('CH03038','Trung Tây Nguyên',37997500,'1',null),('CH03044','Trung Tây Nguyên',39697000,'1',null),('CH02031','Trung Tây Nguyên',48176500,'1',null),
  ('DB03005','Trung Tây Nguyên',48527000,'1',null),('CH03025','Trung Tây Nguyên',52070750,'1',null),('CH03035','Trung Tây Nguyên',53943350,'1',null),
  ('CH03042','Trung Tây Nguyên',54024500,'1',null),
  -- Nhóm 2 (31 CH mới)
  ('CH02033','Bắc Trung Bộ',66280000,'2',null),('CH02002','Bắc Trung Bộ',68547310,'2',null),('CH02010','Bắc Trung Bộ',72229655,'2',null),
  ('CH04042','Đông Nam Bộ',54613050,'2',null),('CH04038','Đông Nam Bộ',80382500,'2',null),('CH04022','Đông Nam Bộ',81003500,'2',null),
  ('CH04039','Đông Nam Bộ',81101600,'2',null),('CH04047','Đông Nam Bộ',101537250,'2',null),
  ('CH01029','Hà Nội',76870500,'2',null),('CH01032','Hà Nội',77186200,'2',null),
  ('CH05087','Hồ Chí Minh',66512750,'2',null),('CH05021','Hồ Chí Minh',69256000,'2',null),('DB05005','Hồ Chí Minh',74136050,'2',null),
  ('CH05008','Hồ Chí Minh',74968750,'2',null),('CH05071','Hồ Chí Minh',75560500,'2',null),('CH05090','Hồ Chí Minh',80420540,'2',null),
  ('CH05079','Hồ Chí Minh',80688250,'2',null),('CH05038','Hồ Chí Minh',83854750,'2',null),
  ('CH06071','Tây Nam Bộ',60121900,'2','2026-12-13'),('CH06056','Tây Nam Bộ',60392000,'2','2026-12-13'),('DB06005','Tây Nam Bộ',60441250,'2','2026-12-13'),
  ('CH06070','Tây Nam Bộ',63373500,'2','2026-12-12'),('CH06063','Tây Nam Bộ',63829750,'2','2026-12-14'),('CH06045','Tây Nam Bộ',70971250,'2',null),
  ('CH06022','Tây Nam Bộ',76435000,'2','2026-12-14'),('CH06068','Tây Nam Bộ',87723000,'2','2026-12-14'),
  ('DB03003','Trung Tây Nguyên',69398500,'2',null),('CH03022','Trung Tây Nguyên',71497750,'2',null),('CH03030','Trung Tây Nguyên',82785000,'2',null),
  ('CH03029','Trung Tây Nguyên',83453500,'2',null),('CH03018','Trung Tây Nguyên',89726660,'2',null),
  -- chưa phân nhóm
  ('CH05093','Hồ Chí Minh',10724750,null,null),('CH06066','Tây Nam Bộ',57225200,null,null))
insert into chiahang.sale_ch_ds (chien_dich_id, ma_ch, khu_vuc, dt_tb_thang, bat_dau, nhom, ghi_chu)
select 1, v.ma_ch, v.kv, v.dt, v.ngay::date, v.nhom, 'Danh sách giấy 14/12/2026' from v
on conflict (chien_dich_id, ma_ch) do update set khu_vuc = excluded.khu_vuc, dt_tb_thang = excluded.dt_tb_thang,
  bat_dau = excluded.bat_dau, nhom = excluded.nhom;

update chiahang.sale_ch set mo_ta = 'Chiến dịch bán hàng sale tại cửa hàng doanh số thấp — Nhóm 1 (DT TB dưới 60 triệu / tháng) + Nhóm 2 (60 – 100 triệu / tháng), triển khai theo từng đợt'
where id = 1;

select count(*) so_ch, count(*) filter (where nhom = '1') nhom1, count(*) filter (where nhom = '2') nhom2, count(*) filter (where nhom is null) chua_nhom,
  count(bat_dau) da_trien_khai, string_agg(distinct to_char(bat_dau, 'DD/MM'), ', ') cac_dot
from chiahang.sale_ch_ds where chien_dich_id = 1;
