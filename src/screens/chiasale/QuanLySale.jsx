// ============================================================================
// NEW - 3.233.0 (SQL 376): QUẢN LÝ HÀNG SALE — thẻ con trong màn Chia hàng sale
//   1) Danh sách mã sale: nạp file Excel (DATA SALE) → so sánh với danh sách đang dùng (thêm / bỏ / đổi giá / đổi nhóm / lỗi)
//      → Áp dụng = THAY TOÀN BỘ danh sách cũ (máy chủ đồng bộ luôn danh sách mã chiến dịch Sale cửa hàng) · lịch sử các lần nạp.
//   2) Nhóm cửa hàng: mỗi cửa hàng / điểm bán / đội thuộc 1 nhóm — tự động theo luật hoặc gán tay;
//      gợi ý thông minh theo tỷ lệ bán hàng sale 14 ngày; đổi từng dòng hoặc hàng loạt; về tự động.
//   Máy chủ: fn_ds_sale_ds · fn_ds_sale_so_sanh · fn_ds_sale_ap_dung · fn_nhom_ch_ds · fn_nhom_ch_luu
// ============================================================================
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { sb } from '../../lib/supabase.js';
import { Sel } from '../../lib/ui.jsx';
import { IcRefresh, IcSearch, IcDown } from '../../lib/icons.jsx';
import './quanly.css';

const fmt = (n) => (n == null || n === '' ? '—' : Number(n).toLocaleString('vi-VN'));
const tien = (n) => (n == null || n === '' ? '—' : Number(n).toLocaleString('vi-VN'));
const ngayGio = (s) => {
  if (!s) return '—';
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return String(s);
  return d.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};
const ngayNgan = (s) => (s ? String(s).slice(8, 10) + '/' + String(s).slice(5, 7) : '');

export const NHOM = {
  CH_CS: { ten: 'Cửa hàng: Chính + Sale', ngan: 'Cửa hàng: Chính + Sale' },
  DB_CS: { ten: 'Cửa hàng: Chính + Sale', ngan: 'Cửa hàng: Chính + Sale' },   // 3.235.0 (SQL 378): Điểm bán gộp vào Cửa hàng: Chính + Sale
  SALE: { ten: 'Cửa hàng Sale', ngan: 'Cửa hàng Sale' },
  DOI: { ten: 'Đội sale', ngan: 'Đội sale' },
  CHINH: { ten: 'Cửa hàng Chính', ngan: 'Cửa hàng Chính' },
};
const COT_NHOM = [['sch', 'Cửa hàng Sale', 'SALE'], ['ch', 'Cửa hàng: Chính + Sale', 'CH_CS'], ['doi', 'Đội sale', 'DOI']];   // 3.235.0: bỏ cột ĐB (đã gộp)
export const NhanNhom = ({ n, nho }) => (n ? <span className={'qls-nhan n-' + n + (nho ? ' nho' : '')}>{NHOM[n]?.ngan || n}</span> : <span className="qls-mo">Chưa có nhóm</span>);

// ----- đọc file Excel -----
const boDau = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
  .toUpperCase().replace(/[^A-Z0-9+]+/g, ' ').trim();
