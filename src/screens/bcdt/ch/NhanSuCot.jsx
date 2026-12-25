// NEW - 3.254.0: cột Nhân sự của bảng cửa hàng — ảnh nhỏ những người đã làm trong kỳ, bấm vào xem danh sách (tên, số ngày làm, giờ công).
// Tên và ảnh do máy chủ trả theo quyền (fn_bc_ns_nguoi): tài khoản không được xem thì chỉ có số người.
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { fmt } from '../chung.js';
import { TEN, ngh, moiNgay } from '../ten.js';
import { AnhNv, chuTat, chucVu } from '../../pthcm/nc/bo.jsx';
import { HQ } from './cotCh.js';
import './nhanSuCot.css';

const TOI = 5, MAU = ['#1E5F63', '#2F6FB3', '#8A6A1F', '#7A4B2A', '#3C6E47', '#A23B5B'];
// người đã làm theo kênh đang xem: bán tại cửa hàng = nhân viên cửa hàng, đội sale = người của đội
export function dsNguoi(nguoi, ma, kenh) {
  if (!nguoi?.xem) return null; const a = nguoi.ch.get(ma) || [];
  return a.map((x) => ({ ...x, ngay: kenh === 'CH' ? x.nq : kenh === 'DS' ? x.nd : Math.max(x.nq, x.nd), gio: kenh === 'CH' ? x.gq : kenh === 'DS' ? x.gd : x.gq + x.gd })).filter((x) => x.gio > 0).sort((p, q) => q.gio - p.gio);
}
export function soNguoi(nguoi, ds, kenh) { if (!nguoi?.xem) return null; const s = new Set(); ds.forEach((r) => (dsNguoi(nguoi, r.ma, kenh) || []).forEach((x) => s.add(x.ma_nv))); return s.size; }

function Mat({ nv }) {
  const [hong, setHong] = useState(false), co = nv.anh && !hong;
  return <i style={co ? undefined : { background: MAU[[...nv.ma_nv].reduce((s, c) => s + c.charCodeAt(0), 0) % MAU.length] }}>{co ? <img src={nv.anh} alt="" loading="lazy" decoding="async" onError={() => setHong(true)} /> : chuTat(nv.ten)}</i>;
}
export function OMat({ r, ds, mo }) {
  if (!ds) return <td className="so">{r.nvk ? fmt(r.nvk) : <span className="mo">—</span>}</td>;
  if (!ds.length) return <td className="so"><span className="mo">—</span></td>;
  return (
    <td className="nsc-o"><button type="button" className="nsc" title={ds.map((x) => x.ten).join(', ')} aria-label={`${ds.length} người làm ở ${r.ten}, bấm để xem`} onClick={(e) => { e.stopPropagation(); mo({ r, ds }); }}>
      <span className="nsc-chum">{ds.slice(0, TOI).map((x) => <Mat key={x.ma_nv} nv={x} />)}{ds.length > TOI && <i className="them">+{ds.length - TOI}</i>}</span><b>{ds.length}</b>
    </button></td>);
}

export function HopNguoi({ r, ds, kyChu, mot, kenhTen, dong, moHoSo }) {
  useEffect(() => { const f = (e) => { if (e.key === 'Escape') { e.stopPropagation(); dong(); } }; window.addEventListener('keydown', f, true); return () => window.removeEventListener('keydown', f, true); }, [dong]);
  const tong = ds.reduce((s, x) => s + x.gio, 0);
  return createPortal(
    <div className="nsc-nen" role="dialog" aria-modal="true" aria-label={'Nhân sự ' + r.ten} onMouseDown={(e) => { if (e.target === e.currentTarget) dong(); }}>
      <div className="nsc-hop">
        <header><div><h3>{r.ten}</h3><p>{kyChu} · {kenhTen}</p></div><button type="button" onClick={dong}>Đóng</button></header>
        <dl>
          <div><dt>{moiNgay(TEN.dt, mot)}</dt><dd>{ngh(r.dtn)}</dd></div><div><dt>{TEN.gio}</dt><dd>{fmt(tong, 1)}</dd></div>
          <div><dt>{TEN.dtg}</dt><dd>{r.dtg ? ngh(r.dtg) : '—'}</dd></div><div><dt>{TEN.hq}</dt><dd>{r.hq ? <span className={'hqo ' + HQ[r.hq][1]}>{HQ[r.hq][0]}</span> : '—'}</dd></div>
        </dl>
        <ul className={mot ? 'mot' : ''}>{ds.map((x) => (
          <li key={x.ma_nv}><AnhNv nv={x} co={44} /><div><b>{x.ten}</b><small>{[chucVu(x.chuc_vu), x.nd > 0 ? 'có làm theo đội sale' : ''].filter(Boolean).join(' · ') || ' '}</small></div>
            {!mot && <span><b>{fmt(x.ngay)}</b> ngày</span>}<span><b>{fmt(x.gio, 1)}</b> giờ</span></li>))}</ul>
        <footer><span>Đơn vị tiền: nghìn đồng. Giờ công gồm cả giờ chờ duyệt và chưa giải trình.</span><button type="button" onClick={() => { dong(); moHoSo(r.ma); }}>Mở hồ sơ cửa hàng</button></footer>
      </div>
    </div>, document.body);
}
