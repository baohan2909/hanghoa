// ============================================================================
// NEW - 3.179.0: BÁO CÁO HÀNG HÓA › TỒN KHO (fn_bc_ton)
//   Tồn hiện tại + đang về · giá trị theo giá niêm yết · theo đơn vị / ngành / nhóm hàng / mức giá / size / mã
//   · diễn biến tồn (ảnh chụp tồn mỗi ngày, lấy ở lần mở báo cáo tồn đầu tiên trong ngày)
//   Đội sale: cơ cấu tồn theo GIÁ BÁN của đội (giá sale bán nhiều nhất 60 ngày) — so được với cơ cấu bán.
// ============================================================================
import { ChonNhom, nhomN3 } from '../bcdt/LocHang.jsx';
import { useMemo, useState } from 'react';
import { IcSearch } from '../../lib/icons.jsx';
import { useSap, useHienDan, AnhSp } from '../../lib/bao-cao/thanhPhan.jsx';
import { BieuDoDuong } from '../../lib/bao-cao/bieuDo.jsx';
import {
  fmt, tien, NG_TEN, NG_MAU, CAP_TEN, giaTxt, KHOANG, khoangCua, nenGopKhoang, mauGia, mauDv, ddmm, ngayVN, ptTxt, SizeThanh, thuSize, mauSize,
  TheSo, Khung, ThanhCoCau, DongThanh,
} from './chung.jsx';

export function docSpTon(d) {
  const spm = d.spm || {};
  return (d.sp || []).map((r) => { const m = spm[r[0]] || []; return { k: r[0], ton: +r[1] || 0, ve: +r[2] || 0, gt: +r[3] || 0, so_dv: +r[4] || 0, gny: +r[5] || 0, g: r[6], spz: r[7], ng: r[8], h: m[0], n3: m[2], ten: m[3] }; });
}
export function docDvTon(d) {
  return (d.dv || []).map((r) => ({ k: r[0], ten: r[1], ton: +r[2] || 0, ve: +r[3] || 0, gt: +r[4] || 0, so_ma: +r[5] || 0, top: r[6], top_s: +r[7] || 0, so_kho: +r[8] || 0 }));
}

