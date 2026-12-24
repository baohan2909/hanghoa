// NEW - 3.243.0: trang Hàng hóa — phần dùng chung (hình sản phẩm, thanh lệch theo số tiền, nhãn độ chắc) và NGĂN KÉO chi tiết một mã
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTaiPt, useLui, fmt, n0, tienNgan, ddmm, thuCua, MAU, tenGon } from '../chung.js';
export { tenGon };
import { BdCot } from '../BieuDo.jsx';
import { Dang, Lech, Loi } from './bo.jsx';
import './nchg.css';

export const tr = (d, le = 1) => fmt(n0(d) / 1e6, le);                 // đồng -> số triệu
export const k1 = (d) => (d == null ? '—' : fmt(n0(d) / 1e3) + 'k');
export const dau = (v, chu) => (v > 0 ? '+' : v < 0 ? '−' : '') + chu;
// 'MBH trơn có lỗ thông gió 750' -> 'Mũ trơn 750' (750 = giá niêm yết nghìn đồng)
export const dongGon = (t) => String(t || '').replace(/^MBH /, 'Mũ ').replace(' có lỗ thông gió', '').replace(' màng phim', '').replace(' một màu', '');
export const mauDong = (p) => [p?.mau, dongGon(p?.dong)].filter(Boolean).join(' · ');

