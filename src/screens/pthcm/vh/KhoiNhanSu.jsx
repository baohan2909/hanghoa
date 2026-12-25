// NEW - Phân tích khu vực · thẻ VẬN HÀNH — KHỐI NHÂN SỰ (giờ công từ app Chấm công, đồng bộ 15 phút)
import { useMemo } from 'react';
import { fmt, tienNgan, n0, tenGon, maCh } from '../chung.js';
import { useSapXep } from './chung.js';
import { Th } from './Phu.jsx';

export default function KhoiNhanSu({ d, soNgay, chonXem }) {
  const hang = useMemo(() => (d?.ds || []).map((r) => ({ ...r, p_thieu: n0(r.slot) > 0 ? n0(r.thieu) / n0(r.slot) : null })), [d]);
  const sx = useSapXep(hang, 'p_thieu', -1);
  const t = d?.tong || {};
  if (!d) return null;
  return (
    <section className="pt-the" aria-label="Nhân sự">
      <div className="pt-the-dau">
        <h2>Nhân sự và giờ công</h2>
        <span>Giờ công, người có mặt theo giờ lấy từ app Chấm công · doanh thu chỉ tính Mũ bảo hiểm + Nón vải</span>
      </div>
      {!d.co_ca ? <div className="pt-trong">Chưa có dữ liệu chấm công cho các cửa hàng và khoảng ngày đang xem.</div> : (
        <>
          <div className="pt-kpi ptvh-kpi-nho">
            <div className="pt-k"><b>{t.dt_gc ? tienNgan(t.dt_gc) : '—'}</b><div><span>Doanh thu / giờ công</span><small>Giờ công TB {fmt(t.gc_tb, 0)} giờ/ngày toàn nhóm</small></div></div>
            <div className="pt-k"><b>{fmt(t.nv_tb, 0)}</b><div><span>Nhân viên có mặt TB / ngày</span><small>{fmt(t.ch_co_ca)} cửa hàng có dữ liệu chấm công</small></div></div>
            <div className="pt-k"><b>{n0(t.slot) ? fmt((n0(t.thieu) / n0(t.slot)) * 100, 1) + '%' : '—'}</b><div><span>Khung giờ cao điểm ít người hơn thường ngày</span><small>{fmt(t.thieu)}/{fmt(t.slot)} khung giờ · ít người hơn 75% mức thường ngày</small></div></div>
          </div>
          <div className="sc5-bang-o keo ptvh-cuon-nho">
            <table className="sc5-bang ptvh-bang">
              <colgroup><col style={{ width: 40 }} /><col className="ptvh-c-ten" /><col /><col /><col className="an-nho" /><col /><col className="an-vua" /><col /><col className="an-vua" /></colgroup>
              <thead><tr>
                <th className="dinh d0">#</th>
                <Th k="ten" sx={sx.sx} bam={sx.bam} c={1} trai>Cửa hàng</Th>
                <Th k="gc_tb" sx={sx.sx} bam={sx.bam} phu="TB/ngày">Giờ công</Th>
                <Th k="nv_tb" sx={sx.sx} bam={sx.bam} phu="TB/ngày">Nhân viên</Th>
                <Th k="dt_tb" sx={sx.sx} bam={sx.bam} className="an-nho" phu="TB/ngày">Doanh thu</Th>
                <Th k="dt_gc" sx={sx.sx} bam={sx.bam}>Doanh thu / giờ công</Th>
                <th className="an-vua">Giờ cao điểm</th>
                <Th k="p_thieu" sx={sx.sx} bam={sx.bam}>Cao điểm ít người</Th>
                <Th k="so_ngay_ca" sx={sx.sx} bam={sx.bam} className="an-vua">Ngày có chấm công</Th>
              </tr></thead>
              <tbody>
                <tr className="tong khong-bam">
                  <td className="dinh d0" /><td className="trai">Tổng {hang.length} cửa hàng</td>
                  <td className="so">{fmt(t.gc_tb, 0)}</td>
                  <td className="so">{fmt(t.nv_tb, 0)}</td>
                  <td className="so an-nho">{tienNgan(t.dt_tb)}</td>
                  <td className="so">{t.dt_gc ? tienNgan(t.dt_gc) : '—'}</td>
                  <td className="an-vua" />
                  <td className="so">{n0(t.slot) ? fmt((n0(t.thieu) / n0(t.slot)) * 100, 0) + '%' : '—'}<small className="ptvh-tb">{fmt(t.thieu)}/{fmt(t.slot)}</small></td>
                  <td className="an-vua" />
                </tr>
                {sx.ds.map((r, i) => (
                  <tr key={r.ma} onClick={() => chonXem(r.ma)}>
                    <td className="dinh d0 hang">{i + 1}</td>
                    <td className="ten trai"><b>{tenGon(r.ten)}</b><small>{maCh(r.ma)}</small></td>
                    <td className="so">{r.gc_tb == null ? '—' : fmt(r.gc_tb, 1)}</td>
                    <td className="so">{r.nv_tb == null ? '—' : fmt(r.nv_tb, 1)}</td>
                    <td className="so an-nho">{tienNgan(r.dt_tb)}</td>
                    <td className="so">{r.dt_gc ? tienNgan(r.dt_gc) : '—'}</td>
                    <td className="an-vua">{(r.gio_cd || []).map((h) => `${h}h`).join(' · ') || '—'}</td>
                    <td className={`so${r.p_thieu >= 0.3 ? ' do' : ''}`}>{r.p_thieu == null ? '—' : fmt(r.p_thieu * 100, 0) + '%'}<small className="ptvh-tb">{fmt(r.thieu)}/{fmt(r.slot)}</small></td>
                    <td className="so an-vua">{fmt(r.so_ngay_ca)}/{soNgay}</td>
                  </tr>))}
              </tbody>
            </table>
          </div>
          <p className="ptvh-ghi">Giờ cao điểm = 3 khung giờ có doanh thu cao nhất 28 ngày của từng cửa hàng. Một khung giờ tính là ít người khi số người có mặt thấp hơn 75% mức trung bình 9h–21h của chính ngày đó (tối thiểu 0,75 người).</p>
        </>)}
    </section>
  );
}
