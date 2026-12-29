// NEW - 3.242.x: Tổng quan hệ thống — Cơ cấu theo kênh (4 kênh + Tổng), mỗi dòng mở xuống Mũ bảo hiểm / Nón vải → hàng chính / hàng sale
//   Số đơn ở dòng Mũ bảo hiểm / Nón vải không cộng được từ 2 lát (một đơn có thể có cả hàng chính và sale) → để trống.
import { useState } from 'react';
import { fmt, n0, KENH_TEN, KENH_MAU } from '../chung.js';
import { TEN, ngh, moiNgay } from '../ten.js';
import { ptSo, ptChu, lopPt, gopLat, sapXep, doiSx, KENH_THU_TU, MAU_LAT, ganSs } from './chung.js';
import { Seg, ThSx, Chev } from './ui.jsx';
import { useBangXem, NutBang } from '../BangXem.jsx';

const LAT = [['BH', TEN.bh], ['NV', TEN.nv]];

function conCua(con) {
  const a = [];
  LAT.forEach(([g, ten]) => {
    const c = con?.[g + 'C'], s = con?.[g + 'S'];
    if (!c && !s) return;
    a.push({ k: g, ten, o: gopLat(c, s), cap: 1, mau: MAU_LAT[g + 'C'] });
    if (c) a.push({ k: g + 'C', ten: TEN[g === 'BH' ? 'bhc' : 'nvc'], o: c, cap: 2, mau: MAU_LAT[g + 'C'] });
    if (s) a.push({ k: g + 'S', ten: TEN[g === 'BH' ? 'bhs' : 'nvs'], o: s, cap: 2, mau: MAU_LAT[g + 'S'] });
  });
  const pc = con?.PKC, ps = con?.PKS;
  if (pc || ps) a.push({ k: 'PK', ten: 'Phụ kiện (tính riêng)', o: gopLat(pc, ps), cap: 1, pk: true, mau: MAU_LAT.PKC });
  return a;
}

