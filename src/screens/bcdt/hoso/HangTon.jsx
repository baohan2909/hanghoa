// NEW - 3.242.x: HỒ SƠ CỬA HÀNG — hàng bán trong kỳ (đủ mọi mẫu, cộng khớp thẻ số) + tồn tại cửa hàng và số ngày bán được
//   Tồn: ton_kho của cửa hàng (Mũ bảo hiểm + Nón vải, không túi / bao bì), gộp theo mã mẫu như bcn_sp.
//   3.258.0: nón vải gom theo mẫu (bỏ màu, bỏ size — SQL 461); bộ lọc LocHang (tìm, loại hàng, nhóm cấp 3) lọc tại chỗ vì đã có đủ mọi dòng.
//   Số ngày bán được = tồn ÷ (bán TẠI CỬA HÀNG 30 ngày ÷ 30) — đội sale có kho riêng (DOISALExx) nên không tính vào sức bán của tồn cửa hàng.
import { useMemo, useState } from 'react';
import { fmt, n0, ngayVN, ddmm } from '../chung.js';
import { AnhSp } from '../../../lib/bao-cao/thanhPhan.jsx';
import { TEN, ngh, moiNgay, tenSo } from '../ten.js';
import { chia, ptSo, NG_TEN, useSx } from './tienIch.js';
import { Muc, Th, Seg, Chip, Trong } from './ThanhPhan.jsx';
import LocHang, { LOC_TRONG, coLoc, khopTim, nhomN3 } from '../LocHang.jsx';
import { useBangXem, NutBang } from '../BangXem.jsx';

const NGAY_MAX = 9999;
const soNgayBan = (ton, b30) => (n0(ton) <= 0 ? 0 : n0(b30) <= 0 ? NGAY_MAX : n0(ton) / (n0(b30) / 30));
const NgayBan = ({ v }) => (v === 0 ? <span className="bchs-nhan do">Hết</span>
  : v >= NGAY_MAX ? <span className="bchs-nhan xam">Không bán 30 ngày</span>
    : <span className={'bchs-nhan ' + (v < 7 ? 'cam' : v > 120 ? 'vang' : 'xanh')}>{fmt(v, v < 10 ? 1 : 0)} ngày</span>);
const Mau = ({ r }) => (<div className="bchs-mau"><b>{r.mm}</b>{(r.n3 || r.ten) && <small title={r.ten || undefined}>{r.n3 || r.ten}</small>}</div>);

