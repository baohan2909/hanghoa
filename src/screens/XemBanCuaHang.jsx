// =====================================================================================================
// NEW - 3.203.0: THEO DÕI HÀNG BÁN — mục "CỬA HÀNG"
//   1) Thẻ DOANH THU của phạm vi xem (trợ lý: khu vực · TGĐ: toàn bộ) — TB/ngày, so kỳ trước, doanh thu gồm gì (ngành, giá chính/sale)
//   2) Bảng xếp hạng cửa hàng theo doanh thu + tình trạng hàng (hết hàng / sắp hết — 3.203.1 bỏ cột Sale, Đủ bán, Không bán)
//   3) Bấm 1 cửa hàng → HỒ SƠ: doanh thu gồm gì (ngành, giá, theo ngày/giờ, top mẫu) + SỨC BÁN TỪNG MẪU (30 ngày gần nhất),
//      tồn, đủ bán, so trung bình khu vực, từng size.
// Máy chủ: fn_xb_ch_ds (bảng) · fn_xb_ch_sp (hồ sơ) — sql/342_xb_cua_hang.sql
// =====================================================================================================
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Sel } from '../lib/ui.jsx';
import { laMayBang } from '../lib/mayBang.js';   // NEW - 3.210.0

const fmt = (n) => Number(n || 0).toLocaleString('vi-VN');
const fmt1 = (n) => Number(n || 0).toLocaleString('vi-VN', { maximumFractionDigits: 1 });
// TB/ngày: dưới 1 hiện 2 số lẻ (0,03), dưới 10 hiện 1 số lẻ, còn lại số tròn
const fmtTb = (v) => Number(v || 0).toLocaleString('vi-VN', { maximumFractionDigits: v >= 10 ? 0 : v >= 1 ? 1 : 2 });
// tiền gọn: 1,25 tỷ · 45,2tr · 750k
export const tien = (v) => {
  const a = Math.abs(Number(v || 0)); const s = v < 0 ? '−' : '';
  if (a >= 1e9) return s + (Math.round(a / 1e7) / 100).toLocaleString('vi-VN') + ' tỷ';
  if (a >= 1e6) return s + (Math.round(a / 1e5) / 10).toLocaleString('vi-VN') + 'tr';
  if (a >= 1e3) return s + Math.round(a / 1e3) + 'k';
  return s + fmt(a);
};
const ddmm = (iso) => (iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) : '');
const kd = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
const luiNgay = (iso, k) => { const x = new Date(iso + 'T00:00:00'); x.setDate(x.getDate() - k);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const soNgayGiua = (a, b) => Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 864e5);

// ---------- sức bán (30 ngày gần nhất, đến hôm nay) ----------
// ngưỡng: sắp hết ≤ 7 ngày đủ bán · bán chậm > 60 ngày — đổi ở đây nếu cần
const NGUONG_SAP = 7;
const NGUONG_CHAM = 60;
const SB = {
  dut: ['Hết hàng', 'Đang bán nhưng cửa hàng đã hết tồn — cần bổ sung'],   // 3.203.1: "Đứt hàng" → "Hết hàng" theo anh Hân
  sap: ['Sắp hết', `Tồn chỉ đủ bán ${NGUONG_SAP} ngày hoặc ít hơn`],
  on: ['Bán ổn', `Tồn đủ bán ${NGUONG_SAP + 1}–${NGUONG_CHAM} ngày`],
  cham: ['Bán chậm', `Tồn đủ bán hơn ${NGUONG_CHAM} ngày`],
  khong: ['Không bán', 'Có tồn nhưng 30 ngày qua không bán được'],
  xong: ['Ngừng bán', 'Hết tồn và 30 ngày qua không bán'],
};
const SB_THU_TU = ['dut', 'sap', 'on', 'cham', 'khong', 'xong'];
const sucBan = (ton, sl30) => (sl30 > 0 ? (ton <= 0 ? 'dut' : ton * 30 / sl30 <= NGUONG_SAP ? 'sap' : ton * 30 / sl30 <= NGUONG_CHAM ? 'on' : 'cham')
  : ton > 0 ? 'khong' : 'xong');
const duBan = (ton, sl30) => (sl30 > 0 ? Math.max(0, ton) * 30 / sl30 : null);
const chuDu = (d) => (d === null ? '—' : d <= 0 ? 'hết' : d > 365 ? '> 1 năm' : fmt(Math.max(1, Math.round(d))) + ' ngày');

const NGANH = { BH: ['Mũ bảo hiểm', '#1E5F63'], NV: ['Nón vải', '#3FB6A8'], PK: ['Phụ kiện', '#C9B38A'], '?': ['Khác', '#B9C0CB'] };
const LOAI_GIA = { chinh: ['Giá chính', '#14213A'], sale: ['Giá sale', 'var(--magenta)'], tang: ['Hàng tặng', '#B9C0CB'] };

function Anh({ url, ma }) {
  const [loi, setLoi] = useState(false);
  if (!url || loi) return <span className="xb-khong-anh"><b>{ma}</b></span>;
  return <img src={url} alt={ma} loading="lazy" decoding="async" onError={() => setLoi(true)} />;
}

