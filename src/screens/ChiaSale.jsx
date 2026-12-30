// =====================================================================================================
// NEW - 3.206.0: CHIA HÀNG CỬA HÀNG SALE (SQL 344) · 3.233.0 (SQL 376): đổi thành "CHIA HÀNG SALE" theo NHÓM CỬA HÀNG
//   Ô tìm cửa hàng / đội đầu màn tự nhận nhóm (fn_nhom_ch_nhe): Cửa hàng sale (cột SALE CH) · Cửa hàng: Chính + Sale (cột CỬA HÀNG CHÍNH + SALE)
//   · (3.235.0: Điểm bán đã gộp vào Cửa hàng: Chính + Sale) → bảng chia chỉ có mã được phép của nhóm đó (fn_chia_sale_nhom) · Đội sale → mở Chia hàng
//   đội sale (giữ luật cũ) · nhóm chính + sale có nút Hàng chính → Chia hàng mới (mọi mã trừ thu hồi). Mỗi nhóm giữ riêng cột + số đang chia.
//   Máy chủ kiểm lần cuối khi tạo đơn (fn_odoo_chuan_bi, màn chia_sale): mã ngoài danh sách của nhóm nơi nhận → chặn. Thẻ Quản lý: nạp danh sách + gán nhóm.
//   Bảng chia: mỗi SẢN PHẨM 1 hàng ngang (STT · hình · mã · tên · tồn khả dụng kho sale · tổng chia · còn lại) — khối này CỐ ĐỊNH bên trái,
//   mỗi CỬA HÀNG 1 cột dọc (chỉ phần cột cửa hàng cuộn ngang khi nhiều). Sản phẩm xếp tồn nhiều → ít.
//   Cửa hàng: danh sách cửa hàng sale (Sale cửa hàng › Quản lý) — chọn 5 / 7 / 10… cửa hàng để chia; bổ sung cửa hàng mới ngay tại đây.
//   Hàng: CHỈ mã trong danh sách hàng sale. Kho nguồn: mũ bảo hiểm → kho_tong_ma.BH_SALE, nón vải → NV_SALE.
//   Tổng theo từng sản phẩm (cột "Chia" bên trái) + theo từng cửa hàng (dòng tiêu đề cột) + tổng chung (góc trái trên).
//   Nhập nhanh: Enter / mũi tên di chuyển như Excel, dán khối số từ Excel, điền nhanh N cái mỗi ô / chia đều tồn.
//   Xong → Tạo đơn Odoo: mỗi (kho nguồn × cửa hàng) = 1 đơn, mở hộp gửi Odoo dùng chung (lý do mặc định "Hàng sales", tiền tố HS).
//   Bản nháp (cửa hàng đã chọn + số đã nhập) tự lưu trên máy, tải lại trang không mất.
//   NEW - 3.207.0: giống Chia hàng đội sale — gộp theo MẪU (hàng tiêu đề nhóm, thu gọn / mở được), các size cùng mẫu-màu nằm liền nhau S → M → L → XL;
//     bấm tên cột để sắp xếp, phễu lọc từng cột + hàng ô lọc dưới tiêu đề (cú pháp chung: 5 · >5 · >=5 · <3 · !=0 · 5-10 · 1;3;5), hàng Σ tổng;
//     lọc nhanh Còn tồn / Đã chia / Chưa chia / Vượt tồn + chọn mẫu. Mã hiện ĐỦ (bỏ dòng tên nhỏ).
//   NEW - 3.208.0 (SQL 345): CỘT THAM CHIẾU cho cửa hàng sale CŨ — 1 màn dùng chung cho cửa hàng sale mới lẫn cũ:
//     chọn 1 cửa hàng tham chiếu (bấm tên cột cửa hàng, hoặc ô Tham chiếu — được chọn cả cửa hàng KHÔNG nằm trong bảng để mượn số bán
//     của cửa hàng cũ tương tự cho cửa hàng mới) → 2 cột cố định trái: Bán trong kỳ (+ trung bình / ngày) · Tồn cửa hàng hiện tại.
//     Kỳ: Từ triển khai (mặc định — tính riêng từng cửa hàng) · 7 · 14 · 30 ngày · Tùy chọn từ → đến. Cột đang tham chiếu tô xanh.
//     Đầu mỗi cột cửa hàng có luôn "có N · bán N". Điền nhanh thêm kiểu "Theo sức bán": ô trống = TB/ngày × số ngày − tồn cửa hàng.
//   NEW - 3.209.0 (SQL 346): GIỮ HÀNG NỘI BỘ khi nhiều người cùng chia — số đang gõ = GIỮ NHÁP trên máy chủ (gửi sau ~1 giây, mỗi 15 giây gửi lại
//     để gia hạn khi còn thao tác; bỏ dở 4 giờ tự trả). Cột Tồn = tồn khả dụng kho, dòng nhỏ "−N" = người khác đang chia (rê chuột xem ai);
//     Còn / vượt tồn / điền nhanh đều tính trên phần còn được chia. Cập nhật tức thời giữa các máy (kênh phát sóng) + hỏi lại mỗi 15 giây.
//     Tạo đơn: máy chủ đổi nháp → giữ chỗ đơn trong cùng lần xử lý (không trừ 2 lần). Tồn cửa hàng = thực + đang về.
//   NEW - 3.261.0 (SQL 469): thêm tab HÀNG CHÍNH ở đầu màn — cùng bảng chia, cùng thao tác; chỉ mã trong danh sách hàng chính (ds_hang_chinh),
//     chỉ xuất từ kho chính (BH_CHINH / NV_CHINH), chia cho cửa hàng nhóm Chính + Sale / Chính. Số đang chia, cột, bộ lọc giữ riêng với Hàng sale.
//     Máy chủ kiểm lại khi tạo đơn (màn chia_chinh). Danh sách mã xem / thêm / tắt ở nút "Danh sách mã".
// =====================================================================================================
import { lazy, memo, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { sb } from '../lib/supabase.js';
import { useApp } from '../App.jsx';
import { useOdooCfg, moOdoo, gomDon } from '../lib/odoo.js';
import { Sel, isoVN } from '../lib/ui.jsx';
import { IcRefresh, IcGuiLen, IcAlert, IcLoc, IcMoRong, IcThuNho, IcSearch } from '../lib/icons.jsx';
import { boLocSo, boLocChu, ThCot, soSanh } from './DsLocCot.jsx';
import { NHOM_SALE, tenNhomSale, napNhomSale } from './salech/chung.jsx';
import { datMo } from '../lib/sttCau.js';   // NEW - 3.233.0: mở Chia hàng đội sale đúng đội

const LS = 'ns_chia_sale_v1';
const docLs = (k = LS) => { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } };
const ghiLs = (k, o) => { try { localStorage.setItem(k, JSON.stringify(o)); } catch { /* bỏ qua */ } };
// NEW - 3.233.0: NHÓM CỬA HÀNG (SQL 376)
export const NHOM_CH = { SALE: ['Cửa hàng Sale', 'cửa hàng sale'], CH_CS: ['Cửa hàng: Chính + Sale', 'cửa hàng'], DB_CS: ['Cửa hàng: Chính + Sale', 'cửa hàng'],   // 3.235.0 (SQL 378): Điểm bán gộp vào Cửa hàng: Chính + Sale
  DOI: ['Đội sale', 'đội'], CHINH: ['Cửa hàng Chính', 'cửa hàng'], HC: ['Hàng chính', 'cửa hàng'] };   // HC = tab Hàng chính (SQL 469), không phải nhóm cửa hàng
const NHOM_CHIA = ['SALE', 'CH_CS'];
const NHAN_CHINH = ['CH_CS', 'DB_CS', 'CHINH'];   // NEW - 3.261.0: nhóm cửa hàng nhận hàng chính
const COT_FILE = { SALE: 'SALE CH', CH_CS: 'CỬA HÀNG CHÍNH + SALE' };
const moTab = (t) => window.dispatchEvent(new CustomEvent('ns-chon-tab', { detail: t }));
const fmt = (n) => Number(n || 0).toLocaleString('vi-VN');
const fmt1 = (n) => Number(n || 0).toLocaleString('vi-VN', { maximumFractionDigits: 1 });
const ngayVN = (s) => (s ? String(s).slice(8, 10) + '/' + String(s).slice(5, 7) : '');
const giaK = (v) => (v >= 1e6 ? (Math.round(v / 1e5) / 10).toLocaleString('vi-VN') + 'tr' : Math.round((v || 0) / 1000) + 'k');
const kd = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
const opNhomSale = () => Object.entries(NHOM_SALE).map(([k, [t]]) => ({ value: k, label: t }));   // NEW - 3.220.0: tên nhóm theo máy chủ (SQL 364)
const tenGon = (t) => String(t || '').replace(/^(Cửa hàng|CH)\s+/i, '').replace(/^[A-ZĐ]{3}\s+/, '').replace(/\s*\(CH\)\s*$/, '');
// NEW - 3.207.0: tách size cuối mã (chỉ khi đúng size chuẩn) — giống Chia hàng đội sale
const SIZE = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '2XL', 'XXXL', '3XL', '4XL', 'FS', 'F'];
const tachSize = (ma) => { const i = String(ma || '').lastIndexOf('-'); if (i > 0) { const z = ma.slice(i + 1).toUpperCase(); if (SIZE.includes(z)) return [ma.slice(0, i), z]; } return [ma || '', '']; };
const thuTuSize = (z) => { const i = SIZE.indexOf(z); return i < 0 ? 99 : i; };
const LS_LOC = 'ns_chia_sale_loc_v1';
// NEW - 3.217.0 (SQL 361): mục PHỤ KIỆN — mã phụ kiện xuất từ kho phụ kiện (PK05001), thành đơn riêng; "Tất cả" vẫn chỉ là hàng sale
//   (mũ bảo hiểm + nón vải) để điền nhanh không đụng phụ kiện; số bán tham chiếu có cả phụ kiện.
// NEW - 3.214.0 (SQL 358): CỘT CỬA HÀNG THEO TÀI KHOẢN — kéo tên cửa hàng ở đầu cột sang trái / phải để đổi chỗ; danh sách cột + thứ tự lưu
//   trên hệ thống theo người đăng nhập (fn_cai_dat_lay / fn_cai_dat_luu, khóa 'chia_sale.cot') → mở máy khác vẫn đúng cột, đúng thứ tự.
// NEW - 3.210.3: thẻ "Đơn đã gửi" — xem lại các đơn chia hàng cửa hàng sale đã tạo (dùng chung màn Đơn hàng Odoo, lọc sẵn màn chia_sale)
const OdooDon = lazy(() => import('./OdooDon.jsx'));
const DsHangChinh = lazy(() => import('./chiasale/DsHangChinh.jsx'));   // NEW - 3.261.0
const docLoc = (hc) => { try { return JSON.parse(localStorage.getItem(LS_LOC + (hc ? '_HC' : ''))) || {}; } catch { return {}; } };
const LOC_NHANH = [['con', 'Có hàng', 'Mã còn tồn ở kho sale HOẶC còn hàng ở kho chính chưa chuyển sang kho sale (chia trước / chia âm được) · mã đã chia vẫn hiện'],   // NEW - 3.230.0 (SQL 374)
  ['da', 'Đã chia', 'Mã đã nhập số cho ít nhất 1 cửa hàng'],
  ['chua', 'Chưa chia', 'Mã chưa nhập số cho cửa hàng nào'], ['vuot', 'Vượt tồn', 'Mã chia nhiều hơn tồn khả dụng']];
// lọc chữ: "=A;B" đúng giá trị (như phễu) · còn lại: chứa mọi từ, không phân biệt dấu
const locChu = (chuoi) => {
  const t = String(chuoi || '').trim(); if (!t) return null;
  if (t.startsWith('=') || t === '∅') return boLocChu(t);
  const tu = kd(t).split(/\s+/).filter(Boolean);
  return (v) => { const h = kd(v); return tu.every((w) => h.includes(w)); };
};
const tinhCua = (t) => (String(t || '').match(/^([A-ZĐ]{3})\s/) || [])[1] || '';

