// ============================================================================
// NEW - 3.229.0 · LÀM LẠI 3.231.0: PHÂN NHÓM HÀNG (SQL 373 / 373b) — thay màn "Hàng đặc biệt"; id màn giữ 'dacbiet'
//   1 chỗ duy nhất quyết định mỗi mã được chia cho nhóm nào:
//     Cửa hàng      : Tự động · Điều phối chia tay · Thu hồi (phạm vi CH + DB / chỉ CH / chỉ DB)
//     Đội sale      : Được chia · Thu hồi
//     Cửa hàng sale : Có (kèm giá sale) · Không
//   3.231.0 (anh chê rối): bảng CHỈ HIỆN trạng thái bằng nhãn nhỏ — trạng thái mặc định (Tự động / Được chia / Không) để chữ mờ,
//   trạng thái đặc biệt mới có nhãn màu → nhìn là thấy mã nào khác thường. Sửa trong NGĂN BÊN PHẢI:
//     bấm 1 dòng = sửa 1 mã · tick nhiều dòng → "Sửa N mã đã chọn" · nút "Dán từ Excel" trên đầu màn.
//   Mã sale ngoài danh mục sản phẩm (367 mã, đều hết tồn) tách riêng thẻ lọc, không lẫn vào "Tất cả".
//   Lưu vào đúng bảng cũ (hang_dac_biet + sale_ch_sp) → Đề nghị hàng / Chia hàng mới / Chia hàng đội sale /
//   Chia hàng cửa hàng sale giữ nguyên cách chia. Mọi thay đổi ghi nhật ký.
//   NEW - 377 (SQL 377): hàng sale theo DANH SÁCH SALE MỚI (ds_sale) — 3 nhóm CH: Chính + Sale · ĐB: Chính + Sale · Cửa hàng sale (gộp 1 cột
//   "Nhóm hàng sale"), nhãn "DS đội" = mã có trong cột SALE ĐỘI (đội sale tạm giữ luật cũ). Giá sale dùng chung. Lưu ghi vào ds_sale → đồng bộ sale_ch_sp.
// ============================================================================
import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { sb } from '../lib/supabase.js';
import { Sel } from '../lib/ui.jsx';
import { useApp } from '../App.jsx';
import { IcRefresh, IcSearch } from '../lib/icons.jsx';
import { useHienDan, AnhSp } from '../lib/bao-cao/thanhPhan.jsx';
import { fmt, ngayVN } from '../lib/bao-cao/hangSo.js';
import BaoCaoMaMoi from './BaoCaoMaMoi.jsx';
import './pnh-them.css';
const DanhSachSale = lazy(() => import('./chiasale/QuanLySale.jsx').then((m) => ({ default: m.DanhSachSale })));   // NEW - 3.234.0: nạp danh sách sale (file Excel)   // NEW - 377: 4 nhóm sale (CH: Chính + Sale · ĐB: Chính + Sale · Cửa hàng sale · DS đội)

const TIEN_TO_HINH = 'https://nonson.vn/vnt_upload/product/';
const hinh = (p) => (!p ? null : /^https?:/.test(p) ? p : TIEN_TO_HINH + p);
const NGANH = { BH: 'Bảo hiểm', NV: 'Nón vải', PK: 'Phụ kiện' };
const TEN_PV = { CH_DB: 'CH + DB', CH: 'Chỉ CH', DB: 'Chỉ DB' };
const LOC = [
  ['', 'Tất cả', 'phân nhóm riêng, hàng sale, mã mới'],
  ['ch_thu_hoi', 'Cửa hàng thu hồi', 'không chia cho cửa hàng'],
  ['ch_chia_tay', 'Cửa hàng chia tay', 'Điều phối chia trực tiếp'],
  ['ds_thu_hoi', 'Đội sale thu hồi', 'không chia cho đội sale'],
  ['cs', 'CH: Chính + Sale', ''],   // NEW - 377
  ['dbs', 'ĐB: Chính + Sale', ''],
  ['chs', 'Cửa hàng sale', ''],
  ['moi', 'Mã tạo 30 ngày', 'mã mới, kiểm tra phân nhóm'],
  ['ngoai', 'Ngoài danh mục', 'mã sale không có trong danh mục'],
];
const khopLoc = (r, k) => (k === 'ngoai' ? r.dm === false : k === 'chs' ? r.chs : k === 'cs' ? r.cs : k === 'dbs' ? r.dbs
  : r.dm === false ? false
    : k === '' ? true : k === 'ch_thu_hoi' ? r.ch === 'thu_hoi' : k === 'ch_chia_tay' ? r.ch === 'chia_tay'
      : k === 'ds_thu_hoi' ? r.ds === 'thu_hoi' : k === 'moi' ? !!r.moi : true);
const giaSo = (v) => { const n = Number(String(v ?? '').replace(/[^\d]/g, '')); return Number.isFinite(n) && n > 0 ? n : null; };
const soNgayTu = (s) => (s ? Math.floor((Date.now() - new Date(s + 'T00:00:00').getTime()) / 864e5) : null);
const hanMoi = () => new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);

// Nhãn trạng thái trong bảng: mặc định = chữ mờ, đặc biệt = nhãn màu
const NhanCh = ({ r }) => (r.dm === false ? <span className="pnh-tt mo">—</span>
  : r.ch === 'thu_hoi' ? <span className="pnh-tt do">Thu hồi<i>{TEN_PV[r.pv || 'CH_DB']}</i></span>
    : r.ch === 'chia_tay' ? <span className="pnh-tt vang">Chia tay</span> : <span className="pnh-tt mo">Tự động</span>);
