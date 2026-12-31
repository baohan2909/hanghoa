// NEW: BÀN LÀM VIỆC — bản in danh sách để viết: A4 dọc, mỗi bàn một trang. Trang giấy xếp đúng như mặt bàn:
//   trên cùng là mép xa (cao đặc biệt), bên trái là mép trái (thấp), bên phải là mép phải (cao), giữa là đội sale, dưới cùng là mép gần cửa (thấp đặc biệt).
import { MAU, KHO } from '../../../../lib/bao-cao/pdf.js';
import { ddmm, fmt, ngayVN } from '../../chung.js';
import { DON_VI, ngh } from '../../ten.js';
import { CANH, MAU_NHOM, THE_MAU, choDoi, chuPt, demMau, lech, theMau, thuDay, tenXem, soVoi } from './duLieuBan.js';

const LE = 26, RONG = KHO.rong - LE * 2, KHE = 12, COT = (RONG - KHE * 2) / 3, TANG = '#17693F', GIAM = '#B4232A', DOI = '#E3A62F', VIEN = '#D9DDE5';
const lechIn = (x) => (x.dt || x.d0 ? lech(x).replace('▲ ', '+').replace('▼ ', '−') : 'không có đơn');
const mauLech = (x) => (x.dt > x.d0 ? TANG : x.dt < x.d0 ? GIAM : MAU.mo);

