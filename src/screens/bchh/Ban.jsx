// ============================================================================
// NEW - 3.180.1: mọi "mức giá" trong báo cáo = GIÁ NIÊM YẾT trong danh mục (SQL 323), không còn theo giá bán thật
// NEW - 3.180.0: BÁO CÁO HÀNG HÓA › HÀNG BÁN — THIẾT KẾ LẠI (fn_bc_ban + SQL 322)
//   Chỉ nói về HÀNG (số lượng, tỷ trọng, tăng giảm) — không doanh thu, không giá trị đơn.
//   1. Thẻ số: Tổng bán · Mũ bảo hiểm · Nón vải · Phụ kiện · Mẫu bán được · Giá bán TB / cái (kèm TB/ngày, tỷ trọng, ▲▼)
//      NEW - 3.194.0: bỏ thẻ Hàng trả (anh yêu cầu 12/12) → thay bằng Giá bán TB / cái (đội sale: giá sale TB)
//   2. Điểm nhấn: 1 dải thẻ ngắn (nhóm hàng / mẫu / màu / mức giá bán tốt nhất, tăng giảm mạnh nhất) — bấm là nhảy tới phần phân tích
//   3. Diễn biến theo ngày (cột xếp chồng theo ngành) + Tỷ trọng ngành / nhóm hàng
//   4. Cơ cấu theo mức giá: TÁCH RIÊNG mũ bảo hiểm | nón vải, đúng từng mức giá thật — bấm 1 mức để xem các mẫu ở mức đó
//   5. Phân tích hàng hóa: ngành › nhóm hàng › mức giá › mẫu (không màu) › mẫu + màu — bấm để đi sâu, tìm kiếm, hình lớn rê chuột phóng to
//   6. So sánh đơn vị (cửa hàng / đội / kênh) · Giờ · Thứ · Size · Kênh · Tỉnh
// ============================================================================
import { ChonNhom, nhomN3 } from '../bcdt/LocHang.jsx';
import { useMemo, useRef, useState } from 'react';
import { IcTrophy, IcSpark, IcTag, IcTeam, IcBox, IcSearch, IcPulse, IcAlert, IcGrid } from '../../lib/icons.jsx';
import { useSap, useHienDan } from '../../lib/bao-cao/thanhPhan.jsx';
import { BieuDoDuong } from '../../lib/bao-cao/bieuDo.jsx';
import {
  fmt, Lech, NG_TEN, NG_MAU, tenNhom, mauNhom, mauDv, giaTxt, tenGia, mauGia, ddmm, ngayVN, THU, THU_NGAN, tbN, ptTxt,
  thuSize, mauSize, TheSo, Khung, ThanhCoCau, DongThanh, BdNgay, BdCot, dsGio, Anh,
} from './chung.jsx';
import { docSp, docDv, docCay, gop, giaNganh, CAP_XEM, CAP_XEM_TEN } from './cay.js';

export { docSp, docDv };

