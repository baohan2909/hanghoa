// NEW - 3.240.x: biểu đồ riêng thẻ Doanh thu / Tổng quan (SVG tay, không thư viện)
//   BdNgayKhung — nhiều khung xếp chồng chung trục ngày (Doanh thu · Số đơn · Giá trị TB/hóa đơn), đường TB tháng 11,
//                 mốc ngày triển khai Sale, cột dự kiến (nếu có), rê chuột xem số cả ngày
//   BdDongGop   — thanh ngang đóng góp từng cửa hàng (dương xanh / âm đỏ), bấm chọn cửa hàng
//   ThanhTyLe   — thanh 100% (phân bố đơn theo mức giá trị, cơ cấu nhóm hàng)
import { useRef, useState } from 'react';
import { fmt, ddmm, thuCua } from '../chung.js';
import { MAU_MUC, MUC_GT, useRong } from './tienIch.js';

const buocDep = (max, n = 3) => {
  if (!(max > 0)) return 1;
  const tho = max / n, mu = 10 ** Math.floor(Math.log10(tho)), r = tho / mu;
  return (r <= 1 ? 1 : r <= 2 ? 2 : r <= 2.5 ? 2.5 : r <= 5 ? 5 : 10) * mu;
};

// ngay: [iso] · soThat: số ngày thật (phần sau là dự kiến) · tkTu: iso mốc triển khai
// khung: [{ ten, gt: [số|null], kieu: 'cot'|'duong', mau, cao, moc: { gt, ten }, fmtY, fmtTT }]
export function BdNgayKhung({ ngay, khung, soThat, tkTu, tenMocTk = 'Triển khai Sale' }) {
  const ref = useRef(null);
  const [vo, rong] = useRong();
  const W = Math.max(560, rong || 760);          // vẽ theo đúng bề rộng khung → chữ không bị phóng / co
  const [i, setI] = useState(null);
  const n = ngay.length, nThat = soThat ?? n;
  const trai = 58, phai = W - 14, tren = 22, khe = 14, duoiNhan = n <= 16 ? 30 : 20;
  const o = (phai - trai) / Math.max(1, n);
  const X = (k) => trai + o * k + o / 2;
  const bw = Math.max(2, Math.min(34, o * 0.62));
  let y0 = tren;
  const ks = khung.map((kh) => {
    const vals = kh.gt.filter((v) => v != null && isFinite(v)).concat(kh.moc?.gt != null ? [kh.moc.gt] : []);
    const max = Math.max(1e-9, ...vals);
    const b = buocDep(max), tran = Math.ceil(max / b) * b || 1;
    const top = y0, day = y0 + kh.cao;
    y0 = day + khe;
    const Y = (v) => day - (Math.max(0, v) / tran) * (kh.cao - 6);
    const ticks = []; for (let v = 0; v <= tran + 1e-9; v += b) ticks.push(v);
    return { ...kh, top, day, Y, ticks };
  });
  const cao = y0 - khe + duoiNhan;
  const buocNhan = Math.max(1, Math.ceil(n / 12));
  const iTk = tkTu ? ngay.indexOf(tkTu) : -1;
  const di = (e) => {
    const r = ref.current?.getBoundingClientRect(); if (!r || n < 1) return;
    const x = ((e.clientX - r.left) / r.width) * W;
    setI(Math.max(0, Math.min(n - 1, Math.floor((x - trai) / o))));
  };
  const viTri = i == null ? 50 : (X(i) / W) * 100;
  return (
    <div className="ptb ptdt-bdn" ref={vo}>
      <div className="ptb-khung">
        <svg ref={ref} viewBox={`0 0 ${W} ${cao}`} role="img" onMouseMove={di} onMouseLeave={() => setI(null)}>
          {/* nền cuối tuần (Chủ nhật) */}
          {ngay.map((d, k) => thuCua(d) === 'CN' && <rect key={'cn' + k} x={X(k) - o / 2} y={tren - 4} width={o} height={y0 - khe - tren + 8} fill="#F6F5F1" />)}
          {ks.map((kh) => (
            <g key={kh.ten}>
              {kh.ticks.map((v) => <g key={v}>
                <line x1={trai} x2={phai} y1={kh.Y(v)} y2={kh.Y(v)} stroke={v === 0 ? '#C9CFD6' : '#EEF0F2'} />
                {v > 0 && <text x={trai - 8} y={kh.Y(v) + 4} textAnchor="end" className="ptb-tk">{kh.fmtY(v)}</text>}
              </g>)}
              <text x={trai + 4} y={kh.top + 2} className="ptdt-bdn-ten">{kh.ten}</text>
              {kh.kieu === 'cot' && kh.gt.map((v, k) => (v == null || v <= 0 ? null
                : <rect key={k} x={X(k) - bw / 2} y={kh.Y(v)} width={bw} height={Math.max(0, kh.day - kh.Y(v))} rx="2"
                    fill={kh.mau} opacity={k >= nThat ? 0.28 : i == null || i === k ? 1 : 0.6}
                    stroke={k >= nThat ? kh.mau : 'none'} strokeDasharray={k >= nThat ? '3 2' : undefined} />))}
              {kh.kieu === 'duong' && (() => {
                let p = ''; kh.gt.forEach((v, k) => { if (v == null || k >= nThat) return; p += (p && kh.gt[k - 1] != null ? 'L' : 'M') + X(k).toFixed(1) + ' ' + kh.Y(v).toFixed(1); });
                return <g>
                  <path d={p} fill="none" stroke={kh.mau} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
                  {n <= 31 && kh.gt.map((v, k) => v != null && k < nThat && <circle key={k} cx={X(k)} cy={kh.Y(v)} r={i === k ? 4 : 2.5} fill={kh.mau} stroke="#fff" strokeWidth="1" />)}
                </g>;
              })()}
              {kh.moc?.gt != null && <g>
                <line x1={trai} x2={phai} y1={kh.Y(kh.moc.gt)} y2={kh.Y(kh.moc.gt)} stroke="#CBA45A" strokeWidth="1.5" strokeDasharray="5 4" />
                <rect x={phai - 8 - kh.moc.ten.length * 5.6} y={kh.Y(kh.moc.gt) - 15} width={kh.moc.ten.length * 5.6 + 8} height={13} rx="3" fill="#fff" opacity=".92" />
                <text x={phai - 4} y={kh.Y(kh.moc.gt) - 5} textAnchor="end" className="ptdt-bdn-moc">{kh.moc.ten}</text>
              </g>}
            </g>))}
          {iTk >= 0 && <g>
            <line x1={X(iTk) - o / 2} x2={X(iTk) - o / 2} y1={tren - 8} y2={y0 - khe} stroke="#1E5F63" strokeWidth="1.5" strokeDasharray="4 3" />
            <text x={X(iTk) - o / 2 + 4} y={tren - 10} className="ptdt-bdn-tk">{tenMocTk} {ddmm(tkTu)}</text>
          </g>}
          {nThat < n && <g>
            <line x1={X(nThat) - o / 2} x2={X(nThat) - o / 2} y1={tren - 8} y2={y0 - khe} stroke="#8C9BAB" strokeDasharray="2 3" />
            <text x={X(nThat) - o / 2 + 4} y={tren - 10} className="ptdt-bdn-tk xam">Dự kiến</text>
          </g>}
          {ngay.map((d, k) => (k % buocNhan === (n - 1) % buocNhan) && <g key={'x' + k}>
            <text x={X(k)} y={y0 - khe + 14} textAnchor="middle" className="ptb-tk">{ddmm(d)}</text>
            {n <= 16 && <text x={X(k)} y={y0 - khe + 26} textAnchor="middle" className="ptb-tk ptdt-bdn-thu">{thuCua(d)}</text>}
          </g>)}
          {i != null && <rect x={X(i) - o / 2} y={tren - 4} width={o} height={y0 - khe - tren + 8} fill="rgba(30,95,99,.06)" pointerEvents="none" />}
        </svg>
        {i != null && (
          <div className="ptb-tt" style={{ left: `${viTri}%`, transform: viTri < 18 ? 'translateX(-10%)' : viTri > 82 ? 'translateX(-90%)' : 'translateX(-50%)' }}>
            <b>{thuCua(ngay[i])} {ddmm(ngay[i])}{i >= nThat ? ' · dự kiến' : ''}</b>
            {ks.map((kh) => <span key={kh.ten}><i style={{ background: kh.mau }} />{kh.ten}: <b>{kh.gt[i] == null ? '—' : kh.fmtTT(kh.gt[i])}</b></span>)}
          </div>)}
      </div>
    </div>
  );
}

