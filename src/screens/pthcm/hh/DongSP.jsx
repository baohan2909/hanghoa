// NEW - Hàng hóa và thị hiếu · cấp "Dòng sản phẩm": cơ cấu dòng, mức giá niêm yết, màu, size, họa tiết
import { Fragment, useMemo, useState } from 'react';
import { fmt, n0, tienNgan, tyLe, MAU } from '../chung.js';
import { BdCot } from '../BieuDo.jsx';
import { Lech, moiNgay, pt, giaK, OMau, mauHex, Th, sapXep, Anh, Thanh, useHep } from './chungHh.jsx';

// ---------- cơ cấu dòng sản phẩm (ngành 2 → ngành 3) ----------
function CoCau({ d }) {
  const hep = useHep();
  const n = d.so_ngay, T = d.tong;
  const [sx, setSx] = useState({ k: 'sl', tang: false });
  const [mo, setMo] = useState({});
  const ds = useMemo(() => sapXep(d.dong || [], sx, { ten: (x) => x.ten, lech: (x) => tyLe(x.sl, x.sl0) }), [d, sx]);
  const max = Math.max(1, ...(d.dong || []).map((x) => n0(x.sl)));
  const dong = (x, con) => (
    <>
      <td className={'trai ten' + (con ? ' pthh-con' : '')}><b>{!con && x.con?.length > 1 ? <i className="pthh-mui">{mo[x.ten] ? '▾' : '▸'}</i> : null}{x.ten}</b></td>
      <td className="so"><b>{fmt(x.sl)}</b></td>
      <td className="so">{moiNgay(x.sl, n)}</td>
      <td><Thanh gt={x.sl} max={max} mau={con ? '#9FD8D0' : MAU.teal} nhan={pt(x.sl, T.sl)} /></td>
      <td><Lech a={x.sl} b={x.sl0} /></td>
      <td className="so pthh-an-hep">{pt(x.sl_s, x.sl, 0)}</td>
      <td className="so pthh-phai pthh-an-hep">{tienNgan(n0(x.dt) / n)}</td>
      <td className="so pthh-phai">{n0(x.sl) > 0 ? tienNgan(n0(x.dt) / n0(x.sl)) : '—'}</td>
    </>);
  return (
    <section className="pt-the">
      <div className="pt-the-dau"><h2>Cơ cấu dòng sản phẩm</h2><span>Bấm dòng để xem chi tiết ngành 3 · tỷ trọng theo số lượng</span></div>
      <div className="sc5-bang-o">
        <table className="sc5-bang pthh-bang">
          <colgroup><col style={{ width: '24%' }} /><col style={{ width: '10%' }} /><col style={{ width: '8%' }} /><col style={{ width: '19%' }} />
            <col style={{ width: '10%' }} />{!hep && <col style={{ width: '8%' }} />}{!hep && <col style={{ width: '11%' }} />}<col style={{ width: '10%' }} /></colgroup>
          <thead><tr>
            <Th k="ten" sx={sx} onSx={setSx} trai>Dòng sản phẩm</Th>
            <Th k="sl" sx={sx} onSx={setSx}>Số lượng</Th>
            <th>TB / ngày</th>
            <th>Tỷ trọng</th>
            <Th k="lech" sx={sx} onSx={setSx} title="So với kỳ trước cùng số ngày">So kỳ trước</Th>
            <th className="pthh-an-hep" title="Tỷ lệ số lượng hàng sale">Hàng sale</th>
            <th className="pthh-an-hep pthh-phai" title="Doanh thu trung bình mỗi ngày">DT / ngày</th>
            <th className="pthh-phai" title="Doanh thu ÷ số lượng">Giá bán TB</th>
          </tr></thead>
          <tbody>
            <tr className="tong">
              <td className="trai"><b>Tổng</b></td><td className="so"><b>{fmt(T.sl)}</b></td><td className="so">{moiNgay(T.sl, n)}</td>
              <td>100%</td><td><Lech a={T.sl} b={T.sl0} /></td><td className="so pthh-an-hep">{pt(T.sl_s, T.sl, 0)}</td>
              <td className="so pthh-phai pthh-an-hep">{tienNgan(n0(T.dt) / n)}</td><td className="so pthh-phai">{n0(T.sl) > 0 ? tienNgan(n0(T.dt) / n0(T.sl)) : '—'}</td>
            </tr>
            {ds.map((x) => (
              <Fragment key={x.ten}>
                <tr onClick={() => setMo((m) => ({ ...m, [x.ten]: !m[x.ten] }))}>{dong(x)}</tr>
                {mo[x.ten] && x.con?.length > 1 && x.con.map((c) => <tr key={x.ten + c.ten} className="khong-bam pthh-tr-con">{dong(c, true)}</tr>)}
              </Fragment>))}
          </tbody>
        </table>
      </div>
    </section>);
}

