// NEW - 3.186.0: SALE CỬA HÀNG — các thẻ báo cáo. Mọi bảng: bấm tiêu đề để sắp xếp, có dòng Tổng, kèm TB / NGÀY.
import { useMemo, useState } from 'react';
import { useSap, useHienDan, AnhSp, Lech } from '../../lib/bao-cao/thanhPhan.jsx';
import { fmt, tien, tbN, tbTien, ngayVN, n0, pt, giam, ngayHet, HANG, tinhTruocSau, theoKhuVuc, theoMau, diemChinh, BieuDoNgay, tenNhomSale } from './chung.jsx';
// NEW - 3.195.0: ô Nhóm sale + ngày triển khai (trống = chip Chưa triển khai)
const ONhom = ({ x }) => (x ? <span className={'odn-chip xanh' + (x === '2' ? ' sch-n2' : '')}>{tenNhomSale(x)}</span> : <span className="odn-chip xam">—</span>);
const OTk = ({ bd }) => (bd ? ngayVN(bd).slice(0, 5) : <span className="odn-chip vang">chưa triển khai</span>);
import { IcSearch } from '../../lib/icons.jsx';

const Trong = ({ chu }) => <div className="odn-trong">{chu}</div>;
const Hang = ({ h }) => (h ? <span className={'sch-hang ' + HANG[h].cls} title={HANG[h].mo}>{h}</span> : <span className="sch-hang x">—</span>);

/* ===================== TỔNG QUAN ===================== */
export function TongQuan({ d, chonKv }) {
  const n = d.so_ngay || 1;
  const kv = useMemo(() => theoKhuVuc(d.theo_ch).map((k) => ({ ...k, tb_ch: k.dt / k.so_ch, tb_sl: k.sl_sale })), [d]);
  const [rows, th] = useSap(kv, { k: 'dt', d: -1 });
  const T = kv.reduce((o, k) => ({ so_ch: o.so_ch + k.so_ch, dt: o.dt + k.dt, dt_truoc: o.dt_truoc + k.dt_truoc, dt_sale: o.dt_sale + k.dt_sale, sl_sale: o.sl_sale + k.sl_sale, ton_sale: o.ton_sale + k.ton_sale, ch_chua_ban: o.ch_chua_ban + k.ch_chua_ban }),
    { so_ch: 0, dt: 0, dt_truoc: 0, dt_sale: 0, sl_sale: 0, ton_sale: 0, ch_chua_ban: 0 });
  return (<>
    <section className="sch-diem">
      <b>Điểm chính</b>
      <ul>{diemChinh(d).map((c, i) => <li key={i}>{c}</li>)}</ul>
    </section>
    <section className="sch-khung">
      <div className="sch-khung-dau"><b>Doanh số theo ngày</b><span>{ngayVN(d.tu)} – {ngayVN(d.den)} · {n} ngày</span></div>
      <BieuDoNgay ds={d.theo_ngay || []} />
    </section>
    <section className="sch-khung">
      <div className="sch-khung-dau"><b>Theo khu vực</b><span>bấm 1 khu vực để xem riêng</span></div>
      <div className="odn-bang-khung">
        <table className="odn-bang sch-bang">
          <thead><tr>{th('kv', 'Khu vực')}{th('so_ch', 'Số CH', 'g')}{th('dt', 'Doanh số', 'g')}{th('tb_ch', 'TB / CH / ngày', 'g')}
            {th('dt_truoc', 'So kỳ trước', 'g')}{th('dt_sale', 'DS hàng sale', 'g')}{th('sl_sale', 'SL sale', 'g')}{th('tb_sl', 'TB SL sale / ngày', 'g')}
            {th('ton_sale', 'Tồn sale tại CH', 'g')}{th('ch_chua_ban', 'CH chưa bán sale', 'g')}</tr></thead>
          <tbody>{rows.map((k) => (
            <tr key={k.kv} onClick={() => chonKv(k.kv)} title="Bấm để xem riêng khu vực này">
              <td><b>{k.kv}</b></td><td className="g">{k.so_ch}</td><td className="g"><b>{tien(k.dt)}</b></td>
              <td className="g">{tbTien(k.dt / k.so_ch, n)}</td><td className="g"><Lech moi={k.dt} cu={k.dt_truoc} /></td>
              <td className="g">{tien(k.dt_sale)}<small className="sch-phu">{pt(k.dt_sale, k.dt)}</small></td>
              <td className="g">{fmt(k.sl_sale)}</td><td className="g">{tbN(k.sl_sale, n)}</td><td className="g">{fmt(k.ton_sale)}</td>
              <td className="g">{k.ch_chua_ban ? <span className="odn-chip do">{k.ch_chua_ban}</span> : <span className="odn-chip ok">0</span>}</td>
            </tr>))}</tbody>
          <tfoot><tr>
            <td><b>Tổng</b></td><td className="g">{T.so_ch}</td><td className="g"><b>{tien(T.dt)}</b></td><td className="g">{tbTien(T.dt / Math.max(1, T.so_ch), n)}</td>
            <td className="g"><Lech moi={T.dt} cu={T.dt_truoc} /></td><td className="g">{tien(T.dt_sale)}<small className="sch-phu">{pt(T.dt_sale, T.dt)}</small></td>
            <td className="g">{fmt(T.sl_sale)}</td><td className="g">{tbN(T.sl_sale, n)}</td><td className="g">{fmt(T.ton_sale)}</td><td className="g">{T.ch_chua_ban}</td>
          </tr></tfoot>
        </table>
      </div>
    </section>
  </>);
}

