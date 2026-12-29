// NEW - 3.267.0: BÀN LÀM VIỆC thành HÌNH — vẽ một cái bàn (một khu vực, một ngày hoặc một khoảng ngày) ra SVG để máy chủ đổi sang ảnh PNG gửi nhóm lúc 0 giờ (Edge bc-ban).
// Cách xếp thẻ, màu, chữ lấy đúng từ duLieuBan.js nên hình luôn khớp với mô hình bàn trong app:
//   trên = mép xa (cao đặc biệt) · trái = thấp · phải = cao · giữa = đội sale · dưới = mép gần cửa (thấp đặc biệt). Hai mép ngắn đọc từ phải qua trái, cao xuống thấp.
// Số trên thẻ: doanh thu ngày (số lớn), chính, sale, online, trung bình ngày của kỳ xếp bàn, tăng giảm so hôm trước. Tiền: nghìn đồng.
import { docSo, demMau, theMau, chuPt, choDoi, thuDay, tenKn, CANH, MAU_NHOM, THE_MAU } from '../../screens/bcdt/ch/ban/duLieuBan.js';
import { ngh } from '../../screens/bcdt/ten.js';
import { fmt, ngayVN, ddmm } from '../../screens/pthcm/chung.js';

const LE = 36, PAD = 26, KHE = 20, COT = 545, CAO = 116, HO = 12;   // hình rộng 3 đến 5 cột thẻ, chọn số cột sao cho vừa khổ giấy A4 đứng nhất
const C = { chu: '#14213A', chu2: '#4F5B6C', mo: '#8A94A3', CH: '#1E5F63', SA: '#8A5F0A', ON: '#6B3FA0', TANG: '#17693F', GIAM: '#B4232A', DOI: '#E3A62F', TEAL: '#1E5F63', GO: '#EFE3CE', GO2: '#D3BE98', VIEN: '#D9CDB6' };
const TEN_TEP = { HCM: 'Ho Chi Minh', MB: 'Mien Bac', TTN: 'Trung Tay Nguyen', DNB: 'Dong Nam Bo', TNB: 'Tay Nam Bo' };
export const TEN_HINH = { HCM: 'Hồ Chí Minh', MB: 'Miền Bắc', TTN: 'Trung Tây Nguyên', DNB: 'Đông Nam Bộ', TNB: 'Tây Nam Bộ' };
export const tepHinh = (kv, ngay) => `${TEN_TEP[kv] || kv} - Ban lam viec ${ngay.slice(8, 10)}-${ngay.slice(5, 7)}.png`;