const NG3 = ['BH', 'NV', 'PK'];
const boDau = (x) => String(x ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
const soTxt = (v, le = 1) => (Number(v) || 0).toLocaleString('vi', { maximumFractionDigits: le });

export default function Ban({ d, n, cay, chonPv, moSp, ssTen }) {
  const L = d.L || {};
  const k = d.k || {}, k0 = d.k0 || {};
  const co0 = !!d.co0;
  const n0 = co0 ? Math.max(1, Math.round((Date.parse(L.den0) - Date.parse(L.tu0)) / 864e5) + 1) : 0;
  const rows = useMemo(() => docCay(d), [d]);
  const sp = useMemo(() => docSp(d), [d]);
  const dv = useMemo(() => docDv(d), [d]);
  const kNg = k.ng || {}, kNg0 = k0.ng || {};
  const tb = (x) => (Number(x) || 0) / Math.max(1, n);
  const tb0 = (x) => (n0 ? (Number(x) || 0) / n0 : 0);

  // ----- các bảng gộp dùng nhiều nơi -----
  const theoN3 = useMemo(() => gop(rows, 'n3').sort((a, b) => b.sl - a.sl), [rows]);
  const theoMau = useMemo(() => gop(rows, 'mau').sort((a, b) => b.sl - a.sl), [rows]);
  const theoMm = useMemo(() => gop(rows, 'mm').sort((a, b) => b.sl - a.sl), [rows]);
  const soMau = theoMau.filter((x) => x.sl > 0).length, soMau0 = theoMau.filter((x) => x.sl0 > 0).length;
  const soMm = theoMm.filter((x) => x.sl > 0).length;
  const mauNg = (g) => theoMau.filter((x) => x.sl > 0 && x.ng === g).length;
  // NEW - 3.194.0: giá bán TB / cái theo ngành (doanh số ÷ số lượng)
  const gTbNg = useMemo(() => { const o = {}; ['BH', 'NV', 'PK'].forEach((g) => { const a = gop(rows.filter((r) => r.ng === g), 'n3'); const sl = a.reduce((s, x) => s + x.sl, 0);
    o[g] = sl > 0 ? a.reduce((s, x) => s + x.giaTb * x.sl, 0) / sl : 0; }); return o; }, [rows]);

  // ----- trạng thái phần phân tích (điểm nhấn / mức giá / tỷ trọng bấm vào sẽ đổi) -----
  const [pt, setPt] = useState({ ng: '', cap: 'n3', n3: null, g: null, q: '' });
  const refPt = useRef(null);
  const nhay = (o) => { setPt((x) => ({ ...x, n3: null, g: null, q: '', ...o })); requestAnimationFrame(() => refPt.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })); };

  // ----- diễn biến theo ngày -----
  const ngayDu = useMemo(() => {
    const m = Object.fromEntries((d.ngay || []).map((r) => [r[0], +r[1] || 0]));
    const mg = {}; (d.ngayng || []).forEach(([t, g, s]) => { (mg[t] = mg[t] || {})[g] = +s || 0; });
    const out = []; const a = new Date(L.tu + 'T00:00:00');
    for (let i = 0; i < (L.nd || L.n || 1); i++) { const x = new Date(a); x.setDate(a.getDate() + i); const s = x.toISOString().slice(0, 10); out.push({ n: s, sl: m[s] || 0, ngs: mg[s] || null }); }
    return out;
  }, [d, L]);
  const ngay0 = useMemo(() => {
    if (!co0) return [];
    const m = Object.fromEntries((d.ngay0 || []).map((r) => [r[0], +r[1] || 0]));
    const out = []; const a = new Date(L.tu0 + 'T00:00:00');
    for (let i = 0; i < L.n; i++) { const x = new Date(a); x.setDate(a.getDate() + i); const s = x.toISOString().slice(0, 10); out.push({ n: s, sl: m[s] || 0 }); }
    return out;
  }, [d, co0, L]);

  /* ---------- ĐIỂM NHẤN: tối đa 6 thẻ ngắn ---------- */
  const diem = useMemo(() => {
    const ds = [];
    const t = k.sl || 0;
    const n3 = theoN3[0], m = theoMau[0], mm = theoMm[0];
    if (n3?.sl > 0) ds.push({ loai: 'tt', Ic: IcBox, nhan: 'Nhóm hàng bán tốt nhất', chinh: n3.k, so: fmt(n3.sl), phu: `${ptTxt(n3.sl, t)} tổng bán · ${n3.soMau} mẫu`, bam: () => nhay({ ng: n3.ng, n3: n3.k, cap: 'mau' }) });
    if (m?.sl > 0) ds.push({ loai: 'tt', Ic: IcTrophy, nhan: 'Mẫu bán tốt nhất', chinh: m.k, so: fmt(m.sl), phu: `${ptTxt(m.sl, t)} · ${m.soMm} màu · ${giaTxt(m.g)}`, h: m.h, bam: () => moSp(m.k, 'mau') });
    if (mm?.sl > 0) ds.push({ loai: 'tt', Ic: IcSpark, nhan: 'Màu bán tốt nhất', chinh: mm.k, so: fmt(mm.sl), phu: `${ptTxt(mm.sl, t)} · TB ${tbN(mm.sl, n)}/ngày`, h: mm.h, bam: () => moSp(mm.k, 'mm') });
    const gia = ['BH', 'NV'].map((g) => { const a = giaNganh(rows, g).sort((x, y) => y.sl - x.sl)[0]; return a?.sl > 0 ? { ng: g, ...a } : null; }).filter(Boolean);
    if (gia.length) ds.push({ loai: 'tt', Ic: IcTag, nhan: tenGia(d.gds) + ' bán mạnh nhất', chinh: gia.map((x) => `${x.ng === 'BH' ? 'Mũ BH' : 'Nón vải'} ${giaTxt(x.g)}`).join(' · '),
      phu: gia.map((x) => `${fmt(x.sl)} cái (${ptTxt(x.sl, kNg[x.ng])} ${x.ng === 'BH' ? 'mũ BH' : 'nón vải'})`).join(' · '), bam: () => nhay({ ng: gia[0].ng, g: gia[0].g, cap: 'mau' }) });
    if (co0) {
      const a = theoMau.filter((x) => x.sl > 0 || x.sl0 > 0).map((x) => ({ ...x, c: tb(x.sl) - tb0(x.sl0) }));
      const len = [...a].sort((x, y) => y.c - x.c)[0], xuong = [...a].sort((x, y) => x.c - y.c)[0];
      if (len?.c > 0) ds.push({ loai: 'tot', Ic: IcPulse, nhan: 'Tăng mạnh nhất', chinh: len.k, so: '+' + tbN(len.c, 1), dvSo: '/ngày', phu: `${tbN(len.sl0, n0)} → ${tbN(len.sl, n)} cái/ngày`, h: len.h, bam: () => moSp(len.k, 'mau') });
      if (xuong?.c < 0) ds.push({ loai: 'xau', Ic: IcAlert, nhan: 'Giảm mạnh nhất', chinh: xuong.k, so: '−' + tbN(-xuong.c, 1), dvSo: '/ngày', phu: `${tbN(xuong.sl0, n0)} → ${tbN(xuong.sl, n)} cái/ngày`, h: xuong.h, bam: () => moSp(xuong.k, 'mau') });
    }
    const coBan = dv.filter((x) => x.sl > 0);
    if (ds.length < 6 && coBan.length > 1) {
      const a = [...coBan].sort((x, y) => y.sl - x.sl)[0];
      ds.push({ loai: 'tt', Ic: IcTeam, nhan: d.pv?.la ? 'Mạnh nhất cùng cấp' : 'Đơn vị bán mạnh nhất', chinh: a.ten, so: fmt(a.sl), phu: `TB ${tbN(a.sl, n)}/ngày · ${a.so_ma} mã`, bam: chonPv && a.k !== d.pv?.k ? () => chonPv(a.k) : null });
    }
    const gio = [...(d.gio || [])].sort((x, y) => y[1] - x[1])[0];
    const tg = (d.gio || []).reduce((s, r) => s + +r[1], 0);
    if (ds.length < 6 && gio && tg > 0) ds.push({ loai: 'tt', Ic: IcGrid, nhan: 'Giờ bán mạnh nhất', chinh: `${gio[0]}h – ${+gio[0] + 1}h`, so: ptTxt(gio[1], tg), phu: `${fmt(gio[1])} cái trong khung giờ này` });
    return ds.slice(0, 6);
  }, [rows, theoN3, theoMau, theoMm, dv, d, k, n, n0, co0]);   // eslint-disable-line react-hooks/exhaustive-deps

  const tong = k.sl || 0;
  const maxN3 = Math.max(1, ...theoN3.slice(0, 7).map((x) => x.sl));
  return (
    <div className="tts-tq bh-ban">
      {/* ===== 1. thẻ số ===== */}
      <div className="dbc-kpi bh-kpi6">
        <TheSo nhan="Tổng bán ra" goiY="Số lượng bán ròng (đã trừ khách trả; không tính túi / bao bì tặng 0đ)"
          so={fmt(k.sl)} dv="cái" tb={tbN(k.sl, n)} dvTb="cái/ngày" moi={tb(k.sl)} cu={tb0(k0.sl)} co={co0}
          tach={[[fmt(k.so_dv), 'đơn vị có bán'], [`${fmt(k.ngay_ban)}/${L.nd || L.n}`, 'ngày có bán']]} />
        {NG3.map((g) => (
          <TheSo key={g} nhan={NG_TEN[g]} goiY={`Số ${NG_TEN[g].toLowerCase()} bán ra · tỷ trọng trên tổng bán · bấm phần Phân tích bên dưới để xem từng mẫu`}
            so={fmt(kNg[g] || 0)} dv="cái" tb={tbN(kNg[g] || 0, n)} dvTb="cái/ngày" moi={tb(kNg[g])} cu={tb0(kNg0[g])} co={co0 && kNg0[g] > 0}
            tach={[[ptTxt(kNg[g] || 0, tong), 'tỷ trọng'], [fmt(mauNg(g)), 'mẫu']]} />))}
        <TheSo nhan="Mẫu bán được" goiY="Số mẫu (không tính màu) có bán trong kỳ" so={fmt(soMau)} dv="mẫu" nhanTb="Mẫu + màu" tb={fmt(soMm)} dvTb="mã màu"
          moi={soMau} cu={soMau0} co={co0} tach={[[soMau ? soTxt(tong / soMau) : '—', 'cái/mẫu'], [soMau ? soTxt(soMm / soMau) : '—', 'màu/mẫu']]} />
        <TheSo nhan={d.gds ? 'Giá sale TB / cái' : 'Giá bán TB / cái'} goiY="Doanh số ÷ số lượng bán ra — số tiền thu trung bình trên mỗi cái (đội sale: theo giá sale)"
          so={k.sl > 0 ? giaTxt(k.dt / k.sl) : '—'} moi={k.sl > 0 ? k.dt / k.sl : 0} cu={k0.sl > 0 ? k0.dt / k0.sl : 0} co={co0 && k0.sl > 0 && k.sl > 0}
          tach={['BH', 'NV'].map((g) => (gTbNg[g] > 0 ? [giaTxt(gTbNg[g]), NG_TEN[g].toLowerCase()] : null))} />
      </div>

      {/* ===== 2. điểm nhấn ===== */}
      {diem.length > 0 && (
        <div className="bh-dn" aria-label="Điểm nhấn">
          {diem.map((x, i) => { const Tag = x.bam ? 'button' : 'div'; return (
            <Tag key={i} className={'bh-dn-o ' + x.loai + (x.bam ? ' bam' : '')} onClick={x.bam || undefined}>
              <span className="bh-dn-nhan"><x.Ic />{x.nhan}</span>
              <span className="bh-dn-than">
                {x.h !== undefined && <Anh url={x.h} ma={x.chinh} co={46} />}
                <span className="bh-dn-chu"><b title={x.chinh}>{x.chinh}</b><small>{x.phu}</small></span>
                {x.so && <strong>{x.so}{x.dvSo && <i>{x.dvSo}</i>}</strong>}
              </span>
            </Tag>); })}
        </div>)}

      {/* ===== 3. diễn biến + tỷ trọng ===== */}
      <div className="bh-luoi-21 deu">
        <Khung tieu={L.n === 1 ? `Bán theo giờ · ${ngayVN(L.tu)}` : 'Số lượng bán theo ngày'}
          phu={L.n === 1 ? 'cột hồng = giờ bán mạnh nhất' : `nét xám = ${String(ssTen || '').toLowerCase()} · nét vàng = TB/ngày`}
          them={L.n > 1 ? <span className="bh-chu-ng">{NG3.filter((g) => kNg[g] > 0).map((g) => <em key={g}><i style={{ background: NG_MAU[g] }} />{NG_TEN[g]}</em>)}</span> : null}>
          {L.n === 1 ? <BdCot ds={dsGio(d.gio)} nhanHop={(x) => `${x.k}h – ${x.k + 1}h`} cao={250} aria="Bán theo giờ" />
            : <BdNgay ds={ngayDu} ds0={ngay0} nd={n} nhanKySs={ssTen} />}
        </Khung>
        <Khung tieu="Tỷ trọng hàng bán" phu="ngành · nhóm hàng — bấm để phân tích">
          <ThanhCoCau phan={NG3.map((g) => ({ k: g, ten: NG_TEN[g], v: kNg[g] || 0, mau: NG_MAU[g] }))} cao={18} />
          <div className="bh-dt-ds">{theoN3.filter((x) => x.sl > 0).slice(0, 7).map((x) => (
            <DongThanh key={x.k} ten={x.k} v={x.sl} max={maxN3} mau={NG_MAU[x.ng]} so={fmt(x.sl)} ty={ptTxt(x.sl, tong)}
              lech={co0 ? <Lech moi={tb(x.sl)} cu={tb0(x.sl0)} /> : null} onClick={() => nhay({ ng: x.ng, n3: x.k, cap: 'mau' })} />))}</div>
          {theoN3.filter((x) => x.sl > 0).length > 7 && <button className="tts-link bh-xem-du" onClick={() => nhay({ ng: '', cap: 'n3' })}>Xem đủ {theoN3.filter((x) => x.sl > 0).length} nhóm hàng ›</button>}
        </Khung>
      </div>

      {/* ===== 4. cơ cấu theo mức giá — tách riêng mũ bảo hiểm | nón vải ===== */}
      <div className="bh-luoi-2">
        {['BH', 'NV'].map((g) => <GiaNganh key={g} gds={d.gds} ng={g} rows={rows} tongNg={kNg[g] || 0} n={n} n0={n0} co0={co0} pt={pt} chon={(gia) => nhay({ ng: g, g: gia, cap: 'mau' })} />)}
      </div>

      {/* ===== 5. phân tích hàng hóa ===== */}
      <div ref={refPt} className="bh-neo" />
      <PhanTich gds={d.gds} rows={rows} sp={sp} pt={pt} setPt={setPt} tong={tong} n={n} n0={n0} co0={co0} moSp={moSp} nb={Math.min(12, L.n || 1)} />

      {/* ===== 6. so sánh đơn vị ===== */}
      {dv.length > 0 && <SoSanhDv d={d} dv={dv} n={n} n0={n0} co0={co0} cay={cay} chonPv={chonPv} moSp={moSp} rows={rows} />}

      {/* ===== giờ · thứ · size · kênh · tỉnh ===== */}
      <div className="bh-luoi-3">
        {L.n > 1 && <Khung tieu="Giờ bán" phu="TB / ngày theo từng giờ">
          <BdCot ds={dsGio(d.gio, n)} dinhDang={(v) => tbN(v, 1)} nhanHop={(x) => `${x.k}h – ${x.k + 1}h · TB/ngày`} cao={170} aria="Giờ bán" /></Khung>}
        {L.n >= 7 && <ThuTrongTuan d={d} L={L} />}
        <CoCauSize d={d} />
        {(d.kenh || []).length > 1 && <CoCauKenh d={d} tong={tong} n={n} n0={n0} co0={co0} />}
        {(d.tinh || []).length > 0 && <Khung tieu="Tỉnh / thành mua nhiều" phu="đơn online có địa chỉ">
          <div className="bh-dt-ds">{(d.tinh || []).slice(0, 8).map((r) => (
            <DongThanh key={r[0]} ten={r[0]} v={+r[1]} max={+d.tinh[0][1]} so={fmt(r[1])} ty={ptTxt(+r[1], (d.tinh || []).reduce((a, x) => a + +x[1], 0))} />))}</div>
        </Khung>}
      </div>
    </div>
  );
}

