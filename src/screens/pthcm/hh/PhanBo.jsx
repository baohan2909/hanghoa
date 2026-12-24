// NEW - Hàng hóa và thị hiếu · PHÂN BỔ so với SỨC BÁN (28 ngày đến ngày cuối của bộ lọc)
//   mẫu × cửa hàng (% tồn so với % sức bán), đề xuất điều chuyển gần nhất, doanh thu mất do hết hàng, tồn đứng 14 ngày
import { Fragment, useMemo, useState } from 'react';
import { useTaiPt, fmt, n0, tienNgan, ddmm, ngayVN } from '../chung.js';
import { Th, sapXep, Anh, tenCh, tenGon, useHep } from './chungHh.jsx';

const TT = { thieu: ['Thiếu', 'giam'], thua: ['Thừa', 'pthh-chip-vang'], dung: ['14 ngày không bán', 'xam'], '': ['Cân đối', 'teal'] };

function chiTietMau(x) {
  const sl = n0(x.sl), tdk = n0(x.ton) + n0(x.ve);
  const ch = (x.ch || []).map(([ma, s28, s14, ton, ve, tt]) => {
    const t = n0(ton) + n0(ve);
    return { ma, sl: n0(s28), sl14: n0(s14), ton: n0(ton), ve: n0(ve), tdk: t, tt: tt || '',
      pBan: sl > 0 ? n0(s28) / sl : 0, pTon: tdk > 0 ? t / tdk : 0, du: n0(s28) > 0 ? t / (n0(s28) / 28) : null };
  });
  const lech = ch.reduce((s, c) => s + Math.abs(c.pTon - c.pBan), 0) / 2;
  return { ...x, tdk, sb: sl / 28, du: sl > 0 ? tdk / (sl / 28) : null, lech, chs: ch,
    thieu: ch.filter((c) => c.tt === 'thieu').length, thua: ch.filter((c) => c.tt === 'thua').length, dung: ch.filter((c) => c.tt === 'dung').length };
}

