// NEW - 3.242.x: PHẦN 2 · THẺ HÀNG HÓA (chế độ Toàn bộ cửa hàng) — fn_bc_ch_hh (SQL 395)
//   Bán = bán tại cửa hàng (SQL 442: không gồm đội sale, TikTok; Mũ BH + Nón vải; túi / bao bì và phụ kiện không tính). Tồn = tồn hiện tại tại cửa hàng.
//   Top mẫu (80 mẫu + dòng Còn lại, cộng khớp tổng) · màu · size · mẫu bán chạy đang hết · tồn đứng · phân bổ so với sức bán.
import { useMemo, useState } from 'react';
import { n0, fmt, tienNgan, ngayVN, ddmm, MAU, KV_MAU, KV_TEN } from '../chung.js';
import { useSx, DauSx } from '../../pthcm/bd/Bang.jsx';
import { AnhSp } from '../../../lib/bao-cao/thanhPhan.jsx';
import { tr, ng, chia, pt, ptChu, lech, lop, lechChu, sapXep } from './tienIch.js';

const Doi = ({ moi, cu }) => { const v = lech(moi, cu); return <span className={'sc5-doi nho ' + lop(v)}>{lechChu(v)}</span>; };
const Kpi = ({ ten, so, phu, lop: l }) => <div className={'sc5-k' + (l ? ' ' + l : '')}><span>{ten}</span><b>{so}</b><em>{phu}</em></div>;
const NG_TEN = { BH: 'Mũ bảo hiểm', NV: 'Nón vải' };
const gioVN = (s) => { if (!s) return ''; const x = new Date(new Date(s).getTime() + 7 * 3600000).toISOString(); return `${x.slice(11, 16)} ngày ${x.slice(8, 10)}/${x.slice(5, 7)}`; };
// ngày đủ bán = tồn ÷ sức bán TB / ngày (30 ngày)
const ngayDu = (ton, b30) => (n0(b30) > 0 ? n0(ton) / (n0(b30) / 30) : null);
const danhGia = (nd, ton, b30) => {
  if (!n0(ton) && n0(b30) > 0) return ['het', 'Hết hàng'];
  if (nd == null) return n0(ton) ? ['dung', 'Không bán'] : ['', '—'];
  if (nd < 7) return ['thieu', 'Thiếu'];
  if (nd > 45) return ['thua', 'Thừa'];
  return ['vua', 'Vừa'];
};

