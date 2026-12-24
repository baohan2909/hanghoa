// NEW - 3.243.0: các hình của trang Điều hành — vẽ SVG theo bề rộng thật, mỗi hình một trục
import { useMemo, useRef, useState } from 'react';
import { fmt, n0, ddmm, thuCua, congNgay } from '../chung.js';
import { useRong, buocDep, rongChu, hinhXep, MAU_XEP, tenGon, trTien, dau, nghin, chuPt, CHE_DO } from './ncdh_chung.jsx';

/* ---------- 1. Đường 35 ngày, đổ vào con số của kỳ ----------
   ds: ngay[] · tu, den: kỳ xem · muc: mức của kỳ (TB/ngày) · chinh / phu: mốc { dt, ten, tu, den } */
export function BdKy({ ds, tu, den, muc, chinh, phu, tamTinh, cao = 286, bam }) {
  const [ref, W] = useRong();
  const svg = useRef(null);
  const [i, setI] = useState(null);
  const cham = useRef(null);
  const n = ds.length, coDoi = ds.some((x) => n0(x.dt_doi) > 0);
  const diem = (x) => (x.dt_diem != null ? x.dt_diem : n0(x.dt) + n0(x.dt_doi));
  // sự kiện: gộp ngày liền nhau cùng tên thành một đoạn
  const suKien = useMemo(() => {
    const o = [];
    ds.forEach((x, k) => { if (!x.sk) return; const c = o[o.length - 1]; if (c && c.ten === x.sk && c.b === k - 1) c.b = k; else o.push({ ten: x.sk, a: k, b: k }); });
    return o;
  }, [ds]);
  if (!n) return null;
  const hep = W < 520, trai = hep ? 32 : 40, phai = W - (hep ? 10 : 14), tren = 18;
  const X = (k) => (n <= 1 ? phai : trai + (k * (phai - trai)) / (n - 1));
  // xếp nhãn sự kiện vào tối đa 2 hàng, ưu tiên sự kiện gần nhất; không đủ chỗ thì chỉ còn vạch
  const hang = [[], []], nhanSk = [];
  [...suKien].reverse().forEach((s) => {
    if (/^ngày lương/i.test(s.ten)) { nhanSk.push({ ...s, h: -1 }); return; }   // ngày lương lặp lại hằng tuần: chỉ đánh dấu, tên hiện khi rê
    const r = rongChu(s.ten, 12, 500) + 10, giua = (X(s.a) + X(s.b)) / 2, x0 = Math.max(trai, Math.min(phai - r, giua - r / 2));
    const h = hang.findIndex((g) => g.every((q) => x0 + r < q[0] || x0 > q[1]));
    if (h >= 0) hang[h].push([x0, x0 + r]);
    nhanSk.push({ ...s, h, x: x0 + 5 });
  });
  const soHang = hang.filter((h) => h.length).length, duoi = cao - 24 - (suKien.length ? 8 + soHang * 17 : 0);
  const kyA = ds.findIndex((x) => x.ngay >= tu), kyB = ds.findLastIndex ? ds.findLastIndex((x) => x.ngay <= den) : n - 1;
  const tron = ds.filter((x, k) => !(tamTinh && k === n - 1));
  const gt = tron.flatMap((x) => (coDoi ? [x.dt, diem(x)] : [x.dt])).concat([muc, chinh?.dt, phu?.dt]).filter((v) => v > 0);
  const ma = Math.max(1, ...gt) / 1e6, mi = Math.min(...gt) / 1e6, khoi = mi > ma * 0.45 && !coDoi ? mi * 0.82 : 0;
  const b = buocDep(ma - khoi, 3), D = Math.floor(khoi / b) * b, T = Math.max(ma * 1.04, D + b);
  const Y = (v) => duoi - ((v / 1e6 - D) / (T - D || 1)) * (duoi - tren);
  const duong = (f, den1) => ds.slice(0, den1).map((x, k) => (k ? 'L' : 'M') + X(k).toFixed(1) + ' ' + Math.min(duoi, Y(f(x))).toFixed(1)).join('');
  const cuoi = tamTinh ? n - 1 : n, yKy = Math.min(duoi, Y(muc));
  const ticks = []; for (let v = D; v <= T + 1e-9; v += b) ticks.push(v);
  const doanMoc = (m) => { if (!m?.tu) return null; const a = ds.findIndex((x) => x.ngay >= m.tu && x.ngay <= m.den); if (a < 0) return null; let z = a; while (z + 1 < n && ds[z + 1].ngay <= m.den) z++; return [X(a), X(z)]; };
  const dp = doanMoc(phu);
  // mốc cùng thứ của kỳ 1 ngày: khoanh đúng 4 ngày đã dùng để tính
  const bonNgay = tu === den ? [7, 14, 21, 28].map((k) => ds.findIndex((x) => x.ngay === congNgay(den, -k))).filter((k) => k >= 0) : [];
  const tim = (e) => { const r = svg.current.getBoundingClientRect(); return Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left - trai) / (phai - trai)) * (n - 1)))); };
  const phim = (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); setI((k) => Math.max(0, Math.min(n - 1, (k ?? n - 1) + (e.key === 'ArrowLeft' ? -1 : 1)))); }
    if (e.key === 'Enter' && i != null) bam(ds[i].ngay);
  };
  const buocNhan = hep ? 14 : 7;
  const o = i != null ? ds[i] : null;
  return (
    <div className="ncdh-ky" ref={ref}>
      {W > 0 && (
        <svg ref={svg} width={W} height={cao} role="group" tabIndex={0} aria-label="Doanh thu 35 ngày. Phím trái, phải để chọn ngày, Enter để mở ngày đó."
          onPointerMove={(e) => { if (e.pointerType === 'mouse') setI(tim(e)); }} onPointerLeave={(e) => { if (e.pointerType === 'mouse') setI(null); }} onKeyDown={phim} onBlur={() => setI(null)}
          onPointerDown={(e) => { cham.current = e.pointerType; }}
          onClick={(e) => { const k = tim(e); if (cham.current !== 'mouse' && k !== i) { setI(k); return; } bam(ds[k].ngay); }}>
          {kyB > kyA && <rect x={X(kyA) - 4} width={X(kyB) - X(kyA) + 8} y={tren - 8} height={duoi - tren + 8} rx="6" className="ncdh-ky-nen" />}
          {ticks.map((v) => <g key={v}><line x1={trai} x2={phai} y1={Y(v * 1e6)} y2={Y(v * 1e6)} className={v === D ? 'ncdh-truc' : 'ncdh-luoi'} /><text x={trai - 7} y={Y(v * 1e6) + 4} textAnchor="end" className="ncdh-tk">{fmt(v)}</text></g>)}
          {nhanSk.map((s) => <g key={s.ten + s.a} className="ncdh-sk"><path d={`M${X(s.a) - 3} ${duoi + 24}H${X(s.b) + 3}`} />{s.h >= 0 && <text x={s.x} y={duoi + 40 + s.h * 17}>{s.ten}</text>}</g>)}
          {ds.map((x, k) => ((n - 1 - k) % buocNhan === 0) && <text key={x.ngay} x={k === n - 1 ? phai + 4 : X(k)} y={duoi + 17} textAnchor={k === n - 1 ? 'end' : 'middle'} className={'ncdh-tk' + (k === n - 1 ? ' dam' : '')}>{thuCua(x.ngay)} {ddmm(x.ngay)}</text>)}
          {chinh?.dt > 0 && <line x1={trai} x2={phai} y1={Y(chinh.dt)} y2={Y(chinh.dt)} className="ncdh-moc" />}
          {phu?.dt > 0 && <g className="ncdh-mocphu"><line x1={dp ? dp[1] : trai} x2={phai} y1={Y(phu.dt)} y2={Y(phu.dt)} />{dp && <line x1={dp[0]} x2={Math.max(dp[1], dp[0] + 5)} y1={Y(phu.dt)} y2={Y(phu.dt)} className="day" />}</g>}
          {coDoi && <path d={duong(diem, cuoi)} className="ncdh-dg diem" />}
          <path d={duong((x) => x.dt, cuoi)} className="ncdh-dg" />
          {tamTinh && n > 1 && <path d={`M${X(n - 2)} ${Y(ds[n - 2].dt)}L${X(n - 1)} ${yKy}`} className="ncdh-dg dut" />}
          {bonNgay.map((k) => <circle key={k} cx={X(k)} cy={Y(ds[k].dt)} r="4.5" className="ncdh-vong" />)}
          {kyB > kyA ? <line x1={X(kyA)} x2={X(kyB)} y1={yKy} y2={yKy} className="ncdh-mucky" /> : null}
          {o && <g><line x1={X(i)} x2={X(i)} y1={tren - 6} y2={duoi} className="ncdh-re" /><circle cx={X(i)} cy={Math.min(duoi, Y(o.dt))} r="4.5" className="ncdh-diem-re" /></g>}
          <circle cx={X(kyB > kyA ? kyB : kyA < 0 ? n - 1 : kyA)} cy={yKy} r="6.5" className="ncdh-diemky" />
        </svg>)}
      {o && (
        <div className="ncdh-tt" style={X(i) > W * 0.6 ? { right: W - X(i) + 12 } : { left: X(i) + 12 }}>
          <b>{thuCua(o.ngay)} {ddmm(o.ngay)}{o.sk ? ', ' + o.sk : ''}</b>
          <span>Cửa hàng <em>{trTien(o.dt)}</em></span>
          {coDoi && <span>Đội sale tại cửa hàng <em>{trTien(diem(o) - o.dt)}</em></span>}
          <span>Số đơn <em>{fmt(o.don)}</em></span>
          <small>{cham.current && cham.current !== 'mouse' ? 'Chạm lần nữa để xem ngày này' : 'Bấm để xem ngày này'}</small>
        </div>)}
    </div>);
}

