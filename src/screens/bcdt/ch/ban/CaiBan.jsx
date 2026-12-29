// NEW: BÀN LÀM VIỆC — mô hình một cái bàn nhìn từ trên xuống (CaiBan) và hình bàn thu nhỏ để chọn (BanNho).
// Props CaiBan: b (một phần tử của docSo), bat [mã thông tin thêm], xoay (chữ quay về mép bàn), gon (thẻ nhỏ khi xem cả 5 bàn), viet Set(mã), bam(thẻ), danhDau
import { Fragment, useEffect, useRef, useState } from 'react';
import { ngh } from '../../ten.js';
import { ddmm, fmt } from '../../chung.js';
import { CANH, MAU_NHOM, THE_MAU, choDoi, chuPt, dongThem, giaiMau, huong, lech, soO, tenKn, theCua, theMau } from './duLieuBan.js';

function useRong(macDinh) {
  const o = useRef(null), [r, setR] = useState(macDinh);
  useEffect(() => { const el = o.current; if (!el) return undefined; const q = new ResizeObserver(([e]) => setR(e.contentRect.width)); q.observe(el); return () => q.disconnect(); }, []);
  return [o, r];
}

// NEW - 3.262.0: hai miếng giấy màu dán trên thẻ: tăng / giảm nằm trước, 100% sale / chính + sale nằm sau. kieu: 'rong' đủ chữ · 'hep' chữ ngắn · 'gon' chỉ màu
export function ThePhu({ x, kieu = 'rong' }) {
  const m = theMau(x); if (x.loai !== 'ch') return null;
  if (!m) return <span className={`blv-dan trong ${kieu}`}>{kieu === 'rong' ? (x.batDau ? `Mở sale ${ddmm(x.batDau)}` : 'Chưa sale') : ''}</span>;
  const o = (k, chu) => k && <i key={k} style={{ '--n': THE_MAU[k].nen, '--c': THE_MAU[k].chu }}>{kieu === 'gon' ? '' : chu}</i>, a = m.a && THE_MAU[m.a], b = THE_MAU[m.b];
  return <span className={`blv-dan ${kieu}`} role="img" title={giaiMau(m)} aria-label={`${a ? a.ten + ', ' : ''}${b.ten}. ${giaiMau(m)}`}>{o(m.a, m.a && (kieu === 'rong' ? `${a.ten} ${fmt(Math.abs(m.pt))}% từ ${ddmm(m.tu)}` : chuPt(m)))}{o(m.b, kieu === 'rong' ? (m.co && !m.a ? `${b.ten} từ ${ddmm(m.tu)}` : b.ten) : b.gon)}</span>;
}

