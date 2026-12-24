// NEW - 3.243.0: NHÂN SỰ VÀ GIỜ CÔNG — trả lời "người và giờ công có đang dùng đúng chỗ, đúng lúc không?"
// RPC fn_nc_ns (SQL 402, 411). Doanh thu mỗi giờ công = (cửa hàng + đội sale) / giờ công sơ bộ (đã duyệt + chờ duyệt).
// Người phát trực tiếp TikTok cũng chấm công tại cửa hàng → luôn có cách tính thứ hai, cộng cả TikTok (dt_gio_ca).
// Chỉ nói "dùng nhiều giờ hơn", "nên dời giờ", "xem lại ca" khi CẢ HAI cách tính cùng thấy (máy chủ quyết: gio_kl_lech, cung_dt.kl).
// Tầng: kết luận và số lớn → việc nên làm → vài hình → sức người, chấm công → danh sách cửa hàng, mở ra thấy từng người.
import { Fragment, useMemo, useState } from 'react';
import { useTaiPt, useNho, useHep, fmt, n0, ddmm, trieu, tienChu, congNgay, tenGon, tenDoi as tenDoi1 } from '../chung.js';
import { Khung, SoLon, Lech, DaiLech, AnhNv, ChumAnh, Nhom, KhungCho, Loi, MucLuc, cuonToi, chucVu, TroGiup } from './bo.jsx';
import { HinhTuan, HinhDiem, xuHuongThang, HinhGio, ThanhGio, ThanhChia, CaTheoGio, NhipCh, nghin, tenTT, mauTT, QUAY, DOI, HONG, TT } from './NhanSuHinh.jsx';
import './ncns.css';

const TEN_NHOM = { tiktok: 'Có phát trực tiếp', co_doi: 'Có đội sale', lon: 'Doanh thu cao', vua: 'Doanh thu vừa', nho: 'Doanh thu thấp' };
const tenNhom = (c) => TEN_NHOM[c.co_tt ? 'tiktok' : c.nhom] || '';   // có TikTok đáng kể thì xếp hạng trong nhóm có phát trực tiếp
const tenDoi = (d) => (d ? String(d).split(', ').map(tenDoi1).join(', ') : '');
const dau = (v, le = 0) => (v == null ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '') + fmt(Math.abs(v), le));
const tangGiam = (v) => (Math.abs(v) < 0.5 ? 'gần như không đổi' : (v > 0 ? 'tăng ' : 'giảm ') + fmt(Math.abs(v)) + '%');
const thamNien = (v, den) => { if (!v) return ''; const n = Math.round((new Date(den) - new Date(v)) / 864e5); return n < 31 ? `${Math.max(1, n)} ngày` : n < 365 ? `${Math.floor(n / 30.4)} tháng` : `${fmt(n / 365, n < 1095 ? 1 : 0)} năm`; };

export default function NhanSu({ ctx }) {
  const { user, kv, tu, den, lan } = ctx;
  const [thu, setThu] = useState(0);
  const s = useTaiPt(true, 'fn_nc_ns', { p_token: user.token, p_kv: kv, p_tu: tu, p_den: den }, `${kv}|${tu}|${den}|${lan}|${thu}`);
  if (s.loi) return <Loi chu={s.loi} thuLai={() => setThu((x) => x + 1)} />;
  if (!s.d) return <KhungCho ten="Đang tải nhân sự và giờ công" />;
  if (s.d.trong) return <div className="nc-dang">{s.d.ket_luan}{ctx.den >= ctx.homNay && <button type="button" className="ncns-loc-nut" onClick={() => ctx.datNgay(ctx.homQua)}>Xem ngày hôm qua</button>}</div>;
  return <Trang d={s.d} ctx={ctx} dang={s.dang} />;
}

