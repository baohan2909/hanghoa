-- =====================================================================================================
-- 320 — BÁO CÁO HÀNG HÓA: TĂNG TỐC (NEW - 320, app 3.179.1) — chạy sau 319 — ĐÃ CHẠY 05/12/2026 (fn_bc_ban / fn_bc_ton / fn_bc_kh thay tiếp bằng 321)
--   Lý do: trên máy chủ thật, báo cáo Toàn hệ thống / Cửa hàng / Đội sale 30 ngày mất 5–13 giây (giới hạn 3 giây / lệnh):
--     (1) mỗi lần mở báo cáo phải kiểm + nạp lại bảng đệm 4 nguồn (1,5–2 giây);
--     (2) truy vấn chính đi qua ~172.000 dòng tổng hợp nhiều lượt.
--   Sửa:
--     (1) TÁCH làm mới ra hàm riêng fn_bc_lam (app gọi chạy nền sau khi đã hiện số): kiểm theo từng khúc ngày nhỏ,
--         mỗi lượt ≤ ~1,5 giây, ghi dấu "đã kiểm lúc" từng ngày vào bc_kt (hôm nay 60 giây, 35 ngày gần 30 phút, cũ hơn 6 giờ
--         — đúng 3 tầng của 315). Báo cáo chỉ ĐỌC + trả số ngày chưa kiểm (cho) để app biết gọi làm mới.
--     (2) Truy vấn chính gộp 1 lượt (grouping sets) từ bc_d1 thành các tập nhỏ rồi mới tính; size tính sẵn (cột sinh tự động);
--         tồn cũng gộp 1 lượt; chi tiết 1 mã lọc theo mã mẹ (chỉ mục mới).
--   Không đổi số liệu: cùng nguồn, cùng công thức (đối chiếu hàm cũ ↔ hàm mới trên Postgres tại chỗ trước khi chạy).
--   Khác nhỏ: "số đơn vị bán" của 1 mã / 1 mức giá = số đơn vị có tổng bán > 0 trong kỳ (trước: có ít nhất 1 dòng bán > 0).
-- =====================================================================================================
set search_path = chiahang, public;

-- 1. Size tính sẵn + chỉ mục mã mẹ -------------------------------------------------------------------------------
alter table chiahang.bc_d1 add column if not exists sz text generated always as (substring(mact from '-(XS|S|M|L|XL|XXL|2XL|3XL)$')) stored;
create index if not exists idx_bc_d1_mm on chiahang.bc_d1 (mm, ngay);

-- 2. Dấu "đã kiểm" từng ngày × nguồn + làm mới theo khúc nhỏ -----------------------------------------------------
create table if not exists chiahang.bc_kt (nguon char(1) not null, ngay date not null, luc timestamptz not null default now(),
  primary key (nguon, ngay));
alter table chiahang.bc_kt enable row level security;
revoke all on chiahang.bc_kt from anon, authenticated;

-- nhóm kênh → nguồn bảng đệm (t TikTok · d đội sale · n Nhanh · c cửa hàng)
create or replace function chiahang._fn_bc_ng(p_gf text[])
returns text[] language sql immutable as $$
  select coalesce(array(select distinct case when g like 'tt:%' then 't' when g = 'ds' then 'd' when g like 'nh:%' then 'n' else 'c' end
                        from unnest(p_gf) g where g like 'tt:%' or g = 'ds' or g like 'nh:%' or g = 'ch' order by 1), '{}')
$$;

-- thời hạn 1 lần kiểm (3 tầng như 315)
create or replace function chiahang._fn_bc_ttl(p_ngay date)
returns interval language sql stable as $$
  select case when p_ngay >= (now() at time zone 'Asia/Ho_Chi_Minh')::date - 2 then interval '60 seconds'
              when p_ngay >= (now() at time zone 'Asia/Ho_Chi_Minh')::date - 35 then interval '30 minutes'
              else interval '6 hours' end
$$;

