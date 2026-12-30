// NEW - 3.274.0: căn nhà của một cửa hàng. Ô vuông = số người đang làm (càng đông càng sáng) · mái = doanh thu so với trung bình một ngày của tuần trước · cờ vàng = trong ngày có đội sale
// 3.280.0 (anh Hân 30/12): bỏ mũi tên trắng trên mái vì màu đã đủ nói; người chỉ dùng ánh sáng trắng, chỉ doanh thu mới có xanh đỏ; số người đổi thì số trượt và loang sáng một nhịp
import { memo, useState } from 'react';
import { MAI, lopPt, ptChu } from './tinh.js';

// mau: màu mái cho sẵn (bàn xếp người) · huong: 1 vừa thêm người, -1 vừa bớt người
export function HinhNha({ n = 0, muc = 0, mai = 'chua', mau, co, lop = '', huong = 0 }) {
  return (
    <svg className={'chs-nha m' + muc + ' ' + lop} viewBox="0 0 76 64" aria-hidden="true">
      {co && <g className="co"><path d="M38 9V1.2" /><path className="la" d="M38 .8l11 3.4L38 7.6z" /></g>}
      <path className="mai" style={mau ? { fill: mau } : { fill: MAI[mai].mau }} d="M8.6 25.6 34.4 8.8a6.6 6.6 0 0 1 7.2 0l25.8 16.8c1.8 1.2 1 4-1.2 4H9.8c-2.2 0-3-2.8-1.2-4z" />
      <path className="bong" d="M41.6 8.8l25.8 16.8c1.8 1.2 1 4-1.2 4H38V7.8c1.2 0 2.5.3 3.6 1z" />
      <rect className="o" x="15" y="32.6" width="46" height="29.4" rx="5" />
      <text key={n} className={huong > 0 ? 'len' : huong < 0 ? 'xuong' : ''} x="38" y="54" textAnchor="middle">{n}</text>
    </svg>);
}

export const ONha = memo(function ONha({ x, dong2, coPt, chon, dang, chuSs, net }) {
  const [cu, setCu] = useState({ n: x.n, h: 0 });
  if (cu.n !== x.n) setCu({ n: x.n, h: x.n > cu.n ? 1 : -1 });
  return (
    <button type="button" className={'chs-o m' + x.muc + (dang ? ' dang' : '')} onClick={() => chon(x.ma)}
      aria-label={`${x.ten}: ${x.n ? x.n + ' người đang làm' : 'chưa có người'}${x.lech ? `, ${x.lech > 0 ? 'nhiều' : 'ít'} hơn ${chuSs} ${Math.abs(x.lech)} người` : ''}${x.coDoi ? ', có đội sale' : ''}. ${dong2}${x.pt != null ? `, ${ptChu(x.pt)} so với trung bình tuần trước` : ''}`}>
      <span className="chs-hinh">{cu.h !== 0 && <i key={cu.n} className={'chs-song ' + (cu.h > 0 ? 'len' : 'xuong')} onAnimationEnd={() => setCu((c) => ({ ...c, h: 0 }))} />}<HinhNha n={x.n} muc={x.muc} mai={x.mai} co={x.coDoi} huong={cu.h} />{x.lech !== 0 && <i className={'chs-lech ' + (x.lech > 0 ? 'them' : 'bot')}>{x.lech > 0 ? '+' : '−'}{Math.abs(x.lech)}</i>}</span>
      <b>{x.ten}</b><small>{dong2}{coPt && x.pt != null && x.dt > 0 ? <em className={lopPt(x.pt)}>{ptChu(x.pt)}</em> : null}</small>
      {net && <span className="chs-net" aria-hidden="true">{[0, 1].map((k) => <svg key={k} viewBox="0 0 100 12" preserveAspectRatio="none"><path d={net} vectorEffect="non-scaling-stroke" /></svg>)}</span>}
    </button>);
}, (a, b) => a.dong2 === b.dong2 && a.coPt === b.coPt && a.net === b.net && Math.round(a.x.pt ?? 1e6) === Math.round(b.x.pt ?? 1e6) && a.dang === b.dang && a.chon === b.chon && a.chuSs === b.chuSs && a.x.ma === b.x.ma && a.x.n === b.x.n && a.x.coDoi === b.x.coDoi && a.x.lech === b.x.lech && a.x.mai === b.x.mai);
