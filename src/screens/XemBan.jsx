// =====================================================================================================
// NEW - 3.177 THEO DÕI HÀNG BÁN bản 2 — giao diện quản trị đặc biệt (tài khoản XEM_BAN · Trần Anh Sơn)
//   Chỉ xem. Không menu trái, không phân hệ khác. Máy chủ kiểm phiên + quyền nhóm kênh ở mọi lần gọi (SQL 315, 316).
//   Không bao giờ tự đăng xuất: lỗi phiên chỉ hiện thông báo; đăng xuất duy nhất qua menu ⋯ có xác nhận.
//   5 mục: Tổng quan · Vừa bán (mỗi sản phẩm bán ra = 1 hình, đúng thứ tự) · Sản phẩm · Kênh · Khu vực.
//   NEW - 3.198.0 TRỢ LÝ KHU VỰC (SQL 336): chức danh "Trợ lý - <Khu vực>" chỉ thấy cửa hàng + đội sale khu vực mình (máy chủ lọc);
//     giao diện trợ lý: thanh trượt cỡ hình; thẻ Vừa bán = tên cửa hàng / đội + giờ ở trên · hình rõ ở giữa · mã ở dưới, KHÔNG lớp nền đen.
//   Nguyên tắc bản 2: số liệu hiện sẵn trên màn (không phải bấm vào mới thấy); thanh trên cùng cao cố định —
//   không co giãn khi cuộn; chọn kênh ngay trên thanh (không mở bảng che màn hình); điện thoại có thanh mục ở đáy.
// =====================================================================================================
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { sb } from '../lib/supabase.js';
import { DateBox, Sel, isoVN } from '../lib/ui.jsx';
import CuaHang from './XemBanCuaHang.jsx';   // NEW - 3.203.0: mục Cửa hàng (doanh thu + sức bán từng cửa hàng)

const CFG = 'xb_cfg_v2';
const KY = [['hn', 'Hôm nay'], ['hq', 'Hôm qua'], ['7', '7 ngày'], ['30', '30 ngày'], ['tn', 'Tuần này'], ['th', 'Tháng này'], ['60', '60 ngày'], ['90', '90 ngày'], ['tc', 'Chọn ngày']];
const KY_TEN = Object.fromEntries(KY);
const NG = [['BH', 'Nón bảo hiểm'], ['NV', 'Nón vải'], ['PK', 'Phụ kiện']];
const NG_TEN = Object.fromEntries(NG);
// 3.204.0: đổi tên theo anh Hân — mục 'ch' hiện là "Báo cáo DT", mục 'kenh' hiện là "Cửa hàng" (mã mục giữ nguyên)
const TAB = [['tq', 'Tổng quan'], ['ban', 'Vừa bán'], ['ch', 'Báo cáo DT'], ['sp', 'Sản phẩm'], ['kenh', 'Cửa hàng'], ['kv', 'Khu vực']];
const SX_SP = [
  { value: 'nhieu', label: 'Bán nhiều nhất' }, { value: 'tang', label: 'Tăng mạnh nhất' }, { value: 'giam', label: 'Giảm mạnh nhất' },
  { value: 'it', label: 'Bán ít nhất' }, { value: 'gan', label: 'Vừa bán gần nhất' }, { value: 'ma', label: 'Theo mã' }, { value: 'nhom', label: 'Theo nhóm sản phẩm' }];
const MAT = [['nho', 'Nhỏ'], ['vua', 'Vừa'], ['lon', 'Lớn']];
// NEW - 3.198.0: thanh trượt cỡ hình (trợ lý) — kéo 80 → 360 px, nhớ trên máy
function CoHinh({ co, doi }) {
  return (
    <label className="xb-co" title="Kéo để phóng to / thu nhỏ hình">
      <span>Cỡ hình</span>
      <button type="button" onClick={() => doi({ co: Math.max(80, co - 20) })} aria-label="Thu nhỏ hình">−</button>
      <input type="range" min="80" max="360" step="10" value={co} onChange={(e) => doi({ co: Number(e.target.value) })} aria-label="Cỡ hình" />
      <button type="button" onClick={() => doi({ co: Math.min(360, co + 20) })} aria-label="Phóng to hình">+</button>
      <b>{co}</b>
    </label>);
}
// Họ kênh (chọn nhanh trên thanh) → các nhóm kênh của máy chủ. Màu luôn đi kèm chữ.
const HO = [
  { k: 'tt', ten: 'TikTok', mau: '#14213A', nhom: ['tt:KENH', 'tt:CH', 'tt:DOISALE', 'tt:KOL', 'tt:KHAC'] },
  { k: 'ds', ten: 'Đội sale', mau: '#1BAF7A', nhom: ['ds'] },
  { k: 'sp', ten: 'Shopee', mau: '#E8743B', nhom: ['nh:42'] },
  { k: 'web', ten: 'Website', mau: '#2A78D6', nhom: ['nh:10'] },
  { k: 'lz', ten: 'Lazada', mau: '#CBA45A', nhom: ['nh:41'] },
  { k: 'fp', ten: 'Fanpage · Zalo', mau: '#E87BA4', nhom: ['nh:web'] },
  { k: 'ch', ten: 'Cửa hàng', mau: '#7A6A55', nhom: ['ch'] }];
const HO_CUA = {};
HO.forEach((h) => h.nhom.forEach((g) => { HO_CUA[g] = h; }));
const TEN_NHOM = { 'tt:KENH': 'Kênh công ty', 'tt:CH': 'Cửa hàng', 'tt:DOISALE': 'Đội sale', 'tt:KOL': 'Nhà sáng tạo ngoài', 'tt:KHAC': 'ID khác',
  ds: 'Đội sale bán trực tiếp', 'nh:42': 'Shopee', 'nh:10': 'Website', 'nh:41': 'Lazada', 'nh:web': 'Fanpage · Zalo · Tổng đài', ch: 'Cửa hàng bán tại quầy' };
const TEN_CON = { tt: 'tài khoản', ds: 'đội', fp: 'kênh', ch: 'cửa hàng' };
// Miền (gộp 34 tỉnh thành) — quy ước địa lý để xem nhanh; số theo tỉnh mới là số gốc
const MIEN_DS = ['TP. Hồ Chí Minh', 'Đông Nam Bộ', 'Tây Nam Bộ', 'Trung – Tây Nguyên', 'Bắc Trung Bộ', 'Miền Bắc'];
const MIEN = { 'TP. Hồ Chí Minh': 'TP. Hồ Chí Minh', 'Đồng Nai': 'Đông Nam Bộ', 'Tây Ninh': 'Đông Nam Bộ',
  'Cần Thơ': 'Tây Nam Bộ', 'Vĩnh Long': 'Tây Nam Bộ', 'Đồng Tháp': 'Tây Nam Bộ', 'Cà Mau': 'Tây Nam Bộ', 'An Giang': 'Tây Nam Bộ',
  'Huế': 'Trung – Tây Nguyên', 'Đà Nẵng': 'Trung – Tây Nguyên', 'Quảng Ngãi': 'Trung – Tây Nguyên', 'Gia Lai': 'Trung – Tây Nguyên',
  'Khánh Hòa': 'Trung – Tây Nguyên', 'Lâm Đồng': 'Trung – Tây Nguyên', 'Đắk Lắk': 'Trung – Tây Nguyên', 'Quảng Trị': 'Trung – Tây Nguyên',
  'Thanh Hóa': 'Bắc Trung Bộ', 'Nghệ An': 'Bắc Trung Bộ', 'Hà Tĩnh': 'Bắc Trung Bộ' };
const mienCua = (kv) => (!kv || kv === 'Khác' ? '' : MIEN[kv] || 'Miền Bắc');
const THU = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
const THU_NGAN = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

const fmt = (n) => Number(n || 0).toLocaleString('vi-VN');
const fmt1 = (n) => Number(n || 0).toLocaleString('vi-VN', { maximumFractionDigits: 1 });
const docCfg = () => { try { return JSON.parse(localStorage.getItem(CFG)) || {}; } catch { return {}; } };
const ghiCfg = (c) => { try { localStorage.setItem(CFG, JSON.stringify(c)); } catch { /* trình duyệt chặn lưu — bỏ qua */ } };
const dGio = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit' });
const dNgay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' });
const gio = (ms) => { try { return dGio.format(ms); } catch { return ''; } };
const ngayCua = (ms) => { try { return dNgay.format(ms); } catch { return ''; } };
const themNgay = (iso, n) => { const d = new Date(iso + 'T00:00:00'); d.setDate(d.getDate() + n); return isoVN(d); };
const ddmm = (iso) => (iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) : '');
const thuCua = (iso) => new Date(iso + 'T00:00:00').getDay();
const nhanNgay = (iso) => `${THU[thuCua(iso)]}, ${ddmm(iso)}`;
const nhanKy = (k, buoc) => buoc === 'thang' ? 'Tháng ' + k.slice(5, 7) + '/' + k.slice(0, 4)
  : buoc === 'tuan' ? 'Tuần ' + ddmm(k) + ' – ' + ddmm(themNgay(k, 6)) : nhanNgay(k);
const boNS = (ma) => String(ma || '').replace(/^NS\d{3}/i, '');
const nhomCua = (k) => String(k).split('|')[0];

function khoang(c) {
  const t = isoVN();
  switch (c.ky) {
    case 'hq': return [themNgay(t, -1), themNgay(t, -1)];
    case 'tn': { const lui = (thuCua(t) + 6) % 7; return [themNgay(t, -lui), t]; }
    case 'th': return [t.slice(0, 8) + '01', t];
    case '7': case '30': case '60': case '90': return [themNgay(t, -(Number(c.ky) - 1)), t];
    case 'tc': return [c.tu || t, c.den || t];
    default: return [t, t];
  }
}

async function goi(fn, args) {
  const { data, error } = await sb.rpc(fn, args);
  if (error) throw new Error(error.message || 'Lỗi máy chủ');
  return data;
}

// ---------- chọn kênh (thuần) ----------
const hoBat = (kenh, ho) => kenh.some((k) => ho.nhom.includes(nhomCua(k)));
const gonKenh = (kenh, cap) => {       // đã chọn đủ mọi nhóm được cấp → coi như "Tất cả kênh"
  const du = kenh.filter((k) => !k.includes('|'));
  return cap.length && cap.every((g) => du.includes(g)) ? [] : kenh;
};
function doiHo(kenh, ho, cap) {
  const cuaHo = ho.nhom.filter((g) => cap.includes(g));
  if (kenh.length === 0) return gonKenh(cuaHo, cap);
  if (hoBat(kenh, ho)) return kenh.filter((k) => !ho.nhom.includes(nhomCua(k)));
  return gonKenh([...kenh, ...cuaHo], cap);
}

// ---------- tải dữ liệu theo khoá lọc: đổi lọc → xoá số cũ; đến nhịp làm mới → thay êm ----------
function useTai(bat, fn, args, khoa, nhip, xong, loi) {
  const [d, setD] = useState(null);
  const lan = useRef(0);
  useEffect(() => {
    if (!bat) return;
    const id = ++lan.current;
    goi(fn, args).then((x) => { if (id === lan.current) { if (xong) xong(x); setD({ khoa, x }); } },
      (e) => { if (id === lan.current && loi) loi(e); });
  }, [bat, khoa, nhip]);   // eslint-disable-line react-hooks/exhaustive-deps
  return bat && d && d.khoa === khoa ? d.x : null;
}

