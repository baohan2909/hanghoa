// NEW - 3.243.0: TRANG ĐIỀU HÀNH — bản tin một trang của khu vực (nguồn: fn_nc_dh, xem hợp đồng 5.1)
// Thứ tự đọc: kết luận + con số của kỳ → vì sao + việc cần để ý → ba nhóm cửa hàng (trục cân) → cửa hàng nào hiệu quả → giờ công đặt đúng giờ chưa → hàng bán.
import { useMemo, useState } from 'react';
import { useTaiPt, fmt, n0, ngayVN, ddmm, trieu } from '../chung.js';
import { Khung, Nhom, Lech, TroGiup, Dang, Loi, XEP } from './bo.jsx';
import { tenGon, nghin, nghinChu, dau, trTien, trChu, lechPt, chuPt, cungGio, quyMoc, hinhXep, MAU_XEP, Mui, DauDoi, CHE_DO } from './ncdh_chung.jsx';
import { BdKy, CauLech, MaTran, NhipGio, Kham, VUNG, vungCua } from './ncdh_bd.jsx';
import './ncdh.css';

const MOC_PHU = [['truoc', 'Hôm trước', 'Kỳ trước'], ['tb7', '7 ngày'], ['t11', 'Tháng 11'], ['tu_sale', 'Từ 08/12']];
const HinhXep = ({ xep, co = 12 }) => <svg className="ncdh-hx" width={co} height={co} viewBox="0 0 12 12" aria-hidden="true"><path d={hinhXep(xep, 6, 6, 5)} fill={MAU_XEP[xep]} /></svg>;
const dtDiem = (x) => (x?.dt_diem != null ? x.dt_diem : n0(x?.dt) + n0(x?.dt_doi));

export default function DieuHanh({ ctx }) {
  const { user, kv, tu, den, lan } = ctx;
  const [thu, setThu] = useState(0);
  const { d, loi, dang } = useTaiPt(true, 'fn_nc_dh', { p_token: user.token, p_kv: kv, p_tu: tu, p_den: den }, [kv, tu, den, lan, thu].join('|'));
  if (loi) return <div className="nc-trang"><Loi chu={loi} thuLai={() => setThu((x) => x + 1)} /></div>;
  if (!d) return <Cho />;
  if (!d.ch?.length || !d.tb) return <div className="nc-trang"><Dang chu="Khu vực chưa có số liệu trong kỳ này. Chọn một ngày khác ở thanh thời gian." /></div>;
  const cg = cungGio(d);
  // chưa có mốc (ngày quá xa) hoặc đầu giờ sáng chưa bán được bao nhiêu: bỏ mọi khối so sánh thay vì vẽ chênh lệch sai
  const coMoc = !!d.moc?.cung_thu && !(cg?.mot && !(cg.phan > 0.03)), coBan = n0(dtDiem(d.tb)) > 0;
  return (
    <div className={'nc-trang ncdh' + (dang ? ' ncdh-mo' : '')} aria-busy={dang}>
      <DauTrang d={d} ctx={ctx} cg={cg} />
      {coMoc ? <div className="ncdh-hai"><ViSao d={d} ctx={ctx} cg={cg} /><TinHieu ds={d.tin_hieu || []} d={d} ctx={ctx} /></div> : d.tin_hieu?.length > 0 && <TinHieu ds={d.tin_hieu} d={d} ctx={ctx} />}
      {coMoc && <TrucCan d={d} ctx={ctx} cg={cg} />}
      {coMoc && <TangHieuSuat d={d} ctx={ctx} cg={cg} />}
      {coBan && <GioCong d={d} ctx={ctx} />}
      {coBan && <HangKhach d={d} ctx={ctx} />}
      {d.so_lieu?.length > 0 && <GhiChu ds={d.so_lieu} />}
    </div>);
}

// trạng thái tải lần đầu: giữ đúng khung của trang để nội dung không nhảy khi số về
const Cho = () => (
  <div className="nc-trang ncdh" role="status" aria-label="Đang tải số liệu khu vực">
    <section className="nc-khung ncdh-cho cao"><i style={{ width: '38%' }} /><i className="to" style={{ width: '72%' }} /><i className="hinh" /></section>
    <div className="ncdh-hai"><section className="nc-khung ncdh-cho"><i style={{ width: '30%' }} /><i className="hinh" /></section><section className="nc-khung ncdh-cho"><i style={{ width: '50%' }} /><i className="hinh" /></section></div>
  </div>);

