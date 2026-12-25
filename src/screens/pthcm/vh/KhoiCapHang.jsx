// NEW - Phân tích khu vực · thẻ VẬN HÀNH — KHỐI CẤP HÀNG: đơn đề nghị (DK/KC) được cấp đủ, số ngày đề nghị → nhận,
// mã bán chạy bị hết, cân đối hàng nhận về / sức bán, số ngày tồn
import { useMemo } from 'react';
import { fmt, n0, tenGon, maCh } from '../chung.js';
import { useSapXep } from './chung.js';
import { Th } from './Phu.jsx';

const pt = (a, b) => (n0(b) > 0 ? (n0(a) / n0(b)) * 100 : null);
const lopDu = (p) => (p == null ? '' : p >= 95 ? ' xanh' : p < 80 ? ' do' : '');
const lopNhan = (v) => (v == null ? '' : v > 5 ? ' do' : v <= 3 ? ' xanh' : '');
const lopCanDoi = (r) => (r == null ? '' : r < 0.7 || r > 1.5 ? ' do' : '');

export default function KhoiCapHang({ d, soNgay, chonXem }) {
  const hang = useMemo(() => (d?.ds || []).map((r) => ({ ...r, p_du: pt(r.du, r.da_xuat), het_ht: n0(r.het_nay) + n0(r.sap_nay) / 100 })), [d]);
  const sx = useSapXep(hang, 'het_tb', -1);
  const t = d?.tong || {};
  return (
    <section className="pt-the" aria-label="Cấp hàng">
      <div className="pt-the-dau">
        <h2>Cấp hàng và hết hàng</h2>
        <span>Đơn đề nghị định kỳ + khẩn cấp đã lên Odoo · mã bán chạy = 20 mã Mũ bảo hiểm + Nón vải bán nhiều nhất 28 ngày của từng cửa hàng</span>
      </div>
      <div className="pt-kpi ptvh-kpi-nho">
        <div className="pt-k"><b>{t.ty_le_du == null ? '—' : fmt(t.ty_le_du * 100, 1) + '%'}</b><div><span>Đơn được cấp đủ</span><small>{fmt(t.du)}/{fmt(t.da_xuat)} đơn đã xuất · TB {fmt(t.don_tb, 1)} đơn/ngày</small></div></div>
        <div className="pt-k"><b>{t.sl_nc ? fmt(pt(t.sl_xuat, t.sl_nc), 1) + '%' : '—'}</b><div><span>Số lượng được xuất</span><small>{fmt(t.sl_xuat)}/{fmt(t.sl_nc)} sản phẩm đề nghị</small></div></div>
        <div className="pt-k"><b>{t.ngay_nhan == null ? '—' : fmt(t.ngay_nhan, 1)}</b><div><span>Ngày từ đề nghị tới nhận</span><small>{fmt(t.cho)} đơn chưa nhận</small></div></div>
        <div className="pt-k"><b>{fmt(t.het_tb, 1)}</b><div><span>Mã bán chạy hết / ngày</span><small>{fmt(t.ch_co_het)} cửa hàng có lúc hết · hiện {fmt(t.het_nay)} hết, {fmt(t.sap_nay)} sắp hết</small></div></div>
        <div className="pt-k"><b>{t.nhap_ban == null ? '—' : fmt(t.nhap_ban, 2)}</b><div><span>Hàng nhận về / bán</span><small>{fmt(t.nhap)} nhận · {fmt(t.ban)} bán (Mũ bảo hiểm + Nón vải)</small></div></div>
      </div>
      <div className="sc5-bang-o keo ptvh-cuon-nho">
        <table className="sc5-bang ptvh-bang">
          <colgroup>
            <col style={{ width: 40 }} /><col className="ptvh-c-ten" /><col /><col /><col className="an-nho" /><col /><col className="an-nho" />
            <col /><col className="an-vua" /><col /><col className="an-vua" /><col className="an-vua" />
          </colgroup>
          <thead><tr>
            <th className="dinh d0">#</th>
            <Th k="ten" sx={sx.sx} bam={sx.bam} c={1} trai>Cửa hàng</Th>
            <Th k="don" sx={sx.sx} bam={sx.bam} phu="TB/ngày">Đơn đề nghị</Th>
            <Th k="p_du" sx={sx.sx} bam={sx.bam} c={1}>Cấp đủ</Th>
            <Th k="sl_xuat" sx={sx.sx} bam={sx.bam} className="an-nho">SL xuất / đề nghị</Th>
            <Th k="ngay_nhan" sx={sx.sx} bam={sx.bam} phu="ngày">Đề nghị → nhận</Th>
            <Th k="cho" sx={sx.sx} bam={sx.bam} className="an-nho">Chưa nhận</Th>
            <Th k="het_tb" sx={sx.sx} bam={sx.bam} phu="TB/ngày">Mã bán chạy hết</Th>
            <Th k="het_ngay" sx={sx.sx} bam={sx.bam} className="an-vua">Số ngày có hết</Th>
            <Th k="het_ht" sx={sx.sx} bam={sx.bam}>Hiện hết / sắp hết</Th>
            <Th k="r_nhap" sx={sx.sx} bam={sx.bam} className="an-vua" title="Hàng nhận về / bán của cửa hàng so với mức chung các cửa hàng đang lọc" phu="so khu vực">Nhận / bán</Th>
            <Th k="ngay_ton" sx={sx.sx} bam={sx.bam} className="an-vua" title="Tồn dự kiến (tồn + đang về) chia sức bán TB ngày 28 ngày">Ngày tồn</Th>
          </tr></thead>
          <tbody>
            <tr className="tong khong-bam">
              <td className="dinh d0" /><td className="trai">Tổng {hang.length} cửa hàng</td>
              <td className="so">{fmt(t.don)}<small className="ptvh-tb">{fmt(t.don_tb, 1)}/ngày</small></td>
              <td className="so">{t.ty_le_du == null ? '—' : fmt(t.ty_le_du * 100, 0) + '%'}<small className="ptvh-tb">{fmt(t.du)}/{fmt(t.da_xuat)}</small></td>
              <td className="so an-nho">{fmt(t.sl_xuat)}/{fmt(t.sl_nc)}</td>
              <td className="so">{t.ngay_nhan == null ? '—' : fmt(t.ngay_nhan, 1)}</td>
              <td className="so an-nho">{fmt(t.cho)}</td>
              <td className="so">{fmt(t.het_tb, 1)}<small className="ptvh-tb">{fmt(t.het_mn)} mã-ngày</small></td>
              <td className="so an-vua">—</td>
              <td className="so">{fmt(t.het_nay)} / {fmt(t.sap_nay)}</td>
              <td className="so an-vua">{t.nhap_ban == null ? '—' : fmt(t.nhap_ban, 2)}</td>
              <td className="so an-vua">{t.ngay_ton == null ? '—' : fmt(t.ngay_ton, 0)}</td>
            </tr>
            {sx.ds.map((r, i) => (
              <tr key={r.ma} onClick={() => chonXem(r.ma)}>
                <td className="dinh d0 hang">{i + 1}</td>
                <td className="ten trai"><b>{tenGon(r.ten)}</b><small>{maCh(r.ma)}</small></td>
                <td className="so">{fmt(r.don)}<small className="ptvh-tb">{fmt(n0(r.don) / soNgay, 2)}/ngày</small></td>
                <td className={`so${lopDu(r.p_du)}`}>{r.p_du == null ? '—' : fmt(r.p_du, 0) + '%'}<small className="ptvh-tb">{r.du}/{r.da_xuat}</small></td>
                <td className="so an-nho">{fmt(r.sl_xuat)}/{fmt(r.sl_nc)}</td>
                <td className={`so${lopNhan(r.ngay_nhan)}`}>{r.ngay_nhan == null ? '—' : fmt(r.ngay_nhan, 1)}</td>
                <td className="so an-nho">{fmt(r.cho)}</td>
                <td className={`so${n0(r.het_tb) >= 3 ? ' do' : ''}`}>{fmt(r.het_tb, 1)}<small className="ptvh-tb">/{r.n_top} mã</small></td>
                <td className="so an-vua">{fmt(r.het_ngay)}/{soNgay}</td>
                <td className={`so${n0(r.het_nay) > 0 ? ' do' : ''}`}>{fmt(r.het_nay)} / {fmt(r.sap_nay)}</td>
                <td className={`so an-vua${lopCanDoi(r.r_nhap)}`}>{r.r_nhap == null ? '—' : fmt(r.r_nhap * 100, 0) + '%'}<small className="ptvh-tb">{fmt(r.nhap)} / {fmt(r.ban)}</small></td>
                <td className="so an-vua">{r.ngay_ton == null ? '—' : fmt(r.ngay_ton, 0)}</td>
              </tr>))}
          </tbody>
        </table>
      </div>
      <p className="ptvh-ghi">Cấp đủ = số xuất không thấp hơn số cửa hàng đề nghị ban đầu (lấy từ đơn app gửi Odoo). Nhận / bán so khu vực: 100% là bằng mức chung; dưới 70% là nhận ít so với sức bán, trên 150% là nhận vượt sức bán.</p>
    </section>
  );
}
