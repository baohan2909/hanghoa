// ============================================================================
// NEW - 3.229.0: PHÂN NHÓM HÀNG (SQL 373) — thay màn "Hàng đặc biệt"; id màn giữ 'dacbiet'
//   1 chỗ duy nhất quyết định mỗi mã được chia cho nhóm nào:
//     Cửa hàng      : Tự động · Điều phối chia tay · Thu hồi (phạm vi CH + DB / chỉ CH / chỉ DB)
//     Đội sale      : Được chia · Thu hồi
//     Cửa hàng sale : Có (kèm giá sale) · Không
//   Lưu vào đúng bảng cũ (hang_dac_biet + sale_ch_sp) → Đề nghị hàng / Chia hàng mới / Chia hàng đội sale /
//   Chia hàng cửa hàng sale giữ nguyên cách chia. Mọi thay đổi ghi nhật ký (ai · lúc nào · đổi gì).
//   Cách sửa: (1) bấm trạng thái ngay trên dòng → thanh "Lưu thay đổi"; (2) tick nhiều dòng → đổi hàng loạt;
//             (3) dán từ Excel (mã vạch / SKU / mã / MẪU + giá sale) → Kiểm tra → Lưu.
// ============================================================================
import { useEffect, useMemo, useState } from 'react';
import { sb } from '../lib/supabase.js';
import { Sel } from '../lib/ui.jsx';
import { useApp } from '../App.jsx';
import { IcRefresh, IcSearch } from '../lib/icons.jsx';
import { useHienDan, AnhSp } from '../lib/bao-cao/thanhPhan.jsx';
import { fmt, ngayVN } from '../lib/bao-cao/hangSo.js';
import BaoCaoMaMoi from './BaoCaoMaMoi.jsx';

const TIEN_TO_HINH = 'https://nonson.vn/vnt_upload/product/';
const hinh = (p) => (!p ? null : /^https?:/.test(p) ? p : TIEN_TO_HINH + p);
const NGANH = { BH: 'Bảo hiểm', NV: 'Nón vải', PK: 'Phụ kiện' };
const CH = [['tu_dong', 'Tự động'], ['chia_tay', 'Chia tay'], ['thu_hoi', 'Thu hồi']];
const DS = [['duoc', 'Được chia'], ['thu_hoi', 'Thu hồi']];
const CHS = [[false, 'Không'], [true, 'Có']];
const PV = [['CH_DB', 'CH + DB'], ['CH', 'Chỉ CH'], ['DB', 'Chỉ DB']];
const TEN_CH = { tu_dong: 'Tự động', chia_tay: 'Điều phối chia tay', thu_hoi: 'Thu hồi' };
const TEN_PV = { CH_DB: 'CH + DB', CH: 'chỉ CH', DB: 'chỉ DB' };
const MAU = { tu_dong: 'xanh', duoc: 'xanh', chia_tay: 'vang', thu_hoi: 'do', true: 'hong', false: 'xam' };
const LOC = [
  ['', 'Tất cả', 'có phân nhóm riêng + mã tạo 30 ngày'],
  ['ch_thu_hoi', 'Cửa hàng · Thu hồi', 'không chia cho cửa hàng'],
  ['ch_chia_tay', 'Cửa hàng · Chia tay', 'Điều phối chia trực tiếp'],
  ['ds_thu_hoi', 'Đội sale · Thu hồi', 'không chia cho đội sale'],
  ['chs', 'Cửa hàng sale', 'mã trong chiến dịch sale'],
  ['moi', 'Mã tạo 30 ngày', 'mã mới, kiểm tra phân nhóm'],
];
const khopLoc = (r, k) => (k === '' ? true : k === 'ch_thu_hoi' ? r.ch === 'thu_hoi' : k === 'ch_chia_tay' ? r.ch === 'chia_tay'
  : k === 'ds_thu_hoi' ? r.ds === 'thu_hoi' : k === 'chs' ? r.chs : k === 'moi' ? !!r.moi : true);