function BangMau({ d, ctx, onMo, xem }) {
  const hep = useHep();
  const [sx, setSx] = useState({ k: 'sl', tang: false });
  const [mo, setMo] = useState(null);
  const ds = useMemo(() => sapXep((d.top || []).map(chiTietMau), sx, { ma: (x) => x.ma_gop }), [d, sx]);
  return (
    <div className="sc5-bang-o keo pthh-cuon">
      <table className="sc5-bang pthh-bang">
        <colgroup><col style={{ width: 36 }} /><col style={{ width: 52 }} /><col /><col style={{ width: '8%' }} /><col style={{ width: '7%' }} /><col style={{ width: '8%' }} />
          <col style={{ width: '8%' }} /><col style={{ width: '6%' }} /><col style={{ width: '6%' }} />{!hep && <col style={{ width: '8%' }} />}<col style={{ width: '8%' }} />{!hep && <col style={{ width: '9%' }} />}</colgroup>
        <thead><tr>
          <th>#</th><th>Hình</th><Th k="ma" sx={sx} onSx={setSx} trai>Mẫu</Th>
          <Th k="sl" sx={sx} onSx={setSx} title="Số lượng bán 28 ngày">Bán 28 ngày</Th><th>TB / ngày</th>
          <Th k="tdk" sx={sx} onSx={setSx} title="Tồn + đang về tại cửa hàng">Tồn DK</Th>
          <Th k="du" sx={sx} onSx={setSx}>Ngày đủ bán</Th>
          <Th k="thieu" sx={sx} onSx={setSx} title="Số cửa hàng đủ bán dưới 7 ngày">Thiếu</Th>
          <Th k="thua" sx={sx} onSx={setSx} title="Số cửa hàng đủ bán trên 30 ngày">Thừa</Th>
          <Th k="dung" sx={sx} onSx={setSx} cls="pthh-an-hep" title="Số cửa hàng còn tồn nhưng 14 ngày không bán">Tồn đứng</Th>
          <Th k="lech" sx={sx} onSx={setSx} title="Phần tồn cần dời giữa các cửa hàng để khớp tỷ lệ sức bán">Lệch phân bổ</Th>
          <Th k="dt_mat" sx={sx} onSx={setSx} cls="pthh-an-hep pthh-phai" title="Doanh thu mất do hết hàng (ước tính, 28 ngày)">DT mất</Th>
        </tr></thead>
        <tbody>
          {ds.map((x, i) => (
            <Fragment key={x.ma_gop}>
              <tr onClick={() => setMo(mo === x.ma_gop ? null : x.ma_gop)} className={mo === x.ma_gop ? 'pthh-tr-mo' : ''}>
                <td className="hang">{i + 1}</td>
                <td className="pthh-o-anh"><Anh src={x.hinh} ten={x.ten} cls="mini" xem={xem} /></td>
                <td className="trai ten"><b>{x.ma_gop}</b><small>{tenGon(x.ten, x.ma_gop)}</small></td>
                <td className="so"><b>{fmt(x.sl)}</b></td><td className="so">{fmt(x.sb, 1)}</td><td className="so">{fmt(x.tdk)}</td>
                <td className="so">{x.du == null ? '—' : fmt(x.du, x.du < 10 ? 1 : 0)}</td>
                <td className={'so' + (x.thieu ? ' do' : ' mo')}>{fmt(x.thieu)}</td><td className="so">{fmt(x.thua)}</td>
                <td className="so pthh-an-hep">{fmt(x.dung)}</td>
                <td className="so">{fmt(x.lech * 100, 0)}%</td>
                <td className="so pthh-phai pthh-an-hep">{n0(x.dt_mat) ? tienNgan(x.dt_mat) : '—'}</td>
              </tr>
              {mo === x.ma_gop && (
                <tr className="khong-bam pthh-tr-ct"><td colSpan={hep ? 10 : 12}>
                  <div className="pthh-pb-ct">
                    <div className="pthh-pb-ct-dau"><b>{x.ten}</b><button type="button" className="sc5-nut phu" onClick={() => onMo(x.ma_gop)}>Mở chi tiết mẫu</button></div>
                    <table className="sc5-bang pthh-bang">
                      <colgroup><col /><col style={{ width: '10%' }} /><col style={{ width: '17%' }} /><col style={{ width: '10%' }} /><col style={{ width: '17%' }} /><col style={{ width: '9%' }} /><col style={{ width: '13%' }} /></colgroup>
                      <thead><tr><th className="trai">Cửa hàng</th><th>Bán 28 ngày</th><th>% sức bán</th><th>Tồn DK</th><th>% tồn</th><th>Ngày đủ</th><th>Trạng thái</th></tr></thead>
                      <tbody>
                        {x.chs.map((c) => (
                          <tr key={c.ma} className="khong-bam">
                            <td className="trai ten"><b>{tenCh(ctx, c.ma)}</b></td>
                            <td className="so">{fmt(c.sl)}</td>
                            <td><span className="pthh-doi"><i style={{ width: Math.min(100, c.pBan * 400) + '%' }} /><b>{fmt(c.pBan * 100, 1)}%</b></span></td>
                            <td className="so">{fmt(c.tdk)}</td>
                            <td><span className="pthh-doi pthh-doi-ton"><i style={{ width: Math.min(100, c.pTon * 400) + '%' }} /><b>{fmt(c.pTon * 100, 1)}%</b></span></td>
                            <td className="so">{c.du == null ? '—' : fmt(c.du, c.du < 10 ? 1 : 0)}</td>
                            <td><span className={'pt-chip ' + TT[c.tt][1]}>{TT[c.tt][0]}</span></td>
                          </tr>))}
                      </tbody>
                    </table>
                  </div>
                </td></tr>)}
            </Fragment>))}
        </tbody>
      </table>
    </div>);
}

async function taiExcel(ds, ctx, d) {
  const XLSX = await import('xlsx');
  const dong = [];
  ds.forEach((x) => (x.ds || []).forEach((s) => dong.push({
    'Mẫu': x.ma_gop, 'Tên mẫu': x.ten, 'Size': s.size || '', 'Barcode': s.bc, 'Số lượng': s.sl,
    'Từ mã CH': x.tu, 'Từ cửa hàng': tenCh(ctx, x.tu), 'Đến mã CH': x.den, 'Đến cửa hàng': tenCh(ctx, x.den), 'Khoảng cách (km)': n0(x.km),
  })));
  const ws = XLSX.utils.json_to_sheet(dong);
  ws['!cols'] = [{ wch: 18 }, { wch: 36 }, { wch: 6 }, { wch: 15 }, { wch: 9 }, { wch: 10 }, { wch: 26 }, { wch: 10 }, { wch: 26 }, { wch: 10 }];
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'De xuat dieu chuyen');
  XLSX.writeFile(wb, `de-xuat-dieu-chuyen-${d.ng}-${d.den}.xlsx`);
}

