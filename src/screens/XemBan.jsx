// =====================================================================================================
// NEW - 3.176 THEO DÕI HÀNG BÁN — giao diện quản trị đặc biệt (tài khoản XEM_BAN · Trần Anh Sơn)
//   Chỉ xem. Không menu, không phân hệ khác. Máy chủ kiểm phiên + quyền nhóm kênh ở mọi lần gọi (SQL 315).
//   Không bao giờ tự đăng xuất: lỗi phiên chỉ hiện thông báo, đăng xuất duy nhất qua menu ⋯ có xác nhận.
//   3 chế độ: Trình tự bán (mỗi sản phẩm bán ra = 1 hình, đúng thứ tự thời gian) · Theo sản phẩm · Thống kê.
// =====================================================================================================
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { sb } from '../lib/supabase.js';
import { DateBox, Sel, isoVN } from '../lib/ui.jsx';

const CFG = 'xb_cfg_v1';
const KY = [['hn', 'Hôm nay'], ['hq', 'Hôm qua'], ['tn', 'Tuần này'], ['th', 'Tháng này'], ['7', '7 ngày'], ['30', '30 ngày'], ['60', '60 ngày'], ['90', '90 ngày'], ['tc', 'Tùy chọn']];
const NG = [['BH', 'Nón bảo hiểm'], ['NV', 'Nón vải'], ['PK', 'Phụ kiện']];
const NG_TEN = Object.fromEntries(NG);
const CHE = [['chuoi', 'Trình tự bán'], ['sp', 'Theo sản phẩm'], ['tk', 'Thống kê']];
const SX_SP = [
  { value: 'nhieu', label: 'Bán nhiều nhất' }, { value: 'it', label: 'Bán ít nhất' }, { value: 'ma', label: 'Theo mã' },
  { value: 'nhom', label: 'Theo nhóm sản phẩm' }, { value: 'gan', label: 'Vừa bán gần nhất' }];
const TK = [['ngay', 'Theo ngày'], ['tuan', 'Theo tuần'], ['thang', 'Theo tháng'], ['ky', 'Toàn kỳ'], ['ss', 'So sánh']];
const MAT = [['nho', 'Nhỏ'], ['vua', 'Vừa'], ['lon', 'Lớn']];
// màu nhận diện nhóm kênh (luôn đi kèm chữ — không dùng màu đơn thuần)
const MAU = { 'tt:KENH': '#E8743B', 'tt:CH': '#2A78D6', 'tt:DOISALE': '#1BAF7A', 'tt:KOL': '#E87BA4', 'tt:KHAC': '#9AA3B2',
  ds: '#0E7C66', 'nh:42': '#D94F2B', 'nh:10': '#6A8EAE', 'nh:41': '#2B4C9B', 'nh:web': '#C9A227', ch: '#7A6A55' };
const NGAN = { 'tt:KENH': 'TikTok công ty', 'tt:CH': 'TikTok cửa hàng', 'tt:DOISALE': 'TikTok đội sale', 'tt:KOL': 'TikTok KOL',
  'tt:KHAC': 'TikTok khác', ds: 'Đội sale', 'nh:42': 'Shopee', 'nh:10': 'Website', 'nh:41': 'Lazada', 'nh:web': 'Fanpage · Zalo', ch: 'Cửa hàng' };
const THU = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];

const fmt = (n) => Number(n || 0).toLocaleString('vi-VN');
const docCfg = () => { try { return JSON.parse(localStorage.getItem(CFG)) || {}; } catch { return {}; } };
const ghiCfg = (c) => { try { localStorage.setItem(CFG, JSON.stringify(c)); } catch { /* trình duyệt chặn lưu — bỏ qua */ } };
const dGio = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit' });
const dNgay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' });
const gio = (ms) => { try { return dGio.format(ms); } catch { return ''; } };
const ngayCua = (ms) => { try { return dNgay.format(ms); } catch { return ''; } };
const themNgay = (iso, n) => { const d = new Date(iso + 'T00:00:00'); d.setDate(d.getDate() + n); return isoVN(d); };
const ddmm = (iso) => (iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) : '');
const nhanNgay = (iso) => { const d = new Date(iso + 'T00:00:00'); return `${THU[d.getDay()]}, ${ddmm(iso)}`; };
const nhanKy = (k, buoc) => buoc === 'thang' ? 'Tháng ' + k.slice(5, 7) + '/' + k.slice(0, 4)
  : buoc === 'tuan' ? 'Tuần ' + ddmm(k) + ' – ' + ddmm(themNgay(k, 6)) : nhanNgay(k);
const boNS = (ma) => String(ma || '').replace(/^NS\d{3}/i, '');

