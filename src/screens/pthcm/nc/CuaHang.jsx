// NEW - 3.243.0: TRANG CỬA HÀNG — mọi cửa hàng của khu vực trong một danh sách so sánh được (nguồn: fn_nc_dh, khóa ch[] — hợp đồng 5.2)
// Ba cách xem: Danh sách (bảng, đủ cột, sắp xếp) · Theo nhóm (báo động nêu lý do, bình thường chỉ đếm) · So sánh (2–4 cửa hàng cạnh nhau).
// Bề rộng thật của khung quyết định hình thức: rộng = bảng đủ cột, vừa = bảng gộp cột, hẹp = thẻ — không cuộn ngang.
import { useMemo, useState } from 'react';
import { Sel } from '../../../lib/ui.jsx';
import { useTaiPt, useNho, useHep, fmt, n0, trieu, ddmm, thuCua, KV_TEN } from '../chung.js';
import { Khung, Nhom, Lech, DaiLech, Spark, XepChip, ChumAnh, TroGiup, Dang, Loi } from './bo.jsx';
import { tenGon, tenDoi, nghin, nghinChu, tenSo, trTien, lechPt, cungGio, quyMoc, useRong, Mui, DauDoi, DauTT, CHU_TT, CHE_DO, cheDo, gonLy, dtCa, gioCa, laTT, coHai, gioThua, chuaKem, KvO } from './ncdh_chung.jsx';
import './ncdh.css';
import './ncch.css';

