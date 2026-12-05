// ============================================================================
// NEW - 3.179.0: BÁO CÁO HÀNG HÓA › XUẤT — PDF khổ A4 dọc (in giấy) + Excel nhiều trang, đúng phạm vi / kỳ / ngành / cấp đang xem
// ============================================================================
import { MAU, RONG, NUA, so, tyTrong, lech, muc, dauTrang, luoiKpi, diemChinh, thanhTyTrong, bieuDoCot, thanhO, bang, khoi, haiCot, taiLieu, taoPdfBlob } from '../../lib/bao-cao/pdf.js';
import { excelBlob } from '../../lib/bao-cao/excel.js';
import { tien } from '../../lib/bao-cao/hangSo.js';
import { NG_TEN, NG_MAU, CAP_TEN, tenNhom, mauNhom, giaTxt, KHOANG, khoangCua, nenGopKhoang, mauGia, ddmm, tbN, thuSize, mauSize } from './chung.jsx';
import { docSp, docDv } from './Ban.jsx';
import { docSpTon, docDvTon } from './Ton.jsx';
import { docKh, TT } from './KetHop.jsx';

const CHE_TEN = { ban: 'Hàng bán', ton: 'Tồn kho', kh: 'Bán + Tồn' };
const lucNay = () => new Date().toLocaleString('vi', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' });
const khongDau = (x) => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
const tenFile = (kq, meta, duoi) => `BaoCaoHangHoa_${khongDau(CHE_TEN[meta.che]).replace(/[^A-Za-z0-9]+/g, '')}_${khongDau(kq.pv?.ten).replace(/[^A-Za-z0-9]+/g, '')}_${kq.L?.tu || ''}_${kq.L?.den || ''}.${duoi}`;
const tb = (x, n) => Math.round(((Number(x) || 0) / Math.max(1, n)) * 10) / 10;
const p1 = (a, b) => (b > 0 ? Math.round((a / b) * 1000) / 10 : null);

function gopGia(goc, kCot = 1) {   // goc: [[g, ...so]] → gộp khoảng khi nhiều mức lẻ
  if (!nenGopKhoang(goc, kCot)) return goc.map((r) => ({ ten: giaTxt(r[0]), v: r.slice(1) }));
  const m = new Map();
  goc.forEach((r) => { const i = khoangCua(r[0]); const o = m.get(i) || { i, ten: KHOANG[i][2], v: r.slice(1).map(() => 0) }; r.slice(1).forEach((x, j) => { o.v[j] += Number(x) || 0; }); m.set(i, o); });
  return [...m.values()].sort((a, b) => a.i - b.i);
}
const locTxt = (kq, meta) => `${kq.pv?.ten || ''} · ${meta.ng ? NG_TEN[meta.ng] : 'mọi ngành'} · theo ${CAP_TEN[meta.cap].toLowerCase()}`;

/* ============================ PDF ============================ */
export async function taoPdf(kq, meta) {
  const noiDung = meta.che === 'ban' ? pdfBan(kq, meta) : meta.che === 'ton' ? pdfTon(kq, meta) : pdfKh(kq, meta);
  const doc = taiLieu({ tieuDeTrang: 'Báo cáo hàng hóa · ' + CHE_TEN[meta.che] + ' · ' + (kq.pv?.ten || ''), nguoi: meta.nguoi, luc: lucNay(), noiDung });
  return { blob: await taoPdfBlob(doc), ten: tenFile(kq, meta, 'pdf') };
}

function pdfBan(d, meta) {
  const L = d.L || {}; const n = L.nd || 1; const co0 = !!d.co0;
  const n0 = co0 ? Math.max(1, Math.round((Date.parse(L.den0) - Date.parse(L.tu0)) / 864e5) + 1) : 0;
  const k = d.k || {}, k0 = d.k0 || {};
  const t0 = (x) => (n0 ? x / n0 : 0);
  const sp = docSp(d), dv = docDv(d);
  const L1 = (a, b) => (co0 ? lech(a / n, t0(b)) : null);
  const kpi = [
    { ten: 'BÁN RA', so: so(k.sl) + ' cái', phu: `TB ${tbN(k.sl, n)}/ngày`, lech: L1(k.sl, k0.sl), mau: MAU.hong },
    { ten: 'DOANH THU', so: tien(k.dt), phu: `TB ${tien(k.dt / n)}/ngày`, lech: L1(k.dt, k0.dt) },
    { ten: 'ĐƠN HÀNG', so: so(k.don), phu: `TB ${tbN(k.don, n)}/ngày · ${k.don ? (k.sl / k.don).toLocaleString('vi', { maximumFractionDigits: 2 }) : '—'} cái/đơn`, lech: L1(k.don, k0.don) },
    { ten: 'GIÁ BÁN TB', so: k.sl ? so(Math.round(k.dt / k.sl / 1000) * 1000) + 'đ' : '—', phu: 'doanh thu ÷ số lượng', lech: co0 && k0.sl ? lech(k.dt / k.sl, k0.dt / k0.sl) : null },
    { ten: 'SỐ ' + CAP_TEN[meta.cap].toUpperCase() + ' BÁN', so: so(k.so_ma), phu: `${k.so_ma ? (k.sl / k.so_ma).toLocaleString('vi', { maximumFractionDigits: 1 }) : '—'} cái/mã`, lech: co0 ? lech(k.so_ma, k0.so_ma) : null },
    { ten: 'ĐƠN VỊ CÓ BÁN', so: so(k.so_dv), phu: `${k.ngay_ban}/${n} ngày có bán` },
    { ten: 'HÀNG TRẢ', so: so(k.tra) + ' cái', phu: `${tyTrong(k.tra, k.sl + k.tra)} số bán`, lech: co0 && k0.tra ? lech(k.tra / n, t0(k0.tra), true) : null },
    { ten: 'TÚI / BAO BÌ TẶNG', so: so(d.tang) + ' cái', phu: 'không tính vào số bán' },
  ];
  const top = sp.filter((x) => x.sl > 0);
  const gia = [...(d.gia || [])].sort((a, b) => b[1] - a[1]);
  const cau = [];
  if (co0 && k0.sl > 0) { const v = lech(k.sl / n, t0(k0.sl)); cau.push(`Bán TB ${tbN(k.sl, n)} cái/ngày, ${v.text} so với ${meta.ssTen}.`); }
  if (top[0]) cau.push(`${CAP_TEN[meta.cap]} bán nhiều nhất: ${top[0].k} — ${so(top[0].sl)} cái (${tyTrong(top[0].sl, k.sl)}), ${top[0].so_dv} đơn vị bán.`);
  if (top.length > 5) cau.push(`5 ${CAP_TEN[meta.cap].toLowerCase()} đầu chiếm ${tyTrong(top.slice(0, 5).reduce((a, x) => a + x.sl, 0), k.sl)} số bán (${so(d.sp_n)} mã có bán).`);
  if (gia[0]) cau.push(`Mức giá ${giaTxt(gia[0][0])} chiếm ${tyTrong(gia[0][1], k.sl)} số lượng, ${tyTrong(gia[0][2], k.dt)} doanh thu.`);
  const ngs = Object.entries(k.ng || {}).filter(([, v]) => v > 0);
  if (ngs.length > 1) cau.push('Cơ cấu ngành: ' + ngs.map(([g, v]) => `${NG_TEN[g]} ${tyTrong(v, k.sl)}`).join(' · ') + '.');
  const coBan = dv.filter((x) => x.sl > 0).sort((a, b) => b.sl - a.sl);
  if (coBan.length > 1) cau.push(`Bán nhiều nhất: ${coBan[0].ten} (${so(coBan[0].sl)}) · ít nhất: ${coBan[coBan.length - 1].ten} (${so(coBan[coBan.length - 1].sl)}).`);
  // ngày
  const nd = (d.ngay || []).map((r) => ({ nhan: ddmm(r[0]), nhanDu: r[0], phan: [{ v: +r[1], mau: MAU.tealDam }] }));
  // mức giá
  const giaDs = gopGia((d.gia || []).map((r) => [r[0], +r[1], +r[2], +r[3], +r[4]]));
  const gTong = giaDs.reduce((a, x) => a + Math.max(0, x.v[0]), 0);
  const maxG = Math.max(1, ...giaDs.map((x) => x.v[0]));
  const cotGia = [
    { ten: 'Mức giá', rong: 70, f: (x) => ({ text: x.ten, bold: true }) },
    { ten: '', rong: 58, f: (x) => thanhO(x.v[0], maxG, MAU.tealDam, 54) },
    { ten: 'Số lượng', rong: 50, canh: 'right', f: (x) => so(x.v[0]) },
    { ten: '% SL', rong: 38, canh: 'right', f: (x) => tyTrong(x.v[0], gTong) },
    { ten: 'TB/ngày', rong: 40, canh: 'right', f: (x) => tbN(x.v[0], n) },
    { ten: 'Doanh thu', rong: 58, canh: 'right', f: (x) => tien(x.v[1]) },
    { ten: '% DT', rong: 36, canh: 'right', f: (x) => tyTrong(x.v[1], k.dt) },
    { ten: 'Số mã', rong: 34, canh: 'right', f: (x) => so(x.v[2]) },
    ...(co0 ? [{ ten: 'So kỳ trước', rong: '*', canh: 'right', f: (x) => lech(x.v[0] / n, t0(x.v[3])) }] : []),
  ];
  // ngành / kênh
  const ngDs = (d.ng || []).map((r) => ({ k: r[0], sl: +r[1], dt: +r[2], sl0: +r[3] }));
  const kenhDs = (d.kenh || []).map((r) => ({ k: r[0], sl: +r[1], dt: +r[2], sl0: +r[3] }));
  const n3Ds = (d.n3 || []).slice(0, 15).map((r) => ({ k: r[0], sl: +r[2], dt: +r[3], sl0: +r[4], so_ma: +r[5] }));
  const cotSp = (ds) => bang([
    { ten: '#', rong: 14, f: (x) => String(ds.indexOf(x) + 1) },
    { ten: CAP_TEN[meta.cap], rong: '*', f: (x) => ({ stack: [{ text: x.k, bold: true }, { text: x.n3 || x.ten || '', fontSize: 6.5, color: MAU.mo }] }) },
    { ten: 'Bán', rong: 40, canh: 'right', f: (x) => so(x.sl) },
    { ten: 'TB/ngày', rong: 38, canh: 'right', f: (x) => tbN(x.sl, n) },
    { ten: 'Tỷ trọng', rong: 40, canh: 'right', f: (x) => tyTrong(x.sl, k.sl) },
    { ten: 'Doanh thu', rong: 52, canh: 'right', f: (x) => tien(x.dt) },
    { ten: 'Giá TB', rong: 48, canh: 'right', f: (x) => (x.giaTb ? so(Math.round(x.giaTb / 1000) * 1000) : '—') },
    { ten: 'Đơn vị', rong: 32, canh: 'right', f: (x) => so(x.so_dv) },
    ...(co0 ? [{ ten: 'Kỳ trước', rong: 40, canh: 'right', f: (x) => so(x.sl0) }, { ten: '±', rong: 40, canh: 'right', f: (x) => lech(x.sl / n, t0(x.sl0)) }] : []),
  ], ds, { coChu: 7 });
  const giam = [...sp].filter((x) => x.sl0 > x.sl).sort((a, b) => (a.sl - a.sl0) - (b.sl - b.sl0)).slice(0, 15);
  return [
    dauTrang({ tieuDe: 'Báo cáo hàng hóa · Hàng bán', ky: meta.ky, soSanh: co0 ? meta.ssTen : '', loc: locTxt(d, meta) }),
    luoiKpi(kpi, 4),
    diemChinh(cau),
    nd.length > 1 ? khoi(muc('Diễn biến theo ngày', `số lượng · TB ${tbN(k.sl, n)}/ngày`), bieuDoCot(nd, { cao: 110, dinhDang: (v) => so(v) })) : null,
    khoi(muc('Cơ cấu theo mức giá', 'giá bán thật trên phiếu / đơn'), thanhTyTrong(giaDs.map((x, i) => ({ ten: x.ten, v: x.v[0], mau: mauGia(i, giaDs.length) }))), { text: '', margin: [0, 4] },
      bang(cotGia, giaDs, { tong: { ten: 'Tổng', v: [k.sl, k.dt, null, k0.sl] }, coChu: 7.2 })),
    haiCot(
      [muc('Theo ngành', null, { rong: NUA }), bang([{ ten: 'Ngành', rong: '*', f: (x) => NG_TEN[x.k] || x.k }, { ten: 'Bán', rong: 44, canh: 'right', f: (x) => so(x.sl) },
        { ten: '%', rong: 34, canh: 'right', f: (x) => tyTrong(x.sl, k.sl) }, { ten: 'Doanh thu', rong: 50, canh: 'right', f: (x) => tien(x.dt) },
        ...(co0 ? [{ ten: '±', rong: 36, canh: 'right', f: (x) => lech(x.sl / n, t0(x.sl0)) }] : [])], ngDs, { coChu: 7 })],
      kenhDs.length > 1 ? [muc('Theo kênh', null, { rong: NUA }), bang([{ ten: 'Kênh', rong: '*', f: (x) => ({ text: [{ text: '• ', color: mauNhom(x.k), bold: true }, tenNhom(x.k)] }) },
        { ten: 'Bán', rong: 40, canh: 'right', f: (x) => so(x.sl) }, { ten: '%', rong: 32, canh: 'right', f: (x) => tyTrong(x.sl, k.sl) },
        { ten: 'Doanh thu', rong: 46, canh: 'right', f: (x) => tien(x.dt) }], kenhDs, { coChu: 7 })]
        : [muc('Cơ cấu size', null, { rong: NUA }), thanhTyTrong((d.size || []).filter((r) => r[1] > 0).sort((a, b) => thuSize(a[0]) - thuSize(b[0])).map((r) => ({ ten: r[0], v: +r[1], mau: mauSize(r[0]) })), { rong: NUA })],
    ),
    n3Ds.length ? khoi(muc('Theo nhóm hàng', `${(d.n3 || []).length} nhóm`), bang([{ ten: 'Nhóm hàng', rong: '*', f: (x) => x.k }, { ten: 'Số mã', rong: 36, canh: 'right', f: (x) => so(x.so_ma) },
      { ten: 'Bán', rong: 44, canh: 'right', f: (x) => so(x.sl) }, { ten: 'TB/ngày', rong: 40, canh: 'right', f: (x) => tbN(x.sl, n) }, { ten: '%', rong: 36, canh: 'right', f: (x) => tyTrong(x.sl, k.sl) },
      { ten: 'Doanh thu', rong: 56, canh: 'right', f: (x) => tien(x.dt) }, ...(co0 ? [{ ten: '±', rong: 40, canh: 'right', f: (x) => lech(x.sl / n, t0(x.sl0)) }] : [])], n3Ds, { coChu: 7 })) : null,
    dv.length ? muc(d.pv?.la ? 'So với đơn vị cùng cấp' : 'So sánh đơn vị', `${dv.length} đơn vị có bán`) : null,
    dv.length ? bang([
      { ten: '#', rong: 14, f: (x) => String(dv.indexOf(x) + 1) },
      { ten: 'Đơn vị', rong: '*', f: (x) => ({ text: x.ten, bold: x.k === d.pv?.k }) },
      { ten: 'Bán', rong: 42, canh: 'right', f: (x) => so(x.sl) }, { ten: 'TB/ngày', rong: 38, canh: 'right', f: (x) => tbN(x.sl, n) },
      { ten: '%', rong: 32, canh: 'right', f: (x) => tyTrong(x.sl, dv.reduce((a, y) => a + y.sl, 0)) },
      { ten: 'Doanh thu', rong: 50, canh: 'right', f: (x) => tien(x.dt) }, { ten: 'Đơn', rong: 34, canh: 'right', f: (x) => so(x.don) },
      { ten: 'Giá TB', rong: 44, canh: 'right', f: (x) => (x.sl ? so(Math.round(x.dt / x.sl / 1000) * 1000) : '—') },
      { ten: 'Bán chạy nhất', rong: 76, f: (x) => (x.top ? `${x.top} (${so(x.top_s)})` : '—') },
      ...(co0 ? [{ ten: '±', rong: 38, canh: 'right', f: (x) => lech(x.sl / n, t0(x.sl0)) }] : []),
    ], dv.slice(0, 45), { coChu: 6.8, nenDong: (x) => (x.k === d.pv?.k ? '#FDEFF6' : null) }) : null,
    muc(`Bán chạy nhất · top ${Math.min(30, top.length)}`, CAP_TEN[meta.cap].toLowerCase(), { truocTrang: dv.length > 20 }), cotSp(top.slice(0, 30)),
    top.length > 30 ? muc('Bán ít nhất (có bán)', '20 mã cuối') : null, top.length > 30 ? cotSp([...top].sort((a, b) => a.sl - b.sl).slice(0, 20)) : null,
    co0 && giam.length ? muc('Giảm mạnh nhất so với kỳ trước', `${giam.length} mã`) : null, co0 && giam.length ? cotSp(giam) : null,
  ];
}

function pdfTon(d, meta) {
  const k = d.k || {}; const sp = docSpTon(d), dv = docDvTon(d);
  const kpi = [
    { ten: 'TỒN HIỆN TẠI', so: so(k.ton) + ' cái', phu: [k.bh ? `MBH ${so(k.bh)}` : '', k.nv ? `NV ${so(k.nv)}` : '', k.pk ? `PK ${so(k.pk)}` : ''].filter(Boolean).join(' · '), mau: MAU.hong },
    { ten: 'GIÁ TRỊ TỒN', so: tien(k.gt), phu: 'theo giá niêm yết' },
    { ten: 'ĐANG VỀ', so: d.ve_co ? so(k.ve) + ' cái' : '—', phu: d.ve_co ? 'phiếu đã duyệt, chưa nhận đủ' : 'chỉ tính khi xem ≤ 60 kho' },
    { ten: 'SỐ MÃ CÓ TỒN', so: so(k.so_ma), phu: `${k.so_ma ? (k.ton / k.so_ma).toLocaleString('vi', { maximumFractionDigits: 1 }) : '—'} cái/mã · ${so(k.so_dv)} kho` },
  ];
  const giaDs = gopGia((d.gia || []).map((r) => [r[0], +r[1], +r[2], +r[3], +r[4]]));
  const ngDs = (d.ng || []).map((r) => ({ k: r[0], ton: +r[1], gt: +r[2], so_ma: +r[3] }));
  const maxDv = Math.max(1, ...dv.map((x) => x.ton));
  return [
    dauTrang({ tieuDe: 'Báo cáo hàng hóa · Tồn kho', ky: 'Tồn lúc ' + (d.luc ? new Date(d.luc).toLocaleString('vi', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }) : lucNay()), loc: locTxt(d, meta) }),
    luoiKpi(kpi, 4),
    haiCot(
      [muc('Tồn theo ngành', null, { rong: NUA }), thanhTyTrong(ngDs.map((x) => ({ ten: NG_TEN[x.k] || x.k, v: x.ton, mau: NG_MAU[x.k] || MAU.mo })), { rong: NUA })],
      [muc('Tồn theo mức giá' + (d.gds ? ' (giá bán đội)' : ''), null, { rong: NUA }), thanhTyTrong(giaDs.map((x, i) => ({ ten: x.ten, v: x.v[0], mau: mauGia(i, giaDs.length) })), { rong: NUA })],
    ),
    khoi(muc('Tồn theo mức giá', d.gds ? 'giá sale bán nhiều nhất 60 ngày của đội' : 'giá niêm yết'), bang([
      { ten: 'Mức giá', rong: '*', f: (x) => ({ text: x.ten, bold: true }) }, { ten: 'Tồn', rong: 60, canh: 'right', f: (x) => so(x.v[0]) },
      { ten: '% tồn', rong: 50, canh: 'right', f: (x) => tyTrong(x.v[0], k.ton) }, { ten: 'Giá trị', rong: 70, canh: 'right', f: (x) => tien(x.v[1]) },
      { ten: 'Số mã', rong: 46, canh: 'right', f: (x) => so(x.v[2]) }, { ten: 'Đang về', rong: 50, canh: 'right', f: (x) => so(x.v[3]) }], giaDs, { coChu: 7.2 })),
    dv.length ? muc(d.pv?.la ? 'So với đơn vị cùng cấp' : 'Tồn theo đơn vị', `${dv.length} đơn vị`) : null,
    dv.length ? bang([
      { ten: '#', rong: 14, f: (x) => String(dv.indexOf(x) + 1) }, { ten: 'Đơn vị', rong: '*', f: (x) => ({ text: x.ten, bold: x.k === d.pv?.k }) },
      { ten: '', rong: 58, f: (x) => thanhO(x.ton, maxDv, MAU.tealDam) }, { ten: 'Tồn', rong: 50, canh: 'right', f: (x) => so(x.ton) },
      { ten: '%', rong: 36, canh: 'right', f: (x) => tyTrong(x.ton, dv.reduce((a, y) => a + y.ton, 0)) }, { ten: 'Đang về', rong: 44, canh: 'right', f: (x) => so(x.ve) },
      { ten: 'Giá trị', rong: 56, canh: 'right', f: (x) => tien(x.gt) }, { ten: 'Số mã', rong: 36, canh: 'right', f: (x) => so(x.so_ma) },
      { ten: 'Tồn nhiều nhất', rong: 80, f: (x) => (x.top ? `${x.top} (${so(x.top_s)})` : '—') }], dv.slice(0, 50), { coChu: 6.8 }) : null,
    (d.n3 || []).length ? khoi(muc('Tồn theo nhóm hàng', `${(d.n3 || []).length} nhóm`), bang([
      { ten: 'Nhóm hàng', rong: '*', f: (r) => r[0] }, { ten: 'Ngành', rong: 70, f: (r) => NG_TEN[r[1]] || r[1] }, { ten: 'Tồn', rong: 56, canh: 'right', f: (r) => so(r[2]) },
      { ten: '%', rong: 40, canh: 'right', f: (r) => tyTrong(r[2], k.ton) }, { ten: 'Giá trị', rong: 64, canh: 'right', f: (r) => tien(r[3]) }, { ten: 'Số mã', rong: 40, canh: 'right', f: (r) => so(r[4]) }],
    (d.n3 || []).slice(0, 18), { coChu: 7 })) : null,
    muc(`Tồn nhiều nhất · top ${Math.min(40, sp.length)}`, CAP_TEN[meta.cap].toLowerCase(), { truocTrang: true }),
    bang([
      { ten: '#', rong: 14, f: (x) => String(sp.indexOf(x) + 1) }, { ten: CAP_TEN[meta.cap], rong: '*', f: (x) => ({ stack: [{ text: x.k, bold: true }, { text: x.n3 || x.ten || '', fontSize: 6.5, color: MAU.mo }] }) },
      { ten: 'Tồn', rong: 46, canh: 'right', f: (x) => so(x.ton) }, { ten: '%', rong: 36, canh: 'right', f: (x) => tyTrong(x.ton, k.ton) },
      { ten: 'Đang về', rong: 42, canh: 'right', f: (x) => so(x.ve) }, { ten: 'Giá trị', rong: 54, canh: 'right', f: (x) => tien(x.gt) },
      { ten: 'Niêm yết', rong: 50, canh: 'right', f: (x) => so(x.gny) }, { ten: 'Số kho', rong: 34, canh: 'right', f: (x) => so(x.so_dv) }], sp.slice(0, 40), { coChu: 7 }),
  ];
}