function Trang({ d, ctx, dang }) {
  const { tb, moc, cung_dt: cd = {}, nguoi, cham_cong: cc = {}, nhip = {}, bien = {}, doi } = d;
  const ct = moc.cung_thu || {}, ts = moc.tu_sale, t11 = moc.t11;
  const ten = tenGon;
  const chMa = useMemo(() => Object.fromEntries(d.ch.map((c) => [c.ma, c])), [d]);
  const tenCh = (ma) => ten(chMa[ma]?.ten || ma);
  const nv = (m, them = {}) => { const x = d.nv?.[m] || {}; return { ma_nv: m, ten: x.t || m, chuc_vu: x.cv, anh: x.a ? (x.a.startsWith('http') ? x.a : d.anh_goc + x.a) : null, ...them }; };
  const [loc, setLoc] = useNho('ns|loc', '');
  const cuon = (k) => { setLoc(k); setTimeout(() => cuonToi('ncns-ds'), 30); };
  const NutCh = ({ ma, phu }) => <button type="button" className="ncns-ch-nut" onClick={() => ctx.moCh(ma)}>{tenCh(ma)}{phu ? <> <em>{phu}</em></> : null}</button>;
  const tenSo = d.mot_ngay ? 'trung bình 4 tuần cùng thứ' : 'trung bình 4 kỳ trước';   // cùng cách gọi với trang Điều hành
  const uoc = d.uoc?.truoc, ghiUoc = d.uoc ? ' Doanh thu cửa hàng trước 01/11 là số ước tính.' : '';   // nguồn trước 01/11/2026 chỉ có giá niêm yết
  const coTt = tb.dt_onl > 0 && tb.dt_gio_ca != null;
  const daDuyet = tb.gio > 0 ? (tb.gio_duyet / tb.gio) * 100 : 0;
  const rong = doi?.rong_gio, them = [
    ...(tb.dt_gio_co && tb.dt_gio_khong ? [{ ten: 'Cửa hàng có đội sale', phu: 'trung bình mỗi giờ công trong kỳ', v: tb.dt_gio_co, mau: HONG }, { ten: 'Cửa hàng không có đội sale', phu: 'trung bình mỗi giờ công trong kỳ', v: tb.dt_gio_khong, mau: HONG }] : [{ ten: 'Một giờ công hiện nay', phu: 'trung bình trong kỳ', v: tb.dt_gio, mau: HONG }]),
    bien.them != null && { ten: 'Thêm một giờ nhân viên cửa hàng', phu: bien.them_thap != null ? `trong khoảng ${nghin(bien.them_thap)} đến ${nghin(bien.them_cao)} nghìn, ${bien.so_ch} cửa hàng không phát trực tiếp, 60 ngày` : `${bien.so_ch} cửa hàng không phát trực tiếp, 60 ngày`, v: bien.them, mau: QUAY, them: true },
    rong != null && { ten: 'Thêm một giờ khi đội sale tới', phu: doi.quay_pt < 0 ? 'đã trừ phần cửa hàng bán ít đi' : 'đã tính cả thay đổi của cửa hàng', v: rong, mau: DOI, them: true }].filter(Boolean);
  const PHU = { thua: (c) => dau(c.gio_lech) + ' giờ', doi_ca: (c) => fmt(c.nhip?.doi) + ' giờ', duyet: (c) => (cc.ch?.find((x) => x.ma === c.ma)?.luot || 0) + ' lượt' };
  const VIEC = { thua: ['Lọc các cửa hàng này', 'thua'], doi_ca: ['Lọc các cửa hàng này', 'doi_ca'], duyet: ['Lọc các cửa hàng này', 'duyet'] };

  return (
    <div className={'nc-trang ncns' + (dang ? ' dang' : '')}>
      <MucLuc ds={[['ns-tq', 'Tổng quan'], d.viec?.length > 0 && ['ns-viec', 'Việc nên làm'], nhip.gio?.length > 0 && ['ns-gio', 'Người theo giờ'], ['ns-xu', 'Xu hướng'], ['ns-them', doi ? 'Thêm giờ công, đội sale' : 'Thêm giờ công'], ['ncns-nguoi', 'Nghỉ và chấm công'], ['ncns-ds', 'Từng cửa hàng']].filter(Boolean)} />
      <section className="ncns-dau" id="ns-tq" data-muc>
        <div className="ncns-chinh">
          <span className="nc-so-ten">Doanh thu mỗi giờ công<TroGiup chu="Doanh thu của cửa hàng cộng doanh thu đội sale đứng bán tại cửa hàng, chia cho giờ công sơ bộ (đã duyệt và đã gửi chờ duyệt). Giờ công tính từ lúc chấm vào tới lúc chấm ra, chưa trừ giờ nghỉ giữa ca. Nhân viên phát trực tiếp TikTok cũng chấm công tại cửa hàng, nên có thêm cách tính thứ hai, cộng cả doanh thu TikTok của cửa hàng. Trang này chỉ kết luận dùng nhiều giờ hơn, nên dời giờ hay xem lại ca khi cả hai cách tính cùng cho thấy." /></span>
          <b>{nghin(tb.dt_gio)}<i>nghìn đồng</i></b>
          <span className="nc-so-lech"><Lech a={tb.dt_gio} b={ct.dt_gio} ten={'so với ' + tenSo} />{t11 && <Lech a={tb.dt_gio} b={t11.dt_gio} ten="so với trung bình tháng 11" />}{ts && <Lech a={tb.dt_gio} b={ts.dt_gio} ten="so với trung bình từ 08/12" />}</span>
          {coTt && <div className="ncns-ca2"><span>Tính cả TikTok của cửa hàng</span><b>{nghin(tb.dt_gio_ca)}<i>nghìn đồng</i></b><Lech a={tb.dt_gio_ca} b={ct.dt_gio_ca} ten={'so với ' + tenSo} /></div>}
          <p>{tb.don_gio ? `Cứ 10 giờ công bán được ${fmt(tb.don_gio * 10, 1)} đơn${t11?.don_gio ? `, tháng 11 là ${fmt(t11.don_gio * 10, 1)} đơn` : ''}.` : ''}{tb.dt_onl > 0 ? ` TikTok bán ${tienChu(tb.dt_onl)}${d.mot_ngay ? '' : ' mỗi ngày'} ở ${fmt(tb.ch_onl)} cửa hàng.` : ''}{d.tam_tinh ? ' Hôm nay chưa hết ngày: số liệu tạm tính.' : ''}</p>
        </div>
        <SoLon ten={'Giờ công sơ bộ' + (d.mot_ngay ? '' : ' mỗi ngày')} so={fmt(tb.gio)} donVi="giờ" lech={d.tam_tinh ? [] : [{ a: tb.gio, b: ct.gio, ten: 'so với ' + (d.mot_ngay ? 'trung bình cùng thứ' : tenSo), nguoc: true }]}
          phu={<><span className="ncns-duyet"><i style={{ width: daDuyet + '%' }} /></span>Đã duyệt {fmt(tb.gio_duyet)} · chờ duyệt {fmt(tb.gio_cho)}{tb.gio_chua > 0 ? <em> · chưa giải trình {fmt(tb.gio_chua)} (không tính)</em> : null}</>} />
        <SoLon ten={'Người làm ' + (d.mot_ngay ? 'trong ngày' : 'mỗi ngày')} so={fmt(tb.nv)} donVi="người" lech={d.tam_tinh ? [] : [{ a: tb.nv, b: ct.nv, ten: 'so với ' + (d.mot_ngay ? 'trung bình cùng thứ' : tenSo), nguoc: true }]}
          phu={tb.nv_doi > 0 ? <>{fmt(tb.nv_quay)} người cửa hàng · {fmt(tb.nv_doi)} người đội sale tại {fmt(tb.ch_doi)} cửa hàng</> : <>Trung bình {fmt(nguoi.ca_tb, 1)} giờ có mặt mỗi ca</>} />
        <SoLon ten={cd.kl === 'kem' ? 'Dùng nhiều giờ hơn trước' : cd.kl === 'tot' ? 'Dùng ít giờ hơn trước' : 'Giờ công so với trước'} so={cd.lech == null ? '—' : cd.kl === 'kem' || cd.kl === 'tot' ? fmt(Math.abs(cd.lech)) : dau(cd.lech)} donVi="giờ mỗi ngày"
          giup={'So mỗi cửa hàng với chính cửa hàng đó: lấy những ngày trong 60 ngày trước bán được gần bằng (chênh không quá 15%, ít ngày quá thì 25%, tối thiểu 5 ngày), cùng có hoặc cùng không có đội sale, rồi xem khi đó dùng bao nhiêu giờ công. Làm hai lần: một lần theo doanh thu cửa hàng và đội sale, một lần cộng thêm TikTok. Cả hai lần đều thấy tăng thì mới nói là dùng nhiều giờ hơn.' + ghiUoc}
          phu={cd.lech == null ? (d.tam_tinh ? 'Có khi hết ngày' : 'Chưa đủ ngày để so') : <>So với 60 ngày trước, khi bán được như nhau: {tangGiam(cd.lech_pt)}{cd.lech_pt_ca != null ? `, tính cả TikTok ${tangGiam(cd.lech_pt_ca)}` : ''}{cd.don_pt != null ? `, theo số đơn ${tangGiam(cd.don_pt)}` : ''}. {cd.kl === 'tt' ? 'Một phần giờ công dùng cho phát trực tiếp, chưa thể nói là dùng dư.' : `Bằng công của ${fmt(Math.abs(n0(cd.ca)))} người; ${cd.ch_thua} trong ${cd.so_ch} cửa hàng tăng rõ ở cả hai cách tính.`}</>} />
      </section>

      {d.viec?.length > 0 && (
        <Khung id="ns-viec" ten="Việc nên làm" lop="ncns-viec">
          <ol>{d.viec.map((v) => (
            <li key={v.k}><div><b>{v.tieu}</b><span>{v.chu}</span></div>
              <div className="ncns-viec-ch">{(v.ma_ch || []).slice(0, 3).map((m) => <NutCh key={m} ma={m} phu={PHU[v.k]?.(chMa[m] || {})} />)}
                {VIEC[v.k] && <button type="button" className="ncns-loc-nut" onClick={() => cuon(VIEC[v.k][1])}>{VIEC[v.k][0]}</button>}
                {v.k === 'nghi' && nguoi.can_nghi?.length > 0 && <button type="button" className="ncns-loc-nut" onClick={() => cuonToi('ncns-nguoi')}>Xem danh sách người</button>}</div></li>))}</ol>
        </Khung>)}

      {nhip.gio?.length > 0 && <Khung id="ns-gio" ten="Giờ đông khách có đủ người không" y={cauNhip(nhip) + (d.tam_tinh && d.mot_ngay ? ` Hôm nay chưa hết ngày nên hình lấy ${ddmm(nhip.ngay_tu)} – ${ddmm(nhip.ngay_den)}.` : '')}
        giup="Số người nên có: giữ nguyên tổng giờ công của từng cửa hàng, giờ nào mở cửa cũng có ít nhất một người, phần còn lại chia nhiều hơn cho giờ bán được nhiều (tính từ 28 ngày gần nhất của chính cửa hàng đó). Giờ đang phát trực tiếp không tính là thừa người; cửa hàng bán TikTok nhiều mà chưa rõ giờ phát thì không đưa vào phần nên dời. Con số này để tìm chỗ thừa thiếu, không phải định mức."><HinhGio gio={nhip.gio} tu={nhip.doi_gio >= 5 ? nhip.tu : ''} den={nhip.doi_gio >= 5 ? nhip.den : ''} /></Khung>}

      <div className="nc-2" id="ns-xu" data-muc>
        {d.tuan?.length > 2 && <Khung gap="ns-tuan" ten="Doanh thu mỗi giờ công trong 12 tuần qua" y={cauTuan(d.tuan, t11)} giup={`Mỗi điểm là 7 ngày liền: doanh thu cửa hàng cộng đội sale, chia cho giờ công sơ bộ. Đường cam cộng thêm doanh thu TikTok của cửa hàng (đủ số từ 01/10/2026).${d.uoc ? ' ' + d.uoc.chu : ''}`}
          phai={<GiaiGio ca={d.tuan.some((t) => t.dt_gio_ca != null && t.dt_onl > 0)} />}><HinhTuan tuan={d.tuan} uoc={uoc} /></Khung>}
        {d.diem?.length > 20 && <Khung gap="ns-diem" ten="Cùng doanh thu, giờ công đang tăng hay giảm" y={cauDiem(d.diem)}
          giup={'Mỗi chấm là một ngày của cả khu vực trong 12 tuần, gồm cả giờ công của đội sale. Câu kết luận đã kiểm thêm một lần với doanh thu tính cả TikTok. Hình này để thấy xu hướng theo tháng. Số giờ dùng nhiều hơn hay ít hơn nằm ở ô đầu trang, tính riêng từng cửa hàng rồi cộng lại.' + ghiUoc}><HinhDiem diem={d.diem} uoc={uoc} /></Khung>}
      </div>

      <div className={doi ? 'nc-2' : ''} id="ns-them" data-muc>
        <Khung gap="ns-them" ten="Thêm giờ công thì bán thêm được bao nhiêu" y={cauThem(bien, rong, tb.dt_gio)}
          giup={'Nhân viên cửa hàng: chỉ xét cửa hàng không phát trực tiếp đáng kể, so ngày nhiều giờ công với ngày ít giờ công của cùng một cửa hàng, đã trừ phần cả khu vực cùng tăng hoặc cùng giảm hôm đó. Đội sale: phần bán thêm khi có đội, đã trừ phần cửa hàng bán ít đi, chia cho số giờ công tăng thêm. Hình theo tuần: nhân viên cửa hàng không tính nơi không có nhân viên cửa hàng chấm công, đội sale không tính nơi đội chưa có giờ công hợp lệ. Số liệu cho thấy hai việc đi cùng nhau, chưa chứng minh cái này gây ra cái kia.' + ghiUoc}>
          <ThanhGio ds={them} />
          {cauDoi(d.tuan) && <p className="ncns-ghi">{cauDoi(d.tuan)}</p>}
          {bien.hai && <p className="ncns-ghi">Ở {bien.hai.so_ch} cửa hàng có cả ngày một người và ngày hai người trực: giờ công tăng {fmt(bien.hai.gio_pt)}%, doanh thu cửa hàng {bien.hai.dt_pt >= 0 ? 'tăng' : 'lại giảm'} {fmt(Math.abs(bien.hai.dt_pt))}%; {bien.hai.ch_tang} cửa hàng bán được nhiều hơn vào ngày hai người.</p>}
        </Khung>
        {doi && <KhungDoi doi={doi} NutCh={NutCh} ghiUoc={ghiUoc} />}
      </div>

      <div className="nc-2" id="ncns-nguoi" data-muc>
        <SucNguoi nguoi={nguoi} d={d} nv={nv} tenCh={tenCh} />
        <div className="ncns-cot">
          <KinhNghiem nguoi={nguoi} NutCh={NutCh} den={d.den} />
          <ChamCong cc={cc} tb={tb} NutCh={NutCh} loc={() => cuon('duyet')} />
        </div>
      </div>

      <DanhSach d={d} ctx={ctx} nv={nv} ten={ten} loc={loc} setLoc={setLoc} />
    </div>);
}
const GiaiGio = ({ ca }) => <div className="ncns-giai">{ca && <><span><i className="net" style={{ '--m': HONG }} />Cửa hàng và đội sale</span><span><i className="net" style={{ '--m': TT }} />Tính cả TikTok</span></>}<span><i style={{ '--m': QUAY }} />Giờ của cửa hàng</span><span><i style={{ '--m': DOI }} />Giờ của đội sale</span></div>;