// ---------- Hình sản phẩm: tải chậm, lỗi / chưa có hình → ô chữ mã ----------
function Anh({ url, ma }) {
  const [loi, setLoi] = useState(false);
  if (!url || loi) return <span className="xb-khong-anh"><b>{ma}</b></span>;
  return <img src={url} alt={ma} loading="lazy" decoding="async" onError={() => setLoi(true)} />;
}

// ---------- Tăng / giảm so với kỳ trước (mũi tên + chữ, không chỉ dựa vào màu) ----------
// NEW - 3.177: kỳ trước rơi vào lúc chưa có dữ liệu (máy chủ trả tu0 > den0) → không so, tránh "tăng 3.000%" sai
const CoKyTruoc = createContext(true);
function Doi({ sl, sl0 }) {
  const coKy = useContext(CoKyTruoc);
  if (!coKy) return null;
  const a = Number(sl || 0); const b = Number(sl0 || 0);
  if (b <= 0 && a <= 0) return null;
  if (b <= 0) return <span className="xb-doi moi">mới</span>;
  const p = Math.round(((a - b) / b) * 100);
  if (p === 0) return <span className="xb-doi bang">= kỳ trước</span>;
  return <span className={'xb-doi ' + (p > 0 ? 'len' : 'xuong')} title={`Kỳ trước: ${fmt(b)}`}>{p > 0 ? '▲' : '▼'} {fmt(Math.abs(p))}%</span>;
}

// ---------- Biểu đồ cột: số trên đầu cột, bấm cột để chọn ----------
function BieuDoCot({ ds, nhan, nhanDai, chon, onChon, cao = 150, tieuDe }) {
  const max = Math.max(1, ...ds.map((x) => Number(x[1]) || 0));
  const it = ds.length <= 16;
  const buoc = ds.length <= 16 ? 1 : Math.ceil(ds.length / 8);
  return (
    <div className={'xb-bd' + (it ? ' it' : '')} role="img" aria-label={tieuDe}>
      <div className="xb-bd-cot" style={{ height: cao }}>
        {ds.map(([k, v], i) => {
          const c = chon === k;
          return (
            <button key={k} className={'xb-bd-o' + (c ? ' chon' : '') + (onChon ? '' : ' tinh')} onClick={onChon ? () => onChon(k) : undefined}
              title={`${nhanDai ? nhanDai(k) : nhan(k)}: ${fmt(v)}`} aria-label={`${nhanDai ? nhanDai(k) : nhan(k)}: ${fmt(v)}`}>
              {(it || c) && <em>{fmt(v)}</em>}
              <i style={{ height: Math.max(2, Math.round((Math.max(0, v) / max) * (cao - 40))) }} />
              <span>{it || c || i % buoc === 0 ? nhan(k) : ''}</span>
            </button>);
        })}
      </div>
    </div>);
}

// ---------- Danh sách thanh ngang: tên · thanh · số · tăng giảm ----------
function DsThanh({ ds, max, onBam }) {
  const m = max || Math.max(1, ...ds.map((x) => x.sl));
  return (
    <ul className="xb-thanh">
      {ds.map((x) => {
        const C = onBam ? 'button' : 'div';
        return (
          <li key={x.k} className={x.con ? 'con' : ''}>
            <C className={'xb-thanh-o' + (x.sl0 === undefined && x.pt === undefined ? ' gon' : '')} onClick={onBam ? () => onBam(x) : undefined}>
              <span className="ten">{x.mau && <i style={{ background: x.mau }} />}<span><b>{x.ten}</b>{x.phu && <small>{x.phu}</small>}</span></span>
              <span className="vach"><u style={{ width: `${(Math.max(0, x.sl) / m) * 100}%`, background: x.mau || 'var(--teal)' }} /></span>
              <strong>{fmt(x.sl)}</strong>
              <span className="d">{x.sl0 !== undefined ? <Doi sl={x.sl} sl0={x.sl0} /> : x.pt !== undefined ? <small>{x.pt}%</small> : null}</span>
            </C>
          </li>);
      })}
    </ul>);
}