// tăng / giảm so kỳ trước (mũi tên + chữ)
function Tang({ a, b, co }) {
  if (!co) return null;
  if (!b) return a > 0 ? <span className="xb-doi moi">Mới</span> : null;
  const p = Math.round((a - b) / Math.abs(b) * 100);
  if (p === 0) return <span className="xb-doi bang">= kỳ trước</span>;
  return <span className={'xb-doi ' + (p > 0 ? 'len' : 'xuong')}>{p > 0 ? '▲' : '▼'} {Math.abs(p)}%</span>;
}

// thanh cơ cấu xếp chồng + chú thích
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

// 30 cột nhỏ: bán từng ngày của 30 ngày gần nhất
function Spark({ v, cao = 22 }) {
  if (!v) return <span className="xbc-spark trong" style={{ height: cao }} aria-hidden="true" />;
  const max = Math.max(1, ...v);
  return (
    <span className="xbc-spark" style={{ height: cao }} aria-hidden="true">
      {v.map((x, i) => <i key={i} className={x > 0 ? '' : 'khong'} style={{ height: x > 0 ? Math.max(12, x / max * 100) + '%' : undefined }} />)}
    </span>);
}

// so với trung bình khu vực (TB/ngày của 1 cửa hàng có mẫu đó)
function SoKv({ a, b }) {
  if (!(b > 0)) return null;
  const r = a / b;
  const lop = r >= 1.15 ? 'len' : r <= 0.85 ? 'xuong' : 'bang';
  return <span className={'xbc-sokv ' + lop} title={`Trung bình khu vực: ${fmtTb(b)}/ngày mỗi cửa hàng có mẫu này`}>
    {lop === 'len' ? '▲' : lop === 'xuong' ? '▼' : '≈'} KV {fmtTb(b)}</span>;
}

// cột doanh thu theo ngày / giờ
function CotDt({ ds, nhan, tieuDe }) {
  const max = Math.max(1, ...ds.map((x) => x[2]));
  return (
    <div className={'xbc-cot' + (ds.length > 16 ? ' day' : '')} role="img" aria-label={tieuDe}>
      {ds.map((x) => (
        <span key={x[0]} className="o" title={`${nhan(x[0], true)}: ${fmt(x[2])}đ · ${fmt(x[1])} sp`}>
          <em>{ds.length <= 16 && x[2] > 0 ? tien(x[2]) : ''}</em>
          <i style={{ height: x[2] > 0 ? Math.max(3, x[2] / max * 100) + '%' : '0' }} />
          <small>{nhan(x[0], false)}</small>
        </span>))}
    </div>);
}

// tiêu đề cột bấm để sắp xếp
function Th({ k, sx, onSx, children, trai, title }) {
  const on = sx.k === k;
  return (
    <th className={(trai ? 'trai ' : '') + (on ? 'on' : '')} aria-sort={on ? (sx.tang ? 'ascending' : 'descending') : 'none'} title={title}>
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

function useHep() {
  // 3.204.0: máy tính ≤ 1000px dùng thẻ thay bảng — bảng luôn vừa màn, không kéo ngang
  // NEW - 3.210.1: iPad (≥ 700px, kể cả iPad mini dọc) xem BẢNG đủ cột như máy tính; chỉ điện thoại (< 700px) dùng thẻ
  const q = laMayBang() ? '(max-width: 699px)' : '(max-width: 1000px)';
  const [hep, setHep] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q); const h = () => setHep(m.matches);
    m.addEventListener('change', h); return () => m.removeEventListener('change', h);
  }, []);
  return hep;
}

// =====================================================================================================
export default function CuaHang({ ds, sp, chMa, onChon, spm, onMo, co, CoHinh, doi, q, kyNhan }) {
  if (chMa) return <HoSo d={sp && sp.ch?.ma === chMa ? sp : null} ds={ds} chMa={chMa} onChon={onChon} spm={spm} onMo={onMo} co={co} CoHinh={CoHinh} doi={doi} q={q} kyNhan={kyNhan} />;
  return <BangCh d={ds} onChon={onChon} kyNhan={kyNhan} />;
}

