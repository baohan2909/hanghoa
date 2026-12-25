// NEW - mẫu 4 (25/12/2026): 4 nhóm cửa hàng theo cách chia của Tổng giám đốc, tính trên doanh thu bán tại cửa hàng 30 ngày.
// Hai nhóm cần theo dõi đặc biệt (thấp đặc biệt, cao đặc biệt) có trang riêng, mỗi cửa hàng một dải: biểu đồ 30 ngày, các số chính, nhận xét ngắn.
import { X0, W, DAY, C, so, tien, lech, pt, mauLech, ddmm, congNgay, sum, noi } from './khung.js';

export const NHOM = [
  { g: 4, ten: 'Cao đặc biệt', muc: 'trên 200.000', m: '#1B7A4B', chu: '#FFFFFF' }, { g: 3, ten: 'Cao', muc: '100.000 đến 200.000', m: '#9BCFB2', chu: '#14213A' },
  { g: 2, ten: 'Thấp', muc: '60.000 đến dưới 100.000', m: '#F2B8B3', chu: '#14213A' }, { g: 1, ten: 'Thấp đặc biệt', muc: 'dưới 60.000', m: '#B4232A', chu: '#FFFFFF' }];
export const nhomCua = (v) => (v < 60e6 ? 1 : v < 100e6 ? 2 : v <= 200e6 ? 3 : 4);
const giua = (ds) => { const v = ds.filter((x) => x != null && isFinite(x)).sort((a, b) => a - b); return v.length ? v[Math.floor((v.length - 1) / 2)] : null; };

export function xepNhom(S) {   // mỗi cửa hàng: r = doanh thu 30 ngày tại cửa hàng; rieng = dưới mức chỉ vì doanh thu đang ghi cho đội sale
  if (S._nhom !== undefined) return S._nhom; const N = S.goi.nhom; if (!N?.ch) return (S._nhom = null); const ton = Object.fromEntries((S.goi.ton?.ch || []).map((x) => [x.ma, x]));
  const ds = S.ch.filter((x) => N.ch[x.ma]).map((x) => { const v = N.ch[x.ma], r = v.c + v.s, g = nhomCua(r), t = ton[x.ma] || {}, n7 = sum(v.ngay.slice(-7), (d) => d[0] + d[1]) * 1000 / 7;
    return { x, ten: x.ten, r, g, ds: v.ds, nds: v.nds, rieng: g === 1 && nhomCua(r + v.ds) > 1, tb: r / 30, t11: S.dt(x, 't11'), n7, don: v.don / 30, don7: sum(v.ngay.slice(-7), (d) => d[2]) / 7, d11: x.q.t11.d, gtd: v.don ? r / v.don : 0, gio: v.gq / 30, dg: v.gq > 0 ? r / v.gq : null, ng0: v.ng0, ngay: v.ngay, du: t.du_gop || t.du_bh, het: t.het_mau || 0, cho: (t.cho_bh || 0) + (t.cho_nv || 0) }; });
  const chuan = ds.filter((d) => d.g >= 3 && d.r > 0), mau = { don: giua(chuan.map((d) => d.don)), gtd: giua(chuan.map((d) => d.gtd)), gio: giua(chuan.map((d) => d.gio)), dg: giua(chuan.map((d) => d.dg)) };
  return (S._nhom = { tu: N.tu, den: N.den, ds, mau, ky: `${ddmm(N.tu)}–${ddmm(N.den)}`, cua: (g) => ds.filter((d) => d.g === g).sort((a, b) => b.r - a.r) });
}

