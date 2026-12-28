// NEW - mẫu 4 (25/12/2026): 4 nhóm cửa hàng theo cách chia của Tổng giám đốc, tính trên doanh thu bán tại cửa hàng 30 ngày.
// NEW - 28/12/2026 (anh Hân): BÁO CÁO TUẦN chia nhóm và ghi mọi số theo TUẦN báo cáo (7 ngày), không dùng 30 ngày nữa; mốc quy ra một ngày, giống Bàn làm việc. Báo cáo ngày giữ cách 30 ngày.
// Hai nhóm cần theo dõi đặc biệt (thấp đặc biệt, cao đặc biệt) có trang riêng, mỗi cửa hàng một dải: biểu đồ 30 ngày, các số chính, nhận xét ngắn.
import { X0, W, DAY, C, so, tien, lech, pt, mauLech, ddmm, congNgay, sum, noi } from './khung.js';

export const NHOM = [
  { g: 4, ten: 'Cao đặc biệt', muc: 'trên 200.000', m: '#1B7A4B', chu: '#FFFFFF' }, { g: 3, ten: 'Cao', muc: '100.000 đến 200.000', m: '#9BCFB2', chu: '#14213A' },
  { g: 2, ten: 'Thấp', muc: '60.000 đến dưới 100.000', m: '#F2B8B3', chu: '#14213A' }, { g: 1, ten: 'Thấp đặc biệt', muc: 'dưới 60.000', m: '#B4232A', chu: '#FFFFFF' }];
const MUC7 = { 4: 'trên 6.667 / ngày', 3: '3.333 đến 6.667 / ngày', 2: '2.000 đến 3.333 / ngày', 1: 'dưới 2.000 / ngày' };
export const nhomCua = (v) => (v < 60e6 ? 1 : v < 100e6 ? 2 : v <= 200e6 ? 3 : 4);
const giua = (ds) => { const v = ds.filter((x) => x != null && isFinite(x)).sort((a, b) => a - b); return v.length ? v[Math.floor((v.length - 1) / 2)] : null; };

export function xepNhom(S) {   // mỗi cửa hàng: r = doanh thu 30 ngày tại cửa hàng; rieng = dưới mức chỉ vì doanh thu đang ghi cho đội sale
  if (S._nhom !== undefined) return S._nhom; const N = S.goi.nhom; if (!N?.ch) return (S._nhom = null); const ton = Object.fromEntries((S.goi.ton?.ch || []).map((x) => [x.ma, x]));
  const bk = Object.fromEntries((S.goi.ch?.ch || []).map((x) => [x.ma, x]));
  const ds = !S.NGAY ? S.ch.filter((x) => N.ch[x.ma]).map((x) => {   // báo cáo tuần: r = doanh thu cả tuần, tb = trung bình một ngày của tuần, tr = tuần trước
    const v = N.ch[x.ma], q = x.q.n7, n = x.n.n7, tb = q.dt, b = bk[x.ma] || {}, doi = b.doi7 || 0, t = ton[x.ma] || {}, g = nhomCua(Math.round(tb * 30));
    return { x, ten: x.ten, r: tb * 7, g, g0: nhomCua(Math.round(S.dt(x, 'truoc') * 30)), ds: doi * 7, nds: b.so_ngay_doi_7 || 0, rieng: g === 1 && nhomCua(Math.round((tb + doi) * 30)) > 1, tb, t11: S.dt(x, 't11'), tr: S.dt(x, 'truoc'), n7: tb, c: q.c, s: q.s, don: q.d, sp: q.sl, gsp: q.sl > 0 ? tb / q.sl : null, ns: n.nq, nv: (S.goi.pt?.ng?.[x.ma]?.NV?.[0] || 0) * 7, don7: q.d, d11: x.q.t11.d, gtd: q.d > 0 ? tb / q.d : 0, gio: n.gq, dg: n.gq > 0 ? tb / n.gq : null, ng0: v.ngay.slice(-7).filter((d) => !d[2]).length, ngay: v.ngay, du: t.du_gop || t.du_bh, het: t.het_mau || 0, cho: (t.cho_bh || 0) + (t.cho_nv || 0) };
  }) : S.ch.filter((x) => N.ch[x.ma]).map((x) => { const v = N.ch[x.ma], r = v.c + v.s, g = nhomCua(r), t = ton[x.ma] || {}, n7 = sum(v.ngay.slice(-7), (d) => d[0] + d[1]) * 1000 / 7;
    return { x, ten: x.ten, r, g, ds: v.ds, nds: v.nds, rieng: g === 1 && nhomCua(r + v.ds) > 1, tb: r / 30, t11: S.dt(x, 't11'), n7, don: v.don / 30, sp: v.sl / 30, gsp: v.sl > 0 ? r / v.sl : null, ns: v.nq / 30, nv: v.nv, don7: sum(v.ngay.slice(-7), (d) => d[2]) / 7, d11: x.q.t11.d, gtd: v.don ? r / v.don : 0, gio: v.gq / 30, dg: v.gq > 0 ? r / v.gq : null, ng0: v.ng0, ngay: v.ngay, du: t.du_gop || t.du_bh, het: t.het_mau || 0, cho: (t.cho_bh || 0) + (t.cho_nv || 0) }; });
  const chuan = ds.filter((d) => d.g >= 3 && d.r > 0), mau = { don: giua(chuan.map((d) => d.don)), gtd: giua(chuan.map((d) => d.gtd)), gio: giua(chuan.map((d) => d.gio)), dg: giua(chuan.map((d) => d.dg)) };
  return (S._nhom = { tu: N.tu, den: N.den, ds, mau, sn: S.NGAY ? 30 : 7, ky: S.NGAY ? `${ddmm(N.tu)}–${ddmm(N.den)}` : S.nhan.n7, cua: (g) => ds.filter((d) => d.g === g).sort((a, b) => b.r - a.r) });
}

