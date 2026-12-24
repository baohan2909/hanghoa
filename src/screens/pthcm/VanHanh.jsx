// NEW - Phân tích khu vực · thẻ "VẬN HÀNH" (SQL 387)
// Nguồn: sự vụ + giờ công app Chấm công (bản sao pt_vh_su_vu / pt_vh_ca, đồng bộ 15 phút), phiếu hỗ trợ 247 (ht_phieu),
// tín hiệu AI giám sát (sgs_tin_hieu), đơn Odoo (odoo_phieu + odoo_don), hết hàng (het_hang_log, fn_dang_ve), doanh thu (ban_hang, chỉ BH + NV).
// RPC: fn_pt_sk_bang (điểm sức khỏe, bảng pt_sk_ngay tính mỗi ngày) · fn_pt_vh (chỉ số vận hành; ≤ 5 cửa hàng thì kèm dòng thời gian).
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTaiPt, fmt, tienNgan, ngayVN, soNgay, n0 } from './chung.js';
import { MUC, mucCua, khoangGio, luc } from './vh/chung.js';
import BangSucKhoe from './vh/BangSucKhoe.jsx';
import ChiTietCH from './vh/ChiTietCH.jsx';
import KhoiSuCo from './vh/KhoiSuCo.jsx';
import KhoiCapHang from './vh/KhoiCapHang.jsx';
import KhoiNhanSu from './vh/KhoiNhanSu.jsx';
import './vh.css';

function K({ so, nhan, phu, lop }) {
  return <div className={`pt-k${lop ? ' ' + lop : ''}`}><b>{so}</b><div><span>{nhan}</span>{phu && <small>{phu}</small>}</div></div>;
}

