// NEW - 3.243.0: hàm + hình dùng chung cho hai trang Điều hành và Cửa hàng (luồng dhu)
import { useCallback, useEffect, useRef, useState } from 'react';
import { fmt, n0, trieu, tienNgan, tenGon, tenDoi, kvCh } from '../chung.js';
export { tenGon, tenDoi };

export const nghin = (d, le = 0) => (d == null || !isFinite(d) ? '—' : n0(d) >= 1e6 ? fmt(n0(d) / 1e6, n0(d) % 1e6 ? 2 : 0) + ' tr' : fmt(n0(d) / 1000, le) + 'k');
export const dau = (v, f) => (v == null ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '') + f(Math.abs(v)));
export const trTien = (d) => (d == null ? '—' : Math.abs(n0(d)) >= 1e9 ? tienNgan(d) : trieu(d) + ' tr');
// dùng trong câu: viết đủ chữ triệu / nghìn
export const trChu = (d) => trTien(d).replace(/ tr$/, ' triệu');
export const nghinChu = (d) => nghin(d).replace(/k$/, ' nghìn').replace(/ tr$/, ' triệu');
// tên kỳ so sánh chính, dùng thống nhất với câu kết luận của máy chủ: 1 ngày = 4 tuần cùng thứ; nhiều ngày = 4 kỳ liền trước cùng độ dài
export const tenSo = (d, ngan) => (d.mot_ngay ? (ngan ? 'trung bình cùng thứ' : 'trung bình 4 tuần cùng thứ') : 'trung bình 4 kỳ trước');
export const lechPt = (a, b) => (n0(b) > 0 && a != null ? (a / b - 1) * 100 : null);
export const chuPt = (v) => (v == null ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '±') + fmt(Math.abs(v), Math.abs(v) < 10 ? 1 : 0) + '%');

// bề rộng, bề cao thật của phần tử (vẽ SVG đúng tỷ lệ 1:1, chữ không phóng to); chu đổi khi phông chữ nạp xong để đo lại nhãn
export function useRong(dau0 = 0) {
  const [k, setK] = useState([dau0, 0]), [chu, setChu] = useState(0);
  const ro = useRef(null);
  const ref = useCallback((el) => {
    ro.current?.disconnect(); ro.current = null;
    if (!el) return;
    const do1 = () => { const x = Math.floor(el.clientWidth), y = Math.floor(el.clientHeight); if (x > 0) setK((c) => (c[0] === x && c[1] === y ? c : [x, y])); };
    do1();
    if (typeof ResizeObserver !== 'undefined') { ro.current = new ResizeObserver(do1); ro.current.observe(el); }
  }, []);
  useEffect(() => { let con = true; document.fonts?.ready?.then(() => { if (con) setChu(1); }); return () => { con = false; }; }, []);
  return [ref, k[0], k[1], chu];
}

export const buocDep = (max, n = 4) => {
  if (!(max > 0)) return 1;
  const tho = max / n, mu = 10 ** Math.floor(Math.log10(tho)), r = tho / mu;
  return (r <= 1 ? 1 : r <= 2 ? 2 : r <= 2.5 ? 2.5 : r <= 5 ? 5 : 10) * mu;
};

// đo chữ để đặt nhãn không chồng nhau
let ctxDo = null;
export const rongChu = (s, co = 12, day = 600) => {
  if (!ctxDo && typeof document !== 'undefined') ctxDo = document.createElement('canvas').getContext('2d');
  if (!ctxDo) return s.length * co * 0.56;
  ctxDo.font = `${day} ${co}px 'Be Vietnam Pro', sans-serif`;
  return ctxDo.measureText(s).width;
};

// hình của nhóm (trùng XepChip): tam giác lên = tốt · tròn = bình thường · tam giác xuống = báo động
export const MAU_XEP = { tot: '#2FB36B', thuong: '#8C9BAB', bao_dong: '#E5484D' };
export const hinhXep = (xep, x, y, r) => {
  if (xep === 'tot') return `M${x} ${y - r * 1.12}L${x + r * 1.08} ${y + r * 0.76}H${x - r * 1.08}Z`;
  if (xep === 'bao_dong') return `M${x} ${y + r * 1.12}L${x - r * 1.08} ${y - r * 0.76}H${x + r * 1.08}Z`;
  return `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`;
};

