// ============================================================================
// NEW - 3.179.0: BÁO CÁO HÀNG HÓA › XUẤT — PDF khổ A4 dọc (in giấy) + Excel nhiều trang, đúng phạm vi / kỳ / ngành / cấp đang xem
// ============================================================================
import { MAU, RONG, NUA, so, tyTrong, lech, muc, dauTrang, luoiKpi, diemChinh, thanhTyTrong, bieuDoCot, thanhO, bang, khoi, haiCot, taiLieu, taoPdfBlob } from '../../lib/bao-cao/pdf.js';
import { excelBlob } from '../../lib/bao-cao/excel.js';
import { tien } from '../../lib/bao-cao/hangSo.js';   // dùng ở phần Tồn / Bán + Tồn
import { NG_TEN, NG_MAU, CAP_TEN, tenNhom, mauNhom, giaTxt, KHOANG, khoangCua, nenGopKhoang, mauGia, ddmm, tbN, thuSize, mauSize } from './chung.jsx';
import { docDv, docCay, gop, giaNganh } from './cay.js';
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

// NEW - 3.180.0: bản in Hàng bán — chỉ số lượng / tỷ trọng / tăng giảm (không doanh thu), tách mũ bảo hiểm | nón vải
function pdfBan(d, meta) {
  const L = d.L || {}; const n = L.nd || 1; const co0 = !!d.co0;
  const n0 = co0 ? Math.max(1, Math.round((Date.parse(L.den0) - Date.parse(L.tu0)) / 864e5) + 1) : 0;
  const k = d.k || {}, k0 = d.k0 || {}; const kNg = k.ng || {}, kNg0 = k0.ng || {};
  const t0 = (x) => (n0 ? (Number(x) || 0) / n0 : 0);
  const L1 = (a, b) => (co0 && b > 0 ? lech((Number(a) || 0) / n, t0(b)) : null);
  const rows = docCay(d), dv = docDv(d);
  const n3 = gop(rows, 'n3').filter((x) => x.sl > 0 || x.sl0 > 0).sort((a, b) => b.sl - a.sl);
  const mau = gop(rows, 'mau').sort((a, b) => b.sl - a.sl), mm = gop(rows, 'mm').sort((a, b) => b.sl - a.sl);
  const soMau = mau.filter((x) => x.sl > 0).length, soMm = mm.filter((x) => x.sl > 0).length;
  const ngKpi = (g) => ({ ten: NG_TEN[g].toUpperCase(), so: so(kNg[g] || 0) + ' cái', phu: `${tyTrong(kNg[g] || 0, k.sl)} tổng bán · TB ${tbN(kNg[g] || 0, n)}/ngày`, lech: L1(kNg[g], kNg0[g]) });
  const kpi = [
    { ten: 'TỔNG BÁN RA', so: so(k.sl) + ' cái', phu: `TB ${tbN(k.sl, n)} cái/ngày`, lech: L1(k.sl, k0.sl), mau: MAU.hong },
    ngKpi('BH'), ngKpi('NV'), ngKpi('PK'),
    { ten: 'MẪU BÁN ĐƯỢC', so: so(soMau) + ' mẫu', phu: `${soMau ? (k.sl / soMau).toLocaleString('vi', { maximumFractionDigits: 1 }) : '—'} cái/mẫu`, lech: co0 ? lech(soMau, mau.filter((x) => x.sl0 > 0).length) : null },
    { ten: 'MẪU + MÀU BÁN ĐƯỢC', so: so(soMm) + ' mã', phu: `${soMau ? (soMm / soMau).toLocaleString('vi', { maximumFractionDigits: 1 }) : '—'} màu/mẫu` },
    // NEW - 3.194.0: bỏ HÀNG TRẢ (anh yêu cầu 12/12) → GIÁ BÁN TB / CÁI = doanh số ÷ số lượng (đội sale: giá sale TB)
    { ten: d.gds ? 'GIÁ SALE TB / CÁI' : 'GIÁ BÁN TB / CÁI', so: k.sl > 0 ? giaTxt(k.dt / k.sl) : '—', phu: 'doanh số ÷ số lượng bán', lech: co0 && k0.sl > 0 && k.sl > 0 ? lech(k.dt / k.sl, k0.dt / k0.sl) : null },
    { ten: 'ĐƠN VỊ CÓ BÁN', so: so(k.so_dv), phu: `${k.ngay_ban}/${n} ngày có bán` },
  ];
  const cau = [];
  if (co0 && k0.sl > 0) cau.push(`Bán TB ${tbN(k.sl, n)} cái/ngày, ${lech(k.sl / n, t0(k0.sl)).text} so với ${meta.ssTen}.`);
  const ngs = ['BH', 'NV', 'PK'].filter((g) => kNg[g] > 0);
  if (ngs.length) cau.push('Tỷ trọng: ' + ngs.map((g) => `${NG_TEN[g]} ${tyTrong(kNg[g], k.sl)} (${so(kNg[g])} cái)`).join(' · ') + '.');
  if (n3[0]) cau.push(`Nhóm hàng bán tốt nhất: ${n3[0].k} — ${so(n3[0].sl)} cái (${tyTrong(n3[0].sl, k.sl)}), ${n3[0].soMau} mẫu.`);
  if (mau[0]?.sl > 0) cau.push(`Mẫu bán tốt nhất: ${mau[0].k} — ${so(mau[0].sl)} cái, ${mau[0].soMm} màu, màu chạy nhất ${mau[0].top} (${so(mau[0].topSl)}).`);
  ['BH', 'NV'].forEach((g) => { const a = giaNganh(rows, g).sort((x, y) => y.sl - x.sl)[0]; if (a?.sl > 0) cau.push(`${NG_TEN[g]}: mức giá ${giaTxt(a.g)} bán mạnh nhất — ${so(a.sl)} cái (${tyTrong(a.sl, kNg[g])} ${NG_TEN[g].toLowerCase()}).`); });
  const coBan = dv.filter((x) => x.sl > 0).sort((a, b) => b.sl - a.sl);
  if (coBan.length > 1) cau.push(`Bán nhiều nhất: ${coBan[0].ten} (${so(coBan[0].sl)}) · ít nhất: ${coBan[coBan.length - 1].ten} (${so(coBan[coBan.length - 1].sl)}).`);
  const mg = {}; (d.ngayng || []).forEach(([t, g, v]) => { (mg[t] = mg[t] || {})[g] = +v || 0; });
  const nd = (d.ngay || []).map((r) => ({ nhan: ddmm(r[0]), nhanDu: r[0], phan: mg[r[0]] ? ['BH', 'NV', 'PK'].map((g) => ({ v: mg[r[0]][g] || 0, mau: NG_MAU[g] })) : [{ v: +r[1], mau: MAU.tealDam }] }));
  const bangGia = (g) => {
    const ds = giaNganh(rows, g).filter((x) => x.sl !== 0 || x.sl0 !== 0); const tg = kNg[g] || 0;
    const chinh = ds.filter((x) => x.sl / Math.max(1, tg) >= 0.01); const le = ds.filter((x) => !chinh.includes(x));
    const hien = chinh.map((x) => ({ ten: giaTxt(x.g), sl: x.sl, sl0: x.sl0, soMau: x.soMau }));
    if (le.length && chinh.length) hien.push({ ten: `${le.length} mức giá lẻ`, sl: le.reduce((a, x) => a + x.sl, 0), sl0: le.reduce((a, x) => a + x.sl0, 0), soMau: null });
    const max = Math.max(1, ...hien.map((x) => x.sl));
    return [muc((d.gds ? 'Giá sale · ' : 'Giá niêm yết · ') + NG_TEN[g], `${so(tg)} cái`, { rong: NUA }), bang([
      { ten: 'Mức giá', rong: 54, f: (x) => ({ text: x.ten, bold: true }) }, { ten: '', rong: 44, f: (x) => (x.tong ? '' : thanhO(x.sl, max, NG_MAU[g], 42)) },
      { ten: 'SL', rong: 34, canh: 'right', f: (x) => so(x.sl) }, { ten: '%', rong: 30, canh: 'right', f: (x) => tyTrong(x.sl, tg) }, { ten: 'TB/ngày', rong: 32, canh: 'right', f: (x) => tbN(x.sl, n) },
      ...(co0 ? [{ ten: '±', rong: '*', canh: 'right', f: (x) => (x.sl0 > 0 ? lech(x.sl / n, t0(x.sl0)) : 'mới') }] : [{ ten: 'Mẫu', rong: '*', canh: 'right', f: (x) => (x.soMau == null ? '' : so(x.soMau)) }]),
    ], hien, { coChu: 6.8, tong: { ten: 'Tổng', tong: true, sl: tg, sl0: kNg0[g] || 0, soMau: null } })];
  };
  const cotSp = (ds, ten, coMau) => bang([
    { ten: '#', rong: 14, f: (x) => String(ds.indexOf(x) + 1) },
    { ten, rong: '*', f: (x) => ({ stack: [{ text: x.k, bold: true }, { text: x.n3 || '', fontSize: 6.3, color: MAU.mo }] }) },
    { ten: 'Bán', rong: 38, canh: 'right', f: (x) => so(x.sl) }, { ten: 'TB/ngày', rong: 36, canh: 'right', f: (x) => tbN(x.sl, n) },
    { ten: 'Tỷ trọng', rong: 38, canh: 'right', f: (x) => tyTrong(x.sl, k.sl) }, { ten: 'Giá TB', rong: 40, canh: 'right', f: (x) => giaTxt(x.giaTb || x.g) },
    ...(coMau ? [{ ten: 'Số màu', rong: 32, canh: 'right', f: (x) => so(x.soMm) }, { ten: 'Màu chạy nhất', rong: 92, f: (x) => (x.top ? `${x.top} (${so(x.topSl)})` : '—') }] : []),
    ...(co0 ? [{ ten: 'Kỳ trước', rong: 36, canh: 'right', f: (x) => so(x.sl0) }, { ten: '±', rong: 38, canh: 'right', f: (x) => (x.sl0 > 0 ? lech(x.sl / n, t0(x.sl0)) : 'mới') }] : []),
  ], ds, { coChu: 6.8 });
  const topMau = mau.filter((x) => x.sl > 0), topMm = mm.filter((x) => x.sl > 0);
  const giam = co0 ? mau.filter((x) => x.sl0 > 0 && x.sl / n < t0(x.sl0)).sort((a, b) => (a.sl / n - t0(a.sl0)) - (b.sl / n - t0(b.sl0))).slice(0, 15) : [];
  const tongDv = dv.reduce((a, y) => a + y.sl, 0);
  const dvng = {}; (d.dvng || []).forEach(([kk, g, v]) => { (dvng[kk] = dvng[kk] || {})[g] = +v; });
  return [
    dauTrang({ tieuDe: 'Báo cáo hàng hóa · Hàng bán', ky: meta.ky, soSanh: co0 ? meta.ssTen : '', loc: `${d.pv?.ten || ''} · số lượng hàng bán (không gồm doanh thu)` }),
    luoiKpi(kpi, 4),
    diemChinh(cau),
    nd.length > 1 ? khoi(muc('Số lượng bán theo ngày', `TB ${tbN(k.sl, n)} cái/ngày · xanh đậm = mũ bảo hiểm · xanh nhạt = nón vải · vàng = phụ kiện`), bieuDoCot(nd, { cao: 110, dinhDang: (v) => so(v) + ' cái' })) : null,
    haiCot(bangGia('BH'), bangGia('NV')),
    n3.length ? muc('Nhóm hàng', `${n3.filter((x) => x.sl > 0).length} nhóm có bán`) : null,
    n3.length ? bang([{ ten: '#', rong: 14, f: (x) => String(n3.indexOf(x) + 1) }, { ten: 'Nhóm hàng', rong: '*', f: (x) => ({ text: x.k, bold: true }) }, { ten: 'Ngành', rong: 56, f: (x) => NG_TEN[x.ng] || '' },
      { ten: 'Bán', rong: 40, canh: 'right', f: (x) => so(x.sl) }, { ten: 'TB/ngày', rong: 38, canh: 'right', f: (x) => tbN(x.sl, n) }, { ten: 'Tỷ trọng', rong: 38, canh: 'right', f: (x) => tyTrong(x.sl, k.sl) },
      { ten: 'Số mẫu', rong: 34, canh: 'right', f: (x) => so(x.soMau) }, { ten: 'Số màu', rong: 34, canh: 'right', f: (x) => so(x.soMm) },
      ...(co0 ? [{ ten: '±', rong: 40, canh: 'right', f: (x) => (x.sl0 > 0 ? lech(x.sl / n, t0(x.sl0)) : 'mới') }] : [])], n3.slice(0, 40), { coChu: 6.8 }) : null,
    dv.length ? muc(d.pv?.la ? 'So với đơn vị cùng cấp' : 'So sánh sức bán theo đơn vị', `${dv.length} đơn vị có bán`) : null,
    dv.length ? bang([
      { ten: '#', rong: 14, f: (x) => String(dv.indexOf(x) + 1) },
      { ten: 'Đơn vị', rong: '*', f: (x) => ({ text: x.ten, bold: x.k === d.pv?.k }) },
      { ten: 'Bán', rong: 40, canh: 'right', f: (x) => so(x.sl) }, { ten: 'TB/ngày', rong: 36, canh: 'right', f: (x) => tbN(x.sl, n) },
      { ten: '%', rong: 30, canh: 'right', f: (x) => tyTrong(x.sl, tongDv) },
      { ten: 'Mũ BH', rong: 36, canh: 'right', f: (x) => so(dvng[x.k]?.BH || 0) }, { ten: 'Nón vải', rong: 36, canh: 'right', f: (x) => so(dvng[x.k]?.NV || 0) },
      { ten: 'Số mã', rong: 30, canh: 'right', f: (x) => so(x.so_ma) },
      { ten: 'Bán chạy nhất', rong: 84, f: (x) => (x.top ? `${x.top} (${so(x.top_s)})` : '—') },
      ...(co0 ? [{ ten: '±', rong: 38, canh: 'right', f: (x) => (x.sl0 > 0 ? lech(x.sl / n, t0(x.sl0)) : '—') }] : []),
    ], dv.slice(0, 45), { coChu: 6.8, nenDong: (x) => (x.k === d.pv?.k ? '#FDEFF6' : null) }) : null,
    muc(`Mẫu bán chạy nhất · top ${Math.min(30, topMau.length)}`, 'gộp mọi màu của mẫu', { truocTrang: dv.length > 20 }), cotSp(topMau.slice(0, 30), 'Mẫu', true),
    muc(`Màu bán chạy nhất · top ${Math.min(30, topMm.length)}`, 'từng mẫu + màu'), cotSp(topMm.slice(0, 30), 'Mẫu + màu', false),
    giam.length ? muc('Mẫu giảm mạnh nhất so với kỳ trước', `${giam.length} mẫu`) : null, giam.length ? cotSp(giam, 'Mẫu', true) : null,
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
  if (meta.che === 'ban') {   // NEW - 3.180.0: chỉ số lượng hàng — không doanh thu; đủ mọi mẫu / màu
    const k = d.k || {}, k0 = d.k0 || {}; const co0 = !!d.co0;
    const rows = docCay(d), dv = docDv(d);
    const dvng = {}; (d.dvng || []).forEach(([kk, g, v]) => { (dvng[kk] = dvng[kk] || {})[g] = +v; });
    const mg = {}; (d.ngayng || []).forEach(([t, g, v]) => { (mg[t] = mg[t] || {})[g] = +v || 0; });
    const cotChung = [{ ten: 'Bán (cái)', k: 'sl', kieu: 'so' }, { ten: 'TB / ngày', f: (x) => tb(x.sl, n), kieu: 'thap' }, { ten: 'Tỷ trọng', f: (x) => (k.sl ? x.sl / k.sl : null), kieu: 'pt' },
      { ten: 'Bán kỳ so sánh', k: 'sl0', kieu: 'so' }, { ten: 'Chênh (%)', f: (x) => (x.sl0 > 0 ? p1(x.sl - x.sl0, x.sl0) : null), kieu: 'thap' }];
    const ghiB = `${d.pv?.ten || ''} · ${meta.ky} · xuất ${lucNay()}`;
    sheets = [
      { ten: 'Tổng quan', tieuDe: 'Báo cáo hàng bán', ghiChu: ghiB, cot: [{ ten: 'Chỉ số', w: 30 }, { ten: 'Kỳ này', kieu: 'so', w: 16 }, { ten: 'TB / ngày', kieu: 'thap', w: 12 },
        { ten: 'Kỳ so sánh', kieu: 'so', w: 16 }],
      dong: [['Tổng bán ra (cái)', k.sl, tb(k.sl, n), co0 ? k0.sl : null], ...['BH', 'NV', 'PK'].map((g) => [NG_TEN[g] + ' (cái)', k.ng?.[g] || 0, tb(k.ng?.[g] || 0, n), co0 ? k0.ng?.[g] || 0 : null]),
        ['Số mẫu bán được', gop(rows, 'mau').filter((x) => x.sl > 0).length, null, co0 ? gop(rows, 'mau').filter((x) => x.sl0 > 0).length : null],
        ['Số mẫu + màu bán được', gop(rows, 'mm').filter((x) => x.sl > 0).length, null, co0 ? gop(rows, 'mm').filter((x) => x.sl0 > 0).length : null],
        ['Đơn vị có bán', k.so_dv, null, co0 ? k0.so_dv : null], [(d.gds ? 'Giá sale TB / cái (đ)' : 'Giá bán TB / cái (đ)'), k.sl > 0 ? Math.round(k.dt / k.sl) : null, null, co0 && k0.sl > 0 ? Math.round(k0.dt / k0.sl) : null], ['Túi / bao bì tặng (không tính)', d.tang, null, null]] },
      { ten: 'Theo ngày', ghiChu: ghiB, cot: [{ ten: 'Ngày', k: 0, w: 12 }, { ten: 'Bán (cái)', k: 1, kieu: 'so' }, { ten: 'Mũ bảo hiểm', f: (r) => mg[r[0]]?.BH || 0, kieu: 'so' },
        { ten: 'Nón vải', f: (r) => mg[r[0]]?.NV || 0, kieu: 'so' }, { ten: 'Phụ kiện', f: (r) => mg[r[0]]?.PK || 0, kieu: 'so' }], dong: d.ngay || [] },
      ...['BH', 'NV'].map((g) => ({ ten: 'Giá ' + (g === 'BH' ? 'mũ BH' : 'nón vải'), ghiChu: ghiB + ' · ' + NG_TEN[g] + (d.gds ? ' · giá sale' : ' · giá niêm yết'), cot: [{ ten: 'Mức giá (đ)', k: 'g', kieu: 'tien' }, ...cotChung.map((c) => (c.ten === 'Tỷ trọng' ? { ...c, ten: 'Tỷ trọng trong ngành', f: (x) => (k.ng?.[g] ? x.sl / k.ng[g] : null), w: 20 } : c)),
        { ten: 'Số mẫu', k: 'soMau', kieu: 'so' }, { ten: 'Số màu', k: 'soMm', kieu: 'so' }], dong: giaNganh(rows, g) })),
      { ten: 'Nhóm hàng', ghiChu: ghiB, cot: [{ ten: 'Nhóm hàng', k: 'k', w: 40 }, { ten: 'Ngành', f: (x) => NG_TEN[x.ng] || x.ng, w: 14 }, ...cotChung, { ten: 'Số mẫu', k: 'soMau', kieu: 'so' }, { ten: 'Số màu', k: 'soMm', kieu: 'so' }],
        dong: gop(rows, 'n3').sort((a, b) => b.sl - a.sl) },
      { ten: 'Mẫu', ghiChu: ghiB + ' · gộp mọi màu của mẫu', cot: [{ ten: 'Mẫu', k: 'k', w: 16 }, { ten: 'Nhóm hàng', k: 'n3', w: 36 }, { ten: 'Ngành', f: (x) => NG_TEN[x.ng] || x.ng, w: 14 }, ...cotChung,
        { ten: 'Mức giá chính', k: 'g', kieu: 'tien' }, { ten: 'Giá bán TB', f: (x) => (x.giaTb ? Math.round(x.giaTb) : null), kieu: 'tien' }, { ten: 'Số màu', k: 'soMm', kieu: 'so' }, { ten: 'Màu chạy nhất', k: 'top', w: 18 }, { ten: 'SL màu đó', k: 'topSl', kieu: 'so' }],
        dong: gop(rows, 'mau').sort((a, b) => b.sl - a.sl) },
      { ten: 'Mẫu + màu', ghiChu: ghiB + ' · từng màu', cot: [{ ten: 'Mẫu + màu', k: 'k', w: 20 }, { ten: 'Mẫu', f: (x) => String(x.k).split('-')[0], w: 14 }, { ten: 'Nhóm hàng', k: 'n3', w: 36 }, { ten: 'Ngành', f: (x) => NG_TEN[x.ng] || x.ng, w: 14 },
        ...cotChung, { ten: 'Mức giá chính', k: 'g', kieu: 'tien' }, { ten: 'Giá bán TB', f: (x) => (x.giaTb ? Math.round(x.giaTb) : null), kieu: 'tien' }], dong: gop(rows, 'mm').sort((a, b) => b.sl - a.sl) },
      { ten: 'Kênh', ghiChu: ghiB, cot: [{ ten: 'Kênh', f: (r) => tenNhom(r[0]), w: 30 }, { ten: 'Bán', k: 1, kieu: 'so' }, { ten: 'Bán kỳ so sánh', k: 3, kieu: 'so' }], dong: d.kenh || [] },
      { ten: 'Đơn vị', ghiChu: ghiB, cot: [{ ten: 'Đơn vị', k: 'ten', w: 30 }, { ten: 'Mã phạm vi', k: 'k', w: 22 }, { ten: 'Bán', k: 'sl', kieu: 'so' }, { ten: 'TB / ngày', f: (x) => tb(x.sl, n), kieu: 'thap' },
        { ten: 'Mũ bảo hiểm', f: (x) => dvng[x.k]?.BH || 0, kieu: 'so' }, { ten: 'Nón vải', f: (x) => dvng[x.k]?.NV || 0, kieu: 'so' }, { ten: 'Phụ kiện', f: (x) => dvng[x.k]?.PK || 0, kieu: 'so' },
        { ten: 'Bán kỳ so sánh', k: 'sl0', kieu: 'so' }, { ten: 'Số mã', k: 'so_ma', kieu: 'so' },
        { ten: 'Ngày có bán', k: 'ngay_ban', kieu: 'so' }, { ten: 'Bán chạy nhất', k: 'top', w: 18 }, { ten: 'SL mã đó', k: 'top_s', kieu: 'so' }], dong: dv },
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

