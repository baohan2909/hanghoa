// NEW - 3.266.0: CÔNG CỤ CHUNG CHO MỌI BẢNG của Báo cáo doanh thu & hàng hóa — thêm bớt cột · In · Xuất (Excel, PDF)
//   Dùng: const bx = useBangXem('ma_bang', 'Tên bảng', { an: ['cột ẩn lúc đầu'] });  <NutBang b={bx} />  <div ref={bx.ref}>…<table>…</table></div>
//   Đọc thẳng bảng đang hiện trên màn (cột nào đang bật, sắp xếp nào, bộ lọc nào thì in và xuất ra đúng như vậy); một khung có thể chứa nhiều bảng cùng khuôn cột.
//   Cột đã bỏ nhớ trên máy (ns_bx_<mã>). Cột tên (đứng đầu) luôn giữ. Hàng có data-bx="bo" không in, không xuất.
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import CotChon from './ch/CotChon.jsx';
import { IcIn } from '../../lib/icons.jsx';
import './bangXem.css';

// bối cảnh in: phần đang mở, kỳ, phạm vi, bộ lọc — khung ngoài đặt, phần bên trong bổ sung
export const BoiCanh = createContext({});
export function CoBoiCanh({ children, ...x }) {
  const cha = useContext(BoiCanh);
  const v = useMemo(() => ({ ...cha, ...Object.fromEntries(Object.entries(x).filter(([, a]) => a != null)) }), [cha, ...Object.values(x)]);   // eslint-disable-line react-hooks/exhaustive-deps
  return <BoiCanh.Provider value={v}>{children}</BoiCanh.Provider>;
}

/* ---------- đọc bảng ---------- */
const goc = new WeakMap();   // ô gộp cột → số cột gộp gốc
const gopGoc = (o) => {
  const g = goc.get(o);
  if (!g) { goc.set(o, { goc: o.colSpan, dat: o.colSpan }); return o.colSpan; }
  if (o.colSpan !== g.dat) { g.goc = o.colSpan; g.dat = o.colSpan; }   // React vừa đổi số cột gộp
  return g.goc;
};
const datGop = (o, v) => { const g = goc.get(o); if (o.colSpan !== v) o.colSpan = v; if (g) g.dat = v; };
const sach = (s) => String(s || '').replace(/[↕▲▼]/g, ' ').replace(/\s+/g, ' ').trim();
const chuDau = (th) => {
  const a = th.cloneNode(true); a.querySelectorAll('svg, i').forEach((x) => x.remove());
  const phu = [...a.querySelectorAll('small')].map((x) => { const t = sach(x.textContent); x.remove(); return t; }).filter(Boolean).join(' ');
  return [sach(a.textContent), phu].filter(Boolean).join(' · ');
};
// lưới hàng × cột của phần đầu bảng (có ô gộp ngang, gộp dọc)
function luoiDau(bang) {
  const hang = [...(bang.tHead?.rows || [])], luoi = hang.map(() => []);
  hang.forEach((r, i) => { let c = 0; [...r.cells].forEach((o) => { while (luoi[i][c]) c += 1; const s = gopGoc(o); for (let d = 0; d < (o.rowSpan || 1) && i + d < hang.length; d++) for (let k = 0; k < s; k++) luoi[i + d][c + k] = o; c += s; }); });
  return luoi;
}
function docCot(bang) {
  const luoi = luoiDau(bang), cuoi = luoi[luoi.length - 1] || [], da = {};
  let coTen = false;
  return cuoi.map((th, i) => {
    let ten = chuDau(th);
    if (ten === '#') ten = 'Thứ tự'; else if (!ten) ten = 'Hình';
    const nhom = luoi.length > 1 && luoi[0][i] !== th ? chuDau(luoi[0][i]) : '';
    const giu = !coTen && !['Thứ tự', 'Hình', 'Ảnh'].includes(ten);
    if (giu) coTen = true;
    let k = (nhom ? nhom + ' › ' : '') + ten.replace(/^So (hôm trước|tuần trước|kỳ trước|tháng trước|tháng 11)/, 'So kỳ trước');   // đổi kỳ xem vẫn nhớ đúng cột da[k] = (da[k] || 0) + 1; if (da[k] > 1) k += ' ' + da[k];
    return { i, k, ten, nhom, giu, dinh: th.classList.contains('dinh') };
  });
}
const cacBang = (o) => [...o.querySelectorAll('table')].filter((b) => b.tHead && !b.closest('[data-bx="bo"]') && !b.parentElement.closest('table'));