const giaSo = (v) => { const n = Number(String(v ?? '').replace(/[^\d]/g, '')); return Number.isFinite(n) && n > 0 ? n : null; };
const soNgayTu = (s) => (s ? Math.floor((Date.now() - new Date(s + 'T00:00:00').getTime()) / 864e5) : null);

// Ô chọn trạng thái dạng nút liền nhau — đang chọn: nền đặc theo nghĩa (xanh = được chia, vàng = chia tay, đỏ = thu hồi, hồng = có sale)
function Chon({ ds, gt, onDoi, nho, mau }) {
  return (
    <div className={'pnh-seg' + (nho ? ' nho' : '')} role="group">
      {ds.map(([k, t]) => (
        <button key={String(k)} type="button" className={gt === k ? 'on ' + (mau || MAU[String(k)] || 'xanh') : ''} onClick={() => onDoi(k)}>{t}</button>))}
    </div>);
}

export default function PhanNhomHang() {
  const { user, baoToast } = useApp();
  const [the, setThe] = useState('pn');
  const [ds, setDs] = useState(null);
  const [loi, setLoi] = useState('');
  const [dang, setDang] = useState(false);
  const [loc, setLoc] = useState(() => { try { const v = sessionStorage.getItem('pnh-loc') || ''; sessionStorage.removeItem('pnh-loc'); return v; } catch { return ''; } });
  const [ng, setNg] = useState('');
  const [q, setQ] = useState('');
  const [timThem, setTimThem] = useState(null);   // kết quả tìm trong cả danh mục
  const [sx, setSx] = useState({ k: 'mtc', tang: true });
  const [sua, setSua] = useState({});   // bc → thay đổi chưa lưu
  const [chon, setChon] = useState(() => new Set());
  const [luu, setLuu] = useState(false);
  // dán hàng loạt
  const [dan, setDan] = useState('');
  const [dCh, setDCh] = useState('');
  const [dPv, setDPv] = useState('CH_DB');
  const [dDs, setDDs] = useState('');
  const [dChs, setDChs] = useState('');
  const [kq, setKq] = useState(null);

  const nap = async () => {
    setDang(true); setLoi('');
    const { data, error } = await sb.rpc('fn_pn_ds', { p_token: user.token, p_moi: 30 });
    setDang(false);
    if (error) { setLoi(error.message || 'Không tải được'); return; }
    const moi = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
    setDs((data?.ds || []).map((r) => ({ ...r, moi: r.ngay_tao && r.ngay_tao >= moi })));
  };
  useEffect(() => { nap(); }, [user.token]);   // eslint-disable-line react-hooks/exhaustive-deps

  // gộp dòng tìm thêm trong danh mục
  const tatCa = useMemo(() => {
    if (!ds) return [];
    if (!timThem?.length) return ds;
    const co = new Set(ds.map((r) => r.bc));
    return [...ds, ...timThem.filter((r) => !co.has(r.bc)).map((r) => ({ ...r, tim: true }))];
  }, [ds, timThem]);
  const hieu = (r) => ({ ...r, ...(sua[r.bc] || {}) });   // dòng sau khi áp thay đổi chưa lưu
  const daDoi = (r) => { const s = sua[r.bc]; return !!s && Object.keys(s).some((k) => String(s[k] ?? '') !== String(r[k] ?? '')); };

  const dem = useMemo(() => {
    const o = {}; LOC.forEach(([k]) => { o[k] = 0; });
    (ds || []).forEach((r) => LOC.forEach(([k]) => { if (khopLoc(r, k)) o[k] += 1; }));
    o.chs_ton = (ds || []).filter((r) => r.chs && r.ton_ks > 0).length;
    return o;
  }, [ds]);

  const t = q.trim().toUpperCase();
  const loc1 = useMemo(() => tatCa.filter((r) => (r.tim || khopLoc(r, loc))
    && (!ng || r.ng === ng)
    && (!t || [r.mtc, r.bc, r.sku, r.n3].some((x) => String(x || '').toUpperCase().includes(t)))), [tatCa, loc, ng, t]);
  const LAY = { mtc: (r) => r.mtc || '', ng: (r) => r.ng || '', ngay: (r) => r.ngay_tao || '', kc: (r) => r.ton_kc || 0, ks: (r) => r.ton_ks || 0,
    gia: (r) => (r.chs ? Number(r.gia_sale) || 0 : -1), ch: (r) => r.ch, ds: (r) => r.ds, chs: (r) => (r.chs ? 1 : 0) };
  const dong = useMemo(() => {
    const f = LAY[sx.k] || LAY.mtc;
    return [...loc1].sort((a, b) => {
      if (a.tim !== b.tim) return a.tim ? -1 : 1;
      const x = f(a), y = f(b);
      return (x < y ? -1 : x > y ? 1 : 0) * (sx.tang ? 1 : -1);
    });
  }, [loc1, sx]);   // eslint-disable-line react-hooks/exhaustive-deps
  const [hien, chan] = useHienDan(dong, 300);
  const Th = ({ k, children, cls = '', title }) => (
    <th className={cls + (sx.k === k ? ' on' : '')} title={title} aria-sort={sx.k === k ? (sx.tang ? 'ascending' : 'descending') : 'none'}>
      <button type="button" onClick={() => setSx((s) => ({ k, tang: s.k === k ? !s.tang : true }))}>{children}<i>{sx.k === k ? (sx.tang ? '▲' : '▼') : '↕'}</i></button>
    </th>);

  // ----- sửa trên dòng / hàng loạt (chưa lưu) -----
  const doi = (bcs, thay) => setSua((cu) => {
    const m = { ...cu };
    bcs.forEach((bc) => {
      const goc = tatCa.find((r) => r.bc === bc); if (!goc) return;
      if (goc.dm === false && ('ch' in thay || 'ds' in thay || thay.chs === true)) return;   // mã ngoài danh mục: chỉ gỡ sale / đổi giá
      const moi = { ...(m[bc] || {}), ...thay };
      if (moi.ch && moi.ch !== 'thu_hoi') moi.pv = null;
      if (moi.ch === 'thu_hoi' && !moi.pv && !(goc.ch === 'thu_hoi' && goc.pv)) moi.pv = 'CH_DB';
      if (moi.chs === true && !giaSo(moi.gia_sale ?? goc.gia_sale)) moi.gia_sale = moi.gia_sale ?? '';
      // bỏ các khóa trùng giá trị gốc
      Object.keys(moi).forEach((k) => { if (String(moi[k] ?? '') === String(goc[k] ?? '')) delete moi[k]; });
      if (Object.keys(moi).length) m[bc] = moi; else delete m[bc];
    });
    return m;
  });
  const soDoi = Object.keys(sua).length;
  const luuDoi = async () => {
    const thieu = Object.keys(sua).filter((bc) => { const r = hieu(tatCa.find((x) => x.bc === bc) || {}); return r.chs && !giaSo(r.gia_sale); });
    if (thieu.length) { baoToast(`${thieu.length} mã bật Cửa hàng sale nhưng chưa có giá sale`); return; }
    const goi = Object.entries(sua).map(([bc, s]) => {
      const o = { ma: bc };
      if ('ch' in s) o.ch = s.ch;
      if ('pv' in s || 'ch' in s) { const r = hieu(tatCa.find((x) => x.bc === bc)); if (r.ch === 'thu_hoi') o.pv = r.pv || 'CH_DB'; }
      if ('ds' in s) o.ds = s.ds;
      if ('chs' in s) o.chs = s.chs;
      if ('gia_sale' in s && giaSo(s.gia_sale)) o.gia_sale = String(giaSo(s.gia_sale));
      return o;
    });
    setLuu(true);
    const { data, error } = await sb.rpc('fn_pn_luu', { p_token: user.token, p_ds: goi, p_thu: false });
    setLuu(false);
    if (error) { baoToast('Chưa lưu được: ' + error.message); return; }
    apDong(data?.dong || []);
    setSua({}); setChon(new Set());
    baoToast(`Đã lưu ${fmt(data?.so_doi || 0)} mã${data?.khong?.length ? ` · ${data.khong.length} mã chưa nhận` : ''}`);
  };
  const apDong = (moi) => {
    if (!moi.length) return;
    const m = new Map(moi.map((r) => [r.bc, r]));
    const han = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
    setDs((cu) => {
      const co = new Set((cu || []).map((r) => r.bc));
      const capNhat = (cu || []).map((r) => (m.has(r.bc) ? { ...m.get(r.bc), moi: r.moi } : r));
      moi.forEach((r) => { if (!co.has(r.bc)) capNhat.push({ ...r, moi: r.ngay_tao && r.ngay_tao >= han }); });
      return capNhat;
    });
    setTimThem((cu) => (cu ? cu.map((r) => m.get(r.bc) || r) : cu));
  };

  // ----- tìm trong cả danh mục -----
  const timDanhMuc = async () => {
    if (t.length < 3) { baoToast('Gõ ít nhất 3 ký tự để tìm trong cả danh mục'); return; }
    const { data, error } = await sb.rpc('fn_pn_tim', { p_token: user.token, p_q: q.trim() });
    if (error) { baoToast('Chưa tìm được: ' + error.message); return; }
    setTimThem(data || []);
    if (!(data || []).length) baoToast('Không có mã nào trong danh mục khớp "' + q.trim() + '"');
  };

  // ----- dán từ Excel -----
  const dongDan = useMemo(() => dan.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => {
    const p = l.split(/\t|;|,(?=\s*\d)|\s{2,}|\s+(?=\d[\d.,\s]*$)/).map((x) => x.trim()).filter(Boolean);
    return { ma: p[0], gia_sale: p[1] || '', gia_goc: p[2] || '' };
  }).filter((x) => x.ma && !/^(barcode|mã|ma|sku|mã vạch)$/i.test(x.ma)), [dan]);
  const goiDan = () => dongDan.map((x) => {
    const o = { ma: x.ma };
    if (dCh) { o.ch = dCh; if (dCh === 'thu_hoi') o.pv = dPv; }
    if (dDs) o.ds = dDs;
    if (dChs) o.chs = dChs === 'co';
    if (giaSo(x.gia_sale)) o.gia_sale = String(giaSo(x.gia_sale));
    if (giaSo(x.gia_goc)) o.gia_goc = String(giaSo(x.gia_goc));
    return o;
  });
  const chayDan = async (thu) => {
    if (!dongDan.length) return;
    if (!dCh && !dDs && !dChs && !dongDan.some((x) => giaSo(x.gia_sale))) { baoToast('Chọn ít nhất 1 nhóm cần đổi (hoặc dán kèm giá sale)'); return; }
    setLuu(true);
    const { data, error } = await sb.rpc('fn_pn_luu', { p_token: user.token, p_ds: goiDan(), p_thu: thu });
    setLuu(false);
    if (error) { baoToast((thu ? 'Chưa kiểm tra được: ' : 'Chưa lưu được: ') + error.message); return; }
    setKq(data);
    if (!thu) {
      apDong(data?.dong || []);
      baoToast(`Đã lưu ${fmt(data?.so_doi || 0)} mã${data?.khong?.length ? ` · ${data.khong.length} dòng chưa nhận` : ''}`);
      if (!data?.khong?.length) setDan('');
    }
  };
  const moTa = (o) => [
    `Cửa hàng: ${TEN_CH[o.ch]}${o.ch === 'thu_hoi' && o.pv ? ` (${TEN_PV[o.pv]})` : ''}`,
    `Đội sale: ${o.ds === 'thu_hoi' ? 'Thu hồi' : 'Được chia'}`,
    `Cửa hàng sale: ${o.chs ? `Có · ${fmt(o.gia_sale)}` : 'Không'}`,
  ];

  const tickTatCa = () => setChon((c) => (hien.every((r) => c.has(r.bc)) ? new Set() : new Set(hien.map((r) => r.bc))));
  const tick = (bc) => setChon((c) => { const n = new Set(c); if (n.has(bc)) n.delete(bc); else n.add(bc); return n; });

  return (
    <div className="pnh">
      <div className="cmdbar dh-cmd">
        <div className="dh-cmd-chu">
          <h1>Phân nhóm hàng</h1>
          <div className="sub">Mỗi mã chọn được chia cho nhóm nào: Cửa hàng · Đội sale · Cửa hàng sale. Lưu ở đây là áp dụng ngay cho Đề nghị hàng, Chia hàng mới, Chia hàng đội sale và Chia hàng cửa hàng sale.</div>
        </div>
        <div className="dh-cmd-nut">
          <button className="dh-nut-trang" onClick={nap} disabled={dang}><IcRefresh /> {dang ? 'Đang tải…' : 'Tải lại'}</button>
        </div>
      </div>

      <div className="nhom-tabs">
        <button className={'nhom-tab' + (the === 'pn' ? ' on' : '')} onClick={() => setThe('pn')}>Phân nhóm {ds && <b>{fmt(ds.length)}</b>}</button>
        <button className={'nhom-tab' + (the === 'moi' ? ' on' : '')} onClick={() => setThe('moi')}>Báo cáo mã mới</button>
        <button className={'nhom-tab' + (the === 'nk' ? ' on' : '')} onClick={() => setThe('nk')}>Nhật ký</button>
      </div>

      {the === 'moi' && <BaoCaoMaMoi />}
      {the === 'nk' && <NhatKy user={user} />}

      {the === 'pn' && (<>
        {loi && <div className="odn-bao do">Không tải được: {loi}</div>}

        <div className="the-hang pnh-the">
          {LOC.map(([k, ten, phu]) => (
            <button key={k || 'tat'} className={'the-g' + (loc === k ? ' on' : '')} onClick={() => { setLoc(k); setTimThem(null); }}>
              <span className="the-g-n">{ds ? fmt(dem[k]) : '…'}</span>
              <span className="the-g-t">{ten}<small>{k === 'chs' && ds ? `${fmt(dem.chs_ton)} mã còn tồn kho sale` : phu}</small></span>
            </button>))}
        </div>

        <section className="card pnh-dan">
          <div className="pnh-dan-dau">
            <b>Thêm / sửa hàng loạt</b>
            <span>Dán từ Excel — mỗi dòng: mã vạch, SKU, mã hoặc <b>mẫu</b> (vd XH001-127 = mọi màu / size) · giá sale · giá gốc (không bắt buộc)</span>
          </div>
          <div className="pnh-dan-than">
            <textarea className="pnh-dan-o" value={dan} onChange={(e) => { setDan(e.target.value); setKq(null); }}
              placeholder={'2240000239620\t570000\nXH001-127\t570000\t950000\nNS008ATG-XM156-XL'} />
            <div className="pnh-dan-chon">
              <label className="lbl">Cửa hàng</label>
              <Sel value={dCh} onChange={(v) => { setDCh(v); setKq(null); }} options={[{ value: '', label: 'Giữ nguyên' }, ...CH.map(([k]) => ({ value: k, label: TEN_CH[k] }))]} />
              {dCh === 'thu_hoi' && <Chon nho mau="do-nhat" ds={PV} gt={dPv} onDoi={(v) => { setDPv(v); setKq(null); }} />}
              <label className="lbl">Đội sale</label>
              <Sel value={dDs} onChange={(v) => { setDDs(v); setKq(null); }} options={[{ value: '', label: 'Giữ nguyên' }, ...DS.map(([k, ten]) => ({ value: k, label: ten }))]} />
              <label className="lbl">Cửa hàng sale</label>
              <Sel value={dChs} onChange={(v) => { setDChs(v); setKq(null); }} options={[{ value: '', label: 'Giữ nguyên' }, { value: 'co', label: 'Có (lấy giá sale ở cột 2)' }, { value: 'khong', label: 'Không' }]} />
              <div className="pnh-dan-nut">
                <button className="btn btn-ghost" disabled={!dongDan.length || luu} onClick={() => chayDan(true)}>Kiểm tra {dongDan.length ? fmt(dongDan.length) + ' dòng' : ''}</button>
                <button className="btn btn-ai" disabled={!dongDan.length || luu} onClick={() => chayDan(false)}>{luu ? 'Đang lưu…' : 'Lưu'}</button>
              </div>
            </div>
          </div>
          {kq && (
            <div className={'pnh-kq' + (kq.thu ? '' : ' xong')}>
              <div className="pnh-kq-dau">
                <b>{kq.thu ? 'Kết quả kiểm tra (chưa lưu)' : 'Đã lưu'}</b>
                <span><em className="xanh">{fmt(kq.so_doi)}</em> mã thay đổi · <em>{fmt(kq.giu)}</em> mã giữ nguyên{kq.khong?.length ? <> · <em className="do">{fmt(kq.khong.length)}</em> dòng chưa nhận</> : null}</span>
              </div>
              {kq.khong?.length > 0 && <div className="pnh-kq-loi">{kq.khong.slice(0, 40).map((x, i) => <span key={i}><b>{x.ma}</b> {x.ly_do}</span>)}{kq.khong.length > 40 && <span>…</span>}</div>}
              {kq.doi?.length > 0 && (
                <div className="pnh-kq-ds">
                  {kq.doi.slice(0, 60).map((x) => {
                    const a = moTa(x.truoc), b = moTa(x.sau);
                    return (<div key={x.bc}><b>{x.mtc}</b>{b.map((s, i) => (s !== a[i] ? <span key={i}><s>{a[i].split(': ')[1]}</s> → {s}</span> : null))}</div>);
                  })}
                  {kq.doi.length > 60 && <div className="pnh-mo">… và {fmt(kq.doi.length - 60)} mã khác</div>}
                </div>)}
            </div>)}
        </section>

        <div className="toolbar pnh-cong">
          <label className="pnh-tim">
            <IcSearch />
            <input value={q} onChange={(e) => { setQ(e.target.value); setTimThem(null); }} onKeyDown={(e) => { if (e.key === 'Enter') timDanhMuc(); }}
              placeholder="Tìm mã, mẫu, mã vạch, SKU — Enter để tìm trong cả danh mục" aria-label="Tìm mã" />
            {q && <button type="button" onClick={() => { setQ(''); setTimThem(null); }} aria-label="Xóa nội dung tìm">×</button>}
          </label>
          <Sel value={ng} onChange={setNg} options={[{ value: '', label: 'Tất cả ngành' }, ...Object.entries(NGANH).map(([k, v]) => ({ value: k, label: v }))]} />
          {t.length >= 3 && <button className="btn-mini" onClick={timDanhMuc}>Tìm trong cả danh mục</button>}
          <span className="pnh-dem">{ds ? <><b>{fmt(dong.length)}</b> mã{timThem?.length ? ` · ${fmt(timThem.length)} mã tìm thêm` : ''}</> : 'Đang tải…'}</span>
        </div>

        {chon.size > 0 && (
          <div className="pnh-loat">
            <b>Đã chọn {fmt(chon.size)} mã</b>
            <span className="pnh-loat-o"><em>Cửa hàng</em><Chon nho ds={CH} gt={null} onDoi={(v) => doi([...chon], { ch: v })} /></span>
            <span className="pnh-loat-o"><em>Đội sale</em><Chon nho ds={DS} gt={null} onDoi={(v) => doi([...chon], { ds: v })} /></span>
            <span className="pnh-loat-o"><em>Cửa hàng sale</em><Chon nho ds={CHS} gt={null} onDoi={(v) => doi([...chon], { chs: v })} /></span>
            <button className="btn-mini" onClick={() => setChon(new Set())}>Bỏ chọn</button>
          </div>)}

        <div className="pnh-bang-o">
          <table className="pnh-bang">
            <colgroup><col className="c-tick" /><col className="c-anh" /><col className="c-ma" /><col className="c-ng" /><col className="c-kho" /><col className="c-kho" />
              <col className="c-ch" /><col className="c-ds" /><col className="c-chs" /><col className="c-gia" /></colgroup>
            <thead><tr>
              <th className="g"><input type="checkbox" aria-label="Chọn tất cả dòng đang hiện" checked={hien.length > 0 && hien.every((r) => chon.has(r.bc))} onChange={tickTatCa} /></th>
              <th className="g">Ảnh</th>
              <Th k="mtc" cls="trai">Mã</Th>
              <Th k="ng">Ngành</Th>
              <Th k="kc" title="Tồn kho chính theo ngành: TP05006 bảo hiểm · TP05002 nón vải · PK05001 phụ kiện">Kho chính</Th>
              <Th k="ks" title="Tồn kho sale: SA05001 bảo hiểm · SA05002 nón vải · PK05001 phụ kiện — Chia hàng cửa hàng sale lấy hàng từ kho này">Kho sale</Th>
              <Th k="ch" title="Đề nghị hàng, Chia hàng mới cho cửa hàng thường">Cửa hàng</Th>
              <Th k="ds" title="Chia hàng đội sale">Đội sale</Th>
              <Th k="chs" title="Chia hàng cửa hàng sale">Cửa hàng sale</Th>
              <Th k="gia" cls="phai">Giá sale</Th>
            </tr></thead>
            <tbody>
              {!ds && !loi && <tr><td colSpan={10} className="pnh-trong">Đang tải…</td></tr>}
              {ds && !dong.length && <tr><td colSpan={10} className="pnh-trong">Không có mã nào khớp. {t.length >= 3 && <button className="btn-mini" onClick={timDanhMuc}>Tìm "{q.trim()}" trong cả danh mục</button>}</td></tr>}
              {hien.map((r0) => {
                const r = hieu(r0); const doiR = daDoi(r0); const s = sua[r0.bc] || {};
                const tuoi = soNgayTu(r.ngay_tao);
                return (
                  <tr key={r.bc} className={(doiR ? 'doi ' : '') + (chon.has(r.bc) ? 'chon ' : '') + (r0.tim ? 'tim' : '')}>
                    <td className="g"><input type="checkbox" aria-label={'Chọn ' + r.mtc} checked={chon.has(r.bc)} onChange={() => tick(r.bc)} /></td>
                    <td className="g"><AnhSp url={hinh(r.hinh)} ma={r.mtc} ten={r.n3} co={34} /></td>
                    <td className="trai pnh-ma">
                      <b>{r.mtc}</b>
                      <small>{r.bc}{r.ngay_tao ? ` · tạo ${ngayVN(r.ngay_tao).slice(0, 5)}${tuoi != null && tuoi <= 30 ? ` (${tuoi} ngày)` : ''}` : ''}</small>
                      {r0.tim && <em className="pnh-nhan">tìm thêm</em>}{r.moi && !r0.tim && <em className="pnh-nhan moi">mã mới</em>}
                      {r.dm === false && <em className="pnh-nhan ngoai" title="Mã có trong chiến dịch sale nhưng không có trong danh mục sản phẩm — chỉ gỡ khỏi Cửa hàng sale hoặc đổi giá sale được">ngoài danh mục</em>}
                    </td>
                    <td className="g pnh-ng">{NGANH[r.ng] || '—'}</td>
                    <td className="g so">{r.ton_kc ? fmt(r.ton_kc) : <span className="pnh-mo">0</span>}<small>{r.kc}</small></td>
                    <td className="g so">{r.ton_ks ? fmt(r.ton_ks) : <span className="pnh-mo">0</span>}<small>{r.ks}</small></td>
                    {r.dm === false ? (<>
                      <td className="g"><span className="pnh-mo" title="Mã không có trong danh mục sản phẩm">—</span></td>
                      <td className="g"><span className="pnh-mo" title="Mã không có trong danh mục sản phẩm">—</span></td>
                    </>) : (<>
                      <td className={'g' + ('ch' in s || 'pv' in s ? ' o-doi' : '')}>
                        <Chon ds={CH} gt={r.ch} onDoi={(v) => doi([r.bc], { ch: v })} />
                        {r.ch === 'thu_hoi' && <Chon nho mau="do-nhat" ds={PV} gt={r.pv || 'CH_DB'} onDoi={(v) => doi([r.bc], { ch: 'thu_hoi', pv: v })} />}
                      </td>
                      <td className={'g' + ('ds' in s ? ' o-doi' : '')}><Chon ds={DS} gt={r.ds} onDoi={(v) => doi([r.bc], { ds: v })} /></td>
                    </>)}
                    <td className={'g' + ('chs' in s ? ' o-doi' : '')}><Chon ds={CHS} gt={!!r.chs} onDoi={(v) => doi([r.bc], { chs: v })} /></td>
                    <td className={'phai' + ('gia_sale' in s ? ' o-doi' : '')}>
                      {r.chs ? (<>
                        <input className={'pnh-gia' + (!giaSo(r.gia_sale) ? ' thieu' : '')} inputMode="numeric" value={giaSo(r.gia_sale) ? fmt(giaSo(r.gia_sale)) : ''}
                          placeholder="Giá sale" onChange={(e) => doi([r.bc], { gia_sale: e.target.value.replace(/[^\d]/g, '') })} aria-label={'Giá sale ' + r.mtc} />
                        <small>{r.gia_goc ? `gốc ${fmt(r.gia_goc)}` : r.gia_ny ? `niêm yết ${fmt(r.gia_ny)}` : ''}</small>
                      </>) : <span className="pnh-mo">—</span>}
                    </td>
                  </tr>);
              })}
            </tbody>
          </table>
        </div>
        {chan}
        <p className="pnh-ghi">
          <b>Cửa hàng</b>: Tự động = Đề nghị hàng / Chia hàng mới chia bình thường · Chia tay = không đề nghị tự động, Điều phối chia trực tiếp · Thu hồi = không chia, đề nghị rút về (phạm vi: CH + DB, chỉ cửa hàng CH, chỉ cửa hàng DB).
          {' '}<b>Đội sale</b>: Thu hồi = AI không đề nghị chia cho đội, thùng đóng sẵn có mã này sẽ rút mã ra.
          {' '}<b>Cửa hàng sale</b>: Có = mã thuộc chiến dịch sale, Chia hàng cửa hàng sale lấy từ kho sale; cửa hàng sale được xin mã này dù đang thu hồi ở cửa hàng thường.
        </p>

        {soDoi > 0 && (
          <div className="pnh-luu">
            <span><b>{fmt(soDoi)}</b> mã thay đổi chưa lưu</span>
            <button className="btn btn-ghost" disabled={luu} onClick={() => setSua({})}>Hủy thay đổi</button>
            <button className="btn btn-ai" disabled={luu} onClick={luuDoi}>{luu ? 'Đang lưu…' : 'Lưu thay đổi'}</button>
          </div>)}
      </>)}
    </div>);
}

