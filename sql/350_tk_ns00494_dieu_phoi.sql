-- NEW - 350 (17/12/2026): tài khoản NS00494 (Trần Thị Việt Trinh) dùng quyền ĐIỀU PHỐI (dưới quyền ADMIN) theo yêu cầu anh Hân.
-- Đồng bộ tài khoản từ sheet (nhóm QL) luôn ghi vai_tro = ADMIN → vá fn_dong_bo_tai_khoan: tài khoản đã đặt Điều phối trong app thì giữ nguyên.
-- Đã chạy trên Supabase 17/12/2026. Chạy lại không sao.
do $$
declare f text := pg_get_functiondef('chiahang.fn_dong_bo_tai_khoan(jsonb,text)'::regprocedure);
  cu text := 'vai_tro = excluded.vai_tro';
  moi text := 'vai_tro = case when nguoi_dung.vai_tro = ''DIEU_PHOI'' and excluded.vai_tro = ''ADMIN'' then nguoi_dung.vai_tro else excluded.vai_tro end /* NEW - 350: giữ quyền Điều phối đã đặt trong app */';
begin
  if position('NEW - 350' in f) > 0 then return; end if;
  if (length(f) - length(replace(f, cu, ''))) / length(cu) <> 1 then raise exception 'khong khop'; end if;
  execute replace(f, cu, moi);
end $$;
update chiahang.nguoi_dung set vai_tro = 'DIEU_PHOI', sua_luc = now(), sua_nguoi = 'NS00490' where ma_dang_nhap = 'NS00494' and vai_tro <> 'DIEU_PHOI';
insert into chiahang.lich_su_trang_thai (bang, khoa, hanh_dong, nguoi, sau)
select 'nguoi_dung', 'NS00494', 'DOI_VAI_TRO', 'NS00490', jsonb_build_object('vai_tro', 'DIEU_PHOI', 'truoc', 'ADMIN')
where not exists (select 1 from chiahang.lich_su_trang_thai where bang = 'nguoi_dung' and khoa = 'NS00494' and hanh_dong = 'DOI_VAI_TRO');
