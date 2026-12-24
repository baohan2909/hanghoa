// NEW - 3.240.x: thẻ "Tổng quan" — Phân tích khu vực (SQL 384: fn_pt_dt 14 ngày + fn_pt_tq_tin_hieu; điểm sức khỏe fn_pt_sk_bang nếu có)
// Ngày mốc = ngày cuối của bộ lọc (nếu là hôm nay thì lấy hôm qua — hôm nay chưa trọn ngày).
import { useMemo, useState } from 'react';
import { useTaiPt, fmt, n0, tienNgan, ddmm, congNgay, thuCua } from './chung.js';
import { ChuGiai } from './BieuDo.jsx';
import { BdNgayKhung } from './dt/BieuDoDt.jsx';
import BienDong from './dt/BienDong.jsx';
import { NHOM_HANG, LOAI_BD, ptChu, lopPt, ptSo, tienDau, trTr } from './dt/tienIch.js';
import './dt.css';

const MUC_VIEC = {
  KHAN: { ten: 'Khẩn', lop: 'pttq-m-khan', cap: 4 },
  CANH_BAO: { ten: 'Cảnh báo', lop: 'pttq-m-canh', cap: 3 },
  THONG_TIN: { ten: 'Thông tin', lop: 'pttq-m-tin', cap: 2 },
  TICH_CUC: { ten: 'Tích cực', lop: 'pttq-m-tot', cap: 1 },
};

// tiêu đề tín hiệu thường mở đầu bằng "Tên cửa hàng: …" — đã có tên ở nút bên trên nên bỏ đi
const boTen = (t, ten) => {
  if (!(ten && t && t.startsWith(ten + ':'))) return t;
  const r = t.slice(ten.length + 1).trim();
  return r.charAt(0).toUpperCase() + r.slice(1);
};

function KThe({ so, nhan, phu, chip }) {
  return <div className="pt-k ptdt-k"><b>{so}</b><div><span>{nhan}</span></div><div className="ptdt-k-duoi">{chip}{phu && <small>{phu}</small>}</div></div>;
}
const Chip = ({ v, sau = 'so tháng 11' }) => (v == null ? null : <span className={'pt-chip ' + lopPt(v)}>{ptChu(v)} {sau}</span>);

export default function TongQuan({ ctx }) {
  const moc = ctx.den < ctx.homNay ? ctx.den : ctx.homQua;
  const tu = congNgay(moc, -13);
  const k = [ctx.kv, moc, ctx.dsMa.join(','), ctx.lan].join('|');
  const s = useTaiPt(ctx.dsMa.length > 0, 'fn_pt_dt', { p_token: ctx.user.token, p_kv: ctx.kv, p_tu: tu, p_den: moc, p_ch: ctx.dsMa }, k);
  const tin = useTaiPt(ctx.dsMa.length > 0, 'fn_pt_tq_tin_hieu', { p_token: ctx.user.token, p_kv: ctx.kv, p_ch: ctx.dsMa }, k);
  const sk = useTaiPt(ctx.dsMa.length > 0, 'fn_pt_sk_bang', { p_token: ctx.user.token, p_kv: ctx.kv, p_den: moc }, [ctx.kv, moc, ctx.lan].join('|'));
  if (!ctx.dsMa.length) return <div className="pt-trong">Không có cửa hàng nào trong bộ lọc hiện tại.</div>;
  if (s.loi) return <div className="pt-trong">Không tải được số liệu tổng quan: {s.loi}</div>;
  if (!s.d) return <div className="pt-dang">Đang tải tổng quan…</div>;
  return <div className={s.dang ? 'sc5-mo-dan' : ''}><NoiDung d={s.d} tin={tin.d} sk={sk.loi ? null : sk.d} ctx={ctx} moc={moc} /></div>;
}

