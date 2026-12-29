// NEW - 3.242.x: Tổng quan hệ thống — So sánh 5 khu vực (+ "Không theo khu vực" để cột Tổng = toàn hệ thống)
//   Bấm một khu vực → phần Hệ thống cửa hàng đã lọc khu vực đó (ctx.datKv + ctx.datPhan('ch')).
//   Mỗi ô kênh: [cả kỳ, trung bình ngày, trung bình ngày của kỳ so sánh] (SQL 394); 3.268.0: số lượng, số đơn theo khu vực (SQL 480), số lớn là cả kỳ, số nhỏ bên dưới là trung bình ngày
import { useState } from 'react';
import { fmt, n0, KV_MAU } from '../chung.js';
import { TEN, ngh, moiNgay } from '../ten.js';
import { ptSo, ptChu, lopPt, sapXep, doiSx, ganSs } from './chung.js';
import { ThSx, MuiTen } from './ui.jsx';
import { useBangXem, NutBang } from '../BangXem.jsx';

const COT = [['ch', TEN.CH], ['ds', TEN.DS], ['ttch', TEN.ONL_CH], ['cty', TEN.ONL_CTY]];

export default function BangKv({ d, ctx }) {
  const [sx, setSx] = useState({ k: null, tang: false }), bx = useBangXem('tq_kv', 'So sánh 5 khu vực', { an: [TEN.don, moiNgay(TEN.don, false)] });
  const mot = d.ky?.n === 1;
  const so = ganSs(d.ky);
  const coSs = (d.ky?.ss_nd || 0) > 0;
  const ds = d.kv || [];
  const kv = ds.filter((x) => x.ma), ngoai = ds.find((x) => !x.ma);
  const v = (a, i) => (a == null || a[i] == null ? null : n0(a[i]));
  const cong = (k, i) => ds.reduce((s, x) => s + n0(x[k]?.[i]), 0);
  const tongK = cong('tong', 0), tongTb = cong('tong', 1), tongSs = coSs ? cong('tong', 2) : null;
  const gt = (x, k) => {
    if (k === 'ten') return x.ten;
    if (COT.some(([c]) => c === k) || ['tong', 'sl', 'don'].includes(k)) return v(x[k], 0);
    if (k === 'dtn') return v(x.tong, 1);
    if (k === 'sln') return v(x.sl, 1);
    if (k === 'donn') return v(x.don, 1);
    if (k === 'ty') return tongK > 0 ? (n0(x.tong?.[0]) / tongK) * 100 : null;
    if (k === 'pt') return coSs ? ptSo(v(x.tong, 1), v(x.tong, 2)) : null;
    if (k === 'so_ch') return x.so_ch || null;
    if (k === 'tbch') return x.tb_ch_ngay;
    return null;
  };
  const hien = sapXep(kv, gt, sx);
  const doi = (k, chu) => setSx((s) => doiSx(s, k, chu));
  const mo = (ma) => { ctx.datKv(ma); ctx.datPhan('ch'); try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch { /* bỏ qua */ } };
  const gach = <span className="bctq-mo">—</span>, tien = (x) => (x == null ? gach : ngh(x)), dem = (x) => (x == null ? gach : fmt(x, 0));
  // số lớn cả kỳ, số nhỏ trung bình ngày
  const haiSo = (t, n) => (t == null ? gach : <>{ngh(t)}{!mot && n0(t) !== 0 && <small className="tyt-nho">{ngh(n)}/ngày</small>}</>);
  const soChTong = kv.reduce((s, x) => s + n0(x.so_ch), 0);
  const soBanTong = kv.reduce((s, x) => s + n0(x.so_ban), 0);
  const chTb = kv.reduce((s, x) => s + n0(x.ch?.[1]), 0);
  const chSs = kv.reduce((s, x) => s + n0(x.ch?.[2]), 0);

  const hang = (x, ngoaiKv) => {
    const pt = gt(x, 'pt'), ty = gt(x, 'ty');
    const ptCh = coSs ? ptSo(x.tb_ch_ngay, x.tb_ch_ngay_ss) : null;
    return (
      <tr key={x.ma || 'ngoai'} className={ngoaiKv ? 'ngoai' : 'bam'} onClick={ngoaiKv ? undefined : () => mo(x.ma)}
        title={ngoaiKv ? 'Online công ty và đội sale chưa gắn cửa hàng — không chia theo khu vực' : `Mở Hệ thống cửa hàng — ${x.ten}`}>
        <td className="trai ten">
          {ngoaiKv ? <span className="bctq-kv-ten"><i className="bctq-cham" style={{ background: '#8C9BAB' }} /><span><b>{x.ten}</b><small>Online công ty, đội sale chưa gắn cửa hàng</small></span></span>
            : <button type="button" className="bctq-kv-ten nut" aria-label={`Xem Hệ thống cửa hàng ${x.ten}`}><i className="bctq-cham" style={{ background: KV_MAU[x.ma] }} /><b>{x.ten}</b><MuiTen /></button>}
        </td>
        {COT.map(([c]) => <td key={c} className="phai so">{haiSo(v(x[c], 0), v(x[c], 1))}</td>)}
        <td className="phai so dam">{tien(v(x.tong, 0))}</td>{!mot && <td className="phai so">{tien(v(x.tong, 1))}</td>}
        <td className="giua so"><span className="bctq-ty-o"><span className="tr"><i style={{ width: Math.min(100, n0(ty)) + '%', background: ngoaiKv ? '#8C9BAB' : KV_MAU[x.ma] }} /></span>{fmt(ty, 1)}%</span></td>
        <td className="giua">{pt == null ? <span className="bctq-mo">—</span> : <span className={'bctq-pt ' + lopPt(pt)}>{ptChu(pt)}</span>}</td>
        <td className="giua so dam">{dem(v(x.sl, 0))}</td>{!mot && <td className="giua so">{dem(v(x.sl, 1))}</td>}
        <td className="giua so dam">{dem(v(x.don, 0))}</td>{!mot && <td className="giua so">{dem(v(x.don, 1))}</td>}
        <td className="giua so">{ngoaiKv ? <span className="bctq-mo">—</span>
          : <span className="bctq-hai giua" title={`${fmt(x.so_ban)} / ${fmt(x.so_ch)} điểm bán có doanh thu bán tại cửa hàng trong kỳ`}>{fmt(x.so_ch)}<small>{fmt(x.so_ban)} có bán</small></span>}</td>
        <td className="phai so">{ngoaiKv || x.tb_ch_ngay == null ? <span className="bctq-mo">—</span>
          : <span className="bctq-hai">{ngh(x.tb_ch_ngay)}{ptCh != null && <small className={'bctq-pt ' + lopPt(ptCh)}>{ptChu(ptCh)}</small>}</span>}</td>
      </tr>);
  };

  return (
    <section className="bctq-khoi">
      <div className="bctq-khoi-dau">
        <div><h2>So sánh 5 khu vực</h2><span>Đội sale tính vào khu vực của cửa hàng nơi đứng bán · bấm một khu vực để mở Hệ thống cửa hàng của khu vực đó</span></div>
        <div className="bctq-khoi-nut"><NutBang b={bx} /></div>
      </div>
      <div className="bctq-thanh-kv" aria-label="Tỷ trọng doanh thu theo khu vực">
        {[...kv, ...(ngoai ? [ngoai] : [])].map((x) => {
          const ty = tongK > 0 ? (n0(x.tong?.[0]) / tongK) * 100 : 0;
          return ty > 0 && <i key={x.ma || 'ngoai'} style={{ width: ty + '%', background: x.ma ? KV_MAU[x.ma] : '#C9CFD6', color: x.ma ? '#fff' : '#4A5670' }} title={`${x.ten}: ${fmt(ty, 1)}%`}>{ty >= 8 ? fmt(ty, 0) + '%' : ''}</i>;
        })}
      </div>
      <div className="bctq-bang-o bctq-rong" ref={bx.ref}>
        <table className="bctq-bang kv">
          <thead><tr>
            <ThSx k="ten" sx={sx} doi={doi} chu canh="trai">{TEN.kv}</ThSx>
            {COT.map(([c, t]) => <ThSx key={c} k={c} sx={sx} doi={doi} canh="phai">{t}</ThSx>)}
            <ThSx k="tong" sx={sx} doi={doi} canh="phai">{TEN.dt}</ThSx>{!mot && <ThSx k="dtn" sx={sx} doi={doi} canh="phai">{moiNgay(TEN.dt, false)}</ThSx>}
            <ThSx k="ty" sx={sx} doi={doi}>{TEN.ty}</ThSx>
            <ThSx k="pt" sx={sx} doi={doi} >{'So ' + so}</ThSx>
            <ThSx k="sl" sx={sx} doi={doi}>{TEN.sl}</ThSx>{!mot && <ThSx k="sln" sx={sx} doi={doi}>{moiNgay(TEN.sl, false)}</ThSx>}
            <ThSx k="don" sx={sx} doi={doi}>{TEN.don}</ThSx>{!mot && <ThSx k="donn" sx={sx} doi={doi}>{moiNgay(TEN.don, false)}</ThSx>}
            <ThSx k="so_ch" sx={sx} doi={doi}>{TEN.soCh}</ThSx>
            <ThSx k="tbch" sx={sx} doi={doi} canh="phai" phu="bán tại cửa hàng">{moiNgay(TEN.dtCh, d.ky?.n === 1)}</ThSx>
          </tr></thead>
          <tbody>
            {hien.map((x) => hang(x, false))}
            {ngoai && hang(ngoai, true)}
            <tr className="tong">
              <td className="trai ten"><span className="bctq-kv-ten"><b>Toàn hệ thống</b></span></td>
              {COT.map(([c]) => <td key={c} className="phai so">{haiSo(cong(c, 0), cong(c, 1))}</td>)}
              <td className="phai so dam">{tien(tongK)}</td>{!mot && <td className="phai so">{tien(tongTb)}</td>}
              <td className="giua so">100%</td>
              <td className="giua">{tongSs == null ? '—' : <span className={'bctq-pt ' + lopPt(ptSo(tongTb, tongSs))}>{ptChu(ptSo(tongTb, tongSs))}</span>}</td>
              <td className="giua so dam">{fmt(cong('sl', 0))}</td>{!mot && <td className="giua so">{fmt(cong('sl', 1), 0)}</td>}
              <td className="giua so dam">{fmt(cong('don', 0))}</td>{!mot && <td className="giua so">{fmt(cong('don', 1), 0)}</td>}
              <td className="giua so"><span className="bctq-hai giua">{fmt(soChTong)}<small>{fmt(soBanTong)} có bán</small></span></td>
              <td className="phai so">{soChTong > 0 ? <span className="bctq-hai">{ngh(chTb / soChTong)}{coSs && <small className={'bctq-pt ' + lopPt(ptSo(chTb, chSs))}>{ptChu(ptSo(chTb, chSs))}</small>}</span> : '—'}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div className="bctq-may" role="list">
        {[...hien, ...(ngoai ? [ngoai] : [])].map((x) => {
          const laNgoai = !x.ma, pt = gt(x, 'pt'), ty = gt(x, 'ty');
          const ptCh = coSs ? ptSo(x.tb_ch_ngay, x.tb_ch_ngay_ss) : null;
          const El = laNgoai ? 'div' : 'button';
          return (
            <El key={x.ma || 'ngoai'} type={laNgoai ? undefined : 'button'} className={'bctq-mk' + (laNgoai ? ' ngoai' : '')} role="listitem" onClick={laNgoai ? undefined : () => mo(x.ma)}>
              <span className="bctq-mk-dau">
                <i className="bctq-cham" style={{ background: laNgoai ? '#8C9BAB' : KV_MAU[x.ma] }} /><b className="ten">{x.ten}</b>
                <span className="so"><b>{tien(v(x.tong, 0))}</b>{pt != null && <small className={'bctq-pt ' + lopPt(pt)}>{ptChu(pt)}</small>}</span>{!laNgoai && <MuiTen />}
              </span>
              <span className="bctq-mk-ty"><span className="tr"><i style={{ width: Math.min(100, n0(ty)) + '%', background: laNgoai ? '#8C9BAB' : KV_MAU[x.ma] }} /></span><small>{fmt(ty, 1)}% hệ thống</small></span>
              <span className="bctq-mk-luoi">
                {(laNgoai ? COT.filter(([c]) => v(x[c], 0) != null) : COT.filter(([c]) => c !== 'cty')).map(([c, t]) => <span key={c}><small>{t}</small><b>{tien(v(x[c], 0))}</b></span>)}
              </span>
              <span className="bctq-mk-phu">{!mot && <>{moiNgay(TEN.dt, false)}: <b>{tien(v(x.tong, 1))}</b> · </>}{TEN.sl}: <b>{dem(v(x.sl, 0))}</b>{!mot && <> ({dem(v(x.sl, 1))}/ngày)</>} · {TEN.don}: <b>{dem(v(x.don, 0))}</b></span>
              {!laNgoai && <span className="bctq-mk-phu">{fmt(x.so_ch)} cửa hàng ({fmt(x.so_ban)} có bán) · {moiNgay(TEN.dtCh, d.ky?.n === 1)}: <b>{ngh(x.tb_ch_ngay)}</b>{ptCh != null && <> <small className={'bctq-pt ' + lopPt(ptCh)}>{ptChu(ptCh)}</small></>}</span>}
              {laNgoai && <span className="bctq-mk-phu">Online công ty, đội sale chưa gắn cửa hàng — không chia theo khu vực</span>}
            </El>);
        })}
        <div className="bctq-mk tong" role="listitem">
          <span className="bctq-mk-dau"><b className="ten">Toàn hệ thống</b>
            <span className="so"><b>{tien(tongK)}</b>{tongSs != null && <small className={'bctq-pt ' + lopPt(ptSo(tongTb, tongSs))}>{ptChu(ptSo(tongTb, tongSs))}</small>}</span></span>
          <span className="bctq-mk-luoi">{COT.map(([c, t]) => <span key={c}><small>{t}</small><b>{tien(cong(c, 0))}</b></span>)}</span>
          <span className="bctq-mk-phu">{!mot && <>{moiNgay(TEN.dt, false)}: <b>{tien(tongTb)}</b> · </>}{TEN.sl}: <b>{fmt(cong('sl', 0))}</b>{!mot && <> ({fmt(cong('sl', 1), 0)}/ngày)</>} · {TEN.don}: <b>{fmt(cong('don', 0))}</b></span>
          <span className="bctq-mk-phu">{fmt(soChTong)} cửa hàng ({fmt(soBanTong)} có bán) · {moiNgay(TEN.dtCh, d.ky?.n === 1)}: <b>{soChTong > 0 ? ngh(chTb / soChTong) : '—'}</b></span>
        </div>
      </div>
      <p className="bctq-ghi">Doanh thu của 5 khu vực cộng dòng "Không theo khu vực" bằng doanh thu toàn hệ thống. {moiNgay(TEN.dtCh, d.ky?.n === 1)} = doanh thu bán tại cửa hàng ÷ số điểm bán đang hoạt động{d.ky?.n === 1 ? '' : ' ÷ số ngày'}; số nhỏ bên cạnh là % so {so}.</p>
    </section>
  );
}
