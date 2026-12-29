// NEW - 3.266.0: TỶ TRỌNG HÀNG BÁN dùng chung cho mọi báo cáo hàng hóa (SQL 478) — theo ngành hàng cấp 3, theo giá bán, theo size; tách chính / sale
//   Mỗi khối là một bảng cho Mũ bảo hiểm và một bảng cho Nón vải, cùng cột: số lượng, doanh thu, tồn và phần trăm của từng loại. Bấm tiêu đề để sắp xếp.
//   Giá bán = giá trên tem (hàng sale: giá sale, hàng chính: giá niêm yết). TB 1 sản phẩm = tiền thật thu ÷ số lượng, nên thấp hơn giá tem khi có khuyến mãi, hàng tặng.
import { useState } from 'react';
import { n0, fmt, MAU } from './chung.js';
import { TEN, ngh, tenSo } from './ten.js';
import { useSx, DauSx } from '../pthcm/bd/Bang.jsx';
import { useBangXem, NutBang } from './BangXem.jsx';
import './tyTrong.css';

const pt = (a, b) => (n0(b) ? (n0(a) / n0(b)) * 100 : null);
const ptChu = (v, le = 1) => (v == null || !isFinite(v) ? '—' : fmt(v, le) + '%');
const lech = (moi, cu) => (n0(cu) > 0 ? (n0(moi) / n0(cu) - 1) * 100 : null);
const lop = (v) => (v == null ? 'khong' : v > 0.5 ? 'len' : v < -0.5 ? 'xuong' : 'bang');
const lechChu = (v) => (v == null ? '—' : (v > 0 ? '+' : v < 0 ? '−' : '±') + fmt(Math.abs(v), Math.abs(v) < 10 ? 1 : 0) + '%');
const cong = (ds, k) => ds.reduce((s, r) => s + n0(r[k]), 0);
export const NG_TEN = { BH: TEN.bh, NV: TEN.nv, PK: TEN.pk, TAT: 'Tất cả hàng' };

/* ---------- bốn nhóm: mũ bảo hiểm chính, sale · nón vải chính, sale ---------- */
export const BON = [['BH', 'C', TEN.bhc, MAU.bhC], ['BH', 'S', TEN.bhs, MAU.bhS], ['NV', 'C', TEN.nvc, MAU.nvC], ['NV', 'S', TEN.nvs, MAU.nvS]];
// các dòng nhỏ trong ô số: chấm màu · tên · số · phần trăm. so(r) = số ghi ra, v(r) = giá trị để tính phần trăm (bỏ trống thì không ghi phần trăm)
export function BonDong({ cc, so, v }) {
  const ds = BON.map(([g, c, ten, mau]) => ({ ten, mau, r: (cc || []).find((x) => x.ng === g && x.cs === c) })).filter((x) => x.r);
  const tong = v ? ds.reduce((s, x) => s + n0(v(x.r)), 0) : 0;
  return <span className="tyt-bon">{ds.map((x) => <span key={x.ten}><i style={{ background: x.mau }} />{x.ten}<b>{so(x.r)}</b>{v && <em>{ptChu(pt(v(x.r), tong))}</em>}</span>)}</span>;
}

