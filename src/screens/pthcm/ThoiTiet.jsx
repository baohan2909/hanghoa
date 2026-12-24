// NEW - SQL 386: thẻ "Thời tiết và sự kiện" — Phân tích khu vực
// Nguồn thời tiết: MET Norway Locationforecast 2.0 (Edge Function pt-thoi-tiet, mỗi giờ phút 5) — lưu theo giờ từ ngày bắt đầu chạy.
// fn_pt_tt: mưa theo ngày × cụm (sáng / trưa / chiều / tối), doanh thu theo ngày, dự báo ngày mai, ảnh hưởng mưa, sự kiện.
// fn_pt_tt_sk_ds / fn_pt_tt_sk_luu: quản lý lịch sự kiện (lễ, ngày lương, học sinh, khác).
import { useMemo, useState } from 'react';
import { goiPt, fmt, trieu, ptLech, ngayVN, ddmm, congNgay, dsNgay, thuCua, MAU, n0, kvMa, kvTen } from './chung.js';
import { BdCot, BdNhiet, ChuGiai } from './BieuDo.jsx';
import { Sel, DateBox } from '../../lib/ui.jsx';
import BdMua from './bd/BdMua.jsx';
import { useTaiLai } from './bd/tai.js';
import { tenTT, mmChu, KHUNG, LOAI_SK, tenNgan, MAU_MUA, gioVN, ngayCuaVN as ngayCua } from './bd/chung.js';
import './bd.css';

const TEN_KHUNG_SO = { 1: 'Sáng (6–11 giờ)', 2: 'Trưa (11–14 giờ)', 3: 'Chiều (14–18 giờ)', 4: 'Tối (18–22 giờ)' };
const LOC_SK = [['su', 'Lễ và sự kiện'], ['le', 'Lễ, Tết'], ['hoc', 'Học sinh'], ['khac', 'Khác'], ['luong', 'Ngày lương'], ['tat', 'Tất cả']];
const tr = (v, le = 1) => (v == null ? '—' : trieu(v, le) + ' tr');
const ROI = { id: null, ngay: '', den: '', ten: '', loai: 'khac', pham_vi: '', ghi_chu: '', an: false };