/* ---------- 2. Cầu tăng giảm: đi từ mức thường lệ tới kỳ này; mỗi bước dương sang phải, âm sang trái ---------- */
export function CauLech({ tu, den, buoc, tenTu, tenDen }) {
  const [ref, W, C] = useRong();
  const hep = W < 560, cotTen = hep ? 0 : 196, H = 24, dauC = 46, n = Math.max(1, buoc.length);
  // màn rộng: hình giãn theo chiều cao ô bên cạnh, mỗi bước tối đa 140px
  const R = hep ? 66 : Math.max(50, Math.min(140, Math.floor((C - dauC) / n))), cao = dauC + n * R;
  let c = tu; const cac = buoc.map((b) => { const a = c; c += b.v; return { ...b, a, b: c }; });
  const gt = [tu, den, ...cac.flatMap((x) => [x.a, x.b])], mi = Math.min(...gt), ma = Math.max(...gt), rong = ma - mi || 1;
  const x0 = cotTen + 20, x1 = W - 14, X = (v) => x0 + ((v - mi) / rong) * (x1 - x0);
  const xT = X(tu), xD = X(den), chT = `${tenTu} ${trTien(tu)}`, chD = `${tenDen} ${trTien(den)}`;
  const rT = rongChu(chT, 12.5, 600) + 4, rD = rongChu(chD, 12.5, 700) + 4;
  // hai nhãn đầu cầu: đặt về hai phía của nhau, không bao giờ chồng
  const phaiHon = den >= tu; const kT = phaiHon ? Math.max(rT, Math.min(xT + 4, W)) : Math.min(W - rT, xT - 4), kD = phaiHon ? Math.min(W - rD, xD - 4) : Math.max(rD, xD + 4);
  const chong = phaiHon ? kT + 14 > kD : kD + 14 > kT;
  return (
    <div className={'ncdh-cau' + (hep ? ' hep' : '')} ref={ref} style={hep ? undefined : { minHeight: dauC + n * 58 }}>
      {W > 0 && (
        <svg width={W} height={cao} role="img" aria-label={`${chT}; ${cac.map((x) => `${x.ten} ${dau(x.v, trTien)}`).join('; ')}; ${chD}`}>
          {/* màn hẹp: tên bước nằm trên thanh nên hai vạch chỉ vẽ ngang tầm từng thanh, không cắt qua chữ */}
          {(hep ? cac.map((_, k) => { const y = dauC + k * R + Math.round((R - H) / 2) + 9; return [y - 3, y + H + 3]; }) : [[36, cao - 6]]).map(([p, q]) => <g key={p}><line x1={xT} x2={xT} y1={p} y2={q} className="ncdh-moc" /><line x1={xD} x2={xD} y1={p} y2={q} className="ncdh-cau-den" /></g>)}
          <text x={kT} y={chong ? 13 : 26} textAnchor={phaiHon ? 'end' : 'start'} className="ncdh-nh">{chT}</text>
          <text x={kD} y={chong ? 32 : 26} textAnchor={phaiHon ? 'start' : 'end'} className="ncdh-nh dam">{chD}</text>
          {cac.map((s, k) => {
            const y = dauC + k * R + (hep ? Math.round((R - H) / 2) + 9 : Math.round((R - H) / 2)), a = X(s.a), b = X(s.b), w = Math.max(2, Math.abs(b - a)), nhoQua = Math.abs(s.v) < rong * 0.004;
            const chu = dau(s.v, trTien), rc = rongChu(chu, 13, 700) + 8, p = s.v >= 0;
            // số nằm trong thanh nếu đủ chỗ, không thì đứng phía ngoài đầu thanh; phía ngoài hết chỗ thì sang đầu kia
            const trong = w > rc + 14, phaiNgoai = p ? Math.max(a, b) + 7 + rc < W : Math.min(a, b) - 7 - rc < cotTen;
            const tx = trong ? (p ? Math.max(a, b) - 8 : Math.min(a, b) + 8) : phaiNgoai ? Math.max(a, b) + 7 : Math.min(a, b) - 7, neo = trong ? (p ? 'end' : 'start') : phaiNgoai ? 'start' : 'end';
            return (
              <g key={s.k}>
                <text x="0" y={hep ? y - 8 : y + 9} className="ncdh-cau-ten vien">{s.ten}</text>
                {s.phu && <text x={hep ? W : 0} y={hep ? y - 8 : y + 26} textAnchor={hep ? 'end' : 'start'} className="ncdh-tk vien">{s.phu}</text>}
                {k + 1 < cac.length && <line x1={b} x2={b} y1={y + H} y2={y + R} className="ncdh-noi" />}
                <rect x={Math.min(a, b)} y={y} width={w} height={H} rx="4" fill={nhoQua ? '#B9C1C9' : p ? '#2FB36B' : '#E5484D'} />
                <text x={tx} y={y + 17} textAnchor={neo} className={'ncdh-cau-v' + (trong ? (p ? '' : ' trang') : ' vien')}>{chu}</text>
              </g>);
          })}
        </svg>)}
    </div>);
}

