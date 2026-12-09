// ============================================================================
// NEW - 3.185.0: BÁO CÁO SALE CỬA HÀNG (SQL 327: fn_sale_ch_bao_cao)
//   40 cửa hàng DT < 60tr/tháng triển khai bán sản phẩm sale đặc biệt.
//   Báo cáo: tổng quan KPI, biểu đồ bán theo ngày, xếp hạng SP (ABCD),
//   bán theo cửa hàng, so sánh trước/sau triển khai, lọc khu vực/cửa hàng.
// ============================================================================
import { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { sb } from '../lib/supabase.js';
import { useApp } from '../App.jsx';
import { Sel, DateBox, isoVN } from '../lib/ui.jsx';
import { IcRefresh } from '../lib/icons.jsx';

const f = (n) => n == null ? '—' : Number(n).toLocaleString('vi');
const fk = (n) => n == null ? '—' : Number(n) >= 1e6 ? (Number(n) / 1e6).toFixed(1) + 'tr' : f(n);
const pt = (a, b) => b > 0 ? ((a / b) * 100).toFixed(1) + '%' : '—';
const pss = (t, s) => { if (!s || s === 0) return '—'; const r = ((t - s) / Math.abs(s)) * 100; return (r >= 0 ? '+' : '') + r.toFixed(1) + '%'; };
const HANG_MAU = { A: 'var(--cam)', B: 'var(--teal)', C: 'var(--ink-2)', D: 'var(--ink-3)' };

export default function SaleCuaHang() {
  const { user, baoToast } = useApp();
  const [dang, setDang] = useState(false);
  const [loi, setLoi] = useState('');
  const [kq, setKq] = useState(null);
  const [tu, setTu] = useState(() => { const d = new Date(); d.setDate(d.getDate() - 6); return isoVN(d); });
  const [den, setDen] = useState(isoVN());
  const [maCh, setMaCh] = useState('');
  const [khuVuc, setKhuVuc] = useState('');
  const [tab, setTab] = useState('tq');   // tq | ngay | sp | ch | ss
  const lan = useRef(0);

  const tai = useCallback(async () => {
    const l = ++lan.current;
    setDang(true); setLoi('');
    const { data, error } = await sb.rpc('fn_sale_ch_bao_cao', {
      p_token: user?.token, p_tu: tu, p_den: den,
      p_ma_ch: maCh || null, p_khu_vuc: khuVuc || null
    });
    if (l !== lan.current) return;
    setDang(false);
    if (error) { setLoi(error.message || 'Lỗi'); return; }
    setKq(data);
  }, [user?.token, tu, den, maCh, khuVuc]);

  useEffect(() => { tai(); }, [tai]);

  const tq = kq?.tq || {};
  const soNgay = kq?.so_ngay || 1;
  const dsKv = useMemo(() => kq?.khu_vuc || [], [kq]);
  const dsCh = useMemo(() => kq?.ds_ch || [], [kq]);

  if (!kq && !dang && !loi) return null;

  return (
    <div className="odn-k" style={{ maxWidth: 960 }}>
      {/* ===== Header ===== */}
      <div className="cmdbar" style={{ marginBottom: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ fontWeight: 700, fontSize: 15 }}>Sale cửa hàng</span>
          <span className="odn-chip xam" style={{ fontSize: 11 }}>{kq?.chien_dich?.ten || '…'}</span>
        </div>
      </div>

      {/* ===== Bộ lọc ===== */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
        <DateBox value={tu} onChange={setTu} label="Từ" />
        <DateBox value={den} onChange={setDen} label="Đến" />
        <Sel value={khuVuc} onChange={setKhuVuc}
          ds={[['', 'Tất cả khu vực'], ...dsKv.map(k => [k.khu_vuc, k.khu_vuc + ' (' + k.so_ch + ')'])]} />
        <Sel value={maCh} onChange={setMaCh}
          ds={[['', 'Tất cả CH'], ...dsCh.map(c => [c.ma_ch, c.ten])]} />
        <button className="btn btn-sm" onClick={tai} disabled={dang} title="Tải lại">
          <IcRefresh style={{ width: 16, height: 16 }} /> {dang ? 'Đang tải…' : ''}
        </button>
      </div>
      {loi && <div style={{ color: 'var(--magenta)', fontSize: 13, marginBottom: 8 }}>{loi}</div>}

      {/* ===== KPI ===== */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 8, marginBottom: 14 }}>
        <Kpi label="Doanh số" so={fk(tq.dt)} sub={f(Math.round((tq.dt || 0) / soNgay)) + ' / ngày'} mau="var(--magenta)" />
        <Kpi label="Số lượng" so={f(tq.sl)} sub={f(Math.round((tq.sl || 0) / soNgay)) + ' / ngày'} />
        <Kpi label="DT SP sale" so={fk(tq.dt_sale)} sub={pt(tq.dt_sale, tq.dt) + ' tổng DT'} mau="var(--cam)" />
        <Kpi label="SL SP sale" so={f(tq.sl_sale)} sub={pt(tq.sl_sale, tq.sl) + ' tổng SL'} mau="var(--teal)" />
        <Kpi label="Cửa hàng" so={f(tq.so_ch)} sub={'/ ' + (dsCh.length || '…') + ' CH'} />
      </div>

      {/* ===== Tabs ===== */}
      <div className="tss-seg" style={{ marginBottom: 12 }}>
        {[['tq', 'Tổng quan'], ['ngay', 'Theo ngày'], ['sp', 'SP sale'], ['ch', 'Cửa hàng'], ['ss', 'Trước / Sau']].map(([k, t]) =>
          <button key={k} className={'tss-seg-btn' + (tab === k ? ' on' : '')} onClick={() => setTab(k)}>{t}</button>
        )}
      </div>

      {/* ===== Nội dung tab ===== */}
      {tab === 'tq' && <TabTongQuan kq={kq} soNgay={soNgay} />}
      {tab === 'ngay' && <TabTheoNgay ds={kq?.theo_ngay || []} />}
      {tab === 'sp' && <TabSanPham ds={kq?.theo_sp || []} soNgay={soNgay} />}
      {tab === 'ch' && <TabCuaHang ds={kq?.theo_ch || []} soNgay={soNgay} />}
      {tab === 'ss' && <TabSoSanh ds={kq?.so_sanh || []} />}
    </div>
  );
}

function Kpi({ label, so, sub, mau }) {
  return (
    <div className="card" style={{ padding: '10px 12px', textAlign: 'center' }}>
      <div style={{ fontSize: 11, color: 'var(--ink-2)', marginBottom: 2 }}>{label}</div>
      <div style={{ fontSize: 20, fontWeight: 800, fontFamily: 'var(--mono)', color: mau || 'var(--ink)' }}>{so}</div>
      {sub && <div style={{ fontSize: 11, color: 'var(--ink-3)' }}>{sub}</div>}
    </div>
  );
}

/* ===== TAB: Tổng quan — tóm tắt khu vực + nhanh ===== */
function TabTongQuan({ kq, soNgay }) {
  const dsKv = kq?.khu_vuc || [];
  const thCh = kq?.theo_ch || [];
  if (!thCh.length) return <p style={{ color: 'var(--ink-3)', fontSize: 13 }}>Chưa có dữ liệu bán hàng trong kỳ</p>;
  // Gộp theo khu vực
  const kvMap = {};
  thCh.forEach(c => {
    const kv = c.kv || 'Khác';
    if (!kvMap[kv]) kvMap[kv] = { kv, sl: 0, dt: 0, sl_sale: 0, dt_sale: 0, so_ch: 0 };
    kvMap[kv].sl += (c.sl || 0); kvMap[kv].dt += (c.dt || 0);
    kvMap[kv].sl_sale += (c.sl_sale || 0); kvMap[kv].dt_sale += (c.dt_sale || 0);
    kvMap[kv].so_ch += 1;
  });
  const dsKvAgg = Object.values(kvMap).sort((a, b) => (b.dt || 0) - (a.dt || 0));

  return (
    <div className="odn-bang">
      <table>
        <thead><tr><th>Khu vực</th><th>Số CH</th><th>SL</th><th>Doanh số</th><th>SL sale</th><th>DT sale</th><th>TB / ngày</th></tr></thead>
        <tbody>{dsKvAgg.map(k => (
          <tr key={k.kv}>
            <td>{k.kv}</td>
            <td className="cen">{k.so_ch}</td>
            <td className="cen">{f(k.sl)}</td>
            <td className="cen">{fk(k.dt)}</td>
            <td className="cen">{f(k.sl_sale)}</td>
            <td className="cen">{fk(k.dt_sale)}</td>
            <td className="cen">{f(Math.round((k.dt || 0) / soNgay))}</td>
          </tr>
        ))}</tbody>
        <tfoot><tr>
          <td style={{ fontWeight: 700 }}>Tổng</td>
          <td className="cen">{dsKvAgg.reduce((s, k) => s + k.so_ch, 0)}</td>
          <td className="cen">{f(dsKvAgg.reduce((s, k) => s + k.sl, 0))}</td>
          <td className="cen">{fk(dsKvAgg.reduce((s, k) => s + k.dt, 0))}</td>
          <td className="cen">{f(dsKvAgg.reduce((s, k) => s + k.sl_sale, 0))}</td>
          <td className="cen">{fk(dsKvAgg.reduce((s, k) => s + k.dt_sale, 0))}</td>
          <td className="cen">{f(Math.round(dsKvAgg.reduce((s, k) => s + k.dt, 0) / soNgay))}</td>
        </tr></tfoot>
      </table>
    </div>
  );
}

/* ===== TAB: Theo ngày — biểu đồ cột doanh số ===== */
function TabTheoNgay({ ds }) {
  if (!ds.length) return <p style={{ color: 'var(--ink-3)', fontSize: 13 }}>Chưa có dữ liệu</p>;
  const max = Math.max(...ds.map(d => d.dt || 0), 1);
  return (
    <div style={{ overflowX: 'auto' }}>
      <div style={{ display: 'flex', gap: 2, alignItems: 'flex-end', minHeight: 160, padding: '0 4px' }}>
        {ds.map(d => {
          const h = Math.max(4, ((d.dt || 0) / max) * 140);
          const hs = Math.max(0, ((d.dt_sale || 0) / max) * 140);
          return (
            <div key={d.ngay} style={{ flex: '1 1 24px', minWidth: 20, textAlign: 'center' }}>
              <div style={{ fontSize: 10, color: 'var(--ink-2)', marginBottom: 2 }}>{fk(d.dt)}</div>
              <div style={{ position: 'relative', height: h, background: 'var(--teal-light, #e0f2f0)', borderRadius: '3px 3px 0 0' }}>
                <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: hs, background: 'var(--cam)', borderRadius: '3px 3px 0 0', opacity: 0.7 }} />
              </div>
              <div style={{ fontSize: 9, color: 'var(--ink-3)', marginTop: 2 }}>{d.ngay?.slice(5)}</div>
            </div>
          );
        })}
      </div>
      <div style={{ display: 'flex', gap: 12, fontSize: 11, color: 'var(--ink-2)', marginTop: 6, justifyContent: 'center' }}>
        <span><span style={{ display: 'inline-block', width: 10, height: 10, background: 'var(--teal-light, #e0f2f0)', borderRadius: 2, marginRight: 3 }} />Tổng DT</span>
        <span><span style={{ display: 'inline-block', width: 10, height: 10, background: 'var(--cam)', borderRadius: 2, marginRight: 3, opacity: 0.7 }} />DT SP sale</span>
      </div>
      {/* Bảng chi tiết */}
      <div className="odn-bang" style={{ marginTop: 10 }}>
        <table>
          <thead><tr><th>Ngày</th><th>SL</th><th>Doanh số</th><th>SL sale</th><th>DT sale</th></tr></thead>
          <tbody>{ds.map(d => (
            <tr key={d.ngay}>
              <td>{d.ngay}</td>
              <td className="cen">{f(d.sl)}</td>
              <td className="cen">{fk(d.dt)}</td>
              <td className="cen">{f(d.sl_sale)}</td>
              <td className="cen">{fk(d.dt_sale)}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </div>
  );
}

/* ===== TAB: Sản phẩm sale — xếp hạng ABCD ===== */
function TabSanPham({ ds, soNgay }) {
  const [loc, setLoc] = useState('');
  const dsLoc = loc ? ds.filter(s => s.hang === loc) : ds;
  const soA = ds.filter(s => s.hang === 'A').length;
  const soB = ds.filter(s => s.hang === 'B').length;
  const soC = ds.filter(s => s.hang === 'C').length;
  const soD = ds.filter(s => s.hang === 'D').length;
  // SP chưa bán không hiện trong ds (chỉ SP có đơn mới lên)

  return (<>
    <div style={{ display: 'flex', gap: 6, marginBottom: 8, flexWrap: 'wrap' }}>
      {[['', 'Tất cả (' + ds.length + ')'], ['A', 'A — ' + soA], ['B', 'B — ' + soB], ['C', 'C — ' + soC], ['D', 'D — ' + soD]].map(([k, t]) =>
        <button key={k} className={'odn-chip' + (loc === k ? ' ok' : ' xam')} onClick={() => setLoc(k)}>{t}</button>
      )}
    </div>
    <div className="odn-bang">
      <table>
        <thead><tr><th>Hạng</th><th>Mã</th><th>Mã mẹ</th><th>Ngành</th><th>Giá gốc</th><th>Giá sale</th><th>SL</th><th>DT</th><th>TB/ngày</th><th>Số CH</th></tr></thead>
        <tbody>{dsLoc.map((s, i) => (
          <tr key={s.barcode || i}>
            <td className="cen"><span style={{ fontWeight: 700, color: HANG_MAU[s.hang] || 'var(--ink)' }}>{s.hang}</span></td>
            <td style={{ fontSize: 12 }}>{s.mtc || s.barcode}</td>
            <td style={{ fontSize: 12 }}>{s.ma_me}</td>
            <td className="cen">{s.nganh}</td>
            <td className="cen">{f(s.gia_goc)}</td>
            <td className="cen">{f(s.gia_sale)}</td>
            <td className="cen">{f(s.sl)}</td>
            <td className="cen">{fk(s.dt)}</td>
            <td className="cen">{f(Math.round((s.sl || 0) / soNgay))}</td>
            <td className="cen">{s.so_ch}</td>
          </tr>
        ))}</tbody>
        {dsLoc.length > 0 && <tfoot><tr>
          <td colSpan={6} style={{ fontWeight: 700 }}>Tổng {dsLoc.length} mã</td>
          <td className="cen">{f(dsLoc.reduce((s, x) => s + (x.sl || 0), 0))}</td>
          <td className="cen">{fk(dsLoc.reduce((s, x) => s + (x.dt || 0), 0))}</td>
          <td className="cen">{f(Math.round(dsLoc.reduce((s, x) => s + (x.sl || 0), 0) / soNgay))}</td>
          <td />
        </tr></tfoot>}
      </table>
    </div>
  </>);
}

/* ===== TAB: Cửa hàng ===== */
function TabCuaHang({ ds, soNgay }) {
  if (!ds.length) return <p style={{ color: 'var(--ink-3)', fontSize: 13 }}>Chưa có dữ liệu</p>;
  return (
    <div className="odn-bang">
      <table>
        <thead><tr><th>Cửa hàng</th><th>Khu vực</th><th>SL</th><th>DT</th><th>SL sale</th><th>DT sale</th><th>% sale</th><th>TB/ngày</th></tr></thead>
        <tbody>{ds.map(c => (
          <tr key={c.ma_ch}>
            <td>{c.ten || c.ma_ch}</td>
            <td>{c.kv}</td>
            <td className="cen">{f(c.sl)}</td>
            <td className="cen">{fk(c.dt)}</td>
            <td className="cen">{f(c.sl_sale)}</td>
            <td className="cen">{fk(c.dt_sale)}</td>
            <td className="cen">{pt(c.dt_sale, c.dt)}</td>
            <td className="cen">{f(Math.round((c.dt || 0) / soNgay))}</td>
          </tr>
        ))}</tbody>
        <tfoot><tr>
          <td style={{ fontWeight: 700 }}>Tổng {ds.length} CH</td>
          <td />
          <td className="cen">{f(ds.reduce((s, c) => s + (c.sl || 0), 0))}</td>
          <td className="cen">{fk(ds.reduce((s, c) => s + (c.dt || 0), 0))}</td>
          <td className="cen">{f(ds.reduce((s, c) => s + (c.sl_sale || 0), 0))}</td>
          <td className="cen">{fk(ds.reduce((s, c) => s + (c.dt_sale || 0), 0))}</td>
          <td className="cen">{pt(ds.reduce((s, c) => s + (c.dt_sale || 0), 0), ds.reduce((s, c) => s + (c.dt || 0), 0))}</td>
          <td className="cen">{f(Math.round(ds.reduce((s, c) => s + (c.dt || 0), 0) / soNgay))}</td>
        </tr></tfoot>
      </table>
    </div>
  );
}

/* ===== TAB: So sánh trước / sau triển khai ===== */
function TabSoSanh({ ds }) {
  if (!ds.length) return <p style={{ color: 'var(--ink-3)', fontSize: 13 }}>Chưa có dữ liệu</p>;
  return (
    <div className="odn-bang">
      <table>
        <thead><tr><th>Cửa hàng</th><th>Khu vực</th><th>Bắt đầu</th><th>SL trước</th><th>DT trước</th><th>SL sau</th><th>DT sau</th><th>Tăng trưởng</th></tr></thead>
        <tbody>{ds.map(c => {
          const tang = pss(c.dt_sau, c.dt_truoc);
          const laTang = (c.dt_sau || 0) >= (c.dt_truoc || 0);
          return (
            <tr key={c.ma_ch}>
              <td>{c.ten_ch || c.ma_ch}</td>
              <td>{c.khu_vuc}</td>
              <td className="cen">{c.bat_dau}</td>
              <td className="cen">{f(c.sl_truoc)}</td>
              <td className="cen">{fk(c.dt_truoc)}</td>
              <td className="cen">{f(c.sl_sau)}</td>
              <td className="cen">{fk(c.dt_sau)}</td>
              <td className="cen" style={{ fontWeight: 700, color: laTang ? 'var(--teal)' : 'var(--magenta)' }}>{tang}</td>
            </tr>
          );
        })}</tbody>
        <tfoot><tr>
          <td colSpan={3} style={{ fontWeight: 700 }}>Tổng {ds.length} CH</td>
          <td className="cen">{f(ds.reduce((s, c) => s + (c.sl_truoc || 0), 0))}</td>
          <td className="cen">{fk(ds.reduce((s, c) => s + (c.dt_truoc || 0), 0))}</td>
          <td className="cen">{f(ds.reduce((s, c) => s + (c.sl_sau || 0), 0))}</td>
          <td className="cen">{fk(ds.reduce((s, c) => s + (c.dt_sau || 0), 0))}</td>
          <td className="cen" style={{ fontWeight: 700, color: 'var(--teal)' }}>
            {pss(ds.reduce((s, c) => s + (c.dt_sau || 0), 0), ds.reduce((s, c) => s + (c.dt_truoc || 0), 0))}
          </td>
        </tr></tfoot>
      </table>
    </div>
  );
}
