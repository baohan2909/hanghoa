-- NEW - 3.206.0 (16/12/2026): CHIA HÀNG CỬA HÀNG SALE — dữ liệu cho bảng chia (sản phẩm theo hàng, cửa hàng theo cột)
--   · Cửa hàng: danh sách cửa hàng sale của chiến dịch (sale_ch_ds — nhập ở Sale cửa hàng › Quản lý, bổ sung được)
--   · Hàng: CHỈ mã trong danh sách hàng sale (sale_ch_sp) — kho nguồn theo ngành: BH → kho_tong_ma.BH_SALE, NV → NV_SALE
--   · Tồn: tồn KHẢ DỤNG của kho nguồn (_fn_ton_kd: tồn thực − chờ xuất − đã xuất chưa cập nhật − tạm giữ − giữ hàng)
--   · Kèm tồn hiện có của từng mã tại từng cửa hàng sale (để khỏi chia trùng)
-- Tạo đơn: app gom mỗi (kho nguồn × cửa hàng) = 1 đơn → hộp gửi Odoo dùng chung (fn_odoo_chuan_bi kiểm quyền, kiểm vượt tồn).
-- Chỉ đọc. Không DROP, không DELETE.
create or replace function chiahang.fn_chia_sale_du_lieu(p_token uuid, p_chien_dich integer default 1)
returns jsonb language plpgsql stable security definer set search_path = chiahang, public set statement_timeout = '30s' as $$
declare u jsonb; v_kho jsonb; v_bh text; v_nv text; v jsonb;
begin
  u := _fn_dt_u(p_token);
  if not coalesce((u->>'ql')::boolean, false) then raise exception 'Chỉ Điều phối / Quản trị dùng được chia hàng cửa hàng sale'; end if;
  select gia_tri into v_kho from tham_so where key = 'kho_tong_ma' and pham_vi = 'GLOBAL';
  v_bh := v_kho->>'BH_SALE'; v_nv := v_kho->>'NV_SALE';
  if v_bh is null or v_nv is null then raise exception 'Chưa cấu hình kho sale (tham số kho_tong_ma: BH_SALE / NV_SALE)'; end if;
  with sp as materialized (
    select s.barcode, coalesce(nullif(p.ma_tham_chieu, ''), s.ma_tham_chieu, s.barcode) ma, s.ma_me, s.nganh,
      coalesce(nullif(s.sku, ''), nullif(p.sku, ''), dm.sku, '') sku, dm.ten, p.hinh_url hinh,
      round(s.gia_goc)::int gia_goc, round(s.gia_sale)::int gia_sale,
      case when s.nganh = 'NV' then v_nv else v_bh end kho
    from sale_ch_sp s left join san_pham p on p.barcode = s.barcode left join sp_danh_muc dm on dm.barcode = s.barcode
    where s.chien_dich_id = p_chien_dich),
  kd as materialized (select * from _fn_ton_kd(array[v_bh, v_nv], array(select sp.barcode from sp))),
  so as materialized (   -- thứ tự cố định (tồn khả dụng giảm dần) — 'ton_ch' dùng số thứ tự này cho nhẹ
    select sp.*, coalesce(kd.kha_dung, 0) kha_dung, coalesce(kd.ton_thuc, 0) ton_thuc,
      coalesce(kd.cho_xuat, 0) + coalesce(kd.xuat_chua_cn, 0) + coalesce(kd.tam_giu, 0) + coalesce(kd.giu_excel, 0) dang_giu,
      (row_number() over (order by coalesce(kd.kha_dung, 0) desc, sp.ma) - 1)::int i
    from sp left join kd on kd.kho = sp.kho and kd.barcode = sp.barcode),
  ch as materialized (
    select d.ma_ch, c.ten, coalesce(d.khu_vuc, c.khu_vuc) kv, d.nhom, d.bat_dau, coalesce(c.hoat_dong, true) hd
    from sale_ch_ds d join cua_hang c on c.ma_ch = d.ma_ch where d.chien_dich_id = p_chien_dich)
  select jsonb_build_object(
    'kho', jsonb_build_object('BH', v_bh, 'NV', v_nv),
    'luc_ton', (select max(kd.snap) from kd),
    -- [barcode, ma, ma_me, nganh, sku, ten, hinh, gia_goc, gia_sale, kho, kha_dung, ton_thuc, dang_giu]
    'sp', coalesce((select jsonb_agg(jsonb_build_array(so.barcode, so.ma, so.ma_me, so.nganh, so.sku, so.ten, so.hinh, so.gia_goc, so.gia_sale, so.kho,
              so.kha_dung, so.ton_thuc, so.dang_giu) order by so.i) from so), '[]'::jsonb),
    -- [ma_ch, ten, kv, nhom, bat_dau, hoat_dong]
    'ch', coalesce((select jsonb_agg(jsonb_build_array(ch.ma_ch, ch.ten, regexp_replace(coalesce(ch.kv, ''), '^Khu vực\s*', ''), ch.nhom, ch.bat_dau, ch.hd)
            order by ch.kv, ch.ten) from ch), '[]'::jsonb),
    -- { ma_ch: [[số thứ tự mã trong 'sp', tồn], …] } — tồn hiện có tại cửa hàng (chỉ mã sale, chỉ số dương)
    'ton_ch', coalesce((select jsonb_object_agg(z.ma_ch, z.a) from (
              select t.ma_ch, jsonb_agg(jsonb_build_array(so.i, t.ton_hien_tai) order by so.i) a
              from ton_kho t join so on so.barcode = t.barcode
              where t.ma_ch in (select ch.ma_ch from ch) and t.ton_hien_tai > 0 group by t.ma_ch) z), '{}'::jsonb))
  into v;
  return v;
end $$;
grant execute on function chiahang.fn_chia_sale_du_lieu(uuid, integer) to anon, authenticated;

-- Kiểm tra (chạy được không cần đăng nhập: gọi phần lõi qua bảng)
select to_regprocedure('chiahang.fn_chia_sale_du_lieu(uuid,integer)') is not null co_ham;
