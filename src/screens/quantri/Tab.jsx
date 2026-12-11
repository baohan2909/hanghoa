// NEW - 3.187.0: QUẢN TRỊ — các thẻ số liệu. Mọi bảng: bấm tiêu đề để sắp xếp, có dòng Tổng, kèm TB / NGÀY, cột # cố định.
import { useMemo, useState } from 'react';
import { useSap, Lech } from '../../lib/bao-cao/thanhPhan.jsx';
import {
  fmt, tien, tbN, tbTien, ngayVN, ngayNgan, n0, pt, NGANH, NGANH_DS, MAU_NGANH, KENH_BAN, KHOI, kenhMau,
  tongKenh, theoNgay, maTran, theoDv, theoNganh, thangNay, canhBao, diemChinh, laDb,
} from './chung.js';

export const Trong = ({ chu }) => <div className="odn-trong">{chu}</div>;
const Khung = ({ tieu, phu, them, children }) => (
  <section className="sch-khung">
    <div className="sch-khung-dau"><b>{tieu}</b>{phu && <span>{phu}</span>}{them}</div>
    {children}
  </section>
);
const Cham = ({ mau }) => <i className="qt-cham" style={{ background: mau }} />;
const ptPhan = (v) => (v == null ? '—' : Math.round(v * 100) + '%');

// Biểu đồ cột chồng theo ngày (nhiều phần), có đường TB / ngày
export function BieuDoChong({ ds, phan, cao = 200 }) {
  const n = ds.length;
  if (!n) return <Trong chu="Chưa có số bán" />;
  const max = Math.max(1, ...ds.map((r) => n0(r.dt)));
  const tb = ds.reduce((s, r) => s + n0(r.dt), 0) / n;
  const buoc = n > 40 ? 7 : n > 20 ? 3 : 1;
  return (
    <div className="sch-bd">
      <div className="sch-bd-vung" style={{ height: cao }}>
        <div className="sch-bd-tb" style={{ bottom: (tb / max) * (cao - 18) }}><span>TB {tien(tb)} / ngày</span></div>
        {ds.map((r, i) => (
          <div key={r.ngay} className="sch-bd-cot" title={[ngayVN(r.ngay), `Tổng ${fmt(r.dt)} · ${fmt(r.sl)} cái`, ...phan.map((p) => `${p.ngan}: ${fmt(r[p.k])}`)].join('\n')}>
            <div className="sch-bd-chong">
              {phan.map((p) => <i key={p.k} style={{ height: Math.max(0, (n0(r[p.k]) / max) * (cao - 18)), background: p.mau }} />)}
            </div>
            <small className={i % buoc === 0 || i === n - 1 ? '' : 'an'}>{ngayNgan(r.ngay)}</small>
          </div>
        ))}
      </div>
      <div className="sch-bd-chu">
        {phan.map((p) => <span key={p.k}><i style={{ background: p.mau }} />{p.ngan}</span>)}
        <span><i className="gach" />Trung bình / ngày</span>
      </div>
    </div>
  );
}

