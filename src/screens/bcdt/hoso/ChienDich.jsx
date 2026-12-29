// NEW - 3.242.x: HỒ SƠ CỬA HÀNG — khối CHIẾN DỊCH SALE CỬA HÀNG (thay hồ sơ salech/HoSoCh trong chế độ Chiến dịch sale)
//   Ngày triển khai · đợt · nhóm sale · doanh thu hàng sale từ ngày triển khai + trung bình ngày so 30 ngày trước triển khai
//   · top mã sale bán ra (có dòng Còn lại → cộng khớp tổng) · tồn hàng sale tại cửa hàng.
//   Số bán tại cửa hàng (như fn_sale_ch_ch), hàng sale = mã trong danh sách chiến dịch; Mũ bảo hiểm + Nón vải, không túi / bao bì.
import { fmt, n0, ngayVN, ddmm } from '../chung.js';
import { AnhSp } from '../../../lib/bao-cao/thanhPhan.jsx';
import { TEN, ngh, moiNgay } from '../ten.js';
import { chia, ptSo, tyLe, useSx } from './tienIch.js';
import { Muc, Th, Chip, Trong } from './ThanhPhan.jsx';
import { useBangXem, NutBang } from '../BangXem.jsx';

function The({ ten, chu, children }) {
  return (
    <div className="bchs-the">
      <div className="bchs-the-dau"><span>{ten}</span>{chu && <small>{chu}</small>}</div>
      {children}
    </div>);
}

