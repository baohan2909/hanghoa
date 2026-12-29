// =====================================================================================================
// NEW - 3.212.0: SALE CỬA HÀNG › HIỆU QUẢ CHIẾN DỊCH (thay thẻ "Trước / Sau") — SQL 349 · fn_sale_ch_bc_hq
//   Mỗi cửa hàng so 2 giai đoạn, tính trung bình / ngày:  Trước = 30 ngày liền trước ngày triển khai · Sau = từ ngày triển khai đến ngày xem.
//   Xu hướng chung = mức tăng / giảm của các cửa hàng NGOÀI chiến dịch trên đúng 2 giai đoạn đó (đối chứng theo từng đợt triển khai).
//   Hiệu quả riêng = tăng trưởng của cửa hàng sale − xu hướng chung (điểm %) · Doanh thu tăng thêm = thực tế − mức lẽ ra đạt theo xu hướng chung.
//   Bố cục: 4 ô kết luận · biểu đồ chỉ số doanh thu theo ngày so với ngày triển khai · bảng chỉ số trước / sau
//           · theo nhóm sale / đợt / khu vực · phân bố cửa hàng theo mức tăng giảm · bảng từng cửa hàng.
// =====================================================================================================
import { useEffect, useMemo, useRef, useState } from 'react';
import { tenNhomSale } from './chung.jsx';
import { tien, Doi, Th, sapXep } from './DoanhThu.jsx';
import { tangDc, gop, moiCh } from './tinhHq.js';
import { useBangXem, NutBang } from '../bcdt/BangXem.jsx';

const n0 = (v) => Number(v) || 0;
const fmt = (n) => Number(n || 0).toLocaleString('vi-VN');
const fmtTb = (v) => Number(v || 0).toLocaleString('vi-VN', { maximumFractionDigits: v >= 10 ? 0 : v >= 1 ? 1 : 2 });
const ddmm = (s) => (s ? s.slice(8, 10) + '/' + s.slice(5, 7) : '');
const diem = (v) => (v === null || !Number.isFinite(v) ? '—' : (v >= 0 ? '+' : '−') + Math.abs(Math.round(v * 1000) / 10).toLocaleString('vi-VN') + ' điểm %');
const diemSo = (v) => diem(v).replace(' điểm %', '');   // trong bảng: đơn vị ghi ở tiêu đề cột
const MAU_SALE = '#D6006C', MAU_DC = '#8A93A3';

function useRong(ref) {
  const [w, setW] = useState(900);
  useEffect(() => {
    if (!ref.current) return undefined;
    const ro = new ResizeObserver((e) => setW(Math.max(280, Math.round(e[0].contentRect.width))));
    ro.observe(ref.current); return () => ro.disconnect();
  }, [ref]);
  return w;
}

