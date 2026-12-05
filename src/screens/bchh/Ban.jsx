// ============================================================================
// NEW - 3.179.0: BÁO CÁO HÀNG HÓA › HÀNG BÁN (fn_bc_ban)
//   Số chính (kèm TB/ngày, ▲▼ so kỳ chọn) · Diễn biến · Điểm nhấn · Cơ cấu mức giá · Ngành / Nhóm hàng · Kênh
//   · So sánh đơn vị (bấm để đi sâu) · Sản phẩm (bán chạy / bán chậm / giảm mạnh / tăng mạnh / mới bán) · Giờ · Thứ · Size · Tỉnh
// ============================================================================
import { useMemo, useState } from 'react';
import { IcPulse, IcTrophy, IcSpark, IcAlert, IcClock, IcBox, IcTag, IcTeam, IcSearch } from '../../lib/icons.jsx';
import { useSap, useHienDan, AnhSp } from '../../lib/bao-cao/thanhPhan.jsx';
import { BieuDoDuong } from '../../lib/bao-cao/bieuDo.jsx';
import {
  fmt, tien, tyLe, Lech, NG_TEN, NG_MAU, CAP_TEN, tenNhom, mauNhom, mauDv, giaTxt, KHOANG, khoangCua, nenGopKhoang, mauGia,
  ddmm, ngayVN, THU, THU_NGAN, tbN, tbTien, pt, ptTxt, giaTron, SizeThanh, thuSize, mauSize, TheSo, Khung, ThanhCoCau, DongThanh, Spark,
  BdNgay, BdCot, lucTxt, dsGio,
} from './chung.jsx';

// đổi mảng máy chủ → đối tượng
export function docSp(d) {
  const spm = d.spm || {};
  return (d.sp || []).map((r) => {
    const m = spm[r[0]] || [];
    return { k: r[0], sl: +r[1] || 0, dt: +r[2] || 0, sl0: +r[3] || 0, n: +r[4] || 0, so_dv: +r[5] || 0, cuoi: r[6], g: r[7], spc: r[8], spz: r[9],
      tra: +r[10] || 0, ng: r[11], dt0: +r[12] || 0, h: m[0], n3: m[2], ten: m[3], giaTb: +r[1] > 0 ? (+r[2]) / (+r[1]) : 0 };
  });
}
export function docDv(d) {
  return (d.dv || []).map((r) => ({ k: r[0], ten: r[1], sl: +r[2] || 0, dt: +r[3] || 0, don: +r[4] || 0, sl0: +r[5] || 0, dt0: +r[6] || 0,
    so_ma: +r[7] || 0, ngay_ban: +r[8] || 0, top: r[9], top_s: +r[10] || 0, so_con: +r[11] || 0 }));
}

