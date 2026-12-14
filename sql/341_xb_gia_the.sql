-- NEW - 3.201.0 (14/12/2026, đã chạy): THEO DÕI HÀNG BÁN — giá trên thẻ Vừa bán
-- fn_xb_chuoi: mỗi dòng thêm phần tử 9 = giá bán 1 sản phẩm (xb_dong.gia), phần tử 10 = giá niêm yết (san_pham.gia_niem_yet)
--   · giá bán < giá niêm yết → thẻ hiện giá sale (hồng) + giá niêm yết gạch ngang · bằng → giá chính · 0 → "Tặng" (túi giấy, túi vải, bao…)
--   · _fn_xb_dong không trả gia / noi → nối xb_dong theo id (khoá chính) SAU khi đã cắt 300 dòng (dd), bỏ truy vấn con noi của 3.200.0
-- Không DROP, không DELETE. Đã thử trên bản sao tạm (pg_temp) trước khi vá hàm thật.
do $$
declare f text := pg_get_functiondef('chiahang.fn_xb_chuoi(uuid,jsonb,jsonb,text,integer)'::regprocedure);
  cu1 text := 'k.sl, case when k.nhom = ''ds'' then (select d.noi from xb_dong d where d.id = k.id) end)';
  moi1 text := 'k.sl, case when k.nhom = ''ds'' then dd.noi end, dd.gia, (select max(s.gia_niem_yet)::int from san_pham s where s.ma_tham_chieu = k.ma))';
  cu2 text := 'into v, v_n from k;';
  moi2 text := 'into v, v_n from k left join xb_dong dd on dd.id = k.id;   -- NEW - 3.201.0: giá bán + giá niêm yết';
begin
  if f like '%dd.gia%' then return; end if;
  if (length(f) - length(replace(f, cu1, ''))) / length(cu1) <> 2 then raise exception 'cu1'; end if;
  if (length(f) - length(replace(f, cu2, ''))) / length(cu2) <> 2 then raise exception 'cu2'; end if;
  execute replace(replace(f, cu1, moi1), cu2, moi2);
end $$;
select pg_get_functiondef('chiahang.fn_xb_chuoi(uuid,jsonb,jsonb,text,integer)'::regprocedure) like '%dd.gia%' da_va;