const nhanCot = (t) => {
  const n = boDau(t);
  if (!n) return null;
  if (n === 'MA VACH' || n === 'BARCODE' || n.startsWith('MA VACH')) return 'bc';
  if (n.startsWith('MA THAM CHIEU')) return 'mtc';
  if (n === 'SKU') return 'sku';
  if (n.includes('GIA') && n.includes('SALE')) return 'gs';
  if (n === 'GIA' || n === 'GIA GOC' || n.startsWith('GIA NIEM YET') || n === 'GIA BAN') return 'gia';
  if (n.includes('DIEM BAN')) return 'db';
  if (n.includes('CUA HANG') && n.includes('CHINH')) return 'ch';
  if (n.includes('DOI') && n.includes('SALE')) return 'doi';
  if (n === 'SALE CH' || n === 'SALE CUA HANG' || n === 'CUA HANG SALE' || n === 'CH SALE') return 'sch';
  return null;
};
const CAN_COT = { bc: 'MÃ VẠCH', gs: 'GIÁ SALE', ch: 'CỬA HÀNG CHÍNH + SALE', sch: 'SALE CH', doi: 'SALE ĐỘI' };   // 3.235.0: cột ĐIỂM BÁN CHÍNH + SALE không bắt buộc — có thì gộp vào
const co = (v) => /^(x|✓|✔|1|co|có|yes|y|true)$/i.test(String(v ?? '').trim());
const soTien = (v) => {
  if (v == null || v === '') return '';
  if (typeof v === 'number') return Number.isFinite(v) ? String(Math.round(v)) : '';
  const s = String(v).replace(/[^\d]/g, '');
  return s;
};
const maVach = (v) => {
  if (v == null) return '';
  if (typeof v === 'number') return Number.isFinite(v) ? String(Math.round(v)) : '';
  return String(v).trim().replace(/\s+/g, '').replace(/\.0+$/, '');
};
async function docExcel(file) {
  const XLSX = await import('xlsx');
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  let tot = null;
  for (const ten of wb.SheetNames) {
    const ws = wb.Sheets[ten];
    const hang = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '', blankrows: false });
    for (let i = 0; i < Math.min(20, hang.length); i += 1) {
      const cot = {};
      (hang[i] || []).forEach((t, j) => { const k = nhanCot(t); if (k && cot[k] == null) cot[k] = j; });
      if (cot.bc != null) {
        const diem = Object.keys(cot).length;
        if (!tot || diem > tot.diem) tot = { ten, hang, dau: i, cot, diem };
        break;
      }
    }
  }
  if (!tot) return { loi: 'Không tìm thấy hàng tiêu đề có cột MÃ VẠCH trong file' };
  const thieu = Object.keys(CAN_COT).filter((k) => tot.cot[k] == null).map((k) => CAN_COT[k]);
  if (thieu.length) return { loi: `Sheet "${tot.ten}" thiếu cột: ${thieu.join(', ')}` };
  const c = tot.cot;
  const ds = []; const dongExcel = [];
  for (let i = tot.dau + 1; i < tot.hang.length; i += 1) {
    const r = tot.hang[i] || [];
    const bc = maVach(r[c.bc]);
    if (!bc) continue;
    ds.push({
      bc, mtc: c.mtc != null ? String(r[c.mtc] ?? '').trim() : '', sku: c.sku != null ? String(r[c.sku] ?? '').trim() : '',
      gia: c.gia != null ? soTien(r[c.gia]) : '', gs: soTien(r[c.gs]),
      ch: co(r[c.ch]) || (c.db != null && co(r[c.db])), db: co(r[c.ch]) || (c.db != null && co(r[c.db])), sch: co(r[c.sch]), doi: co(r[c.doi]),
    });
    dongExcel.push(i + 1);
  }
  if (!ds.length) return { loi: `Sheet "${tot.ten}" không có dòng mã nào bên dưới tiêu đề` };
  return { ds, dongExcel, sheet: tot.ten, coGia: c.gia != null };
}

// tiêu đề bảng bấm để sắp xếp
function ThSx({ k, sx, setSx, children, cls = '', title }) {
  const on = sx.k === k;
  return (
    <th className={cls + (on ? ' on' : '')} title={title} aria-sort={on ? (sx.tang ? 'ascending' : 'descending') : 'none'}>
      <button type="button" onClick={() => setSx((s) => ({ k, tang: s.k === k ? !s.tang : true }))}>{children}<i>{on ? (sx.tang ? '▲' : '▼') : '↕'}</i></button>
    </th>);
}