// so với tháng 11 (thực thu trọn tháng); kỳ xem nằm trong hoặc trước tháng 11 thì so với 4 khối 7 ngày liền trước
function cauTuan(tuan, t11) {
  const z = tuan[tuan.length - 1], cu = tuan.slice(-5, -1); if (!t11 && cu.length < 2) return '';
  const tb = (k) => cu.reduce((s, t) => s + n0(t[k]), 0) / cu.length;
  const m = t11 || { gio: tb('gio'), dt_diem: tb('dt_diem'), dt_gio: tb('dt_diem') / tb('gio'), dt_gio_ca: cu.every((t) => t.dt_gio_ca != null) ? cu.reduce((s, t) => s + t.dt_gio_ca * t.gio, 0) / cu.reduce((s, t) => s + t.gio, 0) : null }, pt = (z.dt_gio / m.dt_gio - 1) * 100;
  const p2 = z.dt_gio_ca && m.dt_gio_ca && z.dt_onl > 0 ? (z.dt_gio_ca / m.dt_gio_ca - 1) * 100 : null, ca = p2 == null ? '' : `; tính cả TikTok là ${nghin(z.dt_gio_ca)} nghìn, ${Math.abs(p2) < 1 ? 'không đổi' : `${p2 > 0 ? 'cao' : 'thấp'} hơn ${fmt(Math.abs(p2))}%`}`;
  return `7 ngày tới ${ddmm(z.den)}, mỗi giờ công bán được ${nghin(z.dt_gio)} nghìn đồng, ${Math.abs(pt) < 1 ? 'ngang' : `${pt > 0 ? 'cao' : 'thấp'} hơn ${fmt(Math.abs(pt))}% so với`} trung bình ${t11 ? 'tháng 11' : '4 tuần trước đó'} (${nghin(m.dt_gio)} nghìn)${ca}: giờ công ${tangGiam((z.gio / m.gio - 1) * 100)}, doanh thu cửa hàng và đội sale ${tangGiam((z.dt_diem / m.dt_diem - 1) * 100)}.`;
}
function cauDiem(diem) {
  const x = xuHuongThang(diem); if (!x) return 'Mỗi chấm là một ngày của cả khu vực: càng cao là dùng càng nhiều giờ công.';
  const y = xuHuongThang(diem.filter((q) => q.ca != null).map((q) => ({ ...q, dt: q.ca }))), nua = y && y.cuoi === x.cuoi ? y.pt : null;   // làm lại với doanh thu tính cả TikTok
  const cu = 'tháng ' + x.cu.join(' và ').replace(/ và (?=.* và )/g, ', '), dau = `Ở cùng mức doanh thu, các ngày tháng ${x.cuoi} `;
  if (x.pt >= 60 && nua != null && nua < 60) return `${dau}nằm cao hơn ${cu}, nhưng tính cả TikTok thì chưa thấy rõ: một phần giờ công dùng cho phát trực tiếp.`;
  if (x.pt >= 60 && nua == null) return `${dau}phần lớn nằm cao hơn ${cu}; chưa đủ số TikTok để kiểm lại.`;
  if (x.pt <= 40 && (nua == null || nua > 40)) return `${dau}chưa khác rõ so với ${cu}.`;
  return x.pt >= 90 && nua >= 90 ? `${dau}nằm cao hơn hẳn ${cu}, kể cả khi tính thêm TikTok: bán được như nhau nhưng dùng nhiều giờ công hơn.` : x.pt >= 60 ? `${dau}phần lớn nằm cao hơn ${cu}, kể cả khi tính thêm TikTok.`
    : x.pt <= 10 ? `${dau}nằm thấp hơn hẳn ${cu}: bán được như nhau mà dùng ít giờ công hơn.` : x.pt <= 40 ? `${dau}phần lớn nằm thấp hơn ${cu}.` : `${dau}nằm lẫn với ${cu}: số giờ công chưa đổi rõ.`;
}
function cauNhip(n) {
  const g = n.gio.filter((x) => x.h >= 8 && x.h <= 21); if (!g.length) return '';
  const cao = g.reduce((a, x) => (x.dt_g > a.dt_g ? x : a)), thap = g.filter((x) => x.ng_pt > 4).reduce((a, x) => (x.dt_g < a.dt_g ? x : a), cao);
  return `Một giờ công lúc ${cao.h} giờ bán được ${nghin(cao.dt_g)} nghìn đồng, lúc ${thap.h} giờ chỉ ${nghin(thap.dt_g)} nghìn.` + (n.doi_gio >= 5 && n.tu && n.den ? ` Nên dời khoảng ${fmt(n.doi_gio)} giờ công${n.ngay_tu && n.ngay_tu === n.ngay_den ? '' : ' mỗi ngày'} từ ${n.tu} sang ${n.den} ở ${n.so_ch} cửa hàng, tổng giờ công giữ nguyên.` : ' Cách xếp người đang khá khớp với giờ bán được nhiều.');
}

