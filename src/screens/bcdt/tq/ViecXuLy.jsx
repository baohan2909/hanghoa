// NEW - 3.242.x: Tổng quan hệ thống — Việc cần xử lý (gom từ số liệu của phần): cửa hàng giảm mạnh · mẫu bán chạy hết / sắp hết · kênh online tụt
//   + cảnh báo lệch số (kiểm khớp). Mức: cao / vừa. Bấm cửa hàng → Hệ thống cửa hàng của khu vực đó.
import { useState } from 'react';
import { fmt, n0, ddmm, KV_TEN, KENH_TEN } from '../chung.js';
import { TEN, ngh } from '../ten.js';
import { ptSo, ptChu, ganSs } from './chung.js';
import { Hinh, MuiTen } from './ui.jsx';

const nghNho = (v) => (n0(v) && Math.abs(n0(v)) < 500 ? 'dưới 1' : ngh(v));   // chênh nhỏ hơn nghìn đồng vẫn phải thấy là có lệch
const MUC = { cao: ['Mức cao', 'cao'], vua: ['Mức vừa', 'vua'] };
const Muc = ({ m }) => <span className={'bctq-muc ' + (MUC[m]?.[1] || '')}>{MUC[m]?.[0] || m}</span>;

export function demViec(d) {
  const a = [...(d.viec_ch?.ds || []), ...(d.viec_sp || []), ...(d.viec_onl || [])];
  const lech = lechSo(d.kiem);
  return { cao: a.filter((x) => x.muc === 'cao').length + (lech.length ? 1 : 0), vua: a.filter((x) => x.muc === 'vua').length,
    tong: n0(d.viec_ch?.so) + (d.viec_sp || []).length + (d.viec_onl || []).length + (lech.length ? 1 : 0) };
}
export function lechSo(k) {
  if (!k) return [];
  const a = [];
  if (Math.abs(n0(k.lech_kenh)) >= 1) a.push(`Tổng 4 kênh lệch tổng hệ thống ${nghNho(k.lech_kenh)}`);
  if (Math.abs(n0(k.lech_kv)) >= 1) a.push(`Tổng khu vực + không theo khu vực lệch tổng hệ thống ${nghNho(k.lech_kv)}`);
  if (Math.abs(n0(k.lech_lat)) >= 1) a.push(`Cơ cấu Mũ bảo hiểm + Nón vải lệch tổng ${nghNho(k.lech_lat)}`);
  if (n0(k.kv_la) > 0) a.push(`Doanh thu ${ngh(k.kv_la)} có mã khu vực lạ (đã đưa vào "Không theo khu vực")`);
  // đối chiếu với số gốc (bcn_dc — luồng Dữ liệu): mỗi dòng lệch một câu, tối đa 8 dòng lệch lớn nhất
  const dc = k.dc;
  if (dc && n0(dc.lech) > 0) {
    a.push(`Đối chiếu với số gốc: ${fmt(dc.lech)} chỉ số lệch trong ${fmt(dc.ngay_lech)} ngày`);
    (dc.ds || []).forEach((x) => {
      const tien = /dt|pk/.test(x.chi_so || '');
      const v = (s) => (s == null ? '—' : tien ? nghNho(s) : fmt(s));
      a.push(`${ddmm(x.ngay)} · ${x.ten || x.nguon} · ${CHI_SO[x.chi_so] || x.chi_so}: bảng tổng hợp ${v(x.so_bcn)}, số gốc ${v(x.so_goc)} (lệch ${v(x.lech)})`);
    });
  }
  return a;
}
// tên chỉ số đối chiếu (bcn_dc.chi_so)
const CHI_SO = { dt: 'doanh thu', sl: 'số lượng', don: 'số đơn', pk: 'phụ kiện', sp_dt: 'doanh thu theo sản phẩm', sp_sl: 'số lượng theo sản phẩm',
  lat_dt: 'doanh thu theo nhóm hàng', lat_sl: 'số lượng theo nhóm hàng', dt_xb: 'doanh thu so lớp báo cáo', sl_xb: 'số lượng so lớp báo cáo', don_xb: 'số đơn so lớp báo cáo',
  dt_qt: 'doanh thu so bán tại cửa hàng', sl_qt: 'số lượng so bán tại cửa hàng', pk_qt: 'phụ kiện so bán tại cửa hàng', dt_kv: 'tổng 5 khu vực', dt_kenh: 'tổng 4 kênh' };