/* ---------- 4. Ma trận: tăng trưởng (ngang) × doanh thu mỗi giờ công (dọc, thang nhân) ---------- */
export const VUNG = {
  tp: { ten: 'Tăng, bán tốt mỗi giờ công', viec: 'Nên xem cách làm ở đây để áp dụng cho cửa hàng khác.' },
  tt: { ten: 'Giảm, vẫn bán tốt mỗi giờ công', viec: 'Không phải do thừa người; nên xem lượng khách và hàng còn đủ không.' },
  dp: { ten: 'Tăng, còn tốn giờ công', viec: 'Bán tốt lên nhưng nên xem lại số giờ công.' },
  dt: { ten: 'Giảm và tốn giờ công', viec: 'Nên xem lịch làm và hàng bán ở những cửa hàng này trước.' },
};
export const vungCua = (x, y, tb) => (y >= tb ? 't' : 'd') + (x >= 0 ? 'p' : 't');
export function MaTran({ ds, tb, moc, vung, datVung, moCh }) {
  const [ref, W, , chu] = useRong();
  const [o, setO] = useState(null);
  const svg = useRef(null);
  const hep = W < 560, cao = hep ? 400 : 440, trai = hep ? 38 : 48, phai = W - 10, tren = 28, duoi = cao - 44;
  const { nut, xs, ys, X, Y, X0, Yb } = useMemo(() => {
    if (!W) return { nut: [] };
    const xx = ds.map((c) => c.x).sort((a, b) => a - b), q = (p) => xx[Math.round((xx.length - 1) * p)] ?? 0;
    // trục ngang ôm phần lớn cửa hàng; cửa hàng vượt khung đứng sát mép kèm dấu mũi
    const xa = -Math.min(100, Math.max(40, Math.ceil(-q(0.04) / 20) * 20)), xb = Math.min(300, Math.max(40, Math.ceil(q(0.9) / 20) * 20));
    const yy = ds.map((c) => c.y).filter((v) => v > 0), ya = Math.max(5e3, Math.min(tb * 0.4, Math.min(...yy, tb))), yb = Math.max(tb * 2.2, ...yy) * 1.12;
    const X = (v) => trai + ((Math.max(xa, Math.min(xb, v)) - xa) / (xb - xa)) * (phai - trai), L = (v) => Math.log(Math.max(ya, Math.min(yb, v)));
    const Y = (v) => duoi - ((L(v) - Math.log(ya)) / (Math.log(yb) - Math.log(ya))) * (duoi - tren);
    const mx = Math.max(1, ...ds.map((c) => c.dt)), rM = hep ? 15 : 21;
    const nut = ds.map((c) => { const r = Math.max(4.5, Math.sqrt(c.dt / mx) * rM); return { ...c, r, X: Math.max(trai + r, Math.min(phai - r, X(c.x))), Y: Math.max(tren + r, Math.min(duoi - r, Y(c.y))), ngoai: c.x > xb ? 1 : c.x < xa ? -1 : 0 }; }).sort((a, b) => b.r - a.r);
    // nhãn: báo động lớn trước, rồi doanh thu cao; thử 6 vị trí quanh bong bóng, không chỗ nào trống thì bỏ nhãn (tên vẫn có ở danh sách bên cạnh)
    const hop = nut.map((c) => [c.X - c.r, c.Y - c.r, c.X + c.r, c.Y + c.r]), dat = [[X(0) - 2, tren, X(0) + 2, duoi]];
    const cham = (a, k) => a[0] < k[2] && a[2] > k[0] && a[1] < k[3] && a[3] > k[1];
    [...nut].sort((a, b) => (b.xep === 'bao_dong') - (a.xep === 'bao_dong') || b.dt - a.dt).slice(0, hep ? 53 : 34).forEach((c) => {
      const w = rongChu(tenGon(c.ten), 11.5, 500) + 4, h = 14, m = c.r + 3;
      const thu = [[c.X + m, c.Y - 7, 'start'], [c.X - m - w, c.Y - 7, 'end'], [c.X - w / 2, c.Y - m - h, 'middle'], [c.X - w / 2, c.Y + m, 'middle'], [c.X + m * 0.75, c.Y - m - 7, 'start'], [c.X + m * 0.75, c.Y + m - 6, 'start']];
      for (const [x, y] of thu) {
        const bx = [x, y, x + w, y + h];
        if (x < trai + 2 || x + w > phai || y < tren || y + h > duoi - 2) continue;
        if (dat.some((k) => cham(bx, k)) || hop.some((k, j) => nut[j] !== c && cham(bx, k))) continue;
        dat.push(bx); c.nhan = [x + 2, y + 11]; break;
      }
    });
    const xs = []; const bx = buocDep(xb - xa, hep ? 4 : 6); for (let v = Math.ceil(xa / bx) * bx; v <= xb; v += bx) xs.push(v);
    const ys = [10e3, 20e3, 50e3, 100e3, 200e3, 500e3, 1e6].filter((v) => v > ya * 1.05 && v < yb && Math.abs(Y(v) - Y(tb)) > 13);
    return { nut, xs, ys, X, Y, X0: X(0), Yb: Y(tb) };
  }, [ds, tb, W, hep, trai, phai, tren, duoi, chu]);   // eslint-disable-line react-hooks/exhaustive-deps
  const gan = (e) => { const r = svg.current.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let t = null, kc = 1e9; nut.forEach((c) => { const d = Math.hypot(c.X - x, c.Y - y) - c.r; if (d < kc) { kc = d; t = c; } }); return kc < 14 ? t : null; };
  const vungXY = (e) => { const r = svg.current.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; return (y < Yb ? 't' : 'd') + (x >= X0 ? 'p' : 't'); };
  const O = (k) => { const l = k[1] === 'p', t = k[0] === 't'; return { x: l ? X0 : trai, y: t ? tren : Yb, width: l ? phai - X0 : X0 - trai, height: t ? Yb - tren : duoi - Yb }; };
  return (
    <div className="ncdh-mt" ref={ref}>
      {W > 0 && (
        <svg ref={svg} width={W} height={cao} role="group" aria-label="Doanh thu tăng giảm và doanh thu mỗi giờ công của từng cửa hàng" style={{ cursor: 'pointer' }}
          onPointerMove={(e) => setO(gan(e))} onPointerLeave={() => setO(null)} onClick={(e) => { const c = gan(e); if (c) moCh(c.ma); else datVung(vungXY(e)); }}>
          {O(vung).width > 0 && <rect {...O(vung)} className="ncdh-mt-vung" rx="8" />}
          {ys.map((v) => <g key={v}><line x1={trai} x2={phai} y1={Y(v)} y2={Y(v)} className="ncdh-luoi" /><text x={trai - 7} y={Y(v) + 4} textAnchor="end" className="ncdh-tk">{nghin(v)}</text></g>)}
          <line x1={trai} x2={phai} y1={duoi} y2={duoi} className="ncdh-truc" />
          {xs.map((v) => <text key={v} x={X(v)} y={duoi + 17} textAnchor="middle" className="ncdh-tk">{v === 0 ? '0%' : chuPt(v)}</text>)}
          <line x1={X0} x2={X0} y1={tren - 4} y2={duoi} className="ncdh-truc dam" />
          <line x1={trai} x2={phai} y1={Yb} y2={Yb} className="ncdh-moc" /><text x={trai - 7} y={Yb + 4} textAnchor="end" className="ncdh-tk dam">{nghin(tb)}</text>
          <text x={trai} y="13" className="ncdh-tk">Doanh thu mỗi giờ công</text>
          <text x={phai} y={cao - 8} textAnchor="end" className="ncdh-tk">Tổng cửa hàng và đội sale, so với {moc}</text>
          {nut.map((c) => <g key={c.ma} opacity={o && o.ma !== c.ma ? 0.45 : 1}><path d={hinhXep(c.xep, c.X, c.Y, c.r)} fill={MAU_XEP[c.xep]} fillOpacity=".82" stroke="#fff" strokeWidth="1.5" />
            {c.ngoai !== 0 && <path d={c.ngoai > 0 ? `M${c.X - 2.5} ${c.Y - 4}l4 4-4 4` : `M${c.X + 2.5} ${c.Y - 4}l-4 4 4 4`} className="ncdh-mt-mui" />}</g>)}
          {nut.map((c) => c.nhan && (!o || o.ma === c.ma) && <text key={c.ma} x={c.nhan[0]} y={c.nhan[1]} className="ncdh-mt-nh">{tenGon(c.ten)}</text>)}
          {o && <path d={hinhXep(o.xep, o.X, o.Y, o.r + 3)} className="ncdh-mt-chon" />}
        </svg>)}
      {o && (
        <div className="ncdh-tt" style={{ top: Math.max(0, Math.min(cao - 120, o.Y - 40)), ...(o.X > W * 0.55 ? { right: W - o.X + o.r + 10 } : { left: o.X + o.r + 10 }) }}>
          <b>{tenGon(o.ten)}</b><span>Cửa hàng và đội sale <em>{trTien(o.dt)}</em></span><span>So với {moc} <em>{chuPt(o.x)}</em></span><span>Mỗi giờ công <em>{nghin(o.y)}</em></span>{CHE_DO[o.che_do] && <span>{CHE_DO[o.che_do][0]}</span>}<small>Bấm để mở hồ sơ</small>
        </div>)}
    </div>);
}

