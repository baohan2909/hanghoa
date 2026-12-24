// NEW - 3.246.0: BÁO CÁO TOÀN DIỆN KHU VỰC (bản 2) — phần Tổng quan: doanh thu khu vực, vì sao tăng giảm, đánh giá từng mặt, các cách bán, so khu vực.
import { M, KHO, R } from './ve.js';
import { nhNgay, chuTuan, tuanCua, bangTuan, so, tr, ng, gio1, pt, phan, mauPt, ddmm, mang, n0, coSo, ptTu, tieu, ghi, bang, oSo, thanhO, vet, dau, hinhNgay, congDon, nhan, ketLuan } from './khoi.js';
import { yMuc } from './trang1.js';

// số của 7 ngày gần nhất (gồm ngày báo cáo); gói chưa có khóa n7 thì cộng từ chuỗi ngày
const TINH7 = { dt: ['dt'], dt_doi: ['dt_doi'], tong: ['tong'], don: ['don'], sl: ['sl'], gio: ['gio'], gtd: ['dt', 'don'], gia: ['dt', 'sl'], dt_gio: ['tong', 'gio'] };
const n7Cua = (d, k) => { const q = TINH7[k], a = mang(d?.ngay35).slice(-7); if (!q || a.length < 7) return null; const f = (z) => a.reduce((s, x) => s + n0(x[z]), 0); return q[1] ? (f(q[1]) ? f(q[0]) / f(q[1]) : null) : f(q[0]) / 7; };
const lay = (d, k) => { const x = mang(d?.the).find((z) => z.k === k); if (!x) return null; const n7 = coSo(x.n7) ? x.n7 : n7Cua(d, k); return { ...x, n7 }; };