/* ================= 1. ĐẦU TRANG ================= */
function DauTrang({ d, ctx, cg }) {
  const [mp0, setMp] = useState(d.mot_ngay ? 'truoc' : 't11');
  const { tb, moc, boi_canh: bc = {} } = d, m = moc?.cung_thu, mp = moc?.[mp0] ? mp0 : MOC_PHU.find(([k]) => moc?.[k])?.[0], p = moc?.[mp], som = cg?.mot && !(cg.phan > 0.03);
  const ten = (k) => (k === 'truoc' ? (d.mot_ngay ? 'Hôm trước' : 'Kỳ trước') : MOC_PHU.find((x) => x[0] === k)[1]);
  const tt = bc.thoi_tiet, sale = bc.sale;
  const kl = d.ket_luan || cauKet(d, cg);
  const lon = tb.dt >= 1e9 ? [fmt(tb.dt / 1e9, 2), 'tỷ'] : [n0(tb.dt) > 0 ? trieu(tb.dt) : '0', 'triệu'];
  return (
    <section className="nc-khung ncdh-dau">
      <div className="ncdh-dau-chu">
        <div className="ncdh-boi">
          <b>{d.mot_ngay ? `${bc.thu ? bc.thu + ', ' : ''}${ngayVN(d.den)}` : `${ddmm(d.tu)} – ${ngayVN(d.den)}, ${fmt(d.n)} ngày`}</b>
          {(bc.su_kien || []).slice(0, 2).map((s) => <span key={s.ten}>{s.ten}{s.den && s.den !== s.tu ? ` (đến ${ddmm(s.den)})` : ''}</span>)}
          {tt?.mo_ta && <span>{tt.mo_ta}</span>}
          {n0(sale?.so_ch) > 0 && <span>{fmt(sale.so_ch)} trong {fmt(sale.so_ch_kv)} cửa hàng đang chạy sale</span>}
        </div>
        <h2 className={'ncdh-ketluan' + (kl.length > 150 ? ' dai' : '')}>{kl}</h2>
        {d.tam_tinh && <TamTinh d={d} cg={cg} />}
      </div>
      <div className="ncdh-so">
        <span className="ncdh-so-ten">Doanh thu cửa hàng{d.mot_ngay ? '' : ', trung bình ngày'}
          <TroGiup chu="Mũ bảo hiểm và nón vải do nhân viên cửa hàng bán, tính theo thành tiền. Không gồm túi, bao bì, phụ kiện và phần đội sale bán tại cửa hàng (nêu riêng bên dưới). Đường nét đứt màu vàng là trung bình 4 tuần liền trước, đúng các thứ trong kỳ; bốn vòng tròn là bốn ngày được dùng để tính." /></span>
        <b className="ncdh-so-lon">{lon[0]}<i>{lon[1]}</i></b>
        {!d.mot_ngay && <span className="ncdh-so-phu">Cả kỳ {trTien(d.tong.dt)}</span>}
        {cg?.mot ? (cg.lech != null && <div className="ncdh-sm chinh"><i /><Lech a={cg.dt} b={cg.moc} /><span>so với trung bình 4 tuần cùng thứ, tính tới cùng giờ ({trTien(cg.moc)})</span></div>)
          : <>
            {m && <div className="ncdh-sm chinh"><i /><Lech a={tb.dt} b={quyMoc(m.dt, cg)} /><span>so với trung bình 4 tuần cùng thứ, {trTien(quyMoc(m.dt, cg))}</span></div>}
          </>}
        {!som && <Can d={d} cg={cg} />}
        <table className="ncdh-sk3"><tbody>
          {[['Số đơn', fmt(tb.don), tb.don, m?.don], ['Số sản phẩm', fmt(tb.sl), tb.sl, m?.sl], ['Giá trị mỗi đơn', nghin(tb.gtd), tb.gtd, m?.gtd]].map(([t, so, a, b]) => <tr key={t}><td>{t}</td><td>{so}</td><td>{a == null ? null : <Lech a={a} b={t === 'Giá trị mỗi đơn' ? b : quyMoc(b, cg)} />}</td></tr>)}
        </tbody></table>
        {!cg?.mot && p && <div className="ncdh-so-phu2">
          <Nhom nhan="So sánh thêm với" v={mp} chon={setMp} ds={MOC_PHU.filter(([k]) => moc?.[k]).map(([k]) => [k, ten(k)])} />
          <div className="ncdh-sm phu"><i /><Lech a={tb.dt} b={quyMoc(p.dt, cg)} /><span>so với {mp === 'truoc' ? ten('truoc').toLowerCase() : mp === 'tu_sale' ? 'trung bình từ 08/12' : mp === 't11' ? 'trung bình tháng 11' : 'trung bình 7 ngày trước'}, {trTien(quyMoc(p.dt, cg))}</span></div>
        </div>}
      </div>
      <BdKy ds={d.ngay || []} tu={d.tu} den={d.den} muc={tb.dt} chinh={m} phu={cg?.mot ? null : p} tamTinh={d.tam_tinh} bam={ctx.datNgay} />
    </section>);
}
// Cân ba dòng: cửa hàng + đội sale = điểm bán, đặt cạnh giờ công. Đây là chỗ thấy ngay cửa hàng tăng có bù được phần đội hụt hay không.
function Can({ d, cg }) {
  const t = d.tb, m = d.moc?.cung_thu; if (!m) return null;
  const q = (v) => n0(quyMoc(v, cg)), coDoi = n0(t.dt_doi) > 0 || n0(m.dt_doi) > 0;
  const ds = coDoi ? [['Cửa hàng', t.dt, m.dt], ['Đội sale tại cửa hàng', t.dt_doi, m.dt_doi], ['Tổng cửa hàng và đội sale', dtDiem(t), dtDiem(m)]].map(([ten, a, b]) => ({ ten, a: n0(a), v: n0(a) - q(b), pt: lechPt(a, q(b)) })) : [];
  const mx = Math.max(1, ...ds.map((x) => Math.abs(x.v)));
  return (
    <div className="ncdh-canb">
      {ds.map((x, i) => { const nho = Math.abs(x.pt ?? 0) < 2; return (
        <div key={x.ten} className={i === 2 ? 'tong' : ''}><span className={'n' + i}>{x.ten}</span><b>{trieu(x.a)}</b>
          <i className="ncdh-tv"><i className={'th ' + (nho ? 'xam' : x.v >= 0 ? 'tang' : 'giam')} style={{ [x.v >= 0 ? 'left' : 'right']: '50%', width: Math.max(1, (Math.abs(x.v) / mx) * 50) + '%' }} /><em className={x.v >= 0 ? 'p' : 't'}>{dau(x.v, trieu)}</em></i></div>); })}
      {!cg?.mot && n0(t.gio) > 0 && <div className="gio"><span>Giờ công</span><b>{fmt(t.gio)}</b><span className="l"><Lech a={t.gio} b={m.gio} nguoc /><em>{n0(m.gio) > 0 ? `trung bình ${fmt(m.gio)}` : ''}</em></span></div>}
    </div>);
}
// câu kết luận dự phòng (khi máy chủ chưa gửi ket_luan): nói cả cửa hàng, đội sale, điểm bán và giờ công, không chỉ phần đẹp
function cauKet(d, cg) {
  const t = d.tb, m = d.moc?.cung_thu; if (!m) return `Doanh thu cửa hàng đạt ${trieuDu(t.dt)}${d.mot_ngay ? '' : ' mỗi ngày'}.`;
  if (cg?.mot && !(cg.phan > 0.03)) return n0(t.dt) > 0 ? `Mới đầu ngày, cửa hàng bán được ${trTien(t.dt)}.` : 'Mới đầu ngày, chưa có doanh thu.';
  const q = (v) => n0(quyMoc(v, cg)), a = n0(t.dt) - q(m.dt), b = n0(t.dt_doi) - q(m.dt_doi), c = lechPt(dtDiem(t), q(dtDiem(m))), g = cg?.mot ? null : lechPt(t.gio, m.gio);
  const kq = c == null ? '' : Math.abs(c) < 2 ? 'tổng cả hai đi ngang' : `tổng cả hai ${c > 0 ? 'tăng' : 'giảm'} ${fmt(Math.abs(c), 0)}%`, gio = g == null || Math.abs(g) < 3 ? '' : `, trong khi giờ công ${g > 0 ? 'tăng' : 'giảm'} ${fmt(Math.abs(g), 0)}%`;
  const x = `Cửa hàng bán ${a >= 0 ? 'cao' : 'thấp'} hơn trung bình 4 tuần cùng thứ ${trChu(Math.abs(a))}`;
  if (Math.abs(b) < n0(t.dt) * 0.05) return `${x}${gio}.`;
  return `${x}${(a >= 0) === (b >= 0) ? ' và' : ', nhưng'} đội sale ${b >= 0 ? 'tăng' : 'giảm'} ${trChu(Math.abs(b))} nên ${kq}${gio}.`;
}
function TamTinh({ d, cg }) {
  const gio = String(d.cap_nhat || '').slice(11, 16).replace(':', ' giờ ');
  if (!cg) return <p className="ncdh-tam">Kỳ này gồm cả hôm nay, số liệu mới đến {gio}; trung bình ngày sẽ còn tăng.</p>;
  if (!cg.mot) return <p className="ncdh-tam">Kỳ này gồm cả hôm nay, số liệu mới đến {gio}. Khi so sánh, trung bình các ngày trước cũng chỉ tính tới cùng giờ.</p>;
  if (!(cg.phan > 0.03)) return <p className="ncdh-tam"><b>Tạm tính đến {gio}.</b> Chưa đủ để so với các ngày trước.</p>;
  return <p className="ncdh-tam"><b>Tạm tính đến {gio}.</b>{cg.uoc ? ` Nếu tiếp tục bán như hiện tại, doanh thu cả ngày ước khoảng ${trChu(cg.uoc)}.` : ' Còn sớm để ước doanh thu cả ngày.'} Các so sánh bên dưới đều tính tới cùng giờ.</p>;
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
  const [x0, setX] = useState('yt');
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
    <Khung ten={cg?.mot ? `Cửa hàng tăng, giảm nhiều nhất, tính tới ${cg.h + 1} giờ` : Math.abs(n0(v.lech_pt)) < 2 ? 'Vì sao tổng cửa hàng và đội sale đi ngang' : `Vì sao tổng cửa hàng và đội sale ${v.lech > 0 ? 'tăng' : 'giảm'}`} y={y}
      giup="So kỳ này với trung bình 4 tuần cùng thứ. Hai cách xem đầu tính trên tổng cửa hàng và đội sale, vì giờ công gồm người của cả hai; các phần cộng lại đúng bằng tổng tăng giảm. Cách xem theo cửa hàng tính trên doanh thu cửa hàng."
      phai={!cg?.mot && <Nhom nhan="Cách tách" v={x} chon={setX} ds={[hs.length ? ['yt', hs.length === 3 ? 'Giờ công và đơn' : 'Đơn hàng'] : null, ['hang', 'Nhóm hàng'], ['ch', 'Cửa hàng']].filter(Boolean)} />}>
      {x !== 'ch' ? <CauLech tu={truoc} den={sau} tenTu="Trung bình cùng thứ" tenDen={d.mot_ngay ? 'Ngày này' : 'Kỳ này'}
        buoc={x === 'yt' ? hs.map((h) => ({ k: h.k, ten: h.ten, v: h.v, phu: phuYt(h) })) : hang.map((h) => ({ k: h.k, ten: h.ten, v: h.v, phu: `${trTien(h.dt_moc)} → ${trTien(h.dt)}` }))} />
        : <div className="ncdh-hai-phia">{[...tang, ...[...giam].reverse()].map((c) => (
            <button type="button" key={c.ma} onClick={() => ctx.moCh(c.ma)}><span>{tenGon(c.ten)}</span><ThanhV v={c.v} max={mx} /></button>))}</div>}
    </Khung>);
}
// thanh lệch hai phía theo TIỀN; nhãn nằm phía đối diện để không đè thanh
const ThanhV = ({ v, max }) => (
  <i className="ncdh-tv"><i className={'th ' + (v >= 0 ? 'tang' : 'giam')} style={{ [v >= 0 ? 'left' : 'right']: '50%', width: Math.max(0.6, (Math.min(Math.abs(v), max) / max) * 50) + '%' }} /><em className={v >= 0 ? 'p' : 't'}>{dau(v, trieu)}</em></i>);

