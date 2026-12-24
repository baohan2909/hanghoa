// NEW - 3.243.0: BÁO CÁO AI — phần lõi 4/4: dựng tài liệu A4 trình Tổng Giám đốc (docDefinition của pdfmake, dữ liệu thuần).
// lapTaiLieu({ goi, bao_cao, thong_tin }, dan) → doc. thong_tin = { nguon, mo_hinh, xong_luc, ten_kv }
//   dan(doc) = hàm của nơi gọi, chạy bộ dàn trang của pdfmake (không vẽ). Lượt 1 đo chiều cao thật của từng hàng trên một trang giấy dài vô tận,
//   lượt 2 co giãn các hình để mỗi trang đầy vừa phải, không để trống nửa trang. Không truyền dan thì dựng một lượt.
// Trang đầu đọc xong trong một phút: kết luận, 4–6 con số có trung bình mỗi ngày, một hình, 3 việc ưu tiên. Các trang sau là dẫn chứng.
// Bản này chủ yếu để IN RA GIẤY: một lề trái duy nhất, chữ nhỏ nhất 9pt, không mảng màu đậm tràn mép, hình phân biệt được khi in trắng đen.
import { goiDh, n0, coSo, so, soCd, tien, ddmm, ngayVN, kyChu, chuPt, ptLech, dauSo, dinhDang, oSo, soTrangDau, tenGon, timCh, tachDam, tenNguon, laTuan, mocChinh, gioSoBo, CHU_SO_BO, tenMoc, thuCua, TEN_KIEU, TEN_LOAI, TEN_TIN, TEN_KQ, TEN_XEP, CHI_SO } from './du_lieu.js';
import { M, PHONG, rongChu, ngat, coSvg } from './ve_goc.js';
import { ve, tieuBd, hepDuoc, coDuLieu, layTop, dsTuan, SO_DONG } from './ve.js';
import { chuan, chuanGoi } from './chuan.js';

export const KHO = { rong: 595.28, cao: 841.89, le: 44, tren: 58, duoi: 50 };
const R = KHO.rong - KHO.le * 2, LE = 112, KE = 16, CH = R - LE - KE, CO = 9.8;
const CAO_TRANG = KHO.cao - KHO.tren - KHO.duoi;
const MAU_KIEU = { chuyen_de: '#1E5F63', canh_bao: '#8E1F28', co_hoi: '#17603C', doi_chieu: '#14213A', tuan: '#14213A', diem_tin: '#1E5F63' };
const TH = 10.6, LH = 1.15, NHO = 9;                                   // chữ thân

/* ---------- phần tử nhỏ ---------- */
const chay = (chu, them = {}) => tachDam(chu).map((x) => ({ text: x.t, ...(x.b ? { bold: true } : {}), ...them }));
const vanBan = (chu, o = {}) => ({ text: chay(chu), fontSize: TH, lineHeight: LH, color: M.chu, ...o });
const ke = (r = R, w = 0.7, m = '#CBD2D9', margin = [0, 0, 0, 0]) => ({ canvas: [{ type: 'line', x1: 0, y1: 0, x2: r, y2: 0, lineWidth: w, lineColor: m }], margin });
const hinh = (s, margin = [0, 0, 0, 0]) => ({ svg: s.svg || s, margin, ...(s.i != null ? { _ih: s.i } : {}) });
// vẽ hình qua bộ đếm: st.cao[i] = chiều cao do lượt dàn trang quyết định; st.h[i] = chiều cao đã vẽ + giới hạn co giãn
const CO_DINH = new Set(['lech_ch', 'co_cau', 'nhom_ch', 'top_chinh', 'top_sale', 'khach_ly_do', 'doi_nhom', 'gio_hai_cach']);
function veH(st, loai, goi, o, gian = 1.32, san = 118) {
  const coD = CO_DINH.has(loai) && !(loai === 'gio_hai_cach' && o.ts?.theo === 'ngay'), i = st.h.length, cao = st.cao[i] ?? o.cao, veN = (oo) => { const k = JSON.stringify([loai, oo]), m = st.nho; if (!m.has(k)) m.set(k, ve(loai, goi, oo)); return m.get(k); }, s = veN({ ...o, cao });
  if (!s) return null;
  const h = coSvg(s).cao, it = coD && SO_DONG[loai] && veN({ ...o, ts: { ...o.ts, n: SO_DONG[loai][0] } });   // hình danh sách co được bằng cách bớt dòng
  st.h.push({ cao: h, min: coD ? (it ? Math.min(h, coSvg(it).cao) : h) : Math.min(h, Math.max(san, h * 0.76)), max: coD ? h : h * gian });
  return { svg: s, i };
}
const hai = (a, b, { wa = LE, k = KE, margin = [0, 0, 0, 0], lien = true, ...o } = {}) => ({ columns: [{ width: wa, stack: [a].flat().filter(Boolean) }, { width: '*', stack: [b].flat().filter(Boolean) }], columnGap: k, margin, ...(lien ? { unbreakable: true } : {}), ...o });
const dongChu = (chu, r, c, b) => String(chu || '').split('\n').reduce((s, d) => s + Math.max(1, ngat(d.replace(/\*\*/g, ''), r, c, b, 999).length), 0);
const caoChu = (chu, r, c = TH, lh = LH, b = false) => dongChu(chu, r, c, b) * c * 1.265 * lh;   // chiều cao thật của đoạn chữ (đo theo phông)
// ký hiệu nhãn: vuông đặc = có căn cứ, vuông rỗng = giả thuyết (nhận ra khi in trắng đen)
const nhanLoai = (loai, tin, o = {}) => ({ stack: [{ columnGap: 0, columns: [{ width: 11, canvas: [loai === 'gia_thuyet' ? { type: 'rect', x: 0.6, y: 2.6, w: 6.4, h: 6.4, lineWidth: 1.2, lineColor: M.vangDam } : { type: 'rect', x: 0, y: 2, w: 7.6, h: 7.6, color: M.teal }] }, { width: '*', text: TEN_LOAI[loai], fontSize: 9, bold: true, color: loai === 'gia_thuyet' ? M.vangDam : M.teal }] }, tin ? { text: TEN_TIN[tin], fontSize: NHO, color: M.chu3, margin: [11, 1, 0, 0] } : null].filter(Boolean), ...o });
// bề rộng nhỏ nhất vẫn giữ nguyên số dòng → các dòng dài gần bằng nhau, không rớt một chữ xuống dòng cuối
export function canDong(t, r, c, b = true) { const n = ngat(t, r, c, b, 99).length; if (n < 2) return r; let a = r * 0.5, z = r; for (let i = 0; i < 9; i++) { const g = (a + z) / 2; if (ngat(t, g, c, b, 99).length <= n) z = g; else a = g; } return Math.min(r, z * 1.02 + 3); }
const mauLech = (v, nguoc, trung) => (trung || v == null || Math.abs(v) < 0.5 ? M.chu2 : (nguoc ? v < 0 : v > 0) ? M.xanhDam : M.doDam);

/* ---------- số ---------- */
const dvNgan = (d) => ({ 'triệu đồng': 'triệu', 'nghìn đồng': 'nghìn', 'tỷ đồng': 'tỷ' }[d] || d);
// trang đầu: lưới 3 cột, mỗi ô = tên, số lớn, tăng giảm, trung bình 7 ngày (báo cáo tuần: cộng cả tuần). Cửa hàng + đội sale = tổng đọc được như một phép tính.
function luoiSo(ds, dh, { margin = [0, 0, 0, 0], gon = 0 } = {}) {
  const cot = ds.length === 4 ? 2 : Math.min(3, ds.length), hang = []; for (let i = 0; i < ds.length; i += cot) { const h = ds.slice(i, i + cot); while (h.length < cot) h.push(null); hang.push(h); }
  const o = (x) => (!x ? { text: '' } : { stack: [{ text: x.ten.replace(/ mỗi ngày$/, ''), fontSize: 9.6, color: M.chu2, lineHeight: 1 },
    { columnGap: 0, columns: [{ width: '*', text: [{ text: x.so, fontSize: gon > 1 ? 20 : 23, bold: true, color: M.chu }, { text: x.dv === '%' ? '%' : ' ' + dvNgan(x.dv), fontSize: 10, color: M.chu2 }], lineHeight: 1 }, x.dau ? { width: 12, text: x.dau, fontSize: 17, color: M.chu3, alignment: 'right', lineHeight: 1, margin: [0, 4, 0, 0] } : null].filter(Boolean) },
    x.moc ? { text: [{ text: chuPt(x.moc.pt), bold: true, color: mauLech(x.moc.pt, x.moc.nguoc, x.moc.trung) }, { text: ` so với ${x.moc.chu.replace(/ /g, '\u00a0')}`, color: M.chu2 }], fontSize: 9.6, lineHeight: 1.05 } : null,
    x.them ? { text: x.them, fontSize: 9.2, color: M.chu2, lineHeight: 1.05 } : null, x.phu ? { text: x.phu, fontSize: 9.2, color: M.chu2, lineHeight: 1.05 } : null, x.ghi ? { text: x.ghi, fontSize: NHO, color: M.chu3, lineHeight: 1.05 } : null].filter(Boolean) });
  const m = mocChinh(dh), tb = dh.moc?.tb7, mk = dh.moc?.[m], chu = laTuan(dh) ? `Mỗi số là trung bình một ngày. Tăng giảm so với tuần trước${mk?.tu ? ` (${ddmm(mk.tu)} – ${ddmm(mk.den)})` : ''}.` : `Tăng giảm so với ${tenMoc(dh, m).replace(/^T/, 't')}${tb?.tu && n0(dh.n) <= 1 ? `. 7 ngày trước là trung bình mỗi ngày từ ${ddmm(tb.tu)} đến ${ddmm(tb.den)}` : ''}.`;
  return { margin, unbreakable: true, stack: [{ table: { widths: Array(cot).fill('*'), body: hang.map((h) => h.map(o)) }, layout: { hLineWidth: (i) => (i === 0 || i === hang.length ? 0.9 : 0.6), hLineColor: () => '#AEB7C1', vLineWidth: (i) => (i === 0 || i === cot ? 0 : 0.6), vLineColor: () => '#CBD2D9', paddingLeft: (i) => (i ? 11 : 0), paddingRight: () => 7, paddingTop: () => (gon ? 5 : 6.5), paddingBottom: () => (gon ? 4 : 6) } }, { text: chu, fontSize: NHO, color: M.chu3, margin: [0, 3, 0, 0] }] };
}
function daiSo(ds, { co = 19, margin = [0, 0, 0, 0], ke: vien = true } = {}) {   // dải số ngang, ngăn bằng vạch đứng
  // ba hàng riêng (tên, số, so sánh) để các số luôn thẳng hàng dù tên dài ngắn khác nhau
  const w = R / ds.length - 14.5, haiD = ds.some((x) => ngat(x.ten, w, 9.2, false, 9).length > 1);
  const hang = [ds.map((x) => ({ text: haiD && ngat(x.ten, w, 9.2, false, 9).length < 2 ? '\n' + x.ten : x.ten, fontSize: 9.2, color: M.chu2, lineHeight: 1 })),
    ds.map((x) => ({ text: [{ text: x.so, fontSize: co, bold: true, color: M.chu }, { text: x.dv === '%' ? '%' : ' ' + dvNgan(x.dv), fontSize: 9.2, color: M.chu2 }], lineHeight: 1 })),
    ds.map((x) => (x.moc ? { text: [{ text: chuPt(x.moc.pt), bold: true, color: mauLech(x.moc.pt, x.moc.nguoc, x.moc.trung) }, { text: ' so với ' + x.moc.chu.replace(/ /g, '\u00a0'), color: M.chu2 }], fontSize: NHO, lineHeight: 1.05 } : { text: ' ', fontSize: NHO }))];
  const cung = [...new Set(ds.map((x) => x.moc?.ten).filter(Boolean))], ghi = ds.filter((x) => x.ghi).map((x) => `${x.so} ${dvNgan(x.dv)} ${x.ghi}`);
  return { margin, unbreakable: true, stack: [{ table: { widths: ds.map(() => '*'), body: hang }, layout: { hLineWidth: (i) => (vien && (i === 0 || i === 3) ? 0.8 : 0), hLineColor: () => '#AEB7C1', vLineWidth: (i, n) => (i === 0 || i === n.table.widths.length ? 0 : 0.6), vLineColor: () => '#CBD2D9', paddingLeft: (i) => (i ? 9 : 0), paddingRight: () => 6, paddingTop: (i) => (i === 0 ? 7 : 1.5), paddingBottom: (i) => (i === 2 ? 7 : 0) } },
    cung.length === 1 ? { text: `Tăng giảm so với ${cung[0] === 'trung bình cùng thứ' ? 'trung bình 4 tuần cùng thứ' : cung[0]}`, fontSize: NHO, color: M.chu3, margin: [0, 3, 0, 0] } : null, ...ghi.map((t) => ({ text: t, fontSize: NHO, color: M.chu2, margin: [0, 2, 0, 0] }))].filter(Boolean) };
}

