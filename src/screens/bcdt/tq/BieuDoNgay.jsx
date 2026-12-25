// NEW - 3.242.x: Tổng quan hệ thống — Diễn biến theo ngày: cột chồng theo 4 kênh + đường mốc trung bình ngày của kỳ so sánh
//   Rê chuột / chạm vào cột → dải số bên dưới hiện từng kênh của ngày đó (mặc định ngày cuối). Kỳ ≥ 21 ngày có thể gộp theo tuần (trung bình ngày của tuần).
import { useMemo, useRef, useState } from 'react';
import { fmt, n0, ddmm, KENH_TEN, KENH_MAU } from '../chung.js';
import { useRong } from '../../pthcm/dt/tienIch.js';
import { TEN, ngh } from '../ten.js';
import { ptSo, ptChu, lopPt, tenSs, thuTV, congNgayIso, KENH_THU_TU } from './chung.js';
import { Seg } from './ui.jsx';

const buocDep = (max, n = 4) => {
  if (!(max > 0)) return 1;
  const tho = max / n, mu = 10 ** Math.floor(Math.log10(tho)), r = tho / mu;
  return (r <= 1 ? 1 : r <= 2 ? 2 : r <= 2.5 ? 2.5 : r <= 5 ? 5 : 10) * mu;
};

// ngay: [[iso, dt CH, DS, ONL_CTY, ONL_CH, đơn CH, DS, ONL_CTY, ONL_CH]] → cột { nhan, tu, den, n, v: [4 kênh] }
function dung(ngay, chiSo, buoc) {
  const lay = (r) => (chiSo === 'don' ? [r[5], r[6], r[7], r[8]] : [r[1], r[2], r[3], r[4]]).map(n0);
  if (buoc !== 'tuan') return ngay.map((r) => ({ tu: r[0], den: r[0], n: 1, v: lay(r) }));
  const nhom = [];
  ngay.forEach((r) => {
    const thu = new Date(r[0] + 'T12:00:00Z').getUTCDay(), dau = congNgayIso(r[0], -((thu + 6) % 7));
    let g = nhom[nhom.length - 1];
    if (!g || g.dau !== dau) { g = { dau, tu: r[0], den: r[0], n: 0, tong: [0, 0, 0, 0] }; nhom.push(g); }
    g.den = r[0]; g.n += 1; lay(r).forEach((x, i) => { g.tong[i] += x; });
  });
  return nhom.map((g) => ({ tu: g.tu, den: g.den, n: g.n, v: g.tong.map((x) => x / g.n) }));
}

