// NEW - 3.274.0: CỬA HÀNG SÁNG ĐÈN (SQL 488), từ 3.275.0 là một thẻ của Báo cáo doanh thu & hàng hóa — mỗi cửa hàng một căn nhà: có người chấm công thì sáng đèn, càng đông càng sáng, chưa có ai thì xám.
//   Mái nhà = doanh thu của ngày so với trung bình một ngày của tuần trước, thứ Hai đến Chủ nhật (hôm nay so tới cùng giờ, ngày đã qua so cả ngày). Kéo thanh giờ để xem lại từng thời điểm. Chạm một căn nhà để mở thông tin trong tuần.
//   Mở thẳng: /?man=sangden (App.jsx chuyển vào thẻ 'sd' của BaoCaoDTHH)
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../App.jsx';
import { DateBox, Sel } from '../lib/ui.jsx';
import { KV_MAU, KV_TEN, congNgay, fmt, goiPt, ddmm, isoNgay, thuCua, tienNgan, useHep } from './pthcm/chung.js';
import { CACH, LOC, MAI, PHUT_CUOI, PHUT_DAU, TEN_MUC, THU_TU, dongNguoi, gioChu, gioPhut, gop, lopPt, ptChu, tinhLuc, xepNhom } from './sangden/tinh.js';
import { HinhNha, ONha } from './sangden/Nha.jsx';
import './sangden/sangden.css';

const XepNguoi = lazy(() => import('./sangden/XepNguoi.jsx'));
const CuaHang = lazy(() => import('./sangden/CuaHang.jsx'));
const HoSoNgay = lazy(() => Promise.all([import('./pthcm/nc/HoSoNgay.jsx'), import('./pthcm/pthcm.css'), import('./pthcm/nc/nc.css')]).then(([m]) => m));
const nghin = (v) => (v == null ? '—' : fmt(v / 1000) + ' nghìn');
const boDau = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
const LS = 'ns_sangden';
const Mui = ({ phai }) => <svg viewBox="0 0 16 16" aria-hidden="true"><path d={phai ? 'M6 3l5 5-5 5' : 'M10 3L5 8l5 5'} /></svg>;
const Lech = ({ v, chu }) => <em className={'chs-l ' + (v > 0 ? 'tang' : v < 0 ? 'giam' : '')}>{v ? `${v > 0 ? '+' : '−'}${fmt(Math.abs(v))} so ${chu}` : `Bằng ${chu}`}</em>;