/* ================= 4. MỨC GIÁ CỦA 1 NGÀNH ================= */
function GiaNganh({ gds, ng, rows, tongNg, n, n0, co0, pt, chon }) {
  const [du, setDu] = useState(false);
  const ds = useMemo(() => giaNganh(rows, ng).filter((x) => x.sl !== 0 || x.sl0 !== 0), [rows, ng]);
  // mức giá lẻ (dưới 1% số bán của ngành — thường do giảm giá online) gom xuống cuối, bấm để mở
  const chinh = ds.filter((x) => x.sl / Math.max(1, tongNg) >= 0.01);
  const le = ds.filter((x) => !chinh.includes(x));
  const hien = du || chinh.length === 0 ? ds : chinh;
  const max = Math.max(1, ...ds.map((x) => x.sl));
  const slLe = le.reduce((a, x) => a + x.sl, 0), sl0Le = le.reduce((a, x) => a + x.sl0, 0);
  const manh = [...ds].sort((a, b) => b.sl - a.sl)[0];
  return (
    <Khung cls="bh-gia" tieu={<span className="bh-gia-tieu"><i style={{ background: NG_MAU[ng] }} />{tenGia(gds)} · {NG_TEN[ng]}</span>}
      phu={tongNg > 0 ? `${fmt(tongNg)} cái · ${chinh.length} mức giá chính${manh ? ` · mạnh nhất ${giaTxt(manh.g)}` : ''}` : 'chưa bán trong kỳ'}>
      {tongNg > 0 ? (<>
        <ThanhCoCau phan={hien.map((x, i) => ({ k: x.g, ten: giaTxt(x.g), v: x.sl, mau: mauGia(i, hien.length) }))} cao={14} chu={false} />
        <div className="bh-gia-bang" role="table" aria-label={'Mức giá ' + NG_TEN[ng]}>
          <div className="bh-gia-dau" role="row"><span>{tenGia(gds)}</span><span>Số lượng</span><span>Tỷ trọng</span><span>TB / ngày</span>{co0 && <span>So kỳ trước</span>}<span>Mẫu</span></div>
          {hien.map((x, i) => (
            <button key={x.g} role="row" className={'bh-gia-dong' + (pt.ng === ng && pt.g === x.g ? ' on' : '') + (manh && x.g === manh.g ? ' manh' : '')} onClick={() => chon(x.g)} title="Bấm để xem các mẫu ở mức giá này">
              <span className="bh-gia-ten"><i style={{ background: mauGia(i, hien.length) }} /><b>{giaTxt(x.g)}</b></span>
              <span className="bh-gia-sl"><i><u style={{ width: (Math.max(0, x.sl) / max) * 100 + '%', background: NG_MAU[ng] }} /></i><b>{fmt(x.sl)}</b></span>
              <span className="bh-gia-ty">{ptTxt(x.sl, tongNg)}</span>
              <span className="dbc-tbn">{tbN(x.sl, n)}</span>
              {co0 && <span>{x.sl0 > 0 ? <Lech moi={x.sl / Math.max(1, n)} cu={n0 ? x.sl0 / n0 : 0} /> : <em className="dbc-moi">mới</em>}</span>}
              <span>{fmt(x.soMau)}</span>
            </button>))}
          {!du && le.length > 0 && chinh.length > 0 && (
            <button role="row" className="bh-gia-dong le" onClick={() => setDu(true)}>
              <span className="bh-gia-ten"><i style={{ background: '#C9D1DC' }} /><b>{le.length} mức giá lẻ</b></span>
              <span className="bh-gia-sl"><i><u style={{ width: (Math.max(0, slLe) / max) * 100 + '%', background: '#C9D1DC' }} /></i><b>{fmt(slLe)}</b></span>
              <span className="bh-gia-ty">{ptTxt(slLe, tongNg)}</span><span className="dbc-tbn">{tbN(slLe, n)}</span>
              {co0 && <span>{sl0Le > 0 ? <Lech moi={slLe / Math.max(1, n)} cu={n0 ? sl0Le / n0 : 0} /> : null}</span>}<span className="tts-link">mở ra</span>
            </button>)}
          {du && le.length > 0 && <button className="tts-link bh-xem-du" onClick={() => setDu(false)}>Thu gọn — chỉ hiện mức giá chính</button>}
        </div>
      </>) : <div className="tts-khung-trong odn-phu">Chưa có {NG_TEN[ng].toLowerCase()} bán trong kỳ này</div>}
    </Khung>
  );
}

