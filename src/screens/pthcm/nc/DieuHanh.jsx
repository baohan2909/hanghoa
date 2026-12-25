// NEW - 3.243.0: TRANG ĐIỀU HÀNH — bản tin một trang của khu vực (nguồn: fn_nc_dh, xem hợp đồng 5.1)
// NEW - SQL 444: xem Toàn hệ thống có thêm khối so sánh 5 khu vực ngay sau phần đầu, bấm một dòng thì chuyển sang khu vực đó.
// Thứ tự đọc: kết luận + con số của kỳ → vì sao + việc cần để ý → ba nhóm cửa hàng (trục cân) → cửa hàng nào hiệu quả → giờ công đặt đúng giờ chưa → hàng bán.
import { useMemo, useState } from 'react';
import { useTaiPt, useNho, useHep, fmt, n0, ddmm, trieu, KV_MAU } from '../chung.js';
import { Khung, Nhom, Lech, TroGiup, Dang, Loi, XEP, CoCau4, MucLuc } from './bo.jsx';
import { tenGon, nghin, nghinChu, dau, trTien, trChu, tenSo, lechPt, chuPt, cungGio, quyMoc, hinhXep, MAU_XEP, Mui, DauDoi, CHE_DO, cheDo, gonLy, dtDiem, dtCa, gioCa, laTT, coHai, gioThua, chuaKem, DauTT, KvO } from './ncdh_chung.jsx';
import { BdKy, CauLech, MaTran, NhipGio, VUNG, vungCua } from './ncdh_bd.jsx';
import { Hinh, NganKeoSP, mauDong } from './HgSanPham.jsx';
import './ncdh.css';

const MOC_PHU = [['truoc', 'Hôm trước'], ['tb7', 'Trung bình 7 ngày trước'], ['t11', 'Trung bình tháng 11'], ['tu_sale', 'Trung bình từ 08/12']];
const HinhXep = ({ xep, co = 12 }) => <svg className="ncdh-hx" width={co} height={co} viewBox="0 0 12 12" aria-hidden="true"><path d={hinhXep(xep, 6, 6, 5)} fill={MAU_XEP[xep]} /></svg>;

export default function DieuHanh({ ctx }) {
  const { user, kv, tu, den, lan } = ctx;
  const [thu, setThu] = useState(0);
  const { d, loi, dang } = useTaiPt(true, 'fn_nc_dh', { p_token: user.token, p_kv: kv, p_tu: tu, p_den: den }, [kv, tu, den, lan, thu].join('|'));
  if (loi) return <div className="nc-trang"><Loi chu={loi} thuLai={() => setThu((x) => x + 1)} /></div>;
  if (!d) return <Cho />;
  if (!d.ch?.length || !d.tb) return <div className="nc-trang"><Dang chu="Chưa có số liệu trong kỳ này. Chọn một ngày khác ở thanh thời gian." /></div>;
  const cg = cungGio(d);
  // chưa có mốc (ngày quá xa) hoặc đầu giờ sáng chưa bán được bao nhiêu: bỏ mọi khối so sánh thay vì vẽ chênh lệch sai
  const th = (d.tin_hieu || []).filter((t) => t.k !== 'tiktok');   // TikTok có báo cáo riêng: trang này chỉ nhắc khi xét giờ công
  const coMoc = !!d.moc?.cung_thu && !(cg?.mot && !(cg.phan > 0.03)), coBan = n0(dtDiem(d.tb)) > 0, coKv = ctx.laTat && d.kv5?.length > 0 && n0(d.tb.dt) > 0;
  return (
    <div className={'nc-trang ncdh' + (dang ? ' ncdh-mo' : '')} aria-busy={dang}>
      <MucLuc ds={[['dh-tq', 'Tổng quan'], coKv && ['dh-kv', '5 khu vực'], coMoc && ['dh-vs', 'Vì sao tăng giảm'], coMoc && ['dh-ch', 'Cửa hàng tăng, giảm'], coMoc && ['dh-hs', 'Giờ công hiệu quả'], coBan && ['dh-gio', 'Người theo giờ'], coBan && ['dh-hang', 'Hàng bán']].filter(Boolean)} />
      <DauTrang d={d} ctx={ctx} cg={cg} />
      {coKv && <NamKhuVuc d={d} ctx={ctx} cg={cg} />}
      {coMoc ? <div id="dh-vs" data-muc className={'ncdh-hai' + (th.length < 3 ? ' doc' : '')}><ViSao d={d} ctx={ctx} cg={cg} /><TinHieu ds={th} d={d} ctx={ctx} /></div> : th.length > 0 && <TinHieu ds={th} d={d} ctx={ctx} />}
      {coMoc && <TrucCan d={d} ctx={ctx} cg={cg} />}
      {coMoc && <TangHieuSuat d={d} ctx={ctx} cg={cg} />}
      {coBan && <GioCong d={d} ctx={ctx} />}
      {coBan && <HangKhach d={d} ctx={ctx} />}
      {d.so_lieu?.length > 0 && <GhiChu ds={d.so_lieu} />}
    </div>);
}

// trạng thái tải lần đầu: giữ đúng khung của trang để nội dung không nhảy khi số về
const Cho = () => (
  <div className="nc-trang ncdh" role="status" aria-label="Đang tải số liệu">
    <section className="nc-khung nc-cho cao"><i style={{ width: '38%' }} /><i className="to" style={{ width: '72%' }} /><i className="hinh" /></section>
    <div className="ncdh-hai"><section className="nc-khung nc-cho"><i style={{ width: '30%' }} /><i className="hinh" /></section><section className="nc-khung nc-cho"><i style={{ width: '50%' }} /><i className="hinh" /></section></div>
  </div>);

