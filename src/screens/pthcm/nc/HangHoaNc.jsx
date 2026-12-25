// NEW - 3.243.0: trang HÀNG HÓA của Phân tích khu vực — 3 câu hỏi quản lý, mỗi câu một mục:
//   1. Đang bán gì            : hàng chính / hàng sale, sản phẩm bán chạy, hàng chính tăng giảm do đâu, khoảng giá, giờ
//   2. Sale và đội sale       : chuyển sang bán sale được gì mất gì, từng cửa hàng, khi có đội sale, đơn hàng
//   3. Thiếu và thừa hàng     : chuyển hàng đề xuất, doanh thu lỡ do hết hàng, hàng chính nằm lại, màu / size lệch tồn
// Dữ liệu: fn_nc_hg gọi 3 phần song song (a bán hàng · b tồn, đơn hàng · c sale và đội sale) — SQL 405. Bấm sản phẩm mở ngăn kéo chi tiết.
import { useState } from 'react';
import { Sel } from '../../../lib/ui.jsx';
import { useTaiPt, useNho, useHep, fmt, n0, tyLe, tienNgan, tienChu, ddmm, MAU, maCh, kvCh } from '../chung.js';
import { BdCot } from '../BieuDo.jsx';
import { Khung, Nhom, Spark, Dang, KhungCho, Loi, CoCau4, O4 } from './bo.jsx';
import { Hinh, Thanh, Chac, SoMoc, NganKeoSP, tr, k1, dau, tenGon, mauDong } from './HgSanPham.jsx';
import './nchg.css';

const NGAN = { bh_c: 'Mũ hàng chính', bh_s: 'Mũ hàng sale', nv_c: 'Nón hàng chính', nv_s: 'Nón hàng sale' };
const tong = (ds, f) => (ds || []).reduce((s, x) => s + n0(f(x)), 0);
// trước 01/11/2026 nguồn bán chưa có thành tiền, máy chủ quy giá niêm yết về thực thu ước tính
const UT = (co) => (co ? ' Doanh thu trước 01/11/2026 là ước tính, vì khi đó chưa có số thực thu.' : '');
const nghin = (d) => fmt(n0(d) / 1e3) + ' nghìn', hoa = (t) => String(t || '').charAt(0).toUpperCase() + String(t || '').slice(1);
const trNgay = (v, le = 1) => (Math.abs(v) < 0.5 * 10 ** (6 - le) ? '0' : dau(v, tr(Math.abs(v), le)) + ' tr');

// ===== 1A. Cơ cấu =====
function CoCau({ d }) {
  const t = d.tong, n = d.n, coMoc = n0(t.dt_moc) > 0, doi = d.doi || {}, coDoi = n0(doi.dt) > 0 || n0(doi.dt_moc) > 0;
  const sale = tong(d.o.filter((o) => o.k.endsWith('_s')), (o) => o.dt), saleSl = tong(d.o.filter((o) => o.k.endsWith('_s')), (o) => o.sl);
  const lech = d.o.map((o) => o.dt / n - n0(o.dt_moc)), lt = t.dt / n - n0(t.dt_moc), ld = n0(doi.dt) / n - n0(doi.dt_moc);
  const max = Math.max(1, ...lech.map(Math.abs), Math.abs(lt), coDoi ? Math.abs(ld) : 0, coDoi ? Math.abs(lt + ld) : 0) * 1.05;
  const y = n0(t.sl) > 0 ? (sale / t.dt >= 0.01
    ? `Hàng sale chiếm ${fmt((100 * sale) / t.dt)}% doanh thu và ${fmt((100 * saleSl) / t.sl)}% số lượng${coMoc && t.gia_moc ? `; giá bán trung bình mỗi sản phẩm từ ${nghin(t.gia_moc)} ${t.gia < t.gia_moc ? 'xuống' : 'lên'} ${nghin(t.gia)}` : ''}.`
    : `Toàn bộ là hàng chính; mũ bảo hiểm ${fmt((100 * tong(d.o.slice(0, 2), (o) => o.dt)) / t.dt)}% doanh thu, giá bán trung bình ${nghin(t.gia)} mỗi sản phẩm.`) : 'Không có hàng bán ra trong kỳ.';
  return (
    <Khung ten="Cơ cấu hàng bán" y={y} giup={`Doanh thu cửa hàng, không tính túi và phụ kiện. Cột tăng giảm so với ${d.moc.ten}, tính cho mỗi ngày. Đội sale đứng tại cửa hàng ghi riêng, không cộng vào doanh thu cửa hàng.${UT(d.moc.uoc_tinh)}`}>
      <CoCau4 giai={false} hang={[{ ten: n > 1 ? 'Kỳ này, mỗi ngày' : ddmm(d.den), gt: Object.fromEntries(d.o.map((o) => [o.k, o.dt / n])) }, coMoc && { ten: hoa(d.moc.ten), gt: Object.fromEntries(d.o.map((o) => [o.k, o.dt_moc])) }].filter(Boolean)} />
      <table className="nchg-bang">
        <thead><tr><th className="tr">Loại hàng</th><th>Số lượng</th><th className="ph">Doanh thu</th>{n > 1 && <th className="ph an-nho">Mỗi ngày</th>}<th className="an-vua">Tỷ trọng</th><th className="ph an-nho">Giá trung bình</th>{coMoc && <th className="rong">Tăng giảm{n > 1 ? ' mỗi ngày' : ''}</th>}</tr></thead>
        <tbody>
          {d.o.map((o, i) => (n0(o.sl) === 0 && n0(o.dt) === 0 && Math.abs(n0(o.dt_moc)) < 1 ? null :
            <tr key={o.k}><td className="tr"><i className="nchg-o" style={{ background: O4[i][2] }} /><span className="nchg-dai">{o.ten}</span><span className="nchg-ngan">{NGAN[o.k]}</span></td><td>{fmt(o.sl)}</td><td className="ph"><b>{tr(o.dt)}</b> tr</td>{n > 1 && <td className="ph an-nho">{tr(o.dt / n)} tr</td>}<td className="an-vua">{fmt(o.tt, 1)}%</td><td className="ph an-nho">{n0(o.sl) > 0 ? k1(o.gia) : '—'}</td>
              {coMoc && <td className="rong"><Thanh v={lech[i]} max={max} chu={trNgay(lech[i])} /></td>}</tr>))}
          <tr className="tong"><td className="tr">Tổng cửa hàng</td><td>{fmt(t.sl)}</td><td className="ph"><b>{tr(t.dt)}</b> tr</td>{n > 1 && <td className="ph an-nho">{tr(t.dt / n)} tr</td>}<td className="an-vua">100%</td><td className="ph an-nho">{k1(t.gia)}</td>{coMoc && <td className="rong"><Thanh v={lt} max={max} chu={trNgay(lt)} /></td>}</tr>
          {coDoi && <tr className="phu"><td className="tr">Đội sale<span className="nchg-dai"> đứng tại cửa hàng</span></td><td>{fmt(doi.sl)}</td><td className="ph">{tr(doi.dt)} tr</td>{n > 1 && <td className="ph an-nho">{tr(doi.dt / n)} tr</td>}<td className="an-vua">—</td><td className="ph an-nho">{doi.gia ? k1(doi.gia) : '—'}</td>{coMoc && <td className="rong"><Thanh v={ld} max={max} chu={trNgay(ld)} /></td>}</tr>}
          {coDoi && <tr className="phu"><td className="tr">Tổng cửa hàng và đội sale</td><td>{fmt(n0(t.sl) + n0(doi.sl))}</td><td className="ph">{tr(n0(t.dt) + n0(doi.dt))} tr</td>{n > 1 && <td className="ph an-nho">{tr((n0(t.dt) + n0(doi.dt)) / n)} tr</td>}<td className="an-vua">—</td><td className="ph an-nho">{k1((n0(t.dt) + n0(doi.dt)) / Math.max(1, n0(t.sl) + n0(doi.sl)))}</td>{coMoc && <td className="rong"><Thanh v={lt + ld} max={max} chu={trNgay(lt + ld)} /></td>}</tr>}
        </tbody>
      </table>
    </Khung>);
}