/* ===================== TRƯỚC / SAU TRIỂN KHAI ===================== */
export function TruocSau({ d, chonCh }) {
  const ts = useMemo(() => tinhTruocSau(d), [d]);
  const [rows, th] = useSap(ts.ds, { k: 'tang', d: -1 });
  // NEW - 3.195.0: mỗi đợt có số ngày sau khác nhau → ghi khoảng ngắn nhất – dài nhất
  const nSs = ts.ds.map((r) => n0(r.n_sau)), nMin = nSs.length ? Math.min(...nSs) : 0, nMax = nSs.length ? Math.max(...nSs) : 0;
  const The = ({ ten, phu, x, chinh }) => (
    <div className={'sch-ts-the' + (chinh ? ' chinh' : '')}>
      <small>{ten}</small><em>{phu}</em>
      <div className="sch-ts-so">
        <div><span>Trước</span><b>{tien(x.tb_truoc)}</b></div>
        <i>→</i>
        <div><span>Sau</span><b>{x.tb_sau == null ? '—' : tien(x.tb_sau)}</b></div>
        {x.tang != null && <strong className={x.tang >= 0 ? 'tang' : 'giam'}>{x.tang >= 0 ? '▲' : '▼'} {Math.abs(x.tang).toLocaleString('vi', { maximumFractionDigits: 1 })}%</strong>}
      </div>
      <em>doanh số TB / cửa hàng / ngày · SL {x.sl_truoc != null ? tbN(x.sl_truoc, 1) : '—'} → {x.sl_sau != null ? tbN(x.sl_sau, 1) : '—'} cái</em>
    </div>
  );
  if (!ts.tatCa.length) return <Trong chu="Chưa có cửa hàng nào trong phạm vi chọn" />;
  // NEW - 3.195.0: CH chưa triển khai không vào trung bình — liệt kê riêng cuối thẻ
  const Chua = () => (ts.chua.length ? <div className="sch-chua"><b>{ts.chua.length} cửa hàng chưa triển khai</b> — chưa tính vào so sánh trước / sau:
    {ts.chua.map((r) => <button key={r.ma_ch} className="odn-chip xam" onClick={() => chonCh(r.ma_ch)}>{r.ten}{r.nhom ? ` · ${tenNhomSale(r.nhom)}` : ''}</button>)}</div> : null);
  if (!ts.ds.length) return <><Trong chu="Các cửa hàng đang chọn chưa triển khai, chưa có số trước / sau" /><Chua /></>;
  return (<>
    <div className="sch-ts">
      <The ten="Nhóm Sale cửa hàng" phu={`${ts.ds.length} cửa hàng đã triển khai${ts.chua.length ? ` · ${ts.chua.length} chưa triển khai (không tính)` : ''}`} x={ts.nhom} chinh />
      <The ten="Đối chứng — các cửa hàng còn lại" phu={`${fmt(ts.doiChung.so_ch)} cửa hàng / điểm bán không tham gia`} x={ts.doiChung} />
      <div className="sch-ts-the ket">
        <small>Hiệu quả riêng của chiến dịch</small><em>tăng trưởng nhóm sale trừ tăng trưởng đối chứng</em>
        <b className={ts.chenh == null ? '' : ts.chenh >= 0 ? 'tang' : 'giam'}>{ts.chenh == null ? '—' : (ts.chenh >= 0 ? '+' : '−') + Math.abs(ts.chenh).toLocaleString('vi', { maximumFractionDigits: 1 }) + ' điểm %'}</b>
        <em>Hàng sale sau triển khai: TB {ts.nhom.sale_sau == null ? '—' : tien(ts.nhom.sale_sau)} / CH / ngày ({ts.nhom.tb_sau ? pt(ts.nhom.sale_sau, ts.nhom.tb_sau) : '—'} doanh số)</em>
      </div>
    </div>
    <p className="sch-ghi">Trước = {ts.nT} ngày ngay trước ngày triển khai của từng cửa hàng · Sau = từ ngày triển khai đến {ngayVN(d.den)}{nMax ? (nMin === nMax ? ` (${nMax} ngày)` : ` (${nMin} – ${nMax} ngày tuỳ đợt)`) : ''} · so sánh theo trung bình / ngày nên kỳ dài ngắn khác nhau vẫn so được. Đối chứng lấy mốc ngày bắt đầu chiến dịch.</p>
    <div className="odn-bang-khung">
      <table className="odn-bang sch-bang">
        <thead><tr>{th('ten', 'Cửa hàng')}{th('kv', 'Khu vực')}{th('nhom', 'Nhóm', 'g')}{th('bat_dau', 'Triển khai', 'g')}
          {th('tb_dt_truoc', 'DS / ngày trước', 'g')}{th('tb_dt_sau', 'DS / ngày sau', 'g')}{th('tang', 'Tăng / giảm', 'g')}
          {th('tb_sl_truoc', 'SL / ngày trước', 'g')}{th('tb_sl_sau', 'SL / ngày sau', 'g')}
          {th('tb_dt_sale_sau', 'DS sale / ngày sau', 'g')}{th('tb_sl_sale_sau', 'SL sale / ngày sau', 'g')}</tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={r.ma_ch} onClick={() => chonCh(r.ma_ch)} title="Bấm để xem riêng cửa hàng này">
            <td><b>{r.ten}</b><small className="sch-phu">{r.ma_ch}</small></td><td>{r.kv}</td><td className="g"><ONhom x={r.nhom} /></td><td className="g">{ngayVN(r.bat_dau).slice(0, 5)}</td>
            <td className="g">{tien(r.tb_dt_truoc)}</td><td className="g"><b>{r.tb_dt_sau == null ? '—' : tien(r.tb_dt_sau)}</b></td>
            <td className="g">{r.tb_dt_sau == null ? '—' : <Lech moi={r.tb_dt_sau} cu={r.tb_dt_truoc} />}</td>
            <td className="g">{tbN(r.tb_sl_truoc, 1)}</td><td className="g">{r.tb_sl_sau == null ? '—' : tbN(r.tb_sl_sau, 1)}</td>
            <td className="g">{r.tb_dt_sale_sau == null ? '—' : tien(r.tb_dt_sale_sau)}</td>
            <td className="g">{r.tb_sl_sale_sau == null ? '—' : tbN(r.tb_sl_sale_sau, 1)}</td>
          </tr>))}</tbody>
        <tfoot><tr>
          <td colSpan={4}><b>Cả nhóm · TB / cửa hàng</b></td>
          <td className="g">{tien(ts.nhom.tb_truoc)}</td><td className="g"><b>{ts.nhom.tb_sau == null ? '—' : tien(ts.nhom.tb_sau)}</b></td>
          <td className="g">{ts.nhom.tb_sau == null ? '—' : <Lech moi={ts.nhom.tb_sau} cu={ts.nhom.tb_truoc} />}</td>
          <td className="g">{tbN(ts.nhom.sl_truoc, 1)}</td><td className="g">{ts.nhom.sl_sau == null ? '—' : tbN(ts.nhom.sl_sau, 1)}</td>
          <td className="g">{ts.nhom.sale_sau == null ? '—' : tien(ts.nhom.sale_sau)}</td><td />
        </tr></tfoot>
      </table>
    </div>
    <Chua />
  </>);
}

