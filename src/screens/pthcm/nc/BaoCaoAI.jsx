// NEW - 3.243.0: thẻ "Báo cáo AI" — mở ra là một TÀI LIỆU hoàn chỉnh (bản mới nhất), không phải các thẻ số rời.
//   Bên cạnh: lịch và danh sách báo cáo theo ngày, tải PDF, tạo lại (Quản trị / Điều phối), tiến độ khi AI đang viết.
//   Nội dung do luồng AI viết (pt_bcai.bao_cao), số và hình lấy từ gói số liệu đã chốt (pt_bcai.goi) qua src/lib/bcai — cùng lõi với bản PDF.
import { Fragment, useEffect, useMemo, useRef, useState, useLayoutEffect, useCallback } from 'react';
import { SUPABASE_URL, SUPABASE_ANON } from '../../../config.js';
import { IcDown, IcRefresh } from '../../../lib/icons.jsx';
import { goiPt, useTaiPt, congNgay } from '../chung.js';
import { Dang, Loi, Spark, XepChip } from './bo.jsx';
import { chuan, chuanGoi } from '../../../lib/bcai/chuan.js';
import { ve, tieuBd, hepDuoc, layTop } from '../../../lib/bcai/ve.js';
import { hinhChinh, bangNs, bangNgay, dongBangCh, cotBangCh, tachTruoc, dichViec, gioVN, chuGioSo, tenTepBcai } from '../../../lib/bcai/pdf.js';
import { goiDh, n0, coSo, so, soCd, tien, ngayVN, ddmm, kyChu, chuPt, ptLech, dauSo, oSo, soTrangDau, tenGon, timCh, tachDam, tachCuaHang, tenNguon, thuCua, laTuan, mocChinh, gioSoBo, CHU_SO_BO, tenMoc, TEN_KIEU, TEN_LOAI, TEN_TIN, TEN_KQ, TEN_XEP } from '../../../lib/bcai/du_lieu.js';
import BaoCaoBk, { laBanBk } from './BaoCaoBk.jsx';
import GopY, { TheGopY } from './GopY.jsx';
import './ncbc.css';

// các bước máy viết báo cáo (pt_bcai.buoc)
const BUOC = [['goi', 'Tổng hợp số liệu'], ['tim_hieu', 'AI đào sâu số liệu'], ['viet', 'AI viết bản thảo'], ['phan_bien', 'AI phản biện, soát từng con số'], ['chot', 'Chốt nội dung'], ['pdf', 'Dựng bản PDF']];
const dangLam = (b) => b && !['xong', 'loi'].includes(b.buoc);
const viTriBuoc = (b) => Math.max(0, BUOC.findIndex(([k]) => k === b));
const laIos = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/* ---------- chữ: **đậm** + tên cửa hàng bấm được ---------- */
// tên cửa hàng trong câu: thẻ a (không phải button) để chữ xuống dòng tự nhiên giữa câu
const TenCh = ({ ma, mo, children }) => <a role="button" tabIndex={0} className="ncbc-ten" onClick={() => mo(ma)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); mo(ma); } }}>{children}</a>;
function Chu({ t, goi, mo }) {
  return tachDam(t).map((x, i) => {
    const than = tachCuaHang(x.t, goi).map((y, j) => (y.ma ? <TenCh key={j} ma={y.ma} mo={mo}>{y.t}</TenCh> : <Fragment key={j}>{y.t}</Fragment>));
    return x.b ? <strong key={i}>{than}</strong> : <Fragment key={i}>{than}</Fragment>;
  });
}

const CO_DINH = new Set(['lech_ch', 'co_cau', 'nhom_ch', 'top_chinh', 'top_sale', 'khach_ly_do', 'gio_hai_cach', 'doi_nhom']);   // hình cao theo số dòng
/* ---------- hình: vẽ theo bề rộng thật của khung, rê chuột / chạm xem số, bấm cửa hàng mở hồ sơ ---------- */
function Hinh({ k, goi, mo, cao }) {
  const khung = useRef(null);
  const [w, setW] = useState(0);
  const [tt, setTt] = useState(null);
  useLayoutEffect(() => {
    const el = khung.current; if (!el) return undefined;
    const do1 = () => { const x = Math.floor(el.clientWidth); if (x > 0) setW((c) => (Math.abs(c - x) < 2 ? c : x)); };
    do1(); if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(do1); ro.observe(el); return () => ro.disconnect();
  }, []);
  const svg = useMemo(() => (w ? ve(k.loai, goi, { rong: w, co: w < 420 ? 11 : 12, ts: k.ts, man: true, cao: cao ? Math.max(215, Math.round(cao * Math.min(1, w / 620))) : w < 420 && !CO_DINH.has(k.loai) ? (k.loai === 'ma_tran' ? 330 : 215) : undefined }) : ''), [w, k, goi, cao]);
  const re = (e) => {
    const o = e.target.closest?.('[data-tt]'); if (!o) { setTt(null); return; }
    const a = o.getBoundingClientRect(), b = khung.current.getBoundingClientRect(), x = a.left + a.width / 2 - b.left;
    setTt({ d: o.getAttribute('data-tt').split('|'), x: Math.max(84, Math.min(b.width - 84, x)), y: Math.max(0, (a.height > 60 ? e.clientY : a.top) - b.top) });
  };
  const bam = (e) => { const m = e.target.closest?.('[data-ma]')?.getAttribute('data-ma'); if (m) mo(m); };
  return (
    <div className="ncbc-hinh" ref={khung} onPointerMove={re} onPointerDown={re} onPointerLeave={() => setTt(null)} onClick={bam}>
      {svg === null ? <p className="ncbc-khong">Không vẽ được hình này từ số liệu đã chốt.</p> : <div dangerouslySetInnerHTML={{ __html: svg }} />}
      {tt && <div className="ncbc-tt" style={{ left: tt.x, top: tt.y }} role="status">{tt.d.map((s, i) => (i ? <span key={i}>{s}</span> : <b key={i}>{s}</b>))}</div>}
    </div>);
}

