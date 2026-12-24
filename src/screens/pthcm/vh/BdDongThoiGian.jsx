// NEW - Phân tích khu vực · thẻ VẬN HÀNH — biểu đồ DÒNG THỜI GIAN đặt cạnh DOANH THU NGÀY của 1 cửa hàng
// Trên: cột doanh thu ngày chồng 4 phần (Mũ bảo hiểm chính / sale, Nón vải chính / sale) + đường TB 4 tuần cùng thứ.
// Dưới: các làn sự việc cùng trục ngày (sự vụ, phiếu 247, tín hiệu AI, đơn đề nghị, nhận hàng, mã bán chạy hết, giờ công, điểm sức khỏe).
import { useEffect, useMemo, useRef, useState } from 'react';
import { MAU, fmt, trieu, tienNgan, ddmm, thuCua, n0 } from '../chung.js';
import { LOAI_SK, MUC, mucCua, ngayCua } from './chung.js';

const TRAI = 112, TREN = 12, DAY_BAR = 150, LAN0 = 166, LAN_H = 21;
const LAN = [
  ['SV', 'Sự vụ'], ['HT', 'Phiếu 247'], ['AI', 'Tín hiệu AI'], ['DN', 'Đơn đề nghị'], ['NH', 'Nhận hàng'],
  ['HET', 'Mã bán chạy hết'], ['GC', 'Giờ công'], ['DIEM', 'Điểm sức khỏe'],
];
const PHAN = [['Mũ bảo hiểm chính', MAU.bhC], ['Mũ bảo hiểm sale', MAU.bhS], ['Nón vải chính', MAU.nvC], ['Nón vải sale', MAU.nvS]];
const buoc = (max) => { const t = max / 4, m = 10 ** Math.floor(Math.log10(t || 1)), r = t / m; return (r <= 1 ? 1 : r <= 2 ? 2 : r <= 2.5 ? 2.5 : r <= 5 ? 5 : 10) * m; };