/* ===================== SẢN PHẨM SALE (ABCD) ===================== */
export function SanPham({ d }) {
  const n = d.so_ngay || 1;
  const [cap, setCap] = useState('ma');
  const [ng, setNg] = useState('');
  const [hang, setHang] = useState('');
  const [q, setQ] = useState('');
  const goc = useMemo(() => (cap === 'mau' ? theoMau(d.theo_sp) : d.theo_sp || []), [d, cap]);
  const loc = useMemo(() => {
    const k = q.trim().toUpperCase();
    return goc.filter((r) => (!ng || r.nganh === ng) && (!hang || r.hang === hang)
      && (!k || [r.mtc, r.barcode, r.ma_me].some((x) => String(x || '').toUpperCase().includes(k))))
      .map((r) => ({ ...r, tb: n0(r.sl) / n, het: ngayHet(r.ton_ch, r.sl, n), giam: giam(r.gia_goc, r.gia_sale) }));
  }, [goc, ng, hang, q, n]);
  const [rows, th] = useSap(loc, { k: 'dt', d: -1 });
  const [hien, chan] = useHienDan(rows, 200);
  const dem = (h) => goc.filter((r) => (!ng || r.nganh === ng) && r.hang === h).length;
  const T = loc.reduce((o, r) => ({ sl: o.sl + n0(r.sl), dt: o.dt + n0(r.dt), sl_truoc: o.sl_truoc + n0(r.sl_truoc), ton: o.ton + n0(r.ton_ch), kho: o.kho + n0(r.kho) }), { sl: 0, dt: 0, sl_truoc: 0, ton: 0, kho: 0 });
  return (<>
    <div className="odn-loc">
      <div className="tss-seg">
        <button className={cap === 'ma' ? 'on' : ''} onClick={() => setCap('ma')}>Mã chi tiết</button>
        <button className={cap === 'mau' ? 'on' : ''} onClick={() => setCap('mau')}>Theo mẫu</button>
      </div>
      <div className="tss-seg">
        {[['', 'Mọi ngành'], ['BH', 'Nón bảo hiểm'], ['NV', 'Nón vải']].map(([k, t]) => <button key={k || 'all'} className={ng === k ? 'on' : ''} onClick={() => setNg(k)}>{t}</button>)}
      </div>
      <label className="odn-tim"><IcSearch /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Mã, mẫu, barcode…" /></label>
    </div>
    <div className="tts-nhanh sch-loc-hang">
      <button className={!hang ? 'on' : ''} onClick={() => setHang('')}>Mọi hạng <i>{fmt(goc.filter((r) => !ng || r.nganh === ng).length)}</i></button>
      {['A', 'B', 'C', 'D'].map((h) => (
        <button key={h} className={hang === h ? 'on' : ''} onClick={() => setHang((x) => (x === h ? '' : h))} title={HANG[h].mo}>
          <Hang h={h} /> {HANG[h].mo} <i>{fmt(dem(h))}</i></button>))}
    </div>
    <div className="odn-bang-khung">
      <table className="odn-bang sch-bang">
        <thead><tr>{th('hang', 'Hạng', 'g')}<th className="g">Ảnh</th>{th('mtc', cap === 'mau' ? 'Mẫu' : 'Mã')}{th('nganh', 'Ngành', 'g')}
          {th('gia_sale', 'Giá gốc → sale', 'g')}{th('sl', 'SL bán', 'g')}{th('tb', 'TB / ngày', 'g')}{th('sl_truoc', 'So kỳ trước', 'g')}
          {th('dt', 'Doanh số', 'g')}{th('so_ch', 'Số CH bán', 'g')}{th('ton_ch', 'Tồn tại CH', 'g')}{th('het', 'Đủ bán (ngày)', 'g')}{th('kho', 'Kho tổng', 'g')}</tr></thead>
        <tbody>
          {!hien.length && <tr><td colSpan={13} className="odn-trong">Không có mã nào khớp bộ lọc</td></tr>}
          {hien.map((r) => (
            <tr key={r.barcode}>
              <td className="g"><Hang h={r.hang} /></td>
              <td className="g"><AnhSp url={r.hinh} ma={r.mtc} co={34} /></td>
              <td><b>{r.mtc}</b><small className="sch-phu">{cap === 'mau' ? `${r.so_ma} mã chi tiết` : r.barcode}</small></td>
              <td className="g">{r.nganh}</td>
              <td className="g"><s className="sch-goc">{fmt(r.gia_goc)}</s> <b>{fmt(r.gia_sale)}</b>{r.giam != null && <small className="sch-phu">−{r.giam}%</small>}</td>
              <td className="g"><b>{fmt(r.sl)}</b></td><td className="g">{tbN(r.sl, n)}</td>
              <td className="g">{r.sl || r.sl_truoc ? <Lech moi={r.sl} cu={r.sl_truoc} /> : '—'}</td>
              <td className="g">{r.dt ? tien(r.dt) : '—'}</td><td className="g">{r.so_ch || '—'}</td>
              <td className="g">{fmt(r.ton_ch)}{cap === 'ma' && r.so_ch_ton ? <small className="sch-phu">{r.so_ch_ton} CH</small> : null}</td>
              <td className="g">{r.het == null ? (r.ton_ch ? <span className="odn-chip vang">chưa bán</span> : '—') : <span className={'odn-chip ' + (r.het <= 7 ? 'do' : r.het <= 30 ? 'ok' : 'vang')}>{fmt(r.het)}</span>}</td>
              <td className="g">{fmt(r.kho)}</td>
            </tr>))}
        </tbody>
        <tfoot><tr>
          <td colSpan={5}><b>Tổng {fmt(loc.length)} {cap === 'mau' ? 'mẫu' : 'mã'}</b></td>
          <td className="g"><b>{fmt(T.sl)}</b></td><td className="g">{tbN(T.sl, n)}</td><td className="g"><Lech moi={T.sl} cu={T.sl_truoc} /></td>
          <td className="g"><b>{tien(T.dt)}</b></td><td /><td className="g">{fmt(T.ton)}</td><td className="g">{ngayHet(T.ton, T.sl, n) ?? '—'}</td><td className="g">{fmt(T.kho)}</td>
        </tr></tfoot>
      </table>
      {chan}
    </div>
    <p className="sch-ghi">Hạng A / B / C xếp theo doanh số hàng sale trong kỳ (A = nhóm mã tạo 70% doanh số). Hạng D = có hàng tại cửa hàng nhưng chưa bán được cái nào — nên xem lại trưng bày hoặc điều chuyển. "Đủ bán" = tồn tại cửa hàng ÷ số bán TB / ngày.</p>
  </>);
}