const MOC = [['dt_moc', ''], ['dt_truoc', ''], ['dt_tb7', 'trung bình 7 ngày'], ['dt_t11', 'trung bình tháng 11'], ['dt_tu_sale', 'trung bình từ 08/12']];
const boDau = (x) => String(x ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
const TRU = [['dt', 'Doanh thu'], ['hs', 'Doanh thu mỗi giờ công'], ['cl', 'Đơn hàng'], ['xh', 'Xu hướng'], ['vh', 'Vận hành']];
const THU_TU = { bao_dong: 0, thuong: 1, tot: 2 };

export default function CuaHang({ ctx }) {
  const { user, kv, tu, den, lan } = ctx;
  const [thu, setThu] = useState(0);
  const { d, loi, dang } = useTaiPt(true, 'fn_nc_dh', { p_token: user.token, p_kv: kv, p_tu: tu, p_den: den }, [kv, tu, den, lan, thu].join('|'));
  if (loi) return <div className="nc-trang"><Loi chu={loi} thuLai={() => setThu((x) => x + 1)} /></div>;
  if (!d) return <div className="nc-trang ncch" role="status" aria-label="Đang tải danh sách cửa hàng"><section className="nc-khung nc-cho"><i style={{ width: '46%' }} /><i style={{ height: 34 }} /></section><section className="nc-khung nc-cho"><i style={{ width: '60%', height: 34 }} />{Array.from({ length: 10 }, (_, i) => <i key={i} style={{ height: 30 }} />)}</section></div>;
  if (!d.ch?.length) return <div className="nc-trang"><Dang chu="Chưa có số liệu trong kỳ này. Chọn một ngày khác ở thanh thời gian." /></div>;
  return <Trong d={d} ctx={ctx} dang={dang} />;
}

function Trong({ d, ctx, dang }) {
  const cg = cungGio(d);
  // nhớ cách xem, bộ lọc, sắp xếp và các cửa hàng đang so khi sang trang khác rồi quay lại
  const [cach, setCach] = useNho('ch|cach', 'ds');           // ds | nhom | so
  const [loc, setLoc] = useNho('ch|loc', '');               // '' | xep | 'doi' | 'tt'
  const [q, setQ] = useNho('ch|q', '');
  const [lkv0, setLkv] = useNho('ch|kv', ''), lkv = ctx.laTat ? lkv0 : '';   // NEW - SQL 444: xem Toàn hệ thống thì lọc được theo khu vực
  const [mk0, setMk] = useNho('ch|moc', 'dt_moc'), mk = d.ch.some((c) => c[mk0] != null) ? mk0 : MOC.find(([k]) => d.ch.some((c) => c[k] != null))?.[0] || 'dt_moc';
  const [sap, setSap] = useNho('ch|sap', { k: 'dt', giam: true });
  const [chon, setChon] = useNho('ch|chon|' + ctx.kv, []);             // mã đang chọn để so
  const [mo, setMo] = useState({});
  // chuẩn hóa một lần: mốc theo lựa chọn, đã quy về cùng giờ nếu kỳ có hôm nay
  const tatDu = useMemo(() => d.ch.map((c) => {
    const moc = quyMoc(c[mk], cg);
    return { ...c, moc, lech: lechPt(c.dt, moc), dt_diem: c.dt_diem ?? n0(c.dt) + n0(c.dt_doi), du: cg?.mot ? null : c.gio_lech, dt_gio_moc: cg?.mot ? null : c.dt_gio_moc, che_do: cheDo(c, cg), thuXep: THU_TU[c.xep], tt: laTT(c), xauGio: !cg?.mot && gioThua(c) };
  }), [d, mk, cg?.phan]);   // eslint-disable-line react-hooks/exhaustive-deps
  const tat = useMemo(() => (lkv ? tatDu.filter((c) => c.kv === lkv) : tatDu), [tatDu, lkv]);
  const dem = useMemo(() => { const n = (f) => tat.filter(f).length; return { bao_dong: n((c) => c.xep === 'bao_dong'), thuong: n((c) => c.xep === 'thuong'), tot: n((c) => c.xep === 'tot'), doi: n((c) => c.doi), tt: n((c) => c.tt) }; }, [tat]);
  const ds = useMemo(() => {
    const t = boDau(q.trim()), a = tat.filter((c) => (!loc || (loc === 'doi' ? c.doi : loc === 'tt' ? c.tt : c.xep === loc)) && (!t || boDau(c.ten).includes(t) || boDau(c.ma).includes(t)));
    const v = (c) => (sap.k === 'ten' ? tenGon(c.ten) : c[sap.k]);
    return a.sort((x, y) => { const p = v(x), r = v(y); if (p == null || r == null) return (p == null) - (r == null); const s = sap.k === 'ten' ? String(p).localeCompare(String(r), 'vi') : p - r; return (sap.giam ? -s : s) || y.dt - x.dt; });
  }, [tat, q, loc, sap]);
  const doiSap = (k) => setSap((s) => (s.k === k ? { k, giam: !s.giam } : { k, giam: !['ten', 'thuXep'].includes(k) }));
  const doiChon = (ma) => { if (!chon.includes(ma) && chon.length >= 4) { ctx.baoToast?.('Chỉ so tối đa 4 cửa hàng cùng lúc'); return; } setChon((a) => (a.includes(ma) ? a.filter((x) => x !== ma) : [...a, ma].slice(0, 4))); };
  const p = { d, ds, tat, tatDu, ctx, cg, sap, doiSap, chon, setChon, doiChon, mo, setMo };
  return (
    <div className={'nc-trang ncch' + (dang ? ' ncdh-mo' : '')} aria-busy={dang}>
      {cach !== 'so' && <TapTrung tat={tat} ctx={ctx} />}
      <Khung lop="ncch-khung">
        <div className="ncch-thanh">
          <Nhom nhan="Cách xem" v={cach} chon={setCach} ds={[['ds', 'Danh sách'], ['nhom', 'Theo nhóm'], ['so', chon.length ? `So sánh (${chon.length})` : 'So sánh']]} />
          {cach !== 'so' && <label className="sc5-tim ncch-tim"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm cửa hàng" aria-label="Tìm cửa hàng" />{q && <button type="button" aria-label="Xóa nội dung tìm" onClick={() => setQ('')}>×</button>}</label>}
          {ctx.laTat && cach !== 'so' && <div className="ncch-lkv"><Sel value={lkv} onChange={setLkv} options={[{ value: '', label: 'Cả 5 khu vực', sub: `${fmt(tatDu.length)} cửa hàng` }, ...(d.kv5 || []).map((k) => ({ value: k.ma, label: KV_TEN[k.ma], sub: `${fmt(k.so_ch)} cửa hàng` }))]} /></div>}
          {cach === 'ds' && <div className="ncch-loc" data-cuon role="group" aria-label="Lọc theo nhóm">
            {[['', 'Tất cả', tat.length], ['bao_dong', 'Báo động', dem.bao_dong], ['thuong', 'Bình thường', dem.thuong], ['tot', 'Tốt', dem.tot], ['doi', 'Có đội sale', dem.doi], ['tt', 'Có phát trực tiếp', dem.tt]].filter(([k, , s]) => !k || s > 0).map(([k, t, s]) => (
              <button type="button" key={k} className={loc === k ? 'on' : ''} aria-pressed={loc === k} onClick={() => setLoc(k)}>{t}<i>{fmt(s)}</i></button>))}</div>}
          <div className="ncch-moc"><Sel value={mk} onChange={setMk} options={MOC.filter(([k]) => tat.some((c) => c[k] != null)).map(([k, t]) => ({ value: k, label: 'So với ' + (t || (k === 'dt_moc' ? tenSo(d, true) : d.mot_ngay ? 'hôm trước' : 'kỳ trước')) }))} /></div>
        </div>
        {d.tam_tinh && <p className="ncdh-tam ncch-tam"><b>Tạm tính.</b> {cg?.mot ? 'Trung bình các ngày trước cũng chỉ tính tới cùng giờ. Doanh thu mỗi giờ công so với trước khi hết ngày.' : 'Kỳ này gồm cả hôm nay, số liệu còn thay đổi.'}</p>}
        {cach === 'ds' && <DanhSach {...p} />}
        {cach === 'nhom' && <TheoNhom {...p} coTim={!!q.trim()} />}
        {cach === 'so' && <SoSanh {...p} />}
      </Khung>
      {chon.length > 0 && cach !== 'so' && (
        <div className="ncch-khay" role="status">
          <span>Đã chọn {chon.map((m) => tenGon(tatDu.find((c) => c.ma === m)?.ten)).join(', ')}</span>
          <button type="button" className="chinh" disabled={chon.length < 2} onClick={() => { setCach('so'); window.scrollTo({ top: 0 }); }}>{chon.length < 2 ? 'Chọn thêm để so' : 'So cạnh nhau'}</button>
          <button type="button" onClick={() => setChon([])}>Bỏ chọn</button>
        </div>)}
    </div>);
}

/* ================= MỨC TẬP TRUNG: một dải, mỗi đoạn là một cửa hàng, bề ngang đúng bằng phần doanh thu ================= */
function TapTrung({ tat, ctx }) {
  const [ref, W] = useRong();
  const [o, setO] = useState(null);
  const s = useMemo(() => {
    const a = tat.filter((c) => c.dt > 0).sort((x, y) => y.dt - x.dt), T = a.reduce((t, c) => t + c.dt, 0); let c = 0, n = 0;
    while (n < a.length && c < T / 2) { c += a[n].dt; n++; }
    return { a, T, n, giua: [...tat].sort((x, y) => x.dt - y.dt)[Math.floor(tat.length / 2)]?.dt || 0, khong: tat.length - a.length, khongDoi: tat.filter((c) => !(c.dt > 0) && n0(c.dt_doi) > 0).length };
  }, [tat]);
  if (s.a.length < 4) return null;
  const G = W < 500 ? 1 : 2, R = W - G * (s.a.length - 1); let x = 0;
  const doan = s.a.map((c, i) => { const w = Math.max(1, (R * c.dt) / s.T), r = { c, i, x, w }; x += w + G; return r; });
  const cN = doan[s.n - 1], xN = cN ? Math.min(W, cN.x + cN.w + G / 2) : 0, gap = s.giua > 0 ? s.a[0].dt / s.giua : null, h = o != null ? doan[o] : null;
  return (
    <Khung gap="ch-tt" ten="Bao nhiêu cửa hàng làm ra một nửa doanh thu" lop="ncch-tt"
      y={`${fmt(s.n)} trong ${fmt(tat.length)} cửa hàng cộng lại đã đủ một nửa${gap ? `; cửa hàng cao nhất bán gấp ${fmt(gap, 1)} lần cửa hàng đứng giữa danh sách` : ''}${s.khong ? `; ${fmt(s.khong)} cửa hàng không tự bán được${s.khongDoi ? (s.khongDoi === s.khong ? ', đều đang có đội sale' : `, trong đó ${fmt(s.khongDoi)} nơi có đội sale`) : ''}` : ''}.`}
      giup={`Mỗi đoạn là một cửa hàng, xếp từ cao xuống thấp, bề ngang bằng phần doanh thu đóng góp. Nếu mọi cửa hàng bán bằng nhau thì cần ${fmt(Math.ceil(tat.length / 2))} cửa hàng để đạt một nửa.`}>
      <div className="ncch-dai" ref={ref} onPointerLeave={() => setO(null)}>
        {W > 0 && doan.map(({ c, i, x: l, w }) => { const ten = tenGon(c.ten); return (
          <button type="button" key={c.ma} className={i < s.n ? 'dam' : ''} style={{ left: l, width: w }} onPointerEnter={() => setO(i)} onFocus={() => setO(i)} onBlur={() => setO(null)} onClick={() => ctx.moCh(c.ma)} aria-label={`${ten}, ${trTien(c.dt)}`} />); })}
        {W > 0 && <>{xN > 280 && <span className="ncch-nua-chu dau">{tenGon(s.a[0].ten)}, {trTien(s.a[0].dt)}</span>}<i className="ncch-nua" style={{ left: xN }} /><span className="ncch-nua-chu" style={xN > W * 0.6 ? { right: W - xN + 8 } : { left: xN + 8 }}>Một nửa doanh thu</span></>}
        {h && <div className="ncdh-tt" style={h.x > W * 0.6 ? { right: Math.max(0, W - h.x - h.w) } : { left: h.x }}><b>{h.i + 1}. {tenGon(h.c.ten)}</b><span>Doanh thu <em>{trTien(h.c.dt)}</em></span><span>Phần đóng góp <em>{fmt((h.c.dt / s.T) * 100, 1)}%</em></span></div>}
      </div>
    </Khung>);
}

/* ================= Ô DÙNG CHUNG CHO MỌI CÁCH XEM ================= */
const GioO = ({ c, max, dv }) => (n0(c.gio) > 0 ? (
  <span className="ncch-gio" title={`${fmt(c.gio_duyet, 1)} giờ đã duyệt, ${fmt(c.gio_cho, 1)} giờ chờ duyệt${n0(c.gio_chua) > 0 ? `, ${fmt(c.gio_chua, 1)} giờ chưa giải trình` : ''}`}>
    <b>{fmt(c.gio, 1)}{dv ? ' giờ' : ''}</b><i style={{ width: Math.max(6, (n0(c.gio) / max) * 100) + '%' }}><i style={{ flexGrow: n0(c.gio_duyet) }} />{n0(c.gio_cho) + n0(c.gio_chua) > 0 && <i className="cho" style={{ flexGrow: n0(c.gio_cho) + n0(c.gio_chua) }} />}</i>
  </span>) : <span className="ncch-mo">—</span>);
// cửa hàng có TikTok: hai số cạnh nhau (chưa tính và tính cả TikTok); tăng giảm so với trước nằm trong phần mở rộng, vì một số riêng lẻ dễ hiểu sai
const HsO = ({ c }) => <span className="ncch-hai"><b>{nghin(c.dt_gio)}</b>{coHai(c) ? <small className="onl" title={CHU_TT}>cả TikTok {nghin(gioCa(c))}</small> : CHE_DO[c.che_do] ? <small className="cd" title={CHE_DO[c.che_do][1]}>{CHE_DO[c.che_do][0]}</small> : c.dt_gio != null && c.dt_gio_moc > 0 ? <Lech a={c.dt_gio} b={c.dt_gio_moc} /> : null}</span>;
// xau = false: có dùng thêm giờ nhưng cửa hàng đang phát trực tiếp và tính cả TikTok thì không thừa -> không tô đỏ
const DuO = ({ v, xau = true }) => (v == null ? <span className="ncch-mo">—</span> : <span className={'ncch-du ' + (v >= 2 ? (xau ? 'xau' : 'phat') : v <= -2 ? 'tot' : '')} title={v >= 2 && !xau ? CHU_TT : undefined}>{Math.abs(v) < 0.05 ? '0' : (v > 0 ? '+' : '−') + fmt(Math.abs(v), Math.abs(v) >= 100 ? 0 : 1)}</span>);
const DtO = ({ c, dv, sale }) => <span className="ncch-hai p"><b>{!n0(c.dt) ? '0' : dv ? trTien(c.dt) : trieu(c.dt)}</b>{n0(c.dt_doi) > 0 && <small title={`${tenDoi(c.doi)}: ${trTien(c.dt_doi)} bán tại cửa hàng, tính riêng`}>đội sale {trieu(c.dt_doi)}</small>}{sale && n0(c.sale_pt) >= 0.5 && <small>{fmt(c.sale_pt)}% hàng sale</small>}</span>;
// lý do xếp loại và ghi chú TikTok đều lấy nguyên câu của máy chủ; ghi chú trùng ý với lý do thì không nhắc lại, trừ khi đó là kết luận "chưa coi là kém"
const ghiChu = (c) => {
  if (!c.ghi_chu || !chuaKem(c) && (c.ly_do || []).some((l) => /tiktok|phát trực tiếp/i.test(l.chu))) return '';
  return String(c.ghi_chu).replace(/\.?$/, '.') + (coHai(c) && !/giờ công/i.test(c.ghi_chu) ? ` Tính cả TikTok, mỗi giờ công bán ${nghinChu(gioCa(c))}.` : '');
};
const TenO = ({ c, ctx, chip }) => <span className="ncch-ten"><button type="button" onClick={(e) => { e.stopPropagation(); ctx.moCh(c.ma); }} title={c.ten}>{tenGon(c.ten)}</button>{c.doi ? <DauDoi doi={c.doi} chu=" " /> : null}{c.tt ? <DauTT /> : null}{chip && <XepChip xep={c.xep} gon />}<KvO ma={c.ma} /></span>;
const SaleO = ({ v }) => <span className="ncch-sale">{v == null ? '—' : fmt(v) + '%'}<i><i style={{ width: Math.min(100, n0(v)) + '%' }} /></i></span>;
const ChonO = ({ i, c, chon, doiChon }) => { const on = chon.includes(c.ma); return <button type="button" className={'ncch-so' + (on ? ' on' : '')} aria-pressed={on} title={on ? 'Bỏ khỏi so sánh' : 'Chọn để so sánh'} aria-label={`${i + 1}. ${on ? 'Bỏ' : 'Chọn'} ${tenGon(c.ten)} để so sánh`} onClick={(e) => { e.stopPropagation(); doiChon(c.ma); }}><span>{i + 1}</span><svg viewBox="0 0 16 16" aria-hidden="true"><path d={on ? 'M3.5 8.5l3 3 6-7' : 'M8 3.5v9M3.5 8h9'} /></svg></button>; };
const MoO = ({ c, mo, setMo }) => <button type="button" className={'ncch-mt' + (mo[c.ma] ? ' on' : '')} aria-expanded={!!mo[c.ma]} aria-label={`${mo[c.ma] ? 'Thu gọn' : 'Mở'} chi tiết ${tenGon(c.ten)}`} onClick={(e) => { e.stopPropagation(); setMo((m) => ({ ...m, [c.ma]: !m[c.ma] })); }}><Mui xuong /></button>;

// Tổng và trung bình của danh sách đang hiện; tỷ lệ tính lại từ số gốc, không lấy trung bình của các tỷ lệ
function gop(ds) {
  const S = (f) => ds.reduce((t, c) => t + n0(f(c)), 0), dt = S((c) => c.dt), don = S((c) => c.don), gio = S((c) => c.gio), diem = S((c) => (n0(c.gio) > 0 ? c.dt_diem : 0)), moc = S((c) => c.moc), giom = S((c) => (c.dt_gio_moc > 0 ? c.gio_moc : 0));
  return { dt, dt_doi: S((c) => c.dt_doi), dt_onl: S((c) => (n0(c.gio) > 0 ? c.dt_onl : 0)), dt_ca: S((c) => (n0(c.gio) > 0 ? dtCa(c) : 0)), don, moc, lech: lechPt(dt, moc), gio, nv: S((c) => c.nv), dt_gio: gio > 0 ? diem / gio : null, dt_gio_moc: giom > 0 ? S((c) => n0(c.dt_gio_moc) * n0(c.gio_moc)) / giom : null,
    du: ds.some((c) => c.du != null) ? S((c) => c.du) : null, sale_pt: dt > 0 ? S((c) => n0(c.sale_pt) * n0(c.dt)) / dt : null, gtd: don > 0 ? dt / don : null };
}
// thang của thanh lệch lấy ở mức 85% danh sách: vài cửa hàng tăng gấp nhiều lần không ép phẳng các thanh còn lại
const thangLech = (ds) => { const a = ds.map((c) => Math.abs(n0(c.lech))).sort((x, y) => x - y); return Math.max(20, a[Math.floor((a.length - 1) * 0.85)] || 0); };
const thangGio = (ds) => Math.max(1, ...ds.map((c) => n0(c.gio)));

/* ================= DANH SÁCH ================= */
function DanhSach(p) {
  const [ref, W] = useRong();
  return <div ref={ref}>{W === 0 ? null : !p.ds.length ? <p className="ncdh-trong ncch-rong">Không có cửa hàng nào khớp. Đổi nhóm lọc hoặc nội dung tìm.</p> : W < 640 ? <The {...p} /> : <Bang {...p} W={W} rong={W >= 1000} gon={W < 880} />}</div>;
}
function Bang({ d, ds, ctx, sap, doiSap, chon, doiChon, mo, setMo, rong, gon }) {
  // đủ mọi cửa hàng thì giờ công lấy đúng số của trang Điều hành; cộng trung bình từng cửa hàng lệch vài giờ do có ngày không chấm công
  const t = { ...gop(ds), ...(ds.length === d.ch.length && d.tb.gio > 0 ? { gio: d.tb.gio, nv: d.tb.nv, dt_gio: d.tb.dt_gio, dt_onl: d.tb.dt_onl, dt_ca: dtCa(d.tb) } : {}) }, n = Math.max(1, ds.length), mL = thangLech(ds), mG = thangGio(ds);
  const Th = (k, chu, giup) => <span className="ncch-th"><button type="button" onClick={() => doiSap(k)} aria-label={`Sắp xếp theo ${chu}`}>{chu}{sap.k === k && <svg viewBox="0 0 10 10" aria-hidden="true"><path d={sap.giam ? 'M2 3.5l3 3.5 3-3.5' : 'M2 6.5L5 3l3 3.5'} /></svg>}</button>{giup ? <TroGiup chu={giup} /> : null}</span>;
  const Hai = (a, b) => <span className="ncch-hai g"><span>{a}</span><small>{b}</small></span>;   // màn vừa: hai số liên quan chung một ô
  // cot: [khóa, bề rộng, đầu cột, ô, ô tổng, ô trung bình, lớp, khóa sắp xếp]
  const cot = [
    ['so', gon ? 32 : 38, '#', (c, i) => <ChonO i={i} c={c} chon={chon} doiChon={doiChon} />, '', '', 'c'],
    ['ten', null, Th('ten', 'Cửa hàng'), (c) => <TenO c={c} ctx={ctx} chip={!rong} />, `Tổng ${fmt(ds.length)} cửa hàng`, 'Trung bình', 't'],
    rong && ['thuXep', 104, Th('thuXep', 'Nhóm'), (c) => <XepChip xep={c.xep} gon />, '', '', 'c'],
    ['dt', gon ? 92 : 98, Th('dt', 'Doanh thu'), (c) => <DtO c={c} />, <DtO c={t} />, <DtO c={{ dt: t.dt / n }} />, 'p'],
    ['lech', rong ? 148 : gon ? 126 : 134, Th('lech', 'Tăng giảm'), (c) => <DaiLech v={c.lech} max={mL} chu={c.moc != null ? `Trung bình ${trTien(c.moc)}` : 'Chưa có số liệu để so'} />, <DaiLech v={t.lech} max={mL} />, '', 'c'],
    !gon && ['sp', 92, '14 ngày', (c) => <Spark ds={c.sp14 || []} nen={c.moc} rong={80} cao={26} />, '', '', 'c'],
    ['nv', rong ? 100 : gon ? 52 : 88, Th('nv', 'Người'), (c) => (gon ? <span title={(c.ns || []).map((x) => x.ten).join(', ')}>{fmt(c.nv, n0(c.nv) % 1 ? 1 : 0)}</span> : <ChumAnh ds={c.ns || []} toi={rong ? 3 : 2} co={26} />), fmt(t.nv), fmt(t.nv / n, 1), 'c'],
    ['gio', gon ? 66 : 72, Th('gio', 'Giờ công', 'Gồm giờ đã duyệt (màu đặc), giờ chờ duyệt và chưa giải trình. Tính cả người của đội sale tại cửa hàng.'), (c) => <GioO c={c} max={mG} />, fmt(t.gio), fmt(t.gio / n, 1), 'c'],
    ['dt_gio', gon ? 110 : 116, Th('dt_gio', 'Mỗi giờ công', 'Doanh thu của cửa hàng và đội sale chia cho tổng giờ công. Cửa hàng có phát trực tiếp hiện thêm số tính cả TikTok, vì người phát chấm công tại cửa hàng; chỉ khi cả hai số đều thấp mới nói là kém. Phần trăm so với chính cửa hàng đó, ' + tenSo(d) + '. Ngày đội sale vừa tới hoặc vừa rời thì không so, vì số người và doanh thu khác hẳn.'), (c) => <HsO c={c} />, <HsO c={t} />, '', 'p'],
    !gon && ['du', 64, Th('du', 'Giờ thừa', `So với chính cửa hàng đó, ở những ngày trong 60 ngày trước bán được như nhau. Ngày có đội sale chỉ so với ngày có đội sale. Số cộng: nay dùng nhiều giờ công hơn trước. Cửa hàng có phát trực tiếp chỉ tô đỏ khi tính cả TikTok vẫn thừa. So được ${fmt(ds.filter((c) => c.du != null).length)} trong ${fmt(ds.length)} cửa hàng; dòng Tổng chỉ cộng các cửa hàng này.`), (c) => <DuO v={c.du} xau={c.xauGio} />, <DuO v={t.du} />, <DuO v={t.du == null ? null : t.du / Math.max(1, ds.filter((c) => c.du != null).length)} />, 'c'],
    gon && ['du', 54, Th('du', 'Giờ thừa'), (c) => <DuO v={c.du} xau={c.xauGio} />, <DuO v={t.du} />, '', 'c'],
    gon ? ['gtd', 74, <span className="ncch-th2">{Th('gtd', 'Giá trị đơn')}{Th('sale_pt', '% sale')}</span>, (c) => Hai(nghin(c.gtd), c.sale_pt == null ? '—' : fmt(c.sale_pt) + '%'), Hai(nghin(t.gtd), fmt(t.sale_pt) + '%'), '', 'p']
      : ['sale_pt', 60, Th('sale_pt', 'Hàng sale'), (c) => <SaleO v={c.sale_pt} />, <SaleO v={t.sale_pt} />, '', 'c'],
    !gon && ['gtd', 66, Th('gtd', 'Giá trị đơn'), (c) => nghin(c.gtd), nghin(t.gtd), '', 'p'],
    ['mo', gon ? 28 : 32, '', (c) => <MoO c={c} mo={mo} setMo={setMo} />, '', '', 'c'],
  ].filter(Boolean);
  return (
    <table className={'ncch-bang' + (rong ? '' : ' gop')}>
      <colgroup>{cot.map((c) => <col key={c[0]} style={c[1] ? { width: c[1] } : undefined} />)}</colgroup>
      <thead><tr>{cot.map((c) => <th key={c[0]} className={c[6]} aria-sort={sap.k === c[0] ? (sap.giam ? 'descending' : 'ascending') : undefined}>{c[2]}</th>)}</tr></thead>
      <tbody className="tong">
        <tr>{cot.map((c) => <td key={c[0]} className={c[6]}>{c[4]}</td>)}</tr>
        <tr>{cot.map((c) => <td key={c[0]} className={c[6]}>{c[5]}</td>)}</tr>
      </tbody>
      <tbody>{ds.map((c, i) => [
        <tr key={c.ma} className={(chon.includes(c.ma) ? 'chon' : '') + (mo[c.ma] ? ' mo' : '')} onClick={() => ctx.moCh(c.ma)}>{cot.map((k) => <td key={k[0]} className={k[6]}>{k[3](c, i)}</td>)}</tr>,
        mo[c.ma] ? <tr key={c.ma + 'x'} className="ncch-ct"><td colSpan={cot.length}><ChiTiet c={c} d={d} ctx={ctx} chon={chon} doiChon={doiChon} /></td></tr> : null])}</tbody>
    </table>);
}
// phần mở rộng: vì sao xếp nhóm này + những số không có trong dòng
function ChiTiet({ c, d, ctx, chon, doiChon }) {
  const ly = c.ly_do || [], coDoi = n0(c.dt_doi) > 0 || n0(c.dt_doi_moc) > 0;
  return (
    <div className="ncch-mr">
      <div><strong>{c.xep === 'bao_dong' ? 'Vì sao báo động' : c.xep === 'tot' ? 'Vì sao xếp nhóm tốt' : 'Ghi nhận'}</strong>
        {ly.length ? <ul>{ly.map((l, i) => <li key={i} className={l.tot ? 'tot' : 'xau'}>{l.chu}</li>)}</ul> : <p>Không có gì cần chú ý.</p>}
        {CHE_DO[c.che_do] && <p>{CHE_DO[c.che_do][1]}</p>}{ghiChu(c) && <p>{ghiChu(c)}</p>}</div>
      {c.tru && <div className="ncch-tru"><strong>Chấm điểm năm mặt</strong>{TRU.filter(([k]) => c.tru[k] != null).map(([k, t]) => <div key={k}><span>{t}</span><i><i className={c.tru[k] < 35 ? 'xau' : ''} style={{ width: c.tru[k] + '%' }} /></i><b>{fmt(c.tru[k])}</b></div>)}</div>}
      <div className="ncch-so2"><strong>Số liệu thêm</strong>
        <dl>
          <dt>Số đơn</dt><dd>{fmt(c.don, c.don % 1 ? 1 : 0)}{c.don_moc != null ? `, ${tenSo(d, true)} ${fmt(c.don_moc, 1)}` : ''}</dd>
          {c.gtd != null && <><dt>Giá trị mỗi đơn</dt><dd>{nghin(c.gtd)}{c.gtd_moc > 0 ? `, ${tenSo(d, true)} ${nghin(c.gtd_moc)}` : ''}</dd></>}
          {coDoi && <><dt>{c.doi ? tenDoi(c.doi) : 'Đội sale'}</dt><dd>{n0(c.dt_doi) > 0 ? trTien(c.dt_doi) : 'không có'}{n0(c.dt_doi_moc) > 0 ? `, ${tenSo(d, true)} ${trTien(c.dt_doi_moc)}` : ''}</dd></>}
          {coHai(c) && <><dt>Mỗi giờ công</dt><dd>{nghinChu(c.dt_gio)}{c.dt_gio_moc > 0 && !CHE_DO[c.che_do] ? `, ${tenSo(d, true)} ${nghinChu(c.dt_gio_moc)}` : ''}</dd>
            <dt>Tính cả {trTien(c.dt_onl)} TikTok</dt><dd>{nghinChu(gioCa(c))}{c.dt_gio_ca_moc > 0 && !CHE_DO[c.che_do] ? `, ${tenSo(d, true)} ${nghinChu(c.dt_gio_ca_moc)}` : ''}</dd></>}
          {n0(c.dt_doi) > 0 && c.dt_gio_quay != null && c.dt_gio_doi != null && <><dt>Tách riêng</dt><dd>cửa hàng {nghinChu(c.dt_gio_quay)}, đội sale {nghinChu(c.dt_gio_doi)}</dd></>}
          {c.gio_xua != null && <><dt>Trước đây, cùng doanh thu</dt><dd>{fmt(c.gio_xua, 1)} giờ công</dd></>}
          {n0(c.phien) >= 5 && <><dt>Khách ghi nhận</dt><dd>{fmt(c.phien)} lượt, {fmt((n0(c.mua) / c.phien) * 100)}% có mua</dd></>}
          {n0(c.het) > 0 && <><dt>Mã bán chạy đang hết</dt><dd>{fmt(c.het)} mã</dd></>}
        </dl>
      </div>
      <div className="ncch-nut"><button type="button" className="sc5-nut" onClick={() => ctx.moCh(c.ma)}>Mở hồ sơ</button><button type="button" className="sc5-nut phu" onClick={() => doiChon(c.ma)}>{chon.includes(c.ma) ? 'Bỏ khỏi so sánh' : 'Chọn để so sánh'}</button></div>
    </div>);
}

/* thẻ cho màn hẹp: cùng thứ tự đọc với bảng */
const SAP = [['dt', 'Doanh thu'], ['lech', 'Tăng giảm'], ['dt_gio', 'Mỗi giờ công'], ['du', 'Giờ thừa'], ['gio', 'Giờ công'], ['sale_pt', 'Tỷ trọng hàng sale'], ['gtd', 'Giá trị đơn'], ['thuXep', 'Nhóm'], ['ten', 'Tên']];
const TOI = 10;      // điện thoại: 10 cửa hàng đầu, bấm để xem đủ
function The({ d, ds, ctx, sap, doiSap, chon, doiChon, mo, setMo }) {
  const [het, setHet] = useNho('ch|het', false), hien = het || ds.length <= TOI + 2 ? ds : ds.slice(0, TOI);
  const t = gop(ds), mL = thangLech(ds), mG = thangGio(ds);
  return (
    <div className="ncch-the">
      <div className="ncch-the-sap"><Sel value={sap.k} onChange={(k) => { if (k !== sap.k) doiSap(k); }} options={SAP.map(([k, x]) => ({ value: k, label: 'Xếp theo ' + x.toLowerCase() }))} /><button type="button" className="sc5-nut phu" onClick={() => doiSap(sap.k)}>{sap.giam ? 'Cao trước' : 'Thấp trước'}</button></div>
      <div className="ncch-the-tong"><span><small>Tổng {fmt(ds.length)} cửa hàng</small><b>{trTien(t.dt)}</b></span><span><small>Trung bình</small><b>{trTien(t.dt / ds.length)}</b></span><span><small>Mỗi giờ công</small><b>{nghin(t.dt_gio)}</b></span><Lech a={t.dt} b={t.moc} /></div>
      {hien.map((c, i) => (
        <article key={c.ma} className={chon.includes(c.ma) ? 'chon' : ''}>
          <div className="d1"><ChonO i={i} c={c} chon={chon} doiChon={doiChon} /><TenO c={c} ctx={ctx} /><DtO c={c} dv sale /></div>
          <div className="d2"><XepChip xep={c.xep} gon /><DaiLech v={c.lech} max={mL} /></div>
          <div className="d3"><ChumAnh ds={c.ns || []} toi={2} co={32} /><GioO c={c} max={mG} dv /><HsO c={c} /><MoO c={c} mo={mo} setMo={setMo} /></div>
          {mo[c.ma] && <ChiTiet c={c} d={d} ctx={ctx} chon={chon} doiChon={doiChon} />}
        </article>))}
      {ds.length > TOI + 2 && <button type="button" className="nc-gap ncch-het" aria-expanded={het} onClick={() => setHet((x) => !x)}>{het ? `Thu gọn còn ${TOI} cửa hàng` : `Xem đủ ${fmt(ds.length)} cửa hàng`}<Mui xuong={!het} /></button>}
    </div>);
}

/* ================= THEO NHÓM ================= */
function DauNhom({ x, chu, ds }) { const t = gop(ds); return <header><XepChip xep={x} /><b>{fmt(ds.length)} cửa hàng</b><span>{trTien(t.dt)}</span>{t.dt_gio != null && <span>{nghinChu(t.dt_gio)} mỗi giờ công</span>}{chu && <em>{chu}</em>}</header>; }
function TheoNhom({ ds: ds0, tat, coTim, ctx, d, chon, doiChon }) {
  const [moT, setMoT] = useState(false), hep = useHep();
  const ds = coTim ? ds0 : tat, g = (x) => ds.filter((c) => c.xep === x), mL = thangLech(ds), doi = Object.fromEntries((d.nhom?.doi || []).map((c) => [c.ma, c.tu]));
  const bd = g('bao_dong').sort((a, b) => (a.diem ?? 50) - (b.diem ?? 50)), tot = g('tot').sort((a, b) => b.dt - a.dt), th = g('thuong').sort((a, b) => b.dt - a.dt);
  const Hang = (c, ld) => <div key={c.ma}><TenO c={c} ctx={ctx} /><DtO c={c} dv /><DaiLech v={c.lech} max={mL} /><span className="ld" title={ld}>{gonLy(ld)}</span></div>;
  if (!ds.length) return <p className="ncdh-trong ncch-rong">Không có cửa hàng nào khớp nội dung tìm.</p>;
  return (
    <div className="ncch-nhom">
      <section><DauNhom x="bao_dong" ds={bd} chu={bd.length > 1 && 'Xếp từ điểm thấp nhất'} />
        {!bd.length && <p className="ncdh-trong">Không có cửa hàng nào ở mức báo động.</p>}
        <div className="ncch-bd">{bd.map((c) => (
          <article key={c.ma}>
            <div className="dau"><TenO c={c} ctx={ctx} />{doi[c.ma] && <em>Mới vào nhóm</em>}<DtO c={c} dv /></div>
            <DaiLech v={c.lech} max={mL} />
            <ul>{(c.ly_do || []).filter((l) => !l.tot).slice(0, 3).map((l, i) => <li key={i} className="xau" title={l.chu}>{gonLy(l.chu)}</li>)}{ghiChu(c) && <li>{ghiChu(c)}</li>}</ul>
            <div className="chan"><ChumAnh ds={c.ns || []} toi={hep ? 3 : 5} co={hep ? 32 : 26} /><span>{fmt(c.gio, 1)} giờ công</span>{n0(c.du) >= 2 && <span className={'ncch-du ' + (c.xauGio ? 'xau' : 'phat')}>{c.xauGio ? 'thừa' : 'thêm'} {fmt(c.du, 1)} giờ</span>}<button type="button" aria-pressed={chon.includes(c.ma)} onClick={() => doiChon(c.ma)}>{chon.includes(c.ma) ? 'Bỏ so sánh' : 'So sánh'}</button></div>
          </article>))}</div></section>
      {tot.length > 0 && <section><DauNhom x="tot" ds={tot} /><div className="ncch-tot">{tot.map((c) => Hang(c, (c.ly_do || []).find((l) => l.tot)?.chu))}</div></section>}
      {th.length > 0 && <section><DauNhom x="thuong" ds={th} chu="Ổn định, không cần xử lý" />
        {moT && <div className="ncch-tot">{th.map((c) => Hang(c))}</div>}
        <button type="button" className="ncdh-them" onClick={() => setMoT((x) => !x)}>{moT ? 'Thu gọn' : `Xem ${fmt(th.length)} cửa hàng`}{!moT && <Mui xuong />}</button></section>}
    </div>);
}

/* ================= SO CHỌN LỌC ================= */
function cauSo(a) {
  const b = a.filter((c) => c.dt_gio > 0 && c.gio > 0 && n0(c.don) + n0(c.don_doi) > 0).sort((x, y) => y.dt_gio - x.dt_gio); if (b.length < 2) return '';
  const x = b[0], y = b[b.length - 1], r = x.dt_gio / y.dt_gio, don = (c) => n0(c.don) + n0(c.don_doi);
  // có cửa hàng phát trực tiếp: chỉ kết luận hơn kém khi hai cách tính cùng một thứ tự
  if (b.some(coHai)) { const r2 = gioCa(x) / gioCa(y); return r < 1.1 || r2 < 1.1 ? `Chưa kết luận được cửa hàng nào dùng giờ công tốt hơn: tính cửa hàng và đội sale thì ${tenGon(x.ten)} cao hơn, tính cả TikTok thì ${r2 < 0.91 ? `${tenGon(y.ten)} cao hơn` : 'hai bên gần như nhau'}.` : `Mỗi giờ công ở ${tenGon(x.ten)} bán gấp ${fmt(r, 1)} lần ${tenGon(y.ten)}; tính cả TikTok thì gấp ${fmt(r2, 1)} lần.`; }
  if (r < 1.1) return 'Doanh thu mỗi giờ công của các cửa hàng gần như nhau.';
  const nhieuDon = Math.log(don(x) / x.gio / (don(y) / y.gio)) >= Math.log(x.dt_diem / don(x) / (y.dt_diem / don(y)));
  return `Mỗi giờ công ở ${tenGon(x.ten)} bán gấp ${fmt(r, 1)} lần ${tenGon(y.ten)}, chủ yếu do ${nhieuDon ? 'số đơn mỗi giờ công' : 'giá trị mỗi đơn'} cao hơn.`;
}
// cặp đáng xem nhất: cùng tầm doanh thu (cửa hàng và đội sale, ±10%) nhưng giờ công chênh nhau nhiều nhất
function capLech(cao) {
  let t = null, m = 0; const a = cao.filter((c) => c.gio > 0 && c.dt >= 1e6);
  for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) { if (a[i].tt !== a[j].tt || Math.abs(a[i].dt_diem / a[j].dt_diem - 1) > 0.1) continue; const r = Math.abs(Math.log(a[i].gio / a[j].gio)); if (r > m) { m = r; t = [a[i].ma, a[j].ma]; } }
  return t;
}
function SoSanh({ tatDu: tat, chon, setChon, doiChon, ctx, d }) {
  const hep = useHep();
  const a = chon.map((m) => tat.find((c) => c.ma === m)).filter(Boolean);
  const { cao, goi } = useMemo(() => {
    const cao = [...tat].sort((x, y) => y.dt - x.dt), hs = tat.filter((c) => !c.tt && c.dt_gio > 0 && c.dt > 0).sort((x, y) => y.dt_gio - x.dt_gio), bd = cao.filter((c) => c.xep === 'bao_dong'), cung = capLech(cao);
    return { cao, goi: [cung && ['Cùng doanh thu, khác giờ công', cung], hs.length > 3 && ['Doanh thu mỗi giờ công cao nhất và thấp nhất', [hs[0].ma, hs[hs.length - 1].ma]], cao.length > 3 && ['Ba cửa hàng doanh thu cao nhất', cao.slice(0, 3).map((c) => c.ma)], bd.length > 1 && ['Hai cửa hàng báo động lớn nhất', bd.slice(0, 2).map((c) => c.ma)]].filter(Boolean) };
  }, [tat]);
  const them = a.length < 4 && <Sel value="" timKiem onChange={(m) => m && doiChon(m)} options={[{ value: '', label: a.length ? 'Thêm cửa hàng' : 'Chọn cửa hàng' }, ...cao.filter((c) => !chon.includes(c.ma)).map((c) => ({ value: c.ma, label: tenGon(c.ten), sub: [KV_TEN[c.kv], trTien(c.dt)].filter(Boolean).join(' · ') }))]} />;
  if (a.length < 2) return (
    <div className="ncch-sorong"><p>Chọn từ hai đến bốn cửa hàng để đặt cạnh nhau{a.length ? `. Đã có ${tenGon(a[0].ten)}` : ''}.</p><div className="ncch-sothem">{them}</div>
      {goi.length > 0 && <><p>Hoặc mở nhanh một phép so:</p><div className="ncch-goi">{goi.map(([t, ms]) => <button type="button" key={t} onClick={() => setChon(ms)}><b>{t}</b><span>{ms.map((m) => tenGon(tat.find((c) => c.ma === m).ten)).join(', ')}</span></button>)}</div></>}</div>);
  const mx = (f) => Math.max(1e-9, ...a.map((c) => Math.abs(n0(f(c))))), mL = Math.max(20, mx((c) => c.lech)), spM = Math.max(1, ...a.flatMap((c) => c.sp14 || [])), mG = mx((c) => c.gio);
  const thanh = (f, chu, mau = '#1E5F63', max) => (c) => <><b>{chu(c)}</b><i className="ncch-st"><i style={{ width: (Math.abs(n0(f(c))) / (max || mx(f))) * 100 + '%', background: mau }} /></i></>;
  const pt = (v) => (v == null ? '—' : fmt(v) + '%');
  const dong = [
    ['Doanh thu cửa hàng', thanh((c) => c.dt, (c) => trTien(c.dt))],
    ['Tăng giảm', (c) => <DaiLech v={c.lech} max={mL} />],
    a.some((c) => n0(c.dt_doi) > 0) && ['Đội sale tại cửa hàng', thanh((c) => c.dt_doi, (c) => (n0(c.dt_doi) > 0 ? trTien(c.dt_doi) : 'Không có'), '#3FB6A8')],
    [`14 ngày, đến ${thuCua(d.den)} ${ddmm(d.den)}`, (c) => <Duong14 ds={c.sp14 || []} max={spM} moc={c.moc} />],
    ['Số đơn', thanh((c) => c.don, (c) => fmt(c.don, c.don % 1 ? 1 : 0))],
    ['Giá trị mỗi đơn', thanh((c) => c.gtd, (c) => nghin(c.gtd))],
    ['Người làm việc', (c) => <ChumAnh ds={c.ns || []} toi={hep ? (a.length > 2 ? 1 : 3) : a.length > 2 ? 2 : 5} co={hep ? 32 : 28} />],
    ['Giờ công', (c) => <GioO c={c} max={mG} dv />],
    ['Doanh thu mỗi giờ công', thanh((c) => c.dt_gio, (c) => nghin(c.dt_gio), undefined, a.some(coHai) ? mx(gioCa) : undefined)],
    a.some(coHai) && ['Mỗi giờ công, tính cả TikTok', thanh(gioCa, (c) => nghin(gioCa(c)), '#C8642B')],
    a.some((c) => c.du != null) && ['Giờ thừa so với trước, cùng doanh thu', (c) => <DuO v={c.du} xau={c.xauGio} />],
    ['Tỷ trọng hàng sale', thanh((c) => c.sale_pt, (c) => pt(c.sale_pt), '#3FB6A8', 100)],
    ['Tỷ trọng mũ bảo hiểm', thanh((c) => c.bh_pt, (c) => pt(c.bh_pt), '#8C9BAB', 100)],
    a.some((c) => c.ly_do?.length) && ['Điểm chính', (c) => <ul>{(c.ly_do || []).slice(0, 3).map((l, i) => <li key={i} className={l.tot ? 'tot' : 'xau'} title={l.chu}>{gonLy(l.chu)}</li>)}</ul>],
  ].filter(Boolean);
  return (
    <div className="ncch-ss">
      <div className="ncch-ss-dau"><p>{cauSo(a)}</p>{them && <div className="ncch-sothem">{them}</div>}</div>
      <table>
        <thead><tr><th className="nhan" />{a.map((c) => <th key={c.ma}><TenO c={c} ctx={ctx} /><XepChip xep={c.xep} gon /><button type="button" className="bo" aria-label={`Bỏ ${tenGon(c.ten)}`} onClick={() => doiChon(c.ma)}><svg viewBox="0 0 16 16"><path d="M4 4l8 8M12 4l-8 8" /></svg></button></th>)}</tr></thead>
        <tbody>{dong.map(([ten, o]) => [
          <tr key={ten + 'n'} className="tren" aria-hidden="true"><th colSpan={a.length}>{ten}</th></tr>,
          <tr key={ten}><th className="nhan" scope="row">{ten}</th>{a.map((c) => <td key={c.ma}>{o(c)}</td>)}</tr>])}</tbody>
      </table>
    </div>);
}
// đường 14 ngày cùng một thang cho mọi cửa hàng đang so
function Duong14({ ds, max, moc }) {
  const [ref, W] = useRong(), H = 56, X = (i) => 3 + (i * (W - 8)) / Math.max(1, ds.length - 1), Y = (v) => H - 4 - (n0(v) / max) * (H - 10);
  return <div ref={ref} className="ncch-14">{W > 0 && ds.length > 1 && <svg width={W} height={H} aria-hidden="true"><line x1="0" x2={W} y1={H - 4} y2={H - 4} stroke="#E3E6E9" />{moc > 0 && moc <= max && <line x1="0" x2={W} y1={Y(moc)} y2={Y(moc)} className="ncdh-moc" />}<path d={ds.map((v, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1)).join('')} fill="none" stroke="#1E5F63" strokeWidth="2" strokeLinejoin="round" /><circle cx={X(ds.length - 1)} cy={Y(ds[ds.length - 1])} r="3.5" fill="#1E5F63" stroke="#fff" strokeWidth="1.5" /></svg>}</div>;
}
