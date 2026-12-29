// NEW - 3.268.0: Tổng quan hệ thống · Hàng hóa — CÙNG MỘT KHUÔN với thẻ Hàng hóa của Hệ thống cửa hàng (ThanHang trong ch/HangHoa.jsx), chỉ khác phạm vi:
//   mọi kênh (cửa hàng, đội sale, online), tồn toàn hệ thống tách cửa hàng / kho / online, và kỳ so sánh theo ô "So sánh với" ở đầu trang.
//   Hai lượt tải song song: fn_bc_tq_hh3 (SQL 480) cho mọi ô số và bảng · fn_bc_ch_hh2 cho phần chỉ có ở cửa hàng (đang hết, tồn đứng, phân bổ, số cửa hàng bán).
//   Riêng Tổng quan có thêm Tăng mạnh / Giảm mạnh.
import { lazy, Suspense, useMemo, useState } from 'react';
import { useTaiPt, fmt, n0, ddmm } from '../chung.js';
import { TEN, ngh } from '../ten.js';
import { ptSo, ptChu, lopPt, ganSs } from './chung.js';
import { Hinh } from './ui.jsx';
import LocHang, { LOC_TRONG, coLoc, guiLoc, khoaLoc } from '../LocHang.jsx';
import { CoBoiCanh, useBangXem, NutBang } from '../BangXem.jsx';
import { ThanHang } from '../ch/HangHoa.jsx';
import '../../pthcm/pthcm.css';

const HoSoCuaHang = lazy(() => import('../hoso/HoSoCuaHang.jsx'));
const NG = [['', 'Tất cả nón'], ['BH', 'Mũ bảo hiểm'], ['NV', 'Nón vải'], ['PK', 'Phụ kiện']];
const moBc360 = () => window.dispatchEvent(new CustomEvent('ns-chon-tab', { detail: 'baocaohh' }));
// thẻ baocaohh chỉ mở cho các vai trò này (App.jsx) — tài khoản XEM_BAN chạy khung riêng, không có thẻ đó → ẩn nút
const VAI_360 = ['CH', 'DIEU_PHOI', 'ADMIN'];

export default function HangHoa({ ctx, ss }) {
  const [loc, setLoc] = useState(LOC_TRONG), [hs, setHs] = useState(null);
  const token = ctx.user.token, ky = [ctx.tu, ctx.den, ctx.lan].join('|'), pk = loc.ng === 'PK', dai = n0(ctx.n) > 366;   // phụ kiện và kỳ trên một năm: máy chủ không có phần theo cửa hàng
  const s = useTaiPt(true, 'fn_bc_tq_hh3', { p_token: token, p_tu: ctx.tu, p_den: ctx.den, p_ss: ss, p_loc: guiLoc(loc) }, [ky, khoaLoc(loc), ss].join('|'));
  const c = useTaiPt(!pk && !dai, 'fn_bc_ch_hh2', { p_token: token, p_tu: ctx.tu, p_den: ctx.den, p_kv: '', p_nhom: '', p_ch: '', p_loc: { ...guiLoc(loc), dem: '1' } }, [ky, khoaLoc(loc)].join('|'));
  const dm = useTaiPt(true, 'fn_bc_ch_dm', { p_token: token, p_kv: '' }, 'dm|' + ctx.lan);
  const chMap = useMemo(() => new Map((dm.d?.ch || []).map(([ma, ten, kv]) => [ma, { ma, ten, kv }])), [dm.d]);
  const d = s.d, t = d?.tong || {}, so = ganSs(d?.ky);
  return (
    <section className="bctq-hang" id="bctq-hh">
      <div className="bctq-khoi-dau">
        <div><h2>Hàng hóa toàn hệ thống</h2><span>Mọi kênh, mọi khu vực. Cùng cột, cùng cách tính với thẻ Hàng hóa của Hệ thống cửa hàng.</span></div>
        {VAI_360.includes(ctx.user?.vai_tro) && <div className="bctq-khoi-nut"><button type="button" className="bctq-nut" onClick={moBc360}>Mở Báo cáo hàng hóa 360°</button></div>}
      </div>
      <LocHang loc={loc} dat={setLoc} n3={d?.n3} nganh={NG} donVi="số lượng bán"
        ket={coLoc(loc) && d ? (s.dang ? 'Đang lọc…' : <>Đang xem <b>{fmt(t.so_mau)}</b> mẫu có bán, <b>{fmt(t.so_mau_ton)}</b> mẫu có tồn. Mọi ô số và mọi bảng hàng hóa bên dưới đều theo bộ lọc này.</>) : null} />
      {s.loi && <div className="bctq-bao do">Không tải được hàng hóa: {s.loi}</div>}
      {c.loi && <div className="bctq-bao do">Không tải được phần hàng hóa theo cửa hàng: {c.loi}</div>}
      {!d && !s.loi && <div className="bctq-cho">Đang tải hàng hóa…</div>}
      {d && <CoBoiCanh pham="Toàn hệ thống, mọi kênh" loc={[{ BH: 'Mũ bảo hiểm', NV: 'Nón vải', PK: 'Phụ kiện' }[loc.ng], { C: 'Hàng chính', S: 'Hàng sale' }[loc.cs], loc.n3.join(', '), loc.tim && `tìm “${loc.tim}”`].filter(Boolean).join(', ')}>
        <ThanHang ma="tqh" he h={d} hs={pk || dai || c.loi ? null : c.d || undefined} chMap={chMap} moHoSo={setHs} loc={loc} datLoc={setLoc} dang={s.dang} tenSs={'So ' + so}
          giua={<div className="tyt-hai"><TangGiam ma="tang" ds={d.tang} ten="Tăng mạnh" n={d.n} so={so} /><TangGiam ma="giam" ds={d.giam} ten="Giảm mạnh" n={d.n} so={so} /></div>} />
        <p className="bctq-ghi">Kỳ {ddmm(d.tu)} – {ddmm(d.den)} ({fmt(d.n)} ngày), so với {so} ({fmt(d.ky?.ss_nd)} ngày có số liệu, quy về {fmt(d.n)} ngày). Tồn lấy theo số hiện tại.</p>
      </CoBoiCanh>}
      {hs && <Suspense fallback={null}><HoSoCuaHang ma={hs} ctx={ctx} dong={() => setHs(null)} /></Suspense>}
    </section>
  );
}