/* ================= 1. ĐẦU TRANG ================= */
function DauTrang({ d, ctx, cg }) {
  const [mp0, setMp] = useNho('dh|moc|' + (d.mot_ngay ? 1 : 2), d.mot_ngay ? 'truoc' : 't11');
  const { tb, moc, boi_canh: bc = {} } = d, m = moc?.cung_thu, mp = moc?.[mp0] ? mp0 : MOC_PHU.find(([k]) => moc?.[k])?.[0], p = moc?.[mp], som = cg?.mot && !(cg.phan > 0.03);
  const ten = (k) => (k === 'truoc' && !d.mot_ngay ? 'Kỳ trước' : MOC_PHU.find((x) => x[0] === k)[1]);
  const tt = bc.thoi_tiet, sale = bc.sale;
  const kl = d.ket_luan || '';   // câu kết luận chỉ có MỘT nguồn: máy chủ (dùng chung với báo cáo AI và PDF)
  const lon = tb.dt >= 1e9 ? [fmt(tb.dt / 1e9, 2), 'tỷ'] : [n0(tb.dt) > 0 ? trieu(tb.dt) : '0', 'triệu'];
  return (
    <section className="nc-khung ncdh-dau" id="dh-tq">
      <div className="ncdh-dau-chu">
        <div className="ncdh-boi">
          {!d.mot_ngay && <b>Trung bình {fmt(d.n)} ngày</b>}
          {(bc.su_kien || []).slice(0, 2).map((s) => <span key={s.ten}>{s.ten}{s.den && s.den !== s.tu ? ` (đến ${ddmm(s.den)})` : ''}</span>)}
          {tt?.mo_ta && <span>{tt.mo_ta}</span>}
          {n0(sale?.so_ch) > 0 && <span>{fmt(sale.so_ch)} trong {fmt(sale.so_ch_kv)} cửa hàng đang bán sale</span>}
        </div>
        {kl && <h2 className={'ncdh-ketluan' + (kl.length > 150 ? ' dai' : '')}>{kl}</h2>}
        {d.tam_tinh && <TamTinh d={d} cg={cg} />}
        {som && <button type="button" className="ncdh-them" onClick={() => ctx.datNgay(ctx.homQua)}>Xem ngày hôm qua<Mui /></button>}
      </div>
      <div className="ncdh-so">
        <span className="ncdh-so-ten">Doanh thu cửa hàng{d.mot_ngay ? '' : ', trung bình ngày'}
          <TroGiup chu={"Mũ bảo hiểm và nón vải do nhân viên cửa hàng bán, tính theo thành tiền. Không gồm túi, bao bì, phụ kiện, phần đội sale bán tại cửa hàng (nêu riêng bên dưới) và TikTok của cửa hàng. " + (d.mot_ngay ? 'Đường nét đứt màu vàng là trung bình 4 tuần cùng thứ; bốn vòng tròn là bốn ngày được dùng để tính.' : 'Đường nét đứt màu vàng là trung bình 4 kỳ liền trước, mỗi kỳ dài bằng kỳ đang xem.')} /></span>
        <b className="ncdh-so-lon">{lon[0]}<i>{lon[1]}</i></b>
        {!d.mot_ngay && <span className="ncdh-so-phu">Cả kỳ {trTien(d.tong.dt)}</span>}
        {cg?.mot ? (cg.lech != null && <div className="ncdh-sm chinh"><i /><Lech a={cg.dt} b={cg.moc} /><span>so với trung bình 4 tuần cùng thứ, tính tới cùng giờ ({trTien(cg.moc)})</span></div>)
          : <>
            {m && <div className="ncdh-sm chinh"><i /><Lech a={tb.dt} b={quyMoc(m.dt, cg)} /><span>so với {tenSo(d)}, {trTien(quyMoc(m.dt, cg))}</span></div>}
          </>}
        {!som && <Can d={d} cg={cg} />}
        <table className="ncdh-sk3"><tbody>
          {[['Số đơn', fmt(tb.don), tb.don, m?.don], ['Số sản phẩm', fmt(tb.sl), tb.sl, m?.sl], ['Giá trị mỗi đơn', nghin(tb.gtd), tb.gtd, m?.gtd]].map(([t, so, a, b]) => <tr key={t}><td>{t}</td><td>{so}</td><td>{a == null || som ? null : <Lech a={a} b={t === 'Giá trị mỗi đơn' ? b : quyMoc(b, cg)} />}</td></tr>)}
        </tbody></table>
        {!cg?.mot && p && (
          <div className="ncdh-ssm" role="group" aria-label="So với các kỳ khác, bấm một dòng để vẽ lên biểu đồ">
            {MOC_PHU.filter(([k]) => moc?.[k] && !(k === 'tb7' && moc.truoc && moc.tb7.tu === moc.truoc.tu && moc.tb7.den === moc.truoc.den)).map(([k]) => (
              <button type="button" key={k} aria-pressed={mp === k} className={mp === k ? 'on' : ''} title="Vẽ mức này lên biểu đồ" onClick={() => setMp(k)}><i /><span>{ten(k)}</span><b>{trieu(quyMoc(moc[k].dt, cg))}</b><Lech a={tb.dt} b={quyMoc(moc[k].dt, cg)} /></button>))}
          </div>)}
      </div>
      <BdKy ds={d.ngay || []} tu={d.tu} den={d.den} muc={tb.dt} chinh={m} phu={cg?.mot ? null : p} tamTinh={d.tam_tinh} bam={ctx.datNgay} />
    </section>);
}
// Cân ba dòng: cửa hàng + đội sale = tổng, đặt cạnh giờ công. Đây là chỗ thấy ngay cửa hàng tăng có bù được phần đội hụt hay không.
function Can({ d, cg }) {
  const t = d.tb, m = d.moc?.cung_thu; if (!m) return null;
  const q = (v) => n0(quyMoc(v, cg)), coDoi = n0(t.dt_doi) > 0 || n0(m.dt_doi) > 0;
  const ds = coDoi ? [['Cửa hàng', t.dt, m.dt], ['Đội sale tại cửa hàng', t.dt_doi, m.dt_doi], ['Tổng cửa hàng và đội sale', dtDiem(t), dtDiem(m)]].map(([ten, a, b]) => ({ ten, a: n0(a), v: n0(a) - q(b), pt: lechPt(a, q(b)) })) : [];
  const mx = Math.max(1, ...ds.map((x) => Math.abs(n0(x.v))));
  return (
    <div className="ncdh-canb">
      {ds.map((x, i) => { const nho = Math.abs(x.pt ?? 0) < 2; return (
        <div key={x.ten} className={i === 2 ? 'tong' : ''}><span className={'n' + i}>{x.ten}</span><b>{trieu(x.a)}</b>
          <i className="ncdh-tv"><i className={'th ' + (nho ? 'xam' : x.v >= 0 ? 'tang' : 'giam')} style={{ [x.v >= 0 ? 'left' : 'right']: '50%', width: Math.max(1, (Math.abs(x.v) / mx) * 50) + '%' }} /><em className={x.v >= 0 ? 'p' : 't'}>{dau(x.v, trieu)}</em></i></div>); })}
      {!cg?.mot && n0(t.gio) > 0 && <div className="gio"><span title={d.tong?.gio_so_bo ? 'Ngày chưa qua nửa đêm nên giờ công còn thiếu; số cuối cùng thường cao hơn 2–7%.' : undefined}>Giờ công{d.tong?.gio_so_bo ? ', còn sơ bộ' : ''}</span><b>{fmt(t.gio)}</b><span className="l"><Lech a={t.gio} b={m.gio} nguoc /><em>{n0(m.gio) > 0 ? `trung bình ${fmt(m.gio)}` : ''}</em></span></div>}
      {/* TikTok chỉ có mặt ở đúng một dòng này, để xét giờ công */}
      {!cg?.mot && n0(t.gio) > 0 && n0(t.dt_gio) > 0 && <div className="mgc"><span>Mỗi giờ công</span><b>{nghin(t.dt_gio)}</b>{coHai(t) ? <span className="c">cả TikTok {nghin(gioCa(t))}<TroGiup chu={`Nhân viên phát trực tiếp chấm công tại cửa hàng, nên khi xét giờ công cần xem thêm ${trChu(t.dt_onl)} TikTok của cửa hàng${d.mot_ngay ? '' : ' mỗi ngày'}. Số này không nằm trong doanh thu cửa hàng và có báo cáo riêng.`} /></span> : <span />}</div>}
    </div>);
}
function TamTinh({ d, cg }) {
  const gio = d.cap_nhat ? 'đến ' + String(d.cap_nhat).slice(11, 16).replace(':', ' giờ ') : '';
  if (!cg) return <p className="ncdh-tam">Kỳ này gồm cả hôm nay, số liệu mới {gio || 'có một phần'}; trung bình ngày sẽ còn tăng.</p>;
  if (!cg.mot) return <p className="ncdh-tam">Kỳ này gồm cả hôm nay, số liệu mới {gio || 'có một phần'}. Khi so sánh, trung bình các ngày trước cũng chỉ tính tới cùng giờ.</p>;
  if (!(cg.phan > 0.03)) return gio ? <p className="ncdh-tam">Số liệu {gio}.</p> : null;
  return <p className="ncdh-tam"><b>Tạm tính {gio}.</b>{cg.uoc ? ` Nếu tiếp tục bán như hiện tại, doanh thu cả ngày ước khoảng ${trChu(cg.uoc)}.` : ' Còn sớm để ước doanh thu cả ngày.'} Các so sánh bên dưới đều tính tới cùng giờ.</p>;
}