function BangChia({ nhom: nhomCh, thanhNhom, themMa, daThem }) {
  const { user, baoToast } = useApp();
  const laChinh = nhomCh === 'HC';   // NEW - 3.261.0: tab Hàng chính
  const man = laChinh ? 'chia_chinh' : 'chia_sale'; const tenHang = laChinh ? 'hàng chính' : 'hàng sale'; const tenKho = laChinh ? 'kho chính' : 'kho sale';
  const odoo = useOdooCfg(user);
  const lsKey = LS + (nhomCh === 'SALE' ? '' : '_' + nhomCh);   // NEW - 3.233.0: mỗi nhóm giữ riêng cột + số đang chia
  const khoaCot = 'chia_sale.cot' + (nhomCh === 'SALE' ? '' : '.' + nhomCh);
  const [tenNhom, donVi] = NHOM_CH[nhomCh] || NHOM_CH.SALE;
  const ls0 = useMemo(() => docLs(lsKey), [lsKey]);
  const [d, setD] = useState(null);
  const [dang, setDang] = useState(false);
  const [loi, setLoi] = useState('');
  const [chon, setChon] = useState(ls0.chon || []);          // mã cửa hàng đang chia (theo thứ tự cột)
  const [sl, setSl] = useState(ls0.sl || {});                // { barcode: { ma_ch: số } }
  const loc0 = useMemo(() => docLoc(laChinh), [laChinh]);
  const [ng, setNg] = useState(loc0.ng || '');
  const [sx, setSx] = useState(loc0.sx || 'nhom');                 // nhom: gộp theo mẫu · ton · chia · ma
  const [sapCot, setSapCot] = useState(loc0.sapCot || null);         // bấm tên cột: { k, g }
  const [locCot, setLocCot] = useState(loc0.locCot || {});           // ô lọc / phễu từng cột
  const [nhanh, setNhanh] = useState(loc0.nhanh || ['con']);         // lọc nhanh
  const [mau, setMau] = useState(loc0.mau || '');                    // chọn 1 mẫu
  const [thu, setThu] = useState(loc0.thu || []);                    // mẫu đang thu gọn
  const [tc, setTc] = useState(loc0.tc === undefined ? null : loc0.tc); // cửa hàng tham chiếu: null = cột đầu tiên · '' = ẩn · '*' = cộng các cột
  const [ky, setKy] = useState(() => { const k0 = loc0.ky || { k: 'tk', tu: '', den: '' }; return nhomCh !== 'SALE' && k0.k === 'tk' ? { ...k0, k: 30 } : k0; }); // kỳ số bán: tk (từ triển khai) · 7 · 14 · 30 · tuy — NEW - 3.233.0: nhóm chính + sale không có ngày triển khai → mặc định 30 ngày
  const [ban, setBan] = useState(null);                              // { den, ch: { ma: { tu, den, n, b: Map(barcode → số bán), t } } }
  const [dangBan, setDangBan] = useState(false);
  const [moChon, setMoChon] = useState(false);
  const [nbTu, setNbTu] = useState(null);     // NEW - 3.236.0: bấm ⧉ ở cột → chọn cửa hàng → chép số của cột này sang cửa hàng vừa thêm
  const [hoiNb, setHoiNb] = useState(null);   // { them: [mã CH vừa thêm], tu: mã CH nguồn }
  const [keo, setKeo] = useState(null);   // NEW - 3.214.0: { tu: cột đang kéo, den: cột đang trỏ, ben: 'trai' | 'phai' }
  const [dien, setDien] = useState({ kieu: 'moi', n: 1, max: 3, x: 14 });
  const [xem, setXem] = useState(loc0.xem === 'don' ? 'don' : 'chia');   // 3.234.0: danh sách sale → màn Nhóm hàng hóa · nhóm cửa hàng → menu Nhóm cửa hàng   // NEW - 3.210.3: chia | don (đơn đã gửi)
  const lan = useRef(0);

  const tai = useCallback(async () => {
    const l = ++lan.current; setDang(true); setLoi('');
    const { data, error } = await (laChinh ? sb.rpc('fn_chia_chinh_du_lieu', { p_token: user.token }) : sb.rpc('fn_chia_sale_nhom', { p_token: user.token, p_nhom: nhomCh }));   // NEW - 3.233.0 (SQL 376)
    if (l !== lan.current) return;
    setDang(false);
    if (error) { setLoi(/could not find|PGRST202/i.test(error.message || '') ? `Máy chủ chưa cập nhật phần chia ${tenHang}` : error.message); return; }
    if (data?.nhom_ds) napNhomSale(data.nhom_ds); setD(data);
  }, [user.token, nhomCh, laChinh, tenHang]);
  useEffect(() => { tai(); }, [tai]);
  // NEW - 3.279.0: hết giờ gộp tồn kho chính → tự tải lại để trở về bình thường
  useEffect(() => {
    if (!d?.gop_den) return undefined;
    const con = new Date(d.gop_den).getTime() - Date.now() + 3000;
    if (!(con < 2e9)) return undefined;
    const h = setTimeout(() => tai(), Math.max(con, 3000)); return () => clearTimeout(h);
  }, [d?.gop_den, tai]);
  useEffect(() => { ghiLs(lsKey, { chon, sl }); }, [lsKey, chon, sl]);
  useEffect(() => { try { localStorage.setItem(LS_LOC + (laChinh ? '_HC' : ''), JSON.stringify({ ng, sx, sapCot, locCot, nhanh, mau, thu, tc, ky, xem })); } catch { /* bỏ qua */ } }, [ng, sx, sapCot, locCot, nhanh, mau, thu, tc, ky, xem]);

  // ----- dữ liệu -----
  const sp = useMemo(() => (d?.sp || []).map((r, i) => ({ i, barcode: r[0], ma: r[1], mm: r[2], ng: r[3], sku: r[4], ten: r[5], hinh: r[6],
    goc: r[7], sale: r[8], kho: r[9], ton: r[10], thuc: r[11], giu: r[12], tc: r[13] || 0, gop: r[14] || 0,   // NEW - 3.279.0: gop = phần tồn kho chính đã cộng sẵn trong ton (tới giờ hẹn) · 3.230.0: tc = tồn kho chính (TP05006 / TP05002) chưa chuyển sang kho sale
    ...(([nm, size]) => ({ nm, size, mau: r[2] || nm }))(tachSize(r[1])) })), [d]);
  const dsMau = useMemo(() => {   // mẫu → số mã còn tồn · tồn (cho ô chọn mẫu)
    const m = new Map(); sp.forEach((p) => { if (ng ? p.ng !== ng : p.ng === 'PK') return;   // NEW - 3.217.0: mẫu theo mục đang xem
      const o = m.get(p.mau) || { n: 0, t: 0 }; if (p.ton > 0) { o.n++; o.t += p.ton; } m.set(p.mau, o); });
    return [...m.entries()].sort((a, b) => b[1].t - a[1].t || a[0].localeCompare(b[0]));
  }, [sp, ng]);
  const dsCh = useMemo(() => (d?.ch || []).map(([ma, ten, kv, nhom, bd, hd]) => ({ ma, ten, kv, nhom, bd, hd })), [d]);
  const chMap = useMemo(() => Object.fromEntries(dsCh.map((c) => [c.ma, c])), [dsCh]);
  // tồn hiện có tại cửa hàng: { ma_ch: { i: tồn } } + tổng hàng sale đang có
  const tonCh = useMemo(() => {
    const m = {};
    // NEW - 3.209.0: [i, thực, đang về] → o = thực + về (dùng để chia) · th / ve để hiện chi tiết
    Object.entries(d?.ton_ch || {}).forEach(([ma, a]) => { const o = {}, th = {}, ve = {}; let t = 0, tv = 0;
      a.forEach(([i, n, v]) => { const x = (n || 0) + (v || 0); o[i] = x; th[i] = n || 0; ve[i] = v || 0; t += x; tv += v || 0; }); m[ma] = { o, th, ve, t, tv }; });
    return m;
  }, [d]);
  const cot = useMemo(() => chon.filter((m) => chMap[m] || !d), [chon, chMap, d]);

  // ----- NEW - 3.208.0: tham chiếu -----
  const tcHieu = tc === null ? (cot[0] || '') : (tc === '*' ? (cot.length ? '*' : '') : (chMap[tc] || !d ? tc : ''));
  const canBan = useMemo(() => [...new Set([...cot, ...(tcHieu && tcHieu !== '*' ? [tcHieu] : [])])].sort(), [cot, tcHieu]);
  const khoaBan = canBan.join(',') + '|' + JSON.stringify(ky);
  const lanBan = useRef(0);
  useEffect(() => {
    if (!d || !canBan.length) { setBan(null); return undefined; }
    if (ky.k === 'tuy' && !ky.tu) return undefined;
    const l = ++lanBan.current;
    const h = setTimeout(async () => {
      setDangBan(true);
      const { data, error } = await sb.rpc('fn_chia_sale_ban', { p_token: user.token, p_ds_ch: canBan, p_so_ngay: typeof ky.k === 'number' ? ky.k : null,
        p_tu: ky.k === 'tuy' ? ky.tu || null : null, p_den: ky.k === 'tuy' ? ky.den || null : null, p_chien_dich: laChinh ? 0 : 1 });   // hàng chính: số bán không cắt theo ngày mở sale
      if (l !== lanBan.current) return;
      setDangBan(false);
      if (error) { baoToast('Không tải được số bán: ' + (/could not find|PGRST202/i.test(error.message || '') ? 'máy chủ chưa cập nhật' : error.message)); return; }
      const ch = {};
      Object.entries(data?.ch || {}).forEach(([m, o]) => { const b = new Map(); let t = 0; (o.b || []).forEach(([bc, n]) => { b.set(bc, n); t += n; }); ch[m] = { tu: o.tu, den: o.den, n: o.n || 0, b, t }; });
      setBan({ den: data?.den, ch });
    }, 250);
    return () => clearTimeout(h);
  }, [khoaBan, d]);   // eslint-disable-line react-hooks/exhaustive-deps
  const banCua = useCallback((m, bc) => ban?.ch[m]?.b.get(bc) || 0, [ban]);
  const tonCua = useCallback((m, p) => tonCh[m]?.o[p.i] || 0, [tonCh]);
  // giá trị tham chiếu của 1 mã: b = bán trong kỳ · tb = trung bình / ngày · t = tồn cửa hàng
  const thamChieu = useCallback((p) => {
    if (!tcHieu) return null;
    if (tcHieu === '*') {
      let b = 0, tb = 0, t = 0, v = 0;
      cot.forEach((m) => { const x = banCua(m, p.barcode); b += x; t += tonCua(m, p); v += tonCh[m]?.ve[p.i] || 0; const n = ban?.ch[m]?.n || 0; if (n) tb += x / n; });
      return { b, tb, t, v };
    }
    const b = banCua(tcHieu, p.barcode); const n = ban?.ch[tcHieu]?.n || 0;
    return { b, tb: n ? b / n : 0, t: tonCua(tcHieu, p), v: tonCh[tcHieu]?.ve[p.i] || 0 };
  }, [tcHieu, cot, banCua, tonCua, ban, tonCh]);
  const tcInfo = tcHieu && tcHieu !== '*' ? ban?.ch[tcHieu] : null;
  const KY = [...(nhomCh === 'SALE' ? [['tk', 'Từ triển khai']] : []), [7, '7 ngày'], [14, '14 ngày'], [30, '30 ngày'], ['tuy', 'Tùy chọn']];   // NEW - 3.233.0
  const kyNgan = { tk: 'từ TK', 7: '7 ngày', 14: '14 ngày', 30: '30 ngày', tuy: 'tùy chọn' }[ky.k];

  // ----- NEW - 3.209.0: GIỮ NHÁP (nhiều người cùng chia) -----
  const [khac, setKhac] = useState({});          // { "kho|barcode": [tổng người khác giữ, [[tên, cửa hàng, sl], …]] }
  const [giuTt, setGiuTt] = useState(null);      // { toi: {so_dong, tong}, nguoi_khac, phut, ok, loi }
  const spMap = useMemo(() => new Map(sp.map((p) => [p.barcode, p])), [sp]);
  const khacCua = useCallback((p) => khac[p.kho + '|' + p.barcode]?.[0] || 0, [khac]);
  const duoc = useCallback((p) => p.ton - khacCua(p), [khacCua]);   // phần CÒN được chia (đã trừ người khác đang chia)
  const nhapRef = useRef(null);
  nhapRef.current = () => { const ds = []; Object.entries(sl).forEach(([bc, o]) => { const p = spMap.get(bc); if (!p) return;
    cot.forEach((m) => { const v = o?.[m] || 0; if (v > 0) ds.push([p.kho, m, bc, v]); }); }); return ds; };
  const thaoTac = useRef(Date.now());
  // NEW - 3.210.2: mở màn → LẤY LẠI nháp của mình trên hệ thống gộp vào máy TRƯỚC khi gửi lần đầu
  //   (mở máy / trình duyệt / thẻ khác không còn bị trống rồi xoá mất số đang chia trên hệ thống)
  const [daGhep, setDaGhep] = useState(false);
  const slRef = useRef(sl); slRef.current = sl;
  useEffect(() => {
    if (!d || daGhep) return;
    let huy = false;
    (async () => {
      const { data, error } = await sb.rpc('fn_giu_nhap_cua_toi', { p_token: user.token, p_man: man });
      if (huy) return;
      if (!error && Array.isArray(data) && data.length) {
        const coSp = new Set((d.sp || []).map((r) => r[0])); const coCh = new Set((d.ch || []).map((r) => r[0]));
        let soO = 0; const chThem = new Set(); const z = { ...slRef.current };
        data.forEach(([, m, bc, v]) => { if (!coSp.has(bc) || !coCh.has(m) || !(v > 0) || z[bc]?.[m]) return; z[bc] = { ...(z[bc] || {}), [m]: v }; soO++; chThem.add(m); });
        if (soO) setSl(z);
        setChon((c) => { const them = [...new Set(data.map((x) => x[1]))].filter((m) => coCh.has(m) && !c.includes(m)); return them.length ? [...c, ...them] : c; });
        if (soO) baoToast(`Đã lấy lại số đang chia trên hệ thống: ${fmt(soO)} ô · ${chThem.size} cửa hàng`);
      }
      setDaGhep(true);
    })();
    return () => { huy = true; };
  }, [d, daGhep, user.token, baoToast, man]);

  // NEW - 3.214.0: cột cửa hàng + thứ tự cột THEO TÀI KHOẢN (SQL 358). Hệ thống là chuẩn; cột đang có số chia trên máy thì giữ thêm ở cuối.
  const cotSv = useRef(null);
  const [daTaiCot, setDaTaiCot] = useState(false);
  useEffect(() => {
    let huy = false;
    sb.rpc('fn_cai_dat_lay', { p_token: user.token, p_khoa: khoaCot }).then(({ data, error }) => {
      if (huy) return;
      const sv = !error && Array.isArray(data?.gia_tri) ? data.gia_tri.filter((m) => typeof m === 'string') : null;
      if (sv) {
        cotSv.current = JSON.stringify(sv);
        setChon((c) => {
          const coSo = new Set(); Object.values(slRef.current || {}).forEach((o) => Object.keys(o || {}).forEach((m) => { if (o[m]) coSo.add(m); }));
          return [...sv, ...c.filter((m) => !sv.includes(m) && coSo.has(m))];
        });
      }
      setDaTaiCot(true);
    });
    return () => { huy = true; };
  }, [user.token, khoaCot]);
  useEffect(() => {
    if (!daTaiCot) return undefined;
    const s = JSON.stringify(chon);
    if (s === cotSv.current) return undefined;
    const h = setTimeout(() => {
      sb.rpc('fn_cai_dat_luu', { p_token: user.token, p_khoa: khoaCot, p_gia_tri: chon }).then(({ error }) => { if (!error) cotSv.current = s; });
    }, 700);
    return () => clearTimeout(h);
  }, [chon, daTaiCot, user.token, khoaCot]);
  // NEW - 3.233.0: chọn cửa hàng ở ô tìm đầu màn → tự thêm vào cột (sau khi đã nạp cột theo tài khoản)
  useEffect(() => {
    if (!themMa || !d || !daTaiCot) return;
    const c0 = chMap[themMa];
    if (c0) { setChon((c) => (c.includes(themMa) ? c : [...c, themMa])); baoToast(`${c0.ten} ${laChinh ? '' : ` — nhóm ${tenNhom}`}: đã thêm vào bảng chia`); }
    else baoToast(`${themMa} không nằm trong danh sách ${donVi} đang hoạt động${laChinh ? ' nhận hàng chính' : ` của nhóm ${tenNhom}`}`);
    if (daThem) daThem();
  }, [themMa, d, daTaiCot]);   // eslint-disable-line react-hooks/exhaustive-deps
  const doiCho = (tu, den, ben) => {
    if (!tu || !den || tu === den) return;
    setChon((c) => { const a = c.filter((x) => x !== tu); let i = a.indexOf(den); if (i < 0) return c; if (ben === 'phai') i += 1; a.splice(i, 0, tu); return a; });
  };
  const kenhRef = useRef(null);
  const lanGiu = useRef(0);
  const dongBo = useCallback(async (gui) => {
    if (!d || !daGhep) return;   // chưa gộp nháp trên hệ thống thì chưa gửi (tránh xoá nhầm)
    const l = ++lanGiu.current;
    const { data, error } = await sb.rpc('fn_giu_nhap_dong_bo', { p_token: user.token, p_man: man, p_dong: gui ? nhapRef.current() : null, p_kho: [d.kho.BH, d.kho.NV, d.kho.PK].filter(Boolean) });
    if (l !== lanGiu.current) return;
    if (error) { setGiuTt((t) => ({ ...(t || {}), ok: false, loi: /could not find|PGRST202/i.test(error.message || '') ? 'máy chủ chưa cập nhật' : error.message })); return; }
    setKhac(data?.khac || {});
    setGiuTt({ ok: true, toi: data?.toi, nguoi_khac: data?.nguoi_khac || 0, phut: data?.phut || 240 });
    if (gui) kenhRef.current?.send({ type: 'broadcast', event: 'doi', payload: {} });
  }, [d, daGhep, user.token, man]);
  const dongBoRef = useRef(dongBo); dongBoRef.current = dongBo;
  // số nhập đổi → gửi sau ~0,8 giây
  useEffect(() => { if (!d || !daGhep) return undefined; thaoTac.current = Date.now(); const h = setTimeout(() => dongBoRef.current(true), 800); return () => clearTimeout(h); }, [sl, cot, d, daGhep]);
  // mỗi 15 giây: còn thao tác trong thời hạn giữ → gửi lại đủ nháp (= gia hạn); bỏ dở quá hạn → chỉ xem nháp người khác (nháp mình tự hết hạn)
  useEffect(() => {
    const h = setInterval(() => { if (document.hidden) return; const conHan = Date.now() - thaoTac.current < (giuTt?.phut || 240) * 60000; dongBoRef.current(conHan); }, 15000);
    return () => clearInterval(h);
  }, [giuTt?.phut]);
  // kênh phát sóng: máy khác vừa đổi nháp → hỏi lại ngay
  useEffect(() => {
    let t = null;
    const ch = sb.channel(man + '_giu', { config: { broadcast: { self: false } } });
    ch.on('broadcast', { event: 'doi' }, () => { clearTimeout(t); t = setTimeout(() => dongBoRef.current(false), 400); }).subscribe();
    kenhRef.current = ch;
    const hien = () => { if (!document.hidden) dongBoRef.current(false); };
    document.addEventListener('visibilitychange', hien);
    return () => { clearTimeout(t); document.removeEventListener('visibilitychange', hien); sb.removeChannel(ch); kenhRef.current = null; };
  }, [man]);

  // tổng theo sản phẩm / cửa hàng (tính trên TOÀN BỘ mã, kể cả đang ẩn vì bộ lọc)
  const tongSp = useCallback((bc) => cot.reduce((s, m) => s + (sl[bc]?.[m] || 0), 0), [cot, sl]);
  const tongCh = useMemo(() => Object.fromEntries(cot.map((m) => [m, Object.values(sl).reduce((s, o) => s + (o?.[m] || 0), 0)])), [cot, sl]);
  const tongTat = Object.values(tongCh).reduce((s, x) => s + x, 0);
  const soMaChia = sp.filter((p) => tongSp(p.barcode) > 0).length;
  const vuot = sp.filter((p) => { const t = tongSp(p.barcode); return t > 0 && t > duoc(p); });   // tính trên phần còn được chia; mã chưa chia mà tồn đang âm thì không báo vượt

  // thứ tự / bộ lọc tính theo số CHỐT lúc đổi lọc — gõ số không làm hàng nhảy chỗ hay biến mất giữa chừng
  const slChot = useMemo(() => sl, [ng, sx, sapCot, locCot, nhanh, mau, d, cot.length]);   // eslint-disable-line react-hooks/exhaustive-deps
  const nhom = sx === 'nhom' && !sapCot;
  const { hangDu, locSai } = useMemo(() => {
    const t = (bc) => cot.reduce((s, m) => s + (slChot[bc]?.[m] || 0), 0);
    const COT = { sp: (p) => p.ma, ton: (p) => p.ton, chia: (p) => t(p.barcode), con: (p) => p.ton - (khac[p.kho + '|' + p.barcode]?.[0] || 0) - t(p.barcode) };
    cot.forEach((m) => { COT['ch:' + m] = (p) => slChot[p.barcode]?.[m] || 0; });
    if (tcHieu) { COT.rb = (p) => thamChieu(p)?.b || 0; COT.rt = (p) => thamChieu(p)?.t || 0; }
    const fs = []; const sai = {};
    Object.entries(locCot).forEach(([k, v]) => {
      if (!COT[k] || !String(v || '').trim()) return;
      const f = k === 'sp' ? locChu(v) : boLocSo(v);
      if (f === 'sai') { sai[k] = true; return; }
      if (typeof f !== 'function') return;
      fs.push(k === 'sp' && !String(v).trim().startsWith('=') ? (p) => f(`${p.ma} ${p.mau} ${p.ten || ''} ${p.barcode}`) : (p) => f(COT[k](p)));
    });
    const a = sp.filter((p) => {
      if (ng ? p.ng !== ng : p.ng === 'PK') return false;   // NEW - 3.217.0: phụ kiện chỉ hiện ở mục Phụ kiện
      if (mau && p.mau !== mau) return false;
      const c = t(p.barcode);
      if (nhanh.includes('con') && p.ton <= 0 && !(p.tc > 0) && !c) return false;   // NEW - 3.230.0: hàng còn ở kho chính vẫn hiện để chia trước
      if (nhanh.includes('da') && !c) return false;
      if (nhanh.includes('chua') && c) return false;
      if (nhanh.includes('vuot') && (!c || c <= p.ton - (khac[p.kho + '|' + p.barcode]?.[0] || 0))) return false;
      return fs.every((f) => f(p));
    });
    if (sapCot && COT[sapCot.k]) a.sort((x, y) => soSanh(COT[sapCot.k](x), COT[sapCot.k](y), sapCot.g) || y.ton - x.ton);
    else if (sx === 'nhom') {
      // mẫu tồn nhiều đứng trước → trong mẫu: mẫu-màu tồn nhiều trước → size S, M, L, XL…
      const tm = {}, tn = {}; a.forEach((p) => { tm[p.mau] = (tm[p.mau] || 0) + Math.max(0, p.ton); tn[p.nm] = (tn[p.nm] || 0) + Math.max(0, p.ton); });
      a.sort((x, y) => tm[y.mau] - tm[x.mau] || x.mau.localeCompare(y.mau) || tn[y.nm] - tn[x.nm] || x.nm.localeCompare(y.nm)
        || thuTuSize(x.size) - thuTuSize(y.size) || x.ma.localeCompare(y.ma));
    } else if (sx === 'ma') a.sort((x, y) => x.ma.localeCompare(y.ma, 'vi'));
    else if (sx === 'chia') a.sort((x, y) => t(y.barcode) - t(x.barcode) || y.ton - x.ton);
    return { hangDu: a, locSai: sai };   // 'ton': đúng thứ tự máy chủ = tồn khả dụng nhiều → ít
  }, [sp, ng, mau, nhanh, locCot, sapCot, sx, slChot, cot, tcHieu, thamChieu, khac]);
  const thuSet = useMemo(() => new Set(thu), [thu]);
  const hang = useMemo(() => (nhom && thuSet.size ? hangDu.filter((p) => !thuSet.has(p.mau)) : hangDu), [hangDu, nhom, thuSet]);
  // thống kê từng mẫu (theo các mã đang lọc) — số chia tính theo số đang nhập
  const nhomTk = useMemo(() => {
    if (!nhom) return {};
    const o = {};
    hangDu.forEach((p) => {
      const g = o[p.mau] || (o[p.mau] = { n: 0, ton: 0, chia: 0, ch: {}, nm: {}, rb: 0, rt: 0, kh: 0 });
      g.n++; g.ton += Math.max(0, p.ton); g.nm[p.nm] = (g.nm[p.nm] || 0) + 1; g.kh += khacCua(p);
      const r = thamChieu(p); if (r) { g.rb += r.b; g.rt += r.t; }
      cot.forEach((m) => { const v = sl[p.barcode]?.[m] || 0; if (v) { g.ch[m] = (g.ch[m] || 0) + v; g.chia += v; } });
    });
    return o;
  }, [nhom, hangDu, sl, cot, thamChieu, khacCua]);
  // NEW - 3.208.1: mọi tổng trên đầu bảng tính theo ĐÚNG các mã đang hiện (chọn Mũ bảo hiểm → chỉ cộng mũ bảo hiểm)
  const tk = useMemo(() => {
    const ch = {}; cot.forEach((m) => { ch[m] = { co: 0, ve: 0, ban: 0, chia: 0 }; });
    let ton = 0, chia = 0, soMa = 0, rb = 0, rt = 0, rtb = 0, kh = 0;
    hangDu.forEach((p) => {
      ton += Math.max(0, p.ton); kh += khac[p.kho + '|' + p.barcode]?.[0] || 0; let c = 0;
      cot.forEach((m) => { const v = sl[p.barcode]?.[m] || 0; const x = ch[m]; x.co += tonCh[m]?.th[p.i] || 0; x.ve += tonCh[m]?.ve[p.i] || 0; x.ban += ban?.ch[m]?.b.get(p.barcode) || 0; x.chia += v; c += v; });
      chia += c; if (c) soMa++;
      const r = thamChieu(p); if (r) { rb += r.b; rt += r.t; rtb += r.tb; }
    });
    return { ch, ton, chia, soMa, rb, rt, rtb, kh };
  }, [hangDu, cot, sl, tonCh, ban, thamChieu, khac]);
  const coLoc = !!(ng || mau || nhanh.some((k) => k !== 'con') || Object.values(locCot).some((v) => String(v || '').trim()));
  const boMoiLoc = () => { setNg(''); setMau(''); setNhanh(['con']); setLocCot({}); setSapCot(null); };
  const datLocCot = (k, v) => setLocCot((c) => { const z = { ...c }; if (String(v || '').trim()) z[k] = v; else delete z[k]; return z; });
  const doiNhanh = (k) => setNhanh((a) => {
    let z = a.includes(k) ? a.filter((x) => x !== k) : [...a, k];
    if (k === 'da' && z.includes('da')) z = z.filter((x) => x !== 'chua');
    if (k === 'chua' && z.includes('chua')) z = z.filter((x) => x !== 'da' && x !== 'vuot');
    if (k === 'vuot' && z.includes('vuot')) z = z.filter((x) => x !== 'chua');
    return z;
  });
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
    else if (k === 'Tab') {
      // NEW - 3.209.2: Tab = CHÉP số ô đang đứng sang ô bên phải rồi sang ô đó (bấm Tab liên tiếp = chép cho các cửa hàng kế tiếp)
      //   Shift+Tab = sang trái, không chép. Ô đang trống thì chỉ sang phải, không xoá ô bên phải.
      e.preventDefault();
      if (e.shiftKey) { diChuyen(r, c - 1); return; }
      const p = hangRef.current[r]; const m = cotRef.current[c + 1]; const v = String(e.currentTarget.value || '').replace(/\D/g, '');
      if (p && m && v) datSo(p.barcode, m, v);
      diChuyen(r, c + 1);
    }
  }, [diChuyen, datSo]);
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
        let con = duoc(p) - cot.reduce((t, m) => t + (o[m] || 0), 0);   // NEW - 3.209.0: trừ người khác đang chia
        if (dien.kieu === 'moi') {
          cot.forEach((m) => { if (o[m] || con <= 0) return; const n = Math.min(dien.n, con); if (n > 0) { o[m] = n; con -= n; them += n; } });
        } else if (dien.kieu === 'ban') {
          // NEW - 3.208.0: theo sức bán RIÊNG từng cửa hàng — ô trống = TB bán/ngày × số ngày − tồn cửa hàng (làm tròn lên)
          cot.forEach((m) => {
            const nn = ban?.ch[m]?.n || 0; if (o[m] || con <= 0 || !nn) return;
            const can = Math.ceil((banCua(m, p.barcode) / nn) * dien.x - tonCua(m, p));
            const n = Math.min(can, con); if (n > 0) { o[m] = n; con -= n; them += n; }
          });
        } else {
          const trong = cot.filter((m) => !o[m]); if (!trong.length || con <= 0) return;
          const moi = Math.min(dien.max, Math.floor(con / trong.length));
          if (moi > 0) trong.forEach((m) => { o[m] = moi; them += moi; });
        }
        if (Object.keys(o).length) z[p.barcode] = o;
    });
    setSl(z);
    const khongBan = dien.kieu === 'ban' ? cot.filter((m) => !(ban?.ch[m]?.n)).length : 0;
    baoToast((them ? `Đã điền ${fmt(them)} sản phẩm vào ô trống` : 'Không còn ô trống, hết tồn hoặc cửa hàng chưa thiếu hàng để điền')
      + (khongBan ? ` · ${khongBan} cửa hàng chưa có số bán trong kỳ — bỏ qua` : ''));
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

  // NEW - 3.236.0: NHÂN BẢN CỘT — chép số đã chia của 1 cửa hàng sang các cửa hàng vừa thêm (ô đã có số thì giữ nguyên)
  const chepNb = () => {
    if (!hoiNb) return;
    const den = hoiNb.them.filter((m) => cot.includes(m)); const tu = hoiNb.tu;
    let soSp = 0; let soO = 0;
    const z = { ...sl };
    Object.entries(sl).forEach(([bc, o]) => {
      const v = o?.[tu] || 0; if (v <= 0) return;
      const t = { ...o }; den.forEach((m) => { if (!t[m]) { t[m] = v; soSp += v; soO += 1; } }); z[bc] = t;
    });
    setSl(z); setHoiNb(null);
    baoToast(soO ? `Đã nhân bản số lượng của ${chMap[tu]?.ten || tu} sang ${den.length} cửa hàng · ${fmt(soSp)} sản phẩm — kiểm tra cột Còn trước khi tạo đơn` : 'Không có ô nào để nhân bản');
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
    if (vuot.length && !window.confirm(`⚠ ${vuot.length} mã chia VƯỢT phần còn được chia ở ${tenKho}:\n\n${vuot.slice(0, 12).map((p) => `• ${p.ma}: chia ${fmt(tongSp(p.barcode))}, còn được chia ${fmt(duoc(p))}${khacCua(p) ? ` (tồn ${fmt(p.ton)} − người khác đang chia ${fmt(khacCua(p))})` : ''}`).join('\n')}${vuot.length > 12 ? `\n… và ${vuot.length - 12} mã khác` : ''}\n\nVẫn mở hộp tạo đơn? (máy chủ sẽ hỏi lại các đơn vượt tồn)`)) return;
    const nguon = (laChinh ? 'CHIA_CHINH_' : 'CHIA_SALE_') + isoVN().replace(/-/g, '') + '_' + new Date().toTimeString().slice(0, 5).replace(':', '');
    const don = gomDon(dong, { prefix: laChinh ? 'HC' : 'HS', tai_lieu_nguon: nguon, ghi_chu: laChinh ? 'Chia hàng chính' : 'Chia hàng sale · ' + tenNhom });
    moOdoo({
      tieuDe: `${laChinh ? 'Chia hàng chính' : 'Chia hàng sale · ' + tenNhom} — ${don.length} đơn · ${fmt(tongTat)} sản phẩm`, man, lyDo: laChinh ? 'ĐỊNH KỲ' : 'Hàng sales', don,
      canh: vuot.length ? [`${vuot.length} mã chia vượt tồn khả dụng ${tenKho} — kiểm lại trước khi gửi`] : [],
      onExcel: () => xuatExcel(dong),
      onThanhCong: (ok) => {
        // NEW - 3.209.0: chỉ xoá số của ĐÚNG các đơn đã có trên Odoo (theo cặp kho nguồn → cửa hàng); đơn lỗi giữ nguyên số để gửi lại
        const xong = new Set((ok || don).map((o) => o.kho_cung_ung + '>' + o.kho_yeu_cau));
        setSl((s) => { const z = {}; const conCh = new Set(); Object.entries(s).forEach(([bc, o]) => { const p = spMap.get(bc); const t = { ...o };
          if (p) Object.keys(t).forEach((m) => { if (xong.has(p.kho + '>' + m)) delete t[m]; });
          Object.keys(t).forEach((m) => conCh.add(m));
          if (Object.keys(t).length) z[bc] = t; });
          // NEW - 3.210.2: nói rõ phần CHƯA gửi vẫn còn nguyên
          if (conCh.size) setTimeout(() => baoToast(`Đã tạo đơn cho ${new Set((ok || don).map((o) => o.kho_yeu_cau)).size} cửa hàng · ${conCh.size} cửa hàng còn lại VẪN GIỮ NGUYÊN số — bấm "Tạo đơn Odoo" để gửi tiếp`), 1500);
          return z; });
        tai();
      },
    });
  };
  const xuatExcel = async (dong = taoDong()) => {
    if (!dong.length) { baoToast('Chưa nhập số lượng nào'); return; }
    const XLSX = await import('xlsx');
    const rows = dong.map((x) => ({ 'Kho nguồn': x.tu, 'Kho đích': x.den, 'Cửa hàng': x.den_ten, 'Mã hàng': x.ma, 'SKU/ Barcode': x.sku || x.barcode, 'Số lượng': x.sl }));
    const ws = XLSX.utils.json_to_sheet(rows); const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, laChinh ? 'Chia hàng chính' : 'Chia hàng sale');
    XLSX.writeFile(wb, `${laChinh ? 'CHIA_CHINH' : 'CHIA_SALE'}_${isoVN()}.xlsx`);
  };

  const soDon = useMemo(() => new Set(taoDong().map((x) => x.tu + '>' + x.den)).size, [sl, cot, sp]);   // eslint-disable-line react-hooks/exhaustive-deps
  const gioTon = d?.luc_ton ? new Date(d.luc_ton).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '';

  return (
    <div className="cs" onPointerDown={() => { thaoTac.current = Date.now(); }} onKeyDown={() => { thaoTac.current = Date.now(); }}>
      <div className="cmdbar cs-dau">
        <div className="cmd-title">
          <h2>{laChinh ? 'Chia hàng chính' : 'Chia hàng sale'}</h2>
          <p>{d ? <>{laChinh ? `${fmt(d.so_mau)} mẫu hàng chính · ` : ''}{fmt(sp.filter((p) => p.ton > 0 && p.ng !== 'PK').length)} mã {laChinh ? '' : 'sale '}còn tồn · kho {d.kho.BH} (mũ bảo hiểm) · {d.kho.NV} (nón vải)
            {d.kho.PK ? ` · ${d.kho.PK} (phụ kiện, ${fmt(sp.filter((p) => p.ton > 0 && p.ng === 'PK').length)} mã còn tồn)` : ''}{' '}
            {sp.some((p) => p.ton <= 0 && p.tc > 0) ? `· ${fmt(sp.filter((p) => p.ton <= 0 && p.tc > 0).length)} mã còn ở kho chính, chưa về kho sale (chia trước được) ` : ''}
            · {fmt(dsCh.length)} {donVi}{gioTon ? ` · tồn khả dụng lúc ${gioTon}` : ''}</> : laChinh ? 'Chỉ hiện mã trong danh sách hàng chính, xuất từ kho chính' : 'Chia hàng sale theo nhóm cửa hàng — chỉ hiện mã được phép của nhóm'}</p>
        </div>
        <div className="cmd-row">
          <button className="btn-hd" onClick={tai} disabled={dang}><IcRefresh /> {dang ? 'Đang tải…' : 'Tải lại tồn'}</button>
        </div>
      </div>
      {thanhNhom}
      {d?.gop_den && sp.some((p) => p.gop > 0) && <p className="cs-gop-nhac">Tới <b>{new Date(d.gop_den).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })}</b>: cột Tồn ghi <b>100<em>+500</em></b> là kho sale 100, kho chính 500 — chia được cả hai phần, đơn vẫn xuất từ kho sale khi hàng chuyển qua.</p>}
      {loi && <div className="odn-bao do"><IcAlert /> Không tải được: {loi} <button onClick={tai}>Thử lại</button></div>}

      {/* NEW - 3.210.3: 2 thẻ — đang chia · đơn đã gửi (kiểm tra lại như Chia hàng đội sale) */}
      <div className="cs-nhanh cs-xem" role="tablist" aria-label="Xem">
        <button role="tab" aria-selected={xem === 'chia'} className={xem === 'chia' ? 'on' : ''} onClick={() => setXem('chia')}>
          Chia hàng{tongTat ? <em>{fmt(tongTat)} sp · {soDon} đơn chưa gửi</em> : null}</button>
        <button role="tab" aria-selected={xem === 'don'} className={xem === 'don' ? 'on' : ''} onClick={() => setXem('don')}>Đơn đã gửi</button>
      </div>

      {xem === 'don' && <Suspense fallback={<div className="odn-trong">Đang mở danh sách đơn…</div>}>
        <div className="cs-don"><OdooDon nhung key={man} locDau={{ man }} /></div>
      </Suspense>}

      {xem === 'chia' && <>
      {hoiNb && hoiNb.them.some((m) => cot.includes(m)) && tongCh[hoiNb.tu] > 0 && (
        <div className="cs-nb" role="alertdialog" aria-label="Nhân bản số chia">
          <span>Đã thêm <b>{hoiNb.them.filter((m) => cot.includes(m)).length}</b> cửa hàng. Nhân bản số lượng từ</span>
          <div className="cs-nb-sel"><Sel value={hoiNb.tu} onChange={(v) => setHoiNb((h) => ({ ...h, tu: v }))}
            options={cot.filter((m) => tongCh[m] > 0 && !hoiNb.them.includes(m)).map((m) => ({ value: m, label: `${tenGon(chMap[m]?.ten || m)} · ${fmt(tongCh[m])} sản phẩm` }))} /></div>
          <button className="btn btn-ai" onClick={chepNb}>Nhân bản</button>
          <button className="btn btn-ghost" onClick={() => setHoiNb(null)}>Bỏ qua</button>
        </div>)}
      {/* 1 thanh: chọn cửa hàng · lọc nhanh · mẫu · cách xếp · điền nhanh (cửa hàng đã chọn hiện trên đầu cột, bỏ được bằng ×) */}
      <div className="cs-thanh">
        <button className="btn btn-ai cs-nut-ch" onClick={() => setMoChon(true)}>+ Chọn cửa hàng{cot.length ? ` (${cot.length})` : ''}</button>
        <div className="xb-seg" role="group" aria-label="Ngành">
          {[['', 'Tất cả', laChinh ? 'Hàng chính: mũ bảo hiểm + nón vải' : 'Hàng sale: mũ bảo hiểm + nón vải (phụ kiện xem ở mục Phụ kiện)'], ['BH', 'Mũ bảo hiểm'], ['NV', 'Nón vải'],
            ...(d?.kho?.PK ? [['PK', 'Phụ kiện', `Phụ kiện xuất từ kho ${d.kho.PK} — thành đơn riêng`]] : [])].map(([k, t, ti]) => (
            <button key={k || 'all'} className={ng === k ? 'on' : ''} title={ti} onClick={() => setNg(k)}>{t}</button>))}
        </div>
        <div className="cs-nhanh" role="group" aria-label="Lọc nhanh">
          {LOC_NHANH.map(([k, t, mo]) => <button key={k} title={laChinh && k === 'con' ? 'Mã còn tồn ở kho chính · mã đã chia vẫn hiện' : mo} className={nhanh.includes(k) ? 'on' : ''} onClick={() => doiNhanh(k)}>{t}</button>)}
        </div>
        <Sel value={mau} onChange={setMau} timKiem placeholder="Mọi mẫu" style={{ minWidth: 150 }}
          options={[{ value: '', label: 'Mọi mẫu' }, ...dsMau.map(([m, o]) => ({ value: m, label: m, sub: `${fmt(o.n)} mã còn tồn · tồn ${fmt(o.t)}` }))]} />
        <Sel value={sapCot ? '' : sx} onChange={(v) => { setSx(v || 'nhom'); setSapCot(null); }} placeholder="Theo cột đang bấm"
          options={[{ value: 'nhom', label: 'Theo mẫu (gộp size)' }, { value: 'ton', label: 'Tồn nhiều → ít (từng mã)' }, { value: 'chia', label: 'Đã chia nhiều trước' }, { value: 'ma', label: 'Mã A → Z' }]} />
        {nhom && <button className="odn-nut-phu cs-gon" onClick={() => setThu(thu.length ? [] : Object.keys(nhomTk))}
          title={thu.length ? 'Mở hết các mẫu' : 'Thu gọn hết các mẫu — bấm từng mẫu để mở'}>{thu.length ? <><IcMoRong /> Mở hết</> : <><IcThuNho /> Thu gọn</>}</button>}
        {coLoc && <button className="cs-bo-loc" onClick={boMoiLoc}>Bỏ mọi lọc</button>}
        <span className="cs-day" />
        <div className="cs-dien">
          <div className="xb-seg" role="group" aria-label="Cách điền nhanh">
            <button className={dien.kieu === 'moi' ? 'on' : ''} onClick={() => setDien({ ...dien, kieu: 'moi' })}>Mỗi ô</button>
            <button className={dien.kieu === 'deu' ? 'on' : ''} onClick={() => setDien({ ...dien, kieu: 'deu' })}>Chia đều tồn</button>
            <button className={dien.kieu === 'ban' ? 'on' : ''} onClick={() => setDien({ ...dien, kieu: 'ban' })}
              title="Theo sức bán riêng từng cửa hàng trong kỳ đang chọn: ô trống = trung bình bán/ngày × số ngày − tồn cửa hàng (làm tròn lên). Cửa hàng chưa có số bán thì bỏ qua.">Theo sức bán</button>
          </div>
          {dien.kieu === 'moi'
            ? <label><input type="number" min="1" value={dien.n} onChange={(e) => setDien({ ...dien, n: Math.max(1, Number(e.target.value) || 1) })} /> cái</label>
            : dien.kieu === 'ban'
              ? <label>đủ bán <input type="number" min="1" value={dien.x} onChange={(e) => setDien({ ...dien, x: Math.max(1, Number(e.target.value) || 1) })} /> ngày</label>
              : <label>tối đa <input type="number" min="1" value={dien.max} onChange={(e) => setDien({ ...dien, max: Math.max(1, Number(e.target.value) || 1) })} /> / ô</label>}
          <button className="odn-nut-phu" onClick={dienNhanh} title="Chỉ điền vào ô trống của các mã đang hiện, không vượt tồn khả dụng">Điền ô trống</button>
          <button className="odn-nut-phu" onClick={xoaHet} disabled={!tongTat}>Xoá số đã nhập</button>
        </div>
      </div>

      {/* NEW - 3.208.0: thanh THAM CHIẾU — cửa hàng + kỳ số bán */}
      {d && <div className={'cs-tc' + (tcHieu ? ' on' : '')}>
        <b className="cs-tc-nhan">Tham chiếu</b>
        <Sel value={tc === null ? (cot[0] || '') : tc} onChange={(v) => setTc(v)} timKiem style={{ minWidth: 230 }} placeholder="Chọn cửa hàng tham chiếu"
          options={[{ value: '', label: 'Ẩn tham chiếu' }, ...(cot.length > 1 ? [{ value: '*', label: `Cộng ${cot.length} cửa hàng đang chia` }] : []),
            ...cot.map((m) => ({ value: m, label: chMap[m]?.ten || m, sub: `đang chia · ${chMap[m]?.bd ? (laChinh ? 'mở sale ' : 'triển khai ') + ngayVN(chMap[m].bd) : laChinh ? 'chưa mở sale' : 'chưa triển khai'}` })),
            ...dsCh.filter((c) => !cot.includes(c.ma)).map((c) => ({ value: c.ma, label: c.ten, sub: `${c.kv || ''} · ${c.bd ? (laChinh ? 'mở sale ' : 'triển khai ') + ngayVN(c.bd) : laChinh ? 'chưa mở sale' : 'chưa triển khai'} — chỉ để tham chiếu` }))]} />
        <div className="xb-seg" role="group" aria-label="Kỳ số bán">
          {KY.map(([k, t]) => <button key={k} className={ky.k === k ? 'on' : ''} onClick={() => setKy({ ...ky, k })}>{t}</button>)}
        </div>
        {ky.k === 'tuy' && <span className="cs-ngay"><input type="date" value={ky.tu} onChange={(e) => setKy({ ...ky, tu: e.target.value })} aria-label="Từ ngày" />
          → <input type="date" value={ky.den} onChange={(e) => setKy({ ...ky, den: e.target.value })} aria-label="Đến ngày" /></span>}
        <span className="cs-tc-mo">{!tcHieu ? 'Bấm tên một cửa hàng trên đầu cột để xem số bán + tồn của cửa hàng đó'
          : dangBan && !ban ? 'Đang tải số bán…'
          : tcHieu === '*' ? <>Cộng {cot.length} cửa hàng · {kyNgan} · bán <b>{fmt(tk.rb)}</b> · <b>{fmt1(tk.rtb)}</b>/ngày · tồn cửa hàng <b>{fmt(tk.rt)}</b></>
          : !tcInfo || !tcInfo.n ? <>{chMap[tcHieu]?.bd || nhomCh !== 'SALE' ? 'Chưa có ngày bán trong kỳ' : 'Chưa triển khai — chưa có số bán sale'} · tồn cửa hàng <b>{fmt(tk.rt)}</b></>
          : <>{ngayVN(tcInfo.tu)} → {ngayVN(tcInfo.den)} · {tcInfo.n} ngày · bán <b>{fmt(tk.rb)}</b> · <b>{fmt1(tk.rb / tcInfo.n)}</b>/ngày · tồn cửa hàng <b>{fmt(tk.rt)}</b></>}
          {tcHieu && coLoc ? <i className="cs-tc-loc"> · theo các mã đang hiện</i> : null}{dangBan && ban ? ' · đang cập nhật…' : ''}</span>
      </div>}

      {!d ? <div className="odn-trong">{dang ? `Đang tải ${tenHang} và tồn kho…` : 'Chưa có dữ liệu'}</div> : (
        <div className="cs-bang-o">
          <table className={'cs-bang' + (tcHieu ? ' co-tc' : '')} style={{ '--w-ch': (cot.length <= 5 ? 92 : cot.length <= 8 ? 78 : 68) + 'px',
            width: cot.length ? `calc(var(--w-trai) + ${cot.length} * var(--w-ch))` : 'calc(var(--w-trai) + 300px)' }}>
            <thead>
              <tr className="ten">
                <th className="g c-stt">#</th>
                <ThCot k="sp" loai="chu" className="g c-sp l" nhan="Mã hàng" sap={sapCot} onSap={setSapCot} loc={locCot.sp} onLoc={(v) => datLocCot('sp', v)}
                  giaTri={() => sp.map((p) => p.ma)} title="Mã hàng"
                  ten={<>Mã hàng <small className="cs-dem">{fmt(hangDu.length)}/{fmt(sp.length)}</small></>} />
                <ThCot k="ton" className="g c-ton" ten="Tồn" title={`Tồn khả dụng ${tenKho} = tồn thực − đang chờ xuất / tạm giữ`} sap={sapCot} onSap={setSapCot}
                  loc={locCot.ton} onLoc={(v) => datLocCot('ton', v)} giaTri={() => sp.map((p) => p.ton)} />
                <ThCot k="chia" className="g c-chia" ten="Chia" title="Tổng đã chia cho các cửa hàng trên bảng" sap={sapCot} onSap={setSapCot}
                  loc={locCot.chia} onLoc={(v) => datLocCot('chia', v)} giaTri={() => sp.map((p) => tongSp(p.barcode))} />
                <ThCot k="con" className="g c-con" ten="Còn" title="Tồn khả dụng − đã chia" sap={sapCot} onSap={setSapCot}
                  loc={locCot.con} onLoc={(v) => datLocCot('con', v)} giaTri={() => sp.map((p) => p.ton - tongSp(p.barcode))} />
                {tcHieu && <ThCot k="rb" className="g c-rb cs-tcc" sap={sapCot} onSap={setSapCot} loc={locCot.rb} onLoc={(v) => datLocCot('rb', v)} giaTri={() => sp.map((p) => thamChieu(p)?.b || 0)}
                  nhan="Bán (tham chiếu)" title={`Số bán ${kyNgan} của ${tcHieu === '*' ? 'các cửa hàng đang chia' : chMap[tcHieu]?.ten || tcHieu} — dòng nhỏ: trung bình / ngày`}
                  ten="Bán" />}
                {tcHieu && <ThCot k="rt" className="g c-rt cs-tcc" sap={sapCot} onSap={setSapCot} loc={locCot.rt} onLoc={(v) => datLocCot('rt', v)} giaTri={() => sp.map((p) => thamChieu(p)?.t || 0)}
                  nhan="Tồn cửa hàng (tham chiếu)" title={`Tồn hiện tại tại ${tcHieu === '*' ? 'các cửa hàng đang chia' : chMap[tcHieu]?.ten || tcHieu}`} ten="Tồn CH" />}
                {cot.map((m) => {
                  const ch = chMap[m] || { ten: m };
                  return (
                    <th key={m} className={'c-ch' + (tcHieu === m ? ' tc-on' : '') + (keo?.tu === m ? ' cs-keo-dang' : '') + (keo?.den === m && keo.tu !== m ? ' cs-keo-' + keo.ben : '')}
                      onClick={() => setTc(m)} draggable
                      onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', m); } catch { /* bỏ qua */ } setKeo({ tu: m }); }}
                      onDragOver={(e) => {
                        if (!keo) return; e.preventDefault(); e.dataTransfer.dropEffect = 'move';
                        const r = e.currentTarget.getBoundingClientRect(); const ben = e.clientX < r.left + r.width / 2 ? 'trai' : 'phai';
                        if (keo.den !== m || keo.ben !== ben) setKeo((k) => (k ? { ...k, den: m, ben } : k));
                      }}
                      onDrop={(e) => { e.preventDefault(); if (keo) doiCho(keo.tu, m, keo.den === m ? keo.ben : 'trai'); setKeo(null); }}
                      onDragEnd={() => setKeo(null)}
                      title={`${ch.ten} (${m})${ch.kv ? ' · ' + ch.kv : ''}${ch.nhom ? ' · ' + tenNhomSale(ch.nhom) : ''}\nBấm để xem số bán + tồn của cửa hàng này ở cột Tham chiếu\nKéo sang trái / phải để đổi chỗ cột`}>
                      <span className="cs-keo-nam" aria-hidden="true" />
                      <span className="ten"><span>{tenGon(ch.ten)}</span></span>
                      <span className="phu">{tinhCua(ch.ten) || m}{ch.nhom ? ' · N' + ch.nhom : ''}</span>
                      <span className="so">
                        <span title={`Tồn hiện tại tại cửa hàng (các mã đang hiện)${tk.ch[m]?.ve ? ` · hàng đi đường ${fmt(tk.ch[m].ve)} (cộng ở cột Tồn CH)` : ''}`}><i>có</i>{fmt(tk.ch[m]?.co || 0)}</span>
                        <span className="bn" title={ban?.ch[m]?.n ? `Bán ${kyNgan} (${ban.ch[m].n} ngày, các mã đang hiện) · trung bình ${fmt1((tk.ch[m]?.ban || 0) / ban.ch[m].n)}/ngày` : chMap[m]?.bd || nhomCh !== 'SALE' ? 'Chưa có số bán trong kỳ' : 'Chưa triển khai'}>
                          <i>bán</i>{ban?.ch[m]?.n ? fmt(tk.ch[m]?.ban || 0) : '–'}</span>
                      </span>
                      {tongCh[m] > 0 && <button className="nb" onClick={(e) => { e.stopPropagation(); setNbTu(m); setMoChon(true); }} tabIndex={-1}
                        aria-label={'Nhân bản cột ' + m} title={`Nhân bản số lượng của ${ch.ten} (${fmt(tongCh[m])} sản phẩm) sang cửa hàng khác`}>⧉</button>}
                      <button className="bo" onClick={(e) => { e.stopPropagation(); boCh(m); }} aria-label={'Bỏ cột ' + m} tabIndex={-1}>×</button>
                    </th>);
                })}
                {!cot.length && <th className="c-trong" rowSpan={3}>Chọn cửa hàng để thêm cột chia</th>}
              </tr>
              <tr className="loc">
                <th className="g c-stt">{Object.keys(locCot).length ? <button className="ch-loc-xoa" onClick={() => setLocCot({})} title="Xoá các ô lọc cột">×</button> : <IcLoc className="ch-loc-ic" />}</th>
                <th className="g c-sp l"><input className={locCot.sp ? 'co' : ''} value={locCot.sp || ''} placeholder="Lọc mã, mẫu, màu…" onChange={(e) => datLocCot('sp', e.target.value)} /></th>
                {['ton', 'chia', 'con', ...(tcHieu ? ['rb', 'rt'] : [])].map((k) => (
                  <th key={k} className={'g c-' + k}><input className={locSai[k] ? 'sai' : locCot[k] ? 'co' : ''} value={locCot[k] || ''} onChange={(e) => datLocCot(k, e.target.value)}
                    title={'Lọc cột: 5 (bằng) · >5 · >=5 · <3 · <=3 · !=0 · khoảng 5-10 · nhiều giá trị 1;3;5' + (locSai[k] ? '\nChưa hiểu cách gõ này — đang bỏ qua' : '')} /></th>))}
                {cot.map((m) => (
                  <th key={m} className="c-ch"><input className={locSai['ch:' + m] ? 'sai' : locCot['ch:' + m] ? 'co' : ''} value={locCot['ch:' + m] || ''} onChange={(e) => datLocCot('ch:' + m, e.target.value)}
                    title={'Lọc theo số đã chia cho cửa hàng này: >0 đã chia · 0 chưa chia · >=5 …'} /></th>))}
              </tr>
              <tr className="tong">
                <th className="g c-stt">Σ</th>
                <th className="g c-sp l" title={coLoc ? `Theo các mã đang hiện — toàn bộ đã chia: ${fmt(tongTat)} sản phẩm (xem thanh dưới cùng)` : ''}>Tổng <small>{coLoc ? 'theo lọc · ' : ''}{fmt(tk.soMa)} mã chia</small></th>
                <th className="g c-ton" title={`Tổng tồn ${tenKho} các mã đang hiện` + (tk.kh ? ` · người khác đang chia ${fmt(tk.kh)}` : '')}>{fmt(tk.ton)}{tk.kh ? <small className="cs-khac">−{fmt(tk.kh)}</small> : null}</th>
                <th className="g c-chia"><b>{fmt(tk.chia)}</b></th>
                <th className="g c-con">{tk.chia ? fmt(tk.ton - tk.kh - tk.chia) : ''}</th>
                {tcHieu && <th className="g c-rb cs-tcc" title={`Tổng bán ${kyNgan} các mã đang hiện`}><b className="on-tc">{fmt(tk.rb)}</b></th>}
                {tcHieu && <th className="g c-rt cs-tcc" title="Tổng tồn cửa hàng các mã đang hiện">{fmt(tk.rt)}</th>}
                {cot.map((m) => <th key={m} className="c-ch"><b className={tk.ch[m]?.chia ? 'on' : ''}>{fmt(tk.ch[m]?.chia || 0)}</b></th>)}
              </tr>
            </thead>
            <tbody>
              {(() => {
                const out = []; let r = 0; let truoc = null;
                hangDu.forEach((p, k) => {
                  if (nhom && p.mau !== truoc) {
                    truoc = p.mau; const g = nhomTk[p.mau] || { n: 0, ton: 0, chia: 0, ch: {} }; const dong = thuSet.has(p.mau);
                    out.push(
                      <tr key={'n:' + p.mau} className={'cs-nhom' + (dong ? ' thu' : '')} onClick={() => setThu((a) => (a.includes(p.mau) ? a.filter((x) => x !== p.mau) : [...a, p.mau]))}
                        title={dong ? 'Bấm để mở mẫu này' : 'Bấm để thu gọn mẫu này'}>
                        <td className="g c-stt"><i className="mui">{dong ? '▸' : '▾'}</i></td>
                        <td className="g c-sp"><b>{p.mau}</b><small>{fmt(g.n)} mã{Object.keys(g.nm || {}).length < g.n ? ` · ${Object.keys(g.nm).length} màu` : ''}</small></td>
                        <td className="g c-ton">{fmt(g.ton)}{g.kh ? <small className="cs-khac">−{fmt(g.kh)}</small> : null}</td>
                        <td className="g c-chia">{g.chia ? fmt(g.chia) : ''}</td>
                        <td className="g c-con">{g.chia ? fmt(g.ton - g.kh - g.chia) : ''}</td>
                        {tcHieu && <td className="g c-rb cs-tcc">{g.rb ? fmt(g.rb) : ''}</td>}
                        {tcHieu && <td className="g c-rt cs-tcc">{g.rt ? fmt(g.rt) : ''}</td>}
                        {cot.map((m) => <td key={m} className={'c-o' + (tcHieu === m ? ' tc-on' : '')}>{g.ch[m] ? <span className="nt">{fmt(g.ch[m])}</span> : null}</td>)}
                        {!cot.length && <td className="c-trong" />}
                      </tr>);
                  }
                  if (nhom && thuSet.has(p.mau)) return;
                  const dauNm = nhom && (k === 0 || hangDu[k - 1].nm !== p.nm) && (nhomTk[p.mau]?.nm[p.nm] || 0) > 1;
                  const trongNm = nhom && k > 0 && hangDu[k - 1].nm === p.nm && hangDu[k - 1].mau === p.mau;
                  const rf = thamChieu(p);
                  out.push(<Dong key={p.barcode} p={p} r={r} stt={r + 1} cot={cot} o={sl[p.barcode]} tonCh={tonCh}
                    tcm={tcHieu} rb={rf ? rf.b : null} rtb={rf ? rf.tb : 0} rt={rf ? rf.t : 0} rtv={rf ? rf.v : 0}
                    khN={khacCua(p)} khT={(khac[p.kho + '|' + p.barcode]?.[1] || []).map(([t, m, n]) => `${t} → ${tenGon(chMap[m]?.ten || m)}: ${fmt(n)}`).join('\n')}
                    lop={(dauNm ? ' dau-nm' : '') + (trongNm ? ' trong-nm' : '')} datSo={datSo} banPhim={banPhim} dan={dan} />);
                  r++;
                });
                return out;
              })()}
              {!hangDu.length && <tr><td colSpan={5 + (tcHieu ? 2 : 0) + Math.max(1, cot.length)} className="cs-trong">Không có mã nào khớp bộ lọc.{coLoc && <> <button className="cs-bo-loc" onClick={boMoiLoc}>Bỏ mọi lọc</button></>}</td></tr>}
            </tbody>
          </table>
        </div>)}

      {/* thanh chốt dưới */}
      <div className="cs-chot">
        <div className="tt">
          <b>{fmt(tongTat)}</b> sản phẩm · {fmt(soMaChia)} mã · {cot.length} cửa hàng · <b>{soDon}</b> đơn Odoo
          {vuot.length > 0 && <span className="vuot">⚠ {vuot.length} mã vượt tồn</span>}
          <small>{giuTt?.ok === false ? <span className="cs-giu loi">● Chưa giữ được hàng trên hệ thống ({giuTt.loi}) — người khác chưa thấy số anh đang chia</span>
            : giuTt?.ok ? <span className="cs-giu">● Đang giữ {fmt(giuTt.toi?.tong || 0)} sp cho anh{giuTt.nguoi_khac ? ` · ${giuTt.nguoi_khac} người khác đang chia cùng kho (số "−" dưới cột Tồn)` : ''} · bỏ dở {Math.round((giuTt.phut || 240) / 60)} giờ không thao tác thì tự trả</span>
            : null}{' '}Mỗi (kho nguồn × cửa hàng) = 1 đơn · Enter / mũi tên để đi ô · Tab chép số sang ô phải · dán được khối số từ Excel · kéo tên cửa hàng để đổi chỗ cột{d?.kho?.PK ? ` · phụ kiện xuất từ kho ${d.kho.PK}, thành đơn riêng` : ''}</small>
        </div>
        <button className="odn-nut-phu" onClick={() => xuatExcel()} disabled={!tongTat}>Xuất Excel</button>
        {odoo
          ? <button className="btn btn-ai" onClick={taoDon} disabled={!tongTat}><IcGuiLen /> Tạo {soDon || ''} đơn Odoo</button>
          : <span className="cs-goi-y">Tài khoản chưa được mở tạo đơn Odoo — dùng Xuất Excel</span>}
      </div>

      </>}

      {moChon && <ChonCh ds={dsCh} chon={cot} tonCh={tonCh} user={user} baoToast={baoToast} dong={() => { setMoChon(false); setNbTu(null); }} nhom={nhomCh}
        luu={(x) => {
          // NEW - 3.236.0: thêm cửa hàng mới khi đã có cột chia số → hỏi nhân bản số lượng từ cửa hàng nào
          const them = x.filter((m) => !cot.includes(m));
          const tu = nbTu && cot.includes(nbTu) && tongCh[nbTu] > 0 ? nbTu : cot.find((m) => tongCh[m] > 0);
          setChon(x); setMoChon(false); setNbTu(null);
          if (them.length && tu) setHoiNb({ them, tu });
        }} taiLai={tai} />}
    </div>);
}