export function bonNhom(g, S) {
  const N = xepNhom(S); if (!N) return; const n = (k) => N.cua(k).length, rieng = N.ds.filter((d) => d.rieng).length, tong = sum(N.ds, (d) => d.r), mx = Math.max(...NHOM.map((k) => sum(N.cua(k.g), (d) => d.r)));
  g.moTrang('4 nhóm cửa hàng', `${n(4)} cửa hàng cao đặc biệt, ${n(1)} cửa hàng thấp đặc biệt`, `${S.NGAY ? `Chia theo tổng doanh thu bán tại cửa hàng 30 ngày, ${N.ky}.` : `Chia theo doanh thu trung bình mỗi ngày của tuần ${N.ky}, chỉ tính bán tại cửa hàng.`} ${rieng ? `Trong nhóm thấp đặc biệt, ${rieng} nơi có doanh thu đang ghi cho đội sale, còn ${n(1) - rieng} nơi bán thấp thật.` : 'Hai nhóm này được phân tích riêng ở các trang sau.'}`);
  const cot = S.NGAY ? [['Số cửa hàng', X0 + 176], ['Doanh thu 30 ngày', X0 + 190, 'l'], ['1 cửa hàng / ngày', X0 + 374], ['So tháng 11', X0 + 428], ['Đơn / ngày', X0 + 475], ['TB 1 đơn', X0 + W]] : [['Số cửa hàng', X0 + 176], ['Doanh thu / ngày', X0 + 190, 'l'], ['1 cửa hàng / ngày', X0 + 362], ['So tuần trước', X0 + 420], ['So tháng 11', X0 + 470], ['1 giờ công', X0 + W]]; for (const [t, x, a = 'r'] of cot) g.chu(t, x, g.y + 8, { c: 8, m: C.chu3, a }); g.y += 13;
  for (const k of NHOM) {
    const v = N.cua(k.g), y = g.y, r = sum(v, (d) => d.r), so1 = v.length || 1, tb = r / N.sn / so1, cu = S.goc(v.map((d) => d.x), 't11') / so1, don = sum(v, (d) => d.don), rg = v.filter((d) => d.rieng).length, H = 47; g.ke(X0, y, X0 + W, y, C.ke, 0.6); g.hop(X0, y + 6, 5, H - 12, k.m);
    g.chu(k.ten, X0 + 13, y + 21, { c: 12.5, k: 'B' }); g.chu(S.NGAY ? k.muc : MUC7[k.g], X0 + 13, y + 34, { c: 8.8, m: C.chu3 }); g.chu(String(v.length), X0 + 176, y + (S.NGAY ? 28 : 24), { c: 19, k: 'B', a: 'r' }); if (!S.NGAY) g.chu(`tuần trước ${N.ds.filter((d) => d.g0 === k.g).length}`, X0 + 176, y + 36, { c: 8.3, m: C.chu3, a: 'r' });
    const w = r / mx * 62; g.thanh(X0 + 190, y + 9, w, 15, k.m); g.chu(tien(S.NGAY ? r : r / 7), X0 + 190 + Math.max(w, 1.5) + 5, y + 20.5, { c: 10.5, k: 'B' }); g.chu(`${so(r / tong * 100)}% doanh thu${rg ? `, ${rg} nơi có đội sale` : ''}`, X0 + 190, y + 36, { c: 8.3, m: C.chu3 });
    if (v.length && !S.NGAY) { const p = lech(tb, cu), p7 = lech(tb, sum(v, (d) => d.tr) / so1), gc = sum(v, (d) => d.gio), o = (t, x, m) => g.chu(t, x, y + 27.5, { c: 10.5, k: 'B', a: 'r', m }); g.chu(tien(tb), X0 + 362, y + 28, { c: 13, k: 'B', a: 'r' }); o(pt(p7).replace(' lần', ''), X0 + 420, mauLech(p7)); o(pt(p).replace(' lần', ''), X0 + 470, mauLech(p)); o(gc > 0 ? tien(r / 7 / gc) : '—', X0 + W); } else if (v.length) { const p = lech(tb, cu); g.chu(tien(tb), X0 + 374, y + 28, { c: 13, k: 'B', a: 'r' }); g.chu(pt(p), X0 + 428, y + 27.5, { c: 10.5, k: 'B', a: 'r', m: mauLech(p) }); g.chu(so(don / so1, 1), X0 + 475, y + 27.5, { c: 10.5, k: 'B', a: 'r' }); g.chu(tien(don ? r / 30 / don : 0), X0 + W, y + 27.5, { c: 10.5, k: 'B', a: 'r' }); } g.y += H;
  }
  g.ke(X0, g.y, X0 + W, g.y, C.ke, 0.6);
  if (S.TAT) {   // toàn hệ thống: mỗi khu vực có bao nhiêu cửa hàng trong từng nhóm
    g.h2('Mỗi khu vực có bao nhiêu cửa hàng trong từng nhóm', { truoc: 16 }); const kv = S.them.gop || [], x1 = X0 + 130, r = W - 130;
    let z = X0 + 130; for (const k of NHOM) { g.hopTron(z, g.y, 10, 10, 2, k.m); z += 15 + g.chu(k.ten, z + 14, g.y + 9, { c: 9.3 }) + 16; } g.y += 20;
    for (const k of kv) { const v = N.ds.filter((d) => d.x.makv === k.ma); if (!v.length) continue; const y = g.y; g.ke(X0, y, X0 + W, y, C.ke2, 0.6); g.chu(k.ten, X0, y + 18, { c: 11, k: 'S' }); g.chu(`${v.length} cửa hàng, ${tien(sum(v, (d) => d.r) / (S.NGAY ? 1 : 7))}${S.NGAY ? '' : ' / ngày'}`, X0, y + 31, { c: 8.5, m: C.chu3 }); let zz = x1; for (const h of NHOM) { const c = v.filter((d) => d.g === h.g).length, w = c / v.length * (r - 4.5); if (!c) continue; g.hop(zz, y + 8, w, 24, h.m); g.chu(String(c), zz + w / 2, y + 24.5, { c: 12.5, k: 'B', m: h.chu, a: 'g' }); zz += w + 1.5; } g.y += 41; }
    if (rieng) g.nhoChu(`Trong nhóm thấp đặc biệt có ${rieng} cửa hàng đang có đội sale, doanh thu của đội không tính vào cửa hàng nên chưa phải là bán kém.`); return;
  }
  g.h2('Từng cửa hàng trong mỗi nhóm', { truoc: 14, nho: S.NGAY ? 'doanh thu 30 ngày, mức thay đổi so với tháng 11' : 'trung bình mỗi ngày, so tuần trước, so tháng 11' });
  const dong = NHOM.flatMap((k) => { const v = N.cua(k.g); return v.length ? [{ k, n: v.length }, ...v] : []; }), y0 = g.y, nc = (DAY - y0 - 34) / Math.ceil(dong.length / 2) >= 12 ? 2 : 3, gx = nc === 2 ? 22 : 14, w = (W - gx * (nc - 1)) / nc, moi = Math.ceil(dong.length / nc), h = Math.min(18, (DAY - y0 - 34) / moi);
  dong.forEach((d, i) => { const X = X0 + Math.floor(i / moi) * (w + gx), Y = y0 + (i % moi) * h, b = Y + h / 2 + 3.5; if (d.k) { g.hop(X, Y + 0.8, w, h - 1.6, d.k.m); g.chu(`${d.k.ten}, ${d.n} cửa hàng`, X + 6, b, { c: 9.3, k: 'B', m: d.k.chu }); return; }
    const p = lech(d.tb, d.t11); if (d.x.mo) g.tron(X + 3, Y + h / 2, 2, C.sale); const gon = (q) => pt(q).replace(/,\d%/, '%').replace(' lần', '').replace(/^[^\d]0%$/, '0%'), p7 = lech(d.tb, d.tr); g.chuVua(d.ten + (d.ds > 0 ? '*' : ''), X + 9, b, w - (S.NGAY ? 98 : nc === 2 ? 128 : 100), { c: 9.2, k: 'M' }); if (S.NGAY) g.chu(tien(d.r), X + w - 42, b, { c: 9.4, k: 'B', a: 'r' }); else { g.chu(tien(d.tb), X + w - (nc === 2 ? 80 : 60), b, { c: 9.4, k: 'B', a: 'r' }); g.chu(d.tr > 0 ? gon(p7) : 'mới', X + w - (nc === 2 ? 40 : 30), b, { c: 8.4, k: 'S', a: 'r', m: d.tr > 0 ? mauLech(p7) : C.chu3 }); } g.chu(d.ds > 0 && p <= 0 ? 'đội sale' : pt(p).replace(/,\d%/, '%').replace(' lần', ''), X + w, b, { c: 8.4, k: 'S', a: 'r', m: d.ds > 0 && p <= 0 ? C.chu3 : mauLech(p) }); g.ke(X, Y + h, X + w, Y + h, C.ke2, 0.4); }); g.y = y0 + moi * h;
  g.nhoChu(`Chấm vàng là đã mở sale. Dấu * và chữ “đội sale” là nơi trong ${S.NGAY ? '30 ngày' : 'tuần'} có đội sale tới bán, doanh thu ghi cho đội nên số của cửa hàng thấp xuống.${rieng ? ` ${rieng} nơi thuộc nhóm thấp đặc biệt chỉ vì lý do đó.` : ''}`);
}

