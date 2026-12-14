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
export const NHOM_SALE = { '1': ['Nhóm 1', 'DT TB dưới 60 triệu / tháng'], '2': ['Nhóm 2', 'DT TB 60 – 100 triệu / tháng'] };
export const tenNhomSale = (x) => NHOM_SALE[x]?.[0] || 'Chưa phân nhóm';
export const tenDot = (bd) => (bd ? 'Đợt ' + ngayVN(bd).slice(0, 5) : 'Chưa triển khai');
// Số ngày bán hết tồn theo nhịp bán TB / ngày của kỳ
export const ngayHet = (ton, sl, n) => { const v = n0(sl) / Math.max(1, n || 1); return n0(ton) > 0 && v > 0 ? Math.round(n0(ton) / v) : null; };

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