/* ================= 6. TÍN HIỆU (đặt cạnh Vì sao để đọc trong lượt nhìn đầu) ================= */
function TinHieu({ ds, d, ctx }) {
  const [het, setHet] = useState(false);
  const ten = Object.fromEntries(d.ch.map((c) => [c.ma, c.ten])), hien = het ? ds : ds.slice(0, 5), gap = ds.filter((t) => t.muc === 3 && t.huong !== 'tot').length;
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
      {ds.length > 5 && <button type="button" className="ncdh-them" onClick={() => setHet((x) => !x)}>{het ? 'Thu gọn' : `Xem thêm ${fmt(ds.length - 5)} điểm`}<Mui xuong={!het} /></button>}
    </Khung>);
}

/* ================= 3. TRỤC CÂN — điểm nhấn của trang: mọi cửa hàng treo trên MỘT trục, ba nhóm nối tiếp nhau ================= */
function TrucCan({ d, ctx, cg }) {
  const [mo, setMo] = useState({});     // nhóm đang mở đủ
  const coDoi = d.ch.some((c) => n0(c.dt_doi) > 0 || n0(c.dt_doi_moc) > 0), [thuoc, setThuoc] = useState('diem'), diem = coDoi && thuoc === 'diem';
  const { nhom, max, y } = useMemo(() => {
    const ds = d.ch.map((c) => ({ ...c, v: diem ? dtDiem(c) - n0(quyMoc(c.dt_diem_moc ?? n0(c.dt_moc) + n0(c.dt_doi_moc), cg)) : c.dt - n0(quyMoc(c.dt_moc, cg)) }));
    const g = Object.fromEntries(['tot', 'thuong', 'bao_dong'].map((k) => [k, ds.filter((c) => c.xep === k).sort((a, b) => a.v - b.v)]));
    const s = [...ds].map((c) => Math.abs(c.v)).sort((a, b) => b - a), tang = ds.filter((c) => c.v > 0), giam = ds.filter((c) => c.v < 0), S = (a) => a.reduce((t, c) => t + c.v, 0);
    return { nhom: g, max: Math.max(1, s[0] || 1), y: `${fmt(tang.length)} cửa hàng cao hơn trung bình cùng thứ, cộng lại tăng ${trChu(S(tang))}; ${fmt(giam.length)} cửa hàng thấp hơn, cộng lại giảm ${trChu(-S(giam))}.` };
  }, [d, diem, cg?.phan]);   // eslint-disable-line react-hooks/exhaustive-deps
  const moi = Object.fromEntries((d.nhom?.doi || []).map((c) => [c.ma, c.tu]));
  // mỗi nhóm: [hàng có tên ở đầu] + [dải sợi của các cửa hàng không cần nêu] + [hàng có tên ở cuối].
  // Báo động nêu 8 cửa hàng hụt nhiều nhất, Tốt nêu 6 cửa hàng tăng nhiều nhất; nhóm khác chỉ nêu tên khi lệch quá nửa thang.
  const Hang = (c, k) => {
    const ld = (c.ly_do || []).filter((l) => (k === 'bao_dong' ? !l.tot : k === 'tot' ? l.tot : true)), cd = k !== 'bao_dong' && CHE_DO[c.che_do] && (c.che_do === 'doi_roi') === (c.v < 0) ? CHE_DO[c.che_do][1].split(':')[0] : '';
    return (
      <button type="button" key={c.ma} className="ncdh-hang" onClick={() => ctx.moCh(c.ma)} title={c.ten}>
        <span className="ten">{tenGon(c.ten)}{c.doi ? <DauDoi doi={c.doi} chu=" " /> : null}{moi[c.ma] ? <em>mới</em> : null}</span><ThanhV v={c.v} max={max} /><span className="ld">{cd || ld[0]?.chu || ''}{k === 'bao_dong' && ld.length > 1 ? <u>, thêm {ld.length - 1} lý do</u> : null}</span>
      </button>);
  };
  const Dai = (k) => {
    const ds = nhom[k], g = d.nhom?.[k] || {}, n = ds.length; if (!n) return null;
    const lon = (a, t) => Math.min(t, a.filter((c) => Math.abs(c.v) >= max * 0.5).length);
    let i = k === 'bao_dong' ? 8 : lon(ds.filter((c) => c.v < 0), 3), j = k === 'tot' ? 6 : k === 'thuong' ? lon(ds.filter((c) => c.v > 0), 3) : 0;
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
              <span className="ten">Mở {fmt(an.length)} cửa hàng{i + j > 0 ? ' còn lại' : ''}<Mui xuong /></span>
              <i className="ncdh-tv soi">{an.map((c) => <i key={c.ma} className={c.v >= 0 ? 'tang' : 'giam'} style={{ [c.v >= 0 ? 'marginLeft' : 'marginRight']: '50%', width: Math.max(0.5, (Math.min(Math.abs(c.v), max) / max) * 50) + '%', alignSelf: c.v >= 0 ? 'flex-start' : 'flex-end' }} />)}</i><span className="ld" />
            </button>)}
          {ds.slice(n - j, n).map((c) => Hang(c, k))}
          {mo[k] && <button type="button" className="ncdh-them" onClick={() => setMo((o) => ({ ...o, [k]: false }))}>Thu gọn</button>}
        </div>
      </div>);
  };
  return (
    <Khung ten="Cửa hàng tăng, cửa hàng giảm" y={y} lop="ncdh-can"
      giup="Thanh sang phải: bán cao hơn trung bình 4 tuần cùng thứ; sang trái: bán thấp hơn. Độ dài là số tiền tăng hoặc giảm, tính bằng triệu đồng mỗi ngày. Xếp nhóm dựa trên nhiều tuần và năm mặt (doanh thu, doanh thu mỗi giờ công, đơn hàng, xu hướng, vận hành), nên cửa hàng báo động vẫn có thể bán tốt trong một ngày."
      phai={<><div className="ncdh-can-cg"><span><i className="giam" />Giảm</span><span>Tăng<i className="tang" /></span><small>triệu đồng</small></div>
        {coDoi && <Nhom nhan="Phạm vi doanh thu" v={thuoc} chon={setThuoc} ds={[['diem', 'Cửa hàng và đội sale'], ['ch', 'Chỉ cửa hàng']]} />}</>}>
      <div className="ncdh-dais">{Dai('bao_dong')}{Dai('thuong')}{Dai('tot')}</div>
    </Khung>);
}

