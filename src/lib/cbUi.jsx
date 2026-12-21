import { useEffect, useState } from 'react';

// NEW - 3.221.0: thành phần dùng chung của Trung tâm cảnh báo (3.219.0) + Phiếu hỗ trợ 247 — tách ra để 2 màn tải riêng không kéo nhau

export const fmt = (n, so = 0) => (n == null || Number.isNaN(Number(n))) ? '—'
  : Number(n).toLocaleString('vi-VN', { minimumFractionDigits: so, maximumFractionDigits: so });
export const TZ = 'Asia/Ho_Chi_Minh';
export const phan = (s, o) => new Intl.DateTimeFormat('vi-VN', { timeZone: TZ, hourCycle: 'h23', ...o }).formatToParts(new Date(s))
  .reduce((a, x) => { a[x.type] = x.value; return a; }, {});
export const dd = (s) => { if (!s) return '—'; const p = phan(s, { day: '2-digit', month: '2-digit', year: 'numeric' }); return `${p.day}/${p.month}/${p.year}`; };
export const gio = (s) => { if (!s) return '—'; const p = phan(s, { hour: '2-digit', minute: '2-digit' }); return `${p.hour}:${p.minute}`; };
export const ddGio = (s) => { if (!s) return '—'; const p = phan(s, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }); return `${p.hour}:${p.minute}:${p.second} · ${p.day}/${p.month}`; };
export const giay = (s) => s == null ? '—' : s < 60 ? fmt(s, s < 10 ? 1 : 0) + ' giây' : s < 3600 ? fmt(s / 60, 1) + ' phút' : fmt(s / 3600, 1) + ' giờ';
export const phutTruoc = (p) => p == null ? '—' : p < 1 ? 'vừa xong' : p < 60 ? fmt(p) + ' phút trước' : p < 1440 ? fmt(p / 60, 1) + ' giờ trước' : fmt(p / 1440, 1) + ' ngày trước';
// Lớp phủ hộp thoại (cùng chuẩn Dashboard: style gắn thẳng vào thẻ)
export function LopPhu({ onClose, rong = 760, tieuDe, phu, children }) {
  useEffect(() => {
    const h = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  }, [onClose]);
  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 3000, background: 'rgba(20,18,14,.55)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: '#fff', borderRadius: 16, width: `min(${rong}px, 96vw)`,
        maxHeight: '88vh', display: 'flex', flexDirection: 'column', overflow: 'hidden', boxShadow: '0 20px 60px rgba(20,33,58,.3)' }}>
        <div className="lp-dau">
          <div><b>{tieuDe}</b>{phu && <div className="lp-phu">{phu}</div>}</div>
          <button className="lp-dong" onClick={onClose} aria-label="Đóng">✕</button>
        </div>
        <div className="lp-cuon">{children}</div>
      </div>
    </div>
  );
}

// Bóng tin nhắn kiểu Telegram để xem trước nội dung
export function BongTin({ ten, noi_dung, luc }) {
  return (
    <div className="cb-tg">
      <div className="cb-tg-ten">{ten}</div>
      <div className="cb-tg-bong">
        <pre>{noi_dung}</pre>
        <span className="cb-tg-gio">{luc ? gio(luc) : ''}</span>
      </div>
    </div>
  );
}

// Biểu đồ đường mini trong thẻ chỉ số
export function DuongMini({ ds, mau = '#3FB6A8' }) {
  const v = (ds || []).map((x) => (x == null ? null : Number(x)));
  const co = v.filter((x) => x != null);
  if (co.length < 2) return <div className="cb-spark cb-spark-trong">Chưa đủ dữ liệu</div>;
  const max = Math.max(...co), min = Math.min(...co), W = 200, H = 40;
  const pts = v.map((x, i) => x == null ? null : [i * (W / (v.length - 1)), H - 4 - ((x - min) / ((max - min) || 1)) * (H - 10)]).filter(Boolean);
  const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  const id = 'g' + mau.replace('#', '');
  return (
    <svg className="cb-spark" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={mau} stopOpacity=".28" /><stop offset="1" stopColor={mau} stopOpacity="0" /></linearGradient></defs>
      <path d={d + ` L${pts[pts.length - 1][0]} ${H} L${pts[0][0]} ${H} Z`} fill={`url(#${id})`} />
      <path d={d} fill="none" stroke={mau} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r="3" fill={mau} className="cb-spark-cham" />
    </svg>
  );
}

