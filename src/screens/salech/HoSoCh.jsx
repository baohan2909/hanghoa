// ============================================================================
// NEW - 3.196.0: HỒ SƠ CỬA HÀNG SALE (SQL 335 · fn_sale_ch_ch) — bấm 1 cửa hàng ở thẻ Cửa hàng / Trước / Sau để mở.
//   Đầu hộp: tên, mã, khu vực, nhóm sale, ngày triển khai, DT TB tháng (file), xếp hạng trong chiến dịch.
//   Lọc chung: kỳ (Từ / Đến + nút nhanh) · Hàng (tất cả / hàng sale / hàng chính) · Ngành — áp cho số tổng, biểu đồ, bảng.
//   Thẻ: Tổng quan (theo ngày, giờ bán, trước / sau triển khai, bán chạy) · Hàng bán (mã / mẫu) · Đơn bán (từng dòng / theo đơn)
//        · Tồn hàng sale (chưa bán / đang bán / hết tồn) · Hàng sale về (phiếu điều chuyển). Mọi bảng có phễu lọc cột + Tổng + TB / ngày.
// NEW - 3.215.0: SỐ LƯỢNG THEO NGÀNH — 2 thẻ Mũ bảo hiểm / Nón vải ngay dưới hàng chỉ số (tổng số lượng, TB / ngày, so kỳ trước, tỷ trọng,
//   hàng sale / hàng chính, doanh thu, tồn hàng sale). Bấm thẻ = xem riêng ngành đó ở mọi bảng (bấm lại để bỏ). Thẻ mới "Theo ngành":
//   chi tiết số lượng từng mẫu / từng mã, tách 2 bảng Mũ bảo hiểm · Nón vải (phụ kiện để riêng cuối), mỗi bảng có Tổng + TB / ngày.
// ============================================================================
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { sb } from '../../lib/supabase.js';
import { Sel, DateBox, isoVN } from '../../lib/ui.jsx';
import { useSapLoc, useHienDan, AnhSp, Lech } from '../../lib/bao-cao/thanhPhan.jsx';
import { fmt, tbN, ngayVN, n0, pt, tyLe, BieuDoNgay, tenNhomSale } from './chung.jsx';
import { tien as tienK } from './DoanhThu.jsx';   // NEW - 3.212.1: tiền = nghìn đồng (8.300.000 → 8.300)
const tien = tienK;
const tbTien = (x, n) => tienK(n0(x) / Math.max(1, n || 1));
import { giaTxt, mauGia, KHOANG, khoangCua, ThanhCoCau, ptTxt } from '../bchh/chung.jsx';   // NEW - 3.197.0: nhãn / màu / khoảng giá như Báo cáo hàng hóa

const NG = { BH: 'Nón bảo hiểm', NV: 'Nón vải', PK: 'Phụ kiện' };
const congNgay = (iso, k) => { const x = new Date(iso + 'T00:00:00'); x.setDate(x.getDate() + k); return isoVN(x); };
const THE = [['tq', 'Tổng quan'], ['ng', 'Theo ngành'], ['gia', 'Theo giá'], ['sp', 'Hàng bán'], ['don', 'Đơn bán'], ['ton', 'Tồn hàng sale'], ['ve', 'Hàng sale về']];
const TT_VE = { 'Đã nhận': 'ok', 'Đã xuất': 'xanh', 'Một phần': 'vang', 'Chưa chuyển': 'xam', 'Chờ sẵn sàng': 'xam' };
const phanTram = (v) => (v == null ? '—' : (v >= 0 ? '+' : '−') + Math.abs(v).toLocaleString('vi', { maximumFractionDigits: 1 }) + '%');
const Trong = ({ chu }) => <div className="odn-trong">{chu}</div>;
// NEW - 3.197.0: GỘP THEO GIÁ BÁN THỰC (giá sale nếu dòng bán có, không thì giá bán; làm tròn nghìn).
//   Nhiều mức giá lẻ (> 10 mức chiếm từ 1% số lượng) → tự gộp khoảng giá như Báo cáo hàng hóa. Mức giá còn tồn hàng sale mà chưa bán vẫn hiện.
const giaNghin = (g) => Math.round(n0(g) / 1000) * 1000;
function gopGia(dongL, spLoc, kieu) {
  const muc = new Map();
  for (const r of dongL) { const g = giaNghin(r.gia); muc.set(g, (muc.get(g) || 0) + n0(r.sl)); }
  const tongSl = [...muc.values()].reduce((a, b) => a + b, 0) || 1;
  const khoang = kieu === 'khoang' || (kieu !== 'gia' && [...muc.values()].filter((v) => v / tongSl >= 0.01).length > 10);
  const khoa = (g) => (khoang ? khoangCua(g) : giaNghin(g));
  const ten = (k) => (khoang ? KHOANG[k][2] : giaTxt(k));
  const m = new Map();
  const lay = (k) => { if (!m.has(k)) m.set(k, { k, ten: ten(k), ma: new Set(), don: new Set(), sl: 0, dt: 0, bh: 0, nv: 0, pk: 0, sl_sale: 0, ton: 0, ma_ton: 0 }); return m.get(k); };
  for (const r of dongL) {
    const x = lay(khoa(r.gia));
    x.ma.add(r.bc); x.don.add(r.don); x.sl += n0(r.sl); x.dt += n0(r.dt);
    if (r.ng === 'BH') x.bh += n0(r.sl); else if (r.ng === 'NV') x.nv += n0(r.sl); else x.pk += n0(r.sl);
    if (r.sale) x.sl_sale += n0(r.sl);
  }
  for (const s of spLoc) if (s.sale && n0(s.ton) > 0) { const x = lay(khoa(s.gia_sale)); x.ton += n0(s.ton); x.ma_ton += 1; }
  const ds = [...m.values()].sort((a, b) => a.k - b.k).map((x, i, a) => ({ ...x, so_ma: x.ma.size, so_don: x.don.size, gia_tb: x.sl ? x.dt / x.sl : null, mau: mauGia(i, a.length) }));
  return { ds, khoang, khoa };
}

const ChipLoai = ({ sale }) => (sale ? <span className="odn-chip cam">Sale</span> : <span className="odn-chip xam">Chính</span>);

