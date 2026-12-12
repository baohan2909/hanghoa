// ============================================================================
// NEW - 3.179.0: BÁO CÁO HÀNG HÓA — phần dùng chung (định dạng, tên, màu, thẻ số, biểu đồ nhỏ)
//   Màu kênh cố định (không tím): TikTok #14213A · Đội sale #1BAF7A · Shopee #E8743B · Website #2A78D6 · Lazada #CBA45A
//   · Fanpage/Zalo #E87BA4 · Cửa hàng #7A6A55 · Kho tổng #8A94A8
// ============================================================================
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { fmt, tien, tyLe } from '../../lib/bao-cao/hangSo.js';
import { Lech } from '../../lib/bao-cao/thanhPhan.jsx';

export { fmt, tien, tyLe, Lech };
export { hinhUrl } from './hinh.js';

export const NG_TEN = { BH: 'Mũ bảo hiểm', NV: 'Nón vải', PK: 'Phụ kiện' };
export const NG_MAU = { BH: '#1E5F63', NV: '#3FB6A8', PK: '#CBA45A' };
export const CAP_TEN = { mau: 'Mẫu', mm: 'Mẫu + màu', ma: 'Mã chi tiết' };
export const CAP_GHI = { mau: 'gộp màu + size (MC037A)', mm: 'gộp size (MC037A-XR2)', ma: 'từng mã có size' };

const NHOM_TEN = {
  ch: 'Cửa hàng', ds: 'Đội sale', dsc: 'Đội sale · theo cửa hàng sale', 'tt:KENH': 'TikTok · Kênh công ty', 'tt:CH': 'TikTok · ID cửa hàng', 'tt:DOISALE': 'TikTok · ID đội sale',
  'tt:KOL': 'TikTok · Nhà sáng tạo ngoài', 'tt:KHAC': 'TikTok · ID khác', 'nh:42': 'Shopee', 'nh:10': 'Website', 'nh:41': 'Lazada', 'nh:web': 'Fanpage · Zalo · Tổng đài',
};
const NHOM_MAU = { ch: '#7A6A55', ds: '#1BAF7A', dsc: '#1BAF7A', 'tt:KENH': '#14213A', 'tt:CH': '#34466B', 'tt:DOISALE': '#56688F', 'tt:KOL': '#7B8BB0', 'tt:KHAC': '#A3AFC8',
  'nh:42': '#E8743B', 'nh:10': '#2A78D6', 'nh:41': '#CBA45A', 'nh:web': '#E87BA4' };
export const tenNhom = (k) => NHOM_TEN[k] || k;
export const mauNhom = (k) => NHOM_MAU[k] || '#8A94A8';
// màu đơn vị con theo khoá phạm vi
export function mauDv(k, i = 0) {
  if (k === 'ch') return '#7A6A55';
  if (k === 'ds') return '#1BAF7A';
  if (k === 'on') return '#2A78D6';
  if (k === 'kho') return '#8A94A8';
  if (k === 'on:tt') return '#14213A';
  if (k === 'on:nh:42') return '#E8743B';
  if (k === 'on:nh:10') return '#2A78D6';
  if (k === 'on:nh:41') return '#CBA45A';
  if (k === 'on:nh:web') return '#E87BA4';
  if (/^on:tt:[A-Z]+$/.test(k)) return mauNhom('tt:' + k.split(':')[2]);
  return DAY_MAU[i % DAY_MAU.length];
}
export const DAY_MAU = ['#1E5F63', '#3FB6A8', '#CBA45A', '#2A78D6', '#E8743B', '#14213A', '#E87BA4', '#1BAF7A', '#7A6A55', '#8A94A8'];

