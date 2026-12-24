// NEW - 3.243.0: BÁO CÁO AI — phần lõi 1/4: lấy số theo đường dẫn trong gói, định dạng số tiếng Việt, nhãn chỉ số.
// JS thuần (không React, không DOM, không npm): dùng chung cho trang đọc (trình duyệt) và máy dựng PDF (Edge Function / Deno).

export const n0 = (v) => { const x = Number(v); return Number.isFinite(x) ? x : 0; };
export const coSo = (v) => v != null && v !== '' && typeof v !== 'boolean' && Number.isFinite(Number(v));

/* ---------- số kiểu Việt Nam (không dùng toLocaleString để kết quả giống nhau ở mọi nơi) ---------- */
export function so(v, le = 0) {
  if (!coSo(v)) return '—';
  const x = Number(v), [n, t] = Math.abs(x).toFixed(le).split('.');
  const am = x < 0 && Number(Math.abs(x).toFixed(le)) !== 0;
  return (am ? '−' : '') + n.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + (t && Number(t) !== 0 ? ',' + t.replace(/0+$/, '') : '');
}
export const soCd = (v, le = 1) => { if (!coSo(v)) return '—'; const s = so(v, le); return s.includes(',') ? s + '0'.repeat(Math.max(0, le - s.split(',')[1].length)) : s + (le ? ',' + '0'.repeat(le) : ''); };   // cố định số lẻ (cột bảng)
// tiền: { so, dv } để vẽ số lớn + đơn vị nhỏ; tien() trả một chuỗi
export function tienTach(d) {
  if (!coSo(d)) return { so: '—', dv: '' };
  const a = Math.abs(Number(d));
  if (a >= 1e9) return { so: so(d / 1e9, 2), dv: 'tỷ đồng' };
  if (a >= 1e6) return { so: so(d / 1e6, a >= 1e9 ? 0 : 1), dv: 'triệu đồng' };
  if (a >= 1e3) return { so: so(d / 1e3, 0), dv: 'nghìn đồng' };
  return { so: so(d, 0), dv: 'đồng' };
}
const DV_NGAN = { 'tỷ đồng': 'tỷ', 'triệu đồng': 'triệu', 'nghìn đồng': 'nghìn', 'đồng': 'đồng' };
export const tien = (d) => { const t = tienTach(d); return t.so + (t.dv ? ' ' + DV_NGAN[t.dv] : ''); };
export const trieu = (d, le = 1) => so(n0(d) / 1e6, le);
export const dauSo = (v, f = (x) => so(x)) => (!coSo(v) ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '') + f(Math.abs(v)));
export const ptLech = (a, b) => (coSo(a) && Number(b) > 0 ? (Number(a) / Number(b) - 1) * 100 : null);
// tăng quá xa thì nói 'gấp 23 lần' thay cho '+2.193%'
export const chuPt = (v) => (!coSo(v) ? '—' : Math.abs(v) < 0.5 ? '±0%' : v >= 400 ? `gấp ${so(v / 100 + 1, v < 900 ? 1 : 0)} lần` : (v > 0 ? '+' : '−') + so(Math.abs(v), Math.abs(v) < 10 ? 1 : 0) + '%');

/* ---------- ngày ---------- */
export const ddmm = (iso) => (iso ? String(iso).slice(8, 10) + '/' + String(iso).slice(5, 7) : '');
export const ngayVN = (iso) => (iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : '');
const THU = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
export const thuSo = (iso) => new Date(String(iso).slice(0, 10) + 'T12:00:00Z').getUTCDay();
export const thuCua = (iso) => THU[thuSo(iso)] || '';
export const thuNgan = (iso) => ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][thuSo(iso)] || '';
export const kyChu = (tu, den) => (!den ? '' : !tu || tu === den ? `${thuCua(den)}, ${ngayVN(den)}` : `${ddmm(tu)} – ${ngayVN(den)}`);

