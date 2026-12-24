// NEW - 3.242.x: PHẦN 2 · THẺ CỬA HÀNG — fn_bc_ch_xh (SQL 395)
//   Bảng xếp hạng (doanh thu TB / ngày, so kỳ trước, hạng trong khu vực, đơn, giá trị đơn, tỷ trọng sale, TikTok riêng),
//   điểm sức khỏe (pt_sk_ngay — mọi khu vực), bản đồ (dùng lại pthcm/bd/KhungBanDo). Chế độ Chiến dịch sale: thêm cột so với cửa hàng ngoài chiến dịch.
import { useCallback, useMemo, useState } from 'react';
import { n0, fmt, tienNgan, ngayVN, ddmm, KV_MAU, KV_TEN } from '../chung.js';
import KhungBanDo from '../../pthcm/bd/KhungBanDo.jsx';
import { useSx, DauSx } from '../../pthcm/bd/Bang.jsx';
import '../../pthcm/bd.css';
import { kenhCua, tenKenh, tenNhom, tr, ng, chia, pt, ptChu, lech, lop, lechChu, sapXep, MUC_SK, mucSk } from './tienIch.js';

const Doi = ({ v }) => <span className={'sc5-doi nho ' + lop(v)}>{lechChu(v)}</span>;
const Kpi = ({ ten, so, phu, lop: l }) => <div className={'sc5-k' + (l ? ' ' + l : '')}><span>{ten}</span><b>{so}</b><em>{phu}</em></div>;
const MAU_TO = [['sk', 'Điểm sức khỏe'], ['lech', 'So kỳ trước'], ['kv', 'Khu vực']];
const anTen = (s) => String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function gopXh(x, kenh) {
  const ks = kenhCua(kenh);
  const n = n0(x?.n) || 1;
  const m = new Map((x?.ch || []).map((c) => [c.ma, { ...c, dt: 0, sl: 0, don: 0, dts: 0, dt0: 0, don0: 0, onl: 0, onl0: 0 }]));
  for (const [ma, k, laKy, dt, sl, don, dts] of x?.r || []) {
    const o = m.get(ma); if (!o) continue;
    if (k === 'ONL_CH') { if (laKy) o.onl += n0(dt); else o.onl0 += n0(dt); continue; }
    if (!ks.includes(k)) continue;
    if (laKy) { o.dt += n0(dt); o.sl += n0(sl); o.don += n0(don); o.dts += n0(dts); } else { o.dt0 += n0(dt); o.don0 += n0(don); }
  }
  const ds = [...m.values()].map((c) => ({ ...c, tb: c.dt / n, l: lech(c.dt, c.dt0), gtd: chia(c.dt, c.don), spd: chia(c.sl, c.don), sale: pt(c.dts, c.dt),
    donn: c.don / n, onln: c.onl / n, skd: c.sk != null && c.sk7 != null ? n0(c.sk) - n0(c.sk7) : null }));
  // hạng doanh thu trong khu vực + toàn phạm vi
  const theoKv = new Map();
  ds.filter((c) => c.dt > 0).sort((a, b) => b.dt - a.dt).forEach((c, i) => { c.hang = i + 1; const a = theoKv.get(c.kv) || []; a.push(c); theoKv.set(c.kv, a); c.hangKv = a.length; });
  theoKv.forEach((a) => a.forEach((c) => { c.soKv = a.length; }));
  // cửa hàng ngoài chiến dịch cùng khu vực lọc: TB / cửa hàng / ngày kỳ này và kỳ trước
  const g = { dt: 0, so: 0, dt0: 0, so0: 0 };
  for (const [k, laKy, dt, so] of x?.ngoai || []) { if (!ks.includes(k)) continue; if (laKy) { g.dt += n0(dt); g.so = Math.max(g.so, n0(so)); } else { g.dt0 += n0(dt); g.so0 = Math.max(g.so0, n0(so)); } }
  const ngoai = { ...g, tb: g.so ? g.dt / g.so / n : null, tb0: g.so0 ? g.dt0 / g.so0 / n : null };
  ngoai.l = ngoai.tb != null && ngoai.tb0 ? (ngoai.tb / ngoai.tb0 - 1) * 100 : null;
  ds.forEach((c) => { c.chenh = c.l != null && ngoai.l != null ? c.l - ngoai.l : null; });
  return { ds, ngoai, n };
}

