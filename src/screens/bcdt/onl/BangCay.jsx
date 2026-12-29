// NEW - 3.242.x: PHẦN ONLINE — bảng mở xuống nhiều cấp (nhóm → nguồn → shop / tài khoản · khu vực → cửa hàng → tài khoản)
//   Mỗi dòng: Doanh thu / ngày · tỷ trọng · so kỳ trước · số đơn · TB 1 đơn · TB 1 sản phẩm · Mũ bảo hiểm · Nón vải · tỷ trọng sale
//   (+ tỷ lệ huỷ / hoàn ở cấp có số · số tài khoản có đơn) · doanh thu cả kỳ. Tên cột theo ten.js. Dòng "Tổng cộng" cộng từ mọi dòng lá → khớp thẻ số.
//   Bấm tiêu đề cột để sắp xếp (áp cho mọi cấp). Bấm dòng có mũi tên để mở / thu.
import { Fragment, useMemo, useState } from 'react';
import { fmt } from '../chung.js';
import { TEN, ngh, moiNgay, tenSo } from '../ten.js';
import { ptSo, tyPt, tyLeSo } from './chung.js';
import { ThSx, Chev, Pt, ChamMau, useSx, sapXep } from './ui.jsx';
import { useBangXem, NutBang } from '../BangXem.jsx';

const giaTri = (nd, k, n, tong) => {
  const s = nd.so;
  switch (k) {
    case 'ten': return nd.ten;
    case 'dt': return s.dt / n;
    case 'ty': return tong.dt > 0 ? s.dt / tong.dt : null;
    case 'pt': return ptSo(s.dt, s.dt0);
    case 'don': return s.don / n;
    case 'aov': return s.don > 0 ? s.dt / s.don : null;
    case 'gsp': return s.sl > 0 ? s.dt / s.sl : null;
    case 'bh': return s.bh / n;
    case 'nv': return s.nv / n;
    case 'sale': return tyLeSo(s.s, s.dt);
    case 'huy': return nd.huy ? tyLeSo(nd.huy.c.huy, nd.huy.c.dat) : null;
    case 'tk': return nd.tk ?? null;
    case 'tong': return s.dt;
    default: return null;
  }
};

function OHuy({ h }) {
  if (!h || !(h.c.dat > 0)) return <span className="bconl-mo">—</span>;
  return (
    <span className="bconl-o2">
      <b>{tyPt(h.c.huy, h.c.dat)}</b>
      <small>hoàn {tyPt(h.c.hoan, h.c.dat)}</small>
    </span>);
}