// Biểu đồ quanh ngày triển khai — cửa hàng sale vs cửa hàng không sale (ngoài chiến dịch), 2 kiểu xem:
//   NEW - 3.237.1: 'tien' (mặc định) = doanh thu TB / cửa hàng / ngày THẬT (nghìn đồng) + nét đứt = TB 30 ngày trước của từng nhóm
//                  'chiso' = mỗi nhóm lấy TB 30 ngày trước của CHÍNH nhóm đó làm mốc 100 (để so mức tăng, không so độ lớn)
const buocDep = (v) => { const e = 10 ** Math.floor(Math.log10(Math.max(1, v))); const m = v / e; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * e; };
function BieuDo({ diem: ds, nT, kieu = 'tien', tbS = null, tbC = null }) {
  const ref = useRef(null);
  const W = useRong(ref), H = 250, L = 52, R = 14, T = 16, B = 34;
  const [chon, setChon] = useState(null);
  if (!ds.length) return <div ref={ref} className="sc5-trong">Chưa có ngày nào sau triển khai.</div>;
  const laTien = kieu === 'tien';
  const fS = laTien ? (q) => q.sA : (q) => q.s, fC = laTien ? (q) => q.cA : (q) => q.c;
  const k0 = ds[0].k, k1 = ds[ds.length - 1].k;
  const ys = ds.flatMap((p) => [fS(p), fC(p)]).concat(laTien ? [tbS, tbC] : []).filter((v) => v !== null && v !== undefined && Number.isFinite(v));
  let lo, hi, buoc;
  if (laTien) { buoc = buocDep(Math.max(...ys, 1) / 5); lo = 0; hi = Math.ceil(Math.max(...ys, 1) * 1.05 / buoc) * buoc; }
  else { buoc = 20; lo = Math.min(60, Math.floor(Math.min(...ys) / 20) * 20); hi = Math.max(160, Math.ceil(Math.max(...ys) / 20) * 20); }
  const x = (k) => L + ((k - k0) / Math.max(1, k1 - k0)) * (W - L - R);
  const y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const duong = (f) => ds.filter((p) => f(p) !== null && f(p) !== undefined).map((p, i) => `${i ? 'L' : 'M'}${x(p.k).toFixed(1)},${y(f(p)).toFixed(1)}`).join('');
  const luoi = []; for (let v = lo; v <= hi + 1e-9; v += buoc) luoi.push(v);
  const nhanY = (v) => (laTien ? tien(v) : v);
  const soTip = (v) => (v === null || v === undefined ? '—' : laTien ? tien(v) : fmt(Math.round(v)));
  const nhanX = ds.filter((p) => p.k === 0 || p.k % 7 === 0 || ((p.k === k0 || p.k === k1) && ds.every((q) => q.k === p.k || !(q.k === 0 || q.k % 7 === 0) || Math.abs(q.k - p.k) > 2)));
  const diChuot = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const k = Math.round(k0 + ((e.clientX - r.left - L) / (W - L - R)) * (k1 - k0));
    setChon(ds.find((p) => p.k === Math.max(k0, Math.min(k1, k))) || null);
  };
  const p = chon;
  return (
    <div ref={ref} className="sc5-bd">
      <svg width={W} height={H} role="img" aria-label="Chỉ số doanh thu theo ngày so với ngày triển khai, cửa hàng sale và cửa hàng không sale" onMouseMove={diChuot} onMouseLeave={() => setChon(null)}>
        <rect x={x(0)} y={T} width={Math.max(0, x(k1) - x(0))} height={H - T - B} fill="#FDF4F8" />
        {luoi.map((v) => <g key={v}><line x1={L} x2={W - R} y1={y(v)} y2={y(v)} stroke={!laTien && v === 100 ? '#B9C0CB' : '#EFEDE7'} strokeDasharray={!laTien && v === 100 ? '4 4' : undefined} />
          <text x={L - 8} y={y(v) + 4} textAnchor="end" className="sc5-bd-t">{nhanY(v)}</text></g>)}
        {laTien && tbC !== null && <line x1={L} x2={W - R} y1={y(tbC)} y2={y(tbC)} stroke={MAU_DC} strokeOpacity=".7" strokeDasharray="5 4" />}
        {laTien && tbS !== null && <line x1={L} x2={W - R} y1={y(tbS)} y2={y(tbS)} stroke={MAU_SALE} strokeOpacity=".55" strokeDasharray="5 4" />}
        <line x1={x(0)} x2={x(0)} y1={T} y2={H - B} stroke="#D6006C" strokeWidth="1.5" />
        <text x={x(0) - 6} y={T + 12} textAnchor="end" className="sc5-bd-t hong">Ngày triển khai</text>
        {nhanX.map((q) => <text key={q.k} x={x(q.k)} y={H - B + 18} textAnchor="middle" className="sc5-bd-t">{q.k === 0 ? '0' : q.k > 0 ? '+' + q.k : q.k}</text>)}
        <text x={W - R} y={H - 4} textAnchor="end" className="sc5-bd-t">ngày so với ngày triển khai</text>
        <path d={duong(fC)} fill="none" stroke={MAU_DC} strokeWidth="2" strokeLinejoin="round" />
        <path d={duong(fS)} fill="none" stroke={MAU_SALE} strokeWidth="2" strokeLinejoin="round" />
        {p && <g>
          <line x1={x(p.k)} x2={x(p.k)} y1={T} y2={H - B} stroke="#14213A" strokeOpacity=".25" />
          {fC(p) !== null && fC(p) !== undefined && <circle cx={x(p.k)} cy={y(fC(p))} r="4" fill={MAU_DC} stroke="#fff" strokeWidth="2" />}
          {fS(p) !== null && fS(p) !== undefined && <circle cx={x(p.k)} cy={y(fS(p))} r="4" fill={MAU_SALE} stroke="#fff" strokeWidth="2" />}
        </g>}
      </svg>
      {p && (
        <div className="sc5-bd-tip" style={{ left: x(p.k) > W / 2 ? Math.max(0, x(p.k) - 202) : Math.min(W - 192, x(p.k) + 12) }}>{/* hộp số nằm phía đối diện để không che đường */}
          <b>{p.k === 0 ? 'Ngày triển khai' : p.k > 0 ? `Ngày thứ ${p.k + 1} sau triển khai` : `${-p.k} ngày trước triển khai`}</b>
          <span><i style={{ background: MAU_SALE }} />Cửa hàng sale <em>{soTip(fS(p))}</em></span>
          <span><i style={{ background: MAU_DC }} />Cửa hàng không sale <em>{soTip(fC(p))}</em></span>
          <small>{laTien ? 'nghìn đồng / cửa hàng / ngày · ' : ''}{p.so} cửa hàng sale có số ngày này</small>
        </div>)}
      <div className="sc5-chu-giai">
        <span><i style={{ background: MAU_SALE }} />Cửa hàng sale</span>
        <span><i style={{ background: MAU_DC }} />Cửa hàng không sale</span>
        {laTien
          ? <span className="mo">Nét đứt: trung bình {nT} ngày trước triển khai của từng nhóm{tbS !== null && tbC !== null ? ` (cửa hàng sale ${tien(tbS)} · cửa hàng không sale ${tien(tbC)})` : ''}</span>
          : <span className="mo">Mỗi nhóm lấy trung bình {nT} ngày trước triển khai của chính nhóm đó = 100, nên trước triển khai hai đường cùng quanh 100 — không có nghĩa doanh thu hai nhóm bằng nhau</span>}
      </div>
    </div>);
}

