-- =====================================================================================================
-- 318 — PHIẾU XUẤT CON BỊ HUỶ TRÊN ODOO = PHIẾU HUỶ (NEW - 318, 03/12 — anh: "trạng thái huỷ ở Odoo thì phải trừ ra")
--   Kiểm 03/12 16:18 trên dữ liệu Odoo trả về: PDCK261253006 (Đội 29 → 21, 628 cái)
--     • phiếu điều chuyển (yêu cầu) vẫn state = "transfer"
--     • NHƯNG phiếu xuất con XKDC261271470 state = "cancel", mọi dòng hàng "cancel"  → trên Odoo hiện "Bị hủy".
--   App cũ chỉ xem state của phiếu yêu cầu → vẫn coi "Chờ sẵn sàng" → Đội 21 vẫn hiện 628 + 628 đang về.
--   Sửa fn_odoo_pk_ghi:
--     1. Có phiếu con mà TẤT CẢ phiếu con đều "cancel" (không phiếu nào xong / đang chạy) → coi như phiếu bị huỷ:
--        trạng thái "Chưa chuyển" / "Bị hủy" → không tính đang về, trả lại hàng đang giữ (fn_ton_dong_bo làm tiếp như phiếu huỷ thường).
--     2. Dòng hàng bị huỷ lẻ trong phiếu con còn hiệu lực → không cộng vào nhu cầu (đúng số kho thật sự chuyển).
--   Vẫn giữ state gốc của Odoo → app vẫn hỏi lại định kỳ (Odoo tạo phiếu con mới thì app thấy lại).
-- =====================================================================================================
do $do$
declare d text;
  o1 text := E'    if v_st in (''cancel'', ''cancelled'', ''canceled'') then v_tt := ''Chưa chuyển''; v_ct := ''Bị hủy'';';
  n1 text := E'    -- NEW - 318: mọi phiếu con (xuất / nhập) đều huỷ -> phiếu coi như huỷ dù phiếu yêu cầu vẫn "transfer"\n'
          || E'    if v_st not in (''done'', ''cancel'', ''cancelled'', ''canceled'')\n'
          || E'       and exists (select 1 from jsonb_array_elements(coalesce(d->''pickings'', ''[]''::jsonb)) p1)\n'
          || E'       and not exists (select 1 from jsonb_array_elements(coalesce(d->''pickings'', ''[]''::jsonb)) p1 where coalesce(p1->>''state'', '''') <> ''cancel'') then\n'
          || E'      v_tt := ''Chưa chuyển''; v_ct := ''Bị hủy'';\n'
          || E'    elsif v_st in (''cancel'', ''cancelled'', ''canceled'') then v_tt := ''Chưa chuyển''; v_ct := ''Bị hủy'';';
  o2 text := E'filter (where p->>''picking_type_label'' = ''transit_out'' and coalesce(p->>''state'', '''') <> ''cancel''), 0))::int nc_xk';
  n2 text := E'filter (where p->>''picking_type_label'' = ''transit_out'' and coalesce(p->>''state'', '''') <> ''cancel'' and coalesce(e->>''trang_thai'', '''') <> ''cancel''), 0))::int nc_xk';
  o3 text := E'filter (where p->>''picking_type_label'' = ''transit_in'' and coalesce(p->>''state'', '''') <> ''cancel''), 0))::int nc_nk';
  n3 text := E'filter (where p->>''picking_type_label'' = ''transit_in'' and coalesce(p->>''state'', '''') <> ''cancel'' and coalesce(e->>''trang_thai'', '''') <> ''cancel''), 0))::int nc_nk';
begin
  d := pg_get_functiondef('chiahang.fn_odoo_pk_ghi(jsonb)'::regprocedure);
  if (length(d) - length(replace(d, o1, ''))) / length(o1) <> 1 then raise exception 'mốc 1 không duy nhất'; end if;
  if (length(d) - length(replace(d, o2, ''))) / length(o2) <> 1 then raise exception 'mốc 2 không duy nhất'; end if;
  if (length(d) - length(replace(d, o3, ''))) / length(o3) <> 1 then raise exception 'mốc 3 không duy nhất'; end if;
  execute replace(replace(replace(d, o1, n1), o2, n2), o3, n3);
end $do$;
