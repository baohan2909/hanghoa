// NEW - Phân tích khu vực · thẻ VẬN HÀNH — bảng xếp hạng ĐIỂM SỨC KHỎE cửa hàng (fn_pt_sk_bang)
import { useMemo, useState } from 'react';
import { fmt, ngayVN, ddmm, NHOM_CH, tenGon, maCh } from '../chung.js';
import { MUC, THU_TU_MUC, mucCua, useSapXep } from './chung.js';
import { Th, Duong14, ChipMuc } from './Phu.jsx';

const TP = [['dt', 'Doanh thu', 40], ['hh', 'Hàng hóa', 25], ['vh', 'Vận hành', 20], ['ns', 'Nhân sự', 15]];
const mauTi = (t) => (t == null ? '#C9CFD6' : t >= 0.8 ? '#2FB36B' : t >= 0.6 ? '#3FB6A8' : t >= 0.4 ? '#CBA45A' : '#D6006C');

function OThanh({ v, toi, cls = '' }) {
  if (v == null) return <td className={`ptvh-tp ${cls}`} title="Chưa có dữ liệu chấm công — tỷ trọng chia lại cho 3 phần còn lại"><span className="ptvh-mo">—</span></td>;
  const t = Number(v) / toi;
  return (
    <td className={`ptvh-tp ${cls}`} title={`${fmt(v, 1)} / ${toi} điểm`}>
      <b>{fmt(v, 1)}</b>
      <span className="ptvh-tp-day"><i style={{ width: `${Math.max(3, Math.min(100, t * 100))}%`, background: mauTi(t) }} /></span>
    </td>
  );
}

function SoBay({ r }) {
  if (r.diem_7 == null) return <td className="ptvh-mo">—</td>;
  const c = Number(r.chenh) || 0;
  const cls = r.xu_huong === 'tang' ? 'pt-tang' : r.xu_huong === 'giam' ? 'pt-giam' : 'ptvh-mo';
  return (
    <td className="ptvh-so7" title={`7 ngày trước: ${fmt(r.diem_7, 1)} điểm`}>
      <span className={cls}>{r.xu_huong === 'tang' ? '▲' : r.xu_huong === 'giam' ? '▼' : '■'} {c > 0 ? '+' : c < 0 ? '−' : '±'}{fmt(Math.abs(c), 1)}</span>
      <small>từ {fmt(r.diem_7, 0)}</small>
    </td>
  );
}