-- số (nguồn × ngày) trong khoảng đang quá hạn kiểm
create or replace function chiahang._fn_bc_cu(p_gf text[], p_tu date, p_den date)
returns int language sql stable security definer set search_path = chiahang, public as $$
  select count(*)::int
  from unnest(_fn_bc_ng(p_gf)) n
  cross join generate_series(p_tu, least(p_den, (now() at time zone 'Asia/Ho_Chi_Minh')::date), interval '1 day') g
  left join bc_kt k on k.nguon = n and k.ngay = g::date
  where k.luc is null or k.luc < now() - _fn_bc_ttl(g::date)
$$;

-- làm mới bảng đệm + tổng hợp ngày cho các ngày quá hạn: mới nhất trước, khúc nhỏ, dừng khi hết ngân sách
--   (dùng chung khóa với _fn_xb_lam của 315 → không bao giờ 2 người cùng nạp; người sau nhận cho = -1)
create or replace function chiahang._fn_bc_lam(p_gf text[], p_tu date, p_den date, p_ngan_sach interval default '1 second')
returns jsonb language plpgsql security definer set search_path = chiahang, public as $$
declare t0 timestamptz := clock_timestamp(); v_hn date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
  v_n text; v_cu date[]; i int; j int; a date; b date; v_dai int; v_ky jsonb; v_doi date[]; v_xong date[]; d date;
  v_nap int := 0; v_kt int := 0; v_het boolean := false;
begin
  if not pg_try_advisory_xact_lock(hashtext('chiahang.xb_lam')) then
    return jsonb_build_object('cho', -1, 'nap', 0, 'kt', 0);
  end if;
  perform _fn_xb_sp_lam();
  foreach v_n in array _fn_bc_ng(p_gf) loop
    exit when v_het;
    v_cu := array(select g::date from generate_series(p_tu, least(p_den, v_hn), interval '1 day') g
                  left join bc_kt k on k.nguon = v_n and k.ngay = g::date
                  where k.luc is null or k.luc < now() - _fn_bc_ttl(g::date) order by 1 desc);
    i := 1;
    while i <= coalesce(cardinality(v_cu), 0) loop
      if clock_timestamp() - t0 > p_ngan_sach then v_het := true; exit; end if;
      -- khúc ngày liền nhau; độ dài theo chi phí đo thật của từng nguồn (ngày gần đắt hơn ngày cũ)
      b := v_cu[i]; a := b; j := i + 1;
      v_dai := case when b >= v_hn - 2 then case v_n when 'n' then 1 else 2 end
                    when b >= v_hn - 35 then case v_n when 't' then 4 when 'n' then 8 when 'c' then 6 else 20 end
                    else case v_n when 't' then 5 when 'n' then 10 when 'c' then 7 else 31 end end;
      while j <= cardinality(v_cu) and v_cu[j] = a - 1 and b - a + 1 < v_dai loop a := v_cu[j]; j := j + 1; end loop;
      execute format($q$
        select coalesce(jsonb_object_agg(s.ngay::text, s.ky) filter (where s.ky is not null), '{}'), array_agg(s.ngay order by s.ngay desc)
        from (select coalesce(x.ngay, y.ngay) ngay, x.ky
              from chiahang._fn_xb_ky(%L, %L::date, %L::date) x
              full join (select k.ngay, k.ky from chiahang.xb_ky k where k.nguon = %L and k.ngay between %L::date and %L::date) y on y.ngay = x.ngay
              where x.ky is distinct from y.ky) s$q$, v_n, a, b, v_n, a, b)
        into v_ky, v_doi;
      v_xong := '{}';
      foreach d in array coalesce(v_doi, '{}'::date[]) loop
        if clock_timestamp() - t0 > p_ngan_sach then v_het := true; exit; end if;
        perform _fn_xb_nap(v_n, array[d]);
        if v_ky ? d::text then
          insert into xb_ky (nguon, ngay, ky, luc) values (v_n, d, v_ky->>(d::text), now())
          on conflict (nguon, ngay) do update set ky = excluded.ky, luc = now();
        else
          delete from xb_ky k where k.nguon = v_n and k.ngay = d;
        end if;
        v_xong := v_xong || d; v_nap := v_nap + 1;
      end loop;
      -- đánh dấu đã kiểm: mọi ngày trong khúc trừ ngày có đổi mà chưa kịp nạp
      insert into bc_kt (nguon, ngay, luc)
      select v_n, g::date, now() from generate_series(a, b, interval '1 day') g
      where not (g::date = any(coalesce(v_doi, '{}'::date[]))) or g::date = any(v_xong)
      on conflict (nguon, ngay) do update set luc = now();
      v_kt := v_kt + (b - a + 1);
      exit when v_het;
      i := j;
    end loop;
  end loop;
  return jsonb_build_object('cho', _fn_bc_cu(p_gf, p_tu, p_den), 'nap', v_nap, 'kt', v_kt);
