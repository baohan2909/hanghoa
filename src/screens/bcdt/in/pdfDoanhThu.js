// NEW - 3.248.0: tệp in Doanh thu từng cửa hàng, A4 dọc (pdfmake). Cùng thứ tự, cùng cột với bảng xem trước trong InDoanhThu.jsx.
// Cỡ chữ tự chọn theo số cột (10 → 7). Kỳ dài không đủ bề ngang: các cột còn lại in thành phần tiếp theo, cùng thứ tự cửa hàng.
import { MAU, KHO } from '../../../lib/bao-cao/pdf.js';
import { fmt } from '../chung.js';
import { DON_VI, TEN } from '../ten.js';
import { kyChu, ghiChu, dauTen } from './dtIn.js';

const HONG = '#D6006C', VIEN = '#DFE2E8', TANG = '#1F7A45', GIAM = '#C6373C';
const LE = 24, DOC = KHO.rong - LE * 2, NGANG = KHO.cao - LE * 2, NHO = 7, DEM = 5.8, CO_TONG = 0.93;   // lề, bề ngang bảng, cỡ chữ nhỏ nhất, đệm mỗi cột, cỡ chữ dòng Tổng
const MAU_HQ = { 1: TANG, 2: '#9A5B00', 3: '#35536E', 4: GIAM };
const mauSo = (v) => (v > 0 ? TANG : v < 0 ? GIAM : MAU.ink);
// bề rộng chữ ước tính (em) của Be Vietnam Pro đậm
const em = (s) => [...String(s)].reduce((t, c) => t + (/[.,:|]/.test(c) ? 0.29 : /[0-9+−–]/.test(c) ? 0.65 : c === '%' ? 0.88 : c === ' ' ? 0.27 : 0.62), 0);

function chiaPhan(cot, kq, tenDai) {
  const hang = [kq.tong, ...kq.nhom.flatMap((g) => [g.tong, ...g.ds])];
  const e = new Map(cot.map((c) => [c.k, c.trong ? 9 : Math.max(...hang.map((r, i) => em(c.in(c.lay(r))) * (i ? 1 : CO_TONG)), em(c.ten) * 0.92 / 3.6, ...`${c.ten} ${c.dv || ''}`.split(' ').map((x) => em(x) * 0.92))]));
  const can = (ds, co) => 20 + tenDai * co + 7 + ds.reduce((s, c) => s + e.get(c.k) * co + DEM, 0);
  for (let co = 10; co >= NHO; co -= 0.2) if (can(cot, co) <= DOC) return { co, phan: [cot], e, rong: DOC };
  // 3.253.0: bảng tổng hợp nhiều cột (không có cột từng ngày) thì xoay giấy ngang để mỗi cửa hàng vẫn nằm trọn một dòng
  if (!cot.some((c) => c.nhom)) for (let co = 9; co >= NHO; co -= 0.2) if (can(cot, co) <= NGANG) return { co, phan: [cot], e, rong: NGANG };
  const phan = [[]];
  cot.forEach((c) => { const p = phan[phan.length - 1]; if (p.length && can([...p, c], NHO) > DOC) phan.push([c]); else p.push(c); });
  const cuoi = phan[phan.length - 1], ke = phan[phan.length - 2];   // phần cuối còn ít ngày: chia lại cho đều với phần liền trước
  while (ke && ke[ke.length - 1].nhom && ke.filter((c) => c.nhom).length > cuoi.length + 1) cuoi.unshift(ke.pop());
  return { co: NHO, phan, e, rong: DOC };
}
export const khoIn = (cot, kq, tenCh) => { const x = chiaPhan(cot, kq, tenDaiNhat(kq, tenCh)); return { phan: x.phan.length, ngang: x.rong === NGANG }; };
const tenDaiNhat = (kq, tenCh) => Math.min(11.5, Math.max(8, ...kq.nhom.flatMap((g) => g.ds.map((r) => em(tenCh(r) + dauTen(r))))));

