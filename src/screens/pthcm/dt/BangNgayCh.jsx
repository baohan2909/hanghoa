// NEW - 3.240.x: BẢNG NGÀY × CỬA HÀNG (thẻ Doanh thu) — mỗi ngày một cột (không cộng dồn), cột cuối TB/ngày kỳ · TB/ngày T11 ·
// % so T11 · so hôm trước; ô tô nhạt theo mức chênh so với chính cửa hàng; dòng Tổng khớp; sắp xếp mọi cột; vừa bề rộng màn hình
// (kỳ dài: xem từng trang cột ngày, hoặc gộp theo tuần — TB/ngày của tuần).
import { useMemo, useState } from 'react';
import { fmt, n0, ddmm, thuCua, dsNgay, NHOM_CH, tenGon, maCh } from '../chung.js';
import { ptChu, sapXep, useRong } from './tienIch.js';

const COT_O = 54, COT_TOM = 74, COT_SO = 34;
const tr1 = (v) => (v == null ? '—' : fmt(n0(v) / 1e6, 1));

// thứ Hai đầu tuần của 1 ngày
const dauTuan = (iso) => { const d = new Date(iso + 'T12:00:00Z'); const t = (d.getUTCDay() + 6) % 7; d.setUTCDate(d.getUTCDate() - t); return d.toISOString().slice(0, 10); };

