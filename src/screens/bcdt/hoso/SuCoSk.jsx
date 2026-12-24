// NEW - 3.242.x: HỒ SƠ CỬA HÀNG — sự cố (phiếu hỗ trợ 247 chưa Hoàn tất / Huỷ, như SQL 389) + điểm sức khỏe (pt_sk_ngay)
import { useState } from 'react';
import { fmt, n0, ngayVN, ddmm } from '../chung.js';
import { DuongNho } from './BieuDoHs.jsx';
import { MUC, mucCua, luc } from '../../pthcm/vh/chung.js';
import { TT_PHIEU, MUC_PHIEU } from './tienIch.js';
import { Muc, Trong } from './ThanhPhan.jsx';

const ngayMo = (iso) => (iso ? Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 864e5)) : null);

function Phieu({ p }) {
  const [ten, lop] = MUC_PHIEU[p.md] || [String(p.muc_do || '').replace(/^\d+\.\s*/, '').split(':')[0] || 'Chưa rõ mức', 'xam'];
  const mo = !['HOAN_TAT', 'HUY'].includes(p.tt);
  const nm = ngayMo(p.tao_luc);
  return (
    <li className={'bchs-phieu' + (mo ? '' : ' xong')}>
      <div className="bchs-phieu-dau">
        <span className={'bchs-nhan ' + (mo ? lop : 'xam')}>{ten}</span>
        {p.gap && mo && <span className="bchs-nhan do">Gấp</span>}
        <b>{p.hang_muc || 'Phiếu hỗ trợ'}</b>
        <small>{p.ma}</small>
      </div>
      {p.mo_ta && <p>{p.mo_ta}</p>}
      <div className="bchs-phieu-chan">
        <span>{p.pb || 'Chưa giao phòng ban'}</span>
        <span className={mo ? (p.tt === 'PB_XONG' ? 'vang' : 'do') : ''}>{TT_PHIEU[p.tt] || p.tt || '—'}</span>
        <span>Tạo {luc(p.tao_luc)}{mo && nm != null ? ` · đã mở ${fmt(nm)} ngày` : ''}</span>
      </div>
    </li>);
}

export function SuCo({ sc }) {
  const [xemXong, setXemXong] = useState(false);
  const ds = sc?.ds || [];
  const mo = ds.filter((p) => !['HOAN_TAT', 'HUY'].includes(p.tt));
  const xong = ds.filter((p) => ['HOAN_TAT', 'HUY'].includes(p.tt));
  return (
    <Muc id="bchs-suco" ten="Sự cố" phu="Phiếu hỗ trợ 247 chưa hoàn tất của cửa hàng"
      nut={<span className={'bchs-nhan ' + (mo.length ? 'do' : 'xanh')}>{mo.length ? `${fmt(mo.length)} phiếu đang mở` : 'Không có phiếu đang mở'}</span>}>
      {mo.length ? <ul className="bchs-phieu-ds">{mo.map((p) => <Phieu key={p.ma} p={p} />)}</ul> : <Trong chu="Cửa hàng không có phiếu hỗ trợ nào đang chờ xử lý." />}
      {xong.length > 0 && (<>
        <button className="bchs-nut-chu" onClick={() => setXemXong((x) => !x)}>{xemXong ? 'Ẩn' : 'Xem'} {fmt(xong.length)} phiếu đã xong trong 60 ngày</button>
        {xemXong && <ul className="bchs-phieu-ds">{xong.map((p) => <Phieu key={p.ma} p={p} />)}</ul>}
      </>)}
    </Muc>);
}

// thành phần điểm (fn_pt_sk_tinh, SQL 387): Doanh thu 40 · Hàng hóa 25 · Vận hành 20 · Nhân sự 15 (chưa có nhân sự → quy về 100 trên 85)
const PHAN = [['dt', 'Doanh thu', 40], ['hh', 'Hàng hóa', 25], ['vh', 'Vận hành', 20], ['ns', 'Nhân sự', 15]];

export function SucKhoe({ sk }) {
  if (!sk) return (
    <Muc id="bchs-sk" ten="Điểm sức khỏe" phu="Chấm mỗi sáng theo doanh thu, hàng hóa, vận hành, nhân sự">
      <Trong chu="Chưa có điểm sức khỏe cho cửa hàng này (khu vực chưa được chấm hoặc cửa hàng mới mở)." />
    </Muc>);
  const m = MUC[mucCua(sk.diem)] || MUC.on;
  const kv = sk.kv || {};
  const d14 = sk.d14 || [];
  return (
    <Muc id="bchs-sk" ten="Điểm sức khỏe" phu={`Chấm ngày ${ngayVN(sk.ngay)} · thang 100 điểm`}>
      <div className="bchs-sk">
        <div className="bchs-sk-diem" style={{ background: m.nen, color: m.chu }}>
          <b>{fmt(sk.diem, 1)}</b><span>{m.ten}</span>
          {kv.tb != null && <small>TB khu vực {fmt(kv.tb, 1)} · hạng {fmt(kv.hang)}/{fmt(kv.so)}</small>}
        </div>
        <div className="bchs-sk-phan">
          {PHAN.map(([k, t, max]) => {
            const v = sk[k];
            return (
              <div key={k} className="bchs-sk-dong">
                <span>{t}</span>
                <div className="bchs-sk-thanh"><i style={{ width: v == null ? 0 : Math.min(100, (n0(v) / max) * 100) + '%', background: m.mau }} /></div>
                <b>{v == null ? '—' : fmt(v, 1)}<i>/{max}</i></b>
              </div>);
          })}
        </div>
      </div>
      {d14.length > 1 && (
        <DuongNho nhan={d14.map((x) => x[0])} gt={d14.map((x) => (x[1] == null ? null : n0(x[1])))} ten="Điểm sức khỏe" mau="#1E5F63"
          moc={kv.tb != null ? [{ gt: n0(kv.tb), ten: `TB khu vực ${fmt(kv.tb, 1)}`, mau: '#CBA45A' }] : []} cao={140}
          nhanX={(s) => ddmm(s)} fmtY={(v) => fmt(v, 0)} />)}
      {(sk.ly_do || []).length > 0 && (
        <ul className="bchs-ly-do">{sk.ly_do.slice(0, 5).map((x, i) => <li key={i}>{x}</li>)}</ul>)}
    </Muc>);
}
