// NEW - 3.242.x: HỒ SƠ CỬA HÀNG — khối CHIẾN DỊCH SALE CỬA HÀNG (thay hồ sơ salech/HoSoCh trong chế độ Chiến dịch sale)
//   Ngày triển khai · đợt · nhóm sale · doanh thu hàng sale từ ngày triển khai + TB/ngày so 30 ngày trước triển khai
//   · top mã sale bán ra (có dòng Còn lại → cộng khớp tổng) · tồn hàng sale tại cửa hàng.
//   Số bán tại quầy của cửa hàng (như fn_sale_ch_ch), hàng sale = mã trong danh sách chiến dịch; Mũ BH + Nón vải, không túi / bao bì.
import { fmt, n0, ngayVN, ddmm } from '../chung.js';
import { AnhSp } from '../../../lib/bao-cao/thanhPhan.jsx';
import { tr, ng, nghin, chia, ptSo, tyLe, useSx } from './tienIch.js';
import { Muc, Th, Chip, Trong } from './ThanhPhan.jsx';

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
  const p = { sx, bam };
  const tTop = top.reduce((o, x) => ({ sl: o.sl + n0(x.sl), dt: o.dt + n0(x.dt), ton: o.ton + n0(x.ton) }), { sl: 0, dt: 0, ton: 0 });
  const conSl = n0(s.sl_sale) - tTop.sl, conDt = n0(s.dt_sale) - tTop.dt, conMa = n0(cd.so_ma_ban) - top.length;
  const dot = cd.bat_dau ? `Đợt ${ddmm(cd.bat_dau)}` : 'Chưa triển khai';
  const nhom = cd.nhom_ten || (cd.nhom ? `Nhóm ${cd.nhom}` : 'Chưa phân nhóm');
  return (
    <Muc id="bchs-cd" lop="cd" ten={`Chiến dịch sale · ${cd.ten || 'Sale cửa hàng'}`}
      phu={cd.bat_dau ? `Triển khai ${ngayVN(cd.bat_dau)} · đã chạy ${fmt(ns)} ngày (đến ${ddmm(cd.den)}) · so với ${fmt(nt)} ngày trước triển khai · số bán tại quầy` : 'Cửa hàng thuộc chiến dịch nhưng chưa có ngày triển khai'}
      nut={<div className="bchs-cd-the"><span className="dot">{dot}</span><span title={cd.nhom_mo_ta || ''}>{nhom}{cd.nhom_mo_ta ? ` · ${cd.nhom_mo_ta}` : ''}</span></div>}>
      {!cd.bat_dau ? <Trong chu="Chưa triển khai sale tại cửa hàng — chưa có số so sánh trước / sau." /> : (<>
        <div className="bchs-the-luoi">
          <The ten="Doanh thu hàng sale" chu="từ ngày triển khai · TB/ngày">
            <b className="bchs-so">{tr(tb(s.dt_sale, ns))}</b>
            <div className="bchs-the-so">{nt > 0 && n0(t.dt_sale) > 0 && <Chip v={ptSo(tb(s.dt_sale, ns), tb(t.dt_sale, nt))} sau="so trước" />}
              {nt > 0 && <small>Trước triển khai {tr(tb(t.dt_sale, nt), 2)}/ngày</small>}</div>
            <div className="bchs-the-phu">Tổng {fmt(ns)} ngày: <b>{tr(s.dt_sale)}</b> · {fmt(s.sl_sale)} SP ({fmt(tb(s.sl_sale, ns), 1)}/ngày)</div>
          </The>
          <The ten="Doanh thu tại quầy" chu="Mũ BH + Nón vải · TB/ngày">
            <b className="bchs-so">{tr(tb(s.dt, ns))}</b>
            <div className="bchs-the-so">{nt > 0 && n0(t.dt) > 0 && <Chip v={ptSo(tb(s.dt, ns), tb(t.dt, nt))} sau="so trước" />}
              {nt > 0 && <small>Trước triển khai {tr(tb(t.dt, nt))}/ngày</small>}</div>
            <div className="bchs-the-phu">Hàng sale chiếm <b>{tyLe(s.dt_sale, s.dt)}</b> doanh thu{n0(cd.dt_tb_thang) > 0 ? <> · DT TB tháng trước chiến dịch <b>{tr(cd.dt_tb_thang)}</b></> : ''}</div>
          </The>
          <The ten="Tồn hàng sale tại cửa hàng" chu="mã trong danh sách chiến dịch">
            <b className="bchs-so">{fmt(ton.sl)} <i>SP</i></b>
            <div className="bchs-the-so"><small>{fmt(ton.so_ma)} mã còn tồn · giá trị {tr(ton.gt)} (giá sale)</small></div>
            <div className="bchs-the-phu">{n0(ton.chua_ban) > 0 ? <><b>{fmt(ton.chua_ban)}</b> mã ({fmt(ton.sl_chua_ban)} SP) chưa bán cái nào từ ngày triển khai</> : 'Mọi mã còn tồn đều đã có bán'}{tb(s.sl_sale, ns) > 0 ? <> · đủ bán ~<b>{fmt(n0(ton.sl) / tb(s.sl_sale, ns), 0)}</b> ngày</> : ''}</div>
          </The>
        </div>

        {!top.length ? <Trong chu="Chưa bán mã sale nào từ ngày triển khai." /> : (
          <div className="bchs-bang-khung cao">
            <table className="bchs-bang">
              <thead><tr>
                <th className="anh" />
                <Th k="mtc" lop="" chu {...p}>Mã sale bán chạy</Th>
                <Th k="ng" chu {...p}>Ngành</Th>
                <Th k="gia_sale" lop="tien" {...p}>Giá gốc → sale</Th>
                <Th k="sl" {...p}>Số lượng</Th>
                <Th k="tb" {...p}>TB/ngày</Th>
                <Th k="dt" lop="tien" {...p}>Doanh thu</Th>
                <Th k="ton" {...p}>Tồn tại CH</Th>
              </tr></thead>
              <tbody>
                {ds.map((x) => (
                  <tr key={x.bc}>
                    <td className="anh"><AnhSp url={x.hinh} ma={x.mtc} co={34} /></td>
                    <td><div className="bchs-mau"><b>{x.mtc || x.bc}</b><small>{x.bc}</small></div></td>
                    <td className="so">{x.ng === 'BH' ? 'Mũ BH' : x.ng === 'NV' ? 'Nón vải' : x.ng || '—'}</td>
                    <td className="tien"><small className="bchs-gach">{nghin(x.gia_goc)}</small> {nghin(x.gia_sale)}</td>
                    <td className="so"><b>{fmt(x.sl)}</b></td>
                    <td className="so">{fmt(x.tb, 1)}</td>
                    <td className="tien">{ng(x.dt)}</td>
                    <td className="so">{n0(x.ton) > 0 ? fmt(x.ton) : <span className="bchs-nhan do">Hết</span>}</td>
                  </tr>))}
                {conMa > 0 && (
                  <tr className="mo">
                    <td /><td><b>Còn lại {fmt(conMa)} mã</b></td><td /><td />
                    <td className="so">{fmt(conSl)}</td><td className="so">{fmt(tb(conSl, ns), 1)}</td><td className="tien">{ng(conDt)}</td><td />
                  </tr>)}
              </tbody>
              <tfoot>
                <tr>
                  <td /><td><b>Tổng {fmt(cd.so_ma_ban)} mã đã bán</b></td><td /><td className="tien">{nghin(chia(s.dt_sale, s.sl_sale))}</td>
                  <td className="so"><b>{fmt(s.sl_sale)}</b></td><td className="so">{fmt(tb(s.sl_sale, ns), 1)}</td><td className="tien"><b>{ng(s.dt_sale)}</b></td><td />
                </tr>
              </tfoot>
            </table>
            <p className="bchs-ghi">Tiền: nghìn đồng. Từ {ngayVN(cd.bat_dau)} đến {ngayVN(cd.den)} ({fmt(ns)} ngày). Tổng cộng khớp thẻ Doanh thu hàng sale.</p>
          </div>)}
      </>)}
    </Muc>);
}