function HopXacNhan({ tieuDe, children, nutOk = 'Áp dụng', dang, onOk, onHuy }) {
  useEffect(() => { const h = (e) => { if (e.key === 'Escape' && !dang) onHuy(); }; window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, [dang, onHuy]);
  return createPortal(
    <div className="modal-nen qls-xn-nen" onClick={() => !dang && onHuy()}>
      <div className="modal-hop qls-xn" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={tieuDe}>
        <div className="qls-xn-dau"><b>{tieuDe}</b></div>
        <div className="qls-xn-than">{children}</div>
        <div className="qls-xn-chan">
          <button type="button" className="btn btn-ghost" onClick={onHuy} disabled={dang}>Huỷ</button>
          <button type="button" className="btn btn-ai" onClick={onOk} disabled={dang}>{dang ? 'Đang áp dụng…' : nutOk}</button>
        </div>
      </div>
    </div>, document.body);
}

export default function QuanLySale({ user, baoToast }) {
  const [the, setThe] = useState('ds');
  return (
    <div className="qls">
      <div className="qls-seg" role="tablist">
        <button type="button" role="tab" aria-selected={the === 'ds'} className={the === 'ds' ? 'on' : ''} onClick={() => setThe('ds')}>Danh sách mã sale</button>
        <button type="button" role="tab" aria-selected={the === 'nhom'} className={the === 'nhom' ? 'on' : ''} onClick={() => setThe('nhom')}>Nhóm cửa hàng</button>
      </div>
      {the === 'ds' ? <DanhSachSale user={user} baoToast={baoToast} /> : <NhomCuaHang user={user} baoToast={baoToast} />}
    </div>);
}

// ============================ 1) DANH SÁCH MÃ SALE ============================
const LOAI = { them: 'Thêm', bo: 'Bỏ', doi_gia: 'Đổi giá', doi_nhom: 'Đổi nhóm', doi_ca: 'Đổi giá + nhóm' };
const LOC_DOI = [['', 'Tất cả'], ['them', 'Thêm'], ['bo', 'Bỏ'], ['gia', 'Đổi giá'], ['nhom', 'Đổi nhóm']];
const khopDoi = (x, k) => (!k ? true : k === 'gia' ? x.k === 'doi_gia' || x.k === 'doi_ca' : k === 'nhom' ? x.k === 'doi_nhom' || x.k === 'doi_ca' : x.k === k);

export function DanhSachSale({ user, baoToast }) {   // NEW - 3.234.0: dùng riêng ở thẻ "Danh sách sale" của màn Nhóm hàng hóa
  const [d, setD] = useState(null);
  const [loi, setLoi] = useState('');
  const [dang, setDang] = useState(false);
  const [nap, setNap] = useState(null);   // { ten, ds, dongExcel, sheet, coGia, kq }
  const [docLoi, setDocLoi] = useState('');
  const [loc, setLoc] = useState('');
  const [nHien, setNHien] = useState(200);
  const [xn, setXn] = useState(false);
  const [apDang, setApDang] = useState(false);
  const fRef = useRef(null);

  const tai = async () => {
    setDang(true); setLoi('');
    const { data, error } = await sb.rpc('fn_ds_sale_ds', { p_token: user.token });
    setDang(false);
    if (error) { setLoi(error.message || 'Không tải được'); return; }
    setD(data);
  };
  useEffect(() => { tai(); }, [user.token]);   // eslint-disable-line react-hooks/exhaustive-deps

  const chonFile = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setDocLoi(''); setNap(null); setLoc(''); setNHien(200);
    setDang(true);
    let r;
    try { r = await docExcel(f); } catch (er) { r = { loi: 'Không đọc được file: ' + (er?.message || er) }; }
    if (r.loi) { setDang(false); setDocLoi(r.loi); return; }
    const { data, error } = await sb.rpc('fn_ds_sale_so_sanh', { p_token: user.token, p_ds: r.ds });
    setDang(false);
    if (error) { setDocLoi('Chưa so sánh được: ' + (error.message || '')); return; }
    setNap({ ten: f.name, ...r, kq: data });
  };

  const apDung = async () => {
    if (!nap) return;
    setApDang(true);
    const { data, error } = await sb.rpc('fn_ds_sale_ap_dung', { p_token: user.token, p_ds: nap.ds, p_ten_file: nap.ten });
    setApDang(false);
    if (error) { baoToast('Chưa áp dụng được: ' + (error.message || '')); return; }
    if (!data?.ok) { baoToast(data?.loi || 'Chưa áp dụng được'); setXn(false); return; }
    const dm = data.dem || {};
    baoToast(`Đã áp dụng danh sách mới: ${fmt(data.so_ma)} mã · thêm ${fmt(dm.them || 0)} · bỏ ${fmt(dm.bo || 0)}`);
    setXn(false); setNap(null); tai();
  };

  const t = d?.tong || {};
  const kq = nap?.kq;
  const dem = kq?.dem || {};
  const nGia = (dem.doi_gia || 0) + (dem.doi_ca || 0), nNhom = (dem.doi_nhom || 0) + (dem.doi_ca || 0);
  const dsDoi = useMemo(() => (kq?.doi || []).filter((x) => khopDoi(x, loc)), [kq, loc]);
  const demLoc = { '': (kq?.doi || []).length, them: dem.them || 0, bo: dem.bo || 0, gia: nGia, nhom: nNhom };
  const tongDoi = (dem.them || 0) + (dem.bo || 0) + (dem.doi_gia || 0) + (dem.doi_nhom || 0) + (dem.doi_ca || 0);

  return (
    <div className="qls-khoi">
      {loi && <div className="odn-bao do">Không tải được: {loi}</div>}
      <div className="the-hang qls-the">
        {COT_NHOM.map(([k, ten, n]) => (
          <div key={k} className={'the-g qls-the-g n-' + n}>
            <span className="the-g-n">{d ? fmt(t[k]) : '…'}</span>
            <span className="the-g-t">{ten}<small>mã được chia cho nhóm</small></span>
          </div>))}
        <div className="the-g qls-the-g tong">
          <span className="the-g-n">{d ? fmt(t.n) : '…'}</span>
          <span className="the-g-t">Tổng mã trong danh sách<small>{d ? `${fmt(t.ngoai_dm)} mã ngoài danh mục sản phẩm` : ''}</small></span>
        </div>
      </div>

      <section className="qls-nap">
        <div className="qls-nap-dau">
          <div>
            <b>Nạp danh sách mới từ file Excel</b>
            <span>File theo mẫu DATA SALE: MÃ VẠCH · GIÁ · GIÁ SALE · 4 cột nhóm đánh X. Danh sách mới sẽ thay toàn bộ danh sách cũ sau khi anh bấm Áp dụng.</span>
          </div>
          <div className="qls-nap-nut">
            <input ref={fRef} type="file" accept=".xlsx,.xls,.xlsm" hidden onChange={chonFile} />
            <button type="button" className="btn btn-ai" onClick={() => fRef.current?.click()} disabled={dang}><IcDown /> {dang ? 'Đang đọc…' : 'Nạp file Excel'}</button>
            <button type="button" className="btn btn-ghost" onClick={tai} disabled={dang} aria-label="Tải lại"><IcRefresh /></button>
          </div>
        </div>
        {docLoi && <div className="qls-bao do">{docLoi}</div>}
        {kq && (<>
          <div className="qls-kq-dau">
            <div className="qls-kq-file"><b>{nap.ten}</b><span>sheet "{nap.sheet}" · {fmt(kq.so_dong)} dòng · <em className="xanh">{fmt(kq.hop_le)}</em> hợp lệ{kq.so_loi ? <> · <em className="do">{fmt(kq.so_loi)}</em> dòng lỗi</> : null}{kq.ngoai_dm ? ` · ${fmt(kq.ngoai_dm)} mã ngoài danh mục` : ''}</span></div>
            <div className="qls-kq-nut">
              <button type="button" className="btn btn-ghost" onClick={() => setNap(null)}>Huỷ</button>
              <button type="button" className="btn btn-ai" disabled={kq.so_loi > 0 || !kq.hop_le} onClick={() => setXn(true)}
                title={kq.so_loi > 0 ? 'Sửa hết dòng lỗi trong file rồi nạp lại' : undefined}>Áp dụng</button>
            </div>
          </div>
          <div className="qls-kq-luoi">
            <table className="qls-bang qls-bang-nhom">
              <thead><tr><th className="trai">Nhóm</th><th>Đang dùng</th><th>File mới</th><th>Chênh</th></tr></thead>
              <tbody>{COT_NHOM.map(([k, ten, n]) => {
                const [cu, moi] = kq.nhom?.[k] || [0, 0]; const ch = moi - cu;
                return (<tr key={k}><td className="trai"><NhanNhom n={n} /></td><td className="so">{fmt(cu)}</td><td className="so"><b>{fmt(moi)}</b></td>
                  <td className={'so ' + (ch > 0 ? 'tang' : ch < 0 ? 'giam' : 'mo')}>{ch > 0 ? '+' + fmt(ch) : ch < 0 ? '−' + fmt(-ch) : '0'}</td></tr>);
              })}</tbody>
            </table>
            <div className="qls-dem">
              {[['them', 'Mã thêm', dem.them], ['bo', 'Mã bỏ', dem.bo], ['gia', 'Đổi giá', nGia], ['nhom', 'Đổi nhóm', nNhom]].map(([k, ten, n]) => (
                <button key={k} type="button" className={'qls-dem-o k-' + k + (loc === k ? ' on' : '')} onClick={() => { setLoc(loc === k ? '' : k); setNHien(200); }}>
                  <b>{fmt(n || 0)}</b><span>{ten}</span></button>))}
              <div className={'qls-dem-o k-loi' + (kq.so_loi ? ' co' : '')}><b>{fmt(kq.so_loi || 0)}</b><span>Dòng lỗi</span></div>
              <div className="qls-dem-o k-giu"><b>{fmt(dem.giu || 0)}</b><span>Giữ nguyên</span></div>
            </div>
          </div>

          {kq.so_loi > 0 && (
            <div className="qls-loi">
              <b>Dòng lỗi — sửa trong file rồi nạp lại</b>
              <table className="qls-bang">
                <thead><tr><th>Dòng Excel</th><th className="trai">Mã vạch</th><th className="trai">Lý do</th></tr></thead>
                <tbody>{(kq.loi || []).map((x, i) => (
                  <tr key={i}><td className="so">{fmt(nap.dongExcel[x.dong - 1] ?? x.dong)}</td><td className="trai ma">{x.bc || '—'}</td><td className="trai do">{x.ly_do}</td></tr>))}</tbody>
              </table>
              {kq.so_loi > (kq.loi || []).length && <p className="qls-ghi">Đang hiện {fmt((kq.loi || []).length)}/{fmt(kq.so_loi)} dòng lỗi.</p>}
            </div>)}

          {tongDoi > 0 ? (<>
            <div className="qls-loc">
              {LOC_DOI.map(([k, ten]) => (
                <button key={k || 'tat'} type="button" className={loc === k ? 'on' : ''} onClick={() => { setLoc(k); setNHien(200); }}>{ten}<i>{fmt(demLoc[k])}</i></button>))}
              <span className="qls-loc-ghi">chấm đặc = có trong nhóm · cũ → mới</span>
            </div>
            <div className="qls-bang-o">
              <table className="qls-bang qls-bang-doi">
                <colgroup><col className="c-ma" /><col className="c-loai" /><col className="c-gia" /><col className="c-gia" /><col className="c-n" /><col className="c-n" /><col className="c-n" /><col className="c-n" /><col className="c-ton" /></colgroup>
                <thead><tr><th className="trai">Mã</th><th>Thay đổi</th><th className="phai">Giá gốc</th><th className="phai">Giá sale</th>
                  {COT_NHOM.map(([k, ten]) => <th key={k}>{ten}</th>)}<th title="Còn tồn ở kho chính / kho sale">Còn tồn</th></tr></thead>
                <tbody>{dsDoi.slice(0, nHien).map((x) => (
                  <tr key={x.bc}>
                    <td className="trai ma"><b>{x.mtc || x.bc}</b><small>{x.bc}</small></td>
                    <td><span className={'qls-loai k-' + x.k}>{LOAI[x.k] || x.k}</span></td>
                    <td className="phai so"><GiaDoi cu={x.cu?.gia} moi={x.moi?.gia} k={x.k} /></td>
                    <td className="phai so"><GiaDoi cu={x.cu?.gs} moi={x.moi?.gs} k={x.k} /></td>
                    {COT_NHOM.map(([k]) => <td key={k}><ChamDoi cu={x.cu?.[k]} moi={x.moi?.[k]} k={x.k} /></td>)}
                    <td>{x.ton ? <span className="qls-co-ton">còn tồn</span> : <span className="qls-mo">—</span>}</td>
                  </tr>))}</tbody>
              </table>
            </div>
            {dsDoi.length > nHien && <button type="button" className="qls-them-dong" onClick={() => setNHien((n) => n + 300)}>Hiện thêm · đang hiện {fmt(nHien)}/{fmt(dsDoi.length)} mã</button>}
          </>) : !kq.so_loi && <div className="qls-bao xanh">File mới trùng khớp hoàn toàn với danh sách đang dùng — không có gì thay đổi.</div>}
        </>)}
      </section>

      <section className="qls-ls">
        <div className="qls-ls-dau"><b>Lịch sử nạp</b><span>{d ? `${fmt((d.lan || []).length)} lần gần nhất` : ''}</span></div>
        <div className="qls-bang-o thap">
          <table className="qls-bang">
            <thead><tr><th className="trai">Thời gian</th><th className="trai">Người nạp</th><th className="trai">Tên file</th><th>Số mã</th><th className="trai">Tóm tắt</th></tr></thead>
            <tbody>
              {d && !(d.lan || []).length && <tr><td colSpan={5} className="qls-trong">Chưa có lần nạp nào</td></tr>}
              {(d?.lan || []).map((l) => {
                const dm = l.tom_tat?.dem || {}; const db = l.tom_tat?.dong_bo_sale_ch;
                const phan = [dm.them && `thêm ${fmt(dm.them)}`, dm.bo && `bỏ ${fmt(dm.bo)}`, (dm.doi_gia || dm.doi_ca) && `đổi giá ${fmt((dm.doi_gia || 0) + (dm.doi_ca || 0))}`,
                  (dm.doi_nhom || dm.doi_ca) && `đổi nhóm ${fmt((dm.doi_nhom || 0) + (dm.doi_ca || 0))}`].filter(Boolean);
                return (
                  <tr key={l.id}>
                    <td className="trai">{ngayGio(l.luc)}</td><td className="trai">{l.nguoi || '—'}</td><td className="trai">{l.ten_file || '—'}</td>
                    <td className="so"><b>{fmt(l.so_ma)}</b></td>
                    <td className="trai qls-tt">{phan.length ? phan.join(' · ') : 'nạp lần đầu'}{db ? <small>Sale cửa hàng: bỏ {fmt(db.bo)} · thêm {fmt(db.them)} · đổi giá {fmt(db.doi_gia)}</small> : null}</td>
                  </tr>);
              })}
            </tbody>
          </table>
        </div>
      </section>

      {xn && kq && (
        <HopXacNhan tieuDe="Áp dụng danh sách hàng sale mới?" dang={apDang} onOk={apDung} onHuy={() => setXn(false)}>
          <p>Danh sách mới sẽ <b>thay toàn bộ danh sách cũ</b>: <b>{fmt(kq.hop_le)}</b> mã từ file <b>{nap.ten}</b>.</p>
          <ul>
            <li>Thêm <b>{fmt(dem.them || 0)}</b> mã · bỏ <b>{fmt(dem.bo || 0)}</b> mã · đổi giá <b>{fmt(nGia)}</b> · đổi nhóm <b>{fmt(nNhom)}</b>.</li>
            {COT_NHOM.map(([k, ten]) => { const [cu, moi] = kq.nhom?.[k] || [0, 0]; return <li key={k}>{ten}: {fmt(cu)} → <b>{fmt(moi)}</b> mã</li>; })}
            <li>Mã bỏ khỏi cột của nhóm nào thì từ lúc này không chia được cho nhóm đó nữa.</li>
          </ul>
        </HopXacNhan>)}
    </div>);
}
function GiaDoi({ cu, moi, k }) {
  if (k === 'them') return <b>{tien(moi)}</b>;
  if (k === 'bo') return <s className="qls-mo">{tien(cu)}</s>;
  if (Number(cu) === Number(moi)) return <span>{tien(moi)}</span>;
  return <span className="qls-doi"><s>{tien(cu)}</s><b>{tien(moi)}</b></span>;
}
function ChamDoi({ cu, moi, k }) {
  const C = ({ on }) => <i className={'qls-cham' + (on ? ' on' : '')} />;
  if (k === 'them') return <C on={!!moi} />;
  if (k === 'bo') return <span className="qls-cham-bo"><C on={!!cu} /></span>;
  if (!!cu === !!moi) return <C on={!!moi} />;
  return <span className={'qls-cham-doi ' + (moi ? 'vao' : 'ra')} title={moi ? 'Thêm vào nhóm' : 'Bỏ khỏi nhóm'}><C on={!!cu} /><em>→</em><C on={!!moi} /></span>;
}