export default function ChienDich({ cd }) {
  const ns = n0(cd.n_sau), nt = n0(cd.n_truoc);
  const s = cd.sau || {}, t = cd.truoc || {}, ton = cd.ton || {};
  const tb = (v, n) => (n > 0 ? n0(v) / n : null);
  const top = (cd.top || []).map((x) => ({ ...x, tb: tb(x.sl, ns) }));
  const { ds, sx, bam } = useSx(top, 'sl');
  const p = { sx, bam }, bx = useBangXem('hs_cd', 'Mã sale bán chạy từ ngày triển khai');
  const tTop = top.reduce((o, x) => ({ sl: o.sl + n0(x.sl), dt: o.dt + n0(x.dt), ton: o.ton + n0(x.ton) }), { sl: 0, dt: 0, ton: 0 });
  const conSl = n0(s.sl_sale) - tTop.sl, conDt = n0(s.dt_sale) - tTop.dt, conMa = n0(cd.so_ma_ban) - top.length;
  const dot = cd.bat_dau ? `Đợt ${ddmm(cd.bat_dau)}` : 'Chưa triển khai';
  const nhom = cd.nhom_ten || (cd.nhom ? `Nhóm ${cd.nhom}` : 'Chưa phân nhóm');
  return (
    <Muc id="bchs-cd" lop="cd" ten={`Chiến dịch sale · ${cd.ten || 'Sale cửa hàng'}`}
      phu={cd.bat_dau ? `Triển khai ${ngayVN(cd.bat_dau)} · đã chạy ${fmt(ns)} ngày (đến ${ddmm(cd.den)}) · so với ${fmt(nt)} ngày trước triển khai · số bán tại cửa hàng` : 'Cửa hàng thuộc chiến dịch nhưng chưa có ngày triển khai'}
      nut={<div className="bchs-cd-the"><span className="dot">{dot}</span><span title={cd.nhom_mo_ta || ''}>{nhom}{cd.nhom_mo_ta ? ` · ${cd.nhom_mo_ta}` : ''}</span></div>}>
      {!cd.bat_dau ? <Trong chu="Chưa triển khai sale tại cửa hàng — chưa có số so sánh trước / sau." /> : (<>
        <div className="bchs-the-luoi">
          <The ten={moiNgay(TEN.sale, false)} chu="từ ngày triển khai">
            <b className="bchs-so">{ngh(tb(s.dt_sale, ns))}</b>
            <div className="bchs-the-so">{nt > 0 && n0(t.dt_sale) > 0 && <Chip v={ptSo(tb(s.dt_sale, ns), tb(t.dt_sale, nt))} sau="so trước" />}
              {nt > 0 && <small>Trước triển khai: {ngh(tb(t.dt_sale, nt))}</small>}</div>
            <div className="bchs-the-phu">Cả {fmt(ns)} ngày: <b>{ngh(s.dt_sale)}</b> · {TEN.sl.toLowerCase()} <b>{fmt(s.sl_sale)}</b> ({fmt(tb(s.sl_sale, ns), 1)} mỗi ngày)</div>
          </The>
          <The ten={TEN.dtn} chu="bán tại cửa hàng, từ ngày triển khai">
            <b className="bchs-so">{ngh(tb(s.dt, ns))}</b>
            <div className="bchs-the-so">{nt > 0 && n0(t.dt) > 0 && <Chip v={ptSo(tb(s.dt, ns), tb(t.dt, nt))} sau="so trước" />}
              {nt > 0 && <small>Trước triển khai: {ngh(tb(t.dt, nt))}</small>}</div>
            <div className="bchs-the-phu">{TEN.psale} <b>{tyLe(s.dt_sale, s.dt)}</b>{n0(cd.dt_tb_thang) > 0 ? <> · doanh thu trung bình tháng trước chiến dịch <b>{ngh(cd.dt_tb_thang)}</b></> : ''}</div>
          </The>
          <The ten="Tồn hàng sale tại cửa hàng" chu="mã trong danh sách chiến dịch">
            <b className="bchs-so">{fmt(ton.sl)}</b>
            <div className="bchs-the-so"><small>{fmt(ton.so_ma)} mã còn tồn · {TEN.gtt.toLowerCase()} {ngh(ton.gt)} (giá sale)</small></div>
            <div className="bchs-the-phu">{n0(ton.chua_ban) > 0 ? <><b>{fmt(ton.chua_ban)}</b> mã ({fmt(ton.sl_chua_ban)} sản phẩm) chưa bán cái nào từ ngày triển khai</> : 'Mọi mã còn tồn đều đã có bán'}{tb(s.sl_sale, ns) > 0 ? <> · đủ bán ~<b>{fmt(n0(ton.sl) / tb(s.sl_sale, ns), 0)}</b> ngày</> : ''}</div>
          </The>
        </div>

        {!top.length ? <Trong chu="Chưa bán mã sale nào từ ngày triển khai." /> : (
          <><div className="bx-hang"><NutBang b={bx} /></div><div className="bchs-bang-khung cao" ref={bx.ref}>
            <table className="bchs-bang">
              <thead><tr>
                <th className="anh" />
                <Th k="mtc" lop="" chu {...p}>Mã sale bán chạy</Th>
                <Th k="ng" chu {...p}>{TEN.ng}</Th>
                <Th k="gia_sale" lop="tien" {...p}>Giá gốc → sale</Th>
                <Th k="sl" {...p}>{TEN.sl}</Th>
                <Th k="tb" {...p}>{moiNgay(TEN.sl, false)}</Th>
                <Th k="dt" lop="tien" {...p}>{TEN.dt}</Th>
                <Th k="ton" {...p}>{TEN.ton}</Th>
              </tr></thead>
              <tbody>
                {ds.map((x) => (
                  <tr key={x.bc}>
                    <td className="anh"><AnhSp url={x.hinh} ma={x.mtc} co={34} /></td>
                    <td><div className="bchs-mau"><b>{x.mtc || x.bc}</b><small>{x.bc}</small></div></td>
                    <td className="so">{TEN[x.ng === 'BH' ? 'bh' : x.ng === 'NV' ? 'nv' : ''] || x.ng || '—'}</td>
                    <td className="tien"><small className="bchs-gach">{ngh(x.gia_goc)}</small> {ngh(x.gia_sale)}</td>
                    <td className="so"><b>{fmt(x.sl)}</b></td>
                    <td className="so">{fmt(x.tb, 1)}</td>
                    <td className="tien">{ngh(x.dt)}</td>
                    <td className="so">{n0(x.ton) > 0 ? fmt(x.ton) : <span className="bchs-nhan do">Hết</span>}</td>
                  </tr>))}
                {conMa > 0 && (
                  <tr className="mo">
                    <td /><td><b>Còn lại {fmt(conMa)} mã</b></td><td /><td />
                    <td className="so">{fmt(conSl)}</td><td className="so">{fmt(tb(conSl, ns), 1)}</td><td className="tien">{ngh(conDt)}</td><td />
                  </tr>)}
              </tbody>
              <tfoot>
                <tr>
                  <td /><td><b>Tổng {fmt(cd.so_ma_ban)} mã đã bán</b></td><td /><td className="tien">{ngh(chia(s.dt_sale, s.sl_sale))}</td>
                  <td className="so"><b>{fmt(s.sl_sale)}</b></td><td className="so">{fmt(tb(s.sl_sale, ns), 1)}</td><td className="tien"><b>{ngh(s.dt_sale)}</b></td><td />
                </tr>
              </tfoot>
            </table>
            <p className="bchs-ghi">Từ {ngayVN(cd.bat_dau)} đến {ngayVN(cd.den)} ({fmt(ns)} ngày). Tổng cộng khớp thẻ Hàng sale.</p>
          </div></>)}
      </>)}
    </Muc>);
}