export default function SangDen({ ctx }) {
  const { user, baoToast } = useApp();
  const nho = (() => { try { return JSON.parse(localStorage.getItem(LS) || '{}'); } catch { return {}; } })();
  const homNay = isoNgay();
  const [ngay, setNgay] = useState(homNay), [D, setD] = useState(null), [loi, setLoi] = useState(''), [dang, setDang] = useState(false);
  const [t0, setT0] = useState(null);                       // null = bây giờ (hôm nay)
  const [ss, setSs] = useState(nho.ss === 2 ? 2 : 1), [kv, setKv] = useState(''), [loc, setLoc] = useState(''), [tim, setTim] = useState('');
  const [cach, setCach] = useState(CACH.some(([k]) => k === nho.cach) ? nho.cach : 'kv'), [thu, setThu] = useState(THU_TU.some(([k]) => k === nho.thu) ? nho.thu : 'n');
  const [ma, setMa] = useState(''), [hs, setHs] = useState(null), [chay, setChay] = useState(false), [moChu, setMoChu] = useState(false), hep = useHep();
  const [che, setChe] = useState('xem');                     // xem = theo dõi · xep = bàn xếp người (3.278.0)
  const lan = useRef(0), ngayRef = useRef(ngay); ngayRef.current = ngay;
  useEffect(() => { try { localStorage.setItem(LS, JSON.stringify({ ss, cach, thu })); } catch { /* */ } }, [ss, cach, thu]);

  const tai = useCallback(async (d, im) => {
    const l = ++lan.current; if (!im) setDang(true);
    try { const x = await goiPt('fn_sd_tong', { p_token: user.token, p_ngay: d }); if (l === lan.current) { setD({ ...x, taiLuc: Date.now() }); setLoi(''); } }
    catch (e) { if (l === lan.current && !im) setLoi(e.message); } finally { if (l === lan.current) setDang(false); }
  }, [user.token]);
  useEffect(() => { tai(ngay); }, [ngay, tai, ctx.lan]);
  // đang xem hôm nay: hỏi chấm công mới (máy chủ tự giới hạn 3 phút một lượt), có số mới hoặc quá 3 phút thì nạp lại
  useEffect(() => {
    if (ngay !== homNay) return undefined;
    let song = true, hen = 0, taiCuoi = Date.now();
    const nhip = async () => {
      if (!song) return; let cho = 60000;
      if (document.visibilityState === 'visible') {
        try { const r = await goiPt('fn_sd_lam_moi', { p_token: user.token }); if (r?.cho) cho = 5000; if (song && (r?.nhan > 0 || Date.now() - taiCuoi > 180000)) { taiCuoi = Date.now(); await tai(ngayRef.current, true); } } catch { /* lần sau thử lại */ }
      }
      if (song) hen = setTimeout(nhip, cho);
    };
    hen = setTimeout(nhip, 800);
    return () => { song = false; clearTimeout(hen); };
  }, [ngay, homNay, tai, user.token]);
  // đồng hồ chạy theo phút giữa hai lần nạp
  const [, tich] = useState(0);
  useEffect(() => { const i = setInterval(() => tich((x) => x + 1), 30000); return () => clearInterval(i); }, []);
  const DL = useMemo(() => (D?.hom_nay ? { ...D, phut: Math.min(1439, D.phut + Math.floor((Date.now() - D.taiLuc) / 60000)) } : D), [D, Math.floor(Date.now() / 60000)]);   // eslint-disable-line react-hooks/exhaustive-deps

  const cuoi = DL?.hom_nay ? Math.max(PHUT_DAU, Math.min(PHUT_CUOI, DL.phut)) : PHUT_CUOI;
  const trucTiep = !!DL?.hom_nay && t0 == null, t = Math.min(cuoi, t0 ?? (DL?.hom_nay ? cuoi : 1080));
  const chuSs = ss === 1 ? (DL?.hom_nay ? 'hôm qua' : 'hôm trước') : 'tuần trước';
  const tat = useMemo(() => (DL ? tinhLuc(DL, t, ss) : []), [DL, t, ss]);
  const tong = useMemo(() => gop(tat), [tat]);
  const theoKv = useMemo(() => (DL ? DL.kv.map(([k, ten]) => ({ k, ten: KV_TEN[k] || ten, ...gop(tat.filter((x) => x.kv === k)) })) : []), [DL, tat]);
  const dong = useMemo(() => (DL ? dongNguoi(DL, ss, kv) : [[], []]), [DL, ss, kv]);
  const trongKv = useMemo(() => (kv ? tat.filter((x) => x.kv === kv) : tat), [tat, kv]);
  const q = boDau(tim.trim()), locF = LOC.find(([k]) => k === loc)?.[2];
  const xem = useMemo(() => trongKv.filter((x) => (!locF || locF(x)) && (!q || boDau(x.tenDu).includes(q) || x.ma.toLowerCase().includes(q))), [trongKv, locF, q]);
  const nhom = useMemo(() => (DL ? xepNhom(xem, cach, thu, DL.kv.map(([k, ten]) => [k, KV_TEN[k] || ten]), tong.dg, chuSs) : []), [xem, cach, thu, DL, tong.dg, chuSs]);
  const chon = useCallback((m) => setMa(m), []);

  // chạy lại cả ngày: mỗi nhịp 10 phút
  useEffect(() => {
    if (!chay) return undefined;
    const i = setInterval(() => setT0((x) => { const n = (x ?? PHUT_DAU) + 10; if (n >= cuoi) { setChay(false); return DL?.hom_nay ? null : cuoi; } return n; }), 130);
    return () => clearInterval(i);
  }, [chay, cuoi, DL?.hom_nay]);
  const doiNgay = (d) => { if (!d || d > homNay || d < '2026-11-08') return; setChay(false); if (d !== homNay && t0 == null) setT0(t); if (d === homNay) setT0(null); setNgay(d); };

  const dongNhat = [...theoKv].sort((a, b) => b.n - a.n)[0], doi = [...theoKv].sort((a, b) => Math.abs(b.n - b.n1) - Math.abs(a.n - a.n1))[0];
  const khongDon = DL?.hom_nay === false ? 'không có đơn' : 'chưa có đơn';
  const dong2 = (x) => (cach === 'hq' ? (x.dg == null || x.dt <= 0 ? (x.n ? khongDon : '—') : fmt(x.dg / 1000) + 'k/giờ') : cach === 'ss' && x.lech ? `${x.n1} → ${x.n} người` : x.dt > 0 ? tienNgan(x.dt) : x.n ? khongDon : '—');
  const chonX = ma && tat.find((x) => x.ma === ma);
  const thuTuXem = useMemo(() => nhom.flatMap((g) => g.ds.map((x) => x.ma)), [nhom]);
  const buocCh = (b) => { const i = thuTuXem.indexOf(ma); if (i >= 0 && thuTuXem[i + b]) setMa(thuTuXem[i + b]); };
  const dsChTat = useMemo(() => tat.map((x) => ({ ma: x.ma, ten: x.tenDu, kv: x.kv })), [DL]);   // eslint-disable-line react-hooks/exhaustive-deps
  const ctxHs = { user, homNay, homQua: congNgay(homNay, -1), lan: 0, laTat: true, kv: 'TAT', baoToast, dsChTat, moCh: (m, n) => setHs({ ma: m, ngay: n || ngay }) };

  const nutChe = <div className="chs-seg chs-che" role="group" aria-label="Chế độ">{[['xem', 'Theo dõi'], ['xep', 'Xếp người']].map(([k, ten]) => <button key={k} type="button" className={che === k ? 'on' : ''} aria-pressed={che === k} onClick={() => { setChay(false); setMa(''); setChe(k); }}>{ten}</button>)}</div>;
  if (che === 'xep') return <div className="chs">{nutChe}<Suspense fallback={<div className="chs-cho">Đang bày thế cờ…</div>}><XepNguoi user={user} baoToast={baoToast} homNay={homNay} phutNay={new Date(Date.now() + 7 * 3600000).getUTCHours() * 60} /></Suspense></div>;

  return (
    <div className="chs">
      {nutChe}
      <div className="chs-thanh">
        <p>{DL ? <>Chấm công tới <b>{DL.hom_nay && DL.cc_luc ? gioVn(DL.cc_luc) : 'hết ngày'}</b>, bán hàng tới <b>{DL.hom_nay ? (DL.ban_phut ? gioPhut(DL.ban_phut) : 'chưa có đơn') : 'hết ngày'}</b>{dang ? ', đang cập nhật…' : ''}</> : 'Đèn sáng là đang có người làm'}</p>
        <div className="chs-ngay">
          <button type="button" aria-label="Ngày trước" onClick={() => doiNgay(congNgay(ngay, -1))}><Mui /></button>
          <DateBox label={thuCua(ngay)} value={ngay} max={homNay} onChange={doiNgay} />
          <button type="button" aria-label="Ngày sau" disabled={ngay >= homNay} onClick={() => doiNgay(congNgay(ngay, 1))}><Mui phai /></button>
        </div>
      </div>

      {loi && <div className="odn-bao do">Không tải được: {loi}</div>}
      {!DL && !loi && <div className="chs-cho">Đang bật đèn các cửa hàng…</div>}
      {DL && (
        <>
          <section className="chs-tom" aria-label="Tình hình chung">
            <p className="chs-cau">
              {trucTiep ? 'Lúc này' : 'Lúc'} <b>{gioPhut(t)}</b>, <b>{fmt(tong.n)} người</b> đang làm ở <b>{fmt(tong.sang)}/{fmt(tong.ch)}</b> cửa hàng, {tong.n === tong.n1 ? `bằng ${chuSs} cùng giờ` : <>{tong.n > tong.n1 ? 'nhiều' : 'ít'} hơn {chuSs} cùng giờ <b className={tong.n > tong.n1 ? 'tang' : 'giam'}>{fmt(Math.abs(tong.n - tong.n1))} người</b></>}.
              {dongNhat?.n > 0 && theoKv.length > 1 && <> Đông nhất: <b>{dongNhat.ten}</b>.{doi && doi.n !== doi.n1 && <> Thay đổi nhiều nhất: <b>{doi.ten}</b> ({doi.n > doi.n1 ? '+' : '−'}{fmt(Math.abs(doi.n - doi.n1))} người).</>}</>}
            </p>
            <div className="chs-kv">
              {[...(theoKv.length > 1 ? [{ k: '', ten: 'Toàn hệ thống', ...tong }] : []), ...theoKv].map((g) => (
                <button key={g.k || 'tat'} type="button" className={'chs-the' + (kv === g.k ? ' on' : '')} aria-pressed={kv === g.k} style={{ '--m': g.k ? KV_MAU[g.k] : '#1E5F63' }} onClick={() => setKv(g.k)}>
                  <span className="ten">{g.ten}</span>
                  <span className="so"><b>{fmt(g.n)}</b><i>người</i></span>
                  <Lech v={g.n - g.n1} chu={chuSs} />
                  <span className="phu"><i>{fmt(g.sang)}/{fmt(g.ch)}<s> cửa hàng</s> sáng đèn</i><i className="tien">{tienNgan(g.dt)}{g.tb > 5e6 ? <u className={lopPt((g.dt / g.tb - 1) * 100)}>{ptChu((g.dt / g.tb - 1) * 100)}</u> : null}</i></span>
                </button>))}
            </div>
          </section>

          <ThanhGio t={t} cuoi={cuoi} dong={dong} so={kv ? theoKv.find((g) => g.k === kv) : tong} trucTiep={trucTiep} chuSs={chuSs} homNay={DL.hom_nay} chay={chay}
            dat={(v) => { setChay(false); setT0(DL.hom_nay && v >= cuoi - 4 ? null : v); }} veNay={() => { setChay(false); setT0(null); }}
            phat={() => { if (chay) { setChay(false); return; } if (t >= cuoi - 10) setT0(PHUT_DAU); setChay(true); }} ss={ss} setSs={setSs} />

          <section className="chs-dk" aria-label="Sắp xếp và lọc">
            <div className="chs-seg" role="group" aria-label="Xếp theo">{CACH.map(([k, ten]) => <button key={k} type="button" className={cach === k ? 'on' : ''} aria-pressed={cach === k} onClick={() => { setCach(k); if (k === 'hq') setThu('dg'); else if (thu === 'dg') setThu('n'); }}>{ten}</button>)}</div>
            <div className="chs-sel"><Sel value={thu} onChange={setThu} options={THU_TU.map(([value, label]) => ({ value, label }))} /></div>
            <input className="chs-tim" type="search" placeholder="Tìm cửa hàng" value={tim} onChange={(e) => setTim(e.target.value)} aria-label="Tìm cửa hàng" />
            <div className="chs-loc" role="group" aria-label="Lọc nhanh">{LOC.map(([k, ten, f]) => { const n = trongKv.filter(f).length; return <button key={k} type="button" className={'l-' + k + (loc === k ? ' on' : '')} aria-pressed={loc === k} disabled={!n && loc !== k} onClick={() => setLoc(loc === k ? '' : k)}>{ten}<b>{fmt(n)}</b></button>; })}</div>
          </section>

          <section className={'chs-pho' + (dang ? ' dang' : '')} aria-label="Các cửa hàng">
            {hep && <button type="button" className="chs-chu-nut" aria-expanded={moChu} onClick={() => setMoChu((x) => !x)}>Ô vuông là số người, mái nhà là doanh thu<b>{moChu ? 'Ẩn chú giải' : 'Chú giải'}</b></button>}
            {(!hep || moChu) && <div className="chs-chu">
              <div>{TEN_MUC.map((ten, m) => <span key={m}><HinhNha n={m === 4 ? 4 : m} muc={m} mai="ngang" lop="nho" />{ten}</span>)}</div>
              <div><span>Mái nhà, doanh thu so với tuần trước:</span>{[['tang', 'M5 1l4 6H1z'], ['ngang', ''], ['giam', 'M5 7L1 1h8z'], ['chua', '']].map(([k, d]) => <span key={k}><i style={{ background: MAI[k].mau }}>{d ? <svg viewBox="0 0 10 8"><path d={d} /></svg> : null}</i>{MAI[k].ten}</span>)}<span><i className="co" />Có đội sale</span></div>
            </div>}
            {nhom.map((g) => (
              <div key={g.k} className="chs-khu">
                <header>
                  <h2 style={cach === 'kv' ? { '--m': KV_MAU[g.k] } : undefined} className={cach === 'kv' ? 'kv' : ''}>{g.ten}</h2>
                  <p><b>{fmt(g.so.ch)}</b> cửa hàng<b>{fmt(g.so.n)}</b> người<b>{tienNgan(g.so.dt)}{g.so.tb > 5e6 ? ` (${ptChu((g.so.dt / g.so.tb - 1) * 100)})` : ''}</b>{g.so.dg != null && <><b>{nghin(g.so.dg)}</b> một giờ công</>}</p>
                </header>
                <div className="chs-luoi">{g.ds.map((x) => <ONha key={x.ma} x={x} dong2={dong2(x)} coPt={cach !== 'hq' && !(cach === 'ss' && x.lech)} chon={chon} dang={ma === x.ma} chuSs={chuSs} />)}</div>
              </div>))}
            {!nhom.length && <p className="chs-trong">Không có cửa hàng nào khớp với lựa chọn này.</p>}
            <p className="chs-ghi">Số trong ô vuông là số người đang làm (cửa hàng và đội sale, không tính cơ động). Dấu + − là chênh lệch so với {chuSs} cùng giờ. Doanh thu gồm bán tại cửa hàng và đội sale{DL.hom_nay ? `, tính tới ${gioPhut(Math.min(t, DL.ban_phut ?? 0) || t)}` : ', tính cả ngày'}. Phần trăm là so với trung bình một ngày của tuần trước ({ddmm(DL.tuan_tu)} đến {ddmm(DL.tuan_den)}{DL.hom_nay ? ', cũng tính tới cùng giờ' : ''}); Thứ Bảy, Chủ nhật vốn bán cao hơn ngày trong tuần.{cach === 'hq' && tong.dg ? ` Mức chung lúc này: ${nghin(tong.dg)} một giờ công. Cửa hàng có livestream TikTok thì giờ công gồm cả người livestream.` : ''}</p>
          </section>
        </>)}
      {chonX && <Suspense fallback={null}><CuaHang x={chonX} t={t} DL={DL} chuSs={chuSs} trucTiep={trucTiep} user={user} buoc={buocCh} coTruoc={thuTuXem.indexOf(ma) > 0} coSau={thuTuXem.indexOf(ma) >= 0 && thuTuXem.indexOf(ma) < thuTuXem.length - 1} dong={() => setMa('')} moHs={() => setHs({ ma, ngay })} khoaPhim={!!hs} /></Suspense>}
      {hs && <Suspense fallback={null}><HoSoNgay key={hs.ma + hs.ngay} ma={hs.ma} ngay={hs.ngay} ctx={ctxHs} dong={() => setHs(null)} /></Suspense>}
    </div>);
}
const gioVn = (iso) => new Date(new Date(iso).getTime() + 7 * 3600000).toISOString().slice(11, 16);

