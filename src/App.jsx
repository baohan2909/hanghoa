import { useEffect, useState, useRef, useCallback, lazy, Suspense, createContext, useContext, Component } from 'react';
import { sb } from './lib/supabase.js';
import { IcPulse, IcCart, IcCheck, IcSplit, IcTruck, IcGear, IcClock, IcBox, IcAlert, IcSearch, IcOut, IcTrophy, IcRadar, IcTarget, IcChat2, IcTeam, IcGuiLen, IcTui, IcOnline, IcChiaOnl, IcCot, IcTem, IcGoi, IcShield, IcIn, IcTag, IcChuong, IcHoTro, IcNhaDen } from './lib/icons.jsx';
import Login from './screens/Login.jsx';
import XinHang from './screens/XinHang.jsx';
import { OdooHost } from './lib/OdooHop.jsx';
import { BanTinHost } from './lib/BanTin.jsx';
import { SieuTriTueHost } from './lib/SieuTriTue.jsx';   // NEW - 3.127 SIÊU TRÍ TUỆ
import { useBaoTri, ManBaoTri, DaiBaoTri } from './lib/BaoTri.jsx';

// Màn ít dùng / nặng: tải khi mở, giữ lần tải đầu nhẹ cho máy cửa hàng
const Kho = lazy(() => import('./screens/Kho.jsx'));
const Duyet = lazy(() => import('./screens/Duyet.jsx'));
const Dashboard = lazy(() => import('./screens/Dashboard.jsx'));
const Lich = lazy(() => import('./screens/Lich.jsx'));
const DauTruong = lazy(() => import('./screens/DauTruong.jsx'));
const GiamSat = lazy(() => import('./screens/GiamSat.jsx'));
const PhanNhomHang = lazy(() => import('./screens/PhanNhomHang.jsx'));
const NhomCuaHangMan = lazy(() => import('./screens/NhomCuaHang.jsx'));   // NEW - 3.234.0   // NEW - 3.229.0: thay Hàng đặc biệt (SQL 373)
const TheoDoiOnline = lazy(() => import('./screens/TheoDoiOnline.jsx'));
const VanDon = lazy(() => import('./screens/VanDon.jsx'));
const ThamSo = lazy(() => import('./screens/ThamSo.jsx'));
const DoiSoat = lazy(() => import('./screens/DoiSoat.jsx'));
const YeuCauDieuPhoi = lazy(() => import('./screens/YeuCauDieuPhoi.jsx'));
const ChatLuongDN = lazy(() => import('./screens/ChatLuongDN.jsx'));
const PhongDieuHanh = lazy(() => import('./screens/PhongDieuHanh.jsx'));
const BaoCaoTelegram = lazy(() => import('./screens/BaoCaoTelegram.jsx'));
const OdooDon = lazy(() => import('./screens/OdooDon.jsx'));
const TikTokShop = lazy(() => import('./screens/TikTokShop.jsx'));   // NEW - 3.140
const BanOnline = lazy(() => import('./screens/BanOnline.jsx'));     // NEW - 3.153 Bán online (Nhanh.vn)
const TonKho = lazy(() => import('./screens/TonKho.jsx'));
const HuongDan = lazy(() => import('./screens/HuongDan.jsx'));
const XemBan = lazy(() => import('./screens/XemBan.jsx'));         // NEW - 3.176 Theo dõi hàng bán (tài khoản XEM_BAN)
const BaoCaoHH = lazy(() => import('./screens/BaoCaoHH.jsx'));     // NEW - 3.179 Báo cáo hàng hóa 360°
const InBaoCaoCH = lazy(() => import('./screens/InBaoCaoCH.jsx'));           // NEW - 3.191.0 In báo cáo hàng hóa cửa hàng (SQL 330)
const DoiSoatKhoNhanh = lazy(() => import('./screens/DoiSoatKhoNhanh.jsx'));   // NEW - 3.183.0 Đối soát Kho - Nhanh (thay màn Phiếu nhập Nhanh 3.181)
const DonTikTokLienHe = lazy(() => import('./screens/DonTikTokLienHe.jsx'));   // NEW - 3.184.0 Đơn TikTok · Liên hệ (SĐT khách)
// 3.242.0: màn Sale cửa hàng nằm trong Báo cáo doanh thu & hàng hóa (phần Hệ thống cửa hàng · Chiến dịch sale) — không import riêng ở đây nữa
const PhanTichHCM = lazy(() => import('./screens/PhanTichHCM.jsx'));   // NEW - 3.240.0 Phân tích khu vực (SQL 383+)
const BanDoCuaHang = lazy(() => import('./screens/BanDoCuaHang.jsx'));
const BaoCaoDTHH = lazy(() => import('./screens/BaoCaoDTHH.jsx'));   // NEW - 3.242.0 Báo cáo doanh thu & hàng hóa (SQL 392+)
const SaleTrongBc = () => <BaoCaoDTHH dau={{ phan: 'ch', cheDo: 'sale' }} />;   // NEW - 3.242.0: id cũ salech mở thẳng chế độ Chiến dịch sale   // NEW - 3.241.0 bản đồ cửa hàng toàn quốc (NS MAP)
const TraLoiCH = lazy(() => import('./screens/pthcm/TraLoiCH.jsx'));     // NEW - 3.240.0 cửa hàng trả lời câu hỏi hằng ngày           // NEW - 3.185.0 Báo cáo Sale cửa hàng
const QuanTri = lazy(() => import('./screens/QuanTri.jsx'));
const QuanLyTaiKhoan = lazy(() => import('./screens/QuanLyTaiKhoan.jsx'));   // NEW - 3.198.0 Quản lý tài khoản (trợ lý khu vực · SQL 336)                   // NEW - 3.187.0 Quản Trị (mở bằng key, SQL 330)
const ChiaHangMoi = lazy(() => import('./screens/ChiaHangMoi.jsx'));
const DoiSale = lazy(() => import('./screens/DoiSale.jsx'));
const ChiaOnline = lazy(() => import('./screens/ChiaOnline.jsx'));   // NEW - 3.157 Chia hàng Online
const ChiaSale = lazy(() => import('./screens/ChiaSale.jsx'));       // NEW - 3.206.0 Chia hàng cửa hàng sale (SQL 344)
const TrungTamCanhBao = lazy(() => import('./screens/TrungTamCanhBao.jsx'));   // NEW - 3.219.0 Trung tâm cảnh báo Telegram (SQL 363) — thay n8n
const SangDen = lazy(() => import('./screens/SangDen.jsx'));   // NEW - 3.274.0 Cửa hàng sáng đèn (SQL 488)
const HoTro247 = lazy(() => import('./screens/HoTro247.jsx'));   // NEW - 3.221.0 Phiếu hỗ trợ 247 (SQL 365) — thay form Google Sites + Apps Script

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