/* ================= 1b. NĂM KHU VỰC (chỉ khi xem Toàn hệ thống) ================= */
// Doanh thu bán tại cửa hàng; giờ công và doanh thu mỗi giờ công chỉ của nhân viên cửa hàng, cùng cách tính với bản In doanh thu.
function NamKhuVuc({ d, ctx, cg }) {
  const t11 = d.kv5.every((k) => n0(k.dt_t11) > 0), mk = t11 ? 'dt_t11' : 'dt_moc', tenM = t11 ? 'trung bình tháng 11' : tenSo(d), ngay = d.mot_ngay ? '' : ' mỗi ngày';
  const S = (f) => d.kv5.reduce((s, k) => s + n0(f(k)), 0), T = S((k) => k.dt) || 1, gio = S((k) => k.gio), coGio = gio > 0 && !cg?.mot;   // ngày đang chạy: giờ công chưa đủ, chưa chia
  const ds = d.kv5.map((k) => ({ ...k, moc: quyMoc(k[mk], cg), lech: lechPt(k.dt, quyMoc(k[mk], cg)) })).sort((a, b) => b.dt - a.dt);
  const tong = { dt: S((k) => k.dt), moc: quyMoc(S((k) => k[mk]), cg), gio, dt_gio: coGio ? S((k) => n0(k.dt_gio) * n0(k.gio)) / gio : null, gio_t11: S((k) => k.gio_t11), so_ch: S((k) => k.so_ch) };
  tong.dt_gio_t11 = tong.gio_t11 > 0 ? S((k) => n0(k.dt_gio_t11) * n0(k.gio_t11)) / tong.gio_t11 : null;
  const xl = ds.filter((k) => k.lech != null).sort((a, b) => b.lech - a.lech), dau1 = xl[0], cuoi = xl[xl.length - 1], mx = Math.max(1, ...ds.map((k) => k.dt));
  const y = `${ds[0].ten} bán nhiều nhất, ${trChu(ds[0].dt)}${ngay}, chiếm ${fmt((ds[0].dt / T) * 100)}%.` + (dau1 && cuoi && dau1 !== cuoi ? ` So với ${tenM}${cg ? ' tính tới cùng giờ' : ''}, ${dau1.ten} ${dau1.lech >= 0 ? 'tăng nhiều nhất' : 'giảm ít nhất'} (${chuPt(dau1.lech)}), ${cuoi.ten} ${cuoi.lech >= 0 ? 'tăng ít nhất' : 'giảm nhiều nhất'} (${chuPt(cuoi.lech)}).` : '');
  const O = (k, ten) => (
    <>
      <span className="ten">{ten || <><i style={{ background: KV_MAU[k.ma] }} />{k.ten}</>}<small>{fmt(k.so_ch)} cửa hàng{k.bao_dong > 0 ? `, ${fmt(k.bao_dong)} báo động` : ''}</small></span>
      <span className="dt" data-t="Doanh thu"><b>{trTien(k.dt)}</b>{!ten && <i><i style={{ width: (k.dt / mx) * 100 + '%', background: KV_MAU[k.ma] }} /></i>}</span>
      <span className="ss" data-t={t11 ? 'So với tháng 11' : 'So với kỳ trước'}><Lech a={k.dt} b={k.moc} /><small>{trTien(k.moc)}</small></span>
      <span className="gc" data-t="Giờ công"><b>{n0(k.gio) > 0 ? fmt(k.gio) : '—'}</b>{t11 && coGio && n0(k.gio_t11) > 0 ? <small>tháng 11: {fmt(k.gio_t11)}</small> : null}</span>
      <span className="mg" data-t="Mỗi giờ công"><b>{coGio ? nghin(k.dt_gio) : '—'}</b>{t11 && coGio && n0(k.dt_gio_t11) > 0 ? <small>tháng 11: {nghin(k.dt_gio_t11)}</small> : null}</span>
    </>);
  return (
    <Khung id="dh-kv" ten="So sánh 5 khu vực" y={y} lop="ncdh-kv"
      giup={`Doanh thu bán tại cửa hàng, không gồm đội sale và TikTok${d.mot_ngay ? '' : ', trung bình mỗi ngày'}. Giờ công ở bảng này chỉ tính nhân viên cửa hàng, không gồm đội sale, nên nhỏ hơn số giờ công ở phần đầu trang. Doanh thu mỗi giờ công lấy doanh thu bán tại cửa hàng chia cho số giờ công này.${cg?.mot ? ' Ngày chưa hết nên chưa tính doanh thu mỗi giờ công.' : ''} Bấm một khu vực để xem riêng khu vực đó.`}>
      <div className="ncdh-kv5">
        <div className="dau" aria-hidden="true"><span>Khu vực</span><span>Doanh thu cửa hàng{d.mot_ngay ? '' : ' mỗi ngày'}</span><span>So với {t11 ? 'trung bình tháng 11' : tenSo(d, true)}</span><span>Giờ công</span><span>Doanh thu mỗi giờ công</span></div>
        <div className="tong">{O(tong, 'Toàn hệ thống')}</div>
        {ds.map((k) => <button type="button" key={k.ma} onClick={() => ctx.doiKv(k.ma)} title={`Xem riêng ${k.ten}`}>{O(k)}<Mui /></button>)}
      </div>
      <p className="ncdh-kv5-ghi">Giờ công ở bảng này chỉ tính nhân viên cửa hàng, không gồm đội sale. Bấm một khu vực để xem riêng.</p>
    </Khung>);
}