export default function HoSoCh({ ma, user, tuMac, denMac, dong, locCaMan }) {
  const [tu, setTu] = useState(tuMac || '');
  const [den, setDen] = useState(denMac || '');
  const [hang, setHang] = useState('');
  const [ng, setNg] = useState('');
  const [the, setThe] = useState('tq');
  const [d, setD] = useState(null);
  const [loi, setLoi] = useState('');
  const [dang, setDang] = useState(false);
  const [lan, setLan] = useState(0);
  const [cuon, setCuon] = useState(null);   // NEW - 3.215.0: ngành cần cuộn tới ở thẻ Theo ngành

  useEffect(() => { const h = (e) => { if (e.key === 'Escape') dong(); }; window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, [dong]);
  useEffect(() => {
    let huy = false;
    setDang(true); setLoi('');
    sb.rpc('fn_sale_ch_ch', { p_token: user.token, p_ma_ch: ma, p_tu: tu || null, p_den: den || null }).then(({ data, error }) => {
      if (huy) return;
      setDang(false);
      if (error) { setLoi(/could not find|does not exist|PGRST202/i.test(error.message || '') ? 'Máy chủ chưa cập nhật phần chi tiết cửa hàng' : error.message || 'Không tải được'); return; }
      setD(data);
    });
    return () => { huy = true; };
  }, [ma, tu, den, lan, user.token]);

  const ch = d?.ch || {};
  const n = d?.so_ngay || 1;
  const spMap = useMemo(() => new Map((d?.sp || []).map((s) => [s.bc, s])), [d]);
  const khopHang = (sale) => !hang || (hang === 'sale' ? sale : !sale);
  // từng dòng bán trong kỳ, gắn mã / ngành / loại, đã áp lọc Hàng + Ngành
  const dongL = useMemo(() => (d?.dong || []).map((r) => {
    const s = spMap.get(r.bc) || {};
    return { ...r, mtc: s.mtc || r.bc, mau: s.mau || '', ng: s.ng || '', sale: !!s.sale, hinh: s.hinh };
  }).filter((r) => khopHang(r.sale) && (!ng || r.ng === ng)), [d, spMap, hang, ng]);   // eslint-disable-line react-hooks/exhaustive-deps
  const spLoc = useMemo(() => (d?.sp || []).filter((s) => khopHang(s.sale) && (!ng || s.ng === ng)), [d, hang, ng]);   // eslint-disable-line react-hooks/exhaustive-deps
  // gộp theo mã: kỳ này (từ dòng bán) + kỳ trước + tồn
  const spKy = useMemo(() => {
    const m = new Map();
    for (const r of dongL) {
      const x = m.get(r.bc) || { sl: 0, dt: 0, don: new Set() };
      x.sl += n0(r.sl); x.dt += n0(r.dt); x.don.add(r.don); m.set(r.bc, x);
    }
    return spLoc.map((s) => { const x = m.get(s.bc); return { ...s, sl: x?.sl || 0, dt: x?.dt || 0, so_don: x ? x.don.size : 0, gia_tb: x?.sl ? x.dt / x.sl : null, tb: (x?.sl || 0) / n }; });
  }, [dongL, spLoc, n]);
  const daBan = useMemo(() => { const m = new Map(); for (const r of d?.dong || []) { const x = m.get(r.bc) || { sl: 0, dt: 0 }; x.sl += n0(r.sl); x.dt += n0(r.dt); m.set(r.bc, x); } return m; }, [d]);

  const k = useMemo(() => {
    const don = new Set(dongL.map((r) => r.don));
    const S = (f) => dongL.reduce((s, r) => s + (f ? (f(r) ? n0(r.dt) : 0) : n0(r.dt)), 0);
    const tonSale = (d?.sp || []).filter((s) => s.sale && (!ng || s.ng === ng));
    return {
      dt: S(), sl: dongL.reduce((s, r) => s + n0(r.sl), 0), dt_sale: S((r) => r.sale), sl_sale: dongL.reduce((s, r) => s + (r.sale ? n0(r.sl) : 0), 0),
      dt0: spLoc.reduce((s, x) => s + n0(x.dt0), 0), sl0: spLoc.reduce((s, x) => s + n0(x.sl0), 0), don: don.size,
      ton: tonSale.reduce((s, x) => s + n0(x.ton), 0), ma_ton: tonSale.filter((x) => n0(x.ton) > 0).length,
      chua_ban: tonSale.filter((x) => n0(x.ton) > 0 && !daBan.get(x.bc)?.sl).length,
    };
  }, [dongL, spLoc, d, ng, daBan]);
  // NEW - 3.215.0: số lượng theo ngành trong kỳ — theo lọc Hàng, KHÔNG theo lọc Ngành (luôn thấy đủ 2 ngành để so)
  const theoNg = useMemo(() => {
    const z = () => ({ sl: 0, dt: 0, sl_sale: 0, sl0: 0, ton: 0, ma_ton: 0, don: new Set() });
    const o = { BH: z(), NV: z(), PK: z() };
    for (const r of d?.dong || []) {
      const sp = spMap.get(r.bc) || {}; const x = o[sp.ng];
      if (!x || !khopHang(!!sp.sale)) continue;
      x.sl += n0(r.sl); x.dt += n0(r.dt); if (sp.sale) x.sl_sale += n0(r.sl); x.don.add(r.don);
    }
    for (const sp of d?.sp || []) {
      const x = o[sp.ng];
      if (!x || !khopHang(!!sp.sale)) continue;
      x.sl0 += n0(sp.sl0); if (sp.sale && n0(sp.ton) > 0) { x.ton += n0(sp.ton); x.ma_ton += 1; }
    }
    return o;
  }, [d, spMap, hang]);   // eslint-disable-line react-hooks/exhaustive-deps
  const ts = d?.ts || {};
  const tsTb = ch.bat_dau && n0(ts.n_sau) ? {
    truoc: n0(ts.dt_truoc) / n0(ts.n_truoc || 30), sau: n0(ts.dt_sau) / n0(ts.n_sau),
    sl_truoc: n0(ts.sl_truoc) / n0(ts.n_truoc || 30), sl_sau: n0(ts.sl_sau) / n0(ts.n_sau),
    sale_truoc: n0(ts.dt_sale_truoc) / n0(ts.n_truoc || 30), sale_sau: n0(ts.dt_sale_sau) / n0(ts.n_sau),
  } : null;

  const homQua = congNgay(isoVN(), -1);
  // NEW - 3.212.0: các mốc nhanh như màn chính; doanh thu tính từ ngày triển khai → "Từ ngày triển khai" + "7 ngày gần nhất" (cắt tại ngày triển khai)
  const catTk = (x) => (ch.bat_dau && x < ch.bat_dau ? ch.bat_dau : x);
  const NHANH = [
    ['Kỳ đang xem', tuMac || '', denMac || ''],
    ...(ch.bat_dau ? [['Từ ngày triển khai', ch.bat_dau, homQua]] : []),
    ['7 ngày gần nhất', catTk(congNgay(homQua, -6)), homQua],
    ['30 ngày gần nhất', catTk(congNgay(homQua, -29)), homQua],
    ['Hôm nay', isoVN(), isoVN()],
  ];
  const locThem = [hang && (hang === 'sale' ? 'Hàng sale' : 'Hàng chính'), ng && NG[ng]].filter(Boolean).join(' · ');
  const coTruocTk = d && ch.bat_dau && d.tu < ch.bat_dau;
  const Ks = ({ ten, so, phu, lop }) => <div className={'sc5-k' + (lop ? ' ' + lop : '')}><span>{ten}</span><b>{d ? so : '…'}</b><em>{d ? phu : ''}</em></div>;

  return createPortal(
    <div className="modal-nen" onClick={dong}>
      <div className="modal-hop sch-hs sc5-hs" role="dialog" aria-label={'Chi tiết cửa hàng ' + (ch.ten || ma)} onClick={(e) => e.stopPropagation()}>
        <div className="sc5-hs-dau">
          <div className="ten">
            <small>Chi tiết cửa hàng</small>
            <b>{ch.ten || ma}</b>
            <div className="tt">
              <span>{ma}</span>{ch.kv && <span>{ch.kv}</span>}
              <span>{ch.nhom ? tenNhomSale(ch.nhom) : 'Chưa phân nhóm'}</span>
              {d && (ch.bat_dau ? <span className="xanh">Triển khai {ngayVN(ch.bat_dau)}{n0(ts.n_sau) ? ` · ${ts.n_sau} ngày` : ''}</span> : <span className="vang">Chưa triển khai</span>)}
              {d?.xh && <span>Xếp hạng doanh thu <b>{d.xh.dt}</b> / {d.xh.so} · hàng sale <b>{d.xh.dt_sale}</b> / {d.xh.so}</span>}
            </div>
          </div>
          <div className="nut">
            <button className="sc5-nut phu" onClick={() => setLan((x) => x + 1)} disabled={dang}>{dang ? 'Đang tải…' : 'Làm mới'}</button>
            <button className="sc5-nut phu" onClick={locCaMan} title="Đóng chi tiết và chỉ xem cửa hàng này ở màn Sale cửa hàng">Chỉ xem cửa hàng này</button>
            <button className="modal-x" onClick={dong} aria-label="Đóng">✕</button>
          </div>
        </div>

        <div className="hs-than odn tts sch sc5-hs-than">
          <section className="sc5-loc">
            <div className="sc5-loc-hang">
              <div className="sc5-ky" role="group" aria-label="Thời gian">
                {NHANH.map(([t, a, b]) => <button key={t} className={tu === a && den === b ? 'on' : ''} onClick={() => { setTu(a); setDen(b); }}>{t}</button>)}
              </div>
              <div className="sc5-ngay-chon">
                <DateBox label="Từ" value={tu || d?.tu || ''} onChange={(v) => { setTu(v); if (den && v > den) setDen(v); }} />
                <DateBox label="Đến" value={den || d?.den || ''} onChange={(v) => { setDen(v); if (tu && v < tu) setTu(v); }} />
              </div>
            </div>
            <div className="sc5-loc-hang">
              <Sel value={hang} onChange={setHang} placeholder="Tất cả hàng"
                options={[{ value: '', label: 'Tất cả hàng' }, { value: 'sale', label: 'Hàng sale chiến dịch' }, { value: 'thuong', label: 'Hàng chính' }]} />
              <Sel value={ng} onChange={setNg} placeholder="Tất cả ngành"
                options={[{ value: '', label: 'Tất cả ngành' }, ...Object.entries(NG).map(([v, l]) => ({ value: v, label: l }))]} />
              {(hang || ng) && <button className="sc5-nut phu" onClick={() => { setHang(''); setNg(''); }}>Xóa bộ lọc</button>}
              {d && <span className="sc5-pham">{ngayVN(d.tu).slice(0, 5)} – {ngayVN(d.den).slice(0, 5)} · {n} ngày · so với {ngayVN(d.tu0).slice(0, 5)} – {ngayVN(d.den0).slice(0, 5)}{locThem ? ` · ${locThem}` : ''} · tiền: nghìn đồng</span>}
            </div>
          </section>
          {coTruocTk && <div className="odn-bao vang">Kỳ đang xem có {Math.round((new Date(ch.bat_dau) - new Date(d.tu)) / 864e5)} ngày trước ngày triển khai ({ngayVN(ch.bat_dau)}). Chọn "Từ ngày triển khai" để chỉ tính doanh thu từ khi triển khai sale.</div>}

          {loi && <div className="odn-bao do">Không tải được: {loi} <button onClick={() => setLan((x) => x + 1)}>Thử lại</button></div>}

          {/* NEW - 3.226.0: bỏ ô "Hàng sale chiến dịch" (trùng thẻ ngành); xếp ô liên quan cạnh nhau:
                hàng 1 = Doanh thu · Trước và sau triển khai · Số lượng bán · Số đơn hàng
                hàng 2 = Giá trị TB / đơn · Giá bán TB / sản phẩm · Tồn hàng sale (rộng 2 ô) */}
          <div className="sc5-kpi tam">
            <Ks lop="chinh" ten="Doanh thu" so={tienK(k.dt)} phu={<>TB {tienK(k.dt / n)} / ngày <Lech moi={k.dt} cu={k.dt0} /></>} />
            <Ks lop={tsTb && tsTb.sau < tsTb.truoc ? 'am' : ''} ten="Trước và sau triển khai" so={tsTb ? phanTram(tyLe(tsTb.sau, tsTb.truoc)) : '—'}
              phu={tsTb ? `Doanh thu TB ${tienK(tsTb.truoc)} → ${tienK(tsTb.sau)} / ngày` : ch.bat_dau ? 'Chưa có ngày nào sau triển khai' : 'Cửa hàng chưa triển khai'} />
            <Ks ten="Số lượng bán" so={fmt(k.sl)} phu={<>TB {tbN(k.sl, n)} / ngày <Lech moi={k.sl} cu={k.sl0} /></>} />
            <Ks ten="Số đơn hàng" so={fmt(k.don)} phu={`TB ${tbN(k.don, n)} đơn / ngày`} />
            <Ks ten="Giá trị TB / đơn" so={k.don ? tienK(k.dt / k.don) : '—'} phu={`${tbN(k.sl, Math.max(1, k.don))} sản phẩm / đơn`} />
            <Ks ten="Giá bán TB / sản phẩm" so={k.sl ? tienK(k.dt / k.sl) : '—'} phu={`Hàng sale TB ${k.sl_sale ? tienK(k.dt_sale / k.sl_sale) : '—'}`} />
            <Ks lop="hs-rong" ten="Tồn hàng sale tại cửa hàng" so={fmt(k.ton)} phu={`${fmt(k.ma_ton)} mã có tồn · ${fmt(k.chua_ban)} mã chưa bán trong kỳ`} />
          </div>
          {/* NEW - 3.215.0: số lượng theo ngành */}
          <section className="sc5-ng" aria-label="Số lượng theo ngành">
            {['BH', 'NV'].map((g) => (
              <TheNganh key={g} g={g} x={theoNg[g]} tong={theoNg.BH.sl + theoNg.NV.sl} n={n} cho={!d} chon={ng === g}
                bam={() => setNg(ng === g ? '' : g)} xem={() => { setThe('ng'); setCuon(g + '|' + Date.now()); }} />))}
          </section>
          {d && theoNg.PK.sl > 0 && <p className="sc5-ng-pk">Phụ kiện bán thêm {fmt(theoNg.PK.sl)} cái · không tính vào tỷ trọng hai ngành</p>}
          <div className="sc5-seg sc5-hs-the">
            {THE.map(([kk, t]) => <button key={kk} className={the === kk ? 'on' : ''} onClick={() => setThe(kk)}>{t}</button>)}
          </div>

          {!d ? <Trong chu={dang ? 'Đang tải chi tiết cửa hàng…' : 'Chưa có số liệu'} />
            : the === 'tq' ? <TongQuanCh d={d} dongL={dongL} spKy={spKy} spLoc={spLoc} spMap={spMap} n={n} tsTb={tsTb} ts={ts} ch={ch} xemGia={() => setThe('gia')} />
              : the === 'ng' ? <TheoNganh spKy={spKy} n={n} cuon={cuon} />
              : the === 'gia' ? <TheoGia dongL={dongL} spLoc={spLoc} spMap={spMap} n={n} />
              : the === 'sp' ? <HangBan spKy={spKy} n={n} />
                : the === 'don' ? <DonBan dongL={dongL} n={n} />
                  : the === 'ton' ? <TonSale d={d} ng={ng} daBan={daBan} n={n} />
                    : <HangVe d={d} spMap={spMap} ng={ng} />}
        </div>
      </div>
    </div>, document.body);
}

/* ---------- Tổng quan: theo ngày · giờ bán · trước / sau · bán chạy ---------- */
function TongQuanCh({ d, dongL, spLoc, spMap, n, tsTb, ts, ch, xemGia }) {
  const cg = useMemo(() => gopGia(dongL, spLoc, ''), [dongL, spLoc]);
  const ngay = useMemo(() => {
    const m = new Map();
    for (let x = d.tu; x <= d.den; x = congNgay(x, 1)) m.set(x, { ngay: x, dt: 0, sl: 0, dt_sale: 0, sl_sale: 0 });
    for (const r of dongL) { const x = m.get(r.ngay); if (!x) continue; x.dt += n0(r.dt); x.sl += n0(r.sl); if (r.sale) { x.dt_sale += n0(r.dt); x.sl_sale += n0(r.sl); } }
    return [...m.values()];
  }, [d, dongL]);
  const gio = useMemo(() => {
    const a = Array.from({ length: 24 }, (_, h) => ({ h, dt: 0, sl: 0, don: new Set() }));
    for (const r of dongL) { if (!r.gio) continue; const x = a[+r.gio.slice(0, 2)]; if (!x) continue; x.dt += n0(r.dt); x.sl += n0(r.sl); x.don.add(r.don); }
    const co = a.filter((x) => x.dt > 0);
    const tu = Math.min(8, ...co.map((x) => x.h)), den = Math.max(21, ...co.map((x) => x.h));
    return a.slice(tu, den + 1);
  }, [dongL]);
  const maxG = Math.max(1, ...gio.map((x) => x.dt));
  const tongG = gio.reduce((s, x) => s + x.dt, 0);
  const dinh = [...gio].sort((a, b) => b.dt - a.dt)[0];
  return (<>
    <section className="sch-khung">
      <div className="sch-khung-dau"><b>Doanh thu theo ngày</b><span>{ngayVN(d.tu)} – {ngayVN(d.den)} · {n} ngày</span></div>
      <BieuDoNgay ds={ngay} />
    </section>
    <div className="hs-luoi">
      <section className="sch-khung">
        <div className="sch-khung-dau"><b>Giờ bán</b><span>{tongG && dinh ? `đông nhất ${dinh.h}h – ${dinh.h + 1}h · ${pt(dinh.dt, tongG)} doanh thu` : 'chưa có giờ bán'}</span></div>
        <div className="hs-gio">
          {gio.map((x) => (
            <div key={x.h} className="hs-gio-cot" title={`${x.h}h – ${x.h + 1}h\nDoanh thu ${tien(x.dt)} · ${fmt(x.sl)} cái · ${x.don.size} đơn\nTB ${tien(x.dt / n)} / ngày`}>
              <i style={{ height: `${(x.dt / maxG) * 100}%` }} className={x === dinh && x.dt ? 'dinh' : ''} />
              <small>{x.h}h</small>
            </div>))}
        </div>
      </section>
      <section className="sch-khung">
        <div className="sch-khung-dau"><b>Trước / sau triển khai</b><span>{ch.bat_dau ? `mốc ${ngayVN(ch.bat_dau)} · trước = ${ts.n_truoc || 30} ngày · sau = ${ts.n_sau || 0} ngày · toàn bộ hàng` : 'cửa hàng chưa triển khai'}</span></div>
        {tsTb ? (
          <table className="odn-bang sch-bang hs-ts">
            <thead><tr><th>TB / ngày</th><th className="g">Trước</th><th className="g">Sau</th><th className="g">Tăng / giảm</th></tr></thead>
            <tbody>
              <tr><td><b>Doanh thu</b></td><td className="g">{tien(tsTb.truoc)}</td><td className="g"><b>{tien(tsTb.sau)}</b></td><td className="g"><Lech moi={tsTb.sau} cu={tsTb.truoc} /></td></tr>
              <tr><td><b>Số lượng</b></td><td className="g">{tbN(tsTb.sl_truoc, 1)}</td><td className="g"><b>{tbN(tsTb.sl_sau, 1)}</b></td><td className="g"><Lech moi={tsTb.sl_sau} cu={tsTb.sl_truoc} /></td></tr>
              <tr><td><b>Doanh thu hàng sale</b></td><td className="g">{tien(tsTb.sale_truoc)}</td><td className="g"><b>{tien(tsTb.sale_sau)}</b></td><td className="g"><Lech moi={tsTb.sale_sau} cu={tsTb.sale_truoc} /></td></tr>
            </tbody>
          </table>) : <Trong chu={ch.bat_dau ? 'Chưa có ngày nào sau mốc triển khai' : 'Chưa triển khai — chưa có so sánh trước / sau'} />}
      </section>
    </div>
    <section className="sch-khung">
      <div className="sch-khung-dau"><b>Cơ cấu giá bán</b><span>theo doanh thu · giá sale nếu có, không thì giá bán{cg.khoang ? ' · đã gộp khoảng giá' : ''}</span>
        <button className="tts-link hs-xem" onClick={xemGia}>Xem chi tiết theo giá</button></div>
      <ThanhCoCau phan={cg.ds.map((x) => ({ k: x.k, ten: x.ten, v: x.dt, mau: x.mau }))} cao={16} dv="đ" />
      {cg.ds.some((x) => x.sl) && <div className="hs-gia-dong">{cg.ds.filter((x) => x.sl).map((x) => (
        <span key={x.k}><i style={{ background: x.mau }} /><b>{x.ten}</b> {fmt(x.sl)} cái · {ptTxt(x.dt, cg.ds.reduce((a, y) => a + y.dt, 0))} doanh thu · TB {tbN(x.sl, n)} cái / ngày</span>))}</div>}
    </section>
    <HangBanNhom dongL={dongL} spMap={spMap} n={n} />
  </>);
}

/* ---------- NEW - 3.226.0: HÀNG BÁN TRONG KỲ — ĐỦ mọi mã đã bán (thay "Bán chạy nhất" 8 mã), chia Ngành → Hàng sale / Hàng chính.
   Dòng ngành / dòng loại mang số cộng của nhóm; dòng Tổng cộng = ô Số lượng bán + Doanh thu phía trên (cùng nguồn dòng bán). ---------- */
function HangBanNhom({ dongL, spMap, n }) {
  const { nhom, T } = useMemo(() => {
    const m = new Map();
    for (const r of dongL) {
      const x = m.get(r.bc) || { bc: r.bc, mtc: r.mtc, ng: r.ng, sale: r.sale, hinh: r.hinh, sl: 0, dt: 0, ton: n0(spMap.get(r.bc)?.ton) };
      x.sl += n0(r.sl); x.dt += n0(r.dt); m.set(r.bc, x);
    }
    const ma = [...m.values()].filter((x) => x.sl || x.dt);
    const cong = (ds) => ds.reduce((o, x) => ({ sl: o.sl + x.sl, dt: o.dt + x.dt, ton: o.ton + x.ton, so: o.so + 1 }), { sl: 0, dt: 0, ton: 0, so: 0 });
    const nhom = ['BH', 'NV', 'PK', ''].map((g) => {
      const ds = ma.filter((x) => (g ? x.ng === g : !NG[x.ng]));
      const loai = [true, false].map((sale) => {
        const dl = ds.filter((x) => x.sale === sale).sort((a, b) => b.sl - a.sl || b.dt - a.dt || String(a.mtc).localeCompare(String(b.mtc)));
        return { sale, ds: dl, T: cong(dl) };
      }).filter((l) => l.ds.length);
      return { g, ten: NG[g] || 'Khác', T: cong(ds), loai };
    }).filter((x) => x.T.so);
    return { nhom, T: cong(ma) };
  }, [dongL, spMap]);
  const giaTb = (x) => (x.sl ? tien(x.dt / x.sl) : '—');
  return (
    <section className="sch-khung">
      <div className="sch-khung-dau"><b>Hàng bán trong kỳ</b><span>đủ {fmt(T.so)} mã · {fmt(T.sl)} cái · chia theo ngành, hàng sale / hàng chính · tổng khớp ô Số lượng bán</span></div>
      {!T.so ? <Trong chu="Chưa bán mã nào trong kỳ" /> : (
        <div className="odn-bang-khung">
          <table className="odn-bang sch-bang hs-hb">
            <thead><tr><th className="g">Ảnh</th><th>Mã</th><th className="g">Số lượng</th><th className="g">TB / ngày</th><th className="g">Doanh thu</th><th className="g">Giá bán TB</th><th className="g">Tồn tại CH</th></tr></thead>
            {nhom.map((G) => (
              <tbody key={G.g || 'khac'}>
                <tr className="hs-hb-ng">
                  <td colSpan={2}><b>{G.ten}</b><small>{fmt(G.T.so)} mã · {pt(G.T.sl, T.sl)} số lượng</small></td>
                  <td className="g"><b>{fmt(G.T.sl)}</b></td><td className="g">{tbN(G.T.sl, n)}</td><td className="g"><b>{tien(G.T.dt)}</b></td>
                  <td className="g">{giaTb(G.T)}</td><td className="g">{fmt(G.T.ton)}</td>
                </tr>
                {G.loai.map((L) => [
                  <tr key={'l' + L.sale} className={'hs-hb-loai ' + (L.sale ? 's' : 'c')}>
                    <td colSpan={2}><i />{L.sale ? 'Hàng sale' : 'Hàng chính'}<small>{fmt(L.T.so)} mã · {pt(L.T.sl, G.T.sl)} của {G.ten.toLowerCase()}</small></td>
                    <td className="g"><b>{fmt(L.T.sl)}</b></td><td className="g">{tbN(L.T.sl, n)}</td><td className="g">{tien(L.T.dt)}</td>
                    <td className="g">{giaTb(L.T)}</td><td className="g">{fmt(L.T.ton)}</td>
                  </tr>,
                  ...L.ds.map((x) => (
                    <tr key={x.bc} className="khong-bam hs-hb-ma">
                      <td className="g"><AnhSp url={x.hinh} ma={x.mtc} co={30} /></td><td><b>{x.mtc}</b><small className="sch-phu">{x.bc}</small></td>
                      <td className="g">{fmt(x.sl)}</td><td className="g">{tbN(x.sl, n)}</td><td className="g">{x.dt ? tien(x.dt) : '0'}</td>
                      <td className="g">{giaTb(x)}</td><td className="g">{fmt(x.ton)}</td>
                    </tr>))])}
              </tbody>))}
            <tfoot>
              <tr><td colSpan={2}><b>Tổng cộng {fmt(T.so)} mã</b></td><td className="g"><b>{fmt(T.sl)}</b></td><td className="g">{tbN(T.sl, n)}</td>
                <td className="g"><b>{tien(T.dt)}</b></td><td className="g">{giaTb(T)}</td><td className="g">{fmt(T.ton)}</td></tr>
              <tr><td colSpan={2}><b>Trung bình / ngày</b></td><td className="g" colSpan={2}>{tbN(T.sl, n)} cái</td><td className="g">{tbTien(T.dt, n)}</td><td colSpan={2} /></tr>
            </tfoot>
          </table>
        </div>)}
    </section>);
}

/* ---------- Hàng bán: theo mã / theo mẫu ---------- */
function HangBan({ spKy, n }) {
  const [cap, setCap] = useState('ma');
  const ds = useMemo(() => {
    if (cap === 'ma') return spKy;
    const m = new Map();
    for (const s of spKy) {
      const k = s.mau || s.mtc;
      const x = m.get(k) || { bc: k, mtc: k, mau: k, ng: s.ng, sale: false, hinh: s.hinh, so_ma: 0, sl: 0, dt: 0, sl0: 0, so_don: 0, ton: 0, lan_cuoi: null };
      x.so_ma += 1; x.sl += s.sl; x.dt += s.dt; x.sl0 += n0(s.sl0); x.so_don += s.so_don; x.ton += n0(s.ton); x.sale = x.sale || s.sale; x.hinh = x.hinh || s.hinh;
      if (s.lan_cuoi && (!x.lan_cuoi || s.lan_cuoi > x.lan_cuoi)) x.lan_cuoi = s.lan_cuoi;
      m.set(k, x);
    }
    return [...m.values()].map((x) => ({ ...x, gia_tb: x.sl ? x.dt / x.sl : null, tb: x.sl / n }));
  }, [spKy, cap, n]);
  const [rows, th, thanhLoc] = useSapLoc(ds, { k: 'dt', d: -1 });
  const [hien, chan] = useHienDan(rows, 200);
  const T = rows.reduce((o, s) => ({ sl: o.sl + s.sl, dt: o.dt + s.dt, sl0: o.sl0 + n0(s.sl0), ton: o.ton + n0(s.ton) }), { sl: 0, dt: 0, sl0: 0, ton: 0 });
  return (<>
    <div className="odn-loc">
      <div className="tss-seg">
        <button className={cap === 'ma' ? 'on' : ''} onClick={() => setCap('ma')}>Mã chi tiết</button>
        <button className={cap === 'mau' ? 'on' : ''} onClick={() => setCap('mau')}>Theo mẫu</button>
      </div>
      <span className="odn-phu">Gồm mã bán trong kỳ và mã có bán kỳ trước (để so) · bấm phễu ở tiêu đề để lọc cột</span>
    </div>
    {thanhLoc}
    <div className="odn-bang-khung">
      <table className="odn-bang sch-bang">
        <thead><tr><th className="g">Ảnh</th>{th('mtc', cap === 'mau' ? 'Mẫu' : 'Mã', '', { lay: (r) => `${r.mtc} ${r.bc}` })}
          {cap === 'ma' ? th('mau', 'Mẫu') : th('so_ma', 'Số mã', 'g')}{th('ng', 'Ngành', 'g', { lay: (r) => NG[r.ng] || '' })}
          {th('sale', 'Loại', 'g', { lay: (r) => (r.sale ? 'Sale' : 'Chính') })}{th('gia_tb', 'Giá bán TB', 'g')}
          {th('sl', 'SL', 'g')}{th('tb', 'TB / ngày', 'g')}{th('sl0', 'So kỳ trước', 'g')}{th('dt', 'Doanh thu', 'g')}
          {th('so_don', 'Số đơn', 'g')}{th('ton', 'Tồn tại CH', 'g')}{th('lan_cuoi', 'Bán gần nhất', 'g', { lay: (r) => (r.lan_cuoi ? ngayVN(r.lan_cuoi) : '') })}</tr></thead>
        <tbody>
          {!hien.length && <tr><td colSpan={13} className="odn-trong">Không có mã nào khớp bộ lọc</td></tr>}
          {hien.map((s) => (
            <tr key={s.bc} className="khong-bam">
              <td className="g"><AnhSp url={s.hinh} ma={s.mtc} co={34} /></td>
              <td><b>{s.mtc}</b><small className="sch-phu">{cap === 'mau' ? `${s.so_ma} mã` : s.bc}</small></td>
              <td className={cap === 'ma' ? '' : 'g'}>{cap === 'ma' ? s.mau : s.so_ma}</td><td className="g">{s.ng}</td><td className="g"><ChipLoai sale={s.sale} /></td>
              <td className="g">{s.gia_tb ? <b>{tien(s.gia_tb)}</b> : '—'}{cap === 'ma' && s.sale && s.gia_goc ? <small className="sch-phu"><s className="sch-goc">{tien(s.gia_goc)}</s></small> : null}</td>
              <td className="g"><b>{fmt(s.sl)}</b></td><td className="g">{tbN(s.sl, n)}</td>
              <td className="g">{s.sl || s.sl0 ? <Lech moi={s.sl} cu={s.sl0} /> : '—'}</td>
              <td className="g">{s.dt ? tien(s.dt) : '—'}</td><td className="g">{s.so_don || '—'}</td><td className="g">{fmt(s.ton)}</td>
              <td className="g">{s.lan_cuoi ? ngayVN(s.lan_cuoi).slice(0, 5) : '—'}</td>
            </tr>))}
        </tbody>
        <tfoot>
          <tr><td colSpan={6}><b>Tổng {fmt(rows.length)} {cap === 'mau' ? 'mẫu' : 'mã'}</b></td><td className="g"><b>{fmt(T.sl)}</b></td><td className="g">{tbN(T.sl, n)}</td>
            <td className="g"><Lech moi={T.sl} cu={T.sl0} /></td><td className="g"><b>{tien(T.dt)}</b></td><td /><td className="g">{fmt(T.ton)}</td><td /></tr>
          <tr><td colSpan={6}><b>Trung bình / ngày</b></td><td className="g" colSpan={2}>{tbN(T.sl, n)} cái</td><td /><td className="g">{tbTien(T.dt, n)}</td><td colSpan={3} /></tr>
        </tfoot>
      </table>
      {chan}
    </div>
  </>);
}

/* ---------- Đơn bán: từng dòng / theo đơn ---------- */
function DonBan({ dongL, n }) {
  const [cap, setCap] = useState('don');
  const ds = useMemo(() => {
    if (cap === 'dong') return dongL.map((r, i) => ({ ...r, id: i }));
    const m = new Map();
    for (const r of dongL) {
      const x = m.get(r.don) || { id: r.don, don: r.don, ngay: r.ngay, gio: r.gio, ma: new Set(), sl: 0, dt: 0, dt_sale: 0, sale: false };
      x.ma.add(r.mtc); x.sl += n0(r.sl); x.dt += n0(r.dt); if (r.sale) { x.sale = true; x.dt_sale += n0(r.dt); }
      if (r.gio && (!x.gio || r.gio < x.gio)) x.gio = r.gio;
      m.set(r.don, x);
    }
    return [...m.values()].map((x) => ({ ...x, so_ma: x.ma.size, ds_ma: [...x.ma].join(', ') }));
  }, [dongL, cap]);
  const [rows, th, thanhLoc] = useSapLoc(ds, { k: 'ngay', d: -1 });
  const [hien, chan] = useHienDan(rows, 300);
  const soDon = new Set(rows.map((r) => r.don)).size;
  const T = rows.reduce((o, r) => ({ sl: o.sl + n0(r.sl), dt: o.dt + n0(r.dt) }), { sl: 0, dt: 0 });
  const LAY_NGAY = { lay: (r) => ngayVN(r.ngay) };
  return (<>
    <div className="odn-loc">
      <div className="tss-seg">
        <button className={cap === 'don' ? 'on' : ''} onClick={() => setCap('don')}>Theo đơn</button>
        <button className={cap === 'dong' ? 'on' : ''} onClick={() => setCap('dong')}>Từng dòng hàng</button>
      </div>
    </div>
    {thanhLoc}
    <div className="odn-bang-khung">
      <table className="odn-bang sch-bang">
        {cap === 'don' ? (<>
          <thead><tr>{th('ngay', 'Ngày', '', LAY_NGAY)}{th('gio', 'Giờ', 'g')}{th('don', 'Số đơn')}{th('so_ma', 'Số mã', 'g')}{th('ds_ma', 'Mã trong đơn')}
            {th('sl', 'SL', 'g')}{th('dt', 'Tiền', 'g')}{th('sale', 'Có hàng sale', 'g', { lay: (r) => (r.sale ? 'Có' : 'Không') })}</tr></thead>
          <tbody>
            {!hien.length && <tr><td colSpan={8} className="odn-trong">Không có đơn nào khớp bộ lọc</td></tr>}
            {hien.map((r) => (
              <tr key={r.id} className="khong-bam">
                <td><b>{ngayVN(r.ngay)}</b></td><td className="g">{r.gio || '—'}</td><td className="hs-don">{r.don}</td><td className="g">{r.so_ma}</td>
                <td className="hs-ma">{r.ds_ma}</td><td className="g"><b>{fmt(r.sl)}</b></td><td className="g"><b>{tien(r.dt)}</b></td>
                <td className="g">{r.sale ? <span className="odn-chip cam">{pt(r.dt_sale, r.dt)}</span> : '—'}</td>
              </tr>))}
          </tbody>
        </>) : (<>
          <thead><tr>{th('ngay', 'Ngày', '', LAY_NGAY)}{th('gio', 'Giờ', 'g')}{th('don', 'Số đơn')}{th('mtc', 'Mã', '', { lay: (r) => `${r.mtc} ${r.bc}` })}
            {th('ng', 'Ngành', 'g', { lay: (r) => NG[r.ng] || '' })}{th('sale', 'Loại', 'g', { lay: (r) => (r.sale ? 'Sale' : 'Chính') })}
            {th('sl', 'SL', 'g')}{th('gia', 'Giá', 'g')}{th('dt', 'Thành tiền', 'g')}</tr></thead>
          <tbody>
            {!hien.length && <tr><td colSpan={9} className="odn-trong">Không có dòng nào khớp bộ lọc</td></tr>}
            {hien.map((r) => (
              <tr key={r.id} className="khong-bam">
                <td><b>{ngayVN(r.ngay)}</b></td><td className="g">{r.gio || '—'}</td><td className="hs-don">{r.don}</td>
                <td><b>{r.mtc}</b><small className="sch-phu">{r.bc}</small></td><td className="g">{r.ng}</td><td className="g"><ChipLoai sale={r.sale} /></td>
                <td className="g"><b>{fmt(r.sl)}</b></td><td className="g">{tien(r.gia)}</td><td className="g"><b>{tien(r.dt)}</b></td>
              </tr>))}
          </tbody>
        </>)}
        <tfoot>
          <tr><td colSpan={cap === 'don' ? 5 : 6}><b>Tổng {fmt(soDon)} đơn{cap === 'dong' ? ` · ${fmt(rows.length)} dòng` : ''}</b><small className="sch-phu">{soDon ? `${tien(T.dt / soDon)} / đơn · ${tbN(T.sl, soDon)} cái / đơn` : ''}</small></td>
            <td className="g"><b>{fmt(T.sl)}</b></td>{cap === 'dong' && <td />}<td className="g"><b>{tien(T.dt)}</b></td>{cap === 'don' && <td />}</tr>
          <tr><td colSpan={cap === 'don' ? 5 : 6}><b>Trung bình / ngày</b><small className="sch-phu">{tbN(soDon, n)} đơn / ngày</small></td>
            <td className="g">{tbN(T.sl, n)}</td>{cap === 'dong' && <td />}<td className="g">{tbTien(T.dt, n)}</td>{cap === 'don' && <td />}</tr>
        </tfoot>
      </table>
      {chan}
    </div>
  </>);
}

/* ---------- Tồn hàng sale tại cửa hàng ---------- */
const TT_TON = { chua: ['Chưa bán', 'vang'], dang: ['Đang bán', 'ok'], het: ['Hết tồn', 'do'] };
function TonSale({ d, ng, daBan, n }) {
  const [tt, setTt] = useState('');
  const goc = useMemo(() => (d.sp || []).filter((s) => s.sale && (!ng || s.ng === ng)).map((s) => {
    const b = daBan.get(s.bc) || { sl: 0, dt: 0 };
    const t = n0(s.ton) > 0 ? (b.sl ? 'dang' : 'chua') : b.sl ? 'het' : '';
    return { ...s, sl: b.sl, dt: b.dt, tb: b.sl / n, tt: t };
  }).filter((s) => s.tt), [d, ng, daBan, n]);
  const dem = (k) => goc.filter((s) => s.tt === k).length;
  const ds = useMemo(() => goc.filter((s) => !tt || s.tt === tt), [goc, tt]);
  const [rows, th, thanhLoc] = useSapLoc(ds, { k: 'ton', d: -1 });
  const [hien, chan] = useHienDan(rows, 200);
  const T = rows.reduce((o, s) => ({ ton: o.ton + n0(s.ton), sl: o.sl + s.sl, dt: o.dt + s.dt }), { ton: 0, sl: 0, dt: 0 });
  return (<>
    <div className="tts-nhanh">
      <button className={!tt ? 'on' : ''} onClick={() => setTt('')}>Tất cả <i>{fmt(goc.length)}</i></button>
      {Object.entries(TT_TON).map(([kk, [t]]) => <button key={kk} className={tt === kk ? 'on' : ''} onClick={() => setTt((x) => (x === kk ? '' : kk))}>{t} <i>{fmt(dem(kk))}</i></button>)}
      <span className="odn-phu">Chưa bán = còn tồn mà chưa bán cái nào trong kỳ · Hết tồn = đã bán, tồn tại CH về 0</span>
    </div>
    {thanhLoc}
    <div className="odn-bang-khung">
      <table className="odn-bang sch-bang">
        <thead><tr><th className="g">Ảnh</th>{th('mtc', 'Mã', '', { lay: (r) => `${r.mtc} ${r.bc}` })}{th('mau', 'Mẫu')}{th('ng', 'Ngành', 'g', { lay: (r) => NG[r.ng] || '' })}
          {th('gia_sale', 'Giá gốc → sale', 'g')}{th('ton', 'Tồn tại CH', 'g')}{th('sl', 'Đã bán', 'g')}{th('tb', 'TB / ngày', 'g')}{th('dt', 'Doanh thu', 'g')}
          {th('lan_cuoi', 'Bán gần nhất', 'g', { lay: (r) => (r.lan_cuoi ? ngayVN(r.lan_cuoi) : '') })}{th('tt', 'Tình trạng', 'g', { lay: (r) => TT_TON[r.tt]?.[0] || '' })}</tr></thead>
        <tbody>
          {!hien.length && <tr><td colSpan={11} className="odn-trong">Không có mã nào khớp bộ lọc</td></tr>}
          {hien.map((s) => (
            <tr key={s.bc} className="khong-bam">
              <td className="g"><AnhSp url={s.hinh} ma={s.mtc} co={34} /></td><td><b>{s.mtc}</b><small className="sch-phu">{s.bc}</small></td><td>{s.mau}</td><td className="g">{s.ng}</td>
              <td className="g">{s.gia_goc ? <s className="sch-goc">{tien(s.gia_goc)}</s> : null} <b>{tien(s.gia_sale)}</b></td>
              <td className="g"><b>{fmt(s.ton)}</b></td><td className="g">{fmt(s.sl)}</td><td className="g">{tbN(s.sl, n)}</td><td className="g">{s.dt ? tien(s.dt) : '—'}</td>
              <td className="g">{s.lan_cuoi ? ngayVN(s.lan_cuoi).slice(0, 5) : '—'}</td>
              <td className="g"><span className={'odn-chip ' + TT_TON[s.tt][1]}>{TT_TON[s.tt][0]}</span></td>
            </tr>))}
        </tbody>
        <tfoot>
          <tr><td colSpan={5}><b>Tổng {fmt(rows.length)} mã</b></td><td className="g"><b>{fmt(T.ton)}</b></td><td className="g"><b>{fmt(T.sl)}</b></td><td className="g">{tbN(T.sl, n)}</td>
            <td className="g"><b>{tien(T.dt)}</b></td><td colSpan={2} /></tr>
          <tr><td colSpan={5}><b>Trung bình / ngày</b></td><td /><td className="g" colSpan={2}>{tbN(T.sl, n)} cái</td><td className="g">{tbTien(T.dt, n)}</td><td colSpan={2} /></tr>
        </tfoot>
      </table>
      {chan}
    </div>
  </>);
}

/* ---------- Hàng sale điều chuyển về cửa hàng ---------- */
function HangVe({ d, spMap, ng }) {
  const ds = useMemo(() => (d.ve || []).map((r, i) => ({ ...r, id: i, ng: spMap.get(r.bc)?.ng || '' }))
    .filter((r) => !ng || r.ng === ng), [d, spMap, ng]);
  const [rows, th, thanhLoc] = useSapLoc(ds, { k: 'ngay_tao', d: -1 });
  const [hien, chan] = useHienDan(rows, 300);
  const T = rows.reduce((o, r) => ({ nc: o.nc + n0(r.nhu_cau), x: o.x + n0(r.xuat), nh: o.nh + n0(r.nhap) }), { nc: 0, x: 0, nh: 0 });
  const soPhieu = new Set(rows.map((r) => r.ma_phieu)).size;
  const soNgay = (d.ve || []).length ? Math.max(1, Math.round((new Date(d.den) - new Date((d.ch?.cd_bat_dau) || d.tu)) / 864e5) + 8) : 1;
  return (<>
    <div className="odn-loc"><span className="odn-phu">Phiếu điều chuyển mã sale về cửa hàng từ {ngayVN(congNgay(d.ch?.cd_bat_dau || d.tu, -7))} (7 ngày trước khi chiến dịch bắt đầu) — không phụ thuộc kỳ đang chọn</span></div>
    {thanhLoc}
    <div className="odn-bang-khung">
      <table className="odn-bang sch-bang">
        <thead><tr>{th('ma_phieu', 'Phiếu')}{th('ngay_tao', 'Ngày tạo', 'g', { lay: (r) => (r.ngay_tao ? ngayVN(r.ngay_tao) : '') })}
          {th('ngay_xuat', 'Ngày xuất', 'g', { lay: (r) => (r.ngay_xuat ? ngayVN(r.ngay_xuat) : '') })}{th('mtc', 'Mã', '', { lay: (r) => `${r.mtc} ${r.bc}` })}
          {th('kho', 'Kho nguồn')}{th('nhu_cau', 'Nhu cầu', 'g')}{th('xuat', 'Đã xuất', 'g')}{th('nhap', 'Đã nhập', 'g')}{th('tt', 'Trạng thái', 'g')}</tr></thead>
        <tbody>
          {!hien.length && <tr><td colSpan={9} className="odn-trong">Chưa có phiếu điều chuyển mã sale nào về cửa hàng</td></tr>}
          {hien.map((r) => (
            <tr key={r.id} className="khong-bam">
              <td className="hs-don">{r.ma_phieu}</td><td className="g">{r.ngay_tao ? ngayVN(r.ngay_tao).slice(0, 5) : '—'}</td><td className="g">{r.ngay_xuat ? ngayVN(r.ngay_xuat).slice(0, 5) : '—'}</td>
              <td><b>{r.mtc}</b><small className="sch-phu">{r.bc}</small></td><td>{r.kho}</td>
              <td className="g">{fmt(r.nhu_cau)}</td><td className="g">{fmt(r.xuat)}</td><td className="g"><b>{fmt(r.nhap)}</b></td>
              <td className="g"><span className={'odn-chip ' + (TT_VE[r.tt] || 'xam')}>{r.tt || '—'}</span>{r.tt_ct && r.tt_ct !== r.tt ? <small className="sch-phu">{r.tt_ct}</small> : null}</td>
            </tr>))}
        </tbody>
        <tfoot>
          <tr><td colSpan={5}><b>Tổng {fmt(soPhieu)} phiếu · {fmt(rows.length)} dòng</b></td><td className="g"><b>{fmt(T.nc)}</b></td><td className="g"><b>{fmt(T.x)}</b></td><td className="g"><b>{fmt(T.nh)}</b></td><td /></tr>
          <tr><td colSpan={5}><b>Trung bình / ngày</b><small className="sch-phu">tính trên {soNgay} ngày từ 7 ngày trước chiến dịch</small></td>
            <td className="g">{tbN(T.nc, soNgay)}</td><td className="g">{tbN(T.x, soNgay)}</td><td className="g">{tbN(T.nh, soNgay)}</td><td /></tr>
        </tfoot>
      </table>
      {chan}
    </div>
  </>);
}

/* ---------- NEW - 3.197.0: Theo giá — mức giá bán thực: số lượng, doanh thu, tỷ trọng, TB / ngày, ngành, tồn hàng sale; bấm 1 mức xem các mã ---------- */
function TheoGia({ dongL, spLoc, spMap, n }) {
  const [kieu, setKieu] = useState('');
  const [chon, setChon] = useState(null);
  const { ds, khoang, khoa } = useMemo(() => gopGia(dongL, spLoc, kieu), [dongL, spLoc, kieu]);
  useEffect(() => { setChon(null); }, [kieu]);
  const T = ds.reduce((o, x) => ({ sl: o.sl + x.sl, dt: o.dt + x.dt, bh: o.bh + x.bh, nv: o.nv + x.nv, pk: o.pk + x.pk, ton: o.ton + x.ton, don: o.don }), { sl: 0, dt: 0, bh: 0, nv: 0, pk: 0, ton: 0, don: 0 });
  const soDon = new Set(dongL.map((r) => r.don)).size;
  const dsN = useMemo(() => ds.map((x) => ({ ...x, tb_sl: x.sl / n, tb_dt: x.dt / n })), [ds, n]);
  const [rows, th, thanhLoc] = useSapLoc(dsN, { k: 'k', d: 1 });
  const maxSl = Math.max(1, ...ds.map((x) => x.sl)), maxDt = Math.max(1, ...ds.map((x) => x.dt));
  // các mã ở mức giá đang chọn (hoặc mọi giá)
  const ma = useMemo(() => {
    const m = new Map();
    for (const r of dongL) {
      const k = khoa(r.gia);
      if (chon != null && k !== chon) continue;
      const x = m.get(r.bc) || { bc: r.bc, mtc: r.mtc, ng: r.ng, sale: r.sale, hinh: r.hinh, gia: new Set(), sl: 0, dt: 0, don: new Set() };
      x.gia.add(giaNghin(r.gia)); x.sl += n0(r.sl); x.dt += n0(r.dt); x.don.add(r.don); m.set(r.bc, x);
    }
    return [...m.values()].map((x) => ({ ...x, gia_txt: [...x.gia].sort((a, b) => a - b).map(giaTxt).join(', '), gia_tb: x.sl ? x.dt / x.sl : null, so_don: x.don.size, tb: x.sl / n, ton: n0(spMap.get(x.bc)?.ton) }));
  }, [dongL, chon, khoa, spMap, n]);
  const [rowsM, thM, thanhLocM] = useSapLoc(ma, { k: 'dt', d: -1 });
  const [hienM, chanM] = useHienDan(rowsM, 200);
  const TM = rowsM.reduce((o, x) => ({ sl: o.sl + x.sl, dt: o.dt + x.dt, ton: o.ton + x.ton }), { sl: 0, dt: 0, ton: 0 });
  const tenChon = chon == null ? 'mọi mức giá' : ds.find((x) => x.k === chon)?.ten;
  if (!ds.length) return <Trong chu="Chưa có số bán trong kỳ" />;
  return (<>
    <div className="odn-loc">
      <div className="tss-seg">
        <button className={!kieu ? 'on' : ''} onClick={() => setKieu('')}>Tự động</button>
        <button className={kieu === 'gia' ? 'on' : ''} onClick={() => setKieu('gia')}>Từng mức giá</button>
        <button className={kieu === 'khoang' ? 'on' : ''} onClick={() => setKieu('khoang')}>Gộp khoảng giá</button>
      </div>
      <span className="odn-phu">Giá bán thực = giá sale nếu có, không thì giá bán (làm tròn nghìn){khoang ? ' · đang gộp khoảng giá' : ''} · theo lọc Hàng / Ngành ở trên</span>
    </div>
    <section className="sch-khung">
      <div className="sch-khung-dau"><b>Tỷ trọng theo giá</b><span>thanh trên = doanh thu · thanh dưới = số lượng</span></div>
      <ThanhCoCau phan={ds.map((x) => ({ k: x.k, ten: x.ten, v: x.dt, mau: x.mau }))} cao={16} dv="đ" chu={false} />
      <div style={{ height: 6 }} />
      <ThanhCoCau phan={ds.map((x) => ({ k: x.k, ten: x.ten, v: x.sl, mau: x.mau }))} cao={10} chu={false} />
      <div className="bh-pt-gia" role="group" aria-label="Chọn mức giá">
        <button className={'bh-gc tat' + (chon == null ? ' on' : '')} onClick={() => setChon(null)}><b>Mọi giá</b><em>{fmt(T.sl)} cái</em></button>
        {ds.map((x) => (
          <button key={x.k} className={'bh-gc' + (chon === x.k ? ' on' : '')} onClick={() => setChon(chon === x.k ? null : x.k)}
            title={`${x.ten}: ${fmt(x.sl)} cái (${ptTxt(x.sl, T.sl)}) · ${tien(x.dt)} nghìn đồng (${ptTxt(x.dt, T.dt)}) · TB ${tbN(x.sl, n)} cái / ngày`}>
            <i style={{ background: x.mau }} /><b>{x.ten}</b><em>{x.sl ? ptTxt(x.dt, T.dt) : 'chưa bán'}</em>
            <u><s style={{ width: (x.dt / Math.max(1, T.dt)) * 100 + '%', background: x.mau }} /></u>
          </button>))}
      </div>
    </section>
    {thanhLoc}
    <div className="odn-bang-khung">
      <table className="odn-bang sch-bang hs-gia-bang">
        <thead><tr>{th('k', khoang ? 'Khoảng giá' : 'Giá bán', '', { lay: (r) => r.ten })}{th('so_ma', 'Số mã', 'g')}{th('so_don', 'Số đơn', 'g')}
          {th('sl', 'Số lượng', 'g')}<th className="g">Tỷ trọng SL</th>{th('tb_sl', 'TB SL / ngày', 'g')}
          {th('dt', 'Doanh thu', 'g')}<th className="g">Tỷ trọng DS</th>{th('tb_dt', 'TB DS / ngày', 'g')}
          {khoang && th('gia_tb', 'Giá TB / cái', 'g')}{th('bh', 'SL nón bảo hiểm', 'g')}{th('nv', 'SL nón vải', 'g')}{th('pk', 'SL phụ kiện', 'g')}
          {th('ton', 'Tồn hàng sale ở giá này', 'g')}</tr></thead>
        <tbody>{rows.map((x) => (
          <tr key={x.k} className={chon === x.k ? 'on' : ''} onClick={() => setChon(chon === x.k ? null : x.k)} title="Bấm để xem các mã ở mức giá này">
            <td><span className="hs-gia-ten"><i style={{ background: x.mau }} /><b>{x.ten}</b></span></td>
            <td className="g">{fmt(x.so_ma)}</td><td className="g">{fmt(x.so_don)}</td><td className="g"><b>{fmt(x.sl)}</b></td>
            <td className="g"><span className="hs-ty"><i><s style={{ width: (x.sl / maxSl) * 100 + '%', background: x.mau }} /></i><em>{ptTxt(x.sl, T.sl)}</em></span></td>
            <td className="g">{tbN(x.sl, n)}</td><td className="g"><b>{x.dt ? tien(x.dt) : '—'}</b></td>
            <td className="g"><span className="hs-ty"><i><s style={{ width: (x.dt / maxDt) * 100 + '%', background: x.mau }} /></i><em>{ptTxt(x.dt, T.dt)}</em></span></td>
            <td className="g">{tbTien(x.dt, n)}</td>{khoang && <td className="g">{x.gia_tb ? tien(x.gia_tb) : '—'}</td>}
            <td className="g">{x.bh ? fmt(x.bh) : '—'}</td><td className="g">{x.nv ? fmt(x.nv) : '—'}</td><td className="g">{x.pk ? fmt(x.pk) : '—'}</td>
            <td className="g">{x.ton ? <>{fmt(x.ton)}<small className="sch-phu">{x.ma_ton} mã</small></> : '—'}</td>
          </tr>))}</tbody>
        <tfoot>
          <tr><td><b>Tổng {fmt(rows.length)} {khoang ? 'khoảng giá' : 'mức giá'}</b></td><td className="g">{fmt(new Set(dongL.map((r) => r.bc)).size)}</td><td className="g">{fmt(soDon)}</td><td className="g"><b>{fmt(T.sl)}</b></td><td className="g">100%</td>
            <td className="g">{tbN(T.sl, n)}</td><td className="g"><b>{tien(T.dt)}</b></td><td className="g">100%</td><td className="g">{tbTien(T.dt, n)}</td>
            {khoang && <td className="g">{T.sl ? tien(T.dt / T.sl) : '—'}</td>}<td className="g">{fmt(T.bh)}</td><td className="g">{fmt(T.nv)}</td><td className="g">{fmt(T.pk)}</td><td className="g">{fmt(T.ton)}</td></tr>
          <tr><td><b>Giá bán TB / cái</b></td><td colSpan={khoang ? 13 : 12}><b>{T.sl ? tien(T.dt / T.sl) : '—'}</b><small className="sch-phu">{soDon ? `${tien(T.dt / soDon)} / đơn · ${tbN(T.sl, soDon)} cái / đơn` : ''}</small></td></tr>
        </tfoot>
      </table>
    </div>

    <section className="sch-khung-dau hs-gia-ma"><b>Các mã bán ở {tenChon}</b><span>{fmt(rowsM.length)} mã · bấm 1 dòng giá ở bảng trên hoặc 1 ô giá để đổi</span></section>
    {thanhLocM}
    <div className="odn-bang-khung">
      <table className="odn-bang sch-bang">
        <thead><tr><th className="g">Ảnh</th>{thM('mtc', 'Mã', '', { lay: (r) => `${r.mtc} ${r.bc}` })}{thM('ng', 'Ngành', 'g', { lay: (r) => NG[r.ng] || '' })}
          {thM('sale', 'Loại', 'g', { lay: (r) => (r.sale ? 'Sale' : 'Chính') })}{thM('gia_txt', 'Giá đã bán', 'g')}{thM('sl', 'SL', 'g')}{thM('tb', 'TB / ngày', 'g')}
          {thM('dt', 'Doanh thu', 'g')}{thM('so_don', 'Số đơn', 'g')}{thM('ton', 'Tồn tại CH', 'g')}</tr></thead>
        <tbody>
          {!hienM.length && <tr><td colSpan={10} className="odn-trong">Không có mã nào</td></tr>}
          {hienM.map((x) => (
            <tr key={x.bc} className="khong-bam">
              <td className="g"><AnhSp url={x.hinh} ma={x.mtc} co={34} /></td><td><b>{x.mtc}</b><small className="sch-phu">{x.bc}</small></td>
              <td className="g">{x.ng}</td><td className="g"><ChipLoai sale={x.sale} /></td><td className="g">{x.gia_txt}</td>
              <td className="g"><b>{fmt(x.sl)}</b></td><td className="g">{tbN(x.sl, n)}</td><td className="g">{tien(x.dt)}</td><td className="g">{x.so_don}</td><td className="g">{fmt(x.ton)}</td>
            </tr>))}
        </tbody>
        <tfoot>
          <tr><td colSpan={5}><b>Tổng {fmt(rowsM.length)} mã</b></td><td className="g"><b>{fmt(TM.sl)}</b></td><td className="g">{tbN(TM.sl, n)}</td><td className="g"><b>{tien(TM.dt)}</b></td><td /><td className="g">{fmt(TM.ton)}</td></tr>
          <tr><td colSpan={5}><b>Trung bình / ngày</b></td><td className="g" colSpan={2}>{tbN(TM.sl, n)} cái</td><td className="g">{tbTien(TM.dt, n)}</td><td colSpan={2} /></tr>
        </tfoot>
      </table>
      {chanM}
    </div>
  </>);
}

/* ---------- NEW - 3.215.0: thẻ số lượng theo ngành (đầu hồ sơ) ---------- */
function TheNganh({ g, x, tong, n, cho, chon, bam, xem }) {
  const chinh = x.sl - x.sl_sale;
  const wS = x.sl ? (x.sl_sale / x.sl) * 100 : 0;
  return (
    <div className={'sc5-ng-the' + (chon ? ' on' : '')} role="button" tabIndex={0} aria-pressed={chon} onClick={bam}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); bam(); } }}
      title={chon ? `Đang xem riêng ${NG[g]} ở các bảng bên dưới — bấm lần nữa để xem lại tất cả` : `Bấm để xem riêng ${NG[g]} ở các bảng bên dưới`}>
      <div className="dau"><b>{NG[g]}</b><span>{cho ? '' : tong ? `${pt(x.sl, tong)} số lượng` : '—'}</span></div>
      <div className="so">
        <b>{cho ? '…' : fmt(x.sl)}</b><i>cái</i>
        {!cho && <><em>TB {tbN(x.sl, n)} / ngày</em><Lech moi={x.sl} cu={x.sl0} /></>}
      </div>
      <div className="thanh" title={`Hàng sale ${fmt(x.sl_sale)} · hàng chính ${fmt(chinh)}`}><i className="s" style={{ width: wS + '%' }} /><i className="c" style={{ width: (x.sl ? 100 - wS : 0) + '%' }} /></div>
      <dl>
        <div><dt><i className="s" />Hàng sale</dt><dd>{fmt(x.sl_sale)}<small>{pt(x.sl_sale, x.sl)}</small></dd></div>
        <div><dt><i className="c" />Hàng chính</dt><dd>{fmt(chinh)}<small>{pt(chinh, x.sl)}</small></dd></div>
        <div><dt>Doanh thu</dt><dd>{tien(x.dt)}<small>TB {tbTien(x.dt, n)} / ngày</small></dd></div>
        <div><dt>Tồn hàng sale</dt><dd>{fmt(x.ton)}<small>{fmt(x.ma_ton)} mã</small></dd></div>
      </dl>
      <button type="button" className="xem" onClick={(e) => { e.stopPropagation(); xem(); }}>Xem chi tiết từng mẫu</button>
    </div>);
}

