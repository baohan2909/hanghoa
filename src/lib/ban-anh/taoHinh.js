// NEW - 3.270.0: xếp KẾT QUẢ CÔNG CỤ của trợ lý Zalo thành các trang hình (veHinh.js vẽ). Mọi con số lấy thẳng từ kết quả công cụ, AI chỉ đặt tiêu đề.
//   taoHinh(ten, p, r, { tieu, bang }) → { trang: [t…], mo } hoặc null khi không đủ dữ liệu để vẽ. ten = tên công cụ, p = tham số đã gọi, r = kết quả.
import { ddmm, fmt, thuNgan } from './svg.js';

const TKV = { HCM: 'TP.HCM', MB: 'Miền Bắc', TTN: 'Trung Tây Nguyên', DNB: 'Đông Nam Bộ', TNB: 'Tây Nam Bộ' }, TK = { CH: 'bán tại cửa hàng', DS: 'đội sale', ONL_CTY: 'online công ty', ONL_CH: 'TikTok của cửa hàng', ONL: 'online' }, TNG = { BH: 'mũ bảo hiểm', NV: 'nón vải', PK: 'phụ kiện' }, TL = { C: 'hàng chính', S: 'hàng sale' };
const mang = (v) => (Array.isArray(v) ? v : v ? [v] : []), hoa = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s), so = (v) => Number(v) || 0;
export const tenCh = (s) => { const a = String(s || '').replace(/^[A-ZĐ]{2,3} (?=[A-ZĐÀ-Ỹ0-9])/, ''); return a.length > 20 && / - \S/.test(a) ? a.slice(a.indexOf(' - ') + 3) : a; };
const pt = (v) => { if (v == null || !Number.isFinite(Number(v))) return ''; const a = fmt(Math.abs(v), Math.abs(v) < 10 ? 1 : 0).replace(/,0$/, ''); return a === '0' ? '0%' : `${v > 0 ? '+' : '−'}${a}%`; };
const tr = (v) => fmt(so(v) / 1e6, Math.abs(v) >= 1e9 ? 0 : 1), sl1 = (v, n) => fmt(v, n > 1 && Math.abs(v) < 100 ? 1 : 0), tien = (v) => (Math.abs(so(v)) >= 1e10 ? `${fmt(so(v) / 1e9, 1)} tỷ` : `${tr(v)} triệu`), noi = (...a) => hoa(a.flat().filter(Boolean).join(', '));
// chia đều các dòng ra nhiều hình
function chia(ds, moi, toi = 4) { const n = Math.min(toi, Math.ceil(ds.length / moi)), k = Math.min(moi, Math.ceil(ds.length / n)); return Array.from({ length: n }, (_, i) => ds.slice(i * k, (i + 1) * k)).filter((x) => x.length); }
const dongTrang = (t, nhom) => nhom.map((dong, i) => ({ ...t, dong, trang: [i + 1, nhom.length], ...(i ? { so: [] } : {}) }));
function khung(p, r, tieu) {
  const mot = r.tu === r.den, loc = [mang(p.kenh).map((x) => TK[x] || x).join(', '), mang(p.khu_vuc).map((x) => TKV[x] || x).join(', '), mang(p.cua_hang).slice(0, 4).join(', '), mang(p.nganh).map((x) => TNG[x] || x).join(', '), mang(p.loai).map((x) => TL[x] || x).join(', ')].filter(Boolean);
  const cn = r.cap_nhat || r.cap_nhat_ban, ghi = []; if (r.chua_het_ngay && cn) ghi.push(`Ngày ${ddmm(r.den)} chưa hết, số tính tới ${cn}.`);
  return { tieu, phai: r.tu ? (mot ? `${thuNgan(r.tu) === 'CN' ? 'Chủ nhật' : 'Thứ ' + ['', '', 'Hai', 'Ba', 'Tư', 'Năm', 'Sáu', 'Bảy'][thuNgan(r.tu)[1]]} ${ddmm(r.tu)}/${r.tu.slice(0, 4)}` : `${ddmm(r.tu)} đến ${ddmm(r.den)}/${r.den.slice(0, 4)}`) : '', loc, ghi, mot, sn: so(r.so_ngay) || 1 };
}
const ghiSs = (r) => (r.so_sanh ? [`Tăng giảm: trung bình một ngày so với ${r.so_sanh.tu === r.so_sanh.den ? ddmm(r.so_sanh.tu) : `${ddmm(r.so_sanh.tu)} đến ${ddmm(r.so_sanh.den)}`}.`] : []);

