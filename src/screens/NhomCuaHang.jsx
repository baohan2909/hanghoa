// =====================================================================================================
// NEW - 3.234.0: MENU "NHÓM CỬA HÀNG" (SQL 376) — tách riêng khỏi màn Chia hàng sale theo yêu cầu anh Hân
//   Mỗi cửa hàng / điểm bán / đội thuộc 1 nhóm: Cửa hàng sale (chỉ mã cột SALE CH) · Cửa hàng: Chính + Sale · Điểm bán: Chính + Sale
//   · Đội sale · Cửa hàng Chính. Luật tự động + gán tay từng nơi / hàng loạt + gợi ý theo % bán hàng sale 14 ngày.
//   Nhóm quyết định màn Chia hàng sale tự nhận nhóm, Đề nghị hàng / Chia hàng mới chặn mã ngoài danh sách, và kiểm khi tạo đơn Odoo.
// =====================================================================================================
import { useApp } from '../App.jsx';
import { NhomCuaHang } from './chiasale/QuanLySale.jsx';

export default function NhomCuaHangMan() {
  const { user, baoToast } = useApp();
  return (
    <div className="qls-man">
      <div className="cmdbar dh-cmd">
        <div className="dh-cmd-chu">
          <h1>Nhóm cửa hàng</h1>
          <div className="sub">Mỗi cửa hàng thuộc 1 nhóm — quyết định được chia hàng sale nào: Cửa hàng sale (cột SALE CH) · Cửa hàng: Chính + Sale · Điểm bán: Chính + Sale · Đội sale · Cửa hàng Chính. Đổi ở đây là áp dụng ngay cho Chia hàng sale, Đề nghị hàng, Chia hàng mới và khi tạo đơn Odoo.</div>
        </div>
      </div>
      <NhomCuaHang user={user} baoToast={baoToast} />
    </div>);
}
