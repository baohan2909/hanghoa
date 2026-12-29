// NEW: BÀN LÀM VIỆC — danh sách để viết: mỗi mép bàn một cột, đúng thứ tự đi quanh bàn, chạm vào dòng là đánh dấu đã viết.
// Props: b, viet Set(mã), doi(mã), hep (đặt cạnh mô hình: ba cột)
import { ngh } from '../../ten.js';
import { CANH, MAU_NHOM, choDoi, huong, lech, tenKn } from './duLieuBan.js';
import { ThePhu } from './CaiBan.jsx';

const huongDi = { tren: 'từ phải qua trái', phai: 'từ trên xuống', trai: 'từ trên xuống', duoi: 'từ phải qua trái', doi: 'từ trên xuống' };
const chenh = (x) => <em>{x.dt || x.d0 ? lech(x) : 'không có đơn'}</em>;
function Cot({ ten, cho, mau, k, ds, viet, doi, hep }) {
  const xong = ds.filter((x) => viet.has(x.ma)).length;
  return (
    <section className={`blv-cot ${k}`} style={{ '--m': mau }}>
      <header><i /><div><h4>{ten}</h4><p>{cho}, {huongDi[k]}</p></div>{ds.length > 0 && <span className={xong === ds.length ? 'du' : ''}>{xong}/{ds.length}</span>}</header>
      {ds.length ? <ol>{ds.map((x, i) => { const on = viet.has(x.ma); return (
        <li key={x.ma}><button type="button" className={`blv-dong ${huong(x)}${on ? ' xong' : ''}`} aria-pressed={on} onClick={() => doi(x.ma)}>
          <span className="stt">{i + 1}{hep && <ThePhu x={x} kieu="gon" />}</span><span className="ten">{x.ten}{x.loai === 'doi' ? <small>{choDoi(x)}</small> : !hep && <ThePhu x={x} kieu="hep" />}</span>
          <span className="so"><b>{ngh(x.dt)}</b></span>
          <span className="d2"><small className="cs"><i>Chính</i><u className="c">{ngh(x.c)}</u><i>Sale</i><u className="s">{ngh(x.s)}</u></small>{x.sn === 1 && chenh(x)}</span>
          {x.coO && <small className="cs onl3"><i>Online</i><u className="onl">{ngh(x.o)}</u>{!hep && x.sn > 1 && <><i>Cộng</i><u className="onl">{ngh(x.congO)}</u></>}{!hep && !x.trung && <><i>TB {tenKn(x.kn).toLowerCase()}</i><u className="onl">{ngh(x.ko / x.kn)}</u></>}</small>}
          {x.sn > 1 ? <span className="d2 ky"><small className="cs"><i>Cộng</i><u>{ngh(x.cong)}</u>{!hep && !x.trung && <><i>TB {tenKn(x.kn).toLowerCase()}</i><u>{ngh(x.ky / x.kn)}</u></>}</small>{chenh(x)}</span>
            : <small className="cs ky"><i>TB {tenKn(x.kn).toLowerCase()}</i><u>{ngh(x.ky / x.kn)}</u><u className="c">{ngh(x.kc / x.kn)}</u><u className="s">{ngh(x.ks / x.kn)}</u></small>}
          <span className="o" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5.5 12.5l4.2 4.2L18.5 8" /></svg></span>
        </button></li>); })}</ol> : <p className="khong">Không có thẻ nào ở đây</p>}
    </section>);
}
export default function DanhSachViet({ b, viet, doi, hep }) {
  const c = (k) => { const x = CANH.find((y) => y.k === k); return <Cot key={k} k={k} ten={x.ten} cho={x.cho} mau={MAU_NHOM[x.n]} ds={b[k]} viet={viet} doi={doi} hep={hep} />; };
  return (
    <div className={'blv-ds' + (hep ? ' hep' : '')}>
      <div className="blv-cum">{c('tren')}{c('phai')}</div>
      <div className="blv-cum">{c('trai')}</div>
      <div className="blv-cum">{c('duoi')}<Cot k="doi" ten="Đội sale" cho="Giữa bàn" mau="#E3A62F" ds={b.doi} viet={viet} doi={doi} hep={hep} /></div>
    </div>);
}