// ===== 1B. Bán chạy =====
function DongSP({ p, i, n, mo, motCh }) {
  const it = (p.sp14 || []).reduce((s, x) => s + n0(x), 0) < 3, het = n0(p.ton) <= 0;   // dưới 3 cái trong 14 ngày: chưa đủ để nói "đủ bán mấy ngày"
  return (
    <button type="button" className="nchg-sp" onClick={() => mo(p.mm)}>
      <span className="nchg-hang">{i + 1}</span>
      <Hinh src={p.hinh} ten={p.ten} />
      <span className="nchg-ten"><b>{p.mm}</b><small>{mauDong(p) || p.ten}</small></span>
      <span className="nchg-sp-sp"><Spark ds={p.sp14} rong={72} cao={26} mau={p.cs === 'S' ? MAU.teal : MAU.tealDam} /></span>
      <span className="nchg-cot"><b>{fmt(p.sl)}</b><small>{n > 1 ? fmt(p.sl / n, 1) + '/ngày' : 'cái'}</small></span>
      <span className="nchg-cot"><b>{n0(p.dt) > 0 ? tr(p.dt) + ' tr' : '0'}</b><small>{n0(p.dt) > 0 ? k1(p.gia) + '/cái' : 'giá 0 đồng'}</small></span>
      <span className="nchg-cot"><SoMoc a={p.dt / n} b={p.dt_moc} /><small>{motCh ? (n0(p.dt_moc) > 0 ? 'trước ' + tienNgan(p.dt_moc) : 'mới bán') : fmt(p.so_ch) + ' cửa hàng'}</small></span>
      <span className="nchg-cot"><b className={het || (!it && p.ngay_du < 14) ? 'do' : ''}>{het ? 'Hết' : it ? 'Còn ' + fmt(p.ton) : p.ngay_du > 365 ? 'trên 1 năm' : fmt(p.ngay_du) + ' ngày'}</b><small className={!motCh && p.ch_het > 0 ? 'do' : ''}>{!motCh && p.ch_het > 0 ? p.ch_het + ' nơi hết' : it ? 'bán ít' : 'tồn ' + fmt(p.ton)}</small></span>
    </button>);
}
function DongGomDoi({ p, i, n, mo }) {
  const sl = n0(p.sl_quay) + n0(p.sl_doi), dt = n0(p.dt_quay) + n0(p.dt_doi);
  return (
    <button type="button" className="nchg-sp gom" onClick={() => mo(p.mm)}>
      <span className="nchg-hang">{i + 1}</span><Hinh src={p.hinh} ten={p.ten} />
      <span className="nchg-ten"><b>{p.mm}</b><small>{mauDong(p) || p.ten}</small></span>
      <span className="nchg-cot"><b>{fmt(sl)}</b><small>{n > 1 ? fmt(sl / n, 1) + '/ngày' : 'cái'}</small></span>
      <span className="nchg-cot"><b>{tr(dt)} tr</b><small>{k1(dt / Math.max(1, sl))}/cái</small></span>
      <span className="nchg-tach" title={`Cửa hàng ${fmt(p.sl_quay)}, đội sale ${fmt(p.sl_doi)}`}><span><i style={{ flexGrow: Math.max(0, n0(p.sl_quay)), background: MAU.teal }} /><i style={{ flexGrow: Math.max(0, n0(p.sl_doi)), background: '#C9D0D8' }} /></span><small>Cửa hàng {fmt(p.sl_quay)} · đội {fmt(p.sl_doi)}</small></span>
    </button>);
}
function BanChay({ d, mo }) {
  const [ng, setNg] = useNho('hg|ng', ''), [sx, setSx] = useNho('hg|sx', 'dt'), [het, setHet] = useState(false), [gom, setGom] = useNho('hg|gom', 'q'), toi = useHep() ? 5 : 8;
  const n = d.n, motCh = !!d.ma, tt = d.tap_trung || {};
  const coS = (d.top || []).some((p) => p.cs === 'S') || (d.top_gom_doi || []).length > 0, coC = (d.top || []).some((p) => p.cs === 'C'), motLoai = coS !== coC && !(d.top_gom_doi || []).length;
  const loc = (cs) => (d.top || []).filter((p) => p.cs === cs && (!ng || p.ng === ng)).sort((a, b) => (sx === 'dt' ? b.dt - a.dt || b.sl - a.sl : b.sl - a.sl || b.dt - a.dt)).slice(0, het || motLoai ? 15 : toi);
  const C = loc('C'), S = loc('S'), coGom = (d.top_gom_doi || []).length > 0;
  const G = (d.top_gom_doi || []).filter((p) => !ng || p.ng === ng).sort((a, b) => (sx === 'dt' ? n0(b.dt_quay) + n0(b.dt_doi) - n0(a.dt_quay) - n0(a.dt_doi) : 0)).slice(0, het ? 15 : toi);
  const dau0 = (ten, moc, nut) => <div className="nchg-ds-dau"><h3>{ten}<small>{moc ? 'so với ' + moc : 'cửa hàng và đội sale cộng lại'}</small></h3>{nut}</div>;
  const dau1 = (moc) => (
    <div className="nchg-sp dau"><span className="nchg-hang" /><span className="nchg-ten">Sản phẩm</span><span className="nchg-sp-sp">14 ngày</span><span className="nchg-cot">Số lượng</span><span className="nchg-cot">Doanh thu</span><span className="nchg-cot" title={'So với ' + moc}>Tăng giảm</span><span className="nchg-cot">Đủ bán</span></div>);
  return (
    <Khung ten="Sản phẩm bán chạy" y={tt.n50 ? `${fmt(tt.n50)} mã làm ra một nửa doanh thu; 10 mã đầu chiếm ${fmt(tt.top10)}%.` : null}
      giup={`Hàng chính so với ${d.moc.ten}. Hàng sale mới bán từ 08/12 nên so với ${d.moc_sale.ten}. Đủ bán là số ngày bán được với số đang tồn, tính theo sức bán 14 ngày gần nhất. Bấm một sản phẩm để xem size, màu, cửa hàng.${UT(d.moc.uoc_tinh)}`}
      phai={<><Nhom nhan="Ngành hàng" v={ng} chon={setNg} ds={[['', 'Tất cả'], ['BH', 'Mũ bảo hiểm'], ['NV', 'Nón vải']]} /><Nhom nhan="Xếp theo" v={sx} chon={setSx} ds={[['dt', 'Doanh thu'], ['sl', 'Số lượng']]} /></>}>
      {motLoai ? (() => { const ds = coC ? C : S, nua = Math.max(4, Math.ceil(ds.length / 2)), moc = coC ? d.moc.ten : d.moc_sale.ten; return (
        <>
          {dau0(coC ? 'Hàng chính' : 'Hàng sale', moc)}
          <div className="nchg-2c">{[ds.slice(0, nua), ds.slice(nua)].map((x, j) => (x.length ? <div key={j} className="nchg-ds">{dau1(moc)}{x.map((p, i) => <DongSP key={p.mm} p={p} i={j * nua + i} n={n} mo={mo} motCh={motCh} />)}</div> : null))}</div>
          {!ds.length && <p className="nchg-khong">Không có sản phẩm nào thuộc ngành hàng đang chọn.</p>}
        </>); })() : (
      <div className="nchg-2c">
        <div className="nchg-ds">{dau0('Hàng chính', d.moc.ten)}{dau1(d.moc.ten)}{C.length ? C.map((p, i) => <DongSP key={p.mm} p={p} i={i} n={n} mo={mo} motCh={motCh} />) : <p className="nchg-khong">Không bán hàng chính trong kỳ.</p>}</div>
        <div className="nchg-ds">
          {dau0('Hàng sale', gom === 'd' && coGom ? '' : d.moc_sale.ten, coGom && <Nhom nhan="Phạm vi hàng sale" v={gom} chon={setGom} ds={[['q', 'Cửa hàng'], ['d', 'Gồm đội sale']]} />)}
          {gom === 'd' && coGom ? <><div className="nchg-sp dau gom"><span className="nchg-hang" /><span className="nchg-ten">Sản phẩm</span><span className="nchg-cot">Số lượng</span><span className="nchg-cot">Doanh thu</span><span className="nchg-tach">Cửa hàng và đội sale</span></div>{G.map((p, i) => <DongGomDoi key={p.mm} p={p} i={i} n={n} mo={mo} />)}</>
            : <>{dau1(d.moc_sale.ten)}{S.length ? S.map((p, i) => <DongSP key={p.mm} p={p} i={i} n={n} mo={mo} motCh={motCh} />) : <p className="nchg-khong">Cửa hàng không bán hàng sale trong kỳ.</p>}</>}
        </div>
      </div>)}
      {!motLoai && <button type="button" className="nchg-them" onClick={() => setHet((x) => !x)}>{het ? 'Thu gọn' : 'Xem 15 sản phẩm mỗi nhóm'}</button>}
    </Khung>);
}