// ---------- 1) Bảng cửa hàng + thẻ doanh thu ----------
function BangCh({ d, onChon, kyNhan }) {
  const hep = useHep();
  const [tim, setTim] = useState('');
  const [kv, setKv] = useState('');
  const [sx, setSx] = useState({ k: 'dt', tang: false });
  if (!d) return <div className="xb-dang">Đang tải doanh thu cửa hàng…</div>;
  const dsKv = [...new Set(d.ds.map((x) => x.kv))].sort();
  const loc = d.ds.filter((x) => (!kv || x.kv === kv) && (!tim || kd(x.ten + ' ' + x.ma).includes(kd(tim))));
  const n = d.so_ngay || 1;
  const coKy0 = String(d.tu0) <= String(d.den0);
  const T = loc.reduce((s, x) => { Object.keys(s).forEach((k) => { s[k] += Number(x[k] || 0); }); return s; },
    { dt: 0, sl: 0, don: 0, dt0: 0, sl0: 0, dt_bh: 0, dt_nv: 0, dt_pk: 0, dt_sale: 0, sl_sale: 0, ton: 0, dut: 0, sap: 0, khong: 0, ton_khong: 0, sl30: 0 });
  const xepDt = [...d.ds].sort((a, b) => b.dt - a.dt);
  const hang = Object.fromEntries(xepDt.map((x, i) => [x.ma, i + 1]));
  const lay = { hang: (x) => -hang[x.ma], ten: (x) => x.ten, tb: (x) => x.dt, gtb: (x) => (x.sl > 0 ? x.dt / x.sl : null),
    doi: (x) => (x.dt0 > 0 ? (x.dt - x.dt0) / x.dt0 : null), pSale: (x) => (x.dt > 0 ? x.dt_sale / x.dt : null), du: (x) => duBan(x.ton, x.sl30) };
  const hang2 = sapXep(loc, sx, lay);
  const maxDt = Math.max(1, ...loc.map((x) => x.dt));
  const pham = dsKv.length > 1 ? (kv || `${dsKv.length} khu vực`) : (dsKv[0] || '');

  return (
    <div className="xbc">
      <section className="xb-the xbc-dt">
        <div className="xbc-dt-a">
          <small>Doanh thu cửa hàng · {kyNhan}{pham ? ` · ${pham}` : ''} · {fmt(loc.length)} cửa hàng</small>
          <b className="so" title={fmt(T.dt) + 'đ'}>{tien(T.dt)}</b>
          <span className="day">{fmt(T.dt)}đ</span>
          <div className="tb"><span>TB <b>{tien(T.dt / n)}</b>/ngày</span><Tang a={T.dt} b={T.dt0} co={coKy0} />
            {coKy0 && T.dt0 > 0 && <em>kỳ trước {tien(T.dt0)}</em>}</div>
          <p>{fmt(T.sl)} sản phẩm (TB {fmtTb(T.sl / n)}/ngày) · {fmt(T.don)} đơn · giá bán TB {T.sl > 0 ? tien(T.dt / T.sl) : '—'}/sp
            · TB {loc.length ? tien(T.dt / n / loc.length) : '—'}/ngày mỗi cửa hàng</p>
        </div>
        <div className="xbc-dt-b">
          <CoCau tieuDe="Doanh thu gồm — theo ngành" tong={T.dt} ds={[['BH', NGANH.BH[0], T.dt_bh, NGANH.BH[1]], ['NV', NGANH.NV[0], T.dt_nv, NGANH.NV[1]], ['PK', NGANH.PK[0], T.dt_pk, NGANH.PK[1]]]} />
          <CoCau tieuDe="Theo giá bán" tong={T.dt} ds={[['chinh', LOAI_GIA.chinh[0], T.dt - T.dt_sale, LOAI_GIA.chinh[1], T.sl - T.sl_sale], ['sale', LOAI_GIA.sale[0], T.dt_sale, LOAI_GIA.sale[1], T.sl_sale]]} />
        </div>
        <div className="xbc-dt-c">
          <div><small>Tồn tại cửa hàng</small><b>{fmt(T.ton)}</b><em>đủ bán ≈ {chuDu(duBan(T.ton, T.sl30))}</em></div>
          <div className="do"><small>Mẫu hết hàng</small><b>{fmt(T.dut)}</b><em>đang bán mà hết tồn</em></div>
          <div><small>Mẫu không bán 30 ngày</small><b>{fmt(T.khong)}</b><em>{fmt(T.ton_khong)} sp đang nằm kho</em></div>
        </div>
      </section>

      <section className="xb-the">
        <div className="xb-the-dau">
          <h2>Xếp hạng cửa hàng</h2>
          {dsKv.length > 1 && <Sel value={kv} onChange={setKv} options={[{ value: '', label: 'Mọi khu vực' }, ...dsKv.map((k) => ({ value: k, label: k }))]} />}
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
                <span className="h2">TB {tien(x.dt / n)}/ngày <Tang a={x.dt} b={x.dt0} co={coKy0} /> · {fmt(x.sl)} sp · {fmt(x.don)} đơn{dsKv.length > 1 ? ` · ${x.kv}` : ''}</span>
                <span className="h3">
                  <span>Tồn {fmt(x.ton)}</span>
                  {x.dut > 0 && <i className="xbc-sb s-dut">Hết hàng {fmt(x.dut)}</i>}
                  {x.sap > 0 && <i className="xbc-sb s-sap">Sắp hết {fmt(x.sap)}</i>}
                </span>
              </button></li>))}
            {!hang2.length && <li className="trong">Không có cửa hàng nào khớp.</li>}
          </ul>
        ) : (
          <div className="xbc-bang-o">
            <table className="xbc-bang">
              {/* 3.204.0: chia cột theo % — bảng luôn vừa khung, không mất cột, không kéo ngang */}
              <colgroup>{[4, 20, 12, 9, 9, 8, 7, 8, 8, 8, 7].map((w, k) => <col key={k} style={{ width: w + '%' }} />)}</colgroup>
              <thead><tr>
                <Th k="hang" sx={sx} onSx={setSx}>#</Th>
                <Th k="ten" sx={sx} onSx={setSx} trai>Cửa hàng</Th>
                <Th k="dt" sx={sx} onSx={setSx} title="Doanh thu trong kỳ (đã trừ hàng trả)">Doanh thu</Th>
                <Th k="tb" sx={sx} onSx={setSx}>TB / ngày</Th>
                <Th k="doi" sx={sx} onSx={setSx} title="So với kỳ trước cùng độ dài">So kỳ trước</Th>
                <Th k="sl" sx={sx} onSx={setSx}>Sản phẩm</Th>
                <Th k="don" sx={sx} onSx={setSx}>Đơn</Th>
                <Th k="gtb" sx={sx} onSx={setSx}>Giá TB / sp</Th>
                <Th k="ton" sx={sx} onSx={setSx}>Tồn</Th>
                <Th k="dut" sx={sx} onSx={setSx} title={SB.dut[1]}>Hết hàng</Th>
                <Th k="sap" sx={sx} onSx={setSx} title={SB.sap[1]}>Sắp hết</Th>
              </tr></thead>
              <tbody>
                <tr className="tong">
                  <td /><td className="trai">Tổng {fmt(loc.length)} cửa hàng</td>
                  <td><b>{tien(T.dt)}</b></td><td>{tien(T.dt / n)}</td><td><Tang a={T.dt} b={T.dt0} co={coKy0} /></td>
                  <td>{fmt(T.sl)}</td><td>{fmt(T.don)}</td><td>{T.sl > 0 ? tien(T.dt / T.sl) : '—'}</td>
                  <td>{fmt(T.ton)}</td><td>{fmt(T.dut)}</td><td>{fmt(T.sap)}</td>
                </tr>
                {hang2.map((x) => (
                  <tr key={x.ma} onClick={() => onChon(x.ma)} tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') onChon(x.ma); }}>
                    <td className="hang">{hang[x.ma]}</td>
                    <td className="trai ten"><b>{x.ten}</b>{dsKv.length > 1 && <small>{x.kv}</small>}</td>
                    <td className="dt"><span className="vach"><i style={{ width: (x.dt / maxDt * 100) + '%' }} /></span><b>{tien(x.dt)}</b></td>
                    <td>{tien(x.dt / n)}</td>
                    <td><Tang a={x.dt} b={x.dt0} co={coKy0} /></td>
                    <td>{fmt(x.sl)}</td><td>{fmt(x.don)}</td>
                    <td>{x.sl > 0 ? tien(x.dt / x.sl) : '—'}</td>
                    <td>{fmt(x.ton)}</td>
                    <td>{x.dut > 0 ? <i className="xbc-sb s-dut">{fmt(x.dut)}</i> : '—'}</td>
                    <td>{x.sap > 0 ? <i className="xbc-sb s-sap">{fmt(x.sap)}</i> : '—'}</td>
                  </tr>))}
              </tbody>
            </table>
          </div>)}
        <p className="xb-ghi">Doanh thu = giá bán tại quầy × số lượng, đã trừ hàng trả. Kỳ đang chọn ở thanh thời gian phía trên. Hết hàng / sắp hết tính trên 30 ngày gần nhất và tồn lúc {d.luc_ton ? new Date(d.luc_ton).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '—'}. Bấm một cửa hàng để xem chi tiết.</p>
      </section>
    </div>);
}