/* ---------- ẩn cột ---------- */
function apDung(o, laAn) {
  cacBang(o).forEach((b) => {
    const cot = docCot(b), an = cot.map((c) => !c.giu && laAn(c.k)), so = an.filter(Boolean).length, cu = b.dataset.bxAn || '';
    if (!so && !cu) return;
    b.querySelectorAll(':scope > colgroup > col').forEach((c, i) => { c.style.display = an[i] ? 'none' : ''; });
    const giu = [];   // cột dính mép trái: bỏ một cột thì dồn các cột sau sang
    const chay = (r, dau) => {
      let c = 0;
      [...r.cells].forEach((t) => {
        while (dau && dau[c] && dau[c] !== t) c += 1;
        const s = gopGoc(t); let hien = 0; for (let k = c; k < c + s; k++) if (!an[k]) hien += 1;
        t.style.display = hien ? '' : 'none';
        if (s > 1) datGop(t, Math.max(1, hien));
        if (t.classList.contains('dinh')) giu.push([t, c]);
        c += s;
      });
    };
    const luoi = luoiDau(b);
    [...b.tHead.rows].forEach((r, i) => chay(r, luoi[i]));
    [...b.tBodies, ...(b.tFoot ? [b.tFoot] : [])].forEach((p) => [...p.rows].forEach((r) => chay(r)));
    // bề rộng tối thiểu co theo số cột còn lại
    if (!cu) b.dataset.bxRong = b.style.minWidth || '';
    b.style.minWidth = b.dataset.bxRong;
    if (so) {
      const m = parseFloat(getComputedStyle(b).minWidth) || 0; if (m) b.style.minWidth = Math.round(m * (1 - so / cot.length)) + 'px';
      b.dataset.bxAn = String(so);
    } else { delete b.dataset.bxAn; delete b.dataset.bxRong; }
    const dinhAn = cot.some((c, i) => c.dinh && an[i]), trai = {}; let x = 0;
    if (dinhAn) cot.forEach((c, i) => { if (!c.dinh || an[i]) return; trai[i] = x; x += luoi[luoi.length - 1][i].offsetWidth; });
    giu.forEach(([t, c]) => { t.style.left = dinhAn && trai[c] != null ? trai[c] + 'px' : ''; });
  });
}

/* ---------- móc dùng cho từng bảng ---------- */
const docNho = (id) => { try { return JSON.parse(localStorage.getItem('ns_bx_' + id) || '{}') || {}; } catch { return {}; } };
export function useBangXem(id, ten, { an = [], truoc = null, phu = '' } = {}) {
  const o = useRef(null), [nut, setNut] = useState(null), [nho, setNho] = useState(() => docNho(id)), [cot, setCot] = useState([]);
  const khoaAn = an.join('|');
  const laAn = useCallback((k) => (k in nho ? !nho[k] : khoaAn.split('|').includes(k)), [nho, khoaAn]);
  const ve = useCallback(() => {
    const n = o.current; if (!n) return;
    apDung(n, laAn);
    const b = cacBang(n)[0], c = b ? docCot(b) : [];
    setCot((cu) => (cu.map((x) => x.k).join('|') === c.map((x) => x.k).join('|') ? cu : c));
  }, [laAn]);
  const ref = useCallback((n) => { o.current = n; setNut(n); }, []);
  useLayoutEffect(() => { ve(); });
  useEffect(() => {   // bảng tự vẽ lại bên trong (mở dòng con, tải thêm dòng) thì áp lại ngay
    if (!nut) return undefined;
    const m = new MutationObserver(ve); m.observe(nut, { childList: true, subtree: true });
    return () => m.disconnect();
  }, [nut, ve]);
  const dat = (chon) => { const a = { ...nho }; cot.forEach((c) => { if (c.giu) return; const hien = chon.includes(c.k); if (hien !== !khoaAn.split('|').includes(c.k)) a[c.k] = hien ? 1 : 0; else delete a[c.k]; }); setNho(a); try { localStorage.setItem('ns_bx_' + id, JSON.stringify(a)); } catch { /* bỏ qua */ } };
  return { id, ten, phu, ref, o, cot, laAn, dat, an, truoc };
}