/* ---------- 5. Người có mặt và nhịp bán: hai hình chung trục giờ, mỗi hình một thước đo ----------
   g: [{h, ng, nen, ngMoc, g, loai:'thua'|'thieu'|null}] · nen: số người nên có (máy chủ tính, tổng giờ công giữ nguyên) · tb: doanh thu mỗi giờ công cả ngày · doan: [{loai, a, b}] */
export function NhipGio({ g, tb, doan, moc }) {
  const [ref, W] = useRong();
  const [i, setI] = useState(null);
  if (!g.length) return null;
  const chuVach = g.some((x) => x.nen > 0) ? 'Số người nên có' : moc[0].toUpperCase() + moc.slice(1);
  const coNen = g.some((x) => x.nen > 0), hep = W < 560, trai = 40, phai = W - 4, o = (phai - trai) / g.length, bw = Math.min(26, o * 0.62), X = (k) => trai + o * (k + 0.5);
  const A = { t: 26, d: 124 }, B = { t: 172, d: 296 }, cao = doan.length ? 346 : 322;
  const mA = Math.max(1, ...g.map((x) => Math.max(x.ng, coNen ? n0(x.nen) : x.ngMoc))), bA = buocDep(mA, 2), tA = Math.ceil(mA / bA) * bA, YA = (v) => A.d - (v / tA) * (A.d - A.t);
  const mB = Math.max(1, tb, ...g.map((x) => x.g || 0)) / 1000, bB = buocDep(mB, 3), tB = Math.ceil(mB / bB) * bB, YB = (v) => B.d - (v / 1000 / tB) * (B.d - B.t);
  const cot = (x, y, d, w) => { const h = d - y, r = Math.min(4, h, w / 2); return h <= 0 ? '' : `M${x} ${d}V${y + r}q0 ${-r} ${r} ${-r}h${w - 2 * r}q${r} 0 ${r} ${r}V${d}Z`; };
  const bac = (v, b, t) => { const a = []; for (let k = 0; k <= t + 1e-9; k += b) a.push(k); return a; };
  // nhãn dưới trục giờ; nhãn sau đè lên nhãn trước thì bỏ, dải màu vẫn giữ
  const nhan = []; doan.forEach((d) => { const chu = d.loai === 'thua' ? 'Thừa người' : 'Thiếu người', r = rongChu(chu, 12, 700) / 2 + 3, x = Math.max(trai + r, Math.min(phai - r, (X(d.a) + X(d.b)) / 2)); if (!nhan.length || x - r > nhan[nhan.length - 1].x + nhan[nhan.length - 1].r) nhan.push({ ...d, chu, x, r }); });
  return (
    <div className="ncdh-nhip" ref={ref} onPointerLeave={() => setI(null)}>
      {W > 0 && (
        <svg width={W} height={cao} role="img" aria-label="Số người có mặt và doanh thu mỗi giờ công theo khung giờ"
          onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(), k = Math.floor((e.clientX - r.left - trai) / o); setI(k >= 0 && k < g.length ? k : null); }}
          onPointerDown={(e) => { const r = e.currentTarget.getBoundingClientRect(), k = Math.floor((e.clientX - r.left - trai) / o); setI(k >= 0 && k < g.length ? k : null); }}>
          {doan.map((d) => <rect key={d.a} x={X(d.a) - o / 2 + 1} width={o * (d.b - d.a + 1) - 2} y={A.t - 6} height={cao - A.t + 6} rx="8" className={'ncdh-nhip-doan ' + d.loai} />)}
          <text x="0" y="12" className="ncdh-nh">Người có mặt</text>
          <g transform={`translate(${phai - rongChu(chuVach, 12, 500) - 26} 0)`}><line x1="0" x2="18" y1="8" y2="8" stroke={coNen ? '#14213A' : '#CBA45A'} strokeWidth="2" /><text x="24" y="12" className="ncdh-tk">{chuVach}</text></g>
          {bac(0, bA, tA).map((v) => <g key={v}><line x1={trai} x2={phai} y1={YA(v)} y2={YA(v)} className={v ? 'ncdh-luoi' : 'ncdh-truc'} /><text x={trai - 7} y={YA(v) + 4} textAnchor="end" className="ncdh-tk">{fmt(v)}</text></g>)}
          {g.map((x, k) => <g key={x.h} opacity={i == null || i === k ? 1 : 0.5}><path d={cot(X(k) - bw / 2, YA(x.ng), A.d, bw)} fill="#3FB6A8" />{(coNen ? x.nen : x.ngMoc) > 0 && <line x1={X(k) - bw / 2 - 3} x2={X(k) + bw / 2 + 3} y1={YA(coNen ? x.nen : x.ngMoc)} y2={YA(coNen ? x.nen : x.ngMoc)} stroke={coNen ? '#14213A' : '#CBA45A'} strokeWidth="2" />}</g>)}
          <text x="0" y={B.t - 18} className="ncdh-nh">Doanh thu mỗi giờ công</text>
          {bac(0, bB, tB).map((v) => <g key={v}><line x1={trai} x2={phai} y1={YB(v * 1000)} y2={YB(v * 1000)} className={v ? 'ncdh-luoi' : 'ncdh-truc'} /><text x={trai - 7} y={YB(v * 1000) + 4} textAnchor="end" className="ncdh-tk">{v ? fmt(v) + 'k' : '0'}</text></g>)}
          {g.map((x, k) => <path key={x.h} opacity={i == null || i === k ? 1 : 0.5} d={cot(X(k) - bw / 2, YB(x.g || 0), B.d, bw)} fill={x.loai === 'thua' ? '#E5484D' : x.loai === 'thieu' ? '#1E5F63' : '#A9B8BD'} />)}
          <line x1={trai} x2={phai} y1={YB(tb)} y2={YB(tb)} className="ncdh-tbn" />
          <text x={trai + 4} y={YB(tb) - 6} className="ncdh-tk dam vien">Trung bình cả ngày {nghin(tb)}</text>
          {nhan.map((d) => <text key={d.a} x={d.x} y={cao - 9} textAnchor="middle" className={'ncdh-nhip-nh ' + d.loai}>{d.chu}</text>)}
          {g.map((x, k) => (!hep || k % 2 === 0) && <text key={x.h} x={X(k)} y={B.d + 18} textAnchor="middle" className="ncdh-tk">{x.h}h</text>)}
        </svg>)}
      {i != null && g[i] && (
        <div className="ncdh-tt" style={X(i) > W * 0.6 ? { right: W - X(i) + 18 } : { left: X(i) + 18 }}>
          <b>{g[i].h} – {g[i].h + 1} giờ</b><span>Người có mặt <em>{fmt(g[i].ng, 0)}</em></span>{g[i].nen > 0 && <span>Nên có <em>{fmt(g[i].nen, 0)}</em></span>}<span>{moc[0].toUpperCase() + moc.slice(1)} <em>{fmt(g[i].ngMoc, 0)}</em></span><span>Doanh thu <em>{trTien(g[i].dt)}</em></span><span>Mỗi giờ công <em>{nghin(g[i].g)}</em></span>
        </div>)}
    </div>);
}

