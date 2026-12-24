// KHUNG CHỜ — luồng In báo cáo thay toàn bộ tệp này. Props: ctx, phan ('tq' | 'ch' | 'onl'), dong()
export default function InBaoCao({ dong }) { return <div className="bcdt-dang">Phần in báo cáo đang được xây dựng. <button onClick={dong}>Đóng</button></div>; }
