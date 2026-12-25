// NEW - 3.243.0: HỒ SƠ CỬA HÀNG TRONG NGÀY — lớp phủ toàn màn, mở từ mọi trang bằng ctx.moCh(ma, ngay). RPC fn_nc_hs (SQL 404)
//   Thứ tự đọc: nhận định và doanh thu · một ngày ở cửa hàng (đường leo doanh thu + ca từng người) · nhân sự · hàng hóa · so sánh · ghi nhận khác.
//   Số chính = doanh thu cửa hàng (khớp mọi màn). Phép tính có giờ công dùng tổng cửa hàng và đội sale đứng tại đó, vì người của đội cũng chấm công tại cửa hàng.
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Sel, DateBox } from '../../../lib/ui.jsx';
import { IcIn } from '../../../lib/icons.jsx';
import { NHOM_CH, congNgay, ddmm, donChu, fmt, n0, ngayVN, thuCua, tienChu, useHep, useLui, useTaiPt } from '../chung.js';
import { AnhNv, CoCau4, DaiLech, Dang, Khung, Lech, Loi, Nhom, O4, XEP, XepChip, chucVu } from './bo.jsx';
import { NGAY_THAT, buocDep, coDau, ghiUoc, lechPt, so1, tenDoi, tenGon, thuDai, tr, useRong, useSap } from './hs_chung.jsx';
import { CHU_TT, DauTT, coHai, gioCa, laTT } from './ncdh_chung.jsx';
import DongNgay from './hs_dong.jsx';
import { HetHang, LuoiSp, NganSp } from './hs_sp.jsx';
import './nchs.css';

const InToCuaHang = lazy(() => import('../../bcdt/in/InToCuaHang.jsx'));   // NEW: tờ A4 hai mặt của cửa hàng đang xem

// cửa hàng có TikTok đáng kể: máy chủ xét trên 28 ngày (tong.co_tt), chưa có khóa thì xét trong ngày
const phatTT = (d) => laTT({ ...d.tong, co_tt: d.tong?.co_tt ?? d.co_tt });
const MUC = [['tq', 'Tổng quan'], ['dong', 'Một ngày'], ['ns', 'Nhân sự'], ['hang', 'Hàng hóa'], ['ss', 'So sánh'], ['khac', 'Ghi nhận khác']];

