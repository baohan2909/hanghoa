// NEW - 3.246.0: BÁO CÁO TOÀN DIỆN KHU VỰC (bản 2) — các phần về hàng hóa: sản phẩm bán chạy (có ảnh), tồn kho và phân bổ.
import { M, KHO, R } from './ve.js';
import { xep, dsVua, so, tr, ng, gio1, duNgay, pt, phan, mauPt, ten, mang, n0, coSo, ptTu, tieu, ghi, bang, phanKhung, cotChong, thanhO, dau, chuGiai } from './khoi.js';
import { MAU_NHOM } from './phan_dh.js';

const sl1 = (v) => (coSo(v) ? (Math.abs(v) < 10 ? gio1(v) : so(v)) : '—');
const n7Nhom = (d, k) => { const a = mang(d.chuoi).slice(-7); if (!a.length) return null; const f = (q) => a.reduce((s, x) => s + n0(x[q]), 0) / a.length; return { dt: f(k), sl: f('sl_' + k) }; };
const cong = (...a) => a.filter(Boolean).reduce((s, x) => ({ dt: s.dt + x.dt, sl: s.sl + x.sl }), { dt: 0, sl: 0 });
// ô ảnh sản phẩm; chưa có ảnh thì ghi mã trong ô xám
export function oAnh(g, mm, x, y, w) {
  g.hop(x, y, w, w, M.trang, { vien: M.ke, dv: 0.5 }); if (g.hinh(mm, x + 1, y + 1, w - 2, w - 2)) return;
  const c = w > 34 ? 7.4 : 5.6; g.hop(x + 0.5, y + 0.5, w - 1, w - 1, M.nen); const ds = String(mm || '').split(/-(.*)/).filter(Boolean).slice(0, 2); ds.forEach((t, i) => { const q = g.rong(t, c, 'M'), c1 = q > w - 5 ? (c * (w - 5)) / q : c; g.chu(t, x + w / 2, y + w / 2 + (i - (ds.length - 1) / 2) * (c + 1.6) + c * 0.35, { c: c1, k: 'M', m: M.chu3, a: 'g' }); });
}
const mauDu = (v) => (!coSo(v) ? M.chu : v < 14 ? M.do : M.chu);
// thẻ sản phẩm: ảnh, tên, mã, giá, 5 số chính, nơi bán mạnh. Hai cột
function theSp(g, ds, { cao = 55.5 } = {}) {
  const w = (R - 16) / 2, A = 48; ds = mang(ds);
  for (let i = 0; i < ds.length; i += 2) {
    g.can(cao); ds.slice(i, i + 2).forEach((p, j) => {
      const x = KHO.le + j * (w + 16), y = g.y, tx = x + A + 8, rT = w - A - 8; oAnh(g, p.mm, x, y + 2, A);
      g.hop(x, y + 2, 12, 11, M.teal); g.chu(String(i + j + 1), x + 6, y + 10.4, { c: 8.4, k: 'B', m: M.trang, a: 'g' });
      g.chuVua(p.ten || p.mm, tx, y + 10, rT, { c: 9.2, k: 'S' });
      const sz = mang(p.size).slice(0, 2).map((s) => s.k).join(', '), wg = g.chu(`${ng(p.gia)} nghìn`, x + w, y + 21, { c: 8.8, k: 'S', a: 'r' }); g.chuVua([p.mm, sz && `size ${sz}`].filter(Boolean).join('  ·  '), tx, y + 21, rT - wg - 6, { c: 8.6, m: M.chu2 });
      const o = [[`Ngày ${g.ngayBc || ''}`.trim(), so(p.sl)], ['7 ngày', so(p.sl_7n), 'B'], ['Tồn CH', so(p.ton_ch)], ['Kho', p.kho_het || n0(p.ton_kho) <= 0 ? 'hết' : so(p.ton_kho), p.kho_het || n0(p.ton_kho) <= 0 ? 'S' : 'R', p.kho_het || n0(p.ton_kho) <= 0 ? M.do : null], ['Đủ bán', duNgay(p.ngay_du, ' ngày'), 'S', mauDu(p.ngay_du)]], b = rT / 5.3;
      o.forEach(([t, v, k, m], q) => { g.chu(t, tx + q * b, y + 31.5, { c: 7.8, m: M.chu3 }); g.chu(v, tx + q * b, y + 42, { c: 9.6, k: k || 'R', m: m || M.chu }); });
      let ch = `${so(p.so_ch)} nơi bán`; mang(p.ch_top).forEach((c, q) => { const t = `${ch}${q ? ', ' : ': '}${ten(c.ten)} (${so(c.sl)})`; if (g.rong(t, 8.4) <= rT) ch = t; }); g.chu(ch, tx, y + 52, { c: 8.4, m: M.chu2 });
      g.ke(x, y + cao - 1.5, x + w, y + cao - 1.5, M.ke, 0.4);
    }); g.y += cao;
  }
  g.y += 4;
}
// bảng dòng sản phẩm (có dòng con)
function bangDong(g, ds, t, x, r) {
  const h = []; for (const q of mang(ds)) { if (n0(q.sl_tb) < 0.1 && n0(q.sl_t11) < 0.5) continue; h.push(q); mang(q.con).filter((z) => n0(z.sl_tb) >= 0.8 && mang(q.con).length > 1).slice(0, 3).forEach((z) => h.push({ ...z, con1: 1 })); }
  bang(g, [{ t, w: '*', v: (q) => ({ s: (q.con1 ? '   ' : '') + (q.ten === 'Phụ kiện và khác' ? 'Hàng trưng bày, chưa rõ mã' : q.ten), k: q.con1 ? 'R' : 'S', m: q.con1 ? M.chu2 : M.chu }) }, { t: '7 ngày', w: 32, a: 'r', nhom: 'Cái / ngày', v: (q) => ({ s: sl1(q.sl_tb), k: q.con1 ? 'R' : 'B' }) }, { t: 'T.11', w: 28, a: 'r', nhom: 'Cái / ngày', v: (q) => sl1(q.sl_t11) }, { t: 'Tăng giảm', w: 36, a: 'r', nhom: 'Cái / ngày', v: (q) => { const v = q.so_pt ?? ptTu(q.sl_tb, q.sl_t11); return n0(q.sl_t11) < 0.3 ? 'mới' : { s: pt(v), m: mauPt(v), k: 'S' }; } }, { t: 'Triệu / ngày', w: 34, a: 'r', v: (q) => tr(q.dt_tb) }], h, { x, r, cao: 12.4, lap: false });
}
// bảng mã tăng / giảm mạnh, ảnh nhỏ
const bangTang = (g, ds, t, x, r, goc) => bang(g, [{ t: '', w: 21, ve: (q, p, a, y, w, h) => oAnh(q, p.mm, a, y + 1, h - 2) }, { t, w: '*', ve: (q, p, a, y, w) => { q.chuVua(p.ten || p.mm, a, y + 9.4, w, { c: 8.8, k: 'S' }); q.chuVua(p.mm + (p.ch_het > 0 ? `, hết ở ${so(p.ch_het)} nơi` : p.moi ? ', mới bán' : ''), a, y + 18.6, w, { c: 8.4, m: M.chu2 }); } }, { t: goc, w: 34, a: 'r', nhom: 'Cái / ngày', v: (p) => sl1(p.sl_goc ?? p.sl_t11) }, { t: '7 ngày', w: 30, a: 'r', nhom: 'Cái / ngày', v: (p) => ({ s: sl1(p.sl_tb), k: 'B' }) }, { t: 'Triệu / ngày', w: 34, a: 'r', v: (p) => ({ s: (n0(p.lech_dt) > 0 ? '+' : '') + tr(p.lech_dt), m: mauPt(p.lech_dt), k: 'S' }) }], ds, { x, r, cao: 22, lap: false });
// hai bảng cạnh nhau, trả về mép dưới của bảng dài hơn
export function haiBang(g, ve1, ve2, k = 18) { const rC = (R - k) / 2, y0 = g.y; ve1(KHO.le, rC); const y1 = g.y; g.y = y0; ve2(KHO.le + rC + k, rC); g.y = Math.max(y1, g.y) + 2; }