/* ================= 2. VÌ SAO ================= */
const phuYt = (h) => (h.k === 'gio' ? `${fmt(h.tu)} → ${fmt(h.den)} giờ` : h.k === 'don_gio' ? `${fmt(h.tu, 2)} → ${fmt(h.den, 2)} đơn` : h.k === 'don' ? `${fmt(h.tu)} → ${fmt(h.den)} đơn` : `${nghin(h.tu)} → ${nghin(h.den)}`);
const thuong = (s) => (s ? s[0].toLowerCase() + s.slice(1) : ''), Hoa = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');
// mỗi nguyên nhân viết thành một vế câu, nói rõ tăng hay giảm bao nhiêu tiền
const VE = { gio: ['thêm giờ công', 'bớt giờ công'], don: ['bán được nhiều đơn hơn', 'bán được ít đơn hơn'], don_gio: ['mỗi giờ công bán được nhiều đơn hơn', 'mỗi giờ công bán được ít đơn hơn'], gtd: ['giá trị mỗi đơn cao hơn', 'giá trị mỗi đơn thấp hơn'] };
const veYt = (x) => `${(VE[x.k] || [thuong(x.ten), thuong(x.ten)])[x.v >= 0 ? 0 : 1]} làm ${x.v >= 0 ? 'tăng' : 'giảm'} ${trChu(Math.abs(x.v))}`;
const veHang = (x) => `${thuong(x.ten)} ${x.v >= 0 ? 'tăng' : 'giảm'} ${trChu(Math.abs(x.v))}`;
function cauVs(ds, lech, ve) {
  const o = [...ds].sort((a, b) => Math.abs(b.v) - Math.abs(a.v)), p = o.find((x) => x.v > 0), t = o.find((x) => x.v < 0), M = Math.abs(o[0]?.v || 0);
  if (!M) return '';
  if (p && t && Math.min(p.v, -t.v) > M * 0.6) return `${Hoa(ve(p))}, nhưng ${ve(t)}${Math.abs(lech) < M * 0.25 ? '; hai phần gần như bù nhau' : ''}.`;
  const c = lech >= 0 ? p : t, ng = lech >= 0 ? t : p;
  return c ? `Chủ yếu do ${ve(c)}${ng && Math.abs(ng.v) >= Math.abs(lech) * 0.12 ? `; ngược lại, ${ve(ng)}` : ''}.` : '';
}
function ViSao({ d, ctx, cg }) {
  const [x0, setX] = useNho('dh|vs', 'yt');
  const v = d.vi_sao || {}, hs = v.he_so || [], hang = v.hang || [], x = cg?.mot ? 'ch' : hs.length ? x0 : x0 === 'yt' ? 'hang' : x0;
  // ngày đang chạy: chưa thể tách yếu tố (giờ công còn tăng), chỉ so từng cửa hàng tới cùng giờ
  const [tang, giam] = useMemo(() => {
    if (!cg?.mot) return [(v.ch_tang || []).filter((c) => c.v > 0), (v.ch_giam || []).filter((c) => c.v < 0)];
    const a = d.ch.map((c) => ({ ma: c.ma, ten: c.ten, v: c.dt - n0(quyMoc(c.dt_moc, cg)) })).sort((p, q) => q.v - p.v);
    return [a.slice(0, 5).filter((c) => c.v > 0), a.slice(-5).reverse().filter((c) => c.v < 0)];
  }, [d, cg?.phan]);   // eslint-disable-line react-hooks/exhaustive-deps
  const sau = dtDiem(d.tb), truoc = sau - n0(v.lech);
  const y = x === 'yt' ? cauVs(hs, v.lech, veYt) : x === 'hang' ? cauVs(hang, v.lech, veHang)
    : [tang[0] && `${tenGon(tang[0].ten)} tăng nhiều nhất`, giam[0] && `${tenGon(giam[0].ten)} giảm nhiều nhất`].filter(Boolean).join(', ') + '.';
  const mx = Math.max(1, ...[...tang, ...giam].map((c) => Math.abs(c.v)));
  if (v.lech == null && !cg?.mot) return <Khung ten="Vì sao tăng, giảm"><p className="ncdh-trong">Chưa đủ 4 tuần số liệu trước đó để so sánh.</p></Khung>;
  return (
    <Khung ten={cg?.mot ? `Cửa hàng tăng, giảm nhiều nhất, tính tới hết ${cg.h} giờ` : Math.abs(n0(v.lech_pt)) < 2 ? 'Vì sao tổng cửa hàng và đội sale đi ngang' : `Vì sao tổng cửa hàng và đội sale ${v.lech > 0 ? 'tăng' : 'giảm'}`} y={y}
      giup={`So kỳ này với ${tenSo(d)}. Hai cách xem đầu tính trên tổng cửa hàng và đội sale, vì giờ công gồm người của cả hai; các phần cộng lại đúng bằng tổng tăng giảm. Cách xem theo cửa hàng tính trên doanh thu cửa hàng.`}
      phai={!cg?.mot && <Nhom nhan="Cách tách" v={x} chon={setX} ds={[hs.length ? ['yt', hs.length === 3 ? 'Giờ công và đơn' : 'Đơn hàng'] : null, ['hang', 'Nhóm hàng'], ['ch', 'Cửa hàng']].filter(Boolean)} />}>
      {x !== 'ch' ? <CauLech tu={truoc} den={sau} tenTu={Hoa(tenSo(d, true))} tenDen={d.mot_ngay ? 'Ngày này' : 'Kỳ này'}
        buoc={x === 'yt' ? hs.map((h) => ({ k: h.k, ten: h.ten, v: h.v, phu: phuYt(h) })) : hang.map((h) => ({ k: h.k, ten: h.ten, v: h.v, phu: `${trTien(h.dt_moc)} → ${trTien(h.dt)}` }))} />
        : <div className="ncdh-hai-phia">{[...tang, ...[...giam].reverse()].map((c) => (
            <button type="button" key={c.ma} onClick={() => ctx.moCh(c.ma)}><span>{tenGon(c.ten)}<KvO ma={c.ma} /></span><ThanhV v={c.v} max={mx} /></button>))}</div>}
    </Khung>);
}
// thanh lệch hai phía theo TIỀN; nhãn nằm phía đối diện để không đè thanh
const ThanhV = ({ v, max }) => (
  <i className="ncdh-tv"><i className={'th ' + (v >= 0 ? 'tang' : 'giam')} style={{ [v >= 0 ? 'left' : 'right']: '50%', width: Math.max(0.6, (Math.min(Math.abs(v), max) / max) * 50) + '%' }} /><em className={v >= 0 ? 'p' : 't'}>{dau(v, trieu)}</em></i>);

/* ================= 6. TÍN HIỆU (đặt cạnh Vì sao để đọc trong lượt nhìn đầu) ================= */
function TinHieu({ ds: ds0, d, ctx }) {
  const TOI = useHep() ? 3 : 4;      // số điểm hiện ngay
  const gapTruoc = (t) => (t.muc === 3 && t.huong !== 'tot' ? 0 : 1), ds = [...ds0].sort((a, b) => gapTruoc(a) - gapTruoc(b));   // điểm gấp luôn đứng đầu, còn lại giữ thứ tự của máy chủ
  const [het, setHet] = useState(false);
  const ten = Object.fromEntries(d.ch.map((c) => [c.ma, c.ten])), hien = het || ds.length <= TOI + 1 ? ds : ds.slice(0, TOI), gap = ds.filter((t) => t.muc === 3 && t.huong !== 'tot').length;
  return (
    <Khung ten="Điểm cần chú ý" lop="ncdh-th" y={!ds.length ? '' : gap ? `${fmt(gap)} điểm cần xử lý trước.` : 'Không có việc gấp.'}>
      {!ds.length && <p className="ncdh-trong">Không có điểm nào cần chú ý trong kỳ này.</p>}
      <ol>
        {hien.map((t, i) => (
          <li key={t.k + i} className={t.huong === 'tot' ? 'tot' : 'm' + t.muc}>
            <i aria-label={t.huong === 'tot' ? 'Điểm tốt' : t.muc === 3 ? 'Gấp' : t.muc === 2 ? 'Cần theo dõi' : 'Lưu ý'} />
            <div><b>{t.tieu}</b><p>{t.chu}</p>
              {t.ma_ch?.length > 0 && <span className="ncdh-chs">{t.ma_ch.slice(0, t.ma_ch.length > 3 ? 2 : 3).map((m) => <button type="button" key={m} onClick={() => ctx.moCh(m)}>{tenGon(ten[m] || m)}</button>)}{t.ma_ch.length > 3 && <em>và {fmt(t.ma_ch.length - 2)} cửa hàng khác</em>}</span>}
            </div>
          </li>))}
      </ol>
      {ds.length > TOI + 1 && <button type="button" className="ncdh-them" onClick={() => setHet((x) => !x)}>{het ? 'Thu gọn' : `Xem thêm ${fmt(ds.length - TOI)} điểm`}<Mui xuong={!het} /></button>}
    </Khung>);
}

