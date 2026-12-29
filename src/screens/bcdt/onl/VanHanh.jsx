// NEW - 3.242.x: PHẦN ONLINE — vận hành: huỷ / hoàn theo nguồn (hoặc khu vực) · vận chuyển theo đơn vị · nhân viên chốt đơn
//   Nguồn: fn_bc_onl_them (bảng gom bc_onl_ngay từ tt_don / nh_don — cùng phạm vi kênh, cùng cách loại túi / bao bì như bcn).
import { useMemo, useState } from 'react';
import { fmt, n0, KV_MAU, KV_TEN, KV_THU_TU, KENH_TEN } from '../chung.js';
import { TEN, ngh, nghDau, moiNgay, tenSo } from '../ten.js';
import { tyPt, tyLeSo, diemChu, gioChu, NGUON_MAU, NGUON_NGAN, gomHuy } from './chung.js';
import { ThSx, ChamMau, useSx, sapXep } from './ui.jsx';
import { useBangXem, NutBang } from '../BangXem.jsx';

const lopDiem = (v) => (v == null ? 'xam' : v >= 0.5 ? 'giam' : v <= -0.5 ? 'tang' : 'xam');   // huỷ tăng là xấu

// --- huỷ / hoàn theo nguồn (Online công ty, tổng) hoặc theo khu vực (Online cửa hàng)
export function HuyNguon({ h, n, phan }) {
  const [sx, doiSx] = useSx({ k: 'dat', tang: false }), bx = useBangXem('onl_huy', 'Huỷ và hoàn');
  const ds = useMemo(() => {
    const g = gomHuy(h?.huy, (k, ng, kv) => (phan === 'ch' ? (kv || '?') : phan === 'tong' && k === 'ONL_CH' ? 'tt_ch' : ng));
    return Object.entries(g).map(([id, x]) => ({
      id, x,
      ten: phan === 'ch' ? (KV_TEN[id] || 'Chưa rõ khu vực') : (id === 'tt_ch' ? KENH_TEN.ONL_CH + ' (TikTok)' : NGUON_NGAN[id] || id),
      mau: phan === 'ch' ? (KV_MAU[id] || '#A9B4BF') : (NGUON_MAU[id] || '#A9B4BF'),
      thu: phan === 'ch' ? KV_THU_TU.indexOf(id) : 0,
    })).filter((r) => r.x.c.dat > 0 || r.x.t.dat > 0);
  }, [h, phan]);
  const lay = (r, k) => {
    const c = r.x.c, t = r.x.t;
    if (k === 'ten') return r.ten;
    if (k === 'dat') return c.dat;
    if (k === 'huy') return tyLeSo(c.huy, c.dat);
    if (k === 'dhuy') { const a = tyLeSo(c.huy, c.dat), b = tyLeSo(t.huy, t.dat); return a != null && b != null ? a - b : null; }
    if (k === 'hoan') return tyLeSo(c.hoan, c.dat);
    if (k === 'dhoan') { const a = tyLeSo(c.hoan, c.dat), b = tyLeSo(t.hoan, t.dat); return a != null && b != null ? a - b : null; }
    return null;
  };
  const xep = useMemo(() => sapXep(ds, sx, lay), [ds, sx]);   // eslint-disable-line react-hooks/exhaustive-deps
  const tg = ds.reduce((a, r) => { ['c', 't'].forEach((ky) => ['dat', 'huy', 'hoan'].forEach((f) => { a[ky][f] += r.x[ky][f]; })); return a; },
    { c: { dat: 0, huy: 0, hoan: 0 }, t: { dat: 0, huy: 0, hoan: 0 } });
  if (!h) return <div className="bconl-trong">Đang tính huỷ / hoàn…</div>;
  const o = (r) => {
    const dh = lay(r, 'dhuy'), dho = lay(r, 'dhoan');
    return (<>
      <td className="giua">{fmt(r.x.c.dat / n, r.x.c.dat / n < 10 ? 1 : 0)}</td>
      <td className="giua so-chinh">{tyPt(r.x.c.huy, r.x.c.dat)}</td>
      <td className="giua"><span className={'bconl-pt ' + lopDiem(dh)}>{diemChu(dh)}</span></td>
      <td className="giua">{tyPt(r.x.c.hoan, r.x.c.dat)}</td>
      <td className="giua"><span className={'bconl-pt ' + lopDiem(dho)}>{diemChu(dho)}</span></td>
    </>);
  };
  return (
    <><div className="bx-hang"><NutBang b={bx} /></div><div className="bconl-bang-khung" ref={bx.ref}>
      <table className="bconl-bang gon">
        <thead><tr>
          <ThSx k="ten" sx={sx} doi={doiSx} chu canh="trai" lop="ten">{phan === 'ch' ? TEN.kv : 'Nguồn'}</ThSx>
          <ThSx k="dat" sx={sx} doi={doiSx} >{moiNgay('Đơn đặt', n === 1)}</ThSx>
          <ThSx k="huy" sx={sx} doi={doiSx} phu="/ đơn đặt">Huỷ</ThSx>
          <ThSx k="dhuy" sx={sx} doi={doiSx} phu={tenSo(n).toLowerCase()}>± huỷ</ThSx>
          <ThSx k="hoan" sx={sx} doi={doiSx} phu="/ đơn đặt">Hoàn</ThSx>
          <ThSx k="dhoan" sx={sx} doi={doiSx} phu={tenSo(n).toLowerCase()}>± hoàn</ThSx>
        </tr></thead>
        <tbody>{xep.map((r) => (
          <tr key={r.id}><td className="trai ten"><div className="bconl-ten"><ChamMau mau={r.mau} /><span className="bconl-ten-chu"><b>{r.ten}</b></span></div></td>{o(r)}</tr>))}</tbody>
        <tfoot><tr><td className="trai ten"><div className="bconl-ten"><b>Tổng cộng</b></div></td>{o({ x: tg })}</tr></tfoot>
      </table>
    </div></>);
}

