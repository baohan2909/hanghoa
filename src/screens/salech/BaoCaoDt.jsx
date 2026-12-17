// =====================================================================================================
// NEW - 3.211.0: SALE CỬA HÀNG — BÁO CÁO DOANH THU theo khuôn "Báo cáo DT" của tài khoản trợ lý khu vực
//   1) Thẻ doanh thu: số lớn hồng · TB / ngày · so kỳ trước · cơ cấu theo ngành + hàng sale / hàng thường · 4 ô tình trạng hàng
//   2) Xếp hạng cửa hàng: # · Cửa hàng · Doanh thu · TB / ngày · So kỳ trước · Sản phẩm · Đơn · Giá TB / sp · Hàng sale · Tồn · Hết hàng · Sắp hết
//      (chọn 1 ngày thì bỏ cột TB / ngày vì trùng Doanh thu) — điện thoại xem dạng thẻ
//   3) Chọn nhiều ngày: bảng DOANH THU TỪNG CỬA HÀNG THEO TỪNG NGÀY (mỗi ngày 1 cột, cuối là TB / ngày + Tổng),
//      kỳ dài hơn 31 ngày tự gộp theo tuần (có nút đổi). Cột tên cửa hàng đứng yên khi bảng rộng hơn màn hình.
// Danh sách cửa hàng = toàn bộ cửa hàng trong chiến dịch (sale_ch_ds) → cửa hàng triển khai thêm tự vào báo cáo.
// Dữ liệu: fn_sale_ch_bao_cao → _fn_sale_ch_bc: theo_ch + ch_ngay + ch_xb (SQL 348: đơn, ngành, tồn, hết / sắp hết)
// =====================================================================================================
import { useEffect, useMemo, useState } from 'react';
import { Sel } from '../../lib/ui.jsx';
import { laMayBang } from '../../lib/mayBang.js';
import { tenNhomSale, MAU_SALE, gopCuaHang, doanhThuNgay, cotKy, trieu } from './chung.jsx';

const fmt = (n) => Number(n || 0).toLocaleString('vi-VN');
const fmtTb = (v) => Number(v || 0).toLocaleString('vi-VN', { maximumFractionDigits: v >= 10 ? 0 : v >= 1 ? 1 : 2 });
// tiền gọn như Báo cáo DT: 1,25 tỷ · 45,2tr · 750k
const tien = (v) => {
  const a = Math.abs(Number(v || 0)); const s = v < 0 ? '−' : '';
  if (a >= 1e9) return s + (Math.round(a / 1e7) / 100).toLocaleString('vi-VN') + ' tỷ';
  if (a >= 1e6) return s + (Math.round(a / 1e5) / 10).toLocaleString('vi-VN') + 'tr';
  if (a >= 1e3) return s + Math.round(a / 1e3) + 'k';
  return s + fmt(a);
};
const ddmm = (s) => (s ? s.slice(8, 10) + '/' + s.slice(5, 7) : '');
const kd = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
const duBan = (ton, sl30) => (sl30 > 0 ? Math.max(0, ton) * 30 / sl30 : null);
const chuDu = (x) => (x === null ? '—' : x <= 0 ? 'hết' : x > 365 ? '> 1 năm' : fmt(Math.max(1, Math.round(x))) + ' ngày');
const NGANH = [['BH', 'Mũ bảo hiểm', '#1E5F63'], ['NV', 'Nón vải', '#3FB6A8'], ['PK', 'Phụ kiện', '#C9B38A']];

function Tang({ a, b, co }) {
  if (!co) return null;
  if (!b) return a > 0 ? <span className="xb-doi moi">Mới</span> : null;
  const p = Math.round((a - b) / Math.abs(b) * 100);
  if (p === 0) return <span className="xb-doi bang">= kỳ trước</span>;
  return <span className={'xb-doi ' + (p > 0 ? 'len' : 'xuong')}>{p > 0 ? '▲' : '▼'} {Math.abs(p)}%</span>;
}