export default function ThoiTiet({ ctx }) {
  const { user, kv, tu, den, dsMa, lan, baoToast, homNay } = ctx;
  const tenKv = ctx.tenKv || kvTen(kv);
  const [lanSk, setLanSk] = useState(0);
  const s = useTaiLai(true, 'fn_pt_tt', { p_token: user.token, p_kv: kv, p_tu: tu, p_den: den, p_ch: dsMa }, [kv, tu, den, dsMa.join(','), lan, lanSk].join('|'));
  const skDs = useTaiLai(true, 'fn_pt_tt_sk_ds', { p_token: user.token, p_kv: kv }, [kv, lan, lanSk].join('|'));
  const d = s.d;
  const [khung, setKhung] = useState('tong');
  const [o, setO] = useState(null);

  const diem = d?.diem || [];
  const muaMa = useMemo(() => {
    const m = {};
    (d?.mua || []).forEach((r) => { m[r.n + '|' + r.d] = r; });
    return m;
  }, [d]);
  // mưa TB theo ngày của cửa hàng đang lọc (bình quân theo số cửa hàng mỗi cụm)
  const muaNgay = (n) => {
    let w = 0, t = 0; const k = { s: 0, tr: 0, c: 0, t: 0 };
    diem.forEach((p) => {
      const r = muaMa[n + '|' + p.id]; if (!r || !n0(r.sg)) return;
      const ww = n0(p.so_ch); w += ww; t += n0(r.tong) * ww;
      k.s += n0(r.s) * ww; k.tr += n0(r.tr) * ww; k.c += n0(r.c) * ww; k.t += n0(r.t) * ww;
    });
    if (!w) return null;
    return { tong: t / w, s: k.s / w, tr: k.tr / w, c: k.c / w, t: k.t / w };
  };

  const skKy = useMemo(() => {
    const m = {};
    (d?.sk || []).forEach((e) => { for (let x = e.ngay; x <= (e.den || e.ngay); x = congNgay(x, 1)) (m[x] = m[x] || []).push(e); });
    Object.values(m).forEach((a) => a.sort((p, q) => ['le', 'hoc', 'khac', 'luong'].indexOf(p.loai) - ['le', 'hoc', 'khac', 'luong'].indexOf(q.loai)));
    return m;
  }, [d]);

  if (s.loi && !d) return <div className="pt-trong">Không tải được thời tiết và sự kiện: {s.loi}</div>;
  if (!d) return <div className="pt-dang">Đang tải thời tiết và sự kiện…</div>;

  const ngayKy = dsNgay(d.tu, d.den);
  const dtNgay = (d.dt || []);
  const dsMua = ngayKy.map((n) => muaNgay(n));
  const ngayCoTT = dsMua.filter(Boolean).length;
  const ngayMua = dsMua.filter((x) => x && x.tong >= 1).length;
  const muaTb = ngayCoTT ? dsMua.filter(Boolean).reduce((a, x) => a + x.tong, 0) / ngayCoTT : null;
  const dtTong = dtNgay.reduce((a, x) => a + n0(x.dt), 0);
  const dtTb = dtNgay.length ? dtTong / dtNgay.length : 0;
  const ttTu = ngayCua(d.tt_tu);
  const mai = d.mai;
  const maiDs = diem.map((p) => ({ p, r: muaMa[mai + '|' + p.id] })).filter((x) => x.r);
  const maiMua = maiDs.filter((x) => n0(x.r.tong) >= 1).sort((a, b) => n0(b.r.tong) - n0(a.r.tong));
  const skTrongKy = (d.sk || []).filter((e) => e.ngay <= d.den && (e.den || e.ngay) >= d.tu && e.loai !== 'luong');
  const skToi = (d.sk || []).filter((e) => e.ngay > homNay && e.ngay <= congNgay(homNay, 30) && e.loai !== 'luong');

  // dải ngày × cụm
  const cotNgay = [...new Set([...ngayKy.filter((n) => diem.some((p) => muaMa[n + '|' + p.id])), homNay, mai])].filter((n) => diem.some((p) => muaMa[n + '|' + p.id])).sort();
  const nhanCot = cotNgay.map((n) => (n === homNay ? 'Hôm nay' : n === mai ? 'Ngày mai' : ddmm(n)));
  const gtNhiet = diem.map((p) => cotNgay.map((n) => { const r = muaMa[n + '|' + p.id]; return r && n0(r.sg) ? n0(r[khung]) : null; }));
  const oChon = o ? { p: diem[o.i], n: cotNgay[o.j], r: muaMa[cotNgay[o.j] + '|' + diem[o.i]?.id] } : null;
  // NEW - SQL 399: khu vực chưa có điểm thu thập thời tiết (lịch pt_thoi_tiet hiện chạy cho TP.HCM) -> báo rõ, ẩn phần chỉ có thời tiết
  const coTT = d.co_tt !== false;

  return (
    <div className={'pttt' + (s.dang ? ' ptbd-mo' : '')}>
      <div className="pt-kpi">
        <div className="pt-k"><b>{ngayCoTT ? `${fmt(ngayMua)}/${fmt(ngayCoTT)}` : '—'}</b><div><span>Ngày có mưa trong kỳ</span>
          <small>{!coTT ? 'Chưa thu thập thời tiết cho khu vực này' : ngayCoTT ? `TB ${mmChu(muaTb)}/ngày (6–22 giờ)` : `Thời tiết lưu từ ${ttTu ? ngayVN(ttTu) : 'hôm nay'}`}</small></div></div>
        <div className="pt-k"><b>{trieu(dtTb, 1)}</b><div><span>Doanh thu TB/ngày (triệu đồng)</span>
          <small>So TB/ngày tháng 11: <em className={n0(d.t11_ngay) && dtTb > d.t11_ngay ? 'pt-tang' : 'pt-giam'}>{ptLech(dtTb, d.t11_ngay)}</em></small></div></div>
        <div className="pt-k"><b>{maiDs.length ? `${fmt(maiMua.length)}/${fmt(maiDs.length)}` : '—'}</b><div><span>Cụm có mưa ngày mai</span>
          <small>{!coTT ? 'Chưa thu thập thời tiết cho khu vực này' : maiMua.length ? `Nhiều nhất: ${maiMua[0].p.ten} (${mmChu(maiMua[0].r.tong)})` : maiDs.length ? 'Không cụm nào mưa từ 1 mm' : 'Chưa có dự báo'}</small></div></div>
        <div className="pt-k"><b>{fmt(skTrongKy.length)}</b><div><span>Sự kiện trong kỳ</span><small>{fmt(skToi.length)} sự kiện trong 30 ngày tới (không tính ngày lương)</small></div></div>
      </div>

      {!coTT && (
        <div className="pt-chua" role="status">
          <b>Chưa thu thập dữ liệu thời tiết cho khu vực {tenKv}.</b>
          <span>Hệ thống hiện lấy thời tiết theo giờ (MET Norway) cho các cụm cửa hàng TP.HCM. Doanh thu theo ngày và lịch sự kiện bên dưới vẫn là số của khu vực đang xem; lượng mưa, dự báo ngày mai và ảnh hưởng của mưa sẽ có khi bật thu thập cho khu vực này.</span>
        </div>)}

      <section className="pt-the">
        <div className="pt-the-dau">
          <h2>{coTT ? 'Doanh thu theo ngày, lượng mưa và sự kiện' : 'Doanh thu theo ngày và sự kiện'}</h2>
          <span>{ngayVN(d.tu)}{d.tu !== d.den ? ` – ${ngayVN(d.den)}` : ''} · {fmt(dsMa.length)} cửa hàng · TB {tr(dtTb)}/ngày</span>
        </div>
        <ChuGiai ds={[{ ten: 'Doanh thu ngày', mau: '#1E5F63' }, ...(coTT ? [{ ten: 'Lượng mưa TB 6–22 giờ (cột treo từ mép trên)', mau: MAU_MUA }] : []),
          { ten: 'TB/ngày tháng 11', mau: '#CBA45A', net: 'dut' }, ...Object.entries(LOAI_SK).map(([, v]) => ({ ten: v.ten, mau: v.mau }))]} />
        <BdMua ngay={ngayKy} dt={ngayKy.map((n) => n0(dtNgay.find((x) => x.n === n)?.dt))} don={ngayKy.map((n) => n0(dtNgay.find((x) => x.n === n)?.don))}
          mua={dsMua.map((x) => (x ? x.tong : null))} khung={dsMua} sk={ngayKy.map((n) => skKy[n] || [])} moc={n0(d.t11_ngay)} />
        {coTT && <div className="ptbd-ghi">
          Dữ liệu thời tiết: MET Norway (dự báo theo giờ, giờ đã qua chốt theo lần dự báo gần nhất) · lưu từ {ttTu ? ngayVN(ttTu) : '—'}
          {d.tt_cap_nhat ? ` · cập nhật lần cuối ${gioVN(d.tt_cap_nhat)} ${ngayVN(ngayCua(d.tt_cap_nhat))}` : ''}. Ngày trước mốc này chưa có số liệu mưa.
        </div>}
      </section>

      {coTT && <section className="pt-the">
        <div className="pt-the-dau">
          <h2>Lượng mưa theo cụm (mm)</h2>
          <span>{fmt(diem.length)} cụm thời tiết · mỗi cửa hàng dùng điểm đo gần nhất · bấm ô để xem chi tiết</span>
        </div>
        <div className="sc5-ky" role="group" aria-label="Khung giờ">
          {KHUNG.map((x) => <button key={x.k} className={khung === x.k ? 'on' : ''} onClick={() => setKhung(x.k)}>{x.ten}</button>)}
        </div>
        {cotNgay.length === 0
          ? <div className="pt-trong">Chưa có số liệu thời tiết cho khoảng ngày này. Dữ liệu được lưu từ {ttTu ? ngayVN(ttTu) : 'hôm nay'}.</div>
          : <BdNhiet hang={diem.map((p) => `${p.ten} (${fmt(p.so_ch)})`)} cot={nhanCot} gt={gtNhiet}
              mau="77,143,214" fmtO={(v) => (v < 0.05 ? '–' : fmt(v, v < 10 ? 1 : 0))} onBam={(i, j) => setO({ i, j })}
              chuThich="Số trong ô: tổng lượng mưa (mm) của khung giờ. Dấu – : không mưa; ô trống: chưa có số liệu. Hôm nay gồm giờ đã qua và dự báo phần còn lại; Ngày mai là dự báo." />}
        {oChon?.r && (
          <div className="pttt-o-ct">
            <b>{oChon.p.ten} · {thuCua(oChon.n)} {ddmm(oChon.n)}</b>
            <span>Sáng {mmChu(oChon.r.s)} · Trưa {mmChu(oChon.r.tr)} · Chiều {mmChu(oChon.r.c)} · Tối {mmChu(oChon.r.t)} · Cả ngày {mmChu(oChon.r.tong)}</span>
            <span>{oChon.r.bd != null ? `Bắt đầu mưa khoảng ${oChon.r.bd}:00` : 'Không mưa trong giờ bán'}{n0(oChon.r.mx) > 0 ? ` · giờ mưa lớn nhất ${mmChu(oChon.r.mx)}` : ''} · {tenTT(oChon.r.ma)}{oChon.r.dong ? ' · có dông' : ''}</span>
            <span>Nhiệt độ {fmt(oChon.r.nmin, 0)}–{fmt(oChon.r.nmax, 0)}°C · {oChon.r.db ? 'còn giờ dự báo' : 'số liệu đã chốt'} · {fmt(oChon.r.sg)} giờ có số liệu · cửa hàng: {(oChon.p.ds || []).length} </span>
          </div>)}
      </section>}

      {coTT && <section className="pt-the">
        <div className="pt-the-dau">
          <h2>Dự báo ngày mai — {thuCua(mai)}, {ngayVN(mai)}</h2>
          <span>{maiDs.length ? `${fmt(maiMua.length)} / ${fmt(maiDs.length)} cụm có mưa từ 1 mm trong giờ bán (6–22 giờ)` : 'Chưa có dự báo'}</span>
        </div>
        {maiDs.length === 0 ? <div className="pt-trong">Chưa có dự báo cho ngày mai. Hệ thống lấy dự báo mỗi giờ (phút thứ 5).</div> : (
          <div className="pttt-mai">
            {[...maiDs].sort((a, b) => n0(b.r.tong) - n0(a.r.tong)).map(({ p, r }) => (
              <div key={p.id} className={'pttt-mai-o' + (n0(r.tong) >= 1 ? ' mua' : '')}>
                <div className="pttt-mai-dau"><b>{p.ten}</b><span>{fmt(p.so_ch)} cửa hàng</span></div>
                <div className="pttt-mai-so"><b>{mmChu(r.tong)}</b><span>{tenTT(r.ma)}{r.dong ? ' · có dông' : ''}</span></div>
                <div className="pttt-mai-khung">
                  {[['s', 'Sáng'], ['tr', 'Trưa'], ['c', 'Chiều'], ['t', 'Tối']].map(([k, t]) => (
                    <span key={k} className={n0(r[k]) >= 0.5 ? 'co' : ''}>{t}<b>{n0(r[k]) < 0.05 ? '–' : fmt(r[k], 1)}</b></span>))}
                </div>
                <small>{r.bd != null ? `Bắt đầu mưa khoảng ${r.bd}:00` : 'Không mưa trong giờ bán'} · {fmt(r.nmin, 0)}–{fmt(r.nmax, 0)}°C</small>
                <small className="pttt-mai-ch">{(p.ds || []).map((m) => tenNgan(ctx.dsChTat.find((x) => x.ma === m)?.ten || m)).join(' · ')}</small>
              </div>))}
          </div>)}
      </section>}

      {coTT && <AnhHuong ah={d.ah} ttTu={ttTu} kv={kv} tenKv={tenKv} />}

      <LichSuKien ds={skDs.d?.ds || []} dang={skDs.dang} loi={skDs.loi} kv={kv} tenKv={tenKv} ql={!!ctx.ql} user={user} baoToast={baoToast} homNay={homNay}
        daLuu={() => setLanSk((x) => x + 1)} />
    </div>
  );
}

