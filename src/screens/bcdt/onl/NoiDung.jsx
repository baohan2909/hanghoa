// NEW - 3.242.x: PHẦN ONLINE — TikTok theo nội dung bán: LIVE / Video / Trưng bày (thẻ sản phẩm, trang shop) / Khác
//   Nguồn: fn_bc_onl_them.nd [nguồn, tài khoản, live|video|the|khac, dt, sl, đơn] — đơn TikTok (API), đã loại huỷ, phụ kiện.
//   Online công ty / tổng: nguồn → tài khoản · Online cửa hàng: khu vực → tài khoản (cửa hàng ghi dưới tên).
import { Fragment, useMemo, useState } from 'react';
import { fmt, n0, KV_MAU, KV_TEN, KV_THU_TU } from '../chung.js';
import { TEN, ngh, moiNgay } from '../ten.js';
import { tyPt, NGUON_MAU, NGUON_NGAN, ND_TEN, ND_MAU, ND_THU_TU } from './chung.js';
import { ThSx, Chev, ChamMau, ThanhTy, useSx, sapXep } from './ui.jsx';
import { useBangXem, NutBang } from '../BangXem.jsx';

const SO0 = () => ({ live: 0, video: 0, the: 0, khac: 0, dt: 0, don: 0 });
const cong = (a, b) => { ND_THU_TU.forEach((k) => { a[k] += b[k]; }); a.dt += b.dt; a.don += b.don; return a; };

