// NEW - 3.242.x: PHẦN 2 · THẺ DOANH THU (chế độ Toàn bộ cửa hàng) — fn_bc_ch (SQL 395)
//   Thẻ số · diễn biến theo ngày · cơ cấu Mũ bảo hiểm / Nón vải → chính / sale (phụ kiện riêng)
//   · bảng Theo cửa hàng · bảng doanh thu từng cửa hàng theo ngày (KHÔNG cộng dồn). Tên gọi, cách ghi tiền: ../ten.js (bỏ 3 số 0 cuối ở mọi chỗ).
//   3.254.0: hai bảng dùng chung cột (cotCh.js), sắp xếp hai cột (sapHai.js), cột Nhân sự có ảnh người làm (NhanSuCot.jsx).
import { Fragment, useMemo, useState } from 'react';
import { n0, fmt, ddmm, ngayVN, dsNgay, thuCua, MAU, KV_MAU, KV_TEN } from '../chung.js';
import { TEN, DON_VI, ngh, moiNgay, tenKyTruoc } from '../ten.js';
import { BdCot } from '../../pthcm/BieuDo.jsx';
import { IcIn } from '../../../lib/icons.jsx';
import { gopCuaHang, tongCua, theoNgay, chia, pt, ptChu, lech, lop, lechChu, tenKenh } from './tienIch.js';
import { NHOM_COT, HQ, COT_NS, COT_T11, cotGoc, congDs, gomXem, demHq, chuHq } from './cotCh.js';   // NEW - 3.253.0: cột dùng chung cho xem và in
import { chiaNhom, laNhom } from './sapHai.js';
import CotChon, { useCot } from './CotChon.jsx';
import SapXep, { DauHai, useSapXep } from './SapXep.jsx';
import { OMat, HopNguoi, dsNguoi, soNguoi } from './NhanSuCot.jsx';
import { useNs, useT11, useNguoi } from './dungNs.js';
import { BON, BonDong } from '../TyTrong.jsx';
import { useBangXem, NutBang } from '../BangXem.jsx';

const Doi = ({ moi, cu, nho }) => { const v = lech(moi, cu); return <span className={'sc5-doi ' + lop(v) + (nho ? ' nho' : '')}>{lechChu(v)}</span>; };
const Kpi = ({ ten, so, phu, lop: l }) => <div className={'sc5-k' + (l ? ' ' + l : '')}><span>{ten}</span><b>{so}</b><em>{phu}</em></div>;
const sl1 = (v) => fmt(v, v < 100 && !Number.isInteger(v) ? 1 : 0);

