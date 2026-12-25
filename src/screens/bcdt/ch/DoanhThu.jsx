// NEW - 3.242.x: PHẦN 2 · THẺ DOANH THU (chế độ Toàn bộ cửa hàng) — fn_bc_ch (SQL 395)
//   Thẻ số (TB / ngày + so kỳ trước cùng độ dài) · diễn biến theo ngày · cơ cấu Mũ BH / Nón vải → chính / sale (phụ kiện riêng)
//   · bảng khu vực → cửa hàng (cộng khớp tổng) · bảng doanh thu từng cửa hàng theo ngày (KHÔNG cộng dồn).
//   TikTok của cửa hàng: cột riêng, chỉ xem, không cộng vào doanh thu tại cửa hàng.
import { Fragment, useMemo, useState } from 'react';
import { n0, fmt, tienNgan, ddmm, ngayVN, dsNgay, thuCua, MAU, KV_MAU, KV_TEN, KV_THU_TU } from '../chung.js';
import { BdCot } from '../../pthcm/BieuDo.jsx';
import { useSx, DauSx } from '../../pthcm/bd/Bang.jsx';
import { IcIn } from '../../../lib/icons.jsx';
import { gopCuaHang, tongCua, theoKv, theoNgay, cuaHangNgay, sapXep, tr, ng, chia, pt, ptChu, lech, lop, lechChu, tenKenh, tenNhom } from './tienIch.js';

const Doi = ({ moi, cu, nho }) => { const v = lech(moi, cu); return <span className={'sc5-doi ' + lop(v) + (nho ? ' nho' : '')}>{lechChu(v)}</span>; };
const Kpi = ({ ten, so, phu, lop: l }) => <div className={'sc5-k' + (l ? ' ' + l : '')}><span>{ten}</span><b>{so}</b><em>{phu}</em></div>;