export default function BieuDoNgay({ d }) {
  const [chiSo, setChiSo] = useState('dt');
  const [buoc, setBuoc] = useState('ngay');
  const [i, setI] = useState(null);
  const ref = useRef(null);
  const [vo, rong] = useRong();
  const ngay = d.ngay || [];
  const coTuan = ngay.length >= 21;
  const b = coTuan ? buoc : 'ngay';
  const cot = useMemo(() => dung(ngay, chiSo, b), [ngay, chiSo, b]);
  const moc = chiSo === 'don' ? d.tb_ss?.don : d.tb_ss?.dt;
  const fmtV = (v) => (chiSo === 'don' ? fmt(v, 0) : ngh(v));
  const W = Math.max(320, rong || 760), hep = W < 560;
  const cao = hep ? 230 : 270;
  const trai = hep ? 64 : 66, phai = W - 10, tren = 24, duoi = cao - (cot.length <= 16 && !hep ? 34 : 24);
  const n = cot.length;
  const o = (phai - trai) / Math.max(1, n);
  const bw = Math.max(2, Math.min(38, o * 0.68));
  const X = (k) => trai + o * k + o / 2;
  const tongCot = cot.map((c) => c.v.reduce((s, x) => s + x, 0));
  const maxV = Math.max(1, ...tongCot, n0(moc));
  const bb = buocDep(maxV), tran = Math.ceil(maxV / bb) * bb;
  const Y = (v) => duoi - (Math.max(0, v) / tran) * (duoi - tren);
  const ticks = []; for (let v = 0; v <= tran + 1e-9; v += bb) ticks.push(v);
  const buocNhan = Math.max(1, Math.ceil(n / (hep ? 7 : 14)));
  const chon = i == null ? n - 1 : i;
  const di = (e) => {
    const r = ref.current?.getBoundingClientRect(); if (!r || n < 1) return;
    const x = ((e.clientX - r.left) / r.width) * W;
    setI(Math.max(0, Math.min(n - 1, Math.floor((x - trai) / o))));
  };
  const nhanY = (v) => (chiSo === 'don' ? fmt(v) : ngh(v));
  const c = cot[chon];
  const tongChon = c ? c.v.reduce((s, x) => s + x, 0) : 0;
  const tbKyNgay = (() => { const tong = ngay.reduce((s, r) => s + (chiSo === 'don' ? n0(r[5]) + n0(r[6]) + n0(r[7]) + n0(r[8]) : n0(r[1]) + n0(r[2]) + n0(r[3]) + n0(r[4])), 0); return ngay.length ? tong / ngay.length : 0; })();
  const tenMoc = tenSs(d.ky);

  if (!n) return null;
  return (
    <section className="bctq-khoi">
      <div className="bctq-khoi-dau">
        <div><h2>Diễn biến theo {b === 'tuan' ? 'tuần' : 'ngày'}</h2><span>Cột chồng theo kênh{b === 'tuan' ? ' · mỗi cột là trung bình ngày của tuần' : ''} · đường vàng: {tenMoc}</span></div>
        <div className="bctq-khoi-nut">
          <Seg ds={[['dt', TEN.dt], ['don', TEN.don]]} v={chiSo} doi={setChiSo} nhan="Chỉ số" nho />
          {coTuan && <Seg ds={[['ngay', 'Ngày'], ['tuan', 'Tuần']]} v={b} doi={(k) => { setBuoc(k); setI(null); }} nhan="Gộp theo" nho />}
        </div>
      </div>
      <div className="bctq-cg">
        <span>{ngay.length > 1 ? 'Trung bình ngày:' : 'Trong ngày:'}</span>
        {KENH_THU_TU.map((k, j) => {
          const tb = ngay.length ? ngay.reduce((s, r) => s + n0(r[(chiSo === 'don' ? 5 : 1) + j]), 0) / ngay.length : 0;
          return <span key={k}><i style={{ background: KENH_MAU[k] }} />{KENH_TEN[k]} <b>{fmtV(tb)}</b></span>;
        })}
        {moc != null && <span><i className="net" />{tenMoc} <b>{fmtV(moc)}</b></span>}
      </div>
      <div className="bctq-bd" ref={vo}>
        <svg ref={ref} viewBox={`0 0 ${W} ${cao}`} width="100%" role="img" aria-label={`Biểu đồ ${chiSo === 'don' ? 'số đơn' : 'doanh thu'} theo ${b === 'tuan' ? 'tuần' : 'ngày'}`}
          onPointerMove={di} onPointerDown={di} onPointerLeave={(e) => { if (e.pointerType === 'mouse') setI(null); }} style={{ touchAction: 'pan-y' }}>
          {b === 'ngay' && cot.map((x, k) => thuTV(x.tu) === 'CN' && <rect key={'cn' + k} x={X(k) - o / 2} y={tren - 4} width={o} height={duoi - tren + 4} fill="#F6F5F1" />)}
          {ticks.map((v) => <g key={v}>
            <line x1={trai} x2={phai} y1={Y(v)} y2={Y(v)} stroke={v === 0 ? '#C9CFD6' : '#EEF0F2'} />
            <text x={trai - 6} y={Y(v) + 4} textAnchor="end" className="bctq-bd-tk">{nhanY(v)}</text>
          </g>)}
          {cot.map((x, k) => {
            let y0 = duoi;
            return <g key={k} opacity={k === chon || i == null ? 1 : 0.5}>
              {x.v.map((v, j) => {
                if (v <= 0) return null;
                const h = duoi - Y(v); y0 -= h;
                return <rect key={j} x={X(k) - bw / 2} y={y0} width={bw} height={Math.max(0, h - (h > 2 ? 0.8 : 0))} fill={KENH_MAU[KENH_THU_TU[j]]} />;
              })}
            </g>;
          })}
          {i != null && <rect x={X(chon) - o / 2} y={tren - 4} width={o} height={duoi - tren + 4} fill="rgba(30,95,99,.07)" pointerEvents="none" />}
          {moc != null && <g pointerEvents="none">
            <line x1={trai} x2={phai} y1={Y(moc)} y2={Y(moc)} stroke="#CBA45A" strokeWidth="1.8" strokeDasharray="6 4" />
            <text x={phai - 2} y={Y(moc) - 6} textAnchor="end" className="bctq-bd-moc">{hep ? fmtV(moc) : `${tenMoc}: ${fmtV(moc)}`}</text>
          </g>}
          {cot.map((x, k) => (k % buocNhan === (n - 1) % buocNhan) && <g key={'x' + k}>
            <text x={X(k)} y={duoi + 14} textAnchor="middle" className={'bctq-bd-tk' + (k === chon && i != null ? ' on' : '')}>{ddmm(x.tu)}</text>
            {n <= 16 && !hep && b === 'ngay' && <text x={X(k)} y={duoi + 27} textAnchor="middle" className="bctq-bd-tk thu">{thuTV(x.tu)}</text>}
          </g>)}
        </svg>
      </div>
      {c && (
        <div className="bctq-bd-chon" aria-live="polite">
          <div className="bctq-bd-chon-dau">
            <b>{b === 'tuan' ? `Tuần ${ddmm(c.tu)} – ${ddmm(c.den)} (trung bình ngày, ${c.n} ngày)` : `${thuTV(c.tu)} ${ddmm(c.tu)}`}</b>
            <span>Tổng: <b>{fmtV(tongChon)}</b>{moc != null && <> · <span className={'bctq-pt ' + lopPt(ptSo(tongChon, moc))}>{ptChu(ptSo(tongChon, moc))}</span> so {tenMoc}</>}
              {' · '}Trung bình ngày cả kỳ <b>{fmtV(tbKyNgay)}</b></span>
          </div>
          <div className="bctq-bd-chon-ds">
            {KENH_THU_TU.map((k, j) => <span key={k}><i style={{ background: KENH_MAU[k] }} />{KENH_TEN[k]}<b>{fmtV(c.v[j])}</b><small>{tongChon > 0 ? fmt((c.v[j] / tongChon) * 100, 1) + '%' : '—'}</small></span>)}
          </div>
          {i == null && <small className="bctq-bd-goi">Rê chuột hoặc chạm vào một cột để xem số của {b === 'tuan' ? 'tuần' : 'ngày'} đó.</small>}
        </div>)}
    </section>
  );
}
