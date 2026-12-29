// NEW - 3.242.x: PHẦN ONLINE CỬA HÀNG — xếp hạng tài khoản TikTok · điểm bán chưa có tài khoản / có tài khoản nhưng không phát sinh đơn
import { useMemo, useState } from 'react';
import { fmt, n0, ngayVN, KV_MAU, KV_TEN, KV_THU_TU } from '../chung.js';
import { TEN, ngh, moiNgay, tenSo, tenKyTruoc } from '../ten.js';
import { ptSo, tyPt, conSo, cong, SO0 } from './chung.js';
import { Seg, ThSx, Pt, ChamMau, useSx, sapXep } from './ui.jsx';
import { useBangXem, NutBang } from '../BangXem.jsx';

// --- xếp hạng tài khoản: d.bang (tt_ch) + LIVE / Video từ h.nd
export function XepHangTk({ d, h, n, moHoSo }) {   // NEW - 3.242.1: bấm tên cửa hàng → hồ sơ cửa hàng
  const [sx, doiSx] = useSx({ k: 'dt', tang: false }), bx = useBangXem('onl_tk', 'Tài khoản TikTok cửa hàng', { truoc: () => setDu(true) });
  const [du, setDu] = useState(false);
  const ds = useMemo(() => {
    const nd = new Map();
    (h?.nd || []).forEach(([ng, k, l, dt]) => { if (ng !== 'tt_ch') return; const x = nd.get(k) || { live: 0, video: 0, tong: 0 }; if (l === 'live') x.live += n0(dt); if (l === 'video') x.video += n0(dt); x.tong += n0(dt); nd.set(k, x); });
    return (d.bang || []).filter((r) => r.k === 'ONL_CH' && conSo(r)).map((r) => ({ ...r, ndx: nd.get(r.ct) }));
  }, [d, h]);
  const lay = (r, k) => {
    switch (k) {
      case 'ten': return r.ten; case 'ch': return r.ten_ch || ''; case 'kv': return KV_THU_TU.indexOf(r.kv);
      case 'dt': return n0(r.dt); case 'pt': return ptSo(r.dt, r.dt0); case 'don': return n0(r.don);
      case 'aov': return n0(r.don) > 0 ? r.dt / r.don : null; case 'nd': return n0(r.nd);
      case 'live': return r.ndx?.tong > 0 ? r.ndx.live / r.ndx.tong : null; case 'video': return r.ndx?.tong > 0 ? r.ndx.video / r.ndx.tong : null;
      case 'sale': return n0(r.dt) > 0 ? r.s / r.dt : null; default: return null;
    }
  };
  const xep = useMemo(() => sapXep(ds, sx, lay), [ds, sx]);   // eslint-disable-line react-hooks/exhaustive-deps
  const hien = xep.slice(0, du ? xep.length : 20);
  const tg = ds.reduce((a, r) => cong(a, r), SO0());
  const cl = hien.reduce((a, r) => cong(a, r), SO0());
  const con = { dt: tg.dt - cl.dt, dt0: tg.dt0 - cl.dt0, don: tg.don - cl.don, s: tg.s - cl.s };
  const coDon = ds.filter((r) => n0(r.don) > 0).length;
  if (!ds.length) return <div className="bconl-trong">Không có tài khoản TikTok cửa hàng phát sinh đơn trong kỳ.</div>;
  return (
    <div className="bconl-xh">
      <div className="bx-hang"><NutBang b={bx} /></div>
      <div className="bconl-bang-khung" ref={bx.ref}>
        <table className="bconl-bang co-hang">
          <thead><tr>
            <th className="giua hang">#</th>
            <ThSx k="ten" sx={sx} doi={doiSx} chu canh="trai" lop="ten">{TEN.tk}</ThSx>
            <ThSx k="ch" sx={sx} doi={doiSx} chu canh="trai" lop="ch">{TEN.ch}</ThSx>
            <ThSx k="kv" sx={sx} doi={doiSx} chu canh="trai">{TEN.kv}</ThSx>
            <ThSx k="dt" sx={sx} doi={doiSx} canh="phai" >{moiNgay(TEN.dt, n === 1)}</ThSx>
            <ThSx k="pt" sx={sx} doi={doiSx} >{tenSo(n)}</ThSx>
            <ThSx k="don" sx={sx} doi={doiSx} >{moiNgay(TEN.don, n === 1)}</ThSx>
            <ThSx k="aov" sx={sx} doi={doiSx} canh="phai" >{TEN.gtd}</ThSx>
            <ThSx k="nd" sx={sx} doi={doiSx} phu={`trong ${fmt(n)} ngày`}>{TEN.ngayBan}</ThSx>
            <ThSx k="live" sx={sx} doi={doiSx} phu="tỷ trọng">LIVE</ThSx>
            <ThSx k="video" sx={sx} doi={doiSx} phu="tỷ trọng">Video</ThSx>
            <ThSx k="sale" sx={sx} doi={doiSx} >{TEN.psale}</ThSx>
          </tr></thead>
          <tbody>
            {hien.map((r, i) => (
              <tr key={r.ct + r.ch}>
                <td className="giua hang">{i + 1}</td>
                <td className="trai ten"><div className="bconl-ten"><span className="bconl-ten-chu"><b title={r.ten}>{r.ten}</b>{r.ten !== '@' + r.ct && <small>@{r.ct}</small>}</span></div></td>
                <td className="trai ch">{moHoSo && r.ch
                  ? <button type="button" className="bconl-cat bconl-lk" title={`Mở hồ sơ ${r.ten_ch || r.ch}`} onClick={() => moHoSo(r.ch)}>{r.ten_ch || r.ch}</button>
                  : <span className="bconl-cat" title={r.ten_ch}>{r.ten_ch || r.ch}</span>}</td>
                <td className="trai"><span className="bconl-kv"><ChamMau mau={KV_MAU[r.kv] || '#A9B4BF'} />{KV_TEN[r.kv] || '—'}</span></td>
                <td className="phai so-chinh">{ngh(n0(r.dt) / n)}</td>
                <td className="giua"><Pt v={ptSo(r.dt, r.dt0)} /></td>
                <td className="giua">{fmt(n0(r.don) / n, n0(r.don) / n < 10 ? 1 : 0)}</td>
                <td className="phai">{ngh(n0(r.don) > 0 ? r.dt / r.don : null)}</td>
                <td className="giua">{fmt(r.nd)}</td>
                <td className="giua">{r.ndx ? tyPt(r.ndx.live, r.ndx.tong, 0) : '—'}</td>
                <td className="giua">{r.ndx ? tyPt(r.ndx.video, r.ndx.tong, 0) : '—'}</td>
                <td className="giua">{tyPt(r.s, r.dt, 0)}</td>
              </tr>))}
            {hien.length < ds.length && (
              <tr className="con-lai">
                <td className="giua hang" />
                <td className="trai ten" colSpan={3}><div className="bconl-ten"><b>Còn lại · {fmt(ds.length - hien.length)} tài khoản</b></div></td>
                <td className="phai so-chinh">{ngh(con.dt / n)}</td>
                <td className="giua"><Pt v={ptSo(con.dt, con.dt0)} /></td>
                <td className="giua">{fmt(con.don / n, con.don / n < 10 ? 1 : 0)}</td>
                <td className="phai">{ngh(con.don > 0 ? con.dt / con.don : null)}</td>
                <td className="giua" colSpan={3}>—</td>
                <td className="giua">{tyPt(con.s, con.dt, 0)}</td>
              </tr>)}
          </tbody>
          <tfoot><tr>
            <td className="giua hang" />
            <td className="trai ten" colSpan={3}><div className="bconl-ten"><b>Tổng cộng · {fmt(coDon)} tài khoản có đơn</b></div></td>
            <td className="phai so-chinh">{ngh(tg.dt / n)}</td>
            <td className="giua"><Pt v={ptSo(tg.dt, tg.dt0)} /></td>
            <td className="giua">{fmt(tg.don / n, 0)}</td>
            <td className="phai">{ngh(tg.don > 0 ? tg.dt / tg.don : null)}</td>
            <td className="giua" colSpan={3}>—</td>
            <td className="giua">{tyPt(tg.s, tg.dt, 0)}</td>
          </tr></tfoot>
        </table>
      </div>
      {ds.length > 20 && <button type="button" className="bconl-nut-phu them" onClick={() => setDu((x) => !x)}>{du ? 'Thu gọn còn 20 tài khoản' : `Xem đủ ${fmt(ds.length)} tài khoản`}</button>}
    </div>);
}