// ===== 1C. Hàng chính tăng giảm ở đâu =====
function TangGiam({ d, mo, moCh }) {
  const vs = d.chinh_vi_sao || [], b = d.bien_dong || {}, motCh = !!d.ma;
  const lt = tong(vs, (x) => x.chinh - x.chinh_moc), on = vs.find((x) => x.k === 'on'), sa = vs.find((x) => x.k === 'sale');
  const pOn = on ? tyLe(on.chinh, on.chinh_moc) : null, mocT = tong(vs, (x) => x.chinh_moc);
  if (!mocT) return null;
  const mV = Math.max(1, ...vs.map((x) => Math.abs(x.chinh - x.chinh_moc))) * 1.05, giam = (b.giam || []).slice(0, 7), tang = (b.tang || []).slice(0, 7);
  const mM = Math.max(1, ...giam.map((x) => Math.abs(x.lech)), ...tang.map((x) => x.lech));
  const nho = Math.abs(lt) < 0.03 * mocT, mn = d.n > 1 ? ' mỗi ngày' : '', cOn = on ? `${on.so_ch} cửa hàng chỉ bán hàng chính ${pOn >= 0 ? 'tăng' : 'giảm'} ${fmt(Math.abs(pOn), Math.abs(pOn) < 10 ? 1 : 0)}%` : '', cSa = sa && sa.chinh < sa.chinh_moc ? `${sa.so_ch} cửa hàng có bán sale giảm ${tr(sa.chinh_moc - sa.chinh)} triệu` : '';
  const y = `${nho ? 'Hàng chính gần như giữ nguyên' : `Hàng chính ${lt < 0 ? 'giảm' : 'tăng'} ${tr(Math.abs(lt))} triệu${mn}`}${!motCh && (cSa || cOn) ? ': ' + [cSa, cOn].filter(Boolean).join(', ') : ''}.`;
  return (
    <Khung gap="hg-tg" ten="Hàng chính tăng giảm do đâu" y={y}
      giup={`So với ${d.moc.ten}. Cửa hàng chỉ bán hàng chính là cửa hàng không bán sale và không có đội sale trong suốt thời gian so sánh. Mã giảm ở nhóm này mới là mã bán chậm lại thật; còn ở cửa hàng có bán sale, hàng chính giảm vì hàng sale đã thay chỗ.${UT(d.moc.uoc_tinh)}`}>
      <div className={'nchg-3c' + (motCh ? ' hai' : '')}>
        {!motCh && (
          <div><h3>Theo loại cửa hàng</h3>
            {vs.map((x) => { const l = x.chinh - x.chinh_moc; return <div key={x.k} className="nchg-hang-lech cao"><span><b>{x.ten}</b><small>{fmt(x.so_ch)} cửa hàng · {tr(x.chinh_moc)} → {tr(x.chinh)} tr</small></span><Thanh v={l} max={mV} chu={trNgay(l)} /></div>; })}
            {d.n >= 5 && (b.giam_on_dinh || []).length > 0 && (
              <div className="nchg-that"><h3>Mã bán chậm lại ở cửa hàng chỉ bán hàng chính</h3>
                {b.giam_on_dinh.slice(0, 4).map((x) => <button type="button" key={x.mm} onClick={() => mo(x.mm)}><b>{x.mm}</b><small>{mauDong(x)}{x.ch_het_on > 0 ? <i className="do"> · hết hàng ở {x.ch_het_on} nơi</i> : ' · vẫn còn hàng'}</small><span>{tr(x.dt_moc_on, 2)} → {tr(n0(x.dt_moc_on) + n0(x.lech_on), 2)} tr</span></button>)}
              </div>)}
          </div>)}
        <div><h3>Mã giảm nhiều nhất</h3>
          {giam.map((x) => { const oOn = Math.max(0, -n0(x.lech_on)), T = Math.abs(x.lech), r = Math.min(1, oOn / T); return (
            <button type="button" key={x.mm} className="nchg-ma" onClick={() => mo(x.mm)}>
              <span className="nchg-ten"><b>{x.mm}</b><small>{mauDong(x)}</small></span>
              <span className="nchg-ma-thanh" title={motCh ? undefined : `Ở cửa hàng chỉ bán hàng chính: ${trNgay(n0(x.lech_on), 2)}`}><i className="giam" style={{ width: (100 * T * (motCh ? 1 : r)) / mM + '%' }} />{!motCh && r < 1 && <i className="xam" style={{ width: (100 * T * (1 - r)) / mM + '%' }} />}</span>
              <span className="nchg-cot"><b>{trNgay(x.lech, 2)}</b></span>
            </button>); })}
          {!motCh && <div className="nchg-cg"><span><i style={{ background: '#E5484D' }} />Ở cửa hàng chỉ bán hàng chính</span><span><i style={{ background: '#C9D0D8' }} />Ở cửa hàng bán sale hoặc có đội sale</span></div>}
        </div>
        <div><h3>Mã tăng nhiều nhất</h3>
          {tang.map((x) => (
            <div key={x.mm} className="nchg-ma" role="button" tabIndex={0} onClick={() => mo(x.mm)} onKeyDown={(e) => { if (e.key === 'Enter') mo(x.mm); }}>
              <span className="nchg-ten"><b>{x.mm}</b><small>{motCh ? mauDong(x) : x.kieu === 'mot' ? <>ở <button type="button" className="nchg-ch" onClick={(e) => { e.stopPropagation(); moCh(x.ma_ch1); }}>{tenGon(x.ten_ch1)}</button></> : `${fmt(x.ch_tang)} cửa hàng tăng`}</small></span>
              <span className="nchg-ma-thanh"><i className="tang" style={{ width: (100 * x.lech) / mM + '%' }} /></span>
              <span className="nchg-cot"><b>{trNgay(x.lech, 2)}</b></span>
            </div>))}
        </div>
      </div>
    </Khung>);
}

