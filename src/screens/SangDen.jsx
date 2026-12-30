// NEW - 3.280.0: NHÂN SỰ CỬA HÀNG (3.274.0 tới 3.279.0 tên là Cửa hàng sáng đèn; SQL 488, 489, 493), một thẻ của Báo cáo doanh thu & hàng hóa — mỗi cửa hàng một căn nhà, số trong nhà là số người đang làm.
//   Quy tắc màu: người = ánh sáng trắng · doanh thu = mái xanh (tăng từ 50%) hoặc đỏ (giảm) · đội sale = cờ vàng · xanh ngọc = nút đang chọn. Không dùng màu khu vực ở đây vì trùng xanh đỏ của doanh thu.
//   Mái nhà = doanh thu của ngày so với trung bình một ngày của tuần trước, thứ Hai đến Chủ nhật (hôm nay so tới cùng giờ, ngày đã qua so cả ngày). Kéo thanh giờ để xem lại từng thời điểm; số người đổi tới đâu nhà loang sáng tới đó. Chạm một căn nhà để mở thông tin trong tuần.
//   Mở thẳng: /?man=sangden (App.jsx chuyển vào thẻ 'sd' của BaoCaoDTHH)
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../App.jsx';
import { DateBox, Sel } from '../lib/ui.jsx';
import { KV_TEN, congNgay, fmt, goiPt, ddmm, isoNgay, thuCua, tienNgan } from './pthcm/chung.js';
import { CACH, LOC, PHUT_CUOI, PHUT_DAU, THU_TU, duongNguoi, gioChu, gioPhut, gop, lopPt, netNhip, nhip, ptChu, quaLoc, tinhLuc, vaoRa, xepNhom } from './sangden/tinh.js';
import { HinhNha, ONha } from './sangden/Nha.jsx';
import './sangden/sangden.css';

