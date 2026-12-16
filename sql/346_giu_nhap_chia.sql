-- NEW - 3.209.0 (16/12/2026): GIỮ HÀNG NỘI BỘ KHI NHIỀU NGƯỜI CÙNG CHIA (giữ nháp) + TỒN CỬA HÀNG GỒM HÀNG ĐANG VỀ
--   Cách tính tồn KHO giữ nguyên (anh chốt 16/12 19:05: xuất là ra tồn cuối kỳ ngay, chỉ hàng nhận mới là dự kiến).
--   1) giu_nhap: số đang gõ trên màn chia (chưa tạo đơn) = giữ nháp, theo (màn, người, kho, cửa hàng, mã).
--      · tự hết hạn sau tham số phut_giu_nhap (mặc định 240 phút = 4 giờ) KHÔNG thao tác; màn còn mở thì tự gia hạn.
--   2) _fn_ton_kd trừ thêm giữ nháp của MỌI người (cộng vào cột giu_excel = "giữ khác") → mọi màn chia, Tồn khả dụng, kiểm vượt tồn đều thấy.
--      · bỏ qua nháp của 1 người: set_config('chiahang.bo_giu_nguoi', '<mã người>', true) · bỏ qua tất cả: '*'.
--   3) fn_odoo_chuan_bi (màn chia_sale): không tính nháp của chính người tạo khi kiểm vượt tồn; tạo đơn xong thì xoá đúng phần nháp
--      của đơn đó NGAY trong cùng lần xử lý (nháp → giữ chỗ đơn app) → không lúc nào trừ 2 lần hay hở.
--   4) fn_chia_sale_du_lieu: tồn kho = khả dụng CHƯA trừ nháp (màn tự hiện "−N" người khác đang chia); tồn cửa hàng = thực + đang về.
-- Không DROP. Xoá chỉ trong bảng giu_nhap (nháp hết hạn / đã tạo đơn).

create table if not exists chiahang.giu_nhap (
  man text not null, nguoi text not null, ten_nguoi text, kho text not null, ma_ch text not null, barcode text not null,
  sl integer not null check (sl > 0), cap_nhat timestamptz not null default now(), het_han timestamptz not null,
  primary key (man, nguoi, kho, ma_ch, barcode));
create index if not exists idx_giu_nhap_kho_bc on chiahang.giu_nhap (kho, barcode) include (sl, het_han, nguoi);
alter table chiahang.giu_nhap enable row level security;   -- chỉ đọc / ghi qua hàm

-- 2) tồn khả dụng kho: thêm giữ nháp (gn)
create or replace function chiahang._fn_ton_kd(p_kho text[], p_barcodes text[] default null::text[])
 returns table(kho text, barcode text, ton_thuc integer, snap timestamp with time zone, cho_xuat integer, xuat_chua_cn integer, tam_giu integer, giu_excel integer, kha_dung integer, so_phieu integer)
 language sql stable security definer set search_path to 'chiahang', 'public'
