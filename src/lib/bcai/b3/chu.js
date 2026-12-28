// NEW - 26/12/2026: LỜI PHÂN TÍCH từng cửa hàng, dùng cho báo cáo phân tích TP.HCM (phan_tich.js) và trang báo động, danh sách cần gọi (trang_bao.js).
// Nói bằng lời: nơi nào cao, thấp, vì đâu, có thật cao / thật thấp không.
// Quy tắc: không nói điều hiển nhiên (tăng vì nhiều đơn, giảm vì ít đơn). Chỉ nêu nguyên nhân có dấu vết trong số liệu: đội sale, mở sale, điểm sale ở gần, khách vào mà không mua và lý do, người làm, đơn lớn, thiếu mẫu, sự vụ, mưa, lời cửa hàng báo (cua_hang_bao.js).
// Chỉ viết điều chắc. Không có câu nước đôi ("có thể", "chưa rõ", "cần hỏi"): không thấy dấu vết nào thì nói phần giảm, phần tăng nằm ở mũ hay nón vải. Không nêu tên nhân viên.
import { C, so, tien, lech, pt, ddmm, congNgay, sum, noi } from './khung.js';
import { xepNhom } from './trang_nhom.js';
import { cauKe, loiKe } from './cua_hang_bao.js';

export const giua = (ds) => { const v = ds.filter((x) => x != null && isFinite(x)).sort((a, b) => a - b); return v.length ? v[Math.floor((v.length - 1) / 2)] : null; };
export const hoa = (t) => (t ? t[0].toUpperCase() + t.slice(1) : ''), thuong = (t) => (/^\p{Lu}[\p{Lu}\d]/u.test(t) ? t : t[0].toLowerCase() + t.slice(1)); export const cau = (ds) => ds.filter(Boolean).map((t) => hoa(t) + '.').join(' ');
export const sv = (p) => (p == null ? 'mới bán' : p >= 100 ? `gấp ${so(1 + p / 100, 1)} lần` : `${p >= 0 ? 'cao hơn' : 'thấp hơn'} ${so(Math.abs(p), 1)}%`);
export const LY = { 'Giá cao hơn dự kiến': 'giá cao hơn dự kiến', 'Không có mẫu / màu / size phù hợp': 'không có mẫu, màu hoặc size vừa ý', 'Tìm hàng sale': 'hỏi hàng sale mà không có', 'Công dụng chưa đáp ứng': 'sản phẩm chưa đúng nhu cầu' };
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

/* ---------- giảm hay tăng ở mũ, ở nón vải ---------- */
// ngay = true: riêng ngày báo cáo so với 7 ngày trước đó; mặc định: 7 ngày qua so với tháng 11 (SQL 463, goi.pt.ng)
export function phanRa(S, ma, ngay = false) {
  const o = S.goi.pt?.ng?.[ma]; if (!o) return null; const hs = S.them.n11?.[ma] && S.them.n11[ma] < 30 ? 30 / S.them.n11[ma] : 1, v = (g) => { const x = o[g] || [0, 0, 0, 0]; return ngay ? [x[3], x[2]] : [x[0], x[1] * hs]; }, [bh, bh0] = v('BH'), [nv, nv0] = v('NV'), a = bh - bh0, b = nv - nv0, t = a + b, moc = ngay ? 'ngày thường' : 'tháng 11'; if (!(bh0 + nv0 > 0)) return null;
  const mn = ngay ? '' : ' mỗi ngày', di = (x, y) => `từ ${tien(y)} ${x < y ? 'còn' : 'lên'} ${tien(x)}`, m = `mũ bảo hiểm ${di(bh, bh0)}`, n = `nón vải ${di(nv, nv0)}`, hg = (x, y) => (y > 0 ? (x < y * 0.95 ? -1 : x > y * 1.05 ? 1 : 0) : x > 0 ? 1 : 0), kq = { bh, bh0, nv, nv0, hb: hg(bh, bh0), hn: hg(nv, nv0) };
  if (!(nv0 > 0) && !(nv > 0)) kq.chu = `${m}${mn}, không bán nón vải`; else if (Math.abs(t) < (bh0 + nv0) * 0.03) kq.chu = `${m}, ${n}${mn}`;
  else {
    const ten = ['mũ bảo hiểm', 'nón vải'], v = [[bh, bh0, kq.hb, a], [nv, nv0, kq.hn, b]], d = t < 0 ? -1 : 1, c = Math.abs(a) >= Math.abs(b) === (Math.sign(a) === d || Math.sign(b) !== d) ? 0 : 1, x = Math.sign(v[c][3]) === d ? c : 1 - c, y = 1 - x, tu = d < 0 ? 'giảm' : 'tăng';   // x = nhóm kéo doanh thu đi, y = nhóm còn lại
    kq.chu = v[y][2] === d ? `${tu} cả mũ bảo hiểm và nón vải: ${m}, ${n}${mn}` : `${tu} ${d < 0 ? 'do' : 'nhờ'} ${ten[x]}, ${di(v[x][0], v[x][1])}${mn}; ${ten[y]} ${v[y][2] === 0 ? `ngang ${moc}` : `${v[y][2] > 0 ? 'tăng' : 'giảm'}, ${di(v[y][0], v[y][1])}`}`;
  }
  return kq;
}