/* ---------- mảnh nhỏ ---------- */
const mauLech = (v, nguoc, trung) => (trung || v == null || Math.abs(v) < 0.5 ? 'xam' : (nguoc ? v < 0 : v > 0) ? 'tang' : 'giam');
const DV = { 'triệu đồng': 'triệu', 'nghìn đồng': 'nghìn', 'tỷ đồng': 'tỷ' };
function So({ x, luoi }) {
  return (
    <div className="ncbc-so">
      <span>{luoi ? x.ten.replace(/ mỗi ngày$/, '') : x.ten}</span>
      <b>{x.so}<i>{x.dv === '%' ? '%' : DV[x.dv] || x.dv}</i></b>
      {x.moc && <small><em className={mauLech(x.moc.pt, x.moc.nguoc, x.moc.trung)}>{chuPt(x.moc.pt)}</em> so với {luoi ? '' : x.moc.ten + ', '}{x.moc.chu}</small>}
      {(luoi ? [x.them, x.phu, x.ghi] : [x.ghi]).filter(Boolean).map((t) => <small key={t} className="phu">{t}</small>)}
      {x.dau ? <u aria-hidden="true">{x.dau}</u> : null}
    </div>);
}
const Nhan = ({ loai, tin }) => <span className={'ncbc-nhan ' + loai}><i aria-hidden="true" />{TEN_LOAI[loai]}{tin ? <small>{TEN_TIN[tin]}</small> : null}</span>;
const LOP_XEP = { tot: 'tang', bao_dong: 'giam', thuong: 'xam' };