function DeXuat({ d, ctx, onMo, xem }) {
  const ds = d.de_xuat || [];
  const tong = ds.reduce((s, x) => s + n0(x.sl), 0);
  if (!ds.length) return <div className="pt-trong">Không có cặp cửa hàng thừa → thiếu nào trong các cửa hàng đang lọc.</div>;
  return (
    <>
      <div className="pthh-pb-cong">
        <span className="pthh-dem"><b>{fmt(ds.length)}</b> lượt · <b>{fmt(tong)}</b> cái · TB {fmt(ds.reduce((s, x) => s + n0(x.km), 0) / ds.length, 1)} km</span>
        <button type="button" className="sc5-nut" onClick={() => taiExcel(ds, ctx, d).catch((e) => ctx.baoToast('Không tạo được tệp Excel: ' + (e?.message || e)))}>Tải Excel</button>
      </div>
      <div className="sc5-bang-o keo pthh-cuon">
        <table className="sc5-bang pthh-bang">
          <colgroup><col style={{ width: 36 }} /><col style={{ width: 52 }} /><col style={{ width: '22%' }} /><col /><col /><col style={{ width: '8%' }} /><col style={{ width: '7%' }} /><col style={{ width: '15%' }} /></colgroup>
          <thead><tr><th>#</th><th>Hình</th><th className="trai">Mẫu</th><th className="trai">Từ cửa hàng (thừa)</th><th className="trai">Đến cửa hàng (thiếu)</th><th>Khoảng cách</th><th>Số lượng</th><th>Size</th></tr></thead>
          <tbody>
            <tr className="tong"><td /><td /><td className="trai"><b>Tổng</b></td><td /><td /><td className="so">{fmt(ds.reduce((s, x) => s + n0(x.km), 0) / ds.length, 1)} km</td><td className="so"><b>{fmt(tong)}</b></td><td /></tr>
            {ds.map((x, i) => (
              <tr key={i} onClick={() => onMo(x.ma_gop)}>
                <td className="hang">{i + 1}</td>
                <td className="pthh-o-anh"><Anh src={x.hinh} ten={x.ten} cls="mini" xem={xem} /></td>
                <td className="trai ten"><b>{x.ma_gop}</b><small>{tenGon(x.ten, x.ma_gop)}</small></td>
                <td className="trai ten"><b>{tenCh(ctx, x.tu)}</b><small>{x.tu_tt === 'dung' ? '14 ngày không bán' : `Đủ bán ${fmt(x.tu_nd, 0)} ngày`}</small></td>
                <td className="trai ten"><b>{tenCh(ctx, x.den)}</b><small>{n0(x.den_nd) > 0 ? `Đủ bán ${fmt(x.den_nd, 1)} ngày` : 'Đang hết hàng'} · bán {fmt(x.den_sb, 2)}/ngày</small></td>
                <td className="so">{fmt(x.km, 1)} km</td>
                <td className="so"><b>{fmt(x.sl)}</b></td>
                <td className="pthh-size-ds">{(x.ds || []).map((s) => (s.size ? `${s.size}×${s.sl}` : `${s.sl}`)).join(' · ')}</td>
              </tr>))}
          </tbody>
        </table>
      </div>
    </>);
}