// KỲ CÓ HÔM NAY: mốc cả ngày được nhân với phần doanh thu thường đạt tới giờ đã trọn (khóa cung_gio của máy chủ; chưa có thì tính từ gio[], phần quầy).
// mot = ngày đang chạy đơn lẻ (so tới cùng giờ, có ước cả ngày); kỳ nhiều ngày chỉ quy mốc.
export function cungGio(d) {
  if (!d?.tam_tinh) return null;
  const c = d.cung_gio, mot = !!d.mot_ngay;
  if (!mot) return c?.ty_phan > 0 ? { mot, h: c.h, phan: c.ty_phan, lech: lechPt(c.dt, c.dt_moc) } : null;
  const H = c?.h ?? (Number(String(d.cap_nhat || '').slice(11, 13)) || 0) - 1, dtM = n0(d.moc?.cung_thu?.dt);
  const v = (x) => n0(x.dt_ch ?? x.dt), vm = (x) => n0(x.dt_ch_moc ?? x.dt_moc), g = d.gio || [], S = (a, f) => a.reduce((s, x) => s + f(x), 0), qua = g.filter((x) => x.h <= H);
  const phan = c?.ty_phan ?? (S(g, vm) > 0 ? S(qua, vm) / S(g, vm) : 0), dt = c?.dt ?? S(qua, v), moc = c?.dt_moc ?? dtM * phan;
  // ước cả ngày chỉ khi đã qua ít nhất 1/4 doanh thu thường lệ — sớm hơn thì sai số quá lớn
  return { mot, h: H, phan, dt, moc, lech: phan > 0 ? lechPt(dt, moc) : null, uoc: phan >= 0.25 ? dt / phan : null };
}
// mốc của cửa hàng đã quy về cùng giờ (ngày đang chạy) — nhân tỷ phần của khu vực
export const quyMoc = (v, cg) => (v == null ? null : cg ? (cg.phan > 0 ? v * cg.phan : null) : v);

// lý do xếp nhóm của máy chủ viết đủ ý cho hồ sơ; trong DANH SÁCH rút còn một vế (câu đủ nằm ở phần mở rộng và khi rê chuột)
export const gonLy = (t) => String(t || '').replace(/, 7 ngày trước đó cũng thấp.*$/, '').replace(/ \([\d.,]+ giờ công\/ngày\)$/, '').replace(/^Đang giảm dần: /, '')
  .replace(/^Sau khi tính tới ảnh hưởng của đội sale, doanh thu (cửa hàng )?/, 'Đã trừ ảnh hưởng đội sale: doanh thu ')
  .replace(/^Doanh thu mỗi giờ công 7 ngày ([\d.,]+ \S+), chỉ bằng (\d+%) (mức chung của khu vực|các cửa hàng.*)$/, (_, a, b, c) => `Mỗi giờ công bán ${a}, bằng ${b} ${c.replace('mức chung của khu vực', 'mức chung khu vực')}`)
  .replace(/^Doanh thu mỗi giờ công 7 ngày ([\d.,]+ \S+), cao hơn/, 'Mỗi giờ công bán $1, cao hơn');

