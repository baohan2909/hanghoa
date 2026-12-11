// NEW - 3.187.0: QUẢN TRỊ — các thẻ số liệu.
// 3.190.0: làm lại cho người theo dõi doanh thu — TB / NGÀY là số lớn trên mọi ô, biểu đồ cột mới (chạm để xem từng ngày),
//   bảng gọn không rớt dòng, cột tên cố định khi kéo ngang, xem theo khu vực, cột chi tiết bật khi cần.
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useSap, Lech } from '../../lib/bao-cao/thanhPhan.jsx';
import {
  fmt, tien, tbN, tbTien, ngayVN, ngayNgan, n0, pt, NGANH, NGANH_DS, MAU_NGANH, KENH_BAN, KHOI, kenhMau,
  tongKenh, theoNgay, maTran, theoDv, theoKv, theoNganh, thangNay, canhBao, diemChinh, laDb,
} from './chung.js';

export const Trong = ({ chu }) => <div className="odn-trong">{chu}</div>;
const Khung = ({ tieu, phu, them, children }) => (
  <section className="sch-khung qt-khung">
    <div className="qt-khung-dau"><div><b>{tieu}</b>{phu && <span>{phu}</span>}</div>{them}</div>
    {children}
  </section>
);
const Cham = ({ mau }) => <i className="qt-cham" style={{ background: mau }} />;
const ptPhan = (v) => (v == null ? '—' : Math.round(v * 100) + '%');
const THU = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const thu = (iso) => THU[new Date(String(iso).slice(0, 10) + 'T00:00:00Z').getUTCDay()];

/* ===== Ô số: TRUNG BÌNH / NGÀY là số lớn, tổng kỳ và so kỳ trước ở dòng dưới ===== */
export function TheSo({ ten, mau, so, donVi, tong, moi, cu, phu, muc, lon, onClick, children }) {
  const Goc = onClick ? 'button' : 'div';
  return (
    <Goc className={'qt-tso' + (lon ? ' lon' : '') + (mau ? ' co-mau' : '') + (muc ? ' ' + muc : '') + (onClick ? ' bam' : '')}
      style={mau ? { '--mau': mau } : undefined} onClick={onClick} type={onClick ? 'button' : undefined}>
      <span className="qt-tso-ten">{mau && <Cham mau={mau} />}{ten}</span>
      <span className="qt-tso-tb"><b>{so}</b>{donVi && <small>{donVi}</small>}</span>
      {(tong || cu != null) && <span className="qt-tso-tong">{tong}{cu != null && <Lech moi={moi} cu={cu} />}</span>}
      {phu && <span className="qt-tso-phu">{phu}</span>}
      {children}
    </Goc>
  );
}