function CoCau({ tieuDe, ds, tong }) {
  const co = ds.filter((x) => x[2] > 0);
  if (!(tong > 0) || !co.length) return null;
  return (
    <div className="xbc-cc">
      <h3>{tieuDe}</h3>
      <div className="vach" role="img" aria-label={co.map((x) => `${x[1]} ${Math.round(x[2] / tong * 100)}%`).join(', ')}>
        {co.map((x) => <i key={x[0]} style={{ width: (x[2] / tong * 100) + '%', background: x[3] }} title={`${x[1]}: ${fmt(x[2])}đ`} />)}
      </div>
      <ul>{co.map((x) => (
        <li key={x[0]}><i style={{ background: x[3] }} /><span>{x[1]}</span><b>{Math.round(x[2] / tong * 100)}%</b><em>{tien(x[2])}{x[4] !== undefined ? ` · ${fmt(x[4])} sp` : ''}</em></li>))}
      </ul>
    </div>);
}

function Th({ k, sx, onSx, children, trai, title, cls }) {
  const on = sx.k === k;
  return (
    <th className={(trai ? 'trai ' : '') + (on ? 'on ' : '') + (cls || '')} aria-sort={on ? (sx.tang ? 'ascending' : 'descending') : 'none'} title={title}>
      <button type="button" onClick={() => onSx(on ? { k, tang: !sx.tang } : { k, tang: false })}>{children}<i>{on ? (sx.tang ? '▲' : '▼') : '↕'}</i></button>
    </th>);
}
const sapXep = (ds, sx, lay) => {
  const f = lay[sx.k] || ((x) => x[sx.k]);
  return [...ds].sort((a, b) => {
    const va = f(a); const vb = f(b);
    if (typeof va === 'string' || typeof vb === 'string') return (sx.tang ? 1 : -1) * String(vb ?? '').localeCompare(String(va ?? ''), 'vi');
    const na = va === null || va === undefined ? -Infinity : va; const nb = vb === null || vb === undefined ? -Infinity : vb;
    return sx.tang ? na - nb : nb - na;
  });
};

// điện thoại < 700px (iPad cũng xem bảng) — máy tính < 1000px xem dạng thẻ, giống Báo cáo DT
function useHep() {
  const q = laMayBang() ? '(max-width: 699px)' : '(max-width: 1000px)';
  const [hep, setHep] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q); const h = () => setHep(m.matches);
    m.addEventListener('change', h); return () => m.removeEventListener('change', h);
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  return hep;
}

// dòng phụ dưới tên cửa hàng: khu vực · nhóm · ngày triển khai
const phuCh = (x, coKv) => [coKv && x.kv, x.nhom ? tenNhomSale(x.nhom) : null, x.bat_dau ? 'từ ' + ddmm(x.bat_dau) : 'chưa triển khai'].filter(Boolean).join(' · ');