export function phanTong(g, bk, bc, stt, soMuc) {
  const d = bk.tong, n = nhNgay(g, d.ngay), kn = bk.kenh, onl = mang(kn?.kenh).find((x) => x.k === 'onl'), a = lay(d, 'dt'), b = lay(d, 'dt_doi'), c = lay(d, 'tong'), a14 = mang(d.ngay35).slice(-14);
  if (g.web) g.moPhan(stt, 'Tổng quan khu vực'); else g.muc.push([stt, 'Tổng quan khu vực', 1, 0]);
  const o14 = mang(bk.online?.ngay35).slice(-14), dg = [a && { k: 'dt', ten: 'Cửa hàng', v: a.v, n7: a.n7, t11: a.t11, d14: a14.map((x) => x.dt) }, b && { k: 'dt_doi', ten: 'Đội sale tại cửa hàng', v: b.v, n7: b.n7, t11: b.t11, d14: a14.map((x) => x.dt_doi) }, c && { k: 'tong', ten: 'Cộng bán tại cửa hàng', v: c.v, n7: c.n7, t11: c.t11, cg: 1, d14: a14.map((x) => x.tong) }, onl && { k: 'onl', ten: 'Bán online của cửa hàng (TikTok)', v: onl.dt, n7: onl.n7, t11: onl.t11, d14: o14.map((x) => x.dt) }].filter(Boolean);
  if (onl && c) dg.push({ k: 'tong_kv', ten: 'TỔNG KHU VỰC', v: n0(c.v) + n0(onl.dt), n7: n0(c.n7) + n0(onl.n7), t11: n0(c.t11) + n0(onl.t11), d14: a14.length === o14.length ? a14.map((x, i) => n0(x.tong) + n0(o14[i].dt)) : null });
  bang(g, [{ t: 'Doanh thu, triệu đồng', w: '*', v: (x) => ({ s: x.ten, k: x.cg ? 'B' : 'S' }) }, ...(g.tuan ? [{ t: 'Tuần này', w: 58, a: 'r', nhom: 'So với tuần trước', v: (x) => ({ s: tr(x.n7), k: 'B', c: 10.4 }) }, { t: 'Tuần trước', w: 54, a: 'r', nhom: 'So với tuần trước', v: (x) => tr(tuanCua(g, 'the', x.k)?.truoc) }, { t: 'Tăng giảm', w: 46, a: 'r', nhom: 'So với tuần trước', v: (x) => { const v = tuanCua(g, 'the', x.k)?.pt; return coSo(v) ? { s: pt(v), m: mauPt(v), k: 'B' } : ''; } }] : [{ t: n, w: 58, a: 'r', v: (x) => ({ s: tr(x.v), k: 'B', c: 10.4 }) }, { t: 'So tháng 11', w: 46, a: 'r', v: (x) => ({ s: pt(ptTu(x.v, x.t11)), m: mauPt(ptTu(x.v, x.t11)), k: 'S' }) }]), !g.tuan && { t: 'TB 7 ngày', w: 54, a: 'r', nhom: 'Trung bình mỗi ngày', v: (x) => ({ s: tr(x.n7), k: 'B' }) }, { t: 'Tháng 11', w: 48, a: 'r', nhom: g.tuan ? 'So với tháng 11' : 'Trung bình mỗi ngày', v: (x) => tr(x.t11) }, { t: 'Tăng giảm', w: 44, a: 'r', nhom: g.tuan ? 'So với tháng 11' : 'Trung bình mỗi ngày', v: (x) => ({ s: pt(ptTu(x.n7, x.t11)), m: mauPt(ptTu(x.n7, x.t11)), k: 'B' }) }, { t: '14 ngày', w: 62, ve: (q, x, u, y, w, h) => vet(q, x.d14, u + 5, y + 1.5, w - 5, h - 3) }], dg, { cao: 15, c: 9.4, tong: onl ? 1 : 0, nen: (x) => (x.cg ? M.nen : null) });
  g.y -= 2; ghi(g, `${g.tuan ? `Mỗi số là trung bình một ngày. Tuần này ${chuTuan(g).nay}, tuần trước ${chuTuan(g).truoc}.` : `TB 7 ngày là 7 ngày gần nhất, ${ddmm(d.moc?.n7?.tu)} – ${ddmm(d.moc?.n7?.den)}, gồm cả ngày báo cáo.`} Tháng 11 là trung bình mỗi ngày từ 01/11 đến 30/11, trước khi bán sale tại cửa hàng. ${onl?.gc || ''}${(() => { const x = mang(d.the).find((z) => z.k === 'tong_kv'); return coSo(x?.pt_t11b) ? ` So riêng 16–30/11, tổng khu vực ${x.pt_t11b < 0 ? 'thấp' : 'cao'} hơn ${phan(Math.abs(x.pt_t11b), 1)}.` : ''; })()}`.trim());
  const o = (k, t, f, dv) => { const x = lay(d, k); if (!x) return null; const tg = k === 'gio'; if (g.tuan) { const w = tuanCua(g, 'the', k); return { t, s: f(x.n7), dv, p: tg ? null : w?.pt, m1: w ? `${tg && coSo(w.pt) ? pt(w.pt) + ' ' : ''}tuần trước: ${f(w.truoc)}` : '', m2: `tháng 11: ${f(x.t11)}` }; } return { t, s: f(x.v), dv, p: tg ? null : x.pt_t11, m1: `${tg ? pt(x.pt_t11) + ' ' : ''}tháng 11: ${f(x.t11)}`, m2: `TB 7 ngày: ${f(x.n7)}` }; };
  oSo(g, [o('don', 'Số đơn cửa hàng', so, 'đơn'), o('sl', 'Sản phẩm cửa hàng', so, 'cái'), o('gtd', 'Giá trị mỗi đơn', ng, 'nghìn'), o('gio', 'Giờ công', so, 'giờ'), o('dt_gio', 'Mỗi giờ công', ng, 'nghìn')], { c: 16 }); g.y -= 3;
  ketLuan(g, bc.ket?.tong); const cho = yMuc(g, bc.y_chinh, soMuc, caoViSao(kn, onl));
  viSao(g, kn, onl);
  return cho;
}
const caoViSao = (kn, onl) => { const p = mang(kn?.giai_thich?.phan); return p.length ? (p.length + (p.some((x) => x.k === 'online') || !onl ? 2 : 3)) * 12.4 + 34 : 0; };
// chênh lệch 7 ngày gần nhất so với tháng 11, chia theo từng nguyên nhân: thanh cộng dồn từ mức tháng 11 tới mức hiện nay
function viSao(g, kn, onl) {
  const x = kn?.giai_thich, coOnl = mang(x?.phan).some((p) => p.k === 'online'), ph = mang(x?.phan).map((p) => ({ ten: p.ten, v: n0(p.v), ch: p.so_ch })); if (!ph.length) return;
  if (!coOnl && onl && coSo(onl.t11)) ph.push({ ten: 'Bán online của cửa hàng (TikTok)', v: n0(onl.n7) - n0(onl.t11), ch: onl.so_ch });
  const t11 = n0(x.t11) + (!coOnl && onl ? n0(onl.t11) : 0), n7 = t11 + ph.reduce((s, p) => s + p.v, 0), lech = n7 - t11, kt = n0(kn.tong?.n7), H = 12.4, cao = (ph.length + 2) * H + 33;
  if (kt && Math.abs(kt - n7) > 1e5) g.canh.push(`Hình vì sao: cộng các nguyên nhân ra ${tr(n7)}, tổng khu vực là ${tr(kt)} triệu`);   // tự kiểm: các phần phải cộng khớp tổng
  tieu(g, `Vì sao tổng khu vực ${lech < 0 ? 'thấp' : 'cao'} hơn tháng 11 là ${tr(Math.abs(lech))} triệu đồng mỗi ngày`, null, { can: cao });
  const goc = congDon(g, ph.map((p) => ({ ...p, phu: coSo(p.ch) ? `${so(p.ch)} nơi` : '' })), 'Trung bình tháng 11', t11, 'Trung bình 7 ngày gần nhất', n7, { H });
  g.y += 2; ghi(g, `Hai thanh đậm bắt đầu từ mức ${so(goc / 1e6)} triệu, không phải từ 0, để thấy rõ phần tăng và giảm.`);
}