// hình bàn thu nhỏ ở góc trang, để biết danh sách nào nằm ở mép nào
function hinh(b) {
  const R = 84, C = 108, v = (x, y, w, h, m) => ({ type: 'rect', x, y, w, h, r: 1, color: m });
  const ngang = (n, y, m) => { const k = Math.min(10, (R - 16) / Math.max(n, 1)); return Array.from({ length: n }, (_, i) => v(R / 2 - (n * k) / 2 + i * k + 0.6, y, k - 1.2, 8, m)); };
  const doc = (n, x, w, m) => { const k = Math.min(8, 72 / Math.max(n, 1)); return Array.from({ length: n }, (_, i) => v(x, 18 + i * k, w, k - 1, m)); };
  return { width: R, stack: [{ canvas: [{ type: 'rect', x: 0, y: 0, w: R, h: C, r: 6, color: '#F0E6D4', lineColor: '#D8C6A5', lineWidth: 1 }, ...ngang(b.tren.length, 5, MAU_NHOM[4]), ...doc(b.trai.length, 5, 15, MAU_NHOM[2]), ...doc(b.phai.length, R - 20, 15, MAU_NHOM[3]), ...doc(b.doi.length, R / 2 - 9, 18, DOI), ...ngang(b.duoi.length, C - 13, MAU_NHOM[1])] }, { text: 'Cửa vào', fontSize: 7, color: MAU.ink2, alignment: 'center', margin: [0, 2, 0, 0] }] };
}
const dau = (ten, phu, mau) => ({ margin: [0, 0, 0, 2], columnGap: 5, columns: [{ width: 7, canvas: [{ type: 'rect', x: 0, y: 2.6, w: 7, h: 9, r: 1.5, color: mau }] }, { width: '*', text: [{ text: ten, bold: true, fontSize: 11 }, { text: '  ' + phu, fontSize: 7.5, color: MAU.ink2 }], noWrap: true }] });
// dòng nhỏ dưới tên: chính, sale, rồi doanh thu kỳ (xem một khoảng ngày thì ghi trung bình ngày)
const CH = '#1E5F63', SA = '#8A5F0A', ON = '#6B3FA0';
function dongNho(x) {
  const o = (t, v, m) => [{ text: t + ' ', color: MAU.ink2 }, { text: ngh(v), bold: true, color: m }], cs = x.loai === 'ch' || x.c ? [...o('Chính', x.c, CH), ...o('  Sale', x.s, SA), { text: '  ' }] : [];
  return [...cs, ...(x.sn > 1 ? o('Cộng', x.cong, MAU.ink) : x.trung ? [] : o(x.tb, x.ky / x.kn, MAU.ink)), ...(x.loai === 'doi' && !(cs.length && x.sn > 1) ? [{ text: `${x.sn === 1 && x.trung && !cs.length ? '' : ', '}${x.dt ? x.tenCh : choDoi(x).toLowerCase()}`, color: MAU.ink2 }] : [])];
}
// NEW - 3.262.0: hai miếng màu cạnh tên: tăng / giảm trước, 100% sale / chính + sale sau; mũi tên trong miếng đầu để in đen trắng vẫn đọc được; NEW - 3.263.0: phần trăm từ ngày mở sale ghi dưới hai miếng
function mieng(x, c) {
  const m = theMau(x), w = c(9), h = c(m && m.a ? 9 : 13), y = c(m && m.a ? 2.2 : 3.6), r = (k, i) => ({ type: 'rect', x: i * (w + 1), y, w, h, r: 1, color: THE_MAU[k].nen });
  if (!m) return { rowSpan: x.coO ? 3 : 2, text: '' };
  const g = w / 2, t = c(m.a ? 1.9 : 2.4), mt = m.a && { type: 'polyline', closePath: true, color: THE_MAU[m.a].chu, points: m.a === 'tang' ? [{ x: g, y: y + h / 2 - t }, { x: g - t, y: y + h / 2 + t }, { x: g + t, y: y + h / 2 + t }] : [{ x: g, y: y + h / 2 + t }, { x: g - t, y: y + h / 2 - t }, { x: g + t, y: y + h / 2 - t }] };
  const hinhMau = { canvas: [...(m.a ? [r(m.a, 0), mt] : [{ type: 'rect', x: 0, y, w, h, r: 1, lineColor: VIEN, lineWidth: 0.6 }]), r(m.b, 1)] };
  return { rowSpan: x.coO ? 3 : 2, stack: [hinhMau, ...(m.a ? [{ text: chuPt(m), fontSize: c(chuPt(m).length > 5 ? 5.9 : 6.9), bold: true, noWrap: true, color: m.a === 'tang' ? TANG : GIAM, lineHeight: 0.9, margin: [0, c(1), 0, 0] }] : [])] };
}
// một danh sách: ô vuông để đánh dấu có số thứ tự ở trên, hai miếng màu, tên, doanh thu ngày. cao = chiều cao một dòng; bàn đông thẻ thì chữ thu theo cho vừa một trang
// NEW - 3.264.0: cửa hàng có doanh thu TikTok thì thêm một dòng Online ngay dưới Chính, Sale; cửa hàng không có thì không chừa chỗ, để cả bàn vẫn vừa một trang
const NOI = 20.7, ONL = 8.4, nang = (ds) => ds.reduce((t, x) => t + (x.coO ? 1 + ONL / NOI : 1), 0), baPhan = (ds) => { const h = Math.ceil(ds.length / 3); return Math.max(1, ...[0, 1, 2].map((i) => nang(ds.slice(i * h, (i + 1) * h)))); };
const dongOnl = (x) => { const o = (t, v) => [{ text: t + ' ', color: MAU.ink2 }, { text: ngh(v), bold: true, color: ON }]; return [...o('Online', x.o), ...(x.sn > 1 ? o('  Cộng', x.congO) : []), ...(x.trung ? [] : o(`  ${x.tb}`, x.ko / x.kn))]; };
function bang(ds, cao, dau1 = 0) {
  if (!ds.length) return { text: 'Không có thẻ nào', fontSize: 8.5, color: MAU.mo, margin: [0, 5, 0, 5] };
  const f = Math.min(1, (cao - 1.2) / NOI), pad = Math.max(0.6, (cao - NOI * f) / 2), c = (v) => v * f;
  const dai = (a) => a.reduce((t, y) => t + y.text.length, 0), body = ds.flatMap((x, i) => { const nho = dongNho(x), l = dai(nho) + lechIn(x).length; return [
    [{ rowSpan: x.coO ? 3 : 2, stack: [{ text: String(dau1 + i + 1), fontSize: c(6.8), color: MAU.ink2, alignment: 'center', lineHeight: 0.95 }, { canvas: [{ type: 'rect', x: 0.4, y: 0, w: c(9), h: c(9), r: 1.5, lineColor: '#7C879A', lineWidth: 0.8 }] }] }, mieng(x, c),
      { text: x.ten, fontSize: c(x.ten.length > 17 ? 8.4 : x.ten.length > 14 ? 9.2 : 9.8), bold: true, noWrap: true, lineHeight: 0.93, margin: [0, c(1), 0, 0] }, { text: ngh(x.dt), fontSize: c(13), bold: true, lineHeight: 0.8, alignment: 'right', noWrap: true }],
    [{}, {}, { colSpan: 2, columnGap: 2, columns: [{ width: '*', text: nho, noWrap: true, fontSize: c(Math.min(6.9, 6.9 * (x.sn > 1 ? 33 : 35) / l)), lineHeight: 0.93 }, { width: 'auto', text: lechIn(x), fontSize: c(6.8), color: mauLech(x), lineHeight: 0.93 }] }, {}],
    ...(x.coO ? [[{}, {}, { colSpan: 2, text: dongOnl(x), noWrap: true, fontSize: c(Math.min(6.9, 6.9 * 37 / dai(dongOnl(x)))), lineHeight: 0.93 }, {}]] : [])]; });
  const hg = ds.flatMap((x) => (x.coO ? [[1, 0, 12.7], [0, 0, 8], [0, 1, 8]] : [[1, 0, 12.7], [0, 1, 8]]));   // [dòng đầu thẻ, dòng cuối thẻ, cao]
  return { table: { widths: [10, 20, '*', 'auto'], heights: (i) => c(hg[i][2]), dontBreakRows: true, body }, layout: { hLineWidth: (i) => (i === 0 ? 0.9 : i === hg.length || hg[i][0] ? 0.5 : 0), vLineWidth: () => 0, hLineColor: (i) => (i ? VIEN : MAU.ink), paddingLeft: (i) => (i ? 3 : 0), paddingRight: () => 0, paddingTop: (i) => (hg[i][0] ? pad : 0), paddingBottom: (i) => (hg[i][1] ? pad : 0) } };
}
// mép ngắn: chia ba cột, viết hết cột trái rồi sang cột giữa, cột phải
function baCot(ds, cao) {
  if (!ds.length) return bang(ds, cao);
  const h = Math.ceil(ds.length / 3);
  return { columnGap: KHE, columns: [0, 1, 2].map((i) => ({ width: COT, ...(ds.slice(i * h, (i + 1) * h).length ? bang(ds.slice(i * h, (i + 1) * h), cao, i * h) : { text: '' }) })) };
}
export function docBan({ ds, d, nguoi, luc }) {
  const c = Object.fromEntries(CANH.map((x) => [x.k, x])), phuMep = (k, them) => `${c[k].cho.toLowerCase()}, ${c[k].moc}${them ? ', 1 là thẻ ngoài cùng bên phải' : ''}`;
  const trang = (b, i) => {
    const hang = baPhan(b.tren) + Math.max(nang(b.trai), nang(b.phai), nang(b.doi), 1) + baPhan(b.duoi);
    const cao = Math.min(29, (KHO.cao - 24 - 26 - 248) / hang) - 0.5;   // 248 = phần đầu trang và tên các mép; giãn hoặc ép dòng cho vừa đúng một trang
    const sn = d.sn || 1, so = (ten, dt, d0, cs, cong) => [{ text: ten + '  ', color: MAU.ink2 }, { text: ngh(dt), bold: true, fontSize: sn > 1 ? 11 : 12 }, { text: '  ' + lechIn({ dt, d0 }), color: mauLech({ dt, d0 }) }, { text: ` ${soVoi(sn)}`, color: MAU.ink2 }, ...(cs ? [{ text: '    Chính ', color: MAU.ink2 }, { text: ngh(cs[0]), bold: true, color: CH }, { text: '  Sale ', color: MAU.ink2 }, { text: ngh(cs[1]), bold: true, color: SA }, { text: '  Online ', color: MAU.ink2 }, { text: ngh(cs[2]), bold: true, color: ON }] : []), ...(sn > 1 ? [{ text: `    Cộng ${sn} ngày `, color: MAU.ink2 }, { text: ngh(cong), bold: true }] : [])];
    return { ...(i ? { pageBreak: 'before' } : {}), stack: [
      { columns: [{ width: '*', stack: [
        { text: `Bàn ${b.so}: ${b.ten}`, fontSize: 21, bold: true },
        { text: sn > 1 ? `Trung bình một ngày, từ ${tenXem(d)}` : `${thuDay(d.ngay)}, ngày ${ngayVN(d.ngay)}`, fontSize: 13, bold: true, color: MAU.tealDam, margin: [0, 1, 0, 6] },
        { text: so(`${fmt(b.ch.length)} cửa hàng`, b.dt, b.d0, [b.c, b.s, b.o], b.cong), fontSize: sn > 1 ? 7.6 : 9.5, noWrap: true },
        ...(b.doi.length ? [{ text: so(`${fmt(b.doi.length)} đội sale`, b.dtDoi, b.d0Doi, null, b.congDoi), fontSize: 9.5, margin: [0, 2, 0, 0] }] : []),
        { margin: [0, 6, 0, 0], columnGap: 3, columns: ((m) => [['tang', 'Tăng'], ['giam', 'Giảm'], ['het', 'Sale 100%'], ['nua', 'Chính + sale'], [null, 'Chưa sale']].flatMap(([k, t]) => [{ width: 9, canvas: [{ type: 'rect', x: 0, y: 1, w: 9, h: 9, r: 1, ...(k ? { color: THE_MAU[k].nen } : { lineColor: '#9AA3B2', lineWidth: 0.7 }) }] }, { width: t.length * 4.5 + 24, text: [{ text: t + ' ' }, { text: fmt(k ? m[k] : m.chua), bold: true }], fontSize: 9, noWrap: true }]))(demMau(b)) },
        { text: `${DON_VI}. Thẻ xếp theo doanh thu ${d.ky.tu === d.ky.den ? `ngày ${ngayVN(d.ky.tu)}` : `trung bình ngày ${ngayVN(d.ky.tu)} đến ${ngayVN(d.ky.den)}`}${sn > 1 || b.trung ? '' : `, ghi nhỏ ở chữ ${b.tb}`}. Phần trăm: trung bình ngày từ khi mở sale tới ${ddmm(d.ngay > d.chot ? d.chot : d.ngay)} so với tháng 11, không tính ngày có đội sale đứng bán. Sale 100%: tồn kho không còn hàng chính. Online: doanh thu TikTok của cửa hàng theo ngày đặt, tạm tính, không cộng vào số lớn; nơi không có thì không ghi.`, fontSize: 7.6, color: MAU.ink2, margin: [0, 4, 0, 0] },
      ] }, hinh(b)] },
      { margin: [0, 2, 0, 0], stack: [dau(c.tren.ten, phuMep('tren', true), MAU_NHOM[4]), baCot(b.tren, cao)] },
      { margin: [0, 9, 0, 0], columnGap: KHE, columns: [
        { width: COT, stack: [dau(c.trai.ten, phuMep('trai'), MAU_NHOM[2]), bang(b.trai, cao)] },
        { width: COT, stack: [dau('Đội sale', 'giữa bàn', DOI), bang(b.doi, cao)] },
        { width: COT, stack: [dau(c.phai.ten, phuMep('phai'), MAU_NHOM[3]), bang(b.phai, cao)] }] },
      { margin: [0, 9, 0, 0], stack: [dau(c.duoi.ten, phuMep('duoi', true), MAU_NHOM[1]), baCot(b.duoi, cao)] },
    ] };
  };
  return {
    pageSize: 'A4', pageMargins: [LE, 24, LE, 26], info: { title: `Bàn làm việc ${tenXem(d)}`, author: 'Nón Sơn' },
    footer: (t, n) => ({ margin: [LE, 6, LE, 0], columns: [{ text: `NÓN SƠN   In lúc ${luc}${nguoi ? ', ' + nguoi : ''}`, fontSize: 7.5, color: MAU.ink2 }, { text: `Trang ${t} / ${n}`, fontSize: 7.5, color: MAU.ink2, alignment: 'right' }] }),
    content: ds.map(trang), defaultStyle: { font: 'BVP', fontSize: 9, color: MAU.ink, lineHeight: 1.1 },
  };
}