export function bonNhom(g, S) {
  const N = xepNhom(S); if (!N) return; const n = (k) => N.cua(k).length, rieng = N.ds.filter((d) => d.rieng).length, tong = sum(N.ds, (d) => d.r), mx = Math.max(...NHOM.map((k) => sum(N.cua(k.g), (d) => d.r)));
  g.moTrang('4 nhóm cửa hàng', `${n(4)} cửa hàng cao đặc biệt, ${n(1)} cửa hàng thấp đặc biệt`, `Chia theo tổng doanh thu bán tại cửa hàng 30 ngày, ${N.ky}. ${rieng ? `Trong nhóm thấp đặc biệt, ${rieng} nơi có doanh thu đang ghi cho đội sale, còn ${n(1) - rieng} nơi bán thấp thật.` : 'Hai nhóm này được phân tích riêng ở các trang sau.'}`);
  const cot = [['Số cửa hàng', X0 + 176], ['Doanh thu 30 ngày', X0 + 190, 'l'], ['1 cửa hàng / ngày', X0 + 374], ['So tháng 11', X0 + 428], ['Đơn / ngày', X0 + 475], ['TB 1 đơn', X0 + W]]; for (const [t, x, a = 'r'] of cot) g.chu(t, x, g.y + 8, { c: 8, m: C.chu3, a }); g.y += 13;
  for (const k of NHOM) {
    const v = N.cua(k.g), y = g.y, r = sum(v, (d) => d.r), so1 = v.length || 1, tb = r / 30 / so1, cu = S.goc(v.map((d) => d.x), 't11') / so1, don = sum(v, (d) => d.don), rg = v.filter((d) => d.rieng).length, H = 47; g.ke(X0, y, X0 + W, y, C.ke, 0.6); g.hop(X0, y + 6, 5, H - 12, k.m);
    g.chu(k.ten, X0 + 13, y + 21, { c: 12.5, k: 'B' }); g.chu(k.muc, X0 + 13, y + 34, { c: 8.8, m: C.chu3 }); g.chu(String(v.length), X0 + 176, y + 28, { c: 19, k: 'B', a: 'r' });
    const w = r / mx * 62; g.thanh(X0 + 190, y + 9, w, 15, k.m); g.chu(tien(r), X0 + 190 + Math.max(w, 1.5) + 5, y + 20.5, { c: 10.5, k: 'B' }); g.chu(`${so(r / tong * 100)}% doanh thu${rg ? `, ${rg} nơi có đội sale` : ''}`, X0 + 190, y + 36, { c: 8.3, m: C.chu3 });
    if (v.length) { const p = lech(tb, cu); g.chu(tien(tb), X0 + 374, y + 28, { c: 13, k: 'B', a: 'r' }); g.chu(pt(p), X0 + 428, y + 27.5, { c: 10.5, k: 'B', a: 'r', m: mauLech(p) }); g.chu(so(don / so1, 1), X0 + 475, y + 27.5, { c: 10.5, k: 'B', a: 'r' }); g.chu(tien(don ? r / 30 / don : 0), X0 + W, y + 27.5, { c: 10.5, k: 'B', a: 'r' }); } g.y += H;
  }
  g.ke(X0, g.y, X0 + W, g.y, C.ke, 0.6);
  if (S.TAT) {   // toàn hệ thống: mỗi khu vực có bao nhiêu cửa hàng trong từng nhóm
    g.h2('Mỗi khu vực có bao nhiêu cửa hàng trong từng nhóm', { truoc: 16 }); const kv = S.them.gop || [], x1 = X0 + 130, r = W - 130;
    let z = X0 + 130; for (const k of NHOM) { g.hopTron(z, g.y, 10, 10, 2, k.m); z += 15 + g.chu(k.ten, z + 14, g.y + 9, { c: 9.3 }) + 16; } g.y += 20;
    for (const k of kv) { const v = N.ds.filter((d) => d.x.makv === k.ma); if (!v.length) continue; const y = g.y; g.ke(X0, y, X0 + W, y, C.ke2, 0.6); g.chu(k.ten, X0, y + 18, { c: 11, k: 'S' }); g.chu(`${v.length} cửa hàng, ${tien(sum(v, (d) => d.r))}`, X0, y + 31, { c: 8.5, m: C.chu3 }); let zz = x1; for (const h of NHOM) { const c = v.filter((d) => d.g === h.g).length, w = c / v.length * (r - 4.5); if (!c) continue; g.hop(zz, y + 8, w, 24, h.m); g.chu(String(c), zz + w / 2, y + 24.5, { c: 12.5, k: 'B', m: h.chu, a: 'g' }); zz += w + 1.5; } g.y += 41; }
    if (rieng) g.nhoChu(`Trong nhóm thấp đặc biệt có ${rieng} cửa hàng đang có đội sale, doanh thu đợt sale ghi riêng nên chưa phải là bán kém.`); return;
  }
  g.h2('Từng cửa hàng trong mỗi nhóm', { truoc: 14, nho: 'doanh thu 30 ngày, mức thay đổi so với tháng 11' });
  const dong = NHOM.flatMap((k) => { const v = N.cua(k.g); return v.length ? [{ k, n: v.length }, ...v] : []; }), y0 = g.y, nc = (DAY - y0 - 34) / Math.ceil(dong.length / 2) >= 12 ? 2 : 3, gx = nc === 2 ? 22 : 14, w = (W - gx * (nc - 1)) / nc, moi = Math.ceil(dong.length / nc), h = Math.min(18, (DAY - y0 - 34) / moi);
  dong.forEach((d, i) => { const X = X0 + Math.floor(i / moi) * (w + gx), Y = y0 + (i % moi) * h, b = Y + h / 2 + 3.5; if (d.k) { g.hop(X, Y + 0.8, w, h - 1.6, d.k.m); g.chu(`${d.k.ten}, ${d.n} cửa hàng`, X + 6, b, { c: 9.3, k: 'B', m: d.k.chu }); return; }
    const p = lech(d.tb, d.t11); if (d.x.mo) g.tron(X + 3, Y + h / 2, 2, C.sale); g.chuVua(d.ten + (d.ds > 0 ? '*' : ''), X + 9, b, w - 88, { c: 9.2, k: 'M' }); g.chu(tien(d.r), X + w - 34, b, { c: 9.4, k: 'B', a: 'r' }); g.chu(d.ds > 0 && p <= 0 ? 'riêng' : pt(p).replace(/,\d%/, '%').replace(' lần', ''), X + w, b, { c: 8.4, k: 'S', a: 'r', m: d.ds > 0 && p <= 0 ? C.chu3 : mauLech(p) }); g.ke(X, Y + h, X + w, Y + h, C.ke2, 0.4); }); g.y = y0 + moi * h;
  g.nhoChu(`Chấm vàng là đã mở sale. Dấu * là trong 30 ngày có đội sale đứng tại cửa hàng, doanh thu của đội ghi riêng, không nằm trong số này; giảm vì lý do đó thì ghi “riêng”.${rieng ? ` ${rieng} nơi thuộc nhóm thấp đặc biệt chỉ vì lý do đó.` : ''}`);
}

