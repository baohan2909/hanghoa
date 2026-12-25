// NEW - 3.242.x: PHẦN 2 "HỆ THỐNG CỬA HÀNG" của Báo cáo doanh thu & hàng hóa (SQL 395) — props: ctx (xem BaoCaoDTHH.jsx)
//   Thanh lọc riêng (dưới thanh thời gian + khu vực chung): công tắc "Toàn bộ cửa hàng / Chiến dịch sale" · Kênh · Nhóm cửa hàng · Chọn cửa hàng.
//   Toàn bộ cửa hàng: thẻ Doanh thu (fn_bc_ch) · Hàng hóa (fn_bc_ch_hh) · Cửa hàng (fn_bc_ch_xh) · AI giám sát (fn_bc_sgs).
//   Chiến dịch sale: nhúng màn Sale cửa hàng (SaleCuaHang nhung=…) — bộ lọc thời gian riêng (có "Từ ngày triển khai", Đợt triển khai), nên ẩn thanh lọc chung
//     (ctx.datAnLoc). Thẻ: Doanh thu · Hàng hóa (mã của chiến dịch) · Cửa hàng (thêm cột so với ngoài chiến dịch) · Hiệu quả chiến dịch · AI giám sát
//     · Quản lý chiến dịch (chỉ Quản trị).
//   Máy chủ giới hạn theo quyền (q->'ch'); bấm tên cửa hàng ở mọi bảng → Hồ sơ cửa hàng dùng chung (bcdt/hoso/HoSoCuaHang).
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { sb } from '../../../lib/supabase.js';
import { Sel } from '../../../lib/ui.jsx';
import { IcAlert, IcIn } from '../../../lib/icons.jsx';
import { fmt, ddmm, KV_TEN, thongBao } from '../chung.js';
import { KENH_CHON, NHOM_CHON, tenNhom } from './tienIch.js';
import HoSoCuaHang from '../hoso/HoSoCuaHang.jsx';
import '../../pthcm/pthcm.css';
import './ch.css';

const DoanhThu = lazy(() => import('./DoanhThu.jsx'));
const HangHoa = lazy(() => import('./HangHoa.jsx'));
const CuaHang = lazy(() => import('./CuaHang.jsx'));
const AiGiamSat = lazy(() => import('../../salech/AiGiamSat.jsx'));
const SaleCuaHang = lazy(() => import('../../SaleCuaHang.jsx'));
const InDoanhThu = lazy(() => import('../in/InDoanhThu.jsx'));   // NEW - 3.247.0: in doanh thu cửa hàng (A4 dọc)
const InToCuaHang = lazy(() => import('../in/InToCuaHang.jsx'));   // NEW: mỗi cửa hàng một tờ A4 hai mặt

const LS = 'ns_bcdt_ch2';   // NEW - 3.249.0: đổi khoá nhớ để mọi người về mặc định "Bán tại cửa hàng"
const docLs = () => { try { return JSON.parse(localStorage.getItem(LS) || '{}'); } catch { return {}; } };
const THE_TAT = [['dt', 'Doanh thu'], ['hh', 'Hàng hóa'], ['ch', 'Cửa hàng'], ['ai', 'AI giám sát']];
const THE_SALE = [['dt', 'Doanh thu'], ['hh', 'Hàng hóa'], ['ch', 'Cửa hàng'], ['hq', 'Hiệu quả chiến dịch'], ['ai', 'AI giám sát'], ['ql', 'Quản lý chiến dịch']];

// tải 1 RPC theo khoá; chỉ gọi lại khi khoá đổi (chuyển thẻ qua lại không tải lại); giữ số cũ trong lúc tải số mới
export function useTai(bat, fn, args, khoa) {
  const [st, setSt] = useState({ khoa: null, d: null, loi: '' });
  const [dang, setDang] = useState(false);
  const lanRef = useRef(0);
  useEffect(() => {
    if (!bat || !khoa || st.khoa === khoa) return;
    const lan = ++lanRef.current;
    setDang(true);
    sb.rpc(fn, args).then(({ data, error }) => {
      if (lan !== lanRef.current) return;
      setDang(false);
      setSt((s) => (error ? { khoa, d: s.d, loi: thongBao(error) } : { khoa, d: data, loi: '' }));
    });
  }, [bat, fn, khoa]);   // eslint-disable-line react-hooks/exhaustive-deps
  return { d: st.d, loi: st.khoa === khoa ? st.loi : '', dang: dang || (bat && st.khoa !== khoa), dung: st.khoa === khoa };
}

