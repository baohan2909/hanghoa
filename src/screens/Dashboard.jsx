import { useEffect, useRef, useState } from 'react';
import { sb } from '../lib/supabase.js';
import { useApp } from '../App.jsx';
import { IcRefresh, IcAlert, IcClock, IcBox, IcPulse } from '../lib/icons.jsx';

const fmtN = (n) => n == null ? '—' : Number(n).toLocaleString('vi');
const CO_TEN = { KHO_CON: 'kho còn, nơi bán hết', SAP_HET: 'sắp hết', NAM_IM: 'nằm im',
  DON_CHO: 'dồn một chỗ', CHUA_BAN: 'chưa bán' };
const fmtTr = (n) => { const v = Number(n) || 0; return v >= 1e6 ? (v / 1e6).toFixed(v % 1e6 ? 1 : 0).replace('.', ',') + ' triệu' : fmtN(v); };

/* Ảnh sản phẩm: rê chuột phóng to, bấm xem toàn màn hình */
const THU = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
const fmtNgay = (d) => d ? String(d).slice(8, 10) + '/' + String(d).slice(5, 7) : '—';
const iso = (d) => d.toISOString().slice(0, 10);   // Date -> 'YYYY-MM-DD'
// Nhập TIỀN trực tiếp (VNĐ), hiển thị có dấu chấm: 1.500.000
const soThô = (s) => String(s ?? '').replace(/\D/g, '');
const fmtTien = (s) => { const d = soThô(s); return d ? Number(d).toLocaleString('vi-VN') : ''; };

function AnhSP({ url, ten, onMo }) {
  const boc = useRef(null);
  const [pos, setPos] = useState(null);   // {left, top} — hiện ảnh to NGAY TRÊN ảnh gốc
  if (!url) return <span className="tqa tqa-trong"><IcBox /></span>;
  const vao = () => {
    const el = boc.current; if (!el) return;
    const r = el.getBoundingClientRect();
    setPos({ left: r.left + r.width / 2, top: r.top });   // giữa-trên ảnh gốc (toạ độ màn hình)
  };
  return (
    <span className="tqa-boc" ref={boc} onMouseEnter={vao} onMouseLeave={() => setPos(null)}>
      <img className="tqa" src={url} alt="" loading="lazy" onClick={() => onMo(url, ten)}
        onError={(e) => { e.target.style.visibility = 'hidden'; }} />
      {pos && (
        <span className="tqa-to" style={{ left: pos.left, top: pos.top }}>
          <img src={url} alt="" />
        </span>
      )}
    </span>
  );
}

// Lớp phủ hộp thoại — khung gắn style thẳng vào thẻ (không phụ thuộc file CSS),
// tiêu đề gradient thương hiệu + glow, vùng nội dung tự cuộn không hở khe
function LopPhu({ onClose, rong = 1000, tieuDe, phu, children }) {
  return (
    <div onClick={onClose} style={{
      position: 'fixed', top: 0, right: 0, bottom: 0, left: 0, zIndex: 3000,
      background: 'rgba(20,18,14,.55)', display: 'flex', alignItems: 'center',
      justifyContent: 'center', padding: 24 }}>
      <div onClick={(e) => e.stopPropagation()} style={{
        background: '#fff', borderRadius: 16, width: `min(${rong}px, 96vw)`,
        maxHeight: '88vh', display: 'flex', flexDirection: 'column', overflow: 'hidden',
        boxShadow: '0 20px 60px rgba(20,33,58,.3)' }}>
        <div className="lp-dau">
          <div><b>{tieuDe}</b>{phu && <div className="lp-phu">{phu}</div>}</div>
          <button className="lp-dong" onClick={onClose} aria-label="Đóng">✕</button>
        </div>
        <div className="lp-cuon">{children}</div>
      </div>
    </div>
  );
}
function ChoTai({ chu = 'Đang tải…' }) {
  return (
    <div className="lp-cho">
      <i /><span>{chu}</span>
      <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 9, marginTop: 4 }}>
        <div className="lp-sk" /><div className="lp-sk" style={{ width: '86%' }} />
        <div className="lp-sk" style={{ width: '92%' }} />
      </div>
    </div>
  );
}

function Delta({ nay, truoc, nhan }) {
  if (!truoc) return <span className="tq-ghi">{nhan}</span>;
  const pct = Math.round(((nay - truoc) / truoc) * 100);
  return (
    <span className={'tq-delta ' + (pct > 3 ? 'tang' : pct < -3 ? 'giam' : 'bang')}>
      {pct > 0 ? '▲' : pct < 0 ? '▼' : '='} {Math.abs(pct)}% <i>{nhan}</i>
    </span>
  );
}

/* Biểu đồ 14 ngày — số nằm TRONG cột, tổng ở trên */
function Chart({ data }) {
  if (!data?.length) return null;
  const W = 760, H = 230, PAD = 30, BW = (W - PAD * 2) / data.length;
  const max = Math.max(...data.map((d) => d.bh + d.nv), 1);
  const nhieu = data.length > 20;                       // nhiều ngày -> chữ nhỏ, nhãn thưa
  const buoc = data.length > 60 ? 7 : data.length > 30 ? 3 : data.length > 20 ? 2 : 1;
  const yTb = (v) => H - (v / max) * H * 0.84;
  const duong = data.map((d, i) => `${PAD + i * BW + BW / 2},${yTb(d.tb7 ?? (d.bh + d.nv))}`).join(' ');
  return (
    <svg viewBox={`0 0 ${W} ${H + 38}`} className="tq-chart" preserveAspectRatio="xMidYMid meet">
      {[0.5, 1].map((p) => (
        <line key={p} x1={PAD} x2={W - PAD} y1={H - H * p * 0.84} y2={H - H * p * 0.84} className="tq-grid" />
      ))}
      {data.map((d, i) => {
        const tong = d.bh + d.nv;
        const hB = (d.bh / max) * H * 0.84, hN = (d.nv / max) * H * 0.84;
        const x = PAD + i * BW + BW * 0.14, w = BW * 0.72;
        const cuoi = i === data.length - 1;
        return (
          <g key={d.ngay}>
            <title>{d.ngay}: {fmtN(tong)} sp — mũ bảo hiểm {fmtN(d.bh)}, nón vải {fmtN(d.nv)}</title>
            {d.nv > 0 && <rect x={x} y={H - hB - hN} width={w} height={Math.max(hN, 2)} rx={3} className="tq-bar-nv" />}
            {d.bh > 0 && <rect x={x} y={H - hB} width={w} height={Math.max(hB, 2)} rx={3}
              className={'tq-bar' + (cuoi ? ' nay' : '')} />}
            {tong > 0 && !nhieu && <text x={x + w / 2} y={H - hB - hN - 6} className="tq-bar-tong" textAnchor="middle">{fmtN(tong)}</text>}
            {hB > 18 && !nhieu && <text x={x + w / 2} y={H - hB / 2 + 4} className="tq-bar-so" textAnchor="middle">{fmtN(d.bh)}</text>}
            {hN > 18 && !nhieu && <text x={x + w / 2} y={H - hB - hN / 2 + 4} className="tq-bar-so nv" textAnchor="middle">{fmtN(d.nv)}</text>}
            {i % buoc === 0 && <text x={x + w / 2} y={H + 15} className="tq-truc" textAnchor="middle">{d.ngay.slice(8, 10)}/{d.ngay.slice(5, 7)}</text>}
          </g>
        );
      })}
      <polyline points={duong} className="tq-tb7" />
      <rect x={PAD} y={H + 26} width={10} height={10} rx={3} className="tq-bar" />
      <text x={PAD + 15} y={H + 35} className="tq-truc">Nón bảo hiểm</text>
      <rect x={PAD + 100} y={H + 26} width={10} height={10} rx={3} className="tq-bar-nv" />
      <text x={PAD + 115} y={H + 35} className="tq-truc">Nón vải</text>
      <line x1={PAD + 180} x2={PAD + 200} y1={H + 31} y2={H + 31} className="tq-tb7" />
      <text x={PAD + 205} y={H + 35} className="tq-truc">Trung bình 7 ngày</text>
    </svg>
  );
}