export default function HangHoa({ h, chMap, moHoSo }) {
  const n = n0(h?.n) || 1;
  const t = h?.tong || {};
  const [ngL, setNgL] = useState('');
  return (
    <div className="bcch-than">
      <div className="sc5-kpi bon bcch-kpi">
        <Kpi lop="chinh" ten="Số lượng bán TB / ngày" so={fmt(n0(t.sl) / n, 1)} phu={<>Mũ BH {fmt(n0(t.sl_bh) / n, 1)} · Nón vải {fmt(n0(t.sl_nv) / n, 1)} cái / ngày <Doi moi={t.sl} cu={t.sl0} /></>} />
        <Kpi ten="Số mẫu đã bán" so={fmt(t.so_mau)} phu={<>{fmt(t.so_mau_ton)} mẫu đang có tồn tại cửa hàng<br />Hàng sale {ptChu(pt(t.sl_s, t.sl))} số lượng</>} />
        <Kpi ten="Tồn hiện tại tại cửa hàng" so={fmt(t.ton)} phu={<>Mũ BH {fmt(t.ton_bh)} · Nón vải {fmt(t.ton_nv)} cái<br />Giá trị niêm yết {tienNgan(t.gt)}</>} />
        <Kpi ten="Ngày đủ bán (toàn phạm vi)" so={(() => { const v = ngayDu(t.ton, (h?.pb || []).reduce((s, r) => s + n0(r[3]) + n0(r[4]), 0)); return v == null ? '—' : fmt(v, 0) + ' ngày'; })()}
          phu={<>Tồn ÷ sức bán TB / ngày của 30 ngày tới {ddmm(h?.den)}</>} />
        <Kpi lop="am" ten="Mẫu bán chạy đang hết" so={fmt(t.mau_het)} phu={<>{fmt(t.n_het)} lượt cửa hàng × mẫu: đã bán ≥ 2 cái / 30 ngày, nay tồn 0</>} />
        <Kpi ten="Tồn đứng (30 ngày không bán)" so={fmt(t.sl_dung)} phu={<>{fmt(t.n_dung)} lượt cửa hàng × mẫu · giá trị {tienNgan(t.gt_dung)}</>} />
        <Kpi ten="Doanh thu hàng bán" so={tienNgan(n0(t.dt) / n)} phu={<>TB / ngày · cả kỳ {tienNgan(t.dt)}<br />Mũ BH {tienNgan(t.dt_bh)} · Nón vải {tienNgan(t.dt_nv)}</>} />
        <Kpi ten="Cửa hàng trong phạm vi" so={fmt(h?.so_ch)} phu={<>Tồn chụp lúc {gioVN(h?.luc_ton) || '—'}</>} />
      </div>

      <TopMau h={h} n={n} ngL={ngL} setNgL={setNgL} />
      <div className="sc5-hai bcch-hai">
        <MauSac h={h} />
        <Size h={h} />
      </div>
      <HangHet h={h} chMap={chMap} moHoSo={moHoSo} />
      <TonDung h={h} />
      <PhanBo h={h} chMap={chMap} moHoSo={moHoSo} />
    </div>
  );
}

