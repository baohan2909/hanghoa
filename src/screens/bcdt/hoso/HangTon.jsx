// NEW - 3.242.x: HỒ SƠ CỬA HÀNG — hàng bán trong kỳ (đủ mọi mẫu, cộng khớp thẻ số) + tồn tại cửa hàng và số ngày bán được
//   Tồn: ton_kho của cửa hàng (Mũ BH + Nón vải, không túi / bao bì), gộp theo mã mẫu như bcn_sp.
//   Số ngày bán được = tồn ÷ (bán TẠI QUẦY 30 ngày ÷ 30) — đội sale có kho riêng (DOISALExx) nên không tính vào sức bán của tồn cửa hàng.
import { useMemo, useState } from 'react';
import { fmt, n0, ngayVN, ddmm } from '../chung.js';
import { AnhSp } from '../../../lib/bao-cao/thanhPhan.jsx';
import { tr, ng, chia, ptSo, NG_TEN, useSx } from './tienIch.js';
import { Muc, Th, Seg, Chip, Trong } from './ThanhPhan.jsx';

const NGAY_MAX = 9999;
const soNgayBan = (ton, b30) => (n0(ton) <= 0 ? 0 : n0(b30) <= 0 ? NGAY_MAX : n0(ton) / (n0(b30) / 30));
const NgayBan = ({ v }) => (v === 0 ? <span className="bchs-nhan do">Hết</span>
  : v >= NGAY_MAX ? <span className="bchs-nhan xam">Không bán 30 ngày</span>
    : <span className={'bchs-nhan ' + (v < 7 ? 'cam' : v > 120 ? 'vang' : 'xanh')}>{fmt(v, v < 10 ? 1 : 0)} ngày</span>);
const Mau = ({ r }) => (<div className="bchs-mau"><b>{r.mm}</b>{r.ten && <small>{r.ten}</small>}</div>);

export default function HangTon({ d, n }) {
  const [the, setThe] = useState('ban');
  const [nganh, setNganh] = useState('');
  const t = d.ton || {};
  const sp = useMemo(() => (d.sp || []).map((x) => ({ ...x, gia: chia(x.dt, x.sl), tb: n0(x.sl) / n, pt0: ptSo(x.sl, x.sl0), nb: soNgayBan(x.ton, x.sl30_ch) })), [d, n]);
  const ton = useMemo(() => (d.ton_ds || []).map((r) => ({ mm: r[0], ng: r[1], ton: n0(r[2]), gt: n0(r[3]), b30: n0(r[4]), sl_ch: n0(r[5]), ten: r[6], hinh: r[7], tb30: n0(r[4]) / 30, nb: soNgayBan(r[2], r[4]) })), [d]);
  const het = useMemo(() => (d.het || []).map((x) => ({ ...x, tb30: n0(x.sl30) / 30 })), [d]);
  const loc = (ds) => (nganh ? ds.filter((x) => x.ng === nganh) : ds);
  const coDs = sp.some((x) => n0(x.sl_ds) > 0);
  const tongTon = n0(t.bh) + n0(t.nv);
  const nbBh = soNgayBan(t.bh, t.b30_bh), nbNv = soNgayBan(t.nv, t.b30_nv);
  const dem = (ds, g) => ds.filter((x) => !g || x.ng === g).length;
  const ds = the === 'ban' ? sp : the === 'ton' ? ton : het;
  return (
    <Muc id="bchs-hang" ten="Hàng bán và tồn" phu={`Bán trong kỳ: bán tại quầy + đội sale · tồn tại cửa hàng cập nhật ${t.luc ? String(t.luc).slice(11, 16) + ' ' + ngayVN(t.luc) : '—'}`}>
      <div className="bchs-ton-tom">
        <div><span>Tồn tại cửa hàng</span><b>{fmt(tongTon)} <i>SP</i></b><small>Mũ BH {fmt(t.bh)} · Nón vải {fmt(t.nv)} · {fmt(t.so_mau)} mẫu</small></div>
        <div><span>Giá trị tồn (giá niêm yết)</span><b>{tr(t.gt)}</b><small>{fmt(t.so_mau)} mẫu có tồn</small></div>
        <div><span>Bán tại quầy 30 ngày</span><b>{fmt((n0(t.b30_bh) + n0(t.b30_nv)) / 30, 1)} <i>SP/ngày</i></b><small>Mũ BH {fmt(n0(t.b30_bh) / 30, 1)} · Nón vải {fmt(n0(t.b30_nv) / 30, 1)} / ngày ({ddmm(d.d30)} – {ddmm(d.den)})</small></div>
        <div><span>Tồn đủ bán (theo bán tại quầy 30 ngày)</span><div className="bchs-ton-nb"><em>Mũ BH</em><NgayBan v={nbBh} /></div><div className="bchs-ton-nb"><em>Nón vải</em><NgayBan v={nbNv} /></div></div>
        <div className={n0(t.n_dung) ? 'canh' : ''}><span>Tồn không bán tại quầy 30 ngày</span><b>{fmt(t.sl_dung)} <i>SP</i></b><small>{fmt(t.n_dung)} mẫu · {tr(t.gt_dung)} giá niêm yết</small></div>
      </div>

      <div className="bchs-hang-loc">
        <Seg ds={[['ban', 'Bán trong kỳ', fmt(dem(sp, nganh))], ['ton', 'Tồn tại cửa hàng', fmt(dem(ton, nganh))], ['het', 'Bán chạy đã hết', fmt(dem(het, nganh))]]} chon={the} dat={setThe} />
        <Seg nho ds={[['', 'Tất cả'], ['BH', 'Mũ BH'], ['NV', 'Nón vải']]} chon={nganh} dat={setNganh} />
      </div>

      {!loc(ds).length ? <Trong chu={the === 'ban' ? 'Không bán mẫu nào trong kỳ' : the === 'ton' ? 'Cửa hàng không còn tồn' : 'Không có mẫu bán chạy nào bị hết tồn'} />
        : the === 'ban' ? <BangBan ds={loc(sp)} n={n} coDs={coDs} nganh={nganh} />
          : the === 'ton' ? <BangTon ds={loc(ton)} nganh={nganh} />
            : <BangHet ds={loc(het)} />}
    </Muc>);
}