/* ---------- lấy số liệu của bảng đang hiện ---------- */
const MAU_LOP = [[/(^|\s)(len|tang|xanh|teal)(\s|$)/, 'len'], [/(^|\s)(xuong|giam|do|am)(\s|$)/, 'xuong']];
const hienO = (t) => t.style.display !== 'none';
function docO(t) {
  const r = { chinh: '', phu: '', anh: '', mau: '', cham: '', ma: t.classList.contains('phai') || t.classList.contains('gia') };
  const di = (n, trongPhu) => {
    if (n.nodeType === 3) { r[trongPhu ? 'phu' : 'chinh'] += n.nodeValue.replace(/▲\s*/g, '+').replace(/▼\s*/g, '−'); return; }
    if (n.nodeType !== 1 || n.style?.display === 'none' || n.tagName === 'svg' || n.getAttribute('aria-hidden') === 'true' || n.classList.contains('bx-bo')) return;
    if (n.tagName === 'IMG') { r.anh = r.anh || n.currentSrc || n.src; return; }
    if (n.tagName === 'I') { if (n.style.background && !n.style.width) r.cham = r.cham || n.style.background; if (!n.textContent) return; }
    if (n.tagName === 'BR') { r[trongPhu ? 'phu' : 'chinh'] += ' '; return; }
    const lop = String(n.className || ''), m = MAU_LOP.find(([x]) => x.test(lop)); if (m && !trongPhu) r.mau = r.mau || m[1];
    const p = trongPhu || n.tagName === 'SMALL' || n.tagName === 'S';
    if (p && !trongPhu && r.phu) r.phu += ' ';
    if (['DIV', 'P', 'LI', 'SPAN', 'BUTTON'].includes(n.tagName)) r[p ? 'phu' : 'chinh'] += ' ';
    n.childNodes.forEach((x) => di(x, p));
    if (['DIV', 'P', 'LI', 'SPAN', 'BUTTON'].includes(n.tagName)) r[p ? 'phu' : 'chinh'] += ' ';
  };
  const m0 = MAU_LOP.find(([x]) => x.test(t.className)); if (m0) r.mau = m0[1];
  t.childNodes.forEach((x) => di(x, false));
  r.chinh = sach(r.chinh); r.phu = sach(r.phu);
  if (!r.chinh && r.phu) { r.chinh = r.phu; r.phu = ''; }
  return r;
}
export function layBang(b) {
  return cacBang(b.o.current).map((bang) => {
    const tatCa = docCot(bang), cot = tatCa.filter((c) => c.giu || !b.laAn(c.k));
    const dau = [...bang.tHead.rows].map((r) => [...r.cells].filter(hienO).map((o) => ({ ten: chuDau(o), gop: o.colSpan, doc: o.rowSpan })));
    const dong = [];
    [...bang.tBodies, ...(bang.tFoot ? [bang.tFoot] : [])].forEach((p) => [...p.rows].forEach((r) => {
      if (r.dataset.bx === 'bo' || r.style.display === 'none') return;
      const o = [...r.cells].filter(hienO).map((t) => ({ ...docO(t), gop: t.colSpan }));
      const lop = /(^|\s)(tong|bcch-kvr|bcch-nhom)(\s|$)/.test(r.className) || p === bang.tFoot ? 'tong' : /con-lai|bcch-pk/.test(r.className) ? 'nhat' : '';
      dong.push({ o, lop });
    }));
    return { cot, dau, dong };
  });
}
const cho = (ms) => new Promise((ok) => setTimeout(ok, ms));
const chuanBi = async (b) => { if (b.truoc) { b.truoc(); await cho(120); } return layBang(b); };
const lucNay = () => new Date().toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' });
const boDau = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').replace(/[^A-Za-z0-9 -]+/g, ' ').replace(/\s+/g, ' ').trim();
const tenTep = (b, bc) => boDau(`${b.ten} ${bc.kyNgan || bc.ky || ''}`).slice(0, 90);
const dongPhamVi = (b, bc) => [bc.phan, bc.pham, bc.loc, b.phu].filter(Boolean).join(' · ');