/* ---------- hàng hóa ---------- */
function hangHoa(p, r, tieu) {
  const ds = r.dong || []; if (ds.length < 2) return null; const k = khung(p, r, tieu), che = p.che || 'ban_chay', gom = p.gom || 'mau', coMa = ['mau', 'ma'].includes(gom), tg = r.tong || {};
  const phu = (d) => [d.nganh_cap_3 && coMa ? d.nganh_cap_3.replace(/^MBH /, 'Mũ bảo hiểm ') : coMa ? d.nganh : '', d.dang_sale ? 'đang sale' : ''].filter(Boolean).join(', '), ten = (d) => (coMa ? d.ma : d.ten || d.ma), goc = (d) => ({ hang: d.hang, ten: ten(d), phu: coMa ? phu(d) : '', anh: coMa ? d.anh : null });
  const het = (d) => (d.noi_het || []).slice(0, 6).map((x) => tenCh(x)).join(', '), t = { kieu: 'bang', tieu, phai: k.phai, ghi: [...k.ghi] }; let nhom;
  if (che === 'thieu') Object.assign(t, { phu: noi('mã bán đều nhưng nhiều nơi đã hết', k.loc), chinh: 'Số nơi\nhết hàng', cot: [{ ten: 'Bán\n30 ngày' }, { ten: 'Tồn\ncửa hàng' }, { ten: 'Đủ bán\n(ngày)' }, { ten: 'Tồn\nkho tổng', do: 0 }], dong: ds.map((d) => ({ ...goc(d), v: so(d.so_cua_hang_het), chu: fmt(d.so_cua_hang_het), o: [fmt(d.ban_30_ngay), fmt(d.ton_cua_hang), d.du_ban_ngay == null ? '' : fmt(d.du_ban_ngay), fmt(d.ton_kho_tong)], phu2: d.so_cua_hang_het ? `Hết tại: ${het(d)}${d.so_cua_hang_het > Math.min(6, (d.noi_het || []).length) ? ' và nơi khác' : ''}` : '' })), ghi: [...k.ghi, `Nơi hết hàng: cửa hàng đã bán từ 2 cái trong 30 ngày và nay tồn bằng 0 (số trong ngoặc là số đã bán). Tồn lúc ${r.luc_ton}.`] });
  else if (che === 'ton_dung' || che === 'ton') Object.assign(t, { phu: noi(che === 'ton_dung' ? 'có tồn tại cửa hàng nhưng 30 ngày qua không bán được' : 'tồn hiện tại', k.loc), phai: `Tồn lúc ${r.luc_ton}`, chinh: 'Tồn\ncửa hàng', cot: [{ ten: 'Số cửa hàng\ncòn hàng' }, ...(che === 'ton' ? [{ ten: 'Bán\n30 ngày' }] : []), { ten: 'Tồn\nkho tổng' }, { ten: 'Tồn\nonline' }], dong: ds.map((d) => ({ ...goc(d), v: so(d.ton_cua_hang), chu: fmt(d.ton_cua_hang), o: [fmt(d.so_cua_hang_con_hang), ...(che === 'ton' ? [fmt(d.ban_30_ngay)] : []), fmt(d.ton_kho_tong), fmt(d.ton_online)] })), ghi: [] });
  else {
    const td = p.sap_xep === 'dt', ss = !!r.so_sanh, nhieu = k.sn > 1, sum = ds.reduce((a, d) => a + so(td ? d.dt : d.sl), 0), all = so(td ? tg.dt : tg.sl);
    const v1 = (d) => (td ? so(d.dt) : so(d.sl)) / k.sn, nay = (v) => (td ? tr(v) : sl1(v, k.sn));   // nhiều ngày: số trung bình một ngày
    Object.assign(t, { phu: noi(nhieu ? 'trung bình một ngày' : '', k.loc.length ? k.loc : 'tất cả kênh bán'), chinh: td ? 'Doanh thu\n(triệu đồng)' : 'Số bán\n(cái)', cot: [...(ss ? [{ ten: 'Tăng\ngiảm', lech: 1 }] : []), ...(nhieu && !ss ? [{ ten: `Cả ${k.sn}\nngày` }] : []), { ten: td ? 'Số bán\n(cái)' : 'Doanh thu\n(triệu)' }, { ten: 'Tồn\ncửa hàng' }, { ten: 'Tồn\nkho tổng' }],
      dong: ds.map((d) => ({ ...goc(d), v: v1(d), chu: nay(v1(d)), o: [...(ss ? [pt(d.tang_giam_pt)] : []), ...(nhieu && !ss ? [td ? tr(d.dt) : fmt(d.sl)] : []), td ? sl1(so(d.sl) / k.sn, k.sn) : tr(so(d.dt) / k.sn), fmt(d.ton_cua_hang), fmt(d.ton_kho_tong)] })),
      so: all > 0 ? [{ nhan: nhieu ? 'Tổng bán một ngày' : 'Tổng bán', v: `${fmt(nhieu ? tg.sl_ngay : tg.sl)} cái` }, { nhan: nhieu ? 'Doanh thu một ngày' : 'Doanh thu', v: tien(nhieu ? tg.dt_ngay : tg.dt) }, { nhan: `${ds.length} ${coMa ? 'mã' : 'nhóm'} này chiếm`, v: `${fmt(sum / all * 100, 0)}%` }] : [], ghi: [...k.ghi, ...ghiSs(r), `Tồn lúc ${r.luc_ton}.`] });
  }
  nhom = chia(t.dong, t.dong.some((d) => d.anh) ? (che === 'thieu' ? 8 : 10) : 22); const { dong, ...c } = t; return { trang: dongTrang(c, nhom), mo: `bảng ${dong.length} dòng${dong.some((d) => d.anh) ? ' kèm ảnh sản phẩm' : ''}` };
}

