-- =====================================================================================================
-- 321 — BÁO CÁO HÀNG HÓA: TĂNG TỐC LẦN 2 (NEW - 321, app 3.179.1) — chạy sau 320 — ĐÃ CHẠY 05/12/2026
--   Đo lại trên máy chủ thật (quyền anon, giới hạn 3 giây): Toàn hệ thống 30 ngày 1,8–2,3 giây · 90 ngày 2,5 giây · 7 ngày 0,5–0,7 giây
--   · Cửa hàng 0,7–0,9 · Đội sale 0,5 · Online 0,6–0,7 · 1 khu vực 0,15 · 1 cửa hàng 0,07 · Tồn toàn hệ thống 1,7–2,5 · Bán + Tồn toàn hệ thống 1,8–2,1
--   · chi tiết 1 mã 0,4 · 1 lượt làm mới (fn_bc_lam) 1,4 giây. Đối chiếu với 320 trên Postgres tại chỗ: 34/34 trường hợp ra số giống hệt.
--   Đo trên máy chủ thật sau 320: Toàn hệ thống 30 ngày còn 3,2–4 giây (giới hạn 3 giây).
--   Nguyên nhân: máy chủ so chữ theo bảng chữ ICU (chậm) mỗi lần gộp / sắp xếp mã; tổng tiền kiểu numeric; bộ nhớ gộp 64MB
--   khiến máy chủ chọn cách sắp xếp thay vì băm.
--   Sửa (không đổi số liệu): khóa gộp so theo byte (collate "C"), cộng số bằng float8 (số nguyên < 9 triệu tỷ vẫn chính xác),
--   bộ nhớ gộp 256MB cho 3 hàm báo cáo (chỉ Quản trị / Điều phối mở phạm vi rộng);
--   luôn lập kế hoạch theo đúng tham số từng lần (force_custom_plan) — kế hoạch dùng chung sau 5 lần gọi làm chậm gấp đôi.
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
    'spm', _fn_bc_spm((select jsonb_agg(jsonb_build_array(rep.k, rep.mm)) from rep))
  ) into v;
  return v;
end $$;

create or replace function chiahang.fn_bc_ton(p_token uuid, p_loc jsonb)
returns jsonb language plpgsql security definer set search_path = chiahang, public set work_mem = '256MB' set plan_cache_mode = force_custom_plan as $$
declare u jsonb; L jsonb; P jsonb; S jsonb; v jsonb; v_hn date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
  v_cap text; v_ng text[]; v_kho text[]; v_onl boolean; v_pkho text[]; v_ponl boolean; v_scap text; v_gds boolean; v_luc timestamptz; v_ve boolean;