// --- điểm bán CH / DB đang hoạt động chưa có tài khoản TikTok / có tài khoản nhưng không phát sinh đơn trong kỳ
export function CuaHangThieu({ d, n }) {
  const th = d.thieu || { so_ch: 0, co_tk: 0, co_don: 0, ds: [] };
  const chua = (th.ds || []).filter((x) => x.loai === 'chua'), khong = (th.ds || []).filter((x) => x.loai === 'khong');
  const [loai, setLoai] = useState(khong.length && !chua.length ? 'khong' : 'chua');
  const [sx, doiSx] = useSx({ k: 'kv', tang: true }), bx = useBangXem('onl_thieu', 'Có tài khoản, không có đơn');
  const ds = loai === 'chua' ? chua : khong;
  const lay = (x, k) => (k === 'ten' ? x.ten : k === 'kv' ? String(KV_THU_TU.indexOf(x.kv)).padStart(2, '0') + x.ten : k === 'cuoi' ? (x.cuoi || '') : k === 'dt0' ? n0(x.dt0) : x.ma);
  const xep = useMemo(() => sapXep(ds, sx, lay), [ds, sx]);   // eslint-disable-line react-hooks/exhaustive-deps
  const theoKv = KV_THU_TU.map((k) => ({ k, n: ds.filter((x) => x.kv === k).length })).filter((x) => x.n);
  return (
    <div className="bconl-thieu">
      <div className="bconl-thieu-tom">
        <span><b>{fmt(th.so_ch)}</b> điểm bán đang hoạt động</span>
        <span><b>{fmt(th.co_tk)}</b> có tài khoản TikTok</span>
        <span><b>{fmt(th.co_don)}</b> phát sinh đơn trong kỳ</span>
        <span className="canh"><b>{fmt(chua.length)}</b> chưa có tài khoản</span>
        <span className="canh"><b>{fmt(khong.length)}</b> có tài khoản, không có đơn</span>
      </div>
      <div className="bconl-bd-thanh">
        <Seg nho ds={[['chua', `Chưa có tài khoản (${fmt(chua.length)})`], ['khong', `Có tài khoản, không có đơn (${fmt(khong.length)})`]]} v={loai} doi={setLoai} nhan="Loại" />
        <small>{theoKv.map((x) => `${KV_TEN[x.k]} ${fmt(x.n)}`).join(' · ')}</small>
      </div>
      {!ds.length ? <div className="bconl-trong">Không có điểm bán nào trong nhóm này.</div> : loai === 'chua' ? (
        <div className="bconl-thieu-luoi">
          {theoKv.map(({ k }) => (
            <div key={k} className="bconl-thieu-kv">
              <div className="bconl-thieu-kv-dau"><ChamMau mau={KV_MAU[k]} /><b>{KV_TEN[k]}</b><span>{fmt(ds.filter((x) => x.kv === k).length)} điểm bán</span></div>
              <ul>{ds.filter((x) => x.kv === k).sort((a, b) => a.ten.localeCompare(b.ten, 'vi')).map((x) => (
                <li key={x.ma}><span>{x.ten}</span><small>{x.ma}</small></li>))}</ul>
            </div>))}
        </div>
      ) : (
        <><div className="bx-hang"><NutBang b={bx} /></div><div className="bconl-bang-khung cao" ref={bx.ref}>
          <table className="bconl-bang gon">
            <thead><tr>
              <ThSx k="ten" sx={sx} doi={doiSx} chu canh="trai" lop="ten">Cửa hàng / điểm bán</ThSx>
              <ThSx k="kv" sx={sx} doi={doiSx} chu canh="trai">{TEN.kv}</ThSx>
              {loai === 'khong' && <th className="trai"><span className="bconl-th-tinh"><b>Tài khoản đã gắn</b></span></th>}
              {loai === 'khong' && <ThSx k="cuoi" sx={sx} doi={doiSx} phu="có đơn">Ngày cuối</ThSx>}
              {loai === 'khong' && <ThSx k="dt0" sx={sx} doi={doiSx} canh="phai" phu="cả kỳ">{`Doanh thu ${tenKyTruoc(n)}`}</ThSx>}
            </tr></thead>
            <tbody>{xep.map((x) => (
              <tr key={x.ma}>
                <td className="trai ten"><div className="bconl-ten"><span className="bconl-ten-chu"><b>{x.ten}</b><small>{x.ma}</small></span></div></td>
                <td className="trai"><span className="bconl-kv"><ChamMau mau={KV_MAU[x.kv] || '#A9B4BF'} />{KV_TEN[x.kv] || '—'}</span></td>
                {loai === 'khong' && <td className="trai"><span className="bconl-cat">{(x.tk || []).map((t) => '@' + t).join(', ')}</span></td>}
                {loai === 'khong' && <td className="giua">{x.cuoi ? ngayVN(x.cuoi) : 'Chưa có đơn'}</td>}
                {loai === 'khong' && <td className="phai">{n0(x.dt0) > 0 ? ngh(x.dt0) : '—'}</td>}
              </tr>))}</tbody>
          </table>
        </div></>)}
    </div>);
}
