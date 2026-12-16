// =====================================================================================================
// NEW - 3.205.0: SALE CỬA HÀNG — giao diện mới theo kiểu "Báo cáo DT" của màn Theo dõi hàng bán
//   TheDoanhSo : thẻ đầu màn — doanh số (số lớn hồng), hàng sale chiến dịch, hiệu quả riêng chiến dịch, cột doanh số từng ngày
//   BangNgay   : bảng cửa hàng × ngày — MỖI NGÀY 1 CỘT, các cột cuối là Tổng · TB / ngày · So kỳ trước · Tồn sale
//                ô đậm theo mức bán, ô sọc = trước ngày triển khai, vạch cam = ngày triển khai; nhóm theo khu vực có dòng cộng
//                kỳ dài hơn 16 ngày thì gộp theo tuần (có nút đổi lại theo ngày) — bảng luôn vừa màn hình, không kéo ngang
// Dữ liệu: fn_sale_ch_bao_cao → _fn_sale_ch_bc ('ch_ngay' thêm ở SQL 343)
// =====================================================================================================
import { useEffect, useMemo, useState } from 'react';
import { fmt, tien, tbN, ngayVN, n0, tinhTruocSau, tenNhomSale, MAU_SALE, MAU_KHAC } from './chung.jsx';

const THU = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const ngay = (iso) => new Date(iso + 'T00:00:00');
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const ddmm = (s) => (s ? s.slice(8, 10) + '/' + s.slice(5, 7) : '');
// số trong ô: doanh số tính bằng triệu (7,7 · 12 · 0,85), số lượng để nguyên
const soO = (v, tien_) => {
  if (!v) return '';
  if (!tien_) return fmt(v);
  const t = v / 1e6;
  return t.toLocaleString('vi-VN', { maximumFractionDigits: Math.abs(t) >= 10 ? 0 : Math.abs(t) >= 1 ? 1 : 2 });
};

function Tang({ a, b }) {
  if (!(n0(b) > 0)) return n0(a) > 0 ? <span className="xb-doi moi">Mới</span> : null;
  const p = Math.round((n0(a) - n0(b)) / n0(b) * 100);
  if (p === 0) return <span className="xb-doi bang">= kỳ trước</span>;
  return <span className={'xb-doi ' + (p > 0 ? 'len' : 'xuong')}>{p > 0 ? '▲' : '▼'} {Math.abs(p)}%</span>;
}

function useHep() {
  const q = '(max-width: 1000px)';
  const [hep, setHep] = useState(() => typeof window !== 'undefined' && window.matchMedia(q).matches);
  useEffect(() => { const m = window.matchMedia(q); const h = () => setHep(m.matches); m.addEventListener('change', h); return () => m.removeEventListener('change', h); }, []);
  return hep;
}

