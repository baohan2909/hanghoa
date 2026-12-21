-- NEW - 362 (21/12/2026): ĐỔI TOÀN BỘ LỊCH ĐỀ NGHỊ TỪ 22/12/2026 — CHỈ CÒN 2 NHÓM CỐ ĐỊNH (file LỊCH ĐI HÀNG - NHÓM CH 20.12)
--   Nhóm 1 = 2 thứ cố định/tuần (T2+T5 · T3+T6 · T4+CN), Nhóm 2 = 1 thứ cố định/tuần (T2..T7). Bỏ nhóm 3.
--   (1) Sao lưu: lich_ngay từ 22/12, toàn bộ lich_khuon, nhóm + chu kỳ của cửa hàng.
--   (2) cua_hang.nhom_ch theo file (chu_ky_ngay: nhóm 1 = 4, nhóm 2 = 7) — qua cổng cho_doi_nhom như fn_sua_nhom_ch.
--   (3) lich_khuon thay mới: mỗi cửa hàng 1 dòng / thứ (thu = dow, 0 = CN).
--   (4) Xóa lich_ngay từ 22/12 (toàn AUTO) → sinh lại 22/12/2026 – 21/01/2027 bằng _fn_lich_tinh (đọc thứ từ lich_khuon).
--   Lịch tự động hằng ngày (cron 00:20, 30 ngày) giữ nguyên → mỗi ngày tự nối thêm theo khuôn mới.
create table if not exists chiahang.sl_lich_ngay_20261221 as select * from chiahang.lich_ngay where ngay >= date '2026-12-22';
create table if not exists chiahang.sl_lich_khuon_20261221 as select * from chiahang.lich_khuon;
create table if not exists chiahang.sl_nhom_ch_20261221 as select ma_ch, nhom_ch, chu_ky_ngay from chiahang.cua_hang;
alter table chiahang.sl_lich_ngay_20261221 enable row level security;
alter table chiahang.sl_lich_khuon_20261221 enable row level security;
alter table chiahang.sl_nhom_ch_20261221 enable row level security;