export function Hinh({ src, co = 44, ten }) {
  const [hong, setHong] = useState(false);
  useEffect(() => setHong(false), [src]);
  return (
    <span className="nchg-hinh" style={{ width: co, height: co }}>
      {src && !hong ? <img src={src} alt={ten || ''} loading="lazy" onError={() => setHong(true)} />
        : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 16a8 8 0 0 1 16 0M3 16h18M12 8v3" /></svg>}
    </span>);
}

export const SoMoc = ({ a, b }) => <Lech a={a} b={b} />;

// thanh lệch hai phía theo SỐ TIỀN (đồng): dương sang phải (xanh), âm sang trái (đỏ)
export function Thanh({ v, max, chu, trung }) {
  if (v == null || !isFinite(v)) return <span className="nc-dl"><i className="nc-dl-tam" /><em className="k">—</em></span>;
  const w = Math.min(50, (Math.abs(v) / Math.max(1e-9, max)) * 50);
  return (
    <span className="nc-dl nchg-dl">
      <i className="nc-dl-tam" />
      <i className={'nc-dl-th ' + (trung || (v >= 0 ? 'tang' : 'giam'))} style={v >= 0 ? { left: '50%', width: w + '%' } : { right: '50%', width: w + '%' }} />
      <em className={v >= 0 ? 'p' : 't'}>{chu}</em>
    </span>);
}

// chỉ gắn nhãn khi người đọc CẦN dè chừng; số cộng thẳng từ bán và tồn thì không cần nhãn
const CHAC = { tuong_quan: ['Chưa chắc nguyên nhân', 'So trước và sau với các cửa hàng khác trong cùng những ngày đó; hai việc đi cùng nhau, chưa đủ để kết luận việc này gây ra việc kia'], uoc_tinh: ['Ước tính', 'Có phần tính theo giả định, xem cách tính ở dấu hỏi'] };
export const Chac = ({ loai }) => CHAC[loai] && <span className={'nchg-chac ' + loai} title={CHAC[loai][1]}>{CHAC[loai][0]}</span>;

export function NganKeoSP({ ctx, mm, ma, dong, doiMa }) {
  const r = useTaiPt(!!mm, 'fn_nc_hg_ct', { p_token: ctx.user.token, p_kv: ctx.kv, p_tu: ctx.tu, p_den: ctx.den, p_mm: mm, p_ma: ma || null }, [mm, ma, ctx.kv, ctx.tu, ctx.den, ctx.lan].join('|'));
  const [het, setHet] = useState(false), ref = useRef(null);
  useLui(dong);
  // tiêu điểm vào ngăn khi mở, trả về chỗ cũ khi đóng; nền phía sau không cuộn theo
  useEffect(() => {
    const truoc = document.activeElement, cu = document.body.style.overflow;
    document.body.style.overflow = 'hidden'; ref.current?.focus();
    return () => { document.body.style.overflow = cu; truoc?.focus?.(); };
  }, []);
  useEffect(() => {
    const h = (e) => { if (e.key === 'Escape' && !document.querySelector('.nchs')) dong(); };   // hồ sơ cửa hàng đang mở bên trên thì phím Esc đóng hồ sơ trước
    document.addEventListener('keydown', h); return () => document.removeEventListener('keydown', h);
  }, [dong]);
  useEffect(() => setHet(false), [mm]);
  const d = r.d?.mm === mm ? r.d : null, sp = d?.sp || {}, ky = d?.ky || {}, n = d?.n || 1;
  const ngay = d?.ngay || [], s14 = ngay.slice(-14).reduce((s, x) => s + n0(x[1]) + n0(x[2]), 0);
  const coS = ngay.some((x) => n0(x[2]) > 0), coC = ngay.some((x) => n0(x[1]) > 0), coD = ngay.some((x) => n0(x[3]) > 0);
  const chs = (d?.ch || []), hien = het ? chs : chs.slice(0, 10);
  const mS = Math.max(1, ...(d?.size || []).map((s) => n0(s.sl28))), tS = (d?.size || []).reduce((a, s) => a + n0(s.sl28), 0), tT = (d?.size || []).reduce((a, s) => a + n0(s.ton), 0);
  return createPortal(
    <div className="nchg-keo-nen" onClick={dong}>
      <aside className="nchg-keo" ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={'Chi tiết ' + mm} onClick={(e) => e.stopPropagation()}>
        <header>
          <Hinh src={sp.hinh} co={92} ten={sp.ten} />
          <div>
            <h2>{mm}</h2>
            <p>{sp.ten || ''}</p>
            <small>{[sp.dong, sp.gia_ny ? 'niêm yết ' + k1(sp.gia_ny) : '', ma ? tenGon(ctx.dsChTat.find((c) => c.ma === ma)?.ten) : ctx.tenKv].filter(Boolean).join(' · ')}</small>
          </div>
          <button type="button" className="nchg-dong" onClick={dong} aria-label="Đóng"><svg viewBox="0 0 16 16"><path d="M4 4l8 8M12 4l-8 8" /></svg></button>
        </header>
        <div className="nchg-keo-than">
          {r.loi ? <Loi chu={r.loi} /> : !d ? <Dang chu="Đang tải chi tiết sản phẩm…" /> : (
            <>
              <div className="nchg-keo-so">
                <div><span>Số lượng bán</span><b>{fmt(ky.sl)}</b><small>{n > 1 ? fmt(ky.sl / n, 1) + ' mỗi ngày' : `${fmt(ky.so_ch)} cửa hàng`}</small></div>
                <div><span>Doanh thu</span><b>{tienNgan(ky.dt)}</b><small>{n0(ky.sl) > 0 ? k1(ky.dt / ky.sl) + ' mỗi cái' : '—'}</small></div>
                <div><span>Tồn hiện tại</span><b>{fmt(d.ton)}</b><small>{s14 > 0 ? `đủ bán ${fmt(n0(d.ton) / (s14 / 14))} ngày` : 'chưa bán 14 ngày qua'}</small></div>
                {n0(ky.sl_doi) > 0 && <div><span>Đội sale bán thêm</span><b>{fmt(ky.sl_doi)}</b><small>{tienNgan(ky.dt_doi)}</small></div>}
              </div>
              <section>
                <h3>Bán ra 35 ngày gần nhất</h3>
                <BdCot cao={170} nhan={ngay.map((x) => x[0])} nhanX={(s, du) => (du ? `${thuCua(s)} ${ddmm(s)}` : ddmm(s))}
                  chong={[coC && { ten: 'Hàng chính', mau: MAU.tealDam, gt: ngay.map((x) => Math.max(0, n0(x[1]))) }, coS && { ten: 'Hàng sale', mau: MAU.teal, gt: ngay.map((x) => Math.max(0, n0(x[2]))) }, coD && { ten: 'Đội sale bán', mau: '#C9D0D8', gt: ngay.map((x) => Math.max(0, n0(x[3]))) }].filter(Boolean)} />
              </section>
              {(d.size || []).length > 1 && (
                <section>
                  <h3>Size: đã bán 28 ngày và đang tồn</h3>
                  <table className="nchg-bang nho"><thead><tr><th className="tr">Size</th><th>Đã bán</th><th className="an-nho" aria-label="Tỷ lệ" /><th>Tồn</th><th>Đủ bán</th></tr></thead>
                    <tbody>{d.size.map((s) => { const du = n0(s.sl28) > 0 ? n0(s.ton) / (s.sl28 / 28) : null; return (
                      <tr key={s.size}><td className="tr"><b>{s.size}</b></td><td>{fmt(s.sl28)} <i>({fmt(tS ? (100 * s.sl28) / tS : 0)}%)</i></td>
                        <td className="an-nho nchg-o-thanh"><i style={{ width: (100 * Math.max(0, s.sl28)) / mS + '%' }} /></td>
                        <td>{fmt(s.ton)} <i>({fmt(tT ? (100 * s.ton) / tT : 0)}%)</i></td><td className={du != null && du < 14 ? 'do' : ''}>{du == null ? '—' : fmt(du) + ' ngày'}</td></tr>); })}</tbody></table>
                </section>)}
              {(d.mau || []).length > 1 && (
                <section>
                  <h3>Các màu cùng dòng {mm.split('-')[0]}</h3>
                  <div className="nchg-mau-ds">{d.mau.map((m) => (
                    <button key={m.mm} type="button" className={m.mm === mm ? 'on' : ''} onClick={() => doiMa(m.mm)}><Hinh src={m.hinh} co={56} ten={m.mm} /><b>{fmt(m.sl)}</b><span>{m.ten || m.mm.split('-').slice(1).join('-')}</span></button>))}</div>
                </section>)}
              <section>
                <h3>Cửa hàng</h3>
                <table className="nchg-bang nho"><thead><tr><th className="tr">Cửa hàng</th>{n > 1 && <th>Kỳ này</th>}{n === 1 && <th>{ddmm(ctx.den)}</th>}<th>28 ngày</th><th>Tồn</th><th>Đủ bán</th></tr></thead>
                  <tbody>{hien.map((c) => { const du = n0(c.sl28) > 0 ? n0(c.ton) / (c.sl28 / 28) : null; return (
                    <tr key={c.ma} className={c.ma === ma ? 'chon' : ''}><td className="tr"><button type="button" className="nchg-ch" onClick={() => ctx.moCh(c.ma)}>{tenGon(c.ten)}</button>{c.sale ? <i> · bán sale</i> : null}</td>
                      <td>{fmt(c.sl)}</td><td>{fmt(c.sl28)}</td><td className={n0(c.ton) <= 0 ? 'do' : ''}>{n0(c.ton) <= 0 ? 'Hết' : fmt(c.ton)}{n0(c.ve) > 0 ? <i> +{fmt(c.ve)} về</i> : null}</td>
                      <td className={du != null && du < 7 ? 'do' : ''}>{du == null ? 'chưa bán' : fmt(du) + ' ngày'}</td></tr>); })}</tbody></table>
                {chs.length > 10 && <button type="button" className="nchg-them" onClick={() => setHet((x) => !x)}>{het ? 'Thu gọn' : `Xem đủ ${fmt(chs.length)} cửa hàng`}</button>}
              </section>
            </>)}
        </div>
      </aside>
    </div>, document.body);
}
