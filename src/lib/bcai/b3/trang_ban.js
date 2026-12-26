// NEW - 3.250.0: báo cáo khu vực mẫu 3 — các trang về doanh thu, giá trị đơn, cửa hàng, giờ công, chương trình sale.
import { X0, W, DAY, C, MAU_O, dinh, so, tien as tr, tien as nghin, lech, pt, mauLech, hon, ddmm, sum, noi } from './khung.js';

const em = (p) => [pt(p), mauLech(p), 1];
const vua = (ds, n) => ds.slice(0, n);

export function tongQuan(g, S) {
  const { G, P, A, B, NGAY } = S, p = lech(A.dt, B.dt), sale = G[P].s.dt / A.dt * 100;
  g.moTrang('Tổng quan', NGAY ? `Ngày ${S.nhan.nay} ${S.cua} bán ${tr(A.dt)}, ${hon(p)} tháng 11` : `${S.TAT ? 'Toàn hệ thống' : 'Khu vực'} bán ${tr(A.dt)} mỗi ngày, ${hon(p)} tháng 11`,
    NGAY ? `So với hôm trước ${pt(lech(A.dt, G.hom.tong.dt))}, so với trung bình 7 ngày trước ${pt(lech(A.dt, G.tb7.tong.dt))}. Hàng sale chiếm ${so(sale)}% doanh thu.`
      : `So với 7 ngày trước đó ${pt(lech(A.dt, G.truoc.tong.dt))}. Hàng chính ${pt(lech(G.n7.c.dt, G.t11.c.dt))} so với tháng 11, hàng sale chiếm ${so(sale)}% doanh thu.`);
  g.chuGiai([[C.chinh, 'Hàng chính'], [C.sale, 'Hàng sale']], 'nghìn đồng, trung bình mỗi ngày');
  const ky = NGAY ? [['Tháng 11', '', 't11'], ['7 ngày trước', S.nhan.tb7, 'tb7'], ['Hôm trước', S.nhan.hom, 'hom'], [`Ngày ${S.nhan.nay}`, '', 'nay']] : [['Tháng 11', '', 't11'], ['7 ngày trước', S.nhan.truoc, 'truoc'], ['7 ngày qua', S.nhan.n7, 'n7'], [`Ngày ${S.nhan.nay}`, '', 'nay']];
  const mx = Math.max(...ky.map((k) => G[k[2]].tong.dt)), x1 = X0 + 114, r = W - 114;
  for (const [t, n, k] of ky) {
    const dam = k === P, y = g.y, a = Math.max(G[k].c.dt, 0) / mx * r * 0.84, b = Math.max(G[k].s.dt, 0) / mx * r * 0.84, w = g.chu(t, X0, y + 15.3, { c: 10, k: dam ? 'B' : 'M' }); if (n) g.chu(n, X0 + w + 4, y + 15.3, { c: 8.5, m: C.chu3 });
    g.hop(x1, y, a, 23, C.chinh); if (a > g.rong(tr(G[k].c.dt), 10.5, 'S') + 9) g.chu(tr(G[k].c.dt), x1 + 6, y + 15.3, { c: 10.5, k: 'S', m: C.trang }); let z = x1 + a;
    if (G[k].s.dt > 1e5) { g.hop(z + 1.5, y, b, 23, C.sale); if (b > g.rong(tr(G[k].s.dt), 10.5, 'S') + 11) g.chu(tr(G[k].s.dt), z + 7, y + 15.3, { c: 10.5, k: 'S' }); z += b + 1.5; }
    g.chu(tr(G[k].tong.dt), z + 7, y + 16.4, { c: 14, k: 'B' }); g.y += 28;
  }
  g.y += 8; const o = (ten, v, cu, f) => [ten, f(v), [em(lech(v, cu)), [`so với ${f(cu)}`]]];
  g.bon([o(NGAY ? 'Số đơn' : 'Số đơn mỗi ngày', A.don, B.don, so), o(NGAY ? 'Sản phẩm bán ra' : 'Sản phẩm mỗi ngày', A.sl, B.sl, so), o('TB 1 đơn', A.gtd, B.gtd, nghin), o('TB 1 sản phẩm', A.gia, B.gia, nghin)]);
  // 35 ngày
  const n35 = S.goi.tong?.ngay35 || []; g.h2('Doanh thu từng ngày, 35 ngày gần nhất', { truoc: 11 });
  const m35 = Math.max(1, ...n35.map((x) => x.dt)), bw = (W + 2) / Math.max(n35.length, 1), H = 128, y0 = g.y + H + 8;
  n35.forEach((x, j) => {
    const z = X0 + j * bw, w = bw - 2, c = Math.max(x.bh_c + x.nv_c, 0) / m35 * H, s = Math.max(x.bh_s + x.nv_s, 0) / m35 * H;
    if (c) g.hop(z, y0 - c, w, c, C.chinh); if (s) g.hop(z, y0 - c - s - (s > 1 ? 1 : 0), w, s, C.sale);
    if (j === 0 || j % 7 === 6) g.chu(ddmm(x.ngay), z + w / 2, y0 + 10, { c: 7.6, m: C.chu2, a: 'g' }); else if (x.thu === 'CN') g.chu('CN', z + w / 2, y0 + 10, { c: 7, m: C.chu3, a: 'g' });
  });
  // ghi số ở các ngày cần đọc: Chủ nhật, ngày cao nhất, thấp nhất
  const co = n35.map((x) => x.dt), jx = co.indexOf(Math.max(...co)), jn = co.indexOf(Math.min(...co)); n35.forEach((x, j) => { if (!(j === jx || j === jn || x.thu === 'CN')) return; const z = X0 + j * bw + (bw - 2) / 2, y = y0 - Math.max(x.dt, 0) / m35 * H - 4, t = tr(x.dt), w = g.rong(t, 7.8, 'S'); const xx = Math.min(X0 + W - w / 2, Math.max(X0 + w / 2, z)); g.hop(xx - w / 2 - 1.5, y - 7.4, w + 3, 9, C.trang); g.chu(t, xx, y, { c: 7.8, k: 'S', a: 'g' }); });
  g.y = y0 + 12; const mo0 = S.v_mo.map((x) => x.mo.bat_dau).filter(Boolean).sort()[0]; g.nhoChu(`${mo0 ? `Từ ${ddmm(mo0)} bắt đầu mở chương trình sale tại cửa hàng. ` : ''}CN là Chủ nhật.`, { truoc: 4 });
  // giữa trang: so cửa hàng (ngày) hoặc so khu vực (tuần, toàn hệ thống)
  const gop = S.them.gop || [];
  if ((!NGAY || S.TAT) && gop.length) {
    const ds = gop.map((x) => ({ ten: x.ten, ma: x.ma, v: x[P], p: lech(x[P], x.t11) })).sort((a, b) => b.p - a.p), i = ds.findIndex((x) => x.ma === S.kv), n = ds.length;
    g.h2(S.TAT ? `${ds[0].ten} tăng nhiều nhất so với tháng 11` : i === 0 ? `${S.tenKv} tăng nhiều nhất trong ${n} khu vực` : i === n - 1 ? `${S.tenKv} tăng ít nhất trong ${n} khu vực` : `${S.tenKv} đứng thứ ${i + 1} trong ${n} khu vực`, { truoc: 11 });
    const w = (W - 6 * (n - 1)) / n; ds.forEach((x, j) => { const z = X0 + j * (w + 6), y = g.y; g.hopTron(z, y, w, 50, 3, x.ma === S.kv ? '#FBE3EF' : C.nen); g.chu(pt(x.p), z + 8, y + 18, { c: 14, k: 'B' }); g.chuVua(x.ten, z + 8, y + 30, w - 12, { c: 9, k: 'S' }); g.chuVua(`${tr(x.v)}${S.moiNgay}`, z + 8, y + 42, w - 12, { c: 7.8, m: C.chu2 }); }); g.y += 52;
  } else {
    const dl = (x) => S.dt(x) - S.dt(x, 't11'), w = (W - 32) / 3; g.h2('So các cửa hàng trong khu vực', { truoc: 11 }); const y = g.y;
    [['Bán nhiều nhất', C.chu, [...S.ch].sort((a, b) => S.dt(b) - S.dt(a))], ['Tăng nhiều nhất', C.xanh, [...S.ch].sort((a, b) => dl(b) - dl(a))], ['Giảm nhiều nhất', C.do, S.ch.filter((x) => !x.khac && dl(x) < 0).sort((a, b) => dl(a) - dl(b))]].forEach(([t, m, ds], i) => {
      const z = X0 + i * (w + 16); g.chu(t, z, y + 9, { c: 10, k: 'S', m }); g.y = Math.max(g.y, g.bang(z, y + 14, w, [['', 0], ['', 36, 'r'], ['', 42, 'r']], vua(ds, 10).map((x) => [x.ten, [tr(S.dt(x)), C.chu, 'B'], [`${dl(x) > 0 ? '+' : dl(x) < 0 ? '−' : ''}${tr(Math.abs(dl(x)))}`, mauLech(dl(x)), 'S']]), { dau: false, cao: 15.6, c: 9.3 }));
    });
    g.nhoChu(`Số đậm là doanh thu ngày ${S.nhan.nay}, số màu là chênh so với trung bình ngày của tháng 11.`, { truoc: 4 });
  }
}