const XepNguoi = lazy(() => import('./sangden/XepNguoi.jsx'));
const CuaHang = lazy(() => import('./sangden/CuaHang.jsx'));
const HoSoNgay = lazy(() => Promise.all([import('./pthcm/nc/HoSoNgay.jsx'), import('./pthcm/pthcm.css'), import('./pthcm/nc/nc.css')]).then(([m]) => m));
const nghin = (v) => (v == null ? '—' : fmt(v / 1000) + ' nghìn');
const boDau = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
const LS = 'ns_sangden';
const Mui = ({ phai }) => <svg viewBox="0 0 16 16" aria-hidden="true"><path d={phai ? 'M6 3l5 5-5 5' : 'M10 3L5 8l5 5'} /></svg>;
const lechChu = (v, chu) => (v ? `${v > 0 ? 'Nhiều' : 'Ít'} hơn ${chu} ${fmt(Math.abs(v))}` : `Bằng ${chu}`);
// con số tự chạy tới giá trị mới trong nửa giây
function SoChay({ v, nhanh }) {
  const [x, setX] = useState(v), dang = useRef(v);
  useEffect(() => {
    const a = dang.current; if (a === v) return undefined;
    if (nhanh || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { dang.current = v; setX(v); return undefined; }
    let f = 0; const t0 = performance.now(), buoc = (t) => { const p = Math.min(1, Math.max(0, t - t0) / 550), g = Math.round(a + (v - a) * (1 - (1 - p) ** 3)); dang.current = g; setX(g); if (p < 1) f = requestAnimationFrame(buoc); };
    f = requestAnimationFrame(buoc); return () => cancelAnimationFrame(f);
  }, [v, nhanh]);
  return fmt(x);
}

export default function SangDen({ ctx }) {
  const { user, baoToast } = useApp();
  const nho = (() => { try { return JSON.parse(localStorage.getItem(LS) || '{}'); } catch { return {}; } })();
  const homNay = isoNgay();
  const [ngay, setNgay] = useState(homNay), [D, setD] = useState(null), [loi, setLoi] = useState(''), [dang, setDang] = useState(false);
  const [t0, setT0] = useState(null);                       // null = bây giờ (hôm nay)
  const [ss, setSs] = useState(nho.ss === 2 ? 2 : 1), [kv, setKv] = useState(''), [loc, setLoc] = useState({}), [tim, setTim] = useState('');
  const [cach, setCach] = useState(CACH.some(([k]) => k === nho.cach) ? nho.cach : 'kv'), [thu, setThu] = useState(THU_TU.some(([k]) => k === nho.thu) ? nho.thu : 'n');
  const [ma, setMa] = useState(''), [hs, setHs] = useState(null), [chay, setChay] = useState(false);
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
  const N0 = useMemo(() => (D ? nhip(D, 0) : null), [D]), N1 = useMemo(() => (D ? nhip(D, ss) : null), [D, ss]);
  const trongI = useCallback((i) => !kv || D?.ch[i]?.[2] === kv, [kv, D]);
  const dong = useMemo(() => (N0 ? [duongNguoi(N0, trongI), duongNguoi(N1, trongI)] : [[], []]), [N0, N1, trongI]), cot = useMemo(() => (N0 ? vaoRa(N0, trongI) : []), [N0, trongI]);
  const duongKv = useMemo(() => (N0 ? Object.fromEntries([['', () => true], ...D.kv.map(([k]) => [k, (i) => D.ch[i][2] === k])].map(([k, f]) => [k, duongNguoi(N0, f)])) : {}), [N0, D]);
  const net = useMemo(() => (N0 ? N0.buoc.map((b) => netNhip(b, cuoi)) : []), [N0, cuoi]);
  const doiQua = useMemo(() => (N0 ? N0.doi.filter(([p, i]) => p <= t && trongI(i)) : []), [N0, t, trongI]), gan = doiQua.slice(-6).reverse();
  const gioQua = useMemo(() => doiQua.reduce((s, [p, , a, b]) => { if (p > t - 60) s[b > a ? 0 : 1] += Math.abs(b - a); return s; }, [0, 0]), [doiQua, t]);
  const trongKv = useMemo(() => (kv ? tat.filter((x) => x.kv === kv) : tat), [tat, kv]);
  const q = boDau(tim.trim());
  const trongTim = useMemo(() => (q ? trongKv.filter((x) => boDau(x.tenDu).includes(q) || x.ma.toLowerCase().includes(q)) : trongKv), [trongKv, q]);
  const xem = useMemo(() => trongTim.filter((x) => quaLoc(x, loc)), [trongTim, loc]);
  const demLoc = useMemo(() => Object.fromEntries(LOC.map((g) => { const ds = trongTim.filter((x) => quaLoc(x, loc, g.k)); return [g.k, Object.fromEntries(g.o.map((o) => [o.k, ds.filter(o.f).length]))]; })), [trongTim, loc]);
  const batLoc = (g, k) => setLoc((c) => { const a = c[g] || [], b = a.includes(k) ? a.filter((y) => y !== k) : [...a, k]; return { ...c, [g]: b }; });
  const dangLoc = LOC.some((g) => loc[g.k]?.length) || !!q;
  const nhom = useMemo(() => (DL ? xepNhom(xem, cach, thu, DL.kv.map(([k, ten]) => [k, KV_TEN[k] || ten]), tong.dg, chuSs) : []), [xem, cach, thu, DL, tong.dg, chuSs]);
  const chon = useCallback((m) => setMa(m), []);

  // chạy lại cả ngày: mỗi nhịp 10 phút
  useEffect(() => {
    if (!chay) return undefined;
    const i = setInterval(() => setT0((x) => { const n = (x ?? PHUT_DAU) + 10; if (n >= cuoi) { setChay(false); return DL?.hom_nay ? null : cuoi; } return n; }), 130);
    return () => clearInterval(i);
  }, [chay, cuoi, DL?.hom_nay]);
  const doiNgay = (d) => { if (!d || d > homNay || d < '2026-11-08') return; setChay(false); if (d !== homNay && t0 == null) setT0(t); if (d === homNay) setT0(null); setNgay(d); };

  const khongDon = DL?.hom_nay === false ? 'không có đơn' : 'chưa có đơn';
  const dong2 = (x) => (cach === 'hq' ? (x.dg == null || x.dt <= 0 ? (x.n ? khongDon : '—') : fmt(x.dg / 1000) + 'k/giờ') : cach === 'ss' && x.lech ? `${x.n1} → ${x.n} người` : x.dt > 0 ? tienNgan(x.dt) : x.n ? khongDon : '—');
  const chonX = ma && tat.find((x) => x.ma === ma);
  const thuTuXem = useMemo(() => nhom.flatMap((g) => g.ds.map((x) => x.ma)), [nhom]);
  const buocCh = (b) => { const i = thuTuXem.indexOf(ma); if (i >= 0 && thuTuXem[i + b]) setMa(thuTuXem[i + b]); };
  const dsChTat = useMemo(() => tat.map((x) => ({ ma: x.ma, ten: x.tenDu, kv: x.kv })), [DL]);   // eslint-disable-line react-hooks/exhaustive-deps
  const ctxHs = { user, homNay, homQua: congNgay(homNay, -1), lan: 0, laTat: true, kv: 'TAT', baoToast, dsChTat, moCh: (m, n) => setHs({ ma: m, ngay: n || ngay }) };

  const soXem = (kv && theoKv.find((g) => g.k === kv)) || tong, soDoi = trongKv.filter((x) => x.coDoi).length, ptChung = soXem.tb > 5e6 ? (soXem.dt / soXem.tb - 1) * 100 : null;

  const nutChe = <div className="chs-seg chs-che" role="group" aria-label="Chế độ">{[['xem', 'Theo dõi'], ['xep', 'Xếp người']].map(([k, ten]) => <button key={k} type="button" className={che === k ? 'on' : ''} aria-pressed={che === k} onClick={() => { setChay(false); setMa(''); setChe(k); }}>{ten}</button>)}</div>;
  if (che === 'xep') return <div className="chs">{nutChe}<Suspense fallback={<div className="chs-cho">Đang bày thế cờ…</div>}><XepNguoi user={user} baoToast={baoToast} homNay={homNay} phutNay={new Date(Date.now() + 7 * 3600000).getUTCHours() * 60} /></Suspense></div>;

  return (
    <div className="chs">
      <div className="chs-thanh">
        {nutChe}
        <div className="chs-ngay">
          <button type="button" aria-label="Ngày trước" onClick={() => doiNgay(congNgay(ngay, -1))}><Mui /></button>
          <DateBox label={thuCua(ngay)} value={ngay} max={homNay} onChange={doiNgay} />
          <button type="button" aria-label="Ngày sau" disabled={ngay >= homNay} onClick={() => doiNgay(congNgay(ngay, 1))}><Mui phai /></button>
        </div>
      </div>

      {loi && <div className="odn-bao do">Không tải được: {loi}</div>}
      {!DL && !loi && <div className="chs-san chs-cho">Đang tải nhân sự các cửa hàng…</div>}
      {DL && (
        <section className="chs-san" aria-label="Nhân sự cửa hàng">
          <i key={D.taiLuc} className="chs-quet" aria-hidden="true" />
          <header className="chs-dau">
            <div className="lon1"><b><SoChay v={soXem.n} nhanh={chay} /></b><span>người đang làm{kv ? ` ở ${soXem.ten}` : ''}<em>{lechChu(soXem.n - soXem.n1, chuSs)}</em></span></div>
            <dl>
              <div><dt>Cửa hàng có người</dt><dd><SoChay v={soXem.sang} nhanh={chay} /><i>/{fmt(soXem.ch)}</i></dd></div>
              <div><dt>Cửa hàng có đội sale</dt><dd>{fmt(soDoi)}{soXem.nd > 0 && <i> {fmt(soXem.nd)} người</i>}</dd></div>
              <div><dt>Một giờ vừa qua</dt><dd>{fmt(gioQua[0])}<i> vào</i> {fmt(gioQua[1])}<i> ra</i></dd></div>
              <div><dt>Doanh thu</dt><dd>{tienNgan(soXem.dt)}{ptChung != null && <u className={lopPt(ptChung)}>{ptChu(ptChung)}</u>}</dd></div>
            </dl>
          </header>

          {theoKv.length > 1 && <div className="chs-kv">
            {[{ k: '', ten: 'Toàn hệ thống', ...tong }, ...theoKv].map((g) => { const p = g.tb > 5e6 ? (g.dt / g.tb - 1) * 100 : null; return (
              <button key={g.k || 'tat'} type="button" className={'chs-the' + (kv === g.k ? ' on' : '')} aria-pressed={kv === g.k} onClick={() => setKv(g.k)}>
                <Song a={duongKv[g.k]} t={t} />
                <span className="ten">{g.ten}</span>
                <span className="so"><b><SoChay v={g.n} nhanh={chay} /></b>{g.n !== g.n1 && <i>{g.n > g.n1 ? '+' : '−'}{fmt(Math.abs(g.n - g.n1))}</i>}</span>
                <span className="phu">{tienNgan(g.dt)}{p != null && <u className={lopPt(p)}>{ptChu(p)}</u>}</span>
              </button>); })}
          </div>}

          <div className="chs-nhip">
            <ThanhGio t={t} cuoi={cuoi} dong={dong} cot={cot} so={soXem} trucTiep={trucTiep} chuSs={chuSs} homNay={DL.hom_nay} chay={chay}
              dat={(v) => { setChay(false); setT0(DL.hom_nay && v >= cuoi - 4 ? null : v); }} veNay={() => { setChay(false); setT0(null); }}
              phat={() => { if (chay) { setChay(false); return; } if (t >= cuoi - 10) setT0(PHUT_DAU); setChay(true); }} ss={ss} setSs={setSs} />
            <aside aria-label="Vừa thay đổi"><h2>Vừa thay đổi</h2>
              {gan.length ? <ol>{gan.map(([p, i, a, b]) => <li key={p + '_' + i + '_' + b}><button type="button" onClick={() => setMa(D.ch[i][0])}><time>{gioPhut(p)}</time><b>{tat[i]?.ten}</b><i className={b > a ? 'them' : 'bot'}>{b > a ? '+' : '−'}{Math.abs(b - a)}</i><span>{b ? `${b} người` : 'hết người'}</span></button></li>)}</ol> : <p>Chưa có ai vào ca.</p>}
            </aside>
          </div>

          <div className="chs-bo" role="group" aria-label="Bộ lọc">
            {LOC.map((g) => <div key={g.k} className={'b-' + g.k}><h2>{g.k === 'ss' ? `Số người so với ${chuSs}` : g.ten}</h2><div>{g.o.map((o) => { const n = demLoc[g.k][o.k], on = !!loc[g.k]?.includes(o.k); return (
              <button key={o.k} type="button" className={on ? 'on' : ''} aria-pressed={on} disabled={!n && !on} onClick={() => batLoc(g.k, o.k)}>
                {g.k === 'ss' ? <i className={'chs-lech ' + (o.k === 'nhieu' ? 'them' : 'bot')}>{o.k === 'nhieu' ? '+' : '−'}</i> : <HinhNha n={g.k === 'ng' ? (o.k === 4 ? '4+' : o.k) : ''} muc={g.k === 'ng' ? o.k : 0} mai={g.k === 'dt' ? o.k : g.k === 'doi' || o.k ? 'ngang' : 'chua'} co={g.k === 'doi'} lop="nho" />}
                <b>{fmt(n)}</b><span>{o.ten}</span>
              </button>); })}</div></div>)}
          </div>

          <div className="chs-dk">
            <label><span>Chia nhóm</span><Sel value={cach} onChange={(k) => { setCach(k); if (k === 'hq') setThu('dg'); else if (thu === 'dg') setThu('n'); }} options={CACH.map(([value, label]) => ({ value, label }))} /></label>
            <label><span>Thứ tự</span><Sel value={thu} onChange={setThu} timKiem={false} options={THU_TU.map(([value, label]) => ({ value, label }))} /></label>
            <input className="chs-tim" type="search" placeholder="Tìm cửa hàng" value={tim} onChange={(e) => setTim(e.target.value)} aria-label="Tìm cửa hàng" />
            <p className={dangLoc ? '' : 'het'}>{dangLoc ? <><span>Đang xem <b>{fmt(xem.length)}</b>/{fmt(trongKv.length)} cửa hàng</span><button type="button" onClick={() => { setLoc({}); setTim(''); }}>Bỏ lọc</button></> : <><b>{fmt(xem.length)}</b> cửa hàng</>}</p>
          </div>

          <div className={'chs-pho2' + (dang ? ' dang' : '')} style={{ '--t': `${(100 - ((t - PHUT_DAU) / (PHUT_CUOI - PHUT_DAU)) * 100).toFixed(1)}%` }}>
            {nhom.map((g) => { const p = g.so.tb > 5e6 ? (g.so.dt / g.so.tb - 1) * 100 : null; return (
              <div key={g.k} className="chs-khu">
                <header>
                  <h2>{g.ten}</h2>
                  <p><span><b>{fmt(g.so.ch)}</b> cửa hàng</span><span><b>{fmt(g.so.n)}</b> người</span><span><b>{tienNgan(g.so.dt)}</b>{p != null && <u className={lopPt(p)}>{ptChu(p)}</u>}</span>{g.so.dg != null && <span><b>{nghin(g.so.dg)}</b> một giờ công</span>}</p>
                </header>
                <div className="chs-luoi">{g.ds.map((x) => <ONha key={x.ma} x={x} net={net[x.i]} dong2={dong2(x)} coPt={cach !== 'hq' && !(cach === 'ss' && x.lech)} chon={chon} dang={ma === x.ma} chuSs={chuSs} />)}</div>
              </div>); })}
            {!nhom.length && <p className="chs-trong">Không có cửa hàng nào khớp với lựa chọn này.</p>}
          </div>
          <p className="chs-ghi">Chấm công tới {DL.hom_nay && DL.cc_luc ? gioVn(DL.cc_luc) : 'hết ngày'}, bán hàng tới {DL.hom_nay ? (DL.ban_phut ? gioPhut(DL.ban_phut) : 'chưa có đơn') : 'hết ngày'}. Số trong nhà là số người đang làm (cửa hàng và đội sale, không tính cơ động); đường mảnh dưới mỗi nhà là số người từ {gioChu(PHUT_DAU)} đến {gioChu(PHUT_CUOI)}. Dấu + − là chênh lệch so với {chuSs} cùng giờ. Phần trăm là doanh thu so với trung bình một ngày của tuần trước ({ddmm(DL.tuan_tu)} đến {ddmm(DL.tuan_den)}{DL.hom_nay ? ', cũng tính tới cùng giờ' : ''}); Thứ Bảy, Chủ nhật vốn bán cao hơn ngày trong tuần. Có đội sale là ngày đó có doanh thu ghi cho đội; người mang thẻ đội nhưng bán cho cửa hàng thì tính là người của cửa hàng.{cach === 'hq' && tong.dg ? ` Mức chung lúc này: ${nghin(tong.dg)} một giờ công. Cửa hàng có livestream TikTok thì giờ công gồm cả người livestream.` : ''}</p>
        </section>)}
      {chonX && <Suspense fallback={null}><CuaHang x={chonX} t={t} DL={DL} chuSs={chuSs} trucTiep={trucTiep} user={user} buoc={buocCh} coTruoc={thuTuXem.indexOf(ma) > 0} coSau={thuTuXem.indexOf(ma) >= 0 && thuTuXem.indexOf(ma) < thuTuXem.length - 1} dong={() => setMa('')} moHs={() => setHs({ ma, ngay })} khoaPhim={!!hs} /></Suspense>}
      {hs && <Suspense fallback={null}><HoSoNgay key={hs.ma + hs.ngay} ma={hs.ma} ngay={hs.ngay} ctx={ctxHs} dong={() => setHs(null)} /></Suspense>}
    </div>);
}
const gioVn = (iso) => new Date(new Date(iso).getTime() + 7 * 3600000).toISOString().slice(11, 16);

// đường số người trong ngày của một khu vực, nằm nền dưới thẻ
function Song({ a, t }) {
  if (!a?.length) return null;
  const n = Math.max(2, Math.min(a.length, Math.floor((t - PHUT_DAU) / 10) + 1)), max = Math.max(1, ...a), X = (k) => (k / (n - 1)) * 100, d = a.slice(0, n).map((v, k) => (k ? 'L' : 'M') + X(k).toFixed(1) + ' ' + (30 - (v / max) * 27).toFixed(1)).join('');
  return <svg className="chs-the-song" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><path className="v" d={d + 'L100 30L0 30Z'} /><path className="n" d={d} vectorEffect="non-scaling-stroke" /></svg>;
}

// ===== thanh giờ: đường số người có mặt, cột người vào và ra từng nửa giờ, con trượt =====
function ThanhGio({ t, cuoi, dong, cot, so, trucTiep, chuSs, homNay, chay, dat, veNay, phat, ss, setSs }) {
  const [a, b] = dong, W = 1000, H = 96, max = Math.max(1, ...a, ...b) * 1.08;
  const X = (p) => ((p - PHUT_DAU) / (PHUT_CUOI - PHUT_DAU)) * W, Y = (v) => H - (v / max) * (H - 4);
  const hetA = Math.floor((cuoi - PHUT_DAU) / 10) + 1, toiA = Math.min(hetA, Math.floor((t - PHUT_DAU) / 10) + 1);
  const dg = (m, n = m.length) => m.slice(0, n).map((v, k) => (k ? 'L' : 'M') + X(PHUT_DAU + k * 10).toFixed(1) + ' ' + Y(v).toFixed(1)).join('');
  const duoi = `L${X(t).toFixed(1)} ${Y(so.n).toFixed(1)}`, duong = dg(a, toiA) + duoi, vung = duong + `L${X(t).toFixed(1)} ${H}L0 ${H}Z`, pt = (X(t) / W) * 100;
  const maxC = Math.max(1, ...cot.flat());
  return (
    <div className="chs-gio" role="group" aria-label="Thời điểm xem">
      <div className="chs-gio-dau">
        <button type="button" className={'chs-phat' + (chay ? ' on' : '')} onClick={phat} aria-label={chay ? 'Dừng' : 'Chạy lại cả ngày'}><svg viewBox="0 0 16 16" aria-hidden="true"><path d={chay ? 'M4 3h3v10H4zM9 3h3v10H9z' : 'M5 3l8 5-8 5z'} /></svg><span>{chay ? 'Dừng' : 'Chạy lại cả ngày'}</span></button>
        <b className="chs-gio-luc">{gioPhut(t)}</b>
        {homNay && (trucTiep ? <span className="chs-nay"><i />Trực tiếp</span> : <button type="button" className="chs-ve" onClick={veNay}><s>Về </s>bây giờ</button>)}
        <div className="chs-seg nho" role="group" aria-label="So với">{[[1, homNay ? 'Hôm qua' : 'Hôm trước'], [2, 'Tuần trước']].map(([k, ten]) => <button key={k} type="button" className={ss === k ? 'on' : ''} aria-pressed={ss === k} onClick={() => setSs(k)}><s>So với </s><span>{ten}</span></button>)}</div>
      </div>
      <div className="chs-gio-hinh">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
          <defs><linearGradient id="chsVung" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#8FBBFF" stopOpacity=".42" /><stop offset="1" stopColor="#8FBBFF" stopOpacity="0" /></linearGradient></defs>
          <path className="q" d={dg(b)} vectorEffect="non-scaling-stroke" />{toiA < hetA && <path className="s" d={dg(a, hetA)} vectorEffect="non-scaling-stroke" />}<path className="v" d={vung} /><path className="n" d={duong} vectorEffect="non-scaling-stroke" />
        </svg>
        <div className="chs-cot" aria-hidden="true">{cot.map(([v, r], k) => <span key={k} className={PHUT_DAU + k * 30 > t ? 'sau' : ''}><i style={{ height: `${Math.sqrt(v / maxC) * 50}%` }} /><u style={{ height: `${Math.sqrt(r / maxC) * 50}%` }} /></span>)}</div>
        <span className="chs-kim" style={{ left: pt + '%' }}><em className={pt > 70 ? 'trai' : ''}><b>{fmt(so.n)}</b> người<small>{chuSs} {fmt(so.n1)}</small></em></span>
        <input type="range" min={PHUT_DAU} max={PHUT_CUOI} step="5" value={t} onChange={(e) => dat(Math.min(cuoi, Number(e.target.value)))} aria-label="Kéo để xem thời điểm khác" aria-valuetext={gioChu(t)} />
      </div>
      <div className="chs-moc" aria-hidden="true">{[7, 9, 11, 13, 15, 17, 19, 21, 23].map((h) => <span key={h} style={{ left: (X(h * 60) / W) * 100 + '%' }}>{h}h</span>)}</div>
      <p className="chs-gio-chu"><span><i className="n" />Số người có mặt</span><span><i className="q" />{chuSs[0].toUpperCase() + chuSs.slice(1)}</span><span><i className="c1" />Vào ca</span><span><i className="c2" />Ra ca, mỗi nửa giờ</span></p>
    </div>);
}