export default function PhanCuaHang({ ctx }) {
  const { user, q } = ctx;
  const luu = useMemo(docLs, []);
  const [cheDo, setCheDo] = useState(ctx.cheDoDau === 'sale' ? 'sale' : luu.cheDo === 'sale' ? 'sale' : 'tat');
  const [the, setThe] = useState(luu.the || 'dt');
  const [kenh, setKenh] = useState(KENH_CHON.some(([k]) => k === luu.kenh) ? luu.kenh : 'CH');
  const [nhom, setNhom] = useState(NHOM_CHON.some(([k]) => k === luu.nhom) ? luu.nhom : '');
  const [chon, setChon] = useState('');
  const [hs, setHs] = useState(null);
  const [moIn, setMoIn] = useState(null);   // NEW - 3.247.0: null = đóng; { sx, tuan } = mở theo đúng bảng đang xem
  const [moTo, setMoTo] = useState(false);  // hộp In tờ cửa hàng
  const sale = cheDo === 'sale';
  const laAdmin = !!q?.admin;   // Quản lý chiến dịch: chỉ Quản trị (máy chủ fn_sale_ch_ql* vẫn kiểm quyền riêng)
  const dsThe = sale ? THE_SALE.filter(([k]) => k !== 'ql' || laAdmin) : THE_TAT;
  const theHt = dsThe.some(([k]) => k === the) ? the : 'dt';
  useEffect(() => { try { localStorage.setItem(LS, JSON.stringify({ cheDo, the: theHt, kenh, nhom })); } catch { /* bỏ qua */ } }, [cheDo, theHt, kenh, nhom]);
  // chế độ Chiến dịch sale có bộ lọc thời gian riêng → ẩn bộ lọc chung của khung (chạy mỗi lần vẽ: khung đặt lại khi đổi phần)
  useEffect(() => { ctx.datAnLoc(sale); });
  useEffect(() => () => ctx.datAnLoc(false), []);   // eslint-disable-line react-hooks/exhaustive-deps

  // danh mục cửa hàng trong phạm vi (ô Nhóm cửa hàng / Chọn cửa hàng, tên cho thẻ Hàng hóa)
  const dm = useTai(!sale, 'fn_bc_ch_dm', { p_token: user.token, p_kv: ctx.kv || '' }, `${ctx.kv}|${ctx.lan}`);
  const dsDm = useMemo(() => (dm.d?.ch || []).map(([ma, ten, kv, nh, cd, bd]) => ({ ma, ten, kv, nhom: nh, cd, bat_dau: bd })), [dm.d]);
  const chMap = useMemo(() => new Map(dsDm.map((c) => [c.ma, c])), [dsDm]);
  const dsNhom = useMemo(() => dsDm.filter((c) => !nhom || c.nhom === nhom), [dsDm, nhom]);
  useEffect(() => { if (chon && dm.dung && !dsNhom.some((c) => c.ma === chon)) setChon(''); }, [chon, dsNhom, dm.dung]);

  const args = { p_token: user.token, p_tu: ctx.tu, p_den: ctx.den, p_kv: ctx.kv || '', p_nhom: nhom, p_ch: chon };
  const khoa = [ctx.tu, ctx.den, ctx.kv, nhom, chon, ctx.lan].join('|');
  const dt = useTai(!sale && theHt === 'dt', 'fn_bc_ch', args, khoa);
  const hh = useTai(!sale && theHt === 'hh', 'fn_bc_ch_hh', args, khoa);
  const xh = useTai(!sale && theHt === 'ch', 'fn_bc_ch_xh', args, khoa);
  const hien = theHt === 'dt' ? dt : theHt === 'hh' ? hh : theHt === 'ch' ? xh : null;
  // AI giám sát: chỉ tín hiệu của cửa hàng đang lọc (null = mọi cửa hàng được xem)
  const pChAi = useMemo(() => (chon ? [chon] : ctx.kv || nhom ? dsNhom.map((c) => c.ma) : null), [chon, ctx.kv, nhom, dsNhom]);

  const moHoSo = (ma) => setHs(ma);
  const doiCheDo = (k) => { setCheDo(k); setHs(null); };
  const congTac = (
    <div className="sc5-seg lon bcch-cong" role="group" aria-label="Phạm vi cửa hàng">
      <button className={!sale ? 'on' : ''} aria-pressed={!sale} onClick={() => doiCheDo('tat')}>Toàn bộ cửa hàng</button>
      <button className={sale ? 'on' : ''} aria-pressed={sale} onClick={() => doiCheDo('sale')}>Chiến dịch sale</button>
    </div>);
  const nav = (
    <nav className="sc5-the bcch-the" aria-label="Thẻ của phần Hệ thống cửa hàng">
      {dsThe.map(([k, t]) => <button key={k} className={theHt === k ? 'on' : ''} aria-current={theHt === k ? 'page' : undefined} onClick={() => setThe(k)}>{t}</button>)}
    </nav>);
  const hoSo = hs && <HoSoCuaHang ma={hs} ctx={ctx} cheDo={sale ? 'sale' : undefined} dong={() => setHs(null)} />;

  if (sale) {
    return (
      <Suspense fallback={<div className="bcdt-dang">Đang mở…</div>}>
        <SaleCuaHang nhung={{
          the: theHt, nav, dauLoc: congTac, lan: ctx.lan, laAdmin, moHoSo,
          veCuaHang: (a) => <CuaHangCd key="cd" {...a} ctx={ctx} moHoSo={moHoSo} />,
        }} />
        {hoSo}
      </Suspense>);
  }

  const soCh = (chon ? 1 : dsNhom.length);
  const coKenh = theHt === 'dt' || theHt === 'ch';
  const coLoc = nhom || chon;
  return (
    <div className="bcch">
      <section className="sc5-loc bcch-loc" aria-label="Bộ lọc cửa hàng">
        <div className="sc5-loc-hang">
          {congTac}
          {coKenh && (
            <div className="sc5-seg bcch-kenh" role="group" aria-label="Kênh">
              {KENH_CHON.map(([k, t]) => <button key={k} className={kenh === k ? 'on' : ''} onClick={() => setKenh(k)}>{t}</button>)}
            </div>)}
        </div>
        <div className="sc5-loc-hang">
          <Sel value={nhom} onChange={(v) => setNhom(v)} placeholder="Tất cả nhóm cửa hàng"
            options={NHOM_CHON.map(([k, t]) => ({ value: k, label: t, sub: `${fmt(dsDm.filter((c) => !k || c.nhom === k).length)} cửa hàng` }))} />
          <Sel value={chon} onChange={(v) => setChon(v)} placeholder="Tất cả cửa hàng" timKiem
            options={[{ value: '', label: 'Tất cả cửa hàng', sub: `${fmt(dsNhom.length)} cửa hàng trong phạm vi` },
              ...dsNhom.map((c) => ({ value: c.ma, label: c.ten, sub: `${KV_TEN[c.kv] || c.kv} · ${c.ma} · ${tenNhom(c.nhom)}${c.cd ? ' · chiến dịch sale' : ''}` }))]} />
          {coLoc ? <button className="sc5-nut phu" onClick={() => { setNhom(''); setChon(''); }}>Xóa bộ lọc</button> : null}
          <span className="sc5-pham bcch-pham">
            <b>{fmt(soCh)}</b> cửa hàng{chon ? ` · ${chMap.get(chon)?.ten || chon}` : nhom ? ` · ${tenNhom(nhom)}` : ''}
            {coKenh ? ` · ${(KENH_CHON.find(([k]) => k === kenh) || KENH_CHON[0])[1]}` : theHt === 'hh' ? ' · bán tại cửa hàng' : ''}
          </span>
        </div>
      </section>

      <div className="sc5-thanh">{nav}{theHt === 'dt' && <div className="bcch-in-cum"><button type="button" className="sc5-nut bcch-in" onClick={() => setMoIn({})}><IcIn /> In doanh thu</button><button type="button" className="sc5-nut bcch-in" onClick={() => setMoTo(true)}><IcIn /> In tờ cửa hàng</button></div>}</div>
      {/* đang lọc đúng một cửa hàng thì in tờ của cửa hàng đó */}
      {moTo && <Suspense fallback={null}><InToCuaHang user={user} kv={(chon && chMap.get(chon)?.kv) || ctx.kv || ''} kvDs={ctx.kvDs || []} ma={chMap.get(chon)?.kv ? chon : ''} tenCh={chMap.get(chon)?.ten} homNay={ctx.homNay} baoToast={ctx.baoToast} dong={() => setMoTo(false)} /></Suspense>}
      {moIn && <Suspense fallback={null}><InDoanhThu user={user} kv={ctx.kv || ''} kvDs={ctx.kvDs || []} tu={ctx.tu} den={ctx.den} homNay={ctx.homNay} baoToast={ctx.baoToast} dong={() => setMoIn(null)}
        dau={{ ...moIn, kenh, nhom, chon, tenLoc: chon ? chMap.get(chon)?.ten || chon : nhom ? tenNhom(nhom) : '' }} /></Suspense>}

      {hien?.loi && <div className="odn-bao do"><IcAlert /> Không tải được: {hien.loi}</div>}
      {dm.loi && <div className="odn-bao do"><IcAlert /> Không tải được danh mục cửa hàng: {dm.loi}</div>}

      <Suspense fallback={<div className="bcdt-dang">Đang mở…</div>}>
        {theHt === 'ai' ? <AiGiamSat user={user} baoToast={ctx.baoToast} lan={ctx.lan} pCh={pChAi} />
          : !hien?.d ? (!hien?.loi && <div className="bcdt-dang">Đang tải số liệu…</div>)
            : (
              <div className={hien.dang ? 'sc5-mo-dan' : ''}>
                {theHt === 'dt' && <DoanhThu d={dt.d} kenh={kenh} moHoSo={moHoSo} moIn={setMoIn} token={user.token} pham={{ kv: ctx.kv || '', nhom, chon }} lan={ctx.lan} homNay={ctx.homNay} />}
                {theHt === 'hh' && <HangHoa h={hh.d} chMap={chMap} moHoSo={moHoSo} />}
                {theHt === 'ch' && <CuaHang x={xh.d} kenh={kenh} cheDo="tat" moHoSo={moHoSo} />}
              </div>)}
      </Suspense>
      <p className="sc5-ghi bcch-chan">
        Doanh thu = thành tiền Mũ bảo hiểm + Nón vải (không tính phụ kiện, túi và bao bì). Mặc định chỉ tính bán tại cửa hàng, không gồm đội sale và TikTok. Số liệu bán đến {ctx.moi ? ddmm(ctx.moi) : '—'}.
      </p>
      {hoSo}
    </div>
  );
}

// thẻ Cửa hàng ở chế độ Chiến dịch sale: chỉ cửa hàng đang lọc của chiến dịch (đã triển khai), thêm cột so với cửa hàng ngoài chiến dịch
function CuaHangCd({ ctx, dsLoc, tu, den, moHoSo }) {
  const khoa = `${tu}|${den}|${dsLoc.join(',')}|${ctx.lan}`;
  const x = useTai(dsLoc.length > 0 && !!tu, 'fn_bc_ch_xh', { p_token: ctx.user.token, p_tu: tu, p_den: den, p_kv: '', p_nhom: '', p_ch: dsLoc.join(',') }, khoa);
  if (x.loi && !x.d) return <div className="odn-bao do"><IcAlert /> Không tải được: {x.loi}</div>;
  if (!x.d) return <div className="sc5-cho">Đang tải số liệu…</div>;
  return (
    <div className={x.dang ? 'sc5-mo-dan' : ''}>
      {x.loi && <div className="odn-bao do"><IcAlert /> Không tải được: {x.loi}</div>}
      <Suspense fallback={<div className="sc5-cho">Đang mở…</div>}>
        <CuaHang x={x.d} kenh="CH" cheDo="sale" moHoSo={moHoSo} />
      </Suspense>
    </div>);
}