// Menu "bàn làm việc": chia nhóm theo tư duy quản lý
// NEW - 3.157: menu cơ cấu lại theo việc — Tổng quan · Chia hàng · Kho & đơn · Báo cáo · Thi đua · Hỗ trợ · Cấu hình
//   (giữ nguyên tên "Đề nghị hàng" — cửa hàng đã quen; id màn không đổi nên Siêu trí tuệ / đường dẫn cũ vẫn đúng)
export const MENU = [   // NEW - 3.187.0: export để Nhật ký Quản Trị đọc tên màn hình

  { nhom: 'TỔNG QUAN', items: [
    { id: 'dashboard', ten: 'Tổng quan',      Ic: IcPulse, roles: ['DIEU_PHOI', 'ADMIN'] },
    { id: 'dieuhanh',  ten: 'Phòng điều hành', Ic: IcRadar, roles: ['DIEU_PHOI', 'ADMIN'] },
    { id: 'sangden',   ten: 'Cửa hàng sáng đèn', Ic: IcNhaDen, roles: ['DIEU_PHOI', 'ADMIN'] },   // NEW - 3.274.0 (SQL 488)
  ]},
  { nhom: 'CHIA HÀNG', items: [
    { id: 'xinhang',   ten: 'Đề nghị hàng',   Ic: IcCart,  roles: ['CH', 'DIEU_PHOI', 'ADMIN'] },
    { id: 'duyet',     ten: 'Điều phối',      Ic: IcCheck, roles: ['DIEU_PHOI', 'ADMIN'] },
    { id: 'ycdp',      ten: 'Yêu cầu ĐP',     Ic: IcCart,  roles: ['DIEU_PHOI', 'KHO', 'ADMIN'] },
    // NEW - 3.206.1: 4 loại chia hàng nằm thẳng trên menu trái, cùng nhóm CHIA HÀNG
    { id: 'chiamoi',   ten: 'Chia hàng mới',  Ic: IcSplit, roles: ['DIEU_PHOI', 'ADMIN'] },
    { id: 'doisale',   ten: 'Chia hàng đội sale', Ic: IcTeam,  roles: ['DIEU_PHOI', 'ADMIN'] },
    { id: 'chiaonline', ten: 'Chia hàng online', Ic: IcChiaOnl, roles: ['DIEU_PHOI', 'ADMIN'] },   // NEW - 3.157
    { id: 'chiasale',  ten: 'Chia hàng sale + chính', Ic: IcTag, roles: ['DIEU_PHOI', 'ADMIN'] },   // 3.261.0: thêm tab Hàng chính (SQL 469)   // NEW - 3.233.0 (SQL 376): theo nhóm cửa hàng — đổi tên từ "Chia hàng cửa hàng sale"   // NEW - 3.206.0 (SQL 344)
    { id: 'dacbiet',   ten: 'Nhóm hàng hóa', Ic: IcBox,   roles: ['DIEU_PHOI', 'ADMIN'] },   // 3.234.0: đổi tên từ Phân nhóm hàng (+ thẻ Danh sách sale nạp file)
    { id: 'nhomch',    ten: 'Nhóm cửa hàng', Ic: IcTag,   roles: ['DIEU_PHOI', 'ADMIN'] },   // NEW - 3.234.0 (SQL 376): gán nhóm Cửa hàng Sale / Cửa hàng Chính / Cửa hàng: Chính + Sale / Đội sale (3.235.0: ĐB gộp vào Chính + Sale)
  ]},
  { nhom: 'KHO & ĐƠN', items: [
    { id: 'kho',       ten: 'Kho tổng',       Ic: IcBox,   roles: ['KHO', 'DIEU_PHOI', 'ADMIN'] },
    { id: 'tonkd',     ten: 'Tồn khả dụng',   Ic: IcBox,   roles: ['KHO', 'DIEU_PHOI', 'ADMIN'] },   // v3.118.0: ẩn với cửa hàng
    { id: 'odoo',      ten: 'Đơn hàng Odoo',  Ic: IcGuiLen, roles: ['CH', 'KHO', 'DIEU_PHOI', 'ADMIN'] },
    { id: 'vandon',    ten: 'Vận đơn',        Ic: IcTruck, roles: ['CH', 'KHO', 'DIEU_PHOI', 'ADMIN'] },
    { id: 'phieunhap', ten: 'Đối soát Kho - Nhanh', Ic: IcBox, roles: ['DIEU_PHOI', 'ADMIN'] },   // NEW - 3.183.0 (SQL 325) — đổi tên từ "Phiếu nhập Nhanh", giữ id màn
  ]},
  { nhom: 'BÁO CÁO', items: [
    { id: 'baocaohh',  ten: 'Báo cáo hàng hóa', Ic: IcCot, roles: ['CH', 'DIEU_PHOI', 'ADMIN'] },   // NEW - 3.179 bán · tồn · bán + tồn — 3.179.1 mở cho Điều phối + cửa hàng (SQL 319/320/321 đã chạy)
    { id: 'inbcch',    ten: 'In báo cáo cửa hàng', Ic: IcIn, roles: ['DIEU_PHOI', 'ADMIN'] },   // NEW - 3.191.0 (SQL 330) — PDF A4 in từng cửa hàng: hình, mã gộp, tồn, sức bán, tuổi tồn
    { id: 'banonline', ten: 'Online',         Ic: IcOnline,  roles: ['DIEU_PHOI', 'ADMIN'] },   // NEW - 3.153 Nhanh.vn
    { id: 'tiktok',    ten: 'TikTok Shop',    Ic: IcTui,   roles: ['DIEU_PHOI', 'ADMIN'] },   // NEW - 3.140
    { id: 'ttlienhe', ten: 'TikTok · Liên hệ', Ic: IcGoi, roles: ['DIEU_PHOI', 'ADMIN'] },   // NEW - 3.184.0 · 3.186.0 làm lại
    { id: 'giamsat',   ten: 'Thiếu hàng',     Ic: IcAlert, roles: ['CH', 'DIEU_PHOI', 'ADMIN'] },
    { id: 'chatluong', ten: 'Chất lượng ĐN', Ic: IcAlert, roles: ['DIEU_PHOI', 'ADMIN', 'KHO'] },
  ]},
  { nhom: 'DOANH THU & HÀNG HÓA', items: [   // NEW - 3.242.0: thay nhóm CHIẾN DỊCH — Sale cửa hàng nằm trong phần Hệ thống cửa hàng (chế độ Chiến dịch sale)
    { id: 'bcdt',     ten: 'Báo cáo doanh thu & hàng hóa', Ic: IcTem, roles: ['DIEU_PHOI', 'ADMIN'] },   // NEW - 3.242.0 (SQL 392+)
  ]},
  { nhom: 'PHÂN TÍCH', items: [   // NEW - 3.240.0
    { id: 'pthcm',    ten: 'Phân tích khu vực', Ic: IcPulse, roles: ['DIEU_PHOI', 'ADMIN'] },   // 3.242.0: đổi tên (SQL 399 — 5 khu vực, mở theo quyền khu vực)
    { id: 'nsmap',    ten: 'Bản đồ cửa hàng', Ic: IcTarget, roles: ['DIEU_PHOI', 'ADMIN'] },   // NEW - 3.241.0
    { id: 'bcnhanh',  ten: 'Báo cáo nhanh',  Ic: IcCheck, roles: ['CH', 'DIEU_PHOI', 'ADMIN'] },   // Điều phối / Admin: xem trước bộ câu hỏi của cửa hàng (chỉ xem)
  ]},
  { nhom: 'THI ĐUA', items: [
    { id: 'dautruong', ten: 'Đấu trường',     Ic: IcTrophy, roles: ['CH', 'KHO', 'DIEU_PHOI', 'ADMIN'] },
  ]},
  { nhom: 'HỖ TRỢ', items: [
    { id: 'hotro247',  ten: 'Phiếu hỗ trợ 247', Ic: IcHoTro, roles: ['CH', 'KHO', 'DIEU_PHOI', 'ADMIN'] },   // NEW - 3.221.0 (SQL 365)
    { id: 'huongdan',  ten: 'Hướng dẫn cập nhật', Ic: IcCheck, roles: ['CH', 'KHO', 'DIEU_PHOI', 'ADMIN'] },
  ]},
  { nhom: 'QUẢN TRỊ', items: [   // NEW - 3.187.0: doanh thu toàn kênh + kiểm soát + nhật ký — vào bằng key riêng
    { id: 'quantri',  ten: 'Quản Trị',       Ic: IcShield, roles: ['DIEU_PHOI', 'ADMIN'] },
  ]},
  { nhom: 'CẤU HÌNH', items: [
    { id: 'lich',      ten: 'Lịch đề nghị',   Ic: IcClock, roles: ['DIEU_PHOI', 'ADMIN'] },
    { id: 'online',    ten: 'Theo dõi online', Ic: IcPulse, roles: ['ADMIN'] },
    { id: 'doisoat',   ten: 'Đối soát',       Ic: IcAlert, roles: ['ADMIN'] },
    { id: 'taikhoan',  ten: 'Quản lý tài khoản', Ic: IcTeam, roles: ['ADMIN'] },   // NEW - 3.198.0 (SQL 336)
    { id: 'thamso',    ten: 'Tham số',        Ic: IcGear,  roles: ['ADMIN'] },
    { id: 'baocaotg',  ten: 'Báo cáo Telegram', Ic: IcChat2, roles: ['ADMIN'] },
    { id: 'canhbao',   ten: 'Trung tâm cảnh báo', Ic: IcChuong, roles: ['ADMIN'] },   // NEW - 3.219.0 (SQL 363)
  ]},
];
const TAB_MAC_DINH = { CH: 'xinhang', KHO: 'kho', DIEU_PHOI: 'dashboard', ADMIN: 'dashboard', XEM_BAN: 'xemban' };
const VAI_TRO_TEN = { CH: 'Trưởng ca cửa hàng', KHO: 'Kho tổng', DIEU_PHOI: 'Điều phối', ADMIN: 'Quản trị', XEM_BAN: 'Theo dõi hàng bán' };

