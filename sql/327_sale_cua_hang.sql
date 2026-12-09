-- =====================================================================================================
-- 327 — SALE CỬA HÀNG (NEW - 327, app 3.185.0) — chiến dịch bán hàng sale tại cửa hàng có DT thấp
--   Anh triển khai bán sản phẩm sale đặc biệt tại 40 cửa hàng DT < 60tr/tháng.
--   Các mã hàng trước đây bị thu hồi / không được xin → giờ mở lại cho CH trong danh sách.
--   Cần: quản lý CH + SP sale, mở khóa đề nghị hàng, theo dõi & báo cáo riêng (trước/sau triển khai).
-- =====================================================================================================
set search_path = chiahang, public;

-- ===== 1) Bảng chiến dịch =====
create table if not exists chiahang.sale_ch (
  id serial primary key,
  ten text not null default 'Sale cửa hàng',
  mo_ta text,
  bat_dau date not null default current_date,
  trang_thai text not null default 'dang_chay',  -- dang_chay | tam_dung | ket_thuc
  tao_luc timestamptz not null default now()
);

-- ===== 2) Cửa hàng tham gia =====
create table if not exists chiahang.sale_ch_ds (
  id serial primary key,
  chien_dich_id int not null default 1 references chiahang.sale_ch(id),
  ma_ch text not null,
  khu_vuc text,
  dt_tb_thang numeric,         -- DT TB tháng (từ file, tham khảo)
  bat_dau date,                -- ngày bắt đầu tham gia (để so sánh trước/sau)
  ghi_chu text,
  tao_luc timestamptz not null default now(),
  unique (chien_dich_id, ma_ch)
);

-- ===== 3) Sản phẩm sale =====
create table if not exists chiahang.sale_ch_sp (
  id serial primary key,
  chien_dich_id int not null default 1 references chiahang.sale_ch(id),
  barcode text not null,
  sku text,
  ma_tham_chieu text,          -- mã cũ / mã tham chiếu
  ma_me text,                  -- mã sản xuất (nhóm)
  nganh text,                  -- BH / NV
  gia_goc numeric,
  gia_sale numeric,
  ngay_ap_dung date,
  tao_luc timestamptz not null default now(),
  unique (chien_dich_id, barcode)
);

create index if not exists idx_sale_ch_sp_bc on chiahang.sale_ch_sp (barcode);
create index if not exists idx_sale_ch_ds_mch on chiahang.sale_ch_ds (ma_ch);

-- ===== 4) Nạp dữ liệu từ file (gọi 1 lần hoặc khi anh cập nhật danh sách) =====
-- p_loai = 'cua_hang' | 'san_pham'
-- p_ds = jsonb array
create or replace function chiahang.fn_sale_ch_nap(p_loai text, p_ds jsonb, p_chien_dich int default 1)
returns jsonb language plpgsql security definer set search_path = chiahang, public as $$
declare
  r jsonb; v_them int := 0; v_cap int := 0;
begin
  if p_loai = 'cua_hang' then
    for r in select * from jsonb_array_elements(p_ds)
    loop
      insert into sale_ch_ds (chien_dich_id, ma_ch, khu_vuc, dt_tb_thang, bat_dau)
      values (p_chien_dich, r->>'ma_ch', r->>'khu_vuc', (r->>'dt_tb_thang')::numeric, coalesce((r->>'bat_dau')::date, current_date))
      on conflict (chien_dich_id, ma_ch) do update set
        khu_vuc = excluded.khu_vuc, dt_tb_thang = excluded.dt_tb_thang,
        bat_dau = coalesce(excluded.bat_dau, sale_ch_ds.bat_dau);
      if found then v_them := v_them + 1; end if;
    end loop;
  elsif p_loai = 'san_pham' then
    for r in select * from jsonb_array_elements(p_ds)
    loop
      insert into sale_ch_sp (chien_dich_id, barcode, sku, ma_tham_chieu, ma_me, nganh, gia_goc, gia_sale, ngay_ap_dung)
      values (p_chien_dich, r->>'barcode', r->>'sku', r->>'mtc', r->>'ma_me', r->>'nganh',
              (r->>'gia_goc')::numeric, (r->>'gia_sale')::numeric, (r->>'ngay')::date)
      on conflict (chien_dich_id, barcode) do update set
        sku = excluded.sku, ma_tham_chieu = excluded.ma_tham_chieu, ma_me = excluded.ma_me,
        nganh = excluded.nganh, gia_goc = excluded.gia_goc, gia_sale = excluded.gia_sale,
        ngay_ap_dung = coalesce(excluded.ngay_ap_dung, sale_ch_sp.ngay_ap_dung);
      if found then v_them := v_them + 1; end if;
    end loop;
  end if;
  return jsonb_build_object('loai', p_loai, 'so', v_them);