export default function Ton({ d, cap, chonPv, moSp }) {
  const k = d.k || {};
  const P = d.pv || {};
  const sp = useMemo(() => docSpTon(d), [d]);
  const dv = useMemo(() => docDvTon(d), [d]);
  const ls = (d.ls || []).map((r) => ({ n: r[0], sl: +r[1], gt: +r[2] }));
  // độ tập trung: bao nhiêu % mã giữ 80% tồn
  const tap = useMemo(() => {
    const a = [...sp].sort((x, y) => y.ton - x.ton); let s = 0; let i = 0;
    while (i < a.length && s < k.ton * 0.8) { s += a[i].ton; i += 1; }
    return { so: i, pt: d.sp_n ? (i / d.sp_n) * 100 : 0 };
  }, [sp, k.ton, d.sp_n]);
  return (
    <div className="tts-tq bh-ton">
      <div className="dbc-kpi bh-kpi6">
        <TheSo nhan="Tồn hiện tại" goiY="Tồn thực tế (Odoo / Nhanh) của các kho trong phạm vi — không tính bao bì, hộp" so={fmt(k.ton)} dv="cái"
          tach={[k.bh ? [fmt(k.bh), 'mũ BH'] : null, k.nv ? [fmt(k.nv), 'nón vải'] : null, k.pk ? [fmt(k.pk), 'phụ kiện'] : null]} />
        <TheSo nhan="Giá trị tồn" goiY="Tồn × giá niêm yết" so={tien(k.gt)} tach={[[k.ton ? tien(k.gt / k.ton) : '—', 'TB/cái']]} />
        <TheSo nhan="Đang về" goiY="Phiếu chuyển đã duyệt trên Odoo, chưa nhận đủ (chỉ tính khi xem tới 60 kho)" so={d.ve_co ? fmt(k.ve) : '—'} dv={d.ve_co ? 'cái' : ''}
          tach={[[d.ve_co && k.ton ? ptTxt(k.ve, k.ton) : '—', 'so với tồn']]} />
        <TheSo nhan={'Số ' + CAP_TEN[cap].toLowerCase() + ' có tồn'} so={fmt(k.so_ma)} tach={[[k.so_ma ? (k.ton / k.so_ma).toLocaleString('vi', { maximumFractionDigits: 1 }) : '—', 'cái/mã'], [fmt(tap.so), 'mã giữ 80% tồn']]} />
        <TheSo nhan="Kho có hàng" goiY="Số kho trong phạm vi đang có tồn" so={fmt(k.so_dv)} dv="kho" tach={[[k.so_dv ? fmt(Math.round(k.ton / k.so_dv)) : '—', 'cái/kho']]} />
        <TheSo nhan="Độ tập trung" goiY="Phần trăm số mã đang giữ 80% lượng tồn — càng nhỏ càng dồn vào ít mã" so={tap.pt ? tap.pt.toLocaleString('vi', { maximumFractionDigits: 0 }) + '%' : '—'}
          tach={[[fmt(tap.so) + '/' + fmt(d.sp_n), 'mã giữ 80% tồn']]} />
      </div>

      <div className="bh-luoi-21">
        <Khung tieu="Diễn biến tồn" phu={ls.length > 1 ? 'tổng tồn mỗi ngày (ảnh chụp lần mở báo cáo tồn đầu tiên trong ngày)' : 'ảnh chụp tồn bắt đầu lưu từ hôm nay — vài ngày nữa sẽ có đường diễn biến'}>
          {ls.length > 1 ? <BieuDoDuong nhan={ls.map((r) => r.n)} chuoi={[{ k: 'ton', ten: 'Tồn', mau: 'var(--teal-deep)', y: ls.map((r) => r.sl) }]}
            dinhDang={(v) => fmt(Math.round(v))} nhanX={(t, du) => (du ? ngayVN(t) : ddmm(t))} aria="Diễn biến tồn" cao={220} />
            : <div className="bh-trong-lon"><b>{fmt(k.ton)}</b><span>cái tồn hôm nay · giá trị {tien(k.gt)}</span></div>}
        </Khung>
        <TonNganh d={d} k={k} />
      </div>

      <CoCauGiaTon d={d} k={k} />

      {dv.length > 0 && <TonDv d={d} dv={dv} k={k} chonPv={chonPv} moSp={moSp} />}

      <div className="bh-luoi-21">
        <TonN3 d={d} k={k} />
        <TonSize d={d} />
      </div>

      <BangSpTon d={d} sp={sp} k={k} cap={cap} moSp={moSp} gds={d.gds} />
    </div>
  );
}

