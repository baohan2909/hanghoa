// NEW - 3.242.x: PHẦN 2 · THẺ DOANH THU (chế độ Toàn bộ cửa hàng) — fn_bc_ch (SQL 395)
//   Thẻ số (TB / ngày + so kỳ trước cùng độ dài) · diễn biến theo ngày · cơ cấu Mũ BH / Nón vải → chính / sale (phụ kiện riêng)
//   · bảng khu vực → cửa hàng (cộng khớp tổng) · bảng doanh thu từng cửa hàng theo ngày (KHÔNG cộng dồn).
//   TikTok của cửa hàng: cột riêng, chỉ xem, không cộng vào doanh thu tại cửa hàng.
import { Fragment, useMemo, useState } from 'react';
import { n0, fmt, tienNgan, ddmm, ngayVN, dsNgay, thuCua, MAU, KV_MAU, KV_TEN, KV_THU_TU } from '../chung.js';
import { BdCot } from '../../pthcm/BieuDo.jsx';
import { useSx, DauSx } from '../../pthcm/bd/Bang.jsx';
import { IcIn } from '../../../lib/icons.jsx';
import { gopCuaHang, tongCua, theoNgay, sapXep, tr, ng, chia, pt, ptChu, lech, lop, lechChu, tenKenh, tenNhom } from './tienIch.js';
import { NHOM_COT, HQ, COT_NS, cotGoc, congDs, gomXem, demHq, chuHq } from './cotCh.js';   // NEW - 3.253.0: cột dùng chung cho xem và in
import CotChon, { useCot } from './CotChon.jsx';
import { useNs } from './dungNs.js';

const Doi = ({ moi, cu, nho }) => { const v = lech(moi, cu); return <span className={'sc5-doi ' + lop(v) + (nho ? ' nho' : '')}>{lechChu(v)}</span>; };
const Kpi = ({ ten, so, phu, lop: l }) => <div className={'sc5-k' + (l ? ' ' + l : '')}><span>{ten}</span><b>{so}</b><em>{phu}</em></div>;

