-- =====================================================================================================
-- 322 — BÁO CÁO HÀNG HÓA: THIẾT KẾ LẠI PHẦN HÀNG BÁN (NEW - 322, app 3.180.0) — chạy sau 321 — ĐÃ CHẠY 06/12/2026
--   Kiểm trên máy chủ thật: tổng cây = tổng bán ở mọi phạm vi thử; Toàn hệ thống 30 ngày 1,8–2,1 giây (quyền anon)
--   fn_bc_ban trả thêm 4 khối (không đổi số cũ):
--     cay    [[mẫu + màu, mức giá, SL kỳ này, SL kỳ so sánh]] — đủ mọi mã, màn hình tự gộp ngành › nhóm hàng › mức giá › mẫu › màu
--     sm     {mẫu + màu: [ngành, nhóm hàng, hình (bỏ tiền tố nonson.vn/vnt_upload/product/)]}
--     ngayng [[ngày, ngành, SL]] — diễn biến theo ngày tách mũ bảo hiểm / nón vải / phụ kiện
--     trang  {ngành: SL khách trả}
-- =====================================================================================================
set search_path = chiahang, public;

create or replace function chiahang.fn_bc_ban(p_token uuid, p_loc jsonb)
returns jsonb language plpgsql security definer set search_path = chiahang, public set work_mem = '256MB' set plan_cache_mode = force_custom_plan as $$
declare u jsonb; L jsonb; P jsonb; S jsonb; v jsonb;
  v_tu date; v_den date; v_tu0 date; v_den0 date; v_n int; v_nb int; v_moc timestamptz; v_mocd date; v_moch int; v_cap text; v_ng text[]; v_ng1 text;
  v_gf text[]; v_con text[]; v_sgf text[]; v_scon text[]; v_scap text; v_co0 boolean; v_cho int; v_dau date; v_kt timestamptz;
