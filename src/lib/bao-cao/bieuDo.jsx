// NEW - 3.175.0: BIỂU ĐỒ DÙNG CHUNG — chuyển nguyên vẹn từ TikTokShop.jsx (thẻ Theo dõi ★ / Đội sale) để thẻ So sánh kênh dùng lại.
//   BieuDoDuong: nhiều đường 1 trục, nét 2px, rê chuột hiện đường dóng + bảng số; ≤ 4 đường thì ghi tên cuối đường.
//   chuoi: [{ k, ten, mau, y: [số…], net?: nét đứt }]
import { useEffect, useRef, useState } from 'react';

export const lamTronTren = (v) => { if (v <= 0) return 1; const p = 10 ** Math.floor(Math.log10(v)); const m = v / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p; };

// Biểu đồ đường nhiều ID: 1 trục, nét 2px, rê chuột hiện đường dóng + bảng số từng ID; ≤ 4 ID thì ghi tên ở cuối đường
export function BieuDoDuong({ nhan, chuoi, dinhDang, nhanX, aria = 'Diễn biến theo ngày của các ID đang theo dõi', cao: caoMoi }) {
  const ref = useRef(null);
  const [rong, setRong] = useState(800);
  const [tro, setTro] = useState(null);
  useEffect(() => {
    const el = ref.current; if (!el) return undefined;
    const ro = new ResizeObserver(([e]) => setRong(Math.max(320, Math.floor(e.contentRect.width))));
    ro.observe(el); return () => ro.disconnect();
  }, []);
  const ghiTen = chuoi.length <= 4 && rong >= 560;   // màn hẹp: chỉ dùng chú giải bên dưới
  const cao = caoMoi || 270, le = { t: 14, r: ghiTen ? 128 : 18, b: 28, l: 62 };
  const w = rong - le.l - le.r, h = cao - le.t - le.b, n = nhan.length;
  const max = lamTronTren(Math.max(0, ...chuoi.flatMap((c) => c.y)));
  const x = (i) => le.l + (n <= 1 ? w / 2 : (i * w) / (n - 1));
  const y = (v) => le.t + h - (Math.max(0, v) / max) * h;
  const buoc = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(w / 64))));
  // nhãn cuối đường: xếp theo độ cao rồi đẩy cách nhau ≥ 15px để không chồng
  const nhanCuoi = ghiTen ? chuoi.map((c) => ({ c, yy: y(c.y[n - 1] || 0) })).sort((a, b) => a.yy - b.yy) : [];
  for (let i = 1; i < nhanCuoi.length; i++) if (nhanCuoi[i].yy - nhanCuoi[i - 1].yy < 15) nhanCuoi[i].yy = nhanCuoi[i - 1].yy + 15;
  const chi = tro == null ? null : Math.min(n - 1, Math.max(0, tro));
  const diChuot = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const mx = e.clientX - r.left;
    setTro(n <= 1 ? 0 : Math.round(((mx - le.l) / w) * (n - 1)));
  };
  return (
    <div className="tts-bd" ref={ref}>
      <svg width={rong} height={cao} role="img" aria-label={aria} onMouseMove={diChuot} onMouseLeave={() => setTro(null)}>
        {[0, 0.25, 0.5, 0.75, 1].map((f) => (
          <g key={f}><line x1={le.l} x2={le.l + w} y1={y(f * max)} y2={y(f * max)} className="tts-bd-luoi" />
            <text x={le.l - 8} y={y(f * max) + 4} textAnchor="end" className="tts-bd-truc">{dinhDang(f * max)}</text></g>
        ))}
        {nhan.map((k, i) => (i % buoc === 0 || i === n - 1) && (i === n - 1 || n - 1 - i >= Math.max(1, buoc * 0.8)) && (
          <text key={k} x={x(i)} y={cao - 8} textAnchor="middle" className="tts-bd-truc">{nhanX(k)}</text>
        ))}
        {chi != null && <line x1={x(chi)} x2={x(chi)} y1={le.t} y2={le.t + h} className="tts-bd-dong" />}
        {chuoi.map((c) => (
          <path key={c.k} d={c.y.map((v, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1)).join(' ')}
            fill="none" stroke={c.mau} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" strokeDasharray={c.net ? '6 4' : undefined} />
        ))}
        {n === 1 && chuoi.map((c) => <circle key={c.k} cx={x(0)} cy={y(c.y[0] || 0)} r="4" fill={c.mau} stroke="#fff" strokeWidth="2" />)}
        {chi != null && chuoi.map((c) => <circle key={c.k} cx={x(chi)} cy={y(c.y[chi] || 0)} r="4.5" fill={c.mau} stroke="#fff" strokeWidth="2" />)}
        {nhanCuoi.map(({ c, yy }) => (
          <g key={c.k}><circle cx={le.l + w + 10} cy={yy} r="4" fill={c.mau} />
            <text x={le.l + w + 18} y={yy + 4} className="tts-bd-ten">{c.ten.length > 16 ? c.ten.slice(0, 15) + '…' : c.ten}</text></g>
        ))}
        <rect x={le.l} y={le.t} width={w} height={h} fill="transparent" />
      </svg>
      {chi != null && (
        <div className="tts-bd-hop" style={{ left: Math.min(x(chi) + 12, rong - 230), top: 8 }}>
          <b>{nhanX(nhan[chi], true)}</b>
          {[...chuoi].sort((a, b) => (b.y[chi] || 0) - (a.y[chi] || 0)).map((c) => (
            <div key={c.k}><i style={{ background: c.mau }} /><span>{c.ten}</span><b>{dinhDang(c.y[chi] || 0, true)}</b></div>
          ))}
        </div>
      )}
    </div>
  );
}

