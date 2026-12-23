// NEW - 3.186.0: SALE CỬA HÀNG — hằng số, định dạng, khu vực, biểu đồ theo ngày, điểm chính (dùng chung màn + file PDF)
import { fmt, tien, tbN, tbTien, tyLe, ngayVN, ngayNgan } from '../../lib/bao-cao/hangSo.js';

export { fmt, tien, tbN, tbTien, tyLe, ngayVN, ngayNgan };
export const MAU_SALE = '#D9822B';       // cam — hàng sale chiến dịch
export const MAU_KHAC = '#3FB6A8';       // teal — hàng thường
export const HANG = {
  A: { ten: 'A', mo: 'Nhóm mã tạo 70% doanh số hàng sale', cls: 'a' },
  B: { ten: 'B', mo: '20% doanh số kế tiếp', cls: 'b' },
  C: { ten: 'C', mo: '10% doanh số còn lại', cls: 'c' },
  D: { ten: 'D', mo: 'Có hàng tại cửa hàng mà chưa bán trong kỳ', cls: 'd' },
};
export const TT_CD = { dang_chay: ['Đang chạy', 'ok'], tam_dung: ['Tạm dừng', 'vang'], ket_thuc: ['Đã kết thúc', 'xam'] };
export const n0 = (v) => Number(v) || 0;
export const pt = (a, b) => (n0(b) > 0 ? ((n0(a) / n0(b)) * 100).toLocaleString('vi', { maximumFractionDigits: 1 }) + '%' : '—');
export const ptLech = (moi, cu) => { const v = tyLe(n0(moi), n0(cu)); return v == null ? 'mới' : (v > 0 ? '+' : v < 0 ? '−' : '±') + Math.abs(v).toLocaleString('vi', { maximumFractionDigits: 1 }) + '%'; };
export const giam = (goc, sale) => (n0(goc) > 0 && n0(sale) > 0 ? Math.round((1 - n0(sale) / n0(goc)) * 100) : null);
// NEW - 3.195.0 (SQL 334): nhóm sale theo danh sách giấy 14/12 + đợt triển khai = ngày triển khai thật của từng CH (trống = chưa triển khai)
// NEW - 3.220.0 (SQL 364): tên nhóm lưu trên máy chủ (sale_ch.nhom_ds), đổi tên / thêm nhóm ở Quản lý › Chiến dịch.
//   NHOM_SALE là bảng tra dùng chung (mã nhóm → [tên, mô tả]); napNhomSale() ghi đè theo máy chủ mỗi lần tải chiến dịch.
export const NHOM_SALE = { '1': ['Nhóm 1', 'DT TB dưới 60 triệu / tháng'], '2': ['Nhóm 2', 'DT TB 60 – 100 triệu / tháng'], '3': ['Nhóm 3', ''] };
export function napNhomSale(ds) {
  if (!Array.isArray(ds) || !ds.length) return;
  Object.keys(NHOM_SALE).forEach((k) => { delete NHOM_SALE[k]; });
  ds.forEach((g) => { if (g?.ma) NHOM_SALE[String(g.ma)] = [g.ten || 'Nhóm ' + g.ma, g.mo_ta || '']; });
}
export const tenNhomSale = (x) => NHOM_SALE[x]?.[0] || (x ? 'Nhóm ' + x : 'Chưa phân nhóm');
export const tenDot = (bd) => (bd ? 'Đợt ' + ngayVN(bd).slice(0, 5) : 'Chưa triển khai');
// Số ngày bán hết tồn theo nhịp bán TB / ngày của kỳ
export const ngayHet = (ton, sl, n) => { const v = n0(sl) / Math.max(1, n || 1); return n0(ton) > 0 && v > 0 ? Math.round(n0(ton) / v) : null; };