// ===== 1D. Khoảng giá · giờ =====
const chuGia = (t) => { const s = String(t).toLowerCase(); return s.replace(/^(\d+)k – (\d+)k$/, '$1 – $2 nghìn').replace(/(\d)k/g, '$1 nghìn'); };   // trong câu viết đủ chữ "nghìn"
function KhoangGia({ d }) {
  const g = d.gia || [], l = g.map((x) => x.dt - n0(x.dt_moc)), m = Math.max(1, ...l.map(Math.abs)) * 1.05;
  if (!n0(d.tong.dt_moc)) return null;
  const iT = l.indexOf(Math.max(...l)), iG = l.indexOf(Math.min(...l));
  return (
    <Khung gap="hg-gia" ten="Khách mua ở khoảng giá nào" y={l[iG] < 0 && l[iT] > 0 ? `Tăng mạnh nhất ở khoảng giá ${chuGia(g[iT].ten)}, giảm mạnh nhất ở khoảng giá ${chuGia(g[iG].ten)}.` : null} giup={`Theo giá bán thực tế của từng sản phẩm. Không tính hàng giá 0 đồng. Cột tăng giảm là doanh thu mỗi ngày so với ${d.moc.ten}.${UT(d.moc.uoc_tinh)}`}>
      <table className="nchg-bang"><thead><tr><th className="tr">Giá bán</th><th className="an-nho">{d.n > 1 ? 'Số lượng mỗi ngày' : 'Số lượng'}</th><th className="ph">{d.n > 1 ? 'Doanh thu mỗi ngày' : 'Doanh thu'}</th><th className="rong">Tăng giảm</th></tr></thead>
        <tbody>{g.map((x, i) => <tr key={x.ten}><td className="tr">{x.ten}</td><td className="an-nho">{fmt(n0(x.sl_c) + n0(x.sl_s), d.n > 1 ? 1 : 0)}</td><td className="ph">{tr(x.dt)} tr</td><td className="rong"><Thanh v={l[i]} max={m} chu={trNgay(l[i])} /></td></tr>)}</tbody></table>
    </Khung>);
}
function TheoGio({ b, n }) {
  const g = (b?.gio || []).filter((x) => x.h >= 8 && x.h <= 21); if (!g.length) return null;
  const nv = (x) => n0(x.nv_c) + n0(x.nv_s), tt = (x) => nv(x) + n0(x.bh_c) + n0(x.bh_s), pt = (f) => { const a = g.filter(f), t = tong(a, tt); return t > 0 ? (100 * tong(a, nv)) / t : null; };
  const s = pt((x) => x.h < 13), c = pt((x) => x.h >= 16);
  return (
    <Khung gap="hg-gio" ten="Giờ nào bán loại nào" y={s != null && c != null ? (Math.abs(s - c) >= 8 ? `Nón vải chiếm ${fmt(s)}% doanh thu trước 13 giờ, từ 16 giờ còn ${fmt(c)}%.` : `Tỷ trọng nón vải gần như không đổi trong ngày (${fmt(s)}% và ${fmt(c)}%).`) : null} giup={`Doanh thu cửa hàng theo giờ${n > 1 ? ', trung bình mỗi ngày' : ''}. Đơn vị: triệu đồng.`}>
      <BdCot cao={210} nhan={g.map((x) => x.h)} nhanX={(h, du) => (du ? `${h} – ${h + 1} giờ` : h + 'h')} fmtY={(v, du) => (du ? tr(v, 2) + ' tr' : tr(v, Math.max(...g.map(tt)) < 4e6 ? 1 : 0))} chong={O4.map(([k, t, m]) => ({ ten: t, mau: m, gt: g.map((x) => Math.max(0, n0(x[k]))) })).filter((x) => x.gt.some((v) => v > 0))} />
    </Khung>);
}

// ===== 2A. Bán sale: được gì, mất gì — tách cửa hàng chuyển hẳn và cửa hàng vừa bán hàng chính vừa bán sale =====
const themBot = (s) => `${s.rong >= 0 ? 'bán thêm' : 'bán ít đi'} ${tr(Math.abs(s.rong))} triệu mỗi ngày (${dau(s.rong_pt, fmt(Math.abs(s.rong_pt)))}%)`;
const soNgayCo = (s) => (n0(s.ngay_nhieu) <= 10 ? `mới có ${s.ngay_it === s.ngay_nhieu ? s.ngay_it : s.ngay_it + '–' + s.ngay_nhieu} ngày số liệu` : '');
function SaleTacDong({ c }) {
  const N = c?.sale_tac_dong?.nhom || {}, H = N.han, V = N.ch_cs, s0 = H || V; if (!s0) return null;
  const m = Math.max(...[H, V].filter(Boolean).flatMap((s) => [s.ky_vong, s.sau]));
  const ho = (ten, ds, t) => (
    <div className="nchg-chong lon gon"><span>{ten}</span><div><div style={{ width: (100 * t) / m + '%' }}>{ds.map(([tn, v, mau]) => (v / m > 0.006 ? <i key={tn} style={{ flexGrow: v, background: mau }} title={`${tn}: ${tr(v)} triệu mỗi ngày`}>{v / m > 0.3 ? `${tn} ${tr(v)}` : ''}</i> : null))}</div></div><b>{tr(t)} tr</b></div>);
  const khoi = (s, ten, khong) => (
    <div>
      <h3>{ten}<small>{fmt(s.so_ch)} cửa hàng, {s.so_ch_tang === s.so_ch ? 'cả ' + s.so_ch + ' đều tăng' : `${fmt(s.so_ch_tang)} cửa hàng tăng`}{soNgayCo(s) ? ' · ' + soNgayCo(s) : ''}</small></h3>
      <div className="nchg-chong-ds">
        {ho(khong, [['Hàng chính', s.chinh_ky_vong, MAU.tealDam], ['Hàng sale', Math.max(0, s.ky_vong - s.chinh_ky_vong), MAU.teal]], s.ky_vong)}
        {ho('Đang bán', [['Hàng chính', s.chinh_sau, MAU.tealDam], ['Hàng sale', s.sale_sau, MAU.teal]], s.sau)}
      </div>
      <dl className="nchg-3so">
        <div><dt>Doanh thu mỗi ngày</dt><dd className={s.rong >= 0 ? 'tang' : 'giam'}>{dau(s.rong_pt, fmt(Math.abs(s.rong_pt)))}%</dd></div>
        <div><dt>Số đơn mỗi ngày</dt><dd>{fmt(s.don_ky_vong)} <i>→</i> {fmt(s.don_sau)}</dd></div>
        <div><dt>Hàng chính mỗi ngày</dt><dd>{tr(s.chinh_ky_vong)} <i>→</i> {tr(s.chinh_sau)} tr</dd></div>
      </dl>
      {n0(s.gio_ky_vong) > 0 && <p className="nchg-ghi" style={{ marginTop: 8 }}>Giờ công {s.gio_sau >= s.gio_ky_vong ? 'tăng' : 'giảm'} từ {fmt(s.gio_ky_vong)} {s.gio_sau >= s.gio_ky_vong ? 'lên' : 'xuống'} {fmt(s.gio_sau)} giờ mỗi ngày ({dau(s.gio_pt, fmt(Math.abs(s.gio_pt)))}%). Mỗi giờ công bán được {fmt(s.ky_vong / s.gio_ky_vong / 1000)} <i>→</i> {fmt(s.sau / s.gio_sau / 1000)} nghìn đồng.</p>}
    </div>);
  return (
    <Khung ten={<>Bán sale: được gì, mất gì<Chac loai="tuong_quan" /></>}
      y={[H && `${H.so_ch} cửa hàng chuyển hẳn sang bán sale ${themBot(H)}`, V && `${V.so_ch} cửa hàng vừa bán hàng chính vừa bán sale ${H && V.rong >= 0 && V.rong_pt < H.rong_pt / 2 ? 'chỉ ' : ''}${themBot(V)}${soNgayCo(V) ? ', ' + soNgayCo(V) : ''}`].filter(Boolean).join('; ') + '.'}
      giup={`Chỉ tính cửa hàng không có đội sale đứng. Mức "nếu không bán sale" lấy doanh thu 28 ngày trước đó, điều chỉnh theo mức tăng giảm của ${s0.so_doi_chung} cửa hàng chỉ bán hàng chính trong cùng những ngày này. Chưa có số lãi nên chưa kết luận lời hay lỗ.${UT(s0.uoc_tinh)}`}>
      <div className={H && V ? 'nchg-2c rong' : undefined}>
        {H && khoi(H, 'Chuyển hẳn sang bán sale', 'Nếu không chuyển')}
        {V && khoi(V, 'Vừa bán hàng chính vừa bán sale', 'Nếu không bán sale')}
      </div>
      <div className="nchg-cg"><span><i style={{ background: MAU.tealDam }} />Hàng chính</span><span><i style={{ background: MAU.teal }} />Hàng sale</span></div>
    </Khung>);
}