end $$;

-- RPC làm mới cho đúng phạm vi + kỳ đang xem (app gọi chạy nền khi báo cáo trả cho > 0)
create or replace function chiahang.fn_bc_lam(p_token uuid, p_loc jsonb)
returns jsonb language plpgsql security definer set search_path = chiahang, public as $$
declare u jsonb; L jsonb; P jsonb; S jsonb; v_sgf text[]; v_tu date; v_den date; v_tu0 date;
begin
  u := _fn_bc_u(p_token);
  L := _fn_bc_loc(p_loc);
  P := _fn_bc_pv(u, p_loc->>'pv');
  S := coalesce(P->'ss', P);
  v_sgf := coalesce(_fn_bc_arr(S->'gf'), '{}');
  if cardinality(v_sgf) = 0 then return jsonb_build_object('cho', 0, 'nap', 0, 'kt', 0); end if;
  v_tu := (L->>'tu')::date; v_den := (L->>'den')::date; v_tu0 := (L->>'tu0')::date;
  if coalesce(p_loc->>'che', 'ban') = 'ban' and v_tu0 >= _fn_bc_dau(v_sgf) then v_tu := least(v_tu0, v_tu); end if;
  return _fn_bc_lam(v_sgf, v_tu, v_den, interval '1 second');
end $$;

-- 3. Dòng tồn: thêm size tính sẵn + lọc 1 mã (cho ngăn chi tiết) ------------------------------------------------
drop function if exists chiahang._fn_bc_ton_dong(text[], boolean, boolean);
create or replace function chiahang._fn_bc_ton_dong(p_kho text[], p_onl boolean, p_ve boolean, p_k text default null, p_cap text default 'mm')
returns table(dv text, nhom text, kv text, mact text, mm text, mau text, ng text, n3 text, gny numeric, ton int, ve int, sz text)
language sql stable security definer set search_path = chiahang, public as $$
  with sp0 as (
    select s.barcode, upper(regexp_replace(s.ma_tham_chieu, '^NS[0-9]{3}', '', 'i')) mact,
      coalesce(nullif(_fn_nh_ma_me(s.ma_tham_chieu), ''), s.ma_tham_chieu) mm,
      fn_nhom_nganh(s.nganh_1) ng, coalesce(nullif(btrim(s.nganh_3), ''), 'Khác') n3, s.gia_niem_yet::numeric gny
    from san_pham s where coalesce(btrim(s.ma_tham_chieu), '') <> '' and coalesce(s.gia_niem_yet, 0) > 0 and s.barcode is not null),
  sp as materialized (
    select sp0.*, split_part(sp0.mm, '-', 1) mau, substring(sp0.mact from '-(XS|S|M|L|XL|XXL|2XL|3XL)$') sz from sp0
    where p_k is null or case p_cap when 'mau' then split_part(sp0.mm, '-', 1) = p_k when 'ma' then sp0.mact = p_k else sp0.mm = p_k end),
  t as (
    select v.ma_ch dv, v.barcode, coalesce(v.ton, 0) ton, coalesce(v.ve, 0) ve
    from fn_dang_ve(p_kho) v where p_ve and cardinality(p_kho) > 0
    union all
    select t.ma_ch, t.barcode, greatest(t.ton_hien_tai, 0), 0 from ton_kho t
    where not p_ve and t.ma_ch = any(p_kho) and (p_k is null or t.barcode in (select sp.barcode from sp))
    union all
    select 'ONLINE', n.barcode, greatest(coalesce(n.con, 0), 0), 0 from nh_ton n
    where p_onl and n.barcode is not null and (p_k is null or n.barcode in (select sp.barcode from sp)))
  select t.dv, case when t.dv = 'ONLINE' then 'on' when t.dv ~ '^(CH|DB)' then 'ch' when t.dv like 'DOISALE%' then 'ds' else 'kho' end,
    h.khu_vuc, sp.mact, sp.mm, sp.mau, sp.ng, sp.n3, sp.gny, t.ton, t.ve, sp.sz
  from t join sp on sp.barcode = t.barcode left join cua_hang h on h.ma_ch = t.dv
  where t.ton > 0 or t.ve > 0