end $$;

-- ===== 5) Hàm báo cáo chính cho app =====
-- Trả: thống kê tổng, bán theo ngày (đường doanh số), bán theo SP (xếp hạng ABCD), bán theo CH, so sánh trước/sau
create or replace function chiahang.fn_sale_ch_bao_cao(p_token uuid, p_tu date default null, p_den date default null,
  p_ma_ch text default null, p_khu_vuc text default null, p_chien_dich int default 1)
returns jsonb language plpgsql stable security definer set search_path = chiahang, public as $$
declare
  u jsonb;
  v_den date := coalesce(p_den, current_date);
  v_tu date := coalesce(p_tu, current_date - 29);
  v_so_ngay int;
begin
  u := _fn_dt_u(p_token);
  if not coalesce((u->>'ql')::boolean, false) then raise exception 'Chỉ Điều phối / Quản trị'; end if;
  v_so_ngay := greatest(1, v_den - v_tu + 1);

  return (
  with
  dsch as (select d.ma_ch, d.khu_vuc, d.dt_tb_thang, d.bat_dau, c.ten ten_ch
           from sale_ch_ds d join cua_hang c on c.ma_ch = d.ma_ch
           where d.chien_dich_id = p_chien_dich
             and (p_ma_ch is null or d.ma_ch = p_ma_ch)
             and (p_khu_vuc is null or d.khu_vuc = p_khu_vuc)),
  dssp as (select s.barcode, s.sku, s.ma_tham_chieu, s.ma_me, s.nganh, s.gia_goc, s.gia_sale
           from sale_ch_sp s where s.chien_dich_id = p_chien_dich),
  -- Bán hàng trong kỳ: TẤT CẢ SP (không chỉ SP sale) của các CH sale
  ban as (select b.ngay, b.ma_ch, b.barcode, b.so_luong, b.gia_sale as gia_ban, b.ma_tham_chieu,
                 dssp.barcode is not null as la_sale, dssp.gia_sale as gia_sale_cd, dssp.nganh as nganh_sale
          from ban_hang b join dsch on dsch.ma_ch = b.ma_ch
          left join dssp on dssp.barcode = b.barcode
          where b.ngay between v_tu and v_den),
  -- Tổng quan
  tq as (select count(*) so_dong, sum(so_luong) sl, sum(so_luong * gia_ban) dt,
                count(*) filter (where la_sale) so_dong_sale, sum(so_luong) filter (where la_sale) sl_sale,
                sum(so_luong * gia_ban) filter (where la_sale) dt_sale,
                count(distinct ma_ch) so_ch
         from ban),
  -- Bán theo ngày (biểu đồ)
  theo_ngay as (select ngay, sum(so_luong) sl, sum(so_luong * gia_ban) dt,
                       sum(so_luong) filter (where la_sale) sl_sale, sum(so_luong * gia_ban) filter (where la_sale) dt_sale
                from ban group by ngay order by ngay),
  -- Bán theo SP sale (xếp hạng)
  theo_sp as (select b.barcode, max(b.ma_tham_chieu) mtc, max(dssp.ma_me) ma_me, max(dssp.nganh) nganh,
                     max(dssp.gia_goc) gia_goc, max(dssp.gia_sale) gia_sale,
                     sum(b.so_luong) sl, sum(b.so_luong * b.gia_ban) dt, count(distinct b.ma_ch) so_ch
              from ban b join dssp on dssp.barcode = b.barcode
              group by b.barcode),
  -- ABCD trên SP sale
  sp_xh as (select *, sum(dt) over (order by dt desc) / nullif(sum(dt) over (), 0) tl_tich
            from theo_sp),
  sp_abcd as (select *, case when tl_tich <= 0.7 then 'A' when tl_tich <= 0.9 then 'B' when tl_tich <= 0.97 then 'C' else 'D' end hang from sp_xh),
  -- Bán theo CH
  theo_ch as (select b.ma_ch, max(dsch.ten_ch) ten, max(dsch.khu_vuc) kv, max(dsch.dt_tb_thang) dt_tb,
                     sum(b.so_luong) sl, sum(b.so_luong * b.gia_ban) dt,
                     sum(b.so_luong) filter (where b.la_sale) sl_sale, sum(b.so_luong * b.gia_ban) filter (where b.la_sale) dt_sale
              from ban b join dsch on dsch.ma_ch = b.ma_ch
              group by b.ma_ch),
  -- So sánh trước / sau triển khai (mỗi CH: lấy bat_dau làm mốc, so N ngày trước vs N ngày sau)
  ss as (select ch.ma_ch, ch.ten_ch, ch.khu_vuc, ch.bat_dau,
                (select coalesce(sum(b2.so_luong), 0) from ban_hang b2 where b2.ma_ch = ch.ma_ch and b2.ngay between ch.bat_dau - v_so_ngay and ch.bat_dau - 1) sl_truoc,
                (select coalesce(sum(b2.so_luong * b2.gia_sale), 0) from ban_hang b2 where b2.ma_ch = ch.ma_ch and b2.ngay between ch.bat_dau - v_so_ngay and ch.bat_dau - 1) dt_truoc,
                (select coalesce(sum(b2.so_luong), 0) from ban_hang b2 where b2.ma_ch = ch.ma_ch and b2.ngay between ch.bat_dau and v_den) sl_sau,
                (select coalesce(sum(b2.so_luong * b2.gia_sale), 0) from ban_hang b2 where b2.ma_ch = ch.ma_ch and b2.ngay between ch.bat_dau and v_den) dt_sau
         from dsch ch),
  -- Khu vực
  kv as (select khu_vuc, count(*) so_ch from dsch group by khu_vuc order by khu_vuc)
  select jsonb_build_object(
    'tu', v_tu, 'den', v_den, 'so_ngay', v_so_ngay,
    'tq', (select to_jsonb(tq) from tq),
    'theo_ngay', coalesce((select jsonb_agg(to_jsonb(x) order by x.ngay) from theo_ngay x), '[]'),
    'theo_sp', coalesce((select jsonb_agg(to_jsonb(x) order by x.dt desc nulls last) from sp_abcd x), '[]'),
    'theo_ch', coalesce((select jsonb_agg(to_jsonb(x) order by x.dt desc nulls last) from theo_ch x), '[]'),
    'so_sanh', coalesce((select jsonb_agg(to_jsonb(x) order by x.dt_sau desc nulls last) from ss x), '[]'),
    'khu_vuc', coalesce((select jsonb_agg(to_jsonb(x)) from kv x), '[]'),
    'chien_dich', (select to_jsonb(c) from sale_ch c where c.id = p_chien_dich),
    'ds_ch', coalesce((select jsonb_agg(jsonb_build_object('ma_ch', ma_ch, 'ten', ten_ch, 'kv', khu_vuc) order by ten_ch) from dsch), '[]')
  ));
end $$;

grant execute on function chiahang.fn_sale_ch_nap(text, jsonb, int) to anon, authenticated;
grant execute on function chiahang.fn_sale_ch_bao_cao(uuid, date, date, text, text, int) to anon, authenticated;

-- ===== 6) Hàm kiểm tra CH có trong chiến dịch sale (cho đề nghị hàng) =====
-- Trả danh sách barcode SP sale nếu CH tham gia; null nếu không
create or replace function chiahang.fn_sale_ch_kiem(p_ma_ch text, p_chien_dich int default 1)
returns jsonb language sql stable security definer set search_path = chiahang, public as $$
  select case when exists (select 1 from sale_ch_ds where ma_ch = p_ma_ch and chien_dich_id = p_chien_dich)
    then (select jsonb_agg(jsonb_build_object('bc', barcode, 'mtc', ma_tham_chieu, 'gia', gia_sale, 'nganh', nganh))
          from sale_ch_sp where chien_dich_id = p_chien_dich)
    else null end;
$$;

grant execute on function chiahang.fn_sale_ch_kiem(text, int) to anon, authenticated;