export default function HangTon({ d, n }) {
  const [the, setThe] = useState('ban');
  const [locHg, setLocHg] = useState(LOC_TRONG);
  const nganh = locHg.ng;
  const t = d.ton || {};
  const sp = useMemo(() => (d.sp || []).map((x) => ({ ...x, gia: chia(x.dt, x.sl), tb: n0(x.sl) / n, pt0: ptSo(x.sl, x.sl0), nb: soNgayBan(x.ton, x.sl30_ch) })), [d, n]);
  const ton = useMemo(() => (d.ton_ds || []).map((r) => ({ mm: r[0], ng: r[1], ton: n0(r[2]), gt: n0(r[3]), b30: n0(r[4]), sl_ch: n0(r[5]), ten: r[6], hinh: r[7], n3: r[8], tb30: n0(r[4]) / 30, nb: soNgayBan(r[2], r[4]) })), [d]);
  const het = useMemo(() => (d.het || []).map((x) => ({ ...x, tb30: n0(x.sl30) / 30 })), [d]);
  const locTru = (ds) => ds.filter((x) => (!nganh || x.ng === nganh) && khopTim(locHg.tim, x));   // mọi bộ lọc trừ nhóm cấp 3
  const loc = (ds) => (locHg.n3.length ? locTru(ds).filter((x) => locHg.n3.includes(x.n3 || 'Chưa rõ nhóm')) : locTru(ds));
  const coDs = sp.some((x) => n0(x.sl_ds) > 0);
  const tongTon = n0(t.bh) + n0(t.nv);
  const nbBh = soNgayBan(t.bh, t.b30_bh), nbNv = soNgayBan(t.nv, t.b30_nv);
  const dem = (ds) => loc(ds).length;
  const ds = the === 'ban' ? sp : the === 'ton' ? ton : het;
  const n3 = nhomN3(ds.filter((x) => khopTim(locHg.tim, x)), (x) => (the === 'ban' ? x.sl : the === 'ton' ? x.ton : x.sl30));
  return (
    <Muc id="bchs-hang" ten="Hàng bán và tồn" phu={`Bán trong kỳ: bán tại cửa hàng + đội sale · tồn tại cửa hàng cập nhật ${t.luc ? String(t.luc).slice(11, 16) + ' ' + ngayVN(t.luc) : '—'}`}>
      <div className="bchs-ton-tom">
        <div><span>{TEN.ton}</span><b>{fmt(tongTon)}</b><small>{TEN.bh} {fmt(t.bh)} · {TEN.nv} {fmt(t.nv)}</small></div>
        <div><span>{TEN.gtt} (giá niêm yết)</span><b>{ngh(t.gt)}</b><small>{fmt(t.so_mau)} mẫu có tồn</small></div>
        <div><span>{TEN.b30n}</span><b>{fmt((n0(t.b30_bh) + n0(t.b30_nv)) / 30, 1)}</b><small>{TEN.bh} {fmt(n0(t.b30_bh) / 30, 1)} · {TEN.nv} {fmt(n0(t.b30_nv) / 30, 1)} ({ddmm(d.d30)} – {ddmm(d.den)})</small></div>
        <div><span>{TEN.duBan}</span><div className="bchs-ton-nb"><em>{TEN.bh}</em><NgayBan v={nbBh} /></div><div className="bchs-ton-nb"><em>{TEN.nv}</em><NgayBan v={nbNv} /></div></div>
        <div className={n0(t.n_dung) ? 'canh' : ''}><span>{TEN.tonDung}</span><b>{fmt(t.sl_dung)}</b><small>{fmt(t.n_dung)} mẫu · {ngh(t.gt_dung)} giá niêm yết</small></div>
      </div>

      <div className="bchs-hang-loc">
        <Seg ds={[['ban', 'Bán trong kỳ', fmt(dem(sp))], ['ton', TEN.ton, fmt(dem(ton))], ['het', 'Bán chạy đã hết', fmt(dem(het))]]} chon={the} dat={setThe} />
        <LocHang lop="tran" loc={locHg} dat={setLocHg} n3={n3} coCs={false} cho={150} nhanTim="Tìm mã, tên, nhóm" donVi={the === 'ton' ? 'tồn' : 'số lượng bán'} />
      </div>

      {!loc(ds).length ? <Trong chu={coLoc(locHg) ? 'Không có mẫu nào khớp bộ lọc' : the === 'ban' ? 'Không bán mẫu nào trong kỳ' : the === 'ton' ? 'Cửa hàng không còn tồn' : 'Không có mẫu bán chạy nào bị hết tồn'} />
        : the === 'ban' ? <BangBan ds={loc(sp)} n={n} coDs={coDs} nganh={nganh} />
          : the === 'ton' ? <BangTon ds={loc(ton)} nganh={nganh} />
            : <BangHet ds={loc(het)} />}
    </Muc>);
}

