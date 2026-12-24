// NEW - 3.243.0: MỘT NGÀY Ở CỬA HÀNG — hình chính của hồ sơ (HoSoNgay.jsx)
//   Trên: đường leo doanh thu, mỗi bậc là một hóa đơn đúng giờ phút; đoạn nằm ngang là lúc không bán được; đường vàng đứt là mức bình thường.
//   Giữa: số hóa đơn và số người có mặt từng giờ. Dưới: thanh ca của từng người, cùng trục giờ.
import { useMemo, useRef, useState } from 'react';
import { fmt, n0 } from '../chung.js';
import { AnhNv, Nhom, chucVu } from './bo.jsx';
import { AnhSp, buocDep, gioChu, gioSo, phutChu, so1, tenDoi, tenSp, tr, useRong } from './hs_chung.jsx';

const HONG = '#D6006C', TEAL = '#1E5F63', DOI = '#3FB6A8', VANG = '#CBA45A';
const TT = { duyet: 'đã duyệt', cho: 'chờ duyệt', chua: 'chưa giải trình', dang_lam: 'đang làm' };

// ca -> khoảng giờ vẽ được; thiếu giờ vào hoặc ra thì suy từ số giờ ước (nét đứt)
export function khoangCa(c, bayGio) {
  let a = gioSo(c.vao), b = gioSo(c.ra); const g = n0(c.gio);
  if (a == null && b == null) return null;
  if (b == null) b = c.tt === 'dang_lam' && bayGio != null ? Math.max(a, bayGio) : a + (g || 0.5);
  if (a == null) a = b - (g || 0.5);
  if (b < a) b += 24;
  return { a, b: Math.min(24, b), tt: c.tt || 'duyet', gio: g, ly_do: c.ly_do, thieu: !c.vao || (!c.ra && c.tt !== 'dang_lam'), chu: `${c.vao || '?'} – ${c.ra || (c.tt === 'dang_lam' ? 'đang làm' : '?')}` };
}

// khung giờ phát trực tiếp của máy chủ (live_phien, không có thì live_gio) -> [{ a, b, phut, don, uoc }] theo giờ thập phân
//   [{ h, phut, don }] = phút phát THẬT trong từng giờ (từ giờ bắt đầu, kết thúc của phiên) · [{ tu: '19:05', den: '22:10', don }] = theo phiên, vẽ đúng giờ phút
//   chỉ có { h, don } = suy từ giờ khách đặt đơn nên phải ghi "ước tính"
export function docLive(ds) {
  return (Array.isArray(ds) ? ds : []).map((x) => {
    if (x?.h != null) return n0(x.phut) > 0 ? { a: +x.h, b: +x.h + 1, phut: n0(x.phut), don: x.don } : n0(x.don) > 0 && x.phut == null ? { a: +x.h, b: +x.h + 1, don: x.don, uoc: true } : null;
    const a = gioSo(x?.tu); let b = gioSo(x?.den); if (a == null || b == null) return null;
    if (b <= a) b = 24;
    return { a, b, don: x.don, phien: true };
  }).filter(Boolean);
}

