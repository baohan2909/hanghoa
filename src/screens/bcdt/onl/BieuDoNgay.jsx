// NEW - 3.242.x: PHẦN ONLINE — diễn biến theo ngày: cột chồng (Online công ty: theo nguồn · Online cửa hàng: theo khu vực · Online tổng: theo kênh)
//   + đường mốc trung bình ngày của kỳ trước. Chọn Doanh thu / Số đơn. Rê chuột / chạm cột xem số từng chuỗi.
import { useMemo, useState } from 'react';
import { fmt, n0, ddmm, dsNgay, thuCua, KV_MAU, KV_TEN, KV_THU_TU, KENH_TEN, KENH_MAU } from '../chung.js';
import { BdCot } from '../../pthcm/BieuDo.jsx';
import { TEN, ngh, moiNgay, tenSo, tenKyTruoc } from '../ten.js';
import { ptSo, tyPt, CHUOI_CTY } from './chung.js';
import { Seg, Pt, ChamMau } from './ui.jsx';

export default function BieuDoNgay({ d, n, phan }) {
  const [cs, setCs] = useState('dt');
  const ngay = useMemo(() => dsNgay(d.tu, d.den), [d.tu, d.den]);
  const chuoi = useMemo(() => {
    const vi = new Map(ngay.map((x, i) => [x, i]));
    let ds;
    if (phan === 'cty') ds = CHUOI_CTY.map(([k, ten, mau, nguon]) => ({ k, ten, mau, nguon }));
    else if (phan === 'ch') ds = [...KV_THU_TU, '?'].map((k) => ({ k, ten: KV_TEN[k] || 'Chưa rõ khu vực', mau: KV_MAU[k] || '#A9B4BF', nguon: [k] }));
    else ds = ['ONL_CTY', 'ONL_CH'].map((k) => ({ k, ten: KENH_TEN[k], mau: KENH_MAU[k], nguon: [k] }));
    const tim = new Map(); ds.forEach((s) => s.nguon.forEach((x) => tim.set(x, s)));
    ds.forEach((s) => { s.dt = ngay.map(() => 0); s.don = ngay.map(() => 0); });
    (d.ngay || []).forEach(([ng, k, dt, don]) => { const s = tim.get(k), i = vi.get(String(ng).slice(0, 10)); if (!s || i == null) return; s.dt[i] += n0(dt); s.don[i] += n0(don); });
    // kỳ trước theo chuỗi lấy từ bảng (dt0 / don0 của từng dòng)
    ds.forEach((s) => { s.dt0 = 0; s.don0 = 0; });
    (d.bang || []).forEach((r) => { const s = tim.get(phan === 'cty' ? r.n : phan === 'ch' ? (r.kv || '?') : r.k); if (!s) return; s.dt0 += n0(r.dt0); s.don0 += n0(r.don0); });
    return ds.filter((s) => s.dt.some((v) => v) || s.don.some((v) => v) || s.dt0 || s.don0);
  }, [d, ngay, phan]);
  const t = d.the?.['*']?.t || {};
  const moc = n0(cs === 'dt' ? t.dt : t.don) > 0 ? [{ gt: n0(cs === 'dt' ? t.dt : t.don) / n, ten: `Trung bình ${tenKyTruoc(n)}`, mau: '#8C9BAB' }] : [];
  const tong = chuoi.reduce((a, s) => ({ c: a.c + s[cs].reduce((x, v) => x + v, 0), t: a.t + s[cs + '0'] }), { c: 0, t: 0 });
  const ben = (
    <div className="bconl-bd-ben">
      <div className="bconl-bd-ben-dau"><span>{moiNgay(cs === 'dt' ? TEN.dt : TEN.don, n === 1)}</span><span>{TEN.ty}</span><span>{tenSo(n)}</span></div>
      {chuoi.map((s) => {
        const c = s[cs].reduce((x, v) => x + v, 0);
        return (
          <div key={s.k} className="bconl-bd-ben-dong">
            <span className="bconl-bd-ben-ten"><ChamMau mau={s.mau} /><em title={s.ten}>{s.ten}</em></span>
            <b>{cs === 'dt' ? ngh(c / n) : fmt(c / n, c / n < 10 ? 1 : 0)}</b>
            <span>{tyPt(c, tong.c, 0)}</span>
            <Pt v={ptSo(c, s[cs + '0'])} />
          </div>);
      })}
      <div className="bconl-bd-ben-dong tong">
        <span className="bconl-bd-ben-ten"><em>Tổng cộng</em></span>
        <b>{cs === 'dt' ? ngh(tong.c / n) : fmt(tong.c / n, 0)}</b>
        <span>100%</span>
        <Pt v={ptSo(tong.c, tong.t)} />
      </div>
    </div>);
  if (ngay.length < 2) return <div className="bconl-bd-1">{ben}<div className="bconl-trong">Chọn khoảng từ 2 ngày trở lên để xem diễn biến theo ngày.</div></div>;
  return (
    <div className="bconl-bd">
      <div className="bconl-bd-thanh">
        <Seg nho ds={[['dt', TEN.dt], ['don', TEN.don]]} v={cs} doi={setCs} nhan="Chỉ số" />
        <small>Đường gạch: trung bình ngày của {tenKyTruoc(n)}</small>
      </div>
      <div className="bconl-bd-luoi">
        <div className="bconl-bd-cuon"><div className="bconl-bd-trong">
          <BdCot nhan={ngay} chong={chuoi.map((s) => ({ ten: s.ten, mau: s.mau, gt: s[cs] }))} moc={moc} cao={250}
            fmtY={(v) => (cs === 'dt' ? ngh(v) : fmt(v))}
            nhanX={(s, dai) => (dai ? `${thuCua(s)} ${ddmm(s)}` : ddmm(s))} />
        </div></div>
        {ben}
      </div>
    </div>);
}