export default function BangSucKhoe({ sk, dsMa, xem, chonXem, dang, loi }) {
  const [locMuc, setLocMuc] = useState('');
  const coMa = useMemo(() => new Set(dsMa || []), [dsMa]);
  const tat = useMemo(() => (sk?.ds || []).filter((r) => !dsMa || coMa.has(r.ma)), [sk, coMa, dsMa]);
  const dem = useMemo(() => { const o = {}; tat.forEach((r) => { const k = mucCua(r.diem); o[k] = (o[k] || 0) + 1; }); return o; }, [tat]);
  const loc = useMemo(() => tat.filter((r) => !locMuc || mucCua(r.diem) === locMuc), [tat, locMuc]);
  const { ds, sx, bam } = useSapXep(loc, 'diem', 1);
  const tb = (k) => { const a = loc.map((r) => r[k]).filter((v) => v != null); return a.length ? a.reduce((s, v) => s + Number(v), 0) / a.length : null; };
  const tb7 = (() => { const a = loc.map((r) => r.diem_7).filter((v) => v != null); return a.length ? a.reduce((s, v) => s + Number(v), 0) / a.length : null; })();

  return (
    <section className="pt-the ptvh-bang-sk" aria-label="Điểm sức khỏe cửa hàng">
      <div className="pt-the-dau">
        <h2>Điểm sức khỏe cửa hàng</h2>
        <span>{sk?.ngay ? `Tính đến hết ngày ${ngayVN(sk.ngay)} · thang 100 điểm · so với ngày ${ddmm(addDay(sk.ngay, -7))}` : ''}</span>
      </div>
      <div className="ptvh-muc-loc" role="group" aria-label="Lọc theo mức điểm">
        <button type="button" className={!locMuc ? 'on' : ''} onClick={() => setLocMuc('')}>Tất cả <b>{tat.length}</b></button>
        {THU_TU_MUC.map((k) => (
          <button key={k} type="button" className={locMuc === k ? 'on' : ''} onClick={() => setLocMuc(locMuc === k ? '' : k)}
            style={locMuc === k ? undefined : { color: MUC[k].chu }}>
            <i style={{ background: MUC[k].mau }} />{MUC[k].ten} <b>{dem[k] || 0}</b>
          </button>))}
        <span className="ptvh-chu-giai">Doanh thu 40 · Hàng hóa 25 · Vận hành 20 · Nhân sự 15 điểm</span>
      </div>
      {loi && <div className="odn-bao do">Không tải được điểm sức khỏe: {loi}</div>}
      {!loi && !ds.length && <div className="pt-trong">{dang ? 'Đang tải điểm sức khỏe…' : 'Chưa có điểm sức khỏe cho các cửa hàng đang lọc.'}</div>}
      {ds.length > 0 && (
        <div className="sc5-bang-o keo ptvh-cuon">
          <table className="sc5-bang ptvh-bang">
            <colgroup>
              <col style={{ width: 40 }} /><col className="ptvh-c-ten" /><col style={{ width: 104 }} />
              {TP.map(([k]) => <col key={k} style={{ width: 86 }} className="an-nho" />)}
              <col style={{ width: 86 }} /><col style={{ width: 98 }} className="an-vua" /><col className="ptvh-c-lydo an-vua" />
            </colgroup>
            <thead><tr>
              <th className="dinh d0">#</th>
              <Th k="ten" sx={sx} bam={bam} c={1} trai>Cửa hàng</Th>
              <Th k="diem" sx={sx} bam={bam} c={1}>Điểm</Th>
              {TP.map(([k, t, toi]) => <Th key={k} k={k} sx={sx} bam={bam} c={1} className="an-nho" title={`Tối đa ${toi} điểm`} phu={`/${toi}`}>{t}</Th>)}
              <Th k="chenh" sx={sx} bam={bam} c={1}>So 7 ngày</Th>
              <th className="an-vua">14 ngày</th>
              <th className="trai an-vua">Lý do trừ điểm chính</th>
            </tr></thead>
            <tbody>
              <tr className="tong khong-bam">
                <td className="dinh d0" />
                <td className="trai">Trung bình {loc.length} cửa hàng</td>
                <td className="so">{fmt(tb('diem'), 1)}</td>
                {TP.map(([k]) => <td key={k} className="so an-nho">{fmt(tb(k), 1)}</td>)}
                <td className="so">{tb7 == null ? '—' : `${tb('diem') - tb7 >= 0 ? '+' : '−'}${fmt(Math.abs(tb('diem') - tb7), 1)}`}</td>
                <td className="an-vua" /><td className="an-vua" />
              </tr>
              {ds.map((r, i) => (
                <tr key={r.ma} className={xem === r.ma ? 'ptvh-dong-chon' : ''} onClick={() => chonXem(r.ma)}>
                  <td className="dinh d0 hang">{i + 1}</td>
                  <td className="ten trai"><b>{tenGon(r.ten)}</b><small>{maCh(r.ma)} · {NHOM_CH[r.nhom] || r.nhom || ''}</small>{r.ly_do?.[0] && <em className="ptvh-lydo-gon">{r.ly_do[0]}</em>}</td>
                  <td className="ptvh-diem"><b style={{ color: MUC[mucCua(r.diem)]?.chu }}>{fmt(r.diem, 1)}</b><ChipMuc diem={r.diem} nho /></td>
                  {TP.map(([k, , toi]) => <OThanh key={k} v={r[k]} toi={toi} cls="an-nho" />)}
                  <SoBay r={r} />
                  <td className="an-vua"><Duong14 ds={r.d14} /></td>
                  <td className="ptvh-lydo an-vua">
                    {(r.ly_do || []).length === 0 ? <span className="ptvh-mo">Không có điểm trừ đáng kể</span>
                      : <>{(r.ly_do || []).slice(0, 2).map((t) => <span key={t}>{t}</span>)}
                        {(r.ly_do || []).length > 2 && <small>và {(r.ly_do || []).length - 2} lý do khác — bấm để xem</small>}</>}
                  </td>
                </tr>))}
            </tbody>
          </table>
        </div>)}
    </section>
  );
}

function addDay(iso, n) { const d = new Date(iso + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
