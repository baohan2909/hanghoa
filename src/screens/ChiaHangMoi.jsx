import { isoVN, Sel } from '../lib/ui.jsx';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { sb } from '../lib/supabase.js';
import { IcSplit, IcDown, IcSearch, IcGuiLen } from '../lib/icons.jsx';
import { useOdooCfg, moOdoo } from '../lib/odoo.js';
import { useApp } from '../App.jsx';

// ===== CHIA HÀNG MỚI v2 — nhiều mã một lần · ngành cấp 3 HOẶC mã tham chiếu · xuất tất cả =====
function AnhMini({ url }) {
  const [loi, setLoi] = useState(false);
  if (!url || loi) return <div className="noimg" />;
  return <img src={url} alt="" onError={() => setLoi(true)} />;
}
let seq = 1;
const fmtN = (n) => (n == null ? '0' : Number(n).toLocaleString('vi'));
// Ngành của mã — sao y fn_nganh trên máy chủ: 'PK' | 'BH' | 'NV'
export const nganhCua = (sp) => {
  const n = (sp?.nganh_1 || '').normalize('NFC').toLowerCase();
  if (n.includes('phụ kiện') || n.includes('phu kien')) return 'PK';
  if (n.includes('bảo hiểm') || n.includes('bao hiem') || n.includes('mũ') || n.includes('mu ')) return 'BH';
  if (n.includes('vải') || n.includes('vai') || n.includes('nón') || n.includes('non')) return 'NV';
  const ma = String(sp?.sku || sp?.barcode || '');
  return ma[0] === '2' ? 'BH' : 'NV';
};
const dongMoi = () => ({ id: seq++, q: '', goiY: [], sp: null, nganh3: '',
  qTC: '', goiYTC: [], thamChieu: null, tong: '', ct: null, batchId: null, moRong: true,
  phamVi: null, chiaMin: '', chiaMax: '' });   // phamVi riêng; null = dùng phamViChung

// ============================================================================
// LƯU VIỆC ĐANG LÀM DỞ
// Thoát màn / đóng tab / F5 đều KHÔNG mất. Chỉ mất khi bấm "Xóa tất cả".
// Lưu trong máy (localStorage) nên không đụng gì tới dữ liệu trên hệ thống.
// ============================================================================
const LS_KEY = 'ns_chiahangmoi_dangdo_v1';
const HAN_NGAY = 7;                      // bản nháp quá 7 ngày thì bỏ, tránh dùng nhầm số cũ

const coViec = (ds) => (ds || []).some(
  (d) => d.sp || d.thamChieu || String(d.tong || '').trim() || (d.ct && d.ct.length));

const docNhap = () => {
  try {
    const o = JSON.parse(localStorage.getItem(LS_KEY) || 'null');
    if (!o || !Array.isArray(o.dong) || !coViec(o.dong)) return null;
    if (o.luc && Date.now() - o.luc > HAN_NGAY * 864e5) { localStorage.removeItem(LS_KEY); return null; }
    // đẩy bộ đếm id vượt mọi id đã lưu -> dòng thêm mới không đụng key cũ
    seq = Math.max(seq, ...o.dong.map((d) => Number(d.id) || 0)) + 1;
    return o;
  } catch { return null; }
};
const xoaNhap = () => { try { localStorage.removeItem(LS_KEY); } catch { /* bỏ qua */ } };