/* ---------- doanh thu ---------- */
const O = { ngay: 'ngay', kenh: 'kenh', nguon: 'nguon', khu_vuc: 'khu_vuc', cua_hang: 'cua_hang', doi_sale: 'doi_sale', tai_khoan: 'tai_khoan', nganh: 'nganh', loai: 'loai' }, TD = { ngay: 'Ngày', kenh: 'Kênh bán', nguon: 'Sàn, nguồn', khu_vuc: 'Khu vực', cua_hang: 'Cửa hàng', doi_sale: 'Đội sale', tai_khoan: 'Tài khoản', nganh: 'Ngành hàng', loai: 'Loại hàng' };
const THU_TU = { 'Hàng chính': 1, 'Hàng sale': 2, 'Bán tại cửa hàng': 1, 'Cửa hàng': 1, 'Đội sale': 2, 'Mũ bảo hiểm': 1, 'Nón vải': 2 };
function doanhThu(p, r, tieu) {
  const ds = r.dong || [], nh = mang(p.nhom_theo).filter((x) => O[x]); if (ds.length < 2 || !nh.length) return null;
  const k = khung(p, r, tieu), n = k.sn, tg = r.tong || {}, do1 = { sl: ['sl', 'Số bán (cái)', (v) => fmt(v)], don: ['don', 'Số đơn', (v) => fmt(v)] }[p.sap_xep] || ['dt', 'Doanh thu (triệu đồng)', tr], [q, tenQ, viet] = do1, nay = (d) => (n > 1 && !nh.includes('ngay') ? so(d[q]) / n : so(d[q])), ten = (d, c) => (c === 'ngay' ? ddmm(d.ngay) : c === 'cua_hang' ? tenCh(d.cua_hang) : String(d[c] ?? ''));
  const phu = noi(n > 1 && !nh.includes('ngay') ? 'trung bình một ngày' : '', k.loc.length ? k.loc : 'tất cả kênh bán'), ghi = [...k.ghi, ...ghiSs(r), ...(so(r.so_dong) > ds.length ? [`Hình có ${ds.length} dòng đầu trong ${fmt(r.so_dong)} dòng.`] : [])];
  const kpi = [{ nhan: n > 1 ? 'Doanh thu một ngày' : 'Doanh thu', v: tien(n > 1 ? tg.dt_ngay : tg.dt) }, ...(n > 1 ? [{ nhan: `Cả ${n} ngày`, v: tien(tg.dt) }] : []), { nhan: n > 1 ? 'Số bán một ngày' : 'Số bán', v: `${fmt(n > 1 ? tg.sl_ngay : tg.sl)} cái` }, tg.tang_giam_pt != null ? { nhan: 'Tăng giảm', v: pt(tg.tang_giam_pt), m: tg.tang_giam_pt >= 0 ? '#17693F' : '#B4232A' } : { nhan: 'Giá bán trung bình', v: `${fmt(so(tg.tb_mot_san_pham) / 1000)} nghìn` }];
  const c0 = { tieu, phai: k.phai, phu, ghi, so: kpi };
  if (nh.includes('ngay')) {   // cột theo ngày, một hoặc hai chiều
    const kia = nh.find((x) => x !== 'ngay'); if (nh.length > 2) return null; const ng = []; for (let a = r.tu; a <= r.den && ng.length < 124; a = new Date(Date.parse(a) + 864e5).toISOString().slice(0, 10)) ng.push(a); if (ng.length < 2) return null;
    let ph = null; if (kia) { const s = {}; ds.forEach((d) => { s[ten(d, kia)] = (s[ten(d, kia)] || 0) + so(d[q]); }); ph = Object.keys(s).sort((a, b) => (THU_TU[a] || 9) - (THU_TU[b] || 9) || s[b] - s[a]); if (ph.length > 5) return null; if (ds.length < so(r.so_dong)) return null; }
    const o = {}; ds.forEach((d) => { (o[d.ngay] ||= {})[kia ? ten(d, kia) : '_'] = so(d[q]); }); const lon = Math.max(...ng.map((a) => Object.values(o[a] || {}).reduce((x, y) => x + y, 0))), vt = q === 'dt' ? (v) => fmt(v / 1e6, lon < 1e8 ? 1 : 0) : viet, khac = ng[0].slice(5, 7) !== ng[ng.length - 1].slice(5, 7);
    const dong = ng.map((a) => { const x = o[a] || {}, v = Object.values(x).reduce((b, c) => b + c, 0), t = thuNgan(a); return { ten: khac ? ddmm(a) : String(+a.slice(8)), ten2: t, v, chu: vt(v), nen: t === 'CN' || t === 'T7', ...(ph ? { p: ph.map((z) => x[z] || 0) } : {}) }; }), tbv = dong.reduce((a, d) => a + d.v, 0) / dong.length, max = dong.reduce((a, d) => (d.v > a.v ? d : a)), min = dong.reduce((a, d) => (d.v < a.v ? d : a));
    const vk = (d) => `${vt(d.v)}${q === 'dt' ? ' triệu' : ''}`, so2 = ph ? ph.slice(0, 4).map((z, i) => { const m = dong.reduce((x, d) => x + d.p[i], 0) / dong.length; return { nhan: `${z}, một ngày`, v: q === 'dt' ? tien(m) : fmt(m), m: '#14213A' }; }) : [kpi[0], kpi[1], { nhan: `Cao nhất, ngày ${max.ten}`, v: vk(max) }, { nhan: `Thấp nhất, ngày ${min.ten}`, v: vk(min) }];
    return { trang: dongTrang({ ...c0, so: so2.filter(Boolean), kieu: 'cot', chinh: tenQ, phan: ph, tb: ph ? null : { v: tbv, chu: `Trung bình ${vk({ v: tbv })}` }, ghi: [...ghi, 'Nền sẫm: Thứ Bảy, Chủ nhật.'] }, chia(dong, 31)), mo: `biểu đồ cột ${dong.length} ngày${ph ? ', chia theo ' + TD[kia].toLowerCase() : ''}` };
  }
  const [a, b] = nh, chong = nh.length === 2 && ['loai', 'kenh', 'nganh'].includes(b) ? b : nh.length === 2 && ['loai', 'kenh', 'nganh'].includes(a) ? a : null, chinh = chong === a ? b : a;
  if (chong) {   // mỗi dòng một thanh chia phần
    if (ds.length < so(r.so_dong)) return null; const m = new Map(), s = {}; ds.forEach((d) => { const t = ten(d, chinh), c = ten(d, chong), x = m.get(t) || { ten: t, p: {}, tr: 0 }; x.p[c] = (x.p[c] || 0) + nay(d); x.tr += so(d.truoc_dt_ngay); m.set(t, x); s[c] = (s[c] || 0) + so(d[q]); });
    const ph = Object.keys(s).sort((x, y) => (THU_TU[x] || 9) - (THU_TU[y] || 9) || s[y] - s[x]); if (ph.length > 5 || ph.length < 2) return null; const ds2 = [...m.values()].map((x) => ({ ...x, v: Object.values(x.p).reduce((c, d) => c + d, 0) })).sort((x, y) => y.v - x.v);
    const lam = (x, dam) => ({ ten: x.ten, dam, p: ph.map((c) => x.p[c] || 0), o: ph.map((c) => viet(x.p[c] || 0)), chu: viet(x.v), phu: r.so_sanh && q === 'dt' && x.tr > 0 ? pt((x.v / x.tr - 1) * 100) : '' }), cong = { ten: 'Cộng', p: Object.fromEntries(ph.map((c) => [c, ds2.reduce((t, x) => t + (x.p[c] || 0), 0)])), v: ds2.reduce((t, x) => t + x.v, 0), tr: ds2.reduce((t, x) => t + x.tr, 0) };
    const nhom = chia(ds2, 14); nhom[0] = [cong, ...nhom[0]]; return { trang: dongTrang({ ...c0, kieu: 'chong', phan: ph, chinh: tenQ.replace('Doanh thu', 'Tổng') }, nhom.map((g, i) => g.map((x, j) => lam(x, !i && !j)))), mo: `biểu đồ thanh chia phần ${ph.join(', ')} cho ${ds2.length} dòng` };
  }
  const phuDong = (d) => (nh.length > 1 ? nh.slice(0, -1).map((c) => ten(d, c)).join(', ') : a === 'cua_hang' && mang(p.khu_vuc).length !== 1 ? d.thuoc_khu_vuc || '' : ''), cuoi = nh[nh.length - 1], ss = !!r.so_sanh;
  const dong = ds.map((d) => ({ hang: d.hang, ten: ten(d, cuoi), phu: phuDong(d), v: nay(d), chu: viet(nay(d)), o: [...(ss ? [pt(d.tang_giam_pt)] : []), ...(q === 'dt' ? [] : [tr(n > 1 ? so(d.dt) / n : d.dt)]), ...(n > 1 ? [viet(d[q])] : []), ...(q === 'don' ? [] : [fmt(d.don)]), ...(q === 'sl' ? [] : [fmt(d.sl)]), `${fmt(d.ty_trong_pt, 1)}%`] })), du = nh.length === 1 && ds.length >= so(r.so_dong) && ds.length > 5 && ['cua_hang', 'doi_sale', 'tai_khoan'].includes(a);
  const cot = [...(ss ? [{ ten: 'Tăng\ngiảm', lech: 1 }] : []), ...(q === 'dt' ? [] : [{ ten: 'Doanh thu\n(triệu)' }]), ...(n > 1 ? [{ ten: `Cả ${n}\nngày` }] : []), ...(q === 'don' ? [] : [{ ten: 'Số\nđơn' }]), ...(q === 'sl' ? [] : [{ ten: 'Số\nbán' }]), { ten: 'Tỷ\ntrọng' }];
  if (du && p.thu_tu !== 'tang') { const tb = dong.reduce((x, d) => x + d.v, 0) / dong.length; let i = dong.findIndex((d) => d.v < tb); if (i > 0 && dong.every((d, j) => !j || dong[j - 1].v >= d.v)) dong.splice(i, 0, { ten: 'Trung bình', dam: true, v: tb, chu: viet(tb), o: cot.map(() => '') }); }
  return { trang: dongTrang({ ...c0, kieu: 'bang', dauTen: TD[cuoi], chinh: tenQ.replace(' (', '\n(') + '', cot, nguoc: p.thu_tu === 'tang' }, chia(dong, dong.some((d) => d.phu) ? 18 : 22)), mo: `bảng xếp hạng ${ds.length} dòng` };
}

