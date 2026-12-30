// NEW - 3.274.0: thông tin một cửa hàng trong tuần, mở từ căn nhà ở màn Cửa hàng sáng đèn (SQL 488, fn_sd_ch)
//   Bốn phần, mỗi phần trả lời một câu: Trong tuần (doanh thu và nhân sự) · Nhân sự (ai làm, giờ nào) · Hàng hóa (bán gì, còn bao nhiêu) · Cửa hàng nhắn
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { NHOM_CH, ddmm, fmt, n0, thuCua, tienChu, tienNgan, useLui, useTaiPt } from '../pthcm/chung.js';
import { AnhNv, chucVu } from '../pthcm/nc/bo.jsx';
import { HinhNha } from './Nha.jsx';
import { gioPhut, ptChu } from './tinh.js';

const MUC = [['tuan', 'Trong tuần'], ['ns', 'Nhân sự'], ['hang', 'Hàng hóa'], ['nhan', 'Cửa hàng nhắn']];
const nghin = (v) => (v == null || !isFinite(v) ? '—' : fmt(v / 1000) + 'k');
const Mui = ({ phai }) => <svg viewBox="0 0 16 16" aria-hidden="true"><path d={phai ? 'M6 3l5 5-5 5' : 'M10 3L5 8l5 5'} /></svg>;

