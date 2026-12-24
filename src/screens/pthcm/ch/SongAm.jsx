// NEW - 3.240.x: CÂU HỎI CỬA HÀNG — sóng âm theo âm lượng (AnalyserNode). Không có máy đo (chỉ nhận chữ) -> sóng nhẹ chờ.
import { useEffect, useRef } from 'react';

const SO_COT = 38;

export default function SongAm({ an, dang, cao = 46 }) {
  const ref = useRef(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv || !dang) return undefined;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = cv.clientWidth || 260, h = cao;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    const g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const ls = new Array(SO_COT).fill(0.04);
    const buf = an ? new Uint8Array(an.fftSize) : null;
    const grad = g.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, '#1E5F63'); grad.addColorStop(1, '#3FB6A8');
    let raf = 0, t = 0, dem = 0;
    const ve = () => {
      t += 1;
      if (t % 3 === 0) {
        let muc;
        if (an && buf) {
          an.getByteTimeDomainData(buf);
          let s = 0;
          for (let i = 0; i < buf.length; i++) { const v = (buf[i] - 128) / 128; s += v * v; }
          muc = Math.min(1, Math.sqrt(s / buf.length) * 4.2);
        } else {
          dem += 1;
          muc = 0.12 + 0.08 * Math.sin(dem / 3) + 0.05 * Math.sin(dem / 1.7);
        }
        ls.shift(); ls.push(Math.max(0.04, muc));
      }
      g.clearRect(0, 0, w, h);
      const bc = w / SO_COT, rong = Math.max(2, bc * 0.56);
      g.fillStyle = grad;
      for (let i = 0; i < SO_COT; i++) {
        const v = ls[i];
        const hh = Math.max(3, v * (h - 4));
        const x = i * bc + (bc - rong) / 2, y = (h - hh) / 2;
        const r = Math.min(rong / 2, hh / 2);
        g.globalAlpha = 0.35 + 0.65 * (i / SO_COT);
        g.beginPath();
        if (g.roundRect) g.roundRect(x, y, rong, hh, r); else g.rect(x, y, rong, hh);
        g.fill();
      }
      g.globalAlpha = 1;
      raf = requestAnimationFrame(ve);
    };
    raf = requestAnimationFrame(ve);
    return () => cancelAnimationFrame(raf);
  }, [an, dang, cao]);
  return <canvas ref={ref} className="ptch-song" style={{ height: cao }} aria-hidden="true" />;
}
