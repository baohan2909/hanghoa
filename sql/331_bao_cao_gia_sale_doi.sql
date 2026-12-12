-- =====================================================================================================
-- 331 — BÁO CÁO HÀNG HÓA: ĐỘI SALE TÍNH THEO GIÁ SALE (NEW - 331, app 3.192.0, 12/12/2026)
--   Anh yêu cầu 12/12/2026: "Trong đội sale thì phải có số liệu tính theo giá sale, không phải giá niêm yết".
--   Từ SQL 323, mức giá (bc_d1.g) = giá niêm yết cho MỌI nguồn → khi xem phạm vi Đội sale, khối "Giá niêm yết",
--   cột giá, cây ngành › nhóm › mức giá, tồn theo giá bán đội… đều ra giá niêm yết (sai với đội sale).
--   Sửa:
--     (1) bc_d1 thêm cột gb = giá bán thật (giá sale trên phiếu, làm tròn 1.000đ) — nguồn 'd' (đội sale) và 'c' (cửa hàng, để xem
--         nhóm "Cửa hàng sale" theo giá sale); nguồn online để trống.
--         Cột g (giá niêm yết) GIỮ NGUYÊN → xem toàn công ty / kênh khác vẫn theo giá niêm yết như anh chốt 07/12.
--     (2) _fn_xb_nap ghi thêm gb khi nạp nguồn 'd'.
--     (3) Điền gb cho dữ liệu cũ nguồn 'd' + 'c' từ bảng đệm xb_dong (UPDATE, không xóa dòng, không đụng xb_dong / bc_d0).
--         Kiểm 12/12 trước khi chạy: dựng lại từ xb_dong ra ĐÚNG y hệt bc_d1 hiện có (md5 khớp: d 50017a83…, c 331279b6…;
--         d 92.208 dòng, c 217.138 dòng) và thêm gb KHÔNG tách thêm dòng nào → cập nhật theo khóa dòng là an toàn.
--     (4) fn_bc_ban / fn_bc_sp / fn_bc_kh / fn_bc_ton: phạm vi Đội sale (ds, ds:…) → mức giá = coalesce(gb, g); trả thêm cờ 'gds' cho app.
--         Tồn của đội: giá sale bán nhiều nhất 60 ngày của mã (như cũ, nay lấy đúng giá sale), KHÔNG làm tròn 10.000đ nữa.
--   Sửa hàm bằng cách thay chuỗi trên định nghĩa đang chạy (pg_get_functiondef) — mỗi chuỗi phải khớp đúng 1 lần, không thì dừng.
-- ĐÃ CHẠY 12/12/2026 ~12:30 — sau khi chạy: c 217.138 dòng (216.878 có gb), d 92.208 dòng (92.200 có gb), tổng số lượng không đổi.
--   Đội sale 30/11 – 12/12, mũ BH theo giá sale: 250k 19.237 · 400k 7.693 · 500k 3.601 · 350k 1.068 · 150k 279 · 200k 137 · 300k 32.
-- =====================================================================================================
set search_path = chiahang, public;

alter table chiahang.bc_d1 add column if not exists gb int;

create or replace function pg_temp._fn_331_thay(p_ham regprocedure, p_cap text[][])
returns void language plpgsql as $$
declare d text := pg_get_functiondef(p_ham); i int; n int;
begin
  for i in 1 .. array_length(p_cap, 1) loop
    n := (length(d) - length(replace(d, p_cap[i][1], ''))) / length(p_cap[i][1]);
    if n <> 1 then raise exception '331: % — chuỗi % khớp % lần', p_ham, i, n; end if;
    d := replace(d, p_cap[i][1], p_cap[i][2]);
  end loop;
  execute d;
end $$;

-- (2) nạp: thêm gb
select pg_temp._fn_331_thay('chiahang._fn_xb_nap(text, date[])', array[
  ['coalesce(gm.gny, gmm.gny, round(x.gia, -4)::int) g,',
   'coalesce(gm.gny, gmm.gny, round(x.gia, -4)::int) g, case when p_nguon in (''d'', ''c'') and x.gia > 0 then round(x.gia, -3)::int end gb,   -- NEW - 331: giá bán thật'],
  ['insert into bc_d1 (ngay, nguon, nhom, con, mm, mact, g, ng, sl, dt, n, tra, cuoi)',
   'insert into bc_d1 (ngay, nguon, nhom, con, mm, mact, g, gb, ng, sl, dt, n, tra, cuoi)'],
  ['select x.ngay, p_nguon, x.nhom, x.con, x.mm, x.mact, x.g, x.ng, sum(x.sl)',
   'select x.ngay, p_nguon, x.nhom, x.con, x.mm, x.mact, x.g, x.gb, x.ng, sum(x.sl)'],
  ['group by x.ngay, x.nhom, x.con, x.mm, x.mact, x.g, x.ng returning 1',
   'group by x.ngay, x.nhom, x.con, x.mm, x.mact, x.g, x.gb, x.ng returning 1']]);

