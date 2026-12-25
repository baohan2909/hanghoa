// NEW - 3.240.x: thẻ "Doanh thu" — Phân tích khu vực (SQL 384: fn_pt_dt)
// Thẻ số (TB/ngày + % so tháng 11) · doanh thu = số đơn × giá trị TB/hóa đơn theo ngày + phân rã chênh lệch so tháng 11
// · cơ cấu Mũ BH / Nón vải × chính / sale (bảng + theo ngày) · biến động cần chú ý · đóng góp từng cửa hàng
// · hành vi mua · giờ × thứ · bảng ngày × cửa hàng.
import { useMemo, useState } from 'react';
import { useTaiPt, fmt, n0, tienNgan, ddmm, ngayVN, thuCua, tenGon } from './chung.js';
import { BdCot, BdNhiet, ChuGiai } from './BieuDo.jsx';
import { BdNgayKhung, BdDongGop, ThanhTyLe } from './dt/BieuDoDt.jsx';
import BangNgayCh from './dt/BangNgayCh.jsx';
import BienDong from './dt/BienDong.jsx';
import { NHOM_HANG, MUC_GT, ptChu, lopPt, ptSo, phanRa, tienDau, trTr } from './dt/tienIch.js';
import './dt.css';

const Chip = ({ v, sau = 'so tháng 11' }) => (v == null ? <span className="pt-chip xam">Chưa có mốc tháng 11</span>
  : <span className={'pt-chip ' + lopPt(v)}>{ptChu(v)} {sau}</span>);
const PtO = ({ v }) => <span className={v == null ? 'ptdt-mo' : v >= 1 ? 'pt-tang' : v <= -1 ? 'pt-giam' : ''}>{ptChu(v)}</span>;

// thẻ số: số lớn trái, nhãn + % so tháng 11 phải, dòng phụ bên dưới
function KThe({ so, nhan, phu, pt }) {
  return (
    <div className="pt-k ptdt-k">
      <b>{so}</b>
      <div><span>{nhan}</span></div>
      <div className="ptdt-k-duoi">{pt !== undefined && <Chip v={pt} />}{phu && <small>{phu}</small>}</div>
    </div>
  );
}

export default function DoanhThu({ ctx }) {
  const khoa = [ctx.kv, ctx.tu, ctx.den, ctx.dsMa.join(','), ctx.lan].join('|');
  const s = useTaiPt(ctx.dsMa.length > 0, 'fn_pt_dt', { p_token: ctx.user.token, p_kv: ctx.kv, p_tu: ctx.tu, p_den: ctx.den, p_ch: ctx.dsMa }, khoa);
  if (!ctx.dsMa.length) return <div className="pt-trong">Không có cửa hàng nào trong bộ lọc hiện tại.</div>;
  if (s.loi) return <div className="pt-trong">Không tải được số liệu doanh thu: {s.loi}</div>;
  if (!s.d) return <div className="pt-dang">Đang tải số liệu doanh thu…</div>;
  return <div className={s.dang ? 'sc5-mo-dan' : ''}><NoiDung d={s.d} ctx={ctx} /></div>;
}