// ============================ 2) NHÓM CỬA HÀNG ============================
const LOC_NG = [{ value: '', label: 'Tất cả cách gán' }, { value: 'gan', label: 'Đã đổi nhóm' }, { value: 'tu_dong', label: 'Chưa đổi nhóm' }, { value: 'goi_y', label: 'Có gợi ý' }];   // 3.234.2: bỏ chữ "tự động"
const THE_NHOM = [['', 'Tất cả'], ['SALE', NHOM.SALE.ten], ['CHINH', NHOM.CHINH.ten], ['CH_CS', NHOM.CH_CS.ten], ['DOI', NHOM.DOI.ten]];   // 3.235.0: thứ tự anh Hân chốt, ĐB gộp vào CH_CS
const MO_TA_NHOM = { CH_CS: 'cửa hàng + điểm bán · hàng chính + sale', DB_CS: 'cửa hàng + điểm bán · hàng chính + sale', SALE: 'chỉ mã cột SALE CH', DOI: 'chia ở màn đội sale', CHINH: 'không chia hàng sale', '': 'cửa hàng · điểm bán · đội' };

export function NhomCuaHang({ user, baoToast }) {   // NEW - 3.234.0: dùng riêng ở menu Nhóm cửa hàng
  const [d, setD] = useState(null);
  const [loi, setLoi] = useState('');
  const [dang, setDang] = useState(false);
  const [the, setThe] = useState('');
  const [q, setQ] = useState('');
  const [kv, setKv] = useState('');
  const [cach, setCach] = useState('');
  const [dong, setDong] = useState(false);
  const [sx, setSx] = useState({ k: 'kv', tang: true });
  const [chon, setChon] = useState(() => new Set());
  const [nhomLoat, setNhomLoat] = useState('');
  const [ghiChu, setGhiChu] = useState('');
  const [luu, setLuu] = useState(false);

  const tai = async () => {
    setDang(true); setLoi('');
    const { data, error } = await sb.rpc('fn_nhom_ch_ds', { p_token: user.token });
    setDang(false);
    if (error) { setLoi(error.message || 'Không tải được'); return; }
    setD({ den: data?.den, ds: (data?.ds || []).map((r) => ({
      ma: r[0], ten: r[1] || '', kv: r[2] || '', hd: r[3] !== false, nhom: r[4] || '', nguon: r[5], td: r[6] || '', cd: !!r[7], cdNhom: r[8], batDau: r[9],
      ghiChu: r[10], nguoi: r[11], luc: r[12], sl: Number(r[13]) || 0, slS: Number(r[14]) || 0, pt: r[15] != null ? Number(r[15]) : (Number(r[13]) > 0 ? 0 : null), goiY: r[16] || null,
      doi: String(r[0]).startsWith('DOISALE'),
    })) });
  };
  useEffect(() => { tai(); }, [user.token]);   // eslint-disable-line react-hooks/exhaustive-deps

  const ds = d?.ds || [];
  const coDong = useMemo(() => ds.filter((r) => dong || r.hd), [ds, dong]);
  const dem = useMemo(() => {
    const o = { '': coDong.length, goi_y: 0 };
    coDong.forEach((r) => { o[r.nhom] = (o[r.nhom] || 0) + 1; if (r.goiY) o.goi_y += 1; });
    return o;
  }, [coDong]);
  const dsKv = useMemo(() => [...new Set(ds.map((r) => r.kv).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi')), [ds]);
  const t = boDau(q);
  const LAY = { ma: (r) => r.ma, ten: (r) => r.ten, kv: (r) => r.kv + ' ' + r.ma, nhom: (r) => r.nhom + ' ' + r.ma, sl: (r) => r.sl, pt: (r) => (r.pt == null ? -1 : r.pt) };
  const hang = useMemo(() => {
    const a = coDong.filter((r) => (!the || r.nhom === the) && (!kv || r.kv === kv)
      && (!cach || (cach === 'goi_y' ? !!r.goiY : r.nguon === cach))
      && (!t || boDau(r.ma + ' ' + r.ten).includes(t)));
    const f = LAY[sx.k] || LAY.kv;
    return a.sort((x, y) => { const a1 = f(x), b1 = f(y); return (typeof a1 === 'number' ? a1 - b1 : String(a1).localeCompare(String(b1), 'vi')) * (sx.tang ? 1 : -1); });
  }, [coDong, the, kv, cach, t, sx]);   // eslint-disable-line react-hooks/exhaustive-deps
  const T = hang.reduce((o, r) => ({ sl: o.sl + r.sl, slS: o.slS + r.slS }), { sl: 0, slS: 0 });

  const gui = async (dsGui, ghi) => {
    if (!dsGui.length) return;
    setLuu(true);
    const { data, error } = await sb.rpc('fn_nhom_ch_luu', { p_token: user.token, p_ds: dsGui, p_ghi_chu: ghi || null });
    setLuu(false);
    if (error) { baoToast('Chưa lưu được: ' + (error.message || '')); return; }
    const kh = data?.khong || [];
    baoToast(`Đã đổi nhóm ${fmt(data?.so_doi || 0)} cửa hàng` + (kh.length ? ` · ${kh.length} không nhận: ${kh.slice(0, 4).map((x) => x.ma_ch + ' (' + x.ly_do + ')').join(', ')}${kh.length > 4 ? '…' : ''}` : ''));
    setChon(new Set()); tai();
  };
  const tick = (ma) => setChon((c) => { const n = new Set(c); if (n.has(ma)) n.delete(ma); else n.add(ma); return n; });
  const tickTat = () => setChon((c) => (hang.length && hang.every((r) => c.has(r.ma)) ? new Set() : new Set(hang.map((r) => r.ma))));
  const coChonDoi = [...chon].some((m) => m.startsWith('DOISALE'));
  // 3.234.2 (anh Hân): ô Đổi nhóm chỉ còn 4 tên nhóm — chọn đúng nhóm mặc định của cửa hàng = bỏ đổi (máy chủ tự xoá dòng gán)
  const opNhom = () => ['SALE', 'CHINH', 'CH_CS'].map((n) => ({ value: n, label: NHOM[n].ten }));

  return (
    <div className="qls-khoi">
      {loi && <div className="odn-bao do">Không tải được: {loi}</div>}
      <div className="the-hang qls-the">
        {THE_NHOM.map(([k, ten]) => (
          <button key={k || 'tat'} type="button" className={'the-g qls-the-g' + (k ? ' n-' + k : '') + (the === k ? ' on' : '')} onClick={() => { setThe(k); setChon(new Set()); }}>
            <span className="the-g-n">{d ? fmt(dem[k] || 0) : '…'}</span>
            <span className="the-g-t">{ten}<small>{MO_TA_NHOM[k]}</small></span>
          </button>))}
      </div>

      <div className="toolbar qls-cong">
        <label className="qls-tim">
          <IcSearch />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm mã hoặc tên cửa hàng" aria-label="Tìm cửa hàng" />
          {q && <button type="button" onClick={() => setQ('')} aria-label="Xoá nội dung tìm">×</button>}
        </label>
        <Sel value={kv} onChange={setKv} options={[{ value: '', label: 'Tất cả khu vực' }, ...dsKv.map((x) => ({ value: x, label: x }))]} />
        <Sel value={cach} onChange={setCach} options={LOC_NG.map((o) => (o.value === 'goi_y' ? { ...o, label: `Có gợi ý (${fmt(dem.goi_y)})` } : o))} />
        <label className="qls-hop"><input type="checkbox" checked={dong} onChange={(e) => setDong(e.target.checked)} /> Hiện cửa hàng đóng</label>
        <button type="button" className="btn btn-ghost qls-tai" onClick={tai} disabled={dang} aria-label="Tải lại"><IcRefresh /></button>
        <span className="qls-dem-dong">{d ? <><b>{fmt(hang.length)}</b> nơi · bán tính tới {d.den ? ngayNgan(d.den) : '—'}</> : 'Đang tải…'}</span>
      </div>

      {chon.size > 0 && (
        <div className="qls-loat">
          <b>{fmt(chon.size)} nơi đã chọn</b>
          <Sel value={nhomLoat} onChange={setNhomLoat} placeholder="Chọn nhóm" options={['SALE', 'CHINH', 'CH_CS'].map((n) => ({ value: n, label: NHOM[n].ten }))} />
          <input className="qls-ghi-chu" value={ghiChu} onChange={(e) => setGhiChu(e.target.value)} placeholder="Ghi chú (không bắt buộc)" />
          <button type="button" className="btn btn-ai" disabled={!nhomLoat || luu} onClick={() => gui([...chon].map((m) => ({ ma_ch: m, nhom: nhomLoat })), ghiChu)}>
            {luu ? 'Đang lưu…' : `Áp dụng ${fmt(chon.size)} nơi`}</button>
          <button type="button" className="btn btn-ghost" disabled={luu} onClick={() => gui([...chon].map((m) => ({ ma_ch: m, nhom: null })), ghiChu)} title="Bỏ các thay đổi, trả về nhóm mặc định của từng nơi">Về nhóm mặc định</button>
          <button type="button" className="btn btn-ghost" onClick={() => setChon(new Set())}>Bỏ chọn</button>
          {coChonDoi && <span className="qls-loat-ghi">Đội sale chỉ thuộc nhóm Đội sale — sẽ bỏ qua</span>}
        </div>)}

      <div className="qls-bang-o">
        <table className="qls-bang qls-bang-ch">
          <colgroup><col className="c-tick" /><col className="c-ten" /><col className="c-kv" /><col className="c-nhom" /><col className="c-so" /><col className="c-pt" /><col className="c-gy" /><col className="c-doi" /></colgroup>
          <thead><tr>
            <th><input type="checkbox" aria-label="Chọn tất cả dòng đang hiện" checked={hang.length > 0 && hang.every((r) => chon.has(r.ma))} onChange={tickTat} /></th>
            <ThSx k="ma" sx={sx} setSx={setSx} cls="trai">Mã · Tên</ThSx>
            <ThSx k="kv" sx={sx} setSx={setSx}>Khu vực</ThSx>
            <ThSx k="nhom" sx={sx} setSx={setSx}>Nhóm hiện tại</ThSx>
            <ThSx k="sl" sx={sx} setSx={setSx} title="Số nón bán 14 ngày (không tính phụ kiện)">Bán 14 ngày</ThSx>
            <ThSx k="pt" sx={sx} setSx={setSx} title="Tỷ lệ số lượng bán là mã cột SALE CH">% hàng sale</ThSx>
            <th>Gợi ý</th>
            <th>Đổi nhóm</th>
          </tr></thead>
          <tbody>
            {!d && !loi && <tr><td colSpan={8} className="qls-trong">Đang tải…</td></tr>}
            {d && !hang.length && <tr><td colSpan={8} className="qls-trong">Không có nơi nào khớp bộ lọc</td></tr>}
            {hang.map((r) => (
              <tr key={r.ma} className={(chon.has(r.ma) ? 'chon ' : '') + (r.hd ? '' : 'dong')}>
                <td><input type="checkbox" aria-label={'Chọn ' + r.ma} checked={chon.has(r.ma)} onChange={() => tick(r.ma)} /></td>
                <td className="trai qls-ten"><b>{r.ten || r.ma}</b><small>{r.ma}{!r.hd ? ' · đã đóng' : ''}{r.cd ? ` · chiến dịch Sale CH${r.cdNhom ? ' nhóm ' + r.cdNhom : ''}${r.batDau ? ' · triển khai ' + ngayNgan(r.batDau) : ' · chưa triển khai'}` : ''}</small></td>
                <td className="qls-kv">{r.kv || '—'}</td>
                <td className="qls-nhom-o"><NhanNhom n={r.nhom} /><small>{r.nguon === 'gan' ? `đã đổi${r.nguoi ? ' · ' + String(r.nguoi).split(' · ')[0] : ''}${r.luc ? ' · ' + ngayNgan(String(r.luc).slice(0, 10)) : ''}` : ''}</small>
                  {r.ghiChu && r.nguon === 'gan' ? <small className="qls-gc" title={r.ghiChu}>{r.ghiChu}</small> : null}</td>
                <td className="so">{r.sl ? fmt(r.sl) : <span className="qls-mo">0</span>}</td>
                <td className="so">{r.pt == null ? <span className="qls-mo">—</span> : <span className="qls-pt"><i><s style={{ width: Math.min(100, r.pt) + '%' }} /></i>{fmt(r.pt)}%</span>}</td>
                <td>{r.goiY ? <button type="button" className="qls-goi-y" disabled={luu} onClick={() => gui([{ ma_ch: r.ma, nhom: r.goiY }], 'Theo gợi ý tỷ lệ bán hàng sale 14 ngày')}
                  title={`Bán ${fmt(r.pt)}% hàng sale trong 14 ngày`}>→ {NHOM[r.goiY]?.ngan}</button> : <span className="qls-mo">—</span>}</td>
                <td>{r.doi ? <span className="qls-mo">Đội sale</span>
                  : <Sel value={r.nhom} onChange={(v) => { if (v && v !== r.nhom) gui([{ ma_ch: r.ma, nhom: v }]); }} options={opNhom(r)} />}</td>
              </tr>))}
          </tbody>
          {hang.length > 0 && (
            <tfoot><tr>
              <td /><td className="trai" colSpan={3}><b>Tổng {fmt(hang.length)} nơi</b><small className="qls-tb">TB / nơi / ngày {(T.sl / Math.max(1, hang.length) / 14).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} cái</small></td>
              <td className="so"><b>{fmt(T.sl)}</b></td>
              <td className="so"><b>{T.sl ? fmt(Math.round((100 * T.slS) / T.sl)) + '%' : '—'}</b></td>
              <td colSpan={2} />
            </tr></tfoot>)}
        </table>
      </div>
      <p className="qls-ghi">
        <b>Nhóm mặc định</b>: DOISALE… → Đội sale · cửa hàng trong chiến dịch Sale cửa hàng đang chạy → Cửa hàng Sale · các CH… và DB… còn lại → Cửa hàng: Chính + Sale.
        {' '}Đổi nhóm ở cột Đổi nhóm sẽ ghi đè nhóm mặc định; chọn lại đúng nhóm mặc định là trả về như cũ. <b>Gợi ý</b>: bán từ 90% hàng sale trở lên trong 14 ngày (từ 20 cái) → đề xuất Cửa hàng Sale; Cửa hàng Sale triển khai trên 7 ngày mà dưới 50% → đề xuất về Cửa hàng: Chính + Sale.
      </p>
    </div>);
}