/* ================= 5. PHÂN TÍCH HÀNG HÓA (đi sâu nhiều cấp) ================= */
const SAP = [['chay', 'Bán chạy'], ['cham', 'Bán chậm'], ['tang', 'Tăng mạnh'], ['giam', 'Giảm mạnh'], ['moi', 'Mới có bán']];
function PhanTich({ gds, rows, sp, pt, setPt, tong, n, n0, co0, moSp, nb }) {
  const [sap, setSap] = useState('chay');
  const [mo, setMo] = useState(null);   // mẫu đang mở xem các màu
  const dat = (o) => { setPt((x) => ({ ...x, ...o })); setMo(null); };
  const tim = boDau(pt.q.trim()), n3s = useMemo(() => (pt.n3 ? [].concat(pt.n3) : []), [pt.n3]), dsN3 = useMemo(() => nhomN3(rows, (r) => r.sl), [rows]);   // 3.276.0: lọc được nhiều nhóm cấp 3
  const loc = useMemo(() => rows.filter((r) => (!pt.ng || r.ng === pt.ng) && (!n3s.length || n3s.includes(r.n3)) && (pt.g == null || r.g === pt.g)
    && (!tim || boDau(r.mm + ' ' + r.n3).includes(tim))), [rows, pt.ng, n3s, pt.g, tim]);
  const tongLoc = loc.reduce((a, r) => a + r.sl, 0);
  // NEW - 3.194.0: các mức giá trong phạm vi đang lọc (bỏ qua lọc giá) → hàng chọn giá + tỷ lệ từng giá; màu giá dùng chung cho thanh cơ cấu từng dòng
  const locKG = useMemo(() => rows.filter((r) => (!pt.ng || r.ng === pt.ng) && (!n3s.length || n3s.includes(r.n3)) && (!tim || boDau(r.mm + ' ' + r.n3).includes(tim))), [rows, pt.ng, n3s, tim]);
  const giaDs = useMemo(() => { const m = new Map(); locKG.forEach((r) => m.set(r.g, (m.get(r.g) || 0) + r.sl)); return [...m.entries()].filter((x) => x[1] > 0).sort((a, b) => a[0] - b[0]); }, [locKG]);
  const tongKG = giaDs.reduce((a, x) => a + x[1], 0);
  const mauCua = useMemo(() => Object.fromEntries(giaDs.map(([g], i) => [g, mauGia(i, giaDs.length)])), [giaDs]);
  const spMap = useMemo(() => Object.fromEntries(sp.map((x) => [x.k, x])), [sp]);
  const ds = useMemo(() => {
    let a = gop(loc, pt.cap).map((x) => ({ ...x, tb: x.sl / Math.max(1, n), tb0: n0 ? x.sl0 / n0 : 0 })).map((x) => ({ ...x, chenh: x.tb - x.tb0,
      ten: pt.cap === 'gia' ? giaTxt(+String(x.k).split('|')[1]) : x.k }));
    if (sap === 'cham') a = a.filter((x) => x.sl > 0).sort((x, y) => x.sl - y.sl);
    else if (sap === 'tang') a = a.filter((x) => x.chenh > 0).sort((x, y) => y.chenh - x.chenh);
    else if (sap === 'giam') a = a.filter((x) => x.chenh < 0).sort((x, y) => x.chenh - y.chenh);
    else if (sap === 'moi') a = a.filter((x) => x.sl > 0 && !(x.sl0 > 0)).sort((x, y) => y.sl - x.sl);
    else a = a.filter((x) => x.sl > 0).sort((x, y) => y.sl - x.sl);
    let lk = 0;
    return a.map((x, i) => { lk += Math.max(0, x.sl); return { ...x, lk, _: i }; });
  }, [loc, pt.cap, sap, n, n0]);
  const [sx, th] = useSap(ds, { k: '_', d: 1 });
  const [hien, chan] = useHienDan(sx, 100);
  const max = Math.max(1, ...ds.map((x) => x.sl));
  const cap = pt.cap;
  const coHinh = cap === 'mau' || cap === 'mm';
  const bam = (x) => {
    if (cap === 'n3') dat({ n3: x.k, ng: pt.ng || x.ng, cap: 'mau' });
    else if (cap === 'gia') dat({ g: +String(x.k).split('|')[1], ng: x.ng, cap: 'mau' });
    else if (cap === 'mau') setMo(mo === x.k ? null : x.k);
    else moSp(x.k, 'mm');
  };
  const soCot = 7 + (co0 ? 1 : 0) + (sap === 'chay' ? 1 : 0) + (cap !== 'mm' ? 1 : 0) + (cap === 'n3' || cap === 'gia' ? 1 : 0) + (cap === 'mm' ? 2 : 0);
  return (
    <Khung cls="bh-pt" tieu="Phân tích hàng hóa" phu="ngành › nhóm hàng › mức giá › mẫu › màu — bấm 1 dòng để đi sâu">
      <div className="bh-pt-cu">
        <div className="tss-seg nho" role="tablist" aria-label="Ngành hàng">
          {[['', 'Tất cả'], ...NG3.map((g) => [g, NG_TEN[g]])].map(([g, t]) => <button key={g} role="tab" aria-selected={pt.ng === g} className={pt.ng === g ? 'on' : ''} onClick={() => dat({ ng: g, n3: null, g: null })}>{t}</button>)}
        </div>
        <div className="tss-seg nho" role="tablist" aria-label="Cấp xem">
          {CAP_XEM.map(([c, t]) => <button key={c} role="tab" aria-selected={cap === c} className={cap === c ? 'on' : ''} onClick={() => dat({ cap: c })} title={c === 'mau' ? 'Gộp mọi màu của mẫu — vd 037A' : c === 'mm' ? 'Từng màu — vd 037A-XR2' : ''}>{t}</button>)}
        </div>
        <div className="bh-n3"><ChonNhom n3={dsN3} chon={n3s} dat={(x) => dat({ n3: x.length ? x : null, cap: x.length && cap === 'n3' ? 'mau' : cap })} ng={pt.ng} donVi="số lượng bán" /></div>
        <label className="odn-tim bh-tim"><IcSearch /><input value={pt.q} onChange={(e) => dat({ q: e.target.value })} placeholder="Tìm mã mẫu, mã màu, nhóm hàng…" aria-label="Tìm sản phẩm trong phạm vi đang xem" /></label>
      </div>
      <div className="bh-pt-loc">
        <span className="bh-pt-dan">
          <button className={!pt.ng && !pt.n3 && pt.g == null ? 'on' : ''} onClick={() => dat({ ng: '', n3: null, g: null, cap: 'n3' })}>Tất cả hàng</button>
          {pt.ng && <><em>›</em><button className={!pt.n3 && pt.g == null ? 'on' : ''} onClick={() => dat({ n3: null, g: null, cap: 'n3' })}>{NG_TEN[pt.ng]}</button></>}
          {pt.n3 && <><em>›</em><span className="bh-loc-gia">{n3s.length > 2 ? `${n3s.length} nhóm cấp 3` : n3s.join(', ')}<button onClick={() => dat({ n3: null })} aria-label="Bỏ lọc nhóm hàng">✕</button></span></>}
          {pt.g != null && <><em>›</em><span className="bh-loc-gia">Giá {giaTxt(pt.g)}<button onClick={() => dat({ g: null })} aria-label="Bỏ lọc mức giá">✕</button></span></>}
        </span>
        <span className="bh-pt-tong"><b>{fmt(tongLoc)}</b> cái · {ptTxt(tongLoc, tong)} tổng bán · {fmt(ds.length)} {CAP_XEM_TEN[cap].toLowerCase()}</span>
        <div className="tts-nhanh nho">{SAP.filter(([s]) => co0 || !['tang', 'giam', 'moi'].includes(s)).map(([s, t]) => (
          <button key={s} className={sap === s ? 'on' : ''} onClick={() => setSap(s)}>{t}</button>))}</div>
      </div>
      {cap !== 'gia' && giaDs.length > 0 && (
        <div className="bh-pt-gia" role="group" aria-label="Chọn mức giá">
          <span className="bh-pt-gia-nhan">{tenGia(gds)}</span>
          <button className={'bh-gc tat' + (pt.g == null ? ' on' : '')} onClick={() => dat({ g: null })}><b>Mọi giá</b><em>{fmt(tongKG)} cái</em></button>
          {giaDs.map(([g, s]) => (
            <button key={g} className={'bh-gc' + (pt.g === g ? ' on' : '')} onClick={() => dat({ g: pt.g === g ? null : g })} title={`${giaTxt(g)}: ${fmt(s)} cái · ${ptTxt(s, tongKG)} · TB ${tbN(s, n)} cái/ngày`}>
              <i style={{ background: mauCua[g] }} /><b>{giaTxt(g)}</b><em>{ptTxt(s, tongKG)}</em>
              <u><s style={{ width: (s / Math.max(1, tongKG)) * 100 + '%', background: mauCua[g] }} /></u>
            </button>))}
        </div>)}
      <div className="odn-bang-khung dbc-bang-khung">
        <table className={'odn-bang dbc-bang bh-bang bh-pt-bang' + (coHinh ? ' hinh' : '')}>
          <thead><tr>
            <th className="stt">#</th>{th('k', CAP_XEM_TEN[cap])}{th('sl', 'Số lượng bán', 'g')}<th className="g">Tỷ trọng</th>{th('tb', 'TB / ngày', 'g')}
            {co0 && th('chenh', 'So kỳ trước', 'g')}{sap === 'chay' && <th className="g" title="Cộng dồn từ dòng đầu — nhận ra nhóm làm nên 80% số bán">Lũy kế</th>}
            {(cap === 'n3' || cap === 'gia') && th('soMau', 'Số mẫu', 'g')}{cap !== 'mm' && th('soMm', 'Số màu', 'g')}
            {cap !== 'gia' ? th('giaTb', gds ? 'Giá sale TB · cơ cấu giá' : 'Giá bán TB · cơ cấu giá', 'g') : <th className="g">Ngành</th>}
            {cap === 'mm' ? <><th className="g">Xu hướng</th><th className="g">Size</th></> : null}
            <th>{cap === 'mm' ? 'Nhóm hàng' : 'Màu bán chạy nhất'}</th>
          </tr></thead>
          <tbody>
            {hien.map((x, i) => (<FragmentDong key={x.k} x={x} i={i} cap={cap} sap={sap} co0={co0} max={max} tongLoc={tongLoc} n={n} bam={bam} mo={mo === x.k}
              spMap={spMap} nb={nb} moSp={moSp} soCot={soCot} rows={rows} n0={n0} mauCua={mauCua} />))}
            {!ds.length && <tr><td colSpan={soCot} className="odn-trong">{tim ? `Không thấy hàng nào khớp "${pt.q}" trong phạm vi đang xem` : 'Không có dòng nào'}</td></tr>}
          </tbody>
          {ds.length > 1 && <tfoot><tr><td className="stt" /><td><b>Tổng</b> · {fmt(ds.length)} dòng</td><td className="g"><b>{fmt(ds.reduce((a, x) => a + x.sl, 0))}</b></td>
            <td className="g">{ptTxt(ds.reduce((a, x) => a + x.sl, 0), tong)}</td><td className="g dbc-tbn">{tbN(ds.reduce((a, x) => a + x.sl, 0), n)}</td>
            <td colSpan={soCot - 5} /></tr></tfoot>}
        </table>
        {chan}
      </div>
    </Khung>
  );
}