do $$
declare n_nhom int; n_khuon int; n_xoa int; n_moi int;
begin
  create temp table _moi (ma_ch text primary key, ten text, nhom smallint, thu smallint[]) on commit drop;
  insert into _moi values
    ('CH02037', 'THA Thanh Hóa 2', 2, '{5}'),
    ('CH02008', 'NAN Vinh', 2, '{5}'),
    ('CH02033', 'HYN Hưng Yên 2', 2, '{6}'),
    ('CH02002', 'HPG Hải Phòng 2 - Trần Khánh Dư (CH)', 2, '{6}'),
    ('CH02007', 'NĐH Nam Định', 2, '{5}'),
    ('CH02041', 'HPG Hải Phòng 3', 2, '{5}'),
    ('CH02040', 'BNH Bắc Giang', 2, '{6}'),
    ('CH02035', 'TBH Thái Bình', 2, '{6}'),
    ('CH02010', 'BNH Từ Sơn', 2, '{6}'),
    ('CH02038', 'QNH Hạ Long', 2, '{6}'),
    ('CH02034', 'NBH Ninh Bình', 2, '{6}'),
    ('CH02039', 'BNH Bắc Ninh', 2, '{5}'),
    ('CH02021', 'TNN Thái Nguyên', 2, '{6}'),
    ('CH04014', 'ĐNI Biên Hòa 2', 1, '{2,5}'),
    ('CH04002', 'BDG Bình Dương 1', 1, '{2,5}'),
    ('CH04007', 'TNH Tây Ninh 1', 1, '{2,5}'),
    ('CH04009', 'VTU Vũng Tàu', 1, '{2,5}'),
    ('CH04019', 'ĐNI Long Khánh 1', 1, '{2,5}'),
    ('CH04018', 'ĐNI Long Thành', 1, '{2,5}'),
    ('CH04049', 'BDG Dĩ An', 2, '{2}'),
    ('CH04039', 'VTU Long Hải', 1, '{2,5}'),
    ('CH04010', 'VTU Bà Rịa', 1, '{2,5}'),
    ('CH04050', 'TNH Trảng Bàng 2', 2, '{2}'),
    ('CH04053', 'ĐNI Biên Hòa 9', 2, '{2}'),
    ('CH04006', 'BDG Bình Dương 5', 2, '{2}'),
    ('CH04047', 'BDG Bình Dương 4', 1, '{2,5}'),
    ('CH04017', 'ĐNI Hố Nai', 2, '{2}'),
    ('CH04003', 'BDG Bình Dương 2', 1, '{2,5}'),
    ('DB04018', 'DB Tây Ninh 2', 2, '{2}'),
    ('CH04036', 'BDG Bình Dương 9', 1, '{2,5}'),
    ('CH04001', 'BPC Bình Phước', 2, '{2}'),
    ('CH04013', 'ĐNI Biên Hòa 1', 2, '{2}'),
    ('CH04042', 'VTU Xuyên Mộc', 1, '{2,5}'),
    ('CH04052', 'BDG Bình Dương 6', 1, '{2,5}'),
    ('DB04007', 'DB Đồng Nai 03 - Nhơn Trạch', 1, '{2,5}'),
    ('CH04037', 'TNH Gò Dầu - Tây Ninh', 2, '{2}'),
    ('DB04015', 'DB Đồng Nai 07 - Nhơn Trạch 2', 2, '{2}'),
    ('CH04054', 'ĐNI Phước Bình', 2, '{2}'),
    ('CH04040', 'BPC Lộc Ninh', 2, '{2}'),
    ('CH04022', 'ĐNI Biên Hòa 7', 2, '{2}'),
    ('DB04004', 'DB Bình Dương 04 - Dầu Tiếng', 2, '{2}'),
    ('CH04035', 'ĐNI Biên Hòa 8', 2, '{2}'),
    ('CH04038', 'VTU Phú Mỹ', 2, '{2}'),
    ('DB04006', 'ĐNI Long Phước', 2, '{2}'),
    ('DB04009', 'DB Đồng Nai 05 - Biên Hòa 4', 2, '{2}'),
    ('DB04005', 'DB Đồng Nai 01 - Trảng Dài', 2, '{2}'),
    ('CH04012', 'VTU Ngãi Giao', 2, '{2}'),
    ('CH04041', 'TNH Tân Biên', 2, '{2}'),
    ('CH01013', 'HNI Hàng Bài', 1, '{1,4}'),
    ('CH01011', 'HNI Trương Định', 1, '{1,4}'),
    ('CH01030', 'HNI Nguyễn Văn Cừ 1', 2, '{6}'),
    ('CH01029', 'HNI Đường Láng', 1, '{1,4}'),
    ('CH01024', 'HNI 97 Hàng Bông', 1, '{1,4}'),
    ('CH01009', 'HNI Xã Đàn', 2, '{6}'),
    ('CH01020', 'HNI Hoàng Quốc Việt', 2, '{4}'),
    ('CH01016', 'HNI Hà Đông', 2, '{4}'),
    ('CH01002', 'HNI Kim Mã', 2, '{4}'),
    ('DB01002', 'HNI Phạm Ngọc Thạch', 2, '{1}'),
    ('CH01032', 'HNI Nguyễn Văn Cừ 2', 2, '{1}'),
    ('CH01031', 'HNI Trần Duy Hưng', 2, '{1}'),
    ('CH01008', 'HNI Nguyễn Khuyến', 2, '{1}'),
    ('CH05002', 'HCM Nguyễn Trãi 3', 1, '{1,4}'),
    ('DB05007', 'HCM Lê Văn Việt 1', 1, '{1,4}'),
    ('CH05013', 'HCM Pasteur', 1, '{1,4}'),
    ('CH05023', 'HCM Lê Văn Sỹ', 1, '{1,4}'),
    ('CH05080', 'HCM Nguyễn Thị Thập 2', 1, '{1,4}'),
    ('CH05033', 'HCM Lý Thường Kiệt HM', 2, '{1}'),
    ('CH05029', 'HCM Nguyễn Thị Tú', 2, '{1}'),
    ('DB05010', 'HCM Tỉnh Lộ 8 - 2', 2, '{1}'),
    ('CH05079', 'HCM Thống Nhất 2', 1, '{1,4}'),
    ('CH05052', 'HCM Lê Trọng Tấn', 2, '{1}'),
    ('CH05016', 'HCM Châu Văn Liêm', 1, '{1,4}'),
    ('CH05022', 'HCM Hậu Giang', 2, '{1}'),
    ('CH05014', 'HCM Nguyễn Trãi 5', 1, '{1,4}'),
    ('DB05009', 'DB Đường số 7', 2, '{1}'),
    ('CH05035', 'HCM Tỉnh Lộ 10', 1, '{1,4}'),
    ('CH05003', 'HCM Hai Bà Trưng', 1, '{1,4}'),
    ('CH05011', 'HCM Hàng Xanh', 2, '{4}'),
    ('CH05006', 'HCM Lạc Long Quân', 1, '{1,4}'),
    ('CH05009', 'HCM Lý Thường Kiệt 1', 2, '{4}'),
    ('CH05049', 'HCM Phan Văn Hớn', 2, '{1}'),
    ('CH05077', 'HCM Bình Chánh', 2, '{1}'),
    ('CH05026', 'HCM Thủ Đức 2', 2, '{1}'),
    ('CH05012', 'HCM Thủ Đức', 2, '{4}'),
    ('CH05090', 'HCM Phạm Văn Sáng', 2, '{1}'),
    ('CH05038', 'HCM Quang Trung 3', 1, '{1,4}'),
    ('DB05006', 'DB Hồ Chí Minh 06 - Hoàng Văn Thụ', 2, '{4}'),
    ('CH05087', 'HCM Lê Văn Khương', 2, '{1}'),
    ('CH05066', 'HCM Vòng xoay An Lạc', 2, '{1}'),
    ('CH05084', 'HCM Nguyễn Thị Định', 2, '{4}'),
    ('CH05020', 'HCM Lũy Bán Bích', 1, '{1,4}'),
    ('CH05071', 'HCM Võ Văn Ngân', 1, '{1,4}'),
    ('CH05010', 'HCM Lý Thường Kiệt 2', 1, '{1,4}'),
    ('DB05005', 'DB Hồ Chí Minh 05 - Nơ Trang Long', 2, '{4}'),
    ('CH05043', 'HCM Nguyễn Kiệm', 2, '{4}'),
    ('CH05050', 'HCM Quốc Lộ 50', 2, '{4}'),
    ('CH05008', 'HCM Võ Thị Sáu', 1, '{1,4}'),
    ('CH05061', 'HCM An Sương 2', 1, '{1,4}'),
    ('CH05040', 'HCM Út Tịch', 2, '{4}'),
    ('CH05093', 'HCM Phạm Văn Đồng', 2, '{4}'),
    ('CH05085', 'HCM Phan Huy Ích', 2, '{4}'),
    ('CH05018', 'HCM Đinh Tiên Hoàng', 2, '{4}'),
    ('CH05021', 'HCM Nguyễn Thái Bình', 2, '{4}'),
    ('CH05024', 'HCM Thống Nhất 1', 2, '{4}'),
    ('DB05008', 'DB Bình Long', 2, '{1}'),
    ('CH05078', 'HCM Tân Quý', 2, '{1}'),
    ('CH05091', 'HCM Nguyễn Hữu Trí', 2, '{1}'),
    ('CH05046', 'HCM Dân Chủ', 2, '{4}'),
    ('CH05054', 'HCM Nguyễn Văn Nghi', 2, '{4}'),
    ('CH05060', 'HCM Dương Bá Trạc', 2, '{4}'),
    ('CH05088', 'HCM Trường Chinh 2', 1, '{1,4}'),
    ('CH05092', 'HCM Lê Văn Quới', 2, '{1}'),
    ('CH05073', 'HCM Xô Viết Nghệ Tĩnh', 2, '{4}'),
    ('CH05044', 'HCM Phan Văn Trị', 1, '{1,4}'),
    ('CH06014', 'BLU Bạc Liêu 1', 1, '{3,0}'),
    ('CH06008', 'KGG Rạch Giá', 1, '{3,0}'),
    ('CH06020', 'BTE Bến Tre', 1, '{3,0}'),
    ('CH06010', 'TGG Mỹ Tho 1', 1, '{3,0}'),
    ('CH06025', 'ĐTP Cao Lãnh 1', 1, '{3,0}'),
    ('CH06013', 'CMU Cà Mau 1', 1, '{3,0}'),
    ('CH06021', 'VLG Vĩnh Long', 1, '{3,0}'),
    ('CH06024', 'LAN Đức Hòa LA', 1, '{3,0}'),
    ('CH06065', 'CMU Cà Mau 2', 1, '{3,0}'),
    ('CH06007', 'LAN Long An 2', 1, '{3,0}'),
    ('CH06004', 'AGG Long Xuyên 1', 1, '{3,0}'),
    ('CH06001', 'CTO Cần Thơ 1', 1, '{3,0}'),
    ('CH06009', 'KGG Phú Quốc', 2, '{5}'),
    ('CH06023', 'LAN Bến Lức', 2, '{3}'),
    ('CH06068', 'TGG Cai Lậy 3', 1, '{3,0}'),
    ('CH06070', 'BTE Bến Tre 2', 1, '{3,0}'),
    ('CH06048', 'ĐTP Sa Đéc 2', 2, '{3}'),
    ('CH06005', 'AGG Châu Đốc', 2, '{3}'),
    ('CH06071', 'STG Vĩnh Châu', 1, '{3,0}'),
    ('CH06019', 'TVH Trà Vinh', 1, '{3,0}'),
    ('DB06009', 'DB Cần Thơ - Mậu Thân', 2, '{3}'),
    ('CH06022', 'LAN Long An 1', 1, '{3,0}'),
    ('CH06072', 'CTO Cần Thơ 2', 1, '{3,0}'),
    ('CH06056', 'ĐTP Cao Lãnh 2', 1, '{3,0}'),
    ('CH06073', 'STG Sóc Trăng 3', 2, '{3}'),
    ('CH06045', 'AGG Cái Dầu', 2, '{3}'),
    ('CH06036', 'TGG Gò Công', 2, '{3}'),
    ('CH06060', 'STG Sóc Trăng 2', 1, '{3,0}'),
    ('CH06061', 'KGG Hà Tiên 2', 2, '{3}'),
    ('CH06058', 'AGG Tân Châu', 1, '{3,0}'),
    ('CH06063', 'LAN Hậu Nghĩa', 1, '{3,0}'),
    ('CH06011', 'TGG Mỹ Tho 2', 2, '{3}'),
    ('DB06005', 'DB Đồng Tháp 01 - Lai Vung', 1, '{3,0}'),
    ('CH06033', 'BTE Ba Tri', 2, '{3}'),
    ('CH06039', 'BTE Bình Đại', 2, '{3}'),
    ('DB06012', 'DB Cái Bè', 2, '{3}'),
    ('DB06004', 'DB An Giang 01 - Chợ Mới', 2, '{3}'),
    ('CH06049', 'LAN Cần Giuộc', 2, '{3}'),
    ('CH06066', 'CMU Năm Căn', 2, '{3}'),
    ('DB06015', 'DB Phú Quốc 2', 2, '{5}'),
    ('CH06034', 'BTE Mỏ Cày Nam', 2, '{3}'),
    ('CH06062', 'LAN Mỹ Hạnh', 2, '{3}'),
    ('CH06067', 'TVH Trà Vinh 2', 2, '{3}'),
    ('DB06011', 'DB An Giang 03 - Long Xuyên 2', 2, '{3}'),
    ('DB06003', 'DB Hậu Giang 01 - Cái Tắc', 2, '{3}'),
    ('CH06037', 'ĐTP Hồng Ngự', 2, '{3}'),
    ('CH03007', 'LĐG Đà Lạt', 1, '{2,5}'),
    ('CH03012', 'KHA Nha Trang 1', 1, '{2,5}'),
    ('CH03001', 'ĐLK Buôn Ma Thuột 1', 1, '{2,5}'),
    ('CH03039', 'NTN Phan Rang 2', 1, '{2,5}'),
    ('CH03015', 'BTN Phan Thiết', 1, '{2,5}'),
    ('CH03021', 'QNI Quảng Ngãi', 2, '{6}'),
    ('CH03010', 'ĐNG Đà Nẵng 2', 2, '{6}'),
    ('CH03006', 'LĐG Đức Trọng', 2, '{6}'),
    ('CH03018', 'BĐH Quy Nhơn', 1, '{2,5}'),
    ('CH03002', 'ĐLK Buôn Ma Thuột 2', 2, '{6}'),
    ('CH03041', 'ĐNG Đà Nẵng 1', 2, '{6}'),
    ('CH03008', 'LĐG Bảo Lộc', 2, '{6}'),
    ('CH03030', 'KHA Nha Trang 3', 1, '{2,5}'),
    ('CH03003', 'ĐLK Buôn Hồ', 2, '{6}'),
    ('CH03037', 'GLI Gia Lai 1', 2, '{6}'),
    ('DB03003', 'QTI Quảng Trị 2', 2, '{6}'),
    ('CH03019', 'KTM Kon Tum', 2, '{6}'),
    ('CH03029', 'KHA Nha Trang 2', 2, '{5}'),
    ('CH03022', 'PYN Phú Yên', 2, '{5}'),
    ('CH02031', 'TTH Huế 2', 2, '{5}'),
    ('CH03023', 'GLI Gia Lai 2', 2, '{5}'),
    ('CH03035', 'QNI Quảng Ngãi 2', 2, '{5}'),
    ('CH03042', 'LĐG Gia Nghĩa', 2, '{5}'),
    ('DB03005', 'DB Đồng Hới', 2, '{5}'),
    ('CH03044', 'ĐNG Tam Kỳ', 2, '{5}'),
    ('CH03043', 'KHA Cam Ranh 2', 2, '{5}'),
    ('CH03025', 'BTN LAGI', 2, '{5}'),
    ('CH03038', 'KHA Cam Ranh', 2, '{5}'),
    ('DB03001', 'DB Đà Nẵng 01- Đà Nẵng 3', 2, '{5}'),
    ('DB02005', 'DB Hà Tĩnh', 2, '{5}');
  if (select count(*) from _moi) <> 190 then raise exception 'Danh sách phải đủ 190 cửa hàng'; end if;
  if exists (select 1 from _moi m left join chiahang.cua_hang c using (ma_ch) where c.ma_ch is null) then raise exception 'Có mã cửa hàng không tồn tại'; end if;

  perform set_config('chiahang.cho_doi_nhom', '1', true);
  update chiahang.cua_hang c set nhom_ch = m.nhom, chu_ky_ngay = case m.nhom when 1 then 4 else 7 end
  from _moi m where c.ma_ch = m.ma_ch and (c.nhom_ch is distinct from m.nhom or c.chu_ky_ngay is distinct from (case m.nhom when 1 then 4 else 7 end));
  get diagnostics n_nhom = row_count;

  delete from chiahang.lich_khuon;
  insert into chiahang.lich_khuon (ten, nhom, thu, slot, ghi_chu, ma_ch)
  select m.ten, m.nhom, t, null, 'Lịch mới từ 22/12/2026', m.ma_ch from _moi m cross join lateral unnest(m.thu) t;
  get diagnostics n_khuon = row_count;

  delete from chiahang.lich_ngay where ngay >= date '2026-12-22';
  get diagnostics n_xoa = row_count;
  insert into chiahang.lich_ngay (ma_ch, ngay, nguon)
  select t.ma_ch, t.ngay, 'AUTO' from chiahang._fn_lich_tinh(date '2026-12-22', date '2027-01-21') t where t.moi
  on conflict do nothing;
  get diagnostics n_moi = row_count;

  -- Kiểm chứng ngay trong khối: sai bất kỳ điều gì → báo lỗi, KHÔNG lưu gì cả
  if n_moi <> (select count(*) from _moi m cross join generate_series(date '2026-12-22', date '2027-01-21', '1 day') g
               where extract(dow from g)::int = any(m.thu)) then
    raise exception 'Số dòng lịch sinh ra (%) không khớp số mong đợi', n_moi; end if;
  if exists (select 1 from chiahang.lich_ngay l join _moi m using (ma_ch)
             where l.ngay >= date '2026-12-22' and not (extract(dow from l.ngay)::int = any(m.thu))) then
    raise exception 'Có cửa hàng bị xếp sai thứ'; end if;
  if exists (select 1 from chiahang.lich_ngay l where l.ngay >= date '2026-12-22' and l.ma_ch not in (select ma_ch from _moi)) then
    raise exception 'Có cửa hàng ngoài danh sách vẫn còn lịch'; end if;

  insert into chiahang.lich_log (nguon, so_ngay_them, tu_ngay, den_ngay, chi_tiet)
  values ('doi_lich', n_moi, date '2026-12-22', date '2027-01-21',
    format('Đổi toàn bộ lịch theo file LỊCH ĐI HÀNG - NHÓM CH 20.12: 2 nhóm cố định · đổi nhóm %s CH · khuôn %s dòng · xóa %s · sinh %s', n_nhom, n_khuon, n_xoa, n_moi));
  perform set_config('chiahang.kq_doi_lich', jsonb_build_object('doi_nhom', n_nhom, 'khuon', n_khuon, 'xoa', n_xoa, 'sinh', n_moi)::text, false);
end $$;

select current_setting('chiahang.kq_doi_lich', true) kq,
  (select jsonb_object_agg(nhom_ch, n) from (select nhom_ch, count(*) n from chiahang.cua_hang where coalesce(hoat_dong, true) and (ma_ch like 'CH%' or ma_ch like 'DB%') group by 1) x) nhom,
  (select jsonb_object_agg(thu, n) from (select to_char(ngay, 'ID') || '-' || to_char(ngay, 'Dy') thu, round(count(*)::numeric / count(distinct ngay), 1) n from chiahang.lich_ngay where ngay between '2026-12-22' and '2027-01-21' group by 1) x) tb_theo_thu,
  (select jsonb_object_agg(ngay, n) from (select ngay, count(*) n from chiahang.lich_ngay where ngay between '2026-12-21' and '2026-12-28' group by 1) x) tuan_dau,
  (select max(ngay) from chiahang.lich_ngay) den,
  (select count(distinct ma_ch) from chiahang.lich_ngay where ngay between '2026-12-22' and '2026-12-28') so_ch_tuan_dau;