function pdfKh(d, meta) {
  const L = d.L || {}; const n = L.nd || 1; const k = d.k || {};
  const sp = docKh(d, n);
  const dem = {}; Object.keys(TT).forEach((t) => { dem[t] = { so: 0, ton: 0, sl: 0 }; });
  sp.forEach((x) => { dem[x.tt].so += 1; dem[x.tt].ton += x.ton; dem[x.tt].sl += Math.max(0, x.sl); });
  const tbAll = Math.max(0, k.sl) / Math.max(1, n);
  const du = tbAll > 0 ? Math.round((k.ton + k.ve) / tbAll) : null;
  const kpi = [
    { ten: 'BÁN TRONG KỲ', so: so(k.sl) + ' cái', phu: `TB ${tbN(k.sl, n)}/ngày · ${tien(k.dt)}`, mau: MAU.hong },
    { ten: 'TỒN + ĐANG VỀ', so: so(k.ton + k.ve) + ' cái', phu: `tồn ${so(k.ton)} · về ${so(k.ve)}` },
    { ten: 'ĐỦ BÁN', so: du == null ? '—' : so(du) + ' ngày', phu: '(tồn + về) ÷ bán TB/ngày' },
    { ten: 'HẾT HÀNG ĐANG BÁN', so: so(dem.het.so) + ' mã', phu: `sắp hết < 7 ngày: ${so(dem.sap.so)} mã`, mau: dem.het.so ? MAU.do : undefined },
  ];
  const ssBang = (tieu, ds) => {
    const tSl = ds.reduce((a, x) => a + Math.max(0, x.sl), 0), tTon = ds.reduce((a, x) => a + x.ton, 0);
    return khoi(muc(tieu, '% bán so với % tồn · đủ bán = (tồn + về) ÷ bán TB/ngày'), bang([
      { ten: 'Nhóm', rong: '*', f: (x) => ({ text: x.ten, bold: true }) }, { ten: 'Bán', rong: 46, canh: 'right', f: (x) => so(x.sl) },
      { ten: '% bán', rong: 40, canh: 'right', f: (x) => tyTrong(Math.max(0, x.sl), tSl) }, { ten: 'Tồn', rong: 46, canh: 'right', f: (x) => so(x.ton) },
      { ten: '% tồn', rong: 40, canh: 'right', f: (x) => tyTrong(x.ton, tTon) }, { ten: 'Về', rong: 38, canh: 'right', f: (x) => so(x.ve) },
      { ten: 'Đủ bán (ngày)', rong: 56, canh: 'right', f: (x) => (x.sl > 0 ? so((x.ton + x.ve) / (x.sl / n)) : x.ton > 0 ? 'không bán' : '—') }], ds.filter((x) => x.sl > 0 || x.ton > 0), { coChu: 7 }));
  };
  const ds = (t) => sp.filter((x) => x.tt === t).sort((a, b) => (t === 'het' ? b.sl - a.sl : t === 'sap' ? a.duSo - b.duSo : t === 'khong' ? b.ton - a.ton : b.duSo - a.duSo)).slice(0, 30);
  const cotDs = (a) => bang([
    { ten: '#', rong: 14, f: (x) => String(a.indexOf(x) + 1) }, { ten: CAP_TEN[meta.cap], rong: '*', f: (x) => ({ stack: [{ text: x.k, bold: true }, { text: x.n3 || '', fontSize: 6.5, color: MAU.mo }] }) },
    { ten: 'Bán', rong: 40, canh: 'right', f: (x) => so(x.sl) }, { ten: 'TB/ngày', rong: 38, canh: 'right', f: (x) => tbN(x.sl, n) }, { ten: 'Tồn', rong: 40, canh: 'right', f: (x) => so(x.ton) },
    { ten: 'Về', rong: 34, canh: 'right', f: (x) => so(x.ve) }, { ten: 'Đủ bán', rong: 44, canh: 'right', f: (x) => (x.du === Infinity ? 'không bán' : so(x.du)) },
    { ten: 'Đơn vị bán', rong: 40, canh: 'right', f: (x) => so(x.dv_ban) }, { ten: 'Kho giữ', rong: 36, canh: 'right', f: (x) => so(x.dv_ton) }], a, { coChu: 7 });
  return [
    dauTrang({ tieuDe: 'Báo cáo hàng hóa · Bán + Tồn', ky: meta.ky, loc: locTxt(d, meta) }),
    luoiKpi(kpi, 4),
    khoi(muc('Theo trạng thái', `${so(sp.length)} mã`), bang([
      { ten: 'Trạng thái', rong: '*', f: ([t]) => ({ text: TT[t][0], bold: true }) }, { ten: 'Số mã', rong: 50, canh: 'right', f: ([t]) => so(dem[t].so) },
      { ten: 'Bán trong kỳ', rong: 70, canh: 'right', f: ([t]) => so(dem[t].sl) }, { ten: 'Tồn', rong: 60, canh: 'right', f: ([t]) => so(dem[t].ton) },
      { ten: '% tồn', rong: 46, canh: 'right', f: ([t]) => tyTrong(dem[t].ton, k.ton) }, { ten: 'Gợi ý', rong: 120, f: ([t]) => TT[t][2] }], Object.entries(TT), { coChu: 7.4 })),
    (d.dv || []).length ? ssBang(d.pv?.la ? 'Bán vs tồn · đơn vị cùng cấp' : 'Bán vs tồn theo đơn vị', (d.dv || []).map((r) => ({ ten: r[1], sl: +r[2], ton: +r[4], ve: +r[5] }))) : null,
    ssBang('Bán vs tồn theo mức giá', gopGia((d.gia || []).map((r) => [r[0], +r[1], +r[2], +r[3]])).map((x) => ({ ten: x.ten, sl: x.v[0], ton: x.v[1], ve: x.v[2] }))),
    ssBang('Bán vs tồn theo ngành', (d.ng || []).map((r) => ({ ten: NG_TEN[r[0]] || r[0], sl: +r[1], ton: +r[2], ve: +r[3] }))),
    dem.het.so ? muc('Hết hàng đang bán', `${dem.het.so} mã · bổ sung gấp`, { truocTrang: true }) : null, dem.het.so ? cotDs(ds('het')) : null,
    dem.sap.so ? muc('Sắp hết (dưới 7 ngày)', `${dem.sap.so} mã`) : null, dem.sap.so ? cotDs(ds('sap')) : null,
    dem.lau.so ? muc('Tồn lâu (trên 60 ngày)', `${dem.lau.so} mã`) : null, dem.lau.so ? cotDs(ds('lau')) : null,
    dem.khong.so ? muc('Có tồn không bán trong kỳ', `${dem.khong.so} mã`) : null, dem.khong.so ? cotDs(ds('khong')) : null,
  ];
}