function cauThem({ them, them_thap: a, them_cao: z }, rong, tb) {
  if (them == null) return '';
  const q = them <= tb * 0.1 ? 'Thêm giờ công của nhân viên cửa hàng hầu như không bán thêm được' : them < tb * 0.5 ? `Thêm giờ công của nhân viên cửa hàng bán thêm được rất ít: mỗi giờ ${a != null && a > 0 ? `khoảng ${nghin(a)}–${nghin(z)}` : `khoảng ${nghin(them)}`} nghìn đồng` : `Mỗi giờ công thêm của nhân viên cửa hàng đi cùng khoảng ${nghin(them)} nghìn đồng doanh thu`;
  return q + (rong != null ? `; mỗi giờ thêm khi đội sale tới được khoảng ${nghin(rong)} nghìn.` : '.');
}

// đội sale bán được bao nhiêu mỗi giờ công: 7 ngày gần nhất so với khối 7 ngày xa nhất trong 12 tuần
function cauDoi(tuan) {
  const t = (tuan || []).filter((x) => x.dt_gio_doi), a = t[0], z = t[t.length - 1]; if (!a || a === z) return '';
  return `Mỗi giờ công của đội sale 7 ngày tới ${ddmm(z.den)} bán được ${nghin(z.dt_gio_doi)} nghìn đồng; 7 ngày tới ${ddmm(a.den)} là ${nghin(a.dt_gio_doi)} nghìn.`;
}
function KhungDoi({ doi, NutCh, ghiUoc }) {
  const [het, setHet] = useState(false);
  const ds = [...(doi.ds || [])].sort((a, b) => (a.sau - a.mong) - (b.sau - b.mong));
  return (
    <Khung gap="ns-doi" ten="Khi có đội sale, cửa hàng bán ra sao" y={(doi.giam * 2 >= doi.so ? `${doi.giam} trong ${doi.so} cửa hàng bán ít đi khi có đội sale, tính chung ${tangGiam(doi.quay_pt)}: có thể đội sale đã hút khách của cửa hàng.` : `${doi.so - doi.giam} trong ${doi.so} cửa hàng vẫn giữ hoặc tăng doanh thu khi có đội sale, tính chung ${tangGiam(doi.quay_pt)}.`)}
      giup={'So doanh thu của cửa hàng, không tính đội sale, 14 ngày trước khi đội tới với những ngày có đội (tối đa 21 ngày), đã tính phần tăng giảm chung của các cửa hàng không có đội. Cửa hàng bán ít đi có thể do khách mua của đội sale, hoặc do đơn hàng được ghi cho đội; số liệu chưa tách được hai trường hợp này.' + ghiUoc}>
      <table className="ncns-bang nho"><thead><tr><th>Cửa hàng</th><th className="g">Nếu không có đội sale</th><th className="g">Khi có đội sale</th><th className="lech">Thay đổi</th></tr></thead>
        <tbody>{ds.slice(0, het ? 40 : 5).map((x) => <tr key={x.ma}><td className="ten"><NutCh ma={x.ma} phu={'từ ' + ddmm(x.toi)} /></td><td className="g">{trieu(x.mong)}</td><td className="g">{trieu(x.sau)}</td><td className="lech"><DaiLech v={x.pt} max={100} /></td></tr>)}</tbody></table>
      <p className="ncns-ghi">Doanh thu của riêng cửa hàng, triệu đồng mỗi ngày; giảm nhiều nhất xếp trước.{ds.length > 5 && <button type="button" className="ncns-loc-nut" onClick={() => setHet((x) => !x)}>{het ? 'Thu gọn' : `Xem đủ ${ds.length} cửa hàng`}</button>}</p>
    </Khung>);
}