/* ---------- dải phân tích một cửa hàng ---------- */
function dai(g, S, N, d, H, dau) {
  const y = g.y, M = N.mau, x1 = X0 + 112, wb = 176, x2 = x1 + wb + 18, wr = X0 + W - x2, mo = d.x.mo?.bat_dau, D = d.ngay; g.ke(X0, y, X0 + W, y, C.ke, 0.6);
  g.chuVua(d.ten + (d.ds > 0 ? '*' : ''), X0, y + 15, 106, { c: 11.5, k: 'B' }); g.chu(tien(d.r), X0, y + 35, { c: 18, k: 'B' }); g.chu(mo ? `mở sale ${ddmm(mo)}` : 'chưa mở sale', X0, y + 47, { c: 8.3, m: mo ? C.vang : C.chu3, k: mo ? 'S' : 'R' }); const p = lech(d.n7, d.t11); g.chuVua(`7 ngày qua ${pt(p)}`, X0, y + 58, 106, { c: 8.3, k: 'S', m: mauLech(p) });
  // 30 ngày: hàng chính, hàng sale, vạch ngang là trung bình tháng 11
  const mx = Math.max(1, ...D.map((v) => v[0] + v[1]), d.t11 / 1000), bw = wb / D.length, hb = H - 24, yb = y + H - 13; D.forEach((v, i) => { const a = Math.max(v[0], 0) / mx * hb, b = Math.max(v[1], 0) / mx * hb, z = x1 + i * bw; if (a) g.hop(z, yb - a, bw - 1.2, a, C.chinh); if (b) g.hop(z, yb - a - b, bw - 1.2, b, C.sale); });
  g.ke(x1, yb, x1 + wb, yb, C.ke, 0.6); const yt = yb - d.t11 / 1000 / mx * hb; g.ke(x1, yt, x1 + wb, yt, C.chu, 0.7, '2 2'); if (dau) { g.chu(ddmm(N.tu), x1, yb + 9, { c: 7.3, m: C.chu3 }); g.chu(ddmm(N.den), x1 + wb, yb + 9, { c: 7.3, m: C.chu3, a: 'r' }); } else g.chu(`cao nhất ${so(mx)}`, x1 + wb, yb + 9, { c: 7, m: C.chu3, a: 'r' });
  COT.forEach(([, k, f], i) => { const v = d[k], m = M[k], kem = k !== 'gio' && v != null && m && v < m * 0.75; g.chu(v ? f(v) : '—', x2 + i * wr / 4, y + 17, { c: 14, k: 'B', m: kem ? C.do : C.chu }); });
  g.doan(nhanXet(g, S, N, d, wr, Math.floor((H - 27) / 11.6)), x2, y + 24, wr, { c: 8.9, lh: 1.3, m: C.chu }); g.y += H;
}
function nhanXet(g, S, N, d, r, dong) {
  const M = N.mau, cao = d.g >= 3, y = [], rd = M.don ? d.don / M.don : 1, rg = M.gtd ? d.gtd / M.gtd : 1, p7 = lech(d.n7, d.t11), n = d.x.mo ? Math.round((Date.parse(S.D) - Date.parse(d.x.mo.bat_dau)) / 864e5) + 1 : 0;
  if (cao) y.push(rd >= rg ? `Mạnh ở số đơn, ${so(d.don, 1)} đơn mỗi ngày` : `Mạnh ở giá trị đơn, TB 1 đơn ${tien(d.gtd)}`);
  else y.push(rd < 0.75 && rg < 0.75 ? 'Vừa ít đơn vừa đơn nhỏ' : rd <= rg ? `Ít khách mua, chỉ bằng ${so(rd * 100)}% số đơn của nhóm Cao` : `Đơn nhỏ, TB 1 đơn bằng ${so(rg * 100)}% nhóm Cao`);
  if (p7 != null && Math.abs(p7) >= 10 && d.d11 > 0) {   // 7 ngày qua tăng / giảm do số đơn hay do giá trị mỗi đơn
    const a = d.don7 / d.d11, g7 = d.don7 ? d.n7 / d.don7 : 0, g11 = d.t11 / d.d11, b = g11 ? g7 / g11 : 1, len = p7 > 0, theoDon = len ? a >= b : a <= b;
    y.push(`7 ngày qua ${len ? 'tăng nhờ' : 'giảm vì'} ${theoDon ? `${len ? 'nhiều' : 'ít'} đơn hơn, ${so(d.don7, 1)} đơn mỗi ngày, tháng 11 là ${so(d.d11, 1)}` : `đơn ${len ? 'lớn' : 'nhỏ'} hơn, TB 1 đơn ${tien(g7)}, tháng 11 là ${tien(g11)}`}`);
  }
  if (n >= 7 && p7 != null && p7 < 10) y.push(`mở sale ${n} ngày chưa tăng`); if (d.ng0 >= 2) y.push(`${d.ng0} ngày không có đơn nào`);
  if (d.du && d.du < 14) y.push(`mũ chỉ đủ bán ${so(d.du)} ngày`); if (d.het >= 3) y.push(`đang hết ${d.het} mẫu bán đều`);
  let ra = ''; for (const t of y) { const thu = `${ra}${ra ? ' ' : ''}${t[0].toUpperCase()}${t.slice(1)}.`; if (g.ngat(thu, r, 8.9).length <= dong) ra = thu; } return ra;   // chỉ thêm câu khi còn đủ chỗ
}
const GHI = 'Vạch đứt là trung bình ngày của tháng 11. Nhóm Cao là các cửa hàng từ 100.000 trở lên; số đỏ là thấp hơn mức giữa của nhóm Cao từ 25%.';
const COT = [[['Đơn', '/ ngày'], 'don', (v) => so(v, 1)], [['TB', '1 đơn'], 'gtd', tien], [['Giờ công', '/ ngày'], 'gio', (v) => so(v)], [['Doanh thu', '/ giờ công'], 'dg', tien]];
function chuBieu(g, N) {   // đầu bảng: tên cột và mức giữa của nhóm Cao, chỉ ghi một lần
  const x1 = X0 + 112, x2 = x1 + 194, wr = X0 + W - x2, y = g.y; g.chu('Doanh thu', X0, y + 9, { c: 8.3, m: C.chu3 }); g.chu('30 ngày', X0, y + 19, { c: 8.3, m: C.chu3 }); let z = x1; for (const [m, t] of [[C.chinh, 'Hàng chính'], [C.sale, 'Hàng sale']]) { g.hopTron(z, y + 10, 10, 10, 2, m); z += 14 + g.chu(t, z + 14, y + 19, { c: 8.8, m: C.chu2 }) + 12; }
  COT.forEach(([[a, b], k, f], i) => { const xx = x2 + i * wr / 4; g.chu(a, xx, y + 9, { c: 8.3, m: C.chu3 }); g.chu(b, xx, y + 19, { c: 8.3, m: C.chu3 }); if (N.mau[k]) g.chu(f(N.mau[k]), xx, y + 32, { c: 10, k: 'S', m: C.chu2 }); }); g.chu('Mức của nhóm Cao, để so', x2 - 8, y + 32, { c: 8.3, m: C.chu3, a: 'r' }); g.y += 39;
}