/* ---------- top mẫu bán chạy (80 mẫu + Còn lại) ---------- */
function TopMau({ h, n, ngL, setNgL }) {
  const [sx, doi] = useSx('sl');
  const t = h?.tong || {};
  const tat = (h?.mau || []).filter((r) => !ngL || r.ng === ngL);
  const ds = sapXep(tat, sx.k, sx.tang, (r, k) => ({ ten: r.mm, tbn: r.sl / n, lech: lech(r.sl, r.sl0), gia: chia(r.dt, r.sl), sale: pt(r.sl_s, r.sl), nd: ngayDu(r.ton, r.sl30) }[k] ?? r[k]));
  // Tổng theo ngành đang lọc (từ máy chủ) — Còn lại = Tổng − các dòng đang hiện → bảng luôn cộng khớp
  const T = ngL ? { sl: n0(t['sl_' + ngL.toLowerCase()]), dt: n0(t['dt_' + ngL.toLowerCase()]), ton: n0(t['ton_' + ngL.toLowerCase()]) } : { sl: n0(t.sl), dt: n0(t.dt), ton: n0(t.ton) };
  const S = tat.reduce((a, r) => ({ sl: a.sl + n0(r.sl), dt: a.dt + n0(r.dt), ton: a.ton + n0(r.ton), so: a.so + 1 }), { sl: 0, dt: 0, ton: 0, so: 0 });
  const con = { sl: T.sl - S.sl, dt: T.dt - S.dt, ton: T.ton - S.ton };
  return (
    <section className="sc5-khung">
      <div className="sc5-khung-dau">
        <h2>Mẫu bán chạy <small>{S.so} mẫu bán nhiều nhất + dòng Còn lại · tồn là tồn hiện tại tại các cửa hàng trong phạm vi</small></h2>
        <div className="sc5-seg" role="group" aria-label="Ngành">
          {[['', 'Tất cả'], ['BH', 'Mũ bảo hiểm'], ['NV', 'Nón vải']].map(([k, tt]) => <button key={k} className={ngL === k ? 'on' : ''} onClick={() => setNgL(k)}>{tt}</button>)}
        </div>
      </div>
      <div className="sc5-bang-o keo">
        <table className="sc5-bang bcch-mau">
          <colgroup><col className="c-so" /><col className="c-anh" /><col className="c-ten" /><col /><col /><col /><col /><col /><col /><col /><col /><col /><col /></colgroup>
          <thead><tr><th className="dinh d1">#</th><th>Ảnh</th><DauSx k="ten" sx={sx} doi={doi} cls="trai" tang>Mẫu</DauSx>
            <DauSx k="sl" sx={sx} doi={doi}>Số lượng</DauSx><DauSx k="tbn" sx={sx} doi={doi}>TB / ngày</DauSx><DauSx k="lech" sx={sx} doi={doi}>So kỳ trước</DauSx>
            <DauSx k="dt" sx={sx} doi={doi}><span className="sc5-th2">Doanh thu<small>triệu</small></span></DauSx><DauSx k="gia" sx={sx} doi={doi}><span className="sc5-th2">Giá bán TB<small>nghìn</small></span></DauSx>
            <DauSx k="sale" sx={sx} doi={doi}>Tỷ lệ sale</DauSx><DauSx k="so_ban" sx={sx} doi={doi}>Số CH bán</DauSx><DauSx k="ton" sx={sx} doi={doi}>Tồn hiện tại</DauSx>
            <DauSx k="nd" sx={sx} doi={doi}>Ngày đủ bán</DauSx><DauSx k="so_het" sx={sx} doi={doi}>CH đang hết</DauSx></tr></thead>
          <tbody>
            <tr className="tong khong-bam"><td className="dinh d1" /><td /><td className="trai">Tổng {ngL ? NG_TEN[ngL] : 'Mũ BH + Nón vải'}</td><td className="so">{fmt(T.sl)}</td><td className="so tb">{fmt(T.sl / n, 1)}</td><td className="so" />
              <td className="so gia">{tr(T.dt)}</td><td className="so gia">{T.sl ? ng(T.dt / T.sl) : '—'}</td><td className="so" /><td className="so" /><td className="so">{fmt(T.ton)}</td><td className="so" /><td className="so" /></tr>
            {ds.map((r, i) => { const nd = ngayDu(r.ton, r.sl30); return (
              <tr key={r.mm} className="khong-bam">
                <td className="so mo dinh d1">{i + 1}</td>
                <td className="bcch-anh"><AnhSp url={r.hinh} ma={r.mm} ten={r.ten} co={34} /></td>
                <td className="trai ten"><b>{r.mm}</b><small>{NG_TEN[r.ng] || ''}{r.n3 ? ' · ' + r.n3 : ''}</small></td>
                <td className="so dam">{fmt(r.sl)}</td><td className="so tb">{fmt(r.sl / n, 1)}</td><td className="so"><Doi moi={r.sl} cu={r.sl0} /></td>
                <td className="so gia">{tr(r.dt)}</td><td className="so gia">{ng(chia(r.dt, r.sl))}</td><td className="so">{ptChu(pt(r.sl_s, r.sl), 0)}</td>
                <td className="so">{fmt(r.so_ban)}</td><td className="so">{fmt(r.ton)}</td>
                <td className={'so' + (nd != null && nd < 7 ? ' do' : '')}>{nd == null ? '—' : fmt(nd, 0)}</td>
                <td className={'so' + (r.so_het ? ' do' : ' mo')}>{r.so_het ? fmt(r.so_het) : '—'}</td>
              </tr>); })}
            {(con.sl || con.ton) ? (
              <tr className="khong-bam bcch-con-lai"><td className="dinh d1" /><td /><td className="trai ten"><b>Còn lại</b><small>các mẫu khác (gồm mẫu còn tồn mà chưa bán trong kỳ)</small></td>
                <td className="so">{fmt(con.sl)}</td><td className="so tb">{fmt(con.sl / n, 1)}</td><td className="so" /><td className="so gia">{tr(con.dt)}</td>
                <td className="so gia">{con.sl ? ng(con.dt / con.sl) : '—'}</td><td className="so" /><td className="so" /><td className="so">{fmt(con.ton)}</td><td className="so" /><td className="so" /></tr>) : null}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/* ---------- màu ---------- */
function MauSac({ h }) {
  const ds = h?.mau_sac || [];
  const con = h?.mau_sac_con || {};
  const tSl = n0(h?.tong?.sl), tTon = n0(h?.tong?.ton);
  const max = Math.max(1, ...ds.map((r) => n0(r.sl)));
  return (
    <section className="sc5-khung">
      <div className="sc5-khung-dau"><h2>Theo màu <small>tỷ trọng số lượng bán so với tỷ trọng tồn</small></h2></div>
      <ul className="bcch-mau-ds">
        {ds.map((r) => (
          <li key={r.ma}>
            <i className="bcch-o-mau" style={{ background: r.hex || '#D9DDE2' }} />
            <span className="ten">{r.ma === '?' ? 'Không xác định màu' : r.ten}<small>{r.ma === '?' ? 'mã mẫu không có màu' : r.ma} · {fmt(r.so_mau)} mẫu</small></span>
            <span className="vach"><i style={{ width: (n0(r.sl) / max) * 100 + '%' }} /></span>
            <b>{fmt(r.sl)}</b><em>{ptChu(pt(r.sl, tSl))}</em><em className="ton">tồn {ptChu(pt(r.ton, tTon))}</em>
          </li>))}
        {n0(con.so) > 0 && <li className="con"><i className="bcch-o-mau" style={{ background: '#EEF0F2' }} /><span className="ten">Còn lại<small>{fmt(con.so)} màu</small></span><span className="vach" /><b>{fmt(con.sl)}</b><em>{ptChu(pt(con.sl, tSl))}</em><em className="ton">tồn {ptChu(pt(con.ton, tTon))}</em></li>}
      </ul>
    </section>
  );
}

/* ---------- size ---------- */
function Size({ h }) {
  const ds = h?.size || [];
  const nhom = ['BH', 'NV'].map((g) => {
    const a = ds.filter((r) => r.ng === g);
    return { g, a, sl: a.reduce((s, r) => s + n0(r.sl), 0), ton: a.reduce((s, r) => s + n0(r.ton), 0) };
  }).filter((x) => x.a.length);
  return (
    <section className="sc5-khung">
      <div className="sc5-khung-dau"><h2>Theo size <small>số bán tại cửa hàng · tồn hiện tại</small></h2></div>
      {nhom.map((x) => (
        <div key={x.g} className="sc5-bang-o bcch-size">
          <table className="sc5-bang">
            <thead><tr><th className="trai">{NG_TEN[x.g]}</th><th>Số bán</th><th>Tỷ trọng bán</th><th>Tồn</th><th>Tỷ trọng tồn</th><th>Lệch</th></tr></thead>
            <tbody>
              {x.a.map((r) => { const pb = pt(r.sl, x.sl), ptn = pt(r.ton, x.ton); const l = pb == null || ptn == null ? null : ptn - pb; return (
                <tr key={r.size} className="khong-bam"><td className="trai"><b>{r.size}</b></td><td className="so">{fmt(r.sl)}</td><td className="so">{ptChu(pb)}</td>
                  <td className="so">{fmt(r.ton)}</td><td className="so">{ptChu(ptn)}</td>
                  <td className={'so' + (l == null ? ' mo' : l > 5 ? ' do' : l < -5 ? ' xanh' : '')}>{l == null ? '—' : (l > 0 ? '+' : l < 0 ? '−' : '') + fmt(Math.abs(l), 1) + ' điểm'}</td></tr>); })}
              <tr className="tong khong-bam"><td className="trai">Tổng</td><td className="so">{fmt(x.sl)}</td><td className="so">100%</td><td className="so">{fmt(x.ton)}</td><td className="so">100%</td><td className="so" /></tr>
            </tbody>
          </table>
        </div>))}
      <p className="sc5-ghi">Lệch = tỷ trọng tồn − tỷ trọng bán. Lệch dương lớn (đỏ): size đang tồn nhiều hơn sức bán; lệch âm lớn (xanh): size bán tốt hơn lượng tồn.</p>
    </section>
  );
}

/* ---------- mẫu bán chạy đang hết ---------- */
function HangHet({ h, chMap, moHoSo }) {
  const ds = h?.het || [];
  const [mo, setMo] = useState(null);
  return (
    <section className="sc5-khung">
      <div className="sc5-khung-dau"><h2>Mẫu bán chạy đang hết tại cửa hàng <small>cửa hàng đã bán ≥ 2 cái trong 30 ngày tới {ddmm(h?.den)} mà nay tồn 0 · {fmt(ds.length)} mẫu nhiều cửa hàng hết nhất</small></h2></div>
      {!ds.length ? <div className="sc5-trong">Không có mẫu bán chạy nào đang hết.</div> : (
        <div className="sc5-bang-o keo bcch-thap">
          <table className="sc5-bang bcch-het">
            <colgroup><col className="c-so" /><col className="c-anh" /><col className="c-ten" /><col /><col /><col /><col /><col className="c-ds" /></colgroup>
            <thead><tr><th>#</th><th>Ảnh</th><th className="trai">Mẫu</th><th>Bán 30 ngày</th><th>Bán tại CH đang hết</th><th>Số CH bán trong kỳ</th><th>Số CH đang hết</th><th className="trai">Cửa hàng đang hết</th></tr></thead>
            <tbody>
              {ds.map((r, i) => { const chs = r.ch || []; const het = mo === r.mm ? chs : chs.slice(0, 4); return (
                <tr key={r.mm} className="khong-bam">
                  <td className="so mo">{i + 1}</td><td className="bcch-anh"><AnhSp url={r.hinh} ma={r.mm} ten={r.ten} co={34} /></td>
                  <td className="trai ten"><b>{r.mm}</b><small>{NG_TEN[r.ng] || ''} · tồn còn {fmt(r.ton)} cái ở cửa hàng khác</small></td>
                  <td className="so">{fmt(r.sl30)}</td><td className="so">{fmt(r.sl30_het)}</td><td className="so">{fmt(r.so_ban)}</td><td className="so do">{fmt(r.so_het)}</td>
                  <td className="trai bcch-ds-ch">
                    {het.map((ma) => <button key={ma} type="button" className="bcch-the-ch" onClick={() => moHoSo(ma)}>{chMap.get(ma)?.ten || ma}</button>)}
                    {chs.length > 4 && <button type="button" className="bcch-them" onClick={() => setMo(mo === r.mm ? null : r.mm)}>{mo === r.mm ? 'Thu gọn' : `+${chs.length - 4} cửa hàng`}</button>}
                  </td>
                </tr>); })}
            </tbody>
          </table>
        </div>)}
    </section>
  );
}

/* ---------- tồn đứng ---------- */
function TonDung({ h }) {
  const ds = h?.dung || [];
  const t = h?.tong || {};
  const S = ds.reduce((a, r) => ({ sl: a.sl + n0(r.sl), gt: a.gt + n0(r.gt), so: a.so + n0(r.so_ch) }), { sl: 0, gt: 0, so: 0 });
  return (
    <section className="sc5-khung">
      <div className="sc5-khung-dau"><h2>Tồn đứng <small>mẫu còn tồn tại cửa hàng nhưng 30 ngày tới {ddmm(h?.den)} không bán cái nào · {fmt(ds.length)} mẫu đứng nhiều nhất + Còn lại</small></h2></div>
      <div className="sc5-bang-o keo bcch-thap">
        <table className="sc5-bang bcch-dung">
          <colgroup><col className="c-so" /><col className="c-anh" /><col className="c-ten" /><col /><col /><col /><col /></colgroup>
          <thead><tr><th>#</th><th>Ảnh</th><th className="trai">Mẫu</th><th>Số CH tồn đứng</th><th>Số lượng tồn đứng</th><th>Giá trị niêm yết<br /><small>triệu</small></th><th>Bán 30 ngày (CH khác)</th></tr></thead>
          <tbody>
            <tr className="tong khong-bam"><td /><td /><td className="trai">Tổng tồn đứng</td><td className="so">{fmt(t.n_dung)} <small>lượt</small></td><td className="so">{fmt(t.sl_dung)}</td><td className="so gia">{tr(t.gt_dung)}</td><td className="so" /></tr>
            {ds.map((r, i) => (
              <tr key={r.mm} className="khong-bam"><td className="so mo">{i + 1}</td><td className="bcch-anh"><AnhSp url={r.hinh} ma={r.mm} ten={r.ten} co={34} /></td>
                <td className="trai ten"><b>{r.mm}</b><small>{NG_TEN[r.ng] || ''}</small></td><td className="so">{fmt(r.so_ch)}</td><td className="so dam">{fmt(r.sl)}</td>
                <td className="so gia">{tr(r.gt)}</td><td className="so">{fmt(r.sl30)}</td></tr>))}
            {n0(t.sl_dung) - S.sl > 0 && (
              <tr className="khong-bam bcch-con-lai"><td /><td /><td className="trai ten"><b>Còn lại</b><small>các mẫu tồn đứng khác</small></td><td className="so">{fmt(n0(t.n_dung) - S.so)}</td>
                <td className="so">{fmt(n0(t.sl_dung) - S.sl)}</td><td className="so gia">{tr(n0(t.gt_dung) - S.gt)}</td><td className="so" /></tr>)}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/* ---------- phân bổ so với sức bán (theo cửa hàng) ---------- */
function PhanBo({ h, chMap, moHoSo }) {
  const [sx, doi] = useSx('nd');
  const [loc, setLoc] = useState('');
  const ds = useMemo(() => (h?.pb || []).map(([ma, tbh, tnv, bbh, bnv, gt, sl, nDung, slDung, gtDung, nHet]) => {
    const c = chMap.get(ma) || {};
    const ton = n0(tbh) + n0(tnv), b30 = n0(bbh) + n0(bnv), nd = ngayDu(ton, b30);
    return { ma, ten: c.ten || ma, kv: c.kv, tbh, tnv, bbh, bnv, gt, sl, nDung, slDung, gtDung, nHet, ton, b30, nd, ndBh: ngayDu(tbh, bbh), ndNv: ngayDu(tnv, bnv), dg: danhGia(nd, ton, b30) };
  }), [h, chMap]);
  const dem = ds.reduce((m, r) => { m[r.dg[0]] = (m[r.dg[0]] || 0) + 1; return m; }, {});
  const hien = sapXep(ds.filter((r) => !loc || r.dg[0] === loc), sx.k, sx.tang, (r, k) => (k === 'ten' ? r.ten : r[k]));
  const T = hien.reduce((a, r) => ({ tbh: a.tbh + n0(r.tbh), tnv: a.tnv + n0(r.tnv), bbh: a.bbh + n0(r.bbh), bnv: a.bnv + n0(r.bnv), slDung: a.slDung + n0(r.slDung), nHet: a.nHet + n0(r.nHet), gt: a.gt + n0(r.gt) }),
    { tbh: 0, tnv: 0, bbh: 0, bnv: 0, slDung: 0, nHet: 0, gt: 0 });
  const nd = (v) => (v == null ? '—' : fmt(v, 0));
  return (
    <section className="sc5-khung">
      <div className="sc5-khung-dau">
        <h2>Phân bổ so với sức bán <small>tồn hiện tại ÷ sức bán TB / ngày (30 ngày) · Thiếu &lt; 7 ngày · Vừa 7–45 ngày · Thừa &gt; 45 ngày</small></h2>
        <div className="sc5-seg" role="group" aria-label="Lọc đánh giá">
          {[['', 'Tất cả'], ['thieu', 'Thiếu'], ['vua', 'Vừa'], ['thua', 'Thừa'], ['het', 'Hết hàng'], ['dung', 'Không bán']].map(([k, t]) => (k && !dem[k] ? null :
            <button key={k} className={loc === k ? 'on' : ''} onClick={() => setLoc(k)}>{t}<i>{k ? dem[k] : ds.length}</i></button>))}
        </div>
      </div>
      <div className="sc5-bang-o keo">
        <table className="sc5-bang bcch-pb">
          <colgroup><col className="c-so" /><col className="c-ten" /><col /><col /><col /><col /><col /><col /><col /><col /><col /><col /><col /></colgroup>
          <thead>
            <tr className="nhom-cot"><th /><th /><th colSpan={3}>Mũ bảo hiểm</th><th colSpan={3}>Nón vải</th><th colSpan={2}>Tổng</th><th colSpan={3} /></tr>
            <tr><th className="dinh d1">#</th><DauSx k="ten" sx={sx} doi={doi} cls="trai dinh d2" tang>Cửa hàng</DauSx>
              <DauSx k="tbh" sx={sx} doi={doi}>Tồn</DauSx><DauSx k="bbh" sx={sx} doi={doi}>Bán 30 ngày</DauSx><DauSx k="ndBh" sx={sx} doi={doi}>Ngày đủ</DauSx>
              <DauSx k="tnv" sx={sx} doi={doi}>Tồn</DauSx><DauSx k="bnv" sx={sx} doi={doi}>Bán 30 ngày</DauSx><DauSx k="ndNv" sx={sx} doi={doi}>Ngày đủ</DauSx>
              <DauSx k="nd" sx={sx} doi={doi}>Ngày đủ</DauSx><DauSx k="gt" sx={sx} doi={doi}><span className="sc5-th2">Giá trị tồn<small>triệu</small></span></DauSx>
              <DauSx k="slDung" sx={sx} doi={doi}>Tồn đứng</DauSx><DauSx k="nHet" sx={sx} doi={doi}>Mẫu hết</DauSx><th>Đánh giá</th></tr>
          </thead>
          <tbody>
            <tr className="tong khong-bam"><td className="dinh d1" /><td className="trai dinh d2">Tổng {hien.length} cửa hàng</td><td className="so">{fmt(T.tbh)}</td><td className="so">{fmt(T.bbh)}</td><td className="so">{nd(ngayDu(T.tbh, T.bbh))}</td>
              <td className="so">{fmt(T.tnv)}</td><td className="so">{fmt(T.bnv)}</td><td className="so">{nd(ngayDu(T.tnv, T.bnv))}</td><td className="so">{nd(ngayDu(T.tbh + T.tnv, T.bbh + T.bnv))}</td>
              <td className="so gia">{tr(T.gt)}</td><td className="so">{fmt(T.slDung)}</td><td className="so">{fmt(T.nHet)}</td><td /></tr>
            {hien.map((r, i) => (
              <tr key={r.ma} onClick={() => moHoSo(r.ma)}>
                <td className="so mo dinh d1">{i + 1}</td>
                <td className="trai ten dinh d2"><b>{r.ten}</b><small><i className="bcch-cham nho" style={{ background: KV_MAU[r.kv] }} />{KV_TEN[r.kv] || r.kv || ''} · {r.ma}</small></td>
                <td className="so">{fmt(r.tbh)}</td><td className="so">{fmt(r.bbh)}</td><td className="so">{nd(r.ndBh)}</td>
                <td className="so">{fmt(r.tnv)}</td><td className="so">{fmt(r.bnv)}</td><td className="so">{nd(r.ndNv)}</td>
                <td className="so dam">{nd(r.nd)}</td><td className="so gia">{tr(r.gt)}</td><td className="so">{fmt(r.slDung)}</td><td className={'so' + (r.nHet ? ' do' : ' mo')}>{fmt(r.nHet)}</td>
                <td><span className={'bcch-dg ' + r.dg[0]}>{r.dg[1]}</span></td>
              </tr>))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
