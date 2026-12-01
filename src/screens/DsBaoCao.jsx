// ============================================================================
// NEW - 3.173.0: ĐỘI SALE › BÁO CÁO — tổng kết hàng đội sale theo NGÀY / THÁNG / KHOẢNG NGÀY
//   Số liệu: chiahang.fn_ds_bao_cao (SQL 312, chỉ đọc) — bán (ban_hang_doi_sale), xuất cho đội (dieu_chuyen_kho), tồn hiện tại (ton_kho)
//   · Mọi con số đều kèm TRUNG BÌNH / NGÀY; so với kỳ trước tính theo TB/ngày (kỳ dài ngắn khác nhau vẫn so đúng)
//   · Mẫu = mã GỘP SIZE (NS008ATG-XM156-M + -L + -XL -> NS008ATG-XM156), bấm xem cơ cấu size
//   · Ngành mặc định "Nón" (mũ bảo hiểm + nón vải) — túi giấy / bao là phụ kiện đi kèm, chọn "Phụ kiện" để xem riêng
//   · Thẻ: Tổng quan (biểu đồ ngày / giờ, điểm nhấn tự rút ra, top mẫu, size, giờ bán) · Bán chạy · Bán chậm · Xuất cho đội · Xếp hạng đội
//   · Lọc 1 đội: số tổng / theo ngày / theo mẫu là của đội đó; bảng Xếp hạng đội luôn đủ mọi đội (bấm 1 đội để lọc)
//   · Xuất Excel 6 trang theo đúng kỳ + ngành + đội đang xem
// ============================================================================
import { useEffect, useMemo, useRef, useState } from 'react';
import { sb } from '../lib/supabase.js';
import { useApp } from '../App.jsx';
import { Sel, DateBox, isoVN } from '../lib/ui.jsx';
import { IcRefresh, IcDown, IcSearch, IcAlert, IcClock, IcTrophy, IcTruck, IcSpark, IcPulse, IcBox } from '../lib/icons.jsx';
import { fmt, tien, pct, pctTxt, ngayVN, tyLe, soNgayKy, tbN, tbTien } from '../lib/bao-cao/hangSo.js';
import { Lech, useSap, useHienDan, Khung, Dong, AnhSp } from '../lib/bao-cao/thanhPhan.jsx';
import { thuTuSize } from './DsBoLoc.jsx';