/* ---------- một khối tỷ trọng ---------- */
const TOI = 12;   // quá số dòng này thì gộp phần còn lại, bấm để xem đủ
export default function TyTrong({ id, tieu, moTa, dau, nhom, n = 1, coTon = true, coSo = false, tenSs = '', sxDau = 'sl', sxTang = false, bam = null, dangChon = [], ghi = null, an = [], toi = TOI, lopKhung = 'sc5-khung' }) {
  const [sx, doi] = useSx(sxDau, sxTang), [du, setDu] = useState({});
  const mot = n === 1, bx = useBangXem(id, tieu, { an });
  const hien = nhom.filter((x) => x.ds.length), gia = nhom.some((x) => x.ds.some((r) => r.nhan));
  return (
    <section className={lopKhung + ' tyt'}>
      <div className="sc5-khung-dau"><h2>{tieu} {moTa && <small>{moTa}</small>}</h2><NutBang b={bx} /></div>
      {!hien.length && <div className="sc5-trong">Không có số liệu khớp bộ lọc.</div>}
      <div ref={bx.ref} className="tyt-ds">
        {hien.map(({ g, ds }) => {
          const T = { sl: cong(ds, 'sl'), dt: cong(ds, 'dt'), ton: cong(ds, 'ton'), sl0: cong(ds, 'sl0') };
          const lay = (r) => ({ ten: r.ten, xep: r.xep ?? r.ten, sl: n0(r.sl), dt: n0(r.dt), ton: n0(r.ton), tb: n0(r.sl) ? r.dt / r.sl : null, lech: pt(r.ton, T.ton) - pt(r.sl, T.sl), so: lech(r.sl, r.sl0), sale: pt(r.dt_s, r.dt) }[sx.k]);
          const xep = [...ds].sort((a, b) => { const u = lay(a), v = lay(b); if (typeof u === 'string' || typeof v === 'string') return (sx.tang ? 1 : -1) * String(u ?? '').localeCompare(String(v ?? ''), 'vi'); const p = u == null || !isFinite(u) ? -Infinity : u, q = v == null || !isFinite(v) ? -Infinity : v; return sx.tang ? p - q : q - p; });
          // dòng ít bán nhất gộp vào "Còn lại" — chọn theo số lượng rồi tồn, không theo cột đang sắp xếp
          const chinh = new Set([...ds].sort((a, b) => n0(b.sl) - n0(a.sl) || n0(b.ton) - n0(a.ton)).slice(0, toi).map((r) => r.k));
          const gon = !du[g] && ds.length > toi + 1, thay = gon ? xep.filter((r) => chinh.has(r.k)) : xep, an2 = gon ? xep.filter((r) => !chinh.has(r.k)) : [];
          const con = { sl: cong(an2, 'sl'), dt: cong(an2, 'dt'), ton: cong(an2, 'ton'), sl0: cong(an2, 'sl0'), dt_s: cong(an2, 'dt_s') };
          const lon = Math.abs(T.dt) >= 1e10;   // số của toàn hệ thống dài hơn nên cột rộng hơn
          const coSale = ds.some((r) => r.dt_s != null), max = Math.max(1, ...ds.map((r) => n0(r.sl)));
          const o = (r, tong) => { const a = pt(r.sl, T.sl), b = pt(r.ton, T.ton), l = a == null || b == null ? null : b - a; return <>
            <td className="so dam">{fmt(r.sl)}{!mot && n0(r.sl) !== 0 && <small className="tyt-nho">{fmt(n0(r.sl) / n, n0(r.sl) / n < 10 ? 1 : 0)}/ngày</small>}</td>
            <td className="so tyt-pt">{tong ? '100%' : ptChu(a)}{!tong && <span className="tyt-vach" aria-hidden="true"><i style={{ width: (Math.max(0, n0(r.sl)) / max) * 100 + '%', background: r.mau || '#1E5F63' }} /></span>}</td>
            <td className="so gia">{ngh(r.dt)}{!mot && n0(r.dt) !== 0 && <small className="tyt-nho">{ngh(n0(r.dt) / n)}/ngày</small>}</td>
            <td className="so">{tong ? '100%' : ptChu(pt(r.dt, T.dt))}</td>
            <td className="so gia">{n0(r.sl) > 0 ? ngh(r.dt / r.sl) : '—'}</td>
            {coSale && <td className="so">{n0(r.dt) ? ptChu(pt(r.dt_s, r.dt), 0) : '—'}</td>}
            {coSo && <td className="so"><span className={'sc5-doi nho ' + lop(lech(r.sl, r.sl0))}>{lechChu(lech(r.sl, r.sl0))}</span></td>}
            {coTon && <><td className="so">{fmt(r.ton)}</td><td className="so">{tong ? '100%' : ptChu(b)}</td>
              <td className={'so' + (tong || l == null ? ' mo' : l > 5 ? ' do' : l < -5 ? ' xanh' : '')}>{tong || l == null ? '' : (l >= 0.05 ? '+' : l <= -0.05 ? '−' : '') + fmt(Math.abs(l), 1)}</td></>}
          </>; };
          return (
            <div key={g} className="sc5-bang-o keo">
              <table className={'sc5-bang tyt-bang' + (lon ? ' lon' : '')} style={{ minWidth: (gia ? 130 : 170) + 57 * (6 + (coSale ? 1 : 0) + (coSo ? 1 : 0) + (coTon ? 3 : 0)) }}>
                <colgroup><col className={gia ? 'c-gia' : 'c-ten'} /><col className="c-sl" /><col className="c-v" /><col className="c-tien" /><col className="c-v" /><col className="c-v" />{coSale && <col className="c-v" />}{coSo && <col className="c-ss" />}{coTon && <><col className="c-ton" /><col className="c-v" /><col className="c-v" /></>}</colgroup>
                <thead><tr><DauSx k="xep" sx={sx} doi={doi} cls="trai" tang>{g === 'TAT' ? dau[0].toUpperCase() + dau.slice(1) : `${NG_TEN[g]} · ${dau}`}</DauSx>
                  <DauSx k="sl" sx={sx} doi={doi}>{TEN.sl}</DauSx><DauSx k="sl" sx={{}} doi={doi}>% số lượng</DauSx><DauSx k="dt" sx={sx} doi={doi}>{TEN.dt}</DauSx><DauSx k="dt" sx={{}} doi={doi}>% doanh thu</DauSx>
                  <DauSx k="tb" sx={sx} doi={doi}>{TEN.gsp}</DauSx>{coSale && <DauSx k="sale" sx={sx} doi={doi}>{TEN.psale}</DauSx>}
                  {coSo && <DauSx k="so" sx={sx} doi={doi}>{tenSs || tenSo(n)}</DauSx>}
                  {coTon && <><DauSx k="ton" sx={sx} doi={doi}>Tồn</DauSx><DauSx k="ton" sx={{}} doi={doi}>% tồn</DauSx><DauSx k="lech" sx={sx} doi={doi}>Lệch (điểm)</DauSx></>}</tr></thead>
                <tbody>
                  <tr className="tong khong-bam"><td className="trai">{g === 'TAT' ? 'Tổng' : `Tổng ${NG_TEN[g].toLowerCase()}`}</td>{o({ ...T, dt_s: coSale ? cong(ds, 'dt_s') : null }, true)}</tr>
                  {thay.map((r) => { const on = dangChon.includes(r.k); return (
                    <tr key={r.k} className={(bam ? '' : 'khong-bam') + (on ? ' tyt-on' : '') + (n0(r.sl) ? '' : ' tyt-mo')} onClick={bam ? () => bam(r.k) : undefined} title={bam ? (on ? 'Bấm để bỏ lọc' : 'Bấm để lọc cả trang theo dòng này') : undefined}>
                      <td className="trai ten">{r.hex && <i className="tyt-mau" style={{ background: r.hex }} />}<b>{r.ten}</b>{r.nhan && <span className={'tyt-nhan ' + (r.nhan === 'sale' ? 'sale' : '')}>{r.nhan}</span>}</td>{o(r)}</tr>); })}
                  {gon && <tr className="khong-bam bcch-con-lai"><td className="trai ten"><b>Còn lại</b> <button type="button" className="tyt-du bx-bo" onClick={() => setDu({ ...du, [g]: true })}>xem đủ {fmt(ds.length)} dòng</button></td>{o(con)}</tr>}
                </tbody>
              </table>
            </div>);
        })}
      </div>
      {ghi && <p className="sc5-ghi">{ghi}</p>}
    </section>
  );
}