/* ---------- theo giờ ---------- */
function theoGio(p, r, tieu) {
  const ds = r.theo_gio || []; if (ds.length < 3) return null; const k = khung(p, r, tieu), n = k.sn, v = (d) => (n > 1 ? so(d.dt) / n : so(d.dt)), lon = Math.max(...ds.map(v)), max = ds.reduce((a, d) => (v(d) > v(a) ? d : a)), g = (s) => s.replace(/ giờ/g, 'h').replace(' đến ', ' đến '), top3 = [...ds].sort((a, b) => so(b.dt) - so(a.dt)).slice(0, 3).reduce((a, d) => a + so(d.dt), 0);
  return { trang: [{ kieu: 'cot', tieu, phai: k.phai, phu: noi(n > 1 ? 'trung bình một ngày' : '', p.kenh ? '' : 'bán tại cửa hàng', k.loc), chinh: 'Doanh thu theo giờ (triệu đồng)', so: [{ nhan: 'Giờ bán được nhất', v: g(max.gio) }, { nhan: 'Doanh thu giờ đó', v: tien(v(max)) }, { nhan: 'Ba giờ cao nhất chiếm', v: `${fmt(top3 / (so(r.tong?.dt) || 1) * 100)}%` }], dong: ds.map((d) => ({ ten: g(d.gio).split(' đến ')[0], v: v(d), chu: fmt(v(d) / 1e6, lon < 1e8 ? 1 : 0) })), ghi: [...k.ghi, 'Mỗi cột là một giờ, tính từ giờ ghi bên dưới. Không có bán online.'] }], mo: 'biểu đồ cột theo giờ' };
}

