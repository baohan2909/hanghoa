// =====================================================================================================
// NEW - 3.206.0: CHIA HÀNG CỬA HÀNG SALE (SQL 344)
//   Bảng chia: mỗi SẢN PHẨM 1 hàng ngang (STT · hình · mã · tên · tồn khả dụng kho sale · tổng chia · còn lại) — khối này CỐ ĐỊNH bên trái,
//   mỗi CỬA HÀNG 1 cột dọc (chỉ phần cột cửa hàng cuộn ngang khi nhiều). Sản phẩm xếp tồn nhiều → ít.
//   Cửa hàng: danh sách cửa hàng sale (Sale cửa hàng › Quản lý) — chọn 5 / 7 / 10… cửa hàng để chia; bổ sung cửa hàng mới ngay tại đây.
//   Hàng: CHỈ mã trong danh sách hàng sale. Kho nguồn: mũ bảo hiểm → kho_tong_ma.BH_SALE, nón vải → NV_SALE.
//   Tổng theo từng sản phẩm (cột "Chia" bên trái) + theo từng cửa hàng (dòng tiêu đề cột) + tổng chung (góc trái trên).
//   Nhập nhanh: Enter / mũi tên di chuyển như Excel, dán khối số từ Excel, điền nhanh N cái mỗi ô / chia đều tồn.
//   Xong → Tạo đơn Odoo: mỗi (kho nguồn × cửa hàng) = 1 đơn, mở hộp gửi Odoo dùng chung (lý do mặc định "Hàng sales", tiền tố HS).
//   Bản nháp (cửa hàng đã chọn + số đã nhập) tự lưu trên máy, tải lại trang không mất.
// =====================================================================================================
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { sb } from '../lib/supabase.js';
import { useApp } from '../App.jsx';
import { useOdooCfg, moOdoo, gomDon } from '../lib/odoo.js';
import { Sel, isoVN } from '../lib/ui.jsx';
import { IcRefresh, IcGuiLen, IcAlert } from '../lib/icons.jsx';

const LS = 'ns_chia_sale_v1';
const docLs = () => { try { return JSON.parse(localStorage.getItem(LS)) || {}; } catch { return {}; } };
const ghiLs = (o) => { try { localStorage.setItem(LS, JSON.stringify(o)); } catch { /* bỏ qua */ } };
const fmt = (n) => Number(n || 0).toLocaleString('vi-VN');
const giaK = (v) => (v >= 1e6 ? (Math.round(v / 1e5) / 10).toLocaleString('vi-VN') + 'tr' : Math.round((v || 0) / 1000) + 'k');
const kd = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
const NHOM = { 1: 'Nhóm 1', 2: 'Nhóm 2' };
const tenGon = (t) => String(t || '').replace(/^(Cửa hàng|CH)\s+/i, '').replace(/^[A-ZĐ]{3}\s+/, '').replace(/\s*\(CH\)\s*$/, '');
const tinhCua = (t) => (String(t || '').match(/^([A-ZĐ]{3})\s/) || [])[1] || '';

