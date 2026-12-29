// NEW - 3.242.x: PHẦN 2 "HỆ THỐNG CỬA HÀNG" của Báo cáo doanh thu & hàng hóa (SQL 395) — props: ctx (xem BaoCaoDTHH.jsx)
//   Thanh lọc riêng (dưới thanh thời gian chung): công tắc "Toàn bộ cửa hàng / Chiến dịch sale" · Kênh · Khu vực và Loại cửa hàng (chọn được nhiều, 3.254.0) · Chọn cửa hàng.
//     Mọi thẻ dùng chung một bộ lọc; khu vực gửi máy chủ dạng "HCM,MB", loại cửa hàng là CD (đang triển khai sale) / KCD (chưa triển khai sale) — SQL 453.
//   Toàn bộ cửa hàng: thẻ Doanh thu (fn_bc_ch) · Hàng hóa (fn_bc_ch_hh2) · Cửa hàng (fn_bc_ch_xh) · AI giám sát (fn_bc_sgs) · Bàn làm việc (fn_bc_banlv; tự chọn ngày và bàn nên ẩn mọi bộ lọc chung).
//   Chiến dịch sale: nhúng màn Sale cửa hàng (SaleCuaHang nhung=…) — bộ lọc thời gian riêng (có "Từ ngày triển khai", Đợt triển khai), nên ẩn thanh lọc chung
//     (ctx.datAnLoc). Thẻ: Doanh thu · Hàng hóa (mã của chiến dịch) · Cửa hàng (thêm cột so với ngoài chiến dịch) · Hiệu quả chiến dịch · AI giám sát
//     · Quản lý chiến dịch (chỉ Quản trị).
//   Máy chủ giới hạn theo quyền (q->'ch'); bấm tên cửa hàng ở mọi bảng → Hồ sơ cửa hàng dùng chung (bcdt/hoso/HoSoCuaHang).
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { sb } from '../../../lib/supabase.js';
import { Sel } from '../../../lib/ui.jsx';
import { IcAlert, IcIn } from '../../../lib/icons.jsx';
import { fmt, ddmm, KV_TEN, KV_MAU, thongBao, isoNgay } from '../chung.js';
import { DON_VI } from '../ten.js';
import { KENH_CHON } from './tienIch.js';
import { LOAI_CH } from './sapHai.js';
import LocNhieu from './LocCh.jsx';
import { LOC_TRONG, guiLoc, khoaLoc } from '../LocHang.jsx';
import { CoBoiCanh } from '../BangXem.jsx';
import HoSoCuaHang from '../hoso/HoSoCuaHang.jsx';
import '../../pthcm/pthcm.css';
import './ch.css';

const DoanhThu = lazy(() => import('./DoanhThu.jsx'));
const HangHoa = lazy(() => import('./HangHoa.jsx'));
const CuaHang = lazy(() => import('./CuaHang.jsx'));
const BanLamViec = lazy(() => import('./ban/BanLamViec.jsx'));   // NEW: mô hình 5 bàn thẻ cửa hàng
const AiGiamSat = lazy(() => import('../../salech/AiGiamSat.jsx'));
const SaleCuaHang = lazy(() => import('../../SaleCuaHang.jsx'));
const InDoanhThu = lazy(() => import('../in/InDoanhThu.jsx'));   // NEW - 3.247.0: in doanh thu cửa hàng (A4 dọc)
const InToCuaHang = lazy(() => import('../in/InToCuaHang.jsx'));   // NEW: mỗi cửa hàng một tờ A4 hai mặt