const ChamDoi = ({ r }) => (r.doi_ds ? <i className="pnh2-cham" title="Có trong cột SALE ĐỘI của danh sách sale mới">DS đội</i> : null);
const NhanDs = ({ r }) => (r.dm === false ? <span className="pnh2-o"><span className="pnh-tt mo">—</span><ChamDoi r={r} /></span>
  : <span className="pnh2-o">{r.ds === 'thu_hoi' ? <span className="pnh-tt do">Thu hồi</span> : <span className="pnh-tt mo">Được chia</span>}<ChamDoi r={r} /></span>);
// NEW - 377: 3 nhóm hàng sale gộp 1 cột — chỉ hiện nhóm đang Có (CH: Chính + Sale teal · ĐB: Chính + Sale vàng · Cửa hàng sale hồng)
const NhanSale = ({ r }) => (r.cs || r.dbs || r.chs ? (
  <span className="pnh2-nhom">
    {r.cs && <span className="pnh2-n cs" title="Cửa hàng: Chính + Sale">CH</span>}
    {r.dbs && <span className="pnh2-n db" title="Điểm bán: Chính + Sale">ĐB</span>}
    {r.chs && <span className="pnh2-n sch" title="Cửa hàng sale (100% sale)">Sale</span>}
  </span>) : <span className="pnh-tt mo">Không</span>);

