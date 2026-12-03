-- =====================================================================================================
-- 315f — ĐÃ CHẠY 03/12/2026 11:43. Theo dõi hàng bán: câu soát chạy với ngày cụ thể (NEW - 315f)
--   Đo 03/12: trong hàm, câu soát TikTok 3 ngày mất 0,76 giây do máy chủ chọn cách đọc dở (không biết ngày cụ thể);
--   chạy bằng EXECUTE với ngày cụ thể → 0,05 giây. Tầng 4–35 ngày giãn 10 → 30 phút / lần (TikTok 2,1 giây, Nhanh 0,9 giây / lần soát).
-- =====================================================================================================
set search_path = chiahang, public;

create or replace function chiahang._fn_xb_lam(L jsonb, p_ngan_sach interval default interval '600 milliseconds')
returns int language plpgsql security definer set search_path = chiahang, public as $$
declare t0 timestamptz := clock_timestamp(); v_tu date := (L->>'tu')::date; v_den date := (L->>'den')::date;
  v_hn date := (now() at time zone 'Asia/Ho_Chi_Minh')::date; v_a date; v_b date; v_t int; v_mk date; v_cho0 int;
  v_g text[]; v_n text; v_ngay date[]; v_ky jsonb; v_cho int := 0; i int; v_lo date[];
begin
  if not pg_try_advisory_xact_lock(hashtext('chiahang.xb_lam')) then return -1; end if;
  perform _fn_xb_sp_lam();
  v_g := array(select jsonb_array_elements_text(L->'gf'))
      || array(select split_part(s, '|', 1) from jsonb_array_elements_text(coalesce(L->'sub', '[]')) s);
  foreach v_n in array array['t', 'd', 'n', 'c'] loop
    continue when not case v_n when 't' then v_g && array['tt:KENH', 'tt:CH', 'tt:DOISALE', 'tt:KOL', 'tt:KHAC']
                               when 'd' then 'ds' = any(v_g)
                               when 'n' then v_g && array['nh:42', 'nh:10', 'nh:41', 'nh:web']
                               else 'ch' = any(v_g) end;
    for v_t in 1..3 loop
      v_a := greatest(v_tu, case v_t when 1 then v_hn - 2 when 2 then v_hn - 35 else date '2000-01-05' end);
      v_b := least(v_den, case v_t when 1 then v_hn + 1 when 2 then v_hn - 3 else v_hn - 36 end);
      continue when v_a > v_b;
      v_mk := case v_t when 1 then date '2000-01-03' when 2 then date '2000-01-04' else date '2000-01-02' end;
      continue when exists (select 1 from xb_ky x where x.nguon = v_n and x.ngay = v_mk
        and x.luc > now() - case v_t when 1 then interval '60 seconds' when 2 then interval '30 minutes' else interval '6 hours' end
        and split_part(x.ky, '|', 1) <= v_a::text and split_part(x.ky, '|', 2) >= v_b::text);
      if clock_timestamp() - t0 > p_ngan_sach then v_cho := v_cho + 1; continue; end if;
      v_cho0 := v_cho;
      execute format($q$
        select coalesce(jsonb_object_agg(s.ngay::text, s.ky) filter (where s.ky is not null), '{}'), array_agg(s.ngay order by s.ngay desc)
        from (select coalesce(a.ngay, b.ngay) ngay, a.ky
              from chiahang._fn_xb_ky(%L, %L::date, %L::date) a
              full join (select x.ngay, x.ky from chiahang.xb_ky x where x.nguon = %L and x.ngay between %L::date and %L::date) b on b.ngay = a.ngay
              where a.ky is distinct from b.ky) s$q$, v_n, v_a, v_b, v_n, v_a, v_b)
        into v_ky, v_ngay;
      if v_ngay is not null then
        i := 1;
        while i <= cardinality(v_ngay) loop
          if clock_timestamp() - t0 > p_ngan_sach then v_cho := v_cho + cardinality(v_ngay) - i + 1; exit; end if;
          v_lo := v_ngay[i : i + 3];
          perform _fn_xb_nap(v_n, v_lo);
          delete from xb_ky x where x.nguon = v_n and x.ngay = any(v_lo) and (v_ky->>(x.ngay::text)) is null;
          insert into xb_ky (nguon, ngay, ky, luc)
          select v_n, d, v_ky->>(d::text), now() from unnest(v_lo) d where (v_ky->>(d::text)) is not null
          on conflict (nguon, ngay) do update set ky = excluded.ky, luc = now();
          i := i + 4;
        end loop;
      end if;
      if v_cho = v_cho0 then
        insert into xb_ky (nguon, ngay, ky, luc) values (v_n, v_mk, v_a::text || '|' || v_b::text, now())
        on conflict (nguon, ngay) do update set ky = excluded.ky, luc = now();
      end if;
    end loop;
  end loop;
  return v_cho;
end $$;
revoke execute on function chiahang._fn_xb_lam(jsonb, interval) from public, anon, authenticated;
