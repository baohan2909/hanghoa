// NEW - 3.242.x: Tổng quan hệ thống — Hàng hóa toàn hệ thống (SQL 394, 461: fn_bc_tq_hh2)
//   3.258.0: nón vải gom theo mẫu (bỏ màu, bỏ size); bộ lọc LocHang: ô tìm, loại hàng, hàng chính / sale, nhóm cấp 3
//   Mẫu bán chạy (hình, doanh thu, số lượng, % so kỳ so sánh, tồn điểm bán / kho / online, số ngày bán được) · màu · tăng / giảm mạnh.
//   Bảng mẫu: 60 mẫu doanh thu cao nhất + dòng "Còn lại" + dòng Tổng → cộng khớp. Nút mở Báo cáo hàng hóa 360°.
import { useMemo, useState } from 'react';
import { useTaiPt, fmt, n0, ddmm } from '../chung.js';
import { TEN, ngh, moiNgay } from '../ten.js';
import { ptSo, ptChu, lopPt, sapXep, doiSx, ganSs, NG_TEN } from './chung.js';
import { ThSx, Hinh } from './ui.jsx';
import { Sel } from '../../../lib/ui.jsx';
import LocHang, { LOC_TRONG, coLoc, guiLoc, khoaLoc } from '../LocHang.jsx';
import { useBangXem, NutBang } from '../BangXem.jsx';
import TyTrong, { BonDong, nhomN3, nhomGia } from '../TyTrong.jsx';

const NG = [['', 'Tất cả nón'], ['BH', 'Mũ bảo hiểm'], ['NV', 'Nón vải'], ['PK', 'Phụ kiện']];
// dòng phụ dưới mã: nhóm cấp 3 (nón vải thêm số màu có bán)
const phuSp = (x) => [x.n3 || x.ten || NG_TEN[x.ng] || '', x.ng === 'NV' && n0(x.so_mau) > 0 ? `${fmt(x.so_mau)} màu` : ''].filter(Boolean).join(' · ');
const SAP = [{ value: '', label: 'Xếp theo doanh thu' }, { value: 'sl_tb', label: 'Xếp theo số lượng' }, { value: 'pt', label: 'Xếp theo mức tăng giảm' },
  { value: 'nd', label: 'Đủ bán ít ngày nhất' }, { value: 'ton_db', label: 'Tồn điểm bán nhiều nhất' }];
const moBc360 = () => window.dispatchEvent(new CustomEvent('ns-chon-tab', { detail: 'baocaohh' }));
// thẻ baocaohh chỉ mở cho các vai trò này (App.jsx) — tài khoản XEM_BAN chạy khung riêng, không có thẻ đó → ẩn nút
const VAI_360 = ['CH', 'DIEU_PHOI', 'ADMIN'];

export default function HangHoa({ ctx, ss }) {
  const [loc, setLoc] = useState(LOC_TRONG);
  const k = [ctx.tu, ctx.den, khoaLoc(loc), ss, ctx.lan].join('|');
  const s = useTaiPt(true, 'fn_bc_tq_hh2', { p_token: ctx.user.token, p_tu: ctx.tu, p_den: ctx.den, p_ss: ss, p_loc: guiLoc(loc) }, k);
  return (
    <section className="bctq-khoi" id="bctq-hh">
      <div className="bctq-khoi-dau">
        <div><h2>Hàng hóa toàn hệ thống</h2><span>Mẫu và màu bán chạy, tồn và sức bán — mọi kênh, mọi khu vực</span></div>
        {VAI_360.includes(ctx.user?.vai_tro) && <div className="bctq-khoi-nut"><button type="button" className="bctq-nut" onClick={moBc360}>Mở Báo cáo hàng hóa 360°</button></div>}
      </div>
      <div className="bctq-loc-hh">
        <LocHang lop="tran" loc={loc} dat={setLoc} n3={s.d?.n3} nganh={NG} donVi="số lượng bán"
          ket={coLoc(loc) && s.d ? (s.dang ? 'Đang lọc…' : <>Đang xem <b>{fmt(s.d.tong?.so_mm)}</b> mẫu có bán</>) : null} />
      </div>
      {s.loi && <div className="bctq-bao do">Không tải được hàng hóa: {s.loi}</div>}
      {!s.d && !s.loi && <div className="bctq-cho">Đang tải hàng hóa…</div>}
      {s.d && <div className={s.dang ? 'sc5-mo-dan' : ''}><NoiDung d={s.d} loc={loc} datLoc={setLoc} /></div>}
    </section>
  );
}