/* ---------- nhãn + kiểu số của từng chỉ số ---------- */
// k: tien (tỷ / triệu) · nghin (nghìn đồng) · so (nguyên) · le (1 số lẻ) · gio · pt
// nguoc = tăng là xấu
export const CHI_SO = {
  // 3b: dt = cửa hàng; dt_doi = đội sale đứng tại cửa hàng; dt_diem = cửa hàng cộng đội sale (mọi phép tính có giờ công dùng số này)
  dt_diem: ['Tổng cửa hàng và đội sale', 'tien'], dt_doi: ['Đội sale tại cửa hàng', 'tien'], don_diem: ['Số đơn cửa hàng và đội sale', 'so', 'đơn'], don_doi: ['Đơn của đội sale', 'so', 'đơn'],
  // TikTok của tài khoản cửa hàng: kênh riêng, không nằm trong dt / dt_diem / dt_gio
  dt_onl: ['TikTok cửa hàng', 'tien'], don_onl: ['Đơn TikTok cửa hàng', 'so', 'đơn'], dt_onl_moc: ['TikTok cửa hàng, trung bình cùng thứ', 'tien'],
  // người phát trực tiếp chấm công tại cửa hàng → giờ công phải xét hai cách: riêng cửa hàng và đội sale (dt_gio), và tính cả TikTok (dt_gio_ca)
  dt_ca: ['Cửa hàng, đội sale và TikTok', 'tien'], dt_ca_moc: ['Cửa hàng, đội sale và TikTok, trung bình cùng thứ', 'tien'], dt_gio_ca: ['Mỗi giờ công, tính cả TikTok', 'nghin'], dt_gio_ca_moc: ['Mỗi giờ công, tính cả TikTok, trung bình cùng thứ', 'nghin'],
  so_ngay_doi: ['Ngày có đội sale', 'so', 'ngày'],
  dt_gio_doi: ['Đội sale bán mỗi giờ công', 'nghin'], dt_gio_quay: ['Nhân viên cửa hàng bán mỗi giờ công', 'nghin'], gio_doi: ['Giờ công đội sale', 'so', 'giờ'], gio_quay: ['Giờ công nhân viên cửa hàng', 'so', 'giờ'], nv_doi: ['Người của đội sale', 'so', 'lượt người'], nv_quay: ['Nhân viên cửa hàng', 'so', 'lượt người'],
  gtd_diem: ['Giá trị mỗi đơn, gồm đội sale', 'nghin'], so_ch_doi: ['Cửa hàng có đội sale', 'so', 'cửa hàng'], dt_diem_moc: ['Cửa hàng và đội sale, trung bình cùng thứ', 'tien'], dt_doi_moc: ['Đội sale, trung bình cùng thứ', 'tien'],
  dt: ['Doanh thu cửa hàng', 'tien'], don: ['Số đơn', 'so', 'đơn'], sl: ['Số sản phẩm', 'so', 'sản phẩm'], gtd: ['Giá trị mỗi đơn', 'nghin'],
  spd: ['Sản phẩm mỗi đơn', 'le2', 'sản phẩm'], gia: ['Giá bán bình quân', 'nghin'], gio: ['Giờ công', 'so', 'giờ'], gio_duyet: ['Giờ công đã duyệt', 'so', 'giờ'],
  gio_cho: ['Giờ công chờ duyệt', 'so', 'giờ'], gio_chua: ['Giờ chưa giải trình', 'so', 'giờ'], nv: ['Nhân sự có mặt', 'so', 'lượt người'], dt_gio: ['Doanh thu mỗi giờ công', 'nghin'],
  don_gio: ['Đơn mỗi giờ công', 'le2', 'đơn'], so_ch: ['Cửa hàng', 'so', 'cửa hàng'], so_ch_ban: ['Cửa hàng có bán', 'so', 'cửa hàng'], dt_pk: ['Doanh thu phụ kiện', 'tien'],
  'bh.dt': ['Doanh thu mũ bảo hiểm', 'tien'], 'bh.sl': ['Mũ bảo hiểm bán ra', 'so', 'chiếc'], 'nv_.dt': ['Doanh thu nón vải', 'tien'], 'nv_.sl': ['Nón vải bán ra', 'so', 'chiếc'],
  'chinh.dt': ['Doanh thu hàng chính', 'tien'], 'chinh.sl': ['Hàng chính bán ra', 'so', 'chiếc'], 'sale.dt': ['Doanh thu hàng sale', 'tien'], 'sale.sl': ['Hàng sale bán ra', 'so', 'chiếc'],
  bh_dt: ['Doanh thu mũ bảo hiểm', 'tien'], nv_dt: ['Doanh thu nón vải', 'tien'], chinh_dt: ['Doanh thu hàng chính', 'tien'], sale_dt: ['Doanh thu hàng sale', 'tien'],
  chinh_sl: ['Hàng chính bán ra', 'so', 'chiếc'], sale_sl: ['Hàng sale bán ra', 'so', 'chiếc'],
  'khach.ty_le': ['Tỷ lệ khách mua hàng', 'pt'], 'khach.phien': ['Lượt khách ghi nhận', 'so', 'lượt'], 'khach.khong_mua': ['Khách không mua', 'so', 'lượt'],
  lech_gio: ['Giờ công chênh lệch', 'so', 'giờ', 1], gio_xua: ['Giờ công trước đây', 'so', 'giờ'], gio_lech: ['Giờ công chênh lệch', 'so', 'giờ', 1],
  lech_pt: ['Mức chênh lệch', 'pt'], lech: ['Chênh lệch doanh thu', 'tien'], diem: ['Điểm hoạt động', 'so', 'điểm'], sale_pt: ['Tỷ trọng doanh thu sale', 'pt'], sale_sl_pt: ['Tỷ trọng sản phẩm sale', 'pt'], bh_pt: ['Tỷ trọng mũ bảo hiểm', 'pt'],
  het: ['Mã bán chạy đang hết', 'so', 'mã', 1], phien: ['Lượt khách ghi nhận', 'so', 'lượt'], mua: ['Khách mua', 'so', 'lượt'],
  dt_moc: ['Doanh thu trung bình cùng thứ', 'tien'], dt_truoc: ['Doanh thu kỳ trước', 'tien'], dt_tb7: ['Doanh thu trung bình 7 ngày', 'tien'], dt_t11: ['Doanh thu trung bình tháng 11', 'tien'], gio_moc: ['Giờ công trung bình cùng thứ', 'so', 'giờ'],
  dt_gio_moc: ['Doanh thu mỗi giờ công, trung bình cùng thứ', 'nghin'], don_moc: ['Số đơn trung bình cùng thứ', 'so', 'đơn'], gtd_moc: ['Giá trị mỗi đơn, trung bình cùng thứ', 'nghin'], nv_moc: ['Nhân sự trung bình cùng thứ', 'so', 'lượt người'],
};
// tên khoảng so sánh: đầy đủ (lần đầu) và gọn (các lần sau); kỳ nhiều ngày thì so 4 kỳ trước cùng các thứ trong tuần
export const TEN_MOC = { cung_thu: 'Trung bình 4 tuần cùng thứ', truoc: 'Hôm trước', tb7: 'Trung bình 7 ngày trước', t11: 'Trung bình tháng 11', tu_sale: 'Trung bình từ 08/12' };
const MOC_GON = { cung_thu: 'trung bình cùng thứ', truoc: 'hôm trước', tb7: 'trung bình 7 ngày trước', t11: 'trung bình tháng 11', tu_sale: 'trung bình từ 08/12' };
export function tenMoc(dh, m = 'cung_thu', gon = false) {
  if (Number(dh?.n) === 7 && m === 'truoc') return gon ? 'tuần trước' : 'Tuần trước';
  if (Number(dh?.n) === 7 && m === 'cung_thu') return gon ? 'trung bình 4 tuần trước' : 'Trung bình 4 tuần trước';
  if (Number(dh?.n) > 1 && m === 'truoc') return gon ? 'kỳ liền trước' : 'Kỳ liền trước';
  if (Number(dh?.n) > 1 && m === 'cung_thu') return gon ? 'trung bình cùng kỳ' : 'Trung bình 4 kỳ trước, cùng các thứ';
  return (gon ? MOC_GON : TEN_MOC)[m] || '';
}