function NoiDung({ d, ctx }) {
  const t = d.tong || {}, m = d.moc_t11 || {}, n = d.ky.so_ngay;
  const ngay = d.ngay || [];
  const [kieuCc, setKieuCc] = useState('dt');
  const [kieuNh, setKieuNh] = useState('dt');
  const [moDg, setMoDg] = useState(false);

  const bn = NHOM_HANG.reduce((a, g) => a + n0(t[g.k]?.dt), 0);
  const bn11 = NHOM_HANG.reduce((a, g) => a + n0(m[g.k]), 0);
  const pr = phanRa(t.don_ngay, t.gtri_don, m.don_ngay, m.gtri_don);
  const coT11 = n0(m.dt_ngay) > 0;
  const coTk = ctx.tkTu && ctx.tkTu > d.ky.tu && ctx.tkTu <= d.ky.den;
  const nhanX = (x, tt) => (tt ? `${thuCua(x)} ${ddmm(x)}` : ddmm(x));

  // đóng góp từng cửa hàng (đ/ngày so với TB/ngày tháng 11)
  const dg = useMemo(() => [...(d.ch || [])].sort((a, b) => n0(b.dong_gop) - n0(a.dong_gop))
    .map((c) => ({ ma: c.ma, ten: tenGon(c.ten), gt: n0(c.dong_gop), phu: `TB/ngày ${trTr(c.dt_ngay)} · tháng 11 ${trTr(c.t11_ngay)} · ${ptChu(c.pt_t11)}` })), [d.ch]);
  const dgHien = moDg || dg.length <= 20 ? dg
    : [...dg.slice(0, 10), { ma: '__giua', ten: `… ${dg.length - 20} cửa hàng ở giữa (từ ${tienDau(dg[10].gt)} đến ${tienDau(dg[dg.length - 11].gt)})` }, ...dg.slice(-10)];
  const tongDg = dg.reduce((a, x) => a + x.gt, 0);

  // giờ × thứ
  const g = d.gio || {};
  const mt = useMemo(() => (kieuNh === 'dt' ? (g.dt || []).map((r) => r.map((v) => (v == null ? null : v / 1e6))) : (g.don || [])), [g, kieuNh]);
  const dinh = useMemo(() => {
    let best = null;
    mt.forEach((r, i) => r.forEach((v, j) => { if (v != null && (!best || v > best.v)) best = { v, i, j }; }));
    return best;
  }, [mt]);
  // khung giờ cao điểm: TB/ngày theo giờ (mọi ngày trong kỳ)
  const topGio = (g.gio || []).map((h, i) => ({
    h,
    dt: (g.dt?.[i] || []).reduce((a, v, j) => a + n0(v) * n0(g.so_ngay?.[j]), 0) / n,
    don: (g.don?.[i] || []).reduce((a, v, j) => a + n0(v) * n0(g.so_ngay?.[j]), 0) / n,
  })).sort((a, b) => b.dt - a.dt).slice(0, 3);

  const hv = d.hanh_vi || {}, h11 = hv.t11 || {}, hk = hv.ky || {};
  const chenhDiem = (a, b) => (a == null || b == null ? '—' : (a - b >= 0 ? '+' : '−') + fmt(Math.abs(a - b), 1) + ' điểm');

  return (
    <div className="ptdt">
      {(d.ky.chua_du || d.ky.gioi_han) && <div className="ptdt-bao">
        {d.ky.chua_du && <span>Ngày {ddmm(d.ky.den)} chưa hết ngày bán — số liệu tính đến lần đồng bộ gần nhất, TB/ngày của kỳ sẽ thấp hơn thực tế.</span>}
        {d.ky.gioi_han && <span>Kỳ quá dài: chỉ tính 184 ngày gần nhất (từ {ngayVN(d.ky.tu)}).</span>}
      </div>}

      {/* ===== thẻ số ===== */}
      <div className="pt-kpi ptdt-kpi">
        <KThe so={trTr(t.dt_ngay)} nhan="Doanh thu TB/ngày" phu={`Mũ BH + Nón vải · tổng ${n} ngày ${tienNgan(t.dt)} · tháng 11: ${trTr(m.dt_ngay)}/ngày`} pt={t.pt?.dt_ngay} />
        <KThe so={fmt(t.don_ngay, n0(t.don_ngay) < 100 ? 1 : 0)} nhan="Số đơn TB/ngày" phu={`Tổng ${fmt(t.don)} đơn · tháng 11: ${fmt(m.don_ngay, 1)}/ngày`} pt={t.pt?.don_ngay} />
        <KThe so={tienNgan(t.gtri_don)} nhan="Giá trị TB/hóa đơn" phu={`Tháng 11: ${tienNgan(m.gtri_don)}`} pt={t.pt?.gtri_don} />
        <KThe so={fmt(t.sp_don, 2)} nhan="Sản phẩm/hóa đơn" phu={`Mũ BH + Nón vải · tháng 11: ${fmt(m.sp_don, 2)}`} pt={t.pt?.sp_don} />
        <KThe so={tienNgan(t.gia_sp)} nhan="Giá bán TB/sản phẩm" phu={`Mũ BH + Nón vải · tháng 11: ${tienNgan(m.gia_sp)}`} pt={t.pt?.gia_sp} />
      </div>

      {/* ===== theo ngày: doanh thu = số đơn × giá trị TB/hóa đơn ===== */}
      <section className="pt-the">
        <div className="pt-the-dau"><h2>Doanh thu theo ngày</h2><span>Doanh thu Mũ BH + Nón vải = số đơn × giá trị TB/hóa đơn · nền xám: Chủ nhật · rê chuột để xem số từng ngày</span></div>
        {n < 2 ? <div className="ptdt-trong">Kỳ chỉ có 1 ngày — chọn kỳ từ 2 ngày trở lên để xem diễn biến theo ngày.</div> : <>
          <ChuGiai ds={[{ ten: 'Doanh thu', mau: '#1E5F63' }, { ten: 'Số đơn', mau: '#3FB6A8' }, { ten: 'Giá trị TB/hóa đơn', mau: '#5B6573' },
            coT11 && { ten: 'TB/ngày tháng 11', mau: '#CBA45A', net: 'dut' }, coTk && { ten: 'Ngày bắt đầu triển khai Sale', mau: '#1E5F63', net: 'dut' }]} />
          <BdNgayKhung ngay={ngay.map((x) => x.ngay)} tkTu={coTk ? ctx.tkTu : null}
            khung={[
              { ten: 'Doanh thu (triệu đ)', gt: ngay.map((x) => n0(x.dt)), kieu: 'cot', mau: '#1E5F63', cao: 140,
                moc: coT11 ? { gt: m.dt_ngay, ten: `Tháng 11: ${trTr(m.dt_ngay)}` } : null, fmtY: (v) => fmt(v / 1e6, 0), fmtTT: (v) => trTr(v) },
              { ten: 'Số đơn', gt: ngay.map((x) => n0(x.don)), kieu: 'cot', mau: '#3FB6A8', cao: 95,
                moc: coT11 ? { gt: m.don_ngay, ten: `Tháng 11: ${fmt(m.don_ngay, 0)}` } : null, fmtY: (v) => fmt(v), fmtTT: (v) => fmt(v) + ' đơn' },
              { ten: 'Giá trị TB/hóa đơn (nghìn đ)', gt: ngay.map((x) => x.gtri_don), kieu: 'duong', mau: '#5B6573', cao: 85,
                moc: coT11 ? { gt: m.gtri_don, ten: `Tháng 11: ${tienNgan(m.gtri_don)}` } : null, fmtY: (v) => fmt(v / 1e3, 0), fmtTT: (v) => tienNgan(v) },
            ]} />
        </>}
        {coT11 && <div className="ptdt-pr">
          <div className="ptdt-pr-dau">
            <span>Doanh thu TB/ngày so với tháng 11</span>
            <b className={pr.tong >= 0 ? 'pt-tang' : 'pt-giam'}>{tienDau(t.dt_ngay - m.dt_ngay)}/ngày</b>
            <span>({ptChu(t.pt?.dt_ngay)}) = phần do số đơn + phần do giá trị TB/hóa đơn</span>
          </div>
          <BdDongGop nhanTren fmtGt={(v) => tienDau(v)} ds={[
            { ma: 'don', ten: `Do số đơn: ${fmt(m.don_ngay, 0)} → ${fmt(t.don_ngay, 0)} đơn/ngày (${ptChu(t.pt?.don_ngay)})`, gt: pr.don },
            { ma: 'gtri', ten: `Do giá trị TB/hóa đơn: ${tienNgan(m.gtri_don)} → ${tienNgan(t.gtri_don)} (${ptChu(t.pt?.gtri_don)})`, gt: pr.gtri },
          ]} />
          <p className="ptdt-ghi">Tách theo trung điểm hai kỳ: hai phần cộng lại đúng bằng mức chênh doanh thu TB/ngày.</p>
        </div>}
      </section>

      <div className="ptdt-luoi deu">
        {/* ===== cơ cấu nhóm hàng ===== */}
        <section className="pt-the">
          <div className="pt-the-dau"><h2>Cơ cấu nhóm hàng</h2><span>TB/ngày · doanh thu = Mũ BH + Nón vải</span></div>
          <ThanhTyLe mau={NHOM_HANG.map((x) => x.mau)} nhan={NHOM_HANG.map((x) => x.ten)} chuToi={(k) => k === 0 || k === 2}
            hang={[{ ten: 'Trong kỳ', pt: NHOM_HANG.map((x) => (bn > 0 ? (n0(t[x.k]?.dt) / bn) * 100 : 0)) },
              coT11 && { ten: 'Tháng 11', pt: NHOM_HANG.map((x) => (bn11 > 0 ? (n0(m[x.k]) / bn11) * 100 : 0)) }].filter(Boolean)} />
          <BangCoCau t={t} m={m} n={n} bn={bn} />
        </section>

        {/* ===== cột chồng 4 nhóm theo ngày ===== */}
        <section className="pt-the">
          <div className="pt-the-dau"><h2>Cơ cấu nhóm hàng theo ngày</h2>
            <div className="sc5-seg"><button className={kieuCc === 'dt' ? 'on' : ''} onClick={() => setKieuCc('dt')}>Doanh thu</button>
              <button className={kieuCc === 'sl' ? 'on' : ''} onClick={() => setKieuCc('sl')}>Số lượng</button></div></div>
          {ngay.length ? <BdCot nhan={ngay.map((x) => x.ngay)} nhanX={nhanX} cao={260}
            fmtY={kieuCc === 'dt' ? (v, tt) => (tt ? trTr(v) : fmt(v / 1e6, 0)) : (v, tt) => fmt(v) + (tt ? ' sp' : '')}
            moc={kieuCc === 'dt' && coT11 ? [{ gt: bn11, ten: 'Tháng 11', mau: '#CBA45A' }]
              : kieuCc === 'sl' && coT11 ? [{ gt: m.sl_ngay, ten: 'Tháng 11', mau: '#CBA45A' }] : []}
            chong={NHOM_HANG.map((x) => ({ ten: x.ten, mau: x.mau, gt: ngay.map((y) => Math.max(0, n0(kieuCc === 'dt' ? y[x.k] : y['sl_' + x.k]))) }))} />
            : <div className="ptdt-trong">Không có số liệu.</div>}
          <p className="ptdt-ghi">Đường vàng: TB/ngày tháng 11 ({kieuCc === 'dt' ? trTr(bn11) : fmt(m.sl_ngay, 0) + ' sản phẩm'}). Phụ kiện tính riêng ({trTr(n0(t.pk?.dt) / n)}/ngày), túi / bao bì đi kèm không tính.</p>
        </section>
      </div>

      <div className="ptdt-luoi deu">
        {/* ===== biến động ===== */}
        <section className="pt-the">
          <div className="pt-the-dau"><h2>Biến động cần chú ý — ngày {ddmm(d.bien_dong?.ngay)}</h2><span>So với TB 4 tuần gần nhất cùng thứ</span></div>
          <BienDong bd={d.bien_dong} onChon={ctx.setChon} gioiHan={5} />
          <p className="ptdt-ghi">Tăng mạnh / Giảm mạnh: lệch từ 2 lần độ lệch chuẩn của 4 ngày cùng thứ trở lên (độ lệch tối thiểu lấy 25% TB hoặc 300k).
            Giảm 3 ngày liền: 3 ngày gần nhất đều thấp hơn TB cùng thứ từ 15% trở lên.</p>
        </section>

        {/* ===== đóng góp từng cửa hàng ===== */}
        <section className="pt-the">
          <div className="pt-the-dau"><h2>Đóng góp từng cửa hàng so với tháng 11</h2><span>Chênh doanh thu TB/ngày · bấm để xem riêng</span></div>
          {coT11 ? <>
            <div className="ptdt-pr-dau"><b className={tongDg >= 0 ? 'pt-tang' : 'pt-giam'}>{tienDau(tongDg)}/ngày</b><span>cộng {fmt(dg.length)} cửa hàng = chênh TB/ngày của các cửa hàng đang lọc</span></div>
            <BdDongGop ds={dgHien} fmtGt={(v) => tienDau(v)} onBam={ctx.setChon} />
            {dg.length > 20 && <button type="button" className="sc5-nut phu ptdt-them" onClick={() => setMoDg((x) => !x)}>
              {moDg ? 'Chỉ xem 10 cao nhất và 10 thấp nhất' : `Xem đủ ${dg.length} cửa hàng`}</button>}
          </> : <div className="ptdt-trong">Chưa có số liệu tháng 11 để so sánh.</div>}
        </section>
      </div>

      <div className="ptdt-luoi deu">
        {/* ===== hành vi mua ===== */}
        <section className="pt-the">
          <div className="pt-the-dau"><h2>Hành vi mua</h2><span>Tháng 11 so với trong kỳ</span></div>
          <table className="ptdt-bn">
            <thead><tr><th className="trai">Chỉ số</th><th>Tháng 11</th><th>Trong kỳ</th><th>Chênh</th></tr></thead>
            <tbody>
              <tr><td className="trai">Số đơn TB/ngày</td><td>{fmt(m.don_ngay, 1)}</td><td>{fmt(t.don_ngay, 1)}</td><td><PtO v={t.pt?.don_ngay} /></td></tr>
              <tr><td className="trai">Giá trị TB/hóa đơn</td><td>{tienNgan(h11.gtri_don)}</td><td>{tienNgan(hk.gtri_don)}</td><td><PtO v={ptSo(hk.gtri_don, h11.gtri_don)} /></td></tr>
              <tr><td className="trai">Sản phẩm/hóa đơn</td><td>{fmt(h11.sp_don, 2)}</td><td>{fmt(hk.sp_don, 2)}</td><td><PtO v={ptSo(hk.sp_don, h11.sp_don)} /></td></tr>
              <tr><td className="trai">Đơn có hàng sale</td><td>{fmt(h11.pt_sale, 1)}%</td><td>{fmt(hk.pt_sale, 1)}%</td><td>{chenhDiem(hk.pt_sale, h11.pt_sale)}</td></tr>
              <tr><td className="trai">Đơn từ 2 sản phẩm</td><td>{fmt(h11.pt_nhieu, 1)}%</td><td>{fmt(hk.pt_nhieu, 1)}%</td><td>{chenhDiem(hk.pt_nhieu, h11.pt_nhieu)}</td></tr>
              <tr><td className="trai">Đơn có phụ kiện</td><td>{fmt(h11.pt_pk, 1)}%</td><td>{fmt(hk.pt_pk, 1)}%</td><td>{chenhDiem(hk.pt_pk, h11.pt_pk)}</td></tr>
            </tbody>
          </table>
          <div className="ptdt-phu-dau">Phân bố đơn theo mức giá trị hóa đơn</div>
          <ThanhTyLe hang={[{ ten: 'Tháng 11', pt: h11.pt_muc }, { ten: 'Trong kỳ', pt: hk.pt_muc }]} />
          <table className="ptdt-bn">
            <thead><tr><th className="trai">Mức giá trị</th><th>Tháng 11 (đơn/ngày)</th><th>Trong kỳ (đơn/ngày)</th><th>Chênh</th></tr></thead>
            <tbody>{MUC_GT.map((x, k) => {
              const a = n0(h11.muc?.[k]) / 30, b = n0(hk.muc?.[k]) / n;
              return <tr key={x}><td className="trai">{x}</td><td>{fmt(a, 1)}</td><td>{fmt(b, 1)}</td><td><PtO v={ptSo(b, a)} /></td></tr>;
            })}</tbody>
          </table>
        </section>

        {/* ===== giờ × thứ ===== */}
        <section className="pt-the">
          <div className="pt-the-dau"><h2>Giờ bán trong tuần</h2>
            <div className="sc5-seg"><button className={kieuNh === 'dt' ? 'on' : ''} onClick={() => setKieuNh('dt')}>Doanh thu</button>
              <button className={kieuNh === 'don' ? 'on' : ''} onClick={() => setKieuNh('don')}>Số đơn</button></div></div>
          <BdNhiet hang={(g.gio || []).map((h) => `${h}h`)} cot={(g.thu || []).map((x, k) => (g.so_ngay?.[k] ? x : `${x} (—)`))} gt={mt} fmtO={(v) => fmt(v, 1)}
            chuThich={<>
              {kieuNh === 'dt' ? 'Doanh thu TB/ngày (triệu đồng)' : 'Số đơn TB/ngày'} theo giờ và thứ; mỗi ô chia cho số lần thứ đó có trong kỳ
              ({(g.thu || []).map((x, k) => `${x}: ${g.so_ngay?.[k] || 0}`).join(' · ')}). Trước 8h gộp vào 8h, sau 22h gộp vào 22h.
              {dinh && <> Ô cao nhất: <b>{g.thu[dinh.j]} {g.gio[dinh.i]}h</b> ({fmt(dinh.v, 1)}{kieuNh === 'dt' ? ' triệu' : ' đơn'}).</>}
            </>} />
          <div className="ptdt-gio-top">
            {topGio.map((x, k) => <div key={x.h}><span>Khung giờ cao thứ {k + 1}</span><b>{x.h}h – {x.h + 1}h</b>
              <small>{trTr(x.dt)}/ngày · {fmt(x.don, 1)} đơn/ngày · {fmt(n0(t.dt_ngay) > 0 ? (x.dt / t.dt_ngay) * 100 : 0, 1)}% doanh thu ngày</small></div>)}
          </div>
        </section>
      </div>

      {/* ===== bảng ngày × cửa hàng ===== */}
      <section className="pt-the">
        <div className="pt-the-dau"><h2>Doanh thu từng cửa hàng theo ngày</h2><span>{ngayVN(d.ky.tu)} – {ngayVN(d.ky.den)} · {n} ngày · {fmt((d.ch || []).length)} cửa hàng</span></div>
        <BangNgayCh d={d} onChon={ctx.setChon} />
      </section>
    </div>
  );
}