/* ---------- in: dựng tờ giấy ngay trong trang rồi mở hộp in của máy ---------- */
const cat = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function toHtml(b, ds, bc) {
  const soCot = Math.max(...ds.map((x) => x.cot.length)), ngang = soCot > 9;
  const co = ngang ? (soCot <= 12 ? 10 : soCot <= 15 ? 9 : soCot <= 19 ? 8 : 7) : soCot <= 6 ? 11.5 : soCot <= 8 ? 10.5 : 9.5;
  const bang = ds.map((x) => {
    const iAnh = x.cot.findIndex((c) => ['Hình', 'Ảnh'].includes(c.ten)), iTen = x.cot.findIndex((c) => c.giu);
    const dau = x.dau.map((r) => `<tr>${r.map((o) => `<th${o.gop > 1 ? ` colspan="${o.gop}"` : ''}${o.doc > 1 ? ` rowspan="${o.doc}"` : ''}>${cat(o.ten)}</th>`).join('')}</tr>`).join('');
    const than = x.dong.map((d) => { let c = 0; return `<tr class="${d.lop}">${d.o.map((o) => {
      const i = c; c += o.gop; const lop = [i === iTen ? 'ten' : i === iAnh ? 'anh' : o.ma ? 'phai' : '', o.mau].filter(Boolean).join(' ');
      return `<td class="${lop}"${o.gop > 1 ? ` colspan="${o.gop}"` : ''}>${o.anh ? `<img src="${cat(o.anh)}" alt="">` : ''}${o.cham ? `<i style="background:${cat(o.cham)}"></i>` : ''}${cat(o.chinh)}${o.phu ? `<small>${cat(o.phu)}</small>` : ''}</td>`; }).join('')}</tr>`; }).join('');
    return `<table><thead>${dau}</thead><tbody>${than}</tbody></table>`;
  }).join('');
  return { ngang, co, html: `<header><div><b>NÓN SƠN</b><h1>${cat(b.ten)}</h1><p>${cat(bc.ky || '')}</p></div><div class="phai"><p>${cat(dongPhamVi(b, bc))}</p><p>${cat(bc.donVi || '')}</p><p>In lúc ${lucNay()}${bc.nguoi ? ' · ' + cat(bc.nguoi) : ''}</p></div></header>${bang}` };
}
async function inBang(b, bc) {
  const ds = await chuanBi(b); if (!ds.length) throw new Error('Bảng chưa có số liệu');
  document.getElementById('bx-in')?.remove(); document.getElementById('bx-in-kieu')?.remove();
  const { ngang, co, html } = toHtml(b, ds, bc);
  const k = document.createElement('style'); k.id = 'bx-in-kieu';
  k.textContent = `@page { size: A4 ${ngang ? 'landscape' : 'portrait'}; margin: 9mm 8mm 10mm; }`;
  const o = document.createElement('div'); o.id = 'bx-in'; o.style.fontSize = co + 'px'; o.innerHTML = html;
  document.head.appendChild(k); document.body.appendChild(o); document.body.classList.add('bx-dang-in');
  const anh = [...o.querySelectorAll('img')];
  anh.forEach((a) => { a.onerror = () => a.remove(); });
  await Promise.race([Promise.all(anh.map((a) => (a.complete ? null : new Promise((ok) => { a.addEventListener('load', ok); a.addEventListener('error', ok); })))), cho(6000)]);
  const tenCu = document.title; document.title = tenTep(b, bc);
  const don = () => { document.body.classList.remove('bx-dang-in'); o.remove(); k.remove(); document.title = tenCu; window.removeEventListener('afterprint', don); };
  window.addEventListener('afterprint', don);
  await cho(60); window.print();
  if (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) setTimeout(() => window.addEventListener('focus', () => setTimeout(don, 800), { once: true }), 1500);
}