/* ---------- bảng ---------- */
const COT = {
  xep: ['Xếp loại', 't', (c) => <span className={'ncbc-xep ' + LOP_XEP[c.xep]}>{TEN_XEP[c.xep] || '—'}</span>], doi: ['Đội sale', 't', (c) => c.doi || '—'],
  dt: ['Doanh thu, triệu', 'p', (c) => soCd(n0(c.dt) / 1e6)], dt_doi: ['Đội sale, triệu', 'p', (c) => (n0(c.dt_doi) > 0 ? soCd(c.dt_doi / 1e6) : '—')], dt_onl: ['TikTok cửa hàng, triệu', 'p', (c) => (n0(c.dt_onl) > 0 ? soCd(c.dt_onl / 1e6) : '—')], dt_diem: ['Cửa hàng và đội sale, triệu', 'p', (c) => soCd((c.dt_diem ?? n0(c.dt) + n0(c.dt_doi)) / 1e6)],
  dt_moc: ['Trung bình cùng thứ, triệu', 'p', (c) => soCd(n0(c.dt_moc) / 1e6)], dt_truoc: ['Kỳ trước, triệu', 'p', (c) => soCd(n0(c.dt_truoc) / 1e6)], dt_tb7: ['Trung bình 7 ngày, triệu', 'p', (c) => soCd(n0(c.dt_tb7) / 1e6)], dt_t11: ['Trung bình tháng 11, triệu', 'p', (c) => soCd(n0(c.dt_t11) / 1e6)],
  lech: ['Chênh lệch, triệu', 'p', (c) => <em className={mauLech(c.dt - c.dt_moc)}>{dauSo(n0(c.dt) - n0(c.dt_moc), (v) => soCd(v / 1e6))}</em>], lech_pt: ['So với trung bình', 'g', (c) => { const v = ptLech(c.dt, c.dt_moc); return <em className={mauLech(v)}>{chuPt(v)}</em>; }],
  don: ['Đơn', 'g', (c) => so(c.don)], sl: ['Sản phẩm', 'g', (c) => so(c.sl)], gtd: ['Nghìn mỗi đơn', 'p', (c) => so(n0(c.gtd) / 1e3)], spd: ['Sản phẩm mỗi đơn', 'g', (c) => soCd(c.spd, 2)],
  gio: ['Giờ công', 'g', (c) => soCd(c.gio)], gio_moc: ['Giờ công trung bình', 'g', (c) => soCd(c.gio_moc)], gio_xua: ['Giờ công trước đây', 'g', (c) => soCd(c.gio_xua)], gio_lech: ['Giờ công chênh lệch', 'g', (c) => <em className={mauLech(c.gio_lech, true)}>{dauSo(c.gio_lech, (v) => soCd(v))}</em>],
  nv: ['Người', 'g', (c) => so(c.nv)], nv_moc: ['Người, trung bình', 'g', (c) => so(c.nv_moc, 1)], dt_gio: ['Nghìn mỗi giờ công', 'p', (c) => so(n0(c.dt_gio) / 1e3)], dt_gio_moc: ['Nghìn mỗi giờ công, trung bình', 'p', (c) => so(n0(c.dt_gio_moc) / 1e3)],
  dt_gio_ca: ['Tính cả TikTok, nghìn', 'p', (c) => so(n0(c.dt_gio_ca) / 1e3)], dt_gio_ca_moc: ['Tính cả TikTok, trung bình', 'p', (c) => so(n0(c.dt_gio_ca_moc) / 1e3)],
  bh_pt: ['Mũ bảo hiểm', 'g', (c) => so(c.bh_pt) + '%'], sale_pt: ['Doanh thu sale', 'g', (c) => so(c.sale_pt) + '%'], sale_sl_pt: ['Sản phẩm sale', 'g', (c) => so(c.sale_sl_pt) + '%'], het: ['Mã hết hàng', 'g', (c) => so(c.het)], phien: ['Lượt khách', 'g', (c) => so(c.phien)], mua: ['Khách mua', 'g', (c) => so(c.mua)],
  ly_do: ['Lý do chính', 't', (c) => <span className="ncbc-lydo">{(c.ly_do || []).map((x) => x?.chu).find(Boolean) || '—'}</span>], sp14: ['14 ngày', 't', (c) => <Spark ds={c.sp14} rong={84} cao={22} />],
};
function Bang({ dau, dong, khoa, tong }) {   // dau = [[tên, 't'|'g'|'p']], dong = [[ô…]]; màn hẹp: mỗi dòng thành một khối nhãn – số
  return (
    <table className={'ncbc-bang' + (dau.length <= 4 ? ' it' : '')}>
      <thead><tr>{dau.map(([t, a], i) => <th key={i} className={a}>{t}</th>)}</tr></thead>
      <tbody>{dong.map((r, i) => <tr key={khoa ? khoa(i) : i} className={tong && i === dong.length - 1 ? 'tong' : undefined}>{r.map((v, j) => <td key={j} className={dau[j][1]} data-ten={dau[j][0]}>{v}</td>)}</tr>)}</tbody>
    </table>);
}
function KhoiBang({ k, goi, mo }) {
  let than = null, phu = null;
  if (k.k === 'bang_rieng') {
    const laSo = k.cot.map((_, i) => k.dong.every((r) => typeof r[i] === 'number' || /^(?:tăng |giảm |thêm |bớt )?[−+-]?[\d.,]+\s*(%|triệu|tỷ|nghìn|giờ|đơn|tr)?$|^—$/.test((tachTruoc(r[i])?.[0] || String(r[i])).replace(/\*\*/g, ''))));
    than = <Bang dau={k.cot.map((t, i) => [t, i === 0 || !laSo[i] ? 't' : 'p'])} dong={k.dong.map((r) => r.map((v) => (typeof v === 'number' ? so(v, Number.isInteger(v) ? 0 : 1) : tachTruoc(v) ? <><Chu t={tachTruoc(v)[0]} goi={goi} mo={mo} /><small className="ncbc-truoc">{tachTruoc(v)[1]}</small></> : <Chu t={v} goi={goi} mo={mo} />)))} />;
    phu = k.nguon ? <p className="ncbc-nguon">Nguồn: {k.nguon}</p> : null;
  } else if (k.loai === 'ch' || k.loai === 'ch_xep') {
    const cot = cotBangCh(k).map((c) => COT[c]).filter(Boolean), ds = dongBangCh(goi, k);
    than = <Bang dau={[['Cửa hàng', 't'], ...cot]} khoa={(i) => ds[i].ma} dong={ds.map((c) => [<button key="t" type="button" className="ncbc-ten" onClick={() => mo(c.ma)}>{tenGon(c.ten)}</button>, ...cot.map((x) => x[2](c))])} />;
  } else if (k.loai === 'sp_chinh' || k.loai === 'sp_sale') {
    const ds = layTop(goi, k.loai === 'sp_sale' ? 'sale' : 'chinh').slice(0, k.n), hinh = goi?.hinh || {};
    than = <Bang dau={[['Sản phẩm', 't'], ['Số lượng', 'g'], ['Doanh thu, triệu', 'p'], ['Giá bình quân, nghìn', 'p']]} khoa={(i) => ds[i].ma}
      dong={ds.map((x) => [<span key="s" className="ncbc-sp">{hinh[x.ma] ? <img src={hinh[x.ma]} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none'; }} /> : null}<span>{x.ten && x.ten !== x.ma ? <>{x.ten}<small>{x.ma}</small></> : x.ma}</span></span>, so(x.sl), soCd(x.dt / 1e6), so(n0(x.gia) / 1e3)])} />;
  } else if (k.loai === 'ngay') {
    const x = bangNgay(goi), o = (v) => (v?.b ? <b>{v.b}</b> : v && typeof v === 'object' ? <em className={mauLech(v.pt)}>{chuPt(v.pt)}</em> : v);
    than = <Bang dau={x.cot} dong={[...x.dong, x.cuoi].map((r) => r.map(o))} tong />;
  } else {
    const x = bangNs(goi, k);
    than = <Bang dau={x.cot} dong={x.dong.map((r) => r.map((v, i) => (i === 0 ? <Chu key="c" t={v} goi={goi} mo={mo} /> : v)))} />;
  }
  return { than, phu };
}

/* ---------- khối nội dung ---------- */
const MUC = { tot: 'Điểm sáng', xau: 'Điểm cần chú ý', thuong: 'Điểm chính' };
const Van = ({ t, goi, mo }) => t.split(/\n+/).filter((x) => x.trim()).map((d, i) => <p key={i} className="ncbc-van"><Chu t={d} goi={goi} mo={mo} /></p>);
const NhanManh = ({ k, goi, mo }) => <blockquote className={'ncbc-nhanmanh ' + k.muc}><span>{MUC[k.muc] || MUC.thuong}</span><p><Chu t={k.chu} goi={goi} mo={mo} /></p></blockquote>;
const HinhCo = ({ k, goi, mo, cao }) => <figure className="ncbc-fig"><figcaption>{tieuBd(k, goi)}</figcaption><Hinh k={k} goi={goi} mo={mo} cao={cao} />{k.chu ? <p className="ncbc-ghi"><Chu t={k.chu} goi={goi} mo={mo} /></p> : null}</figure>;

function HoSo({ k, goi, mo }) {
  const c = timCh(goi, k.ma), p = ptLech(c.dt, c.dt_moc), pg = coSo(c.dt_gio_moc) ? ptLech(c.dt_gio, c.dt_gio_moc) : null;
  const coTt = n0(c.dt_onl) >= 1e6 && coSo(c.dt_gio_ca), pc = coTt && coSo(c.dt_gio_ca_moc) ? ptLech(c.dt_gio_ca, c.dt_gio_ca_moc) : null;
  const dong = [['Doanh thu cửa hàng', tien(c.dt), p == null ? '' : chuPt(p), mauLech(p)], n0(c.dt_doi) > 0 && ['Đội sale tại cửa hàng', tien(c.dt_doi)], ['Giờ công', soCd(c.gio) + ' giờ', coSo(c.gio_lech) && Math.abs(c.gio_lech) >= 1 ? dauSo(c.gio_lech, (v) => so(v)) + ' giờ' : '', mauLech(c.gio_lech, true)], ['Mỗi giờ công', tien(c.dt_gio), pg == null ? '' : chuPt(pg), mauLech(pg)], coTt && ['Tính cả TikTok', tien(c.dt_gio_ca), pc == null ? '' : chuPt(pc), mauLech(pc)]].filter(Boolean);
  const hk = useMemo(() => ({ loai: 'ns_ch', ts: { ma_ch: k.ma } }), [k.ma]);
  return (
    <div className="ncbc-hoso">
      <header>
        <button type="button" className="ncbc-ten to" onClick={() => mo(k.ma)}>{tenGon(c.ten)}</button>
        {c.xep && <XepChip xep={c.xep} gon />}
        <dl>{dong.map(([a, b, l, m]) => <div key={a}><dt>{a}</dt><dd>{b}{l ? <em className={m}>{l}</em> : null}</dd></div>)}</dl>
      </header>
      <div>{k.chu ? <Van t={k.chu} goi={goi} mo={mo} /> : null}<Hinh k={hk} goi={goi} mo={mo} cao={250} /></div>
    </div>);
}
function GiaThuyet({ k, goi, mo }) {
  const cot = (t, ds) => ds.length > 0 && <div><h4>{t}</h4><ul>{ds.map((x, i) => <li key={i}><Chu t={x} goi={goi} mo={mo} /></li>)}</ul></div>;
  return (
    <div className="ncbc-gia">
      <aside><Nhan loai="gia_thuyet" /><p>Chưa phải kết luận, cần kiểm chứng</p></aside>
      <div><p className="ncbc-gia-chu"><Chu t={k.chu} goi={goi} mo={mo} /></p>
        <div className="ncbc-gia-cot">{cot('Số liệu ủng hộ', k.ung_ho)}{cot('Số liệu chưa ủng hộ', k.phan_bac)}</div>
        {k.kiem ? <p className="ncbc-kiem"><b>Cách kiểm chứng:</b> <Chu t={k.kiem} goi={goi} mo={mo} /></p> : null}</div>
    </div>);
}
// ghép khối giống bản PDF: hình hẹp đi cặp với 1–2 đoạn lời ngay sau, đổi bên mỗi lần
function ghep(khoi, st) {
  const ra = [];
  for (let i = 0; i < khoi.length; i++) {
    const k = khoi[i];
    if (k.k === 'bd' && hepDuoc(k.loai)) {
      const loi = []; let n = 0;
      for (let j = i + 1; j < khoi.length && loi.length < 2; j++) { const l = khoi[j]; if (l.k !== 'van' && l.k !== 'nhan') break; if (n + l.chu.length > 460) break; n += l.chu.length; loi.push(l); }
      if (n > 90) { ra.push({ k: 'cap', hinh: k, loi, trai: st.trai }); st.trai = !st.trai; i += loi.length; continue; }
    }
    ra.push(k);
  }
  return ra;
}
function Khoi({ k, goi, mo }) {
  switch (k.k) {
    case 'cap': return <div className={'ncbc-cap' + (k.trai ? '' : ' phai')}><HinhCo k={k.hinh} goi={goi} mo={mo} /><div>{k.loi.map((l, i) => (l.k === 'van' ? <Van key={i} t={l.chu} goi={goi} mo={mo} /> : <NhanManh key={i} k={l} goi={goi} mo={mo} />))}</div></div>;
    case 'van': return <div><Van t={k.chu} goi={goi} mo={mo} /></div>;
    case 'nhan': return <NhanManh k={k} goi={goi} mo={mo} />;
    case 'y': return <div className="ncbc-ys">{k.ds.map((y, i) => <div className="ncbc-hang" key={i}><Nhan loai={y.loai} tin={y.tin} /><div className="ke"><p className="ncbc-van"><Chu t={y.chu} goi={goi} mo={mo} /></p>{y.kiem ? <p className="ncbc-kiem"><b>Cách kiểm chứng:</b> <Chu t={y.kiem} goi={goi} mo={mo} /></p> : null}</div></div>)}</div>;
    case 'so': return <div className="ncbc-dai">{k.ds.map((o) => oSo(goi, o)).filter(Boolean).map((x, i) => <So key={i} x={x} />)}</div>;
    case 'bd': return <HinhCo k={k} goi={goi} mo={mo} />;
    case 'bang': case 'bang_rieng': { const { than, phu } = KhoiBang({ k, goi, mo }); return <figure className="ncbc-fig">{k.tieu ? <figcaption>{k.tieu}</figcaption> : null}{than}{phu}</figure>; }
    case 'ho_so': return <HoSo k={k} goi={goi} mo={mo} />;
    case 'gia_thuyet': return <GiaThuyet k={k} goi={goi} mo={mo} />;
    default: return null;
  }
}

/* ---------- tờ báo cáo ---------- */
function ToBaoCao({ r, mo }) {
  const goi = useMemo(() => ({ ...chuanGoi(r.goi), hinh: r.hinh || {} }), [r]);
  const bc = useMemo(() => chuan(r.bao_cao, goi), [r, goi]);
  const dh = goiDh(goi), h = useMemo(() => hinhChinh(bc, goi), [bc, goi]), soD = useMemo(() => soTrangDau(goi, bc, 6), [goi, bc]);
  const phan = useMemo(() => { const st = { trai: true }; return bc.phan.map((p) => ({ ...p, khoi: ghep(p.khoi, st) })); }, [bc]);
  const truoc = ['canh_bao', 'co_hoi'].includes(bc.kieu_bc), tuan = laTuan(dh), gio = chuGioSo(goi), mk = dh.moc?.[mocChinh(dh)];
  // việc: lấy bản có kết quả đánh giá nếu máy chủ đã đối chiếu
  const viec = bc.viec.map((v, i) => { const d = (r.viec || []).find((x) => x.stt === i + 1) || (r.viec || [])[i]; return d?.viec && d.ket_qua ? { ...v, ket_qua: d.ket_qua, ghi_chu: d.ghi_chu } : v; });
  const tomTat = bc.tom_tat.length > 0 && <div className="ncbc-kl"><h3>Kết luận chính</h3><ul>{bc.tom_tat.map((y, i) => <li key={i} className={y.loai}><i aria-hidden="true" /><p><Chu t={y.chu} goi={goi} mo={mo} />{y.loai === 'gia_thuyet' ? <small>Giả thuyết, cần kiểm chứng</small> : null}</p></li>)}</ul></div>;
  const nhinLai = bc.nhin_lai.length > 0 && <section><h2>{tuan ? 'Việc đã đề xuất trong tuần, tới đâu rồi' : 'Nhìn lại việc đã đề xuất kỳ trước'}</h2>{bc.nhin_lai.map((v, i) => <div className="ncbc-hang" key={i}><span className={'ncbc-kq ' + v.ket_qua}><i aria-hidden="true" />{TEN_KQ[v.ket_qua]}</span><div className="ke"><p className="ncbc-van"><strong><Chu t={v.viec} goi={goi} mo={mo} /></strong></p>{v.chu ? <p className="ncbc-ghi"><Chu t={v.chu} goi={goi} mo={mo} /></p> : null}</div></div>)}</section>;
  const viec3 = viec.length > 0 && <div className="ncbc-v3"><h3>{viec.length === 1 ? 'Việc cần làm trước' : `${viec.length === 2 ? 'Hai' : 'Ba'} việc cần làm trước`}</h3><ol>{viec.slice(0, 3).map((v, i) => <li key={i}><b>{i + 1}</b><p><Chu t={v.viec} goi={goi} mo={mo} /></p><span><strong>{v.ai}</strong>{v.han ? `Hạn ${ddmm(v.han)}` : ''}</span></li>)}</ol></div>;
  const hinh = h && <HinhCo k={h} goi={goi} mo={mo} cao={CO_DINH.has(h.loai) ? undefined : 320} />;
  const gh = [...(dh.tam_tinh ? ['Số liệu tạm tính vì kỳ báo cáo có ngày chưa kết thúc.'] : []), ...bc.gioi_han];
  return (
    <article className={'ncbc-to k-' + bc.kieu_bc} lang="vi">
      <header>
        <div className="ncbc-dau"><div><b>Nón Sơn</b><span>Phân tích khu vực {dh.ten_kv}{gio ? <small>{gio}</small> : null}</span></div><div><b>{TEN_KIEU[bc.kieu_bc]}</b><span>{kyChu(dh.tu, dh.den) || `${thuCua(r.ngay)}, ${ngayVN(r.ngay)}`}</span></div></div>
        <h1>{bc.tieu_de}</h1>
        {bc.mot_cau ? <p className="ncbc-motcau"><Chu t={bc.mot_cau} goi={goi} mo={mo} /></p> : null}
      </header>
      <div className="ncbc-mo">
        <div className="ncbc-luoi">{soD.map((x, i) => <So key={i} x={x} luoi />)}</div>
        <p className="ncbc-nguon">{tuan ? `Mỗi số là trung bình một ngày. Tăng giảm so với tuần trước${mk?.tu ? ` (${ddmm(mk.tu)} – ${ddmm(mk.den)})` : ''}.` : `Tăng giảm so với ${tenMoc(dh, mocChinh(dh)).replace(/^T/, 't')}. 7 ngày trước là trung bình mỗi ngày.`}{gioSoBo(goi) ? CHU_SO_BO : ''}</p>
        {truoc ? tomTat : hinh}{truoc ? hinh : tomTat}{viec3}
      </div>
      {tuan ? nhinLai : null}
      {phan.map((p, i) => <section key={i}><h2>{p.tieu_de}</h2>{p.khoi.map((k, j) => <Khoi key={j} k={k} goi={goi} mo={mo} />)}</section>)}
      {tuan ? null : nhinLai}
      {viec.length > 0 && <section><h2>{viec.length > 1 ? 'Việc đề xuất: lý do và cách đo' : 'Việc đề xuất'}</h2><ol className="ncbc-viec">{viec.map((v, i) => <li key={i}><b className="stt">{i + 1}</b><div><p className="ten"><Chu t={v.viec} goi={goi} mo={mo} /></p>{v.vi_sao ? <p className="ncbc-ghi"><Chu t={v.vi_sao} goi={goi} mo={mo} /></p> : null}</div>
        <dl>{[['Phụ trách', v.ai], ['Hạn', v.han ? ngayVN(v.han) : ''], ['Nơi thực hiện', v.ma_ch && <button type="button" className="ncbc-ten" onClick={() => mo(v.ma_ch)}>{tenGon(timCh(goi, v.ma_ch)?.ten)}</button>], ['Đo bằng', dichViec(v, goi)], ['Kết quả', v.ket_qua && <span className={'ncbc-kq ' + v.ket_qua}><i aria-hidden="true" />{TEN_KQ[v.ket_qua] || v.ket_qua}{v.ghi_chu ? `, ${v.ghi_chu}` : ''}</span>]].filter((x) => x[1]).map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl></li>)}</ol></section>}
      <footer><h3>Giới hạn số liệu</h3><div>{gh.length > 0 && <ul>{gh.map((x, i) => <li key={i}><Chu t={x} goi={goi} mo={mo} /></li>)}</ul>}
        <p>{tenNguon(r.nguon)}{r.mo_hinh && r.nguon === 'ai' ? ` (mô hình ${r.mo_hinh})` : ''}{r.xong_luc ? `, hoàn thành lúc ${gioVN(r.xong_luc)}` : ''}. Doanh thu là thành tiền của mũ bảo hiểm và nón vải do cửa hàng bán, không tính túi và phụ kiện.{n0(dh.tb?.dt_doi) > 0 ? ' Doanh thu mỗi giờ công tính cả phần bán và giờ công của đội sale đứng tại cửa hàng.' : ''}{n0(dh.tb?.dt_onl) > 0 ? ' Nhân viên phát trực tiếp TikTok chấm công tại cửa hàng, nên giờ công được xét thêm cách tính cả TikTok; doanh thu TikTok không nằm trong doanh thu cửa hàng và có báo cáo riêng.' : ''}</p></div></footer>
    </article>);
}

/* ---------- lịch nhỏ ---------- */
function Lich({ ds, chon, onChon, homNay }) {
  const [thang, setThang] = useState((chon || homNay).slice(0, 7));
  useEffect(() => { if (chon) setThang(chon.slice(0, 7)); }, [chon]);
  const co = useMemo(() => { const m = new Map(); ds.forEach((b) => { if (!m.has(b.ngay) || (m.get(b.ngay).kieu !== 'ngay' && b.kieu === 'ngay')) m.set(b.ngay, b); }); return m; }, [ds]);
  const dau = thang + '-01', lui = (new Date(dau + 'T12:00:00Z').getUTCDay() + 6) % 7, doi = (n) => { const d = new Date(dau + 'T12:00:00Z'); d.setUTCMonth(d.getUTCMonth() + n); setThang(d.toISOString().slice(0, 7)); };
  const o = Array.from({ length: 42 }, (_, i) => congNgay(dau, i - lui)).filter((d, i, a) => i < 35 || a.slice(35).some((x) => x.startsWith(thang)));
  return (
    <div className="ncbc-lich">
      <div className="ncbc-lich-dau"><button type="button" aria-label="Tháng trước" onClick={() => doi(-1)}><svg viewBox="0 0 16 16"><path d="M10 3L5 8l5 5" /></svg></button><b>Tháng {Number(thang.slice(5))}/{thang.slice(0, 4)}</b><button type="button" aria-label="Tháng sau" disabled={thang >= homNay.slice(0, 7)} onClick={() => doi(1)}><svg viewBox="0 0 16 16"><path d="M6 3l5 5-5 5" /></svg></button></div>
      <div className="ncbc-lich-o">{['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((t) => <span key={t}>{t}</span>)}
        {o.map((d) => { const b = co.get(d); return <button key={d} type="button" disabled={!b} className={(d.startsWith(thang) ? '' : 'ngoai ') + (b ? 'co ' : '') + (d === chon ? 'on' : '')} title={b?.tieu_de || undefined} aria-label={ngayVN(d) + (b ? ', có báo cáo' : '')} onClick={() => b && onChon(b.id)}>{Number(d.slice(8))}</button>; })}</div>
    </div>);
}

/* ---------- trang ---------- */
// báo động máy chủ ghi trong 3 ngày gần nhất (chỉ Quản trị nhận được): chưa có bản để gửi, chưa gửi được, đứt kết nối lúc gửi…
function BaoDong({ ds, coBc, chon }) {
  const [het, setHet] = useState(false), hien = het ? ds : ds.slice(0, 2);
  return (
    <div className="ncbc-loi ncbc-bd" role="status">
      <b>{ds.length} báo động trong 3 ngày qua</b>
      <ul>{hien.map((x, i) => <li key={`${x.ma}|${x.luc}|${i}`}><p>{x.chu || 'Không rõ nội dung'}</p><small>{x.ngay ? `Báo cáo ngày ${ddmm(x.ngay)}. ` : ''}{x.luc ? `Ghi lúc ${gioVN(x.luc)}` : ''}</small>{coBc(x.bc_id) ? <button type="button" onClick={() => chon(x.bc_id)}>Mở báo cáo này</button> : null}</li>)}</ul>
      {ds.length > 2 && <button type="button" aria-expanded={het} onClick={() => setHet((v) => !v)}>{het ? 'Thu gọn' : `Xem thêm ${ds.length - 2} báo động`}</button>}
    </div>);
}
export default function BaoCaoAI({ ctx }) {
  const { user, kv, tenKv, ql, homNay, homQua, baoToast } = ctx;
  const [lan, setLan] = useState(0);
  const [id, setId] = useState(null);                 // null = bản mới nhất
  const [moDs, setMoDs] = useState(false);
  const [viecDang, setViecDang] = useState('');
  const [hoi, setHoi] = useState(false);
  const [the, setThe] = useState('bc');               // bc = báo cáo | gy = góp ý | hieu = điều đã nhớ (chỉ Quản trị, Điều phối)
  const ds = useTaiPt(true, 'fn_bcai_ds', { p_token: user.token, p_kv: kv, p_gioi_han: 90 }, `${kv}|${ctx.lan}|${lan}`);
  const bc = useTaiPt(true, 'fn_bcai_xem', { p_token: user.token, p_id: id, p_kv: kv }, `${kv}|${id}|${ctx.lan}|${lan}`);
  const bd = useTaiPt(!!ql, 'fn_bcai_bao_dong', { p_token: user.token, p_kv: kv }, `${kv}|${ctx.lan}|${lan}`), dsBd = ql && Array.isArray(bd.d) ? bd.d : [];
  const tat = Array.isArray(ds.d) ? ds.d : [], r = bc.d, lam = tat.find(dangLam), cot = useRef(null);
  const dsXem = tat.filter((b) => b.tieu_de && b.buoc !== 'loi'), loiMoi = ql && tat[0]?.buoc === 'loi' ? tat[0] : null;
  // đang có bản được viết: hỏi lại mỗi 10 giây; viết xong thì tự mở bản mới
  const lamId = lam?.id, truoc = useRef(null);
  useEffect(() => { if (truoc.current && !lamId) setId(null); truoc.current = lamId || null; if (!lamId) return undefined; const t = setInterval(() => { if (!document.hidden) setLan((x) => x + 1); }, 10000); return () => clearInterval(t); }, [lamId]);
  const mo = useCallback((ma) => ctx.moCh(ma, r?.ngay), [ctx, r?.ngay]);
  const chon = (x) => { setId(x); setThe('bc'); setMoDs(false); cot.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }); };
  const chay = async (k, f) => { if (viecDang) return; setViecDang(k); try { await f(); } catch (e) { baoToast(e?.message || String(e)); } finally { setViecDang(''); } };
  const taiPdf = () => chay('pdf', async () => {
    const x = await fetch(SUPABASE_URL + '/functions/v1/pt-bcai-pdf', { method: 'POST', headers: { apikey: SUPABASE_ANON, 'Content-Type': 'application/json' }, body: JSON.stringify({ token: user.token, id: r.id }) });
    const j = await x.json().catch(() => ({}));
    if (!x.ok || !j.ok) throw new Error(j.loi || 'Chưa dựng được bản PDF, vui lòng thử lại sau ít phút');
    const ten = j.ten || tenTepBcai(r);
    if (laIos() && navigator.canShare) {               // iPhone: mở bảng chia sẻ để lưu tệp hoặc gửi ngay
      const b = await (await fetch(j.url)).blob(), f = new File([b], ten, { type: 'application/pdf' });
      if (navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f], title: ten }); return; } catch (e) { if (e?.name === 'AbortError') return; } }
    }
    const a = document.createElement('a'); a.href = j.url; a.download = ten; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove();
  });
  const tao = () => chay('tao', async () => {
    setHoi(false);
    await goiPt('fn_bcai_tao', { p_token: user.token, p_kv: kv, p_ngay: r?.ngay || homQua, p_kieu: r?.kieu || 'ngay' });
    baoToast('Đã bắt đầu viết lại báo cáo, bản mới sẽ tự hiện khi xong'); setLan((x) => x + 1);
  });

  const buoc = lam ? viTriBuoc(lam.buoc) : -1;
  return (
    <div className="ncbc" ref={cot}>
      <main>
        {ql && <TheGopY the={the} setThe={setThe} />}
        {ql && the !== 'bc' ? <GopY key={kv} ctx={ctx} the={the} bcId={r?.id} moBc={chon} />
          : bc.loi ? <Loi chu={bc.loi} thuLai={() => setLan((x) => x + 1)} />
          : r?.bao_cao ? <div className={bc.dang && r.id !== id && id ? 'ncbc-mo-nhat' : ''}>{laBanBk(r) ? <BaoCaoBk key={r.id} r={r} mo={mo} /> : <ToBaoCao key={r.id} r={r} mo={mo} />}</div>
            : bc.dang || !ds.d ? <Dang chu="Đang mở báo cáo…" />
              : <div className="ncbc-trong"><h2>{lam ? 'Báo cáo đầu tiên đang được viết' : `Khu vực ${tenKv} chưa có báo cáo AI`}</h2><p>{lam ? 'Trang sẽ tự hiện báo cáo khi AI viết xong.' : 'Báo cáo được viết tự động lúc nửa đêm mỗi ngày từ số liệu của ngày vừa kết thúc.'}{!lam && ql ? ` Có thể tạo ngay báo cáo ngày ${ngayVN(homQua)}.` : ''}</p>{!lam && ql ? <button type="button" className="btn btn-ai" disabled={!!viecDang} onClick={tao}>Tạo báo cáo ngày {ddmm(homQua)}</button> : null}</div>}
      </main>
      <aside className="ncbc-ben">
        <div className="ncbc-nut">
          <button type="button" className="btn btn-ai" disabled={!r?.bao_cao || !!viecDang} onClick={taiPdf}><IcDown /> {viecDang === 'pdf' ? 'Đang chuẩn bị tệp…' : 'Tải PDF'}</button>
          {ql && r?.bao_cao && <button type="button" className="ncbc-phu" disabled={!!viecDang || !!lam} onClick={() => setHoi((x) => !x)}><IcRefresh /> Tạo lại</button>}
          <button type="button" className="ncbc-phu ncbc-mods" aria-expanded={moDs} onClick={() => setMoDs((x) => !x)}>{r ? `Ngày ${ddmm(r.ngay)}` : 'Chọn ngày'}<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 6l5 5 5-5" /></svg></button>
        </div>
        {hoi && <div className="ncbc-hoi"><p>AI sẽ viết lại báo cáo ngày {ngayVN(r.ngay)} từ số liệu mới nhất, mất vài phút. Bản đang xem vẫn mở được cho tới khi bản mới xong.</p><div><button type="button" className="ncbc-phu dam" onClick={tao}>Viết lại</button><button type="button" className="ncbc-phu" onClick={() => setHoi(false)}>Đóng</button></div></div>}
        {lam && <div className="ncbc-lam" role="status"><b>Đang viết báo cáo ngày {ddmm(lam.ngay)}</b><ol>{BUOC.map(([k, t], i) => <li key={k} className={i < buoc ? 'xong' : i === buoc ? 'nay' : ''}>{t}</li>)}</ol></div>}
        {dsBd.length > 0 && <BaoDong ds={dsBd} coBc={(x) => !!x && dsXem.some((b) => b.id === x)} chon={chon} />}
        {loiMoi && <div className="ncbc-loi"><b>Lần viết ngày {ddmm(loiMoi.ngay)} không hoàn thành</b><p>{loiMoi.loi || 'Không rõ nguyên nhân'}</p></div>}
        <div className={'ncbc-kho' + (moDs ? ' mo' : '')}>
          <Lich ds={dsXem} chon={r?.ngay} onChon={chon} homNay={homNay} />
          {ds.loi ? <p className="ncbc-khong">{ds.loi}</p> : dsXem.length > 0 && <ul className="ncbc-ds">{dsXem.slice(0, 40).map((b) => (
            <li key={b.id}><button type="button" className={r?.id === b.id ? 'on' : ''} aria-current={r?.id === b.id ? 'true' : undefined} onClick={() => chon(b.id)}><span><b>{b.kieu === 'tuan' ? `Tuần đến ${ddmm(b.ngay)}` : `${thuCua(b.ngay)} ${ddmm(b.ngay)}`}</b><i>{(TEN_KIEU[b.kieu_bc] || 'Toàn diện khu vực').replace('Báo cáo ', '').replace(/^./, (x) => x.toUpperCase())}{b.nguon === 'luat' ? ', tự động' : ''}{b.thu ? ', bản thử' : ''}</i></span><em>{b.tieu_de}</em></button></li>))}</ul>}
        </div>
      </aside>
    </div>);
}