/* ===================== TỔNG QUAN ===================== */
export function TongQuan({ c, chonThe }) {
  const { ds, tong, pk } = useMemo(() => tongKenh(c), [c]);
  const ngay = useMemo(() => theoNgay(c), [c]);
  const mt = useMemo(() => maTran(c), [c]);
  const th = useMemo(() => thangNay(c), [c]);
  const cb = useMemo(() => canhBao(c), [c]);
  const nDo = cb.filter((x) => x.muc === 'do').length, nVang = cb.filter((x) => x.muc === 'vang').length;
  return (<>
    <div className="qt-kenh">
      {ds.map((k) => (
        <div key={k.k} className="qt-kenh-the" style={{ borderTopColor: k.mau }}>
          <span>{k.ten}</span>
          <b>{tien(k.x.dt)}</b>
          <em>TB {tbTien(k.x.dt, c.n)} / ngày <Lech moi={k.x.dt} cu={k.x0.dt} /></em>
          <em>{fmt(k.x.sl)} cái · TB {tbN(k.x.sl, c.n)} / ngày</em>
          <div className="qt-ty"><i style={{ width: (tong.dt ? (k.x.dt / tong.dt) * 100 : 0) + '%', background: k.mau }} /></div>
          <small>{pt(k.x.dt, tong.dt)} doanh thu toàn công ty</small>
        </div>
      ))}
    </div>

    <div className="qt-hai">
      <section className="sch-diem">
        <b>Điểm chính</b>
        <ul>{diemChinh(c).map((x, i) => <li key={i}>{x}</li>)}</ul>
        <button className="tts-link" onClick={() => chonThe('ks')}>
          Kiểm soát: {nDo ? `${nDo} cần xử lý ngay` : 'không có điểm đỏ'}{nVang ? ` · ${nVang} cần xem` : ''} →</button>
      </section>
      <Khung tieu={`Tháng ${String(th.tu || '').slice(5, 7)}/${String(th.tu || '').slice(0, 4)}`} phu={`${th.qua}/${th.tong} ngày · không gồm phụ kiện`}>
        <table className="odn-bang sch-bang qt-thang">
          <thead><tr><th>Khối</th><th className="g">Đã đạt</th><th className="g">Mục tiêu</th><th className="g">Đạt</th><th className="g">Dự báo cuối tháng</th></tr></thead>
          <tbody>{th.dong.map((x) => (
            <tr key={x.khoi} className={'khong-bam' + (x.khoi === 'TONG' ? ' qt-dam' : '')}>
              <td>{x.ten}</td><td className="g"><b>{tien(x.dt)}</b><small className="sch-phu">{fmt(x.sl)} cái</small></td>
              <td className="g">{x.muc?.dt ? tien(x.muc.dt) : '—'}</td>
              <td className="g">{x.dat == null ? '—' : <span className={'odn-chip ' + (x.datDu >= 1 ? 'ok' : x.datDu >= 0.9 ? 'vang' : 'do')}>{ptPhan(x.dat)}</span>}</td>
              <td className="g">{tien(x.du)}{x.datDu != null && <small className="sch-phu">{ptPhan(x.datDu)} mục tiêu</small>}</td>
            </tr>))}</tbody>
        </table>
      </Khung>
    </div>

    <Khung tieu="Doanh thu theo ngày" phu={`${ngayVN(c.tu)} – ${ngayVN(c.den)} · ${c.n} ngày · không gồm phụ kiện`}>
      <BieuDoChong ds={ngay} phan={KENH_BAN} />
    </Khung>

    <Khung tieu="Kênh bán × ngành hàng" phu="doanh thu · số lượng">
      <div className="odn-bang-khung">
        <table className="odn-bang sch-bang">
          <thead><tr><th>Kênh bán</th>{NGANH_DS.map((g) => <th key={g} className="g">{NGANH[g]}</th>)}<th className="g">Cộng (không PK)</th></tr></thead>
          <tbody>{mt.map((r) => {
            const t = { dt: r.BH.dt + r.NV.dt + r['?'].dt, sl: r.BH.sl + r.NV.sl + r['?'].sl };
            return (
              <tr key={r.k} className="khong-bam"><td><Cham mau={r.mau} /><b>{r.ten}</b></td>
                {NGANH_DS.map((g) => <td key={g} className={'g' + (g === 'PK' ? ' qt-mo' : '')}>{r[g].sl ? <>{tien(r[g].dt)}<small className="sch-phu">{fmt(r[g].sl)} cái</small></> : '—'}</td>)}
                <td className="g"><b>{tien(t.dt)}</b><small className="sch-phu">{fmt(t.sl)} cái</small></td></tr>);
          })}</tbody>
          <tfoot><tr><td><b>Toàn công ty</b></td>
            {NGANH_DS.map((g) => { const t = mt.reduce((o, r) => ({ dt: o.dt + r[g].dt, sl: o.sl + r[g].sl }), { dt: 0, sl: 0 });
              return <td key={g} className={'g' + (g === 'PK' ? ' qt-mo' : '')}><b>{tien(t.dt)}</b><small className="sch-phu">{fmt(t.sl)} cái</small></td>; })}
            <td className="g"><b>{tien(tong.dt)}</b><small className="sch-phu">{fmt(tong.sl)} cái</small></td></tr></tfoot>
        </table>
      </div>
      <p className="sch-ghi">Phụ kiện ({fmt(pk.sl)} cái, {tien(pk.dt)}) để riêng, không cộng vào tổng toàn công ty. Online tính đơn chưa huỷ / hoàn / thất bại.</p>
    </Khung>
  </>);
}

