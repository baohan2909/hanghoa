// NEW - 3.257.0 (26/12/2026): CỬA HÀNG BÁO ĐỘNG TRONG NGÀY và DANH SÁCH CẦN GỌI (chỉ báo cáo ngày).
//   Báo động: nơi không có đội sale đang đứng mà cả ngày không có doanh thu, hoặc bán dưới một nửa ngày thường, hoặc dưới 1.000. Ngày thường = trung bình 7 ngày trước đó.
//   Danh sách cần gọi (26/12/2026: bỏ khỏi báo cáo ngày, chỉ còn dùng cho tệp gọi riêng dungGoi): nơi báo động trước, rồi nơi theo dõi đặc biệt (thấp đặc biệt bán thấp thật, cao đặc biệt đang giảm). Mỗi nơi có câu hỏi đúng tình hình và dòng trống để ghi trả lời.
//   Dấu hiệu lấy từ số liệu (duLieu, viSaoGiam của báo cáo chữ); không có dấu hiệu nào thì nói phần giảm nằm ở mũ hay nón vải. Không nêu tên nhân viên.
import { X0, W, DAY, C, so, tien, lech, pt, ddmm, congNgay, sum, noi } from './khung.js';
import { duLieu, viSaoGiam, phanNgay, hoa, lyTop, ganDay, tenViec } from './chu.js';

const DUOI = 1e6, NUA = 0.5;
export function xepBao(S) {
  if (S._bao !== undefined) return S._bao; if (!S.NGAY || !S.goi.nn?.ch || !S.goi.nhom?.ch) return (S._bao = null);
  const X = duLieu(S), quen = X.ds.filter((d) => d.tr > 0 || d.t11 > 0), khong0 = (d) => { let n = 0; for (let i = d.ngay.length - 1; i >= 0 && d.ngay[i][0] + d.ngay[i][1] <= 0; i--) n++; return n; };
  for (const d of quen) { d.lien = khong0(d); d.k30 = d.ngay.filter((v) => v[0] + v[1] <= 0).length; d.hut = d.tr - Math.max(d.nay, 0); d.bao = d.coDoi ? 0 : d.nay <= 0 ? 2 : d.nay < d.tr * NUA || d.nay < DUOI ? 1 : 0; }
  const v = quen.filter((d) => d.bao).sort((a, b) => b.bao - a.bao || b.hut - a.hut), doi = quen.filter((d) => d.coDoi && d.nay <= 0);
  const thap = quen.filter((d) => !d.bao && d.g === 1 && !d.rieng && !d.coDoi).sort((a, b) => a.n7 - b.n7), cao = quen.filter((d) => !d.bao && d.g === 4 && !d.coDoi && lech(d.n7, d.t11) < -10).sort((a, b) => lech(a.n7, a.t11) - lech(b.n7, b.t11));
  return (S._bao = { X, v, khong: v.filter((d) => d.bao === 2), it: v.filter((d) => d.bao === 1), doi, thap, cao, goi: [...v, ...thap, ...cao] });
}
const nguoiGio = (d) => (d.nguoi > 0 ? `${so(d.nguoi)} người, ${so(d.gc)} giờ công` : 'không có ai chấm công');
const deu = (d) => (d.lien >= 2 ? `${d.lien} ngày liền không có đơn` : d.k30 >= 3 ? `${d.k30} ngày không có đơn trong 30 ngày` : '');
function dauHieu(S, d) {
  const y = viSaoGiam(S, d).filter((t) => !/cả ngày không có đơn/.test(t)); if (d.nay <= 0 && !(d.nguoi > 0)) y.unshift('không có ai chấm công');
  const k = deu(d), z = y.some((t) => !/^trung bình 7 ngày trước/.test(t)) ? null : phanNgay(S, d); return [...y.slice(0, 2), z, k].filter(Boolean);
}