export default function NoiDung({ h, d, n, phan }) {
  const bx = useBangXem('onl_nd', 'TikTok theo LIVE, video, trưng bày');
  const [sx, doiSx] = useSx({ k: 'dt', tang: false });
  const [mo, setMo] = useState(() => new Set());
  const { cay, tong } = useMemo(() => {
    const ten = new Map();
    (d.bang || []).forEach((r) => { if (String(r.n).startsWith('tt_')) ten.set(r.n + '|' + (r.ct || ''), r); });
    const la = new Map();
    (h?.nd || []).forEach(([ng, k, loai, dt, , don]) => {
      const id = ng + '|' + (k || '');
      const x = la.get(id) || { id, ng, k: k || '', so: SO0() };
      const l = ND_THU_TU.includes(loai) ? loai : 'khac';
      x.so[l] += n0(dt); x.so.dt += n0(dt); x.so.don += n0(don);
      la.set(id, x);
    });
    const cha = new Map(), tg = SO0();
    la.forEach((x) => {
      const b = ten.get(x.id);
      const kv = phan === 'ch' ? (b?.kv || '?') : null;
      const idCha = phan === 'ch' ? 'kv:' + kv : 'n:' + x.ng;
      const c = cha.get(idCha) || {
        id: idCha, so: SO0(), con: [],
        ten: phan === 'ch' ? (KV_TEN[kv] || 'Chưa rõ khu vực') : (NGUON_NGAN[x.ng] || x.ng),
        mau: phan === 'ch' ? (KV_MAU[kv] || '#A9B4BF') : (NGUON_MAU[x.ng] || '#A9B4BF'),
        thu: phan === 'ch' ? KV_THU_TU.indexOf(kv) : 0,
      };
      c.con.push({ id: x.id, so: x.so, ten: b?.ten || (x.k ? '@' + x.k : 'Mua thẳng trên shop'), phu: phan === 'ch' ? (b?.ten_ch || '') : (x.k && b?.ten && b.ten !== '@' + x.k ? '@' + x.k : '') });
      cong(c.so, x.so); cong(tg, x.so);
      cha.set(idCha, c);
    });
    return { cay: [...cha.values()], tong: tg };
  }, [h, d, phan]);

  const lay = (x, k) => (k === 'ten' ? x.ten : k === 'don' ? x.so.don : k.startsWith('p_') ? (x.so.dt > 0 ? x.so[k.slice(2)] / x.so.dt : null) : x.so[k]);
  const xep = useMemo(() => sapXep(cay, sx, lay).map((c) => ({ ...c, con: sapXep(c.con, sx, lay) })), [cay, sx]);
  if (!h) return <div className="bconl-trong">Đang tính LIVE / Video / Trưng bày…</div>;
  if (!(tong.dt > 0)) return <div className="bconl-trong">Không có đơn TikTok trong kỳ.</div>;
  const bat = (id) => setMo((s) => { const m = new Set(s); if (m.has(id)) m.delete(id); else m.add(id); return m; });
  const oLoai = (so, l) => (
    <td className="phai"><span className="bconl-o2"><b>{ngh(so[l] / n)}</b><small>{tyPt(so[l], so.dt, 0)}</small></span></td>);
  const dong = (x, cap) => {
    const coCon = x.con?.length > 0, dangMo = mo.has(x.id);
    return (
      <Fragment key={x.id}>
        <tr className={`cap${cap}${coCon ? ' co-con' : ''}${dangMo ? ' mo' : ''}`} onClick={coCon ? () => bat(x.id) : undefined}>
          <td className="trai ten">
            <div className="bconl-ten" style={{ paddingLeft: cap * 16 }}>
              {coCon ? <Chev mo={dangMo} /> : <span className="bconl-chev-trong" />}
              {x.mau && <ChamMau mau={x.mau} />}
              <span className="bconl-ten-chu"><b title={x.ten}>{x.ten}</b>{x.phu && <small>{x.phu}</small>}</span>
            </div>
          </td>
          <td className="phai so-chinh">{ngh(x.so.dt / n)}</td>
          <td className="giua co-thanh"><ThanhTy ds={ND_THU_TU.map((l) => ({ k: l, ten: ND_TEN[l], v: x.so[l], mau: ND_MAU[l] }))} /></td>
          {ND_THU_TU.map((l) => <Fragment key={l}>{oLoai(x.so, l)}</Fragment>)}
          <td className="giua">{fmt(x.so.don / n, x.so.don / n < 10 ? 1 : 0)}</td>
        </tr>
        {coCon && dangMo && x.con.map((c) => dong(c, cap + 1))}
      </Fragment>);
  };
  return (
    <div className="bconl-nd">
      <div className="bconl-nd-tom">
        {ND_THU_TU.map((l) => (
          <div key={l} className="bconl-nd-o" style={{ '--m': ND_MAU[l] }}>
            <span><i />{ND_TEN[l]}</span>
            <b>{ngh(tong[l] / n)}</b>
            <small>{tyPt(tong[l], tong.dt)} doanh thu TikTok</small>
          </div>))}
      </div>
      <div className="bx-hang"><NutBang b={bx} /></div>
      <div className="bconl-bang-khung" ref={bx.ref}>
        <table className="bconl-bang">
          <thead>
            <tr>
              <ThSx k="ten" sx={sx} doi={doiSx} chu canh="trai" lop="ten">{phan === 'ch' ? 'Khu vực / tài khoản' : 'Nguồn / tài khoản'}</ThSx>
              <ThSx k="dt" sx={sx} doi={doiSx} canh="phai" >{moiNgay(TEN.dt, n === 1)}</ThSx>
              <th className="giua"><span className="bconl-th-tinh"><b>Cơ cấu</b><small>LIVE · Video · Trưng bày · Khác</small></span></th>
              {ND_THU_TU.map((l) => <ThSx key={l} k={l} sx={sx} doi={doiSx} canh="phai" phu="doanh thu, tỷ trọng">{ND_TEN[l]}</ThSx>)}
              <ThSx k="don" sx={sx} doi={doiSx} >{moiNgay(TEN.don, n === 1)}</ThSx>
            </tr>
          </thead>
          <tbody>{xep.map((x) => dong(x, 0))}</tbody>
          <tfoot>
            <tr>
              <td className="trai ten"><div className="bconl-ten"><span className="bconl-chev-trong" /><b>Tổng cộng</b></div></td>
              <td className="phai so-chinh">{ngh(tong.dt / n)}</td>
              <td className="giua co-thanh"><ThanhTy ds={ND_THU_TU.map((l) => ({ k: l, ten: ND_TEN[l], v: tong[l], mau: ND_MAU[l] }))} /></td>
              {ND_THU_TU.map((l) => <Fragment key={l}>{oLoai(tong, l)}</Fragment>)}
              <td className="giua">{fmt(tong.don / n, 0)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="bconl-ghi">
        Trưng bày: đơn từ thẻ sản phẩm / trang shop (không qua LIVE hay video). Khác: TikTok không ghi nội dung (thường là đơn mua thẳng trên shop).
        {phan !== 'ch' ? ' 2 shop TikTok phụ lấy qua Nhanh.vn nên không có thông tin LIVE / Video.' : ''}
      </p>
    </div>);
}
