// NEW - Phân tích khu vực · thẻ VẬN HÀNH — CHI TIẾT 1 CỬA HÀNG: cấu thành điểm, dòng thời gian cạnh doanh thu ngày, nhịp theo giờ
import { useState } from 'react';
import { fmt, trieu, tienNgan, ngayVN, NHOM_CH, n0 } from '../chung.js';
import { VongDiem, ChipMuc } from './Phu.jsx';
import BdDongThoiGian from './BdDongThoiGian.jsx';
import DongSuKien from './DongSuKien.jsx';

const CAU_THANH = [
  ['Doanh thu', 'dt', 40, [['tu', 'So với chính cửa hàng (TB 4 tuần cùng thứ)', 20], ['kv', 'So với nhịp chung khu vực', 12], ['xh', 'Xu hướng 7 ngày so 7 ngày trước', 8]]],
  ['Hàng hóa', 'hh', 25, [['het', 'Mã bán chạy bị hết (TB 7 ngày)', 15], ['sap', 'Mã bán chạy sắp hết', 5], ['lech', 'Cân đối hàng nhận về / sức bán', 5]]],
  ['Vận hành', 'vh', 20, [['su_co', 'Sự cố đang mở, quá hạn, lặp lại', 12], ['du', 'Đơn đề nghị được cấp đủ', 4], ['nhan', 'Thời gian đề nghị tới nhận hàng', 4]]],
  ['Nhân sự', 'ns', 15, [['thieu', 'Đủ người giờ cao điểm', 10], ['prod', 'Doanh thu / giờ công so khu vực', 5]]],
];
const mauTi = (t) => (t >= 0.8 ? '#2FB36B' : t >= 0.6 ? '#3FB6A8' : t >= 0.4 ? '#CBA45A' : '#D6006C');

function CauThanh({ sk }) {
  const th = sk?.ct?.thanh || {};
  return (
    <div className="ptvh-ct-thanh">
      {CAU_THANH.map(([ten, k, toi, con]) => {
        const v = sk?.[k];
        return (
          <div key={k} className="ptvh-ct-khoi">
            <div className="ptvh-ct-khoi-dau">
              <span>{ten}</span>
              <b>{v == null ? '—' : fmt(v, 1)}<small>/{toi}</small></b>
            </div>
            {v == null && <small className="ptvh-mo">Chưa có dữ liệu chấm công 7 ngày — tỷ trọng chia lại cho 3 phần còn lại</small>}
            {v != null && con.map(([kk, t, m]) => {
              const x = th[kk];
              if (x == null) return <div key={kk} className="ptvh-ct-dong mo"><span>{t}</span><em>Không tính ngày này</em></div>;
              return (
                <div key={kk} className="ptvh-ct-dong">
                  <span>{t}</span>
                  <i><u style={{ width: `${Math.max(2, (x / m) * 100)}%`, background: mauTi(x / m) }} /></i>
                  <em>{fmt(x, 1)}/{m}</em>
                </div>);
            })}
          </div>);
      })}
    </div>
  );
}

// bảng nhiệt theo giờ — mỗi dòng tô đậm nhạt theo giá trị lớn nhất của chính dòng đó
function NhipGio({ gio, cd, dong }) {
  return (
    <div className="ptvh-nhip">
      <table>
        <thead><tr><th />{gio.map((h) => <th key={h} className={cd.has(h) ? 'cd' : ''}>{h}h{cd.has(h) ? ' ★' : ''}</th>)}</tr></thead>
        <tbody>{dong.map(([ten, a, le]) => {
          const max = Math.max(1e-9, ...a.filter((v) => v != null));
          return (
            <tr key={ten}><th>{ten}</th>
              {a.map((v, i) => (
                <td key={i} className={cd.has(gio[i]) ? 'cd' : ''} style={{ background: v == null ? 'transparent' : `rgba(30,95,99,${0.05 + 0.7 * Math.min(1, v / max)})`, color: v != null && v / max > 0.6 ? '#fff' : undefined }}>
                  {v == null ? '' : fmt(v, v > 0 && v < 10 ? le : 0)}
                </td>))}
            </tr>);
        })}</tbody>
      </table>
    </div>
  );
}

