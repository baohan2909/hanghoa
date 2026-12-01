-- ============================================================================
-- NEW - 312 (01/12): BÁO CÁO ĐỘI SALE — thẻ "Báo cáo" trong màn Đội Sale
--   fn_ds_bao_cao(token, từ, đến, từ kỳ trước, đến kỳ trước, đội)  — CHỈ ĐỌC, không ghi gì.
--   Nguồn:
--     · Bán: ban_hang_doi_sale (bỏ dòng không có mã tham chiếu, vd "chenh_lech_doi_hang")
--         sl = số lượng RÒNG (đã trừ hàng trả, dòng âm) · doanh thu = sl × giá sale (giá bán thật)
--         · giá niêm yết = sl × giá bán gốc (để biết giảm bao nhiêu %)
--     · Xuất cho đội: dieu_chuyen_kho, đội nhận = DOISALE*, tính SỐ ĐÃ XUẤT theo NGÀY XUẤT
--         nguồn: kho (SA / PK / TP…) · đội khác · cửa hàng / điểm bán (CH, DB)
--     · Tồn: ton_kho hiện tại (đội = DOISALE*, kho sale = SA05001 + SA05002)
--   Mã gộp size: bỏ đoạn cuối khi đúng là size chuẩn (giống tachSize ở app) — NS008ATG-XM156-M -> NS008ATG-XM156
--   Kỳ trước do app truyền (ngày -> hôm trước · tháng -> tháng trước cùng số ngày · khoảng -> khoảng liền trước)
--   Lọc đội: số tổng / theo ngày / theo mẫu áp đội đó; bảng xếp hạng đội LUÔN đủ mọi đội.
--   Tối đa 93 ngày mỗi lần (giữ máy chủ nhẹ) · statement_timeout 15s · đo: 1 ngày 0,4 giây · 1 tháng + kỳ trước 2 giây.
--   mau = mảng [0 mã gộp, 1 ngành, 2 nhóm (nganh_3), 3 ảnh, 4 bán, 5 doanh thu, 6 giá niêm yết × sl, 7 số đội bán, 8 ngày bán cuối,
--               9 bán kỳ trước, 10 tồn đội, 11 số đội đang giữ, 12 tồn kho sale (SA05001+SA05002), 13 xuất cho đội (mọi nguồn),
--               14 xuất từ kho, 15 {size: bán}, 16 hàng trả, 17 giá niêm yết, 18 giá sale, 19 doanh thu kỳ trước]
-- ============================================================================
create or replace function chiahang.fn_ds_bao_cao(p_token uuid, p_tu date, p_den date,
  p_tu2 date default null, p_den2 date default null, p_doi text default null)
returns jsonb language plpgsql stable security definer
set search_path to chiahang, public
set statement_timeout to '15s'
set work_mem to '8MB'   -- gộp bằng bảng băm trong bộ nhớ (mặc định 3,5 MB phải ghi đĩa) — chỉ riêng hàm này, vài chục nghìn dòng
as $$
declare
  u jsonb;
  v_nay date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
  v_den date; v_tu2 date; v_den2 date;
  v_doi text := nullif(trim(coalesce(p_doi, '')), '');
  v_kq jsonb;