// bảng cơ cấu: Mũ BH (chính / sale) · Nón vải (chính / sale) · tổng (= Mũ BH + Nón vải) · phụ kiện riêng — số căn giữa, tiền căn phải
function BangCoCau({ t, m, n, bn }) {
  const dong = (ten, k, cls = '') => {
    const ks = Array.isArray(k) ? k : [k];
    const dt = ks.reduce((a, x) => a + n0(t[x]?.dt), 0), sl = ks.reduce((a, x) => a + n0(t[x]?.sl), 0);
    const dt11 = ks.reduce((a, x) => a + n0(m[x]), 0);
    const nho = dt11 < n0(m.dt_ngay) * 0.01;
    return (
      <tr key={ks.join('+')} className={cls}>
        <td className="trai">{ten}</td>
        <td className="tien">{trTr(dt / n)}</td>
        <td>{bn > 0 ? fmt((dt / bn) * 100, 1) + '%' : '—'}</td>
        <td>{fmt(sl / n, 1)}</td>
        <td className="tien">{sl > 0 ? tienNgan(dt / sl) : '—'}</td>
        <td>{nho ? <span className="ptdt-mo" title="Tháng 11 gần như chưa bán nhóm này">Mới</span> : <PtO v={ptSo(dt / n, dt11)} />}</td>
      </tr>);
  };
  const pk = n0(t.pk?.dt);
  return (
    <div className="ptdt-bn-o"><table className="ptdt-bn ptdt-cc">
      <thead><tr><th className="trai">Nhóm hàng</th><th className="tien">Doanh thu/ngày</th><th>Tỷ trọng</th><th>SL/ngày</th><th className="tien">Giá bán TB</th><th>So tháng 11</th></tr></thead>
      <tbody>
        {dong('Mũ bảo hiểm', ['bh_c', 'bh_s'], 'nhom')}
        {dong('Hàng chính', 'bh_c', 'con')}
        {dong('Hàng sale', 'bh_s', 'con')}
        {dong('Nón vải', ['nv_c', 'nv_s'], 'nhom')}
        {dong('Hàng chính', 'nv_c', 'con')}
        {dong('Hàng sale', 'nv_s', 'con')}
        {dong('Tổng doanh thu', ['bh_c', 'bh_s', 'nv_c', 'nv_s'], 'cong')}
        <tr className="pk"><td className="trai" title="Phụ kiện chỉ thống kê riêng, không cộng vào doanh thu, số lượng, số đơn">Phụ kiện (tính riêng)</td>
          <td className="tien">{trTr(pk / n)}</td><td>—</td><td>—</td><td>—</td>
          <td>{n0(m.pk) > 0 ? <PtO v={ptSo(pk / n, m.pk)} /> : '—'}</td></tr>
      </tbody>
    </table></div>
  );
}