// định dạng 1 giá trị theo khoá chỉ số → { so, dv, chu }
export function dinhDang(khoa, v) {
  const c = CHI_SO[khoa] || CHI_SO[String(khoa).split('.').pop()] || ['', 'so', ''];
  let s, dv = c[2] || '';
  switch (c[1]) {
    case 'tien': { const t = tienTach(v); s = t.so; dv = t.dv; break; }
    case 'nghin': s = coSo(v) ? so(v / 1e3, 0) : '—'; dv = 'nghìn đồng'; break;
    case 'le2': s = so(v, 2); break;
    case 'pt': s = so(v, 1); dv = '%'; break;
    default: s = so(v, 0);
  }
  if (!coSo(v)) dv = '';
  const nhoDv = DV_NGAN[dv] || dv;
  return { so: s, dv, chu: s + (dv === '%' ? '%' : nhoDv ? ' ' + nhoDv : ''), ten: c[0], nguoc: !!c[3] };
}

/* ---------- lấy số theo đường dẫn: 'tb.dt', 'dh.moc.t11.dt', 'ch.CH05049.dt_gio', 'hg.…' ---------- */
export const goiDh = (goi) => goi?.dh || (goi?.tong ? goi : null) || {};
export function lay(goi, duong) {
  if (!duong) return undefined;
  const p = String(duong).replace(/^goi\./, '').split('.').filter(Boolean);
  let o = goi;
  if (p[0] === 'dh') { o = goiDh(goi); p.shift(); } else if (!['hg', 'ns', 'tra_cuu'].includes(p[0])) o = goiDh(goi);
  for (const k of p) {
    if (o == null) return undefined;
    if (Array.isArray(o)) o = /^-?\d+$/.test(k) ? o.at(Number(k)) : o.find((x) => x && (x.ma === k || x.k === k || x.ngay === k || String(x.h) === k));
    else o = o[k];
  }
  return o;
}
// giờ công, số người tăng giảm không tự nó là tốt hay xấu → không tô xanh đỏ
const TY_SO = /^(dt_gio|don_gio|gtd|spd|gia)|_pt$|ty_le/;   // tỷ số: không thêm chữ 'mỗi ngày'
const TRUNG = /^(gio|nv)(_doi|_quay|_duyet|_moc)?$/;
// khoá chỉ số trong mốc ứng với đường dẫn của kỳ ('tb.bh.dt' → 'bh_dt')
const SANG_MOC = { 'bh.dt': 'bh_dt', 'nv_.dt': 'nv_dt', 'chinh.dt': 'chinh_dt', 'sale.dt': 'sale_dt', 'chinh.sl': 'chinh_sl', 'sale.sl': 'sale_sl' };
// phần doanh thu bị loại khỏi 'mỗi giờ công' vì không có giờ công đi kèm → ghi ngay cạnh số để người đọc không cộng nhầm
function ghiSo(dh, khoa) {
  const t = dh.tong || {}, ky = n0(dh.n) > 1 ? ' trong cả kỳ' : '';
  if (khoa === 'dt_gio_quay' && n0(t.dt_quay_bo) > 0) return `không gồm ${tien(t.dt_quay_bo)}${ky} ở ${n0(t.so_ch_quay_bo) ? so(t.so_ch_quay_bo) + ' ' : ''}cửa hàng không có nhân viên cửa hàng chấm công`;
  if (khoa === 'dt_gio_doi' && n0(t.dt_doi_bo) > 0) return `không gồm ${tien(t.dt_doi_bo)}${ky} của đội sale chưa có giờ công`;
  return '';
}
export const laTuan = (dh) => n0(dh?.n) >= 6 && n0(dh?.n) <= 8;
// khoảng so sánh chính của kỳ: một ngày so với trung bình cùng thứ, một tuần so với tuần trước
export const mocChinh = (dh) => (laTuan(dh) && dh.moc?.truoc ? 'truoc' : 'cung_thu');
// dòng thứ hai dưới số lớn, để số nào cũng có trung bình mỗi ngày: báo cáo ngày → trung bình 7 ngày trước; báo cáo tuần → cộng cả tuần (tỷ số thì trung bình 4 tuần trước)
function themSo(dh, khoa, km) {
  const tuan = n0(dh.n) > 1, tong = lay({ dh }, 'tong.' + khoa), m = dh.moc?.[tuan ? 'cung_thu' : 'tb7'];
  if (tuan && !TY_SO.test(khoa) && coSo(tong) && !/^nv/.test(khoa)) return `Cả ${laTuan(dh) ? 'tuần' : 'kỳ'}: ${dinhDang(khoa, tong).chu}`;
  if (!m || !coSo(m[km])) return '';
  return tuan ? `${tenMoc(dh, 'cung_thu')}: ${dinhDang(khoa, m[km]).chu}` : `7 ngày trước: ${dinhDang(khoa, m[km]).chu}${TY_SO.test(khoa) ? '' : ' / ngày'}`;
}
// Đọc 1 ô số cho thẻ số: { ten, so, dv, v, moc:{ten, v, pt, nguoc}, them:'7 ngày trước: 188 triệu / ngày' } — null nếu gói không có số đó
export function oSo(goi, o) {
  const d = typeof o === 'string' ? { d: o } : o || {};
  let duong = String(d.d || '').replace(/^dh\./, '');
  const dh = goiDh(goi);
  let v = lay(goi, duong);
  if (v && typeof v === 'object') return null;
  if (!coSo(v)) return null;
  const p = duong.split('.');
  let khoa, mocV = null, mocTen = '', them = '';
  if (p[0] === 'ch') {                                   // 1 cửa hàng: mốc nằm ngay trong phần tử
    khoa = p.slice(2).join('.');
    const c = lay(goi, 'ch.' + p[1]) || {};
    const km = { dt: { cung_thu: 'dt_moc', truoc: 'dt_truoc', tb7: 'dt_tb7', t11: 'dt_t11' }[d.moc || 'cung_thu'], dt_doi: 'dt_doi_moc', dt_diem: 'dt_diem_moc', dt_onl: 'dt_onl_moc', gio: 'gio_moc', dt_gio: 'dt_gio_moc', dt_gio_ca: 'dt_gio_ca_moc', dt_ca: 'dt_ca_moc', don: 'don_moc', gtd: 'gtd_moc', nv: 'nv_moc' }[khoa];
    if (km && coSo(c[km])) { mocV = c[km]; mocTen = tenMoc(goiDh(goi), khoa === 'dt' ? d.moc || 'cung_thu' : 'cung_thu', true); }
    const f = dinhDang(khoa, v);
    return { ten: d.ten || `${f.ten}, ${tenGon(c.ten || p[1])}`, so: f.so, dv: f.dv, chu: f.chu, v: Number(v), khoa, moc: mocV != null ? { ten: mocTen, v: mocV, pt: ptLech(v, mocV), nguoc: f.nguoc, trung: TRUNG.test(khoa), chu: dinhDang(khoa, mocV).chu } : null };
  }
  khoa = ['tb', 'tong', 'moc', 'gio_cung_dt', 'vi_sao'].includes(p[0]) ? p.slice(p[0] === 'moc' ? 2 : 1).join('.') : p[p.length - 1];
  const nhieuNgay = n0(dh.n) > 1;
  const f = dinhDang(khoa, v);
  if (p[0] === 'tb' || (p[0] === 'tong' && !nhieuNgay)) {
    const kM = d.moc || mocChinh(dh), m = d.moc === null || d.moc === '' ? null : dh.moc?.[kM];
    const km = SANG_MOC[khoa] || khoa;
    if (m && coSo(m[km])) { mocV = m[km]; mocTen = tenMoc(dh, kM, true); }
    them = themSo(dh, khoa, km);
  }
  const ten = d.ten || (f.ten + (p[0] === 'tb' && nhieuNgay && !TY_SO.test(khoa) ? ' mỗi ngày' : ''));
  return { ten, so: f.so, dv: f.dv, chu: f.chu, v: Number(v), khoa, them, ghi: p[0] === 'tb' || p[0] === 'tong' ? ghiSo(dh, khoa) : '', moc: mocV != null ? { ten: mocTen, v: mocV, pt: ptLech(v, mocV), nguoc: f.nguoc, trung: TRUNG.test(khoa), chu: dinhDang(khoa, mocV).chu } : null };
}