function khoang(c) {
  const t = isoVN();
  switch (c.ky) {
    case 'hq': return [themNgay(t, -1), themNgay(t, -1)];
    case 'tn': { const d = new Date(t + 'T00:00:00'); const lui = (d.getDay() + 6) % 7; return [themNgay(t, -lui), t]; }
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

// ---------- Hình sản phẩm: tải chậm, lỗi / chưa có hình → ô chữ mã ----------
function Anh({ url, ma }) {
  const [loi, setLoi] = useState(false);
  if (!url || loi) return <span className="xb-khong-anh"><b>{ma}</b></span>;
  return <img src={url} alt={ma} loading="lazy" decoding="async" onError={() => setLoi(true)} />;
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

// ---------- Chọn kênh: nhóm + kênh con ----------
function ChonKenh({ ds, con, chon, onDoi, onDong }) {
  const [mo, setMo] = useState({});
  const tatCa = chon.length === 0;            // chưa chọn gì = xem tất cả kênh được cấp
  const co = new Set(chon);
  const conCua = (g) => con?.[g] || [];
  const nhomOn = (g) => co.has(g) || conCua(g).some(([c]) => co.has(g + '|' + c));
  const doiNhom = (g) => {
    if (tatCa) { onDoi([g]); return; }
    const bo = chon.filter((k) => k !== g && !k.startsWith(g + '|'));
    onDoi(nhomOn(g) ? bo : [...bo, g]);
  };
  const doiCon = (g, c) => {
    const k = g + '|' + c;
    if (tatCa) { onDoi([k]); return; }
    let moi;
    if (co.has(g)) moi = [...chon.filter((x) => x !== g), ...conCua(g).filter(([x]) => x !== c).map(([x]) => g + '|' + x)];
    else moi = co.has(k) ? chon.filter((x) => x !== k) : [...chon, k];
    const du = conCua(g).length > 0 && conCua(g).every(([x]) => moi.includes(g + '|' + x));
    if (du) moi = [...moi.filter((x) => !x.startsWith(g + '|')), g];
    onDoi(moi);
  };
  return createPortal(<>
    <div className="xb-kc-nen" onClick={onDong} />
    <div className="xb-kc" role="dialog" aria-label="Chọn kênh" onClick={(e) => e.stopPropagation()}>
      <div className="xb-kc-dau">
        <b>Kênh bán</b>
        <button className={'xb-chip' + (chon.length === 0 ? ' on' : '')} onClick={() => onDoi([])}>Tất cả kênh</button>
      </div>
      <div className="xb-kc-ds">
        {ds.map(([g, ten]) => {
          const cc = conCua(g);
          const mot = tatCa || co.has(g) ? 'du' : cc.some(([c]) => co.has(g + '|' + c)) ? 'mot' : '';
          return (
            <div key={g} className="xb-kc-nhom">
              <div className="xb-kc-hang">
                <button className={'xb-kc-o ' + mot} onClick={() => doiNhom(g)} aria-pressed={!!mot}>
                  <i style={{ background: MAU[g] }} /><span>{ten}</span>
                </button>
                {cc.length > 1 && (
                  <button className="xb-kc-mo" onClick={() => setMo((m) => ({ ...m, [g]: !m[g] }))} aria-expanded={!!mo[g]}>
                    {cc.length} kênh {mo[g] ? '▴' : '▾'}</button>)}
              </div>
              {mo[g] && cc.length > 1 && (
                <div className="xb-kc-con">
                  {cc.map(([c, tenCon, sl]) => (
                    <button key={c} className={'xb-kc-c' + (tatCa || co.has(g) || co.has(g + '|' + c) ? ' on' : '')} onClick={() => doiCon(g, c)}>
                      <span>{tenCon}</span><small>{fmt(sl)}</small>
                    </button>))}
                  <em>Số bán 45 ngày gần nhất</em>
                </div>)}
            </div>);
        })}
      </div>
      <div className="xb-kc-chan"><button className="btn btn-ai" onClick={onDong}>Xong</button></div>
    </div>
  </>, document.body);
}

// ---------- Cột nhỏ (biểu đồ ngày / giờ) ----------
function Cot({ ds, nhan, tieuDe, cao = 92 }) {
  const max = Math.max(1, ...ds.map((x) => x[1]));
  return (
    <div className="xb-cot" style={{ height: cao }} role="img" aria-label={tieuDe}>
      {ds.map(([k, v]) => (
        <div key={k} className="xb-cot-o" title={`${nhan ? nhan(k) : k}: ${fmt(v)}`}>
          <i style={{ height: `${Math.max(2, (v / max) * 100)}%` }} />
        </div>))}
    </div>);
}

// ---------- Chi tiết 1 sản phẩm ----------
function ChiTiet({ token, loc, mm, sp, tenCon, ghim, onGhim, onDong }) {
  const [d, setD] = useState(null);
  const [loi, setLoi] = useState('');
  const [pt, setPt] = useState(false);
  useEffect(() => {
    let song = true;
    setD(null); setLoi('');
    goi('fn_xb_sp', { p_token: token, p_loc: loc, p_mm: mm }).then((x) => { if (song) setD(x); }, (e) => { if (song) setLoi(e.message); });
    return () => { song = false; };
  }, [token, JSON.stringify(loc), mm]);
  useEffect(() => {
    const h = (e) => { if (e.key === 'Escape' && !pt) onDong(); };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  }, [onDong, pt]);
  const m = d?.spm?.[mm] || sp || [];
  const url = m[0];
  const soNgay = d ? Math.max(1, Math.round((new Date(Math.min(new Date(d.den), new Date(d.hn))) - new Date(d.tu)) / 864e5) + 1) : 1;
  const maxK = Math.max(1, ...(d?.kenh || []).map((x) => x[3]));
  const daGhim = ghim.includes(mm);
  return createPortal(
    <div className="xb-ct" onClick={onDong} role="dialog" aria-label={'Lịch sử bán ' + mm}>
      <div className="xb-ct-in" onClick={(e) => e.stopPropagation()}>
        <button className="xb-ct-dong" onClick={onDong} aria-label="Đóng">×</button>
        <div className="xb-ct-dau">
          <button className="xb-ct-anh" onClick={() => url && setPt(true)} aria-label="Xem hình lớn"><Anh url={url} ma={mm} /></button>
          <div className="xb-ct-tt">
            <h2>{mm}</h2>
            {m[3] && <p className="ten">{m[3]}</p>}
            <p className="nhom">{[NG_TEN[m[1]], m[2]].filter(Boolean).join(' · ')}</p>
            <div className="xb-ct-so">
              <div className="xb-kpi"><small>Đã bán trong kỳ</small><b className="lon">{d ? fmt(d.tong) : '…'}</b>
                {d?.tra > 0 && <em>đã trừ {fmt(d.tra)} trả</em>}</div>
              <div className="xb-kpi"><small>Trung bình / ngày</small><b>{d ? (d.tong / soNgay).toLocaleString('vi-VN', { maximumFractionDigits: 1 }) : '…'}</b>
                <em>{d ? `${ddmm(d.tu)} – ${ddmm(d.den)}` : ''}</em></div>
            </div>
            <button className={'xb-chip' + (daGhim ? ' on' : '')} onClick={() => onGhim(mm)}>
              {daGhim ? 'Đang trong danh sách so sánh' : 'Thêm vào so sánh'}</button>
          </div>
        </div>
        {loi && <div className="xb-loi">{loi}</div>}
        {!d && !loi && <div className="xb-dang">Đang tải lịch sử bán…</div>}
        {d && (
          <div className="xb-ct-than">
            <section>
              <h3>Theo ngày</h3>
              {d.ngay.length ? <Cot ds={d.ngay} nhan={nhanNgay} tieuDe="Số bán theo ngày" /> : <p className="xb-mo">Chưa bán trong kỳ</p>}
              <div className="xb-cot-chu"><span>{ddmm(d.ngay[0]?.[0])}</span><span>{ddmm(d.ngay[d.ngay.length - 1]?.[0])}</span></div>
            </section>
            <section>
              <h3>Theo kênh</h3>
              <ul className="xb-ds-kenh">
                {d.kenh.map(([g, c, ten, s]) => (
                  <li key={g + c}><i style={{ background: MAU[g] }} /><span><b>{ten}</b><small>{NGAN[g] || g}</small></span>
                    <em><u style={{ width: `${(Math.max(s, 0) / maxK) * 100}%`, background: MAU[g] }} /></em><strong>{fmt(s)}</strong></li>))}
              </ul>
            </section>
            <section>
              <h3>Theo size</h3>
              <div className="xb-size">{d.size.map(([ma, s]) => <span key={ma}><b>{ma.replace(mm + '-', '') || ma}</b>{fmt(s)}</span>)}</div>
              <h3 style={{ marginTop: 16 }}>Theo giờ trong ngày</h3>
              <Cot ds={Array.from({ length: 24 }, (_, h) => [h, d.gio.find((x) => x[0] === h)?.[1] || 0])} nhan={(h) => h + 'h'} tieuDe="Số bán theo giờ" cao={64} />
              <div className="xb-cot-chu"><span>0h</span><span>12h</span><span>23h</span></div>
            </section>
            <section>
              <h3>Lượt bán gần nhất</h3>
              <ul className="xb-gan">
                {d.gan.map(([ms, g, c, ten, ma, s], i) => (
                  <li key={i} className={s < 0 ? 'tra' : ''}><time>{ddmm(ngayCua(ms))} · {gio(ms)}</time>
                    <span><i style={{ background: MAU[g] }} />{ten || tenCon(g, c)}</span><code>{boNS(ma)}</code><b>{s < 0 ? `trả ${fmt(-s)}` : fmt(s)}</b></li>))}
              </ul>
            </section>
          </div>)}
      </div>
      {pt && url && <PhongTo url={url} ma={mm} ten={m[3]} onDong={() => setPt(false)} />}
    </div>, document.body);
}

// =====================================================================================================
export default function XemBan({ user, dangXuat, capNhat, onThoat }) {
  const token = user.token;
  const [cfg, setCfg] = useState(() => {
    const c = docCfg();
    return { ky: 'hn', tu: '', den: '', kenh: [], ng: ['BH', 'NV'], che: 'chuoi', sxChuoi: 'moi', sxSp: 'nhieu', tk: 'ngay',
      ssTheo: 'ngay', ssTop: 20, ghim: [], mat: 'vua', ...c };
  });
  const doi = (p) => setCfg((c) => { const m = { ...c, ...p }; ghiCfg(m); return m; });
  const [q, setQ] = useState('');
  const [qTre, setQTre] = useState('');
  useEffect(() => { const t = setTimeout(() => setQTre(q.trim()), 350); return () => clearTimeout(t); }, [q]);

  const [tu, den] = khoang(cfg);
  const loc = useMemo(() => ({ tu, den, kenh: cfg.kenh, ng: cfg.ng, q: qTre }), [tu, den, cfg.kenh, cfg.ng, qTre]);
  const khoaLoc = JSON.stringify(loc);

  const spmRef = useRef({});
  const [, setSpmV] = useState(0);
  const napSpm = useCallback((m) => { if (m) { Object.assign(spmRef.current, m); setSpmV((v) => v + 1); } }, []);
  const spm = spmRef.current;

  const [kenh, setKenh] = useState(null);
  const [lanKenh, setLanKenh] = useState(0);        // mỗi lần danh mục kênh về (máy chủ vừa làm mới bảng đệm) → tải lại tổng
  const [tong, setTong] = useState(null);
  const [loi, setLoi] = useState('');
  const [nhacLai, setNhacLai] = useState(0);        // tăng → tải lại tất cả
  const [moKenh, setMoKenh] = useState(false);
  const [moMenu, setMoMenu] = useState(false);
  const [hoiThoat, setHoiThoat] = useState(false);
  const [chiTiet, setChiTiet] = useState(null);
  const [gon, setGon] = useState(false);
  const dauRef = useRef(null);

  // phiên hỏng / mất mạng: KHÔNG đăng xuất — chỉ báo
  const baoLoi = useCallback((e) => {
    const s = String(e?.message || e || '');
    setLoi(/phiên|đăng nhập/i.test(s) ? 'Phiên đăng nhập trên máy này không còn hiệu lực. Nhờ quản trị kiểm tra, hoặc vào menu ⋯ để đăng nhập lại.'
      : /fetch|network|mạng/i.test(s) ? 'Mất kết nối mạng — dữ liệu sẽ tự tải lại khi có mạng.' : s);
  }, []);

  // chiều cao thanh trên → mốc dính cho tiêu đề ngày
  useEffect(() => {
    const el = dauRef.current; if (!el) return undefined;
    const ro = new ResizeObserver(() => document.documentElement.style.setProperty('--xb-dau-h', el.offsetHeight + 'px'));
    ro.observe(el); return () => ro.disconnect();
  }, []);
  useEffect(() => {
    const h = () => setGon(window.scrollY > 40);
    window.addEventListener('scroll', h, { passive: true }); return () => window.removeEventListener('scroll', h);
  }, []);
  useEffect(() => { document.title = 'Theo dõi hàng bán — Nón Sơn'; }, []);

  // danh mục kênh + giờ cập nhật
  useEffect(() => {
    let song = true;
    const tai = () => goi('fn_xb_kenh', { p_token: token }).then((d) => { if (song) { setKenh(d); setLoi(''); setLanKenh((v) => v + 1); } }, (e) => song && baoLoi(e));
    tai();
    const t = setInterval(() => { if (document.visibilityState === 'visible') tai(); }, 5 * 60000);
    return () => { song = false; clearInterval(t); };
  }, [token, nhacLai, baoLoi]);

  // tổng quan kỳ (header + chế độ Theo sản phẩm + Toàn kỳ)
  const lanTong = useRef(0);
  const taiTong = useCallback(async (lan = 0) => {
    const id = ++lanTong.current;
    try {
      const d = await goi('fn_xb_tong', { p_token: token, p_loc: loc });
      if (id !== lanTong.current) return;
      napSpm(d.spm); setTong(d); setLoi('');
      if (d.cho > 0 && lan < 5) setTimeout(() => { if (id === lanTong.current) taiTong(lan + 1); }, 2500);
    } catch (e) { if (id === lanTong.current) baoLoi(e); }
  }, [token, khoaLoc, napSpm, baoLoi]);
  useEffect(() => { setTong(null); taiTong(); }, [taiTong, nhacLai]);
  useEffect(() => { if (lanKenh > 0) taiTong(); }, [lanKenh]);   // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- Trình tự bán ----------
  const [chuoi, setChuoi] = useState({ dong: [], het: false, dang: false });
  const [choMoi, setChoMoi] = useState([]);           // lượt bán mới về khi đang cuộn xa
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
      napSpm(d.spm);
      setChuoi((c) => ({ dong: them ? [...c.dong, ...d.dong] : d.dong, het: d.het, dang: false }));
      if (!them) setChoMoi([]);
    } catch (e) {
      if (id !== lanChuoi.current) return;
      baoLoi(e); setChuoi((c) => ({ ...c, dang: false }));
    }
  }, [token, khoaLoc, moi, napSpm, baoLoi]);
  useEffect(() => { if (cfg.che === 'chuoi') taiChuoi(false); }, [cfg.che, taiChuoi, nhacLai]);

  // lượt bán mới: 2 phút / lần khi đang mở màn
  useEffect(() => {
    if (cfg.che !== 'chuoi') return undefined;
    const t = setInterval(async () => {
      if (document.visibilityState !== 'visible') return;
      taiTong();
      const c = chuoiRef.current;
      if (c.dang || !c.dong.length) return;
      if (!moi && !c.het) return;
      const moc = moi ? c.dong[0] : c.dong[c.dong.length - 1];
      try {
        const d = await goi('fn_xb_chuoi', { p_token: token, p_loc: loc, p_moc: { luc: moc[0], id: moc[1] }, p_huong: 'moi', p_so: 400 });
        if (!d.dong.length) return;
        napSpm(d.spm);
        setMoiId(new Set(d.dong.map((x) => x[1])));
        if (!moi) { setChuoi((x) => ({ ...x, dong: [...x.dong, ...d.dong] })); return; }
        const dao = [...d.dong].reverse();
        if (window.scrollY > 400) setChoMoi((x) => [...dao, ...x]);
        else setChuoi((x) => ({ ...x, dong: [...dao, ...x.dong] }));
      } catch { /* im lặng — lần sau thử lại */ }
    }, 120000);
    return () => clearInterval(t);
  }, [cfg.che, moi, token, khoaLoc, taiTong, napSpm]);

  const xemMoi = () => {
    setChuoi((x) => ({ ...x, dong: [...choMoi, ...x.dong] })); setChoMoi([]);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // ---------- Thống kê ----------
  const [tk, setTk] = useState(null);
  const lanTk = useRef(0);
  useEffect(() => {
    if (cfg.che !== 'tk' || cfg.tk === 'ky') return undefined;
    const id = ++lanTk.current;
    setTk(null);
    const p = cfg.tk === 'ss'
      ? goi('fn_xb_ss', { p_token: token, p_loc: loc, p_theo: cfg.ssTheo, p_mm: cfg.ghim.length ? cfg.ghim : null, p_top: cfg.ssTop })
      : goi('fn_xb_tk', { p_token: token, p_loc: loc, p_buoc: cfg.tk, p_top: 60 });
    p.then((d) => { if (id === lanTk.current) { napSpm(d.spm); setTk(d); } }, (e) => { if (id === lanTk.current) baoLoi(e); });
    return undefined;
  }, [cfg.che, cfg.tk, cfg.ssTheo, cfg.ssTop, cfg.ghim, token, khoaLoc, nhacLai, napSpm, baoLoi]);

  // ---------- tiện ích ----------
  const tenConMap = useMemo(() => {
    const m = {};
    Object.entries(kenh?.con || {}).forEach(([g, ds]) => ds.forEach(([c, ten]) => { m[g + '|' + c] = ten; }));
    return m;
  }, [kenh]);
  const tenCon = useCallback((g, c) => tenConMap[g + '|' + c] || NGAN[g] || g, [tenConMap]);
  const tenNhom = useMemo(() => Object.fromEntries((kenh?.nhom || []).map(([k, t]) => [k, t])), [kenh]);
  const capNhatLuc = useMemo(() => {
    const v = Object.values(kenh?.cap_nhat || {}).filter(Boolean).map((x) => new Date(x).getTime());
    return v.length ? Math.max(...v) : null;
  }, [kenh]);
  const nhanKenh = cfg.kenh.length === 0 ? 'Tất cả kênh'
    : cfg.kenh.length === 1 ? (cfg.kenh[0].includes('|') ? tenConMap[cfg.kenh[0]] || cfg.kenh[0] : tenNhom[cfg.kenh[0]] || cfg.kenh[0])
    : `${cfg.kenh.length} kênh`;
  const ghimMa = (mm) => doi({ ghim: cfg.ghim.includes(mm) ? cfg.ghim.filter((x) => x !== mm) : [...cfg.ghim, mm].slice(-12) });
  const moNgay = (a, b) => { doi({ ky: 'tc', tu: a, den: b, che: 'sp' }); window.scrollTo({ top: 0 }); };

  const soNgay = tong?.so_ngay || 1;
  const tbNgay = tong ? tong.tong / soNgay : 0;

  return (
    <div className={'xb mat-' + cfg.mat} onClick={() => { setMoKenh(false); setMoMenu(false); }}>
      <header className={'xb-dau' + (gon ? ' gon' : '')} ref={dauRef}>
        <div className="xb-dau-in">
          <div className="xb-h1">
            <span className="xb-logo" aria-hidden="true">NS</span>
            <div className="xb-ten"><b>Theo dõi hàng bán</b><small>{kenh?.toi?.ten || user.ten}</small></div>
            <div className="xb-tong" aria-live="polite">
              <span className="so">{tong ? fmt(tong.tong) : '…'}</span>
              <span className="nhan">sản phẩm{tong ? <> · TB <b>{fmt(Math.round(tbNgay))}</b>/ngày · {fmt(tong.so_ma)} mã{tong.tra > 0 ? ` · đã trừ ${fmt(tong.tra)} trả` : ''}</> : ''}</span>
            </div>
            <div className="xb-cn" title="Lần dữ liệu về gần nhất">
              <i />{capNhatLuc ? 'Cập nhật ' + gio(capNhatLuc) : 'Đang kết nối'}
            </div>
            <div className="xb-menu-o" onClick={(e) => e.stopPropagation()}>
              <button className="xb-nut-tron" aria-label="Thêm" onClick={() => setMoMenu((v) => !v)}>⋯</button>
              {moMenu && (
                <div className="xb-menu">
                  <button onClick={() => { setMoMenu(false); setNhacLai((v) => v + 1); }}>Tải lại dữ liệu</button>
                  {onThoat ? <button onClick={onThoat}>Đóng xem trước</button>
                    : <button className="do" onClick={() => { setMoMenu(false); setHoiThoat(true); }}>Đăng xuất</button>}
                </div>)}
            </div>
          </div>
          <div className="xb-h2">
            <div className="xb-che" role="tablist">
              {CHE.map(([k, t]) => <button key={k} role="tab" aria-selected={cfg.che === k} className={cfg.che === k ? 'on' : ''} onClick={() => doi({ che: k })}>{t}</button>)}
            </div>
            <label className="xb-tim">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm mã / tên sản phẩm" aria-label="Tìm mã hoặc tên sản phẩm" />
              {q && <button onClick={() => setQ('')} aria-label="Xoá tìm">×</button>}
            </label>
          </div>
          <div className="xb-h3">
            {KY.map(([k, t]) => <button key={k} className={'xb-chip' + (cfg.ky === k ? ' on' : '')}
              onClick={() => doi(k === 'tc' ? { ky: 'tc', tu: cfg.tu || tu, den: cfg.den || den } : { ky: k })}>{t}</button>)}
            {cfg.ky === 'tc' && <>
              <DateBox value={cfg.tu || tu} onChange={(v) => v && doi({ tu: v, den: v > (cfg.den || den) ? v : (cfg.den || den) })} />
              <DateBox value={cfg.den || den} onChange={(v) => v && doi({ den: v, tu: v < (cfg.tu || tu) ? v : (cfg.tu || tu) })} />
            </>}
          </div>
          <div className="xb-h3">
            <div className="xb-kc-goc" onClick={(e) => e.stopPropagation()}>
              <button className={'xb-chip xb-kc-nut' + (cfg.kenh.length ? ' co' : '')} onClick={() => setMoKenh((v) => !v)} aria-expanded={moKenh}>
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4" /></svg>
                {nhanKenh}</button>
              {moKenh && kenh && <ChonKenh ds={kenh.nhom} con={kenh.con} chon={cfg.kenh} onDoi={(k) => doi({ kenh: k })} onDong={() => setMoKenh(false)} />}
            </div>
            <span className="xb-vach" />
            {NG.map(([k, t]) => {
              const on = cfg.ng.includes(k);
              return <button key={k} className={'xb-chip' + (on ? ' on' : '')} aria-pressed={on}
                onClick={() => doi({ ng: on ? cfg.ng.filter((x) => x !== k) : [...cfg.ng, k] })}>{t}</button>;
            })}
            <span className="xb-vach" />
            {cfg.che === 'chuoi' && <>
              <button className={'xb-chip' + (moi ? ' on' : '')} onClick={() => doi({ sxChuoi: 'moi' })}>Mới nhất trước</button>
              <button className={'xb-chip' + (!moi ? ' on' : '')} onClick={() => doi({ sxChuoi: 'cu' })}>Cũ nhất trước</button>
            </>}
            {cfg.che === 'sp' && <Sel value={cfg.sxSp} onChange={(v) => doi({ sxSp: v })} options={SX_SP} style={{ minWidth: 190 }} />}
            {cfg.che === 'tk' && TK.map(([k, t]) => <button key={k} className={'xb-chip' + (cfg.tk === k ? ' on' : '')} onClick={() => doi({ tk: k })}>{t}</button>)}
            {cfg.che !== 'tk' && <>
              <span className="xb-vach" />
              <div className="xb-mat" role="group" aria-label="Cỡ hình">
                {MAT.map(([k, t]) => <button key={k} className={cfg.mat === k ? 'on' : ''} onClick={() => doi({ mat: k })} title={'Hình ' + t.toLowerCase()}>{t}</button>)}
              </div>
            </>}
          </div>
        </div>
      </header>

      <main className="xb-than">
        {loi && <div className="xb-loi" role="alert">{loi}<button onClick={() => { setLoi(''); setNhacLai((v) => v + 1); }}>Thử lại</button></div>}
        {(tong?.cho > 0) && <div className="xb-dong-bo">Đang đồng bộ dữ liệu mới nhất…</div>}
        {capNhat !== null && capNhat !== undefined && <div className="xb-dong-bo">Có bản cập nhật — tự làm mới sau {capNhat} giây</div>}
        {choMoi.length > 0 && <button className="xb-moi-ve" onClick={xemMoi}>↑ {fmt(choMoi.reduce((s, x) => s + x[6], 0))} lượt bán mới</button>}

        {cfg.che === 'chuoi' && <TrinhTu chuoi={chuoi} spm={spm} moi={moi} moiId={moiId} tong={tong} tenCon={tenCon}
          onThem={() => taiChuoi(true)} onMo={setChiTiet} />}
        {cfg.che === 'sp' && <TheoSp tong={tong} spm={spm} sx={cfg.sxSp} onMo={setChiTiet} />}
        {cfg.che === 'tk' && <ThongKe cfg={cfg} doi={doi} tong={tong}
          tk={tk && (cfg.tk === 'ss' ? (tk.hang && tk.theo === cfg.ssTheo) : tk.buoc === cfg.tk) ? tk : null} spm={spm} tenNhom={tenNhom} onMo={setChiTiet}
          moNgay={moNgay} ghimMa={ghimMa} />}
      </main>

      {chiTiet && <ChiTiet token={token} loc={loc} mm={chiTiet} sp={spm[chiTiet]} tenCon={tenCon} ghim={cfg.ghim} onGhim={ghimMa}
        onDong={() => setChiTiet(null)} />}
      {hoiThoat && createPortal(
        <div className="xb-ct" onClick={() => setHoiThoat(false)}>
          <div className="xb-hoi" onClick={(e) => e.stopPropagation()} role="alertdialog" aria-label="Xác nhận đăng xuất">
            <h3>Đăng xuất khỏi máy này?</h3>
            <p>Tài khoản giữ đăng nhập vĩnh viễn. Chỉ đăng xuất khi muốn đổi máy hoặc đổi tài khoản — sau đó cần nhập lại mật khẩu.</p>
            <div><button className="xb-chip" onClick={() => setHoiThoat(false)}>Ở lại</button>
              <button className="xb-chip do" onClick={dangXuat}>Đăng xuất</button></div>
          </div>
        </div>, document.body)}
    </div>
  );
}

// ---------- Chế độ 1: Trình tự bán ----------
function TrinhTu({ chuoi, spm, moi, moiId, tong, tenCon, onThem, onMo }) {
  const canh = useRef(null);
  useEffect(() => {
    const el = canh.current; if (!el) return undefined;
    const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) onThem(); }, { rootMargin: '1400px 0px' });
    io.observe(el); return () => io.disconnect();
  }, [onThem, chuoi.dong.length]);
  const ngayTong = useMemo(() => Object.fromEntries((tong?.ngay || []).map(([d, s]) => [d, s])), [tong]);
  const phan = useMemo(() => {
    const out = []; let cur = null;
    for (const [ms, id, g, c, ma, mm, sl] of chuoi.dong) {
      const d = ngayCua(ms);
      if (!cur || cur.d !== d) { cur = { d, o: [] }; out.push(cur); }
      // dòng số lượng lớn (vd túi giấy 100 cái): hiện tối đa 24 hình + 1 ô "+ còn lại"
      for (let i = 0; i < Math.min(sl, 24); i += 1) cur.o.push({ k: id + '#' + i, ms, id, g, c, ma, mm, i, n: sl });
      if (sl > 24) cur.o.push({ k: id + '#+', ms, id, g, c, ma, mm, con: sl - 24, n: sl });
    }
    return out;
  }, [chuoi.dong]);
  if (!chuoi.dong.length && !chuoi.dang) return <Trong />;
  return (
    <>
      {phan.map((p) => (
        <section key={p.d} className="xb-ngay">
          <h2 className="xb-ngay-h"><span>{nhanNgay(p.d)}</span>{ngayTong[p.d] !== undefined && <b>{fmt(ngayTong[p.d])} sản phẩm</b>}</h2>
          <div className="xb-luoi">
            {p.o.map((o) => o.con ? (
              <button key={o.k} className="xb-o them" onClick={() => onMo(o.mm)}>+{fmt(o.con)}<br /><small>{boNS(o.ma)} cùng lượt</small></button>
            ) : (
              <button key={o.k} className={'xb-o' + (moiId.has(o.id) ? ' moi' : '')} onClick={() => onMo(o.mm)}
                aria-label={`${boNS(o.ma)} lúc ${gio(o.ms)} — ${tenCon(o.g, o.c)}`}>
                <Anh url={spm[o.mm]?.[0]} ma={o.mm} />
                {o.n > 1 && <em className="xb-o-n">{o.i + 1}/{o.n}</em>}
                <span className="phu"><b>{boNS(o.ma)}</b><span>{gio(o.ms)} · <i style={{ background: MAU[o.g] }} />{tenCon(o.g, o.c)}</span></span>
              </button>))}
          </div>
        </section>))}
      <div ref={canh} className="xb-canh">{chuoi.dang ? 'Đang tải…' : chuoi.het ? (chuoi.dong.length ? (moi ? 'Đã đến lượt bán đầu tiên của kỳ' : 'Đã đến lượt bán mới nhất') : '') : ''}</div>
    </>);
}