// ===== 2B. Từng cửa hàng đã chuyển =====
function SaleCuaHang({ c, moCh, motCh }) {
  const toi = useHep() ? 5 : 8, [loc, setLoc] = useState(''), [het, setHet] = useState(false), [sx, setSx] = useState(['l', 1]);
  const tat = (c?.sale_tac_dong?.ch || []).map((x) => ({ ...x, l: x.diem_sau - x.diem_truoc, coDoi: n0(x.doi_truoc) > 0 || n0(x.doi_sau) > 0 })).sort((a, b) => sx[1] * (typeof a[sx[0]] === 'string' ? String(a[sx[0]]).localeCompare(String(b[sx[0]]), 'vi') : n0(a[sx[0]]) - n0(b[sx[0]])));
  if (!tat.length) return null;
  const Th = ({ k, lop, children }) => <th className={lop} aria-sort={sx[0] === k ? (sx[1] > 0 ? 'ascending' : 'descending') : undefined}><button type="button" onClick={() => setSx(sx[0] === k ? [k, -sx[1]] : [k, k === 'ten' || k === 'tu' ? 1 : -1])}>{children}{sx[0] === k ? (sx[1] > 0 ? ' ↑' : ' ↓') : ''}</button></th>;
  const dr = c.sale_tac_dong.nhom?.doi_roi, x1 = tat[0], ds = tat.filter((x) => !loc || (loc === 'd') === x.coDoi), hien = het ? ds : ds.slice(0, toi), max = Math.max(...tat.map((x) => Math.abs(x.l))) * 1.05, giam = tat.filter((x) => x.l < 0).length;
  return (
    <Khung ten={motCh ? 'Trước và sau khi bán sale' : 'Từng cửa hàng có bán sale'} phai={!motCh && <Nhom nhan="Nhóm cửa hàng" v={loc} chon={(v) => { setLoc(v); setHet(false); }} ds={[['', 'Tất cả'], ['k', 'Không có đội sale'], ['d', 'Từng có đội sale']]} />}
      y={motCh ? `Cửa hàng bán ${x1.sau >= x1.ky_vong ? 'nhiều hơn' : 'ít hơn'} ${tr(Math.abs(x1.sau - x1.ky_vong))} triệu mỗi ngày so với mức ước tính nếu không bán sale${x1.coDoi ? `; tính cả đội sale thì ${x1.l < 0 ? 'giảm' : 'tăng'} ${tr(Math.abs(x1.l))} triệu` : ''}. Mới có số liệu ${x1.n} ngày.`
        : dr && dr.diem_sau < dr.diem_truoc ? `${dr.so_ch} cửa hàng bắt đầu bán sale đúng lúc đội sale rời đi: tổng cửa hàng và đội sale từ ${tr(dr.diem_truoc)} còn ${tr(dr.diem_sau)} triệu mỗi ngày.` : `${giam} trong ${tat.length} cửa hàng bán được ít hơn trước khi có sale.`}
      giup="Trước là trung bình mỗi ngày của 28 ngày trước khi bán sale. Sau là từ ngày bắt đầu bán sale tới ngày cuối đang xem. Cửa hàng mới bán sale vài ngày thì số còn lên xuống nhiều.">
      <table className="nchg-bang"><thead><tr><Th k="ten" lop="tr">Cửa hàng</Th><Th k="tu" lop="an-vua">Bán sale từ</Th><Th k="sau" lop="ph an-nho">Cửa hàng trước → sau</Th><Th k="doi_truoc" lop="ph an-nho">Đội sale trước → sau</Th><Th k="l" lop="rong">Tổng tăng giảm mỗi ngày</Th></tr></thead>
        <tbody>{hien.map((x) => <tr key={x.ma}><td className="tr"><button type="button" className="nchg-ch" onClick={() => moCh(x.ma)}>{tenGon(x.ten)}</button>{x.han === false ? <i> · Chính + Sale</i> : null}</td><td className="an-vua">{ddmm(x.tu)} <i>({x.n} ngày)</i></td><td className="ph an-nho">{tr(x.truoc)} → <b>{tr(x.sau)}</b></td><td className="ph an-nho">{x.coDoi ? <>{tr(x.doi_truoc)} → <b>{n0(x.doi_sau) > 0 ? tr(x.doi_sau) : '0'}</b></> : '—'}</td><td className="rong"><Thanh v={x.l} max={max} chu={trNgay(x.l)} /></td></tr>)}</tbody></table>
      {ds.length > toi && <button type="button" className="nchg-them" onClick={() => setHet((x) => !x)}>{het ? 'Thu gọn' : `Xem đủ ${ds.length} cửa hàng`}</button>}
    </Khung>);
}

// ===== 2C. Đội sale tới =====
function DoiToi({ c, moCh, motCh }) {
  const ds = c?.doi_tac_dong?.dot || [], T = c?.doi_tac_dong?.tong, x1 = ds[0]; if (!T || !n0(T.so_dot) || (motCh && !x1)) return null;
  const lp = (a, b) => (n0(b) > 0 ? 100 * (a / b - 1) : 0);
  const t = motCh ? { bh_lech_pt: lp(x1.bh_sau, x1.bh_ky_vong), nv_lech_pt: lp(x1.nv_sau, x1.nv_ky_vong), quay_mat: x1.bh_ky_vong + x1.nv_ky_vong - x1.bh_sau - x1.nv_sau, doi_ngay: x1.doi_ngay, so_dot: 1, so_doi_chung: T.so_doi_chung } : T;
  const m = Math.max(Math.abs(t.bh_lech_pt), Math.abs(t.nv_lech_pt), 1) * 1.05;
  return (
    <Khung gap="hg-doi" ten={<>Khi có đội sale, từng loại hàng bán ra sao<Chac loai="tuong_quan" /></>}
      y={`${t.bh_lech_pt < -10 ? `Khi đội sale tới, cửa hàng bán mũ bảo hiểm giảm ${fmt(Math.abs(t.bh_lech_pt))}%` : `Mũ bảo hiểm của cửa hàng ${t.bh_lech_pt < 0 ? 'giảm' : 'tăng'} ${fmt(Math.abs(t.bh_lech_pt))}%`}, nón vải ${t.nv_lech_pt < -5 ? `giảm ${fmt(Math.abs(t.nv_lech_pt))}%` : 'không giảm'}. ${motCh ? 'Cửa hàng' : 'Trung bình cửa hàng'} ${t.quay_mat >= 0 ? 'giảm' : 'tăng'} ${tr(Math.abs(t.quay_mat) / t.so_dot)} triệu, đội sale bán ${tr(t.doi_ngay)} triệu mỗi ngày.`}
      giup={`${motCh ? 'Lần gần nhất đội sale tới cửa hàng này' : `${t.so_dot} lần đội sale tới trong 60 ngày qua`}: so với 14 ngày trước đó, đã điều chỉnh theo mức tăng giảm của ${t.so_doi_chung} cửa hàng chỉ bán hàng chính trong cùng những ngày này. Cũng có thể một phần đơn của cửa hàng được ghi cho đội sale.${UT(T.uoc_tinh)}`}>
      <div className="nchg-hang-lech"><span><b>Cửa hàng bán mũ bảo hiểm</b></span><Thanh v={t.bh_lech_pt} max={m} chu={dau(t.bh_lech_pt, fmt(Math.abs(t.bh_lech_pt))) + '%'} /></div>
      <div className="nchg-hang-lech"><span><b>Cửa hàng bán nón vải</b></span><Thanh v={t.nv_lech_pt} max={m} chu={dau(t.nv_lech_pt, fmt(Math.abs(t.nv_lech_pt))) + '%'} /></div>
      <table className="nchg-bang nho"><thead><tr><th className="tr">{motCh ? 'Cửa hàng' : 'Mới có đội sale'}</th><th className="an-nho">Từ ngày</th><th className="ph">Đội sale bán</th><th className="ph">Mũ của cửa hàng</th></tr></thead>
        <tbody>{ds.slice(0, 5).map((x) => <tr key={x.ma + x.tu}><td className="tr"><button type="button" className="nchg-ch" onClick={() => moCh(x.ma)}>{tenGon(x.ten)}</button></td><td className="an-nho">{ddmm(x.tu)}</td><td className="ph">{tr(x.doi_ngay)} tr</td><td className="ph">{tr(x.bh_ky_vong)} → <b>{tr(x.bh_sau)}</b> tr</td></tr>)}</tbody></table>
    </Khung>);
}

