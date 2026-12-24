// NEW - SQL 386: biểu đồ doanh thu theo ngày + lượng mưa (cột treo từ mép trên) + sự kiện (dấu dưới trục ngày)
import { useEffect, useRef, useState } from 'react';
import { fmt, trieu, ddmm, thuCua, n0 } from '../chung.js';
import { LOAI_SK, mmChu, MAU_MUA } from './chung.js';

const buocDep = (max, n = 4) => {
  if (!(max > 0)) return 1;
  const tho = max / n, mu = 10 ** Math.floor(Math.log10(tho)), r = tho / mu;
  return (r <= 1 ? 1 : r <= 2 ? 2 : r <= 2.5 ? 2.5 : r <= 5 ? 5 : 10) * mu;
};

// ngay: [iso] · dt / don: [số] · mua: [mm | null] · khung: [{ s, tr, c, t } | null] · sk: [[{ ten, loai }]] · moc: TB/ngày tháng 11
export default function BdMua({ ngay, dt, don, mua, khung, sk, moc, cao = 290 }) {
  // khung vẽ theo đúng bề rộng thật để chữ giữ cỡ 11px trên mọi màn hình
  const boxRef = useRef(null);
  const [W, setW] = useState(760);
  useEffect(() => {
    const el = boxRef.current; if (!el) return undefined;
    const f = () => setW(Math.max(340, Math.round(el.clientWidth || 760)));
    f();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(f); ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const trai = 56, phai = W - 50, tren = 14, duoi = cao - 50;
  const n = ngay.length;
  const maxV = Math.max(1, ...dt.map(n0), n0(moc));
  const b = buocDep(maxV), tran = Math.ceil(maxV / b) * b;
  const coMua = mua.filter((v) => v != null);
  const maxM = Math.max(5, ...coMua);
  const o = (phai - trai) / Math.max(1, n), bw = Math.max(3, Math.min(40, o * 0.62));
  const X = (k) => trai + o * k + o / 2;
  const Y = (v) => duoi - (v / tran) * (duoi - tren);
  const hM = (v) => (n0(v) / maxM) * (duoi - tren) * 0.34;
  const ticks = []; for (let v = 0; v <= tran + 1e-9; v += b) ticks.push(v);
  const buocNhan = Math.max(1, Math.ceil(n / 12));
  const ref = useRef(null);
  const [i, setI] = useState(null);
  const di = (e) => {
    const r = ref.current?.getBoundingClientRect(); if (!r || !n) return;
    const x = ((e.clientX - r.left) / r.width) * W;
    setI(Math.max(0, Math.min(n - 1, Math.floor((x - trai) / o))));
  };
  const kq = i != null ? khung[i] : null;
  return (
    <div className="ptb">
      <div className="ptb-khung" ref={boxRef}>
        <svg ref={ref} viewBox={`0 0 ${W} ${cao}`} role="img" aria-label="Doanh thu theo ngày, lượng mưa và sự kiện" onMouseMove={di} onMouseLeave={() => setI(null)}>
          {ticks.map((v) => <g key={v}><line x1={trai} x2={phai} y1={Y(v)} y2={Y(v)} stroke={v === 0 ? '#C9CFD6' : '#EEF0F2'} />
            <text x={trai - 8} y={Y(v) + 4} textAnchor="end" className="ptb-tk">{trieu(v, v && v < 1e7 ? 1 : 0)}</text></g>)}
          {coMua.length > 0 && <g>
            <line x1={phai + 6} x2={phai + 6} y1={tren} y2={tren + hM(maxM)} stroke="#A9CBEF" />
            <text x={phai + 10} y={tren + 8} className="ptb-tk">0</text>
            <text x={phai + 10} y={tren + hM(maxM)} className="ptb-tk">{fmt(maxM, 0)} mm</text>
          </g>}
          {i != null && <rect x={trai + o * i} y={tren - 6} width={o} height={duoi - tren + 6} fill="#F4FAF9" />}
          {dt.map((v, k) => <rect key={'d' + k} x={X(k) - bw / 2} y={Y(n0(v))} width={bw} height={Math.max(0, duoi - Y(n0(v)))} rx="2"
            fill="#1E5F63" opacity={i == null || i === k ? 0.92 : 0.5} />)}
          {mua.map((v, k) => (v != null && v > 0.05) && <rect key={'m' + k} x={X(k) - bw * 0.3} y={tren} width={Math.max(2, bw * 0.6)} height={Math.max(1.5, hM(v))} rx="2"
            fill={MAU_MUA} opacity={v >= 1 ? 0.8 : 0.45} />)}
          {moc > 0 && <g><line x1={trai} x2={phai} y1={Y(moc)} y2={Y(moc)} stroke="#CBA45A" strokeDasharray="5 4" strokeWidth="1.5" />
            <text x={trai + 4} y={Y(moc) - 5} className="ptb-tk">TB/ngày tháng 11</text></g>}
          {ngay.map((s, k) => (k % buocNhan === (n - 1) % buocNhan) && <text key={'n' + k} x={X(k)} y={duoi + 16} textAnchor="middle" className="ptb-tk">{ddmm(s)}</text>)}
          {sk.map((ds, k) => ds?.length ? <g key={'s' + k}>
            <rect x={X(k) - 5} y={duoi + 26} width="10" height="10" rx="1.5" transform={`rotate(45 ${X(k)} ${duoi + 31})`} fill={(LOAI_SK[ds[0].loai] || LOAI_SK.khac).mau} />
            {ds.length > 1 && <text x={X(k) + 8} y={duoi + 35} className="ptb-tk">+{ds.length - 1}</text>}
          </g> : null)}
        </svg>
        {i != null && (
          <div className="ptb-tt" style={{ left: `${Math.min(84, Math.max(16, (X(i) / W) * 100))}%` }}>
            <b>{thuCua(ngay[i])}, {ddmm(ngay[i])}</b>
            <span><i style={{ background: '#1E5F63' }} />Doanh thu: <b>{trieu(dt[i], 1)} tr</b> · {fmt(don[i])} đơn</span>
            {moc > 0 && <span><i style={{ background: '#CBA45A' }} />So TB/ngày tháng 11: <b>{n0(dt[i]) && moc ? (n0(dt[i]) >= moc ? '+' : '−') + fmt(Math.abs(n0(dt[i]) / moc - 1) * 100, 1) + '%' : '—'}</b></span>}
            <span><i style={{ background: MAU_MUA }} />Mưa TB: <b>{mua[i] == null ? 'chưa có số liệu' : mmChu(mua[i])}</b></span>
            {kq && <span className="pttt-tt-phu">Sáng {mmChu(kq.s)} · Trưa {mmChu(kq.tr)} · Chiều {mmChu(kq.c)} · Tối {mmChu(kq.t)}</span>}
            {(sk[i] || []).map((e, j) => <span key={j}><i style={{ background: (LOAI_SK[e.loai] || LOAI_SK.khac).mau }} />{e.ten}</span>)}
          </div>)}
      </div>
    </div>
  );
}