/* ================= tiện ích ================= */
const pad = (n) => String(n).padStart(2, '0');
const congNgay = (s, n) => { const d = new Date(s + 'T00:00:00'); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const soNgayThang = (y, m) => new Date(y, m, 0).getDate();   // m: 1–12
const congThang = (ym, n) => { const [y, m] = ym.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
const ddmm = (s) => (s ? String(s).slice(8, 10) + '/' + String(s).slice(5, 7) : '—');
const tenDoi = (t, ma) => (t || ma || '').replace(/^Đội SALE\s*/i, 'Đội ');
const THANG_DAU = '2026-08';   // số bán đội sale có từ 06/08/2026
const TOI_DA = 93;             // máy chủ nhận tối đa 93 ngày / lần

const NGANH = [
  ['non', 'Nón (MBH + nón vải)', (x) => x !== 'Phụ kiện'],
  ['mbh', 'Mũ bảo hiểm', (x) => x === 'Mũ bảo hiểm'],
  ['nv', 'Nón vải', (x) => x === 'Nón vải'],
  ['pk', 'Phụ kiện (túi, bao, lưỡi…)', (x) => x === 'Phụ kiện'],
  ['tat', 'Mọi ngành', () => true],
];
const locNganh = (k) => (NGANH.find((x) => x[0] === k) || NGANH[0])[2];
const tenNganh = (k) => ({ non: 'Nón', mbh: 'Mũ bảo hiểm', nv: 'Nón vải', pk: 'Phụ kiện', tat: 'Mọi ngành' }[k] || 'Nón');
// số trong ngày / trong đội theo ngành (máy chủ tách sẵn mbh / nv / pk)
const slNganh = (r, k) => (k === 'non' ? (r.sl || 0) - (r.pk || 0) : k === 'mbh' ? r.mbh || 0 : k === 'nv' ? r.nv || 0 : k === 'pk' ? r.pk || 0 : r.sl || 0);
const MAU_SIZE = { XXS: '#E3EEF0', XS: '#CFE6E3', S: '#A9DCD5', M: '#3FB6A8', L: '#1E5F63', XL: '#14213A', XXL: '#CBA45A', '2XL': '#CBA45A', XXXL: '#B7791F', '3XL': '#B7791F', '4XL': '#8A5A00', FS: '#9AA4B5', F: '#9AA4B5' };
const mauSize = (z) => MAU_SIZE[z] || '#C9D1DC';

// kỳ đang xem + kỳ trước để so (TB/ngày)
function tinhKy(kieu, ngay, thang, tu, den) {
  const nay = isoVN();
  if (kieu === 'ngay') {
    const d = ngay > nay ? nay : ngay;
    const t = congNgay(d, -1);
    return { tu: d, den: d, tu2: t, den2: t, ten: (d === nay ? 'Hôm nay ' : 'Ngày ') + ngayVN(d), ten2: 'hôm trước ' + ddmm(t) };
  }
  if (kieu === 'thang') {
    const [y, m] = thang.split('-').map(Number);
    const a = `${thang}-01`, cuoi = `${thang}-${pad(soNgayThang(y, m))}`;
    const b = cuoi > nay ? nay : cuoi;
    const tp = congThang(thang, -1); const [y2, m2] = tp.split('-').map(Number);
    const cuoi2 = `${tp}-${pad(soNgayThang(y2, m2))}`;
    const tron = b === cuoi;
    const den2 = tron ? cuoi2 : (() => { const x = congNgay(`${tp}-01`, soNgayKy(a, b) - 1); return x > cuoi2 ? cuoi2 : x; })();
    return { tu: a, den: b, tu2: `${tp}-01`, den2, ten: `Tháng ${m}/${y}` + (tron ? '' : ` (tới ${ddmm(b)})`),
      ten2: tron ? `tháng ${m2}/${y2}` : `cùng kỳ tháng ${m2} (${ddmm(`${tp}-01`)}–${ddmm(den2)})` };
  }
  let a = tu || nay, b = den || nay;
  if (b > nay) b = nay;
  if (a > b) [a, b] = [b, a];
  if (soNgayKy(a, b) > TOI_DA) a = congNgay(b, -(TOI_DA - 1));
  const n = soNgayKy(a, b);
  return { tu: a, den: b, tu2: congNgay(a, -n), den2: congNgay(a, -1), ten: `${ddmm(a)} – ${ddmm(b)}`, ten2: `${n} ngày liền trước` };
}

// nhớ kết quả trong phiên (đổi qua lại kỳ / đội không phải tính lại) — quá 5 phút thì cập nhật ngầm
const boNho = new Map();
const LS = 'ns_ds_bc';
const docLs = () => { try { return JSON.parse(localStorage.getItem(LS)) || {}; } catch { return {}; } };

/* ================= MÀN CHÍNH ================= */
export default function DsBaoCao() {
  const { user, baoToast } = useApp();
  const ls0 = useMemo(docLs, []);
  const nay = isoVN();
  const [kieu, setKieu] = useState(ls0.kieu || 'thang');        // ngay | thang | khoang
  const [ngay, setNgay] = useState(nay);
  const [thang, setThang] = useState(nay.slice(0, 7));
  const [tu, setTu] = useState(congNgay(nay, -29));
  const [den, setDen] = useState(nay);
  const [nganh, setNganh] = useState(ls0.nganh || 'non');
  const [doi, setDoi] = useState('');
  const [q, setQ] = useState('');
  const [the, setThe] = useState(ls0.the || 'tq');
  const [kq, setKq] = useState(null);
  const [dang, setDang] = useState(false);
  const [loi, setLoi] = useState('');
  const lan = useRef(0);
  useEffect(() => { try { localStorage.setItem(LS, JSON.stringify({ kieu, nganh, the })); } catch { /* bỏ qua */ } }, [kieu, nganh, the]);

  const ky = useMemo(() => tinhKy(kieu, ngay, thang, tu, den), [kieu, ngay, thang, tu, den]);
  const khoa = JSON.stringify([ky.tu, ky.den, ky.tu2, ky.den2, doi]);
  const tai = async (moi = false) => {
    const c = boNho.get(khoa);
    if (c && !moi) { setKq(c.kq); setLoi(''); if (Date.now() - c.luc < 5 * 60e3) return; }
    else if (!c) setKq(null);
    const l = ++lan.current;
    setDang(true);
    const { data, error } = await sb.rpc('fn_ds_bao_cao', { p_token: user?.token, p_tu: ky.tu, p_den: ky.den, p_tu2: ky.tu2, p_den2: ky.den2, p_doi: doi || null });
    if (l !== lan.current) return;
    setDang(false);
    if (error) { setLoi(error.message || 'Không tải được báo cáo'); return; }
    boNho.set(khoa, { kq: data, luc: Date.now() });
    setKq(data); setLoi('');
  };
  useEffect(() => { tai(false); }, [khoa]);   // eslint-disable-line

  const n = kq ? soNgayKy(kq.tu, kq.den) : soNgayKy(ky.tu, ky.den);
  const n2 = kq?.tu2 ? soNgayKy(kq.tu2, kq.den2) : 0;
  const homNay = kq ? kq.den === kq.hom_nay : ky.den === nay;
  // NEW - 3.173.1: chỉ xem HÔM NAY (đang bán dở) -> không so ▲▼ với ngày trước đã trọn ngày (so lệch, dễ hiểu nhầm là giảm mạnh)
  const soSanh = !!kq && !!n2 && !(homNay && n === 1);
  const f = locNganh(nganh);

  // ===== theo mẫu (gộp size) =====
  const mau = useMemo(() => (kq?.mau || []).map((r) => {
    const sl = Number(r[4]) || 0, tonDoi = Number(r[10]) || 0, tb = sl / Math.max(1, n);
    return { g: r[0], n1: r[1] || 'Khác', n3: r[2] || '', h: r[3], sl, dt: Number(r[5]) || 0, gb: Number(r[6]) || 0, soDoi: r[7] || 0, cuoi: r[8],
      sl2: Number(r[9]) || 0, tonDoi, doiGiu: r[11] || 0, tonSa: Number(r[12]) || 0, xuat: Number(r[13]) || 0, xuatKho: Number(r[14]) || 0,
      sz: r[15] || null, tra: Number(r[16]) || 0, gny: r[17], gsl: r[18], dt2: Number(r[19]) || 0,
      tb, tb2: n2 ? (Number(r[9]) || 0) / n2 : 0, giaTb: sl > 0 ? Number(r[5]) / sl : 0,
      du: tonDoi > 0 ? (tb > 0 ? tonDoi / tb : Infinity) : 0,                 // tồn đội đủ bán bao nhiêu ngày
      duSa: Number(r[12]) > 0 ? (tb > 0 ? Number(r[12]) / tb : Infinity) : 0,   // kho sale đủ bán bao nhiêu ngày
      khongBan: kq?.den && r[8] ? soNgayKy(r[8], kq.den) - 1 : null };
  }), [kq, n, n2]);
  const mauN = useMemo(() => mau.filter((x) => f(x.n1)), [mau, nganh]);   // eslint-disable-line
  const tim = q.trim().toLowerCase();
  const mauTim = useMemo(() => (tim ? mauN.filter((x) => (x.g + ' ' + x.n3).toLowerCase().includes(tim)) : mauN), [mauN, tim]);
  const T = useMemo(() => {
    const s = (k) => mauN.reduce((a, x) => a + (x[k] || 0), 0);
    return { sl: s('sl'), dt: s('dt'), gb: s('gb'), sl2: s('sl2'), dt2: s('dt2'), tra: s('tra'), tonDoi: s('tonDoi'), tonSa: s('tonSa'), xuat: s('xuat') };
  }, [mauN]);

  // ===== theo ngày / đội / xuất =====
  const ngayDs = useMemo(() => (kq?.ngay || []).map((r) => ({ ...r, slN: slNganh(r, nganh),
    xuatN: nganh === 'pk' ? r.xp : nganh === 'tat' ? (r.xn || 0) + (r.xp || 0) : r.xn })), [kq, nganh]);
  const ngay2 = useMemo(() => (kq?.ngay2 || []).map((r) => ({ ...r, slN: nganh === 'pk' ? r.pk : nganh === 'tat' ? r.sl : (r.sl || 0) - (r.pk || 0) })), [kq, nganh]);
  const X = kq?.xuat || {};
  const xuatN = nganh === 'pk' ? X.kho_pk || 0 : nganh === 'mbh' ? X.kho_mbh || 0 : nganh === 'nv' ? X.kho_nv || 0 : nganh === 'tat' ? (X.kho_non || 0) + (X.kho_pk || 0) : X.kho_non || 0;
  const xuatN2 = nganh === 'pk' ? X.kho_pk2 || 0 : nganh === 'tat' ? (X.kho_non2 || 0) + (X.kho_pk2 || 0) : X.kho_non2 || 0;
  const doiDs = useMemo(() => (kq?.doi || []).map((d) => {
    const sl = slNganh(d, nganh);
    // kỳ trước theo ngành (máy chủ có tổng + phụ kiện; mũ bảo hiểm / nón vải lấy theo nón)
    const sl2 = nganh === 'pk' ? d.pk2 || 0 : nganh === 'tat' ? d.sl2 || 0 : (d.sl2 || 0) - (d.pk2 || 0);
    const xuat = nganh === 'pk' ? d.kho_pk : nganh === 'tat' ? d.kho_non + d.kho_pk : d.kho_non;
    const ton = nganh === 'pk' ? d.ton_pk : nganh === 'tat' ? d.ton + d.ton_pk : d.ton;
    const nb = Math.max(1, d.ngay_ban || 0);
    return { ...d, ten: tenDoi(d.ten, d.ma), slN: sl, tb: sl / Math.max(1, n), tbBan: sl / nb, tb2: n2 ? sl2 / n2 : 0, dtTb: d.dt / Math.max(1, n),
      caiDon: d.don ? (d.sl - d.pk) / d.don : 0, giaTb: d.sl - d.pk > 0 ? d.dt / (d.sl - d.pk) : 0, xuatN: xuat, tonN: ton,
      banNhan: xuat > 0 ? sl / xuat : null, du: ton > 0 ? (sl > 0 ? ton / (sl / Math.max(1, n)) : Infinity) : 0, moi: !(d.sl2 > 0) && sl > 0, slN2: sl2 };
  }), [kq, nganh, n, n2]);
  const don = kq?.tong?.don || 0, don2 = kq?.tong?.don2 || 0;
  const tg = kq?.tong || {};
  const slK = slNganh(tg, nganh);                                                          // bán kỳ này theo ngành (tổng máy chủ)
  const slK2 = slNganh({ sl: tg.sl2, pk: tg.pk2, mbh: tg.mbh2, nv: tg.nv2 }, nganh);      // kỳ trước

  // ===== cơ cấu size + giờ =====
  const size = useMemo(() => {
    const m = {};
    mauN.forEach((x) => Object.entries(x.sz || {}).forEach(([z, v]) => { m[z] = (m[z] || 0) + (Number(v) || 0); }));
    const ds = Object.entries(m).filter(([, v]) => v > 0).sort((a, b) => thuTuSize(a[0]) - thuTuSize(b[0]));
    return { ds, tong: ds.reduce((a, [, v]) => a + v, 0) };
  }, [mauN]);
  const gio = useMemo(() => {
    const g = kq?.gio || {};
    const ds = []; for (let h = 6; h <= 23; h += 1) ds.push({ h, s: Number(g[h]) || 0 });
    return { ds, tong: ds.reduce((a, x) => a + x.s, 0) };
  }, [kq]);

  // ===== bán chạy / bán chậm =====
  const chay = useMemo(() => mauTim.filter((x) => x.sl > 0).map((x) => ({ ...x, tyTrong: T.sl > 0 ? x.sl / T.sl : 0 })), [mauTim, T.sl]);
  const cham = useMemo(() => mauTim.filter((x) => x.tonDoi > 0).map((x) => ({ ...x, duSo: x.du === Infinity ? 1e9 : x.du })), [mauTim]);

  // ===== điểm nhấn tự rút ra =====
  const diem = useMemo(() => {
    if (!kq) return [];
    const ds = [];
    const tbNay = slK / n, tbTruoc = n2 ? slK2 / n2 : 0, v = tyLe(tbNay, tbTruoc);
    if (soSanh && v != null) ds.push({ loai: v >= 0 ? 'tot' : 'xau', ic: IcPulse, txt: <>Bán TB <b>{tbN(slK, n)}</b> cái/ngày, {v >= 0 ? 'tăng' : 'giảm'} <b>{Math.abs(v).toLocaleString('vi', { maximumFractionDigits: 1 })}%</b> so với {ky.ten2}</> });
    const top = [...mauN].sort((a, b) => b.sl - a.sl);
    if (top[0]?.sl > 0) ds.push({ loai: 'tt', ic: IcTrophy, txt: <>Mẫu <b>{top[0].g}</b> dẫn đầu: <b>{fmt(top[0].sl)}</b> cái ({pctTxt(top[0].sl, T.sl)}) · TB {tbN(top[0].sl, n)}/ngày · {top[0].soDoi} đội bán</> });
    const s5 = top.slice(0, 5).reduce((a, x) => a + Math.max(0, x.sl), 0);
    if (top.length > 5 && T.sl > 0) ds.push({ loai: 'tt', ic: IcSpark, txt: <>5 mẫu đầu chiếm <b>{pctTxt(s5, T.sl)}</b> số bán — {fmt(top.filter((x) => x.sl > 0).length)} mẫu có bán trong kỳ</> });
    if (size.tong > 0) {
      const z2 = [...size.ds].sort((a, b) => b[1] - a[1]).slice(0, 2);
      ds.push({ loai: 'tt', ic: IcBox, txt: <>Size <b>{z2.map((z) => z[0]).join(' + ')}</b> chiếm <b>{pctTxt(z2.reduce((a, z) => a + z[1], 0), size.tong)}</b> — {z2.map((z) => `${z[0]} ${pctTxt(z[1], size.tong)}`).join(' · ')}</> });
    }
    const coBan = doiDs.filter((d) => d.slN > 0).sort((a, b) => b.tbBan - a.tbBan);   // TB trên NGÀY CÓ BÁN — đội mới vào giữa kỳ không bị thiệt
    if (coBan.length > 1 && !doi) { const a = coBan[0], z = coBan[coBan.length - 1];
      ds.push({ loai: 'tt', ic: IcTeam2, txt: <><b>{a.ten}</b> bán mạnh nhất <b>{tbN(a.slN, a.ngay_ban)}</b>/ngày · yếu nhất {z.ten} {tbN(z.slN, z.ngay_ban)}/ngày <i className="dbc-ghi">(TB trên ngày có bán)</i></> }); }
    const chuaBan = doiDs.filter((d) => d.slN <= 0 && d.hoat !== false);
    if (chuaBan.length && !doi) ds.push({ loai: 'xau', ic: IcAlert, txt: <><b>{chuaBan.length} đội</b> chưa bán trong kỳ: {chuaBan.slice(0, 6).map((d) => d.ten).join(', ')}{chuaBan.length > 6 ? '…' : ''}</> });
    const hetSa = top.slice(0, 20).filter((x) => x.sl > 0 && x.duSa < 7);
    if (hetSa.length) ds.push({ loai: 'xau', ic: IcAlert, txt: <><b>{hetSa.length} mẫu bán chạy</b> kho sale chỉ còn dưới 7 ngày bán: {hetSa.slice(0, 4).map((x) => `${x.g} (${fmt(x.tonSa)})`).join(', ')}{hetSa.length > 4 ? '…' : ''}</> });
    const lau = mauN.filter((x) => x.tonDoi >= 10 && x.du > 60);
    if (lau.length) ds.push({ loai: 'xau', ic: IcClock, txt: <><b>{lau.length} mẫu</b> tồn ở đội đủ bán trên 60 ngày — <b>{fmt(lau.reduce((a, x) => a + x.tonDoi, 0))}</b> cái nằm im (xem thẻ Bán chậm)</> });
    if (xuatN > 0) ds.push({ loai: slK >= xuatN ? 'tot' : 'tt', ic: IcTruck, txt: <>Kho xuất cho đội <b>{fmt(xuatN)}</b> cái (TB {tbN(xuatN, n)}/ngày), đội bán <b>{fmt(slK)}</b> → bán / nhận <b>{pctTxt(slK, xuatN)}</b>{slK < xuatN ? `, tồn đội dày thêm khoảng ${fmt(xuatN - slK)} cái` : ''}</> });
    const dinh = [...gio.ds].sort((a, b) => b.s - a.s)[0];
    if (dinh?.s > 0) ds.push({ loai: 'tt', ic: IcClock, txt: <>Giờ bán mạnh nhất <b>{dinh.h}h–{dinh.h + 1}h</b> ({pctTxt(dinh.s, gio.tong)} số bán trong ngày)</> });
    const cho = kq.cho || {};
    if ((cho.non || 0) + (cho.pk || 0) > 0) ds.push({ loai: 'xau', ic: IcTruck, txt: <>Còn <b>{fmt(nganh === 'pk' ? cho.pk : cho.non)}</b> cái {nganh === 'pk' ? 'phụ kiện' : 'nón'} ({cho.phieu} phiếu) <b>chờ kho xuất</b>{cho.cu_nhat ? `, phiếu cũ nhất tạo ${ddmm(cho.cu_nhat)}` : ''}</> });
    return ds;
  }, [kq, mauN, T, n, n2, size, doiDs, gio, xuatN, nganh, doi, ky.ten2, slK, slK2, soSanh]);

  // ===== xuất Excel =====
  const xuatExcel = async () => {
    if (!kq) return;
    const XLSX = await import('xlsx');
    const wb = XLSX.utils.book_new();
    const them = (ten, rows) => XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows.length ? rows : [{ '': 'Không có dòng nào' }]), ten);
    const tb = (x, k = n) => Math.round(((Number(x) || 0) / Math.max(1, k)) * 10) / 10;
    const sizeCot = [...new Set(mauN.flatMap((x) => Object.keys(x.sz || {})))].sort((a, b) => thuTuSize(a) - thuTuSize(b));
    them('Tổng quan', [
      ['Bán ra (cái) · ' + tenNganh(nganh), slK, slK2], ['Doanh thu (giá bán thật) · ' + tenNganh(nganh), T.dt, T.dt2], ['Đơn hàng (mọi ngành)', don, don2],
      ['Xuất từ kho cho đội (cái) · ' + tenNganh(nganh), xuatN, xuatN2], ['Hàng trả (cái)', T.tra, null],
    ].map(([ten, a, b]) => ({ 'Chỉ số': ten, [`${ky.ten} (${n} ngày)`]: a, 'TB / ngày': tb(a), [`Kỳ trước ${ky.ten2} (${n2} ngày)`]: b, 'TB / ngày kỳ trước': b == null ? null : tb(b, n2),
      'Chênh TB/ngày (%)': b == null || !n2 ? null : Math.round((tyLe(a / n, b / n2) ?? 0) * 10) / 10 })));
    them('Theo ngày', ngayDs.map((r) => ({ Ngày: ngayVN(r.n), ['Bán · ' + tenNganh(nganh)]: r.slN, 'Mũ bảo hiểm': r.mbh, 'Nón vải': r.nv, 'Phụ kiện': r.pk,
      'Doanh thu (mọi ngành)': r.dt, 'Đơn': r.don, 'Xuất nón cho đội': r.xn, 'Xuất phụ kiện cho đội': r.xp })));
    them('Bán chạy', [...mauN].filter((x) => x.sl > 0).sort((a, b) => b.sl - a.sl).map((x, i) => ({ '#': i + 1, 'Mẫu (gộp size)': x.g, Nhóm: x.n3, Ngành: x.n1,
      'Bán (cái)': x.sl, 'TB / ngày': tb(x.sl), 'Kỳ trước': x.sl2, 'Chênh TB/ngày (%)': n2 ? Math.round((tyLe(x.tb, x.tb2) ?? 0) * 10) / 10 : null,
      'Doanh thu': x.dt, 'Giá bán TB': Math.round(x.giaTb), 'Tỷ trọng (%)': pct(x.sl, T.sl), 'Số đội bán': x.soDoi,
      ...Object.fromEntries(sizeCot.map((z) => ['Size ' + z, Number(x.sz?.[z]) || 0])),
      'Tồn đội': x.tonDoi, 'Tồn đội đủ bán (ngày)': x.du === Infinity ? 'không bán' : Math.round(x.du), 'Kho sale': x.tonSa, 'Xuất cho đội trong kỳ': x.xuat })));
    them('Bán chậm', [...mauN].filter((x) => x.tonDoi > 0).sort((a, b) => (b.du === Infinity ? 1e9 : b.du) - (a.du === Infinity ? 1e9 : a.du) || b.tonDoi - a.tonDoi)
      .map((x, i) => ({ '#': i + 1, 'Mẫu (gộp size)': x.g, Nhóm: x.n3, 'Tồn đội': x.tonDoi, 'Số đội đang giữ': x.doiGiu, 'Bán trong kỳ': x.sl, 'TB / ngày': tb(x.sl),
        'Đủ bán (ngày)': x.du === Infinity ? 'không bán' : Math.round(x.du), 'Bán gần nhất': x.cuoi ? ngayVN(x.cuoi) : '', 'Xuất cho đội trong kỳ': x.xuat, 'Kho sale': x.tonSa })));
    them('Theo đội', [...doiDs].sort((a, b) => b.slN - a.slN).map((d, i) => ({ '#': i + 1, Đội: d.ten, Mã: d.ma, ['Bán · ' + tenNganh(nganh)]: d.slN, 'TB / ngày': tb(d.slN),
      'Kỳ trước': d.slN2, 'Doanh thu': d.dt, 'Doanh thu TB / ngày': Math.round(d.dt / n), Đơn: d.don, 'Cái / đơn': Math.round(d.caiDon * 10) / 10,
      'Số mẫu bán': d.so_mau, 'Ngày có bán': d.ngay_ban, 'Kho xuất cho đội': d.xuatN, 'Xuất TB / ngày': tb(d.xuatN), 'Nhận từ đội khác': d.tu_doi, 'Nhận từ cửa hàng': d.tu_ch,
      'Chuyển đi': d.di, 'Bán / nhận (%)': d.banNhan == null ? null : Math.round(d.banNhan * 1000) / 10, 'Tồn hiện tại': d.tonN,
      'Tồn đủ bán (ngày)': d.du === Infinity ? 'không bán' : Math.round(d.du), 'Số phiếu xuất': d.phieu })));
    them('Giờ bán', gio.ds.map((x) => ({ Giờ: `${x.h}h–${x.h + 1}h`, 'Bán (mọi ngành)': x.s, 'TB / ngày': tb(x.s), 'Tỷ trọng (%)': pct(x.s, gio.tong) })));
    XLSX.writeFile(wb, `BaoCao_DoiSale_${kq.tu}_${kq.den}${doi ? '_' + doi : ''}.xlsx`);
    baoToast('Đã xuất Excel — 6 trang theo đúng kỳ + ngành + đội đang xem');
  };

  /* ---------- chọn kỳ ---------- */
  const thangDs = useMemo(() => {
    const ds = []; for (let t = nay.slice(0, 7); t >= THANG_DAU && ds.length < 24; t = congThang(t, -1)) ds.push(t);
    return ds.map((t) => ({ value: t, label: `Tháng ${Number(t.slice(5))}/${t.slice(0, 4)}` }));
  }, [nay]);
  const doiOpt = useMemo(() => [{ value: '', label: 'Tất cả đội' }, ...(kq?.doi || []).map((d) => ({ value: d.ma, label: tenDoi(d.ten, d.ma) }))], [kq]);
  const KHOANG_NHANH = [['7 ngày', 6], ['14 ngày', 13], ['30 ngày', 29], ['90 ngày', 89]];

  return (
    <div className="dbc">
      {/* ===== hàng công cụ: kỳ · ngành · đội · tìm · làm mới · Excel ===== */}
      <div className="dbc-cu">
        <div className="tts-nhanh dbc-kieu" role="tablist" aria-label="Xem theo">
          {[['ngay', 'Ngày'], ['thang', 'Tháng'], ['khoang', 'Khoảng ngày']].map(([k, t]) => (
            <button key={k} role="tab" aria-selected={kieu === k} className={kieu === k ? 'on' : ''} onClick={() => setKieu(k)}>{t}</button>))}
        </div>
        {kieu === 'ngay' && (
          <div className="dbc-ky">
            <button className="dbc-mui" onClick={() => setNgay(congNgay(ky.tu, -1))} aria-label="Ngày trước" title="Ngày trước">‹</button>
            <DateBox value={ky.tu} onChange={(v) => v && setNgay(v > nay ? nay : v)} />
            <button className="dbc-mui" onClick={() => setNgay(congNgay(ky.tu, 1))} disabled={ky.tu >= nay} aria-label="Ngày sau" title="Ngày sau">›</button>
            <button className={'dbc-chip' + (ky.tu === nay ? ' on' : '')} onClick={() => setNgay(nay)}>Hôm nay</button>
            <button className={'dbc-chip' + (ky.tu === congNgay(nay, -1) ? ' on' : '')} onClick={() => setNgay(congNgay(nay, -1))}>Hôm qua</button>
          </div>
        )}
        {kieu === 'thang' && (
          <div className="dbc-ky">
            <button className="dbc-mui" onClick={() => setThang(congThang(thang, -1))} disabled={thang <= THANG_DAU} aria-label="Tháng trước" title="Tháng trước">‹</button>
            <div className="dbc-thang"><Sel value={thang} onChange={setThang} options={thangDs} /></div>
            <button className="dbc-mui" onClick={() => setThang(congThang(thang, 1))} disabled={thang >= nay.slice(0, 7)} aria-label="Tháng sau" title="Tháng sau">›</button>
            <button className={'dbc-chip' + (thang === nay.slice(0, 7) ? ' on' : '')} onClick={() => setThang(nay.slice(0, 7))}>Tháng này</button>
            <button className={'dbc-chip' + (thang === congThang(nay.slice(0, 7), -1) ? ' on' : '')} onClick={() => setThang(congThang(nay.slice(0, 7), -1))}>Tháng trước</button>
          </div>
        )}
        {kieu === 'khoang' && (
          <div className="dbc-ky">
            <DateBox label="Từ" value={tu} onChange={(v) => v && setTu(v)} />
            <DateBox label="Đến" value={den} onChange={(v) => v && setDen(v)} />
            {KHOANG_NHANH.map(([t, k]) => (
              <button key={t} className={'dbc-chip' + (ky.den === nay && ky.tu === congNgay(nay, -k) ? ' on' : '')} onClick={() => { setTu(congNgay(nay, -k)); setDen(nay); }}>{t}</button>))}
          </div>
        )}
        <div className="dbc-sel"><Sel value={nganh} onChange={setNganh} options={NGANH.map(([v, label]) => ({ value: v, label }))} /></div>
        <div className="dbc-sel"><Sel value={doi} onChange={setDoi} timKiem options={doiOpt} placeholder="Tất cả đội" /></div>
        <label className="odn-tim dbc-tim"><IcSearch /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm mẫu, nhóm hàng…" /></label>
        <button className="odn-nut-phu dbc-lm" onClick={() => tai(true)} disabled={dang} title="Tính lại từ số mới nhất"><IcRefresh /> {dang ? 'Đang tính…' : 'Làm mới'}</button>
        <button className="btn btn-ai dbc-xl" onClick={xuatExcel} disabled={!kq}><IcDown /> Xuất Excel</button>
      </div>
      <div className="dbc-mo">
        <b>{ky.ten}{doi ? ' · ' + tenDoi(doiOpt.find((o) => o.value === doi)?.label, doi) : ''}</b>
        <span>· so với {ky.ten2}</span>
        <span>· TB/ngày tính trên <b>{n}</b> ngày{homNay ? ' (hôm nay đang bán dở)' : ''}</span>
        {kq?.moc?.ban_ngay && <span title="Số bán đội sale đồng bộ mỗi 5 phút"><IcClock /> bán tới {String(kq.moc.ban_gio || '').slice(0, 5)} {ddmm(kq.moc.ban_ngay)}</span>}
        {kq?.ton_luc && <span>· tồn lúc {new Date(kq.ton_luc).toLocaleTimeString('vi', { hour: '2-digit', minute: '2-digit' })}</span>}
        {dang && kq && <span className="dbc-dang">· đang cập nhật…</span>}
      </div>

      {loi && <div className="odn-bao do"><IcAlert /> Không tải được báo cáo: {loi} <button onClick={() => tai(true)}>Thử lại</button></div>}

      {/* ===== 5 thẻ số lớn — luôn kèm TB / ngày ===== */}
      <div className="dbc-kpi">
        <TheSo nhan={'Bán ra · ' + tenNganh(nganh)} goiY="Số lượng bán ròng (đã trừ hàng khách trả) của các đội trong kỳ" so={fmt(slK)} dv="cái" tb={tbN(slK, n)} dvTb="cái/ngày" moi={slK / n} cu={n2 ? slK2 / n2 : 0} co={soSanh}
          tach={nganh === 'pk' ? [[fmt(T.tra), 'trả']] : [[fmt(kq?.tong?.mbh), 'mũ bảo hiểm'], [fmt(kq?.tong?.nv), 'nón vải'], [fmt(T.tra), 'trả lại']]} cho={!kq} />
        <TheSo nhan="Doanh thu" goiY={'Doanh thu theo giá bán thật (giá sale) của ' + tenNganh(nganh).toLowerCase() + ', đã trừ hàng trả'} so={tien(T.dt)} tb={tbTien(T.dt, n)} dvTb="/ngày" moi={T.dt / n} cu={n2 ? T.dt2 / n2 : 0} co={soSanh}
          tach={[[T.sl > 0 ? tien(T.dt / T.sl) : '—', 'giá TB/cái'], [T.gb > 0 ? '−' + pctTxt(T.gb - T.dt, T.gb) : '—', 'so giá niêm yết']]} cho={!kq} />
        <TheSo nhan="Đơn hàng" goiY="Số đơn của các đội (đơn có cả nón lẫn phụ kiện tính 1 đơn)" so={fmt(don)} dv="đơn" tb={tbN(don, n)} dvTb="đơn/ngày" moi={don / n} cu={n2 ? don2 / n2 : 0} co={soSanh}
          tach={[[don ? ((kq?.tong?.sl - kq?.tong?.pk) / don).toLocaleString('vi', { maximumFractionDigits: 2 }) : '—', 'nón/đơn'], [fmt(kq?.tong?.so_doi), 'đội có bán']]} cho={!kq} />
        <TheSo nhan={'Kho xuất · ' + tenNganh(nganh)} goiY="Số kho tổng (SA / phụ kiện) đã xuất cho các đội trong kỳ, tính theo ngày xuất" so={fmt(xuatN)} dv="cái" tb={tbN(xuatN, n)} dvTb="cái/ngày" moi={xuatN / n} cu={n2 ? xuatN2 / n2 : 0} co={soSanh}
          tach={[[fmt(X.phieu), 'phiếu'], [fmt(X.tu_doi), 'từ đội khác'], [fmt(nganh === 'pk' ? kq?.cho?.pk : kq?.cho?.non), 'chờ xuất']]} cho={!kq} />
        <TheSo nhan="Bán / nhận" goiY="Đội bán được bao nhiêu phần trăm số kho xuất cho đội trong kỳ · dưới 70% là tồn ở đội đang dày lên"
          so={xuatN > 0 ? pctTxt(slK, xuatN) : '—'} canh={xuatN > 0 && slK < xuatN * 0.7}
          tb={T.tonDoi > 0 && slK > 0 ? Math.round(T.tonDoi / (slK / n)).toLocaleString('vi') : '—'} dvTb="ngày"
          tach={[[fmt(T.tonDoi), 'tồn đội'], [fmt(T.tonSa), 'kho sale']]} cho={!kq} khongSo />
      </div>

      {/* ===== thẻ ===== */}
      <div className="odn-the dbc-the" role="tablist">
        {[['tq', 'Tổng quan', null, IcPulse], ['chay', 'Bán chạy', chay.length, IcTrophy], ['cham', 'Bán chậm', cham.filter((x) => x.du > 30).length, IcClock],
          ['xuat', 'Xuất cho đội', null, IcTruck], ['doi', 'Xếp hạng đội', doiDs.filter((d) => d.slN > 0).length, IcTeam2]].map(([k, t, so, Ic]) => (
          <button key={k} role="tab" aria-selected={the === k} className={the === k ? 'on' : ''} onClick={() => setThe(k)}>
            <Ic />{t}{so ? <i className={k === 'cham' ? 'canh' : ''}>{fmt(so)}</i> : null}</button>))}
      </div>

      {!kq ? <div className="odn-bang-khung"><div className="odn-trong">{dang ? 'Đang tính báo cáo…' : loi ? 'Chưa tải được' : 'Chưa có số liệu'}</div></div>
        : the === 'tq' ? (
          <div className="tts-tq">
            <Khung tieu={kq.tu === kq.den ? `Bán theo giờ · ${ngayVN(kq.tu)}` : `Bán ra theo ngày · ${tenNganh(nganh)}`}
              phu={kq.tu === kq.den ? 'mọi ngành · rê chuột xem từng giờ' : 'cột = bán · đường hồng = kho xuất cho đội · nét đứt vàng = TB/ngày · nét xám = kỳ trước'}>
              {kq.tu === kq.den ? <BieuDoGio gio={gio} /> : <BieuDoNgay ngay={ngayDs} ngay2={ngay2} n={n} />}
            </Khung>
            <div className="dbc-luoi">
              <Khung tieu="Điểm nhấn" phu="tự rút ra từ số trong kỳ" cls="dbc-diem">
                {diem.length ? <ul>{diem.map((d, i) => { const Ic = d.ic; return <li key={i} className={d.loai}><Ic /><span>{d.txt}</span></li>; })}</ul>
                  : <div className="tts-khung-trong odn-phu">Chưa có gì nổi bật</div>}
              </Khung>
              <Khung tieu="Top 10 mẫu bán chạy" phu="gộp size · bấm xem chi tiết">
                <div className="tts-dong-ds">{[...mauN].filter((x) => x.sl > 0).sort((a, b) => b.sl - a.sl).slice(0, 10).map((x, i, a) => (
                  <Dong key={x.g} ten={<span className="dbc-top"><em>{i + 1}</em><AnhSp url={x.h} ma={x.g} ten={x.n3} co={26} /><span>{x.g}</span></span>}
                    so={fmt(x.sl)} phu={`TB ${tbN(x.sl, n)}/ngày · ${pctTxt(x.sl, T.sl)}`} ty={pct(x.sl, a[0].sl)} mau="var(--teal-deep)"
                    onClick={() => { setQ(x.g); setThe('chay'); }} />))}</div>
              </Khung>
              <div className="dbc-cot">
                <Khung tieu="Cơ cấu size" phu={`${tenNganh(nganh)} · ${fmt(size.tong)} cái có size`}>
                  {size.tong > 0 ? (<>
                    <div className="dbc-size-thanh">{size.ds.map(([z, v]) => <i key={z} style={{ width: (v / size.tong) * 100 + '%', background: mauSize(z) }} title={`${z}: ${fmt(v)} cái (${pctTxt(v, size.tong)})`} />)}</div>
                    <div className="dbc-size-ds">{size.ds.map(([z, v]) => (
                      <div key={z}><i style={{ background: mauSize(z) }} /><b>{z}</b><span>{pctTxt(v, size.tong)}</span><em>{fmt(v)} · TB {tbN(v, n)}/ngày</em></div>))}</div>
                  </>) : <div className="tts-khung-trong odn-phu">Không có mã có size</div>}
                </Khung>
                {kq.tu !== kq.den && (
                  <Khung tieu="Giờ bán" phu={`TB / ngày theo từng giờ · mọi ngành`}><BieuDoGio gio={gio} n={n} nho /></Khung>
                )}
              </div>
            </div>
          </div>
        )
        : the === 'chay' ? <BangChay ds={chay} n={n} n2={soSanh ? n2 : 0} T={T} q={q} xoaQ={() => setQ('')} />
        : the === 'cham' ? <BangCham ds={cham} n={n} q={q} xoaQ={() => setQ('')} />
        : the === 'xuat' ? <TheXuat kq={kq} doiDs={doiDs} mau={mauTim} nganh={nganh} n={n} n2={n2} xuatN={xuatN} xuatN2={xuatN2} chonDoi={(m) => { setDoi(m); baoToast('Đang lọc theo ' + tenDoi('', m)); }} />
        : <BangDoi ds={doiDs} n={n} n2={soSanh ? n2 : 0} doi={doi} chonDoi={(m) => { setDoi(doi === m ? '' : m); baoToast(doi === m ? 'Bỏ lọc đội' : 'Đang lọc theo ' + tenDoi('', m)); }} />}
    </div>
  );
}