export default function BaoCaoDt({ d, phamVi, onChon }) {
  const hep = useHep();
  const [tim, setTim] = useState('');
  const [kv, setKv] = useState('');
  const [sx, setSx] = useState({ k: 'dt', tang: false });
  const n = d.so_ngay || 1;
  const motNgay = n === 1;
  const coKy0 = String(d.tu0) <= String(d.den0);
  const kyNhan = motNgay ? `ngày ${ddmm(d.den)}` : `${ddmm(d.tu)} – ${ddmm(d.den)} · ${n} ngày`;

  // gộp số theo cửa hàng (theo_ch) + đơn / ngành / tồn (ch_xb)
  const ds = useMemo(() => gopCuaHang(d), [d]);
  const dsKv = useMemo(() => [...new Set(ds.map((x) => x.kv).filter(Boolean))].sort(), [ds]);
  const coKv = dsKv.length > 1;
  const loc = ds.filter((x) => (!kv || x.kv === kv) && (!tim || kd(x.ten + ' ' + x.ma).includes(kd(tim))));
  const T = loc.reduce((s, x) => { Object.keys(s).forEach((k) => { s[k] += x[k]; }); return s; },
    { dt: 0, sl: 0, don: 0, dt0: 0, sl0: 0, dt_bh: 0, dt_nv: 0, dt_pk: 0, dt_sale: 0, sl_sale: 0, ton_sale: 0, ton: 0, sl30: 0, dut: 0, sap: 0, khong: 0, ton_khong: 0 });
  const chBanSale = loc.filter((x) => x.sl_sale > 0).length;
  const hang = Object.fromEntries([...ds].sort((a, b) => b.dt - a.dt).map((x, i) => [x.ma, i + 1]));
  const lay = { hang: (x) => -hang[x.ma], ten: (x) => x.ten, tb: (x) => x.dt, gtb: (x) => (x.sl > 0 ? x.dt / x.sl : null),
    doi: (x) => (x.dt0 > 0 ? (x.dt - x.dt0) / x.dt0 : null), sale: (x) => x.dt_sale };
  const hang2 = sapXep(loc, sx, lay);
  const maxDt = Math.max(1, ...loc.map((x) => x.dt));
  const pham = [phamVi, kv && `khu vực ${kv}`].filter(Boolean).join(' · ');
  const lucTon = d.ch_xb?.luc_ton ? new Date(d.ch_xb.luc_ton).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '—';
  const COT = motNgay ? [4, 20, 12, 9, 8, 7, 9, 11, 7, 6.5, 6.5] : [4, 18, 11, 8, 8, 7, 6, 8, 10, 7, 6.5, 6.5];

  return (
    <div className="xbc sc3">
      {/* 1) thẻ doanh thu */}
      <section className="xb-the xbc-dt">
        <div className="xbc-dt-a">
          <small>Doanh thu cửa hàng sale · {kyNhan} · {fmt(loc.length)} cửa hàng</small>
          <b className="so" title={fmt(T.dt) + 'đ'}>{tien(T.dt)}</b>
          <span className="day">{fmt(T.dt)}đ</span>
          <div className="tb">{!motNgay && <span>TB <b>{tien(T.dt / n)}</b>/ngày</span>}<Tang a={T.dt} b={T.dt0} co={coKy0} />
            {coKy0 && T.dt0 > 0 && <em>kỳ trước {tien(T.dt0)}</em>}</div>
          <p>{fmt(T.sl)} sản phẩm{!motNgay && ` (TB ${fmtTb(T.sl / n)}/ngày)`} · {fmt(T.don)} đơn · giá bán TB {T.sl > 0 ? tien(T.dt / T.sl) : '—'}/sp
            · TB {loc.length ? tien(T.dt / n / loc.length) : '—'}/ngày mỗi cửa hàng</p>
          {pham && <p className="sc3-pham">{pham}</p>}
        </div>
        <div className="xbc-dt-b">
          <CoCau tieuDe="Doanh thu gồm — theo ngành" tong={T.dt} ds={NGANH.map(([k, t, m]) => [k, t, T['dt_' + k.toLowerCase()], m])} />
          <CoCau tieuDe="Theo loại hàng" tong={T.dt} ds={[['sale', 'Hàng sale chiến dịch', T.dt_sale, MAU_SALE, T.sl_sale], ['thuong', 'Hàng thường', T.dt - T.dt_sale, '#14213A', T.sl - T.sl_sale]]} />
        </div>
        <div className="xbc-dt-c">
          <div><small>Tồn tại cửa hàng</small><b>{fmt(T.ton)}</b><em>đủ bán ≈ {chuDu(duBan(T.ton, T.sl30))}</em></div>
          <div className="do"><small>Mẫu hết hàng</small><b>{fmt(T.dut)}</b><em>đang bán mà hết tồn</em></div>
          <div><small>Mẫu không bán 30 ngày</small><b>{fmt(T.khong)}</b><em>{fmt(T.ton_khong)} sp đang nằm kho</em></div>
          <div className="sale"><small>Tồn hàng sale tại cửa hàng</small><b>{fmt(T.ton_sale)}</b><em>{fmt(chBanSale)}/{fmt(loc.length)} cửa hàng có bán sale</em></div>
        </div>
      </section>

      {/* 2) xếp hạng cửa hàng */}
      <section className="xb-the">
        <div className="xb-the-dau">
          <h2>Xếp hạng cửa hàng <small className="sc3-ky">{kyNhan}</small></h2>
          {coKv && <Sel value={kv} onChange={setKv} options={[{ value: '', label: 'Mọi khu vực' }, ...dsKv.map((k) => ({ value: k, label: k, sub: `${ds.filter((x) => x.kv === k).length} cửa hàng` }))]} />}
          <label className="xbc-tim">
            <input value={tim} onChange={(e) => setTim(e.target.value)} placeholder="Tìm cửa hàng" aria-label="Tìm cửa hàng" />
            {tim && <button onClick={() => setTim('')} aria-label="Xoá tìm">×</button>}
          </label>
        </div>
        {hep ? (
          <ul className="xbc-the-ds">
            {hang2.map((x) => (
              <li key={x.ma}><button onClick={() => onChon(x.ma)}>
                <span className="h1"><em>#{hang[x.ma]}</em><b>{x.ten}</b><strong>{tien(x.dt)}</strong></span>
                <span className="vach"><i style={{ width: (x.dt / maxDt * 100) + '%' }} /></span>
                <span className="h2">{!motNgay && <>TB {tien(x.dt / n)}/ngày </>}<Tang a={x.dt} b={x.dt0} co={coKy0} /> · {fmt(x.sl)} sp · {fmt(x.don)} đơn · sale {tien(x.dt_sale)}</span>
                <span className="h3">
                  <span>{phuCh(x, coKv)} · Tồn {fmt(x.ton)}</span>
                  {x.dut > 0 && <i className="xbc-sb s-dut">Hết hàng {fmt(x.dut)}</i>}
                  {x.sap > 0 && <i className="xbc-sb s-sap">Sắp hết {fmt(x.sap)}</i>}
                </span>
              </button></li>))}
            {!hang2.length && <li className="trong">Không có cửa hàng nào khớp.</li>}
          </ul>
        ) : (
          <div className="xbc-bang-o">
            <table className="xbc-bang sc3-xep">
              <colgroup>{COT.map((w, k) => <col key={k} style={{ width: w + '%' }} />)}</colgroup>
              <thead><tr>
                <Th k="hang" sx={sx} onSx={setSx}>#</Th>
                <Th k="ten" sx={sx} onSx={setSx} trai>Cửa hàng</Th>
                <Th k="dt" sx={sx} onSx={setSx} title="Doanh thu trong kỳ">Doanh thu</Th>
                {!motNgay && <Th k="tb" sx={sx} onSx={setSx}>TB / ngày</Th>}
                <Th k="doi" sx={sx} onSx={setSx} title="So với kỳ trước cùng độ dài">So kỳ trước</Th>
                <Th k="sl" sx={sx} onSx={setSx}>Sản phẩm</Th>
                <Th k="don" sx={sx} onSx={setSx}>Đơn</Th>
                <Th k="gtb" sx={sx} onSx={setSx}>Giá TB / sp</Th>
                <Th k="sale" sx={sx} onSx={setSx} title="Doanh thu các mã sale của chiến dịch · % trên doanh thu cửa hàng">Hàng sale</Th>
                <Th k="ton" sx={sx} onSx={setSx} title="Tồn hiện tại tại cửa hàng (mọi mã)">Tồn</Th>
                <Th k="dut" sx={sx} onSx={setSx} title="Số mẫu đang bán (30 ngày) mà hết tồn">Hết hàng</Th>
                <Th k="sap" sx={sx} onSx={setSx} title="Số mẫu còn đủ bán ≤ 7 ngày">Sắp hết</Th>
              </tr></thead>
              <tbody>
                <tr className="tong">
                  <td /><td className="trai">Tổng {fmt(loc.length)} cửa hàng</td>
                  <td><b>{tien(T.dt)}</b></td>{!motNgay && <td>{tien(T.dt / n)}</td>}<td><Tang a={T.dt} b={T.dt0} co={coKy0} /></td>
                  <td>{fmt(T.sl)}</td><td>{fmt(T.don)}</td><td>{T.sl > 0 ? tien(T.dt / T.sl) : '—'}</td>
                  <td>{tien(T.dt_sale)} <small className="sc3-pt">{T.dt > 0 ? Math.round(T.dt_sale / T.dt * 100) + '%' : ''}</small></td>
                  <td>{fmt(T.ton)}</td><td>{fmt(T.dut)}</td><td>{fmt(T.sap)}</td>
                </tr>
                {hang2.map((x) => (
                  <tr key={x.ma} onClick={() => onChon(x.ma)} tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') onChon(x.ma); }}>
                    <td className="hang">{hang[x.ma]}</td>
                    <td className="trai ten"><b>{x.ten}</b><small>{phuCh(x, coKv)}</small></td>
                    <td className="dt"><span className="vach"><i style={{ width: (x.dt / maxDt * 100) + '%' }} /></span><b>{tien(x.dt)}</b></td>
                    {!motNgay && <td>{tien(x.dt / n)}</td>}
                    <td><Tang a={x.dt} b={x.dt0} co={coKy0} /></td>
                    <td>{fmt(x.sl)}</td><td>{fmt(x.don)}</td>
                    <td>{x.sl > 0 ? tien(x.dt / x.sl) : '—'}</td>
                    <td>{x.dt_sale > 0 ? <>{tien(x.dt_sale)} <small className="sc3-pt">{Math.round(x.dt_sale / Math.max(1, x.dt) * 100)}%</small></> : <span className="sc3-mo">—</span>}</td>
                    <td>{fmt(x.ton)}</td>
                    <td>{x.dut > 0 ? <i className="xbc-sb s-dut">{fmt(x.dut)}</i> : '—'}</td>
                    <td>{x.sap > 0 ? <i className="xbc-sb s-sap">{fmt(x.sap)}</i> : '—'}</td>
                  </tr>))}
                {!hang2.length && <tr><td colSpan={COT.length} className="sc3-trong">Không có cửa hàng nào khớp.</td></tr>}
              </tbody>
            </table>
          </div>)}
        <p className="xb-ghi">Doanh thu = số lượng × giá bán tại quầy (giá sale nếu có). Hàng sale = các mã trong danh sách sale của chiến dịch. Hết hàng / sắp hết tính trên 30 ngày gần nhất và tồn lúc {lucTon}. Bấm một cửa hàng để xem hồ sơ.</p>
      </section>

      {/* 3) doanh thu từng cửa hàng theo từng ngày */}
      {!motNgay && <BangTungNgay d={d} ds={loc} hang={hang} onChon={onChon} />}
    </div>);
}

