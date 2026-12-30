// ============================================================================
// NEW - 3.179.0: BÁO CÁO HÀNG HÓA › BÁN + TỒN (fn_bc_kh) — sức bán trong kỳ so với hàng đang có
//   Số ngày đủ bán = (tồn + đang về) ÷ bán TB/ngày · Bản đồ 4 góc (bán × tồn) · tỷ trọng bán vs tỷ trọng tồn theo
//   đơn vị / mức giá / ngành / nhóm hàng / size · danh sách theo trạng thái: hết hàng đang bán · sắp hết (< 7 ngày)
//   · đủ · tồn lâu (> 60 ngày) · có tồn không bán.
// ============================================================================
import { ChonNhom, nhomN3 } from '../bcdt/LocHang.jsx';
import { useMemo, useState } from 'react';
import { IcSearch } from '../../lib/icons.jsx';
import { useSap, useHienDan, AnhSp } from '../../lib/bao-cao/thanhPhan.jsx';
import {
  fmt, tien, NG_TEN, NG_MAU, CAP_TEN, giaTxt, tenGia, KHOANG, khoangCua, nenGopKhoang, mauDv, ptTxt, thuSize, tbN,
  TheSo, Khung, HaiThanh, NgayDu, useRong,
} from './chung.jsx';

export const TT = {
  het: ['Hết hàng đang bán', 'do', 'Bổ sung gấp'],
  sap: ['Sắp hết (< 7 ngày)', 'cam', 'Bổ sung'],
  du: ['Đủ bán', 'xanh', 'Theo dõi'],
  lau: ['Tồn lâu (> 60 ngày)', 'vang', 'Giảm chia · luân chuyển'],
  khong: ['Có tồn không bán', 'xam', 'Ngừng chia · đẩy bán'],
};
export function docKh(d, n) {
  const spm = d.spm || {};
  return (d.sp || []).map((r) => {
    const sl = +r[1] || 0, ton = +r[3] || 0, ve = +r[4] || 0, tb = Math.max(0, sl) / Math.max(1, n);
    const du = tb > 0 ? (ton + ve) / tb : ton + ve > 0 ? Infinity : 0;
    const tt = sl > 0 && ton <= 0 ? 'het' : sl > 0 && du < 7 ? 'sap' : sl > 0 && du > 60 ? 'lau' : sl <= 0 && ton > 0 ? 'khong' : 'du';
    const m = spm[r[0]] || [];
    return { k: r[0], sl, dt: +r[2] || 0, ton, ve, dv_ban: +r[5] || 0, dv_ton: +r[6] || 0, ng: r[7], tb, du, duSo: du === Infinity ? 1e9 : du, tt, h: m[0], n3: m[2], ten: m[3] };
  });
}