export default function DoanhThu({ d, kenh, moHoSo, moIn, token, pham = {}, lan = 0, homNay = '' }) {   // moIn({ sx, cot, … }): mở hộp in theo bảng đang xem (3.248.0) · pham { kv, nhom, chon }: bộ lọc đang chọn
  const n = n0(d?.n) || 1;
  const ds = useMemo(() => gopCuaHang(d, kenh), [d, kenh]);
  const T = useMemo(() => tongCua(ds), [ds]);
  const soCh = ds.filter((c) => c.hd !== false).length;
  const ngayKy = useMemo(() => (d ? dsNgay(d.tu, d.den) : []), [d]);
  const nt = useMemo(() => theoNgay(d, kenh, ngayKy), [d, kenh, ngayKy]);
  const coSale = T.bhs + T.nvs;
  const tat = kenh === 'TAT';
  // cột đang hiện của hai bảng cửa hàng, nhớ trên máy; cột nhân sự, giờ công có bật thì mới tải chấm công
  const [cotKv, datCotKv] = useCot('ns_bcdt_cot_kv', COT_KV0), [cotNg, datCotNg] = useCot('ns_bcdt_cot_ng', COT_NG0), den = String(d?.den || '').slice(0, 10), tu = String(d?.tu || '').slice(0, 10);
  const ns = useNs([...cotKv, ...cotNg].some((k) => COT_NS.includes(k)), token, { tu, den, ...pham }, lan);
  const dong = useMemo(() => gomXem(d, kenh, ns.m), [d, kenh, ns.m]);
  const chung = { dong, n, kenh, ns, moHoSo, moIn, dangBan: !!homNay && den >= homNay, tu, den };

  return (
    <div className="bcch-than">
      <div className="sc5-kpi bon bcch-kpi">
        <Kpi lop="chinh" ten={`Doanh thu TB / ngày · ${tenKenh(kenh)}`} so={tienNgan(T.dt / n)}
          phu={<>Cả kỳ {tienNgan(T.dt)} <Doi moi={T.dt} cu={T.dt0} /> {tat && <><br />Cửa hàng {tienNgan(T.ch / n)} · Đội sale {tienNgan(T.ds / n)} / ngày</>}</>} />
        <Kpi ten="Số đơn TB / ngày" so={fmt(T.don / n, T.don / n < 100 ? 1 : 0)} phu={<>Cả kỳ {fmt(T.don)} đơn <Doi moi={T.don} cu={T.don0} /><br />Đơn có ít nhất 1 Mũ BH / Nón vải</>} />
        <Kpi ten="Giá trị TB / đơn" so={T.don ? ng(T.dt / T.don) + 'k' : '—'} phu={<>{fmt(chia(T.sl, T.don), 2)} sản phẩm / đơn<br />Kỳ trước {T.don0 ? ng(T.dt0 / T.don0) + 'k' : '—'} · {fmt(chia(T.sl0, T.don0), 2)} SP / đơn</>} />
        <Kpi ten="Giá bán TB / sản phẩm" so={T.sl ? ng(T.dt / T.sl) + 'k' : '—'}
          phu={<>Mũ BH {T.sbhc + T.sbhs ? ng((T.bhc + T.bhs) / (T.sbhc + T.sbhs)) + 'k' : '—'} · Nón vải {T.snvc + T.snvs ? ng((T.nvc + T.nvs) / (T.snvc + T.snvs)) + 'k' : '—'}</>} />
        <Kpi ten="Số lượng TB / ngày" so={fmt(T.sl / n, T.sl / n < 100 ? 1 : 0)}
          phu={<>Mũ BH {fmt((T.sbhc + T.sbhs) / n, 1)} · Nón vải {fmt((T.snvc + T.snvs) / n, 1)} cái / ngày <Doi moi={T.sl} cu={T.sl0} nho /></>} />
        <Kpi ten="Tỷ trọng hàng sale" so={ptChu(pt(coSale, T.dt))} phu={<>Hàng sale {tienNgan(coSale / n)} / ngày<br />Kỳ trước {ptChu(pt(T.dts0, T.dt0))}</>} />
        <Kpi ten="Phụ kiện (tính riêng)" so={tienNgan(T.pk / n)} phu={<>{fmt(T.spk)} cái cả kỳ · TB {tienNgan(T.pk / n)} / ngày<br />Không cộng vào doanh thu</>} />
        <Kpi ten="Doanh thu TB / cửa hàng / ngày" so={soCh ? tienNgan(T.dt / n / soCh) : '—'} phu={<>{fmt(soCh)} cửa hàng đang hoạt động<br />{fmt(ds.filter((c) => c.dt > 0).length)} cửa hàng có doanh thu trong kỳ</>} />
      </div>

      <DienBien nt={nt} T={T} n={n} kenh={kenh} />
      <CoCau T={T} n={n} />
      <BangKv {...chung} chon={cotKv} dat={datCotKv} />
      <BangNgay {...chung} chon={cotNg} dat={datCotNg} ngayKy={ngayKy} />
    </div>
  );
}

/* ---------- diễn biến theo ngày: cột chồng (ngành × chính / sale hoặc theo kênh) + đường mốc TB kỳ trước ---------- */
function DienBien({ nt, T, n, kenh }) {
  const [kieu, setKieu] = useState('ng');
  const nhan = nt.map((x) => x.ngay);
  const chong = kieu === 'kenh' && kenh === 'TAT'
    ? [{ ten: 'Bán tại cửa hàng', mau: '#1E5F63', gt: nt.map((x) => x.ch / 1e6) }, { ten: 'Đội sale', mau: '#CBA45A', gt: nt.map((x) => x.ds / 1e6) }]
    : [{ ten: 'Mũ BH · hàng chính', mau: MAU.bhC, gt: nt.map((x) => x.bhc / 1e6) }, { ten: 'Mũ BH · hàng sale', mau: MAU.bhS, gt: nt.map((x) => x.bhs / 1e6) },
      { ten: 'Nón vải · hàng chính', mau: MAU.nvC, gt: nt.map((x) => x.nvc / 1e6) }, { ten: 'Nón vải · hàng sale', mau: MAU.nvS, gt: nt.map((x) => x.nvs / 1e6) }];
  return (
    <section className="sc5-khung">
      <div className="sc5-khung-dau">
        <h2>Doanh thu theo ngày <small>triệu đồng · {tenKenh(kenh)} · đường đứt: TB / ngày kỳ trước {tienNgan(T.dt0 / n)}</small></h2>
        {kenh === 'TAT' && (
          <div className="sc5-seg" role="group" aria-label="Chia cột">
            <button className={kieu === 'ng' ? 'on' : ''} onClick={() => setKieu('ng')}>Theo ngành</button>
            <button className={kieu === 'kenh' ? 'on' : ''} onClick={() => setKieu('kenh')}>Theo kênh</button>
          </div>)}
      </div>
      <BdCot nhan={nhan} chong={chong} cao={250} fmtY={(v, chiTiet) => (chiTiet ? fmt(v, 1) + ' tr' : fmt(v))}
        nhanX={(s, chiTiet) => (chiTiet ? `${thuCua(s)} ${ngayVN(s)}` : ddmm(s))}
        moc={T.dt0 ? [{ ten: 'TB kỳ trước', gt: T.dt0 / n / 1e6, mau: '#CBA45A' }] : []} />
    </section>
  );
}