$$;

-- 4. HÀNG BÁN — đọc tổng hợp, gộp 1 lượt ------------------------------------------------------------------------
create or replace function chiahang.fn_bc_ban(p_token uuid, p_loc jsonb)
returns jsonb language plpgsql security definer set search_path = chiahang, public set work_mem = '64MB' as $$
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
    select d.ngay, d.nhom, d.con, d.ngay >= v_tu ky, coalesce(hs.f, 1) f, d.sl, d.dt, d.don, d.tra, d.tang, d.gio, d.kv,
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
        d.mm, case when v_cap = 'ma' then d.mact else '' end mc, d.g, d.sz, d.ng, d.nhom, d.con,
        d.sl * coalesce(hs.f, 1) sl, d.dt * coalesce(hs.f, 1) dt, d.n, d.tra, d.cuoi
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

-- 5. TỒN KHO — gộp 1 lượt ---------------------------------------------------------------------------------------
create or replace function chiahang.fn_bc_ton(p_token uuid, p_loc jsonb)
returns jsonb language plpgsql security definer set search_path = chiahang, public set work_mem = '64MB' as $$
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
      sum(t.ton) ton, sum(t.ve) ve, sum(t.ton * t.gny) gt
    from (select t.dv, t.nhom, t.kv, t.mm, case when v_cap = 'ma' then t.mact else '' end mc, t.ng, t.n3, t.gny, t.sz, t.ton, t.ve,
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

-- 6. BÁN + TỒN — gộp 1 lượt mỗi phía ----------------------------------------------------------------------------
create or replace function chiahang.fn_bc_kh(p_token uuid, p_loc jsonb)
returns jsonb language plpgsql security definer set search_path = chiahang, public set work_mem = '64MB' as $$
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
    from (select (d.nhom = any(v_gf) and (v_con is null or d.con = any(v_con))) p, d.mm, case when v_cap = 'ma' then d.mact else '' end mc,
            d.g, d.sz, d.ng, d.nhom, d.con, d.sl, d.dt
          from bc_d1 d where d.ngay between v_tu and v_den and d.nhom = any(v_sgf) and (v_scon is null or d.con = any(v_scon))
            and (v_ng is null or d.ng = any(v_ng))) r
    group by grouping sets ((r.p, r.mm, r.mc, r.g, r.sz, r.ng), (r.p, r.mm, r.mc, r.ng, r.nhom, r.con))),
  -- tồn: 2 tập gộp (gs): 2 = mã × size × ngành × giá niêm yết · 1 = mã × kho
  y as materialized (
    select grouping(t.dv, t.sz) gs, t.p, t.mm, t.mc, t.sz, t.ng, t.n3, t.gny, t.dv, t.nhom, t.kv, sum(t.ton) ton, sum(t.ve) ve
    from (select t.dv, t.nhom, t.kv, t.mm, case when v_cap = 'ma' then t.mact else '' end mc, t.ng, t.n3, t.gny, t.sz, t.ton, t.ve,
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

-- 7. CHI TIẾT 1 MÃ — lọc theo mã mẹ (chỉ mục) thay vì quét cả kỳ --------------------------------------------------
create or replace function chiahang.fn_bc_sp(p_token uuid, p_loc jsonb, p_k text)
returns jsonb language plpgsql security definer set search_path = chiahang, public as $$
declare u jsonb; L jsonb; P jsonb; S jsonb; v jsonb;
  v_tu date; v_den date; v_tu0 date; v_den0 date; v_cap text; v_gf text[]; v_con text[]; v_sgf text[]; v_scon text[]; v_scap text;
  v_kho text[]; v_onl boolean; v_pkho text[]; v_ponl boolean; v_co0 boolean; v_mms text[];
begin
  u := _fn_bc_u(p_token);
  L := _fn_bc_loc(p_loc);
  P := _fn_bc_pv(u, p_loc->>'pv');
  S := coalesce(P->'ss', P);
  v_tu := (L->>'tu')::date; v_den := (L->>'den')::date; v_tu0 := (L->>'tu0')::date; v_den0 := (L->>'den0')::date; v_cap := L->>'cap';
  v_gf := coalesce(_fn_bc_arr(P->'gf'), '{}'); v_con := _fn_bc_arr(P->'con'); v_sgf := coalesce(_fn_bc_arr(S->'gf'), '{}'); v_scon := _fn_bc_arr(S->'con');
  v_kho := coalesce(_fn_bc_arr(S->'kho'), '{}'); v_onl := coalesce((S->>'onl')::boolean, false);
  v_pkho := coalesce(_fn_bc_arr(P->'kho'), '{}'); v_ponl := coalesce((P->>'onl')::boolean, false);
  v_scap := case when P->'ss' is not null or not (P->>'la')::boolean then S->>'cap' end;
  v_co0 := cardinality(v_sgf) > 0 and v_tu0 >= _fn_bc_dau(v_sgf);
  -- các mẫu + màu thuộc mã đang xem (mã chi tiết luôn bắt đầu bằng mẫu + màu)
  v_mms := array(select s.mm from xb_sp s where case v_cap when 'mau' then split_part(s.mm, '-', 1) = p_k
                                                           when 'ma' then starts_with(p_k, s.mm || '-') or s.mm = p_k else s.mm = p_k end);
  with _bc_x as materialized (
    select d.ngay, d.nhom, d.con, d.mm, d.mact, d.g, d.sl, d.dt, d.ngay >= v_tu ky,
      (d.nhom = any(v_gf) and (v_con is null or d.con = any(v_con))) p, _fn_bc_k(v_scap, d.nhom, d.con, h.khu_vuc) dv,
      case v_cap when 'mau' then d.mm when 'mm' then d.mact else coalesce(d.sz, d.mact) end bt
    from bc_d1 d left join cua_hang h on v_scap = 'kv' and h.ma_ch = d.con
    where d.mm = any(v_mms) and (d.ngay between v_tu and v_den or (v_co0 and d.ngay between v_tu0 and v_den0))
      and d.nhom = any(v_sgf) and (v_scon is null or d.con = any(v_scon))
      and case v_cap when 'mau' then split_part(d.mm, '-', 1) when 'ma' then d.mact else d.mm end = p_k),
  t as materialized (
    select t.*, (t.dv = any(v_pkho) or (v_ponl and t.dv = 'ONLINE')) p, _fn_bc_kt(v_scap, t.nhom, t.dv, t.kv) dvk,
      case v_cap when 'mau' then t.mm when 'mm' then t.mact else coalesce(t.sz, t.mact) end bt
    from _fn_bc_ton_dong(v_kho, v_onl, cardinality(v_kho) <= 60, p_k, v_cap) t)
  select jsonb_build_object(
    'k', p_k, 'cap', v_cap, 'pv', P - 'ss', 'L', L, 'co0', v_co0,
    'tong', (select jsonb_build_object('sl', coalesce(sum(x.sl) filter (where x.ky), 0), 'dt', coalesce(sum(x.dt) filter (where x.ky), 0),
              'sl0', coalesce(sum(x.sl) filter (where not x.ky), 0), 'ngay_ban', count(distinct x.ngay) filter (where x.ky and x.sl > 0)) from _bc_x x where x.p),
    'ton', (select jsonb_build_object('ton', coalesce(sum(t.ton), 0), 've', coalesce(sum(t.ve), 0), 'gny', max(t.gny), 'so_dv', count(distinct t.dv) filter (where t.ton > 0)) from t where t.p),
    'ngay', coalesce((select jsonb_agg(jsonb_build_array(n.ngay, n.sl, n.dt) order by n.ngay) from (
              select x.ngay, sum(x.sl) sl, sum(x.dt) dt from _bc_x x where x.p and x.ky group by 1) n), '[]'),
    'dv', coalesce((select jsonb_agg(jsonb_build_array(z.dv, case when z.dv = 'on' then 'Online' else _fn_bc_ten(z.dv) end, z.sl, z.dt, z.ton, z.ve, z.sl0) order by z.sl desc, z.ton desc) from (
              select coalesce(m.dv, n.dvk) dv, coalesce(m.sl, 0) sl, coalesce(m.dt, 0) dt, coalesce(m.sl0, 0) sl0, coalesce(n.ton, 0) ton, coalesce(n.ve, 0) ve
              from (select x.dv, coalesce(sum(x.sl) filter (where x.ky), 0) sl, coalesce(sum(x.dt) filter (where x.ky), 0) dt, coalesce(sum(x.sl) filter (where not x.ky), 0) sl0
                    from _bc_x x where v_scap is not null group by 1) m
              full join (select t.dvk, sum(t.ton) ton, sum(t.ve) ve from t where v_scap is not null group by 1) n on n.dvk = m.dv) z), '[]'),
    'bt', coalesce((select jsonb_agg(jsonb_build_array(z.bt, z.sl, z.ton, z.ve) order by z.sl desc, z.ton desc) from (
              select coalesce(m.bt, n.bt) bt, coalesce(m.sl, 0) sl, coalesce(n.ton, 0) ton, coalesce(n.ve, 0) ve
              from (select x.bt, sum(x.sl) sl from _bc_x x where x.p and x.ky group by 1) m
              full join (select t.bt, sum(t.ton) ton, sum(t.ve) ve from t where t.p group by 1) n on n.bt = m.bt) z), '[]'),
    'gia', coalesce((select jsonb_agg(jsonb_build_array(n.g, n.sl, n.dt) order by n.g) from (
              select x.g, sum(x.sl) sl, sum(x.dt) dt from _bc_x x where x.p and x.ky group by 1 having sum(x.sl) <> 0) n), '[]'),
    'kenh', coalesce((select jsonb_agg(jsonb_build_array(n.nhom, n.sl) order by n.sl desc) from (
              select x.nhom, sum(x.sl) sl from _bc_x x where x.p and x.ky group by 1 having sum(x.sl) <> 0) n), '[]'),
    'gio', coalesce((select jsonb_agg(jsonb_build_array(n.h, n.sl) order by n.h) from (
              select extract(hour from y.luc at time zone 'Asia/Ho_Chi_Minh')::int h, sum(y.sl) sl from xb_dong y
              where y.mm = any(v_mms) and y.ngay between v_tu and v_den and y.sl > 0 and y.nhom = any(v_gf) and (v_con is null or y.con = any(v_con))
                and case v_cap when 'ma' then upper(regexp_replace(y.ma, '^NS[0-9]{3}', '', 'i')) = p_k else true end
              group by 1) n), '[]'),
    'spm', _fn_bc_spm((select jsonb_agg(jsonb_build_array(p_k, z.mm)) from (
              select x.mm from _bc_x x where x.p group by 1 order by sum(x.sl) desc limit 1) z)),
    'btm', _fn_bc_spm(case when v_cap = 'mau' then (select jsonb_agg(jsonb_build_array(z.mm, z.mm)) from (select distinct x.mm from _bc_x x union select t.mm from t) z) end)
  ) into v;
  return v;
end $$;

-- 8. Quyền ------------------------------------------------------------------------------------------------------
revoke execute on function chiahang._fn_bc_ton_dong(text[], boolean, boolean, text, text), chiahang._fn_bc_lam(text[], date, date, interval),
  chiahang._fn_bc_cu(text[], date, date), chiahang._fn_bc_ng(text[]), chiahang._fn_bc_ttl(date) from public, anon, authenticated;
grant execute on function chiahang.fn_bc_lam(uuid, jsonb) to anon, authenticated;

-- 9. Đánh dấu "đã kiểm" cho các ngày đã nạp đầy đủ lúc chạy 319 (bảng đệm vừa nạp xong) — tầng thời hạn tự lo phần còn lại
insert into chiahang.bc_kt (nguon, ngay, luc)
select k.nguon, k.ngay, now() from chiahang.xb_ky k where k.nguon in ('t', 'd', 'n', 'c') and k.ngay > date '2000-01-05'
on conflict (nguon, ngay) do nothing;
