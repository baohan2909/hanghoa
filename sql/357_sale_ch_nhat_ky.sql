-- NEW - 357 (18/12/2026): NHẬT KÝ THẺ QUẢN LÝ — SALE CỬA HÀNG
--   Anh yêu cầu (sau vụ HCM Phạm Văn Đồng bị đặt ngày triển khai 16/12 mà không rõ ai đặt):
--   ghi AI sửa · LÚC NÀO · SỬA GÌ ở thẻ Quản lý để lần sau tra ra ngay người sửa.
--   (1) Bảng sale_ch_nhat_ky — mỗi dòng = 1 thay đổi: bảng (ds cửa hàng / sp mã sale / cd chiến dịch), việc (them / sua / bo / ghi),
--       khóa (mã cửa hàng / barcode / id chiến dịch), giá trị TRƯỚC → SAU (chỉ các ô thay đổi), người sửa, vai trò, nguồn (app / sql), IP, trình duyệt.
--   (2) Trigger trên sale_ch_ds, sale_ch_sp, sale_ch → ghi MỌI thay đổi, kể cả sửa trực tiếp bằng SQL trên máy chủ (nguon = 'sql').
--       Lỗi ghi nhật ký KHÔNG chặn thao tác chính (chỉ cảnh báo).
--   (3) fn_sale_ch_ql gắn người đang đăng nhập vào phiên (set_config 'chiahang.nguoi', chỉ trong giao dịch) để trigger biết ai sửa.
--   (4) fn_sale_ch_nhat_ky(p_token) — đọc nhật ký (chỉ Điều phối / Quản trị).
--   (5) 2 dòng ghi tay: đợt đặt ngày triển khai chiều 16/12 (trước khi có nhật ký) + lần bỏ ngày triển khai HCM Phạm Văn Đồng 18/12.
-- Anh chạy trên SQL Editor 18/12/2026.

create table if not exists chiahang.sale_ch_nhat_ky (
  id bigserial primary key,
  luc timestamptz not null default now(),
  lan bigint not null default txid_current(),   -- cùng 1 lần lưu (1 giao dịch) → gộp nhóm mã sale trên màn
  chien_dich_id integer,
  bang text not null,                           -- 'ds' cửa hàng · 'sp' mã sale · 'cd' chiến dịch
  hanh_dong text not null,                      -- 'them' · 'sua' · 'bo' · 'ghi'
  khoa text,
  truoc jsonb,
  sau jsonb,
  nguoi_ma text,
  nguoi_ten text,
  vai_tro text,
  nguon text not null default 'app',            -- 'app' · 'sql'
  ip text,
  ua text);
create index if not exists sale_ch_nhat_ky_cd_luc on chiahang.sale_ch_nhat_ky (chien_dich_id, luc desc);
alter table chiahang.sale_ch_nhat_ky enable row level security;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on chiahang.sale_ch_nhat_ky from anon, authenticated';
    execute 'revoke all on sequence chiahang.sale_ch_nhat_ky_id_seq from anon, authenticated';
  end if;
end $$;

create or replace function chiahang._trg_sale_ch_nhat_ky()
returns trigger language plpgsql security definer set search_path = chiahang, public as $$
declare o jsonb; n jsonb; t jsonb := '{}'; s jsonb := '{}'; k text; v_ng jsonb; v_h jsonb;
  v_bang text; v_khoa text; v_cd integer; v_hd text; v_ip text;