// mức giá — NEW - 3.192.0: phạm vi Đội sale tính theo GIÁ SALE (máy chủ trả cờ gds), còn lại theo giá niêm yết
export const tenGia = (gds) => (gds ? 'Giá sale' : 'Giá niêm yết');
export const giaTxt = (g) => {
  const v = Number(g) || 0;
  if (v <= 0) return '0đ (tặng)';
  if (v >= 1e6) return (v / 1e6).toLocaleString('vi', { maximumFractionDigits: 2 }) + ' tr';
  return Math.round(v / 1000).toLocaleString('vi') + 'k';
};
export const KHOANG = [
  [0, 1, '0đ (tặng)'], [1, 300000, 'Dưới 300k'], [300000, 500000, '300k – 500k'], [500000, 700000, '500k – 700k'],
  [700000, 1000000, '700k – 1 tr'], [1000000, 1500000, '1 tr – 1,5 tr'], [1500000, 1e12, 'Từ 1,5 tr'],
];
export const khoangCua = (g) => { const v = Number(g) || 0; const i = KHOANG.findIndex(([a, b]) => v >= a && v < b); return i < 0 ? KHOANG.length - 1 : i; };
// tự chọn: ít mức giá rõ ràng (đội sale) → xem đúng từng mức; nhiều mức (online giảm giá lẻ) → gộp khoảng
export function nenGopKhoang(ds, k = 1) {
  const tong = ds.reduce((a, r) => a + Math.max(0, Number(r[k]) || 0), 0) || 1;
  return ds.filter((r) => (Number(r[k]) || 0) / tong >= 0.01).length > 10;
}
// thang màu giá: nhạt (rẻ) → đậm (đắt)
const THANG = ['#A6DCD4', '#74C8BC', '#3FB6A8', '#2E9A8E', '#237E79', '#1E5F63', '#174750', '#14213A'];
export const mauGia = (i, n) => THANG[Math.min(THANG.length - 1, Math.round((i / Math.max(1, n - 1)) * (THANG.length - 1)))];

// ngày / kỳ
const pad = (n) => String(n).padStart(2, '0');
export const congNgay = (s, n) => { const d = new Date(s + 'T00:00:00'); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
export const ddmm = (s) => (s ? String(s).slice(8, 10) + '/' + String(s).slice(5, 7) : '—');
export const ngayVN = (s) => (s ? String(s).slice(8, 10) + '/' + String(s).slice(5, 7) + '/' + String(s).slice(0, 4) : '—');
export const soNgay = (a, b) => Math.max(1, Math.round((Date.parse(b) - Date.parse(a)) / 864e5) + 1);
export const THU = ['', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ nhật'];
export const THU_NGAN = ['', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
export const nhanKy = (tu, den) => (tu === den ? ngayVN(tu) : `${ddmm(tu)} – ${ngayVN(den)}`);

// số / ngày
export const tbN = (x, n) => { const v = (Number(x) || 0) / Math.max(1, n || 1); return Math.abs(v) >= 10 ? Math.round(v).toLocaleString('vi') : v.toLocaleString('vi', { maximumFractionDigits: 1 }); };
export const tbTien = (x, n) => tien((Number(x) || 0) / Math.max(1, n || 1));
export const pt = (a, b) => (b > 0 ? (a / b) * 100 : 0);
export const ptTxt = (a, b) => { if (!(b > 0)) return '—'; const v = (a / b) * 100; return (v > 0 && v < 0.1 ? '<0,1' : v.toLocaleString('vi', { maximumFractionDigits: v >= 10 ? 0 : 1 })) + '%'; };
export const giaTron = (v) => (v > 0 ? fmt(Math.round(v / 1000) * 1000) : '—');
const fLuc = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });
export const lucTxt = (ms) => { if (!ms) return '—'; try { const o = Object.fromEntries(fLuc.formatToParts(new Date(ms)).map((p) => [p.type, p.value])); return `${o.day}/${o.month} ${o.hour}:${o.minute}`; } catch { return '—'; } };

// size
const THU_SIZE = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '2XL', '3XL'];
export const thuSize = (z) => { const i = THU_SIZE.indexOf(z); return i < 0 ? 99 : i; };
const MAU_SIZE = { XS: '#CFE6E3', S: '#A9DCD5', M: '#3FB6A8', L: '#1E5F63', XL: '#14213A', XXL: '#CBA45A', '2XL': '#CBA45A', '3XL': '#B7791F' };
export const mauSize = (z) => MAU_SIZE[z] || '#C9D1DC';

export function SizeThanh({ sz, rong = 132 }) {
  const ds = Object.entries(sz || {}).filter(([, v]) => Number(v) > 0).sort((a, b) => thuSize(a[0]) - thuSize(b[0]));
  const tong = ds.reduce((a, [, v]) => a + Number(v), 0);
  if (!tong) return <span className="odn-phu">—</span>;
  return (
    <span className="dbc-sz" style={{ width: rong }} title={ds.map(([z, v]) => `${z}: ${fmt(v)} (${ptTxt(v, tong)})`).join('\n')}>
      <span className="dbc-sz-thanh">{ds.map(([z, v]) => <i key={z} style={{ width: (v / tong) * 100 + '%', background: mauSize(z) }} />)}</span>
      <span className="dbc-sz-chu">{ds.map(([z, v]) => <em key={z}>{z}<b>{Math.round((v / tong) * 100)}</b></em>)}</span>
    </span>
  );
}