class ErrBound extends Component {
  constructor(p) { super(p); this.state = { loi: null }; }
  static getDerivedStateFromError(e) { return { loi: e?.message || String(e) }; }
  render() {
    if (this.state.loi) return (
      <div className="card" style={{ margin: 16, padding: 20, borderLeft: '4px solid var(--magenta)' }}>
        <div style={{ fontWeight: 700, color: 'var(--magenta)', marginBottom: 6 }}>Màn hình gặp lỗi</div>
        <div style={{ fontSize: 13, color: 'var(--ink-2)' }}>{this.state.loi}</div>
        <button className="btn btn-ghost" style={{ marginTop: 12 }} onClick={() => location.reload()}>Tải lại</button>
      </div>
    );
    return this.props.children;
  }
}

export default function App() {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem('nsflow_user')); } catch { return null; }
  });
  const [tab, setTab] = useState('xinhang');
  const [toast, setToast] = useState('');
  const [choXuLy, setChoXuLy] = useState(0);
  const [baoThieu, setBaoThieu] = useState(0);      // NEW - 304: số phiếu cửa hàng báo thiếu khi nhận, chờ xử lý
  const [moMenu, setMoMenu] = useState(false);
  const [caiApp, setCaiApp] = useState(null);       // sự kiện cài PWA (nếu trình duyệt hỗ trợ)
  // NEW - 3.145: đang mở bằng ứng dụng đã cài (cửa sổ riêng / màn hình chính) → không hiện nút "Tải ứng dụng"
  const [daCai, setDaCai] = useState(() => {
    try {
      return ['standalone', 'window-controls-overlay', 'minimal-ui', 'fullscreen'].some((m) => window.matchMedia(`(display-mode: ${m})`).matches)
        || window.navigator.standalone === true;
    } catch { return false; }
  });
  // iPhone/iPad không có hộp cài tự động → vẫn hiện nút để hướng dẫn "Thêm vào màn hình chính" khi mở bằng Safari
  const laIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const hienCai = !daCai && (!!caiApp || laIOS);
  const [banMoi, setBanMoi] = useState(null);       // {ban, bat_buoc, ghi_chu} — bản phát hành mới
  const [dem, setDem] = useState(null);            // đếm ngược tự cập nhật (giây), null = không đếm
  const banRef = useRef(new Set());                // các màn đang có thao tác dở
  const [dangBan, setDangBan] = useState(false);
  const [manXemBan, setManXemBan] = useState(() => { try { return localStorage.getItem('ns_xb_man') || null; } catch { return null; } });   // NEW - 3.242.0: XEM_BAN chọn màn mới / cũ (null = theo mặc định của tài khoản)
  // Màn con gọi: datBan('xinhang', true/false) khi bắt đầu / kết thúc việc dở.
  const datBan = (id, ban) => {
    const s = banRef.current;
    if (ban) s.add(id); else s.delete(id);
    setDangBan(s.size > 0);
  };

  useEffect(() => { document.title = `Điều phối hàng hóa — Nón Sơn · v${__APP_VERSION__}`; }, []);

  useEffect(() => {
    const h = (e) => { e.preventDefault(); setCaiApp(e); };
    window.addEventListener('beforeinstallprompt', h);
    // NEW - 3.145: cài xong thì ẩn nút "Tải ứng dụng"
    const xong = () => { setCaiApp(null); setDaCai(true); };
    window.addEventListener('appinstalled', xong);
    return () => { window.removeEventListener('beforeinstallprompt', h); window.removeEventListener('appinstalled', xong); };
  }, []);
  const taiApp = async () => {
    if (!caiApp) { baoToast('Bấm nút Chia sẻ → "Thêm vào MH chính" để cài'); return; }
    caiApp.prompt();
    const kq = await caiApp.userChoice;
    setCaiApp(null);
    if (kq?.outcome === 'accepted') setDaCai(true);
  };

  // NEW - 3.157: baoToast ỔN ĐỊNH (không đổi mỗi lần vẽ lại). Trước đây mỗi lần báo lỗi làm App vẽ lại → hàm mới →
  //   các màn có useEffect phụ thuộc baoToast gọi lại RPC → lỗi tiếp → vòng lặp dội máy chủ (24/11: 576 lần gọi / giờ).
  const henToast = useRef(null);
  const baoToast = useCallback((msg) => { setToast(msg); clearTimeout(henToast.current); henToast.current = setTimeout(() => setToast(''), 2600); }, []);
  // NEW - 3.140.1: quay về từ ủy quyền TikTok Shop (Edge Function tiktok-shop chuyển hướng về ?tiktok=ok|loi)
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const kq = p.get('tiktok');
    if (!kq) return;
    setTab('tiktok');
    setToast(kq === 'ok' ? 'Đã kết nối TikTok Shop' + (p.get('shop') ? ' · ' + p.get('shop') : '') + ' — đơn sẽ tự về mỗi 5 phút'
      : 'Kết nối TikTok Shop chưa được: ' + (p.get('ly_do') || 'không rõ lý do'));
    setTimeout(() => setToast(''), 8000);
    window.history.replaceState(null, '', window.location.pathname);
  }, []);
  // NEW - 3.153: quay về từ ủy quyền Nhanh.vn (Edge Function nhanh chuyển hướng về ?nhanh=ok|loi)
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    const kq = p.get('nhanh');
    if (!kq) return;
    setTab('banonline');
    setToast(kq === 'ok' ? 'Đã kết nối Nhanh.vn — đơn online sẽ tự về mỗi 5 phút, kéo bù lịch sử dần trong khoảng 1 giờ'
      : 'Kết nối Nhanh.vn chưa được: ' + (p.get('ly_do') || 'không rõ lý do'));
    setTimeout(() => setToast(''), 9000);
    window.history.replaceState(null, '', window.location.pathname);
  }, []);
  const dangXuat = () => { localStorage.removeItem('nsflow_user'); localStorage.removeItem('nsflow_login_at'); setUser(null); };

  // ===== TỰ CẬP NHẬT =====
  // Admin phát hành ở màn Tham số -> mọi máy nhận realtime -> hiện thanh mời cập nhật.
  // TUYỆT ĐỐI không tự tải lại khi người dùng đang thao tác dở (dangBan).
  useEffect(() => {
    if (!user) return;
    // NEW - 3.159.6: chỉ mời cập nhật khi bản phát hành MỚI HƠN bản đang chạy (bản phát hành cũ hơn → không báo, tránh tải lại vòng vòng)
    const moiHon = (a, b) => {
      const x = String(a).split('.').map((v) => parseInt(v, 10) || 0), y = String(b).split('.').map((v) => parseInt(v, 10) || 0);
      for (let i = 0; i < Math.max(x.length, y.length); i += 1) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); }
      return false;
    };
    const soanh = (d) => {
      if (!d || !d.ban || !moiHon(d.ban, __APP_VERSION__)) { setBanMoi(null); return; }
      setBanMoi({ ban: d.ban, bat_buoc: !!d.bat_buoc, ghi_chu: d.ghi_chu || '' });
    };
    const hoi = () => sb.rpc('fn_phien_ban').then(({ data }) => soanh(data), () => {});
    hoi();
    const ch = sb.channel('phien_ban').on('postgres_changes',
      { event: 'INSERT', schema: 'chiahang', table: 'phien_ban' }, hoi).subscribe();
    const t = setInterval(hoi, 15 * 60000);          // lưới an toàn nếu realtime rớt
    const khiHien = () => { if (document.visibilityState === 'visible') hoi(); };
    document.addEventListener('visibilitychange', khiHien);
    return () => { sb.removeChannel(ch); clearInterval(t); document.removeEventListener('visibilitychange', khiHien); };
  }, [user]);

  // Đổi URL để bỏ qua bản HTML còn nằm trong bộ nhớ đệm của trình duyệt.
  const capNhatNgay = () => location.replace(location.pathname + '?v=' + encodeURIComponent(banMoi?.ban || Date.now()));

  // Rảnh tay thì đếm ngược rồi tự cập nhật; đang làm dở thì dừng đếm ngay.
  useEffect(() => {
    if (!banMoi) { setDem(null); return; }
    if (dangBan) { setDem(null); return; }
    setDem(banMoi.bat_buoc ? 20 : 60);
    const t = setInterval(() => setDem((v) => {
      if (v === null) return null;
      if (v <= 1) { clearInterval(t); capNhatNgay(); return 0; }
      return v - 1;
    }), 1000);
    return () => clearInterval(t);
  }, [banMoi, dangBan]);

  // Nhịp tim: báo online + màn đang xem, mỗi 60s. Cũng gửi ngay khi đổi màn.
  useEffect(() => {
    if (!user) return;
    let dung = false;
    const nhip = () => {
      if (dung) return;
      sb.rpc('fn_ghi_nhip', { p_ma: user.ma_dang_nhap, p_ma_ch: user.ma_ch || null, p_man: tab })
        .then(() => {}, () => {});   // im lặng nếu lỗi mạng, không phiền người dùng
    };
    nhip();
    const t = setInterval(nhip, 60000);
    return () => { dung = true; clearInterval(t); };
  }, [user, tab]);

  // Đăng nhập duy trì 1 tuần: tự logout vào 0h thứ 2. Kiểm khi mở app + mỗi phút.
  // NEW - 3.176: tài khoản Theo dõi hàng bán (XEM_BAN) KHÔNG BAO GIỜ tự đăng xuất (phiên máy chủ vĩnh viễn)
  useEffect(() => {
    if (!user || user.vai_tro === 'XEM_BAN') return;
    const motThu2 = () => {
      // mốc 0h thứ 2 kế tiếp kể từ lúc đăng nhập
      const loginAt = Number(localStorage.getItem('nsflow_login_at') || Date.now());
      const d = new Date(loginAt);
      const day = d.getDay();                     // 0=CN,1=T2...
      const toMon = (day === 1 ? 7 : ((8 - day) % 7)) || 7;
      const han = new Date(d); han.setDate(d.getDate() + toMon);
      han.setHours(0, 0, 0, 0);
      return han.getTime();
    };
    const kiem = () => { if (Date.now() >= motThu2()) { baoToast('Phiên tuần đã hết — đăng nhập lại'); dangXuat(); } };
    kiem();
    const t = setInterval(kiem, 60000);
    return () => clearInterval(t);
  }, [user]);

  // NEW - 304: Quản trị / Điều phối — đếm phiếu cửa hàng báo thiếu khi nhận (2 phút / lần khi đang mở app, và ngay khi xử lý xong)
  useEffect(() => {
    if (!user || !['ADMIN', 'DIEU_PHOI'].includes(user.vai_tro)) { setBaoThieu(0); return undefined; }
    let song = true;
    const dem = async () => {
      if (document.visibilityState === 'hidden') return;
      const { data, error } = await sb.rpc('fn_odoo_bao_thieu_dem', { p_token: user.token });
      if (song && !error) setBaoThieu(data?.so || 0);
    };
    dem();
    const t = setInterval(dem, 120000);
    document.addEventListener('visibilitychange', dem);
    window.addEventListener('ns-bao-thieu-doi', dem);
    return () => { song = false; clearInterval(t); document.removeEventListener('visibilitychange', dem); window.removeEventListener('ns-bao-thieu-doi', dem); };
  }, [user]);

  useEffect(() => {
    if (!user) return;
    // NEW - 3.219.0: mở thẳng 1 màn qua đường dẫn ?man=<id màn> (nút bấm trong tin Telegram) — chỉ khi vai trò được phép
    const man = new URLSearchParams(window.location.search).get('man');
    // NEW - 3.221.0: nút "Mở phiếu trong app" trên Telegram → ?man=hotro247&phieu=<mã> mở thẳng phiếu
    const phieu = new URLSearchParams(window.location.search).get('phieu');
    if (phieu && /^[A-Za-z0-9-]{4,40}$/.test(phieu)) window.__nsMoPhieu = phieu;
    const duocMo = man && MENU.some((g) => g.items.some((i) => i.id === man && i.roles.includes(user.vai_tro)));
    setTab(duocMo ? man : (TAB_MAC_DINH[user.vai_tro] || 'dashboard'));
    if (man) window.history.replaceState(null, '', window.location.pathname);
    if (user.vai_tro === 'XEM_BAN') return undefined;   // NEW - 3.176: màn riêng, không đếm đơn đề nghị
    const dem = async () => {
      const tt = user.vai_tro === 'KHO' ? 'LEN_ODOO' : 'GUI';
      const { count } = await sb.from('don_xin_hang')
        .select('id', { count: 'exact', head: true }).eq('trang_thai', tt);
      setChoXuLy(count || 0);
    };
    dem();
    const ch = sb.channel('don').on('postgres_changes',
      { event: '*', schema: 'chiahang', table: 'don_xin_hang' }, dem).subscribe();
    return () => sb.removeChannel(ch);
  }, [user]);

  const [gon, setGon] = useState(() => localStorage.getItem('nsflow_side_gon') === '1');
  const doiGon = () => setGon((v) => { localStorage.setItem('nsflow_side_gon', v ? '0' : '1'); return !v; });
  const { bt: baoTri, hoi: hoiBaoTri } = useBaoTri(user);   // v3.119.0: khoá app bảo trì (Tham số)
  // NEW - 3.198.0: màn khác mở 1 màn theo id (vd Tham số → Quản lý tài khoản)
  useEffect(() => { const h = (e) => { if (e.detail) { setTab(e.detail); setMoMenu(false); } }; window.addEventListener('ns-chon-tab', h); return () => window.removeEventListener('ns-chon-tab', h); }, []);

  if (!user) return <Login onOk={(u) => { localStorage.setItem('nsflow_user', JSON.stringify(u)); localStorage.setItem('nsflow_login_at', String(Date.now())); setUser(u); }} />;

  // NEW - 3.242.0: tài khoản XEM_BAN → khung riêng (không menu, không khoá bảo trì):
  //   · chức danh "Sale cửa hàng" → Báo cáo doanh thu & hàng hóa, mở thẳng phần Hệ thống cửa hàng · Chiến dịch sale (thay màn Sale cửa hàng riêng của 3.212.3)
  //   · trợ lý / theo dõi đặc biệt → mặc định Báo cáo doanh thu & hàng hóa; màn cũ "Theo dõi hàng bán" chạy song song (chuyển qua lại, nhớ lựa chọn)
  if (user.vai_tro === 'XEM_BAN') {
    const laSale = ['sale cửa hàng', 'ban chỉ đạo khu vực'].includes(String(user.chuc_danh || '').trim().replace(/\s+/g, ' ').toLowerCase());   // 3.242.2: + Ban chỉ đạo khu vực (máy chủ: _fn_cd_chi_xem)
    // mặc định: trợ lý khu vực → màn mới; tài khoản theo dõi đặc biệt (vd TGĐ) → giữ màn cũ quen dùng, có nút chuyển sang màn mới
    const laTroLy = String(user.chuc_danh || '').trim().toLowerCase().startsWith('trợ lý');
    const manXb = laSale ? 'moi' : (manXemBan || (laTroLy ? 'moi' : 'cu'));
    const doiMan = (m) => { setManXemBan(m); try { localStorage.setItem('ns_xb_man', m); } catch { /* bỏ qua */ } };
    return (
      <Ctx.Provider value={{ user, baoToast, dangXuat, datBan }}>
        {manXb === 'ptkv' ? (
          <div className="xsc">
            <div className="bcdt-ve"><button className="dh-nut-trang bcdt-ve-nut" onClick={() => doiMan('moi')}>← Báo cáo doanh thu &amp; hàng hóa</button></div>
            <ErrBound><Suspense fallback={<div className="xb-cho">Đang mở…</div>}><PhanTichHCM /></Suspense></ErrBound>
          </div>
        ) : manXb === 'moi' ? (
          <div className="xsc">
            <ErrBound><Suspense fallback={<div className="xb-cho">Đang mở…</div>}>
              <BaoCaoDTHH dau={laSale ? { phan: 'ch', cheDo: 'sale' } : undefined} dangXuat={dangXuat} chuyenCu={laSale ? undefined : () => doiMan('cu')}
                moPhanTich={laSale ? undefined : () => doiMan('ptkv')} />
            </Suspense></ErrBound>
          </div>
        ) : (
          <ErrBound><Suspense fallback={<div className="xb-cho">Đang mở…</div>}>
            <XemBan user={user} dangXuat={dangXuat} capNhat={banMoi ? (dem !== null ? dem : 0) : null} chuyenMoi={() => doiMan('moi')} />
          </Suspense></ErrBound>
        )}
        {toast && <div className="toast" role="status">{toast}</div>}
      </Ctx.Provider>
    );
  }

  // v3.119.0: đang bảo trì và vai trò này bị khoá -> chỉ hiện màn thông báo (máy chủ cũng từ chối mọi thao tác)
  if (baoTri?.khoa) return <ManBaoTri bt={baoTri} user={user} onKiem={hoiBaoTri} dangXuat={dangXuat} />;

  const Screen = { dashboard: Dashboard, xinhang: XinHang, duyet: Duyet, kho: Kho, lich: Lich, dautruong: DauTruong,
    giamsat: GiamSat, chiamoi: ChiaHangMoi, doisale: DoiSale, chiasale: ChiaSale, chiahang: ChiaHangMoi, dacbiet: PhanNhomHang, nhomch: NhomCuaHangMan, online: TheoDoiOnline, vandon: VanDon, thamso: ThamSo, doisoat: DoiSoat, ycdp: YeuCauDieuPhoi, chatluong: ChatLuongDN, dieuhanh: PhongDieuHanh, baocaotg: BaoCaoTelegram, odoo: OdooDon, tiktok: TikTokShop, banonline: BanOnline, tonkd: TonKho, huongdan: HuongDan, chiaonline: ChiaOnline, baocaohh: BaoCaoHH, inbcch: InBaoCaoCH, phieunhap: DoiSoatKhoNhanh, ttlienhe: DonTikTokLienHe, salech: SaleTrongBc, bcdt: BaoCaoDTHH, pthcm: PhanTichHCM, nsmap: BanDoCuaHang, bcnhanh: TraLoiCH, quantri: QuanTri, taikhoan: QuanLyTaiKhoan, canhbao: TrungTamCanhBao, hotro247: HoTro247, sangden: SangDen }[tab]
    || (user.vai_tro === 'KHO' ? Kho : XinHang);
  const tabDem = user.vai_tro === 'KHO' ? 'kho' : 'duyet';
  const chonTab = (id) => { setTab(id); setMoMenu(false); };
  // NEW - 304: bấm số đỏ báo thiếu -> mở Đơn hàng Odoo, lọc sẵn thẻ "Nhận thiếu"
  const moBaoThieu = (e) => {
    e.stopPropagation();
    try { sessionStorage.setItem('ns_odoo_nhom', 'bao_thieu'); } catch { /* bỏ qua */ }
    window.dispatchEvent(new CustomEvent('ns-odoo-nhom', { detail: 'bao_thieu' }));
    chonTab('odoo');
  };

  const sidebar = (
    <aside className={'sidebar' + (moMenu ? ' open' : '') + (gon ? ' gon' : '')} aria-label="Menu">
      <button className="side-toggle" onClick={doiGon}
        title={gon ? 'Mở rộng menu' : 'Thu gọn menu'} aria-label="Thu gọn / mở rộng menu">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"
          style={{ transform: gon ? 'rotate(180deg)' : 'none', transition: 'transform .25s' }}>
          <path d="M15 18l-6-6 6-6" /></svg>
      </button>
      <div className="side-logo">
        <div className="t">{gon ? 'ĐP' : 'ĐIỀU PHỐI HÀNG HÓA'}</div>
        {!gon && <div className="s">Nón Sơn · đề nghị & điều chuyển</div>}
        <div className="s" style={{ opacity: .55, fontSize: 10.5, marginTop: 2 }}>v{__APP_VERSION__}</div>
      </div>
      <div className="side-nav">
      {MENU.map((g) => {
        const items = g.items.filter((t) => t.roles.includes(user.vai_tro));
        if (!items.length) return null;
        return (
          <div key={g.nhom}>
            <div className="side-group">{gon ? '·' : g.nhom}</div>
            {items.map(({ id, ten, Ic }) => (
              <button key={id} className={'side-item' + (tab === id ? ' on' : '')}
                onClick={() => chonTab(id)} title={gon ? ten : undefined}>
                <Ic /><span className="side-txt">{ten}</span>
                {id === tabDem && choXuLy > 0 && <span className="badge-dot">{choXuLy}</span>}
                {id === 'odoo' && baoThieu > 0 && (
                  <span className="badge-dot" role="button" title="Cửa hàng báo thiếu khi nhận — bấm để xem" onClick={moBaoThieu}>{baoThieu}</span>)}
              </button>
            ))}
          </div>
        );
      })}
      </div>
      <div className="side-user">
        {!gon && <><div className="n">{user.ten}</div>
        <div className="r mono">{user.ma_dang_nhap} · {VAI_TRO_TEN[user.vai_tro] || user.vai_tro}</div></>}
        {hienCai && <button className="side-install" onClick={taiApp} title={gon ? 'Tải ứng dụng' : undefined}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ verticalAlign: -3, flexShrink: 0 }}>
            <path d="M12 3v12M7 10l5 5 5-5M5 21h14" /></svg>
          {!gon && ' Tải ứng dụng'}
        </button>}
        <button className="side-out" onClick={dangXuat} title={gon ? 'Đăng xuất' : undefined}>
          <IcOut style={{ verticalAlign: -3 }} />{!gon && ' Đăng xuất'}</button>
      </div>
    </aside>
  );

  return (
    <Ctx.Provider value={{ user, baoToast, dangXuat, datBan }}>
      <div className="ws">
        {sidebar}
        {moMenu && <div className="m-cover" onClick={() => setMoMenu(false)} />}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="mtop">
            <button className="mtop-btn" onClick={() => setMoMenu(true)} aria-label="Mở menu">
              <IcSearch style={{ display: 'none' }} />
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                strokeWidth="2" strokeLinecap="round"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
            </button>
            <div className="t">ĐIỀU PHỐI HÀNG HÓA</div>
          </div>
          <DaiBaoTri bt={baoTri} chonTab={user.vai_tro === 'ADMIN' ? chonTab : null} />
          <main className="main" data-tab={tab}>
            <ErrBound key={tab}><Suspense fallback={<div className="card" style={{ padding: 34, textAlign: 'center', color: 'var(--ink-2)' }}>Đang mở màn hình…</div>}>
              <Screen chonTab={chonTab} tab={tab} />
            </Suspense></ErrBound>
          </main>
        </div>
        {banMoi && (
          <div className={'capnhat-bar' + (banMoi.bat_buoc ? ' bb' : '')} role="status">
            <span className="cn-ic" aria-hidden="true">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 20V5M6 11l6-6 6 6" /></svg>
            </span>
            <div className="cn-txt">
              <b>Đã có bản mới {banMoi.ban}</b>
              <small>
                {dangBan ? 'Làm xong việc đang dở rồi cập nhật — số đang nhập vẫn được giữ'
                  : dem !== null ? `Tự cập nhật sau ${dem} giây`
                  : (banMoi.ghi_chu || 'Cập nhật để dùng tính năng mới nhất')}
              </small>
            </div>
            <button className="btn btn-hd cn-nut" onClick={capNhatNgay}>Cập nhật ngay</button>
            {!banMoi.bat_buoc && <button className="cn-sau" onClick={() => setBanMoi(null)}>Để sau</button>}
          </div>
        )}
        <OdooHost user={user} baoToast={baoToast} />
        <BanTinHost user={user} baoToast={baoToast} />
        {/* NEW - 3.127 SIÊU TRÍ TUỆ: trợ lý AI điều hành — có ở mọi tab */}
        <SieuTriTueHost user={user} tab={tab} chonTab={chonTab} baoToast={baoToast}
          tabsDuoc={MENU.flatMap((g) => g.items).filter((t) => t.roles.includes(user.vai_tro)).map(({ id, ten }) => ({ id, ten }))} />
        {toast && <div className="toast" role="status">{toast}</div>}
      </div>
    </Ctx.Provider>
  );
}