export default function Ban({ d, n, cap, ng, cay, chonPv, moSp, ssTen }) {
  const L = d.L || {};
  const k = d.k || {}, k0 = d.k0 || {};
  const co0 = !!d.co0;
  const n0 = co0 ? Math.max(1, Math.round((Date.parse(L.den0) - Date.parse(L.tu0)) / 864e5) + 1) : 0;
  const sp = useMemo(() => docSp(d), [d]);
  const dv = useMemo(() => docDv(d), [d]);
  const laDs = String(d.pv?.k || '').startsWith('ds');
  const [locGia, setLocGia] = useState(null);   // {ten, f(g)}

  const ngay = useMemo(() => (d.ngay || []).map((r) => ({ n: r[0], sl: +r[1], dt: +r[2], don: +r[3] })), [d]);
  // kỳ so sánh xếp theo thứ tự ngày (ngày 1 ↔ ngày 1)
  const ngay0 = useMemo(() => {
    if (!co0) return [];
    const m = Object.fromEntries((d.ngay0 || []).map((r) => [r[0], r]));
    const out = []; const a = new Date(L.tu0 + 'T00:00:00');
    for (let i = 0; i < L.n; i++) { const x = new Date(a); x.setDate(a.getDate() + i); const s = x.toISOString().slice(0, 10); const r = m[s]; out.push({ n: s, sl: r ? +r[1] : 0, dt: r ? +r[2] : 0 }); }
    return out;
  }, [d, co0, L]);
  // ngày trong kỳ không có dòng → điền 0 cho biểu đồ liền mạch
  const ngayDu = useMemo(() => {
    const m = Object.fromEntries(ngay.map((r) => [r.n, r]));
    const out = []; const a = new Date(L.tu + 'T00:00:00');
    for (let i = 0; i < (L.nd || L.n); i++) { const x = new Date(a); x.setDate(a.getDate() + i); const s = x.toISOString().slice(0, 10); out.push(m[s] || { n: s, sl: 0, dt: 0, don: 0 }); }
    return out;
  }, [ngay, L]);

  const tb = (x) => x / Math.max(1, n);
  const tb0 = (x) => (n0 ? x / n0 : 0);
  const kNg = k.ng || {};
  const giaTb = k.sl > 0 ? k.dt / k.sl : 0, giaTb0 = k0.sl > 0 ? k0.dt / k0.sl : 0;

  /* ---------- điểm nhấn tự rút ra ---------- */
  const diem = useMemo(() => {
    const ds = [];
    if (co0 && k0.sl > 0) {
      const v = tyLe(tb(k.sl), tb0(k0.sl));
      if (v != null) ds.push({ loai: v >= 0 ? 'tot' : 'xau', ic: IcPulse, txt: <>Bán TB <b>{tbN(k.sl, n)}</b> cái/ngày — {v >= 0 ? 'tăng' : 'giảm'} <b>{Math.abs(v).toLocaleString('vi', { maximumFractionDigits: 1 })}%</b> so với {ssTen.toLowerCase()}; doanh thu TB <b>{tbTien(k.dt, n)}</b>/ngày</> });
    }
    const top = sp.filter((x) => x.sl > 0);
    if (top[0]) ds.push({ loai: 'tt', ic: IcTrophy, txt: <>{CAP_TEN[cap]} <b>{top[0].k}</b> bán nhiều nhất: <b>{fmt(top[0].sl)}</b> cái ({ptTxt(top[0].sl, k.sl)}) · TB {tbN(top[0].sl, n)}/ngày · {top[0].so_dv} đơn vị bán</> });
    if (top.length > 5 && k.sl > 0) {
      const s5 = top.slice(0, 5).reduce((a, x) => a + x.sl, 0);
      const s20 = top.slice(0, Math.max(1, Math.ceil(d.sp_n * 0.2))).reduce((a, x) => a + x.sl, 0);
      ds.push({ loai: 'tt', ic: IcSpark, txt: <>5 {CAP_TEN[cap].toLowerCase()} đầu chiếm <b>{ptTxt(s5, k.sl)}</b> số bán · 20% {CAP_TEN[cap].toLowerCase()} bán chạy nhất chiếm <b>{ptTxt(s20, k.sl)}</b> ({fmt(d.sp_n)} {CAP_TEN[cap].toLowerCase()} có bán)</> });
    }
    const g = [...(d.gia || [])].sort((a, b) => b[1] - a[1]);
    if (g[0] && k.sl > 0) ds.push({ loai: 'tt', ic: IcTag, txt: <>Mức giá <b>{giaTxt(g[0][0])}</b> chiếm <b>{ptTxt(g[0][1], k.sl)}</b> số lượng, <b>{ptTxt(g[0][2], k.dt)}</b> doanh thu{g[1] ? <> · kế tiếp {giaTxt(g[1][0])} ({ptTxt(g[1][1], k.sl)})</> : null}</> });
    const len = sp.filter((x) => x.sl0 > 0 || x.sl > 0).map((x) => ({ ...x, c: x.sl - x.sl0 }));
    if (co0) {
      const tang = [...len].sort((a, b) => b.c - a.c)[0], giam = [...len].sort((a, b) => a.c - b.c)[0];
      if (tang?.c > 0) ds.push({ loai: 'tot', ic: IcPulse, txt: <>Tăng mạnh nhất: <b>{tang.k}</b> +{fmt(tang.c)} cái ({fmt(tang.sl0)} → {fmt(tang.sl)})</> });
      if (giam?.c < 0) ds.push({ loai: 'xau', ic: IcAlert, txt: <>Giảm mạnh nhất: <b>{giam.k}</b> {fmt(giam.c)} cái ({fmt(giam.sl0)} → {fmt(giam.sl)})</> });
    }
    const coBan = dv.filter((x) => x.sl > 0);
    if (coBan.length > 1 && !d.pv?.la) {
      const a = [...coBan].sort((x, y) => y.sl / Math.max(1, y.ngay_ban) - x.sl / Math.max(1, x.ngay_ban));
      ds.push({ loai: 'tt', ic: IcTeam, txt: <><b>{a[0].ten}</b> bán mạnh nhất {tbN(a[0].sl, a[0].ngay_ban)}/ngày · yếu nhất {a[a.length - 1].ten} {tbN(a[a.length - 1].sl, a[a.length - 1].ngay_ban)}/ngày <i className="dbc-ghi">(TB trên ngày có bán)</i></> });
    }
    if (d.pv?.la && coBan.length > 1) {
      const xh = [...coBan].sort((x, y) => y.sl - x.sl);
      const i = xh.findIndex((x) => x.k === d.pv.k);
      if (i >= 0) ds.push({ loai: i < xh.length / 3 ? 'tot' : i >= (xh.length * 2) / 3 ? 'xau' : 'tt', ic: IcTeam, txt: <>Đứng thứ <b>{i + 1}/{xh.length}</b> trong {d.pv?.ss_ten || 'nhóm cùng cấp'} · TB nhóm {tbN(coBan.reduce((a, x) => a + x.sl, 0) / coBan.length, n)}/ngày/đơn vị</> });
    }
    const ngs = Object.entries(kNg).filter(([, v]) => v > 0);
    if (ngs.length > 1 && !ng) ds.push({ loai: 'tt', ic: IcBox, txt: <>Cơ cấu ngành: {ngs.map(([g2, v], i) => <span key={g2}>{i ? ' · ' : ''}{NG_TEN[g2]} <b>{ptTxt(v, k.sl)}</b></span>)}</> });
    const sz = (d.size || []).filter((r) => r[1] > 0).sort((a, b) => b[1] - a[1]);
    const tsz = sz.reduce((a, r) => a + r[1], 0);
    if (sz.length > 1) ds.push({ loai: 'tt', ic: IcBox, txt: <>Size <b>{sz.slice(0, 2).map((r) => r[0]).join(' + ')}</b> chiếm <b>{ptTxt(sz[0][1] + sz[1][1], tsz)}</b> — {sz.slice(0, 4).map((r) => `${r[0]} ${ptTxt(r[1], tsz)}`).join(' · ')}</> });
    const gio = [...(d.gio || [])].sort((a, b) => b[1] - a[1])[0];
    const tg = (d.gio || []).reduce((a, r) => a + +r[1], 0);
    if (gio && tg > 0) ds.push({ loai: 'tt', ic: IcClock, txt: <>Giờ bán mạnh nhất <b>{gio[0]}h–{+gio[0] + 1}h</b> ({ptTxt(gio[1], tg)} số bán)</> });
    if (k.tra > 0) ds.push({ loai: k.tra > k.sl * 0.03 ? 'xau' : 'tt', ic: IcAlert, txt: <>Khách trả <b>{fmt(k.tra)}</b> cái ({ptTxt(k.tra, k.sl + k.tra)} số bán) — đã trừ khỏi số bán</> });
    return ds;
  }, [d, sp, dv, k, k0, n, co0, cap, ng, ssTen]);   // eslint-disable-line react-hooks/exhaustive-deps

  const khoiGia = <CoCauGia d={d} k={k} n={n} n0={n0} co0={co0} laDs={laDs} locGia={locGia} setLocGia={setLocGia} />;
  return (
    <div className="tts-tq bh-ban">
      {/* ===== số chính ===== */}
      <div className="dbc-kpi bh-kpi6">
        <TheSo nhan={'Bán ra' + (ng ? ' · ' + NG_TEN[ng] : '')} goiY="Số lượng bán ròng (đã trừ khách trả; không tính túi / bao bì tặng 0đ)"
          so={fmt(k.sl)} dv="cái" tb={tbN(k.sl, n)} dvTb="cái/ngày" moi={tb(k.sl)} cu={tb0(k0.sl)} co={co0}
          tach={ng ? [[fmt(k.so_dv), 'đơn vị bán']] : [kNg.BH ? [fmt(kNg.BH), 'mũ BH'] : null, kNg.NV ? [fmt(kNg.NV), 'nón vải'] : null, kNg.PK ? [fmt(kNg.PK), 'phụ kiện'] : null]} />
        <TheSo nhan="Doanh thu" goiY="Cửa hàng / đội sale: giá trên phiếu × SL · TikTok: giá niêm yết − shop giảm · Nhanh: thành tiền dòng"
          so={tien(k.dt)} tb={tbTien(k.dt, n)} dvTb="/ngày" moi={tb(k.dt)} cu={tb0(k0.dt)} co={co0}
          tach={[[k0.dt > 0 && co0 ? tien(k0.dt) : '—', 'kỳ so sánh']]} />
        <TheSo nhan="Đơn hàng" goiY="Số đơn có bán (1 đơn nhiều sản phẩm tính 1)" so={fmt(k.don)} dv="đơn" tb={tbN(k.don, n)} dvTb="đơn/ngày"
          moi={tb(k.don)} cu={tb0(k0.don)} co={co0} tach={[[k.don ? (k.sl / k.don).toLocaleString('vi', { maximumFractionDigits: 2 }) : '—', 'cái/đơn'], [k.don ? tien(k.dt / k.don) : '—', '/đơn']]} />
        <TheSo nhan="Giá bán TB" goiY="Doanh thu ÷ số lượng" so={giaTron(giaTb)} dv="đ/cái" moi={giaTb} cu={giaTb0} co={co0 && giaTb0 > 0}
          tach={[[co0 && giaTb0 ? giaTron(giaTb0) : '—', 'kỳ so sánh']]} />
        <TheSo nhan={'Số ' + CAP_TEN[cap].toLowerCase() + ' bán'} goiY={'Số ' + CAP_TEN[cap].toLowerCase() + ' có bán trong kỳ'} so={fmt(k.so_ma)}
          moi={k.so_ma} cu={k0.so_ma} co={co0} tach={[[k.so_ma ? (k.sl / k.so_ma).toLocaleString('vi', { maximumFractionDigits: 1 }) : '—', 'cái/mã'], [fmt(k.so_dv), 'đơn vị bán']]} />
        <TheSo nhan="Hàng trả" goiY="Số khách trả lại trong kỳ (đã trừ khỏi số bán)" so={fmt(k.tra)} dv="cái" tb={tbN(k.tra, n)} dvTb="cái/ngày"
          moi={tb(k.tra)} cu={tb0(k0.tra)} co={co0 && k0.tra > 0} nguoc canh={k.tra > k.sl * 0.03}
          tach={[[ptTxt(k.tra, k.sl + k.tra), 'tỷ lệ trả'], [fmt(k.ngay_ban) + '/' + (L.nd || L.n), 'ngày có bán']]} />
      </div>

      {laDs && khoiGia}

      {/* ===== diễn biến + điểm nhấn ===== */}
      <div className="bh-luoi-21">
        <Khung tieu={L.n === 1 ? `Bán theo giờ · ${ngayVN(L.tu)}` : 'Diễn biến theo ngày'}
          phu={L.n === 1 ? 'cột hồng = giờ bán mạnh nhất' : `cột = kỳ này · nét xám = ${ssTen.toLowerCase()} · nét vàng = TB/ngày`}>
          {L.n === 1 ? <BdCot ds={dsGio(d.gio)}
            nhanHop={(x) => `${x.k}h – ${x.k + 1}h`} cao={230} aria="Bán theo giờ" />
            : <BdNgay ds={ngayDu} ds0={ngay0} nd={n} nhanKySs={ssTen} />}
        </Khung>
        <Khung tieu="Điểm nhấn" phu="tự rút ra từ số trong kỳ" cls="dbc-diem">
          {diem.length ? <ul>{diem.map((x, i) => { const Ic = x.ic; return <li key={i} className={x.loai}><Ic /><span>{x.txt}</span></li>; })}</ul>
            : <div className="tts-khung-trong odn-phu">Chưa có gì nổi bật</div>}
        </Khung>
      </div>

      {!laDs && khoiGia}

      {/* ===== cơ cấu ngành · nhóm hàng · kênh ===== */}
      <div className="bh-luoi-3">
        <CoCauNganh d={d} k={k} n={n} n0={n0} co0={co0} />
        <CoCauN3 d={d} k={k} n={n} n0={n0} co0={co0} />
        {(d.kenh || []).length > 1 ? <CoCauKenh d={d} k={k} n={n} n0={n0} co0={co0} /> : <CoCauSize d={d} />}
      </div>

      {/* ===== so sánh đơn vị ===== */}
      {dv.length > 0 && <SoSanhDv d={d} dv={dv} n={n} n0={n0} co0={co0} cay={cay} chonPv={chonPv} moSp={moSp} />}

      {/* ===== sản phẩm ===== */}
      <BangSp d={d} sp={sp} k={k} n={n} n0={n0} co0={co0} cap={cap} moSp={moSp} locGia={locGia} setLocGia={setLocGia} />

      {/* ===== giờ · thứ · size / tỉnh ===== */}
      <div className="bh-luoi-3">
        {L.n > 1 && <Khung tieu="Giờ bán" phu="TB / ngày theo từng giờ">
          <BdCot ds={dsGio(d.gio, n)}
            dinhDang={(v) => tbN(v, 1)} nhanHop={(x) => `${x.k}h – ${x.k + 1}h · TB/ngày`} cao={170} aria="Giờ bán" /></Khung>}
        {L.n >= 7 && <ThuTrongTuan d={d} L={L} />}
        {(d.kenh || []).length > 1 && <CoCauSize d={d} />}
        {(d.tinh || []).length > 0 && <Khung tieu="Tỉnh / thành mua nhiều" phu="đơn online có địa chỉ">
          <div className="bh-dt-ds">{(d.tinh || []).slice(0, 10).map((r) => (
            <DongThanh key={r[0]} ten={r[0]} v={+r[1]} max={+d.tinh[0][1]} so={fmt(r[1])} ty={ptTxt(+r[1], (d.tinh || []).reduce((a, x) => a + +x[1], 0))} />))}</div>
        </Khung>}
      </div>
    </div>
  );
}