export default function KetHop({ d, n, cap, chonPv, moSp }) {
  const k = d.k || {};
  const sp = useMemo(() => docKh(d, n), [d, n]);
  const dem = useMemo(() => {
    const o = {}; Object.keys(TT).forEach((t) => { o[t] = { so: 0, ton: 0, sl: 0 }; });
    sp.forEach((x) => { o[x.tt].so += 1; o[x.tt].ton += x.ton; o[x.tt].sl += Math.max(0, x.sl); });
    return o;
  }, [sp]);
  const tb = Math.max(0, k.sl) / Math.max(1, n);
  const duTong = tb > 0 ? (k.ton + k.ve) / tb : null;
  const [tt, setTt] = useState('het');
  return (
    <div className="tts-tq bh-kh">
      <div className="dbc-kpi bh-kpi6">
        <TheSo nhan="Bán trong kỳ" so={fmt(k.sl)} dv="cái" tb={tbN(k.sl, n)} dvTb="cái/ngày" tach={[[tien(k.dt), 'doanh thu'], [fmt(k.so_ma_ban), 'mã có bán']]} />
        <TheSo nhan="Tồn + đang về" so={fmt(k.ton + k.ve)} dv="cái" tach={[[fmt(k.ton), 'tồn'], [d.ve_co ? fmt(k.ve) : '—', 'đang về'], [fmt(k.so_ma_ton), 'mã có tồn']]} />
        <TheSo nhan="Đủ bán" goiY="(Tồn + đang về) ÷ bán TB/ngày của kỳ đang xem" so={duTong == null ? '—' : Math.round(duTong).toLocaleString('vi')} dv="ngày"
          canh={duTong != null && (duTong < 7 || duTong > 90)} tach={[[k.ton + k.ve > 0 ? ptTxt(Math.max(0, k.sl), k.ton + k.ve) : '—', 'bán / tồn trong kỳ']]} />
        <TheSo nhan="Hết hàng đang bán" goiY="Có bán trong kỳ nhưng tồn đã về 0" so={fmt(dem.het.so)} dv="mã" canh={dem.het.so > 0} tach={[[fmt(dem.het.sl), 'cái đã bán trong kỳ']]} />
        <TheSo nhan="Sắp hết · < 7 ngày" so={fmt(dem.sap.so)} dv="mã" canh={dem.sap.so > 0} tach={[[fmt(dem.sap.ton), 'cái còn']]} />
        <TheSo nhan="Tồn lâu + không bán" goiY="Đủ bán trên 60 ngày, hoặc có tồn mà không bán trong kỳ" so={fmt(dem.lau.so + dem.khong.so)} dv="mã"
          tach={[[fmt(dem.lau.ton + dem.khong.ton), 'cái nằm im'], [ptTxt(dem.lau.ton + dem.khong.ton, k.ton), 'tồn']]} />
      </div>

      <div className="bh-luoi-21">
        <BanDo4 sp={sp} n={n} moSp={moSp} cap={cap} />
        <Khung tieu="Theo trạng thái" phu="bấm để xem danh sách bên dưới">
          <div className="bh-tt-ds">{Object.entries(TT).map(([t, [ten, mau, goi]]) => (
            <button key={t} className={'bh-tt ' + mau + (tt === t ? ' on' : '')} onClick={() => setTt(t)}>
              <span><b>{ten}</b><small>{goi}</small></span><em>{fmt(dem[t].so)}<i>mã</i></em><strong>{fmt(dem[t].ton)}<i>tồn</i></strong>
            </button>))}</div>
        </Khung>
      </div>

      {(d.dv || []).length > 0 && <SoSanhDoi tieu={d.pv?.la ? 'Bán vs tồn · đơn vị cùng cấp' : 'Bán vs tồn theo đơn vị'} ds={(d.dv || []).map((r, i) => ({ k: r[0], ten: r[1], sl: +r[2], ton: +r[4], ve: +r[5], mau: mauDv(r[0], i) }))}
        n={n} onBam={chonPv ? (x) => x.k !== d.pv?.k && x.k !== 'on' && chonPv(x.k) : null} chon={d.pv?.k} />}
      <div className="bh-luoi-2">
        <SoSanhGia d={d} n={n} />
        <SoSanhDoi tieu="Bán vs tồn theo ngành" ds={(d.ng || []).map((r) => ({ k: r[0], ten: NG_TEN[r[0]] || r[0], sl: +r[1], ton: +r[2], ve: +r[3], mau: NG_MAU[r[0]] }))} n={n} />
      </div>
      <div className="bh-luoi-2">
        <SoSanhDoi tieu="Bán vs tồn theo nhóm hàng" ds={(d.n3 || []).map((r) => ({ k: r[0], ten: r[0], sl: +r[2], ton: +r[3], ve: +r[4], mau: NG_MAU[r[1]] }))} n={n} gioiHan={12} />
        <SoSanhDoi tieu="Bán vs tồn theo size" ds={(d.size || []).map((r) => ({ k: r[0], ten: r[0], sl: +r[1], ton: +r[2], ve: 0 })).sort((a, b) => thuSize(a.k) - thuSize(b.k))} n={n} giuThuTu />
      </div>

      <BangKh sp={sp} n={n} cap={cap} tt={tt} setTt={setTt} moSp={moSp} d={d} />
    </div>
  );
}