/* ================= 4. TĂNG TRƯỞNG × HIỆU SUẤT ================= */
function TangHieuSuat({ d, ctx, cg }) {
  const [vung, setVung] = useState('dt'), [het, setHet] = useState(false);
  const tb = d.tb.dt_gio;
  const { ds, v, thieu } = useMemo(() => {
    // cả hai trục và cỡ hình đều tính trên tổng điểm bán, cùng phạm vi với giờ công
    const mocD = (c) => c.dt_diem_moc ?? n0(c.dt_moc) + n0(c.dt_doi_moc);
    const ds = d.ch.filter((c) => c.gio > 0 && mocD(c) > 0).map((c) => ({ ma: c.ma, ten: c.ten, xep: c.xep, dt: dtDiem(c), doi: c.doi, che_do: c.che_do, gio: c.gio, x: lechPt(dtDiem(c), quyMoc(mocD(c), cg)), y: n0(c.dt_gio) })).filter((c) => c.x != null);
    const v = { tt: [], tp: [], dt: [], dp: [] }; ds.forEach((c) => v[vungCua(c.x, c.y, tb)].push(c)); Object.values(v).forEach((a) => a.sort((p, q) => q.gio - p.gio));
    return { ds, v, thieu: d.ch.length - ds.length };
  }, [d, tb, cg?.phan]);   // eslint-disable-line react-hooks/exhaustive-deps
  if (!(tb > 0) || ds.length < 3) return null;
  const gioX = v.dt.reduce((s, c) => s + c.gio, 0), dtX = v.dt.reduce((s, c) => s + c.dt, 0), chon = v[vung];
  return (
    <Khung ten="Cửa hàng nào dùng giờ công hiệu quả" lop="ncdh-ma"
      y={v.dt.length ? `${fmt(v.dt.length)} cửa hàng vừa giảm vừa tốn giờ công: dùng ${fmt((gioX / d.tb.gio) * 100)}% giờ công để tạo ${fmt((dtX / dtDiem(d.tb)) * 100)}% doanh thu.` : 'Không có cửa hàng nào vừa giảm vừa tốn giờ công.'}
      giup="Mỗi hình là một cửa hàng, cỡ theo doanh thu. Đường nét đứt là mức trung bình khu vực. Doanh thu ở đây gồm cả đội sale bán tại cửa hàng, vì giờ công gồm người của cả hai. Cửa hàng có mũi tên tăng nhiều hơn mức vẽ được trong khung. Bấm vào một vùng để xem danh sách, bấm vào hình để mở hồ sơ."
      phai={<div className="ncdh-cgx">{['tot', 'thuong', 'bao_dong'].map((k) => <span key={k}><HinhXep xep={k} />{XEP[k].ngan}</span>)}</div>}>
      <div className="ncdh-ma-hai">
        <MaTran ds={ds} tb={tb} vung={vung} datVung={setVung} moCh={ctx.moCh} />
        <div className="ncdh-vung">
          <div className="ncdh-vung-o" role="group" aria-label="Chọn vùng">{['tt', 'tp', 'dt', 'dp'].map((k) => <button type="button" key={k} className={vung === k ? 'on' : ''} aria-pressed={vung === k} onClick={() => setVung(k)}><b>{fmt(v[k].length)}</b><span>{VUNG[k].ten}</span></button>)}</div>
          <p>{VUNG[vung].viec}</p>
          <div className="ncdh-vung-ds"><table><thead><tr><th>Cửa hàng</th><th>Giờ công</th><th>Mỗi giờ</th><th>Tăng giảm</th></tr></thead>
            <tbody>{chon.slice(0, het ? 99 : 7).map((c) => <tr key={c.ma} onClick={() => ctx.moCh(c.ma)}><td><button type="button">{tenGon(c.ten)}</button>{c.doi ? <DauDoi doi={c.doi} chu=" " /> : null}{CHE_DO[c.che_do] && <small title={CHE_DO[c.che_do][1]}>{CHE_DO[c.che_do][0]}</small>}</td><td>{fmt(c.gio, 0)}</td><td>{nghin(c.y)}</td><td className={c.x >= 0 ? 'tang' : 'giam'}>{chuPt(c.x)}</td></tr>)}</tbody></table>
            {!chon.length && <p className="ncdh-trong">Không có cửa hàng nào ở vùng này.</p>}</div>
          {chon.length > 7 && <button type="button" className="ncdh-them" onClick={() => setHet((x) => !x)}>{het ? 'Thu gọn' : `Xem đủ ${fmt(chon.length)} cửa hàng`}<Mui xuong={!het} /></button>}
          {thieu > 0 && <small>{fmt(thieu)} cửa hàng chưa đủ số liệu để đặt vào hình.</small>}
        </div>
      </div>
    </Khung>);
}