function HetHang({ d, ctx, onMo, xem }) {
  const ds = d.mat?.ds || [];
  if (!ds.length) return <div className="pt-trong">Không có cửa hàng nào hết hàng ở mẫu đang bán đều.</div>;
  const tong = ds.reduce((s, x) => s + n0(x.dt_mat), 0);
  return (
    <div className="sc5-bang-o keo pthh-cuon">
      <table className="sc5-bang pthh-bang">
        <colgroup><col style={{ width: 36 }} /><col style={{ width: 52 }} /><col /><col style={{ width: '26%' }} /><col style={{ width: '11%' }} /><col style={{ width: '11%' }} /><col style={{ width: '12%' }} /></colgroup>
        <thead><tr><th>#</th><th>Hình</th><th className="trai">Mẫu</th><th className="trai">Cửa hàng</th><th title="Số ngày từ lần bán cuối (đang hết tồn)">Ngày hết</th><th>Sức bán / ngày</th><th className="pthh-phai">DT mất</th></tr></thead>
        <tbody>
          <tr className="tong"><td /><td /><td className="trai"><b>Tổng ({fmt(ds.length)} trường hợp)</b></td><td /><td className="so">{fmt(ds.reduce((s, x) => s + n0(x.ngay_het), 0) / ds.length, 1)} TB</td><td /><td className="so pthh-phai"><b>{tienNgan(tong)}</b></td></tr>
          {ds.map((x, i) => (
            <tr key={x.ma_gop + x.ch} onClick={() => onMo(x.ma_gop)}>
              <td className="hang">{i + 1}</td>
              <td className="pthh-o-anh"><Anh src={x.hinh} ten={x.ten} cls="mini" xem={xem} /></td>
              <td className="trai ten"><b>{x.ma_gop}</b><small>{tenGon(x.ten, x.ma_gop)}</small></td>
              <td className="trai ten"><b>{tenCh(ctx, x.ch)}</b></td>
              <td className="so">{fmt(x.ngay_het)}</td><td className="so">{fmt(x.sb, 2)}</td>
              <td className="so pthh-phai">{tienNgan(x.dt_mat)}</td>
            </tr>))}
        </tbody>
      </table>
    </div>);
}

function TonDung({ d, ctx, onMo, xem }) {
  const ch = d.dung?.ch || [], ma = d.dung?.ma || [], T = d.dung?.tong || {};
  return (
    <div className="pthh-hai">
      <div className="sc5-bang-o keo pthh-cuon">
        <table className="sc5-bang pthh-bang">
          <colgroup><col /><col style={{ width: '16%' }} /><col style={{ width: '16%' }} /><col style={{ width: '20%' }} /></colgroup>
          <thead><tr><th className="trai">Cửa hàng</th><th title="Số mẫu còn tồn nhưng 14 ngày không bán">Số mẫu</th><th>Số lượng</th><th className="pthh-phai">Giá trị niêm yết</th></tr></thead>
          <tbody>
            <tr className="tong"><td className="trai"><b>Tổng</b></td><td className="so"><b>{fmt(T.so_dong)}</b></td><td className="so"><b>{fmt(T.sl)}</b></td><td className="so pthh-phai"><b>{tienNgan(T.gt)}</b></td></tr>
            {ch.map((c) => (
              <tr key={c.ma} onClick={() => ctx.setChon(c.ma)} title="Bấm để lọc theo cửa hàng">
                <td className="trai ten"><b>{tenCh(ctx, c.ma)}</b></td><td className="so">{fmt(c.so_ma)}</td><td className="so">{fmt(c.sl)}</td><td className="so pthh-phai">{tienNgan(c.gt)}</td>
              </tr>))}
          </tbody>
        </table>
      </div>
      <div className="sc5-bang-o keo pthh-cuon">
        <table className="sc5-bang pthh-bang">
          <colgroup><col style={{ width: 52 }} /><col /><col style={{ width: '16%' }} /><col style={{ width: '14%' }} /></colgroup>
          <thead><tr><th>Hình</th><th className="trai">Mẫu tồn đứng nhiều nhất</th><th>Số lượng</th><th>Cửa hàng</th></tr></thead>
          <tbody>
            {ma.map((x) => (
              <tr key={x.ma_gop} onClick={() => onMo(x.ma_gop)}>
                <td className="pthh-o-anh"><Anh src={x.hinh} ten={x.ten} cls="mini" xem={xem} /></td>
                <td className="trai ten"><b>{x.ma_gop}</b><small>{tenGon(x.ten, x.ma_gop)}</small></td><td className="so">{fmt(x.sl)}</td><td className="so">{fmt(x.so_ch)}</td>
              </tr>))}
          </tbody>
        </table>
      </div>
    </div>);
}