// ---------- Xem hình toàn màn hình (bấm để phóng to tại điểm bấm) ----------
function PhongTo({ url, ma, ten, onDong }) {
  const [to, setTo] = useState(null);
  useEffect(() => {
    const h = (e) => { if (e.key === 'Escape') onDong(); };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  }, [onDong]);
  return createPortal(
    <div className="xb-pt" onClick={onDong} role="dialog" aria-label={'Hình ' + ma}>
      <button className="xb-pt-dong" aria-label="Đóng" onClick={onDong}>×</button>
      <img src={url} alt={ma} className={to ? 'to' : ''} style={to ? { transformOrigin: `${to.x}% ${to.y}%` } : undefined}
        onClick={(e) => {
          e.stopPropagation();
          if (to) { setTo(null); return; }
          const r = e.currentTarget.getBoundingClientRect();
          setTo({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
        }} />
      <div className="xb-pt-chu"><b>{ma}</b>{ten ? <span>{ten}</span> : null}<small>Bấm vào hình để phóng to · bấm nền để đóng</small></div>
    </div>, document.body);
}

// ---------- Tỷ trọng theo họ kênh của 1 sản phẩm ----------
function tyTrongHo(o) {
  const m = {};
  Object.entries(o || {}).forEach(([g, s]) => { const h = HO_CUA[g]; if (h && s > 0) m[h.k] = (m[h.k] || 0) + s; });
  const t = Object.values(m).reduce((a, b) => a + b, 0) || 1;
  return HO.filter((h) => m[h.k]).map((h) => ({ ...h, sl: m[h.k], pt: Math.round((m[h.k] / t) * 100) })).sort((a, b) => b.sl - a.sl);
}

// ---------- Thẻ sản phẩm đầy đủ: hình · mã · số bán · tăng giảm · xu hướng · kênh · khu vực ----------
function TheSp({ x, spm, nb, hang, onMo }) {
  const [mm, sl, , sl0, chuoi, theoNhom, kvTop, kvSl] = x;
  const m = spm[mm] || [];
  const ho = tyTrongHo(theoNhom);
  const cot = nb >= 3 ? Array.from({ length: nb }, (_, i) => Math.max(0, Number(chuoi?.[i]) || 0)) : null;
  const mx = cot ? Math.max(1, ...cot) : 1;
  return (
    <button className="xb-sp" onClick={() => onMo(mm)} aria-label={`${mm}: ${fmt(sl)} sản phẩm`}>
      <span className="anh"><Anh url={m[0]} ma={mm} />{hang ? <em>{hang}</em> : null}</span>
      <span className="sp-tt">
        <span className="d1"><b>{mm}</b><strong>{fmt(sl)}</strong></span>
        <span className="d2"><small>{m[2] || NG_TEN[m[1]] || ''}</small><Doi sl={sl} sl0={sl0} /></span>
        {cot && <span className="xh" aria-hidden="true">{cot.map((v, i) => <i key={i} style={{ height: `${Math.max(8, (v / mx) * 100)}%` }} className={v ? '' : 'k'} />)}</span>}
        {ho.length > 0 && <>
          <span className="tr" aria-hidden="true">{ho.map((h) => <i key={h.k} style={{ width: `${h.pt}%`, background: h.mau }} />)}</span>
          <span className="d3">{ho.slice(0, 3).map((h) => <span key={h.k}><i style={{ background: h.mau }} />{h.ten} {h.pt}%</span>)}</span>
        </>}
        {kvTop && <span className="d4">Mua nhiều nhất: <b>{kvTop}</b> ({fmt(kvSl)})</span>}
      </span>
    </button>);
}

// ---------- Dải hình sản phẩm bán chạy (kèm số) ----------
function DaiSp({ ds, spm, onMo, tonMm }) {
  if (!ds?.length) return null;
  return (
    <div className="xb-dai">
      {ds.map(([mm, sl]) => {
        const tn = tonMm ? tonMm(mm) : null;   // NEW - 3.200.0: tồn mẫu (gộp mọi size) tại cửa hàng / đội của dòng
        return (
        <button key={mm} className="xb-dai-o" onClick={() => onMo(mm)}
          aria-label={`${mm}: bán ${fmt(sl)}${tn !== null ? (tn <= 0 ? ', hết hàng' : `, còn ${fmt(tn)}`) : ''}`}
          title={tn !== null ? `Bán ${fmt(sl)} · Tồn mẫu này tại đây: ${tn <= 0 ? 'hết' : fmt(tn)}` : undefined}>
          <Anh url={spm[mm]?.[0]} ma={mm} /><em>{fmt(sl)}</em>{tn !== null && <OTon ch={tn} kv={null} nhan />}<span>{mm}</span>
        </button>); })}
    </div>);
}

// ---------- Chọn kênh con (tài khoản TikTok / đội sale): khung nhỏ ngay dưới thanh, không che hết màn ----------
function ChonCon({ ds, chon, tenLoai, onDoi, onDong }) {
  const [q, setQ] = useState('');
  const loc = q.trim().toLowerCase();
  const xem = loc ? ds.filter((x) => (x.ten + ' ' + x.c).toLowerCase().includes(loc)) : ds;
  return (<>
    <div className="xb-cc-nen" onClick={onDong} />
    <div className="xb-cc" role="dialog" aria-label={'Chọn ' + tenLoai} onClick={(e) => e.stopPropagation()}>
      <div className="xb-cc-dau">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Tìm ${tenLoai}…`} aria-label={`Tìm ${tenLoai}`} />
        <button className="xb-chip" onClick={() => onDoi([])}>Tất cả</button>
        <button className="xb-chip on" onClick={onDong}>Xong</button>
      </div>
      <ul>
        {xem.map((x) => {
          const on = chon.includes(x.khoa);
          return (
            <li key={x.khoa}><button className={on ? 'on' : ''} aria-pressed={on}
              onClick={() => onDoi(on ? chon.filter((k) => k !== x.khoa) : [...chon, x.khoa])}>
              <i /><span><b>{x.ten}</b>{x.phu && <small>{x.phu}</small>}</span><em>{fmt(x.sl)}</em></button></li>);
        })}
        {!xem.length && <li className="trong">Không tìm thấy</li>}
      </ul>
      <p>Số bên phải: lượng bán 45 ngày gần nhất</p>
    </div>
  </>);
}

// ---------- Báo cáo 1 sản phẩm (khung bên phải trên máy tính, toàn màn trên điện thoại) ----------
function ChiTiet({ token, loc, mm, sp, ghim, onGhim, onDong }) {
  const [d, setD] = useState(null);
  const [loi, setLoi] = useState('');
  const [pt, setPt] = useState(false);
  const khoa = JSON.stringify(loc) + mm;
  useEffect(() => {
    let song = true;
    setD(null); setLoi('');
    goi('fn_xb_sp', { p_token: token, p_loc: loc, p_mm: mm }).then((x) => { if (song) setD(x); }, (e) => { if (song) setLoi(e.message); });
    return () => { song = false; };
  }, [token, khoa]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const h = (e) => { if (e.key === 'Escape' && !pt) onDong(); };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  }, [onDong, pt]);
  const m = d?.spm?.[mm] || sp || [];
  const url = m[0];
  const daGhim = ghim.includes(mm);
  const kenh = (d?.kenh || []).slice(0, 12).map(([g, c, ten, s]) => ({ k: g + c, ten, phu: HO_CUA[g]?.k === 'tt' ? 'TikTok · ' + TEN_NHOM[g] : TEN_NHOM[g], sl: s, mau: HO_CUA[g]?.mau }));
  const kvTong = (d?.kv || []).reduce((s, x) => s + x[1], 0) || 1;
  const kv = (d?.kv || []).slice(0, 10).map(([k, s]) => ({ k, ten: k, phu: mienCua(k) === k ? '' : mienCua(k), sl: s, pt: Math.round((s / kvTong) * 100) }));
  const sizeTong = (d?.size || []).reduce((s, x) => s + x[1], 0) || 1;
  const size = (d?.size || []).slice(0, 12).map(([ma, s]) => ({ k: ma, ten: ma.replace(mm + '-', '') || ma, sl: s, pt: Math.round((s / sizeTong) * 100) }));
  return createPortal(
    <div className="xb-ct" onClick={onDong} role="dialog" aria-label={'Báo cáo ' + mm}>
      <div className="xb-ct-in" onClick={(e) => e.stopPropagation()}>
        <div className="xb-ct-thanh">
          <button onClick={onDong} aria-label="Quay lại">‹ Quay lại</button>
          <b>{mm}</b>
          <button className={daGhim ? 'on' : ''} onClick={() => onGhim(mm)}>{daGhim ? '✓ Đang so sánh' : '+ So sánh'}</button>
        </div>
        <div className="xb-ct-cuon">
          <div className="xb-ct-dau">
            <button className="xb-ct-anh" onClick={() => url && setPt(true)} aria-label="Xem hình lớn"><Anh url={url} ma={mm} /></button>
            <div className="xb-ct-tt">
              <h2>{mm}</h2>
              {m[3] && <p className="ten">{m[3]}</p>}
              <p className="nhom">{[NG_TEN[m[1]], m[2]].filter(Boolean).join(' · ')}</p>
              <div className="xb-ct-so">
                <div><small>Đã bán</small><b className="lon">{d ? fmt(d.tong) : '…'}</b>{d && <Doi sl={d.tong} sl0={d.tong0} />}</div>
                <div><small>Trung bình / ngày</small><b>{d ? fmt1(d.tong / d.so_ngay) : '…'}</b><em>{d ? `${ddmm(d.tu)} – ${ddmm(d.den)}` : ''}</em></div>
              </div>
              {d?.tra > 0 && <p className="nhom">Đã trừ {fmt(d.tra)} sản phẩm khách trả.</p>}
            </div>
          </div>
          {loi && <div className="xb-loi">{loi}</div>}
          {!d && !loi && <div className="xb-dang">Đang tải báo cáo…</div>}
          {d && <>
            <section className="xb-khoi">
              <h3>Bán theo ngày</h3>
              {d.ngay.length ? <BieuDoCot ds={d.ngay} nhan={(k) => ddmm(k)} nhanDai={nhanNgay} cao={120} tieuDe="Số bán theo ngày" /> : <p className="xb-mo">Chưa bán trong kỳ này</p>}
            </section>
            <section className="xb-khoi">
              <h3>Kênh nào bán</h3>
              {kenh.length ? <DsThanh ds={kenh} /> : <p className="xb-mo">Chưa có</p>}
            </section>
            <section className="xb-khoi">
              <h3>Khu vực nào mua</h3>
              {kv.length ? <DsThanh ds={kv} /> : <p className="xb-mo">Chưa có đơn online có địa chỉ</p>}
              {d.kv_khong > 0 && <p className="xb-ghi">{fmt(d.kv_khong)} sản phẩm không có tỉnh (đội sale bán trực tiếp, đơn Shopee bị sàn ẩn địa chỉ).</p>}
            </section>
            <section className="xb-khoi">
              <h3>Size bán</h3>
              <DsThanh ds={size} />
            </section>
            <section className="xb-khoi">
              <h3>Giờ bán trong ngày</h3>
              <BieuDoCot ds={Array.from({ length: 24 }, (_, h) => [h, d.gio.find((x) => x[0] === h)?.[1] || 0])} nhan={(h) => (h % 3 === 0 ? h + 'h' : '')} nhanDai={(h) => h + ' giờ'} cao={90} tieuDe="Số bán theo giờ" />
            </section>
            <section className="xb-khoi">
              <h3>Lượt bán gần nhất</h3>
              <ul className="xb-gan">
                {d.gan.map(([ms, g, , ten, ma, s, k], i) => (
                  <li key={i} className={s < 0 ? 'tra' : ''}><time>{ddmm(ngayCua(ms))} {gio(ms)}</time>
                    <span><i style={{ background: HO_CUA[g]?.mau }} />{ten}{k ? ' · ' + k : ''}</span><code>{boNS(ma).replace(mm + '-', '')}</code><b>{s < 0 ? `trả ${fmt(-s)}` : fmt(s)}</b></li>))}
              </ul>
            </section>
          </>}
        </div>
      </div>
      {pt && url && <PhongTo url={url} ma={mm} ten={m[3]} onDong={() => setPt(false)} />}
    </div>, document.body);
}

const IC = {
  tq: <path d="M4 13h6V4H4zM14 20h6V4h-6zM4 20h6v-4H4z" />,
  ban: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>,
  sp: <><rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="1.5" /><rect x="4" y="13" width="7" height="7" rx="1.5" /><rect x="13" y="13" width="7" height="7" rx="1.5" /></>,
  kenh: <><path d="M4 9.5 5.6 4.5h12.8L20 9.5" /><path d="M4 9.5h16v10.5H4z" /><path d="M9.5 20v-5h5v5" /></>,   // 3.204.0: hình cửa hàng
  kv: <><path d="M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.800 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></>,
  ch: <><path d="M4 20h16" /><path d="M7 16.5v-5M12 16.5V7M17 16.5v-8.5" /></>,   // 3.204.0: Báo cáo DT = hình biểu đồ
};
const Ic = ({ k }) => <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{IC[k]}</svg>;

// =====================================================================================================
export default function XemBan({ user, dangXuat, capNhat, onThoat, chuyenMoi }) {   // NEW - 3.242.0: chuyenMoi = mở Báo cáo doanh thu & hàng hóa
  const token = user.token;
  const [cfg, setCfg] = useState(() => ({ ky: 'hn', tu: '', den: '', kenh: [], kv: [], ng: ['BH', 'NV'], tab: 'tq', sxChuoi: 'moi', sxSp: 'nhieu',
    kieuSp: 'the', buoc: 'ngay', ssTheo: 'ngay', ssTop: 20, ghim: [], mat: 'vua', co: 160, chMa: '', ...docCfg() }));
  const doi = useCallback((p) => setCfg((c) => { const m = { ...c, ...p }; ghiCfg(m); return m; }), []);
  const [q, setQ] = useState('');
  const [qTre, setQTre] = useState('');
  const [moTim, setMoTim] = useState(false);
  useEffect(() => { const t = setTimeout(() => setQTre(q.trim()), 350); return () => clearTimeout(t); }, [q]);

  const [tu, den] = khoang(cfg);
  const loc = useMemo(() => ({ tu, den, kenh: cfg.kenh, ng: cfg.ng, kv: cfg.kv, q: qTre }), [tu, den, cfg.kenh, cfg.ng, cfg.kv, qTre]);
  const khoaLoc = JSON.stringify(loc);
  const motNgay = tu === den;

  const spmRef = useRef({});
  const [, setSpmV] = useState(0);
  const napSpm = useCallback((m) => { if (m) { Object.assign(spmRef.current, m); setSpmV((v) => v + 1); } }, []);
  const napX = useCallback((x) => napSpm(x?.spm), [napSpm]);
  const spm = spmRef.current;
  // NEW - 3.199.0: tồn hiện tại theo "nơi|mã" (cửa hàng / đội trên thẻ) — máy chủ gửi kèm mỗi lượt tải Vừa bán
  const tonRef = useRef({ m: {}, r: {}, kv: {}, luc: null });
  const napTon = useCallback((t) => {
    if (!t?.m) return;
    Object.assign(tonRef.current.m, t.m);
    Object.assign(tonRef.current.r, t.r || {}); Object.assign(tonRef.current.kv, t.kv || {});   // NEW - 3.200.0: tồn khu vực
    if (t.luc && (!tonRef.current.luc || t.luc > tonRef.current.luc)) tonRef.current.luc = t.luc;
    setSpmV((v) => v + 1);
  }, []);

  const [loi, setLoi] = useState('');
  const [nhip, setNhip] = useState(0);              // tăng → mọi mục tải lại êm (không xoá số đang xem)
  const [moMenu, setMoMenu] = useState(false);
  const [moCon, setMoCon] = useState(false);
  const [hoiThoat, setHoiThoat] = useState(false);
  const [chiTiet, setChiTiet] = useState(null);
  const [kyChon, setKyChon] = useState(null);       // cột đang chọn ở biểu đồ Tổng quan
  const dauRef = useRef(null);
  const goc = useRef(null);

  // phiên hỏng / mất mạng: KHÔNG đăng xuất — chỉ báo
  const baoLoi = useCallback((e) => {
    const s = String(e?.message || e || '');
    setLoi(/phiên|đăng nhập/i.test(s) ? 'Phiên đăng nhập trên máy này không còn hiệu lực. Nhờ quản trị kiểm tra, hoặc vào menu ⋯ để đăng nhập lại.'
      : /fetch|network|mạng/i.test(s) ? 'Mất kết nối mạng — dữ liệu sẽ tự tải lại khi có mạng.' : s);
  }, []);

  // Giữ nguyên tỷ lệ màn hình: không tự phóng to khi bấm ô nhập (iPhone), trả lại như cũ khi rời màn
  useEffect(() => {
    document.title = 'Theo dõi hàng bán — Nón Sơn';
    const mv = document.querySelector('meta[name="viewport"]');
    const cu = mv?.getAttribute('content');
    if (mv) mv.setAttribute('content', 'width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=1, viewport-fit=cover');
    return () => { if (mv && cu) mv.setAttribute('content', cu); };
  }, []);
  // chiều cao thanh trên → mốc dính cho tiêu đề ngày
  useEffect(() => {
    const el = dauRef.current; if (!el) return undefined;
    const dat = () => (goc.current || document.documentElement).style.setProperty('--xb-dau-h', el.offsetHeight + 'px');
    const ro = new ResizeObserver(dat); ro.observe(el); dat(); return () => ro.disconnect();
  }, []);
  // nhịp làm mới 2 phút khi đang mở màn
  useEffect(() => {
    const t = setInterval(() => { if (document.visibilityState === 'visible') setNhip((v) => v + 1); }, 120000);
    return () => clearInterval(t);
  }, []);

  const kenh = useTai(true, 'fn_xb_kenh', { p_token: token }, 'k', Math.floor(nhip / 3), null, baoLoi);
  // NEW - 3.198.0: phạm vi tài khoản (máy chủ đọc chức danh) — trợ lý → giao diện trợ lý
  const toi = kenh?.toi;
  const pham = toi?.pham_vi;
  const troLy = !!pham?.tro_ly;
  // NEW - 3.202.0: TGĐ dùng CÙNG giao diện với trợ lý (thanh kéo cỡ hình, thẻ mới, tồn, giá) — chỉ khác phạm vi (mọi kênh, mọi khu vực)
  const theMoi = true;
  const co = Math.min(360, Math.max(80, Number(cfg.co) || 160));
  const tong = useTai(true, 'fn_xb_tong', { p_token: token, p_loc: loc }, khoaLoc, nhip, (x) => { napX(x); setLoi(''); }, baoLoi);
  // máy chủ còn đang nạp dữ liệu mới (cho > 0) → tự tải lại tối đa 5 lần
  const thuLai = useRef(0);
  useEffect(() => {
    if (!tong) return undefined;
    if (!(tong.cho > 0)) { thuLai.current = 0; return undefined; }
    if (thuLai.current >= 5) return undefined;
    thuLai.current += 1;
    const t = setTimeout(() => setNhip((v) => v + 1), 2500);
    return () => clearTimeout(t);
  }, [tong]);

  const buoc = cfg.buoc;
  const tk = useTai(cfg.tab === 'tq' && !motNgay, 'fn_xb_tk', { p_token: token, p_loc: loc, p_buoc: buoc, p_top: 12 }, khoaLoc + buoc, nhip, napX, baoLoi);
  const bcKenh = useTai(cfg.tab === 'kenh', 'fn_xb_nhom', { p_token: token, p_loc: loc, p_theo: 'kenh', p_top: 6 }, khoaLoc + 'k', nhip, napX, baoLoi);
  const bcKv = useTai(cfg.tab === 'kv', 'fn_xb_nhom', { p_token: token, p_loc: loc, p_theo: 'kv', p_top: 6 }, khoaLoc + 'v', nhip, napX, baoLoi);
  // NEW - 3.203.0: mục Cửa hàng — chỉ theo kỳ + ngành (bỏ qua lọc kênh, ô tìm lọc ngay trên máy)
  const chLoc = useMemo(() => ({ tu, den, ng: cfg.ng }), [tu, den, cfg.ng]);
  const chKhoa = JSON.stringify(chLoc);
  const chDs = useTai(cfg.tab === 'ch', 'fn_xb_ch_ds', { p_token: token, p_loc: chLoc }, chKhoa, nhip, null, baoLoi);
  const chSp = useTai(cfg.tab === 'ch' && !!cfg.chMa, 'fn_xb_ch_sp', { p_token: token, p_loc: chLoc, p_ma_ch: cfg.chMa }, chKhoa + '|' + cfg.chMa, nhip, napX, baoLoi);
  const ssKhoa = khoaLoc + cfg.ssTheo + cfg.ssTop + cfg.ghim.join(',');
  const ss = useTai(cfg.tab === 'sp' && cfg.kieuSp === 'ss', 'fn_xb_ss',
    { p_token: token, p_loc: loc, p_theo: cfg.ssTheo, p_mm: cfg.ghim.length ? cfg.ghim : null, p_top: cfg.ssTop }, ssKhoa, nhip, napX, baoLoi);

  // ---------- Vừa bán (trình tự) ----------
  const [chuoi, setChuoi] = useState({ dong: [], het: false, dang: false });
  const [choMoi, setChoMoi] = useState([]);
  const [moiId, setMoiId] = useState(() => new Set());
  const lanChuoi = useRef(0);
  const chuoiRef = useRef(chuoi); chuoiRef.current = chuoi;
  const moi = cfg.sxChuoi === 'moi';
  const taiChuoi = useCallback(async (them) => {
    const id = them ? lanChuoi.current : ++lanChuoi.current;
    const cur = chuoiRef.current;
    if (them && (cur.dang || cur.het || !cur.dong.length)) return;
    const cuoi = them ? cur.dong[cur.dong.length - 1] : null;
    setChuoi((c) => ({ ...(them ? c : { dong: [], het: false }), dang: true }));
    try {
      const d = await goi('fn_xb_chuoi', { p_token: token, p_loc: loc, p_moc: cuoi ? { luc: cuoi[0], id: cuoi[1] } : null,
        p_huong: moi ? 'cu' : 'moi', p_so: 300 });
      if (id !== lanChuoi.current) return;
      napSpm(d.spm); napTon(d.ton);
      setChuoi((c) => ({ dong: them ? [...c.dong, ...d.dong] : d.dong, het: d.het, dang: false }));
      if (!them) setChoMoi([]);
    } catch (e) {
      if (id !== lanChuoi.current) return;
      baoLoi(e); setChuoi((c) => ({ ...c, dang: false }));
    }
  }, [token, khoaLoc, moi, napSpm, napTon, baoLoi]);   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (cfg.tab === 'ban') taiChuoi(false); }, [cfg.tab, taiChuoi]);
  // lượt bán mới về theo nhịp
  useEffect(() => {
    if (cfg.tab !== 'ban' || nhip === 0) return;
    const c = chuoiRef.current;
    if (c.dang || !c.dong.length || (!moi && !c.het)) return;
    const moc = moi ? c.dong[0] : c.dong[c.dong.length - 1];
    const id = lanChuoi.current;
    goi('fn_xb_chuoi', { p_token: token, p_loc: loc, p_moc: { luc: moc[0], id: moc[1] }, p_huong: 'moi', p_so: 400 }).then((d) => {
      if (id !== lanChuoi.current || !d.dong.length) return;
      napSpm(d.spm); napTon(d.ton);
      setMoiId(new Set(d.dong.map((x) => x[1])));
      if (!moi) { setChuoi((x) => ({ ...x, dong: [...x.dong, ...d.dong] })); return; }
      const dao = [...d.dong].reverse();
      if ((window.scrollY || goc.current?.parentElement?.scrollTop || 0) > 400) setChoMoi((x) => [...dao, ...x]);
      else setChuoi((x) => ({ ...x, dong: [...dao, ...x.dong] }));
    }, () => {});
  }, [nhip]);   // eslint-disable-line react-hooks/exhaustive-deps

  const lenDau = () => { window.scrollTo({ top: 0 }); if (goc.current?.parentElement) goc.current.parentElement.scrollTop = 0; };
  const xemMoi = () => { setChuoi((x) => ({ ...x, dong: [...choMoi, ...x.dong] })); setChoMoi([]); lenDau(); };

  // ---------- kênh ----------
  const cap = useMemo(() => (kenh?.nhom || []).map((x) => x[0]), [kenh]);
  const tabs = useMemo(() => TAB.filter(([k]) => k !== 'ch' || cap.includes('ch')), [cap]);   // NEW - 3.203.0: Cửa hàng chỉ cho tài khoản xem được kênh cửa hàng
  const hoCo = useMemo(() => HO.filter((h) => h.nhom.some((g) => cap.includes(g))), [cap]);
  const tenConMap = useMemo(() => {
    const m = {};
    Object.entries(kenh?.con || {}).forEach(([g, ds]) => ds.forEach(([c, ten]) => { m[g + '|' + c] = ten; }));
    return m;
  }, [kenh]);
  const tenCon = useCallback((g, c) => tenConMap[g + '|' + c] || TEN_NHOM[g] || g, [tenConMap]);
  const hoDangBat = cfg.kenh.length ? hoCo.filter((h) => hoBat(cfg.kenh, h)) : [];
  const hoMot = hoDangBat.length === 1 ? hoDangBat[0] : null;
  const nhomHoMot = hoMot ? hoMot.nhom.filter((g) => cap.includes(g)) : [];
  const conChon = cfg.kenh.filter((k) => k.includes('|'));
  const nhomBat = hoMot ? nhomHoMot.filter((g) => cfg.kenh.some((k) => nhomCua(k) === g)) : [];
  const duHo = hoMot && conChon.length === 0 && nhomBat.length === nhomHoMot.length;
  const dsCon = useMemo(() => {
    if (!hoMot) return [];
    const ng = conChon.length || duHo ? nhomHoMot : nhomBat;
    return ng.flatMap((g) => (kenh?.con?.[g] || []).map(([c, ten, sl]) => ({ khoa: g + '|' + c, c, ten, sl, phu: nhomHoMot.length > 1 ? TEN_NHOM[g] : '' })))
      .sort((a, b) => b.sl - a.sl);
  }, [hoMot, kenh, cfg.kenh]);   // eslint-disable-line react-hooks/exhaustive-deps
  const doiNhomCon = (g) => {
    if (duHo || conChon.length) { doi({ kenh: [g] }); return; }
    const co = nhomBat.includes(g);
    const moiDs = co ? nhomBat.filter((x) => x !== g) : [...nhomBat, g];
    doi({ kenh: gonKenh(moiDs.length ? moiDs : nhomHoMot, cap) });
  };
  const doiCon = (ds) => doi({ kenh: ds.length ? ds : gonKenh(nhomHoMot, cap) });

  const capNhatLuc = useMemo(() => {
    const v = Object.values(kenh?.cap_nhat || {}).filter(Boolean).map((x) => new Date(x).getTime());
    return v.length ? Math.max(...v) : null;
  }, [kenh]);
  const ghimMa = (mm) => doi({ ghim: cfg.ghim.includes(mm) ? cfg.ghim.filter((x) => x !== mm) : [...cfg.ghim, mm].slice(-12) });
  const moKy = (a, b) => { doi({ ky: 'tc', tu: a, den: b, tab: 'sp', kieuSp: 'the' }); lenDau(); };
  const sangTab = (t) => { doi({ tab: t }); lenDau(); };
  const xemRiengKenh = (khoa) => { doi({ kenh: [khoa], tab: 'tq' }); lenDau(); };
  const xemRiengKv = (k) => { doi({ kv: [k], tab: 'tq' }); lenDau(); };

  const nhanKyDang = cfg.ky === 'tc' ? (tu === den ? ddmm(tu) : `${ddmm(tu)} – ${ddmm(den)}`) : KY_TEN[cfg.ky];
  const tb = tong ? tong.tong / (tong.so_ngay || 1) : 0;

  const coKyTruoc = !tong || String(tong.tu0) <= String(tong.den0);
  return (
    <CoKyTruoc.Provider value={coKyTruoc}>
    <div className={'xb mat-' + cfg.mat + (theMoi ? ' tro-ly' + (co < 120 ? ' nho' : '') : '')} ref={goc} onClick={() => { setMoMenu(false); }}
      style={theMoi ? { '--xb-o': co + 'px' } : undefined}>
      <header className="xb-dau" ref={dauRef}>
        <div className="xb-a">
          {moTim ? (
            <label className="xb-tim mo">
              <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Gõ mã hoặc tên sản phẩm" aria-label="Tìm mã hoặc tên sản phẩm" />
              <button onClick={() => { setQ(''); setMoTim(false); }} aria-label="Đóng tìm">Đóng</button>
            </label>
          ) : (<>
            <div className="xb-hero" aria-live="polite">
              <b>{tong ? fmt(tong.tong) : '…'}</b>
              <span><i>sản phẩm · {nhanKyDang}</i>
                <i>{tong ? <>TB <u>{fmt(Math.round(tb))}</u>/ngày {tong.tong0 > 0 && <Doi sl={tong.tong} sl0={tong.tong0} />}</> : 'đang tải…'}</i></span>
            </div>
            <nav className="xb-tab" role="tablist" aria-label="Mục">
              {tabs.map(([k, t]) => <button key={k} role="tab" aria-selected={cfg.tab === k} className={cfg.tab === k ? 'on' : ''} onClick={() => sangTab(k)}>{t}</button>)}
            </nav>
            <label className="xb-tim rong">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm mã / tên sản phẩm" aria-label="Tìm mã hoặc tên sản phẩm" />
              {q && <button onClick={() => setQ('')} aria-label="Xoá tìm">×</button>}
            </label>
            <button className={'xb-nut hep' + (q ? ' co' : '')} aria-label="Tìm sản phẩm" onClick={() => setMoTim(true)}>
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
            </button>
            <div className="xb-menu-o" onClick={(e) => e.stopPropagation()}>
              <button className="xb-nut" aria-label="Thêm" onClick={() => setMoMenu((v) => !v)}>⋯</button>
              {moMenu && (
                <div className="xb-menu">
                  <p><b>{kenh?.toi?.ten || user.ten}</b>{toi?.chuc_danh && <span className="xb-menu-cd">{toi.chuc_danh}</span>}{capNhatLuc ? `Dữ liệu về lúc ${gio(capNhatLuc)}` : 'Đang kết nối…'}</p>
                  <button onClick={() => { setMoMenu(false); setNhip((v) => v + 3); }}>Tải lại dữ liệu</button>
                  {chuyenMoi && <button onClick={() => { setMoMenu(false); chuyenMoi(); }}>Báo cáo doanh thu &amp; hàng hóa (màn mới)</button>}
                  {onThoat ? <button onClick={onThoat}>Đóng xem trước</button>
                    : <button className="do" onClick={() => { setMoMenu(false); setHoiThoat(true); }}>Đăng xuất</button>}
                </div>)}
            </div>
          </>)}
        </div>
        <div className="xb-hang" role="group" aria-label="Thời gian">
          {KY.map(([k, t]) => <button key={k} className={'xb-chip' + (cfg.ky === k ? ' on' : '')}
            onClick={() => doi(k === 'tc' ? { ky: 'tc', tu: cfg.tu || tu, den: cfg.den || den } : { ky: k })}>{t}</button>)}
          {cfg.ky === 'tc' && <>
            <DateBox value={cfg.tu || tu} onChange={(v) => v && doi({ tu: v, den: v > (cfg.den || den) ? v : (cfg.den || den) })} />
            <DateBox value={cfg.den || den} onChange={(v) => v && doi({ den: v, tu: v < (cfg.tu || tu) ? v : (cfg.tu || tu) })} />
          </>}
        </div>
        <div className="xb-hang" role="group" aria-label="Kênh bán và loại hàng">
          {troLy && <span className={'xb-pv' + (pham.hop_le ? '' : ' sai')} title="Phạm vi xem của tài khoản (theo chức danh)">
            {pham.hop_le ? <>{pham.kv ? pham.ten : 'Mọi khu vực'}{toi.so_ch ? <small> · {fmt(toi.so_ch)} cửa hàng</small> : null}</> : 'Chức danh chưa đúng khu vực — liên hệ quản trị'}</span>}
          {toi && !troLy && <span className="xb-pv" title="Phạm vi xem của tài khoản">Toàn bộ<small> · mọi kênh, mọi khu vực</small></span>}{/* NEW - 3.202.0 */}
          {cfg.tab !== 'ch' && <>{/* NEW - 3.203.0: mục Cửa hàng chỉ là bán tại cửa hàng → ẩn chọn kênh */}
          {cfg.kv.length > 0 && <button className="xb-chip kv" onClick={() => doi({ kv: [] })} title="Bỏ lọc khu vực">Khu vực: {cfg.kv.join(', ')} ×</button>}
          <button className={'xb-chip' + (cfg.kenh.length === 0 ? ' on' : '')} onClick={() => { doi({ kenh: [] }); setMoCon(false); }}>Tất cả kênh</button>
          {hoCo.map((h) => {
            const on = cfg.kenh.length > 0 && hoBat(cfg.kenh, h);
            return <button key={h.k} className={'xb-chip' + (on ? ' on' : '')} aria-pressed={on}
              onClick={() => { doi({ kenh: doiHo(cfg.kenh, h, cap) }); setMoCon(false); }}><i style={{ background: h.mau }} />{h.ten}</button>;
          })}</>}
          <span className="xb-vach" />
          {NG.map(([k, t]) => {
            const on = cfg.ng.includes(k);
            return <button key={k} className={'xb-chip' + (on ? ' on' : '')} aria-pressed={on}
              onClick={() => doi({ ng: on ? cfg.ng.filter((x) => x !== k) : [...cfg.ng, k] })}>{t}</button>;
          })}
        </div>
        {cfg.tab !== 'ch' && hoMot && (nhomHoMot.length > 1 || dsCon.length > 1) && (
          <div className="xb-hang con" role="group" aria-label={'Kênh ' + hoMot.ten}>
            <span className="xb-nhan">{hoMot.ten}:</span>
            {(dsCon.length > 5 || (dsCon.length > 1 && nhomHoMot.length > 1)) && (
              <button className={'xb-chip mui' + (conChon.length ? ' on' : '')} aria-expanded={moCon} onClick={() => setMoCon((v) => !v)}>
                {conChon.length === 0 ? `Chọn ${TEN_CON[hoMot.k] || 'kênh'}` : conChon.length === 1 ? tenConMap[conChon[0]] || conChon[0] : `${conChon.length} ${TEN_CON[hoMot.k] || 'kênh'}`} ▾</button>)}
            {nhomHoMot.length > 1 && <>
              <button className={'xb-chip' + (duHo ? ' on' : '')} onClick={() => doi({ kenh: gonKenh(nhomHoMot, cap) })}>Tất cả</button>
              {nhomHoMot.map((g) => <button key={g} className={'xb-chip' + (!duHo && !conChon.length && nhomBat.includes(g) ? ' on' : '')}
                onClick={() => doiNhomCon(g)}>{TEN_NHOM[g]}</button>)}
            </>}
            {dsCon.length > 1 && dsCon.length <= 5 && nhomHoMot.length === 1 && dsCon.map((x) => (
              <button key={x.khoa} className={'xb-chip' + (conChon.includes(x.khoa) ? ' on' : '')}
                onClick={() => doiCon(conChon.includes(x.khoa) ? conChon.filter((k) => k !== x.khoa) : [...conChon, x.khoa])}>{x.ten}</button>))}
          </div>)}
        {moCon && hoMot && <ChonCon ds={dsCon} chon={conChon} tenLoai={TEN_CON[hoMot.k] || 'kênh'} onDoi={doiCon} onDong={() => setMoCon(false)} />}
      </header>

      <main className="xb-than">
        {loi && <div className="xb-loi" role="alert">{loi}<button onClick={() => { setLoi(''); setNhip((v) => v + 1); }}>Thử lại</button></div>}
        {tong?.cho > 0 && <div className="xb-bao">Đang đồng bộ dữ liệu mới nhất…</div>}
        {capNhat !== null && capNhat !== undefined && <div className="xb-bao">Có bản cập nhật — tự làm mới sau {capNhat} giây</div>}
        {qTre && <div className="xb-bao tim">Đang lọc theo “{qTre}” <button onClick={() => setQ('')}>Bỏ lọc</button></div>}
        {choMoi.length > 0 && cfg.tab === 'ban' && <button className="xb-moi-ve" onClick={xemMoi}>↑ {fmt(choMoi.reduce((s, x) => s + x[6], 0))} lượt bán mới</button>}

        {cfg.tab === 'tq' && <TongQuan tong={tong} tk={tk} spm={spm} buoc={buoc} doi={doi} motNgay={motNgay} cap={cap} kyChon={kyChon} setKyChon={setKyChon}
          onMo={setChiTiet} sangTab={sangTab} moKy={moKy} />}
        {cfg.tab === 'ban' && <VuaBan chuoi={chuoi} spm={spm} moi={moi} moiId={moiId} tong={tong} tenCon={tenCon} cfg={cfg} doi={doi} troLy={theMoi} co={co} ton={tonRef.current}
          onThem={() => taiChuoi(true)} onMo={setChiTiet} />}
        {cfg.tab === 'ch' && <CuaHang ds={chDs} sp={chSp} chMa={cfg.chMa} onChon={(m) => { doi({ chMa: m }); lenDau(); }} spm={spm} onMo={setChiTiet}
          co={co} CoHinh={CoHinh} doi={doi} q={qTre} kyNhan={nhanKyDang} />}
        {cfg.tab === 'sp' && <SanPham tong={tong} spm={spm} cfg={cfg} doi={doi} ss={ss} onMo={setChiTiet} ghimMa={ghimMa} troLy={theMoi} co={co} />}
        {cfg.tab === 'kenh' && <BcKenh d={bcKenh} spm={spm} onMo={setChiTiet} onRieng={xemRiengKenh} />}{/* NEW - 3.200.0: bcKenh.ton = tồn mẫu tại từng cửa hàng / đội */}
        {cfg.tab === 'kv' && <BcKhuVuc d={bcKv} spm={spm} onMo={setChiTiet} onRieng={xemRiengKv} />}
      </main>

      <nav className="xb-day" aria-label="Mục" style={{ gridTemplateColumns: `repeat(${tabs.length}, 1fr)` }}>
        {tabs.map(([k, t]) => <button key={k} className={cfg.tab === k ? 'on' : ''} aria-current={cfg.tab === k ? 'page' : undefined} onClick={() => sangTab(k)}><Ic k={k} /><span>{t}</span></button>)}
      </nav>

      {chiTiet && <ChiTiet token={token} loc={loc} mm={chiTiet} sp={spm[chiTiet]} ghim={cfg.ghim} onGhim={ghimMa} onDong={() => setChiTiet(null)} />}
      {hoiThoat && createPortal(
        <div className="xb-hoi-nen" onClick={() => setHoiThoat(false)}>
          <div className="xb-hoi" onClick={(e) => e.stopPropagation()} role="alertdialog" aria-label="Xác nhận đăng xuất">
            <h3>Đăng xuất khỏi máy này?</h3>
            <p>Tài khoản giữ đăng nhập vĩnh viễn. Chỉ đăng xuất khi muốn đổi máy hoặc đổi tài khoản — sau đó cần nhập lại mật khẩu.</p>
            <div><button className="xb-chip" onClick={() => setHoiThoat(false)}>Ở lại</button>
              <button className="xb-chip do" onClick={dangXuat}>Đăng xuất</button></div>
          </div>
        </div>, document.body)}
    </div>
    </CoKyTruoc.Provider>
  );
}

// =====================================================================================================
// MỤC 1 — TỔNG QUAN: mọi con số người quản trị cần, hiện sẵn
// =====================================================================================================
function TongQuan({ tong, tk, spm, buoc, doi, motNgay, cap, kyChon, setKyChon, onMo, sangTab, moKy }) {
  const ky = tk?.buoc === buoc ? tk.ky : null;
  const xuoi = useMemo(() => (ky ? [...ky].reverse() : []), [ky]);
  const chon = ky ? (ky.find((x) => x[0] === kyChon) || ky[0]) : null;
  if (!tong) return <div className="xb-dang">Đang tải…</div>;
  if (!tong.sp.length && !tong.giam.length) return <Trong />;
  const dau = tong.sp[0];
  const hoSl = {}; const hoSl0 = {};
  tong.kenh.forEach(([g, s, s0]) => { const h = HO_CUA[g]; if (h) { hoSl[h.k] = (hoSl[h.k] || 0) + s; hoSl0[h.k] = (hoSl0[h.k] || 0) + s0; } });
  const dsKenh = [];
  HO.filter((h) => hoSl[h.k] !== undefined).sort((a, b) => hoSl[b.k] - hoSl[a.k]).forEach((h) => {
    dsKenh.push({ k: h.k, ten: h.ten, sl: hoSl[h.k], sl0: hoSl0[h.k], mau: h.mau });
    if (h.nhom.filter((g) => cap.includes(g)).length > 1) {
      tong.kenh.filter(([g]) => h.nhom.includes(g)).forEach(([g, s, s0]) => dsKenh.push({ k: g, ten: TEN_NHOM[g], sl: s, sl0: s0, mau: h.mau, con: true }));
    }
  });
  const kvCo = tong.kv.reduce((s, x) => s + Math.max(0, x[1]), 0);
  const dsKv = tong.kv.filter((x) => x[1] > 0).slice(0, 8).map(([k, s, s0]) => ({ k, ten: k === 'Khác' ? 'Khác (địa chỉ không rõ)' : k, phu: mienCua(k) === k ? '' : mienCua(k), sl: s, sl0: s0 }));
  const tang = [...tong.sp].filter((x) => x[1] - x[3] > 0).sort((a, b) => (b[1] - b[3]) - (a[1] - a[3])).slice(0, 5);
  const giam = tong.giam.slice(0, 5);
  const gioDs = motNgay && tong.gio ? Array.from({ length: 24 }, (_, h) => [h, tong.gio.find((x) => x[0] === h)?.[1] || 0]) : null;
  const tenBuoc = buoc === 'tuan' ? 'tuần' : buoc === 'thang' ? 'tháng' : 'ngày';
  let a = null; let b = null;
  if (chon) {
    const k = chon[0];
    a = buoc === 'ngay' ? k : k < tong.tu ? tong.tu : k;
    const bR = buoc === 'ngay' ? k : buoc === 'tuan' ? themNgay(k, 6) : isoVN(new Date(Number(k.slice(0, 4)), Number(k.slice(5, 7)), 0));
    b = bR > tong.den ? tong.den : bR;
  }
  return (
    <div className="xb-tq">
      <div className="xb-kpis">
        <div className="xb-kpi chinh"><small>Tổng bán</small><b>{fmt(tong.tong)}</b>
          <em>{tong.tong0 > 0 ? <><Doi sl={tong.tong} sl0={tong.tong0} /> so với {ddmm(tong.tu0)}{tong.tu0 !== tong.den0 ? '–' + ddmm(tong.den0) : ''} ({fmt(tong.tong0)})</> : 'sản phẩm'}</em></div>
        <div className="xb-kpi"><small>Trung bình / ngày</small><b>{fmt(Math.round(tong.tong / tong.so_ngay))}</b><em>{fmt(tong.so_ngay)} ngày{tong.tra > 0 ? ` · đã trừ ${fmt(tong.tra)} trả` : ''}</em></div>
        <div className="xb-kpi"><small>Số mã có bán</small><b>{fmt(tong.so_ma)}</b><em>kỳ trước {fmt(tong.so_ma0)} mã</em></div>
        {dau && (
          <button className="xb-kpi dau" onClick={() => onMo(dau[0])}>
            <span className="anh"><Anh url={spm[dau[0]]?.[0]} ma={dau[0]} /></span>
            <span><small>Bán chạy nhất</small><b>{dau[0]}</b><em>{fmt(dau[1])} sản phẩm</em></span>
          </button>)}
      </div>

      <section className="xb-the">
        <div className="xb-the-dau">
          <h2>{motNgay ? 'Bán theo giờ' : `Bán theo ${tenBuoc}`}</h2>
          {!motNgay && <div className="xb-seg" role="group" aria-label="Gộp theo">
            {[['ngay', 'Ngày'], ['tuan', 'Tuần'], ['thang', 'Tháng']].map(([k, t]) => <button key={k} className={buoc === k ? 'on' : ''} onClick={() => { doi({ buoc: k }); setKyChon(null); }}>{t}</button>)}
          </div>}
        </div>
        {motNgay ? (gioDs && <BieuDoCot ds={gioDs} nhan={(h) => (h % 2 === 0 ? h + 'h' : '')} nhanDai={(h) => h + ' giờ'} tieuDe="Số bán theo giờ" />)
          : !ky ? <div className="xb-dang nho">Đang tính…</div> : <>
            <BieuDoCot ds={xuoi.map((x) => [x[0], Number(x[1])])} chon={chon?.[0]} onChon={setKyChon} tieuDe={`Số bán theo ${tenBuoc}`}
              nhan={(k) => buoc === 'thang' ? 'Th' + k.slice(5, 7) : buoc === 'tuan' ? ddmm(k) : (xuoi.length <= 10 ? THU_NGAN[thuCua(k)] + ' ' : '') + ddmm(k)}
              nhanDai={(k) => nhanKy(k, buoc)} />
            {chon && (
              <div className="xb-ky-chon">
                <div className="dong"><b>{nhanKy(chon[0], buoc)}</b><span>{fmt(chon[1])} sản phẩm · {fmt(chon[2])} mã</span>
                  <button className="xb-lk" onClick={() => moKy(a, b)}>Xem tất cả ›</button></div>
                <DaiSp ds={chon[3]} spm={spm} onMo={onMo} />
                <p className="xb-ghi">Bấm vào một cột để xem sản phẩm bán chạy của {tenBuoc} đó.</p>
              </div>)}
          </>}
      </section>

      <div className="xb-hai">
        <section className="xb-the">
          <div className="xb-the-dau"><h2>Kênh bán</h2><button className="xb-lk" onClick={() => sangTab('kenh')}>Xem từng kênh ›</button></div>
          <DsThanh ds={dsKenh} max={Math.max(1, ...dsKenh.filter((x) => !x.con).map((x) => x.sl))} />
        </section>
        <section className="xb-the">
          <div className="xb-the-dau"><h2>Khu vực mua nhiều</h2><button className="xb-lk" onClick={() => sangTab('kv')}>Xem tất cả ›</button></div>
          {dsKv.length ? <DsThanh ds={dsKv} /> : <p className="xb-mo">Kỳ này chưa có đơn online có địa chỉ.</p>}
          <p className="xb-ghi">Tính trên {fmt(kvCo)} sản phẩm của đơn online có địa chỉ giao hàng.{tong.kv_khong > 0 ? ` ${fmt(tong.kv_khong)} sản phẩm không có tỉnh (đội sale bán trực tiếp, đơn Shopee bị sàn ẩn địa chỉ).` : ''}</p>
        </section>
      </div>

      <section className="xb-the">
        <div className="xb-the-dau"><h2>Bán chạy nhất</h2><button className="xb-lk" onClick={() => sangTab('sp')}>Xem tất cả {fmt(tong.so_ma)} mã ›</button></div>
        <ChuGiaiHo tong={tong} />
        <div className="xb-ds-sp">{tong.sp.slice(0, 10).map((x, i) => <TheSp key={x[0]} x={x} spm={spm} nb={tong.nb} hang={i + 1} onMo={onMo} />)}</div>
      </section>

      {(tang.length > 0 || giam.length > 0) && (
        <div className="xb-hai">
          <section className="xb-the">
            <div className="xb-the-dau"><h2>Tăng mạnh so với kỳ trước</h2></div>
            {tang.length ? <ul className="xb-bd-ds">{tang.map((x) => (
              <li key={x[0]}><button onClick={() => onMo(x[0])}><span className="anh"><Anh url={spm[x[0]]?.[0]} ma={x[0]} /></span>
                <span className="ten"><b>{x[0]}</b><small>{fmt(x[3])} → {fmt(x[1])}</small></span><strong className="len">▲ +{fmt(x[1] - x[3])}</strong></button></li>))}</ul>
              : <p className="xb-mo">Không có mã nào tăng.</p>}
          </section>
          <section className="xb-the">
            <div className="xb-the-dau"><h2>Giảm mạnh so với kỳ trước</h2></div>
            {giam.length ? <ul className="xb-bd-ds">{giam.map((x) => (
              <li key={x[0]}><button onClick={() => onMo(x[0])}><span className="anh"><Anh url={spm[x[0]]?.[0]} ma={x[0]} /></span>
                <span className="ten"><b>{x[0]}</b><small>{fmt(x[2])} → {fmt(x[1])}</small></span><strong className="xuong">▼ −{fmt(x[2] - x[1])}</strong></button></li>))}</ul>
              : <p className="xb-mo">Không có mã nào giảm.</p>}
          </section>
        </div>)}
    </div>);
}

function ChuGiaiHo({ tong }) {
  const co = new Set(tong.kenh.filter((x) => x[1] > 0).map((x) => HO_CUA[x[0]]?.k));
  const ds = HO.filter((h) => co.has(h.k));
  if (ds.length < 2) return null;
  return <div className="xb-cg" aria-label="Màu kênh trên thanh tỷ trọng">{ds.map((h) => <span key={h.k}><i style={{ background: h.mau }} />{h.ten}</span>)}</div>;
}

// =====================================================================================================
// MỤC 2 — VỪA BÁN: mỗi sản phẩm bán ra = 1 hình, đúng thứ tự thời gian
// =====================================================================================================
function VuaBan({ chuoi, spm, moi, moiId, tong, tenCon, cfg, doi, onThem, onMo, troLy, co, ton }) {
  const canh = useRef(null);
  useEffect(() => {
    const el = canh.current; if (!el) return undefined;
    const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) onThem(); }, { rootMargin: '1400px 0px' });
    io.observe(el); return () => io.disconnect();
  }, [onThem, chuoi.dong.length]);
  const ngayTong = useMemo(() => Object.fromEntries((tong?.ngay || []).map(([d, s]) => [d, s])), [tong]);
  // NEW - 3.200.0: tồn của thẻ = cửa hàng / đội trên thẻ │ cả khu vực (đội sale: khu vực của cửa hàng nơi đứng bán) — dùng chung 2 giao diện
  const so = (v) => (v === undefined || v === null ? null : v);
  const tonCua = (o) => {
    const noiKv = o.g === 'ds' ? o.noi : o.c;
    return { ch: so(ton?.m?.[o.c + '|' + o.ma]), kv: noiKv ? so(ton?.r?.[noiKv + '|' + o.ma]) : null, tenKv: noiKv ? ton?.kv?.[noiKv] : '' };
  };
  const chuTon = (t) => [t.ch === null ? '' : `${t.ch <= 0 ? 'hết hàng' : 'còn ' + fmt(t.ch)} tại đây`,
    t.kv === null ? '' : `khu vực ${t.tenKv || ''} còn ${fmt(Math.max(0, t.kv))}`].filter(Boolean).join(' · ');
  const oTon = (t) => <OTon ch={t.ch} kv={t.kv} />;
  // NEW - 3.201.0: giá trên thẻ — bán đúng giá niêm yết = giá chính; thấp hơn = giá sale (hồng) + giá niêm yết gạch; 0đ = "Tặng"
  const giaCua = (o) => (o.gia === undefined || o.gia === null ? null : { gia: o.gia, gny: o.gny || 0, sale: o.gia > 0 && o.gny > 0 && o.gia < o.gny });
  const chuGia = (p) => (!p ? '' : p.gia <= 0 ? 'hàng tặng 0đ' : p.sale ? `giá sale ${fmt(p.gia)}đ (niêm yết ${fmt(p.gny)}đ)` : `giá ${fmt(p.gia)}đ`);
  const phan = useMemo(() => {
    const out = []; let cur = null;
    // noi = cửa hàng nơi đội sale đứng bán (NEW - 3.200.0) · gia = giá bán 1 sp, gny = giá niêm yết (NEW - 3.201.0)
    for (const [ms, id, g, c, ma, mm, sl, noi, gia, gny] of chuoi.dong) {
      const d = ngayCua(ms);
      if (!cur || cur.d !== d) { cur = { d, o: [] }; out.push(cur); }
      // dòng số lượng lớn (vd túi giấy 100 cái): hiện tối đa 24 hình + 1 ô "+ còn lại"
      for (let i = 0; i < Math.min(sl, 24); i += 1) cur.o.push({ k: id + '#' + i, ms, id, g, c, ma, mm, noi, gia, gny, i, n: sl });
      if (sl > 24) cur.o.push({ k: id + '#+', ms, id, g, c, ma, mm, noi, gia, gny, con: sl - 24, n: sl });
    }
    return out;
  }, [chuoi.dong]);
  return (
    <>
      <div className="xb-cc-thanh">
        <div className="xb-seg" role="group" aria-label="Thứ tự">
          <button className={moi ? 'on' : ''} onClick={() => doi({ sxChuoi: 'moi' })}>Mới nhất</button>
          <button className={!moi ? 'on' : ''} onClick={() => doi({ sxChuoi: 'cu' })}>Cũ nhất</button>
        </div>
        {troLy ? <CoHinh co={co} doi={doi} /> : <>
          <span className="xb-dem">Cỡ hình</span>
          <div className="xb-seg" role="group" aria-label="Cỡ hình">
            {MAT.map(([k, t]) => <button key={k} className={cfg.mat === k ? 'on' : ''} onClick={() => doi({ mat: k })}>{t}</button>)}
          </div></>}
        {ton?.luc && <span className="xb-dem xb-ton-luc" title="Số bên trái = tồn của đúng mã đó tại cửa hàng / đội sale trên thẻ. Số bên phải (KV) = tổng tồn mã đó ở các cửa hàng cùng khu vực.">
          Tồn: cửa hàng │ khu vực · cập nhật {gio(new Date(ton.luc).getTime())}</span>}
      </div>
      {!chuoi.dong.length && !chuoi.dang && <Trong />}
      {phan.map((p) => (
        <section key={p.d} className="xb-ngay">
          <h2 className="xb-ngay-h"><span>{nhanNgay(p.d)}</span>{ngayTong[p.d] !== undefined && <b>{fmt(ngayTong[p.d])} sản phẩm</b>}</h2>
          <div className="xb-luoi">
            {troLy ? p.o.map((o) => {
              // NEW - 3.198.0: thẻ trợ lý — trên: cửa hàng / đội + giờ · giữa: hình · dưới: mã. Không lớp nền đen.
              // NEW - 3.199.0: góc phải dưới khung hình = TỒN hiện tại của mã này tại đúng cửa hàng / đội trên thẻ (hết = hồng, 1–2 = cam, còn = xanh #1E5F63)
              const tn = tonCua(o);
              const coTon = tn.ch !== null || tn.kv !== null;
              return (
              <button key={o.k} className={'xb-o2' + (moiId.has(o.id) ? ' moi' : '') + (o.con ? ' them' : '')} onClick={() => onMo(o.mm)}
                aria-label={`${boNS(o.ma)} lúc ${gio(o.ms)} — ${tenCon(o.g, o.c)}${giaCua(o) ? ' — ' + chuGia(giaCua(o)) : ''}${coTon ? ' — ' + chuTon(tn) : ''}`}
                title={`${tenCon(o.g, o.c)} · ${gio(o.ms)} · ${boNS(o.ma)}${giaCua(o) ? ' · ' + chuGia(giaCua(o)) : ''}${coTon ? ' · Tồn: ' + chuTon(tn) : ''}`}>
                <span className="tren"><b><i className="xb-cham" style={{ background: HO_CUA[o.g]?.mau }} />{tenCon(o.g, o.c)}</b><time>{gio(o.ms)}</time></span>
                <span className="anh">{o.con ? <span className="con">+{fmt(o.con)}<small>cùng lượt</small></span> : <Anh url={spm[o.mm]?.[0]} ma={o.mm} />}
                  {!o.con && o.n > 1 && <em className="xb-o-n">{o.i + 1}/{o.n}</em>}
                  {oTon(tn)}</span>
                <span className={'duoi' + (giaCua(o) ? ' xb-hai' : '')}><span className="ma">{boNS(o.ma)}</span><Gia p={giaCua(o)} /></span>
              </button>); })
            : p.o.map((o) => o.con ? (
              <button key={o.k} className="xb-o them" onClick={() => onMo(o.mm)}>+{fmt(o.con)}<br /><small>{boNS(o.ma)} cùng lượt</small></button>
            ) : (
              <button key={o.k} className={'xb-o' + (moiId.has(o.id) ? ' moi' : '')} onClick={() => onMo(o.mm)}
                aria-label={`${boNS(o.ma)} lúc ${gio(o.ms)} — ${tenCon(o.g, o.c)}${chuTon(tonCua(o)) ? ' — ' + chuTon(tonCua(o)) : ''}`}
                title={chuTon(tonCua(o)) ? `Tồn: ${chuTon(tonCua(o))}` : undefined}>
                <Anh url={spm[o.mm]?.[0]} ma={o.mm} />
                {o.n > 1 && <em className="xb-o-n">{o.i + 1}/{o.n}</em>}
                {oTon(tonCua(o))}{/* NEW - 3.199.1 */}
                {/* NEW - 3.201.0: có giá → 3 dòng: mã / giá · giờ / nơi bán (tên nơi bán đủ chữ); chưa có giá → 2 dòng như cũ */}
                <span className="phu"><b>{boNS(o.ma)}</b>{giaCua(o)
                  ? <><span><Gia p={giaCua(o)} gon /> · {gio(o.ms)}</span><span><i style={{ background: HO_CUA[o.g]?.mau }} />{tenCon(o.g, o.c)}</span></>
                  : <span>{gio(o.ms)} · <i style={{ background: HO_CUA[o.g]?.mau }} />{tenCon(o.g, o.c)}</span>}</span>
              </button>))}
          </div>
        </section>))}
      <div ref={canh} className="xb-canh">{chuoi.dang ? 'Đang tải…' : chuoi.het && chuoi.dong.length ? (moi ? 'Đã đến lượt bán đầu tiên của kỳ' : 'Đã đến lượt bán mới nhất') : ''}</div>
    </>);
}

// =====================================================================================================
// MỤC 3 — SẢN PHẨM: thẻ đầy đủ số liệu · lưới hình · so sánh
// =====================================================================================================
function SanPham({ tong, spm, cfg, doi, ss, onMo, ghimMa, troLy, co }) {
  const [gioiHan, setGioiHan] = useState(120);
  const canh = useRef(null);
  const sx = cfg.sxSp; const kieu = cfg.kieuSp;
  useEffect(() => { setGioiHan(120); }, [tong, sx, kieu]);
  useEffect(() => {
    const el = canh.current; if (!el) return undefined;
    const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) setGioiHan((v) => v + 120); }, { rootMargin: '1200px 0px' });
    io.observe(el); return () => io.disconnect();
  }, [tong, kieu]);
  const ds = useMemo(() => {
    const a = [...(tong?.sp || [])];
    const n3 = (mm) => spm[mm]?.[2] || 'Chưa phân nhóm';
    if (sx === 'it') a.sort((x, y) => x[1] - y[1] || x[0].localeCompare(y[0]));
    else if (sx === 'ma') a.sort((x, y) => x[0].localeCompare(y[0], 'vi'));
    else if (sx === 'gan') a.sort((x, y) => (y[2] || 0) - (x[2] || 0));
    else if (sx === 'tang') a.sort((x, y) => (y[1] - y[3]) - (x[1] - x[3]));
    else if (sx === 'giam') a.sort((x, y) => (x[1] - x[3]) - (y[1] - y[3]));
    else if (sx === 'nhom') a.sort((x, y) => n3(x[0]).localeCompare(n3(y[0]), 'vi') || y[1] - x[1]);
    return a;
  }, [tong, sx, spm]);
  const thanh = (
    <div className="xb-cc-thanh">
      <div className="xb-seg" role="group" aria-label="Kiểu xem">
        {[['the', 'Thẻ số liệu'], ['luoi', 'Lưới hình'], ['ss', 'So sánh']].map(([k, t]) => <button key={k} className={kieu === k ? 'on' : ''} onClick={() => doi({ kieuSp: k })}>{t}</button>)}
      </div>
      {kieu !== 'ss' && <Sel value={sx} onChange={(v) => doi({ sxSp: v })} options={SX_SP} style={{ minWidth: 190 }} />}
      {kieu === 'luoi' && (troLy ? <CoHinh co={co} doi={doi} /> : <div className="xb-seg" role="group" aria-label="Cỡ hình">
        {MAT.map(([k, t]) => <button key={k} className={cfg.mat === k ? 'on' : ''} onClick={() => doi({ mat: k })}>{t}</button>)}</div>)}
      {tong && kieu !== 'ss' && <span className="xb-dem">{fmt(ds.length)} mã</span>}
    </div>);
  if (kieu === 'ss') return <>{thanh}<SoSanh cfg={cfg} doi={doi} d={ss} spm={spm} onMo={onMo} ghimMa={ghimMa} /></>;
  if (!tong) return <>{thanh}<div className="xb-dang">Đang tải…</div></>;
  if (!ds.length) return <>{thanh}<Trong /></>;
  const xem = ds.slice(0, gioiHan);
  const max = Math.max(1, ...ds.map((x) => x[1]));
  const o = (x, i) => kieu === 'the'
    ? <TheSp key={x[0]} x={x} spm={spm} nb={tong.nb} hang={sx === 'nhieu' ? i + 1 : 0} onMo={onMo} />
    : (
      <button key={x[0]} className="xb-hinh" onClick={() => onMo(x[0])} aria-label={`${x[0]}: ${fmt(x[1])} sản phẩm`}>
        <span className="anh"><Anh url={spm[x[0]]?.[0]} ma={x[0]} /></span>
        <span className="sl">{fmt(x[1])}</span>
        <span className="duoi"><b>{x[0]}</b><Doi sl={x[1]} sl0={x[3]} />
          <span className="thanh"><i style={{ width: `${(x[1] / max) * 100}%` }} /></span></span>
      </button>);
  const lop = kieu === 'the' ? 'xb-ds-sp' : 'xb-luoi hinh';
  if (sx === 'nhom') {
    const nhom = []; let cur = null;
    xem.forEach((x) => {
      const k = spm[x[0]]?.[2] || 'Chưa phân nhóm';
      if (!cur || cur.k !== k) { cur = { k, o: [], s: 0 }; nhom.push(cur); }
      cur.o.push(x); cur.s += x[1];
    });
    return (<>{thanh}{kieu === 'the' && <ChuGiaiHo tong={tong} />}
      {nhom.map((g) => (
        <section key={g.k} className="xb-ngay">
          <h2 className="xb-ngay-h"><span>{g.k}</span><b>{fmt(g.s)} sản phẩm · {g.o.length} mã</b></h2>
          <div className={lop}>{g.o.map((x) => o(x, 0))}</div>
        </section>))}
      <div ref={canh} className="xb-canh" /></>);
  }
  return (<>{thanh}{kieu === 'the' && <ChuGiaiHo tong={tong} />}<div className={lop}>{xem.map(o)}</div><div ref={canh} className="xb-canh" /></>);
}

function SoSanh({ cfg, doi, d, spm, onMo, ghimMa }) {
  const theo = cfg.ssTheo;
  const ok = d && d.theo === theo;
  const nhanCot = (c) => theo === 'kenh' ? (HO_CUA[c]?.k === 'tt' ? 'TikTok ' + TEN_NHOM[c].toLowerCase() : TEN_NHOM[c] || c)
    : theo === 'kv' ? c : theo === 'thang' ? c.slice(5, 7) + '/' + c.slice(0, 4) : theo === 'tuan' ? 'T. ' + ddmm(c) : ddmm(c);
  const max = ok ? Math.max(1, ...d.hang.flatMap((h) => Object.values(h[2]))) : 1;
  return (
    <>
      <div className="xb-ss-dk">
        <span>So theo</span>
        <div className="xb-seg">{[['ngay', 'Ngày'], ['tuan', 'Tuần'], ['thang', 'Tháng'], ['kenh', 'Kênh'], ['kv', 'Khu vực']].map(([k, t]) =>
          <button key={k} className={theo === k ? 'on' : ''} onClick={() => doi({ ssTheo: k })}>{t}</button>)}</div>
        {cfg.ghim.length ? <>
          <span>Mã đã chọn</span>
          {cfg.ghim.map((mm) => <button key={mm} className="xb-chip on" onClick={() => ghimMa(mm)} title="Bỏ khỏi so sánh">{mm} ×</button>)}
          <button className="xb-chip" onClick={() => doi({ ghim: [] })}>Bỏ chọn hết</button>
        </> : <>
          <span>Số mã dẫn đầu</span>
          <div className="xb-seg">{[10, 20, 40].map((n) => <button key={n} className={cfg.ssTop === n ? 'on' : ''} onClick={() => doi({ ssTop: n })}>{n}</button>)}</div>
        </>}
      </div>
      {!cfg.ghim.length && <p className="xb-ghi">Muốn so các mã tự chọn: mở một sản phẩm rồi bấm “+ So sánh”.</p>}
      {!ok ? <div className="xb-dang">Đang tính…</div> : !d.hang.length ? <Trong /> : (
        <div className="xb-mt-khung">
          <table className="xb-mt">
            <thead><tr><th className="dinh">Sản phẩm</th><th>Tổng</th>{d.cot.map(([c]) => <th key={c}>{nhanCot(c)}</th>)}</tr></thead>
            <tbody>
              {d.hang.map(([mm, t, o]) => (
                <tr key={mm}>
                  <th className="dinh"><button onClick={() => onMo(mm)}><span className="anh"><Anh url={spm[mm]?.[0]} ma={mm} /></span><b>{mm}</b></button></th>
                  <td className="tong">{fmt(t)}</td>
                  {d.cot.map(([c]) => {
                    const v = o[c] || 0;
                    return <td key={c} style={v > 0 ? { background: `rgba(63,182,168,${0.08 + (v / max) * 0.6})` } : undefined}>{v ? fmt(v) : ''}</td>;
                  })}
                </tr>))}
            </tbody>
            <tfoot><tr><th className="dinh">Tổng (mọi mã)</th><td className="tong">{fmt(d.cot.reduce((s, x) => s + Number(x[1]), 0))}</td>
              {d.cot.map(([c, t]) => <td key={c}>{fmt(t)}</td>)}</tr></tfoot>
          </table>
        </div>)}
    </>);
}

// ---------- Một dòng báo cáo (kênh / khu vực): hạng · tên · số · thanh · tăng giảm · sản phẩm bán chạy ----------
// NEW - 3.201.0: giá gọn trên thẻ — 750k · 1,8tr · giá sale: chữ "Sale" viền hồng + giá hồng + giá niêm yết gạch (thẻ TGĐ bỏ giá gạch)
const giaGon = (v) => (v >= 1e6 ? String(Math.round(v / 1e4) / 100).replace('.', ',') + 'tr' : Math.round(v / 1000) + 'k');
function Gia({ p, gon }) {
  if (!p) return null;
  if (p.gia <= 0) return <span className="xb-gia tang">Tặng</span>;
  return (
    <span className={'xb-gia' + (p.sale ? ' sale' : '')}>
      {p.sale && <small>Sale</small>}<b>{giaGon(p.gia)}</b>{p.sale && !gon && <s>{giaGon(p.gny)}</s>}
    </span>);
}

// NEW - 3.200.0: ô tồn 2 ngăn — trái: tồn tại cửa hàng / đội (xanh · cam 1–2 · thẻ "Hết" nền hồng Nón Sơn) │ phải: KV + tồn cả khu vực
function OTon({ ch, kv, nhan }) {
  if (ch === null && kv === null) return null;
  const lop = ch === null ? '' : ch <= 0 ? ' het' : ch <= 2 ? ' it' : '';
  return (
    <i className={'xb-ton' + lop}>
      {ch !== null && <b>{ch <= 0 ? 'Hết' : <>{nhan && <small>Tồn</small>}{fmt(ch)}</>}</b>}
      {kv !== null && <span className={kv <= 0 ? 'khong' : ''}><small>KV</small>{fmt(Math.max(0, kv))}</span>}
    </i>);
}

function DongBc({ hang, ten, phu, sl, sl0, soMa, max, mau, sp, spm, onMo, onRieng, tonMm }) {
  return (
    <div className="xb-bc">
      <div className="xb-bc-d1">
        <span className="hang">{hang}</span>
        <span className="ten"><b>{ten}</b>{phu && <small>{phu}</small>}</span>
        <strong>{fmt(sl)}</strong>
        <span className="d"><Doi sl={sl} sl0={sl0} /></span>
      </div>
      <div className="xb-bc-vach"><u style={{ width: `${(Math.max(0, sl) / max) * 100}%`, background: mau || 'var(--teal)' }} /></div>
      <DaiSp ds={sp} spm={spm} onMo={onMo} tonMm={tonMm} />
      <div className="xb-bc-chan"><span>{fmt(soMa)} mã có bán</span>{onRieng && <button className="xb-lk" onClick={onRieng}>Xem riêng ›</button>}</div>
    </div>);
}

// =====================================================================================================
// MỤC 4 — KÊNH: họ kênh → nhóm → từng tài khoản / đội, kèm sản phẩm bán chạy của từng kênh
// =====================================================================================================
function BcKenh({ d, spm, onMo, onRieng }) {
  const [mo, setMo] = useState({});
  if (!d) return <div className="xb-dang">Đang tính…</div>;
  if (!d.ds.length) return <Trong />;
  const tong = d.tong || 1;
  const ho = HO.map((h) => {
    const dong = d.ds.filter((x) => h.nhom.includes(x[0]));
    return { ...h, dong, sl: dong.reduce((s, x) => s + x[3], 0), sl0: dong.reduce((s, x) => s + x[4], 0) };
  }).filter((h) => h.dong.length).sort((a, b) => b.sl - a.sl);
  const tomTat = ho.map((h) => ({ k: h.k, ten: h.ten, sl: h.sl, sl0: h.sl0, mau: h.mau }));
  return (
    <div className="xb-tq">
      <section className="xb-the">
        <div className="xb-the-dau"><h2>Tỷ trọng các kênh</h2><span className="xb-dem">{fmt(d.tong)} sản phẩm</span></div>
        <DsThanh ds={tomTat} />
      </section>
      {ho.map((h) => {
        const nhom = h.nhom.map((g) => ({ g, dong: h.dong.filter((x) => x[0] === g) })).filter((x) => x.dong.length);
        return (
          <section key={h.k} className="xb-the">
            <div className="xb-the-dau"><h2><i className="cham" style={{ background: h.mau }} />{h.ten}</h2>
              <span className="xb-dem"><b>{fmt(h.sl)}</b> · {Math.round((h.sl / tong) * 100)}% <Doi sl={h.sl} sl0={h.sl0} /></span></div>
            {nhom.map(({ g, dong }) => {
              const k = h.k + g; const het = mo[k] || dong.length <= 6;
              const max = Math.max(1, ...h.dong.map((x) => x[3]));
              const s = dong.reduce((a, x) => a + x[3], 0);
              return (
                <div key={g} className="xb-bc-nhom">
                  {nhom.length > 1 && <h3>{TEN_NHOM[g]}<span>{fmt(s)} sản phẩm · {fmt(dong.length)} {TEN_CON[h.k] || 'kênh'}</span></h3>}
                  <div className="xb-bc-ds">
                    {(het ? dong : dong.slice(0, 6)).map((x, i) => (
                      <DongBc key={x[1]} hang={i + 1} ten={x[2]} phu={h.k === 'tt' && x[1] && x[2] !== '@' + x[1] ? '@' + x[1] : ''} sl={x[3]} sl0={x[4]} soMa={x[5]} max={max} mau={h.mau}
                        sp={x[6]} spm={spm} onMo={onMo} onRieng={() => onRieng(h.dong.length === 1 ? x[0] : x[0] + '|' + x[1])}
                        tonMm={(x[0] === 'ch' || x[0] === 'ds') && d.ton?.m ? (mm) => { const v = d.ton.m[x[1] + '|' + mm]; return v === undefined ? null : v; } : null} />))}
                  </div>
                  {!het && <button className="xb-them" onClick={() => setMo((m) => ({ ...m, [k]: true }))}>Xem thêm {fmt(dong.length - 6)} {TEN_CON[h.k] || 'kênh'}</button>}
                </div>);
            })}
          </section>);
      })}
    </div>);
}

// =====================================================================================================
// MỤC 5 — KHU VỰC: tỉnh / thành mua nhiều, kèm sản phẩm bán chạy của từng nơi
// =====================================================================================================
function BcKhuVuc({ d, spm, onMo, onRieng }) {
  const [het, setHet] = useState(false);
  if (!d) return <div className="xb-dang">Đang tính…</div>;
  const co = d.ds.filter((x) => x[0] !== '');
  const khong = d.ds.find((x) => x[0] === '');
  const tongCo = co.reduce((s, x) => s + x[3], 0);
  if (!co.length) return (
    <div className="xb-trong"><b>Kỳ này chưa có đơn online có địa chỉ</b>
      <span>Khu vực lấy theo tỉnh / thành giao hàng của đơn TikTok, Website, Fanpage và một phần Shopee. Đội sale bán trực tiếp không có tỉnh.</span></div>);
  const mien = MIEN_DS.map((m) => {
    const ds = co.filter((x) => mienCua(x[0]) === m);
    return { k: m, ten: m, sl: ds.reduce((s, x) => s + x[3], 0), sl0: ds.reduce((s, x) => s + x[4], 0), phu: `${ds.length} tỉnh thành` };
  }).filter((x) => x.sl > 0).sort((a, b) => b.sl - a.sl);
  const max = Math.max(1, ...co.map((x) => x[3]));
  const xem = het ? co : co.slice(0, 12);
  return (
    <div className="xb-tq">
      <section className="xb-the">
        <div className="xb-the-dau"><h2>Theo miền</h2><span className="xb-dem">{fmt(tongCo)} sản phẩm có địa chỉ</span></div>
        <DsThanh ds={mien} />
        <p className="xb-ghi">Khu vực = tỉnh / thành giao hàng của đơn online (TikTok, Website, Fanpage, một phần Shopee), đã gộp theo 34 tỉnh thành hiện nay.
          {khong ? ` Còn ${fmt(khong[3])} sản phẩm không có tỉnh: đội sale bán trực tiếp và đơn Shopee bị sàn ẩn địa chỉ.` : ''}</p>
      </section>
      <section className="xb-the">
        <div className="xb-the-dau"><h2>Theo tỉnh / thành</h2><span className="xb-dem">{fmt(co.length)} nơi có đơn</span></div>
        <div className="xb-bc-ds">
          {xem.map((x, i) => (
            <DongBc key={x[0]} hang={i + 1} ten={x[0] === 'Khác' ? 'Khác (địa chỉ không rõ)' : x[0]} phu={`${mienCua(x[0]) && mienCua(x[0]) !== x[0] ? mienCua(x[0]) + ' · ' : ''}${Math.round((x[3] / (tongCo || 1)) * 100)}% tổng`}
              sl={x[3]} sl0={x[4]} soMa={x[5]} max={max} sp={x[6]} spm={spm} onMo={onMo} onRieng={x[0] === 'Khác' ? null : () => onRieng(x[0])} />))}
        </div>
        {!het && co.length > 12 && <button className="xb-them" onClick={() => setHet(true)}>Xem thêm {fmt(co.length - 12)} tỉnh thành</button>}
      </section>
    </div>);
}

function Trong() {
  return <div className="xb-trong"><b>Chưa có lượt bán nào khớp bộ lọc</b><span>Thử chọn khoảng thời gian dài hơn, thêm kênh hoặc bật thêm loại hàng.</span></div>;
}