begin
  u := _fn_bc_u(p_token);
  L := _fn_bc_loc(p_loc);
  P := _fn_bc_pv(u, p_loc->>'pv');
  S := coalesce(P->'ss', P);
  v_cap := L->>'cap'; v_ng := _fn_bc_arr(L->'ng');
  v_kho := coalesce(_fn_bc_arr(S->'kho'), '{}'); v_onl := coalesce((S->>'onl')::boolean, false);
  v_pkho := coalesce(_fn_bc_arr(P->'kho'), '{}'); v_ponl := coalesce((P->>'onl')::boolean, false);
  v_scap := case when P->'ss' is not null or not (P->>'la')::boolean then S->>'cap' end;
  v_gds := (P->>'k') = 'ds' or (P->>'k') like 'ds:%';
  v_ve := cardinality(v_kho) <= 60;
  perform _fn_bc_chup();
  select max(t.snapshot_at) into v_luc from ton_kho t where t.ma_ch = any(v_kho);
  if v_onl then v_luc := greatest(v_luc, (select max(n.luc) from nh_ton n)); end if;
  with
  -- 1 lượt qua dòng tồn → 2 tập gộp (gs): 2 = mã × size × ngành × giá niêm yết · 1 = mã × kho
  y as materialized (
    select grouping(t.dv, t.sz) gs, t.p, t.mm, t.mc, t.sz, t.ng, t.n3, t.gny, t.dv, t.nhom, t.kv,
      sum(t.ton) ton, sum(t.ve) ve, sum(t.ton * t.gny::float8) gt
    from (select t.dv collate "C" dv, t.nhom collate "C" nhom, t.kv collate "C" kv, t.mm collate "C" mm,
            (case when v_cap = 'ma' then t.mact else '' end) collate "C" mc, t.ng collate "C" ng, t.n3 collate "C" n3, t.gny, t.sz collate "C" sz, t.ton, t.ve,
            (t.dv = any(v_pkho) or (v_ponl and t.dv = 'ONLINE')) p
          from _fn_bc_ton_dong(v_kho, v_onl, v_ve) t where v_ng is null or t.ng = any(v_ng)) t
    group by grouping sets ((t.p, t.mm, t.mc, t.sz, t.ng, t.n3, t.gny), (t.p, t.mm, t.mc, t.ng, t.dv, t.nhom, t.kv))),
  dg as materialized (   -- đội sale: giá bán thật hay dùng nhất 60 ngày của từng mẫu + màu
    select d.mm, (array_agg(d.g order by d.s desc, d.g))[1] g from (
      select d.mm, d.g, sum(d.sl) s from bc_d1 d where v_gds and d.nguon = 'd' and d.ngay > v_hn - 60 and d.g > 0 and d.sl > 0 group by 1, 2) d group by 1),
  a as materialized (
    select case v_cap when 'mau' then split_part(y.mm, '-', 1) when 'ma' then y.mc else y.mm end k, y.mm, y.sz, y.ng, y.n3, y.gny,
      round(case when v_gds then coalesce(dg.g, y.gny) else y.gny end, -4)::int g, y.ton, y.ve, y.gt
    from y left join dg on dg.mm = y.mm where y.gs = 2 and y.p),
  b2 as materialized (
    select case v_cap when 'mau' then split_part(y.mm, '-', 1) when 'ma' then y.mc else y.mm end k, y.mm, y.ng, y.dv, y.nhom, y.p,
      _fn_bc_kt(v_scap, y.nhom, y.dv, y.kv) dvk, y.ton, y.ve, y.gt
    from y where y.gs = 1),
  sp as materialized (select a.k, sum(a.ton) ton, sum(a.ve) ve, sum(a.gt) gt, max(a.ng) ng, max(a.gny) gny, max(a.g) g from a group by 1),
  spdv as (select z.k, count(*) so_dv from (select b2.k from b2 where b2.p group by b2.k, b2.dv having sum(b2.ton) > 0) z group by 1),
  chon as materialized ((select sp.k from sp order by sp.ton desc, sp.k limit 600) union (select sp.k from sp where sp.ve > 0 order by sp.ve desc limit 60)),
  spz as (select z.k, jsonb_object_agg(z.sz, z.s) o from (select a.k, a.sz, sum(a.ton) s from a
            where a.sz is not null and a.k in (select chon.k from chon) group by 1, 2 having sum(a.ton) > 0) z group by 1),
  dv as (select b2.dvk, sum(b2.ton) ton, sum(b2.ve) ve, sum(b2.gt) gt from b2 where v_scap is not null group by 1),
  dkk as materialized (select b2.dvk, b2.k, sum(b2.ton) s from b2 where v_scap is not null group by 1, 2),
  dvm as (select dkk.dvk, count(*) filter (where dkk.s > 0) so_ma from dkk group by 1),
  dvkho as (select z.dvk, count(*) so_kho from (select b2.dvk from b2 where v_scap is not null group by b2.dvk, b2.dv having sum(b2.ton) > 0) z group by 1),
  dvt as (select distinct on (dkk.dvk) dkk.dvk, dkk.k, dkk.s from dkk order by dkk.dvk, dkk.s desc, dkk.k),
  pk as materialized (select b2.k, b2.mm, sum(b2.ton + b2.ve) s from b2 where b2.k in (select chon.k from chon) or b2.k in (select dvt.k from dvt) group by 1, 2),
  rep as (select distinct on (pk.k) pk.k, pk.mm from pk order by pk.k, pk.s desc, pk.mm)
  select jsonb_build_object(
    'pv', P - 'ss', 'L', L, 'luc', v_luc, 'gds', v_gds, 've_co', v_ve,
    'k', (select jsonb_build_object('ton', coalesce(sum(a.ton), 0), 've', coalesce(sum(a.ve), 0), 'gt', coalesce(sum(a.gt), 0),
            'so_ma', (select count(*) from sp where sp.ton > 0),
            'so_dv', (select count(*) from (select b2.dv from b2 where b2.p group by 1 having sum(b2.ton) > 0) z),
            'bh', coalesce(sum(a.ton) filter (where a.ng = 'BH'), 0), 'nv', coalesce(sum(a.ton) filter (where a.ng = 'NV'), 0),
            'pk', coalesce(sum(a.ton) filter (where a.ng = 'PK'), 0)) from a),
    'ng', coalesce((select jsonb_agg(jsonb_build_array(n.ng, n.ton, n.gt, n.so_ma, n.ve) order by n.ton desc) from (
            select a.ng, sum(a.ton) ton, sum(a.gt) gt, count(distinct a.k) filter (where a.ton > 0) so_ma, sum(a.ve) ve from a group by 1) n), '[]'),
    'n3', coalesce((select jsonb_agg(jsonb_build_array(n.n3, n.ng, n.ton, n.gt, n.so_ma) order by n.ton desc) from (
            select a.n3, max(a.ng) ng, sum(a.ton) ton, sum(a.gt) gt, count(distinct a.k) filter (where a.ton > 0) so_ma from a group by 1 having sum(a.ton) > 0) n), '[]'),
    'gia', coalesce((select jsonb_agg(jsonb_build_array(n.g, n.ton, n.gt, n.so_ma, n.ve) order by n.g) from (
            select a.g, sum(a.ton) ton, sum(a.gt) gt, count(distinct a.k) filter (where a.ton > 0) so_ma, sum(a.ve) ve from a group by 1) n), '[]'),
    'size', coalesce((select jsonb_agg(jsonb_build_array(n.sz, n.ton)) from (select a.sz, sum(a.ton) ton from a where a.sz is not null group by 1) n), '[]'),
    'nhom', coalesce((select jsonb_agg(jsonb_build_array(n.nhom, n.ton, n.gt, n.ve)) from (
            select b2.nhom, sum(b2.ton) ton, sum(b2.gt) gt, sum(b2.ve) ve from b2 where b2.p group by 1) n), '[]'),
    'sp_n', (select count(*) from sp where sp.ton > 0),
    'sp', coalesce((select jsonb_agg(jsonb_build_array(sp.k, sp.ton, sp.ve, sp.gt, coalesce(spdv.so_dv, 0), sp.gny, sp.g, coalesce(spz.o, '{}'), sp.ng) order by sp.ton desc, sp.k)
            from chon join sp on sp.k = chon.k left join spdv on spdv.k = sp.k left join spz on spz.k = sp.k), '[]'),
    'dv', coalesce((select jsonb_agg(jsonb_build_array(dv.dvk, case when dv.dvk = 'on' then 'Kho online' else _fn_bc_ten(dv.dvk) end,
              dv.ton, dv.ve, dv.gt, coalesce(dvm.so_ma, 0), dvt.k, dvt.s, coalesce(dvkho.so_kho, 0)) order by dv.ton desc, dv.dvk)
            from dv left join dvm on dvm.dvk = dv.dvk left join dvt on dvt.dvk = dv.dvk left join dvkho on dvkho.dvk = dv.dvk), '[]'),
    'dvng', coalesce((select jsonb_agg(jsonb_build_array(z.dvk, z.ng, z.s)) from (
            select b2.dvk, b2.ng, sum(b2.ton) s from b2 where v_scap is not null group by 1, 2 having sum(b2.ton) > 0) z), '[]'),
    'ls', coalesce((select jsonb_agg(jsonb_build_array(z.ngay, z.sl, z.gt) order by z.ngay) from (
            select b.ngay, sum(b.sl) sl, sum(b.gt) gt from bc_ton_ngay b
            where b.ngay > v_hn - 120 and (b.dv = any(v_pkho) or (v_ponl and b.dv = 'ONLINE')) and (v_ng is null or b.ng = any(v_ng))
            group by 1) z), '[]'),
    'spm', _fn_bc_spm((select jsonb_agg(jsonb_build_array(rep.k, rep.mm)) from rep))
  ) into v;
  return v;