export default function DoanhThu({ d, kenh, moHoSo, moIn, token, pham = {}, lan = 0, homNay = '' }) {   // moIn({ sx, cot, … }): mở hộp in theo bảng đang xem · pham { kv, nhom, chon }: bộ lọc đang chọn
  const n = n0(d?.n) || 1, mot = n === 1, cu = tenKyTruoc(n);
  const ds = useMemo(() => gopCuaHang(d, kenh), [d, kenh]);
  const T = useMemo(() => tongCua(ds), [ds]);
  const soCh = ds.filter((c) => c.hd !== false).length;
  const ngayKy = useMemo(() => (d ? dsNgay(d.tu, d.den) : []), [d]);
  const nt = useMemo(() => theoNgay(d, kenh, ngayKy), [d, kenh, ngayKy]);
  const coSale = T.bhs + T.nvs, tat = kenh === 'TAT';
  // 3.266.0: bốn nhóm hàng của kỳ, và hàng chính / hàng sale so kỳ trước
  const cc = [['BH', 'C', 'bhc', 'sbhc'], ['BH', 'S', 'bhs', 'sbhs'], ['NV', 'C', 'nvc', 'snvc'], ['NV', 'S', 'nvs', 'snvs']].map(([ng, cs, d1, s1]) => ({ ng, cs, dt: T[d1], sl: T[s1] }));
  const coChinh = T.dt - coSale, dtc0 = T.dt0 - T.dts0, diem = T.dt && T.dt0 ? pt(coSale, T.dt) - pt(T.dts0, T.dt0) : null;
  // cột đang hiện của hai bảng cửa hàng, nhớ trên máy; cột nhân sự, giờ công, tháng 11 có bật thì mới tải thêm
  const [cotKv, datCotKv] = useCot('ns_bcdt_cot_ch4', COT_CH0), [cotNg, datCotNg] = useCot('ns_bcdt_cot_ngay4', COT_NG0), den = String(d?.den || '').slice(0, 10), tu = String(d?.tu || '').slice(0, 10);
  const bat = [...cotKv, ...cotNg], can = (k) => bat.some((x) => k.includes(x)), pv = { tu, den, ...pham };
  const ns = useNs(can(COT_NS), token, pv, lan), t11 = useT11(can(COT_T11), token, pv, lan), nguoi = useNguoi(can(['nvk']), token, pv, lan);
  const dong = useMemo(() => gomXem(d, kenh, ns.m, t11.m), [d, kenh, ns.m, t11.m]);
  const [xem, setXem] = useState(null);   // hộp danh sách người của một cửa hàng
  const chung = { dong, n, kenh, ns, t11, nguoi: nguoi.m, moHoSo, moIn, moNguoi: setXem, dangBan: !!homNay && den >= homNay };

  return (
    <div className="bcch-than">
      <div className="bcch-kpi-khoi">
        <p className="bcch-donvi">{DON_VI}</p>
        <div className="sc5-kpi bon bcch-kpi">
          <Kpi lop="chinh" ten={moiNgay(TEN.dt, mot)} so={ngh(T.dt / n)}
            phu={<>{!mot && <>Cả kỳ {ngh(T.dt)} </>}<Doi moi={T.dt} cu={T.dt0} /> so với {cu}{tat && <><br />{TEN.CH} {ngh(T.ch / n)} · {TEN.DS} {ngh(T.ds / n)}</>}</>} />
          <Kpi ten={moiNgay(TEN.don, mot)} so={sl1(T.don / n)} phu={<>{!mot && <>Cả kỳ {fmt(T.don)} </>}<Doi moi={T.don} cu={T.don0} /> so với {cu}</>} />
          <Kpi ten={TEN.gtd} so={T.don ? ngh(T.dt / T.don) : '—'} phu={<>{fmt(chia(T.sl, T.don), 2)} sản phẩm / đơn<br />{hoa(cu)} {T.don0 ? ngh(T.dt0 / T.don0) : '—'}</>} />
          <Kpi ten={TEN.gsp} so={T.sl ? ngh(T.dt / T.sl) : '—'}
            phu={<>{TEN.bh} {T.sbhc + T.sbhs ? ngh((T.bhc + T.bhs) / (T.sbhc + T.sbhs)) : '—'} · {TEN.nv} {T.snvc + T.snvs ? ngh((T.nvc + T.nvs) / (T.snvc + T.snvs)) : '—'}</>} />
          <Kpi ten={moiNgay(TEN.sl, mot)} so={sl1(T.sl / n)}
            phu={<>{!mot && <>Cả kỳ {fmt(T.sl)} </>}<Doi moi={T.sl} cu={T.sl0} nho /> so với {cu}<BonDong cc={cc} so={(r) => sl1(r.sl / n)} v={(r) => r.sl} /></>} />
          <Kpi ten={TEN.psale} so={ptChu(pt(coSale, T.dt))} phu={<>{diem != null && <><b className="bcch-diem">{(diem > 0 ? '+' : diem < 0 ? '−' : '±') + fmt(Math.abs(diem), 1)} điểm</b> so với {cu} ({ptChu(pt(T.dts0, T.dt0))})</>}
            <span className="tyt-doi" aria-hidden="true">{BON.map(([g, c, ten, mau]) => { const v = cc.find((x) => x.ng === g && x.cs === c).dt; return v > 0 && <i key={ten} style={{ flex: v, background: mau }} title={`${ten}: ${ptChu(pt(v, T.dt))}`} />; })}</span>
            <span className="tyt-bon bcch-cs"><span><i style={{ background: MAU.bhC }} />{moiNgay(TEN.chinh, mot)}<b>{ngh(coChinh / n)}</b><em><Doi moi={coChinh} cu={dtc0} nho /></em></span><span><i style={{ background: MAU.bhS }} />{moiNgay(TEN.sale, mot)}<b>{ngh(coSale / n)}</b><em><Doi moi={coSale} cu={T.dts0} nho /></em></span></span>
            Sale trong mũ bảo hiểm {ptChu(pt(T.bhs, T.bhc + T.bhs))} · trong nón vải {ptChu(pt(T.nvs, T.nvc + T.nvs))}</>} />
          <Kpi ten={moiNgay(TEN.dtCh, mot)} so={soCh ? ngh(T.dt / n / soCh) : '—'} phu={<>{fmt(soCh)} cửa hàng đang hoạt động<br />{fmt(ds.filter((c) => c.dt > 0).length)} cửa hàng có doanh thu trong kỳ</>} />
          <Kpi ten={moiNgay(TEN.pk, mot)} so={ngh(T.pk / n)} phu={<>{fmt(T.spk)} cái{mot ? '' : ' cả kỳ'}<br />Tính riêng, không cộng vào doanh thu</>} />
        </div>
      </div>

      <DienBien nt={nt} T={T} n={n} kenh={kenh} cu={cu} />
      <CoCau T={T} n={n} />
      <BangCh {...chung} chon={cotKv} dat={datCotKv} />
      <BangNgay {...chung} chon={cotNg} dat={datCotNg} ngayKy={ngayKy} />
      {xem && <HopNguoi {...xem} mot={mot} kenhTen={tenKenh(kenh)} kyChu={mot ? ngayVN(tu) : `${ddmm(tu)} – ${ngayVN(den)}`} dong={() => setXem(null)} moHoSo={moHoSo} />}
    </div>
  );
}
const hoa = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/* ---------- diễn biến theo ngày: cột chồng (nhóm hàng × chính / sale hoặc theo kênh) + đường mốc trung bình kỳ trước ---------- */
function DienBien({ nt, T, n, kenh, cu }) {
  const [kieu, setKieu] = useState('ng');
  const nhan = nt.map((x) => x.ngay), g = (k) => nt.map((x) => x[k] / 1000);
  const chong = kieu === 'kenh' && kenh === 'TAT'
    ? [{ ten: TEN.CH, mau: '#1E5F63', gt: g('ch') }, { ten: TEN.DS, mau: '#CBA45A', gt: g('ds') }]
    : [{ ten: TEN.bhc, mau: MAU.bhC, gt: g('bhc') }, { ten: TEN.bhs, mau: MAU.bhS, gt: g('bhs') }, { ten: TEN.nvc, mau: MAU.nvC, gt: g('nvc') }, { ten: TEN.nvs, mau: MAU.nvS, gt: g('nvs') }];
  return (
    <section className="sc5-khung">
      <div className="sc5-khung-dau">
        <h2>Doanh thu theo ngày <small>{DON_VI}. Đường đứt: {moiNgay(TEN.dt).toLowerCase()} {cu} {ngh(T.dt0 / n)}</small></h2>
        {kenh === 'TAT' && (
          <div className="sc5-seg" role="group" aria-label="Chia cột">
            <button className={kieu === 'ng' ? 'on' : ''} onClick={() => setKieu('ng')}>Theo nhóm hàng</button>
            <button className={kieu === 'kenh' ? 'on' : ''} onClick={() => setKieu('kenh')}>Theo kênh</button>
          </div>)}
      </div>
      <div className="bcch-bdn"><BdCot nhan={nhan} chong={chong} cao={250} fmtY={(v) => fmt(v)}
        nhanX={(s, chiTiet) => (chiTiet ? `${thuCua(s)} ${ngayVN(s)}` : ddmm(s))}
        moc={T.dt0 ? [{ ten: hoa(cu), gt: T.dt0 / n / 1000, mau: '#CBA45A' }] : []} /></div>
    </section>
  );
}

