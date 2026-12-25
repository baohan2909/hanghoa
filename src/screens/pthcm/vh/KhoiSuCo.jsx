// NEW - Phân tích khu vực · thẻ VẬN HÀNH — KHỐI SỰ CỐ: sự cố đang mở / quá hạn (sự vụ chấm công + phiếu 247) và bảng theo cửa hàng
import { useMemo, useState } from 'react';
import { fmt, n0, tenGon, maCh } from '../chung.js';
import { TEN_SV, MUC_DO, TT_SV, luc, khoangGio, useSapXep } from './chung.js';
import { AnhNho, Th } from './Phu.jsx';

function TheSuCo({ x, chonXem }) {
  const khan = x.muc === 'KHAN_CAP' || x.muc === 1;
  return (
    <article className={`ptvh-sc${x.qua_han ? ' qh' : ''}`}>
      <div className="ptvh-sc-dau">
        <span className={`pt-chip ${x.nguon === 'SV' ? 'giam' : 'teal'}`}>{x.nguon === 'SV' ? 'Sự vụ' : 'Phiếu 247'}</span>
        {MUC_DO[x.muc] && <span className={`pt-chip ${khan ? 'giam' : 'xam'}`}>{MUC_DO[x.muc]}</span>}
        {x.qua_han ? <span className="ptvh-sc-qh">Quá hạn {khoangGio(x.tre_gio)}</span> : <span className="ptvh-sc-han">Còn {khoangGio(-n0(x.tre_gio))}</span>}
      </div>
      <button type="button" className="ptvh-sc-ch" onClick={() => chonXem(x.ma)} title="Xem dòng thời gian cửa hàng">{tenGon(x.ten_ch)} <small>{x.ma}</small></button>
      <b className="ptvh-sc-td">{x.tieu_de || TEN_SV[x.loai] || 'Sự cố'}</b>
      {x.mo_ta && <p>{x.mo_ta}</p>}
      <div className="ptvh-sc-meta">
        <span>Tạo {luc(x.tao)}</span>
        <span>Hạn {luc(x.han)}</span>
        {x.nguon === 'SV' && <span>{TEN_SV[x.loai] || x.loai}</span>}
        {x.nguon === 'HT' && x.loai && <span>{x.loai}</span>}
        {n0(x.bao_lai) > 1 && <span className="ptvh-do">Báo lại {x.bao_lai} lần</span>}
        {x.escalate && <span className="ptvh-do">Đã chuyển cấp trên</span>}
        {x.phu_trach && <span>Phụ trách: {x.phu_trach}</span>}
        {x.tt && <span>{TT_SV[x.tt] || x.tt}</span>}
      </div>
      <AnhNho ds={x.anh} toi={4} co={50} />
      {(x.tep || []).filter((t) => t?.url).length > 0 && (
        <div className="ptvh-tep">{x.tep.filter((t) => t?.url).map((t, i) => <a key={t.url + i} href={t.url} target="_blank" rel="noreferrer">{t.ten || `Tệp ${i + 1}`}</a>)}</div>)}
    </article>
  );
}