// ===== thanh giờ: hình số người có mặt cả ngày + con trượt =====
function ThanhGio({ t, cuoi, dong, so, trucTiep, chuSs, homNay, chay, dat, veNay, phat, ss, setSs }) {
  const [a, b] = dong, W = 1000, H = 74, max = Math.max(1, ...a, ...b) * 1.08;
  const X = (p) => ((p - PHUT_DAU) / (PHUT_CUOI - PHUT_DAU)) * W, Y = (v) => H - (v / max) * (H - 4);
  const hetA = Math.floor((cuoi - PHUT_DAU) / 10) + 1;
  const dg = (m, n = m.length) => m.slice(0, n).map((v, k) => (k ? 'L' : 'M') + X(PHUT_DAU + k * 10).toFixed(1) + ' ' + Y(v).toFixed(1)).join('');
  const duong = dg(a, hetA) + (trucTiep ? `L${X(t).toFixed(1)} ${Y(so.n).toFixed(1)}` : ''), vung = duong + `L${X(trucTiep ? t : PHUT_DAU + (hetA - 1) * 10).toFixed(1)} ${H}L0 ${H}Z`, pt = (X(t) / W) * 100;
  return (
    <section className="chs-gio" aria-label="Thời điểm xem">
      <div className="chs-gio-dau">
        <button type="button" className={'chs-phat' + (chay ? ' on' : '')} onClick={phat} aria-label={chay ? 'Dừng' : 'Chạy lại cả ngày'}><svg viewBox="0 0 16 16" aria-hidden="true"><path d={chay ? 'M4 3h3v10H4zM9 3h3v10H9z' : 'M5 3l8 5-8 5z'} /></svg><span>{chay ? 'Dừng' : 'Chạy lại cả ngày'}</span></button>
        <b className="chs-gio-luc">{gioPhut(t)}</b>
        {homNay && (trucTiep ? <span className="chs-nay"><i />Bây giờ</span> : <button type="button" className="chs-ve" onClick={veNay}><s>Về </s>bây giờ</button>)}
        <div className="chs-seg nho" role="group" aria-label="So với">{[[1, homNay ? 'Hôm qua' : 'Hôm trước'], [2, 'Tuần trước']].map(([k, ten]) => <button key={k} type="button" className={ss === k ? 'on' : ''} aria-pressed={ss === k} onClick={() => setSs(k)}><s>So với </s><span>{ten}</span></button>)}</div>
      </div>
      <div className="chs-gio-hinh">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
          <path className="v" d={vung} /><path className="q" d={dg(b)} vectorEffect="non-scaling-stroke" /><path className="n" d={duong} vectorEffect="non-scaling-stroke" />
        </svg>
        <span className="chs-kim" style={{ left: pt + '%' }}><em className={pt > 78 ? 'trai' : ''}><b>{fmt(so.n)}</b> người<small>{chuSs} {fmt(so.n1)}</small></em></span>
        <input type="range" min={PHUT_DAU} max={PHUT_CUOI} step="5" value={t} onChange={(e) => dat(Math.min(cuoi, Number(e.target.value)))} aria-label="Kéo để xem thời điểm khác" aria-valuetext={gioChu(t)} />
      </div>
      <div className="chs-moc" aria-hidden="true">{[7, 9, 11, 13, 15, 17, 19, 21, 23].map((h) => <span key={h} style={{ left: (X(h * 60) / W) * 100 + '%' }}>{h}h</span>)}</div>
    </section>);
}
