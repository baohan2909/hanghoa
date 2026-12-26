// NEW - 3.242.x: HỒ SƠ CỬA HÀNG — thẻ số của kỳ (doanh thu = bán tại cửa hàng + đội sale đứng bán tại cửa hàng; Online cửa hàng để riêng)
//   Mọi số là trung bình ngày, kèm % so kỳ trước cùng độ dài · xếp hạng trong khu vực mới
import { fmt, n0, ngayVN, ddmm, MAU, KV_TEN, KENH_MAU } from '../chung.js';
import { TEN, ngh, moiNgay, tenSo, tenKyTruoc } from '../ten.js';
import { chia, ptSo, diemChu, tyLe } from './tienIch.js';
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
  const c = T.cua, p = P.cua, mot = n === 1, chuSo = tenSo(n).toLowerCase(), truoc = tenKyTruoc(n), Truoc = truoc[0].toUpperCase() + truoc.slice(1);
  const coP = n0(p.dt) > 0 || n0(p.don) > 0;
  const so = (a, b) => (coP ? <Chip v={ptSo(a, b)} sau={chuSo} /> : null);
  const xh = d.xh || {};
  const ch = d.ch || {};
  const kvTen = KV_TEN[ch.kv] || ch.kv_ten || '';
  const thieuKy0 = ch.ngay_dau && ch.ngay_dau > d.tu0;
  const tyS = chia(c.sale, c.dt), tyS0 = chia(p.sale, p.dt);
  const tbKv = n0(xh.tb_dt);
  const hangLen = xh.dt != null && xh.dt0 != null && xh.co0 ? n0(xh.dt0) - n0(xh.dt) : null;
  return (<>
    <div className="bchs-the-luoi">
      <The ten={moiNgay(TEN.dt, mot)} chu="Mũ bảo hiểm + Nón vải">
        <b className="bchs-so">{ngh(c.dt / n)}</b>
        <div className="bchs-the-so">{so(c.dt, p.dt)}{coP && <small>{Truoc}: {ngh(p.dt / n)}</small>}</div>
        {!mot && <div className="bchs-the-phu">Cả kỳ {fmt(n)} ngày: <b>{ngh(c.dt)}</b></div>}
        {n0(T.ds.dt) > 0 && <Thanh ds={[{ ten: TEN.CH, v: T.ch.dt, mau: KENH_MAU.CH }, { ten: TEN.DS, v: T.ds.dt, mau: KENH_MAU.DS }]} />}
      </The>

      <The ten={moiNgay(TEN.don, mot)} chu="đơn có Mũ bảo hiểm hoặc Nón vải">
        <b className="bchs-so">{fmt(c.don / n, mot ? 0 : 1)}</b>
        <div className="bchs-the-so">{so(c.don, p.don)}{coP && <small>{Truoc}: {fmt(p.don / n, mot ? 0 : 1)}</small>}</div>
        <div className="bchs-the-phu">{!mot && <>Cả kỳ {fmt(n)} ngày: <b>{fmt(c.don)}</b> · </>}{TEN.spd}: <b>{fmt(chia(c.sl, c.don), 2)}</b></div>
      </The>

      <The ten="Giá trị trung bình" chu={mot ? '' : 'cả kỳ'} lop="doi">
        <div className="bchs-doi">
          <div>
            <span className="bchs-doi-ten">{TEN.gtd}</span>
            <b className="bchs-so nho">{ngh(chia(c.dt, c.don))}</b>
            <div className="bchs-the-so">{coP && <Chip v={ptSo(chia(c.dt, c.don), chia(p.dt, p.don))} />}{coP && <small>{Truoc}: {ngh(chia(p.dt, p.don))}</small>}</div>
          </div>
          <div>
            <span className="bchs-doi-ten">{TEN.gsp}</span>
            <b className="bchs-so nho">{ngh(chia(c.dt, c.sl))}</b>
            <div className="bchs-the-so">{coP && <Chip v={ptSo(chia(c.dt, c.sl), chia(p.dt, p.sl))} />}{coP && <small>{Truoc}: {ngh(chia(p.dt, p.sl))}</small>}</div>
          </div>
        </div>
        <div className="bchs-the-phu">Doanh thu ÷ số đơn · doanh thu ÷ số lượng</div>
      </The>

      <The ten={moiNgay(TEN.sl, mot)} chu="sản phẩm">
        <b className="bchs-so">{fmt(c.sl / n, mot ? 0 : 1)}</b>
        <div className="bchs-the-so">{so(c.sl, p.sl)}{coP && <small>{Truoc}: {fmt(p.sl / n, mot ? 0 : 1)}</small>}</div>
        <div className="bchs-the-phu">{TEN.bh} <b>{fmt(c.sbh / n, mot ? 0 : 1)}</b> · {TEN.nv} <b>{fmt(c.snv / n, mot ? 0 : 1)}</b>{!mot && <> · cả kỳ <b>{fmt(c.sl)}</b></>}</div>
        <Thanh ds={[{ ten: TEN.bh, v: c.sbh, mau: MAU.bhC }, { ten: TEN.nv, v: c.snv, mau: MAU.nvC }]} />
      </The>

      <The ten={TEN.psale} chu="doanh thu hàng sale ÷ doanh thu">
        <b className="bchs-so">{tyS == null ? '—' : fmt(tyS * 100, 1) + '%'}</b>
        <div className="bchs-the-so">{coP && tyS != null && tyS0 != null && <span className={'bchs-chip ' + (Math.abs((tyS - tyS0) * 100) < 1 ? 'xam' : 'teal')}>{diemChu((tyS - tyS0) * 100)}</span>}
          {coP && <small>{Truoc}: {tyS0 == null ? '—' : fmt(tyS0 * 100, 1) + '%'}</small>}</div>
        <div className="bchs-the-phu">{moiNgay(TEN.sale, mot)}: <b>{ngh(c.sale / n)}</b> · {moiNgay(TEN.chinh, mot)}: <b>{ngh((c.dt - c.sale) / n)}</b></div>
      </The>

      <The ten={moiNgay(TEN.pk, mot)} chu="tính riêng, không cộng vào doanh thu" lop="pk">
        <b className="bchs-so">{ngh(c.pk / n)}</b>
        <div className="bchs-the-so">{coP && n0(p.pk) > 0 && <Chip v={ptSo(c.pk, p.pk)} sau={chuSo} />}{coP && <small>{Truoc}: {ngh(p.pk / n)}</small>}</div>
        <div className="bchs-the-phu">{!mot && <>Cả kỳ {fmt(n)} ngày: <b>{ngh(c.pk)}</b> · </>}bằng {tyLe(c.pk, c.dt)} doanh thu nón</div>
      </The>
    </div>

    <div className="bchs-xh">
      {xh.dt != null && (
        <div className="bchs-xh-o">
          <span>Xếp hạng doanh thu trong khu vực {kvTen}</span>
          <b>{fmt(xh.dt)}<i>/{fmt(xh.so)}</i></b>
          <small>{hangLen == null ? `${truoc} chưa có số` : hangLen > 0 ? `tăng ${fmt(hangLen)} bậc so với ${truoc} (hạng ${fmt(xh.dt0)})` : hangLen < 0 ? `giảm ${fmt(-hangLen)} bậc so với ${truoc} (hạng ${fmt(xh.dt0)})` : `giữ hạng so với ${truoc}`}</small>
        </div>)}
      {xh.don != null && (
        <div className="bchs-xh-o">
          <span>Xếp hạng số đơn</span>
          <b>{fmt(xh.don)}<i>/{fmt(xh.so)}</i></b>
          <small>Trung bình khu vực: {fmt(xh.tb_don, 1)} đơn mỗi cửa hàng{mot ? '' : ' mỗi ngày'}</small>
        </div>)}
      {tbKv > 0 && (
        <div className="bchs-xh-o">
          <span>So với trung bình một cửa hàng của khu vực</span>
          <b className={c.dt / n >= tbKv ? 'tang' : 'giam'}>{tyLe(c.dt / n, tbKv, 0)}</b>
          <small>Trung bình khu vực: {ngh(tbKv)} ({fmt(xh.co_ban)} cửa hàng có bán)</small>
        </div>)}
      {(n0(T.tt.dt) > 0 || (d.tt_gan || []).length > 0) && (
        <div className="bchs-xh-o ctt">
          <span>{moiNgay(TEN.ONL_CH, mot)}</span>
          <b>{ngh(T.tt.dt / n)}</b>
          <small>{fmt(T.tt.don)} đơn trong kỳ · để riêng, không cộng vào doanh thu cửa hàng</small>
        </div>)}
    </div>

    {(d.doi || []).length > 0 && (
      <div className="bchs-doi-sale">
        <b>Đội sale đứng bán tại cửa hàng:</b>
        {d.doi.map((x) => <span key={x.ma}>{x.ma} · {fmt(x.ngay)} ngày · {ngh(x.dt)} · {fmt(x.don)} đơn</span>)}
      </div>)}
    {thieuKy0 && <div className="bchs-bao">Cửa hàng bắt đầu có số bán từ {ngayVN(ch.ngay_dau)} — kỳ trước ({ddmm(d.tu0)} – {ddmm(d.den0)}) chưa đủ ngày bán, phần trăm so sánh chỉ để tham khảo.</div>}
  </>);
}
