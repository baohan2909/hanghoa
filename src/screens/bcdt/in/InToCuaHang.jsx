// NEW: IN TỜ CỬA HÀNG — mỗi cửa hàng một tờ A4 hai mặt để kẹp vào bảng doanh thu; chọn một khu vực là in được cả khu.
// Máy chủ (Edge bc-to-ch) lấy số, vẽ một tệp PDF chung rồi trả link 10 phút; hộp này tải sẵn tệp về bộ nhớ để bấm là in hoặc gửi được ngay (iPhone chỉ cho chia sẻ ngay lúc chạm).
// Dùng ở: Phân tích khu vực, Báo cáo doanh thu & hàng hóa, hồ sơ cửa hàng trong ngày. Quyền khu vực do máy chủ kiểm.
// Props: user, kv (khu vực đang xem; '' hoặc 'TAT' = chưa chọn), kvDs [{ma, ten, so_ch}], ma + tenCh (chỉ in đúng một cửa hàng), homNay, baoToast(chu), dong().
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { SUPABASE_URL, SUPABASE_ANON } from '../../../config.js';
import { DateBox } from '../../../lib/ui.jsx';
import { IcIn, IcDown } from '../../../lib/icons.jsx';
import { tenGon, useHep } from '../../pthcm/chung.js';
import { fmt, congNgay, isoNgay, ngayVN, ddmm, useTaiPt, KV_TEN, KV_THU_TU } from '../chung.js';
import { laIos, laChromeMay, taiVe, inThang } from './moTep.js';
import './in.css';
import './inToCuaHang.css';

