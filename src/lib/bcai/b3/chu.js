// NEW - 26/12/2026: BÁO CÁO CHỮ, phần cuối của báo cáo TP.HCM (các khu vực khác chưa có).
// Đọc lại toàn bộ số liệu phía trên rồi nói bằng lời: khu vực bán ra sao, nơi nào cao, thấp, vì đâu, có thật cao / thật thấp không.
// Quy tắc: không nói điều hiển nhiên (tăng vì nhiều đơn, giảm vì ít đơn). Chỉ nêu nguyên nhân có dấu vết trong số liệu: đội sale, mở sale, điểm sale ở gần, khách vào mà không mua và lý do, người làm, đơn lớn, thiếu mẫu, sự vụ, mưa, lời cửa hàng báo (cua_hang_bao.js).
// Không thấy nguyên nhân thì nói thẳng là chưa rõ, cần hỏi cửa hàng. Không nêu tên nhân viên.
import { X0, W, DAY, C, so, tien, lech, pt, mauLech, ddmm, congNgay, sum, noi } from './khung.js';
import { xepNhom } from './trang_nhom.js';
import { cauKe, loiKe, phanKe } from './cua_hang_bao.js';

const THU = ['Chủ nhật', 'thứ Hai', 'thứ Ba', 'thứ Tư', 'thứ Năm', 'thứ Sáu', 'thứ Bảy'], thu = (d) => THU[new Date(d + 'T12:00:00Z').getUTCDay()];
const giua = (ds) => { const v = ds.filter((x) => x != null && isFinite(x)).sort((a, b) => a - b); return v.length ? v[Math.floor((v.length - 1) / 2)] : null; };
export const hoa = (t) => t[0].toUpperCase() + t.slice(1); const cau = (ds) => ds.filter(Boolean).map((t) => hoa(t) + '.').join(' ');
const sv = (p) => (p == null ? 'mới bán' : p >= 100 ? `gấp ${so(1 + p / 100, 1)} lần` : `${p >= 0 ? 'cao hơn' : 'thấp hơn'} ${so(Math.abs(p), 1)}%`);
const LY = { 'Giá cao hơn dự kiến': 'giá cao hơn dự kiến', 'Không có mẫu / màu / size phù hợp': 'không có mẫu, màu hoặc size vừa ý', 'Tìm hàng sale': 'hỏi hàng sale mà không có', 'Công dụng chưa đáp ứng': 'sản phẩm chưa đúng nhu cầu' };
export const lyTop = (o) => { const v = Object.entries(o || {}).filter(([k]) => LY[k]).sort((a, b) => b[1] - a[1])[0]; return v && v[1] >= 2 ? [LY[v[0]], v[1]] : null; };

/* ---------- gom dữ kiện từng cửa hàng ---------- */
export function duLieu(S) {
  if (S._dl) return S._dl;
  const N = xepNhom(S), nn = S.goi.nn?.ch || {}, P = S.P, T = S.T7, bk = Object.fromEntries((S.goi.ch?.ch || []).map((x) => [x.ma, x])), D = S.D;
  const ds = N.ds.map((d) => {
    const m = d.x.ma, f = nn[m] || {}, k = f.khach || {}, vg = k.n28 >= 10 ? k.vao28 / k.n28 : 0, vao = vg >= d.don && k.vao28 >= 20 ? vg : null /* ghi ít hơn cả số đơn thì coi như chưa ghi đủ, không dùng */, doi = f.doi || null, n = d.x.n;
    return { ...d, ma: m, f, vao, vg, tl: vao ? k.mua28 / k.vao28 : null, doi, coDoi: !!(doi?.nay > 0), roi: doi && !(doi.nay > 0) && doi.den >= congNgay(D, -6) ? doi.den : null,
      nay: S.dt(d.x, P), tr: S.dt(d.x, T), hom: S.dt(d.x, 'hom'), nguoi: n[P].nq, gc: n[P].gq, nguoi0: n[T].nq, gc0: n[T].gq, g7: n.n7.gq > 0 ? S.dt(d.x, 'n7') / n.n7.gq : null, g11: n.t11.gq > 0 ? S.dt(d.x, 't11') / n.t11.gq : null,
      sale: d.x.mo, soNgay: d.x.mo ? Math.round((Date.parse(D) - Date.parse(d.x.mo.bat_dau)) / 864e5) + 1 : 0, ptNv: d.r > 0 ? d.nv / d.r : 0, spd: d.don > 0 ? d.sp / d.don : null, onl: bk[m]?.onl7 || 0 };
  });
  const chuan = ds.filter((d) => !d.coDoi && d.r > 0), M = { vao: giua(chuan.map((d) => d.vao)), tl: giua(chuan.map((d) => d.tl)), gsp: giua(chuan.map((d) => d.gsp)), ptNv: giua(chuan.map((d) => d.ptNv)), spd: giua(chuan.map((d) => d.spd)), g7: giua(chuan.map((d) => d.g7)), ns: giua(chuan.map((d) => d.ns)) };
  return (S._dl = { N, ds, M, cua: (ma) => ds.find((d) => d.ma === ma) });
}