// thẻ rộng (3.264.0: chính, sale, online xếp từ trên xuống): tổng, chính, sale, online thẳng cột cho cả ngày đang xem và kỳ xếp bàn; thẻ hẹp: mỗi số một dòng, kỳ chỉ ghi tổng
function The({ x, bat, viet, bam, danhDau, stt, kyTen, hep, gon }) {
  const xong = viet.has(x.ma), h = huong(x), them = dongThem(x, bat), nhieu = x.sn > 1, chenh = bat.includes('d0') && <em>{x.dt || x.d0 ? lech(x) : 'không có đơn'}</em>;
  return (
    <button type="button" className={`blv-the ${h}${x.loai === 'doi' ? ' doi' : ''}${xong ? ' xong' : ''}`} onClick={() => bam(x)} aria-pressed={danhDau ? xong : undefined}
      title={`${x.tenDu}. Trung bình ngày ${kyTen}: ${ngh(x.ky / x.kn)}, chính ${ngh(x.kc / x.kn)}, sale ${ngh(x.ks / x.kn)}${x.coO ? `, online ${ngh(x.ko / x.kn)}` : ''}`} aria-label={`${stt}. ${x.ten}: ${ngh(x.dt)} nghìn đồng, hàng chính ${ngh(x.c)}, hàng sale ${ngh(x.s)}${x.coO ? `, online ${ngh(x.o)}` : ''}${xong ? ', đã viết' : ''}`}>
      <ThePhu x={x} kieu={gon ? 'gon' : hep ? 'hep' : 'rong'} />
      {hep ? <>
        <span className="ten">{x.ten}</span>
        <span className="hang"><b>{ngh(x.dt)}</b>{chenh}</span>
        {x.loai === 'doi' && <span className="cho">{choDoi(x)}</span>}
        <span className="doc"><i>Chính</i><u className="c">{ngh(x.c)}</u><i>Sale</i><u className="s">{ngh(x.s)}</u>{x.loai === 'ch' && <><i>Online</i><u className="onl">{soO(x, x.o)}</u></>}{nhieu && <><i>Cộng</i><u>{ngh(x.cong)}</u></>}{!x.trung && <><i>{tenKn(x.kn)}</i><u>{ngh(x.ky / x.kn)}</u></>}</span>
      </> : <>
        <span className="dau"><span className="ten">{x.ten}</span>{chenh}</span>
        {x.loai === 'doi' && <span className="cho">{choDoi(x)}</span>}
        <span className={'so3' + (nhieu && !x.trung ? ' ba' : '')}>
          <b>{ngh(x.dt)}</b>{nhieu && <span className="n"><i>Cộng</i>{ngh(x.cong)}</span>}{!x.trung && <span className="n"><i>TB {tenKn(x.kn).toLowerCase()}</i>{ngh(x.ky / x.kn)}</span>}
          {[['c', 'Chính', x.c, x.congC, x.kc], ['s', 'Sale', x.s, x.congS, x.ks], ['onl', 'Online', x.o, x.congO, x.ko]].filter(([k]) => k !== 'onl' || x.loai === 'ch').map(([k, t, v, cg, ky]) => { const g = (z) => (k === 'onl' ? soO(x, z) : ngh(z)); return (
            <Fragment key={k}><span className={'r ' + k}><i>{t}</i>{g(v)}</span>{nhieu && <span className={'n ' + k}>{g(cg)}</span>}{!x.trung && <span className={'n ' + k}>{g(ky / x.kn)}</span>}</Fragment>); })}
        </span>
      </>}
      {them.length > 0 && <span className="them">{them.map(([k, n, v]) => <span key={k}><i>{n}</i><u>{v}</u></span>)}</span>}
      {xong && <svg className="tich" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" /><path d="M7 12.5l3.4 3.4L17 9" /></svg>}
    </button>);
}

export default function CaiBan({ b, bat, xoay, gon, viet, bam, danhDau }) {
  const [o, rong] = useRong(gon ? 280 : 340);
  // mọi thẻ trên một bàn cao bằng nhau (chừa chỗ cho tên hai dòng khi thẻ hẹp), nên hàng nào cũng thẳng
  const hep = !gon && rong < 520, dai = (b.ch[0]?.sn || 1) > 1, nhieu = dai && !b.trung, soDong = bat.filter((k) => k !== 'd0').length, them = soDong * 16 + (soDong ? 8 : 0),
    H0 = (gon ? 117 : 152) + (nhieu ? (gon ? 13 : 16) : 0) + (bat.includes('d0') ? (gon ? 13 : 15) : 0) + soDong * (gon ? 13 : 16) + (soDong ? 8 : 0), HR = 136 + them,
    nhoCanh = (gon || hep) && !xoay, W = dai ? 222 : 198, H = nhoCanh ? H0 : HR;   // xoay chữ thì thẻ ở hai mép dài luôn dùng kiểu rộng, chừa chỗ giữa bàn cho đội sale
  const toiThieu = gon ? 74 : hep ? 100 : xoay ? W : dai ? 206 : 186, moiHang = Math.max(1, Math.floor((rong + 6) / (toiThieu + 6)));
  const cot = (n) => { const hang = Math.ceil(n / moiHang); return hang ? Math.ceil(n / hang) : 1; };   // chia đều các hàng của mép ngắn
  const mep = (c) => {
    const ds = b[c.k], ngang = c.k === 'tren' || c.k === 'duoi';
    return (
      <section key={c.k} className={`blv-mep ${c.k}`} style={{ '--m': MAU_NHOM[c.n], ...(ngang ? { '--h': (gon || hep ? H0 : HR) + 'px' } : {}) }} aria-label={`${c.cho}: ${c.ten}, ${c.moc}`}>
        <h4><i /><b>{c.ten}</b><span>{ds.length ? c.moc : 'không có'}</span></h4>
        <div className="day" style={ngang ? { '--c': cot(ds.length) } : undefined}>
          {ds.map((x, i) => <div className="o" key={x.ma}><The x={x} stt={i + 1} kyTen={b.tenKy} gon={gon && (ngang || nhoCanh)} hep={ngang ? gon || hep : nhoCanh} bat={bat} viet={viet} bam={bam} danhDau={danhDau} /></div>)}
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
            <div className="day">{b.doi.map((x, i) => <div className="o" key={x.ma}><The x={x} stt={i + 1} kyTen={b.tenKy} gon={gon} hep={gon || hep} bat={bat} viet={viet} bam={bam} danhDau={danhDau} /></div>)}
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