export default function DongNgay({ d, chonSp }) {
  const khung = useRef(null), W = useRong(khung, 0), hep = W < 620;
  const [re, setRe] = useState(null);          // { t, i } giờ đang rê + hóa đơn gần nhất
  const [chon, setChon] = useState(null);      // chỉ số hóa đơn đang xem
  const bayGio = d.tam_tinh ? gioSo(d.nhip?.den_gio) : null;
  const coDoi = n0(d.tong.dt_doi) > 0, tenD = tenDoi(d.tong.doi);
  const [rieng, setRieng] = useState(false);   // có đội sale: xem riêng cửa hàng cho đường leo không bị ép thấp
  const doi = coDoi && !rieng;

  const nv = useMemo(() => (d.ns || []).map((n) => ({ ...n, kh: (n.ca || []).map((c) => khoangCa(c, bayGio)).filter(Boolean) })), [d, bayGio]);
  const hd = useMemo(() => { let luy = 0; return (d.don || []).map((x, i) => { luy += n0(x.dt); return { ...x, i, t: gioSo(x.gio), luy }; }); }, [d]);
  const hdDoi = useMemo(() => { let luy = 0; return (d.don_doi || []).map(([g, v, sl]) => { luy += n0(v); return { t: gioSo(g), dt: v, sl, luy }; }); }, [d]);
  const iLon = hd.reduce((m, x) => (m == null || n0(x.dt) > n0(hd[m].dt) ? x.i : m), null);

  const h0 = Math.floor(Math.min(8, ...hd.map((x) => x.t), ...hdDoi.map((x) => x.t), ...nv.flatMap((n) => n.kh.map((k) => k.a)).filter((x) => x >= 5)));
  const h1 = Math.ceil(Math.max(22, ...hd.map((x) => x.t), ...nv.flatMap((n) => n.kh.map((k) => k.b))));
  const T = hep ? 40 : 176, P = W - (hep ? 44 : 92);
  const X = (t) => T + ((Math.max(h0, Math.min(h1, t)) - h0) / (h1 - h0)) * (P - T);
  const cuoi = bayGio ?? h1;

  // mức bình thường của cửa hàng: cộng dồn trung bình 28 ngày
  const moc = useMemo(() => { let s = 0; const a = [[h0, 0]]; (d.gio || []).forEach((g) => { s += n0(g.dt_moc_ch); if (g.h + 1 > h0 && g.h < h1) a.push([Math.min(h1, g.h + 1), s]); }); return a; }, [d, h0, h1]);
  const mocCuoi = moc.length ? moc[moc.length - 1][1] : 0;
  const tongQ = n0(d.tong.dt), tongD = n0(d.tong.dt_doi);
  const dinh = Math.max(1, ...hd.map((x) => x.luy), doi ? tongD : 0, mocCuoi) * 1.06;
  const TR = 30, CAO = hep ? 190 : 244, DAY = TR + CAO;
  const Y = (v) => DAY - (Math.max(0, v) / dinh) * CAO;
  const b = buocDep(dinh, 3), vach = []; for (let v = b; v < dinh; v += b) vach.push(v);
  const bac = (ds, het) => { let p = `M${X(h0)} ${Y(0)}`, y = 0; ds.forEach((x) => { p += `H${X(x.t).toFixed(1)}V${Y(x.luy).toFixed(1)}`; y = x.luy; }); return p + `H${X(het).toFixed(1)}` + (y == null ? '' : ''); };
  const maxHd = Math.max(1, ...hd.map((x) => Math.abs(n0(x.dt))));
  const R = (v) => 3.4 + 7 * Math.sqrt(Math.abs(n0(v)) / maxHd);

  // dải giờ
  const YG = DAY + 26, OG = 25, gio = (d.gio || []).filter((g) => g.h >= h0 && g.h < h1);
  const maxDon = Math.max(1, ...gio.map((g) => n0(g.don))), rongO = (P - T) / (h1 - h0);
  const coNguoi = gio.some((g) => n0(g.ng_gio) > 0);
  const daQua = (h) => bayGio == null || h <= bayGio;
  // khung giờ có thể đang phát trực tiếp: một hàng mỏng ngay dưới số người có mặt, để đọc "đông người mà ít khách"
  const live = useMemo(() => docLive(d.live_phien?.length ? d.live_phien : d.live_gio), [d]).filter((x) => x.b > h0 && x.a < h1), coLive = live.length > 0, HL = coLive ? OG : 0, uoc = live.some((x) => x.uoc);
  // phần tô trong ô theo số phút phát; giờ mở đầu một phiên (giờ trước không phát, giờ sau còn phát) thì tô dồn về cuối ô
  const day1 = (x, w) => (x.phut ? Math.max(3, w * Math.min(1, x.phut / 60)) : w), dauPhien = (x) => !!x.phut && !live.some((y) => y.a === x.a - 1) && live.some((y) => y.a === x.a + 1);

  // làn nhân sự, chia nhóm khi có đội sale
  const CO = hep ? 32 : 28, LAN = hep ? 38 : 38; let y = YG + OG * 2 + HL + 16;
  const muc = [];
  const nhom = [[nv.filter((n) => !n.doi), 'Người cửa hàng', d.tong.gio_quay], [nv.filter((n) => n.doi), tenD, d.tong.gio_doi]].filter((g) => g[0].length);
  nhom.forEach(([ds, ten, g]) => { if (nhom.length > 1) { muc.push({ dau: ten, so: ds.filter((n) => n0(n.gio) > 0).length, gio: g, y }); y += 26; } ds.forEach((n) => { muc.push({ n, y }); y += LAN; }); });
  const H = y + 4;

  const di = (e) => {
    const r = khung.current?.getBoundingClientRect(); if (!r) return;
    const x = e.clientX - r.left, yy = e.clientY - r.top; if (x < T - 6 || x > P + 8) { setRe(null); return; }
    const t = h0 + ((x - T) / (P - T)) * (h1 - h0);
    let i = null, gan = 16; if (yy <= DAY + 8) hd.forEach((q) => { const k = Math.abs(X(q.t) - x) + Math.max(0, Math.abs(Y(q.luy) - yy) - 60) / 6; if (k < gan) { gan = k; i = q.i; } });
    setRe({ t: Math.max(h0, Math.min(h1, t)), i });
  };
  const tr0 = d.trong, coTrong = tr0 && n0(tr0.phut) >= (tr0.tu === '08:30' || tr0.den === '21:30' ? 180 : 120) && (hd.length > 0 || hdDoi.length > 0);
  const mocTai = (t) => { let v = 0; moc.forEach(([x, y], i) => { if (x <= t) { const k = moc[i + 1]; v = k ? y + ((k[1] - y) * Math.min(k[0] - x, t - x)) / (k[0] - x || 1) : y; } }); return v; };
  const luyTai = (ds, t) => { let v = 0; ds.forEach((x) => { if (x.t <= t) v = x.luy; }); return v; };
  // nhãn khoảng trống đặt ở mép trên hoặc dưới, chỗ nào xa các đường hơn
  const yNhan = coTrong ? (() => { const a = gioSo(tr0.tu), z = gioSo(tr0.den), cac = [a + 0.05, (a + z) / 2, z - 0.05].flatMap((t) => [Y(luyTai(hd, t)), Y(mocTai(t)), ...(doi ? [Y(luyTai(hdDoi, t))] : [])]); const xa = (yy) => Math.min(...cac.map((c) => Math.abs(c - yy))); return xa(TR + 8) >= xa(DAY - 14) ? TR + 12 : DAY - 10; })() : 0;
  const coMat = re ? nv.filter((n) => n.kh.some((k) => k.tt !== 'chua' && re.t >= k.a && re.t <= k.b)) : [];
  const xem = chon != null ? hd[chon] : iLon != null ? hd[iLon] : null;
  const spCua = (o) => (d.sp || []).find((s) => s.g === o.g && s.cs === o.cs) || (d.sp || []).find((s) => s.g === o.g) || o;
  const nhanLon = xem && (n0(xem.dt) / Math.max(1, tongQ) >= 0.3 || chon != null);
  const buocGio = hep ? 3 : 1;
  const thieu = d.gio_thieu?.h;

  return (
    <div className="nchs-dn">
      <div className="nchs-dn-dau">
      <div className="nchs-dn-cg">
        <span><i className="d-quay" />Doanh thu cửa hàng, mỗi chấm là một đơn</span>
        {doi && <span><i className="d-doi" />{tenD}</span>}
        {mocCuoi > 0 && <span><i className="d-moc" />Bình thường (trung bình 28 ngày trước)</span>}
        {coLive && <span><i className="d-live" />Phát trực tiếp{uoc ? ' (ước tính)' : ''}{live.some((x) => n0(x.don) > 0) ? ', số là đơn TikTok' : ''}</span>}
        {nv.length > 0 && <span><i className="d-duyet" />Giờ đã duyệt</span>}
        {nv.some((n) => n0(n.gio_cho) > 0) && <span><i className="d-cho" />Chờ duyệt</span>}
        {nv.some((n) => n0(n.gio_chua) > 0) && <span><i className="d-chua" />Chưa giải trình</span>}
      </div>
      {coDoi && <Nhom nhan="Đường doanh thu" v={rieng ? 'q' : 'c'} chon={(k) => setRieng(k === 'q')} ds={[['c', 'Cửa hàng và đội sale'], ['q', 'Riêng cửa hàng']]} />}
      </div>
      <div className="nchs-dn-khung" ref={khung} style={{ height: H }} onPointerMove={di} onPointerLeave={() => setRe(null)} onClick={(e) => { di(e); if (re?.i != null) setChon(re.i); }}>
        {W > 0 && (
          <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Diễn biến bán hàng và người có mặt ngày ${d.ngay}`}>
            <defs>
              <pattern id="nchs-cho" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="#FCE7BF" /><rect width="3" height="7" fill="#E9A93A" /></pattern>
              <pattern id="nchs-chua" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="#fff" /><rect width="1.4" height="7" fill="#B9C1C9" /></pattern>
              <linearGradient id="nchs-leo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={HONG} stopOpacity=".16" /><stop offset="1" stopColor={HONG} stopOpacity=".02" /></linearGradient>
            </defs>
            {/* khoảng dài nhất không có hóa đơn */}
            {coTrong && (() => { const a = X(gioSo(tr0.tu)), z = X(gioSo(tr0.den)), giua = (a + z) / 2, rong = z - a; return <g>
              <rect x={a} y={TR - 4} width={Math.max(2, rong)} height={CAO + 4} fill="#F3F1EB" />
              {rong > 188 ? <text x={giua} y={yNhan} textAnchor="middle" className="nchs-t nhe">{phutChu(n0(tr0.phut))} không có đơn</text> : rong > 92 ? <text x={giua} y={yNhan} textAnchor="middle" className="nchs-t nhe">{phutChu(n0(tr0.phut))}</text> : null}
            </g>; })()}
            {vach.map((v) => <g key={v}><line x1={T} x2={P} y1={Y(v)} y2={Y(v)} stroke="#ECEDEF" /><text x={T - 7} y={Y(v) + 4} textAnchor="end" className="nchs-t truc">{tr(v)}</text></g>)}
            <line x1={T} x2={P} y1={DAY} y2={DAY} stroke="#C4CBD2" />
            {/* mưa */}
            {(d.thoi_tiet?.gio || []).filter((g) => n0(g.mua) >= 0.2).map((g) => <rect key={g.h} x={X(g.h) + 1} y={DAY - Math.min(46, 6 + n0(g.mua) * 7)} width={rongO - 2} height={Math.min(46, 6 + n0(g.mua) * 7)} fill="#7FB2DE" opacity=".35"><title>{`Mưa ${fmt(g.mua, 1)} mm lúc ${g.h} giờ`}</title></rect>)}
            {mocCuoi > 0 && <path d={'M' + moc.map(([t, v]) => X(t).toFixed(1) + ' ' + Y(v).toFixed(1)).join('L')} fill="none" stroke={VANG} strokeWidth="2" strokeDasharray="5 5" />}
            {doi && hdDoi.length > 0 && <path d={bac(hdDoi, cuoi)} fill="none" stroke={DOI} strokeWidth="2.4" strokeLinejoin="round" />}
            {hd.length > 0 && <path d={bac(hd, cuoi) + `V${DAY}H${X(h0)}Z`} fill="url(#nchs-leo)" />}
            <path d={hd.length ? bac(hd, cuoi) : `M${X(h0)} ${DAY}H${X(cuoi)}`} fill="none" stroke={HONG} strokeWidth="2.4" strokeLinejoin="round" />
            {hd.map((x) => <circle key={x.so} cx={X(x.t)} cy={Y(x.luy)} r={R(x.dt)} fill={n0(x.dt) < 0 ? '#fff' : HONG} stroke={n0(x.dt) < 0 ? HONG : '#fff'} strokeWidth="2" opacity={(re?.i ?? chon) == null || (re?.i ?? chon) === x.i ? 1 : 0.5} />)}
            {chon != null && hd[chon] && <circle cx={X(hd[chon].t)} cy={Y(hd[chon].luy)} r={R(hd[chon].dt) + 4} fill="none" stroke={TEAL} strokeWidth="2" />}
            {nhanLon && <text x={X(xem.t) + (X(xem.t) > P - 120 ? -(R(xem.dt) + 7) : R(xem.dt) + 7)} y={Math.max(TR + 4, Y(xem.luy) - 9)} textAnchor={X(xem.t) > P - 120 ? 'end' : 'start'} className="nchs-t dam">{tr(xem.dt)}</text>}
            {/* số cuối ngày, tránh chồng nhau */}
            {(() => { const ds = [[tongQ, HONG, 'dam hong'], doi ? [tongD, DOI, 'dam'] : null, mocCuoi > 0 && !bayGio ? [mocCuoi, VANG, 'nhe'] : null].filter(Boolean).map(([v, m, l]) => ({ v, m, l, y: Y(v) })).sort((p, q) => p.y - q.y);
              for (let i = 1; i < ds.length; i += 1) if (ds[i].y - ds[i - 1].y < 16) ds[i].y = ds[i - 1].y + 16;
              const du = ds.length ? ds[ds.length - 1].y - (DAY + 4) : 0; if (du > 0) for (let i = ds.length - 1, tran = DAY + 4; i >= 0; i -= 1) { ds[i].y = Math.min(ds[i].y, tran); tran = ds[i].y - 16; }
              return ds.map((q) => <text key={q.m} x={X(cuoi) + 9} y={q.y + 4} className={'nchs-t ' + q.l}>{hep ? tr(q.v).replace(' tr', '') : tr(q.v)}</text>); })()}
            {bayGio != null && <g><line x1={X(bayGio)} x2={X(bayGio)} y1={TR - 8} y2={H} stroke={TEAL} strokeDasharray="3 3" /><text x={X(bayGio)} y={TR - 13} textAnchor="middle" className="nchs-t dam">Bây giờ {d.nhip?.den_gio}</text></g>}
            {/* trục giờ + dải hóa đơn, người có mặt */}
            {Array.from({ length: h1 - h0 + 1 }, (_, i) => h0 + i).map((h) => <g key={h}><line x1={X(h)} x2={X(h)} y1={DAY} y2={DAY + (h % 3 ? 3 : 6)} stroke="#C4CBD2" />{h % buocGio === 0 && <text x={X(h)} y={DAY + 19} textAnchor="middle" className="nchs-t truc">{h}</text>}</g>)}
            {!hep && <text x={T - 10} y={YG + 17} textAnchor="end" className="nchs-t nhan">Số đơn mỗi giờ</text>}
            {!hep && coNguoi && <text x={T - 10} y={YG + OG + 17} textAnchor="end" className="nchs-t nhan">Người có mặt</text>}
            {gio.map((g) => { const dn = n0(g.don), k = dn / maxDon; return <g key={g.h}>
              <rect x={X(g.h) + 1} y={YG} width={rongO - 2} height={OG - 2} rx="3" fill={dn ? `rgba(30,95,99,${0.12 + 0.68 * k})` : daQua(g.h) ? '#F1F2F3' : 'none'} />
              {dn > 0 && <text x={X(g.h) + rongO / 2} y={YG + 16} textAnchor="middle" className="nchs-t o" style={{ fill: k > 0.45 ? '#fff' : '#14213A' }}>{dn}</text>}
              {coNguoi && n0(g.ng_gio) >= 0.05 && <text x={X(g.h) + rongO / 2} y={YG + OG + 16} textAnchor="middle" className={'nchs-t o' + (thieu === g.h ? ' thieu' : '')}>{hep ? fmt(g.ng_gio) : so1(g.ng_gio)}</text>}
              {thieu === g.h && <rect x={X(g.h) + 1} y={YG - 2} width={rongO - 2} height={OG * 2} rx="5" fill="none" stroke="#E5484D" strokeWidth="1.8" />}
            </g>; })}
            {!hep && coNguoi && thieu != null && <text x={P + 9} y={YG + OG + 16} className="nchs-t thieu">thiếu người</text>}
            {hep && <text x={P + 6} y={YG + 16} className="nchs-t truc">đơn</text>}
            {hep && coNguoi && <text x={P + 6} y={YG + OG + 16} className="nchs-t truc">người</text>}
            {/* khung giờ phát trực tiếp: mỗi giờ một ô, phần tô đậm dài theo số phút phát trong giờ đó; dạng phiên thì vẽ đúng giờ phút như ca làm */}
            {coLive && !hep && <text x={T - 10} y={YG + OG * 2 + 16} textAnchor="end" className="nchs-t nhan">Phát trực tiếp{uoc ? ', ước tính' : ''}</text>}
            {live.map((x) => { const a = X(x.a) + 1, w = Math.max(3, X(x.b) - X(x.a) - 2), gc = x.phien ? `${gioChu(x.a)} – ${gioChu(x.b)}` : `${x.a}–${x.b} giờ`;
              const day = x.phien ? gc + (n0(x.don) > 0 ? ` · ${fmt(x.don)} đơn` : '') : n0(x.don) > 0 ? fmt(x.don) : '', chu = !x.phien || w > day.length * 6.4 + 14 ? day : w > gc.length * 6.4 + 10 ? gc : ''; return <g key={'l' + x.a}>
              <title>{`${gc}: phát trực tiếp${x.uoc ? ' (ước tính)' : x.phut ? ` ${fmt(x.phut)} phút` : ''}${n0(x.don) > 0 ? `, ${fmt(x.don)} đơn TikTok` : ''}`}</title>
              <rect x={a} y={YG + OG * 2} width={w} height={OG - 4} rx="3" fill="#FBF0EA" stroke="#DE9B78" />
              <rect x={dauPhien(x) ? a + w - day1(x, w) : a} y={YG + OG * 2} width={day1(x, w)} height={OG - 4} rx="3" fill="#F0C9B2" />
              {chu && <text x={a + w / 2} y={YG + OG * 2 + 15} textAnchor="middle" className="nchs-t o" style={{ fill: '#6B3210' }}>{chu}</text>}
            </g>; })}
            {coLive && hep && <text x={P + 6} y={YG + OG * 2 + 15} className="nchs-t truc">phát</text>}
            {/* làn từng người */}
            {muc.map((m) => (m.dau
              ? <g key={m.dau}><line x1={0} x2={W} y1={m.y + 3} y2={m.y + 3} stroke="#ECEDEF" /><text x={0} y={m.y + 20} className="nchs-t dam">{m.dau}<tspan className="nhe" dx="8">{fmt(m.so)} người · {so1(m.gio)} giờ công</tspan></text></g>
              : <g key={m.n.ma_nv}>
                <line x1={T} x2={P} y1={m.y + LAN / 2} y2={m.y + LAN / 2} stroke="#F0F1F3" />
                {m.n.kh.map((k, i) => { const a = X(k.a), w = Math.max(4, X(k.b) - a), h = 20, yy = m.y + (LAN - h) / 2;
                  const nen = k.tt === 'cho' ? 'url(#nchs-cho)' : k.tt === 'chua' ? 'url(#nchs-chua)' : m.n.doi ? DOI : TEAL;
                  const sang = k.tt === 'duyet' || k.tt === 'dang_lam', ten = String(m.n.ten || '').trim().split(/\s+/).slice(-2).join(' ');
                  const day = hep ? `${ten} ${k.chu}` : k.chu + (k.tt === 'cho' ? ' · chờ duyệt' : k.tt === 'chua' ? ' · chưa giải trình' : ''), rong = (c) => c.length * 6.5 + 16;
                  const chu = w > rong(day) || i > 0 ? day : hep && w > rong(ten) ? ten : k.chu, rc = rong(chu);
                  return <g key={i}>
                    <rect x={a} y={yy} width={w} height={h} rx="5" fill={nen} stroke={k.tt === 'chua' ? '#9AA5B0' : k.tt === 'cho' ? '#E0A030' : 'none'} strokeDasharray={k.thieu ? '4 3' : undefined}><title>{`${m.n.ten}: ${k.chu}, ${so1(k.gio)} giờ, ${TT[k.tt] || ''}${k.ly_do ? ' (' + k.ly_do + ')' : ''}`}</title></rect>
                    {w > rc && !sang && <rect x={a + 5} y={yy + 3} width={rc - 8} height={h - 6} rx="3" fill="#fff" opacity=".9" />}
                    {w > rc && <text x={a + 9} y={yy + 14} className="nchs-t ca" style={{ fill: sang ? (m.n.doi ? '#0B3235' : '#fff') : '#5B4A1F' }}>{chu}</text>}
                  </g>; })}
                <text x={P + 9} y={m.y + LAN / 2 + 4} className={'nchs-t ' + (n0(m.n.gio) > 0 ? 'dam' : 'nhe')}>{n0(m.n.gio) > 0 ? so1(m.n.gio) + (hep ? '' : ' giờ') : hep ? '0' : 'chưa tính'}</text>
              </g>))}
            {re && <line x1={X(re.t)} x2={X(re.t)} y1={TR - 4} y2={H} stroke="#14213A" strokeOpacity=".35" />}
          </svg>)}
        {W > 0 && muc.filter((m) => m.n).map((m) => (
          <div key={m.n.ma_nv} className="nchs-lan" style={{ top: m.y, height: LAN, width: T - 12 }}>
            <AnhNv nv={m.n} co={CO} phu={m.n.doi ? tenDoi(m.n.doi) : null} />
            {!hep && <span><b>{m.n.ten}</b><small>{chucVu(m.n.chuc_vu)}</small></span>}
          </div>))}
        {re && W > 0 && (
          <div className="nchs-re" style={{ top: TR + 6, ...(X(re.t) > W / 2 ? { right: W - X(re.t) + 12 } : { left: X(re.t) + 12 }) }}>
            {re.i != null ? <><b>{hd[re.i].gio} · {tr(hd[re.i].dt)}</b>{(hd[re.i].dong || []).slice(0, 4).map((o, i) => <span key={i}>{o.sl} × {tenSp(spCua(o))}{o.s ? `, size ${o.s}` : ''}</span>)}{(hd[re.i].dong || []).length > 4 && <span>và {(hd[re.i].dong || []).length - 4} dòng khác</span>}</>
              : <><b>{gioChu(re.t)}</b><span>Cửa hàng tới lúc này: {tr(luyTai(hd, re.t))}</span>{doi && <span>{tenD}: {tr(luyTai(hdDoi, re.t))}</span>}
                {nv.length > 0 && <span>{coMat.length ? `${coMat.length} người có mặt: ${coMat.slice(0, 4).map((n) => String(n.ten).split(' ').slice(-1)[0]).join(', ')}${coMat.length > 4 ? '…' : ''}` : 'Không có người trong ca'}</span>}{live.filter((x) => re.t >= x.a && re.t < x.b).slice(0, 1).map((x) => <span key="l">Phát trực tiếp{x.uoc ? ' (ước tính)' : x.phut ? ` ${fmt(x.phut)} phút trong giờ này` : ''}{n0(x.don) > 0 ? `, ${fmt(x.don)} đơn TikTok` : ''}</span>)}</>}
          </div>)}
      </div>
      {!d.co_ns && <p className="nchs-cho-ns">Đang chờ dữ liệu từng người của ngày này{coNguoi ? '; số người theo giờ ở trên lấy từ tổng giờ công đã duyệt' : ''}.</p>}
      {xem && (
        <div className="nchs-hd">
          <div className="nchs-hd-chu">
            <span>{chon == null || chon === iLon ? 'Đơn lớn nhất' : `Đơn ${chon + 1} trong ${hd.length}`}</span>
            <b>{tr(xem.dt)}</b>
            <small>{xem.gio} · {fmt(xem.sl)} sản phẩm{tongQ > 0 ? ` · ${fmt((n0(xem.dt) / tongQ) * 100)}% doanh thu cửa hàng` : ''}</small>
          </div>
          <div className="nchs-hd-sp">
            {(xem.dong || []).map((o, i) => { const s = spCua(o); return (
              <button key={i} type="button" onClick={() => chonSp(o.g)} title="Xem chi tiết sản phẩm">
                <AnhSp s={s} /><span><b>{tenSp(s)}</b><small>{o.s ? `Size ${o.s} · ` : ''}{fmt(o.sl)} × {tr(n0(o.dt) / (n0(o.sl) || 1))}</small></span>
              </button>); })}
          </div>
          {hd.length > 1 && (
            <div className="nc-buoc">
              <button type="button" aria-label="Đơn trước" disabled={xem.i === 0} onClick={() => setChon(xem.i - 1)}><svg viewBox="0 0 16 16"><path d="M10 3L5 8l5 5" /></svg></button>
              <button type="button" aria-label="Đơn sau" disabled={xem.i === hd.length - 1} onClick={() => setChon(xem.i + 1)}><svg viewBox="0 0 16 16"><path d="M6 3l5 5-5 5" /></svg></button>
            </div>)}
        </div>)}
    </div>
  );
}