/* ---------- nguyên nhân ---------- */
const kmChu = (g) => `cách ${so(g[1], 1)} km ${g[2] === 'doi' ? `có đội sale đang bán tại ${g[0]}` : `${g[0]} mở sale từ ${ddmm(g[3])}`}`;
export const ganDay = (d, km = 1.2) => (d.f.gan || []).filter((g) => g[1] <= km).slice(0, 2);
function chamLai(S, d) {   // hàng sale bán chậm dần: 3 ngày đầu so với 3 ngày gần đây
  if (!d.sale || d.soNgay < 6) return null; const v = d.ngay.slice(-d.soNgay).map((x) => x[0] + x[1]); if (v.length < 6) return null; const a = sum(v.slice(0, 3), (x) => x) / 3, b = sum(v.slice(-3), (x) => x) / 3; return b < a * 0.65 ? `sức mua đang chậm lại, 3 ngày đầu mở sale bán ${so(a)} mỗi ngày, 3 ngày gần đây còn ${so(b)}` : null;
}
// việc cửa hàng báo: chỉ lấy phần nói hỏng gì, bỏ đoạn nhắc tên người
export const tenViec = (x) => { const t = String(x[1] || x[0]).trim().toLowerCase().normalize('NFC').replace(/\s*\n\s*/g, ', ').replace(/(?<!\p{L})(dạ|ạ)(?!\p{L})/gu, '').replace(/(?<!\p{L})(đã báo|báo|nhờ|liên hệ|gọi|anh|chị|em|cô|chú|bạn|cđ)\s+\p{L}.*$/su, '').replace(/ +/g, ' ').replace(/^[\s.,;:(]+|[\s.,;:(]+$/g, ''); return (t.length >= 4 ? t : String(x[0]).trim().toLowerCase()).slice(0, 70); };
const suVu = (d) => { const x = (d.f.su_vu || [])[0]; return x ? `còn việc chưa sửa: ${tenViec(x)} (báo ngày ${x[2]})` : null; };

// ke = true: ghép lời cửa hàng báo (chỉ phần báo cáo phân tích riêng của TP.HCM; trang mẫu chung không ghép)
export function viSaoGiam(S, d, ke = false) {
  const y = [], c = d.f, ngay = S.NGAY, k = c.khach || {};
  const bao = ke ? cauKe(S, d.ma, 2) : null; if (d.coDoi) return [`đội sale đang bán ngay tại cửa hàng, riêng ngày ${S.nhan.nay} đội bán ${tien(d.doi.nay)}, khách mua bên đội nên phần của cửa hàng thấp xuống`, bao].filter(Boolean);
  if (ngay && !(d.nay > 0) && d.nguoi > 0) y.push(`có ${so(d.nguoi)} người làm, ${so(d.gc)} giờ công mà cả ngày không có đơn`);
  y.push(bao); const l = ngay ? lyTop(c.ly_do1) : null; if (l) { const kg = (k.vao || 0) - (k.mua || 0); y.push(`${so(kg)} khách vào rồi ra về, ${l[1] >= kg ? 'đều' : `${l[1]} người`} nói ${l[0]}`); }
  const den = d.ngay.slice(-8, -1).map((x) => x[0] + x[1]), dinh = Math.max(...den), kh = (sum(den, (x) => x) - dinh) / 6, jd = den.indexOf(dinh);
  if (d.gc0 >= 15 && d.gc < d.gc0 * 0.72 && d.gc > 0) y.push(`chỉ có ${so(d.nguoi)} người làm ${so(d.gc)} giờ, ngày thường ${so(d.gc0)} giờ công`);
  y.push(chamLai(S, d)); const g = ganDay(d); if (g.length && !d.sale) y.push(`${noi(g.map(kmChu))}, có thể khách sang đó mua`);
  if (d.roi) y.push(`đội sale vừa rời đi ngày ${ddmm(d.roi)}`); if (d.het >= 3) y.push(`đang hết ${d.het} mẫu bán đều`); if (c.mua?.mm >= 5) y.push(`trời mưa ${so(c.mua.mm)} mm trong giờ bán`); y.push(suVu(d));
  if (ngay && dinh > Math.max(kh, 1) * 2.6 && dinh > 6000) y.push(`mức so sánh đang cao vì ngày ${ddmm(congNgay(S.D, jd - 7))} bán tới ${so(dinh)}`);
  const r = y.filter(Boolean).slice(0, 3); if (!r.some((t) => !/cả ngày không có đơn|mức so sánh/.test(t))) r.push('Số liệu chưa cho thấy nguyên nhân, cần hỏi trực tiếp cửa hàng'); return r.slice(0, 4);
}
function viSaoTang(S, d) {
  const y = [], c = d.f, k = c.khach || {}, h = (S.NGAY ? c.hang : c.hang7)?.[0], dl = c.don_lon; y.push(cauKe(S, d.ma, 2));
  if (d.sale && d.soNgay <= 5) y.push(d.roi ? `mở sale ngày ${ddmm(d.sale.bat_dau)}, ngay sau khi đội sale rời đi ngày ${ddmm(d.roi)}, khách vẫn quay lại mua` : `mở sale ngày ${ddmm(d.sale.bat_dau)}, những ngày đầu đang hút khách`);
  else if (d.sale) y.push(`mở sale được ${d.soNgay} ngày và vẫn giữ được sức bán`); else if (d.roi) y.push(`đội sale rời đi ngày ${ddmm(d.roi)} nhưng khách vẫn quay lại mua`);
  if (S.NGAY && dl?.dt > d.nay * 0.28 && dl.sl >= 1) { const con = d.nay - dl.dt; y.push(`riêng một đơn ${so(dl.sl)} cái đã ${tien(dl.dt)}, chiếm ${so(dl.dt / d.nay * 100)}%, ${con > d.tr ? 'bỏ đơn này ra vẫn cao hơn ngày thường' : 'bỏ đơn này ra thì chỉ ngang ngày thường'}`); }
  if (S.NGAY && k.vao >= 6 && k.vao >= d.x.q.nay.d && k.mua / k.vao >= 0.7) y.push(`${so(k.vao)} khách vào thì ${so(k.mua)} người mua`);
  if (d.gc > d.gc0 * 1.35 && d.nguoi - d.nguoi0 >= 1) y.push(`tăng lên ${so(d.nguoi)} người làm, ${so(d.gc)} giờ công`);
  if (h && (h[1] >= 5 || (h[1] >= 3 && h[2] >= d.nay * 0.15))) y.push(`bán mạnh nhất là ${h[0]}${h[3] ? ' hàng sale' : ''}, ${so(h[1])} cái`); const r = y.filter(Boolean); return (r.length ? r : ['chưa thấy lý do nổi bật, cần hỏi cửa hàng để giữ được cách bán này']).slice(0, 3);
}
function viSaoCao(S, X, d) {   // [nhãn, màu, chữ]
  const { M } = X, y = [], p7 = lech(d.n7, d.t11), l = lyTop(d.f.ly_do), manh = [];
  if (d.vao >= M.vao * 1.4) manh.push(`đông khách, ${so(d.vao, 1)} khách vào mỗi ngày, mức giữa của khu vực là ${so(M.vao, 1)}`); if (d.ptNv >= M.ptNv * 1.35 && d.ptNv > 0.3) manh.push(`nón vải bán được giá, chiếm ${so(d.ptNv * 100)}% doanh thu, khu vực ${so(M.ptNv * 100)}%`);
  if (d.gsp >= M.gsp * 1.15) manh.push(`khách chịu mua hàng giá cao, TB 1 sản phẩm ${tien(d.gsp)}, khu vực ${tien(M.gsp)}`); if (d.spd >= M.spd * 1.12) manh.push(`mỗi khách mua nhiều món, ${so(d.spd, 1)} sản phẩm một đơn`); if (d.tl >= M.tl + 0.08) manh.push(`tỷ lệ mua cao, ${so(d.tl * 100)}% khách vào là mua`);
  const bao = cauKe(S, d.ma); y.push(`cao vì ${manh.length ? manh.slice(0, 2).join('; ') : `giữ được ${so(d.don, 1)} đơn đều mỗi ngày với giờ công ít`}`);
  if (d.tl && d.tl < M.tl - 0.08) y.push(`điểm yếu là ${so((1 - d.tl) * 100)}% khách vào rồi ra về${l ? `, nhiều nhất vì ${l[0]}` : ''}, đây là chỗ còn bán thêm được`); else if (l && l[1] >= 5) y.push(`khách không mua nhiều nhất vì ${l[0]}, ${so(l[1])} lượt trong 7 ngày`);
  if (d.coDoi) y.push(`đội sale đang bán tại chỗ, tính chung thì ngày ${S.nhan.nay} nơi này bán ${tien(S.dt(d.x, 'nay') + d.doi.nay)}, nên số của cửa hàng thấp xuống chưa phải là yếu đi`);
  else if (p7 < -10) { const z = viSaoGiam(S, d).filter((t) => !/cả ngày|ra về|cần hỏi|mức so sánh|người làm/.test(t)); y.push(`7 ngày qua thấp hơn tháng 11 ${so(-p7)}%${z.length ? `, ${/^cách/.test(z[0]) ? 'có thể vì ' + z[0].replace(', có thể khách sang đó mua', '') : z[0]}` : bao ? '' : ', chưa rõ nguyên nhân, cần hỏi cửa hàng'}`); }
  if (bao) y.push(bao);
  return [d.coDoi ? 'Cao thật' : p7 < -10 ? 'Cao nhưng đang giảm' : 'Cao thật', d.coDoi || !(p7 < -10) ? C.xanh : C.vang, cau(y)];
}
function viSaoThap(S, X, d) {
  const { M } = X, y = [], p7 = lech(d.n7, d.t11), l = lyTop(d.f.ly_do), it = d.vao && d.vao < M.vao * 0.75, g = ganDay(d, 1.8), nhan = p7 >= 10 ? (d.sale ? 'Đang lên nhờ sale' : 'Đang lên') : d.sale ? 'Mở sale chưa lên' : 'Thấp thật';
  if (it) y.push(`ít khách vào, ${so(d.vao, 1)} khách mỗi ngày, mức giữa của khu vực là ${so(M.vao, 1)}`); else if (d.vao) y.push(`khách vào không ít, ${so(d.vao, 1)} người mỗi ngày${d.tl < M.tl - 0.05 ? `, nhưng chỉ ${so(d.tl * 100)}% mua` : ''}`); else y.push(d.vg > 0.5 ? `cửa hàng ghi khách vào chưa đủ nên chưa biết do ít khách hay do khách không mua` : `cửa hàng gần như không ghi khách vào nên chưa biết do ít khách hay do khách không mua`);
  if (l && !(d.tl > M.tl + 0.1)) y.push(`khách không mua nhiều nhất vì ${l[0]}`); if (d.sale) y.push(p7 >= 10 ? `từ khi mở sale ${ddmm(d.sale.bat_dau)}, 7 ngày qua bán ${tien(d.n7)} mỗi ngày, tháng 11 là ${tien(d.t11)}. ${d.n7 * 30 >= 60e6 ? 'Giữ được mức này thì sẽ ra khỏi nhóm thấp đặc biệt' : 'Có lên nhưng mức này vẫn thuộc nhóm thấp đặc biệt'}` : `mở sale từ ${ddmm(d.sale.bat_dau)} nhưng 7 ngày qua mới ${tien(d.n7)} mỗi ngày, tháng 11 là ${tien(d.t11)}`);
  else if (g.length) y.push(`chưa mở sale, trong khi ${noi(g.map(kmChu))}`); else y.push('chưa mở sale'); if (d.ng0 >= 3) y.push(`${d.ng0} ngày trong 30 ngày có người làm mà không có đơn`); if (d.gsp < M.gsp * 0.85 && d.sale) y.push(`TB 1 sản phẩm ${tien(d.gsp)}, chủ yếu bán hàng sale giá thấp`);
  if (d.g7 && M.g7 && d.g7 < M.g7 * 0.6) y.push(`mỗi giờ công chỉ bán ${tien(d.g7)}, khu vực ${tien(M.g7)}`); const bao = cauKe(S, d.ma), k = loiKe(S, d.ma); return [nhan, p7 >= 10 ? C.xanh : nhan === 'Thấp thật' ? C.do : C.vang, cau([...y.slice(0, bao ? 3 : 4), bao, k && ['re', 'mat2', 'sale_re'].includes(k.loai) ? k.kiem.find((t) => /mỗi đơn/.test(t)) : null])];
}

/* ---------- khung vẽ ---------- */
function trangMoi(g, S, phu) { g.moTrang('Báo cáo phân tích', phu || `Báo cáo phân tích ${S.NGAY ? `ngày ${S.nhan.nay}` : `tuần ${S.nhan.n7}`}`, phu ? '' : `${S.tenKv}, ${S.ngayChu}. Phần này nói lại bằng lời những điều cần biết từ số liệu ở các trang trước.`); }
const con = (g, S, h) => { if (g.y + h > DAY) trangTiep(g); };
function trangTiep(g) { g.moTrang('Báo cáo phân tích, tiếp theo', '', ''); g.y -= 8; }
let stt = 0;
function muc(g, S, ten, h = 70) { con(g, S, h); g.y += 8; g.hopTron(X0, g.y, 20, 20, 4, C.chu); g.chu(String(++stt), X0 + 10, g.y + 14.6, { c: 12, k: 'B', m: C.trang, a: 'g' }); g.chu(ten, X0 + 28, g.y + 15, { c: 14, k: 'B' }); g.y += 27; }
function oSo(g, S, ds) { con(g, S, 60); const n = ds.length, w = (W - 6 * (n - 1)) / n, y = g.y; ds.forEach(([t, v, p, m], i) => { const x = X0 + i * (w + 6); g.hopTron(x, y, w, 46, 4, C.nen); g.chuVua(t, x + 8, y + 13, w - 12, { c: 8.4, m: C.chu2 }); g.chuVua(v, x + 8, y + 30, w - 12, { c: 15.5, k: 'B', m: m && !p ? m : C.chu }); if (p) g.chuVua(p, x + 8, y + 41, w - 12, { c: 8, k: 'S', m: m || C.chu3 }); }); g.y += 53; }
function doan(g, S, t) { const h = g.ngat(t, W, 10.2).length * 10.2 * 1.5; con(g, S, Math.min(h, 60) + 2); g.y += g.doan(t, X0, g.y, W, { c: 10.2, lh: 1.5 }) + 5; }
function nhoMuc(g, S, t, h = 60) { con(g, S, h); g.y += 3; g.chu(t, X0, g.y + 10, { c: 11, k: 'B' }); g.y += 16; }
// một cửa hàng: khung số bên trái, lời phân tích bên phải
function the(g, S, ten, v, phu, mp, nhan, mn, loi, nen) {
  const xt = X0 + 134, r = W - 134 - 6, dg = g.ngat(loi, r, 9.7), h = Math.max(44, dg.length * 9.7 * 1.42 + (nhan ? 15 : 3) + 7); con(g, S, h + 4); const y = g.y; g.hopTron(X0, y, 124, h, 4, nen || C.nen); g.chuVua(ten, X0 + 8, y + 14, 110, { c: 10, k: 'B' }); g.chu(v, X0 + 8, y + 30, { c: 15, k: 'B' }); g.chuVua(phu, X0 + 8, y + 40.5, 110, { c: 8, k: 'S', m: mp || C.chu3 });
  let yt = y + 1; if (nhan) { g.chu(nhan, xt, y + 11, { c: 9.6, k: 'B', m: mn }); yt = y + 14; } g.doan(loi, xt, yt, r, { c: 9.7, lh: 1.42 }); g.y += h + 5;
}
const X1 = '#EAF5EF', D1 = '#FCEDEC', V1 = '#FDF6E7';

/* ---------- báo cáo ---------- */
export function baoCaoChu(g, S) {
  if (S.kv !== 'HCM' || !S.goi.nn?.ch || !S.goi.nhom?.ch) return; stt = 0; const X = duLieu(S), { N, ds, M } = X, { G, P, A, NGAY } = S, T7 = S.T7, nay = NGAY ? `ngày ${S.nhan.nay}` : '7 ngày qua', moi = NGAY ? '' : ' mỗi ngày', B = (t) => `**${t}**`;
  trangMoi(g, S);

  // 1. doanh thu khu vực
  muc(g, S, 'Doanh thu khu vực'); const gc = S.nsT(S.ch, P, 'gq'), ng = S.nsT(S.ch, P, 'nq'), gc11 = S.nsT(S.ch, 't11', 'gq'), dg = A.dt / gc, dg11 = S.B.dt / gc11, p11 = lech(A.dt, S.B.dt), p7 = lech(A.dt, G[T7].tong.dt), ph = lech(A.dt, G.hom.tong.dt);
  oSo(g, S, [[`Doanh thu ${nay}`, tien(A.dt), `${pt(p11)} so với tháng 11`, mauLech(p11)], NGAY ? ['So với hôm trước', pt(ph), `hôm trước ${tien(G.hom.tong.dt)}`, C.chu3] : ['So với 7 ngày trước đó', pt(p7), `${tien(G[T7].tong.dt)} mỗi ngày`, C.chu3], [`Giờ công${moi}`, so(gc), `${so(ng)} lượt người làm`, C.chu3], ['Doanh thu / giờ công', tien(dg), `${pt(lech(dg, dg11))} so với tháng 11`, mauLech(lech(dg, dg11))]]);
  const n7 = (S.goi.tong?.ngay35 || []).slice(-7), tb = sum(n7, (x) => x.dt) / (n7.length || 1), xep = [...n7].sort((a, b) => b.dt - a.dt), cao = xep[0], thap = xep[xep.length - 1], hang = xep.findIndex((x) => x.ngay === S.D) + 1, muc0 = S.goi.ngoai?.muc || {}, hd = S.goi.ngoai?.hom_do || {}, dc = G[P].c.dt - G[NGAY ? 'hom' : T7].c.dt, dsl = G[P].s.dt - G[NGAY ? 'hom' : T7].s.dt;
  const l1 = [`${hoa(nay)} khu vực bán ${B(tien(A.dt))}${moi}, ${B(sv(p11))} so với tháng 11 là lúc chưa triển khai sale, ${NGAY ? `${B(sv(ph))} so với hôm trước và ${B(sv(p7))} so với trung bình 7 ngày trước đó` : `${B(sv(p7))} so với 7 ngày trước đó`}.`];
  if (NGAY && n7.length === 7) l1.push(`Trong 7 ngày qua, cao nhất là ${thu(cao.ngay)} ${ddmm(cao.ngay)} với ${B(tien(cao.dt))}, thấp nhất là ${thu(thap.ngay)} ${ddmm(thap.ngay)} với ${B(tien(thap.dt))}. ${hoa(nay)} đứng thứ ${B(`${hang} trong 7 ngày`)}, ${sv(lech(A.dt, tb))} so với trung bình tuần là ${tien(tb)}.`);
  doan(g, S, l1.join(' '));
  if (NGAY && n7.length === 7) { con(g, S, 92); const y = g.y + 4, bw = W / 7, mx = Math.max(...n7.map((x) => x.dt)), hb = 46, yb = y + hb + 14; n7.forEach((x, i) => { const c = Math.max(x.bh_c + x.nv_c, 0) / mx * hb, s = Math.max(x.bh_s + x.nv_s, 0) / mx * hb, z = X0 + i * bw + 8, w = bw - 16, cu = x.ngay === S.D; g.hop(z, yb - c, w, c, C.chinh); g.hop(z, yb - c - s, w, s, C.sale); g.chu(`${x.thu === 'CN' ? 'Chủ nhật' : hoa(thu(x.ngay))} ${ddmm(x.ngay)}`, z + w / 2, yb + 11, { c: 8.2, k: cu ? 'B' : 'R', m: cu ? C.chu : C.chu3, a: 'g' }); }); const yt = yb - tb / mx * hb; g.ke(X0, yt, X0 + W, yt, '#8C97A3', 0.8, '3 2'); n7.forEach((x, i) => { const z = X0 + i * bw + bw / 2, y1 = yb - Math.max(x.dt, 0) / mx * hb - 4, w = g.rong(tien(x.dt), 10, 'B'); g.hop(z - w / 2 - 3, y1 - 9, w + 6, 11, C.trang); g.chu(tien(x.dt), z, y1, { c: 10, k: 'B', a: 'g' }); }); g.y = yb + 20; }
  const l2 = [], so0 = ds.filter((d) => !(d.nay > 0)), so0t = so0.filter((d) => !d.coDoi && d.nguoi > 0), giamH = ds.filter((d) => !d.coDoi && d.hom - d.nay > 0).sort((a, b) => (b.hom - b.nay) - (a.hom - a.nay)).slice(0, 3);
  if (NGAY) { const t = dc + dsl; l2.push(`So với hôm trước, hàng chính ${dc < 0 ? 'giảm' : 'tăng'} ${B(tien(Math.abs(dc)))} và hàng sale ${dsl < 0 ? 'giảm' : 'tăng'} ${B(tien(Math.abs(dsl)))}.${t < 0 && giamH.length === 3 ? ` Ba nơi ${noi(giamH.map((d) => `${d.ten} (−${tien(d.hom - d.nay)})`))} chiếm ${so(sum(giamH, (d) => d.hom - d.nay) / -t * 100)}% phần giảm.` : ''}`); }
  if (NGAY && muc0.dao_dong && p7 != null) l2.push(Math.abs(p7) <= muc0.dao_dong ? `Mức lệch này nằm trong dao động bình thường của khu vực, khoảng ${so(muc0.dao_dong)}% quanh trung bình tuần.` : `Mức lệch này vượt dao động bình thường của khu vực (khoảng ${so(muc0.dao_dong)}%).`);
  if (NGAY && (hd.su_kien || []).length) l2.push(`${hoa(nay)} trùng ${noi(hd.su_kien.map((x) => x.ten))}.`); if (NGAY && hd.tt) l2.push(hd.tt.mua >= 5 || hd.tt.khac_thuong ? `Thời tiết có ảnh hưởng: ${String(hd.tt_chu || '').replace(/[.\s]+$/, '')}.` : 'Thời tiết bình thường, không phải nguyên nhân.');
  if (NGAY && so0t.length) l2.push(`Có ${B(`${so0t.length} cửa hàng`)} đủ người làm mà không có đơn nào: ${noi(so0t.map((d) => d.ten))}${so0.length - so0t.length > 0 ? `; ${so0.length - so0t.length} nơi khác không có số vì đội sale đang bán` : ''}.${so0t.map((d) => [d, loiKe(S, d.ma)]).filter(([, k]) => k && k.ngay >= congNgay(S.D, -1)).map(([d, k]) => ` ${B(`${d.ten} báo:`)} ${k.ngan}.`).join('')}`);
  if (l2.length) doan(g, S, l2.join(' '));

  // 2. bán cao nhất, giảm nhiều nhất
  muc(g, S, 'Cửa hàng bán cao nhất và giảm nhiều nhất', 110); const soV = NGAY ? '7 ngày trước' : '7 ngày trước đó', the7 = (d) => [lech(d.nay, d.tr) >= 100 ? `${pt(lech(d.nay, d.tr))} ${soV}` : `${pt(lech(d.nay, d.tr))} so với ${soV}`, mauLech(lech(d.nay, d.tr))], topC = [...ds].sort((a, b) => b.nay - a.nay).slice(0, 4), giam = ds.filter((d) => d.tr - d.nay > 0).sort((a, b) => (b.tr - b.nay) - (a.tr - a.nay)).slice(0, 5), daNeu = new Set([...topC, ...giam].map((d) => d.ma));
  nhoMuc(g, S, `Bán cao nhất, bốn nơi này chiếm ${so(sum(topC, (d) => d.nay) / A.dt * 100)}% doanh thu khu vực`); for (const d of topC) the(g, S, d.ten, tien(d.nay), ...the7(d), null, null, cau(viSaoTang(S, d)), X1);
  nhoMuc(g, S, `Giảm nhiều nhất so với ${soV}`); for (const d of giam) the(g, S, d.ten, tien(d.nay), ...the7(d), null, null, cau(viSaoGiam(S, d, true)), D1);

  // 3. cao đặc biệt
  const c4 = N.cua(4), top = [...c4, ...N.cua(3).slice(0, Math.max(0, 6 - c4.length))].map((d) => X.cua(d.x.ma)); muc(g, S, 'Cửa hàng cao đặc biệt và nhóm đầu', 110);
  doan(g, S, `${c4.length ? `${B(`${c4.length} cửa hàng`)} trên 200.000 trong 30 ngày: ${noi(c4.map((d) => d.ten))}.` : 'Chưa có cửa hàng nào trên 200.000 trong 30 ngày.'} Xem thêm ${top.length - c4.length} nơi đứng ngay sau. Số trong khung là trung bình ngày của 30 ngày, dòng nhỏ là 7 ngày qua so với tháng 11.`);
  for (const d of top) { const [t, m, l] = viSaoCao(S, X, d), p = lech(d.n7, d.t11); the(g, S, d.ten, tien(d.tb), `7 ngày qua ${pt(p)}`, mauLech(p), t, m, l); }

  // 4. thấp đặc biệt
  const c1 = N.cua(1).map((d) => X.cua(d.x.ma)), th = c1.filter((d) => !d.rieng).sort((a, b) => a.r - b.r), rg = c1.filter((d) => d.rieng); muc(g, S, 'Cửa hàng thấp đặc biệt', 110);
  const ket = th.map((d) => viSaoThap(S, X, d)), demN = (t) => ket.filter((x) => x[0] === t).length;
  doan(g, S, `${B(`${c1.length} cửa hàng`)} dưới 60.000 trong 30 ngày. ${rg.length ? `Trong đó ${B(`${rg.length} nơi không phải bán kém`)}, doanh thu đang ghi cho đội sale: ${noi(rg.map((d) => d.ten))}. ` : ''}Còn lại ${th.length} nơi: ${noi([[demN('Đang lên nhờ sale') + demN('Đang lên'), 'đang lên'], [demN('Mở sale chưa lên'), 'mở sale chưa lên'], [demN('Thấp thật'), 'thấp thật']].filter((x) => x[0]).map((x) => `${x[0]} nơi ${x[1]}`))}.`);
  th.forEach((d, i) => { const [t, m, l] = ket[i], p = lech(d.n7, d.t11); the(g, S, d.ten, tien(d.tb), `7 ngày qua ${pt(p)}`, mauLech(p), t, m, l); });

  // 5. hiệu quả giờ công
  muc(g, S, 'Hiệu quả giờ công', 120); const hq = ds.filter((d) => !d.coDoi && !(d.doi && d.doi.den >= congNgay(S.D, -6)) && d.g7 && d.x.n.n7.gq >= 8), xepG = [...hq].sort((a, b) => b.g7 - a.g7), hayG = xepG.filter((d) => d.g !== 4 && d.g !== 1).slice(0, 5), kemG = [...xepG].reverse().slice(0, 5), t7 = S.nsT(S.ch, 'n7', 'gq');
  doan(g, S, `${hoa(nay)} khu vực có ${B(`${so(ng)} lượt người`)} làm ${B(`${so(gc)} giờ công`)}${moi}, mỗi giờ công bán ${B(tien(dg))}, tháng 11 là ${tien(dg11)}. Tính 7 ngày qua, giờ công ${sv(lech(t7, gc11))} còn doanh thu ${sv(lech(G.n7.tong.dt, S.B.dt))} so với tháng 11, nên ${lech(G.n7.tong.dt, S.B.dt) > lech(t7, gc11) ? 'thêm giờ công có đem lại thêm doanh thu' : 'giờ công tăng nhanh hơn doanh thu'}. Mức giữa của khu vực là ${tien(M.g7)} một giờ công.`);
  const loiHay = (d) => cau([`${so(d.x.n.n7.nq, 1)} người, ${so(d.x.n.n7.gq)} giờ công mỗi ngày mà bán ${tien(d.n7)}`, d.sale ? `mở sale từ ${ddmm(d.sale.bat_dau)}, hàng sale bán nhanh nên không cần thêm người` : d.gsp >= M.gsp * 1.1 ? `vẫn bán hàng chính giá cao, TB 1 sản phẩm ${tien(d.gsp)}` : 'vẫn bán hàng chính, ít người mà đều đơn', d.tl >= M.tl + 0.06 ? `${so(d.tl * 100)}% khách vào là mua` : null, d.f.hang7?.[0] ? `bán nhiều nhất là ${d.f.hang7[0][0]}, ${so(d.f.hang7[0][1])} cái trong 7 ngày` : null].slice(0, 3));
  const loiKem = (d) => cau([`${so(d.x.n.n7.nq, 1)} người, ${so(d.x.n.n7.gq)} giờ công mỗi ngày mà bán ${tien(d.n7)}`, d.x.n.n7.gq > d.x.n.t11.gq * 1.2 ? `giờ công nhiều hơn tháng 11 là ${so(d.x.n.t11.gq)} giờ mà doanh thu không lên theo` : null, d.onl > 5e5 ? `một phần giờ công dùng cho TikTok, kênh này bán ${tien(d.onl)} mỗi ngày` : null, d.vao && d.vao < M.vao * 0.75 ? `ít khách vào, ${so(d.vao, 1)} người mỗi ngày` : null, ganDay(d, 1.5).length && !d.sale ? `${kmChu(ganDay(d, 1.5)[0])}` : null].slice(0, 3));
  nhoMuc(g, S, 'Không thuộc nhóm đặc biệt nhưng bán rất hiệu quả trên giờ công'); for (const d of hayG) the(g, S, d.ten, tien(d.g7), `một giờ công, khu vực ${tien(M.g7)}`, C.xanh, null, null, loiHay(d), X1);
  nhoMuc(g, S, 'Kém hiệu quả nhất trên giờ công, không tính nơi có đội sale'); for (const d of kemG) the(g, S, d.ten, tien(d.g7), `một giờ công, khu vực ${tien(M.g7)}`, C.do, null, null, loiKem(d), D1);

  // 6. sản phẩm, giá, tỷ trọng
  muc(g, S, 'Sản phẩm, giá bán và tỷ trọng', 120); const q = (k, h = P) => G[h][k], ty = (a, b) => (b ? a / b * 100 : 0), bh = ty(q('bh').dt, A.dt), sa = ty(q('s').dt, A.dt), saSl = ty(q('s').sl, A.sl);
  oSo(g, S, [['TB 1 sản phẩm', tien(A.gia), `tháng 11 là ${tien(S.B.gia)}`], ['TB 1 đơn', tien(A.gtd), `tháng 11 là ${tien(S.B.gtd)}`], ['Mũ bảo hiểm / nón vải', `${so(bh)}% / ${so(100 - bh)}%`, `tháng 11 là ${so(ty(q('bh', 't11').dt, S.B.dt))}% / ${so(100 - ty(q('bh', 't11').dt, S.B.dt))}%`], ['Hàng sale', `${so(sa)}%`, `${so(saSl)}% số lượng bán ra`]]);
  const gc0 = lech(q('c').gia, q('c', 't11').gia), kh = S.goi.khach?.so || {}, ld = (S.goi.khach?.ly_do || []).filter((x) => LY[x.ten]).sort((a, b) => b.n7 - a.n7), tp = (k) => S.goi.hang?.top?.[k]?.[0], ls = [];
  ls.push(`Giá trung bình giảm từ ${tien(S.B.gia)} còn ${B(tien(A.gia))} vì ${B(`${so(saSl)}% số lượng`)} là hàng sale, TB 1 sản phẩm ${tien(q('s').gia)}. Riêng hàng chính TB 1 sản phẩm ${tien(q('c').gia)}, ${Math.abs(gc0) < 8 ? 'gần như giữ giá so với tháng 11, khách mua hàng chính không chuyển xuống mẫu rẻ hơn' : `${sv(gc0)} so với tháng 11`}.`);
  ls.push(`Mũ bảo hiểm chiếm ${B(`${so(bh, 1)}%`)} doanh thu, trong đó hàng sale ${so(ty(q('bh_s').dt, q('bh').dt), 1)}%; nón vải chiếm ${B(`${so(100 - bh, 1)}%`)}, trong đó hàng sale ${so(ty(q('nv_s').dt, q('nv').dt), 1)}%.${lech(q('nv').dt, q('nv', 't11').dt) < -10 ? ` Nón vải ${sv(lech(q('nv').dt, q('nv', 't11').dt))} so với tháng 11, là nhóm mất nhiều nhất vì hàng sale nón vải mới bù được ${so(ty(q('nv_s').dt - q('nv_s', 't11').dt, q('nv_c', 't11').dt - q('nv_c').dt))}%.` : ''}`);
  const tt = ['bh_c', 'bh_s', 'nv_c', 'nv_s'].map((k) => [k, tp(k)]).filter((x) => x[1]), tk = { bh_c: 'mũ bảo hiểm chính', bh_s: 'mũ bảo hiểm sale', nv_c: 'nón vải chính', nv_s: 'nón vải sale' }; if (tt.length) ls.push(`Bán chạy nhất từng nhóm trong 7 ngày: ${noi(tt.map(([k, x]) => `${tk[k]} ${B(x.mm)} ${so(x.sl_7n ?? x.sl_n7 * 7)} cái`))}.`);
  if (kh.n7?.khong_pt != null && kh.t11?.khong_pt != null) ls.push(`Theo khách cửa hàng ghi nhận, tháng 11 cứ 100 khách vào có ${so(kh.t11.khong_pt)} người ra về không mua, 7 ngày qua còn ${B(so(kh.n7.khong_pt))}.${ld[0] ? ` Lý do nhiều nhất là ${noi(ld.slice(0, 2).map((x) => `${LY[x.ten]} (${so(x.n7)} lượt)`))}.` : ''}`);
  doan(g, S, ls.slice(0, 2).join(' ')); if (ls.length > 2) doan(g, S, ls.slice(2).join(' '));

  // 7. cửa hàng mở sale
  phanSale(g, S, { X, q, B }); phanKe(g, S, { muc: (t) => { trangTiep(g); muc(g, S, t, 120); }, doan: (t) => doan(g, S, t), moi: () => trangTiep(g) });
}
function phanSale(g, S, { X, q, B }) {
  const { ds } = X, sl = S.sale.ch || []; if (!sl.length) return; muc(g, S, 'Cửa hàng đã mở sale', 130); const hq2 = sl.filter((x) => x.xep === 'hieu_qua' || (['tach', 'chua_du'].includes(x.xep) && x.pt > 0)).sort((a, b) => b.pt - a.pt), ch2 = sl.filter((x) => !hq2.includes(x)).sort((a, b) => a.pt - b.pt), a1 = sum(sl, (x) => x.tu_tk), a0 = sum(sl, (x) => x.t11), c0 = sum(sl, (x) => x.chinh_t11 - x.chinh_tk), s1 = sum(sl, (x) => x.sale_tk), kc = S.sale.sach?.chua_mo;
  oSo(g, S, [['Đã mở sale', `${sl.length} cửa hàng`, `trong ${S.ch.length} cửa hàng`], ['Từ khi mở sale', tien(a1), `${pt(lech(a1, a0))} so với tháng 11`, mauLech(lech(a1, a0))], ['Có hiệu quả', `${hq2.length} cửa hàng`, `${ch2.length} nơi chưa hiệu quả`], ['Hàng sale bù được', c0 > 0 ? `${so(s1 / c0, 1)} lần` : '—', 'phần hàng chính giảm']]);
  doan(g, S, `Từ khi mở sale, ${sl.length} cửa hàng này bán ${B(tien(a1))} mỗi ngày, tháng 11 là ${tien(a0)}. Hàng chính giảm ${tien(c0)} nhưng hàng sale thêm ${tien(s1)}.${kc?.pt != null ? ` Trong khi đó các nơi chưa mở sale và không có đội sale ${sv(kc.pt)} so với tháng 11, nên phần tăng là do chương trình sale, không phải do cả khu vực cùng lên.` : ''}`);
  const bs = q('bh_s', 'n7'), ns = q('nv_s', 'n7'); doan(g, S, `Nhóm hàng sale chạy tốt nhất là ${B(bs.dt >= ns.dt ? 'mũ bảo hiểm' : 'nón vải')}: 7 ngày qua mũ bảo hiểm sale bán ${so(bs.sl)} cái mỗi ngày, ${tien(bs.dt)}; nón vải sale ${so(ns.sl)} cái, ${tien(ns.dt)}. Mũ sale TB 1 sản phẩm ${tien(bs.gia)}, nón vải sale ${tien(ns.gia)}.`);
  doan(g, S, `${B('Hiệu quả nhất,')} trung bình mỗi ngày và so với tháng 11: ${noi(hq2.slice(0, 5).map((x) => `${x.ten}: ${tien(x.tu_tk)} (${pt(x.pt)})`))}.`);
  if (ch2.length) doan(g, S, `${B('Chưa hiệu quả,')} ${noi(ch2.slice(0, 6).map((x) => { const d = X.cua(x.ma); return `${x.ten}: ${tien(x.tu_tk)} (${pt(x.pt)}${d?.coDoi ? ', đang có đội sale' : x.so_ngay <= 7 ? `, mới mở ${x.so_ngay} ngày` : ''})`; }))}.`);
  const cl = ds.filter((d) => d.sale && !d.coDoi).map((d) => [d, chamLai(S, d)]).filter((x) => x[1]).sort((a, b) => b[0].r - a[0].r).slice(0, 4); if (cl.length) doan(g, S, `${B('Cần để ý:')} ${noi(cl.map(([d]) => d.ten))} có sức mua hàng sale chậm lại, 3 ngày gần đây bán dưới hai phần ba so với 3 ngày đầu mở sale.`);
}
