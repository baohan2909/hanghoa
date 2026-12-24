// NEW - 3.242.x: PHẦN ONLINE — thẻ số (mỗi thẻ: TB/ngày lớn · % so kỳ trước cùng độ dài · tổng kỳ)
//   Doanh thu · Số đơn · Giá trị TB/đơn cạnh Giá bán TB/sản phẩm · Tỷ lệ huỷ / hoàn · Cơ cấu Mũ BH / Nón vải → chính / sale (+ phụ kiện tính riêng)
//   Online cửa hàng thêm thẻ Tài khoản và cửa hàng; Online tổng tách công ty / cửa hàng trong thẻ Doanh thu.
import { fmt, n0, MAU, KENH_TEN, KENH_MAU } from '../chung.js';
import { tr, tyTy, nghin, ptSo, tyPt, tyLeSo, diemChu } from './chung.js';
import { Chip, ThanhTy } from './ui.jsx';

function The({ ten, chu, children, lop = '' }) {
  return (
    <div className={'bconl-the ' + lop}>
      <div className="bconl-the-dau"><span>{ten}</span>{chu && <small>{chu}</small>}</div>
      {children}
    </div>);
}

export default function TheSo({ d, h, n, phan, tk }) {
  const c = d.the?.['*']?.c || {}, t = d.the?.['*']?.t || {};
  const coT = n0(t.dt) > 0;
  const aov = n0(c.don) > 0 ? c.dt / c.don : null, aov0 = n0(t.don) > 0 ? t.dt / t.don : null;
  const gsp = n0(c.sl) > 0 ? c.dt / c.sl : null, gsp0 = n0(t.sl) > 0 ? t.dt / t.sl : null;
  // huỷ / hoàn cộng mọi nguồn trong phạm vi
  const hc = { dat: 0, huy: 0, hoan: 0 }, ht = { dat: 0, huy: 0, hoan: 0 };
  (h?.huy || []).forEach(([, , , ky, dat, huy, hoan]) => { const x = ky === 'c' ? hc : ht; x.dat += n0(dat); x.huy += n0(huy); x.hoan += n0(hoan); });
  const rHuy = tyLeSo(hc.huy, hc.dat), rHuy0 = tyLeSo(ht.huy, ht.dat), rHoan = tyLeSo(hc.hoan, hc.dat), rHoan0 = tyLeSo(ht.hoan, ht.dat);
  const dHuy = rHuy != null && rHuy0 != null ? rHuy - rHuy0 : null;
  const lat = [
    { k: 'bhc', ten: 'Mũ BH chính', v: n0(c.bh_c), mau: MAU.bhC }, { k: 'bhs', ten: 'Mũ BH sale', v: n0(c.bh_s), mau: MAU.bhS },
    { k: 'nvc', ten: 'Nón vải chính', v: n0(c.nv_c), mau: MAU.nvC }, { k: 'nvs', ten: 'Nón vải sale', v: n0(c.nv_s), mau: MAU.nvS },
  ];
  const sale = n0(c.bh_s) + n0(c.nv_s), sale0 = n0(t.bh_s) + n0(t.nv_s);
  const kenh = phan === 'tong' ? ['ONL_CTY', 'ONL_CH'].map((k) => ({ k, c: d.the?.[k]?.c || {}, t: d.the?.[k]?.t || {} })) : [];

  return (
    <div className={'bconl-the-luoi' + (phan === 'ch' ? ' sau' : '')}>
      <The ten="Doanh thu" chu="TB/ngày · Mũ BH + Nón vải">
        <b className="bconl-so">{tr(c.dt / n)}</b>
        <div className="bconl-the-so">{coT && <Chip v={ptSo(c.dt, t.dt)} sau="so kỳ trước" />}<small>Kỳ trước: {tr(n0(t.dt) / n)}/ngày</small></div>
        {kenh.length > 0 && (
          <div className="bconl-the-kenh">
            {kenh.map((x) => (
              <span key={x.k}><i style={{ background: KENH_MAU[x.k] }} />{KENH_TEN[x.k]} <b>{tr(n0(x.c.dt) / n)}</b> <small>{tyPt(x.c.dt, c.dt, 0)}</small></span>))}
          </div>)}
        <div className="bconl-the-phu">Tổng {fmt(n)} ngày: <b>{tyTy(c.dt)}</b></div>
      </The>

      <The ten="Số đơn" chu="TB/ngày · đơn có Mũ BH / Nón vải">
        <b className="bconl-so">{fmt(n0(c.don) / n, 0)} <i>đơn</i></b>
        <div className="bconl-the-so">{coT && <Chip v={ptSo(c.don, t.don)} sau="so kỳ trước" />}<small>Kỳ trước: {fmt(n0(t.don) / n, 0)}/ngày</small></div>
        <div className="bconl-the-phu">Tổng {fmt(n)} ngày: <b>{fmt(c.don)} đơn</b> · {fmt(n0(c.don) > 0 ? c.sl / c.don : null, 2)} SP/đơn · đã trừ đơn huỷ / hoàn</div>
      </The>

      <The ten="Giá trị đơn và giá bán" chu="trung bình cả kỳ" lop="doi">
        <div className="bconl-doi">
          <div>
            <span className="bconl-doi-ten">Giá trị TB/đơn</span>
            <b className="bconl-so nho">{nghin(aov)}</b>
            <div className="bconl-the-so">{aov0 != null && <Chip v={ptSo(aov, aov0)} />}<small>Kỳ trước: {nghin(aov0)}</small></div>
          </div>
          <div>
            <span className="bconl-doi-ten">Giá bán TB/SP</span>
            <b className="bconl-so nho">{nghin(gsp)}</b>
            <div className="bconl-the-so">{gsp0 != null && <Chip v={ptSo(gsp, gsp0)} />}<small>Kỳ trước: {nghin(gsp0)}</small></div>
          </div>
        </div>
        <div className="bconl-the-phu">Doanh thu ÷ số đơn · doanh thu ÷ số sản phẩm (Mũ BH + Nón vải)</div>
      </The>

      <The ten="Tỷ lệ huỷ và hoàn" chu="trên số đơn đặt (gồm cả đơn huỷ)" lop="doi">
        {!h ? <div className="bconl-the-cho">Đang tính huỷ / hoàn…</div> : (
          <>
            <div className="bconl-doi">
              <div>
                <span className="bconl-doi-ten">Huỷ</span>
                <b className="bconl-so nho">{rHuy == null ? '—' : fmt(rHuy, 1) + '%'}</b>
                <div className="bconl-the-so">
                  {dHuy != null && <span className={'bconl-chip ' + (dHuy >= 0.5 ? 'giam' : dHuy <= -0.5 ? 'tang' : 'xam')}>{diemChu(dHuy)}</span>}
                  <small>Kỳ trước: {rHuy0 == null ? '—' : fmt(rHuy0, 1) + '%'}</small>
                </div>
              </div>
              <div>
                <span className="bconl-doi-ten">Hoàn / trả hàng</span>
                <b className="bconl-so nho">{rHoan == null ? '—' : fmt(rHoan, 1) + '%'}</b>
                <div className="bconl-the-so"><small>Kỳ trước: {rHoan0 == null ? '—' : fmt(rHoan0, 1) + '%'}</small></div>
              </div>
            </div>
            <div className="bconl-the-phu">Đơn đặt {fmt(hc.dat / n, 0)}/ngày · huỷ {fmt(hc.huy / n, 0)}/ngày · hoàn {fmt(hc.hoan / n, 1)}/ngày. Hoàn của các ngày gần đây còn tăng thêm.</div>
          </>)}
      </The>

      <The ten="Cơ cấu hàng bán" chu="doanh thu TB/ngày" lop="co">
        <ThanhTy ds={lat} cao={10} />
        <div className="bconl-co-ds">
          {lat.map((x) => <span key={x.k}><i style={{ background: x.mau }} />{x.ten}<b>{tr(x.v / n)}</b><small>{tyPt(x.v, c.dt, 0)}</small></span>)}
        </div>
        <div className="bconl-the-phu">
          Hàng sale <b>{tyPt(sale, c.dt)}</b>{coT && sale0 > 0 ? ` (kỳ trước ${tyPt(sale0, t.dt)})` : ''} · Phụ kiện tính riêng: <b>{tr(n0(c.pk) / n, 2)}</b>/ngày, không cộng vào doanh thu
        </div>
      </The>

      {phan === 'ch' && tk && (
        <The ten="Tài khoản và cửa hàng" chu="TikTok đã gắn mã cửa hàng">
          <b className="bconl-so">{fmt(tk.tk)} <i>tài khoản có đơn</i></b>
          <div className="bconl-the-so"><small>{fmt(tk.ch)} cửa hàng có đơn / {fmt(tk.so_ch)} điểm bán đang hoạt động</small></div>
          <div className="bconl-the-phu">TB/tài khoản: <b>{tr(tk.tk > 0 ? c.dt / n / tk.tk : null)}</b>/ngày · TB/cửa hàng có đơn: <b>{tr(tk.ch > 0 ? c.dt / n / tk.ch : null)}</b>/ngày</div>
        </The>)}
    </div>
  );
}