/* ---------- bảng ---------- */
const BANG = { hLineWidth: (i, n) => (i === 0 ? 0 : i === 1 ? 0.9 : i === n.table.body.length ? 0.7 : 0.4), hLineColor: (i) => (i === 1 ? M.chu : '#DDE2E7'), vLineWidth: () => 0, paddingLeft: (i) => (i ? 4 : 0), paddingRight: (i, n) => (i === n.table.widths.length - 1 ? 0 : 4), paddingTop: () => 3.6, paddingBottom: () => 3.6 };
const COT = {   // ten, rộng, canh, hàm vẽ ô
  xep: ['Xếp loại', 62, 'left', (c) => ({ text: TEN_XEP[c.xep] || '—', bold: c.xep !== 'thuong', color: c.xep === 'tot' ? M.xanhDam : c.xep === 'bao_dong' ? M.doDam : M.chu2 })],
  dt: ['Doanh thu, triệu', 52, 'right', (c) => soCd(n0(c.dt) / 1e6)], dt_doi: ['Đội sale, triệu', 48, 'right', (c) => (n0(c.dt_doi) > 0 ? soCd(c.dt_doi / 1e6) : '—')], dt_onl: ['TikTok cửa hàng, triệu', 58, 'right', (c) => (n0(c.dt_onl) > 0 ? soCd(c.dt_onl / 1e6) : '—')], dt_diem: ['Cửa hàng và đội sale, triệu', 62, 'right', (c) => soCd((c.dt_diem ?? n0(c.dt) + n0(c.dt_doi)) / 1e6)], doi: ['Đội sale', 60, 'left', (c) => c.doi || '—'],
  dt_moc: ['Trung bình cùng thứ, triệu', 60, 'right', (c) => soCd(n0(c.dt_moc) / 1e6)], dt_truoc: ['Kỳ trước, triệu', 50, 'right', (c) => soCd(n0(c.dt_truoc) / 1e6)], dt_tb7: ['Trung bình 7 ngày, triệu', 60, 'right', (c) => soCd(n0(c.dt_tb7) / 1e6)], dt_t11: ['Trung bình tháng 11, triệu', 62, 'right', (c) => soCd(n0(c.dt_t11) / 1e6)],
  lech: ['Chênh lệch, triệu', 54, 'right', (c) => ({ text: dauSo(n0(c.dt) - n0(c.dt_moc), (v) => soCd(v / 1e6)), color: mauLech(c.dt - c.dt_moc), bold: true })],
  lech_pt: ['So với trung bình', 58, 'center', (c) => { const v = ptLech(c.dt, c.dt_moc); return { text: chuPt(v), color: mauLech(v), bold: true }; }],
  don: ['Đơn', 32, 'center', (c) => so(c.don)], sl: ['Sản phẩm', 42, 'center', (c) => so(c.sl)], gtd: ['Nghìn mỗi đơn', 48, 'right', (c) => so(n0(c.gtd) / 1e3)], spd: ['Sản phẩm mỗi đơn', 50, 'center', (c) => soCd(c.spd, 2)],
  gio: ['Giờ công', 40, 'center', (c) => soCd(c.gio)], gio_moc: ['Giờ công trung bình', 50, 'center', (c) => soCd(c.gio_moc)], gio_xua: ['Giờ công trước đây', 50, 'center', (c) => soCd(c.gio_xua)],
  gio_lech: ['Giờ công chênh lệch', 50, 'center', (c) => ({ text: dauSo(c.gio_lech, (v) => soCd(v)), color: mauLech(c.gio_lech, true), bold: true })],
  nv: ['Người', 34, 'center', (c) => so(c.nv)], nv_moc: ['Người, trung bình', 48, 'center', (c) => so(c.nv_moc, 1)], dt_gio: ['Nghìn mỗi giờ công', 54, 'right', (c) => so(n0(c.dt_gio) / 1e3)], dt_gio_moc: ['Nghìn mỗi giờ công, trung bình', 62, 'right', (c) => so(n0(c.dt_gio_moc) / 1e3)],
  bh_pt: ['Mũ bảo hiểm', 44, 'center', (c) => so(c.bh_pt) + '%'], sale_pt: ['Doanh thu sale', 46, 'center', (c) => so(c.sale_pt) + '%'], sale_sl_pt: ['Sản phẩm sale', 48, 'center', (c) => so(c.sale_sl_pt) + '%'],
  het: ['Mã hết hàng', 42, 'center', (c) => so(c.het)], phien: ['Lượt khách', 40, 'center', (c) => so(c.phien)], mua: ['Khách mua', 40, 'center', (c) => so(c.mua)],
  dt_gio_ca: ['Tính cả TikTok, nghìn', 56, 'right', (c) => so(n0(c.dt_gio_ca) / 1e3)], dt_gio_ca_moc: ['Tính cả TikTok, trung bình', 58, 'right', (c) => so(n0(c.dt_gio_ca_moc) / 1e3)],
  ly_do: ['Lý do chính', '*', 'left', (c) => ({ text: (c.ly_do || []).map((x) => x?.chu).find(Boolean) || '—', fontSize: NHO, color: M.chu2 })],
  sp14: ['14 ngày', 58, 'left', (c) => vet(c.sp14)],
};
function vet(ds, w = 54, h = 12) {   // đường nhỏ 14 ngày (canvas nhẹ hơn svg)
  const a = (ds || []).map(n0); if (a.length < 3) return '—'; const mx = Math.max(...a, 1);
  const p = a.map((v, i) => ({ x: (i * (w - 4)) / (a.length - 1), y: h - 1 - (v / mx) * (h - 3) }));
  return { canvas: [{ type: 'polyline', lineWidth: 1, lineColor: M.teal, points: p }, { type: 'ellipse', x: p[p.length - 1].x, y: p[p.length - 1].y, r1: 1.8, r2: 1.8, color: M.hong }], margin: [0, 1, 0, 0] };
}
const dauBang = (cot) => cot.map(([t, , a]) => ({ text: t, fontSize: NHO, bold: true, color: M.chu2, alignment: a, lineHeight: 1 }));
function bangKhung(cot, dong, { co = 9.7, margin = [0, 0, 0, 0] } = {}) {
  const o = (v, a) => (v && typeof v === 'object' ? { alignment: a, ...v } : { text: v == null || v === '' ? '—' : String(v), alignment: a });
  return { margin, fontSize: co, color: M.chu, lineHeight: 1.02, table: { headerRows: 1, dontBreakRows: true, keepWithHeaderRows: 2, widths: cot.map((c) => c[1]), body: [dauBang(cot), ...dong.map((r) => r.map((v, i) => o(v, cot[i][2])))] }, layout: BANG };
}
export function dongBangCh(goi, k) {
  const ch = goiDh(goi).ch || [];
  if (k.ds.length) return k.ds.map((m) => ch.find((c) => c.ma === m)).filter(Boolean);
  return ch.slice(0, k.n);
}
const COT_MAC = { ch: ['xep', 'dt', 'lech_pt', 'gio', 'dt_gio', 'sp14'], ch_xep: ['xep', 'dt', 'lech_pt', 'ly_do'] };   // hiện nhóm và lý do, không xếp hạng theo điểm
export const cotBangCh = (k) => (k.cot.length ? k.cot : COT_MAC[k.loai] || COT_MAC.ch);
// Báo cáo không nêu tên nhân viên: bảng nhân sự chỉ có số người và giờ công của từng cửa hàng (tên và ảnh xem ở trang Nhân sự và giờ công, theo quyền)
export function bangNs(goi, k) {
  const ch = goiDh(goi).ch || [], ds = (k.ds.length ? k.ds.map((m) => ch.find((c) => c.ma === m)).filter(Boolean) : [...ch].sort((a, b) => n0(b.gio) - n0(a.gio))).slice(0, Math.max(k.n, k.ds.length));
  return { cot: [['Cửa hàng', 't'], ['Người', 'g'], ['Trong đó đội sale', 'g'], ['Giờ công', 'g'], ['Giờ chờ duyệt', 'g'], ['Giờ mỗi người', 'g']], dong: ds.map((c) => [tenGon(c.ten), so(c.nv, Number.isInteger(n0(c.nv)) ? 0 : 1), n0(c.nv_doi) > 0 ? so(c.nv_doi, Number.isInteger(n0(c.nv_doi)) ? 0 : 1) : '—', soCd(c.gio), n0(c.gio_cho) > 0 ? soCd(c.gio_cho) : '—', n0(c.nv) > 0 ? soCd(c.gio / c.nv) : '—']) };
}
// bảng từng ngày của tuần, dòng cuối là trung bình mỗi ngày
export function bangNgay(goi) {
  const t = dsTuan(goi); if (!t) return null;
  const dh = goiDh(goi), tr = (v) => soCd(n0(v) / 1e6), coT = t.ngay.some((x) => x.truoc != null), coCa = t.ngay.some((x) => coSo(x.dt_gio_ca) && n0(x.dt_onl) > 0), don = (x) => n0(x.don) + n0(x.don_doi);
  const cot = [['Ngày', 't'], ['Cửa hàng, triệu', 'p'], ...(t.doi ? [['Đội sale, triệu', 'p'], ['Cộng, triệu', 'p']] : []), ...(coT ? [['So với tuần trước', 'g']] : []), ['Số đơn', 'g'], ['Giờ công', 'g'], ['Nghìn mỗi giờ công', 'p'], ...(coCa ? [['Tính cả TikTok', 'p']] : [])];
  const dong = (ten, x, p) => [ten, tr(x.dt), ...(t.doi ? [tr(x.dt_doi), { b: tr(x.tong) }] : []), ...(coT ? [{ pt: p }] : []), so(don(x)), so(x.gio), so(n0(x.dt_gio) / 1e3), ...(coCa ? [so(n0(x.dt_gio_ca) / 1e3)] : [])];
  const tb = dh.tb || {}, tT = dh.moc?.truoc, tongTb = coSo(tb.dt_diem) ? tb.dt_diem : n0(tb.dt) + n0(tb.dt_doi);
  return { cot, dong: t.ngay.map((x) => dong(`${thuCua(x.ngay)} ${ddmm(x.ngay)}`.replace(/ /g, '\u00a0'), x, ptLech(x.tong, x.truoc))), cuoi: dong('Trung\u00a0bình\u00a0/\u00a0ngày', { ...tb, tong: tongTb }, tT ? ptLech(tongTb, coSo(tT.dt_diem) ? tT.dt_diem : n0(tT.dt) + n0(tT.dt_doi)) : null) };
}
// '218,9 (trước 177,6)' → số trên, số trước đây nằm dòng dưới, cột hẹp không bị ngắt giữa chừng
export const tachTruoc = (v) => { const m = typeof v === 'string' && /^(.+?)\s*\((trước[^()]*)\)$/.exec(v); return m ? [m[1], m[2]] : null; };
const oRieng = (v) => { if (typeof v === 'number') return so(v, Number.isInteger(v) ? 0 : 1); const m = tachTruoc(v); return m ? { text: [...chay(m[0]), { text: '\n' + m[1], fontSize: NHO, color: M.chu3 }] } : { text: chay(v) }; };
function khoiBang(goi, k, rong = R, tran = 74) {   // tran = bề rộng tối đa một tiêu đề cột đòi hỏi trước khi xuống dòng
  const tieu = k.tieu ? { text: k.tieu, fontSize: 11, bold: true, color: M.chu, margin: [0, 0, 0, 5], lineHeight: 1.05 } : null;
  let b;
  if (k.k === 'bang_rieng') {
    const laSo = k.cot.map((_, i) => k.dong.every((r) => typeof r[i] === 'number' || /^(?:tăng |giảm |thêm |bớt )?[−+-]?[\d.,]+\s*(%|triệu|tỷ|nghìn|giờ|đơn|tr)?$|^—$/.test((tachTruoc(r[i])?.[0] || String(r[i])).replace(/\*\*/g, ''))));
    const cot = k.cot.map((t, i) => [t, i === 0 ? '*' : 'auto', i === 0 || !laSo[i] ? 'left' : 'right']);
    b = bangKhung(cot, k.dong.map((r) => r.map(oRieng)));
    // mỗi cột đủ chỗ cho nội dung dài nhất, phần còn dư chia đều; thiếu chỗ thì cột đầu xuống dòng, tổng không bao giờ vượt lề
    const can = k.cot.map((t, i) => Math.max(...String(t).split(' ').map((z) => rongChu(z, NHO, true)), Math.min(rongChu(t, NHO, true), tran), ...k.dong.flatMap((r) => (typeof r[i] === 'number' ? [so(r[i], 1)] : tachTruoc(r[i]) || [String(r[i])]).map((z) => rongChu(z.replace(/\*\*/g, ''), 9.7, /\*\*/.test(z))))) * 1.02 + 3);
    const cho = rong - 8 * (k.cot.length - 1), tong = can.reduce((s, x) => s + x, 0), du = cho - tong;
    if (du < 0 && tran > 58) return khoiBang(goi, k, rong, 58);   // nhiều cột: cho tiêu đề cột xuống dòng trước, giữ chỗ cho cột tên
    if (laSo.every((x, i) => i === 0 || x)) {
      if (du >= 0) b.table.widths = can.map((x) => x + du / k.cot.length);
      else { const c0 = Math.max(84, Math.min(can[0], cho - (tong - can[0]))), k1 = Math.min(1, (cho - c0) / (tong - can[0])); b.table.widths = can.map((x, i) => (i === 0 ? c0 : x * k1)); }
    } else { const soC = laSo.reduce((s, x, i) => s + (i && x ? Math.min(74, can[i]) : 0), 0), nC = laSo.filter((x, i) => i && !x).length, c0 = Math.min(190, can[0], Math.max(84, (cho - soC) / (nC + 1))); b.table.widths = can.map((x, i) => (i === 0 ? c0 : laSo[i] ? Math.min(74, x) : '*')); }
    b._rong = tong + 8 * (k.cot.length - 1); b._so = laSo.every((x, i) => i === 0 || x);
    return { tieu, b, phu: k.nguon ? { text: 'Nguồn: ' + k.nguon, fontSize: NHO, color: M.chu3, margin: [0, 4, 0, 0] } : null };
  }
  if (k.loai === 'ch' || k.loai === 'ch_xep') {
    const cot = cotBangCh(k).map((c) => COT[c]).filter(Boolean), ds = dongBangCh(goi, k);
    b = bangKhung([['Cửa hàng', '*', 'left'], ...cot], ds.map((c) => [tenGon(c.ten), ...cot.map((x) => x[3](c))]));
    if (cot.some((x) => x[1] === '*')) b.table.widths = [118, ...cot.map((x) => x[1])];
  } else if (k.loai === 'sp_chinh' || k.loai === 'sp_sale') {
    const ds = layTop(goi, k.loai === 'sp_sale' ? 'sale' : 'chinh').slice(0, k.n);
    b = bangKhung([['Sản phẩm', '*', 'left'], ['Số lượng', 50, 'center'], ['Doanh thu, triệu', 62, 'right'], ['Giá bán bình quân, nghìn', 78, 'right'], ...(ds.some((x) => x.so_ch) ? [['Cửa hàng bán', 56, 'center']] : [])], ds.map((x) => [{ text: [x.ten && x.ten !== x.ma ? x.ten + '  ' : '', { text: x.ma, color: M.chu2 }] }, so(x.sl), soCd(x.dt / 1e6), so(n0(x.gia) / 1e3), ...(ds.some((q) => q.so_ch) ? [so(x.so_ch)] : [])]));
  } else if (k.loai === 'ngay') {
    const x = bangNgay(goi), canh = { t: 'left', g: 'center', p: 'right' }, o = (v) => (v?.b ? { text: v.b, bold: true } : v && typeof v === 'object' && 'pt' in v ? { text: chuPt(v.pt), color: mauLech(v.pt), bold: true } : v);
    b = bangKhung(x.cot.map(([t, a], i) => [t, i === 0 ? '*' : /^Giờ công|Số đơn|Cộng/.test(t) ? 39 : /^Cửa hàng/.test(t) ? 49 : t === 'So với tuần trước' ? 50 : 45, canh[a]]), [...x.dong, x.cuoi].map((r) => r.map(o)));
    const cu = b.table.body[b.table.body.length - 1]; b.table.body[b.table.body.length - 1] = cu.map((v) => ({ ...v, bold: true, fillColor: '#F1F4F6' }));
  } else {
    const x = bangNs(goi, k);
    b = bangKhung(x.cot.map(([t, a], i) => [t, i === 0 ? '*' : 66, a === 't' ? 'left' : 'center']), x.dong);
  }
  return { tieu, b, phu: null };
}

