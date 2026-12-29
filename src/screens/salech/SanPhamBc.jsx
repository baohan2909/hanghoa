// =====================================================================================================
// NEW - 3.212.0: SALE CỬA HÀNG › SẢN PHẨM theo khuôn "Sản phẩm" của Theo dõi hàng bán (khu vực) — SQL 349 · fn_sale_ch_bc_sp
//   Theo MẪU, chỉ tính số bán từ ngày triển khai của từng cửa hàng · so với kỳ trước cùng số ngày.
//   3 kiểu xem: Thẻ số liệu (hình · số bán · tăng giảm · xu hướng · tỷ trọng theo khu vực · cửa hàng bán nhiều nhất · tồn)
//               · Lưới hình · Bảng. Lọc: loại hàng (sale / thường), ngành, tìm mã; sắp xếp như khu vực.
//   3.258.0: nón vải gom theo mẫu, bỏ màu và size (mẫu có cả màu sale lẫn màu thường thì phần sale là dòng "… · sale" — SQL 461); thêm lọc nhóm cấp 3.
//   Bấm một mẫu → chi tiết: từng cửa hàng + từng mã (size) — fn_sale_ch_bc_sp_ct.
// =====================================================================================================
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Sel } from '../../lib/ui.jsx';
import { tien, Doi, Th, sapXep, tyLe } from './DoanhThu.jsx';
import { ChonNhom, OTim, khopTim, nhomN3 } from '../bcdt/LocHang.jsx';
import { useBangXem, NutBang } from '../bcdt/BangXem.jsx';
import TyTrong, { BonDong } from '../bcdt/TyTrong.jsx';
import { MAU as MAU_BC } from '../bcdt/chung.js';

const n0 = (v) => Number(v) || 0;
const fmt = (n) => Number(n || 0).toLocaleString('vi-VN');
const fmtTb = (v) => Number(v || 0).toLocaleString('vi-VN', { maximumFractionDigits: v >= 10 ? 0 : v >= 1 ? 1 : 2 });
const giaGon = (v) => Math.round(Number(v || 0) / 1000).toLocaleString('vi-VN');   // NEW - 3.212.1: nghìn đồng
export const NGANH = { BH: 'Mũ bảo hiểm', NV: 'Nón vải', PK: 'Phụ kiện' };
// màu khu vực — thứ tự cố định, không đổi theo số liệu
const KV_MAU = [['Hà Nội', '#5B6474'], ['Bắc Trung Bộ', '#1E5F63'], ['Trung Tây Nguyên', '#3FB6A8'], ['Đông Nam Bộ', '#CBA45A'], ['Hồ Chí Minh', '#D9822B'], ['Tây Nam Bộ', '#D6006C']];
const mauKv = (k) => KV_MAU.find((x) => x[0] === k)?.[1] || '#B9C0CB';
const SX = [
  { value: 'nhieu', label: 'Bán nhiều nhất' }, { value: 'dt', label: 'Doanh thu cao nhất' }, { value: 'tang', label: 'Tăng mạnh nhất' },
  { value: 'giam', label: 'Giảm mạnh nhất' }, { value: 'it', label: 'Bán ít nhất' }, { value: 'ton', label: 'Tồn nhiều nhất' },
  { value: 'du', label: 'Sắp hết hàng' }, { value: 'ma', label: 'Theo mã' }];

// mảng máy chủ → đối tượng
const doc = (r, nNgay) => {
  const [mm, ng, hinh, sl, dt, sl0, chuoi, kv, topTen, topSl, sale, g1, g2, goc, soCh, ton, soChTon, kho, soMa, n3] = r;
  const tb = n0(sl) / Math.max(1, nNgay);
  return { mm, ng, hinh, n3, sl: n0(sl), dt: n0(dt), sl0: n0(sl0), chuoi: chuoi || [], kv: kv || {}, topTen, topSl: n0(topSl), sale: !!sale, g1: n0(g1), g2: n0(g2), goc: n0(goc),
    soCh: n0(soCh), ton: n0(ton), soChTon: n0(soChTon), kho: n0(kho), soMa: n0(soMa), tb, du: tb > 0 ? n0(ton) / tb : null, doi: tyLe(n0(sl), n0(sl0)) };
};