// ---------- thẻ số lớn: số + TB/ngày + ▲▼ so kỳ trước + dòng tách ----------
export function TheSo({ nhan, goiY, so, dv, tb, dvTb = '/ngày', nhanTb = 'TB / ngày', moi, cu, co, tach, canh, cho, nguoc }) {
  return (
    <div className={'tq-lon dbc-k bh-k' + (canh ? ' canh-bao' : '')} title={goiY}>
      <div className="dbc-k-dau"><div className="tq-lon-nhan">{nhan}</div>{co && !cho && <Lech moi={moi} cu={cu} nguoc={nguoc} />}</div>
      <div className="tq-lon-so">{cho ? '…' : so}{dv && <i>{dv}</i>}</div>
      {tb != null && <div className="dbc-tb"><span>{nhanTb}</span><b>{cho ? '…' : tb}</b><em>{dvTb}</em></div>}
      {tach && <div className="tq-tach">{tach.filter(Boolean).map(([a, b]) => <span key={b}><b>{cho ? '…' : a}</b>{b}</span>)}</div>}
    </div>
  );
}

// ---------- khung báo cáo (bong bóng nền góc phải) ----------
export function Khung({ tieu, phu, them, children, cls = '' }) {
  return (
    <section className={'tts-khung bh-khung ' + cls}>
      <div className="tts-khung-dau"><b>{tieu}</b>{phu && <span>{phu}</span>}{them}</div>
      {children}
    </section>
  );
}

// ---------- thanh cơ cấu 100% + chú giải ----------
export function ThanhCoCau({ phan, cao = 16, chu = true, dv = 'cái' }) {
  const tong = phan.reduce((a, p) => a + Math.max(0, p.v), 0);
  if (!(tong > 0)) return <div className="odn-phu">Chưa có số</div>;
  return (
    <div className="bh-cc">
      <div className="bh-cc-thanh" style={{ height: cao }}>
        {phan.filter((p) => p.v > 0).map((p) => (
          <i key={p.k} style={{ width: (p.v / tong) * 100 + '%', background: p.mau }} title={`${p.ten}: ${fmt(Math.round(p.v))} ${dv} (${ptTxt(p.v, tong)})`} />))}
      </div>
      {chu && <div className="bh-cc-chu">{phan.filter((p) => p.v > 0).map((p) => (
        <span key={p.k}><i style={{ background: p.mau }} />{p.ten}<b>{ptTxt(p.v, tong)}</b></span>))}</div>}
    </div>
  );
}

// ---------- dòng thanh ngang (tên · thanh · số · tỷ trọng · ▲▼) ----------
export function DongThanh({ ten, phu, v, max, mau = 'var(--teal-deep)', so, ty, lech, onClick, chon }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag className={'bh-dt' + (onClick ? ' bam' : '') + (chon ? ' chon' : '')} onClick={onClick}>
      <span className="bh-dt-ten"><b>{ten}</b>{phu && <small>{phu}</small>}</span>
      <span className="bh-dt-vach"><i style={{ width: (max > 0 ? Math.max(0, v) / max : 0) * 100 + '%', background: mau }} /></span>
      <span className="bh-dt-so"><b>{so}</b>{ty && <em>{ty}</em>}</span>
      <span className="bh-dt-l">{lech}</span>
    </Tag>
  );
}

// ---------- đường xu hướng nhỏ (các ô thời gian trong kỳ) ----------
export function Spark({ o, nb, rong = 84, cao = 22, mau = '#1E5F63' }) {
  const ds = Array.from({ length: Math.max(1, nb) }, (_, i) => Number(o?.[i]) || 0);
  const max = Math.max(1, ...ds);
  if (ds.length === 1) return <span className="odn-phu">—</span>;
  const x = (i) => (i / (ds.length - 1)) * (rong - 4) + 2;
  const y = (v) => cao - 3 - (Math.max(0, v) / max) * (cao - 6);
  const d = ds.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  return (
    <svg width={rong} height={cao} className="bh-spark" aria-hidden="true">
      <path d={`${d} L${x(ds.length - 1)},${cao - 1} L${x(0)},${cao - 1} Z`} fill={mau} opacity=".12" />
      <path d={d} fill="none" stroke={mau} strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={x(ds.length - 1)} cy={y(ds[ds.length - 1])} r="2.2" fill={mau} />
    </svg>
  );
}