/* ---------- trang báo động ---------- */
export function baoDong(g, S) {
  const B = xepBao(S); if (!B) return; const { v, khong, it, doi } = B, n = S.nhan.nay; if (!v.length) return;
  const cong = sum(v, (d) => d.tr), ban = sum(v, (d) => d.nay), tieu = khong.length ? `${v.length} cửa hàng báo động, ${khong.length}\u00a0nơi không có doanh thu` : `${v.length} cửa hàng bán rất thấp ngày ${n}`;
  g.moTrang('Cửa hàng báo động', tieu, `Ngày ${n} không có doanh thu, hoặc bán dưới một nửa ngày thường, hoặc dưới 1.000. Ngày thường các nơi này bán ${tien(cong)}, ngày ${n} chỉ bán ${tien(ban)}, hụt ${tien(cong - ban)}.`);
  const chan = 12 + (doi.length ? Math.max(26, 6 + g.caoDoan(loiDoi(doi), W, { c: 8.8, lh: 1.4 })) : 0);   // NEW - 3.265.0: chừa đúng chiều cao đoạn cuối, trước đây chỉ chừa hai dòng nên tràn xuống chân trang
  if (S.TAT) { bangTat(g, S, B, chan); return; }
  const cot = () => { for (const [t, x] of [[`Doanh thu ngày ${n}`, X0], ['7 ngày trước và ngày ' + n, X0 + 128], ['Dấu hiệu trong số liệu', X0 + 340]]) g.chu(t, x, g.y + 8, { c: 8.3, m: C.chu3 }); g.y += 13; };
  cot(); const H = Math.min(78, Math.max(60, (DAY - g.y - chan) / Math.min(v.length, 10)));
  v.forEach((d, i) => {
    if (g.y + H > DAY - (i === v.length - 1 ? chan : 2)) { g.moTrang('Cửa hàng báo động', 'Cửa hàng báo động, tiếp theo', ''); cot(); }
    const y = g.y, D = d.ngay.slice(-8), xb = X0 + 128, bw = 25, mx = Math.max(1, ...D.map((q) => q[0] + q[1])), yb = y + H - 13, hb = yb - y - 14, n0 = Date.parse(S.D + 'T12:00:00Z'); g.ke(X0, y, X0 + W, y, '#9AA5B1', 0.7); if (d.bao === 2) g.hop(X0, y + 1, 3, H - 2, C.do);
    const x = X0 + 8; g.chuVua(d.ten, x, y + 13, 114, { c: 11.5, k: 'B' }); const w = g.chu(tien(d.nay), x, y + 33, { c: 18, k: 'B', m: d.nay <= 0 ? C.do : C.chu }); if (d.nay > 0) g.chu(pt(lech(d.nay, d.tr)), x + w + 6, y + 33, { c: 9.5, k: 'B', m: C.do }); g.chu(`ngày thường ${tien(d.tr)}`, x, y + 45, { c: 8.6, m: C.chu2 }); g.chu(nguoiGio(d), x, y + 56, { c: 8.6, m: d.nguoi > 0 ? C.chu2 : C.do, k: d.nguoi > 0 ? 'R' : 'S' });
    D.forEach((q, j) => { const t = q[0] + q[1], a = Math.max(q[0], 0) / mx * hb, b = Math.max(q[1], 0) / mx * hb, z = xb + j * bw, cuoi = j === D.length - 1; if (a > 0) g.hop(z, yb - a, bw - 4, a, C.chinh); if (b > 0) g.hop(z, yb - a - b, bw - 4, b, C.sale); g.chu(so(t), z + (bw - 4) / 2, yb - Math.max(a + b, 0) - 2.6, { c: 7.8, k: cuoi ? 'B' : 'M', a: 'g', m: t > 0 ? C.chu : C.do }); g.chu(ddmm(congNgay(S.D, j - D.length + 1)), z + (bw - 4) / 2, yb + 8.5, { c: 7, k: cuoi ? 'S' : 'R', a: 'g', m: cuoi ? C.chu : C.chu3 }); });
    g.ke(xb, yb, xb + D.length * bw - 4, yb, C.ke, 0.6); let t = dauHieu(S, d), c = 9.2; const xr = X0 + 340, r = W - 340, chu = () => t.map((q) => hoa(q) + '.').join(' '); while (t.length > 1 && g.caoDoan(chu(), r, { c, lh: 1.32 }) > H - 7) { if (c > 8.6) c -= 0.3; else t = t.slice(0, -1); } g.doan(chu(), xr, y + 4, r, { c, lh: 1.32 }); g.y += H;
  });
  g.ke(X0, g.y, X0 + W, g.y, C.ke, 0.6); chuDoi(g, S, doi);
}
const loiDoi = (doi) => `Không tính ${doi.length} cửa hàng cũng bằng 0 vì đội sale đang bán ngay tại đó: ${noi(doi.map((d) => `${d.ten} (đội bán ${tien(d.doi.nay)})`))}.`;
function chuDoi(g, S, doi) { if (doi.length) g.nhoChu(loiDoi(doi), { truoc: 5 }); }
// toàn hệ thống: một bảng, chia theo khu vực
function bangTat(g, S, B, chan) {
  const kv = (S.them.gop || []).map((k) => [k, B.v.filter((d) => d.x.makv === k.ma)]).filter((k) => k[1].length), cot = [['Cửa hàng', X0 + 2, 'l'], [S.nhan.nay, X0 + 142], ['Ngày thường', X0 + 196], ['Tháng 11', X0 + 240], ['Người', X0 + 270], ['Giờ công', X0 + 306], ['Dấu hiệu chính', X0 + 318, 'l']], dau = () => { for (const [t, x, a = 'r'] of cot) g.chu(t, x, g.y + 8, { c: 8, m: C.chu3, a }); g.y += 12; };
  dau(); const h = Math.min(17, Math.max(12.6, (DAY - g.y - chan - 6) / (B.v.length + kv.length * 1.15)));
  for (const [k, v] of kv) { if (g.y + h * 2.2 > DAY) { g.moTrang('Cửa hàng báo động', 'Cửa hàng báo động, tiếp theo', ''); dau(); } g.hop(X0, g.y + 1, W, h - 0.5, C.nen); g.chu(k.ten, X0 + 4, g.y + h / 2 + 4, { c: 9.6, k: 'B' }); g.chu(`${v.length} cửa hàng, ${v.filter((d) => d.bao === 2).length} nơi không có doanh thu`, X0 + 8 + g.rong(k.ten, 9.6, 'B'), g.y + h / 2 + 4, { c: 8.4, m: C.chu2 }); g.y += h * 1.15;
    for (const d of v) { if (g.y + h > DAY) { g.moTrang('Cửa hàng báo động', 'Cửa hàng báo động, tiếp theo', ''); dau(); } const b = g.y + h / 2 + 3.4, o = (t, x, q = {}) => g.chu(t, x, b, { c: 9, a: 'r', ...q }); g.chuVua(d.ten, X0 + 4, b, 100, { c: 9.2, k: 'M' }); o(tien(d.nay), X0 + 142, { c: 10, k: 'B', m: d.nay <= 0 ? C.do : C.chu }); o(tien(d.tr), X0 + 196); o(tien(d.t11), X0 + 240, { m: C.chu2 }); o(so(d.nguoi), X0 + 270, { m: d.nguoi > 0 ? C.chu : C.do }); o(so(d.gc), X0 + 306);
      g.chuVua(hoa(dauHieu(S, d)[0]), X0 + 318, b, W - 318, { c: 8.4, m: C.chu2 }); g.ke(X0, g.y + h, X0 + W, g.y + h, C.ke2, 0.5); g.y += h; } }
  chuDoi(g, S, B.doi);
}

