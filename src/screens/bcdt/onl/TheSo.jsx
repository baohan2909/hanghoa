// NEW - 3.242.x: PHẦN ONLINE — thẻ số (mỗi thẻ: trung bình ngày chữ lớn · % so kỳ trước cùng độ dài · cả kỳ). Tên và cách ghi tiền theo ten.js
//   Online cửa hàng thêm thẻ Tài khoản và cửa hàng; Online tổng tách công ty / cửa hàng trong thẻ Doanh thu.
import { fmt, n0, MAU, KENH_TEN, KENH_MAU } from '../chung.js';
import { TEN, ngh, moiNgay, tenSo, tenKyTruoc } from '../ten.js';
import { ptSo, tyPt, tyLeSo, diemChu } from './chung.js';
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
  const coT = n0(t.dt) > 0, mot = n === 1, so = tenSo(n).toLowerCase(), truoc = tenKyTruoc(n).replace(/^./, (x) => x.toUpperCase());
  const aov = n0(c.don) > 0 ? c.dt / c.don : null, aov0 = n0(t.don) > 0 ? t.dt / t.don : null;
  const gsp = n0(c.sl) > 0 ? c.dt / c.sl : null, gsp0 = n0(t.sl) > 0 ? t.dt / t.sl : null;
  // huỷ / hoàn cộng mọi nguồn trong phạm vi
  const hc = { dat: 0, huy: 0, hoan: 0 }, ht = { dat: 0, huy: 0, hoan: 0 };
  (h?.huy || []).forEach(([, , , ky, dat, huy, hoan]) => { const x = ky === 'c' ? hc : ht; x.dat += n0(dat); x.huy += n0(huy); x.hoan += n0(hoan); });
  const rHuy = tyLeSo(hc.huy, hc.dat), rHuy0 = tyLeSo(ht.huy, ht.dat), rHoan = tyLeSo(hc.hoan, hc.dat), rHoan0 = tyLeSo(ht.hoan, ht.dat);
  const dHuy = rHuy != null && rHuy0 != null ? rHuy - rHuy0 : null;
  const lat = [
    { k: 'bhc', ten: TEN.bhc, v: n0(c.bh_c), mau: MAU.bhC }, { k: 'bhs', ten: TEN.bhs, v: n0(c.bh_s), mau: MAU.bhS },
    { k: 'nvc', ten: TEN.nvc, v: n0(c.nv_c), mau: MAU.nvC }, { k: 'nvs', ten: TEN.nvs, v: n0(c.nv_s), mau: MAU.nvS },
  ];
  const sale = n0(c.bh_s) + n0(c.nv_s), sale0 = n0(t.bh_s) + n0(t.nv_s);
  const kenh = phan === 'tong' ? ['ONL_CTY', 'ONL_CH'].map((k) => ({ k, c: d.the?.[k]?.c || {}, t: d.the?.[k]?.t || {} })) : [];

  return (
    <div className={'bconl-the-luoi' + (phan === 'ch' ? ' sau' : '')}>
      <The ten={moiNgay(TEN.dt, mot)} chu="Mũ bảo hiểm + Nón vải">
        <b className="bconl-so">{ngh(c.dt / n)}</b>
        <div className="bconl-the-so">{coT && <Chip v={ptSo(c.dt, t.dt)} sau={so} />}<small>{truoc}: {ngh(n0(t.dt) / n)}</small></div>
        {kenh.length > 0 && (
          <div className="bconl-the-kenh">
            {kenh.map((x) => (
              <span key={x.k}><i style={{ background: KENH_MAU[x.k] }} />{KENH_TEN[x.k]} <b>{ngh(n0(x.c.dt) / n)}</b> <small>{tyPt(x.c.dt, c.dt, 0)}</small></span>))}
          </div>)}
        {!mot && <div className="bconl-the-phu">Cả kỳ {fmt(n)} ngày: <b>{ngh(c.dt)}</b></div>}
      </The>

      <The ten={moiNgay(TEN.don, mot)} chu="đơn có Mũ bảo hiểm hoặc Nón vải">
        <b className="bconl-so">{fmt(n0(c.don) / n, 0)}</b>
        <div className="bconl-the-so">{coT && <Chip v={ptSo(c.don, t.don)} sau={so} />}<small>{truoc}: {fmt(n0(t.don) / n, 0)}</small></div>
        <div className="bconl-the-phu">{!mot && <>Cả kỳ {fmt(n)} ngày: <b>{fmt(c.don)}</b> · </>}{TEN.spd}: <b>{fmt(n0(c.don) > 0 ? c.sl / c.don : null, 2)}</b> · đã trừ đơn huỷ / hoàn</div>
      </The>

      <The ten="Giá trị trung bình" chu={mot ? '' : 'cả kỳ'} lop="doi">
        <div className="bconl-doi">
          <div>
            <span className="bconl-doi-ten">{TEN.gtd}</span>
            <b className="bconl-so nho">{ngh(aov)}</b>
            <div className="bconl-the-so">{aov0 != null && <Chip v={ptSo(aov, aov0)} />}<small>{truoc}: {ngh(aov0)}</small></div>
          </div>
          <div>
            <span className="bconl-doi-ten">{TEN.gsp}</span>
            <b className="bconl-so nho">{ngh(gsp)}</b>
            <div className="bconl-the-so">{gsp0 != null && <Chip v={ptSo(gsp, gsp0)} />}<small>{truoc}: {ngh(gsp0)}</small></div>
          </div>
        </div>
        <div className="bconl-the-phu">Doanh thu ÷ số đơn · doanh thu ÷ số lượng</div>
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
                  <small>{truoc}: {rHuy0 == null ? '—' : fmt(rHuy0, 1) + '%'}</small>
                </div>
              </div>
              <div>
                <span className="bconl-doi-ten">Hoàn / trả hàng</span>
                <b className="bconl-so nho">{rHoan == null ? '—' : fmt(rHoan, 1) + '%'}</b>
                <div className="bconl-the-so"><small>{truoc}: {rHoan0 == null ? '—' : fmt(rHoan0, 1) + '%'}</small></div>
              </div>
            </div>
            <div className="bconl-the-phu">{mot ? 'Trong ngày' : 'Trung bình ngày'}: đặt {fmt(hc.dat / n, 0)} đơn, huỷ {fmt(hc.huy / n, 0)}, hoàn {fmt(hc.hoan / n, 1)}. Hoàn của các ngày gần đây còn tăng thêm.</div>
          </>)}
      </The>

      <The ten="Cơ cấu hàng bán" chu={moiNgay(TEN.dt, mot).toLowerCase()} lop="co">
        <ThanhTy ds={lat} cao={10} />
        <div className="bconl-co-ds">
          {lat.map((x) => <span key={x.k}><i style={{ background: x.mau }} />{x.ten}<b>{ngh(x.v / n)}</b><small>{tyPt(x.v, c.dt, 0)}</small></span>)}
        </div>
        <div className="bconl-the-phu">
          {TEN.psale} <b>{tyPt(sale, c.dt)}</b>{coT && sale0 > 0 ? ` (${truoc.toLowerCase()} ${tyPt(sale0, t.dt)})` : ''} · {moiNgay(TEN.pk, mot)}: <b>{ngh(n0(c.pk) / n)}</b>, tính riêng, không cộng vào doanh thu
        </div>
      </The>

      {phan === 'ch' && tk && (
        <The ten="Tài khoản và cửa hàng" chu="TikTok đã gắn mã cửa hàng">
          <b className="bconl-so">{fmt(tk.tk)} <i>tài khoản có đơn</i></b>
          <div className="bconl-the-so"><small>{fmt(tk.ch)} cửa hàng có đơn / {fmt(tk.so_ch)} điểm bán đang hoạt động</small></div>
          <div className="bconl-the-phu">{moiNgay('Doanh thu / tài khoản', mot)}: <b>{ngh(tk.tk > 0 ? c.dt / n / tk.tk : null)}</b> · {moiNgay(TEN.dtCh, mot)}: <b>{ngh(tk.ch > 0 ? c.dt / n / tk.ch : null)}</b></div>
        </The>)}
    </div>
  );
}