const IcTeam2 = (p) => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p}>
    <circle cx="9" cy="8" r="3.2" /><path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5" /><circle cx="17" cy="9" r="2.6" /><path d="M16 14.2c2.3.2 4 1.8 4.5 4.8" />
  </svg>
);

/* ================= thẻ số lớn ================= */
function TheSo({ nhan, goiY, so, dv, tb, dvTb, moi, cu, co, tach, canh, cho, khongSo }) {
  return (
    <div className={'tq-lon dbc-k' + (canh ? ' canh-bao' : '')} title={goiY}>
      <div className="dbc-k-dau"><div className="tq-lon-nhan">{nhan}</div>{co && !khongSo && !cho && <Lech moi={moi} cu={cu} />}</div>
      <div className="tq-lon-so">{cho ? '…' : so}{dv && <i>{dv}</i>}</div>
      <div className="dbc-tb">
        <span>{khongSo ? 'Tồn đội đủ bán' : 'TB / ngày'}</span><b>{cho ? '…' : tb}</b><em>{dvTb}</em>
      </div>
      {tach && <div className="tq-tach">{tach.map(([a, b]) => <span key={b}><b>{cho ? '…' : a}</b>{b}</span>)}</div>}
    </div>
  );
}

/* ================= biểu đồ ================= */
function useRong(mac = 900) {
  const ref = useRef(null);
  const [rong, setRong] = useState(mac);
  useEffect(() => {
    const el = ref.current; if (!el) return undefined;
    const ro = new ResizeObserver(([e]) => setRong(Math.max(300, Math.floor(e.contentRect.width))));
    ro.observe(el); return () => ro.disconnect();
  }, []);
  return [ref, rong];
}
const tron = (v) => { const p = 10 ** Math.floor(Math.log10(Math.max(1, v))); const m = v / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p; };