// cay: [{ id, ten, phu, mau, so, huy, tk, con: [...] }] · tong: { so, huy, tk } · cotThem: ['huy', 'tk']
export default function BangCay({ cay, tong, n, tenCot = 'Nguồn', cotThem = [], moDau = 1, tenTk = 'Tài khoản' }) {
  const [sx, doiSx] = useSx({ k: 'dt', tang: false });
  const [mo, setMo] = useState(() => new Set(moDau >= 1 ? cay.map((x) => x.id) : []));
  const t = tong.so, mot = n === 1, bx = useBangXem('onl_cay', 'Doanh thu online theo ' + tenCot.toLowerCase());
  const coHuy = cotThem.includes('huy'), coTk = cotThem.includes('tk');

  const xep = useMemo(() => {
    const lam = (ds) => sapXep(ds, sx, (x, k) => giaTri(x, k, n, t)).map((x) => (x.con?.length ? { ...x, con: lam(x.con) } : x));
    return lam(cay);
  }, [cay, sx, n, t]);

  const tatCaId = useMemo(() => { const a = []; const di = (ds) => ds.forEach((x) => { if (x.con?.length) { a.push(x.id); di(x.con); } }); di(cay); return a; }, [cay]);
  const bat = (id) => setMo((s) => { const m = new Set(s); if (m.has(id)) m.delete(id); else m.add(id); return m; });

  const dong = (nd, cap) => {
    const coCon = nd.con?.length > 0, dangMo = mo.has(nd.id), s = nd.so;
    return (
      <Fragment key={nd.id}>
        <tr className={`cap${cap}${coCon ? ' co-con' : ''}${dangMo ? ' mo' : ''}`} onClick={coCon ? () => bat(nd.id) : undefined}>
          <td className="trai ten">
            <div className="bconl-ten" style={{ paddingLeft: cap * 16 }}>
              {coCon ? <Chev mo={dangMo} /> : <span className="bconl-chev-trong" />}
              {nd.mau && <ChamMau mau={nd.mau} />}
              <span className="bconl-ten-chu"><b title={nd.ten}>{nd.ten}</b>{nd.phu && <small title={nd.phu}>{nd.phu}</small>}</span>
            </div>
          </td>
          <td className="phai so-chinh">{ngh(s.dt / n)}</td>
          <td className="giua">{tyPt(s.dt, t.dt)}</td>
          <td className="giua"><Pt v={ptSo(s.dt, s.dt0)} /></td>
          <td className="giua">{fmt(s.don / n, s.don / n < 10 ? 1 : 0)}</td>
          <td className="phai">{ngh(s.don > 0 ? s.dt / s.don : null)}</td>
          <td className="phai">{ngh(s.sl > 0 ? s.dt / s.sl : null)}</td>
          <td className="phai">{ngh(s.bh / n)}</td>
          <td className="phai">{ngh(s.nv / n)}</td>
          <td className="giua">{tyPt(s.s, s.dt, 0)}</td>
          {coHuy && <td className="giua"><OHuy h={nd.huy} /></td>}
          {coTk && <td className="giua">{nd.tk == null ? '—' : fmt(nd.tk)}</td>}
          {!mot && <td className="phai mo-nhe">{ngh(s.dt)}</td>}
        </tr>
        {coCon && dangMo && nd.con.map((c) => dong(c, cap + 1))}
      </Fragment>);
  };

  return (
    <div className="bconl-bang-boc">
      <div className="bconl-bang-thanh">
        <span>{fmt(cay.length)} dòng cấp 1{mot ? '' : ` · trung bình ngày của ${fmt(n)} ngày`}</span>
        <span className="bconl-bang-nut">
          <button type="button" onClick={() => setMo(new Set(tatCaId))}>Mở tất cả</button>
          <button type="button" onClick={() => setMo(new Set())}>Thu gọn</button>
        </span>
        <NutBang b={bx} />
      </div>
      <div className="bconl-bang-khung" ref={bx.ref}>
        <table className="bconl-bang">
          <thead>
            <tr>
              <ThSx k="ten" sx={sx} doi={doiSx} chu canh="trai" lop="ten">{tenCot}</ThSx>
              <ThSx k="dt" sx={sx} doi={doiSx} canh="phai" >{moiNgay(TEN.dt, mot)}</ThSx>
              <ThSx k="ty" sx={sx} doi={doiSx}>{TEN.ty}</ThSx>
              <ThSx k="pt" sx={sx} doi={doiSx} >{tenSo(n)}</ThSx>
              <ThSx k="don" sx={sx} doi={doiSx} >{moiNgay(TEN.don, mot)}</ThSx>
              <ThSx k="aov" sx={sx} doi={doiSx} canh="phai" >{TEN.gtd}</ThSx>
              <ThSx k="gsp" sx={sx} doi={doiSx} canh="phai" >{TEN.gsp}</ThSx>
              <ThSx k="bh" sx={sx} doi={doiSx} canh="phai" >{moiNgay(TEN.bh, mot)}</ThSx>
              <ThSx k="nv" sx={sx} doi={doiSx} canh="phai" >{moiNgay(TEN.nv, mot)}</ThSx>
              <ThSx k="sale" sx={sx} doi={doiSx} >{TEN.psale}</ThSx>
              {coHuy && <ThSx k="huy" sx={sx} doi={doiSx} phu="/ đơn đặt">Huỷ · hoàn</ThSx>}
              {coTk && <ThSx k="tk" sx={sx} doi={doiSx} phu="có đơn">{tenTk}</ThSx>}
              {!mot && <ThSx k="tong" sx={sx} doi={doiSx} canh="phai" phu="cả kỳ">{TEN.dt}</ThSx>}
            </tr>
          </thead>
          <tbody>{xep.map((nd) => dong(nd, 0))}</tbody>
          <tfoot>
            <tr>
              <td className="trai ten"><div className="bconl-ten"><span className="bconl-chev-trong" /><b>Tổng cộng</b></div></td>
              <td className="phai so-chinh">{ngh(t.dt / n)}</td>
              <td className="giua">{t.dt > 0 ? '100%' : '—'}</td>
              <td className="giua"><Pt v={ptSo(t.dt, t.dt0)} /></td>
              <td className="giua">{fmt(t.don / n, t.don / n < 10 ? 1 : 0)}</td>
              <td className="phai">{ngh(t.don > 0 ? t.dt / t.don : null)}</td>
              <td className="phai">{ngh(t.sl > 0 ? t.dt / t.sl : null)}</td>
              <td className="phai">{ngh(t.bh / n)}</td>
              <td className="phai">{ngh(t.nv / n)}</td>
              <td className="giua">{tyPt(t.s, t.dt, 0)}</td>
              {coHuy && <td className="giua"><OHuy h={tong.huy} /></td>}
              {coTk && <td className="giua">{tong.tk == null ? '—' : fmt(tong.tk)}</td>}
              {!mot && <td className="phai">{ngh(t.dt)}</td>}
            </tr>
          </tfoot>
        </table>
      </div>
    </div>);
}