begin
  o := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  n := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  v_bang := case tg_table_name when 'sale_ch_ds' then 'ds' when 'sale_ch_sp' then 'sp' else 'cd' end;
  v_khoa := case v_bang when 'ds' then coalesce(n, o)->>'ma_ch' when 'sp' then coalesce(n, o)->>'barcode' else coalesce(n, o)->>'id' end;
  v_cd := case v_bang when 'cd' then (coalesce(n, o)->>'id')::integer else (coalesce(n, o)->>'chien_dich_id')::integer end;
  if tg_op = 'UPDATE' then
    for k in select jsonb_object_keys(n) loop
      continue when k in ('id', 'tao_luc');
      if (o->k) is distinct from (n->k) then
        t := t || jsonb_build_object(k, o->k);
        s := s || jsonb_build_object(k, n->k);
      end if;
    end loop;
    if s = '{}'::jsonb then return null; end if;    -- lưu mà không đổi gì → không ghi
    v_hd := 'sua';
  elsif tg_op = 'INSERT' then
    t := null; s := n - 'id' - 'tao_luc'; v_hd := 'them';
  else
    t := o - 'id' - 'tao_luc'; s := null; v_hd := 'bo';
  end if;
  begin
    v_ng := nullif(current_setting('chiahang.nguoi', true), '')::jsonb;
  exception when others then v_ng := null;
  end;
  begin
    v_h := nullif(current_setting('request.headers', true), '')::jsonb;
  exception when others then v_h := null;
  end;
  v_ip := coalesce(v_h->>'cf-connecting-ip', nullif(btrim(split_part(coalesce(v_h->>'x-forwarded-for', ''), ',', 1)), ''), v_h->>'x-real-ip');
  insert into sale_ch_nhat_ky (chien_dich_id, bang, hanh_dong, khoa, truoc, sau, nguoi_ma, nguoi_ten, vai_tro, nguon, ip, ua)
  values (v_cd, v_bang, v_hd, v_khoa, t, s,
    coalesce(v_ng->>'ma', session_user::text),
    coalesce(v_ng->>'ten', case when v_h is null then 'Sửa trực tiếp bằng SQL trên máy chủ' else 'Hệ thống (đồng bộ / hàm khác)' end),
    v_ng->>'vai_tro',
    case when v_ng is null then 'sql' else 'app' end,
    v_ip, v_h->>'user-agent');
  return null;
exception when others then
  raise warning 'Không ghi được nhật ký Sale cửa hàng: %', sqlerrm;
  return null;
end $$;

drop trigger if exists trg_sale_ch_nhat_ky on chiahang.sale_ch_ds;
create trigger trg_sale_ch_nhat_ky after insert or update or delete on chiahang.sale_ch_ds
  for each row execute function chiahang._trg_sale_ch_nhat_ky();
drop trigger if exists trg_sale_ch_nhat_ky on chiahang.sale_ch_sp;
create trigger trg_sale_ch_nhat_ky after insert or update or delete on chiahang.sale_ch_sp
  for each row execute function chiahang._trg_sale_ch_nhat_ky();
drop trigger if exists trg_sale_ch_nhat_ky on chiahang.sale_ch;
create trigger trg_sale_ch_nhat_ky after insert or update or delete on chiahang.sale_ch
  for each row execute function chiahang._trg_sale_ch_nhat_ky();

-- (3) fn_sale_ch_ql: gắn người đang đăng nhập vào phiên trước mọi thay đổi
do $$
declare d text; c text := 'if not coalesce((u->>''ql'')::boolean, false) then raise exception ''Chỉ Điều phối / Quản trị''; end if;
  select * into c from sale_ch where id = p_chien_dich;';
  m text := 'if not coalesce((u->>''ql'')::boolean, false) then raise exception ''Chỉ Điều phối / Quản trị''; end if;
  perform set_config(''chiahang.nguoi'', jsonb_build_object(''ma'', u->>''ma'', ''ten'', coalesce(u->>''ten_day'', u->>''ten''), ''vai_tro'', u->>''vai_tro'')::text, true);   -- NEW - 357: nhật ký biết ai sửa
  select * into c from sale_ch where id = p_chien_dich;';
  n int;
begin
  select pg_get_functiondef('chiahang.fn_sale_ch_ql(uuid, text, jsonb, integer)'::regprocedure) into d;
  if position('NEW - 357' in d) > 0 then raise notice 'fn_sale_ch_ql đã vá 357'; return; end if;
  n := (length(d) - length(replace(d, c, ''))) / length(c);
  if n <> 1 then raise exception 'fn_sale_ch_ql: tìm thấy % chỗ cần vá (phải đúng 1)', n; end if;
  execute replace(d, c, m);
end $$;