function BieuDoNgay({ ngay, ngay2, n }) {
  const [ref, rong] = useRong();
  const [tro, setTro] = useState(null);
  const [chiSo, setChiSo] = useState('sl');
  const cao = 250, le = { t: 14, r: 14, b: 28, l: 58 };
  const w = rong - le.l - le.r, h = cao - le.t - le.b, k = ngay.length;
  const gt = (r) => (chiSo === 'sl' ? r.slN : r.dt) || 0;
  const tong = ngay.reduce((a, r) => a + gt(r), 0);
  const tb = tong / Math.max(1, n);
  const truoc = chiSo === 'sl' ? ngay2.map((r) => r.slN || 0) : [];
  const max = tron(Math.max(1, ...ngay.map(gt), ...(chiSo === 'sl' ? ngay.map((r) => r.xuatN || 0) : []), ...truoc));
  const bw = Math.max(3, Math.min(26, (w / Math.max(1, k)) * 0.62));
  const x = (i) => le.l + (i + 0.5) * (w / Math.max(1, k));
  const y = (v) => le.t + h - (v / max) * h;
  const buoc = Math.max(1, Math.ceil(k / Math.max(2, Math.floor(w / 54))));
  const dd = (v) => (chiSo === 'dt' ? tien(v) : fmt(Math.round(v)));
  const duong = (ds) => ds.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  return (
    <div className="tts-bd dbc-bd" ref={ref}>
      <div className="tts-nhanh nho dbc-bd-cs">{[['sl', 'Số lượng'], ['dt', 'Doanh thu']].map(([kk, t]) => (
        <button key={kk} className={chiSo === kk ? 'on' : ''} onClick={() => setChiSo(kk)}>{t}</button>))}</div>
      <svg width={rong} height={cao} role="img" aria-label="Bán ra theo ngày"
        onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); const i = Math.floor(((e.clientX - r.left - le.l) / w) * k); setTro(i >= 0 && i < k ? i : null); }}
        onMouseLeave={() => setTro(null)}>
        {[0, 0.25, 0.5, 0.75, 1].map((p) => (<g key={p}><line x1={le.l} x2={le.l + w} y1={y(p * max)} y2={y(p * max)} className="tts-bd-luoi" />
          <text x={le.l - 8} y={y(p * max) + 4} textAnchor="end" className="tts-bd-truc">{dd(p * max)}</text></g>))}
        {ngay.map((r, i) => { const v = gt(r); return (
          <rect key={r.n} x={x(i) - bw / 2} y={y(v)} width={bw} height={Math.max(0, le.t + h - y(v))} rx={Math.min(4, bw / 2)}
            fill={i === k - 1 ? 'var(--teal)' : 'var(--teal-deep)'} opacity={tro != null && tro !== i ? 0.45 : 0.9} />); })}
        {truoc.length > 1 && <path d={duong(truoc.slice(0, k))} className="dbc-bd-truoc" />}
        {chiSo === 'sl' && ngay.some((r) => r.xuatN > 0) && (<>
          <path d={duong(ngay.map((r) => r.xuatN || 0))} className="dbc-bd-xuat" />
          {ngay.map((r, i) => (r.xuatN > 0 ? <circle key={r.n} cx={x(i)} cy={y(r.xuatN)} r="3" className="dbc-bd-xuat-c" /> : null))}
        </>)}
        <line x1={le.l} x2={le.l + w} y1={y(tb)} y2={y(tb)} className="dbc-bd-tb" />
        <text x={le.l + 6} y={y(tb) - 6} textAnchor="start" className="dbc-bd-tb-t">TB {dd(tb)}/ngày</text>
        {ngay.map((r, i) => (i % buoc === 0 || i === k - 1) && (i === k - 1 || k - 1 - i >= Math.max(1, buoc * 0.8)) &&
          <text key={r.n} x={x(i)} y={cao - 8} textAnchor="middle" className="tts-bd-truc">{ddmm(r.n)}</text>)}
      </svg>
      {tro != null && ngay[tro] && (() => { const r = ngay[tro]; return (
        <div className="tts-bd-hop" style={{ left: Math.min(x(tro) + 14, rong - 230), top: 8 }}>
          <b>{ngayVN(r.n)}</b>
          <div><i style={{ background: 'var(--teal-deep)' }} /><span>Bán</span><b>{fmt(r.slN)} cái</b></div>
          <div><i style={{ background: '#E3EEF0' }} /><span>Doanh thu</span><b>{tien(r.dt)}</b></div>
          <div><i style={{ background: '#C9D1DC' }} /><span>Đơn</span><b>{fmt(r.don)}</b></div>
          {truoc[tro] != null && <div><i style={{ background: '#9AA4B5' }} /><span>Cùng ngày kỳ trước</span><b>{fmt(truoc[tro])}</b></div>}
          <div><i style={{ background: 'var(--magenta)' }} /><span>Kho xuất cho đội</span><b>{fmt(r.xuatN)}</b></div>
        </div>); })()}
    </div>
  );
}