function BangBan({ ds, n, coDs, nganh }) {
  const bx = useBangXem('hs_ban', 'Hàng bán trong kỳ');
  const { ds: hang, sx, bam } = useSx(ds, 'sl');
  const p = { sx, bam };
  const T = ds.reduce((o, x) => ({ sl: o.sl + n0(x.sl), dt: o.dt + n0(x.dt), ch: o.ch + n0(x.sl_ch), dsl: o.dsl + n0(x.sl_ds), sl0: o.sl0 + n0(x.sl0), ton: o.ton + n0(x.ton) }), { sl: 0, dt: 0, ch: 0, dsl: 0, sl0: 0, ton: 0 });
  return (
    <><div className="bx-hang"><NutBang b={bx} /></div><div className="bchs-bang-khung cao" ref={bx.ref}>
      <table className="bchs-bang">
        <thead><tr>
          <th className="anh" />
          <Th k="mm" lop="" chu {...p}>{TEN.mau}</Th>
          <Th k="ng" chu {...p}>{TEN.ng}</Th>
          <Th k="sl" {...p}>{TEN.sl}</Th>
          {n > 1 && <Th k="tb" {...p}>{moiNgay(TEN.sl, false)}</Th>}
          {coDs && <Th k="sl_ch" {...p}>{TEN.CH}</Th>}
          {coDs && <Th k="sl_ds" {...p}>{TEN.DS}</Th>}
          <Th k="dt" lop="tien" {...p}>{TEN.dt}</Th>
          <Th k="gia" lop="tien" {...p}>{TEN.gsp}</Th>
          <Th k="pt0" {...p} title="Số lượng so với kỳ trước cùng độ dài">{tenSo(n)}</Th>
          <Th k="ton" {...p}>{TEN.ton}</Th>
          <Th k="nb" {...p} title="Tồn ÷ số bán trung bình ngày của 30 ngày">{TEN.duBan}</Th>
        </tr></thead>
        <tbody>
          {hang.map((x) => (
            <tr key={x.mm}>
              <td className="anh"><AnhSp url={x.hinh} ma={x.mm} co={34} /></td>
              <td><Mau r={x} /></td>
              <td className="so">{TEN[x.ng === 'BH' ? 'bh' : 'nv']}</td>
              <td className="so"><b>{fmt(x.sl)}</b></td>
              {n > 1 && <td className="so">{fmt(x.tb, 1)}</td>}
              {coDs && <td className="so">{fmt(x.sl_ch)}</td>}
              {coDs && <td className="so">{fmt(x.sl_ds)}</td>}
              <td className="tien">{ngh(x.dt)}</td>
              <td className="tien">{ngh(x.gia)}</td>
              <td className="so">{n0(x.sl0) > 0 ? <Chip v={x.pt0} nguong={5} /> : <small className="bchs-mo">mới bán</small>}</td>
              <td className="so">{fmt(x.ton)}</td>
              <td className="so"><NgayBan v={x.nb} /></td>
            </tr>))}
        </tbody>
        <tfoot>
          <tr>
            <td /><td><b>Tổng {fmt(ds.length)} mẫu{nganh ? ' · ' + NG_TEN[nganh] : ''}</b></td><td />
            <td className="so"><b>{fmt(T.sl)}</b></td>{n > 1 && <td className="so">{fmt(T.sl / n, 1)}</td>}
            {coDs && <td className="so">{fmt(T.ch)}</td>}{coDs && <td className="so">{fmt(T.dsl)}</td>}
            <td className="tien"><b>{ngh(T.dt)}</b></td><td className="tien">{ngh(chia(T.dt, T.sl))}</td>
            <td className="so">{T.sl0 > 0 ? <Chip v={ptSo(T.sl, T.sl0)} nguong={5} /> : '—'}</td><td className="so">{fmt(T.ton)}</td><td />
          </tr>
          {n > 1 && <tr className="tb">
            <td /><td><b>{TEN.tbn}</b></td><td />
            <td className="so"><b>{fmt(T.sl / n, 1)}</b></td><td />
            {coDs && <td className="so">{fmt(T.ch / n, 1)}</td>}{coDs && <td className="so">{fmt(T.dsl / n, 1)}</td>}
            <td className="tien"><b>{ngh(T.dt / n)}</b></td><td colSpan={4} />
          </tr>}
        </tfoot>
      </table>
      <p className="bchs-ghi">Tổng cộng khớp thẻ Doanh thu và Số lượng (khi xem Tất cả).</p>
    </div></>);
}

