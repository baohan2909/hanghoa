// NEW - 3.242.x: Tổng quan hệ thống — mảnh giao diện dùng chung (nút chọn nhóm, tiêu đề cột sắp xếp, mũi tên mở dòng, hình sản phẩm)
import { useState } from 'react';

// nút chọn nhóm: ds = [[giá trị, nhãn]] — nút đang chọn nền đặc #1E5F63
export function Seg({ ds, v, doi, nhan, nho }) {
  return (
    <div className={'bctq-seg' + (nho ? ' nho' : '')} role="group" aria-label={nhan}>
      {ds.map(([k, t]) => <button key={k} type="button" className={v === k ? 'on' : ''} aria-pressed={v === k} onClick={() => doi(k)}>{t}</button>)}
    </div>);
}

// tiêu đề cột bấm để sắp xếp · canh: 'trai' | 'giua' | 'phai'
export function ThSx({ k, sx, doi, chu, canh = 'giua', children, phu, lop = '' }) {
  const on = sx.k === k;
  return (
    <th className={`${canh} ${lop}`} aria-sort={on ? (sx.tang ? 'ascending' : 'descending') : 'none'}>
      <button type="button" onClick={() => doi(k, chu)} className={on ? 'on' : ''}>
        <span className="bctq-th-chu"><b>{children}</b>{phu && <small>{phu}</small>}</span>
        <svg viewBox="0 0 10 14" width="8" height="12" aria-hidden="true" className="bctq-th-mui">
          <path d="M5 1 1.5 5h7z" opacity={on && sx.tang ? 1 : 0.28} /><path d="M5 13 1.5 9h7z" opacity={on && !sx.tang ? 1 : 0.28} />
        </svg>
      </button>
    </th>);
}

export function Chev({ mo }) {
  return (
    <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" className={'bctq-chev' + (mo ? ' mo' : '')}>
      <path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>);
}

export function MuiTen() {
  return (
    <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" className="bctq-mui">
      <path d="M6 3.5 10.5 8 6 12.5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>);
}

// hình sản phẩm: tải chậm; lỗi / chưa có hình → ô chữ mã
export function Hinh({ url, ma, co = 44 }) {
  const [loi, setLoi] = useState(false);
  return (
    <span className="bctq-hinh" style={{ width: co, height: co }}>
      {url && !loi ? <img src={url} alt={ma} loading="lazy" decoding="async" onError={() => setLoi(true)} /> : <em>{String(ma || '').split('-')[0]}</em>}
    </span>);
}