// 6 số trang đầu: số AI chọn trước, còn thiếu thì bù từ bộ mặc định. TikTok không có thẻ riêng (báo cáo khu vực), chỉ nằm ở dòng phụ của doanh thu mỗi giờ công.
const SO_MAC_DINH = ['tb.dt', 'tb.dt_doi', 'tb.dt_diem', 'tb.don_diem', 'tb.gio', 'tb.dt_gio', 'tb.gtd', 'tb.sale.dt', 'tb.don', 'tb.sl'];
const BO_BA = ['tb.dt', 'tb.dt_doi', 'tb.dt_diem'];                       // cửa hàng + đội sale = tổng: luôn đứng liền nhau, đúng thứ tự
// lúc chốt số còn nhân viên chưa kết ca nên giờ công chưa đủ (máy chủ đặt tong.gio_so_bo)
export const gioSoBo = (goi) => goiDh(goi).tong?.gio_so_bo === true;
export const CHU_SO_BO = ' Giờ công là số sơ bộ lúc chốt, doanh thu mỗi giờ công tính theo số này.';
const khoaD = (o) => String(typeof o === 'string' ? o : o.d).replace(/^dh\./, '').replace(/^tong\./, 'tb.');
export function soTrangDau(goi, bc, toi = 6) {
  const ds = [], dh = goiDh(goi), coDoi = n0(dh.tb?.dt_doi) > 0 || n0(dh.moc?.[mocChinh(dh)]?.dt_doi) > 0;
  const them = (o) => { const k = khoaD(o); if (ds.length >= toi || ds.some((x) => x.k === k) || (!coDoi && /_doi$|_diem$/.test(k))) return; const x = oSo(goi, typeof o === 'string' ? o : { ...o, d: o.d }); if (x) ds.push({ ...x, k }); };
  const chon = Array.isArray(bc?.so_dau) && bc.so_dau.length ? bc.so_dau : (bc?.phan || []).flatMap((p) => p.khoi || []).find((k) => k.k === 'so')?.ds || [];
  if (coDoi && chon.some((o) => khoaD(o) === 'tb.dt') && chon.filter((o) => BO_BA.includes(khoaD(o))).length >= 2) BO_BA.forEach((k) => them(chon.find((o) => khoaD(o) === k) || k));
  chon.forEach(them);
  if (!ds.some((x) => x.k === 'tb.dt') && ds.length < toi) { const c = ds.splice(0); them('tb.dt'); c.forEach((x) => ds.length < toi && ds.push(x)); }
  SO_MAC_DINH.forEach(them);
  // ba số đầu cố định rồi tới đơn → giờ công → mỗi giờ công, đọc xuôi theo cách tính
  const bac = (x) => ({ 'tb.dt': 0, 'tb.dt_doi': 0, 'tb.dt_diem': 0, 'tb.don_diem': 2, 'tb.don': 2, 'tb.gio': 3, 'tb.dt_gio': 4 }[x.k] ?? 1); const thu = ds.map((x, i) => [bac(x), i, x]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((x) => x[2]); ds.splice(0, ds.length, ...thu);
  const g = ds.find((x) => x.k === 'tb.dt_gio'), gc = oSo(goi, 'tb.dt_gio_ca');
  if (g && gc && n0(dh.tb?.dt_onl) > 0) g.phu = `Tính cả TikTok: ${gc.chu}${gc.moc ? ` (${chuPt(gc.moc.pt)})` : ''}`;
  const gi = ds.find((x) => x.k === 'tb.gio'); if (gi && gioSoBo(goi)) gi.ten = gi.ten.replace(/^Giờ công/, 'Giờ công, sơ bộ');
  const ba = BO_BA.map((k) => ds.findIndex((x) => x.k === k)); if (ba[0] >= 0 && ba[1] === ba[0] + 1 && ba[2] === ba[1] + 1 && ba[0] % 3 === 0) { ds[ba[0]].dau = '+'; ds[ba[1]].dau = '='; }   // dấu cộng, dấu bằng giữa ba số
  return ds;
}

/* ---------- cửa hàng ---------- */
// tên gọn trong hình / bảng hẹp: bỏ tiền tố 'HCM ' và phần mã đứng trước dấu gạch
export function tenGon(ten) {
  let s = String(ten || '').trim();
  s = s.replace(/^DB\s+(Hồ Chí Minh|Hà Nội)\s+\d+\s*-\s*/i, 'DB ');
  s = s.replace(/^HCM\s+/, '');
  return s;
}
export const timCh = (goi, ma) => (goiDh(goi).ch || []).find((c) => c.ma === ma) || null;
export const TEN_XEP = { tot: 'Phát triển tốt', thuong: 'Bình thường', bao_dong: 'Báo động' };
// tách một câu thành các đoạn, đoạn nào là tên cửa hàng thì gắn mã (để trang đọc bấm được)
export function tachCuaHang(chu, goi) {
  const s = String(chu ?? '');
  const ds = (goiDh(goi).ch || []).flatMap((c) => [[String(c.ten || ''), c.ma], [tenGon(c.ten), c.ma]]).filter(([t]) => t.length >= 6).sort((a, b) => b[0].length - a[0].length);
  if (!ds.length) return [{ t: s }];
  const ra = []; let i = 0, dau = 0;
  while (i < s.length) {
    const truoc = i === 0 || /[^\p{L}\p{N}]/u.test(s[i - 1]);
    const m = truoc && ds.find(([t]) => s.startsWith(t, i) && !/[\p{L}\p{N}]/u.test(s[i + t.length] || ' '));
    if (m) { if (i > dau) ra.push({ t: s.slice(dau, i) }); ra.push({ t: m[0], ma: m[1] }); i += m[0].length; dau = i; } else i++;
  }
  if (dau < s.length) ra.push({ t: s.slice(dau) });
  return ra;
}
// **đậm** → [{ t, b }]
export function tachDam(chu) {
  return String(chu ?? '').split(/(\*\*[^*]+\*\*)/g).filter(Boolean).map((x) => (/^\*\*[^*]+\*\*$/.test(x) ? { t: x.slice(2, -2), b: true } : { t: x.replace(/\*\*/g, '') }));
}

/* ---------- tên gọi chung của báo cáo ---------- */
export const TEN_KIEU = { diem_tin: 'Điểm tin trong ngày', chuyen_de: 'Báo cáo chuyên đề', canh_bao: 'Báo cáo cảnh báo', co_hoi: 'Báo cáo cơ hội', doi_chieu: 'Báo cáo đối chiếu', tuan: 'Báo cáo tuần' };
export const TEN_NGUON = { ai: 'AI của hệ thống viết từ số liệu đã chốt', luat: 'Hệ thống tự lập theo quy tắc, không có AI tham gia', phien: 'Soạn trong phiên làm việc, số liệu lấy từ hệ thống' };
export const tenNguon = (n) => TEN_NGUON[n] || (/luat|tu_dong/i.test(n || '') ? TEN_NGUON.luat : /phien|tay|soan/i.test(n || '') ? TEN_NGUON.phien : TEN_NGUON.ai);
export const TEN_LOAI = { can_cu: 'Có căn cứ', gia_thuyet: 'Giả thuyết' };
export const TEN_TIN = { cao: 'mức tin cậy cao', vua: 'mức tin cậy vừa', thap: 'mức tin cậy thấp' };
export const TEN_KQ = { dat: 'Đạt', chua: 'Chưa đạt', khong_do: 'Không đo được' };