/* ================= CƠ CẤU MỨC GIÁ ================= */
function CoCauGia({ d, k, n, n0, co0, laDs, locGia, setLocGia }) {
  const goc = d.gia || [];
  const [kieu, setKieu] = useState(() => (nenGopKhoang(goc) ? 'khoang' : 'dung'));
  const ds = useMemo(() => {
    if (kieu === 'dung') return goc.map((r) => ({ k: r[0], ten: giaTxt(r[0]), sl: +r[1], dt: +r[2], so_ma: +r[3], sl0: +r[4], so_dv: +r[5], f: (g) => g === r[0] }));
    const m = new Map();
    goc.forEach((r) => {
      const i = khoangCua(r[0]); const o = m.get(i) || { k: i, ten: KHOANG[i][2], sl: 0, dt: 0, so_ma: 0, sl0: 0, so_dv: 0, f: (g) => khoangCua(g) === i };
      o.sl += +r[1]; o.dt += +r[2]; o.so_ma += +r[3]; o.sl0 += +r[4]; o.so_dv = Math.max(o.so_dv, +r[5]); m.set(i, o);
    });
    return [...m.values()].sort((a, b) => a.k - b.k);
  }, [goc, kieu]);
  const hien = ds.filter((x) => x.sl !== 0 || x.sl0 !== 0);
  const max = Math.max(1, ...hien.map((x) => x.sl));
  return (
    <Khung tieu={'Cơ cấu theo mức giá' + (laDs ? ' · đội sale' : '')} phu={kieu === 'dung' ? 'giá bán thật trên từng phiếu / đơn (làm tròn 10.000đ) · bấm 1 mức để lọc sản phẩm' : 'gộp theo khoảng giá · bấm 1 khoảng để lọc sản phẩm'}
      cls="bh-gia" them={<div className="tss-seg nho">{[['dung', 'Từng mức giá'], ['khoang', 'Khoảng giá']].map(([kk, t]) => (
        <button key={kk} className={kieu === kk ? 'on' : ''} onClick={() => setKieu(kk)}>{t}</button>))}</div>}>
      <ThanhCoCau phan={hien.map((x, i) => ({ k: x.k, ten: x.ten, v: x.sl, mau: mauGia(i, hien.length) }))} cao={18} />
      <div className="odn-bang-khung dbc-bang-khung trong">
        <table className="odn-bang dbc-bang bh-bang">
          <thead><tr><th>Mức giá</th><th className="g">Số lượng</th><th className="g">% SL</th><th className="g">TB / ngày</th>{co0 && <th className="g">So kỳ trước</th>}
            <th className="so">Doanh thu</th><th className="g">% DT</th><th className="g">Số mã</th><th className="g">Đơn vị bán</th></tr></thead>
          <tbody>{hien.map((x, i) => (
            <tr key={x.k} className={locGia?.ten === x.ten ? 'on' : ''} onClick={() => setLocGia(locGia?.ten === x.ten ? null : { ten: x.ten, f: x.f })}>
              <td><span className="bh-gia-ten"><i style={{ background: mauGia(i, hien.length) }} /><b>{x.ten}</b></span></td>
              <td className="g"><span className="dbc-cot-so"><i style={{ width: (Math.max(0, x.sl) / max) * 100 + '%' }} /><b>{fmt(x.sl)}</b></span></td>
              <td className="g"><b>{ptTxt(x.sl, k.sl)}</b></td><td className="g dbc-tbn">{tbN(x.sl, n)}</td>
              {co0 && <td className="g"><Lech moi={x.sl / n} cu={n0 ? x.sl0 / n0 : 0} /></td>}
              <td className="so">{tien(x.dt)}</td><td className="g">{ptTxt(x.dt, k.dt)}</td><td className="g">{fmt(x.so_ma)}</td><td className="g">{fmt(x.so_dv)}</td>
            </tr>))}
            {!hien.length && <tr><td colSpan={9} className="odn-trong">Chưa có số</td></tr>}</tbody>
          {hien.length > 1 && <tfoot><tr><td><b>Tổng</b></td><td className="g"><b>{fmt(k.sl)}</b></td><td className="g">100%</td><td className="g dbc-tbn">{tbN(k.sl, n)}</td>
            {co0 && <td className="g" />}<td className="so"><b>{tien(k.dt)}</b></td><td className="g">100%</td><td className="g" /><td className="g" /></tr></tfoot>}
        </table>
      </div>
    </Khung>
  );
}