function AnhHuong({ ah, ttTu, kv, tenKv }) {
  if (!ah) return null;
  const tienTrinh = Math.min(100, (n0(ah.so_ngay) / 14) * 100);
  return (
    <section className="pt-the">
      <div className="pt-the-dau">
        <h2>Ảnh hưởng của mưa đến doanh thu</h2>
        <span>{ngayVN(ah.tu)} – {ngayVN(ah.den)} · so từng cửa hàng với chính nó vào ngày khô cùng thứ</span>
      </div>
      {!ah.du ? (
        <div className="pttt-cho">
          <b>Chưa đủ dữ liệu để kết luận.</b>
          <span>Đã có <b>{fmt(ah.so_ngay)}</b> ngày thời tiết đầy đủ (từ {ttTu ? ngayVN(ttTu) : 'hôm nay'}); cần tối thiểu 14 ngày —
            {n0(ah.can_ngay) > 0 ? <> còn thiếu <b>{fmt(ah.can_ngay)} ngày</b></> : ' đã đủ số ngày'}.</span>
          <div className="pttt-thanh"><i style={{ width: tienTrinh + '%' }} /></div>
          <span>Lượt cửa hàng gặp mưa trong khung giờ bán (từ 0,5 mm): <b>{fmt(ah.luot_khung)}</b> / tối thiểu 5 lượt.
            {['HCM', 'DNB', 'TNB'].includes(kv) ? ` ${tenKv} đang trong mùa khô (tháng 12 – tháng 4), có thể phải chờ đến mùa mưa mới đủ lượt so sánh.` : ''}</span>
        </div>
      ) : (
        <div className="ptbd-hai pttt-ah">
          <div className="sc5-bang-o">
            <table className="sc5-bang ptbd-bang">
              <colgroup><col /><col style={{ width: 70 }} /><col style={{ width: 96 }} /><col style={{ width: 96 }} /><col style={{ width: 82 }} /></colgroup>
              <thead><tr><th className="trai">Khung giờ có mưa</th><th>Lượt</th><th>DT ngày mưa</th><th>DT ngày khô</th><th>Chênh lệch</th></tr></thead>
              <tbody>
                {(ah.khung || []).map((k) => (
                  <tr key={k.k} className="khong-bam">
                    <td className="trai">{TEN_KHUNG_SO[k.k]}</td><td className="so">{fmt(k.n)}</td>
                    <td className="so ptbd-tien">{tr(k.mua, 2)}</td><td className="so ptbd-tien">{tr(k.kho, 2)}</td>
                    <td className={'so ' + (n0(k.lech) < 0 ? 'do' : 'xanh')}>{k.lech == null ? '—' : (k.lech > 0 ? '+' : '−') + fmt(Math.abs(k.lech), 1) + '%'}</td>
                  </tr>))}
              </tbody>
            </table>
            <div className="ptbd-ghi">Doanh thu TB của một cửa hàng trong khung giờ, ngày có mưa (từ 0,5 mm trong khung) so với các ngày khô cùng thứ. Lượt = 1 cửa hàng × 1 ngày × 1 khung giờ.</div>
          </div>
          <div>
            <BdCot nhan={(ah.gio || []).map((g) => g.h + 'h')} nhom chong={[
              { ten: 'Ngày mưa (từ 1 mm)', mau: MAU_MUA, gt: (ah.gio || []).map((g) => n0(g.mua)) },
              { ten: 'Ngày khô cùng thứ', mau: MAU.xam, gt: (ah.gio || []).map((g) => n0(g.kho)) },
            ]} fmtY={(v) => fmt(n0(v) / 1000) + 'k'} cao={220} />
            <div className="ptbd-ghi">Doanh thu TB mỗi cửa hàng theo từng giờ (8–22 giờ).</div>
          </div>
        </div>
      )}
    </section>
  );
}