/* ---------- hiệu quả: doanh thu một giờ công ---------- */
function hieuQua(p, r, tieu) {
  const k = khung(p, r, tieu), lam = (d) => ({ hang: d.hang, ten: tenCh(d.cua_hang), phu: mang(p.khu_vuc).length === 1 ? '' : d.khu_vuc || '', v: so(d.dt_mot_gio_cong), chu: fmt(so(d.dt_mot_gio_cong) / 1000), o: [tr(d.dt_ngay ?? so(d.cong_lai) / k.sn), fmt(d.nguoi_ngay, k.sn > 1 ? 1 : 0), fmt(d.gio_ngay, 1)] }), a = (r.cua_hang || []).map(lam), b = (r.noi_co_doi_sale || []).map(lam); if (a.length + b.length < 3) return null;
  const tb = r.trung_binh_chung, kpi = tb?.dt_mot_gio_cong ? [{ nhan: 'Một giờ công bán được', v: `${fmt(tb.dt_mot_gio_cong / 1000)} nghìn` }, { nhan: 'Nhân sự một cửa hàng', v: `${fmt(tb.nguoi_mot_ngay, 1)} người` }, { nhan: 'Giờ công một cửa hàng', v: `${fmt(tb.gio_mot_ngay, 1)} giờ` }] : [];
  const c = { kieu: 'bang', tieu, so: kpi, phai: k.phai, phu: noi(k.sn > 1 ? 'trung bình một ngày' : '', k.loc, 'xếp theo doanh thu một giờ công'), chinh: 'Một giờ công\n(nghìn đồng)', cot: [{ ten: 'Doanh thu\n(triệu)' }, { ten: 'Nhân\nsự' }, { ten: 'Giờ\ncông' }], ghi: [...k.ghi, 'Đã bỏ nhân sự Cơ động. Nơi có đội sale đứng bán tính cả doanh thu, người và giờ của đội.'] };
  const nhom = [...chia(a, 20, 3), ...chia(b, 20, 1)]; if (a.length && b.length) { if (a.length + b.length <= 20) { b[0].nhom = 'Nơi có đội sale đứng bán'; nhom.splice(0, 9, [...a, ...b]); } else nhom[nhom.length - 1][0].nhom = 'Nơi có đội sale đứng bán'; } return { trang: dongTrang(c, nhom), mo: `bảng hiệu quả ${a.length + b.length} nơi` };
}