// ===== 2D. Đơn hàng =====
function GioHang({ b, motCh }) {
  const g = b?.gio_hang || [], a = g.filter((x) => x.ch === 'sale_co_chinh'), t = tong(a, (x) => x.don), ca = n0(a.find((x) => x.loai === 'ca_hai')?.don);
  const th = g.find((x) => x.ch === 'thuong' && x.loai === 'chinh'); if (t < 10) return null;
  const TEN = { sale: 'Chỉ hàng sale', chinh: 'Chỉ hàng chính', ca_hai: 'Cả hai loại' };
  return (
    <Khung gap="hg-don" ten="Khách mua sale có mua thêm hàng chính không" y={ca / t < 0.03 ? `Gần như không: chỉ ${fmt(ca)} trong ${fmt(t)} đơn hàng có cả hai loại, dù cửa hàng vẫn còn hàng chính.` : `${fmt((100 * ca) / t)}% đơn hàng có cả hai loại.`}
      giup="Chỉ tính cửa hàng có bán sale mà vẫn còn từ 20 sản phẩm hàng chính trở lên, tức là khách có cả hai để chọn.">
      <div className="nchg-100" aria-hidden="true">{[['sale', MAU.teal], ['chinh', MAU.tealDam], ['ca_hai', MAU.hong]].map(([k, m]) => { const v = n0(a.find((y) => y.loai === k)?.don); return v > 0 ? <i key={k} style={{ flexGrow: v, background: m }} title={`${TEN[k]}: ${v} đơn`} /> : null; })}</div>
      <table className="nchg-bang"><thead><tr><th className="tr">Đơn hàng</th><th>Số đơn</th><th>Tỷ lệ</th><th className="ph">Giá trị mỗi đơn</th><th className="an-nho">Sản phẩm mỗi đơn</th></tr></thead>
        <tbody>{['sale', 'chinh', 'ca_hai'].map((k) => { const x = a.find((y) => y.loai === k); return <tr key={k}><td className="tr"><i className="nchg-o" style={{ background: { sale: MAU.teal, chinh: MAU.tealDam, ca_hai: MAU.hong }[k] }} />{TEN[k]}</td><td>{fmt(n0(x?.don))}</td><td>{fmt((100 * n0(x?.don)) / t, 1)}%</td><td className="ph">{x ? k1(x.gtd) : '—'}</td><td className="an-nho">{x ? fmt(x.spd, 2) : '—'}</td></tr>; })}
          {th && <tr className="phu"><td className="tr">{motCh ? 'Trước khi bán sale' : 'Cửa hàng không bán sale'}</td><td>{fmt(th.don)}</td><td>—</td><td className="ph">{k1(th.gtd)}</td><td className="an-nho">{fmt(th.spd, 2)}</td></tr>}</tbody></table>
    </Khung>);
}

// ===== 3A. Chuyển hàng =====
const NGUON = { nam_lai: 'đã chuyển hẳn sang bán sale', khong_ban: '28 ngày chưa bán được', du: 'còn đủ bán trên 60 ngày' };
function ChuyenHang({ b, mo, moCh, ma }) {
  const toi = useHep() ? 4 : 8, [het, setHet] = useState(false), ds = b.luan_chuyen || [], hien = het ? ds : ds.slice(0, toi); if (!ds.length) return null;
  const T = tong(ds, (x) => x.dt_them), nl = ds.filter((x) => x.nguon === 'nam_lai').length, di = ma ? ds.filter((x) => x.tu === ma).length : 0;
  return (
    <Khung ten={<>Nên chuyển hàng từ đâu sang đâu<Chac loai="uoc_tinh" /></>} y={`${ds.length} lượt chuyển hàng có thể bán thêm khoảng ${tr(T)} triệu trong 28 ngày${ma ? (di ? `; ${di} lượt là hàng từ đây sang nơi đang hết` : '') : `; ${nl} lượt lấy hàng chính ở cửa hàng đã chuyển hẳn sang bán sale`}.`}
      giup="Nơi nhận: mã đang hết đúng size mà cửa hàng vẫn bán đều, hoặc mã bán tốt ở từ 4 cửa hàng cùng loại nhưng nơi này không có hàng. Nơi chuyển: chỉ lấy từ cửa hàng đã chuyển hẳn sang bán sale, chọn nơi gần nhất còn dư; cửa hàng vừa bán hàng chính vừa bán sale được giữ nguyên hàng. Bán thêm tính theo số nhỏ hơn giữa lượng cần trong 28 ngày và số đang dư, nhân với giá bán trung bình.">
      <div className="nchg-ds">
        <div className="nchg-lc dau"><span>Sản phẩm</span><span>Từ cửa hàng</span><span /><span>Đến cửa hàng</span><span className="nchg-cot">Bán thêm</span></div>
        {hien.map((x) => (
          <div className="nchg-lc" key={x.mm + x.size + x.den}>
            <button type="button" className="nchg-lc-sp" onClick={() => mo(x.mm)}><Hinh src={x.hinh} ten={x.ten} co={40} /><span className="nchg-ten"><b>{x.mm}{x.size ? ` · ${x.size}` : ''}</b><small>{mauDong(x)}{x.cs === 'S' ? ' · hàng sale' : ''}</small></span></button>
            <span className="nchg-ten"><button type="button" className="nchg-ch" onClick={() => moCh(x.tu)}>{tenGon(x.tu_ten)}</button><small>{kvCh(x.tu) ? kvCh(x.tu) + ' · ' : ''}dư {fmt(x.du)} · {NGUON[x.nguon]}</small></span>
            <span className="nchg-mui"><svg viewBox="0 0 24 12" aria-hidden="true"><path d="M1 6h20M17 2l4 4-4 4" /></svg><small>{x.km != null ? fmt(x.km, 1) + ' km' : ''}</small></span>
            <span className="nchg-ten"><button type="button" className="nchg-ch" onClick={() => moCh(x.den)}>{tenGon(x.den_ten)}</button><small>{x.can === 'het' ? `đang hết · cần ${fmt(Math.ceil(x.them_28))} cái / 28 ngày` : `chưa có hàng · ${fmt(x.so_ch_ban)} nơi khác bán tốt`}</small></span>
            <span className="nchg-cot"><b>{tienNgan(x.dt_them)}</b></span>
          </div>))}
      </div>
      {ds.length > toi && <button type="button" className="nchg-them" onClick={() => setHet((x) => !x)}>{het ? 'Thu gọn' : `Xem đủ ${ds.length} lượt`}</button>}
    </Khung>);
}