export default function PhanNhomHang() {
  const { user, baoToast } = useApp();
  const [the, setThe] = useState('pn');
  const [ds, setDs] = useState(null);
  const [loi, setLoi] = useState('');
  const [dang, setDang] = useState(false);
  const [loc, setLoc] = useState(() => { try { const v = sessionStorage.getItem('pnh-loc') || ''; sessionStorage.removeItem('pnh-loc'); return v; } catch { return ''; } });
  const [ng, setNg] = useState('');
  const [q, setQ] = useState('');
  const [timThem, setTimThem] = useState(null);
  const [sx, setSx] = useState({ k: 'mtc', tang: true });
  const [chon, setChon] = useState(() => new Set());
  const [ngan, setNgan] = useState(null);   // { kieu: 'mot' | 'nhieu' | 'dan', ds: [dòng] }

  const nap = async () => {
    setDang(true); setLoi('');
    const { data, error } = await sb.rpc('fn_pn_ds', { p_token: user.token, p_moi: 30 });
    setDang(false);
    if (error) { setLoi(error.message || 'Không tải được'); return; }
    const han = hanMoi();
    setDs((data?.ds || []).map((r) => ({ ...r, moi: !!r.ngay_tao && r.ngay_tao >= han })));
  };
  useEffect(() => { nap(); }, [user.token]);   // eslint-disable-line react-hooks/exhaustive-deps

  const tatCa = useMemo(() => {
    if (!ds) return [];
    if (!timThem?.length) return ds;
    const co = new Set(ds.map((r) => r.bc));
    return [...ds, ...timThem.filter((r) => !co.has(r.bc)).map((r) => ({ ...r, tim: true }))];
  }, [ds, timThem]);
  const dem = useMemo(() => {
    const o = {}; LOC.forEach(([k]) => { o[k] = 0; });
    (ds || []).forEach((r) => LOC.forEach(([k]) => { if (khopLoc(r, k)) o[k] += 1; }));
    o.chs_ton = (ds || []).filter((r) => r.chs && r.ton_ks > 0).length;
    o.cs_ton = (ds || []).filter((r) => r.cs && r.ton_ks > 0).length;   // NEW - 377
    o.dbs_ton = (ds || []).filter((r) => r.dbs && r.ton_ks > 0).length;
    return o;
  }, [ds]);

  const t = q.trim().toUpperCase();
  const LAY = { mtc: (r) => r.mtc || '', ng: (r) => r.ng || '', kc: (r) => r.ton_kc || 0, ks: (r) => r.ton_ks || 0,
    gia: (r) => (r.cs || r.dbs || r.chs ? Number(r.gia_sale) || 0 : -1), ch: (r) => ({ thu_hoi: 2, chia_tay: 1 }[r.ch] || 0),
    ds: (r) => (r.ds === 'thu_hoi' ? 2 : 0) + (r.doi_ds ? 1 : 0), sale: (r) => (r.cs ? 4 : 0) + (r.dbs ? 2 : 0) + (r.chs ? 1 : 0) };
  const dong = useMemo(() => {
    const a = tatCa.filter((r) => (r.tim || khopLoc(r, loc)) && (!ng || r.ng === ng)
      && (!t || [r.mtc, r.bc, r.sku, r.n3].some((x) => String(x || '').toUpperCase().includes(t))));
    const f = LAY[sx.k] || LAY.mtc;
    return a.sort((x, y) => {
      if (x.tim !== y.tim) return x.tim ? -1 : 1;
      const a1 = f(x), b1 = f(y);
      return (a1 < b1 ? -1 : a1 > b1 ? 1 : String(x.mtc).localeCompare(String(y.mtc))) * (sx.tang ? 1 : -1);
    });
  }, [tatCa, loc, ng, t, sx]);   // eslint-disable-line react-hooks/exhaustive-deps
  const [hien, chan] = useHienDan(dong, 300);
  const Th = ({ k, children, cls = '', title }) => (
    <th className={cls + (sx.k === k ? ' on' : '')} title={title} aria-sort={sx.k === k ? (sx.tang ? 'ascending' : 'descending') : 'none'}>
      <button type="button" onClick={() => setSx((s) => ({ k, tang: s.k === k ? !s.tang : true }))}>{children}<i>{sx.k === k ? (sx.tang ? '▲' : '▼') : '↕'}</i></button>
    </th>);

  const apDong = (moi) => {
    if (!moi?.length) return;
    const m = new Map(moi.map((r) => [r.bc, r]));
    const han = hanMoi();
    setDs((cu) => {
      const co = new Set((cu || []).map((r) => r.bc));
      const capNhat = (cu || []).map((r) => (m.has(r.bc) ? { ...m.get(r.bc), moi: r.moi } : r));
      moi.forEach((r) => { if (!co.has(r.bc)) capNhat.push({ ...r, moi: !!r.ngay_tao && r.ngay_tao >= han }); });
      return capNhat;
    });
    setTimThem((cu) => (cu ? cu.map((r) => m.get(r.bc) || r) : cu));
  };
  const timDanhMuc = async () => {
    if (t.length < 3) { baoToast('Gõ ít nhất 3 ký tự để tìm trong cả danh mục'); return; }
    const { data, error } = await sb.rpc('fn_pn_tim', { p_token: user.token, p_q: q.trim() });
    if (error) { baoToast('Chưa tìm được: ' + error.message); return; }
    setTimThem(data || []);
    if (!(data || []).length) baoToast('Không có mã nào trong danh mục khớp "' + q.trim() + '"');
  };
  const tickTatCa = () => setChon((c) => (hien.length && hien.every((r) => c.has(r.bc)) ? new Set() : new Set(hien.map((r) => r.bc))));
  const tick = (bc) => setChon((c) => { const n = new Set(c); if (n.has(bc)) n.delete(bc); else n.add(bc); return n; });
  const moNhieu = () => setNgan({ kieu: 'nhieu', ds: tatCa.filter((r) => chon.has(r.bc)) });

  return (
    <div className="pnh">
      <div className="cmdbar dh-cmd">
        <div className="dh-cmd-chu">
          <h1>Nhóm hàng hóa</h1>
          <div className="sub">Mỗi mã chọn được chia cho nhóm nào: Cửa hàng (hàng chính) · Đội sale · Hàng sale (CH: Chính + Sale · ĐB: Chính + Sale · Cửa hàng sale). Lưu ở đây là áp dụng ngay cho Đề nghị hàng, Chia hàng mới, Chia hàng đội sale và Chia hàng sale.</div>
        </div>
        <div className="dh-cmd-nut">
          <button className="dh-nut-trang" onClick={() => setNgan({ kieu: 'dan', ds: [] })}>Dán từ Excel</button>
          <button className="dh-nut-trang" onClick={nap} disabled={dang}><IcRefresh /> {dang ? 'Đang tải…' : 'Tải lại'}</button>
        </div>
      </div>

      <div className="nhom-tabs">
        <button className={'nhom-tab' + (the === 'pn' ? ' on' : '')} onClick={() => setThe('pn')}>Phân nhóm</button>
        <button className={'nhom-tab' + (the === 'moi' ? ' on' : '')} onClick={() => setThe('moi')}>Báo cáo mã mới</button>
        <button className={'nhom-tab' + (the === 'ds' ? ' on' : '')} onClick={() => setThe('ds')} title="Nạp file Excel danh sách hàng sale (4 cột nhóm) — so cũ / mới rồi Áp dụng">Danh sách sale (nạp file)</button>
        <button className={'nhom-tab' + (the === 'nk' ? ' on' : '')} onClick={() => setThe('nk')}>Nhật ký</button>
      </div>

      {the === 'moi' && <BaoCaoMaMoi />}
      {the === 'nk' && <NhatKy user={user} />}
      {the === 'ds' && <Suspense fallback={<div className="pnh-trong">Đang mở…</div>}><DanhSachSale user={user} baoToast={baoToast} /></Suspense>}

      {the === 'pn' && (<>
        {loi && <div className="odn-bao do">Không tải được: {loi}</div>}
        <div className="the-hang pnh-the">
          {LOC.map(([k, ten, phu]) => (
            <button key={k || 'tat'} className={'the-g' + (loc === k ? ' on' : '')} onClick={() => { setLoc(k); setTimThem(null); setChon(new Set()); }}>
              <span className="the-g-n">{ds ? fmt(dem[k]) : '…'}</span>
              <span className="the-g-t">{ten}<small>{['chs', 'cs', 'dbs'].includes(k) ? (ds ? `${fmt(dem[k + '_ton'])} mã còn tồn kho sale` : '') : phu}</small></span>
            </button>))}
        </div>

        <div className="toolbar pnh-cong">
          <label className="pnh-tim">
            <IcSearch />
            <input value={q} onChange={(e) => { setQ(e.target.value); setTimThem(null); }} onKeyDown={(e) => { if (e.key === 'Enter') timDanhMuc(); }}
              placeholder="Tìm mã, mẫu, mã vạch, SKU — Enter để tìm trong cả danh mục" aria-label="Tìm mã" />
            {q && <button type="button" onClick={() => { setQ(''); setTimThem(null); }} aria-label="Xóa nội dung tìm">×</button>}
          </label>
          <Sel value={ng} onChange={setNg} options={[{ value: '', label: 'Tất cả ngành' }, ...Object.entries(NGANH).map(([k, v]) => ({ value: k, label: v }))]} />
          {chon.size > 0 && <>
            <button className="btn btn-ai pnh-nut-sua" onClick={moNhieu}>Sửa {fmt(chon.size)} mã đã chọn</button>
            <button className="btn btn-ghost pnh-nut-bo" onClick={() => setChon(new Set())}>Bỏ chọn</button>
          </>}
          <span className="pnh-dem">{ds ? <><b>{fmt(dong.length)}</b> mã{timThem?.length ? ` · ${fmt(timThem.length)} mã tìm thêm` : ''} · bấm 1 dòng để sửa</> : 'Đang tải…'}</span>
        </div>

        <div className="pnh-bang-o">
          <table className="pnh-bang">
            <colgroup><col className="c-tick" /><col className="c-anh" /><col className="c-ma" /><col className="c-ng" /><col className="c-kho" /><col className="c-kho" />
              <col className="c-nhom" /><col className="c-nhom" /><col className="c-nhom pnh2-c-sale" /><col className="c-gia" /></colgroup>
            <thead><tr>
              <th className="g" onClick={(e) => e.stopPropagation()}><input type="checkbox" aria-label="Chọn tất cả dòng đang hiện" checked={hien.length > 0 && hien.every((r) => chon.has(r.bc))} onChange={tickTatCa} /></th>
              <th className="g">Ảnh</th>
              <Th k="mtc" cls="trai">Mã</Th>
              <Th k="ng">Ngành</Th>
              <Th k="kc" title="Tồn kho chính theo ngành: TP05006 bảo hiểm · TP05002 nón vải · PK05001 phụ kiện">Kho chính</Th>
              <Th k="ks" title="Tồn kho sale: SA05001 bảo hiểm · SA05002 nón vải · PK05001 phụ kiện">Kho sale</Th>
              <Th k="ch" title="Đề nghị hàng, Chia hàng mới cho cửa hàng thường">Cửa hàng</Th>
              <Th k="ds" title="Chia hàng đội sale — nhãn DS đội: mã có trong cột SALE ĐỘI của danh sách sale mới">Đội sale</Th>
              <Th k="sale" title="Nhóm hàng sale theo danh sách mới: CH = Cửa hàng: Chính + Sale · ĐB = Điểm bán: Chính + Sale · Sale = Cửa hàng sale (100% sale)">Nhóm hàng sale</Th>
              <Th k="gia" cls="phai">Giá sale</Th>
            </tr></thead>
            <tbody>
              {!ds && !loi && <tr><td colSpan={10} className="pnh-trong">Đang tải…</td></tr>}
              {ds && !dong.length && <tr><td colSpan={10} className="pnh-trong">Không có mã nào khớp. {t.length >= 3 && <button className="btn-mini" onClick={timDanhMuc}>Tìm "{q.trim()}" trong cả danh mục</button>}</td></tr>}
              {hien.map((r) => {
                const tuoi = soNgayTu(r.ngay_tao);
                return (
                  <tr key={r.bc} className={(chon.has(r.bc) ? 'chon ' : '') + (r.tim ? 'tim' : '')} onClick={() => setNgan({ kieu: 'mot', ds: [r] })}>
                    <td className="g" onClick={(e) => e.stopPropagation()}><input type="checkbox" aria-label={'Chọn ' + r.mtc} checked={chon.has(r.bc)} onChange={() => tick(r.bc)} /></td>
                    <td className="g" onClick={(e) => e.stopPropagation()}><AnhSp url={hinh(r.hinh)} ma={r.mtc} ten={r.n3} co={32} /></td>
                    <td className="trai pnh-ma">
                      <b>{r.mtc}</b>
                      <small>{r.bc}{r.ngay_tao ? ` · tạo ${ngayVN(r.ngay_tao).slice(0, 5)}${tuoi != null && tuoi <= 30 ? ` (${tuoi} ngày)` : ''}` : ''}
                        {r.tim && <em className="pnh-nhan">tìm thêm</em>}{r.moi && !r.tim && <em className="pnh-nhan moi">mã mới</em>}
                        {r.dm === false && <em className="pnh-nhan ngoai">ngoài danh mục</em>}</small>
                    </td>
                    <td className="g pnh-ng">{NGANH[r.ng] || '—'}</td>
                    <td className="g so">{r.ton_kc ? fmt(r.ton_kc) : <span className="pnh-mo">0</span>}</td>
                    <td className="g so">{r.ton_ks ? fmt(r.ton_ks) : <span className="pnh-mo">0</span>}</td>
                    <td className="g"><NhanCh r={r} /></td>
                    <td className="g"><NhanDs r={r} /></td>
                    <td className="g"><NhanSale r={r} /></td>
                    <td className="phai so">{r.cs || r.dbs || r.chs ? <><b className="pnh-gia-so">{fmt(r.gia_sale)}</b>{r.gia_goc ? <small>gốc {fmt(r.gia_goc)}</small> : null}</> : <span className="pnh-mo">—</span>}</td>
                  </tr>);
              })}
            </tbody>
          </table>
        </div>
        {chan}
        <p className="pnh-ghi">
          <b>Cửa hàng</b>: Tự động = Đề nghị hàng / Chia hàng mới chia bình thường · Chia tay = không đề nghị tự động, Điều phối chia trực tiếp · Thu hồi = không chia, đề nghị rút về.
          {' '}<b>Đội sale</b>: Thu hồi = AI không đề nghị chia cho đội, thùng đóng sẵn có mã này sẽ rút mã ra.
          {' '}<b>Nhóm hàng sale</b> (theo danh sách sale mới): <b>CH</b> = Cửa hàng: Chính + Sale · <b>ĐB</b> = Điểm bán: Chính + Sale · <b>Sale</b> = Cửa hàng sale 100%; mã thuộc nhóm nào thì chỉ chia hàng sale cho nhóm đó, kể cả mã đang thu hồi ở hàng chính.
          {' '}<b>DS đội</b>: mã có trong cột SALE ĐỘI của danh sách mới (đội sale tạm vẫn chia theo luật cũ).
        </p>
      </>)}

      {ngan && createPortal(<NganSua ngan={ngan} user={user} baoToast={baoToast} onDong={() => setNgan(null)}
        onCapNhat={apDong} onXong={(moi) => { apDong(moi); setNgan(null); setChon(new Set()); }} />, document.body)}
    </div>);
}