// ---------- mức giá niêm yết ----------
function MucGia({ d }) {
  const n = d.so_ngay, T = d.tong;
  const ds = d.muc_gia || [];
  const max = Math.max(1, ...ds.map((x) => n0(x.sl)));
  return (
    <section className="pt-the">
      <div className="pt-the-dau"><h2>Mức giá niêm yết</h2><span>Giá trên nhãn · giá niêm yết TB {T.gny ? tienNgan(T.gny) : '—'}</span></div>
      <div className="sc5-bang-o">
        <table className="sc5-bang pthh-bang">
          <colgroup><col style={{ width: '22%' }} /><col style={{ width: '15%' }} /><col style={{ width: '14%' }} /><col style={{ width: '31%' }} /><col style={{ width: '18%' }} /></colgroup>
          <thead><tr><th className="trai">Giá niêm yết</th><th>Số lượng</th><th>TB / ngày</th><th>Tỷ trọng</th><th>So kỳ trước</th></tr></thead>
          <tbody>
            <tr className="tong"><td className="trai"><b>Tổng</b></td><td className="so"><b>{fmt(T.sl)}</b></td><td className="so">{moiNgay(T.sl, n)}</td><td>100%</td><td><Lech a={T.sl} b={T.sl0} /></td></tr>
            {ds.map((x) => (
              <tr key={String(x.gia)} className="khong-bam">
                <td className="trai"><b>{giaK(x.gia)}</b></td><td className="so"><b>{fmt(x.sl)}</b></td><td className="so">{moiNgay(x.sl, n)}</td>
                <td><Thanh gt={x.sl} max={max} mau={MAU.vang} nhan={pt(x.sl, T.sl)} /></td><td><Lech a={x.sl} b={x.sl0} /></td>
              </tr>))}
          </tbody>
        </table>
      </div>
    </section>);
}

// ---------- màu sắc (vẽ đúng màu thật) ----------
function MauSac({ d, onTuDien }) {
  const hep = useHep();
  const n = d.so_ngay, T = d.tong;
  const [du, setDu] = useState(false);
  const ds = d.mau || [];
  const gon = ds.length > 15 && !du;
  const hien = gon ? ds.slice(0, 12) : ds;
  const con = gon ? ds.slice(12) : [];
  const max = Math.max(1, ...ds.map((x) => n0(x.sl)));
  const cho = ds.filter((x) => x.ma && !x.da_duyet).length;
  const dai = ds.filter((x) => n0(x.sl) > 0);
  return (
    <section className="pt-the">
      <div className="pt-the-dau">
        <h2>Màu sắc</h2>
        <span>{fmt(ds.length)} màu{cho ? <> · {onTuDien ? <button type="button" className="pthh-lien" onClick={onTuDien}>{fmt(cho)} màu chờ duyệt tên</button> : <>{fmt(cho)} màu chờ duyệt tên</>}</> : null}</span>
      </div>
      <div className="pthh-dai" role="img" aria-label="Tỷ trọng màu">
        {dai.map((x) => <i key={x.ma || '-'} title={`${x.ten}: ${pt(x.sl, T.sl)}`} className="pthh-dai-o"
          style={{ flexGrow: n0(x.sl), backgroundColor: mauHex(x.hex) }} />)}
      </div>
      <div className="sc5-bang-o">
        <table className="sc5-bang pthh-bang">
          <colgroup><col style={{ width: '30%' }} /><col style={{ width: '12%' }} /><col style={{ width: '11%' }} /><col style={{ width: '25%' }} /><col style={{ width: '12%' }} />{!hep && <col style={{ width: '10%' }} />}</colgroup>
          <thead><tr><th className="trai">Màu</th><th>Số lượng</th><th>TB / ngày</th><th>Tỷ trọng</th><th>So kỳ trước</th><th className="pthh-an-hep">Số mẫu</th></tr></thead>
          <tbody>
            <tr className="tong"><td className="trai"><b>Tổng</b></td><td className="so"><b>{fmt(T.sl)}</b></td><td className="so">{moiNgay(T.sl, n)}</td><td>100%</td><td><Lech a={T.sl} b={T.sl0} /></td><td className="so pthh-an-hep">{fmt(T.so_ma)}</td></tr>
            {hien.map((x) => (
              <tr key={x.ma || '-'} className="khong-bam">
                <td className="trai pthh-mau-ten"><OMau hex={x.hex} /><b>{x.ten}</b><small>{x.ma || ''}</small>{x.ma && !x.da_duyet && <em className="pthh-cho">chờ duyệt</em>}</td>
                <td className="so"><b>{fmt(x.sl)}</b></td><td className="so">{moiNgay(x.sl, n)}</td>
                <td><Thanh gt={x.sl} max={max} mau={mauHex(x.hex)} nhan={pt(x.sl, T.sl)} /></td>
                <td><Lech a={x.sl} b={x.sl0} /></td><td className="so pthh-an-hep">{fmt(x.so_ma)}</td>
              </tr>))}
            {con.length > 0 && (
              <tr className="khong-bam pthh-tr-con">
                <td className="trai"><b>Các màu khác ({con.length})</b></td>
                <td className="so"><b>{fmt(con.reduce((s, x) => s + n0(x.sl), 0))}</b></td>
                <td className="so">{moiNgay(con.reduce((s, x) => s + n0(x.sl), 0), n)}</td>
                <td>{pt(con.reduce((s, x) => s + n0(x.sl), 0), T.sl)}</td>
                <td><Lech a={con.reduce((s, x) => s + n0(x.sl), 0)} b={con.reduce((s, x) => s + n0(x.sl0), 0)} /></td>
                <td className="so pthh-an-hep">{fmt(con.reduce((s, x) => s + n0(x.so_ma), 0))}</td>
              </tr>)}
          </tbody>
        </table>
      </div>
      {ds.length > 15 && <div className="sc5-them"><button type="button" className="sc5-nut phu" onClick={() => setDu((v) => !v)}>{du ? 'Thu gọn' : `Xem đủ ${ds.length} màu`}</button></div>}
    </section>);
}