// bảng số hẹp đứng cạnh lời văn liền kề: số không nằm xa tên dòng, đỡ khoảng trống. truoc / sau = các đoạn văn liền trước / liền sau; trả { hang, sau: số đoạn sau đã dùng }
function bangLoi(goi, k, truoc, sau) {
  if (k.dong.length < 4) return null;
  let w = 0, rL = 0, tran = 0;
  for (tran of [74, 58]) { const nhap = khoiBang(goi, k, R, tran).b; if (!nhap._so) return null; w = Math.max(tran === 74 ? 240 : 220, Math.ceil(nhap._rong) + 6); rL = R - w - 20; if (rL >= 172) break; }
  if (rL < 172) return null;
  const { tieu, b, phu } = khoiBang(goi, k, w, tran), d = 9.7 * 1.265 * 1.02, d2 = NHO * 1.265 * 1.02;
  const hB = (k.tieu ? caoChu(k.tieu, w, 11, 1.05, true) + 5 : 0) + 7.2 + d2 * Math.max(...k.cot.map((t, i) => dongChu(t, b.table.widths[i], NHO, true))) + k.dong.reduce((s, r) => s + 7.2 + d + (r.some(tachTruoc) ? d2 : 0), 0) + (phu ? caoChu(phu.text, w, NHO, 1.1) + 4 : 0);
  const cao = (ds) => ds.reduce((s, l) => s + caoChu(l.chu, rL) + 7, 0);
  let n = sau.length; while (n > 0 && cao([...truoc, ...sau.slice(0, n)]) > hB + 36) n--;
  const loi = [...truoc, ...sau.slice(0, n)], h = cao(loi); if (!loi.length || h > hB + 36 || h < hB * 0.4) return null;
  return { sau: n, hang: { unbreakable: true, columnGap: 20, margin: [0, 0, 0, KC], columns: [{ width: w, stack: [tieu, b, phu].filter(Boolean) }, { width: rL, stack: loi.map((l, i) => vanBan(l.chu, { margin: [0, i ? 7 : 0, 0, 0] })) }] } };
}