function BieuDoGio({ gio, n = 1, nho }) {
  const [ref, rong] = useRong(nho ? 360 : 900);
  const [tro, setTro] = useState(null);
  const cao = nho ? 150 : 240, le = { t: 12, r: 8, b: 22, l: nho ? 8 : 52 };
  const ds = gio.ds, k = ds.length;
  const w = rong - le.l - le.r, h = cao - le.t - le.b;
  const max = Math.max(1, ...ds.map((x) => x.s));
  const dinh = ds.reduce((a, x) => (x.s > a.s ? x : a), ds[0] || { s: 0 });
  const bw = Math.max(4, (w / k) * 0.66);
  const x = (i) => le.l + (i + 0.5) * (w / k);
  const y = (v) => le.t + h - (v / max) * h;
  return (
    <div className="tts-bd" ref={ref}>
      <svg width={rong} height={cao} role="img" aria-label="Bán theo giờ"
        onMouseMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); const i = Math.floor(((e.clientX - r.left - le.l) / w) * k); setTro(i >= 0 && i < k ? i : null); }}
        onMouseLeave={() => setTro(null)}>
        {!nho && [0, 0.5, 1].map((p) => (<g key={p}><line x1={le.l} x2={le.l + w} y1={y(p * max)} y2={y(p * max)} className="tts-bd-luoi" />
          <text x={le.l - 8} y={y(p * max) + 4} textAnchor="end" className="tts-bd-truc">{tbN(p * max, n)}</text></g>))}
        {ds.map((g, i) => (
          <rect key={g.h} x={x(i) - bw / 2} y={y(g.s)} width={bw} height={Math.max(0, le.t + h - y(g.s))} rx={Math.min(4, bw / 2)}
            fill={g === dinh && g.s > 0 ? 'var(--magenta)' : 'var(--teal-deep)'} opacity={tro != null && tro !== i ? 0.45 : g.s ? 0.9 : 0.2} />))}
        {ds.map((g, i) => (i % (nho ? 3 : 1) === 0) && <text key={g.h} x={x(i)} y={cao - 6} textAnchor="middle" className="tts-bd-truc">{g.h}h</text>)}
      </svg>
      {tro != null && ds[tro] && (
        <div className="tts-bd-hop" style={{ left: Math.min(x(tro) + 12, rong - 226), top: 4 }}>
          <b>{ds[tro].h}h – {ds[tro].h + 1}h</b>
          <div><i style={{ background: 'var(--teal-deep)' }} /><span>{n > 1 ? 'TB / ngày' : 'Bán'}</span><b>{tbN(ds[tro].s, n)} cái</b></div>
          {n > 1 && <div><i style={{ background: '#C9D1DC' }} /><span>Cả kỳ</span><b>{fmt(ds[tro].s)} cái</b></div>}
          <div><i style={{ background: '#E3EEF0' }} /><span>Tỷ trọng</span><b>{pctTxt(ds[tro].s, gio.tong)}</b></div>
        </div>
      )}
    </div>
  );
}