// ---------- Chế độ 2: Theo sản phẩm ----------
function TheoSp({ tong, spm, sx, onMo }) {
  const [gioiHan, setGioiHan] = useState(240);
  const canh = useRef(null);
  useEffect(() => { setGioiHan(240); }, [tong, sx]);
  useEffect(() => {
    const el = canh.current; if (!el) return undefined;
    const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) setGioiHan((v) => v + 240); }, { rootMargin: '1200px 0px' });
    io.observe(el); return () => io.disconnect();
  }, [tong]);
  const ds = useMemo(() => {
    const a = [...(tong?.sp || [])];
    const n3 = (mm) => spm[mm]?.[2] || 'Chưa phân nhóm';
    if (sx === 'it') a.sort((x, y) => x[1] - y[1] || x[0].localeCompare(y[0]));
    else if (sx === 'ma') a.sort((x, y) => x[0].localeCompare(y[0], 'vi'));
    else if (sx === 'gan') a.sort((x, y) => (y[2] || 0) - (x[2] || 0));
    else if (sx === 'nhom') a.sort((x, y) => n3(x[0]).localeCompare(n3(y[0]), 'vi') || y[1] - x[1]);
    return a;
  }, [tong, sx, spm]);
  if (!tong) return <div className="xb-dang">Đang tải…</div>;
  if (!ds.length) return <Trong />;
  const max = Math.max(1, ...ds.map((x) => x[1]));
  const the = (x) => {
    const m = spm[x[0]] || [];
    return (
      <button key={x[0]} className="xb-the" onClick={() => onMo(x[0])} aria-label={`${x[0]}: ${fmt(x[1])} sản phẩm`}>
        <span className="anh"><Anh url={m[0]} ma={x[0]} /></span>
        <span className="sl">{fmt(x[1])}</span>
        <span className="duoi"><b>{x[0]}</b><small>{m[2] || NG_TEN[m[1]] || ''}</small>
          <span className="thanh"><i style={{ width: `${(x[1] / max) * 100}%` }} /></span></span>
      </button>);
  };
  const xem = ds.slice(0, gioiHan);
  if (sx === 'nhom') {
    const nhom = []; let cur = null;
    for (const x of xem) {
      const k = spm[x[0]]?.[2] || 'Chưa phân nhóm';
      if (!cur || cur.k !== k) { cur = { k, o: [], s: 0 }; nhom.push(cur); }
      cur.o.push(x); cur.s += x[1];
    }
    return (<>
      {nhom.map((g) => (
        <section key={g.k} className="xb-ngay">
          <h2 className="xb-ngay-h"><span>{g.k}</span><b>{fmt(g.s)} sản phẩm · {g.o.length} mã</b></h2>
          <div className="xb-luoi the">{g.o.map(the)}</div>
        </section>))}
      <div ref={canh} className="xb-canh" />
    </>);
  }
  return (<><div className="xb-luoi the">{xem.map(the)}</div><div ref={canh} className="xb-canh" /></>);
}