/* ---------- từng khối của phần thân ---------- */
const KC = 13;   // khoảng cách giữa các khối
const HEP2 = new Set(['dt_gio_ngay', 'gio_trong_ngay', 'nguoi_theo_gio', 'top_chinh', 'top_sale', 'khach_ly_do']);   // hai hình liền nhau đặt được cạnh nhau
const tieuHinh = (k, goi, r = R) => ({ stack: [{ text: tieuBd(k, goi), fontSize: 11, bold: true, color: M.chu, lineHeight: 1.05, margin: [0, 0, Math.max(0, r - canDong(tieuBd(k, goi), r, 11)), 0] }, k.chu ? { text: chay(k.chu), fontSize: 9.8, color: M.chu2, lineHeight: 1.1, margin: [0, 3, r > 400 ? 24 : 0, 0] } : null].filter(Boolean) });

function khoiHinh(k, goi, st) {
  const s = veH(st, k.loai, goi, { rong: R, co: CO, ts: k.ts, cao: ['nguoi_theo_gio', 'gio_trong_ngay', 'dt_gio_ngay', 'vi_sao_cau'].includes(k.loai) ? 172 : undefined }); return s && { unbreakable: true, margin: [0, 0, 0, KC], stack: [{ ...tieuHinh(k, goi), margin: [0, 0, 0, 6] }, hinh(s)] };
}
function haiHinh(a, b, goi, st) {   // hai hình hẹp liền nhau
  const w = (R - 20) / 2, cao = st.h.length, x = [a, b].map((k) => veH(st, k.loai, goi, { rong: w, co: CO, ts: { n: 5, ...k.ts } })); if (x.some((s) => !s)) { st.h.length = cao; return null; }
  return { unbreakable: true, columnGap: 20, margin: [0, 0, 0, KC], columns: [a, b].map((k, i) => ({ width: w, stack: [{ ...tieuHinh(k, goi, w), margin: [0, 0, 0, 5] }, hinh(x[i])] })), _hai: 1 };
}
// hình nửa trang + lời đi cặp; trai = hình nằm bên trái
function capHinhLoi(k, loi, goi, trai, st) {
  const rH = 296, rL = R - rH - 19;
  const s = veH(st, k.loai, goi, { rong: rH, co: CO, ts: k.ts }, 1.45, 138); if (!s) return null;
  const a = { width: rH, stack: [{ ...tieuHinh({ ...k, chu: '' }, goi, rH), margin: [0, 0, 0, 5] }, hinh(s), k.chu ? { text: chay(k.chu), fontSize: 9.6, color: M.chu2, lineHeight: 1.08, margin: [0, 4, 0, 0] } : null].filter(Boolean) };
  const b = { width: rL, stack: loi.map((l, i) => (l.k === 'van' ? vanBan(l.chu, { margin: [0, i ? 6 : 0, 0, 0] }) : khoiNhan(l, true))) };
  return { columns: trai ? [a, b] : [b, a], columnGap: 19, unbreakable: true, margin: [0, 0, 0, KC], _loi: loi.reduce((h, l) => h + (l.k === 'van' ? caoChu(l.chu, rL) + 6 : caoChu(l.chu, rL - 14, 11, 1.08) + 24), 0) };
}
const MAU_MUC = { tot: [M.xanhDam, 'Điểm sáng'], xau: [M.doDam, 'Điểm cần chú ý'], thuong: [M.chu, 'Điểm chính'] };
function khoiNhan(k, hepL) {
  const [m, ten] = MAU_MUC[k.muc] || MAU_MUC.thuong;
  return { unbreakable: true, margin: hepL ? [0, 8, 0, 0] : [0, 2, 0, KC + 2], table: { widths: ['*'], body: [[{ stack: [{ text: ten, fontSize: 9.2, bold: true, color: m, margin: [0, 0, 0, 2] }, { text: chay(k.chu), italics: true, fontSize: hepL ? 11 : 13, lineHeight: 1.08, color: M.chu, margin: [0, 0, hepL ? 0 : Math.max(0, R - 14 - canDong(k.chu.replace(/\*\*/g, ''), R - 24, 13.2, false) - 6), 0] }] }]] },
    layout: { hLineWidth: () => 0, vLineWidth: (i) => (i === 0 ? 3 : 0), vLineColor: () => m, paddingLeft: () => 11, paddingRight: () => 0, paddingTop: () => 1, paddingBottom: () => 1 } };
}
const khoiY = (ds) => ds.map((y, i) => hai(nhanLoai(y.loai, y.tin, { margin: [0, 5, 0, 0] }), [ke(R - 98, 0.5, '#DDE2E7', [0, 0, 0, 5]), vanBan(y.chu), y.kiem ? { text: [{ text: 'Cách kiểm chứng: ', bold: true }, y.kiem], fontSize: 9.2, color: M.chu2, lineHeight: 1.08, margin: [0, 3, 0, 0] } : null], { wa: 84, k: 14, margin: [0, 0, 0, i === ds.length - 1 ? KC : 6] }));
function khoiGia(k) {
  const cot = (t, ds) => (ds.length ? { width: '*', stack: [{ text: t, fontSize: 9, bold: true, color: M.vangDam, margin: [0, 0, 0, 2] }, ...ds.map((x) => ({ columnGap: 0, columns: [{ width: 9, text: '–', color: M.chu3 }, { width: '*', text: chay(x) }], fontSize: 9.4, lineHeight: 1.08, margin: [0, 1.5, 0, 1.5] }))] } : null);
  const c2 = [cot('Số liệu ủng hộ', k.ung_ho), cot('Số liệu chưa ủng hộ', k.phan_bac)].filter(Boolean);
  return { unbreakable: true, margin: [0, 2, 0, KC], table: { widths: [LE - 10, '*'], body: [[{ stack: [nhanLoai('gia_thuyet'), { text: 'Chưa phải kết luận, cần kiểm chứng', fontSize: NHO, color: M.chu2, lineHeight: 1.05, margin: [0, 3, 0, 0] }] },
    { stack: [{ text: chay(k.chu), fontSize: 10.8, italics: true, lineHeight: 1.1 }, c2.length ? { columns: c2, columnGap: 14, margin: [0, 7, 0, 0] } : null, k.kiem ? { text: [{ text: 'Cách kiểm chứng: ', bold: true }, ...chay(k.kiem)], fontSize: 9.4, lineHeight: 1.08, margin: [0, 7, 0, 0] } : null].filter(Boolean) }]] },
    layout: { fillColor: () => '#FBF7EC', hLineWidth: () => 0.9, vLineWidth: (i, n) => (i === 0 || i === n.table.widths.length ? 0.9 : 0), hLineColor: () => M.vang, vLineColor: () => M.vang, hLineStyle: () => ({ dash: { length: 3.5, space: 2.5 } }), vLineStyle: () => ({ dash: { length: 3.5, space: 2.5 } }), paddingLeft: () => 11, paddingRight: () => 11, paddingTop: () => 10, paddingBottom: () => 10 } };
}
function khoiHoSo(k, goi, st) {
  const c = timCh(goi, k.ma); const p = ptLech(c.dt, c.dt_moc);
  const pg = coSo(c.dt_gio_moc) ? ptLech(c.dt_gio, c.dt_gio_moc) : null, coTt = n0(c.dt_onl) >= 1e6 && coSo(c.dt_gio_ca), pc = coTt && coSo(c.dt_gio_ca_moc) ? ptLech(c.dt_gio_ca, c.dt_gio_ca_moc) : null;
  const dong = [['Doanh thu cửa hàng', tien(c.dt), p == null ? '' : chuPt(p), mauLech(p)], n0(c.dt_doi) > 0 ? [coTt ? 'Đội sale' : 'Đội sale tại cửa hàng', tien(c.dt_doi), '', M.chu2] : null, ['Giờ công', soCd(c.gio) + ' giờ', coSo(c.gio_lech) && Math.abs(c.gio_lech) >= 1 ? dauSo(c.gio_lech, (v) => so(v)) + ' giờ' : '', mauLech(c.gio_lech, true)], ['Mỗi giờ công', tien(c.dt_gio), pg == null ? '' : chuPt(pg), mauLech(pg)], coTt ? ['Tính cả TikTok', tien(c.dt_gio_ca), pc == null ? '' : chuPt(pc), mauLech(pc)] : null].filter(Boolean);
  // tên + dải số một hàng, bên dưới là lời đánh giá cạnh hình 14 ngày: thấp hơn cách xếp cột lề nên ít để trống giấy
  const rH = 300, rL = R - rH - 18, hL = k.chu ? caoChu(k.chu, rL) : 0, s = veH(st, 'ns_ch', goi, { rong: k.chu ? rH : R, co: CO, ts: { ma_ch: k.ma }, cao: Array.isArray(c.gio14) ? Math.max(172, Math.min(215, hL)) : 128 }, 1.2, 148);
  const mx = c.xep === 'tot' ? M.xanhDam : c.xep === 'bao_dong' ? M.doDam : M.chu2;
  const o = ([a, b, l, m]) => ({ stack: [{ text: a, fontSize: NHO, color: M.chu2, lineHeight: 1 }, { text: [{ text: b, bold: true, fontSize: dong.length > 4 ? 10.6 : 11.6 }, l ? { text: '  ' + l, fontSize: dong.length > 4 ? 9 : 9.4, bold: true, color: m } : ''], lineHeight: 1.05, margin: [0, 1, 0, 0] }] });
  return { unbreakable: true, margin: [0, 2, 0, KC], stack: [ke(R, 0.9, '#AEB7C1', [0, 0, 0, 6]), { text: [{ text: tenGon(c.ten), fontSize: 12.5, bold: true }, c.xep ? { text: '    Xếp loại: ' + TEN_XEP[c.xep].toLowerCase(), fontSize: 9.6, bold: true, color: mx } : ''], lineHeight: 1.02, margin: [0, 0, 0, 5] },
    { table: { widths: dong.map(() => '*'), body: [dong.map(o)] }, layout: { hLineWidth: () => 0, vLineWidth: (i, n) => (i === 0 || i === n.table.widths.length ? 0 : 0.6), vLineColor: () => '#CBD2D9', paddingLeft: (i) => (i ? 9 : 0), paddingRight: () => 5, paddingTop: () => 1, paddingBottom: () => 1 }, margin: [0, 0, 0, 9] },
    k.chu && s ? { columnGap: 18, columns: [{ width: rL, ...vanBan(k.chu) }, { width: rH, ...hinh(s) }] } : k.chu ? vanBan(k.chu) : s ? hinh(s) : null].filter(Boolean), _loi: k.chu ? hL + 58 : null };
}