function NoiDung({ d, tin, sk, ctx, moc }) {
  const [moViec, setMoViec] = useState(false);
  const m = d.moc_t11 || {};
  const ngay = d.ngay || [];
  const hq = ngay[ngay.length - 1] || {};
  const tuan = ngay.slice(-7), truoc = ngay.slice(0, Math.max(0, ngay.length - 7));
  const cong = (a, f) => a.reduce((x, y) => x + n0(f(y)), 0);
  const dt7 = cong(tuan, (x) => x.dt), don7 = cong(tuan, (x) => x.don), dt0 = cong(truoc, (x) => x.dt);
  const sl7 = cong(tuan, (x) => NHOM_HANG.reduce((a, g) => a + n0(x['sl_' + g.k]), 0));
  const bn7 = cong(tuan, (x) => NHOM_HANG.reduce((a, g) => a + n0(x[g.k]), 0));
  const hs7 = cong(tuan, (x) => n0(x.bh_s) + n0(x.nv_s));
  const bn11 = NHOM_HANG.reduce((a, g) => a + n0(m[g.k]), 0), hs11 = n0(m.bh_s) + n0(m.nv_s);
  const ty7 = bn7 > 0 ? (hs7 / bn7) * 100 : null, ty11 = bn11 > 0 ? (hs11 / bn11) * 100 : null;
  const cungThu = ngay.length >= 8 ? ngay[ngay.length - 8] : null;
  const nTuan = Math.max(1, tuan.length), nTruoc = Math.max(1, truoc.length);

  // 5 tăng / 5 giảm: TB/ngày 7 ngày so với TB/ngày tháng 11 (xếp theo mức chênh đ/ngày)
  const xep = useMemo(() => (d.ch || []).map((c) => {
    const v = tuan.reduce((a, x) => a + n0(c.ngay?.[x.ngay]), 0) / nTuan;
    return { ma: c.ma, ten: c.ten, tb7: v, t11: n0(c.t11_ngay), chenh: v - n0(c.t11_ngay), pt: ptSo(v, c.t11_ngay) };
  }).filter((x) => x.t11 > 0 || x.tb7 > 0), [d.ch]);   // eslint-disable-line react-hooks/exhaustive-deps
  const tang = [...xep].filter((x) => x.chenh > 0).sort((a, b) => b.chenh - a.chenh).slice(0, 5);
  const giam = [...xep].filter((x) => x.chenh < 0).sort((a, b) => a.chenh - b.chenh).slice(0, 5);

  // dự kiến 7 ngày
  const db = d.du_bao || [];
  const dbTong = db.reduce((a, x) => a + n0(x.dt), 0);
  const nhieuTuanTruocTk = ctx.tkTu && ctx.tkTu > congNgay(moc, -27);
  const coTk = ctx.tkTu && ctx.tkTu > ngay[0]?.ngay && ctx.tkTu <= moc;

  // việc cần chú ý: biến động (giảm trước) + tín hiệu AI giám sát chưa xử lý
  const viec = useMemo(() => {
    const a = [];
    (d.bien_dong?.ds || []).forEach((b) => a.push({
      khoa: 'bd' + b.ma, cap: b.loai === 'tang_manh' ? 1 : b.loai === 'giam_manh' ? 3 : 2.5, muc: b.loai === 'tang_manh' ? 'TICH_CUC' : 'CANH_BAO',
      nhan: LOAI_BD[b.loai]?.ten, ma: b.ma, ten: b.ten, tieu_de: b.cau,
      de_xuat: b.loai === 'tang_manh' ? 'Kiểm tra tồn các mã bán chạy để không đứt hàng.' : 'Gọi cửa hàng tìm nguyên nhân (nhân sự, tồn hàng, giờ mở cửa).',
      nguon: `Biến động doanh thu ${ddmm(d.bien_dong.ngay)}` }));
    (tin?.ds || []).filter((x) => !x.xu_ly).forEach((x) => a.push({
      khoa: 'tin' + x.id, cap: MUC_VIEC[x.muc]?.cap || 1, muc: x.muc, nhan: MUC_VIEC[x.muc]?.ten, ma: x.ma_ch, ten: x.ten,
      tieu_de: x.tieu_de, chi_tiet: x.chi_tiet, de_xuat: x.de_xuat,
      nguon: `AI giám sát · ${x.ngay === ctx.homNay ? 'hôm nay' : ddmm(x.ngay)} ${String(x.lan_cuoi || '').slice(11, 16)}`.trim() }));
    return a.sort((p, q) => q.cap - p.cap);
  }, [d.bien_dong, tin, ctx.homNay]);
  const viecHien = moViec ? viec : viec.slice(0, 8);
  const demMuc = (k) => viec.filter((x) => x.muc === k).length;

  // điểm sức khỏe (nhóm khác cung cấp) — không có thì ẩn
  const skDs = useMemo(() => {
    const set = new Set(ctx.dsMa);
    return (sk?.ds || []).filter((x) => set.has(x.ma) && x.diem != null).sort((a, b) => n0(a.diem) - n0(b.diem));
  }, [sk, ctx.dsMa]);

  const chon = (ma) => { ctx.setChon(ma); ctx.setThe('dt'); };
  const laHomQua = moc === ctx.homQua;

  return (
    <div className="ptdt pttq">
      <div className="pt-kpi ptdt-kpi pttq-kpi">
        <KThe so={trTr(hq.dt)} nhan={`Doanh thu ${laHomQua ? 'hôm qua' : 'ngày'} ${thuCua(moc)} ${ddmm(moc)}`}
          phu={cungThu ? `Cùng thứ tuần trước: ${trTr(cungThu.dt)} (${ptChu(ptSo(hq.dt, cungThu.dt))})` : null} chip={<Chip v={ptSo(hq.dt, m.dt_ngay)} />} />
        <KThe so={trTr(dt7 / nTuan)} nhan={`Doanh thu TB/ngày ${nTuan} ngày`}
          phu={`Tổng ${tienNgan(dt7)} · ${nTruoc} ngày trước đó: ${trTr(dt0 / nTruoc)}/ngày (${ptChu(ptSo(dt7 / nTuan, dt0 / nTruoc))})`} chip={<Chip v={ptSo(dt7 / nTuan, m.dt_ngay)} />} />
        <KThe so={fmt(don7 / nTuan, 0)} nhan={`Số đơn TB/ngày ${nTuan} ngày`} phu={`Ngày ${ddmm(moc)}: ${fmt(hq.don)} đơn · tháng 11: ${fmt(m.don_ngay, 0)}/ngày`}
          chip={<Chip v={ptSo(don7 / nTuan, m.don_ngay)} />} />
        <KThe so={tienNgan(don7 > 0 ? dt7 / don7 : null)} nhan={`Giá trị TB/hóa đơn ${nTuan} ngày`} phu={`Ngày ${ddmm(moc)}: ${tienNgan(hq.gtri_don)} · tháng 11: ${tienNgan(m.gtri_don)}`}
          chip={<Chip v={ptSo(don7 > 0 ? dt7 / don7 : null, m.gtri_don)} />} />
        <KThe so={ty7 == null ? '—' : fmt(ty7, 1) + '%'} nhan={`Tỷ trọng hàng sale ${nTuan} ngày`}
          phu={`Doanh thu hàng sale / Mũ BH + Nón vải · tháng 11: ${ty11 == null ? '—' : fmt(ty11, 1) + '%'}`}
          chip={ty7 != null && ty11 != null ? <span className="pt-chip teal">{ty7 - ty11 >= 0 ? '+' : '−'}{fmt(Math.abs(ty7 - ty11), 1)} điểm so tháng 11</span> : null} />
        <KThe so={fmt(don7 > 0 ? sl7 / don7 : null, 2)} nhan={`Sản phẩm/hóa đơn ${nTuan} ngày`} phu={`Mũ BH + Nón vải · tháng 11: ${fmt(m.sp_don, 2)}`}
          chip={<Chip v={ptSo(don7 > 0 ? sl7 / don7 : null, m.sp_don)} />} />
      </div>

      <div className="ptdt-luoi">
        <div className="ptdt-cot">
          <section className="pt-the">
            <div className="pt-the-dau"><h2>14 ngày gần nhất và dự kiến 7 ngày tới</h2>
              <span>{ddmm(ngay[0]?.ngay)} – {ddmm(moc)} · doanh thu Mũ BH + Nón vải · cột nhạt: dự kiến</span></div>
            <ChuGiai ds={[{ ten: 'Doanh thu', mau: '#1E5F63' }, { ten: 'Số đơn', mau: '#3FB6A8' }, { ten: 'TB/ngày tháng 11', mau: '#CBA45A', net: 'dut' },
              coTk && { ten: 'Ngày bắt đầu triển khai Sale', mau: '#1E5F63', net: 'dut' }]} />
            <BdNgayKhung ngay={[...ngay.map((x) => x.ngay), ...db.map((x) => x.ngay)]} soThat={ngay.length} tkTu={coTk ? ctx.tkTu : null}
              khung={[
                { ten: 'Doanh thu (triệu đ)', gt: [...ngay.map((x) => n0(x.dt)), ...db.map((x) => n0(x.dt))], kieu: 'cot', mau: '#1E5F63', cao: 140,
                  moc: n0(m.dt_ngay) > 0 ? { gt: m.dt_ngay, ten: `Tháng 11: ${trTr(m.dt_ngay)}` } : null, fmtY: (v) => fmt(v / 1e6, 0), fmtTT: (v) => trTr(v) },
                { ten: 'Số đơn', gt: [...ngay.map((x) => n0(x.don)), ...db.map((x) => n0(x.don))], kieu: 'cot', mau: '#3FB6A8', cao: 90,
                  moc: n0(m.don_ngay) > 0 ? { gt: m.don_ngay, ten: `Tháng 11: ${fmt(m.don_ngay, 0)}` } : null, fmtY: (v) => fmt(v), fmtTT: (v) => fmt(v, 0) + ' đơn' },
              ]} />
            {db.length > 0 && <p className="ptdt-ghi">
              Dự kiến {ddmm(db[0].ngay)} – {ddmm(db[db.length - 1].ngay)}: <b>{trTr(dbTong / db.length)}/ngày</b> (tổng {tienNgan(dbTong)}), tính bằng TB 4 tuần gần nhất cùng thứ.
              {nhieuTuanTruocTk && ' Trong 4 tuần đó có những ngày trước khi triển khai Sale nên số dự kiến có thể thấp hơn thực tế.'}
            </p>}
          </section>
          {[['Tăng mạnh nhất', tang, 'tang'], ['Giảm mạnh nhất', giam, 'giam']].map(([tieuDe, a, lop]) => (
            <section key={lop} className="pt-the">
              <div className="pt-the-dau"><h2>5 cửa hàng {tieuDe.toLowerCase()}</h2><span>TB/ngày {nTuan} ngày so với TB/ngày tháng 11 · bấm để xem doanh thu</span></div>
              {a.length === 0 ? <div className="ptdt-trong">Không có cửa hàng nào.</div> : <div className="pttq-xep">
                {a.map((x, i) => (
                  <button key={x.ma} type="button" className="pttq-x" onClick={() => chon(x.ma)} title={`${x.ten} (${x.ma})`}>
                    <span className="pttq-x-hang">{i + 1}</span>
                    <span className="pttq-x-ten"><b>{x.ten}</b><small>{nTuan} ngày: {trTr(x.tb7)}/ngày · tháng 11: {trTr(x.t11)}/ngày</small></span>
                    <span className={'pttq-x-so ' + lop}><b>{tienDau(x.chenh)}</b><small>{ptChu(x.pt)}</small></span>
                  </button>))}
              </div>}
            </section>))}
        </div>

        <section className="pt-the">
          <div className="pt-the-dau"><h2>Việc cần chú ý hôm nay</h2><span>{fmt(viec.length)} việc</span></div>
          <div className="pttq-dem">
            {['KHAN', 'CANH_BAO', 'THONG_TIN', 'TICH_CUC'].map((k) => demMuc(k) > 0 && <span key={k} className={'pttq-muc ' + MUC_VIEC[k].lop}>{MUC_VIEC[k].ten}: {demMuc(k)}</span>)}
          </div>
          {viec.length === 0 ? <div className="ptdt-trong">Không có việc nào cần chú ý.</div> : <div className="pttq-viec">
            {viecHien.map((v) => (
              <div key={v.khoa} className="pttq-v">
                <div className="pttq-v-dau">
                  <span className={'pttq-muc ' + (MUC_VIEC[v.muc]?.lop || '')}>{v.nhan || v.muc}</span>
                  {v.ma && <button type="button" className="ptdt-ten" onClick={() => chon(v.ma)} title={v.ma}>{v.ten || v.ma}</button>}
                  <small>{v.nguon}</small>
                </div>
                <p>{boTen(v.tieu_de, v.ten)}{v.chi_tiet ? ` — ${v.chi_tiet}` : ''}</p>
                {v.de_xuat && <p className="pttq-dx">Gợi ý: {v.de_xuat}</p>}
              </div>))}
            {viec.length > 8 && <button type="button" className="sc5-nut phu ptdt-them" onClick={() => setMoViec((x) => !x)}>{moViec ? 'Thu gọn' : `Xem thêm ${viec.length - 8} việc`}</button>}
          </div>}
        </section>
      </div>


      <div className={'ptdt-luoi' + (skDs.length ? ' deu' : ' mot')}>
        <section className="pt-the">
          <div className="pt-the-dau"><h2>Biến động {laHomQua ? 'hôm qua' : 'ngày ' + ddmm(moc)}</h2><span>So với TB 4 tuần gần nhất cùng thứ</span></div>
          <BienDong bd={d.bien_dong} onChon={chon} gioiHan={3} gon />
          <button type="button" className="sc5-nut phu ptdt-them" onClick={() => ctx.setThe('dt')}>Xem phân tích đầy đủ ở thẻ Doanh thu</button>
        </section>
        {skDs.length > 0 && <section className="pt-the">
          <div className="pt-the-dau"><h2>Điểm sức khỏe cửa hàng</h2><span>Thấp nhất trước · {fmt(skDs.length)} cửa hàng</span></div>
          <div className="pttq-dem">
            <span className="pttq-muc pttq-m-khan">Dưới 50: {skDs.filter((x) => n0(x.diem) < 50).length}</span>
            <span className="pttq-muc pttq-m-canh">50 – 69: {skDs.filter((x) => n0(x.diem) >= 50 && n0(x.diem) < 70).length}</span>
            <span className="pttq-muc pttq-m-tot">Từ 70: {skDs.filter((x) => n0(x.diem) >= 70).length}</span>
          </div>
          <div className="pttq-xep">
            {skDs.slice(0, 6).map((x) => (
              <button key={x.ma} type="button" className="pttq-x" onClick={() => ctx.setChon(x.ma)} title={`${x.ten} (${x.ma})`}>
                <span className={'pttq-diem ' + (n0(x.diem) < 50 ? 'thap' : n0(x.diem) < 70 ? 'vua' : 'tot')}>{fmt(x.diem, 0)}</span>
                <span className="pttq-x-ten"><b>{x.ten}</b>
                  <small>{[['Doanh thu', x.dt], ['Hàng hóa', x.hh], ['Vận hành', x.vh], ['Nhân sự', x.ns]].filter((p) => p[1] != null).map((p) => `${p[0]} ${fmt(p[1], 0)}`).join(' · ')}</small>
                  {(x.ly_do || []).length > 0 && <small className="pttq-ly">{x.ly_do.slice(0, 2).join('; ')}</small>}
                </span>
              </button>))}
          </div>
        </section>}
      </div>
    </div>
  );
}
