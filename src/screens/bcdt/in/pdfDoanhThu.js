// NEW - 3.247.0: tệp in Doanh thu cửa hàng, A4 dọc (pdfmake). Cùng thứ tự, cùng cột với bảng xem trước trong InDoanhThu.jsx.
import { MAU, KHO, RONG } from '../../../lib/bao-cao/pdf.js';
import { fmt } from '../chung.js';
import { kyChu, ghiChu, dauTen } from './dtIn.js';

const HONG = '#D6006C', NHAT = '#F7F7F9', VIEN = '#E3E5EA', TANG = '#1F7A45', GIAM = '#C6373C';
const mauSo = (v) => (v > 0 ? TANG : v < 0 ? GIAM : MAU.ink);

// o: { tieuDe, kenhTen, tu, den, moc, cot, kq (xepIn), tenCh, nguoi, luc, sxChu, ghiThem }
export function docDoanhThu(o) {
  const { cot, kq, moc } = o, t = kq.tong, n = cot.length;
  const co = n <= 5 ? 9.5 : n <= 8 ? 8.6 : 7.8, dem = n <= 5 ? 3.6 : 3, le = n <= 8 ? 4 : 2.5;
  const rongCot = Math.min(n <= 5 ? 72 : 58, Math.floor((RONG - 20 - (n > 8 ? 108 : 118)) / Math.max(n, 1)) - le * 2);
  const dau = [{ text: '#', alignment: 'center' }, { text: 'Cửa hàng' }, ...cot.map((c) => ({ alignment: c.trong ? 'left' : 'right',
    text: [{ text: c.ten }, ...(c.dv ? [{ text: '\n' + c.dv, fontSize: co - 2.4, bold: false, color: MAU.mo }] : [])] }))]
    .map((x) => ({ ...x, fontSize: Math.min(co - 0.8, 8.4), bold: true, color: MAU.ink }));
  const oSo = (c, r, dam) => { const v = c.lay(r); return { text: c.in(v), alignment: 'right', bold: !!(dam || c.dam || c.mau), color: c.mau && v != null ? mauSo(v) : MAU.ink, noWrap: true }; };
  const body = [dau], kieu = ['dau'];
  let stt = 0;
  kq.nhom.forEach((g) => {
    if (g.ten) { body.push([{ text: '' }, { text: `${g.ten} (${fmt(g.ds.length)})`, bold: true, color: MAU.ink }, ...cot.map((c) => (c.trong ? { text: '' } : oSo(c, g.tong, true)))]); kieu.push('nhom'); }
    g.ds.forEach((r) => {
      stt += 1;
      body.push([{ text: String(stt), alignment: 'center', color: MAU.mo }, { text: [o.tenCh(r), { text: dauTen(r), color: HONG, bold: true }] }, ...cot.map((c) => (c.trong ? { text: '' } : oSo(c, r)))]);
      kieu.push('');
    });
  });
  body.push([{ text: '' }, { text: `Tổng ${fmt(kq.so)} cửa hàng`, bold: true }, ...cot.map((c) => (c.trong ? { text: '' } : oSo(c, t, true)))]); kieu.push('tong');
  const cuoi = body.length;
  const so = (k) => o.cotTat.find((c) => c.k === k);
  const the = (ten, k) => { const c = so(k), v = c.lay(t); return { stack: [{ text: ten, fontSize: 8, color: MAU.mo }, { text: [{ text: c.in(v), fontSize: 19, bold: true, color: c.mau && v != null ? mauSo(v) : MAU.ink }, { text: c.dv === '%' ? '' : '  triệu', fontSize: 8, color: MAU.mo }], margin: [0, 1, 0, 0] }] }; };
  return {
    pageSize: 'A4', pageOrientation: 'portrait', pageMargins: [KHO.le, 40, KHO.le, 38],
    info: { title: `${o.tieuDe} ${kyChu(o.tu, o.den)}`, author: 'Nón Sơn' },
    header: (trang) => ({ margin: [KHO.le, 20, KHO.le, 0], columns: [{ text: 'NÓN SƠN', fontSize: 9, bold: true, color: HONG, characterSpacing: 1.2 },
      trang === 1 ? { text: '' } : { text: `${o.tieuDe} · ${kyChu(o.tu, o.den)}`, fontSize: 8, color: MAU.mo, alignment: 'right' }] }),
    footer: (trang, tong) => ({ margin: [KHO.le, 12, KHO.le, 0], columns: [{ text: `In lúc ${o.luc}${o.nguoi ? ' · ' + o.nguoi : ''}`, fontSize: 7.5, color: MAU.mo }, { text: `Trang ${trang} / ${tong}`, fontSize: 7.5, color: MAU.mo, alignment: 'right' }] }),
    content: [
      { text: o.tieuDe, fontSize: 19, bold: true, color: MAU.ink },
      { text: `${kyChu(o.tu, o.den)} · ${o.kenhTen} · so với ${moc.ten.toLowerCase()}`, fontSize: 9.5, color: MAU.ink2, margin: [0, 2, 0, 8] },
      { table: { widths: ['*', '*', '*', '*'], body: [[the(o.tu === o.den ? 'Doanh thu' : 'Doanh thu trung bình / ngày', 'dtn'), the(`Trung bình ${moc.cot.toLowerCase()} / ngày`, 'moc'), the('Chênh lệch', 'chenh'), the('Tăng giảm', 'lech')]] },
        layout: { hLineWidth: () => 0, vLineWidth: () => 0, fillColor: () => NHAT, paddingLeft: () => 10, paddingRight: () => 6, paddingTop: () => 7, paddingBottom: () => 6 } },
      { text: `${fmt(kq.tang)} cửa hàng tăng, ${fmt(kq.giam)} cửa hàng giảm. ${o.sxChu}`, fontSize: 9, color: MAU.ink2, margin: [0, 7, 0, 5] },
      { fontSize: co, color: MAU.ink, table: { headerRows: 1, dontBreakRows: true, keepWithHeaderRows: 1, widths: [18, '*', ...cot.map((c) => (c.trong ? Math.max(rongCot, 70) : c.k === 'lech' && n > 8 ? rongCot + 5 : rongCot))], body },
        layout: { hLineWidth: (i) => (i === 0 ? 0 : i === 1 || i === cuoi - 1 ? 1 : 0.4), vLineWidth: () => 0, hLineColor: (i) => (i === 1 || i === cuoi - 1 ? MAU.ink : VIEN),
          fillColor: (i) => (kieu[i] === 'tong' ? '#FCEBF4' : kieu[i] === 'nhom' ? '#EEF0F4' : null), paddingLeft: (i) => (i < 2 ? 3 : le), paddingRight: () => le, paddingTop: () => dem, paddingBottom: () => dem } },
      { stack: [...ghiChu(kq.nhom.flatMap((g) => g.ds), moc), ...(o.ghiThem || [])].map((x) => ({ text: x, margin: [0, 1.5, 0, 0] })), fontSize: 8, color: MAU.ink2, margin: [0, 8, 0, 0], unbreakable: true },
    ],
    defaultStyle: { font: 'BVP', fontSize: 9, color: MAU.ink, lineHeight: 1.12 },
  };
}