// ghép các khối của một phần thành các hàng; trả mảng hàng (hàng đầu được dán với tiêu đề)
function hangCuaPhan(ds, goi, st) {
  const ra = [];
  for (let i = 0; i < ds.length; i++) {
    const k = ds[i], iB = k.k === 'bang_rieng' ? i : k.k === 'van' && ds[i + 1]?.k === 'bang_rieng' ? i + 1 : -1;
    if (iB >= 0) {
      const sau = []; for (let j = iB + 1; j < ds.length && sau.length < 2 && ds[j].k === 'van'; j++) sau.push(ds[j]);
      const c = bangLoi(goi, ds[iB], iB > i ? [k] : [], sau);
      if (c) { const so = st.doi++; if (!st.tach.has(so)) { c.hang._doi = so; ra.push(c.hang); i = iB + c.sau; continue; } }
    }
    if (k.k === 'bd' && hepDuoc(k.loai)) {
      // hình hẹp + 1–2 đoạn lời kế tiếp đủ ngắn → đặt cạnh nhau, đổi bên cho mỗi lần
      const loi = []; let h = 0;
      for (let j = i + 1; j < ds.length && loi.length < 2; j++) { const l = ds[j]; if (l.k !== 'van' && l.k !== 'nhan') break; const c = l.k === 'van' ? caoChu(l.chu, 192) + 6 : caoChu(l.chu, 178, 11, 1.08) + 24; if (h + c > 250) break; h += c; loi.push(l); }
      if (h > 62) { const c = capHinhLoi(k, loi, goi, st.trai, st); if (c) { st.trai = !st.trai; ra.push(c); i += loi.length; continue; } }
      if (ds[i + 1]?.k === 'bd' && HEP2.has(k.loai) && HEP2.has(ds[i + 1].loai)) { const c = haiHinh(k, ds[i + 1], goi, st); if (c) { ra.push(c); i++; continue; } }
    }
    switch (k.k) {
      case 'van': k.chu.split(/\n{1,}/).filter((x) => x.trim()).forEach((d) => ra.push({ stack: [vanBan(d)], margin: [0, 0, 4, 7], unbreakable: caoChu(d, R - 4) < 90 })); if (ra.length) ra[ra.length - 1].margin = [0, 0, 4, KC - 2]; break;
      case 'y': ra.push(...khoiY(k.ds)); break;
      case 'so': { const o = k.ds.map((x) => oSo(goi, x)).filter(Boolean); if (o.length) ra.push(daiSo(o, { co: 17, margin: [0, 0, 0, KC] })); break; }
      case 'bd': { const h = khoiHinh(k, goi, st); if (h) { if (k.tu_chen) h._chen = 1; ra.push(h); } break; }
      case 'bang': case 'bang_rieng': {
        const { tieu, b, phu } = khoiBang(goi, k), n = b.table.body.length;
        ra.push({ stack: [tieu, b, phu].filter(Boolean), margin: [0, 0, 0, KC], unbreakable: n < 18 });
        break;
      }
      case 'ho_so': ra.push(khoiHoSo(k, goi, st)); break;
      case 'gia_thuyet': ra.push(khoiGia(k)); break;
      case 'nhan': ra.push(khoiNhan(k)); break;
      default:
    }
  }
  return ra;
}
const tieuPhan = (t, mau) => ({ stack: [{ canvas: [{ type: 'rect', x: 0, y: 0, w: R, h: 0.8, color: M.chu }, { type: 'rect', x: 0, y: 0, w: LE, h: 3, color: mau }] }, { text: t, fontSize: 15.5, bold: true, lineHeight: 1.02, color: M.chu, margin: [0, 8, R - canDong(t, R - 30, 15.5), 9] }], margin: [0, 9, 0, 0] });
const phan = (t, hang, mau) => (hang.length ? [{ unbreakable: true, stack: [tieuPhan(t, mau), hang[0]], ...(hang[0]._doi != null ? { _doi: hang[0]._doi } : {}) }, ...hang.slice(1)] : []);

/* ---------- trang đầu ---------- */
// hình chủ đạo: AI chỉ định (hinh_chinh) hoặc hình hợp với kiểu báo cáo mà phần thân chưa dùng
const UU_TIEN = { chuyen_de: ['quay_doi', 'dt_ngay', 'vi_sao_cau', 'dt_gio_ngay'], canh_bao: ['lech_ch', 'dt_gio_ngay', 'dt_ngay'], co_hoi: ['lech_ch', 'dt_ngay', 'gio_trong_ngay'], doi_chieu: ['vi_sao_cau', 'co_cau', 'dt_ngay'], tuan: ['tuan_ngay', 'quay_doi', 'dt_ngay'], diem_tin: ['vi_sao_cau', 'gio_trong_ngay', 'dt_ngay'] };
const CAN_RONG = new Set(['ma_tran', 'nhom_ch', 'co_cau', 'gio_hai_cach', 'doi_nhom']);   // cần trọn bề ngang, không đứng cạnh kết luận được
export function hinhChinh(bc, goi) {
  const daCo = new Set(bc.phan.flatMap((p) => p.khoi).filter((k) => k.k === 'bd').map((k) => k.loai));
  const h = bc.hinh_chinh; if (h && !daCo.has(h.loai)) return { k: 'bd', ...h };
  const l = [...UU_TIEN[bc.kieu_bc], 'dt_ngay', 'dt_gio_ngay', 'gio_trong_ngay'].find((x) => !daCo.has(x) && coDuLieu(x, goi, {}));
  return l ? { k: 'bd', loai: l, tieu: '', chu: '', ts: {} } : null;
}
const thuongHieu = (tt, dh, kieu, gio) => ({ columns: [{ width: '*', stack: [{ text: 'Nón Sơn', bold: true, fontSize: 13, color: M.hong, lineHeight: 1 }, { text: [`Phân tích khu vực ${dh.ten_kv || tt.ten_kv || ''}`, gio ? { text: '     ' + gio, fontSize: NHO, color: M.chu3 } : ''], fontSize: 9.6, color: M.chu2, margin: [0, 2, 0, 0] }] },
  { width: 'auto', stack: [{ text: TEN_KIEU[kieu], fontSize: 10.4, bold: true, alignment: 'right', color: MAU_KIEU[kieu], margin: [0, 2.4, 0, 0] }, { text: kyChu(dh.tu, dh.den), fontSize: 9.6, alignment: 'right', color: M.chu2, margin: [0, 2, 0, 0] }] }] });