/* ===== Biểu đồ cột theo ngày (SVG đo theo khung thật, chạm / rê để xem từng ngày) ===== */
function useRong() {
  const ref = useRef(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current; if (!el) return undefined;
    setW(el.clientWidth);
    if (typeof window.ResizeObserver === 'undefined') return undefined;
    const ro = new window.ResizeObserver((e) => setW(Math.round(e[0].contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}
const tron = (v) => {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v)), m = v / p;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p;
};
const cotTron = (x, y, w, h, r) => {
  const rr = Math.min(r, w / 2, h);
  return `M${x},${y + h}V${y + rr}Q${x},${y} ${x + rr},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y + rr}V${y + h}Z`;
};

function Cot({ ds, k, mau, cao, chon, setChon, tbNhan = true, nho }) {
  const [ref, w] = useRong();
  const n = ds.length;
  const L = nho ? 40 : 48, R = 8, T = 18, B = 22;
  const pw = Math.max(10, w - L - R), ph = cao - T - B;
  const vals = ds.map((r) => n0(r[k]));
  const max = tron(Math.max(1, ...vals));
  const tb = vals.reduce((s, v) => s + v, 0) / Math.max(1, n);
  const band = pw / Math.max(1, n);
  const bw = Math.max(2, Math.min(24, band * 0.68));
  const y = (v) => T + ph - (v / max) * ph;
  const buoc = Math.max(1, Math.ceil(n / Math.max(1, Math.floor(pw / 40))));
  const iMax = vals.indexOf(Math.max(...vals));
  const chonTu = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const i = Math.floor((e.clientX - r.left - L) / band);
    if (i >= 0 && i < n) setChon(i);
  };
  return (
    <div ref={ref} className="qt-bd-khung">
      {w > 0 && n > 0 && (
        <svg width={w} height={cao} className="qt-bd" onPointerMove={chonTu} onPointerDown={chonTu} role="img"
          aria-label={`Doanh thu theo ngày, trung bình ${tien(tb)} mỗi ngày`}>
          {[0, 0.5, 1].map((f) => (
            <g key={f}>
              <line x1={L} x2={L + pw} y1={y(max * f)} y2={y(max * f)} className={f === 0 ? 'qt-bd-day' : 'qt-bd-luoi'} />
              <text x={L - 6} y={y(max * f) + 4} className="qt-bd-truc" textAnchor="end">{f === 0 ? '0' : tien(max * f)}</text>
            </g>
          ))}
          {ds.map((r, i) => {
            const v = vals[i], h = Math.max(v > 0 ? 1 : 0, (v / max) * ph), x = L + i * band + (band - bw) / 2;
            return (
              <g key={r.ngay}>
                {chon === i && <rect x={L + i * band} y={T} width={band} height={ph} className="qt-bd-nen" />}
                {h > 0 && <path d={cotTron(x, T + ph - h, bw, h, 3)} fill={mau} opacity={chon == null || chon === i ? 1 : 0.55} />}
                {(i % buoc === 0 || i === n - 1) && (i === n - 1 || n - 1 - i >= buoc * 0.6) && (
                  <text x={L + i * band + band / 2} y={cao - 6} className={'qt-bd-truc' + (thu(r.ngay) === 'CN' ? ' cn' : '')} textAnchor="middle">{ngayNgan(r.ngay)}</text>)}
              </g>
            );
          })}
          {iMax >= 0 && vals[iMax] > 0 && !nho && (
            <text x={Math.min(L + pw - 20, Math.max(L + 20, L + iMax * band + band / 2))} y={y(vals[iMax]) - 5} className="qt-bd-dinh" textAnchor="middle">{tien(vals[iMax])}</text>)}
          <line x1={L} x2={L + pw} y1={y(tb)} y2={y(tb)} className="qt-bd-tb" />
          {tbNhan && <text x={L + pw - 2} y={y(tb) - 5} className="qt-bd-tb-chu" textAnchor="end">TB {tien(tb)}</text>}
        </svg>
      )}
    </div>
  );
}

export function BieuDoNgay({ c }) {
  const ds = useMemo(() => theoNgay(c), [c]);
  const [kieu, setKieu] = useState(() => { try { return localStorage.getItem('qt_bd_kieu') || 'tong'; } catch { return 'tong'; } });
  const [chon, setChon] = useState(null);
  const doiKieu = (k) => { setKieu(k); try { localStorage.setItem('qt_bd_kieu', k); } catch { /* bỏ qua */ } };
  if (!ds.length) return <Trong chu="Chưa có số bán trong kỳ" />;
  const n = ds.length;
  const i = chon == null || chon >= n ? n - 1 : chon;
  const r = ds[i];
  const tb = ds.reduce((s, x) => s + x.dt, 0) / n;
  const soTb = tb > 0 ? Math.round(((r.dt - tb) / tb) * 100) : null;
  return (<>
    <div className="qt-bd-dau">
      <div className="qt-bd-ngay">
        <span>{thu(r.ngay)}, {ngayVN(r.ngay)}</span>
        <b>{tien(r.dt)}</b>
        <em>{fmt(r.sl)} cái{soTb != null ? ` · ${soTb === 0 ? 'bằng' : soTb > 0 ? `cao hơn ${soTb}%` : `thấp hơn ${-soTb}%`} so với TB ${tien(tb)} / ngày` : ''}</em>
      </div>
      <div className="tss-seg qt-bd-kieu">
        {[['tong', 'Tổng'], ['kenh', 'Từng kênh']].map(([k, ten]) => <button key={k} className={kieu === k ? 'on' : ''} onClick={() => doiKieu(k)}>{ten}</button>)}
      </div>
    </div>
    <div className="qt-bd-kenh">
      {KENH_BAN.map((k) => <span key={k.k}><Cham mau={k.mau} />{k.ngan} <b>{tien(r[k.k])}</b></span>)}
    </div>
    {kieu === 'tong'
      ? <Cot ds={ds} k="dt" mau="#1E5F63" cao={230} chon={chon == null ? null : i} setChon={setChon} />
      : (
        <div className="qt-bd-luoi4">
          {KENH_BAN.map((k) => {
            const tbk = ds.reduce((s, x) => s + n0(x[k.k]), 0) / n;
            return (
              <div key={k.k} className="qt-bd-nho">
                <div className="qt-bd-nho-dau"><span><Cham mau={k.mau} />{k.ten}</span><b>TB {tien(tbk)} / ngày</b></div>
                <Cot ds={ds} k={k.k} mau={k.mau} cao={140} chon={chon == null ? null : i} setChon={setChon} tbNhan={false} nho />
              </div>);
          })}
        </div>)}
    <p className="qt-bd-ghi"><i className="qt-gach" /> Đường gạch là trung bình / ngày của kỳ. {kieu === 'kenh' ? 'Mỗi kênh một thang đo riêng để thấy nhịp bán; so độ lớn giữa các kênh ở các ô phía trên. ' : ''}Chạm hoặc rê lên cột để xem từng ngày.</p>
  </>);
}

/* ===== Tiến độ tháng: thanh đã đạt so với mục tiêu, phần nhạt là dự báo, cần TB / ngày ===== */
function TienDoThang({ c }) {
  const th = useMemo(() => thangNay(c), [c]);
  const conLai = th.tong - th.qua;
  return (
    <Khung tieu={`Tiến độ tháng ${String(th.tu || '').slice(5, 7)}/${String(th.tu || '').slice(0, 4)}`} phu={`đã qua ${th.qua}/${th.tong} ngày · không gồm phụ kiện`}>
      <div className="qt-td">
        {th.dong.map((x) => {
          const coMuc = !!x.muc?.dt;
          const muc = x.datDu == null ? '' : x.datDu >= 1 ? 'ok' : x.datDu >= 0.9 ? 'vang' : 'do';
          return (
            <div key={x.khoi} className={'qt-td-dong' + (x.khoi === 'TONG' ? ' tong' : '')}>
              <div className="qt-td-dau">
                <b>{x.ten}</b>
                <span>TB <strong>{tien(x.dt / th.qua)}</strong> / ngày</span>
              </div>
              {coMuc ? (<>
                <div className={'qt-td-thanh ' + muc}>
                  <i className="du" style={{ width: Math.min(100, x.datDu * 100) + '%' }} />
                  <i className="dat" style={{ width: Math.min(100, x.dat * 100) + '%' }} />
                </div>
                <div className="qt-td-chu">
                  <span>Đạt <b>{tien(x.dt)}</b> / {tien(x.muc.dt)} · {ptPhan(x.dat)}</span>
                  <span className={'odn-chip ' + muc}>Dự báo {ptPhan(x.datDu)}</span>
                </div>
                {x.canNgay != null && conLai > 0 && <small>Cần TB {tien(x.canNgay)} / ngày cho {conLai} ngày còn lại để đạt mục tiêu</small>}
              </>) : (
                <div className="qt-td-chu">
                  <span>Đạt <b>{tien(x.dt)}</b> · {fmt(x.sl)} cái</span>
                  <span className="qt-mo">Dự báo cuối tháng {tien(x.du)}</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
      {!th.dong.some((x) => x.muc) && <p className="sch-ghi">Chưa đặt mục tiêu tháng — đặt ở thẻ Cài đặt để có thanh tiến độ và số cần bán mỗi ngày.</p>}
    </Khung>
  );
}

/* ===================== TỔNG QUAN ===================== */
export function TongQuan({ c, chonThe }) {
  const { ds, tong, pk } = useMemo(() => tongKenh(c), [c]);
  const mt = useMemo(() => maTran(c), [c]);
  const cb = useMemo(() => canhBao(c), [c]);
  const nDo = cb.filter((x) => x.muc === 'do').length, nVang = cb.filter((x) => x.muc === 'vang').length;
  const coRo = mt.some((r) => r['?'].sl);
  const NG = NGANH_DS.filter((g) => g !== 'PK' && (g !== '?' || coRo));
  return (<>
    <div className="qt-kenh">
      {ds.map((k) => (
        <TheSo key={k.k} ten={k.ten} mau={k.mau} so={tbTien(k.x.dt, c.n)} donVi="/ ngày"
          tong={`Tổng ${tien(k.x.dt)}`} moi={k.x.dt} cu={k.x0.dt}
          phu={`TB ${tbN(k.x.sl, c.n)} cái / ngày · ${fmt(k.x.sl)} cái`}>
          <span className="qt-ty"><i style={{ width: (tong.dt ? (k.x.dt / tong.dt) * 100 : 0) + '%', background: k.mau }} /></span>
          <span className="qt-tso-phu">{pt(k.x.dt, tong.dt)} doanh thu toàn công ty</span>
        </TheSo>
      ))}
    </div>

    <Khung tieu="Doanh thu theo ngày" phu={`${ngayVN(c.tu)} – ${ngayVN(c.den)} · ${c.n} ngày · không gồm phụ kiện`}>
      <BieuDoNgay c={c} />
    </Khung>

    <div className="qt-hai">
      <TienDoThang c={c} />
      <section className="sch-diem">
        <b>Điểm chính</b>
        <ul>{diemChinh(c).map((x, i) => <li key={i}>{x}</li>)}</ul>
        <button className="tts-link" onClick={() => chonThe('ks')}>
          Kiểm soát: {nDo ? `${nDo} cần xử lý ngay` : 'không có điểm cần xử lý ngay'}{nVang ? ` · ${nVang} cần xem` : ''}</button>
      </section>
    </div>

    <Khung tieu="Kênh bán × ngành hàng" phu="TB / ngày · tổng kỳ">
      <div className="qt-bang-khung">
        <table className="odn-bang sch-bang qt-bang">
          <thead><tr><th className="qt-ten">Kênh bán</th>{NG.map((g) => <th key={g} className="g">{NGANH[g]}</th>)}<th className="g qt-noi">Cộng</th><th className="g qt-mo">Phụ kiện (riêng)</th></tr></thead>
          <tbody>{mt.map((r) => {
            const t = { dt: r.BH.dt + r.NV.dt + r['?'].dt, sl: r.BH.sl + r.NV.sl + r['?'].sl };
            return (
              <tr key={r.k} className="khong-bam"><td className="qt-ten"><Cham mau={r.mau} /><b>{r.ngan}</b></td>
                {NG.map((g) => <td key={g} className="g">{r[g].sl ? <><b>{tbTien(r[g].dt, c.n)}</b><small className="qt-phu">{tien(r[g].dt)} · {fmt(r[g].sl)} cái</small></> : '—'}</td>)}
                <td className="g qt-noi"><b>{tbTien(t.dt, c.n)}</b><small className="qt-phu">{tien(t.dt)} · {fmt(t.sl)} cái</small></td>
                <td className="g qt-mo">{r.PK.sl ? <>{fmt(r.PK.sl)} cái<small className="qt-phu">{tien(r.PK.dt)}</small></> : '—'}</td></tr>);
          })}</tbody>
          <tfoot><tr><td className="qt-ten"><b>Toàn công ty</b></td>
            {NG.map((g) => { const t = mt.reduce((o, r) => ({ dt: o.dt + r[g].dt, sl: o.sl + r[g].sl }), { dt: 0, sl: 0 });
              return <td key={g} className="g"><b>{tbTien(t.dt, c.n)}</b><small className="qt-phu">{tien(t.dt)} · {fmt(t.sl)} cái</small></td>; })}
            <td className="g qt-noi"><b>{tbTien(tong.dt, c.n)}</b><small className="qt-phu">{tien(tong.dt)} · {fmt(tong.sl)} cái</small></td>
            <td className="g qt-mo">{fmt(pk.sl)} cái<small className="qt-phu">{tien(pk.dt)}</small></td></tr></tfoot>
        </table>
      </div>
      <p className="sch-ghi">Số đậm là trung bình / ngày; dòng nhỏ là tổng kỳ và số lượng. Phụ kiện để riêng, không cộng vào tổng. Online tính đơn chưa huỷ / hoàn / thất bại.</p>
    </Khung>
  </>);
}

/* ===================== BẢNG ĐƠN VỊ (Cửa hàng · Đội sale · Online) ===================== */
const Thanh = ({ v, max }) => <i className="qt-thanh"><i style={{ width: (max > 0 ? Math.max(2, (v / max) * 100) : 0) + '%' }} /></i>;

function BangDv({ c, khoi, ds, tenCot }) {
  const [rows, th] = useSap(ds, { k: 'tb', d: -1 });
  const [chiTiet, setChiTiet] = useState(false);
  const T = ds.reduce((o, x) => {
    for (const k of ['dt', 'sl', 'dt0', 'dt_sale', 'BH', 'NV', 'PK', 'so_don', 'don_huy', 'sl_tra', 'dt_tra', 'sl_dg', 'dt_ch']) o[k] += n0(x[k]);
    return o;
  }, { dt: 0, sl: 0, dt0: 0, dt_sale: 0, BH: 0, NV: 0, PK: 0, so_don: 0, don_huy: 0, sl_tra: 0, dt_tra: 0, sl_dg: 0, dt_ch: 0 });
  if (!ds.length) return <Trong chu="Không có số bán trong kỳ" />;
  const onl = khoi === 'ONL';
  const maxTb = Math.max(0, ...ds.map((x) => x.tb));
  return (<>
    <div className="qt-bang-cong">
      <span className="odn-phu">Bấm tiêu đề cột để sắp xếp{chiTiet ? '' : ' · đang hiện các cột chính'}</span>
      <button className={'odn-nut-phu' + (chiTiet ? ' on' : '')} onClick={() => setChiTiet((x) => !x)}>{chiTiet ? 'Ẩn cột chi tiết' : 'Thêm cột chi tiết'}</button>
    </div>
    <div className="qt-bang-khung">
      <table className="odn-bang sch-bang qt-bang">
        <thead><tr><th className="qt-stt">#</th>{th('ten', tenCot, 'qt-ten')}
          {th('tb', 'TB / ngày', 'g qt-noi')}{th('lech', 'So kỳ trước', 'g')}{th('dt', 'Doanh thu', 'g')}
          {th('tb_sl', 'SL / ngày', 'g')}{th('sl', 'Số lượng', 'g')}
          {onl ? th('ty_tra', 'Huỷ / hoàn', 'g') : th('ty_sale', '% sale', 'g')}
          {!onl && th('cuoi', 'Bán cuối', 'g')}{th('kv', onl ? 'Nhóm' : 'Khu vực')}
          {chiTiet && (<>
            {!onl && th('dt_sale', 'DT sale', 'g')}
            {th('BH', 'Nón BH', 'g')}{th('NV', 'Nón vải', 'g')}{th('PK', 'Phụ kiện', 'g qt-mo')}
            {th('so_don', 'Đơn', 'g')}{th('gtd', 'TB / đơn', 'g')}
            {!onl && th('ty_tra', 'Trả hàng', 'g')}{th('sl_dg', 'Dưới giá', 'g')}
          </>)}</tr></thead>
        <tbody>{rows.map((x, i) => (
          <tr key={x.dv} className={'khong-bam' + (x.dt === 0 ? ' qt-mo' : '')}>
            <td className="qt-stt">{i + 1}</td>
            <td className="qt-ten" title={`${x.ten} · ${x.dv}`}>{onl && <Cham mau={kenhMau(x.dv)} />}<b>{x.ten}</b>{!x.hd && <span className="odn-chip xam qt-ngung">ngưng</span>}</td>
            <td className="g qt-noi"><b>{tien(x.tb)}</b><Thanh v={x.tb} max={maxTb} /></td>
            <td className="g"><Lech moi={x.dt} cu={x.dt0} /></td>
            <td className="g">{tien(x.dt)}</td>
            <td className="g">{tbN(x.sl, c.n)}</td><td className="g">{fmt(x.sl)}</td>
            {onl
              ? <td className="g">{x.dt_tra ? <span className={x.ty_tra >= 0.15 ? 'qt-nong' : ''}>{pt(x.dt_tra, x.dt + x.dt_tra)}</span> : '—'}</td>
              : <td className="g">{x.dt_sale ? pt(x.dt_sale, x.dt) : '—'}</td>}
            {!onl && <td className="g">{x.cuoi ? ngayNgan(x.cuoi) : '—'}</td>}
            <td>{x.kv || '—'}</td>
            {chiTiet && (<>
              {!onl && <td className="g">{x.dt_sale ? tien(x.dt_sale) : '—'}</td>}
              <td className="g">{fmt(x.BH)}</td><td className="g">{fmt(x.NV)}</td><td className="g qt-mo">{fmt(x.PK)}</td>
              <td className="g">{fmt(x.so_don)}</td>
              <td className="g">{x.gtd ? tien(x.gtd) : '—'}</td>
              {!onl && <td className="g">{x.dt_tra ? <span className={x.ty_tra >= 0.05 ? 'qt-nong' : ''}>{pt(x.dt_tra, x.dt + x.dt_tra)} · {fmt(x.sl_tra)} cái</span> : '—'}</td>}
              <td className="g">{x.sl_dg ? <span className="qt-nong">{fmt(x.sl_dg)} cái · {tien(x.dt_ch)}</span> : '—'}</td>
            </>)}
          </tr>))}</tbody>
        <tfoot><tr><td className="qt-stt" /><td className="qt-ten"><b>Tổng {ds.length} {tenCot.toLowerCase()}</b></td>
          <td className="g qt-noi"><b>{tbTien(T.dt, c.n)}</b></td><td className="g"><Lech moi={T.dt} cu={T.dt0} /></td><td className="g"><b>{tien(T.dt)}</b></td>
          <td className="g">{tbN(T.sl, c.n)}</td><td className="g"><b>{fmt(T.sl)}</b></td>
          <td className="g">{onl ? pt(T.dt_tra, T.dt + T.dt_tra) : pt(T.dt_sale, T.dt)}</td>
          {!onl && <td />}<td />
          {chiTiet && (<>
            {!onl && <td className="g">{tien(T.dt_sale)}</td>}
            <td className="g">{fmt(T.BH)}</td><td className="g">{fmt(T.NV)}</td><td className="g qt-mo">{fmt(T.PK)}</td>
            <td className="g">{fmt(T.so_don)}</td><td className="g">{T.so_don ? tien(T.dt / T.so_don) : '—'}</td>
            {!onl && <td className="g">{pt(T.dt_tra, T.dt + T.dt_tra)}</td>}<td className="g">{fmt(T.sl_dg)}</td>
          </>)}</tr></tfoot>
      </table>
    </div>
    <p className="qt-keo">Kéo ngang bảng để xem các cột bên phải — cột tên luôn giữ nguyên.</p>
  </>);
}

/* ===== Bảng theo khu vực: bấm một khu vực để xem danh sách đơn vị của khu vực đó ===== */
function BangKv({ c, ds, tenDv, chonKv }) {
  const kv = useMemo(() => theoKv(ds, c.n), [ds, c.n]);
  const [rows, th] = useSap(kv, { k: 'tb', d: -1 });
  const maxTb = Math.max(0, ...kv.map((x) => x.tb));
  const T = kv.reduce((o, x) => ({ so: o.so + x.so, co_ban: o.co_ban + x.co_ban, dt: o.dt + x.dt, dt0: o.dt0 + x.dt0, sl: o.sl + x.sl, dt_sale: o.dt_sale + x.dt_sale }),
    { so: 0, co_ban: 0, dt: 0, dt0: 0, sl: 0, dt_sale: 0 });
  if (!kv.length) return <Trong chu="Không có số bán trong kỳ" />;
  return (
    <div className="qt-bang-khung">
      <table className="odn-bang sch-bang qt-bang">
        <thead><tr><th className="qt-stt">#</th>{th('kv', 'Khu vực', 'qt-ten')}{th('tb', 'TB / ngày', 'g qt-noi')}{th('lech', 'So kỳ trước', 'g')}{th('dt', 'Doanh thu', 'g')}
          {th('tb_dv', `TB 1 ${tenDv} / ngày`, 'g')}{th('so', `Số ${tenDv}`, 'g')}{th('tb_sl', 'SL / ngày', 'g')}{th('ty_sale', '% sale', 'g')}</tr></thead>
        <tbody>{rows.map((x, i) => (
          <tr key={x.kv} onClick={() => chonKv(x.kv)} title={`Xem các ${tenDv} của ${x.kv}`}>
            <td className="qt-stt">{i + 1}</td>
            <td className="qt-ten"><b>{x.kv}</b></td>
            <td className="g qt-noi"><b>{tien(x.tb)}</b><Thanh v={x.tb} max={maxTb} /></td>
            <td className="g"><Lech moi={x.dt} cu={x.dt0} /></td><td className="g">{tien(x.dt)}</td>
            <td className="g">{x.tb_dv ? tien(x.tb_dv) : '—'}</td>
            <td className="g">{x.co_ban === x.so ? fmt(x.so) : `${fmt(x.co_ban)} / ${fmt(x.so)}`}</td>
            <td className="g">{tbN(x.sl, c.n)}</td><td className="g">{x.dt_sale ? pt(x.dt_sale, x.dt) : '—'}</td>
          </tr>))}</tbody>
        <tfoot><tr><td className="qt-stt" /><td className="qt-ten"><b>Tổng {kv.length} khu vực</b></td>
          <td className="g qt-noi"><b>{tbTien(T.dt, c.n)}</b></td><td className="g"><Lech moi={T.dt} cu={T.dt0} /></td><td className="g"><b>{tien(T.dt)}</b></td>
          <td className="g">{T.co_ban ? tien(T.dt / T.co_ban / c.n) : '—'}</td><td className="g">{fmt(T.so)}</td>
          <td className="g">{tbN(T.sl, c.n)}</td><td className="g">{pt(T.dt_sale, T.dt)}</td></tr></tfoot>
      </table>
    </div>
  );
}

function TimDv({ q, setQ, ds, them }) {
  return (
    <div className="odn-loc qt-loc-phu">
      <label className="odn-tim"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm tên, mã hoặc khu vực…" /></label>
      {them}
      <span className="odn-phu">{fmt(ds.length)} dòng</span>
    </div>
  );
}
const loc = (ds, q) => { const k = q.trim().toLowerCase(); return k ? ds.filter((x) => `${x.ten} ${x.dv} ${x.kv}`.toLowerCase().includes(k)) : ds; };
const Seg = ({ ds, gt, dat }) => (
  <div className="tss-seg">{ds.map(([k, ten]) => <button key={k} className={gt === k ? 'on' : ''} onClick={() => dat(k)}>{ten}</button>)}</div>
);

/* ===================== CỬA HÀNG ===================== */
export function CuaHang({ c }) {
  const [loai, setLoai] = useState('tat');
  const [xem, setXem] = useState('ds');
  const [q, setQ] = useState('');
  const all = useMemo(() => theoDv(c, 'CH'), [c]);
  const theoLoai = useMemo(() => all.filter((x) => (loai === 'tat' ? true : loai === 'db' ? laDb(x.dv) : !laDb(x.dv))), [all, loai]);
  const ds = useMemo(() => loc(theoLoai, q), [theoLoai, q]);
  const t = (f) => all.filter(f).reduce((o, x) => ({ dt: o.dt + x.dt, dt0: o.dt0 + x.dt0, chinh: o.chinh + x.dt_chinh, sale: o.sale + x.dt_sale, sl: o.sl + x.sl,
    sl_sale: o.sl_sale + x.sl_sale, so: o.so + 1, ban: o.ban + (x.dt > 0 ? 1 : 0) }), { dt: 0, dt0: 0, chinh: 0, sale: 0, sl: 0, sl_sale: 0, so: 0, ban: 0 });
  const ch = t((x) => !laDb(x.dv)), db = t((x) => laDb(x.dv)), ca = t(() => true);
  return (<>
    <div className="qt-tom">
      {[['Cửa hàng (CH)', ch], ['Điểm bán (DB)', db]].map(([ten, x]) => (
        <TheSo key={ten} ten={`${ten} · ${x.so} đơn vị`} so={tbTien(x.dt, c.n)} donVi="/ ngày" tong={`Tổng ${tien(x.dt)}`} moi={x.dt} cu={x.dt0}
          phu={`Bán chính ${tien(x.chinh)} · sale tại CH ${tien(x.sale)} (${pt(x.sale, x.dt)})`} />))}
      <TheSo ten="TB một cửa hàng / ngày" so={ca.ban ? tien(ca.dt / ca.ban / c.n) : '—'} tong={`${ca.ban} / ${ca.so} đơn vị có bán`}
        phu={ca.ban ? `${tbN(ca.sl / ca.ban, c.n)} cái / đơn vị / ngày` : ''} />
    </div>
    <TimDv q={q} setQ={setQ} ds={ds} them={(<>
      <Seg ds={[['tat', 'Tất cả'], ['ch', 'Cửa hàng'], ['db', 'Điểm bán']]} gt={loai} dat={setLoai} />
      <Seg ds={[['ds', 'Từng cửa hàng'], ['kv', 'Theo khu vực']]} gt={xem} dat={setXem} />
    </>)} />
    {xem === 'kv'
      ? <BangKv c={c} ds={ds} tenDv="cửa hàng" chonKv={(k) => { setQ(k); setXem('ds'); }} />
      : <BangDv c={c} khoi="CH" ds={ds} tenCot="Cửa hàng" />}
    <p className="sch-ghi">Doanh thu không gồm phụ kiện. Bán sale tại cửa hàng = mã hàng sale, dòng có giá sale, hoặc mã trong chiến dịch Sale cửa hàng từ ngày cửa hàng bắt đầu. Dưới giá = bán dưới 70% giá niêm yết mà không phải hàng sale.{xem === 'kv' ? ' Bấm vào một khu vực để xem từng cửa hàng.' : ''}</p>
  </>);
}

/* ===================== ĐỘI SALE ===================== */
export function DoiSale({ c }) {
  const [q, setQ] = useState('');
  const [xem, setXem] = useState('ds');
  const all = useMemo(() => theoDv(c, 'DOI'), [c]);
  const ds = useMemo(() => loc(all, q), [all, q]);
  const ban = all.filter((x) => x.sl > 0);
  const tdt = all.reduce((s, x) => s + x.dt, 0), tdt0 = all.reduce((s, x) => s + x.dt0, 0);
  const top = [...ban].sort((a, b) => b.dt - a.dt)[0];
  return (<>
    <div className="qt-tom">
      <TheSo ten="Đội sale · toàn bộ" so={tbTien(tdt, c.n)} donVi="/ ngày" tong={`Tổng ${tien(tdt)}`} moi={tdt} cu={tdt0} />
      <TheSo ten="TB một đội / ngày" so={ban.length ? tien(tdt / ban.length / c.n) : '—'} tong={`${ban.length} / ${all.length} đội có bán`}
        phu={ban.length ? `${tbN(ban.reduce((s, x) => s + x.sl, 0) / ban.length, c.n)} cái / đội / ngày · mỗi đội tính như một cửa hàng` : ''} />
      <TheSo ten="Đội dẫn đầu" so={top ? tbTien(top.dt, c.n) : '—'} donVi={top ? '/ ngày' : ''} tong={top ? top.ten : ''} phu={top ? `Tổng ${tien(top.dt)} · ${fmt(top.sl)} cái` : ''} />
    </div>
    <TimDv q={q} setQ={setQ} ds={ds} them={<Seg ds={[['ds', 'Từng đội'], ['kv', 'Theo khu vực']]} gt={xem} dat={setXem} />} />
    {xem === 'kv'
      ? <BangKv c={c} ds={ds} tenDv="đội" chonKv={(k) => { setQ(k); setXem('ds'); }} />
      : <BangDv c={c} khoi="DOI" ds={ds} tenCot="Đội sale" />}
  </>);
}

/* ===================== ONLINE ===================== */
export function Online({ c }) {
  const all = useMemo(() => theoDv(c, 'ONL'), [c]);
  const nhom = useMemo(() => {
    const m = new Map();
    for (const x of all) { const o = m.get(x.kv) || { kv: x.kv, dt: 0, sl: 0, dt0: 0, so_don: 0, dt_tra: 0 }; o.dt += x.dt; o.sl += x.sl; o.dt0 += x.dt0; o.so_don += x.so_don; o.dt_tra += x.dt_tra; m.set(x.kv, o); }
    return [...m.values()].sort((a, b) => b.dt - a.dt);
  }, [all]);
  const tong = all.reduce((s, x) => s + x.dt, 0), tong0 = all.reduce((s, x) => s + x.dt0, 0);
  return (<>
    <div className="qt-tom">
      <TheSo ten="Online · toàn bộ" mau={KHOI.ONL.mau} so={tbTien(tong, c.n)} donVi="/ ngày" tong={`Tổng ${tien(tong)}`} moi={tong} cu={tong0} />
      {nhom.map((g) => (
        <TheSo key={g.kv} ten={g.kv} so={tbTien(g.dt, c.n)} donVi="/ ngày" tong={`Tổng ${tien(g.dt)}`} moi={g.dt} cu={g.dt0}
          phu={`${pt(g.dt, tong)} online · ${fmt(g.so_don)} đơn · huỷ / hoàn ${pt(g.dt_tra, g.dt + g.dt_tra)}`} />))}
    </div>
    <BangDv c={c} khoi="ONL" ds={all} tenCot="Kênh" />
    <p className="sch-ghi">Doanh thu = giá trị đơn chưa huỷ / hoàn / thất bại, không gồm phụ kiện. Cột Huỷ / hoàn = giá trị đơn huỷ, hoàn, thất bại trên tổng giá trị đơn của kênh.</p>
  </>);
}

/* ===================== NGÀNH HÀNG ===================== */
export function NganhHang({ c }) {
  const ds = useMemo(() => theoNganh(c).map((r) => ({ ...r, tb: r.dt / c.n })), [c]);
  const [rows, th] = useSap(ds, { k: 'dt', d: -1 });
  const maxTb = Math.max(0, ...ds.filter((r) => r.nganh !== 'PK').map((r) => r.tb));
  return (
    <Khung tieu="Theo ngành hàng" phu="TB / ngày · tổng kỳ · chia theo khối">
      <div className="qt-bang-khung">
        <table className="odn-bang sch-bang qt-bang">
          <thead><tr>{th('ten', 'Ngành', 'qt-ten')}{th('tb', 'TB / ngày', 'g qt-noi')}{th('dt', 'Doanh thu', 'g')}{th('dt0', 'So kỳ trước', 'g')}
            {th('sl', 'Số lượng', 'g')}<th className="g">SL / ngày</th>{th('gia', 'Giá bình quân', 'g')}{th('dt_sale', '% sale', 'g')}
            {['CH', 'ONL', 'DOI'].map((k) => <th key={k} className="g">{KHOI[k].ten} / ngày</th>)}</tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.nganh} className={'khong-bam' + (r.nganh === 'PK' ? ' qt-mo' : '')}>
              <td className="qt-ten"><Cham mau={MAU_NGANH[r.nganh]} /><b>{r.ten}</b>{r.nganh === 'PK' && <span className="odn-chip xam qt-ngung">riêng</span>}</td>
              <td className="g qt-noi"><b>{tien(r.tb)}</b>{r.nganh !== 'PK' && <Thanh v={r.tb} max={maxTb} />}</td>
              <td className="g">{tien(r.dt)}</td><td className="g"><Lech moi={r.dt} cu={r.dt0} /></td>
              <td className="g">{fmt(r.sl)}</td><td className="g">{tbN(r.sl, c.n)}</td><td className="g">{r.gia ? tien(r.gia) : '—'}</td>
              <td className="g">{pt(r.dt_sale, r.dt)}</td>
              {['CH', 'ONL', 'DOI'].map((k) => <td key={k} className="g">{r[k + '_sl'] ? <><b>{tbTien(r[k + '_dt'], c.n)}</b><small className="qt-phu">{fmt(r[k + '_sl'])} cái</small></> : '—'}</td>)}
            </tr>))}</tbody>
        </table>
      </div>
      <p className="sch-ghi">Phụ kiện tính riêng, không cộng vào tổng toàn công ty.</p>
    </Khung>
  );
}

/* ===================== KIỂM SOÁT ===================== */
const MUC = { do: ['Cần xử lý ngay', 'do'], vang: ['Cần xem', 'vang'], xanh: ['Lưu ý', 'ok'] };
export function KiemSoat({ c }) {
  const ds = useMemo(() => canhBao(c), [c]);
  const [mo, setMo] = useState(null);
  const dl = c.du_lieu || {};
  return (<>
    <div className="qt-tom">
      {[['CH', 'Bán cửa hàng'], ['DOI', 'Bán đội sale'], ['ONL', 'Đơn online']].map(([k, ten]) => (
        <TheSo key={k} ten={`${ten} · số mới nhất`} so={ngayVN(dl[k])}
          tong={`Tổng hợp lúc ${dl.lam_moi?.[k] ? new Date(dl.lam_moi[k]).toLocaleTimeString('vi', { hour: '2-digit', minute: '2-digit' }) : '—'}`}
          phu={`Có số từ ${ngayVN(dl.bat_dau?.[k])}`} />))}
    </div>
    {!ds.length ? <Trong chu="Không phát hiện điểm bất thường trong kỳ" /> : (
      <div className="qt-cb">
        {ds.map((x, i) => (
          <div key={i} className={'qt-cb-dong ' + x.muc}>
            <button className="qt-cb-dau" onClick={() => setMo(mo === i ? null : i)} disabled={!x.ds?.length}>
              <span className={'odn-chip ' + MUC[x.muc][1]}>{MUC[x.muc][0]}</span>
              <small>{x.nhom}</small><b>{x.tieu}</b>{x.ds?.length ? <em>{mo === i ? 'Ẩn' : `Xem ${x.ds.length}`}</em> : null}
            </button>
            <p>{x.chi}</p>
            {mo === i && <ol>{x.ds.map((d, j) => <li key={j}>{d}</li>)}</ol>}
          </div>))}
      </div>)}
  </>);
}