const TT = { tot: 'Tốt', thuong: 'Bình thường', chu_y: 'Cần chú ý' };
const chuSo = (z) => { const v = z.v; switch (z.loai) { case 'tien': return Math.abs(n0(v)) >= 1e6 ? `${tr(v)} triệu` : `${ng(v)} nghìn`; case 'pt': return pt(v, 1); case 'pt_ty': return phan(v, 1); case 'cap': return `${so(v)} / ${so(z.v2)}`; case 'gio': return `${gio1(v)} giờ`; default: return so(v); } };
const thuong = (s) => (/^.[a-zà-ỹđ]/.test(s) ? s.charAt(0).toLowerCase() + s.slice(1) : s);
export function phanTong2(g, bk, bc) {
  const ds = mang(bk.danh_gia?.mat), kv = mang(bk.tong?.khu_vuc), k = bk.kenh; if (ds.length || kv.length || mang(k?.kenh).length) { if (g.tr.length === 1) g.them(); nhan(g, bc.nhan?.tong); } bangTuan(g, 'the', 'Tuần này so với tuần trước');   // trang 1 dài quá thì chảy tiếp, không bỏ trống trang 2
  if (ds.length) {
    const dem = (t) => ds.filter((x) => x.tt === t).length; tieu(g, 'Đánh giá toàn diện khu vực', `${ds.length} mặt hoạt động: ${dem('tot')} tốt, ${dem('thuong')} bình thường, ${dem('chu_y')} cần chú ý. Hệ thống xếp theo cùng một quy tắc mỗi ngày.`);
    bang(g, [{ t: 'Mặt hoạt động', w: 86, nhieu: true, v: (x) => ({ s: x.ten, k: 'S' }) }, { t: 'Tình trạng', w: 72, ve: (q, x, a, y, w, h) => { if (!x.tt) { q.chu('Chưa xếp', a + 13, y + h / 2 + 3.1, { c: 8.8, m: M.chu3 }); return; } dau(q, x.tt, a + 5, y + h / 2); q.chu(TT[x.tt] || '', a + 13, y + h / 2 + 3.1, { c: 8.8, k: 'S', m: x.tt === 'tot' ? M.xanh : x.tt === 'chu_y' ? M.do : M.chu2 }); } },
      { t: 'Số chính', w: 168, nhieu: true, v: (x) => ({ s: mang(x.so).map((z) => `**${chuSo(z).replace(/ /g, '\u00a0')}** ${thuong(z.ten)}`).join('\n'), c: 8.6 }) }, { t: 'Vì sao', w: '*', nhieu: true, v: (x) => ({ s: [x.vi_sao, x.gc && !ds.some((z) => z !== x && String(z.vi_sao).includes(x.gc.slice(0, 40))) ? x.gc : ''].filter(Boolean).join(' '), c: 8.6 }) }], ds, { cao: 16 });
  }
  if (mang(k?.kenh).length) bangCach(g, k);
  if (kv.length) {
    const nx = (x) => /cả nước/i.test(x.ten); tieu(g, 'So với các khu vực khác', 'Triệu đồng mỗi ngày, trung bình 7 ngày gần nhất, so với tháng 11. Tổng khu vực gồm cửa hàng, đội sale và bán online.'); const mx = Math.max(...kv.filter((x) => !nx(x)).map((x) => n0(x.n7)));
    bang(g, [{ t: 'Khu vực', w: '*', v: (x) => ({ s: x.ten, k: x.kv === bk.tong.kv ? 'B' : 'S', m: x.kv === bk.tong.kv ? M.teal : M.chu }) }, { t: 'Số cửa hàng', w: 40, a: 'r', v: (x) => so(x.so_ch) }, { t: '7 ngày', w: 38, a: 'r', nhom: 'Cửa hàng', v: (x) => ({ s: tr(x.n7), k: 'B' }) }, { t: '', w: 40, nhom: 'Cửa hàng', v: () => '', ve: (q, x, a, y, w, h) => thanhO(q, x.n7, mx, a + 3, y, w - 5, h) }, { t: 'Tăng giảm', w: 36, a: 'r', nhom: 'Cửa hàng', v: (x) => ({ s: pt(x.pt_n7_t11), m: mauPt(x.pt_n7_t11), k: 'S' }) },
      ...[['Cửa hàng và đội sale', (x) => x.tong_n7, (x) => x.pt_tong_n7_t11], ['Tổng khu vực', (x) => x.tong_kv_n7, (x) => ptTu(x.tong_kv_n7, x.tong_kv_t11)]].filter(([, f]) => kv.some((x) => coSo(f(x)))).flatMap(([n, f, p]) => [{ t: '7 ngày', w: 46, a: 'r', nhom: n, v: (x) => ({ s: tr(f(x)), k: n === 'Tổng khu vực' ? 'B' : 'R' }) }, { t: 'Tăng giảm', w: 42, a: 'r', nhom: n, v: (x) => ({ s: pt(p(x)), m: mauPt(p(x)), k: 'S' }) }]),
      { t: 'Triệu / cửa hàng', w: 44, a: 'r', nhom: nhNgay(g, bk.tong.ngay), v: (x) => tr(x.dt_ch) }, { t: 'Nghìn / giờ công', w: 46, a: 'r', nhom: nhNgay(g, bk.tong.ngay), v: (x) => ng(x.dt_gio) }], kv, { cao: 13, tong: nx(kv[kv.length - 1]) ? 1 : 0, nen: (x) => (x.kv === bk.tong.kv ? '#F1F7F6' : null) });
  }
  const o35 = mang(bk.online?.ngay35), a35 = mang(bk.tong?.ngay35);
  if (a35.length > 7) { const od = new Map(o35.map((x) => [x.ngay, x.dt])), ds35 = a35.map((x) => ({ ...x, onl: od.get(x.ngay) })); tieu(g, 'Doanh thu 35 ngày gần nhất, triệu đồng', null, { can: 134 }); hinhNgay(g, ds35, [{ k: 'dt', t: 'Cửa hàng', m: M.teal, w: 1.8 }, { k: 'dt_doi', t: 'Đội sale tại cửa hàng', m: M.vang, w: 1.3 }, ...(o35.length ? [{ k: 'onl', t: 'Bán online', m: M.xam, w: 1.2 }] : [])], { h: 100, vach: bk.sale?.dau ? [{ ngay: bk.sale.dau, t: 'Bắt đầu sale tại cửa hàng' }] : [] }); }
}
const XU = { mo_rong: 'Mở rộng', thu_hep: 'Thu hẹp', giu: 'Giữ nguyên', giu_nguyen: 'Giữ nguyên', on_dinh: 'Giữ nguyên' };
function bangCach(g, k) {
  const ds = k.kenh.map((x) => (x.nam_trong ? { ...x, ten: 'Trong đó: đơn từ 5 sản phẩm' } : x)), t = k.tong || {};
  tieu(g, 'Khu vực đang bán bằng những cách nào', 'Doanh thu là triệu đồng mỗi ngày. Số cửa hàng “hiện nay” tính trong 7 ngày gần nhất.');
  bang(g, [{ t: 'Cách bán', w: '*', v: (x) => ({ s: x.ten, k: x.nam_trong ? 'R' : 'S', m: x.nam_trong ? M.chu2 : M.chu }) }, { t: 'Bắt đầu', w: 32, a: 'r', v: (x) => (x.tu ? ddmm(x.tu) : '') }, { t: 'Hiện nay', w: 34, a: 'r', nhom: 'Số cửa hàng', v: (x) => (x._t ? '' : so(x.so_ch)) }, { t: 'Tháng 11', w: 38, a: 'r', nhom: 'Số cửa hàng', v: (x) => (x._t ? '' : so(x.so_ch_t11)) }, { t: nhNgay(g, k.ngay), w: 42, a: 'r', nhom: 'Doanh thu', v: (x) => tr(x.dt) }, { t: 'TB 7 ngày', w: 36, a: 'r', nhom: 'Doanh thu', v: (x) => ({ s: tr(x.n7), k: 'B' }) }, { t: 'Tháng 11', w: 38, a: 'r', nhom: 'Doanh thu', v: (x) => tr(x.t11) }, { t: 'Tăng giảm', w: 40, a: 'r', nhom: 'Doanh thu', v: (x) => ({ s: coSo(x.pt) ? pt(x.pt) : 'mới', m: mauPt(x.pt), k: 'S' }) }, { t: 'Tỷ trọng', w: 34, a: 'r', nhom: 'Doanh thu', v: (x) => (x._t ? '100%' : coSo(x.ty7) ? phan(x.ty7) : '') }, g.tuan && { t: 'So tuần trước', w: 44, a: 'r', nhom: 'Doanh thu', v: (x) => { const v = x.k === 'lon' ? null : tuanCua(g, 'kenh', x._t ? 'tong' : x.k)?.pt; return coSo(v) ? { s: pt(v), m: mauPt(v), k: 'S' } : ''; } }, { t: 'Xu hướng', w: 52, v: (x) => ({ s: XU[x.xu] || '', m: x.xu === 'mo_rong' ? M.xanh : x.xu === 'thu_hep' ? M.do : M.chu2, k: 'S' }) }], [...ds, { _t: 1, ten: 'Tổng cộng', ...t, tu: null }], { cao: 13, tong: 1 });
  const a = k.anh_huong, cau = (x, l) => x && `${l}: ${so(x.so_ch)} cửa hàng, hàng chính từ ${tr(x.chinh_t11)} còn ${tr(x.chinh_n7)} triệu mỗi ngày (${pt(x.pt_chinh)}), tổng doanh thu cửa hàng ${pt(x.pt)}.`;
  if (a) ghi(g, [cau(a.co_sale, 'Nơi đã bán sale đủ 7 ngày'), cau(a.chua_sale, 'Nơi chưa bán sale'), k.to_chuc?.co_du_lieu === false ? 'Bán cho tổ chức: hệ thống chưa đánh dấu đơn của tổ chức nên theo dõi qua đơn từ 5 sản phẩm trở lên.' : '', t.gc && `Bán online: ${t.gc.charAt(0).toLowerCase()}${t.gc.slice(1)}`].filter(Boolean).join(' '));
}