export default function DoanhThu({ d, kenh, moHoSo, moIn }) {   // moIn({ sx, tuan }): mở hộp in theo bảng đang xem (3.248.0)
  const n = n0(d?.n) || 1;
  const ds = useMemo(() => gopCuaHang(d, kenh), [d, kenh]);
  const T = useMemo(() => tongCua(ds), [ds]);
  const ngayKy = useMemo(() => (d ? dsNgay(d.tu, d.den) : []), [d]);
  const nt = useMemo(() => theoNgay(d, kenh, ngayKy), [d, kenh, ngayKy]);
  const coSale = T.bhs + T.nvs;
  const tat = kenh === 'TAT';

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
        <Kpi lop="bcch-k-tt" ten="TikTok của cửa hàng (chỉ xem)" so={tienNgan(T.onl / n)}
          phu={<>{fmt(T.onlDon / n, 1)} đơn / ngày <Doi moi={T.onl} cu={T.onl0} nho /><br />Không cộng vào doanh thu tại cửa hàng</>} />
      </div>

      <DienBien nt={nt} T={T} n={n} kenh={kenh} />
      <CoCau T={T} n={n} />
      <BangKv ds={ds} T={T} n={n} kenh={kenh} moHoSo={moHoSo} />
      <BangNgay d={d} ds={ds} T={T} n={n} kenh={kenh} ngayKy={ngayKy} nt={nt} moHoSo={moHoSo} moIn={moIn} />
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

/* ---------- khu vực → cửa hàng ---------- */
const COT_KV = (tat) => [
  ['so', 'Số CH'], ['dtn', 'Doanh thu TB / ngày', 'triệu'], ['lech', 'So kỳ trước'],
  ...(tat ? [['chn', 'Cửa hàng / ngày', 'triệu'], ['dsn', 'Đội sale / ngày', 'triệu']] : []),
  ['donn', 'Đơn TB / ngày'], ['gtd', 'Giá trị TB / đơn', 'nghìn'], ['gsp', 'Giá bán TB / SP', 'nghìn'], ['spd', 'SP / đơn'], ['sale', 'Tỷ trọng sale'],
  ['tbch', 'TB / cửa hàng / ngày', 'triệu'], ['onl', 'TikTok cửa hàng / ngày', 'triệu · riêng'],
];
const giaTri = (r, k, n) => ({
  so: r.so, dtn: r.dt / n, lech: lech(r.dt, r.dt0), chn: r.ch / n, dsn: r.ds / n, donn: r.don / n, gtd: chia(r.dt, r.don), gsp: chia(r.dt, r.sl),
  spd: chia(r.sl, r.don), sale: pt(r.bhs + r.nvs, r.dt), tbch: r.so ? r.dt / n / r.so : null, onl: r.onl / n, ten: r.ten,
}[k]);
function OKv({ r, k, n }) {
  const v = giaTri(r, k, n);
  if (k === 'so') return <td className="so">{fmt(v)}</td>;
  if (k === 'lech') return <td className="so"><Doi moi={r.dt} cu={r.dt0} nho /></td>;
  if (['gtd', 'gsp'].includes(k)) return <td className="so gia">{ng(v)}</td>;
  if (k === 'spd') return <td className="so">{v == null ? '—' : fmt(v, 2)}</td>;
  if (k === 'donn') return <td className="so">{fmt(v, v < 100 ? 1 : 0)}</td>;
  if (k === 'sale') return <td className="so">{ptChu(v)}</td>;
  if (k === 'onl') return <td className={'so gia bcch-tt' + (!r.onl ? ' mo' : '')}>{r.onl ? tr(v) : '—'}</td>;
  return <td className="so gia">{v == null ? '—' : tr(v)}</td>;
}
function BangKv({ ds, T, n, kenh, moHoSo }) {
  const [sx, doi] = useSx('dtn');
  const [mo, setMo] = useState({});
  const tat = kenh === 'TAT';
  const cot = COT_KV(tat);
  const nhom = useMemo(() => theoKv(ds.map((c) => ({ ...c, so: c.hd !== false ? 1 : 0 })), KV_THU_TU), [ds]);
  const motKv = nhom.length <= 1;
  const sxDs = (a) => sapXep(a, sx.k, sx.tang, (r, k) => (k === 'ten' ? r.ten : giaTri(r, k, n)));
  const kvRows = sxDs(nhom.map((g) => ({ ...g.t, ten: KV_TEN[g.kv] || g.kv, kv: g.kv, so: g.so, dsCh: g.ds })));   // dsCh: danh sách cửa hàng (không đè số đội sale 'ds')
  const soCh = ds.filter((c) => c.hd !== false).length;
  const tong = { ...T, so: soCh };
  const dongCh = (c, i) => (
    <tr key={c.ma} onClick={() => moHoSo(c.ma)} className={motKv ? '' : 'bcch-con'}>
      <td className="so mo dinh d1">{i + 1}</td>
      <td className="trai ten dinh d2"><b>{c.ten}</b><small>{c.ma} · {tenNhom(c.nhom)}{c.cd ? ' · trong chiến dịch sale' : ''}{c.hd === false ? ' · ngừng hoạt động' : ''}</small></td>
      {cot.map(([k]) => (k === 'so' ? <td key={k} className="so mo">—</td> : <OKv key={k} r={{ ...c, so: 1 }} k={k} n={n} />))}
    </tr>);
  return (
    <section className="sc5-khung">
      <div className="sc5-khung-dau">
        <h2>{motKv ? 'Theo cửa hàng' : 'Theo khu vực → cửa hàng'} <small>{tenKenh(kenh)} · TikTok của cửa hàng là cột riêng, không cộng vào doanh thu · bấm tên cửa hàng để mở hồ sơ</small></h2>
        {!motKv && <div className="sc5-seg"><button onClick={() => setMo(Object.fromEntries(nhom.map((g) => [g.kv, true])))}>Mở tất cả</button><button onClick={() => setMo({})}>Thu gọn</button></div>}
      </div>
      <div className="sc5-bang-o keo">
        <table className="sc5-bang bcch-kv" style={{ '--c': cot.length }}>
          <colgroup><col className="c-so" /><col className="c-ten" />{cot.map(([k]) => <col key={k} />)}</colgroup>
          <thead><tr><th className="dinh d1">#</th><DauSx k="ten" sx={sx} doi={doi} cls="trai dinh d2" tang>{motKv ? 'Cửa hàng' : 'Khu vực / cửa hàng'}</DauSx>
            {cot.map(([k, t, dv]) => <DauSx key={k} k={k} sx={sx} doi={doi} cls={k === 'onl' ? 'bcch-tt' : ''}><span className="sc5-th2">{t}{dv && <small>{dv}</small>}</span></DauSx>)}</tr></thead>
          <tbody>
            <tr className="tong khong-bam"><td className="dinh d1" /><td className="trai dinh d2">Tổng {soCh} cửa hàng</td>{cot.map(([k]) => <OKv key={k} r={tong} k={k} n={n} />)}</tr>
            {motKv ? sxDs(ds).map(dongCh) : kvRows.map((g) => (
              <Fragment key={g.kv}>
                <tr className="bcch-kvr" onClick={() => setMo((x) => ({ ...x, [g.kv]: !x[g.kv] }))} aria-expanded={!!mo[g.kv]}>
                  <td className="so dinh d1"><span className={'bcch-mui' + (mo[g.kv] ? ' mo' : '')} aria-hidden="true" /></td>
                  <td className="trai ten dinh d2"><b><i className="bcch-cham" style={{ background: KV_MAU[g.kv] }} />{g.ten}</b><small>{mo[g.kv] ? 'Bấm để thu gọn' : `Bấm để xem ${g.so} cửa hàng`}</small></td>
                  {cot.map(([k]) => <OKv key={k} r={g} k={k} n={n} />)}
                </tr>
                {mo[g.kv] && sxDs(g.dsCh).map(dongCh)}
              </Fragment>))}
          </tbody>
        </table>
      </div>
      <p className="sc5-ghi">Dòng Tổng = cộng các khu vực = cộng mọi cửa hàng (không cắt dòng). Giá trị TB / đơn = doanh thu ÷ số đơn; Giá bán TB / SP = doanh thu ÷ số lượng (Mũ BH + Nón vải).</p>
    </section>
  );
}

/* ---------- doanh thu từng cửa hàng theo ngày (KHÔNG cộng dồn); kỳ > 31 ngày gộp tuần ---------- */
function BangNgay({ d, ds, T, n, kenh, ngayKy, nt, moHoSo, moIn }) {
  const [sx, doi] = useSx('tb');
  const [kieu, setKieu] = useState(n > 31 ? 'tuan' : 'ngay');
  const cn = useMemo(() => cuaHangNgay(d, kenh, n), [d, kenh, n]);
  const cot = useMemo(() => {
    if (kieu !== 'tuan') return ngayKy.map((s, i) => ({ k: 'd' + i, ds: [i], t1: thuCua(s), t2: ddmm(s), cuoi: ['T7', 'CN'].includes(thuCua(s)) }));
    const c = [];
    ngayKy.forEach((s, i) => { if (!c.length || thuCua(s) === 'T2') c.push({ k: 'w' + i, ds: [], tu: s }); const o = c[c.length - 1]; o.ds.push(i); o.den = s; });
    return c.map((o) => ({ ...o, t1: 'Tuần', t2: `${ddmm(o.tu).slice(0, 2)}–${ddmm(o.den)}` }));
  }, [ngayKy, kieu]);
  const o = (a, c) => c.ds.reduce((s, i) => s + (a ? a[i] : 0), 0);
  const lay = (r, k) => (k === 'ten' ? r.ten : k === 'tong' ? r.dt : k === 'tb' ? r.dt / n : k === 'lech' ? lech(r.dt, r.dt0) : o(cn.get(r.ma), cot.find((c) => c.k === k) || { ds: [] }));
  const hang = sapXep(ds.filter((c) => c.dt || c.dt0 || c.hd !== false), sx.k, sx.tang, lay);
  const tongNgay = nt.map((x) => x.dt);
  const nhieu = cot.length > 14;
  return (
    <section className="sc5-khung">
      <div className="sc5-khung-dau">
        <h2>Doanh thu từng cửa hàng theo {kieu === 'tuan' ? 'tuần' : 'ngày'} <small>triệu đồng · mỗi ô là số của riêng ngày đó, không cộng dồn · {tenKenh(kenh)}</small></h2>
        <div className="sc5-seg"><button className={kieu === 'ngay' ? 'on' : ''} onClick={() => setKieu('ngay')}>Theo ngày</button><button className={kieu === 'tuan' ? 'on' : ''} onClick={() => setKieu('tuan')}>Theo tuần</button></div>
        {moIn && <button type="button" className="sc5-nut on bcch-in" onClick={() => moIn({ sx: { ...sx, k: sx.k === 'tb' ? 'dtn' : sx.k }, tuan: kieu === 'tuan' })}><IcIn /> In bảng này</button>}
      </div>
      <div className="sc5-bang-o keo">
        <table className={'sc5-bang sc5-ngay bcch-ngay' + (nhieu ? ' nhieu' : '')} style={{ '--n': cot.length }}>
          <colgroup><col className="c-so" /><col className="c-ten" /><col className="c-tong" /><col className="c-tb" /><col className="c-doi" />{cot.map((c) => <col key={c.k} />)}</colgroup>
          <thead><tr>
            <th className="dinh d1">#</th><DauSx k="ten" sx={sx} doi={doi} cls="trai dinh d2" tang>Cửa hàng</DauSx>
            <DauSx k="tong" sx={sx} doi={doi}>Cả kỳ</DauSx><DauSx k="tb" sx={sx} doi={doi}>TB / ngày</DauSx><DauSx k="lech" sx={sx} doi={doi}>So kỳ trước</DauSx>
            {cot.map((c) => <DauSx key={c.k} k={c.k} sx={sx} doi={doi} cls={'ngay' + (c.cuoi ? ' cuoi-tuan' : '')}><span className="sc5-th2">{c.t1}<small>{c.t2}</small></span></DauSx>)}
          </tr></thead>
          <tbody>
            <tr className="tong khong-bam"><td className="dinh d1" /><td className="trai dinh d2">Tổng {hang.length} cửa hàng</td><td className="so">{tr(T.dt)}</td><td className="so tb">{tr(T.dt / n)}</td>
              <td className="so"><Doi moi={T.dt} cu={T.dt0} nho /></td>{cot.map((c) => <td key={c.k} className="so">{tr(c.ds.reduce((s, i) => s + n0(tongNgay[i]), 0))}</td>)}</tr>
            {hang.map((r, i) => { const a = cn.get(r.ma); return (
              <tr key={r.ma} onClick={() => moHoSo(r.ma)}>
                <td className="so mo dinh d1">{i + 1}</td>
                <td className="trai ten dinh d2"><b>{r.ten}</b><small><i className="bcch-cham nho" style={{ background: KV_MAU[r.kv] }} />{KV_TEN[r.kv] || r.kv} · {r.ma}</small></td>
                <td className="so">{tr(r.dt)}</td><td className="so tb">{tr(r.dt / n)}</td><td className="so"><Doi moi={r.dt} cu={r.dt0} nho /></td>
                {cot.map((c) => { const v = o(a, c); return <td key={c.k} className={'so' + (v ? '' : ' khong')}>{v ? tr(v) : '0'}</td>; })}
              </tr>); })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