function NoiDung({ d, loc, datLoc }) {
  const cc = d.co_cau || [];
  const [sx, setSx] = useState({ k: null, tang: false });
  const [het, setHet] = useState(false), bx = useBangXem('tq_mau', 'Mẫu bán chạy toàn hệ thống', { an: ['Doanh thu cả kỳ', 'Số lượng cả kỳ', '% số lượng', TEN.gsp, 'Tổng tồn'], truoc: () => setHet(true) });
  const ky = d.ky || {}, t = d.tong || {};
  const n = ky.n || 1, mot = n === 1, ns = ky.ss_nd || 0, bn = ky.bn || 0;
  const so = ganSs(ky);
  const ds = useMemo(() => (d.mau_sp || []).map((x, i) => {
    const ton = n0(x.ton_db) + n0(x.ton_kho) + n0(x.ton_onl);
    const sb = bn > 0 ? n0(x.sl_b) / bn : null;
    return { ...x, hang: i + 1, dt_tb: n0(x.dt) / n, sl_tb: n0(x.sl) / n, ss_tb: ns > 0 ? n0(x.sl0) / ns : null, ton, nd: sb > 0 ? ton / sb : null, gsp: n0(x.sl) > 0 ? n0(x.dt) / n0(x.sl) : null,
      ty: n0(t.dt) > 0 ? (n0(x.dt) / n0(t.dt)) * 100 : null };
  }), [d, n, ns, bn, t.dt]);
  const gt = (x, k) => (k === 'pt' ? ptSo(x.sl_tb, x.ss_tb) : k === 'mm' ? x.mm : x[k]);
  const xep = sapXep(ds, gt, sx);
  const hien = het ? xep : xep.slice(0, 15);
  const an = xep.slice(hien.length);
  const cl = d.con_lai || {};
  const clDt = n0(cl.dt) + an.reduce((s, x) => s + n0(x.dt), 0), clSl = n0(cl.sl) + an.reduce((s, x) => s + n0(x.sl), 0);
  const clSl0 = n0(cl.sl0) + an.reduce((s, x) => s + n0(x.sl0), 0);
  const clSo = n0(cl.so) + an.length;
  const doi = (k, chu) => setSx((x) => doiSx(x, k, chu));
  const tySale = n0(t.dt) > 0 ? (n0(t.dt_s) / n0(t.dt)) * 100 : null;
  const tySaleNg = (g) => { const a = cc.filter((r) => r.ng === g), b = a.reduce((s, r) => s + n0(r.dt), 0); return b > 0 ? fmt((n0(a.find((r) => r.cs === 'S')?.dt) / b) * 100, 1) + '%' : '—'; };
  const ptT = ns > 0 ? ptSo(n0(t.dt) / n, n0(t.dt0) / ns) : null;

  return (
    <div className="bctq-hh">
      <div className="bctq-hh-so">
        <div><span>{moiNgay(TEN.dt, mot)}</span><b>{ngh(n0(t.dt) / n)}</b>{ptT != null && <small className={'bctq-pt ' + lopPt(ptT)}>{ptChu(ptT)} so {so}</small>}<BonDong cc={cc} so={(r) => ngh(n0(r.dt) / n)} v={(r) => r.dt} /></div>
        <div><span>{moiNgay(TEN.sl, mot)}</span><b>{fmt(n0(t.sl) / n, 0)}</b>{ns > 0 && <small className={'bctq-pt ' + lopPt(ptSo(n0(t.sl) / n, n0(t.sl0) / ns))}>{ptChu(ptSo(n0(t.sl) / n, n0(t.sl0) / ns))} so {so}</small>}<BonDong cc={cc} so={(r) => fmt(n0(r.sl) / n, 0)} v={(r) => r.sl} /></div>
        <div><span>Số mẫu có bán</span><b>{fmt(t.so_mm)}</b><small>Cả kỳ: {TEN.dt.toLowerCase()} {ngh(t.dt)} · {TEN.sl.toLowerCase()} {fmt(t.sl)}</small><small>Tồn toàn hệ thống (điểm bán, kho, online):</small><BonDong cc={cc} so={(r) => fmt(r.ton)} v={(r) => r.ton} /></div>
        <div><span>{TEN.psale}</span><b>{tySale == null ? '—' : fmt(tySale, 1) + '%'}</b><small>{moiNgay('Số lượng hàng sale', mot)}: {fmt(n0(t.sl_s) / n, 0)}</small>
          <small>{moiNgay(TEN.chinh, mot)}: <b className="tyt-chu">{ngh((n0(t.dt) - n0(t.dt_s)) / n)}</b> · {moiNgay(TEN.sale, mot)}: <b className="tyt-chu">{ngh(n0(t.dt_s) / n)}</b></small>
          <small>Sale trong mũ bảo hiểm {tySaleNg('BH')} · trong nón vải {tySaleNg('NV')}</small></div>
      </div>

      <div className="bctq-phu-dau"><b>Mẫu bán chạy</b><span>Xếp theo doanh thu · tồn hiện tại · đủ bán (ngày) = tồn toàn hệ thống ÷ số lượng / ngày{bn < n ? ' (không tính hôm nay)' : ''}</span><NutBang b={bx} /></div>
      <div className="bctq-bang-o bctq-rong" ref={bx.ref}>
        <table className="bctq-bang sp">
          <thead><tr>
            <th className="giua hang">#</th>
            <ThSx k="mm" sx={sx} doi={doi} chu canh="trai">{TEN.mau}</ThSx>
            <ThSx k="dt_tb" sx={sx} doi={doi} canh="phai">{moiNgay(TEN.dt, mot)}</ThSx>
            <ThSx k="ty" sx={sx} doi={doi}>{TEN.ty}</ThSx>
            <ThSx k="sl_tb" sx={sx} doi={doi} >{moiNgay(TEN.sl, mot)}</ThSx>
            <ThSx k="pt" sx={sx} doi={doi} phu="số lượng">{'So ' + so}</ThSx>
            <ThSx k="sl_s" sx={sx} doi={doi} phu="cả kỳ">Số lượng hàng sale</ThSx>
            <ThSx k="ton_db" sx={sx} doi={doi} phu="cửa hàng, đội sale">Tồn điểm bán</ThSx>
            <ThSx k="ton_kho" sx={sx} doi={doi} phu="kho tổng, khu vực">Tồn kho</ThSx>
            <ThSx k="ton_onl" sx={sx} doi={doi} phu="Nhanh.vn">Tồn online</ThSx>
            <ThSx k="nd" sx={sx} doi={doi} >{TEN.duBan}</ThSx>
            <ThSx k="ton" sx={sx} doi={doi}>Tổng tồn</ThSx><ThSx k="gsp" sx={sx} doi={doi} canh="phai">{TEN.gsp}</ThSx><ThSx k="sl_tb" sx={{}} doi={doi}>% số lượng</ThSx><ThSx k="sl_tb" sx={{}} doi={doi}>Số lượng cả kỳ</ThSx><ThSx k="dt_tb" sx={{}} doi={doi} canh="phai">Doanh thu cả kỳ</ThSx>
          </tr></thead>
          <tbody>
            {hien.map((x) => {
              const pt = gt(x, 'pt');
              return (
                <tr key={x.mm}>
                  <td className="giua hang">{x.hang}</td>
                  <td className="trai ten">
                    <span className="bctq-sp"><Hinh url={x.hinh} ma={x.mm} co={42} />
                      <span title={x.ten || undefined}><b>{x.mm}</b><small>{phuSp(x)}</small></span></span>
                  </td>
                  <td className="phai so dam">{ngh(x.dt_tb)}</td>
                  <td className="giua so">{fmt(x.ty, 1)}%</td>
                  <td className="giua so">{fmt(x.sl_tb, 1)}</td>
                  <td className="giua">{x.ss_tb == null ? <span className="bctq-mo">—</span> : n0(x.ss_tb) <= 0 ? <span className="bctq-pt teal">Mẫu mới</span> : <span className={'bctq-pt ' + lopPt(pt)}>{ptChu(pt)}</span>}</td>
                  <td className="giua so">{n0(x.sl_s) > 0 ? fmt(x.sl_s) : <span className="bctq-mo">—</span>}</td>
                  <td className="giua so">{fmt(x.ton_db)}</td>
                  <td className="giua so">{fmt(x.ton_kho)}</td>
                  <td className="giua so">{fmt(x.ton_onl)}</td>
                  <td className="giua">{x.nd == null ? <span className="bctq-mo">—</span> : <span className={'bctq-nd ' + (x.ton <= 0 || x.nd < 7 ? 'do' : x.nd < 14 ? 'vang' : '')}>{x.ton <= 0 ? 'Hết hàng' : x.nd > 365 ? '> 365' : fmt(x.nd, 0)}</span>}</td>
                  <td className="giua so">{fmt(x.ton)}</td><td className="phai so">{ngh(x.gsp)}</td><td className="giua so">{n0(t.sl) > 0 ? fmt((n0(x.sl) / n0(t.sl)) * 100, 1) + '%' : '—'}</td><td className="giua so">{fmt(x.sl)}</td><td className="phai so">{ngh(x.dt)}</td>
                </tr>);
            })}
            {clSo > 0 && (
              <tr className="con-lai">
                <td />
                <td className="trai ten"><span className="bctq-sp"><span><b>Còn lại</b><small>{fmt(clSo)} mẫu</small></span></span></td>
                <td className="phai so">{ngh(clDt / n)}</td>
                <td className="giua so">{n0(t.dt) > 0 ? fmt((clDt / n0(t.dt)) * 100, 1) + '%' : '—'}</td>
                <td className="giua so">{fmt(clSl / n, 1)}</td>
                <td className="giua">{ns > 0 && clSl0 > 0 ? <span className={'bctq-pt ' + lopPt(ptSo(clSl / n, clSl0 / ns))}>{ptChu(ptSo(clSl / n, clSl0 / ns))}</span> : <span className="bctq-mo">—</span>}</td>
                <td className="giua so">{fmt(n0(cl.sl_s) + an.reduce((s, x) => s + n0(x.sl_s), 0))}</td>
                <td colSpan={5} className="giua bctq-mo">Xem đủ tồn ở Báo cáo hàng hóa 360°</td>
                <td className="phai so">{clSl > 0 ? ngh(clDt / clSl) : '—'}</td><td className="giua so">{n0(t.sl) > 0 ? fmt((clSl / n0(t.sl)) * 100, 1) + '%' : '—'}</td><td className="giua so">{fmt(clSl)}</td><td className="phai so">{ngh(clDt)}</td>
              </tr>)}
            <tr className="tong">
              <td />
              <td className="trai ten"><b>Tổng</b></td>
              <td className="phai so dam">{ngh(n0(t.dt) / n)}</td>
              <td className="giua so">100%</td>
              <td className="giua so">{fmt(n0(t.sl) / n, 1)}</td>
              <td className="giua">{ns > 0 ? <span className={'bctq-pt ' + lopPt(ptSo(n0(t.sl) / n, n0(t.sl0) / ns))}>{ptChu(ptSo(n0(t.sl) / n, n0(t.sl0) / ns))}</span> : '—'}</td>
              <td className="giua so">{fmt(t.sl_s)}</td>
              <td colSpan={5} />
              <td className="phai so">{n0(t.sl) > 0 ? ngh(n0(t.dt) / n0(t.sl)) : '—'}</td><td className="giua so">100%</td><td className="giua so">{fmt(t.sl)}</td><td className="phai so">{ngh(t.dt)}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div className="bctq-may">
        <Sel value={sx.k || ''} onChange={(k) => setSx(k ? { k, tang: k === 'nd' } : { k: null, tang: false })} options={SAP} style={{ width: '100%' }} />
        <div className="bctq-ms-ds" role="list">
          {hien.map((x) => {
            const pt = gt(x, 'pt');
            return (
              <div key={x.mm} className="bctq-ms" role="listitem">
                <span className="hang">{x.hang}</span>
                <Hinh url={x.hinh} ma={x.mm} co={44} />
                <span className="khoi">
                  <span className="h1"><b className="ma">{x.mm}</b><span className="so"><b>{ngh(x.dt_tb)}</b>
                    {x.ss_tb != null && <small className={'bctq-pt ' + (n0(x.ss_tb) <= 0 ? 'teal' : lopPt(pt))}>{n0(x.ss_tb) <= 0 ? 'mới' : ptChu(pt)}</small>}</span></span>
                  <small className="ten">{phuSp(x)}</small>
                  <span className="h2"><span>{moiNgay(TEN.sl, mot)} <b>{fmt(x.sl_tb, 1)}</b></span>
                    {x.nd != null && <span className={'bctq-nd ' + (x.ton <= 0 || x.nd < 7 ? 'do' : x.nd < 14 ? 'vang' : '')}>{x.ton <= 0 ? 'Hết hàng' : x.nd > 365 ? 'Đủ bán > 365 ngày' : `Đủ bán ${fmt(x.nd, 0)} ngày`}</span>}</span>
                  <small className="ton">Tỷ trọng {fmt(x.ty, 1)}% · tồn điểm bán {fmt(x.ton_db)} · kho {fmt(x.ton_kho)} · online {fmt(x.ton_onl)}</small>
                </span>
              </div>);
          })}
          {clSo > 0 && <div className="bctq-ms con"><span className="hang" /><span className="khoi"><span className="h1"><b>Còn lại · {fmt(clSo)} mẫu</b><span className="so"><b>{ngh(clDt / n)}</b></span></span>
            <span className="h2"><span>{moiNgay(TEN.sl, mot)} <b>{fmt(clSl / n, 1)}</b> · {n0(t.dt) > 0 ? fmt((clDt / n0(t.dt)) * 100, 1) : '—'}%</span></span></span></div>}
          <div className="bctq-ms tong"><span className="hang" /><span className="khoi"><span className="h1"><b>Tổng</b><span className="so"><b>{ngh(n0(t.dt) / n)}</b></span></span>
            <span className="h2"><span>{moiNgay(TEN.sl, mot)} <b>{fmt(n0(t.sl) / n, 1)}</b> · 100%</span></span></span></div>
        </div>
      </div>
      {xep.length > 15 && <button type="button" className="bctq-nut-phu them" onClick={() => setHet((x) => !x)}>{het ? 'Thu gọn còn 15 mẫu' : `Xem đủ ${xep.length} mẫu`}</button>}

      <div className="tyt-hai">
        <TyTrong id="tq_n3" tieu="Theo ngành hàng cấp 3" moTa="bấm một dòng để lọc" dau="ngành hàng" n={n} nhom={nhomN3(d.nhom3)} bam={(k) => datLoc({ ...loc, n3: loc.n3.includes(k) ? loc.n3.filter((x) => x !== k) : [...loc.n3, k] })} dangChon={loc.n3} an={[TEN.gsp]} />
        <TyTrong id="tq_gia" tieu="Theo giá bán" moTa="giá trên tem, tách giá sale và giá chính" dau="giá bán" n={n} nhom={nhomGia(d.gia)} sxDau="xep" sxTang
          ghi="Tồn là tồn hiện tại toàn hệ thống (điểm bán, kho, online). TB 1 sản phẩm là tiền thật thu chia số lượng." />
      </div>
      <div className="bctq-hh-luoi">
        <Mau d={d} n={n} ns={ns} so={so} />
        <TangGiam ds={d.tang} ten="Tăng mạnh" lop="tang" n={n} ns={ns} so={so} />
        <TangGiam ds={d.giam} ten="Giảm mạnh" lop="giam" n={n} ns={ns} so={so} />
      </div>
      <p className="bctq-ghi">Kỳ {ddmm(ky.tu)} – {ddmm(ky.den)} ({fmt(n)} ngày), so với {so} ({fmt(ns)} ngày có số liệu). Tồn lấy theo số hiện tại, cùng nguồn với Báo cáo hàng hóa 360°.</p>
    </div>
  );
}