export default function PhanBo({ ctx, ng, onMo, xem }) {
  const [tab, setTab] = useState('mau');
  const r = useTaiPt(ctx.dsMa.length > 0, 'fn_pt_hh_pb', { p_token: ctx.user.token, p_kv: ctx.kv, p_ch: ctx.dsMa, p_ng: ng, p_den: ctx.den },
    ['pb', ng, ctx.kv, ctx.den, ctx.dsMa.join(','), ctx.lan].join('|'));
  const d = r.d && !r.d.loi ? r.d : null;
  const T = d?.tong || {};
  const dx = d?.de_xuat || [];
  return (
    <section className="pt-the pthh-pb">
      <div className="pt-the-dau">
        <h2>Phân bổ so với sức bán</h2>
        <span>{d ? `28 ngày ${ddmm(d.tu)} – ${ddmm(d.den)}` : '28 ngày đến ngày cuối của bộ lọc'} · {fmt(ctx.dsMa.length)} cửa hàng đang lọc · top 30 mẫu bán chạy</span>
      </div>
      {r.loi && <div className="odn-bao do">{r.loi}</div>}
      {!d && !r.loi && <div className="pt-dang">Đang tính phân bổ…</div>}
      {d && (
        <>
          <div className="pt-kpi pthh-kpi-nho">
            <div className="pt-k"><b>{fmt(n0(T.sl) / 28, 1)}</b><div><span>Sức bán TB / ngày</span><small>{fmt(T.sl)} cái / 28 ngày · DT {tienNgan(n0(T.dt) / 28)}/ngày</small></div></div>
            <div className="pt-k"><b>{fmt(n0(T.ton) + n0(T.ve))}</b><div><span>Tồn dự kiến tại cửa hàng</span><small>Đủ bán {n0(T.sl) > 0 ? fmt((n0(T.ton) + n0(T.ve)) / (n0(T.sl) / 28), 0) : '—'} ngày · đang về {fmt(T.ve)}</small></div></div>
            <div className="pt-k"><b>{fmt(dx.length)}</b><div><span>Đề xuất điều chuyển</span><small>{fmt(dx.reduce((s, x) => s + n0(x.sl), 0))} cái · cùng khu vực, gần nhất trước</small></div></div>
            <div className="pt-k pthh-k-hong"><b>{tienNgan(d.mat?.tong)}</b><div><span>Doanh thu mất do hết hàng</span><small>TB {tienNgan(n0(d.mat?.tong) / 28)}/ngày · {fmt(d.mat?.so)} trường hợp (ước tính)</small></div></div>
            <div className="pt-k"><b>{fmt(d.dung?.tong?.sl)}</b><div><span>Tồn đứng 14 ngày</span><small>{fmt(d.dung?.tong?.so_dong)} cặp cửa hàng – mẫu · {tienNgan(d.dung?.tong?.gt)} giá niêm yết</small></div></div>
          </div>
          <div className="sc5-seg lon pthh-seg" role="group" aria-label="Nội dung phân bổ">
            {[['mau', 'Mẫu × cửa hàng'], ['dx', `Đề xuất điều chuyển (${fmt(dx.length)})`], ['het', `Hết hàng (${fmt(d.mat?.so)})`], ['dung', 'Tồn đứng 14 ngày']].map(([k, t]) =>
              <button key={k} type="button" className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{t}</button>)}
          </div>
          {tab === 'mau' && <BangMau d={d} ctx={ctx} onMo={onMo} xem={xem} />}
          {tab === 'dx' && <DeXuat d={d} ctx={ctx} onMo={onMo} xem={xem} />}
          {tab === 'het' && <HetHang d={d} ctx={ctx} onMo={onMo} xem={xem} />}
          {tab === 'dung' && <TonDung d={d} ctx={ctx} onMo={onMo} xem={xem} />}
          <ul className="sc5-chu">
            <li>Sức bán = số lượng 28 ngày ÷ 28 · ngày đủ bán = (tồn + đang về) ÷ sức bán. Thiếu: bán từ 2 cái / 28 ngày và đủ bán dưới {d.quy_tac?.thieu} ngày. Thừa: đủ bán trên {d.quy_tac?.thua} ngày.</li>
            <li>Đề xuất lấy từ cửa hàng thừa hoặc 14 ngày không bán (giữ lại đủ 30 ngày sức bán, tối thiểu 1 cái trưng bày) sang cửa hàng thiếu gần nhất (đường chim bay), bù đủ {d.quy_tac?.muc_tieu} ngày bán; size chia theo nhu cầu size của khu vực.</li>
            <li>Lệch phân bổ = phần tồn cần dời giữa các cửa hàng để tỷ lệ tồn khớp tỷ lệ sức bán (0% là khớp hoàn toàn).</li>
            <li>Doanh thu mất (ước tính) = số ngày từ lần bán cuối đến {ngayVN(d.den)} × sức bán × giá bán TB, chỉ tính cửa hàng đang hết tồn mẫu đã bán từ 2 cái / 28 ngày.</li>
          </ul>
        </>)}
    </section>);
}