/* ===================== BẢNG ĐƠN VỊ (Cửa hàng · Đội sale · Online) ===================== */
function BangDv({ c, khoi, ds, tenCot }) {
  const [rows, th] = useSap(ds, { k: 'dt', d: -1 });
  const T = ds.reduce((o, x) => {
    for (const k of ['dt', 'sl', 'dt0', 'dt_chinh', 'dt_sale', 'BH', 'NV', 'PK', 'so_don', 'don_huy', 'sl_tra', 'dt_tra', 'sl_dg', 'dt_ch']) o[k] += n0(x[k]);
    return o;
  }, { dt: 0, sl: 0, dt0: 0, dt_chinh: 0, dt_sale: 0, BH: 0, NV: 0, PK: 0, so_don: 0, don_huy: 0, sl_tra: 0, dt_tra: 0, sl_dg: 0, dt_ch: 0 });
  if (!ds.length) return <Trong chu="Không có số bán trong kỳ" />;
  const onl = khoi === 'ONL';
  return (
    <div className="odn-bang-khung">
      <table className="odn-bang sch-bang qt-bang">
        <thead><tr><th className="qt-stt">#</th>{th('ten', tenCot)}{th('kv', onl ? 'Nhóm' : 'Khu vực')}
          {th('dt', 'Doanh thu', 'g')}{th('tb', 'TB / ngày', 'g')}{th('lech', 'So kỳ trước', 'g')}
          {th('sl', 'Số lượng', 'g')}{th('tb_sl', 'SL / ngày', 'g')}
          {!onl && th('dt_sale', 'DT sale', 'g')}{!onl && th('ty_sale', '% sale', 'g')}
          {th('BH', 'Nón BH', 'g')}{th('NV', 'Nón vải', 'g')}{th('PK', 'Phụ kiện', 'g')}
          {th('so_don', 'Đơn', 'g')}{th('gtd', 'TB / đơn', 'g')}
          {th('ty_tra', onl ? 'Huỷ / hoàn' : 'Trả hàng', 'g')}{th('sl_dg', 'Dưới giá', 'g')}
          {!onl && th('cuoi', 'Bán cuối', 'g')}</tr></thead>
        <tbody>{rows.map((x, i) => (
          <tr key={x.dv} className={'khong-bam' + (x.dt === 0 ? ' qt-mo' : '')}>
            <td className="qt-stt">{i + 1}</td>
            <td>{onl && <Cham mau={kenhMau(x.dv)} />}<b>{x.ten}</b>{!onl && <small className="sch-phu">{x.dv}{x.hd ? '' : ' · ngưng hoạt động'}</small>}</td>
            <td>{x.kv || '—'}</td>
            <td className="g"><b>{tien(x.dt)}</b></td><td className="g">{tien(x.tb)}</td>
            <td className="g"><Lech moi={x.dt} cu={x.dt0} /></td>
            <td className="g">{fmt(x.sl)}</td><td className="g">{tbN(x.sl, c.n)}</td>
            {!onl && <td className="g">{x.dt_sale ? tien(x.dt_sale) : '—'}</td>}
            {!onl && <td className="g">{x.dt_sale ? pt(x.dt_sale, x.dt) : '—'}</td>}
            <td className="g">{fmt(x.BH)}</td><td className="g">{fmt(x.NV)}</td><td className="g qt-mo">{fmt(x.PK)}</td>
            <td className="g">{fmt(x.so_don)}{onl && x.don_huy ? <small className="sch-phu">{fmt(x.don_huy)} huỷ / hoàn</small> : null}</td>
            <td className="g">{x.gtd ? tien(x.gtd) : '—'}</td>
            <td className="g">{x.dt_tra ? <span className={x.ty_tra >= (onl ? 0.15 : 0.05) ? 'qt-nong' : ''}>{pt(x.dt_tra, x.dt + x.dt_tra)}<small className="sch-phu">{fmt(x.sl_tra)} cái</small></span> : '—'}</td>
            <td className="g">{x.sl_dg ? <span className="qt-nong">{fmt(x.sl_dg)}<small className="sch-phu">chênh {tien(x.dt_ch)}</small></span> : '—'}</td>
            {!onl && <td className="g">{x.cuoi ? ngayVN(x.cuoi) : '—'}</td>}
          </tr>))}</tbody>
        <tfoot><tr><td className="qt-stt" /><td colSpan={2}><b>Tổng {ds.length} {tenCot.toLowerCase()}</b></td>
          <td className="g"><b>{tien(T.dt)}</b></td><td className="g">{tbTien(T.dt, c.n)}</td><td className="g"><Lech moi={T.dt} cu={T.dt0} /></td>
          <td className="g"><b>{fmt(T.sl)}</b></td><td className="g">{tbN(T.sl, c.n)}</td>
          {!onl && <td className="g">{tien(T.dt_sale)}</td>}{!onl && <td className="g">{pt(T.dt_sale, T.dt)}</td>}
          <td className="g">{fmt(T.BH)}</td><td className="g">{fmt(T.NV)}</td><td className="g qt-mo">{fmt(T.PK)}</td>
          <td className="g">{fmt(T.so_don)}</td><td className="g">{T.so_don ? tien(T.dt / T.so_don) : '—'}</td>
          <td className="g">{pt(T.dt_tra, T.dt + T.dt_tra)}</td><td className="g">{fmt(T.sl_dg)}</td>{!onl && <td />}</tr></tfoot>
      </table>
    </div>
  );
}