/* ---------- dựng số liệu cho từng khối ---------- */
const theoNg = (ds, f) => ['BH', 'NV', 'PK'].map((g) => ({ g, ds: (ds || []).filter((r) => r.ng === g).map(f) }));
export const nhomN3 = (ds) => theoNg(ds, (r) => ({ ...r, k: r.n3, ten: r.n3 }));
export const nhomGia = (ds) => theoNg(ds, (r) => ({ ...r, k: r.gia + r.cs, xep: n0(r.gia) * 10 + (r.cs === 'S' ? 1 : 0), ten: n0(r.gia) ? ngh(r.gia) : 'Chưa có giá', nhan: r.cs === 'S' ? 'sale' : 'chính', mau: r.cs === 'S' ? (r.ng === 'NV' ? MAU.nvS : MAU.bhS) : r.ng === 'NV' ? MAU.nvC : MAU.bhC }));
const THU_SIZE = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '2XL', 'XXXL', 'D'];
export const nhomSize = (ds) => theoNg(ds, (r) => { const i = THU_SIZE.indexOf(r.size); return { ...r, k: r.size, ten: r.size, xep: i < 0 ? 50 : i }; });
// NEW - 3.268.0: theo màu — một bảng chung cho mọi loại hàng, thêm dòng "Các màu khác" để cộng khớp tổng
export const nhomMau = (h) => { const con = h?.mau_sac_con || {}, ds = (h?.mau_sac || []).map((r, i) => ({ ...r, k: r.ma, ten: { '?': 'Không xác định màu', TRUNGBAY: 'Hàng trưng bày' }[r.ma] || r.ten, xep: i, hex: r.hex || '#D9DDE2' }));
  return [{ g: 'TAT', ds: n0(con.so) ? [...ds, { ...con, k: '__con', ten: `Các màu khác (${fmt(con.so)})`, xep: 999, hex: '#EEF0F2' }] : ds }]; };