function BangBan({ ds, n, coDs, nganh }) {
  const { ds: hang, sx, bam } = useSx(ds, 'sl');
  const p = { sx, bam };
  const T = ds.reduce((o, x) => ({ sl: o.sl + n0(x.sl), dt: o.dt + n0(x.dt), ch: o.ch + n0(x.sl_ch), dsl: o.dsl + n0(x.sl_ds), sl0: o.sl0 + n0(x.sl0), ton: o.ton + n0(x.ton) }), { sl: 0, dt: 0, ch: 0, dsl: 0, sl0: 0, ton: 0 });
  return (
    <div className="bchs-bang-khung cao">
      <table className="bchs-bang">
        <thead><tr>
          <th className="anh" />
          <Th k="mm" lop="" chu {...p}>Mẫu</Th>
          <Th k="ng" chu {...p}>Ngành</Th>
          <Th k="sl" {...p}>Số lượng</Th>
          <Th k="tb" {...p}>TB/ngày</Th>
          {coDs && <Th k="sl_ch" {...p}>Tại quầy</Th>}
          {coDs && <Th k="sl_ds" {...p}>Đội sale</Th>}
          <Th k="dt" lop="tien" {...p}>Doanh thu</Th>
          <Th k="gia" lop="tien" {...p}>Giá bán TB</Th>
          <Th k="pt0" {...p} title="Số lượng so với kỳ trước cùng độ dài">So kỳ trước</Th>
          <Th k="ton" {...p}>Tồn tại CH</Th>
          <Th k="nb" {...p} title="Tồn ÷ sức bán tại quầy 30 ngày">Đủ bán</Th>
        </tr></thead>
        <tbody>
          {hang.map((x) => (
            <tr key={x.mm}>
              <td className="anh"><AnhSp url={x.hinh} ma={x.mm} co={34} /></td>
              <td><Mau r={x} /></td>
              <td className="so">{x.ng === 'BH' ? 'Mũ BH' : 'Nón vải'}</td>
              <td className="so"><b>{fmt(x.sl)}</b></td>
              <td className="so">{fmt(x.tb, 1)}</td>
              {coDs && <td className="so">{fmt(x.sl_ch)}</td>}
              {coDs && <td className="so">{fmt(x.sl_ds)}</td>}
              <td className="tien">{ng(x.dt)}</td>
              <td className="tien">{ng(x.gia)}</td>
              <td className="so">{n0(x.sl0) > 0 ? <Chip v={x.pt0} nguong={5} /> : <small className="bchs-mo">mới bán</small>}</td>
              <td className="so">{fmt(x.ton)}</td>
              <td className="so"><NgayBan v={x.nb} /></td>
            </tr>))}
        </tbody>
        <tfoot>
          <tr>
            <td /><td><b>Tổng {fmt(ds.length)} mẫu{nganh ? ' · ' + NG_TEN[nganh] : ''}</b></td><td />
            <td className="so"><b>{fmt(T.sl)}</b></td><td className="so">{fmt(T.sl / n, 1)}</td>
            {coDs && <td className="so">{fmt(T.ch)}</td>}{coDs && <td className="so">{fmt(T.dsl)}</td>}
            <td className="tien"><b>{ng(T.dt)}</b></td><td className="tien">{ng(chia(T.dt, T.sl))}</td>
            <td className="so">{T.sl0 > 0 ? <Chip v={ptSo(T.sl, T.sl0)} nguong={5} /> : '—'}</td><td className="so">{fmt(T.ton)}</td><td />
          </tr>
          <tr className="tb">
            <td /><td><b>Trung bình / ngày</b></td><td />
            <td className="so"><b>{fmt(T.sl / n, 1)}</b></td><td />
            {coDs && <td className="so">{fmt(T.ch / n, 1)}</td>}{coDs && <td className="so">{fmt(T.dsl / n, 1)}</td>}
            <td className="tien"><b>{ng(T.dt / n)}</b></td><td colSpan={4} />
          </tr>
        </tfoot>
      </table>
      <p className="bchs-ghi">Tiền: nghìn đồng. Tổng cộng khớp thẻ Doanh thu và Số lượng bán (khi xem Tất cả).</p>
    </div>);
}

