// NEW - 3.242.x: HỒ SƠ CỬA HÀNG — doanh thu theo ngày: biểu đồ cột chồng (bán tại cửa hàng + đội sale) + bảng từng ngày (không cộng dồn)
//   Online cửa hàng để riêng, không cộng vào doanh thu cửa hàng. Tiền ghi nghìn đồng (ten.js).
import { fmt, n0, ddmm, KENH_MAU } from '../chung.js';
import { CotChong } from './BieuDoHs.jsx';
import { TEN, ngh } from '../ten.js';
import { chia, tyLe, thuTV, useSx } from './tienIch.js';
import { Muc, Th } from './ThanhPhan.jsx';
import { useBangXem, NutBang } from '../BangXem.jsx';

export default function TheoNgay({ ds, T, n, coTt }) {
  const coDs = n0(T.ds.dt) > 0 || n0(T.ds.don) > 0;
  const rows = ds.map((x) => ({
    ngay: x.ngay, ch: x.ch.dt, dsale: x.ds.dt, dt: x.cua.dt, don: x.cua.don, gtd: chia(x.cua.dt, x.cua.don), sbh: x.cua.sbh, snv: x.cua.snv,
    sale: chia(x.cua.sale, x.cua.dt), pk: x.cua.pk, tt: x.tt.dt,
  }));
  const { ds: hang, sx, bam } = useSx(rows, 'ngay', true);
  const c = T.cua;
  const chong = [{ ten: TEN.CH, mau: KENH_MAU.CH, gt: ds.map((x) => x.ch.dt) }, ...(coDs ? [{ ten: TEN.DS, mau: KENH_MAU.DS, gt: ds.map((x) => x.ds.dt) }] : [])];
  const p = { sx, bam }, bx = useBangXem('hs_ngay', 'Doanh thu theo ngày');
  return (
    <Muc id="bchs-ngay" ten="Doanh thu theo ngày" phu={`Bán tại cửa hàng${coDs ? ' + đội sale đứng bán tại cửa hàng' : ''} · mỗi ngày là số của riêng ngày đó, không cộng dồn${coTt ? ' · Online cửa hàng cột riêng' : ''}`}>
      <CotChong nhan={ds.map((x) => x.ngay)} chong={chong} cao={230} nhanX={(s) => ddmm(s)} nhanDai={(s) => `${thuTV(s)} ${ddmm(s)}`} tongTen={TEN.dt} leTrai={56}
        fmtY={ngh}
        moc={c.dt > 0 ? [{ gt: c.dt / n, ten: `Trung bình ngày ${ngh(c.dt / n)}`, mau: '#CBA45A' }] : []} />
      <p className="bchs-ghi">Rê chuột hoặc chạm vào cột để xem số từng ngày.</p>
      <div className="bx-hang"><NutBang b={bx} /></div>
      <div className="bchs-bang-khung cao" ref={bx.ref}>
        <table className="bchs-bang dinh">
          <thead><tr>
            <Th k="ngay" lop="" chu {...p}>Ngày</Th>
            <Th k="ch" lop="tien" {...p}>{TEN.CH}</Th>
            {coDs && <Th k="dsale" lop="tien" {...p}>{TEN.DS}</Th>}
            <Th k="dt" lop="tien" {...p}>{TEN.dt}</Th>
            <Th k="don" {...p}>{TEN.don}</Th>
            <Th k="gtd" lop="tien" {...p}>{TEN.gtd}</Th>
            <Th k="sbh" {...p}>{TEN.slbh}</Th>
            <Th k="snv" {...p}>{TEN.slnv}</Th>
            <Th k="sale" {...p}>{TEN.psale}</Th>
            <Th k="pk" lop="tien" {...p} title="Phụ kiện tính riêng, không cộng vào doanh thu">{TEN.pk}</Th>
            {coTt && <Th k="tt" lop="tien" {...p} title="Bán qua TikTok của cửa hàng, không cộng vào doanh thu cửa hàng">{TEN.ONL_CH}</Th>}
          </tr></thead>
          <tbody>
            {hang.map((r) => (
              <tr key={r.ngay} className={r.dt > 0 ? '' : 'mo'}>
                <td><b>{ddmm(r.ngay)}</b> <small>{thuTV(r.ngay)}</small></td>
                <td className="tien">{ngh(r.ch)}</td>
                {coDs && <td className="tien">{ngh(r.dsale)}</td>}
                <td className="tien"><b>{ngh(r.dt)}</b></td>
                <td className="so">{fmt(r.don)}</td>
                <td className="tien">{r.gtd == null ? '—' : ngh(r.gtd)}</td>
                <td className="so">{fmt(r.sbh)}</td>
                <td className="so">{fmt(r.snv)}</td>
                <td className="so">{r.sale == null ? '—' : fmt(r.sale * 100, 1) + '%'}</td>
                <td className="tien phu">{ngh(r.pk)}</td>
                {coTt && <td className="tien ctt">{ngh(r.tt)}</td>}
              </tr>))}
          </tbody>
          <tfoot>
            <tr>
              <td><b>Tổng {fmt(n)} ngày</b></td>
              <td className="tien">{ngh(T.ch.dt)}</td>
              {coDs && <td className="tien">{ngh(T.ds.dt)}</td>}
              <td className="tien"><b>{ngh(c.dt)}</b></td>
              <td className="so"><b>{fmt(c.don)}</b></td>
              <td className="tien">{ngh(chia(c.dt, c.don))}</td>
              <td className="so">{fmt(c.sbh)}</td>
              <td className="so">{fmt(c.snv)}</td>
              <td className="so">{tyLe(c.sale, c.dt)}</td>
              <td className="tien phu">{ngh(c.pk)}</td>
              {coTt && <td className="tien ctt">{ngh(T.tt.dt)}</td>}
            </tr>
            <tr className="tb">
              <td><b>{TEN.tbn}</b></td>
              <td className="tien">{ngh(T.ch.dt / n)}</td>
              {coDs && <td className="tien">{ngh(T.ds.dt / n)}</td>}
              <td className="tien"><b>{ngh(c.dt / n)}</b></td>
              <td className="so"><b>{fmt(c.don / n, 1)}</b></td>
              <td className="tien">—</td>
              <td className="so">{fmt(c.sbh / n, 1)}</td>
              <td className="so">{fmt(c.snv / n, 1)}</td>
              <td className="so">—</td>
              <td className="tien phu">{ngh(c.pk / n)}</td>
              {coTt && <td className="tien ctt">{ngh(T.tt.dt / n)}</td>}
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="bchs-ghi">Doanh thu = Mũ bảo hiểm + Nón vải ({coDs ? 'bán tại cửa hàng + đội sale' : 'bán tại cửa hàng'}); phụ kiện tính riêng; túi / bao bì không tính.</p>
    </Muc>);
}
