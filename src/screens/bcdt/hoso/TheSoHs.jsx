// NEW - 3.242.x: HỒ SƠ CỬA HÀNG — thẻ số của kỳ (doanh thu cửa hàng = bán tại quầy + đội sale đứng bán tại cửa hàng; TikTok cột riêng)
//   Mọi số kèm TB/ngày và % so kỳ trước cùng độ dài · xếp hạng trong khu vực mới
import { fmt, n0, ngayVN, ddmm, MAU, KV_TEN, KENH_MAU } from '../chung.js';
import { tr, nghin, chia, ptSo, diemChu, tyLe } from './tienIch.js';
import { Chip } from './ThanhPhan.jsx';

function The({ ten, chu, children, lop = '' }) {
  return (
    <div className={'bchs-the ' + lop}>
      <div className="bchs-the-dau"><span>{ten}</span>{chu && <small>{chu}</small>}</div>
      {children}
    </div>);
}

function Thanh({ ds }) {
  const tong = ds.reduce((s, x) => s + n0(x.v), 0);
  if (!tong) return null;
  return (
    <div className="bchs-ty-khung">
      <div className="bchs-ty">{ds.map((x) => n0(x.v) > 0 && <i key={x.ten} style={{ width: (n0(x.v) / tong) * 100 + '%', background: x.mau }} />)}</div>
      <div className="bchs-ty-cg">{ds.map((x) => <span key={x.ten}><i style={{ background: x.mau }} />{x.ten} <b>{tyLe(x.v, tong, 0)}</b></span>)}</div>
    </div>);
}