begin
  u := _fn_bc_u(p_token);
  L := _fn_bc_loc(p_loc);
  P := _fn_bc_pv(u, p_loc->>'pv');
  S := coalesce(P->'ss', P);
  v_tu := (L->>'tu')::date; v_den := (L->>'den')::date; v_tu0 := (L->>'tu0')::date; v_den0 := (L->>'den0')::date;
  v_n := (L->>'n')::int; v_nb := least(v_n, 12); v_moc := (L->>'moc')::timestamptz;
  v_mocd := (v_moc at time zone 'Asia/Ho_Chi_Minh')::date; v_moch := extract(hour from v_moc at time zone 'Asia/Ho_Chi_Minh')::int;
  v_cap := L->>'cap'; v_ng := _fn_bc_arr(L->'ng'); v_ng1 := case when cardinality(v_ng) = 1 then v_ng[1] end;
  v_gf := coalesce(_fn_bc_arr(P->'gf'), '{}'); v_con := _fn_bc_arr(P->'con'); v_sgf := coalesce(_fn_bc_arr(S->'gf'), '{}'); v_scon := _fn_bc_arr(S->'con');
  v_scap := case when P->'ss' is not null or not (P->>'la')::boolean then S->>'cap' end;
  if cardinality(v_gf) = 0 then
    return jsonb_build_object('pv', P - 'ss', 'L', L, 'khong_ban', true);
  end if;
  v_dau := _fn_bc_dau(v_sgf);
  v_co0 := v_tu0 >= v_dau;
  v_cho := _fn_bc_cu(v_sgf, case when v_co0 then least(v_tu0, v_tu) else v_tu end, v_den);
  select min(k.luc) into v_kt from bc_kt k where k.ngay = v_den and k.nguon = any(_fn_bc_ng(v_sgf));
  with
  hs as materialized (   -- hệ số "tới cùng giờ" của ngày so sánh tương ứng với hôm nay
    select d.nhom, d.con, coalesce((select sum(e.value::numeric) from jsonb_each_text(d.gio) e where e.key::int <= v_moch), 0)
             / nullif((select sum(e.value::numeric) from jsonb_each_text(d.gio) e), 0) f
    from bc_d0 d where v_moc is not null and v_mocd < v_tu and d.ngay = v_mocd and d.ng = '*' and d.nhom = any(v_sgf)),
  -- dòng ngày × đơn vị (đúng ngành đang lọc, '*' = mọi ngành)
  t0 as materialized (
    select d.ngay, d.nhom collate "C" nhom, d.con collate "C" con, d.ngay >= v_tu ky, coalesce(hs.f, 1) f, d.sl, d.dt, d.don, d.tra, d.tang, d.gio, d.kv,
      (d.nhom = any(v_gf) and (v_con is null or d.con = any(v_con))) p,
      _fn_bc_k(v_scap, d.nhom, d.con, h.khu_vuc) dv
    from bc_d0 d left join hs on d.ngay = v_mocd and hs.nhom = d.nhom and hs.con = d.con
    left join cua_hang h on v_scap = 'kv' and h.ma_ch = d.con
    where (d.ngay between v_tu and v_den or (v_co0 and d.ngay between v_tu0 and v_den0))
      and d.nhom = any(v_sgf) and (v_scon is null or d.con = any(v_scon)) and d.ng = coalesce(v_ng1, '*')),
  m as materialized (select distinct t0.nhom, t0.con, t0.dv from t0),
  -- 1 lượt qua bc_d1 → 4 tập gộp (gs): 24 = mã × giá × size × ngành · 14 = mã × đơn vị · 13 = giá × đơn vị · 22 = mã × khúc ngày
  x as materialized (
    select grouping(r.con, r.bk, r.sz, r.g, r.mm) gs, r.p, r.ky, r.bk, r.mm, r.mc, r.g, r.sz, r.ng, r.nhom, r.con,
      sum(r.sl) sl, sum(r.dt) dt, sum(r.n) n, sum(r.tra) tra, max(r.cuoi) cuoi
    from (
      select d.ngay >= v_tu ky, case when d.ngay >= v_tu then (d.ngay - v_tu) * v_nb / v_n else -1 end bk,
        (d.nhom = any(v_gf) and (v_con is null or d.con = any(v_con))) p,
        d.mm collate "C" mm, (case when v_cap = 'ma' then d.mact else '' end) collate "C" mc, d.g, d.sz collate "C" sz, d.ng collate "C" ng,
        d.nhom collate "C" nhom, d.con collate "C" con,
        d.sl::float8 * coalesce(hs.f::float8, 1) sl, d.dt::float8 * coalesce(hs.f::float8, 1) dt, d.n, d.tra, d.cuoi
      from bc_d1 d left join hs on d.ngay = v_mocd and hs.nhom = d.nhom and hs.con = d.con
      where (d.ngay between v_tu and v_den or (v_co0 and d.ngay between v_tu0 and v_den0))
        and d.nhom = any(v_sgf) and (v_scon is null or d.con = any(v_scon))
        and (v_ng is null or d.ng = any(v_ng))) r
    group by grouping sets ((r.p, r.ky, r.mm, r.mc, r.g, r.sz, r.ng), (r.p, r.ky, r.mm, r.mc, r.ng, r.nhom, r.con),
                            (r.p, r.ky, r.g, r.nhom, r.con), (r.p, r.ky, r.bk, r.mm, r.mc))),
  a as materialized (
    select x.ky, case v_cap when 'mau' then split_part(x.mm, '-', 1) when 'ma' then x.mc else x.mm end k, x.mm, x.g, x.sz, x.ng,
      x.sl, x.dt, x.n, x.tra, x.cuoi
    from x where x.gs = 24 and x.p),
  b2 as materialized (
    select x.ky, x.p, case v_cap when 'mau' then split_part(x.mm, '-', 1) when 'ma' then x.mc else x.mm end k, x.mm, x.ng, x.nhom, x.con, x.sl
    from x where x.gs = 14),
  kp as (select t0.ky, round(sum(t0.sl * t0.f)) sl, round(sum(t0.dt * t0.f)) dt, round(sum(t0.don * t0.f)) don, round(sum(t0.tra * t0.f)) tra,
           count(distinct t0.nhom || '|' || t0.con) filter (where t0.sl > 0) so_dv, count(distinct t0.ngay) filter (where t0.sl > 0) ngay_ban
         from t0 where t0.p group by 1),
  kpn as (select z.ky, jsonb_object_agg(z.ng, z.s) o from (select a.ky, a.ng, round(sum(a.sl)) s from a group by 1, 2) z group by 1),
  sp as materialized (
    select a.k, round(coalesce(sum(a.sl) filter (where a.ky), 0)) sl, round(coalesce(sum(a.dt) filter (where a.ky), 0)) dt,
      round(coalesce(sum(a.sl) filter (where not a.ky), 0)) sl0, coalesce(sum(a.n) filter (where a.ky), 0) n,
      max(a.cuoi) filter (where a.ky) cuoi, coalesce(sum(a.tra) filter (where a.ky), 0) tra, max(a.ng) ng,
      round(coalesce(sum(a.dt) filter (where not a.ky), 0)) dt0
    from a group by 1),
  spdv as (select z.k, count(*) so_dv from (select b2.k from b2 where b2.p and b2.ky group by b2.k, b2.nhom, b2.con having sum(b2.sl) > 0) z group by 1),
  chon as materialized (
    (select sp.k from sp where sp.sl > 0 order by sp.sl desc, sp.k limit 500)
    union (select sp.k from sp where sp.sl > 0 order by sp.sl, sp.k limit 120)
    union (select sp.k from sp where sp.sl0 > sp.sl order by sp.sl0 - sp.sl desc, sp.k limit 60)),
  ac as materialized (select a.* from a where a.ky and a.k in (select chon.k from chon)),
  spg as (select distinct on (t.k) t.k, t.g from (select ac.k, ac.g, sum(ac.sl) s from ac group by 1, 2 having sum(ac.sl) > 0) t order by t.k, t.s desc, t.g),
  spz as (select t.k, jsonb_object_agg(t.sz, t.s) o from (select ac.k, ac.sz, round(sum(ac.sl)) s from ac where ac.sz is not null group by 1, 2 having sum(ac.sl) > 0) t group by 1),
  spc as (select t.k, jsonb_object_agg(t.bk, t.s) o from (
            select z.k, z.bk, round(sum(z.sl)) s from (
              select case v_cap when 'mau' then split_part(x.mm, '-', 1) when 'ma' then x.mc else x.mm end k, x.bk, x.sl from x where x.gs = 22 and x.p and x.ky) z
            where z.k in (select chon.k from chon) group by 1, 2 having sum(z.sl) <> 0) t group by 1),
  -- đơn vị so sánh (con của phạm vi, hoặc anh em cùng cấp khi đang xem 1 đơn vị)
  dv as (select t.dv, round(coalesce(sum(t.sl * t.f) filter (where t.ky), 0)) sl, round(coalesce(sum(t.dt * t.f) filter (where t.ky), 0)) dt,
           round(coalesce(sum(t.don * t.f) filter (where t.ky), 0)) don, round(coalesce(sum(t.sl * t.f) filter (where not t.ky), 0)) sl0,
           round(coalesce(sum(t.dt * t.f) filter (where not t.ky), 0)) dt0, count(distinct t.ngay) filter (where t.ky and t.sl > 0) ngay_ban,
           count(distinct t.con) filter (where t.ky and t.sl > 0) so_con
         from t0 t where v_scap is not null group by 1),
  bd as materialized (select m.dv, b2.k, b2.ng, sum(b2.sl) s from b2 join m on m.nhom = b2.nhom and m.con = b2.con
                      where b2.ky and v_scap is not null group by 1, 2, 3),
  dvk as materialized (select bd.dv, bd.k, sum(bd.s) s from bd group by 1, 2),
  dvm as (select dvk.dv, count(*) filter (where dvk.s > 0) so_ma from dvk group by 1),
  dvt as (select distinct on (dvk.dv) dvk.dv, dvk.k, round(dvk.s) s from dvk order by dvk.dv, dvk.s desc, dvk.k),
  dvn as (select t.dv, jsonb_agg(jsonb_build_array(t.ngay, t.s) order by t.ngay) o from (
            select t0.dv, t0.ngay, sum(t0.sl) s from t0 where t0.ky and v_scap is not null
              and t0.dv in (select dv.dv from dv order by dv.sl desc limit 8) group by 1, 2) t group by 1),
  gdv as (select z.g, count(*) so_dv from (select x.g from x where x.gs = 13 and x.p and x.ky group by x.g, x.nhom, x.con having sum(x.sl) > 0) z group by 1),
  gl as (select g0.*, coalesce(gdv.so_dv, 0) so_dv from (
           select a.g, round(coalesce(sum(a.sl) filter (where a.ky), 0)) sl, round(coalesce(sum(a.dt) filter (where a.ky), 0)) dt,
             count(distinct a.k) filter (where a.ky and a.sl > 0) so_ma, round(coalesce(sum(a.sl) filter (where not a.ky), 0)) sl0
           from a group by 1) g0 left join gdv on gdv.g = g0.g),
  gtop as (select gl.g from gl order by gl.sl desc limit 8),
  pk as materialized (select b2.k, b2.mm, coalesce(sum(b2.sl) filter (where b2.ky and b2.p), 0) s, sum(b2.sl) s2 from b2
                      where b2.k in (select chon.k from chon) or b2.k in (select dvt.k from dvt) group by 1, 2),
  rep as (select distinct on (pk.k) pk.k, pk.mm from pk order by pk.k, pk.s desc, pk.s2 desc, pk.mm)
  select jsonb_build_object(
    'pv', P - 'ss', 'L', L, 'cho', v_cho, 'co0', v_co0, 'dau', v_dau, 'luc', now(), 'kt', v_kt,
    'tang', coalesce((select sum(t0.tang) from t0 where t0.p and t0.ky), 0),
    'k', coalesce((select to_jsonb(kp) - 'ky' from kp where kp.ky), '{}') || jsonb_build_object('so_ma', (select count(*) from sp where sp.sl > 0),
           'ng', coalesce((select kpn.o from kpn where kpn.ky), '{}')),
    'k0', coalesce((select to_jsonb(kp) - 'ky' from kp where not kp.ky), '{}') || jsonb_build_object('so_ma', (select count(*) from sp where sp.sl0 > 0),
           'ng', coalesce((select kpn.o from kpn where not kpn.ky), '{}')),
    'ngay', coalesce((select jsonb_agg(jsonb_build_array(n.ngay, n.sl, n.dt, n.don) order by n.ngay) from (
              select t0.ngay, sum(t0.sl) sl, sum(t0.dt) dt, sum(t0.don) don from t0 where t0.p and t0.ky group by 1) n), '[]'),
    'ngay0', coalesce((select jsonb_agg(jsonb_build_array(n.ngay, n.sl, n.dt) order by n.ngay) from (
              select t0.ngay, round(sum(t0.sl * t0.f)) sl, round(sum(t0.dt * t0.f)) dt from t0 where t0.p and not t0.ky group by 1) n), '[]'),
    'gio', coalesce((select jsonb_agg(jsonb_build_array(n.h, n.sl) order by n.h) from (
              select e.key::int h, sum(e.value::numeric) sl from t0, jsonb_each_text(t0.gio) e where t0.p and t0.ky group by 1) n), '[]'),
    'thu', coalesce((select jsonb_agg(jsonb_build_array(n.t, n.sl, n.dt) order by n.t) from (
              select extract(isodow from t0.ngay)::int t, sum(t0.sl) sl, sum(t0.dt) dt from t0 where t0.p and t0.ky group by 1) n), '[]'),
    'tinh', coalesce((select jsonb_agg(jsonb_build_array(n.kv, n.sl) order by n.sl desc, n.kv) from (
              select e.key kv, sum(e.value::numeric) sl from t0, jsonb_each_text(t0.kv) e where t0.p and t0.ky and e.key <> 'Khác'
              group by 1 order by 2 desc limit 15) n), '[]'),
    'kenh', coalesce((select jsonb_agg(jsonb_build_array(n.nhom, n.sl, n.dt, n.sl0) order by n.sl desc) from (
              select t0.nhom, coalesce(sum(t0.sl) filter (where t0.ky), 0) sl, coalesce(sum(t0.dt) filter (where t0.ky), 0) dt,
                round(coalesce(sum(t0.sl * t0.f) filter (where not t0.ky), 0)) sl0 from t0 where t0.p group by 1) n), '[]'),
    'gia', coalesce((select jsonb_agg(jsonb_build_array(gl.g, gl.sl, gl.dt, gl.so_ma, gl.sl0, gl.so_dv) order by gl.g) from gl where gl.sl <> 0 or gl.sl0 <> 0), '[]'),
    'ng', coalesce((select jsonb_agg(jsonb_build_array(n.ng, n.sl, n.dt, n.sl0, n.dt0, n.so_ma) order by n.sl desc) from (
              select a.ng, round(coalesce(sum(a.sl) filter (where a.ky), 0)) sl, round(coalesce(sum(a.dt) filter (where a.ky), 0)) dt,
                round(coalesce(sum(a.sl) filter (where not a.ky), 0)) sl0, round(coalesce(sum(a.dt) filter (where not a.ky), 0)) dt0,
                count(distinct a.k) filter (where a.ky and a.sl > 0) so_ma from a group by 1) n), '[]'),
    'n3', coalesce((select jsonb_agg(jsonb_build_array(n.n3, n.ng, n.sl, n.dt, n.sl0, n.so_ma) order by n.sl desc) from (
              select z.n3, max(z.ng) ng, round(coalesce(sum(z.sl) filter (where z.ky), 0)) sl, round(coalesce(sum(z.dt) filter (where z.ky), 0)) dt,
                round(coalesce(sum(z.sl) filter (where not z.ky), 0)) sl0, count(distinct z.k) filter (where z.ky and z.sl > 0) so_ma
              from (select a.*, coalesce(nullif(btrim(s.n3), ''), 'Khác') n3 from a left join xb_sp s on s.mm = a.mm) z group by 1) n
              where n.sl <> 0 or n.sl0 <> 0), '[]'),
    'size', coalesce((select jsonb_agg(jsonb_build_array(n.sz, n.sl, n.sl0)) from (
              select a.sz, round(coalesce(sum(a.sl) filter (where a.ky), 0)) sl, round(coalesce(sum(a.sl) filter (where not a.ky), 0)) sl0
              from a where a.sz is not null group by 1) n), '[]'),
    'sp_n', (select count(*) from sp where sp.sl > 0),
    'sp', coalesce((select jsonb_agg(jsonb_build_array(sp.k, sp.sl, sp.dt, sp.sl0, sp.n, coalesce(spdv.so_dv, 0), floor(extract(epoch from sp.cuoi) * 1000),
              spg.g, coalesce(spc.o, '{}'), coalesce(spz.o, '{}'), sp.tra, sp.ng, sp.dt0) order by sp.sl desc, sp.k)
            from chon join sp on sp.k = chon.k left join spdv on spdv.k = sp.k left join spg on spg.k = sp.k
              left join spc on spc.k = sp.k left join spz on spz.k = sp.k), '[]'),
    'dv', coalesce((select jsonb_agg(jsonb_build_array(dv.dv, _fn_bc_ten(dv.dv), dv.sl, dv.dt, dv.don, dv.sl0, dv.dt0, coalesce(dvm.so_ma, 0), dv.ngay_ban,
              dvt.k, dvt.s, dv.so_con) order by dv.sl desc, dv.dv)
            from dv left join dvm on dvm.dv = dv.dv left join dvt on dvt.dv = dv.dv), '[]'),
    'dvn', coalesce((select jsonb_object_agg(dvn.dv, dvn.o) from dvn), '{}'),
    'dvg', coalesce((select jsonb_agg(jsonb_build_array(t.dv, t.g, t.s)) from (
              select m.dv, x.g, round(sum(x.sl)) s from x join m on m.nhom = x.nhom and m.con = x.con
              where x.gs = 13 and x.ky and v_scap is not null and x.g in (select gtop.g from gtop) group by 1, 2 having sum(x.sl) <> 0) t), '[]'),
    'dvng', coalesce((select jsonb_agg(jsonb_build_array(t.dv, t.ng, t.s)) from (
              select bd.dv, bd.ng, sum(bd.s) s from bd group by 1, 2 having sum(bd.s) <> 0) t), '[]'),
    'spm', _fn_bc_spm((select jsonb_agg(jsonb_build_array(rep.k, rep.mm)) from rep)),
    -- NEW - 322: cây hàng hóa đủ mọi mã (mẫu + màu × mức giá) để màn hình tự gộp theo ngành › nhóm hàng › mức giá › mẫu › màu
    'cay', coalesce((select jsonb_agg(jsonb_build_array(z.mm, z.g, z.sl, z.sl0)) from (
              select a.mm, a.g, round(coalesce(sum(a.sl) filter (where a.ky), 0)) sl, round(coalesce(sum(a.sl) filter (where not a.ky), 0)) sl0
              from a group by 1, 2) z where z.sl <> 0 or z.sl0 <> 0), '[]'),
    'sm', coalesce((select jsonb_object_agg(z.mm, jsonb_build_array(z.ng, coalesce(nullif(btrim(s.n3), ''), 'Khác'),
                case when s.hinh like 'https://nonson.vn/vnt_upload/product/%' then substr(s.hinh, 38) else s.hinh end))
              from (select a.mm, max(a.ng) ng from a group by 1) z left join xb_sp s on s.mm = z.mm), '{}'),
    'ngayng', coalesce((select jsonb_agg(jsonb_build_array(z.ngay, z.ng, z.sl) order by z.ngay) from (
              select d.ngay, d.ng, sum(d.sl) sl from bc_d0 d
              where d.ngay between v_tu and v_den and d.nhom = any(v_gf) and (v_con is null or d.con = any(v_con)) and d.ng <> '*'
                and (v_ng is null or d.ng = any(v_ng)) group by 1, 2) z), '[]'),
    'trang', coalesce((select jsonb_object_agg(z.ng, z.tra) from (
              select a.ng, sum(a.tra) tra from a where a.ky group by 1 having sum(a.tra) > 0) z), '{}')
  ) into v;
  return v;
end $$;