// NEW - 3.211.0: BÁO CÁO DOANH THU — dùng chung màn (BaoCaoDt) + file PDF / Excel
// gộp số từng cửa hàng: theo_ch (doanh thu, hàng sale, kỳ trước) + ch_xb (đơn, ngành, tồn, hết / sắp hết — SQL 348)
export function gopCuaHang(d) {
  const xb = Object.fromEntries((d?.ch_xb?.ds || []).map((x) => [x.ma, x]));
  return (d?.theo_ch || []).map((c) => {
    const x = xb[c.ma_ch] || {};
    return { ma: c.ma_ch, ten: c.ten, kv: c.kv || '', nhom: c.nhom, bat_dau: c.bat_dau,
      dt: n0(c.dt), sl: n0(c.sl), dt0: n0(c.dt_truoc), sl0: n0(c.sl_truoc),
      dt_sale: n0(c.dt_sale), sl_sale: n0(c.sl_sale), ton_sale: n0(c.ton_sale),
      don: n0(x.don), dt_bh: n0(x.dt_bh), dt_nv: n0(x.dt_nv), dt_pk: n0(x.dt_pk),
      ton: n0(x.ton), sl30: n0(x.sl30), dut: n0(x.dut), sap: n0(x.sap), khong: n0(x.khong), ton_khong: n0(x.ton_khong) };
  });
}
// doanh thu từng cửa hàng × từng ngày: { ngay: ['YYYY-MM-DD'…], theo: { ma_ch: { ngay: dt } } }
export function doanhThuNgay(d) {
  const ngay = [];
  if (d?.tu && d?.den) for (let x = new Date(d.tu + 'T00:00:00'); ; x.setDate(x.getDate() + 1)) {
    const s = `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
    if (s > d.den) break; ngay.push(s);
  }
  const theo = {};
  (d?.ch_ngay || []).forEach(([ma, ng, , dt]) => { (theo[ma] ||= {})[String(ng).slice(0, 10)] = n0(dt); });
  return { ngay, theo };
}
// cột theo ngày, hoặc gộp tuần (thứ 2 → chủ nhật, cắt theo kỳ): [{ k, tu, den, ds:[ngày], t1, t2, cuoiTuan }]
const THU_NGAN = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const ddmmN = (s) => (s ? s.slice(8, 10) + '/' + s.slice(5, 7) : '');
export function cotKy(ngay, kieu) {
  const thu = (s) => new Date(s + 'T00:00:00').getDay();
  if (kieu !== 'tuan') return ngay.map((s) => ({ k: s, tu: s, den: s, ds: [s], t1: THU_NGAN[thu(s)], t2: ddmmN(s), cuoiTuan: [0, 6].includes(thu(s)) }));
  const c = [];
  ngay.forEach((s) => {
    if (!c.length || thu(s) === 1) c.push({ k: s, tu: s, den: s, ds: [] });
    const o = c[c.length - 1]; o.ds.push(s); o.den = s;
  });
  return c.map((o) => ({ ...o, t1: 'Tuần', t2: o.tu.slice(5, 7) === o.den.slice(5, 7) ? `${o.tu.slice(8, 10)}–${ddmmN(o.den)}` : `${ddmmN(o.tu)}–${ddmmN(o.den)}` }));
}
// số trong ô bảng ngày: đơn vị TRIỆU (12 · 7,7 · 0,85)
export const trieu = (v) => {
  const t = Number(v || 0) / 1e6;
  return t.toLocaleString('vi-VN', { maximumFractionDigits: Math.abs(t) >= 10 ? 0 : Math.abs(t) >= 1 ? 1 : 2 });
};

// Trước / sau triển khai: TB / ngày của từng CH và của cả nhóm
export function tinhTruocSau(d) {
  const nT = d?.n_truoc || 30;
  // NEW - 3.195.0: chỉ CH ĐÃ triển khai mới vào so sánh trước / sau của nhóm; CH chưa triển khai đứng riêng cuối bảng
  const tatCa = (d?.truoc_sau || []).map((r) => {
    const ns = Math.max(0, n0(r.n_sau));
    return { ...r, tb_dt_truoc: n0(r.dt_truoc) / nT, tb_dt_sau: ns ? n0(r.dt_sau) / ns : null, tb_sl_truoc: n0(r.sl_truoc) / nT,
      tb_sl_sau: ns ? n0(r.sl_sau) / ns : null, tb_dt_sale_sau: ns ? n0(r.dt_sale_sau) / ns : null, tb_sl_sale_sau: ns ? n0(r.sl_sale_sau) / ns : null,
      tb_dt_sale_truoc: n0(r.dt_sale_truoc) / nT,
      tang: ns ? tyLe(n0(r.dt_sau) / ns, n0(r.dt_truoc) / nT) : null, chua: !r.bat_dau };
  });
  const ds = tatCa.filter((r) => !r.chua), chua = tatCa.filter((r) => r.chua);
  const soCh = ds.length || 1;
  const nSau = ds.reduce((s, r) => s + Math.max(0, n0(r.n_sau)), 0);
  const nhom = {
    tb_truoc: ds.reduce((s, r) => s + n0(r.dt_truoc), 0) / (nT * soCh),
    tb_sau: nSau ? ds.reduce((s, r) => s + n0(r.dt_sau), 0) / nSau : null,
    sl_truoc: ds.reduce((s, r) => s + n0(r.sl_truoc), 0) / (nT * soCh),
    sl_sau: nSau ? ds.reduce((s, r) => s + n0(r.sl_sau), 0) / nSau : null,
    sale_sau: nSau ? ds.reduce((s, r) => s + n0(r.dt_sale_sau), 0) / nSau : null,
    sale_truoc: ds.reduce((s, r) => s + n0(r.dt_sale_truoc), 0) / (nT * soCh),
  };
  const dc = d?.doi_chung || {};
  const dcSoCh = Math.max(1, n0(dc.so_ch));
  const doiChung = {
    so_ch: n0(dc.so_ch),
    tb_truoc: n0(dc.dt_truoc) / (Math.max(1, n0(dc.n_truoc)) * dcSoCh),
    tb_sau: n0(dc.n_sau) ? n0(dc.dt_sau) / (n0(dc.n_sau) * dcSoCh) : null,
    sl_truoc: n0(dc.sl_truoc) / (Math.max(1, n0(dc.n_truoc)) * dcSoCh),
    sl_sau: n0(dc.n_sau) ? n0(dc.sl_sau) / (n0(dc.n_sau) * dcSoCh) : null,
  };
  nhom.tang = nhom.tb_sau == null ? null : tyLe(nhom.tb_sau, nhom.tb_truoc);
  doiChung.tang = doiChung.tb_sau == null ? null : tyLe(doiChung.tb_sau, doiChung.tb_truoc);
  const chenh = nhom.tang != null && doiChung.tang != null ? nhom.tang - doiChung.tang : null;
  return { ds, chua, tatCa, nhom, doiChung, chenh, nT };
}

// Gộp theo khu vực từ bảng cửa hàng
export function theoKhuVuc(theoCh) {
  const m = new Map();
  for (const c of theoCh || []) {
    const k = c.kv || 'Khác';
    const x = m.get(k) || { kv: k, so_ch: 0, dt: 0, sl: 0, dt_sale: 0, sl_sale: 0, dt_truoc: 0, ton_sale: 0, ch_chua_ban: 0 };
    x.so_ch += 1; x.dt += n0(c.dt); x.sl += n0(c.sl); x.dt_sale += n0(c.dt_sale); x.sl_sale += n0(c.sl_sale);
    x.dt_truoc += n0(c.dt_truoc); x.ton_sale += n0(c.ton_sale); if (!n0(c.sl_sale)) x.ch_chua_ban += 1;
    m.set(k, x);
  }
  return [...m.values()].sort((a, b) => b.dt - a.dt);
}

// Gộp mã chi tiết → mẫu (mã mẹ)
export function theoMau(ds) {
  const m = new Map();
  for (const r of ds || []) {
    const k = r.ma_me || r.mtc;
    const x = m.get(k) || { barcode: k, mtc: k, ma_me: k, nganh: r.nganh, gia_goc: r.gia_goc, gia_sale: r.gia_sale, hinh: r.hinh,
      sl: 0, dt: 0, sl_truoc: 0, ton_ch: 0, kho: 0, so_ma: 0, so_ch: 0 };
    x.sl += n0(r.sl); x.dt += n0(r.dt); x.sl_truoc += n0(r.sl_truoc); x.ton_ch += n0(r.ton_ch); x.kho += n0(r.kho);
    x.so_ma += 1; x.so_ch = Math.max(x.so_ch, n0(r.so_ch)); if (!x.hinh && r.hinh) x.hinh = r.hinh;
    m.set(k, x);
  }
  const ds2 = [...m.values()].sort((a, b) => b.dt - a.dt || b.sl - a.sl);
  const tong = ds2.reduce((s, r) => s + r.dt, 0);
  let cong = 0;
  for (const r of ds2) {
    r.hang = r.sl > 0 ? (cong < 0.7 * tong ? 'A' : cong < 0.9 * tong ? 'B' : 'C') : r.ton_ch > 0 ? 'D' : '';
    cong += r.dt;
  }
  return ds2;
}

// Các câu "Điểm chính" tự rút từ số liệu (dùng cho màn + PDF)
export function diemChinh(d) {
  if (!d) return [];
  const tq = d.tq || {}, tq0 = d.tq0 || {}, n = d.so_ngay || 1;
  const cau = [];
  cau.push(`Doanh số ${tien(tq.dt)} — TB ${tbTien(tq.dt, n)} / ngày, ${ptLech(tq.dt, tq0.dt)} so với ${n} ngày liền trước.`);
  if (n0(tq.sl_sale)) cau.push(`Hàng sale bán ${fmt(tq.sl_sale)} cái (TB ${tbN(tq.sl_sale, n)} cái / ngày), đạt ${tien(tq.dt_sale)} — chiếm ${pt(tq.dt_sale, tq.dt)} doanh số.`);
  else cau.push('Chưa bán được cái hàng sale nào trong kỳ.');
  const ts = tinhTruocSau(d);
  if (ts.nhom.tang != null) {
    let c = `Từ ngày triển khai, TB doanh số / cửa hàng / ngày ${ptLech(ts.nhom.tb_sau, ts.nhom.tb_truoc)} (từ ${tien(ts.nhom.tb_truoc)} ${ts.nhom.tb_sau >= ts.nhom.tb_truoc ? 'lên' : 'xuống'} ${tien(ts.nhom.tb_sau)}) so với ${ts.nT} ngày trước`;
    if (ts.doiChung.tang != null) c += `; ${fmt(ts.doiChung.so_ch)} cửa hàng còn lại ${ptLech(ts.doiChung.tb_sau, ts.doiChung.tb_truoc)} — chênh ${ts.chenh >= 0 ? '+' : '−'}${Math.abs(ts.chenh).toLocaleString('vi', { maximumFractionDigits: 1 })} điểm %.`;
    cau.push(c);
  }
  const kv = theoKhuVuc(d.theo_ch).filter((k) => k.sl_sale > 0).sort((a, b) => b.dt_sale / b.so_ch - a.dt_sale / a.so_ch);
  if (kv.length > 1) cau.push(`Khu vực bán hàng sale tốt nhất: ${kv[0].kv} (TB ${tbTien(kv[0].dt_sale / kv[0].so_ch, n)} / cửa hàng / ngày); thấp nhất: ${kv[kv.length - 1].kv}.`);
  const top = (d.theo_sp || []).filter((r) => r.sl > 0).slice(0, 3);
  if (top.length) cau.push(`Bán chạy nhất: ${top.map((r) => `${r.mtc} (${fmt(r.sl)} cái)`).join(', ')}.`);
  const dD = (d.theo_sp || []).filter((r) => r.hang === 'D');
  if (dD.length) cau.push(`${fmt(dD.length)} mã sale có hàng tại cửa hàng (${fmt(dD.reduce((s, r) => s + n0(r.ton_ch), 0))} cái) nhưng chưa bán được cái nào trong kỳ.`);
  const chuaBan = (d.theo_ch || []).filter((c) => !n0(c.sl_sale));
  if (chuaBan.length) cau.push(`${fmt(chuaBan.length)} cửa hàng chưa bán được cái hàng sale nào: ${chuaBan.slice(0, 6).map((c) => c.ten).join(', ')}${chuaBan.length > 6 ? '…' : ''}.`);
  return cau;
}

// Biểu đồ cột chồng theo ngày: hàng sale (cam) + hàng thường (teal), kèm đường TB / ngày
export function BieuDoNgay({ ds, cao = 190 }) {
  const n = ds.length;
  if (!n) return <div className="odn-trong">Chưa có số bán</div>;
  const max = Math.max(1, ...ds.map((r) => n0(r.dt)));
  const tb = ds.reduce((s, r) => s + n0(r.dt), 0) / n;
  const buoc = n > 40 ? 7 : n > 20 ? 3 : 1;
  return (
    <div className="sch-bd">
      <div className="sch-bd-vung" style={{ height: cao }}>
        <div className="sch-bd-tb" style={{ bottom: (tb / max) * (cao - 18) }}><span>TB {tien(tb)} / ngày</span></div>
        {ds.map((r, i) => {
          const hS = (n0(r.dt_sale) / max) * (cao - 18), hK = ((n0(r.dt) - n0(r.dt_sale)) / max) * (cao - 18);
          return (
            <div key={r.ngay} className="sch-bd-cot" title={`${ngayVN(r.ngay)}\nDoanh số ${fmt(r.dt)} · ${fmt(r.sl)} cái\nHàng sale ${fmt(r.dt_sale)} · ${fmt(r.sl_sale)} cái`}>
              <div className="sch-bd-chong">
                <i style={{ height: Math.max(0, hK), background: MAU_KHAC }} />
                <i style={{ height: Math.max(0, hS), background: MAU_SALE }} />
              </div>
              <small className={i % buoc === 0 || i === n - 1 ? '' : 'an'}>{ngayNgan(r.ngay)}</small>
            </div>
          );
        })}
      </div>
      <div className="sch-bd-chu">
        <span><i style={{ background: MAU_SALE }} />Hàng sale chiến dịch</span>
        <span><i style={{ background: MAU_KHAC }} />Hàng thường</span>
        <span><i className="gach" />Trung bình / ngày</span>
      </div>
    </div>
  );
}

// =====================================================================================================
// NEW - 3.227.0 · 3.228.0: SỐ LƯỢNG THEO NGÀNH — tách sẵn 2 tầng: Nón bảo hiểm / Nón vải (+ Phụ kiện) × Hàng chính / Hàng sale.
//   3.228.0: làm lại dạng THẺ (bỏ bảng có dòng Tổng nền xanh đậm): mỗi ngành 1 thẻ — số tổng lớn + TB, thanh tỷ lệ sale (hồng) / chính (xanh),
//   2 dòng Hàng sale · Hàng chính (số + % + TB). Thẻ "Tổng cộng" cuối = tổng số lượng bán (khớp ô Số lượng / Sản phẩm).
//   Hàng chính = tổng ngành − hàng sale ngành. Dùng chung màn Sale cửa hàng › Doanh thu và Chi tiết cửa hàng.
// =====================================================================================================
// NEW - 3.232.0 (anh Hân 22/12): BỎ thẻ Phụ kiện — Tổng cộng = Nón bảo hiểm + Nón vải (không cộng phụ kiện) ở mọi nơi
export function BangNganhSl({ bh, bhS, nv, nvS, n, tbTen = '/ ngày', phu, cho }) {
  const the = [
    { ten: 'Nón bảo hiểm', t: n0(bh), s: n0(bhS) },
    { ten: 'Nón vải', t: n0(nv), s: n0(nvS) },
    { ten: 'Tổng cộng', t: n0(bh) + n0(nv), s: n0(bhS) + n0(nvS), tong: true },
  ];
  const tb = (v) => (cho ? '…' : n0(n) > 0 ? tbN(v, n) : '—');
  return (
    <section className="nsl" aria-label="Số lượng bán theo ngành">
      <div className="nsl-dau">
        <b>Số lượng bán theo ngành</b><span>{phu || 'đơn vị: cái'} · TB {tbTen}</span>
        <span className="nsl-chu"><i className="s" />Hàng sale<i className="c" />Hàng chính</span>
      </div>
      <div className="nsl-luoi">
        {the.map((x) => {
          const c = x.t - x.s;
          const pS = x.t > 0 ? Math.max(0, Math.min(100, (x.s / x.t) * 100)) : 0;
          return (
            <div key={x.ten} className={'nsl-the' + (x.tong ? ' tong' : '')}>
              <div className="nsl-ten">{x.ten}</div>
              <div className="nsl-so"><b>{cho ? '…' : fmt(x.t)}</b><span>cái</span></div>
              <div className="nsl-tb">TB {tb(x.t)} {tbTen}</div>
              <div className="nsl-thanh" title={`Hàng sale ${fmt(x.s)} · hàng chính ${fmt(c)}`}>
                {x.t > 0 && <><i style={{ width: pS + '%' }} /><em style={{ width: 100 - pS + '%' }} /></>}
              </div>
              <dl className="nsl-tach">
                <div className="s"><dt><i />Hàng sale</dt><dd><b>{cho ? '…' : fmt(x.s)}</b><small>{x.t ? pt(x.s, x.t) : '—'} · TB {tb(x.s)}</small></dd></div>
                <div className="c"><dt><i />Hàng chính</dt><dd><b>{cho ? '…' : fmt(c)}</b><small>{x.t ? pt(c, x.t) : '—'} · TB {tb(c)}</small></dd></div>
              </dl>
            </div>);
        })}
      </div>
    </section>);
}

// NEW - 3.237.0: TỔNG QUAN THEO KHU VỰC — gộp các cửa hàng có ngày bán sale trong kỳ (cửa hàng + điểm bán tính chung)
export const tenKv = (k) => String(k || 'Chưa có khu vực').replace(/^Khu vực\s+/i, '');
const KV_KHOA = ['n', 'dt', 'dt0', 'dt_hs', 'don', 'sl', 'sl_bh', 'sl_bh_hs', 'sl_nv', 'sl_nv_hs'];
export function gopKv(ds) {
  const m = new Map();
  (ds || []).forEach((x) => {
    if (!(Number(x.n) > 0)) return;
    const k = x.kv || '';
    let g = m.get(k);
    if (!g) { g = { kv: k, so: 0, tang: 0, giam: 0 }; KV_KHOA.forEach((t) => { g[t] = 0; }); m.set(k, g); }
    g.so += 1; KV_KHOA.forEach((t) => { g[t] += Number(x[t]) || 0; });
    const d0 = Number(x.dt0) || 0; const d1 = Number(x.dt) || 0;
    if (d0 > 0 && d1 > d0) g.tang += 1; else if (d0 > 0 && d1 < d0) g.giam += 1;
  });
  return [...m.values()].sort((a, b) => b.dt - a.dt);
}