/* ================= 3. TRỤC CÂN — điểm nhấn của trang: mọi cửa hàng treo trên MỘT trục, ba nhóm nối tiếp nhau ================= */
function TrucCan({ d, ctx, cg }) {
  const hep = useHep(), [mo, setMo] = useState({});     // nhóm đang mở đủ
  const coDoi = d.ch.some((c) => n0(c.dt_doi) > 0 || n0(c.dt_doi_moc) > 0), [thuoc, setThuoc] = useNho('dh|thuoc', 'diem'), diem = coDoi && thuoc === 'diem';
  const { nhom, max, y } = useMemo(() => {
    const ds = d.ch.map((c) => ({ ...c, che_do: cheDo(c, cg), v: diem ? dtDiem(c) - n0(quyMoc(c.dt_diem_moc ?? n0(c.dt_moc) + n0(c.dt_doi_moc), cg)) : c.dt - n0(quyMoc(c.dt_moc, cg)) }));
    const g = Object.fromEntries(['tot', 'thuong', 'bao_dong'].map((k) => [k, ds.filter((c) => c.xep === k).sort((a, b) => a.v - b.v)]));
    const s = [...ds].map((c) => Math.abs(c.v)).sort((a, b) => b - a), tang = ds.filter((c) => c.v > 0), giam = ds.filter((c) => c.v < 0), S = (a) => a.reduce((t, c) => t + c.v, 0);
    return { nhom: g, max: Math.max(1, s[0] || 1), y: `${fmt(tang.length)} cửa hàng cao hơn ${tenSo(d, true)}, cộng lại tăng ${trChu(S(tang))}; ${fmt(giam.length)} cửa hàng thấp hơn, cộng lại giảm ${trChu(-S(giam))}.` };
  }, [d, diem, cg?.phan]);   // eslint-disable-line react-hooks/exhaustive-deps
  const moi = Object.fromEntries((d.nhom?.doi || []).filter((c) => d.mot_ngay || c.den === 'bao_dong').map((c) => [c.ma, c.tu]));   // kỳ dài: nhiều cửa hàng đổi nhóm, chỉ đánh dấu nơi vừa vào báo động
  // mỗi nhóm: [hàng có tên ở đầu] + [dải sợi của các cửa hàng không cần nêu] + [hàng có tên ở cuối].
  // Báo động nêu 8 cửa hàng hụt nhiều nhất, Tốt nêu 6 cửa hàng tăng nhiều nhất; nhóm khác chỉ nêu tên khi lệch quá nửa thang.
  const Hang = (c, k) => {
    const ld = (c.ly_do || []).filter((l) => (k === 'bao_dong' ? !l.tot : k === 'tot' ? l.tot : true)), cd = k !== 'bao_dong' && CHE_DO[c.che_do] && (c.che_do === 'doi_roi') === (c.v < 0) ? CHE_DO[c.che_do][1].split(':')[0] : '';
    return (
      <button type="button" key={c.ma} className="ncdh-hang" onClick={() => ctx.moCh(c.ma)} title={ld.map((l) => l.chu).join('\n') || undefined}>
        <span className="ten">{tenGon(c.ten)}{c.doi ? <DauDoi doi={c.doi} chu=" " /> : null}{moi[c.ma] ? <em title={`Trước đó: ${XEP[moi[c.ma]]?.ngan || ''}`}>mới</em> : null}<KvO ma={c.ma} /></span><span className="dt">{n0(diem ? dtDiem(c) : c.dt) ? trieu(diem ? dtDiem(c) : c.dt) : '0'}</span><ThanhV v={c.v} max={max} /><span className="ld">{cd || gonLy(ld[0]?.chu)}{k === 'bao_dong' && ld.length > 1 ? <u> · thêm {ld.length - 1} lý do</u> : null}</span>
      </button>);
  };
  const Dai = (k) => {
    const ds = nhom[k], g = d.nhom?.[k] || {}, n = ds.length; if (!n) return null;
    const lon = (a, t) => Math.min(t, a.filter((c) => Math.abs(c.v) >= max * 0.5).length);
    let i = k === 'bao_dong' ? (hep ? 5 : 8) : lon(ds.filter((c) => c.v < 0), hep ? 1 : 3), j = k === 'tot' ? (hep ? 4 : 6) : k === 'thuong' ? lon(ds.filter((c) => c.v > 0), hep ? 1 : 3) : 0;
    if (mo[k] || i + j >= n - 1) { i = n; j = 0; }
    const an = ds.slice(i, n - j);
    return (
      <div className={'ncdh-dai ' + k} key={k}>
        <div className="ncdh-dai-dau">
          <b>{fmt(n)}</b>
          <div><strong><HinhXep xep={k} />{k === 'tot' ? 'Phát triển tốt' : k === 'thuong' ? 'Bình thường' : 'Báo động'}</strong>
            <span>Doanh thu {trTien(g.dt ?? ds.reduce((s, c) => s + c.dt, 0))}{d.mot_ngay ? '' : '/ngày'}</span>{g.dt_gio > 0 && <span>{nghinChu(g.dt_gio)} mỗi giờ công</span>}</div>
        </div>
        <div className="ncdh-dai-ds">
          {ds.slice(0, i).map((c) => Hang(c, k))}
          {an.length > 0 && (
            <button type="button" className="ncdh-soi" onClick={() => setMo((o) => ({ ...o, [k]: true }))}>
              <span className="ten">Mở {fmt(an.length)} cửa hàng{i + j > 0 ? ' còn lại' : ''}<Mui xuong /></span><span className="dt" />
              <i className={'ncdh-tv soi' + (an.length > 40 ? ' day' : '')}>{an.map((c) => <i key={c.ma} className={c.v >= 0 ? 'tang' : 'giam'} style={{ [c.v >= 0 ? 'marginLeft' : 'marginRight']: '50%', width: Math.max(0.5, (Math.min(Math.abs(c.v), max) / max) * 50) + '%', alignSelf: c.v >= 0 ? 'flex-start' : 'flex-end' }} />)}</i><span className="ld" />
            </button>)}
          {ds.slice(n - j, n).map((c) => Hang(c, k))}
          {mo[k] && <button type="button" className="ncdh-them" onClick={() => setMo((o) => ({ ...o, [k]: false }))}>Thu gọn</button>}
        </div>
      </div>);
  };
  return (
    <Khung id="dh-ch" ten="Cửa hàng tăng, cửa hàng giảm" y={y} lop="ncdh-can"
      giup={`Thanh sang phải: bán cao hơn ${tenSo(d)}; sang trái: bán thấp hơn. Độ dài là số tiền tăng hoặc giảm, tính bằng triệu đồng mỗi ngày. Xếp nhóm dựa trên nhiều tuần và năm mặt (doanh thu, doanh thu mỗi giờ công, đơn hàng, xu hướng, vận hành), nên cửa hàng báo động vẫn có thể bán tốt trong một ngày.`}
      phai={<><div className="ncdh-can-cg"><span><i className="giam" />Giảm</span><span>Tăng<i className="tang" /></span><small>triệu đồng</small></div>
        {coDoi && <Nhom nhan="Phạm vi doanh thu" v={thuoc} chon={setThuoc} ds={[['diem', 'Cửa hàng và đội sale'], ['ch', 'Chỉ cửa hàng']]} />}</>}>
      <div className="ncdh-dais"><div className="ncdh-dai dau" aria-hidden="true"><span /><div className="ncdh-hang"><span>Cửa hàng</span><span className="dt">Doanh thu</span><span className="tv">So với {tenSo(d, true)}</span><span>Lý do chính</span></div></div>{Dai('bao_dong')}{Dai('thuong')}{Dai('tot')}</div>
    </Khung>);
}

