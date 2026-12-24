// KHUNG CHỜ — luồng Hồ sơ cửa hàng trong ngày thay toàn bộ tệp này. Props: ma, ngay, ctx, dong()
export default function HoSoNgay({ ma, ngay, dong }) { return <div className="nc-dang">Hồ sơ {ma} ngày {ngay} đang được xây dựng. <button type="button" onClick={dong}>Đóng</button></div>; }
