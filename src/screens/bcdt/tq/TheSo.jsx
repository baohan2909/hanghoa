// NEW - 3.242.x: Tổng quan hệ thống — 6 thẻ số (mỗi thẻ: TB/ngày lớn · tổng kỳ · % so kỳ so sánh)
//   Doanh thu · Số đơn · Giá trị TB/hóa đơn cạnh Giá bán TB/sản phẩm · Số lượng (Mũ BH / Nón vải) · Tỷ trọng hàng sale · Phụ kiện (tính riêng)
import { fmt, n0, MAU } from '../chung.js';
import { tr, tyTy, nghin, ptSo, ptChu, lopPt, diem, diemChu, ganSs, hoa } from './chung.js';

const Chip = ({ v, sau }) => <span className={'bctq-chip ' + lopPt(v)}>{ptChu(v)}{sau ? ' ' + sau : ''}</span>;

function The({ ten, chu, children, lop = '' }) {
  return (
    <div className={'bctq-the ' + lop}>
      <div className="bctq-the-dau"><span>{ten}</span>{chu && <small>{chu}</small>}</div>
      {children}
    </div>);
}

export default function TheSo({ d }) {
  const t = d.the || {}, ky = d.ky || {};
  const so = ganSs(ky);
  const n = ky.n || 1;
  const coSs = (ky.ss_nd || 0) > 0;
  const dt = t.dt || {}, don = t.don || {}, aov = t.aov || {}, gsp = t.gia_sp || {}, sl = t.sl || {};
  const bh = t.sl_bh || {}, nv = t.sl_nv || {}, ts = t.ty_sale || {}, dts = t.dt_sale || {}, pk = t.pk_dt || {}, pks = t.pk_sl || {}, spd = t.sp_don || {};
  const tyBh = n0(sl.tb) > 0 ? (n0(bh.tb) / n0(sl.tb)) * 100 : 0;
  const dSale = diem(ts.v, ts.ss);
  return (
    <div className="bctq-the-luoi">
      <The ten="Doanh thu" chu="TB/ngày · Mũ BH + Nón vải">
        <b className="bctq-so">{tr(dt.tb)}</b>
        <div className="bctq-the-so">{coSs && <Chip v={ptSo(dt.tb, dt.ss)} sau={'so ' + so} />}<small>{hoa(so)}: {tr(dt.ss)}/ngày</small></div>
        <div className="bctq-the-phu">Tổng {fmt(n)} ngày: <b>{tyTy(dt.v)}</b></div>
      </The>

      <The ten="Số đơn" chu="TB/ngày · đơn có Mũ BH / Nón vải">
        <b className="bctq-so">{fmt(don.tb, 0)} <i>đơn</i></b>
        <div className="bctq-the-so">{coSs && <Chip v={ptSo(don.tb, don.ss)} sau={'so ' + so} />}<small>{hoa(so)}: {fmt(don.ss, 0)}/ngày</small></div>
        <div className="bctq-the-phu">Tổng {fmt(n)} ngày: <b>{fmt(don.v)} đơn</b> · {fmt(spd.v, 2)} SP/đơn</div>
      </The>

      <The ten="Giá trị đơn và giá bán" chu="trung bình cả kỳ" lop="doi">
        <div className="bctq-doi">
          <div>
            <span className="bctq-doi-ten">Giá trị TB/hóa đơn</span>
            <b className="bctq-so nho">{nghin(aov.v)}</b>
            <div className="bctq-the-so">{aov.ss != null && <Chip v={ptSo(aov.v, aov.ss)} />}<small>{hoa(so)}: {nghin(aov.ss)}</small></div>
          </div>
          <div>
            <span className="bctq-doi-ten">Giá bán TB/sản phẩm</span>
            <b className="bctq-so nho">{nghin(gsp.v)}</b>
            <div className="bctq-the-so">{gsp.ss != null && <Chip v={ptSo(gsp.v, gsp.ss)} />}<small>{hoa(so)}: {nghin(gsp.ss)}</small></div>
          </div>
        </div>
        <div className="bctq-the-phu">Doanh thu ÷ số đơn · doanh thu ÷ số sản phẩm (Mũ BH + Nón vải)</div>
      </The>

      <The ten="Số lượng bán" chu="TB/ngày · sản phẩm">
        <b className="bctq-so">{fmt(sl.tb, 0)} <i>SP</i></b>
        <div className="bctq-the-so">{coSs && <Chip v={ptSo(sl.tb, sl.ss)} sau={'so ' + so} />}<small>{hoa(so)}: {fmt(sl.ss, 0)}/ngày</small></div>
        <div className="bctq-ty" title={`Mũ bảo hiểm ${fmt(tyBh, 1)}% · Nón vải ${fmt(100 - tyBh, 1)}%`}>
          <i style={{ width: tyBh + '%', background: MAU.bhC }} /><i style={{ width: 100 - tyBh + '%', background: MAU.nvC }} />
        </div>
        <div className="bctq-the-phu bctq-ty-chu">
          <span><em style={{ background: MAU.bhC }} />Mũ BH <b>{fmt(bh.tb, 0)}</b>/ngày {coSs && <small className={'bctq-pt ' + lopPt(ptSo(bh.tb, bh.ss))}>{ptChu(ptSo(bh.tb, bh.ss))}</small>}</span>
          <span><em style={{ background: MAU.nvC }} />Nón vải <b>{fmt(nv.tb, 0)}</b>/ngày {coSs && <small className={'bctq-pt ' + lopPt(ptSo(nv.tb, nv.ss))}>{ptChu(ptSo(nv.tb, nv.ss))}</small>}</span>
        </div>
      </The>

      <The ten="Tỷ trọng hàng sale" chu="doanh thu hàng sale / tổng">
        <b className="bctq-so">{ts.v == null ? '—' : fmt(ts.v, 1) + '%'}</b>
        <div className="bctq-the-so">{dSale != null && <span className="bctq-chip teal">{diemChu(dSale)} so {so}</span>}<small>{hoa(so)}: {ts.ss == null ? '—' : fmt(ts.ss, 1) + '%'}</small></div>
        <div className="bctq-the-phu">Hàng sale: <b>{tr(dts.tb)}</b>/ngày · hàng chính: <b>{tr(n0(dt.tb) - n0(dts.tb))}</b>/ngày</div>
      </The>

      <The ten="Phụ kiện" chu="TB/ngày · tính riêng, không cộng vào doanh thu" lop="pk">
        <b className="bctq-so">{tr(pk.tb, 2)}</b>
        <div className="bctq-the-so">{coSs && <Chip v={ptSo(pk.tb, pk.ss)} sau={'so ' + so} />}<small>{hoa(so)}: {tr(pk.ss, 2)}/ngày</small></div>
        <div className="bctq-the-phu">{fmt(pks.tb, 0)} SP/ngày · tổng {fmt(n)} ngày: <b>{tyTy(pk.v)}</b> · {fmt(pks.v)} SP</div>
      </The>
    </div>
  );
}