/* ===================== CỬA HÀNG ===================== */
export function CuaHang({ d, chonCh }) {
  const n = d.so_ngay || 1;
  const ds = useMemo(() => (d.theo_ch || []).map((c) => ({ ...c, tb_sl: n0(c.sl_sale) / n, tb: n0(c.dt) / n, ty: n0(c.dt) ? n0(c.dt_sale) / n0(c.dt) : 0, het: ngayHet(c.ton_sale, c.sl_sale, n) })), [d, n]);
  const [rows, th] = useSap(ds, { k: 'dt_sale', d: -1 });
  const T = ds.reduce((o, c) => ({ dt: o.dt + n0(c.dt), dt_truoc: o.dt_truoc + n0(c.dt_truoc), dt_sale: o.dt_sale + n0(c.dt_sale), sl_sale: o.sl_sale + n0(c.sl_sale), ton: o.ton + n0(c.ton_sale) }), { dt: 0, dt_truoc: 0, dt_sale: 0, sl_sale: 0, ton: 0 });
  if (!ds.length) return <Trong chu="Chưa có cửa hàng nào trong phạm vi chọn" />;
  return (
    <div className="odn-bang-khung">
      <table className="odn-bang sch-bang">
        <thead><tr>{th('ten', 'Cửa hàng')}{th('kv', 'Khu vực')}{th('nhom', 'Nhóm', 'g')}{th('bat_dau', 'Triển khai', 'g')}{th('dt', 'Doanh số', 'g')}{th('tb', 'TB / ngày', 'g')}{th('dt_truoc', 'So kỳ trước', 'g')}
          {th('dt_sale', 'DS hàng sale', 'g')}{th('ty', '% sale', 'g')}{th('sl_sale', 'SL sale', 'g')}{th('tb_sl', 'TB SL sale / ngày', 'g')}
          {th('so_ma_ban', 'Mã sale đã bán', 'g')}{th('ton_sale', 'Tồn sale', 'g')}{th('het', 'Đủ bán (ngày)', 'g')}</tr></thead>
        <tbody>{rows.map((c) => (
          <tr key={c.ma_ch} onClick={() => chonCh(c.ma_ch)} title="Bấm để xem riêng cửa hàng này">
            <td><b>{c.ten}</b><small className="sch-phu">{c.ma_ch}</small></td><td>{c.kv}</td><td className="g"><ONhom x={c.nhom} /></td><td className="g"><OTk bd={c.bat_dau} /></td>
            <td className="g"><b>{tien(c.dt)}</b></td><td className="g">{tien(c.tb)}</td><td className="g"><Lech moi={c.dt} cu={c.dt_truoc} /></td>
            <td className="g">{c.dt_sale ? tien(c.dt_sale) : <span className="odn-chip do">chưa bán</span>}</td><td className="g">{pt(c.dt_sale, c.dt)}</td>
            <td className="g">{fmt(c.sl_sale)}</td><td className="g">{tbN(c.sl_sale, n)}</td>
            <td className="g">{fmt(c.so_ma_ban)}</td><td className="g">{fmt(c.ton_sale)}<small className="sch-phu">{fmt(c.so_ma_ton)} mã</small></td>
            <td className="g">{c.het == null ? (c.ton_sale ? <span className="odn-chip vang">chưa bán</span> : '—') : fmt(c.het)}</td>
          </tr>))}</tbody>
        <tfoot><tr>
          <td colSpan={4}><b>Tổng {ds.length} cửa hàng</b>{ds.some((c) => !c.bat_dau) ? <small className="sch-phu">{ds.filter((c) => !c.bat_dau).length} chưa triển khai</small> : null}</td><td className="g"><b>{tien(T.dt)}</b></td><td className="g">{tbTien(T.dt, n)}</td>
          <td className="g"><Lech moi={T.dt} cu={T.dt_truoc} /></td><td className="g"><b>{tien(T.dt_sale)}</b></td><td className="g">{pt(T.dt_sale, T.dt)}</td>
          <td className="g">{fmt(T.sl_sale)}</td><td className="g">{tbN(T.sl_sale, n)}</td><td /><td className="g">{fmt(T.ton)}</td><td className="g">{ngayHet(T.ton, T.sl_sale, n) ?? '—'}</td>
        </tr></tfoot>
      </table>
    </div>
  );
}