export default function TheSoHs({ d, T, P, n }) {
  const c = T.cua, p = P.cua;
  const coP = n0(p.dt) > 0 || n0(p.don) > 0;
  const so = (a, b) => (coP ? <Chip v={ptSo(a, b)} sau="so kỳ trước" /> : null);
  const xh = d.xh || {};
  const ch = d.ch || {};
  const kvTen = KV_TEN[ch.kv] || ch.kv_ten || '';
  const thieuKy0 = ch.ngay_dau && ch.ngay_dau > d.tu0;
  const tyS = chia(c.sale, c.dt), tyS0 = chia(p.sale, p.dt);
  const tbKv = n0(xh.tb_dt);
  const hangLen = xh.dt != null && xh.dt0 != null && xh.co0 ? n0(xh.dt0) - n0(xh.dt) : null;
  return (<>
    <div className="bchs-the-luoi">
      <The ten="Doanh thu" chu="TB/ngày · Mũ BH + Nón vải">
        <b className="bchs-so">{tr(c.dt / n)}</b>
        <div className="bchs-the-so">{so(c.dt, p.dt)}{coP && <small>Kỳ trước {tr(p.dt / n)}/ngày</small>}</div>
        <div className="bchs-the-phu">Tổng {fmt(n)} ngày: <b>{tr(c.dt)}</b></div>
        {n0(T.ds.dt) > 0 && <Thanh ds={[{ ten: 'Tại quầy', v: T.ch.dt, mau: KENH_MAU.CH }, { ten: 'Đội sale', v: T.ds.dt, mau: KENH_MAU.DS }]} />}
      </The>

      <The ten="Số đơn" chu="TB/ngày · đơn có Mũ BH / Nón vải">
        <b className="bchs-so">{fmt(c.don / n, 1)} <i>đơn</i></b>
        <div className="bchs-the-so">{so(c.don, p.don)}{coP && <small>Kỳ trước {fmt(p.don / n, 1)}/ngày</small>}</div>
        <div className="bchs-the-phu">Tổng {fmt(n)} ngày: <b>{fmt(c.don)} đơn</b> · {fmt(chia(c.sl, c.don), 2)} SP/đơn</div>
      </The>

      <The ten="Giá trị đơn và giá bán" chu="trung bình cả kỳ" lop="doi">
        <div className="bchs-doi">
          <div>
            <span className="bchs-doi-ten">Giá trị TB/đơn</span>
            <b className="bchs-so nho">{nghin(chia(c.dt, c.don))}</b>
            <div className="bchs-the-so">{coP && <Chip v={ptSo(chia(c.dt, c.don), chia(p.dt, p.don))} />}{coP && <small>Trước {nghin(chia(p.dt, p.don))}</small>}</div>
          </div>
          <div>
            <span className="bchs-doi-ten">Giá bán TB/sản phẩm</span>
            <b className="bchs-so nho">{nghin(chia(c.dt, c.sl))}</b>
            <div className="bchs-the-so">{coP && <Chip v={ptSo(chia(c.dt, c.sl), chia(p.dt, p.sl))} />}{coP && <small>Trước {nghin(chia(p.dt, p.sl))}</small>}</div>
          </div>
        </div>
        <div className="bchs-the-phu">Doanh thu ÷ số đơn · doanh thu ÷ số sản phẩm</div>
      </The>

      <The ten="Số lượng bán" chu="TB/ngày · sản phẩm">
        <b className="bchs-so">{fmt(c.sl / n, 1)} <i>SP</i></b>
        <div className="bchs-the-so">{so(c.sl, p.sl)}{coP && <small>Kỳ trước {fmt(p.sl / n, 1)}/ngày</small>}</div>
        <div className="bchs-the-phu">Mũ BH <b>{fmt(c.sbh / n, 1)}</b>/ngày ({fmt(c.sbh)}) · Nón vải <b>{fmt(c.snv / n, 1)}</b>/ngày ({fmt(c.snv)})</div>
        <Thanh ds={[{ ten: 'Mũ BH', v: c.sbh, mau: MAU.bhC }, { ten: 'Nón vải', v: c.snv, mau: MAU.nvC }]} />
      </The>

      <The ten="Tỷ trọng hàng sale" chu="phần doanh thu từ hàng sale">
        <b className="bchs-so">{tyS == null ? '—' : fmt(tyS * 100, 1) + '%'}</b>
        <div className="bchs-the-so">{coP && tyS != null && tyS0 != null && <span className={'bchs-chip ' + (Math.abs((tyS - tyS0) * 100) < 1 ? 'xam' : 'teal')}>{diemChu((tyS - tyS0) * 100)}</span>}
          {coP && <small>Kỳ trước {tyS0 == null ? '—' : fmt(tyS0 * 100, 1) + '%'}</small>}</div>
        <div className="bchs-the-phu">Doanh thu sale TB <b>{tr(c.sale / n, 2)}</b>/ngày · hàng chính <b>{tr((c.dt - c.sale) / n, 2)}</b>/ngày</div>
      </The>

      <The ten="Phụ kiện" chu="TB/ngày · tính riêng, không cộng vào doanh thu" lop="pk">
        <b className="bchs-so">{tr(c.pk / n, 2)}</b>
        <div className="bchs-the-so">{coP && n0(p.pk) > 0 && <Chip v={ptSo(c.pk, p.pk)} sau="so kỳ trước" />}{coP && <small>Kỳ trước {tr(p.pk / n, 2)}/ngày</small>}</div>
        <div className="bchs-the-phu">Tổng {fmt(n)} ngày: <b>{tr(c.pk, 2)}</b> · bằng {tyLe(c.pk, c.dt)} doanh thu nón</div>
      </The>
    </div>

    <div className="bchs-xh">
      {xh.dt != null && (
        <div className="bchs-xh-o">
          <span>Xếp hạng doanh thu trong khu vực {kvTen}</span>
          <b>{fmt(xh.dt)}<i>/{fmt(xh.so)}</i></b>
          <small>{hangLen == null ? 'kỳ trước chưa có số' : hangLen > 0 ? `tăng ${fmt(hangLen)} bậc so với kỳ trước (hạng ${fmt(xh.dt0)})` : hangLen < 0 ? `giảm ${fmt(-hangLen)} bậc so với kỳ trước (hạng ${fmt(xh.dt0)})` : `giữ hạng so với kỳ trước`}</small>
        </div>)}
      {xh.don != null && (
        <div className="bchs-xh-o">
          <span>Xếp hạng số đơn</span>
          <b>{fmt(xh.don)}<i>/{fmt(xh.so)}</i></b>
          <small>TB khu vực {fmt(xh.tb_don, 1)} đơn / cửa hàng / ngày</small>
        </div>)}
      {tbKv > 0 && (
        <div className="bchs-xh-o">
          <span>So với TB một cửa hàng của khu vực</span>
          <b className={c.dt / n >= tbKv ? 'tang' : 'giam'}>{tyLe(c.dt / n, tbKv, 0)}</b>
          <small>TB khu vực {tr(tbKv)}/ngày ({fmt(xh.co_ban)} cửa hàng có bán)</small>
        </div>)}
      {(n0(T.tt.dt) > 0 || (d.tt_gan || []).length > 0) && (
        <div className="bchs-xh-o ctt">
          <span>TikTok của cửa hàng</span>
          <b>{tr(T.tt.dt / n)}<i>/ngày</i></b>
          <small>{fmt(T.tt.don)} đơn trong kỳ · cột riêng, không cộng vào doanh thu cửa hàng</small>
        </div>)}
    </div>

    {(d.doi || []).length > 0 && (
      <div className="bchs-doi-sale">
        <b>Đội sale đứng bán tại cửa hàng:</b>
        {d.doi.map((x) => <span key={x.ma}>{x.ma} · {fmt(x.ngay)} ngày · {tr(x.dt)} · {fmt(x.don)} đơn</span>)}
      </div>)}
    {thieuKy0 && <div className="bchs-bao">Cửa hàng bắt đầu có số bán từ {ngayVN(ch.ngay_dau)} — kỳ trước ({ddmm(d.tu0)} – {ddmm(d.den0)}) chưa đủ ngày bán, phần trăm so sánh chỉ để tham khảo.</div>}
  </>);
}