/* ---------- cơ cấu Mũ BH / Nón vải → hàng chính / hàng sale; phụ kiện tính riêng ---------- */
function CoCau({ T, n }) {
  const dong = [
    { k: 'bh', ten: 'Mũ bảo hiểm', dt: T.bhc + T.bhs, sl: T.sbhc + T.sbhs, nhom: true },
    { k: 'bhc', ten: 'Hàng chính', dt: T.bhc, sl: T.sbhc, mau: MAU.bhC },
    { k: 'bhs', ten: 'Hàng sale', dt: T.bhs, sl: T.sbhs, mau: MAU.bhS },
    { k: 'nv', ten: 'Nón vải', dt: T.nvc + T.nvs, sl: T.snvc + T.snvs, nhom: true },
    { k: 'nvc', ten: 'Hàng chính', dt: T.nvc, sl: T.snvc, mau: MAU.nvC },
    { k: 'nvs', ten: 'Hàng sale', dt: T.nvs, sl: T.snvs, mau: MAU.nvS },
  ];
  const lat = dong.filter((x) => x.mau);
  return (
    <section className="sc5-khung">
      <div className="sc5-khung-dau"><h2>Cơ cấu doanh thu <small>Mũ bảo hiểm / Nón vải → hàng chính / hàng sale · phụ kiện tính riêng, không cộng vào tổng</small></h2></div>
      <div className="bcch-thanh" role="img" aria-label="Tỷ trọng doanh thu">
        {lat.map((x) => x.dt > 0 && <i key={x.k} style={{ flex: x.dt, background: x.mau }} title={`${x.k.startsWith('bh') ? 'Mũ BH' : 'Nón vải'} · ${x.ten}: ${ptChu(pt(x.dt, T.dt))}`} />)}
      </div>
      <div className="ptb-cg bcch-cg">
        {lat.map((x) => <span key={x.k}><i style={{ background: x.mau }} />{x.k.startsWith('bh') ? 'Mũ BH' : 'Nón vải'} · {x.ten.toLowerCase()} {ptChu(pt(x.dt, T.dt))}</span>)}
      </div>
      <div className="sc5-bang-o">
        <table className="sc5-bang bcch-cc">
          <colgroup><col className="c-ten" /><col /><col /><col /><col /><col /><col /></colgroup>
          <thead><tr><th className="trai">Nhóm hàng</th><th>Doanh thu TB / ngày<br /><small>triệu</small></th><th>Tỷ trọng</th><th>Số lượng TB / ngày</th><th>Giá bán TB / SP<br /><small>nghìn</small></th><th>Doanh thu cả kỳ<br /><small>triệu</small></th><th>Số lượng cả kỳ</th></tr></thead>
          <tbody>
            {dong.map((x) => (
              <tr key={x.k} className={'khong-bam' + (x.nhom ? ' bcch-nhom' : '')}>
                <td className="trai ten">{x.mau ? <span className="bcch-lui"><i className="bcch-cham" style={{ background: x.mau }} />{x.ten}</span> : <b>{x.ten}</b>}</td>
                <td className="so gia">{tr(x.dt / n)}</td><td className="so">{ptChu(pt(x.dt, T.dt))}</td><td className="so">{fmt(x.sl / n, 1)}</td>
                <td className="so gia">{x.sl ? ng(x.dt / x.sl) : '—'}</td><td className="so gia">{tr(x.dt)}</td><td className="so">{fmt(x.sl)}</td>
              </tr>))}
            <tr className="tong khong-bam"><td className="trai">Tổng (Mũ BH + Nón vải)</td><td className="so gia">{tr(T.dt / n)}</td><td className="so">100%</td><td className="so">{fmt(T.sl / n, 1)}</td>
              <td className="so gia">{T.sl ? ng(T.dt / T.sl) : '—'}</td><td className="so gia">{tr(T.dt)}</td><td className="so">{fmt(T.sl)}</td></tr>
            <tr className="khong-bam bcch-pk"><td className="trai">Phụ kiện <small>tính riêng</small></td><td className="so gia">{tr(T.pk / n)}</td><td className="so mo">—</td><td className="so">{fmt(T.spk / n, 1)}</td>
              <td className="so gia">{T.spk ? ng(T.pk / T.spk) : '—'}</td><td className="so gia">{tr(T.pk)}</td><td className="so">{fmt(T.spk)}</td></tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}

/* ---------- cột: cùng danh sách với bản in (cotCh.js) ---------- */
const COT_KV0 = ['so', 'dtn', 'lech', 'tbch', 'chn', 'dsn', 'psale', 'don', 'gtd', 'gsp', 'nguoi', 'gio', 'giol', 'dtg', 'dtgl', 'hq'];
const COT_NG0 = ['tong', 'dtn', 'lech', 'sngay', 'ngay'];
const DON_VI = { tien: 'triệu', chenh: 'triệu', nghin: 'nghìn' };
const Lech = ({ v, trung }) => <span className={'sc5-doi nho ' + (trung ? (v == null ? 'khong' : 'bang') : lop(v))}>{lechChu(v)}</span>;
function O({ c, r, cls = '' }) {
  const v = c.lay(r);
  if (c.loai === 'lech') return <td className={'so ' + cls}><Lech v={v} trung={!c.mau} /></td>;
  if (c.loai === 'hq') return <td className={'so ' + cls}>{v ? <span className={'hqo ' + HQ[5 - v][1]}>{chuHq(v)}</span> : <span className="mo">—</span>}</td>;
  let t = c.k === 'sngay' ? '' : '—';   // chưa sale thì để trống, giống bản in
  if (v != null && isFinite(v)) {
    if (c.loai === 'tien') t = tr(v); else if (c.loai === 'chenh') t = (v > 0 ? '+' : v < 0 ? '−' : '') + tr(Math.abs(v)); else if (c.loai === 'nghin') t = ng(v); else if (c.loai === 'pt') t = ptChu(v);
    else if (c.loai === 'le2') t = fmt(v, 2); else if (c.loai === 'dem') t = fmt(v); else if (c.loai === 'gio') t = v ? fmt(v, v < 100 ? 1 : 0) : '—'; else if (c.loai === 'dem0') t = v ? fmt(v) : '—'; else if (c.loai === 'le1') t = v ? fmt(v, 1) : '—'; else t = fmt(v, v < 100 ? 1 : 0);
  }
  return <td className={'so' + (['tien', 'chenh', 'nghin'].includes(c.loai) ? ' gia' : '') + (c.k === 'dtg' ? ' bcch-dam' : '') + ' ' + cls}>{t}</td>;
}
const Ten = ({ c }) => <span className="sc5-th2">{c.tenDai || c.ten}{DON_VI[c.loai] && <small>{DON_VI[c.loai]}</small>}</span>;
const layCua = (cot) => (r, k) => (k === 'ten' ? r.ten : cot.find((c) => c.k === k)?.lay(r));
const GhiNs = ({ ns, cot, kenh, dangBan }) => { const co = cot.some((c) => COT_NS.includes(c.k)); if (!co) return null; return <>{ns.dang ? ' Đang lấy giờ công…' : ns.loi ? ` Chưa lấy được giờ công: ${ns.loi}` : ` Nhân sự, giờ công theo chấm công${kenh === 'CH' ? ', chỉ nhân viên cửa hàng, không gồm đội sale' : ''}, gồm cả giờ chờ duyệt và chưa giải trình. Cửa hàng không có giờ công trong kỳ thì không tính vào doanh thu / giờ công.`}{cot.some((c) => ['hq', 'dtgl'].includes(c.k)) && ' Hiệu quả: so doanh thu mỗi giờ công với kỳ trước; tăng, kém hiệu quả là doanh thu tăng nhưng mỗi giờ công bán ít hơn.'}{dangBan && ' Kỳ này có hôm nay, số còn thay đổi đến hết ngày.'}</>; };

/* ---------- khu vực → cửa hàng ---------- */
function BangKv({ dong, n, kenh, ns, moHoSo, moIn, dangBan, chon, dat }) {
  const [sx, doi] = useSx('dtn'), [mo, setMo] = useState({}), [hq, setHq] = useState(0);
  const motKv = new Set(dong.map((c) => c.kv)).size <= 1;
  const tatCot = useMemo(() => cotGoc({ mot: n === 1, so: n === 1 ? 'So hôm trước' : 'So kỳ trước', cu: n === 1 ? 'hôm trước' : 'kỳ trước', tat: kenh === 'TAT', nhieuKv: !motKv }), [n, kenh, motKv]);
  const cot = tatCot.filter((c) => chon.includes(c.k)), lay = layCua(tatCot), sxDung = sx.k === 'ten' || tatCot.some((c) => c.k === sx.k) ? sx : { k: 'dtn', tang: false };
  const coHq = !!ns.m && cot.some((c) => COT_NS.includes(c.k)), hqDung = coHq ? hq : 0;
  const ds = useMemo(() => (hqDung ? dong.filter((r) => r.hq === hqDung) : dong), [dong, hqDung]);
  const nhom = useMemo(() => KV_THU_TU.map((k) => ({ kv: k, ten: KV_TEN[k] || k, dsCh: ds.filter((c) => c.kv === k) })).filter((g) => g.dsCh.length).map((g) => ({ ...congDs(g.dsCh, n, n), ...g })), [ds, n]);
  const tong = useMemo(() => congDs(ds, n, n), [ds, n]), sxDs = (a) => sapXep(a, sxDung.k, sxDung.tang, lay), mocHq = useMemo(() => demHq(dong), [dong]);
  const dongCh = (c, i) => (
    <tr key={c.ma} onClick={() => moHoSo(c.ma)} className={motKv ? '' : 'bcch-con'}>
      <td className="so mo dinh d1">{i + 1}</td>
      <td className="trai ten dinh d2"><b>{c.ten}</b><small>{c.ma} · {tenNhom(c.nhom)}{c.cd ? ' · trong chiến dịch sale' : ''}{c.hd === false ? ' · ngừng hoạt động' : ''}</small></td>
      {cot.map((x) => (x.k === 'so' ? <td key={x.k} className="so mo">—</td> : <O key={x.k} c={x} r={c} />))}
    </tr>);
  return (
    <section className="sc5-khung">
      <div className="sc5-khung-dau">
        <h2>{motKv ? 'Theo cửa hàng' : 'Theo khu vực → cửa hàng'} <small>{tenKenh(kenh)} · bấm tên cửa hàng để mở hồ sơ</small></h2>
        {!motKv && <div className="sc5-seg"><button onClick={() => setMo(Object.fromEntries(nhom.map((g) => [g.kv, true])))}>Mở tất cả</button><button onClick={() => setMo({})}>Thu gọn</button></div>}
        <CotChon nhom={NHOM_COT} ds={tatCot} chon={chon} macDinh={COT_KV0} dat={dat} />
        {moIn && <button type="button" className="sc5-nut on bcch-in" onClick={() => moIn({ sx: sxDung, cot: chon.filter((k) => k !== 'so' && k !== 'tbch'), chia: motKv ? '' : 'kv', loc: hqDung ? 'hq' + hqDung : '', moc: 'ky0' })}><IcIn /> In bảng này</button>}
      </div>
      {coHq && mocHq.some(([, v]) => v) && <div className="hqo-loc" role="group" aria-label="Lọc theo hiệu quả giờ công"><span>Hiệu quả giờ công:</span>
        {mocHq.map(([h, v]) => <button key={h} type="button" className={HQ[h][1] + (hqDung === h ? ' on' : '')} aria-pressed={hqDung === h} onClick={() => setHq(hq === h ? 0 : h)}><i aria-hidden="true" />{HQ[h][0]} <b>{fmt(v)}</b></button>)}
        {hqDung > 0 && <button type="button" onClick={() => setHq(0)}>Xem tất cả</button>}</div>}
      <div className="sc5-bang-o keo">
        <table className="sc5-bang bcch-kv" style={{ '--c': cot.length + (cot.some((c) => c.k === 'hq') ? 0.9 : 0) }}>
          <colgroup><col className="c-so" /><col className="c-ten" />{cot.map((c) => <col key={c.k} className={c.k === 'hq' ? 'c-hq' : ''} />)}</colgroup>
          <thead><tr><th className="dinh d1">#</th><DauSx k="ten" sx={sxDung} doi={doi} cls="trai dinh d2" tang>{motKv ? 'Cửa hàng' : 'Khu vực / cửa hàng'}</DauSx>
            {cot.map((c) => <DauSx key={c.k} k={c.k} sx={sxDung} doi={doi}><Ten c={c} /></DauSx>)}</tr></thead>
          <tbody>
            <tr className="tong khong-bam"><td className="dinh d1" /><td className="trai dinh d2">Tổng {tong.so} cửa hàng</td>{cot.map((c) => <O key={c.k} c={c} r={tong} />)}</tr>
            {motKv ? sxDs(ds).map(dongCh) : sxDs(nhom).map((g) => (
              <Fragment key={g.kv}>
                <tr className="bcch-kvr" onClick={() => setMo((x) => ({ ...x, [g.kv]: !x[g.kv] }))} aria-expanded={!!mo[g.kv]}>
                  <td className="so dinh d1"><span className={'bcch-mui' + (mo[g.kv] ? ' mo' : '')} aria-hidden="true" /></td>
                  <td className="trai ten dinh d2"><b><i className="bcch-cham" style={{ background: KV_MAU[g.kv] }} />{g.ten}</b><small>{mo[g.kv] ? 'Bấm để thu gọn' : `Bấm để xem ${g.so} cửa hàng`}</small></td>
                  {cot.map((c) => <O key={c.k} c={c} r={g} />)}
                </tr>
                {mo[g.kv] && sxDs(g.dsCh).map(dongCh)}
              </Fragment>))}
          </tbody>
        </table>
      </div>
      <p className="sc5-ghi">Dòng Tổng = cộng mọi cửa hàng trong bảng, không cắt dòng. TB 1 đơn = doanh thu ÷ số đơn; TB 1 sản phẩm = doanh thu ÷ số lượng (Mũ BH + Nón vải).<GhiNs ns={ns} cot={cot} kenh={kenh} dangBan={dangBan} /></p>
    </section>
  );
}

/* ---------- doanh thu từng cửa hàng theo ngày (KHÔNG cộng dồn); kỳ > 31 ngày gộp tuần ---------- */
function BangNgay({ dong, n, kenh, ns, moHoSo, moIn, dangBan, ngayKy, chon, dat }) {
  const [sx, doi] = useSx('dtn'), [kieu, setKieu] = useState(n > 31 ? 'tuan' : 'ngay'), tuan = kieu === 'tuan';
  const nhieuKv = new Set(dong.map((c) => c.kv)).size > 1;
  const cotNgay = useMemo(() => {
    if (!tuan) return ngayKy.map((s, i) => ({ k: 'd' + i, ds: [i], t1: thuCua(s), t2: ddmm(s), cuoi: ['T7', 'CN'].includes(thuCua(s)) }));
    const c = [];
    ngayKy.forEach((s, i) => { if (!c.length || thuCua(s) === 'T2') c.push({ k: 'w' + i, ds: [], tu: s }); const o = c[c.length - 1]; o.ds.push(i); o.den = s; });
    return c.map((o) => ({ ...o, t1: 'Tuần', t2: `${ddmm(o.tu).slice(0, 2)}–${ddmm(o.den)}` }));
  }, [ngayKy, tuan]);
  const tatCot = useMemo(() => cotGoc({ mot: n === 1, so: n === 1 ? 'So hôm trước' : 'So kỳ trước', cu: n === 1 ? 'hôm trước' : 'kỳ trước', tat: kenh === 'TAT' }), [n, kenh]);
  const cot = tatCot.filter((c) => chon.includes(c.k)), coNgay = n > 1 && chon.includes('ngay'), dsNg = coNgay ? cotNgay : [];
  const o = (r, c) => c.ds.reduce((s, i) => s + n0(r.ngay[i]), 0), lay0 = layCua(tatCot), lay = (r, k) => { const c = dsNg.find((x) => x.k === k); return c ? o(r, c) : lay0(r, k); };
  const sxDung = sx.k === 'ten' || tatCot.some((c) => c.k === sx.k) || dsNg.some((c) => c.k === sx.k) ? sx : { k: 'dtn', tang: false };
  const hang = sapXep(dong.filter((c) => c.dt || c.dt0 || c.hd !== false), sxDung.k, sxDung.tang, lay), tong = congDs(hang, n, n);
  const chonDs = [...(n > 1 ? [{ k: 'ngay', o: 'bang', ten: tuan ? 'Từng tuần' : 'Từng ngày' }] : []), ...tatCot];
  return (
    <section className="sc5-khung">
      <div className="sc5-khung-dau">
        <h2>Doanh thu từng cửa hàng theo {tuan ? 'tuần' : 'ngày'} <small>triệu đồng · mỗi ô là số của riêng ngày đó, không cộng dồn · {tenKenh(kenh)}</small></h2>
        <div className="sc5-seg"><button className={!tuan ? 'on' : ''} onClick={() => setKieu('ngay')}>Theo ngày</button><button className={tuan ? 'on' : ''} onClick={() => setKieu('tuan')}>Theo tuần</button></div>
        <CotChon nhom={NHOM_COT} ds={chonDs} chon={chon} macDinh={COT_NG0} dat={dat} />
        {moIn && <button type="button" className="sc5-nut on bcch-in" onClick={() => moIn({ sx: sxDung, tuan, cot: chon, chia: '', loc: '', moc: 'ky0' })}><IcIn /> In bảng này</button>}
      </div>
      <div className="sc5-bang-o keo">
        <table className={'sc5-bang sc5-ngay bcch-ngay' + (dsNg.length > 14 ? ' nhieu' : '')} style={{ '--n': dsNg.length + Math.max(0, cot.length - 3) * 1.6 }}>
          <colgroup><col className="c-so" /><col className="c-ten" />{cot.map((c) => <col key={c.k} className={c.k === 'hq' ? 'c-hq' : c.k === 'tong' ? 'c-tong' : 'c-tb'} />)}{dsNg.map((c) => <col key={c.k} />)}</colgroup>
          <thead><tr>
            <th className="dinh d1">#</th><DauSx k="ten" sx={sxDung} doi={doi} cls="trai dinh d2" tang>Cửa hàng</DauSx>
            {cot.map((c) => <DauSx key={c.k} k={c.k} sx={sxDung} doi={doi}><Ten c={{ ...c, tenDai: c.ten }} /></DauSx>)}
            {dsNg.map((c) => <DauSx key={c.k} k={c.k} sx={sxDung} doi={doi} cls={'ngay' + (c.cuoi ? ' cuoi-tuan' : '')}><span className="sc5-th2">{c.t1}<small>{c.t2}</small></span></DauSx>)}
          </tr></thead>
          <tbody>
            <tr className="tong khong-bam"><td className="dinh d1" /><td className="trai dinh d2">Tổng {hang.length} cửa hàng</td>{cot.map((c) => <O key={c.k} c={c} r={tong} cls={c.k === 'dtn' ? 'tb' : ''} />)}{dsNg.map((c) => <td key={c.k} className="so">{tr(o(tong, c))}</td>)}</tr>
            {hang.map((r, i) => (
              <tr key={r.ma} onClick={() => moHoSo(r.ma)}>
                <td className="so mo dinh d1">{i + 1}</td>
                <td className="trai ten dinh d2"><b>{r.ten}</b><small><i className="bcch-cham nho" style={{ background: KV_MAU[r.kv] }} />{nhieuKv ? `${KV_TEN[r.kv] || r.kv} · ` : ''}{r.ma}</small></td>
                {cot.map((c) => <O key={c.k} c={c} r={r} cls={c.k === 'dtn' ? 'tb' : ''} />)}
                {dsNg.map((c) => { const v = o(r, c); return <td key={c.k} className={'so' + (v ? '' : ' khong')}>{v ? tr(v) : '0'}</td>; })}
              </tr>))}
          </tbody>
        </table>
      </div>
      <p className="sc5-ghi">Số ngày sale tính từ ngày cửa hàng mở sale đến hết kỳ, để trống là chưa sale.<GhiNs ns={ns} cot={cot} kenh={kenh} dangBan={dangBan} /></p>
    </section>
  );
}