const LS = 'ns_bcdt_ch3';   // 3.254.0: nhớ thêm khu vực, loại cửa hàng (nhiều lựa chọn)
const docLs = () => { try { return JSON.parse(localStorage.getItem(LS) || '{}'); } catch { return {}; } };
const THE_TAT = [['dt', 'Doanh thu'], ['hh', 'Hàng hóa'], ['ch', 'Cửa hàng'], ['ai', 'AI giám sát'], ['ban', 'Bàn làm việc']];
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
  // khu vực: nhiều lựa chọn, rỗng = tất cả khu vực được xem. Đến từ phần khác với một khu vực đã chọn (ctx.kv) thì theo khu vực đó
  const dsKv = ctx.kvDs || [];
  const [kvs0, setKvs] = useState(() => (ctx.kv ? [ctx.kv] : Array.isArray(luu.kvs) ? luu.kvs : []));
  const kvs = useMemo(() => { const a = dsKv.map((k) => k.ma).filter((k) => kvs0.includes(k)); return a.length === dsKv.length ? [] : a; }, [kvs0, dsKv]);
  const kv = kvs.join(',');
  const [loai, setLoai] = useState(LOAI_CH.some(([k]) => k === luu.loai) ? [luu.loai] : []);   // rỗng = cả hai loại
  const nhom = loai.length === 1 ? loai[0] : '';
  const [chon, setChon] = useState('');
  const [hs, setHs] = useState(null);
  const [locHh, setLocHh] = useState(LOC_TRONG);   // 3.258.0: bộ lọc hàng hóa (loại hàng, hàng chính / sale, nhóm cấp 3, ô tìm)
  const [moIn, setMoIn] = useState(null);   // NEW - 3.247.0: null = đóng; { sx, tuan } = mở theo đúng bảng đang xem
  const [moTo, setMoTo] = useState(false);  // hộp In tờ cửa hàng
  const sale = cheDo === 'sale';
  const laAdmin = !!q?.admin;   // Quản lý chiến dịch: chỉ Quản trị (máy chủ fn_sale_ch_ql* vẫn kiểm quyền riêng)
  const dsThe = sale ? THE_SALE.filter(([k]) => k !== 'ql' || laAdmin) : THE_TAT;
  const theHt = dsThe.some(([k]) => k === the) ? the : 'dt';
  useEffect(() => { try { localStorage.setItem(LS, JSON.stringify({ cheDo, the: theHt, kenh, kvs, loai: nhom })); } catch { /* bỏ qua */ } }, [cheDo, theHt, kenh, kvs, nhom]);
  // các phần khác (Online, In báo cáo) dùng một khu vực: chọn đúng một thì theo, nhiều hoặc tất cả thì để tất cả
  useEffect(() => { const v = kvs.length === 1 ? kvs[0] : ''; if (v !== (ctx.kv || '')) ctx.datKv?.(v); }, [kvs]);   // eslint-disable-line react-hooks/exhaustive-deps
  // chế độ Chiến dịch sale có bộ lọc thời gian riêng → ẩn bộ lọc chung của khung (chạy mỗi lần vẽ: khung đặt lại khi đổi phần)
  const ban = !sale && theHt === 'ban';   // Bàn làm việc: tự chọn ngày, không dùng bộ lọc nào
  useEffect(() => { ctx.datAnLoc(sale || ban); });
  useEffect(() => () => ctx.datAnLoc(false), []);   // eslint-disable-line react-hooks/exhaustive-deps

  // danh mục cửa hàng được xem (đếm số ở bộ lọc, ô Chọn cửa hàng, tên cho thẻ Hàng hóa)
  const dm = useTai(!sale, 'fn_bc_ch_dm', { p_token: user.token, p_kv: '' }, `dm|${ctx.lan}`), homNay = ctx.homNay || isoNgay();
  const dsDm = useMemo(() => (dm.d?.ch || []).map(([ma, ten, kv, nh, cd, bd]) => ({ ma, ten, kv, nhom: nh, cd, bat_dau: bd, loai: cd && (!bd || String(bd).slice(0, 10) <= homNay) ? 'CD' : 'KCD' })), [dm.d, homNay]);
  const chMap = useMemo(() => new Map(dsDm.map((c) => [c.ma, c])), [dsDm]);
  const dsTrongKv = useMemo(() => dsDm.filter((c) => !kvs.length || kvs.includes(c.kv)), [dsDm, kvs]), dsNhom = useMemo(() => dsTrongKv.filter((c) => !nhom || c.loai === nhom), [dsTrongKv, nhom]);
  useEffect(() => { if (chon && dm.dung && !dsNhom.some((c) => c.ma === chon)) setChon(''); }, [chon, dsNhom, dm.dung]);

  const args = { p_token: user.token, p_tu: ctx.tu, p_den: ctx.den, p_kv: kv, p_nhom: nhom, p_ch: chon };
  const khoa = [ctx.tu, ctx.den, kv, nhom, chon, ctx.lan].join('|');
  const dt = useTai(!sale && theHt === 'dt', 'fn_bc_ch', args, khoa);
  const hh = useTai(!sale && theHt === 'hh', 'fn_bc_ch_hh2', { ...args, p_loc: guiLoc(locHh) }, `${khoa}|${khoaLoc(locHh)}`);
  const xh = useTai(!sale && theHt === 'ch', 'fn_bc_ch_xh', args, khoa);
  const hien = theHt === 'dt' ? dt : theHt === 'hh' ? hh : theHt === 'ch' ? xh : null;
  // AI giám sát: chỉ tín hiệu của cửa hàng đang lọc (null = mọi cửa hàng được xem)
  const pChAi = useMemo(() => (chon ? [chon] : kv || nhom ? dsNhom.map((c) => c.ma) : null), [chon, kv, nhom, dsNhom]);

  // điện thoại: hàng thẻ dài hơn màn hình thì kéo tới thẻ đang mở
  const navRef = useRef(null);
  useEffect(() => { const n = navRef.current, x = n?.querySelector('.on'); if (x && n.scrollWidth > n.clientWidth) n.scrollLeft = x.offsetLeft - n.offsetLeft - (n.clientWidth - x.offsetWidth) / 2; }, [theHt, cheDo]);

  const moHoSo = (ma) => setHs(ma);
  const doiCheDo = (k) => { setCheDo(k); setHs(null); };
  const congTac = (
    <div className="sc5-seg lon bcch-cong" role="group" aria-label="Phạm vi cửa hàng">
      <button className={!sale ? 'on' : ''} aria-pressed={!sale} onClick={() => doiCheDo('tat')}>Toàn bộ cửa hàng</button>
      <button className={sale ? 'on' : ''} aria-pressed={sale} onClick={() => doiCheDo('sale')}>Chiến dịch sale</button>
    </div>);
  const nav = (
    <nav ref={navRef} className="sc5-the bcch-the" aria-label="Thẻ của phần Hệ thống cửa hàng">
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
  const coLoc = kv || nhom || chon;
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
        {!ban && dsKv.length > 1 && <LocNhieu nhan="Khu vực" chon={kvs} dat={setKvs} tatCa="Tất cả khu vực" soTat={dsDm.length || null} ds={dsKv.map((k) => ({ k: k.ma, ten: k.ten || KV_TEN[k.ma], mau: KV_MAU[k.ma], so: dsDm.length ? dsDm.filter((c) => c.kv === k.ma).length : k.so_ch }))} />}
        {!ban && <div className="sc5-loc-hang">
          <LocNhieu nhan="Loại cửa hàng" chon={loai} dat={setLoai} ds={LOAI_CH.map(([k, t]) => ({ k, ten: t, so: dsTrongKv.filter((c) => c.loai === k).length }))} />
          <Sel value={chon} onChange={(v) => setChon(v)} placeholder="Tất cả cửa hàng" timKiem
            options={[{ value: '', label: 'Tất cả cửa hàng', sub: `${fmt(dsNhom.length)} cửa hàng trong phạm vi` },
              ...dsNhom.map((c) => ({ value: c.ma, label: c.ten, sub: `${KV_TEN[c.kv] || c.kv} · ${c.ma}${c.loai === 'CD' ? ' · đang triển khai sale' : ''}` }))]} />
          {coLoc ? <button className="sc5-nut phu" onClick={() => { setKvs([]); setLoai([]); setChon(''); }}>Xóa bộ lọc</button> : null}
          <span className="sc5-pham bcch-pham"><b>{fmt(soCh)}</b> cửa hàng{chon ? ` · ${chMap.get(chon)?.ten || chon}` : ''}</span>
        </div>}
      </section>

      <div className="sc5-thanh">{nav}{theHt === 'dt' && <div className="bcch-in-cum"><button type="button" className="sc5-nut bcch-in" onClick={() => setMoIn({})}><IcIn /> In doanh thu</button><button type="button" className="sc5-nut bcch-in" onClick={() => setMoTo(true)}><IcIn /> In tờ cửa hàng</button></div>}</div>
      {/* đang lọc đúng một cửa hàng thì in tờ của cửa hàng đó */}
      {moTo && <Suspense fallback={null}><InToCuaHang user={user} kv={(chon && chMap.get(chon)?.kv) || (kvs.length === 1 ? kvs[0] : '')} kvDs={ctx.kvDs || []} ma={chMap.get(chon)?.kv ? chon : ''} tenCh={chMap.get(chon)?.ten} homNay={ctx.homNay} baoToast={ctx.baoToast} dong={() => setMoTo(false)} /></Suspense>}
      {moIn && <Suspense fallback={null}><InDoanhThu user={user} kv={kv} kvDs={ctx.kvDs || []} tu={ctx.tu} den={ctx.den} homNay={ctx.homNay} baoToast={ctx.baoToast} dong={() => setMoIn(null)}
        dau={{ ...moIn, kenh, nhom, chon, tenLoc: chon ? chMap.get(chon)?.ten || chon : '' }} /></Suspense>}

      {hien?.loi && <div className="odn-bao do"><IcAlert /> Không tải được: {hien.loi}</div>}
      {dm.loi && <div className="odn-bao do"><IcAlert /> Không tải được danh mục cửa hàng: {dm.loi}</div>}

      <CoBoiCanh pham={chon ? chMap.get(chon)?.ten || chon : [kvs.length ? kvs.map((k) => KV_TEN[k]).join(', ') : 'Tất cả khu vực', nhom ? LOAI_CH.find(([k]) => k === nhom)?.[1] : '', `${fmt(soCh)} cửa hàng`].filter(Boolean).join(', ')}
        loc={theHt === 'hh' ? [{ BH: 'Mũ bảo hiểm', NV: 'Nón vải' }[locHh.ng], { C: 'Hàng chính', S: 'Hàng sale' }[locHh.cs], locHh.n3.join(', '), locHh.tim && `tìm “${locHh.tim}”`].filter(Boolean).join(', ') : ''}>
      <Suspense fallback={<div className="bcdt-dang">Đang mở…</div>}>
        {ban ? <BanLamViec ctx={ctx} />
          : theHt === 'ai' ? <AiGiamSat user={user} baoToast={ctx.baoToast} lan={ctx.lan} pCh={pChAi} />
          : !hien?.d ? (!hien?.loi && <div className="bcdt-dang">Đang tải số liệu…</div>)
            : (
              <div className={hien.dang && theHt !== 'hh' ? 'sc5-mo-dan' : ''}>
                {theHt === 'dt' && <DoanhThu d={dt.d} kenh={kenh} moHoSo={moHoSo} moIn={setMoIn} token={user.token} pham={{ kv, nhom, chon }} lan={ctx.lan} homNay={ctx.homNay} />}
                {theHt === 'hh' && <HangHoa h={hh.d} chMap={chMap} moHoSo={moHoSo} loc={locHh} datLoc={setLocHh} dang={hh.dang} />}
                {theHt === 'ch' && <CuaHang x={xh.d} kenh={kenh} cheDo="tat" moHoSo={moHoSo} />}
              </div>)}
      </Suspense>
      </CoBoiCanh>
      {!ban && <p className="sc5-ghi bcch-chan">
        {DON_VI}. Doanh thu gồm mũ bảo hiểm và nón vải, không tính phụ kiện, túi và bao bì. Mặc định chỉ tính bán tại cửa hàng, không gồm đội sale và TikTok. Số liệu bán đến {ctx.moi ? ddmm(ctx.moi) : '—'}.
      </p>}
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
