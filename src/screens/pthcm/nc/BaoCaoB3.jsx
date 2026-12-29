// NEW - 3.250.0: thẻ "Báo cáo" của Phân tích khu vực — báo cáo ngày và tuần mẫu 3 (PDF A4), cho từng khu vực và Toàn hệ thống (SQL 448).
//   Máy tính: xem ngay trên trang. Điện thoại: mở tệp, lưu hoặc gửi đi bằng bảng chia sẻ của máy.
//   Máy chủ tự tạo mỗi đêm; ai được xem khu vực thì tạo lại được cho ngày cần xem. Quản trị gửi được vào nhóm nhận tệp (Zalo hoặc Telegram, xem Tham số › Bot Zalo).
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { SUPABASE_URL, SUPABASE_ANON } from '../../../config.js';
import { DateBox } from '../../../lib/ui.jsx';
import { IcDown } from '../../../lib/icons.jsx';
import { goiPt, useTaiPt, useHep, congNgay, ngayVN, ddmm, thuCua, fmt, n0 } from '../chung.js';
import { Dang, Loi } from './bo.jsx';
import './ncb3.css';

const Cu = lazy(() => import('./BaoCaoAI.jsx'));
const TEN = { ngay: 'Số liệu chi tiết ngày', tuan: 'Số liệu chi tiết tuần', pt: 'Báo cáo ngày', pt_tuan: 'Báo cáo tuần', hq: 'Hiệu quả cửa hàng' };   // NEW - 3.263.1: bản số liệu đổi tên thành "Số liệu chi tiết"; "Báo cáo ngày", "Báo cáo tuần" là bản có chia sẻ từ cửa hàng, chỉ TP.HCM có, tạo cùng lúc
const laTuan = (b) => b.kieu === 'tuan' || b.kieu === 'pt_tuan';
const dangLam = (b) => b.buoc === 'goi' || b.buoc === 've';
const tieu = (b) => (laTuan(b) ? `Tuần ${ddmm(congNgay(b.ngay, -6))} – ${ddmm(b.ngay)}` : `${thuCua(b.ngay) === 'CN' ? 'Chủ nhật' : thuCua(b.ngay).replace('T', 'Thứ ')}, ${ddmm(b.ngay)}`);
const gioVN = (s) => new Date(new Date(s).getTime() + 7 * 36e5).toISOString().slice(11, 16);
const lech = (a, b) => (n0(b) > 0 ? (n0(a) / n0(b) - 1) * 100 : null);
const Lech = ({ v }) => (v == null ? null : <em className={Math.abs(v) < 0.5 ? 'xam' : v > 0 ? 'tang' : 'giam'}>{v > 0 ? '+' : v < 0 ? '−' : ''}{fmt(Math.abs(v), 1)}%</em>);

// tệp đang xem: xin link 10 phút rồi tải về bộ nhớ, để mở và chia sẻ được ngay khi bấm
function useTep(token, id) {
  const [t, setT] = useState({}), [lan, setLan] = useState(0);
  useEffect(() => {
    if (!id) { setT({}); return undefined; }
    let con = true, u = ''; const huy = new AbortController(); setT({ id, dang: true });
    (async () => {
      const r = await fetch(SUPABASE_URL + '/functions/v1/bc-b3', { method: 'POST', signal: huy.signal, headers: { apikey: SUPABASE_ANON, 'Content-Type': 'application/json' }, body: JSON.stringify({ token, id, xem: true }) });
      const j = await r.json().catch(() => ({})); if (!r.ok || !j.ok) throw new Error(j.loi || 'Chưa mở được báo cáo');
      const f = await fetch(j.url, { signal: huy.signal }); if (!f.ok) throw new Error('Chưa tải được tệp báo cáo'); const b = await f.blob(); if (!con) return;
      const tep = new File([b], j.ten, { type: 'application/pdf' }); u = URL.createObjectURL(tep); setT({ id, url: u, link: j.url, ten: j.ten, tep });
    })().catch((e) => { if (con) setT({ id, loi: e?.message || String(e) }); });
    return () => { con = false; huy.abort(); if (u) setTimeout(() => URL.revokeObjectURL(u), 4000); };
  }, [token, id, lan]);
  return [t, () => setLan((x) => x + 1)];
}