/* ================= 4. TĂNG TRƯỞNG × HIỆU SUẤT ================= */
function TangHieuSuat({ d, ctx, cg }) {
  const [vung0, setVung] = useNho('dh|vung', 'dt'), [het, setHet] = useState(false);
  const coOnl = d.ch.some(coHai), [cach, setCach] = useNho('dh|gio|cach', 'diem'), ca = coOnl && cach === 'ca';
  const tb = d.tb.dt_gio;      // MỘT mức so cho cả hai cách: đổi cách tính thì chỉ cửa hàng có TikTok đổi chỗ, cửa hàng khác đứng yên
  const { ds, v, thieu } = useMemo(() => {
    // cả hai trục và cỡ hình đều tính trên cùng phạm vi với giờ công: cửa hàng + đội sale (cách 1), cộng TikTok (cách 2)
    const mocD = (c) => c.dt_diem_moc ?? n0(c.dt_moc) + n0(c.dt_doi_moc), mocC = (c) => c.dt_ca_moc ?? (c.dt_onl_moc == null ? null : mocD(c) + n0(c.dt_onl_moc));
    const ds = d.ch.filter((c) => c.gio > 0 && mocD(c) > 0).map((c) => {
      const x1 = lechPt(dtDiem(c), quyMoc(mocD(c), cg)), y1 = n0(c.dt_gio), x2 = lechPt(dtCa(c), quyMoc(mocC(c), cg)) ?? x1, y2 = gioCa(c) ?? y1, v1 = vungCua(x1 ?? 0, y1, tb), v2 = vungCua(x2 ?? 0, y2, tb);
      // "giảm và tốn giờ công" chỉ khi cả hai cách cùng nói vậy: cùng nằm ở góc dưới bên trái, hoặc máy chủ xét 7 ngày thấy cả hai đều kém (gio_kl).
      // Chỉ một cách nói vậy thì sang nhóm có phát trực tiếp. Nhóm này giữ nguyên khi đổi cách tính, để hai lần xem không ra hai danh sách.
      const kem = v1 === 'dt' && !chuaKem(c) && (v2 === 'dt' || c.gio_kl === 'kem'), v0 = kem ? 'dt' : ca ? v2 : v1;
      return { ma: c.ma, ten: c.ten, xep: c.xep, dt: ca ? dtCa(c) : dtDiem(c), doi: c.doi, che_do: cheDo(c, cg), gio: c.gio, x: ca ? x2 : x1, y: ca ? y2 : y1, yKia: coHai(c) ? (ca ? y1 : y2) : null, xCu: x1, yCu: y1, tt: laTT(c), truoc: kem && v2 !== 'dt', giam: c.gio_kl === 'giam' ? c.gio_kl_chu || true : null, vung: v0 === 'dt' && !kem ? 'ptt' : v0 };
    }).filter((c) => c.xCu != null);
    const v = { tt: [], tp: [], dt: [], dp: [], ptt: [] }; ds.forEach((c) => v[c.vung].push(c)); Object.values(v).forEach((a) => a.sort((p, q) => q.gio - p.gio));
    return { ds, v, thieu: d.ch.length - ds.length };
  }, [d, tb, ca, cg?.phan]);   // eslint-disable-line react-hooks/exhaustive-deps
  if (!(tb > 0) || ds.length < 3) return null;
  const gioX = v.dt.reduce((s, c) => s + c.gio, 0), dtX = v.dt.reduce((s, c) => s + c.dt, 0), vung = vung0 === 'ptt' && !v.ptt.length ? 'dt' : vung0, chon = v[vung], kia = ca ? 'chưa tính' : 'cả TikTok';
  return (
    <Khung id="dh-hs" gap="dh-hs" ten="Cửa hàng nào dùng giờ công hiệu quả" lop="ncdh-ma"
      y={v.dt.length ? `${fmt(v.dt.length)} cửa hàng vừa giảm doanh thu vừa tốn giờ công${coOnl ? ', kể cả khi tính TikTok' : ''}: dùng ${fmt((gioX / d.tb.gio) * 100)}% giờ công để tạo ${fmt((dtX / (ca ? dtCa(d.tb) : dtDiem(d.tb))) * 100)}% doanh thu.` : 'Không có cửa hàng nào vừa giảm doanh thu vừa tốn giờ công.'}
      giup={"Mỗi hình là một cửa hàng, cỡ theo doanh thu. Đường nét đứt là mức trung bình chung, tính trên cửa hàng và đội sale. Nhân viên phát trực tiếp cũng chấm công tại cửa hàng, nên có hai cách tính: cửa hàng và đội sale, hoặc cộng thêm TikTok. Chỉ khi cả hai cách đều cho thấy kém (giảm và dưới trung bình chung, hoặc 7 ngày gần đây thấp hơn hẳn trước đó) thì cửa hàng mới xếp vào nhóm giảm và tốn giờ công. Hình viền cam là cửa hàng có phát trực tiếp. " + (d.tong?.gio_so_bo ? 'Ngày chưa qua nửa đêm nên giờ công còn sơ bộ, số cuối cùng thường cao hơn 2–7% và doanh thu mỗi giờ công sẽ thấp hơn một chút. ' : '') + "Cửa hàng có mũi tên tăng nhiều hơn mức vẽ được trong khung. Bấm vào một vùng để xem danh sách, bấm vào hình để mở hồ sơ."}
      phai={<>{coOnl && <Nhom nhan="Cách tính doanh thu mỗi giờ công" v={ca ? 'ca' : 'diem'} chon={setCach} ds={[['diem', 'Cửa hàng và đội sale'], ['ca', 'Tính cả TikTok']]} />}</>}>
      <div className="ncdh-ma-hai">
        <div className="ncdh-ma-hinh">
          <div className="ncdh-cgx">{['tot', 'thuong', 'bao_dong'].map((k) => <span key={k}><HinhXep xep={k} />{XEP[k].ngan}</span>)}{ds.some((c) => c.tt) && <span><i className="vien" />Có phát trực tiếp</span>}</div>
          <MaTran ds={ds} tb={tb} moc={tenSo(d, true)} vung={vung} datVung={setVung} moCh={ctx.moCh} ca={ca} />
        </div>
        <div className="ncdh-vung">
          <div className="ncdh-vung-o" role="group" aria-label="Chọn vùng">{['tt', 'tp', 'dt', 'dp'].map((k) => <button type="button" key={k} className={vung === k ? 'on' : ''} aria-pressed={vung === k} onClick={() => setVung(k)}><b>{fmt(v[k].length)}</b><span>{VUNG[k].ten}</span></button>)}
            {v.ptt.length > 0 && <button type="button" className={'ptt' + (vung === 'ptt' ? ' on' : '')} aria-pressed={vung === 'ptt'} onClick={() => setVung('ptt')}><b>{fmt(v.ptt.length)}</b><span>{VUNG.ptt.ten}</span></button>}</div>
          <p>{VUNG[vung].viec}</p>
          <div className="ncdh-vung-ds"><table><thead><tr><th>Cửa hàng</th><th>Giờ công</th><th>Mỗi giờ</th><th>Tăng giảm</th></tr></thead>
            <tbody>{chon.slice(0, het ? 99 : 7).map((c) => <tr key={c.ma} onClick={() => ctx.moCh(c.ma)}><td><button type="button">{tenGon(c.ten)}</button>{c.doi ? <DauDoi doi={c.doi} chu=" " /> : null}{c.tt ? <DauTT /> : null}{CHE_DO[c.che_do] && <small title={CHE_DO[c.che_do][1]}>{CHE_DO[c.che_do][0]}</small>}{c.truoc && <small className="kia">7 ngày qua, cả hai cách đều thấp hơn trước</small>}{c.giam && <small className="kia" title={c.giam === true ? undefined : c.giam}>Giảm so với trước ở cả hai cách, cần theo dõi</small>}<KvO ma={c.ma} /></td><td>{fmt(c.gio, 0)}</td><td>{nghin(c.y)}{c.yKia != null && <small className="kia">{kia} {nghin(c.yKia)}</small>}</td><td className={c.x >= 0 ? 'tang' : 'giam'}>{chuPt(c.x)}</td></tr>)}</tbody></table>
            {!chon.length && <p className="ncdh-trong">Không có cửa hàng nào ở vùng này.</p>}</div>
          {chon.length > 7 && <button type="button" className="ncdh-them" onClick={() => setHet((x) => !x)}>{het ? 'Thu gọn' : `Xem đủ ${fmt(chon.length)} cửa hàng`}<Mui xuong={!het} /></button>}
          {thieu > 0 && <small>{fmt(thieu)} cửa hàng chưa đủ số liệu để đặt vào hình.</small>}
        </div>
      </div>
    </Khung>);
}