// --- vận chuyển theo đơn vị: [đơn vị, đơn, huỷ, hoàn, đã giao, giờ TB, phí TB, tổng giờ, tổng phí, số đơn có phí]
export function VanChuyen({ h, n }) {
  const [sx, doiSx] = useSx({ k: 'don', tang: false }), bx = useBangXem('onl_vc', 'Vận chuyển theo đơn vị');
  const ds = useMemo(() => (h?.vc || []).map(([dv, don, huy, hoan, giao, gio, phi, gioT, phiT, soPhi]) => ({
    dv, don: n0(don), huy: n0(huy), hoan: n0(hoan), giao: n0(giao), gio: gio == null ? null : n0(gio), phi: phi == null ? null : n0(phi),
    gioT: gioT == null ? n0(gio) * n0(giao) : n0(gioT), phiT: phiT == null ? n0(phi) * n0(don) : n0(phiT), soPhi: soPhi == null ? (phi ? n0(don) : 0) : n0(soPhi),
  })), [h]);
  const tg = ds.reduce((a, r) => ({ don: a.don + r.don, huy: a.huy + r.huy, hoan: a.hoan + r.hoan, giao: a.giao + r.giao, gioT: a.gioT + r.gioT, phiT: a.phiT + r.phiT, soPhi: a.soPhi + r.soPhi }),
    { don: 0, huy: 0, hoan: 0, giao: 0, gioT: 0, phiT: 0, soPhi: 0 });
  tg.dv = 'Tổng cộng'; tg.gio = tg.giao > 0 ? tg.gioT / tg.giao : null; tg.phi = tg.soPhi > 0 ? tg.phiT / tg.soPhi : null;
  const lay = (r, k) => (k === 'dv' ? r.dv : k === 'huy' ? tyLeSo(r.huy, r.don) : k === 'hoan' ? tyLeSo(r.hoan, r.don) : k === 'ty' ? r.don : r[k]);
  const xep = useMemo(() => sapXep(ds, sx, lay), [ds, sx]);   // eslint-disable-line react-hooks/exhaustive-deps
  if (!h) return <div className="bconl-trong">Đang tính vận chuyển…</div>;
  if (!ds.length) return <div className="bconl-trong">Không có đơn giao hàng trong kỳ.</div>;
  const o = (r, tong) => (<>
    <td className="trai ten"><div className="bconl-ten"><span className="bconl-ten-chu"><b>{r.dv}</b></span></div></td>
    <td className="giua so-chinh">{fmt(r.don / n, r.don / n < 10 ? 1 : 0)}</td>
    <td className="giua">{tong ? '100%' : tyPt(r.don, tg.don)}</td>
    <td className="giua">{tyPt(r.huy, r.don)}</td>
    <td className="giua">{tyPt(r.hoan, r.don)}</td>
    <td className="giua">{fmt(r.giao / n, r.giao / n < 10 ? 1 : 0)}</td>
    <td className="giua">{gioChu(r.gio)}</td>
    <td className="phai">{r.phi == null ? '—' : ngh(r.phi)}</td>
  </>);
  return (
    <><div className="bx-hang"><NutBang b={bx} /></div><div className="bconl-bang-khung" ref={bx.ref}>
      <table className="bconl-bang gon">
        <thead><tr>
          <ThSx k="dv" sx={sx} doi={doiSx} chu canh="trai" lop="ten">Đơn vị vận chuyển</ThSx>
          <ThSx k="don" sx={sx} doi={doiSx} >{moiNgay('Đơn đặt', n === 1)}</ThSx>
          <ThSx k="ty" sx={sx} doi={doiSx}>{TEN.ty}</ThSx>
          <ThSx k="huy" sx={sx} doi={doiSx} phu="/ đơn đặt">Huỷ</ThSx>
          <ThSx k="hoan" sx={sx} doi={doiSx} phu="/ đơn đặt">Hoàn</ThSx>
          <ThSx k="giao" sx={sx} doi={doiSx} >{moiNgay('Đã giao', n === 1)}</ThSx>
          <ThSx k="gio" sx={sx} doi={doiSx} phu="đặt → giao">Thời gian giao</ThSx>
          <ThSx k="phi" sx={sx} doi={doiSx} canh="phai" phu="đơn có phí">Phí ship TB 1 đơn</ThSx>
        </tr></thead>
        <tbody>{xep.map((r) => <tr key={r.dv}>{o(r)}</tr>)}</tbody>
        <tfoot><tr>{o(tg, true)}</tr></tfoot>
      </table>
    </div></>);
}