// ---------- 2) Hồ sơ 1 cửa hàng ----------
const SX_SP = [['dt', 'Doanh thu kỳ'], ['sl', 'Bán trong kỳ'], ['sb', 'Sức bán 30 ngày'], ['du', 'Đủ bán ít nhất'], ['ton', 'Tồn nhiều nhất'], ['cu', 'Lâu chưa bán']];

function HoSo({ d, ds, chMa, onChon, spm, onMo, co, CoHinh, doi, q, kyNhan }) {
  const hep = useHep();
  const [loc, setLoc] = useState('');
  const [sxk, setSxk] = useState('dt');
  const [kieuChon, setKieu] = useState('the');
  const kieu = hep ? 'the' : kieuChon;   // 3.204.0: màn hẹp chỉ xem dạng thẻ
  const [sx, setSx] = useState({ k: 'dt', tang: false });
  const [mo, setMo] = useState(null);
  const hangDs = useMemo(() => (ds ? [...ds.ds].sort((a, b) => b.dt - a.dt) : []), [ds]);
  const i = hangDs.findIndex((x) => x.ma === chMa);
  const dong = i >= 0 ? hangDs[i] : null;
  const cungKv = dong ? hangDs.filter((x) => x.kv === dong.kv) : [];
  const hangKv = dong ? cungKv.findIndex((x) => x.ma === chMa) + 1 : 0;

  const sp = useMemo(() => (d ? d.sp.map((r) => {
    const [mm, ng, gny, ton, sl, dt, sl0, sl30, cuoi, kvSl30, kvCh, kvTon, spark, sizes, hinh] = r;
    return { mm, ng, gny, ton, sl, dt, sl0, sl30, cuoi, kvSl30, kvCh, kvTon, spark, sizes, hinh,
      st: sucBan(ton, sl30), du: duBan(ton, sl30), tb: sl30 / 30, kvTb: kvCh > 0 ? kvSl30 / 30 / kvCh : 0 };
  }) : []), [d]);
  const hangDt = useMemo(() => Object.fromEntries([...sp].filter((x) => x.dt > 0).sort((a, b) => b.dt - a.dt).map((x, k) => [x.mm, k + 1])), [sp]);

  const dau = (
    <div className="xbc-hs-dau">
      <button className="xb-chip" onClick={() => onChon('')}>‹ Tất cả cửa hàng</button>
      <div className="ten"><h2>{d?.ch?.ten || dong?.ten || chMa}</h2>
        <small>{chMa}{(d?.ch?.kv || dong?.kv) ? ' · Khu vực ' + (d?.ch?.kv || dong?.kv) : ''}{hangKv ? ` · Hạng ${hangKv}/${cungKv.length} doanh thu khu vực` : ''}</small></div>
      <div className="chuyen">
        <button className="xb-nut" disabled={i <= 0} onClick={() => onChon(hangDs[i - 1].ma)} aria-label="Cửa hàng xếp trên">‹</button>
        <button className="xb-nut" disabled={i < 0 || i >= hangDs.length - 1} onClick={() => onChon(hangDs[i + 1].ma)} aria-label="Cửa hàng xếp dưới">›</button>
      </div>
    </div>);
  if (!d) return <div className="xbc">{dau}<div className="xb-dang">Đang tải hồ sơ cửa hàng…</div></div>;

  const n = d.so_ngay || 1;
  const coKy0 = String(d.tu0) <= String(d.den0);
  const tq = d.tq;
  const tonTong = sp.reduce((s, x) => s + Math.max(0, x.ton), 0);
  const dem = Object.fromEntries(SB_THU_TU.map((k) => [k, 0]));
  sp.forEach((x) => { dem[x.st] += 1; });
  const tonKhong = sp.filter((x) => x.st === 'khong').reduce((s, x) => s + x.ton, 0);
  const qq = kd(q);
  const coSp = sp.filter((x) => (!loc || x.st === loc) && (!qq || kd(x.mm + ' ' + (spm[x.mm]?.[3] || '')).includes(qq)));
  const lay = { sb: (x) => x.sl30, du: (x) => (x.du === null ? Infinity : x.du), cu: (x) => (x.cuoi ? -soNgayGiua(x.cuoi, d.hn) : -9999),
    kv: (x) => x.kvTb, mm: (x) => x.mm, gny: (x) => x.gny || 0, st: (x) => SB_THU_TU.indexOf(x.st) };
  const dsSp = kieu === 'bang' ? sapXep(coSp, sx, lay)
    : sapXep(coSp, sxk === 'du' ? { k: 'du', tang: true } : sxk === 'cu' ? { k: 'cu', tang: false } : { k: sxk, tang: false }, lay);
  const hinhCua = (x) => spm[x.mm]?.[0] || x.hinh;

  const tongDtSp = sp.reduce((s, x) => s + Math.max(0, x.dt), 0);
  const top = [...sp].filter((x) => x.dt > 0).sort((a, b) => b.dt - a.dt).slice(0, 10);
  const phanTop = tongDtSp > 0 ? Math.round(top.reduce((s, x) => s + x.dt, 0) / tongDtSp * 100) : 0;
  const gia = Object.fromEntries((d.gia || []).map(([k, s, t]) => [k, { sl: s, dt: t }]));
  const theoGio = n === 1;
  const cot = theoGio
    ? Array.from({ length: 15 }, (_, h) => h + 8).map((h) => { const x = d.gio.find((g) => g[0] === h); return [h, x ? x[1] : 0, x ? Number(x[2]) : 0]; })
    : d.ngay.map((x) => [x[0], x[1], Number(x[2])]);

  return (
    <div className="xbc">
      {dau}
      <div className="xb-kpis xbc-kpi6">
        <div className="xb-kpi chinh"><small>Doanh thu · {kyNhan}</small><b title={fmt(tq.dt) + 'đ'}>{tien(tq.dt)}</b>
          <em>TB {tien(tq.dt / n)}/ngày <Tang a={tq.dt} b={tq.dt0} co={coKy0} />{coKy0 && tq.dt0 > 0 ? ` · kỳ trước ${tien(tq.dt0)}` : ''}</em></div>
        <div className="xb-kpi"><small>Sản phẩm bán</small><b>{fmt(tq.sl)}</b>
          <em>TB {fmtTb(tq.sl / n)}/ngày <Tang a={tq.sl} b={tq.sl0} co={coKy0} />{tq.tra > 0 ? ` · đã trừ ${fmt(tq.tra)} trả` : ''}</em></div>
        <div className="xb-kpi"><small>Đơn hàng</small><b>{fmt(tq.don)}</b>
          <em>TB {fmtTb(tq.don / n)}/ngày · {tq.don > 0 ? tien(tq.dt / tq.don) : '—'}/đơn · {tq.sl > 0 ? tien(tq.dt / tq.sl) : '—'}/sp</em></div>
        <div className="xb-kpi"><small>Tồn tại cửa hàng</small><b>{fmt(tonTong)}</b>
          <em>{fmt(sp.filter((x) => x.ton > 0).length)} mẫu · đủ bán ≈ {chuDu(duBan(tonTong, tq.sl30))}</em></div>
        <button className={'xb-kpi do' + (loc === 'dut' ? ' on' : '')} onClick={() => setLoc(loc === 'dut' ? '' : 'dut')}>
          <small>Mẫu hết hàng</small><b>{fmt(dem.dut)}</b><em>đang bán mà hết tồn · bấm để lọc</em></button>
        <button className={'xb-kpi' + (loc === 'khong' ? ' on' : '')} onClick={() => setLoc(loc === 'khong' ? '' : 'khong')}>
          <small>Mẫu không bán 30 ngày</small><b>{fmt(dem.khong)}</b><em>{fmt(tonKhong)} sp nằm kho · bấm để lọc</em></button>
      </div>

      <section className="xb-the">
        <div className="xb-the-dau"><h2>Doanh thu gồm gì</h2></div>
        <div className="xbc-gom">
          <div>
            <CoCau tieuDe="Theo ngành" tong={tq.dt}
              ds={(d.nganh || []).map(([k, s, t]) => [k, (NGANH[k] || NGANH['?'])[0], Number(t), (NGANH[k] || NGANH['?'])[1], s])} />
            <CoCau tieuDe="Theo giá bán" tong={tq.dt}
              ds={['chinh', 'sale', 'tang'].filter((k) => gia[k]).map((k) => [k, LOAI_GIA[k][0], Number(gia[k].dt), LOAI_GIA[k][1], gia[k].sl])} />
            {gia.tang?.sl > 0 && <p className="xb-ghi">Kèm {fmt(gia.tang.sl)} hàng tặng 0đ (túi, bao…).</p>}
          </div>
          <div>
            <h3 className="xbc-h3">{theoGio ? 'Doanh thu theo giờ' : 'Doanh thu theo ngày'}</h3>
            {cot.some((x) => x[2] > 0) ? <CotDt ds={cot} tieuDe={theoGio ? 'Doanh thu theo giờ' : 'Doanh thu theo ngày'}
              nhan={(k, dai) => (theoGio ? k + (dai ? ' giờ' : 'h') : dai ? ddmm(k) : (cot.length > 16 && Number(k.slice(8, 10)) % 5 !== 1 ? '' : ddmm(k)))} />
              : <p className="xb-mo">Kỳ này chưa có doanh thu.</p>}
          </div>
        </div>
        {top.length > 0 && <>
          <h3 className="xbc-h3">Mẫu mang doanh thu nhiều nhất <small>{top.length} mẫu đầu = {phanTop}% doanh thu cửa hàng</small></h3>
          <ol className="xbc-top">
            {top.map((x, k) => (
              <li key={x.mm}><button onClick={() => setMo(x)}>
                <em>{k + 1}</em><span className="anh"><Anh url={hinhCua(x)} ma={x.mm} /></span>
                <span className="ten"><b>{x.mm}</b><small>{fmt(x.sl)} sp · {x.gny ? tien(x.gny) : ''}</small></span>
                <span className="vach"><i style={{ width: (x.dt / top[0].dt * 100) + '%' }} /></span>
                <strong>{tien(x.dt)}<small>{Math.round(x.dt / Math.max(1, tq.dt) * 100)}%</small></strong>
              </button></li>))}
          </ol>
        </>}
      </section>

      <section className="xb-the">
        <div className="xb-the-dau"><h2>Sức bán từng mẫu</h2><span className="xb-dem">{fmt(coSp.length)} / {fmt(sp.length)} mẫu</span></div>
        <div className="xbc-loc" role="group" aria-label="Lọc theo sức bán">
          <button className={'xb-chip' + (!loc ? ' on' : '')} onClick={() => setLoc('')}>Tất cả <em>{fmt(sp.length)}</em></button>
          {SB_THU_TU.filter((k) => dem[k] > 0).map((k) => (
            <button key={k} className={'xb-chip' + (loc === k ? ' on' : '')} onClick={() => setLoc(loc === k ? '' : k)} title={SB[k][1]}>
              <i className={'xbc-cham s-' + k} />{SB[k][0]} <em>{fmt(dem[k])}</em></button>))}
        </div>
        <div className="xb-cc-thanh">
          {!hep && <div className="xb-seg" role="group" aria-label="Kiểu xem">
            {[['the', 'Thẻ'], ['bang', 'Bảng']].map(([k, t]) => <button key={k} className={kieu === k ? 'on' : ''} onClick={() => setKieu(k)}>{t}</button>)}
          </div>}
          {kieu === 'the' && <><span className="xb-dem">Xếp theo</span>
            <Sel value={sxk} onChange={setSxk} options={SX_SP.map(([k, t]) => ({ value: k, label: t }))} /></>}
          {kieu === 'the' && CoHinh && <CoHinh co={co} doi={doi} />}
        </div>
        <p className="xb-ghi xbc-cg">Sức bán = số bán 30 ngày gần nhất (đến hôm nay) chia 30. Đủ bán = tồn ÷ sức bán.
          {' '}<b className="s-sap">Sắp hết</b> ≤ {NGUONG_SAP} ngày · <b className="s-on">Bán ổn</b> {NGUONG_SAP + 1}–{NGUONG_CHAM} ngày · <b className="s-cham">Bán chậm</b> &gt; {NGUONG_CHAM} ngày.
          {' '}▲▼ KV = so với trung bình 1 cửa hàng trong khu vực có mẫu này.</p>

        {kieu === 'the' ? (
          <div className="xbc-luoi">
            {dsSp.map((x) => (
              <button key={x.mm} className={'xbc-o s-' + x.st} onClick={() => setMo(x)}
                aria-label={`${x.mm}: ${SB[x.st][0]}, tồn ${x.ton}, bán 30 ngày ${x.sl30}, doanh thu kỳ ${fmt(x.dt)} đồng`}>
                <span className="tren"><i className={'xbc-sb s-' + x.st}>{SB[x.st][0]}</i>{hangDt[x.mm] && <em title="Hạng doanh thu trong cửa hàng">#{hangDt[x.mm]}</em>}</span>
                <span className="anh"><Anh url={hinhCua(x)} ma={x.mm} /></span>
                <span className="than">
                  <span className="d1"><b>{x.mm}</b>{x.gny > 0 && <small>{tien(x.gny)}</small>}</span>
                  <Spark v={x.spark} />
                  <span className="d2"><strong>{fmtTb(x.tb)}</strong><small>/ngày</small><SoKv a={x.tb} b={x.kvTb} /></span>
                  <span className="d3">Tồn <b>{fmt(Math.max(0, x.ton))}</b> · đủ <b>{chuDu(x.du)}</b></span>
                  <span className="d4">Kỳ: <b>{fmt(x.sl)}</b> sp · <b>{tien(x.dt)}</b></span>
                </span>
              </button>))}
            {!dsSp.length && <p className="xb-mo">Không có mẫu nào khớp.</p>}
          </div>
        ) : (
          <div className="xbc-bang-o">
            <table className="xbc-bang sp">
              <colgroup>{[5, 14, 9, 8, 6, 7, 9, 8, 7, 8, 9, 10].map((w, k) => <col key={k} style={{ width: w + '%' }} />)}</colgroup>
              <thead><tr>
                <th className="anh" />
                <Th k="mm" sx={sx} onSx={setSx} trai>Mẫu</Th>
                <Th k="st" sx={sx} onSx={setSx}>Sức bán</Th>
                <Th k="gny" sx={sx} onSx={setSx}>Giá niêm yết</Th>
                <Th k="ton" sx={sx} onSx={setSx}>Tồn</Th>
                <Th k="sl" sx={sx} onSx={setSx}>Bán kỳ</Th>
                <Th k="dt" sx={sx} onSx={setSx}>Doanh thu kỳ</Th>
                <Th k="sb" sx={sx} onSx={setSx} title="Bán 30 ngày gần nhất">Bán 30 ngày</Th>
                <Th k="sb" sx={sx} onSx={setSx}>TB / ngày</Th>
                <Th k="du" sx={sx} onSx={setSx}>Đủ bán</Th>
                <Th k="kv" sx={sx} onSx={setSx} title="TB/ngày của 1 cửa hàng trong khu vực có mẫu này">TB khu vực</Th>
                <Th k="cu" sx={sx} onSx={setSx}>Bán gần nhất</Th>
              </tr></thead>
              <tbody>
                <tr className="tong">
                  <td /><td className="trai">Tổng {fmt(coSp.length)} mẫu</td><td />
                  <td /><td>{fmt(coSp.reduce((s, x) => s + Math.max(0, x.ton), 0))}</td>
                  <td>{fmt(coSp.reduce((s, x) => s + x.sl, 0))}</td><td><b>{tien(coSp.reduce((s, x) => s + x.dt, 0))}</b></td>
                  <td>{fmt(coSp.reduce((s, x) => s + x.sl30, 0))}</td><td>{fmtTb(coSp.reduce((s, x) => s + x.sl30, 0) / 30)}</td>
                  <td>{chuDu(duBan(coSp.reduce((s, x) => s + Math.max(0, x.ton), 0), coSp.reduce((s, x) => s + x.sl30, 0)))}</td><td /><td />
                </tr>
                {dsSp.map((x) => (
                  <tr key={x.mm} onClick={() => setMo(x)} tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') setMo(x); }}>
                    <td className="anh"><Anh url={hinhCua(x)} ma={x.mm} /></td>
                    <td className="trai ten"><b>{x.mm}</b><small>{(NGANH[x.ng] || NGANH['?'])[0]}</small></td>
                    <td><i className={'xbc-sb s-' + x.st}>{SB[x.st][0]}</i></td>
                    <td>{x.gny > 0 ? fmt(x.gny) : '—'}</td>
                    <td>{fmt(Math.max(0, x.ton))}</td><td>{fmt(x.sl)}</td><td>{fmt(x.dt)}</td>
                    <td>{fmt(x.sl30)}</td><td><b className="hong">{fmtTb(x.tb)}</b></td><td>{chuDu(x.du)}</td>
                    <td>{x.kvTb > 0 ? <SoKv a={x.tb} b={x.kvTb} /> : '—'}</td>
                    <td>{x.cuoi ? (soNgayGiua(x.cuoi, d.hn) === 0 ? 'Hôm nay' : soNgayGiua(x.cuoi, d.hn) === 1 ? 'Hôm qua' : ddmm(x.cuoi)) : '> 120 ngày'}</td>
                  </tr>))}
              </tbody>
            </table>
          </div>)}
      </section>

      {mo && <MauCh x={mo} d={d} spm={spm} hinh={hinhCua(mo)} hang={hangDt[mo.mm]} onDong={() => setMo(null)} onMo={onMo} />}
    </div>);
}

// ---------- 3) Chi tiết 1 mẫu tại cửa hàng: từng size + so khu vực ----------
function MauCh({ x, d, spm, hinh, hang, onDong, onMo }) {
  useEffect(() => {
    const h = (e) => { if (e.key === 'Escape') onDong(); };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  }, [onDong]);
  const ten = spm[x.mm]?.[3];
  const size = (ma) => { const k = ma.indexOf(x.mm); const r = (k >= 0 ? ma.slice(k + x.mm.length) : ma).replace(/^[-.]/, ''); return r || 'Một cỡ'; };
  const ngayCuoi = x.cuoi ? soNgayGiua(x.cuoi, d.hn) : null;
  return createPortal(
    <div className="xb-hoi-nen" onClick={onDong}>
      <div className="xbc-mau" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={'Mẫu ' + x.mm + ' tại ' + d.ch.ten}>
        <div className="dau">
          <span className="anh"><Anh url={hinh} ma={x.mm} /></span>
          <div><h3>{x.mm}</h3>{ten && <p>{ten}</p>}
            <p><i className={'xbc-sb s-' + x.st}>{SB[x.st][0]}</i> <small>{SB[x.st][1]}</small></p>
            <p className="phu">{d.ch.ten}{x.gny > 0 ? ` · giá niêm yết ${fmt(x.gny)}đ` : ''}{hang ? ` · hạng ${hang} doanh thu tại cửa hàng` : ''}</p></div>
          <button className="xb-nut" onClick={onDong} aria-label="Đóng">×</button>
        </div>
        <div className="so6">
          <div><small>Tồn</small><b>{fmt(Math.max(0, x.ton))}</b></div>
          <div><small>Bán kỳ</small><b>{fmt(x.sl)}</b><em>{tien(x.dt)}</em></div>
          <div><small>Bán 30 ngày</small><b>{fmt(x.sl30)}</b></div>
          <div className="hong"><small>TB / ngày</small><b>{fmtTb(x.tb)}</b></div>
          <div><small>Đủ bán</small><b>{chuDu(x.du)}</b></div>
          <div><small>Bán gần nhất</small><b>{ngayCuoi === null ? '—' : ngayCuoi === 0 ? 'Hôm nay' : ngayCuoi === 1 ? 'Hôm qua' : ddmm(x.cuoi)}</b>
            {ngayCuoi === null ? <em>trên 120 ngày chưa bán</em> : ngayCuoi > 1 && <em>{ngayCuoi} ngày trước</em>}</div>
        </div>
        <h4>Bán từng ngày — 30 ngày gần nhất</h4>
        <Spark v={x.spark} cao={54} />
        <div className="truc"><span>{ddmm(luiNgay(d.hn, 29))}</span><span>Hôm nay</span></div>
        <h4>Từng size / màu tại cửa hàng</h4>
        <div className="xbc-cuon"><table className="xbc-bang nho">
          <colgroup>{[17, 9, 10, 12, 12, 18, 22].map((w, k) => <col key={k} style={{ width: w + '%' }} />)}</colgroup>
          <thead><tr><th className="trai">Size</th><th>Tồn</th><th>Bán kỳ</th><th>Bán 30 ngày</th><th>TB / ngày</th><th>Đủ bán</th><th>Tình trạng</th></tr></thead>
          <tbody>{x.sizes.map(([ma, ton, sl, sl30]) => {
            const st = sucBan(ton, sl30);
            return <tr key={ma}><td className="trai"><b>{size(ma)}</b><small>{ma}</small></td><td>{fmt(ton)}</td><td>{fmt(sl)}</td><td>{fmt(sl30)}</td>
              <td>{fmtTb(sl30 / 30)}</td><td>{chuDu(duBan(ton, sl30))}</td><td><i className={'xbc-sb s-' + st}>{SB[st][0]}</i></td></tr>;
          })}</tbody>
        </table></div>
        <h4>So với khu vực {d.ch.kv}</h4>
        {x.kvCh > 0 ? (
          <p className="kv">{fmt(x.kvCh)}/{fmt(d.ch.so_ch_kv)} cửa hàng đang có hoặc đã bán mẫu này · tổng tồn khu vực <b>{fmt(x.kvTon)}</b> · bán 30 ngày <b>{fmt(x.kvSl30)}</b>
            {' '}· TB <b>{fmtTb(x.kvTb)}</b>/ngày mỗi cửa hàng. Cửa hàng này <b>{fmtTb(x.tb)}</b>/ngày
            {x.kvTb > 0 ? <> — {x.tb >= x.kvTb ? 'cao hơn' : 'thấp hơn'} trung bình <b>{Math.abs(Math.round((x.tb / x.kvTb - 1) * 100))}%</b></> : null}.</p>
        ) : <p className="kv">Khu vực chưa có cửa hàng nào khác có mẫu này.</p>}
        <div className="cuoi"><button className="xb-chip" onClick={() => { onDong(); onMo(x.mm); }}>Xem mẫu này trên toàn hệ thống ›</button></div>
      </div>
    </div>, document.body);
}