export default function BaoCaoB3({ ctx }) {
  const { user, kv, tenKv, homNay, homQua, baoToast } = ctx, hep = useHep();
  const [cu, setCu] = useState(false), [lan, setLan] = useState(0), [id, setId] = useState(null), [ngay, setNgay] = useState(homQua), [ban, setBan] = useState(''), [hoi, setHoi] = useState(false);
  const ds = useTaiPt(true, 'fn_b3_ds', { p_token: user.token, p_kv: kv, p_gioi_han: 120 }, `${kv}|${ctx.lan}|${lan}`);
  const tat = Array.isArray(ds.d) ? ds.d : [], lam = tat.filter(dangLam), hong = tat[0]?.buoc === 'loi' ? tat[0] : null;
  const xong = useMemo(() => { const co = new Set(); return tat.filter((b) => b.buoc === 'xong' && !co.has(b.ngay + b.kieu) && co.add(b.ngay + b.kieu)); }, [ds.d]);   // eslint-disable-line react-hooks/exhaustive-deps
  const r = xong.find((b) => b.id === id) || xong[0], [tep, thuLai] = useTep(user.token, r?.id), t = r?.tom || {};
  // đang tạo: hỏi lại mỗi 5 giây, xong thì tự mở bản vừa tạo
  const cho = useRef(null), khoaLam = lam.map((b) => b.id).join();
  useEffect(() => { if (!khoaLam) return undefined; const h = setInterval(() => { if (!document.hidden) setLan((x) => x + 1); }, 5000); return () => clearInterval(h); }, [khoaLam]);
  useEffect(() => { if (cho.current && xong.some((b) => b.id === cho.current)) { setId(cho.current); cho.current = null; } }, [xong]);
  const chay = async (k, f) => { if (ban) return; setBan(k); try { await f(); } catch (e) { baoToast(e?.message || String(e)); } finally { setBan(''); } };
  const tao = (kieu) => chay('tao', async () => { const x = await goiPt('fn_b3_tao', { p_token: user.token, p_kv: kv, p_ngay: ngay, p_kieu: kieu }); cho.current = x?.id || null; setLan((v) => v + 1); baoToast(`Đang tạo ${TEN[kieu].toLowerCase()} ${ngayVN(ngay)}, khoảng một đến hai phút`); });
  const gui = () => chay('gui', async () => { setHoi(false); await goiPt('fn_b3_gui', { p_token: user.token, p_id: r.id }); baoToast('Đang gửi vào nhóm'); setTimeout(() => setLan((v) => v + 1), 6000); });
  const luu = async () => {
    if (hep && navigator.canShare?.({ files: [tep.tep] })) { try { await navigator.share({ files: [tep.tep], title: tep.ten }); return; } catch (e) { if (e?.name === 'AbortError') return; } }
    const a = document.createElement('a'); a.href = tep.url; a.download = tep.ten; document.body.appendChild(a); a.click(); a.remove();
  };
  if (cu) return <><button type="button" className="ncb3-lui" onClick={() => setCu(false)}>‹ Trở lại báo cáo ngày và tuần</button><Suspense fallback={<Dang />}><Cu ctx={ctx} /></Suspense></>;
  const san = !!tep.url && tep.id === r?.id;
  return (
    <div className="ncb3">
      <main>
        {ds.loi ? <Loi chu={ds.loi} thuLai={() => setLan((x) => x + 1)} /> : !ds.d ? <Dang chu="Đang mở báo cáo…" />
          : !r ? <div className="ncb3-trong"><h2>{lam.length ? 'Đang tạo báo cáo đầu tiên' : `${tenKv} chưa có báo cáo`}</h2><p>{lam.length ? 'Khoảng một đến hai phút, trang sẽ tự mở khi xong.' : 'Báo cáo được tạo tự động mỗi đêm. Cần xem ngay thì chọn ngày rồi bấm tạo ở khung bên cạnh.'}</p></div>
            : <article>
              <header>
                <div><h2>{TEN[r.kieu]} {tenKv}</h2><p>{tieu(r)}, {fmt(r.trang)} trang{r.gui_luc ? `, đã gửi nhóm lúc ${gioVN(r.gui_luc)}` : ''}</p></div>
                <div className="ncb3-nut">
                  {hep && <a className={'ncb3-phu' + (san ? '' : ' mo')} href={san ? tep.link : undefined} target="_blank" rel="noopener noreferrer">Mở báo cáo</a>}
                  <button type="button" className="btn btn-ai" disabled={!san} onClick={luu}><IcDown /> {hep ? 'Lưu hoặc gửi' : 'Tải PDF'}</button>
                  {user.vai_tro === 'ADMIN' && <button type="button" className="ncb3-phu" disabled={!!ban} aria-expanded={hoi} onClick={() => setHoi((x) => !x)}>Gửi vào nhóm</button>}
                </div>
              </header>
              {hoi && <div className="ncb3-hoi" role="alertdialog" aria-label="Gửi vào nhóm"><p>Gửi {TEN[r.kieu].toLowerCase()} {tenKv} {ngayVN(r.ngay)} vào nhóm nhận báo cáo?</p><div><button type="button" className="btn btn-ai" onClick={gui}>Gửi ngay</button><button type="button" className="ncb3-phu" onClick={() => setHoi(false)}>Thôi</button></div></div>}
              <dl>
                <div><dt>{laTuan(r) ? 'Doanh thu mỗi ngày' : 'Doanh thu'}</dt><dd>{fmt(n0(t.dt) / 1e6, 1)}<i>triệu</i></dd></div>
                <div><dt>So với tháng 11</dt><dd><Lech v={lech(t.dt, t.t11)} /></dd></div>
                <div><dt>{laTuan(r) ? 'So với tuần trước' : 'So với 7 ngày trước'}</dt><dd><Lech v={lech(t.dt, t.truoc)} /></dd></div>
                <div><dt>Trong đó hàng sale</dt><dd>{n0(t.dt) > 0 ? fmt((n0(t.sale) / n0(t.dt)) * 100, 0) : '—'}<i>%</i></dd></div>
              </dl>
              {tep.loi ? <Loi chu={tep.loi} thuLai={thuLai} /> : hep ? (!san && <Dang chu="Đang chuẩn bị tệp…" />) : san ? <iframe title={`${TEN[r.kieu]} ${tenKv} ${ngayVN(r.ngay)}`} src={tep.url + '#view=FitH&navpanes=0'} /> : <div className="ncb3-khung"><Dang chu="Đang mở tệp…" /></div>}
            </article>}
      </main>
      <aside>
        <section className="ncb3-tao">
          <h3>Tạo báo cáo</h3>
          <DateBox label="Ngày" value={ngay} max={homNay} onChange={(v) => { if (v) setNgay(v > homNay ? homNay : v); }} />
          <div><button type="button" className="ncb3-phu" disabled={!!ban} onClick={() => tao('ngay')}>Số liệu ngày</button><button type="button" className="ncb3-phu" disabled={!!ban} onClick={() => tao('tuan')}>Số liệu tuần</button></div>
          <small>Số liệu tuần tính 7 ngày, đến hết ngày đã chọn.{kv === 'HCM' ? ' Mỗi lần tạo có thêm một bản báo cáo khu vực Sài Gòn, dùng chia sẻ cửa hàng đã gửi cho đúng ngày đó. Số liệu ngày còn có thêm trang hiệu quả cửa hàng.' : ''}</small>
          {ngay === homNay && <small>Hôm nay chưa bán xong, số liệu tính đến lúc tạo.</small>}
          {lam.map((b) => <p key={b.id} className="ncb3-lam" role="status"><i aria-hidden="true" />Đang tạo {TEN[b.kieu].toLowerCase()} {ddmm(b.ngay)}</p>)}
          {hong && <p className="ncb3-hong">Báo cáo {ddmm(hong.ngay)} chưa tạo được: {hong.loi || 'không rõ nguyên nhân'}</p>}
        </section>
        {xong.length > 0 && <section className="ncb3-ds"><h3>Báo cáo đã có</h3><ul>{xong.map((b) => (
          <li key={b.id}><button type="button" className={b.id === r?.id ? 'on' : ''} aria-current={b.id === r?.id ? 'true' : undefined} onClick={() => { setId(b.id); if (hep) document.querySelector('.ncb3')?.scrollIntoView({ block: 'start', behavior: 'smooth' }); }}>
            <span><b>{tieu(b)}</b><small>{TEN[b.kieu]}</small></span><span className="so">{fmt(n0(b.tom?.dt) / 1e6, 1)} triệu<Lech v={lech(b.tom?.dt, b.tom?.t11)} /></span></button></li>))}</ul></section>}
        <button type="button" className="ncb3-cu" onClick={() => setCu(true)}>Báo cáo AI viết trước đây</button>
      </aside>
    </div>);
}