/* ---------- cơ cấu Mũ bảo hiểm / Nón vải → hàng chính / hàng sale; phụ kiện tính riêng ---------- */
const SoCc = ({ x, n, ty }) => <>{n > 1 && <td className="so gia">{ngh(x.dt)}</td>}<td className="so gia">{ngh(x.dt / n)}</td><td className="so">{ty}</td>{n > 1 && <td className="so">{fmt(x.sl)}</td>}<td className="so">{sl1(x.sl / n)}</td><td className="so gia">{x.sl ? ngh(x.dt / x.sl) : '—'}</td></>;
function CoCau({ T, n }) {
  const mot = n === 1, dong = [
    { k: 'bh', ten: TEN.bh, dt: T.bhc + T.bhs, sl: T.sbhc + T.sbhs, nhom: true },
    { k: 'bhc', ten: TEN.bhc, dt: T.bhc, sl: T.sbhc, mau: MAU.bhC },
    { k: 'bhs', ten: TEN.bhs, dt: T.bhs, sl: T.sbhs, mau: MAU.bhS },
    { k: 'nv', ten: TEN.nv, dt: T.nvc + T.nvs, sl: T.snvc + T.snvs, nhom: true },
    { k: 'nvc', ten: TEN.nvc, dt: T.nvc, sl: T.snvc, mau: MAU.nvC },
    { k: 'nvs', ten: TEN.nvs, dt: T.nvs, sl: T.snvs, mau: MAU.nvS },
  ];
  const lat = dong.filter((x) => x.mau), bx = useBangXem('ch_cc', 'Cơ cấu doanh thu');
  return (
    <section className="sc5-khung">
      <div className="sc5-khung-dau"><h2>Cơ cấu doanh thu <small>{DON_VI}. Phụ kiện tính riêng, không cộng vào tổng</small></h2><NutBang b={bx} /></div>
      <div className="bcch-thanh" role="img" aria-label="Tỷ trọng doanh thu">
        {lat.map((x) => x.dt > 0 && <i key={x.k} style={{ flex: x.dt, background: x.mau }} title={`${x.ten}: ${ptChu(pt(x.dt, T.dt))}`} />)}
      </div>
      <div className="ptb-cg bcch-cg">
        {lat.map((x) => <span key={x.k}><i style={{ background: x.mau }} />{x.ten} {ptChu(pt(x.dt, T.dt))}</span>)}
      </div>
      <div className="sc5-bang-o" ref={bx.ref}>
        <table className="sc5-bang bcch-cc">
          <colgroup><col className="c-ten" /></colgroup>
          <thead><tr><th className="trai">Nhóm hàng</th>{!mot && <th>{TEN.dt}</th>}<th>{moiNgay(TEN.dt, mot)}</th><th>{TEN.ty}</th>{!mot && <th>{TEN.sl}</th>}<th>{moiNgay(TEN.sl, mot)}</th><th>{TEN.gsp}</th></tr></thead>
          <tbody>
            {dong.map((x) => (
              <tr key={x.k} className={'khong-bam' + (x.nhom ? ' bcch-nhom' : '')}>
                <td className="trai ten">{x.mau ? <span className="bcch-lui"><i className="bcch-cham" style={{ background: x.mau }} />{x.ten}</span> : <b>{x.ten}</b>}</td>
                <SoCc x={x} n={n} ty={ptChu(pt(x.dt, T.dt))} />
              </tr>))}
            <tr className="tong khong-bam"><td className="trai">Tổng</td><SoCc x={T} n={n} ty="100%" /></tr>
            <tr className="khong-bam bcch-pk"><td className="trai">{TEN.pk} <small>tính riêng</small></td><SoCc x={{ dt: T.pk, sl: T.spk }} n={n} ty="—" /></tr>
          </tbody>
        </table>
      </div>
    </section>
  );
}

