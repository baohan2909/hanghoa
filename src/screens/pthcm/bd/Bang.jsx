// NEW - SQL 386: tiêu đề cột bấm sắp xếp (dùng cho bảng thẻ Bản đồ / Thời tiết)
import { useState } from 'react';

export function useSx(k0, tang0 = false) {
  const [sx, setSx] = useState({ k: k0, tang: tang0 });
  const doi = (k, tangMacDinh = false) => setSx((s) => ({ k, tang: s.k === k ? !s.tang : tangMacDinh }));
  return [sx, doi];
}

export function DauSx({ k, sx, doi, children, cls = '', tang = false, style }) {
  const on = sx.k === k;
  return (
    <th className={(cls + (on ? ' on' : '')).trim()} style={style} aria-sort={on ? (sx.tang ? 'ascending' : 'descending') : 'none'}>
      <button type="button" onClick={() => doi(k, tang)}>{children}<i>{on ? (sx.tang ? '▲' : '▼') : '↕'}</i></button>
    </th>
  );
}