// --- nhân viên chốt đơn (Website + Mạng xã hội trên Nhanh.vn): [nhân viên, nguồn, đơn, dt]
export function NhanVien({ h, n, dtNguon }) {
  const [sx, doiSx] = useSx({ k: 'dt', tang: false }), bx = useBangXem('onl_nv', 'Nhân viên chốt đơn');
  const [du, setDu] = useState(false);
  const ds = useMemo(() => {
    const m = new Map();
    (h?.nv || []).forEach(([nv, ng, don, dt]) => {
      const x = m.get(nv) || { nv, don: 0, dt: 0, web: 0, xh: 0 };
      x.don += n0(don); x.dt += n0(dt); if (ng === 'website') x.web += n0(dt); else x.xh += n0(dt);
      m.set(nv, x);
    });
    return [...m.values()];
  }, [h]);
  const tg = ds.reduce((a, r) => ({ don: a.don + r.don, dt: a.dt + r.dt, web: a.web + r.web, xh: a.xh + r.xh }), { don: 0, dt: 0, web: 0, xh: 0 });
  const lay = (r, k) => (k === 'nv' ? r.nv : k === 'aov' ? (r.don > 0 ? r.dt / r.don : null) : k === 'ty' ? r.dt : r[k]);
  const xep = useMemo(() => sapXep(ds, sx, lay), [ds, sx]);   // eslint-disable-line react-hooks/exhaustive-deps
  if (!h) return <div className="bconl-trong">Đang tính nhân viên chốt đơn…</div>;
  if (!ds.length) return <div className="bconl-trong">Không có đơn Website / Mạng xã hội trong kỳ.</div>;
  const hien = xep.slice(0, du ? xep.length : 15);
  const cl = hien.reduce((a, r) => ({ don: a.don + r.don, dt: a.dt + r.dt, web: a.web + r.web, xh: a.xh + r.xh }), { don: 0, dt: 0, web: 0, xh: 0 });
  const con = { nv: `Còn lại · ${fmt(ds.length - hien.length)} người`, don: tg.don - cl.don, dt: tg.dt - cl.dt, web: tg.web - cl.web, xh: tg.xh - cl.xh };
  const o = (r, i, tong) => (<>
    <td className="giua hang">{i == null ? '' : i + 1}</td>
    <td className="trai ten"><div className="bconl-ten"><span className="bconl-ten-chu"><b title={r.nv}>{r.nv}</b></span></div></td>
    <td className="phai so-chinh">{ngh(r.dt / n)}</td>
    <td className="giua">{tong ? '100%' : tyPt(r.dt, tg.dt)}</td>
    <td className="giua">{fmt(r.don / n, r.don / n < 10 ? 1 : 0)}</td>
    <td className="phai">{ngh(r.don > 0 ? r.dt / r.don : null)}</td>
    <td className="phai">{ngh(r.web / n)}</td>
    <td className="phai">{ngh(r.xh / n)}</td>
  </>);
  const chenh = dtNguon != null ? tg.dt - dtNguon : null;
  return (
    <div className="bconl-nv">
      <div className="bx-hang"><NutBang b={bx} /></div>
      <div className="bconl-bang-khung" ref={bx.ref}>
        <table className="bconl-bang gon co-hang">
          <thead><tr>
            <th className="giua hang">#</th>
            <ThSx k="nv" sx={sx} doi={doiSx} chu canh="trai" lop="ten">Nhân viên</ThSx>
            <ThSx k="dt" sx={sx} doi={doiSx} canh="phai" >{moiNgay(TEN.dt, n === 1)}</ThSx>
            <ThSx k="ty" sx={sx} doi={doiSx}>{TEN.ty}</ThSx>
            <ThSx k="don" sx={sx} doi={doiSx} >{moiNgay(TEN.don, n === 1)}</ThSx>
            <ThSx k="aov" sx={sx} doi={doiSx} canh="phai" >{TEN.gtd}</ThSx>
            <ThSx k="web" sx={sx} doi={doiSx} canh="phai" >{moiNgay('Website', n === 1)}</ThSx>
            <ThSx k="xh" sx={sx} doi={doiSx} canh="phai" >{moiNgay('Mạng xã hội', n === 1)}</ThSx>
          </tr></thead>
          <tbody>
            {hien.map((r, i) => <tr key={r.nv}>{o(r, i)}</tr>)}
            {hien.length < ds.length && <tr className="con-lai">{o(con)}</tr>}
          </tbody>
          <tfoot><tr>{o({ ...tg, nv: `Tổng cộng · ${fmt(ds.length)} người` }, null, true)}</tr></tfoot>
        </table>
      </div>
      {ds.length > 15 && <button type="button" className="bconl-nut-phu them" onClick={() => setDu((x) => !x)}>{du ? 'Thu gọn còn 15 người' : `Xem đủ ${fmt(ds.length)} người`}</button>}
      <p className="bconl-ghi">
        Nhân viên bán ghi trên đơn Nhanh.vn (chưa ghi thì lấy người tạo đơn), chỉ đơn Website và Mạng xã hội; đã loại đơn huỷ / hoàn và túi / bao bì.
        {chenh != null && Math.abs(chenh / n) >= 50000 ? ` Tổng theo nhân viên tính trên từng đơn Nhanh.vn nên lệch ${nghDau(chenh / n)} mỗi ngày so với Website + Mạng xã hội của bảng nguồn (lớp số liệu chung).` : ' Khớp tổng Website + Mạng xã hội của bảng nguồn.'}
      </p>
    </div>);
}