-- (4) đọc nhật ký
create or replace function chiahang.fn_sale_ch_nhat_ky(p_token uuid, p_chien_dich integer default 1, p_so integer default 2000)
returns jsonb language plpgsql stable security definer set search_path = chiahang, public as $$
declare u jsonb;
begin
  u := _fn_dt_u(p_token);
  if not coalesce((u->>'ql')::boolean, false) then raise exception 'Chỉ Điều phối / Quản trị'; end if;
  return jsonb_build_object(
    'tu', (select min(luc) from sale_ch_nhat_ky where chien_dich_id = p_chien_dich),
    'ds', coalesce((select jsonb_agg(to_jsonb(x) order by x.luc desc, x.id desc) from (
      select l.id, l.luc, l.lan, l.bang, l.hanh_dong hd, l.khoa,
        case l.bang
          when 'ds' then coalesce(c.ten, l.khoa)
          when 'sp' then coalesce(coalesce(l.sau, l.truoc)->>'ma_tham_chieu', sp.mtc, l.khoa)
          else null end ten,
        l.truoc, l.sau, l.nguoi_ma, l.nguoi_ten, l.vai_tro, l.nguon, l.ip
      from sale_ch_nhat_ky l
      left join cua_hang c on l.bang = 'ds' and c.ma_ch = l.khoa
      left join lateral (select s.ma_tham_chieu mtc from sale_ch_sp s where l.bang = 'sp' and s.barcode = l.khoa limit 1) sp on true
      where l.chien_dich_id = p_chien_dich
      order by l.luc desc, l.id desc
      limit greatest(coalesce(p_so, 2000), 1)) x), '[]'::jsonb));
end $$;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'grant execute on function chiahang.fn_sale_ch_nhat_ky(uuid, integer, integer) to anon, authenticated';
    execute 'revoke all on function chiahang._trg_sale_ch_nhat_ky() from public, anon, authenticated';
  end if;
end $$;

-- (5) ghi tay 2 dòng lịch sử (trước khi có nhật ký)
insert into chiahang.sale_ch_nhat_ky (luc, chien_dich_id, bang, hanh_dong, khoa, truoc, sau, nguoi_ma, nguoi_ten, vai_tro, nguon, ip)
select v.luc::timestamptz, 1, v.bang, v.hd, v.khoa, v.truoc::jsonb, v.sau::jsonb, v.ma, v.ten, v.vt, v.nguon, v.ip
from (values
  ('2026-12-16 16:45:29+07', 'ds', 'ghi', null,
   null,
   '{"ghi_chu": "30 lần đặt ngày triển khai liên tiếp từ thẻ Quản lý (16:45 – 16:50), trong đó HCM Phạm Văn Đồng được đặt 16/12/2026. Trước khi có nhật ký nên không rõ tài khoản; máy ở văn phòng, mạng Viettel TP.HCM."}',
   null, 'Không rõ (trước khi có nhật ký)', null, 'app', '171.244.236.228'),
  ('2026-12-18 14:31:00+07', 'ds', 'sua', 'CH05093',
   '{"bat_dau": "2026-12-16"}', '{"bat_dau": null}',
   'NS00490', 'Claude — theo yêu cầu anh Hân', null, 'sql', null)
) v(luc, bang, hd, khoa, truoc, sau, ma, ten, vt, nguon, ip)
where not exists (select 1 from chiahang.sale_ch_nhat_ky x where x.luc = v.luc::timestamptz and x.bang = v.bang and x.hanh_dong = v.hd);

notify pgrst, 'reload schema';

-- KIỂM TRA (1 bảng): đúng là so_trigger = 3 · da_va_ql = true · dong_nhat_ky = 2
select (select count(*) from pg_trigger where tgname = 'trg_sale_ch_nhat_ky') so_trigger,
  position('NEW - 357' in pg_get_functiondef('chiahang.fn_sale_ch_ql(uuid, text, jsonb, integer)'::regprocedure)) > 0 da_va_ql,
  (select count(*) from chiahang.sale_ch_nhat_ky) dong_nhat_ky;