export default function CuaHang({ x, t, DL, chuSs, trucTiep, user, buoc, coTruoc, coSau, dong, moHs, khoaPhim }) {
  const [muc, setMuc] = useState('tuan'), [lan, setLan] = useState(0), hop = useRef(null);
  const s = useTaiPt(true, 'fn_sd_ch', { p_token: user.token, p_ma: x.ma, p_ngay: DL.ngay }, [x.ma, DL.ngay, DL.ban_luc, lan].join('|'));
  const d = s.d && s.d.ma === x.ma && s.d.ngay === DL.ngay ? s.d : null;
  useLui(() => { dong(); return false; });
  useEffect(() => {
    const cu = document.body.style.overflow, truoc = document.activeElement; document.body.style.overflow = 'hidden'; hop.current?.focus();
    return () => { document.body.style.overflow = cu; truoc?.focus?.(); };
  }, []);
  useEffect(() => {
    if (khoaPhim) return undefined;
    const k = (e) => { if (e.key === 'Escape') dong(); else if (e.key === 'ArrowLeft') buoc(-1); else if (e.key === 'ArrowRight') buoc(1); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  });
  useEffect(() => { hop.current?.scrollTo({ top: 0 }); }, [x.ma, muc]);
  const soNhan = d?.nhan?.length || 0;
  return createPortal(
    <div className="chs-lop" onClick={(e) => { if (e.target === e.currentTarget) dong(); }}>
      <div className="chs-ct" role="dialog" aria-modal="true" aria-label={'Cửa hàng ' + x.ten} tabIndex={-1} ref={hop}>
        <div className={'chs-ct-dau m' + x.muc}>
          <div className="chs-ct-nut">
            <button type="button" aria-label="Cửa hàng trước" disabled={!coTruoc} onClick={() => buoc(-1)}><Mui /></button>
            <button type="button" aria-label="Cửa hàng sau" disabled={!coSau} onClick={() => buoc(1)}><Mui phai /></button>
            <button type="button" aria-label="Đóng" onClick={dong}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" /></svg></button>
          </div>
          <HinhNha n={x.n} muc={x.muc} mai={x.mai} co={x.nd > 0} lop="lon" />
          <div className="chs-ct-ten">
            <h2>{x.ten}</h2>
            <p>{d ? [d.ten_kv, (NHOM_CH[d.nhom] || '').replace('Cửa hàng: ', '')].filter(Boolean).join(' · ') : '\u00a0'}</p>
            <p className="n"><b>{x.n ? `${x.n} người đang làm` : 'Chưa có người làm'}</b>{x.nd > 0 && x.nd < x.n ? ` (${x.n - x.nd} cửa hàng, ${x.nd} đội sale)` : x.nd > 0 ? ' (đội sale)' : ''}<span>{trucTiep ? 'lúc này' : 'lúc ' + gioPhut(t)}, {chuSs} {x.n1}</span></p>
          </div>
          <nav className="chs-ct-muc" aria-label="Mục thông tin">{MUC.map(([k, ten]) => <button key={k} type="button" className={muc === k ? 'on' : ''} aria-current={muc === k ? 'true' : undefined} onClick={() => setMuc(k)}>{ten}{k === 'nhan' && soNhan > 0 ? <i>{soNhan}</i> : null}</button>)}</nav>
        </div>
        <div className="chs-ct-than">
          {s.loi && <div className="chs-ct-loi">Không mở được: {s.loi} <button type="button" onClick={() => setLan((v) => v + 1)}>Thử lại</button></div>}
          {!d && !s.loi && <div className="chs-ct-cho">Đang lấy thông tin cửa hàng…</div>}
          {d && muc === 'tuan' && <Tuan d={d} x={x} />}
          {d && muc === 'ns' && <NhanSu d={d} x={x} t={t} />}
          {d && muc === 'hang' && <Hang d={d} />}
          {d && muc === 'nhan' && <Nhan d={d} />}
        </div>
        <div className="chs-ct-chan"><button type="button" className="btn btn-ai" onClick={moHs}>Mở hồ sơ đầy đủ ngày {ddmm(DL.ngay)}</button></div>
      </div>
    </div>, document.body);
}

const O = ({ ten, so, dv, phu, lech, tot }) => <div className="chs-so"><span>{ten}</span><b>{so}{dv ? <i>{dv}</i> : null}</b><small>{lech ? <em className={tot ? 'tang' : 'giam'}>{lech}</em> : null}{phu}</small></div>;

// ===== 1. Trong tuần: doanh thu đi cùng số người và giờ công từng ngày =====
function Tuan({ d, x }) {
  const them = (v) => ({ ...v, dt: n0(v.c) + n0(v.s) + n0(v.d), ng: n0(v.n) + n0(v.nd) }), N = d.ngay8.map(them), b7 = N.slice(0, 7), nay = N[7], W = them(d.tuan), tuan = `${ddmm(W.tu)} đến ${ddmm(W.den)}`;
  const max = Math.max(1, W.dt, ...N.map((v) => v.dt)), coDoi = N.some((v) => v.d > 0), coO = N.some((v) => v.o > 0);
  const tDt = W.dt, tG = n0(W.g), tDg = tG > 0 ? tDt / tG : null, cao = [...b7].sort((a, b) => b.dt - a.dt)[0], thap = [...b7].sort((a, b) => a.dt - b.dt)[0];
  const cot = [...N.map((v, i) => ({ ...v, k: v.ngay, nay: i === 7 })), { ...W, k: 'tb', tb: true }];
  return (
    <>
      <div className="chs-4">
        <O ten={!d.hom_nay ? 'Doanh thu cả ngày' : x.tB >= 360 ? `Doanh thu tới ${gioPhut(x.tB)}` : 'Doanh thu hôm nay'} so={x.dt >= 1e6 ? fmt(x.dt / 1e6, 1) : fmt(x.dt / 1000)} dv={x.dt >= 1e6 ? 'triệu' : 'nghìn'} lech={ptChu(x.pt)} tot={x.dt >= x.tb} phu={x.pt != null ? ` so tuần trước (${tienNgan(x.tb)}${d.hom_nay ? ' tới cùng giờ' : ' một ngày'})` : `Tuần trước ${d.hom_nay ? 'tới giờ này' : 'một ngày'} ${tienNgan(x.tb)}`} />
        <O ten={d.hom_nay ? 'Giờ công tới giờ này' : 'Giờ công cả ngày'} so={fmt(x.gio, 1)} dv="giờ" phu={`${fmt(nay.ng)} người. Tuần trước ${fmt(tG, 1)} giờ một ngày`} />
        <O ten="Doanh thu một giờ công" so={x.dg != null && x.dt > 0 ? fmt(x.dg / 1000) : '—'} dv={x.dg != null && x.dt > 0 ? 'nghìn' : ''} phu={`Tuần trước ${nghin(tDg)}`} />
        <O ten="Đơn hàng trong ngày" so={fmt(nay.don)} dv="đơn" phu={`Tuần trước ${fmt(W.don, 1)} đơn một ngày`} />
      </div>
      <section className="chs-khoi">
        <h3>Doanh thu và nhân sự từng ngày</h3>
        <p>Tuần trước ({tuan}) trung bình <b>{tienChu(tDt)}</b> một ngày với <b>{fmt(tG, 1)} giờ công</b>.{cao?.dt > 0 ? ` Trong 7 ngày gần nhất, cao nhất ${thuCua(cao.ngay)} ${ddmm(cao.ngay)}: ${tienChu(cao.dt)}, thấp nhất ${thuCua(thap.ngay)} ${ddmm(thap.ngay)}: ${thap.dt > 0 ? tienChu(thap.dt) : 'không có doanh thu'}.` : ''}</p>
        <div className="chs-bd">
          {cot.map((v) => (
            <div key={v.k} className={'c' + (v.tb ? ' tb' : v.nay ? ' nay' : '')}>
              <div className="h"><em>{v.dt > 0 ? (v.dt >= 1e6 ? fmt(v.dt / 1e6, 1) : '0,' + Math.round(v.dt / 1e5)) : '0'}</em>
                <span style={{ height: `calc((100% - 20px) * ${(v.dt / max).toFixed(4)} + ${v.dt > 0 ? 2 : 0}px)` }}>{[['d', 'doi'], ['s', 'sale'], ['c', 'chinh']].map(([k, l]) => (v[k] > 0 ? <i key={k} className={l} style={{ flexGrow: v[k] }} /> : null))}</span></div>
              <b>{v.tb ? 'Tuần' : v.nay ? (d.hom_nay ? 'Nay' : thuCua(v.ngay)) : thuCua(v.ngay)}<small>{v.tb ? 'trước' : ddmm(v.ngay)}</small></b>
              <span className="d"><HinhNguoi />{fmt(v.ng, v.tb && v.ng % 1 ? 1 : 0)}</span>
              <span>{fmt(v.g, v.g >= 100 ? 0 : 1)}</span>
              <span className="dg">{v.g > 0 && v.dt > 0 ? nghin(v.dt / v.g) : '—'}</span>
            </div>))}
        </div>
        <div className="chs-bd-ten"><span>Từ trên xuống: doanh thu (triệu), ngày, số người, giờ công, doanh thu một giờ công. Cột cuối là trung bình một ngày của tuần trước.</span><span className="g"><i className="chinh" />Hàng chính<i className="sale" />Hàng sale{coDoi ? <><i className="doi" />Đội sale</> : null}</span></div>
        {coO && <p className="ghi">TikTok của cửa hàng ghi riêng, không cộng ở trên: hôm {d.hom_nay ? 'nay' : 'đó'} {tienChu(nay.o)}, tuần trước trung bình {tienChu(W.o)} một ngày.</p>}
      </section>
    </>);
}
const HinhNguoi = () => <svg viewBox="0 0 12 12" aria-hidden="true"><path d="M6 6a2.4 2.4 0 1 0 0-4.8A2.4 2.4 0 0 0 6 6zM1.6 11.2C1.8 8.6 3.6 7 6 7s4.2 1.6 4.4 4.2z" /></svg>;

// ===== 2. Nhân sự: ai làm từ mấy giờ · giờ công từng người trong tuần =====
function NhanSu({ d, x, t }) {
  const A = 420, B = 1350, P = (v) => Math.max(0, Math.min(100, ((v - A) / (B - A)) * 100)), coTen = d.xem_ten;
  const ds = d.nv.map((n, i) => ({ ...n, ten: n.ten || `${n.doi ? 'Đội sale' : 'Nhân viên'} ${i + 1}`, nay: n.ca.filter((c) => c[0] === 7), g: Array.from({ length: 8 }, (_, k) => n.ca.filter((c) => c[0] === k).reduce((s, c) => s + Math.max(0, (c[2] ?? t) - c[1]) / 60, 0)) }));
  const nay = ds.filter((n) => n.nay.length), hang = (n, them) => <span className="ng">{coTen ? <AnhNv nv={{ ma_nv: n.ma_nv, ten: n.ten, anh: n.anh, chuc_vu: n.chuc_vu }} co={30} /> : <i className="an" />}<span><b>{n.ten}</b><small>{them}</small></span></span>;
  return (
    <>
      <section className="chs-khoi">
        <h3>{d.hom_nay ? 'Ca làm hôm nay' : `Ca làm ngày ${ddmm(d.ngay)}`}</h3>
        <p>{nay.length ? <><b>{fmt(nay.length)} người</b> có chấm công, <b>{fmt(x.gio, 1)} giờ công</b>{d.hom_nay ? ` tới ${gioPhut(t)}` : ' cả ngày'}.</> : 'Chưa có ai chấm công.'}</p>
        <div className="chs-ca">
          {nay.map((n) => (
            <div key={n.p} className={n.doi ? 'doi' : ''}>
              {hang(n, n.nay.map((c) => gioPhut(c[1]) + ' – ' + (c[2] == null ? 'đang làm' : gioPhut(c[2]))).join(', '))}
              <span className="tr">{n.nay.map((c, i) => <i key={i} className={c[2] == null ? 'mo' : ''} style={{ left: P(c[1]) + '%', width: Math.max(1, P(c[2] ?? t) - P(c[1])) + '%' }} />)}<u style={{ left: P(t) + '%' }} /></span>
            </div>))}
          {nay.length > 0 && <div className="moc"><span /><span className="tr">{[8, 11, 14, 17, 20].map((h) => <em key={h} style={{ left: P(h * 60) + '%' }}>{h}h</em>)}</span></div>}
        </div>
      </section>
      <section className="chs-khoi">
        <h3>Giờ công từng người, 8 ngày gần nhất</h3>
        <p>Tuần trước trung bình <b>{fmt(d.tuan.g, 1)} giờ công</b> một ngày.</p>
        <div className="chs-bang">
          <div className="dau"><span>Người</span>{d.ngay8.map((v) => <em key={v.ngay}>{thuCua(v.ngay)}<small>{ddmm(v.ngay)}</small></em>)}<em>Tổng</em></div>
          {ds.map((n) => <div key={n.p}><span className="ng1"><b>{n.ten}</b><small>{n.doi ? 'Đội sale' : chucVu(n.chuc_vu)}</small></span>{n.g.map((g, i) => <em key={i} className={g >= 12 ? 'g3' : g >= 8 ? 'g2' : g > 0 ? 'g1' : ''}>{g > 0 ? fmt(g, g >= 9.95 ? 0 : 1) : ''}</em>)}<em className="t">{fmt(n.g.reduce((s, g) => s + g, 0), 0)}</em></div>)}
        </div>
      </section>
    </>);
}

// ===== 3. Hàng hóa: bán gì · còn bao nhiêu =====
const N4 = [['bh_c', 'Mũ bảo hiểm chính'], ['bh_s', 'Mũ bảo hiểm sale'], ['nv_c', 'Nón vải chính'], ['nv_s', 'Nón vải sale']];
function Hang({ d }) {
  const [kh, setKh] = useState('1'), n4 = d.nhom4 || {}, v = (k) => { const o = n4[k] || {}; return { dt: n0(o['d' + kh]), n: n0(o['n' + kh]) }; };   // kh: 0 ngày đang xem · 1 tuần này (thứ Hai tới ngày đang xem) · 7 tuần trước
  const soNg = kh === '7' ? 7 : kh === '1' ? ((new Date(d.ngay + 'T12:00:00Z').getUTCDay() + 6) % 7) + 1 : 1;
  const T = N4.reduce((s, [k]) => s + v(k).dt, 0), TN = N4.reduce((s, [k]) => s + v(k).n, 0), ton = d.ton || {}, tg = n0(ton.bh?.ton) + n0(ton.nv?.ton), ngayBan = N4.reduce((s, [k]) => s + n0(n4[k]?.n7), 0) / 7;
  const sp = [...d.sp].filter((p) => p['n' + kh] > 0).sort((a, b) => b['n' + kh] - a['n' + kh] || b['d' + kh] - a['d' + kh]).slice(0, 10);
  return (
    <>
      <section className="chs-khoi">
        <h3>Hàng đang có ở cửa hàng</h3>
        <div className="chs-ton">
          <div><b>{fmt(tg)}</b><span>cái, tổng tồn kho</span></div>
          <div><b>{fmt(n0(ton.bh?.ton))}</b><span>mũ bảo hiểm, {fmt(n0(ton.bh?.mau))} mẫu</span></div>
          <div><b>{fmt(n0(ton.nv?.ton))}</b><span>nón vải, {fmt(n0(ton.nv?.mau))} mẫu</span></div>
        </div>
        <p>{ngayBan > 0 ? <>Tuần trước bán trung bình <b>{fmt(ngayBan, 1)} cái</b> một ngày{d.het > 0 ? <>. Trong {fmt(d.so_mau_ban)} mẫu bán được từ đầu tuần trước có <b className="giam">{fmt(d.het)} mẫu đã hết hàng</b></> : ', chưa mẫu nào đang bán bị hết hàng'}.</> : 'Tuần trước không bán được sản phẩm nào.'}</p>
      </section>
      <section className="chs-khoi">
        <header><h3>Hàng bán được</h3><div className="chs-seg nho" role="group" aria-label="Thời gian">{[['0', d.hom_nay ? 'Hôm nay' : ddmm(d.ngay)], ['1', 'Tuần này'], ['7', 'Tuần trước']].map(([k, ten]) => <button key={k} type="button" className={kh === k ? 'on' : ''} aria-pressed={kh === k} onClick={() => setKh(k)}>{ten}</button>)}</div></header>
        <p><b>{fmt(TN)} cái, {tienChu(T)}</b>{soNg > 1 ? `, trung bình ${tienChu(T / soNg)} một ngày` : ''}{kh === '1' ? ` (từ ${ddmm(d.tuan.tu1)} đến ${ddmm(d.ngay)})` : kh === '7' ? ` (${ddmm(d.tuan.tu)} đến ${ddmm(d.tuan.den)})` : ''}.</p>
        <div className="chs-n4">{N4.map(([k, ten]) => <div key={k} className={k}><span>{ten}</span><b>{fmt(v(k).n)}<i>cái</i></b><small>{tienNgan(v(k).dt)}{T > 0 ? ` · ${fmt((100 * v(k).dt) / T)}%` : ''}</small><u style={{ width: (T > 0 ? Math.max(0, Math.min(100, (100 * v(k).dt) / T)) : 0) + '%' }} /></div>)}</div>
        {sp.length > 0 && <div className="chs-sp">{sp.map((p) => (
          <div key={p.g}><span className="a">{p.hinh ? <img src={p.hinh} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.visibility = 'hidden'; }} /> : null}</span>
            <span className="t"><b>{p.g}</b><small>{p.ng === 'BH' ? 'Mũ bảo hiểm' : 'Nón vải'}, hàng {p.sale ? 'sale' : 'chính'} · {tienNgan(p['d' + kh])}</small></span>
            <span className="s"><b>{fmt(p['n' + kh])}</b><small>đã bán</small></span><span className={'s' + (p.ton <= 0 ? ' het' : p.ton <= 2 ? ' it' : '')}><b>{p.ton <= 0 ? 'Hết' : fmt(p.ton)}</b><small>còn lại</small></span></div>))}</div>}
      </section>
    </>);
}