function Anh({ url, ma }) {
  const [loi, setLoi] = useState(false);
  if (!url || loi) return <span className="xb-khong-anh"><b>{ma}</b></span>;
  return <img src={url} alt={ma} loading="lazy" decoding="async" onError={() => setLoi(true)} />;
}
function Gia({ x }) {
  if (!x.sale) return x.goc ? <span className="sc5-gia">{giaGon(x.goc)}</span> : null;
  return <span className="sc5-gia sale"><small>Sale</small><b>{x.g1 === x.g2 ? giaGon(x.g1) : `${giaGon(x.g1)}–${giaGon(x.g2)}`}</b>{x.goc > x.g2 && <s>{giaGon(x.goc)}</s>}</span>;
}
const pt1 = (a, b) => (n0(b) > 0 ? (a / b * 100).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) + '%' : '—');
const chuDu = (v) => (v === null ? '—' : v > 365 ? 'trên 1 năm' : fmt(Math.max(1, Math.round(v))) + ' ngày');
// tăng / giảm so kỳ trước — kỳ trước chưa bán mà kỳ này có bán thì ghi "Mới" (như khu vực)
const DoiSp = ({ sl, sl0, nho }) => (n0(sl0) <= 0 && n0(sl) > 0 ? <span className={'sc5-doi sc5-sp-moi' + (nho ? ' nho' : '')}>Mới</span> : <Doi v={tyLe(n0(sl), n0(sl0))} nho={nho} />);

function TheSp({ x, hang, onMo }) {
  const kv = Object.entries(x.kv).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const tong = kv.reduce((s, [, v]) => s + v, 0) || 1;
  const mx = Math.max(1, ...x.chuoi);
  return (
    <button className="xb-sp sc5-sp" onClick={() => onMo(x.mm)} aria-label={`${x.mm}: bán ${fmt(x.sl)} sản phẩm`} title={`${x.mm} · ${x.n3 || NGANH[x.ng] || 'Khác'}`}>
      <span className="anh"><Anh url={x.hinh} ma={x.mm} />{hang ? <em>{hang}</em> : null}</span>
      <span className="sp-tt">
        <span className="d1"><b>{x.mm}</b><strong>{fmt(x.sl)}</strong></span>
        <span className="d2"><Gia x={x} /><DoiSp sl={x.sl} sl0={x.sl0} nho /></span>
        {x.chuoi.length >= 3 && <span className="xh" aria-hidden="true">{x.chuoi.map((v, i) => <i key={i} style={{ height: `${Math.max(8, (v / mx) * 100)}%` }} className={v ? '' : 'k'} />)}</span>}
        {kv.length > 0 && <>
          <span className="tr" aria-hidden="true">{kv.map(([k, v]) => <i key={k} style={{ width: `${v / tong * 100}%`, background: mauKv(k) }} />)}</span>
          <span className="d3">{kv.slice(0, 3).map(([k, v]) => <span key={k}><i style={{ background: mauKv(k) }} />{k} {Math.round(v / tong * 100)}%</span>)}</span>
        </>}
        {x.topTen && <span className="d4">Bán nhiều nhất: <b>{x.topTen}</b> ({fmt(x.topSl)})</span>}
        <span className="d4 sc5-sp-ton" title={`Tồn tại ${fmt(x.soChTon)} cửa hàng`}>Tồn tại cửa hàng <b>{fmt(x.ton)}</b> · đủ bán <b className={x.du !== null && x.du <= 7 ? 'do' : ''}>{x.sl ? chuDu(x.du) : 'chưa bán'}</b></span>
      </span>
    </button>);
}