/* ---------- cột: cùng danh sách với bản in (cotCh.js) ---------- */
const COT_CH0 = ['dtn', 'lech', 't11', 'chn', 'dsn', 'psale', 'don', 'gtd', 'gsp', 'nvk', 'gio', 'dtg', 'hq'];
const COT_NG0 = ['tong', 'dtn', 'lech', 't11', 'sngay', 'ngay'];
const T11_HET = { k: 't11het', o: 'bang', ten: `${TEN.t11}: cả nơi chưa triển khai sale`, tuy: true };   // một lựa chọn, không phải cột
const themT11 = (ds) => ds.flatMap((c) => (c.k === 't11' ? [c, T11_HET] : [c]));
const TIEN = ['tien', 'chenh'];
function O({ c, r, cls = '' }) {
  const v = c.lay(r), p = c.phu ? c.phu(r) : '', duoi = p && p !== '—' ? <small className="bcch-phu">{p}</small> : null;
  if (c.loai === 'lech') return <td className={'so ' + cls}><span className={'sc5-doi nho ' + (!c.mau ? (v == null ? 'khong' : 'bang') : lop(v))}>{c.in(v)}</span>{v != null && duoi}</td>;
  if (c.loai === 'hq') return <td className={'so ' + cls}>{v ? <span className={'hqo ' + HQ[5 - v][1]}>{chuHq(v)}</span> : <span className="mo">—</span>}</td>;
  return <td className={'so' + (TIEN.includes(c.loai) ? ' gia' : '') + (c.k === 'dtg' ? ' bcch-dam' : '') + ' ' + cls}>{c.in(v)}{duoi}</td>;
}
const locCot = (tat, chon) => tat.filter((c) => chon.includes(c.k)).map((c) => (c.boPhu && chon.includes(c.boPhu) ? { ...c, phu: null } : c));
const layCua = (cot) => (r, k) => cot.find((c) => c.k === k)?.lay(r);
// ưu tiên sắp xếp chỉ còn những khóa dùng được với bảng đang hiện
const locSx = (sx, coCot, nhieuKv) => { const a = sx.filter((x) => x && (x.k === 'ten' || x.k === 'mo' || (x.k === 'kv' ? nhieuKv : coCot(x.k)))); return a.length ? [a[0], a[1] || null] : [{ k: 'dtn', tang: false }, null]; };
const veIn = (sx) => (laNhom(sx[0].k) ? { chia: sx[0].k === 'kv' ? 'kv' : 'sale', sx: [sx[1] || { k: 'dtn', tang: false }, null] } : { chia: '', sx });
function GhiChu({ cot, kenh, ns, t11, dangBan, n }) {
  const c = (...k) => cot.some((x) => k.includes(x.k)), cu = tenKyTruoc(n), o = [];
  if (c('lech', 'dtn', 't11', 'gio')) o.push(`Số nhỏ bên dưới là ${[c('lech') && `số của ${cu}`, c('t11') && 'trung bình ngày tháng 11', n > 1 && cot.some((x) => x.phu && ['dtn', 'gio'].includes(x.k)) && 'tổng cả kỳ'].filter(Boolean).join(', ')}.`);
  if (c('t11')) o.push(t11.dang ? 'Đang lấy số tháng 11…' : t11.loi ? `Chưa lấy được số tháng 11: ${t11.loi}` : cot.t11Het ? '' : 'So tháng 11 chỉ tính cửa hàng đang triển khai sale, kể cả ở dòng tổng; muốn xem cả nơi chưa triển khai thì bật trong nút Cột.');
  if (c(...COT_NS)) o.push(ns.dang ? 'Đang lấy giờ công…' : ns.loi ? `Chưa lấy được giờ công: ${ns.loi}` : `Nhân sự, giờ công theo chấm công${kenh === 'CH' ? ', không gồm đội sale' : ''}, gồm cả giờ chờ duyệt và chưa giải trình. Cửa hàng không có giờ công thì không tính vào doanh thu / giờ công.`);
  if (c('hq', 'dtgl')) o.push(`Đánh giá so doanh thu mỗi giờ công với ${cu}: “tăng, kém hiệu quả” là doanh thu tăng nhưng mỗi giờ công bán ít hơn.`);
  if (c('sngay')) o.push('Số ngày sale tính từ ngày mở sale đến hết kỳ, để trống là chưa sale.');
  if (dangBan) o.push('Kỳ này có hôm nay, số còn thay đổi đến hết ngày.');
  return <p className="sc5-ghi">{o.filter(Boolean).join(' ')}</p>;
}
const TenCh = ({ c, nhomKv, nhieuKv }) => (
  <td className="trai ten dinh d2"><b>{c.ten}</b><small>{nhieuKv && !nhomKv && <><i className="bcch-cham nho" style={{ background: KV_MAU[c.kv] }} />{KV_TEN[c.kv] || c.kv} · </>}{c.ma}{c.mo ? <em className="bcch-sale">sale{c.sale_tu ? ` ${ddmm(c.sale_tu)}` : ''}</em> : null}{c.hd === false ? ' · ngừng hoạt động' : ''}</small></td>);