export default function KhoiSuCo({ d, soNgay, chonXem }) {
  const [chiQh, setChiQh] = useState(false);
  const mo = d?.mo || [];
  const qh = mo.filter((x) => x.qua_han).length;
  const ds = mo.filter((x) => !chiQh || x.qua_han);
  const hang = useMemo(() => (d?.ds || []).map((r) => ({ ...r, phat_sinh: n0(r.sv_moi) + n0(r.ht_moi) })), [d]);
  const sx = useSapXep(hang, 'mo', -1);
  const t = d?.tong || {};
  return (
    <section className="pt-the" aria-label="Sự cố">
      <div className="pt-the-dau">
        <h2>Sự cố đang mở và quá hạn</h2>
        <span>Sự vụ từ app Chấm công (tài sản không đạt, lệch tiền, chênh lệch hàng) và phiếu hỗ trợ 247 · tính tới hiện tại</span>
      </div>
      <div className="ptvh-sc-loc">
        <span className="pt-chip giam">{qh} quá hạn</span>
        <span className="pt-chip xam">{mo.length - qh} trong hạn</span>
        <button type="button" className={`sc5-nut${chiQh ? ' on' : ' phu'}`} onClick={() => setChiQh(!chiQh)}>{chiQh ? 'Đang xem: chỉ quá hạn' : 'Chỉ xem quá hạn'}</button>
      </div>
      {!ds.length ? <div className="pt-trong">Không có sự cố nào đang mở ở các cửa hàng đang lọc.</div>
        : <div className="ptvh-sc-luoi">{ds.map((x) => <TheSuCo key={x.nguon + x.id} x={x} chonXem={chonXem} />)}</div>}

      <h3 className="ptvh-h3">Sự cố theo cửa hàng trong kỳ ({soNgay} ngày)</h3>
      <div className="sc5-bang-o keo ptvh-cuon-nho">
        <table className="sc5-bang ptvh-bang">
          <colgroup><col style={{ width: 40 }} /><col className="ptvh-c-ten" /><col /><col /><col className="an-nho" /><col className="an-nho" /><col /><col /><col className="an-vua" /><col className="an-vua" /></colgroup>
          <thead><tr>
            <th className="dinh d0">#</th>
            <Th k="ten" sx={sx.sx} bam={sx.bam} c={1} trai>Cửa hàng</Th>
            <Th k="phat_sinh" sx={sx.sx} bam={sx.bam} phu="TB/ngày">Phát sinh</Th>
            <Th k="sv_moi" sx={sx.sx} bam={sx.bam}>Sự vụ</Th>
            <Th k="ht_moi" sx={sx.sx} bam={sx.bam} className="an-nho">Phiếu 247</Th>
            <Th k="ai_moi" sx={sx.sx} bam={sx.bam} className="an-nho">Tín hiệu AI</Th>
            <Th k="mo" sx={sx.sx} bam={sx.bam}>Đang mở</Th>
            <Th k="qh" sx={sx.sx} bam={sx.bam}>Quá hạn</Th>
            <Th k="tg_xl" sx={sx.sx} bam={sx.bam} className="an-vua">Xử lý TB</Th>
            <Th k="lap" sx={sx.sx} bam={sx.bam} className="an-vua">Lặp lại</Th>
          </tr></thead>
          <tbody>
            <tr className="tong khong-bam">
              <td className="dinh d0" /><td className="trai">Tổng {hang.length} cửa hàng</td>
              <td className="so">{fmt(n0(t.sv_moi) + n0(t.ht_moi))}<small className="ptvh-tb">{fmt(t.phat_sinh_tb, 1)}/ngày</small></td>
              <td className="so">{fmt(t.sv_moi)}</td><td className="so an-nho">{fmt(t.ht_moi)}</td><td className="so an-nho">{fmt(t.ai_moi)}</td>
              <td className="so">{fmt(t.mo)}</td><td className="so">{fmt(t.qh)}</td>
              <td className="so an-vua">{t.tg_xl == null ? '—' : khoangGio(t.tg_xl)}</td><td className="so an-vua">{fmt(t.lap)}</td>
            </tr>
            {sx.ds.map((r, i) => (
              <tr key={r.ma} onClick={() => chonXem(r.ma)}>
                <td className="dinh d0 hang">{i + 1}</td>
                <td className="ten trai"><b>{tenGon(r.ten)}</b><small>{maCh(r.ma)}</small></td>
                <td className="so">{fmt(r.phat_sinh)}<small className="ptvh-tb">{fmt(r.phat_sinh / soNgay, 2)}/ngày</small></td>
                <td className="so">{fmt(r.sv_moi)}</td><td className="so an-nho">{fmt(r.ht_moi)}</td><td className="so an-nho">{fmt(r.ai_moi)}</td>
                <td className={`so${r.mo ? ' dam' : ''}`}>{fmt(r.mo)}</td>
                <td className={`so${r.qh ? ' do' : ''}`}>{fmt(r.qh)}</td>
                <td className="so an-vua">{r.tg_xl == null ? '—' : khoangGio(r.tg_xl)}</td>
                <td className="so an-vua" title={r.ten_lap ? `${r.ten_lap} (${r.n_lap} lần)` : ''}>{r.lap ? `${r.lap}` : '0'}</td>
              </tr>))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
