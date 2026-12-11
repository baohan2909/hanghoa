// NEW - 3.187.0: QUẢN TRỊ — dựng số liệu dùng chung cho màn + báo cáo in (SQL 330: fn_qt_tong)
//   Ba khối bán: Cửa hàng (CH + điểm bán DB; tách bán chính / sale tại cửa hàng) · Online (kênh, sàn) · Đội sale (mỗi đội = 1 cửa hàng)
//   Quy ước: mọi tổng doanh thu / số lượng KHÔNG gồm Phụ kiện (PK hiện riêng) — README quy tắc 2.
import { fmt, tien, tbN, tbTien, tyLe, ngayVN, ngayNgan, kenhTen, kenhMau, NGANH } from '../../lib/bao-cao/hangSo.js';

export { fmt, tien, tbN, tbTien, tyLe, ngayVN, ngayNgan, kenhTen, kenhMau, NGANH };
export const n0 = (v) => Number(v) || 0;
export const pt = (a, b) => (n0(b) > 0 ? ((n0(a) / n0(b)) * 100).toLocaleString('vi', { maximumFractionDigits: 1 }) + '%' : '—');
export const ptLech = (moi, cu) => { const v = tyLe(n0(moi), n0(cu)); return v == null ? 'mới' : (v > 0 ? '+' : v < 0 ? '−' : '±') + Math.abs(v).toLocaleString('vi', { maximumFractionDigits: 1 }) + '%'; };

export const KHOI = {
  CH: { ten: 'Cửa hàng', mau: '#1F6FA8' },
  ONL: { ten: 'Online', mau: '#2FA597' },
  DOI: { ten: 'Đội sale', mau: '#B98F3A' },
};
// 4 "kênh bán" lãnh đạo theo dõi — thứ tự cố định trên mọi màn và báo cáo
// 3.190.0: đổi màu — bộ 4 màu đã kiểm cho người mù màu (lam · cam · xanh ngọc · vàng đồng), không tím, không đỏ
export const KENH_BAN = [
  { k: 'ch_chinh', ten: 'Cửa hàng · bán chính', ngan: 'CH bán chính', mau: '#1F6FA8', loc: (r) => r.khoi === 'CH' && r.loai === 'chinh' },
  { k: 'ch_sale', ten: 'Cửa hàng · sale tại cửa hàng', ngan: 'CH sale', mau: '#D9822B', loc: (r) => r.khoi === 'CH' && r.loai === 'sale' },
  { k: 'onl', ten: 'Online · kênh và sàn', ngan: 'Online', mau: '#2FA597', loc: (r) => r.khoi === 'ONL' },
  { k: 'doi', ten: 'Đội sale triển khai', ngan: 'Đội sale', mau: '#B98F3A', loc: (r) => r.khoi === 'DOI' },
];
export const NGANH_DS = ['BH', 'NV', 'PK', '?'];
export const MAU_NGANH = { BH: '#1E5F63', NV: '#3FB6A8', PK: '#CBA45A', '?': '#A7B0BF' };
export const SAN = new Set(['48', '42', '41', '43', '45', '50', '51', '60']);
export const nhomKenh = (k) => (SAN.has(String(k)) ? 'Sàn TMĐT' : 'Web · Facebook · Zalo');
export const laDb = (ma) => String(ma || '').startsWith('DB');

const ROI = { sl: 0, dt: 0, sl_tra: 0, dt_tra: 0, sl_dg: 0, dt_ch: 0 };
export const cong = (ds, loc = () => true) => ds.reduce((o, r) => (loc(r) ? {
  sl: o.sl + r.sl, dt: o.dt + r.dt, sl_tra: o.sl_tra + r.sl_tra, dt_tra: o.dt_tra + r.dt_tra, sl_dg: o.sl_dg + r.sl_dg, dt_ch: o.dt_ch + r.dt_ch,
} : o), { ...ROI });
const khongPk = (r) => r.nganh !== 'PK';

