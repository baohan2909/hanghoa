// =====================================================================================================
// NEW - 3.206.0: CHIA HÀNG — gom 4 tính năng chia hàng về MỘT mục để khỏi phân mảnh
//   Chia hàng mới (cho cửa hàng) · Chia hàng đội sale · Chia hàng online · Chia hàng cửa hàng sale
//   Mã màn cũ giữ nguyên (chiamoi / doisale / chiaonline) → Siêu trí tuệ, đường dẫn cũ, nhật ký vẫn đúng; thẻ mới: chiasale.
//   Bấm "Chia hàng" trên menu → mở lại thẻ dùng gần nhất (nhớ trên máy).
// =====================================================================================================
import { lazy, Suspense, useEffect } from 'react';

const ChiaHangMoi = lazy(() => import('./ChiaHangMoi.jsx'));
const DoiSale = lazy(() => import('./DoiSale.jsx'));
const ChiaOnline = lazy(() => import('./ChiaOnline.jsx'));
const ChiaSale = lazy(() => import('./ChiaSale.jsx'));

export const CHIA_THE = [
  ['chiamoi', 'Chia hàng mới', 'cho cửa hàng'],
  ['doisale', 'Chia hàng đội sale', 'đội bán lưu động'],
  ['chiaonline', 'Chia hàng online', 'kho online các tỉnh'],
  ['chiasale', 'Chia hàng cửa hàng sale', 'nhiều cửa hàng sale cùng lúc'],
];
export const CHIA_MA = CHIA_THE.map((x) => x[0]);
const LS = 'ns_chia_the_cuoi';
export const theCuoi = () => { try { const v = localStorage.getItem(LS); return CHIA_MA.includes(v) ? v : 'chiamoi'; } catch { return 'chiamoi'; } };

export default function ChiaHang({ tab, chonTab }) {
  const the = CHIA_MA.includes(tab) ? tab : theCuoi();
  useEffect(() => { try { localStorage.setItem(LS, the); } catch { /* bỏ qua */ } }, [the]);
  const Man = { chiamoi: ChiaHangMoi, doisale: DoiSale, chiaonline: ChiaOnline, chiasale: ChiaSale }[the];
  return (
    <>
      <nav className="chh-the" aria-label="Các loại chia hàng">
        {CHIA_THE.map(([k, t, mo]) => (
          <button key={k} className={the === k ? 'on' : ''} aria-current={the === k ? 'page' : undefined} onClick={() => chonTab(k)}>
            <b>{t}</b><small>{mo}</small>
          </button>))}
      </nav>
      <Suspense fallback={<div className="odn-trong">Đang mở…</div>}>
        <Man key={the} chonTab={chonTab} tab={the} />
      </Suspense>
    </>);
}