/* ================= bảng ================= */
function SizeThanh({ sz }) {
  const ds = Object.entries(sz || {}).filter(([, v]) => Number(v) > 0).sort((a, b) => thuTuSize(a[0]) - thuTuSize(b[0]));
  const tong = ds.reduce((a, [, v]) => a + Number(v), 0);
  if (!tong) return <span className="odn-phu">—</span>;
  return (
    <span className="dbc-sz" title={ds.map(([z, v]) => `${z}: ${fmt(v)} (${pctTxt(v, tong)})`).join('\n')}>
      <span className="dbc-sz-thanh">{ds.map(([z, v]) => <i key={z} style={{ width: (v / tong) * 100 + '%', background: mauSize(z) }} />)}</span>
      <span className="dbc-sz-chu">{ds.map(([z, v]) => <em key={z}>{z}<b>{Math.round((v / tong) * 100)}</b></em>)}</span>
    </span>
  );
}
const ngayDu = (v) => (v === Infinity || v >= 1e9 ? <span className="dbc-du het">không bán</span>
  : !v ? '—' : <span className={'dbc-du' + (v > 60 ? ' lau' : v > 30 ? ' vua' : v < 7 ? ' it' : '')}>{Math.round(v).toLocaleString('vi')}</span>);
const ThongBaoTim = ({ q, xoaQ, so }) => (q ? <div className="dbc-dang-tim">Đang lọc "<b>{q}</b>" — {fmt(so)} mẫu <button className="tts-link" onClick={xoaQ}>Bỏ tìm</button></div> : null);