begin
  u := _fn_dt_u(p_token);
  if not coalesce((u->>'ql')::boolean, false) then raise exception 'Chỉ Điều phối / Quản trị xem báo cáo đội sale'; end if;
  if p_tu is null or p_den is null or p_den < p_tu then raise exception 'Khoảng ngày không hợp lệ'; end if;
  if p_den - p_tu > 92 then raise exception 'Chọn tối đa 93 ngày mỗi lần'; end if;
  v_den := least(p_den, v_nay);
  v_tu2 := p_tu2;
  v_den2 := least(coalesce(p_den2, p_tu - 1), p_tu - 1, v_nay);
  if v_tu2 is not null and (v_den2 < v_tu2 or v_den2 - v_tu2 > 92) then v_tu2 := null; end if;

  with
  -- bán (kỳ này + kỳ trước) — GỘP SẴN theo KỲ × đội × mã (không theo ngày -> ít dòng, mọi bảng sau tính trên đây)
  a as (
    select h.ngay >= p_tu ky, h.ma_ch, h.ma_tham_chieu mtc, coalesce(nullif(h.nganh_1, ''), 'Khác') n1,
           sum(h.so_luong) sl, sum(h.so_luong * coalesce(h.gia_sale, 0)) dt, sum(h.so_luong * coalesce(h.gia_ban, 0)) gb,
           sum(greatest(-h.so_luong, 0)) tra, max(h.ngay) filter (where h.so_luong > 0) cuoi
    from ban_hang_doi_sale h
    where ((h.ngay between p_tu and v_den) or (v_tu2 is not null and h.ngay between v_tu2 and v_den2))
      and coalesce(h.ma_tham_chieu, '') <> ''
    group by 1, 2, 3, 4),
  -- mã -> mã gộp size (tách 1 lần cho mỗi mã, không làm từng dòng bán)
  mm as (
    select mtc, coalesce(substring(mtc from '(?i)^(.*)-(?:XXS|XS|S|M|L|XL|XXL|2XL|XXXL|3XL|4XL|FS|F)$'), mtc) g,
           coalesce(upper(substring(mtc from '(?i)-(XXS|XS|S|M|L|XL|XXL|2XL|XXXL|3XL|4XL|FS|F)$')), '') z
    from (select distinct mtc from a) q),
  bg as (select a.*, mm.g, mm.z from a join mm using (mtc)),
  bd as (select * from bg where v_doi is null or ma_ch = v_doi),   -- áp lọc đội
  -- theo NGÀY × đội × ngành (cho biểu đồ ngày + số ngày có bán của đội)
  dn as (
    select h.ngay, h.ma_ch, coalesce(nullif(h.nganh_1, ''), 'Khác') n1, h.ngay >= p_tu ky,
           sum(h.so_luong) sl, sum(h.so_luong * coalesce(h.gia_sale, 0)) dt
    from ban_hang_doi_sale h
    where ((h.ngay between p_tu and v_den) or (v_tu2 is not null and h.ngay between v_tu2 and v_den2))
      and coalesce(h.ma_tham_chieu, '') <> ''
    group by 1, 2, 3),
  dnd as (select * from dn where v_doi is null or ma_ch = v_doi),
  -- số đơn theo ngày × đội (1 đơn chỉ thuộc 1 đội 1 ngày -> cộng dồn được)
  o as (
    select h.ngay, h.ma_ch, h.ngay >= p_tu ky, count(distinct h.so_don) don
    from ban_hang_doi_sale h
    where ((h.ngay between p_tu and v_den) or (v_tu2 is not null and h.ngay between v_tu2 and v_den2))
      and coalesce(h.ma_tham_chieu, '') <> '' and h.so_luong > 0
    group by h.ngay, h.ma_ch),
  od as (select * from o where v_doi is null or ma_ch = v_doi),
  -- xuất cho đội (đã xuất, theo ngày xuất) — kỳ này + kỳ trước
  x as (
    select d.ma_ch, d.ma_kho_nguon nguon, coalesce(nullif(d.nganh_1, ''), 'Khác') n1, d.ma_tham_chieu mtc, d.sl_da_xuat sl,
           d.ngay_xuat, d.ngay_xuat >= p_tu ky, d.ma_phieu,
           case when d.ma_kho_nguon like 'DOISALE%' then 'doi' when d.ma_kho_nguon ~ '^(CH|DB)' then 'ch' else 'kho' end loai,
           coalesce(substring(d.ma_tham_chieu from '(?i)^(.*)-(?:XXS|XS|S|M|L|XL|XXL|2XL|XXXL|3XL|4XL|FS|F)$'), d.ma_tham_chieu, d.barcode) g
    from dieu_chuyen_kho d
    where d.ma_ch >= 'DOISALE' and d.ma_ch < 'DOISALF'
      and d.ngay_tao between least(p_tu, coalesce(v_tu2, p_tu)) - 60 and v_den
      and ((d.ngay_xuat between p_tu and v_den) or (v_tu2 is not null and d.ngay_xuat between v_tu2 and v_den2))
      and coalesce(d.sl_da_xuat, 0) > 0),
  xd as (select * from x where v_doi is null or ma_ch = v_doi),
  -- đội chuyển đi (trả kho / chuyển đội khác / cửa hàng) trong kỳ
  di as (
    select d.ma_kho_nguon ma_ch, sum(d.sl_da_xuat) filter (where coalesce(d.nganh_1, '') <> 'Phụ kiện') non,
           sum(d.sl_da_xuat) filter (where d.ma_ch like 'DOISALE%') sang_doi
    from dieu_chuyen_kho d
    where d.ngay_tao between p_tu - 60 and v_den and d.ma_kho_nguon like 'DOISALE%'
      and d.ngay_xuat between p_tu and v_den and coalesce(d.sl_da_xuat, 0) > 0
    group by 1),
  -- sản phẩm -> mã gộp (cho tồn, tên nhóm, ảnh)
  sp as (
    select s.barcode, s.nganh_1 n1, s.nganh_3 n3, s.hinh_url h, s.gia_niem_yet gny, s.gia_sale gsl,
           coalesce(substring(s.ma_tham_chieu from '(?i)^(.*)-(?:XXS|XS|S|M|L|XL|XXL|2XL|XXXL|3XL|4XL|FS|F)$'), s.ma_tham_chieu) g
    from san_pham s where coalesce(s.ma_tham_chieu, '') <> ''),
  spg as (select g, max(n1) n1, max(n3) n3, max(h) h, max(gny) gny, max(gsl) gsl from sp group by g),
  -- tồn hiện tại
  tk as (
    select t.ma_ch, t.barcode, t.ton_hien_tai ton from ton_kho t
    where (t.ma_ch >= 'DOISALE' and t.ma_ch < 'DOISALF') or t.ma_ch in ('SA05001', 'SA05002')),
  tkg as (
    select sp.g,
           sum(tk.ton) filter (where tk.ma_ch like 'DOISALE%' and (v_doi is null or tk.ma_ch = v_doi)) ton_doi,
           count(distinct tk.ma_ch) filter (where tk.ma_ch like 'DOISALE%' and tk.ton > 0 and (v_doi is null or tk.ma_ch = v_doi)) doi_giu,
           sum(tk.ton) filter (where tk.ma_ch in ('SA05001', 'SA05002')) ton_sa
    from tk join sp on sp.barcode = tk.barcode group by sp.g),
  tkd as (   -- tồn nón từng đội
    select tk.ma_ch, sum(tk.ton) filter (where coalesce(sp.n1, '') <> 'Phụ kiện') non, sum(tk.ton) filter (where sp.n1 = 'Phụ kiện') pk
    from tk left join sp on sp.barcode = tk.barcode where tk.ma_ch like 'DOISALE%' group by tk.ma_ch),
  -- theo mẫu (gộp size)
  mgd as (select g, count(*) so_doi from (select g, ma_ch from bd where ky group by g, ma_ch having sum(sl) > 0) q group by g),
  m as (
    select g, max(n1) n1,
           coalesce(sum(sl) filter (where ky), 0) sl, coalesce(sum(dt) filter (where ky), 0) dt, coalesce(sum(gb) filter (where ky), 0) gb,
           coalesce(sum(tra) filter (where ky), 0) tra, coalesce(sum(sl) filter (where not ky), 0) sl2, max(cuoi) filter (where ky) cuoi,
           coalesce(sum(dt) filter (where not ky), 0) dt2
    from bd group by g),
  mz as (select g, jsonb_object_agg(z, s) sz from (select g, z, sum(sl) s from bd where ky and z <> '' group by g, z having sum(sl) <> 0) q group by g),
  mx as (select g, sum(sl) filter (where ky) xuat, sum(sl) filter (where ky and loai = 'kho') xuat_kho from xd group by g),
  mau as (
    select coalesce(m.g, mx.g, tkg.g) g
    from m full join mx on mx.g = m.g full join tkg on tkg.g = coalesce(m.g, mx.g)
    where coalesce(m.sl, 0) <> 0 or coalesce(m.sl2, 0) <> 0 or coalesce(mx.xuat, 0) > 0 or coalesce(tkg.ton_doi, 0) > 0),
  -- theo đội (luôn đủ mọi đội)
  dgm as (select ma_ch, count(*) so_mau from (select ma_ch, g from bg where ky group by ma_ch, g having sum(sl) > 0) q group by ma_ch),
  dgn as (select ma_ch, count(*) ngay_ban from (select ma_ch, ngay from dn where ky group by ma_ch, ngay having sum(sl) > 0) q group by ma_ch),
  dgo as (select ma_ch, sum(don) filter (where ky) don from o group by ma_ch),
  dsb as (
    select ma_ch, coalesce(sum(sl) filter (where ky), 0) sl, coalesce(sum(dt) filter (where ky), 0) dt, coalesce(sum(sl) filter (where not ky), 0) sl2,
           coalesce(sum(dt) filter (where not ky), 0) dt2,
           coalesce(sum(sl) filter (where ky and n1 = 'Mũ bảo hiểm'), 0) mbh, coalesce(sum(sl) filter (where ky and n1 = 'Nón vải'), 0) nv,
           coalesce(sum(sl) filter (where ky and n1 = 'Phụ kiện'), 0) pk,
           coalesce(sum(sl) filter (where not ky and n1 = 'Phụ kiện'), 0) pk2
    from bg group by ma_ch),
  dsx as (
    select ma_ch,
           coalesce(sum(sl) filter (where ky and loai = 'kho' and n1 <> 'Phụ kiện'), 0) kho_non,
           coalesce(sum(sl) filter (where ky and loai = 'kho' and n1 = 'Phụ kiện'), 0) kho_pk,
           coalesce(sum(sl) filter (where ky and loai = 'doi' and n1 <> 'Phụ kiện'), 0) tu_doi,
           coalesce(sum(sl) filter (where ky and loai = 'ch' and n1 <> 'Phụ kiện'), 0) tu_ch,
           coalesce(sum(sl) filter (where not ky and loai = 'kho' and n1 <> 'Phụ kiện'), 0) kho_non2,
           count(distinct ma_phieu) filter (where ky and loai = 'kho') phieu
    from x group by ma_ch)
  select jsonb_build_object(
    'ok', true, 'tu', p_tu, 'den', v_den, 'tu2', v_tu2, 'den2', case when v_tu2 is null then null else v_den2 end, 'doi', v_doi, 'hom_nay', v_nay,
    'moc', (select jsonb_build_object('ban_ngay', max(ngay),
              'ban_gio', (select max(gio) from ban_hang_doi_sale where ngay = (select max(ngay) from ban_hang_doi_sale where ngay >= v_nay - 7)))
            from ban_hang_doi_sale where ngay >= v_nay - 7),
    'ton_luc', (select max(snapshot_at) from ton_kho where ma_ch >= 'DOISALE' and ma_ch < 'DOISALF'),
    'tong', (select jsonb_build_object(
        'sl', coalesce(sum(sl) filter (where ky), 0), 'tra', coalesce(sum(tra) filter (where ky), 0),
        'dt', coalesce(sum(dt) filter (where ky), 0), 'gb', coalesce(sum(gb) filter (where ky), 0),
        'don', (select coalesce(sum(don), 0) from od where ky), 'so_doi', (select count(*) from (select ma_ch from bd where ky group by ma_ch having sum(sl) > 0) q),
        'so_mau', (select count(*) from m where m.sl > 0),
        'mbh', coalesce(sum(sl) filter (where ky and n1 = 'Mũ bảo hiểm'), 0), 'nv', coalesce(sum(sl) filter (where ky and n1 = 'Nón vải'), 0),
        'pk', coalesce(sum(sl) filter (where ky and n1 = 'Phụ kiện'), 0),
        'sl2', coalesce(sum(sl) filter (where not ky), 0), 'dt2', coalesce(sum(dt) filter (where not ky), 0),
        'don2', (select coalesce(sum(don), 0) from od where not ky), 'so_mau2', (select count(*) from m where m.sl2 > 0),
        'mbh2', coalesce(sum(sl) filter (where not ky and n1 = 'Mũ bảo hiểm'), 0), 'nv2', coalesce(sum(sl) filter (where not ky and n1 = 'Nón vải'), 0),
        'pk2', coalesce(sum(sl) filter (where not ky and n1 = 'Phụ kiện'), 0)) from bd),
    'xuat', (select jsonb_build_object(
        'kho_non', coalesce(sum(sl) filter (where ky and loai = 'kho' and n1 <> 'Phụ kiện'), 0),
        'kho_mbh', coalesce(sum(sl) filter (where ky and loai = 'kho' and n1 = 'Mũ bảo hiểm'), 0),
        'kho_nv', coalesce(sum(sl) filter (where ky and loai = 'kho' and n1 = 'Nón vải'), 0),
        'kho_pk', coalesce(sum(sl) filter (where ky and loai = 'kho' and n1 = 'Phụ kiện'), 0),
        'tu_doi', coalesce(sum(sl) filter (where ky and loai = 'doi' and n1 <> 'Phụ kiện'), 0),
        'tu_ch', coalesce(sum(sl) filter (where ky and loai = 'ch' and n1 <> 'Phụ kiện'), 0),
        'phieu', count(distinct ma_phieu) filter (where ky and loai = 'kho'),
        'kho_non2', coalesce(sum(sl) filter (where not ky and loai = 'kho' and n1 <> 'Phụ kiện'), 0),
        'kho_pk2', coalesce(sum(sl) filter (where not ky and loai = 'kho' and n1 = 'Phụ kiện'), 0),
        'nguon', (select coalesce(jsonb_object_agg(nguon, s), '{}'::jsonb) from (select nguon, sum(sl) s from xd where ky and loai = 'kho' group by nguon) q)) from xd),
    'cho', (select jsonb_build_object('non', coalesce(sum(d.sl_nhu_cau) filter (where coalesce(d.nganh_1, '') <> 'Phụ kiện'), 0),
                                      'pk', coalesce(sum(d.sl_nhu_cau) filter (where d.nganh_1 = 'Phụ kiện'), 0),
                                      'phieu', count(distinct d.ma_phieu), 'cu_nhat', min(d.ngay_tao))
            from dieu_chuyen_kho d
            where d.ma_ch >= 'DOISALE' and d.ma_ch < 'DOISALF' and d.ngay_tao >= v_nay - 30
              and d.trang_thai in ('Chưa chuyển', 'Chờ sẵn sàng') and (v_doi is null or d.ma_ch = v_doi)),
    'ngay', (select coalesce(jsonb_agg(jsonb_build_object('n', q.n, 'sl', q.sl, 'dt', q.dt, 'don', coalesce(w.don, 0), 'mbh', q.mbh, 'nv', q.nv, 'pk', q.pk,
                                                          'xn', coalesce(r.xn, 0), 'xp', coalesce(r.xp, 0)) order by q.n), '[]'::jsonb)
             from (select ns::date n, coalesce(sum(dnd.sl), 0) sl, coalesce(sum(dnd.dt), 0) dt,
                          coalesce(sum(dnd.sl) filter (where dnd.n1 = 'Mũ bảo hiểm'), 0) mbh, coalesce(sum(dnd.sl) filter (where dnd.n1 = 'Nón vải'), 0) nv,
                          coalesce(sum(dnd.sl) filter (where dnd.n1 = 'Phụ kiện'), 0) pk
                   from generate_series(p_tu, v_den, interval '1 day') ns left join dnd on dnd.ky and dnd.ngay = ns::date group by 1) q
             left join (select ngay_xuat, sum(sl) filter (where loai = 'kho' and n1 <> 'Phụ kiện') xn, sum(sl) filter (where loai = 'kho' and n1 = 'Phụ kiện') xp
                        from xd where ky group by 1) r on r.ngay_xuat = q.n
             left join (select ngay, sum(don) don from od where ky group by 1) w on w.ngay = q.n),
    'ngay2', (select coalesce(jsonb_agg(jsonb_build_object('n', n, 'sl', sl, 'pk', pk) order by n), '[]'::jsonb)
              from (select ngay n, sum(sl) sl, coalesce(sum(sl) filter (where n1 = 'Phụ kiện'), 0) pk from dnd where not ky group by 1) q),
    'gio', (select coalesce(jsonb_object_agg(h, s), '{}'::jsonb)
            from (select extract(hour from x.gio)::int h, sum(x.so_luong) s from ban_hang_doi_sale x
                  where x.ngay between p_tu and v_den and x.gio is not null and coalesce(x.ma_tham_chieu, '') <> ''
                    and (v_doi is null or x.ma_ch = v_doi) group by 1) q),
    'mau', (select coalesce(jsonb_agg(jsonb_build_array(
                mau.g, coalesce(spg.n1, m.n1), spg.n3, spg.h, coalesce(m.sl, 0), coalesce(m.dt, 0), coalesce(m.gb, 0), coalesce(mgd.so_doi, 0),
                m.cuoi, coalesce(m.sl2, 0), coalesce(tkg.ton_doi, 0), coalesce(tkg.doi_giu, 0), coalesce(tkg.ton_sa, 0),
                coalesce(mx.xuat, 0), coalesce(mx.xuat_kho, 0), mz.sz, coalesce(m.tra, 0), spg.gny, spg.gsl, coalesce(m.dt2, 0))), '[]'::jsonb)
            from mau left join m on m.g = mau.g left join mx on mx.g = mau.g left join tkg on tkg.g = mau.g
            left join mz on mz.g = mau.g left join spg on spg.g = mau.g left join mgd on mgd.g = mau.g),
    'doi', (select coalesce(jsonb_agg(jsonb_build_object('ma', c.ma_ch, 'ten', c.ten,
                'sl', coalesce(dsb.sl, 0), 'dt', coalesce(dsb.dt, 0), 'don', coalesce(dgo.don, 0), 'sl2', coalesce(dsb.sl2, 0), 'dt2', coalesce(dsb.dt2, 0),
                'mbh', coalesce(dsb.mbh, 0), 'nv', coalesce(dsb.nv, 0), 'pk', coalesce(dsb.pk, 0), 'pk2', coalesce(dsb.pk2, 0), 'so_mau', coalesce(dgm.so_mau, 0),
                'ngay_ban', coalesce(dgn.ngay_ban, 0),
                'kho_non', coalesce(dsx.kho_non, 0), 'kho_pk', coalesce(dsx.kho_pk, 0), 'tu_doi', coalesce(dsx.tu_doi, 0), 'tu_ch', coalesce(dsx.tu_ch, 0),
                'kho_non2', coalesce(dsx.kho_non2, 0), 'phieu', coalesce(dsx.phieu, 0),
                'di', coalesce(di.non, 0), 'sang_doi', coalesce(di.sang_doi, 0), 'ton', coalesce(tkd.non, 0), 'ton_pk', coalesce(tkd.pk, 0))
              order by c.ma_ch), '[]'::jsonb)
            from cua_hang c left join dsb on dsb.ma_ch = c.ma_ch left join dsx on dsx.ma_ch = c.ma_ch
            left join di on di.ma_ch = c.ma_ch left join tkd on tkd.ma_ch = c.ma_ch
            left join dgm on dgm.ma_ch = c.ma_ch left join dgn on dgn.ma_ch = c.ma_ch left join dgo on dgo.ma_ch = c.ma_ch
            where c.ma_ch like 'DOISALE%' and (c.hoat_dong or dsb.sl <> 0 or dsx.kho_non > 0))
  ) into v_kq;
  return v_kq;
end $$;

grant execute on function chiahang.fn_ds_bao_cao(uuid, date, date, date, date, text) to anon, authenticated;
notify pgrst, 'reload schema';