/* ---------- dải một cửa hàng: trung bình ngày, 14 ngày gần nhất có ghi số, sáu số chính ---------- */
const COT = [[['Số đơn', '/ ngày'], 'don', (v) => so(v, 1)], [['Sản phẩm', '/ ngày'], 'sp', (v) => so(v, 1)], [['TB', '1 sản phẩm'], 'gsp', tien], [['Nhân sự', '/ ngày'], 'ns', (v) => so(v, 1)], [['Giờ công', '/ ngày'], 'gio', (v) => so(v)], [['Doanh thu', '/ giờ công'], 'dg', tien]], XB = X0 + 112;
function chuBieu(g, S) {
  const y = g.y, wr = X0 + W - XB; g.chu('Doanh thu / ngày', X0, y + 9, { c: 8.3, m: C.chu3 }); g.chu(S.NGAY ? 'trung bình 30 ngày' : 'trung bình của tuần', X0, y + 19, { c: 8.3, m: C.chu3 });
  COT.forEach(([[a, b]], i) => { const xx = XB + i * wr / 6; g.chu(a, xx, y + 9, { c: 8.3, m: C.chu3 }); g.chu(b, xx, y + 19, { c: 8.3, m: C.chu3 }); }); g.y += 25;
}
function dai(g, S, N, d, H) {
  const y = g.y, wr = X0 + W - XB, mo = d.x.mo?.bat_dau, D = d.ngay.slice(-14), T = d.t11 / 1000; g.ke(X0, y, X0 + W, y, '#9AA5B1', 0.7);
  g.chuVua(d.ten + (d.ds > 0 ? '*' : ''), X0, y + 13, 106, { c: 11.5, k: 'B' }); g.chu(tien(d.tb), X0, y + 31, { c: 17, k: 'B' }); if (S.NGAY) g.chu(`ngày ${S.nhan.nay}: ${tien(S.dt(d.x, 'nay'))}`, X0, y + 42, { c: 8.8, k: 'S' }); else g.chuVua(`chính ${tien(d.c)}, sale ${tien(d.s)}`, X0, y + 42, 108, { c: 8.8, k: 'S' }); g.chu(S.NGAY ? `30 ngày: ${tien(d.r)}` : `tuần trước: ${tien(d.tr)}`, X0, y + 52, { c: 8.3, m: C.chu3 }); g.chuVua(mo ? `mở sale ${ddmm(mo)}` : 'chưa mở sale', X0, y + 62, 106, { c: 8.3, m: mo ? C.vang : C.chu3, k: mo ? 'S' : 'R' });
  COT.forEach(([, k, f], i) => g.chu(d[k] ? f(d[k]) : '—', XB + i * wr / 6, y + 14, { c: 12.5, k: 'B' }));
  const wb = wr - 40, bw = wb / D.length, mx = Math.max(1, ...D.map((v) => v[0] + v[1]), T), yb = y + H - 12, hb = yb - (y + 29), n0 = Date.parse(N.den + 'T12:00:00Z');
  const yt = yb - T / mx * hb; g.ke(XB, yt, XB + wb + 2, yt, '#8C97A3', 0.8, '3 2'); g.chu('tháng 11', XB + wb + 5, yt - 1.5, { c: 7, m: C.chu3 }); g.chu(tien(d.t11), XB + wb + 5, yt + 7.5, { c: 8.6, k: 'S', m: C.chu2 });
  D.forEach((v, i) => { const t = v[0] + v[1], a = Math.max(v[0], 0) / mx * hb, b = Math.max(v[1], 0) / mx * hb, z = XB + i * bw, w = bw - 3, cuoi = i === D.length - 1; if (a) g.hop(z, yb - a, w, a, C.chinh); if (b) g.hop(z, yb - a - b, w, b, C.sale); const s = so(t), rs = g.rong(s, 7.6, 'B'); g.hop(z + w / 2 - rs / 2 - 0.6, yb - a - b - 9.4, rs + 1.2, 8.4, C.trang); g.chu(s, z + w / 2, yb - a - b - 2.6, { c: 7.6, k: cuoi ? 'B' : 'M', a: 'g', m: t > 0 ? C.chu : C.do }); g.chu(ddmm(new Date(n0 - (D.length - 1 - i) * 864e5).toISOString().slice(0, 10)), z + w / 2, yb + 8, { c: 6.6, m: cuoi ? C.chu : C.chu3, k: cuoi ? 'S' : 'R', a: 'g' }); });
  g.ke(XB, yb, XB + wb, yb, C.ke, 0.6); g.y += H;
}
const ghiChu = (ds, S) => `Sáu số bên phải là trung bình mỗi ngày của ${S.NGAY ? '30 ngày' : 'tuần này'}. Biểu đồ là ${S.NGAY ? '14 ngày gần nhất' : 'từng ngày của tuần trước và tuần này'}, xanh là hàng chính, vàng là hàng sale, vạch đứt là trung bình ngày của tháng 11.${ds.some((d) => d.ds > 0) ? ` * Có đội sale tới bán trong ${S.NGAY ? '30 ngày' : 'tuần'}, doanh thu của đội ghi riêng.` : ''}`;