function BangChay({ ds, n, n2, T, q, xoaQ }) {
  const [rows, th] = useSap(ds, { k: 'sl', d: -1 });
  const [hien, chan] = useHienDan(rows, 200);
  const tong = (k) => ds.reduce((a, x) => a + (x[k] || 0), 0);
  return (<>
    <ThongBaoTim q={q} xoaQ={xoaQ} so={ds.length} />
    <div className="odn-bang-khung dbc-bang-khung">
      <table className="odn-bang dbc-bang">
        <thead><tr>
          <th className="stt">#</th>{th('g', 'Mẫu (gộp size)')}{th('sl', 'Bán', 'g')}{th('tb', 'TB / ngày', 'g')}
          {n2 > 0 && th('tb2', 'So kỳ trước', 'g')}{th('dt', 'Doanh thu', 'so')}{th('giaTb', 'Giá bán TB', 'so')}{th('tyTrong', 'Tỷ trọng', 'g')}
          {th('soDoi', 'Số đội bán', 'g')}<th className="g">Cơ cấu size</th>{th('tonDoi', 'Tồn đội', 'g')}{th('du', 'Đội đủ bán (ngày)', 'g')}
          {th('tonSa', 'Kho sale', 'g')}{th('duSa', 'Kho đủ (ngày)', 'g')}{th('xuat', 'Xuất trong kỳ', 'g')}
        </tr></thead>
        <tbody>
          {hien.map((x, i) => (
            <tr key={x.g}>
              <td className="stt">{i + 1}</td>
              <td><span className="dbc-mau"><AnhSp url={x.h} ma={x.g} ten={x.n3} co={34} /><span><b>{x.g}</b><small>{x.n3 || x.n1}</small></span></span></td>
              <td className="g"><b>{fmt(x.sl)}</b>{x.tra > 0 && <small className="dbc-tra">trả {fmt(x.tra)}</small>}</td>
              <td className="g dbc-tbn">{tbN(x.sl, n)}</td>
              {n2 > 0 && <td className="g"><Lech moi={x.tb} cu={x.tb2} /></td>}
              <td className="so">{tien(x.dt)}</td>
              <td className="so">{x.giaTb ? fmt(Math.round(x.giaTb / 1000) * 1000) : '—'}</td>
              <td className="g">{pctTxt(x.sl, T.sl)}</td>
              <td className="g">{x.soDoi}</td>
              <td className="g"><SizeThanh sz={x.sz} /></td>
              <td className="g">{fmt(x.tonDoi)}</td>
              <td className="g">{ngayDu(x.du)}</td>
              <td className="g">{fmt(x.tonSa)}</td>
              <td className="g">{x.duSa === Infinity ? <span className="odn-phu">—</span> : <span className={'dbc-du' + (x.duSa < 7 ? ' it' : '')}>{Math.round(x.duSa).toLocaleString('vi')}</span>}</td>
              <td className="g">{fmt(x.xuat)}</td>
            </tr>))}
          {!ds.length && <tr><td colSpan={15} className="odn-trong">Không có mẫu nào bán trong kỳ</td></tr>}
        </tbody>
        {ds.length > 0 && <tfoot><tr>
          <td className="stt" /><td><b>Tổng</b> · {fmt(ds.length)} mẫu</td><td className="g"><b>{fmt(tong('sl'))}</b></td><td className="g dbc-tbn">{tbN(tong('sl'), n)}</td>
          {n2 > 0 && <td className="g"><Lech moi={tong('sl') / n} cu={tong('sl2') / n2} /></td>}
          <td className="so"><b>{tien(tong('dt'))}</b></td><td className="so">{tong('sl') ? fmt(Math.round(tong('dt') / tong('sl') / 1000) * 1000) : '—'}</td>
          <td className="g">{pctTxt(tong('sl'), T.sl)}</td><td className="g" /><td className="g" /><td className="g">{fmt(tong('tonDoi'))}</td><td className="g" />
          <td className="g">{fmt(tong('tonSa'))}</td><td className="g" /><td className="g">{fmt(tong('xuat'))}</td>
        </tr></tfoot>}
      </table>
      {chan}
    </div>
  </>);
}

function BangCham({ ds, n, q, xoaQ }) {
  const [loc, setLoc] = useState('lau');
  const LOC = [['lau', 'Đủ bán trên 60 ngày', (x) => x.du > 60], ['vua', '30–60 ngày', (x) => x.du > 30 && x.du <= 60], ['khong', 'Không bán trong kỳ', (x) => x.sl <= 0],
    ['tat', 'Mọi mẫu đang tồn ở đội', () => true]];
  const f = (LOC.find((x) => x[0] === loc) || LOC[0])[2];
  const loc1 = useMemo(() => ds.filter(f), [ds, loc]);   // eslint-disable-line
  const [rows, th] = useSap(loc1, { k: 'duSo', d: -1 });
  const [hien, chan] = useHienDan(rows, 200);
  const goiY = (x) => (x.sl <= 0 ? ['do', 'Ngừng chia · gom về đội bán được'] : x.du > 60 ? ['do', 'Ngừng chia · cân nhắc chuyển đội'] : x.du > 30 ? ['vang', 'Giảm chia'] : ['xanh', 'Theo dõi']);
  return (<>
    <div className="dbc-cham-dau">
      <div className="tts-nhanh nho">{LOC.map(([k, t, ff]) => (
        <button key={k} className={loc === k ? 'on' : ''} onClick={() => setLoc(k)}>{t} <b className="dbc-so-chip">{fmt(ds.filter(ff).length)}</b></button>))}</div>
      <span className="odn-phu">Đủ bán = tồn ở các đội ÷ bán TB/ngày trong kỳ · sắp lâu nhất trước</span>
    </div>
    <ThongBaoTim q={q} xoaQ={xoaQ} so={ds.length} />
    <div className="odn-bang-khung dbc-bang-khung">
      <table className="odn-bang dbc-bang">
        <thead><tr>
          <th className="stt">#</th>{th('g', 'Mẫu (gộp size)')}{th('tonDoi', 'Tồn đội', 'g')}{th('doiGiu', 'Số đội đang giữ', 'g')}{th('sl', 'Bán trong kỳ', 'g')}
          {th('tb', 'TB / ngày', 'g')}{th('duSo', 'Đủ bán (ngày)', 'g')}{th('cuoi', 'Bán gần nhất', 'g')}{th('xuat', 'Xuất trong kỳ', 'g')}{th('tonSa', 'Kho sale', 'g')}
          <th className="g">Gợi ý</th>
        </tr></thead>
        <tbody>
          {hien.map((x, i) => { const [m, t] = goiY(x); return (
            <tr key={x.g}>
              <td className="stt">{i + 1}</td>
              <td><span className="dbc-mau"><AnhSp url={x.h} ma={x.g} ten={x.n3} co={34} /><span><b>{x.g}</b><small>{x.n3 || x.n1}</small></span></span></td>
              <td className="g"><b>{fmt(x.tonDoi)}</b></td><td className="g">{x.doiGiu}</td><td className="g">{fmt(x.sl)}</td><td className="g dbc-tbn">{tbN(x.sl, n)}</td>
              <td className="g">{ngayDu(x.du)}</td>
              <td className="g">{x.cuoi ? <>{ddmm(x.cuoi)}{x.khongBan > 0 && <small className="odn-phu"> · {x.khongBan} ngày trước</small>}</> : <span className="odn-phu">chưa bán</span>}</td>
              <td className="g">{fmt(x.xuat)}</td><td className="g">{fmt(x.tonSa)}</td>
              <td className="g"><span className={'dbc-goi-y ' + m}>{t}</span></td>
            </tr>); })}
          {!rows.length && <tr><td colSpan={11} className="odn-trong">Không có mẫu nào trong nhóm này</td></tr>}
        </tbody>
        {rows.length > 0 && <tfoot><tr><td className="stt" /><td><b>Tổng</b> · {fmt(rows.length)} mẫu</td>
          <td className="g"><b>{fmt(rows.reduce((a, x) => a + x.tonDoi, 0))}</b></td><td className="g" /><td className="g">{fmt(rows.reduce((a, x) => a + x.sl, 0))}</td>
          <td className="g dbc-tbn">{tbN(rows.reduce((a, x) => a + x.sl, 0), n)}</td><td className="g" /><td className="g" />
          <td className="g">{fmt(rows.reduce((a, x) => a + x.xuat, 0))}</td><td className="g">{fmt(rows.reduce((a, x) => a + x.tonSa, 0))}</td><td className="g" /></tr></tfoot>}
      </table>
      {chan}
    </div>
  </>);
}