export default function HoSoNgay({ ma: ma0, ngay: ngay0, ctx, dong }) {
  const [xem, setXem] = useState({ ma: ma0, ngay: ngay0 });
  const [lui, setLui] = useState([]);              // các hồ sơ đã qua, để quay lại
  const [sp, setSp] = useState(null);
  const [moTo, setMoTo] = useState(false);         // hộp In tờ này
  const [lan, setLan] = useState(0);
  const [muc, setMuc] = useState('tq');
  const cuon = useRef(null);
  const { ma, ngay } = xem;
  const s = useTaiPt(true, 'fn_nc_hs', { p_token: ctx.user.token, p_ma: ma, p_ngay: ngay }, [ma, ngay, ctx.lan, lan].join('|'));
  const d = s.d, khop = d && d.ma === ma && d.ngay === ngay;

  const toi = useCallback((m, n) => { setXem((c) => { if (m !== c.ma) { setLui((l) => [...l, c]); cuon.current?.scrollTo({ top: 0 }); } return { ma: m, ngay: n }; }); setSp(null); }, []);
  const doiNgay = useCallback((n) => { if (n && n <= ctx.homNay) toi(ma, n); }, [ma, ctx.homNay, toi]);

  // nút / cử chỉ quay lại của máy: đóng ngăn sản phẩm trước, rồi về hồ sơ trước đó, hết thì mới đóng hồ sơ
  const lui1 = () => { const c = lui[lui.length - 1]; if (!c) return false; setLui((l) => l.slice(0, -1)); setXem(c); setSp(null); return true; };
  useLui(() => { if (moTo) { setMoTo(false); return true; } if (lui1()) return true; dong(); return false; });
  // khóa cuộn nền, trả tiêu điểm khi đóng
  useEffect(() => {
    const truoc = document.activeElement, cu = document.body.style.overflow;
    document.body.style.overflow = 'hidden'; cuon.current?.focus();
    return () => { document.body.style.overflow = cu; truoc?.focus?.(); };
  }, []);
  useEffect(() => {
    const k = (e) => {
      if (moTo) return;   // hộp in tự nghe phím Esc của nó
      if (e.key === 'Escape' && document.querySelector('.nchs .sel-pop-fixed')) { cuon.current?.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); return; }   // đang mở danh sách cửa hàng thì chỉ đóng danh sách
      if (e.key === 'Escape') { if (sp) setSp(null); else dong(); return; }
      if (e.target.closest?.('input, textarea, .sel') || e.metaKey || e.ctrlKey || e.altKey || sp) return;
      if (e.key === 'ArrowLeft') doiNgay(congNgay(ngay, -1));
      if (e.key === 'ArrowRight') doiNgay(congNgay(ngay, 1));
    };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [sp, dong, doiNgay, ngay, moTo]);
  // mục đang đọc
  useEffect(() => { const e = cuon.current?.querySelector('.nchs-muc button.on'), n = e?.parentElement; if (n && n.scrollWidth > n.clientWidth) n.scrollTo({ left: e.offsetLeft - 14 }); }, [muc]);
  const theoCuon = () => { const g = cuon.current; if (!g) return; let m = 'tq'; MUC.forEach(([k]) => { const e = g.querySelector('#nchs-' + k); if (e && e.offsetTop - g.scrollTop < 190) m = k; }); if (g.scrollTop + g.clientHeight > g.scrollHeight - 8) m = 'khac'; setMuc(m); };
  const den = (k) => { const g = cuon.current, e = g?.querySelector('#nchs-' + k); if (e) g.scrollTo({ top: k === 'tq' ? 0 : e.offsetTop - 118, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };

  const tenCh = (m) => ctx.dsChTat?.find((c) => c.ma === m)?.ten || (d?.ma === m ? d.ten : m);
  const cuoi = lui[lui.length - 1];
  const kvIn = ctx.laTat ? ctx.dsChTat?.find((c) => c.ma === ma)?.kv : ctx.kv;   // đang xem Toàn hệ thống: lấy khu vực của chính cửa hàng

  return createPortal(
    <div className="nchs sc5-hs" role="dialog" aria-modal="true" aria-label={'Hồ sơ cửa hàng ' + tenCh(ma)} tabIndex={-1} ref={cuon} onScroll={theoCuon}>
      <div className="nchs-dau">
        <div className="nchs-dau-1">
          <div className="nchs-ten">
            {cuoi && <button type="button" className="nchs-lui" onClick={lui1}><svg viewBox="0 0 16 16"><path d="M10 3L5 8l5 5" /></svg>{tenGon(tenCh(cuoi.ma))}</button>}
            <div className="nchs-ten-h"><h1>{tenGon(tenCh(ma))}</h1>{khop && phatTT(d) && <DauTT />}{khop && d.xep && <XepChip xep={d.xep} />}</div>
            <span>{ma}{khop ? ` · ${NHOM_CH[d.nhom] || d.nhom || ''}${d.dia_chi ? ' · ' + d.dia_chi : ''}` : ''}</span>
          </div>
          <div className="nchs-dk">
            <div className="nc-buoc">
              <button type="button" aria-label="Ngày trước" title="Ngày trước (phím ←)" onClick={() => doiNgay(congNgay(ngay, -1))}><svg viewBox="0 0 16 16"><path d="M10 3L5 8l5 5" /></svg></button>
              <DateBox label={thuCua(ngay)} value={ngay} max={ctx.homNay} onChange={(v) => v && doiNgay(v > ctx.homNay ? ctx.homNay : v)} />
              <button type="button" aria-label="Ngày sau" title="Ngày sau (phím →)" disabled={ngay >= ctx.homNay} onClick={() => doiNgay(congNgay(ngay, 1))}><svg viewBox="0 0 16 16"><path d="M6 3l5 5-5 5" /></svg></button>
            </div>
            <div className="nchs-sel"><Sel value={ma} onChange={(v) => v && v !== ma && toi(v, ngay)} timKiem options={(ctx.dsChTat?.some((c) => c.ma === ma) ? ctx.dsChTat : [{ ma, ten: tenCh(ma) }, ...(ctx.dsChTat || [])]).map((c) => ({ value: c.ma, label: tenGon(c.ten), sub: c.ma }))} /></div>
            {kvIn && <button type="button" className="nchs-in" aria-label="In tờ này" title="In tờ A4 hai mặt của cửa hàng này" onClick={() => setMoTo(true)}><IcIn /><span>In tờ này</span></button>}
            <button type="button" className="nchs-dong" aria-label="Đóng hồ sơ" title="Đóng (Esc)" onClick={dong}><svg viewBox="0 0 16 16"><path d="M4 4l8 8M12 4l-8 8" /></svg></button>
          </div>
        </div>
        <nav className="nchs-muc" aria-label="Mục trong hồ sơ">{MUC.map(([k, t]) => <button key={k} type="button" className={muc === k ? 'on' : ''} onClick={() => den(k)}>{t}</button>)}</nav>
        {s.dang && <i className="nchs-chay" />}
      </div>
      <main className={'nchs-than' + (d && !khop ? ' cu' : '')}>
        {s.loi && <Loi chu={'Không mở được hồ sơ: ' + s.loi} thuLai={() => setLan((x) => x + 1)} />}
        {!d && !s.loi && <Dang chu="Đang lập hồ sơ cửa hàng…" />}
        {d && <NoiDung d={d} ctx={ctx} toi={toi} doiNgay={doiNgay} moSp={setSp} />}
      </main>
      {sp && d && <NganSp d={d} g={sp} token={ctx.user.token} dong={() => setSp(null)} moCh={(m) => toi(m, ngay)} />}
      {moTo && <Suspense fallback={null}><InToCuaHang user={ctx.user} kv={kvIn} ma={ma} tenCh={tenCh(ma)} homNay={ctx.homNay} baoToast={ctx.baoToast} dong={() => setMoTo(false)} /></Suspense>}
    </div>, document.body);
}

function NoiDung({ d: d0, ctx, toi, doiNgay, moSp }) {
  const d = d0.ns ? d0 : { ...d0, ns: [] };      // máy chủ không gửi tên người cho tài khoản không được xem
  return (
    <>
      <TongQuan d={d} />
      <section id="nchs-dong"><Khung ten={d.hom_nay && d.tam_tinh ? 'Hôm nay, từ lúc mở cửa' : 'Một ngày ở cửa hàng'} y={cauNgay(d)} giup="Mỗi bậc của đường hồng là một đơn hàng đúng giờ phút bán. Đoạn nằm ngang là lúc không có đơn nào. Đường vàng đứt là doanh thu cộng dồn trung bình của 28 ngày trước. Thanh ngang bên dưới là ca làm của từng người trên cùng trục giờ. Hàng Phát trực tiếp (nếu có) lấy từ giờ bắt đầu và kết thúc từng phiên trên TikTok của cửa hàng.">
        <DongNgay d={d} chonSp={moSp} /></Khung></section>
      <NhanSu d={d} doiNgay={doiNgay} />
      <HangHoa d={d} moSp={moSp} />
      <SoSanh d={d} toi={toi} doiNgay={doiNgay} />
      <Khac d={d} />
      <footer className="nchs-chan">Doanh thu là thành tiền mũ bảo hiểm và nón vải tại cửa hàng, không tính túi và phụ kiện{n0(d.tong.dt_pk) > 0 ? ` (phụ kiện trong ngày ${tienChu(d.tong.dt_pk)})` : ''}. Giờ công gồm giờ đã duyệt, chờ duyệt và chưa giải trình.{ghiUoc(d.ngay)}{d.ton_luc ? ` Tồn kho lúc ${gioNgay(d.ton_luc)}.` : ''}{d.cap_nhat ? ` Số bán cập nhật ${gioNgay(d.cap_nhat)}.` : ''}</footer>
    </>);
}
const gioNgay = (iso) => { const x = new Date(new Date(iso).getTime() + 7 * 3600000).toISOString(); return x.slice(11, 16) + ' ' + ddmm(x.slice(0, 10)); };

// ===== câu kết luận của khối "Một ngày" =====
function cauNgay(d) {
  const g = (d.gio || []).filter((x) => n0(x.don) > 0); if (!g.length) return d.tam_tinh ? 'Chưa có đơn nào tính đến lúc này.' : 'Cả ngày không có đơn nào tại cửa hàng.';
  const tong = n0(d.tong.dt_diem), dinh = [...g].sort((a, b) => n0(b.dt) - n0(a.dt))[0];
  // ba giờ liền nhau bán nhiều nhất
  let tot = { v: 0 }; (d.gio || []).forEach((x, i, a) => { const v = a.slice(i, i + 3).reduce((t, y) => t + n0(y.dt), 0); if (v > tot.v) tot = { v, h: x.h }; });
  const sang = (d.gio || []).filter((x) => x.h < 12).reduce((t, x) => t + n0(x.dt), 0);
  if (g.length <= 2) return `Cả ngày chỉ bán được vào khung ${g.map((x) => `${x.h}–${x.h + 1} giờ`).join(' và ')}.`;
  return `Ba giờ từ ${tot.h} đến ${tot.h + 3} giờ mang về ${fmt((tot.v / tong) * 100)}% doanh thu${n0(d.tong.dt_doi) > 0 ? ' của cửa hàng và đội sale' : ''}; buổi sáng chiếm ${fmt((sang / tong) * 100)}%, giờ cao nhất là ${dinh.h}–${dinh.h + 1} giờ với ${tienChu(dinh.dt)}.`;
}

// ===== 1. Tổng quan: số chính · nhận định · các mốc =====
const MOC = [['cung_thu'], ['truoc'], ['tb7'], ['tu_sale'], ['t11']];
function TongQuan({ d }) {
  const t = d.tong, m = d.moc || {}, doi = n0(t.dt_doi) > 0, x = d.xh || {};
  const ds = MOC.map(([k]) => (m[k] ? { k, ...m[k], v: lechPt(t.dt, m[k].dt) } : null)).filter(Boolean);
  const maxV = Math.min(200, Math.max(40, ...ds.map((q) => Math.abs(q.v ?? 0))));
  const [dau, ...con] = d.nhan_dinh || [];
  const tenMoc = { cung_thu: 'Trung bình 4 tuần cùng thứ', truoc: 'Hôm trước', tb7: 'Trung bình 7 ngày trước', t11: 'Trung bình tháng 11', tu_sale: 'Trung bình từ 08/12' };   // cùng cách gọi với trang Điều hành
  return (
    <section id="nchs-tq" className="nchs-tq">
      <div className="nchs-so">
        <span className="nchs-so-ngay">{thuDai(d.ngay)}, {ngayVN(d.ngay)}{(d.su_kien || []).filter((e) => e.ngay <= d.ngay && e.den >= d.ngay).map((e) => ' · ' + e.ten).join('')}</span>
        <span className="nchs-so-nhan">Doanh thu cửa hàng{d.tam_tinh ? ` tới ${d.nhip?.den_gio}` : ''}{d.ngay < NGAY_THAT ? ' (ước tính)' : ''}</span>
        <b className="nchs-so-lon">{n0(t.dt) >= 1e6 ? fmt(t.dt / 1e6, 2) : fmt(n0(t.dt) / 1000)}<i>{n0(t.dt) >= 1e6 ? 'triệu đồng' : n0(t.dt) > 0 ? 'nghìn đồng' : 'đồng'}</i></b>
        {doi && <div className="nchs-diem">
          <div className="nchs-diem-thanh" aria-hidden="true"><i style={{ flexGrow: n0(t.dt) || 0.001 }} /><i className="doi" style={{ flexGrow: n0(t.dt_doi) }} /></div>
          <span><em>{tenDoi(t.doi)} đứng tại đây</em><b>{tr(t.dt_doi)}</b></span>
          <span><em>Tổng cửa hàng và đội sale</em><b>{tr(t.dt_diem)}</b></span>
        </div>}
        <dl className="nchs-chiso">
          <div><dt>Số đơn</dt><dd>{fmt(t.don)}</dd></div><div><dt>Giá trị mỗi đơn</dt><dd>{tr(t.gtd)}</dd></div>
          <div><dt>Số sản phẩm</dt><dd>{fmt(t.sl)}</dd></div><div><dt>Giá mỗi sản phẩm</dt><dd>{tr(t.gia)}</dd></div>
          <div><dt>Giờ công của {fmt(t.nv)} người</dt><dd>{so1(t.gio)}</dd>{n0(t.gio_cho) > 0 && <small>{so1(t.gio_cho)} giờ chờ duyệt</small>}{n0(t.gio_chua) > 0 && <small>{so1(t.gio_chua)} giờ chưa giải trình</small>}</div><div><dt>Doanh thu mỗi giờ công</dt><dd>{n0(t.dt_diem) > 0 ? tr(t.dt_gio) : '—'}</dd>{doi && <small>tính cả đội sale</small>}{coHai(t) && <small className="onl" title={CHU_TT}>cả TikTok {tr(gioCa(t))}</small>}</div>
        </dl>
        {x.h ? <p className="nchs-hang">Đứng thứ <b>{x.h}</b> trong {x.so} cửa hàng khu vực, thứ <b>{x.hn}</b> trong {x.sn} cửa hàng {d.la_sale ? 'trong' : 'ngoài'} chiến dịch sale.</p> : null}
      </div>
      <div className="nchs-nd">
        <h2>{donChu(dau?.chu) || 'Chưa đủ số liệu để nhận định.'}</h2>
        {con.length > 0 && <ul>{con.map((c, i) => <li key={i} className={c.huong}>{donChu(c.chu)}</li>)}</ul>}
      </div>
      <div className="nchs-moc">
        <h3>{d.tam_tinh ? 'So với bình thường' : 'So với trước'}</h3>
        {d.tam_tinh && d.nhip && <div className="nchs-moc-d chinh"><span>Tới cùng giờ, trung bình 28 ngày</span><b>{tr(d.nhip.dt_moc)}</b><DaiLech v={lechPt(t.dt, d.nhip.dt_moc)} max={100} /></div>}
        {ds.map((q) => <div key={q.k} className={'nchs-moc-d' + (q.k === 'cung_thu' && !d.tam_tinh ? ' chinh' : '')}><span>{tenMoc[q.k]}</span><b>{tr(q.dt)}</b>{d.tam_tinh ? <em className="nchs-canay">cả ngày</em> : <DaiLech v={q.v} max={maxV} />}</div>)}
        {d.xep && <div className="nchs-ly">
          <h3>Vì sao xếp {XEP[d.xep].ngan.toLowerCase()}</h3>
          {d.truoc?.xep && d.truoc.xep !== d.xep && <p>Hôm trước xếp {XEP[d.truoc.xep]?.ngan.toLowerCase()}.</p>}
          {(d.ly_do || []).length ? <ul>{d.ly_do.map((l, i) => <li key={i} className={l.tot === true ? 'tot' : l.tot === false ? 'xau' : ''}>{donChu(l.chu)}</li>)}</ul> : <p>Không có chỉ số nào lệch đáng kể so với bình thường.</p>}
        </div>}
      </div>
    </section>);
}

// ===== 2. Nhân sự và hiệu quả giờ công =====
function NhanSu({ d, doiNgay }) {
  const t = d.tong, doi = n0(t.dt_doi) > 0, th = d.thuong || {}, ng = d.nhom_gio || {}, dc = d.gio_cung_dt, hai = coHai(t);
  const nhomTT = ng.loai === 'tt';      // cửa hàng có phát trực tiếp chỉ so với nhóm có phát trực tiếp (máy chủ trả mức ở giữa của nhóm, đủ hai cách tính)
  // ca = doanh thu mỗi giờ công tính cả TikTok (vẽ nối tiếp trên cùng một thanh)
  const thanh = [
    { ten: 'Ngày này', v: t.dt_gio, ca: hai ? gioCa(t) : null, chinh: true, phu: doi ? 'cửa hàng và đội sale' : null },
    { ten: 'Chính cửa hàng, trước đây', v: n0(th.n) >= 3 ? th.dt_gio : null, ca: th.dt_gio_ca, phu: `trung bình ${fmt(th.n)} ngày ${doi ? 'có' : 'không có'} đội sale` },
    { ten: 'Cửa hàng cùng cỡ', v: ng.canh, ca: ng.canh_ca, phu: `${fmt(ng.so_canh)} cửa hàng, cùng ngày` },
    nhomTT ? { ten: 'Cửa hàng có phát trực tiếp', v: ng.nhom, ca: ng.nhom_ca, phu: `mức ở giữa của ${fmt(ng.so_nhom)} cửa hàng ${doi ? 'có' : 'không có'} đội sale, cùng ngày` }
      : { ten: d.la_sale ? 'Cửa hàng trong chiến dịch sale' : 'Cửa hàng ngoài chiến dịch sale', v: ng.nhom, phu: `${fmt(ng.so_nhom)} cửa hàng ${doi ? 'có đội sale' : 'không có đội sale'}, cùng ngày` },
  ].filter((x) => x.v != null);
  thanh.forEach((x) => { if (!(n0(x.ca) > n0(x.v) * 1.02)) x.ca = null; });
  const maxT = Math.max(1, ...thanh.map((x) => Math.max(n0(x.v), n0(x.ca))));
  const ty = n0(th.n) >= 3 && th.dt_gio ? n0(t.dt_gio) / n0(th.dt_gio) : null, tyN = nhomTT ? (ng.nhom_ca ? n0(gioCa(t)) / n0(ng.nhom_ca) : null) : ng.nhom ? n0(t.dt_gio) / n0(ng.nhom) : null;
  const hep = useHep(), it = d.ns.length <= 3;      // ít người: ba khối cùng hàng, giờ vào ra nằm dưới tên
  const ss = (v) => (v >= 1.08 ? 'cao hơn' : v <= 0.92 ? 'thấp hơn' : 'ngang');
  // cửa hàng có TikTok: chỉ nói thấp hơn khi cả hai cách tính đều thấp hơn
  const tyCa = n0(th.n) >= 3 && th.dt_gio_ca ? gioCa(t) / th.dt_gio_ca : null, soNhom = nhomTT && tyN ? `, ${ss(tyN)} các cửa hàng có phát trực tiếp khác` : '';
  const cauHai = !(ty != null && ty <= 0.92) ? '' : tyCa != null && tyCa <= 0.92 ? ' So với chính cửa hàng trước đây, cả hai cách tính đều thấp hơn.' : ' Chưa tính TikTok thì thấp hơn trước đây, nhưng một phần giờ công dùng cho phát trực tiếp nên chưa thể nói là kém hiệu quả.';
  const y = !(n0(t.gio) > 0) ? 'Chưa có giờ công được ghi nhận trong ngày.'
    : `${so1(t.gio)} giờ công của ${fmt(t.nv)} người${n0(t.gio_cho) > 0 ? `, trong đó ${so1(t.gio_cho)} giờ chờ duyệt` : ''}. ${hai && phatTT(d) ? `Mỗi giờ công bán được ${tienChu(t.dt_gio)}, tính cả TikTok là ${tienChu(gioCa(t))}${soNhom}.${cauHai}` : n0(t.dt_diem) > 0 ? `Mỗi giờ công bán được ${tienChu(t.dt_gio)}${ty ? `, ${ss(ty)} bình thường` : ''}${tyN ? `${ty ? ' và ' : ', '}${ss(tyN)} các cửa hàng cùng nhóm` : ''}.` : 'Chưa có đơn nào trong số giờ này.'}`;
  return (
    <section id="nchs-ns" className={it ? 'nchs-ns3' : 'nchs-2'}>
      <Khung ten="Ai làm trong ngày" y={y} giup="Doanh thu ước tính của một người là doanh thu từng khung giờ chia theo giờ có mặt, vì đơn hàng không ghi người bán. Số này chỉ để tham khảo, không dùng để đánh giá thành tích.">
        {d.xem_ten === false && d.ns_cv?.length > 0 ? <BangCv d={d} /> : d.co_ns ? <BangNs d={d} gon={it} /> : <p className="nchs-khong">Đang chờ dữ liệu từng người. Tổng giờ công đã duyệt: {so1(t.gio)} giờ, {fmt(t.nv)} người.</p>}
      </Khung>
      <div className="nchs-cot">
        <Khung gap="hs-gio" ten="Doanh thu mỗi giờ công" y={hep && hai ? `${tienChu(t.dt_gio)}, tính cả TikTok là ${tienChu(gioCa(t))}.` : hep && ty ? `${tienChu(t.dt_gio)}, ${ss(ty)} bình thường của chính cửa hàng (${tienChu(th.dt_gio)}).` : null} giup={"Lấy doanh thu của cửa hàng cộng đội sale đứng tại đó, chia cho tổng giờ công, vì người của đội cũng chấm công tại cửa hàng. Ngày có đội sale chỉ so với ngày có đội sale, ngày không có chỉ so với ngày không có." + (hai ? ' Nhân viên phát trực tiếp cũng chấm công tại cửa hàng, nên có thêm cách tính cả TikTok; chỉ khi cả hai cách đều thấp mới nói là kém hiệu quả.' : '') + ghiUoc(congNgay(d.ngay, -28))}>
          {n0(t.gio) > 0 && thanh.length > 0 ? <div className="nchs-thanh">
            {thanh.map((x) => <div key={x.ten} className={x.chinh ? 'chinh' : ''}><span>{x.ten}{x.phu ? <small>{x.phu}</small> : null}</span><i className={x.ca != null ? 'hai' : ''}><u style={{ width: n0(x.v) > 0 ? Math.max(1.5, (n0(x.v) / maxT) * 100) + '%' : 2 }} />{x.ca != null && <u className="onl" style={{ width: ((n0(x.ca) - n0(x.v)) / maxT) * 100 + '%' }} />}</i><b>{tr(x.v)}{x.ca != null && <small>cả TikTok {tr(x.ca)}</small>}</b></div>)}
            {hai && <p><DauTT /> TikTok của cửa hàng bán <b>{tienChu(t.dt_onl)}</b> trong ngày. Nhân viên phát trực tiếp chấm công tại cửa hàng nên giờ của họ nằm trong {so1(t.gio)} giờ công này.</p>}
            {doi && t.dt_gio_quay != null && t.dt_gio_doi != null && <p>Tính riêng: nhân viên cửa hàng bán <b>{tienChu(t.dt_gio_quay)}</b> mỗi giờ công ({so1(t.gio_quay)} giờ), {tenDoi(t.doi).toLowerCase()} bán <b>{tienChu(t.dt_gio_doi)}</b> ({so1(t.gio_doi)} giờ).</p>}
          </div> : <p className="nchs-khong">Chưa đủ số liệu để tính.</p>}
        </Khung>
        <DoiChung d={d} dc={dc} doiNgay={doiNgay} />
      </div>
    </section>);
}

// tài khoản không được xem tên nhân viên: máy chủ chỉ trả số người theo chức vụ
function BangCv({ d }) {
  return (
    <table className="nchs-bang">
      <thead><tr><th className="trai">Chức vụ</th><th>Số người</th><th>Giờ công</th></tr></thead>
      <tbody>{d.ns_cv.map((x) => <tr key={(x.d || '') + x.cv}><td className="trai">{chucVu(x.cv)}{x.d ? <small>{tenDoi(x.d)}</small> : null}</td><td>{fmt(x.so)}</td><td><b>{so1(x.g)}</b></td></tr>)}</tbody>
      <tfoot><tr className="tong"><td className="trai">Tổng</td><td>{fmt(d.tong.nv)}</td><td>{so1(d.tong.gio)}</td></tr></tfoot>
    </table>);
}

function BangNs({ d, gon }) {
  const coKh = d.ns.some((n) => n.phien != null), coCho = d.ns.some((n) => n0(n.gio_cho) > 0 || n0(n.gio_chua) > 0);
  const dau = (n) => (n.ca || []).map((c) => c.vao).filter(Boolean).sort()[0] || '99';
  const [ds, th] = useSap(d.ns, { k: 'vao', f: dau, g: 1 });
  const nhom = [[ds.filter((n) => !n.doi), 'Người cửa hàng'], [ds.filter((n) => n.doi), tenDoi(d.tong.doi || d.ns.find((n) => n.doi)?.doi)]].filter((g) => g[0].length);
  const cot = 4 + (coCho ? 1 : 0) + (coKh ? 1 : 0);
  const moi = (n) => n.ngay_vao && (new Date(d.ngay) - new Date(n.ngay_vao)) / 864e5 <= 45;
  return (
    <table className={'nchs-bang nchs-bang-ns' + (gon ? ' gon' : '')}>
      <thead><tr>{th('ten', 'Nhân sự', { lop: 'trai', tang: true })}{th('vao', 'Vào – ra', { f: dau, tang: true, lop: 'an-nho c-vao' })}{coCho && th('gio_duyet', 'Đã duyệt', { lop: 'an-nho c-vao' })}{th('gio', 'Giờ công')}{coKh && th('phien', 'Khách tiếp', { lop: 'an-nho' })}{th('dt_uoc', 'Bán ước tính', { lop: 'phai' })}</tr></thead>
      {nhom.map(([g, ten]) => (
        <tbody key={ten}>
          {nhom.length > 1 && <tr className="nhom"><td colSpan={cot}>{ten}</td></tr>}
          {g.map((n) => (
            <tr key={n.ma_nv}>
              <td className="trai"><div className="nchs-nguoi"><AnhNv nv={n} co={38} phu={n.so_ngay ? `${n.so_ngay} ngày làm ở đây trong 28 ngày trước` : null} />
                <span><b>{n.ten}</b><small>{[chucVu(n.chuc_vu), moi(n) ? 'vào làm ' + ddmm(n.ngay_vao) : null, n.ch_goc ? 'từ ' + tenGon(n.ch_goc) : null].filter(Boolean).join(' · ')}</small><small className="chi-nho">{(n.ca || []).map((c) => `${c.vao || '?'}–${c.ra || '?'}`).join(', ')}</small></span></div></td>
              <td className="an-nho c-vao">{(n.ca || []).map((c, i) => <span key={i} className="nchs-ca">{c.vao || '?'} – {c.ra || (c.tt === 'dang_lam' ? 'đang làm' : '?')}{c.ly_do ? <small>{c.ly_do}</small> : null}</span>)}</td>
              {coCho && <td className="an-nho c-vao">{n0(n.gio_duyet) > 0 ? so1(n.gio_duyet) : '—'}</td>}
              <td><b>{n0(n.gio) > 0 ? so1(n.gio) : '0'}</b>{n0(n.gio_cho) > 0 && <small className="cho">{so1(n.gio_cho)} chờ duyệt</small>}{n0(n.gio_chua) > 0 && <small className="chua">{so1(n.gio_chua)} chưa giải trình</small>}{!n0(n.gio_cho) && !n0(n.gio_chua) && n0(n.gio_tb) > 0 && <small>thường {so1(n.gio_tb)}</small>}</td>
              {coKh && <td className="an-nho">{n.phien != null ? <>{fmt(n.phien)}<small>{fmt(n.mua)} mua</small></> : '—'}</td>}
              <td className="phai">{n.dt_uoc != null ? tr(n.dt_uoc) : '—'}</td>
            </tr>))}
        </tbody>))}
      <tfoot><tr className="tong"><td className="trai">Tổng {fmt(d.tong.nv)} người</td><td className="an-nho c-vao" />{coCho && <td className="an-nho c-vao">{so1(d.tong.gio_duyet)}</td>}<td>{so1(d.tong.gio)}</td>{coKh && <td className="an-nho">{fmt(d.ns.reduce((s, n) => s + n0(n.phien), 0))}</td>}<td className="phai">{tr(d.tong.dt_diem)}</td></tr></tfoot>
    </table>);
}

function DoiChung({ d, dc, doiNgay }) {
  const doi = n0(d.tong.dt_doi) > 0;
  if (!dc) {          // ngày chưa bán được: chỉ so giờ công với những ngày có bán
    const th = d.thuong || {}, m = Math.max(1, n0(d.tong.gio), n0(th.gio));
    if (n0(th.n) < 3 || !n0(d.tong.gio)) return null;
    const c = n0(d.tong.gio) - n0(th.gio);
    return (
      <Khung gap="hs-tt" ten="Giờ công so với ngày có bán" y={`Những ngày có bán, cửa hàng dùng trung bình ${so1(th.gio)} giờ công. Ngày này ${Math.abs(c) < 1.5 ? 'dùng tương đương' : `${c > 0 ? 'nhiều hơn' : 'ít hơn'} ${so1(Math.abs(c))} giờ`}.`}>
        <div className="nchs-dc">
          <div className="nchs-dc-d nay"><span>Ngày này</span><b>{tr(d.tong.dt_diem)}</b><i><u style={{ width: (n0(d.tong.gio) / m) * 100 + '%' }} /></i><em>{so1(d.tong.gio)} giờ · {fmt(d.tong.nv)} người</em></div>
          <div className="nchs-dc-d"><span>Ngày có bán</span><b /><i><u style={{ width: (n0(th.gio) / m) * 100 + '%' }} /></i><em>{so1(th.gio)} giờ · {so1(th.nv)} người</em></div>
        </div>
      </Khung>);
  }
  const du = dc.gio_xua != null, ds = du ? dc.ngay || [] : dc.gan || dc.ngay || [];
  const lech = n0(dc.lech_gio), nho = Math.abs(lech) < Math.max(1.5, 0.08 * n0(dc.gio_xua));
  const y = du ? `Khi bán tương tự, cửa hàng thường dùng ${so1(dc.gio_xua)} giờ công với ${fmt(dc.nv_xua)} người. Ngày này ${nho ? 'dùng tương đương' : `${lech > 0 ? 'nhiều hơn' : 'ít hơn'} ${so1(Math.abs(lech))} giờ`}.${!nho && lech > 0 && phatTT(d) ? (dc.kl === 'kem' || (dc.kl === undefined && n0(dc.lech_gio_ca) >= 1.5) ? ` Tính cả TikTok cũng nhiều hơn ${so1(dc.lech_gio_ca)} giờ.` : ' Cửa hàng có phát trực tiếp nên một phần giờ thêm có thể dùng cho việc này.') : ''}`
    : `60 ngày trước chưa có đủ ngày${doi ? ' có đội sale' : ''} bán ngang mức này; dưới đây là những ngày có doanh thu gần nhất.`;
  const maxG = Math.max(1, n0(dc.gio), ...ds.map((x) => n0(x.gio)));
  return (
    <Khung gap="hs-tt" ten="Cùng doanh thu, trước đây dùng bao nhiêu giờ công" y={y} giup={`Lấy các ngày ${doi ? 'có' : 'không có'} đội sale của chính cửa hàng trong 60 ngày trước, doanh thu${doi ? ' cửa hàng và đội sale' : ''} chênh không quá ${dc.muc || 25}%, rồi lấy số nằm giữa của giờ công. Có ${dc.so_ngay} ngày phù hợp. Bấm một ngày để mở hồ sơ ngày đó.${ghiUoc([...ds.map((x) => x.ngay)].sort()[0])}`}>
      {ds.length > 0 ? <div className="nchs-dc">
        <div className="nchs-dc-d nay"><span>Ngày này</span><b>{tr(d.tong.dt_diem)}</b><i><u style={{ width: (n0(dc.gio) / maxG) * 100 + '%' }} /></i><em>{so1(dc.gio)} giờ · {fmt(dc.nv)} người</em></div>
        {ds.map((x) => <button key={x.ngay} type="button" className="nchs-dc-d" onClick={() => doiNgay(x.ngay)}><span>{thuCua(x.ngay)} {ddmm(x.ngay)}</span><b>{tr(x.dt_diem)}</b><i><u style={{ width: (n0(x.gio) / maxG) * 100 + '%' }} /></i><em>{so1(x.gio)} giờ · {fmt(x.nv)} người</em></button>)}
      </div> : <p className="nchs-khong">Chưa có ngày nào để so.</p>}
    </Khung>);
}

// ===== 3. Hàng hóa =====
const MAU4 = Object.fromEntries(O4.map(([k, , mau]) => [k, mau]));
function HangHoa({ d, moSp }) {
  const t = d.tong, h = d.hang || [], tong = n0(t.dt), co = tong > 0, vs = d.vi_sao || {};
  const top = (d.top || [])[0], topS = top && (d.sp || []).find((s) => s.g === top.g && s.cs === top.cs);
  const sale = co ? (n0(t.sale?.dt) / tong) * 100 : 0, bh = co ? (n0(t.bh?.dt) / tong) * 100 : 0;
  const y4 = co ? `${n0(t.sale?.sl) > 0 ? `Hàng sale chiếm ${fmt(sale)}% doanh thu và ${fmt((n0(t.sale?.sl) / (n0(t.sl) || 1)) * 100)}% số sản phẩm` : 'Không bán hàng sale'}; mũ bảo hiểm chiếm ${fmt(bh)}% doanh thu.` : 'Cửa hàng không bán được sản phẩm nào trong ngày.';
  const hs = Array.isArray(vs.he_so) ? vs.he_so : null, maxH = hs ? Math.max(1, ...hs.map((x) => Math.abs(n0(x.v)))) : 1;
  const coDq = n0(d.doi_ct?.n_co) >= 5 && n0(d.doi_ct?.n_khong) >= 5;
  const chuHs = (x, v) => (x.k === 'don' ? so1(v) : x.k === 'spd' ? fmt(v, 2) : tr(v));
  const ySp = (d.sp || []).length ? `${fmt(d.sp.length)} mã được bán${top && n0(top.sl) > 1 ? `; nhiều nhất là ${topS?.mau_sx || top.g} ${topS?.mau || ''} với ${fmt(top.sl)} sản phẩm` : ''}.`.replace('  ', ' ') : null;
  return (
    <section id="nchs-hang" className="nchs-khoi">
      <div className={hs || coDq ? 'nchs-2 deu' : ''}>
        <Khung ten="Bán được gì" y={y4}>
          {co && <CoCau4 giai={false} hang={[{ ten: 'Ngày này', gt: Object.fromEntries(h.map((x) => [x.k, x.dt])) }, !d.tam_tinh && h.some((x) => n0(x.dt_moc) > 0) && { ten: 'Trung bình cùng thứ', gt: Object.fromEntries(h.map((x) => [x.k, x.dt_moc])) }].filter(Boolean)} />}
          <table className="nchs-bang nchs-bang-4">
            <thead><tr><th className="trai">Nhóm hàng</th><th>Số lượng</th><th className="phai">Doanh thu</th><th>Tỷ trọng</th><th className="phai">So với trung bình cùng thứ</th></tr></thead>
            <tbody>{h.filter((x) => n0(x.sl) || n0(x.dt) || n0(x.dt_moc)).map((x) => <tr key={x.k} className={n0(x.sl) ? '' : 'mo'}><td className="trai"><i className="o" style={{ background: MAU4[x.k] }} />{String(x.ten).replace(', ', ' ')}</td><td>{fmt(x.sl)}</td><td className="phai">{n0(x.dt) ? tr(x.dt) : '—'}</td><td>{co && n0(x.dt) ? fmt((n0(x.dt) / tong) * 100) + '%' : '—'}</td><td className="phai"><span className={'nchs-pm ' + (n0(x.dt) - n0(x.dt_moc) > 0 ? 'tang' : n0(x.dt) - n0(x.dt_moc) < 0 ? 'giam' : '')}>{n0(x.dt) === n0(x.dt_moc) ? '—' : coDau(n0(x.dt) - n0(x.dt_moc))}</span></td></tr>)}
              <tr className="tong"><td className="trai">Tổng cửa hàng</td><td>{fmt(t.sl)}</td><td className="phai">{tr(t.dt)}</td><td>{co ? '100%' : '—'}</td><td className="phai">{coDau(vs.lech)}</td></tr></tbody>
          </table>
        </Khung>
        {!hs && coDq && <DoiQuay d={d} />}
        {hs && <Khung gap="hs-vs" ten={n0(vs.lech) >= 0 ? 'Vì sao doanh thu cửa hàng tăng' : 'Vì sao doanh thu cửa hàng giảm'} giup={"So với trung bình 4 tuần cùng thứ. Phần chênh lệch chia cho ba nguyên nhân: số đơn, số sản phẩm mỗi đơn và giá trung bình mỗi sản phẩm. Ba phần cộng lại đúng bằng chênh lệch." + ghiUoc(congNgay(d.ngay, -28))}
          y={d.tam_tinh ? 'Ngày chưa kết thúc nên phần này còn thay đổi.' : cauViSao(hs, vs)}>
          <div className="nchs-cau">
            {hs.map((x) => { const v = n0(x.v), w = (Math.abs(v) / maxH) * 50; return (
              <div key={x.k}><span>{donChu(x.ten)}<small>{chuHs(x, x.tu)} → {chuHs(x, x.den)}</small></span>
                <i><s /><u className={v >= 0 ? 'tang' : 'giam'} style={v >= 0 ? { left: '50%', width: w + '%' } : { right: '50%', width: w + '%' }} /></i><b className={v >= 0 ? 'tang' : 'giam'}>{coDau(v)}</b></div>); })}
            <div className="tong"><span>Chênh lệch doanh thu cửa hàng</span><i /><b>{coDau(vs.lech)}</b></div>
          </div>
          {d.sale_ct && <p className="nchs-ghi">Cửa hàng bán sale từ {ddmm(d.sale_ct.tu)}: trước đó {so1(d.sale_ct.don_truoc)} đơn mỗi ngày, từ đó {so1(d.sale_ct.don_sau)}.</p>}
        </Khung>}
      </div>
      {((d.sp || []).length > 0 || (d.sp_doi || []).length > 0) && <Khung ten="Sản phẩm đã bán" y={ySp}><LuoiSp d={d} mo={moSp} /></Khung>}
      <Khung gap="hs-het" ten={d.hom_nay ? 'Mã bán được nhưng đang hết hàng' : 'Mã bán được nhưng hết hàng ngày này'} giup="Mã đã bán từ 2 sản phẩm trở lên tại cửa hàng trong 28 ngày trước và không còn tồn trong ngày. Bấm vào mã để xem cửa hàng gần còn hàng."
        y={(d.het_hang || []).length ? `${fmt(d.het_hang.length)} mã hết hàng, khi còn hàng bán được khoảng ${tienChu(d.het_hang.reduce((s, x) => s + n0(x.mat), 0))} mỗi ngày (ước tính).` : null}><HetHang d={d} mo={moSp} /></Khung>
    </section>);
}
// cửa hàng bán ra sao vào ngày có / không có đội sale (hiện khi ngày này không tách được nguyên nhân)
function DoiQuay({ d }) {
  const q = d.doi_ct, a = n0(q.quay_co), b = n0(q.quay_khong), m = Math.max(1, a, b, n0(q.doi_tb)), v = lechPt(a, b);
  return (
    <Khung gap="hs-doi" ten="Khi có đội sale, cửa hàng bán ra sao" giup={"So doanh thu trung bình của riêng cửa hàng giữa các ngày có và không có đội sale đứng tại đây, trong 60 ngày trước. Chênh lệch có thể còn do ngày lễ hoặc cách bán thay đổi cùng lúc." + ghiUoc(congNgay(d.ngay, -60))}
      y={v == null ? null : `Ngày có đội sale, tổng cửa hàng và đội sale là ${tienChu(a + n0(q.doi_tb))}, ngày không có đội sale là ${tienChu(b)}. Khi có đội sale, đơn bán tại đây thường ghi vào đội sale nên phần ghi riêng cho cửa hàng thấp hơn.`}>
      <div className="nchs-thanh">
        <div className="chinh"><span>Cửa hàng, ngày có đội sale<small>{fmt(q.n_co)} ngày</small></span><i><u style={{ width: Math.max(1, (a / m) * 100) + '%' }} /></i><b>{tr(a)}</b></div>
        <div><span>Cửa hàng, ngày không có đội sale<small>{fmt(q.n_khong)} ngày</small></span><i><u style={{ width: Math.max(1, (b / m) * 100) + '%' }} /></i><b>{tr(b)}</b></div>
        <div className="doi"><span>Đội sale bán mỗi ngày<small>trung bình ngày có đội sale</small></span><i><u style={{ width: Math.max(1, (n0(q.doi_tb) / m) * 100) + '%' }} /></i><b>{tr(q.doi_tb)}</b></div>
      </div>
    </Khung>);
}
function cauViSao(hs, vs) {
  const cung = [...hs].filter((x) => Math.sign(n0(x.v)) === Math.sign(n0(vs.lech))).sort((a, b) => Math.abs(b.v) - Math.abs(a.v))[0];
  const nguoc = [...hs].filter((x) => Math.sign(n0(x.v)) === -Math.sign(n0(vs.lech))).sort((a, b) => Math.abs(b.v) - Math.abs(a.v))[0];
  if (!cung) return null;
  const T = n0(vs.lech) > 0, c = (x) => { const t = donChu(x.ten); return t.charAt(0).toLowerCase() + t.slice(1); };
  return `${T ? 'Tăng chủ yếu nhờ' : 'Giảm chủ yếu do'} ${c(cung)}${nguoc && Math.abs(nguoc.v) > 0.25 * Math.abs(cung.v) ? `, dù ${c(nguoc)} ${T ? 'giảm' : 'tăng'}` : ''}.`;
}

// ===== 4. So sánh =====
function SoSanh({ d, toi, doiNgay }) {
  const coDoi = (d.ngay35 || []).some((x) => n0(x.dt_doi) > 0);
  const [cd, setCd] = useState('dt');
  const x = d.xh || {}, tb = d.tb28 || {}, dct = d.doi_ct || {};
  const y35 = `28 ngày trước, cửa hàng bán trung bình ${tienChu(tb.dt)} mỗi ngày${n0(tb.khong_ban) ? `, có ${fmt(tb.khong_ban)} ngày không bán được` : ''}.`;
  const dong = [{ ma: d.ma, ten: d.ten, tb28: tb.dt, dt: d.tong.dt, dt_doi: d.tong.dt_doi, doi: d.tong.doi, dt_onl: d.tong.dt_onl, dt_gio_ca: d.tong.dt_gio_ca, don: d.tong.don, gio: d.tong.gio, nv: d.tong.nv, dt_gio: d.tong.dt_gio, minh: true }, ...(d.canh || [])];
  const [ds, th] = useSap(dong, { k: 'dt', g: -1 });
  const hon = (d.canh || []).filter((c) => n0(c.dt) > n0(d.tong.dt)).length, nc = (d.canh || []).length;
  return (
    <section id="nchs-ss" className="nchs-khoi">
      <Khung ten="35 ngày gần đây" y={y35} giup={'Mỗi cột là một ngày, bấm vào cột để mở hồ sơ ngày đó.' + ghiUoc(congNgay(d.ngay, -34))} phai={coDoi ? <Nhom nhan="Doanh thu" v={cd} chon={setCd} ds={[['dt', 'Riêng cửa hàng'], ['dt_diem', 'Cả đội sale']]} /> : null}>
        <Bd35 d={d} cd={cd} chon={doiNgay} />
        {Array.isArray(d.vi_sao?.he_so) && n0(dct.n_co) >= 5 && n0(dct.n_khong) >= 5 && <p className="nchs-ghi">Trong 60 ngày trước, cửa hàng bán trung bình {tienChu(dct.quay_co)} mỗi ngày trong {fmt(dct.n_co)} ngày có đội sale và {tienChu(dct.quay_khong)} trong {fmt(dct.n_khong)} ngày không có đội sale. Chênh lệch có thể còn do ngày lễ hoặc cách bán thay đổi cùng lúc.{ghiUoc(congNgay(d.ngay, -60))}</p>}
      </Khung>
      <Khung gap="hs-canh" ten="Cửa hàng cùng cỡ" giup={`Năm cửa hàng cùng nhóm (${d.la_sale ? 'trong' : 'ngoài'} chiến dịch sale) có doanh thu trung bình 28 ngày gần với cửa hàng này nhất.`}
        y={nc ? `${hon === 0 ? 'Bán cao nhất' : hon === nc ? 'Bán thấp nhất' : `Đứng thứ ${hon + 1}`} trong ${nc + 1} cửa hàng cùng cỡ${x.hg ? `; doanh thu mỗi giờ công đứng thứ ${x.hg} trong ${x.so_hg != null ? `${x.so_hg} cửa hàng không phát trực tiếp` : `${x.so} cửa hàng khu vực`}` : ''}.` : null}>
        <table className="nchs-bang nchs-bang-canh">
          <thead><tr>{th('ten', 'Cửa hàng', { lop: 'trai', tang: true })}{th('dt', 'Doanh thu', { lop: 'phai' })}{th('lech', 'So với trung bình 28 ngày', { f: (c) => lechPt(c.dt, c.tb28), lop: 'an-nho' })}{th('don', 'Số đơn')}{th('nv', 'Người', { lop: 'an-nho' })}{th('gio', 'Giờ công', { lop: 'an-nho' })}{th('dt_gio', 'Doanh thu mỗi giờ công', { lop: 'phai' })}</tr></thead>
          <tbody>{ds.map((c) => { const v = lechPt(c.dt, c.tb28); return (
            <tr key={c.ma} className={c.minh ? 'minh' : ''}><td className="trai">{c.minh ? <b>{tenGon(c.ten)}</b> : <button type="button" className="nchs-lk" onClick={() => toi(c.ma, d.ngay)}>{tenGon(c.ten)}</button>}{(c.minh ? phatTT(d) : c.co_tt) && <DauTT />}{n0(c.dt_doi) > 0 && <small>{tenDoi(c.doi)}: {tr(c.dt_doi)}</small>}</td>
              <td className="phai"><b>{n0(c.dt) ? tr(c.dt) : '0'}</b><small className="chi-nho"><Lech a={c.dt} b={c.tb28} /></small></td><td className="an-nho">{d.tam_tinh ? '—' : <DaiLech v={v} max={150} />}</td><td>{fmt(c.don)}</td><td className="an-nho">{fmt(c.nv)}</td><td className="an-nho">{so1(c.gio)}</td><td className="phai">{c.dt_gio != null ? tr(c.dt_gio) : '—'}{coHai(c) && <small className="onl">cả TikTok {tr(gioCa(c))}</small>}</td></tr>); })}</tbody>
        </table>
      </Khung>
    </section>);
}

function Bd35({ d, cd, chon }) {
  const ref = useRef(null), W = useRong(ref, 0), [re, setRe] = useState(null);
  const ds = d.ngay35 || [], n = ds.length, hep = W < 560;
  const T = hep ? 38 : 50, P = W - 6, TR = d.la_sale && d.bat_dau ? 38 : 24, CAO = hep ? 150 : 190, DAY = TR + CAO, H = DAY + 40;
  const gt = (x) => n0(cd === 'dt' ? x.dt : x.dt_diem);
  const max = Math.max(1, ...ds.map(gt), n0(d.tb28?.dt)) * 1.05, Y = (v) => DAY - (Math.max(0, v) / max) * CAO, o = (P - T) / Math.max(1, n), bw = Math.min(26, o * 0.72), X = (i) => T + o * i + o / 2;
  const b = buocDep(max, 4), vach = []; for (let v = b; v < max; v += b) vach.push(v);
  const sk = useMemo(() => { const m = {}; (d.su_kien || []).forEach((e) => ds.forEach((x, i) => { if (x.ngay >= e.ngay && x.ngay <= e.den) (m[i] ||= []).push(e); })); return m; }, [d]);   // eslint-disable-line react-hooks/exhaustive-deps
  const iS = d.la_sale && d.bat_dau ? ds.findIndex((x) => x.ngay === d.bat_dau) : -1;
  const tim = (e) => { const r = ref.current.getBoundingClientRect(); const i = Math.floor((e.clientX - r.left - T) / o); return i >= 0 && i < n ? i : null; };
  const q = re != null ? ds[re] : null;
  const doiCo = ds.some((x) => n0(x.dt_doi) > 0);
  return (
    <div className="nchs-35">
      <div className="nchs-dn-cg">
        <span><i className="o" style={{ background: '#D6006C' }} />Ngày đang xem</span><span><i className="o" style={{ background: '#EDB4CF' }} />Doanh thu cửa hàng</span>
        {doiCo && cd === 'dt_diem' && <span><i className="o" style={{ background: '#A9DDD6' }} />Đội sale tại cửa hàng</span>}
        {doiCo && cd === 'dt' && <span><i className="d-doi" />Ngày có đội sale</span>}
        <span><i className="d-moc" />Trung bình 28 ngày trước</span><span><i className="d-sk" />Ngày lương, ngày lễ</span>
      </div>
      <div ref={ref} style={{ height: H, position: 'relative', cursor: 'pointer' }} onPointerMove={(e) => setRe(tim(e))} onPointerLeave={() => setRe(null)} onClick={(e) => { const i = tim(e); if (i != null) chon(ds[i].ngay); }}>
        {W > 0 && <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Doanh thu 35 ngày">
          {vach.map((v) => <g key={v}><line x1={T} x2={P} y1={Y(v)} y2={Y(v)} stroke="#ECEDEF" /><text x={T - 6} y={Y(v) + 4} textAnchor="end" className="nchs-t truc">{tr(v)}</text></g>)}
          {iS >= 0 && <g><rect x={T + o * iS} y={TR - 6} width={P - T - o * iS} height={CAO + 6} fill="#FBF6EA" /><line x1={T + o * iS} x2={T + o * iS} y1={4} y2={DAY} stroke="#A8772A" strokeDasharray="3 3" /><text x={T + o * iS + (iS > n * 0.7 ? -6 : 6)} y={13} textAnchor={iS > n * 0.7 ? 'end' : 'start'} className="nchs-t dam" fill="#7A5A1F">Bắt đầu bán sale {ddmm(d.bat_dau)}</text></g>}
          <line x1={T} x2={P} y1={DAY} y2={DAY} stroke="#C4CBD2" />
          {ds.map((x, i) => { const nay = x.ngay === d.ngay, yQ = Y(n0(x.dt)), yD = Y(gt(x)); return <g key={x.ngay} opacity={re == null || re === i || nay ? 1 : 0.6}>
            {n0(x.dt) > 0 ? <rect x={X(i) - bw / 2} y={yQ} width={bw} height={Math.max(1, DAY - yQ)} rx="3" fill={nay ? '#D6006C' : '#EDB4CF'} /> : <line x1={X(i) - bw / 2} x2={X(i) + bw / 2} y1={DAY - 1} y2={DAY - 1} stroke={nay ? '#D6006C' : '#E5484D'} strokeWidth="2" />}
            {cd === 'dt_diem' && n0(x.dt_doi) > 0 && <rect x={X(i) - bw / 2} y={yD} width={bw} height={Math.max(0, yQ - yD - 2)} rx="3" fill={nay ? '#3FB6A8' : '#A9DDD6'} />}
            {cd === 'dt' && n0(x.dt_doi) > 0 && <rect x={X(i) - bw / 2} y={DAY + 3} width={bw} height="3" fill="#3FB6A8" />}
            {nay && <text x={X(i) + (i > n - 4 ? bw / 2 : 0)} y={yD - 7} textAnchor={i > n - 4 ? 'end' : 'middle'} className="nchs-t dam">{tr(gt(x))}</text>}
            {sk[i] && <path d={`M${X(i)} ${DAY + 10}l4 4-4 4-4-4z`} fill="#CBA45A" />}
            {((n - 1 - i) % 7 === 0) && <text x={X(i)} y={DAY + 34} textAnchor={i === n - 1 ? 'end' : 'middle'} dx={i === n - 1 ? o / 2 : 0} className="nchs-t truc">{ddmm(x.ngay)}</text>}
          </g>; })}
          {cd === 'dt' && n0(d.tb28?.dt) > 0 && <line x1={T} x2={P} y1={Y(d.tb28.dt)} y2={Y(d.tb28.dt)} stroke="#CBA45A" strokeWidth="1.6" strokeDasharray="5 5" />}
        </svg>}
        {q && <div className="nchs-re" style={{ top: 22, ...(X(re) > W / 2 ? { right: W - X(re) + 14 } : { left: X(re) + 14 }) }}>
          <b>{thuDai(q.ngay)} {ddmm(q.ngay)}</b><span>Cửa hàng {tr(q.dt)}, {fmt(q.don)} đơn</span>{n0(q.dt_doi) > 0 && <span>Đội sale {tr(q.dt_doi)}</span>}<span>{so1(q.gio)} giờ công, {fmt(q.nv)} người</span>{(sk[re] || []).map((e) => <span key={e.ten}>{e.ten}</span>)}</div>}
      </div>
    </div>);
}

// ===== 5. Ghi nhận khác: khách, sự vụ, câu hỏi của cửa hàng, thời tiết =====
const MUC_SV = { KHAN_CAP: ['Khẩn cấp', 'do'], QUAN_TRONG: ['Quan trọng', 'vang'], CAN_THIET: ['Cần thiết', 'xam'] };
const TT_SV = { MOI_TAO: 'chưa xử lý', MOI: 'chưa xử lý', DA_PHAN_HOI: 'đã phản hồi', DA_XU_LY_XONG: 'đã xử lý', PB_XONG: 'phòng ban đã xử lý', HOAN_TAT: 'đã hoàn tất' };
function Khac({ d }) {
  const k = d.khach || {}, w = d.thoi_tiet, sv = d.su_vu || [], bo = (d.cau_hoi || []).filter((b) => (b.cau || []).length);
  const moiSv = sv.filter((x) => x.moi).length;
  const thieu = n0(d.tong?.don) >= 4 && n0(k.mua) < 0.75 * d.tong.don;   // ghi khách thiếu so với số đơn thật: không nêu tỷ lệ mua
  const maxL = Math.max(1, ...(k.ly_do || []).map((x) => n0(x.so)));
  const traLoi = bo.flatMap((b) => b.cau).filter((c) => c.co).length, tongC = bo.flatMap((b) => b.cau).length;
  const coK = !!k.co && n0(k.phien) > 0, trong = [!coK && 'cửa hàng không ghi lượt khách', !sv.length && 'không có sự vụ nào mở', !tongC && 'chưa có câu hỏi nào gửi cửa hàng'].filter(Boolean), chuTrong = trong.join(', ');
  return (
    <section id="nchs-khac" className={'nchs-3 c' + (3 - trong.length)}>
      {trong.length > 0 && <p className="nchs-trong">{chuTrong.charAt(0).toUpperCase() + chuTrong.slice(1)}{trong.length === 3 && !w ? ' trong ngày này' : ''}.{w && !coK ? ` Thời tiết: cao nhất ${fmt(w.nhiet_max)}°, ${n0(w.gio_mua) ? `mưa ${fmt(w.gio_mua)} giờ` : 'không mưa'}.` : ''}</p>}
      {coK && <Khung ten="Khách vào cửa hàng" y={!k.co || !n0(k.phien) ? null : thieu ? `Chỉ ghi ${fmt(k.mua)} khách mua trong khi có ${fmt(d.tong.don)} đơn, nên chưa tính được tỷ lệ khách mua.` : n0(k.phien) >= 5 && n0(k.phien) === n0(k.mua) ? `${fmt(k.phien)} lượt khách, đều có mua: có thể cửa hàng chỉ ghi khách mua, nên không nêu tỷ lệ.` : k.ty_le != null ? `${fmt(k.phien)} lượt khách, ${fmt(k.ty_le)}% có mua${k.tb28?.ty_le != null ? `; 28 ngày trước là ${fmt(k.tb28.ty_le)}%` : ''}.` : `${fmt(k.phien)} lượt khách, ${fmt(k.mua)} có mua; quá ít để tính tỷ lệ.`} giup="Số lượt khách do nhân viên tự ghi trên App Chấm công. Cửa hàng nào chỉ ghi khách có mua thì tỷ lệ sẽ cao hơn thực tế.">
        {(k.ly_do || []).length === 1 ? <p className="nchs-ghi">Lý do không mua: {k.ly_do[0].ten.charAt(0).toLowerCase() + k.ly_do[0].ten.slice(1)} ({fmt(k.ly_do[0].so)}).</p>
          : (k.ly_do || []).length ? <div className="nchs-ld"><h4>Lý do không mua</h4>{k.ly_do.map((x) => <div key={x.ten}><span>{x.ten}</span><i><u style={{ width: (n0(x.so) / maxL) * 100 + '%' }} /></i><b>{fmt(x.so)}</b></div>)}</div>
            : n0(k.phien) > n0(k.mua) ? <p className="nchs-khong">Chưa ghi lý do khách không mua.</p> : null}
        {w ? <p className="nchs-ghi">Thời tiết: cao nhất {fmt(w.nhiet_max)}°, {n0(w.gio_mua) ? `mưa ${fmt(w.gio_mua)} giờ, ${fmt(w.mua_mm, 1)} mm` : 'không mưa'}{n0(w.tu_gio) > 8 ? ` (số liệu từ ${w.tu_gio} giờ)` : ''}.</p> : null}
      </Khung>}
      {sv.length > 0 && <Khung ten="Sự vụ và phiếu hỗ trợ" y={sv.length ? [moiSv ? `${fmt(moiSv)} việc phát sinh trong ngày` : null, sv.length - moiSv ? `${fmt(sv.length - moiSv)} việc tồn từ trước` : null].filter(Boolean).join(', ') + '.' : null}>
        <ul className="nchs-sv">{sv.map((x) => <li key={x.nguon + x.ma}><span className={'muc ' + (MUC_SV[x.muc]?.[1] || 'xam')}>{MUC_SV[x.muc]?.[0] || x.muc}</span><b>{x.tieu_de}</b><p>{x.mo_ta}</p><small>{[x.nguoi, x.moi ? 'trong ngày' : `đã mở ${fmt(x.ngay_mo)} ngày`, x.dong ? `${TT_SV[x.tt] || 'đã đóng'} ${ddmm(new Date(new Date(x.dong).getTime() + 7 * 3600000).toISOString())}` : TT_SV[x.tt] || x.tt, x.nguon === '247' ? 'phiếu hỗ trợ 247' : null].filter(Boolean).join(' · ')}</small></li>)}</ul>
      </Khung>}
      {tongC > 0 && <Khung ten="Cửa hàng trả lời" y={tongC ? `${fmt(traLoi)} trong ${fmt(tongC)} câu hỏi đã được trả lời.` : null}>
        <ul className="nchs-ch">{bo.map((b) => b.cau.map((c) => <li key={b.ngay + c.stt} className={c.co ? '' : 'chua'}><p>{c.hoi}</p>{c.co ? <b>{[...(c.chon || []), c.chu].filter(Boolean).join('. ')}</b> : <small>Chưa trả lời (hỏi ngày {ddmm(b.ngay)})</small>}</li>))}</ul>
      </Khung>}
    </section>);
}