function TimDv({ q, setQ, ds, them }) {
  return (
    <div className="odn-loc qt-loc-phu">
      <label className="odn-tim"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm tên / mã…" /></label>
      {them}
      <span className="odn-phu">{fmt(ds.length)} dòng</span>
    </div>
  );
}
const loc = (ds, q) => { const k = q.trim().toLowerCase(); return k ? ds.filter((x) => `${x.ten} ${x.dv} ${x.kv}`.toLowerCase().includes(k)) : ds; };

/* ===================== CỬA HÀNG ===================== */
export function CuaHang({ c }) {
  const [loai, setLoai] = useState('tat');
  const [q, setQ] = useState('');
  const all = useMemo(() => theoDv(c, 'CH'), [c]);
  const ds = useMemo(() => loc(all.filter((x) => (loai === 'tat' ? true : loai === 'db' ? laDb(x.dv) : !laDb(x.dv))), q), [all, loai, q]);
  const t = (f) => all.filter(f).reduce((o, x) => ({ dt: o.dt + x.dt, chinh: o.chinh + x.dt_chinh, sale: o.sale + x.dt_sale, sl: o.sl + x.sl, sl_sale: o.sl_sale + x.sl_sale, so: o.so + 1 }), { dt: 0, chinh: 0, sale: 0, sl: 0, sl_sale: 0, so: 0 });
  const ch = t((x) => !laDb(x.dv)), db = t((x) => laDb(x.dv));
  return (<>
    <div className="qt-tom">
      {[['Cửa hàng (CH)', ch], ['Điểm bán (DB)', db]].map(([ten, x]) => (
        <div key={ten} className="qt-tom-the">
          <span>{ten} · {x.so} đơn vị</span><b>{tien(x.dt)}</b>
          <em>TB {tbTien(x.dt, c.n)} / ngày · {fmt(x.sl)} cái</em>
          <em>Bán chính {tien(x.chinh)} · Sale tại CH {tien(x.sale)} ({pt(x.sale, x.dt)}, {fmt(x.sl_sale)} cái)</em>
        </div>))}
    </div>
    <TimDv q={q} setQ={setQ} ds={ds} them={(
      <div className="tss-seg">{[['tat', 'Tất cả'], ['ch', 'Cửa hàng'], ['db', 'Điểm bán']].map(([k, ten]) =>
        <button key={k} className={loai === k ? 'on' : ''} onClick={() => setLoai(k)}>{ten}</button>)}</div>)} />
    <BangDv c={c} khoi="CH" ds={ds} tenCot="Cửa hàng" />
    <p className="sch-ghi">Doanh thu không gồm phụ kiện. Bán sale tại cửa hàng = mã hàng sale, dòng có giá sale, hoặc mã trong chiến dịch Sale cửa hàng từ ngày cửa hàng bắt đầu. Dưới giá = bán dưới 70% giá niêm yết mà không phải hàng sale.</p>
  </>);
}

