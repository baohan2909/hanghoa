// ============================================================================
// NEW - 3.181.0: PHIẾU NHẬP NHANH.VN (SQL 324 · fn_nh_nhap_ds)
//   3.181.1: tách thành MÀN RIÊNG ở menu KHO & ĐƠN › "Phiếu nhập Nhanh" — có bộ lọc ngày riêng (Từ / Đến + Hôm nay · Hôm qua · 7 ngày …),
//            lọc kho · kiểu · người nhập · đối chiếu, ô tìm; không còn nằm lẫn trong thẻ của màn Online
//   Xem kho có vừa nhập phiếu nào vào Nhanh.vn không, nhập những gì.
//   · Danh sách phiếu nhập theo khoảng ngày đang xem (mới nhất trước) — bấm 1 phiếu → chi tiết từng mã + số lượng (có hình).
//   · Đối chiếu phiếu Odoo (mã PDCK / XKDC trong ghi chú): Khớp · Lệch · Odoo chưa ghi xuất · Nhập khác (không có phiếu Odoo).
//   · Cảnh báo phiếu Odoo ĐÃ XUẤT về kho online mà CHƯA thấy phiếu nhập Nhanh.
//   · Nút "Lấy phiếu mới" = lấy ngay tồn + phiếu nhập từ Nhanh (dùng lại fn_nh_chay 'ton', không đổi lịch chạy).
//   · Xuất Excel (danh sách + từng dòng) · In phiếu (bản giấy A4).
// ============================================================================
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { sb } from '../lib/supabase.js';
import { Sel, DateBox, isoVN } from '../lib/ui.jsx';
import { useApp } from '../App.jsx';
import { IcRefresh, IcSearch, IcAlert } from '../lib/icons.jsx';
import { useSap, useHienDan, AnhSp } from '../lib/bao-cao/thanhPhan.jsx';
import { fmt, ngayVN, soNgayKy, tbN } from '../lib/bao-cao/hangSo.js';

const TIEN_TO_HINH = 'https://nonson.vn/vnt_upload/product/';
const hinh = (p) => (!p ? null : /^https?:/.test(p) ? p : TIEN_TO_HINH + p);
const KHO = { 137071: 'Kho Online Nón Sơn' };
const tenKho = (k) => KHO[k] || 'Kho Nhanh ' + k;
const KIEU = { 5: 'Nhà cung cấp', 10: 'Nhập khác', 3: 'Chuyển kho', 8: 'Kiểm kho' };
const tenKieu = (k) => KIEU[k] || 'Kiểu ' + k;
const gio = (s) => (s ? new Date(s).toLocaleString('vi', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) : '—');
const gioDu = (s) => (s ? new Date(s).toLocaleString('vi', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }) : '—');

// trạng thái đối chiếu 1 phiếu với Odoo
function doiChieu(p) {
  if (!p.odoo?.length) return { k: 'khac', ten: 'Không có phiếu Odoo', cls: 'xam' };
  if (p.sl_odoo == null || (p.sl_odoo === 0 && p.sl > 0)) return { k: 'cho', ten: 'Odoo chưa ghi xuất', cls: 'vang' };
  const l = p.sl - p.sl_odoo;
  const lechDong = (p.dong || []).some((d) => d[3] != null && d[2] !== d[3]) || (p.dong || []).some((d) => d[3] == null);
  if (l === 0 && !lechDong) return { k: 'khop', ten: 'Khớp Odoo', cls: 'ok' };
  return { k: 'lech', ten: l === 0 ? 'Lệch từng mã' : (l > 0 ? 'Nhập dư ' : 'Nhập thiếu ') + fmt(Math.abs(l)), cls: 'do' };
}

const truNgay = (n, tu = new Date()) => { const d = new Date(tu); d.setDate(d.getDate() - n); return isoVN(d); };
const NHANH = [
  ['Hôm nay', () => [isoVN(), isoVN()]],
  ['Hôm qua', () => [truNgay(1), truNgay(1)]],
  ['7 ngày', () => [truNgay(6), isoVN()]],
  ['30 ngày', () => [truNgay(29), isoVN()]],
  ['Tháng này', () => { const d = new Date(); return [isoVN(new Date(d.getFullYear(), d.getMonth(), 1)), isoVN()]; }],
  ['Tháng trước', () => { const d = new Date(); return [isoVN(new Date(d.getFullYear(), d.getMonth() - 1, 1)), isoVN(new Date(d.getFullYear(), d.getMonth(), 0))]; }],
];
const nho = { tu: null, den: null };   // nhớ khoảng ngày trong phiên