function LichSuKien({ ds, dang, loi, kv, tenKv, ql, user, baoToast, homNay, daLuu }) {
  const [loc, setLoc] = useState('su');
  const [an, setAn] = useState(false);
  const [f, setF] = useState(null);
  const [luu, setLuu] = useState(false);
  const hien = ds.filter((e) => (an || !e.an) && (loc === 'tat' || (loc === 'su' ? e.loai !== 'luong' : e.loai === loc)));
  const mo = (e) => setF(e ? { ...ROI, ...e, den: e.den || '', pham_vi: e.pham_vi ? (kvMa(e.pham_vi) || e.pham_vi) : '', ghi_chu: e.ghi_chu || '' } : { ...ROI, ngay: homNay });
  const gui = async (them = {}) => {
    if (!f) return;
    setLuu(true);
    try {
      await goiPt('fn_pt_tt_sk_luu', { p_token: user.token, p_sk: { ...f, ...them, den: (them.den ?? f.den) || null, pham_vi: f.pham_vi || null } });
      baoToast(them.an === true ? 'Đã ẩn sự kiện' : them.an === false ? 'Đã hiện lại sự kiện' : 'Đã lưu sự kiện');
      setF(null); daLuu();
    } catch (e) { baoToast(e.message || 'Không lưu được'); }
    setLuu(false);
  };
  return (
    <section className="pt-the">
      <div className="pt-the-dau">
        <h2>Lịch sự kiện</h2>
        <span>Lễ, Tết, ngày lương (5, 10, 15, cuối tháng — tự sinh), học sinh và sự kiện khác · dùng để đánh dấu trên biểu đồ</span>
      </div>
      <div className="pttt-cc">
        <div className="sc5-ky" role="group" aria-label="Loại sự kiện">
          {LOC_SK.map(([k, t]) => <button key={k} className={loc === k ? 'on' : ''} onClick={() => setLoc(k)}>{t}</button>)}
        </div>
        <button className={'sc5-nut phu' + (an ? ' on' : '')} onClick={() => setAn((x) => !x)}>{an ? 'Đang hiện cả mục đã ẩn' : 'Hiện cả mục đã ẩn'}</button>
        <span className="pttt-gian" />
        {ql && <button className="btn btn-ai pttt-nut-lon" onClick={() => mo(null)}>Thêm sự kiện</button>}
      </div>

      {f && (
        <div className="pttt-form">
          <DateBox label="Ngày" value={f.ngay} onChange={(v) => v && setF((x) => ({ ...x, ngay: v, den: x.den && x.den < v ? v : x.den }))} />
          <DateBox label="Đến ngày" value={f.den} onChange={(v) => setF((x) => ({ ...x, den: v && v >= x.ngay ? v : '' }))} />
          <label className="pttt-o rong"><span>Tên sự kiện</span>
            <input value={f.ten} maxLength={120} placeholder="Ví dụ: Khuyến mãi cuối năm" onChange={(e) => setF((x) => ({ ...x, ten: e.target.value }))} /></label>
          <div className="pttt-sel"><span>Loại</span>
            <Sel value={f.loai} onChange={(v) => setF((x) => ({ ...x, loai: v }))}
              options={Object.entries(LOAI_SK).map(([k, v]) => ({ value: k, label: v.ten }))} /></div>
          <div className="pttt-sel"><span>Phạm vi</span>
            <Sel value={f.pham_vi} onChange={(v) => setF((x) => ({ ...x, pham_vi: v }))}
              options={[{ value: '', label: 'Toàn quốc' }, { value: kv, label: `Chỉ khu vực ${tenKv}` }]} /></div>
          <label className="pttt-o rong"><span>Ghi chú</span>
            <input value={f.ghi_chu} maxLength={300} onChange={(e) => setF((x) => ({ ...x, ghi_chu: e.target.value }))} /></label>
          <div className="pttt-form-nut">
            <button className="btn btn-ai pttt-nut-lon" disabled={luu || !f.ngay || !f.ten.trim()} onClick={() => gui()}>{luu ? 'Đang lưu…' : f.id ? 'Lưu thay đổi' : 'Thêm vào lịch'}</button>
            {f.id && <button className="sc5-nut phu" disabled={luu} onClick={() => gui({ an: !f.an })}>{f.an ? 'Hiện lại' : 'Ẩn sự kiện'}</button>}
            <button className="sc5-nut phu" disabled={luu} onClick={() => setF(null)}>Huỷ</button>
          </div>
        </div>)}

      {loi && <div className="pt-trong">Không tải được lịch sự kiện: {loi}</div>}
      <div className="sc5-bang-o ptbd-cuon pttt-sk">
        <table className="sc5-bang ptbd-bang">
          <colgroup><col style={{ width: 118 }} /><col /><col style={{ width: 104 }} /><col style={{ width: 96 }} /><col style={{ width: 120 }} /><col style={{ width: 64 }} /></colgroup>
          <thead><tr><th className="trai">Ngày</th><th className="trai">Sự kiện</th><th>Loại</th><th>Phạm vi</th><th>Người nhập</th><th /></tr></thead>
          <tbody>
            {dang && !ds.length && <tr className="khong-bam"><td colSpan={6} className="mo">Đang tải…</td></tr>}
            {!dang && hien.length === 0 && <tr className="khong-bam"><td colSpan={6} className="mo">Không có sự kiện.</td></tr>}
            {hien.map((e) => (
              <tr key={e.id} className={'khong-bam' + (e.an ? ' pttt-an' : '') + (e.ngay <= homNay && (e.den || e.ngay) >= homNay ? ' pttt-nay' : '')}>
                <td className="trai so">{thuCua(e.ngay)} {ngayVN(e.ngay)}{e.den ? <small className="pttt-den">đến {ddmm(e.den)}</small> : null}</td>
                <td className="ten trai"><b>{e.ten}{e.an ? ' (đã ẩn)' : ''}</b>{e.ghi_chu ? <small>{e.ghi_chu}</small> : null}</td>
                <td><span className="pttt-loai" style={{ '--m': (LOAI_SK[e.loai] || LOAI_SK.khac).mau }}>{(LOAI_SK[e.loai] || LOAI_SK.khac).ten}</span></td>
                <td className="mo">{e.pham_vi ? kvTen(e.pham_vi) : 'Toàn quốc'}</td>
                <td className="mo">{e.nguon === 'nap_san' && !e.nguoi ? 'Nạp sẵn' : e.nguoi || '—'}</td>
                <td>{ql && <button className="sc5-nut phu pttt-sua" onClick={() => mo(e)}>Sửa</button>}</td>
              </tr>))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