export default function ChiTietCH({ ma, ch, sk, d, dang, loi, tenKho, dong }) {
  const [chonNgay, setChonNgay] = useState('');
  const c = d?.ch?.[ma];
  const g = d?.gio?.[ma];
  const hang = (d?.ds || []).find((r) => r.ma === ma);
  const ct = sk?.ct || {};
  const gioCd = new Set(hang?.gio_cd || []);
  const GIO = Array.from({ length: 15 }, (_, i) => i + 8);
  const coNguoi = (g?.nguoi || []).some((v) => n0(v) > 0);

  return (
    <section className="pt-the ptvh-ct" aria-label={`Chi tiết ${ch?.ten || ma}`}>
      <div className="ptvh-ct-dau">
        <VongDiem diem={sk?.diem} co={64} />
        <div className="ptvh-ct-ten">
          <h2>{ch?.ten || ma}</h2>
          <span>{ma} · {NHOM_CH[ch?.nhom] || ch?.nhom || ''}{sk?.diem != null && <> · <ChipMuc diem={sk.diem} /></>}
            {sk?.diem_7 != null && <> · 7 ngày trước <b>{fmt(sk.diem_7, 1)}</b> ({n0(sk.chenh) >= 0 ? '+' : '−'}{fmt(Math.abs(n0(sk.chenh)), 1)})</>}</span>
          <span className="ptvh-ct-so">
            {ct.dt7 != null && <>Doanh thu 7 ngày <b>{trieu(ct.dt7, 1)} tr</b> (TB {trieu(ct.dt7 / 7, 1)} tr/ngày) · TB 4 tuần cùng thứ {trieu(ct.base7, 1)} tr</>}
          </span>
        </div>
        <button type="button" className="sc5-nut phu" onClick={dong}>Đóng chi tiết</button>
      </div>

      <div className="ptvh-ct-luoi">
        <CauThanh sk={sk} />
        <div className="ptvh-ct-lydo">
          <h3>Lý do trừ điểm{sk?.ngay ? ` · ngày ${ngayVN(sk.ngay)}` : ''}</h3>
          {(sk?.ly_do || []).length ? <ol>{sk.ly_do.map((t) => <li key={t}>{t}</li>)}</ol> : <p className="ptvh-mo">Không có điểm trừ đáng kể.</p>}
          {hang && (
            <dl className="ptvh-ct-tt">
              <div><dt>Doanh thu kỳ đang xem</dt><dd>{tienNgan(hang.dt)} · TB {tienNgan(hang.dt_tb)}/ngày</dd></div>
              <div><dt>Sự cố đang mở</dt><dd>{fmt(hang.mo)}{hang.qh ? ` · ${hang.qh} quá hạn` : ''}</dd></div>
              <div><dt>Đơn đề nghị cấp đủ</dt><dd>{hang.da_xuat ? `${fmt((hang.du / hang.da_xuat) * 100, 0)}% (${hang.du}/${hang.da_xuat})` : '—'}</dd></div>
              <div><dt>Đề nghị tới nhận hàng</dt><dd>{hang.ngay_nhan == null ? '—' : `${fmt(hang.ngay_nhan, 1)} ngày`}</dd></div>
              <div><dt>Mã bán chạy hết</dt><dd>TB {fmt(hang.het_tb, 1)} mã/ngày · hiện {hang.het_nay}/{hang.n_top} mã</dd></div>
              <div><dt>Doanh thu / giờ công</dt><dd>{hang.dt_gc ? `${tienNgan(hang.dt_gc)}/giờ` : '—'}</dd></div>
            </dl>)}
        </div>
      </div>

      <div className="ptvh-ct-muc">
        <h3>Dòng thời gian sự việc cạnh doanh thu ngày</h3>
        <span>{d?.tu ? `${ngayVN(d.tu)} – ${ngayVN(d.den)}` : ''}</span>
      </div>
      {loi && <div className="odn-bao do">Không tải được chi tiết: {loi}</div>}
      {!c && !loi && <div className="pt-trong">{dang ? 'Đang tải dòng thời gian…' : 'Chưa có dữ liệu.'}</div>}
      {c && <BdDongThoiGian ngay={d.ngay || []} ch={c} suKien={d.su_kien} chonNgay={chonNgay} setChonNgay={setChonNgay} />}
      {c && <DongSuKien suKien={d.su_kien} ngay={d.ngay} ch={c} chonNgay={chonNgay} setChonNgay={setChonNgay} tenKho={tenKho} />}

      {g && (
        <>
          <div className="ptvh-ct-muc">
            <h3>Nhịp theo giờ — trung bình mỗi ngày trong kỳ</h3>
            <span>Giờ cao điểm (3 giờ doanh thu cao nhất 28 ngày): {[...gioCd].map((h) => `${h}h`).join(', ') || '—'}</span>
          </div>
          <NhipGio gio={GIO} cd={gioCd} dong={[
            ['Doanh thu (nghìn đ)', GIO.map((h) => n0(g.dt?.[h]) / 1000), 0],
            ['Số đơn', GIO.map((h) => n0(g.don?.[h])), 1],
            ...(coNguoi ? [['Người có mặt', GIO.map((h) => (g.nguoi?.[h] == null ? null : n0(g.nguoi[h]))), 1],
              ['Doanh thu / người (nghìn đ)', GIO.map((h) => (n0(g.nguoi?.[h]) > 0.2 ? n0(g.dt?.[h]) / 1000 / n0(g.nguoi[h]) : null)), 0]] : []),
          ]} />
          <p className="ptvh-ghi">★ giờ cao điểm. Mỗi ô là trung bình một ngày trong kỳ đang xem, đậm nhạt so trong cùng dòng. Người có mặt = số người-giờ chấm công trong khung giờ (app Chấm công); doanh thu chỉ tính Mũ bảo hiểm + Nón vải.</p>
        </>)}
    </section>
  );
}