// ----- NGĂN SỬA bên phải: 1 mã · nhiều mã đã chọn · dán từ Excel -----
const OP_CH = [['tu_dong', 'Tự động', 'Đề nghị hàng chia bình thường'], ['chia_tay', 'Điều phối chia tay', 'Không đề nghị tự động'], ['thu_hoi', 'Thu hồi', 'Không chia, đề nghị rút về']];
const OP_DS = [['duoc', 'Được chia', 'AI đề nghị chia cho đội'], ['thu_hoi', 'Thu hồi', 'Không chia, rút khỏi thùng']];
// NEW - 377: 2 nhóm sale mới — CH: Chính + Sale / ĐB: Chính + Sale (Có = được chia hàng sale cho nhóm đó)
const OP_CS = [['khong', 'Không', 'Không chia hàng sale cho nhóm này'], ['co', 'Có', 'Được chia hàng sale']];
const OP_CHS = [['khong', 'Không', 'Không chia cho cửa hàng sale'], ['co', 'Có', 'Cửa hàng sale 100% được chia']];
const MAU_OP = { thu_hoi: 'do', chia_tay: 'vang', co: 'hong' };
function NhomChon({ ten, ds, gt, onDoi, giu, tat, children, mauCo, ghi }) {
  const op = giu ? [['', 'Giữ nguyên', 'Không đổi nhóm này'], ...ds] : ds;
  return (
    <section className={'pnh-n-nhom' + (tat ? ' tat' : '')}>
      <h4>{ten}{ghi && <small className="pnh2-ghi">{ghi}</small>}</h4>
      <div className={'pnh-n-op c' + op.length}>
        {op.map(([k, t, phu]) => (
          <button key={k || 'giu'} type="button" disabled={tat} className={gt === k ? 'on ' + ((k === 'co' && mauCo !== undefined ? mauCo : MAU_OP[k]) || '') : ''} onClick={() => onDoi(k)}>
            <b>{t}</b><small>{phu}</small>
          </button>))}
      </div>
      {children}
    </section>);
}
function NganSua({ ngan, user, baoToast, onDong, onCapNhat, onXong }) {
  const mot = ngan.kieu === 'mot' ? ngan.ds[0] : null;
  const dan = ngan.kieu === 'dan';
  const giu = !mot;
  const ngoai = mot?.dm === false;
  const [ch, setCh] = useState(mot ? mot.ch : '');
  const [pv, setPv] = useState(mot?.pv || 'CH_DB');
  const [dsT, setDsT] = useState(mot ? mot.ds : '');
  const [chs, setChs] = useState(mot ? (mot.chs ? 'co' : 'khong') : '');
  const [cs, setCs] = useState(mot ? (mot.cs ? 'co' : 'khong') : '');     // NEW - 377: CH: Chính + Sale
  const [dbs, setDbs] = useState(mot ? (mot.dbs ? 'co' : 'khong') : '');  // NEW - 377: ĐB: Chính + Sale
  const coSale = chs === 'co' || cs === 'co' || dbs === 'co';
  const daSale = !!(mot && (mot.chs || mot.cs || mot.dbs || mot.doi_ds));   // mã đã có trong danh sách sale (đã có giá)
  const [gia, setGia] = useState(mot?.gia_sale ? String(Math.round(mot.gia_sale)) : '');
  const [goc, setGoc] = useState(mot?.gia_goc ? String(Math.round(mot.gia_goc)) : '');
  const [txt, setTxt] = useState('');
  const [kq, setKq] = useState(null);
  const [luu, setLuu] = useState(false);
  useEffect(() => { const h = (e) => { if (e.key === 'Escape') onDong(); }; window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, [onDong]);

  const dongDan = useMemo(() => txt.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => {
    const p = l.split(/\t|;|,(?=\s*\d)|\s{2,}|\s+(?=\d[\d.,\s]*$)/).map((x) => x.trim()).filter(Boolean);
    return { ma: p[0], gia_sale: p[1] || '', gia_goc: p[2] || '' };
  }).filter((x) => x.ma && !/^(barcode|mã|ma|sku|mã vạch)$/i.test(x.ma)), [txt]);

  const thay = () => {
    const o = {};
    if (ch) { o.ch = ch; if (ch === 'thu_hoi') o.pv = pv; }
    if (dsT) o.ds = dsT;
    if (chs) o.chs = chs === 'co';
    if (cs) o.cs = cs === 'co';
    if (dbs) o.dbs = dbs === 'co';
    if (coSale && giaSo(gia)) o.gia_sale = String(giaSo(gia));
    if (coSale && giaSo(goc)) o.gia_goc = String(giaSo(goc));
    return o;
  };
  const goi = () => {
    if (dan) return dongDan.map((x) => ({ ma: x.ma, ...thay(), ...(giaSo(x.gia_sale) ? { gia_sale: String(giaSo(x.gia_sale)) } : {}), ...(giaSo(x.gia_goc) ? { gia_goc: String(giaSo(x.gia_goc)) } : {}) }));
    if (mot) {   // chỉ gửi phần đổi
      const o = { ma: mot.bc };
      if (!ngoai && ch !== mot.ch) o.ch = ch;
      if (!ngoai && ch === 'thu_hoi' && (ch !== mot.ch || pv !== (mot.pv || 'CH_DB'))) { o.ch = 'thu_hoi'; o.pv = pv; }
      if (!ngoai && dsT !== mot.ds) o.ds = dsT;
      if ((chs === 'co') !== !!mot.chs) o.chs = chs === 'co';
      if ((cs === 'co') !== !!mot.cs) o.cs = cs === 'co';
      if ((dbs === 'co') !== !!mot.dbs) o.dbs = dbs === 'co';
      if ((coSale || mot.doi_ds) && giaSo(gia) && giaSo(gia) !== Math.round(Number(mot.gia_sale) || 0)) o.gia_sale = String(giaSo(gia));
      if ((coSale || mot.doi_ds) && giaSo(goc) && giaSo(goc) !== Math.round(Number(mot.gia_goc) || 0)) o.gia_goc = String(giaSo(goc));
      return Object.keys(o).length > 1 ? [o] : [];
    }
    return ngan.ds.map((r) => ({ ma: r.bc, ...thay() }));
  };
  const chay = async (thu) => {
    if (coSale && mot && !giaSo(gia) && !daSale) { baoToast('Nhập giá sale — mã chưa có trong danh sách sale'); return; }
    const p = goi();
    if (!p.length || (!dan && !mot && !Object.keys(thay()).length)) { baoToast('Chưa đổi gì'); return; }
    if (dan && !Object.keys(thay()).length && !dongDan.some((x) => giaSo(x.gia_sale))) { baoToast('Chọn ít nhất 1 nhóm cần đổi (hoặc dán kèm giá sale)'); return; }
    setLuu(true);
    const { data, error } = await sb.rpc('fn_pn_luu', { p_token: user.token, p_ds: p, p_thu: thu });
    setLuu(false);
    if (error) { baoToast((thu ? 'Chưa kiểm tra được: ' : 'Chưa lưu được: ') + error.message); return; }
    if (thu) { setKq(data); return; }
    baoToast(`Đã lưu ${fmt(data?.so_doi || 0)} mã${data?.khong?.length ? ` · ${data.khong.length} dòng chưa nhận` : ''}`);
    if (data?.khong?.length) { setKq(data); onCapNhat(data?.dong || []); return; }   // có dòng chưa nhận: giữ ngăn mở để anh xem
    onXong(data?.dong || []);
  };
  const moTa = (o) => [
    `Cửa hàng: ${{ tu_dong: 'Tự động', chia_tay: 'Điều phối chia tay', thu_hoi: 'Thu hồi' }[o.ch]}${o.ch === 'thu_hoi' && o.pv ? ` (${TEN_PV[o.pv]})` : ''}`,
    `Đội sale: ${o.ds === 'thu_hoi' ? 'Thu hồi' : 'Được chia'}`,
    `CH: Chính + Sale: ${o.cs ? 'Có' : 'Không'}`,
    `ĐB: Chính + Sale: ${o.dbs ? 'Có' : 'Không'}`,
    `Cửa hàng sale: ${o.chs ? 'Có' : 'Không'}`,
    `Giá sale: ${o.gia_sale ? fmt(o.gia_sale) : '—'}`,
  ];

  return (
    <div className="pnh-man" onClick={onDong}>
      <aside className="pnh-ngan" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Sửa phân nhóm">
        <header>
          <div>
            <small>{dan ? 'Dán từ Excel' : mot ? 'Sửa phân nhóm' : 'Sửa nhiều mã'}</small>
            <b className={mot ? 'ma' : ''}>{dan ? 'Thêm / sửa hàng loạt' : mot ? mot.mtc : `${fmt(ngan.ds.length)} mã đã chọn`}</b>
            {mot && <span>{mot.bc} · {NGANH[mot.ng] || '—'} · kho chính {fmt(mot.ton_kc || 0)} · kho sale {fmt(mot.ton_ks || 0)}</span>}
            {!mot && !dan && <span>Nhóm nào để "Giữ nguyên" thì không đổi.</span>}
          </div>
          <button type="button" className="pnh-ngan-x" onClick={onDong} aria-label="Đóng">×</button>
        </header>
        <div className="pnh-ngan-than">
          {dan && (
            <section className="pnh-n-nhom">
              <h4>Danh sách mã</h4>
              <textarea className="pnh-dan-o" value={txt} onChange={(e) => { setTxt(e.target.value); setKq(null); }}
                placeholder={'Mỗi dòng: mã vạch, SKU, mã hoặc mẫu · giá sale · giá gốc\n2240000239620\t570000\nXH001-127\t570000\t950000'} />
              <p className="pnh-n-goi">Dán mẫu (vd XH001-127) là áp cho mọi màu / size. Giá ở cột 2 là giá sale — dùng khi bật một nhóm hàng sale hoặc mã đã có trong danh sách sale.</p>
            </section>)}
          {ngoai && <p className="pnh-n-bao">Mã này không có trong danh mục sản phẩm — chỉ đổi nhóm hàng sale hoặc giá sale được.</p>}
          <NhomChon ten="Cửa hàng" ghi="hàng chính — Thu hồi chỉ áp dụng hàng chính" ds={OP_CH} gt={ngoai ? null : ch} giu={giu} tat={ngoai} onDoi={(v) => { setCh(v); setKq(null); }}>
            {ch === 'thu_hoi' && (
              <div className="pnh-n-pv"><span>Phạm vi thu hồi</span>
                <div className="pnh-seg">{Object.entries(TEN_PV).map(([k, v]) => <button key={k} type="button" className={pv === k ? 'on' : ''} onClick={() => { setPv(k); setKq(null); }}>{v}</button>)}</div>
              </div>)}
          </NhomChon>
          <NhomChon ten="Đội sale" ghi={mot?.doi_ds ? 'có trong cột SALE ĐỘI của danh sách mới' : undefined} ds={OP_DS} gt={ngoai ? null : dsT} giu={giu} tat={ngoai} onDoi={(v) => { setDsT(v); setKq(null); }} />
          {/* NEW - 377: 3 nhóm HÀNG SALE theo danh sách mới — giá sale dùng chung */}
          <div className="pnh2-khoi">
            <div className="pnh2-khoi-dau"><b>Hàng sale</b><span>mã thuộc nhóm nào chỉ chia hàng sale cho nhóm đó</span></div>
            <NhomChon ten="Cửa hàng: Chính + Sale" ds={OP_CS} gt={cs} giu={giu} mauCo="" onDoi={(v) => { setCs(v); setKq(null); }} />
            <NhomChon ten="Điểm bán: Chính + Sale" ds={OP_CS} gt={dbs} giu={giu} mauCo="vang" onDoi={(v) => { setDbs(v); setKq(null); }} />
            <NhomChon ten="Cửa hàng sale" ghi="100% sale" ds={OP_CHS} gt={chs} giu={giu} onDoi={(v) => { setChs(v); setKq(null); }} />
            {(coSale || mot?.doi_ds) && !dan && (
              <div className="pnh-n-gia pnh2-gia">
                <label><span>Giá sale</span><input inputMode="numeric" value={giaSo(gia) ? fmt(giaSo(gia)) : ''} onChange={(e) => setGia(e.target.value.replace(/[^\d]/g, ''))} placeholder={daSale ? fmt(mot.gia_sale) : 'vd 570.000'} /></label>
                <label><span>Giá gốc</span><input inputMode="numeric" value={giaSo(goc) ? fmt(giaSo(goc)) : ''} onChange={(e) => setGoc(e.target.value.replace(/[^\d]/g, ''))} placeholder={mot?.gia_ny ? fmt(mot.gia_ny) : 'không bắt buộc'} /></label>
              </div>)}
          </div>
          {kq && (
            <section className={'pnh-kq' + (kq.thu ? '' : ' xong')}>
              <div className="pnh-kq-dau"><b>{kq.thu ? 'Kết quả kiểm tra (chưa lưu)' : 'Đã lưu'}</b>
                <span><em className="xanh">{fmt(kq.so_doi)}</em> mã thay đổi · <em>{fmt(kq.giu)}</em> giữ nguyên{kq.khong?.length ? <> · <em className="do">{fmt(kq.khong.length)}</em> dòng chưa nhận</> : null}</span></div>
              {kq.khong?.length > 0 && <div className="pnh-kq-loi">{kq.khong.slice(0, 40).map((x, i) => <span key={i}><b>{x.ma}</b> {x.ly_do}</span>)}</div>}
              {kq.doi?.length > 0 && (
                <div className="pnh-kq-ds">
                  {kq.doi.slice(0, 80).map((x) => {
                    const a = moTa(x.truoc), b = moTa(x.sau);
                    return (<div key={x.bc}><b>{x.mtc}</b>{b.map((s, i) => (s !== a[i] ? <span key={i}><s>{a[i].split(': ')[1]}</s> → {s}</span> : null))}</div>);
                  })}
                  {kq.doi.length > 80 && <div className="pnh-mo">… và {fmt(kq.doi.length - 80)} mã khác</div>}
                </div>)}
            </section>)}
        </div>
        <footer>
          <button className="btn btn-ghost" onClick={onDong}>Đóng</button>
          {(dan || !mot) && <button className="btn btn-ghost" disabled={luu || (dan && !dongDan.length)} onClick={() => chay(true)}>Kiểm tra{dan && dongDan.length ? ` ${fmt(dongDan.length)} dòng` : ''}</button>}
          <button className="btn btn-ai" disabled={luu || (dan && !dongDan.length)} onClick={() => chay(false)}>{luu ? 'Đang lưu…' : 'Lưu'}</button>
        </footer>
      </aside>
    </div>);
}