function FragmentDong({ x, i, cap, sap, co0, max, tongLoc, n, n0, bam, mo, spMap, nb, moSp, soCot, rows, mauCua }) {
  const s = cap === 'mm' ? spMap[x.k] : null;
  return (<>
    <tr className={mo ? 'on' : ''} onClick={() => bam(x)}>
      <td className="stt">{sap === 'chay' && i < 3 ? <span className={'dbc-hang h' + (i + 1)}>{i + 1}</span> : i + 1}</td>
      <td>
        {cap === 'mau' || cap === 'mm' ? (
          <span className="bh-sp"><Anh url={x.h} ma={x.k} ten={x.n3} co={54} /><span><b>{x.k}</b><small>{x.n3}</small></span>{cap === 'mau' && <i className={'bh-mui' + (mo ? ' mo' : '')} aria-hidden="true">›</i>}</span>)
          : cap === 'gia' ? <span className="bh-gia-ten"><i style={{ background: NG_MAU[x.ng] }} /><b>{x.ten}</b><small className="bh-phu">{NG_TEN[x.ng]}</small></span>
          : <span className="bh-gia-ten"><i style={{ background: NG_MAU[x.ng] }} /><b>{x.k}</b></span>}
      </td>
      <td className="g"><span className="dbc-cot-so"><i style={{ width: (Math.max(0, x.sl) / max) * 100 + '%' }} /><b>{fmt(x.sl)}</b></span></td>
      <td className="g"><b>{ptTxt(x.sl, tongLoc)}</b></td>
      <td className="g dbc-tbn">{tbN(x.sl, n)}</td>
      {co0 && <td className="g">{x.sl0 > 0 ? <><Lech moi={x.tb} cu={x.tb0} /><small className="bh-phu bh-kt">trước {fmt(x.sl0)}</small></> : <span className="dbc-moi">mới</span>}</td>}
      {sap === 'chay' && <td className="g"><span className={'bh-lk' + (x.lk / Math.max(1, tongLoc) <= 0.8 ? ' a' : '')}>{ptTxt(x.lk, tongLoc)}</span></td>}
      {(cap === 'n3' || cap === 'gia') && <td className="g">{fmt(x.soMau)}</td>}
      {cap !== 'mm' && <td className="g">{fmt(x.soMm)}</td>}
      {cap !== 'gia' ? <td className="g"><GiaTb x={x} mauCua={mauCua} /></td>
        : <td className="g">{NG_TEN[x.ng]}</td>}
      {cap === 'mm' && <><td className="g">{s ? <SparkNho o={s.spc} nb={nb} /> : <span className="odn-phu">—</span>}</td>
        <td className="g">{s ? <SizeNho sz={s.spz} /> : <span className="odn-phu">—</span>}</td></>}
      <td>{cap === 'mm' ? <span className="bh-phu">{x.n3}</span> : x.top ? (
        <button className="bh-top" onClick={(e) => { e.stopPropagation(); moSp(x.top, 'mm'); }} title="Xem chi tiết màu này">
          <Anh url={x.h} ma={x.top} co={30} /><span>{x.top}</span><em>{fmt(x.topSl)} · {ptTxt(x.topSl, x.sl)}</em></button>) : '—'}</td>
    </tr>
    {mo && cap === 'mau' && <tr className="bh-mau-mo"><td colSpan={soCot}><CacMau mau={x.k} rows={rows} n={n} n0={n0} co0={co0} moSp={moSp} /></td></tr>}
  </>);
}