export default function SanPhamBc({ d, goiCt }) {
  const nNgay = d.so_ngay || 1;
  const [kieu, setKieu] = useState('the');
  const [sx, setSx] = useState('nhieu');
  const [sxB, setSxB] = useState({ k: 'sl', tang: false });
  const [loai, setLoai] = useState('');
  const [ng, setNg] = useState('');
  const [q, setQ] = useState('');
  const [n3, setN3] = useState([]);
  const [mo, setMo] = useState(null);
  const [gioi, setGioi] = useState(90);
  const canh = useRef(null);
  const bx = useBangXem('cd_sp', 'Chiến dịch sale: sản phẩm', { an: ['Doanh thu / ngày', '% số lượng', '% doanh thu', 'Số lượng kỳ trước', 'TB 1 sản phẩm', 'Cửa hàng bán nhiều nhất'], truoc: () => setGioi(99999) });
  const tat = useMemo(() => (d.ds || []).map((r) => doc(r, nNgay)), [d, nNgay]);
  const locTru = useMemo(() => tat.filter((x) => (!loai || (loai === 'sale' ? x.sale : !x.sale)) && (!ng || x.ng === ng) && khopTim(q, x)), [tat, loai, ng, q]);   // mọi bộ lọc trừ nhóm cấp 3
  const dsN3 = useMemo(() => nhomN3(locTru, (x) => x.sl), [locTru]);
  const loc = useMemo(() => (n3.length ? locTru.filter((x) => n3.includes(x.n3 || 'Chưa rõ nhóm')) : locTru), [locTru, n3]);
  const ds = useMemo(() => {
    const a = [...loc];
    const f = { nhieu: (x) => x.sl, dt: (x) => x.dt, tang: (x) => x.sl - x.sl0, giam: (x) => x.sl0 - x.sl, it: (x) => -x.sl, ton: (x) => x.ton, du: (x) => (x.du === null ? -1e9 : -x.du) }[sx];
    if (sx === 'ma') a.sort((x, y) => x.mm.localeCompare(y.mm, 'vi'));
    else a.sort((x, y) => f(y) - f(x) || x.mm.localeCompare(y.mm, 'vi'));
    return a;
  }, [loc, sx]);
  useEffect(() => { setGioi(90); }, [ds, kieu]);
  useEffect(() => {
    const el = canh.current; if (!el) return undefined;
    const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) setGioi((v) => v + 90); }, { rootMargin: '1200px 0px' });
    io.observe(el); return () => io.disconnect();
  }, [ds, kieu]);
  // NEW - 3.232.0: ô tổng chỉ cộng nón (bỏ phụ kiện) — trừ khi đang lọc riêng ngành Phụ kiện; danh sách vẫn hiện phụ kiện có tiền (kính, lưới…)
  //   doanh thu vẫn cộng cả tiền phụ kiện (khớp thẻ Doanh thu); giá bán TB / sản phẩm chỉ tính nón
  const T = loc.reduce((s, x) => { const c = ng === 'PK' || x.ng !== 'PK'; return { sl: s.sl + (c ? x.sl : 0), sl0: s.sl0 + (c ? x.sl0 : 0), dt: s.dt + x.dt, dtn: s.dtn + (c ? x.dt : 0), ton: s.ton + (c ? x.ton : 0), sale: s.sale + (x.sale ? x.sl : 0) }; }, { sl: 0, sl0: 0, dt: 0, dtn: 0, ton: 0, sale: 0 });
  const max = Math.max(1, ...ds.map((x) => x.sl));
  const kvCo = useMemo(() => KV_MAU.filter(([k]) => tat.some((x) => x.kv[k] > 0)), [tat]);
  const bang = sapXep(loc, sxB, { mm: (x) => x.mm, gia: (x) => (x.sale ? x.g1 : x.goc), gtb: (x) => (x.sl > 0 ? x.dt / x.sl : null) });
  const xem = (kieu === 'bang' ? bang : ds).slice(0, gioi);
  // 3.266.0: bốn nhóm hàng và tỷ trọng theo ngành hàng cấp 3, theo giá bán — cộng từ đúng các mẫu đang lọc
  const nonLoc = useMemo(() => loc.filter((x) => x.ng !== 'PK'), [loc]);
  const cc = useMemo(() => [['BH', 'C'], ['BH', 'S'], ['NV', 'C'], ['NV', 'S']].map(([g, c]) => nonLoc.filter((x) => x.ng === g && x.sale === (c === 'S')).reduce((s, x) => ({ ...s, sl: s.sl + x.sl, dt: s.dt + x.dt, ton: s.ton + x.ton }), { ng: g, cs: c, sl: 0, dt: 0, ton: 0 })).filter((r) => r.sl || r.ton), [nonLoc]);
  const gom = (khoa) => ['BH', 'NV'].map((g) => { const m = new Map(); nonLoc.filter((x) => x.ng === g).forEach((x) => { const [k, dau] = khoa(x), a = m.get(k) || { k, ...dau, sl: 0, dt: 0, sl0: 0, ton: 0, dt_s: 0 }; a.sl += x.sl; a.dt += x.dt; a.sl0 += x.sl0; a.ton += x.ton; if (x.sale) a.dt_s += x.dt; m.set(k, a); }); return { g, ds: [...m.values()].filter((r) => r.sl || r.ton) }; });
  const theoN3 = useMemo(() => gom((x) => { const t = x.n3 || 'Chưa rõ nhóm'; return [t, { ten: t }]; }), [nonLoc]);   // eslint-disable-line react-hooks/exhaustive-deps
  const theoGia = useMemo(() => gom((x) => { const v = x.sale ? x.g1 : x.goc; return [v + (x.sale ? 'S' : 'C'), { ten: v ? giaGon(v) : 'Chưa có giá', xep: v * 10 + (x.sale ? 1 : 0), nhan: x.sale ? 'sale' : 'chính', mau: x.sale ? (x.ng === 'NV' ? MAU_BC.nvS : MAU_BC.bhS) : x.ng === 'NV' ? MAU_BC.nvC : MAU_BC.bhC }]; }).map((n) => ({ ...n, ds: n.ds.map(({ dt_s, ...r }) => r) })), [nonLoc]);   // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="sc5-trang">
      <div className="sc5-kpi sc5-sp-kpi">
        <div className="sc5-k chinh"><span>Sản phẩm bán ra</span><b>{fmt(T.sl)}</b><em>{fmt(loc.filter((x) => x.sl > 0).length)} mẫu có bán · TB {fmtTb(T.sl / nNgay)} / ngày{ng !== 'PK' && <BonDong cc={cc} so={(r) => fmt(r.sl)} v={(r) => r.sl} />}</em></div>
        <div className="sc5-k"><span>So với kỳ trước</span><b className="sc5-k-doi"><Doi v={tyLe(T.sl, T.sl0)} /></b><em>Kỳ trước {fmt(T.sl0)} sản phẩm</em></div>
        <div className="sc5-k"><span>Doanh thu</span><b>{tien(T.dt)}</b><em>TB {tien(T.dt / nNgay)} / ngày · giá bán TB {T.sl ? tien(T.dtn / T.sl) : '—'} / sản phẩm{ng !== 'PK' && <BonDong cc={cc} so={(r) => tien(r.dt)} v={(r) => r.dt} />}</em></div>
        <div className="sc5-k"><span>Hàng sale chiến dịch</span><b>{fmt(T.sale)}</b><em>{T.sl ? Math.round(T.sale / T.sl * 100) : 0}% số lượng bán · {fmt(loc.filter((x) => x.sale && x.sl > 0).length)} mẫu</em></div>
        <div className="sc5-k"><span>Tồn tại cửa hàng</span><b>{fmt(T.ton)}</b><em>Đủ bán ≈ {T.sl ? chuDu(T.ton / (T.sl / nNgay)) : '—'}{ng !== 'PK' && <BonDong cc={cc} so={(r) => fmt(r.ton)} v={(r) => r.ton} />}</em></div>
      </div>

      {ng !== 'PK' && nonLoc.length > 0 && (
        <div className="tyt-hai">
          <TyTrong id="cd_n3" tieu="Theo ngành hàng cấp 3" moTa="bấm một dòng để lọc" dau="ngành hàng" n={nNgay} coSo nhom={theoN3} bam={(k) => setN3(n3.includes(k) ? n3.filter((x) => x !== k) : [...n3, k])} dangChon={n3} an={['TB 1 sản phẩm', 'So kỳ trước']} />
          <TyTrong id="cd_gia" tieu="Theo giá bán" moTa="giá trên tem, tách giá sale và giá chính" dau="giá bán" n={nNgay} nhom={theoGia} sxDau="xep" sxTang />
        </div>)}

      <section className="sc5-khung">
        <div className="sc5-khung-dau sc5-sp-thanh">
          <div className="sc5-seg" role="group" aria-label="Kiểu xem">
            {[['the', 'Thẻ số liệu'], ['luoi', 'Lưới hình'], ['bang', 'Bảng']].map(([k, t]) => <button key={k} className={kieu === k ? 'on' : ''} onClick={() => setKieu(k)}>{t}</button>)}
          </div>
          {kieu !== 'bang' && <Sel value={sx} onChange={setSx} options={SX} />}
          <div className="sc5-seg" role="group" aria-label="Loại hàng">
            {[['', 'Tất cả hàng'], ['sale', 'Hàng sale'], ['thuong', 'Hàng thường']].map(([k, t]) => <button key={k || 'all'} className={loai === k ? 'on' : ''} onClick={() => setLoai(k)}>{t}</button>)}
          </div>
          <Sel value={ng} onChange={(v) => { setNg(v); setN3([]); }} options={[{ value: '', label: 'Tất cả ngành' }, ...Object.entries(NGANH).map(([k, t]) => ({ value: k, label: t }))]} />
          <ChonNhom n3={dsN3} chon={n3} dat={setN3} ng={ng} donVi="số lượng bán" />
          <OTim v={q} doi={setQ} cho={150} nhan="Tìm mã, nhóm cấp 3" />
          <span className="sc5-dem"><b>{fmt(loc.length)}</b> mẫu</span>
          {kieu === 'bang' && <NutBang b={bx} />}
        </div>
        {kieu === 'the' && kvCo.length > 1 && <div className="xb-cg sc5-cg">{kvCo.map(([k, m]) => <span key={k}><i style={{ background: m }} />{k}</span>)}<span className="mo">· thanh màu = tỷ trọng số bán theo khu vực</span></div>}

        {!ds.length ? <div className="sc5-trong">Không có mẫu nào khớp bộ lọc.</div>
          : kieu === 'the' ? <div className="xb-ds-sp">{xem.map((x, i) => <TheSp key={x.mm} x={x} hang={sx === 'nhieu' ? i + 1 : 0} onMo={setMo} />)}</div>
            : kieu === 'luoi' ? (
              <div className="xb-luoi hinh sc5-luoi">{xem.map((x) => (
                <button key={x.mm} className="xb-hinh" onClick={() => setMo(x.mm)} aria-label={`${x.mm}: ${fmt(x.sl)} sản phẩm`}>
                  <span className="anh"><Anh url={x.hinh} ma={x.mm} /></span>
                  <span className="sl">{fmt(x.sl)}</span>
                  <span className="duoi"><b>{x.mm}</b><DoiSp sl={x.sl} sl0={x.sl0} nho />
                    <span className="thanh"><i style={{ width: `${(x.sl / max) * 100}%` }} /></span></span>
                </button>))}</div>)
              : (
                <div className="sc5-bang-o keo" ref={bx.ref}>
                  <table className="sc5-bang sc5-spb">
                    <colgroup><col className="c-anh" /><col className="c-mm" />{Array.from({ length: 16 }, (_, i) => <col key={i} />)}</colgroup>
                    <thead><tr>
                      <th className="dinh d0" /><Th k="mm" sx={sxB} onSx={setSxB} trai cls="dinh dm">Mẫu</Th>
                      <Th k="gia" sx={sxB} onSx={setSxB}>Giá bán</Th><Th k="sl" sx={sxB} onSx={setSxB}>Số lượng bán</Th><Th k="tb" sx={sxB} onSx={setSxB}>TB / ngày</Th><Th k="sl" sx={{}} onSx={setSxB}>% số lượng</Th>
                      <Th k="doi" sx={sxB} onSx={setSxB}>So kỳ trước</Th><Th k="sl0" sx={sxB} onSx={setSxB}>Số lượng kỳ trước</Th><Th k="dt" sx={sxB} onSx={setSxB}>Doanh thu</Th><Th k="dt" sx={{}} onSx={setSxB}>Doanh thu / ngày</Th><Th k="dt" sx={{}} onSx={setSxB}>% doanh thu</Th>
                      <Th k="gtb" sx={sxB} onSx={setSxB}>TB 1 sản phẩm</Th><Th k="soCh" sx={sxB} onSx={setSxB}>Cửa hàng bán</Th><Th k="topSl" sx={sxB} onSx={setSxB}>Cửa hàng bán nhiều nhất</Th>
                      <Th k="ton" sx={sxB} onSx={setSxB}>Tồn tại cửa hàng</Th><Th k="soChTon" sx={sxB} onSx={setSxB}>Cửa hàng có tồn</Th>
                      <Th k="du" sx={sxB} onSx={setSxB} title="Tồn tại cửa hàng ÷ số bán TB / ngày">Đủ bán</Th><Th k="kho" sx={sxB} onSx={setSxB}>Kho tổng</Th>
                    </tr></thead>
                    <tbody>
                      <tr className="tong"><td className="dinh d0" /><td className="trai dinh dm"><b>Tổng {fmt(loc.length)} mẫu</b></td><td />
                        <td className="so dam">{fmt(T.sl)}</td><td className="so">{fmtTb(T.sl / nNgay)}</td><td className="so">100%</td><td><Doi v={tyLe(T.sl, T.sl0)} /></td><td className="so">{fmt(T.sl0)}</td><td className="so">{tien(T.dt)}</td><td className="so">{tien(T.dt / nNgay)}</td><td className="so">100%</td>
                        <td className="so">{T.sl ? tien(T.dtn / T.sl) : '—'}</td><td /><td /><td className="so">{fmt(T.ton)}</td><td /><td className="so">{T.sl ? chuDu(T.ton / (T.sl / nNgay)) : '—'}</td><td /></tr>
                      {xem.map((x) => (
                        <tr key={x.mm} onClick={() => setMo(x.mm)} tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') setMo(x.mm); }}>
                          <td className="anh dinh d0"><Anh url={x.hinh} ma={x.mm} /></td>
                          <td className="trai ten dinh dm"><b>{x.mm}</b><small>{x.n3 || NGANH[x.ng] || 'Khác'}{x.soMa ? ` · ${x.soMa} mã có bán` : ''}</small></td>
                          <td><Gia x={x} /></td><td className="so dam">{fmt(x.sl)}</td><td className="so">{fmtTb(x.tb)}</td><td className="so">{pt1(x.sl, T.sl)}</td><td><DoiSp sl={x.sl} sl0={x.sl0} /></td><td className="so">{fmt(x.sl0)}</td>
                          <td className="so">{x.dt ? tien(x.dt) : '—'}</td><td className="so">{x.dt ? tien(x.dt / nNgay) : '—'}</td><td className="so">{pt1(x.dt, T.dt)}</td><td className="so">{x.sl > 0 ? tien(x.dt / x.sl) : '—'}</td>
                          <td className="so">{fmt(x.soCh)}</td><td className="so">{x.topTen ? <>{x.topTen}<small className="sc5-phu">{fmt(x.topSl)} cái</small></> : '—'}</td><td className="so">{fmt(x.ton)}</td><td className="so">{fmt(x.soChTon)}</td>
                          <td className="so">{x.sl ? <span className={x.du !== null && x.du <= 7 ? 'sc5-the-so do' : ''}>{chuDu(x.du)}</span> : <span className="sc5-mo">chưa bán</span>}</td>
                          <td className="so">{fmt(x.kho)}</td>
                        </tr>))}
                    </tbody>
                  </table>
                </div>)}
        <div ref={canh} className="xb-canh" />
        <ul className="sc5-chu">
          <li>Số bán theo mẫu (mũ bảo hiểm gộp mọi size; nón vải gộp mọi màu, mọi size), chỉ tính từ ngày triển khai của từng cửa hàng; so kỳ trước = cùng số ngày liền trước. Túi giấy và hàng tặng không tính.</li>
          <li>Đủ bán = tồn tại các cửa hàng đang xem ÷ số bán TB / ngày. Kho tổng = tồn ở kho tổng. Bấm một mẫu để xem từng cửa hàng và từng size.</li>
        </ul>
      </section>
      {mo && <ChiTietSp x={tat.find((t) => t.mm === mo)} goiCt={goiCt} nNgay={nNgay} dong={() => setMo(null)} />}
    </div>);
}