function TonNganh({ d, k }) {
  const ds = (d.ng || []).map((r) => ({ k: r[0], ton: +r[1], gt: +r[2], so_ma: +r[3], ve: +r[4] }));
  const max = Math.max(1, ...ds.map((x) => x.ton));
  return (
    <Khung tieu="Tồn theo ngành" phu="số lượng · % · giá trị">
      <ThanhCoCau phan={ds.map((x) => ({ k: x.k, ten: NG_TEN[x.k] || x.k, v: x.ton, mau: NG_MAU[x.k] || '#8A94A8' }))} />
      <div className="bh-dt-ds">{ds.map((x) => (
        <DongThanh key={x.k} ten={NG_TEN[x.k] || x.k} phu={`${fmt(x.so_ma)} mã · ${tien(x.gt)}${x.ve ? ` · về ${fmt(x.ve)}` : ''}`} v={x.ton} max={max} mau={NG_MAU[x.k]} so={fmt(x.ton)} ty={ptTxt(x.ton, k.ton)} />))}</div>
    </Khung>
  );
}
function TonN3({ d, k }) {
  const [het, setHet] = useState(false);
  const ds = (d.n3 || []).map((r) => ({ k: r[0], ng: r[1], ton: +r[2], gt: +r[3], so_ma: +r[4] }));
  const max = Math.max(1, ...ds.map((x) => x.ton));
  return (
    <Khung tieu="Tồn theo nhóm hàng" phu={`${ds.length} nhóm`} them={ds.length > 10 ? <button className="tts-link" onClick={() => setHet((x) => !x)}>{het ? 'Thu gọn' : 'Xem đủ'}</button> : null}>
      <div className="bh-dt-ds">{(het ? ds : ds.slice(0, 10)).map((x) => (
        <DongThanh key={x.k} ten={x.k} phu={`${fmt(x.so_ma)} mã · ${tien(x.gt)}`} v={x.ton} max={max} mau={NG_MAU[x.ng] || '#8A94A8'} so={fmt(x.ton)} ty={ptTxt(x.ton, k.ton)} />))}</div>
    </Khung>
  );
}
function TonSize({ d }) {
  const ds = (d.size || []).filter((r) => +r[1] > 0).sort((a, b) => thuSize(a[0]) - thuSize(b[0]));
  const tong = ds.reduce((a, r) => a + +r[1], 0);
  return (
    <Khung tieu="Tồn theo size" phu={`${fmt(tong)} cái có size`}>
      {tong > 0 ? (<>
        <ThanhCoCau phan={ds.map((r) => ({ k: r[0], ten: r[0], v: +r[1], mau: mauSize(r[0]) }))} chu={false} />
        <div className="dbc-size-ds">{ds.map((r) => (<div key={r[0]}><i style={{ background: mauSize(r[0]) }} /><b>{r[0]}</b><span>{ptTxt(+r[1], tong)}</span><em>{fmt(r[1])} cái</em></div>))}</div>
      </>) : <div className="tts-khung-trong odn-phu">Không có mã có size</div>}
    </Khung>
  );
}
function CoCauGiaTon({ d, k }) {
  const goc = (d.gia || []).map((r) => [r[0], +r[1], +r[2], +r[3], +r[4]]);
  const [kieu, setKieu] = useState(() => (nenGopKhoang(goc) ? 'khoang' : 'dung'));
  const ds = useMemo(() => {
    if (kieu === 'dung') return goc.map((r) => ({ k: r[0], ten: giaTxt(r[0]), ton: r[1], gt: r[2], so_ma: r[3], ve: r[4] }));
    const m = new Map();
    goc.forEach((r) => { const i = khoangCua(r[0]); const o = m.get(i) || { k: i, ten: KHOANG[i][2], ton: 0, gt: 0, so_ma: 0, ve: 0 }; o.ton += r[1]; o.gt += r[2]; o.so_ma += r[3]; o.ve += r[4]; m.set(i, o); });
    return [...m.values()].sort((a, b) => a.k - b.k);
  }, [goc, kieu]);   // eslint-disable-line react-hooks/exhaustive-deps
  const hien = ds.filter((x) => x.ton > 0 || x.ve > 0);
  return (
    <Khung tieu="Tồn theo giá niêm yết"
      phu={d.gds ? 'mỗi mẫu+màu lấy giá sale bán nhiều nhất 60 ngày của đội — so được với cơ cấu bán' : 'giá niêm yết của mã'}
      them={<div className="tss-seg nho">{[['dung', 'Từng mức giá'], ['khoang', 'Khoảng giá']].map(([kk, t]) => (
        <button key={kk} className={kieu === kk ? 'on' : ''} onClick={() => setKieu(kk)}>{t}</button>))}</div>}>
      <ThanhCoCau phan={hien.map((x, i) => ({ k: x.k, ten: x.ten, v: x.ton, mau: mauGia(i, hien.length) }))} cao={18} />
      <div className="odn-bang-khung dbc-bang-khung trong">
        <table className="odn-bang dbc-bang bh-bang">
          <thead><tr><th>Mức giá</th><th className="g">Tồn</th><th className="g">% tồn</th><th className="so">Giá trị (niêm yết)</th><th className="g">% giá trị</th><th className="g">Số mã</th><th className="g">Đang về</th></tr></thead>
          <tbody>{hien.map((x, i) => (
            <tr key={x.k}><td><span className="bh-gia-ten"><i style={{ background: mauGia(i, hien.length) }} /><b>{x.ten}</b></span></td>
              <td className="g"><b>{fmt(x.ton)}</b></td><td className="g">{ptTxt(x.ton, k.ton)}</td><td className="so">{tien(x.gt)}</td><td className="g">{ptTxt(x.gt, k.gt)}</td>
              <td className="g">{fmt(x.so_ma)}</td><td className="g">{x.ve ? fmt(x.ve) : '—'}</td></tr>))}</tbody>
          {hien.length > 1 && <tfoot><tr><td><b>Tổng</b></td><td className="g"><b>{fmt(k.ton)}</b></td><td className="g">100%</td><td className="so"><b>{tien(k.gt)}</b></td><td className="g">100%</td><td className="g" /><td className="g">{fmt(k.ve)}</td></tr></tfoot>}
        </table>
      </div>
    </Khung>
  );
}
function TonDv({ d, dv, k, chonPv, moSp }) {
  const P = d.pv || {};
  const spm = d.spm || {};
  const dvng = useMemo(() => { const m = {}; (d.dvng || []).forEach(([a, g, s]) => { (m[a] = m[a] || {})[g] = +s; }); return m; }, [d]);
  const [rows, th] = useSap(dv, { k: 'ton', d: -1 });
  const tong = dv.reduce((a, x) => a + x.ton, 0);
  const max = Math.max(1, ...dv.map((x) => x.ton));
  return (
    <Khung tieu={P.la ? 'So với đơn vị cùng cấp' : 'Tồn theo đơn vị'} phu={`${dv.length} đơn vị${chonPv ? ' · bấm 1 dòng để xem riêng' : ''}`}>
      <div className="bh-dt-ds bh-dt-2">{rows.slice(0, 12).map((x, i) => (
        <DongThanh key={x.k} ten={x.ten} phu={`${fmt(x.so_ma)} mã · ${tien(x.gt)}`} v={x.ton} max={max} mau={x.k === P.k ? 'var(--magenta)' : mauDv(x.k, i)} so={fmt(x.ton)} ty={ptTxt(x.ton, tong)}
          onClick={chonPv && x.k !== P.k && x.k !== 'on' ? () => chonPv(x.k) : undefined} chon={x.k === P.k} />))}</div>
      <div className="odn-bang-khung dbc-bang-khung trong">
        <table className="odn-bang dbc-bang bh-bang">
          <thead><tr><th className="stt">#</th>{th('ten', 'Đơn vị')}{th('ton', 'Tồn', 'g')}<th className="g">Tỷ trọng</th>{th('ve', 'Đang về', 'g')}{th('gt', 'Giá trị', 'so')}
            {th('so_ma', 'Số mã', 'g')}<th className="g">Cái / mã</th><th>Tồn nhiều nhất</th><th className="g">Ngành</th></tr></thead>
          <tbody>{rows.map((x, i) => { const ngx = dvng[x.k] || {}; const tn = Object.values(ngx).reduce((a, v) => a + v, 0); return (
            <tr key={x.k} className={x.k === P.k ? 'on' : ''} onClick={chonPv && x.k !== P.k && x.k !== 'on' ? () => chonPv(x.k) : undefined}>
              <td className="stt">{i + 1}</td><td><b>{x.ten}</b>{x.so_kho > 1 && <small className="bh-phu"> · {x.so_kho} kho</small>}</td>
              <td className="g"><span className="dbc-cot-so"><i style={{ width: (x.ton / max) * 100 + '%' }} /><b>{fmt(x.ton)}</b></span></td>
              <td className="g">{ptTxt(x.ton, tong)}</td><td className="g">{x.ve ? fmt(x.ve) : '—'}</td><td className="so">{tien(x.gt)}</td>
              <td className="g">{fmt(x.so_ma)}</td><td className="g">{x.so_ma ? (x.ton / x.so_ma).toLocaleString('vi', { maximumFractionDigits: 1 }) : '—'}</td>
              <td>{x.top ? <button className="bh-top" onClick={(e) => { e.stopPropagation(); moSp(x.top); }}><AnhSp url={spm[x.top]?.[0]} ma={x.top} co={24} /><span>{x.top}</span><em>{fmt(x.top_s)}</em></button> : '—'}</td>
              <td className="g">{tn > 0 ? <span className="bh-mini">{['BH', 'NV', 'PK'].map((a) => (ngx[a] > 0 ? <i key={a} style={{ width: (ngx[a] / tn) * 100 + '%', background: NG_MAU[a] }} /> : null))}</span> : '—'}</td>
            </tr>); })}</tbody>
          <tfoot><tr><td className="stt" /><td><b>Tổng</b> · {dv.length} đơn vị</td><td className="g"><b>{fmt(tong)}</b></td><td className="g">100%</td>
            <td className="g">{fmt(dv.reduce((a, x) => a + x.ve, 0))}</td><td className="so"><b>{tien(dv.reduce((a, x) => a + x.gt, 0))}</b></td><td className="g" /><td className="g" /><td /><td className="g" /></tr></tfoot>
        </table>
      </div>
    </Khung>
  );
}
function BangSpTon({ d, sp, k, cap, moSp, gds }) {
  const [q, setQ] = useState('');
  const tim = q.trim().toLowerCase();
  const [n3s, setN3s] = useState([]), dsN3 = useMemo(() => nhomN3(sp, (x) => x.ton), [sp]);   // 3.276.0: lọc nhóm cấp 3
  const ds = useMemo(() => sp.filter((x) => (!n3s.length || n3s.includes(x.n3 || 'Chưa rõ nhóm')) && (!tim || (x.k + ' ' + (x.n3 || '') + ' ' + (x.ten || '')).toLowerCase().includes(tim))), [sp, tim, n3s]);
  const [rows, th] = useSap(ds, { k: 'ton', d: -1 });
  const [hien, chan] = useHienDan(rows, 120);
  const max = Math.max(1, ...ds.map((x) => x.ton));
  return (
    <Khung tieu={`Sản phẩm tồn · theo ${CAP_TEN[cap].toLowerCase()}`} phu={`${fmt(d.sp_n)} ${CAP_TEN[cap].toLowerCase()} có tồn · bấm 1 dòng xem tồn + bán từng đơn vị`}
      them={<><div className="bh-n3"><ChonNhom n3={dsN3} chon={n3s} dat={setN3s} donVi="tồn" /></div><label className="odn-tim bh-tim"><IcSearch /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm mã, nhóm hàng…" /></label></>}>
      <div className="odn-bang-khung dbc-bang-khung">
        <table className="odn-bang dbc-bang bh-bang">
          <thead><tr><th className="stt">#</th>{th('k', CAP_TEN[cap])}{th('ton', 'Tồn', 'g')}<th className="g">Tỷ trọng</th>{th('ve', 'Đang về', 'g')}
            {th('gt', 'Giá trị', 'so')}{th('gny', 'Giá niêm yết', 'so')}{gds && th('g', 'Giá bán đội', 'g')}{th('so_dv', 'Số kho giữ', 'g')}{cap !== 'ma' && <th className="g">Size</th>}</tr></thead>
          <tbody>{hien.map((x, i) => (
            <tr key={x.k} onClick={() => moSp(x.k)}>
              <td className="stt">{i + 1}</td>
              <td><span className="dbc-mau"><AnhSp url={x.h} ma={x.k} ten={x.n3} co={34} /><span><b>{x.k}</b><small>{x.n3 || x.ten || NG_TEN[x.ng] || ''}</small></span></span></td>
              <td className="g"><span className="dbc-cot-so"><i style={{ width: (x.ton / max) * 100 + '%' }} /><b>{fmt(x.ton)}</b></span></td>
              <td className="g">{ptTxt(x.ton, k.ton)}</td><td className="g">{x.ve ? fmt(x.ve) : '—'}</td><td className="so">{tien(x.gt)}</td>
              <td className="so">{x.gny ? fmt(x.gny) : '—'}</td>{gds && <td className="g">{x.g ? giaTxt(x.g) : '—'}</td>}<td className="g">{fmt(x.so_dv)}</td>
              {cap !== 'ma' && <td className="g"><SizeThanh sz={x.spz} rong={118} /></td>}
            </tr>))}
            {!ds.length && <tr><td colSpan={10} className="odn-trong">Không có dòng nào</td></tr>}</tbody>
          {ds.length > 0 && <tfoot><tr><td className="stt" /><td><b>Tổng</b> · {fmt(ds.length)} dòng</td><td className="g"><b>{fmt(ds.reduce((a, x) => a + x.ton, 0))}</b></td>
            <td className="g">{ptTxt(ds.reduce((a, x) => a + x.ton, 0), k.ton)}</td><td className="g">{fmt(ds.reduce((a, x) => a + x.ve, 0))}</td>
            <td className="so"><b>{tien(ds.reduce((a, x) => a + x.gt, 0))}</b></td><td className="so" />{gds && <td className="g" />}<td className="g" />{cap !== 'ma' && <td className="g" />}</tr></tfoot>}
        </table>
        {chan}
      </div>
      {d.sp_n > sp.length && <div className="odn-phu bh-ghi">Đang hiện {fmt(sp.length)} / {fmt(d.sp_n)} mã tồn nhiều nhất — số tổng ở trên tính đủ mọi mã.</div>}
    </Khung>
  );
}