/* ---------- Excel: số là số thật, phần trăm là phần trăm ---------- */
const soVn = (s) => {
  const t = String(s).replace(/\s/g, ''), m = /^([+\-−±]?)(\d{1,3}(?:\.\d{3})*|\d+)(?:,(\d+))?(%?)$/.exec(t);
  if (!m) return null;
  const v = Number(m[2].replace(/\./g, '') + (m[3] ? '.' + m[3] : '')) * (m[1] === '-' || m[1] === '−' ? -1 : 1);
  return { v: m[4] ? Math.round(v * 1e4) / 1e6 : v, pt: !!m[4], le: !!m[3] };
};
async function xuatExcel(b, bc) {
  const { excelBlob } = await import('../../lib/bao-cao/excel.js');
  const ds = await chuanBi(b); if (!ds.length) throw new Error('Bảng chưa có số liệu');
  const sheets = ds.map((x, si) => {
    const trai = x.dong.map((d) => { const a = []; d.o.forEach((o) => { a.push(o); for (let k = 1; k < o.gop; k++) a.push(null); }); return a; });
    const cot = [];
    x.cot.forEach((c, i) => {
      if (['Hình', 'Ảnh'].includes(c.ten)) return;
      const o = trai.map((r) => r[i]).filter((a) => a && a.chinh && a.chinh !== '—'), so = o.map((a) => soVn(a.chinh));
      const laSo = o.length > 0 && so.filter(Boolean).length >= o.length * 0.8, pt = laSo && so.filter((a) => a?.pt).length > o.length / 2;
      const f = (r) => { const a = r[i]; if (!a || !a.chinh || a.chinh === '—') return null; const s = laSo && soVn(a.chinh); return s ? s.v : a.chinh; };
      const dai = Math.max(c.ten.length, ...o.slice(0, 200).map((a) => a.chinh.length));
      const tenCot = (c.nhom ? c.nhom + ': ' : '') + c.ten;
      cot.push({ ten: tenCot, f, kieu: laSo ? (pt ? 'pt' : so.some((a) => a?.le) ? 'thap' : 'so') : 'chu', w: Math.min(42, Math.max(9, dai + 2)) });
      const phu = o.filter((a) => a.phu).length;
      if (phu > trai.length * 0.4) {
        const ng = (a) => { const m = /^(.+?)\s*\/\s*ngày$/.exec(a?.phu || ''); return m ? soVn(m[1]) : null; };   // dòng nhỏ là số trung bình ngày → cột số riêng
        const laNgay = o.filter((a) => a.phu).every((a) => ng(a));
        cot.push(laNgay ? { ten: tenCot + ' / ngày', f: (r) => ng(r[i])?.v ?? null, kieu: 'thap', w: 14 } : { ten: tenCot + ' (dòng nhỏ)', f: (r) => r[i]?.phu || null, kieu: 'chu', w: 24 });
      }
    });
    const ten = ds.length > 1 ? (x.cot.find((c) => c.giu)?.ten || `Bảng ${si + 1}`) : b.ten;
    return { ten: ten.replace(/[:/]/g, ' ').replace(/\s+/g, ' '), tieuDe: `${b.ten}${ds.length > 1 ? ' · ' + ten : ''}`, ghiChu: [bc.ky, dongPhamVi(b, bc), bc.donVi, 'xuất lúc ' + lucNay()].filter(Boolean).join(' · '), cot, dong: trai };
  });
  return { blob: await excelBlob(sheets), ten: tenTep(b, bc) + '.xlsx' };
}