function Mau({ d, n, ns, so }) {
  const ds = d.mau || [], cl = d.mau_con_lai || {}, t = d.tong || {};
  const max = Math.max(1, ...ds.map((x) => n0(x.dt)));
  return (
    <div className="bctq-hh-o">
      <div className="bctq-phu-dau"><b>Màu bán chạy</b><span>{moiNgay(TEN.dt, n === 1)} · mức tăng giảm số lượng so {so}</span></div>
      <div className="bctq-mau">
        {ds.slice(0, 12).map((x) => {
          const pt = ns > 0 && n0(x.sl0) > 0 ? ptSo(n0(x.sl) / n, n0(x.sl0) / ns) : null;
          return (
            <div key={x.ma} className="bctq-mau-h" title={`${x.ten} · ${fmt(x.so_mm)} mẫu · ${TEN.sl.toLowerCase()} ${fmt(x.sl)}`}>
              <i className="o" style={{ background: x.hex || '#E6E9EC' }} />
              <span className="ten">{x.ten}<small>{fmt(x.so_mm)} mẫu</small></span>
              <span className="thanh"><i style={{ width: (n0(x.dt) / max) * 100 + '%' }} /></span>
              <b>{ngh(n0(x.dt) / n)}</b>
              <small className={'bctq-pt ' + lopPt(pt)}>{pt == null ? '—' : ptChu(pt)}</small>
            </div>);
        })}
        {(ds.length > 12 || n0(cl.so) > 0) && (() => {
          const du = ds.slice(12), dt = n0(cl.dt) + du.reduce((s, x) => s + n0(x.dt), 0), so2 = n0(cl.so) + du.length;
          return <div className="bctq-mau-h con"><i className="o" /><span className="ten">Còn lại<small>{fmt(so2)} màu</small></span><span className="thanh" /><b>{ngh(dt / n)}</b><small /></div>;
        })()}
        <div className="bctq-mau-h tong"><i className="o trong" /><span className="ten">Tổng</span><span /><b>{ngh(n0(t.dt) / n)}</b><small /></div>
      </div>
    </div>);
}

function TangGiam({ ds = [], ten, lop, n, ns, so }) {
  return (
    <div className="bctq-hh-o">
      <div className="bctq-phu-dau"><b>{ten}</b><span>{moiNgay(TEN.sl, n === 1)} so {so}</span></div>
      {!ds.length ? <div className="bctq-trong-nho">Không có mẫu nào.</div> : (
        <ul className="bctq-tg">
          {ds.map((x) => {
            const a = n0(x.sl) / n, b = ns > 0 ? n0(x.sl0) / ns : 0;
            return (
              <li key={x.mm}>
                <Hinh url={x.hinh} ma={x.mm} co={38} />
                <span className="ten"><b>{x.mm}</b><small>{fmt(b, 1)} → {fmt(a, 1)}</small></span>
                <strong className={lop}>{a - b > 0 ? '+' : '−'}{fmt(Math.abs(a - b), 1)}<small>{b > 0 ? ptChu(ptSo(a, b)) : 'mới'}</small></strong>
              </li>);
          })}
        </ul>)}
    </div>);
}