// mẫu tăng, giảm nhiều nhất về số lượng so với kỳ so sánh (đã quy về cùng số ngày)
function TangGiam({ ma, ds = [], ten, n, so }) {
  const bx = useBangXem('tqh_' + ma, `${ten} so ${so}`), mot = n === 1;
  return (
    <section className="sc5-khung">
      <div className="sc5-khung-dau"><h2>{ten} <small>theo số lượng, so {so}</small></h2><NutBang b={bx} /></div>
      {!ds.length ? <div className="sc5-trong">Không có mẫu nào.</div> : (
        <div className="sc5-bang-o keo" ref={bx.ref}>
          <table className="sc5-bang bctq-tgb">
            <colgroup><col className="c-anh" /><col className="c-ten" />{Array.from({ length: 5 }, (_, i) => <col key={i} className={i === 3 ? 'c-tien' : undefined} />)}</colgroup>
            <thead><tr><th>Ảnh</th><th className="trai">{TEN.mau}</th><th>{TEN.sl}</th><th>Chênh lệch</th><th>So {so}</th><th>{TEN.dt}</th><th>Tổng tồn</th></tr></thead>
            <tbody>{ds.map((x) => { const l = n0(x.sl) - n0(x.sl0), p = ptSo(x.sl, x.sl0); return (
              <tr key={x.mm} className="khong-bam"><td className="bcch-anh"><Hinh url={x.hinh} ma={x.mm} co={34} /></td><td className="trai ten"><b>{x.mm}</b><small>{x.n3 || ''}</small></td>
                <td className="so dam">{fmt(x.sl)}{!mot && <small className="tyt-nho">{fmt(n0(x.sl) / n, 1)}/ngày</small>}</td><td className={'so ' + (l > 0 ? 'xanh' : 'do')}>{l > 0 ? '+' : '−'}{fmt(Math.abs(l), 0)}</td>
                <td className="so"><span className={'bctq-pt ' + (p == null ? 'teal' : lopPt(p))}>{p == null ? 'Mới' : ptChu(p)}</span></td><td className="so gia">{ngh(x.dt)}{!mot && <small className="tyt-nho">{ngh(n0(x.dt) / n)}/ngày</small>}</td><td className="so">{fmt(x.ton)}</td></tr>); })}</tbody>
          </table>
        </div>)}
    </section>);
}