// ----- Nhật ký: ai đổi gì, lúc nào (gộp nhóm Cửa hàng / Đội sale + Cửa hàng sale) -----
const TEN_HD = {
  CH_TU_DONG: 'Cửa hàng → Tự động', CH_CHIA_TAY: 'Cửa hàng → Điều phối chia tay', CH_THU_HOI: 'Cửa hàng → Thu hồi',
  DS_DUOC: 'Đội sale → Được chia', DS_THU_HOI: 'Đội sale → Thu hồi',
  GO_HAN_CHE: 'Gỡ hạn chế (màn cũ)', DOI_SALE_BAT: 'Đội sale → Thu hồi (màn cũ)', DOI_SALE_TAT: 'Đội sale → Được chia (màn cũ)',
  CS_CO: 'CH: Chính + Sale → Có', CS_BO: 'CH: Chính + Sale → Không', DB_CO: 'ĐB: Chính + Sale → Có', DB_BO: 'ĐB: Chính + Sale → Không',   // NEW - 377
  GIA_SALE: 'Đổi giá sale',
};
const TEN_NHOM_CH = { CH_CS: 'Cửa hàng: Chính + Sale', DB_CS: 'Điểm bán: Chính + Sale', SALE: 'Cửa hàng sale', DOI: 'Đội sale', CHINH: 'Cửa hàng Chính' };
// nhóm hiển thị của từng dòng nhật ký: ch / ds / sale / ds_sale (nạp danh sách) / nhom_ch (gán nhóm cửa hàng)
const loaiNk = (x) => (x.nguon === 'ds_sale' ? ['ds_sale', 'Danh sách sale'] : x.nguon === 'nhom_ch' ? ['nhom_ch', 'Nhóm cửa hàng']
  : x.nguon === 'chs' ? ['chs', 'Cửa hàng sale']
    : /^(CS|DB|GIA)_/.test(String(x.hd)) ? ['chs', 'Hàng sale']
      : /^(DS|DOI)/.test(String(x.hd)) ? ['ds', 'Đội sale'] : ['ch', 'Cửa hàng']);