// NEW - 3.244.0: GIỜ CÔNG TÍNH HAI CÁCH (quy định 25/12/2026). Nhân viên phát trực tiếp chấm công tại cửa hàng nên giờ công dùng cho cả bán tại chỗ lẫn TikTok.
//   Cách 1 = (cửa hàng + đội sale) / giờ công · Cách 2 = cộng thêm TikTok. Chỉ nói "kém" khi CẢ HAI cách đều kém.
//   Máy chủ trả dt_ca, dt_gio_ca, co_tt, gio_kl ('kem' | 'tt' = chỉ thấp khi chưa tính TikTok | 'giam' = giảm so với trước nhưng vẫn không thấp so với nơi có TikTok khác | null); thiếu khóa nào thì tính tại đây từ dt, dt_doi, dt_onl, gio.
export const dtDiem = (x) => (x?.dt_diem != null ? x.dt_diem : n0(x?.dt) + n0(x?.dt_doi));
export const dtCa = (x) => (x?.dt_ca != null ? x.dt_ca : dtDiem(x) + n0(x?.dt_onl));
export const gioCa = (x) => (x?.dt_gio_ca != null ? x.dt_gio_ca : n0(x?.gio) > 0 ? dtCa(x) / x.gio : null);
// cửa hàng có TikTok đáng kể (từ 15% tổng ba nguồn; máy chủ xét trên 28 ngày)
export const laTT = (x) => (x?.co_tt != null ? !!x.co_tt : dtCa(x) > 0 && n0(x?.dt_onl) / dtCa(x) >= 0.15);
// kỳ này có bán qua TikTok, đủ để hai cách tính ra hai số khác nhau rõ
export const coHai = (x) => n0(x?.dt_onl) > 0 && n0(x?.gio) > 0 && n0(x.dt_onl) >= 0.05 * dtCa(x);
// máy chủ đã xét và chưa coi là kém: không xếp vào nhóm giảm và tốn giờ công, không tô đỏ giờ dùng thêm
export const chuaKem = (x) => x?.gio_kl === 'tt' || x?.gio_kl === 'giam';
// giờ công dùng thêm so với trước: cửa hàng có TikTok chỉ tính là thừa khi cách tính cả TikTok cũng thừa
export const gioThua = (x, tu = 2) => n0(x?.gio_lech) >= tu && !chuaKem(x) && (!laTT(x) || n0(x.gio_lech_ca) >= tu);
export const CHU_TT = 'Có phát trực tiếp: nhân viên phát trực tiếp chấm công tại cửa hàng, nên một phần giờ công dùng cho việc này.';
export const DauTT = () => <span className="ncdh-dtt" role="img" aria-label="Có phát trực tiếp" title={CHU_TT}><svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" aria-hidden="true"><circle cx="8" cy="8" r="1.6" fill="currentColor" stroke="none" /><path d="M5.2 10.8a4 4 0 0 1 0-5.6M10.8 5.2a4 4 0 0 1 0 5.6M3.1 12.9a6.9 6.9 0 0 1 0-9.8M12.9 3.1a6.9 6.9 0 0 1 0 9.8" /></svg></span>;

// NEW - SQL 444: xem Toàn hệ thống thì tên khu vực nằm ngay dưới tên cửa hàng
export const KvO = ({ ma }) => (kvCh(ma) ? <small className="nc-kvc">{kvCh(ma)}</small> : null);

export const Mui = ({ xuong }) => <svg className="ncdh-mui" viewBox="0 0 16 16" aria-hidden="true"><path d={xuong ? 'M3.5 6l4.5 4.5L12.5 6' : 'M6 3.5l4.5 4.5L6 12.5'} /></svg>;
// dấu nhỏ: cửa hàng đang có đội sale đứng bán
export const DauDoi = ({ doi, chu }) => (doi ? <span className="ncdh-doi" title={`${tenDoi(doi)} đang bán tại cửa hàng`}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5.6 7.4a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4zM1.8 13c.2-2.4 1.8-3.9 3.8-3.9s3.6 1.5 3.8 3.9M10.7 7.6a1.9 1.9 0 1 0-.5-3.7M11.4 9.3c1.6.2 2.7 1.6 2.8 3.7" /></svg>{chu || 'Đội sale'}</span> : null);
// đội sale vừa tới / vừa rời: hai chế độ vận hành khác nhau, không coi là hiệu suất thay đổi
export const CHE_DO = { doi_toi: ['đội sale mới tới', 'Đội sale mới tới cửa hàng: số người và doanh thu khác hẳn ngày không có đội sale, nên không so doanh thu mỗi giờ công với trước.'], doi_roi: ['đội sale đã rời', 'Đội sale đã rời cửa hàng: số người và doanh thu khác hẳn ngày còn đội sale, nên không so doanh thu mỗi giờ công với trước.'] };
// ngày đang chạy: đội chưa có đơn nào thì máy chủ thấy như "đã rời" — chưa hết ngày thì chưa kết luận
export const cheDo = (c, cg) => (cg?.mot && c.che_do === 'doi_roi' ? null : c.che_do);