/* ================= 5. NGƯỜI × NHỊP BÁN ================= */
// Khung giờ lệch: doanh thu mỗi giờ công dưới 55% / trên 135% mức trung bình cả ngày. Giờ dôi ra không tính người tối thiểu (mỗi cửa hàng 1 người).
function docNhip(d) {
  const g0 = (d.gio || []).filter((x) => n0(x.ng_gio) > 0 || n0(x.dt) > 0), T = g0.reduce((s, x) => s + n0(x.dt), 0), N = g0.reduce((s, x) => s + n0(x.ng_gio), 0), tb = N > 0 ? T / N : 0, toiThieu = d.tong?.so_ch_ban || d.ch.length;
  const g = g0.map((x) => { const r = tb > 0 && x.ng_gio > 0 ? x.dt / x.ng_gio / tb : 0, can = tb > 0 ? x.dt / tb : 0, du = n0(x.ng_gio) - Math.max(can, toiThieu * 0.9);
    return { h: x.h, dt: n0(x.dt), ng: n0(x.ng_gio), ngMoc: n0(x.ng_gio_moc), g: x.ng_gio > 0 ? x.dt / x.ng_gio : 0, du: Math.max(0, du), loai: r > 0 || x.ng_gio > 0 ? (r < 0.55 && du > N * 0.004 ? 'thua' : r > 1.35 && x.dt > T * 0.03 ? 'thieu' : null) : null }; });
  const doan = []; g.forEach((x, k) => { if (!x.loai) return; const c = doan[doan.length - 1]; if (c && c.loai === x.loai && c.b === k - 1) { c.b = k; } else doan.push({ loai: x.loai, a: k, b: k }); });
  return { g, tb, doan };
}
function GioCong({ d, ctx }) {
  const { g, tb, doan } = useMemo(() => docNhip(d), [d]);
  const c = d.gio_cung_dt, t = d.tb;
  const thua = doan.filter((x) => x.loai === 'thua'), thieu = doan.filter((x) => x.loai === 'thieu'), khoang = (a) => a.map((x) => `${g[x.a].h}–${g[x.b].h + 1} giờ`).join(' và ');
  const gap = thieu.length && tb > 0 ? Math.max(...thieu.flatMap((x) => g.slice(x.a, x.b + 1).map((k) => k.g / tb))) : 0;
  const y = d.tam_tinh && d.mot_ngay ? 'Ngày chưa kết thúc nên chưa kết luận khung giờ thừa hay thiếu người.' : !g.length ? '' : thua.length && thieu.length ? `Lúc ${khoang(thua)} đông người nhưng ít khách mua; lúc ${khoang(thieu)} mỗi người bán gấp ${fmt(gap, 1)} lần trung bình cả ngày. Nên chuyển bớt người sang giờ đông khách.`
    : thieu.length ? `Lúc ${khoang(thieu)} mỗi người bán gấp ${fmt(gap, 1)} lần trung bình cả ngày; nên thêm người vào giờ này.` : thua.length ? `Lúc ${khoang(thua)} đông người nhưng ít khách mua; nên giảm bớt người ở giờ này.` : 'Số người có mặt đang hợp với lượng khách mua ở mọi khung giờ.';
  const an = d.tam_tinh && d.mot_ngay;
  if (!g.length) return null;
  const top = [...d.ch].filter((x) => n0(x.gio_lech) > 2 && x.xep !== 'tot').sort((a, b) => b.gio_lech - a.gio_lech).slice(0, 4);
  const mx = c ? Math.max(t.gio, c.gio_xua) : 1, cho = n0(t.gio_cho);
  return (
    <div className="ncdh-hai">
      <Khung ten="Số người có mặt và bán theo giờ" y={y} giup="Cột trên: số người có mặt trong từng giờ; vạch vàng là trung bình 4 tuần cùng thứ. Cột dưới: doanh thu của cửa hàng và đội sale chia cho số người có mặt trong giờ đó. Thừa người khi mỗi giờ công làm ra dưới 55% mức trung bình cả ngày, thiếu người khi vượt 135%. Giờ chỉ còn khoảng một người mỗi cửa hàng thì không tính là thừa.">
        <NhipGio g={an ? g.map((x) => ({ ...x, loai: null })) : g} tb={tb} doan={an ? [] : doan} />
      </Khung>
      {c && c.gio_xua > 0 && !an && (
        <Khung ten="Cùng doanh thu, trước đây dùng bao nhiêu giờ công" lop="ncdh-xua" y={Math.abs(n0(c.lech_pt)) < 2 ? 'Số giờ công ngang với trước đây khi bán cùng mức doanh thu.' : `Cùng mức doanh thu, nay dùng ${c.lech_gio > 0 ? 'nhiều' : 'ít'} hơn trước ${fmt(Math.abs(c.lech_gio))} giờ công (${fmt(Math.abs(c.lech_pt), 0)}%).`}
          giup={`Lấy các ngày trong 60 ngày trước có doanh thu tương đương (chênh không quá 15%, nới tới 25% nếu ít ngày), rồi lấy số giờ công ở giữa.${c.so_ngay ? ` Có ${fmt(c.so_ngay)} ngày đủ điều kiện.` : ''}`}>
          <div className="ncdh-xua-cot">
            <div><span>{d.mot_ngay ? 'Ngày này' : 'Kỳ này, mỗi ngày'}</span><i className="nay" style={{ width: (t.gio / mx) * 100 + '%' }}><i style={{ flexGrow: Math.max(0, t.gio - cho) }} />{cho > 0 && <i className="cho" style={{ flexGrow: cho }} />}</i><b>{fmt(t.gio)} giờ</b><em>{fmt(c.nv ?? t.nv)} lượt người</em></div>
            <div><span>Trước đây</span><i className="xua" style={{ width: (c.gio_xua / mx) * 100 + '%' }} /><b>{fmt(c.gio_xua)} giờ</b>{c.nv_xua != null && <em>{fmt(c.nv_xua)} lượt người</em>}</div>
          </div>
          {cho > 0 && <p className="ncdh-cho-gio"><i />{fmt(cho)} giờ đã gửi, đang chờ duyệt, đã tính trong số này.</p>}
          {top.length > 0 && <div className="ncdh-du"><strong>Cửa hàng thừa nhiều giờ công nhất</strong>{top.map((x) => <button type="button" key={x.ma} onClick={() => ctx.moCh(x.ma)}><span>{tenGon(x.ten)}</span><i><i style={{ width: (x.gio_lech / top[0].gio_lech) * 100 + '%' }} /></i><b>+{fmt(x.gio_lech, 1)}</b></button>)}</div>}
          <button type="button" className="ncdh-them" onClick={() => ctx.setThe('ns')}>Mở trang Nhân sự và giờ công<Mui /></button>
        </Khung>)}
    </div>);
}