// Chuẩn hoá mảng gọn từ máy chủ thành đối tượng
export function chuan(d) {
  if (!d) return null;
  const ky = (d.ky || []).map(([khoi, dv, nganh, loai, sl, dt, sl_tra, dt_tra, sl_dg, dt_ch]) => ({
    khoi, dv, nganh, loai, sl: n0(sl), dt: n0(dt), sl_tra: n0(sl_tra), dt_tra: n0(dt_tra), sl_dg: n0(sl_dg), dt_ch: n0(dt_ch) }));
  const ky0 = (d.ky0 || []).map(([khoi, dv, nganh, loai, sl, dt]) => ({ khoi, dv, nganh, loai, sl: n0(sl), dt: n0(dt), sl_tra: 0, dt_tra: 0, sl_dg: 0, dt_ch: 0 }));
  const don = new Map((d.don || []).map(([khoi, dv, so, huy]) => [khoi + ':' + dv, { so: n0(so), huy: n0(huy) }]));
  const don0 = new Map((d.don0 || []).map(([khoi, dv, so]) => [khoi + ':' + dv, n0(so)]));
  const ngay = (d.ngay || []).map(([ng, khoi, loai, nganh, sl, dt]) => ({ ngay: ng, khoi, loai, nganh, sl: n0(sl), dt: n0(dt) }));
  return { ...d, ky, ky0, don, don0, ngayDs: ngay, n: d.so_ngay || 1 };
}

// Tổng 4 kênh bán + toàn bộ (không PK) + PK riêng
export function tongKenh(c) {
  const ds = KENH_BAN.map((k) => ({ ...k, x: cong(c.ky, (r) => k.loc(r) && khongPk(r)), x0: cong(c.ky0, (r) => k.loc(r) && khongPk(r)) }));
  const tong = cong(c.ky, khongPk), tong0 = cong(c.ky0, khongPk);
  const pk = cong(c.ky, (r) => r.nganh === 'PK'), pk0 = cong(c.ky0, (r) => r.nganh === 'PK');
  return { ds, tong, tong0, pk, pk0 };
}

// Theo ngày: mỗi ngày 4 phần (không PK)
export function theoNgay(c) {
  const m = new Map();
  for (const r of c.ngayDs) {
    if (r.nganh === 'PK') continue;
    const x = m.get(r.ngay) || { ngay: r.ngay, dt: 0, sl: 0, ch_chinh: 0, ch_sale: 0, onl: 0, doi: 0 };
    const k = KENH_BAN.find((kb) => kb.loc(r));
    if (k) x[k.k] += r.dt;
    x.dt += r.dt; x.sl += r.sl;
    m.set(r.ngay, x);
  }
  return [...m.values()].sort((a, b) => (a.ngay < b.ngay ? -1 : 1));
}

// Ma trận kênh bán × ngành
export function maTran(c) {
  return KENH_BAN.map((k) => {
    const o = { ...k };
    for (const g of NGANH_DS) { const x = cong(c.ky, (r) => k.loc(r) && r.nganh === g); o[g] = x; }
    return o;
  });
}