const coTieu = (t, r) => { for (const c of [25, 23, 21, 19.5]) if (ngat(t, r, c, true, 99).length <= 2) return c; return 18; };
// ý tóm tắt: ô vuông đặc = có căn cứ, ô rỗng = giả thuyết (chú thích chỉ hiện khi có giả thuyết)
const oVuong = (gia, y = 3.4) => (gia ? { type: 'rect', x: 0.6, y: y + 0.6, w: 5.8, h: 5.8, lineWidth: 1.2, lineColor: M.vangDam } : { type: 'rect', x: 0, y, w: 7, h: 7, color: M.teal });
function tomTat(ds, c, ten = 'Kết luận chính') {
  if (!ds.length) return null; const coGia = ds.some((y) => y.loai === 'gia_thuyet');
  return { unbreakable: true, margin: [0, 0, 0, 12], stack: [coGia ? { margin: [0, 0, 0, 5], columnGap: 4, columns: [{ width: '*', text: ten, fontSize: 11, bold: true }, { width: 8, canvas: [oVuong(false)] }, { width: 'auto', text: 'có căn cứ', fontSize: NHO, color: M.chu2, margin: [0, 1, 8, 0] }, { width: 8, canvas: [oVuong(true)] }, { width: 'auto', text: 'giả thuyết, cần kiểm chứng', fontSize: NHO, color: M.chu2, margin: [0, 1, 0, 0] }] } : { text: ten, fontSize: 11, bold: true, margin: [0, 0, 0, 5] },
    ...ds.map((y, i) => ({ columnGap: 7, margin: [0, 0, 0, i === ds.length - 1 ? 0 : 4.5], columns: [{ width: 8, canvas: [oVuong(y.loai === 'gia_thuyet')] }, { width: '*', ...vanBan(y.chu, { fontSize: c, lineHeight: 1.12 }) }] }))] };
}
// ba việc ưu tiên: đọc là biết ai làm gì, hạn nào; lý do và cách đo nằm ở phần Việc đề xuất cuối báo cáo
function viecDau(ds, goi, mau, c) {
  if (!ds.length) return null; const x = ds.slice(0, 3), con = ds.length - x.length;
  return { unbreakable: true, table: { widths: [15, '*', 116], body: [[{ colSpan: 3, columns: [{ width: '*', text: x.length === 1 ? 'Việc cần làm trước' : `${['', '', 'Hai', 'Ba'][x.length]} việc cần làm trước`, fontSize: 11, bold: true, color: mau }, { width: 'auto', text: con > 0 ? `Còn ${so(con)} việc, lý do và cách đo ở cuối báo cáo` : 'Lý do và cách đo ở cuối báo cáo', fontSize: NHO, color: M.chu2, margin: [0, 1.6, 0, 0] }] }, {}, {}],
    ...x.map((v, i) => [{ text: String(i + 1), fontSize: 14, bold: true, color: mau, lineHeight: 0.95 }, { text: chay(v.viec), fontSize: c, bold: true, lineHeight: 1.1 }, { text: [{ text: v.ai, bold: true }, v.han ? { text: `\nHạn ${ddmm(v.han)}`, color: M.chu2 } : ''], fontSize: 9.4, lineHeight: 1.08, margin: [0, 0.6, 0, 0] }])] },
    layout: { fillColor: () => '#F3F6F7', hLineWidth: (i) => (i === 0 ? 1.6 : i === 1 || i === x.length + 1 ? 0 : 0.5), hLineColor: (i) => (i === 0 ? mau : '#CBD2D9'), vLineWidth: () => 0, paddingLeft: () => 9, paddingRight: () => 5, paddingTop: (i) => (i ? 5 : 7), paddingBottom: (i) => (i === x.length ? 8 : i ? 5 : 2) } };
}
// gon = mức rút gọn khi trang đầu quá đầy: 1 hình đứng cạnh kết luận, 2–4 bớt còn 4, 3, 2 ý (ý dư chuyển sang đầu trang 2) và chữ nhỏ hơn một chút, 5 bỏ hình chủ đạo
const SO_Y = [5, 5, 4, 3, 2, 5];
function trangDau(bc, goi, tt, st, gon = 0) {
  const dh = goiDh(goi), kieu = bc.kieu_bc, mau = MAU_KIEU[kieu], h0 = gon > 4 ? null : hinhChinh(bc, goi), h = gon && h0 && CAN_RONG.has(h0.loai) ? hinhChinh({ ...bc, hinh_chinh: null, phan: [...bc.phan, { khoi: [h0] }] }, goi) : h0, soD = soTrangDau(goi, bc, 6), c = coTieu(bc.tieu_de, R), cT = gon > 1 ? 10.1 : TH;
  const truoc = kieu === 'canh_bao' || kieu === 'co_hoi', y = bc.tom_tat.slice(0, SO_Y[gon]);   // cảnh báo, cơ hội: kết luận đứng trước hình
  if (h !== h0) st.chuyen = h0;   // hình AI chọn sang đầu trang 2, trang đầu dùng hình hợp khổ
  let giua;
  if (gon && h && y.length) {
    const rH = gon > 1 ? 270 : 290, rL = R - rH - 20, hL = 18 + y.reduce((a, x) => a + caoChu(x.chu, rL - 15, cT, 1.12) + 4.5, 0), hT = canhTieu(h, goi, rH);
    const s = veH(st, h.loai, goi, { rong: rH, co: CO, ts: { n: h.loai === 'lech_ch' ? 4 : undefined, ...h.ts }, cao: CO_DINH.has(h.loai) ? undefined : Math.max(150, Math.min(235, hL - hT)) }, 1.25, 400);
    const a = s && { width: rH, stack: [{ ...tieuHinh({ ...h, chu: '' }, goi, rH), margin: [0, 0, 0, 5] }, hinh(s)] }, b = { ...tomTat(y, cT), width: '*' };
    giua = [s ? { unbreakable: true, columnGap: 20, margin: [0, 0, 0, 12], columns: truoc ? [b, a] : [a, b], _loi: hL } : tomTat(y, cT)];
  } else {
    const s = h && veH(st, h.loai, goi, { rong: R, co: CO, ts: { ...h.ts, ...(h.loai === 'lech_ch' && !h.ts.n ? { n: 5 } : {}) }, cao: CO_DINH.has(h.loai) ? undefined : 165 }, 1.5, 130);
    giua = [s ? { unbreakable: true, margin: [0, 0, 0, 12], stack: [{ ...tieuHinh(h, goi), margin: [0, 0, 0, 5] }, hinh(s)] } : null, tomTat(y, cT)]; if (truoc) giua.reverse();
  }
  const dau = [thuongHieu(tt, dh, kieu, chuGioSo(goi)), { canvas: [{ type: 'rect', x: 0, y: 0, w: R, h: 2.4, color: mau }], margin: [0, 7, 0, gon ? 11 : 14] }, { text: bc.tieu_de, fontSize: c, bold: true, lineHeight: 1, color: M.chu, margin: [0, 0, Math.max(0, R - canDong(bc.tieu_de, R, c)), 5] }, bc.mot_cau ? { text: chay(bc.mot_cau), fontSize: gon > 1 ? 11 : 11.8, lineHeight: 1.12, color: M.chu2, margin: [0, 0, 16, gon ? 10 : 13] } : null];
  dau[0].margin = [0, -26, 0, 0];
  return [...dau, soD.length ? luoiSo(soD, dh, { margin: [0, 0, 0, 12], gon }) : null, ...giua, viecDau(bc.viec, goi, mau, cT)];
}
// 'Số liệu tính đến 23:31 ngày 25/12/2026' — lấy từ gói (lần đồng bộ bán hàng gần nhất); gói chưa có thì không in
// giờ máy chủ chốt số (chot_luc); bản tạm chưa chốt thì ghi giờ đồng bộ bán hàng gần nhất
export const chuGioSo = (goi) => { const c = goi?.chot_luc ? gioVN(goi.chot_luc) : '', v = goi?.so_lieu_den || goiDh(goi).so_lieu_den, g = v ? gioVN(v) : ''; return c ? `Số liệu chốt lúc ${c}` : g ? `Số liệu tính đến ${g}` : ''; };
const canhTieu = (h, goi, r) => ngat(tieuBd(h, goi), r, 11, true, 9).length * 14.6 + 5;

/* ---------- việc, nhìn lại, giới hạn ---------- */
export function dichViec(v, goi) {   // mô tả thước đo: 'Doanh thu mỗi giờ công tăng, mục tiêu 215 nghìn'
  if (!v.chi_so) return '';
  const f = coSo(v.muc_tieu) ? dinhDang(v.chi_so, v.muc_tieu) : null;
  return `${CHI_SO[v.chi_so][0]} ${v.huong === 'giam' ? 'giảm' : 'tăng'}${f ? `, mục tiêu ${f.chu}` : ''}`;
}
function khoiViec(ds, goi, mau) {
  const hang = ds.map((v, i) => ({ unbreakable: true, margin: [0, 0, 0, 9], stack: [i ? ke(R, 0.5, '#CBD2D9', [0, 0, 0, 8]) : null, { columnGap: 12, columns: [
    { width: 20, text: String(i + 1), fontSize: 19, bold: true, color: mau, lineHeight: 0.9 },
    { width: '*', stack: [{ text: chay(v.viec), fontSize: 10.8, bold: true, lineHeight: 1.08, margin: [0, 0, 325 - canDong(v.viec.replace(/\*\*/g, ''), 322, 10.8), 0] }, v.vi_sao ? { text: chay(v.vi_sao), fontSize: 10, color: M.chu2, lineHeight: 1.1, margin: [0, 3, 0, 0] } : null].filter(Boolean) },
    { width: 138, stack: [['Phụ trách', v.ai], ['Hạn', v.han ? ngayVN(v.han) : ''], ['Nơi thực hiện', v.ma_ch ? String(tenGon(timCh(goi, v.ma_ch)?.ten) || '').replace(/ (\d+)$/, '\u00a0$1') : ''], ['Đo bằng', dichViec(v, goi)]].filter((x) => x[1]).map(([a, b]) => ({ text: [{ text: a + ': ', color: M.chu3 }, { text: b, bold: true }], fontSize: 9, lineHeight: 1.08, margin: [0, 0, 0, 2] })) }] }].filter(Boolean) }));
  return phan(ds.length > 1 ? 'Việc đề xuất: lý do và cách đo' : 'Việc đề xuất', hang, mau);
}
const KQ = { dat: [M.xanhDam, 'M0 4.5 L3 7.5 L8.5 1'], chua: [M.doDam, 'M1 1 L8 8 M8 1 L1 8'], khong_do: [M.chu3, 'M1 4.5 L8 4.5'] };
function khoiNhinLai(ds, mau, tuan) {
  const hang = ds.map((v) => hai({ margin: [0, 5, 0, 0], columnGap: 5, columns: [{ width: 10, svg: `<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 9 9"><path d="${KQ[v.ket_qua][1]}" fill="none" stroke="${KQ[v.ket_qua][0]}" stroke-width="1.8"/></svg>`, margin: [0, 1.5, 0, 0] }, { width: '*', text: TEN_KQ[v.ket_qua], fontSize: 9, bold: true, color: KQ[v.ket_qua][0] }] },
    [ke(CH, 0.5, '#DDE2E7', [0, 0, 0, 5]), { text: chay(v.viec), fontSize: TH, bold: true, lineHeight: LH }, v.chu ? { text: chay(v.chu), fontSize: 9.6, color: M.chu2, lineHeight: 1.1, margin: [0, 2, 0, 0] } : null], { margin: [0, 0, 0, 7] }));
  return phan(tuan ? 'Việc đã đề xuất trong tuần, tới đâu rồi' : 'Nhìn lại việc đã đề xuất kỳ trước', hang, mau);
}

