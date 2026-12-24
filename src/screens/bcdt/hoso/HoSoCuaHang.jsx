// KHUNG CHỜ — luồng Hồ sơ cửa hàng thay toàn bộ tệp này (khi gộp lấy bản của luồng Hồ sơ). Props: ma, ctx, dong()
export default function HoSoCuaHang({ ma, dong }) { return <div className="bcdt-dang">Hồ sơ cửa hàng {ma} đang được xây dựng. <button onClick={dong}>Đóng</button></div>; }