/* ===================== ĐỘI SALE ===================== */
export function DoiSale({ c }) {
  const [q, setQ] = useState('');
  const all = useMemo(() => theoDv(c, 'DOI'), [c]);
  const ds = useMemo(() => loc(all, q), [all, q]);
  const ban = all.filter((x) => x.sl > 0);
  const top = ban[0];
  return (<>
    <div className="qt-tom">
      <div className="qt-tom-the"><span>Đội có bán trong kỳ</span><b>{ban.length} / {all.length}</b><em>mỗi đội tính như một cửa hàng</em></div>
      <div className="qt-tom-the"><span>TB một đội / ngày</span><b>{ban.length ? tien(ban.reduce((s, x) => s + x.dt, 0) / ban.length / c.n) : '—'}</b>
        <em>{ban.length ? `${tbN(ban.reduce((s, x) => s + x.sl, 0) / ban.length, c.n)} cái / đội / ngày` : ''}</em></div>
      <div className="qt-tom-the"><span>Đội dẫn đầu</span><b>{top ? top.ten : '—'}</b><em>{top ? `${tien(top.dt)} · ${fmt(top.sl)} cái` : ''}</em></div>
    </div>
    <TimDv q={q} setQ={setQ} ds={ds} />
    <BangDv c={c} khoi="DOI" ds={ds} tenCot="Đội sale" />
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
  const tong = all.reduce((s, x) => s + x.dt, 0);
  return (<>
    <div className="qt-tom">
      {nhom.map((g) => (
        <div key={g.kv} className="qt-tom-the"><span>{g.kv}</span><b>{tien(g.dt)}</b>
          <em>TB {tbTien(g.dt, c.n)} / ngày <Lech moi={g.dt} cu={g.dt0} /></em>
          <em>{pt(g.dt, tong)} online · {fmt(g.so_don)} đơn · huỷ / hoàn {pt(g.dt_tra, g.dt + g.dt_tra)}</em></div>))}
    </div>
    <BangDv c={c} khoi="ONL" ds={all} tenCot="Kênh" />
    <p className="sch-ghi">Doanh thu = giá trị đơn chưa huỷ / hoàn / thất bại, không gồm phụ kiện. Cột Huỷ / hoàn = giá trị đơn huỷ, hoàn, thất bại trên tổng giá trị đơn của kênh.</p>
  </>);
}

/* ===================== NGÀNH HÀNG ===================== */
export function NganhHang({ c }) {
  const ds = useMemo(() => theoNganh(c), [c]);
  const [rows, th] = useSap(ds, { k: 'dt', d: -1 });
  return (
    <Khung tieu="Theo ngành hàng" phu="doanh thu và số lượng từng khối">
      <div className="odn-bang-khung">
        <table className="odn-bang sch-bang qt-bang">
          <thead><tr>{th('ten', 'Ngành')}{th('dt', 'Doanh thu', 'g')}<th className="g">TB / ngày</th>{th('dt0', 'So kỳ trước', 'g')}
            {th('sl', 'Số lượng', 'g')}<th className="g">SL / ngày</th>{th('gia', 'Giá bình quân', 'g')}{th('dt_sale', '% sale', 'g')}
            {['CH', 'ONL', 'DOI'].map((k) => <th key={k} className="g">{KHOI[k].ten}</th>)}</tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.nganh} className={'khong-bam' + (r.nganh === 'PK' ? ' qt-mo' : '')}>
              <td><Cham mau={MAU_NGANH[r.nganh]} /><b>{r.ten}</b>{r.nganh === 'PK' && <small className="sch-phu">tính riêng, không vào tổng</small>}</td>
              <td className="g"><b>{tien(r.dt)}</b></td><td className="g">{tbTien(r.dt, c.n)}</td><td className="g"><Lech moi={r.dt} cu={r.dt0} /></td>
              <td className="g"><b>{fmt(r.sl)}</b></td><td className="g">{tbN(r.sl, c.n)}</td><td className="g">{r.gia ? tien(r.gia) : '—'}</td>
              <td className="g">{pt(r.dt_sale, r.dt)}</td>
              {['CH', 'ONL', 'DOI'].map((k) => <td key={k} className="g">{r[k + '_sl'] ? <>{tien(r[k + '_dt'])}<small className="sch-phu">{fmt(r[k + '_sl'])} cái</small></> : '—'}</td>)}
            </tr>))}</tbody>
        </table>
      </div>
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
        <div key={k} className="qt-tom-the"><span>{ten}</span><b>{ngayVN(dl[k])}</b>
          <em>dữ liệu từ {ngayVN(dl.bat_dau?.[k])} · tổng hợp lúc {dl.lam_moi?.[k] ? new Date(dl.lam_moi[k]).toLocaleTimeString('vi', { hour: '2-digit', minute: '2-digit' }) : '—'}</em></div>))}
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