// NEW - 3.194.0: giá bán TB của 1 dòng + thanh cơ cấu giá (mỗi đoạn = 1 mức giá, rộng theo số cái) — rê chuột xem từng mức
function GiaTb({ x, mauCua }) {
  if (!(x.sl > 0) || !x.coGia?.length) return <span className="odn-phu">—</span>;
  const tong = x.coGia.reduce((a, c) => a + c[1], 0) || 1;
  const nhieu = x.coGia.reduce((a, c) => (c[1] > a[1] ? c : a), x.coGia[0]);
  return (
    <span className="bh-gtb" title={x.coGia.map(([g, s]) => `${giaTxt(g)}: ${fmt(s)} cái (${ptTxt(s, tong)})`).join('\n')}>
      <b>{giaTxt(x.giaTb)}</b>
      <span className="bh-gtb-vach">{x.coGia.map(([g, s]) => <i key={g} style={{ width: (s / tong) * 100 + '%', background: mauCua?.[g] || '#C9D1DC' }} />)}</span>
      <small>{x.coGia.length > 1 ? `${x.coGia.length} mức · nhiều nhất ${giaTxt(nhieu[0])} ${ptTxt(nhieu[1], tong)}` : `1 mức giá ${giaTxt(nhieu[0])}`}</small>
    </span>);
}