// dòng mô tả trạng thái đối chiếu số gốc (hiện cạnh ô kiểm khớp)
export function dcChu(k) {
  const dc = k?.dc;
  if (!dc || !n0(dc.kiem)) return 'Kỳ này chưa đối chiếu với số gốc';
  const luc = dc.luc ? String(dc.luc).slice(11, 16) + ' ' + ddmm(String(dc.luc).slice(0, 10)) : '';
  return `Đối chiếu số gốc ${fmt(dc.ngay_kiem)} ngày, ${fmt(dc.kiem)} chỉ số${n0(dc.lech) ? `, ${fmt(dc.lech)} lệch` : ', không lệch'}${luc ? ` · lần cuối ${luc}` : ''}`;
}

export default function ViecXuLy({ d, ctx }) {
  const [moCh, setMoCh] = useState(false);
  const so = ganSs(d.ky);
  const ch = [...(d.viec_ch?.ds || [])].sort((a, b) => (a.muc === b.muc ? 0 : a.muc === 'cao' ? -1 : 1)), soCh = n0(d.viec_ch?.so);
  const sp = d.viec_sp || [], onl = d.viec_onl || [];
  const lech = lechSo(d.kiem);
  const dem = demViec(d);
  const chHien = moCh ? ch : ch.slice(0, 8);
  const moCuaHang = (kv) => { if (kv) ctx.datKv(kv); ctx.datPhan('ch'); try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch { /* bỏ qua */ } };
  const kyV = d.ky?.vden && d.ky.vden < d.ky.den ? ` (đến ${ddmm(d.ky.vden)}, bỏ hôm nay chưa trọn ngày)` : '';
  const spKy = d.viec_sp_ky;

  return (
    <section className="bctq-khoi" id="bctq-viec">
      <div className="bctq-khoi-dau">
        <div><h2>Việc cần xử lý</h2><span>Gom từ số liệu của phần này · so với {so}{kyV}</span></div>
        <div className="bctq-khoi-nut bctq-dem">
          <span className="bctq-muc cao">Mức cao: {dem.cao}</span><span className="bctq-muc vua">Mức vừa: {dem.vua}</span>
        </div>
      </div>
      {lech.length > 0 && (
        <div className="bctq-viec-lech"><Muc m="cao" /><div><b>Số liệu chưa khớp</b>{lech.map((x) => <p key={x}>{x}</p>)}<p className="bctq-ghi">Báo luồng Dữ liệu kiểm lại bảng tổng hợp ngày (bcn_ngay).</p></div></div>)}
      <div className="bctq-viec-luoi">
        <div className="bctq-viec-nhom">
          <div className="bctq-phu-dau"><b>Cửa hàng giảm mạnh</b><span>{fmt(soCh)} cửa hàng · giảm từ 30% · doanh thu / ngày kỳ so sánh từ 1.500</span></div>
          {!ch.length ? <div className="bctq-trong-nho">Không có cửa hàng nào giảm mạnh.</div> : (
            <ul className="bctq-viec-ds">
              {chHien.map((x) => (
                <li key={x.ma}>
                  <button type="button" className="bctq-viec-h" onClick={() => moCuaHang(x.kv)} title={`${x.ten} (${x.ma}) — mở Hệ thống cửa hàng ${KV_TEN[x.kv] || ''}`}>
                    <span className="h1"><Muc m={x.muc} /><b className="ten">{x.ten}</b><b className="so giam">{ptChu(ptSo(x.tb, x.tb0))}</b><MuiTen /></span>
                    <span className="h2"><small>{KV_TEN[x.kv] || 'Chưa rõ khu vực'} · {x.ma}</small><small className="so">{TEN.dtn}: {ngh(x.tb0)} → <b>{ngh(x.tb)}</b></small></span>
                  </button>
                </li>))}
            </ul>)}
          {ch.length > 8 && <button type="button" className="bctq-nut-phu them" onClick={() => setMoCh((x) => !x)}>{moCh ? 'Thu gọn' : `Xem thêm ${ch.length - 8} cửa hàng`}</button>}
          {soCh > ch.length && <p className="bctq-ghi">Hiện {fmt(ch.length)} cửa hàng giảm nhiều nhất (theo số tiền) trong {fmt(soCh)} cửa hàng.</p>}
        </div>

        <div className="bctq-viec-nhom">
          <div className="bctq-phu-dau"><b>Mẫu bán chạy đang hết / sắp hết</b><span>Trong 30 mẫu bán nhiều nhất{spKy ? ` ${ddmm(spKy.tu)} – ${ddmm(spKy.den)}` : ''}</span></div>
          {!sp.length ? <div className="bctq-trong-nho">Các mẫu bán chạy đều còn đủ hàng (trên 14 ngày bán).</div> : (
            <ul className="bctq-viec-ds">
              {sp.map((x) => (
                <li key={x.mm}>
                  <div className="bctq-viec-h sp">
                    <Hinh url={x.hinh} ma={x.mm} co={40} />
                    <span className="khoi">
                      <span className="h1"><Muc m={x.muc} /><b className="ten ma">{x.mm}</b><small>Hạng {x.hang}</small></span>
                      <span className="h2"><b className={'so ' + (x.kieu === 'chia' ? 'vang' : 'giam')}>{x.kieu === 'het' ? 'Hết hàng' : x.kieu === 'chia' ? `Điểm bán còn ${fmt(x.nd_db, 0)} ngày` : `Còn ${fmt(x.nd, 0)} ngày bán`}</b><small className="so">số lượng / ngày: {fmt(x.sb, 1)}</small></span>
                      <small>Tồn điểm bán {fmt(x.ton_db)} · kho {fmt(x.ton_kho)} · online {fmt(x.ton_onl)}</small>
                      <span className="goi">{x.kieu === 'het' ? 'Cần sản xuất / nhập thêm ngay.' : x.kieu === 'chia' ? 'Kho còn hàng — chia thêm về điểm bán.' : 'Toàn hệ thống sắp hết — xem kế hoạch sản xuất.'}</span>
                    </span>
                  </div>
                </li>))}
            </ul>)}
        </div>

        <div className="bctq-viec-nhom">
          <div className="bctq-phu-dau"><b>Kênh online tụt</b><span>Giảm từ 20% · nguồn có doanh thu / ngày kỳ so sánh từ 2.000</span></div>
          {!onl.length ? <div className="bctq-trong-nho">Không có kênh online nào tụt mạnh.</div> : (
            <ul className="bctq-viec-ds">
              {onl.map((x) => (
                <li key={x.kenh + (x.nguon || '')}>
                  <button type="button" className="bctq-viec-h" onClick={() => ctx.datPhan('onl')} title="Mở phần Online">
                    <span className="h1"><Muc m={x.muc} /><b className="ten">{x.ten || KENH_TEN[x.kenh]}</b><b className="so giam">{ptChu(ptSo(x.tb, x.tb0))}</b><MuiTen /></span>
                    <span className="h2"><small>{x.nguon ? KENH_TEN[x.kenh] : 'Cả kênh'}</small><small className="so">{TEN.dtn}: {ngh(x.tb0)} → <b>{ngh(x.tb)}</b></small></span>
                  </button>
                </li>))}
            </ul>)}
        </div>
      </div>
    </section>
  );
}