// ===== 3B. Hết hàng · 3C. Hàng chính nằm lại =====
function HetHang({ b, dtNgay, mo, moCh, motCh }) {
  const [xem, setXem] = useState('ma'), h = b.het_hang || {}, chuaCa = h.ghi_chu?.includes('cho cả ngày');
  if (h.mat == null && h.ghi_chu) return <Khung ten="Hết hàng làm mất bao nhiêu doanh thu"><p className="nchg-ghi">{h.ghi_chu}</p></Khung>;
  if (!n0(h.mat)) return null;
  const ds = xem === 'ma' || motCh ? (h.theo_ma || []).slice(0, 6).map((x) => ({ k: x.mm, ten: x.mm, phu: [x.size && 'size ' + x.size, !motCh && `${x.so_ch} cửa hàng`, x.so_ch_nay > 0 && (motCh ? 'đang hết' : `${x.so_ch_nay} cửa hàng đang hết`)].filter(Boolean).join(' · ') || mauDong(x), v: x.mat, bam: () => mo(x.mm) }))
    : (h.theo_ch || []).slice(0, 6).map((x) => ({ k: x.ma, ten: tenGon(x.ten), phu: `${x.so_ma} mã`, v: x.mat, bam: () => moCh(x.ma) }));
  const m = Math.max(...ds.map((x) => x.v));
  return (
    <Khung ten={<>Hết hàng làm mất bao nhiêu doanh thu<Chac loai="uoc_tinh" /></>} phai={!motCh && <Nhom nhan="Xem theo" v={xem} chon={setXem} ds={[['ma', 'Theo mã'], ['ch', 'Theo cửa hàng']]} />}
      y={`Khoảng ${tienChu(h.mat_ngay)}${h.n_ngay === 1 ? '' : ' mỗi ngày'}${dtNgay > 0 && !chuaCa ? `, bằng ${fmt((100 * h.mat_ngay) / dtNgay, 1)}% doanh thu cửa hàng` : ''}${n0(h.dang_het) > 0 ? `; ${fmt(h.dang_het)} mã, size vẫn đang hết` : ''}.`}
      giup="Chỉ tính mã đã bán ít nhất 2 cái trong 2 ngày khác nhau của 28 ngày qua tại đúng cửa hàng, đúng size. Doanh thu mất bằng số ngày hết hàng nhân sức bán những ngày còn hàng nhân giá bán trung bình. Khách có thể đã chọn mã khác nên số thật có thể thấp hơn.">
      <div className="nchg-tr-ds">{ds.map((x) => <button type="button" key={x.k} onClick={x.bam}><span className="nchg-ten"><b>{x.ten}</b><small>{x.phu}</small></span><span className="nchg-tr"><i style={{ width: (100 * x.v) / m + '%' }} /></span><b>{tienNgan(x.v)}</b></button>)}</div>
      {h.ghi_chu && <p className="nchg-ghi">{h.ghi_chu}</p>}
      {!motCh && n0(b.chinh_ch_cs?.so_ch) > 0 && <p className="nchg-ghi">Đây là mức thận trọng: chưa tính hàng chính bị hết ở {fmt(b.chinh_ch_cs.so_ch)} cửa hàng vừa bán hàng chính vừa bán sale.</p>}
    </Khung>);
}
function NamLai({ b, moCh, motCh }) {
  const k = b.chinh_nam_lai || {}, cs = b.chinh_ch_cs || {}, ds = (k.ch || []).slice(0, 8); if (n0(k.sl) < 20 || motCh) return null;
  const m = Math.max(...ds.map((x) => x.gt)), nd = n0(k.sl7) > 0 ? k.sl / (k.sl7 / 7) : null;
  return (
    <Khung gap="hg-ton" ten="Hàng chính còn tồn ở cửa hàng đã chuyển hẳn sang bán sale"
      y={`${fmt(k.sl)} sản phẩm, giá niêm yết ${fmt(k.gt / 1e9, 2)} tỷ; 7 ngày qua chỉ bán ${fmt(k.sl7)} sản phẩm${nd ? `, cứ bán như vậy phải ${nd > 365 ? 'hơn một năm' : fmt(nd) + ' ngày'} mới hết` : ''}.`} giup="Tồn hiện tại của hàng chính tại cửa hàng đã chuyển hẳn sang bán sale, tính theo giá niêm yết. Đây là hàng có thể chuyển cho nơi đang hết.">
      {<div className="nchg-tr-ds">{ds.map((x) => <button type="button" key={x.ma} onClick={() => moCh(x.ma)}><span className="nchg-ten"><b>{tenGon(x.ten)}</b><small>{fmt(x.sl)} cái · 7 ngày bán {fmt(x.sl7)}</small></span><span className="nchg-tr"><i className="vang" style={{ width: (100 * x.gt) / m + '%' }} /></span><b>{x.gt >= 1e9 ? fmt(x.gt / 1e9, 2) + ' tỷ' : tr(x.gt, 0) + ' tr'}</b></button>)}</div>}
      {n0(cs.sl) > 0 && <p className="nchg-ghi">Không tính {fmt(cs.sl)} sản phẩm ở {fmt(cs.so_ch)} cửa hàng vừa bán hàng chính vừa bán sale (giá niêm yết {fmt(cs.gt / 1e9, 2)} tỷ, 7 ngày qua bán {fmt(cs.sl7)} sản phẩm), vì những cửa hàng này vẫn bán hàng chính.</p>}
    </Khung>);
}

// ===== 3D. Màu, size lệch tồn =====
function MauSize({ b }) {
  const [xem, setXem] = useState('BH');
  const mau = (ng) => (b.mau || []).filter((x) => x.ng === ng && x.k !== '?').slice(0, 9), ds = xem === 'size' ? b.size || [] : mau(xem);
  const co = [['BH', 'Màu mũ bảo hiểm'], ['NV', 'Màu nón vải'], ['size', 'Size mũ']].filter(([k]) => (k === 'size' ? (b.size || []).length : mau(k).length)); if (!co.length) return null;
  const m = Math.max(8, ...ds.map((x) => Math.abs(x.lech))) * 1.05, thieu = [...ds].sort((x, y) => y.lech - x.lech)[0], du = [...ds].sort((x, y) => x.lech - y.lech)[0], ten = (x) => (xem === 'size' ? 'size ' + x.k : 'màu ' + x.ten.toLowerCase());
  return (
    <Khung gap="hg-mau" ten="Màu và size: bán nhiều hay tồn nhiều" phai={<Nhom nhan="Xem" v={xem} chon={setXem} ds={co} />}
      y={thieu && thieu.lech >= 3 ? `${hoa(ten(thieu))} bán nhiều nhưng tồn ít: ${fmt(thieu.ban_pt)}% số bán ra, chỉ ${fmt(thieu.ton_pt)}% số đang tồn${du.lech <= -3 ? `; ${ten(du)} thì tồn nhiều hơn sức bán` : ''}.` : 'Tồn đang khớp với sức bán, không thừa thiếu đáng kể.'}
      giup="So phần của mỗi màu trong số bán 28 ngày với phần của màu đó trong số đang tồn. Sang phải là bán nhiều hơn tồn (thiếu), sang trái là tồn nhiều hơn bán (dư).">
      <table className="nchg-bang nho"><thead><tr><th className="tr">{xem === 'size' ? 'Size' : 'Màu'}</th><th>Bán</th><th>Tồn</th><th className="rong"><span className="nchg-hai"><i>Dư</i><i>Thiếu</i></span></th></tr></thead>
        <tbody>{ds.map((x) => <tr key={x.k}><td className="tr">{xem !== 'size' && <i className="nchg-o tron" style={{ background: x.hex || '#C9D0D8' }} />}{xem === 'size' ? x.k : x.ten}</td><td>{fmt(x.ban_pt, 1)}%</td><td>{fmt(x.ton_pt, 1)}%</td><td className="rong"><Thanh v={x.lech} max={m} trung={x.lech >= 3 ? 'thieu' : 'xam'} chu={dau(x.lech, fmt(Math.abs(x.lech), 1))} /></td></tr>)}</tbody></table>
    </Khung>);
}