// ---------------------------------------------------------------- thẻ đầu màn
export function TheDoanhSo({ d, phamVi }) {
  const n = d.so_ngay || 1;
  const tq = d.tq || {}, tq0 = d.tq0 || {};
  const ts = useMemo(() => tinhTruocSau(d), [d]);
  const soCh = d.so_ch_chon || 1;
  const chBan = (d.theo_ch || []).filter((c) => n0(c.sl_sale) > 0).length;
  const tonSale = (d.theo_ch || []).reduce((s, c) => s + n0(c.ton_sale), 0);
  const duBan = n0(tq.sl_sale) > 0 ? Math.round(tonSale / (n0(tq.sl_sale) / n)) : null;
  const pSale = n0(tq.dt) > 0 ? n0(tq.dt_sale) / n0(tq.dt) : 0;
  const ngayDs = d.theo_ngay || [];
  const max = Math.max(1, ...ngayDs.map((r) => n0(r.dt)));
  const buoc = ngayDs.length > 40 ? 7 : ngayDs.length > 20 ? 3 : 1;
  const ch = ts.chenh;
  return (
    <section className="sc2-the">
      <div className="sc2-the-a">
        <small>Doanh số · {ddmm(d.tu)} – {ddmm(d.den)} · {n} ngày · {phamVi}</small>
        <b className="so" title={fmt(tq.dt) + 'đ'}>{tien(tq.dt)}</b>
        <span className="day">{fmt(tq.dt)}đ</span>
        <div className="tb"><span>TB <b>{tien(n0(tq.dt) / n)}</b>/ngày</span><Tang a={tq.dt} b={tq0.dt} />
          {n0(tq0.dt) > 0 && <em>kỳ trước {tien(tq0.dt)}</em>}</div>
        <p>{fmt(tq.sl)} sản phẩm · TB {tbN(tq.sl, n)}/ngày · TB {tien(n0(tq.dt) / n / soCh)}/cửa hàng/ngày</p>
      </div>
      <div className="sc2-the-b">
        <small>Hàng sale chiến dịch</small>
        <div className="hang"><b>{tien(tq.dt_sale)}</b><span>{Math.round(pSale * 100)}% doanh số</span><Tang a={tq.dt_sale} b={tq0.dt_sale} /></div>
        <div className="vach" title={`Hàng sale ${Math.round(pSale * 100)}% doanh số`}><i style={{ width: pSale * 100 + '%' }} /></div>
        <ul>
          <li><span>Số lượng sale</span><b>{fmt(tq.sl_sale)}</b><em>TB {tbN(tq.sl_sale, n)}/ngày</em></li>
          <li><span>Cửa hàng có bán sale</span><b>{chBan}/{d.so_ch_chon}</b><em>{fmt(tq.so_ma_ban)} mã sale có bán</em></li>
          <li><span>Tồn sale tại cửa hàng</span><b>{fmt(tonSale)}</b><em>{duBan ? `đủ bán ~${fmt(duBan)} ngày` : 'chưa bán'}</em></li>
        </ul>
      </div>
      <div className={'sc2-the-c' + (ch == null ? '' : ch >= 0 ? ' len' : ' xuong')}>
        <small>Hiệu quả riêng chiến dịch</small>
        <b>{ch == null ? '—' : `${ch >= 0 ? '+' : '−'}${Math.abs(ch).toLocaleString('vi', { maximumFractionDigits: 1 })}`}<span> điểm %</span></b>
        <ul>
          <li><span>Nhóm sale ({ts.ds.length} CH)</span><em>{tien(ts.nhom.tb_truoc)} → {ts.nhom.tb_sau == null ? '—' : tien(ts.nhom.tb_sau)}/CH/ngày</em>
            <strong className={ts.nhom.tang >= 0 ? 'len' : 'xuong'}>{ts.nhom.tang == null ? '—' : `${ts.nhom.tang >= 0 ? '+' : '−'}${Math.abs(ts.nhom.tang).toLocaleString('vi', { maximumFractionDigits: 1 })}%`}</strong></li>
          <li><span>Đối chứng ({fmt(ts.doiChung.so_ch)} CH)</span><em>{tien(ts.doiChung.tb_truoc)} → {ts.doiChung.tb_sau == null ? '—' : tien(ts.doiChung.tb_sau)}/CH/ngày</em>
            <strong className={ts.doiChung.tang >= 0 ? 'len' : 'xuong'}>{ts.doiChung.tang == null ? '—' : `${ts.doiChung.tang >= 0 ? '+' : '−'}${Math.abs(ts.doiChung.tang).toLocaleString('vi', { maximumFractionDigits: 1 })}%`}</strong></li>
        </ul>
        <p>Tăng trưởng doanh số TB/cửa hàng/ngày sau triển khai của nhóm sale, trừ đi tăng trưởng của các cửa hàng không tham gia.</p>
      </div>
      {ngayDs.length > 1 && (
        <div className="sc2-the-cot">
          <div className="cot" role="img" aria-label="Doanh số từng ngày">
            {ngayDs.map((r, i) => {
              const s = n0(r.dt_sale), k = n0(r.dt) - s; const t = ngay(r.ngay).getDay();
              return (
                <span key={r.ngay} className={'o' + (t === 0 || t === 6 ? ' cuoi-tuan' : '')}
                  title={`${THU[t]} ${ngayVN(r.ngay)}\nDoanh số ${fmt(r.dt)}đ · ${fmt(r.sl)} sp\nHàng sale ${fmt(r.dt_sale)}đ · ${fmt(r.sl_sale)} sp`}>
                  <em>{ngayDs.length <= 16 ? tien(r.dt) : ''}</em>
                  <span className="chong"><i style={{ height: (k / max * 100) + '%', background: MAU_KHAC }} /><i style={{ height: (s / max * 100) + '%', background: MAU_SALE }} /></span>
                  <small className={i % buoc === 0 || i === ngayDs.length - 1 ? '' : 'an'}>{ddmm(r.ngay)}</small>
                </span>);
            })}
          </div>
          <div className="chu"><span><i style={{ background: MAU_SALE }} />Hàng sale chiến dịch</span><span><i style={{ background: MAU_KHAC }} />Hàng thường</span></div>
        </div>)}
    </section>);
}