// 1 hàng sản phẩm — memo: chỉ vẽ lại hàng vừa sửa
const Dong = memo(function Dong({ p, r, stt, lop, cot, o, tonCh, tcm, rb, rtb, rt, rtv, khN, khT, datSo, banPhim, dan }) {
  const tong = cot.reduce((s, m) => s + (o?.[m] || 0), 0);
  const con = p.ton - (khN || 0) - tong;   // NEW - 3.209.0: trừ phần người khác đang chia
  return (
    <tr className={(tong ? 'co-chia' : '') + (con < 0 ? ' vuot' : '') + (lop || '')}>
      <td className="g c-stt">{stt}</td>
      <td className="g c-sp" title={`${p.ma}${p.ten ? ' — ' + p.ten : ''}\nBarcode ${p.barcode}${p.sale ? `\nGiá sale ${fmt(p.sale)}đ (gốc ${fmt(p.goc)}đ)` : p.goc ? `\nGiá bán ${fmt(p.goc)}đ` : ''}`}>
        <span className="anh">{p.hinh ? <img src={p.hinh} alt="" loading="lazy" decoding="async" /> : <i>{p.ng}</i>}</span>
        <span className="chu">{p.size ? <b>{p.nm}-<u>{p.size}</u></b> : <b>{p.ma}</b>}{p.sale ? <em>{giaK(p.sale)}</em> : p.ng !== 'PK' && p.goc ? <em>{giaK(p.goc)}</em> : p.ng === 'PK' ? <em className="cs-pk">phụ kiện</em> : null}</span>
      </td>
      <td className="g c-ton" title={`${p.gop > 0 ? `Kho sale ${fmt(Math.max(0, p.ton - p.gop))} + kho chính ${fmt(Math.min(p.gop, Math.max(0, p.ton)))} = chia được ${fmt(Math.max(0, p.ton))}\n` : ''}Tồn khả dụng ${fmt(p.ton)} (tồn thực ${fmt(p.thuc)}${p.giu ? ` − đơn chờ xuất / giữ ${fmt(p.giu)}` : ''}) · kho ${p.kho}${khN ? `\nNgười khác đang chia ${fmt(khN)} → còn được chia ${fmt(p.ton - khN)}:\n${khT}` : ''}${p.tc > 0 ? `\nKho chính còn ${fmt(p.tc)} — chưa chuyển sang kho sale; chia trước được (chia âm), kho sale xuất khi hàng về` : ''}`}>
        {p.gop > 0 ? <span className="cs-gop">{fmt(Math.max(0, p.ton - p.gop))}<wbr /><em>+{fmt(Math.min(p.gop, Math.max(0, p.ton)))}</em></span> : fmt(p.ton)}{khN ? <small className="cs-khac">−{fmt(khN)}</small> : null}{p.tc > 0 ? <small className="cs-chinh">kho chính {fmt(p.tc)}</small> : null}</td>
      <td className="g c-chia">{tong ? fmt(tong) : ''}</td>
      <td className={'g c-con' + (con < 0 ? ' am' : '')}>{tong ? fmt(con) : ''}</td>
      {rb !== null && <td className="g c-rb cs-tcc" title={rb ? `Bán ${fmt(rb)} · trung bình ${fmt1(rtb)}/ngày` : ''}>{rb ? <>{fmt(rb)}<small>{fmt1(rtb)}/ng</small></> : ''}</td>}
      {rb !== null && <td className={'g c-rt cs-tcc' + (!rt && rb > 0 ? ' cs-het' : '')}
        title={!rt && rb > 0 ? 'Cửa hàng đang bán mã này nhưng đã HẾT hàng (kể cả hàng đang về)' : rt ? `Thực ${fmt(rt - (rtv || 0))}${rtv ? ` · đang về ${fmt(rtv)}` : ''}` : ''}>
        {rt ? (rtv ? <>{rt - rtv ? fmt(rt - rtv) : ''}<em className="cs-ve">+{fmt(rtv)}</em></> : fmt(rt)) : rb > 0 ? 'Hết' : ''}</td>}
      {cot.map((m, c) => {
        const co = tonCh[m]?.o[p.i] || 0; const cv = tonCh[m]?.ve[p.i] || 0; const v = o?.[m] || '';
        return (
          <td key={m} className={'c-o' + (v ? ' on' : '') + (tcm === m ? ' tc-on' : '')}>
            {co - cv > 0 && <i className="co" title={`Cửa hàng đang có ${co - cv} cái${cv ? ` · hàng đi đường ${cv} (cộng ở cột Tồn CH)` : ''}`}>{co - cv}</i>}
            <input data-cs={`${r}-${c}`} inputMode="numeric" value={v} onChange={(e) => datSo(p.barcode, m, e.target.value)}
              onKeyDown={(e) => banPhim(e, r, c)} onPaste={(e) => dan(e, r, c)} onFocus={(e) => e.target.select()}
              aria-label={`${p.ma} — ${m}`} />
          </td>);
      })}
      {!cot.length && <td className="c-trong" />}
    </tr>);
});