function NhatKy({ user }) {
  const [ds, setDs] = useState(null);
  const [loi, setLoi] = useState('');
  const [q, setQ] = useState('');
  useEffect(() => {
    sb.rpc('fn_pn_nhat_ky', { p_token: user.token, p_gioi: 600 }).then(({ data, error }) => { if (error) setLoi(error.message); else setDs(data || []); });
  }, [user.token]);
  const t = q.trim().toUpperCase();
  const dong = (ds || []).filter((x) => !t || [x.mtc, x.bc, x.nguoi].some((v) => String(v || '').toUpperCase().includes(t)));
  const [hien, chan] = useHienDan(dong, 200);
  const noiDung = (x) => {
    if (x.nguon === 'ds_sale') {   // NEW - 377
      const n = x.sau?.nhom || {};
      return `Nạp danh sách mới ${fmt(x.sau?.so_ma)} mã · CH: Chính + Sale ${fmt(n.ch?.[1])} · ĐB: Chính + Sale ${fmt(n.db?.[1])} · Cửa hàng sale ${fmt(n.sch?.[1])} · Đội sale ${fmt(n.doi?.[1])}`;
    }
    if (x.nguon === 'nhom_ch') return `${TEN_NHOM_CH[x.truoc?.nhom] || 'Chưa có nhóm'} → ${TEN_NHOM_CH[x.sau?.nhom] || 'Chưa có nhóm'}${x.sau?.ghi_chu ? ` · ${x.sau.ghi_chu}` : ''}`;
    if (x.hd === 'GIA_SALE') return `Đổi giá sale → ${fmt(x.pv)}`;
    if (x.nguon === 'ch') return (TEN_HD[x.hd] || x.hd) + (x.hd === 'CH_THU_HOI' && x.pv ? ` (${TEN_PV[x.pv]})` : '');
    if (x.hd === 'them') return `Cửa hàng sale → Có · giá sale ${fmt(x.sau?.gia_sale)}`;
    if (x.hd === 'bo') return `Cửa hàng sale → Không (giá sale cũ ${fmt(x.truoc?.gia_sale)})`;
    return Object.keys(x.sau || {}).map((k) => `${k === 'gia_sale' ? 'Giá sale' : k === 'gia_goc' ? 'Giá gốc' : k} ${fmt(x.truoc?.[k])} → ${fmt(x.sau[k])}`).join(' · ') || 'Cửa hàng sale · sửa';
  };
  const gio = (s) => new Date(s).toLocaleString('vi', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' });
  return (<>
    {loi && <div className="odn-bao do">Không tải được nhật ký: {loi}</div>}
    <div className="toolbar pnh-cong">
      <label className="pnh-tim"><IcSearch /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm mã hoặc người sửa" aria-label="Tìm trong nhật ký" /></label>
      <span className="pnh-dem">{ds ? <><b>{fmt(dong.length)}</b> lần thay đổi gần nhất</> : 'Đang tải…'}</span>
    </div>
    <div className="pnh-bang-o">
      <table className="pnh-bang pnh-nk">
        <colgroup><col className="c-gio" /><col className="c-nguoi" /><col className="c-ma" /><col /></colgroup>
        <thead><tr><th className="trai">Thời gian</th><th className="trai">Người sửa</th><th className="trai">Mã</th><th className="trai">Thay đổi</th></tr></thead>
        <tbody>
          {ds && !dong.length && <tr><td colSpan={4} className="pnh-trong">Chưa có thay đổi nào.</td></tr>}
          {hien.map((x, i) => (
            <tr key={i}>
              <td className="trai so">{gio(x.luc)}</td>
              <td className="trai">{x.nguoi || '—'}</td>
              <td className="trai pnh-ma"><b>{x.mtc}</b><small>{x.bc}</small></td>
              <td className="trai"><span className={'pnh-nk-nhom ' + loaiNk(x)[0]}>{loaiNk(x)[1]}</span>{noiDung(x)}</td>
            </tr>))}
        </tbody>
      </table>
    </div>
    {chan}
  </>);
}
