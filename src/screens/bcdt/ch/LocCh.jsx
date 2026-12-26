// NEW - 3.254.0: bộ lọc nhiều lựa chọn (khu vực, loại cửa hàng) — bấm để thêm hoặc bỏ, bấm "Tất cả" để bỏ lọc. Dùng cho màn Hệ thống cửa hàng và hộp In doanh thu.
// ds [{ k, ten, so, mau }], chon [k] (rỗng = tất cả), dat(chon), nhan, tatCa (chữ của nút tất cả)
import { fmt } from '../chung.js';

export default function LocNhieu({ ds, chon, dat, nhan, tatCa = 'Tất cả', soTat }) {
  const bam = (k) => { const a = chon.includes(k) ? chon.filter((x) => x !== k) : [...chon, k]; dat(a.length === ds.length ? [] : ds.map((x) => x.k).filter((x) => a.includes(x))); };
  return (
    <div className="lcn" role="group" aria-label={nhan}>
      <span>{nhan}</span>
      <button type="button" className={!chon.length ? 'on' : ''} aria-pressed={!chon.length} onClick={() => dat([])}>{tatCa}{soTat != null && <em>{fmt(soTat)}</em>}</button>
      {ds.map((x) => { const on = chon.includes(x.k); return <button key={x.k} type="button" className={on ? 'on' : ''} aria-pressed={on} onClick={() => bam(x.k)}>{x.mau && <i style={{ background: x.mau }} />}{x.ten}{x.so != null && <em>{fmt(x.so)}</em>}</button>; })}
    </div>);
}