export function phanHang(g, bk, bc, stt) {
  const d = bk.hang; if (!d) return; const c = Object.fromEntries(['bh_c', 'bh_s', 'nv_c', 'nv_s'].map((k) => { const x = mang(d.nhom).find((z) => z.k === k); return [k, coSo(x?.dt_n7) ? { dt: x.dt_n7, sl: x.sl_n7 } : n7Nhom(d, k)]; })), ng7 = d.nhan?.n7 ? `7 ngày ${d.nhan.n7}` : '7 ngày gần nhất', all = cong(c.bh_c, c.bh_s, c.nv_c, c.nv_s);
  const o = (t, a, goc) => { const x = cong(...a), co = goc?.dt_t11 > 1e6; return { t, s: tr(x.dt), dv: 'triệu', p: co ? ptTu(x.dt, goc.dt_t11) : null, m1: co ? `tháng 11: ${tr(goc.dt_t11)}` : 'tháng 11 chưa bán', m2: `${so(x.sl)} cái mỗi ngày` }; };
  phanKhung(g, { so: stt, ten: 'Hàng hóa và sản phẩm bán chạy', can: 215, nhan: bc.nhan?.hang, ket: bc.ket?.hang,
    o: [o('Mũ bảo hiểm', [c.bh_c, c.bh_s], d.bh), o('Nón vải', [c.nv_c, c.nv_s], d.nv), o('Hàng chính', [c.bh_c, c.nv_c], d.chinh), o('Hàng sale', [c.bh_s, c.nv_s], d.sale), { t: 'Giá bán mỗi cái', s: ng(all.sl ? all.dt / all.sl : null), dv: 'nghìn', p: ptTu(all.sl ? all.dt / all.sl : null, d.tong?.gia_t11), m1: `tháng 11: ${ng(d.tong?.gia_t11)}`, m2: `${so(all.sl)} cái mỗi ngày` }],
    ve: () => {
      const K = []; g.y -= 5; ghi(g, 'Trung bình mỗi ngày của 7 ngày gần nhất, tính cửa hàng, chưa gồm đội sale.');
      const nh = [['bh_c', 'Mũ bảo hiểm hàng chính'], ['bh_s', 'Mũ bảo hiểm hàng sale'], ['nv_c', 'Nón vải hàng chính'], ['nv_s', 'Nón vải hàng sale']].map(([k, t]) => ({ k, ...(mang(d.nhom).find((x) => x.k === k) || {}), ten: t, _n: c[k] })).filter((x) => x._n);
      K.push(() => { if (nh.length) { const mx = Math.max(...nh.map((x) => x._n.dt)), ds = [...nh, { ...(d.tong || {}), ten: 'Tổng cửa hàng', _n: all }]; tieu(g, 'Bốn nhóm hàng của cửa hàng'); bang(g, [{ t: 'Nhóm hàng', w: '*', v: (x) => ({ s: x.ten, k: 'S' }) }, { t: 'Triệu', w: 36, a: 'r', nhom: 'Ngày báo cáo', v: (x) => tr(x.dt) }, { t: 'Cái', w: 28, a: 'r', nhom: 'Ngày báo cáo', v: (x) => so(x.sl) }, { t: 'Triệu', w: 38, a: 'r', nhom: 'TB 7 ngày', v: (x) => ({ s: tr(x._n.dt), k: 'B' }) }, { t: '', w: 44, nhom: 'TB 7 ngày', v: () => '', ve: (q, x, a, y, w, hh) => thanhO(q, x._n.dt, mx, a + 3, y, w - 5, hh, MAU_NHOM[x.k]) }, { t: 'Cái', w: 28, a: 'r', nhom: 'TB 7 ngày', v: (x) => so(x._n.sl) }, { t: 'Tỷ trọng', w: 34, a: 'r', nhom: 'TB 7 ngày', v: (x) => phan((x._n.dt / all.dt) * 100) }, { t: 'Triệu', w: 38, a: 'r', nhom: 'Tháng 11', v: (x) => tr(x.dt_t11) }, { t: 'Cái', w: 30, a: 'r', nhom: 'Tháng 11', v: (x) => so(x.sl_t11) }, { t: 'Tăng giảm', w: 44, a: 'r', v: (x) => (x.dt_t11 > 1e6 ? { s: pt(ptTu(x._n.dt, x.dt_t11)), m: mauPt(ptTu(x._n.dt, x.dt_t11)), k: 'S' } : 'mới bán') }], ds, { cao: 13, tong: 1 }); } });
      K.push(() => { if (mang(d.chuoi).length) { tieu(g, 'Doanh thu 4 nhóm hàng trong 35 ngày, triệu đồng', null, { can: 130 }); cotChong(g, d.chuoi, [{ k: 'bh_c', t: 'Mũ bảo hiểm hàng chính', m: MAU_NHOM.bh_c }, { k: 'bh_s', t: 'Mũ bảo hiểm hàng sale', m: MAU_NHOM.bh_s }, { k: 'nv_c', t: 'Nón vải hàng chính', m: MAU_NHOM.nv_c }, { k: 'nv_s', t: 'Nón vải hàng sale', m: MAU_NHOM.nv_s }], { h: 96 }); } });
      K.push(() => { if (mang(d.dong_bh).length || mang(d.dong_nv).length) { tieu(g, 'Bán theo dòng sản phẩm', null, { can: 190 }); haiBang(g, (x, r) => bangDong(g, d.dong_bh, 'Dòng mũ bảo hiểm', x, r), (x, r) => bangDong(g, d.dong_nv, 'Dòng nón vải', x, r)); } });
      K.push(() => { if (mang(d.gia).length) {
        const mx = Math.max(...d.gia.map((q) => n0(q.sl_tb))); tieu(g, 'Khách mua ở khoảng giá nào', null, { can: 110 });
        bang(g, [{ t: 'Khoảng giá mỗi cái', w: '*', v: (q) => ({ s: q.ten, k: 'S' }) }, { t: '7 ngày', w: 40, a: 'r', nhom: 'Cái / ngày', v: (q) => ({ s: sl1(q.sl_tb), k: 'B' }) }, { t: '', w: 92, nhom: 'Cái / ngày', ve: (q, z, x, y, w, h) => thanhO(q, z.sl_tb, mx, x + 3, y, w - 6, h) }, { t: 'Tháng 11', w: 42, a: 'r', nhom: 'Cái / ngày', v: (q) => sl1(q.sl_t11) }, { t: '7 ngày', w: 40, a: 'r', nhom: 'Tỷ trọng', v: (q) => phan(q.tt_sl) }, { t: 'Tháng 11', w: 42, a: 'r', nhom: 'Tỷ trọng', v: (q) => phan(q.tt_sl_t11) }, { t: 'Mũ', w: 36, a: 'r', nhom: '7 ngày, cái / ngày', v: (q) => sl1(q.sl_bh_tb) }, { t: 'Nón vải', w: 38, a: 'r', nhom: '7 ngày, cái / ngày', v: (q) => sl1(q.sl_nv_tb) }, { t: 'Hàng sale', w: 42, a: 'r', nhom: '7 ngày, cái / ngày', v: (q) => sl1(q.sl_sale_tb) }], d.gia_khac ? [...d.gia, { ten: d.gia_khac.ten, sl_tb: d.gia_khac.sl_n7, sl_t11: d.gia_khac.sl_t11 }] : d.gia, { cao: 12.6 });
      } });
      const laKet = (p) => /kết|snapback|jacket/i.test(`${p.loai || ''} ${p.ten || ''}`), khac = mang(d.top?.nv_khac).length ? d.top.nv_khac : mang(d.top?.nv_c).filter((p) => !laKet(p));
      [[d.top?.bh_c, 6, 'Mũ bảo hiểm hàng chính bán chạy'], [d.top?.bh_s, 8, 'Mũ bảo hiểm hàng sale bán chạy'], [d.ket, 6, 'Nón kết bán chạy'], [khac, 4, 'Nón vành và nón vải khác, hàng chính'], [mang(d.top?.nv_s), 4, 'Nón vải hàng sale bán chạy']].map(([a, n, t]) => [t, mang(a).slice(0, n)]).filter(([, x]) => x.length).forEach(([t, x], i) => K.push([() => { tieu(g, t, i ? null : `Xếp theo số cái bán ${ng7}. Tồn CH: tồn tại các cửa hàng. Kho: kho tổng. Đủ bán: tồn tại các cửa hàng chia cho số bán mỗi ngày, chữ đỏ là dưới 14 ngày.`, { can: i ? 72 : 96 }); theSp(g, x); }, i ? 72 : 96]));
      // mã tăng, giảm: hàng chính bên trái, hàng sale bên phải; chỉ một bên có mã giảm thì chia đều hai cột
      const tc = mang(d.tang_chinh).slice(0, 4), ts = mang(d.tang_sale).slice(0, 4), gc = mang(d.giam_chinh).slice(0, 6), gs = mang(d.giam_sale).slice(0, 6), G1 = 'T.11', G2 = '7 ngày trước', caoB = (a, b) => Math.max(a.length, b.length) * 22 + 40;
      K.push(() => { if (!tc.length && !ts.length) return; tieu(g, 'Mã tăng nhiều nhất', 'Hàng chính so với tháng 11, hàng sale so với 7 ngày trước đó. Xếp theo số tiền tăng mỗi ngày.', { can: caoB(tc, ts) + 34 }); haiBang(g, (x, r) => bangTang(g, tc, 'Tăng, hàng chính', x, r, G1), (x, r) => bangTang(g, ts, 'Tăng, hàng sale', x, r, G2)); });
      K.push(() => {
        const mot = !gc.length || !gs.length, a = mot ? (gc.length ? gc : gs) : gc, n = Math.ceil(a.length / 2), a1 = mot ? a.slice(0, n) : gc, a2 = mot ? a.slice(n) : gs, t = gc.length ? 'Giảm, hàng chính' : 'Giảm, hàng sale', q = gc.length ? G1 : G2; if (!a.length) return;
        tieu(g, 'Mã giảm nhiều nhất', `${[gc.length && 'Hàng chính so với tháng 11', gs.length && (gc.length ? 'hàng sale so với 7 ngày trước đó' : 'Hàng sale so với 7 ngày trước đó')].filter(Boolean).join(', ')}. Xếp theo số tiền giảm mỗi ngày.`, { can: caoB(a1, a2) + 34 }); haiBang(g, (x, r) => bangTang(g, a1, t, x, r, q), (x, r) => bangTang(g, a2, mot ? t : 'Giảm, hàng sale', x, r, mot ? q : G2));
      });
      xep(g, K);
    } });
}
/* ---------- tồn kho và phân bổ ---------- */
const TTT = { thieu: ['Thiếu', M.do], vua: ['Đủ', M.chu2], thua: ['Dư', M.vang] };
const oTt = (q, k, x, y, h) => { const t = TTT[k]; if (!t) return; if (k === 'thua') q.hop(x + 1.6, y + h / 2 - 2.6, 5.2, 5.2, M.vang); else dau(q, k === 'thieu' ? 'chu_y' : 'bt', x + 4.2, y + h / 2, 3); q.chu(t[0], x + 11, y + h / 2 + 3, { c: 8.8, k: 'S', m: t[1] }); };
// màu, size: tỷ lệ bán so với tỷ lệ tồn
function bangSo(g, ds, t, x, r, c1) {
  if (!ds.length) return; const mx = Math.max(...ds.flatMap((q) => [n0(q.ban_pt), n0(q.ton_pt)]));
  bang(g, [{ t, w: c1, ve: (q, z, a, y, w, h) => { let b = a; if (z.hex) { q.hop(b, y + h / 2 - 3.4, 7, 7, z.hex, { vien: M.keDam, dv: 0.4 }); b += 11; } q.chuVua(z.ten || z.k, b, y + h / 2 + 3.1, w - (b - a), { c: 9, k: 'S' }); } }, { t: 'Bán', w: 28, a: 'r', v: (q) => phan(q.ban_pt) }, { t: 'Tồn', w: 28, a: 'r', v: (q) => phan(q.ton_pt) }, { t: '', w: '*', ve: (q, z, a, y, w) => { const f = (w - 6) / mx; q.hop(a + 3, y + 2.4, n0(z.ban_pt) * f, 3.8, M.teal); q.hop(a + 3, y + 7, n0(z.ton_pt) * f, 3.8, M.xamNhat); } }, { t: 'Tình trạng', w: 46, ve: (q, z, a, y, w, h) => oTt(q, z.tt, a, y, h) }], ds, { x, r, cao: 13, lap: false });
}
export function phanTon(g, bk, bc, stt) {
  const d = bk.ton; if (!d?.tong) return; const t = d.tong, cn = mang(d.kv_ds).find((x) => x.ma === 'TONG');
  phanKhung(g, { so: stt, ten: 'Tồn kho và phân bổ', can: 215, nhan: bc.nhan?.ton, ket: bc.ket?.ton,
    o: [{ t: 'Tồn tại cửa hàng', s: so(t.ton), dv: 'cái', m1: `đang đi đường: ${so(t.dang_di)}`, m2: `kho chưa xuất: ${so(t.cho_xuat)}` }, { t: 'Mũ bảo hiểm đủ bán', s: so(t.du_bh), dv: 'ngày', m1: `bán ${so(t.ban_bh)} cái / ngày`, m2: cn ? `cả nước: ${so(cn.du_bh)} ngày` : '' }, { t: 'Nón vải đủ bán', s: so(t.du_nv), dv: 'ngày', m1: `bán ${so(t.ban_nv)} cái / ngày`, m2: cn ? `cả nước: ${so(cn.du_nv)} ngày` : '' }, { t: 'Thiếu / đủ / dư', s: `${so(t.thieu)} / ${so(t.vua)} / ${so(t.thua)}`, m1: 'số cửa hàng', m2: `thiếu mũ: ${so(t.thieu_bh)} nơi` }, { t: 'Mã hết vẫn bán đều', s: phan(t.het_pt, 1), m1: `${so(t.het)} lượt mã tại nơi bán`, m2: `mất ~${tr(t.mat_ngay)} triệu / ngày` }],
    ve: () => {
      const K = [];
      K.push(() => { if (mang(d.nhom).length) { tieu(g, 'Tồn và sức bán của 4 nhóm hàng'); bang(g, [{ t: 'Nhóm hàng', w: '*', v: (x) => ({ s: x.ten, k: 'S' }) }, { t: 'Cái', w: 42, a: 'r', nhom: 'Tồn tại cửa hàng', v: (x) => so(x.ton) }, { t: 'Tỷ trọng', w: 38, a: 'r', nhom: 'Tồn tại cửa hàng', v: (x) => phan(x.ton_pt) }, { t: 'Cái / ngày', w: 40, a: 'r', nhom: 'Sức bán', v: (x) => sl1(x.ban) }, { t: 'Tỷ trọng', w: 38, a: 'r', nhom: 'Sức bán', v: (x) => phan(x.ban_pt) }, { t: 'Đủ bán, ngày', w: 44, a: 'r', v: (x) => ({ s: duNgay(x.du), k: 'B', m: mauDu(x.du) }) }, { t: 'Đã lập phiếu', w: 44, a: 'r', v: (x) => so(x.ve) }, { t: 'Kho tổng còn', w: 48, a: 'r', v: (x) => so(x.kho) }], d.nhom, { cao: 13 }); } });
      const k = mang(d.kv_ds); K.push(() => { if (k.length) { tieu(g, 'Khu vực nào đủ hàng, khu vực nào thiếu'); bang(g, [{ t: 'Khu vực', w: '*', v: (x) => ({ s: x.ten, k: x.la_kv ? 'B' : 'S', m: x.la_kv ? M.teal : M.chu }) }, { t: 'Cửa hàng', w: 42, a: 'r', v: (x) => so(x.so_ch) }, { t: 'Tồn / cửa hàng', w: 48, a: 'r', v: (x) => so(x.ton_ch) }, { t: 'Bán / ngày / cửa hàng', w: 56, a: 'r', v: (x) => gio1(x.ban_ch) }, { t: 'Mũ', w: 32, a: 'r', nhom: 'Đủ bán, ngày', v: (x) => ({ s: so(x.du_bh), k: 'B' }) }, { t: 'Nón vải', w: 38, a: 'r', nhom: 'Đủ bán, ngày', v: (x) => so(x.du_nv) }, { t: 'Thiếu', w: 32, a: 'r', nhom: 'Số cửa hàng', v: (x) => ({ s: so(x.thieu), m: M.do, k: 'S' }) }, { t: 'Đủ', w: 28, a: 'r', nhom: 'Số cửa hàng', v: (x) => so(x.vua) }, { t: 'Dư', w: 28, a: 'r', nhom: 'Số cửa hàng', v: (x) => so(x.thua) }, { t: 'Mã hết', w: 38, a: 'r', v: (x) => phan(x.het_pt, 1) }, { t: 'Đã lập phiếu', w: 42, a: 'r', v: (x) => so(x.ve) }], k, { cao: 13, tong: k[k.length - 1].ma === 'TONG' ? 1 : 0, nen: (x) => (x.la_kv ? '#F1F7F6' : null) }); } });
      const m = mang(d.mau), z = mang(d.size); K.push(() => { if (m.length || z.length) {
        tieu(g, 'Mũ bảo hiểm: màu và size nào thiếu so với sức bán', 'Tỷ lệ trong số cái bán và trong số cái tồn của khu vực. Bán nhiều hơn tồn là thiếu, tồn nhiều hơn bán là dư. Màu và size vừa đủ không in.', { can: 160 }); chuGiai(g, [['Tỷ lệ bán', M.teal], ['Tỷ lệ tồn', M.xamNhat]]);
        const lay = (n) => [...m.map((q) => ({ ...q, ten: `Màu ${String(q.ten || q.k).toLowerCase()}` })), ...z.map((q) => ({ ...q, ten: `Size ${q.ten || q.k}` }))].filter((q) => q.nhom === n && q.tt !== 'vua' && Math.max(n0(q.ban_pt), n0(q.ton_pt)) >= 2), c1 = lay('C'), s1 = lay('S'); g.can(30 + Math.max(c1.length, s1.length) * 13);
        haiBang(g, (x, r) => bangSo(g, c1, 'Hàng chính', x, r, 80), (x, r) => bangSo(g, s1, 'Hàng sale', x, r, 80));
      } });
      K.push(() => { if (mang(d.ma_het).length) {
        tieu(g, 'Mã đang bán đều mà hết hàng tại cửa hàng', 'Trong 28 ngày bán từ 2 cái trở lên ở ít nhất 2 ngày khác nhau, nay hết size.', { can: 110 });
        bang(g, [{ t: '', w: 27, ve: (q, p, a, y, w, hh) => oAnh(q, p.mm, a, y + 1.5, hh - 3) }, { t: 'Sản phẩm', w: 126, ve: (q, p, a, y, w) => { q.chuVua(p.ten || p.mm, a, y + 11, w, { c: 8.8, k: 'S' }); q.chuVua(`${p.mm}${p.mau ? ', ' + p.mau.toLowerCase() : ''}, ${String(p.size || '').split(',').length > 3 ? '' : 'size '}${p.size}`, a, y + 21.5, w, { c: 8.5, m: M.chu2 }); } }, { t: 'Nơi hết', w: 30, a: 'r', v: (p) => ({ s: so(p.so_ch), k: 'B', m: M.do }) }, { t: 'Kho tổng', w: 38, a: 'r', v: (p) => ({ s: so(p.kho), m: n0(p.kho) <= 0 ? M.do : M.chu }) }, { t: 'Đã lập phiếu', w: 38, a: 'r', v: (p) => so(p.ve) }, { t: '', w: 4 }, { t: 'Cửa hàng đang hết', w: 183, nhieu: true, toi: 2, v: (p) => ({ s: dsVua(g, mang(p.noi).map((q) => `${ten(q.ten)} (${q.size})`), 178, 8.6, 2, n0(p.so_ch)), c: 8.6 }) }, { t: 'Đã xử lý tới đâu', w: '*', nhieu: true, toi: 2, v: (p) => ({ s: p.viec === 'cho_kho_xuat' ? 'Có phiếu, kho chưa xuất' : p.viec_chu || '', c: 8.6, m: M.chu2 }) }], d.ma_het.slice(0, 8), { cao: 26 });
      } });
      const duMu = (c) => { const v = n0(c.ton_doi) ? c.du_gop : c.du_bh; return coSo(v) ? Number(v) : 9e9; }, ds = [...mang(d.ch)].sort((a, b) => duMu(a) - duMu(b)); K.push([() => { if (ds.length) {
        const codoi = ds.some((c) => n0(c.ton_doi)); tieu(g, `Tồn kho ${ds.length} cửa hàng, nơi mũ đủ bán ít ngày nhất xếp trước`, 'Đủ bán tính bằng ngày, chưa cộng hàng đã lập phiếu. Đang đi: đã xuất kho. Chưa xuất: kho mới lập phiếu. Cửa hàng có đội sale thì cột “Đủ bán gộp” tính cả tồn và sức bán của đội.', { can: 170 }); const N1 = 'Mũ bảo hiểm', N2 = 'Nón vải', oS = (k, n2) => ({ t: 'Tình trạng', w: 42, nhom: n2, ve: (q, c, x, y, w, hh) => oTt(q, c[k], x, y, hh) }), sk = (v) => (n0(v) ? so(v) : '');
        bang(g, [{ t: 'Cửa hàng', w: '*', v: (c) => ({ s: ten(c.ten), k: 'S' }) }, oS('tt_bh', N1), { t: 'Tồn', w: 29, a: 'r', nhom: N1, v: (c) => ({ s: so(c.bh), k: 'B' }) }, { t: 'Bán / ngày', w: 30, a: 'r', nhom: N1, v: (c) => gio1(c.ban_bh) }, { t: 'Đủ bán', w: 32, a: 'r', nhom: N1, v: (c) => ({ s: duNgay(c.du_bh), m: mauDu(c.du_bh), k: 'S' }) }, { t: 'Đang đi', w: 28, a: 'r', nhom: N1, v: (c) => sk(c.di_bh) }, { t: 'Chưa xuất', w: 32, a: 'r', nhom: N1, v: (c) => sk(c.cho_bh) }, { t: '', w: 5 }, oS('tt_nv', N2), { t: 'Tồn', w: 29, a: 'r', nhom: N2, v: (c) => ({ s: so(c.nv), k: 'B' }) }, { t: 'Đủ bán', w: 34, a: 'r', nhom: N2, v: (c) => ({ s: duNgay(c.du_nv), m: mauDu(c.du_nv), k: 'S' }) }, codoi && { t: 'Tồn', w: 32, a: 'r', nhom: 'Đội sale', v: (c) => sk(c.ton_doi) }, codoi && { t: 'Đủ bán gộp', w: 36, a: 'r', nhom: 'Đội sale', v: (c) => (n0(c.ton_doi) ? { s: duNgay(c.du_gop), m: mauDu(c.du_gop), k: 'S' } : '') }, { t: 'Mã hết', w: 25, a: 'r', v: (c) => (n0(c.het) ? { s: so(c.het), m: M.do } : '') }], ds, { cao: 10.6, c: 8.7 }); if (mang(d.cach_tinh).length) ghi(g, d.cach_tinh.slice(0, 3).join(' '));
      } }, 150]);
      xep(g, K);
    } });
}