// câu cho riêng ngày báo cáo; ngày không có đơn thì nói theo 7 ngày qua
export const phanNgay = (S, d) => { if (S.NGAY && d.nay > 0) return phanRa(S, d.ma, true)?.chu; const z = phanRa(S, d.ma)?.chu; return z && `${S.NGAY ? '7 ngày qua so với tháng 11' : 'so với tháng 11'}, ${z}`; };

/* ---------- nguyên nhân ---------- */
export const kmChu = (g) => (g[2] === 'doi' ? `đội sale đang bán tại ${g[0]}, cách ${so(g[1], 1)} km` : `${g[0]} cách ${so(g[1], 1)} km đã mở sale từ ${ddmm(g[3])}`);
export const ganDay = (d, km = 1.2) => (d.f.gan || []).filter((g) => g[1] <= km).slice(0, 2);
export function chamLai(S, d, soLieu = false) {   // hàng sale bán chậm dần: 3 ngày đầu so với 3 ngày gần đây
  if (!d.sale || d.soNgay < 6) return null; const v = d.ngay.slice(-d.soNgay).map((x) => x[0] + x[1]); if (v.length < 6) return null; const a = sum(v.slice(0, 3), (x) => x) / 3, b = sum(v.slice(-3), (x) => x) / 3; if (soLieu) return b < a * 0.65 ? { dau: a, cuoi: b } : null; return b < a * 0.65 ? `sức mua đang chậm lại, 3 ngày đầu mở sale bán ${so(a)} mỗi ngày, 3 ngày gần đây còn ${so(b)}` : null;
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
  y.push(chamLai(S, d)); const g = ganDay(d).filter((v) => !d.sale || (v[3] && Date.parse(S.D) - Date.parse(v[3]) < 3 * 864e5)); if (g.length) y.push(g.map(kmChu).join('; '));   // nơi đã mở sale: chỉ nêu điểm sale mới mở trong 3 ngày
  if (d.roi) y.push(`đội sale vừa rời đi ngày ${ddmm(d.roi)}`); if (d.het >= 3) y.push(`đang hết ${d.het} mẫu bán đều`); if (c.mua?.mm >= 5) y.push(`trời mưa ${so(c.mua.mm)} mm trong giờ bán`); y.push(suVu(d));
  if (ngay && dinh > Math.max(kh, 1) * 2.6 && dinh > 6000) y.push(`trung bình 7 ngày trước cao vì riêng ngày ${ddmm(congNgay(S.D, jd - 7))} bán tới ${so(dinh)}`);
  const r = y.filter(Boolean).slice(0, 3); if (!r.some((t) => !/cả ngày không có đơn|trung bình 7 ngày trước/.test(t))) { const z = phanNgay(S, d); if (z) r.push(z); } return r.slice(0, 4);
}
export function viSaoTang(S, d) {
  const y = [], c = d.f, k = c.khach || {}, h = (S.NGAY ? c.hang : c.hang7)?.[0], dl = c.don_lon; y.push(cauKe(S, d.ma, 2));
  if (d.sale && d.soNgay <= 5) y.push(d.roi ? `mở sale ngày ${ddmm(d.sale.bat_dau)}, ngay sau khi đội sale rời đi ngày ${ddmm(d.roi)}, khách vẫn quay lại mua` : `mở sale ngày ${ddmm(d.sale.bat_dau)}, những ngày đầu đang hút khách`);
  else if (d.sale) y.push(`mở sale được ${d.soNgay} ngày và vẫn giữ được sức bán`); else if (d.roi) y.push(`đội sale rời đi ngày ${ddmm(d.roi)} nhưng khách vẫn quay lại mua`);
  if (S.NGAY && dl?.dt > d.nay * 0.28 && dl.sl >= 1) { const con = d.nay - dl.dt; y.push(`riêng một đơn ${so(dl.sl)} cái đã ${tien(dl.dt)}, chiếm ${so(dl.dt / d.nay * 100)}%, ${con > d.tr ? 'bỏ đơn này ra vẫn cao hơn ngày thường' : 'bỏ đơn này ra thì chỉ ngang ngày thường'}`); }
  if (S.NGAY && k.vao >= 6 && k.vao >= d.x.q.nay.d && k.mua / k.vao >= 0.7) y.push(`${so(k.vao)} khách vào thì ${so(k.mua)} người mua`);
  if (d.gc > d.gc0 * 1.35 && d.nguoi - d.nguoi0 >= 1) y.push(`tăng lên ${so(d.nguoi)} người làm, ${so(d.gc)} giờ công`);
  if (h && (h[1] >= 5 || (h[1] >= 3 && h[2] >= d.nay * 0.15))) y.push(`bán mạnh nhất là ${h[0]}${h[3] ? ' hàng sale' : ''}, ${so(h[1])} cái`); const r = y.filter(Boolean); if (r.length < 2) { const z = phanNgay(S, d); if (z) r.push(z); } return r.slice(0, 3);
}
export function viSaoCao(S, X, d) {   // [nhãn, màu, chữ]
  const { M } = X, y = [], p7 = lech(d.n7, d.t11), l = lyTop(d.f.ly_do), manh = [];
  if (d.vao >= M.vao * 1.4) manh.push(`đông khách, ${so(d.vao, 1)} khách vào mỗi ngày, mức chung của khu vực là ${so(M.vao, 1)}`); if (d.ptNv >= M.ptNv * 1.35 && d.ptNv > 0.3) manh.push(`nón vải bán được giá, chiếm ${so(d.ptNv * 100)}% doanh thu, khu vực ${so(M.ptNv * 100)}%`);
  if (d.gsp >= M.gsp * 1.15) manh.push(`khách chịu mua hàng giá cao, TB 1 sản phẩm ${tien(d.gsp)}, khu vực ${tien(M.gsp)}`); if (d.spd >= M.spd * 1.12) manh.push(`mỗi khách mua nhiều món, ${so(d.spd, 1)} sản phẩm một đơn`); if (d.tl >= M.tl + 0.08) manh.push(`tỷ lệ mua cao, ${so(d.tl * 100)}% khách vào là mua`);
  const bao = cauKe(S, d.ma); y.push(`cao vì ${manh.length ? manh.slice(0, 2).join('; ') : `giữ được ${so(d.don, 1)} đơn đều mỗi ngày với giờ công ít`}`);
  if (d.tl && d.tl < M.tl - 0.08) y.push(`điểm yếu là ${so((1 - d.tl) * 100)}% khách vào rồi ra về${l ? `, nhiều nhất vì ${l[0]}` : ''}, đây là chỗ còn bán thêm được`); else if (l && l[1] >= 5) y.push(`khách không mua nhiều nhất vì ${l[0]}, ${so(l[1])} lượt trong 7 ngày`);
  if (d.coDoi) y.push(`đội sale đang bán tại chỗ, tính chung thì ngày ${S.nhan.nay} nơi này bán ${tien(S.dt(d.x, 'nay') + d.doi.nay)}, nên số của cửa hàng thấp xuống chưa phải là yếu đi`);
  else if (p7 < -10) { const z = phanRa(S, d.ma), t = viSaoGiam(S, d).filter((q) => / km|mở sale|đội sale vừa|đang hết/.test(q)); y.push(`7 ngày qua ${pt(p7)} so với tháng 11${z ? `, ${z.chu}` : ''}`); if (t.length) y.push(t[0]); }
  if (bao) y.push(bao);
  return [d.coDoi ? 'Cao thật' : p7 < -10 ? 'Cao nhưng đang giảm' : 'Cao thật', d.coDoi || !(p7 < -10) ? C.xanh : C.vang, cau(y)];
}
export function viSaoThap(S, X, d) {
  const { M } = X, y = [], p7 = lech(d.n7, d.t11), l = lyTop(d.f.ly_do), it = d.vao && d.vao < M.vao * 0.75, g = ganDay(d, 1.8), nhan = p7 >= 10 ? (d.sale ? 'Đang lên nhờ sale' : 'Đang lên') : d.sale ? 'Mở sale chưa lên' : 'Thấp thật';
  if (it) y.push(`ít khách vào, ${so(d.vao, 1)} khách mỗi ngày, mức chung của khu vực là ${so(M.vao, 1)}`); else if (d.vao) y.push(`khách vào không ít, ${so(d.vao, 1)} người mỗi ngày${d.tl < M.tl - 0.05 ? `, nhưng chỉ ${so(d.tl * 100)}% mua` : ''}`); else { const z = phanRa(S, d.ma); if (z) y.push(z.chu); }
  if (l && !(d.tl > M.tl + 0.1)) y.push(`khách không mua nhiều nhất vì ${l[0]}`); if (d.sale) y.push(p7 >= 10 ? `từ khi mở sale ${ddmm(d.sale.bat_dau)}, 7 ngày qua bán ${tien(d.n7)} mỗi ngày, tháng 11 là ${tien(d.t11)}. ${d.n7 * 30 >= 60e6 ? 'Giữ được mức này thì sẽ ra khỏi nhóm thấp đặc biệt' : 'Có lên nhưng mức này vẫn thuộc nhóm thấp đặc biệt'}` : `mở sale từ ${ddmm(d.sale.bat_dau)} nhưng 7 ngày qua mới ${tien(d.n7)} mỗi ngày, tháng 11 là ${tien(d.t11)}`);
  else if (g.length) y.push(`chưa mở sale, trong khi ${g.map(kmChu).join('; ')}`); else y.push('chưa mở sale'); if (d.ng0 >= 3) y.push(`${d.ng0} ngày trong ${S.NGAY ? '30 ngày' : 'tuần'} có người làm mà không có đơn`); if (d.gsp < M.gsp * 0.85 && d.sale) y.push(`TB 1 sản phẩm ${tien(d.gsp)}, chủ yếu bán hàng sale giá thấp`);
  if (d.g7 && M.g7 && d.g7 < M.g7 * 0.6) y.push(`mỗi giờ công chỉ bán ${tien(d.g7)}, khu vực ${tien(M.g7)}`); const bao = cauKe(S, d.ma), k = loiKe(S, d.ma); return [nhan, p7 >= 10 ? C.xanh : nhan === 'Thấp thật' ? C.do : C.vang, cau([...y.slice(0, bao ? 3 : 4), bao, k && ['re', 'mat2', 'sale_re'].includes(k.loai) ? k.so1.find((t) => /mỗi đơn/.test(t)) : null])];
}