// Theo đơn vị bán (cửa hàng / đội / kênh) trong 1 khối
export function theoDv(c, khoi) {
  const m = new Map();
  const lay = (dv) => {
    if (!m.has(dv)) {
      const ten = khoi === 'ONL' ? kenhTen(dv) : (c.dv?.[dv]?.[0] || dv);
      m.set(dv, { dv, ten, kv: khoi === 'ONL' ? nhomKenh(dv) : (c.dv?.[dv]?.[1] || ''), hd: khoi === 'ONL' ? true : c.dv?.[dv]?.[2] !== false,
        dt: 0, sl: 0, dt0: 0, sl0: 0, dt_chinh: 0, dt_sale: 0, sl_sale: 0, BH: 0, NV: 0, PK: 0, '?': 0, dt_pk: 0,
        sl_tra: 0, dt_tra: 0, sl_dg: 0, dt_ch: 0 });
    }
    return m.get(dv);
  };
  for (const r of c.ky) {
    if (r.khoi !== khoi) continue;
    const x = lay(r.dv);
    x[r.nganh] = (x[r.nganh] || 0) + r.sl;
    x.sl_tra += r.sl_tra; x.dt_tra += r.dt_tra; x.sl_dg += r.sl_dg; x.dt_ch += r.dt_ch;
    if (r.nganh === 'PK') { x.dt_pk += r.dt; continue; }
    x.dt += r.dt; x.sl += r.sl;
    if (r.loai === 'sale') { x.dt_sale += r.dt; x.sl_sale += r.sl; } else x.dt_chinh += r.dt;
  }
  for (const r of c.ky0) {
    if (r.khoi !== khoi || r.nganh === 'PK') continue;
    const x = lay(r.dv); x.dt0 += r.dt; x.sl0 += r.sl;
  }
  // đơn vị đang hoạt động mà chưa bán đồng nào trong kỳ vẫn phải hiện (để kiểm soát)
  if (khoi !== 'ONL') {
    for (const [ma, v] of Object.entries(c.dv || {})) {
      if (v?.[2] === false) continue;
      const hop = khoi === 'DOI' ? ma.startsWith('DO') : (ma.startsWith('CH') || ma.startsWith('DB'));
      if (hop && c.cuoi?.[khoi + ':' + ma]) lay(ma);
    }
  }
  return [...m.values()].map((x) => {
    const dn = c.don.get(khoi + ':' + x.dv) || { so: 0, huy: 0 };
    return { ...x, so_don: dn.so, don_huy: dn.huy, so_don0: c.don0.get(khoi + ':' + x.dv) || 0,
      tb: x.dt / c.n, tb_sl: x.sl / c.n, gtd: dn.so ? x.dt / dn.so : 0, ty_sale: x.dt ? x.dt_sale / x.dt : 0,
      lech: tyLe(x.dt, x.dt0), cuoi: c.cuoi?.[khoi + ':' + x.dv] || null,
      ty_tra: x.dt + x.dt_tra > 0 ? x.dt_tra / (x.dt + x.dt_tra) : 0 };
  }).sort((a, b) => b.dt - a.dt);
}

// NEW - 3.190.0: gộp đơn vị theo khu vực (cửa hàng / đội) — để lãnh đạo xem nhanh vùng nào mạnh, yếu
export function theoKv(ds, n) {
  const m = new Map();
  for (const x of ds) {
    const k = x.kv || 'Chưa có khu vực';
    const o = m.get(k) || { kv: k, so: 0, co_ban: 0, dt: 0, sl: 0, dt0: 0, dt_sale: 0 };
    o.so += 1; if (x.dt > 0) o.co_ban += 1;
    o.dt += x.dt; o.sl += x.sl; o.dt0 += x.dt0; o.dt_sale += x.dt_sale;
    m.set(k, o);
  }
  return [...m.values()].map((o) => ({ ...o, tb: o.dt / n, tb_sl: o.sl / n, tb_dv: o.co_ban ? o.dt / o.co_ban / n : 0,
    lech: tyLe(o.dt, o.dt0), ty_sale: o.dt ? o.dt_sale / o.dt : 0 })).sort((a, b) => b.dt - a.dt);
}

// Theo ngành × khối
export function theoNganh(c) {
  return NGANH_DS.map((g) => {
    const o = { nganh: g, ten: NGANH[g] };
    const t = cong(c.ky, (r) => r.nganh === g), t0 = cong(c.ky0, (r) => r.nganh === g);
    Object.assign(o, { dt: t.dt, sl: t.sl, dt0: t0.dt, sl0: t0.sl, gia: t.sl > 0 ? t.dt / t.sl : 0,
      dt_sale: cong(c.ky, (r) => r.nganh === g && r.loai === 'sale').dt });
    for (const k of ['CH', 'ONL', 'DOI']) { const x = cong(c.ky, (r) => r.nganh === g && r.khoi === k); o[k + '_dt'] = x.dt; o[k + '_sl'] = x.sl; }
    return o;
  }).filter((o) => o.sl || o.dt || o.sl0);
}

