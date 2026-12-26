// NEW - 3.242.x: PHẦN ONLINE — sản phẩm bán chạy (mã mẫu) theo ngành Mũ bảo hiểm / Nón vải (fn_bc_onl_sp, SQL 461: 60 mẫu / ngành + tổng ngành)
//   3.258.0: nón vải gom theo mẫu (bỏ màu, bỏ size); bộ lọc LocHang: ô tìm, loại hàng, hàng chính / sale, nhóm cấp 3
//   Dòng "Còn lại" + dòng "Tổng" để bảng cộng khớp tổng ngành. Phụ kiện không vào bảng sản phẩm.
import { useMemo, useState } from 'react';
import { fmt, n0, useTaiPt } from '../chung.js';
import { TEN, ngh, moiNgay, tenSo } from '../ten.js';
import { ptSo, tyPt } from './chung.js';
import { ThSx, Pt, Hinh, useSx, sapXep } from './ui.jsx';
import LocHang, { LOC_TRONG, coLoc, guiLoc, khoaLoc } from '../LocHang.jsx';

const NG = [['BH', TEN.bh], ['NV', TEN.nv]];

export default function SanPham({ args, khoa, n, tenTk = 'Tài khoản bán' }) {
  const [loc, setLoc] = useState({ ...LOC_TRONG, ng: 'BH' });
  const ng = loc.ng;
  // máy chủ trả cả hai loại hàng → đổi Mũ bảo hiểm / Nón vải không phải tải lại
  const s = useTaiPt(true, 'fn_bc_onl_sp', { ...args, p_loc: { ...guiLoc(loc), ng: '' } }, khoa + '|' + khoaLoc({ ...loc, ng: '' }));
  const d = s.d;
  const [du, setDu] = useState(false);
  const [sx, doiSx] = useSx({ k: 'dt', tang: false });
  const g = d?.sp?.[ng] || { tong: {}, ds: [] };
  const tong = g.tong || {};
  const tongDt0 = n0(tong.dt0);
  const ds = useMemo(() => (g.ds || []).map((x, i) => ({ ...x, hang: i + 1 })), [g]);
  const hien = ds.slice(0, du ? 60 : 15);
  const lay = (x, k) => (k === 'ten' ? x.mm : k === 'sl' ? n0(x.sl) : k === 'dt' ? n0(x.dt) : k === 'pt' ? ptSo(x.dt, x.dt0) : k === 'sale' ? (n0(x.dt) > 0 ? x.dt_s / x.dt : null) : k === 'tk' ? n0(x.so_tk) : k === 'hang' ? -x.hang : n0(x.dt));
  const xep = useMemo(() => sapXep(hien, sx, lay), [hien, sx]);   // eslint-disable-line react-hooks/exhaustive-deps
  const cl = hien.reduce((a, x) => ({ sl: a.sl + n0(x.sl), dt: a.dt + n0(x.dt), dt_s: a.dt_s + n0(x.dt_s), dt0: a.dt0 + n0(x.dt0) }), { sl: 0, dt: 0, dt_s: 0, dt0: 0 });
  const con = { sl: n0(tong.sl) - cl.sl, dt: n0(tong.dt) - cl.dt, dt_s: n0(tong.dt_s) - cl.dt_s, dt0: tongDt0 - cl.dt0, so: n0(tong.so) - hien.length };
  const ten = NG.find((x) => x[0] === ng)[1];
  return (
    <div className="bconl-sp">
      <div className="bconl-bd-thanh">
        <LocHang lop="tran" loc={loc} dat={setLoc} n3={d?.n3} nganh={NG} donVi="số lượng bán" />
        <small>{fmt(tong.so)} mẫu có bán · {moiNgay(TEN.dt, n === 1)} {ngh(n0(tong.dt) / n)} · {moiNgay(TEN.sl, n === 1)} {fmt(n0(tong.sl) / n, 0)}</small>
      </div>
      {s.loi && <div className="bconl-trong">Không tải được sản phẩm: {s.loi}</div>}
      {!d ? !s.loi && <div className="bconl-trong">Đang tải sản phẩm…</div> : !ds.length ? <div className="bconl-trong">{coLoc({ ...loc, ng: '' }) ? `Không có ${ten.toLowerCase()} nào khớp bộ lọc.` : `Không có ${ten.toLowerCase()} bán ra trong kỳ.`}</div> : (
        <div className={'bconl-bang-khung' + (s.dang ? ' sc5-mo-dan' : '')}>
          <table className="bconl-bang sp co-hang">
            <thead>
              <tr>
                <ThSx k="hang" sx={sx} doi={doiSx} lop="hang">#</ThSx>
                <ThSx k="ten" sx={sx} doi={doiSx} chu canh="trai" lop="ten">{TEN.mau}</ThSx>
                <ThSx k="sl" sx={sx} doi={doiSx} >{moiNgay(TEN.sl, n === 1)}</ThSx>
                <ThSx k="dt" sx={sx} doi={doiSx} canh="phai" >{moiNgay(TEN.dt, n === 1)}</ThSx>
                <th className="giua"><span className="bconl-th-tinh"><b>{TEN.ty}</b></span></th>
                <ThSx k="pt" sx={sx} doi={doiSx} >{tenSo(n)}</ThSx>
                <ThSx k="sale" sx={sx} doi={doiSx} >{TEN.psale}</ThSx>
                <ThSx k="tk" sx={sx} doi={doiSx} phu="trong kỳ">{tenTk}</ThSx>
              </tr>
            </thead>
            <tbody>
              {xep.map((x) => (
                <tr key={x.mm}>
                  <td className="giua hang">{x.hang}</td>
                  <td className="trai ten">
                    <div className="bconl-sp-ten">
                      <Hinh url={x.hinh} ma={x.mm} />
                      <span className="bconl-ten-chu"><b title={x.ten}>{x.mm}</b><small>{x.n3 || x.ten}{ng === 'NV' && n0(x.so_mau) > 0 ? ` · ${fmt(x.so_mau)} màu` : ''}</small></span>
                    </div>
                  </td>
                  <td className="giua">{fmt(n0(x.sl) / n, n0(x.sl) / n < 10 ? 1 : 0)}</td>
                  <td className="phai so-chinh">{ngh(n0(x.dt) / n)}</td>
                  <td className="giua">{tyPt(x.dt, tong.dt)}</td>
                  <td className="giua"><Pt v={ptSo(x.dt, x.dt0)} /></td>
                  <td className="giua">{tyPt(x.dt_s, x.dt, 0)}</td>
                  <td className="giua">{fmt(x.so_tk)}</td>
                </tr>))}
              {con.so > 0 && (
                <tr className="con-lai">
                  <td className="giua hang" />
                  <td className="trai ten"><div className="bconl-sp-ten"><span className="bconl-ten-chu"><b>Còn lại · {fmt(con.so)} mẫu</b></span></div></td>
                  <td className="giua">{fmt(con.sl / n, con.sl / n < 10 ? 1 : 0)}</td>
                  <td className="phai so-chinh">{ngh(con.dt / n)}</td>
                  <td className="giua">{tyPt(con.dt, tong.dt)}</td>
                  <td className="giua"><Pt v={ptSo(con.dt, con.dt0)} /></td>
                  <td className="giua">{tyPt(con.dt_s, con.dt, 0)}</td>
                  <td className="giua">—</td>
                </tr>)}
            </tbody>
            <tfoot>
              <tr>
                <td className="giua hang" />
                <td className="trai ten"><div className="bconl-sp-ten"><b>Tổng {ten.toLowerCase()} · {fmt(tong.so)} mẫu</b></div></td>
                <td className="giua">{fmt(n0(tong.sl) / n, 0)}</td>
                <td className="phai so-chinh">{ngh(n0(tong.dt) / n)}</td>
                <td className="giua">100%</td>
                <td className="giua"><Pt v={ptSo(tong.dt, tongDt0)} /></td>
                <td className="giua">{tyPt(tong.dt_s, tong.dt, 0)}</td>
                <td className="giua">—</td>
              </tr>
            </tfoot>
          </table>
        </div>)}
      {ds.length > 15 && <button type="button" className="bconl-nut-phu them" onClick={() => setDu((x) => !x)}>{du ? 'Thu gọn còn 15 mẫu' : `Xem ${ds.length} mẫu bán chạy nhất`}</button>}
    </div>);
}