-- (4a) bán
select pg_temp._fn_331_thay('chiahang.fn_bc_ban(uuid, jsonb)', array[
  ['(case when v_cap = ''ma'' then d.mact else '''' end) collate "C" mc, d.g, d.sz collate "C" sz',
   '(case when v_cap = ''ma'' then d.mact else '''' end) collate "C" mc, case when (P->>''k'') = ''ds'' or (P->>''k'') like ''ds:%'' then coalesce(d.gb, d.g) else d.g end g, d.sz collate "C" sz'],
  ['''pv'', P - ''ss'', ''L'', L, ''cho'', v_cho,',
   '''pv'', P - ''ss'', ''L'', L, ''cho'', v_cho, ''gds'', (P->>''k'') = ''ds'' or (P->>''k'') like ''ds:%'',']]);

-- (4b) chi tiết 1 mã
select pg_temp._fn_331_thay('chiahang.fn_bc_sp(uuid, jsonb, text)', array[
  ['select d.ngay, d.nhom, d.con, d.mm, d.mact, d.g, d.sl, d.dt, d.ngay >= v_tu ky,',
   'select d.ngay, d.nhom, d.con, d.mm, d.mact, case when (P->>''k'') = ''ds'' or (P->>''k'') like ''ds:%'' then coalesce(d.gb, d.g) else d.g end g, d.sl, d.dt, d.ngay >= v_tu ky,'],
  ['''k'', p_k, ''cap'', v_cap, ''pv'', P - ''ss'', ''L'', L, ''co0'', v_co0,',
   '''k'', p_k, ''cap'', v_cap, ''pv'', P - ''ss'', ''L'', L, ''co0'', v_co0, ''gds'', (P->>''k'') = ''ds'' or (P->>''k'') like ''ds:%'',']]);

-- (4c) kết hợp bán + tồn
select pg_temp._fn_331_thay('chiahang.fn_bc_kh(uuid, jsonb)', array[
  ['d.g, d.sz collate "C" sz, d.ng collate "C" ng',
   'case when v_gds then coalesce(d.gb, d.g) else d.g end g, d.sz collate "C" sz, d.ng collate "C" ng'],
  ['select d.mm, d.g, sum(d.sl) s from bc_d1 d where v_gds and d.nguon = ''d'' and d.ngay > v_hn - 60 and d.g > 0 and d.sl > 0 group by 1, 2',
   'select d.mm, coalesce(d.gb, d.g) g, sum(d.sl) s from bc_d1 d where v_gds and d.nguon = ''d'' and d.ngay > v_hn - 60 and coalesce(d.gb, d.g) > 0 and d.sl > 0 group by 1, 2'],
  ['round(case when v_gds then coalesce(dg.g, y.gny) else y.gny end, -4)::int g',
   '(case when v_gds and dg.g is not null then dg.g else round(y.gny, -4)::int end) g']]);

-- (4d) tồn
select pg_temp._fn_331_thay('chiahang.fn_bc_ton(uuid, jsonb)', array[
  ['select d.mm, d.g, sum(d.sl) s from bc_d1 d where v_gds and d.nguon = ''d'' and d.ngay > v_hn - 60 and d.g > 0 and d.sl > 0 group by 1, 2',
   'select d.mm, coalesce(d.gb, d.g) g, sum(d.sl) s from bc_d1 d where v_gds and d.nguon = ''d'' and d.ngay > v_hn - 60 and coalesce(d.gb, d.g) > 0 and d.sl > 0 group by 1, 2'],
  ['round(case when v_gds then coalesce(dg.g, y.gny) else y.gny end, -4)::int g',
   '(case when v_gds and dg.g is not null then dg.g else round(y.gny, -4)::int end) g']]);

-- (3) điền gb cho dữ liệu cũ (cùng khóa với lượt làm mới → chờ lượt đang chạy xong). Giữ nguyên cách tính của _fn_xb_nap.
do $do$
begin
  perform pg_advisory_xact_lock(hashtext('chiahang.xb_lam'));
  with gm as materialized (
    select upper(regexp_replace(p.ma_tham_chieu, '^NS[0-9]{3}', '', 'i')) mact, max(p.gia_niem_yet)::int gny
    from chiahang.san_pham p where coalesce(p.gia_niem_yet, 0) > 0 and coalesce(btrim(p.ma_tham_chieu), '') <> '' group by 1),
  gmm as materialized (
    select coalesce(nullif(chiahang._fn_nh_ma_me(p.ma_tham_chieu), ''), p.ma_tham_chieu) mm, max(p.gia_niem_yet)::int gny
    from chiahang.san_pham p where coalesce(p.gia_niem_yet, 0) > 0 and coalesce(btrim(p.ma_tham_chieu), '') <> '' group by 1),
  x0 as materialized (
    select x.*, upper(regexp_replace(x.ma, '^NS[0-9]{3}', '', 'i')) mact from chiahang.xb_dong x where x.nguon in ('c', 'd')),
  x as materialized (
    select x.nguon, x.ngay, x.nhom, x.con, x.mm, x.mact, coalesce(gm.gny, gmm.gny, round(x.gia, -4)::int) g,
      case when x.gia > 0 then round(x.gia, -3)::int end gb, coalesce(s.ng, x.ng0) ng, (x.gia = 0 and coalesce(s.ng, x.ng0) = 'PK') tang
    from x0 x left join chiahang.xb_sp s on s.mm = x.mm left join gm on gm.mact = x.mact left join gmm on gmm.mm = x.mm),
  r as (select x.nguon, x.ngay, x.nhom, x.con, x.mm, x.mact, x.g, x.ng, max(x.gb) gb from x where not x.tang group by 1, 2, 3, 4, 5, 6, 7, 8)
  update chiahang.bc_d1 d set gb = r.gb from r
  where d.nguon = r.nguon and d.ngay = r.ngay and d.nhom = r.nhom and d.con = r.con and d.mm = r.mm and d.mact = r.mact and d.g = r.g and d.ng = r.ng
    and d.gb is distinct from r.gb;
end $do$;