export function useRong(mac = 900) {
  const ref = useRef(null);
  const [rong, setRong] = useState(mac);
  useEffect(() => {
    const el = ref.current; if (!el) return undefined;
    const ro = new ResizeObserver(([e]) => setRong(Math.max(280, Math.floor(e.contentRect.width))));
    ro.observe(el); return () => ro.disconnect();
  }, []);
  return [ref, rong];
}
const tronTren = (v) => { const p = 10 ** Math.floor(Math.log10(Math.max(1, v))); const m = v / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p; };

// ---------- biểu đồ cột theo ngày (chỉ SỐ LƯỢNG): cột = kỳ này (xếp chồng theo ngành nếu có r.ngs) · nét xám = kỳ so sánh · nét vàng = TB/ngày ----------
// NEW - 3.180.0: bỏ doanh thu; thêm xếp chồng mũ bảo hiểm / nón vải / phụ kiện
const NG_XEP = ['BH', 'NV', 'PK'];
export function BdNgay({ ds, ds0, nd, nhanKySs, cao = 250 }) {
  const [ref, rong] = useRong();
  const [tro, setTro] = useState(null);
  const le = { t: 16, r: 14, b: 28, l: 50 };
  const w = rong - le.l - le.r, h = cao - le.t - le.b, k = ds.length;
  const gt = (r) => Number(r.sl) || 0;
  const truoc = (ds0 || []).map(gt);
  const tong = ds.reduce((a, r) => a + gt(r), 0);
  const tb = tong / Math.max(1, nd || k);
  const max = tronTren(Math.max(1, ...ds.map(gt), ...truoc.slice(0, k)));
  const bw = Math.max(3, Math.min(30, (w / Math.max(1, k)) * 0.64));
  const x = (i) => le.l + (i + 0.5) * (w / Math.max(1, k));
  const y = (v) => le.t + h - (Math.max(0, v) / max) * h;
  const buoc = Math.max(1, Math.ceil(k / Math.max(2, Math.floor(w / 54))));
  const dd = (v) => fmt(Math.round(v));
  const duong = (a) => a.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const coNg = ds.some((r) => r.ngs);
  return (
    <div className="tts-bd dbc-bd" ref={ref}>
      <svg width={rong} height={cao} role="img" aria-label="Số lượng bán theo ngày"
        onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); const i = Math.floor(((e.clientX - r.left - le.l) / w) * k); setTro(i >= 0 && i < k ? i : null); }}
        onMouseLeave={() => setTro(null)}>
        {[0, 0.25, 0.5, 0.75, 1].map((p) => (<g key={p}><line x1={le.l} x2={le.l + w} y1={y(p * max)} y2={y(p * max)} className="tts-bd-luoi" />
          <text x={le.l - 8} y={y(p * max) + 4} textAnchor="end" className="tts-bd-truc">{dd(p * max)}</text></g>))}
        {ds.map((r, i) => {
          const v = gt(r); const mo = tro != null && tro !== i ? 0.45 : 0.95;
          if (!coNg || !r.ngs) return (<rect key={r.n} x={x(i) - bw / 2} y={y(v)} width={bw} height={Math.max(0, le.t + h - y(v))} rx={Math.min(4, bw / 2)}
            fill={i === k - 1 ? 'var(--teal)' : 'var(--teal-deep)'} opacity={mo} />);
          let nen = 0;
          return (<g key={r.n} opacity={mo}>{NG_XEP.map((g) => { const s = Math.max(0, Number(r.ngs[g]) || 0); if (!s) return null; const y1 = y(nen + s), y0 = y(nen); nen += s;
            return <rect key={g} x={x(i) - bw / 2} y={y1} width={bw} height={Math.max(0, y0 - y1 - (y0 - y1 > 3 ? 1 : 0))} rx={Math.min(2.5, bw / 2)} fill={NG_MAU[g]} />; })}</g>);
        })}
        {truoc.length > 1 && <path d={duong(truoc.slice(0, k))} className="dbc-bd-truoc" />}
        <line x1={le.l} x2={le.l + w} y1={y(tb)} y2={y(tb)} className="dbc-bd-tb" />
        <text x={le.l + 6} y={y(tb) - 6} textAnchor="start" className="dbc-bd-tb-t">TB {dd(tb)}/ngày</text>
        {ds.map((r, i) => (i % buoc === 0 || i === k - 1) && (i === k - 1 || k - 1 - i >= Math.max(1, buoc * 0.8)) &&
          <text key={r.n} x={x(i)} y={cao - 8} textAnchor="middle" className="tts-bd-truc">{ddmm(r.n)}</text>)}
      </svg>
      {tro != null && ds[tro] && (() => { const r = ds[tro]; const r0 = ds0?.[tro]; return (
        <div className="tts-bd-hop" style={{ left: Math.min(x(tro) + 14, rong - 230), top: 8 }}>
          <b>{THU[new Date(r.n + 'T00:00:00').getDay() || 7]}, {ngayVN(r.n)}</b>
          <div><i style={{ background: 'var(--ink)' }} /><span>Bán ra</span><b>{fmt(r.sl)} cái</b></div>
          {r.ngs && NG_XEP.filter((g) => r.ngs[g] > 0).map((g) => (
            <div key={g}><i style={{ background: NG_MAU[g] }} /><span>{NG_TEN[g]}</span><b>{fmt(r.ngs[g])} · {ptTxt(r.ngs[g], r.sl)}</b></div>))}
          {r0 && <div><i style={{ background: '#9AA4B5' }} /><span>{nhanKySs || 'Kỳ so sánh'} {ddmm(r0.n)}</span><b>{fmt(r0.sl)}</b></div>}
        </div>); })()}
    </div>
  );
}