const MAU_CHUOI = ['#CFE3E2', '#9CC8C5', '#E8D9B8', '#CBA45A', '#E08A5B', '#C23A3F'], TEN_CHUOI = ['Dưới 7 ngày', '7–13 ngày', '14–20 ngày', '21–29 ngày', '30–59 ngày', 'Từ 60 ngày'];
function SucNguoi({ nguoi, d, nv, tenCh }) {
  const hep = useHep(), toi = hep ? 4 : 10, [het, setHet] = useState(false); const c = nguoi.chuoi || {}, ds = nguoi.can_nghi || [];
  return (
    <Khung ten="Ai làm liên tục chưa có ngày nghỉ" y={c.c21 > 0 ? `${c.c30} người đã làm từ 30 ngày liền trở lên, trong đó ${c.c60} người từ 60 ngày; mỗi ca trung bình ${fmt(nguoi.ca_tb, 1)} giờ có mặt.` : 'Không có ai làm liên tục từ 21 ngày trở lên.'}
      giup="Số ngày liền có tổng giờ chấm công từ 4 giờ trở lên tại cửa hàng, tính tới ngày cuối của kỳ xem và nhìn lại tối đa 120 ngày. Danh sách để bố trí nghỉ, không phải để xếp hạng.">
      <ThanhChia donVi=" người" ds={TEN_CHUOI.map((t, i) => ({ ten: t, mau: MAU_CHUOI[i], v: n0(nguoi.phan_bo?.find((x) => x.k === i + 1)?.so) })).map((x) => ({ ...x, chu: fmt(x.v) }))} />
      {ds.length > 0 && <ul className="ncns-nguoi">{ds.slice(0, het ? 24 : toi).map((x) => { const p = nv(x.m); return (
        <li key={x.m}><AnhNv nv={p} co={40} phu={`Làm ${x.chuoi} ngày liền · ${tenCh(x.ma)}`} /><div><b>{p.ten}</b><span>{tenCh(x.ma)}</span></div><em>{x.chuoi >= 120 ? '120+' : x.chuoi}<small>ngày</small></em></li>); })}</ul>}
      {ds.length > toi && <button type="button" className="ncns-loc-nut" onClick={() => setHet((x) => !x)}>{het ? 'Thu gọn' : `Xem ${ds.length} người lâu nhất`}</button>}
    </Khung>);
}