// 5 cửa hàng đầu / cuối theo hiệu quả riêng
function TopCh({ ten, ds, onChon }) {
  return (
    <div className="sc5-hq-top-o">
      <h3>{ten}</h3>
      {ds.length ? <ol>{ds.map((x) => (
        <li key={x.ma}><button onClick={() => onChon(x.ma)}><span>{x.ten}</span><b className={x.rieng >= 0 ? 'xanh' : 'do'}>{diem(x.rieng)}</b></button></li>))}</ol>
        : <p className="sc5-ghi">Chưa đủ cửa hàng.</p>}
    </div>);
}

const NHOM_XEM = [['nhom', 'Nhóm sale'], ['dot', 'Đợt triển khai'], ['kv', 'Khu vực']];
const BAC = [['Giảm trên 20%', (v) => v < -0.2], ['Giảm đến 20%', (v) => v >= -0.2 && v < 0], ['Tăng đến 20%', (v) => v >= 0 && v < 0.2], ['Tăng 20 – 50%', (v) => v >= 0.2 && v < 0.5], ['Tăng trên 50%', (v) => v >= 0.5]];

export default function HieuQua({ d, onChon }) {
  const bx1 = useBangXem('cd_hq1', 'Chiến dịch sale: chỉ số trước và sau'), bx2 = useBangXem('cd_hq2', 'Chiến dịch sale: hiệu quả theo nhóm'), bx3 = useBangXem('cd_hq3', 'Chiến dịch sale: hiệu quả từng cửa hàng');
  const nT = d.n_truoc || 30;
  const gdc = useMemo(() => tangDc(d.dc, nT), [d, nT]);
  const ds = useMemo(() => (d.ds || []).filter((x) => x.n_sau > 0).map((x) => moiCh(x, gdc, nT)), [d, gdc, nT]);
  const G = useMemo(() => gop(ds, gdc, nT), [ds, gdc, nT]);
  const [theo, setTheo] = useState('nhom');
  const [sx, setSx] = useState({ k: 'rieng', tang: false });
  const soDc = Math.max(0, ...(d.dc || []).map((c) => c.so_ch));
  const nMin = ds.length ? Math.min(...ds.map((x) => x.n_sau)) : 0, nMax = ds.length ? Math.max(...ds.map((x) => x.n_sau)) : 0;

  // bảng chỉ số trước / sau (trung bình / cửa hàng / ngày, quy theo số ngày sau của từng cửa hàng)
  const chiSo = useMemo(() => {
    const S = (f) => ds.reduce((s, x) => s + f(x), 0);
    const N = S((x) => x.n_sau) || 1;
    const tr = (i) => S((x) => n0(x.t[i]) / nT * x.n_sau) / N, sa = (i) => S((x) => n0(x.s[i])) / N;
    const kv = (i, j) => S((x) => n0(x.t[i]) / nT * (1 + (gdc[x.bat_dau]?.[j] || 0)) * x.n_sau) / N;   // mức lẽ ra đạt theo xu hướng chung
    const dong = (ten, a, b, c) => ({ ten, truoc: a, sau: b, tang: a > 0 ? b / a - 1 : null, xu: c !== null && a > 0 ? c / a - 1 : null });
    const tl = (x, y) => (y > 0 ? x / y : 0);
    return [
      { ...dong('Doanh thu', tr(0), sa(0), kv(0, 0)), tien: true },
      { ...dong('Doanh thu hàng sale', tr(1), sa(1), null), tien: true },
      { ...dong('Doanh thu hàng thường', tr(0) - tr(1), sa(0) - sa(1), null), tien: true },
      { ...dong('Số lượng hàng bán', tr(2), sa(2), kv(2, 1)) },
      { ...dong('Số lượng hàng sale', tr(3), sa(3), null) },
      { ...dong('Số đơn hàng', tr(4), sa(4), kv(4, 2)) },
      { ...dong('Giá bán TB / sản phẩm', tl(tr(0), tr(2)), tl(sa(0), sa(2)), tl(kv(0, 0), kv(2, 1))), tien: true },
      { ...dong('Giá trị TB / đơn', tl(tr(0), tr(4)), tl(sa(0), sa(4)), tl(kv(0, 0), kv(4, 2))), tien: true },
      { ...dong('Số sản phẩm / đơn', tl(tr(2), tr(4)), tl(sa(2), sa(4)), tl(kv(2, 1), kv(4, 2))), thap: true },
    ];
  }, [ds, gdc, nT]);

  // điểm biểu đồ: chỉ số = doanh thu ngày ÷ TB 30 ngày trước của chính các cửa hàng đó × 100
  const diemBd = useMemo(() => {
    const tb = Object.fromEntries(ds.map((x) => [x.ma, x.tbTruoc]));
    const theoK = new Map();
    (d.ngay || []).forEach(([ma, k, dt]) => { if (tb[ma] === undefined) return; const o = theoK.get(k) || {}; o[ma] = n0(dt); theoK.set(k, o); });
    const dcK = {};
    (d.dc || []).forEach((c) => { const m = {}; (c.ngay || []).forEach(([k, dt]) => { m[k] = n0(dt); }); dcK[c.b] = { m, t: n0(c.t[0]) / nT, so: n0(c.so_ch) }; });
    const out = [];
    for (let k = -nT; k < nMax; k++) {
      const co = ds.filter((x) => k < x.n_sau);
      if (!co.length || (k >= 0 && co.length < Math.min(ds.length, Math.max(3, Math.ceil(ds.length * 0.2))))) continue;
      const mau = co.reduce((s, x) => s + x.tbTruoc, 0);
      const o = theoK.get(k) || {};
      const s = mau > 0 ? co.reduce((t, x) => t + (o[x.ma] || 0), 0) / mau * 100 : null;
      const c = mau > 0 ? co.reduce((t, x) => { const z = dcK[x.bat_dau]; return t + (z && z.t > 0 ? x.tbTruoc * (z.m[k] || 0) / z.t : x.tbTruoc); }, 0) / mau * 100 : null;
      // NEW - 3.237.1: doanh thu thật TB / cửa hàng / ngày — cửa hàng không sale lấy theo đúng mốc thời gian đợt của từng cửa hàng sale
      const sA = co.reduce((t, x) => t + (o[x.ma] || 0), 0) / co.length;
      const coDc = co.filter((x) => dcK[x.bat_dau]?.so > 0);
      const cA = coDc.length ? coDc.reduce((t, x) => { const z = dcK[x.bat_dau]; return t + (z.m[k] || 0) / z.so; }, 0) / coDc.length : null;
      out.push({ k, s, c, sA, cA, so: co.length });
    }
    return out;
  }, [d, ds, nT, nMax]);

  // NEW - 3.237.1: mốc TB 30 ngày trước triển khai của từng nhóm (nghìn đồng / cửa hàng / ngày) cho nét đứt
  const [tbS, tbC] = useMemo(() => {
    if (!ds.length) return [null, null];
    const dcT = Object.fromEntries((d.dc || []).map((c) => [c.b, n0(c.so_ch) > 0 ? n0(c.t[0]) / nT / n0(c.so_ch) : null]));
    const coDc = ds.filter((x) => dcT[x.bat_dau] !== null && dcT[x.bat_dau] !== undefined);
    return [ds.reduce((t, x) => t + x.tbTruoc, 0) / ds.length, coDc.length ? coDc.reduce((t, x) => t + dcT[x.bat_dau], 0) / coDc.length : null];
  }, [d, ds, nT]);
  const [kieuBd, setKieuBd] = useState(() => { try { return localStorage.getItem('ns_salech_bd') === 'chiso' ? 'chiso' : 'tien'; } catch { return 'tien'; } });
  const doiKieuBd = (v) => { setKieuBd(v); try { localStorage.setItem('ns_salech_bd', v); } catch { /* bỏ qua */ } };

  const nhom = useMemo(() => {
    const khoa = theo === 'nhom' ? (x) => x.nhom || 'z' : theo === 'dot' ? (x) => x.bat_dau : (x) => x.kv || 'Chưa có khu vực';
    const m = new Map();
    ds.forEach((x) => { const k = khoa(x); if (!m.has(k)) m.set(k, []); m.get(k).push(x); });
    const a = [...m.entries()].map(([k, v]) => ({ k: theo === 'dot' ? 'Đợt ' + ddmm(k) : theo === 'nhom' ? (k === 'z' ? 'Chưa phân nhóm' : tenNhomSale(k)) : k, sx: k, ...gop(v, gdc, nT) }));
    return a.sort((x, y) => (theo === 'dot' ? (x.sx > y.sx ? 1 : -1) : theo === 'nhom' ? (x.sx > y.sx ? 1 : -1) : y.A - x.A));
  }, [ds, theo, gdc, nT]);
  const bac = BAC.map(([ten, f]) => ({ ten, so: ds.filter((x) => x.tang !== null && f(x.tang)).length, giam: ten.startsWith('Giảm') }));
  const maxBac = Math.max(1, ...bac.map((b) => b.so));
  const dong = sapXep(ds, sx, { ten: (x) => x.ten, bat_dau: (x) => x.bat_dau });
  const xepRieng = useMemo(() => ds.filter((x) => x.n_sau >= 3 && x.rieng !== null).sort((a, b) => b.rieng - a.rieng), [ds]);

  if (!ds.length) return (
    <div className="sc5-trang"><section className="sc5-khung"><div className="sc5-trong">Các cửa hàng đang chọn chưa có ngày nào sau triển khai tính đến {ddmm(d.den)}.</div></section></div>);

  return (
    <div className="sc5-trang">
      <p className="sc5-dan">So sánh trung bình mỗi ngày của {fmt(ds.length)} cửa hàng: {nT} ngày trước ngày triển khai và từ ngày triển khai đến {ddmm(d.den)}{' '}
        ({nMin === nMax ? `${nMax} ngày` : `${nMin} – ${nMax} ngày tùy đợt`}). Cửa hàng không sale là {fmt(soDc)} cửa hàng ngoài chiến dịch, tính trên cùng mốc thời gian của từng đợt để so sánh.</p>

      <div className="sc5-kpi bon">
        <div className="sc5-k"><span>Tăng trưởng doanh thu</span><b className="sc5-k-doi"><Doi v={G.tang} /></b>
          <em>{tien(G.tbTruoc)} → {tien(G.tbSau)} / cửa hàng / ngày</em></div>
        <div className="sc5-k"><span>Cửa hàng không sale</span><b className="sc5-k-doi"><Doi v={G.xu} /></b>
          <em>Mức tăng / giảm của {fmt(soDc)} cửa hàng ngoài chiến dịch, cùng thời gian</em></div>
        <div className={'sc5-k chinh' + (G.rieng < 0 ? ' am' : '')}><span>Hiệu quả riêng của chiến dịch</span><b>{diem(G.rieng)}</b>
          <em>Mức tăng của cửa hàng sale trừ mức tăng của cửa hàng không sale</em></div>
        <div className="sc5-k"><span>Doanh thu tăng thêm (ước tính)</span><b>{(G.them >= 0 ? '+' : '') + tien(G.them)}</b>
          <em>{G.N ? `${(G.them >= 0 ? '+' : '') + tien(G.them / G.N)} / cửa hàng / ngày` : '—'} · hàng sale chiếm {G.ptSale !== null ? Math.round(G.ptSale * 100) : 0}%</em></div>
      </div>

      <section className="sc5-khung">
        <div className="sc5-khung-dau">
          <h2>Diễn biến doanh thu quanh ngày triển khai<small>{kieuBd === 'tien' ? 'doanh thu trung bình / cửa hàng / ngày · tiền: nghìn đồng'
            : `chỉ số · 100 = trung bình ${nT} ngày trước triển khai của chính nhóm đó`}</small></h2>
          <div className="sc5-seg" role="group" aria-label="Kiểu biểu đồ">
            <button className={kieuBd === 'tien' ? 'on' : ''} onClick={() => doiKieuBd('tien')}>Doanh thu / cửa hàng / ngày</button>
            <button className={kieuBd === 'chiso' ? 'on' : ''} onClick={() => doiKieuBd('chiso')}>Mức tăng so với trước triển khai</button>
          </div>
        </div>
        <BieuDo diem={diemBd} nT={nT} kieu={kieuBd} tbS={tbS} tbC={tbC} />
      </section>

      <div className="sc5-hai">
        <section className="sc5-khung">
          <div className="sc5-khung-dau"><h2>Chỉ số trước và sau triển khai<small>trung bình / cửa hàng / ngày</small></h2><NutBang b={bx1} /></div>
          <div className="sc5-bang-o" ref={bx1.ref}>
            <table className="sc5-bang sc5-cs2">
              <colgroup><col className="c-cs" /><col /><col /><col /><col /><col /></colgroup>
              <thead><tr><th className="trai">Chỉ số</th><th>Trước</th><th>Sau</th><th>Tăng / giảm</th><th>Cửa hàng không sale</th><th title="Tăng / giảm trừ mức tăng của cửa hàng không sale, tính bằng điểm phần trăm"><span className="sc5-th2">Chênh lệch<small>điểm %</small></span></th></tr></thead>
              <tbody>{chiSo.map((r) => {
                const f = (v) => (r.tien ? tien(v) : r.thap ? fmtTb(v) : fmtTb(v));
                return (
                  <tr key={r.ten} className="khong-bam">
                    <td className="trai"><b>{r.ten}</b></td><td className="so mo">{f(r.truoc)}</td><td className="so dam">{f(r.sau)}</td>
                    <td><Doi v={r.tang} /></td><td>{r.xu !== null ? <Doi v={r.xu} /> : <span className="sc5-mo">—</span>}</td>
                    <td className={'so ' + (r.xu !== null && r.tang !== null ? (r.tang - r.xu >= 0 ? 'xanh' : 'do') : '')}>{r.xu !== null && r.tang !== null ? diem(r.tang - r.xu).replace(' điểm %', '') : <span className="sc5-mo">—</span>}</td>
                  </tr>);
              })}</tbody>
            </table>
          </div>
          <p className="sc5-ghi">Hàng thường = các mã không nằm trong danh sách sale. Nếu doanh thu hàng thường giảm mạnh, hàng sale đang lấy bớt doanh thu của hàng thường.</p>
        </section>

        <section className="sc5-khung">
          <div className="sc5-khung-dau"><h2>Phân bố cửa hàng<small>theo mức tăng / giảm doanh thu TB / ngày</small></h2></div>
          <ul className="sc5-bac">
            {bac.map((b) => (
              <li key={b.ten}><span>{b.ten}</span>
                <span className="vach"><i className={b.giam ? 'giam' : 'tang'} style={{ width: (b.so / maxBac * 100) + '%' }} /></span>
                <b>{fmt(b.so)}</b><em>{Math.round(b.so / ds.length * 100)}%</em></li>))}
          </ul>
          <p className="sc5-ghi">{fmt(ds.filter((x) => x.rieng !== null && x.rieng > 0).length)} / {fmt(ds.length)} cửa hàng tăng tốt hơn cửa hàng không sale.</p>
          <div className="sc5-hq-top">
            <TopCh ten="Hiệu quả nhất" ds={xepRieng.slice(0, 5)} onChon={onChon} />
            <TopCh ten="Kém nhất" ds={xepRieng.slice(-5).reverse()} onChon={onChon} />
          </div>
          <p className="sc5-ghi">Xếp theo hiệu quả riêng, chỉ tính cửa hàng đã triển khai từ 3 ngày trở lên.</p>
        </section>
      </div>

      <section className="sc5-khung">
        <div className="sc5-khung-dau">
          <h2>Hiệu quả theo nhóm</h2>
          <div className="sc5-seg" role="group" aria-label="Nhóm theo">
            {NHOM_XEM.map(([k, t]) => <button key={k} className={theo === k ? 'on' : ''} onClick={() => setTheo(k)}>{t}</button>)}
          </div>
          <NutBang b={bx2} />
        </div>
        <div className="sc5-bang-o" ref={bx2.ref}>
          <table className="sc5-bang sc5-nhom">
            <colgroup><col className="c-nh" /><col /><col /><col /><col /><col /><col /><col /><col /></colgroup>
            <thead>
              <tr className="nhom-cot"><th colSpan={2} /><th colSpan={3}>Doanh thu TB / cửa hàng / ngày</th><th /><th colSpan={2}>Hiệu quả chiến dịch</th><th /></tr>
              <tr><th className="trai">{NHOM_XEM.find((x) => x[0] === theo)[1]}</th><th>Số cửa hàng</th><th>Trước</th><th>Sau</th><th>Tăng / giảm</th>
                <th>Cửa hàng không sale</th><th title="Tăng trưởng trừ mức tăng của cửa hàng không sale, tính bằng điểm phần trăm"><span className="sc5-th2">Hiệu quả riêng<small>điểm %</small></span></th><th>Tăng thêm</th><th>Tỷ trọng sale</th></tr>
            </thead>
            <tbody>{nhom.map((r) => (
              <tr key={r.k} className="khong-bam">
                <td className="trai"><b>{r.k}</b></td><td className="so">{fmt(r.so)}</td><td className="so mo">{tien(r.tbTruoc)}</td><td className="so dam">{tien(r.tbSau)}</td>
                <td><Doi v={r.tang} /></td><td><Doi v={r.xu} /></td><td className={'so ' + (r.rieng >= 0 ? 'xanh' : 'do')}>{diemSo(r.rieng)}</td>
                <td className="so">{(r.them >= 0 ? '+' : '') + tien(r.them)}</td><td className="so">{r.ptSale !== null ? Math.round(r.ptSale * 100) + '%' : '—'}</td>
              </tr>))}
              <tr className="tong khong-bam">
                <td className="trai"><b>Tất cả</b></td><td className="so">{fmt(G.so)}</td><td className="so mo">{tien(G.tbTruoc)}</td><td className="so dam">{tien(G.tbSau)}</td>
                <td><Doi v={G.tang} /></td><td><Doi v={G.xu} /></td><td className={'so ' + (G.rieng >= 0 ? 'xanh' : 'do')}>{diemSo(G.rieng)}</td>
                <td className="so">{(G.them >= 0 ? '+' : '') + tien(G.them)}</td><td className="so">{G.ptSale !== null ? Math.round(G.ptSale * 100) + '%' : '—'}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="sc5-khung">
        <div className="sc5-khung-dau"><h2>Từng cửa hàng<small>{fmt(ds.length)} cửa hàng đã triển khai · bấm một cửa hàng để xem chi tiết</small></h2><NutBang b={bx3} /></div>
        <div className="sc5-bang-o keo" ref={bx3.ref}>
          <table className="sc5-bang sc5-tch">
            <colgroup><col className="c-ten" /><col /><col /><col /><col /><col /><col /><col /><col /><col /><col /></colgroup>
            <thead>
              <tr className="nhom-cot"><th colSpan={3} /><th colSpan={3}>Doanh thu TB / ngày</th><th colSpan={2}>Hiệu quả chiến dịch</th><th colSpan={2}>Hàng sale</th><th>Số lượng TB / ngày</th></tr>
              <tr>
                <Th k="ten" sx={sx} onSx={setSx} trai cls="dinh d0">Cửa hàng</Th>
                <Th k="bat_dau" sx={sx} onSx={setSx}>Triển khai</Th>
                <Th k="n_sau" sx={sx} onSx={setSx}>Số ngày</Th>
                <Th k="tbTruoc" sx={sx} onSx={setSx}>Trước</Th>
                <Th k="tbSau" sx={sx} onSx={setSx}>Sau</Th>
                <Th k="tang" sx={sx} onSx={setSx}>Tăng / giảm</Th>
                <Th k="rieng" sx={sx} onSx={setSx} title="Tăng trưởng của cửa hàng trừ mức tăng của cửa hàng không sale cùng đợt, tính bằng điểm phần trăm"><span className="sc5-th2">Hiệu quả riêng<small>điểm %</small></span></Th>
                <Th k="them" sx={sx} onSx={setSx}>Tăng thêm</Th>
                <Th k="saleNgay" sx={sx} onSx={setSx}>TB / ngày</Th>
                <Th k="ptSale" sx={sx} onSx={setSx}>Tỷ trọng</Th>
                <Th k="slSau" sx={sx} onSx={setSx} title="Số lượng hàng bán trung bình / ngày: trước → sau triển khai">Trước → sau</Th>
              </tr>
            </thead>
            <tbody>{dong.map((x) => (
              <tr key={x.ma} onClick={() => onChon(x.ma)} tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') onChon(x.ma); }}>
                <td className="trai ten dinh d0"><b>{x.ten}</b><small>{[x.kv, x.nhom ? tenNhomSale(x.nhom) : null].filter(Boolean).join(' · ')}</small></td>
                <td className="so">{ddmm(x.bat_dau)}</td>
                <td className="so">{x.n_sau < 3 ? <span className="sc5-the-so vang" title="Mới triển khai, số liệu chưa ổn định">{x.n_sau}</span> : x.n_sau}</td>
                <td className="so mo">{tien(x.tbTruoc)}</td><td className="so dam">{tien(x.tbSau)}</td><td><Doi v={x.tang} /></td>
                <td className={'so ' + (x.rieng >= 0 ? 'xanh' : 'do')}>{diemSo(x.rieng)}</td>
                <td className="so">{(x.them >= 0 ? '+' : '') + tien(x.them)}</td>
                <td className="so">{x.saleNgay ? tien(x.saleNgay) : '—'}</td><td className="so">{x.ptSale !== null ? Math.round(x.ptSale * 100) + '%' : '—'}</td>
                <td className="so">{fmtTb(x.slTruoc)} → <b>{fmtTb(x.slSau)}</b></td>
              </tr>))}</tbody>
          </table>
        </div>
        {d.chua?.length > 0 && <p className="sc5-ghi">Chưa tính {fmt(d.chua.length)} cửa hàng chưa triển khai hoặc triển khai sau {ddmm(d.den)}: {d.chua.map((c) => c.ten + (c.bat_dau ? ` (${ddmm(c.bat_dau)})` : '')).join(', ')}.</p>}
      </section>
    </div>);
}
