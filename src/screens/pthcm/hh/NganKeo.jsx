// NEW - Hàng hóa và thị hiếu · ngăn kéo chi tiết 1 mẫu: size × cửa hàng, tồn dự kiến, ngày đủ bán, biểu đồ theo ngày, kho sale
import { useEffect, useMemo, useState } from 'react';
import { useTaiPt, fmt, n0, ddmm, ngayVN, thuCua, MAU } from '../chung.js';
import { BdCot } from '../BieuDo.jsx';
import { Lech, moiNgay, pt, giaK, OMau, Th, sapXep, Anh, tenCh } from './chungHh.jsx';

const KHO = ['SA05001', 'SA05002'];
const ngayDu = (ton, sl, n) => (n0(sl) > 0 ? n0(ton) / (n0(sl) / Math.max(1, n)) : null);
function ODu({ v, ton }) {
  if (v == null) return <span className="pthh-mo">{n0(ton) > 0 ? 'Chưa bán' : '—'}</span>;
  const cls = v < 7 ? 'pthh-du pthh-du-thieu' : v > 30 ? 'pthh-du pthh-du-thua' : 'pthh-du';
  return <span className={cls}>{fmt(v, v < 10 ? 1 : 0)}</span>;
}

export default function NganKeo({ ctx, ma, onDong, xem }) {
  const r = useTaiPt(!!ma, 'fn_pt_hh_ct', { p_token: ctx.user.token, p_kv: ctx.kv, p_tu: ctx.tu, p_den: ctx.den, p_ch: ctx.dsMa, p_ma_gop: ma },
    [ma, ctx.kv, ctx.tu, ctx.den, ctx.dsMa.join(','), ctx.lan].join('|'));
  const [sx, setSx] = useState({ k: 'sl', tang: false });
  useEffect(() => {
    const h = (e) => { if (e.key === 'Escape') onDong(); };
    document.addEventListener('keydown', h);
    return () => document.removeEventListener('keydown', h);
  }, [onDong]);
  const d = r.d && !r.d.loi ? r.d : null;
  const n = d?.so_ngay || 1;
  const sizes = d?.size || [];
  const coSize = sizes.length > 1 && sizes.length <= 7;
  const chs = useMemo(() => sapXep((d?.ch || []).map((c) => ({ ...c, tdk: n0(c.ton) + n0(c.ve), du: ngayDu(n0(c.ton) + n0(c.ve), c.sl, n) })), sx,
    { ten: (c) => tenCh(ctx, c.ma), du: (c) => (c.du == null ? (c.tdk > 0 ? 1e6 : null) : c.du) }), [d, sx, ctx, n]);
  const tg = useMemo(() => {
    const t = { sl: 0, sl_s: 0, sl0: 0, ton: 0, ve: 0, kho: {} };
    sizes.forEach((s) => { t.sl += n0(s.sl); t.sl_s += n0(s.sl_s); t.sl0 += n0(s.sl0); t.ton += n0(s.ton); t.ve += n0(s.ve); KHO.forEach((k) => { t.kho[k] = (t.kho[k] || 0) + n0(s.kho?.[k]); }); });
    return t;
  }, [sizes]);
  const sp = d?.sp || {};
  return (
    <>
      <div className="pthh-keo-nen" onClick={onDong} />
      <aside className="pthh-keo" role="dialog" aria-modal="true" aria-label={'Chi tiết mẫu ' + ma}>
        <div className="pthh-keo-dau">
          <Anh src={sp.hinh} ten={sp.ten} cls="keo" xem={xem} />
          <div className="pthh-keo-ten">
            <b>{sp.ten || ma}</b>
            <small>{ma} · {ddmm(ctx.tu)}{ctx.tu !== ctx.den ? '–' + ddmm(ctx.den) : ''} · {fmt(ctx.dsMa.length)} cửa hàng</small>
            <span className="pthh-keo-chip">
              {sp.nganh3 && <span className="pt-chip teal">{sp.nganh3}</span>}
              {sp.gia != null && <span className="pt-chip xam">Niêm yết {giaK(sp.gia)}</span>}
              {sp.mau && <span className="pt-chip xam"><OMau hex={sp.hex} />{sp.mau_ten || sp.mau}</span>}
              {sp.ht && <span className="pt-chip xam">Họa tiết {sp.ht}</span>}
            </span>
          </div>
          <button type="button" className="modal-x" onClick={onDong} aria-label="Đóng">✕</button>
        </div>
        <div className="pthh-keo-than">
          {r.loi && <div className="odn-bao do">{r.loi}</div>}
          {r.d?.loi && <div className="odn-bao vang">{r.d.loi}</div>}
          {!d && !r.loi && !r.d?.loi && <div className="pt-dang">Đang tải chi tiết mẫu…</div>}
          {d && (
            <>
              <div className="pthh-keo-kpi">
                <div className="pt-k"><b>{moiNgay(tg.sl, n)}</b><div><span>Bán TB / ngày</span><small>Tổng {fmt(tg.sl)} cái · <Lech a={tg.sl} b={tg.sl0} /></small><small>Hàng sale {pt(tg.sl_s, tg.sl, 0)}</small></div></div>
                <div className="pt-k"><b>{fmt(tg.ton + tg.ve)}</b><div><span>Tồn dự kiến tại cửa hàng</span><small>Tồn {fmt(tg.ton)} · đang về {fmt(tg.ve)}</small></div></div>
                <div className="pt-k"><b>{tg.sl > 0 ? fmt(ngayDu(tg.ton + tg.ve, tg.sl, n), 1) : '—'}</b><div><span>Ngày đủ bán</span><small>Tồn dự kiến ÷ bán TB / ngày</small></div></div>
                <div className="pt-k"><b>{fmt(KHO.reduce((s, k) => s + n0(tg.kho[k]), 0))}</b><div><span>Kho sale khả dụng</span><small>{KHO.map((k) => `${k}: ${fmt(tg.kho[k] || 0)}`).join(' · ')}</small></div></div>
              </div>

              <h3 className="pthh-h3">Bán theo ngày</h3>
              <BdCot nhan={(d.ngay || []).map((x) => x[0])} cao={170} nhanX={(s, dai) => (dai ? thuCua(s) + ' ' + ddmm(s) : ddmm(s))}
                chong={[{ ten: 'Hàng chính', mau: MAU.bhC, gt: (d.ngay || []).map((x) => n0(x[1]) - n0(x[2])) }, { ten: 'Hàng sale', mau: MAU.bhS, gt: (d.ngay || []).map((x) => n0(x[2])) }]} />

              <h3 className="pthh-h3">Theo size</h3>
              <div className="sc5-bang-o">
                <table className="sc5-bang pthh-bang">
                  <thead><tr><th className="trai">Size</th><th>Bán</th><th>TB / ngày</th><th>So kỳ trước</th><th title="Tồn + đang về tại các cửa hàng đang lọc">Tồn dự kiến</th><th>Ngày đủ bán</th>{KHO.map((k) => <th key={k}>{k}</th>)}</tr></thead>
                  <tbody>
                    <tr className="tong"><td className="trai"><b>Tổng</b></td><td className="so"><b>{fmt(tg.sl)}</b></td><td className="so">{moiNgay(tg.sl, n)}</td><td><Lech a={tg.sl} b={tg.sl0} /></td>
                      <td className="so">{fmt(tg.ton + tg.ve)}</td><td><ODu v={ngayDu(tg.ton + tg.ve, tg.sl, n)} ton={tg.ton + tg.ve} /></td>{KHO.map((k) => <td key={k} className="so">{fmt(tg.kho[k] || 0)}</td>)}</tr>
                    {sizes.map((s) => (
                      <tr key={s.bc} className="khong-bam" title={s.ma + " · " + s.bc}><td className="trai"><b>{s.size}</b></td><td className="so"><b>{fmt(s.sl)}</b></td><td className="so">{moiNgay(s.sl, n)}</td>
                        <td><Lech a={s.sl} b={s.sl0} /></td><td className="so">{fmt(n0(s.ton) + n0(s.ve))}</td><td><ODu v={ngayDu(n0(s.ton) + n0(s.ve), s.sl, n)} ton={n0(s.ton) + n0(s.ve)} /></td>
                        {KHO.map((k) => <td key={k} className="so">{fmt(s.kho?.[k] || 0)}</td>)}</tr>))}
                  </tbody>
                </table>
              </div>

              <h3 className="pthh-h3">Theo cửa hàng{coSize ? ' × size' : ''}</h3>
              {coSize && <p className="pthh-ghi">Ô size: số trên là bán, số dưới là tồn dự kiến.</p>}
              <div className="sc5-bang-o keo pthh-keo-bang">
                <table className="sc5-bang pthh-bang">
                  <colgroup><col style={{ width: coSize ? '25%' : '36%' }} /><col /><col /><col /><col />{coSize && sizes.map((s) => <col key={s.bc} />)}</colgroup>
                  <thead><tr>
                    <Th k="ten" sx={sx} onSx={setSx} trai>Cửa hàng</Th>
                    <Th k="sl" sx={sx} onSx={setSx}>Bán</Th><th>TB / ngày</th>
                    <Th k="tdk" sx={sx} onSx={setSx} title="Tồn + đang về">Tồn DK</Th>
                    <Th k="du" sx={sx} onSx={setSx}>Ngày đủ</Th>
                    {coSize && sizes.map((s) => <th key={s.bc}>{s.size}</th>)}
                  </tr></thead>
                  <tbody>
                    <tr className="tong"><td className="trai"><b>Tổng</b></td><td className="so"><b>{fmt(tg.sl)}</b></td><td className="so">{moiNgay(tg.sl, n)}</td><td className="so">{fmt(tg.ton + tg.ve)}</td>
                      <td><ODu v={ngayDu(tg.ton + tg.ve, tg.sl, n)} ton={tg.ton + tg.ve} /></td>
                      {coSize && sizes.map((s) => <td key={s.bc} className="pthh-o-size"><span className="pthh-o-st"><b>{fmt(s.sl)}</b><i>{fmt(n0(s.ton) + n0(s.ve))}</i></span></td>)}</tr>
                    {chs.map((c) => (
                      <tr key={c.ma} onClick={() => { ctx.setChon(c.ma); onDong(); }} title="Bấm để lọc theo cửa hàng này">
                        <td className="trai ten"><b>{tenCh(ctx, c.ma)}</b></td>
                        <td className="so"><b>{fmt(c.sl)}</b></td><td className="so">{moiNgay(c.sl, n)}</td><td className="so">{fmt(c.tdk)}</td>
                        <td><ODu v={c.du} ton={c.tdk} /></td>
                        {coSize && (c.s || []).map((o, j) => <td key={j} className={'pthh-o-size' + (n0(o[0]) > 0 && n0(o[1]) <= 0 ? ' pthh-het' : '')}>{n0(o[0]) || n0(o[1]) ? <span className="pthh-o-st"><b>{fmt(o[0])}</b><i>{fmt(o[1])}</i></span> : ''}</td>)}
                      </tr>))}
                  </tbody>
                </table>
              </div>
              <p className="pthh-ghi">Ngày đủ bán = tồn dự kiến ÷ bán TB / ngày trong kỳ ({ngayVN(d.tu)} – {ngayVN(d.den)}). Đỏ: dưới 7 ngày · vàng: trên 30 ngày.
                Ô size tô đỏ: có bán nhưng đã hết tồn. Bấm cửa hàng để lọc cả thẻ theo cửa hàng đó.</p>
            </>)}
        </div>
      </aside>
    </>);
}