const MAU_THAM = ['#D6006C', '#E79AC1', '#CBA45A', '#3FB6A8', '#1E5F63', '#B9C1C9'], TEN_THAM = ['Dưới 1 tháng', '1–3 tháng', '3–12 tháng', '1–3 năm', 'Trên 3 năm', 'Chưa rõ'];
function KinhNghiem({ nguoi, NutCh }) {
  const moi = nguoi.tham?.find((x) => x.k === 1), mot = nguoi.mot_nguoi || [], thay = nguoi.thay || [];
  return (
    <Khung gap="ns-kn" ten="Kinh nghiệm của người đứng bán" y={moi ? `${fmt(moi.gio_pt)}% giờ công do người vào làm dưới 1 tháng đảm nhận (${moi.so} trong ${nguoi.so} người).` : 'Không có người mới dưới 1 tháng.'}>
      <ThanhChia donVi="% giờ công" ds={(nguoi.tham || []).map((x) => ({ ten: TEN_THAM[x.k - 1], mau: MAU_THAM[x.k - 1], v: n0(x.gio_pt), chu: fmt(x.gio_pt) + '%' }))} />
      {thay.length > 0 && <div className="ncns-dong"><b>Đổi người nhiều trong 14 ngày<TroGiup chu="Cửa hàng có từ 5 người khác nhau thay phiên trong 14 ngày và số người gấp từ 3 lần số người mỗi ngày (không tính đội sale). Số sau tên là số người khác nhau." /></b><div>{thay.slice(0, 5).map((x) => <NutCh key={x.ma} ma={x.ma} phu={x.nguoi + ' người'} />)}</div></div>}
      {mot.length > 0 && <div className="ncns-dong"><b>Chỉ một người trực cả ngày</b><div>{mot.slice(0, 5).map((x) => <NutCh key={x.ma} ma={x.ma} phu={x.sn > 1 ? x.sn + ' ngày' : ''} />)}{mot.length > 5 && <span className="ncns-them">và {mot.length - 5} cửa hàng khác</span>}</div></div>}
    </Khung>);
}

function ChamCong({ cc, tb, NutCh, loc }) {
  const t = n0(cc.cho_luot) + n0(cc.chua_luot), pt = tb.gio + tb.gio_chua > 0 ? (tb.gio_duyet / (tb.gio + tb.gio_chua)) * 100 : 0;
  return (
    <Khung gap="ns-cc" ten="Chấm công chưa xong" y={t ? `${t} lượt chưa xong, lâu nhất từ ${ddmm(cc.cu)}: ${cc.cho_luot} lượt chờ duyệt (${fmt(cc.cho_gio)} giờ), ${cc.chua_luot} lượt chưa giải trình.` : 'Không còn lượt chấm công nào chờ duyệt hay chưa giải trình.'}
      giup="Giờ chờ duyệt (nhân viên đã gửi giải trình hoặc bổ sung) được tính vào số sơ bộ. Giờ chưa giải trình, thiếu giờ vào hoặc thiếu giờ ra không được tính.">
      <p className="ncns-ghi">Trong kỳ xem, {fmt(pt, 1)}% giờ công đã được duyệt.</p>
      {t > 0 && <div className="ncns-dong"><b>Nhiều lượt nhất</b><div>{(cc.ch || []).slice(0, 5).map((x) => <NutCh key={x.ma} ma={x.ma} phu={x.luot + ' lượt'} />)}<button type="button" className="ncns-loc-nut" onClick={loc}>Lọc trong danh sách</button></div></div>}
    </Khung>);
}