/* ================= CƠ CẤU NGÀNH / NHÓM HÀNG / KÊNH / SIZE ================= */
function CoCauNganh({ d, k, n, n0, co0 }) {
  const ds = (d.ng || []).map((r) => ({ k: r[0], sl: +r[1], dt: +r[2], sl0: +r[3], dt0: +r[4], so_ma: +r[5] })).filter((x) => x.sl || x.sl0);
  const max = Math.max(1, ...ds.map((x) => x.sl));
  return (
    <Khung tieu="Theo ngành" phu="số lượng · % số lượng · % doanh thu">
      <ThanhCoCau phan={ds.map((x) => ({ k: x.k, ten: NG_TEN[x.k] || x.k, v: x.sl, mau: NG_MAU[x.k] || '#8A94A8' }))} />
      <div className="bh-dt-ds">{ds.map((x) => (
        <DongThanh key={x.k} ten={NG_TEN[x.k] || x.k} phu={`${fmt(x.so_ma)} mã · DT ${tien(x.dt)} (${ptTxt(x.dt, k.dt)})`} v={x.sl} max={max} mau={NG_MAU[x.k]}
          so={fmt(x.sl)} ty={ptTxt(x.sl, k.sl)} lech={co0 ? <Lech moi={x.sl / n} cu={n0 ? x.sl0 / n0 : 0} /> : null} />))}</div>
    </Khung>
  );
}
function CoCauN3({ d, k, n, n0, co0 }) {
  const [het, setHet] = useState(false);
  const ds = (d.n3 || []).map((r) => ({ k: r[0], ng: r[1], sl: +r[2], dt: +r[3], sl0: +r[4], so_ma: +r[5] }));
  const max = Math.max(1, ...ds.map((x) => x.sl));
  const hien = het ? ds : ds.slice(0, 10);
  return (
    <Khung tieu="Theo nhóm hàng" phu={`${ds.length} nhóm · TB/ngày`} them={ds.length > 10 ? <button className="tts-link" onClick={() => setHet((x) => !x)}>{het ? 'Thu gọn' : 'Xem đủ'}</button> : null}>
      <div className="bh-dt-ds">{hien.map((x) => (
        <DongThanh key={x.k} ten={x.k} phu={`${fmt(x.so_ma)} mã · TB ${tbN(x.sl, n)}/ngày · DT ${tien(x.dt)}`} v={x.sl} max={max} mau={NG_MAU[x.ng] || '#8A94A8'}
          so={fmt(x.sl)} ty={ptTxt(x.sl, k.sl)} lech={co0 ? <Lech moi={x.sl / n} cu={n0 ? x.sl0 / n0 : 0} /> : null} />))}</div>
    </Khung>
  );
}
function CoCauKenh({ d, k, n, n0, co0 }) {
  const ds = (d.kenh || []).map((r) => ({ k: r[0], sl: +r[1], dt: +r[2], sl0: +r[3] })).filter((x) => x.sl || x.sl0);
  const max = Math.max(1, ...ds.map((x) => x.sl));
  return (
    <Khung tieu="Theo kênh bán" phu="% số lượng · doanh thu">
      <ThanhCoCau phan={ds.map((x) => ({ k: x.k, ten: tenNhom(x.k), v: x.sl, mau: mauNhom(x.k) }))} chu={false} />
      <div className="bh-dt-ds">{ds.map((x) => (
        <DongThanh key={x.k} ten={tenNhom(x.k)} phu={`TB ${tbN(x.sl, n)}/ngày · DT ${tien(x.dt)} (${ptTxt(x.dt, k.dt)})`} v={x.sl} max={max} mau={mauNhom(x.k)}
          so={fmt(x.sl)} ty={ptTxt(x.sl, k.sl)} lech={co0 ? <Lech moi={x.sl / n} cu={n0 ? x.sl0 / n0 : 0} /> : null} />))}</div>
    </Khung>
  );
}
function CoCauSize({ d }) {
  const ds = (d.size || []).filter((r) => +r[1] > 0).sort((a, b) => thuSize(a[0]) - thuSize(b[0]));
  const tong = ds.reduce((a, r) => a + +r[1], 0);
  return (
    <Khung tieu="Cơ cấu size" phu={`${fmt(tong)} cái có size`}>
      {tong > 0 ? (<>
        <ThanhCoCau phan={ds.map((r) => ({ k: r[0], ten: r[0], v: +r[1], mau: mauSize(r[0]) }))} chu={false} />
        <div className="dbc-size-ds">{ds.map((r) => (
          <div key={r[0]}><i style={{ background: mauSize(r[0]) }} /><b>{r[0]}</b><span>{ptTxt(+r[1], tong)}</span><em>{fmt(r[1])} cái{+r[2] > 0 ? ` · kỳ trước ${fmt(r[2])}` : ''}</em></div>))}</div>
      </>) : <div className="tts-khung-trong odn-phu">Không có mã có size</div>}
    </Khung>
  );
}
function ThuTrongTuan({ d, L }) {
  // số lần mỗi thứ xuất hiện trong kỳ (tính tới hôm nay) để ra TB / thứ
  const dem = Array(8).fill(0);
  const a = new Date(L.tu + 'T00:00:00');
  for (let i = 0; i < (L.nd || L.n); i++) { const x = new Date(a); x.setDate(a.getDate() + i); dem[x.getDay() || 7] += 1; }
  const ds = [1, 2, 3, 4, 5, 6, 7].map((t) => { const r = (d.thu || []).find((x) => +x[0] === t); return { k: t, nhan: THU_NGAN[t], v: r ? +r[1] / Math.max(1, dem[t]) : 0, phu: ['Số lần trong kỳ', dem[t]] }; });
  return (
    <Khung tieu="Theo thứ trong tuần" phu="TB mỗi thứ (cột hồng = mạnh nhất)">
      <BdCot ds={ds} dinhDang={(v) => tbN(v, 1)} nhanHop={(x) => THU[x.k] + ' · TB'} cao={170} aria="Bán theo thứ" />
    </Khung>
  );
}