/* ---------- bảng đối chiếu: % bán vs % tồn + đủ bán (ngày) ---------- */
function SoSanhDoi({ tieu, ds, n, onBam, chon, gioiHan, giuThuTu }) {
  const [het, setHet] = useState(false);
  const tSl = ds.reduce((a, x) => a + Math.max(0, x.sl), 0), tTon = ds.reduce((a, x) => a + x.ton, 0);
  const rows = (giuThuTu ? ds : [...ds].sort((a, b) => b.sl - a.sl || b.ton - a.ton)).filter((x) => x.sl > 0 || x.ton > 0);
  const hien = gioiHan && !het ? rows.slice(0, gioiHan) : rows;
  const maxP = Math.max(0.0001, ...rows.map((x) => Math.max(tSl ? Math.max(0, x.sl) / tSl : 0, tTon ? x.ton / tTon : 0)));
  return (
    <Khung tieu={tieu} phu="thanh xanh = % bán · thanh vàng = % tồn · đủ bán = (tồn + về) ÷ bán TB/ngày"
      them={gioiHan && rows.length > gioiHan ? <button className="tts-link" onClick={() => setHet((x) => !x)}>{het ? 'Thu gọn' : `Xem đủ ${rows.length}`}</button> : null}>
      <div className="odn-bang-khung dbc-bang-khung trong">
        <table className="odn-bang dbc-bang bh-bang bh-ss">
          <thead><tr><th>Nhóm</th><th className="g">Bán</th><th className="g">% bán</th><th className="g bh-ss-t">% bán · % tồn</th><th className="g">% tồn</th><th className="g">Tồn</th><th className="g">Đủ bán (ngày)</th></tr></thead>
          <tbody>{hien.map((x) => {
            const pB = tSl ? Math.max(0, x.sl) / tSl : 0, pT = tTon ? x.ton / tTon : 0, t = Math.max(0, x.sl) / Math.max(1, n);
            const du = t > 0 ? (x.ton + x.ve) / t : x.ton + x.ve > 0 ? Infinity : 0;
            const lech = pT - pB;
            return (
              <tr key={x.k} className={chon === x.k ? 'on' : ''} onClick={onBam ? () => onBam(x) : undefined}>
                <td><span className="bh-gia-ten">{x.mau && <i style={{ background: x.mau }} />}<b>{x.ten}</b></span></td>
                <td className="g">{fmt(x.sl)}</td><td className="g"><b>{(pB * 100).toLocaleString('vi', { maximumFractionDigits: 1 })}%</b></td>
                <td className="g"><HaiThanh a={pB} b={pT} maxA={maxP} maxB={maxP} /></td>
                <td className="g"><b className={Math.abs(lech) >= 0.03 ? (lech > 0 ? 'bh-du-thua' : 'bh-du-thieu') : ''}>{(pT * 100).toLocaleString('vi', { maximumFractionDigits: 1 })}%</b></td>
                <td className="g">{fmt(x.ton)}{x.ve ? <small className="bh-phu"> +{fmt(x.ve)}</small> : null}</td>
                <td className="g"><NgayDu v={du} /></td>
              </tr>); })}</tbody>
          <tfoot><tr><td><b>Tổng</b></td><td className="g"><b>{fmt(tSl)}</b></td><td className="g">100%</td><td className="g" /><td className="g">100%</td><td className="g"><b>{fmt(tTon)}</b></td>
            <td className="g"><NgayDu v={tSl > 0 ? (tTon + ds.reduce((a, x) => a + (x.ve || 0), 0)) / (tSl / Math.max(1, n)) : Infinity} /></td></tr></tfoot>
        </table>
      </div>
    </Khung>
  );
}
function SoSanhGia({ d, n }) {
  const goc = (d.gia || []).map((r) => [r[0], +r[1], +r[2], +r[3]]);
  const gop = nenGopKhoang(goc) || nenGopKhoang(goc.map((r) => [r[0], r[2]]));
  const ds = useMemo(() => {
    if (!gop) return goc.map((r) => ({ k: r[0], ten: giaTxt(r[0]), sl: r[1], ton: r[2], ve: r[3] }));
    const m = new Map();
    goc.forEach((r) => { const i = khoangCua(r[0]); const o = m.get(i) || { k: i, ten: KHOANG[i][2], sl: 0, ton: 0, ve: 0 }; o.sl += r[1]; o.ton += r[2]; o.ve += r[3]; m.set(i, o); });
    return [...m.values()].sort((a, b) => a.k - b.k);
  }, [d]);   // eslint-disable-line react-hooks/exhaustive-deps
  return <SoSanhDoi tieu={'Bán vs tồn theo ' + tenGia(d.gds).toLowerCase()} ds={ds} n={n} giuThuTu />;
}