// NEW - 26/12/2026: thay trang hàng chính bằng trang cân đối. Mở sale thì hàng chính giảm là đương nhiên, nên phải đặt cạnh phần hàng sale bán thêm.
export function canDoi(g, S) {
  const { G, P } = S, dau = (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${tr(Math.abs(v))}`, dc = G[P].c.dt - G.t11.c.dt, ds = G[P].s.dt - G.t11.s.dt, d = dc + ds;
  g.moTrang('Hàng chính và hàng sale', `Hàng sale thêm ${tr(ds)}, hàng chính ${dc < 0 ? 'giảm' : 'tăng'} ${tr(Math.abs(dc))}, ${S.noi} ${d >= 0 ? 'tăng' : 'giảm'} ${tr(Math.abs(d))}`, `So với trung bình ngày của tháng 11, lúc chưa triển khai sale.${dc < 0 && ds > 0 ? ` Cứ mất 1 đồng hàng chính thì hàng sale bù được ${so(ds / -dc, 2)} đồng.` : ''}`);
  // từ tháng 11 tới nay: ba bước
  const mx = Math.max(G.t11.tong.dt, G.t11.tong.dt + Math.max(ds, 0), G[P].tong.dt), x1 = X0 + 128, r = W - 128 - 62, q = (v) => Math.max(v, 0) / mx * r, c1 = Math.max(G[P].c.dt, 0);
  [['Tháng 11', 0, G.t11.tong.dt, C.cu, tr(G.t11.tong.dt), C.chu], [dc < 0 ? 'Hàng chính giảm' : 'Hàng chính tăng', Math.min(G.t11.tong.dt, G.t11.tong.dt + dc), Math.abs(dc), dc < 0 ? '#E08B86' : C.chinh, dau(dc), mauLech(dc)], ['Hàng sale thêm', G.t11.tong.dt + dc, ds, C.sale, dau(ds), mauLech(ds)], [S.kyTen, 0, G[P].tong.dt, C.chinh, tr(G[P].tong.dt), C.chu]].forEach(([t, a, b, m, n, mc], i) => {
    const y = g.y; g.chu(t, X0, y + 15, { c: 11, k: i === 3 ? 'B' : 'S' }); if (i === 3) { g.hop(x1, y, q(c1), 21, C.chinh); g.hop(x1 + q(c1), y, q(G[P].s.dt), 21, C.sale); } else g.hop(x1 + q(a), y, Math.max(q(b), 1), 21, m); g.chu(n, x1 + q(a) + q(b) + 7, y + 15.4, { c: 13, k: 'B', m: mc }); if (i < 3) { const v = x1 + (i === 0 ? q(b) : i === 1 ? (dc < 0 ? q(a) : q(a) + q(b)) : q(a) + q(b)); g.ke(v, y + 21, v, y + 28, '#8C97A3', 0.7, '2 2'); } g.y += 28; });
  // bảng cân đối theo loại cửa hàng và theo ngành hàng
  const cong = (v, k, f) => sum(v, (x) => x.q[k][f]), dong = (t, a) => ({ t, ...a }), ch = (v) => ({ t11: S.goc(v, 't11'), c: cong(v, P, 'c') - sum(v, (x) => S.them.ch?.[x.ma]?.t11?.c), s: cong(v, P, 's') - sum(v, (x) => S.them.ch?.[x.ma]?.t11?.s) }), ng = (k) => ({ t11: G.t11[k].dt, c: G[P][k + '_c'].dt - G.t11[k + '_c'].dt, s: G[P][k + '_s'].dt - G.t11[k + '_s'].dt });
  const bang = [S.v_mo.length && dong(`${S.v_mo.length} cửa hàng đã mở sale`, ch(S.v_mo)), S.v_ch.length && dong(`${S.v_ch.length} cửa hàng chưa mở sale`, ch(S.v_ch)), dong('Mũ bảo hiểm', ng('bh')), dong('Nón vải', ng('nv'))].filter(Boolean), cx = [250, 322, 394, 462, W].map((v) => X0 + v);
  g.y += 8; ['Tháng 11', 'Hàng chính', 'Hàng sale', 'Cân đối', S.nhan[P]].forEach((t, i) => g.chu(t, cx[i], g.y + 9, { c: 8.5, m: C.chu3, a: 'r' })); g.y += 14;
  bang.forEach((x, i) => { const y = g.y, cd = x.c + x.s; g.ke(X0, y, X0 + W, y, i === 2 ? '#9AA5B1' : C.ke, i === 2 ? 1 : 0.6); g.chuVua(x.t, X0, y + 15, 180, { c: 10.5, k: 'S' }); [[tr(x.t11), C.chu2, 'R'], [dau(x.c), mauLech(x.c), 'S'], [dau(x.s), x.s > 0 ? C.xanh : C.chu3, 'S'], [dau(cd), mauLech(cd), 'B'], [tr(x.t11 + cd), C.chu, 'B']].forEach(([t, m, k], j) => g.chu(t, cx[j], y + 15, { c: 11, k, m, a: 'r' })); g.y += 22; }); g.ke(X0, g.y, X0 + W, g.y, C.ke, 0.6);
  // từng cửa hàng đã mở sale: trái là hàng chính mất, phải là hàng sale bù
  const v = S.v_mo.map((x) => ({ x, t: S.dt(x, 't11'), c: x.q[P].c - x.q.t11.c, s: x.q[P].s - x.q.t11.s })).map((x) => ({ ...x, d: x.c + x.s })).sort((a, b) => b.d - a.d); if (!v.length) return; const am = v.filter((x) => x.d < 0).length, cat = S.TAT && v.length > 28, ds2 = cat ? [...v.slice(0, 14), ...v.slice(-14)] : v;
  g.h2(`${v.length - am} cửa hàng hàng sale bù đủ phần hàng chính giảm${am ? `, ${am} cửa hàng chưa bù đủ` : ''}`, { truoc: 13, sau: 6 }); g.chuGiai([['#E08B86', 'Hàng chính giảm'], [C.sale, 'Hàng sale thêm']], cat ? '14 cửa hàng cao nhất và 14 cửa hàng thấp nhất' : 'trung bình ngày, so với tháng 11');
  const h = Math.max(11.5, Math.min(17, (DAY - g.y - 18) / ds2.length)), xg = X0 + 232, rt = 86, rp = 132, m = Math.max(1, ...v.map((x) => Math.max(-x.c / rt, x.s / rp)));
  ds2.forEach((x) => { if (g.y + h > DAY - 2) { g.moTrang('Hàng chính và hàng sale', 'Cân đối từng cửa hàng, tiếp theo', ''); } const y = g.y, t = y + h / 2 + 3.3, bh = Math.min(9, h - 3), yb = y + (h - bh) / 2; g.ke(X0, y, X0 + W, y, C.ke2, 0.5); g.chuVua(x.x.ten + (x.x.khac ? '*' : ''), X0, t, 98, { c: 9.4, k: 'M' });
    const a = Math.max(-x.c, 0) / m, b = Math.max(x.s, 0) / m; g.hop(xg - a, yb, a, bh, '#E08B86'); g.hop(xg, yb, b, bh, C.sale); g.chu(dau(x.c), xg - a - 4, t, { c: 8.6, a: 'r', m: C.chu2 }); g.chu(dau(x.s), xg + b + 4, t, { c: 8.6, m: C.chu2 }); g.chu(dau(x.d), X0 + W - 52, t, { c: 10.5, k: 'B', a: 'r', m: mauLech(x.d) }); g.chu(tr(x.t + x.d), X0 + W, t, { c: 9.4, k: 'S', a: 'r' }); g.y += h; });
  g.ke(xg, g.y - h * Math.min(ds2.length, 60), xg, g.y, '#8C97A3', 0.7); g.nhoChu(`Cột đậm có màu là cân đối, cột cuối là doanh thu ${S.NGAY ? `ngày ${S.nhan.nay}` : 'mỗi ngày'}.${ds2.some((x) => x.x.khac) ? ' * Đang có đội sale, doanh thu của đội ghi riêng.' : ''}`, { truoc: 4 });
}

export function giaTri(g, S) {
  const { G, P, A, B, NGAY } = S, moc = [['Tháng 11', 't11', C.cu], [S.nhan[S.T7], S.T7, C.cu], [S.nhan[P], P, C.chinh]], gc = G[P].c.gia, g0 = G.t11.c.gia;
  g.moTrang('Giá trị trung bình và tỷ trọng', `TB 1 sản phẩm ${nghin(A.gia)}, TB 1 đơn ${nghin(A.gtd)}`, `Hàng chính TB 1 sản phẩm ${nghin(gc)}, tháng 11 là ${nghin(g0)}.${G[P].s.sl > 0 ? ` Hàng sale TB 1 sản phẩm ${nghin(G[P].s.gia)}.` : ''}`);
  const w2 = (W - 22) / 2, y0 = g.y;
  [['TB 1 sản phẩm', 'gia'], ['TB 1 đơn', 'gtd']].forEach(([t, q], i) => { const z = X0 + i * (w2 + 22), p = lech(A[q], B[q]), m = Math.max(...moc.map((k) => G[k[1]].tong[q])); g.ke(z, y0, z + w2, y0, C.chu, 2); g.h3(t, z, y0 + 9); g.chu(nghin(A[q]), z, y0 + 56, { c: 34, k: 'B' }); g.chu(pt(p), z + w2, y0 + 50, { c: 14, k: 'B', m: mauLech(p), a: 'r' }); g.chu('so với tháng 11', z + w2, y0 + 60, { c: 8, m: C.chu3, a: 'r' });
    moc.forEach(([n, k, mm], j) => { const y = y0 + 68 + j * 15.5, v = G[k].tong[q]; g.chuVua(n, z, y + 8.5, 52, { c: 9 }); const wb = v / m * (w2 - 56) * 0.78; g.thanh(z + 56, y, wb, 10, mm); g.chu(nghin(v), z + 56 + wb + 5, y + 8.5, { c: 9.5, k: 'B' }); }); }); g.y = y0 + 116;
  g.h2('Từng nhóm hàng', { truoc: 12 }); const w4 = (W - 27) / 4, y1 = g.y;
  [['bh_c', 'Mũ bảo hiểm chính'], ['bh_s', 'Mũ bảo hiểm sale'], ['nv_c', 'Nón vải chính'], ['nv_s', 'Nón vải sale']].forEach(([q, t], i) => {
    const z = X0 + i * (w4 + 9), sa = q.endsWith('s'), x = G[P][q], [k0, n0] = sa ? [S.T7, S.nhan[S.T7]] : ['t11', 'Tháng 11'], y = G[k0][q]; g.hop(z, y1, w4, 142, sa ? '#FDF8EC' : '#F6F8F8'); g.hop(z, y1, w4, 4, sa ? C.sale : C.chinh); g.chuVua(t, z + 8, y1 + 20, w4 - 12, { c: 10, k: 'S' });
    [['TB 1 sản phẩm', 'gia'], ['TB 1 đơn', 'gtd']].forEach(([n, f], j) => { const yy = y1 + 26 + j * 46; g.chu(n, z + 8, yy + 10, { c: 8.5, m: C.chu2 }); const co = x.sl > 0; g.chu(co ? nghin(x[f]) : '—', z + 8, yy + 27, { c: 17, k: 'B' }); if (y.sl > 0 && y[f] > 0) { const a = g.chuVuaR(`${n0}: ${nghin(y[f])}`, z + 8, yy + 39, w4 - 46, { c: 7.8, m: C.chu3 }); if (co) g.chu(pt(lech(x[f], y[f])), z + 11 + a, yy + 39, { c: 7.8, k: 'B', m: mauLech(lech(x[f], y[f])) }); } });
    g.ke(z + 8, y1 + 122, z + w4 - 8, y1 + 122, C.ke, 0.6); g.chuVua(`${so(x.sl)} cái, ${so(x.don)} đơn${S.moiNgay}`, z + 8, y1 + 134, w4 - 14, { c: 8.2, k: 'M', m: C.chu2 });
  }); g.y = y1 + 142;
  // tỷ trọng lồng nhau: khối mũ bảo hiểm và khối nón vải, trong mỗi khối chia tiếp hàng chính, hàng sale
  g.h2('Tỷ trọng doanh thu', { truoc: 13 }); g.chuGiai([[C.chu, 'Mũ bảo hiểm'], ['#6A7A8C', 'Nón vải'], [C.chinh, 'Hàng chính'], [C.sale, 'Hàng sale']]);
  const duong = (v) => Math.max(v || 0, 0), r = W - 58, xt = X0 + 58;
  [...moc].reverse().forEach(([n, k]) => {
    const to = k === P, h1 = to ? 23 : 16, h2 = to ? 30 : 17, y = g.y, bh = duong(G[k].bh.dt), nv = duong(G[k].nv.dt), tg = bh + nv || 1, pb = Math.round(bh / tg * 1000) / 10; g.chuVua(n, X0, y + (h1 + h2) / 2 + 3.5, 54, { c: to ? 10 : 9, k: to ? 'B' : 'R' }); let z = xt;
    [['Mũ bảo hiểm', 'bh', bh, pb, C.chu], ['Nón vải', 'nv', nv, 100 - pb, '#6A7A8C']].filter((x) => x[2] > 0).forEach(([t, q, v, p, m]) => {
      const w = v / tg * (r - 3); g.hop(z, y, w, h1, m); const s = `${t} ${so(p, 1)}%`; g.chuVua(s, z + 7, y + h1 / 2 + 3.6, w - 12, { c: to ? 11.5 : 9, k: 'B', m: C.trang }); if (to && g.rong(s, 11.5, 'B') + g.rong(tr(v), 11) + 28 < w) g.chu(tr(v), z + w - 7, y + h1 / 2 + 3.8, { c: 11, k: 'S', m: C.trang, a: 'r' });
      const c = duong(G[k][q + '_c'].dt), sa = duong(G[k][q + '_s'].dt), t2 = c + sa || 1, pc = Math.round(c / t2 * 1000) / 10; let zz = z;
      [['Chính', c, pc, C.chinh, C.trang], ['Sale', sa, 100 - pc, C.sale, C.chu]].filter((x) => x[1] / t2 > 0.002).forEach(([nn, vv, pp, mm, mc], i, ds) => { const ww = vv / t2 * (w - 1.5 * (ds.length - 1)); g.hop(zz, y + h1 + 1.5, ww, h2, mm); const c1 = to ? 10.5 : 8.6, d = [`${nn} ${so(pp, 1)}%`, `${so(pp, 1)}%`, `${so(pp)}%`].find((s) => g.rong(s, c1, 'S') + 8 <= ww); if (d) g.chu(d, zz + 6, y + h1 + 1.5 + (to ? 13 : h2 / 2 + 3.2), { c: c1, k: 'S', m: mc }); else if (g.rong(`${so(pp)}%`, 7.6, 'S') + 5 <= ww) g.chu(`${so(pp)}%`, zz + 3, y + h1 + 1.5 + h2 / 2 + 2.8, { c: 7.6, k: 'S', m: mc }); if (to && g.rong(tr(vv), 9) + 8 <= ww) g.chu(tr(vv), zz + 6, y + h1 + 25.5, { c: 9, m: mc }); zz += ww + 1.5; });
      z += w + 3;
    }); g.y += h1 + h2 + (to ? 11 : 8);
  });
  // mức giá
  const gi = S.goi.hang?.gia || [], tong = sum(gi, (x) => x.sl), gn = NGAY ? (x) => (tong ? x.sl / tong * 100 : 0) : (x) => x.tt_sl; if (!gi.length || DAY - g.y < 100) return;
  g.h2('Khách mua ở mức giá nào', { truoc: 7, nho: 'số cái mỗi ngày và tỷ lệ, xám là tháng 11' }); const hh = Math.min(74, DAY - g.y - 32), bw = W / gi.length, m = Math.max(1, ...gi.map((x) => Math.max(gn(x), x.tt_sl_t11 || 0))), dayC = g.y + hh + 10;
  gi.forEach((x, i) => { const cx = X0 + i * bw + bw / 2, t = x.ten.replace(/ nghìn/g, '').replace(/1,2 triệu/g, '1.200'); [[x.tt_sl_t11 || 0, C.cu, -35, 'R', x.sl_t11 || 0, C.chu], [gn(x), C.chinh, 1, 'B', (NGAY ? x.sl : x.sl_n7) || 0, C.trang]].forEach(([v, mm, dx, k, sl, mc]) => { const h = v / m * hh, trong = h >= 15; g.cot(cx + dx, dayC - h, 34, h, mm); if (trong) g.chu(so(sl), cx + dx + 17, dayC - h + 11, { c: 9, k: 'B', m: mc, a: 'g' }); g.chu(so(v) + '%', cx + dx + 17, dayC - h - (trong ? 4 : 13), { c: 9, k, m: k === 'B' ? C.chu : C.chu3, a: 'g' }); if (!trong) g.chu(so(sl), cx + dx + 17, dayC - h - 3.5, { c: 8, k, m: C.chu2, a: 'g' }); }); g.chu(t, cx, dayC + 12, { c: 8.8, a: 'g' }); }); g.y = dayC + 16;
}

/* ---------- cửa hàng ---------- */
const GHI_O = 'Mỗi ô: doanh thu, mức thay đổi so với tháng 11, số người, giờ công, bán được bao nhiêu mỗi giờ công. Mũi tên lên là mỗi giờ công bán hơn tháng 11, xuống là bán ít hơn. ';
function o1(g, S, x, X, Y, w, h) {
  const p = lech(S.dt(x), S.dt(x, 't11')), m = Math.abs(p ?? 100), b = m >= 50 ? 3 : m >= 20 ? 2 : 1, xam = x.khac && (p ?? 1) <= 0, k = xam ? 'xx' : ((p ?? 1) > 0 ? 't' : 'g') + b, mc = k === 't3' || k === 'g3' ? C.trang : C.chu, n = x.n[S.P], e = S.moi(x), e0 = S.moi(x, 't11');
  g.hopTron(X, Y, w, h, 3, MAU_O[k]); const ten = x.ten + (x.khac ? '*' : ''); g.chuVua(ten, X + 7, Y + 13, w - 11, { c: 8.6, k: 'S', m: mc }); const a = g.chu(tr(S.dt(x)), X + 7, Y + 33, { c: 19, k: 'B', m: mc }); 
  if (xam) g.chuVua(S.NGAY ? 'đang sale, ghi riêng' : 'có đợt sale, ghi riêng', X + 7, Y + 44, w - 11, { c: 7.9, k: 'M', m: mc }); else { g.chu(pt(p), X + 7, Y + 44.5, { c: 8.8, k: 'S', m: mc }); if (x.mo?.bat_dau) g.chu(ddmm(x.mo.bat_dau), X + w - 7, Y + 44.5, { c: 7.8, m: mc, a: 'r' }); }
  g.ke(X + 7, Y + h - 30, X + w - 7, Y + h - 30, mc === C.trang ? '#9CC4AE' : '#B9C2CB', 0.6);
  if (n.gq > 0) { g.chuVua(`${so(n.nq, S.NGAY ? 0 : 1)} người, ${so(n.gq)} giờ`, X + 7, Y + h - 19, w - 11, { c: 8.3, m: mc }); if (e != null && e0) { const len = e >= e0 * 0.99, u = X + 7, v = Y + h - 8; g.da(len ? [[u, v], [u + 6, v], [u + 3, v - 6]] : [[u, v - 6], [u + 6, v - 6], [u + 3, v]], mc); g.chuVua(`${so(e / 1000)} / giờ công`, X + 16, Y + h - 8, w - 20, { c: 8.8, k: 'B', m: mc }); } else if (e != null) g.chuVua(`${so(e / 1000)} / giờ công`, X + 7, Y + h - 8, w - 11, { c: 8.8, k: 'B', m: mc }); } else g.chuVua('đang có đợt sale', X + 7, Y + h - 19, w - 11, { c: 8.3, m: mc });
}
function trangCh(g, S, muc, tieu, v, mota, cuoi) {
  const s1 = sum(v, (x) => S.dt(x)), s0 = S.goc(v, 't11'), n1 = sum(v, (x) => x.n[S.P].nq), n0 = S.nsT(v, 't11', 'nq'), g1 = sum(v, (x) => x.n[S.P].gq), gg = S.nsT(v, 't11', 'gq'), e1 = g1 ? s1 / g1 : 0, e0 = gg ? s0 / gg : 0, o = (t, a, c, p, mm) => [t, a, [[`tháng 11: ${c}`], [pt(p), mm ? mauLech(p) : C.chu2, 1]]];
  g.moTrang(muc, tieu, mota); g.bon([o('Doanh thu', tr(s1), tr(s0), lech(s1, s0), 1), o('Số người', so(n1), so(n0), lech(n1, n0)), o('Giờ công', `${so(g1)} giờ`, so(gg), lech(g1, gg)), o('Doanh thu / giờ công', nghin(e1), nghin(e0), lech(e1, e0), 1)], { c: 15 }); g.y += 9;
  const w = (W - 16) / 5, ds = [...v].sort((a, b) => S.dt(b) - S.dt(a)), hang = Math.ceil(ds.length / 5), con = DAY - g.y - 46, h = Math.min(82, Math.max(66, con / hang - 4));
  ds.forEach((x, i) => { const c = i % 5; if (c === 0 && i && g.y + h > DAY - 30) { g.moTrang(muc, `${tieu.split(':')[0]}, tiếp theo`, ''); } o1(g, S, x, X0 + c * (w + 4), g.y, w, h); if (c === 4 || i === ds.length - 1) g.y += h + 4; });
  const ktra = S.NGAY ? v.filter((x) => !x.khac && S.dt(x) <= 0 && x.n.nay.nq > 0).map((x) => x.ten) : []; if (ktra.length) g.y += 3 + g.doan(`${noi(ktra)} chưa ghi nhận đơn nào ngày ${S.nhan.nay} dù có người làm, cần kiểm tra.`, X0, g.y + 3, W, { c: 9, k: 'S', m: C.do, lh: 1.35 });
  g.nhoChu(GHI_O + (v.some((x) => x.khac) ? `* ${S.NGAY ? 'Đang có đợt sale' : 'Có đợt sale trong tuần'}, doanh thu đợt sale ghi riêng, không nằm trong số của cửa hàng nên chưa đánh giá; ô xám là nơi như vậy. ` : '') + cuoi + v.filter((x) => x.moi).map((x) => `${x.ten} mở bán giữa tháng 11, chỉ tính ${x.moi} ngày đã bán. `).join(''), { truoc: 4 });
}
const MOTA = 'Màu xanh là doanh thu tăng, đỏ là giảm so với tháng 11, càng đậm càng mạnh. Xếp từ cửa hàng bán nhiều xuống ít.';
export const daMo = (g, S) => S.v_mo.length && trangCh(g, S, 'Cửa hàng đã mở sale', `Đã mở sale: ${S.tang(S.v_mo)}/${S.v_mo.length} cửa hàng bán cao hơn tháng 11`, S.v_mo, MOTA + ' Ngày ghi trong ô là ngày mở sale.', '');
export const chuaMo = (g, S) => S.v_ch.length && trangCh(g, S, 'Cửa hàng chưa mở sale', `Chưa mở sale: ${S.tang(S.v_ch)}/${S.v_ch.length} cửa hàng bán cao hơn tháng 11`, S.v_ch, MOTA, '');

// Toàn hệ thống: mọi cửa hàng trên một trang, chia theo khu vực
export function moiCh(g, S) {   // toàn hệ thống: hai trang, mỗi trang ba cột, chữ đủ lớn để đọc trên giấy
  const n = S.tang(S.ch), nh = (S.them.gop || []).map((k) => ({ ten: k.ten, ds: S.ch.filter((x) => x.makv === k.ma).sort((a, b) => S.dt(b) - S.dt(a)) })).filter((k) => k.ds.length), nua = S.ch.length * 0.56, tr2 = [[], []]; let d = 0; for (const k of nh) { tr2[d && d + k.ds.length > nua + 8 ? 1 : 0].push(k); d += k.ds.length; }
  tr2.filter((v) => v.length).forEach((v, t) => {
    const nk = v.flatMap((k) => k.ds); g.moTrang('Từng cửa hàng', t ? `${noi(v.map((k) => k.ten))}: ${S.tang(nk)}/${nk.length} cửa hàng bán cao hơn tháng 11` : `${n}/${S.ch.length} cửa hàng bán cao hơn tháng 11`, `Doanh thu ${S.NGAY ? 'ngày ' + S.nhan.nay : 'trung bình mỗi ngày'} bên cạnh là mức thay đổi so với tháng 11. Chấm vàng là đã mở sale. Dấu * là ${S.NGAY ? 'đang' : 'trong tuần'} có đợt sale ghi doanh thu riêng.`);
    const cot = 3, gx = 13, w = (W - gx * (cot - 1)) / cot, dong = v.flatMap((k) => [{ dau: `${k.ten}, ${k.ds.length} cửa hàng` }, ...k.ds]), y0 = g.y, moi = Math.ceil(dong.length / cot), h = Math.min(19, (DAY - y0 - 4) / moi);
    dong.forEach((x, i) => { const X = X0 + Math.floor(i / moi) * (w + gx), Y = y0 + (i % moi) * h, b = Y + h / 2 + 3.5; if (x.dau) { g.hop(X, Y + 0.6, w, h - 1.2, C.nen); g.chu(x.dau, X + 5, b, { c: 9.5, k: 'B' }); return; } const p = lech(S.dt(x), S.dt(x, 't11')), rieng = x.khac && p <= 0;
      if (x.mo) g.tron(X + 3, Y + h / 2, 2, C.sale); g.chuVua(x.ten + (x.khac ? '*' : ''), X + 9, b, w - 76, { c: 9.3, k: 'M' }); g.chu(tr(S.dt(x)), X + w - 42, b, { c: 9.5, k: 'B', a: 'r' }); g.chu(rieng ? 'riêng' : p == null ? 'mới' : pt(p).replace(/,\d%/, '%').replace(' lần', ''), X + w, b, { c: 8.8, k: 'S', a: 'r', m: rieng || p == null ? C.chu3 : mauLech(p) }); g.ke(X, Y + h, X + w, Y + h, C.ke2, 0.4); }); g.y = y0 + moi * h;
  });
}

/* ---------- giờ công ---------- */
export function gioCong(g, S) {
  const R = [], K = [], bo = [], P = S.P; for (const x of S.ch) { const e = S.moi(x), e0 = S.moi(x, 't11'); if (e == null || !e0) { bo.push(x.ten); continue; } if (x.khac && S.dt(x) <= S.dt(x, 't11')) K.push({ x, e, e0 }); else R.push({ x, a: S.dt(x) > S.dt(x, 't11'), b: e >= e0 * 0.99, e, e0 }); }
  const nh = [[1, 1, 'Hiệu quả: doanh thu tăng, mỗi giờ công cũng bán hơn', C.xanh], [1, 0, 'Cần xem lại: doanh thu tăng nhưng mỗi giờ công bán ít hơn, tăng người nhiều hơn mức bán tăng', C.vang], [0, 0, 'Doanh thu giảm, mỗi giờ công cũng bán ít hơn', C.do], [0, 1, 'Doanh thu giảm nhưng mỗi giờ công bán hơn', C.chu3]].map(([a, b, t, m]) => ({ a, t, m, ds: R.filter((r) => +r.a === a && +r.b === b).sort((p, q) => q.e - p.e), ma: `${a}${b}` }));
  const q = (f, k) => S.nsT(S.ch, k, f), n1 = q('nq', P), n0 = q('nq', 't11'), g1 = q('gq', P), g0 = q('gq', 't11'), gn1 = g1 / n1, gn0 = g0 / n0, A = nh[0].ds.length, B = nh[1].ds.length;
  g.moTrang('Hiệu quả trên giờ công', `${A} cửa hàng tăng doanh thu${B ? `, ${B} cửa hàng tăng nhưng kém hiệu quả hơn` : ''}`, `So với tháng 11: ${so(n1)} người (trước ${so(n0)}), ${so(g1)} giờ công (trước ${so(g0)}), mỗi người làm ${so(gn1, 1)} giờ (trước ${so(gn0, 1)}).`);
  const w = (W - 22) / 2, cot = [0, 27, 41, 26, 29, 48], x2 = (z) => { const r = []; let v = z + w; for (let i = 5; i > 0; i--) { r[i] = v; v -= cot[i]; } return r; };
  const dau = (z, y) => { const r = x2(z); g.chu('Cửa hàng', z, y + 17, { c: 8, m: C.chu3 }); [['Doanh', 'thu'], ['', 'Người'], ['Giờ', 'công'], ['Giờ /', 'người'], ['Doanh thu', '/ giờ']].forEach(([a, b], i) => { if (a) g.chu(a, r[i + 1] - (i === 1 || i === 4 ? 0 : 0), y + 9, { c: 7, m: C.chu3, a: 'r' }); g.chu(b, r[i + 1], y + 17, { c: 7, m: C.chu3, a: 'r' }); }); };
  const top = S.TAT ? 14 : 99, H = 13, dong = []; for (const n of nh) if (n.ds.length) { dong.push({ dau: `${n.t}: ${n.ds.length} cửa hàng`, m: n.m }); n.ds.slice(0, top).forEach((r) => dong.push(r)); if (n.ds.length > top) dong.push({ con: `và ${n.ds.length - top} cửa hàng nữa` }); }
  if (K.length) { dong.push({ dau: `${S.NGAY ? 'Đang có đợt sale' : 'Có đợt sale trong tuần'}, doanh thu ghi riêng nên chưa xếp: ${K.length} cửa hàng`, m: C.chu3 }); K.sort((a, b) => S.dt(b.x) - S.dt(a.x)).slice(0, top).forEach((r) => dong.push(r)); if (K.length > top) dong.push({ con: `và ${K.length - top} cửa hàng nữa` }); }
  const cao = (d) => (d.dau ? g.caoDoan(d.dau, w, { c: 10, k: 'S', lh: 1.25 }) + 9 : H), tong = sum(dong, cao), day = DAY - 44; let z = X0, y0 = g.y; dau(z, y0); let y = y0 + 21, day1 = Math.min(day, y + Math.max(tong / 2 + 22, 60)), cuoi = y, cot2 = 0;
  for (let i = 0; i < dong.length; i++) {
    const d = dong[i], h = cao(d); if (y + h + (d.dau ? H * 2 : 0) > (cot2 ? day : day1)) { if (!cot2) { cot2 = 1; z = X0 + w + 22; dau(z, y0); y = y0 + 21; } else { g.nhoChu('Xem tiếp trang sau.', { y: day + 6 }); g.moTrang('Hiệu quả trên giờ công', 'Hiệu quả trên giờ công, tiếp theo', ''); y0 = g.y; z = X0; cot2 = 0; dau(z, y0); y = y0 + 21; day1 = day; } }
    if (d.dau) { g.doan(d.dau, z, y + 6, w, { c: 10, k: 'S', m: d.m, lh: 1.25 }); y += h; cuoi = Math.max(cuoi, y); continue; } if (d.con) { g.chu(d.con, z, y + 9.5, { c: 8.5, m: C.chu3 }); y += h; cuoi = Math.max(cuoi, y); continue; }
    const { x, e, e0 } = d, a = x.n[P], b = x.n.t11, r = x2(z), t = y + 9.4, gn = a.nq ? a.gq / a.nq : 0, bb = { c: 8.8, k: 'B', a: 'r' }; g.ke(z, y, z + w, y, C.ke2, 0.6); g.chuVua(x.ten + (x.khac ? '*' : ''), z, t, w - 174, { c: 8.8, k: 'M' }); g.chu(tr(S.dt(x)), r[1], t, bb);
    g.chu(so(b.nq, 1), r[2], t, { c: 7.4, m: '#8C97A3', a: 'r' }); g.chu(so(a.nq, S.NGAY ? 0 : 1), r[2] - 14, t, bb); g.chu(so(a.gq), r[3], t, bb); g.chu(so(gn, 1), r[4], t, { ...bb, m: gn >= 13 ? C.do : C.chu }); g.chu(so(e0 / 1000), r[5], t, { c: 7.4, m: '#8C97A3', a: 'r' }); g.chu(so(e / 1000), r[5] - 17, t, { ...bb, m: e >= e0 * 0.99 ? C.xanh : C.do }); y += h; cuoi = Math.max(cuoi, y);
  }
  g.y = cuoi; g.nhoChu(`Xếp theo doanh thu / giờ công. Số xám nhỏ là tháng 11. Giờ mỗi người in đỏ là từ 13 giờ trở lên. Giờ công gồm cả giờ chờ duyệt, chưa giải trình.${bo.length ? ` Không xếp vì chưa đủ giờ công để so: ${noi(bo.slice(0, 8))}${bo.length > 8 ? ` và ${bo.length - 8} nơi khác` : ''}.` : ''}`);
}

/* ---------- chương trình sale ---------- */
export function hieuQuaSale(g, S) {
  const ds = S.sale.ch || []; if (!ds.length) return; const tim = Object.fromEntries(S.ch.map((x) => [x.ma, x]));
  const danhGia = (x) => S.ghi[x.ma] || (tim[x.ma]?.khac ? 'Đang có đợt sale, doanh thu ghi riêng' : x.xep === 'chua_du' ? `Mới mở ${x.so_ngay} ngày` : x.xep === 'tach' ? null : x.cach === 'Hàng sale' ? 'Chuyển hẳn sang bán sale' : 'Vừa bán chính vừa bán sale');
  const A = ds.filter((x) => x.xep === 'hieu_qua' || (['tach', 'chua_du'].includes(x.xep) && x.pt > 0)).sort((a, b) => b.pt - a.pt), B = ds.filter((x) => !A.includes(x)).sort((a, b) => b.pt - a.pt), top = S.TAT ? 13 : 99;
  // cửa hàng chưa mở sale trong cùng thời gian, để đối chiếu
  const mo0 = ds.map((x) => x.bat_dau).filter(Boolean).sort()[0], N = S.goi.nhom, tuMo = (x) => { const v = N?.ch?.[x.ma]?.ngay; if (!v || !mo0) return null; const i = Math.max(0, Math.round((Date.parse(mo0) - Date.parse(N.tu)) / 864e5)), w = v.slice(i); return w.length ? sum(w, (d) => d[0] + d[1]) * 1000 / w.length : null; };
  const Z = S.v_ch.map((x) => ({ ten: x.ten + (x.khac ? '*' : ''), khac: x.khac, t11: S.dt(x, 't11'), nay: tuMo(x), pt: lech(tuMo(x), S.dt(x, 't11')) })).filter((x) => x.nay != null).sort((a, b) => (b.pt ?? -999) - (a.pt ?? -999)), mx = Math.max(1, ...ds.map((x) => Math.max(x.t11, x.tu_tk)));
  const a1 = sum(ds, (x) => x.tu_tk), a0 = sum(ds, (x) => x.t11), Zd = Z.filter((x) => !x.khac), z1 = sum(Zd, (x) => x.nay), z0 = sum(Zd, (x) => x.t11);
  g.moTrang('Hiệu quả chương trình sale', `${A.length} cửa hàng mở sale có hiệu quả${B.length ? `, ${B.length} cửa hàng chưa hiệu quả` : ''}`, `Trung bình mỗi ngày từ khi mở sale tới ${S.nhan.nay} so với tháng 11: nơi đã mở sale ${pt(lech(a1, a0))}${Zd.length ? `, nơi chưa mở sale cùng thời gian ${pt(lech(z1, z0))}` : ''}.`);
  g.chuGiai([[C.chinh, 'Hàng chính từ ngày mở'], [C.sale, 'Hàng sale từ ngày mở']], 'vạch đen là tháng 11');
  const xb = X0 + 120, wb = 82, X = [240, 277, 328, 365].map((v) => X0 + v), xg = X0 + 374, rg = W - 374, dau = () => { for (const [t, x, a] of [['Cửa hàng', X0, 'l'], ['Mở', X0 + 92, 'l'], ['Từ khi mở', X[0], 'r'], ['Tháng 11', X[1], 'r'], ['So tháng 11', X[2], 'r'], [S.nhan.nay, X[3], 'r'], ['Đánh giá', xg, 'l']]) g.chu(t, x, g.y + 9, { c: 8, m: C.chu3, a }); g.y += 12; }; dau();
  const zc = S.TAT ? 0 : Math.ceil(Z.length / 2), hz = 11.8, caoZ = zc ? zc * hz + 46 : 0, n = Math.min(A.length, top) + Math.min(B.length, top), con = DAY - g.y - 46, chung = zc > 0 && (con - caoZ) / Math.max(n, 1) >= 13.4, h = Math.min(20, Math.max(13.4, (chung ? con - caoZ : con - 20) / Math.max(n, 1)));
  const dong = (x) => { if (g.y + h > DAY - 8) { g.moTrang('Hiệu quả chương trình sale', 'Hiệu quả chương trình sale, tiếp theo', ''); dau(); } const y = g.y, t = y + h / 2 + 3.3; g.ke(X0, y, X0 + W, y, C.ke2, 0.6); g.chuVua(x.ten, X0, t, 88, { c: 9.3, k: 'M' }); g.chu(ddmm(x.bat_dau), X0 + 92, t, { c: 8.2, m: C.chu3 });
    const wc = Math.max(x.chinh_tk, 0) / mx * wb, ws = Math.max(x.sale_tk, 0) / mx * wb, v = xb + Math.max(x.t11, 0) / mx * wb, y1 = y + h / 2 - 4; g.hop(xb, y1, wc, 8, C.chinh); g.hop(xb + wc, y1, ws, 8, C.sale); g.ke(v, y1 - 1.6, v, y1 + 9.6, C.chu, 1.3);
    g.chu(tr(x.tu_tk), X[0], t, { c: 9.6, k: 'B', a: 'r' }); g.chu(tr(x.t11), X[1], t, { c: 8.8, m: C.chu2, a: 'r' }); g.chu(pt(x.pt).replace(' lần', ''), X[2], t, { c: 9.4, k: 'B', m: mauLech(x.pt), a: 'r' }); g.chu(tim[x.ma] ? tr(S.dt(tim[x.ma], 'nay')) : '—', X[3], t, { c: 9.4, k: 'B', a: 'r' }); const d = danhGia(x); if (d) g.chuVua(d, xg, t, rg, { c: 8, m: C.chu2 }); else g.ke(xg, t + 2, X0 + W, t + 2, '#8C97A3', 0.7, '1 2'); g.y += h; };
  const nhom = (t, m, v) => { if (!v.length) return; g.y += 6 + g.h2o(`${t}: ${v.length} cửa hàng`, X0, g.y + 5, W, { m, c: 11.5 }); v.slice(0, top).forEach(dong); if (v.length > top) { g.chu(`và ${v.length - top} cửa hàng nữa`, X0, g.y + 11, { c: 8.8, m: C.chu3 }); g.y += 14; } }; nhom('Có hiệu quả', C.xanh, A); nhom('Chưa hiệu quả', C.do, B);
  if (zc) {
    if (g.y + caoZ > DAY + 2) g.moTrang('Hiệu quả chương trình sale', `${Z.length} cửa hàng chưa mở sale trong cùng thời gian`, `Trung bình mỗi ngày từ ${ddmm(mo0)} tới ${S.nhan.nay} so với tháng 11.`); else g.y += 6 + g.h2o(`Chưa mở sale: ${Z.length} cửa hàng`, X0, g.y + 5, W, { c: 11.5, nho: `trung bình mỗi ngày từ ${ddmm(mo0)} tới ${S.nhan.nay}, vạch đen là tháng 11` });
    const w2 = (W - 22) / 2, y0 = g.y, mz = Math.max(1, ...Z.map((x) => Math.max(x.nay, x.t11))), bw = w2 - 96 - 84; Z.forEach((x, i) => { const z = X0 + (i < zc ? 0 : w2 + 22), y = y0 + (i % zc) * hz, t = y + 9, w = Math.max(x.nay, 0) / mz * bw; g.ke(z, y, z + w2, y, C.ke2, 0.5); g.chuVua(x.ten, z, t, 92, { c: 8.8, k: 'M' }); g.hop(z + 96, y + 2.6, w, 7, x.khac ? C.cu : C.chinh); const v = z + 96 + x.t11 / mz * bw; g.ke(v, y + 1.4, v, y + 10.8, C.chu, 1.3); g.chu(tr(x.nay), z + w2 - 42, t, { c: 9, k: 'B', a: 'r' }); g.chu(x.khac && x.pt <= 0 ? 'ghi riêng' : pt(x.pt).replace(' lần', ''), z + w2, t, { c: 8.6, k: 'S', a: 'r', m: x.khac && x.pt <= 0 ? C.chu3 : mauLech(x.pt) }); }); g.y = y0 + zc * hz;
  }
  const chu = [ds.some((x) => !danhGia(x)) && 'Dòng còn trống ở cột Đánh giá để bổ sung.', zc && Z.some((x) => x.khac) && '* Có đợt sale, doanh thu đợt sale ghi riêng nên chưa đánh giá.'].filter(Boolean); if (chu.length) g.nhoChu(chu.join(' '), { truoc: 3 });
}