export default function BangKenh({ d, che, setChe }) {
  const [mo, setMo] = useState({});
  const [sx, setSx] = useState({ k: null, tang: false }), bx = useBangXem('tq_kenh', 'Cơ cấu theo kênh');
  const tb = che === 'tb', mot = !tb || d.ky?.n === 1;   // mot: tiêu đề không ghi "/ ngày"
  const tong = d.tong?.k || {};
  const so = ganSs(d.ky);
  const coSs = (d.ky?.ss_nd || 0) > 0;
  const dong = KENH_THU_TU.map((ma) => { const k = (d.kenh || []).find((x) => x.ma === ma) || {}; return { ma, ten: KENH_TEN[ma], o: k.k || {}, con: k.con || {} }; });
  const gt = (o, k) => {
    if (k === 'dt') return tb ? o.dt_tb : o.dt;
    if (k === 'don') return tb ? o.don_tb : o.don;
    if (k === 'sl') return tb ? o.sl_tb : o.sl;
    if (k === 'ty') return n0(tong.dt) > 0 && o.dt != null ? (n0(o.dt) / n0(tong.dt)) * 100 : null;
    if (k === 'pt') return coSs ? ptSo(o.dt_tb, o.dt_ss) : null;
    if (k === 'aov') return o.don > 0 ? n0(o.dt) / n0(o.don) : null;
    if (k === 'gia') return o.sl > 0 ? n0(o.dt) / n0(o.sl) : null;
    return null;
  };
  const hien = sapXep(dong, (x, k) => (k === 'ten' ? x.ten : gt(x.o, k)), sx);
  const doi = (k, chu) => setSx((s) => doiSx(s, k, chu));
  const moHet = Object.keys(mo).length >= 5 && Object.values(mo).every(Boolean);
  const datMoHet = () => setMo(moHet ? {} : Object.fromEntries([...KENH_THU_TU, '__tong'].map((k) => [k, true])));

  const o5 = (o, { pk, mau } = {}) => {
    const pt = gt(o, 'pt');
    return <>
      <td className="phai so">{ngh(gt(o, 'dt'))}</td>
      <td className="giua so">{pk ? <span className="bctq-mo">—</span> : <span className="bctq-ty-o"><span className="tr"><i style={{ width: Math.min(100, n0(gt(o, 'ty'))) + '%', background: mau || '#1E5F63' }} /></span>{fmt(gt(o, 'ty'), 1)}%</span>}</td>
      <td className="giua">{!coSs || o.dt_ss == null ? <span className="bctq-mo">—</span> : <span className={'bctq-pt ' + lopPt(pt)}>{ptChu(pt)}</span>}</td>
      <td className="giua so">{o.don == null ? <span className="bctq-mo" title="Số đơn không cộng được giữa hàng chính và hàng sale">—</span> : fmt(gt(o, 'don'), 0)}</td>
      <td className="phai so">{o.don == null ? <span className="bctq-mo">—</span> : ngh(gt(o, 'aov'))}</td>
      <td className="giua so">{fmt(gt(o, 'sl'), 0)}</td>
      <td className="phai so">{ngh(gt(o, 'gia'))}</td>
    </>;
  };

  const khoi = (ma, ten, o, con, mau, laTong) => {
    const ds = conCua(con), m = !!mo[ma];
    return [
      <tr key={ma} className={(laTong ? 'tong ' : '') + 'cha' + (m ? ' mo' : '')} onClick={() => setMo((x) => ({ ...x, [ma]: !x[ma] }))}>
        <td className="trai ten">
          <button type="button" className="bctq-mo-dong" aria-expanded={m} aria-label={(m ? 'Thu gọn ' : 'Mở ') + ten}>
            <Chev mo={m} />{mau && <i className="bctq-cham" style={{ background: mau }} />}<b>{ten}</b>
          </button>
        </td>
        {o5(o, { mau })}
      </tr>,
      ...(m ? ds.map((c) => (
        <tr key={ma + c.k} className={'con c' + c.cap + (c.pk ? ' pk' : '')}>
          <td className="trai ten"><span className="bctq-con-ten"><i className="bctq-cham vuong" style={{ background: c.mau }} />{c.ten}</span></td>
          {o5(c.o, c)}
        </tr>)) : []),
    ];
  };

  return (
    <section className="bctq-khoi">
      <div className="bctq-khoi-dau">
        <div><h2>Cơ cấu theo kênh</h2><span>Mỗi đơn tính một lần theo kênh đã bán ra · bấm một dòng để xem Mũ bảo hiểm / Nón vải → hàng chính / hàng sale</span></div>
        <div className="bctq-khoi-nut">
          <Seg ds={[['tb', TEN.tbn], ['tong', TEN.caKy]]} v={che} doi={setChe} nhan="Cách hiện số" nho />
          <button type="button" className="bctq-nut-phu" onClick={datMoHet}>{moHet ? 'Thu gọn tất cả' : 'Mở tất cả'}</button>
          <NutBang b={bx} />
        </div>
      </div>
      <div className="bctq-bang-o bctq-rong" ref={bx.ref}>
        <table className="bctq-bang kenh">
          <thead><tr>
            <ThSx k="ten" sx={sx} doi={doi} chu canh="trai">{TEN.kenh}</ThSx>
            <ThSx k="dt" sx={sx} doi={doi} canh="phai">{moiNgay(TEN.dt, mot)}</ThSx>
            <ThSx k="ty" sx={sx} doi={doi}>{TEN.ty}</ThSx>
            <ThSx k="pt" sx={sx} doi={doi} >{'So ' + so}</ThSx>
            <ThSx k="don" sx={sx} doi={doi} >{moiNgay(TEN.don, mot)}</ThSx>
            <ThSx k="aov" sx={sx} doi={doi} canh="phai">{TEN.gtd}</ThSx>
            <ThSx k="sl" sx={sx} doi={doi} >{moiNgay(TEN.sl, mot)}</ThSx>
            <ThSx k="gia" sx={sx} doi={doi} canh="phai">{TEN.gsp}</ThSx>
          </tr></thead>
          <tbody>
            {hien.flatMap((x) => khoi(x.ma, x.ten, x.o, x.con, KENH_MAU[x.ma]))}
            {khoi('__tong', 'Tổng hệ thống', tong, d.tong?.con, null, true)}
          </tbody>
        </table>
      </div>
      <div className="bctq-may" role="list">
        {[...hien.map((x) => [x.ma, x.ten, x.o, x.con, KENH_MAU[x.ma], false]), ['__tong', 'Tổng hệ thống', tong, d.tong?.con, null, true]].map(([ma, ten, o, con, mau, laTong]) => {
          const m = !!mo[ma], pt = gt(o, 'pt');
          return (
            <div key={ma} className={'bctq-mt' + (laTong ? ' tong' : '')} role="listitem">
              <button type="button" className="bctq-mt-dau" aria-expanded={m} onClick={() => setMo((x) => ({ ...x, [ma]: !x[ma] }))}>
                <Chev mo={m} />{mau && <i className="bctq-cham" style={{ background: mau }} />}<b className="ten">{ten}</b>
                <span className="so"><b>{ngh(gt(o, 'dt'))}</b>{coSs && o.dt_ss != null && <small className={'bctq-pt ' + lopPt(pt)}>{ptChu(pt)}</small>}</span>
              </button>
              <div className="bctq-mt-phu">
                <span>{TEN.ty} <b>{fmt(gt(o, 'ty'), 1)}%</b></span><span>{moiNgay(TEN.don, mot)} <b>{fmt(gt(o, 'don'), 0)}</b></span>
                <span>{TEN.gtd} <b>{ngh(gt(o, 'aov'))}</b></span><span>{moiNgay(TEN.sl, mot)} <b>{fmt(gt(o, 'sl'), 0)}</b></span><span>{TEN.gsp} <b>{ngh(gt(o, 'gia'))}</b></span>
              </div>
              {m && <div className="bctq-mt-con">
                {conCua(con).map((c) => {
                  const p2 = gt(c.o, 'pt');
                  return (
                    <div key={c.k} className={'c' + c.cap + (c.pk ? ' pk' : '')}>
                      <span className="ten"><i className="bctq-cham vuong" style={{ background: c.mau }} />{c.ten}</span>
                      <span className="so"><b>{ngh(gt(c.o, 'dt'))}</b>{coSs && c.o.dt_ss != null && <small className={'bctq-pt ' + lopPt(p2)}>{ptChu(p2)}</small>}</span>
                      <small className="phu">{c.pk ? 'Không cộng vào tổng · ' : `${fmt(gt(c.o, 'ty'), 1)}% · `}{TEN.sl} {fmt(gt(c.o, 'sl'), 0)}{c.o.don != null ? ` · ${TEN.don} ${fmt(gt(c.o, 'don'), 0)} · ${TEN.gtd} ${ngh(gt(c.o, 'aov'))}` : ''}</small>
                    </div>);
                })}
              </div>}
            </div>);
        })}
      </div>
      <p className="bctq-ghi">So {so} tính trên doanh thu trung bình ngày{d.ky?.ss !== 't11' ? '' : ' (tháng 11 đủ 30 ngày)'}. Số đơn của dòng Mũ bảo hiểm / Nón vải để trống vì một đơn có thể có cả hàng chính và hàng sale; phụ kiện tính riêng, không cộng vào tổng.</p>
    </section>
  );
}