export default function ChiaHangMoi() {
  const { user, baoToast, datBan } = useApp();
  const odoo = useOdooCfg(user);
  // Đọc bản nháp ĐÚNG MỘT LẦN lúc mở màn (useState lazy), trước mọi state khác dùng tới nó
  const [nhapCu] = useState(docNhap);
  const [bangKhoiPhuc, setBangKhoiPhuc] = useState(!!nhapCu);
  const [dsNganh3, setDsNganh3] = useState([]);
  const [dong, setDong] = useState(() => nhapCu?.dong || [dongMoi()]);
  const [busy, setBusy] = useState(false);
  const [khoMap, setKhoMap] = useState({});
  const [moDS, setMoDS] = useState(false);   // mở bảng đối soát tổng hợp
  const [kvCH, setKvCH] = useState({});      // ma_ch -> khu_vuc
  const [themCH, setThemCH] = useState(() => nhapCu?.themCH || []);  // cửa hàng thêm tay vào bảng đối soát
  const [sortDS, setSortDS] = useState({ col: 'tong', dir: 'desc' });
  const [sortCt, setSortCt] = useState({ col: 'sl_de_xuat', dir: 'desc' });
  const dsCt = (c) => setSortCt((s) => ({ col: c, dir: s.col === c && s.dir === 'desc' ? 'asc' : 'desc' }));
  const icCt = (c) => sortCt.col === c ? <i className="sort-ic">{sortCt.dir === 'asc' ? '▲' : '▼'}</i> : null;
  const sapCt = (ct) => {
    const g = { cuahang: (r) => (tenCH[r.ma_ch] || r.ma_ch), khuvuc: (r) => (kvCH[r.ma_ch] || ''),
      ton_dang_co: (r) => r.ton_dang_co || 0, ty_le: (r) => r.ty_le || 0,
      sl_de_xuat: (r) => r.sl_de_xuat || 0, sl_chot: (r) => r.sl_chot || 0 }[sortCt.col];
    if (!g) return ct;
    return [...ct].sort((a, b) => { const x = g(a), y = g(b);
      const c = typeof x === 'string' ? x.localeCompare(y, 'vi') : x - y;
      return sortCt.dir === 'asc' ? c : -c; });
  };
  const [tc, setTc] = useState({ q: '', chon: null, goiY: [], sl: null });  // dòng tham chiếu
  const tcRef = useRef(null);
  const [tdCH, setTdCH] = useState({});   // ma_ch -> bán 30 ngày (cột tham chiếu)
  const timRef = useRef({});
  // Phạm vi CHUNG áp cho mọi mã (mã nào có phamVi riêng thì ghi đè)
  const [phamViChung, setPhamViChung] = useState(() => nhapCu?.phamViChung || { loai: 'TAT_CA', giaTri: null, ds: null });
  const [nguonBan, setNguonBan] = useState(() => nhapCu?.nguonBan || 'TRONG_PHAM_VI');   // mặc định chia HẾT tổng cho nhóm đã chọn | TOAN_HE = chỉ chia phần tỷ trọng toàn hệ
  const [moPV, setMoPV] = useState(null);   // đang mở bộ chọn phạm vi cho: 'chung' | id mã
  const [dsKhuVuc, setDsKhuVuc] = useState([]);
  const [dsNhom, setDsNhom] = useState([]);

  // Báo cho App biết đang chia dở -> không tự cập nhật phiên bản giữa chừng
  useEffect(() => {
    const co = dong.some((d) => d.sp || d.thamChieu || String(d.tong || '').trim() || d.ct);
    datBan?.('chiamoi', co);
    return () => datBan?.('chiamoi', false);
  }, [dong]);   // eslint-disable-line

  const luuLoiRef = useRef(false);
  // TỰ LƯU việc đang làm dở sau mỗi thay đổi (chờ 600ms cho đỡ ghi liên tục).
  // Bỏ goiY/goiYTC (danh sách gợi ý tạm) cho bản lưu gọn.
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        if (!coViec(dong)) { xoaNhap(); return; }
        localStorage.setItem(LS_KEY, JSON.stringify({
          luc: Date.now(),
          dong: dong.map((d) => ({ ...d, goiY: [], goiYTC: [] })),
          phamViChung, nguonBan, themCH,
        }));
      } catch (e) {
        // Hết dung lượng trình duyệt: báo 1 lần, không chặn việc chia
        if (!luuLoiRef.current) { luuLoiRef.current = true;
          baoToast('Không lưu được bản nháp (bộ nhớ trình duyệt đầy) — đừng thoát màn giữa chừng.'); }
      }
    }, 600);
    return () => clearTimeout(t);
  }, [dong, phamViChung, nguonBan, themCH]);   // eslint-disable-line

  // XÓA TẤT CẢ — việc duy nhất làm trắng màn hình
  const xoaTatCa = () => {
    if (!coViec(dong)) { baoToast('Chưa có gì để xóa'); return; }
    if (!window.confirm('Xóa TOÀN BỘ phần đang chia (mọi mã, mọi bảng chia đã làm)?\nKhông lấy lại được.')) return;
    xoaNhap();
    seq = 1;
    setDong([dongMoi()]);
    setPhamViChung({ loai: 'TAT_CA', giaTri: null, ds: null });
    setNguonBan('TRONG_PHAM_VI');
    setThemCH([]); setMoDS(false); setMoPV(null);
    setTc({ q: '', chon: null, goiY: [], sl: null });
    setBangKhoiPhuc(false);
    baoToast('Đã xóa tất cả — bắt đầu lại từ đầu.');
  };

  const [tenCH, setTenCH] = useState({});
  useEffect(() => {
    sb.from('cua_hang').select('ma_ch, ten, khu_vuc').eq('hoat_dong', true).or('ma_ch.like.CH%,ma_ch.like.DB%')
      .then(({ data }) => {
        setTenCH(Object.fromEntries((data || []).map((c) => [c.ma_ch, c.ten])));
        setKvCH(Object.fromEntries((data || []).map((c) => [c.ma_ch, c.khu_vuc])));
      });
    sb.rpc('fn_ds_nganh3')
      .then(({ data }) => setDsNganh3((data || []).map((x) => x.nganh_3)));
    sb.from('tham_so').select('gia_tri').eq('key', 'kho_tong_ma').eq('pham_vi', 'GLOBAL').single()
      .then(({ data }) => setKhoMap(data?.gia_tri || {}));
    sb.from('cua_hang').select('khu_vuc, nhom_ch').eq('hoat_dong', true).or('ma_ch.like.CH%,ma_ch.like.DB%')
      .then(({ data }) => {
        const kv = [...new Set((data || []).map((c) => c.khu_vuc).filter(Boolean))].sort();
        const nh = [...new Set((data || []).map((c) => c.nhom_ch).filter((x) => x != null))].sort((a, b) => a - b);
        setDsKhuVuc(kv); setDsNhom(nh);
      });
  }, []);

  const capNhat = (id, patch) => setDong((ds) => ds.map((d) => d.id === id ? { ...d, ...patch } : d));

  // Copy TOÀN BỘ cấu hình của 1 dòng đã chia -> dòng mới, CHỈ để trống MÃ HÀNG
  const copyNhom = (d) => {
    const moi = {
      ...dongMoi(),
      phamVi: d.phamVi,                       // phạm vi/nhóm cửa hàng
      chiaMin: d.chiaMin, chiaMax: d.chiaMax,  // min/max
      nganh3: d.nganh3,                        // ngành chia
      thamChieu: d.thamChieu, qTC: d.qTC,      // mã tham chiếu
      tong: d.tong,                            // GIỮ LUÔN số lượng
      // để trống: q, sp (mã hàng), ct, batchId -> chỉ cần nhập mã mới rồi Chia
    };
    setDong((ds) => {
      const i = ds.findIndex((x) => x.id === d.id);
      const out = [...ds]; out.splice(i + 1, 0, moi); return out;
    });
    baoToast('Đã copy toàn bộ cấu hình — chỉ cần nhập MÃ HÀNG mới rồi bấm Chia.');
  };

  // COPY KHUÔN: nhân bản NGUYÊN bảng chia (danh sách CH + số lượng) sang dòng mới,
  // KHÔNG chia lại — chỉ cần nhập mã hàng mới. Dùng khi nhiều mã chia y hệt nhau.
  const copyKhuon = (d) => {
    if (!d.ct || !d.ct.length) { baoToast('Dòng này chưa có bảng chia để làm khuôn'); return; }
    const moi = {
      ...dongMoi(),
      phamVi: d.phamVi, chiaMin: d.chiaMin, chiaMax: d.chiaMax, nganh3: d.nganh3,
      thamChieu: d.thamChieu, qTC: d.qTC, tong: d.tong,
      // GIỮ NGUYÊN bảng chia — clone ct với id mới, sl_chot y hệt; batchId=null (tạo khi xuất)
      ct: d.ct.map((r) => ({ ...r, id: 'khuon_' + (seq) + '_' + r.ma_ch, sl_de_xuat: r.sl_chot })),
      batchId: null, laKhuon: true, moRong: true,
      // để trống mã hàng: q, sp
    };
    setDong((ds) => {
      const i = ds.findIndex((x) => x.id === d.id);
      const out = [...ds]; out.splice(i + 1, 0, moi); return out;
    });
    baoToast('Đã sao chép bảng chia y hệt — chỉ cần nhập MÃ HÀNG mới cho dòng này (không chia lại).');
  };

  const goTim = (id, field, v) => {
    capNhat(id, field === 'sp' ? { q: v, sp: null } : { qTC: v, thamChieu: null });
    const key = id + field;
    clearTimeout(timRef.current[key]);
    if (v.trim().length < 1) { capNhat(id, field === 'sp' ? { goiY: [] } : { goiYTC: [] }); return; }
    timRef.current[key] = setTimeout(async () => {
      if (field === 'tc') {
        const { data, error } = await sb.rpc('fn_td_goi_y', { p_tu: v.trim() });
        if (error) { baoToast('Lỗi tìm kiếm: ' + error.message); return; }
        capNhat(id, { goiYTC: data || [] });
      } else {
        // v3.110.0: tìm cả DATA SẢN PHẨM (SQL 199) -> mã chưa về kho tổng vẫn chia trước được
        const { data, error } = await sb.rpc('fn_tim_sp_dm', { p_q: v.trim() });
        if (error) { baoToast('Lỗi tìm kiếm: ' + error.message); return; }
        capNhat(id, { goiY: data || [] });
      }
    }, 300);
  };
  // Giải một phạm vi {loai,giaTri,ds} thành danh sách ma_ch qua fn_ds_cua_hang.
  // ds != null nghĩa là người dùng đã tinh chỉnh thủ công (thêm/bớt) -> dùng thẳng.
  const giaiPhamVi = async (pv) => {
    if (!pv || pv.loai === 'TAT_CA') return null;   // null = tất cả nơi bán
    if (pv.ds) return pv.ds;                         // đã chốt danh sách tay
    const gt = pv.loai === 'DANH_SACH' ? (pv.giaTri || []).join(',') : (pv.giaTri ?? '');
    const { data } = await sb.rpc('fn_ds_cua_hang', { p_loai: pv.loai, p_gia_tri: String(gt) });
    return (data || []).map((c) => c.ma_ch);
  };


  const tenPV = (pv) => {
    if (!pv || pv.loai === 'TAT_CA') return 'Tất cả cửa hàng';
    if (pv.ds) return `${pv.ds.length} cửa hàng đã chọn`;
    if (pv.loai === 'KHU_VUC') return `Khu vực: ${pv.giaTri}`;
    if (pv.loai === 'NHOM') return `Nhóm ${pv.giaTri}`;
    if (pv.loai === 'NGAY') return `Đề nghị ngày ${pv.giaTri}`;
    if (pv.loai === 'DANH_SACH') return `${(pv.giaTri || []).length} cửa hàng`;
    return 'Tất cả cửa hàng';
  };

  // Ngành cấp 3 của mã chưa từng có trong hệ thống bán (vd "MBH hợp đồng 500") -> để trống cho người chia chọn
  const chonSP = (id, g) => {
    const coNganh = !g.nganh_3 || !dsNganh3.length || dsNganh3.includes(g.nganh_3);
    capNhat(id, { sp: g, q: g.ma_tham_chieu || g.sku || g.barcode, goiY: [], nganh3: coNganh ? (g.nganh_3 || '') : '' });
    if (!coNganh) baoToast(`Ngành “${g.nganh_3}” chưa có số bán — chọn ngành cấp 3 tương tự hoặc mã tham chiếu để chia`);
  };
  const chonTC = (id, g) => capNhat(id, { thamChieu: { ma_tham_chieu: g.ma, la_dong: g.la_dong, barcode: null }, qTC: g.ma, goiYTC: [] });

  const chiaDong = async (d) => {
    if (!d.sp || !d.tong || (!d.nganh3 && !d.thamChieu)) {
      baoToast('Dòng thiếu: sản phẩm, tổng SL và (ngành cấp 3 hoặc mã tham chiếu)'); return false;
    }
    const dsCh = await giaiPhamVi(d.phamVi || phamViChung);
    const gọiChia = () => sb.rpc('fn_chia_hang_moi_v3', {
      p_barcode: d.sp.barcode, p_nganh3: d.nganh3 || null, p_tong: parseInt(d.tong),
      p_nguoi: user.ma_dang_nhap, p_tham_chieu: d.thamChieu?.barcode || null,
      p_tham_chieu_ma: d.thamChieu?.ma_tham_chieu || null,
      p_ds_ch: dsCh, p_nguon_ban: nguonBan,
      p_min: parseInt(d.chiaMin) || 0, p_max: d.chiaMax ? parseInt(d.chiaMax) : null });
    let { data: id, error } = await gọiChia();
    // 57014 = statement timeout: lần đầu làm nóng bộ đệm, thử lại một lần nữa
    if (error && (error.code === '57014' || /timeout/i.test(error.message || ''))) {
      await new Promise((r) => setTimeout(r, 400));
      ({ data: id, error } = await gọiChia());
    }
    if (error) {
      baoToast(/THU HỒI|thu hồi|đủ hàng|quá thấp|cửa hàng/i.test(error.message || '')
        ? error.message
        : error.code === '57014' || /timeout/i.test(error.message || '')
        ? 'Máy chủ đang bận, thử lại sau giây lát'
        : 'Lỗi: ' + error.message);
      return false;
    }
    const { data, error: e2 } = await sb.from('chia_hang_moi_ct')
      .select('*').eq('batch_id', id).order('sl_de_xuat', { ascending: false });
    if (e2) { baoToast('Lỗi đọc kết quả: ' + e2.message); return false; }
    // Lấy TỒN của mã này ở các cửa hàng -> đối chiếu CH nào ĐÃ CÓ hàng.
    // ton_du_tinh = tồn thực + hàng ĐANG ĐI ĐƯỜNG (đã xin/đã chia, chưa nhận).
    let tonMap = {};
    if (data && data.length) {
      // NEW - 3.224.0 (SQL 368): + đơn ĐÃ TẠO mà kho CHƯA XUẤT (đúng từng đơn) — tồn dự tính POS chỉ gồm hàng đã xuất đang đi đường
      const [{ data: tk }, { data: cx }] = await Promise.all([
        sb.from('ton_kho').select('ma_ch, ton_hien_tai, ton_du_tinh').eq('barcode', d.sp.barcode),
        sb.rpc('fn_cho_xuat_ma', { p_barcode: d.sp.barcode }),
      ]);
      const choXuat = cx || {};
      tonMap = Object.fromEntries((tk || []).map((t) => {
        const thuc = t.ton_hien_tai || 0;
        const duTinh = (t.ton_du_tinh == null ? thuc : t.ton_du_tinh);   // POS: tồn thực + hàng đã xuất đang đi đường
        return [t.ma_ch, { thuc, duTinh, tren_duong: Math.max(0, duTinh - thuc) }];
      }));
      Object.entries(choXuat).forEach(([ma, v]) => {
        const m = tonMap[ma] || (tonMap[ma] = { thuc: 0, duTinh: 0, tren_duong: 0 });
        m.cho = v?.sl || 0; m.choPhieu = v?.phieu || [];
        m.choLau = v?.lau || []; m.choHan = v?.han || 2;   // NEW - 3.225.0: phiếu chờ xuất quá hạn
      });
    }
    const ctData = (data || []).map((r) => {
      const m = tonMap[r.ma_ch];
      const cho = m?.cho || 0;
      return { ...r, ton_dang_co: m ? m.duTinh + cho : 0, ton_thuc: m ? m.thuc : 0, ton_duong: m ? m.tren_duong : 0,
        ton_cho: cho, ton_cho_phieu: m?.choPhieu || [], ton_cho_lau: m?.choLau || [], ton_cho_han: m?.choHan || 2 };
    });
    if (!data || !data.length) {
      baoToast(d.thamChieu ? 'Mã tham chiếu chưa có bán 60 ngày — thử mã khác' : 'Ngành này chưa có bán 60 ngày — hãy chọn MÃ THAM CHIẾU tương tự để chia');
    }
    capNhat(d.id, { ct: ctData, batchId: id, tonMap });
    return true;
  };

  const [tienDo, setTienDo] = useState(null);
  const chiaTatCa = async () => {
    setBusy(true);
    const canChia = dong.filter((d) => !d.ct && d.sp && d.tong);
    let i = 0;
    for (const d of canChia) {
      i++; setTienDo(`${i}/${canChia.length}`);
      await chiaDong(d);
      if (i < canChia.length) await new Promise((r) => setTimeout(r, 150));
    }
    setTienDo(null); setBusy(false);
  };

  const suaChot = (id, idRow, v) => setDong((ds) => ds.map((d) => d.id !== id ? d : {
    ...d, ct: d.ct.map((r) => r.id === idRow ? { ...r, sl_chot: Math.max(0, parseInt(v) || 0) } : r) }));

  // KHO NGUỒN theo ngành — đúng quy tắc máy chủ (fn_nganh + fn_kho_cua, như Đề nghị hàng):
  //   Phụ kiện -> PK_CHINH (PK05001) · Mũ bảo hiểm -> BH_CHINH · còn lại -> NV_CHINH
  //   (v3.109.0: trước đây Phụ kiện rơi vào NV_CHINH = kho nón vải — sai)
  const khoNguon = (sp) => khoMap[{ PK: 'PK_CHINH', BH: 'BH_CHINH', NV: 'NV_CHINH' }[nganhCua(sp)]] || '';

  const xuatTatCa = async (dich = 'excel') => {   // dich: 'excel' | 'odoo' (v3.114.0)
    // Gồm cả dòng đã chia (có batchId) LẪN dòng khuôn (ct sẵn, có sp, chưa batchId)
    const daChia = dong.filter((d) => d.ct && d.ct.length && d.sp);
    if (!daChia.length) { baoToast('Chưa có dòng nào có bảng chia + mã hàng'); return; }

    // CẢNH BÁO THIẾU: tổng chia của từng mã so với tồn của CHÍNH KHO NGUỒN ghi trên phiếu
    // (phụ kiện so PK05001, nón vải so kho nón vải…). Đọc tồn lỗi -> dùng kho tổng như cũ.
    const tonNguon = {};
    {
      const dsBc = [...new Set(daChia.map((d) => d.sp.barcode))];
      const dsKho = [...new Set(daChia.map((d) => khoNguon(d.sp)).filter(Boolean))];
      const { data: tk, error: eTk } = dsKho.length
        ? await sb.from('ton_kho').select('barcode, ma_ch, ton_hien_tai').in('barcode', dsBc).in('ma_ch', dsKho)
        : { data: [], error: true };
      if (!eTk) {
        daChia.forEach((d) => { tonNguon[d.sp.barcode + '|' + khoNguon(d.sp)] = 0; });
        (tk || []).forEach((t) => { tonNguon[t.barcode + '|' + t.ma_ch] = t.ton_hien_tai || 0; });
      }
    }
    const gom = {};   // cùng 1 mã có thể nằm nhiều dòng -> cộng chung
    daChia.forEach((d) => {
      const kho = khoNguon(d.sp); const k = d.sp.barcode + '|' + kho;
      const g = gom[k] || (gom[k] = { ma: d.sp.ma_tham_chieu || d.sp.sku || d.sp.barcode, kho, tong: 0,
        ton: k in tonNguon ? tonNguon[k] : Number(d.sp.kho_tong ?? d.sp.kho ?? NaN) });
      g.tong += d.ct.reduce((s, r) => s + (r.sl_chot || 0), 0);
    });
    const thieu = Object.values(gom).filter((x) => Number.isFinite(x.ton) && x.tong > x.ton);

    if (thieu.length) {
      // tách: CHƯA VỀ KHO (tồn 0 — chia trước) và THIẾU (có tồn nhưng không đủ)
      const chuaVe = thieu.filter((x) => x.ton <= 0);
      const khongDu = thieu.filter((x) => x.ton > 0);
      const ds = [
        chuaVe.length ? `CHƯA VỀ KHO — chia trước (${chuaVe.length} mã):\n` +
          chuaVe.map((x) => `• ${x.ma}: chia ${fmtN(x.tong)} — kho ${x.kho || 'tổng'} chưa có hàng`).join('\n') : '',
        khongDu.length ? `KHO KHÔNG ĐỦ (${khongDu.length} mã):\n` +
          khongDu.map((x) => `• ${x.ma}: chia ${fmtN(x.tong)} nhưng kho ${x.kho || 'tổng'} chỉ còn ${fmtN(x.ton)} (thiếu ${fmtN(x.tong - x.ton)})`).join('\n') : '',
      ].filter(Boolean).join('\n\n');
      const ok = window.confirm(`⚠ KHO NGUỒN CHƯA ĐỦ HÀNG cho ${thieu.length} mã:\n\n${ds}\n\n${dich === 'odoo' ? 'Vẫn tạo đơn Odoo?' : 'Vẫn xuất file?'} (Bấm Hủy để chỉnh số lượng trước)`);
      if (!ok) return;
    }

    const chotDB = async () => {
      for (const d of daChia) {
        // dòng đã chia (có batchId thật) -> chốt DB; dòng khuôn -> xuất thẳng, không lưu DB
        if (d.batchId && !d.laKhuon) {
          // NEW - 3.223.0 (SQL 367): lưu số chốt qua fn_chm_chot (kiểm quyền) — trước ghi thẳng bảng, bị chặn quyền nên không lưu được
          const dong = d.ct.filter((r) => r.id && !String(r.id).startsWith('khuon_') && !String(r.id).startsWith('moi_'))
            .map((r) => ({ id: r.id, sl_chot: Number(r.sl_chot) || 0 }));
          const { error } = await sb.rpc('fn_chm_chot', { p_token: user.token, p_batch: d.batchId, p_dong: dong });
          if (error) baoToast('Không lưu được số chốt: ' + error.message);
        }
      }
    };
    if (dich !== 'odoo') await chotDB();   // Odoo: chốt khi đã tạo được đơn

    const ngay = isoVN().replace(/-/g, '');
    // MÃ PHIẾU: HM{ngày}-{kho nguồn}-{CH}-{STT}
    //  · STT cấp MỘT LẦN cho mỗi cặp (kho nguồn + cửa hàng) -> MỌI mã của cửa hàng
    //    đó gom CHUNG 1 mã phiếu (không còn mỗi mã một đơn).
    //  · fn_cap_so_phieu cấp số tuần tự theo cửa hàng/ngày -> xuất 2 lần cùng ngày
    //    thì STT khác nhau -> KHÔNG trùng đơn.
    //  · Áp đồng nhất cho mọi dòng, kể cả dòng khuôn.
    //  GOM THEO CỬA HÀNG: mỗi cửa hàng CHỈ MỘT số phiếu cho cả lần xuất này,
    //  bất kể mã thuộc ngành nào / kho nguồn nào -> 1 cửa hàng = 1 đơn.
    const capSTT = {};                       // ma_ch -> STT
    for (const d of daChia) {
      for (const r of d.ct.filter((x) => x.sl_chot > 0)) {
        if (capSTT[r.ma_ch]) continue;
        const { data, error } = await sb.rpc('fn_cap_so_phieu', { p_ma_ch: r.ma_ch, p_so_luong: 1 });
        capSTT[r.ma_ch] = error ? Date.now() % 100000 : data;   // lỗi RPC -> số dự phòng, vẫn không trùng
      }
    }
    if (dich === 'odoo') {
      // mỗi cặp (kho nguồn, cửa hàng) = 1 đơn Odoo, tên đúng như Mã phiếu trong file Excel
      const gom = new Map();
      daChia.forEach((d) => {
        const khoCho = khoNguon(d.sp) || '';
        d.ct.filter((r) => r.sl_chot > 0).forEach((r) => {
          const k = khoCho + '>' + r.ma_ch;
          let o = gom.get(k);
          if (!o) { o = { name: khoCho ? `HM${ngay}-${khoCho}-${r.ma_ch}-${capSTT[r.ma_ch]}` : '', prefix: 'HM', kho_cung_ung: khoCho, kho_yeu_cau: r.ma_ch,
            ten_yeu_cau: tenCH[r.ma_ch] || '', chi_tiet: [] }; gom.set(k, o); }
          const c = o.chi_tiet.find((x) => x.barcode === d.sp.barcode);
          if (c) c.nhu_cau += r.sl_chot;
          else o.chi_tiet.push({ sku: d.sp.sku || '', barcode: d.sp.barcode, nhu_cau: r.sl_chot, ma: d.sp.ma_tham_chieu || d.sp.barcode });
        });
      });
      const don = [...gom.values()];
      const khongKho = don.filter((o) => !o.kho_cung_ung).length;
      moOdoo({
        tieuDe: `Chia hàng mới — ${don.length} đơn`, man: 'chia_moi', lyDo: 'chia_moi', don,
        canh: khongKho ? [`${khongKho} đơn chưa xác định kho nguồn (ngành chưa có kho) — sẽ bị máy chủ từ chối, bỏ tick đơn đó`] : [],
        onExcel: () => xuatTatCa('excel'),
        onThanhCong: async () => { await chotDB(); },
      });
      return;
    }
    const rowsX = [];
    daChia.forEach((d) => {
      const khoCho = khoNguon(d.sp) || 'KHO';
      d.ct.filter((r) => r.sl_chot > 0).forEach((r) => {
        rowsX.push({
          'Kho nguồn': khoCho, 'Kho đích': r.ma_ch,
          'SKU/ Barcode': d.sp.sku || d.sp.barcode, 'Số lượng': r.sl_chot,
          'Mã phiếu': `HM${ngay}-${khoCho}-${r.ma_ch}-${capSTT[r.ma_ch]}`,
        });
      });
    });
    const XLSX = await import('xlsx');
    const ws = XLSX.utils.json_to_sheet(rowsX, { header: ['Kho nguồn', 'Kho đích', 'SKU/ Barcode', 'Số lượng', 'Mã phiếu'] });
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Trang tính1');
    XLSX.writeFile(wb, `CHIAMOI_${isoVN()}.xlsx`);
    const theoKho = {};
    rowsX.forEach((r) => { theoKho[r['Kho nguồn']] = (theoKho[r['Kho nguồn']] || 0) + 1; });
    baoToast(`Đã chốt & xuất ${rowsX.length} dòng điều chuyển — ` +
      Object.entries(theoKho).map(([k, n]) => `${k}: ${n} dòng`).join(' · '));
  };

  const tongTatCa = dong.reduce((s, d) => s + (d.ct || []).reduce((x, r) => x + (r.sl_chot || 0), 0), 0);

  // Bảng đối soát: mỗi cửa hàng một dòng, mỗi mã một cột, cộng dồn toàn bộ.
  // Cột mã xếp mũ bảo hiểm trước, nón vải sau, phụ kiện cuối.
  const THU_NGANH = { BH: 0, NV: 1, PK: 2 };
  const banDS = useMemo(() => {
    const ma = dong.filter((d) => d.sp && d.ct && d.ct.length)
      .map((d) => { const ng = nganhCua(d.sp); return { id: d.id, sp: d.sp, ng, bh: ng === 'BH',
        nhan: d.sp.ma_tham_chieu || d.sp.sku || d.sp.barcode, ct: d.ct }; })
      .sort((a, b) => (THU_NGANH[a.ng] - THU_NGANH[b.ng]) || a.nhan.localeCompare(b.nhan, 'vi'));
    if (!ma.length) return null;

    const oCH = {};   // ma_ch -> { ten, khu_vuc, o: { colId: sl } }
    ma.forEach((m) => m.ct.forEach((r) => {
      if (!oCH[r.ma_ch]) oCH[r.ma_ch] = {
        ma_ch: r.ma_ch, ten: tenCH[r.ma_ch] || r.ma_ch,
        khu_vuc: kvCH[r.ma_ch] || r.khu_vuc || '', o: {} };
      oCH[r.ma_ch].o[m.id] = (oCH[r.ma_ch].o[m.id] || 0) + (r.sl_chot || 0);
    }));
    // Cửa hàng thêm tay (chưa có mã nào) vẫn hiện để nhập
    themCH.forEach((c) => {
      if (!oCH[c.ma_ch]) oCH[c.ma_ch] = {
        ma_ch: c.ma_ch, ten: c.ten || tenCH[c.ma_ch] || c.ma_ch,
        khu_vuc: c.khu_vuc || kvCH[c.ma_ch] || '', o: {} };
    });
    let hang = Object.values(oCH)
      .map((h) => ({ ...h, tong: ma.reduce((s, m) => s + (h.o[m.id] || 0), 0) }));

    // Sắp xếp: theo cột đang chọn, mặc định tổng giảm dần
    const dau = sortDS.dir === 'asc' ? 1 : -1;
    hang.sort((a, b) => {
      if (sortDS.col === 'ten') return dau * a.ten.localeCompare(b.ten, 'vi');
      if (sortDS.col === 'kv') return dau * (a.khu_vuc || '').localeCompare(b.khu_vuc || '', 'vi');
      if (sortDS.col === 'tc') return dau * ((tdCH[a.ma_ch] || 0) - (tdCH[b.ma_ch] || 0));
      if (sortDS.col === 'tong') return dau * (a.tong - b.tong);
      if (typeof sortDS.col === 'number') return dau * ((a.o[sortDS.col] || 0) - (b.o[sortDS.col] || 0));
      return b.tong - a.tong;
    });

    const cotTong = ma.map((m) => ({ id: m.id,
      tong: hang.reduce((s, h) => s + (h.o[m.id] || 0), 0) }));
    return { ma, hang, cotTong, tongCuoi: hang.reduce((s, h) => s + h.tong, 0) };
  }, [dong, tenCH, kvCH, themCH, sortDS, tdCH]);

  const sortCot = (col) => setSortDS((s) =>
    s.col === col ? { col, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { col, dir: 'desc' });

  // Sửa số trong bảng đối soát -> ghi ngược về đúng dòng chi tiết
  useEffect(() => {
    if (!moDS) return;
    if (tcGoiYDau.length && !tc.chon) chonTC2(tcGoiYDau[0]);
  }, [moDS]);   // eslint-disable-line

  // Cột tham chiếu: tốc độ bán mỗi ngày của từng cửa hàng trong bảng
  useEffect(() => {
    if (!moDS || !banDS) return;
    const dsCH = banDS.hang.map((h) => h.ma_ch);
    if (!dsCH.length) return;
    sb.rpc('fn_ds_toc_do_ch', {
      p_loai: tc.chon?.loai || null, p_gia_tri: tc.chon?.gia_tri || null, p_ma_ch: dsCH,
    }).then(({ data }) => {
      setTdCH(Object.fromEntries((data || []).map((x) => [x.ma_ch, x.ban_30])));
    });
  }, [moDS, tc.chon, banDS?.hang.length]);   // eslint-disable-line

  const suaODS = (colId, ma_ch, v, taoMoi) => {
    const sl = Math.max(0, parseInt(v) || 0);
    setDong((ds) => ds.map((d) => {
      if (d.id !== colId) return d;
      const co = d.ct.some((r) => r.ma_ch === ma_ch);
      if (co) return { ...d, ct: d.ct.map((r) => r.ma_ch === ma_ch ? { ...r, sl_chot: sl } : r) };
      if (!taoMoi) return d;
      return { ...d, ct: [...d.ct, {
        id: 'moi_' + colId + '_' + ma_ch, ma_ch, ty_le: 0, sl_de_xuat: 0, sl_chot: sl }] };
    }));
  };

  const muiTen = (col) => sortDS.col === col
    ? <i className="ds-sort-ic">{sortDS.dir === 'asc' ? '▲' : '▼'}</i> : null;

  // ===== THAM CHIẾU: gõ mã/ngành -> tốc độ bán mỗi ngày =====
  const timTC = (v) => {
    setTc((t) => ({ ...t, q: v, chon: null, sl: null }));
    clearTimeout(tcRef.current);
    if (v.trim().length < 1) { setTc((t) => ({ ...t, goiY: [] })); return; }
    tcRef.current = setTimeout(async () => {
      const { data } = await sb.rpc('fn_tc_goi_y', { p_q: v.trim(), p_gioi_han: 8 });
      setTc((t) => ({ ...t, goiY: data || [] }));
    }, 300);
  };
  const chonTC2 = async (g) => {
    setTc({ q: g.nhan, chon: g, goiY: [], sl: null });
    const { data } = await sb.rpc('fn_tc_toc_do', { p_loai: g.loai, p_gia_tri: g.gia_tri });
    setTc((t) => ({ ...t, sl: data || null }));
  };

  // Gợi ý ban đầu cho ô tham chiếu: các mã tham chiếu / ngành từ mã vừa chia
  const tcGoiYDau = useMemo(() => {
    const ra = [];
    dong.forEach((d) => {
      if (d.thamChieu) ra.push({ loai: 'ma', gia_tri: d.thamChieu.barcode,
        nhan: d.thamChieu.ma_tham_chieu || d.thamChieu.sku, phu: 'mã tham chiếu đã chọn' });
      else if (d.nganh3) ra.push({ loai: 'nganh', gia_tri: d.nganh3, nhan: d.nganh3, phu: 'ngành đã chọn' });
    });
    const thay = new Set(); return ra.filter((x) => {
      const k = x.loai + x.gia_tri; if (thay.has(k)) return false; thay.add(k); return true; });
  }, [dong]);

  const chChuaCo = useMemo(() => {
    const daCo = new Set((banDS?.hang || []).map((h) => h.ma_ch));
    return Object.entries(tenCH)
      .filter(([ma]) => !daCo.has(ma))
      .map(([ma_ch, ten]) => ({ ma_ch, ten, khu_vuc: kvCH[ma_ch] || '' }))
      .sort((a, b) => a.ten.localeCompare(b.ten, 'vi'));
  }, [banDS, tenCH, kvCH]);

  return (
    <div>
      <div className="cmdbar">
        <div className="cmd-title">
          <h2><IcSplit style={{ verticalAlign: -3, marginRight: 8 }} />Chia hàng mới</h2>
          <p>Thêm nhiều mã một lần — chia theo tỷ trọng bán ngành cấp 3, hoặc theo mã tham chiếu tương tự. Chỉnh tay được sau khi chia.</p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <button className="btn btn-ai" disabled={busy} onClick={chiaTatCa}>
            {busy ? `Đang chia… ${tienDo || ''}` : '✦ Chia tự động tất cả'}
          </button>
          <button className="btn btn-ai" onClick={() => setMoDS(true)} disabled={!banDS}>
            Bảng đối soát{banDS ? ` (${banDS.hang.length} CH)` : ''}
          </button>
          <button className="btn btn-ai" onClick={xuatTatCa}>
            <IcDown style={{ verticalAlign: -3 }} /> Xuất tất cả{tongTatCa > 0 ? ` (${tongTatCa} sp)` : ''}
          </button>
          {odoo && <button className="btn btn-ai od-nut" onClick={() => xuatTatCa('odoo')} title="Tạo đơn điều chuyển thẳng trên Odoo">
            <IcGuiLen style={{ verticalAlign: -3 }} /> Tạo đơn Odoo
          </button>}
          <button className="btn btn-xoahet" onClick={xoaTatCa} title="Làm trắng màn hình — xóa mọi mã và bảng chia đang làm dở">
            Xóa tất cả
          </button>
        </div>
      </div>

      {bangKhoiPhuc && (
        <div className="chm-khoiphuc">
          <b>Đã khôi phục phần chia đang làm dở</b>
          <span>lưu lúc {new Date(nhapCu.luc).toLocaleString('vi-VN')} · {nhapCu.dong.length} mã — làm tiếp bình thường, hoặc bấm <b>Xóa tất cả</b> để bắt đầu lại.</span>
          <button className="chm-kp-an" onClick={() => setBangKhoiPhuc(false)}>✕</button>
        </div>
      )}

      <div className="pv-thanh">
        <div className="pv-thanh-l">
          <span className="pv-lbl">Phạm vi chia (chung):</span>
          <button className="pv-chip-chon" onClick={() => setMoPV('chung')}>
            <IcSearch style={{ width: 14, height: 14, verticalAlign: -2, marginRight: 5 }} />
            {tenPV(phamViChung)}
          </button>
          <span className="tq-ghi">— áp cho mọi mã, trừ mã đặt riêng</span>
        </div>
        <div className="pv-thanh-r">
          <span className="pv-lbl">Tỷ trọng theo:</span>
          <button className={'pv-seg' + (nguonBan === 'TOAN_HE' ? ' on' : '')}
            onClick={() => setNguonBan('TOAN_HE')}>Toàn hệ thống</button>
          <button className={'pv-seg' + (nguonBan === 'TRONG_PHAM_VI' ? ' on' : '')}
            onClick={() => setNguonBan('TRONG_PHAM_VI')}>Trong phạm vi</button>
        </div>
      </div>

      {dong.map((d, i) => (
        <div key={d.id} className="card" style={{ marginTop: 12, padding: 14 }}>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
            <div style={{ position: 'relative', flex: '1 1 240px' }}>
              <div className="lbl">Mã hàng mới #{i + 1}{d.sp && !(Number(d.sp.kho_tong) > 0) && <span className="chm-chua-ve chm-tag" title="Kho tổng chưa có hàng mã này — vẫn chia & xuất phiếu trước được">chưa về kho · chia trước</span>}{d.laKhuon &&<span style={{ marginLeft: 6, color: 'var(--gold)', fontWeight: 700, fontSize: 11 }}>⧉ dùng khuôn — nhập mã là xong, khỏi chia</span>}</div>
              <div style={{ position: 'relative' }}>
                <IcSearch style={{ position: 'absolute', left: 11, top: 12, width: 16, height: 16, color: 'var(--ink-2)', pointerEvents: 'none' }} />
                <input className="inp" style={{ paddingLeft: 32, width: '100%' }}
                  placeholder="Barcode, SKU, mã" value={d.q} onChange={(e) => goTim(d.id, 'sp', e.target.value)} />
              </div>
              {d.goiY.length > 0 && (
                <div className="goiy-pop">
                  {d.goiY.map((g) => (
                    <div key={g.barcode} className="goiy-item" style={{ cursor: 'pointer' }} onClick={() => chonSP(d.id, g)}>
                      <AnhMini url={g.hinh_url} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="mono" style={{ fontWeight: 700, fontSize: 12.5, color: 'var(--teal-deep)' }}>{g.ma_tham_chieu || g.sku}</div>
                        <div style={{ fontSize: 11, color: 'var(--ink-2)' }}>{g.nganh_3} · {Number(g.kho_tong) > 0
                          ? <>kho {fmtN(g.kho_tong)}</>
                          : <span className="chm-chua-ve">{g.chi_dm ? 'DATA SẢN PHẨM · ' : ''}chưa về kho — chia trước</span>}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div style={{ flex: '1 1 200px' }}>
              <div className="lbl">Ngành cấp 3 (tự nhận)</div>
              <select className="inp" style={{ width: '100%' }} value={d.nganh3} onChange={(e) => capNhat(d.id, { nganh3: e.target.value })}>
                <option value="">— chọn —</option>
                {dsNganh3.map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
            <div style={{ position: 'relative', flex: '1 1 220px' }}>
              <div className="lbl">Mã tham chiếu (tùy chọn — gõ MC037 để lấy cả dòng)</div>
              <input className="inp" style={{ width: '100%' }}
                placeholder="Mã dòng hoặc mã màu tương tự…" value={d.qTC} onChange={(e) => goTim(d.id, 'tc', e.target.value)} />
              {d.goiYTC.length > 0 && (
                <div className="goiy-pop">
                  {d.goiYTC.map((g) => (
                    <div key={g.ma} className="goiy-item" style={{ cursor: 'pointer' }} onClick={() => chonTC(d.id, g)}>
                      <AnhMini url={g.hinh_url} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div className="mono" style={{ fontWeight: 700, fontSize: 12.5, color: 'var(--teal-deep)' }}>{g.ma}</div>
                        <div style={{ fontSize: 11, color: 'var(--ink-2)' }}>{g.la_dong ? `cả dòng · ${g.so_bien_the} màu` : (g.ten_sp || 'một màu')}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div style={{ flex: '0 0 90px' }}>
              <div className="lbl">Tổng SL</div>
              <input className="inp" type="number" min="1" style={{ width: '100%' }}
                value={d.tong} onChange={(e) => capNhat(d.id, { tong: e.target.value })} />
            </div>
            <div style={{ flex: '0 0 76px' }}>
              <div className="lbl" title="Mỗi cửa hàng nhận ÍT NHẤT bao nhiêu (kể cả CH không bán). Để trống = không ràng buộc">Min/CH</div>
              <input className="inp" type="number" min="0" placeholder="—" style={{ width: '100%' }}
                value={d.chiaMin} onChange={(e) => capNhat(d.id, { chiaMin: e.target.value })} />
            </div>
            <div style={{ flex: '0 0 76px' }}>
              <div className="lbl" title="Mỗi cửa hàng nhận TỐI ĐA bao nhiêu. Để trống = không giới hạn">Max/CH</div>
              <input className="inp" type="number" min="0" placeholder="—" style={{ width: '100%' }}
                value={d.chiaMax} onChange={(e) => capNhat(d.id, { chiaMax: e.target.value })} />
            </div>
            <div style={{ display: 'flex', gap: 6 }}>
              {!d.ct && <button className="btn btn-primary" disabled={busy} onClick={() => chiaDong(d)}>Chia</button>}
              {d.ct && <button className="btn-mini btn-teal" onClick={() => copyNhom(d)} title="Copy toàn bộ cấu hình, chỉ nhập mã hàng mới">＋ Mã mới (giữ cấu hình)</button>}
              {d.ct && <button className="btn-mini btn-gold" onClick={() => copyKhuon(d)} title="Nhân bản NGUYÊN bảng chia (giữ số lượng), không chia lại — chỉ nhập mã">⧉ Nhân bản khuôn</button>}
              {dong.length > 1 && <button className="btn-mini btn-danger" onClick={() => setDong((ds) => ds.filter((x) => x.id !== d.id))}>－</button>}
            </div>
          </div>

          {d.thamChieu && (
            <div style={{ marginTop: 8, fontSize: 12, color: 'var(--teal-deep)' }}>
              Chia theo tỷ trọng bán của <b className="mono">{d.thamChieu.ma_tham_chieu}</b>{d.thamChieu.la_dong ? ' (cả dòng, mọi màu)' : ''} (60 ngày)
            </div>
          )}

          <div className="pv-rieng">
            <span className="tq-ghi">Phạm vi:</span>
            {d.phamVi
              ? <button className="pv-chip-chon nho" onClick={() => setMoPV(d.id)}>{tenPV(d.phamVi)}</button>
              : <button className="pv-chip-chung" onClick={() => setMoPV(d.id)}>
                  Theo chung ({tenPV(phamViChung)})</button>}
            {d.phamVi && (
              <button className="pv-bo" title="Bỏ phạm vi riêng, dùng chung"
                onClick={() => capNhat(d.id, { phamVi: null })}>✕ riêng</button>
            )}
          </div>

          {d.ct && (
            <div style={{ marginTop: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
                {(() => { const tong = d.ct.reduce((s, r) => s + (r.sl_chot || 0), 0);
                  const nhap = parseInt(d.tong) || 0; const giu = nhap - tong;
                  return <b style={{ fontSize: 13 }}>Kết quả: {d.ct.length} cửa hàng · {tong} sp
                    {giu > 0 && <span style={{ color: 'var(--gold)', fontWeight: 600 }}> · giữ {giu} (Toàn hệ thống chia theo tỷ trọng)</span>}</b>; })()}
                <button className="btn-mini" onClick={() => capNhat(d.id, { moRong: !d.moRong })}>{d.moRong ? 'Thu gọn' : 'Mở rộng'}</button>
                <button className="btn-mini" onClick={() => capNhat(d.id, { ct: null, batchId: null })}>Chia lại</button>
              </div>
              {d.moRong && (
                <div className="tbl-wrap" style={{ maxHeight: '40vh' }}>
                  <table className="tbl">
                    <thead><tr><th className="ct-stt">#</th>
                      <th className="sortable" onClick={() => dsCt('cuahang')}>Cửa hàng{icCt('cuahang')}</th>
                      <th className="ct-giua sortable" style={{ width: 150 }} onClick={() => dsCt('khuvuc')}>Khu vực{icCt('khuvuc')}</th>
                      <th className="ct-giua sortable" style={{ width: 82 }} onClick={() => dsCt('ton_dang_co')} title="Tồn thực + hàng kho đã xuất đang đi đường + đơn đã tạo mà kho chưa xuất (tính đúng từng đơn: kho xuất đơn nào thì phần chờ của đơn đó chuyển sang đang về theo số kho xuất thật).">Đã có{icCt('ton_dang_co')}</th>
                      <th className="ct-giua sortable" style={{ width: 72 }} onClick={() => dsCt('ty_le')}>Tỷ lệ{icCt('ty_le')}</th>
                      <th className="ct-giua sortable" style={{ width: 80 }} onClick={() => dsCt('sl_de_xuat')}>Đề xuất{icCt('sl_de_xuat')}</th>
                      <th className="ct-giua sortable" style={{ width: 90 }} onClick={() => dsCt('sl_chot')}>Chốt{icCt('sl_chot')}</th>
                      <th style={{ width: 34 }}></th></tr></thead>
                    <tbody>
                      {sapCt(d.ct).map((r, i3) => (
                        <tr key={r.id}>
                          <td className="ct-stt">{i3 + 1}</td>
                          <td><b>{tenCH[r.ma_ch] || r.ma_ch}</b> <span style={{ color: 'var(--ink-2)', fontSize: 11 }}>{r.ma_ch}</span></td>
                          <td className="ct-giua">{kvCH[r.ma_ch] || '—'}</td>
                          <td className="ct-giua">{r.ton_dang_co > 0
                            ? <span className="ct-dacoz">
                                {r.ton_duong > 0 || r.ton_cho > 0
                                  ? <span title={`${r.ton_thuc} tồn thực`
                                      + (r.ton_duong > 0 ? ` + ${r.ton_duong} kho đã xuất đang về` : '')
                                      + (r.ton_cho > 0 ? ` + ${r.ton_cho} chờ kho xuất (${r.ton_cho_phieu.join(', ')})` : '')
                                      + (r.ton_cho_lau.length ? `\n⚠ Chờ xuất quá ${r.ton_cho_han} ngày: ${r.ton_cho_lau.join(', ')}` : '')
                                      + ` = ${r.ton_dang_co}`} style={{ whiteSpace: 'nowrap' }}>
                                      {r.ton_thuc}
                                      {r.ton_duong > 0 && <small className="ct-duong" style={{ margin: '0 3px' }}>+ {r.ton_duong}</small>}
                                      {r.ton_cho > 0 && <small className={'ct-choxuat' + (r.ton_cho_lau.length ? ' lau' : '')} style={{ margin: '0 3px' }}>+ {r.ton_cho}{r.ton_cho_lau.length ? ' ⚠' : ''}</small>}
                                      = <b className="ct-dacos">{r.ton_dang_co}</b>
                                    </span>
                                  : <b className="ct-dacos">{r.ton_dang_co}</b>}
                              </span>
                            : <span className="ct-khong">·</span>}</td>
                          <td className="ct-giua">{Math.round((r.ty_le || 0) * 100)}%</td>
                          <td className="ct-giua">{r.sl_de_xuat}</td>
                          <td className="ct-giua"><input className="qty-input ct-inp" type="number" min="0" value={r.sl_chot}
                            onChange={(e) => suaChot(d.id, r.id, e.target.value)} /></td>
                          <td className="ct-giua"><button className="btn-mini" title="Bỏ cửa hàng này"
                            onClick={() => capNhat(d.id, { ct: d.ct.filter((x) => x.id !== r.id) })}>✕</button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div className="ct-them">
                    <span className="tq-ghi">Thêm cửa hàng chưa có:</span>
                    <div className="ct-them-sel">
                      <Sel value="" timKiem placeholder="Tìm cửa hàng…"
                        options={Object.entries(tenCH)
                          .filter(([ma]) => !d.ct.some((r) => r.ma_ch === ma))
                          .sort((a, b) => a[1].localeCompare(b[1], 'vi'))
                          .map(([ma, ten]) => ({ value: ma, label: `${ten} · ${kvCH[ma] || ''}` }))}
                        onChange={(v) => v && capNhat(d.id, { ct: [...d.ct, {
                          id: 'moi_' + d.id + '_' + v, ma_ch: v, ty_le: 0, sl_de_xuat: 0, sl_chot: 0 }] })} />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      ))}

      <button className="btn" style={{ marginTop: 12 }} onClick={() => setDong((ds) => [...ds, dongMoi()])}>
        ＋ Thêm mã hàng mới
      </button>

      {moDS && banDS && (
        <div onClick={() => setMoDS(false)} style={{
          position: 'fixed', top: 0, right: 0, bottom: 0, left: 0, zIndex: 3000,
          background: 'rgba(20,18,14,.55)', display: 'flex', alignItems: 'center',
          justifyContent: 'center', padding: 24 }}>
          <div onClick={(e) => e.stopPropagation()} style={{
            background: '#fff', borderRadius: 16, width: 'min(1280px, 97vw)', maxHeight: '90vh',
            display: 'flex', flexDirection: 'column', overflow: 'hidden',
            boxShadow: '0 20px 60px rgba(20,33,58,.3)' }}>
            <div className="lp-dau">
              <div><b>Bảng đối soát chia hàng mới</b>
                <div className="lp-phu">{banDS.hang.length} cửa hàng · {banDS.ma.length} mã · {banDS.tongCuoi} sp — sửa số ngay trong bảng, bấm tiêu đề để sắp xếp</div></div>
              <button className="lp-dong" onClick={() => setMoDS(false)}>✕</button>
            </div>
            <div className="ds-tc">
              <span className="ds-tc-lbl">Cột Bán/tháng tính theo:</span>
              <div className="ds-tc-o">
                <input className="inp ds-tc-in" placeholder="Gõ mã sản phẩm hoặc ngành hàng…"
                  value={tc.q} onChange={(e) => timTC(e.target.value)} />
                {tc.goiY.length > 0 && (
                  <div className="goiy-pop ds-tc-pop">
                    {tc.goiY.map((g, i2) => (
                      <div key={i2} className="goiy-item" style={{ cursor: 'pointer' }} onClick={() => chonTC2(g)}>
                        <span className={'ds-tc-loai ' + g.loai}>{g.loai === 'ma' ? 'MÃ' : 'NGÀNH'}</span>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div className="mono" style={{ fontWeight: 700, fontSize: 12.5, color: 'var(--teal-deep)' }}>{g.nhan}</div>
                          <div style={{ fontSize: 11, color: 'var(--ink-2)' }}>{g.phu}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              {tc.chon && tc.sl && (
                <div className="ds-tc-kq">
                  <b>{fmtN(tc.sl.ban_30)}</b><span>sp/tháng</span>
                  <i>· {tc.sl.moi_ngay}/ngày · {tc.sl.so_ch} cửa hàng</i>
                </div>
              )}
              <div className="ds-tc-nhanh">
                <button className={'ds-tc-chip' + (!tc.chon ? ' on' : '')}
                  onClick={() => setTc({ q: '', chon: null, goiY: [], sl: null })}>Tất cả hàng</button>
                {tcGoiYDau.map((g, i2) => (
                  <button key={i2} className={'ds-tc-chip' + (tc.chon?.gia_tri === g.gia_tri ? ' on' : '')}
                    onClick={() => chonTC2(g)}>{g.nhan}</button>
                ))}
              </div>
            </div>
            <div className="lp-cuon">
              <table className="tbl ds-pivot">
                <thead>
                  <tr>
                    <th className="ds-stt">#</th>
                    <th className="ds-ch ds-sort" onClick={() => sortCot('ten')}>
                      Cửa hàng{muiTen('ten')}</th>
                    <th className="ds-kv ds-sort" onClick={() => sortCot('kv')}>
                      Khu vực{muiTen('kv')}</th>
                    <th className="ds-tc-col ds-sort" onClick={() => sortCot('tc')}
                      title={tc.chon ? `Số bán ${tc.chon.nhan} trong 30 ngày tại từng cửa hàng`
                                     : 'Số bán 30 ngày tại từng cửa hàng'}>
                      Bán/tháng{muiTen('tc')}
                      {tc.chon && <span className="ds-tc-col-phu">{tc.chon.nhan}</span>}</th>
                    {banDS.ma.map((m) => (
                      <th key={m.id} className={'ds-ma ds-sort ' + m.ng.toLowerCase()}
                        title={`${m.sp.nganh_1 || ''} — xuất từ kho ${khoNguon(m.sp) || '?'}`} onClick={() => sortCot(m.id)}>
                        <span className="ds-ma-nhan">{m.nhan}{muiTen(m.id)}</span>
                      </th>
                    ))}
                    <th className="ds-tong ds-sort" onClick={() => sortCot('tong')}>
                      Tổng{muiTen('tong')}</th>
                  </tr>
                </thead>
                <tbody>
                  {banDS.hang.map((h, i2) => (
                    <tr key={h.ma_ch}>
                      <td className="ds-stt">{i2 + 1}</td>
                      <td className="ds-ch"><b>{h.ten}</b><span className="ds-ch-ma">{h.ma_ch}</span></td>
                      <td className="ds-kv">{h.khu_vuc || '—'}</td>
                      <td className="ds-tc-col">{tdCH[h.ma_ch] != null
                        ? <b>{fmtN(tdCH[h.ma_ch])}</b> : <span className="ds-khong">·</span>}</td>
                      {banDS.ma.map((m) => (
                        <td key={m.id} className="ds-o">
                          {h.o[m.id] != null ? (
                            <input className="ds-in" type="number" min="0" value={h.o[m.id]}
                              onChange={(e) => suaODS(m.id, h.ma_ch, e.target.value)} />
                          ) : (
                            <button className="ds-them-o" title="Thêm mã này cho cửa hàng"
                              onClick={() => suaODS(m.id, h.ma_ch, 0, true)}>+</button>
                          )}
                        </td>
                      ))}
                      <td className="ds-tong"><b>{h.tong}</b></td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td className="ds-stt" />
                    <td className="ds-ch">Tổng</td>
                    <td className="ds-kv" />
                    <td className="ds-tc-col" />
                    {banDS.cotTong.map((c) => (
                      <td key={c.id} className="ds-tong-cot">{c.tong}</td>
                    ))}
                    <td className="ds-tong-cuoi">{banDS.tongCuoi}</td>
                  </tr>
                </tfoot>
              </table>

              <div className="ds-them">
                <span className="ds-them-lbl">Thêm cửa hàng chưa có trong bảng:</span>
                <div className="ds-them-sel">
                  <Sel value="" timKiem placeholder="Tìm cửa hàng…"
                    options={chChuaCo.map((c) => ({ value: c.ma_ch, label: `${c.ten} · ${c.khu_vuc || ''}` }))}
                    onChange={(v) => {
                      const c = chChuaCo.find((x) => x.ma_ch === v);
                      if (c) setThemCH((ds) => [...ds, c]);
                    }} />
                </div>
                <span className="tq-ghi">còn {chChuaCo.length} nơi chưa có trong bảng</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {moPV != null && (
        <PhamViModal
          pv={moPV === 'chung' ? phamViChung : (dong.find((d) => d.id === moPV)?.phamVi || null)}
          dsKhuVuc={dsKhuVuc} dsNhom={dsNhom} tenCH={tenCH} kvCH={kvCH} laChung={moPV === 'chung'}
          onClose={() => setMoPV(null)}
          onLuu={(pv, apTatCa) => {
            if (apTatCa) {
              // Áp cho MỌI mã: đặt chung + xóa phạm vi riêng của từng mã
              setPhamViChung(pv);
              setDong((ds) => ds.map((d) => ({ ...d, phamVi: null })));
            } else if (moPV === 'chung') setPhamViChung(pv);
            else capNhat(moPV, { phamVi: pv });
            setMoPV(null);
          }}
        />
      )}
    </div>
  );
}

function PhamViModal({ pv, dsKhuVuc, dsNhom, tenCH, kvCH, laChung, onClose, onLuu }) {
  // Mô hình GIỎ: gio = tập ma_ch đang chọn (Set). Nhặt vào từ nhiều nguồn, bỏ ra tự do.
  const [gio, setGio] = useState(() => new Set(pv?.ds || []));
  const [nguon, setNguon] = useState('TAT_CA');   // tab NHẶT: TAT_CA|KHU_VUC|NHOM|NGAY|TIM
  const [tim, setTim] = useState('');
  const [sapXep, setSapXep] = useState('kv');
  const [metaCH, setMetaCH] = useState({});   // ma_ch -> {ten,khu_vuc,nhom_ch,lich_gan,so_ngay_toi_lich}
  const [goiY, setGoiY] = useState([]);       // kết quả nguồn đang xem (để nhặt)
  const [lichMap, setLichMap] = useState({});   // ma_ch -> ngày đề nghị gần nhất (YYYY-MM-DD) từ fn_lich_matran
  const [allCH, setAllCH] = useState(null);     // toàn bộ CH, tải MỘT lần, mọi tab lọc tại chỗ (hết giật)
  // NEW - 3.217.0: chọn nhanh theo chiến dịch Sale cửa hàng — cửa hàng sale (đã triển khai) / chưa sale / trong danh sách nhưng chưa triển khai
  const { user } = useApp();
  const [saleDs, setSaleDs] = useState(null);   // [{ ma, bat_dau }] danh sách cửa hàng của chiến dịch Sale cửa hàng
  const [pillSale, setPillSale] = useState('');
  const timRef2 = useRef(null);

  // Nếu phạm vi cũ là nhóm/khu vực chưa "giải" ra ds -> giải một lần lúc mở
  useEffect(() => {
    if (pv && !pv.ds && pv.loai && pv.loai !== 'TAT_CA') {
      const gt = pv.loai === 'DANH_SACH' ? '' : (pv.giaTri ?? '');
      sb.rpc('fn_ds_cua_hang', { p_loai: pv.loai, p_gia_tri: String(gt) }).then(({ data }) => {
        const ds = (data || []).map((c) => c.ma_ch);
        setGio(new Set(ds));
        napMeta(data || []);
      });
    }
  }, []);   // eslint-disable-line

  // Mở modal -> tải TOÀN BỘ cửa hàng MỘT lần; mọi tab lọc từ đây (không gọi lại API -> hết giật)
  useEffect(() => {
    sb.rpc('fn_ds_cua_hang', { p_loai: 'TAT_CA', p_gia_tri: '' }).then(({ data }) => {
      setAllCH(data || []); napMeta(data || []); setGoiY(data || []);
    });
  }, []);   // eslint-disable-line

  // NEW - 3.217.0: danh sách cửa hàng của chiến dịch Sale cửa hàng (để chọn nhanh cửa hàng sale / chưa sale)
  useEffect(() => {
    if (!user?.token) return;
    sb.rpc('fn_sale_ch_khung', { p_token: user.token }).then(({ data }) => {
      setSaleDs((data?.ds_ch || []).map((c) => ({ ma: c.ma, bat_dau: c.bat_dau || null })));
    });
  }, [user?.token]);
  const homNayVN = new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Ho_Chi_Minh' });
  const nhomSale = useMemo(() => {
    const da = new Set((saleDs || []).filter((c) => c.bat_dau && c.bat_dau <= homNayVN).map((c) => c.ma));
    const chua = new Set((saleDs || []).filter((c) => !c.bat_dau || c.bat_dau > homNayVN).map((c) => c.ma));
    const tat = allCH || [];
    return { sale: tat.filter((c) => da.has(c.ma_ch)), chuaSale: tat.filter((c) => !da.has(c.ma_ch)), chuaTk: tat.filter((c) => chua.has(c.ma_ch)) };
  }, [saleDs, allCH, homNayVN]);

  // Nạp LỊCH ĐỀ NGHỊ thật từ fn_lich_matran (nguồn màn Lịch dùng), 45 ngày tới.
  // Lấy ngày đề nghị GẦN NHẤT ≥ hôm nay cho mỗi cửa hàng.
  useEffect(() => {
    const homNay = new Date().toISOString().slice(0, 10);
    const den = new Date(); den.setDate(den.getDate() + 45);
    sb.rpc('fn_lich_matran', { p_tu: homNay, p_den: den.toISOString().slice(0, 10) })
      .then(({ data }) => {
        const m = {};
        (data || []).forEach((r) => {
          const ngay = (r.ngay_lich || []).filter((n) => n >= homNay).sort();
          if (ngay.length) m[r.ma_ch] = ngay[0];
        });
        setLichMap(m);
      });
  }, []);   // eslint-disable-line

  const homNayISO = new Date().toISOString().slice(0, 10);
  const soNgayToi = (ngay) => {
    if (!ngay) return null;
    return Math.round((new Date(ngay) - new Date(homNayISO)) / 86400000);
  };
  // gắn lịch đề nghị (lichMap) vào từng dòng CH
  const napMeta = (rows) => setMetaCH((m) => {
    const n = { ...m };
    rows.forEach((r) => {
      const lg = lichMap[r.ma_ch] || null;
      n[r.ma_ch] = { ...r, lich_gan: lg, so_ngay_toi_lich: soNgayToi(lg) };
    });
    return n;
  });

  // Nạp gợi ý theo nguồn — LỌC TẠI CHỖ từ allCH (đã tải sẵn), không gọi API -> không giật
  const napNguon = (loai, gt) => {
    const nguonData = allCH || [];
    let data = [];
    if (loai === 'TAT_CA') data = nguonData;
    else if (loai === 'KHU_VUC') data = nguonData.filter((c) => c.khu_vuc === gt);
    else if (loai === 'NHOM') data = nguonData.filter((c) => String(c.nhom_ch) === String(gt));
    else if (loai === 'NGAY') {
      const homNay = new Date().toISOString().slice(0, 10);
      const den = new Date(); den.setDate(den.getDate() + (gt || 0));
      const denS = den.toISOString().slice(0, 10);
      data = nguonData.filter((c) => { const lg = lichMap[c.ma_ch]; return lg && lg >= homNay && lg <= denS; });
    } else if (loai === 'SALE') {   // NEW - 3.217.0
      data = gt === 'sale' ? nhomSale.sale : gt === 'chua' ? nhomSale.chuaSale : gt === 'chua_tk' ? nhomSale.chuaTk : [];
    } else if (loai === 'TIM') {
      if (!gt || gt.trim().length < 1) { setGoiY([]); return; }
      const q = gt.toLowerCase();
      data = nguonData.filter((c) =>
        (c.ten || '').toLowerCase().includes(q) || (c.khu_vuc || '').toLowerCase().includes(q) || c.ma_ch.toLowerCase().includes(q));
    }
    setGoiY(data);
  };

  const nhatNhom = () => { goiY.forEach((c) => gio.add(c.ma_ch)); setGio(new Set(gio)); };
  const chiNhom = () => setGio(new Set(goiY.map((c) => c.ma_ch)));   // NEW - 3.217.0: giỏ = đúng nhóm đang xem (bỏ hết cửa hàng khác)
  const boNhom = () => { goiY.forEach((c) => gio.delete(c.ma_ch)); setGio(new Set(gio)); };
  const nhat1 = (ma) => { gio.add(ma); setGio(new Set(gio)); };
  const bo1 = (ma) => { gio.delete(ma); setGio(new Set(gio)); };

  // Khi lichMap về (sau khi meta đã nạp) -> vá lịch vào mọi dòng meta
  useEffect(() => {
    if (!Object.keys(lichMap).length) return;
    setMetaCH((m) => {
      const n = {};
      Object.entries(m).forEach(([ma, r]) => {
        const lg = lichMap[ma] || null;
        n[ma] = { ...r, lich_gan: lg, so_ngay_toi_lich: soNgayToi(lg) };
      });
      return n;
    });
  }, [lichMap]);   // eslint-disable-line

  // Danh sách trong GIỎ để hiển thị (kèm meta + lọc tìm + sắp xếp)
  const trongGio = useMemo(() => {
    let r = [...gio].map((ma) => {
      const base = metaCH[ma] || { ma_ch: ma, ten: tenCH[ma] || ma, khu_vuc: kvCH[ma] || '' };
      const lg = lichMap[ma] || base.lich_gan || null;
      return { ...base, lich_gan: lg, so_ngay_toi_lich: soNgayToi(lg) };
    });
    if (tim.trim() && nguon !== 'TIM') {
      const q = tim.toLowerCase();
      r = r.filter((x) => (x.ten || '').toLowerCase().includes(q) || (x.khu_vuc || '').toLowerCase().includes(q) || x.ma_ch.toLowerCase().includes(q));
    }
    return r.sort((a, b) => sapXep === 'lich'
      ? ((a.so_ngay_toi_lich ?? 9999) - (b.so_ngay_toi_lich ?? 9999))
      : (a.khu_vuc || '').localeCompare(b.khu_vuc || '', 'vi'));
  }, [gio, metaCH, tim, sapXep, nguon, tenCH, kvCH, lichMap]);

  const fmtLich = (r) => {
    if (r.lich_gan == null) return <span className="tq-ghi">chưa có</span>;
    const n = r.so_ngay_toi_lich;
    const nhan = n === 0 ? 'hôm nay' : n === 1 ? 'ngày mai' : `${n} ngày nữa`;
    const dm = r.lich_gan.slice(8, 10) + '/' + r.lich_gan.slice(5, 7);
    return <span className={'pv-lich' + (n <= 1 ? ' gan' : n <= 7 ? ' vua' : '')}>
      <b>{dm}</b> · {nhan}</span>;
  };

  // Bao nhiêu CH trong nhóm gợi ý đã nằm trong giỏ
  const daNhat = goiY.filter((c) => gio.has(c.ma_ch)).length;

  const chot = (apTatCa) => {
    const ds = [...gio];
    const pvOut = ds.length ? { loai: 'DANH_SACH', giaTri: null, ds } : { loai: 'TAT_CA', giaTri: null, ds: null };
    onLuu(pvOut, apTatCa);
  };

  return (
    <div onClick={onClose} style={{ position: 'fixed', inset: 0, zIndex: 3200,
      background: 'rgba(20,18,14,.55)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: '#fff', borderRadius: 16,
        width: 'min(900px, 97vw)', height: '86vh', display: 'flex', flexDirection: 'column', overflow: 'hidden',
        boxShadow: '0 20px 60px rgba(20,33,58,.3)' }}>
        <div className="lp-dau">
          <div><b>Chọn cửa hàng để chia</b>
            <div className="lp-phu">Nhặt nhanh theo nhóm/khu vực/ngày rồi thêm-bớt tùy ý · đang chọn <b>{gio.size}</b> cửa hàng</div></div>
          <button className="lp-dong" onClick={onClose}>✕</button>
        </div>

        <div className="pv2">
          {/* CỘT TRÁI: nguồn để nhặt */}
          <div className="pv2-trai">
            <div className="pv2-tab">
              {[['TAT_CA', 'Tất cả CH'], ['KHU_VUC', 'Khu vực'], ['NHOM', 'Nhóm'], ['SALE', 'Sale cửa hàng'],
                ['NGAY', 'Ngày đề nghị'], ['TIM', 'Tìm cửa hàng']].map(([k, t]) => (
                <button key={k} className={'pv2-tab-nut' + (nguon === k ? ' on' : '')}
                  onClick={() => { setNguon(k);
                    if (k === 'TAT_CA') napNguon('TAT_CA', '');
                    else if (k === 'NGAY') napNguon('NGAY', 0);
                    else { setGoiY([]); setPillSale(''); } }}>{t}</button>
              ))}
            </div>

            <div className="pv2-nguon">
              {nguon === 'TAT_CA' && (
                <div className="tq-ghi" style={{ padding: '2px' }}>Toàn bộ cửa hàng — bấm "+ Thêm tất cả" bên dưới để chọn hết.</div>
              )}
              {nguon === 'KHU_VUC' && (
                <div className="pv-pills">
                  {dsKhuVuc.map((kv) => (
                    <button key={kv} className="pv-pill" onClick={() => napNguon('KHU_VUC', kv)}>{kv}</button>
                  ))}
                </div>
              )}
              {nguon === 'NHOM' && (
                <div className="pv-pills">
                  {dsNhom.map((n) => (
                    <button key={n} className="pv-pill" onClick={() => napNguon('NHOM', n)}>Nhóm {n}</button>
                  ))}
                </div>
              )}
              {nguon === 'SALE' && (
                <div className="pv-pills">
                  {!saleDs ? <span className="tq-ghi">Đang tải danh sách cửa hàng sale…</span>
                    : [['sale', 'Cửa hàng sale', nhomSale.sale.length, 'Cửa hàng trong chiến dịch Sale cửa hàng đã đến ngày triển khai'],
                      ['chua', 'Cửa hàng chưa sale', nhomSale.chuaSale.length, 'Tất cả cửa hàng còn lại — gồm cả cửa hàng có trong danh sách sale nhưng chưa triển khai'],
                      ['chua_tk', 'Trong danh sách sale, chưa triển khai', nhomSale.chuaTk.length, 'Có trong danh sách Sale cửa hàng nhưng chưa có ngày triển khai (hoặc ngày triển khai còn ở phía trước)']]
                      .map(([k, t, n, ti]) => (
                        <button key={k} className={'pv-pill' + (pillSale === k ? ' on' : '')} title={ti}
                          onClick={() => { setPillSale(k); napNguon('SALE', k); }}>{t} <i>{n}</i></button>))}
                </div>
              )}
              {nguon === 'NGAY' && (
                <div className="pv-pills">
                  {[['Đề nghị hôm nay', 0], ['Đến ngày mai', 1], ['7 ngày tới', 7], ['30 ngày tới', 30]].map(([t, n]) => (
                    <button key={n} className="pv-pill" onClick={() => napNguon('NGAY', n)}>{t}</button>
                  ))}
                </div>
              )}
              {nguon === 'TIM' && (
                <input className="inp" style={{ width: '100%', height: 38 }} autoFocus
                  placeholder="Gõ tên cửa hàng hoặc khu vực (vd: Hà Nội)…"
                  onChange={(e) => { clearTimeout(timRef2.current); const v = e.target.value;
                    timRef2.current = setTimeout(() => napNguon('TIM', v), 300); }} />
              )}
            </div>

            {/* Kết quả nguồn -> nhặt */}
            <div className="pv2-ketqua">
              {!allCH ? <div className="tq-ghi" style={{ padding: 16, textAlign: 'center' }}>Đang tải…</div>
                : goiY.length === 0 ? <div className="tq-ghi" style={{ padding: 16, textAlign: 'center' }}>
                    {nguon === 'TIM' ? 'Gõ để tìm cửa hàng' : nguon === 'SALE' && pillSale ? 'Không có cửa hàng nào trong nhóm này' : nguon === 'NGAY' ? 'Không có cửa hàng đề nghị trong khoảng này' : 'Chọn một mục bên trên để xem cửa hàng'}</div>
                : (<>
                  <div className="pv2-nhom-bar">
                    <span>{goiY.length} cửa hàng · đã chọn {daNhat}</span>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button className="pv-seg on" onClick={nhatNhom}>+ Thêm tất cả</button>
                      <button className="pv-seg" onClick={chiNhom} title="Bỏ hết cửa hàng đang chọn, chỉ giữ đúng các cửa hàng trong danh sách này">Chỉ chọn nhóm này</button>
                      {daNhat > 0 && <button className="pv-seg" onClick={boNhom}>− Bỏ tất cả</button>}
                    </div>
                  </div>
                  {goiY.map((c) => {
                    const co = gio.has(c.ma_ch);
                    return (
                      <div key={c.ma_ch} className="pv2-gy">
                        <div className="pv2-gy-tt">
                          <div className="pv-o-ten">{c.ten}</div>
                          <div className="pv-o-meta"><span className="mono">{c.ma_ch}</span> · {c.khu_vuc || '—'} · {fmtLich(c)}</div>
                        </div>
                        <button className={'pv2-nhat' + (co ? ' co' : '')}
                          onClick={() => co ? bo1(c.ma_ch) : nhat1(c.ma_ch)}>{co ? '✓ Đã chọn' : '+ Thêm'}</button>
                      </div>
                    );
                  })}
                </>)}
            </div>
          </div>

          {/* CỘT PHẢI: giỏ đang chọn */}
          <div className="pv2-phai">
            <div className="pv2-gio-dau">
              <b>Đang chọn: {gio.size}</b>
              {gio.size > 0 && <button className="pv-bo" onClick={() => setGio(new Set())}>Xóa hết</button>}
            </div>
            <div className="pv2-gio-loc">
              <input className="inp" style={{ height: 32, flex: 1 }} placeholder="Lọc trong giỏ…"
                value={tim} onChange={(e) => setTim(e.target.value)} />
            </div>
            {/* Thanh tiêu đề bảng giỏ — bấm để sort, ô thoáng */}
            <div className="pv2-th">
              <button className={'pv2-th-ten' + (sapXep === 'kv' ? ' on' : '')} onClick={() => setSapXep('kv')}>
                Cửa hàng {sapXep === 'kv' && <i>▾</i>}</button>
              <button className={'pv2-th-lich' + (sapXep === 'lich' ? ' on' : '')} onClick={() => setSapXep('lich')}>
                Lịch gần nhất {sapXep === 'lich' && <i>▾</i>}</button>
              <span className="pv2-th-x" />
            </div>
            <div className="pv2-gio-ds">
              {trongGio.length === 0
                ? <div className="tq-ghi" style={{ padding: 20, textAlign: 'center' }}>Chưa chọn cửa hàng nào.<br/>Nhặt từ cột bên trái.</div>
                : trongGio.map((r) => (
                  <div key={r.ma_ch} className="pv2-hang">
                    <div className="pv2-hang-ten">
                      <div className="pv-o-ten">{r.ten}</div>
                      <div className="pv-o-meta"><span className="mono">{r.ma_ch}</span> · {r.khu_vuc || '—'}</div>
                    </div>
                    <div className="pv2-hang-lich">{fmtLich(r)}</div>
                    <button className="pv-o-bo" title="Bỏ khỏi giỏ" onClick={() => bo1(r.ma_ch)}>✕</button>
                  </div>
                ))}
            </div>
          </div>
        </div>

        <div className="pv-chan">
          <span className="tq-ghi" style={{ marginRight: 'auto' }}>
            {gio.size === 0 ? 'Chưa chọn — sẽ chia cho TẤT CẢ cửa hàng' : `Chia cho ${gio.size} cửa hàng đã chọn`}</span>
          <button className="btn pv-huy" onClick={onClose}>Hủy</button>
          {!laChung && (
            <button className="btn pv-vien" onClick={() => chot(true)}
              title="Đặt phạm vi này làm chung cho mọi mã">Áp cho tất cả mã</button>
          )}
          <button className="btn btn-ai" onClick={() => chot(false)}>
            {laChung ? 'Dùng cho tất cả mã' : 'Dùng cho mã này'}</button>
        </div>
      </div>
    </div>
  );
}
