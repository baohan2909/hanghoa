// NEW - 3.246.0: BÁO CÁO TOÀN DIỆN KHU VỰC (bản 2) — phần 2/3: các khối dùng chung (tiêu đề chương, nhận xét, bảng, hình nhỏ).
import { M, KHO, R } from './ve.js';
export const coSo = (v) => v !== null && v !== undefined && v !== '' && Number.isFinite(Number(v));
export const n0 = (v) => (coSo(v) ? Number(v) : 0);
export const so = (v, le = 0) => { if (!coSo(v)) return '—'; const a = Math.abs(Number(v)).toFixed(le).split('.'), g = a[0].replace(/\B(?=(\d{3})+$)/g, '.'); const am = Number(v) < 0 && Number(Math.abs(v).toFixed(le)) !== 0; return (am ? '−' : '') + g + (le ? ',' + a[1] : ''); };
export const tr = (v, le = 1) => (coSo(v) ? so(Number(v) / 1e6, le) : '—');            // triệu
export const ng = (v) => (coSo(v) ? so(Number(v) / 1e3) : '—');                        // nghìn
export const gio1 = (v) => (coSo(v) ? so(v, 1) : '—');
export const pt = (v, le = 0) => { if (!coSo(v)) return '—'; const x = Number(v); if (x >= 200) return `gấp ${so((x + 100) / 100)} lần`; const t = so(Math.abs(x), Math.abs(x) < 10 && le === 0 && Math.abs(x) >= 0.05 ? 1 : le).replace(/,0$/, ''); return t === '0' ? '0%' : (x > 0 ? '+' : '−') + t + '%'; };   // có dấu
export const duNgay = (v, dv = '') => (!coSo(v) ? '—' : v > 365 ? '>1 năm' : so(v) + dv);
export const phan = (v, le = 0) => (coSo(v) ? so(v, le).replace(/,0$/, '') + '%' : '—');  // tỷ lệ, không dấu
export const ptTu = (a, b) => (coSo(a) && coSo(b) && Number(b) > 0 ? (Number(a) / Number(b) - 1) * 100 : null);
export const mauPt = (v, nguoc) => (!coSo(v) || Math.abs(v) < 0.5 ? M.chu2 : (nguoc ? v < 0 : v > 0) ? M.xanh : M.do);
export const ddmm = (d) => { const s = String(d || ''); return s.length >= 10 ? s.slice(8, 10) + '/' + s.slice(5, 7) : ''; };
export const ngayVN = (d) => (d ? ddmm(d) + '/' + String(d).slice(0, 4) : '');
export const thu = (d) => { const x = new Date(String(d).slice(0, 10) + 'T00:00:00Z').getUTCDay(); return ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'][x] || ''; };
export const ten = (s) => String(s || '').replace(/^HCM\s+/, '');
export const mang = (v) => (Array.isArray(v) ? v : []);

/* ---------- chương ---------- */
export function chuong(g, so_, t, { can = 170, moi = false } = {}) {   // moi = luôn sang trang mới
  if (g.web) { g.moPhan(so_, t); return; }
  if (moi ? g.y > KHO.tren + 1 : g.con() < can) g.them();
  if (g.y > KHO.tren + 1) g.y += 12;
  g.muc.push([so_, t, g.tr.length, g.y]);
  g.ke(KHO.le, g.y, KHO.le + R, g.y, M.chu, 0.7); g.hop(KHO.le, g.y, 34, 2.6, M.teal);
  g.chu(String(so_), KHO.le, g.y + 22, { c: 15, k: 'B', m: M.teal }); g.chu(t, KHO.le + g.rong(String(so_), 15, 'B') + 9, g.y + 22, { c: 15, k: 'B' });
  g.y += 32;
}
export function tieu(g, t, phu, { x = KHO.le, r = R, can = 104 } = {}) {   // tiêu đề nhỏ của bảng / hình
  if (g.web) { g.day({ k: 'tieu', t, phu }); return; }
  g.can(can); const o = g.o, l = o.length, ds = g.ngat(t, r, 10.4, 'B'); ds.forEach((d, i) => g.dong(d, x, g.y + 10 + i * 13, { c: 10.4 })); g.y += ds.length * 13 + 1.5;
  if (phu) g.y += g.doan(phu, x, g.y, r, { c: 8.8, m: M.chu3, lh: 1.3 }); g.y += 3;
  g.tieuVua = { t, o, l, y: g.y, ve: () => tieu(g, t, phu, { x, r, can: 0 }) };
}
// như g.can, nhưng nếu ngay trên là tiêu đề thì kéo cả tiêu đề sang trang mới, không để tiêu đề đứng trơ cuối trang
export function canT(g, h) { if (g.con() >= h) return false; const v = g.tieuVua; if (v && v.o === g.o && Math.abs(v.y - g.y) < 0.01 && !g.haiCot) { v.o.length = v.l; g.tieuVua = null; g.them(); v.ve(); } else g.them(); return true; }
export function nhan(g, ds, { x = KHO.le, r = R } = {}) {   // nhận xét của người viết, đầu chương
  ds = mang(ds).map((s) => (typeof s === 'string' ? s : s?.chu)).filter(Boolean).slice(0, 5); if (!ds.length) return;
  if (g.web) { g.day({ k: 'nhan', ds }); return; }
  for (const s of ds) { const h = g.caoDoan(s, r - 12); g.can(h); g.hop(x, g.y + 3.6, 5, 5, M.teal); g.y += g.doan(s, x + 12, g.y, r - 12) + 2.4; }
  g.y += 7;
}
export function ghi(g, s, { x = KHO.le, r = R } = {}) { if (!s) return; if (g.web) { g.day({ k: 'ghi', s, ...(r < R * 0.7 ? { hep: 1 } : {}) }); return; } const h = g.caoDoan(s, r, { c: 8.6, lh: 1.3 }); g.can(h); g.y += g.doan(s, x, g.y, r, { c: 8.6, m: M.chu3, lh: 1.3 }) + 5; }

/* ---------- bảng ----------
   cot: { t tên (có thể xuống dòng), w bề rộng (số) hoặc '*', a 'l'|'r'|'g', v(dòng, i) → chữ | {s,m,k} | null, ve(g, dòng, x, y, w, h) vẽ tay, nhom tên nhóm cột } */
export function bang(g, cot, dong, { x = KHO.le, r = R, cao = 12.6, c = 9, soc = false, nen, lap = true, canDau = 5, cDau = 8.6, tong = 0, sauDong } = {}) {
  if (g.web) { g.bangWeb(cot, dong, { r, cao, tong, nen }); return; }
  cot = cot.filter(Boolean); dong = mang(dong); if (!dong.length || !cot.length) return;
  const cd = cot.reduce((s, k) => s + (typeof k.w === 'number' ? k.w : 0), 0), sao = cot.filter((k) => typeof k.w !== 'number'), ws = cot.map((k) => (typeof k.w === 'number' ? k.w : (r - cd) / sao.length));
  if (!sao.length && cd < r - 1) { const them = (r - cd) / cot.length; ws.forEach((w, i) => { ws[i] = w + them; }); }
  const xs = []; ws.reduce((s, w, i) => { xs[i] = s; return s + w; }, x); const P = 3;
  const T11 = (t, r0) => { let q = g.rong('Tháng 11', cDau, 'S') * 0.84 <= r0 ? t.replace(/(tháng) (\d+)/i, '$1\u00a0$2') : t; if (g.rong('7 ngày', cDau, 'S') * 0.84 <= r0) q = q.replace(/(\d+) ngày/, '$1\u00a0ngày'); return q; }; cot = cot.map((k, i) => ({ ...k, t: T11(String(k.t || ''), ws[i] - (i ? 3 : 0)) }));
  const cD = cot.map((k, i) => { const w = Math.max(0, ...String(k.t || '').split(/[ \n]+/).map((t) => g.rong(t, cDau, 'S'))), r0 = ws[i] - (i ? P : 0); return w > r0 ? Math.max(6.8, (cDau * r0) / w) : cDau; });   // từ dài hơn cột thì co chữ của riêng cột đó
  const dauD = cot.map((k, i) => String(k.t || '').split('\n').flatMap((t) => g.ngat(t, ws[i] - (i ? P : 0), cD[i], 'S').map((d) => d.map((q) => q[0]).join('')))), nD = Math.max(1, ...dauD.map((d) => d.length)), coN = cot.some((k) => k.nhom), hD = nD * 10.4 + 5 + (coN ? 12.5 : 0);
  const dau = () => {
    const y0 = g.y; if (coN) { let i = 0; while (i < cot.length) { let j = i; while (j + 1 < cot.length && cot[j + 1].nhom === cot[i].nhom) j++; if (cot[i].nhom) { const a = xs[i] + (i ? P : 0), b = xs[j] + ws[j]; g.chuVua(cot[i].nhom, (a + b) / 2, y0 + 8.6, b - a, { c: cDau, k: 'S', m: M.teal, a: 'g' }); g.ke(a, y0 + 11.4, b, y0 + 11.4, M.tealSang, 0.5); } i = j + 1; } }
    cot.forEach((k, i) => dauD[i].forEach((t, j) => { const yy = y0 + hD - 5 - (dauD[i].length - 1 - j) * 10.4; g.chu(t, k.a === 'r' ? xs[i] + ws[i] : k.a === 'g' ? xs[i] + ws[i] / 2 : xs[i] + (i ? P : 0), yy, { c: cD[i], k: 'S', m: M.chu2, a: k.a || 'l' }); }));
    g.y = y0 + hD; g.ke(x, g.y, x + r, g.y, M.chu, 0.8);
  };
  // cột nhieu: true thì chữ xuống dòng, hàng tự cao theo
  const nhieu = cot.some((k) => k.nhieu), dongO = (d, i) => cot.map((k, j) => { if (!k.nhieu || d._nhom) return null; let v = k.v?.(d, i); if (v == null || v === '') return []; if (typeof v !== 'object') v = { s: v }; const ds = String(v.s).split('\n').flatMap((s) => g.ngat(s, ws[j] - (j ? P : 0), v.c || k.c || c, v.k || k.k || 'R')).slice(0, k.toi || 8); ds.m = v.m || k.m || M.chu; ds.c = v.c || k.c || c; return ds; });
  const caoD = (d, o) => { const h = typeof cao === 'function' ? cao(d) : cao; return o ? Math.max(h, ...o.map((ds) => (ds?.length ? ds.length * ds.c * 1.27 + (ds.length > 1 ? 4.4 : 2.2) : 0))) : h; };
  const od = nhieu ? dong.map(dongO) : null;
  if (typeof cao === 'number' && !nhieu && lap && dong.length > 12) { const du = (h) => { const a = Math.floor((g.con() - hD) / h), b = Math.floor((KHO.cao - KHO.tren - KHO.duoi - hD) / h); return dong.length <= a ? 0 : (dong.length - a) % b || b; }; if (g.con() - hD > cao * canDau && du(cao) && du(cao) < 5) { const h = [0.99, 0.98, 0.97, 0.96, 0.95].map((t) => cao * t).find((t) => !du(t) || du(t) > 4); if (h) cao = h; } }
  canT(g, hD + dong.slice(0, canDau).reduce((s, d, i) => s + caoD(d, od?.[i]), 0)); dau();
  dong.forEach((d, i) => {
    const h = caoD(d, od?.[i]); if (g.can(h) && lap) dau();
    if (d._nhom) { if (g.con() < h + (typeof cao === 'function' ? cao(d) : cao) * 2 && lap) { g.them(); dau(); } g.hop(x, g.y, r, h, M.nen); const w = g.chu(d._nhom, x + 4, g.y + h / 2 + 3.1, { c: 9, k: 'B', m: d.m || M.chu }); if (d._phu) g.chuVua(d._phu, x + 12 + w, g.y + h / 2 + 3.1, r - w - 18, { c: 8.7, m: M.chu2 }); g.y += h; g.ke(x, g.y, x + r, g.y, M.ke, 0.4); return; }
    const laTong = i >= dong.length - tong, n = laTong ? M.nen2 : nen?.(d, i) || (soc && i % 2 ? M.nen : null); if (n) g.hop(x, g.y, r, h, n);
    cot.forEach((k, j) => {
      if (k.ve && !(laTong && k.v && !k.veTong)) { k.ve(g, d, xs[j] + (j ? P : 0), g.y, ws[j] - (j ? P : 0), h, i); return; }
      if (od?.[i][j]) { const ds = od[i][j], lh = ds.c * 1.27, y1 = g.y + (h - ds.length * lh) / 2 + ds.c * 0.97; ds.forEach((q, n) => g.dong(q, k.a === 'r' ? xs[j] + ws[j] - q.reduce((s, z) => s + g.rong(z[0], ds.c, z[1]), 0) : xs[j] + (j ? P : 0), y1 + n * lh, { c: ds.c, m: ds.m })); return; }
      let v = k.v?.(d, i); if (v === null || v === undefined || v === '') return; if (typeof v !== 'object') v = { s: v }; const ph = v.k || (laTong ? 'B' : k.k || 'R'); let cc = v.c || k.c || c;
      const rO = ws[j] - (j ? P : 0), laSo = k.a === 'r' || k.a === 'g' || k.co; if (laSo) { const w = g.rong(v.s, cc, ph); if (w > rO) cc = Math.max(7, (cc * rO) / w); }
      if (!laSo && g.rong(v.s, cc, ph) > rO) cc = Math.max(cc * 0.82, 7.2, (cc * rO) / g.rong(v.s, cc, ph) - 0.01);
      g.chu(laSo ? v.s : g.vua(v.s, rO, cc, ph), k.a === 'r' ? xs[j] + ws[j] : k.a === 'g' ? xs[j] + ws[j] / 2 : xs[j] + (j ? P : 0), g.y + h / 2 + cc * 0.345, { c: cc, k: ph, m: v.m || k.m || M.chu, a: k.a || 'l' });
    });
    g.y += h; g.ke(x, g.y, x + r, g.y, laTong ? M.keDam : M.ke, 0.4); sauDong?.(d, i);
  });
  g.y += 5;
}
/* ---------- hình nhỏ ---------- */
export const thanhO = (g, v, mx, x, y, w, h, m = M.tealSang) => { if (mx > 0 && v > 0) g.hop(x, y + h * 0.24, Math.max(0.6, (w * Math.min(v, mx)) / mx), h * 0.52, m); };
// đường nhỏ nhiều ngày; moc = đường đứt mức so sánh
export function vet(g, ds, x, y, w, h, { m = M.teal, moc } = {}) {
  const a = mang(ds).map((v) => (coSo(v) ? Number(v) : null)); if (a.filter((v) => v !== null).length < 3) return; const mx = Math.max(...a.map(n0), n0(moc), 1), X = (i) => x + (i * (w - 3)) / (a.length - 1), Y = (v) => y + h - 2 - (v / mx) * (h - 4);
  if (coSo(moc)) g.ke(x, Y(n0(moc)), x + w - 3, Y(n0(moc)), M.keDam, 0.5, '1.5 1.5');
  g.duong(a.map((v, i) => (v === null ? null : [X(i), Y(v)])), m, 0.9); const c = a.length - 1; if (a[c] !== null) g.tron(X(c), Y(a[c]), 1.5, M.hong);
}
// ký hiệu tình trạng phân biệt được khi in đen trắng: tốt = tam giác lên, bình thường = tròn rỗng, chú ý = tam giác xuống
export function dau(g, loai, x, y, r = 3.2) {
  if (loai === 'tot') g.da([[x, y - r], [x + r, y + r * 0.8], [x - r, y + r * 0.8]], M.xanh); else if (loai === 'chu_y') g.da([[x, y + r], [x + r, y - r * 0.8], [x - r, y - r * 0.8]], M.do); else g.tron(x, y, r * 0.8, M.trang, M.xam, 1.1);
}
const tron2 = (a, b, t) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
// màu ô theo tỷ lệ so với mốc: dưới mốc ngả đỏ nhạt, trên mốc ngả xanh; luôn đủ nhạt để đọc số đen
export const mauO = (v, moc) => { if (!coSo(v) || !(moc > 0)) return null; const t = Number(v) / moc - 1; return t >= 0 ? tron2('#FFFFFF', '#7CC39B', Math.min(1, t / 1.2)) : tron2('#FFFFFF', '#EE9C96', Math.min(1, -t / 0.8)); };
export function chuGiai(g, ds, { x = KHO.le } = {}) { if (g.web && !g.trongHinh) { g.day({ k: 'chugiai', ds }); return; } let a = x, x0 = x; g.can(12); for (const [t, m, kieu] of ds) { if (g.web && a > x0 && a + 14 + g.rong(t, 8.8) > x0 + g.rongMan / 1.3) { a = x0; g.y += 12; } if (kieu === 'duong') g.ke(a, g.y + 5, a + 11, g.y + 5, m, 1.6); else if (kieu === 'dut') g.ke(a, g.y + 5, a + 11, g.y + 5, m, 1, '2 1.6'); else g.hop(a, g.y + 1.6, 8, 7, m); a += (kieu ? 14 : 11); a += g.chu(t, a, g.y + 8.2, { c: 8.8, m: M.chu2 }) + 12; } g.y += 14; }
// các dòng "tên: giá trị" xếp hai cột
export function thanhChong(g, ds, x, y, w, h, tong) { const s = tong || ds.reduce((a, d) => a + n0(d[0]), 0); let a = x; if (!(s > 0)) return; for (const [v, m] of ds) { const q = (w * n0(v)) / s; if (q > 0.3) { g.hop(a, y, Math.max(0.3, q - 0.6), h, m); a += q; } } }

/* ---------- khuôn chung của mỗi phần: (a) ô số chính → (b) 1 dòng Kết luận → (c) nhận xét 2–4 câu → (d) bảng, hình làm bằng chứng ---------- */
// ô: { t tên, s số, dv đơn vị, p % so tháng 11, pn đảo màu, m1 dòng mốc 1, m2 dòng mốc 2 }
const vuaCo = (g, s, x, y, r, m, c = 8.8) => { const w = g.rong(s, c); g.chu(s, x, y, { c: w > r ? Math.max(7.2, (c * r) / w) : c, m }); };
export function oSo(g, ds, { x = KHO.le, r = R, c = 18, cot } = {}) {
  ds = ds.filter((o) => o && o.s !== undefined && o.s !== null && o.s !== '—'); if (!ds.length) return; if (g.web) { g.day({ k: 'o', ds: ds.map((v) => ({ t: v.t, s: v.s, dv: v.dv, m: v.m, p: coSo(v.p) ? { s: pt(v.p), m: mauPt(v.p, v.pn) } : null, m1: v.m1, m2: v.m2, m3: v.m3 })) }); return; } const nC = cot || ds.length;
  for (let k = 0; k < ds.length; k += nC) {
    const hang = ds.slice(k, k + nC), w = r / nC, cao = 34 + Math.max(0, ...hang.map((o) => [o.m1, o.m2, o.m3].filter(Boolean).length)) * 11.6; g.can(cao + 6);
    if (!k) g.ke(x, g.y, x + r, g.y, M.keDam, 0.6);
    hang.forEach((o, i) => {
      const a = x + i * w + (i ? 9 : 0), rO = w - (i ? 9 : 0) - 5; if (i) g.ke(x + i * w, g.y + 5, x + i * w, g.y + cao - 5, M.ke, 0.6);
      { const wt = g.rong(o.t, 8.9, 'M'); g.chu(o.t, a, g.y + 13, { c: wt > rO ? Math.max(7.4, (8.9 * rO) / wt) : 8.9, k: 'M', m: M.chu2 }); }
      const ws = g.chu(o.s, a, g.y + 31, { c, k: 'B', m: o.m || M.chu }); if (o.dv) g.chu(o.dv, a + ws + 3, g.y + 31, { c: 9, m: M.chu2 });
      let y = g.y + 43; if (o.m1) { let b = a; if (coSo(o.p)) b += g.chu(pt(o.p), a, y, { c: 9, k: 'B', m: mauPt(o.p, o.pn) }) + 3; vuaCo(g, o.m1, b, y, rO - (b - a), M.chu2); y += 11.6; }
      for (const [m, q] of [[o.m2, o.p2], [o.m3, null]]) if (m) { let b = a; if (coSo(q)) b += g.chu(pt(q), a, y, { c: 8.8, k: 'S', m: mauPt(q, o.pn) }) + 3; vuaCo(g, m, b, y, rO - (b - a), M.chu3); y += 11.6; }
    });
    g.y += cao; g.ke(x, g.y, x + r, g.y, k + nC < ds.length ? M.ke : M.keDam, 0.6);
  }
  g.y += 11;
}
export function ketLuan(g, s, { ten: t = 'Kết luận', x = KHO.le, r = R } = {}) {
  if (!s) return; if (g.web) { g.day({ k: 'ket', s, t }); return; } const wt = g.rong(t, 9.8, 'B') + 10, ds = g.ngat(s, r - 20 - wt, 9.8, 'M'), h = ds.length * 13.2 + 9.5; g.can(h + 2);
  g.hop(x, g.y, r, h, M.nen2); g.hop(x, g.y, 3, h, M.teal); g.chu(t, x + 11, g.y + 14.4, { c: 9.8, k: 'B', m: M.teal }); ds.forEach((d, i) => g.dong(d, x + 11 + wt, g.y + 14.4 + i * 13.2, { c: 9.8 })); g.y += h + 6;
}
// phần: { so, ten, o: [ô số], ve: () => bảng và hình, nhan: [câu], ket: câu, can, moi }
export function loiPhan(g, nx, ket) { const ds = mang(nx).filter(Boolean); ketLuan(g, ket); if (ds.length) nhan(g, ds); }
export function phanKhung(g, { so: n, ten: t, o, ve, nhan: nx, ket, can, moi, cot }) { chuong(g, n, t, { can: can || 210, moi }); if (o?.length) oSo(g, o, { cot }); loiPhan(g, nx, ket); ve?.(); }
/* ---------- hình ---------- */
const buoc = (mx, n = 4) => { const t = mx / n, p = 10 ** Math.floor(Math.log10(t || 1)); return [1, 2, 2.5, 5, 10].map((k) => k * p).find((k) => k >= t) || t; };
// đường theo ngày: ds = [{ ngay, … }], loat = [{ k: khóa, t: tên, m: màu, w, dut, moc }]; giá trị tính bằng triệu
export function hinhNgay(g, ds, loat, { x = KHO.le, r = R, h = 128, chia = 1e6, sk, vach } = {}) {
  if (g.web && !g.trongHinh) { if (mang(ds).length > 2) g.hinhWeb((w) => hinhNgay(g, ds, loat, { x: 0, r: w, h, chia, sk, vach })); return; }
  ds = mang(ds); if (ds.length < 3) return; chuGiai(g, loat.map((l) => [l.t, l.m, l.dut ? 'dut' : 'duong']), { x }); g.can(h + 16);
  const mx0 = Math.max(...ds.flatMap((d) => loat.map((l) => n0(d[l.k]))), 1) / chia, b = buoc(mx0), mx = Math.ceil(mx0 / b) * b, y0 = g.y + 6, H = h - 20, tx = x + 24, W = r - 28, X = (i) => tx + (i * W) / (ds.length - 1), Y = (v) => y0 + H - (n0(v) / chia / mx) * H;
  ds.forEach((d, i) => { const w = new Date(d.ngay + 'T00:00:00Z').getUTCDay(); if (w === 0 || w === 6) g.hop(X(i) - W / ds.length / 2, y0, W / ds.length, H, M.nen); });
  for (let v = 0; v <= mx + 1e-9; v += b) { const y = y0 + H - (v / mx) * H; g.ke(tx, y, tx + W, y, v ? M.ke : M.keDam, 0.5); g.chu(so(v, b < 1 ? 1 : 0), tx - 5, y + 3, { c: 8.6, m: M.chu3, a: 'r' }); }
  for (const v of mang(vach)) { const i = ds.findIndex((d) => d.ngay === v.ngay); if (i >= 0) { g.ke(X(i), y0 - 4, X(i), y0 + H, M.chu3, 0.7, '2 2'); const w = g.rong(v.t, 8.6), ph = X(i) + 4 + w > x + r; g.chu(v.t, ph ? X(i) - 4 : X(i) + 4, y0 + 3, { c: 8.6, m: M.chu2, a: ph ? 'r' : 'l' }); } }
  for (const l of loat) { g.duong(ds.map((d, i) => (coSo(d[l.k]) ? [X(i), Y(d[l.k])] : null)), l.m, l.w || 1.5, l.dut); if (!l.dut) { const c = ds.length - 1; if (coSo(ds[c][l.k])) g.tron(X(c), Y(ds[c][l.k]), 2.2, l.m, M.trang, 0.8); } }
  const nh = Math.max(1, Math.round(ds.length / Math.min(9, r / 40))); ds.forEach((d, i) => { if ((ds.length - 1 - i) % nh === 0) g.chu(ddmm(d.ngay), Math.min(X(i), x + r - 13), y0 + H + 11.5, { c: 8.6, m: i === ds.length - 1 ? M.hong : M.chu3, k: i === ds.length - 1 ? 'B' : 'R', a: 'g' }); });
  g.y = y0 + H + 20;
}
// cột chồng theo ngày: loat = [{ k, t, m }]
export function cotChong(g, ds, loat, { x = KHO.le, r = R, h = 118, chia = 1e6 } = {}) {
  if (g.web && !g.trongHinh) { if (mang(ds).length > 2) g.hinhWeb((w) => cotChong(g, ds, loat, { x: 0, r: w, h, chia })); return; }
  ds = mang(ds); if (ds.length < 3) return; chuGiai(g, loat.map((l) => [l.t, l.m]), { x }); g.can(h + 14);
  const tg = ds.map((d) => loat.reduce((s, l) => s + n0(d[l.k]), 0) / chia), mx0 = Math.max(...tg, 0.1), b = buoc(mx0), mx = Math.ceil(mx0 / b) * b, y0 = g.y + 4, H = h - 18, tx = x + 24, W = r - 26, o = W / ds.length;
  for (let v = 0; v <= mx + 1e-9; v += b) { const y = y0 + H - (v / mx) * H; g.ke(tx, y, tx + W, y, v ? M.ke : M.keDam, 0.5); g.chu(so(v, b < 1 ? 1 : 0), tx - 5, y + 3, { c: 8.6, m: M.chu3, a: 'r' }); }
  const nh = Math.max(1, Math.round(ds.length / Math.min(9, r / 40))); ds.forEach((d, i) => { let y = y0 + H; for (const l of loat) { const q = (n0(d[l.k]) / chia / mx) * H; if (q > 0.2) { g.hop(tx + i * o + o * 0.14, y - q, o * 0.72, Math.max(0.3, q - 0.4), l.m); y -= q; } } if ((ds.length - 1 - i) % nh === 0) g.chu(ddmm(d.ngay), Math.min(tx + i * o + o / 2, x + r - 13), y0 + H + 11.5, { c: 8.6, m: i === ds.length - 1 ? M.hong : M.chu3, k: i === ds.length - 1 ? 'B' : 'R', a: 'g' }); });
  g.y = y0 + H + 19;
}
// thanh lệch hai bên trục giữa (tăng phải, giảm trái), vẽ trong ô bảng
export const thanhLech = (g, v, mx, x, y, w, h) => { const c = x + w / 2; g.ke(c, y, c, y + h, M.keDam, 0.5); if (!coSo(v) || !(mx > 0)) return; const q = (Math.min(Math.abs(v), mx) / mx) * (w / 2 - 1); if (q > 0.2) g.hop(v > 0 ? c : c - q, y + h * 0.24, q, h * 0.52, v > 0 ? '#7CC39B' : '#EE9C96'); };

// thanh cộng dồn từ mức đầu tới mức cuối: ph = [{ ten, v, phu }]; wT bề rộng cột tên. Trả về mức gốc của trục
export function congDon(g, ph, dauT, dauV, cuoiT, cuoiV, { x = KHO.le, r = R, wT = 236, wP = 34, H = 13.2 } = {}) {
  let c = dauV; const moc = [dauV, cuoiV]; ph.forEach((p) => { c += p.v; moc.push(c); }); const mn = Math.min(...moc), mx = Math.max(...moc), goc = Math.max(0, mn - (mx - mn) * 0.35), thac = g.web && (() => { let q = dauV; g.day({ k: 'thac', goc, mx, dong: [{ t: dauT, a: goc, b: dauV, s: tr(dauV), dam: 1, m: M.xam }, ...ph.map((p) => { const a = q; q += p.v; return { t: p.ten, phu: p.phu, a, b: q, s: (p.v > 0 ? '+' : '') + tr(p.v), am: p.v < 0 ? 1 : 0 }; }), { t: cuoiT, a: goc, b: cuoiV, s: tr(cuoiV), dam: 1, m: M.teal }] }); return 1; })(), x0 = x + wT + wP, W = r - wT - wP - 46, X = (v) => x0 + ((v - goc) / (mx - goc || 1)) * W;
  if (thac) return goc;
  const hang = (t, a, b, m, s, k, dam) => { const y = g.y, l = Math.min(X(a), X(b)); g.chuVua(t, x, y + 9.4, wT - 4, { c: 9, k: dam ? 'B' : 'R' }); if (k) g.chu(k, x + wT + wP - 5, y + 9.4, { c: 8.6, m: M.chu3, a: 'r' }); g.hop(l, y + 2.2, Math.max(0.8, Math.abs(X(b) - X(a))), H - 4.4, m); g.chu(s, x + r, y + 9.4, { c: 9, k: 'B', m: dam ? M.chu : m === '#EE9C96' ? M.do : M.xanh, a: 'r' }); g.y += H; g.ke(x, g.y, x + r, g.y, M.ke, 0.35); };
  hang(dauT, goc, dauV, M.xam, tr(dauV), '', true); c = dauV;
  for (const p of ph) { const b = c + p.v; g.ke(X(c), g.y - 2, X(c), g.y + 2.4, M.chu3, 0.6); hang(p.ten, c, b, p.v < 0 ? '#EE9C96' : '#7CC39B', (p.v > 0 ? '+' : '') + tr(p.v), p.phu); c = b; }
  hang(cuoiT, goc, cuoiV, M.teal, tr(cuoiV), '', true); return goc;
}

// cột theo mốc: ds = [{ v, tren chữ trên cột, duoi [dòng dưới cột] }]; cột cuối tô đậm
export function cotMoc(g, ds, { x = KHO.le, r = R, h = 118, m = M.tealSang, mCuoi = M.teal } = {}) {
  ds = mang(ds); if (!ds.length) return; if (g.web && !g.trongHinh) { g.hinhWeb((w) => cotMoc(g, w < 400 ? ds.map((d) => ({ ...d, duoi: mang(d.duoi).map((t) => String(t).split('–')[0]) })) : ds, { x: 0, r: w, h, m, mCuoi })); return; } const nD = Math.max(...ds.map((d) => mang(d.duoi).length)), mx = Math.max(...ds.map((d) => n0(d.v))), H = h - 14 - nD * 10.6, y0 = g.y + 12, o = r / ds.length; g.ke(x, y0 + H, x + r, y0 + H, M.keDam, 0.7);
  ds.forEach((d, i) => { const q = (n0(d.v) / mx) * H, a = x + i * o + o / 2, cu = i === ds.length - 1; g.hop(a - o * 0.31, y0 + H - q, o * 0.62, q, cu ? mCuoi : m); g.chu(d.tren, a, y0 + H - q - 3.4, { c: 9.2, k: 'B', a: 'g' }); mang(d.duoi).forEach((t, j) => { const w = g.rong(t, 8.2); g.chu(t, a, y0 + H + 10.4 + j * 10.6, { c: w > o - 2 ? (8.2 * (o - 2)) / w : 8.2, m: j ? M.chu3 : M.chu2, a: 'g' }); }); });
  g.y = y0 + H + nD * 10.6 + 8;
}

// một bảng dài chia hai cột cạnh nhau; không đủ chỗ thì vẽ phần đầu ở trang này, phần còn lại sang trang sau
export function haiCot(g, cot, ds, { cao = 10.6, c = 8.6, k = 16, dau: hD = 40, it = 8 } = {}) {
  if (g.web) { bang(g, cot, ds, { cao, c }); return; }
  ds = mang(ds); const rC = (R - k) / 2;
  while (ds.length) {
    let n = Math.floor((g.con() - hD - 4) / cao); if (n < Math.min(it, Math.ceil(ds.length / 2))) { g.them(); n = Math.floor((g.con() - hD - 4) / cao); }
    const m = Math.min(n, Math.ceil(ds.length / 2)), nay = ds.slice(0, m * 2); ds = ds.slice(m * 2); const y0 = g.y; let y1 = y0;
    [nay.slice(0, m), nay.slice(m)].forEach((a, i) => { g.y = y0; bang(g, cot, a, { x: KHO.le + i * (rC + k), r: rC, cao, c, lap: false, canDau: 0 }); y1 = Math.max(y1, g.y); }); g.y = y1;
  }
}

/* ---------- xếp khối trong một phần ----------
   ds = [hàm vẽ | [hàm vẽ, chỗ tối thiểu]]; khối có "chỗ tối thiểu" là bảng dài, được cắt sang trang sau khi trang này còn ít nhất chừng đó.
   Khối không vừa chỗ còn lại thì đưa khối đứng sau (cùng phần) lên lấp chỗ; không khối nào vừa thì mới sang trang. */
export function xep(g, ds) {
  if (g.web) { ds.forEach((d) => (Array.isArray(d) ? d[0] : d)()); return; }
  const cho = ds.map((d) => (Array.isArray(d) ? d : [d, 0]));
  const thu = ([f, chia]) => { const o = g.o, l = o.length, n = g.tr.length, y = g.y, c = g.canh.length, con = g.con(); f(); if (g.tr.length === n || (chia && con >= chia)) return true; g.tr.length = n; g.o = o; o.length = l; g.y = y; g.canh.length = c; return false; };
  while (cho.length) { let i = cho.findIndex(thu); if (i < 0) { cho[0][0](); i = 0; } cho.splice(i, 1); }
}

// liệt kê tên trọn vẹn trong tối đa n dòng; không đủ chỗ thì ghi "và … nơi khác", không cắt giữa tên
export function dsVua(g, ds, r, c = 8.6, n = 2, tong = 0, dv = 'nơi') {
  ds = mang(ds); const N = Math.max(tong, ds.length), cau = (m) => ds.slice(0, m).join(', ') + (N > m ? `${m ? ' và ' : ''}${N - m} ${dv} khác` : '');
  for (let m = ds.length; m > 0; m--) if (g.ngat(cau(m), r, c).length <= n) return cau(m); return cau(0);
}

// dòng có sao = true: mốc tháng 11 của nơi đó tính khác (mở giữa tháng, bỏ ngày có đội sale…) → dấu * sau tên, lời giải thích dưới bảng
export const tenS = (c) => ten(c?.ten) + (c?.sao ? ' *' : '');
export const ghiSao = (g, ds) => { const a = mang(ds).filter((c) => c?.sao && c.chu_thich); if (a.length) { g.y -= 1; ghi(g, a.map((c) => `* ${ten(c.ten)}: ${c.chu_thich.charAt(0).toLowerCase()}${c.chu_thich.slice(1).replace(/\.?$/, '.')}`).join(' ')); } };

/* ---------- báo cáo tuần: g.tuan = goi.bk.tuan (chỉ bản tuần có). Số của "ngày báo cáo" là riêng Chủ nhật nên phải ghi rõ ---------- */
export const nhNgay = (g, d, thuong) => (g.tuan ? 'Chủ nhật ' : thuong ? 'ngày ' : 'Ngày ') + ddmm(d);
export const chuTuan = (g) => { const n = g.tuan?.nhan || {}; return { nay: n.nay || '', truoc: n.truoc || '' }; };
export const tuanCua = (g, nhom, k) => mang(g.tuan?.[nhom]).find((x) => x.k === k || x.ma === k);
const soTuan = (x, v) => (!coSo(v) ? '—' : /^ty_|_pt$/.test(x.k || '') ? phan(v, 1) : Math.abs(v) >= 1e6 ? `${tr(v)} triệu` : Math.abs(v) >= 1e4 ? `${ng(v)} nghìn` : so(v, Math.abs(v) < 100 && !Number.isInteger(Number(v)) ? 1 : 0));
const TRUNG = /^(live_)?(gio|nv|so_ch|phien|gio_nguoi|gio_phien)$/, BO_TUAN = new Set(['live_dt', 'live_so_ch_ky']);   // số không tốt không xấu: không tô màu; khóa trùng nghĩa: không in
export function bangTuan(g, nhom, t) {
  const ds = mang(g.tuan?.[nhom]).filter((x) => coSo(x.nay) && !BO_TUAN.has(x.k)); if (!ds.length) return; const n = chuTuan(g), hai = ds.length > 5, m = hai ? Math.ceil(ds.length / 2) : ds.length;
  tieu(g, t, `Trung bình mỗi ngày. Tuần này ${n.nay}, tuần trước ${n.truoc}.`, { can: m * 13 + 66 }); const rC = hai ? (R - 18) / 2 : R, y0 = g.y; let y1 = y0;
  const cot = [{ t: 'Số chính', w: '*', nhieu: true, v: (x) => ({ s: x.ten.replace(/ \((cửa hàng và đội sale|trang sản phẩm.*|TikTok)\)/, '').replace('Doanh thu mỗi giờ công (gồm online)', 'Mỗi giờ công, gồm online').replace(/^Cửa hàng có (đơn online|livestream) .*/, 'Nơi có $1'), k: 'S', c: 8.8 }) }, { t: 'Tuần này', w: 54, a: 'r', v: (x) => ({ s: soTuan(x, x.nay), k: 'B' }) }, { t: 'Tuần trước', w: 54, a: 'r', v: (x) => soTuan(x, x.truoc) }, { t: 'Tăng giảm', w: 42, a: 'r', v: (x) => (coSo(x.pt) ? { s: pt(x.pt), m: TRUNG.test(x.k || '') ? M.chu2 : mauPt(x.pt), k: 'S' } : 'mới') }];
  (hai ? [ds.slice(0, m), ds.slice(m)] : [ds]).forEach((a, i) => { g.y = y0; bang(g, cot, a, { x: KHO.le + i * (rC + 18), r: rC, cao: 13, lap: false, canDau: 0 }); y1 = Math.max(y1, g.y); }); g.y = y1 + 2;
}