function BangTon({ ds, nganh }) {
  const bx = useBangXem('hs_ton', 'Tồn tại cửa hàng');
  const { ds: hang, sx, bam } = useSx(ds, 'ton');
  const p = { sx, bam };
  const T = ds.reduce((o, x) => ({ ton: o.ton + x.ton, gt: o.gt + x.gt, b30: o.b30 + x.b30, sl_ch: o.sl_ch + x.sl_ch }), { ton: 0, gt: 0, b30: 0, sl_ch: 0 });
  return (
    <><div className="bx-hang"><NutBang b={bx} /></div><div className="bchs-bang-khung cao" ref={bx.ref}>
      <table className="bchs-bang">
        <thead><tr>
          <th className="anh" />
          <Th k="mm" lop="" chu {...p}>{TEN.mau}</Th>
          <Th k="ng" chu {...p}>{TEN.ng}</Th>
          <Th k="ton" {...p}>{TEN.ton}</Th>
          <Th k="gt" lop="tien" {...p} title="Theo giá niêm yết">{TEN.gtt}</Th>
          <Th k="b30" {...p}>{TEN.b30}</Th>
          <Th k="tb30" {...p}>{TEN.b30n}</Th>
          <Th k="nb" {...p}>{TEN.duBan}</Th>
          <Th k="sl_ch" {...p}>Bán trong kỳ</Th>
        </tr></thead>
        <tbody>
          {hang.map((x) => (
            <tr key={x.mm}>
              <td className="anh"><AnhSp url={x.hinh} ma={x.mm} co={34} /></td>
              <td><Mau r={x} /></td>
              <td className="so">{TEN[x.ng === 'BH' ? 'bh' : 'nv']}</td>
              <td className="so"><b>{fmt(x.ton)}</b></td>
              <td className="tien">{ngh(x.gt)}</td>
              <td className="so">{fmt(x.b30)}</td>
              <td className="so">{fmt(x.tb30, 1)}</td>
              <td className="so"><NgayBan v={x.nb} /></td>
              <td className="so">{fmt(x.sl_ch)}</td>
            </tr>))}
        </tbody>
        <tfoot>
          <tr>
            <td /><td><b>Tổng {fmt(ds.length)} mẫu{nganh ? ' · ' + NG_TEN[nganh] : ''}</b></td><td />
            <td className="so"><b>{fmt(T.ton)}</b></td><td className="tien"><b>{ngh(T.gt)}</b></td><td className="so">{fmt(T.b30)}</td>
            <td className="so">{fmt(T.b30 / 30, 1)}</td><td className="so"><NgayBan v={soNgayBan(T.ton, T.b30)} /></td><td className="so">{fmt(T.sl_ch)}</td>
          </tr>
        </tfoot>
      </table>
      <p className="bchs-ghi">Giá trị tồn theo giá niêm yết. Tổng cộng khớp ô Tồn tại cửa hàng (khi xem Tất cả).</p>
    </div></>);
}

function BangHet({ ds }) {
  const bx = useBangXem('hs_het', 'Bán chạy đã hết');
  const { ds: hang, sx, bam } = useSx(ds, 'sl30');
  const p = { sx, bam };
  return (
    <><div className="bx-hang"><NutBang b={bx} /></div><div className="bchs-bang-khung cao" ref={bx.ref}>
      <table className="bchs-bang">
        <thead><tr>
          <th className="anh" />
          <Th k="mm" lop="" chu {...p}>{TEN.mau}</Th>
          <Th k="ng" chu {...p}>{TEN.ng}</Th>
          <Th k="sl30" {...p}>{TEN.b30}</Th>
          <Th k="tb30" {...p}>{TEN.b30n}</Th>
          <th className="so">{TEN.ton}</th>
        </tr></thead>
        <tbody>
          {hang.map((x) => (
            <tr key={x.mm}>
              <td className="anh"><AnhSp url={x.hinh} ma={x.mm} co={34} /></td>
              <td><Mau r={x} /></td>
              <td className="so">{TEN[x.ng === 'BH' ? 'bh' : 'nv']}</td>
              <td className="so"><b>{fmt(x.sl30)}</b></td>
              <td className="so">{fmt(x.tb30, 1)}</td>
              <td className="so"><span className="bchs-nhan do">Hết</span></td>
            </tr>))}
        </tbody>
        <tfoot><tr><td /><td><b>Tổng {fmt(ds.length)} mẫu</b></td><td /><td className="so"><b>{fmt(ds.reduce((s, x) => s + n0(x.sl30), 0))}</b></td>
          <td className="so">{fmt(ds.reduce((s, x) => s + n0(x.sl30), 0) / 30, 1)}</td><td /></tr></tfoot>
      </table>
      <p className="bchs-ghi">Mẫu bán tại cửa hàng từ 2 cái trong 30 ngày gần nhất mà tồn tại cửa hàng đã về 0 (tối đa 200 mẫu bán nhiều nhất) — nên đề nghị bổ sung.</p>
    </div></>);
}
