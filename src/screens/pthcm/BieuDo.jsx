// NEW - 3.240.0: biểu đồ SVG dùng chung cho Phân tích khu vực (không thư viện ngoài)
//   BdDuong  — đường theo thời gian, nhiều chuỗi, đường mốc (TB tháng 11…), rê chuột xem số
//   BdCot    — cột chồng / cột nhóm theo nhãn, rê chuột xem số
//   BdNhiet  — bảng nhiệt (giờ × thứ, cửa hàng × màu…), ô tô đậm nhạt theo giá trị
//   ChuGiai  — chú giải màu
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { fmt } from './chung.js';

// NEW - 3.242.3: vẽ theo ĐÚNG bề rộng khung (đo bằng ResizeObserver) thay vì khung cố định 760 rồi phóng to/thu nhỏ —
//   trước đây trên màn rộng chữ trục / số bị phóng to gấp 2–2,5 lần, trên iPhone bị thu nhỏ còn ~5px.
const W0 = 760;
function useRong(ref) {
  const [w, setW] = useState(W0);
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return undefined;
    const do1 = () => { const x = Math.round(el.clientWidth); if (x > 0) setW((c) => (c === x ? c : x)); };
    do1();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(do1); ro.observe(el);
    return () => ro.disconnect();
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  return w;
}
// chiều cao theo bề rộng thật: màn hẹp giữ cao gốc, màn rộng cao thêm vừa phải (tối đa 1,6 lần)
const caoThat = (cao, W) => Math.round(Math.min(cao * 1.6, Math.max(cao, cao * Math.sqrt(W / W0))));
const buocDep = (max, n = 4) => {
  if (!(max > 0)) return 1;
  const tho = max / n, mu = 10 ** Math.floor(Math.log10(tho)), r = tho / mu;
  return (r <= 1 ? 1 : r <= 2 ? 2 : r <= 2.5 ? 2.5 : r <= 5 ? 5 : 10) * mu;
};

export function ChuGiai({ ds }) {
  return (
    <div className="ptb-cg">
      {ds.filter(Boolean).map((s) => (
        <span key={s.ten}><i style={{ background: s.mau, ...(s.net === 'dut' ? { height: 0, borderTop: `2px dashed ${s.mau}`, background: 'none' } : {}) }} />{s.ten}</span>))}
    </div>
  );
}

function useRe(n, trai, phai, W) {
  const ref = useRef(null);
  const [i, setI] = useState(null);
  const di = (e) => {
    const r = ref.current?.getBoundingClientRect(); if (!r || n < 1) return;
    const x = ((e.clientX - r.left) / r.width) * W;
    const k = n === 1 ? 0 : Math.round(((x - trai) / (phai - trai)) * (n - 1));
    setI(Math.max(0, Math.min(n - 1, k)));
  };
  return { ref, i, di, roi: () => setI(null) };
}

