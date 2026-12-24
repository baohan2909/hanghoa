// NEW - Phân tích khu vực · thẻ VẬN HÀNH — hằng số và hàm dùng chung riêng của thẻ (SQL 387)
import { useMemo, useState } from 'react';
import { n0 } from '../chung.js';

// mức điểm sức khỏe (đúng ngưỡng của fn_pt_sk_bang): ≥80 Tốt · ≥65 Ổn định · ≥50 Theo dõi · ≥35 Cần chú ý · dưới 35 Nguy cấp
export const MUC = {
  tot: { ten: 'Tốt', mau: '#2FB36B', nen: '#E7F6EE', chu: '#1B7A4B', tu: 80 },
  on: { ten: 'Ổn định', mau: '#3FB6A8', nen: '#E6F4F2', chu: '#1E5F63', tu: 65 },
  theo_doi: { ten: 'Theo dõi', mau: '#CBA45A', nen: '#F8F0DF', chu: '#8A6A22', tu: 50 },
  chu_y: { ten: 'Cần chú ý', mau: '#F2A01E', nen: '#FDF1DE', chu: '#9A5B00', tu: 35 },
  nguy: { ten: 'Nguy cấp', mau: '#D6006C', nen: '#FCE6F1', chu: '#B4004F', tu: 0 },
};
export const THU_TU_MUC = ['nguy', 'chu_y', 'theo_doi', 'on', 'tot'];
export const mucCua = (d) => (d == null ? null : d >= 80 ? 'tot' : d >= 65 ? 'on' : d >= 50 ? 'theo_doi' : d >= 35 ? 'chu_y' : 'nguy');

// loại sự kiện trên dòng thời gian
export const LOAI_SK = {
  SV: { ten: 'Sự vụ', mau: '#D6006C', nen: '#FCE6F1' },
  HT: { ten: 'Phiếu hỗ trợ 247', mau: '#F2A01E', nen: '#FDF1DE' },
  AI: { ten: 'Tín hiệu AI giám sát', mau: '#1E5F63', nen: '#E6F4F2' },
  DN: { ten: 'Đơn đề nghị', mau: '#CBA45A', nen: '#F8F0DF' },
  CH: { ten: 'Chia hàng', mau: '#2FB36B', nen: '#E7F6EE' },
  DC: { ten: 'Điều chuyển đến', mau: '#2FB36B', nen: '#E7F6EE' },
  DI: { ten: 'Điều chuyển đi', mau: '#8C9BAB', nen: '#F1F0EC' },
};

export const TEN_SV = { TAI_SAN_KHONG_DAT: 'Tài sản không đạt', TIEN_LECH: 'Lệch tiền', HANG_CHENH: 'Chênh lệch hàng' };
export const MUC_DO = { KHAN_CAP: 'Khẩn cấp', QUAN_TRONG: 'Quan trọng', CAN_THIET: 'Cần thiết', 1: 'Khẩn cấp', 2: 'Quan trọng', 3: 'Cần thiết' };
export const TT_SV = {
  MOI_TAO: 'Mới tạo', DA_PHAN_HOI: 'Đã phản hồi', HOAN_TAT: 'Hoàn tất', DA_XU_LY_XONG: 'Đã xử lý xong', HUY: 'Đã huỷ',
  MOI: 'Chờ phòng ban', PB_XONG: 'Phòng ban đã xử lý',
};
export const TEN_AI = {
  HET_HANG: 'Hết hàng', SAP_HET: 'Sắp hết', DT_GIAM: 'Doanh thu giảm', DT_TANG: 'Doanh thu tăng', HQ_THAP: 'Hiệu quả thấp',
  KHO_CAN: 'Kho sắp cạn', DU_THUA: 'Dư thừa', SB_GIAM: 'Sức bán giảm', TOP_TANG: 'Mã tăng mạnh', DT_GIO_CAO: 'Doanh thu giờ cao', DT_GIO_THAP: 'Doanh thu giờ thấp',
};
export const MUC_AI = { KHAN: 'Khẩn', CANH_BAO: 'Cảnh báo', TICH_CUC: 'Tích cực', THONG_TIN: 'Thông tin' };

// giờ VN từ chuỗi ISO có múi giờ
const fmtGio = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', hour12: false });
const fmtNgay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' });
export const gioVN = (iso) => (iso ? fmtGio.format(new Date(iso)) : '');
export const ngayCua = (iso) => (iso ? fmtNgay.format(new Date(iso)) : '');
export const luc = (iso) => (iso ? `${gioVN(iso)} ${ngayCua(iso).slice(8, 10)}/${ngayCua(iso).slice(5, 7)}` : '—');
export const khoangGio = (gio) => {
  const g = n0(gio);
  if (Math.abs(g) < 1) return `${Math.round(Math.abs(g) * 60)} phút`;
  if (Math.abs(g) < 48) return `${(Math.round(Math.abs(g) * 10) / 10).toLocaleString('vi-VN')} giờ`;
  return `${(Math.round(Math.abs(g) / 2.4) / 10).toLocaleString('vi-VN')} ngày`;
};

// sắp xếp bảng theo tiêu đề (bấm lại = đảo chiều)
export function useSapXep(ds, khoa0, chieu0 = 1) {
  const [sx, setSx] = useState({ k: khoa0, c: chieu0 });
  const kq = useMemo(() => {
    const a = [...(ds || [])];
    const lay = typeof sx.k === 'function' ? sx.k : (r) => r[sx.k];
    a.sort((x, y) => {
      const p = lay(x), q = lay(y);
      if (p == null && q == null) return 0;
      if (p == null) return 1;
      if (q == null) return -1;
      if (typeof p === 'string' || typeof q === 'string') return String(p).localeCompare(String(q), 'vi') * sx.c;
      return (p - q) * sx.c;
    });
    return a;
  }, [ds, sx]);
  const bam = (k, c = -1) => setSx((s) => (s.k === k ? { k, c: -s.c } : { k, c }));
  return { ds: kq, sx, bam };
}
