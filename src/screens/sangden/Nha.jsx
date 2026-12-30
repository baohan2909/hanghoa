// NEW - 3.274.0: căn nhà của một cửa hàng. Đèn = số người đang làm (chưa có ai thì cả nhà xám, càng đông càng sáng) · mái = doanh thu so với trung bình một ngày của tuần trước · cờ = có đội sale
import { memo } from 'react';
import { MAI, lopPt, ptChu } from './tinh.js';

// mau: màu mái cho sẵn (bàn xếp người)
// 3.277.0 (anh Hân 30/12): thân nhà chỉ còn một ô vuông viền mỏng có số người, không cửa, không vách; màu ô sáng dần theo số người
export function HinhNha({ n = 0, muc = 0, mai = 'chua', mau, co, lop = '' }) {
  return (
    <svg className={'chs-nha m' + muc + ' ' + lop} viewBox="0 0 76 64" aria-hidden="true">
      {co && <g className="co"><path d="M38 9V1.5" /><path className="la" d="M38 1.2l10 3-10 3z" /></g>}
      <path className="mai" style={mau ? { fill: mau } : muc ? { fill: MAI[mai].mau } : undefined} d="M8.6 25.6 34.4 8.8a6.6 6.6 0 0 1 7.2 0l25.8 16.8c1.8 1.2 1 4-1.2 4H9.8c-2.2 0-3-2.8-1.2-4z" />
      {muc > 0 && mai === 'tang' && <path className="mt" d="M38 14.6l5.2 7.2H32.8z" />}
      {muc > 0 && mai === 'giam' && <path className="mt" d="M38 22.6l5.2-7.2H32.8z" />}
      <rect className="o" x="15.6" y="33.1" width="44.8" height="28.8" rx="2.6" />
      <text x="38" y="54" textAnchor="middle">{n}</text>
    </svg>);
}

export const ONha = memo(function ONha({ x, dong2, coPt, chon, dang, chuSs }) {
  return (
    <button type="button" className={'chs-o m' + x.muc + (dang ? ' dang' : '')} onClick={() => chon(x.ma)}
      aria-label={`${x.ten}: ${x.n ? x.n + ' người đang làm' : 'chưa có người'}${x.lech ? `, ${x.lech > 0 ? 'nhiều' : 'ít'} hơn ${chuSs} ${Math.abs(x.lech)} người` : ''}. ${dong2}${x.pt != null ? `, ${ptChu(x.pt)} so với trung bình tuần trước` : ''}`}>
      <span className="chs-hinh"><HinhNha n={x.n} muc={x.muc} mai={x.mai} co={x.nd > 0} />{x.lech !== 0 && <i className={'chs-lech ' + (x.lech > 0 ? 'tang' : 'giam')}>{x.lech > 0 ? '+' : '−'}{Math.abs(x.lech)}</i>}</span>
      <b>{x.ten}</b><small>{dong2}{coPt && x.pt != null && x.dt > 0 ? <em className={lopPt(x.pt)}>{ptChu(x.pt)}</em> : null}</small>
    </button>);
}, (a, b) => a.dong2 === b.dong2 && a.coPt === b.coPt && Math.round(a.x.pt ?? 1e6) === Math.round(b.x.pt ?? 1e6) && a.dang === b.dang && a.chon === b.chon && a.chuSs === b.chuSs && a.x.ma === b.x.ma && a.x.n === b.x.n && a.x.nd === b.x.nd && a.x.lech === b.x.lech && a.x.mai === b.x.mai);
