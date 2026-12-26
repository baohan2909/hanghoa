// NEW: BÀN LÀM VIỆC — mô hình một cái bàn nhìn từ trên xuống (CaiBan) và hình bàn thu nhỏ để chọn (BanNho).
// Props CaiBan: b (một phần tử của docSo), bat [mã thông tin thêm], xoay (chữ quay về mép bàn), gon (thẻ nhỏ khi xem cả 5 bàn), viet Set(mã), bam(thẻ), danhDau
import { useEffect, useRef, useState } from 'react';
import { ngh } from '../../ten.js';
import { CANH, MAU_NHOM, choDoi, dongThem, huong, lech, theCua } from './duLieuBan.js';

function useRong(macDinh) {
  const o = useRef(null), [r, setR] = useState(macDinh);
  useEffect(() => { const el = o.current; if (!el) return undefined; const q = new ResizeObserver(([e]) => setR(e.contentRect.width)); q.observe(el); return () => q.disconnect(); }, []);
  return [o, r];
}

function The({ x, bat, viet, bam, danhDau, stt, kyTen, hep }) {
  const xong = viet.has(x.ma), h = huong(x), them = dongThem(x, bat);
  return (
    <button type="button" className={`blv-the ${h}${x.loai === 'doi' ? ' doi' : ''}${xong ? ' xong' : ''}`} onClick={() => bam(x)} aria-pressed={danhDau ? xong : undefined}
      title={`${x.tenDu}, doanh thu ${kyTen}: ${ngh(x.ky)}`} aria-label={`${stt}. ${x.ten}: ${ngh(x.dt)} nghìn đồng, ${x.dt > x.d0 ? 'tăng' : x.dt < x.d0 ? 'giảm' : 'như hôm trước'}${xong ? ', đã viết' : ''}`}>
      <span className="ten">{x.ten}</span>
      <span className="hang"><b>{ngh(x.dt)}</b>{bat.includes('d0') && (x.dt || x.d0 ? <em>{lech(x)}</em> : <em>không có đơn</em>)}</span>
      {x.loai === 'doi' && <span className="cho">{choDoi(x)}</span>}
      <span className="ky"><i>{hep ? 'Kỳ' : kyTen}</i><u>{ngh(x.ky)}</u></span>
      {them.length > 0 && <span className="them">{them.map(([k, n, v]) => <span key={k}><i>{n}</i><u>{v}</u></span>)}</span>}
      {xong && <svg className="tich" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" /><path d="M7 12.5l3.4 3.4L17 9" /></svg>}
    </button>);
}

export default function CaiBan({ b, bat, xoay, gon, viet, bam, danhDau }) {
  const [o, rong] = useRong(gon ? 280 : 340);
  // mọi thẻ trên một bàn cao bằng nhau (chừa chỗ cho tên hai dòng khi thẻ hẹp), nên hàng nào cũng thẳng
  const hep = !gon && rong < 520, soDong = bat.filter((k) => k !== 'd0').length, W = gon ? 92 : hep ? 112 : 168, H = (gon ? 66 : hep ? 85 : 80) + (bat.includes('d0') ? (gon ? 13 : hep ? 15 : 0) : 0) + soDong * (gon ? 13 : 16) + (soDong ? 8 : 0);
  const toiThieu = xoay ? W : gon ? 74 : hep ? 100 : 150, moiHang = Math.max(1, Math.floor((rong + 6) / (toiThieu + 6)));
  const cot = (n) => { const hang = Math.ceil(n / moiHang); return hang ? Math.ceil(n / hang) : 1; };   // chia đều các hàng của mép ngắn
  const mep = (c) => {
    const ds = b[c.k], ngang = c.k === 'tren' || c.k === 'duoi';
    return (
      <section key={c.k} className={`blv-mep ${c.k}`} style={{ '--m': MAU_NHOM[c.n] }} aria-label={`${c.cho}: ${c.ten}, ${c.moc}`}>
        <h4><i /><b>{c.ten}</b><span>{ds.length ? c.moc : 'không có'}</span></h4>
        <div className="day" style={ngang ? { '--c': cot(ds.length) } : undefined}>
          {ds.map((x, i) => <div className="o" key={x.ma}><The x={x} stt={i + 1} kyTen={b.tenKy} hep={gon || hep} bat={bat} viet={viet} bam={bam} danhDau={danhDau} /></div>)}
        </div>
      </section>);
  };
  return (
    <div className={`blv-ban${gon ? ' gon' : hep ? ' nho' : ''}${xoay ? ' xoay' : ''}`} style={{ '--w': W + 'px', '--h': H + 'px' }}>
      <div className="blv-mat" ref={o}>
        {mep(CANH[0])}
        <div className="blv-giua">
          {mep(CANH[2])}
          <section className="blv-mep doi" aria-label="Giữa bàn: đội sale">
            <h4><i /><b>Đội sale</b>{!gon && <span>giữa bàn</span>}</h4>
            <div className="day">{b.doi.map((x, i) => <div className="o" key={x.ma}><The x={x} stt={i + 1} kyTen={b.tenKy} hep={gon || hep} bat={bat} viet={viet} bam={bam} danhDau={danhDau} /></div>)}
              {!b.doi.length && <p className="khong">Khu vực này không có đội sale đang bán</p>}</div>
          </section>
          {mep(CANH[1])}
        </div>
        {mep(CANH[3])}
      </div>
    </div>);
}

// hình thu nhỏ: mỗi vạch là một thẻ, xanh = tăng, đỏ = giảm so hôm trước, đã viết thì rỗng ruột
export function BanNho({ b, viet }) {
  const R = 60, C = 88, v = (x, tx, ty, w, h) => <rect key={x.ma} x={tx} y={ty} width={w} height={h} rx="1.2" className={viet.has(x.ma) ? 'xong' : x.loai === 'doi' ? 'doi' : huong(x)} />;
  const ngang = (ds, y) => { const n = ds.length, k = Math.min(9, (R - 14) / Math.max(n, 1)); return ds.map((x, i) => v(x, R / 2 + (n * k) / 2 - (i + 1) * k + 0.6, y, k - 1.2, 6)); };
  const doc = (ds, x0, w) => { const k = Math.min(7, 60 / Math.max(ds.length, 1)); return ds.map((x, i) => v(x, x0, 14 + i * k, w, k - 1)); };
  return (
    <svg className="blv-nho" viewBox={`0 0 ${R} ${C}`} aria-hidden="true">
      <rect className="mat" x="1" y="1" width={R - 2} height={C - 2} rx="5" />
      {ngang(b.tren, 5)}{doc(b.trai, 5, 10)}{doc(b.phai, R - 15, 10)}{doc(b.doi, R / 2 - 6.5, 13)}{ngang(b.duoi, C - 11)}
    </svg>);
}
export const demViet = (b, viet) => { const a = theCua(b); return [a.filter((x) => viet.has(x.ma)).length, a.length]; };