export default function PhieuNhapNhanh() {
  const { user, baoToast } = useApp();
  const [tu, setTu] = useState(nho.tu || truNgay(6));
  const [den, setDen] = useState(nho.den || isoVN());
  useEffect(() => { nho.tu = tu; nho.den = den; }, [tu, den]);
  const [kho, setKho] = useState('');
  const [kieu, setKieu] = useState('');
  const [nguoi, setNguoi] = useState('');
  const [d, setD] = useState(null);
  const [loi, setLoi] = useState('');
  const [dang, setDang] = useState(false);
  const [lan, setLan] = useState(0);
  const [q, setQ] = useState('');
  const [loai, setLoai] = useState('');
  const [mo, setMo] = useState(null);

  useEffect(() => {
    let huy = false;
    setDang(true); setLoi('');
    sb.rpc('fn_nh_nhap_ds', { p_token: user.token, p_tu: tu, p_den: den }).then(({ data, error }) => {
      if (huy) return;
      setDang(false);
      if (error) setLoi(error.message || 'Không tải được'); else setD(data);
    });
    return () => { huy = true; };
  }, [tu, den, lan, user.token]);

  const sp = d?.sp || {};
  const nKy = soNgayKy(d?.tu || tu, d?.den || den);
  const ds = useMemo(() => (d?.ds || []).map((p) => {
    const dc = doiChieu(p);
    return { ...p, dc, dck: dc.k, so_ma: (p.dong || []).filter((x) => x[2] > 0).length, odoo_txt: (p.odoo || []).join(', '), lech: p.sl_odoo == null ? null : p.sl - p.sl_odoo };
  }), [d]);
  const dem = useMemo(() => {
    const o = { khop: 0, lech: 0, cho: 0, khac: 0 };
    ds.forEach((p) => { o[p.dck] += 1; });
    return o;
  }, [ds]);
  const loc = useMemo(() => {
    const t = q.trim().toUpperCase();
    return ds.filter((p) => (!loai || p.dck === loai) && (!kho || String(p.kho) === kho) && (!kieu || String(p.kieu) === kieu)
      && (!nguoi || (p.nguoi || '') === nguoi) && (!t
      || String(p.id).includes(t) || String(p.mo_ta || '').toUpperCase().includes(t) || p.odoo_txt.toUpperCase().includes(t)
      || String(p.nguoi || '').toUpperCase().includes(t)
      || (p.dong || []).some((x) => String(x[1] || '').toUpperCase().includes(t) || String(x[0] || '').includes(t))));
  }, [ds, q, loai, kho, kieu, nguoi]);
  const [rows, th] = useSap(loc, { k: 'luc', d: -1 });
  const [hien, chan] = useHienDan(rows, 200);
  const T = useMemo(() => {
    const o = { sl: 0, ma: new Set(), odoo: 0, coOdoo: false };
    loc.forEach((p) => { o.sl += p.sl || 0; (p.dong || []).forEach((x) => x[2] > 0 && o.ma.add(x[0])); if (p.sl_odoo != null) { o.odoo += p.sl_odoo; o.coOdoo = true; } });
    return o;
  }, [loc]);
  const chua = d?.chua || [];
  const opt = (k, ten, f) => [{ value: '', label: ten }, ...[...new Set(ds.map((p) => String(p[k] ?? '')).filter(Boolean))].sort().map((v) => ({ value: v, label: f ? f(v) : v }))];
  const coLoc = !!(q || loai || kho || kieu || nguoi);
  const phieuMo = mo ? ds.find((p) => p.id === mo) : null;

  const layMoi = async () => {
    const { data, error } = await sb.rpc('fn_nh_chay', { p_token: user.token, p_viec: 'ton' });
    if (error) { baoToast('Chưa lấy được: ' + error.message); return; }
    if (data?.kq === 'dang_chay') { baoToast(`Nhanh đang chạy lượt khác — thử lại sau ${data.con_giay || 60} giây`); return; }
    baoToast('Đang lấy phiếu nhập mới từ Nhanh (~1 phút) — xong tự hiện');
    setTimeout(() => setLan((x) => x + 1), 70000);
  };

  const xuatExcel = async () => {
    const { excelBlob } = await import('../lib/bao-cao/excel.js');
    const ghi = `Từ ${ngayVN(d.tu)} đến ${ngayVN(d.den)} · ${loc.length} phiếu · lấy lúc ${gioDu(d.lay?.luc)}`;
    const dong = [];
    loc.forEach((p) => (p.dong || []).forEach((x) => { const s = sp[x[0]] || []; dong.push({ p, x, s }); }));
    const blob = await excelBlob([
      { ten: 'Phiếu nhập', tieuDe: 'PHIẾU NHẬP NHANH.VN', ghiChu: ghi, dong: loc,
        cot: [{ ten: 'Ngày', k: 'ngay', w: 11 }, { ten: 'Giờ tạo', f: (p) => gio(p.luc), w: 13 }, { ten: 'Phiếu Nhanh', k: 'id', w: 12 },
          { ten: 'Kho', f: (p) => tenKho(p.kho), w: 20 }, { ten: 'Kiểu', f: (p) => tenKieu(p.kieu), w: 13 }, { ten: 'Người nhập', k: 'nguoi', w: 22 },
          { ten: 'Ghi chú', k: 'mo_ta', w: 34 }, { ten: 'Phiếu Odoo', k: 'odoo_txt', w: 18 }, { ten: 'Số mã', k: 'so_ma', kieu: 'so', w: 8 },
          { ten: 'SL nhập', k: 'sl', kieu: 'so', w: 10 }, { ten: 'SL Odoo xuất', k: 'sl_odoo', kieu: 'so', w: 12 }, { ten: 'Lệch', k: 'lech', kieu: 'so', w: 8 },
          { ten: 'Đối chiếu', f: (p) => p.dc.ten, w: 18 }],
        tong: { ngay: 'TỔNG', sl: T.sl, so_ma: T.ma.size, sl_odoo: T.coOdoo ? T.odoo : null } },
      { ten: 'Chi tiết mã', tieuDe: 'CHI TIẾT TỪNG MÃ', ghiChu: ghi, dong,
        cot: [{ ten: 'Ngày', f: (r) => r.p.ngay, w: 11 }, { ten: 'Phiếu Nhanh', f: (r) => r.p.id, w: 12 }, { ten: 'Phiếu Odoo', f: (r) => r.p.odoo_txt, w: 18 },
          { ten: 'Mã hàng', f: (r) => r.x[1] || r.s[4] || '', w: 24 }, { ten: 'Barcode', f: (r) => r.x[0], w: 16 }, { ten: 'Nhóm hàng', f: (r) => r.s[0] || '', w: 30 },
          { ten: 'Ngành', f: (r) => r.s[1] || '', w: 13 }, { ten: 'Giá niêm yết', f: (r) => r.s[3], kieu: 'tien', w: 12 },
          { ten: 'SL nhập', f: (r) => r.x[2], kieu: 'so', w: 9 }, { ten: 'SL Odoo xuất', f: (r) => r.x[3], kieu: 'so', w: 12 },
          { ten: 'Lệch', f: (r) => (r.x[3] == null ? null : r.x[2] - r.x[3]), kieu: 'so', w: 8 }] },
      ...(chua.length ? [{ ten: 'Odoo chưa nhập Nhanh', tieuDe: 'PHIẾU ODOO ĐÃ XUẤT VỀ KHO ONLINE NHƯNG CHƯA NHẬP NHANH.VN', ghiChu: ghi, dong: chua,
        cot: [{ ten: 'Phiếu Odoo', k: 'pdck', w: 18 }, { ten: 'Kho nhận', k: 'den', w: 12 }, { ten: 'Kho xuất', k: 'nguon', w: 28 }, { ten: 'Ngày xuất', k: 'ngay_xuat', w: 12 },
          { ten: 'Trạng thái', k: 'tt', w: 12 }, { ten: 'Số mã', k: 'so_ma', kieu: 'so', w: 8 }, { ten: 'SL đã xuất', k: 'sl', kieu: 'so', w: 11 }] }] : []),
    ]);
    const u = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = u; a.download = `PhieuNhap_Nhanh_${d.tu}_${d.den}.xlsx`; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 60000);
  };

  return (
    <>
      <div className="cmdbar">
        <h1>Phiếu nhập Nhanh.vn</h1>
        <div className="sub">Kho có vừa nhập phiếu nào vào Nhanh.vn không, nhập những gì — bấm 1 phiếu để xem từng mã, số lượng, đối chiếu phiếu Odoo.</div>
      </div>
      <div className="odn tts bo pnn">
      <div className="odn-loc pnn-thanh">
        <label className="odn-tim"><IcSearch />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Số phiếu, mã PDCK / XKDC, mã hàng, barcode, người nhập…" /></label>
        <DateBox label="Từ" value={tu} onChange={(v) => setTu(v > den ? den : v)} />
        <DateBox label="Đến" value={den} onChange={(v) => setDen(v < tu ? tu : v)} />
        <Sel value={kho} onChange={setKho} placeholder="Kho" options={opt('kho', 'Mọi kho', (v) => tenKho(v))} />
        <Sel value={kieu} onChange={setKieu} placeholder="Kiểu nhập" options={opt('kieu', 'Mọi kiểu', (v) => tenKieu(v))} />
        <Sel value={nguoi} onChange={setNguoi} placeholder="Người nhập" options={opt('nguoi', 'Mọi người nhập')} />
        {coLoc && <button className="odn-nut-phu" onClick={() => { setQ(''); setLoai(''); setKho(''); setKieu(''); setNguoi(''); }}>Bỏ lọc</button>}
        <span className="pnn-gian" />
        <button className="odn-nut-phu" onClick={layMoi} title="Lấy ngay tồn online + phiếu nhập mới từ Nhanh (~1 phút)"><IcRefresh /> Lấy phiếu mới</button>
        <button className="odn-nut-phu" disabled={!d || !loc.length} onClick={xuatExcel}>Xuất Excel</button>
      </div>
      <div className="tts-nhanh pnn-ngay">
        {NHANH.map(([ten, f]) => { const [a, b] = f(); return <button key={ten} className={tu === a && den === b ? 'on' : ''} onClick={() => { setTu(a); setDen(b); }}>{ten}</button>; })}
        <span className="odn-phu">Lấy từ Nhanh lần gần nhất: <b>{gioDu(d?.lay?.luc || d?.lay?.ton_luc)}</b> · tự lấy ~20 phút / lần</span>
        {dang && <span className="odn-phu">Đang tải…</span>}
      </div>

      {loi && <div className="odn-bao do"><IcAlert /> Không tải được: {loi} <button onClick={() => setLan((x) => x + 1)}>Thử lại</button></div>}

      <div className="odn-kpi pnn-kpi">
        <div className="odn-k"><b>{d ? fmt(loc.length) : '…'}</b><span>Phiếu nhập</span><em>TB {tbN(loc.length, nKy)} phiếu / ngày</em></div>
        <div className="odn-k"><b>{d ? fmt(T.sl) : '…'}</b><span>Tổng nhập (cái)</span><em>TB {tbN(T.sl, nKy)} cái / ngày</em></div>
        <div className="odn-k"><b>{d ? fmt(T.ma.size) : '…'}</b><span>Mã hàng</span><em>{nKy} ngày · {ngayVN(d?.tu || tu).slice(0, 5)} – {ngayVN(d?.den || den).slice(0, 5)}</em></div>
        <div className="odn-k"><b>{d ? (T.coOdoo ? fmt(T.odoo) : '—') : '…'}</b><span>Odoo đã xuất (phiếu có mã Odoo)</span><em>{T.coOdoo && T.sl !== T.odoo ? 'chênh ' + fmt(T.sl - T.odoo) + ' cái (gồm nhập khác)' : 'đối chiếu theo mã PDCK / XKDC'}</em></div>
      </div>

      <div className="tts-nhanh pnn-loc">
        {[['', 'Tất cả', ds.length], ['khop', 'Khớp Odoo', dem.khop], ['lech', 'Lệch', dem.lech], ['cho', 'Odoo chưa ghi xuất', dem.cho], ['khac', 'Không có phiếu Odoo', dem.khac]].map(([k, ten, so]) => (
          <button key={k || 'all'} className={loai === k ? 'on' : ''} onClick={() => setLoai(k)}>{ten} <i>{fmt(so)}</i></button>
        ))}
      </div>

      {chua.length > 0 && (
        <div className="pnn-canh">
          <b><IcAlert /> {chua.length} phiếu Odoo đã xuất về kho online nhưng CHƯA thấy phiếu nhập trên Nhanh.vn</b>
          <div className="pnn-canh-ds">{chua.map((c) => (
            <span key={c.pdck}><b>{c.pdck}</b> · {c.den} · xuất {ngayVN(c.ngay_xuat).slice(0, 5)} · {fmt(c.so_ma)} mã · <b>{fmt(c.sl)}</b> cái</span>))}</div>
        </div>
      )}

      <div className="odn-bang-khung">
        {!d ? <div className="odn-trong">{dang ? 'Đang tải phiếu nhập…' : 'Chưa có số liệu'}</div>
          : !loc.length ? <div className="odn-trong">Không có phiếu nhập nào trong khoảng ngày này{coLoc ? ' (theo bộ lọc đang chọn)' : ''}</div> : (
          <table className="odn-bang pnn-bang">
            <thead><tr>
              {th('luc', 'Giờ tạo')}{th('id', 'Phiếu Nhanh')}{th('nguoi', 'Người nhập')}{th('mo_ta', 'Ghi chú · Phiếu Odoo')}
              {th('so_ma', 'Số mã', 'g')}{th('sl', 'SL nhập', 'g')}{th('sl_odoo', 'Odoo xuất', 'g')}{th('dck', 'Đối chiếu', 'g')}
            </tr></thead>
            <tbody>
              {hien.map((p) => (
                <tr key={p.id} className="bam" onClick={() => setMo(p.id)} title="Bấm xem chi tiết phiếu">
                  <td><b>{gio(p.luc)}</b><small>{tenKho(p.kho)} · {tenKieu(p.kieu)}</small></td>
                  <td className="pnn-so">#{p.id}</td>
                  <td>{p.nguoi || '—'}</td>
                  <td className="pnn-ghi"><span>{p.mo_ta || '—'}</span>{p.odoo_txt && <small>Odoo: {p.odoo_txt}{p.tt_odoo ? ' · ' + p.tt_odoo : ''}</small>}</td>
                  <td className="g">{fmt(p.so_ma)}</td>
                  <td className="g"><b className="pnn-sl">{fmt(p.sl)}</b></td>
                  <td className="g">{p.sl_odoo == null ? '—' : fmt(p.sl_odoo)}</td>
                  <td className="g"><span className={'odn-chip ' + p.dc.cls}>{p.dc.ten}</span></td>
                </tr>
              ))}
            </tbody>
            <tfoot><tr>
              <td colSpan={4}><b>Tổng {fmt(loc.length)} phiếu</b> · TB {tbN(T.sl, nKy)} cái / ngày</td>
              <td className="g">{fmt(T.ma.size)}</td><td className="g"><b>{fmt(T.sl)}</b></td><td className="g">{T.coOdoo ? fmt(T.odoo) : '—'}</td><td />
            </tr></tfoot>
          </table>)}
        {chan}
      </div>

      {phieuMo && <ChiTiet p={phieuMo} sp={sp} dong={() => setMo(null)} />}
      </div>
    </>
  );
}