/* ---------- PDF: cùng chữ, cùng khung với các báo cáo khác ---------- */
async function xuatPdf(b, bc) {
  const { MAU, taiLieu, taoPdfBlob } = await import('../../lib/bao-cao/pdf.js');
  const ds = await chuanBi(b); if (!ds.length) throw new Error('Bảng chưa có số liệu');
  const soCot = Math.max(...ds.map((x) => x.cot.length)), ngang = soCot > 8, co = soCot <= 7 ? 8.5 : soCot <= 11 ? 7.6 : soCot <= 15 ? 6.8 : 6;
  const noi = [
    { text: 'NÓN SƠN', color: MAU.tealDam, bold: true, fontSize: 8, characterSpacing: 1.6 },
    { text: b.ten, bold: true, fontSize: 17, margin: [0, 3, 0, 1] },
    { text: [bc.ky, dongPhamVi(b, bc), bc.donVi].filter(Boolean).join('  ·  '), fontSize: 8, color: MAU.ink2, margin: [0, 0, 0, 8] },
  ];
  ds.forEach((x) => {
    const giu = x.cot.map((c) => !['Hình', 'Ảnh'].includes(c.ten)), dung = x.cot.filter((_, i) => giu[i]);
    const body = [dung.map((c) => ({ text: (c.nhom ? c.nhom + '\n' : '') + (c.ten === 'Thứ tự' ? '#' : c.ten), bold: true, fontSize: co - 0.6, color: MAU.ink2, fillColor: '#EEF3F3', alignment: c.giu ? 'left' : 'center' }))];
    const nen = [null];
    x.dong.forEach((d) => {
      let c = 0; const r = [];
      d.o.forEach((o) => {
        const tu = c; c += o.gop; let gop = 0; for (let k = tu; k < c; k++) if (giu[k]) gop += 1;
        if (!gop) return;
        r.push({ colSpan: gop > 1 ? gop : undefined, alignment: x.cot[tu]?.giu ? 'left' : o.ma ? 'right' : 'center', bold: d.lop === 'tong' || !!x.cot[tu]?.giu,
          color: o.mau === 'len' ? MAU.xanh : o.mau === 'xuong' ? MAU.do : MAU.ink, text: [o.chinh || (o.phu ? '' : ' '), o.phu ? { text: (o.chinh ? '\n' : '') + o.phu, fontSize: co - 1.4, color: MAU.mo, bold: false } : ''] });
        for (let k = 1; k < gop; k++) r.push('');
      });
      while (r.length < dung.length) r.push('');
      body.push(r.slice(0, dung.length)); nen.push(d.lop === 'tong' ? '#E3F0EE' : d.lop === 'nhat' ? '#F7F7F4' : null);
    });
    noi.push({ margin: [0, 0, 0, 12], fontSize: co, table: { headerRows: 1, dontBreakRows: true, widths: dung.map((c) => (c.giu ? '*' : 'auto')), body },
      layout: { hLineWidth: () => 0.4, vLineWidth: (i, n) => (i === 0 || i === n.table.widths.length ? 0 : 0.3), hLineColor: () => MAU.vien, vLineColor: () => MAU.vien, fillColor: (i) => nen[i] || null,
        paddingLeft: () => 3.5, paddingRight: () => 3.5, paddingTop: () => 2.6, paddingBottom: () => 2.6 } });
  });
  const doc = taiLieu({ tieuDeTrang: b.ten + (bc.kyNgan ? ' · ' + bc.kyNgan : ''), nguoi: bc.nguoi, luc: lucNay(), noiDung: noi });
  doc.background = null; doc.pageOrientation = ngang ? 'landscape' : 'portrait'; doc.pageMargins = [28, 34, 28, 34];
  return { blob: await taoPdfBlob(doc), ten: tenTep(b, bc) + '.pdf' };
}
async function giao({ blob, ten }) {
  const { laIos, taiVe } = await import('./in/moTep.js');
  if (laIos() && navigator.canShare) {
    const f = new File([blob], ten, { type: blob.type });
    if (navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f], title: ten }); return; } catch (e) { if (e?.name === 'AbortError') return; } }
  }
  taiVe({ blob, ten });
}

