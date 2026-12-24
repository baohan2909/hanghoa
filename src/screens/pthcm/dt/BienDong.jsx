// NEW - 3.240.x: khối "Biến động cần chú ý" — ngày cuối kỳ của từng cửa hàng so với TB 4 tuần gần nhất cùng thứ
// (Tăng mạnh / Giảm mạnh khi |z| ≥ 2; Giảm 3 ngày liền khi 3 ngày đều thấp hơn TB cùng thứ từ 15%), kèm câu nguyên nhân.
import { useState } from 'react';
import { ddmm, tenGon } from '../chung.js';
import { LOAI_BD, ptChu, tienDau, trTr } from './tienIch.js';

const tienGon = (d) => (d == null ? '—' : d === 0 ? '0' : Math.abs(d) >= 1e6 ? trTr(d) : Math.round(d / 1e3) + 'k');

function Muc({ m, onChon, gon }) {
  return (
    <div className={'ptdt-bd-muc ' + (LOAI_BD[m.loai]?.lop || '')}>
      <div className="ptdt-bd-dau">
        {(m.nhan || [m.loai]).map((x) => <span key={x} className={'pt-chip ' + (LOAI_BD[x]?.lop === 'hong' ? 'ptdt-chip-hong' : LOAI_BD[x]?.lop)}>{LOAI_BD[x]?.ten || x}</span>)}
        <button type="button" className="ptdt-ten" onClick={() => onChon && onChon(m.ma)} title={`${m.ten} (${m.ma})`}>{tenGon(m.ten)}</button>
        <span className="ptdt-bd-so"><b>{tienGon(m.dt)}</b> · TB cùng thứ {tienGon(m.tb)} · <b className={m.pt >= 0 ? 'pt-tang' : 'pt-giam'}>{ptChu(m.pt)}</b></span>
      </div>
      {!gon && <p className="ptdt-bd-cau">{m.cau}</p>}
      {!gon && m.don > 0 && <div className="ptdt-bd-pr">
        <span>Phần do số đơn <b className={m.phan_don >= 0 ? 'pt-tang' : 'pt-giam'}>{tienDau(m.phan_don)}</b></span>
        <span>Phần do giá trị TB/hóa đơn <b className={m.phan_gtri >= 0 ? 'pt-tang' : 'pt-giam'}>{tienDau(m.phan_gtri)}</b></span>
      </div>}
      {gon && <p className="ptdt-bd-cau gon">{m.cau}</p>}
    </div>
  );
}

export default function BienDong({ bd, onChon, gioiHan = 6, gon = false }) {
  const [mo, setMo] = useState({});
  const ds = bd?.ds || [];
  if (!ds.length) return <div className="ptdt-trong">Ngày {ddmm(bd?.ngay)} không có cửa hàng nào biến động vượt ngưỡng so với TB 4 tuần cùng thứ.</div>;
  const nhom = [
    ['giam', 'Giảm', ds.filter((m) => m.loai !== 'tang_manh')],
    ['tang', 'Tăng mạnh', ds.filter((m) => m.loai === 'tang_manh')],
  ].filter((x) => x[2].length);
  return (
    <div className="ptdt-bd">
      {nhom.map(([k, t, a]) => {
        const hien = mo[k] ? a : a.slice(0, gioiHan);
        return (
          <div key={k} className="ptdt-bd-nhom">
            <div className="ptdt-bd-nhom-dau"><b>{t}</b><span>{a.length} cửa hàng</span></div>
            {hien.map((m) => <Muc key={m.ma} m={m} onChon={onChon} gon={gon} />)}
            {a.length > gioiHan && <button type="button" className="sc5-nut phu ptdt-them" onClick={() => setMo((x) => ({ ...x, [k]: !x[k] }))}>
              {mo[k] ? 'Thu gọn' : `Xem thêm ${a.length - gioiHan} cửa hàng`}</button>}
          </div>);
      })}
    </div>
  );
}