/* ================= 7. HÀNG BÁN + KHÁCH KHÔNG MUA ================= */
function HangKhach({ d, ctx }) {
  const t = d.tb, o = d.tong.o || [], m = d.moc?.cung_thu, T = o.reduce((s, x) => s + n0(x.dt), 0) || 1, sale = o.filter((x) => /_s$/.test(x.k)).reduce((s, x) => s + n0(x.dt), 0) / T * 100;
  const saleM = m && n0(m.sale_dt) + n0(m.chinh_dt) > 0 ? (m.sale_dt / (n0(m.sale_dt) + n0(m.chinh_dt))) * 100 : null, k = d.tong.khach, coK = n0(k?.phien) >= 50 && k.ly_do?.length > 0, mx = Math.max(1, ...(k?.ly_do || []).map((x) => x.so));
  if (!(o.reduce((s, x) => s + n0(x.dt), 0) > 0)) return null;
  return (
    <div className={coK ? 'ncdh-hai' : ''}>
      <Khung ten="Cơ cấu hàng bán" y={`Hàng sale chiếm ${fmt(sale)}% doanh thu cửa hàng${saleM == null ? '' : ` (trung bình cùng thứ ${fmt(saleM)}%)`}; mỗi đơn trung bình ${fmt(t.spd, 2)} sản phẩm.`}
>
        <Kham o={o} />
        <button type="button" className="ncdh-them" onClick={() => ctx.setThe('hg')}>Mở trang Hàng hóa<Mui /></button>
      </Khung>
      {coK && (
        <Khung ten="Lý do khách không mua" y={k.ly_do?.[0] ? `Lý do nhiều nhất: ${thuong(k.ly_do[0].ten)}.` : ''} giup={`Tính trên ${fmt(k.phien)} lượt khách tại ${fmt(k.so_ch)} cửa hàng có ghi nhận, không đại diện cho cả khu vực.`}>
          <p className="ncdh-chot"><b>{fmt(k.ty_le, 0)}%</b><span>khách vào có mua, theo {fmt(k.so_ch)} cửa hàng có ghi nhận</span></p>
          <div className="ncdh-du ly">{(k.ly_do || []).slice(0, 5).map((x) => <div key={x.ten}><span>{x.ten}</span><i><i style={{ width: (x.so / mx) * 100 + '%' }} /></i><b>{fmt(x.so)}</b></div>)}</div>
        </Khung>)}
    </div>);
}
function GhiChu({ ds }) {
  const [mo, setMo] = useState(false);
  return <div className="ncdh-gc"><button type="button" aria-expanded={mo} onClick={() => setMo((x) => !x)}>Ghi chú về số liệu ({ds.length})<Mui xuong={!mo} /></button>{mo && <ul>{ds.map((x) => <li key={x}>{x}</li>)}</ul>}</div>;
}
