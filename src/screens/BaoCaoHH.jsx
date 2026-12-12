// ============================================================================
// NEW - 3.179.0: BÁO CÁO HÀNG HÓA 360° (SQL 319: fn_bc_cay / fn_bc_ban / fn_bc_ton / fn_bc_kh / fn_bc_sp — chỉ đọc)
//   Phạm vi: Toàn hệ thống › Cửa hàng (khu vực › cửa hàng) / Đội sale (đội) / Online (TikTok › nhóm ID › ID · Shopee · Website · Lazada · Fanpage…)
//            / Kho tổng — bấm 1 đơn vị trong bảng "So sánh đơn vị" để đi sâu, bấm đường dẫn để lùi lên.
//   3 chế độ: Hàng bán · Tồn kho · Bán + Tồn. Cấp sản phẩm: Mẫu / Mẫu + màu / Mã chi tiết. Mọi số kèm TRUNG BÌNH / NGÀY.
//   Quyền (máy chủ ép): Quản trị + Điều phối xem tất cả; cửa hàng chỉ xem cửa hàng mình.
//   Xuất: Báo cáo PDF khổ A4 (in giấy) + Dữ liệu Excel — đúng phạm vi, kỳ, ngành, cấp đang xem.
// ============================================================================
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { sb } from '../lib/supabase.js';
import { useApp } from '../App.jsx';
import { Sel, DateBox, isoVN } from '../lib/ui.jsx';
import { IcRefresh, IcSearch, IcAlert, IcClock } from '../lib/icons.jsx';
import NutXuat from '../lib/bao-cao/NutXuat.jsx';
import { CAP_TEN, CAP_GHI, NG_TEN, congNgay, nhanKy, soNgay } from './bchh/chung.jsx';
import Ban from './bchh/Ban.jsx';
import Ton from './bchh/Ton.jsx';
import KetHop from './bchh/KetHop.jsx';
import ChiTiet from './bchh/ChiTiet.jsx';
import { taoPdf, taoExcel } from './bchh/xuat.js';
import { goiBc, goiDai } from './bchh/goi.js';

const LS = 'ns_bchh_v2';
const docLs = () => { try { return JSON.parse(localStorage.getItem(LS)) || {}; } catch { return {}; } };
const CHE = [['ban', 'Hàng bán'], ['ton', 'Tồn kho'], ['kh', 'Bán + Tồn']];
const KY = [['hn', 'Hôm nay'], ['hq', 'Hôm qua'], ['7', '7 ngày qua'], ['30', '30 ngày qua'], ['tn', 'Tháng này'], ['tt', 'Tháng trước'], ['tc', 'Tùy chọn ngày']];
const SS = [['truoc', 'So với kỳ trước'], ['tuan', 'So với tuần trước'], ['thang', 'So với tháng trước'], ['nam', 'So với năm trước']];
const HAM = { ban: 'fn_bc_ban', ton: 'fn_bc_ton', kh: 'fn_bc_kh' };
const boNho = new Map();   // nhớ kết quả trong phiên: đổi qua lại không phải chờ; quá 3 phút thì cập nhật ngầm

function tinhKy(k, tu, den) {
  const nay = isoVN();
  if (k === 'hn') return [nay, nay];
  if (k === 'hq') { const d = congNgay(nay, -1); return [d, d]; }
  if (k === '7') return [congNgay(nay, -6), nay];
  if (k === '30') return [congNgay(nay, -29), nay];
  if (k === 'tn') return [nay.slice(0, 8) + '01', nay];
  if (k === 'tt') { const d = new Date(nay.slice(0, 8) + '01T00:00:00'); d.setDate(0); const c = isoVN(d); return [c.slice(0, 8) + '01', c]; }
  let a = tu || nay, b = den || nay;
  if (b > nay) b = nay;
  if (a > b) [a, b] = [b, a];
  return [a, b];
}