/* ---------- NEW - 3.215.0: thẻ Theo ngành — chi tiết số lượng từng mẫu / mã, tách theo ngành ---------- */
function TheoNganh({ spKy, n, cuon }) {
  const [cap, setCap] = useState('mau');
  const ref = useRef({});
  useEffect(() => {
    if (!cuon) return;
    const g = cuon.split('|')[0];
    setTimeout(() => ref.current[g]?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  }, [cuon]);
  const nhom = ['BH', 'NV', 'PK'].map((g) => ({ g, ds: spKy.filter((s) => s.ng === g) })).filter((x) => x.ds.length);
  return (<>
    <div className="odn-loc">
      <div className="tss-seg">
        <button className={cap === 'mau' ? 'on' : ''} onClick={() => setCap('mau')}>Theo mẫu</button>
        <button className={cap === 'ma' ? 'on' : ''} onClick={() => setCap('ma')}>Mã chi tiết</button>
      </div>
      <span className="odn-phu">Số lượng bán trong kỳ của từng {cap === 'mau' ? 'mẫu' : 'mã'}, tách riêng mũ bảo hiểm và nón vải · bấm tiêu đề cột để sắp xếp</span>
    </div>
    {!nhom.length && <Trong chu="Chưa bán mã nào trong kỳ" />}
    {nhom.map(({ g, ds }) => <div key={g} ref={(el) => { ref.current[g] = el; }} className="sc5-ngb-khoi"><BangNganh g={g} ds={ds} n={n} cap={cap} /></div>)}
  </>);
}

function BangNganh({ g, ds, n, cap }) {
  const rows0 = useMemo(() => {
    const coSo = ds.filter((s) => s.sl || n0(s.sl0) || n0(s.ton));
    if (cap === 'ma') return coSo.map((s) => ({ ...s, sl_s: s.sale ? s.sl : 0, sl_c: s.sale ? 0 : s.sl }));
    const m = new Map();
    for (const s of coSo) {
      const k = s.mau || s.mtc;
      const x = m.get(k) || { bc: k, mtc: k, hinh: s.hinh, so_ma: 0, sl: 0, sl_s: 0, sl_c: 0, sl0: 0, dt: 0, ton: 0 };
      x.so_ma += 1; x.sl += s.sl; x.dt += s.dt; x.sl0 += n0(s.sl0); x.ton += n0(s.ton); x.hinh = x.hinh || s.hinh;
      if (s.sale) x.sl_s += s.sl; else x.sl_c += s.sl;
      m.set(k, x);
    }
    return [...m.values()];
  }, [ds, cap]);
  const rows1 = useMemo(() => rows0.map((r) => ({ ...r, tb: r.sl / n })), [rows0, n]);
  const [rows, th, thanhLoc] = useSapLoc(rows1, { k: 'sl', d: -1 });
  const T = rows.reduce((o, r) => ({ sl: o.sl + r.sl, s: o.s + r.sl_s, c: o.c + r.sl_c, sl0: o.sl0 + n0(r.sl0), dt: o.dt + r.dt, ton: o.ton + n0(r.ton) }),
    { sl: 0, s: 0, c: 0, sl0: 0, dt: 0, ton: 0 });
  const laMau = cap === 'mau';
  return (
    <section className={'sch-khung sc5-ngb' + (g === 'PK' ? ' pk' : '')}>
      <div className="sch-khung-dau sc5-ngb-dau">
        <b>{NG[g]}</b>
        <span><b className="so">{fmt(T.sl)}</b> cái · TB {tbN(T.sl, n)} / ngày · hàng sale {fmt(T.s)} · hàng chính {fmt(T.c)} · {fmt(rows.length)} {laMau ? 'mẫu' : 'mã'}</span>
      </div>
      {thanhLoc}
      <div className="odn-bang-khung">
        <table className="odn-bang sch-bang">
          <thead><tr>
            <th className="g">Ảnh</th>{th('mtc', laMau ? 'Mẫu' : 'Mã', '', { lay: (r) => `${r.mtc} ${r.bc}` })}
            {laMau ? th('so_ma', 'Số mã', 'g') : th('sale', 'Loại', 'g', { lay: (r) => (r.sale ? 'Sale' : 'Chính') })}
            {th('sl', 'Số lượng', 'g')}{th('tb', 'TB / ngày', 'g')}
            {th('sl_s', 'Hàng sale', 'g')}{th('sl_c', 'Hàng chính', 'g')}
            {th('sl0', 'So kỳ trước', 'g')}{th('dt', 'Doanh thu', 'g')}{th('ton', 'Tồn tại CH', 'g')}
          </tr></thead>
          <tbody>
            {!rows.length && <tr><td colSpan={10} className="odn-trong">Không có {laMau ? 'mẫu' : 'mã'} nào khớp bộ lọc</td></tr>}
            {rows.map((r) => (
              <tr key={r.bc} className="khong-bam">
                <td className="g"><AnhSp url={r.hinh} ma={r.mtc} co={34} /></td>
                <td><b>{r.mtc}</b><small className="sch-phu">{laMau ? `${r.so_ma} mã` : r.bc}</small></td>
                <td className="g">{laMau ? r.so_ma : <ChipLoai sale={r.sale} />}</td>
                <td className="g"><b>{r.sl ? fmt(r.sl) : '—'}</b></td><td className="g">{r.sl ? tbN(r.sl, n) : '—'}</td>
                <td className="g sc5-ngb-s">{r.sl_s ? fmt(r.sl_s) : '—'}</td><td className="g sc5-ngb-c">{r.sl_c ? fmt(r.sl_c) : '—'}</td>
                <td className="g">{r.sl || r.sl0 ? <Lech moi={r.sl} cu={r.sl0} /> : '—'}</td>
                <td className="g">{r.dt ? tien(r.dt) : '—'}</td><td className="g">{fmt(r.ton)}</td>
              </tr>))}
          </tbody>
          <tfoot>
            <tr><td colSpan={3}><b>Tổng {NG[g].toLowerCase()}</b></td><td className="g"><b>{fmt(T.sl)}</b></td><td className="g">{tbN(T.sl, n)}</td>
              <td className="g sc5-ngb-s"><b>{fmt(T.s)}</b></td><td className="g sc5-ngb-c"><b>{fmt(T.c)}</b></td>
              <td className="g"><Lech moi={T.sl} cu={T.sl0} /></td><td className="g"><b>{tien(T.dt)}</b></td><td className="g">{fmt(T.ton)}</td></tr>
            <tr><td colSpan={3}><b>Trung bình / ngày</b></td><td className="g" colSpan={2}>{tbN(T.sl, n)} cái</td>
              <td className="g">{tbN(T.s, n)}</td><td className="g">{tbN(T.c, n)}</td><td /><td className="g">{tbTien(T.dt, n)}</td><td /></tr>
          </tfoot>
        </table>
      </div>
    </section>);
}