export default function ChiaSale() {
  const { user, baoToast } = useApp();
  const odoo = useOdooCfg(user);
  const ls0 = useMemo(docLs, []);
  const [d, setD] = useState(null);
  const [dang, setDang] = useState(false);
  const [loi, setLoi] = useState('');
  const [chon, setChon] = useState(ls0.chon || []);          // mã cửa hàng đang chia (theo thứ tự cột)
  const [sl, setSl] = useState(ls0.sl || {});                // { barcode: { ma_ch: số } }
  const [ng, setNg] = useState('');
  const [q, setQ] = useState('');
  const [hetTon, setHetTon] = useState(false);
  const [sx, setSx] = useState('ton');
  const [moChon, setMoChon] = useState(false);
  const [dien, setDien] = useState({ kieu: 'moi', n: 1, max: 3 });
  const lan = useRef(0);

  const tai = useCallback(async () => {
    const l = ++lan.current; setDang(true); setLoi('');
    const { data, error } = await sb.rpc('fn_chia_sale_du_lieu', { p_token: user.token, p_chien_dich: 1 });
    if (l !== lan.current) return;
    setDang(false);
    if (error) { setLoi(/could not find|PGRST202/i.test(error.message || '') ? 'Máy chủ chưa cập nhật phần chia hàng cửa hàng sale' : error.message); return; }
    setD(data);
  }, [user.token]);
  useEffect(() => { tai(); }, [tai]);
  useEffect(() => { ghiLs({ chon, sl }); }, [chon, sl]);

  // ----- dữ liệu -----
  const sp = useMemo(() => (d?.sp || []).map((r, i) => ({ i, barcode: r[0], ma: r[1], mm: r[2], ng: r[3], sku: r[4], ten: r[5], hinh: r[6],
    goc: r[7], sale: r[8], kho: r[9], ton: r[10], thuc: r[11], giu: r[12] })), [d]);
  const dsCh = useMemo(() => (d?.ch || []).map(([ma, ten, kv, nhom, bd, hd]) => ({ ma, ten, kv, nhom, bd, hd })), [d]);
  const chMap = useMemo(() => Object.fromEntries(dsCh.map((c) => [c.ma, c])), [dsCh]);
  // tồn hiện có tại cửa hàng: { ma_ch: { i: tồn } } + tổng hàng sale đang có
  const tonCh = useMemo(() => {
    const m = {};
    Object.entries(d?.ton_ch || {}).forEach(([ma, a]) => { const o = {}; let t = 0; a.forEach(([i, n]) => { o[i] = n; t += n; }); m[ma] = { o, t }; });
    return m;
  }, [d]);
  const cot = useMemo(() => chon.filter((m) => chMap[m] || !d), [chon, chMap, d]);

  // tổng theo sản phẩm / cửa hàng (tính trên TOÀN BỘ mã, kể cả đang ẩn vì bộ lọc)
  const tongSp = useCallback((bc) => cot.reduce((s, m) => s + (sl[bc]?.[m] || 0), 0), [cot, sl]);
  const tongCh = useMemo(() => Object.fromEntries(cot.map((m) => [m, Object.values(sl).reduce((s, o) => s + (o?.[m] || 0), 0)])), [cot, sl]);
  const tongTat = Object.values(tongCh).reduce((s, x) => s + x, 0);
  const soMaChia = sp.filter((p) => tongSp(p.barcode) > 0).length;
  const vuot = sp.filter((p) => tongSp(p.barcode) > p.ton);

  const qq = kd(q.trim());
  // thứ tự hàng CHỐT theo bộ lọc / cách xếp — gõ số không làm hàng nhảy chỗ
  const slChot = useMemo(() => sl, [ng, hetTon, qq, sx, d, cot.length]);   // eslint-disable-line react-hooks/exhaustive-deps
  const hang = useMemo(() => {
    const t = (bc) => cot.reduce((s, m) => s + (slChot[bc]?.[m] || 0), 0);
    const a = sp.filter((p) => (!ng || p.ng === ng) && (hetTon || p.ton > 0 || t(p.barcode) > 0)
      && (!qq || kd(`${p.ma} ${p.mm} ${p.ten} ${p.barcode}`).includes(qq)));
    if (sx === 'ma') a.sort((x, y) => x.ma.localeCompare(y.ma, 'vi'));
    else if (sx === 'chia') a.sort((x, y) => t(y.barcode) - t(x.barcode) || y.ton - x.ton);
    return a;   // mặc định: đúng thứ tự máy chủ = tồn khả dụng nhiều → ít
  }, [sp, ng, hetTon, qq, sx, slChot, cot]);
  const hangRef = useRef(hang); hangRef.current = hang;
  const cotRef = useRef(cot); cotRef.current = cot;

  // ----- nhập số -----
  const datSo = useCallback((bc, ma, v) => {
    const n = Math.max(0, Math.floor(Number(String(v).replace(/\D/g, '')) || 0));
    setSl((s) => {
      const o = { ...(s[bc] || {}) };
      if (n) o[ma] = n; else delete o[ma];
      const t = { ...s }; if (Object.keys(o).length) t[bc] = o; else delete t[bc];
      return t;
    });
  }, []);
  const diChuyen = useCallback((r, c) => {
    const el = document.querySelector(`[data-cs="${r}-${c}"]`);
    if (el) { el.focus(); el.select?.(); el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
  }, []);
  const banPhim = useCallback((e, r, c) => {
    const k = e.key;
    if (k === 'Enter' || k === 'ArrowDown') { e.preventDefault(); diChuyen(e.shiftKey && k === 'Enter' ? r - 1 : r + 1, c); }
    else if (k === 'ArrowUp') { e.preventDefault(); diChuyen(r - 1, c); }
    else if (k === 'ArrowRight') { e.preventDefault(); diChuyen(r, c + 1); }
    else if (k === 'ArrowLeft') { e.preventDefault(); diChuyen(r, c - 1); }
  }, [diChuyen]);
  // dán khối số từ Excel: điền từ ô đang đứng sang phải / xuống dưới
  const dan = useCallback((e, r, c) => {
    const t = e.clipboardData?.getData('text') || '';
    if (!/[\t\n]/.test(t.trim())) return;
    e.preventDefault();
    const dong = t.replace(/\r/g, '').split('\n').filter((x, k, a) => x !== '' || k < a.length - 1);
    const hg = hangRef.current; const ct = cotRef.current;
    setSl((s) => {
      const z = { ...s };
      dong.forEach((ln, dr) => ln.split('\t').forEach((v, dc) => {
        const p = hg[r + dr]; const m = ct[c + dc]; if (!p || !m) return;
        const n = Math.max(0, Math.floor(Number(String(v).replace(/\D/g, '')) || 0));
        const o = { ...(z[p.barcode] || {}) }; if (n) o[m] = n; else delete o[m];
        if (Object.keys(o).length) z[p.barcode] = o; else delete z[p.barcode];
      }));
      return z;
    });
  }, []);

  // điền nhanh cho các mã ĐANG HIỆN: mỗi ô trống N cái / chia đều tồn (tối đa M mỗi ô) — không vượt tồn khả dụng
  const dienNhanh = () => {
    if (!cot.length) { baoToast('Chọn cửa hàng trước'); return; }
    const z = { ...sl }; let them = 0;
    hang.forEach((p) => {
        const o = { ...(z[p.barcode] || {}) };
        let con = p.ton - cot.reduce((t, m) => t + (o[m] || 0), 0);
        if (dien.kieu === 'moi') {
          cot.forEach((m) => { if (o[m] || con <= 0) return; const n = Math.min(dien.n, con); if (n > 0) { o[m] = n; con -= n; them += n; } });
        } else {
          const trong = cot.filter((m) => !o[m]); if (!trong.length || con <= 0) return;
          const moi = Math.min(dien.max, Math.floor(con / trong.length));
          if (moi > 0) trong.forEach((m) => { o[m] = moi; them += moi; });
        }
        if (Object.keys(o).length) z[p.barcode] = o;
    });
    setSl(z);
    baoToast(them ? `Đã điền ${fmt(them)} sản phẩm vào ô trống` : 'Không còn ô trống hoặc hết tồn để điền');
  };
  const xoaHet = () => {
    if (!tongTat) return;
    if (!window.confirm(`Xoá toàn bộ ${fmt(tongTat)} sản phẩm đã nhập cho ${cot.length} cửa hàng?`)) return;
    setSl({});
  };
  const boCh = (m) => {
    if (tongCh[m] && !window.confirm(`Bỏ ${chMap[m]?.ten || m} khỏi bảng? ${fmt(tongCh[m])} sản phẩm đã nhập cho cửa hàng này sẽ bị xoá.`)) return;
    setChon((c) => c.filter((x) => x !== m));
    setSl((s) => { const z = {}; Object.entries(s).forEach(([bc, o]) => { const t = { ...o }; delete t[m]; if (Object.keys(t).length) z[bc] = t; }); return z; });
  };

  // ----- tạo đơn -----
  const taoDong = () => {
    const ds = [];
    sp.forEach((p) => cot.forEach((m) => { const n = sl[p.barcode]?.[m] || 0;
      if (n > 0) ds.push({ tu: p.kho, den: m, den_ten: chMap[m]?.ten || m, sku: p.sku, barcode: p.barcode, sl: n, ma: p.ma }); }));
    return ds;
  };
  const taoDon = () => {
    const dong = taoDong();
    if (!dong.length) { baoToast('Chưa nhập số lượng nào'); return; }
    if (vuot.length && !window.confirm(`⚠ ${vuot.length} mã chia VƯỢT tồn khả dụng kho sale:\n\n${vuot.slice(0, 12).map((p) => `• ${p.ma}: chia ${fmt(tongSp(p.barcode))}, tồn ${fmt(p.ton)}`).join('\n')}${vuot.length > 12 ? `\n… và ${vuot.length - 12} mã khác` : ''}\n\nVẫn mở hộp tạo đơn? (máy chủ sẽ hỏi lại các đơn vượt tồn)`)) return;
    const nguon = 'CHIA_SALE_' + isoVN().replace(/-/g, '') + '_' + new Date().toTimeString().slice(0, 5).replace(':', '');
    const don = gomDon(dong, { prefix: 'HS', tai_lieu_nguon: nguon, ghi_chu: 'Chia hàng cửa hàng sale' });
    const daGui = new Set(don.map((o) => o.kho_yeu_cau));
    moOdoo({
      tieuDe: `Chia hàng cửa hàng sale — ${don.length} đơn · ${fmt(tongTat)} sản phẩm`, man: 'chia_sale', lyDo: 'Hàng sales', don,
      canh: vuot.length ? [`${vuot.length} mã chia vượt tồn khả dụng kho sale — kiểm lại trước khi gửi`] : [],
      onExcel: () => xuatExcel(dong),
      onThanhCong: () => {
        // xoá số của các cửa hàng đã tạo đơn, giữ cửa hàng trên bảng; tải lại tồn
        setSl((s) => { const z = {}; Object.entries(s).forEach(([bc, o]) => { const t = { ...o }; daGui.forEach((m) => delete t[m]); if (Object.keys(t).length) z[bc] = t; }); return z; });
        tai();
      },
    });
  };
  const xuatExcel = async (dong = taoDong()) => {
    if (!dong.length) { baoToast('Chưa nhập số lượng nào'); return; }
    const XLSX = await import('xlsx');
    const rows = dong.map((x) => ({ 'Kho nguồn': x.tu, 'Kho đích': x.den, 'Cửa hàng': x.den_ten, 'Mã hàng': x.ma, 'SKU/ Barcode': x.sku || x.barcode, 'Số lượng': x.sl }));
    const ws = XLSX.utils.json_to_sheet(rows); const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Chia hàng sale');
    XLSX.writeFile(wb, `CHIA_SALE_${isoVN()}.xlsx`);
  };

  const soDon = useMemo(() => new Set(taoDong().map((x) => x.tu + '>' + x.den)).size, [sl, cot, sp]);   // eslint-disable-line react-hooks/exhaustive-deps
  const gioTon = d?.luc_ton ? new Date(d.luc_ton).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '';
  const tongTonHien = hang.reduce((s, p) => s + Math.max(0, p.ton), 0);

  return (
    <div className="cs">
      <div className="cmdbar cs-dau">
        <div className="cmd-title">
          <h2>Chia hàng cửa hàng sale</h2>
          <p>{d ? <>{fmt(sp.filter((p) => p.ton > 0).length)} mã sale còn tồn · kho {d.kho.BH} (mũ bảo hiểm) · {d.kho.NV} (nón vải)
            · {fmt(dsCh.length)} cửa hàng sale{gioTon ? ` · tồn khả dụng lúc ${gioTon}` : ''}</> : 'Chia hàng sale cho nhiều cửa hàng sale cùng lúc'}</p>
        </div>
        <div className="cmd-row">
          <button className="btn-hd" onClick={tai} disabled={dang}><IcRefresh /> {dang ? 'Đang tải…' : 'Tải lại tồn'}</button>
        </div>
      </div>
      {loi && <div className="odn-bao do"><IcAlert /> Không tải được: {loi} <button onClick={tai}>Thử lại</button></div>}

      {/* 1 thanh: chọn cửa hàng · lọc · điền nhanh (cửa hàng đã chọn hiện ngay trên đầu cột, bỏ được bằng ×) */}
      <div className="cs-thanh">
        <button className="btn btn-ai cs-nut-ch" onClick={() => setMoChon(true)}>+ Chọn cửa hàng{cot.length ? ` (${cot.length})` : ''}</button>
        <div className="xb-seg" role="group" aria-label="Ngành">
          {[['', 'Tất cả'], ['BH', 'Mũ bảo hiểm'], ['NV', 'Nón vải']].map(([k, t]) => <button key={k || 'all'} className={ng === k ? 'on' : ''} onClick={() => setNg(k)}>{t}</button>)}
        </div>
        <label className="cs-tim"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm mã, mẫu, tên…" aria-label="Tìm sản phẩm" />{q && <button onClick={() => setQ('')} aria-label="Xoá tìm">×</button>}</label>
        <Sel value={sx} onChange={setSx} options={[{ value: 'ton', label: 'Tồn nhiều → ít' }, { value: 'chia', label: 'Đã chia nhiều trước' }, { value: 'ma', label: 'Mã A → Z' }]} />
        <label className="cs-hop"><input type="checkbox" checked={hetTon} onChange={(e) => setHetTon(e.target.checked)} /> Hiện mã hết tồn</label>
        <span className="cs-day" />
        <div className="cs-dien">
          <div className="xb-seg" role="group" aria-label="Cách điền nhanh">
            <button className={dien.kieu === 'moi' ? 'on' : ''} onClick={() => setDien({ ...dien, kieu: 'moi' })}>Mỗi ô</button>
            <button className={dien.kieu === 'deu' ? 'on' : ''} onClick={() => setDien({ ...dien, kieu: 'deu' })}>Chia đều tồn</button>
          </div>
          {dien.kieu === 'moi'
            ? <label><input type="number" min="1" value={dien.n} onChange={(e) => setDien({ ...dien, n: Math.max(1, Number(e.target.value) || 1) })} /> cái</label>
            : <label>tối đa <input type="number" min="1" value={dien.max} onChange={(e) => setDien({ ...dien, max: Math.max(1, Number(e.target.value) || 1) })} /> / ô</label>}
          <button className="odn-nut-phu" onClick={dienNhanh} title="Chỉ điền vào ô trống của các mã đang hiện, không vượt tồn khả dụng">Điền ô trống</button>
          <button className="odn-nut-phu" onClick={xoaHet} disabled={!tongTat}>Xoá số đã nhập</button>
        </div>
      </div>

      {!d ? <div className="odn-trong">{dang ? 'Đang tải hàng sale và tồn kho…' : 'Chưa có dữ liệu'}</div> : (
        <div className="cs-bang-o">
          <table className="cs-bang" style={{ '--w-ch': (cot.length <= 5 ? 92 : cot.length <= 8 ? 78 : 68) + 'px',
            width: cot.length ? `calc(var(--w-trai) + ${cot.length} * var(--w-ch))` : 'calc(var(--w-trai) + 300px)' }}>
            <thead>
              <tr>
                <th className="g c-stt">#</th>
                <th className={'g c-sp sx' + (sx === 'ma' ? ' on' : '')} onClick={() => setSx('ma')} title="Bấm để xếp theo mã A → Z">Sản phẩm <small>{fmt(hang.length)} mã · tồn {fmt(tongTonHien)}</small></th>
                <th className={'g c-ton sx' + (sx === 'ton' ? ' on' : '')} onClick={() => setSx('ton')} title="Tồn khả dụng kho sale = tồn thực − đang chờ xuất / tạm giữ · bấm để xếp nhiều → ít">Tồn</th>
                <th className={'g c-chia sx' + (sx === 'chia' ? ' on' : '')} onClick={() => setSx('chia')} title="Tổng đã chia · bấm để đưa mã đã chia lên trước">Chia<b>{fmt(tongTat)}</b></th>
                <th className="g c-con">Còn</th>
                {cot.map((m, c) => {
                  const ch = chMap[m] || { ten: m };
                  return (
                    <th key={m} className="c-ch" title={`${ch.ten} (${m})${ch.kv ? ' · ' + ch.kv : ''}${ch.nhom ? ' · ' + NHOM[ch.nhom] : ''}`}>
                      <span className="ten">{tenGon(ch.ten)}</span>
                      <span className="phu">{tinhCua(ch.ten) || m}{ch.nhom ? ' · N' + ch.nhom : ''}</span>
                      <span className="co" title="Tổng hàng sale đang có tại cửa hàng">có {fmt(tonCh[m]?.t || 0)}</span>
                      <b className={tongCh[m] ? 'on' : ''}>{fmt(tongCh[m] || 0)}</b>
                      <button className="bo" onClick={() => boCh(m)} aria-label={'Bỏ cột ' + m} tabIndex={-1}>×</button>
                    </th>);
                })}
                {!cot.length && <th className="c-trong">Chọn cửa hàng để thêm cột chia</th>}
              </tr>
            </thead>
            <tbody>
              {hang.map((p, r) => (
                <Dong key={p.barcode} p={p} r={r} cot={cot} o={sl[p.barcode]} tonCh={tonCh}
                  datSo={datSo} banPhim={banPhim} dan={dan} />))}
              {!hang.length && <tr><td colSpan={5 + Math.max(1, cot.length)} className="cs-trong">Không có mã nào khớp bộ lọc.</td></tr>}
            </tbody>
          </table>
        </div>)}

      {/* thanh chốt dưới */}
      <div className="cs-chot">
        <div className="tt">
          <b>{fmt(tongTat)}</b> sản phẩm · {fmt(soMaChia)} mã · {cot.length} cửa hàng · <b>{soDon}</b> đơn Odoo
          {vuot.length > 0 && <span className="vuot">⚠ {vuot.length} mã vượt tồn</span>}
          <small>Mỗi (kho nguồn × cửa hàng) = 1 đơn · Enter / mũi tên để đi ô · dán được khối số từ Excel</small>
        </div>
        <button className="odn-nut-phu" onClick={() => xuatExcel()} disabled={!tongTat}>Xuất Excel</button>
        {odoo
          ? <button className="btn btn-ai" onClick={taoDon} disabled={!tongTat}><IcGuiLen /> Tạo {soDon || ''} đơn Odoo</button>
          : <span className="cs-goi-y">Tài khoản chưa được mở tạo đơn Odoo — dùng Xuất Excel</span>}
      </div>

      {moChon && <ChonCh ds={dsCh} chon={cot} tonCh={tonCh} user={user} baoToast={baoToast} dong={() => setMoChon(false)}
        luu={(x) => { setChon(x); setMoChon(false); }} taiLai={tai} />}
    </div>);
}

// 1 hàng sản phẩm — memo: chỉ vẽ lại hàng vừa sửa
const Dong = memo(function Dong({ p, r, cot, o, tonCh, datSo, banPhim, dan }) {
  const tong = cot.reduce((s, m) => s + (o?.[m] || 0), 0);
  const con = p.ton - tong;
  return (
    <tr className={(tong ? 'co-chia' : '') + (con < 0 ? ' vuot' : '')}>
      <td className="g c-stt">{r + 1}</td>
      <td className="g c-sp">
        <span className="anh">{p.hinh ? <img src={p.hinh} alt="" loading="lazy" decoding="async" /> : <i>{p.ng}</i>}</span>
        <span className="chu"><span className="l1"><b title={p.barcode}>{p.ma}</b>{p.sale ? <em><s>{giaK(p.goc)}</s> {giaK(p.sale)}</em> : null}</span>
          <small title={p.ten || ''}>{p.ten || p.mm}</small></span>
      </td>
      <td className="g c-ton" title={`Tồn thực ${fmt(p.thuc)}${p.giu ? ` · đang giữ / chờ xuất ${fmt(p.giu)}` : ''} · kho ${p.kho}`}>{fmt(p.ton)}</td>
      <td className="g c-chia">{tong ? fmt(tong) : ''}</td>
      <td className={'g c-con' + (con < 0 ? ' am' : '')}>{tong ? fmt(con) : ''}</td>
      {cot.map((m, c) => {
        const co = tonCh[m]?.o[p.i] || 0; const v = o?.[m] || '';
        return (
          <td key={m} className={'c-o' + (v ? ' on' : '')}>
            {co > 0 && <i className="co" title={`Cửa hàng đang có ${co} cái mã này`}>{co}</i>}
            <input data-cs={`${r}-${c}`} inputMode="numeric" value={v} onChange={(e) => datSo(p.barcode, m, e.target.value)}
              onKeyDown={(e) => banPhim(e, r, c)} onPaste={(e) => dan(e, r, c)} onFocus={(e) => e.target.select()}
              aria-label={`${p.ma} — ${m}`} />
          </td>);
      })}
      {!cot.length && <td className="c-trong" />}
    </tr>);
});

// Hộp chọn cửa hàng sale (+ bổ sung cửa hàng mới vào danh sách sale)
function ChonCh({ ds, chon, tonCh, user, baoToast, dong, luu, taiLai }) {
  const [x, setX] = useState(chon);
  const [q, setQ] = useState('');
  const [nhom, setNhom] = useState('');
  const [dot, setDot] = useState('');
  const [tatCa, setTatCa] = useState(null);
  const [them, setThem] = useState({ ma: '', nhom: '', bd: '' });
  const [dangThem, setDangThem] = useState(false);
  useEffect(() => { const h = (e) => { if (e.key === 'Escape') dong(); }; window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, [dong]);
  useEffect(() => {
    sb.rpc('fn_ds_cua_hang', { p_loai: 'TAT_CA', p_gia_tri: '' }).then(({ data }) => setTatCa((data || []).filter((c) => !ds.some((d) => d.ma === c.ma_ch))));
  }, [ds]);
  const k = kd(q.trim());
  const loc = ds.filter((c) => (!k || kd(c.ten + ' ' + c.ma).includes(k)) && (!nhom || (nhom === 'x' ? !c.nhom : c.nhom === nhom))
    && (!dot || (dot === 'chua' ? !c.bd : !!c.bd)));
  const kvs = [...new Set(loc.map((c) => c.kv || 'Khác'))];
  const doi = (m) => setX((s) => (s.includes(m) ? s.filter((y) => y !== m) : [...s, m]));
  const doiNhom = (cs) => setX((s) => { const het = cs.every((c) => s.includes(c.ma)); return het ? s.filter((y) => !cs.some((c) => c.ma === y)) : [...s, ...cs.map((c) => c.ma).filter((m) => !s.includes(m))]; });
  const themCh = async () => {
    if (!them.ma) return;
    setDangThem(true);
    const { data, error } = await sb.rpc('fn_sale_ch_ql', { p_token: user.token, p_viec: 'them_ch', p_dl: { ma_ch: them.ma, nhom: them.nhom, bat_dau: them.bd } });
    if (!error && !them.bd) await sb.rpc('fn_sale_ch_ql', { p_token: user.token, p_viec: 'sua_ch', p_dl: { ma_ch: them.ma, bat_dau: '' } });   // để trống = chưa triển khai
    setDangThem(false);
    if (error) { baoToast('Không thêm được: ' + error.message); return; }
    baoToast(`Đã thêm ${data?.ten || them.ma} vào danh sách cửa hàng sale`);
    setX((s) => [...s, them.ma]); setThem({ ma: '', nhom: '', bd: '' });
    taiLai();
  };
  return createPortal(
    <div className="modal-nen" onClick={dong}>
      <div className="modal-hop cs-chon" role="dialog" aria-label="Chọn cửa hàng sale để chia" onClick={(e) => e.stopPropagation()}>
        <div className="modal-dau"><b>Chọn cửa hàng sale để chia</b><button className="modal-x" onClick={dong} aria-label="Đóng">✕</button></div>
        <div className="modal-than">
          <div className="odn-loc">
            <label className="odn-tim"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm cửa hàng…" autoFocus /></label>
            <Sel value={nhom} onChange={setNhom} options={[{ value: '', label: 'Mọi nhóm' }, { value: '1', label: 'Nhóm 1' }, { value: '2', label: 'Nhóm 2' }, { value: 'x', label: 'Chưa phân nhóm' }]} />
            <Sel value={dot} onChange={setDot} options={[{ value: '', label: 'Mọi trạng thái' }, { value: 'chua', label: 'Chưa triển khai' }, { value: 'da', label: 'Đã triển khai' }]} />
            <button className="odn-nut-phu" onClick={() => setX([])}>Bỏ chọn hết</button>
          </div>
          <div className="cs-chon-ds">
            {kvs.map((kv) => {
              const cs = loc.filter((c) => (c.kv || 'Khác') === kv);
              return (
                <div key={kv} className="cs-chon-kv">
                  <button className={'dau' + (cs.every((c) => x.includes(c.ma)) ? ' on' : '')} onClick={() => doiNhom(cs)}>
                    <i className="tick" />{kv} <small>{cs.filter((c) => x.includes(c.ma)).length}/{cs.length}</small></button>
                  <div className="o-ds">{cs.map((c) => (
                    <button key={c.ma} className={'o' + (x.includes(c.ma) ? ' on' : '')} onClick={() => doi(c.ma)}>
                      <i className="tick" /><span><b>{c.ten}</b><small>{c.ma} · {c.nhom ? NHOM[c.nhom] : 'chưa phân nhóm'} · {c.bd ? 'triển khai ' + c.bd.slice(8, 10) + '/' + c.bd.slice(5, 7) : 'chưa triển khai'} · có {fmt(tonCh[c.ma]?.t || 0)} sp sale</small></span>
                    </button>))}</div>
                </div>);
            })}
            {!loc.length && <div className="odn-trong">Không có cửa hàng nào khớp.</div>}
          </div>
          <div className="cs-them">
            <b>Bổ sung cửa hàng vào danh sách sale</b>
            <Sel value={them.ma} onChange={(v) => setThem({ ...them, ma: v })} placeholder={tatCa ? 'Chọn cửa hàng…' : 'Đang tải…'}
              options={(tatCa || []).map((c) => ({ value: c.ma_ch, label: c.ten, sub: `${c.ma_ch} · ${String(c.khu_vuc || '').replace(/^Khu vực\s*/, '')}` }))} />
            <Sel value={them.nhom} onChange={(v) => setThem({ ...them, nhom: v })} options={[{ value: '', label: 'Chưa phân nhóm' }, { value: '1', label: 'Nhóm 1' }, { value: '2', label: 'Nhóm 2' }]} />
            <label className="cs-ngay">Ngày triển khai <input type="date" value={them.bd} onChange={(e) => setThem({ ...them, bd: e.target.value })} /></label>
            <button className="odn-nut-phu" onClick={themCh} disabled={!them.ma || dangThem}>{dangThem ? 'Đang thêm…' : 'Thêm vào danh sách'}</button>
          </div>
          <div className="xuat-nut-ds">
            <button className="btn btn-ai" onClick={() => luu(x)}>{x.length ? `Chia cho ${x.length} cửa hàng` : 'Đóng'}</button>
            <button className="odn-nut-phu" onClick={dong}>Huỷ</button>
          </div>
        </div>
      </div>
    </div>, document.body);
}