// Biểu đồ cột chồng / đường theo ngày — kèm đường trung bình / ngày
export function BieuDo({ ds, cot, duong, tieuDe, donVi }) {
  const [tro, setTro] = useState(null);
  const W = 640, H = 190, PL = 34, PB = 22, PT = 10;
  const n = (ds || []).length;
  if (!n) return null;
  const tong = (x) => cot ? cot.reduce((s, c) => s + (Number(x[c.k]) || 0), 0) : 0;
  const giaTri = ds.flatMap((x) => [cot ? tong(x) : 0, ...(duong || []).map((d) => Number(x[d.k]) || 0)]);
  const max = Math.max(1, ...giaTri) * 1.12;
  const bw = (W - PL) / n;
  const y = (v) => PT + (H - PT - PB) * (1 - v / max);
  const coDL = (d) => ds.filter((x) => x[d.k] != null);
  const tbCot = cot ? ds.reduce((s, x) => s + tong(x), 0) / Math.max(1, ds.filter((x) => tong(x) > 0).length) : null;
  const luoi = [0, .25, .5, .75, 1].map((t) => max * t);
  return (
    <div className="cb-bd">
      <div className="cb-bd-dau">
        <b>{tieuDe}</b>
        <div className="cb-bd-chu">
          {(cot || []).map((c) => <span key={c.k}><i style={{ background: c.mau }} />{c.ten}</span>)}
          {(duong || []).map((d) => <span key={d.k}><i className="cb-bd-gach" style={{ background: d.mau }} />{d.ten}
            <em>TB/ngày {fmt(coDL(d).reduce((s, x) => s + Number(x[d.k]), 0) / Math.max(1, coDL(d).length), 1)}</em></span>)}
          {cot && <span><i className="cb-bd-tb" />TB/ngày <em>{fmt(tbCot, 1)} {donVi}</em></span>}
        </div>
      </div>
      <div className="cb-bd-khung" onMouseLeave={() => setTro(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
          {luoi.map((v, i) => <g key={i}>
            <line x1={PL} x2={W} y1={y(v)} y2={y(v)} className="cb-bd-ke" />
            <text x={PL - 6} y={y(v) + 3} className="cb-bd-nhan" textAnchor="end">{fmt(v)}</text></g>)}
          {cot && ds.map((x, i) => {
            let acc = 0;
            return <g key={i}>{cot.map((c) => {
              const v = Number(x[c.k]) || 0; const y0 = y(acc + v), h = y(acc) - y(acc + v); acc += v;
              return v > 0 ? <rect key={c.k} x={PL + i * bw + bw * .18} width={bw * .64} y={y0} height={Math.max(h, 0)} rx="3"
                fill={c.mau} className="cb-bd-cot" style={{ animationDelay: (i * 18) + 'ms' }} /> : null;
            })}</g>;
          })}
          {cot && tbCot > 0 && <line x1={PL} x2={W} y1={y(tbCot)} y2={y(tbCot)} className="cb-bd-duongtb" />}
          {(duong || []).map((d) => {
            const pts = ds.map((x, i) => x[d.k] == null ? null : [PL + i * bw + bw / 2, y(Number(x[d.k]))]).filter(Boolean);
            if (!pts.length) return null;
            return <g key={d.k}>
              <path d={pts.map((p, i) => (i ? 'L' : 'M') + p[0] + ' ' + p[1]).join(' ')} fill="none" stroke={d.mau} strokeWidth="2.2"
                vectorEffect="non-scaling-stroke" className="cb-bd-ve" />
              {pts.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r="2.6" fill="#fff" stroke={d.mau} strokeWidth="1.8" vectorEffect="non-scaling-stroke" />)}
            </g>;
          })}
          {ds.map((x, i) => (i % Math.ceil(n / 10) === 0 || i === n - 1) &&
            <text key={'t' + i} x={PL + i * bw + bw / 2} y={H - 6} className="cb-bd-nhan" textAnchor="middle">
              {x.ngay.slice(8, 10) + '/' + x.ngay.slice(5, 7)}</text>)}
          {ds.map((x, i) => <rect key={'h' + i} x={PL + i * bw} y={0} width={bw} height={H} fill="transparent" onMouseEnter={() => setTro(i)} />)}
          {tro != null && <line x1={PL + tro * bw + bw / 2} x2={PL + tro * bw + bw / 2} y1={PT} y2={H - PB} className="cb-bd-tro" />}
        </svg>
        {tro != null && (
          <div className="cb-bd-tip" style={{ left: `${Math.min(78, Math.max(8, ((tro + .5) / n) * 100))}%` }}>
            <b>{ds[tro].ngay.split('-').reverse().join('/')}</b>
            {(cot || []).map((c) => <div key={c.k}><i style={{ background: c.mau }} />{c.ten}: <b>{fmt(ds[tro][c.k])}</b></div>)}
            {(duong || []).map((d) => <div key={d.k}><i style={{ background: d.mau }} />{d.ten}: <b>{fmt(ds[tro][d.k])}</b></div>)}
          </div>
        )}
      </div>
    </div>
  );
}

// Nút gạt bật / tắt
export function Gat({ bat, onChange, nho }) {
  return (
    <button type="button" className={'cb-gat' + (bat ? ' on' : '') + (nho ? ' nho' : '')} onClick={() => onChange(!bat)}
      role="switch" aria-checked={bat}><i /></button>
  );
}