// ---------- hình sản phẩm cỡ lớn: rê chuột phóng to (mặc định 340px), bấm xem toàn màn ----------
export function Anh({ url, ma, ten, co = 56, phong = 340 }) {
  const [loi, setLoi] = useState(false);
  const [vt, setVt] = useState(null);
  const [xem, setXem] = useState(false);
  useEffect(() => { setLoi(false); }, [url]);
  useEffect(() => {
    if (!xem) return undefined;
    const h = (e) => { if (e.key === 'Escape') setXem(false); };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  }, [xem]);
  const kt = { width: co, height: co };
  if (!url || loi) return <span className="bh-anh trong" style={kt} aria-hidden="true">{String(ma || '').slice(0, 2)}</span>;
  const viTri = (e) => setVt({ x: e.clientX, y: e.clientY });
  const P = Math.min(phong, window.innerWidth - 24, window.innerHeight - 24);
  return (<>
    <img className="bh-anh" style={kt} src={url} alt={ma || ''} loading="lazy" decoding="async" onError={() => setLoi(true)}
      onMouseEnter={viTri} onMouseMove={viTri} onMouseLeave={() => setVt(null)}
      onClick={(e) => { e.stopPropagation(); setVt(null); setXem(true); }} />
    {vt && !xem && createPortal(<figure className="bh-zoom" style={{ width: P, left: vt.x + 22 + P > window.innerWidth - 8 ? Math.max(8, vt.x - 22 - P) : vt.x + 22,
      top: Math.max(8, Math.min(vt.y - P / 2, window.innerHeight - P - 44)) }}><img src={url} alt="" style={{ width: P, height: P }} />{ma && <figcaption><b>{ma}</b>{ten ? ' · ' + ten : ''}</figcaption>}</figure>, document.body)}
    {xem && createPortal(<div className="img-lightbox tts-anh-xem" onClick={(e) => { e.stopPropagation(); setXem(false); }}>
      <figure><img src={url} alt={ma} /><figcaption><b>{ma}</b>{ten ? <span>{ten}</span> : null}</figcaption></figure></div>, document.body)}
  </>);
}