// dong: [{ ten, mau, gt: [số | null], net: 'dut'|undefined, day: 2 }] · moc: [{ gt, ten, mau }]
export function BdDuong({ nhan, dong, moc = [], cao: caoGoc = 230, fmtY = (v) => fmt(v), nhanX = (s) => s, tu0 = true, chuGiai = true }) {
  const khung = useRef(null);
  const W = useRong(khung), cao = caoThat(caoGoc, W);
  const trai = 56, phai = W - 16, tren = 14, duoi = cao - 28;
  const n = nhan.length;
  const tat = dong.flatMap((d) => d.gt).concat(moc.map((m) => m.gt)).filter((v) => v != null && isFinite(v));
  const maxV = Math.max(1, ...tat), minV = tu0 ? 0 : Math.min(...tat);
  const b = buocDep(maxV - minV), tranT = Math.ceil(maxV / b) * b, tranD = tu0 ? 0 : Math.floor(minV / b) * b;
  const X = (k) => (n <= 1 ? (trai + phai) / 2 : trai + (k * (phai - trai)) / (n - 1));
  const Y = (v) => duoi - ((v - tranD) / (tranT - tranD || 1)) * (duoi - tren);
  const ticks = []; for (let v = tranD; v <= tranT + 1e-9; v += b) ticks.push(v);
  const buocNhan = Math.max(1, Math.ceil(n / Math.max(4, Math.floor(W / 64))));
  const re = useRe(n, trai, phai, W);
  return (
    <div className="ptb">
      {chuGiai && <ChuGiai ds={[...dong, ...moc.map((m) => ({ ten: m.ten, mau: m.mau || '#8C9BAB', net: 'dut' }))]} />}
      <div className="ptb-khung" ref={khung}>
        <svg ref={re.ref} viewBox={`0 0 ${W} ${cao}`} role="img" onMouseMove={re.di} onMouseLeave={re.roi}>
          {ticks.map((v) => <g key={v}><line x1={trai} x2={phai} y1={Y(v)} y2={Y(v)} stroke={v === tranD ? '#C9CFD6' : '#EEF0F2'} />
            <text x={trai - 8} y={Y(v) + 4} textAnchor="end" className="ptb-tk">{fmtY(v)}</text></g>)}
          {nhan.map((s, k) => (k % buocNhan === (n - 1) % buocNhan) && <text key={k} x={X(k)} y={cao - 8} textAnchor="middle" className="ptb-tk">{nhanX(s)}</text>)}
          {moc.map((m) => <g key={m.ten}><line x1={trai} x2={phai} y1={Y(m.gt)} y2={Y(m.gt)} stroke={m.mau || '#8C9BAB'} strokeDasharray="4 4" />
            <text x={phai} y={Y(m.gt) - 5} textAnchor="end" className="ptb-tk">{m.ten}</text></g>)}
          {dong.map((d) => {
            const pts = d.gt.map((v, k) => (v == null ? null : [X(k), Y(v)]));
            let p = ''; pts.forEach((q, k) => { if (q) p += (k && pts[k - 1] ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1); });
            return <path key={d.ten} d={p} fill="none" stroke={d.mau} strokeWidth={d.day || 2} strokeDasharray={d.net === 'dut' ? '5 4' : undefined} strokeLinejoin="round" strokeLinecap="round" />;
          })}
          {re.i != null && <g>
            <line x1={X(re.i)} x2={X(re.i)} y1={tren} y2={duoi} stroke="#C9CFD6" />
            {dong.map((d) => d.gt[re.i] != null && <circle key={d.ten} cx={X(re.i)} cy={Y(d.gt[re.i])} r="4" fill={d.mau} stroke="#fff" strokeWidth="1.5" />)}
          </g>}
        </svg>
        {re.i != null && (
          <div className="ptb-tt" style={{ left: `${(X(re.i) / W) * 100}%` }}>
            <b>{nhanX(nhan[re.i], true)}</b>
            {dong.map((d) => <span key={d.ten}><i style={{ background: d.mau }} />{d.ten}: <b>{d.gt[re.i] == null ? '—' : fmtY(d.gt[re.i], true)}</b></span>)}
          </div>)}
      </div>
    </div>
  );
}