export function thapDacBiet(g, S) {
  const N = xepNhom(S); if (!N) return; const tat = N.cua(1), v = tat.filter((d) => !d.rieng).sort((a, b) => a.r - b.r), rg = tat.filter((d) => d.rieng).sort((a, b) => b.ds - a.ds); if (!tat.length) return;
  const mucT = S.NGAY ? '60.000' : '2.000 mỗi ngày', soT = (d) => tien(S.NGAY ? d.r : d.tb), len = v.filter((d) => lech(d.n7, d.t11) >= 10).length, chua = v.filter((d) => !d.x.mo).length;
  g.moTrang('Nhóm thấp đặc biệt', v.length ? `${v.length} cửa hàng dưới ${mucT} cần theo dõi đặc biệt` : `Không có cửa hàng nào bán dưới ${mucT}`, v.length ? `${!S.NGAY && !len ? 'Chưa nơi nào bán cao hơn tháng 11 từ 10%.' : `${len} nơi ${S.NGAY ? '7 ngày qua' : 'tuần này'} đã bán cao hơn tháng 11 từ 10%, ${v.length - len} nơi chưa lên.`} ${chua ? `${chua} nơi chưa mở sale.` : 'Tất cả đã mở sale.'}` : '');
  if (v.length) { chuBieu(g, S); const chan = 34 + (rg.length ? 40 : 0), top = S.TAT ? 16 : 99, ds = v.slice(0, top), moi = Math.floor((DAY - g.y - chan) / 67), H = Math.min(88, Math.max(67, (DAY - g.y - chan) / Math.min(ds.length, moi))); ds.forEach((d, i) => { if (g.y + H > DAY - (i === ds.length - 1 ? chan - 2 : 4)) { g.moTrang('Nhóm thấp đặc biệt', 'Nhóm thấp đặc biệt, tiếp theo', ''); chuBieu(g, S); } dai(g, S, N, d, H); });
    if (v.length > top) g.y += 6 + g.doan(`**${v.length - top} cửa hàng còn lại:** ${noi(v.slice(top).map((d) => `${d.ten} ${soT(d)}`))}.`, X0, g.y + 6, W, { c: 9, lh: 1.4 }); }
  if (rg.length) { g.ke(X0, g.y, X0 + W, g.y, C.ke, 0.6); g.y += 6 + g.doan(`**${rg.length} cửa hàng dưới ${mucT} vì doanh thu đang ghi cho đội sale**, không phải bán kém: ${noi(rg.map((d) => `${d.ten} ${soT(d)} (đội ${tien(S.NGAY ? d.ds : d.ds / Math.max(1, d.nds))}${S.NGAY ? '' : `, ${d.nds} ngày`})`))}.`, X0, g.y + 6, W, { c: 9.2, lh: 1.4 }); }
  if (v.length) g.nhoChu(ghiChu(v, S), { truoc: 3 });
}