// Tháng hiện tại: đã đạt, mục tiêu, dự báo cuối tháng theo nhịp TB / ngày
export function thangNay(c) {
  const t = c.thang || {};
  const qua = Math.max(1, n0(t.so_ngay_qua)), tong = Math.max(qua, n0(t.so_ngay_thang));
  const k = t.khoi || {}, mt = t.muc_tieu || {};
  const dong = ['TONG', 'CH', 'ONL', 'DOI'].map((kh) => {
    const dt = kh === 'TONG' ? ['CH', 'ONL', 'DOI'].reduce((s, x) => s + n0(k[x]?.dt), 0) : n0(k[kh]?.dt);
    const sl = kh === 'TONG' ? ['CH', 'ONL', 'DOI'].reduce((s, x) => s + n0(k[x]?.sl), 0) : n0(k[kh]?.sl);
    const muc = mt[kh] || null;
    const du = (dt / qua) * tong, duSl = (sl / qua) * tong;
    return { khoi: kh, ten: kh === 'TONG' ? 'Toàn công ty' : KHOI[kh].ten, dt, sl, du, duSl, muc,
      dat: muc?.dt ? dt / n0(muc.dt) : null, datDu: muc?.dt ? du / n0(muc.dt) : null,
      datSl: muc?.sl ? sl / n0(muc.sl) : null, canNgay: muc?.dt && tong > qua ? Math.max(0, n0(muc.dt) - dt) / (tong - qua) : null };
  });
  return { tu: t.tu, den: t.den, qua, tong, dong };
}