function ChiTietSp({ x, goiCt, nNgay, dong }) {
  const [d, setD] = useState(null);
  const [loi, setLoi] = useState('');
  const [sx, setSx] = useState({ k: 'sl', tang: false });
  useEffect(() => { const h = (e) => { if (e.key === 'Escape') dong(); }; window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, [dong]);
  useEffect(() => { let s = true; goiCt(x.mm).then((v) => { if (s) setD(v); }, (e) => { if (s) setLoi(e.message || 'Không tải được'); }); return () => { s = false; }; }, [x.mm, goiCt]);
  const ch = (d?.ch || []).map((c) => ({ ...c, doi: tyLe(n0(c.sl), n0(c.sl0)), du: n0(c.sl) > 0 ? n0(c.ton) / (n0(c.sl) / Math.max(1, c.n || nNgay)) : null }));
  const dongCh = sapXep(ch, sx, { ten: (c) => c.ten });
  return createPortal(
    <div className="modal-nen" onClick={dong}>
      <div className="modal-hop sc5-ct" role="dialog" aria-label={'Chi tiết mẫu ' + x.mm} onClick={(e) => e.stopPropagation()}>
        <div className="sc5-ct-dau">
          <span className="anh"><Anh url={x.hinh} ma={x.mm} /></span>
          <div className="ten"><b>{x.mm}</b><span>{NGANH[x.ng] || 'Khác'} <Gia x={x} /></span></div>
          <button className="modal-x" onClick={dong} aria-label="Đóng">✕</button>
        </div>
        <div className="sc5-ct-than">
          <div className="sc5-kpi bon nho">
            <div className="sc5-k chinh"><span>Số lượng bán</span><b>{fmt(x.sl)}</b><em>TB {fmtTb(x.tb)} / ngày</em></div>
            <div className="sc5-k"><span>So với kỳ trước</span><b className="sc5-k-doi"><DoiSp sl={x.sl} sl0={x.sl0} /></b><em>Kỳ trước {fmt(x.sl0)} sản phẩm</em></div>
            <div className="sc5-k"><span>Tồn tại cửa hàng</span><b>{fmt(x.ton)}</b><em>{fmt(x.soChTon)} cửa hàng · đủ bán {x.sl ? chuDu(x.du) : '—'}</em></div>
            <div className="sc5-k"><span>Kho tổng</span><b>{fmt(x.kho)}</b><em>Doanh thu {tien(x.dt)}</em></div>
          </div>
          {loi && <div className="odn-bao do">Không tải được: {loi}</div>}
          {!d ? !loi && <div className="sc5-trong">Đang tải…</div> : (<>
            <h3 className="sc5-h3">{x.ng === 'NV' ? 'Theo màu và size' : 'Theo size'}</h3>
            <div className="sc5-bang-o">
              <table className="sc5-bang">
                <thead><tr><th className="trai">Mã</th><th>Giá sale</th><th>Số lượng bán</th><th>Tồn tại cửa hàng</th></tr></thead>
                <tbody>{d.ma.map((m) => (
                  <tr key={m.bc} className="khong-bam"><td className="trai"><b>{m.ma}</b><small className="sc5-phu">{m.bc}</small></td>
                    <td className="so">{m.gia_sale ? fmt(m.gia_sale) : '—'}</td><td className="so dam">{fmt(m.sl)}</td><td className="so">{fmt(m.ton)}</td></tr>))}</tbody>
              </table>
            </div>
            <h3 className="sc5-h3">Theo cửa hàng</h3>
            <div className="sc5-bang-o">
              <table className="sc5-bang">
                <thead><tr><Th k="ten" sx={sx} onSx={setSx} trai>Cửa hàng</Th><Th k="sl" sx={sx} onSx={setSx}>Số lượng bán</Th><Th k="doi" sx={sx} onSx={setSx}>So kỳ trước</Th>
                  <Th k="ton" sx={sx} onSx={setSx}>Tồn</Th><Th k="du" sx={sx} onSx={setSx}>Đủ bán</Th></tr></thead>
                <tbody>{dongCh.map((c) => (
                  <tr key={c.ma} className="khong-bam"><td className="trai"><b>{c.ten}</b><small className="sc5-phu">{c.kv}</small></td>
                    <td className="so dam">{fmt(c.sl)}</td><td><DoiSp sl={c.sl} sl0={c.sl0} /></td><td className="so">{fmt(c.ton)}</td>
                    <td className="so">{c.sl ? chuDu(c.du) : <span className="sc5-mo">chưa bán</span>}</td></tr>))}</tbody>
              </table>
            </div>
          </>)}
        </div>
      </div>
    </div>, document.body);
}