export default function BangNgayCh({ d, onChon }) {
  const { tu, den, so_ngay: n } = d.ky;
  const ngay = useMemo(() => dsNgay(tu, den), [tu, den]);
  const [che, setChe] = useState(n > 21 ? 'tuan' : 'ngay');
  const [so, setSo] = useState('ky');
  const [sx, setSx] = useState({ k: 'tb', tang: false });
  const [lui, setLui] = useState(0);          // số cột lùi về trước (0 = các ngày mới nhất)
  const [ref, rong] = useRong();

  // cột thời gian: ngày hoặc tuần
  const cot = useMemo(() => {
    if (che === 'ngay') return ngay.map((x) => ({ k: x, nhan: ddmm(x), phu: thuCua(x), ngay: [x] }));
    const m = new Map();
    ngay.forEach((x) => { const t = dauTuan(x); if (!m.has(t)) m.set(t, []); m.get(t).push(x); });
    return [...m.values()].map((a) => ({ k: 'w' + a[0], nhan: a.length > 1 ? `${ddmm(a[0])}–${ddmm(a[a.length - 1])}` : ddmm(a[0]), phu: `TB ${a.length} ngày`, ngay: a }));
  }, [ngay, che]);

  const hep = rong > 0 && rong < 900;
  const rongTen = hep ? 150 : 180, cotTom = hep ? 64 : COT_TOM, cotO = hep ? 50 : COT_O;
  const vua = Math.max(3, Math.floor((Math.max(rong, 320) - COT_SO - rongTen - 4 * cotTom - 4) / cotO));
  const soCot = Math.min(cot.length, vua);
  const luiMax = Math.max(0, cot.length - soCot);
  const l = Math.min(lui, luiMax);
  const hien = cot.slice(cot.length - soCot - l, cot.length - l);

  const dong = useMemo(() => (d.ch || []).map((c) => {
    const v = {};
    cot.forEach((k) => { v[k.k] = k.ngay.reduce((s, x) => s + n0(c.ngay?.[x]), 0) / k.ngay.length; });
    return { ma: c.ma, ten: c.ten, nhom: c.nhom, v, tb: n0(c.dt) / n, t11: n0(c.t11_ngay), pt: c.pt_t11, ht: c.pt_hom_truoc, cuoi: n0(c.dt_cuoi), truoc: c.dt_truoc };
  }), [d.ch, cot, n]);
  const tong = useMemo(() => {
    const v = {}; cot.forEach((k) => { v[k.k] = dong.reduce((s, r) => s + r.v[k.k], 0); });
    const tb = dong.reduce((s, r) => s + r.tb, 0), t11 = dong.reduce((s, r) => s + r.t11, 0);
    const cuoi = dong.reduce((s, r) => s + r.cuoi, 0), truoc = dong.reduce((s, r) => s + n0(r.truoc), 0);
    return { v, tb, t11, pt: t11 > 0 ? (tb / t11 - 1) * 100 : null, ht: truoc > 0 ? (cuoi / truoc - 1) * 100 : null };
  }, [dong, cot]);

  const lay = (r, k) => (k === 'ten' ? r.ten : k === 'tb' ? r.tb : k === 't11' ? r.t11 : k === 'pt' ? r.pt : k === 'ht' ? r.ht : r.v[k]);
  const ds = useMemo(() => sapXep(dong, lay, sx), [dong, sx]);   // eslint-disable-line react-hooks/exhaustive-deps

  const to = (v, nen) => {
    if (!(nen > 0) || v == null) return undefined;
    const r = v / nen - 1;
    if (Math.abs(r) < 0.1) return undefined;
    const a = 0.06 + Math.min(1, (Math.abs(r) - 0.1) / 0.6) * 0.3;
    return { background: r > 0 ? `rgba(47,179,107,${a.toFixed(3)})` : `rgba(229,72,77,${a.toFixed(3)})` };
  };
  const Th = ({ k, children, cls = '', title }) => (
    <th className={cls + (sx.k === k ? ' on' : '')} title={title} aria-sort={sx.k === k ? (sx.tang ? 'ascending' : 'descending') : 'none'}>
      <button type="button" onClick={() => setSx((s) => ({ k, tang: s.k === k ? !s.tang : k === 'ten' }))}>{children}<i>{sx.k === k ? (sx.tang ? '▲' : '▼') : '↕'}</i></button>
    </th>);
  const chuPt = (v) => <span className={v == null ? 'ptdt-mo' : v >= 1 ? 'pt-tang' : v <= -1 ? 'pt-giam' : ''}>{ptChu(v)}</span>;

  return (
    <div className="ptdt-bang-khung" ref={ref}>
      <div className="ptdt-bang-cong">
        {n > 7 && <div className="sc5-seg" role="group" aria-label="Cột thời gian">
          <button className={che === 'ngay' ? 'on' : ''} onClick={() => { setChe('ngay'); setLui(0); }}>Theo ngày</button>
          <button className={che === 'tuan' ? 'on' : ''} onClick={() => { setChe('tuan'); setLui(0); }}>Theo tuần</button>
        </div>}
        <div className="sc5-seg" role="group" aria-label="Tô màu ô">
          <button className={so === 'ky' ? 'on' : ''} onClick={() => setSo('ky')} title="Tô màu theo mức chênh so với TB/ngày của chính cửa hàng trong kỳ">Tô màu: so TB kỳ</button>
          <button className={so === 't11' ? 'on' : ''} onClick={() => setSo('t11')} title="Tô màu theo mức chênh so với TB/ngày tháng 11 của chính cửa hàng">so TB tháng 11</button>
        </div>
        {luiMax > 0 && <div className="ptdt-trang">
          <button className="sc5-nut phu" disabled={l >= luiMax} onClick={() => setLui(Math.min(luiMax, l + soCot))}>‹ Trước</button>
          <span>{hien[0]?.nhan.split('–')[0]} – {hien[hien.length - 1]?.nhan.split('–').pop()} · {soCot}/{cot.length} cột</span>
          <button className="sc5-nut phu" disabled={l <= 0} onClick={() => setLui(Math.max(0, l - soCot))}>Sau ›</button>
        </div>}
        <span className="ptdt-ghi">Đơn vị: triệu đồng{che === 'tuan' ? ' · cột tuần = TB/ngày của tuần' : ''}</span>
      </div>
      <div className="sc5-bang-o keo ptdt-bang-o">
        <table className="sc5-bang ptdt-bang">
          <colgroup>
            <col style={{ width: COT_SO }} /><col style={{ width: rongTen }} />
            {hien.map((k) => <col key={k.k} style={{ width: cotO }} />)}
            {[1, 2, 3, 4].map((x) => <col key={x} style={{ width: cotTom }} />)}
          </colgroup>
          <thead><tr>
            <th className="dinh d1">#</th>
            <Th k="ten" cls="trai dinh ptdt-d-ten">Cửa hàng</Th>
            {hien.map((k) => <Th key={k.k} k={k.k} cls={'ptdt-th-ngay' + (k.phu === 'CN' ? ' cn' : '')} title={che === 'ngay' ? `Doanh thu ngày ${ngayDay(k.k)}` : `TB/ngày từ ${k.nhan} (${k.ngay.length} ngày)`}>
              <span className="ptdt-th2"><b>{k.nhan}</b><small>{k.phu}</small></span></Th>)}
            <Th k="tb" cls="ptdt-th-tom" title={`TB/ngày trong kỳ (${n} ngày)`}><span className="ptdt-th2"><b>TB/ngày</b><small>trong kỳ</small></span></Th>
            <Th k="t11" cls="ptdt-th-tom" title="TB/ngày tháng 11/2026"><span className="ptdt-th2"><b>TB/ngày</b><small>tháng 11</small></span></Th>
            <Th k="pt" cls="ptdt-th-tom" title="TB/ngày trong kỳ so với TB/ngày tháng 11"><span className="ptdt-th2"><b>So</b><small>tháng 11</small></span></Th>
            <Th k="ht" cls="ptdt-th-tom" title={`Ngày ${ddmm(den)} so với ngày liền trước`}><span className="ptdt-th2"><b>So</b><small>hôm trước</small></span></Th>
          </tr></thead>
          <tbody>
            <tr className="tong">
              <td className="dinh d1" />
              <td className="trai dinh ptdt-d-ten">Tổng {fmt(dong.length)} cửa hàng</td>
              {hien.map((k) => <td key={k.k} className="so">{tr1(tong.v[k.k])}</td>)}
              <td className="so">{tr1(tong.tb)}</td><td className="so">{tr1(tong.t11)}</td>
              <td className="so">{chuPt(tong.pt)}</td><td className="so">{chuPt(tong.ht)}</td>
            </tr>
            {ds.map((r, i) => {
              const nen = so === 'ky' ? r.tb : r.t11;
              return (
                <tr key={r.ma} onClick={() => onChon && onChon(r.ma)} title={`${r.ten} (${r.ma}) — bấm để xem riêng cửa hàng này`}>
                  <td className="dinh d1 hang">{i + 1}</td>
                  <td className="trai dinh ptdt-d-ten ten"><b className="ptdt-ten-ch">{tenGon(r.ten)}</b><small>{maCh(r.ma)} · {NHOM_CH[r.nhom] || r.nhom || ''}</small></td>
                  {hien.map((k) => <td key={k.k} className={'so' + (r.v[k.k] === 0 ? ' ptdt-mo' : '')} style={to(r.v[k.k], nen)}>{r.v[k.k] === 0 ? '0' : tr1(r.v[k.k])}</td>)}
                  <td className="so dam">{tr1(r.tb)}</td>
                  <td className="so mo">{tr1(r.t11)}</td>
                  <td className="so">{chuPt(r.pt)}</td>
                  <td className="so">{chuPt(r.ht)}</td>
                </tr>);
            })}
          </tbody>
        </table>
      </div>
      <div className="ptdt-ghi">
        Ô tô xanh: cao hơn, đỏ: thấp hơn {so === 'ky' ? 'TB/ngày trong kỳ' : 'TB/ngày tháng 11'} của chính cửa hàng (từ 10% trở lên, càng đậm càng chênh nhiều).
        Dòng Tổng = cộng các cửa hàng. Bấm một dòng để xem riêng cửa hàng đó.
      </div>
    </div>
  );
}
const ngayDay = (iso) => String(iso).split('-').reverse().join('/');
