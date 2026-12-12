// NEW - 3.191.0: IN BÁO CÁO CỬA HÀNG — phép tính + chữ hiển thị dùng chung (màn hình + file PDF)
export const NGANH_NGAN = { BH: 'Mũ BH', NV: 'Nón vải', PK: 'Phụ kiện' };
export const LOC_NGANH = [
  ['non', 'Nón (mũ bảo hiểm + nón vải)', ['BH', 'NV']],
  ['BH', 'Chỉ mũ bảo hiểm', ['BH']],
  ['NV', 'Chỉ nón vải', ['NV']],
  ['tat', 'Tất cả (kèm phụ kiện)', ['BH', 'NV', 'PK']],
];
export const DONG_TRANG = 26;   // 2 cột × 13 dòng / trang A4
export const TIEN_TO_HINH = 'https://nonson.vn/vnt_upload/product/';
export const hinhUrl = (p) => (!p ? null : /^https?:/.test(p) ? p : TIEN_TO_HINH + p);

export const fmt = (n) => Math.round(Number(n) || 0).toLocaleString('vi');
export const f1 = (v) => (Number(v) || 0).toLocaleString('vi', { maximumFractionDigits: 1 });
export const ngayVN = (iso) => (iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : '—');
export const dauThang = (ym) => ym + '-01';
export const cuoiThang = (ym) => { const [y, m] = ym.split('-').map(Number); return `${ym}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}`; };
export const soThang = (a, b) => { const [y1, m1] = a.split('-').map(Number), [y2, m2] = b.split('-').map(Number); return (y2 - y1) * 12 + (m2 - m1) + 1; };
// "T10 + T11/2026" · "T6 – T11/2026" · "T11/2026"
export function tenKy(a, b) {
  const [y1, m1] = a.split('-').map(Number), [y2, m2] = b.split('-').map(Number);
  if (a === b) return `T${m1}/${y1}`;
  const n = soThang(a, b);
  if (y1 === y2) return n === 2 ? `T${m1} + T${m2}/${y2}` : `T${m1} – T${m2}/${y2}`;
  return `T${m1}/${y1} – T${m2}/${y2}`;
}
// danh sách tháng chọn được: từ 06/2026 (đầu dữ liệu bán) tới tháng đã trọn vẹn gần nhất
export function dsThang(nay) {
  const d = nay ? new Date(nay + 'T00:00:00') : new Date();
  let y = d.getFullYear(), m = d.getMonth();          // tháng trước của hôm nay (getMonth: 0-11 → đúng bằng số tháng trước)
  if (m === 0) { y -= 1; m = 12; }
  const ds = [];
  for (let yy = 2026, mm = 6; yy < y || (yy === y && mm <= m); mm === 12 ? (yy++, mm = 1) : mm++) ds.push(`${yy}-${String(mm).padStart(2, '0')}`);
  return ds;
}

// bán TB / tháng (làm tròn) và TB / ngày của kỳ
export const tbThang = (sl, nThang) => Math.round((Number(sl) || 0) / Math.max(1, nThang));
export const tbNgay = (sl, nNgay) => (Number(sl) || 0) / Math.max(1, nNgay);
// dự kiến bán hết lượng tồn theo sức bán TB của kỳ → { loai: 'het' | 'khong' | 'co', ngay, thang }
export function banHet(ton, sl, nNgay, nThang) {
  if (!(ton > 0)) return { loai: 'het' };
  if (!(sl > 0)) return { loai: 'khong' };
  return { loai: 'co', ngay: (ton * nNgay) / sl, thang: (ton * nThang) / sl };
}
// chữ in: số + đơn vị. Dưới 2 tháng ghi ngày, từ 2 tháng ghi tháng, từ 36 tháng ghi "> 3 năm"
export function chuBanHet(x) {
  if (x.loai === 'het') return { so: 'Hết', dv: 'hàng', nang: true };
  if (x.loai === 'khong') return { so: 'Không', dv: 'bán', nang: true };
  if (x.thang >= 36) return { so: '> 3', dv: 'năm', cham: true };
  if (x.thang >= 2) return { so: f1(x.thang), dv: 'tháng', cham: x.thang >= 6 };
  return { so: x.ngay < 1 ? '< 1' : fmt(x.ngay), dv: 'ngày' };
}
export const chuBanHet1 = (x) => { const c = chuBanHet(x); return c.so + ' ' + c.dv; };

// dòng máy chủ [ngành, mã, tồn, bán kỳ, tuổi TB, cũ nhất, có phần trước mốc, số mã lẻ] → đối tượng
export const docDong = (r) => ({ ng: r[0], ma: r[1], ton: +r[2] || 0, sl: +r[3] || 0, tuoi: r[4] == null ? null : +r[4], cu: r[5] == null ? null : +r[5], cong: !!r[6], bt: +r[7] || 0 });
const THU_TU_NG = { BH: 0, NV: 1, PK: 2 };
// lọc + xếp dòng in của 1 cửa hàng: máy chủ đã xếp bán nhiều → ít; tách ngành thì mũ bảo hiểm trước
export function dongIn(ds, { gomHet = true, tachNganh = false } = {}) {
  let v = (ds || []).map(docDong);
  if (!gomHet) v = v.filter((r) => r.ton > 0);
  if (tachNganh) v = v.map((r, i) => [r, i]).sort((a, b) => (THU_TU_NG[a[0].ng] ?? 9) - (THU_TU_NG[b[0].ng] ?? 9) || a[1] - b[1]).map((x) => x[0]);
  return v;
}
// tổng của 1 cửa hàng từ các dòng in
export function tongCh(dong, nNgay, nThang) {
  const t = { so_ma: 0, ton: 0, sl: 0, ma_khong: 0, ton_khong: 0, ma_het: 0 };
  for (const r of dong) {
    if (r.ton > 0) { t.so_ma++; t.ton += r.ton; if (!(r.sl > 0)) { t.ma_khong++; t.ton_khong += r.ton; } } else t.ma_het++;
    t.sl += r.sl;
  }
  t.tb_thang = tbThang(t.sl, nThang); t.tb_ngay = tbNgay(t.sl, nNgay); t.het = banHet(t.ton, t.sl, nNgay, nThang);
  return t;
}
export const soTrangCh = (soDong) => Math.max(1, Math.ceil(soDong / DONG_TRANG));