// Hộp chọn cửa hàng sale (+ bổ sung cửa hàng mới vào danh sách sale)
function ChonCh({ ds, chon, tonCh, user, baoToast, dong, luu, taiLai, nhom: nhomCh = 'SALE' }) {
  const laChinh = nhomCh === 'HC';
  const laSale = nhomCh === 'SALE';   // NEW - 3.233.0: nhóm chiến dịch / bổ sung danh sách chỉ có ở nhóm Cửa hàng sale
  const [tenN, dv] = NHOM_CH[nhomCh] || NHOM_CH.SALE;
  const [x, setX] = useState(chon);
  const [q, setQ] = useState('');
  const [nhom, setNhom] = useState('');
  const [dot, setDot] = useState('');
  const [tatCa, setTatCa] = useState(null);
  const [them, setThem] = useState({ ma: '', nhom: '', bd: '' });
  const [dangThem, setDangThem] = useState(false);
  useEffect(() => { const h = (e) => { if (e.key === 'Escape') dong(); }; window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h); }, [dong]);
  useEffect(() => {
    if (!laSale) return;
    sb.rpc('fn_ds_cua_hang', { p_loai: 'TAT_CA', p_gia_tri: '' }).then(({ data }) => setTatCa((data || []).filter((c) => !ds.some((d) => d.ma === c.ma_ch))));
  }, [ds, laSale]);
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
      <div className="modal-hop cs-chon" role="dialog" aria-label={`Chọn ${dv} để chia`} onClick={(e) => e.stopPropagation()}>
        <div className="modal-dau"><b>Chọn {dv} để chia{laSale ? '' : laChinh ? ' hàng chính' : ` · nhóm ${tenN}`}</b><button className="modal-x" onClick={dong} aria-label="Đóng">✕</button></div>
        <div className="modal-than">
          <div className="odn-loc">
            <label className="odn-tim"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Tìm ${dv}…`} autoFocus /></label>
            {laSale && <Sel value={nhom} onChange={setNhom} options={[{ value: '', label: 'Mọi nhóm' }, ...opNhomSale(), { value: 'x', label: 'Chưa phân nhóm' }]} />}
            {laSale && <Sel value={dot} onChange={setDot} options={[{ value: '', label: 'Mọi trạng thái' }, { value: 'chua', label: 'Chưa triển khai' }, { value: 'da', label: 'Đã triển khai' }]} />}
            {laChinh && <Sel value={dot} onChange={setDot} options={[{ value: '', label: 'Mọi cửa hàng' }, { value: 'da', label: 'Đã mở sale trong cửa hàng' }, { value: 'chua', label: 'Chưa mở sale' }]} />}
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
                      <i className="tick" /><span><b>{c.ten}</b><small>{c.ma}{laSale ? <> · {c.nhom ? tenNhomSale(c.nhom) : 'chưa phân nhóm'} · {c.bd ? 'triển khai ' + c.bd.slice(8, 10) + '/' + c.bd.slice(5, 7) : 'chưa triển khai'}</> : null}{laChinh ? ` · ${c.bd ? 'mở sale ' + ngayVN(c.bd) : 'chưa mở sale'}` : ''} · có {fmt(tonCh[c.ma]?.t || 0)} sp {laChinh ? 'chính' : 'sale'}</small></span>
                    </button>))}</div>
                </div>);
            })}
            {!loc.length && <div className="odn-trong">Không có cửa hàng nào khớp.</div>}
          </div>
          {laSale && <div className="cs-them">
            <b>Bổ sung cửa hàng vào danh sách sale</b>
            <Sel value={them.ma} onChange={(v) => setThem({ ...them, ma: v })} placeholder={tatCa ? 'Chọn cửa hàng…' : 'Đang tải…'}
              options={(tatCa || []).map((c) => ({ value: c.ma_ch, label: c.ten, sub: `${c.ma_ch} · ${String(c.khu_vuc || '').replace(/^Khu vực\s*/, '')}` }))} />
            <Sel value={them.nhom} onChange={(v) => setThem({ ...them, nhom: v })} options={[{ value: '', label: 'Chưa phân nhóm' }, ...opNhomSale()]} />
            <label className="cs-ngay">Ngày triển khai <input type="date" value={them.bd} onChange={(e) => setThem({ ...them, bd: e.target.value })} /></label>
            <button className="odn-nut-phu" onClick={themCh} disabled={!them.ma || dangThem}>{dangThem ? 'Đang thêm…' : 'Thêm vào danh sách'}</button>
          </div>}
          <div className="xuat-nut-ds">
            <button className="btn btn-ai" onClick={() => luu(x)}>{x.length ? `Chia cho ${x.length} cửa hàng` : 'Đóng'}</button>
            <button className="odn-nut-phu" onClick={dong}>Huỷ</button>
          </div>
        </div>
      </div>
    </div>, document.body);
}

// =====================================================================================================
// NEW - 3.233.0: KHUNG "CHIA HÀNG SALE" — chọn nhóm / tìm cửa hàng tự nhận nhóm → bảng chia của đúng nhóm (mỗi nhóm 1 bảng riêng)
// =====================================================================================================
const LS_NHOM = 'ns_chia_sale_nhom';
const LS_LOAI = 'ns_chia_loai';   // NEW - 3.261.0: tab đang mở — sale | chinh
export default function ChiaSale() {
  const { user, baoToast } = useApp();
  const [loai, setLoai] = useState(() => { try { return localStorage.getItem(LS_LOAI) === 'chinh' ? 'chinh' : 'sale'; } catch { return 'sale'; } });
  const [nhom, setNhom] = useState(() => { try { const v = localStorage.getItem(LS_NHOM); return v === 'DB_CS' ? 'CH_CS' : NHOM_CHIA.includes(v) ? v : 'SALE'; } catch { return 'SALE'; } });
  const [ds, setDs] = useState(null);   // [{ ma, ten, kv, hd, nhom, nguon }]
  const [themMa, setThemMa] = useState(null);
  const [lanDs, setLanDs] = useState(0);   // danh sách hàng chính vừa sửa → nạp lại bảng
  const [moDs, setMoDs] = useState(false);
  const laChinh = loai === 'chinh';
  useEffect(() => { try { localStorage.setItem(LS_NHOM, nhom); localStorage.setItem(LS_LOAI, loai); } catch { /* bỏ qua */ } }, [nhom, loai]);
  useEffect(() => {
    sb.rpc('fn_nhom_ch_nhe', { p_token: user.token }).then(({ data, error }) => {
      if (!error) setDs((data || []).map(([ma, ten, kv, hd, n, nguon]) => ({ ma, ten, kv, hd, nhom: n, nguon })));
    });
  }, [user.token]);
  // nhóm đang nhớ không còn cửa hàng nào (vd đã chuyển hết sang Chính + Sale) → mở nhóm còn cửa hàng
  useEffect(() => { if (ds && !ds.some((c) => c.hd && c.nhom === nhom) && nhom === 'SALE' && ds.some((c) => c.hd && c.nhom === 'CH_CS')) setNhom('CH_CS'); }, [ds]);   // eslint-disable-line react-hooks/exhaustive-deps
  const moDoi = (ma) => {   // mở Chia hàng đội sale đúng đội (giữ luật đội sale cũ)
    try { if (ma) localStorage.setItem('dsch.doi_dang', JSON.stringify(ma)); localStorage.setItem('dsch.che', JSON.stringify('doi')); } catch { /* bỏ qua */ }
    moTab('doisale'); datMo({ man: 'ban', che: 'doi' });
  };
  const chonCh = (c) => {
    if (!c) return;
    if (laChinh) {
      if (!NHAN_CHINH.includes(c.nhom)) { baoToast(`${c.ten} thuộc nhóm "${NHOM_CH[c.nhom]?.[0] || 'chưa có nhóm'}" — không nhận hàng chính.`); return; }
      setThemMa(c.ma); return;
    }
    if (c.nhom === 'DOI') { moDoi(c.ma); return; }
    if (!NHOM_CHIA.includes(c.nhom)) { baoToast(`${c.ten} thuộc nhóm "${NHOM_CH[c.nhom]?.[0] || 'chưa có nhóm'}" — không chia hàng sale. Đổi nhóm ở menu Nhóm cửa hàng.`); return; }
    setThemMa(c.ma);
    if (c.nhom !== nhom) setNhom(c.nhom);
  };
  const thanh = <ThanhNhom loai={loai} doiLoai={(x) => { setThemMa(null); setLoai(x); }} moDs={() => setMoDs(true)}
    nhom={nhom} ds={ds} doiNhom={(n) => { if (n === 'DOI') moDoi(null); else setNhom(n); }} chonCh={chonCh} />;
  const khoa = laChinh ? 'HC' : nhom;
  return <>
    <BangChia key={khoa + lanDs} nhom={khoa} thanhNhom={thanh} themMa={themMa} daThem={() => setThemMa(null)} />
    {moDs && <Suspense fallback={null}><DsHangChinh dong={(doi) => { setMoDs(false); if (doi) setLanDs((x) => x + 1); }} /></Suspense>}
  </>;
}

function ThanhNhom({ loai, doiLoai, moDs, nhom, ds, doiNhom, chonCh }) {
  const laChinh = loai === 'chinh';
  const [q, setQ] = useState('');
  const [mo, setMo] = useState(false);
  const [i, setI] = useState(0);
  const dem = useMemo(() => { const o = {}; (ds || []).forEach((c) => { if (c.hd) o[c.nhom] = (o[c.nhom] || 0) + 1; }); return o; }, [ds]);
  const kq = useMemo(() => {
    const k = kd(q.trim()); if (!k || !ds) return [];
    return ds.filter((c) => kd(c.ma + ' ' + c.ten).includes(k)).sort((a, b) => (b.hd - a.hd) || a.ma.localeCompare(b.ma)).slice(0, 8);
  }, [q, ds]);
  const chon = (c) => { chonCh(c); setQ(''); setMo(false); setI(0); };
  const phim = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setI((x) => Math.min(x + 1, kq.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setI((x) => Math.max(x - 1, 0)); }
    else if (e.key === 'Enter' && kq[i]) { e.preventDefault(); chon(kq[i]); }
    else if (e.key === 'Escape') setMo(false);
  };
  const soNhan = NHAN_CHINH.reduce((t, n) => t + (dem[n] || 0), 0);
  return (
    <div className="csn">
      {/* NEW - 3.261.0: 2 tab lớn — cùng một bảng chia, khác danh sách mã và kho xuất */}
      <div className="csn-tab" role="tablist" aria-label="Loại hàng đang chia">
        {[['sale', 'Hàng sale', 'Xuất từ kho sale'], ['chinh', 'Hàng chính', 'Xuất từ kho chính']].map(([k, t, mo2]) => (
          <button key={k} role="tab" aria-selected={loai === k} className={'t-' + k + (loai === k ? ' on' : '')} onClick={() => { if (loai !== k) doiLoai(k); }}>
            <b>{t}</b><small>{mo2}</small></button>))}
      </div>
      <div className="csn-hang">
        <div className="csn-tim">
          <IcSearch />
          <input value={q} onChange={(e) => { setQ(e.target.value); setMo(true); setI(0); }} onFocus={() => setMo(true)} onBlur={() => setTimeout(() => setMo(false), 160)}
            onKeyDown={phim} placeholder={ds ? (laChinh ? 'Gõ tên / mã cửa hàng để thêm vào bảng chia' : 'Gõ tên / mã cửa hàng, điểm bán hoặc đội — tự nhận nhóm') : 'Đang tải danh sách cửa hàng…'} aria-label="Tìm cửa hàng hoặc đội" />
          {mo && kq.length > 0 && (
            <div className="csn-kq" role="listbox">
              {kq.map((c, x) => (
                <button key={c.ma} type="button" role="option" aria-selected={x === i} className={(x === i ? 'on ' : '') + (c.hd ? '' : 'dong')}
                  onMouseDown={(e) => { e.preventDefault(); chon(c); }} onMouseEnter={() => setI(x)}>
                  <span className="csn-kq-ten"><b>{c.ten}</b><small>{c.ma}{c.kv ? ' · ' + c.kv : ''}{c.hd ? '' : ' · đã đóng'}</small></span>
                  <span className={'csn-nhan n-' + (c.nhom || 'x')}>{NHOM_CH[c.nhom]?.[0] || 'Chưa có nhóm'}</span>
                  <span className="csn-kq-lam">{laChinh ? (NHAN_CHINH.includes(c.nhom) ? 'Thêm vào bảng chia' : 'Không nhận hàng chính') : c.nhom === 'DOI' ? 'Mở Chia hàng đội sale' : NHOM_CHIA.includes(c.nhom) ? 'Thêm vào bảng chia' : 'Không chia hàng sale'}</span>
                </button>))}
            </div>)}
          {mo && q.trim() && ds && !kq.length && <div className="csn-kq"><div className="csn-kq-trong">Không có cửa hàng / đội nào khớp "{q.trim()}"</div></div>}
        </div>
        {laChinh ? <>
          <span className="csn-nhan-ch">Chia cho <b>{ds ? fmt(soNhan) : '…'}</b> cửa hàng nhóm Chính + Sale</span>
          <button className="odn-nut-phu csn-gan" onClick={moDs} title="Xem, thêm hoặc bỏ mã trong danh sách hàng chính">Danh sách mã hàng chính</button>
        </> : <>
        <div className="csn-nhom" role="tablist" aria-label="Nhóm cửa hàng">
          {NHOM_CHIA.map((n) => (
            <button key={n} role="tab" aria-selected={nhom === n} className={'n-' + n + (nhom === n ? ' on' : '')} onClick={() => doiNhom(n)}>
              {NHOM_CH[n][0]}<em>{ds ? dem[n] || 0 : '…'}</em></button>))}
          <button className="n-DOI" onClick={() => doiNhom('DOI')} title="Đội sale chia ở màn Chia hàng đội sale (giữ nguyên cách chia hiện tại)">Đội sale<em>{ds ? dem.DOI || 0 : '…'}</em><i>↗</i></button>
        </div>
        <button className="odn-nut-phu csn-gan" onClick={() => moTab('nhomch')} title="Mở menu Nhóm cửa hàng — gán / đổi nhóm từng cửa hàng">Gán nhóm cửa hàng ↗</button>
        </>}
      </div>
      <div className="csn-luat">
        {laChinh ? (
        <p>
          <b>Hàng chính</b>: chỉ chia mã trong danh sách, chỉ xuất từ kho chính (mũ bảo hiểm và nón vải mỗi kho một đơn). Mã thu hồi và mã đang sale tại cửa hàng tự bỏ ra.
          {' '}Mã ngoài danh sách chia ở <button className="csn-lk" onClick={() => moTab('chiamoi')}>Chia hàng mới ↗</button>. Máy chủ kiểm lại khi tạo đơn.
        </p>) : (
        <p>
          <b>{NHOM_CH[nhom][0]}</b>:{' '}
          {nhom === 'SALE' ? <>bán 100% hàng sale — chỉ chia mã đánh X ở cột <b>{COT_FILE[nhom]}</b> (+ phụ kiện). Đề nghị hàng / Chia hàng mới cũng chặn mã ngoài danh sách.</>
            : <>hàng sale chỉ chia mã đánh X ở cột <b>{COT_FILE[nhom]}</b>; hàng chính chia ở tab <b>Hàng chính</b> phía trên.</>}
          {' '}Máy chủ kiểm lại khi tạo đơn — mã ngoài danh sách của nhóm bị chặn.
        </p>)}
      </div>
    </div>);
}
