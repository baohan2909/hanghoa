-- =====================================================================================================
-- 329 — ĐỘI SALE · "PHIẾU ĐÃ CHIA" TẢI QUÁ CHẬM → HẾT GIỜ (NEW - 329, 11/12/2026)
--   Sự cố: Điều phối NS00074 không mở được thẻ Phiếu đã chia để gửi Odoo phiếu Sale Đội 07 (DS261211-142942-D07).
--   Nguyên nhân: fn_ds_phieu_ds mất ~14,7 giây (giới hạn app 3 giây):
--     · ds_phieu_ct (9.940 dòng) KHÔNG có chỉ mục theo phieu_id → mỗi phiếu (456 phiếu / 30 ngày) quét toàn bảng 6 lần;
--     · kiểm "Odoo đã huỷ" (_fn_ds_odoo_huy) chạy cho TỪNG DÒNG (~10.000 lần) ở fn_ds_phieu_ds và 2 lần × 3.070 dòng
--       ở fn_ds_giu_cap_nhat (chạy đầu mỗi lần mở thẻ), trong khi chỉ ~20 phiếu thật sự có đơn Odoo bị huỷ.
--   Sửa (CHỈ tăng tốc — kết quả giữ nguyên, đã đối chiếu chữ ký md5 trước / sau):
--     1) chỉ mục ds_phieu_ct(phieu_id), ds_phieu(tao_luc);
--     2) lấy trước danh sách phiếu có ÍT NHẤT 1 đơn Odoo đã huỷ (v_huy); chỉ phiếu trong danh sách mới kiểm từng dòng.
--        Tương đương tuyệt đối: _fn_ds_odoo_huy chỉ đúng khi tồn tại đơn Odoo của phiếu có odoo_name và đã huỷ.
-- ĐÃ CHẠY 11/12/2026
-- =====================================================================================================
create index if not exists idx_dspct_phieu on chiahang.ds_phieu_ct (phieu_id);
create index if not exists idx_dsphieu_tao_luc on chiahang.ds_phieu (tao_luc desc);

do $va$
declare
  d text; i int; so int; va text[][];
  ham text[] := array['chiahang.fn_ds_giu_cap_nhat()', 'chiahang.fn_ds_phieu_ds(integer)'];
  k int;
begin
  for k in 1 .. 2 loop
    d := pg_get_functiondef(ham[k]::regprocedure);
    if strpos(d, 'v_huy') > 0 then raise notice '% đã vá 329 — bỏ qua', ham[k]; continue; end if;
    if k = 1 then
      va := array[
        array['declare m record; l record; v_cur int; v_giam int; v_lay int; n int := 0;',
              'declare m record; l record; v_cur int; v_giam int; v_lay int; n int := 0; v_huy text[];  -- NEW - 329'],
        array['perform pg_advisory_xact_lock(hashtext(''ds_giu''));',
              'perform pg_advisory_xact_lock(hashtext(''ds_giu''));' || chr(10) ||
              '  -- NEW - 329: phiếu đang giữ có ÍT NHẤT 1 đơn Odoo đã huỷ — chỉ những phiếu này mới cần kiểm từng dòng' || chr(10) ||
              '  v_huy := array(select distinct o.tai_lieu_nguon from odoo_don o join ds_phieu x on x.ma_phieu = o.tai_lieu_nguon' || chr(10) ||
              '                 where x.trang_thai = ''xac_nhan'' and x.nguon in (''SA'', ''PK'') and o.odoo_name is not null and _fn_odoo_don_da_huy(o.id));'],
        array['and _fn_ds_odoo_huy(p.ma_phieu, c.tu_kho, c.ma_ch);',
              'and p.ma_phieu = any(v_huy) and _fn_ds_odoo_huy(p.ma_phieu, c.tu_kho, c.ma_ch);  -- NEW - 329'],
        array['and not exists (select 1 from ds_phieu_ct c where c.phieu_id = p.id and not _fn_ds_odoo_huy(p.ma_phieu, c.tu_kho, c.ma_ch));',
              'and p.ma_phieu = any(v_huy)  -- NEW - 329' || chr(10) ||
              '    and not exists (select 1 from ds_phieu_ct c where c.phieu_id = p.id and not _fn_ds_odoo_huy(p.ma_phieu, c.tu_kho, c.ma_ch));']
      ];
    else
      va := array[
        array['declare v jsonb;', 'declare v jsonb; v_huy text[];  -- NEW - 329'],
        array['perform fn_ds_giu_cap_nhat();',
              'perform fn_ds_giu_cap_nhat();' || chr(10) ||
              '  -- NEW - 329: phiếu trong kỳ có ÍT NHẤT 1 đơn Odoo đã huỷ — chỉ những phiếu này mới kiểm từng dòng' || chr(10) ||
              '  v_huy := array(select distinct o.tai_lieu_nguon from odoo_don o join ds_phieu x on x.ma_phieu = o.tai_lieu_nguon' || chr(10) ||
              '                 where x.tao_luc > now() - make_interval(days => p_ngay) and o.odoo_name is not null and _fn_odoo_don_da_huy(o.id));'],
        array['exists (select 1 from ds_phieu_ct c where c.phieu_id = p.id and _fn_ds_odoo_huy(p.ma_phieu, c.tu_kho, c.ma_ch)) odoo_huy',
              '(p.ma_phieu = any(v_huy) and exists (select 1 from ds_phieu_ct c where c.phieu_id = p.id and _fn_ds_odoo_huy(p.ma_phieu, c.tu_kho, c.ma_ch))) odoo_huy'],
        array['(select string_agg(distinct o.odoo_name, '', '') from odoo_don o where o.tai_lieu_nguon = p.ma_phieu',
              'case when p.ma_phieu = any(v_huy) then (select string_agg(distinct o.odoo_name, '', '') from odoo_don o where o.tai_lieu_nguon = p.ma_phieu'],
        array['_fn_odoo_don_da_huy(o.id)) odoo_huy_ten', '_fn_odoo_don_da_huy(o.id)) end odoo_huy_ten']
      ];
    end if;
    for i in 1 .. array_length(va, 1) loop
      so := (length(d) - length(replace(d, va[i][1], ''))) / length(va[i][1]);
      if so <> 1 then raise exception '% — đoạn vá % khớp % lần (cần đúng 1): %', ham[k], i, so, va[i][1]; end if;
      d := replace(d, va[i][1], va[i][2]);
    end loop;
    execute d;
  end loop;
end $va$;
analyze chiahang.ds_phieu_ct; analyze chiahang.ds_phieu;