as $function$
  with sn as (
    select t.ma_ch kho, max(t.snapshot_at) snap, max(coalesce(t.odoo_luc, t.snapshot_at)) asof
    from ton_kho t where t.ma_ch = any (p_kho) group by t.ma_ch
  ), ck as (
    select c.kho, c.barcode,
           sum(case when c.trang_thai in ('giu_cho', 'cho_xuat') then greatest(c.sl_dat - c.sl_xuat, 0) else 0 end)::int cho_xuat,
           sum(case when c.trang_thai = 'tam_giu' and (sn.asof is null or c.tao_luc > sn.asof) then c.sl_dat else 0 end)::int tam_giu,
           count(distinct c.name) filter (where c.trang_thai in ('giu_cho', 'cho_xuat')
                                           or (c.trang_thai = 'tam_giu' and (sn.asof is null or c.tao_luc > sn.asof)))::int so_phieu
    from ton_cam_ket c left join sn on sn.kho = c.kho
    where c.kho = any (p_kho) and c.trang_thai in ('giu_cho', 'cho_xuat', 'tam_giu')
      and (p_barcodes is null or c.barcode = any (p_barcodes))
    group by c.kho, c.barcode
  ), xu_moi as (
    select l.kho, l.barcode, sum(l.hoan_thanh)::int sl
    from odoo_phieu_con_dong l
    join sn on sn.kho = l.kho
    left join ton_kho t on t.ma_ch = l.kho and t.barcode = l.barcode
    where l.loai = 'xk' and l.state = 'done' and l.kho = any (p_kho) and l.xong > now() - interval '3 days'
      and (p_barcodes is null or l.barcode = any (p_barcodes))
      and l.xong > coalesce(t.odoo_luc, t.snapshot_at, sn.asof)
    group by l.kho, l.barcode
  ), xu_cu as (
    select n.kho, n.barcode, sum(n.sl)::int sl
    from ton_nhat_ky n join sn on sn.kho = n.kho
    where n.loai = 'XUAT' and n.kho = any (p_kho) and n.luc > sn.snap and (p_barcodes is null or n.barcode = any (p_barcodes))
      and not exists (select 1 from odoo_phieu_con_dong l where l.name = n.name)
    group by n.kho, n.barcode
  ), xu as (
    select x.kho, x.barcode, sum(x.sl)::int sl from (select * from xu_moi union all select * from xu_cu) x group by x.kho, x.barcode
  ), gi as (
    select g.kho_ma kho, g.barcode, sum(g.so_luong)::int sl
    from giu_hang g left join sn on sn.kho = g.kho_ma
    where g.trang_thai = 'GIU' and g.het_han > now() and g.kho_ma = any (p_kho) and (sn.asof is null or g.tao_luc >= sn.asof)
      and (p_barcodes is null or g.barcode = any (p_barcodes))
    group by g.kho_ma, g.barcode
  ), gn as (   -- NEW - 346: giữ nháp đang chia trên app (chưa tạo đơn) — không phụ thuộc mốc đồng bộ vì chưa có phiếu Odoo nào
    select g.kho, g.barcode, sum(g.sl)::int sl
    from giu_nhap g
    where g.het_han > now() and g.kho = any (p_kho) and (p_barcodes is null or g.barcode = any (p_barcodes))
      and coalesce(current_setting('chiahang.bo_giu_nguoi', true), '') <> '*'
      and g.nguoi is distinct from nullif(current_setting('chiahang.bo_giu_nguoi', true), '')
    group by g.kho, g.barcode
  ), k as (
    select t.ma_ch kho, t.barcode from ton_kho t where t.ma_ch = any (p_kho) and (p_barcodes is null or t.barcode = any (p_barcodes))
    union select ck.kho, ck.barcode from ck
    union select xu.kho, xu.barcode from xu
    union select gi.kho, gi.barcode from gi
    union select gn.kho, gn.barcode from gn
  )
  select k.kho, k.barcode, coalesce(t.ton_hien_tai, 0), sn.snap, coalesce(ck.cho_xuat, 0), coalesce(xu.sl, 0), coalesce(ck.tam_giu, 0),
         coalesce(gi.sl, 0) + coalesce(gn.sl, 0),
         coalesce(t.ton_hien_tai, 0) - coalesce(ck.cho_xuat, 0) - coalesce(xu.sl, 0) - coalesce(ck.tam_giu, 0) - coalesce(gi.sl, 0) - coalesce(gn.sl, 0),
         coalesce(ck.so_phieu, 0)
  from k
  left join ton_kho t on t.ma_ch = k.kho and t.barcode = k.barcode
  left join sn on sn.kho = k.kho
  left join ck on ck.kho = k.kho and ck.barcode = k.barcode
  left join xu on xu.kho = k.kho and xu.barcode = k.barcode
  left join gi on gi.kho = k.kho and gi.barcode = k.barcode
  left join gn on gn.kho = k.kho and gn.barcode = k.barcode;
$function$;