// ===== KHỐI THEO DÕI SẢN PHẨM (lưu mã quan tâm theo tài khoản) =====
function TheoDoiSP({ nguoi, onXem, onLoc }) {
  const [ds, setDs] = useState(null);          // danh sách mã đang theo dõi
  const [q, setQ] = useState('');              // ô nhập/tìm mã
  const [goiY, setGoiY] = useState([]);        // gợi ý autocomplete
  const [mo, setMo] = useState(false);         // đang mở dropdown gợi ý
  const timer = useRef(null);

  const taiDs = async () => {
    const { data } = await sb.rpc('fn_td_ds', { p_nguoi: nguoi });
    setDs(data || []);
  };
  useEffect(() => { taiDs(); }, []);   // eslint-disable-line

  const timGoiY = (v) => {
    setQ(v); setMo(true);
    clearTimeout(timer.current);
    if (v.trim().length < 2) { setGoiY([]); return; }
    timer.current = setTimeout(async () => {
      const { data } = await sb.rpc('fn_td_goi_y', { p_tu: v, p_gioi_han: 12 });
      setGoiY(data || []);
    }, 220);
  };
  const them = async (ma) => {
    await sb.rpc('fn_td_luu', { p_nguoi: nguoi, p_ma: ma });
    setQ(''); setGoiY([]); setMo(false); taiDs();
  };
  const xoa = async (ma, e) => {
    e.stopPropagation();
    await sb.rpc('fn_td_xoa', { p_nguoi: nguoi, p_ma: ma }); taiDs();
  };
  const batTg = async (r, e) => {
    e.stopPropagation();
    await sb.rpc('fn_td_bat_tg', { p_nguoi: nguoi, p_ma: r.ma, p_bat: !r.bao_tg }); taiDs();
  };

  return (
    <div className="td-khu">
      <div className="td-dau">
        <div className="td-tit">Mã đang quan tâm
          <span className="td-tit-phu">lưu riêng theo tài khoản — còn đó khi mở lại · bấm thẻ xem lịch sử bán</span></div>
        <div className="td-o">
          <input value={q} placeholder="Gõ mã để thêm (vd MC037 gom cả dòng, hoặc MC037-DN1 một màu)"
            onChange={(e) => timGoiY(e.target.value)}
            onFocus={() => setMo(true)}
            onBlur={() => setTimeout(() => setMo(false), 180)} />
          {mo && goiY.length > 0 && (
            <div className="td-goiy">
              {goiY.map((g) => (
                <div key={g.ma + g.la_dong} className="td-gy-o" onMouseDown={() => them(g.ma)}>
                  <span className="td-gy-anh">{g.hinh_url ? <img src={g.hinh_url} alt="" /> : <IcBox />}</span>
                  <div className="td-gy-tt">
                    <b>{g.ma}</b>
                    {g.la_dong
                      ? <span className="td-gy-dong">cả dòng · {g.so_bien_the} màu</span>
                      : <span className="td-gy-mau">một màu</span>}
                  </div>
                  <span className="td-gy-them">+ Thêm</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {ds === null ? <ChoTai chu="Đang tải danh sách theo dõi…" />
        : ds.length === 0 ? (
          <div className="td-trong">Chưa theo dõi mã nào. Gõ mã ở ô trên để bắt đầu.</div>
        ) : (
          <div className="td-luoi">
            {ds.map((r) => (
              <div key={r.ma} className="td-the" onClick={() => onXem(r.ma)}
                title="Bấm xem chi tiết từng màu + cửa hàng đã bán">
                <button className={'td-tg' + (r.bao_tg ? ' on' : '')} onClick={(e) => batTg(r, e)}
                  title={r.bao_tg ? 'Đang báo Telegram khi có lượt bán — bấm để tắt' : 'Bấm để bật báo Telegram khi có lượt bán'}>
                  {r.bao_tg ? '🔔' : '🔕'}</button>
                <button className="td-xoa" onClick={(e) => xoa(r.ma, e)} title="Bỏ theo dõi">×</button>
                <div className="td-the-anh">{r.hinh_url ? <img src={r.hinh_url} alt="" loading="lazy"
                  onError={(e) => { e.target.style.display = 'none'; }} /> : <IcBox />}</div>
                <div className="td-the-tt">
                  <div className="td-the-ma">{r.ma}</div>
                  <div className="td-the-ten">{r.ten_sp}</div>
                  <div className="td-the-so">
                    <span title="Bán 30 ngày"><b>{fmtN(r.ban_30)}</b> bán</span>
                    <span title="Tồn cửa hàng"><b>{fmtN(r.ton)}</b> tồn</span>
                    <span title="Số cửa hàng đang có"><b>{r.so_ch}</b> CH</span>
                    {r.so_bien_the > 1 && <span className="td-mau">{r.so_bien_the} màu</span>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
    </div>
  );
}

export default function Dashboard({ chonTab = () => {} }) {
  const { user, baoToast } = useApp();
  const [d, setD] = useState(null);
  const [luc, setLuc] = useState(null);
  const [tai, setTai] = useState(false);
  const [anh, setAnh] = useState(null);
  const [modal, setModal] = useState(null);      // { loai, ds }
  const [tdCt, setTdCt] = useState(null);        // chi tiết mã theo dõi: null | 'dang' | {..}
  const [cu, setCu] = useState(false);          // số liệu đang là bản cache cũ
  const [loi, setLoi] = useState(null);
  const [sp, setSp] = useState(null);           // khối sản phẩm: null | 'dang' | {..}
  const [chuoi, setChuoi] = useState(null);     // khối chuỗi giao hàng
  const [bd, setBd] = useState(null);           // dữ liệu biểu đồ theo p_ngay
  const [soNgay, setSoNgay] = useState(30);
  const [ho, setHo] = useState(null);           // modal lỗ hổng: {ten, ds}
  const [cc, setCc] = useState(null);           // khối hàng cao cấp
  const [ccLoc, setCcLoc] = useState(null);     // nhóm cảnh báo đang xem
  const [ccDs, setCcDs] = useState(null);       // danh sách đầy đủ của nhóm
  const [ccMa, setCcMa] = useState(null);       // modal phân bổ 1 mã
  const [ccList, setCcList] = useState(null);   // hàng cao cấp theo KHOẢNG NGÀY (lưới ảnh)
  const [ccTu, setCcTu] = useState(iso(new Date(Date.now() - 29 * 864e5)));
  const [ccDen, setCcDen] = useState(iso(new Date()));
  const [bg, setBg] = useState(null);           // bán hôm nay theo giờ tương đương
  const [maCache, setMaCache] = useState({});   // loai -> danh sách (mở lần 2 là tức thì)
  const [rtAll, setRtAll] = useState(null);     // TOÀN BỘ lượt bán 24h (tải 1 lần, lọc tại chỗ)
  const [rtLoai, setRtLoai] = useState('');     // '' tất cả | 'BH' | 'NV'
  const [rtQ, setRtQ] = useState('');           // ô gõ tìm mã (lọc client)
  const [rtMoGy, setRtMoGy] = useState(false);
  const [rtCo, setRtCo] = useState(3);          // cỡ ảnh lưới 1..5
  const [rtCap, setRtCap] = useState(null);     // thời điểm cập nhật gần nhất
  const [nhip, setNhip] = useState(0);          // nhịp 30s để tính "X phút trước"
  const rtBangRef = useRef(null);               // cuộn lưới về đầu khi đổi lọc
  const [ng, setNg] = useState(null);           // ngưỡng giá đang đặt
  const [ngTu, setNgTu] = useState(''); const [ngDen, setNgDen] = useState('');
  const [moiKhoa, setMoiKhoa] = useState(new Set());   // dòng vừa xuất hiện -> nhấp nháy
  const [kg, setKg] = useState(null);           // nhịp bán theo khung giờ

  // Mỗi khối nạp ĐỘC LẬP: khối nào lỗi chỉ khối đó báo lỗi, các khối khác vẫn hiện.
  const nap = async (im) => {
    if (!im) setTai(true);
    const { data, error } = await sb.rpc('fn_tq_doc', { p_khoi: 'tong_quan', p_han_giay: 300 });
    if (error) setLoi(error.message);
    else if (data?.du_lieu) {
      setD(data.du_lieu); setLuc(data.tinh_luc ? new Date(data.tinh_luc) : new Date());
      setCu(!!data.cu); setLoi(data.loi || null);
    } else setLoi(data?.loi || 'Không lấy được số liệu');
    setTai(false);
  };
  const napSP = async () => {
    setSp('dang');
    const { data, error } = await sb.rpc('fn_tq_doc', { p_khoi: 'san_pham', p_han_giay: 300 });
    setSp(error ? { loi: error.message } : (data?.du_lieu ? { ...data.du_lieu, _cu: data.cu } : { loi: data?.loi || 'Chưa có số liệu' }));
  };
  const napCC = async () => {
    setCc('dang');
    const { data, error } = await sb.rpc('fn_tq_doc', { p_khoi: 'cao_cap', p_han_giay: 300 });
    setCc(error ? { loi: error.message } : (data?.du_lieu || { loi: data?.loi || 'Chưa có số liệu' }));
  };
  // Hàng cao cấp theo KHOẢNG NGÀY anh chọn (lưới ảnh như Mã mới)
  const napCCNgay = async (tu, den) => {
    setCcList(null);
    const { data } = await sb.rpc('fn_tq_cao_cap_ngay', { p_tu: tu, p_den: den, p_gioi_han: 60 });
    setCcList(data || []);
  };
  // Bấm thẻ cảnh báo -> lấy ĐỦ danh sách nhóm đó (không giới hạn dòng)
  const xemNhom = async (ma, ten) => {
    if (ccLoc?.ma === ma) { setCcLoc(null); setCcDs(null); return; }
    setCcLoc({ ma, ten }); setCcDs(null);
    const { data } = await sb.rpc('fn_tq_cao_cap_nhom', { p_co: ma });
    setCcDs(data || []);
  };
  const xemPhanBo = async (r) => {
    setCcMa({ sp: r, ds: null });
    const { data } = await sb.rpc('fn_tq_cao_cap_ch', { p_barcode: r.barcode });
    setCcMa({ sp: r, ds: data || [] });
  };

  // Chi tiết 1 mã: các màu (biến thể) + LỊCH SỬ BÁN theo ngày (bảng to, sort)
  const [tdSort, setTdSort] = useState({ col: 'ngay', dir: 'desc' });
  const [tdTu, setTdTu] = useState(iso(new Date(Date.now() - 29 * 864e5)));
  const [tdDen, setTdDen] = useState(iso(new Date()));
  const xemTd = async (ma) => {
    setTdCt('dang');
    const [ct, ls] = await Promise.all([
      sb.rpc('fn_td_chi_tiet', { p_ma: ma }),
      sb.rpc('fn_td_lich_su', { p_ma: ma, p_tu: tdTu, p_den: tdDen, p_gioi_han: 500 }),
    ]);
    setTdCt({ ...(ct.data || { ma, bien_the: [], cua_hang: [] }), ma, lich_su: ls.data || [] });
  };
  const taiLichSu = async (ma, tu, den) => {
    const { data } = await sb.rpc('fn_td_lich_su', { p_ma: ma, p_tu: tu, p_den: den, p_gioi_han: 500 });
    setTdCt((c) => c && c !== 'dang' ? { ...c, lich_su: data || [] } : c);
  };

  const napChuoi = async () => {
    setChuoi('dang');
    const { data, error } = await sb.rpc('fn_tq_doc', { p_khoi: 'chuoi', p_han_giay: 300 });
    setChuoi(error ? { loi: error.message } : (data?.du_lieu ? data.du_lieu : { loi: data?.loi || 'Chưa có số liệu' }));
  };
  // Lấy MỘT lần 90 ngày rồi cắt tại chỗ -> bấm 14/30/90 đổi tức thì, không gọi lại server.
  const napBieuDo = async () => {
    setBd(null);
    const { data } = await sb.rpc('fn_tq_doc', { p_khoi: 'bieu_do', p_han_giay: 300 });
    setBd(data?.du_lieu || []);
  };
  useEffect(() => {
    nap(); napSP(); napCC(); napCCNgay(ccTu, ccDen); napChuoi(); napBieuDo();
    const t = setInterval(() => nap(true), 120000);
    return () => clearInterval(t);
  }, []);   // eslint-disable-line

  const taiMa = async (loai) => {
    if (maCache[loai]) return maCache[loai];
    const { data } = await sb.rpc('fn_tq_ma_van_de', { p_loai: loai });
    setMaCache((m) => ({ ...m, [loai]: data || [] }));
    return data || [];
  };
  const moMa = async (loai) => {
    setModal({ loai, ds: maCache[loai] || null });
    if (!maCache[loai]) { const ds = await taiMa(loai); setModal({ loai, ds }); }
  };
  // ===== BẢNG TIN HÀNG VỪA BÁN — tải MỘT LẦN, mọi bộ lọc chạy tại chỗ =====
  const taiRt = async (im) => {
    const a = await sb.rpc('fn_rt_ban_24h', { p_so: 800 });
    if (a.error) return;               // lỗi mạng -> GIỮ dữ liệu cũ, không xoá về 0
    const ds = a.data || [];
    setRtAll((cu) => {
      if (cu && !im) {
        const da = new Set(cu.map((x) => x.khoa));
        const moi = ds.filter((x) => !da.has(x.khoa)).map((x) => x.khoa);
        if (moi.length) { setMoiKhoa(new Set(moi)); setTimeout(() => setMoiKhoa(new Set()), 2600); }
      }
      return ds;
    });
    setRtCap(new Date());
  };
  const luuNguong = async () => {
    const tu = soThô(ngTu) === '' ? null : Number(soThô(ngTu));
    const den = soThô(ngDen) === '' ? null : Number(soThô(ngDen));
    const { data, error } = await sb.rpc('fn_rt_nguong_luu', { p_tu: tu, p_den: den, p_bat: true });
    if (error) { baoToast('Lỗi lưu ngưỡng: ' + error.message); return; }
    setNg(data); baoToast('Đã lưu ngưỡng giá làm mặc định');
  };

  useEffect(() => {
    sb.rpc('fn_rt_nguong_doc').then(({ data }) => {
      setNg(data || null);
      if (data?.tu != null) setNgTu(String(data.tu));
      if (data?.den != null) setNgDen(String(data.den));
    });
    taiRt(true);
    sb.rpc('fn_tq_khung_gio_cache').then(({ data }) => setKg(data || null));
    // Tự cập nhật hàng vừa bán mỗi 5 phút; nhịp 30s để hiện "X phút trước"
    const t = setInterval(() => { taiRt(false); }, 300000);
    const tn = setInterval(() => setNhip((x) => x + 1), 30000);
    const t2 = setInterval(() => {
      sb.rpc('fn_tq_khung_gio_cache').then(({ data }) => setKg(data || null));
    }, 300000);
    return () => { clearInterval(t); clearInterval(tn); clearInterval(t2); };
  }, []);   // eslint-disable-line

  // LỌC TẠI CHỖ — tức thì, không gọi server
  const rtHien = (() => {
    if (!rtAll) return null;
    const tu = soThô(ngTu) === '' ? 0 : Number(soThô(ngTu));
    const den = soThô(ngDen) === '' ? Infinity : Number(soThô(ngDen));
    const q = (rtQ || '').trim().toLowerCase();
    return rtAll.filter((r) =>
      (!rtLoai || r.nganh === rtLoai) &&
      (!q || (r.dong || '').toLowerCase() === q                       // đúng dòng (vd MC037)
          || (r.dong || '').toLowerCase().startsWith(q)               // đang gõ dở tên dòng
          || (r.ma_tham_chieu || '').toLowerCase().startsWith(q)      // mã đầy đủ MC037-DN1
          || (r.barcode || '').toLowerCase() === q
          || (r.sku || '').toLowerCase() === q) &&
      ((r.gia || 0) >= tu && (r.gia || 0) <= den));
  })();
  // Gợi ý tức thì TỪ dữ liệu đã tải (không gọi server) — theo DÒNG, kèm số màu
  const rtGy = (() => {
    const q = (rtQ || '').trim().toLowerCase();
    if (!rtAll || q.length < 1) return [];
    const m = new Map();
    for (const r of rtAll) {
      const dong = r.dong || '';
      if (!dong.toLowerCase().startsWith(q)) continue;
      if (!m.has(dong)) m.set(dong, { ma: dong, so_mau: new Set(), hinh: r.hinh_url, nganh: r.nganh, so_luot: 0 });
      const o = m.get(dong); o.so_mau.add(r.ma_tham_chieu); o.so_luot++;
      if (!o.hinh && r.hinh_url) o.hinh = r.hinh_url;
    }
    return [...m.values()].map((o) => ({ ...o, so_mau: o.so_mau.size }))
      .sort((a, b) => b.so_luot - a.so_luot).slice(0, 8);
  })();
  const rtTt = rtHien ? {
    so_cai: rtHien.reduce((t, r) => t + (r.so_luong || 0), 0),
    so_luot: rtHien.length,
    so_ch: new Set(rtHien.map((r) => r.ma_ch)).size,
    moi_nhat: rtHien.reduce((m, r) => r.phut_truoc != null && (m == null || r.phut_truoc < m) ? r.phut_truoc : m, null),
  } : null;
  // Đổi bộ lọc -> cuộn lưới về đầu để thấy kết quả mới ngay
  useEffect(() => {
    if (rtBangRef.current) rtBangRef.current.scrollLeft = 0;
  }, [rtLoai, rtQ, ngTu, ngDen]);

  // Bán theo giờ tương đương + nạp trước 2 danh sách để bấm là mở ngay
  useEffect(() => {
    sb.rpc('fn_tq_ban_gio_cache').then(({ data }) => setBg(data || null));
    const t = setTimeout(() => { taiMa('CHAY'); taiMa('HET'); }, 1200);
    return () => clearTimeout(t);
  }, []);   // eslint-disable-line

  if (!d) return (
    <>
      <div className="cmdbar"><div className="cmd-title"><h2>Tổng quan hàng hóa</h2><p>Đang tải…</p></div></div>
      <div className="card" style={{ padding: 40, textAlign: 'center', color: 'var(--ink-2)' }}>Đang tổng hợp…</div>
    </>
  );

  const hn = d.hom_nay || {}, ct = d.cung_thu || {}, th = d.thieu || {},
        li = d.lich || {}, kc = d.kc || {}, cl = d.cldn || {};
  const chuaGui = Math.max((li.so_lich || 0) - (li.da_gui || 0) - (li.kdn || 0), 0);
  const heThongOK = !(d.sync || []).some((s) => s.tt === 'LOI') && !(d.doi_soat || []).some((x) => !x.khop);

  return (
    <>
      <div className="cmdbar">
        <div className="cmd-title">
          <h2>Tổng quan hàng hóa</h2>
          <p>Hàng có đủ không · thiếu ở đâu · mã nào đang có vấn đề</p>
        </div>
        <div className="cmd-row">
          <span className="hd-gio"><IcClock /> số liệu lúc {luc ? luc.toLocaleTimeString('vi', { hour: '2-digit', minute: '2-digit' }) : ''}
            {cu ? ' · bản lưu' : ''}</span>
          <button className="btn-hd" onClick={() => { nap(); napSP(); napCC(); napCCNgay(ccTu, ccDen); napChuoi(); napBieuDo(); }} disabled={tai}>
            <IcRefresh /> {tai ? 'Đang tải…' : 'Làm mới'}
          </button>
        </div>
      </div>

      {/* ===== TẦNG 1: NHỊP BÁN HÔM NAY + CẢNH BÁO HÀNG ===== */}
      <div className="tq-kpi4">
        <div className="tq-lon">
          <div className="tq-lon-nhan">Bán hôm nay</div>
          <div className="tq-lon-so">{fmtN(bg?.nay?.tong ?? hn.tong)}<i>sp</i></div>
          {bg?.theo_gio
            ? <Delta nay={bg.nay.tong} truoc={bg.truoc.tong} nhan={`so cùng thứ tuần trước · đến ${bg.gio}`} />
            : bg && bg.truoc_ca_ngay > 0
              ? <div className="tq-ghi" style={{ marginTop: 3 }}>
                  {THU[new Date().getDay()]} tuần trước cả ngày: <b style={{ color: 'var(--ink)' }}>{fmtN(bg.truoc_ca_ngay)}</b> sp
                  {bg.do_phu > 0 && bg.do_phu < 80 && <> · đang nạp giờ {bg.do_phu}%</>}
                </div>
              : null}
          <div className="tq-tach">
            <span><b>{fmtN(bg?.nay?.bh ?? hn.bh)}</b> mũ bảo hiểm
              {bg?.theo_gio && <Delta nay={bg.nay.bh} truoc={bg.truoc.bh} nhan="" />}</span>
            <span><b>{fmtN(bg?.nay?.nv ?? hn.nv)}</b> nón vải
              {bg?.theo_gio && <Delta nay={bg.nay.nv} truoc={bg.truoc.nv} nhan="" />}</span>
          </div>
        </div>

        <div className="tq-lon canh-bao tq-bam" onClick={() => chonTab('giamsat')}>
          <div className="tq-lon-nhan">Cửa hàng đang thiếu hàng</div>
          <div className="tq-lon-so">{fmtN(th.so_ch)}<i>/{fmtN(th.tong_ch)} nơi</i></div>
          <div className="tq-ghi">còn hụt <b>{fmtN(th.sp_hut)}</b> sản phẩm so định mức tối thiểu</div>
        </div>

        <div className="tq-lon canh-bao tq-bam" onClick={() => moMa('CHAY')}>
          <div className="tq-lon-nhan">Mã cháy hàng — kho còn</div>
          <div className="tq-lon-so">{fmtN(d.chay_hang)}<i>mã</i></div>
          <div className="tq-ghi">bán được nhưng nơi bán đã hết · <b>bấm xem ngay</b></div>
        </div>

        <div className="tq-lon tq-bam" onClick={() => moMa('SX')}>
          <div className="tq-lon-nhan">Hết sạch toàn hệ thống</div>
          <div className="tq-lon-so">{fmtN(d.can_sx)}<i>mã</i></div>
          <div className="tq-ghi">kho tổng cũng không còn · cần sản xuất</div>
        </div>
      </div>

      {/* ===== TẦNG 2: BIỂU ĐỒ + KIỂM SOÁT ===== */}
      <div className="tq-hang2">
        <div className="card tq-card">
          <div className="tq-card-tit"><IcPulse /> Sản lượng {soNgay} ngày
            <span className="tq-tit-phu">
              {[14, 30, 90].map((n) => (
                <button key={n} className={'tq-ng' + (soNgay === n ? ' on' : '')}
                  onClick={() => setSoNgay(n)}>{n} ngày</button>
              ))}
            </span>
          </div>
          {bd === null ? <div className="tq-ghi">Đang vẽ…</div>
            : <Chart data={bd.length ? bd.slice(-soNgay) : d.ban_14n} />}
        </div>

        <div className="card tq-card">
          <div className="tq-card-tit"><IcAlert /> Đề nghị hàng hôm nay</div>

          <div className="tq-dn">
            <div className="tq-dn-o">
              <div className="tq-dn-n">{fmtN(li.da_gui)}<span>/{fmtN(li.so_lich)}</span></div>
              <div className="tq-dn-t">Đã gửi theo lịch</div>
              {chuaGui > 0 && <div className="tq-dn-c">còn {fmtN(chuaGui)} nơi chưa gửi</div>}
              {li.kdn > 0 && <div className="tq-ghi">⊘ {fmtN(li.kdn)} báo không cần</div>}
            </div>
            <div className={'tq-dn-o' + ((kc.phieu_hn || 0) + (kc.app_hn || 0) > 0 ? ' khan' : '')}>
              <div className="tq-dn-n">{fmtN((kc.phieu_hn || 0) + (kc.app_hn || 0))}</div>
              <div className="tq-dn-t">Đơn khẩn cấp hôm nay</div>
              <div className="tq-ghi">7 ngày: <b>{fmtN(kc.phieu_7n)}</b> phiếu · <b>{fmtN(kc.ch_7n)}</b> nơi bán</div>
            </div>
          </div>

          <div className="tq-ks">
            <div className="tq-ks-dong tq-cl-dong">
              <span className="tq-ks-ten">Chất lượng đề nghị hôm nay</span>
              <span className="tq-ks-so">
                {cl.so_dn > 0 ? <>
                  <b className="ok">{fmtN(cl.dat)} đủ</b>
                  {cl.con_thieu > 0 && <b className="xau"> · {fmtN(cl.con_thieu)} vẫn thiếu</b>}
                  <span className="tq-ghi"> /{fmtN(cl.so_dn)} nơi</span>
                </> : <span className="tq-ghi">chưa có đơn</span>}
              </span>
            </div>
            <div className="tq-ks-dong tq-bam" onClick={() => chonTab('chatluong')}>
              <span className="tq-ks-ten">Xem chi tiết đánh giá đề nghị</span>
              <span className="tq-ks-so tq-ghi">→</span>
            </div>
            <div className="tq-ks-dong tq-bam" onClick={() => chonTab('ycdp')}>
              <span className="tq-ks-ten">Yêu cầu điều phối chờ xử lý</span>
              <span className="tq-ks-so"><b className={d.ycdp_cho > 0 ? 'xau' : 'ok'}>{fmtN(d.ycdp_cho)}</b></span>
            </div>
            <div className="tq-ks-dong tq-bam" onClick={() => chonTab('lich')}>
              <span className="tq-ks-ten">Phiếu điều chuyển đang chạy</span>
              <span className="tq-ks-so"><b>{fmtN(d.dck_chay)}</b>
                <span className="tq-ghi"> · 7 ngày {fmtN(kc.dk_7n)} định kỳ / {fmtN(kc.phieu_7n)} khẩn</span></span>
            </div>
          </div>
        </div>
      </div>

      {/* ===== BẢNG TIN: HÀNG VỪA BÁN (lọc theo ngưỡng giá tự đặt) ===== */}
      <div className="card tq-card rt-card" style={{ marginTop: 14 }}>
        <div className="rt-dau">
          <span className="rt-cham" />
          <div className="tq-card-tit" style={{ margin: 0 }}>HÀNG VỪA BÁN
            {rtCap && (() => { const ph = Math.floor((Date.now() - rtCap.getTime()) / 60000);
              return <span className="rt-cap">cập nhật {ph < 1 ? 'vừa xong' : `${ph} phút trước`} · tự làm mới mỗi 5 phút</span>; })()}
            <button className="rt-lammoi" onClick={() => taiRt(false)} title="Làm mới ngay">⟳</button></div>
          <div className="rt-nguong">
            <span>từ</span>
            <input type="text" inputMode="numeric" value={fmtTien(ngTu)} placeholder="0"
              onChange={(e) => setNgTu(soThô(e.target.value))}
              onKeyDown={(e) => { if (e.key === 'Enter') luuNguong(); }} />
            <span>đến</span>
            <input type="text" inputMode="numeric" value={fmtTien(ngDen)} placeholder="không giới hạn"
              onChange={(e) => setNgDen(soThô(e.target.value))}
              onKeyDown={(e) => { if (e.key === 'Enter') luuNguong(); }} />
            <span>đ</span>
            <button className="btn-mini" onClick={luuNguong}>Áp dụng</button>
          </div>
          {rtTt && (
            <div className="rt-tt">
              <span><b>{fmtN(rtTt.so_cai)}</b> cái</span>
              <span><b>{fmtN(rtTt.so_luot)}</b> lượt</span>
              <span><b>{fmtN(rtTt.so_ch)}</b> cửa hàng</span>
              {rtTt.moi_nhat != null && <span title="Thời điểm lượt bán mới nhất trong dữ liệu (phụ thuộc nhịp đồng bộ 10 phút từ Google Sheet), khác với lúc app tải lại">lượt bán gần nhất {rtTt.moi_nhat < 1 ? 'vừa xong' : `${rtTt.moi_nhat} phút trước`}{rtTt.moi_nhat >= 20 ? ' · chờ đồng bộ' : ''}</span>}
            </div>
          )}
        </div>

        {/* FILTER lưới: loại hàng + lọc theo mã/dòng + chỉnh cỡ ảnh */}
        <div className="rt-loc">
          <div className="rt-seg">
            {[['', 'Tất cả'], ['BH', 'Nón bảo hiểm'], ['NV', 'Nón vải']].map(([v, t]) => (
              <button key={v} className={'rt-seg-nut' + (rtLoai === v ? ' on' : '')}
                onClick={() => setRtLoai(v)}>{t}</button>
            ))}
          </div>
          <div className="rt-tim">
            <input className="rt-loc-ma" value={rtQ} placeholder="Tìm mã / dòng / tên (vd MC037 — gõ là lọc ngay)…"
              onChange={(e) => { setRtQ(e.target.value); setRtMoGy(true); }}
              onFocus={() => setRtMoGy(true)}
              onBlur={() => setTimeout(() => setRtMoGy(false), 180)} />
            {rtQ && <button className="rt-loc-xoa" onClick={() => { setRtQ(''); setRtMoGy(false); }}>×</button>}
            {rtMoGy && rtGy.length > 0 && (
              <div className="td-goiy">
                {rtGy.map((g) => (
                  <div key={g.ma} className="td-gy-o" onMouseDown={() => { setRtQ(g.ma); setRtMoGy(false); }}>
                    <span className="td-gy-anh">{g.hinh ? <img src={g.hinh} alt="" /> : <IcBox />}</span>
                    <div className="td-gy-tt">
                      <b>{g.ma}</b>
                      <span className="td-gy-dong">{g.so_mau > 1 ? `cả dòng · ${g.so_mau} màu` : '1 mã'} · {g.so_luot} lượt bán</span>
                    </div>
                    <span className={'td-gy-loai rt-loai-' + (g.nganh || '').toLowerCase()}>{g.nganh === 'BH' ? 'Bảo hiểm' : 'Nón vải'}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="rt-co">
            <span>cỡ ảnh</span>
            <input type="range" min="1" max="5" value={rtCo} onChange={(e) => setRtCo(Number(e.target.value))} />
          </div>
        </div>

        {rtHien === null ? <ChoTai chu="Đang lấy dữ liệu bán mới nhất…" />
          : rtHien.length === 0 ? (
            <div className="rt-trong">
              Chưa có lượt bán nào trong 24 giờ qua{rtLoai || rtQ ? ' khớp bộ lọc' : ' ở mức giá này'}.
              {ng?.tu > 0 && !rtLoai && !rtQ && <> Thử hạ ngưỡng xuống dưới {fmtN(ng.tu)} đ.</>}
            </div>
          ) : (
            <div className={'rt-bang rt-co-' + rtCo} ref={rtBangRef}>
              {rtHien.map((r) => (
                <div key={r.khoa} className={'rt-o' + (moiKhoa.has(r.khoa) ? ' moi' : '')}
                  onClick={() => xemPhanBo({ barcode: r.barcode, sku: r.sku, ten_sp: r.ten_sp, gia: r.gia })}
                  title="Bấm xem bán và tồn theo từng cửa hàng">
                  <div className="rt-anh" onClick={(e) => e.stopPropagation()}>
                    <AnhSP url={r.hinh_url} ten={r.ten_sp || r.sku} onMo={(u, t) => setAnh({ u, t })} />
                    {r.gia > 0 && <span className="rt-gia">{fmtTr(r.gia)}</span>}
                    {r.nganh && <span className={'rt-loai rt-loai-' + r.nganh.toLowerCase()}>{r.nganh === 'BH' ? 'Bảo hiểm' : 'Nón vải'}</span>}
                  </div>
                  <div className="rt-ten">{r.ten_sp || r.sku || r.barcode}</div>
                  <div className="rt-ch">{r.ten_ch}{r.khu_vuc ? <i> · {String(r.khu_vuc).replace('Khu vực ', '')}</i> : null}</div>
                  <div className="rt-chan">
                    <span className="rt-gio">{r.gio ? String(r.gio).slice(0, 5) : '—'}
                      {r.phut_truoc != null && <i className="rt-phut">{r.phut_truoc < 1 ? 'vừa xong' : r.phut_truoc < 60 ? `${r.phut_truoc} phút trước` : `${Math.floor(r.phut_truoc / 60)}g${String(r.phut_truoc % 60).padStart(2, '0')} trước`}</i>}</span>
                    <span className="rt-sl">{fmtN(r.so_luong)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}

        {/* QUAN TÂM RIÊNG — theo dõi mã (khác với bộ lọc trên) */}
        <TheoDoiSP nguoi={user?.ma_dang_nhap || user?.ma_ch || 'khach'} onXem={xemTd}
          onLoc={(ma) => setRtQ(ma)} />

        {/* Nhịp bán theo khung giờ — chỉ hiện khi dữ liệu đã có giờ */}
        {kg?.co_du_lieu && (
          <div style={{ marginTop: 16, borderTop: '1px solid var(--line)', paddingTop: 13 }}>
            <div className="tq-card-tit" style={{ marginBottom: 0 }}>NHỊP BÁN THEO GIỜ
              <span className="tq-tit-phu">hôm nay so với trung bình 4 tuần cùng thứ</span></div>
            <div className="kg-boc">
              {(() => {
                const dinh = Math.max(1, ...kg.ds.map((x) => Math.max(x.nay || 0, x.tb || 0)));
                return kg.ds.map((x) => (
                  <div className="kg-cot" key={x.h} title={`${x.h}h — hôm nay ${x.nay ?? '—'} · trung bình ${x.tb}`}>
                    <div className={'kg-thanh' + (x.nay == null ? ' chua' : '')}
                      style={{ height: `${Math.max(2, ((x.nay ?? 0) / dinh) * 100)}%` }} />
                    {x.tb > 0 && <span className="kg-tb" style={{ bottom: `calc(${(x.tb / dinh) * 100}% + 14px)` }} />}
                    <span className="kg-nhan">{x.h}</span>
                  </div>
                ));
              })()}
            </div>
            <div className="kg-chu">
              <span><i style={{ background: 'var(--teal)' }} />hôm nay</span>
              <span><i style={{ background: 'var(--gold)' }} />trung bình cùng thứ</span>
            </div>
          </div>
        )}
      </div>

      {/* Modal chi tiết mã theo dõi: biến thể (màu) + cửa hàng đã bán */}
      {tdCt && (
        <LopPhu onClose={() => setTdCt(null)} rong={880}
          tieuDe={tdCt === 'dang' ? 'Đang tải…' : `Chi tiết ${tdCt.ma}`}
          phu={tdCt !== 'dang' ? `${tdCt.so_bien_the} màu · bán 30 ngày ${fmtN(tdCt.ban_30)} · tồn ${fmtN(tdCt.ton)} · ${tdCt.so_ch} cửa hàng` : ''}>
        {tdCt === 'dang' ? <ChoTai chu="Đang lấy chi tiết…" /> : (
          <div style={{ padding: '4px 2px' }}>
            <div className="tq-card-tit" style={{ marginBottom: 10 }}>CÁC MÀU (biến thể)</div>
            <div className="td-bt-luoi">
              {(tdCt.bien_the || []).map((b) => (
                <div key={b.ma_tham_chieu} className="td-bt-o">
                  <div className="td-bt-anh">{b.hinh_url
                    ? <img src={b.hinh_url} alt="" loading="lazy" onError={(e) => { e.target.style.display = 'none'; }} />
                    : <IcBox />}</div>
                  <div className="td-bt-ma">{b.ma_tham_chieu}</div>
                  <div className="td-bt-ten">{b.ten_sp}</div>
                  <div className="td-bt-so"><span><b>{fmtN(b.ban_30)}</b> bán</span><span><b>{fmtN(b.ton)}</b> tồn</span></div>
                </div>
              ))}
            </div>

            <div className="tq-card-tit" style={{ margin: '16px 0 8px', display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <span>LỊCH SỬ BÁN</span>
              <span className="cc-ngay">
                <span>từ</span>
                <input type="date" value={tdTu} max={tdDen} onChange={(e) => { setTdTu(e.target.value); taiLichSu(tdCt.ma, e.target.value, tdDen); }} />
                <span>đến</span>
                <input type="date" value={tdDen} min={tdTu} onChange={(e) => { setTdDen(e.target.value); taiLichSu(tdCt.ma, tdTu, e.target.value); }} />
              </span>
              <span className="tq-tit-phu">{(tdCt.lich_su || []).length} lượt · bấm tiêu đề để sắp xếp</span>
            </div>
            {(() => {
              const g = { ngay: (r) => (r.ngay || '') + (r.gio || ''), ma_ch: (r) => r.ten_ch || r.ma_ch,
                khu_vuc: (r) => r.khu_vuc || '', ma_tham_chieu: (r) => r.ma_tham_chieu || '', so_luong: (r) => r.so_luong || 0 }[tdSort.col];
              const ls = [...(tdCt.lich_su || [])].sort((a, b) => {
                const x = g(a), y = g(b); const c = typeof x === 'string' ? x.localeCompare(y, 'vi') : x - y;
                return tdSort.dir === 'asc' ? c : -c;
              });
              const th = (col, nhan, giua) => (
                <th className={(giua ? 'ct-giua ' : '') + 'sortable'}
                  onClick={() => setTdSort((s) => ({ col, dir: s.col === col && s.dir === 'desc' ? 'asc' : 'desc' }))}>
                  {nhan}{tdSort.col === col ? <i className="sort-ic">{tdSort.dir === 'asc' ? '▲' : '▼'}</i> : null}</th>
              );
              return (
                <div className="tbl-wrap" style={{ maxHeight: '48vh' }}>
                  <table className="tbl">
                    <thead><tr><th className="ct-stt">#</th>
                      {th('ngay', 'Ngày · giờ')}{th('ma_ch', 'Cửa hàng')}{th('khu_vuc', 'Khu vực', true)}
                      {th('ma_tham_chieu', 'Màu / biến thể', true)}{th('so_luong', 'SL', true)}</tr></thead>
                    <tbody>
                      {ls.map((r, i) => (
                        <tr key={i}>
                          <td className="ct-stt">{i + 1}</td>
                          <td><b>{fmtNgay(r.ngay)}</b> <span style={{ color: 'var(--ink-3)', fontSize: 11 }}>{r.gio ? String(r.gio).slice(0, 5) : ''}</span></td>
                          <td><b>{r.ten_ch}</b> <span style={{ color: 'var(--ink-3)', fontSize: 11 }}>{r.ma_ch}</span></td>
                          <td className="ct-giua">{r.khu_vuc || '—'}</td>
                          <td className="ct-giua"><span className="mono" style={{ fontSize: 11.5 }}>{r.ma_tham_chieu}</span></td>
                          <td className="ct-giua"><b>{fmtN(r.so_luong)}</b></td>
                        </tr>
                      ))}
                      {ls.length === 0 && (
                        <tr><td colSpan={6} style={{ textAlign: 'center', color: 'var(--ink-2)', padding: 20 }}>Chưa có lượt bán nào trong khoảng ngày này.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              );
            })()}
          </div>
        )}
        </LopPhu>
      )}

      {/* ===== TẦNG 3: CHUỖI GIAO HÀNG (đấu nối vận đơn <-> phiếu) ===== */}
      <div className="card tq-card" style={{ marginBottom: 14 }}>
        <div className="tq-card-tit">Chuỗi giao hàng 30 ngày
          <span className="tq-tit-phu">kho xuất → vận chuyển lấy → giao → cửa hàng xác nhận</span>
        </div>
        {chuoi === null || chuoi === 'dang' ? <div className="tq-ghi">Đang tổng hợp…</div>
          : chuoi.loi ? <div className="tq-ghi">Chưa có số liệu chuỗi giao hàng ({chuoi.loi}). Cần chạy SQL 121.</div>
          : (
            <>
              <div className="tq-moc">
                {[['phieu_xuat', 'phiếu đã xuất kho'], ['co_van_don', 'đã có vận đơn'],
                  ['da_giao', 'đơn vị VC đã giao'], ['da_nhan', 'cửa hàng đã xác nhận']].map(([k, t], i) => (
                  <div key={k} className="tq-moc-o">
                    <span className="tq-moc-n">{i + 1}</span>
                    <b>{fmtN(chuoi.moc?.[k])}</b><span>{t}</span>
                  </div>
                ))}
              </div>
              <div className="the-hang the-hang-wrap" style={{ marginTop: 12 }}>
                <button className="the-g" onClick={() => setHo({ ten: 'Kho đã xuất nhưng chưa ai tới lấy', ds: chuoi.ho_kho?.ds || [] })}>
                  <span className="the-g-n" style={{ color: 'var(--gold)' }}>{fmtN(chuoi.ho_kho?.so)}</span>
                  <span className="the-g-t">kho chưa bàn giao<small>xuất ≥ 2 ngày, chưa có vận đơn</small></span>
                </button>
                <button className="the-g" onClick={() => setHo({ ten: 'Hàng đã giao — cửa hàng chưa xác nhận trên Odoo', ds: chuoi.ho_treo?.ds || [] })}>
                  <span className="the-g-n" style={{ color: 'var(--magenta)' }}>{fmtN(chuoi.ho_treo?.so)}</span>
                  <span className="the-g-t">phiếu treo<small>có bằng chứng giờ giao</small></span>
                </button>
                <button className="the-g" onClick={() => setHo({ ten: 'Đang đi quá lâu chưa giao', ds: chuoi.ho_cham?.ds || [] })}>
                  <span className="the-g-n" style={{ color: '#c47a1e' }}>{fmtN(chuoi.ho_cham?.so)}</span>
                  <span className="the-g-t">vận chuyển chậm<small>đã lấy ≥ 5 ngày</small></span>
                </button>
                <button className="the-g" onClick={() => setHo({ ten: 'Vận đơn chưa rõ chở phiếu nào', ds: chuoi.vd_mo?.ds || [] })}>
                  <span className="the-g-n" style={{ color: 'var(--ink-2)' }}>{fmtN(chuoi.vd_mo?.so)}</span>
                  <span className="the-g-t">chưa rõ nội dung<small>vào Vận đơn gán tay</small></span>
                </button>
              </div>
            </>
          )}
      </div>

      {/* ===== TẦNG 4: SẢN PHẨM — mã mới trong tháng + hàng theo dõi đặc biệt ===== */}
      {sp && sp !== 'dang' && !sp.loi && (
        <>
          <div className="card tq-card" style={{ marginBottom: 14 }}>
            <div className="tq-card-tit">Mã mới trong tháng
              <span className="tq-tit-phu">
                {fmtN(sp.ma_moi?.so)} mã · đã bán {fmtN(sp.ma_moi?.da_ban)} sp ·
                tốc độ trung bình <b>{sp.ma_moi?.toc_do_tb}</b> sp/ngày
                {sp.ma_moi?.toc_do_thang_truoc > 0 && (
                  <Delta nay={sp.ma_moi?.toc_do_tb} truoc={sp.ma_moi?.toc_do_thang_truoc} nhan="so mã mới tháng trước" />
                )}
              </span>
            </div>
            {(sp.ma_moi?.ds || []).length ? (
              <div className="tq-luoi-sp">
                {sp.ma_moi.ds.map((r) => (
                  <div key={r.barcode} className="mm-o" onClick={() => xemPhanBo(r)}
                    title="Bấm xem bán và tồn theo từng cửa hàng">
                    <div className="mm-toc"><b>{r.toc_do}</b><span>sp/ngày</span></div>
                    <div className="mm-anh" onClick={(e) => e.stopPropagation()}>
                      <AnhSP url={r.hinh_url} ten={r.ten_sp || r.sku} onMo={(u, t) => setAnh({ u, t })} />
                    </div>
                    <div className="mm-tt">
                      <div className="mm-ten">{r.ten_sp || r.sku || r.barcode}</div>
                      <ul className="mm-ds">
                        <li>Ra mắt: <b>{r.tuoi_ngay}</b> ngày</li>
                        <li>Tồn kho <b>{fmtN(r.ton_kho)}</b></li>
                        <li>Tồn cửa hàng <b>{fmtN(r.ton)}</b></li>
                        <li>Đang có ở <b>{r.so_noi_co}</b> CH</li>
                      </ul>
                    </div>
                  </div>
                ))}
              </div>
            ) : <div className="tq-ghi">Tháng này chưa có mã mới nào.</div>}
          </div>

        </>
      )}
      {sp === 'dang' && <div className="card tq-card" style={{ marginBottom: 14 }}>
        <div className="tq-ghi">Đang tổng hợp sản phẩm…</div></div>}
      {sp?.loi && <div className="card tq-card" style={{ marginBottom: 14 }}>
        <div className="tq-ghi">Không tải được khối sản phẩm: {sp.loi}</div></div>}

      {/* ===== HÀNG CAO CẤP — lưới ảnh như "Mã mới" + bộ lọc ngày ===== */}
      <div className="card tq-card" style={{ marginBottom: 14 }}>
        <div className="tq-card-tit" style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
          <span>Theo dõi hàng cao cấp{cc?.nguong ? ` — từ ${fmtTr(cc.nguong)} trở lên` : ' — từ 3 triệu trở lên'}</span>
          <span className="cc-ngay">
            <span>từ</span>
            <input type="date" value={ccTu} max={ccDen} onChange={(e) => setCcTu(e.target.value)} />
            <span>đến</span>
            <input type="date" value={ccDen} min={ccTu} onChange={(e) => setCcDen(e.target.value)} />
            <button className="btn-mini" onClick={() => napCCNgay(ccTu, ccDen)}>Áp dụng</button>
          </span>
          {ccList && ccList.length > 0 && (
            <span className="tq-tit-phu" style={{ flexBasis: '100%' }}>
              {fmtN(ccList.length)} mã · bán trong kỳ <b>{fmtN(ccList.reduce((s, r) => s + (r.ban_ky || 0), 0))}</b> ·
              tồn nơi bán <b>{fmtN(ccList.reduce((s, r) => s + (r.ton || 0), 0))}</b> ·
              kho <b>{fmtN(ccList.reduce((s, r) => s + (r.ton_kho || 0), 0))}</b>
              {ccList.filter((r) => r.canh_bao).length > 0 &&
                <b className="tq-do"> · {ccList.filter((r) => r.canh_bao).length} mã cần xử lý</b>}
            </span>
          )}
        </div>

        {ccList === null ? <ChoTai chu="Đang tổng hợp hàng cao cấp…" />
          : ccList.length === 0 ? <div className="tq-ghi">Không có hàng cao cấp bán/tồn trong khoảng ngày này.</div>
          : (
            <div className="tq-luoi-sp">
              {ccList.map((r) => (
                <div key={r.barcode} className={'mm-o' + (r.canh_bao ? ' mm-canh' : '')}
                  onClick={() => xemPhanBo({ barcode: r.barcode, sku: r.sku, ten_sp: r.ten_sp, gia: r.gia, nganh_3: r.nganh_3 })}
                  title="Bấm xem bán và tồn theo từng cửa hàng">
                  <div className="mm-toc mm-gia"><b>{fmtTr(r.gia)}</b><span>niêm yết</span></div>
                  <div className="mm-anh" onClick={(e) => e.stopPropagation()}>
                    <AnhSP url={r.hinh_url} ten={r.ten_sp || r.sku} onMo={(u, t) => setAnh({ u, t })} />
                  </div>
                  <div className="mm-tt">
                    <div className="mm-ten">{r.ten_sp || r.sku || r.barcode}</div>
                    {r.canh_bao && <span className={'cc-co cc-' + r.canh_bao.toLowerCase()}>{CO_TEN[r.canh_bao] || r.canh_bao}</span>}
                    <ul className="mm-ds">
                      <li>Bán trong kỳ <b>{fmtN(r.ban_ky)}</b></li>
                      <li>Tồn cửa hàng <b>{fmtN(r.ton)}</b>{r.so_noi_co > 0 ? ` · ${r.so_noi_co} nơi` : ''}</li>
                      <li>Kho tổng <b>{fmtN(r.ton_kho)}</b></li>
                      {r.om_ten && <li>{r.om_ten} giữ <b>{fmtN(r.om_ton)}</b></li>}
                      <li>{r.im_ngay == null ? 'Chưa bán' : `Bán gần nhất ${r.im_ngay} ngày trước`}</li>
                    </ul>
                  </div>
                </div>
              ))}
            </div>
          )}
      </div>

      {/* ===== TẦNG 4: PHÂN BỔ CHƯA HỢP LÝ + CH THIẾU ===== */}
      <div className="tq-hang2">
        <div className="card tq-card">
          <div className="tq-card-tit">Mã phân bổ chưa hợp lý — nhiều nơi cần mà hết hàng</div>
          {(d.thieu_ma || []).length ? (
            <table className="tbl hh-tbl">
              <thead><tr><th></th><th>Mã</th><th className="num">Nơi hết</th>
                <th className="num">Bán 30n</th><th className="num">Kho tổng</th></tr></thead>
              <tbody>
                {d.thieu_ma.map((r) => (
                  <tr key={r.ma_tham_chieu}>
                    <td style={{ width: 40 }}>
                      <AnhSP url={r.hinh_url} ten={r.ma_tham_chieu} onMo={(u, t) => setAnh({ u, t })} />
                    </td>
                    <td className="mono">{r.ma_tham_chieu}<div className="tq-ghi">{r.nganh_3 || ''}</div></td>
                    <td className="num"><b className="hh-do">{r.ch_het}</b></td>
                    <td className="num">{fmtN(r.ban_30)}</td>
                    <td className="num">
                      <b className={r.ton_kho > 0 ? 'hh-ok' : 'hh-do'}>{fmtN(r.ton_kho)}</b>
                      {r.ton_kho > 0 ? <div className="tq-ghi">chia được</div> : <div className="tq-ghi">hết</div>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <div className="tq-ghi">Phân bổ đang hợp lý</div>}
        </div>

        <div className="card tq-card">
          <div className="tq-card-tit">Nơi bán thiếu nhiều nhất so định mức</div>
          {(th.top_ch || []).length ? (
            <table className="tbl hh-tbl">
              <thead><tr><th>Nơi bán</th><th>Khu vực</th>
                <th className="num">Mũ BH</th><th className="num">Nón vải</th><th className="num">Hụt</th></tr></thead>
              <tbody>
                {th.top_ch.map((r, i) => (
                  <tr key={i}>
                    <td><b>{r.ten}</b></td>
                    <td className="tq-ghi">{r.khu_vuc}</td>
                    <td className="num"><span className={r.ton_bh < r.bh_min ? 'hh-do' : ''}>{fmtN(r.ton_bh)}</span>
                      <span className="tq-ghi">/{fmtN(r.bh_min)}</span></td>
                    <td className="num"><span className={r.ton_nv < r.nv_min ? 'hh-do' : ''}>{fmtN(r.ton_nv)}</span>
                      <span className="tq-ghi">/{fmtN(r.nv_min)}</span></td>
                    <td className="num"><b className="hh-do">{fmtN(r.hut)}</b></td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : <div className="tq-ghi">Mọi nơi đều đạt định mức</div>}
        </div>
      </div>

      {/* Sức khỏe hệ thống */}
      <div className={'card tq-suckhoe' + (heThongOK ? '' : ' loi')}>
        <div className="tq-sk-trai">
          <span className={'tq-sk-den' + (heThongOK ? '' : ' do')} />
          <b>{heThongOK ? 'Dữ liệu đồng bộ bình thường' : 'Dữ liệu có vấn đề — cần kiểm tra'}</b>
        </div>
        <span className="tq-sk-muc tq-bam" onClick={() => chonTab('doisoat')}>Xem đối soát →</span>
      </div>

      {/* Xem ảnh toàn màn hình */}
      {anh && (
        <div className="tq-anh-full" onClick={() => setAnh(null)}>
          <img src={anh.u} alt="" />
          <div className="tq-anh-ten">{anh.t}</div>
        </div>
      )}

      {/* Danh sách mã cháy hàng / cần sản xuất */}
      {ccMa && (
        <LopPhu onClose={() => setCcMa(null)} rong={760}
          tieuDe={ccMa.sp.ten_sp || ccMa.sp.sku || ccMa.sp.barcode}
          phu={[ccMa.sp.nganh_3, ccMa.sp.gia ? fmtTr(ccMa.sp.gia) : null].filter(Boolean).join(' · ') || null}>
            <div className="tq-ghi" style={{ padding: '0 2px 8px' }}>
              {ccMa.sp.nganh_3 || ''} · tồn nơi bán {fmtN(ccMa.sp.ton)} · kho {fmtN(ccMa.sp.ton_kho)}
              {ccMa.sp.dang_di > 0 && <> · đang trên đường {fmtN(ccMa.sp.dang_di)}</>}
            </div>
            {ccMa.ds === null ? <div className="tq-ghi" style={{ padding: 14 }}>Đang tải…</div> : (
              <div className="tbl-wrap" style={{ maxHeight: '56vh', overflow: 'auto' }}>
                <table className="tbl tbl-fit">
                  <thead><tr><th>Nơi</th><th>Khu vực</th><th className="num">Tồn</th>
                    <th className="num">Bán 30n</th><th className="num">Lần bán cuối</th></tr></thead>
                  <tbody>
                    {ccMa.ds.map((r) => (
                      <tr key={r.ma_ch} className={r.la_kho ? 'cc-kho' : undefined}>
                        <td><b>{r.ten_ch}</b>{r.la_kho && <span className="chip dim" style={{ marginLeft: 6 }}>kho</span>}</td>
                        <td>{r.khu_vuc || ''}</td>
                        <td className="num"><b>{fmtN(r.ton)}</b></td>
                        <td className="num">{fmtN(r.ban_30)}</td>
                        <td className="num">{r.im_ngay == null ? <span className="tq-ghi">chưa bán</span> : `${r.im_ngay} ngày trước`}</td>
                      </tr>
                    ))}
                    {ccMa.ds.length === 0 && <tr><td colSpan={5} className="tq-ghi" style={{ padding: 14 }}>Không còn tồn ở đâu.</td></tr>}
                  </tbody>
                </table>
              </div>
            )}
        </LopPhu>
      )}

      {ho && (
        <LopPhu onClose={() => setHo(null)} rong={920} tieuDe={ho.ten}
          phu={`${fmtN(ho.ds.length)} trường hợp`}>
            {ho.ds.length === 0 ? <div className="tq-ghi" style={{ padding: 16 }}>Không có trường hợp nào — tốt.</div> : (
                <table className="tbl tbl-fit">
                  <thead><tr>
                    <th style={{ width: 190 }}>Phiếu / vận đơn</th>
                    <th>Cửa hàng</th>
                    <th style={{ width: 76 }}>Khu vực</th>
                    <th className="num" style={{ width: 92 }}>Ngày tạo</th>
                    <th className="num" style={{ width: 74 }}>Số ngày</th>
                  </tr></thead>
                  <tbody>
                    {ho.ds.map((r, i2) => (
                      <tr key={i2}>
                        <td className="mono" title={(r.ma_phieu || '') + (r.label_id ? '\n' + r.label_id : '')}
                          style={{ fontSize: 10.5, maxWidth: 190, overflow: 'hidden',
                                   textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {r.ma_phieu || r.label_id}
                          {r.ma_phieu && r.label_id &&
                            <div className="tq-ghi" style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.label_id}</div>}
                        </td>
                        <td style={{ fontWeight: 600 }}>{r.ten_ch || r.ma_ch || '—'}</td>
                        <td>{r.khu_vuc || '—'}</td>
                        <td className="num" style={{ fontSize: 12 }}>{fmtNgay(r.ngay_tao || r.ngay_lay)}</td>
                        <td className="num"><b className={r.so_ngay >= 5 ? 'hh-do' : ''}>{r.so_ngay ?? '—'}</b></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
            )}
        </LopPhu>
      )}

      {modal && (
        <LopPhu onClose={() => setModal(null)} rong={1000}
          tieuDe={modal.loai === 'CHAY' ? 'Mã cháy hàng — kho tổng còn, cần chia gấp'
                                        : 'Mã hết sạch toàn hệ thống — cần sản xuất'}
          phu={modal.ds ? `${fmtN(modal.ds.length)} mã` : null}>
            {modal.ds === null ? <ChoTai chu="Đang tổng hợp danh sách mã…" /> : (
              <div className="tq-modal-body">
                <table className="tbl hh-tbl">
                  <thead><tr><th></th><th>Mã</th><th>Nhóm</th><th className="num">Bán 30n</th>
                    <th className="num">Nơi từng bán</th><th className="num">Tồn nơi bán</th><th className="num">Kho tổng</th></tr></thead>
                  <tbody>
                    {modal.ds.map((r) => (
                      <tr key={r.ma_tham_chieu}>
                        <td style={{ width: 40 }}>
                          <AnhSP url={r.hinh_url} ten={r.ma_tham_chieu} onMo={(u, t) => setAnh({ u, t })} />
                        </td>
                        <td className="mono">{r.ma_tham_chieu}</td>
                        <td className="tq-ghi">{r.nganh_3 || ''}</td>
                        <td className="num"><b>{fmtN(r.ban_30)}</b></td>
                        <td className="num">{fmtN(r.so_ch_ban)}</td>
                        <td className="num"><b className="hh-do">{fmtN(r.ton_nb)}</b></td>
                        <td className="num"><b className={r.ton_kho > 0 ? 'hh-ok' : 'hh-do'}>{fmtN(r.ton_kho)}</b></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
        </LopPhu>
      )}
    </>
  );
}