// thân bảng dùng chung: dòng Tổng, dòng tổng từng nhóm (thu gọn được), dòng cửa hàng. o(dòng, là tổng?) → các ô
function Than({ tong, nhom, dongKin, datKin, nhieuKv, moHoSo, o, soCot }) {
  const nhomKv = !!nhom[0]?.kv;
  return (
    <tbody>
      <tr className="tong khong-bam"><td className="dinh d1" /><td className="trai dinh d2">Tổng {fmt(tong.so)} cửa hàng</td>{o(tong, true)}</tr>
      {nhom.map((g) => (
        <Fragment key={g.k || 'tat'}>
          {g.ten && <tr className="bcch-kvr" onClick={() => datKin({ ...dongKin, [g.k]: !dongKin[g.k] })} aria-expanded={!dongKin[g.k]}>
            <td className="so dinh d1"><span className={'bcch-mui' + (dongKin[g.k] ? '' : ' mo')} aria-hidden="true" /></td>
            <td className="trai ten dinh d2"><b>{g.kv && <i className="bcch-cham" style={{ background: KV_MAU[g.kv] }} />}{g.ten} <span>{fmt(g.tong.so)}</span></b></td>{o(g.tong, true)}</tr>}
          {!dongKin[g.k] && g.ds.map((c, i) => <tr key={c.ma} onClick={() => moHoSo(c.ma)}><td className="so mo dinh d1">{i + 1}</td><TenCh c={c} nhomKv={nhomKv} nhieuKv={nhieuKv} />{o(c, false)}</tr>)}
        </Fragment>))}
      {!nhom.some((g) => g.ds.length) && <tr className="khong-bam"><td colSpan={soCot + 2} className="sc5-trong">Không có cửa hàng nào hợp với bộ lọc.</td></tr>}
    </tbody>);
}
// ô của một dòng: cột Nhân sự có ảnh nếu tài khoản được xem; dòng tổng đếm mỗi người một lần
const oCua = ({ cot, nguoi, kenh, moNguoi, cls = () => '' }) => (r, laTong, dsCh) => cot.map((c) => {
  if (c.k !== 'nvk') return <O key={c.k} c={c} r={r} cls={cls(c)} />;
  return laTong ? <td key={c.k} className="so">{fmt(soNguoi(nguoi, dsCh, kenh) ?? r.nvk)}</td> : <OMat key={c.k} r={r} ds={dsNguoi(nguoi, r.ma, kenh)} mo={moNguoi} />;
});
const NutIn = ({ bam }) => <button type="button" className="sc5-nut on bcch-in" onClick={bam}><IcIn /> In bảng này</button>;
const Nhom2 = ({ nhom, dat }) => nhom.length > 1 && nhom[0].ten ? <div className="sc5-seg"><button onClick={() => dat({})}>Mở tất cả</button><button onClick={() => dat(Object.fromEntries(nhom.map((g) => [g.k, true])))}>Thu gọn</button></div> : null;

