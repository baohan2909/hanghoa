// NEW - 3.278.0: BÀN XẾP NGƯỜI (SQL 490) — phần thứ hai của Cửa hàng sáng đèn, lên kế hoạch điều chuyển như chơi cờ.
//   Chạm cửa hàng → chạm một người để nhấc lên → chạm cửa hàng muốn đưa tới. Số người, màu mái và số cửa hàng thiếu / dư tính lại ngay. Máy gợi ý nước đi, anh quyết định.
//   Lưu theo ngày; tới ngày đó thì đối chiếu với chấm công: ai đã tới, ai chưa. Chỉ là kế hoạch, không ghi gì vào chấm công.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { DateBox } from '../../lib/ui.jsx';
import { KV_MAU, KV_TEN, congNgay, ddmm, fmt, goiPt, kmCach, thuCua, tienNgan } from '../pthcm/chung.js';
import { chucVu } from '../pthcm/nc/bo.jsx';
import { gioPhut, mucDen, tenNha } from './tinh.js';
import { HinhNha } from './Nha.jsx';
import { TT, dem, docThe, goiY, themNuoc, tinhThe } from './xep.js';
import './xep.css';

const THU_DU = { T2: 'thứ Hai', T3: 'thứ Ba', T4: 'thứ Tư', T5: 'thứ Năm', T6: 'thứ Sáu', T7: 'thứ Bảy', CN: 'Chủ nhật' };
const KV_XEP = ['MB', 'TTN', 'HCM', 'DNB', 'TNB'], XA = [[10, '10 km'], [20, '20 km'], [40, '40 km'], [9999, 'Cả khu vực']];
const boDau = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
const km = (v) => (v == null || v > 5000 ? 'chưa rõ' : fmt(v, v < 10 ? 1 : 0) + ' km');
const doc = (k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
const luuMay = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* */ } };
const LS = 'ns_sd_xep';

