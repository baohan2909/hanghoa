// NEW - 3.242.x: HỒ SƠ CỬA HÀNG — TikTok của cửa hàng (tài khoản tt_creator gắn mã cửa hàng + doanh thu Online cửa hàng trong kỳ)
//   Đơn TikTok của cửa hàng không nằm trong doanh thu bán tại cửa hàng → cột riêng, không cộng.
import { useMemo } from 'react';
import { fmt, n0 } from '../chung.js';
import { TEN, ngh, moiNgay, tenSo } from '../ten.js';
import { chia, ptSo, LOAI_TT, useSx } from './tienIch.js';
import { Muc, Th, Chip, Trong } from './ThanhPhan.jsx';
import { useBangXem, NutBang } from '../BangXem.jsx';

export default function TikTokCh({ d, n }) {
  const rows = useMemo(() => {
    const m = new Map();
    for (const x of d.tt || []) m.set(x.tk, { tk: x.tk, ten: x.ten, loai: x.loai, dt: n0(x.dt), don: n0(x.don), sl: n0(x.sl), dt0: n0(x.dt0), gan: false });
    for (const x of d.tt_gan || []) { const r = m.get(x.tk); if (r) { r.gan = true; r.loai = r.loai || x.loai; r.ten = r.ten || x.ten; } else m.set(x.tk, { tk: x.tk, ten: x.ten, loai: x.loai, dt: 0, don: 0, sl: 0, dt0: 0, gan: true }); }
    return [...m.values()].map((r) => ({ ...r, tb: r.dt / n, gtd: chia(r.dt, r.don), pt: ptSo(r.dt, r.dt0) }));
  }, [d, n]);
  const { ds, sx, bam } = useSx(rows, 'dt');
  const p = { sx, bam }, bx = useBangXem('hs_tt', 'Online cửa hàng');
  const T = rows.reduce((o, r) => ({ dt: o.dt + r.dt, don: o.don + r.don, sl: o.sl + r.sl, dt0: o.dt0 + r.dt0 }), { dt: 0, don: 0, sl: 0, dt0: 0 });
  return (
    <Muc id="bchs-tt" ten={TEN.ONL_CH} phu="Tài khoản TikTok gắn mã cửa hàng · cột riêng, không cộng vào doanh thu cửa hàng">
      {!rows.length ? <Trong chu="Cửa hàng chưa có tài khoản TikTok được ghi nhận và không có đơn TikTok trong kỳ." /> : (
        <><div className="bx-hang"><NutBang b={bx} /></div><div className="bchs-bang-khung" ref={bx.ref}>
          <table className="bchs-bang">
            <thead><tr>
              <Th k="tk" lop="" chu {...p}>{TEN.tk}</Th>
              <Th k="loai" chu {...p}>Loại</Th>
              <Th k="dt" lop="tien" {...p}>{TEN.dt}</Th>
              {n > 1 && <Th k="tb" lop="tien" {...p}>{moiNgay(TEN.dt, false)}</Th>}
              <Th k="don" {...p}>{TEN.don}</Th>
              <Th k="gtd" lop="tien" {...p}>{TEN.gtd}</Th>
              <Th k="pt" {...p}>{tenSo(n)}</Th>
            </tr></thead>
            <tbody>
              {ds.map((r) => (
                <tr key={r.tk} className={r.dt > 0 ? '' : 'mo'}>
                  <td><div className="bchs-mau"><b>{r.tk}</b>{(r.ten || !r.gan) && <small>{r.ten || 'chưa gắn trong danh sách tài khoản'}</small>}</div></td>
                  <td className="so">{LOAI_TT[r.loai] || r.loai || '—'}</td>
                  <td className="tien"><b>{ngh(r.dt)}</b></td>
                  {n > 1 && <td className="tien">{ngh(r.tb)}</td>}
                  <td className="so">{fmt(r.don)}</td>
                  <td className="tien">{r.gtd == null ? '—' : ngh(r.gtd)}</td>
                  <td className="so">{r.dt0 > 0 ? <Chip v={r.pt} nguong={5} /> : '—'}</td>
                </tr>))}
            </tbody>
            <tfoot>
              <tr><td><b>Tổng {fmt(rows.length)} tài khoản</b></td><td />
                <td className="tien"><b>{ngh(T.dt)}</b></td>{n > 1 && <td className="tien"><b>{ngh(T.dt / n)}</b></td>}<td className="so"><b>{fmt(T.don)}</b></td>
                <td className="tien">{ngh(chia(T.dt, T.don))}</td><td className="so">{T.dt0 > 0 ? <Chip v={ptSo(T.dt, T.dt0)} nguong={5} /> : '—'}</td></tr>
              {n > 1 && <tr className="tb"><td><b>{TEN.tbn}</b></td><td /><td className="tien"><b>{ngh(T.dt / n)}</b></td><td /><td className="so">{fmt(T.don / n, 1)}</td><td colSpan={2} /></tr>}
            </tfoot>
          </table>
          <p className="bchs-ghi">Doanh thu = Mũ bảo hiểm + Nón vải của đơn trên tài khoản gắn cửa hàng.</p>
        </div></>)}
    </Muc>);
}