export default function VanHanh({ ctx }) {
  const { user, kv, tu, den, dsMa, dsCh, dsChTat, lan, chon } = ctx;
  const tok = user?.token;
  const khoaMa = dsMa.join(',');
  const sk = useTaiPt(true, 'fn_pt_sk_bang', { p_token: tok, p_kv: kv, p_den: den }, `${kv}|${den}|${lan}`);
  const vh = useTaiPt(dsMa.length > 0, 'fn_pt_vh', { p_token: tok, p_kv: kv, p_tu: tu, p_den: den, p_ch: dsMa }, `${kv}|${tu}|${den}|${khoaMa}|${lan}`);

  // cửa hàng đang xem chi tiết: cửa hàng đang lọc (nếu chọn 1) → nếu không, cửa hàng điểm thấp nhất
  const [xem, setXem] = useState('');
  const refCt = useRef(null);
  const coMa = useMemo(() => new Set(dsMa), [khoaMa]);   // eslint-disable-line react-hooks/exhaustive-deps
  const skLoc = useMemo(() => (sk.d?.ds || []).filter((r) => coMa.has(r.ma)), [sk.d, coMa]);
  const skXong = !!sk.d || !!sk.loi;
  useEffect(() => {
    if (chon) { setXem(chon); return; }
    if (!skXong) return;   // chờ có điểm để chọn cửa hàng điểm thấp nhất
    setXem((x) => (x && coMa.has(x) ? x : skLoc[0]?.ma || dsMa[0] || ''));
  }, [chon, coMa, skLoc, skXong]);   // eslint-disable-line react-hooks/exhaustive-deps
  const chonXem = (ma) => {
    setXem(ma);
    setTimeout(() => refCt.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  };

  // chi tiết: dùng luôn kết quả chung nếu đã kèm, không thì gọi riêng 1 cửa hàng
  const coSan = !!vh.d?.ch?.[xem];
  const ct = useTaiPt(!!xem && !coSan && !vh.dang, 'fn_pt_vh', { p_token: tok, p_kv: kv, p_tu: tu, p_den: den, p_ch: [xem] }, `${kv}|${tu}|${den}|${xem}|${lan}`);
  const dCt = coSan ? vh.d : ct.d;

  const tenCh = useMemo(() => Object.fromEntries((dsChTat || []).map((c) => [c.ma, c])), [dsChTat]);
  const tenKho = (m) => (m ? (tenCh[m] ? `${tenCh[m].ten} (${m})` : m) : '—');
  const t = vh.d?.tong || {};
  const sn = vh.d?.so_ngay || soNgay(tu, den);
  const tbSk = skLoc.length ? skLoc.reduce((s, r) => s + n0(r.diem), 0) / skLoc.length : null;
  const co7 = skLoc.filter((r) => r.diem_7 != null);
  const tbSk7 = co7.length ? co7.reduce((s, r) => s + n0(r.diem_7), 0) / co7.length : null;
  const soNguy = skLoc.filter((r) => mucCua(r.diem) === 'nguy' || mucCua(r.diem) === 'chu_y').length;
  const skXem = (sk.d?.ds || []).find((r) => r.ma === xem);
  const chXem = tenCh[xem] || dsCh.find((c) => c.ma === xem);
  const cn = vh.d?.cap_nhat || {};

  return (
    <div className="ptvh">
      <div className="pt-kpi ptvh-kpi">
        <K lop="ptvh-k-diem" so={tbSk == null ? '—' : <span style={{ color: MUC[mucCua(tbSk)]?.chu }}>{fmt(tbSk, 1)}</span>} nhan="Điểm sức khỏe trung bình"
          phu={`${tbSk7 == null ? '' : `7 ngày trước ${fmt(tbSk7, 1)} · `}${soNguy} cửa hàng dưới 50 điểm`} />
        <K so={fmt(t.mo)} nhan="Sự cố đang mở" phu={`${fmt(t.qh)} quá hạn · phát sinh TB ${fmt(t.phat_sinh_tb, 1)}/ngày`} lop={n0(t.qh) ? 'ptvh-k-canh' : ''} />
        <K so={t.tg_xl == null ? '—' : khoangGio(t.tg_xl)} nhan="Thời gian xử lý sự cố TB" phu={`${fmt(t.so_xl)} sự cố đã đóng trong kỳ`} />
        <K so={t.ty_le_du == null ? '—' : fmt(t.ty_le_du * 100, 1) + '%'} nhan="Đơn đề nghị được cấp đủ" phu={`${fmt(t.du)}/${fmt(t.da_xuat)} đơn · TB ${fmt(t.don_tb, 1)} đơn/ngày`} />
        <K so={t.ngay_nhan == null ? '—' : `${fmt(t.ngay_nhan, 1)} ngày`} nhan="Từ đề nghị tới nhận hàng" phu={`${fmt(t.cho)} đơn chưa nhận`} />
        <K so={fmt(t.het_tb, 1)} nhan="Mã bán chạy bị hết TB / ngày" phu={`Trên ${fmt(t.n_top)} mã bán chạy · hiện ${fmt(t.het_nay)} hết, ${fmt(t.sap_nay)} sắp hết`} />
        <K so={t.dt_gc ? tienNgan(t.dt_gc) : '—'} nhan="Doanh thu / giờ công" phu={t.gc_tb ? `Giờ công TB ${fmt(t.gc_tb, 0)} giờ/ngày` : 'Chưa có dữ liệu chấm công'} />
        <K so={n0(t.slot) ? fmt((n0(t.thieu) / n0(t.slot)) * 100, 1) + '%' : '—'} nhan="Giờ cao điểm ít người hơn thường ngày" phu={`${fmt(t.thieu)}/${fmt(t.slot)} khung giờ`} />
      </div>
      {vh.loi && <div className="odn-bao do">Không tải được số liệu vận hành: {vh.loi}</div>}
      {vh.dang && !vh.d && <div className="pt-dang">Đang tải số liệu vận hành…</div>}

      <BangSucKhoe sk={sk.d} dsMa={dsMa} xem={xem} chonXem={chonXem} dang={sk.dang} loi={sk.loi} />

      <div ref={refCt} className="ptvh-neo">
        {xem && <ChiTietCH ma={xem} ch={chXem} sk={skXem} d={dCt} dang={coSan ? vh.dang : ct.dang} loi={coSan ? vh.loi : ct.loi}
          tenKho={tenKho} dong={() => setXem('')} />}
      </div>

      {vh.d && <KhoiSuCo d={vh.d} soNgay={sn} chonXem={chonXem} />}
      {vh.d && <KhoiCapHang d={vh.d} soNgay={sn} chonXem={chonXem} />}
      {vh.d && <KhoiNhanSu d={vh.d} soNgay={sn} chonXem={chonXem} />}

      <p className="ptvh-ghi ptvh-nguon">
        Kỳ {ngayVN(tu)} – {ngayVN(den)} ({sn} ngày). Doanh thu chỉ tính Mũ bảo hiểm + Nón vải (không tính túi, bao bì; phụ kiện tính riêng).
        Sự vụ và giờ công đồng bộ từ app Chấm công mỗi 15 phút{cn.su_vu ? ` (lần gần nhất ${luc(cn.su_vu)})` : ''}; điểm sức khỏe tính lại mỗi sáng từ 06:30{cn.diem ? ` (lần gần nhất ${luc(cn.diem)})` : ''}.
      </p>
    </div>
  );
}