function TheXuat({ kq, doiDs, mau, nganh, n, n2, xuatN, xuatN2, chonDoi }) {
  const X = kq.xuat || {}, C = kq.cho || {};
  const TEN_KHO = { SA05001: 'Kho Sale Bảo Hiểm', SA05002: 'Kho Sale Nón vải', PK05001: 'Kho phụ kiện' };
  const nguon = Object.entries(X.nguon || {}).sort((a, b) => b[1] - a[1]);
  const [rows, th] = useSap(doiDs, { k: 'xuatN', d: -1 });
  const mauX = useMemo(() => mau.filter((x) => x.xuat > 0).map((x) => ({ ...x, banXuat: x.xuat > 0 ? x.sl / x.xuat : 0 })), [mau]);
  const [rowsM, thM] = useSap(mauX, { k: 'xuat', d: -1 });
  const [hienM, chanM] = useHienDan(rowsM, 100);
  const tong = (k) => doiDs.reduce((a, d) => a + (Number(d[k]) || 0), 0);
  return (
    <div className="tts-tq">
      <div className="dbc-xuat-o">
        {nguon.map(([k, v]) => (
          <div key={k} className="tq-lon dbc-o"><div className="tq-lon-nhan">{TEN_KHO[k] || k} · {k}</div><b>{fmt(v)}</b><span>TB {tbN(v, n)}/ngày</span></div>))}
        <div className="tq-lon dbc-o"><div className="tq-lon-nhan">Nhận từ đội khác</div><b>{fmt(X.tu_doi)}</b><span>TB {tbN(X.tu_doi, n)}/ngày</span></div>
        <div className="tq-lon dbc-o"><div className="tq-lon-nhan">Nhận từ cửa hàng / điểm bán</div><b>{fmt(X.tu_ch)}</b><span>TB {tbN(X.tu_ch, n)}/ngày</span></div>
        <div className={'tq-lon dbc-o' + ((C.non || 0) > 0 ? ' canh-bao' : '')}><div className="tq-lon-nhan">Chờ kho xuất · 30 ngày</div>
          <b>{fmt(nganh === 'pk' ? C.pk : C.non)}</b><span>{fmt(C.phieu)} phiếu{C.cu_nhat ? ` · cũ nhất ${ddmm(C.cu_nhat)}` : ''}</span></div>
      </div>
      <Khung tieu={`Xuất cho từng đội · ${tenNganh(nganh)}`} phu={`kho xuất ${fmt(xuatN)} cái · TB ${tbN(xuatN, n)}/ngày${n2 ? ` · kỳ trước TB ${tbN(xuatN2, n2)}/ngày` : ''} · bấm 1 đội để lọc cả báo cáo`}>
        <div className="odn-bang-khung dbc-bang-khung trong">
          <table className="odn-bang dbc-bang">
            <thead><tr>
              <th className="stt">#</th>{th('ten', 'Đội')}{th('xuatN', 'Kho xuất', 'g')}<th className="g">TB / ngày</th>{th('kho_pk', 'Phụ kiện', 'g')}
              {th('tu_doi', 'Từ đội khác', 'g')}{th('tu_ch', 'Từ cửa hàng', 'g')}{th('di', 'Chuyển đi', 'g')}{th('slN', 'Bán', 'g')}{th('banNhan', 'Bán / nhận', 'g')}
              {th('tonN', 'Tồn hiện tại', 'g')}{th('du', 'Đủ bán (ngày)', 'g')}{th('phieu', 'Số phiếu', 'g')}
            </tr></thead>
            <tbody>{rows.map((d, i) => (
              <tr key={d.ma} onClick={() => chonDoi(d.ma)} title="Bấm để xem báo cáo riêng đội này">
                <td className="stt">{i + 1}</td><td><b>{d.ten}</b>{d.moi && <span className="dbc-moi">mới</span>}</td>
                <td className="g"><b>{fmt(d.xuatN)}</b></td><td className="g dbc-tbn">{tbN(d.xuatN, n)}</td><td className="g">{fmt(d.kho_pk)}</td>
                <td className="g">{fmt(d.tu_doi)}</td><td className="g">{fmt(d.tu_ch)}</td><td className="g">{fmt(d.di)}</td><td className="g">{fmt(d.slN)}</td>
                <td className="g">{d.banNhan == null ? '—' : <span className={'dbc-bn' + (d.banNhan < 0.6 ? ' thap' : d.banNhan > 1 ? ' cao' : '')}>{Math.round(d.banNhan * 100)}%</span>}</td>
                <td className="g">{fmt(d.tonN)}</td><td className="g">{ngayDu(d.du)}</td><td className="g">{fmt(d.phieu)}</td>
              </tr>))}</tbody>
            <tfoot><tr><td className="stt" /><td><b>Tổng</b> · {doiDs.length} đội</td><td className="g"><b>{fmt(tong('xuatN'))}</b></td><td className="g dbc-tbn">{tbN(tong('xuatN'), n)}</td>
              <td className="g">{fmt(tong('kho_pk'))}</td><td className="g">{fmt(tong('tu_doi'))}</td><td className="g">{fmt(tong('tu_ch'))}</td><td className="g">{fmt(tong('di'))}</td>
              <td className="g">{fmt(tong('slN'))}</td><td className="g">{tong('xuatN') ? pctTxt(tong('slN'), tong('xuatN')) : '—'}</td><td className="g">{fmt(tong('tonN'))}</td><td className="g" />
              <td className="g">{fmt(tong('phieu'))}</td></tr></tfoot>
          </table>
        </div>
      </Khung>
      <Khung tieu="Mẫu xuất cho đội nhiều nhất" phu="so số xuất trong kỳ với số bán — bán / xuất thấp là đang đẩy hàng nhiều hơn sức bán">
        <div className="odn-bang-khung dbc-bang-khung trong">
          <table className="odn-bang dbc-bang">
            <thead><tr><th className="stt">#</th>{thM('g', 'Mẫu (gộp size)')}{thM('xuat', 'Xuất cho đội', 'g')}<th className="g">TB / ngày</th>{thM('sl', 'Bán', 'g')}
              {thM('banXuat', 'Bán / xuất', 'g')}{thM('tonDoi', 'Tồn đội', 'g')}{thM('du', 'Đủ bán (ngày)', 'g')}{thM('tonSa', 'Kho sale', 'g')}</tr></thead>
            <tbody>{hienM.map((x, i) => (
              <tr key={x.g}><td className="stt">{i + 1}</td>
                <td><span className="dbc-mau"><AnhSp url={x.h} ma={x.g} ten={x.n3} co={30} /><span><b>{x.g}</b><small>{x.n3 || x.n1}</small></span></span></td>
                <td className="g"><b>{fmt(x.xuat)}</b></td><td className="g dbc-tbn">{tbN(x.xuat, n)}</td><td className="g">{fmt(x.sl)}</td>
                <td className="g"><span className={'dbc-bn' + (x.banXuat < 0.6 ? ' thap' : x.banXuat > 1 ? ' cao' : '')}>{Math.round(x.banXuat * 100)}%</span></td>
                <td className="g">{fmt(x.tonDoi)}</td><td className="g">{ngayDu(x.du)}</td><td className="g">{fmt(x.tonSa)}</td></tr>))}
              {!rowsM.length && <tr><td colSpan={9} className="odn-trong">Kỳ này chưa xuất mẫu nào cho đội</td></tr>}</tbody>
          </table>
          {chanM}
        </div>
      </Khung>
    </div>
  );
}

function BangDoi({ ds, n, n2, doi, chonDoi }) {
  const [rows, th] = useSap(ds, { k: 'slN', d: -1 });
  const max = Math.max(1, ...ds.map((d) => d.slN));
  const tong = (k) => ds.reduce((a, d) => a + (Number(d[k]) || 0), 0);
  return (<>
    <div className="dbc-cham-dau"><span className="odn-phu">Bấm 1 đội để xem cả báo cáo của riêng đội đó (bấm lại để bỏ) · TB/ngày tính trên {n} ngày của kỳ — đội mới vào giữa kỳ xem thêm cột "TB ngày có bán"</span></div>
    <div className="odn-bang-khung dbc-bang-khung">
      <table className="odn-bang dbc-bang">
        <thead><tr>
          <th className="stt">#</th>{th('ten', 'Đội')}{th('slN', 'Bán', 'g')}{th('tb', 'TB / ngày', 'g')}{n2 > 0 && th('tb2', 'So kỳ trước', 'g')}
          {th('tbBan', 'TB ngày có bán', 'g')}{th('dt', 'Doanh thu', 'so')}{th('dtTb', 'Doanh thu / ngày', 'so')}{th('don', 'Đơn', 'g')}{th('caiDon', 'Nón / đơn', 'g')}
          {th('giaTb', 'Giá bán TB', 'so')}{th('so_mau', 'Số mẫu bán', 'g')}{th('ngay_ban', 'Ngày có bán', 'g')}{th('tonN', 'Tồn', 'g')}{th('du', 'Đủ bán (ngày)', 'g')}
        </tr></thead>
        <tbody>{rows.map((d, i) => (
          <tr key={d.ma} className={doi === d.ma ? 'on' : ''} onClick={() => chonDoi(d.ma)}>
            <td className="stt">{i < 3 && d.slN > 0 ? <span className={'dbc-hang h' + (i + 1)}>{i + 1}</span> : i + 1}</td>
            <td><b>{d.ten}</b>{d.moi && <span className="dbc-moi" title="Kỳ trước chưa bán">mới</span>}</td>
            <td className="g"><span className="dbc-cot-so"><i style={{ width: (Math.max(0, d.slN) / max) * 100 + '%' }} /><b>{fmt(d.slN)}</b></span></td>
            <td className="g dbc-tbn">{tbN(d.slN, n)}</td>
            {n2 > 0 && <td className="g">{d.slN2 > 0 ? <Lech moi={d.tb} cu={d.tb2} /> : <span className="odn-phu">—</span>}</td>}
            <td className="g">{d.ngay_ban ? tbN(d.slN, d.ngay_ban) : '—'}</td>
            <td className="so">{tien(d.dt)}</td><td className="so">{tbTien(d.dt, n)}</td><td className="g">{fmt(d.don)}</td>
            <td className="g">{d.caiDon ? d.caiDon.toLocaleString('vi', { maximumFractionDigits: 2 }) : '—'}</td>
            <td className="so">{d.giaTb ? fmt(Math.round(d.giaTb / 1000) * 1000) : '—'}</td>
            <td className="g">{fmt(d.so_mau)}</td><td className="g">{d.ngay_ban}/{n}</td><td className="g">{fmt(d.tonN)}</td><td className="g">{ngayDu(d.du)}</td>
          </tr>))}</tbody>
        <tfoot><tr><td className="stt" /><td><b>Tổng</b> · {ds.length} đội</td><td className="g"><b>{fmt(tong('slN'))}</b></td><td className="g dbc-tbn">{tbN(tong('slN'), n)}</td>
          {n2 > 0 && <td className="g" />}<td className="g" /><td className="so"><b>{tien(tong('dt'))}</b></td><td className="so">{tbTien(tong('dt'), n)}</td>
          <td className="g">{fmt(tong('don'))}</td><td className="g" /><td className="so" /><td className="g" /><td className="g" /><td className="g">{fmt(tong('tonN'))}</td><td className="g" /></tr></tfoot>
      </table>
    </div>
  </>);
}