export function thapDacBiet(g, S) {
  const N = xepNhom(S); if (!N) return; const tat = N.cua(1), v = tat.filter((d) => !d.rieng).sort((a, b) => a.r - b.r), rg = tat.filter((d) => d.rieng).sort((a, b) => b.ds - a.ds); if (!tat.length) return;
  const len = v.filter((d) => lech(d.n7, d.t11) >= 10).length, chua = v.filter((d) => !d.x.mo).length, dem = (f) => v.filter(f).length, itDon = dem((d) => N.mau.don && d.don < N.mau.don * 0.75);
  g.moTrang('Nhóm thấp đặc biệt', v.length ? `${v.length} cửa hàng dưới 60.000 cần theo dõi đặc biệt` : 'Không có cửa hàng nào bán dưới 60.000', v.length ? `${len} nơi 7 ngày qua đã bán cao hơn tháng 11 từ 10%, ${v.length - len} nơi chưa lên. ${itDon ? `${itDon} nơi ít đơn hơn hẳn nhóm Cao. ` : ''}${chua ? `${chua} nơi chưa mở sale.` : 'Tất cả đã mở sale.'}` : '');
  if (v.length) { chuBieu(g, N); const chan = 34 + (rg.length ? 40 : 0), top = S.TAT ? 16 : 99, ds = v.slice(0, top), moi = Math.floor((DAY - g.y - chan) / 61), H = Math.min(78, Math.max(61, (DAY - g.y - chan) / Math.min(ds.length, moi))); ds.forEach((d, i) => { if (g.y + H > DAY - (i === ds.length - 1 ? chan - 2 : 4)) { g.moTrang('Nhóm thấp đặc biệt', 'Nhóm thấp đặc biệt, tiếp theo', ''); chuBieu(g, N); } dai(g, S, N, d, H, i === 0); });
    if (v.length > top) g.y += 6 + g.doan(`**${v.length - top} cửa hàng còn lại:** ${noi(v.slice(top).map((d) => `${d.ten} ${tien(d.r)}`))}.`, X0, g.y + 6, W, { c: 9, lh: 1.4 }); }
  if (rg.length) { g.ke(X0, g.y, X0 + W, g.y, C.ke, 0.6); g.y += 6 + g.doan(`**${rg.length} cửa hàng dưới 60.000 vì doanh thu đang ghi cho đội sale**, không phải bán kém: ${noi(rg.map((d) => `${d.ten} ${tien(d.r)} (đội ${tien(d.ds)})`))}.`, X0, g.y + 6, W, { c: 9.2, lh: 1.4 }); }
  if (v.length) g.nhoChu(GHI, { truoc: 3 });
}