// ===== Trang =====
export default function HangHoaNc({ ctx }) {
  const [ma, setMa] = useNho('hg|ma|' + ctx.kv, ''), [muc, setMuc] = useNho('hg|muc', 'ban'), [sp, setSp] = useState(''), [thu, setThu] = useState(0);
  const q = (p) => ({ p_token: ctx.user.token, p_kv: ctx.kv, p_tu: ctx.tu, p_den: ctx.den, p_ma: ma || null, p_phan: p }), kh = [ctx.kv, ctx.tu, ctx.den, ma, ctx.lan, thu].join('|');
  const A = useTaiPt(true, 'fn_nc_hg', q('a'), 'a' + kh), B = useTaiPt(true, 'fn_nc_hg', q('b'), 'b' + kh), C = useTaiPt(true, 'fn_nc_hg', q('c'), 'c' + kh);
  const a = A.d, b = B.d, c = C.d, motCh = !!ma;
  const dtNgay = a ? a.tong.dt / a.n : 0, sale = a ? tong(a.o.filter((o) => o.k.endsWith('_s')), (o) => o.dt) : 0;
  const on = a?.chinh_vi_sao?.find((x) => x.k === 'on'), pOn = on ? tyLe(on.chinh, on.chinh_moc) : null;
  const lDiem = a && n0(a.tong.dt_moc) > 0 ? dtNgay - a.tong.dt_moc + n0(a.doi?.dt) / a.n - n0(a.doi?.dt_moc) : null;
  const han = c?.sale_tac_dong?.nhom?.han, vua = c?.sale_tac_dong?.nhom?.ch_cs, roi = c?.sale_tac_dong?.nhom?.doi_roi, cua = c?.sale_tac_dong?.ch?.[0], dot = c?.doi_tac_dong?.dot?.[0];
  const cau2 = motCh
    ? (cua ? `Bán sale từ ${ddmm(cua.tu)}: cửa hàng ${tr(cua.truoc)} → ${tr(cua.sau)} triệu mỗi ngày${n0(cua.doi_truoc) > 0 ? `; trước đó đội sale bán ${tr(cua.doi_truoc)} triệu` : ''}.` : dot ? `Đội sale tới từ ${ddmm(dot.tu)}, bán ${tr(dot.doi_ngay)} triệu mỗi ngày.` : 'Cửa hàng không bán sale và không có đội sale mới trong 60 ngày qua.')
    : [[han && `${han.so_ch} cửa hàng chuyển hẳn sang bán sale ${han.rong >= 0 ? 'bán thêm' : 'bán ít đi'} ${tr(Math.abs(han.rong))} triệu mỗi ngày`, vua && `${vua.so_ch} cửa hàng vừa bán hàng chính vừa bán sale ${vua.rong >= 0 ? 'bán thêm' : 'bán ít đi'} ${tr(Math.abs(vua.rong))} triệu`].filter(Boolean).join(', ') + (han || vua ? '.' : ''), roi && roi.diem_sau < roi.diem_truoc && `${roi.so_ch} cửa hàng có đội sale rời đi bán ít đi ${tr(roi.diem_truoc - roi.diem_sau)} triệu.`].filter(Boolean).join(' ') || 'Chưa có cửa hàng nào bán sale.';
  // nhật ký hết hàng ghi lúc 8 giờ sáng hôm sau: máy chủ tạm tính theo tồn hiện tại (ghi_chu); ngày cũ không có nhật ký thì mat = null, KHÔNG ghi "mất 0 đồng"
  const coHet = n0(b?.het_hang?.mat_ngay) > 0, tamTinh = b?.het_hang?.ghi_chu?.includes('tạm tính');
  const MUC = [
    ['ban', 'Đang bán gì', a && (sale > 0 ? fmt((100 * sale) / a.tong.dt) + '%' : tienNgan(a.tong.dt)), a && sale <= 0 ? 'doanh thu, toàn bộ là hàng chính' : 'doanh thu cửa hàng là hàng sale', a && (pOn != null && !motCh ? `${on.so_ch} cửa hàng chỉ bán hàng chính ${pOn >= 0 ? 'tăng' : 'giảm'} ${fmt(Math.abs(pOn), 1)}%.` : `Bán ra ${fmt(a.tong.so_ma)} mã, giá trung bình ${nghin(a.tong.gia)}.`), A],
    ['sale', 'Sale và đội sale', a && (lDiem != null ? trNgay(lDiem) : '—'), (ctx.motNgay ? '' : 'mỗi ngày, ') + 'gồm cả đội sale', c && cau2, C],
    ['ton', 'Thiếu và thừa hàng', b && (coHet ? tienNgan(b.het_hang.mat_ngay) : `${fmt((b.luan_chuyen || []).length)} lượt`), coHet ? 'mất' + (ctx.motNgay ? '' : ' mỗi ngày') + (tamTinh ? ' do hết hàng, tạm tính' : ' do hết hàng, ước tính') : 'nên chuyển hàng giữa các cửa hàng', b && (n0(b.chinh_nam_lai?.sl) >= 20 ? motCh ? `Còn tồn ${fmt(b.chinh_nam_lai.sl)} sản phẩm hàng chính, giá niêm yết ${fmt(b.chinh_nam_lai.gt / 1e9, 2)} tỷ.` : `Còn ${fmt(b.chinh_nam_lai.sl)} sản phẩm hàng chính tồn ở cửa hàng đã chuyển hẳn sang bán sale.` : n0(b.het_hang?.dang_het) > 0 ? `${fmt(b.het_hang.dang_het)} mã đang hết tại cửa hàng.` : b.het_hang?.mat === 0 ? 'Không có mã bán đều nào bị hết hàng.' : b.het_hang?.ghi_chu || 'Chưa có số liệu hết hàng của kỳ này.'), B]];
  const mo = setSp, moCh = (m) => ctx.moCh(m);
  const trong = (r, f) => (r.loi ? <Loi chu={r.loi} thuLai={() => setThu((x) => x + 1)} /> : !r.d ? <KhungCho ten="Đang tải hàng hóa" so={2} /> : <div className={'nc-trang' + (r.dang ? ' nchg-mo' : '')}>{f(r.d)}</div>);
  return (
    <div className="nc-trang nchg">
      <div className="nchg-dau">
        <Sel value={ma} onChange={setMa} timKiem options={[{ value: '', label: ctx.laTat ? 'Toàn hệ thống' : 'Cả khu vực ' + ctx.tenKv, sub: `${fmt(ctx.dsChTat.length)} cửa hàng` }, ...ctx.dsChTat.map((x) => ({ value: x.ma, label: tenGon(x.ten), sub: maCh(x.ma) }))]} />
        <p>{a ? `So với ${a.moc.ten}${a.moc.uoc_tinh ? ' (ước tính)' : ''}` : ''}{a?.che_do === 'sale' ? ' · cửa hàng có bán sale' : a?.che_do === 'doi' ? ' · có đội sale đứng trong thời gian so sánh' : ''}</p>
        {ma && <button type="button" className="nchg-them" onClick={() => moCh(ma)}>Mở hồ sơ cửa hàng</button>}
      </div>
      <nav className={'nchg-muc' + (A.dang || B.dang || C.dang ? ' nchg-mo' : '')} aria-label="Mục phân tích hàng hóa">
        {MUC.map(([k, ten, so, dv, cau, r]) => (
          <button key={k} type="button" className={muc === k ? 'on' : ''} aria-pressed={muc === k} onClick={() => setMuc(k)}>
            <span>{ten}</span><b>{so || '…'} <i>{dv}</i></b><small>{r.loi ? 'Không tải được phần này.' : cau || 'Đang tính…'}</small>
          </button>))}
      </nav>
      {muc === 'ban' && trong(A, (d) => <><CoCau d={d} /><BanChay d={d} mo={mo} /><TangGiam d={d} mo={mo} moCh={moCh} /><div className="nc-2"><KhoangGia d={d} />{b ? <TheoGio b={b} n={d.n} /> : B.loi ? <Loi chu={B.loi} /> : <Dang />}</div></>)}
      {muc === 'sale' && trong(C, (d) => <>{!motCh && <SaleTacDong c={d} />}<SaleCuaHang c={d} moCh={moCh} motCh={motCh} /><div className="nc-2"><DoiToi c={d} moCh={moCh} motCh={motCh} />{b ? <GioHang b={b} motCh={motCh} /> : B.loi ? <Loi chu={B.loi} /> : <Dang />}</div>
        {motCh && !cua && !dot && <p className="nchg-khong khung">{cau2}</p>}</>)}
      {muc === 'ton' && trong(B, (d) => <><ChuyenHang b={d} mo={mo} moCh={moCh} ma={ma} /><div className="nc-2"><HetHang b={d} dtNgay={dtNgay} mo={mo} moCh={moCh} motCh={motCh} /><NamLai b={d} moCh={moCh} motCh={motCh} />{motCh && <MauSize b={d} />}</div>{!motCh && <MauSize b={d} />}</>)}
      {sp && <NganKeoSP ctx={ctx} mm={sp} ma={ma} dong={() => setSp('')} doiMa={setSp} />}
    </div>);
}