/* ---------- 7. Khảm bốn nhóm hàng: diện tích đúng bằng doanh thu; bề ngang = Mũ bảo hiểm / Nón vải, bề dọc = hàng chính / hàng sale ---------- */
const MAU_O = { bh_c: ['#1E5F63', '#fff'], bh_s: ['#3FB6A8', '#0E3336'], nv_c: ['#B8873A', '#fff'], nv_s: ['#E6CF9F', '#4A3510'] };
export function Kham({ o, cao = 158 }) {
  const [ref, W] = useRong();
  const v = Object.fromEntries(o.map((x) => [x.k, x])), T = o.reduce((s, x) => s + n0(x.dt), 0) || 1, G = 3;
  const cot = [['Mũ bảo hiểm', 'bh_c', 'bh_s'], ['Nón vải', 'nv_c', 'nv_s']].map(([ten, a, b]) => ({ ten, a: v[a] || {}, b: v[b] || {}, t: n0(v[a]?.dt) + n0(v[b]?.dt) })).filter((c) => c.t > 0);
  let x = 0;
  return (
    <div className="ncdh-kham" ref={ref} style={{ height: cao + 24 }}>
      {W > 0 && cot.map((c) => {
        const w = ((W - G * (cot.length - 1)) * c.t) / T, trai = x; x += w + G;
        const hA = n0(c.a.dt) > 0 && n0(c.b.dt) > 0 ? ((cao - G) * n0(c.a.dt)) / c.t : n0(c.a.dt) > 0 ? cao : 0;
        return (
          <div key={c.ten} className="ncdh-kham-cot" style={{ left: trai, width: w }}>
            <span className="ncdh-kham-ten">{c.ten} {fmt((c.t / T) * 100, 0)}%</span>
            {[[c.a, hA, 'Hàng chính'], [c.b, cao - hA - (hA > 0 && hA < cao ? G : 0), 'Hàng sale']].map(([p, h, ten]) => n0(p.dt) > 0 && (
              <div key={p.k} className="ncdh-kham-o" style={{ height: h, background: MAU_O[p.k][0], color: MAU_O[p.k][1] }} title={`${p.ten}: ${trTien(p.dt)}, ${fmt(p.sl)} sản phẩm`}>
                {h > 40 && <b>{fmt((p.dt / T) * 100, 0)}%</b>}
                {h > 22 && w > 84 && <span>{ten}{w > 190 && h > 40 ? `, ${fmt(p.sl)} sản phẩm` : ''}</span>}
              </div>))}
          </div>);
      })}
    </div>);
}
