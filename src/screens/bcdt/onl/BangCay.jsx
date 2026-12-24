// NEW - 3.242.x: PHẦN ONLINE — bảng mở xuống nhiều cấp (nhóm → nguồn → shop / tài khoản · khu vực → cửa hàng → tài khoản)
//   Mỗi dòng: Doanh thu TB/ngày · tỷ trọng · % so kỳ trước · đơn TB/ngày · giá trị TB/đơn · giá bán TB/SP · Mũ BH / Nón vải TB/ngày · tỷ trọng sale
//   (+ tỷ lệ huỷ / hoàn ở cấp có số · số tài khoản có đơn) · tổng kỳ. Dòng "Tổng cộng" cộng từ mọi dòng lá → khớp thẻ số.
//   Bấm tiêu đề cột để sắp xếp (áp cho mọi cấp). Bấm dòng có mũi tên để mở / thu.
import { Fragment, useMemo, useState } from 'react';
import { fmt } from '../chung.js';
import { tr, tyTy, nghin, ptSo, tyPt, tyLeSo } from './chung.js';
import { ThSx, Chev, Pt, ChamMau, useSx, sapXep } from './ui.jsx';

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
  const t = tong.so;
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
          <td className="phai so-chinh">{tr(s.dt / n)}</td>
          <td className="giua">{tyPt(s.dt, t.dt)}</td>
          <td className="giua"><Pt v={ptSo(s.dt, s.dt0)} /></td>
          <td className="giua">{fmt(s.don / n, s.don / n < 10 ? 1 : 0)}</td>
          <td className="phai">{nghin(s.don > 0 ? s.dt / s.don : null)}</td>
          <td className="phai">{nghin(s.sl > 0 ? s.dt / s.sl : null)}</td>
          <td className="phai">{tr(s.bh / n)}</td>
          <td className="phai">{tr(s.nv / n)}</td>
          <td className="giua">{tyPt(s.s, s.dt, 0)}</td>
          {coHuy && <td className="giua"><OHuy h={nd.huy} /></td>}
          {coTk && <td className="giua">{nd.tk == null ? '—' : fmt(nd.tk)}</td>}
          <td className="phai mo-nhe">{tyTy(s.dt)}</td>
        </tr>
        {coCon && dangMo && nd.con.map((c) => dong(c, cap + 1))}
      </Fragment>);
  };

  return (
    <div className="bconl-bang-boc">
      <div className="bconl-bang-thanh">
        <span>{fmt(cay.length)} dòng cấp 1 · số chính là trung bình / ngày của {fmt(n)} ngày</span>
        <span className="bconl-bang-nut">
          <button type="button" onClick={() => setMo(new Set(tatCaId))}>Mở tất cả</button>
          <button type="button" onClick={() => setMo(new Set())}>Thu gọn</button>
        </span>
      </div>
      <div className="bconl-bang-khung">
        <table className="bconl-bang">
          <thead>
            <tr>
              <ThSx k="ten" sx={sx} doi={doiSx} chu canh="trai" lop="ten">{tenCot}</ThSx>
              <ThSx k="dt" sx={sx} doi={doiSx} canh="phai" phu="TB/ngày">Doanh thu</ThSx>
              <ThSx k="ty" sx={sx} doi={doiSx}>Tỷ trọng</ThSx>
              <ThSx k="pt" sx={sx} doi={doiSx} phu="doanh thu">So kỳ trước</ThSx>
              <ThSx k="don" sx={sx} doi={doiSx} phu="TB/ngày">Số đơn</ThSx>
              <ThSx k="aov" sx={sx} doi={doiSx} canh="phai" phu="/ đơn">Giá trị TB</ThSx>
              <ThSx k="gsp" sx={sx} doi={doiSx} canh="phai" phu="/ sản phẩm">Giá bán TB</ThSx>
              <ThSx k="bh" sx={sx} doi={doiSx} canh="phai" phu="TB/ngày">Mũ BH</ThSx>
              <ThSx k="nv" sx={sx} doi={doiSx} canh="phai" phu="TB/ngày">Nón vải</ThSx>
              <ThSx k="sale" sx={sx} doi={doiSx} phu="tỷ trọng">Hàng sale</ThSx>
              {coHuy && <ThSx k="huy" sx={sx} doi={doiSx} phu="/ đơn đặt">Huỷ · hoàn</ThSx>}
              {coTk && <ThSx k="tk" sx={sx} doi={doiSx} phu="có đơn">{tenTk}</ThSx>}
              <ThSx k="tong" sx={sx} doi={doiSx} canh="phai" phu="cả kỳ">Doanh thu</ThSx>
            </tr>
          </thead>
          <tbody>{xep.map((nd) => dong(nd, 0))}</tbody>
          <tfoot>
            <tr>
              <td className="trai ten"><div className="bconl-ten"><span className="bconl-chev-trong" /><b>Tổng cộng</b></div></td>
              <td className="phai so-chinh">{tr(t.dt / n)}</td>
              <td className="giua">{t.dt > 0 ? '100%' : '—'}</td>
              <td className="giua"><Pt v={ptSo(t.dt, t.dt0)} /></td>
              <td className="giua">{fmt(t.don / n, t.don / n < 10 ? 1 : 0)}</td>
              <td className="phai">{nghin(t.don > 0 ? t.dt / t.don : null)}</td>
              <td className="phai">{nghin(t.sl > 0 ? t.dt / t.sl : null)}</td>
              <td className="phai">{tr(t.bh / n)}</td>
              <td className="phai">{tr(t.nv / n)}</td>
              <td className="giua">{tyPt(t.s, t.dt, 0)}</td>
              {coHuy && <td className="giua"><OHuy h={tong.huy} /></td>}
              {coTk && <td className="giua">{tong.tk == null ? '—' : fmt(tong.tk)}</td>}
              <td className="phai">{tyTy(t.dt)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>);
}