// chong: [{ ten, mau, gt: [số] }] · nhom=true: cột đứng cạnh nhau thay vì chồng
export function BdCot({ nhan, chong, cao: caoGoc = 230, fmtY = (v) => fmt(v), nhanX = (s) => s, nhom = false, moc = [], chuGiai = true, onBam }) {
  const khung = useRef(null);
  const W = useRong(khung), cao = caoThat(caoGoc, W);
  const trai = 56, phai = W - 16, tren = 14, duoi = cao - 28;
  const n = nhan.length;
  const tong = nhan.map((_, k) => (nhom ? Math.max(...chong.map((c) => c.gt[k] || 0)) : chong.reduce((s, c) => s + (c.gt[k] || 0), 0)));
  const maxV = Math.max(1, ...tong, ...moc.map((m) => m.gt));
  const b = buocDep(maxV), tran = Math.ceil(maxV / b) * b;
  const o = (phai - trai) / Math.max(1, n), bw = Math.max(3, Math.min(nhom ? 30 : 64, o * (nhom ? 0.8 / chong.length : 0.66)));   // 3.242.3: cột không quá to trên màn rộng
  const X = (k) => trai + o * k + o / 2;
  const Y = (v) => duoi - (v / tran) * (duoi - tren);
  const ticks = []; for (let v = 0; v <= tran + 1e-9; v += b) ticks.push(v);
  const buocNhan = Math.max(1, Math.ceil(n / Math.max(4, Math.floor(W / 56))));
  const re = useRe(n, trai + o / 2, phai - o / 2, W);
  return (
    <div className="ptb">
      {chuGiai && chong.length > 1 && <ChuGiai ds={chong} />}
      <div className="ptb-khung" ref={khung}>
        <svg ref={re.ref} viewBox={`0 0 ${W} ${cao}`} role="img" onMouseMove={re.di} onMouseLeave={re.roi} onClick={() => onBam && re.i != null && onBam(re.i)} style={onBam ? { cursor: 'pointer' } : undefined}>
          {ticks.map((v) => <g key={v}><line x1={trai} x2={phai} y1={Y(v)} y2={Y(v)} stroke={v === 0 ? '#C9CFD6' : '#EEF0F2'} />
            <text x={trai - 8} y={Y(v) + 4} textAnchor="end" className="ptb-tk">{fmtY(v)}</text></g>)}
          {nhan.map((s, k) => {
            let y0 = duoi;
            return <g key={k} opacity={re.i == null || re.i === k ? 1 : 0.55}>
              {chong.map((c, j) => {
                const v = c.gt[k] || 0; if (v <= 0) return null;
                if (nhom) return <rect key={c.ten} x={X(k) - (bw * chong.length) / 2 + j * bw} y={Y(v)} width={bw - 1} height={duoi - Y(v)} rx="2" fill={c.mau} />;
                const h = duoi - Y(v); y0 -= h;
                return <rect key={c.ten} x={X(k) - bw / 2} y={y0} width={bw} height={Math.max(0, h - 1)} rx="2" fill={c.mau} />;
              })}
              {(k % buocNhan === (n - 1) % buocNhan) && <text x={X(k)} y={cao - 8} textAnchor="middle" className="ptb-tk">{nhanX(s)}</text>}
            </g>;
          })}
          {moc.map((m) => <g key={m.ten}><line x1={trai} x2={phai} y1={Y(m.gt)} y2={Y(m.gt)} stroke={m.mau || '#8C9BAB'} strokeDasharray="4 4" />
            <text x={phai} y={Y(m.gt) - 5} textAnchor="end" className="ptb-tk">{m.ten}</text></g>)}
        </svg>
        {re.i != null && (
          <div className="ptb-tt" style={{ left: `${(X(re.i) / W) * 100}%` }}>
            <b>{nhanX(nhan[re.i], true)}</b>
            {chong.map((c) => <span key={c.ten}><i style={{ background: c.mau }} />{c.ten}: <b>{fmtY(c.gt[re.i] || 0, true)}</b></span>)}
            {!nhom && chong.length > 1 && <span className="tong">Tổng: <b>{fmtY(tong[re.i], true)}</b></span>}
          </div>)}
      </div>
    </div>
  );
}

// hang: nhãn dòng · cot: nhãn cột · gt[h][c] · thang: 'mot' (0→max) | 'hai' (âm đỏ, dương xanh quanh 0) · fmtO: hiện số trong ô
export function BdNhiet({ hang, cot, gt, thang = 'mot', fmtO = (v) => fmt(v), mau = '30,95,99', onBam, chuThich }) {
  const tat = useMemo(() => gt.flat().filter((v) => v != null && isFinite(v)), [gt]);
  const maxA = Math.max(1e-9, ...tat.map((v) => Math.abs(v)));
  const nen = (v) => {
    if (v == null || !isFinite(v)) return 'transparent';
    if (thang === 'hai') return v >= 0 ? `rgba(47,179,107,${0.08 + 0.5 * Math.min(1, v / maxA)})` : `rgba(229,72,77,${0.08 + 0.5 * Math.min(1, -v / maxA)})`;
    return `rgba(${mau},${0.05 + 0.75 * Math.min(1, v / maxA)})`;
  };
  return (
    <div className="ptb-nhiet">
      <table>
        <thead><tr><th />{cot.map((c) => <th key={c}>{c}</th>)}</tr></thead>
        <tbody>{hang.map((h, i) => (
          <tr key={h + i}><th>{h}</th>
            {cot.map((c, j) => { const v = gt[i]?.[j]; return (
              <td key={c} style={{ background: nen(v), color: thang === 'mot' && v / maxA > 0.6 ? '#fff' : undefined, cursor: onBam ? 'pointer' : undefined }}
                title={`${h} · ${c}: ${v == null ? '—' : fmtO(v)}`} onClick={() => onBam && onBam(i, j)}>{v == null ? '' : fmtO(v)}</td>); })}
          </tr>))}</tbody>
      </table>
      {chuThich && <div className="ptb-ct">{chuThich}</div>}
    </div>
  );
}
