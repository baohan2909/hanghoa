// NEW - SQL 386: thẻ "Bản đồ" — Phân tích khu vực
// fn_pt_bd: mỗi cửa hàng (doanh thu / ngày, so TB/ngày tháng 11, thị hiếu, rủi ro hàng, sự cố, mưa giờ hiện tại),
// cụm tự động (cửa hàng cách nhau dưới 3 km), cặp gần nhau nghi khách dịch chuyển (tương quan âm rõ 28 ngày).
import { useCallback, useEffect, useMemo, useState } from 'react';
import { fmt, trieu, ptLech, ngayVN, ddmm, dsNgay, MAU, NHOM_CH, kmCach, n0 } from './chung.js';
import KhungBanDo from './bd/KhungBanDo.jsx';
import { useTaiLai } from './bd/tai.js';
import Spark from './bd/Spark.jsx';
import { DauSx, useSx } from './bd/Bang.jsx';
import { toaChuan, tenTT, mucMua, MUC_MUA, mmChu, soSanh, tenNgan, gioVN, ngayCuaVN } from './bd/chung.js';
import './bd.css';

const LOP = [['dt', 'Doanh thu'], ['tang', 'Tăng trưởng'], ['th', 'Thị hiếu'], ['rui', 'Rủi ro hàng'], ['tt', 'Thời tiết'], ['sc', 'Sự cố']];
const NGUONG = 5;   // trong khoảng ±5% so với tháng 11 coi là đi ngang
const mauTang = (p) => (p == null ? MAU.xam : p > NGUONG ? MAU.xanh : p < -NGUONG ? MAU.do : MAU.xam);
const tr = (v, le = 1) => (v == null ? '—' : trieu(v, le) + ' tr');
const ngan = (v) => (v == null ? '—' : fmt(n0(v) / 1000) + 'k');
const pt = (p) => (p == null ? '—' : (p > 0 ? '+' : p < 0 ? '−' : '±') + fmt(Math.abs(p), Math.abs(p) < 10 ? 1 : 0) + '%');
const lopTang = (p) => (p == null ? 'xam' : p > NGUONG ? 'tang' : p < -NGUONG ? 'giam' : 'xam');
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (x) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[x]));

function taoKieu(lop, mx) {
  return (c) => {
    const vien = c.sale ? { color: MAU.teal, weight: 3 } : { color: '#FFFFFF', weight: 1.5 };
    const co = { fillOpacity: 0.86, opacity: 1, ...vien };
    if (lop === 'dt') return { ...co, radius: 5 + 16 * Math.sqrt(n0(c.dt_ngay) / mx.dt), fillColor: mauTang(c.pt_t11) };
    if (lop === 'tang') return { ...co, radius: c.pt_t11 == null ? 5 : 6 + Math.min(16, Math.abs(c.pt_t11) / 6), fillColor: mauTang(c.pt_t11) };
    if (lop === 'th') return { ...co, radius: 10, fillOpacity: 1, fillColor: c.mau?.[0]?.hex || '#C9CFD6', ...(c.sale ? {} : { color: '#5B6573', weight: 1.5 }) };
    if (lop === 'rui') {
      const r = n0(c.het) + n0(c.sap);
      return { ...co, radius: r ? 6 + 14 * Math.sqrt(r / mx.rui) : 5, fillColor: n0(c.het) > 0 ? MAU.hong : r ? MAU.cam : '#D5DCE2' };
    }
    if (lop === 'tt') {
      const m = mucMua(c.mua);
      return { ...co, radius: 10, fillColor: m == null ? '#FFFFFF' : MUC_MUA[m].mau, ...(m == null ? { color: '#8C9BAB', weight: 1.5, dashArray: '3 3' } : {}) };
    }
    const s = n0(c.th) + n0(c.ph_mo) + n0(c.ph_cho);
    return { ...co, radius: s ? 6 + 12 * Math.sqrt(s / mx.sc) : 5, fillColor: n0(c.th_nang) + n0(c.ph_mo) > 0 ? MAU.hong : s ? MAU.cam : '#D5DCE2' };
  };
}

