// NEW - 3.242.x: HỒ SƠ CỬA HÀNG — thành phần nhỏ dùng chung trong hồ sơ (tiêu đề cột sắp xếp, chip %, khung mục)
import { ptChu, lopPt } from './tienIch.js';

export const Chip = ({ v, sau, nguong }) => <span className={'bchs-chip ' + lopPt(v, nguong)}>{ptChu(v)}{sau ? ' ' + sau : ''}</span>;

// tiêu đề cột bấm để sắp xếp — lop: 'so' (canh giữa) | 'tien' (canh phải) | '' (chữ, canh trái)
export function Th({ k, sx, bam, lop = 'so', chu = false, children, title }) {
  const on = sx?.k === k;
  return (
    <th className={lop + ' bam' + (on ? ' on' : '')} title={title} onClick={() => bam(k, chu)} aria-sort={on ? (sx.tang ? 'ascending' : 'descending') : 'none'}>
      <span>{children}</span><i className={'bchs-mui' + (on ? (sx.tang ? ' len' : ' xuong') : '')} />
    </th>);
}

export function Muc({ id, ten, phu, children, nut, lop = '' }) {
  return (
    <section className={'bchs-muc ' + lop} id={id}>
      <header className="bchs-muc-dau">
        <div><h3>{ten}</h3>{phu && <p>{phu}</p>}</div>
        {nut && <div className="bchs-muc-nut">{nut}</div>}
      </header>
      {children}
    </section>);
}

export function Seg({ ds, chon, dat, nho }) {
  return (
    <div className={'bchs-seg' + (nho ? ' nho' : '')} role="group">
      {ds.map(([k, t, so]) => <button key={k} className={chon === k ? 'on' : ''} onClick={() => dat(k)}>{t}{so != null && <em>{so}</em>}</button>)}
    </div>);
}

export const Trong = ({ chu }) => <div className="bchs-trong">{chu}</div>;