export default function BaoCaoHH() {
  const { user, baoToast } = useApp();
  const ls0 = useMemo(docLs, []);
  const laCH = user?.vai_tro === 'CH';
  const [cay, setCay] = useState(null);
  const [pv, setPv] = useState(laCH ? 'ch:' + (user?.ma_ch || '') : ls0.pv || 'all');
  const [che, setChe] = useState(ls0.che || 'ban');
  const [ky, setKy] = useState(ls0.ky || 'hq');
  const [tu, setTu] = useState(ls0.tu || congNgay(isoVN(), -6));
  const [den, setDen] = useState(ls0.den || isoVN());
  const [ss, setSs] = useState(ls0.ss || 'truoc');
  const [ng, setNg] = useState(ls0.ng || '');
  const [cap, setCap] = useState(ls0.cap || 'mm');
  const [kq, setKq] = useState(null);
  const [dang, setDang] = useState(false);
  const [loi, setLoi] = useState('');
  const [moPv, setMoPv] = useState(false);
  const [sp, setSp] = useState(null);          // mã đang xem chi tiết
  const lan = useRef(0);
  const [lam, setLam] = useState(false);       // NEW - 3.179.1: đang làm mới số bán phía máy chủ
  const [dai, setDai] = useState(false);       // NEW - 3.179.2: đang tính theo đường kỳ dài (> 3 giây)

  useEffect(() => { try { localStorage.setItem(LS, JSON.stringify({ pv: laCH ? undefined : pv, che, ky, tu, den, ss, ng, cap })); } catch { /* bỏ qua */ } },
    [pv, che, ky, tu, den, ss, ng, cap, laCH]);

  useEffect(() => {
    let huy = false;
    sb.rpc('fn_bc_cay', { p_token: user?.token }).then(({ data, error }) => { if (!huy && !error) setCay(data); });
    return () => { huy = true; };
  }, [user?.token]);

  const [kTu, kDen] = useMemo(() => tinhKy(ky, tu, den), [ky, tu, den]);
  const n = soNgay(kTu, kDen);
  const ssHop = ss === 'tuan' && n > 7 ? 'truoc' : ss === 'thang' && n > 31 ? 'truoc' : ss;
  // NEW - 3.180.0: Hàng bán luôn lấy đủ mọi ngành ở cấp mẫu + màu — màn hình tự tách mũ bảo hiểm / nón vải và tự gộp theo cấp
  const loc = useMemo(() => (che === 'ban' ? { pv, tu: kTu, den: kDen, ss: ssHop, ng: null, cap: 'mm' }
    : { pv, tu: kTu, den: kDen, ss: ssHop, ng: ng ? [ng] : null, cap }), [che, pv, kTu, kDen, ssHop, ng, cap]);
  const khoa = che + '|' + JSON.stringify(che === 'ton' ? { pv, ng, cap } : loc);

  const tai = async (moi = false, sauLam = false) => {
    const c = boNho.get(khoa);
    if (c && !moi) { setKq(c.kq); setLoi(''); if (Date.now() - c.luc < 3 * 60e3 && !(c.kq?.cho > 0)) return; }
    else if (!c) setKq(null);
    const l = ++lan.current;
    setDang(true);
    // NEW - 3.179.2: phạm vi rộng × kỳ > 60 ngày → đi thẳng đường kỳ dài; còn lại đi nhanh, quá 3 giây tự chuyển (không báo bận)
    const nang = che !== 'ton' && n > 60 && ['all', 'ch', 'ds', 'on', 'on:tt'].includes(pv);
    setDai(nang);
    const { data, error } = await goiBc(HAM[che], { p_token: user?.token, p_loc: loc },
      { dai: nang, khiDai: () => { if (l === lan.current) setDai(true); } });
    if (l !== lan.current) return;
    setDang(false); setDai(false);
    if (error) {
      if (error.code === 'PGRST202' || /could not find the function|does not exist/i.test(error.message || '')) { setLoi('Máy chủ chưa cập nhật phần Báo cáo hàng hóa — chờ chạy xong là xem được'); return; }
      setLoi(error.message || 'Không tải được báo cáo');
      return;
    }
    boNho.set(khoa, { kq: { ...data, _che: che }, luc: Date.now() });
    setKq({ ...data, _che: che }); setLoi('');
    // NEW - 3.179.1: còn ngày chưa kiểm số mới (cho > 0) → làm mới chạy nền (fn_bc_lam), xong thì tính lại 1 lần
    if (data?.cho > 0 && !sauLam && che !== 'ton') lamMoi(l);
  };
  // NEW - 3.179.1: làm mới bảng đệm phía máy chủ theo từng lượt ngắn (mỗi lượt ≤ ~1,5 giây), tối đa 6 lượt
  //   3.179.2: gọi đường kỳ dài (máy chủ tự lặp tới hết ngày cũ, ~25 giây / lần); lỗi mạng thì lùi về gọi thường từng lượt
  const lamMoi = async (l) => {
    setLam(true);
    let nap = 0, con = 1, dai = true;
    for (let i = 0; i < 8 && con > 0; i++) {
      const args = { p_token: user?.token, p_loc: { ...loc, che } };
      let { data, error } = dai ? await goiDai('fn_bc_lam', args) : await sb.rpc('fn_bc_lam', args);
      if (error && dai) { dai = false; ({ data, error } = await sb.rpc('fn_bc_lam', args)); }
      if (l !== lan.current) return;
      if (error) break;
      if (data?.cho === -1) { await new Promise((r) => setTimeout(r, 2000)); continue; }   // người khác đang làm mới — chờ chút
      nap += data?.nap || 0; con = data?.cho || 0;
    }
    if (l !== lan.current) return;
    setLam(false);
    if (nap > 0) tai(true, true);
    else setKq((k) => (k ? { ...k, cho: con } : k));
  };
  useEffect(() => { setLam(false); tai(false); }, [khoa]);   // eslint-disable-line react-hooks/exhaustive-deps

  const kqDung = kq && kq._che === che ? kq : null;
  const P = kqDung?.pv;
  const duong = P?.duong || [];
  const L = kqDung?.L;
  const chonPv = (k) => { if (laCH) return; setPv(k); setMoPv(false); setSp(null); };
  const moSp = (k, c) => setSp({ k, cap: c || cap });   // NEW - 3.180.0: mở chi tiết đúng cấp (mẫu / mẫu + màu / mã)
  // NEW - 3.180.0: 4 nhóm phạm vi lớn + đối tượng cụ thể bên trong
  const nhomPv = pv === 'all' ? 'all' : pv.split(':')[0];
  const NHOM = [['all', 'Toàn hệ thống', 'cửa hàng + đội sale + online'], ['ch', 'Hệ thống cửa hàng', cay ? `${(cay.kv || []).reduce((a, [, x]) => a + x.filter((r) => r[2]).length, 0)} cửa hàng` : 'tất cả cửa hàng'],
    ['ds', 'Đội Sale', cay ? `${(cay.doi || []).filter((r) => r[2]).length} đội` : 'tất cả đội'], ['on', 'Online', 'TikTok · Shopee · Website · Lazada · Fanpage'],
    ...(che === 'ton' || nhomPv === 'kho' ? [['kho', 'Kho tổng', 'chỉ xem tồn']] : [])];
  const nhanh = !cay ? [] : nhomPv === 'ch' ? (cay.kv || []).map(([kv]) => ['ch:kv:' + kv, kv.replace(/^Khu vực\s+/, '')])
    : nhomPv === 'ds' ? [['ds:ch', 'Theo cửa hàng sale'], ...(cay.doi || []).filter((r) => r[2]).map((r) => ['ds:' + r[0], r[1]])]   // NEW - 3.193.0
    : nhomPv === 'on' ? [['on:tt', 'TikTok Shop'], ['on:nh:42', 'Shopee'], ['on:nh:10', 'Website'], ['on:nh:41', 'Lazada'], ['on:nh:web', 'Fanpage · Zalo · Tổng đài']]
    : nhomPv === 'kho' ? (cay.kho || []).map((r) => ['kho:' + r[0], r[1]]) : [];
  const tenTatCa = { ch: 'Tất cả cửa hàng', ds: 'Tất cả đội', on: 'Tất cả kênh', kho: 'Tất cả kho' }[nhomPv];
  // NEW - 3.194.0: chọn đội → chọn tiếp cửa hàng sale đội đã đứng bán (cay.dst = [đội, mã CH, tên CH, số cái, ngày cuối]); chọn 1 cửa hàng sale → chọn đội
  const mPv = pv.split(':');
  const doiChon = nhomPv === 'ds' && mPv[1] && mPv[1] !== 'ch' ? mPv[1] : null;
  const chSale = nhomPv === 'ds' && mPv[1] === 'ch' && mPv[2] ? mPv.slice(2).join(':') : null;
  const tenDoi = Object.fromEntries((cay?.doi || []).map((r) => [r[0], r[1]]));
  const dsDoiCh = doiChon ? (cay?.dst || []).filter((r) => r[0] === doiChon) : [];
  const dsChDoi = chSale ? (cay?.dst || []).filter((r) => r[1] === chSale) : [];
  const soVN = (v) => Number(v || 0).toLocaleString('vi');
  const ddmmVN = (s) => (s ? String(s).slice(8, 10) + '/' + String(s).slice(5, 7) : '');
  const duoi = duong.filter(([k]) => k !== 'all' && k !== nhomPv && !nhanh.some(([q]) => q === k));   // phần phạm vi sâu hơn các nút nhanh

  // xuất PDF / Excel theo đúng màn đang xem
  const meta = () => ({ nguoi: user?.ten, che, cap: che === 'ban' ? 'mm' : cap, ng: che === 'ban' ? '' : ng, ky: L ? nhanKy(L.tu, L.den) : nhanKy(kTu, kDen),
    ssTen: L && che !== 'ton' && kqDung?.co0 !== false ? `${(SS.find((x) => x[0] === L.ss) || SS[0])[1].replace('So với ', '')} (${nhanKy(L.tu0, L.den0)})` : '' });
  const taoBaoCao = async (bao) => { bao('Đang dựng báo cáo PDF…'); return taoPdf(kqDung, meta(), cay); };
  const taoDuLieu = async (bao) => { bao('Đang dựng file Excel…'); return taoExcel(kqDung, meta()); };

  const nTb = L?.nd || n;
  return (
    <div className="dbc bh">
      {/* ===== đầu: tên + phạm vi (đường dẫn) ===== */}
      <div className="bh-dau">
        <div className="bh-ten">
          <h1>Báo cáo hàng hóa</h1>
          <p className="bh-mo-ta">Bán gì · thuộc nhóm nào · mức giá nào · mẫu và màu nào chạy · đơn vị nào bán tốt</p>
        </div>
        <div className="bh-pv-nut">
          <div className="tss-seg bh-che" role="tablist" aria-label="Chế độ báo cáo">
            {CHE.map(([k, t]) => <button key={k} role="tab" aria-selected={che === k} className={che === k ? 'on' : ''} onClick={() => setChe(k)}>{t}</button>)}
          </div>
        </div>
      </div>

      {/* ===== NEW - 3.180.0: phạm vi — 4 nhóm lớn + đối tượng cụ thể ===== */}
      {laCH ? <div className="bh-pvc"><span className="bh-pvc-nhan">Cửa hàng</span><b className="bh-pvc-o on">{cay?.ten_ch || P?.ten || pv}</b></div> : (<>
        <div className="bh-pvt" role="tablist" aria-label="Nhóm đối tượng báo cáo">
          {NHOM.map(([k, t, phu]) => (
            <button key={k} role="tab" aria-selected={nhomPv === k} className={'bh-pvt-o' + (nhomPv === k ? ' on' : '') + (nhomPv === k && pv !== k ? ' con' : '')} onClick={() => chonPv(k)}>
              <b>{t}</b><small>{phu}</small></button>))}
        </div>
        {nhomPv !== 'all' && (
          <div className="bh-pvc">
            <span className="bh-pvc-nhan">Đối tượng</span>
            <div className="bh-pvc-ds">
              <button className={'bh-pvc-o' + (pv === nhomPv ? ' on' : '')} onClick={() => chonPv(nhomPv)}>{tenTatCa}</button>
              {nhanh.map(([k, t]) => <button key={k} className={'bh-pvc-o' + (pv === k ? ' on' : duong.some(([q]) => q === k) ? ' cha' : '')} onClick={() => chonPv(k)}>{t}</button>)}
              {duoi.map(([k, t], i) => <button key={k} className={'bh-pvc-o sau' + (k === pv ? ' on' : ' cha')} onClick={() => chonPv(k)}>{i === 0 && nhanh.length ? '› ' : ''}{t}</button>)}
            </div>
            <button className="btn btn-ai bh-chon" onClick={() => setMoPv(true)}><IcSearch /> {nhomPv === 'ch' ? 'Chọn cửa hàng' : nhomPv === 'ds' ? 'Tìm đội / cửa hàng sale' : nhomPv === 'on' ? 'Chọn ID / kênh' : 'Chọn kho'}</button>
          </div>)}
        {doiChon && dsDoiCh.length > 0 && (
          <div className="bh-pvc doi-ch">
            <span className="bh-pvc-nhan">Cửa hàng sale của {tenDoi[doiChon] || doiChon}</span>
            <div className="bh-pvc-ds">
              <button className={'bh-pvc-o' + (pv === 'ds:' + doiChon ? ' on' : '')} onClick={() => chonPv('ds:' + doiChon)}>Mọi cửa hàng</button>
              {dsDoiCh.map((r) => (
                <button key={r[1]} className={'bh-pvc-o' + (pv === `ds:${doiChon}:${r[1]}` ? ' on' : '')} onClick={() => chonPv(`ds:${doiChon}:${r[1]}`)}
                  title={`${soVN(r[3])} cái trong 120 ngày · bán lần cuối ${ddmmVN(r[4])}`}>{r[2]}<small>đến {ddmmVN(r[4])}</small></button>))}
            </div>
          </div>)}
        {chSale && dsChDoi.length > 0 && (
          <div className="bh-pvc doi-ch">
            <span className="bh-pvc-nhan">Các đội đã đứng bán</span>
            <div className="bh-pvc-ds">
              <button className={'bh-pvc-o' + (pv === 'ds:ch:' + chSale ? ' on' : '')} onClick={() => chonPv('ds:ch:' + chSale)}>Mọi đội</button>
              {dsChDoi.map((r) => (
                <button key={r[0]} className={'bh-pvc-o' + (pv === `ds:${r[0]}:${chSale}` ? ' on' : '')} onClick={() => chonPv(`ds:${r[0]}:${chSale}`)}
                  title={`${soVN(r[3])} cái trong 120 ngày · bán lần cuối ${ddmmVN(r[4])}`}>{tenDoi[r[0]] || r[0]}<small>{soVN(r[3])}</small></button>))}
            </div>
          </div>)}
      </>)}

      {/* ===== hàng công cụ (1 hàng): kỳ · so với · ngành · cấp sản phẩm · làm mới · xuất ===== */}
      <div className="dbc-cu bh-cu">
        {che !== 'ton' && (<>
          <div className="dbc-ky">
            <button className="dbc-mui" onClick={() => { setTu(congNgay(kTu, -n)); setDen(congNgay(kDen, -n)); setKy('tc'); }} aria-label="Kỳ trước" title="Lùi 1 kỳ">‹</button>
            <div className="dbc-sel bh-sel-ky"><Sel value={ky} onChange={(k) => { if (k === 'tc') { setTu(kTu); setDen(kDen); } setKy(k); }}
              options={KY.map(([v, label]) => ({ value: v, label }))} /></div>
            {ky === 'tc' && (<><DateBox label="Từ" value={tu} onChange={(v) => v && setTu(v)} /><DateBox label="Đến" value={den} onChange={(v) => v && setDen(v)} /></>)}
            <button className="dbc-mui" onClick={() => { setTu(congNgay(kTu, n)); setDen(congNgay(kDen, n)); setKy('tc'); }} disabled={kDen >= isoVN()} aria-label="Kỳ sau" title="Tới 1 kỳ">›</button>
          </div>
          {che === 'ban' && <div className="dbc-sel bh-sel-ss"><Sel value={ssHop} onChange={setSs} options={SS.map(([v, label]) => ({ value: v, label,
            disabled: (v === 'tuan' && n > 7) || (v === 'thang' && n > 31) }))} /></div>}
        </>)}
        {che !== 'ban' && <div className="dbc-sel bh-sel-ng"><Sel value={ng} onChange={setNg} options={[{ value: '', label: 'Mọi ngành' }, ...Object.entries(NG_TEN).map(([v, label]) => ({ value: v, label }))]} /></div>}
        {che !== 'ban' && <div className="dbc-sel bh-sel-cap" title={CAP_GHI[cap]}><Sel value={cap} onChange={setCap} options={Object.entries(CAP_TEN).map(([v, label]) => ({ value: v, label: 'Theo ' + label.toLowerCase() }))} /></div>}
        <button className="odn-nut-phu dbc-lm" onClick={() => tai(true)} disabled={dang} title="Tính lại từ số mới nhất"><IcRefresh /> {dang ? 'Đang tính…' : 'Làm mới'}</button>
        <NutXuat sanSang={!!kqDung && !kqDung.khong_ban} taoBaoCao={taoBaoCao} taoDuLieu={taoDuLieu}
          ghiChu="Báo cáo PDF khổ A4 dọc để in · Excel đủ số liệu đang xem" />
      </div>

      {/* ===== dòng mô tả kỳ ===== */}
      <div className="dbc-mo">
        <b>{P?.ten || '…'}</b>
        {che !== 'ton' && <span>· {nhanKy(kTu, kDen)} ({n} ngày)</span>}
        {che === 'ban' && L && (kqDung?.co0 ? <span>· so với {nhanKy(L.tu0, L.den0)}{L.moc ? ' (tính tới cùng giờ)' : ''}</span>
          : <span>· kỳ so sánh rơi vào lúc chưa có số liệu — không so</span>)}
        {che !== 'ton' && <span>· TB/ngày tính trên <b>{nTb}</b> ngày{kDen === isoVN() ? ' (hôm nay đang bán dở)' : ''}</span>}
        {che !== 'ban' && kqDung?.luc && <span><IcClock /> tồn lúc {new Date(kqDung.luc).toLocaleString('vi', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })}</span>}
        {che === 'ban' && kqDung?.tang > 0 && <span title="Túi giấy, túi vải, bao… phát kèm giá 0đ — không tính vào số bán">· túi / bao bì tặng kèm {Number(kqDung.tang).toLocaleString('vi')} cái (không tính)</span>}
        {che !== 'ton' && (lam || kqDung?.cho > 0) && <span className="dbc-dang">· đang lấy số mới nhất… tự cập nhật</span>}
        {che !== 'ton' && !lam && !(kqDung?.cho > 0) && kqDung?.kt && kDen === isoVN() && <span><IcClock /> số bán tới {new Date(kqDung.kt).toLocaleTimeString('vi', { hour: '2-digit', minute: '2-digit' })}</span>}
        {dang && kqDung && <span className="dbc-dang">· {dai ? 'kỳ dài — máy chủ đang tính kỹ (10–30 giây)…' : 'đang cập nhật…'}</span>}
      </div>

      {loi && <div className="odn-bao do"><IcAlert /> {loi} <button onClick={() => tai(true)}>Thử lại</button></div>}

      {!kqDung ? <div className="odn-bang-khung"><div className="odn-trong">{dang ? (dai ? 'Kỳ dài — máy chủ đang tính kỹ, có thể mất 10–30 giây…' : 'Đang tính báo cáo…') : loi ? 'Chưa tải được' : 'Chưa có số liệu'}</div></div>
        : kqDung.khong_ban ? (
          <div className="odn-bang-khung"><div className="odn-trong">Kho tổng không bán hàng — chuyển sang <button className="tts-link" onClick={() => setChe('ton')}>Tồn kho</button> để xem.</div></div>)
        : che === 'ban' ? <Ban d={kqDung} n={nTb} cay={cay} chonPv={laCH ? null : chonPv} moSp={moSp} ssTen={(SS.find((x) => x[0] === L?.ss) || SS[0])[1].replace('So với ', '')} />
        : che === 'ton' ? <Ton d={kqDung} cap={cap} chonPv={laCH ? null : chonPv} moSp={moSp} />
        : <KetHop d={kqDung} n={nTb} cap={cap} chonPv={laCH ? null : chonPv} moSp={moSp} />}

      {moPv && cay && createPortal(<ChonPhamVi cay={cay} pv={pv} moNhom={nhomPv === 'all' ? 'ch' : nhomPv} onChon={chonPv} onDong={() => setMoPv(false)} />, document.body)}
      {sp && createPortal(<ChiTiet token={user?.token} loc={{ ...loc, cap: sp.cap, ...(che === 'ton' ? { tu: kTu, den: kDen } : {}) }} k={sp.k} cap={sp.cap} tenPv={P?.ten}
        onDong={() => setSp(null)} chonPv={laCH ? null : (k) => { setSp(null); chonPv(k); }} baoToast={baoToast} />, document.body)}
    </div>
  );
}