export function caoDacBiet(g, S) {
  const N = xepNhom(S); if (!N) return; const mucC = S.NGAY ? '200.000' : '6.667 mỗi ngày', v = N.cua(4), gan = N.cua(3).slice(0, Math.max(0, 6 - v.length)), top = S.TAT ? (S.NGAY ? 17 : 15) : 99; if (!v.length && !gan.length) return; const giam = [...v, ...gan].filter((d) => lech(d.n7, d.t11) < -10).length;
  g.moTrang('Nhóm cao đặc biệt', v.length ? `${v.length} cửa hàng trên ${mucC} cần theo dõi đặc biệt` : `Chưa có cửa hàng nào trên ${mucC}`, `${v.length ? `Chiếm ${so(sum(v, (d) => d.r) / sum(N.ds, (d) => d.r) * 100)}% doanh thu ${S.noi}. ` : ''}${giam ? `${giam} nơi trong trang này ${S.NGAY ? '7 ngày qua ' : ''}bán thấp hơn tháng 11 trên 10%, cần giữ.` : 'Các nơi này vẫn giữ được mức bán.'}`);
  chuBieu(g, S); const n = Math.min(v.length, top) + gan.length, H = Math.min(96, Math.max(70, (DAY - g.y - 36 - (gan.length && v.length ? 28 : 0)) / Math.min(n, 8))); const cuoi = [...v.slice(0, top), ...gan].at(-1), ve = (d) => { if (g.y + H > DAY - (d === cuoi && !S.NGAY ? (v.length > top ? 72 : 30) : 4)) { g.moTrang('Nhóm cao đặc biệt', 'Nhóm cao đặc biệt, tiếp theo', ''); chuBieu(g, S); } dai(g, S, N, d, H); };
  v.slice(0, top).forEach(ve); if (gan.length) { if (v.length) g.y += 6 + g.h2o(`${gan.length} cửa hàng cao nhất dưới mức ${S.NGAY ? '200.000' : '6.667'}`, X0, g.y + 7, W, { c: 12 }) + 5; gan.forEach(ve); }
  if (!S.NGAY && v.length > top) g.y += 6 + g.doan(`**${v.length - top} cửa hàng còn lại:** ${noi(v.slice(top).map((d) => `${d.ten} ${tien(d.tb)}`))}.`, X0, g.y + 6, W, { c: 9, lh: 1.4 });
  g.nhoChu(ghiChu([...v, ...gan], S), { truoc: 3 });
}