// các màu của 1 mẫu (thẻ có hình lớn) — biết ngay màu nào chạy, màu nào chậm
function CacMau({ mau, rows, n, n0, co0, moSp }) {
  const ds = useMemo(() => gop(rows.filter((r) => r.mau === mau), 'mm').sort((a, b) => b.sl - a.sl), [rows, mau]);
  const tong = ds.reduce((a, x) => a + Math.max(0, x.sl), 0);
  const max = Math.max(1, ...ds.map((x) => x.sl));
  const tbMau = tong / Math.max(1, ds.filter((x) => x.sl > 0).length);
  return (
    <div className="bh-cm">
      <div className="bh-cm-dau"><b>{mau}</b><span>{ds.filter((x) => x.sl > 0).length} màu có bán · {fmt(tong)} cái · TB {soTxt(tbMau)} cái/màu · tính mọi mức giá trong phạm vi đang xem</span>
        <button className="odn-nut-phu" onClick={() => moSp(mau, 'mau')}>Chi tiết mẫu theo đơn vị ›</button></div>
      <div className="bh-cm-luoi">{ds.map((x, i) => (
        <button key={x.k} className={'bh-cm-o' + (i === 0 && x.sl > 0 ? ' nhat' : '') + (x.sl > 0 && x.sl < tbMau * 0.4 ? ' cham' : '') + (x.sl <= 0 ? ' het' : '')} onClick={() => moSp(x.k, 'mm')} title="Bấm xem chi tiết màu này">
          <Anh url={x.h} ma={x.k} co={76} />
          <span className="bh-cm-chu">
            <b>{String(x.k).slice(mau.length + 1) || x.k}</b>
            <strong>{fmt(x.sl)}<i>cái · {ptTxt(Math.max(0, x.sl), tong)}</i></strong>
            <span className="bh-cm-vach"><i style={{ width: (Math.max(0, x.sl) / max) * 100 + '%' }} /></span>
            <small>TB {tbN(x.sl, n)}/ngày {co0 && x.sl0 > 0 ? <Lech moi={x.sl / Math.max(1, n)} cu={n0 ? x.sl0 / n0 : 0} /> : co0 && x.sl > 0 ? <em className="dbc-moi">mới</em> : null}</small>
          </span>
          {i === 0 && x.sl > 0 && <em className="bh-cm-the">chạy nhất</em>}
          {x.sl > 0 && x.sl < tbMau * 0.4 && <em className="bh-cm-the c">chậm</em>}
          {x.sl <= 0 && <em className="bh-cm-the c">kỳ này chưa bán</em>}
        </button>))}</div>
    </div>
  );
}