// ---------- Chế độ 3: Thống kê ----------
function ThongKe({ cfg, doi, tk, tong, spm, tenNhom, onMo, moNgay, ghimMa }) {
  if (cfg.tk === 'ky') return <ToanKy tong={tong} spm={spm} tenNhom={tenNhom} onMo={onMo} />;
  if (cfg.tk === 'ss') return <SoSanh cfg={cfg} doi={doi} d={tk} spm={spm} tenNhom={tenNhom} onMo={onMo} ghimMa={ghimMa} />;
  if (!tk) return <div className="xb-dang">Đang tính…</div>;
  if (!tk.ky.length) return <Trong />;
  const buoc = tk.buoc;
  const xuoi = [...tk.ky].reverse();
  const tb = tk.ky.reduce((s, x) => s + Number(x[1]), 0) / tk.ky.length;
  return (
    <>
      <div className="xb-the-tk">
        <div className="xb-tk-dau"><b>{TK.find((x) => x[0] === buoc)?.[1]}</b><span>Trung bình {fmt(Math.round(tb))} / {buoc === 'ngay' ? 'ngày' : buoc === 'tuan' ? 'tuần' : 'tháng'}</span></div>
        <Cot ds={xuoi.map((x) => [x[0], Number(x[1])])} nhan={(k) => nhanKy(k, buoc)} tieuDe="Tổng bán theo kỳ" cao={110} />
        <div className="xb-cot-chu"><span>{nhanKy(xuoi[0][0], buoc)}</span><span>{nhanKy(xuoi[xuoi.length - 1][0], buoc)}</span></div>
      </div>
      {tk.ky.map(([k, s, soMa, ds]) => {
        const a = buoc === 'ngay' ? k : k < tk.tu ? tk.tu : k;
        const bRaw = buoc === 'ngay' ? k : buoc === 'tuan' ? themNgay(k, 6) : isoVN(new Date(Number(k.slice(0, 4)), Number(k.slice(5, 7)), 0));
        const b = bRaw > tk.den ? tk.den : bRaw;
        return (
          <section key={k} className="xb-ky">
            <h2 className="xb-ngay-h"><span>{nhanKy(k, buoc)}</span><b>{fmt(s)} sản phẩm · {fmt(soMa)} mã</b></h2>
            <div className="xb-luoi nho">
              {ds.map(([mm, sl]) => (
                <button key={mm} className="xb-o nho" onClick={() => onMo(mm)} aria-label={`${mm}: ${fmt(sl)}`}>
                  <Anh url={spm[mm]?.[0]} ma={mm} /><span className="sl">{fmt(sl)}</span><span className="phu"><b>{mm}</b></span>
                </button>))}
              {soMa > ds.length && <button className="xb-o them" onClick={() => moNgay(a, b)}>+{fmt(soMa - ds.length)} mã<br /><small>xem tất cả</small></button>}
            </div>
          </section>);
      })}
    </>);
}