/* ---------- Theo cửa hàng: bảng tra cứu ---------- */
function BangCh({ dong, n, kenh, ns, t11, nguoi, moHoSo, moIn, moNguoi, dangBan, chon, dat }) {
  const [sx0, datSx] = useSapXep('ns_bcdt_sx_ch', [{ k: 'kv', tang: true }, { k: 'dtn', tang: false }]), [kin, setKin] = useState({}), [hq, setHq] = useState(0);
  const nhieuKv = new Set(dong.map((c) => c.kv)).size > 1, t11Het = chon.includes('t11het');
  const tatCot = useMemo(() => cotGoc({ n, tat: kenh === 'TAT', nhieuKv, t11Het }), [n, kenh, nhieuKv, t11Het]);
  const cot = locCot(tatCot, chon), sx = locSx(sx0, (k) => tatCot.some((c) => c.k === k), nhieuKv), lay = layCua(tatCot); cot.t11Het = t11Het;
  const coHq = !!ns.m && cot.some((c) => COT_NS.includes(c.k)), hqDung = coHq ? hq : 0;
  const ds = useMemo(() => (hqDung ? dong.filter((r) => r.hq === hqDung) : dong), [dong, hqDung]);
  const nhom = chiaNhom(ds, sx, lay, n, n), tong = useMemo(() => congDs(ds, n, n), [ds, n]), mocHq = useMemo(() => demHq(dong), [dong]);
  const bx = useBangXem('ch_dtch', 'Doanh thu theo cửa hàng', { phu: tenKenh(kenh) });
  const o0 = oCua({ cot, nguoi, kenh, moNguoi }), o = (r, laTong) => o0(r, laTong, r === tong ? ds : nhom.find((g) => g.tong === r)?.ds || []);
  return (
    <section className="sc5-khung">
      <div className="sc5-khung-dau">
        <h2>Theo cửa hàng <small>{DON_VI}. {tenKenh(kenh)}</small></h2>
        <Nhom2 nhom={nhom} dat={setKin} />
        <SapXep sx={sx} dat={datSx} cot={cot} nhieuKv={nhieuKv} />
        <CotChon nhom={NHOM_COT} ds={themT11(tatCot)} chon={chon} macDinh={COT_CH0} dat={dat} />
        {moIn && <NutIn bam={() => moIn({ ...veIn(sx), cot: chon, loc: hqDung ? 'hq' + hqDung : '', moc: 'ky0' })} />}
        <NutBang b={bx} cot={false} in={false} />
      </div>
      {coHq && mocHq.some(([, v]) => v) && <div className="hqo-loc" role="group" aria-label="Lọc theo đánh giá"><span>{TEN.hq}:</span>
        {mocHq.map(([h, v]) => <button key={h} type="button" className={HQ[h][1] + (hqDung === h ? ' on' : '')} aria-pressed={hqDung === h} onClick={() => setHq(hq === h ? 0 : h)}><i aria-hidden="true" />{HQ[h][0]} <b>{fmt(v)}</b></button>)}
        {hqDung > 0 && <button type="button" onClick={() => setHq(0)}>Xem tất cả</button>}</div>}
      <div className="sc5-bang-o keo" ref={bx.ref}>
        <table className={'sc5-bang bcch-kv' + (nhieuKv && !nhom[0]?.kv ? ' rong' : '')} style={{ '--c': cot.length + 0.3 + (cot.some((c) => c.k === 'hq') ? 1.2 : 0) + (cot.some((c) => c.k === 'nvk') && nguoi?.xem ? 1 : 0) }}>
          <colgroup><col className="c-so" /><col className="c-ten" />{cot.map((c) => <col key={c.k} className={c.k === 'hq' ? 'c-hq' : c.k === 'nvk' && nguoi?.xem ? 'c-ns' : c.k === 'dtn' ? 'c-dt' : ''} />)}</colgroup>
          <thead><tr><th className="dinh d1">#</th><DauHai k="ten" sx={sx} dat={datSx} cls="trai dinh d2">{TEN.ch}</DauHai>{cot.map((c) => <DauHai key={c.k} k={c.k} sx={sx} dat={datSx}>{c.ten}</DauHai>)}</tr></thead>
          <Than tong={tong} nhom={nhom} dongKin={kin} datKin={setKin} nhieuKv={nhieuKv} moHoSo={moHoSo} o={o} soCot={cot.length} />
        </table>
      </div>
      <GhiChu cot={cot} kenh={kenh} ns={ns} t11={t11} dangBan={dangBan} n={n} />
    </section>
  );
}