/* ---------- bảng bất kỳ (truy_van và các công cụ khác): bang = { mang?, ten, phu?, thanh?, don_vi?, khac: [{ cot, ten, don_vi }] } ---------- */
const DV = { trieu: (v) => fmt(so(v) / 1e6, 1), nghin: (v) => fmt(so(v) / 1e3), phan_tram: (v) => fmt(v, 1) + '%', le: (v) => fmt(v, 1), so: (v) => fmt(v) };
function batKy(p, r, tieu, b) {
  if (!b?.ten) return null; const ds = (Array.isArray(r[b.mang]) ? r[b.mang] : Object.values(r).filter((x) => Array.isArray(x) && x[0] && typeof x[0] === 'object').sort((x, y) => y.length - x.length)[0]) || []; if (ds.length < 3 || !(b.ten in ds[0])) return null;
  const viet = (v, dv) => (v == null ? '' : typeof v === 'number' || (/^-?\d+(\.\d+)?$/.test(v) && dv !== 'chu') ? (DV[dv] || DV.so)(v) : /^\d{4}-\d\d-\d\d/.test(v) ? ddmm(v) : String(v).slice(0, 26)), kh = mang(b.khac).filter((x) => x?.cot in ds[0]).slice(0, 5), t = b.thanh && b.thanh in ds[0] ? b.thanh : null, k = khung({}, r, tieu);
  return { trang: dongTrang({ kieu: 'bang', tieu, phai: k.phai, phu: String(b.mo_ta || '').slice(0, 140), khongThanh: !t, chinh: String(b.ten_thanh || '').slice(0, 40), dauTen: String(b.ten_cot || '').slice(0, 30), cot: kh.map((x) => ({ ten: String(x.ten || x.cot).slice(0, 26) })), ghi: k.ghi }, chia(ds.map((d, i) => ({ hang: i + 1, ten: tenCh(viet(d[b.ten], 'chu')), phu: b.phu in d ? viet(d[b.phu]) : '', v: t ? so(d[t]) : 0, chu: t ? viet(d[t], b.don_vi) : '', o: kh.map((x) => viet(d[x.cot], x.don_vi)) })), 22)), mo: `bảng ${ds.length} dòng` };
}
export function taoHinh(ten, p, r, { tieu, bang } = {}) {
  if (!r || r.ok === false) return null; tieu = hoa(String(tieu || '').trim()).slice(0, 110) || 'Số liệu'; p = p || {};
  const x = ten === 'hang_hoa' ? hangHoa(p, r, tieu) : ten === 'doanh_thu' ? doanhThu(p, r, tieu) : ten === 'theo_gio' ? theoGio(p, r, tieu) : ten === 'hieu_qua' ? hieuQua(p, r, tieu) : batKy(p, r, tieu, bang); return x?.trang?.length ? x : null;
}