function taoTip(lop, coTT = true) {   // NEW - SQL 399: coTT = khu vực đã có điểm thu thập thời tiết
  return (c) => {
    const dau = `<b>${esc(c.ten)}</b>${c.sale ? ' <em>· Sale</em>' : ''}<br>`;
    if (lop === 'dt' || lop === 'tang') return dau + `Doanh thu TB/ngày: <b>${tr(c.dt_ngay, 2)}</b><br>So TB/ngày tháng 11: <b>${pt(c.pt_t11)}</b>`;
    if (lop === 'th') return dau + `Màu bán nhiều nhất: <b>${esc(c.mau?.[0]?.ten || '—')}</b><br>Dòng bán nhiều nhất: <b>${esc(c.dong?.[0]?.ten || '—')}</b>`;
    if (lop === 'rui') return dau + `Mã hết hàng: <b>${fmt(c.het)}</b> · sắp hết: <b>${fmt(c.sap)}</b>`;
    if (lop === 'tt') return dau + (c.mua == null ? (coTT ? 'Chưa có số liệu thời tiết giờ này' : 'Chưa thu thập dữ liệu thời tiết cho khu vực này') : `Mưa giờ hiện tại: <b>${mmChu(c.mua)}</b> · ${esc(tenTT(c.ma_tt))}<br>3 giờ tới: <b>${mmChu(c.mua_sau3)}</b>${c.nhiet != null ? ` · ${fmt(c.nhiet, 0)}°C` : ''}`);
    return dau + `Tín hiệu AI hôm nay: <b>${fmt(c.th)}</b> · phiếu 247 đang mở: <b>${fmt(n0(c.ph_mo) + n0(c.ph_cho))}</b>`;
  };
}

function ChuGiaiLop({ lop, d }) {
  const tron = (mau, vien, chu, to) => (
    <span key={chu}><i style={{ background: mau, borderColor: vien || '#fff', width: to || 12, height: to || 12 }} />{chu}</span>);
  let ds = [];
  if (lop === 'dt') ds = [tron(MAU.xanh, null, `Tăng trên ${NGUONG}% so tháng 11`), tron(MAU.xam, null, 'Đi ngang'), tron(MAU.do, null, `Giảm trên ${NGUONG}%`), <span key="c" className="ptbd-cg-phu">Vòng to nhỏ theo doanh thu TB/ngày</span>];
  if (lop === 'tang') ds = [tron(MAU.xanh, null, 'Tăng so tháng 11'), tron(MAU.do, null, 'Giảm so tháng 11'), <span key="c" className="ptbd-cg-phu">Vòng càng to, thay đổi càng lớn</span>];
  if (lop === 'th') ds = [<span key="c" className="ptbd-cg-phu">Chấm tô đúng màu bán nhiều nhất trong kỳ (Mũ bảo hiểm + Nón vải)</span>];
  if (lop === 'rui') ds = [tron(MAU.hong, null, 'Có mã hết hàng'), tron(MAU.cam, null, 'Chỉ có mã sắp hết (dưới 3 ngày bán)'), tron('#D5DCE2', null, 'Đủ hàng')];
  if (lop === 'tt') ds = [...MUC_MUA.map((m) => tron(m.mau, null, m.ten)), <span key="c" className="ptbd-cg-phu">{d?.co_tt === false ? 'Chưa thu thập dữ liệu thời tiết cho khu vực này (hiện thu thập cho TP.HCM)' : d?.tt_cap_nhat ? `Giờ ${gioVN(d.gio_tt)} – ${gioVN(new Date(new Date(d.gio_tt).getTime() + 3600000).toISOString())} · cập nhật ${gioVN(d.tt_cap_nhat)} · Dữ liệu thời tiết: MET Norway` : 'Chưa có số liệu thời tiết'}</span>];
  if (lop === 'sc') ds = [tron(MAU.hong, null, 'Có tín hiệu khẩn / cảnh báo hoặc phiếu mới'), tron(MAU.cam, null, 'Có tín hiệu / phiếu khác'), tron('#D5DCE2', null, 'Không có')];
  return (
    <div className="ptbd-cg">
      {ds}
      <span><i style={{ background: '#fff', borderColor: MAU.teal, borderWidth: 3 }} />Viền teal: cửa hàng Sale</span>
    </div>
  );
}