-- 1) đồng bộ nháp của 1 người + trả về nháp của NGƯỜI KHÁC (để màn hiện "−N")
--    p_dong = [[kho, ma_ch, barcode, sl], …] → thay TOÀN BỘ nháp của người này ở màn p_man (ô 0 / ô bị xoá = trả hàng ngay)
--    p_dong = null → chỉ lấy nháp người khác (không gia hạn) — máy còn thao tác thì gửi lại đủ nháp mỗi 15 giây = gia hạn
create or replace function chiahang.fn_giu_nhap_dong_bo(p_token uuid, p_man text, p_dong jsonb default null, p_kho text[] default null)
returns jsonb language plpgsql security definer set search_path = chiahang, public set statement_timeout = '20s' as $$
declare u jsonb; v_phut int; v_het timestamptz; v_toi jsonb; v_khac jsonb;
begin
  u := _fn_dt_u(p_token);
  if not coalesce((u->>'ql')::boolean, false) then raise exception 'Chỉ Điều phối / Quản trị dùng được giữ hàng khi chia'; end if;
  v_phut := coalesce((select (gia_tri #>> '{}')::int from tham_so where key = 'phut_giu_nhap' and pham_vi = 'GLOBAL'), 240);
  v_het := now() + make_interval(mins => v_phut);
  delete from giu_nhap where het_han < now() - interval '1 day';   -- dọn nháp hết hạn lâu
  if p_dong is not null then
    perform pg_advisory_xact_lock(hashtext('giu_nhap:' || (u->>'ma') || ':' || p_man));
    with m as (
      select upper(e->>0) kho, upper(e->>1) ma_ch, e->>2 barcode, greatest(coalesce((e->>3)::int, 0), 0) sl
      from jsonb_array_elements(p_dong) e where coalesce((e->>3)::int, 0) > 0)
    , xoa as (
      delete from giu_nhap g where g.man = p_man and g.nguoi = u->>'ma'
        and not exists (select 1 from m where m.kho = g.kho and m.ma_ch = g.ma_ch and m.barcode = g.barcode) returning 1)
    insert into giu_nhap (man, nguoi, ten_nguoi, kho, ma_ch, barcode, sl, cap_nhat, het_han)
    select p_man, u->>'ma', u->>'ten', m.kho, m.ma_ch, m.barcode, max(m.sl), now(), v_het from m group by m.kho, m.ma_ch, m.barcode
    on conflict (man, nguoi, kho, ma_ch, barcode) do update set sl = excluded.sl, het_han = excluded.het_han,
      cap_nhat = case when giu_nhap.sl <> excluded.sl then now() else giu_nhap.cap_nhat end, ten_nguoi = excluded.ten_nguoi;
  end if;   -- NEW - 346: p_dong = null chỉ LẤY nháp người khác, KHÔNG gia hạn (gia hạn = máy còn thao tác gửi lại nháp)
  -- nháp người KHÁC (mọi màn) theo kho + mã: { "kho|barcode": [tổng, [[tên, cửa hàng, sl], …]] }
  select coalesce(jsonb_object_agg(z.k, jsonb_build_array(z.t, z.ds)), '{}'::jsonb) into v_khac from (
    select g.kho || '|' || g.barcode k, sum(g.sl)::int t,
           jsonb_agg(jsonb_build_array(coalesce(g.ten_nguoi, g.nguoi), g.ma_ch, g.sl) order by g.sl desc) ds
    from giu_nhap g where g.het_han > now() and g.nguoi <> u->>'ma' and (p_kho is null or g.kho = any (p_kho))
    group by g.kho, g.barcode) z;
  select jsonb_build_object('so_dong', count(*), 'tong', coalesce(sum(sl), 0)) into v_toi from giu_nhap where man = p_man and nguoi = u->>'ma' and het_han > now();
  return jsonb_build_object('khac', v_khac, 'toi', v_toi, 'het_han', v_het, 'phut', v_phut,
    'nguoi_khac', (select count(distinct nguoi) from giu_nhap where het_han > now() and nguoi <> u->>'ma' and (p_kho is null or kho = any (p_kho))));
end $$;
grant execute on function chiahang.fn_giu_nhap_dong_bo(uuid, text, jsonb, text[]) to anon, authenticated;

-- 4) dữ liệu màn chia sale: tồn kho CHƯA trừ nháp (màn tự trừ) · tồn cửa hàng = thực + đang về
create or replace function chiahang.fn_chia_sale_du_lieu(p_token uuid, p_chien_dich integer default 1)
returns jsonb language plpgsql security definer set search_path = chiahang, public set statement_timeout = '30s' as $$
declare u jsonb; v_kho jsonb; v_bh text; v_nv text; v jsonb;
begin
  u := _fn_dt_u(p_token);
  if not coalesce((u->>'ql')::boolean, false) then raise exception 'Chỉ Điều phối / Quản trị dùng được chia hàng cửa hàng sale'; end if;
  select gia_tri into v_kho from tham_so where key = 'kho_tong_ma' and pham_vi = 'GLOBAL';
  v_bh := v_kho->>'BH_SALE'; v_nv := v_kho->>'NV_SALE';
  if v_bh is null or v_nv is null then raise exception 'Chưa cấu hình kho sale (tham số kho_tong_ma: BH_SALE / NV_SALE)'; end if;
  perform set_config('chiahang.bo_giu_nguoi', '*', true);   -- NEW - 346: khả dụng chưa trừ nháp — màn hiện nháp người khác riêng
  with sp as materialized (
    select s.barcode, coalesce(nullif(p.ma_tham_chieu, ''), s.ma_tham_chieu, s.barcode) ma, s.ma_me, s.nganh,
      coalesce(nullif(s.sku, ''), nullif(p.sku, ''), dm.sku, '') sku, dm.ten, p.hinh_url hinh,
      round(s.gia_goc)::int gia_goc, round(s.gia_sale)::int gia_sale,
      case when s.nganh = 'NV' then v_nv else v_bh end kho
    from sale_ch_sp s left join san_pham p on p.barcode = s.barcode left join sp_danh_muc dm on dm.barcode = s.barcode
    where s.chien_dich_id = p_chien_dich),
  kd as materialized (select * from _fn_ton_kd(array[v_bh, v_nv], array(select sp.barcode from sp))),
  so as materialized (
    select sp.*, coalesce(kd.kha_dung, 0) kha_dung, coalesce(kd.ton_thuc, 0) ton_thuc,
      coalesce(kd.cho_xuat, 0) + coalesce(kd.xuat_chua_cn, 0) + coalesce(kd.tam_giu, 0) + coalesce(kd.giu_excel, 0) dang_giu,
      (row_number() over (order by coalesce(kd.kha_dung, 0) desc, sp.ma) - 1)::int i
    from sp left join kd on kd.kho = sp.kho and kd.barcode = sp.barcode),
  ch as materialized (
    select d.ma_ch, c.ten, coalesce(d.khu_vuc, c.khu_vuc) kv, d.nhom, d.bat_dau, coalesce(c.hoat_dong, true) hd
    from sale_ch_ds d join cua_hang c on c.ma_ch = d.ma_ch where d.chien_dich_id = p_chien_dich),
  dv as materialized (   -- NEW - 346: thực + đang về (cùng cách Chia hàng mới / đội sale)
    select v.ma_ch, v.barcode, greatest(v.ton, 0) ton, greatest(v.ve, 0) ve from fn_dang_ve(array(select ma_ch from ch)) v)
  select jsonb_build_object(
    'kho', jsonb_build_object('BH', v_bh, 'NV', v_nv),
    'luc_ton', (select max(kd.snap) from kd),
    'sp', coalesce((select jsonb_agg(jsonb_build_array(so.barcode, so.ma, so.ma_me, so.nganh, so.sku, so.ten, so.hinh, so.gia_goc, so.gia_sale, so.kho,
              so.kha_dung, so.ton_thuc, so.dang_giu) order by so.i) from so), '[]'::jsonb),
    'ch', coalesce((select jsonb_agg(jsonb_build_array(ch.ma_ch, ch.ten, regexp_replace(coalesce(ch.kv, ''), '^Khu vực\s*', ''), ch.nhom, ch.bat_dau, ch.hd)
            order by ch.kv, ch.ten) from ch), '[]'::jsonb),
    -- { ma_ch: [[số thứ tự mã trong 'sp', tồn thực, đang về], …] }
    'ton_ch', coalesce((select jsonb_object_agg(z.ma_ch, z.a) from (
              select dv.ma_ch, jsonb_agg(jsonb_build_array(so.i, dv.ton, dv.ve) order by so.i) a
              from dv join so on so.barcode = dv.barcode where dv.ton > 0 or dv.ve > 0 group by dv.ma_ch) z), '{}'::jsonb))
  into v;
  return v;
end $$;
grant execute on function chiahang.fn_chia_sale_du_lieu(uuid, integer) to anon, authenticated;

-- 3) fn_odoo_chuan_bi: màn chia_sale — bỏ nháp của chính người tạo khi kiểm vượt tồn; tạo đơn xong xoá phần nháp của đơn
do $$
declare d text; n1 int; n2 int;
  a1 text := 'perform pg_advisory_xact_lock(hashtext(''odoo_don''));';
  a2 text := 'perform _fn_ton_giu_cho(v_id, u->>''ma'');';
begin
  d := pg_get_functiondef('chiahang.fn_odoo_chuan_bi(uuid,jsonb,text,boolean)'::regprocedure);
  if strpos(d, 'NEW - 346') > 0 then raise notice 'đã vá'; return; end if;
  n1 := (length(d) - length(replace(d, a1, ''))) / length(a1);
  n2 := (length(d) - length(replace(d, a2, ''))) / length(a2);
  if n1 <> 1 or n2 <> 1 then raise exception 'Không khớp chỗ vá fn_odoo_chuan_bi (% / %)', n1, n2; end if;
  d := replace(d, a1, a1 || E'\n  -- NEW - 346: chia_sale — nháp của chính người tạo không tính là "đã giữ" khi kiểm vượt tồn\n'
    || E'  if p_man = ''chia_sale'' then perform set_config(''chiahang.bo_giu_nguoi'', coalesce(u->>''ma'', ''''), true); end if;');
  d := replace(d, a2, a2 || E'\n      -- NEW - 346: nháp → giữ chỗ đơn app trong CÙNG lần xử lý (không trừ 2 lần, không hở)\n'
    || E'      if p_man = ''chia_sale'' then\n'
    || E'        delete from giu_nhap g using odoo_don o where o.id = v_id and g.man = ''chia_sale'' and g.nguoi = u->>''ma''\n'
    || E'          and g.kho = o.kho_cung_ung and g.ma_ch = o.kho_yeu_cau\n'
    || E'          and g.barcode in (select e->>''barcode'' from jsonb_array_elements(o.payload->''chi_tiet'') e);\n'
    || E'      end if;');
  execute d;
end $$;