/* ============================ EXCEL ============================ */
export async function taoExcel(d, meta) {
  const L = d.L || {}; const n = L.nd || 1;
  const ghi = `${locTxt(d, meta)} · ${meta.che === 'ton' ? 'tồn hiện tại' : meta.ky} · xuất ${lucNay()}`;
  let sheets = [];
  if (meta.che === 'ban') {
    const k = d.k || {}; const co0 = !!d.co0;
    const sp = docSp(d), dv = docDv(d);
    sheets = [
      { ten: 'Tổng quan', tieuDe: 'Báo cáo hàng bán', ghiChu: ghi, cot: [{ ten: 'Chỉ số', w: 30 }, { ten: 'Kỳ này', kieu: 'so', w: 16 }, { ten: 'TB / ngày', kieu: 'thap', w: 12 },
        { ten: 'Kỳ so sánh', kieu: 'so', w: 16 }],
      dong: [['Bán ra (cái)', k.sl, tb(k.sl, n), co0 ? d.k0?.sl : null], ['Doanh thu', k.dt, tb(k.dt, n), co0 ? d.k0?.dt : null], ['Đơn hàng', k.don, tb(k.don, n), co0 ? d.k0?.don : null],
        ['Số mã có bán', k.so_ma, null, co0 ? d.k0?.so_ma : null], ['Đơn vị có bán', k.so_dv, null, co0 ? d.k0?.so_dv : null], ['Hàng trả (cái)', k.tra, tb(k.tra, n), co0 ? d.k0?.tra : null],
        ['Túi / bao bì tặng (không tính)', d.tang, null, null]] },
      { ten: 'Theo ngày', ghiChu: ghi, cot: [{ ten: 'Ngày', w: 12 }, { ten: 'Bán (cái)', kieu: 'so' }, { ten: 'Doanh thu', kieu: 'tien', w: 16 }, { ten: 'Đơn', kieu: 'so' }], dong: d.ngay || [] },
      { ten: 'Mức giá', ghiChu: ghi, cot: [{ ten: 'Mức giá (đ)', kieu: 'tien' }, { ten: 'Bán (cái)', kieu: 'so' }, { ten: 'Doanh thu', kieu: 'tien', w: 16 }, { ten: 'Số mã', kieu: 'so' },
        { ten: 'Bán kỳ so sánh', kieu: 'so' }, { ten: 'Đơn vị bán', kieu: 'so' }], dong: d.gia || [] },
      { ten: 'Ngành', ghiChu: ghi, cot: [{ ten: 'Ngành', f: (r) => NG_TEN[r[0]] || r[0], w: 16 }, { ten: 'Bán', k: 1, kieu: 'so' }, { ten: 'Doanh thu', k: 2, kieu: 'tien', w: 16 },
        { ten: 'Bán kỳ so sánh', k: 3, kieu: 'so' }, { ten: 'DT kỳ so sánh', k: 4, kieu: 'tien', w: 16 }, { ten: 'Số mã', k: 5, kieu: 'so' }], dong: d.ng || [] },
      { ten: 'Nhóm hàng', ghiChu: ghi, cot: [{ ten: 'Nhóm hàng', w: 34 }, { ten: 'Ngành', f: (r) => NG_TEN[r[1]] || r[1], w: 14 }, { ten: 'Bán', k: 2, kieu: 'so' }, { ten: 'Doanh thu', k: 3, kieu: 'tien', w: 16 },
        { ten: 'Bán kỳ so sánh', k: 4, kieu: 'so' }, { ten: 'Số mã', k: 5, kieu: 'so' }], dong: d.n3 || [] },
      { ten: 'Kênh', ghiChu: ghi, cot: [{ ten: 'Kênh', f: (r) => tenNhom(r[0]), w: 30 }, { ten: 'Bán', k: 1, kieu: 'so' }, { ten: 'Doanh thu', k: 2, kieu: 'tien', w: 16 }, { ten: 'Bán kỳ so sánh', k: 3, kieu: 'so' }], dong: d.kenh || [] },
      { ten: 'Đơn vị', ghiChu: ghi, cot: [{ ten: 'Đơn vị', k: 'ten', w: 30 }, { ten: 'Mã phạm vi', k: 'k', w: 22 }, { ten: 'Bán', k: 'sl', kieu: 'so' }, { ten: 'TB / ngày', f: (x) => tb(x.sl, n), kieu: 'thap' },
        { ten: 'Doanh thu', k: 'dt', kieu: 'tien', w: 16 }, { ten: 'Đơn', k: 'don', kieu: 'so' }, { ten: 'Bán kỳ so sánh', k: 'sl0', kieu: 'so' }, { ten: 'Số mã', k: 'so_ma', kieu: 'so' },
        { ten: 'Ngày có bán', k: 'ngay_ban', kieu: 'so' }, { ten: 'Bán chạy nhất', k: 'top', w: 18 }, { ten: 'SL mã đó', k: 'top_s', kieu: 'so' }], dong: dv },
      { ten: 'Sản phẩm', ghiChu: ghi + ` · ${sp.length}/${d.sp_n} mã (500 bán chạy + 120 bán ít + 60 giảm mạnh)`, cot: [{ ten: CAP_TEN[meta.cap], k: 'k', w: 20 }, { ten: 'Nhóm hàng', k: 'n3', w: 30 },
        { ten: 'Ngành', f: (x) => NG_TEN[x.ng] || x.ng }, { ten: 'Bán', k: 'sl', kieu: 'so' }, { ten: 'TB / ngày', f: (x) => tb(x.sl, n), kieu: 'thap' }, { ten: 'Tỷ trọng', f: (x) => (k.sl ? x.sl / k.sl : null), kieu: 'pt' },
        { ten: 'Doanh thu', k: 'dt', kieu: 'tien', w: 16 }, { ten: 'Giá bán TB', f: (x) => Math.round(x.giaTb), kieu: 'tien' }, { ten: 'Mức giá chính', k: 'g', kieu: 'tien' },
        { ten: 'Bán kỳ so sánh', k: 'sl0', kieu: 'so' }, { ten: 'Chênh (%)', f: (x) => (x.sl0 > 0 ? p1(x.sl - x.sl0, x.sl0) : null), kieu: 'thap' }, { ten: 'Đơn vị bán', k: 'so_dv', kieu: 'so' },
        { ten: 'Trả', k: 'tra', kieu: 'so' }, { ten: 'Size', f: (x) => Object.entries(x.spz || {}).sort((a, b) => thuSize(a[0]) - thuSize(b[0])).map(([z, v]) => `${z}:${v}`).join(' '), w: 26 }], dong: sp },
    ];
  } else if (meta.che === 'ton') {
    const k = d.k || {};
    sheets = [
      { ten: 'Tổng quan', tieuDe: 'Báo cáo tồn kho', ghiChu: ghi, cot: [{ ten: 'Chỉ số', w: 30 }, { ten: 'Giá trị', kieu: 'so', w: 18 }],
        dong: [['Tồn (cái)', k.ton], ['Giá trị tồn (niêm yết)', k.gt], ['Đang về (cái)', d.ve_co ? k.ve : null], ['Số mã có tồn', k.so_ma], ['Số kho có hàng', k.so_dv], ['Mũ bảo hiểm', k.bh], ['Nón vải', k.nv], ['Phụ kiện', k.pk]] },
      { ten: 'Đơn vị', ghiChu: ghi, cot: [{ ten: 'Đơn vị', k: 'ten', w: 30 }, { ten: 'Tồn', k: 'ton', kieu: 'so' }, { ten: 'Đang về', k: 've', kieu: 'so' }, { ten: 'Giá trị', k: 'gt', kieu: 'tien', w: 16 },
        { ten: 'Số mã', k: 'so_ma', kieu: 'so' }, { ten: 'Số kho', k: 'so_kho', kieu: 'so' }, { ten: 'Tồn nhiều nhất', k: 'top', w: 18 }, { ten: 'SL mã đó', k: 'top_s', kieu: 'so' }], dong: docDvTon(d) },
      { ten: 'Mức giá', ghiChu: ghi + (d.gds ? ' · giá bán của đội sale' : ' · giá niêm yết'), cot: [{ ten: 'Mức giá (đ)', kieu: 'tien' }, { ten: 'Tồn', kieu: 'so' }, { ten: 'Giá trị', kieu: 'tien', w: 16 },
        { ten: 'Số mã', kieu: 'so' }, { ten: 'Đang về', kieu: 'so' }], dong: d.gia || [] },
      { ten: 'Nhóm hàng', ghiChu: ghi, cot: [{ ten: 'Nhóm hàng', w: 34 }, { ten: 'Ngành', f: (r) => NG_TEN[r[1]] || r[1] }, { ten: 'Tồn', k: 2, kieu: 'so' }, { ten: 'Giá trị', k: 3, kieu: 'tien', w: 16 }, { ten: 'Số mã', k: 4, kieu: 'so' }], dong: d.n3 || [] },
      { ten: 'Sản phẩm', ghiChu: ghi, cot: [{ ten: CAP_TEN[meta.cap], k: 'k', w: 20 }, { ten: 'Nhóm hàng', k: 'n3', w: 30 }, { ten: 'Tồn', k: 'ton', kieu: 'so' }, { ten: 'Đang về', k: 've', kieu: 'so' },
        { ten: 'Giá trị', k: 'gt', kieu: 'tien', w: 16 }, { ten: 'Giá niêm yết', k: 'gny', kieu: 'tien' }, { ten: 'Số kho giữ', k: 'so_dv', kieu: 'so' },
        { ten: 'Size', f: (x) => Object.entries(x.spz || {}).sort((a, b) => thuSize(a[0]) - thuSize(b[0])).map(([z, v]) => `${z}:${v}`).join(' '), w: 26 }], dong: docSpTon(d) },
      { ten: 'Diễn biến tồn', ghiChu: ghi, cot: [{ ten: 'Ngày', w: 12 }, { ten: 'Tồn', kieu: 'so' }, { ten: 'Giá trị', kieu: 'tien', w: 16 }], dong: d.ls || [] },
    ];
  } else {
    const sp = docKh(d, n);
    sheets = [
      { ten: 'Sản phẩm', tieuDe: 'Báo cáo bán + tồn', ghiChu: ghi + ` · đủ bán = (tồn + về) ÷ bán TB/ngày (${n} ngày)`, cot: [{ ten: CAP_TEN[meta.cap], k: 'k', w: 20 }, { ten: 'Nhóm hàng', k: 'n3', w: 30 },
        { ten: 'Bán', k: 'sl', kieu: 'so' }, { ten: 'TB / ngày', f: (x) => tb(x.sl, n), kieu: 'thap' }, { ten: 'Doanh thu', k: 'dt', kieu: 'tien', w: 16 }, { ten: 'Tồn', k: 'ton', kieu: 'so' },
        { ten: 'Đang về', k: 've', kieu: 'so' }, { ten: 'Đủ bán (ngày)', f: (x) => (x.du === Infinity ? null : Math.round(x.du)), kieu: 'so' }, { ten: 'Trạng thái', f: (x) => TT[x.tt][0], w: 22 },
        { ten: 'Gợi ý', f: (x) => TT[x.tt][2], w: 22 }, { ten: 'Đơn vị bán', k: 'dv_ban', kieu: 'so' }, { ten: 'Kho giữ', k: 'dv_ton', kieu: 'so' }], dong: sp },
      { ten: 'Đơn vị', ghiChu: ghi, cot: [{ ten: 'Đơn vị', k: 1, w: 30 }, { ten: 'Bán', k: 2, kieu: 'so' }, { ten: 'Doanh thu', k: 3, kieu: 'tien', w: 16 }, { ten: 'Tồn', k: 4, kieu: 'so' }, { ten: 'Đang về', k: 5, kieu: 'so' },
        { ten: 'Đủ bán (ngày)', f: (r) => (+r[2] > 0 ? Math.round((+r[4] + +r[5]) / (+r[2] / n)) : null), kieu: 'so' }], dong: d.dv || [] },
      { ten: 'Mức giá', ghiChu: ghi, cot: [{ ten: 'Mức giá (đ)', kieu: 'tien' }, { ten: 'Bán', kieu: 'so' }, { ten: 'Tồn', kieu: 'so' }, { ten: 'Đang về', kieu: 'so' }], dong: d.gia || [] },
      { ten: 'Nhóm hàng', ghiChu: ghi, cot: [{ ten: 'Nhóm hàng', w: 34 }, { ten: 'Ngành', f: (r) => NG_TEN[r[1]] || r[1] }, { ten: 'Bán', k: 2, kieu: 'so' }, { ten: 'Tồn', k: 3, kieu: 'so' }, { ten: 'Đang về', k: 4, kieu: 'so' }], dong: d.n3 || [] },
    ];
  }
  return { blob: await excelBlob(sheets), ten: tenFile(d, meta, 'xlsx') };
}