// ----- Nhật ký: ai đổi gì, lúc nào (gộp nhóm Cửa hàng / Đội sale + Cửa hàng sale) -----
const TEN_HD = {
  CH_TU_DONG: 'Cửa hàng → Tự động', CH_CHIA_TAY: 'Cửa hàng → Điều phối chia tay', CH_THU_HOI: 'Cửa hàng → Thu hồi',
  DS_DUOC: 'Đội sale → Được chia', DS_THU_HOI: 'Đội sale → Thu hồi',
  GO_HAN_CHE: 'Gỡ hạn chế (màn cũ)', DOI_SALE_BAT: 'Đội sale → Thu hồi (màn cũ)', DOI_SALE_TAT: 'Đội sale → Được chia (màn cũ)',
};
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
              <td className="trai"><span className={'pnh-nk-nhom ' + (x.nguon === 'ch' ? (String(x.hd).startsWith('DS') || String(x.hd).startsWith('DOI') ? 'ds' : 'ch') : 'chs')}>
                {x.nguon === 'ch' ? (String(x.hd).startsWith('DS') || String(x.hd).startsWith('DOI') ? 'Đội sale' : 'Cửa hàng') : 'Cửa hàng sale'}</span>{noiDung(x)}</td>
            </tr>))}
        </tbody>
      </table>
    </div>
    {chan}
  </>);
}