// ---------- biểu đồ cột đơn giản (giờ / thứ / mức giá…): ds = [{k, nhan, v, phu}] ----------
export function BdCot({ ds, cao = 170, dinhDang = (v) => fmt(Math.round(v)), nhanHop, mauCot, noiBat = true, aria = 'Biểu đồ cột' }) {
  const [ref, rong] = useRong(600);
  const [tro, setTro] = useState(null);
  const le = { t: 16, r: 6, b: 22, l: 6 };
  const k = ds.length, w = rong - le.l - le.r, h = cao - le.t - le.b;
  const max = Math.max(1, ...ds.map((d) => d.v));
  const iMax = ds.reduce((a, d, i) => (d.v > (ds[a]?.v ?? -1) ? i : a), 0);
  const bw = Math.max(4, Math.min(34, (w / Math.max(1, k)) * 0.66));
  const x = (i) => le.l + (i + 0.5) * (w / Math.max(1, k));
  const y = (v) => le.t + h - (Math.max(0, v) / max) * h;
  const buoc = Math.max(1, Math.ceil(k / Math.max(2, Math.floor(w / 34))));
  return (
    <div className="tts-bd" ref={ref}>
      <svg width={rong} height={cao} role="img" aria-label={aria}
        onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); const i = Math.floor(((e.clientX - r.left - le.l) / w) * k); setTro(i >= 0 && i < k ? i : null); }}
        onMouseLeave={() => setTro(null)}>
        <line x1={le.l} x2={le.l + w} y1={le.t + h} y2={le.t + h} className="tts-bd-luoi" />
        {ds.map((d, i) => (
          <g key={d.k}>
            <rect x={x(i) - bw / 2} y={y(d.v)} width={bw} height={Math.max(0, le.t + h - y(d.v))} rx={Math.min(4, bw / 2)}
              fill={mauCot ? mauCot(d, i) : noiBat && i === iMax && d.v > 0 ? 'var(--magenta)' : 'var(--teal-deep)'} opacity={tro != null && tro !== i ? 0.45 : d.v ? 0.9 : 0.2} />
            {(k <= 14 || i === iMax) && d.v > 0 && <text x={x(i)} y={y(d.v) - 4} textAnchor="middle" className="bh-bd-so">{dinhDang(d.v)}</text>}
            {(i % buoc === 0) && <text x={x(i)} y={cao - 6} textAnchor="middle" className="tts-bd-truc">{d.nhan}</text>}
          </g>))}
      </svg>
      {tro != null && ds[tro] && (
        <div className="tts-bd-hop" style={{ left: Math.min(x(tro) + 12, rong - 226), top: 4 }}>
          <b>{nhanHop ? nhanHop(ds[tro]) : ds[tro].nhan}</b>
          <div><i style={{ background: 'var(--teal-deep)' }} /><span>Số</span><b>{dinhDang(ds[tro].v)}</b></div>
          {ds[tro].phu && <div><i style={{ background: '#C9D1DC' }} /><span>{ds[tro].phu[0]}</span><b>{ds[tro].phu[1]}</b></div>}
        </div>
      )}
    </div>
  );
}

// giờ bán: mặc định 6h–23h, mở rộng nếu có đơn đêm (TikTok / online)
export function dsGio(gio, chia = 1) {
  const m = Object.fromEntries((gio || []).map((r) => [+r[0], +r[1]]));
  const co = Object.keys(m).map(Number).filter((h) => m[h] > 0);
  const a = Math.min(6, ...co), b = Math.max(23, ...co);
  const ds = []; for (let h = a; h <= b; h++) ds.push({ k: h, nhan: h + 'h', v: (m[h] || 0) / Math.max(1, chia) });
  return ds;
}

// ---------- 2 thanh đối chiếu: tỷ trọng bán vs tỷ trọng tồn ----------
export function HaiThanh({ a, b, maxA, maxB, mauA = 'var(--teal-deep)', mauB = '#CBA45A' }) {
  return (
    <span className="bh-2t">
      <i style={{ width: (maxA > 0 ? Math.max(0, a) / maxA : 0) * 100 + '%', background: mauA }} />
      <i style={{ width: (maxB > 0 ? Math.max(0, b) / maxB : 0) * 100 + '%', background: mauB }} />
    </span>
  );
}

// ---------- số ngày đủ bán: màu theo mức ----------
export function NgayDu({ v }) {
  if (v === Infinity || v >= 1e9) return <span className="dbc-du het">không bán</span>;
  if (v == null || Number.isNaN(v)) return <span className="odn-phu">—</span>;
  if (v <= 0) return <span className="dbc-du het">hết hàng</span>;
  return <span className={'dbc-du' + (v > 60 ? ' lau' : v > 30 ? ' vua' : v < 7 ? ' it' : '')}>{Math.round(v).toLocaleString('vi')}</span>;
}