function ToanKy({ tong, spm, tenNhom, onMo }) {
  if (!tong) return <div className="xb-dang">Đang tính…</div>;
  if (!tong.sp.length) return <Trong />;
  const maxK = Math.max(1, ...tong.kenh.map((x) => x[1]));
  const ngTong = Object.values(tong.ng || {}).reduce((s, v) => s + Math.max(0, v), 0) || 1;
  return (
    <>
      <div className="xb-kpis">
        <div className="xb-kpi"><small>Tổng bán</small><b className="lon">{fmt(tong.tong)}</b><em>{ddmm(tong.tu)} – {ddmm(tong.den)}</em></div>
        <div className="xb-kpi"><small>Trung bình / ngày</small><b className="lon">{fmt(Math.round(tong.tong / tong.so_ngay))}</b><em>{fmt(tong.so_ngay)} ngày</em></div>
        <div className="xb-kpi"><small>Số mã có bán</small><b className="lon">{fmt(tong.so_ma)}</b><em>mã mẹ (gộp size)</em></div>
        <div className="xb-kpi"><small>Khách trả (đội sale)</small><b className="lon">{fmt(tong.tra)}</b><em>đã trừ khỏi tổng</em></div>
      </div>
      <div className="xb-hai">
        <div className="xb-the-tk">
          <div className="xb-tk-dau"><b>Theo kênh</b></div>
          <ul className="xb-ds-kenh">
            {tong.kenh.map(([g, s]) => (
              <li key={g}><i style={{ background: MAU[g] }} /><span><b>{tenNhom[g] || NGAN[g] || g}</b></span>
                <em><u style={{ width: `${(Math.max(0, s) / maxK) * 100}%`, background: MAU[g] }} /></em><strong>{fmt(s)}</strong></li>))}
          </ul>
        </div>
        <div className="xb-the-tk">
          <div className="xb-tk-dau"><b>Theo ngày</b><span>{fmt(tong.ngay.length)} ngày có bán</span></div>
          <Cot ds={tong.ngay} nhan={nhanNgay} tieuDe="Tổng bán theo ngày" cao={110} />
          <div className="xb-cot-chu"><span>{ddmm(tong.ngay[0]?.[0])}</span><span>{ddmm(tong.ngay[tong.ngay.length - 1]?.[0])}</span></div>
          <div className="xb-ng">
            {NG.filter(([k]) => tong.ng?.[k]).map(([k, t]) => (
              <span key={k}><b>{t}</b>{fmt(tong.ng[k])} · {Math.round((Math.max(0, tong.ng[k]) / ngTong) * 100)}%</span>))}
          </div>
        </div>
      </div>
      <section className="xb-ky">
        <h2 className="xb-ngay-h"><span>Dẫn đầu cả kỳ</span><b>{fmt(Math.min(60, tong.sp.length))} / {fmt(tong.sp.length)} mã</b></h2>
        <div className="xb-luoi nho">
          {tong.sp.slice(0, 60).map(([mm, sl]) => (
            <button key={mm} className="xb-o nho" onClick={() => onMo(mm)} aria-label={`${mm}: ${fmt(sl)}`}>
              <Anh url={spm[mm]?.[0]} ma={mm} /><span className="sl">{fmt(sl)}</span><span className="phu"><b>{mm}</b></span>
            </button>))}
        </div>
      </section>
    </>);
}