const thuaRo = (c) => c.gio_kl_lech === 'kem';   // máy chủ quyết: cả hai cách tính đều thấy dùng nhiều giờ hơn
const khacCa = (c) => c.dt_gio_ca != null && c.dt_gio > 0 && (c.co_tt || c.dt_gio_ca / c.dt_gio > 1.05);
const LOC = [['', 'Tất cả', () => true], ['thua', 'Dùng nhiều giờ hơn trước', thuaRo], ['doi_ca', 'Nên dời ca', (c) => n0(c.nhip?.doi) >= 4], ['mot', 'Có ngày một người trực', (c) => c._mot], ['duyet', 'Chấm công chưa xong', (c) => c._treo > 0]];
const COT = [['dt_diem', 'Doanh thu', 'g'], ['gio', 'Giờ công', 's'], ['gio_lech', 'So với trước', 's'], ['dt_gio', 'Nghìn đồng mỗi giờ công', 's'], ['ss_nhom', 'So cửa hàng cùng cỡ', 'lech']];
function DanhSach({ d, ctx, nv, ten, loc, setLoc }) {
  const [xep, setXep] = useNho('ns|xep', ['dt_diem', -1]), [mo, setMo] = useNho('ns|mo', ''), [het, setHet] = useNho('ns|het', false), hep = useHep(), TOI = hep ? 6 : 10;
  const treo = useMemo(() => Object.fromEntries((d.cham_cong?.ch || []).map((x) => [x.ma, x.luot])), [d]);
  const mot = useMemo(() => new Set((d.nguoi?.mot_nguoi || []).map((x) => x.ma)), [d]);
  const tat = useMemo(() => d.ch.map((c) => ({ ...c, _mot: mot.has(c.ma), _treo: treo[c.ma] || (n0(c.gio_cho) > 0 || n0(c.gio_chua) > 0 ? 1 : 0) })), [d, treo, mot]);
  const f = LOC.find((x) => x[0] === loc) || LOC[0], ds = tat.filter(f[2]).sort((a, b) => { const x = a[xep[0]], y = b[xep[0]]; return (x == null) - (y == null) || (x > y ? 1 : x < y ? -1 : 0) * xep[1]; });
  const hien = het ? ds : ds.slice(0, TOI), T = (k) => ds.reduce((s, c) => s + n0(c[k]), 0), max = Math.max(20, ...tat.map((c) => Math.min(120, Math.abs(n0(c.ss_nhom)))));
  const nut = ([k, t, l]) => <th key={k} className={l} aria-sort={xep[0] === k ? (xep[1] < 0 ? 'descending' : 'ascending') : 'none'}><button type="button" onClick={() => setXep(xep[0] === k ? [k, -xep[1]] : [k, -1])}>{t}<i>{xep[0] === k ? (xep[1] < 0 ? '↓' : '↑') : ''}</i></button></th>;
  return (
    <Khung id="ncns-ds" ten="Từng cửa hàng" lop="ncns-ds" y={`Bấm một dòng để xem từng người và giờ bán của cửa hàng.${d.mot_ngay ? '' : ' Số là trung bình mỗi ngày.'}`}
      giup="Doanh thu gồm cửa hàng và đội sale. So với trước: cùng bán được như vậy, cửa hàng dùng nhiều hay ít giờ công hơn 60 ngày trước. So cửa hàng cùng cỡ: doanh thu mỗi giờ công trong 28 ngày gần nhất so với mức ở giữa của nhóm (nhóm có đội sale; nhóm không có đội chia theo doanh thu cao, vừa, thấp). Cửa hàng có TikTok từ 15% doanh thu trở lên chỉ so với nhau, tính cả TikTok. Số giờ dùng nhiều hơn chỉ tô đỏ khi cả hai cách tính cùng cho thấy."
      phai={<Nhom nhan="Lọc cửa hàng" v={loc} chon={(k) => { setLoc(k); setMo(''); }} ds={LOC.map(([k, t, fn]) => [k, `${t} ${tat.filter(fn).length}`])} />}>
      {!ds.length ? <p className="ncns-ghi">Không có cửa hàng nào thuộc nhóm này.</p> : (
      <table className="ncns-bang chinh">
        <thead><tr><th className="so">#</th><th>Cửa hàng</th><th className="nguoi">Người làm</th>{COT.map(nut)}</tr></thead>
        <tbody>
          <tr className="tong"><td className="so" /><td>Tổng {ds.length} cửa hàng</td><td className="nguoi">{fmt(T('nv'))} người</td><td className="g" data-t="Doanh thu">{trieu(T('dt_diem'))} tr</td><td className="s" data-t="Giờ công">{fmt(T('gio'))}</td><td className="s" data-t="So với trước">{dau(T('gio_lech'))}</td><td className="s" data-t="Mỗi giờ công">{T('gio') ? nghin(T('dt_diem') / T('gio')) : '—'}</td><td className="lech" /></tr>
          {hien.map((c, i) => (
            <Fragment key={c.ma}>
              <tr className={'dong' + (mo === c.ma ? ' mo' : '')} onClick={() => setMo(mo === c.ma ? '' : c.ma)}>
                <td className="so">{i + 1}</td>
                <td className="ten"><button type="button" aria-expanded={mo === c.ma}><b>{ten(c.ten)}</b></button><span>{c.doi ? tenDoi(c.doi) : tenNhom(c)}{c.doi_che_do === 'moi_toi' ? ' mới tới' : c.doi_che_do === 'vua_roi' ? ', đội sale vừa rời' : ''}{c.co_tt ? <em>Một phần giờ công dùng cho phát trực tiếp</em> : null}</span></td>
                <td className="nguoi"><div>{c.ns && <ChumAnh ds={c.ns.map((p) => nv(p.m, { gio: p.g, gio_cho: p.gc }))} toi={3} co={hep ? 32 : 30} />}<em>{fmt(c.nv, d.mot_ngay || Number.isInteger(c.nv) ? 0 : 1)}</em></div></td>
                <td className="g" data-t="Doanh thu"><b>{trieu(c.dt_diem)}</b>{c.dt_doi ? <small>đội {trieu(c.dt_doi)}</small> : null}{c.dt_onl ? <small title="TikTok của cửa hàng, tính riêng">TikTok {trieu(c.dt_onl)}</small> : null}</td>
                <td className="s" data-t="Giờ công"><b>{fmt(c.gio, 1)}</b>{c.gio_cho || c.gio_chua ? <small className="cam">{c.gio_cho ? `chờ ${fmt(c.gio_cho, 1)}` : `chưa tính ${fmt(c.gio_chua, 1)}`}</small> : null}</td>
                <td className="s" data-t="So với trước"><b className={thuaRo(c) ? 'xau' : c.gio_kl_lech === 'tot' ? 'tot' : ''}>{c.gio_lech == null ? '—' : dau(c.gio_lech, 1)}</b>{c.gio_xua != null ? <small>trước {fmt(c.gio_xua, 0)}</small> : <small>chưa đủ ngày</small>}{c.co_tt && c.gio_lech_ca != null ? <small className="ncns-tt">cả TikTok {dau(c.gio_lech_ca, 1)}</small> : null}</td>
                <td className="s" data-t="Mỗi giờ công"><b>{nghin(c.dt_gio)}</b>{c.dt_gio_moc ? <Lech a={c.dt_gio} b={c.dt_gio_moc} /> : null}{khacCa(c) ? <small className="ncns-tt">cả TikTok {nghin(c.dt_gio_ca)}</small> : null}</td>
                <td className="lech" data-t="So cửa hàng cùng cỡ"><DaiLech v={c.ss_nhom} max={max} chu={`${nghin(c.dt_gio_28)} nghìn mỗi giờ${c.co_tt ? ', tính cả TikTok' : ''}, 28 ngày`} />{c.hang ? <small>hạng {c.hang} / {c.so_nhom}<em> · {tenNhom(c).toLowerCase()}</em></small> : null}</td>
              </tr>
              {mo === c.ma && <tr className="chi-tiet"><td colSpan={8}><ChiTiet c={c} d={d} nv={nv} ctx={ctx} /></td></tr>}
            </Fragment>))}
        </tbody>
      </table>)}
      {ds.length > TOI && <button type="button" className="ncns-loc-nut giua" aria-expanded={het} onClick={() => setHet((x) => !x)}>{het ? `Thu gọn còn ${TOI} cửa hàng` : `Xem đủ ${ds.length} cửa hàng`}</button>}
    </Khung>);
}

// 16 cờ 0/1 của giờ 7–22 → "9–11 giờ, 19–22 giờ"
function khungPhat(p) { const k = []; p.forEach((v, i) => { if (!v) return; const z = k[k.length - 1]; if (z && z[1] === i + 7) z[1] = i + 8; else k.push([i + 7, i + 8]); }); return k.map(([a, b]) => `${a}–${b} giờ`).join(', '); }