/* ---------- danh sách cần gọi ---------- */
const NHAN = (d, B) => (d.bao === 2 ? ['Không có doanh thu', C.do] : d.bao === 1 ? ['Bán rất thấp', '#C2602B'] : d.g === 4 ? ['Cao đặc biệt đang giảm', '#1B7A4B'] : ['Thấp đặc biệt', '#8A5F0A']);
function cauHoi(S, d) {
  const y = [], c = d.f, k = c.khach || {}, l1 = lyTop(c.ly_do1), l = l1 || lyTop(c.ly_do), hq = l1 ? 'Hôm đó' : '7 ngày qua', g = ganDay(d, 1.8)[0], it = d.gc0 >= 15 && d.gc < d.gc0 * 0.72, p7 = lech(d.n7, d.t11);
  if (d.bao === 2) y.push(d.nguoi > 0 ? `${so(d.nguoi)} người làm mà cả ngày không có đơn: có khách vào không, có đơn nào chưa nhập máy không?` : 'Không có ai chấm công: hôm đó có mở cửa không, vì sao?');
  else if (d.bao === 1 && it && d.gc > 0) y.push(`Chỉ có ${so(d.nguoi)} người, ${so(d.gc)} giờ công, ngày thường ${so(d.gc0)}: ai nghỉ, có đóng cửa sớm không?`);
  else if (d.bao === 1) y.push(`Ngày thường bán ${tien(d.tr)}, hôm đó chỉ ${tien(d.nay)}: khách vắng hay khách vào mà không mua?`);
  if (l && /giá/.test(l[0])) y.push(`${hq} khách chê giá: khách hỏi mẫu nào, muốn mua ở mức giá nào?`); else if (l && /mẫu/.test(l[0])) y.push(`${hq} khách không thấy mẫu, màu, size vừa ý: khách hỏi loại nào nhiều nhất?`); else if (l && /sale/.test(l[0])) y.push(`${hq} khách hỏi hàng sale mà không có: khoảng bao nhiêu người một ngày?`);
  if (!d.bao && d.g === 1) y.push(d.sale ? (p7 >= 10 ? `Mở sale ${ddmm(d.sale.bat_dau)} đã lên: mẫu nào khách mua nhiều, cần thêm hàng gì?` : `Mở sale từ ${ddmm(d.sale.bat_dau)} mà chưa lên: người đi đường có thấy bảng sale không, hàng sale bày ở đâu?`) : 'Chưa mở sale: khách quanh đó có hỏi hàng sale không, cửa hàng cần gì để bán được hơn?');
  if (!d.bao && d.g === 4) y.push(`7 ngày qua thấp hơn tháng 11 ${so(-p7)}%: khách vào ít đi hay thiếu mẫu khách cần?`);
  if (g && !d.sale) y.push(`${g[2] === 'doi' ? `Đội sale tại ${g[0]}` : `${g[0]} mở sale`} cách ${so(g[1], 1)} km: khách có sang đó mua không?`); if (d.het >= 3) y.push(`Đang hết ${d.het} mẫu bán đều: khách có hỏi mà không có hàng không?`);
  const sv = (c.su_vu || [])[0]; if (sv) y.push(`Việc báo ngày ${sv[2]} đã sửa xong chưa: ${tenViec(sv)}?`); if (!(d.vg > 0.5) && y.length < 2) y.push('Khách vào chưa được ghi lại: hôm đó khoảng bao nhiêu người?');
  return y.slice(0, 2);
}
export function canGoi(g, S) {
  const B = xepBao(S); if (!B || S.TAT || !B.goi.length) return; const v = B.goi, n = S.nhan.nay, ph = [[B.khong.length, 'không có doanh thu'], [B.it.length, 'bán rất thấp'], [B.thap.length, 'thấp đặc biệt'], [B.cao.length, 'cao đặc biệt đang giảm']].filter((x) => x[0]);
  g.moTrang('Danh sách cần gọi', `${v.length} cửa hàng cần gọi trong ngày ${ddmm(congNgay(S.D, 1))}`, `Gọi từ trên xuống: ${noi(ph.map(([a, b]) => `${a} nơi ${b}`))}. Dòng chấm để ghi câu trả lời.`);
  const r = W - 172, cao = (d) => { const t = cauHoi(S, d); d._h = t; return Math.max(43, g.caoDoan(t.join(' '), r, { c: 9.4, lh: 1.32 }) + 22); }, hs = v.map(cao), tong = sum(hs, (x) => x), du = DAY - g.y - 6, so1 = Math.ceil(v.length / Math.ceil(tong / du)), them = Math.max(0, Math.min(34, ...Array.from({ length: Math.ceil(v.length / so1) }, (_, i) => (du - sum(hs.slice(i * so1, (i + 1) * so1), (x) => x)) / so1)));   // không vừa một trang thì chia đều các trang, chừa thêm chỗ ghi
  v.forEach((d, i) => { const h = hs[i] + them; if (i && i % so1 === 0) g.moTrang('Danh sách cần gọi', 'Danh sách cần gọi, tiếp theo', ''); const y = g.y, [nh, m] = NHAN(d, B); g.ke(X0, y, X0 + W, y, i ? C.ke : '#9AA5B1', 0.7);
    g.hopTron(X0, y + 7, 12, 12, 2, '#8C97A3'); g.hopTron(X0 + 1, y + 8, 10, 10, 1.5, C.trang); g.chu(String(i + 1), X0 + 29, y + 17, { c: 9, m: C.chu3, a: 'r' }); g.chuVua(d.ten, X0 + 35, y + 17, 130, { c: 11, k: 'B' }); g.chu(nh, X0 + 35, y + 28, { c: 8.8, k: 'S', m }); g.chuVua(d.bao ? `${n}: ${tien(d.nay)}, ngày thường ${tien(d.tr)}` : `7 ngày qua ${tien(d.n7)}, tháng 11 ${tien(d.t11)}`, X0 + 35, y + 38.5, 132, { c: 8.4, m: C.chu2 });
    const x = X0 + 172, c = g.doan(d._h.join(' '), x, y + 5, r, { c: 9.4, lh: 1.32 }); g.ke(x, y + h - 5, X0 + W, y + h - 5, '#A9B3BC', 0.6, '1 2.4'); if (h - c > 36) g.ke(x, y + h - 21, X0 + W, y + h - 21, '#A9B3BC', 0.6, '1 2.4'); g.y += h; });
  g.ke(X0, g.y, X0 + W, g.y, C.ke, 0.6);
}