export function caoDacBiet(g, S) {
  const N = xepNhom(S); if (!N) return; const v = N.cua(4), gan = N.cua(3).slice(0, Math.max(0, 7 - v.length)), top = S.TAT ? 17 : 99; if (!v.length && !gan.length) return; const giam = [...v, ...gan].filter((d) => lech(d.n7, d.t11) < -10).length;
  g.moTrang('Nhóm cao đặc biệt', v.length ? `${v.length} cửa hàng trên 200.000 cần theo dõi đặc biệt` : 'Chưa có cửa hàng nào trên 200.000', `${v.length ? `Chiếm ${so(sum(v, (d) => d.r) / sum(N.ds, (d) => d.r) * 100)}% doanh thu ${S.noi}. ` : ''}${giam ? `${giam} nơi trong trang này 7 ngày qua bán thấp hơn tháng 11 trên 10%, cần giữ.` : 'Các nơi này vẫn giữ được mức bán.'}`);
  chuBieu(g, N); const n = Math.min(v.length, top) + gan.length, H = Math.min(84, Math.max(64, (DAY - g.y - 30 - (gan.length && v.length ? 28 : 0)) / Math.min(n, 10))); let i = 0; const ve = (d) => { if (g.y + H > DAY - 4) { g.moTrang('Nhóm cao đặc biệt', 'Nhóm cao đặc biệt, tiếp theo', ''); chuBieu(g, N); } dai(g, S, N, d, H, i++ === 0); };
  v.slice(0, top).forEach(ve); if (gan.length) { if (v.length) g.y += 6 + g.h2o(`${gan.length} cửa hàng cao nhất dưới mức 200.000`, X0, g.y + 7, W, { c: 12 }) + 5; gan.forEach(ve); }
  g.nhoChu(GHI + ([...v, ...gan].some((d) => d.ds > 0) ? ' * Có đội sale đứng tại cửa hàng trong 30 ngày, doanh thu của đội ghi riêng.' : ''), { truoc: 3 });
}