/* ===================== THEO NGÀY ===================== */
export function TheoNgay({ d }) {
  const ds = d.theo_ngay || [];
  const n = ds.length || 1;
  const T = ds.reduce((o, r) => ({ dt: o.dt + n0(r.dt), sl: o.sl + n0(r.sl), dt_sale: o.dt_sale + n0(r.dt_sale), sl_sale: o.sl_sale + n0(r.sl_sale) }), { dt: 0, sl: 0, dt_sale: 0, sl_sale: 0 });
  const [rows, th] = useSap(ds, { k: 'ngay', d: 1 });
  return (<>
    <section className="sch-khung"><BieuDoNgay ds={ds} cao={220} /></section>
    <div className="odn-bang-khung">
      <table className="odn-bang sch-bang">
        <thead><tr>{th('ngay', 'Ngày')}{th('dt', 'Doanh số', 'g')}{th('sl', 'Số lượng', 'g')}{th('dt_sale', 'DS hàng sale', 'g')}{th('sl_sale', 'SL hàng sale', 'g')}<th className="g">% sale</th></tr></thead>
        <tbody>{rows.map((r) => (
          <tr key={r.ngay}><td><b>{ngayVN(r.ngay)}</b></td><td className="g">{tien(r.dt)}</td><td className="g">{fmt(r.sl)}</td>
            <td className="g">{tien(r.dt_sale)}</td><td className="g">{fmt(r.sl_sale)}</td><td className="g">{pt(r.dt_sale, r.dt)}</td></tr>))}</tbody>
        <tfoot>
          <tr><td><b>Tổng {ds.length} ngày</b></td><td className="g"><b>{tien(T.dt)}</b></td><td className="g">{fmt(T.sl)}</td><td className="g"><b>{tien(T.dt_sale)}</b></td><td className="g">{fmt(T.sl_sale)}</td><td className="g">{pt(T.dt_sale, T.dt)}</td></tr>
          <tr><td><b>Trung bình / ngày</b></td><td className="g">{tbTien(T.dt, n)}</td><td className="g">{tbN(T.sl, n)}</td><td className="g">{tbTien(T.dt_sale, n)}</td><td className="g">{tbN(T.sl_sale, n)}</td><td /></tr>
        </tfoot>
      </table>
    </div>
  </>);
}