/* ================= HỘP CHỌN PHẠM VI ================= */
const boDau = (x) => String(x ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
const TT_NHOM = [['KENH', 'Kênh công ty'], ['CH', 'ID cửa hàng'], ['DOISALE', 'ID đội sale'], ['KOL', 'Nhà sáng tạo ngoài'], ['KHAC', 'ID khác']];

function ChonPhamVi({ cay, pv, moNhom, onChon, onDong }) {
  const [nhom, setNhom] = useState(() => moNhom || (pv.startsWith('ch') ? 'ch' : pv.startsWith('ds') ? 'ds' : pv.startsWith('on') ? 'on' : pv.startsWith('kho') ? 'kho' : 'ch'));
  const [q, setQ] = useState('');
  useEffect(() => {
    const h = (e) => { if (e.key === 'Escape') onDong(); };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  }, [onDong]);
  const tim = boDau(q.trim());
  const khop = (...s) => !tim || s.some((x) => boDau(x).includes(tim));
  const Muc = ({ k, ten, phu, cap: c = 0, tat }) => (
    <button className={'bh-pv-muc c' + c + (pv === k ? ' on' : '') + (tat ? ' tat' : '')} onClick={() => onChon(k)}>
      <span>{ten}</span>{phu && <small>{phu}</small>}
    </button>);
  const ds = [];
  if (nhom === 'ch' || tim) {
    if (!tim) ds.push(<Muc key="ch" k="ch" ten="Tất cả cửa hàng" phu={`${(cay.kv || []).reduce((a, [, x]) => a + x.length, 0)} cửa hàng`} />);
    (cay.kv || []).forEach(([kv, chs]) => {
      const con = chs.filter(([m, t]) => khop(m, t, kv));
      if (!con.length && !khop(kv)) return;
      ds.push(<Muc key={'kv' + kv} k={'ch:kv:' + kv} ten={kv.replace(/^Khu vực\s+/, 'Khu vực ')} phu={`${chs.length} cửa hàng`} cap={1} />);
      (tim ? con : chs).forEach(([m, t, hd]) => ds.push(<Muc key={m} k={'ch:' + m} ten={t} phu={m + (hd ? '' : ' · ngừng')} cap={2} tat={!hd} />));
    });
  }
  if (nhom === 'ds' || tim) {
    if (!tim) ds.push(<Muc key="ds" k="ds" ten="Tất cả đội sale" phu={`${(cay.doi || []).length} đội`} />);
    (cay.doi || []).forEach(([m, t, hd]) => {   // NEW - 3.194.0: dưới mỗi đội là các cửa hàng sale đội đã đứng bán
      const chs = (cay.dst || []).filter((r) => r[0] === m);
      const doiKhop = khop(m, t), chKhop = chs.filter((r) => khop(r[1], r[2]));
      if (!doiKhop && !chKhop.length) return;
      ds.push(<Muc key={m} k={'ds:' + m} ten={t} phu={m + (hd ? '' : ' · ngừng') + (chs.length ? ` · ${chs.length} cửa hàng sale` : '')} cap={1} tat={!hd} />);
      (tim && !doiKhop ? chKhop : chs).forEach((r) => ds.push(<Muc key={m + r[1]} k={`ds:${m}:${r[1]}`} ten={r[2]}
        phu={`${Number(r[3]).toLocaleString('vi')} cái · bán lần cuối ${String(r[4] || '').slice(8, 10)}/${String(r[4] || '').slice(5, 7)}`} cap={2} />));
    });
    // NEW - 3.193.0: đội sale theo cửa hàng sale (cột K "TÊN ĐỘI" của file bán = cửa hàng nơi đội đứng sale)
    const dsc = (cay.dsc || []).filter(([m, t]) => khop(m, t));
    if (!tim || dsc.length) ds.push(<Muc key="dsch" k="ds:ch" ten="Theo cửa hàng sale" phu={`${(cay.dsc || []).length} cửa hàng có đội đứng bán · 120 ngày`} />);
    dsc.forEach(([m, t, sl]) => ds.push(<Muc key={'dsc' + m} k={'ds:ch:' + m} ten={t} phu={`${String(m).startsWith('?') ? 'tên chưa khớp danh sách cửa hàng' : m} · ${Number(sl).toLocaleString('vi')} cái / 120 ngày`} cap={1} />));
  }
  if (nhom === 'on' || tim) {
    if (!tim) {
      ds.push(<Muc key="on" k="on" ten="Tất cả online" phu="TikTok + Shopee + Website + Lazada + Fanpage…" />);
      ds.push(<Muc key="tt" k="on:tt" ten="TikTok Shop" phu="mọi ID" cap={1} />);
    }
    TT_NHOM.forEach(([g, t]) => {
      const ids = (cay.tt || []).filter((r) => r[0] === 'tt:' + g && khop(r[1], r[2]));
      if (!tim) ds.push(<Muc key={'tt' + g} k={'on:tt:' + g} ten={t} phu={`${(cay.tt || []).filter((r) => r[0] === 'tt:' + g).length} ID có bán 60 ngày`} cap={2} />);
      ids.slice(0, tim ? 30 : 12).forEach((r) => ds.push(<Muc key={r[0] + r[1]} k={`on:tt:${g}:${r[1] || '_'}`} ten={r[2]} phu={`${Number(r[3]).toLocaleString('vi')} cái / 60 ngày`} cap={3} />));
    });
    if (!tim) {
      ds.push(<Muc key="sp" k="on:nh:42" ten="Shopee" cap={1} />);
      ds.push(<Muc key="web" k="on:nh:10" ten="Website" cap={1} />);
      ds.push(<Muc key="laz" k="on:nh:41" ten="Lazada" cap={1} />);
      ds.push(<Muc key="fp" k="on:nh:web" ten="Fanpage · Zalo · Tổng đài" cap={1} />);
    }
    (cay.nhw || []).filter((r) => khop(r[1])).forEach((r) => ds.push(<Muc key={'w' + r[0]} k={'on:nh:web:' + r[0]} ten={r[1]} phu={`${Number(r[2]).toLocaleString('vi')} cái / 60 ngày`} cap={2} />));
  }
  if (nhom === 'kho' || tim) {
    if (!tim) ds.push(<Muc key="kho" k="kho" ten="Tất cả kho tổng" phu="chỉ xem tồn" />);
    (cay.kho || []).filter(([m, t]) => khop(m, t)).forEach(([m, t]) => ds.push(<Muc key={m} k={'kho:' + m} ten={t} phu={m} cap={1} />));
  }
  return (
    <div className="modal-nen" onClick={onDong}>
      <div className="modal-hop bh-pv" role="dialog" aria-label="Chọn phạm vi báo cáo" onClick={(e) => e.stopPropagation()}>
        <div className="modal-dau"><b>Chọn phạm vi báo cáo</b><button className="modal-x" onClick={onDong} aria-label="Đóng">✕</button></div>
        <div className="bh-pv-than">
          <div className="bh-pv-trai">
            <button className={'bh-pv-goc' + (pv === 'all' ? ' on' : '')} onClick={() => onChon('all')}>Toàn hệ thống<small>cửa hàng + đội sale + online + kho</small></button>
            {[['ch', 'Cửa hàng'], ['ds', 'Đội sale'], ['on', 'Online'], ['kho', 'Kho tổng']].map(([k, t]) => (
              <button key={k} className={'bh-pv-nhom' + (nhom === k && !tim ? ' on' : '')} onClick={() => { setNhom(k); setQ(''); }}>{t}</button>))}
          </div>
          <div className="bh-pv-phai">
            <label className="odn-tim"><IcSearch /><input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm cửa hàng, đội, ID TikTok, kho…" /></label>
            <div className="bh-pv-ds">{ds.length ? ds : <div className="odn-trong">Không thấy đơn vị nào khớp "{q}"</div>}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