// ===== KIỂM SOÁT: tự soi số liệu, trả về danh sách cảnh báo (do = cần xử lý ngay · vang = cần xem · xanh = ổn) =====
export function canhBao(c) {
  const out = [];
  const hom = c.hom_nay;
  // 3.190.0: tính theo UTC — bản cũ đổi giờ máy (UTC+7) sang ISO nên lùi thêm 1 ngày, cảnh báo trễ dữ liệu bị chậm 1 ngày
  const truNgay = (iso, n) => { const x = new Date(String(iso).slice(0, 10) + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() - n); return x.toISOString().slice(0, 10); };
  const qua = truNgay(hom, 1);
  // 1. Độ trễ dữ liệu
  const dl = c.du_lieu || {};
  for (const [k, ten] of [['CH', 'Bán cửa hàng'], ['DOI', 'Bán đội sale'], ['ONL', 'Đơn online']]) {
    if (!dl[k]) out.push({ muc: 'do', nhom: 'Dữ liệu', tieu: `${ten}: không có số bán 30 ngày gần nhất`, chi: 'Kiểm tra lại đồng bộ.' });
    else if (dl[k] < qua) out.push({ muc: 'do', nhom: 'Dữ liệu', tieu: `${ten}: số mới nhất ngày ${ngayVN(dl[k])}`, chi: 'Thiếu số của hôm qua — các tổng đang thấp hơn thực tế.' });
  }
  const lm = Object.entries(dl.lam_moi || {}).map(([, v]) => v).sort()[0];
  if (lm && Date.now() - Date.parse(lm) > 90 * 60 * 1000) out.push({ muc: 'vang', nhom: 'Dữ liệu', tieu: 'Bảng tổng hợp chưa làm mới hơn 90 phút', chi: `Lần làm mới gần nhất ${new Date(lm).toLocaleString('vi')}.` });
  // 2. Cửa hàng / đội đang hoạt động mà không bán
  for (const khoi of ['CH', 'DOI']) {
    const ds = theoDv(c, khoi);
    const ten = khoi === 'CH' ? 'Cửa hàng' : 'Đội sale';
    const nghi = ds.filter((x) => x.hd && x.cuoi && x.cuoi < truNgay(hom, 2) && x.cuoi >= truNgay(hom, 30));
    if (nghi.length) out.push({ muc: khoi === 'CH' ? 'do' : 'vang', nhom: ten, tieu: `${nghi.length} ${ten.toLowerCase()} không có số bán từ 3 ngày trở lên`,
      chi: 'Đã từng bán trong 30 ngày qua nhưng gần đây không có số — kiểm tra đóng cửa, nghỉ, hay thiếu đồng bộ.',
      ds: nghi.sort((a, b) => (a.cuoi < b.cuoi ? -1 : 1)).map((x) => `${x.ten} · bán cuối ${ngayVN(x.cuoi)}`) });
    // giảm mạnh so kỳ trước
    const giam = ds.filter((x) => x.dt0 >= 5e6 * Math.max(1, c.n / 7) && x.lech != null && x.lech <= -40);
    if (giam.length) out.push({ muc: 'vang', nhom: ten, tieu: `${giam.length} ${ten.toLowerCase()} giảm từ 40% so với kỳ trước`,
      chi: `So ${c.n} ngày đang xem với ${c.n} ngày liền trước.`, ds: giam.sort((a, b) => a.lech - b.lech).map((x) => `${x.ten} · ${tien(x.dt0)} → ${tien(x.dt)} (${ptLech(x.dt, x.dt0)})`) });
    // trả hàng cao
    const tra = ds.filter((x) => x.sl_tra >= 3 && x.ty_tra >= 0.05);
    if (tra.length) out.push({ muc: 'vang', nhom: ten, tieu: `${tra.length} ${ten.toLowerCase()} có hàng trả lại từ 5% doanh thu`,
      chi: 'Dòng bán âm (trả / đổi). Đối chiếu lý do với cửa hàng.', ds: tra.sort((a, b) => b.ty_tra - a.ty_tra).map((x) => `${x.ten} · trả ${fmt(x.sl_tra)} cái, ${tien(x.dt_tra)} (${pt(x.dt_tra, x.dt + x.dt_tra)})`) });
  }
  // 3. Bán dưới 70% giá niêm yết mà không phải hàng sale
  const dg = ['CH', 'DOI', 'ONL'].flatMap((k) => theoDv(c, k).filter((x) => x.sl_dg > 0).map((x) => ({ ...x, khoi: k })));
  if (dg.length) {
    const tsl = dg.reduce((s, x) => s + x.sl_dg, 0), tch = dg.reduce((s, x) => s + x.dt_ch, 0);
    out.push({ muc: tch >= 5e6 ? 'do' : 'vang', nhom: 'Giá bán', tieu: `${fmt(tsl)} cái bán dưới 70% giá niêm yết (không phải hàng sale)`,
      chi: `Chênh so với giá niêm yết ${tien(tch)}. Kiểm tra mã giảm giá, nhập sai giá hoặc hàng sale chưa khai báo.`,
      ds: dg.sort((a, b) => b.dt_ch - a.dt_ch).slice(0, 15).map((x) => `${KHOI[x.khoi].ten} · ${x.ten} · ${fmt(x.sl_dg)} cái, chênh ${tien(x.dt_ch)}`) });
  }
  // 4. Online: huỷ / hoàn / thất bại cao theo kênh
  const onl = theoDv(c, 'ONL').filter((x) => x.dt + x.dt_tra >= 3e6 && x.ty_tra >= 0.15);
  if (onl.length) out.push({ muc: 'vang', nhom: 'Online', tieu: `${onl.length} kênh có huỷ / hoàn từ 15% giá trị đơn`,
    chi: 'Tính theo giá trị đơn huỷ, hoàn, thất bại trên tổng giá trị đơn.', ds: onl.sort((a, b) => b.ty_tra - a.ty_tra).map((x) => `${x.ten} · ${pt(x.dt_tra, x.dt + x.dt_tra)} (${tien(x.dt_tra)})`) });
  // 5. Ngành chưa rõ
  const ro = cong(c.ky, (r) => r.nganh === '?'), tong = cong(c.ky);
  if (ro.sl > 0) out.push({ muc: ro.sl / Math.max(1, tong.sl) > 0.01 ? 'vang' : 'xanh', nhom: 'Dữ liệu', tieu: `${fmt(ro.sl)} cái chưa rõ ngành hàng (${tien(ro.dt)})`,
    chi: 'Mã chưa có ngành trong danh mục — không vào được báo cáo theo ngành.' });
  // 6. Tháng này so với mục tiêu
  const th = thangNay(c);
  for (const x of th.dong) {
    if (x.datDu != null && x.datDu < 0.95) out.push({ muc: x.datDu < 0.85 ? 'do' : 'vang', nhom: 'Mục tiêu', tieu: `${x.ten}: dự báo đạt ${Math.round(x.datDu * 100)}% mục tiêu tháng`,
      chi: `Đã đạt ${tien(x.dt)} / ${tien(x.muc.dt)}. Cần TB ${tien(x.canNgay)} / ngày cho ${th.tong - th.qua} ngày còn lại.` });
  }
  if (!th.dong.some((x) => x.muc)) out.push({ muc: 'xanh', nhom: 'Mục tiêu', tieu: 'Tháng này chưa đặt mục tiêu', chi: 'Đặt ở thẻ Cài đặt để theo dõi tiến độ và dự báo.' });
  const thu = { do: 0, vang: 1, xanh: 2 };
  return out.sort((a, b) => thu[a.muc] - thu[b.muc]);
}