// ---------------------------------------------------------------- bảng cửa hàng × ngày
const CS = [['dt', 'Doanh số', true], ['dt_sale', 'DS hàng sale', true], ['sl', 'SL bán', false], ['sl_sale', 'SL sale', false]];
const VI_TRI = { sl: 0, dt: 1, sl_sale: 2, dt_sale: 3 };   // vị trí trong 'ch_ngay' (sau ma_ch, ngay)

export function BangNgay({ d, chonCh }) {
  const hep = useHep();
  const n = d.so_ngay || 1;
  const [cs, setCs] = useState('dt');
  const [cotChon, setCot] = useState('');
  const [nhomKv, setNhomKv] = useState(true);
  const [tim, setTim] = useState('');
  const [sx, setSx] = useState({ k: 'tong', tang: false });
  const laTien = CS.find((x) => x[0] === cs)[2];
  const cot = cotChon || (n > 16 ? 'tuan' : 'ngay');

  // danh sách ngày + nhóm cột (ngày hoặc tuần bắt đầu thứ 2)
  const cac = useMemo(() => {
    const ds = []; for (let x = ngay(d.tu); iso(x) <= d.den; x.setDate(x.getDate() + 1)) ds.push(iso(x));
    if (cot === 'ngay') return ds.map((s) => ({ k: s, ngay: [s], dau: s, cuoi: s }));
    const m = new Map();
    ds.forEach((s) => { const x = ngay(s); const lui = (x.getDay() + 6) % 7; x.setDate(x.getDate() - lui); const k = iso(x);
      const g = m.get(k) || { k, ngay: [], dau: s, cuoi: s }; g.ngay.push(s); g.cuoi = s; m.set(k, g); });
    return [...m.values()];
  }, [d.tu, d.den, cot]);
  const viTriCot = useMemo(() => { const m = {}; cac.forEach((g, i) => g.ngay.forEach((s) => { m[s] = i; })); return m; }, [cac]);

  // số từng cửa hàng theo cột
  const bang = useMemo(() => {
    const m = new Map();
    for (const r of d.ch_ngay || []) {
      const [ma, s] = r; const i = viTriCot[s]; if (i === undefined) continue;
      const a = m.get(ma) || cac.map(() => [0, 0, 0, 0]); for (let j = 0; j < 4; j += 1) a[i][j] += n0(r[2 + j]); m.set(ma, a);
    }
    return m;
  }, [d.ch_ngay, viTriCot, cac]);
  const vi = VI_TRI[cs];
  const dong = useMemo(() => (d.theo_ch || []).map((c) => {
    const o = (bang.get(c.ma_ch) || cac.map(() => [0, 0, 0, 0])).map((x) => x[vi]);
    const tong = n0(c[cs]);
    const truoc = cs === 'dt' ? n0(c.dt_truoc) : cs === 'sl' ? n0(c.sl_truoc) : cs === 'dt_sale' ? n0(c.dt_sale_truoc) : null;
    return { ...c, o, tong, tb: tong / n, truoc };
  }), [d.theo_ch, bang, cac, vi, cs, n]);

  const loc = dong.filter((r) => !tim || (r.ten + ' ' + r.ma_ch).toLowerCase().includes(tim.trim().toLowerCase()));
  const lay = (r) => (sx.k === 'ten' ? r.ten : sx.k === 'tong' || sx.k === 'tb' ? r.tong : sx.k === 'lech' ? (r.truoc > 0 ? (r.tong - r.truoc) / r.truoc : -Infinity)
    : sx.k === 'ton' ? n0(r.ton_sale) : r.o[sx.k]);
  const xep = (a) => [...a].sort((x, y) => { const p = lay(x), q = lay(y);
    if (typeof p === 'string') return (sx.tang ? 1 : -1) * String(q).localeCompare(String(p), 'vi'); return sx.tang ? p - q : q - p; });
  const dsKv = [...new Set(loc.map((r) => r.kv || 'Khác'))];
  const coNhom = nhomKv && dsKv.length > 1;
  const cong = (rs) => ({ o: cac.map((_, i) => rs.reduce((s, r) => s + r.o[i], 0)), tong: rs.reduce((s, r) => s + r.tong, 0),
    truoc: rs.some((r) => r.truoc != null) ? rs.reduce((s, r) => s + n0(r.truoc), 0) : null, ton: rs.reduce((s, r) => s + n0(r.ton_sale), 0), so: rs.length });
  const nhom = coNhom ? dsKv.map((k) => { const rs = loc.filter((r) => (r.kv || 'Khác') === k); return { k, rs: xep(rs), c: cong(rs) }; }).sort((a, b) => b.c.tong - a.c.tong) : null;
  const T = cong(loc);
  const maxO = Math.max(1, ...loc.flatMap((r) => r.o));
  const nCot = cac.length;
  const soNgayCot = (g) => g.ngay.length;

  // ô: màu đậm theo mức bán · sọc trước ngày triển khai · vạch cam ngày triển khai
  const O = ({ r, i }) => {
    const v = r.o[i]; const g = cac[i]; const bd = r.bat_dau;
    const truoc = !bd || g.cuoi < bd; const coTk = bd && g.dau <= bd && bd <= g.cuoi;
    const a = v > 0 ? Math.min(1, v / maxO) : 0;
    const nen = v > 0 ? (cs === 'dt' || cs === 'sl' ? `rgba(30,95,99,${0.08 + a * 0.62})` : `rgba(217,130,43,${0.1 + a * 0.62})`) : undefined;
    return (
      <td className={'o' + (truoc ? ' sc2-truoc' : '') + (coTk ? ' sc2-tk' : '') + (a > 0.5 ? ' sc2-dam' : '')} style={nen ? { backgroundColor: nen } : undefined}
        title={`${r.ten} · ${g.dau === g.cuoi ? THU[ngay(g.dau).getDay()] + ' ' + ngayVN(g.dau) : ddmm(g.dau) + ' – ' + ddmm(g.cuoi)}\n${CS.find((x) => x[0] === cs)[1]}: ${fmt(v)}${laTien ? 'đ' : ''}${coTk ? '\nNgày triển khai ' + ngayVN(bd) : truoc ? (bd ? '\nTrước ngày triển khai' : '\nChưa triển khai') : ''}`}>
        {v ? soO(v, laTien) : <i>·</i>}
      </td>);
  };
  const tienTong = (v) => (laTien ? tien(v) : fmt(v));
  const Th = ({ k, children, cls, title }) => (
    <th className={(cls || '') + (sx.k === k ? ' on' : '')} title={title} aria-sort={sx.k === k ? (sx.tang ? 'ascending' : 'descending') : 'none'}>
      <button type="button" onClick={() => setSx(sx.k === k ? { k, tang: !sx.tang } : { k, tang: k === 'ten' })}>{children}{sx.k === k ? <i>{sx.tang ? '▲' : '▼'}</i> : null}</button></th>);
  const DongCong = ({ c, ten, cls }) => (
    <tr className={cls}>
      <td className="ten">{ten}</td>
      {c.o.map((v, i) => <td key={i} className="o">{v ? soO(v, laTien) : <i>·</i>}</td>)}
      <td className="tong">{tienTong(c.tong)}</td><td>{laTien ? tien(c.tong / n) : tbN(c.tong, n)}</td>
      <td>{c.truoc == null ? '—' : <Tang a={c.tong} b={c.truoc} />}</td><td>{fmt(c.ton)}</td>
    </tr>);
  const DongCh = ({ r }) => (
    <tr className="ch" onClick={() => chonCh(r.ma_ch)} tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') chonCh(r.ma_ch); }}>
      <td className="ten"><b>{r.ten}</b><small>{r.nhom ? tenNhomSale(r.nhom) : ''}{r.nhom ? ' · ' : ''}{r.bat_dau ? 'TK ' + ddmm(r.bat_dau) : <span className="chua">Chưa triển khai</span>}</small></td>
      {cac.map((_, i) => <O key={i} r={r} i={i} />)}
      <td className="tong">{tienTong(r.tong)}</td><td>{laTien ? tien(r.tb) : tbN(r.tong, n)}</td>
      <td>{r.truoc == null ? '—' : <Tang a={r.tong} b={r.truoc} />}</td>
      <td>{fmt(r.ton_sale)}</td>
    </tr>);

  const thanh = (
    <div className="sc2-thanh">
      <div className="xb-seg" role="group" aria-label="Chỉ số">
        {CS.map(([k, t]) => <button key={k} className={cs === k ? 'on' : ''} onClick={() => setCs(k)}>{t}</button>)}
      </div>
      {n > 7 && <div className="xb-seg" role="group" aria-label="Cột">
        {[['ngay', 'Theo ngày'], ['tuan', 'Theo tuần']].map(([k, t]) => <button key={k} className={cot === k ? 'on' : ''} onClick={() => setCot(k)}>{t}</button>)}
      </div>}
      {dsKv.length > 1 && <button className={'xb-chip' + (nhomKv ? ' on' : '')} onClick={() => setNhomKv(!nhomKv)}>Nhóm theo khu vực</button>}
      <label className="sc2-tim"><input value={tim} onChange={(e) => setTim(e.target.value)} placeholder="Tìm cửa hàng" aria-label="Tìm cửa hàng" />
        {tim && <button onClick={() => setTim('')} aria-label="Xoá tìm">×</button>}</label>
    </div>);

  if (hep) {
    const ds = coNhom ? nhom.flatMap((g) => g.rs) : xep(loc);
    const maxT = Math.max(1, ...ds.map((r) => r.tong));
    return (
      <section className="sc2-khung">
        {thanh}
        <div className="sc2-ds">
          <div className="sc2-ds-tong"><span>Tổng {fmt(T.so)} cửa hàng</span><b>{tienTong(T.tong)}</b>
            <em>TB {laTien ? tien(T.tong / n) : tbN(T.tong, n)}/ngày {T.truoc != null && <Tang a={T.tong} b={T.truoc} />}</em></div>
          {ds.map((r) => (
            <button key={r.ma_ch} className="sc2-ds-o" onClick={() => chonCh(r.ma_ch)}>
              <span className="h1"><b>{r.ten}</b><strong>{tienTong(r.tong)}</strong></span>
              <span className="h2">{r.kv}{r.nhom ? ' · ' + tenNhomSale(r.nhom) : ''} · {r.bat_dau ? 'TK ' + ddmm(r.bat_dau) : 'chưa triển khai'} · TB {laTien ? tien(r.tb) : tbN(r.tong, n)}/ngày {r.truoc != null && <Tang a={r.tong} b={r.truoc} />}</span>
              <span className="cot">{r.o.map((v, i) => <i key={i} className={(!r.bat_dau || cac[i].cuoi < r.bat_dau) ? 'truoc' : ''} style={{ height: v > 0 ? Math.max(8, v / maxO * 100) + '%' : undefined }} />)}</span>
              <span className="vach"><i style={{ width: r.tong / maxT * 100 + '%' }} /></span>
            </button>))}
        </div>
      </section>);
  }

  // độ rộng cột: tên 16% · 4 cột cuối 27% · các cột ngày chia nhau phần còn lại
  const rongNgay = (57 / Math.max(1, nCot)).toFixed(3);
  return (
    <section className="sc2-khung">
      {thanh}
      <div className="sc2-bang-o">
        <table className={'sc2-bang' + (nCot > 16 ? ' day' : '')}>
          <colgroup><col style={{ width: '16%' }} />{cac.map((g) => <col key={g.k} style={{ width: rongNgay + '%' }} />)}
            <col style={{ width: '8%' }} /><col style={{ width: '7%' }} /><col style={{ width: '6.5%' }} /><col style={{ width: '5.5%' }} /></colgroup>
          <thead><tr>
            <Th k="ten" cls="trai">Cửa hàng</Th>
            {cac.map((g, i) => {
              const t = ngay(g.dau).getDay();
              return <Th key={g.k} k={i} cls={'ngay' + (cot === 'ngay' && (t === 0 || t === 6) ? ' cuoi-tuan' : '')}
                title={cot === 'ngay' ? ngayVN(g.dau) : `${ngayVN(g.dau)} – ${ngayVN(g.cuoi)} (${soNgayCot(g)} ngày)`}>
                {cot === 'ngay' ? <><small>{THU[t]}</small>{ddmm(g.dau)}</> : <><small>Tuần</small>{ddmm(g.dau)}</>}</Th>;
            })}
            <Th k="tong" cls="cuoi">Tổng</Th>
            <Th k="tb" cls="cuoi">TB / ngày</Th>
            <Th k="lech" cls="cuoi" title="So với kỳ trước cùng số ngày">So kỳ trước</Th>
            <Th k="ton" cls="cuoi" title="Tồn hàng sale đang ở cửa hàng">Tồn sale</Th>
          </tr></thead>
          <tbody>
            <DongCong c={T} ten={<><b>Tổng {fmt(T.so)} cửa hàng</b><small>{laTien ? 'số trong ô: triệu đồng' : 'số trong ô: sản phẩm'}</small></>} cls="tong-all" />
            <tr className="tb-ch"><td className="ten"><b>TB / cửa hàng</b></td>
              {T.o.map((v, i) => <td key={i} className="o">{v ? soO(v / Math.max(1, T.so), laTien) : <i>·</i>}</td>)}
              <td className="tong">{tienTong(Math.round(T.tong / Math.max(1, T.so)))}</td>
              <td>{laTien ? tien(T.tong / Math.max(1, T.so) / n) : tbN(T.tong / Math.max(1, T.so), n)}</td><td /><td>{fmt(Math.round(T.ton / Math.max(1, T.so)))}</td></tr>
            {coNhom ? nhom.map((g) => [
              <DongCong key={g.k} c={g.c} ten={<><b>{g.k}</b><small>{g.c.so} cửa hàng</small></>} cls="kv" />,
              ...g.rs.map((r) => <DongCh key={r.ma_ch} r={r} />),
            ]) : xep(loc).map((r) => <DongCh key={r.ma_ch} r={r} />)}
            {!loc.length && <tr><td colSpan={nCot + 5} className="trong">Không có cửa hàng nào khớp.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="sc2-ghi"><i className="m-truoc" /> ô sọc = trước ngày triển khai (hoặc chưa triển khai) · <i className="m-tk" /> vạch cam = ngày triển khai ·
        màu càng đậm = bán càng nhiều · TB / ngày = Tổng ÷ {n} ngày · bấm 1 cửa hàng để xem hồ sơ.</p>
    </section>);
}