// o: { tieuDe, kenhTen, tu, den, moc, cot, kq (xepIn), tenCh, nguoi, luc, sxChu, ghiThem }
export function docDoanhThu(o) {
  const { cot, kq, moc } = o, { co, phan, e, rong } = chiaPhan(cot, kq, tenDaiNhat(kq, o.tenCh));
  const cao = co >= 9 ? 3.4 : 2.7, moTa = `${kyChu(o.tu, o.den)} · ${o.kenhTen}`;
  const canh = (c) => (c.trong ? 'left' : c.giua ? 'center' : 'right');
  const oSo = (c, r, dam) => { const v = c.trong ? null : c.lay(r); return { text: c.in(v), alignment: canh(c), bold: !!(dam || c.dam || c.mau || c.k === 'hq'), color: c.k === 'hq' && v ? MAU_HQ[5 - v] : c.mau && v != null ? mauSo(v) : v === 0 ? '#A9B0BD' : MAU.ink, noWrap: true }; };
  const bang = (ds, thu) => {
    const du = Math.max(0, rong - 20 - tenDaiNhat(kq, o.tenCh) * co - 7 - ds.reduce((s, c) => s + e.get(c.k) * co + DEM, 0));
    // chỗ thừa: cho cột có tên dài trước để đầu cột gọn trong khoảng 3 dòng, còn lại chia đều
    const can = ds.map((c) => (c.trong ? 0 : Math.max(0, (em(c.ten) / 2.6 - e.get(c.k)) * co))), tongCan = can.reduce((s, x) => s + x, 0), nang = tongCan ? Math.min(1, du / tongCan) : 0;
    const them = Math.min((du - tongCan * nang) / (ds.length + 1), 26);
    const body = [[{ text: '#', alignment: 'center' }, { text: TEN.ch }, ...ds.map((c) => ({ alignment: canh(c), text: [{ text: c.ten }, ...(c.dv ? [{ text: '\n' + c.dv, bold: false, color: MAU.ink2 }] : [])] }))]
      .map((x) => ({ ...x, fontSize: co * 0.92, bold: true, color: MAU.ink }))];
    const kieu = ['dau'];
    body.push([{ text: '' }, { text: `Tổng ${fmt(kq.so)} cửa hàng`, bold: true, noWrap: true, fontSize: co * CO_TONG }, ...ds.map((c) => ({ ...oSo(c, kq.tong, true), fontSize: co * CO_TONG }))]); kieu.push('tong');
    let stt = 0;
    kq.nhom.forEach((g) => {
      if (g.ten) { body.push([{ text: '' }, { text: `${g.ten} (${fmt(g.ds.length)})`, bold: true }, ...ds.map((c) => oSo(c, g.tong, true))]); kieu.push('nhom'); }
      g.ds.forEach((r) => { stt += 1; body.push([{ text: String(stt), alignment: 'center', color: MAU.ink2 }, { text: [o.tenCh(r), { text: dauTen(r), color: HONG, bold: true }] }, ...ds.map((c) => oSo(c, r))]); kieu.push(''); });
    });
    return { fontSize: co, color: MAU.ink, ...(thu ? { pageBreak: 'before' } : {}),
      table: { headerRows: 1, dontBreakRows: true, widths: [16, '*', ...ds.map((c, i) => e.get(c.k) * co + can[i] * nang + them + 1.2)], body },
      layout: { hLineWidth: (i) => (i === 0 ? 0 : i <= 2 ? 0.9 : 0.4), vLineWidth: () => 0, hLineColor: (i) => (i <= 2 ? MAU.ink : VIEN),
        fillColor: (i) => (kieu[i] === 'tong' ? '#FCEBF4' : kieu[i] === 'nhom' ? '#EEF0F4' : null), paddingLeft: () => 2.6, paddingRight: () => 2.6, paddingTop: () => cao, paddingBottom: () => cao } };
  };
  return {
    pageSize: 'A4', pageOrientation: rong === NGANG ? 'landscape' : 'portrait', pageMargins: [LE, 38, LE, 34],
    info: { title: `${o.tieuDe} ${kyChu(o.tu, o.den)}`, author: 'Nón Sơn' },
    header: (trang) => ({ margin: [LE, 19, LE, 0], columns: [{ width: 90, text: 'NÓN SƠN', fontSize: 9, bold: true, color: HONG, characterSpacing: 1.2 },
      trang === 1 ? { text: '' } : { text: `${o.tieuDe} · ${kyChu(o.tu, o.den)} · ${DON_VI.toLowerCase()}`, fontSize: 8, color: MAU.ink2, alignment: 'right' }] }),
    footer: (trang, tong) => ({ margin: [LE, 10, LE, 0], columns: [{ text: `In lúc ${o.luc}${o.nguoi ? ' · ' + o.nguoi : ''}`, fontSize: 7.5, color: MAU.ink2 }, { text: `Trang ${trang} / ${tong}`, fontSize: 7.5, color: MAU.ink2, alignment: 'right' }] }),
    content: [
      { columns: [{ width: '*', text: o.tieuDe, fontSize: 17, bold: true }, { width: 'auto', text: DON_VI, fontSize: 9, bold: true, margin: [0, 8, 0, 0] }] },
      { text: `${moTa} · so với ${kyChu(moc.tu, moc.den)}`, fontSize: 9, color: MAU.ink2, margin: [0, 2, 0, 1] },
      { text: `${fmt(kq.tang)} cửa hàng tăng, ${fmt(kq.giam)} cửa hàng giảm.${cot.some((c) => c.k === 'hq') && kq.hq ? ` ${kq.hq}` : ''} ${o.sxChu}`, fontSize: 9, color: MAU.ink2, margin: [0, 0, 0, 6] },
      ...phan.map((ds, i) => bang(ds, i)),
      { stack: [...ghiChu(kq.nhom.flatMap((g) => g.ds), moc, o), ...(o.ghiThem || [])].map((x) => ({ text: x, margin: [0, 1.5, 0, 0] })), fontSize: 8, color: MAU.ink2, margin: [0, 7, 0, 0], unbreakable: true },
    ],
    defaultStyle: { font: 'BVP', fontSize: 9, color: MAU.ink, lineHeight: 1.1 },
  };
}