const LS = 'ns_in_tch', SO_NGAY = [7, 14, 30, 60], TOI_DA = 60, LINK_SONG = 9.5 * 60e3;   // link máy chủ ký 10 phút
const docN = () => { try { const n = Number(JSON.parse(localStorage.getItem(LS) || '{}')?.n); return SO_NGAY.includes(n) ? n : 30; } catch { return 30; } };
const boDau = (x) => String(x ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();
const TRONG = { buoc: '' };   // '' chưa tạo · 'lam' máy chủ đang làm · 'tai' đang tải tệp về · 'xong' · 'loi'

async function goiTo(than, signal) {
  const r = await fetch(SUPABASE_URL + '/functions/v1/bc-to-ch', { method: 'POST', signal, headers: { apikey: SUPABASE_ANON, 'Content-Type': 'application/json' }, body: JSON.stringify(than) });
  const j = await r.json().catch(() => ({}));
  if (r.ok && j.ok) return j;
  throw new Error(j.loi || (r.status === 546 || r.status === 504 ? 'Máy chủ chưa vẽ kịp số tờ này. Chọn ít cửa hàng hơn rồi thử lại.' : 'Máy chủ chưa tạo được tệp, thử lại sau ít phút.'));
}
const loiChu = (e) => (e instanceof TypeError ? 'Mất kết nối khi đang tạo tệp. Kiểm tra mạng rồi thử lại.' : e?.message || String(e));

export default function InToCuaHang({ user, kv: kvDau = '', kvDs = [], ma = '', tenCh = '', homNay = isoNgay(), baoToast = () => {}, dong }) {
  const hep = useHep(), mayTay = hep || laIos(), homQua = congNgay(homNay, -1);
  const dsKv = useMemo(() => KV_THU_TU.map((k) => kvDs.find((x) => x.ma === k)).filter(Boolean), [kvDs]);
  const [kv, setKv] = useState(() => (ma || dsKv.some((k) => k.ma === kvDau) ? kvDau : dsKv.length === 1 ? dsKv[0].ma : ''));
  const [n, setN] = useState(docN), [den, setDen] = useState(homQua);
  const [tung, setTung] = useState(false), [chon, setChon] = useState(() => new Set()), [tim, setTim] = useState(''), [lan, setLan] = useState(0);   // tung: chỉ in vài cửa hàng
  const [tep, setTep] = useState(TRONG), [giay, setGiay] = useState(0), [hetHan, setHetHan] = useState(false);
  const chay = useRef(null), daLam = useRef(null), url = useRef(''), hop = useRef(null);
  useEffect(() => { try { localStorage.setItem(LS, JSON.stringify({ n })); } catch { /* bỏ qua */ } }, [n]);
  useEffect(() => { const f = (e) => { if (e.key === 'Escape') dong(); }; window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, [dong]);
  useEffect(() => { const truoc = document.activeElement; hop.current?.focus({ preventScroll: true }); return () => truoc?.focus?.({ preventScroll: true }); }, []);

  const ds = useTaiPt(!ma && !!kv, 'fn_pt_ch_ds', { p_token: user.token, p_kv: kv }, kv + '|' + lan);
  const dsCh = useMemo(() => (!ma && kv && ds.d?.kv === kv ? ds.d.ds || [] : null), [ma, kv, ds.d]);
  const hien = useMemo(() => { const t = boDau(tim).trim(); return (dsCh || []).filter((c) => !t || boDau(c.ten + ' ' + c.ma).includes(t)); }, [dsCh, tim]);
  const tatCa = !tung || (!!dsCh?.length && chon.size === dsCh.length);
  const soTo = ma ? 1 : !kv ? 0 : tatCa ? dsCh?.length ?? (Number(dsKv.find((k) => k.ma === kv)?.so_ch) || 0) : chon.size;
  const thieu = !kv ? 'Chọn một khu vực để in' : !tatCa && !ma && !chon.size ? 'Chọn ít nhất một cửa hàng' : !tatCa && !ma && chon.size > TOI_DA ? `Chỉ chọn lẻ được tối đa ${TOI_DA} cửa hàng một lần` : dsCh && !dsCh.length ? 'Khu vực này chưa có cửa hàng nào' : '';
  const chGui = ma ? [ma] : tatCa ? null : [...chon].sort();
  const khoa = JSON.stringify([kv, den, n, chGui]);

  // đổi lựa chọn (hoặc đóng hộp): dừng việc đang chạy, bỏ tệp cũ
  useEffect(() => () => { chay.current?.abort(); chay.current = null; daLam.current = null; const u = url.current; url.current = ''; if (u) setTimeout(() => URL.revokeObjectURL(u), 4000); setTep(TRONG); }, [khoa]);
  const dang = tep.buoc === 'lam' || tep.buoc === 'tai', xong = tep.buoc === 'xong';
  useEffect(() => { if (!dang) return undefined; setGiay(0); const h = setInterval(() => setGiay((x) => x + 1), 1000); return () => clearInterval(h); }, [dang]);
  useEffect(() => { setHetHan(false); if (!xong) return undefined; const h = setTimeout(() => setHetHan(true), Math.max(0, tep.luc + LINK_SONG - Date.now())); return () => clearTimeout(h); }, [xong, tep.luc]);

  const tao = async () => {
    if (thieu || dang) return;
    const huy = new AbortController(); chay.current = huy;
    try {
      // lần trước máy chủ đã vẽ xong mà tải về bị đứt: chỉ tải lại, không bắt máy chủ làm lại
      let j = daLam.current && Date.now() - daLam.current.luc < LINK_SONG ? daLam.current : null;
      if (!j) { setTep({ buoc: 'lam' }); j = { ...await goiTo({ token: user.token, kv, den, n, ch: chGui }, huy.signal), luc: Date.now() }; if (huy.signal.aborted) return; daLam.current = j; }
      setTep({ buoc: 'tai' });
      const r = await fetch(j.xem, { signal: huy.signal }); if (!r.ok) { daLam.current = null; throw new Error('Tệp đã vẽ xong nhưng chưa tải về được. Bấm thử lại.'); }
      const b = await r.blob(); if (huy.signal.aborted) return;
      const f = new File([b], j.ten || 'To cua hang.pdf', { type: 'application/pdf' });
      url.current = URL.createObjectURL(f);
      setTep({ buoc: 'xong', tep: f, url: url.current, link: j.xem, trang: Number(j.trang) || 0, so: Number(j.so_ch) || soTo, luc: j.luc });
    } catch (e) { if (!huy.signal.aborted) setTep({ buoc: 'loi', loi: loiChu(e) }); }
  };
  const luu = async () => {
    if (mayTay && navigator.canShare?.({ files: [tep.tep] })) {
      try { await navigator.share({ files: [tep.tep], title: tep.tep.name }); return; } catch (e) {
        if (e?.name === 'AbortError') return;
        if (e?.name === 'NotAllowedError') { baoToast('Bấm "In hoặc gửi" lần nữa để mở.'); return; }
      }
    }
    taiVe({ blob: tep.tep, ten: tep.tep.name });
  };
  const inNgay = async () => {
    if (laChromeMay()) { try { await inThang(tep.tep); return; } catch { /* mở thẻ mới thay thế */ } }
    if (!window.open(tep.url, '_blank')) baoToast('Trình duyệt chặn mở thẻ mới, bấm "Mở tệp" rồi in từ đó.');
  };

  const doiKv = (k) => { if (k === kv) return; setKv(k); setTung(false); setChon(new Set()); setTim(''); };
  const bat = (m) => setChon((c) => { const s = new Set(c); if (!s.delete(m)) s.add(m); return s; });
  const linkMo = !hetHan ? tep.link : mayTay ? '' : tep.url;   // link hết hạn: máy tính mở bản trong bộ nhớ; điện thoại dùng nút In hoặc gửi
  const tom = (so) => `${fmt(so)} tờ, ${fmt(so * 2)} mặt giấy, in hai mặt`;
  const lech = xong && tep.trang !== tep.so * 2;
  const tieu = ma ? `In tờ ${tenGon(tenCh) || ma}` : 'In tờ cửa hàng';
  return createPortal(
    <div className="bcin-nen" onMouseDown={(e) => { if (e.target === e.currentTarget) dong(); }}>
      <div className="bcin-hop itc" role="dialog" aria-modal="true" aria-label={tieu} tabIndex={-1} ref={hop}>
        <header className="bcin-dau"><div className="bcin-dau-chu"><h2>{tieu}</h2><span>{ma ? 'Một tờ A4 hai mặt, kẹp vào bảng doanh thu của cửa hàng' : 'Mỗi cửa hàng một tờ A4 hai mặt, kẹp vào bảng doanh thu của cửa hàng đó'}</span></div><button type="button" className="bcin-dong" onClick={dong}>Đóng</button></header>
        <div className="itc-than">
          {!ma && (
            <section className="bcin-the">
              <h3>Khu vực</h3>
              <div className="itc-kv" role="group" aria-label="Chọn khu vực">{dsKv.map((k) => <button key={k.ma} type="button" className={kv === k.ma ? 'on' : ''} aria-pressed={kv === k.ma} onClick={() => doiKv(k.ma)}><b>{k.ten || KV_TEN[k.ma]}</b><small>{fmt(k.so_ch)} cửa hàng</small></button>)}</div>
              {!kv && <p className="bcin-canh">Mỗi lần in một khu vực. Chọn khu vực cần in.</p>}
            </section>)}
          <section className="bcin-the itc-ky">
            <div className="bcin-truong"><span>Số ngày</span><div className="bcin-chon" role="group" aria-label="Số ngày">{SO_NGAY.map((x) => <button key={x} type="button" className={n === x ? 'on' : ''} aria-pressed={n === x} onClick={() => setN(x)}>{x}</button>)}</div></div>
            <div className="bcin-truong"><span>Tính đến ngày</span><DateBox value={den} max={homNay} onChange={(v) => { if (v) setDen(v > homNay ? homNay : v); }} /></div>
            <p className="bcin-mo">Số liệu {n} ngày, từ {ddmm(congNgay(den, 1 - n))} đến {ngayVN(den)}.{den === homNay ? ' Hôm nay chưa bán xong, số tính đến lúc tạo tệp.' : ''}</p>
          </section>
          {!ma && !!kv && (
            <section className="bcin-the">
              <h3>Cửa hàng</h3>
              <div className="bcin-chon"><button type="button" className={!tung ? 'on' : ''} aria-pressed={!tung} onClick={() => setTung(false)}>Tất cả</button><button type="button" className={tung ? 'on' : ''} aria-pressed={tung} aria-expanded={tung} onClick={() => setTung(true)}>Chọn cửa hàng</button></div>
              {tung && (ds.loi && !dsCh ? <p className="bcin-canh">Chưa tải được danh sách cửa hàng: {ds.loi} <button type="button" className="itc-chu" onClick={() => setLan((x) => x + 1)}>Tải lại</button></p>
                : !dsCh ? <p className="bcin-mo">Đang tải danh sách cửa hàng…</p>
                  : <>
                    <input className="itc-tim" type="search" value={tim} onChange={(e) => setTim(e.target.value)} placeholder="Tìm tên hoặc mã cửa hàng" aria-label="Tìm cửa hàng" />
                    <div className="itc-dem"><span>Đã chọn {fmt(chon.size)} trong {fmt(dsCh.length)}</span>
                      <button type="button" className="itc-chu" disabled={!hien.length} onClick={() => setChon((c) => new Set([...c, ...hien.map((x) => x.ma)]))}>{tim.trim() ? 'Chọn các dòng này' : 'Chọn hết'}</button>
                      <button type="button" className="itc-chu" disabled={!chon.size} onClick={() => setChon(new Set())}>Bỏ chọn</button></div>
                    <ul className="itc-ds">{hien.map((c) => <li key={c.ma}><label><input type="checkbox" checked={chon.has(c.ma)} onChange={() => bat(c.ma)} /><span>{tenGon(c.ten)}</span><small>{c.ma}</small></label></li>)}
                      {!hien.length && <li className="itc-khong">Không có cửa hàng nào khớp</li>}</ul>
                  </>)}
            </section>)}
        </div>
        <footer className="itc-chan">
          <div className={'itc-tt' + (tep.buoc ? ' itc-' + tep.buoc : '')} role="status">
            {dang ? <><i aria-hidden="true" /><div><b>{tep.buoc === 'tai' ? 'Đang tải tệp về máy…' : giay < 12 ? 'Đang lấy số liệu…' : `Đang vẽ ${fmt(soTo * 2)} mặt giấy…`}</b><span>{soTo > 5 ? 'Thường mất 20 đến 40 giây' : 'Thường xong trong chưa đầy nửa phút'}, đã chạy {giay} giây.{mayTay ? ' Giữ nguyên màn hình này.' : ''}</span></div></>
              : tep.buoc === 'loi' ? <div><b>Chưa tạo được tệp</b><span>{tep.loi}</span></div>
                : <div><b>{xong ? `Đã xong: ${tom(tep.so)}` : thieu || tom(soTo)}</b><span>{lech ? `Tệp có ${fmt(tep.trang)} trang, không đúng hai trang mỗi cửa hàng. Xem lại tệp trước khi in.` : 'Khi in, chọn in hai mặt và lật theo cạnh dài.'}</span></div>}
          </div>
          <div className="itc-nut">
            {xong ? <>
              {linkMo && <a className="bcin-nut" href={linkMo} target="_blank" rel="noopener noreferrer">Mở tệp</a>}
              {mayTay ? <button type="button" className="btn btn-ai odn-nut-chinh" onClick={luu}><IcIn /> In hoặc gửi</button>
                : <><button type="button" className="bcin-nut" onClick={luu}><IcDown /> Tải PDF</button><button type="button" className="btn btn-ai odn-nut-chinh" onClick={inNgay}><IcIn /> In ngay</button></>}
            </> : <button type="button" className="btn btn-ai odn-nut-chinh" disabled={!!thieu || dang} onClick={tao}><IcIn /> {dang ? 'Đang tạo…' : tep.buoc === 'loi' ? 'Thử lại' : 'Tạo tệp in'}</button>}
          </div>
        </footer>
      </div>
    </div>, document.body);
}