function SparkNho({ o, nb, rong = 78, cao = 22 }) {
  const ds = Array.from({ length: Math.max(1, nb) }, (_, i) => Number(o?.[i]) || 0);
  if (ds.length === 1) return <span className="odn-phu">—</span>;
  const max = Math.max(1, ...ds);
  const x = (i) => (i / (ds.length - 1)) * (rong - 4) + 2, y = (v) => cao - 3 - (Math.max(0, v) / max) * (cao - 6);
  const p = ds.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  return (<svg width={rong} height={cao} className="bh-spark" aria-hidden="true"><path d={`${p} L${x(ds.length - 1)},${cao - 1} L${x(0)},${cao - 1} Z`} fill="#1E5F63" opacity=".12" />
    <path d={p} fill="none" stroke="#1E5F63" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" /><circle cx={x(ds.length - 1)} cy={y(ds[ds.length - 1])} r="2.2" fill="#1E5F63" /></svg>);
}
function SizeNho({ sz }) {
  const ds = Object.entries(sz || {}).filter(([, v]) => +v > 0).sort((a, b) => thuSize(a[0]) - thuSize(b[0]));
  const tong = ds.reduce((a, [, v]) => a + +v, 0);
  if (!tong) return <span className="odn-phu">—</span>;
  return <span className="bh-mini rong" title={ds.map(([z, v]) => `${z}: ${fmt(v)} (${ptTxt(v, tong)})`).join('\n')}>{ds.map(([z, v]) => <i key={z} style={{ width: (v / tong) * 100 + '%', background: mauSize(z) }} />)}</span>;
}

/* ================= KÊNH / SIZE / THỨ ================= */
function CoCauKenh({ d, tong, n, n0, co0 }) {
  const ds = (d.kenh || []).map((r) => ({ k: r[0], sl: +r[1], sl0: +r[3] })).filter((x) => x.sl || x.sl0);
  const max = Math.max(1, ...ds.map((x) => x.sl));
  return (
    <Khung tieu="Theo kênh bán" phu="số lượng · tỷ trọng">
      <ThanhCoCau phan={ds.map((x) => ({ k: x.k, ten: tenNhom(x.k), v: x.sl, mau: mauNhom(x.k) }))} chu={false} />
      <div className="bh-dt-ds">{ds.map((x) => (
        <DongThanh key={x.k} ten={tenNhom(x.k)} phu={`TB ${tbN(x.sl, n)}/ngày`} v={x.sl} max={max} mau={mauNhom(x.k)}
          so={fmt(x.sl)} ty={ptTxt(x.sl, tong)} lech={co0 ? <Lech moi={x.sl / n} cu={n0 ? x.sl0 / n0 : 0} /> : null} />))}</div>
    </Khung>
  );
}
function CoCauSize({ d }) {
  const ds = (d.size || []).filter((r) => +r[1] > 0).sort((a, b) => thuSize(a[0]) - thuSize(b[0]));
  const tong = ds.reduce((a, r) => a + +r[1], 0);
  if (!tong) return null;
  return (
    <Khung tieu="Cơ cấu size" phu={`${fmt(tong)} cái có size`}>
      <ThanhCoCau phan={ds.map((r) => ({ k: r[0], ten: r[0], v: +r[1], mau: mauSize(r[0]) }))} chu={false} />
      <div className="dbc-size-ds">{ds.map((r) => (
        <div key={r[0]}><i style={{ background: mauSize(r[0]) }} /><b>{r[0]}</b><span>{ptTxt(+r[1], tong)}</span><em>{fmt(r[1])} cái{+r[2] > 0 ? ` · kỳ trước ${fmt(r[2])}` : ''}</em></div>))}</div>
    </Khung>
  );
}
function ThuTrongTuan({ d, L }) {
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

/* ================= 6. SO SÁNH ĐƠN VỊ ================= */
function SoSanhDv({ d, dv, n, n0, co0, cay, chonPv, moSp, rows: cayRows }) {
  const [xem, setXem] = useState('bang');
  const P = d.pv || {};
  const hinhMm = useMemo(() => { const m = {}; cayRows.forEach((r) => { if (r.h && !m[r.mm]) m[r.mm] = r.h; }); return m; }, [cayRows]);
  const giaTop = useMemo(() => [...(d.gia || [])].sort((a, b) => b[1] - a[1]).slice(0, 8).map((r) => r[0]).sort((a, b) => a - b), [d]);
  const dvg = useMemo(() => { const m = {}; (d.dvg || []).forEach(([k, g, s]) => { (m[k] = m[k] || {})[g] = +s; }); return m; }, [d]);
  const dvng = useMemo(() => { const m = {}; (d.dvng || []).forEach(([k, g, s]) => { (m[k] = m[k] || {})[g] = +s; }); return m; }, [d]);
  const chuaBan = useMemo(() => {
    if (!cay) return [];
    const co = new Set(dv.map((x) => x.k));
    const capK = P.la ? P.cha : P.k;
    let ds = [];
    if (capK === 'ds') ds = (cay.doi || []).filter((r) => r[2]).map((r) => ['ds:' + r[0], r[1]]);
    else if (String(capK).startsWith('ch:kv:')) ds = ((cay.kv || []).find((r) => 'ch:kv:' + r[0] === capK)?.[1] || []).filter((r) => r[2]).map((r) => ['ch:' + r[0], r[1]]);
    return ds.filter(([k2]) => !co.has(k2));
  }, [cay, dv, P]);
  const rows = useMemo(() => dv.map((x) => { const ngx = dvng[x.k] || {}; return { ...x, tb: x.sl / Math.max(1, n), tb0: n0 ? x.sl0 / n0 : 0, bh: ngx.BH || 0, nv: ngx.NV || 0, moi: !(x.sl0 > 0) && x.sl > 0 }; }), [dv, n, n0, dvng]);
  const [sx, th] = useSap(rows, { k: 'sl', d: -1 });
  const tong = rows.reduce((a, x) => a + x.sl, 0), tong0 = rows.reduce((a, x) => a + x.sl0, 0);
  const max = Math.max(1, ...rows.map((x) => x.sl));
  const capTen = { g: 'nhóm', kv: 'khu vực', chd: 'cửa hàng', dsd: 'đội', onb: 'kênh online', tts: 'nhóm ID', ttc: 'ID', nhc: 'kênh' }[(P.la ? null : P.cap)] || 'đơn vị';
  const dn = d.dvn || {};
  const nhanNgay = useMemo(() => { const s = new Set(); Object.values(dn).forEach((a) => a.forEach((r) => s.add(r[0]))); return [...s].sort(); }, [dn]);
  const chuoi = useMemo(() => rows.filter((x) => dn[x.k]).slice(0, 8).map((x, i) => {
    const m = Object.fromEntries(dn[x.k].map((r) => [r[0], +r[1]]));
    return { k: x.k, ten: x.ten, mau: x.k === P.k ? 'var(--magenta)' : mauDv(x.k, i), y: nhanNgay.map((t) => m[t] || 0) };
  }), [rows, dn, nhanNgay, P.k]);
  return (
    <Khung tieu={P.la ? `So với các ${capTen} cùng cấp` : `So sánh sức bán theo ${capTen}`}
      phu={`${rows.length} ${capTen} có bán${chuaBan.length ? ` · ${chuaBan.length} chưa bán` : ''}${chonPv ? ' · bấm 1 dòng để xem riêng' : ''}`}
      them={nhanNgay.length > 1 ? <div className="tss-seg nho">{[['bang', 'Bảng'], ['bd', 'Theo ngày']].map(([kk, t]) => (
        <button key={kk} className={xem === kk ? 'on' : ''} onClick={() => setXem(kk)}>{t}</button>))}</div> : null}>
      {xem === 'bd' && chuoi.length ? <BieuDoDuong nhan={nhanNgay} chuoi={chuoi} dinhDang={(v) => fmt(Math.round(v))} nhanX={(t, du) => (du ? ngayVN(t) : ddmm(t))}
        aria="Số bán theo ngày của các đơn vị" /> : (
        <div className="odn-bang-khung dbc-bang-khung trong">
          <table className="odn-bang dbc-bang bh-bang">
            <thead><tr>
              <th className="stt">#</th>{th('ten', capTen[0].toUpperCase() + capTen.slice(1))}{th('sl', 'Số lượng bán', 'g')}{th('tb', 'TB / ngày', 'g')}{co0 && th('tb0', 'So kỳ trước', 'g')}
              <th className="g">Tỷ trọng</th>{th('bh', 'Mũ bảo hiểm', 'g')}{th('nv', 'Nón vải', 'g')}<th className="g">Cơ cấu ngành</th><th className="g">Cơ cấu giá</th>
              {th('so_ma', 'Số mã bán', 'g')}{th('ngay_ban', 'Ngày có bán', 'g')}<th>Bán chạy nhất</th>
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
                    <td className="g">{x.bh ? fmt(x.bh) : '—'}</td><td className="g">{x.nv ? fmt(x.nv) : '—'}</td>
                    <td className="g">{tn > 0 ? <span className="bh-mini" title={Object.entries(ngx).map(([a, v]) => `${NG_TEN[a] || a}: ${fmt(v)} (${ptTxt(v, tn)})`).join('\n')}>
                      {NG3.map((a) => (ngx[a] > 0 ? <i key={a} style={{ width: (ngx[a] / tn) * 100 + '%', background: NG_MAU[a] }} /> : null))}</span> : '—'}</td>
                    <td className="g">{tg > 0 ? <span className="bh-mini" title={giaTop.filter((gg) => g[gg] > 0).map((gg) => `${giaTxt(gg)}: ${fmt(g[gg])} (${ptTxt(g[gg], tg)})`).join('\n')}>
                      {giaTop.map((gg, j) => (g[gg] > 0 ? <i key={gg} style={{ width: (g[gg] / tg) * 100 + '%', background: mauGia(j, giaTop.length) }} /> : null))}</span> : '—'}</td>
                    <td className="g">{fmt(x.so_ma)}</td><td className="g">{x.ngay_ban}/{n}</td>
                    <td>{x.top ? <button className="bh-top" onClick={(e) => { e.stopPropagation(); moSp(x.top, 'mm'); }}>
                      <Anh url={hinhMm[x.top] || d.spm?.[x.top]?.[0]} ma={x.top} co={30} /><span>{x.top}</span><em>{fmt(x.top_s)}</em></button> : '—'}</td>
                  </tr>);
              })}
              {chuaBan.map(([k2, t]) => (
                <tr key={k2} className="bh-chua" onClick={chonPv ? () => chonPv(k2) : undefined}>
                  <td className="stt">—</td><td><b>{t}</b> <span className="bh-the-do">chưa bán</span></td>
                  <td className="g">0</td><td className="g">0</td>{co0 && <td className="g" />}<td colSpan={5} /><td className="g" /><td className="g">0/{n}</td><td />
                </tr>))}
            </tbody>
            <tfoot><tr><td className="stt" /><td><b>Tổng</b> · {rows.length} {capTen}</td><td className="g"><b>{fmt(tong)}</b></td><td className="g dbc-tbn">{tbN(tong, n)}</td>
              {co0 && <td className="g"><Lech moi={tong / n} cu={n0 ? tong0 / n0 : 0} /></td>}<td className="g">100%</td>
              <td className="g"><b>{fmt(rows.reduce((a, x) => a + x.bh, 0))}</b></td><td className="g"><b>{fmt(rows.reduce((a, x) => a + x.nv, 0))}</b></td><td colSpan={5} /></tr></tfoot>
          </table>
        </div>)}
      {xem === 'bang' && <div className="bh-chu-gia">Ngành: {NG3.map((a) => <span key={a}><i style={{ background: NG_MAU[a] }} />{NG_TEN[a]}</span>)}
        {giaTop.length > 1 && <> · Giá: {giaTop.map((gg, j) => <span key={gg}><i style={{ background: mauGia(j, giaTop.length) }} />{giaTxt(gg)}</span>)}</>}</div>}
    </Khung>
  );
}