/* ---------- bản đồ 4 góc: trục ngang = thứ hạng bán TB/ngày, trục dọc = thứ hạng tồn (0–100%, giữa = trung vị) ---------- */
const MAU_TT = { het: '#D6006C', sap: '#E8743B', du: '#1E5F63', lau: '#CBA45A', khong: '#9AA4B5' };
function hang(ds, k) {   // thứ hạng phần trăm (bằng nhau → cùng hạng giữa)
  const a = ds.map((x, i) => [x[k], i]).sort((p, q) => p[0] - q[0]);
  const r = new Array(ds.length); let i = 0;
  while (i < a.length) { let j = i; while (j + 1 < a.length && a[j + 1][0] === a[i][0]) j++; const v = a.length > 1 ? ((i + j) / 2) / (a.length - 1) : 0.5; for (let t = i; t <= j; t++) r[a[t][1]] = v; i = j + 1; }
  return r;
}
function BanDo4({ sp, n, moSp, cap }) {
  const [ref, rong] = useRong(700);
  const [tro, setTro] = useState(null);
  const cao = 300, le = { t: 12, r: 12, b: 26, l: 26 };
  const w = rong - le.l - le.r, h = cao - le.t - le.b;
  const ds = useMemo(() => sp.filter((x) => x.sl > 0 || x.ton > 0).slice(0, 1500), [sp]);
  const rx = useMemo(() => hang(ds, 'tb'), [ds]), ry = useMemo(() => hang(ds, 'ton'), [ds]);
  const X = (v) => le.l + v * w, Y = (v) => le.t + h - v * h;
  const goc = [
    [X(0.5) + 8, le.t + 14, 'Bán chạy · tồn nhiều', 'chủ lực — giữ nhịp'],
    [X(0.5) + 8, le.t + h - 8, 'Bán chạy · tồn ít', 'thiếu — bổ sung'],
    [le.l + 8, le.t + 14, 'Bán chậm · tồn nhiều', 'đọng — giảm chia, luân chuyển'],
    [le.l + 8, le.t + h - 8, 'Bán chậm · tồn ít', 'đuôi — cân nhắc ngừng'],
  ];
  const t = tro != null ? ds[tro] : null;
  return (
    <Khung tieu="Bản đồ bán × tồn" phu={`mỗi chấm 1 ${CAP_TEN[cap].toLowerCase()} · xếp theo thứ hạng, đường giữa = trung vị · bấm chấm xem chi tiết`}>
      <div className="tts-bd" ref={ref}>
        <svg width={rong} height={cao} role="img" aria-label="Bản đồ bán và tồn">
          <rect x={X(0.5)} y={le.t} width={w / 2} height={h / 2} fill="#EEF8F6" />
          <rect x={X(0.5)} y={Y(0.5)} width={w / 2} height={h / 2} fill="#FDF3EC" />
          <rect x={le.l} y={le.t} width={w / 2} height={h / 2} fill="#FBF6EA" />
          <rect x={le.l} y={Y(0.5)} width={w / 2} height={h / 2} fill="#F6F7F9" />
          <line x1={X(0.5)} x2={X(0.5)} y1={le.t} y2={le.t + h} className="tts-bd-dong" />
          <line x1={le.l} x2={le.l + w} y1={Y(0.5)} y2={Y(0.5)} className="tts-bd-dong" />
          {goc.map(([x, y, t1, t2]) => <text key={t1} x={x} y={y} className="bh-bd4-nhan"><tspan fontWeight="700">{t1}</tspan><tspan dx="6" opacity=".75">{t2}</tspan></text>)}
          {ds.map((x, i) => (
            <circle key={x.k} cx={X(rx[i])} cy={Y(ry[i])} r={tro === i ? 6.5 : 4} fill={MAU_TT[x.tt]} opacity={tro != null && tro !== i ? 0.35 : 0.85} stroke="#fff" strokeWidth="1.2"
              onMouseEnter={() => setTro(i)} onMouseLeave={() => setTro(null)} onClick={() => moSp(x.k)} style={{ cursor: 'pointer' }} />))}
          <text x={le.l + w} y={cao - 6} textAnchor="end" className="tts-bd-truc">bán nhiều hơn →</text>
          <text x={14} y={le.t + 4} className="tts-bd-truc" transform={`rotate(-90 14 ${le.t + 4})`} textAnchor="end">tồn nhiều hơn →</text>
        </svg>
        {t && (
          <div className="tts-bd-hop" style={{ left: Math.min(X(rx[tro]) + 12, rong - 230), top: Math.max(4, Y(ry[tro]) - 60) }}>
            <b>{t.k}</b>
            <div><i style={{ background: 'var(--teal-deep)' }} /><span>Bán</span><b>{fmt(t.sl)} · TB {tbN(t.sl, n)}/ngày</b></div>
            <div><i style={{ background: '#CBA45A' }} /><span>Tồn + về</span><b>{fmt(t.ton)}{t.ve ? ' + ' + fmt(t.ve) : ''}</b></div>
            <div><i style={{ background: MAU_TT[t.tt] }} /><span>{TT[t.tt][0]}</span><b>{t.du === Infinity ? '—' : Math.round(t.du) + ' ngày'}</b></div>
          </div>)}
      </div>
      <div className="bh-chu-gia">{Object.entries(TT).map(([kk, [ten]]) => <span key={kk}><i style={{ background: MAU_TT[kk] }} />{ten}</span>)}</div>
    </Khung>
  );
}