// ===== 4. Cửa hàng nhắn: chia sẻ bán hàng · báo sự việc · phiếu hỗ trợ =====
const LOAI_SV = { HANG_CHENH: 'Hàng chênh lệch', TAI_SAN_KHONG_DAT: 'Tài sản không đạt', TIEN_LECH: 'Tiền chênh lệch' };
const TT = { MOI_TAO: 'Mới báo', DA_TIEP_NHAN: 'Đã tiếp nhận', DANG_XU_LY: 'Đang xử lý', DA_PHAN_HOI: 'Đã phản hồi', HOAN_TAT: 'Đã xong', MOI: 'Mới báo', PB_XONG: 'Phòng ban đã xử lý', HUY: 'Đã hủy' };
const lucVn = (iso) => { const v = new Date(new Date(iso).getTime() + 7 * 3600000).toISOString(); return v.slice(11, 16) + ', ' + ddmm(v.slice(0, 10)); };
function Nhan({ d }) {
  const [mo, setMo] = useState({});
  if (!d.nhan?.length) return <div className="chs-ct-cho">Hai tuần qua cửa hàng chưa gửi chia sẻ hay báo việc gì.</div>;
  return (
    <div className="chs-nhan">
      {d.nhan.map((n, i) => {
        const day = mo[i] ?? i === 0, y = Array.isArray(n.y) ? n.y : [], can = (Array.isArray(n.can) ? n.can : []).filter(Boolean);
        return (
          <article key={i} className={n.loai}>
            <header><b>{n.loai === 'cs' ? `Chia sẻ bán hàng ngày ${ddmm(n.ngay)}` : n.loai === 'sv' ? LOAI_SV[n.kieu] || 'Báo sự việc' : `Phiếu hỗ trợ${n.tieu_de ? ', ' + n.tieu_de : ''}`}</b><span>{lucVn(n.luc)}{n.nguoi ? ' · ' + n.nguoi : ''}</span></header>
            {n.loai === 'sv' && n.tieu_de && <p className="td">{n.tieu_de}</p>}
            {n.mo && <p>{n.mo}</p>}
            {can.length > 0 && <p className="can"><b>Cần hỗ trợ:</b> {can.join(' ')}</p>}
            {day && y.length > 0 && <dl>{y.map((q, k) => <div key={k}><dt>{q.chu_de}</dt><dd>{q.noi_dung}</dd></div>)}</dl>}
            {y.length > 0 && <button type="button" onClick={() => setMo((m) => ({ ...m, [i]: !day }))}>{day ? 'Thu gọn' : 'Xem đầy đủ'}</button>}
            {n.tl && <p className="tl"><b>Phản hồi:</b> {n.tl}</p>}
            {n.tt && <em className={/HOAN_TAT|PB_XONG/.test(n.tt) ? 'xong' : ''}>{TT[n.tt] || 'Đang xử lý'}</em>}
          </article>);
      })}
    </div>);
}
