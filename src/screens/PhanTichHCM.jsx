// NEW - 3.240.0: PHÂN TÍCH KHU VỰC (mặc định TP.HCM) — SQL 383+
// NEW - SQL 399: chạy cho cả 5 khu vực mới (MB = Hà Nội + Bắc Trung Bộ, TTN, HCM, DNB, TNB), mở theo quyền khu vực (_fn_bcq_u):
//   chỉ hiện khu vực được xem (khoá khi chỉ 1), tài khoản XEM_BAN trợ lý dùng được; lựa chọn cũ 'Hồ Chí Minh' tự chuyển 'HCM'.
// NEW - SQL 444: thêm Toàn hệ thống (mã TAT, gộp 5 khu vực) khi tài khoản được xem đủ 5 khu vực; bấm một khu vực ở trang Điều hành thì chuyển sang khu vực đó.
// Khung chung: tiêu đề, chọn khu vực, 8 thẻ, bộ lọc thời gian / nhóm / cửa hàng dùng chung cho các thẻ.
// Mỗi thẻ là 1 tệp riêng trong src/screens/pthcm/ (tải khi mở), nhận props ctx bên dưới.
import { Suspense, lazy, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../App.jsx';
import { Sel, DateBox } from '../lib/ui.jsx';
import { IcRefresh, IcIn } from '../lib/icons.jsx';
import { useTaiPt, useDangTai, useHep, xoaKho, ngayVN, ddmm, congNgay, isoNgay, soNgay, NHOM_CH, fmt, kvMa, kvTen, tenGon, datKvCh, maCh } from './pthcm/chung.js';
import './pthcm/pthcm.css';
import './pthcm/nc/nc.css';

// NEW - 3.243.0: 5 trang chính (mỗi trang trả lời một câu hỏi quản lý) + 7 màn tra cứu chuyên sâu (các thẻ cũ, mở ở "Tra cứu thêm").
//   Trang chính dùng thanh NGÀY gọn (lùi / tới từng kỳ) và ô mở nhanh hồ sơ cửa hàng; màn tra cứu giữ bộ lọc cũ.
const CHINH = [
  ['dh', 'Điều hành', () => import('./pthcm/nc/DieuHanh.jsx')],
  ['cuah', 'Cửa hàng', () => import('./pthcm/nc/CuaHang.jsx')],
  ['ns', 'Nhân sự và giờ công', () => import('./pthcm/nc/NhanSu.jsx')],
  ['hg', 'Hàng hóa', () => import('./pthcm/nc/HangHoaNc.jsx')],
  ['bcai', 'Báo cáo', () => import('./pthcm/nc/BaoCaoB3.jsx')],
];
const HoSoNgay = lazy(() => import('./pthcm/nc/HoSoNgay.jsx'));
const InDoanhThu = lazy(() => import('./bcdt/in/InDoanhThu.jsx'));   // NEW - 3.247.0: in doanh thu cửa hàng (A4 dọc)
const InToCuaHang = lazy(() => import('./bcdt/in/InToCuaHang.jsx'));   // NEW: mỗi cửa hàng một tờ A4 hai mặt
const PHU = [
  ['dt', 'Doanh thu chi tiết', () => import('./pthcm/DoanhThu.jsx')],
  ['hh', 'Thị hiếu và phân bổ', () => import('./pthcm/HangHoa.jsx')],
  ['bd', 'Bản đồ', () => import('./pthcm/BanDo.jsx')],
  ['tt', 'Thời tiết và sự kiện', () => import('./pthcm/ThoiTiet.jsx')],
  ['vh', 'Vận hành', () => import('./pthcm/VanHanh.jsx')],
  ['ch', 'Câu hỏi cửa hàng', () => import('./pthcm/CauHoi.jsx')],
  ['bc', 'Báo cáo tự soạn', () => import('./pthcm/BaoCao.jsx')],
];
// Toàn hệ thống: bỏ các màn chỉ có nghĩa với từng khu vực
const AN_TAT = new Set(['tt', 'ch', 'bc']);
const THE = [...CHINH, ...PHU];
const LA_CHINH = new Set(CHINH.map(([k]) => k));
const MAN = Object.fromEntries(THE.map(([k, , f]) => [k, lazy(f)]));
const CO_LOC = new Set(['dt', 'hh', 'bd', 'tt', 'vh']);
const KY = [['hn', 'Hôm nay'], ['hq', 'Hôm qua'], ['7', '7 ngày'], ['tn', 'Tháng này'], ['t11', 'Tháng 11'], ['tk', 'Từ khi bán sale']];
const KY_M = KY.slice(0, 4);   // thanh ngày của trang chính
const LS = 'ns_pthcm';
const THU = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
const cuoiThang = (iso) => { const d = new Date(iso.slice(0, 8) + '01T12:00:00Z'); d.setUTCMonth(d.getUTCMonth() + 1, 0); return d.toISOString().slice(0, 10); };
const chuKy = (a, b) => (a === b ? `${THU[new Date(a + 'T12:00:00Z').getUTCDay()]}, ${ngayVN(a)}` : `${ddmm(a)} – ${ngayVN(b)}`);
const Mui = ({ phai }) => <svg viewBox="0 0 16 16" aria-hidden="true"><path d={phai ? 'M6 3l5 5-5 5' : 'M10 3L5 8l5 5'} /></svg>;
// đủ chỗ để đặt nút lùi / tới từng kỳ cạnh dãy trang (thanh dán trên cùng)
const RONG = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(min-width: 1240px)') : null;

export default function PhanTichHCM() {
  const { user, baoToast } = useApp();
  const luu = (() => { try { return JSON.parse(localStorage.getItem(LS) || '{}'); } catch { return {}; } })();
  const [the0, setThe] = useState(luu.nc && MAN[luu.the] ? luu.the : 'dh');   // 3.243.0: lần đầu mở bản mới vào thẳng Điều hành
  const [moPhu, setMoPhu] = useState(false);
  // NEW - 3.243.0: MỘT kỳ xem dùng chung cho trang chính và màn tra cứu (trước đây hai bộ riêng, chuyển màn là mất ngày đang xem).
  //   Ngày tự chọn chỉ nhớ trong ngày: sáng hôm sau mở lại vẫn vào "Hôm qua", không kẹt ở ngày cũ.
  const homNay = isoNgay(), homQua = congNgay(homNay, -1);
  const nhoTuy = luu.nc && luu.ky === 'tuy' && luu.luc === homNay && luu.tuy?.tu;
  const [ky, setKy0] = useState(nhoTuy ? 'tuy' : luu.nc && luu.ky && luu.ky !== 'tuy' ? luu.ky : 'hq');
  const [tuy, setTuy] = useState(nhoTuy ? luu.tuy : null);       // { tu, den } khi chọn ngày / lùi tới
  const [kyTruoc, setKyTruoc] = useState(null);                  // kỳ trước khi bấm một ngày trên biểu đồ, để quay lại
  const [moIn, setMoIn] = useState(false);      // NEW - 3.247.0
  const [moTo, setMoTo] = useState(false);      // hộp In tờ cửa hàng
  const [hs, setHs] = useState(null);           // { ma, ngay } hồ sơ cửa hàng trong ngày
  const [kv, setKv] = useState(kvMa(luu.kv) || 'HCM');   // NEW - SQL 399: mã khu vực mới; 'Hồ Chí Minh' cũ -> 'HCM'
  const laTat = kv === 'TAT', the = laTat && AN_TAT.has(the0) ? 'dh' : the0;   // NEW - SQL 444
  const [tuTat, setTuTat] = useState(false);    // vừa bấm một khu vực từ Toàn hệ thống: hiện nút quay lại
  const [nhom, setNhom] = useState(luu.nhom || '');
  const [chon, setChon] = useState('');
  const [lan, setLan] = useState(0);
  const [moO, setMoO] = useState('');           // điện thoại: ô đang mở dưới thanh ngày ('ngay' | 'ch')
  const hep = useHep(), dangTai = useDangTai();
  const [rong, setRong] = useState(!!RONG?.matches);
  useEffect(() => { const f = () => setRong(!!RONG?.matches); RONG?.addEventListener?.('change', f); return () => RONG?.removeEventListener?.('change', f); }, []);
  useEffect(() => { try { localStorage.setItem(LS, JSON.stringify({ nc: 1, the: the0, kv, ky, tuy, luc: homNay, nhom })); } catch { /* */ } }, [the0, kv, ky, tuy, nhom, homNay]);
  const setKy = (k) => { setKy0(k); setKyTruoc(null); setMoO(''); };
  // chạm kính lúp là mở luôn danh sách cửa hàng, khỏi chạm hai lần
  useEffect(() => { if (moO === 'ch') document.querySelector('.nc-loc .nc-tim .sel-btn')?.click(); }, [moO]);
  // tải sẵn mã của các trang chính khi máy rảnh: chuyển trang không khựng
  useEffect(() => { const t = setTimeout(() => CHINH.forEach(([, , f]) => { f().catch(() => {}); }), 1500); return () => clearTimeout(t); }, []);
  // chuyển trang: đưa về đầu nội dung trang mới, thanh trang vẫn ở nguyên chỗ
  const neo = useRef(null), thanh = useRef(null), lanDau = useRef(true);
  const cuonDau = () => { const y = (neo.current?.getBoundingClientRect().top || 0) + window.scrollY - (window.innerWidth <= 900 ? 56 : 0); if (window.scrollY > y) window.scrollTo(0, y); };
  useLayoutEffect(() => {
    const nut = thanh.current?.querySelector('button.on'), n = nut?.parentElement;
    if (n && n.scrollWidth > n.clientWidth) n.scrollTo({ left: nut.offsetLeft - (n.clientWidth - nut.offsetWidth) / 2 });
    if (lanDau.current) { lanDau.current = false; return; }
    cuonDau();
  }, [the]);

  const kvDs = useTaiPt(true, 'fn_pt_kv_ds', { p_token: user.token }, 'kv');
  // NEW - SQL 399: chỉ khu vực được xem; khu vực đã lưu không còn quyền -> TP.HCM nếu được xem, không thì khu vực đầu tiên
  const dsKv = Array.isArray(kvDs.d) ? kvDs.d : [];
  const kvOk = dsKv.some((k) => k.ma === kv);
  useEffect(() => {
    if (!dsKv.length || kvOk) return;
    setKv(dsKv.some((k) => k.ma === 'HCM') ? 'HCM' : dsKv[0].ma); setChon('');
  }, [kvDs.d]);   // eslint-disable-line react-hooks/exhaustive-deps
  const kvChon = dsKv.find((k) => k.ma === kv);
  const tenKv = kvChon?.ten || kvTen(kv);
  const ql = ['ADMIN', 'DIEU_PHOI'].includes(user.vai_tro);   // ghi (duyệt / gửi báo cáo, sự kiện, từ điển màu): Điều phối / Quản trị
  const chDs = useTaiPt(kvOk, 'fn_pt_ch_ds', { p_token: user.token, p_kv: kv }, kv + '|' + lan);
  const tat = chDs.d?.kv === kv ? chDs.d.ds || [] : [];   // NEW - SQL 399: bỏ danh sách của khu vực trước khi đang tải khu vực mới
  const tkTu = useMemo(() => tat.map((c) => c.bat_dau).filter(Boolean).sort()[0] || '2026-12-08', [tat]);
  const [tu, den] = (() => {
    if (ky === 'tuy' && tuy) return [tuy.tu, tuy.den];
    if (ky === 'hn') return [homNay, homNay];
    if (ky === '7') return [congNgay(homQua, -6), homQua];
    if (ky === 'tk') return [tkTu, homQua];
    if (ky === 't11') return ['2026-11-01', '2026-11-30'];
    if (ky === 'tn') return [homNay.slice(0, 8) + '01', homQua < homNay.slice(0, 8) + '01' ? homNay : homQua];
    return [homQua, homQua];
  })();
  const n = soNgay(tu, den);
  const datKy = (a, b) => { setTuy({ tu: a > homNay ? homNay : a, den: b > homNay ? homNay : b }); setKy0('tuy'); setKyTruoc(null); };
  // lùi / tới đúng một kỳ: kỳ là cả tháng thì sang cả tháng liền kề, còn lại giữ nguyên số ngày
  const laThang = n > 1 && tu.endsWith('-01') && (den === cuoiThang(tu) || (ky === 'tn' && den >= homQua));
  const kyKe = (d) => {
    if (laThang) { const a = d < 0 ? congNgay(tu, -1).slice(0, 8) + '01' : congNgay(cuoiThang(tu), 1), c = cuoiThang(a); return a > homNay ? null : [a, c >= homNay ? (homQua >= a ? homQua : homNay) : c]; }
    const b = d < 0 ? congNgay(tu, -1) : den >= homNay ? null : congNgay(den, n); if (!b) return null;
    const c = b > homNay ? homNay : b; return [congNgay(c, 1 - n), c];
  };
  const buoc = (d) => { const k = kyKe(d); if (!k) return; const nhanh = KY_M.find(([x]) => (x === 'hn' && k[0] === homNay && k[1] === homNay) || (x === 'hq' && k[0] === homQua && k[1] === homQua) || (x === '7' && k[1] === homQua && k[0] === congNgay(homQua, -6)) || (x === 'tn' && k[0] === homNay.slice(0, 8) + '01' && k[1] === homQua)); if (nhanh) setKy(nhanh[0]); else datKy(k[0], k[1]); };
  const dsCh = tat.filter((c) => (!nhom || c.nhom === nhom) && (!chon || c.ma === chon));
  const dsMa = dsCh.map((c) => c.ma);
  const nhomCo = [...new Set(tat.map((c) => c.nhom).filter(Boolean))];
  const doiKv = (ma, quaTat) => { setKv(ma); setChon(''); setTuTat(!!quaTat); cuonDau(); };
  datKvCh(laTat ? new Map(tat.map((c) => [c.ma, c.kv])) : null);
  const phamVi = laTat ? 'toàn hệ thống' : 'cả khu vực';
  const ctx = { laTat, phamVi, user, kv, tenKv, ql, tu, den, ky, nhom, chon, dsCh, dsMa, dsChTat: tat, moi: chDs.d?.moi, lan, baoToast, setThe, setChon, homNay, homQua, tkTu };
  const ctxM = { laTat, phamVi, doiKv: (ma) => doiKv(ma, true), user, kv, tenKv, ql, tu, den, n, motNgay: n === 1, lan, baoToast, setThe, homNay, homQua, moi: chDs.d?.moi, dsChTat: tat,
    moCh: (ma, ngay) => setHs({ ma, ngay: ngay || den }),
    datNgay: (d) => { if (tu === d && den === d) return; const t = kyTruoc || { ky, tuy, chu: KY.find(([k]) => k === ky)?.[1].toLowerCase() || chuKy(tu, den) }; if (d === homQua) setKy('hq'); else datKy(d, d); setKyTruoc(t); cuonDau(); } };
  const Man = MAN[the];
  const tenPhu = PHU.find(([k]) => k === the)?.[1];

  const coNgay = LA_CHINH.has(the) && the !== 'bcai';
  const nutBuoc = (
    <div className="nc-buoc" role="group" aria-label="Chuyển kỳ xem">
      <button type="button" aria-label={n === 1 ? 'Ngày trước' : laThang ? 'Tháng trước' : 'Kỳ trước'} onClick={() => buoc(-1)}><Mui /></button>
      <b aria-live="polite">{chuKy(tu, den)}</b>
      <button type="button" aria-label={n === 1 ? 'Ngày sau' : laThang ? 'Tháng sau' : 'Kỳ sau'} disabled={!kyKe(1)} onClick={() => buoc(1)}><Mui phai /></button>
    </div>);
  const oNgay = (
    <div className="sc5-ngay-chon">
      <DateBox label="Từ" value={tu} max={homNay} onChange={(v) => { if (v) datKy(v > homNay ? homNay : v, den < v ? v : den); }} />
      <DateBox label="Đến" value={den} max={homNay} onChange={(v) => { if (v) datKy(tu > v ? v : tu, v); }} />
    </div>);
  const oCh = (
    <div className="nc-tim">
      <Sel value="" onChange={(v) => { if (v) { setHs({ ma: v, ngay: den }); setMoO(''); } }} timKiem
        options={[{ value: '', label: 'Mở hồ sơ cửa hàng', sub: ddmm(den) }, ...tat.map((c) => ({ value: c.ma, label: tenGon(c.ten), sub: maCh(c.ma) }))]} />
    </div>);

  return (
    <>
      <div className="cmdbar dh-cmd nc-cmd">
        <div className="dh-cmd-chu">
          <h1>{laTat ? 'Phân tích' : 'Phân tích khu vực'} <span>{tenKv}</span></h1>
          <div className="sub">{kv === 'MB' ? 'Khu vực Hà Nội + Khu vực Bắc Trung Bộ · ' : laTat ? 'Gộp 5 khu vực · ' : ''}{fmt(tat.length)} cửa hàng đang hoạt động{chDs.d?.moi ? ` · số liệu bán đến ${ngayVN(chDs.d.moi)}` : ''}</div>
        </div>
        <div className="dh-cmd-nut">
          {dsKv.length > 1
            ? <div className="pt-kv"><Sel value={kv} onChange={(v) => doiKv(v)}
                options={dsKv.map((k) => ({ value: k.ma, label: k.ten, sub: `${fmt(k.so_ch)} cửa hàng` }))} /></div>
            : <div className="pt-kv pt-kv-khoa" title="Tài khoản chỉ được xem khu vực này"><span>{tenKv}</span><small>{kvChon ? `${fmt(kvChon.so_ch)} cửa hàng` : ''}</small></div>}
          <button className="dh-nut-trang nc-in" aria-label="In doanh thu cửa hàng" onClick={() => setMoIn(true)}><IcIn /> <span>In doanh thu</span></button>
          <button className="dh-nut-trang nc-in" onClick={() => setMoTo(true)}><IcIn /> <span>In tờ cửa hàng</span></button>
          <button className="dh-nut-trang" aria-label="Làm mới số liệu" onClick={() => { xoaKho(); setLan((x) => x + 1); }}><IcRefresh /> <span>Làm mới</span></button>
        </div>
      </div>

      <div className="sc5 pt">
        <div className="nc-dinh-neo" ref={neo} />
        <div className="nc-dinh" ref={thanh}>
          <nav className="sc5-the nc-the" data-cuon aria-label="Mục phân tích">
            {CHINH.map(([k, t]) => <button key={k} className={the === k ? 'on' : ''} aria-current={the === k ? 'page' : undefined} onClick={() => { setThe(k); setMoPhu(false); }}>{t}</button>)}
            <button className={tenPhu ? 'on' : ''} aria-expanded={moPhu || !!tenPhu} onClick={() => setMoPhu((x) => !x)}>Tra cứu thêm<svg className="nc-mui" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 6l4.5 4.5L12.5 6" /></svg></button>
          </nav>
          {coNgay && rong && nutBuoc}
          {dangTai && <i className="nc-chay" role="progressbar" aria-label="Đang tải số liệu" />}
        </div>
        {(moPhu || tenPhu) && (
          <div className="nc-muc-phu" role="navigation" aria-label="Màn tra cứu chuyên sâu" data-cuon>
            {PHU.filter(([k]) => !(laTat && AN_TAT.has(k))).map(([k, t]) => <button key={k} className={the === k ? 'on' : ''} aria-current={the === k ? 'page' : undefined} onClick={() => setThe(k)}>{t}</button>)}
          </div>)}

        {coNgay && (
          <section className="sc5-loc nc-loc" aria-label="Thời gian">
            {!rong && (
              <div className="nc-loc-buoc">{nutBuoc}{!hep && oCh}
                {hep && <><button type="button" className={'nc-o-nut' + (moO === 'ngay' ? ' on' : '')} aria-expanded={moO === 'ngay'} aria-label="Chọn từ ngày đến ngày" onClick={() => setMoO((x) => (x === 'ngay' ? '' : 'ngay'))}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 5h12v11H4zM4 8.5h12M7 3.2v3M13 3.2v3" /></svg></button>
                  <button type="button" className={'nc-o-nut' + (moO === 'ch' ? ' on' : '')} aria-expanded={moO === 'ch'} aria-label="Tìm và mở hồ sơ cửa hàng" onClick={() => setMoO((x) => (x === 'ch' ? '' : 'ch'))}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M8.8 14.6a5.8 5.8 0 1 0 0-11.6 5.8 5.8 0 0 0 0 11.6zM13 13l4 4" /></svg></button></>}
              </div>)}
            <div className="sc5-loc-hang">
              <div className="sc5-ky" role="group" aria-label="Kỳ xem">
                {KY_M.map(([k, t]) => <button key={k} className={ky === k ? 'on' : ''} aria-pressed={ky === k} onClick={() => setKy(k)}>{t}</button>)}
              </div>
              {kyTruoc && <button type="button" className="nc-tro-lai" onClick={() => { setTuy(kyTruoc.tuy); setKy0(kyTruoc.ky); setKyTruoc(null); }}><Mui />Trở lại {kyTruoc.chu}</button>}
              {tuTat && !laTat && <button type="button" className="nc-tro-lai" onClick={() => doiKv('TAT')}><Mui />Trở lại Toàn hệ thống</button>}
              {(!hep || moO === 'ngay') && oNgay}
              {(hep ? moO === 'ch' : rong) && oCh}
            </div>
          </section>)}

        {CO_LOC.has(the) && (
          <section className="sc5-loc" aria-label="Bộ lọc">
            <div className="sc5-loc-hang">
              <div className="sc5-ky" role="group" aria-label="Thời gian">
                {KY.map(([k, t]) => <button key={k} className={ky === k ? 'on' : ''} onClick={() => setKy(k)}>{t}</button>)}
              </div>
              <div className="sc5-ngay-chon">
                <DateBox label="Từ" value={tu} max={homNay} onChange={(v) => { if (v) datKy(v > homNay ? homNay : v, den < v ? v : den); }} />
                <DateBox label="Đến" value={den} max={homNay} onChange={(v) => { if (v) datKy(tu > v ? v : tu, v); }} />
              </div>
            </div>
            <div className="sc5-loc-hang">
              <Sel value={nhom} onChange={(v) => { setNhom(v); setChon(''); }}
                options={[{ value: '', label: 'Tất cả nhóm', sub: `${tat.length} cửa hàng` },
                  ...nhomCo.map((k) => ({ value: k, label: NHOM_CH[k] || k, sub: `${tat.filter((c) => c.nhom === k).length} cửa hàng` }))]} />
              <Sel value={chon} onChange={setChon} timKiem
                options={[{ value: '', label: 'Tất cả cửa hàng', sub: `${tat.filter((c) => !nhom || c.nhom === nhom).length} cửa hàng` },
                  ...tat.filter((c) => !nhom || c.nhom === nhom).map((c) => ({ value: c.ma, label: tenGon(c.ten), sub: maCh(c.ma) }))]} />
              <span className="pt-pham">{ddmm(tu)}{tu !== den ? ` – ${ddmm(den)}` : ''} · {soNgay(tu, den)} ngày · {fmt(dsMa.length)} cửa hàng</span>
            </div>
          </section>)}

        {kvDs.loi && <div className="pt-trong">Không mở được Phân tích khu vực: {kvDs.loi}</div>}
        {!kvDs.loi && kvDs.d && !dsKv.length && <div className="pt-trong">Tài khoản chưa được gán quyền xem khu vực nào — liên hệ Quản trị (Quản lý tài khoản › Quyền báo cáo).</div>}
        {chDs.loi && <div className="odn-bao do">Không tải được danh sách cửa hàng: {chDs.loi}</div>}
        {kvOk && (
          <Suspense fallback={<div className="pt-dang">Đang mở…</div>}>
            {(tat.length > 0 || !CO_LOC.has(the)) && <Man key={kv} ctx={LA_CHINH.has(the) ? ctxM : ctx} />}
            {!tat.length && CO_LOC.has(the) && !chDs.loi && <div className="pt-dang">Đang tải danh sách cửa hàng…</div>}
          </Suspense>)}
        {!kvOk && !kvDs.loi && (!kvDs.d || dsKv.length > 0) && <div className="pt-dang">Đang tải khu vực…</div>}
        {moIn && <Suspense fallback={null}><InDoanhThu user={user} kv={laTat ? '' : kv} kvDs={dsKv.filter((k) => k.ma !== 'TAT')} tu={tu} den={den} homNay={homNay} baoToast={baoToast} dong={() => setMoIn(false)} /></Suspense>}
        {moTo && <Suspense fallback={null}><InToCuaHang user={user} kv={laTat ? '' : kv} kvDs={dsKv.filter((k) => k.ma !== 'TAT')} homNay={homNay} baoToast={baoToast} dong={() => setMoTo(false)} /></Suspense>}
        {hs && <Suspense fallback={null}><HoSoNgay key={hs.ma + hs.ngay} ma={hs.ma} ngay={hs.ngay} ctx={ctxM} dong={() => setHs(null)} /></Suspense>}
      </div>
    </>
  );
}