// Các câu "Điểm chính" (màn + báo cáo in)
export function diemChinh(c) {
  if (!c) return [];
  const { ds, tong, tong0, pk } = tongKenh(c);
  const cau = [`Doanh thu ${tien(tong.dt)} (không gồm phụ kiện), TB ${tbTien(tong.dt, c.n)} / ngày, ${ptLech(tong.dt, tong0.dt)} so với ${c.n} ngày liền trước; bán ${fmt(tong.sl)} cái, TB ${tbN(tong.sl, c.n)} cái / ngày.`];
  const xep = [...ds].sort((a, b) => b.x.dt - a.x.dt);
  cau.push('Tỷ trọng: ' + xep.map((k) => `${k.ngan} ${pt(k.x.dt, tong.dt)}`).join(' · ') + '.');
  const tang = [...ds].filter((k) => k.x0.dt > 0).sort((a, b) => tyLe(b.x.dt, b.x0.dt) - tyLe(a.x.dt, a.x0.dt));
  if (tang.length > 1) cau.push(`Tăng tốt nhất: ${tang[0].ngan} (${ptLech(tang[0].x.dt, tang[0].x0.dt)}); yếu nhất: ${tang[tang.length - 1].ngan} (${ptLech(tang[tang.length - 1].x.dt, tang[tang.length - 1].x0.dt)}).`);
  if (pk.sl) cau.push(`Phụ kiện tính riêng: ${fmt(pk.sl)} cái, ${tien(pk.dt)}.`);
  const th = thangNay(c).dong[0];
  if (th.muc?.dt) cau.push(`Tháng này đạt ${tien(th.dt)} / mục tiêu ${tien(th.muc.dt)} (${Math.round(th.dat * 100)}%), dự báo cuối tháng ${tien(th.du)} (${Math.round(th.datDu * 100)}%).`);
  else cau.push(`Tháng này đạt ${tien(th.dt)}, theo nhịp hiện tại dự báo cuối tháng ${tien(th.du)}.`);
  const cb = canhBao(c).filter((x) => x.muc === 'do');
  if (cb.length) cau.push(`${cb.length} điểm cần xử lý ngay: ${cb.slice(0, 3).map((x) => x.tieu).join('; ')}.`);
  return cau;
}