end $$;

create or replace function chiahang.fn_bc_kh(p_token uuid, p_loc jsonb)
returns jsonb language plpgsql security definer set search_path = chiahang, public set work_mem = '256MB' set plan_cache_mode = force_custom_plan as $$
declare u jsonb; L jsonb; P jsonb; S jsonb; v jsonb; v_hn date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
  v_tu date; v_den date; v_cap text; v_ng text[]; v_gf text[]; v_con text[]; v_sgf text[]; v_scon text[]; v_scap text;
  v_kho text[]; v_onl boolean; v_pkho text[]; v_ponl boolean; v_gds boolean; v_cho int := 0; v_ve boolean;
begin
  u := _fn_bc_u(p_token);
  L := _fn_bc_loc(p_loc);
  P := _fn_bc_pv(u, p_loc->>'pv');
  S := coalesce(P->'ss', P);
  v_tu := (L->>'tu')::date; v_den := (L->>'den')::date; v_cap := L->>'cap'; v_ng := _fn_bc_arr(L->'ng');
  v_gf := coalesce(_fn_bc_arr(P->'gf'), '{}'); v_con := _fn_bc_arr(P->'con'); v_sgf := coalesce(_fn_bc_arr(S->'gf'), '{}'); v_scon := _fn_bc_arr(S->'con');
  v_kho := coalesce(_fn_bc_arr(S->'kho'), '{}'); v_onl := coalesce((S->>'onl')::boolean, false);
  v_pkho := coalesce(_fn_bc_arr(P->'kho'), '{}'); v_ponl := coalesce((P->>'onl')::boolean, false);
  v_scap := case when P->'ss' is not null or not (P->>'la')::boolean then S->>'cap' end;
  v_gds := (P->>'k') = 'ds' or (P->>'k') like 'ds:%';
  v_ve := cardinality(v_kho) <= 60;
  if cardinality(v_sgf) > 0 then v_cho := _fn_bc_cu(v_sgf, v_tu, v_den); end if;
  with
  -- bán: 2 tập gộp (gs): 2 = mã × giá × size × ngành · 1 = mã × đơn vị
  b as materialized (
    select grouping(r.con, r.sz) gs, r.p, r.mm, r.mc, r.g, r.sz, r.ng, r.nhom, r.con, sum(r.sl) sl, sum(r.dt) dt
    from (select (d.nhom = any(v_gf) and (v_con is null or d.con = any(v_con))) p, d.mm collate "C" mm,
            (case when v_cap = 'ma' then d.mact else '' end) collate "C" mc,
            d.g, d.sz collate "C" sz, d.ng collate "C" ng, d.nhom collate "C" nhom, d.con collate "C" con, d.sl, d.dt::float8 dt
          from bc_d1 d where d.ngay between v_tu and v_den and d.nhom = any(v_sgf) and (v_scon is null or d.con = any(v_scon))
            and (v_ng is null or d.ng = any(v_ng))) r
    group by grouping sets ((r.p, r.mm, r.mc, r.g, r.sz, r.ng), (r.p, r.mm, r.mc, r.ng, r.nhom, r.con))),
  -- tồn: 2 tập gộp (gs): 2 = mã × size × ngành × giá niêm yết · 1 = mã × kho
  y as materialized (
    select grouping(t.dv, t.sz) gs, t.p, t.mm, t.mc, t.sz, t.ng, t.n3, t.gny, t.dv, t.nhom, t.kv, sum(t.ton) ton, sum(t.ve) ve
    from (select t.dv collate "C" dv, t.nhom collate "C" nhom, t.kv collate "C" kv, t.mm collate "C" mm,
            (case when v_cap = 'ma' then t.mact else '' end) collate "C" mc, t.ng collate "C" ng, t.n3 collate "C" n3, t.gny, t.sz collate "C" sz, t.ton, t.ve,
            (t.dv = any(v_pkho) or (v_ponl and t.dv = 'ONLINE')) p
          from _fn_bc_ton_dong(v_kho, v_onl, v_ve) t where v_ng is null or t.ng = any(v_ng)) t
    group by grouping sets ((t.p, t.mm, t.mc, t.sz, t.ng, t.n3, t.gny), (t.p, t.mm, t.mc, t.ng, t.dv, t.nhom, t.kv))),
  dg as materialized (
    select d.mm, (array_agg(d.g order by d.s desc, d.g))[1] g from (
      select d.mm, d.g, sum(d.sl) s from bc_d1 d where v_gds and d.nguon = 'd' and d.ngay > v_hn - 60 and d.g > 0 and d.sl > 0 group by 1, 2) d group by 1),
  bp as materialized (
    select case v_cap when 'mau' then split_part(b.mm, '-', 1) when 'ma' then b.mc else b.mm end k, b.mm, b.ng,
      coalesce(nullif(btrim(s.n3), ''), 'Khác') n3, b.g, b.sz, b.sl, b.dt
    from b left join xb_sp s on s.mm = b.mm where b.gs = 2 and b.p),
  b2 as materialized (
    select case v_cap when 'mau' then split_part(b.mm, '-', 1) when 'ma' then b.mc else b.mm end k, b.mm, b.p, b.nhom, b.con, b.sl, b.dt
    from b where b.gs = 1),
  m as materialized (
    select z.nhom, z.con, _fn_bc_k(v_scap, z.nhom, z.con, h.khu_vuc) dv
    from (select distinct b2.nhom, b2.con from b2) z left join cua_hang h on v_scap = 'kv' and h.ma_ch = z.con),
  tp as materialized (
    select case v_cap when 'mau' then split_part(y.mm, '-', 1) when 'ma' then y.mc else y.mm end k, y.mm, y.ng, y.n3, y.sz, y.ton, y.ve,
      round(case when v_gds then coalesce(dg.g, y.gny) else y.gny end, -4)::int g
    from y left join dg on dg.mm = y.mm where y.gs = 2 and y.p),
  t2 as materialized (
    select case v_cap when 'mau' then split_part(y.mm, '-', 1) when 'ma' then y.mc else y.mm end k, y.mm, y.p, y.dv,
      _fn_bc_kt(v_scap, y.nhom, y.dv, y.kv) dvk, y.ton, y.ve
    from y where y.gs = 1),
  sb as (select bp.k, sum(bp.sl) sl, sum(bp.dt) dt, max(bp.ng) ng from bp group by 1),
  sbdv as (select z.k, count(*) dv_ban from (select b2.k from b2 where b2.p group by b2.k, b2.nhom, b2.con having sum(b2.sl) > 0) z group by 1),
  st as (select tp.k, sum(tp.ton) ton, sum(tp.ve) ve, max(tp.ng) ng from tp group by 1),
  stdv as (select z.k, count(*) dv_ton from (select t2.k from t2 where t2.p group by t2.k, t2.dv having sum(t2.ton) > 0) z group by 1),
  j as materialized (
    select coalesce(sb.k, st.k) k, coalesce(sb.sl, 0) sl, coalesce(sb.dt, 0) dt, coalesce(st.ton, 0) ton, coalesce(st.ve, 0) ve,
      coalesce(sbdv.dv_ban, 0) dv_ban, coalesce(stdv.dv_ton, 0) dv_ton, coalesce(sb.ng, st.ng) ng
    from sb full join st on st.k = sb.k
    left join sbdv on sbdv.k = coalesce(sb.k, st.k) left join stdv on stdv.k = coalesce(sb.k, st.k)
    where coalesce(sb.sl, 0) <> 0 or coalesce(st.ton, 0) > 0 or coalesce(st.ve, 0) > 0),
  chon as materialized (select j.k from j order by greatest(j.sl, 0) + j.ton desc, j.k limit 4000),
  rp as (select distinct on (z.k) z.k, z.mm from (
           select bp.k, bp.mm, sum(bp.sl) s from bp group by 1, 2 union all select tp.k, tp.mm, sum(tp.ton) from tp group by 1, 2) z
         where z.k in (select chon.k from chon) order by z.k, z.s desc, z.mm)
  select jsonb_build_object(
    'pv', P - 'ss', 'L', L, 'cho', v_cho, 'gds', v_gds, 've_co', v_ve, 'luc', (select max(x.snapshot_at) from ton_kho x where x.ma_ch = any(v_kho)),
    'k', (select jsonb_build_object('sl', coalesce(sum(j.sl), 0), 'dt', coalesce(sum(j.dt), 0), 'ton', coalesce(sum(j.ton), 0), 've', coalesce(sum(j.ve), 0),
            'so_ma_ban', count(*) filter (where j.sl > 0), 'so_ma_ton', count(*) filter (where j.ton > 0)) from j),
    'sp_n', (select count(*) from j),
    'sp', coalesce((select jsonb_agg(jsonb_build_array(j.k, j.sl, j.dt, j.ton, j.ve, j.dv_ban, j.dv_ton, j.ng) order by greatest(j.sl, 0) + j.ton desc, j.k)
            from chon join j on j.k = chon.k), '[]'),
    'dv', coalesce((select jsonb_agg(jsonb_build_array(z.dv, case when z.dv = 'on' then 'Online' else _fn_bc_ten(z.dv) end, z.sl, z.dt, z.ton, z.ve) order by z.sl desc, z.dv) from (
            select coalesce(mb.dv, n.dvk) dv, coalesce(mb.sl, 0) sl, coalesce(mb.dt, 0) dt, coalesce(n.ton, 0) ton, coalesce(n.ve, 0) ve
            from (select m.dv, sum(b2.sl) sl, sum(b2.dt) dt from b2 join m on m.nhom = b2.nhom and m.con = b2.con where v_scap is not null group by 1) mb
            full join (select t2.dvk, sum(t2.ton) ton, sum(t2.ve) ve from t2 where v_scap is not null group by 1) n on n.dvk = mb.dv) z), '[]'),
    'gia', coalesce((select jsonb_agg(jsonb_build_array(z.g, z.sl, z.ton, z.ve) order by z.g) from (
            select coalesce(m.g, n.g) g, coalesce(m.sl, 0) sl, coalesce(n.ton, 0) ton, coalesce(n.ve, 0) ve
            from (select bp.g, sum(bp.sl) sl from bp group by 1) m full join (select tp.g, sum(tp.ton) ton, sum(tp.ve) ve from tp group by 1) n on n.g = m.g) z), '[]'),
    'ng', coalesce((select jsonb_agg(jsonb_build_array(z.ng, z.sl, z.ton, z.ve)) from (
            select coalesce(m.ng, n.ng) ng, coalesce(m.sl, 0) sl, coalesce(n.ton, 0) ton, coalesce(n.ve, 0) ve
            from (select bp.ng, sum(bp.sl) sl from bp group by 1) m full join (select tp.ng, sum(tp.ton) ton, sum(tp.ve) ve from tp group by 1) n on n.ng = m.ng) z), '[]'),
    'n3', coalesce((select jsonb_agg(jsonb_build_array(z.n3, z.ng, z.sl, z.ton, z.ve) order by z.sl desc) from (
            select coalesce(m.n3, n.n3) n3, coalesce(m.ng, n.ng) ng, coalesce(m.sl, 0) sl, coalesce(n.ton, 0) ton, coalesce(n.ve, 0) ve
            from (select bp.n3, max(bp.ng) ng, sum(bp.sl) sl from bp group by 1) m
            full join (select tp.n3, max(tp.ng) ng, sum(tp.ton) ton, sum(tp.ve) ve from tp group by 1) n on n.n3 = m.n3) z), '[]'),
    'size', coalesce((select jsonb_agg(jsonb_build_array(z.sz, z.sl, z.ton)) from (
            select coalesce(m.sz, n.sz) sz, coalesce(m.sl, 0) sl, coalesce(n.ton, 0) ton
            from (select bp.sz, sum(bp.sl) sl from bp where bp.sz is not null group by 1) m
            full join (select tp.sz, sum(tp.ton) ton from tp where tp.sz is not null group by 1) n on n.sz = m.sz) z), '[]'),
    'spm', _fn_bc_spm((select jsonb_agg(jsonb_build_array(rp.k, rp.mm)) from rp))
  ) into v;
  return v;
end $$;

alter function chiahang.fn_bc_sp(uuid, jsonb, text) set plan_cache_mode = force_custom_plan;