function ChiTiet({ c, d, nv, ctx }) {
  const hep = useHep();
  const ds = (c.ns || []).map((p) => ({ ...p, ho: d.nv?.[p.m] || {}, nv: nv(p.m, { gio: p.g, gio_cho: p.gc }) }));
  const cau = [
    c.gio_lech != null && thuaRo(c) && `Khi bán được như vậy, trước đây cửa hàng dùng khoảng ${fmt(c.gio_xua)} giờ công với ${fmt(c.nv_xua, 0)} người; nay ${fmt(c.gio)} giờ với ${fmt(c.nv, d.mot_ngay ? 0 : 1)} người (so với ${c.so_ngay_mau} ngày tương tự)${c.co_tt ? '; tính cả TikTok cũng vậy' : ''}.`,
    c.gio_kl_lech === 'tt' && `So với những ngày bán tương tự, cửa hàng dùng nhiều hơn khoảng ${fmt(c.gio_lech)} giờ công, nhưng một phần giờ công dùng cho phát trực tiếp nên chưa thể nói là dùng dư.`,
    c.co_tt && c.dt_gio_ca != null && `TikTok chiếm ${fmt(c.tt_pt)}% doanh thu 28 ngày qua. Tính cả TikTok, mỗi giờ công bán được ${nghin(c.dt_gio_ca)} nghìn đồng${c.dt_gio_ca_moc ? `; ${d.mot_ngay ? 'trung bình 4 tuần cùng thứ' : 'trung bình 4 kỳ trước'} là ${nghin(c.dt_gio_ca_moc)} nghìn` : ''}.`,
    c.nhip?.phat && `Giờ phát trực tiếp: ${khungPhat(c.nhip.phat)}.`,
    c.nhip?.chua_ro && 'Chưa rõ giờ phát trực tiếp nên chưa đề nghị dời giờ công.',
    n0(c.nhip?.doi) >= 2 && c.nhip.tu && c.nhip.den && `Nên dời khoảng ${fmt(c.nhip.doi, 0)} giờ công mỗi ngày từ ${c.nhip.tu} sang ${c.nhip.den}.`,
    c.doi && n0(c.nv_quay) < 0.5 && 'Không có nhân viên cửa hàng chấm công: đội sale trông cửa hàng.',
    c.doi && n0(c.dt_gio_quay) > 0 && n0(c.dt_gio_doi) > 0 && `Mỗi giờ công của nhân viên cửa hàng bán được ${nghin(c.dt_gio_quay)} nghìn đồng, của đội sale ${nghin(c.dt_gio_doi)} nghìn.`,
    c.nv > 0 && c.nv <= 1.05 && c.gio >= 12 && 'Một người trực cả ngày: không có người thay khi nghỉ hoặc khi đông khách.'].filter(Boolean);
  const quay = ds.filter((p) => !p.d), doi = ds.filter((p) => p.d), cv = c.ns_cv || [];   // ns_cv: tài khoản không được xem tên thì chỉ có số người theo chức vụ
  const Nguoi = ({ p }) => { const ct = (p.ca || []).filter((x) => x.tt !== 'duyet'); return (
    <li><AnhNv nv={p.nv} co={36} /><div><b>{p.nv.ten}</b><span>{[chucVu(p.nv.chuc_vu), thamNien(p.ho.v, congNgay(d.den, 1))].filter(Boolean).join(' · ')}</span>
      <span className="ncns-nhan">{ct.map((x, i) => <i key={i} style={{ color: x.tt === 'cho' ? '#8F5A00' : x.tt === 'chua' ? '#B3363B' : '#1E5F63', borderColor: mauTT(x.tt) }}>{tenTT(x.tt)}{x.ly_do ? ': ' + x.ly_do.toLowerCase() : ''}</i>)}{!d.mot_ngay && p.gc > 0 && <i style={{ color: '#A66A00', borderColor: '#F2A01E' }}>Chờ duyệt {fmt(p.gc, 1)} giờ</i>}{!d.mot_ngay && p.gx > 0 && <i style={{ color: '#C23A3F', borderColor: '#E5484D' }}>Chưa giải trình {fmt(p.gx, 1)} giờ</i>}{p.ho.ch >= 21 && <i className="nghi">{p.ho.ch >= 120 ? 'Trên 120' : p.ho.ch} ngày chưa nghỉ</i>}</span></div>
      <em>{fmt(p.g, 1)}<small>{d.mot_ngay ? 'giờ' : `giờ · ${p.c} ca`}</small>{p.p ? <small>tiếp {p.p} khách, {p.u} mua</small> : null}{p.ty != null ? <small title="Ước tính, 56 ngày, so với chính cửa hàng này cùng khung giờ">bán khi có mặt {dau(p.ty)}%*</small> : null}</em></li>); };
  return (
    <div className="ncns-ct">
      {cau.length > 0 && <ul className="ncns-cau">{cau.map((x) => <li key={x}>{x}</li>)}</ul>}
      {d.mot_ngay && ds.length > 0 ? <CaTheoGio nhip={c.nhip} nguoi={ds.map((p) => ({ ...p, ten: p.nv.ten, anh: <AnhNv nv={p.nv} co={hep ? 32 : 28} /> }))} /> : c.nhip && <NhipCh nhip={c.nhip} />}
      <div className="ncns-ct-ng">
        {quay.length > 0 && <div><h3>Người của cửa hàng ({quay.length})</h3><ul>{quay.map((p) => <Nguoi key={p.m} p={p} />)}</ul></div>}
        {doi.length > 0 && <div><h3>{tenDoi(c.doi) || 'Đội sale'} ({doi.length})</h3><ul>{doi.map((p) => <Nguoi key={p.m} p={p} />)}</ul></div>}
        {cv.length > 0 && <div><h3>Người làm theo chức vụ</h3><ul>{cv.map((x) => <li key={(x.d || '') + x.cv}><div><b>{x.so} {chucVu(x.cv)}</b><span>{x.d ? tenDoi(x.d) : 'Người của cửa hàng'}</span></div><em>{fmt(x.g, 1)}<small>giờ</small></em></li>)}</ul></div>}
      </div>
      {ds.some((p) => p.ty != null) && <p className="ncns-ghi">* Ước tính 56 ngày: doanh thu cửa hàng trong giờ người đó có mặt so với bình thường của chính cửa hàng này, cùng loại ngày và khung giờ. Đơn hàng không ghi người bán nên con số chỉ để tham khảo; chỉ hiện khi đủ 8 ca và chênh lệch đủ rõ.</p>}
      <button type="button" className="ncns-mo" onClick={() => ctx.moCh(c.ma)}>Mở hồ sơ cửa hàng</button>
    </div>);
}