/* ================= 5. NGƯỜI × NHỊP BÁN ================= */
// Chỉ là thông tin: mỗi cửa hàng có 1–2 nhân viên làm suốt ngày nên KHÔNG nêu thừa / thiếu người, không đề nghị dời giờ.
function docNhip(d) {
  const g0 = (d.gio || []).filter((k) => n0(k.ng_gio) > 0 || n0(k.dt) > 0), N = g0.reduce((s, k) => s + n0(k.ng_gio), 0);
  return { tb: N > 0 ? g0.reduce((s, k) => s + n0(k.dt), 0) / N : 0, g: g0.map((k) => ({ h: k.h, dt: n0(k.dt), ng: n0(k.ng_gio), ngMoc: n0(k.ng_gio_moc), g: k.ng_gio > 0 ? k.dt / k.ng_gio : 0 })) };
}
function cauGio(g, chay) {
  const T = g.reduce((s, x) => s + x.dt, 0); let tot = null; g.forEach((x, i) => { const k = g.slice(i, i + 4); if (k.length < 4) return; const v = k.reduce((s, y) => s + y.dt, 0); if (!tot || v > tot.v) tot = { v, h: x.h }; });
  if (!(T > 0) || !tot) return '';
  const ng = g.filter((x) => x.h >= 9 && x.h <= 20 && x.ng > 0).map((x) => x.ng);
  return `${chay ? 'Tới lúc này, khách' : 'Khách'} mua nhiều nhất từ ${tot.h} đến ${tot.h + 4} giờ, chiếm ${fmt((tot.v / T) * 100)}% doanh thu${ng.length ? `; từ 9 đến 21 giờ có khoảng ${fmt(Math.min(...ng))}–${fmt(Math.max(...ng))} người có mặt` : ''}.`;
}
// cùng phép so nhưng tính cả TikTok (máy chủ: lech_gio_ca, kl)
function cauTT(c) {
  if (c.lech_gio_ca == null || !(c.lech_gio > 0) || Math.abs(n0(c.lech_pt)) < 2) return '';
  return c.kl === 'tt' || c.lech_gio_ca < Math.max(5, c.lech_gio * 0.25) ? ' Tính cả TikTok thì gần như không tăng: phần giờ thêm đang dùng cho phát trực tiếp.' : ` Tính cả TikTok cũng thêm ${fmt(c.lech_gio_ca)} giờ.`;
}
function GioCong({ d, ctx }) {
  const { g, tb } = useMemo(() => docNhip(d), [d]);
  // so với chính mình: chỉ các cửa hàng có đủ ngày tương đương (gio_lech khác null) — giờ công ở khối này KHÔNG phải giờ công cả khu vực
  const c = d.gio_cung_dt, so = d.ch.filter((x) => x.gio_lech != null), cho = Math.min(n0(c?.gio), so.reduce((s, x) => s + n0(x.gio_cho), 0)), nSo = c?.so_ch_so_duoc ?? so.length;
  if (!g.length) return null;
  const an = d.tam_tinh && d.mot_ngay, top = so.filter((x) => gioThua(x)).sort((a, b) => b.gio_lech - a.gio_lech).slice(0, 4), mx = c ? Math.max(c.gio, c.gio_xua) : 1, tt = c?.co_tt?.so_ch > 0 && c.khong_tt?.so_ch > 0 ? [c.khong_tt, c.co_tt] : null;
  return (
    <div className="ncdh-hai" id="dh-gio" data-muc>
      <Khung ten="Số người có mặt và lượng bán theo giờ" y={cauGio(g, an)} giup="Cột trên: tổng số người có mặt trong từng giờ; vạch là số người trung bình của các tuần trước. Cột dưới: doanh thu của cửa hàng và đội sale chia cho số người có mặt trong giờ đó. Người đang phát trực tiếp cũng tính là có mặt.">
        <NhipGio g={g} tb={tb} moc={tenSo(d, true)} />
      </Khung>
      {c && c.gio_xua > 0 && !an && (
        <Khung gap="dh-xua" ten="Cùng doanh thu, trước đây dùng bao nhiêu giờ công" lop="ncdh-xua" y={Math.abs(n0(c.lech_pt)) < 2 ? `Ở ${fmt(nSo)} cửa hàng so được, số giờ công ngang với trước đây khi bán được như nhau.` : `Ở ${fmt(nSo)} cửa hàng so được, bán được như trước nhưng nay dùng ${c.lech_gio > 0 ? 'thêm' : 'ít hơn'} ${fmt(Math.abs(c.lech_gio))} giờ công${d.mot_ngay ? '' : ' mỗi ngày'} (${fmt(Math.abs(c.lech_pt), 1)}%)${c.lech_gio > 0 && c.so_ch_tang ? `; ${fmt(c.so_ch_tang)} cửa hàng tăng rõ` : ''}.${cauTT(c)}`}
          giup={`So từng cửa hàng với chính cửa hàng đó, ở những ngày trong 60 ngày trước có doanh thu tương đương (ngày có đội sale chỉ so với ngày có đội sale).${d.ch.length > nSo ? ` ${fmt(d.ch.length - nSo)} cửa hàng còn lại chưa đủ ngày tương đương nên không tính vào đây.` : ''}${c.lech_gio_ca != null ? ' Cách tính cả TikTok tìm những ngày có tổng doanh thu cửa hàng, đội sale và TikTok tương đương.' : ''}`}>
          <div className="ncdh-xua-cot">
            <div><span>{fmt(nSo)} cửa hàng, {d.mot_ngay ? 'ngày này' : 'mỗi ngày trong kỳ'}</span><i className="nay" style={{ width: (c.gio / mx) * 100 + '%' }}><i style={{ flexGrow: Math.max(0, c.gio - cho) }} />{cho > 0 && <i className="cho" style={{ flexGrow: cho }} />}</i><b>{fmt(c.gio)} giờ</b></div>
            <div><span>{fmt(nSo)} cửa hàng đó, trước đây</span><i className="xua" style={{ width: (c.gio_xua / mx) * 100 + '%' }} /><b>{fmt(c.gio_xua)} giờ</b></div>
          </div>
          {cho >= 0.5 && <p className="ncdh-cho-gio"><i />{fmt(cho)} giờ đã gửi, đang chờ duyệt, đã tính trong số này.</p>}
          {tt && <div className="ncdh-tach">{tt.map((x, i) => <div key={i}><span>{fmt(x.so_ch)} cửa hàng {i ? 'có' : 'không'} phát trực tiếp{i ? <DauTT /> : null}</span><b>{dau(x.lech_gio, (v) => fmt(v))} giờ</b><em>{chuPt(lechPt(n0(x.gio_xua) + n0(x.lech_gio), x.gio_xua))}</em></div>)}</div>}
          {top.length > 0 && <div className="ncdh-du"><strong>Dùng thêm nhiều giờ công nhất</strong>{top.map((x) => <button type="button" key={x.ma} onClick={() => ctx.moCh(x.ma)}><span>{tenGon(x.ten)}{laTT(x) ? <DauTT /> : null}</span><i><i style={{ width: (x.gio_lech / top[0].gio_lech) * 100 + '%' }} /></i><b>+{fmt(x.gio_lech, 1)}</b></button>)}</div>}
          <button type="button" className="ncdh-them" onClick={() => ctx.setThe('ns')}>Mở trang Nhân sự và giờ công<Mui /></button>
        </Khung>)}
    </div>);
}