export default function BanDo({ ctx }) {
  const { user, kv, tu, den, dsMa, dsChTat, lan } = ctx;
  const s = useTaiLai(true, 'fn_pt_bd', { p_token: user.token, p_kv: kv, p_tu: tu, p_den: den, p_ch: dsMa }, [kv, tu, den, dsMa.join(','), lan].join('|'));
  const d = s.d;
  const [lop, setLop] = useState('dt');
  const [chon, setChon] = useState(null);
  const [vung, setVung] = useState(null);
  const [capTat, setCapTat] = useState(false);
  const [sxCum, doiCum] = useSx('dt_ngay');
  const [sxCap, doiCap] = useSx('r', true);

  const ch = d?.ch || [];
  const soNgay = n0(d?.so_ngay) || 1;
  const tatToa = useMemo(() => (dsChTat || []).map((c) => ({ ma: c.ma, ten: c.ten, lat: toaChuan(c.lat, false), lng: toaChuan(c.lng, true) })), [dsChTat]);
  const tenMa = useMemo(() => Object.fromEntries((dsChTat || []).map((c) => [c.ma, c.ten])), [dsChTat]);
  const mx = useMemo(() => ({
    dt: Math.max(1, ...ch.map((c) => n0(c.dt_ngay))),
    rui: Math.max(1, ...ch.map((c) => n0(c.het) + n0(c.sap))),
    sc: Math.max(1, ...ch.map((c) => n0(c.th) + n0(c.ph_mo) + n0(c.ph_cho))),
  }), [ch]);
  const kieu = useMemo(() => taoKieu(lop, mx), [lop, mx]);
  const tip = useMemo(() => taoTip(lop, d?.co_tt !== false), [lop, d?.co_tt]);
  const onChon = useCallback((ma) => setChon(ma), []);
  const c = ch.find((x) => x.ma === chon) || null;
  // bộ lọc chỉ còn 1 cửa hàng -> mở luôn khung chi tiết
  useEffect(() => { if (ch.length === 1) setChon(ch[0].ma); }, [d]);   // eslint-disable-line react-hooks/exhaustive-deps

  const tong = useMemo(() => {
    const coT11 = ch.filter((x) => n0(x.t11_ngay) > 0);
    return {
      dt: ch.reduce((a, x) => a + n0(x.dt_ngay), 0),
      dtCo: coT11.reduce((a, x) => a + n0(x.dt_ngay), 0),
      t11: coT11.reduce((a, x) => a + n0(x.t11_ngay), 0),
      don: ch.reduce((a, x) => a + n0(x.don_ngay), 0),
      het: ch.reduce((a, x) => a + n0(x.het), 0),
      sap: ch.reduce((a, x) => a + n0(x.sap), 0),
      th: ch.reduce((a, x) => a + n0(x.th), 0),
      ph: ch.reduce((a, x) => a + n0(x.ph_mo) + n0(x.ph_cho), 0),
    };
  }, [ch]);
  const cum = useMemo(() => [...(d?.cum || [])].sort(soSanh(sxCum.k, sxCum.tang)), [d, sxCum]);
  const cap = useMemo(() => (d?.cap || []).map((p) => ({ ...p, cv_rieng: Math.min(n0(p.cv_a), n0(p.cv_b)) })), [d]);
  const capNghi = cap.filter((p) => p.nghi);
  const capHien = useMemo(() => {
    const a = capTat ? cap : cap.filter((p) => p.nghi || n0(p.r) <= -0.25);
    return [...a].sort(soSanh(sxCap.k, sxCap.tang));
  }, [cap, capTat, sxCap]);
  const xemNhom = (mas) => setVung((v) => ({ lan: (v?.lan || 0) + 1, ds: ch.filter((x) => mas.includes(x.ma)) }));

  if (s.loi && !d) return <div className="pt-trong">Không tải được bản đồ: {s.loi}</div>;
  if (!d) return <div className="pt-dang">Đang tải bản đồ…</div>;

  const cum2 = (d.cum || []).filter((k) => n0(k.so_ch) >= 2).length;
  const rieng = (d.cum || []).filter((k) => n0(k.so_ch) === 1).length;

  return (
    <div className={'ptbd' + (s.dang ? ' ptbd-mo' : '')}>
      <div className="pt-kpi">
        <div className="pt-k"><b>{trieu(tong.dt, 1)}</b><div><span>Doanh thu TB/ngày (triệu đồng)</span>
          <small>So TB/ngày tháng 11: <em className={lopTang(tong.t11 ? (tong.dtCo / tong.t11 - 1) * 100 : null) === 'tang' ? 'pt-tang' : lopTang(tong.t11 ? (tong.dtCo / tong.t11 - 1) * 100 : null) === 'giam' ? 'pt-giam' : ''}>{ptLech(tong.dtCo, tong.t11)}</em> · {fmt(tong.don, 0)} đơn/ngày</small></div></div>
        <div className="pt-k"><b>{fmt(cum2)}</b><div><span>Cụm có từ 2 cửa hàng</span><small>{fmt(rieng)} cửa hàng đứng riêng · cách nhau dưới 3 km</small></div></div>
        <div className="pt-k"><b className={capNghi.length ? 'ptbd-so-hong' : ''}>{fmt(capNghi.length)}</b><div><span>Cặp nghi khách dịch chuyển</span><small>trong {fmt(cap.length)} cặp gần nhau · 28 ngày đến {ddmm(d.c_den)}</small></div></div>
        <div className="pt-k"><b className={tong.het ? 'ptbd-so-hong' : ''}>{fmt(tong.het)}</b><div><span>Mã hết hàng (có bán 7 ngày qua)</span><small>{fmt(tong.sap)} mã sắp hết (dưới 3 ngày bán)</small></div></div>
        <div className="pt-k"><b>{fmt(tong.th)}</b><div><span>Tín hiệu AI giám sát hôm nay</span><small>{fmt(tong.ph)} phiếu hỗ trợ 247 đang mở</small></div></div>
      </div>

      <section className="pt-the">
        <div className="pt-the-dau">
          <h2>Bản đồ cửa hàng</h2>
          <span>{ngayVN(d.tu)}{d.tu !== d.den ? ` – ${ngayVN(d.den)}` : ''} · {fmt(soNgay)} ngày · {fmt(ch.length)} cửa hàng · bấm vào vòng tròn để xem chi tiết</span>
        </div>
        <div className="sc5-ky ptbd-lop" role="group" aria-label="Lớp hiển thị">
          {LOP.map(([k, t]) => <button key={k} className={lop === k ? 'on' : ''} onClick={() => setLop(k)}>{t}</button>)}
        </div>
        <div className="ptbd-luoi">
          <KhungBanDo ds={ch} kieu={kieu} tip={tip} chon={chon} onChon={onChon} vung={vung}>
            <button className="sc5-nut phu ptbd-toan" onClick={() => { setChon(null); xemNhom(ch.map((x) => x.ma)); }}>Xem toàn khu vực</button>
          </KhungBanDo>
          <aside className="ptbd-ben">
            {c ? <ChiTiet c={c} d={d} soNgay={soNgay} tatToa={tatToa} dsCo={ch} onChon={setChon} onDong={() => setChon(null)} />
              : <TongQuanLop lop={lop} ch={ch} onChon={setChon} d={d} />}
          </aside>
        </div>
        <ChuGiaiLop lop={lop} d={d} />
      </section>

      <div className="ptbd-hai">
        <section className="pt-the">
          <div className="pt-the-dau">
            <h2>Cụm cửa hàng</h2>
            <span>Tự gom: mọi cửa hàng trong cụm cách nhau dưới 3 km · bấm dòng để xem trên bản đồ</span>
          </div>
          <div className="sc5-bang-o ptbd-cuon">
            <table className="sc5-bang ptbd-bang">
              <colgroup><col style={{ width: 34 }} /><col /><col style={{ width: 62 }} /><col style={{ width: 104 }} /><col style={{ width: 98 }} /><col style={{ width: 76 }} /><col style={{ width: 74 }} /></colgroup>
              <thead><tr>
                <th className="d0">#</th>
                <DauSx k="ten" sx={sxCum} doi={doiCum} cls="trai" tang>Cụm</DauSx>
                <DauSx k="so_ch" sx={sxCum} doi={doiCum}>Cửa hàng</DauSx>
                <DauSx k="dt_ngay" sx={sxCum} doi={doiCum}>DT/ngày</DauSx>
                <DauSx k="dt_ngay_ch" sx={sxCum} doi={doiCum}>DT/ngày/CH</DauSx>
                <DauSx k="pt_t11" sx={sxCum} doi={doiCum}>So T11</DauSx>
                <DauSx k="don_ngay" sx={sxCum} doi={doiCum}>Đơn/ngày</DauSx>
              </tr></thead>
              <tbody>
                <tr className="tong">
                  <td className="hang" />
                  <td className="trai">Tổng {fmt(cum.length)} cụm</td>
                  <td className="so">{fmt(ch.length)}</td>
                  <td className="so ptbd-tien">{tr(tong.dt)}</td>
                  <td className="so ptbd-tien">{tr(ch.length ? tong.dt / ch.length : null, 2)}</td>
                  <td className={'so ' + (lopTang(tong.t11 ? (tong.dtCo / tong.t11 - 1) * 100 : null) === 'tang' ? 'xanh' : lopTang(tong.t11 ? (tong.dtCo / tong.t11 - 1) * 100 : null) === 'giam' ? 'do' : '')}>{ptLech(tong.dtCo, tong.t11)}</td>
                  <td className="so">{fmt(tong.don, 1)}</td>
                </tr>
                {cum.map((k, i) => (
                  <tr key={k.id} onClick={() => { setChon(null); xemNhom(k.ds || []); }}>
                    <td className="hang">{i + 1}</td>
                    <td className="ten trai"><b>{k.so_ch > 1 ? 'Cụm ' : ''}{k.ten}</b>
                      <small>{(k.ds || []).map((m) => tenNgan(tenMa[m] || m)).join(' · ')}</small></td>
                    <td className="so">{fmt(k.so_ch)}{n0(k.so_ch_tat) > n0(k.so_ch) ? <small className="ptbd-mo-chu">/{fmt(k.so_ch_tat)}</small> : null}</td>
                    <td className="so ptbd-tien">{tr(k.dt_ngay)}</td>
                    <td className="so ptbd-tien">{tr(k.dt_ngay_ch, 2)}</td>
                    <td className={'so ' + (lopTang(k.pt_t11) === 'tang' ? 'xanh' : lopTang(k.pt_t11) === 'giam' ? 'do' : '')}>{pt(k.pt_t11)}</td>
                    <td className="so">{fmt(k.don_ngay, 1)}</td>
                  </tr>))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="pt-the">
          <div className="pt-the-dau">
            <h2>Cặp cửa hàng gần nhau — nghi khách dịch chuyển</h2>
            <span>{fmt(capNghi.length)} cặp nghi · {fmt(cap.length)} cặp cách nhau dưới 3 km</span>
          </div>
          <div className="sc5-bang-o ptbd-cuon">
            <table className="sc5-bang ptbd-bang">
              <colgroup><col /><col style={{ width: 68 }} /><col style={{ width: 78 }} /><col style={{ width: 70 }} /><col style={{ width: 84 }} /><col style={{ width: 126 }} /></colgroup>
              <thead><tr>
                <th className="trai">Cặp cửa hàng</th>
                <DauSx k="km" sx={sxCap} doi={doiCap} tang>Cách</DauSx>
                <DauSx k="r" sx={sxCap} doi={doiCap} tang>Tương quan</DauSx>
                <DauSx k="nguoc" sx={sxCap} doi={doiCap}>Ngày ngược</DauSx>
                <DauSx k="cv_t" sx={sxCap} doi={doiCap} tang>Dao động cặp</DauSx>
                <th>Kết luận</th>
              </tr></thead>
              <tbody>
                {capHien.length === 0 && <tr className="khong-bam"><td colSpan={6} className="mo">Không có cặp nào có tương quan âm đáng kể.</td></tr>}
                {capHien.map((p) => (
                  <tr key={p.a + p.b} onClick={() => { setChon(p.a); xemNhom([p.a, p.b]); }}>
                    <td className="ten trai"><b>{tenNgan(tenMa[p.a] || p.a)} ↔ {tenNgan(tenMa[p.b] || p.b)}</b>
                      <small>Dao động riêng: {fmt(p.cv_a, 0)}% · {fmt(p.cv_b, 0)}% · {fmt(p.n)} ngày</small></td>
                    <td className="so">{fmt(p.km, 1)} km</td>
                    <td className={'so ' + (n0(p.r) <= -0.4 ? 'do' : '')}>{p.r == null ? '—' : fmt(p.r, 2)}</td>
                    <td className="so">{fmt(p.nguoc)}</td>
                    <td className="so">{fmt(p.cv_t, 0)}%</td>
                    <td>{p.nghi ? <span className="pt-chip giam">Nghi dịch chuyển</span> : n0(p.r) <= -0.25 ? <span className="pt-chip xam">Cần theo dõi</span> : <span className="pt-chip teal">Bình thường</span>}</td>
                  </tr>))}
              </tbody>
            </table>
          </div>
          <div className="ptbd-ghi">
            Tương quan biến động doanh thu ngày trong 28 ngày {ddmm(d.c_tu)} – {ddmm(d.c_den)}, đã loại yếu tố thứ trong tuần và biến động chung của toàn khu vực.
            Nghi khách dịch chuyển khi tương quan từ −0,4 trở xuống, tổng doanh thu của cặp dao động ít hơn từng cửa hàng và có ít nhất 4 ngày một bên giảm rõ đúng ngày bên kia tăng rõ.
            {' '}<button className="ptbd-lien" onClick={() => setCapTat((x) => !x)}>{capTat ? 'Chỉ xem cặp đáng chú ý' : `Xem tất cả ${fmt(cap.length)} cặp`}</button>
          </div>
        </section>
      </div>
    </div>
  );
}

// khung bên phải khi chưa chọn cửa hàng: xếp hạng theo lớp đang xem
function TongQuanLop({ lop, ch, onChon, d }) {
  let tieuDe = '', ds = [], giaTri = () => '';
  if (lop === 'dt') { tieuDe = 'Doanh thu TB/ngày cao nhất'; ds = [...ch].sort((a, b) => n0(b.dt_ngay) - n0(a.dt_ngay)); giaTri = (c) => tr(c.dt_ngay, 2); }
  if (lop === 'tang') {
    tieuDe = 'Thay đổi lớn nhất so tháng 11';
    ds = ch.filter((c) => c.pt_t11 != null).sort((a, b) => Math.abs(n0(b.pt_t11)) - Math.abs(n0(a.pt_t11)));
    giaTri = (c) => <span className={c.pt_t11 > 0 ? 'pt-tang' : 'pt-giam'}>{pt(c.pt_t11)}</span>;
  }
  if (lop === 'th') {
    const dem = {};
    ch.forEach((c) => { const m = c.mau?.[0]; if (m) { dem[m.ma] = dem[m.ma] || { ...m, n: 0 }; dem[m.ma].n += 1; } });
    const mau = Object.values(dem).sort((a, b) => b.n - a.n);
    return (
      <div className="ptbd-ben-o">
        <h3>Màu bán nhiều nhất — số cửa hàng</h3>
        <ul className="ptbd-ds">{mau.map((m) => (
          <li key={m.ma}><i className="ptbd-o-mau" style={{ background: m.hex || '#C9CFD6' }} /><span>{m.ten}</span><b>{fmt(m.n)} cửa hàng</b></li>))}</ul>
        <p className="ptbd-goi">Bấm vào một cửa hàng trên bản đồ để xem 3 màu và 3 dòng bán nhiều nhất.</p>
      </div>);
  }
  if (lop === 'rui') { tieuDe = 'Nhiều mã hết / sắp hết nhất'; ds = ch.filter((c) => n0(c.het) + n0(c.sap) > 0).sort((a, b) => n0(b.het) - n0(a.het) || n0(b.sap) - n0(a.sap)); giaTri = (c) => `${fmt(c.het)} hết · ${fmt(c.sap)} sắp hết`; }
  if (lop === 'tt') {
    tieuDe = 'Mưa giờ hiện tại (3 giờ tới)';
    ds = ch.filter((c) => n0(c.mua) > 0 || n0(c.mua_sau3) > 0).sort((a, b) => n0(b.mua) - n0(a.mua) || n0(b.mua_sau3) - n0(a.mua_sau3));
    giaTri = (c) => `${mmChu(c.mua)} (${fmt(n0(c.mua_sau3), 1)})`;
  }
  if (lop === 'sc') { tieuDe = 'Tín hiệu và phiếu đang mở'; ds = ch.filter((c) => n0(c.th) + n0(c.ph_mo) + n0(c.ph_cho) > 0).sort((a, b) => (n0(b.th_nang) + n0(b.ph_mo)) - (n0(a.th_nang) + n0(a.ph_mo)) || n0(b.th) - n0(a.th)); giaTri = (c) => `${fmt(c.th)} tín hiệu · ${fmt(n0(c.ph_mo) + n0(c.ph_cho))} phiếu`; }
  return (
    <div className="ptbd-ben-o">
      <h3>{tieuDe}</h3>
      {lop === 'tt' && <p className="ptbd-goi">{d.co_tt === false ? 'Chưa thu thập dữ liệu thời tiết cho khu vực này — hệ thống hiện lấy thời tiết theo giờ cho các cụm cửa hàng TP.HCM.' : d.tt_cap_nhat ? `Dữ liệu thời tiết: MET Norway · lưu từ ${ngayVN(ngayCuaVN(d.tt_tu))}` : 'Chưa có số liệu thời tiết. Hệ thống lấy mỗi giờ (phút thứ 5).'}</p>}
      {ds.length === 0
        ? (lop === 'tt' && d.co_tt === false ? null : <p className="ptbd-goi">{lop === 'tt' ? 'Không cửa hàng nào có mưa trong giờ hiện tại và 3 giờ tới.' : 'Không có cửa hàng nào.'}</p>)
        : <ol className="ptbd-ds">{ds.slice(0, 10).map((c) => (
          <li key={c.ma} onClick={() => onChon(c.ma)}><span>{tenNgan(c.ten)}</span><b>{giaTri(c)}</b></li>))}</ol>}
      <p className="ptbd-goi">Bấm vào một cửa hàng trên bản đồ hoặc trong danh sách để xem chi tiết.</p>
    </div>
  );
}

// khung bên phải khi đã chọn cửa hàng
function ChiTiet({ c, d, soNgay, tatToa, dsCo, onChon, onDong }) {
  const nhan = dsNgay(d.x_tu, d.den);
  const gan = useMemo(() => tatToa.filter((x) => x.ma !== c.ma && x.lat != null)
    .map((x) => ({ ...x, km: kmCach(c, x) })).sort((a, b) => a.km - b.km).slice(0, 3), [c, tatToa]);
  const coMa = new Set(dsCo.map((x) => x.ma));
  const sp = n0(c.q_bh_c) + n0(c.q_bh_s) + n0(c.q_nv_c) + n0(c.q_nv_s);
  const dongPhan = [
    ['Mũ bảo hiểm chính', c.bh_c, c.q_bh_c], ['Mũ bảo hiểm sale', c.bh_s, c.q_bh_s],
    ['Nón vải chính', c.nv_c, c.q_nv_c], ['Nón vải sale', c.nv_s, c.q_nv_s],
    ['Phụ kiện', c.pk, null], ...(n0(c.khac) ? [['Chưa phân loại', c.khac, null]] : []),
  ];
  const tongPhan = dongPhan.reduce((a, r) => a + n0(r[1]), 0);
  return (
    <div className="ptbd-ben-o">
      <div className="ptbd-ct-dau">
        <div>
          <h3>{c.ten}</h3>
          <small>{c.ma} · {NHOM_CH[c.nhom] || c.nhom}{c.cum ? ` · cụm ${c.cum}` : ''}</small>
        </div>
        <button className="sc5-nut phu" onClick={onDong}>Đóng</button>
      </div>
      <div className="ptbd-so4">
        <div><span>Doanh thu TB/ngày</span><b>{tr(c.dt_ngay, 2)}</b><small className={lopTang(c.pt_t11) === 'tang' ? 'pt-tang' : lopTang(c.pt_t11) === 'giam' ? 'pt-giam' : ''}>{pt(c.pt_t11)} so T11 ({tr(c.t11_ngay, 2)})</small></div>
        <div><span>Đơn TB/ngày</span><b>{fmt(c.don_ngay, 1)}</b><small>{fmt(c.don)} đơn trong {fmt(soNgay)} ngày</small></div>
        <div><span>Giá trị TB/hóa đơn</span><b>{ngan(c.gtri_don)}</b><small>Giá bán TB/sản phẩm: {sp ? ngan((n0(c.dt) - n0(c.pk) - n0(c.khac)) / sp) : '—'}</small></div>
        <div><span>Sản phẩm TB/ngày</span><b>{fmt(sp / soNgay, 1)}</b><small>Mũ bảo hiểm + Nón vải</small></div>
      </div>

      <div className="ptbd-muc">
        <h4>Doanh thu 14 ngày đến {ddmm(d.den)}</h4>
        <Spark nhan={nhan} gt={c.xu || []} moc={n0(c.t11_ngay)} />
      </div>

      <div className="ptbd-muc">
        <h4>Cơ cấu doanh thu (TB/ngày)</h4>
        <table className="ptbd-nho">
          <thead><tr><th className="trai">Nhóm hàng</th><th>DT/ngày</th><th>Tỷ lệ</th><th>SP/ngày</th></tr></thead>
          <tbody>
            {dongPhan.map(([t, v, q]) => (
              <tr key={t}><td className="trai">{t}</td><td className="tien">{tr(n0(v) / soNgay, 2)}</td>
                <td className="so">{tongPhan ? fmt((n0(v) / tongPhan) * 100, 1) + '%' : '—'}</td><td className="so">{q == null ? '—' : fmt(n0(q) / soNgay, 1)}</td></tr>))}
            <tr className="tong"><td className="trai">Tổng</td><td className="tien">{tr(tongPhan / soNgay, 2)}</td><td className="so">100%</td><td className="so">{fmt(sp / soNgay, 1)}</td></tr>
          </tbody>
        </table>
      </div>

      <div className="ptbd-muc ptbd-hai-cot">
        <div>
          <h4>Màu bán nhiều nhất</h4>
          {(c.mau || []).length ? <ul className="ptbd-ds">{c.mau.map((m) => (
            <li key={m.ma}><i className="ptbd-o-mau" style={{ background: m.hex || '#C9CFD6' }} /><span>{m.ten}</span><b>{fmt(n0(m.sl) / soNgay, 1)}/ngày</b></li>))}</ul> : <p className="ptbd-goi">Chưa có số bán.</p>}
        </div>
        <div>
          <h4>Dòng bán nhiều nhất</h4>
          {(c.dong || []).length ? <ul className="ptbd-ds">{c.dong.map((m) => (
            <li key={m.ten}><span>{m.ten}</span><b>{fmt(n0(m.sl) / soNgay, 1)}/ngày</b></li>))}</ul> : <p className="ptbd-goi">Chưa có số bán.</p>}
        </div>
      </div>

      <div className="ptbd-muc">
        <h4>Rủi ro hàng: {fmt(c.het)} mã hết · {fmt(c.sap)} mã sắp hết</h4>
        {(c.het_ds || []).length ? <ul className="ptbd-ds">{c.het_ds.map((m) => (
          <li key={m.ma}><span className="ptbd-ma">{m.ma}</span><b className={n0(m.td) <= 0 ? 'pt-giam' : ''}>{n0(m.td) <= 0 ? 'Hết' : `Còn ${fmt(m.td)}`} · bán {fmt(m.sb, 1)}/ngày</b></li>))}</ul>
          : <p className="ptbd-goi">Không có mã hết hoặc sắp hết (theo sức bán 7 ngày).</p>}
      </div>

      <div className="ptbd-muc">
        <h4>Sự cố hôm nay: {fmt(c.th)} tín hiệu AI · {fmt(n0(c.ph_mo) + n0(c.ph_cho))} phiếu 247</h4>
        {(c.th_ds || []).slice(0, 4).map((t, i) => <p key={i} className="ptbd-dong"><span className={'pt-chip ' + (t.muc === 'KHAN' || t.muc === 'CANH_BAO' ? 'giam' : t.muc === 'TICH_CUC' ? 'tang' : 'xam')}>{t.muc === 'KHAN' ? 'Khẩn' : t.muc === 'CANH_BAO' ? 'Cảnh báo' : t.muc === 'TICH_CUC' ? 'Tích cực' : 'Thông tin'}</span> {t.td}</p>)}
        {(c.ph_ds || []).slice(0, 4).map((p) => <p key={p.ma} className="ptbd-dong"><span className={'pt-chip ' + (p.tt === 'MOI' ? 'giam' : 'xam')}>{p.tt === 'MOI' ? 'Đang xử lý' : 'Chờ xác nhận'}</span> {p.hm || p.ma}{p.md ? ` · ${p.md}` : ''}</p>)}
        {!n0(c.th) && !(c.ph_ds || []).length && <p className="ptbd-goi">Không có tín hiệu hay phiếu đang mở.</p>}
      </div>

      <div className="ptbd-muc">
        <h4>Thời tiết giờ hiện tại</h4>
        {c.mua == null ? <p className="ptbd-goi">{d?.co_tt === false ? 'Chưa thu thập dữ liệu thời tiết cho khu vực này.' : 'Chưa có số liệu thời tiết giờ này.'}</p>
          : <p className="ptbd-dong">{tenTT(c.ma_tt)} · mưa {mmChu(c.mua)} · 3 giờ qua {mmChu(c.mua_truoc3)} · 3 giờ tới {mmChu(c.mua_sau3)}{c.nhiet != null ? ` · ${fmt(c.nhiet, 0)}°C` : ''}</p>}
      </div>

      <div className="ptbd-muc">
        <h4>3 cửa hàng gần nhất (vòng 1 / 2 / 3 km trên bản đồ)</h4>
        <ul className="ptbd-ds">{gan.map((x) => (
          <li key={x.ma} onClick={() => coMa.has(x.ma) && onChon(x.ma)} className={coMa.has(x.ma) ? '' : 'ngoai'}>
            <span>{tenNgan(x.ten)}{coMa.has(x.ma) ? '' : ' (ngoài bộ lọc)'}</span><b>{fmt(x.km, 2)} km</b></li>))}</ul>
      </div>
    </div>
  );
}

