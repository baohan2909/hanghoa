// NEW - 3.242.x: HỒ SƠ CỬA HÀNG — biểu đồ SVG tự vẽ theo đúng bề rộng khung (chữ trục luôn 11px, đọc rõ cả trên iPhone)
//   CotChong — cột chồng theo ngày + đường mốc (TB/ngày) · DuongNho — đường 1 chuỗi + đường mốc. Một trục y. Rê chuột / chạm để xem số.
import { useLayoutEffect, useRef, useState } from 'react';
import { fmt } from '../chung.js';

const buocDep = (max, n = 4) => {
  if (!(max > 0)) return 1;
  const tho = max / n, mu = 10 ** Math.floor(Math.log10(tho)), r = tho / mu;
  return (r <= 1 ? 1 : r <= 2 ? 2 : r <= 2.5 ? 2.5 : r <= 5 ? 5 : 10) * mu;
};

function useRong(macDinh = 640) {
  const ref = useRef(null);
  const [w, setW] = useState(macDinh);
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return undefined;
    const dat = () => setW(Math.max(240, Math.round(el.getBoundingClientRect().width)));
    dat();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(dat); ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

export function ChuGiaiHs({ ds }) {
  return (
    <div className="bchs-cg">
      {ds.map((s) => <span key={s.ten}><i className={s.net ? 'net' : ''} style={s.net ? { borderColor: s.mau } : { background: s.mau }} />{s.ten}</span>)}
    </div>);
}

// chong: [{ ten, mau, gt: [số] }] · moc: [{ gt, ten, mau }] · fmtY(v) nhãn trục · fmtTip(v) số trong ô xem
export function CotChong({ nhan, chong, cao = 220, fmtY = (v) => fmt(v), fmtTip = fmtY, nhanX = (s) => s, nhanDai = nhanX, moc = [], tongTen = 'Tổng', leTrai = 34 }) {
  const [ref, W] = useRong();
  const [i, setI] = useState(null);
  const trai = leTrai, phai = W - 6, tren = 12, duoi = cao - 24;
  const n = nhan.length;
  const tong = nhan.map((_, k) => chong.reduce((s, c) => s + (c.gt[k] || 0), 0));
  const maxV = Math.max(1, ...tong, ...moc.map((m) => m.gt));
  const b = buocDep(maxV), tran = Math.ceil(maxV / b) * b;
  const o = (phai - trai) / Math.max(1, n), bw = Math.max(3, Math.min(46, o * 0.64));
  const X = (k) => trai + o * k + o / 2;
  const Y = (v) => duoi - (v / tran) * (duoi - tren);
  const ticks = []; for (let v = 0; v <= tran + 1e-9; v += b) ticks.push(v);
  const buocNhan = Math.max(1, Math.ceil(n / Math.max(1, Math.floor((phai - trai) / 46))));
  const chon = (e) => {
    const r = ref.current?.getBoundingClientRect(); if (!r || !n) return;
    const k = Math.floor((e.clientX - r.left - trai) / o);
    setI(k >= 0 && k < n ? k : null);
  };
  return (
    <div className="bchs-bdo" ref={ref}>
      {(chong.length > 1 || moc.length > 0) && <ChuGiaiHs ds={[...chong, ...moc.map((m) => ({ ten: m.ten, mau: m.mau, net: true }))]} />}
      <div className="bchs-bdo-khung">
        <svg width={W} height={cao} viewBox={`0 0 ${W} ${cao}`} role="img" onMouseMove={chon} onMouseLeave={() => setI(null)} onClick={chon}>
          {ticks.map((v) => <g key={v}><line x1={trai} x2={phai} y1={Y(v)} y2={Y(v)} stroke={v === 0 ? '#C9CFD6' : '#EEF0F2'} />
            <text x={trai - 6} y={Y(v) + 4} textAnchor="end" className="bchs-tk">{fmtY(v)}</text></g>)}
          {nhan.map((s, k) => {
            let y0 = duoi;
            return (
              <g key={k} opacity={i == null || i === k ? 1 : 0.5}>
                {chong.map((c) => {
                  const v = c.gt[k] || 0; if (v <= 0) return null;
                  const h = duoi - Y(v); y0 -= h;
                  return <rect key={c.ten} x={X(k) - bw / 2} y={y0} width={bw} height={Math.max(0, h - (h > 2 ? 1 : 0))} rx="2" fill={c.mau} />;
                })}
                {k % buocNhan === (n - 1) % buocNhan && <text x={X(k)} y={cao - 7} textAnchor="middle" className="bchs-tk">{nhanX(s)}</text>}
              </g>);
          })}
          {moc.map((m) => <line key={m.ten} x1={trai} x2={phai} y1={Y(m.gt)} y2={Y(m.gt)} stroke={m.mau} strokeWidth="1.5" strokeDasharray="5 4" />)}
        </svg>
        {i != null && (
          <div className="bchs-bdo-tt" style={{ left: Math.min(Math.max(X(i), 90), W - 90) }}>
            <b>{nhanDai(nhan[i])}</b>
            {chong.map((c) => <span key={c.ten}><i style={{ background: c.mau }} />{c.ten}: <b>{fmtTip(c.gt[i] || 0)}</b></span>)}
            {chong.length > 1 && <span className="tong">{tongTen}: <b>{fmtTip(tong[i])}</b></span>}
          </div>)}
      </div>
    </div>);
}

// gt: [số | null] · moc: [{ gt, ten, mau }]
export function DuongNho({ nhan, gt, ten, mau = '#1E5F63', moc = [], cao = 140, fmtY = (v) => fmt(v), nhanX = (s) => s, nhanDai = nhanX }) {
  const [ref, W] = useRong(420);
  const [i, setI] = useState(null);
  const trai = 30, phai = W - 8, tren = 10, duoi = cao - 22;
  const n = nhan.length;
  const tat = gt.concat(moc.map((m) => m.gt)).filter((v) => v != null && isFinite(v));
  const maxV = Math.max(...tat, 1), minV = Math.min(...tat, maxV);
  const b = buocDep(Math.max(1, maxV - minV), 3);
  const tranT = Math.ceil(maxV / b) * b, tranD = Math.max(0, Math.floor((minV - b * 0.3) / b) * b);
  const X = (k) => (n <= 1 ? (trai + phai) / 2 : trai + (k * (phai - trai)) / (n - 1));
  const Y = (v) => duoi - ((v - tranD) / (tranT - tranD || 1)) * (duoi - tren);
  const ticks = []; for (let v = tranD; v <= tranT + 1e-9; v += b) ticks.push(v);
  const buocNhan = Math.max(1, Math.ceil(n / Math.max(1, Math.floor((phai - trai) / 44))));
  let p = ''; gt.forEach((v, k) => { if (v == null) return; p += (k && gt[k - 1] != null ? 'L' : 'M') + X(k).toFixed(1) + ' ' + Y(v).toFixed(1); });
  const chon = (e) => {
    const r = ref.current?.getBoundingClientRect(); if (!r || n < 1) return;
    const k = n === 1 ? 0 : Math.round(((e.clientX - r.left - trai) / (phai - trai)) * (n - 1));
    setI(Math.max(0, Math.min(n - 1, k)));
  };
  return (
    <div className="bchs-bdo" ref={ref}>
      {moc.length > 0 && <ChuGiaiHs ds={[{ ten, mau }, ...moc.map((m) => ({ ten: m.ten, mau: m.mau, net: true }))]} />}
      <div className="bchs-bdo-khung">
        <svg width={W} height={cao} viewBox={`0 0 ${W} ${cao}`} role="img" onMouseMove={chon} onMouseLeave={() => setI(null)} onClick={chon}>
          {ticks.map((v) => <g key={v}><line x1={trai} x2={phai} y1={Y(v)} y2={Y(v)} stroke={v === tranD ? '#C9CFD6' : '#EEF0F2'} />
            <text x={trai - 6} y={Y(v) + 4} textAnchor="end" className="bchs-tk">{fmtY(v)}</text></g>)}
          {nhan.map((s, k) => k % buocNhan === (n - 1) % buocNhan && <text key={k} x={X(k)} y={cao - 6} textAnchor={k === n - 1 && n > 1 ? 'end' : k === 0 && n > 1 ? 'start' : 'middle'} className="bchs-tk">{nhanX(s)}</text>)}
          {moc.map((m) => <line key={m.ten} x1={trai} x2={phai} y1={Y(m.gt)} y2={Y(m.gt)} stroke={m.mau} strokeWidth="1.5" strokeDasharray="5 4" />)}
          <path d={p} fill="none" stroke={mau} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
          {gt.map((v, k) => v != null && <circle key={k} cx={X(k)} cy={Y(v)} r={i === k ? 4.5 : 2.5} fill={mau} stroke="#fff" strokeWidth={i === k ? 1.5 : 0} />)}
          {i != null && <line x1={X(i)} x2={X(i)} y1={tren} y2={duoi} stroke="#C9CFD6" />}
        </svg>
        {i != null && (
          <div className="bchs-bdo-tt" style={{ left: Math.min(Math.max(X(i), 80), W - 80) }}>
            <b>{nhanDai(nhan[i])}</b>
            <span><i style={{ background: mau }} />{ten}: <b>{gt[i] == null ? '—' : fmtY(gt[i])}</b></span>
          </div>)}
      </div>
    </div>);
}
