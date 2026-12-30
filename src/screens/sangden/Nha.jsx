// NEW - 3.274.0: căn nhà của một cửa hàng. Đèn = số người đang làm (chưa có ai thì cả nhà xám, càng đông càng sáng) · mái = doanh thu so với trung bình một ngày của tuần trước · cờ = có đội sale
import { memo } from 'react';
import { MAI, ptChu } from './tinh.js';

export function HinhNha({ n = 0, muc = 0, mai = 'chua', co, lop = '' }) {
  return (
    <svg className={'chs-nha m' + muc + ' ' + lop} viewBox="0 0 76 64" aria-hidden="true">
      <ellipse className="dat" cx="38" cy="58" rx="31" ry="4.6" />
      {co && <g className="co"><path d="M38 11V1.5" /><path className="la" d="M38 1.2l11 3.3-11 3.3z" /></g>}
      <path className="mai" style={muc ? { fill: MAI[mai].mau } : undefined} d="M7.6 26.6 34.4 9.1a6.6 6.6 0 0 1 7.2 0l26.8 17.5c1.9 1.2 1 4.1-1.2 4.1H8.8c-2.2 0-3.1-2.9-1.2-4.1z" />
      {muc > 0 && mai.startsWith('tang') && <path className={'mt ' + mai} d="M38 15.4l5.4 7.4H32.6z" />}
      {muc > 0 && mai.startsWith('giam') && <path className={'mt ' + mai} d="M38 23.4l5.4-7.4H32.6z" />}
      <path className="tuong" d="M13 30.7h50v24.8a2.4 2.4 0 0 1-2.4 2.4H15.4a2.4 2.4 0 0 1-2.4-2.4z" />
      <rect className="kinh" x="17.4" y="34.6" width="27.2" height="18" rx="1.8" />
      <path className="cua" d="M48.6 36.4a1.8 1.8 0 0 1 1.8-1.8h6.4a1.8 1.8 0 0 1 1.8 1.8v21.5h-10z" />
      {n > 0 ? <text x="31" y="48.6" textAnchor="middle">{n}</text> : <path className="song" d="M31 34.6v18M17.4 43.6h27.2" />}
    </svg>);
}

export const ONha = memo(function ONha({ x, dong2, coPt, chon, dang, chuSs }) {
  return (
    <button type="button" className={'chs-o m' + x.muc + (dang ? ' dang' : '')} onClick={() => chon(x.ma)}
      aria-label={`${x.ten}: ${x.n ? x.n + ' người đang làm' : 'chưa có người'}${x.lech ? `, ${x.lech > 0 ? 'nhiều' : 'ít'} hơn ${chuSs} ${Math.abs(x.lech)} người` : ''}. ${dong2}${x.pt != null ? `, ${ptChu(x.pt)} so với trung bình tuần trước` : ''}`}>
      <span className="chs-hinh"><HinhNha n={x.n} muc={x.muc} mai={x.mai} co={x.nd > 0} />{x.lech !== 0 && <i className={'chs-lech ' + (x.lech > 0 ? 'tang' : 'giam')}>{x.lech > 0 ? '+' : '−'}{Math.abs(x.lech)}</i>}</span>
      <b>{x.ten}</b><small>{dong2}{coPt && x.pt != null && x.dt > 0 ? <em className={x.pt >= 10 ? 'tang' : x.pt <= -10 ? 'giam' : ''}>{ptChu(x.pt)}</em> : null}</small>
    </button>);
}, (a, b) => a.dong2 === b.dong2 && a.coPt === b.coPt && Math.round(a.x.pt ?? 1e6) === Math.round(b.x.pt ?? 1e6) && a.dang === b.dang && a.chon === b.chon && a.chuSs === b.chuSs && a.x.ma === b.x.ma && a.x.n === b.x.n && a.x.nd === b.x.nd && a.x.lech === b.x.lech && a.x.mai === b.x.mai);