/* ================= CHI TIẾT 1 PHIẾU ================= */
function ChiTiet({ p, sp, dong }) {
  useEffect(() => {
    const h = (e) => { if (e.key === 'Escape') dong(); };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  }, [dong]);
  const coOdoo = (p.odoo || []).length > 0;
  const ds = useMemo(() => (p.dong || []).map((x) => {
    const s = sp[x[0]] || [];
    return { bc: x[0], ma: x[1] || s[4] || x[0], sl: x[2] || 0, od: x[3], lech: x[3] == null ? null : (x[2] || 0) - x[3], n3: s[0] || '', ng: s[1] || '', h: hinh(s[2]), gia: s[3] };
  }), [p, sp]);
  const [rows, th] = useSap(ds, { k: 'sl', d: -1 });
  const T = ds.reduce((o, r) => ({ sl: o.sl + r.sl, od: o.od + (r.od || 0) }), { sl: 0, od: 0 });
  const soLech = ds.filter((r) => coOdoo && r.lech !== 0).length;

  const inPhieu = () => {
    const w = window.open('', '_blank');
    if (!w) return;
    const e = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const dongHtml = rows.map((r, i) => `<tr><td class="g">${i + 1}</td><td><b>${e(r.ma)}</b><br><small>${e(r.bc)}</small></td><td>${e(r.n3)}</td><td>${e(r.ng)}</td>`
      + `<td class="g">${r.gia ? fmt(r.gia) : ''}</td><td class="g"><b>${fmt(r.sl)}</b></td>${coOdoo ? `<td class="g">${r.od == null ? '—' : fmt(r.od)}</td><td class="g">${r.lech == null ? 'không có trên Odoo' : r.lech === 0 ? '✓' : (r.lech > 0 ? '+' : '') + fmt(r.lech)}</td>` : ''}</tr>`).join('');
    w.document.write(`<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Phiếu nhập Nhanh #${p.id}</title><style>
      @page{size:A4;margin:12mm} body{font:12px/1.45 Arial,sans-serif;color:#1d2433;margin:0}
      h1{font-size:18px;margin:0 0 2px} .phu{color:#5a6782;margin-bottom:10px}
      .tt{display:grid;grid-template-columns:repeat(4,1fr);gap:6px 14px;border:1px solid #cfd6e0;border-radius:6px;padding:8px 10px;margin-bottom:10px}
      .tt span{color:#5a6782;font-size:11px}.tt b{display:block;font-size:13px;color:#1d2433}
      table{width:100%;border-collapse:collapse}th,td{border:1px solid #cfd6e0;padding:4px 6px;vertical-align:top}th{background:#eef2f5;font-size:11px}
      td.g,th.g{text-align:center} small{color:#5a6782} tfoot td{font-weight:700;background:#f6f8fa}
      .ky{display:flex;justify-content:space-around;margin-top:28px;text-align:center}.ky div{width:30%}.ky small{display:block;margin-top:52px}
    </style></head><body>
      <h1>PHIẾU NHẬP KHO NHANH.VN #${p.id}</h1><div class="phu">In lúc ${gioDu(new Date())}</div>
      <div class="tt"><div><span>Ngày giờ tạo</span><b>${gioDu(p.luc)}</b></div><div><span>Kho nhập</span><b>${e(tenKho(p.kho))}</b></div>
        <div><span>Người nhập</span><b>${e(p.nguoi || '—')}</b></div><div><span>Kiểu</span><b>${e(tenKieu(p.kieu))}</b></div>
        <div style="grid-column:span 2"><span>Ghi chú</span><b>${e(p.mo_ta || '—')}</b></div>
        <div style="grid-column:span 2"><span>Phiếu Odoo</span><b>${e((p.odoo || []).join(', ') || 'Không có')}${p.tt_odoo ? ' · ' + e(p.tt_odoo) : ''}</b></div></div>
      <table><thead><tr><th class="g">#</th><th>Mã hàng</th><th>Nhóm hàng</th><th>Ngành</th><th class="g">Giá niêm yết</th><th class="g">SL nhập</th>${coOdoo ? '<th class="g">Odoo xuất</th><th class="g">Lệch</th>' : ''}</tr></thead>
      <tbody>${dongHtml}</tbody><tfoot><tr><td colspan="5">Tổng ${fmt(ds.filter((r) => r.sl > 0).length)} mã</td><td class="g">${fmt(T.sl)}</td>${coOdoo ? `<td class="g">${fmt(T.od)}</td><td class="g">${T.sl - T.od === 0 ? '✓' : (T.sl - T.od > 0 ? '+' : '') + fmt(T.sl - T.od)}</td>` : ''}</tr></tfoot></table>
      <div class="ky"><div><b>Người nhập</b><small>(ký, ghi rõ họ tên)</small></div><div><b>Người kiểm</b><small>(ký, ghi rõ họ tên)</small></div></div>
      <script>window.onload=function(){window.print()}</script></body></html>`);
    w.document.close();
  };

  return createPortal(
    <div className="modal-nen" onClick={dong}>
      <div className="modal-hop pnn-hop" role="dialog" aria-label={'Phiếu nhập Nhanh ' + p.id} onClick={(e) => e.stopPropagation()}>
        <div className="modal-dau">
          <b>Phiếu nhập Nhanh.vn <span className="pnn-so">#{p.id}</span> <span className={'odn-chip ' + p.dc.cls}>{p.dc.ten}</span></b>
          <button className="modal-x" onClick={dong} aria-label="Đóng">✕</button>
        </div>
        <div className="modal-than">
          <div className="pnn-tt">
            <div><span>Ngày giờ tạo</span><b>{gioDu(p.luc)}</b></div>
            <div><span>Kho nhập</span><b>{tenKho(p.kho)}</b></div>
            <div><span>Người nhập</span><b>{p.nguoi || '—'}</b></div>
            <div><span>Kiểu</span><b>{tenKieu(p.kieu)}</b></div>
            <div className="rong"><span>Ghi chú</span><b>{p.mo_ta || '—'}</b></div>
            <div className="rong"><span>Phiếu Odoo</span><b>{coOdoo ? p.odoo.join(', ') : 'Không có (nhập khác)'}{p.tt_odoo ? ' · ' + p.tt_odoo : ''}</b></div>
          </div>
          <div className="odn-kpi pnn-kpi">
            <div className="odn-k"><b>{fmt(ds.filter((r) => r.sl > 0).length)}</b><span>Mã hàng</span></div>
            <div className="odn-k"><b>{fmt(T.sl)}</b><span>SL nhập (cái)</span></div>
            <div className="odn-k"><b>{coOdoo ? fmt(T.od) : '—'}</b><span>Odoo đã xuất</span></div>
            <div className={'odn-k' + (soLech ? ' do' : '')}><b>{coOdoo ? fmt(soLech) : '—'}</b><span>Mã lệch Odoo</span><em>{coOdoo ? (T.sl - T.od === 0 ? 'tổng khớp' : 'chênh ' + (T.sl - T.od > 0 ? '+' : '') + fmt(T.sl - T.od) + ' cái') : ''}</em></div>
          </div>
          <div className="odn-bang-khung trong">
            <table className="odn-bang pnn-bang">
              <thead><tr>
                <th className="g">Hình</th>{th('ma', 'Mã hàng')}{th('n3', 'Nhóm hàng')}{th('gia', 'Giá niêm yết', 'g')}{th('sl', 'SL nhập', 'g')}
                {coOdoo && th('od', 'Odoo xuất', 'g')}{coOdoo && th('lech', 'Lệch', 'g')}
              </tr></thead>
              <tbody>{rows.map((r) => (
                <tr key={r.bc} className={coOdoo && r.lech !== 0 ? 'pnn-lech' : ''}>
                  <td className="g"><AnhSp url={r.h} ma={r.ma} ten={r.n3} co={52} /></td>
                  <td><b>{r.ma}</b><small>{r.bc}</small></td>
                  <td>{r.n3 || '—'}<small>{r.ng}</small></td>
                  <td className="g">{r.gia ? fmt(r.gia) : '—'}</td>
                  <td className="g"><b className="pnn-sl">{fmt(r.sl)}</b></td>
                  {coOdoo && <td className="g">{r.od == null ? '—' : fmt(r.od)}</td>}
                  {coOdoo && <td className="g">{r.lech == null ? <span className="odn-chip do">không có trên Odoo</span> : r.lech === 0 ? <span className="odn-chip ok">khớp</span>
                    : <span className="odn-chip do">{r.lech > 0 ? '+' : ''}{fmt(r.lech)}</span>}</td>}
                </tr>))}</tbody>
              <tfoot><tr>
                <td colSpan={4}><b>Tổng {fmt(ds.filter((r) => r.sl > 0).length)} mã</b></td>
                <td className="g"><b>{fmt(T.sl)}</b></td>
                {coOdoo && <td className="g">{fmt(T.od)}</td>}{coOdoo && <td className="g">{T.sl - T.od === 0 ? '✓' : (T.sl - T.od > 0 ? '+' : '') + fmt(T.sl - T.od)}</td>}
              </tr></tfoot>
            </table>
          </div>
          <div className="pnn-nut">
            <button className="odn-nut-phu" onClick={inPhieu}>In phiếu</button>
            <button className="odn-nut-phu" onClick={dong}>Đóng</button>
          </div>
        </div>
      </div>
    </div>, document.body);
}