/* ================= 7. HÀNG BÁN + KHÁCH KHÔNG MUA ================= */
function HangKhach({ d, ctx }) {
  const t = d.tb, o = d.tong.o || [], m = d.moc?.cung_thu, T = o.reduce((s, x) => s + n0(x.dt), 0) || 1, sale = o.filter((x) => /_s$/.test(x.k)).reduce((s, x) => s + n0(x.dt), 0) / T * 100;
  const saleM = m && n0(m.sale_dt) + n0(m.chinh_dt) > 0 ? (m.sale_dt / (n0(m.sale_dt) + n0(m.chinh_dt))) * 100 : null, k = d.tong.khach, coK = n0(k?.phien) >= 50 && k.ly_do?.length > 0, mx = Math.max(1, ...(k?.ly_do || []).map((x) => x.so));
  if (!(o.reduce((s, x) => s + n0(x.dt), 0) > 0)) return null;
  const gt = (f) => Object.fromEntries(o.map((x) => [x.k, f(x)])), hang4 = Object.fromEntries((d.vi_sao?.hang || []).map((x) => [x.k, x.dt_moc])), coM4 = !cgLe(d) && ['bh_c', 'nv_c'].every((k) => hang4[k] != null);
  return (
    <div className={coK ? 'ncdh-hai' : ''} id="dh-hang" data-muc>
      <Khung ten="Cơ cấu hàng bán" y={`Hàng sale chiếm ${fmt(sale)}% doanh thu cửa hàng${saleM == null ? '' : ` (${tenSo(d, true)} ${fmt(saleM)}%)`}; mỗi đơn trung bình ${fmt(t.spd, 2)} sản phẩm.`}>
        <CoCau4 hang={[{ ten: d.mot_ngay ? ddmm(d.den) : 'Kỳ này, mỗi ngày', gt: gt((x) => n0(x.dt) / Math.max(1, d.n)) }, coM4 && { ten: Hoa(tenSo(d, true)), gt: hang4 }].filter(Boolean)} />
        <BanChay ctx={ctx} />
        <button type="button" className="ncdh-them" onClick={() => ctx.setThe('hg')}>Mở trang Hàng hóa<Mui /></button>
      </Khung>
      {coK && (
        <Khung gap="dh-khach" ten="Lý do khách không mua" y={k.ly_do?.[0] ? `Lý do nhiều nhất: ${thuong(k.ly_do[0].ten)}.` : ''} giup={`Tính trên ${fmt(k.phien)} lượt khách tại ${fmt(k.so_ch)} cửa hàng có ghi nhận, không đại diện cho ${ctx.phamVi}.`}>
          {/* 3.243.0: cửa hàng ghi thiếu lượt khách có mua (dưới 75% số đơn) -> không nêu tỷ lệ, chỉ nêu số lượt không mua */}
          {n0(d.tong.don) > 0 && k.mua < 0.75 * d.tong.don
            ? <p className="ncdh-chot"><b>{fmt(k.khong_mua)}</b><span>lượt khách không mua, ghi ở {fmt(k.so_ch)} cửa hàng. Chưa tính được tỷ lệ khách mua vì mới ghi {fmt((k.mua / d.tong.don) * 100)}% số đơn.</span></p>
            : <p className="ncdh-chot"><b>{fmt(k.ty_le, 0)}%</b><span>khách vào có mua, theo {fmt(k.so_ch)} cửa hàng có ghi nhận</span></p>}
          <div className="ncdh-du ly">{(k.ly_do || []).slice(0, 5).map((x) => <div key={x.ten}><span>{x.ten}</span><i><i style={{ width: (x.so / mx) * 100 + '%' }} /></i><b>{fmt(x.so)}</b></div>)}</div>
        </Khung>)}
    </div>);
}
// ngày đang chạy: mức so sánh là cả ngày nên không đặt cạnh phần đã bán
const cgLe = (d) => !!d.tam_tinh;
// NĂM SẢN PHẨM BÁN CHẠY NHẤT của kỳ — cùng số với trang Hàng hóa (cùng một lần gọi, trang đó mở ra là có ngay)
function BanChay({ ctx }) {
  const [sp, setSp] = useState('');
  const { d } = useTaiPt(true, 'fn_nc_hg', { p_token: ctx.user.token, p_kv: ctx.kv, p_tu: ctx.tu, p_den: ctx.den, p_ma: null, p_phan: 'a' }, ['a', ctx.kv, ctx.tu, ctx.den, ctx.lan].join('|'));
  const ds = [...(d?.top || [])].sort((a, b) => b.dt - a.dt).slice(0, 5);
  if (d && !ds.length) return null;
  return (
    <div className="ncdh-bc"><strong>Bán chạy nhất</strong>
      <div>{ds.length ? ds.map((p) => (
        <button type="button" key={p.mm + p.cs} onClick={() => setSp(p.mm)} title={[p.mm, mauDong(p) || p.ten].join(' · ')}><span className="anh"><Hinh src={p.hinh} ten={p.ten} co={64} />{p.cs === 'S' && <em>Sale</em>}</span><span><b>{p.mm}</b><small><u>{fmt(p.sl)}</u> cái · {trTien(p.dt)}</small></span></button>)) : [0, 1, 2, 3, 4].map((i) => <i key={i} className="cho" />)}</div>
      {sp && <NganKeoSP ctx={ctx} mm={sp} ma="" dong={() => setSp('')} doiMa={setSp} />}
    </div>);
}
function GhiChu({ ds }) {
  const [mo, setMo] = useState(false);
  return <div className="ncdh-gc"><button type="button" aria-expanded={mo} onClick={() => setMo((x) => !x)}>Ghi chú về số liệu ({ds.length})<Mui xuong={!mo} /></button>{mo && <ul>{ds.map((x) => <li key={x}>{x}</li>)}</ul>}</div>;
}