// ---------- size ----------
function Size({ d }) {
  const n = d.so_ngay, T = d.tong;
  const ds = d.size || [];
  return (
    <section className="pt-the">
      <div className="pt-the-dau"><h2>Size</h2><span>Số lượng TB / ngày · kỳ này so với kỳ trước</span></div>
      {ds.length > 1 && (
        <BdCot nhan={ds.map((x) => x.size)} nhom cao={190}
          chong={[{ ten: 'Kỳ này', mau: MAU.tealDam, gt: ds.map((x) => n0(x.sl) / n) }, { ten: 'Kỳ trước', mau: '#C9CFD6', gt: ds.map((x) => n0(x.sl0) / n) }]}
          fmtY={(v) => fmt(v, v < 10 && v % 1 ? 1 : 0)} />)}
      <div className="sc5-bang-o">
        <table className="sc5-bang pthh-bang">
          <colgroup><col style={{ width: '24%' }} /><col style={{ width: '19%' }} /><col style={{ width: '19%' }} /><col style={{ width: '19%' }} /><col style={{ width: '19%' }} /></colgroup>
          <thead><tr><th className="trai">Size</th><th>Số lượng</th><th>TB / ngày</th><th>Tỷ trọng</th><th>So kỳ trước</th></tr></thead>
          <tbody>
            <tr className="tong"><td className="trai"><b>Tổng</b></td><td className="so"><b>{fmt(T.sl)}</b></td><td className="so">{moiNgay(T.sl, n)}</td><td>100%</td><td><Lech a={T.sl} b={T.sl0} /></td></tr>
            {ds.map((x) => (
              <tr key={x.size} className="khong-bam"><td className="trai"><b>{x.size}</b></td><td className="so"><b>{fmt(x.sl)}</b></td>
                <td className="so">{moiNgay(x.sl, n)}</td><td className="so">{pt(x.sl, T.sl)}</td><td><Lech a={x.sl} b={x.sl0} /></td></tr>))}
          </tbody>
        </table>
      </div>
    </section>);
}

// ---------- họa tiết bán chạy ----------
function HoaTiet({ d, onMo, xem }) {
  const n = d.so_ngay, T = d.tong;
  const ds = d.hoa_tiet || [];
  if (!ds.length) return null;
  const tongHt = ds.reduce((s, x) => s + n0(x.sl), 0);
  return (
    <section className="pt-the">
      <div className="pt-the-dau">
        <h2>Họa tiết bán chạy</h2>
        <span>Top {ds.length} họa tiết · {d.ng === 'BH' ? 'chỉ tính hàng hoa văn và sơn mài' : 'theo số mẫu trên mã'} · chiếm {pt(tongHt, T.sl)} số lượng</span>
      </div>
      <div className="pthh-ht">
        {ds.map((x, i) => (
          <button type="button" key={x.ht} className="pthh-ht-the" onClick={() => onMo(x.ma_gop)} title={`Mở mẫu bán chạy nhất của họa tiết ${x.ht}`}>
            <Anh src={x.hinh} ten={x.ten} cls="vua" xem={xem} />
            <span className="pthh-ht-chu">
              <b><em>{i + 1}</em> Họa tiết {x.ht}</b>
              <small>{x.ma_gop}</small>
              <span className="pthh-ht-so"><strong>{moiNgay(x.sl, n)}</strong> / ngày · {fmt(x.sl)} cái · {pt(x.sl, T.sl)}</span>
              <span className="pthh-ht-so"><Lech a={x.sl} b={x.sl0} chip /> {fmt(x.so_ma)} mẫu</span>
            </span>
          </button>))}
      </div>
    </section>);
}

export default function DongSP({ d, onMo, xem, onTuDien }) {
  return (
    <>
      <div className="pthh-hai">
        <CoCau d={d} />
        <MucGia d={d} />
      </div>
      <div className="pthh-hai">
        <MauSac d={d} onTuDien={onTuDien} />
        <Size d={d} />
      </div>
      <HoaTiet d={d} onMo={onMo} xem={xem} />
    </>);
}