const coIh = (n, ds = []) => { if (!n || typeof n !== 'object') return ds; if (Array.isArray(n)) n.forEach((x) => coIh(x, ds)); else { if (n._ih != null) ds.push(n._ih); for (const k of ['stack', 'columns']) if (n[k]) coIh(n[k], ds); if (n.table) coIh(n.table.body, ds); } return ds; };
const loiCua = (n) => (n?._loi != null ? n._loi : (n?.stack || []).reduce((s, x) => s ?? loiCua(x), null));

function cacHang(bc, goi, tt, cao, gon = 0, dem = 0, boY = false, chiDau = false, tach = new Set()) {   // toàn bộ hàng của tài liệu, dựng lại được y hệt với chiều cao hình khác; dem = khoảng thêm giữa các hàng trang đầu
  const dh = goiDh(goi), mau = MAU_KIEU[bc.kieu_bc], tuan = laTuan(dh), st = { trai: true, h: [], cao: cao || [], nho: tt.nho, doi: 0, tach };
  const dau = trangDau(bc, goi, tt, st, gon).filter(Boolean);
  if (dem > 0) dau.slice(3, -1).forEach((x) => { x.margin = [x.margin[0], x.margin[1], x.margin[2], x.margin[3] + dem]; });
  if (chiDau) return { rows: dau, soDau: dau.length, h: st.h };
  const nl = bc.nhin_lai.length ? khoiNhinLai(bc.nhin_lai, mau, tuan) : [];
  const du = bc.tom_tat.slice(SO_Y[gon]), yDu = du.length ? [tomTat(du, TH, 'Kết luận khác')] : [];
  const than = [...yDu, ...(st.chuyen ? [khoiHinh(st.chuyen, goi, st)].filter(Boolean) : []), ...(tuan ? nl : [])], choGio = [];
  bc.phan.forEach((p) => { than.push(...phan(p.tieu_de, hangCuaPhan(p.khoi, goi, st), mau)); if (p.cho_gio) choGio.push([dau.length + than.length, p.cho_gio]); });
  than.push(...(tuan ? [] : nl), ...(bc.viec.length ? khoiViec(bc.viec, goi, mau) : []));
  const gh = [...bc.gioi_han]; if (dh.tam_tinh) gh.unshift('Số liệu tạm tính vì kỳ báo cáo có ngày chưa kết thúc.');
  const nguonChu = `${tenNguon(tt.nguon)}${tt.xong_luc ? `, hoàn thành lúc ${gioVN(tt.xong_luc)}` : ''}. Doanh thu là thành tiền của mũ bảo hiểm và nón vải do cửa hàng bán, không tính túi và phụ kiện.${n0(dh.tb?.dt_doi) > 0 ? ' Doanh thu mỗi giờ công tính cả phần bán và giờ công của đội sale đứng tại cửa hàng.' : ''}${gioSoBo(goi) ? CHU_SO_BO : ''}${n0(dh.tb?.dt_onl) > 0 ? ' Nhân viên phát trực tiếp TikTok chấm công tại cửa hàng, nên giờ công được xét thêm cách tính cả TikTok; doanh thu TikTok không nằm trong doanh thu cửa hàng và có báo cáo riêng.' : ''}`;
  const cuoi = { unbreakable: true, margin: [0, 12, 0, 0], stack: [ke(R, 0.8, '#AEB7C1', [0, 0, 0, 7]), hai({ text: 'Giới hạn số liệu', fontSize: 9.6, bold: true, color: M.chu2 }, [...gh.map((x) => ({ columnGap: 0, columns: [{ width: 9, text: '–' }, { width: '*', text: chay(x) }], fontSize: 9.4, color: M.chu2, lineHeight: 1.08, margin: [0, 0, 0, 2] })), { text: nguonChu, fontSize: 9.4, color: M.chu2, lineHeight: 1.08, margin: [0, gh.length ? 4 : 0, 0, 0] }], { lien: false })] };
  const yKien = bc.viec.length && bc.kieu_bc !== 'diem_tin' ? { unbreakable: true, margin: [0, 18, 0, 0], stack: [{ text: 'Ý kiến chỉ đạo', fontSize: 9.6, bold: true, color: M.chu2, margin: [0, 0, 0, 4] }, { canvas: [1, 2, 3].map((i) => ({ type: 'line', x1: 0, x2: R, y1: i * 23, y2: i * 23, lineWidth: 0.6, lineColor: '#AEB7C1', dash: { length: 1, space: 2.5 } })) }] } : null;
  if (than.length) than[0].pageBreak = 'before';   // trang đầu đứng riêng, phần dẫn chứng sang trang mới
  return { rows: [...dau, ...than, cuoi, boY ? null : yKien].filter(Boolean), coY: !!yKien && !boY, soDau: dau.length, rieng: than.length > 0, h: st.h, choGio };
}

// chọn chiều cao từng hình để trang đầy: cao[] = chiều cao từng hàng (đo thật), trả { cao: [chiều cao hình], trang, dayCuoi }
function xepTrang(kh, hr, tyLe = 1) {
  const cap = CAO_TRANG - 3, ep = [], n = hr.length, ih = kh.rows.map((r) => coIh(r)), moi = kh.h.map((x) => Math.max(x.min, Math.min(x.max, x.cao * tyLe)));
  const loi = kh.rows.map(loiCua);
  // chiều cao hàng khi hình đổi: phần lời đứng cạnh dài hơn hình thì hàng không thấp hơn được nữa
  const canhNhau = (n) => !!n && (n._hai || (n.stack || []).some(canhNhau)), hai2 = kh.rows.map(canhNhau);   // hai hình cạnh nhau: hàng cao theo hình cao hơn
  const caoH = (r) => { const d = hai2[r] ? Math.max(...ih[r].map((i) => moi[i])) - Math.max(...ih[r].map((i) => kh.h[i].cao)) : ih[r].reduce((s, i) => s + moi[i] - kh.h[i].cao, 0); return loi[r] != null ? Math.max(hr[r] + d, Math.min(hr[r], loi[r] + 14)) : hr[r] + d; };
  let r = 0, trang = 0, day = 0, du1 = 0, trong = 0; const ho = [];   // ho = các trang trống quá một phần tư: [hàng kế tiếp, phần trống vượt mức]
  while (r < n) {
    trang++; const ds = []; let t = 0;
    const het = trang === 1 && kh.rieng ? kh.soDau : n;
    while (r < het && t + caoH(r) <= cap) { ds.push(r); t += caoH(r); r++; }
    if (!ds.length) { ds.push(r); t += caoH(r); r++; }
    const doi = (cac, delta) => {   // chia delta cho các hình theo phần còn co / giãn được
      const p = cac.map((i) => (delta < 0 ? moi[i] - kh.h[i].min : kh.h[i].max - moi[i])), tong = p.reduce((a, b) => a + b, 0); if (tong <= 0) return;
      const k = Math.min(1, Math.abs(delta) / tong); cac.forEach((i, j) => { moi[i] += Math.sign(delta) * p[j] * k; });
    };
    if (r < het) {
      const thieu = t + caoH(r) - cap, cac = [...ds, r].flatMap((x) => ih[x]), co = cac.reduce((s, i) => s + moi[i] - kh.h[i].min, 0);
      if (co >= thieu + 4) { const luu = [...moi]; doi(cac, -(thieu + 4)); const t2 = [...ds, r].reduce((s, x) => s + caoH(x), 0); if (t2 <= cap) { ds.push(r); r++; t = t2; } else luu.forEach((v, i) => { moi[i] = v; }); }
    }
    const conHang = r < n, tang = () => ds.reduce((s, x) => s + caoH(x), 0);
    if (conHang && cap - t > 14) { const cac = ds.flatMap((x) => (loi[x] != null ? [] : ih[x])); if (cac.length) doi(cac, cap - t - 8); const con = cap - tang(); if (con > 14) doi(ds.flatMap((x) => (loi[x] != null ? ih[x] : [])), con - 8); }
    t = tang(); if (r < n && r !== kh.soDau && t + caoH(r) < cap + 12) ep.push(r);   // hàng kế tiếp chỉ thiếu vài điểm: ép sang trang để bản in đúng như dự tính
    if (trang === 1) du1 = cap - t; day = t / cap; if (r < n) { trong += Math.max(0, cap - t - 20); if (trang > 1 && cap - t > cap * 0.25) ho.push([r, cap - t - cap * 0.25]); }
  }
  return { cao: moi, trang, day, du1, trong, ep, ho };
}