// ---------- Bảng doanh thu từng cửa hàng × từng ngày ----------
function BangTungNgay({ d, ds, hang, onChon }) {
  const n = d.so_ngay || 1;
  const [kieu, setKieu] = useState(n > 31 ? 'tuan' : 'ngay');
  useEffect(() => { setKieu(n > 31 ? 'tuan' : 'ngay'); }, [n]);
  const [sx, setSx] = useState({ k: 'tong', tang: false });

  // các ngày trong kỳ + doanh thu theo cửa hàng × ngày
  const { ngay, theo } = useMemo(() => doanhThuNgay(d), [d]);
  // cột: từng ngày, hoặc từng tuần (thứ 2 → chủ nhật, cắt theo kỳ)
  const cot = useMemo(() => cotKy(ngay, kieu), [kieu, ngay]);
  const giaTri = (x, c) => c.ds.reduce((s, ng) => s + (theo[x.ma]?.[ng] || 0), 0);
  const lay = { hang: (x) => -hang[x.ma], ten: (x) => x.ten, tb: (x) => x.dt, tong: (x) => x.dt };
  cot.forEach((c) => { lay['c:' + c.k] = (x) => giaTri(x, c); });
  const dong = sapXep(ds, sx, lay);
  const tongCot = cot.map((c) => ds.reduce((s, x) => s + giaTri(x, c), 0));
  const tong = ds.reduce((s, x) => s + x.dt, 0);

  return (
    <section className="xb-the">
      <div className="xb-the-dau">
        <h2>Doanh thu từng cửa hàng theo {kieu === 'ngay' ? 'ngày' : 'tuần'} <small className="sc3-ky">{ddmm(d.tu)} – {ddmm(d.den)} · {n} ngày · đơn vị: triệu đồng</small></h2>
        {n > 14 && (
          <div className="tss-seg sc3-seg">
            <button className={kieu === 'ngay' ? 'on' : ''} onClick={() => setKieu('ngay')}>Từng ngày</button>
            <button className={kieu === 'tuan' ? 'on' : ''} onClick={() => setKieu('tuan')}>Gộp tuần</button>
          </div>)}
      </div>
      <div className="xbc-bang-o sc3-ngay-o">
        <table className={'xbc-bang sc3-ngay' + (cot.length > 16 ? ' nhieu' : '')} style={{ '--n': cot.length }}>{/* bề rộng tối thiểu theo số cột (CSS) — rộng hơn màn thì kéo ngang, cột tên đứng yên */}
          <colgroup>
            <col className="sc3-c-so" /><col className="sc3-c-ten" />
            {cot.map((c) => <col key={c.k} />)}
            <col className="sc3-c-tb" /><col className="sc3-c-tong" />
          </colgroup>
          <thead><tr>
            <Th k="hang" sx={sx} onSx={setSx} cls="dinh dinh-1">#</Th>
            <Th k="ten" sx={sx} onSx={setSx} trai cls="dinh dinh-2">Cửa hàng</Th>
            {cot.map((c) => (
              <Th key={c.k} k={'c:' + c.k} sx={sx} onSx={setSx} cls={'ngay' + (c.cuoiTuan ? ' cuoi-tuan' : '')}
                title={kieu === 'ngay' ? `Doanh thu ngày ${ddmm(c.tu)}` : `Doanh thu ${ddmm(c.tu)} – ${ddmm(c.den)}`}>
                <span className="sc3-th"><small>{c.t1}</small>{c.t2}</span>
              </Th>))}
            <Th k="tb" sx={sx} onSx={setSx} title="Doanh thu trung bình mỗi ngày trong kỳ">TB / ngày</Th>
            <Th k="tong" sx={sx} onSx={setSx}>Tổng</Th>
          </tr></thead>
          <tbody>
            <tr className="tong">
              <td className="dinh dinh-1" /><td className="trai dinh dinh-2">Tổng {fmt(ds.length)} cửa hàng</td>
              {tongCot.map((v, i) => <td key={cot[i].k} className="so">{v ? trieu(v) : '—'}</td>)}
              <td className="so tb">{trieu(tong / n)}</td><td className="so">{trieu(tong)}</td>
            </tr>
            {dong.map((x) => (
              <tr key={x.ma} onClick={() => onChon(x.ma)} tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') onChon(x.ma); }}>
                <td className="hang dinh dinh-1">{hang[x.ma]}</td>
                <td className="trai ten dinh dinh-2"><b>{x.ten}</b><small>{phuCh(x, false)}</small></td>
                {cot.map((c) => {
                  const v = giaTri(x, c);
                  const truoc = x.bat_dau ? c.den < x.bat_dau : true;   // cả cột nằm trước ngày triển khai của cửa hàng
                  return <td key={c.k} className={'so' + (truoc ? ' truoc' : '') + (v ? '' : ' khong')} title={`${x.ten} · ${kieu === 'ngay' ? ddmm(c.tu) : ddmm(c.tu) + ' – ' + ddmm(c.den)}: ${fmt(v)}đ`}>{v ? trieu(v) : '—'}</td>;
                })}
                <td className="so tb">{trieu(x.dt / n)}</td>
                <td className="so dam">{trieu(x.dt)}</td>
              </tr>))}
            {!dong.length && <tr><td colSpan={cot.length + 4} className="sc3-trong">Không có cửa hàng nào khớp.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="xb-ghi">Số trong ô = doanh thu tính bằng triệu đồng (7,7 = 7.700.000đ). Số màu xám = ngày cửa hàng chưa triển khai sale. TB / ngày = tổng kỳ chia {n} ngày. Bấm tiêu đề cột để sắp xếp, bấm một cửa hàng để xem hồ sơ.</p>
    </section>);
}