/* ================= SO SÁNH ĐƠN VỊ ================= */
function SoSanhDv({ d, dv, n, n0, co0, cay, chonPv, moSp }) {
  const [xem, setXem] = useState('bang');
  const P = d.pv || {};
  const spm = d.spm || {};
  const giaTop = useMemo(() => [...(d.gia || [])].sort((a, b) => b[1] - a[1]).slice(0, 8).map((r) => r[0]).sort((a, b) => a - b), [d]);
  const dvg = useMemo(() => { const m = {}; (d.dvg || []).forEach(([k, g, s]) => { (m[k] = m[k] || {})[g] = +s; }); return m; }, [d]);
  const dvng = useMemo(() => { const m = {}; (d.dvng || []).forEach(([k, g, s]) => { (m[k] = m[k] || {})[g] = +s; }); return m; }, [d]);
  // đơn vị chưa bán trong kỳ (đội / cửa hàng đang hoạt động không có dòng nào)
  const chuaBan = useMemo(() => {
    if (!cay) return [];
    const co = new Set(dv.map((x) => x.k));
    const capK = P.la ? P.cha : P.k;
    let ds = [];
    if (capK === 'ds') ds = (cay.doi || []).filter((r) => r[2]).map((r) => ['ds:' + r[0], r[1]]);
    else if (String(capK).startsWith('ch:kv:')) ds = ((cay.kv || []).find((r) => 'ch:kv:' + r[0] === capK)?.[1] || []).filter((r) => r[2]).map((r) => ['ch:' + r[0], r[1]]);
    return ds.filter(([k2]) => !co.has(k2));
  }, [cay, dv, P]);
  const rows = useMemo(() => dv.map((x) => ({ ...x, tb: x.sl / Math.max(1, n), tb0: n0 ? x.sl0 / n0 : 0, tbBan: x.sl / Math.max(1, x.ngay_ban),
    caiDon: x.don ? x.sl / x.don : 0, giaTb: x.sl > 0 ? x.dt / x.sl : 0, moi: !(x.sl0 > 0) && x.sl > 0 })), [dv, n, n0]);
  const [sx, th] = useSap(rows, { k: 'sl', d: -1 });
  const tong = rows.reduce((a, x) => a + x.sl, 0), tongDt = rows.reduce((a, x) => a + x.dt, 0), tong0 = rows.reduce((a, x) => a + x.sl0, 0);
  const max = Math.max(1, ...rows.map((x) => x.sl));
  const capTen = { g: 'nhóm', kv: 'khu vực', chd: 'cửa hàng', dsd: 'đội', onb: 'kênh online', tts: 'nhóm ID', ttc: 'ID', nhc: 'kênh' }[(P.la ? null : P.cap)] || 'đơn vị';
  const dn = d.dvn || {};
  const nhanNgay = useMemo(() => { const s = new Set(); Object.values(dn).forEach((a) => a.forEach((r) => s.add(r[0]))); return [...s].sort(); }, [dn]);
  const chuoi = useMemo(() => rows.filter((x) => dn[x.k]).slice(0, 8).map((x, i) => {
    const m = Object.fromEntries(dn[x.k].map((r) => [r[0], +r[1]]));
    return { k: x.k, ten: x.ten, mau: x.k === P.k ? 'var(--magenta)' : mauDv(x.k, i), y: nhanNgay.map((t) => m[t] || 0) };
  }), [rows, dn, nhanNgay, P.k]);
  return (
    <Khung tieu={P.la ? `So với các ${capTen} cùng cấp` : `So sánh theo ${capTen}`}
      phu={`${rows.length} ${capTen} có bán${chuaBan.length ? ` · ${chuaBan.length} chưa bán` : ''}${chonPv ? ' · bấm 1 dòng để xem riêng' : ''}`}
      them={nhanNgay.length > 1 ? <div className="tss-seg nho">{[['bang', 'Bảng'], ['bd', 'Theo ngày']].map(([kk, t]) => (
        <button key={kk} className={xem === kk ? 'on' : ''} onClick={() => setXem(kk)}>{t}</button>))}</div> : null}>
      {xem === 'bd' && chuoi.length ? <BieuDoDuong nhan={nhanNgay} chuoi={chuoi} dinhDang={(v) => fmt(Math.round(v))} nhanX={(t, du) => (du ? ngayVN(t) : ddmm(t))}
        aria="Số bán theo ngày của các đơn vị" /> : (
        <div className="odn-bang-khung dbc-bang-khung trong">
          <table className="odn-bang dbc-bang bh-bang">
            <thead><tr>
              <th className="stt">#</th>{th('ten', capTen[0].toUpperCase() + capTen.slice(1))}{th('sl', 'Bán', 'g')}{th('tb', 'TB / ngày', 'g')}{co0 && th('tb0', 'So kỳ trước', 'g')}
              <th className="g">Tỷ trọng</th>{th('dt', 'Doanh thu', 'so')}{th('don', 'Đơn', 'g')}{th('caiDon', 'Cái / đơn', 'g')}{th('giaTb', 'Giá TB', 'so')}
              {th('so_ma', 'Số mã', 'g')}{th('ngay_ban', 'Ngày có bán', 'g')}<th>Bán chạy nhất</th><th className="g">Cơ cấu giá</th><th className="g">Ngành</th>
            </tr></thead>
            <tbody>
              {sx.map((x, i) => {
                const g = dvg[x.k] || {}; const tg = giaTop.reduce((a, gg) => a + (g[gg] || 0), 0);
                const ngx = dvng[x.k] || {}; const tn = Object.values(ngx).reduce((a, v) => a + Math.max(0, v), 0);
                return (
                  <tr key={x.k} className={x.k === P.k ? 'on' : ''} onClick={chonPv && x.k !== P.k ? () => chonPv(x.k) : undefined}>
                    <td className="stt">{i < 3 && x.sl > 0 ? <span className={'dbc-hang h' + (i + 1)}>{i + 1}</span> : i + 1}</td>
                    <td><b>{x.ten}</b>{x.k === P.k && <span className="dbc-moi">đang xem</span>}{x.moi && <span className="dbc-moi">mới</span>}{x.so_con > 1 && <small className="bh-phu"> · {x.so_con} đơn vị</small>}</td>
                    <td className="g"><span className="dbc-cot-so"><i style={{ width: (Math.max(0, x.sl) / max) * 100 + '%' }} /><b>{fmt(x.sl)}</b></span></td>
                    <td className="g dbc-tbn">{tbN(x.sl, n)}</td>
                    {co0 && <td className="g">{x.sl0 > 0 ? <Lech moi={x.tb} cu={x.tb0} /> : <span className="odn-phu">—</span>}</td>}
                    <td className="g">{ptTxt(x.sl, tong)}</td>
                    <td className="so">{tien(x.dt)}</td><td className="g">{fmt(x.don)}</td>
                    <td className="g">{x.caiDon ? x.caiDon.toLocaleString('vi', { maximumFractionDigits: 2 }) : '—'}</td>
                    <td className="so">{giaTron(x.giaTb)}</td><td className="g">{fmt(x.so_ma)}</td><td className="g">{x.ngay_ban}/{n}</td>
                    <td>{x.top ? <button className="bh-top" onClick={(e) => { e.stopPropagation(); moSp(x.top); }}>
                      <AnhSp url={spm[x.top]?.[0]} ma={x.top} co={24} /><span>{x.top}</span><em>{fmt(x.top_s)}</em></button> : '—'}</td>
                    <td className="g">{tg > 0 ? <span className="bh-mini" title={giaTop.filter((gg) => g[gg] > 0).map((gg) => `${giaTxt(gg)}: ${fmt(g[gg])} (${ptTxt(g[gg], tg)})`).join('\n')}>
                      {giaTop.map((gg, j) => (g[gg] > 0 ? <i key={gg} style={{ width: (g[gg] / tg) * 100 + '%', background: mauGia(j, giaTop.length) }} /> : null))}</span> : '—'}</td>
                    <td className="g">{tn > 0 ? <span className="bh-mini" title={Object.entries(ngx).map(([a, v]) => `${NG_TEN[a] || a}: ${fmt(v)} (${ptTxt(v, tn)})`).join('\n')}>
                      {['BH', 'NV', 'PK'].map((a) => (ngx[a] > 0 ? <i key={a} style={{ width: (ngx[a] / tn) * 100 + '%', background: NG_MAU[a] }} /> : null))}</span> : '—'}</td>
                  </tr>);
              })}
              {chuaBan.map(([k2, t]) => (
                <tr key={k2} className="bh-chua" onClick={chonPv ? () => chonPv(k2) : undefined}>
                  <td className="stt">—</td><td><b>{t}</b> <span className="bh-the-do">chưa bán</span></td>
                  <td className="g">0</td><td className="g">0</td>{co0 && <td className="g" />}<td className="g" /><td className="so" /><td className="g" /><td className="g" /><td className="so" />
                  <td className="g" /><td className="g">0/{n}</td><td /><td className="g" /><td className="g" />
                </tr>))}
            </tbody>
            <tfoot><tr><td className="stt" /><td><b>Tổng</b> · {rows.length} {capTen}</td><td className="g"><b>{fmt(tong)}</b></td><td className="g dbc-tbn">{tbN(tong, n)}</td>
              {co0 && <td className="g"><Lech moi={tong / n} cu={n0 ? tong0 / n0 : 0} /></td>}<td className="g">100%</td><td className="so"><b>{tien(tongDt)}</b></td>
              <td className="g">{fmt(rows.reduce((a, x) => a + x.don, 0))}</td><td className="g" /><td className="so">{giaTron(tong > 0 ? tongDt / tong : 0)}</td>
              <td className="g" /><td className="g" /><td /><td className="g" /><td className="g" /></tr></tfoot>
          </table>
        </div>)}
      {giaTop.length > 1 && xem === 'bang' && <div className="bh-chu-gia">Cơ cấu giá: {giaTop.map((gg, j) => <span key={gg}><i style={{ background: mauGia(j, giaTop.length) }} />{giaTxt(gg)}</span>)}</div>}
    </Khung>
  );
}