// bề rộng chữ Be Vietnam Pro (phần nghìn cỡ chữ), để biết tên dài thì thu nhỏ và đặt các số nối nhau không đè lên nhau
const KT = '0123456789.,:%+−-–—/()ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyzĐđƯưƠơ ', bangRong = (s) => Object.fromEntries(s.split(' ').map((v, i) => [KT[i], +v]));
const RD = bangRong('700 431 664 680 720 682 700 598 668 700 335 346 335 871 652 661 607 704 869 541 453 453 769 709 780 751 642 644 790 732 290 491 716 643 888 749 828 679 826 712 666 686 738 745 1057 769 718 667 658 668 629 668 618 409 659 608 296 301 599 288 896 598 658 668 668 429 537 438 588 594 884 608 597 521 784 684 746 592 828 669 230');
const RV = bangRong('684 400 655 667 713 667 687 595 645 687 302 317 302 856 623 644 608 689 868 516 444 444 747 686 777 736 627 637 785 717 269 474 691 630 865 738 827 656 823 683 645 662 729 719 1022 736 683 662 647 657 618 657 605 394 648 591 275 283 570 266 894 581 647 657 657 404 518 431 573 582 875 575 588 508 787 669 745 581 827 651 230');
const goc = (s) => s.normalize('NFD').replace(/[\u0300-\u0302\u0304-\u031a\u031c-\u036f]/g, '').normalize('NFC');   // bỏ dấu, giữ ơ, ư (rộng hơn o, u)
const dai = (s, c, d = 700) => [...goc(String(s))].reduce((t, k) => t + ((d < 700 ? RV : RD)[k] ?? 640), 0) * c / 1000;
const an = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const chu = (s, x, y, c, { m = C.chu, d = 500, a = 'start' } = {}) => `<text x="${x}" y="${y}" font-size="${c}" font-weight="${d}" fill="${m}" text-anchor="${a}">${an(s)}</text>`;
const o = (x, y, w, h, r, m, them = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${m}" ${them}/>`;
// nhiều đoạn chữ nối nhau trên một dòng: [chữ, màu, đậm]
function noi(ds, x, y, c) { let s = '', cx = x; for (const [t, m, d = 500] of ds) { s += chu(t, cx, y, c, { m, d }); cx += dai(t, c, d) + c * (d < 700 ? 0.3 : 0.62); } return [s, cx - x]; }
const muiTen = (x, y, len, m) => `<path d="${len ? `M${x} ${y}l8 -14l8 14z` : `M${x} ${y - 14}l16 0l-8 14z`}" fill="${m}"/>`;
// tăng giảm so hôm trước, canh phải tại x
function lech(v, x, y, c = 22) {
  if (v.dt === v.d0) return chu(v.dt || v.d0 ? 'không đổi' : 'không có đơn', x, y, c - 3, { m: C.mo, a: 'end' });
  const len = v.dt > v.d0, m = len ? C.TANG : C.GIAM, t = ngh(Math.abs(v.dt - v.d0));
  return chu(t, x, y, c, { m, d: 700, a: 'end' }) + muiTen(x - dai(t, c) - 23, y - 1, len, m);
}

function the(x, X, Y, stt) {
  const doi = x.loai === 'doi', m = theMau(x), r = [o(X, Y + 2, COT, CAO, 10, '#00000014'), o(X, Y, COT, CAO, 10, '#FFFFFF', `stroke="${C.VIEN}" stroke-width="1.5"`)], P = X + COT - 16;
  let tx = X + 98;
  if (doi) { r.push(`<path d="M${X + 10} ${Y}h-0a10 10 0 0 0 -10 10v${CAO - 20}a10 10 0 0 0 10 10h2v-${CAO}z" fill="${C.DOI}"/>`); tx = X + 28; }
  else if (m) {   // hai miếng giấy màu dán sát nhau: tăng / giảm trước, sale 100% / chính + sale sau; phần trăm ghi dưới
    const y0 = Y + (m.a ? 20 : 34), h = m.a ? 38 : 48;
    if (m.a) { r.push(o(X + 14, y0, 34, h, 3, THE_MAU[m.a].nen), muiTen(X + 23, y0 + h / 2 + 7, m.a === 'tang', THE_MAU[m.a].chu)); r.push(chu(chuPt(m), X + 49, Y + 90, chuPt(m).length > 5 ? 19 : 22, { m: m.a === 'tang' ? C.TANG : C.GIAM, d: 700, a: 'middle' })); }
    else r.push(o(X + 14.75, y0 + 0.75, 32.5, h - 1.5, 3, '#fff', `stroke="${C.VIEN}" stroke-width="1.5"`));
    r.push(o(X + 50, y0, 34, h, 3, THE_MAU[m.b].nen));
  } else r.push(o(X + 14.75, Y + 34.75, 68.5, 46.5, 3, '#fff', `stroke="${C.VIEN}" stroke-width="1.5" stroke-dasharray="5 5"`));
  const so = ngh(x.dt), rs = dai(so, 44); r.push(chu(so, P, Y + 52, 44, { d: 700, a: 'end' }), lech(x, P, Y + 87));
  const t = `${stt}. `, rong = P - rs - 14 - tx - dai(t, 22), cn = Math.max(19, Math.min(30, (30 * rong) / dai(x.ten, 30)));
  r.push(chu(t.trim(), tx, Y + 40, 22, { m: C.mo, d: 600 }), chu(x.ten, tx + dai(t, 22), Y + 40, cn, { d: 700 }));
  const cs = [['Chính', C.chu2], [ngh(x.c), C.CH, 700], ['Sale', C.chu2], [ngh(x.s), C.SA, 700]];
  if (doi) { r.push(chu(choDoi(x), tx, Y + 70, 20, { m: C.chu2 })); r.push(noi(cs, tx, Y + 99, 20)[0]); }
  else {
    r.push(noi(cs, tx, Y + 73, 21.5)[0]);
    r.push(noi([...(x.coO ? [['Online', C.chu2], [ngh(x.o), C.ON, 700]] : []), [`TB ${tenKn(x.kn).toLowerCase()}`, C.chu2], [ngh(x.ky / x.kn), C.chu, 700]], tx, Y + 102, 20)[0]);
  }
  return r.join('');
}
const dauMep = (ten, phu, mau, X, Y, n) => o(X, Y + 5, 20, 20, 4, mau) + chu(ten, X + 30, Y + 24, 27, { d: 700 }) + chu(`${n ? fmt(n) + ' nơi, ' : ''}${phu}`, X + 30 + dai(ten, 27) + 14, Y + 24, 20, { m: C.chu2 });
const cotDung = (ds, X, Y, k) => { const h = Math.ceil(ds.length / k); return ds.map((x, i) => the(x, X + Math.floor(i / h) * (COT + KHE), Y + (i % h) * (CAO + HO), i + 1)).join(''); };
const caoDung = (n) => (n ? n * (CAO + HO) - HO : 44);
const hangNgang = (ds, X, Y, k) => ds.map((x, i) => the(x, X + (k - 1 - (i % k)) * (COT + KHE), Y + Math.floor(i / k) * (CAO + HO), i + 1)).join('');   // từ phải qua trái
const trong = (X, Y, t) => chu(t, X, Y + 28, 21, { m: C.chu2 });

// mép dài đông thẻ thì chia hai cột nhỏ (viết hết cột trái rồi sang cột phải); thử mọi cách, lấy cách ít chỗ trống và gần khổ A4 đứng nhất
const rongCua = (k) => LE * 2 + PAD * 2 + k * COT + (k - 1) * KHE;
function chonCot(b) {
  let tot = null; const n = [b.trai.length, b.doi.length, b.phai.length];
  for (const a of [1, 2]) for (const g of [1, 2]) for (const p of [1, 2]) {
    const cot = [a, g, p]; if (cot.some((v, i) => v === 2 && n[i] < 8)) continue;
    const k = a + g + p, h = Math.max(...cot.map((v, i) => Math.ceil(n[i] / v)), 1), trongCho = 1 - n.reduce((x, y) => x + y, 0) / (h * k), cao = 640 + caoDung(h) + caoDung(Math.ceil(b.tren.length / k)) + caoDung(Math.ceil(b.duoi.length / k)), tl = cao / rongCua(k) - 1.41, le = (tl > 0 ? tl : -tl / 2) + trongCho * 1.5 + k * 0.02;
    if (!tot || le < tot.le) tot = { cot, k, le };
  }
  return tot;
}

// d: gói số fn_bc_banlv của MỘT ngày; kv: mã khu vực → { svg, rong, cao, tom }
export function veBan(d, kv, luc = '') {
  const b = docSo(d).find((x) => x.kv === kv); if (!b) throw new Error('Không có số liệu bàn ' + kv);
  const sn = d.sn || 1, dai1 = sn > 1, truoc = dai1 ? `${sn} ngày trước` : 'hôm trước';   // 3.269.0: xem một khoảng ngày thì mọi số là trung bình một ngày (docSo đã chia sẵn)
  const { cot, k: K } = chonCot(b), W = rongCua(K), c = Object.fromEntries(CANH.map((x) => [x.k, x])), r = [], phai = W - LE, dm = demMau(b);
  // đầu hình: khu vực đứng trước, chữ lớn nhất
  r.push(chu(TEN_HINH[kv], LE, 88, 68, { d: 700, m: C.TEAL }), chu(`Bàn làm việc, bàn số ${b.so}`, LE, 132, 30, { m: C.chu2, d: 600 }));
  r.push(chu(ngh(b.dt), phai, 84, 68, { d: 700, a: 'end' }), chu(dai1 ? `Trung bình một ngày, từ ${ddmm(d.tu)} đến ${ngayVN(d.ngay)}, ${sn} ngày` : `Doanh thu ${thuDay(d.ngay)}, ngày ${ngayVN(d.ngay)}`, phai, 132, 30, { d: 600, a: 'end' }));
  let y = 158; r.push(o(LE, y, W - LE * 2, 118, 14, '#FFFFFF', 'stroke="#D9DDE5" stroke-width="1.5"'));
  const muc = [['Cửa hàng', fmt(b.ch.length), C.chu], ['Hàng chính', ngh(b.c), C.CH], ['Hàng sale', ngh(b.s), C.SA], ['Online', ngh(b.o), C.ON], [`TB ${tenKn(b.kn).toLowerCase()}`, ngh(b.ch.reduce((s, x) => s + x.ky, 0) / b.kn), C.chu]], bw = (W - LE * 2 - 40) / 7;
  muc.forEach(([t, v, m], i) => r.push(chu(t, LE + 28 + i * bw, y + 42, 22, { m: C.chu2 }), chu(v, LE + 28 + i * bw, y + 88, 38, { m, d: 700 })));
  const X5 = LE + 28 + muc.length * bw; r.push(chu(`So ${truoc}`, X5, y + 42, 22, { m: C.chu2 })); { const len = b.dt >= b.d0, m = b.dt === b.d0 ? C.mo : len ? C.TANG : C.GIAM; r.push(muiTen(X5, y + 85, len, m), chu(ngh(Math.abs(b.dt - b.d0)), X5 + 24, y + 88, 38, { m, d: 700 })); }
  r.push(chu(`Đội sale (${fmt(b.doi.length)})`, X5 + bw, y + 42, 22, { m: C.chu2 }), chu(b.doi.length ? ngh(b.dtDoi) : '—', X5 + bw, y + 88, 38, { m: '#A87411', d: 700 }));
  y += 118 + 44; let x0 = LE;
  for (const [k, t] of [['tang', 'Tăng từ khi mở sale'], ['giam', 'Giảm từ khi mở sale'], ['het', 'Sale 100%'], ['nua', 'Chính + sale'], [null, 'Chưa sale']]) {
    r.push(k ? o(x0, y - 20, 26, 24, 3, THE_MAU[k].nen) : o(x0 + 0.75, y - 19.25, 24.5, 22.5, 3, '#fff', 'stroke="#9AA3B2" stroke-width="1.5" stroke-dasharray="4 4"')); x0 += 36;
    const [s, w] = noi([[t, C.chu2], [fmt(k ? dm[k] : dm.chua), C.chu, 700]], x0, y, 23); r.push(s); x0 += w + 34;
  }
  r.push(chu('Đơn vị tiền: nghìn đồng', phai, y, 22, { m: C.chu2, a: 'end' }));
  y += 28; const yBan = y, X = LE + PAD; y += PAD; const than = [];
  const ngang = (k) => { const ds = b[k]; than.push(dauMep(c[k].ten, `${c[k].moc}, 1 là thẻ ngoài cùng bên phải`, MAU_NHOM[c[k].n], X, y, ds.length)); y += 42; if (ds.length) { than.push(hangNgang(ds, X, y, K)); y += caoDung(Math.ceil(ds.length / K)); } else { than.push(trong(X, y, 'Không có thẻ nào')); y += 40; } };
  ngang('tren'); y += 34;
  const x2 = X + cot[0] * (COT + KHE), x3 = x2 + cot[1] * (COT + KHE);
  than.push(dauMep(c.trai.ten, c.trai.moc, MAU_NHOM[2], X, y, b.trai.length), dauMep('Đội sale', 'giữa bàn', C.DOI, x2, y, b.doi.length), dauMep(c.phai.ten, c.phai.moc, MAU_NHOM[3], x3, y, b.phai.length)); y += 42;
  than.push(b.trai.length ? cotDung(b.trai, X, y, cot[0]) : trong(X, y, 'Không có thẻ nào'), b.doi.length ? cotDung(b.doi, x2, y, cot[1]) : trong(x2, y, 'Không có đội đang bán'), b.phai.length ? cotDung(b.phai, x3, y, cot[2]) : trong(x3, y, 'Không có thẻ nào'));
  y += Math.max(...['trai', 'doi', 'phai'].map((t, i) => caoDung(Math.ceil(b[t].length / cot[i])))) + 34;
  ngang('duoi'); y += PAD;
  r.push(o(LE, yBan, W - LE * 2, y - yBan, 22, C.GO, `stroke="${C.GO2}" stroke-width="3"`), ...than);
  r.push(chu('Cửa vào', W / 2, y + 34, 24, { m: C.chu2, d: 600, a: 'middle' }));
  y += 74; const g = 20;
  [`Số lớn trên thẻ là doanh thu ${dai1 ? 'trung bình một ngày' : 'ngày'}, gồm hàng chính và hàng sale. Online là doanh thu TikTok tạm tính, không cộng vào số lớn.${dai1 ? ` Tăng giảm so ${truoc}.` : ''}`,
    `Thẻ xếp theo trung bình ngày ${ngayVN(d.ky.tu)} đến ${ngayVN(d.ky.den)}. Sale 100%: tồn kho không còn hàng chính.`,
    `Phần trăm dưới hai miếng màu: trung bình ngày từ khi mở sale tới ${ddmm(d.ngay > d.chot ? d.chot : d.ngay)} so với tháng 11, không tính ngày có đội sale.`].forEach((t, i) => r.push(chu(t, LE, y + i * 28, g, { m: C.chu2 })));
  y += 56; r.push(chu(`NÓN SƠN${luc ? ', ' + luc : ''}`, phai, y, g, { m: C.chu2, d: 600, a: 'end' }));
  const cao = Math.ceil(y + 30);
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${cao}" viewBox="0 0 ${W} ${cao}" font-family="Be Vietnam Pro">${o(0, 0, W, cao, 0, '#F6F7F9')}${r.join('')}</svg>`, rong: W, cao, tom: { dt: b.dt, c: b.c, s: b.s, o: b.o, dtDoi: b.dtDoi, n: b.ch.length } };
}