export default function CuaHang({ x, kenh, cheDo, moHoSo }) {
  const { ds, ngoai, n } = useMemo(() => gopXh(x, kenh), [x, kenh]);
  const [mucLoc, setMucLoc] = useState('');
  const [chon, setChon] = useState(null);
  const [mauTo, setMauTo] = useState('sk');
  const [sx, doi] = useSx('tb');
  const coSk = ds.some((c) => c.sk != null);
  const dem = useMemo(() => { const m = {}; ds.forEach((c) => { const k = mucSk(c.sk)?.[0] || 'khong'; m[k] = (m[k] || 0) + 1; }); return m; }, [ds]);
  const loc = ds.filter((c) => !mucLoc || (mucSk(c.sk)?.[0] || 'khong') === mucLoc);
  const hien = sapXep(loc, sx.k, sx.tang, (r, k) => (k === 'ten' ? r.ten : k === 'lydo' ? (r.ly_do || []).length : r[k]));
  const T = ds.reduce((a, c) => ({ dt: a.dt + c.dt, dt0: a.dt0 + c.dt0, don: a.don + c.don, sl: a.sl + c.sl, dts: a.dts + c.dts, onl: a.onl + c.onl, so: a.so + (c.hd !== false ? 1 : 0) }),
    { dt: 0, dt0: 0, don: 0, sl: 0, dts: 0, onl: 0, so: 0 });
  const skTb = coSk ? ds.filter((c) => c.sk != null).reduce((s, c) => s + n0(c.sk), 0) / Math.max(1, ds.filter((c) => c.sk != null).length) : null;
  const sale = cheDo === 'sale';
  const maxTb = Math.max(1, ...ds.map((c) => c.tb));
  const kieu = useCallback((c) => {
    const r = 5 + 15 * Math.sqrt(Math.max(0, c.tb) / maxTb);
    const mau = mauTo === 'kv' ? KV_MAU[c.kv] || '#8C9BAB'
      : mauTo === 'lech' ? (c.l == null ? '#8C9BAB' : c.l >= 3 ? '#2FB36B' : c.l <= -3 ? '#E5484D' : '#CBA45A')
        : mucSk(c.sk)?.[3] || '#8C9BAB';
    return { radius: r, color: '#fff', weight: 1.5, fillColor: mau, fillOpacity: 0.85 };
  }, [mauTo, maxTb]);
  const tip = useCallback((c) => `<b>${anTen(c.ten)}</b><br>${KV_TEN[c.kv] || c.kv} · ${anTen(c.ma)}<br>Doanh thu <em>${tienNgan(c.tb)}</em> / ngày · ${lechChu(c.l)} so kỳ trước`
    + (c.sk != null ? `<br>Điểm sức khỏe <em>${fmt(c.sk, 0)}</em> (${mucSk(c.sk)[1]})` : ''), []);
  const dsBd = useMemo(() => ds.filter((c) => c.lat != null && c.lng != null), [ds]);
  const cc = chon ? ds.find((c) => c.ma === chon) : null;

  return (
    <div className="bcch-than">
      <div className="sc5-kpi bon bcch-kpi">
        <Kpi lop="chinh" ten={`TB / cửa hàng / ngày · ${tenKenh(kenh)}`} so={tienNgan(T.so ? T.dt / n / T.so : 0)} phu={<>{fmt(T.so)} cửa hàng · tổng {tienNgan(T.dt / n)} / ngày <Doi v={lech(T.dt, T.dt0)} /></>} />
        <Kpi ten="Điểm sức khỏe TB" so={skTb == null ? '—' : fmt(skTb, 1)} phu={<>Chấm ngày {ngayVN(x?.sk_ngay) || '—'} · thang 100 điểm<br />{fmt((dem.chu_y || 0) + (dem.nguy || 0))} cửa hàng ở mức Chú ý / Nguy cơ</>} />
        <Kpi ten="Cửa hàng tăng / giảm" so={`${fmt(ds.filter((c) => c.l != null && c.l >= 3).length)} / ${fmt(ds.filter((c) => c.l != null && c.l <= -3).length)}`}
          phu={<>Tăng ≥ 3% / giảm ≥ 3% so kỳ trước ({ddmm(x?.tu0)} – {ddmm(x?.den0)})</>} />
        {sale ? <Kpi ten="Cửa hàng ngoài chiến dịch" so={ngoai.tb == null ? '—' : tienNgan(ngoai.tb)} phu={<>TB / cửa hàng / ngày · {fmt(ngoai.so)} cửa hàng <Doi v={ngoai.l} /><br />Cùng khu vực đang xem, không thuộc chiến dịch</>} />
          : <Kpi ten="TikTok của cửa hàng (chỉ xem)" so={tienNgan(T.onl / n)} phu={<>TB / ngày · {fmt(ds.filter((c) => c.onl > 0).length)} cửa hàng có đơn<br />Không cộng vào doanh thu tại cửa hàng</>} />}
      </div>

      <section className="sc5-khung bcch-bd">
        <div className="sc5-khung-dau">
          <h2>Bản đồ cửa hàng <small>vòng to theo doanh thu TB / ngày · bấm một cửa hàng để xem nhanh</small></h2>
          <div className="sc5-seg" role="group" aria-label="Tô màu theo">
            {MAU_TO.map(([k, t]) => <button key={k} className={mauTo === k ? 'on' : ''} onClick={() => setMauTo(k)}>{t}</button>)}
          </div>
        </div>
        <div className="bcch-bd-luoi">
          <KhungBanDo ds={dsBd} kieu={kieu} tip={tip} chon={chon} onChon={setChon} />
          <aside className="bcch-bd-ben">
            {cc ? (
              <div className="bcch-nhanh">
                <small>{KV_TEN[cc.kv] || cc.kv} · {cc.ma} · {tenNhom(cc.nhom)}</small>
                <b>{cc.ten}</b>
                {cc.dia_chi && <p>{cc.dia_chi}</p>}
                <dl>
                  <dt>Doanh thu TB / ngày</dt><dd>{tienNgan(cc.tb)} <Doi v={cc.l} /></dd>
                  <dt>Hạng trong khu vực</dt><dd>{cc.hangKv ? `${cc.hangKv} / ${cc.soKv}` : '—'}</dd>
                  <dt>Đơn TB / ngày</dt><dd>{fmt(cc.donn, 1)}</dd>
                  <dt>Giá trị TB / đơn</dt><dd>{cc.gtd == null ? '—' : ng(cc.gtd) + 'k'}</dd>
                  <dt>Điểm sức khỏe</dt><dd>{cc.sk == null ? '—' : <><span className="bcch-sk" style={{ background: mucSk(cc.sk)[3] }}>{fmt(cc.sk, 0)}</span> {mucSk(cc.sk)[1]}</>}</dd>
                  {cc.onl > 0 && <><dt>TikTok (riêng)</dt><dd>{tienNgan(cc.onln)} / ngày</dd></>}
                </dl>
                {(cc.ly_do || []).length > 0 && <ul>{cc.ly_do.slice(0, 3).map((l) => <li key={l}>{l}</li>)}</ul>}
                <button className="sc5-nut" onClick={() => moHoSo(cc.ma)}>Mở hồ sơ cửa hàng</button>
              </div>
            ) : (
              <div className="bcch-chu-giai">
                <b>{MAU_TO.find(([k]) => k === mauTo)[1]}</b>
                {mauTo === 'sk' && MUC_SK.map(([k, t, ng0, m]) => <span key={k}><i style={{ background: m }} />{t}{ng0 >= 0 ? ` (từ ${ng0})` : ' (dưới 35)'}</span>)}
                {mauTo === 'lech' && [['#2FB36B', 'Tăng từ 3%'], ['#CBA45A', 'Đi ngang (±3%)'], ['#E5484D', 'Giảm từ 3%'], ['#8C9BAB', 'Chưa có kỳ trước']].map(([m, t]) => <span key={t}><i style={{ background: m }} />{t}</span>)}
                {mauTo === 'kv' && [...new Set(ds.map((c) => c.kv))].map((k) => <span key={k}><i style={{ background: KV_MAU[k] }} />{KV_TEN[k] || k}</span>)}
                <p>{fmt(dsBd.length)} / {fmt(ds.length)} cửa hàng có toạ độ.</p>
              </div>)}
          </aside>
        </div>
      </section>

      <section className="sc5-khung">
        <div className="sc5-khung-dau">
          <h2>Bảng xếp hạng cửa hàng <small>{tenKenh(kenh)} · {ddmm(x?.tu)} – {ddmm(x?.den)} · bấm tên để mở hồ sơ</small></h2>
          {coSk && (
            <div className="sc5-seg" role="group" aria-label="Lọc theo mức sức khỏe">
              <button className={!mucLoc ? 'on' : ''} onClick={() => setMucLoc('')}>Tất cả<i>{ds.length}</i></button>
              {MUC_SK.map(([k, t]) => dem[k] ? <button key={k} className={mucLoc === k ? 'on' : ''} onClick={() => setMucLoc(k)}>{t}<i>{dem[k]}</i></button> : null)}
            </div>)}
        </div>
        <div className="sc5-bang-o keo">
          <table className={'sc5-bang bcch-xh' + (sale ? ' co-cd' : '')}>
            <colgroup><col className="c-so" /><col className="c-ten" /><col /><col /><col /><col /><col /><col /><col /><col /><col /><col />{sale && <col />}<col className="c-ly" /></colgroup>
            <thead><tr>
              <th className="dinh d1">#</th><DauSx k="ten" sx={sx} doi={doi} cls="trai dinh d2" tang>Cửa hàng</DauSx>
              <DauSx k="tb" sx={sx} doi={doi}><span className="sc5-th2">Doanh thu TB / ngày<small>triệu</small></span></DauSx>
              <DauSx k="l" sx={sx} doi={doi}>So kỳ trước</DauSx>
              <DauSx k="hangKv" sx={sx} doi={doi} tang>Hạng KV</DauSx>
              <DauSx k="donn" sx={sx} doi={doi}>Đơn TB / ngày</DauSx>
              <DauSx k="gtd" sx={sx} doi={doi}><span className="sc5-th2">Giá trị TB / đơn<small>nghìn</small></span></DauSx>
              <DauSx k="spd" sx={sx} doi={doi}>SP / đơn</DauSx>
              <DauSx k="sale" sx={sx} doi={doi}>Tỷ trọng sale</DauSx>
              <DauSx k="onln" sx={sx} doi={doi} cls="bcch-tt"><span className="sc5-th2">TikTok / ngày<small>triệu · riêng</small></span></DauSx>
              <DauSx k="sk" sx={sx} doi={doi}>Điểm sức khỏe</DauSx>
              <DauSx k="skd" sx={sx} doi={doi}><span className="sc5-th2">Điểm so 7 ngày<small>trước</small></span></DauSx>
              {sale && <DauSx k="chenh" sx={sx} doi={doi}><span className="sc5-th2">So ngoài chiến dịch<small>điểm %</small></span></DauSx>}
              <th className="trai">Lý do chính (điểm sức khỏe)</th>
            </tr></thead>
            <tbody>
              <tr className="tong khong-bam"><td className="dinh d1" /><td className="trai dinh d2">Tổng {fmt(T.so)} cửa hàng</td><td className="so gia">{tr(T.dt / n)}</td><td className="so"><Doi v={lech(T.dt, T.dt0)} /></td><td className="so" />
                <td className="so">{fmt(T.don / n, T.don / n < 100 ? 1 : 0)}</td><td className="so gia">{ng(chia(T.dt, T.don))}</td><td className="so">{fmt(chia(T.sl, T.don), 2)}</td><td className="so">{ptChu(pt(T.dts, T.dt))}</td>
                <td className="so gia bcch-tt">{tr(T.onl / n)}</td><td className="so">{skTb == null ? '—' : fmt(skTb, 1)}</td><td className="so" />{sale && (() => { const c0 = lech(T.dt, T.dt0) != null && ngoai.l != null ? lech(T.dt, T.dt0) - ngoai.l : null; return <td className={'so' + (c0 == null ? ' mo' : c0 >= 0 ? ' xanh' : ' do')} title={ngoai.l == null ? '' : 'Nhóm ngoài chiến dịch ' + lechChu(ngoai.l)}>{c0 == null ? '—' : (c0 >= 0 ? '+' : '−') + fmt(Math.abs(c0), 1)}</td>; })()}<td /></tr>
              {hien.map((c, i) => { const m = mucSk(c.sk); return (
                <tr key={c.ma} onClick={() => moHoSo(c.ma)} className={chon === c.ma ? 'bcch-chon' : ''}>
                  <td className="so mo dinh d1">{i + 1}</td>
                  <td className="trai ten dinh d2"><b>{c.ten}</b><small><i className="bcch-cham nho" style={{ background: KV_MAU[c.kv] }} />{KV_TEN[c.kv] || c.kv} · {tenNhom(c.nhom)}{c.cd ? ' · chiến dịch' + (c.bat_dau ? ' ' + ddmm(c.bat_dau) : '') : ''}</small></td>
                  <td className="so gia dam">{tr(c.tb)}</td><td className="so"><Doi v={c.l} /></td>
                  <td className="so">{c.hangKv ? `${c.hangKv}/${c.soKv}` : '—'}</td><td className="so">{fmt(c.donn, 1)}</td><td className="so gia">{ng(c.gtd)}</td>
                  <td className="so">{c.spd == null ? '—' : fmt(c.spd, 2)}</td><td className="so">{ptChu(c.sale, 0)}</td>
                  <td className={'so gia bcch-tt' + (c.onl ? '' : ' mo')}>{c.onl ? tr(c.onln) : '—'}</td>
                  <td className="so">{m ? <span className="bcch-sk" style={{ background: m[3] }} title={m[1]}>{fmt(c.sk, 0)}</span> : '—'}</td>
                  <td className={'so' + (c.skd == null ? ' mo' : c.skd >= 3 ? ' xanh' : c.skd <= -3 ? ' do' : '')}>{c.skd == null ? '—' : (c.skd > 0 ? '+' : c.skd < 0 ? '−' : '') + fmt(Math.abs(c.skd), 1)}</td>
                  {sale && <td className={'so' + (c.chenh == null ? ' mo' : c.chenh >= 0 ? ' xanh' : ' do')}>{c.chenh == null ? '—' : (c.chenh >= 0 ? '+' : '−') + fmt(Math.abs(c.chenh), 1)}</td>}
                  <td className="trai bcch-ly" title={(c.ly_do || []).join('\n')}>{(c.ly_do || [])[0] || ''}</td>
                </tr>); })}
            </tbody>
          </table>
        </div>
        <p className="sc5-ghi">Điểm sức khỏe 0–100 (doanh thu · hàng hóa · vận hành · nhân sự), chấm mỗi đêm theo khu vực của cửa hàng. Hạng KV xếp theo doanh thu trong kỳ trong cùng khu vực.
          {sale ? ' So ngoài chiến dịch = % thay đổi của cửa hàng − % thay đổi TB / cửa hàng của nhóm ngoài chiến dịch cùng khu vực.' : ''}</p>
      </section>
    </div>
  );
}