function docTu(rows, bc, goi, them = {}) {
  // tiêu đề chạy ở đầu trang luôn trọn ý: rút gọn bên phải, rồi xuống hai dòng; dài hơn nữa mới cắt ở dấu câu
  const dh = goiDh(goi), ky = `${dh.tu && dh.tu !== dh.den ? ddmm(dh.tu) + ' – ' : ''}${ngayVN(dh.den)}`, cho = (p) => R - rongChu(p, NHO) - 20, dai = rongChu(bc.tieu_de, NHO);
  const phai = [`Khu vực ${dh.ten_kv || ''}, ${ky}`, `${dh.ten_kv || ''}, ${ky}`].find((p, i) => i || dai <= cho(p)), rT = cho(phai), dT = ngat(bc.tieu_de, rT * 0.98, NHO, false, 99);
  const cat = dT.length > 2 ? dT.slice(0, 2).join(' ') : '', tieuNgan = cat ? (/^(.{30,})[,;:.–]/.exec(cat)?.[1] || cat.replace(/\s+\S+$/, '')).trim() + '…' : bc.tieu_de, haiD = ngat(tieuNgan, rT * 0.98, NHO, false, 99).length > 1;
  return {
    pageSize: 'A4', pageMargins: [KHO.le, KHO.tren, KHO.le, KHO.duoi], compress: true,
    info: { title: bc.tieu_de, author: 'Nón Sơn', subject: `Phân tích khu vực ${dh.ten_kv || ''} ${kyChu(dh.tu, dh.den)}`, creator: 'Điều phối hàng hóa Nón Sơn' },
    header: (t) => (t === 1 ? null : { margin: [KHO.le, haiD ? 13 : 24, KHO.le, 0], stack: [{ columns: [{ width: rT, text: tieuNgan, fontSize: NHO, color: M.chu2, lineHeight: haiD ? 1 : 1.1, margin: [0, 0, haiD ? Math.max(0, rT - canDong(tieuNgan, rT, NHO, false)) : 0, 0] }, { width: '*', text: phai, alignment: 'right', fontSize: NHO, color: M.chu2, margin: [0, haiD ? 11.4 : 0, 0, 0], lineHeight: haiD ? 1 : 1.1 }] }, ke(R, 0.5, '#CBD2D9', [0, 5, 0, 0])] }),
    footer: (t, n) => ({ margin: [KHO.le, 18, KHO.le, 0], columns: [{ width: '*', text: [{ text: 'Nón Sơn', bold: true, color: M.hong }, { text: '   Tài liệu nội bộ', color: M.chu3 }], fontSize: NHO }, { width: 'auto', text: `Trang ${t} / ${n}`, fontSize: NHO, color: M.chu2 }] }),
    content: rows, defaultStyle: { font: PHONG, fontSize: TH, color: M.chu, lineHeight: 1.1 }, ...them,
  };
}

// chiều cao ước lượng của trang đầu theo mức rút gọn (đo chữ, không chạy bộ dàn trang)
function uocDau(bc, goi, tt, gon) {
  const c = gon > 1 ? 10.1 : TH, y = bc.tom_tat.slice(0, SO_Y[gon]), ct = coTieu(bc.tieu_de, R), v = bc.viec.slice(0, 3), rH = gon > 1 ? 270 : 290;
  const chuY = (r) => 18 + y.reduce((a, x) => a + caoChu(x.chu, r - 15, c, 1.12) + 4.5, 0) + 12;
  return 26 + caoChu(bc.tieu_de, R, ct, 1, true) + 5 + (bc.mot_cau ? caoChu(bc.mot_cau, R - 16, gon > 1 ? 11 : 11.8, 1.12) + 11 : 0) + 185 + (gon ? Math.max(180, chuY(R - rH - 20)) : 162 + chuY(R)) + (v.length ? 32 + v.reduce((a, x) => a + Math.max(24, caoChu(x.viec, R - 175, c, 1.1, true)) + 10, 0) : 0);
}
export function lapTaiLieu({ goi: goiTho, bao_cao, thong_tin = {} } = {}, dan) {
  const goi = chuanGoi(goiTho);
  const tt = { ...(thong_tin || {}), nho: new Map() }, bc = chuan(boTenNguoi(bao_cao, tt.ten_nguoi), goi);
  let kh = null;
  if (dan) {
    try {
      // lượt đo: hình thay bằng ô trống cùng cỡ, một trang rất cao, không vẽ (maxPagesNumber = 0)
      const trong = (x) => { if (Array.isArray(x)) return x.map(trong); if (!x || typeof x !== 'object') return x; if (x.svg) { const c = coSvg(x.svg); return { margin: x.margin, width: x.width, canvas: [{ type: 'rect', x: 0, y: 0, w: c.rong, h: c.cao }] }; } const o = { ...x }; delete o.pageBreak; for (const k of ['stack', 'columns']) if (o[k]) o[k] = trong(o[k]); if (o.table) o.table = { ...o.table, body: trong(o.table.body) }; return o; };
      const doH = (rows) => {
        const n = rows.length, moc = Array.from({ length: n + 1 }, () => ({ canvas: [{ type: 'line', x1: 0, y1: 0, x2: 0.1, y2: 0, lineWidth: 0.1, lineColor: '#FFFFFF' }] }));
        dan(docTu(rows.flatMap((r, i) => [moc[i], trong(r)]).concat(moc[n]), bc, goi, { pageSize: { width: KHO.rong, height: 40000 }, header: undefined, footer: undefined, maxPagesNumber: 0 }));
        const y = moc.map((m) => m.positions[0].top); return y.slice(1).map((v, i) => v - y[i]);
      };
      // trang đầu phải gọn trong một trang: đo, quá đầy thì rút gọn dần
      // chỉ dựng và đo các hàng của trang đầu trong lúc dò mức rút gọn; toàn bài đo đúng một lần (máy chủ giới hạn 2 giây xử lý)
      let gon = 0, hD = null;
      for (; gon <= 5; gon++) {
        const d = cacHang(bc, goi, tt, undefined, gon, 0, false, true); if (gon === 5) break;
        if (gon < 5 && uocDau(bc, goi, tt, gon) > CAO_TRANG + 45) continue;            // ước lượng đã vượt xa thì khỏi đo
        hD = doH(d.rows); const h = hD.reduce((a, b) => a + b, 0) - d.rows.flatMap((r) => coIh(r)).reduce((a, k) => a + d.h[k].cao - d.h[k].min, 0); if (h <= CAO_TRANG - 7) break;
      }
      // thử vài cỡ hình chung cho toàn bài và vài chỗ đứng của hình giờ công tự thêm; chọn cách ít trang, ít khoảng trống nhất, trang cuối không lẻ vài dòng
      const diem = (z, i, them) => z.trang * 170 + z.trong + z.ho.reduce((s, h) => s + 60 + h[1] * 1.5, 0) + (z.trang > 2 && z.day < 0.3 ? 160 : 0) + i * 6 + them;
      const chon = (k0, h0) => {
        const n = k0.rows.length, goc = Array.from({ length: n }, (_, i) => i), c = k0.rows.findIndex((r) => r._chen), cach = [[goc, 0]];
        if (c > 0) for (const [v, muc] of k0.choGio) if (v !== c + 1) { const t = goc.filter((i) => i !== c); t.splice(v > c ? v - 1 : v, 0, c); cach.push([t, muc === 2 ? 24 : 8]); }
        let tot = null;
        for (const [thu, them] of cach) { const k1 = { ...k0, rows: thu.map((i) => k0.rows[i]) }, h1 = thu.map((i) => h0[i]); [1, 1.12, 0.94, 0.88, 0.82, 0.76].forEach((t, i) => { const z = xepTrang(k1, h1, t), d = diem(z, i, them); if (!tot || d < tot.d) tot = { ...z, d, thu }; }); }
        return tot;
      };
      const thuCach = (tach) => {
        const k0 = cacHang(bc, goi, tt, undefined, gon, 0, false, false, tach), h0 = gon < 5 && hD ? [...hD, ...doH(k0.rows.slice(k0.soDau))] : doH(k0.rows);
        let x = chon(k0, h0), boY = false;
        if (k0.coY) { const x2 = chon({ ...k0, rows: k0.rows.slice(0, -1) }, h0.slice(0, -1)); if (x2.trang < x.trang) { x = x2; boY = true; } }   // dòng 'Ý kiến chỉ đạo' chỉ in khi còn chỗ, không mở thêm trang
        return { k0, x, boY, tach };
      };
      let b = thuCach(new Set());
      // một trang trống nhiều vì khối bảng + lời kế tiếp không vừa: thử tách khối đó ra. Mỗi lần thử phải đo lại nên thử nhiều nhất ba lần
      for (let l = 0, qua = -1; l < 3; l++) {
        const ke1 = b.x.ho.map(([r]) => b.k0.rows[b.x.thu[r]]?._doi).find((v) => v != null && v > qua); if (ke1 == null) break;
        const b2 = thuCach(new Set([...b.tach, ke1])); if (b2.x.d < b.x.d) b = b2; qua = ke1;
      }
      const { x, boY } = b;
      kh = cacHang(bc, goi, tt, x.cao.map((v) => Math.round(v * 10) / 10), gon, Math.min(9, Math.max(0, x.du1 - 6) / Math.max(1, b.k0.soDau - 4)), boY, false, b.tach);
      kh.rows = x.thu.map((i) => kh.rows[i]);
      x.ep.forEach((i) => { if (kh.rows[i]) kh.rows[i].pageBreak = 'before'; });
    } catch (e) { if (tt.gio_loi) throw e; kh = null; }
  }
  if (!kh) kh = cacHang(bc, goi, tt);
  return docTu(kh.rows, bc, goi);
}
export const gioVN = (iso) => { const d = new Date(new Date(iso).getTime() + 7 * 3600e3); if (Number.isNaN(d.getTime())) return ''; const s = d.toISOString(); return `${s.slice(11, 16)} ngày ${ngayVN(s)}`; };
export const taiLieuBcai = lapTaiLieu;
export const tenTepBcai = (r) => { const kv = r?.kv || goiDh(r?.goi).kv || '', d = String(r?.ngay || goiDh(r?.goi).den || '').slice(0, 10).split('-').reverse().join('-'); return `Bao cao ${r?.kieu === 'tuan' ? 'tuan ' : ''}${kv === 'HCM' ? 'TPHCM' : kv} ${d}.pdf`.replace(/\s+/g, ' '); };
// tên nhân viên lọt vào lời văn (máy chủ dò và trả danh sách) → thay bằng 'một nhân viên'
export function boTenNguoi(v, ds) {
  if (!ds?.length) return v; if (typeof v === 'string') { let s = v; for (const t of ds) s = s.split(t).join('một nhân viên'); return s; }
  if (Array.isArray(v)) return v.map((x) => boTenNguoi(x, ds)); if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, boTenNguoi(x, ds)])); return v;
}
// italics = Medium, bolditalics = SemiBold (hai độ đậm trung gian, không phải chữ nghiêng)
export const PHONG_TEP = { normal: 'BeVietnamPro-Regular.ttf', bold: 'BeVietnamPro-Bold.ttf', italics: 'BeVietnamPro-Medium.ttf', bolditalics: 'BeVietnamPro-SemiBold.ttf' };

