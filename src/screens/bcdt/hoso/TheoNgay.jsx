// NEW - 3.242.x: HỒ SƠ CỬA HÀNG — doanh thu theo ngày: biểu đồ cột chồng (tại quầy + đội sale) + bảng từng ngày (không cộng dồn)
//   Cột TikTok của cửa hàng để riêng, không cộng vào doanh thu cửa hàng. Tiền trong bảng: nghìn đồng.
import { fmt, n0, ddmm, KENH_MAU } from '../chung.js';
import { CotChong } from './BieuDoHs.jsx';
import { tr, ng, chia, tyLe, thuTV, useSx } from './tienIch.js';
import { Muc, Th } from './ThanhPhan.jsx';

export default function TheoNgay({ ds, T, n, coTt }) {
  const coDs = n0(T.ds.dt) > 0 || n0(T.ds.don) > 0;
  const rows = ds.map((x) => ({
    ngay: x.ngay, ch: x.ch.dt, dsale: x.ds.dt, dt: x.cua.dt, don: x.cua.don, gtd: chia(x.cua.dt, x.cua.don), sbh: x.cua.sbh, snv: x.cua.snv,
    sale: chia(x.cua.sale, x.cua.dt), pk: x.cua.pk, tt: x.tt.dt,
  }));
  const { ds: hang, sx, bam } = useSx(rows, 'ngay', true);
  const c = T.cua;
  const chong = [{ ten: 'Bán tại quầy', mau: KENH_MAU.CH, gt: ds.map((x) => x.ch.dt) }, ...(coDs ? [{ ten: 'Đội sale đứng bán', mau: KENH_MAU.DS, gt: ds.map((x) => x.ds.dt) }] : [])];
  const p = { sx, bam };
  return (
    <Muc id="bchs-ngay" ten="Doanh thu theo ngày" phu={`Bán tại quầy${coDs ? ' + đội sale đứng bán tại cửa hàng' : ''} · mỗi ngày là số của riêng ngày đó, không cộng dồn${coTt ? ' · TikTok của cửa hàng cột riêng' : ''}`}>
      <CotChong nhan={ds.map((x) => x.ngay)} chong={chong} cao={230} nhanX={(s) => ddmm(s)} nhanDai={(s) => `${thuTV(s)} ${ddmm(s)}`} tongTen="Doanh thu cửa hàng"
        fmtY={(v) => fmt(v / 1e6, Number.isInteger(Math.round(v / 1e4) / 100) ? 0 : 1)} fmtTip={(v) => tr(v, 2)}
        moc={c.dt > 0 ? [{ gt: c.dt / n, ten: `TB ${tr(c.dt / n)}/ngày`, mau: '#CBA45A' }] : []} />
      <p className="bchs-ghi">Trục đứng: triệu đồng. Rê chuột hoặc chạm vào cột để xem số từng ngày.</p>
      <div className="bchs-bang-khung cao">
        <table className="bchs-bang dinh">
          <thead><tr>
            <Th k="ngay" lop="" chu {...p}>Ngày</Th>
            <Th k="ch" lop="tien" {...p}>Tại quầy</Th>
            {coDs && <Th k="dsale" lop="tien" {...p}>Đội sale</Th>}
            <Th k="dt" lop="tien" {...p}>Doanh thu</Th>
            <Th k="don" {...p}>Số đơn</Th>
            <Th k="gtd" lop="tien" {...p}>Giá trị TB/đơn</Th>
            <Th k="sbh" {...p}>SL Mũ BH</Th>
            <Th k="snv" {...p}>SL Nón vải</Th>
            <Th k="sale" {...p}>Tỷ trọng sale</Th>
            <Th k="pk" lop="tien" {...p} title="Phụ kiện tính riêng, không cộng vào doanh thu">Phụ kiện</Th>
            {coTt && <Th k="tt" lop="tien" {...p} title="TikTok của cửa hàng — không cộng vào doanh thu cửa hàng">TikTok CH</Th>}
          </tr></thead>
          <tbody>
            {hang.map((r) => (
              <tr key={r.ngay} className={r.dt > 0 ? '' : 'mo'}>
                <td><b>{ddmm(r.ngay)}</b> <small>{thuTV(r.ngay)}</small></td>
                <td className="tien">{ng(r.ch)}</td>
                {coDs && <td className="tien">{ng(r.dsale)}</td>}
                <td className="tien"><b>{ng(r.dt)}</b></td>
                <td className="so">{fmt(r.don)}</td>
                <td className="tien">{r.gtd == null ? '—' : ng(r.gtd)}</td>
                <td className="so">{fmt(r.sbh)}</td>
                <td className="so">{fmt(r.snv)}</td>
                <td className="so">{r.sale == null ? '—' : fmt(r.sale * 100, 1) + '%'}</td>
                <td className="tien phu">{ng(r.pk)}</td>
                {coTt && <td className="tien ctt">{ng(r.tt)}</td>}
              </tr>))}
          </tbody>
          <tfoot>
            <tr>
              <td><b>Tổng {fmt(n)} ngày</b></td>
              <td className="tien">{ng(T.ch.dt)}</td>
              {coDs && <td className="tien">{ng(T.ds.dt)}</td>}
              <td className="tien"><b>{ng(c.dt)}</b></td>
              <td className="so"><b>{fmt(c.don)}</b></td>
              <td className="tien">{ng(chia(c.dt, c.don))}</td>
              <td className="so">{fmt(c.sbh)}</td>
              <td className="so">{fmt(c.snv)}</td>
              <td className="so">{tyLe(c.sale, c.dt)}</td>
              <td className="tien phu">{ng(c.pk)}</td>
              {coTt && <td className="tien ctt">{ng(T.tt.dt)}</td>}
            </tr>
            <tr className="tb">
              <td><b>Trung bình / ngày</b></td>
              <td className="tien">{ng(T.ch.dt / n)}</td>
              {coDs && <td className="tien">{ng(T.ds.dt / n)}</td>}
              <td className="tien"><b>{ng(c.dt / n)}</b></td>
              <td className="so"><b>{fmt(c.don / n, 1)}</b></td>
              <td className="tien">—</td>
              <td className="so">{fmt(c.sbh / n, 1)}</td>
              <td className="so">{fmt(c.snv / n, 1)}</td>
              <td className="so">—</td>
              <td className="tien phu">{ng(c.pk / n)}</td>
              {coTt && <td className="tien ctt">{ng(T.tt.dt / n)}</td>}
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="bchs-ghi">Tiền: nghìn đồng. Doanh thu = Mũ BH + Nón vải ({coDs ? 'tại quầy + đội sale' : 'tại quầy'}); phụ kiện tính riêng; túi / bao bì không tính.</p>
    </Muc>);
}