/* ---------- ba nút: Cột · In · Xuất ---------- */
const IcTai = () => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 4v11M7.5 11 12 15.5 16.5 11M5 20h14" /></svg>;
export function NutBang({ b, cot = true, in: coIn = true }) {
  const bc = useContext(BoiCanh), [mo, setMo] = useState(false), [dang, setDang] = useState(''), [loi, setLoi] = useState(''), o = useRef(null);
  useEffect(() => {
    if (!mo) return undefined;
    const ngoai = (e) => { if (!o.current?.contains(e.target)) setMo(false); }, phim = (e) => { if (e.key === 'Escape') setMo(false); };
    document.addEventListener('pointerdown', ngoai); document.addEventListener('keydown', phim);
    return () => { document.removeEventListener('pointerdown', ngoai); document.removeEventListener('keydown', phim); };
  }, [mo]);
  const chay = async (viec, f) => { if (dang) return; setMo(false); setLoi(''); setDang(viec); try { await f(); } catch (e) { setLoi(e?.message || String(e)); setTimeout(() => setLoi(''), 6000); } finally { setDang(''); } };
  const ds = b.cot.filter((c) => !c.giu), nhom = [...new Set(ds.map((c) => c.nhom))];
  const chon = ds.filter((c) => !b.laAn(c.k)).map((c) => c.k), macDinh = ds.filter((c) => !b.an.includes(c.k)).map((c) => c.k);
  return (
    <div className="bx-nut">
      {loi && <span className="bx-loi">{loi}</span>}
      {cot && ds.length > 0 && <CotChon nhom={nhom.map((g) => [g || '-', g || 'Các cột của bảng'])} ds={ds.map((c) => ({ k: c.k, o: c.nhom || '-', ten: c.ten }))} chon={chon} macDinh={macDinh} dat={b.dat} />}
      {coIn && <button type="button" className="sc5-nut" disabled={!!dang} onClick={() => chay('in', () => inBang(b, bc))}><IcIn /> {dang === 'in' ? 'Đang mở…' : 'In'}</button>}
      <div className="bx-xuat" ref={o}>
        <button type="button" className="sc5-nut" disabled={!!dang} aria-haspopup="menu" aria-expanded={mo} onClick={() => setMo((x) => !x)}><IcTai /> {dang && dang !== 'in' ? 'Đang xuất…' : 'Xuất'}</button>
        {mo && <div className="bx-menu" role="menu">
          <button type="button" role="menuitem" onClick={() => chay('excel', async () => giao(await xuatExcel(b, bc)))}><b>Tệp Excel</b><small>Số để cộng, lọc, sắp xếp tiếp</small></button>
          <button type="button" role="menuitem" onClick={() => chay('pdf', async () => giao(await xuatPdf(b, bc)))}><b>Tệp PDF</b><small>Gửi đi hoặc in sau</small></button>
        </div>}
      </div>
    </div>);
}
