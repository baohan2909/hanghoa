// NEW - 3.267.0: BOT ZALO — nối bot Zalo với nhóm nhận tệp số liệu lúc 23 giờ và bàn làm việc lúc 6 giờ sáng (SQL 479, 485, 486, Edge bc-gui). Chỉ Quản trị.
//   1 dán mã token của bot (cất kín trên máy chủ, không hiện lại) · 2 nối nhóm bằng mã 6 số gõ trong nhóm · 3 gửi thử.
//   Chưa nối xong thì tệp vẫn gửi nhóm Telegram cũ; nối xong thì chuyển hẳn sang Zalo.
// NEW - 3.269.0 (SQL 483): 4 trợ lý trả lời câu hỏi trong nhóm (bật / tắt, xem lại câu hỏi) · 5 hỏi thử ngay trong app, không gửi gì vào nhóm.
import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { sb } from '../lib/supabase.js';
import { SUPABASE_URL, SUPABASE_ANON } from '../config.js';
import { IcAlert, IcCheck, IcGuiLen, IcShield } from '../lib/icons.jsx';
import './botZalo.css';

const luc = (s) => (s ? new Date(s).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) : '');
const ddmm = (s) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}` : '');
async function goiMay(than) {
  const r = await fetch(SUPABASE_URL + '/functions/v1/bc-gui', { method: 'POST', headers: { apikey: SUPABASE_ANON, 'Content-Type': 'application/json' }, body: JSON.stringify(than) });
  const j = await r.json().catch(() => ({})); if (!r.ok || !j.ok) throw new Error(j.loi || 'Máy chủ chưa làm được, thử lại sau ít phút'); return j;
}

const KV = { TAT: 'Toàn hệ thống', HCM: 'TP.HCM', MB: 'Miền Bắc', TTN: 'Trung Tây Nguyên', DNB: 'Đông Nam Bộ', TNB: 'Tây Nam Bộ' };
const LOAI = { ngay: 'Số liệu chi tiết', tuan: 'Số liệu chi tiết tuần', pt: 'Báo cáo ngày', pt_tuan: 'Báo cáo tuần', hq: 'Hiệu quả cửa hàng', ban: 'Bàn làm việc' };
const GOI_Y = ['Doanh thu hôm qua thế nào em', 'Top 10 hàng hóa hôm nay', 'Hôm nay Sài Gòn mã nào bán nhiều mà bị thiếu', 'Gửi anh bàn làm việc Hồ Chí Minh trung bình 7 ngày qua'];

// trợ lý trả lời trong nhóm + hỏi thử
function TroLy({ user, baoToast, noi }) {
  const [d, setD] = useState(null), [cau, setCau] = useState(''), [ban, setBan] = useState(''), [mo, setMo] = useState(null), cuoi = useRef(null);
  const tai = useCallback(async () => { const { data, error } = await sb.rpc('fn_zl_hoi_xem', { p_token: user.token }); if (!error) setD(data); }, [user.token]);
  useEffect(() => { tai(); }, [tai]);
  const thu = d?.thu || [], dang = thu.some((x) => x.vai === 'hoi' && ['cho', 'dang'].includes(x.tt)), choTep = thu.some((x) => (x.tep || []).some((t) => !['xong', 'loi'].includes(t.buoc)));
  useEffect(() => { if (!dang && !choTep) return undefined; const h = setInterval(() => { if (!document.hidden) tai(); }, dang ? 2500 : 6000); return () => clearInterval(h); }, [dang, choTep, tai]);
  useEffect(() => { if (cuoi.current) cuoi.current.scrollTop = cuoi.current.scrollHeight; }, [thu.length, dang]);
  const goi = async (k, fn, p) => { if (ban) return false; setBan(k); try { const { error } = await sb.rpc(fn, { p_token: user.token, ...p }); if (error) throw new Error(error.message); await tai(); return true; } catch (e) { baoToast(e?.message || String(e)); return false; } finally { setBan(''); } };
  const hoi = async (c) => { const t = (c || cau).trim(); if (t.length < 2 || dang) return; if (await goi('hoi', 'fn_zl_hoi_thu', { p_cau: t })) setCau(''); };
  const moTep = async (gid) => { const w = window.open('', '_blank'); try { const x = await goiMay({ token: user.token, viec: 'mo', gid }); if (w) w.location = x.url; else window.location.assign(x.url); } catch (e) { w?.close(); baoToast(e?.message || String(e)); } };
  if (!d) return null;
  return (<>
    <section className={'card ts2-khung zlb-tt' + (d.bat ? ' ok' : '')}>
      <h3><i className="zlb-so">4</i> Trả lời câu hỏi trong nhóm {d.bat && <IcCheck />}</h3>
      <div className="zlb-hang"><p>{d.bat ? <>Đang bật. Ai trong nhóm gõ <b>@</b> chọn tên bot rồi hỏi thì trợ lý trả lời.{d.hom_nay?.so ? ` Hôm nay đã trả lời ${d.hom_nay.so} câu.` : ''}</> : 'Đang tắt. Bot chỉ gửi tệp lúc 23 giờ và 6 giờ sáng, chưa trả lời ai trong nhóm.'}</p>
        <button type="button" className={d.bat ? 'odn-nut-phu' : 'btn btn-ai'} disabled={!!ban || !noi} onClick={() => goi('bat', 'fn_zl_hoi_bat', { p_bat: !d.bat })}>{d.bat ? 'Tắt trả lời' : 'Bật trả lời'}</button></div>
      {d.nhom?.length > 0 && <ul className="zlb-hoi">{d.nhom.map((x) => <li key={x.id}><button type="button" aria-expanded={mo === x.id} onClick={() => setMo(mo === x.id ? null : x.id)}><b>{x.hoi}</b><small>{x.nguoi || 'Thành viên'}, {luc(x.luc)}{x.tt === 'loi' ? ', chưa trả lời được' : x.giay ? `, ${Math.round(x.giay)} giây` : ''}</small></button>{mo === x.id && <p>{x.dap || x.loi || 'Đang trả lời…'}</p>}</li>)}</ul>}
    </section>
    <section className="card ts2-khung">
      <h3><i className="zlb-so">5</i> Hỏi thử tại đây</h3>
      <p className="ts2-ghi">Trợ lý trả lời y như trong nhóm, nhưng không gửi gì vào nhóm.</p>
      <div className="zlb-chat" ref={cuoi} aria-live="polite">
        {!thu.length && <div className="zlb-goi">{GOI_Y.map((g) => <button key={g} type="button" disabled={!!ban} onClick={() => hoi(g)}>{g}</button>)}</div>}
        {thu.map((x, i) => { const tep = x.vai === 'dap' ? thu[i - 1]?.tep : null; return (<Fragment key={x.id}>
          <div className={'zlb-tin ' + x.vai}><p>{x.chu}</p>{x.loi && <em>{x.loi}</em>}</div>
          {tep && <div className="zlb-tep">{tep.map((t) => <button key={t.gid} type="button" disabled={t.buoc !== 'xong'} onClick={() => moTep(t.gid)}>{t.loai === 've' ? `Hình: ${t.ten}` : <>{KV[t.kv]}, {LOAI[t.loai]} {t.tu ? `${ddmm(t.tu)} đến ` : ''}{ddmm(t.ngay)}</>}<small>{t.buoc === 'xong' ? 'Mở xem' : t.buoc === 'loi' ? 'Chưa tạo được' : 'Đang tạo…'}</small></button>)}</div>}
        </Fragment>); })}
        {dang && <div className="zlb-tin dap cho"><i /><i /><i /></div>}
      </div>
      <form className="zlb-hang" onSubmit={(e) => { e.preventDefault(); hoi(); }}>
        <input className="inp" aria-label="Câu hỏi thử" placeholder="Hỏi như đang nhắn trong nhóm" value={cau} onChange={(e) => setCau(e.target.value)} maxLength={1500} />
        <button type="submit" className="btn btn-ai" disabled={!!ban || dang || cau.trim().length < 2}><IcGuiLen /> {dang ? 'Đang trả lời…' : 'Hỏi'}</button>
        {thu.length > 0 && <button type="button" className="odn-nut-phu" disabled={!!ban || dang} onClick={() => goi('moi', 'fn_zl_hoi_thu', { p_cau: '', p_moi: true })}>Cuộc mới</button>}
      </form>
    </section>
  </>);
}

export default function BotZalo({ user, baoToast }) {
  const [d, setD] = useState(null), [loi, setLoi] = useState(''), [ma, setMa] = useState(''), [doi, setDoi] = useState(false), [ban, setBan] = useState('');
  const tai = useCallback(async () => { const { data, error } = await sb.rpc('fn_zl_xem', { p_token: user.token }); if (error) setLoi(error.message); else { setD(data); setLoi(''); } }, [user.token]);
  useEffect(() => { tai(); }, [tai]);
  const cho = !!d?.ma;   // đang chờ mã gõ trong nhóm: hỏi lại mỗi 4 giây, nối được là hiện ngay
  useEffect(() => { if (!cho) return undefined; const h = setInterval(() => { if (!document.hidden) tai(); }, 4000); return () => clearInterval(h); }, [cho, tai]);
  const chay = async (k, f) => { if (ban) return; setBan(k); try { await f(); } catch (e) { baoToast(e?.message || String(e)); } finally { setBan(''); tai(); } };
  const luu = () => chay('luu', async () => { const x = await goiMay({ token: user.token, viec: 'luu', ma: ma.trim() }); setMa(''); setDoi(false); baoToast(x.loi || `Đã nhận bot ${x.bot?.ten || ''}`); });
  const layMa = () => chay('ma', async () => { const { error } = await sb.rpc('fn_zl_ma', { p_token: user.token }); if (error) throw new Error(error.message); });
  const thu = () => chay('thu', async () => { const x = await goiMay({ token: user.token, viec: 'thu' }); baoToast(`Đã gửi thử ${x.so} tệp vào nhóm`); });

  if (loi && !d) return <section className="card ts2-khung"><div className="ts2-loi"><IcAlert /> {loi}</div></section>;
  if (!d) return <section className="card ts2-khung"><p className="ts2-ghi">Đang tải…</p></section>;
  const coMa = d.co_ma && !doi, noi = d.nhom?.co, zalo = d.kenh === 'zalo' && noi;
  return (
    <div className="ts2-cot zlb">
      <section className={'card ts2-khung zlb-tt' + (zalo ? ' ok' : '')}>
        <h3>{zalo ? <IcCheck /> : <IcGuiLen />} {zalo ? 'Đang gửi qua Zalo' : 'Chưa nối Zalo, tệp vẫn gửi nhóm Telegram cũ'}</h3>
        <p className="ts2-ghi">Mỗi ngày gửi vào nhóm hai lượt: tối chốt số lúc 23 giờ rồi gửi số liệu chi tiết kèm lời chúc ngủ ngon; 6 giờ sáng hôm sau gửi bàn làm việc, khi doanh thu online đã đủ đơn cả ngày.</p>
        {d.rieng?.co && <p className="ts2-ghi">Gửi riêng cho <b>{d.rieng.ten}</b> lúc 6 giờ sáng: số liệu chi tiết, bàn làm việc, hiệu quả cửa hàng của 5 khu vực và báo cáo ngày Sài Gòn.</p>}
        {d.lan?.length > 0 && <ul className="zlb-lan">{d.lan.map((x) => <li key={x.ngay}><b>Số liệu {ddmm(x.ngay)}</b><span>{x.gui ? `đã gửi ${x.gui} tệp lúc ${luc(x.luc)}` : 'chưa gửi'}{x.gui && x.cho ? `, còn ${x.cho} tệp` : ''}</span>{x.loi && <em>{x.loi}</em>}</li>)}</ul>}
      </section>

      <section className="card ts2-khung">
        <h3><i className="zlb-so">1</i> Mã token của bot {coMa && <IcCheck />}</h3>
        {coMa ? <div className="zlb-hang"><p>Bot <b>{d.bot?.ten}</b>{d.bot?.luc ? `, lưu lúc ${luc(d.bot.luc)}` : ''}</p><button type="button" className="odn-nut-phu" onClick={() => setDoi(true)}>Đổi mã</button></div>
          : <>
            <p className="ts2-ghi">Zalo gửi mã này qua tin nhắn lúc anh tạo bot. Dán vào đây, máy chủ cất kín và không hiện lại.</p>
            <form className="zlb-hang" onSubmit={(e) => { e.preventDefault(); luu(); }}>
              <input className="inp" type="password" autoComplete="off" spellCheck="false" aria-label="Mã token của bot Zalo" placeholder="Dán mã token" value={ma} onChange={(e) => setMa(e.target.value)} />
              <button type="submit" className={'btn btn-ai' + (ban === 'luu' ? ' dang-chay' : '')} disabled={!!ban || ma.trim().length < 15}><IcShield /> {ban === 'luu' ? 'Đang kiểm tra…' : 'Lưu mã'}</button>
              {doi && <button type="button" className="odn-nut-phu" onClick={() => { setDoi(false); setMa(''); }}>Thôi</button>}
            </form></>}
        {coMa && d.bot?.nhom_duoc === false && !noi && <div className="ts2-loi">Zalo báo bot này chưa được vào nhóm. Mở trang quản lý bot của Zalo, bật quyền tham gia nhóm trước.</div>}
      </section>

      <section className={'card ts2-khung' + (coMa ? '' : ' mo')}>
        <h3><i className="zlb-so">2</i> Nhóm nhận tệp {noi && !cho && <IcCheck />}</h3>
        {cho ? <>
          <div className="zlb-ma" aria-live="polite">{d.ma}</div>
          <ol className="zlb-buoc"><li>Trưởng nhóm mời bot vào nhóm Zalo, bằng link mời trong tin nhắn Zalo gửi lúc tạo bot.</li><li>Trong nhóm, gõ <b>@</b> rồi chọn tên bot, gõ tiếp <b>{d.ma}</b> và gửi.</li><li>Đợi vài giây, chỗ này tự báo đã nối.</li></ol>
          <p className="ts2-ghi">Mã dùng một lần, hết hạn lúc {luc(d.ma_den)}.</p></>
          : <div className="zlb-hang"><p>{noi ? <>Đã nối {d.nhom.loai === 'PRIVATE' ? 'tin nhắn riêng với bot' : 'nhóm Zalo'}, lúc {luc(d.nhom.luc)}{d.nhom.nguoi ? `, do ${d.nhom.nguoi}` : ''}</> : 'Chưa nối nhóm nào.'}</p>
            <button type="button" className={noi ? 'odn-nut-phu' : 'btn btn-ai'} disabled={!coMa || !!ban} onClick={layMa}>{noi ? 'Nối nhóm khác' : 'Lấy mã nối nhóm'}</button></div>}
      </section>

      <section className={'card ts2-khung' + (zalo ? '' : ' mo')}>
        <h3><i className="zlb-so">3</i> Gửi thử</h3>
        <div className="zlb-hang"><p>Gửi bàn làm việc và số liệu mới nhất của TP.HCM vào nhóm.{d.thu?.luc ? ` Lần thử ${luc(d.thu.luc)}: ${d.thu.ok ? 'nhận đủ' : 'chưa được'}.` : ''}</p>
          <button type="button" className={'btn btn-ai' + (ban === 'thu' ? ' dang-chay' : '')} disabled={!zalo || !!ban} onClick={thu}>{ban === 'thu' ? 'Đang gửi…' : 'Gửi thử'}</button></div>
        {d.thu && !d.thu.ok && d.thu.loi && <div className="ts2-loi">{d.thu.loi}</div>}
      </section>
      {coMa && <TroLy user={user} baoToast={baoToast} noi={!!zalo} />}
    </div>);
}