export default function BdDongThoiGian({ ngay, ch, suKien, chonNgay, setChonNgay }) {
  const ref = useRef(null);
  const khung = useRef(null);
  const [re, setRe] = useState(null);
  // vẽ theo đúng bề rộng khung để chữ giữ cỡ thật (không phóng to theo màn hình)
  const [W, setW] = useState(900);
  useEffect(() => {
    const el = khung.current; if (!el) return undefined;
    const doi = () => setW(Math.max(620, Math.round(el.clientWidth)));
    doi();
    const ro = new ResizeObserver(doi); ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const PHAI = W - 8;
  const n = ngay.length;
  const o = (PHAI - TRAI) / Math.max(1, n);
  const X = (k) => TRAI + o * k + o / 2;
  const H = LAN0 + LAN.length * LAN_H + 22;

  const dem = useMemo(() => {
    const idx = Object.fromEntries(ngay.map((d, i) => [d, i]));
    const z = () => ngay.map(() => 0);
    const c = { SV: z(), HT: z(), AI: z(), DN: z(), NH: z() };
    (suKien || []).forEach((e) => {
      if (e.huy) return;
      const k = idx[ngayCua(e.luc)];
      if (e.k === 'SV' || e.k === 'HT' || e.k === 'AI') { if (k != null) c[e.k][k]++; return; }
      if (e.k === 'DN' && k != null) c.DN[k]++;
      if (e.k !== 'DI' && e.nk) { const j = idx[ngayCua(e.nk)]; if (j != null) c.NH[j]++; }
    });
    return c;
  }, [ngay, suKien]);

  const dt = (ch?.dt || []).map((a) => (a || []).slice(0, 4).map(n0));
  const tong = dt.map((a) => a.reduce((s, v) => s + v, 0));
  const tb4 = (ch?.tb4 || []).map((v) => (v == null ? null : n0(v)));
  const maxV = Math.max(1, ...tong, ...tb4.filter((v) => v != null));
  const b = buoc(maxV), tran = Math.ceil(maxV / b) * b;
  const Y = (v) => DAY_BAR - (v / tran) * (DAY_BAR - TREN);
  const ticks = []; for (let v = 0; v <= tran + 1e-9; v += b) ticks.push(v);
  const het = (ch?.het || []).map(n0), maxHet = Math.max(1, ...het);
  const gc = (ch?.gc || []).map((v) => (v == null ? null : n0(v))), maxGc = Math.max(1, ...gc.filter((v) => v != null));
  const diem = ch?.diem || [];
  const bw = Math.max(3, o * 0.62);
  const nhieu = n > 21;
  const buocNhan = Math.max(1, Math.ceil(n / 15));

  let duongTb = '';
  tb4.forEach((v, k) => { if (v != null) duongTb += (duongTb && tb4[k - 1] != null ? 'L' : 'M') + X(k).toFixed(1) + ' ' + Y(v).toFixed(1); });

  const di = (e) => {
    const r = ref.current?.getBoundingClientRect(); if (!r) return;
    const x = ((e.clientX - r.left) / r.width) * W;
    if (x < TRAI) { setRe(null); return; }
    setRe(Math.max(0, Math.min(n - 1, Math.floor((x - TRAI) / o))));
  };
  const kChon = chonNgay ? ngay.indexOf(chonNgay) : -1;
  const kRe = re;

  return (
    <div className="ptvh-dtg">
      <div className="ptb-cg">
        {PHAN.map(([t, m]) => <span key={t}><i style={{ background: m }} />{t}</span>)}
        <span><i style={{ height: 0, borderTop: `2px dashed ${MAU.vang}`, background: 'none' }} />TB 4 tuần cùng thứ</span>
        <span className="ptvh-cg-goi">Bấm vào một ngày để lọc dòng thời gian bên dưới</span>
      </div>
      <div className="ptvh-dtg-cuon" ref={khung}>
        <div className="ptb-khung ptvh-dtg-khung">
          <svg ref={ref} viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img" aria-label="Dòng thời gian sự việc cạnh doanh thu ngày"
            onMouseMove={di} onMouseLeave={() => setRe(null)}
            onClick={() => { if (kRe != null) setChonNgay(ngay[kRe] === chonNgay ? '' : ngay[kRe]); }} style={{ cursor: 'pointer' }}>
            {/* nền làn */}
            {LAN.map(([k, t], i) => (
              <g key={k}>
                <rect x={TRAI} y={LAN0 + i * LAN_H} width={PHAI - TRAI} height={LAN_H} fill={i % 2 ? '#FFFFFF' : '#FAF9F6'} />
                <text x={TRAI - 8} y={LAN0 + i * LAN_H + LAN_H / 2 + 3.5} textAnchor="end" className="ptvh-dtg-lan">{t}</text>
              </g>))}
            {/* cột đang chọn / đang rê */}
            {kChon >= 0 && <rect x={TRAI + o * kChon} y={TREN - 6} width={o} height={LAN0 + LAN.length * LAN_H - TREN + 6} fill="rgba(30,95,99,.08)" stroke="#1E5F63" strokeWidth="1" rx="3" />}
            {kRe != null && kRe !== kChon && <rect x={TRAI + o * kRe} y={TREN - 6} width={o} height={LAN0 + LAN.length * LAN_H - TREN + 6} fill="rgba(63,182,168,.07)" rx="3" />}
            {/* trục doanh thu */}
            {ticks.map((v) => <g key={v}><line x1={TRAI} x2={PHAI} y1={Y(v)} y2={Y(v)} stroke={v === 0 ? '#C9CFD6' : '#EEF0F2'} />
              <text x={TRAI - 8} y={Y(v) + 4} textAnchor="end" className="ptb-tk">{v === 0 ? '0' : fmt(v / 1e6, v / 1e6 < 10 ? 1 : 0) + ' tr'}</text></g>)}
            {dt.map((a, k) => {
              let y0 = DAY_BAR;
              return <g key={k}>{a.map((v, j) => {
                if (v <= 0) return null;
                const h = DAY_BAR - Y(v); y0 -= h;
                return <rect key={j} x={X(k) - bw / 2} y={y0} width={bw} height={Math.max(0, h - 0.8)} rx="1.5" fill={PHAN[j][1]} />;
              })}</g>;
            })}
            {duongTb && <path d={duongTb} fill="none" stroke={MAU.vang} strokeWidth="1.8" strokeDasharray="5 4" />}
            {/* làn đếm sự việc */}
            {['SV', 'HT', 'AI', 'DN', 'NH'].map((lk, li) => dem[lk].map((c, k) => {
              if (!c) return null;
              const mau = lk === 'NH' ? LOAI_SK.CH.mau : LOAI_SK[lk].mau;
              const r = Math.min(8.5, 4.5 + c * 1.2), cy = LAN0 + li * LAN_H + LAN_H / 2;
              return <g key={lk + k}><circle cx={X(k)} cy={cy} r={r} fill={mau} />
                {c > 1 && <text x={X(k)} y={cy + 3.2} textAnchor="middle" className="ptvh-dtg-so">{c}</text>}</g>;
            }))}
            {/* mã bán chạy hết */}
            {het.map((c, k) => c > 0 && (
              <g key={'h' + k}>
                <rect x={TRAI + o * k + 1} y={LAN0 + 5 * LAN_H + 2} width={o - 2} height={LAN_H - 4} rx="3" fill={`rgba(214,0,108,${0.12 + 0.6 * Math.min(1, c / maxHet)})`} />
                {!nhieu && <text x={X(k)} y={LAN0 + 5 * LAN_H + LAN_H / 2 + 3.5} textAnchor="middle" className="ptvh-dtg-o" fill={c / maxHet > 0.55 ? '#fff' : '#8A0046'}>{c}</text>}
              </g>))}
            {/* giờ công */}
            {gc.map((v, k) => v != null && v > 0 && (
              <g key={'g' + k}>
                <rect x={TRAI + o * k + 1} y={LAN0 + 6 * LAN_H + 2} width={o - 2} height={LAN_H - 4} rx="3" fill={`rgba(30,95,99,${0.1 + 0.55 * Math.min(1, v / maxGc)})`} />
                {!nhieu && <text x={X(k)} y={LAN0 + 6 * LAN_H + LAN_H / 2 + 3.5} textAnchor="middle" className="ptvh-dtg-o" fill={v / maxGc > 0.6 ? '#fff' : '#14213A'}>{Math.round(v)}</text>}
              </g>))}
            {/* điểm sức khỏe */}
            {diem.map((v, k) => v != null && (
              <g key={'d' + k}>
                <rect x={TRAI + o * k + 1} y={LAN0 + 7 * LAN_H + 2} width={o - 2} height={LAN_H - 4} rx="3" fill={MUC[mucCua(v)].nen} stroke={MUC[mucCua(v)].mau} strokeWidth=".8" />
                {!nhieu && <text x={X(k)} y={LAN0 + 7 * LAN_H + LAN_H / 2 + 3.5} textAnchor="middle" className="ptvh-dtg-o" fill={MUC[mucCua(v)].chu}>{Math.round(v)}</text>}
              </g>))}
            {/* nhãn ngày */}
            {ngay.map((d, k) => (k % buocNhan === (n - 1) % buocNhan) && (
              <text key={d} x={X(k)} y={H - 6} textAnchor="middle" className={`ptb-tk${d === chonNgay ? ' ptvh-dtg-chon' : ''}`}>{ddmm(d)}</text>))}
          </svg>
          {kRe != null && (
            <div className="ptb-tt ptvh-dtg-tt" style={{ left: `${Math.min(84, Math.max(16, (X(kRe) / W) * 100))}%` }}>
              <b>{thuCua(ngay[kRe])}, {ddmm(ngay[kRe])}</b>
              <span>Doanh thu: <b>{trieu(tong[kRe], 1)} tr</b>{tb4[kRe] != null && <> · TB 4 tuần cùng thứ {trieu(tb4[kRe], 1)} tr</>}</span>
              {PHAN.map(([t, m], j) => dt[kRe]?.[j] > 0 && <span key={t}><i style={{ background: m }} />{t}: <b>{tienNgan(dt[kRe][j])}</b></span>)}
              {n0(ch?.dt?.[kRe]?.[4]) > 0 && <span>Phụ kiện (tính riêng): <b>{tienNgan(ch.dt[kRe][4])}</b></span>}
              <span className="tong">Sự vụ {dem.SV[kRe]} · Phiếu 247 {dem.HT[kRe]} · Tín hiệu AI {dem.AI[kRe]}</span>
              <span>Đơn đề nghị {dem.DN[kRe]} · Nhận hàng {dem.NH[kRe]} phiếu · Mã bán chạy hết {het[kRe] || 0}</span>
              {gc[kRe] != null && <span>Giờ công {fmt(gc[kRe], 1)} giờ · {ch?.nv?.[kRe] ?? '—'} nhân viên</span>}
              {diem[kRe] != null && <span>Điểm sức khỏe: <b>{fmt(diem[kRe], 1)}</b></span>}
            </div>)}
        </div>
      </div>
    </div>
  );
}