function SoSanh({ cfg, doi, d, spm, tenNhom, onMo, ghimMa }) {
  const theo = cfg.ssTheo;
  const nhanCot = (c) => theo === 'kenh' ? (NGAN[c] || tenNhom[c] || c) : theo === 'thang' ? c.slice(5, 7) + '/' + c.slice(0, 4) : theo === 'tuan' ? 'T. ' + ddmm(c) : ddmm(c);
  const max = d ? Math.max(1, ...d.hang.flatMap((h) => Object.values(h[2]))) : 1;
  return (
    <>
      <div className="xb-ss-dk">
        <span>So sánh theo</span>
        {[['ngay', 'Ngày'], ['tuan', 'Tuần'], ['thang', 'Tháng'], ['kenh', 'Kênh']].map(([k, t]) =>
          <button key={k} className={'xb-chip' + (theo === k ? ' on' : '')} onClick={() => doi({ ssTheo: k })}>{t}</button>)}
        <span className="xb-vach" />
        {cfg.ghim.length ? <>
          <span>Mã đã chọn</span>
          {cfg.ghim.map((mm) => <button key={mm} className="xb-chip on" onClick={() => ghimMa(mm)} title="Bỏ khỏi so sánh">{mm} ×</button>)}
          <button className="xb-chip" onClick={() => doi({ ghim: [] })}>Bỏ chọn hết</button>
        </> : <>
          <span>Số mã dẫn đầu</span>
          {[10, 20, 40].map((n) => <button key={n} className={'xb-chip' + (cfg.ssTop === n ? ' on' : '')} onClick={() => doi({ ssTop: n })}>{n}</button>)}
          <em className="xb-goi-y">Mở 1 sản phẩm → “Thêm vào so sánh” để so các mã tự chọn</em>
        </>}
      </div>
      {!d ? <div className="xb-dang">Đang tính…</div> : !d.hang.length ? <Trong /> : (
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
            <tfoot><tr><th className="dinh">Tổng cột (mọi mã)</th><td className="tong">{fmt(d.cot.reduce((s, x) => s + Number(x[1]), 0))}</td>
              {d.cot.map(([c, t]) => <td key={c}>{fmt(t)}</td>)}</tr></tfoot>
          </table>
        </div>)}
    </>);
}

function Trong() {
  return <div className="xb-trong"><b>Chưa có lượt bán nào khớp bộ lọc</b><span>Thử chọn khoảng thời gian dài hơn, thêm kênh hoặc bỏ lọc ngành.</span></div>;
}
