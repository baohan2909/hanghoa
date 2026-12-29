// NEW - 3.242.x: Tổng quan hệ thống — 6 thẻ số (mỗi thẻ: trung bình ngày chữ lớn · cả kỳ · % so kỳ so sánh). Tên và cách ghi tiền theo ten.js
import { fmt, n0, MAU } from '../chung.js';
import { TEN, ngh, moiNgay } from '../ten.js';
import { ptSo, ptChu, lopPt, diem, diemChu, ganSs, hoa } from './chung.js';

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
  const n = ky.n || 1, mot = n === 1;
  const coSs = (ky.ss_nd || 0) > 0;
  const dt = t.dt || {}, don = t.don || {}, aov = t.aov || {}, gsp = t.gia_sp || {}, sl = t.sl || {};
  const bh = t.sl_bh || {}, nv = t.sl_nv || {}, ts = t.ty_sale || {}, dts = t.dt_sale || {}, pk = t.pk_dt || {}, pks = t.pk_sl || {}, spd = t.sp_don || {};
  const tyBh = n0(sl.tb) > 0 ? (n0(bh.tb) / n0(sl.tb)) * 100 : 0;
  const dSale = diem(ts.v, ts.ss);
  return (
    <div className="bctq-the-luoi">
      <The ten={moiNgay(TEN.dt, mot)} chu="Mũ bảo hiểm + Nón vải">
        <b className="bctq-so">{ngh(dt.tb)}</b>
        <div className="bctq-the-so">{coSs && <Chip v={ptSo(dt.tb, dt.ss)} sau={'so ' + so} />}<small>{hoa(so)}: {ngh(dt.ss)}</small></div>
        {!mot && <div className="bctq-the-phu">Cả kỳ {fmt(n)} ngày: <b>{ngh(dt.v)}</b></div>}
      </The>

      <The ten={moiNgay(TEN.don, mot)} chu="đơn có Mũ bảo hiểm hoặc Nón vải">
        <b className="bctq-so">{fmt(don.tb, 0)}</b>
        <div className="bctq-the-so">{coSs && <Chip v={ptSo(don.tb, don.ss)} sau={'so ' + so} />}<small>{hoa(so)}: {fmt(don.ss, 0)}</small></div>
        <div className="bctq-the-phu">{!mot && <>Cả kỳ {fmt(n)} ngày: <b>{fmt(don.v)}</b> · </>}{TEN.spd}: <b>{fmt(spd.v, 2)}</b></div>
      </The>

      <The ten="Giá trị trung bình" chu={mot ? '' : 'cả kỳ'} lop="doi">
        <div className="bctq-doi">
          <div>
            <span className="bctq-doi-ten">{TEN.gtd}</span>
            <b className="bctq-so nho">{ngh(aov.v)}</b>
            <div className="bctq-the-so">{aov.ss != null && <Chip v={ptSo(aov.v, aov.ss)} />}<small>{hoa(so)}: {ngh(aov.ss)}</small></div>
          </div>
          <div>
            <span className="bctq-doi-ten">{TEN.gsp}</span>
            <b className="bctq-so nho">{ngh(gsp.v)}</b>
            <div className="bctq-the-so">{gsp.ss != null && <Chip v={ptSo(gsp.v, gsp.ss)} />}<small>{hoa(so)}: {ngh(gsp.ss)}</small></div>
          </div>
        </div>
        <div className="bctq-the-phu">Doanh thu ÷ số đơn · doanh thu ÷ số lượng</div>
      </The>

      <The ten={moiNgay(TEN.sl, mot)} chu="sản phẩm">
        <b className="bctq-so">{fmt(sl.tb, 0)}</b>
        <div className="bctq-the-so">{coSs && <Chip v={ptSo(sl.tb, sl.ss)} sau={'so ' + so} />}<small>{hoa(so)}: {fmt(sl.ss, 0)}</small></div>
        <div className="bctq-ty" title={`Mũ bảo hiểm ${fmt(tyBh, 1)}% · Nón vải ${fmt(100 - tyBh, 1)}%`}>
          <i style={{ width: tyBh + '%', background: MAU.bhC }} /><i style={{ width: 100 - tyBh + '%', background: MAU.nvC }} />
        </div>
        <div className="bctq-the-phu bctq-ty-chu">
          {!mot && <span>Cả kỳ {fmt(n)} ngày: <b>{fmt(sl.v)}</b></span>}
          <span><em style={{ background: MAU.bhC }} />{TEN.bh} <b>{fmt(bh.tb, 0)}</b> {coSs && <small className={'bctq-pt ' + lopPt(ptSo(bh.tb, bh.ss))}>{ptChu(ptSo(bh.tb, bh.ss))}</small>}</span>
          <span><em style={{ background: MAU.nvC }} />{TEN.nv} <b>{fmt(nv.tb, 0)}</b> {coSs && <small className={'bctq-pt ' + lopPt(ptSo(nv.tb, nv.ss))}>{ptChu(ptSo(nv.tb, nv.ss))}</small>}</span>
        </div>
      </The>

      <The ten={TEN.psale} chu="doanh thu hàng sale ÷ doanh thu">
        <b className="bctq-so">{ts.v == null ? '—' : fmt(ts.v, 1) + '%'}</b>
        <div className="bctq-the-so">{dSale != null && <span className="bctq-chip teal">{diemChu(dSale)} so {so}</span>}<small>{hoa(so)}: {ts.ss == null ? '—' : fmt(ts.ss, 1) + '%'}</small></div>
        <div className="bctq-the-phu">{moiNgay(TEN.sale, mot)}: <b>{ngh(dts.tb)}</b> · {moiNgay(TEN.chinh, mot)}: <b>{ngh(n0(dt.tb) - n0(dts.tb))}</b></div>
      </The>

      <The ten={moiNgay(TEN.pk, mot)} chu="tính riêng, không cộng vào doanh thu" lop="pk">
        <b className="bctq-so">{ngh(pk.tb)}</b>
        <div className="bctq-the-so">{coSs && <Chip v={ptSo(pk.tb, pk.ss)} sau={'so ' + so} />}<small>{hoa(so)}: {ngh(pk.ss)}</small></div>
        <div className="bctq-the-phu">{moiNgay(TEN.sl, mot)}: <b>{fmt(pks.tb, 0)}</b>{!mot && <> · cả kỳ: <b>{ngh(pk.v)}</b></>}</div>
      </The>
    </div>
  );
}