// ds: [{ ma, ten, gt, phu }] (gt đ/ngày; ma '__giua' = dòng ngăn "… ẩn ở giữa") · onBam(ma) · nhanTren: tên nằm trên thanh
export function BdDongGop({ ds, fmtGt, onBam, nhanTren = false }) {
  const El = onBam ? 'button' : 'div';
  const max = Math.max(1, ...ds.map((d) => Math.abs(d.gt || 0)));
  return (
    <div className={'ptdt-dg' + (nhanTren ? ' tren' : '')}>
      {ds.map((d) => {
        if (d.ma === '__giua') return <div key={d.ma} className="ptdt-dg-giua">{d.ten}</div>;
        const w = (Math.abs(d.gt || 0) / max) * 50;
        const am = (d.gt || 0) < 0;
        return (
          <El key={d.ma} type={onBam ? 'button' : undefined} className={'ptdt-dg-hang' + (onBam ? ' bam' : '')} onClick={onBam ? () => onBam(d.ma) : undefined} title={d.phu ? `${d.ten} — ${d.phu}` : d.ten}>
            <span className="ptdt-dg-ten">{d.ten}</span>
            <span className="ptdt-dg-truc">
              <i className={am ? 'am' : 'duong'} style={am ? { right: '50%', width: w + '%' } : { left: '50%', width: w + '%' }} />
            </span>
            <span className={'ptdt-dg-so ' + (am ? 'am' : 'duong')}>{fmtGt(d.gt)}</span>
          </El>);
      })}
    </div>
  );
}

// hang: [{ ten, pt: [số %] }] · mau / nhan: màu và tên từng phần
export function ThanhTyLe({ hang, mau = MAU_MUC, nhan = MUC_GT, chuToi = (k) => k >= 2 }) {
  return (
    <div className="ptdt-tm">
      {hang.map((h) => (
        <div key={h.ten} className="ptdt-tm-hang">
          <span className="ptdt-tm-ten">{h.ten}</span>
          <div className="ptdt-tm-thanh">
            {(h.pt || []).map((v, k) => (v > 0 && <i key={k} style={{ width: v + '%', background: mau[k], color: chuToi(k) ? '#fff' : '#14213A' }} title={`${nhan[k]}: ${fmt(v, 1)}%`}>
              {v >= 7 ? fmt(v, 0) + '%' : ''}</i>))}
          </div>
        </div>))}
      <div className="ptb-cg">{nhan.map((t, k) => <span key={t}><i style={{ background: mau[k] }} />{t}</span>)}</div>
    </div>
  );
}