/* ---------- doanh thu từng cửa hàng theo ngày (KHÔNG cộng dồn); kỳ > 31 ngày gộp tuần ---------- */
function BangNgay({ dong, n, kenh, ns, t11, nguoi, moHoSo, moIn, moNguoi, dangBan, ngayKy, chon, dat }) {
  const [sx0, datSx] = useSapXep('ns_bcdt_sx_ngay', [{ k: 'dtn', tang: false }, null]), [kin, setKin] = useState({}), [kieu, setKieu] = useState(n > 31 ? 'tuan' : 'ngay'), tuan = kieu === 'tuan';
  const nhieuKv = new Set(dong.map((c) => c.kv)).size > 1, t11Het = chon.includes('t11het');
  const cotNgay = useMemo(() => {
    if (!tuan) return ngayKy.map((s, i) => ({ k: 'd' + i, ds: [i], t1: thuCua(s), t2: ddmm(s), cuoi: ['T7', 'CN'].includes(thuCua(s)) }));
    const c = [];
    ngayKy.forEach((s, i) => { if (!c.length || thuCua(s) === 'T2') c.push({ k: 'w' + i, ds: [], tu: s }); const o = c[c.length - 1]; o.ds.push(i); o.den = s; });
    return c.map((o) => ({ ...o, t1: 'Tuần', t2: `${ddmm(o.tu).slice(0, 2)}–${ddmm(o.den)}` }));
  }, [ngayKy, tuan]);
  const tatCot = useMemo(() => cotGoc({ n, tat: kenh === 'TAT', nhieuKv, t11Het }), [n, kenh, nhieuKv, t11Het]);
  const cot = locCot(tatCot, chon), dsNg = n > 1 && chon.includes('ngay') ? cotNgay : []; cot.t11Het = t11Het;
  const v = (r, c) => c.ds.reduce((s, i) => s + n0(r.ngay[i]), 0), lay0 = layCua(tatCot), lay = (r, k) => { const c = dsNg.find((x) => x.k === k); return c ? v(r, c) : lay0(r, k); };
  const sx = locSx(sx0, (k) => tatCot.some((c) => c.k === k) || dsNg.some((c) => c.k === k), nhieuKv);
  const ds = useMemo(() => dong.filter((c) => c.dt || c.dt0 || c.hd !== false), [dong]), nhom = chiaNhom(ds, sx, lay, n, n), tong = useMemo(() => congDs(ds, n, n), [ds, n]);
  const chonDs = [...(n > 1 ? [{ k: 'ngay', o: 'bang', ten: tuan ? 'Từng tuần' : 'Từng ngày' }] : []), ...themT11(tatCot)];
  const o0 = oCua({ cot, nguoi, kenh, moNguoi, cls: (c) => (c.k === 'dtn' ? 'tb' : '') });
  const o = (r, laTong) => <>{o0(r, laTong, r === tong ? ds : nhom.find((g) => g.tong === r)?.ds || [])}{dsNg.map((c) => { const x = v(r, c); return <td key={c.k} className={'so' + (x ? '' : ' khong')}>{x ? ngh(x) : '0'}</td>; })}</>;
  const bx = useBangXem('ch_dtng', `Doanh thu từng cửa hàng theo ${tuan ? 'tuần' : 'ngày'}`, { phu: tenKenh(kenh) });
  const rong = cot.reduce((s, c) => s + (c.k === 'hq' ? 174 : c.k === 'nvk' && nguoi?.xem ? 176 : 92), 0);
  return (
    <section className="sc5-khung">
      <div className="sc5-khung-dau">
        <h2>Doanh thu từng cửa hàng theo {tuan ? 'tuần' : 'ngày'} <small>{DON_VI}. {tenKenh(kenh)}{n > 1 ? `, mỗi ô là số của riêng ${tuan ? 'tuần' : 'ngày'} đó` : ''}</small></h2>
        {n > 1 && <div className="sc5-seg"><button className={!tuan ? 'on' : ''} onClick={() => setKieu('ngay')}>Theo ngày</button><button className={tuan ? 'on' : ''} onClick={() => setKieu('tuan')}>Theo tuần</button></div>}
        <SapXep sx={sx} dat={datSx} cot={cot} nhieuKv={nhieuKv} />
        <CotChon nhom={NHOM_COT} ds={chonDs} chon={chon} macDinh={COT_NG0} dat={dat} />
        {moIn && <NutIn bam={() => moIn({ ...veIn(sx), tuan, cot: chon, loc: '', moc: 'ky0' })} />}
        <NutBang b={bx} cot={false} in={false} />
      </div>
      <div className="sc5-bang-o keo" ref={bx.ref}>
        <table className={'sc5-bang bcch-kv bcch-ngay' + (nhieuKv && !nhom[0]?.kv ? ' rong' : '')} style={{ minWidth: 266 + rong + dsNg.length * (tuan ? 74 : 62) }}>
          <colgroup><col className="c-so" /><col className="c-ten" />{cot.map((c) => <col key={c.k} className={c.k === 'hq' ? 'c-hq' : c.k === 'nvk' && nguoi?.xem ? 'c-ns' : 'c-v'} />)}{dsNg.map((c) => <col key={c.k} />)}</colgroup>
          <thead><tr><th className="dinh d1">#</th><DauHai k="ten" sx={sx} dat={datSx} cls="trai dinh d2">{TEN.ch}</DauHai>
            {cot.map((c) => <DauHai key={c.k} k={c.k} sx={sx} dat={datSx}>{c.ten}</DauHai>)}
            {dsNg.map((c) => <DauHai key={c.k} k={c.k} sx={sx} dat={datSx} cls={'ngay' + (c.cuoi ? ' cuoi-tuan' : '')}><span className="sc5-th2">{c.t1}<small>{c.t2}</small></span></DauHai>)}</tr></thead>
          <Than tong={tong} nhom={nhom} dongKin={kin} datKin={setKin} nhieuKv={nhieuKv} moHoSo={moHoSo} o={o} soCot={cot.length + dsNg.length} />
        </table>
      </div>
      <GhiChu cot={cot} kenh={kenh} ns={ns} t11={t11} dangBan={dangBan} n={n} />
    </section>
  );
}