/* ================= SẢN PHẨM ================= */
const LOC_SP = [['chay', 'Bán chạy'], ['cham', 'Bán ít nhất'], ['tang', 'Tăng mạnh'], ['giam', 'Giảm mạnh'], ['moi', 'Mới có bán']];
function BangSp({ d, sp, k, n, n0, co0, cap, moSp, locGia, setLocGia }) {
  const [loc, setLoc] = useState('chay');
  const [q, setQ] = useState('');
  const nb = Math.min(12, d.L?.n || 1);
  const tim = q.trim().toLowerCase();
  const tong = k.sl || 1;
  const ds = useMemo(() => {
    let a = sp.map((x) => ({ ...x, tb: x.sl / Math.max(1, n), tb0: n0 ? x.sl0 / n0 : 0, chenh: x.sl - x.sl0 }));
    if (locGia) a = a.filter((x) => locGia.f(x.g));
    if (tim) a = a.filter((x) => (x.k + ' ' + (x.n3 || '') + ' ' + (x.ten || '')).toLowerCase().includes(tim));
    if (loc === 'cham') a = a.filter((x) => x.sl > 0).sort((x, y) => x.sl - y.sl);
    else if (loc === 'tang') a = a.filter((x) => x.chenh > 0).sort((x, y) => y.chenh - x.chenh);
    else if (loc === 'giam') a = a.filter((x) => x.chenh < 0).sort((x, y) => x.chenh - y.chenh);
    else if (loc === 'moi') a = a.filter((x) => x.sl > 0 && !(x.sl0 > 0));
    else a = a.filter((x) => x.sl > 0);
    let lk = 0;
    return a.map((x) => { lk += Math.max(0, x.sl); return { ...x, lk }; });
  }, [sp, n, n0, locGia, tim, loc]);
  const [rows, th] = useSap(ds, { k: '_', d: 1 });
  const [hien, chan] = useHienDan(rows, 120);
  const max = Math.max(1, ...ds.map((x) => x.sl));
  return (
    <Khung tieu={`Sản phẩm · theo ${CAP_TEN[cap].toLowerCase()}`} phu={`${fmt(d.sp_n)} ${CAP_TEN[cap].toLowerCase()} có bán · bấm 1 dòng xem chi tiết bán + tồn từng đơn vị`}>
      <div className="dbc-cham-dau">
        <div className="tts-nhanh nho">{LOC_SP.filter(([kk]) => co0 || !['tang', 'giam', 'moi'].includes(kk)).map(([kk, t]) => (
          <button key={kk} className={loc === kk ? 'on' : ''} onClick={() => setLoc(kk)}>{t}</button>))}</div>
        <div className="bh-sp-cu">
          {locGia && <span className="bh-loc-gia">Mức giá {locGia.ten} <button onClick={() => setLocGia(null)} aria-label="Bỏ lọc giá">✕</button></span>}
          <label className="odn-tim bh-tim"><IcSearch /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm mã, nhóm hàng…" /></label>
        </div>
      </div>
      <div className="odn-bang-khung dbc-bang-khung">
        <table className="odn-bang dbc-bang bh-bang">
          <thead><tr>
            <th className="stt">#</th>{th('k', CAP_TEN[cap])}{th('sl', 'Bán', 'g')}{th('tb', 'TB / ngày', 'g')}{co0 && th('chenh', 'So kỳ trước', 'g')}
            <th className="g">Tỷ trọng</th>{loc === 'chay' && <th className="g" title="Cộng dồn từ dòng đầu — nhận ra nhóm mã làm nên 80% số bán">Lũy kế</th>}
            {th('dt', 'Doanh thu', 'so')}{th('giaTb', 'Giá bán TB', 'so')}{th('g', 'Mức giá chính', 'g')}{th('so_dv', 'Đơn vị bán', 'g')}
            <th className="g">Xu hướng</th>{cap !== 'ma' && <th className="g">Size</th>}{th('cuoi', 'Bán gần nhất', 'g')}
          </tr></thead>
          <tbody>
            {hien.map((x, i) => (
              <tr key={x.k} onClick={() => moSp(x.k)}>
                <td className="stt">{i + 1}</td>
                <td><span className="dbc-mau"><AnhSp url={x.h} ma={x.k} ten={x.n3} co={34} /><span><b>{x.k}</b><small>{x.n3 || x.ten || NG_TEN[x.ng] || ''}</small></span></span></td>
                <td className="g"><span className="dbc-cot-so"><i style={{ width: (Math.max(0, x.sl) / max) * 100 + '%' }} /><b>{fmt(x.sl)}</b></span>{x.tra > 0 && <small className="dbc-tra">trả {fmt(x.tra)}</small>}</td>
                <td className="g dbc-tbn">{tbN(x.sl, n)}</td>
                {co0 && <td className="g">{x.sl0 > 0 ? <><Lech moi={x.tb} cu={x.tb0} /><small className="bh-phu bh-kt">{fmt(x.sl0)}</small></> : <span className="dbc-moi">mới</span>}</td>}
                <td className="g">{ptTxt(x.sl, tong)}</td>
                {loc === 'chay' && <td className="g"><span className={'bh-lk' + (x.lk / tong <= 0.8 ? ' a' : '')}>{ptTxt(x.lk, tong)}</span></td>}
                <td className="so">{tien(x.dt)}</td><td className="so">{giaTron(x.giaTb)}</td><td className="g">{x.g != null ? giaTxt(x.g) : '—'}</td>
                <td className="g">{fmt(x.so_dv)}</td>
                <td className="g"><Spark o={x.spc} nb={nb} /></td>
                {cap !== 'ma' && <td className="g"><SizeThanh sz={x.spz} rong={118} /></td>}
                <td className="g">{lucTxt(x.cuoi)}</td>
              </tr>))}
            {!ds.length && <tr><td colSpan={14} className="odn-trong">Không có dòng nào</td></tr>}
          </tbody>
          {ds.length > 0 && <tfoot><tr><td className="stt" /><td><b>Tổng</b> · {fmt(ds.length)} dòng</td>
            <td className="g"><b>{fmt(ds.reduce((a, x) => a + x.sl, 0))}</b></td><td className="g dbc-tbn">{tbN(ds.reduce((a, x) => a + x.sl, 0), n)}</td>
            {co0 && <td className="g" />}<td className="g">{ptTxt(ds.reduce((a, x) => a + x.sl, 0), tong)}</td>{loc === 'chay' && <td className="g" />}
            <td className="so"><b>{tien(ds.reduce((a, x) => a + x.dt, 0))}</b></td><td className="so" /><td className="g" /><td className="g" /><td className="g" />
            {cap !== 'ma' && <td className="g" />}<td className="g" /></tr></tfoot>}
        </table>
        {chan}
      </div>
      {d.sp_n > sp.filter((x) => x.sl > 0).length && <div className="odn-phu bh-ghi">Đang có {fmt(sp.filter((x) => x.sl > 0).length)} / {fmt(d.sp_n)} {CAP_TEN[cap].toLowerCase()}: 500 bán chạy nhất + 120 bán ít nhất + 60 giảm mạnh nhất — tổng ở trên tính đủ mọi mã.</div>}
    </Khung>
  );
}