/* ---------- danh sách sản phẩm theo trạng thái ---------- */
function BangKh({ sp, n, cap, tt, setTt, moSp, d }) {
  const [q, setQ] = useState('');
  const tim = q.trim().toLowerCase();
  const [n3s, setN3s] = useState([]), dsN3 = useMemo(() => nhomN3(sp, (x) => x.sl), [sp]);   // 3.276.0: lọc nhóm cấp 3
  const loc = useMemo(() => sp.filter((x) => (!n3s.length || n3s.includes(x.n3 || 'Chưa rõ nhóm')) && (!tim || (x.k + ' ' + (x.n3 || '') + ' ' + (x.ten || '')).toLowerCase().includes(tim))), [sp, tim, n3s]);
  const ds = useMemo(() => (tt === 'tat' ? loc : loc.filter((x) => x.tt === tt)), [loc, tt]);
  const demL = useMemo(() => { const o = {}; loc.forEach((x) => { o[x.tt] = (o[x.tt] || 0) + 1; }); return o; }, [loc]);   // số mã từng trạng thái đi theo bộ lọc
  const mac = tt === 'het' ? { k: 'sl', d: -1 } : tt === 'sap' ? { k: 'duSo', d: 1 } : tt === 'khong' ? { k: 'ton', d: -1 } : { k: 'duSo', d: -1 };
  const [rows, th] = useSap(ds, mac);
  const [hien, chan] = useHienDan(rows, 150);
  return (
    <Khung tieu={`Danh sách · ${tt === 'tat' ? 'mọi trạng thái' : TT[tt][0].toLowerCase()}`} phu={`${fmt(ds.length)} ${CAP_TEN[cap].toLowerCase()} · bấm 1 dòng xem từng đơn vị`}>
      <div className="dbc-cham-dau">
        <div className="tts-nhanh nho">{[...Object.entries(TT).map(([kk, [ten]]) => [kk, ten, demL[kk] || 0]), ['tat', 'Tất cả', loc.length]].map(([kk, ten, so]) => (
          <button key={kk} className={tt === kk ? 'on' : ''} onClick={() => setTt(kk)}>{ten} <b className="dbc-so-chip">{fmt(so)}</b></button>))}</div>
        <div className="bh-n3"><ChonNhom n3={dsN3} chon={n3s} dat={setN3s} donVi="số lượng bán" /></div>
        <label className="odn-tim bh-tim"><IcSearch /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm mã, nhóm hàng…" /></label>
      </div>
      <div className="odn-bang-khung dbc-bang-khung">
        <table className="odn-bang dbc-bang bh-bang">
          <thead><tr><th className="stt">#</th>{th('k', CAP_TEN[cap])}{th('sl', 'Bán', 'g')}{th('tb', 'TB / ngày', 'g')}{th('ton', 'Tồn', 'g')}{th('ve', 'Đang về', 'g')}
            {th('duSo', 'Đủ bán (ngày)', 'g')}{th('dv_ban', 'Đơn vị bán', 'g')}{th('dv_ton', 'Kho giữ', 'g')}{th('dt', 'Doanh thu', 'so')}<th className="g">Gợi ý</th></tr></thead>
          <tbody>{hien.map((x, i) => (
            <tr key={x.k} onClick={() => moSp(x.k)}>
              <td className="stt">{i + 1}</td>
              <td><span className="dbc-mau"><AnhSp url={x.h} ma={x.k} ten={x.n3} co={34} /><span><b>{x.k}</b><small>{x.n3 || x.ten || NG_TEN[x.ng] || ''}</small></span></span></td>
              <td className="g"><b>{fmt(x.sl)}</b></td><td className="g dbc-tbn">{tbN(x.sl, n)}</td><td className="g">{fmt(x.ton)}</td><td className="g">{x.ve ? fmt(x.ve) : '—'}</td>
              <td className="g"><NgayDu v={x.du} /></td><td className="g">{fmt(x.dv_ban)}</td><td className="g">{fmt(x.dv_ton)}</td><td className="so">{tien(x.dt)}</td>
              <td className="g"><span className={'dbc-goi-y ' + ({ het: 'do', sap: 'do', lau: 'vang', khong: 'vang', du: 'xanh' }[x.tt])}>{TT[x.tt][2]}</span></td>
            </tr>))}
            {!ds.length && <tr><td colSpan={11} className="odn-trong">Không có mã nào ở trạng thái này</td></tr>}</tbody>
          {ds.length > 0 && <tfoot><tr><td className="stt" /><td><b>Tổng</b> · {fmt(ds.length)} dòng</td><td className="g"><b>{fmt(ds.reduce((a, x) => a + x.sl, 0))}</b></td>
            <td className="g dbc-tbn">{tbN(ds.reduce((a, x) => a + x.sl, 0), n)}</td><td className="g"><b>{fmt(ds.reduce((a, x) => a + x.ton, 0))}</b></td>
            <td className="g">{fmt(ds.reduce((a, x) => a + x.ve, 0))}</td><td className="g" /><td className="g" /><td className="g" />
            <td className="so">{tien(ds.reduce((a, x) => a + x.dt, 0))}</td><td className="g" /></tr></tfoot>}
        </table>
        {chan}
      </div>
      {d.sp_n > sp.length && <div className="odn-phu bh-ghi">Đang có {fmt(sp.length)} / {fmt(d.sp_n)} mã (bán + tồn lớn nhất) — số tổng ở trên tính đủ mọi mã.</div>}
    </Khung>
  );
}