function BangTon({ ds, nganh }) {
  const { ds: hang, sx, bam } = useSx(ds, 'ton');
  const p = { sx, bam };
  const T = ds.reduce((o, x) => ({ ton: o.ton + x.ton, gt: o.gt + x.gt, b30: o.b30 + x.b30, sl_ch: o.sl_ch + x.sl_ch }), { ton: 0, gt: 0, b30: 0, sl_ch: 0 });
  return (
    <div className="bchs-bang-khung cao">
      <table className="bchs-bang">
        <thead><tr>
          <th className="anh" />
          <Th k="mm" lop="" chu {...p}>Mẫu</Th>
          <Th k="ng" chu {...p}>Ngành</Th>
          <Th k="ton" {...p}>Tồn tại CH</Th>
          <Th k="gt" lop="tien" {...p} title="Theo giá niêm yết">Giá trị tồn</Th>
          <Th k="b30" {...p}>Bán tại quầy 30 ngày</Th>
          <Th k="tb30" {...p}>TB/ngày</Th>
          <Th k="nb" {...p}>Đủ bán</Th>
          <Th k="sl_ch" {...p}>Bán tại quầy trong kỳ</Th>
        </tr></thead>
        <tbody>
          {hang.map((x) => (
            <tr key={x.mm}>
              <td className="anh"><AnhSp url={x.hinh} ma={x.mm} co={34} /></td>
              <td><Mau r={x} /></td>
              <td className="so">{x.ng === 'BH' ? 'Mũ BH' : 'Nón vải'}</td>
              <td className="so"><b>{fmt(x.ton)}</b></td>
              <td className="tien">{ng(x.gt)}</td>
              <td className="so">{fmt(x.b30)}</td>
              <td className="so">{fmt(x.tb30, 1)}</td>
              <td className="so"><NgayBan v={x.nb} /></td>
              <td className="so">{fmt(x.sl_ch)}</td>
            </tr>))}
        </tbody>
        <tfoot>
          <tr>
            <td /><td><b>Tổng {fmt(ds.length)} mẫu{nganh ? ' · ' + NG_TEN[nganh] : ''}</b></td><td />
            <td className="so"><b>{fmt(T.ton)}</b></td><td className="tien"><b>{ng(T.gt)}</b></td><td className="so">{fmt(T.b30)}</td>
            <td className="so">{fmt(T.b30 / 30, 1)}</td><td className="so"><NgayBan v={soNgayBan(T.ton, T.b30)} /></td><td className="so">{fmt(T.sl_ch)}</td>
          </tr>
        </tfoot>
      </table>
      <p className="bchs-ghi">Tiền: nghìn đồng (giá niêm yết). Tổng cộng khớp ô Tồn tại cửa hàng (khi xem Tất cả).</p>
    </div>);
}

function BangHet({ ds }) {
  const { ds: hang, sx, bam } = useSx(ds, 'sl30');
  const p = { sx, bam };
  return (
    <div className="bchs-bang-khung cao">
      <table className="bchs-bang">
        <thead><tr>
          <th className="anh" />
          <Th k="mm" lop="" chu {...p}>Mẫu</Th>
          <Th k="ng" chu {...p}>Ngành</Th>
          <Th k="sl30" {...p}>Bán tại quầy 30 ngày</Th>
          <Th k="tb30" {...p}>TB/ngày</Th>
          <th className="so">Tồn tại CH</th>
        </tr></thead>
        <tbody>
          {hang.map((x) => (
            <tr key={x.mm}>
              <td className="anh"><AnhSp url={x.hinh} ma={x.mm} co={34} /></td>
              <td><Mau r={x} /></td>
              <td className="so">{x.ng === 'BH' ? 'Mũ BH' : 'Nón vải'}</td>
              <td className="so"><b>{fmt(x.sl30)}</b></td>
              <td className="so">{fmt(x.tb30, 1)}</td>
              <td className="so"><span className="bchs-nhan do">Hết</span></td>
            </tr>))}
        </tbody>
        <tfoot><tr><td /><td><b>Tổng {fmt(ds.length)} mẫu</b></td><td /><td className="so"><b>{fmt(ds.reduce((s, x) => s + n0(x.sl30), 0))}</b></td>
          <td className="so">{fmt(ds.reduce((s, x) => s + n0(x.sl30), 0) / 30, 1)}</td><td /></tr></tfoot>
      </table>
      <p className="bchs-ghi">Mẫu bán tại quầy từ 2 cái trong 30 ngày gần nhất mà tồn tại cửa hàng đã về 0 (tối đa 40 mẫu bán nhiều nhất) — nên đề nghị bổ sung.</p>
    </div>);
}