export default function XepNguoi({ user, baoToast, homNay, phutNay }) {
  const caiDat = doc(LS) || {}, coDuNguoi = phutNay >= 960;   // sau 16 giờ ca chiều đã vào đủ mới lấy người làm hôm nay làm gốc, trước đó lấy hôm qua
  const [ngay, setNgay] = useState(congNgay(homNay, 1)), [goc, setGoc] = useState(coDuNguoi ? homNay : congNgay(homNay, -1)), tuChon = useRef(false);
  const [D, setD] = useState(null), [loi, setLoi] = useState(''), [lan, setLan] = useState(0);
  const [nuoc, setNuoc] = useState([]), [luuLuc, setLuuLuc] = useState(null), [ban, setBan] = useState(false), [dangLuu, setDangLuu] = useState(false);
  const [giu, setGiu] = useState(caiDat.giu === 1 ? 1 : 2), [xa, setXa] = useState(XA.some(([k]) => k === caiDat.xa) ? caiDat.xa : 20);
  const [kv, setKv] = useState(''), [loc, setLoc] = useState(''), [tim, setTim] = useState(''), [het, setHet] = useState(false);
  const [mo, setMo] = useState(''), [cam, setCam] = useState(null);   // mo = cửa hàng đang mở · cam = người đang nhấc lên
  const xemThoi = ngay < homNay, khoa = LS + '_' + ngay;
  useEffect(() => { luuMay(LS, { giu, xa }); }, [giu, xa]);

  useEffect(() => {
    let song = true; setLoi('');
    goiPt('fn_sd_xep', { p_token: user.token, p_ngay: ngay, p_co_so: goc }).then((x) => {
      if (!song) return;
      const toi = x.kh.find((k) => k.nguoi === x.toi), nhap = doc(khoa);
      const mocKh = nhap?.nuoc?.length ? nhap.goc : toi?.co_so;
      if (!tuChon.current && mocKh && mocKh !== goc && mocKh <= homNay) { setGoc(mocKh); return; }   // kế hoạch đã lập trên thế cờ ngày nào thì mở lại đúng ngày đó
      setD(x); setLuuLuc(toi?.luc || null);
      setNuoc(nhap?.nuoc?.length && !xemThoi ? nhap.nuoc : toi?.nuoc || []); setBan(!!nhap?.nuoc?.length && !xemThoi && JSON.stringify(nhap.nuoc) !== JSON.stringify(toi?.nuoc || []));
    }).catch((e) => { if (song) setLoi(e.message); });
    return () => { song = false; };
  }, [ngay, goc, lan, user.token]);   // eslint-disable-line react-hooks/exhaustive-deps

  const T = useMemo(() => (D ? docThe(D) : null), [D]);
  const S = useMemo(() => (T ? tinhThe(T, nuoc) : []), [T, nuoc]);
  const theo = useMemo(() => new Map(S.map((x) => [x.ma, x])), [S]);
  const tong = useMemo(() => dem(S), [S]);
  const gy = useMemo(() => (T && !xemThoi ? goiY(T, nuoc, { giu, xa, kv, toi: 12 }) : []), [T, nuoc, giu, xa, kv, xemThoi]);
  const thuc = useMemo(() => { const m = new Map(); (D?.thuc || []).forEach(([nv, ch, v]) => { const a = m.get(nv) || []; a.push([ch, v]); m.set(nv, a); }); return m; }, [D]);

  const dat = useCallback((n) => { setNuoc(n); setBan(true); luuMay(khoa, { goc, nuoc: n }); }, [khoa, goc]);
  const di = useCallback((p, den) => { dat(themNuoc(nuoc, p, den)); setCam(null); setMo(''); }, [nuoc, dat]);
  const cham = (ma) => { if (cam) { if (ma === noiCua(cam)) { setCam(null); return; } di(cam, ma); return; } setMo(ma); };
  const noiCua = (p) => nuoc.find((x) => x.nv === p.nv)?.den || p.ch;
  useEffect(() => { const k = (e) => { if (e.key === 'Escape') { if (cam) setCam(null); else setMo(''); } }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [cam]);

  const luu = async () => {
    setDangLuu(true);
    try { const r = await goiPt('fn_sd_xep_luu', { p_token: user.token, p_ngay: ngay, p_co_so: goc, p_nuoc: nuoc }); setLuuLuc(r.luc); setBan(false); luuMay(khoa, null); baoToast(nuoc.length ? `Đã lưu kế hoạch ngày ${ddmm(ngay)}: ${nuoc.length} người` : `Đã bỏ kế hoạch ngày ${ddmm(ngay)}`); }
    catch (e) { baoToast('Chưa lưu được: ' + e.message); } finally { setDangLuu(false); }
  };
  const tenNg = (nv) => T?.nv.get(nv)?.ten || D?.ten_kh?.[nv]?.[0] || nv, tenCh = (ma) => theo.get(ma)?.ten || ma;
  const saoChep = async () => {
    const chu = `Kế hoạch chuyển người ${THU_DU[thuCua(ngay)]} ${ddmm(ngay)}\n` + nuoc.map((x, i) => `${i + 1}. ${tenNg(x.nv)}: ${tenCh(x.tu)} → ${tenCh(x.den)}`).join('\n');
    try { await navigator.clipboard.writeText(chu); baoToast('Đã sao chép danh sách'); } catch { baoToast('Máy không cho sao chép'); }
  };
  const doiNgay = (d) => { if (!d || d > congNgay(homNay, 14) || d < congNgay(homNay, -60)) return; tuChon.current = false; setCam(null); setMo(''); setD(null); setNuoc([]); setNgay(d); if (d < homNay) setGoc(congNgay(d, -1)); else setGoc(coDuNguoi ? homNay : congNgay(homNay, -1)); };

  const q = boDau(tim.trim()), camX = cam && theo.get(noiCua(cam));
  const cach = useCallback((x) => (camX ? kmCach(camX, x) : null), [camX]);
  const hop = (x) => (!kv || x.kv === kv) && (!loc || (loc === 'doi' ? x.lech !== 0 || x.toi.length > 0 : x.tt === loc)) && (!q || boDau(x.tenDu).includes(q) || x.o.some((p) => boDau(p.ten).includes(q)) || x.toi.some((p) => boDau(p.ten).includes(q)));
  const nhom = KV_XEP.map((k) => ({ k, ds: S.filter((x) => x.kv === k && hop(x)).sort((a, b) => (camX ? (cach(a) ?? 1e9) - (cach(b) ?? 1e9) : (a.tt === 'doi') - (b.tt === 'doi') || (b.muc ? (b.suc ?? b.dt) / b.muc : 0) - (a.muc ? (a.suc ?? a.dt) / a.muc : 0))) })).filter((g) => g.ds.length);
  if (camX) nhom.sort((a, b) => (b.k === camX.kv) - (a.k === camX.kv));
  const gan = camX ? S.filter((x) => x.tt === 'thieu' && x.ma !== camX.ma).map((x) => ({ x, d: cach(x) })).filter((o) => o.d != null).sort((a, b) => a.d - b.d).slice(0, 4) : [];
  const khac = (D?.kh || []).filter((k) => k.nguoi !== D.toi), demKv = (k) => dem(S.filter((x) => x.kv === k));
  const tt = (a, b) => (a === b ? <b>{fmt(a)}</b> : <><b>{fmt(a)}</b> còn <b className={b < a ? 'tang' : 'giam'}>{fmt(b)}</b></>);

  return (
    <div className="chx">
      <section className="chs-tom" aria-label="Kế hoạch">
        <div className="chx-dau">
          <div className="chs-ngay"><DateBox label={'Xếp cho ' + thuCua(ngay)} value={ngay} onChange={doiNgay} /></div>
          {!xemThoi && <div className="chs-seg nho" role="group" aria-label="Lấy người làm của ngày nào làm gốc">{[[congNgay(homNay, -1), 'Người làm hôm qua'], [homNay, 'Người làm hôm nay']].map(([k, ten]) => <button key={k} type="button" className={goc === k ? 'on' : ''} aria-pressed={goc === k} onClick={() => { tuChon.current = true; setGoc(k); }}>{ten}</button>)}</div>}
        </div>
        {loi && <div className="odn-bao do">Không tải được: {loi} <button type="button" onClick={() => setLan((v) => v + 1)}>Thử lại</button></div>}
        {!D && !loi && <div className="chs-cho">Đang bày thế cờ…</div>}
        {D && <>
          <p className="chs-cau">{tt(tong.t0.thieu || 0, tong.thieu)} cửa hàng thiếu người, {tt(tong.t0.du || 0, tong.du)} cửa hàng dư người. {nuoc.length ? <>Kế hoạch đang chuyển <b>{fmt(nuoc.length)} người</b>.</> : 'Chưa chuyển ai.'}</p>
          <div className="chx-kv">{[['', 'Toàn hệ thống'], ...KV_XEP.filter((k) => T.muc[k]).map((k) => [k, KV_TEN[k]])].map(([k, ten]) => { const g = k ? demKv(k) : tong; return (
            <button key={k || 'tat'} type="button" className={kv === k ? 'on' : ''} aria-pressed={kv === k} style={{ '--m': k ? KV_MAU[k] : '#1E5F63' }} onClick={() => setKv(k)}><b>{ten}</b><span><i className="thieu">{fmt(g.thieu)}</i> thiếu, <i className="du">{fmt(g.du)}</i> dư</span></button>); })}</div>
        </>}
      </section>

      {D && !xemThoi && (
        <section className="chx-gy" aria-label="Gợi ý nước đi">
          <header><h2>Gợi ý nước đi</h2>
            <div className="chx-dk"><label>Giữ lại<select value={giu} onChange={(e) => setGiu(Number(e.target.value))}><option value={1}>từ 1 người</option><option value={2}>từ 2 người</option></select></label>
              <label>Đi tối đa<select value={xa} onChange={(e) => setXa(Number(e.target.value))}>{XA.map(([k, ten]) => <option key={k} value={k}>{ten}</option>)}</select></label></div>
          </header>
          {!gy.length && <p className="chx-khong">Trong phạm vi này không còn nước nào đáng đi. Có thể tăng quãng đường hoặc chọn khu vực khác.</p>}
          <ol>{gy.slice(0, het ? 12 : 4).map((g) => (
            <li key={g.nv}>
              <div><p><b>{g.aTen}</b><Mui /><b>{g.bTen}</b><small>{km(g.km)}</small></p>
                <p className="vi">{g.aTen}: {fmt(g.aN)} người, mỗi người bán {tienNgan(g.aDt / g.aN)} một ngày. {g.bTen}: {g.bN ? `${fmt(g.bN)} người, mỗi người bán ${tienNgan(g.bDt / g.bN)}` : `chưa có người, bán ${tienNgan(g.bDt)} một ngày`}.</p>
                <p className="ng">{g.p.ten}, {chucVu(g.p.chuc).toLowerCase()}{g.quen ? `, từng làm ở nơi đến ${fmt(g.quen)} ngày trong tháng` : ''}</p></div>
              <button type="button" onClick={() => dat([...nuoc, { nv: g.nv, tu: g.tu, den: g.den }])}>Đi nước này</button>
            </li>))}</ol>
          {gy.length > 4 && <button type="button" className="chx-them" onClick={() => setHet((v) => !v)}>{het ? 'Thu gọn' : `Xem đủ ${fmt(gy.length)} gợi ý`}</button>}
        </section>)}

      {D && (nuoc.length > 0 || khac.length > 0) && (
        <section className="chx-ds" aria-label="Các nước đã đi">
          <header><h2>{ngay <= homNay ? 'Kế hoạch và thực tế' : 'Đã xếp'} {fmt(nuoc.length)} người</h2><p>{ban ? 'Chưa lưu' : luuLuc ? `Đã lưu lúc ${new Date(new Date(luuLuc).getTime() + 7 * 36e5).toISOString().slice(11, 16)}` : ''}</p></header>
          <ol>{nuoc.map((x) => { const p = T.nv.get(x.nv), a = theo.get(x.tu), b = theo.get(x.den), th = ngay <= homNay ? thuc.get(x.nv) || [] : null, toi = th?.find(([c]) => c === x.den); return (
            <li key={x.nv}>
              <div><p><b>{tenNg(x.nv)}</b>{p ? <small>{chucVu(p.chuc)}</small> : null}</p><p className="vi">{tenCh(x.tu)}<Mui />{tenCh(x.den)}{a && b ? `, ${km(kmCach(a, b))}` : ''}</p>
                {th && <p className={'th ' + (toi ? 'tang' : 'giam')}>{toi ? `Đã tới lúc ${gioPhut(toi[1])}` : th.length ? `Đang ở ${tenNha(tenCh(th[0][0]))}` : 'Chưa chấm công'}</p>}</div>
              {!xemThoi && <button type="button" aria-label={'Bỏ, trả ' + tenNg(x.nv) + ' về chỗ cũ'} onClick={() => dat(nuoc.filter((y) => y.nv !== x.nv))}>Bỏ</button>}
            </li>); })}</ol>
          {khac.map((k) => <p key={k.nguoi} className="chx-khac">{k.ten} cũng có kế hoạch cho ngày này: {fmt(k.nuoc.length)} người. {!xemThoi && <button type="button" onClick={() => dat(k.nuoc)}>Lấy về xem</button>}</p>)}
        </section>)}

      {D && <>
        <section className="chs-dk chx-loc" aria-label="Lọc">
          <input className="chs-tim" type="search" placeholder="Tìm cửa hàng, tên người" value={tim} onChange={(e) => setTim(e.target.value)} aria-label="Tìm cửa hàng hoặc tên người" />
          <div className="chs-loc" role="group" aria-label="Lọc nhanh">{[['thieu', 'Thiếu người', tong.thieu], ['du', 'Dư người', tong.du], ['doi', 'Có thay đổi', S.filter((x) => x.lech || x.toi.length).length]].map(([k, ten, n]) => <button key={k} type="button" className={loc === k ? 'on' : ''} aria-pressed={loc === k} disabled={!n && loc !== k} onClick={() => setLoc(loc === k ? '' : k)}>{ten}<b>{fmt(n)}</b></button>)}</div>
        </section>
        <section className={'chs-pho' + (cam ? ' cam' : '')} aria-label="Bàn xếp người">
          <div className="chs-chu"><div>{['thieu', 'du', 'vua', 'on', 'doi'].map((k) => <span key={k}><i style={{ background: TT[k].mau }} />{TT[k].ten}</span>)}</div></div>
          {nhom.map((g) => (
            <div key={g.k} className="chs-khu"><header><h2 className="kv" style={{ '--m': KV_MAU[g.k] }}>{KV_TEN[g.k]}</h2><p>Mức chung: mỗi người bán {tienNgan(T.muc[g.k])} một ngày</p></header>
              <div className="chs-luoi">{g.ds.map((x) => { const d = cam ? cach(x) : null; return (
                <button key={x.ma} type="button" className={'chs-o m' + mucDen(x.tong) + (cam && x.ma === camX?.ma ? ' nguon' : '') + (cam && d > xa && x.ma !== camX?.ma ? ' mo' : '') + (mo === x.ma ? ' dang' : '')} onClick={() => cham(x.ma)} disabled={xemThoi && !x.tong}
                  aria-label={`${x.ten}: ${x.tong} người, ${TT[x.mau].ten.toLowerCase()}${d != null ? ', cách ' + km(d) : ''}`}>
                  <span className="chs-hinh"><HinhNha n={x.tong} muc={mucDen(x.tong)} mau={TT[x.mau].mau} co={x.doi > 0} />{x.lech !== 0 && <i className={'chs-lech ' + (x.lech > 0 ? 'tang' : 'giam')}>{x.lech > 0 ? '+' : '−'}{Math.abs(x.lech)}</i>}</span>
                  <b>{x.ten}</b><small>{cam && x.ma !== camX?.ma ? km(d) : x.doi ? 'đội sale' : x.n ? tienNgan(x.suc) + '/người' : tienNgan(x.dt)}</small>
                </button>); })}</div>
            </div>))}
          {!nhom.length && <p className="chs-trong">Không có cửa hàng nào khớp.</p>}
          <p className="chs-ghi">Số trong ô vuông là số người có chấm công ngày {ddmm(goc)}, đã tính các nước vừa đi. Doanh thu là trung bình một ngày của tuần trước ({ddmm(D.tuan_tu)} đến {ddmm(D.tuan_den)}), chỉ tính bán tại cửa hàng. Mỗi người bán từ 1,6 lần mức chung khu vực là thiếu người, dưới 0,55 lần là dư người. Khoảng cách tính theo đường thẳng. Ứng dụng chưa có lịch nghỉ, nên xem lại ai nghỉ trước khi chốt. Kế hoạch này không tự đổi gì bên chấm công.</p>
        </section>
      </>}

      {D && !xemThoi && !mo && !cam && (nuoc.length > 0 || ban) && createPortal(
        <div className="chx-thanh"><span><b>{fmt(nuoc.length)} người</b> được chuyển{ban ? ', chưa lưu' : ', đã lưu'}</span>
          <button type="button" disabled={!nuoc.length} onClick={() => dat(nuoc.slice(0, -1))}>Lùi một nước</button><button type="button" disabled={!nuoc.length} onClick={saoChep}>Sao chép</button>
          <button type="button" className="chinh" disabled={!ban || dangLuu} onClick={luu}>{dangLuu ? 'Đang lưu…' : `Lưu cho ngày ${ddmm(ngay)}`}</button></div>, document.body)}
      {cam && createPortal(
        <div className="chx-thanh cam" role="status"><span>Đang chuyển <b>{cam.ten}</b> từ {camX?.ten}. Chạm vào cửa hàng muốn đưa tới.</span>
          {gan.length > 0 && <div className="gan"><em>Thiếu người, gần nhất</em>{gan.map(({ x, d }) => <button key={x.ma} type="button" onClick={() => di(cam, x.ma)}>{x.ten}<small>{km(d)}</small></button>)}</div>}
          <button type="button" className="bo" onClick={() => setCam(null)}>Đặt lại chỗ cũ</button></div>, document.body)}
      {mo && !cam && theo.get(mo) && <TamCh x={theo.get(mo)} nuoc={nuoc} xemThoi={xemThoi} tenCh={tenCh} nhac={(p) => { setMo(''); setCam(p); }} tra={(nv) => dat(nuoc.filter((y) => y.nv !== nv))} dong={() => setMo('')} />}
    </div>);
}
const Mui = () => <svg className="mui" viewBox="0 0 18 10" aria-hidden="true"><path d="M1 5h14M11 1l4.5 4L11 9" /></svg>;

// ===== người của một cửa hàng: chạm một người để nhấc lên =====
function TamCh({ x, nuoc, xemThoi, tenCh, nhac, tra, dong }) {
  const hop = useRef(null); useEffect(() => { hop.current?.focus(); }, []);
  const cac = x.o.length + x.toi.length, can = x.nen ? Math.max(1, Math.round(x.nen)) : null;
  const quen = (p) => Object.entries(p.noi || {}).filter(([c]) => c !== x.ma).sort((a, b) => b[1] - a[1])[0];
  return createPortal(
    <div className="chx-lop" onClick={(e) => { if (e.target === e.currentTarget) dong(); }}>
      <div className="chx-tam" role="dialog" aria-modal="true" aria-label={'Người của ' + x.ten} tabIndex={-1} ref={hop}>
        <header><div><h2>{x.ten}</h2><p>{x.doi ? `${fmt(x.n)} người cửa hàng, ${fmt(x.doi)} người đội sale` : <>{fmt(x.n)} người, bán trung bình {tienNgan(x.dt)} một ngày{can && !x.vuaDoi ? `. Theo mức chung khu vực thì cần khoảng ${fmt(can)} người` : ''}</>}.</p></div><button type="button" aria-label="Đóng" onClick={dong}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg></button></header>
        <p className="nhac">{xemThoi ? 'Kế hoạch của ngày đã qua, chỉ xem.' : cac ? 'Chạm một người để nhấc lên, rồi chạm cửa hàng muốn đưa tới.' : 'Cửa hàng không có người nào để chuyển.'}</p>
        <ul>
          {x.toi.map((p) => <li key={p.nv} className="moi"><button type="button" disabled={xemThoi} onClick={() => nhac(p)}><b>{p.ten}</b><small>{chucVu(p.chuc)}, vừa chuyển từ {tenCh(nuoc.find((y) => y.nv === p.nv)?.tu)}</small></button>{!xemThoi && <button type="button" className="tra" onClick={() => tra(p.nv)}>Trả về</button>}</li>)}
          {x.o.map((p) => { const k = quen(p); return <li key={p.nv}><button type="button" disabled={xemThoi} onClick={() => nhac(p)}><b>{p.ten}</b><small>{[chucVu(p.chuc), p.gio ? `mỗi ngày làm ${fmt(p.gio, 1)} giờ` : '', k ? `có làm ở ${tenCh(k[0])} ${fmt(k[1])} ngày` : ''].filter(Boolean).join(', ')}</small></button></li>; })}
        </ul>
        {!x.doi && x.vuaDoi && <p className="doi">Tuần trước có đội sale bán ở đây, nên chưa đủ căn cứ để nói dư người.</p>}
        {x.doi > 0 && <p className="doi">Người của đội sale do đội tự xếp nên không chuyển ở đây.</p>}
      </div>
    </div>, document.body);
}
