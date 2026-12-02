// ============================================================================
// NEW - 3.175.0 TIKTOK SHOP › SO SÁNH KÊNH (SQL 314 fn_tt_so_sanh)
//   Chọn các NHÓM người bán để đặt cạnh nhau (Cửa hàng · Kênh công ty · Đội sale · Nhà sáng tạo ngoài · Không qua người bán ·
//   Khác · ID chưa gán), xem TỔNG THỂ hoặc từng MẢNG (LIVE / Video / Trưng bày / Chưa rõ nguồn), gom theo ngày / tuần / tháng
//   (xem 1 ngày → theo giờ), luôn so với KỲ TRƯỚC cùng độ dài.
//   Báo cáo: thẻ từng nhóm · điểm nhấn tự rút · diễn biến theo thời gian (giá trị / TB mỗi ngày / tỷ trọng) · ma trận nhóm × mảng ·
//   kỳ này vs kỳ trước · giờ bán · cơ cấu ngành hàng · hiệu quả LIVE / video · xếp hạng ID · khu vực (nhóm Cửa hàng) · sản phẩm dẫn đầu.
//   Doanh thu = một loại duy nhất như mọi nơi (giá niêm yết − shop giảm, chỉ phần hợp lệ).
//   Áp theo KHOẢNG NGÀY + LOẠI HÀNG đang chọn ở thanh trên; các lọc kênh / trạng thái / người bán / cửa hàng KHÔNG áp ở thẻ này.
// ============================================================================
import { useEffect, useMemo, useRef, useState } from 'react';
import { sb } from '../lib/supabase.js';
import { useApp } from '../App.jsx';
import { Sel } from '../lib/ui.jsx';
import { IcAlert, IcDown, IcSearch } from '../lib/icons.jsx';
import { fmt, tien, pct, pctTxt, ngayVN, soNgayKy, tbN, tbTien, tyLe } from '../lib/bao-cao/hangSo.js';
import { Lech, useSap, useHienDan } from '../lib/bao-cao/thanhPhan.jsx';
import { BieuDoDuong } from '../lib/bao-cao/bieuDo.jsx';

// Nhóm người bán — thứ tự + màu CỐ ĐỊNH (màu theo nhóm, không theo hạng; bỏ / thêm nhóm không đổi màu nhóm khác)
const NHOM = [
  ['CH', 'Cửa hàng', '#2a78d6'],
  ['KENH', 'Kênh công ty', '#eb6834'],
  ['DOISALE', 'Đội sale', '#1baf7a'],
  ['KOL', 'Nhà sáng tạo ngoài', '#e87ba4'],
  ['KHONG', 'Không qua người bán', '#eda100'],
  ['KHAC', 'Khác', '#008300'],
  ['CHUA_GAN', 'ID chưa gán', '#A7B0BF'],
];
const TEN = Object.fromEntries(NHOM.map(([k, t]) => [k, t]));
const MAU = Object.fromEntries(NHOM.map(([k, , m]) => [k, m]));
const MAU_TONG = '#14213A';
const MANG = [['*', 'Tổng thể'], ['live', 'LIVE'], ['video', 'Video'], ['the', 'Trưng bày'], ['khac', 'Chưa rõ nguồn']];
const TEN_MANG = Object.fromEntries(MANG);
const MAU_MANG = { live: '#D6006C', video: '#3FB6A8', the: '#CBA45A', khac: '#A7B0BF' };
const CHI_SO = [['dt', 'Doanh thu'], ['don', 'Đơn hợp lệ'], ['sl', 'Sản phẩm bán'], ['aov', 'Giá TB / đơn']];
const MAU_NGANH = { 'Nón bảo hiểm': '#14213A', 'Nón vải': '#3FB6A8', 'Phụ kiện': '#CBA45A', '?': '#A7B0BF' };
const MAU_SS = [
  ['', 'Tự chọn nhóm'],
  ['CH,KENH', 'Cửa hàng ↔ Kênh công ty'],
  ['CH,DOISALE', 'Cửa hàng ↔ Đội sale'],
  ['CH,KENH,DOISALE,KOL', 'Nội bộ ↔ Kênh ngoài'],
  ['KENH,KOL', 'Kênh công ty ↔ Nhà sáng tạo ngoài'],
  [NHOM.map((x) => x[0]).join(','), 'Tất cả nhóm'],
];
const RONG = { dt: 0, sl: 0, don: 0, huy: 0, so_id: 0, dt_gt: 0, so_ma: 0 };
const LS = 'tt_ss_cfg';
const docCfg = () => { try { return JSON.parse(localStorage.getItem(LS) || 'null') || {}; } catch { return {}; } };
const ghiCfg = (c) => { try { localStorage.setItem(LS, JSON.stringify(c)); } catch { /* bỏ qua */ } };

// nhớ trong phiên theo bộ tham số + phiên bản dữ liệu TikTok
const nho = new Map();

const ngan = (s) => (s ? String(s).slice(8, 10) + '/' + String(s).slice(5, 7) : '');
const congNgay = (s, n) => { const d = new Date(s + 'T00:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const soTo = (v) => (v == null ? 0 : Number(v) || 0);
const oBang = (r) => ({ dt: soTo(r[2]), sl: soTo(r[3]), don: soTo(r[4]), huy: soTo(r[5]), so_id: soTo(r[6]), dt_gt: soTo(r[7]), so_ma: soTo(r[8]) });
const giaTri = (o, cs) => (cs === 'aov' ? (o.don ? o.dt / o.don : 0) : o[cs] || 0);
const dinhSo = (cs) => (v) => (cs === 'dt' || cs === 'aov' ? tien(v) : fmt(Math.round(v)));

function Cham({ g, mau }) { return <i className="tss-cham" style={{ background: mau || MAU[g] || MAU_TONG }} />; }

export default function TtSoSanh({ loc, phienBan, apiXong, chonNb, Anh }) {
  const { user, baoToast } = useApp();
  const cfg0 = useMemo(docCfg, []);
  const [chon, setChon] = useState(() => (Array.isArray(cfg0.chon) && cfg0.chon.length ? cfg0.chon : ['CH', 'KENH', 'DOISALE', 'KOL']));
  const [mang, setMang] = useState(cfg0.mang || '*');
  const [cs, setCs] = useState(cfg0.cs || 'dt');
  const [buoc, setBuoc] = useState(cfg0.buoc || '');
  const [hien, setHien] = useState(cfg0.hien || 'gt');   // gt = giá trị · tb = TB mỗi ngày · ty = tỷ trọng
  const [coTong, setCoTong] = useState(cfg0.coTong ?? false);
  useEffect(() => { ghiCfg({ chon, mang, cs, buoc, hien, coTong }); }, [chon, mang, cs, buoc, hien, coTong]);

  const nKy = soNgayKy(loc.tu, loc.den);
  const p = useMemo(() => ({ tu: loc.tu, den: loc.den, ...(buoc && nKy > 1 ? { buoc } : {}), ...(loc.dm ? { dm: [loc.dm] } : {}) }), [loc.tu, loc.den, loc.dm, buoc, nKy]);
  const khoa = JSON.stringify(p);
  const [kq, setKq] = useState(() => nho.get(khoa)?.data || null);
  const [dang, setDang] = useState(false);
  const [loi, setLoi] = useState('');
  const dangKhoa = useRef('');
  useEffect(() => {
    const c = nho.get(khoa);
    if (c) { setKq(c.data); setLoi(''); }
    if (!apiXong || (c && c.pb === phienBan)) return undefined;
    let huy = false;
    dangKhoa.current = khoa;
    setDang(true);
    sb.rpc('fn_tt_so_sanh', { p_token: user.token, p_loc: p }).then(({ data, error }) => {
      if (huy || dangKhoa.current !== khoa) return;
      setDang(false);
      if (error) { setLoi(error.message); return; }
      nho.set(khoa, { data, pb: phienBan }); setLoi(''); setKq(data);
    });
    return () => { huy = true; };
  }, [khoa, p, phienBan, apiXong, user.token]);

  // ---------- dựng chỉ mục ----------
  const X = useMemo(() => {
    if (!kq) return null;
    const S = new Map(); for (const [g, k, m, dt, sl, don] of kq.s || []) S.set(g + '|' + k + '|' + m, { dt: soTo(dt), sl: soTo(sl), don: soTo(don) });
    const T = new Map(); for (const r of kq.tong || []) T.set(r[0] + '|' + r[1], oBang(r));
    const P = new Map(); for (const r of kq.truoc || []) P.set(r[0] + '|' + r[1], oBang(r));
    const G = new Map(); for (const [g, m, h, dt, sl] of kq.gio || []) G.set(g + '|' + m + '|' + h, { dt: soTo(dt), sl: soTo(sl) });
    const N = new Map(); for (const [g, m, ng, dt, sl] of kq.nganh || []) { const k = g + '|' + m; if (!N.has(k)) N.set(k, []); N.get(k).push({ ng, dt: soTo(dt), sl: soTo(sl) }); }
    const co = new Set([...T.keys(), ...P.keys()].map((k) => k.split('|')[0]).filter((g) => g !== '*'));
    return { S, T, P, G, N, co, ky: kq.ky || [], n: soNgayKy(kq.tu, kq.den) };
  }, [kq]);
  const lay = (map, g, m = mang) => map?.get(g + '|' + m) || RONG;

  const chonCo = useMemo(() => NHOM.map((x) => x[0]).filter((g) => chon.includes(g)), [chon]);
  const doiNhom = (g) => setChon((a) => (a.includes(g) ? (a.length > 1 ? a.filter((x) => x !== g) : a) : [...a, g]));
  const mauSS = MAU_SS.find(([k]) => k === [...chonCo].join(','))?.[0] ?? '';
  const n = X?.n || nKy;
  const bThuc = kq?.buoc || 'ngay';

  // ---------- nhãn trục thời gian ----------
  const nhanX = (k, du) => {
    if (bThuc === 'gio') return du ? `${+k}h–${+k + 1}h` : `${+k}h`;
    if (bThuc === 'tuan') {
      if (!du) return 'T ' + ngan(k);
      const cuoi = congNgay(k, 6) > kq.den ? kq.den : congNgay(k, 6);
      const dau = k < kq.tu ? kq.tu : k;
      return `Tuần ${ngan(dau)}–${ngan(cuoi)}`;
    }
    if (bThuc === 'thang') return du ? `Tháng ${k.slice(5, 7)}/${k.slice(0, 4)}` : `Th ${k.slice(5, 7)}/${k.slice(2, 4)}`;
    return du ? ngayVN(k) : ngan(k);
  };

  // ---------- chuỗi biểu đồ ----------
  const hienThuc = cs === 'aov' && hien === 'ty' ? 'gt' : hien;
  const chuoi = useMemo(() => {
    if (!X) return [];
    const val = (g, k, nNgay) => {
      const o = X.S.get(g + '|' + k + '|' + mang) || RONG;
      let v = giaTri(o, cs);
      if (hienThuc === 'tb' && cs !== 'aov') v /= Math.max(1, nNgay);
      if (hienThuc === 'ty') { const t = giaTri(X.S.get('*|' + k + '|' + mang) || RONG, cs); v = t > 0 ? (v / t) * 100 : 0; }
      return v;
    };
    const ds = chonCo.map((g) => ({ k: g, ten: TEN[g], mau: MAU[g], y: X.ky.map(([k, nn]) => val(g, k, nn)) }));
    if (coTong && hienThuc !== 'ty') ds.push({ k: '*', ten: 'Toàn shop', mau: MAU_TONG, net: true, y: X.ky.map(([k, nn]) => val('*', k, nn)) });
    return ds;
  }, [X, chonCo, mang, cs, hienThuc, coTong]);
  const dinhDangBd = (v) => (hienThuc === 'ty' ? v.toLocaleString('vi', { maximumFractionDigits: 1 }) + '%'
    : cs === 'dt' || cs === 'aov' ? tien(v) : hienThuc === 'tb' ? v.toLocaleString('vi', { maximumFractionDigits: v >= 10 ? 0 : 1 }) : fmt(Math.round(v)));

  // ---------- điểm nhấn tự rút ----------
  const diem = useMemo(() => {
    if (!X) return [];
    const out = [];
    const tM = lay(X.T, '*').dt, tM0 = lay(X.P, '*').dt;
    const ds = chonCo.map((g) => ({ g, a: lay(X.T, g), b: lay(X.P, g) })).filter((x) => x.a.dt > 0 || x.b.dt > 0);
    if (!ds.length) return out;
    const dau = [...ds].sort((x, y) => y.a.dt - x.a.dt)[0];
    out.push({ g: dau.g, txt: <>{TEN[dau.g]} dẫn đầu {mang === '*' ? '' : TEN_MANG[mang] + ' '}với <b>{tien(dau.a.dt)}</b> — chiếm <b>{pctTxt(dau.a.dt, tM)}</b> doanh thu {mang === '*' ? 'toàn shop' : TEN_MANG[mang]}{tM0 > 0 && dau.b.dt > 0 ? <> (kỳ trước {pctTxt(dau.b.dt, tM0)})</> : null}.</> });
    const coTL = ds.filter((x) => x.b.dt > 0 && x.a.dt + x.b.dt >= 2e6).map((x) => ({ ...x, tl: tyLe(x.a.dt, x.b.dt) }));
    if (coTL.length) {
      const len = [...coTL].sort((x, y) => y.tl - x.tl)[0];
      const xuong = [...coTL].sort((x, y) => x.tl - y.tl)[0];
      if (len.tl > 0.5) out.push({ g: len.g, txt: <>Tăng mạnh nhất: <b>{TEN[len.g]}</b> <Lech moi={len.a.dt} cu={len.b.dt} /> — từ {tien(len.b.dt)} lên {tien(len.a.dt)}.</> });
      if (xuong.tl < -0.5 && xuong.g !== len.g) out.push({ g: xuong.g, txt: <>Giảm nhiều nhất: <b>{TEN[xuong.g]}</b> <Lech moi={xuong.a.dt} cu={xuong.b.dt} /> — từ {tien(xuong.b.dt)} xuống {tien(xuong.a.dt)}.</> });
    }
    if (mang === '*') {
      const chu = ds.filter((x) => x.a.dt > 0).map((x) => {
        const m = ['live', 'video', 'the'].map((k) => [k, lay(X.T, x.g, k).dt]).sort((u, v) => v[1] - u[1])[0];
        return m[1] > 0 ? { g: x.g, k: m[0], ty: pct(m[1], x.a.dt) } : null;
      }).filter(Boolean);
      if (chu.length) out.push({ txt: <>Mảng bán chính: {chu.map((c, i) => <span key={c.g}>{i ? ' · ' : ''}<Cham g={c.g} />{TEN[c.g]} — <b>{TEN_MANG[c.k]} {c.ty.toLocaleString('vi')}%</b></span>)}.</> });
    }
    const ns = ds.filter((x) => x.a.so_id >= 2 && x.a.dt > 0).map((x) => ({ ...x, v: x.a.dt / x.a.so_id / n }));
    if (ns.length > 1) {
      const t = [...ns].sort((u, v) => v.v - u.v)[0];
      out.push({ g: t.g, txt: <>Năng suất cao nhất: mỗi ID có bán của <b>{TEN[t.g]}</b> làm ra TB <b>{tien(t.v)}/ngày</b> ({fmt(t.a.so_id)} ID).</> });
    }
    const gio = ds.filter((x) => x.a.dt > 0).sort((u, v) => v.a.dt - u.a.dt).slice(0, 3).map((x) => {
      let bh = -1, bv = 0; for (let h = 0; h < 24; h++) { const v = X.G.get(x.g + '|' + mang + '|' + h)?.dt || 0; if (v > bv) { bv = v; bh = h; } }
      return bh >= 0 ? { g: x.g, h: bh } : null;
    }).filter(Boolean);
    if (gio.length) out.push({ txt: <>Giờ bán mạnh nhất: {gio.map((c, i) => <span key={c.g}>{i ? ' · ' : ''}<Cham g={c.g} />{TEN[c.g]} <b>{c.h}h–{c.h + 1}h</b></span>)}.</> });
    if (mang === '*' || mang === 'live' || mang === 'video') {
      const gtTy = ds.filter((x) => x.a.dt > 0 && x.a.dt_gt > 0).sort((u, v) => v.a.dt_gt / v.a.dt - u.a.dt_gt / u.a.dt)[0];
      if (gtTy) out.push({ g: gtTy.g, txt: <>Mua gián tiếp (xem LIVE / video rồi mua sau) cao nhất ở <b>{TEN[gtTy.g]}</b>: <b>{pctTxt(gtTy.a.dt_gt, gtTy.a.dt)}</b> doanh thu nhóm.</> });
    }
    return out;
  }, [X, chonCo, mang, n]);   // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- xuất Excel ----------
  const xuat = async () => {
    if (!X) return;
    const [{ excelBlob }] = await Promise.all([import('../lib/bao-cao/excel.js')]);
    const moTa = `Kỳ ${ngayVN(kq.tu)} – ${ngayVN(kq.den)} (${n} ngày) · so với ${ngayVN(kq.tu_truoc)} – ${ngayVN(kq.den_truoc)} · Mảng: ${TEN_MANG[mang]}${loc.dm ? ' · Loại hàng: ' + loc.dm : ''}`;
    const nhomRows = [...chonCo, '*'].map((g) => { const a = lay(X.T, g), b = lay(X.P, g); return {
      ten: g === '*' ? 'Toàn shop' : TEN[g], dt: a.dt, dt_n: a.dt / n, ty: g === '*' ? 1 : (lay(X.T, '*').dt ? a.dt / lay(X.T, '*').dt : 0), dt0: b.dt,
      tl: b.dt ? (a.dt - b.dt) / b.dt : null, don: a.don, don_n: a.don / n, sl: a.sl, sl_n: a.sl / n, aov: a.don ? a.dt / a.don : 0,
      id: a.so_id, dt_id: a.so_id ? a.dt / a.so_id : 0, huy: a.huy, gt: a.dt ? a.dt_gt / a.dt : 0 }; });
    const thoiGian = X.ky.map(([k, nn]) => { const r = { k: nhanX(k, true), n: nn }; for (const g of [...chonCo, '*']) { const o = X.S.get(g + '|' + k + '|' + mang) || RONG; r[g + '_dt'] = o.dt; r[g + '_don'] = o.don; r[g + '_sl'] = o.sl; } return r; });
    const idRows = (kq.id || []).filter((r) => chonCo.includes(r.g)).map((r) => { const a = r.a?.[mang] || [0, 0, 0], b = r.b?.[mang] || [0, 0, 0];
      return { nb: r.nb, ten: r.ten || '', nhom: TEN[r.g] || r.g, ch: r.ten_ch || '', kv: r.kv || '', dt: soTo(a[0]), dt_n: soTo(a[0]) / n, dt0: soTo(b[0]), don: soTo(a[2]), sl: soTo(a[1]) }; })
      .filter((r) => r.dt || r.dt0).sort((x, y) => y.dt - x.dt);
    const spRows = (kq.sp || []).filter((r) => r[1] === mang && (chonCo.includes(r[0]) || r[0] === '*')).map((r) => ({ nhom: r[0] === '*' ? 'Toàn shop' : TEN[r[0]], ma: r[2], ten: r[3], dt: soTo(r[4]), sl: soTo(r[5]), sl_n: soTo(r[5]) / n }));
    const blob = await excelBlob([
      { ten: 'So sánh nhóm', tieuDe: 'TikTok Shop — So sánh kênh theo nhóm người bán', ghiChu: moTa, dong: nhomRows,
        cot: [{ ten: 'Nhóm', k: 'ten', w: 24 }, { ten: 'Doanh thu', k: 'dt', kieu: 'tien', w: 16 }, { ten: 'DT TB / ngày', k: 'dt_n', kieu: 'tien', w: 14 },
          { ten: 'Tỷ trọng', k: 'ty', kieu: 'pt', w: 10 }, { ten: 'DT kỳ trước', k: 'dt0', kieu: 'tien', w: 16 }, { ten: '▲▼ so kỳ trước', k: 'tl', kieu: 'pt', w: 12 },
          { ten: 'Đơn hợp lệ', k: 'don', kieu: 'so' }, { ten: 'Đơn TB / ngày', k: 'don_n', kieu: 'thap' }, { ten: 'Sản phẩm', k: 'sl', kieu: 'so' }, { ten: 'SP TB / ngày', k: 'sl_n', kieu: 'thap' },
          { ten: 'Giá TB / đơn', k: 'aov', kieu: 'tien' }, { ten: 'ID có bán', k: 'id', kieu: 'so' }, { ten: 'DT / ID', k: 'dt_id', kieu: 'tien' },
          { ten: 'Đơn huỷ', k: 'huy', kieu: 'so' }, { ten: 'Tỷ lệ gián tiếp', k: 'gt', kieu: 'pt' }] },
      { ten: 'Theo thời gian', tieuDe: 'Diễn biến theo ' + ({ gio: 'giờ', ngay: 'ngày', tuan: 'tuần', thang: 'tháng' }[bThuc]), ghiChu: moTa, dong: thoiGian,
        cot: [{ ten: 'Kỳ', k: 'k', w: 22 }, { ten: 'Số ngày', k: 'n', kieu: 'so', w: 8 },
          ...[...chonCo, '*'].flatMap((g) => { const t = g === '*' ? 'Toàn shop' : TEN[g]; return [{ ten: t + ' · DT', k: g + '_dt', kieu: 'tien', w: 15 }, { ten: t + ' · Đơn', k: g + '_don', kieu: 'so', w: 10 }, { ten: t + ' · SP', k: g + '_sl', kieu: 'so', w: 10 }]; })] },
      { ten: 'Xếp hạng ID', tieuDe: 'Xếp hạng ID người bán', ghiChu: moTa, dong: idRows,
        cot: [{ ten: 'ID', k: 'nb', w: 24 }, { ten: 'Tên gọi', k: 'ten', w: 20 }, { ten: 'Nhóm', k: 'nhom', w: 18 }, { ten: 'Cửa hàng', k: 'ch', w: 24 }, { ten: 'Khu vực', k: 'kv', w: 20 },
          { ten: 'Doanh thu', k: 'dt', kieu: 'tien', w: 15 }, { ten: 'DT TB / ngày', k: 'dt_n', kieu: 'tien', w: 13 }, { ten: 'DT kỳ trước', k: 'dt0', kieu: 'tien', w: 15 },
          { ten: 'Đơn', k: 'don', kieu: 'so' }, { ten: 'Sản phẩm', k: 'sl', kieu: 'so' }] },
      { ten: 'Sản phẩm', tieuDe: 'Sản phẩm dẫn đầu theo nhóm (10 mã / nhóm)', ghiChu: moTa, dong: spRows,
        cot: [{ ten: 'Nhóm', k: 'nhom', w: 20 }, { ten: 'Mã', k: 'ma', w: 20 }, { ten: 'Tên sản phẩm', k: 'ten', w: 40 }, { ten: 'Doanh thu', k: 'dt', kieu: 'tien', w: 15 },
          { ten: 'Sản phẩm', k: 'sl', kieu: 'so' }, { ten: 'SP TB / ngày', k: 'sl_n', kieu: 'thap' }] },
    ]);
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `SoSanhKenh_TikTok_${kq.tu}_${kq.den}.xlsx`;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    baoToast('Đã xuất Excel — 4 trang theo đúng nhóm + mảng đang xem');
  };

  const tongNhom = useMemo(() => Object.fromEntries(NHOM.map(([g]) => [g, X ? (X.T.get(g + '|' + mang)?.dt || 0) : 0])), [X, mang]);
  const gomTheo = nKy === 1 ? [['gio', 'Giờ']] : [['ngay', 'Ngày'], ['tuan', 'Tuần'], ['thang', 'Tháng']];

  return (
    <div className="tss">
      {/* ===== hàng công cụ ===== */}
      <div className="tss-bar">
        <div className="tss-nhom" role="group" aria-label="Chọn nhóm để so sánh">
          {NHOM.map(([g, ten, mau]) => {
            const on = chon.includes(g); const coSo = X ? X.co.has(g) : true;
            return (
              <button key={g} className={'tss-chip' + (on ? ' on' : '') + (coSo ? '' : ' mo')} onClick={() => doiNhom(g)} aria-pressed={on}
                title={coSo ? (on ? 'Bấm để bỏ khỏi so sánh' : 'Bấm để thêm vào so sánh') : 'Khoảng ngày này nhóm chưa có đơn'}>
                <Cham mau={mau} />{ten}
              </button>);
          })}
          <button className="btn btn-ai tss-xl" onClick={xuat} disabled={!X}><IcDown /> Xuất Excel</button>
        </div>
        <div className="tss-bar-hang">
          <Sel value={mauSS} onChange={(v) => v && setChon(v.split(','))} placeholder="Mẫu so sánh" options={MAU_SS.map(([value, label]) => ({ value, label }))} />
          <div className="tss-seg" role="group" aria-label="Mảng">
            {MANG.map(([k, t]) => <button key={k} className={mang === k ? 'on' : ''} onClick={() => setMang(k)}>{k !== '*' && <i style={{ background: MAU_MANG[k] }} />}{t}</button>)}
          </div>
          <Sel value={cs} onChange={setCs} options={CHI_SO.map(([value, label]) => ({ value, label }))} />
          <div className="tss-seg" role="group" aria-label="Gom theo">
            {gomTheo.map(([k, t]) => <button key={k} className={bThuc === k ? 'on' : ''} disabled={nKy === 1 || (k === 'ngay' && nKy > 120)}
              title={k === 'ngay' && nKy > 120 ? 'Khoảng dài hơn 120 ngày — xem theo tuần / tháng' : undefined} onClick={() => setBuoc(k)}>{t}</button>)}
          </div>
          <div className="tss-seg" role="group" aria-label="Cách hiện số">
            {[['gt', 'Giá trị'], ['tb', 'TB / ngày'], ['ty', 'Tỷ trọng %']].map(([k, t]) => (
              <button key={k} className={hienThuc === k ? 'on' : ''} disabled={(k === 'ty' && cs === 'aov') || (k === 'tb' && cs === 'aov')}
                title={k === 'ty' ? 'Phần của từng nhóm trong toàn shop ở mỗi kỳ' : k === 'tb' ? 'Chia theo số ngày của từng kỳ — tuần / tháng lẻ ngày vẫn so được' : undefined}
                onClick={() => setHien(k)}>{t}</button>))}
          </div>
          <label className="tss-check"><input type="checkbox" checked={coTong} onChange={(e) => setCoTong(e.target.checked)} disabled={hienThuc === 'ty'} />Đường toàn shop</label>
        </div>
      </div>

      <div className="tss-ghi">
        {kq ? <>Kỳ này <b>{ngayVN(kq.tu)} – {ngayVN(kq.den)}</b> ({fmt(n)} ngày) · so với <b>{ngayVN(kq.tu_truoc)} – {ngayVN(kq.den_truoc)}</b>
          {loc.dm ? <> · loại hàng <b>{loc.dm}</b></> : null} · theo khoảng ngày + loại hàng ở thanh trên, không áp lọc kênh / người bán / trạng thái</> : 'Đang tính…'}
        {dang && <span className="odn-phu"> · {kq ? 'đang cập nhật số mới…' : 'đang tính (lần đầu có thể mất vài giây)…'}</span>}
      </div>
      {loi && <div className="odn-bao do"><IcAlert /> Không tải được: {loi}</div>}

      {!X ? <div className="odn-bang-khung"><div className="odn-trong">{dang ? 'Đang tính so sánh…' : 'Chưa có số liệu'}</div></div> : (<>
        {/* ===== thẻ từng nhóm ===== */}
        <div className="tss-the-ds">
          {chonCo.map((g) => <TheNhom key={g} g={g} a={lay(X.T, g)} b={lay(X.P, g)} tong={lay(X.T, '*')} n={n} mang={mang}
            mix={['live', 'video', 'the', 'khac'].map((k) => [k, lay(X.T, g, k).dt])} />)}
        </div>

        {/* NEW - 3.175.1: biểu đồ TỶ TRỌNG — vòng tròn (kỳ này) + cột 100% theo từng mảng, kỳ này cạnh kỳ trước */}
        <TyTrong X={X} chonCo={chonCo} mang={mang} cs={cs} kq={kq} />

        {diem.length > 0 && (
          <div className="tss-khung tss-diem">
            <div className="tss-khung-dau"><b>Điểm nhấn</b><span>tự rút từ số liệu kỳ này so với kỳ trước</span></div>
            <ul>{diem.map((d, i) => <li key={i}>{d.g ? <Cham g={d.g} /> : <i className="tss-cham trong" />}<span>{d.txt}</span></li>)}</ul>
          </div>
        )}

        {/* ===== diễn biến ===== */}
        <div className="tss-khung">
          <div className="tss-khung-dau"><b>{CHI_SO.find((x) => x[0] === cs)?.[1]} {mang === '*' ? '' : '· ' + TEN_MANG[mang] + ' '}theo {({ gio: 'giờ', ngay: 'ngày', tuan: 'tuần', thang: 'tháng' })[bThuc]}</b>
            <span>{hienThuc === 'ty' ? 'phần của từng nhóm trong toàn shop' : hienThuc === 'tb' ? 'trung bình mỗi ngày của từng kỳ' : 'tổng của từng kỳ'} · rê chuột xem từng nhóm</span></div>
          {chuoi.length ? <BieuDoDuong nhan={X.ky.map((x) => x[0])} chuoi={chuoi} dinhDang={dinhDangBd} nhanX={nhanX} aria="Diễn biến so sánh các nhóm người bán" />
            : <div className="odn-phu tts-khung-trong">Chưa chọn nhóm</div>}
          <div className="tss-chu-giai">{chuoi.map((c) => <span key={c.k}><i style={{ borderTopColor: c.mau, borderTopStyle: c.net ? 'dashed' : 'solid' }} />{c.ten}</span>)}</div>
        </div>

        <div className="tss-2">
          <MaTran X={X} chonCo={chonCo} lay={lay} n={n} />
          <KyTruoc X={X} chonCo={chonCo} lay={lay} kq={kq} n={n} mang={mang} />
        </div>
        <div className="tss-2">
          <GioBan X={X} chonCo={chonCo} mang={mang} />
          <NganhHang X={X} chonCo={chonCo} mang={mang} />
        </div>
        <NoiDung X={X} chonCo={chonCo} lay={lay} kq={kq} n={n} />
        <BangId kq={kq} chonCo={chonCo} mang={mang} n={n} chonNb={chonNb} tongNhom={tongNhom} />
        {chonCo.includes('CH') && <BangKv kq={kq} mang={mang} n={n} />}
        <SanPham kq={kq} chonCo={chonCo} mang={mang} n={n} Anh={Anh} />
      </>)}
    </div>
  );
}

/* ================= thẻ 1 nhóm ================= */
function TheNhom({ g, a, b, tong, n, mang, mix }) {
  const tongMix = mix.reduce((s, [, v]) => s + v, 0);
  return (
    <div className="tss-the" style={{ '--m': MAU[g] }}>
      <div className="tss-the-dau"><span><Cham g={g} />{TEN[g]}</span><em title={'Phần của nhóm trong ' + (mang === '*' ? 'toàn shop' : TEN_MANG[mang] + ' toàn shop')}>{pctTxt(a.dt, tong.dt)}</em></div>
      <div className="tss-the-so"><b>{tien(a.dt)}</b><Lech moi={a.dt} cu={b.dt} /></div>
      <div className="tss-the-phu">TB <b>{tbTien(a.dt, n)}</b>/ngày · kỳ trước {tien(b.dt)}</div>
      <div className="tss-the-luoi">
        <div><span>Đơn</span><b>{fmt(a.don)}</b><small>{tbN(a.don, n)}/ngày</small></div>
        <div><span>Sản phẩm</span><b>{fmt(a.sl)}</b><small>{tbN(a.sl, n)}/ngày</small></div>
        <div><span>Giá TB / đơn</span><b>{a.don ? tien(a.dt / a.don) : '—'}</b><small>{a.don ? (a.sl / a.don).toLocaleString('vi', { maximumFractionDigits: 2 }) + ' sp/đơn' : ''}</small></div>
        <div><span>ID có bán</span><b>{g === 'KHONG' ? '—' : fmt(a.so_id)}</b><small>{g !== 'KHONG' && a.so_id ? tien(a.dt / a.so_id) + '/ID' : ''}</small></div>
        <div><span>Huỷ</span><b>{fmt(a.huy)}</b><small>{pctTxt(a.huy, a.don + a.huy)} đơn đặt</small></div>
        <div><span>Gián tiếp</span><b>{pctTxt(a.dt_gt, a.dt)}</b><small>{tien(a.dt_gt)}</small></div>
      </div>
      {mang === '*' && tongMix > 0 && (<>
        <div className="tss-mix" title={mix.filter(([, v]) => v > 0).map(([k, v]) => `${TEN_MANG[k]} ${pctTxt(v, tongMix)}`).join(' · ')}>
          {mix.filter(([, v]) => v > 0).map(([k, v]) => <i key={k} style={{ width: (v / tongMix) * 100 + '%', background: MAU_MANG[k] }} />)}
        </div>
        <div className="tss-mix-ghi">{mix.filter(([, v]) => v > 0 && v / tongMix >= 0.03).map(([k, v]) => <span key={k}><i style={{ background: MAU_MANG[k] }} />{TEN_MANG[k]} {pctTxt(v, tongMix)}</span>)}</div>
      </>)}
    </div>
  );
}

/* ================= NEW - 3.175.1: TỶ TRỌNG CÁC NHÓM — vòng tròn + cột 100% ================= */
// Phần của từng nhóm trong TOÀN SHOP (khớp % trên thẻ nhóm). Nhóm không chọn gộp thành "Nhóm khác" (xám).
// Chỉ số theo ô Chỉ số (doanh thu / đơn / sản phẩm); "Giá TB / đơn" không cộng được nên vẽ theo doanh thu.
const MAU_KHAC = '#C9D2DC';
function phanChia(map, chonCo, m, k) {
  const tong = (map.get('*|' + m) || RONG)[k] || 0;
  const ds = chonCo.map((g) => ({ g, ten: TEN[g], mau: MAU[g], v: (map.get(g + '|' + m) || RONG)[k] || 0 }));
  const conLai = Math.max(0, tong - ds.reduce((s, x) => s + x.v, 0));
  if (tong > 0 && conLai / tong >= 0.002) ds.push({ g: '_', ten: 'Nhóm khác', mau: MAU_KHAC, v: conLai });
  return { tong, ds: ds.map((x) => ({ ...x, ty: tong > 0 ? x.v / tong : 0 })) };
}
function TyTrong({ X, chonCo, mang, cs, kq }) {
  const k = cs === 'aov' ? 'dt' : cs;
  const tenCs = { dt: 'doanh thu', don: 'đơn hợp lệ', sl: 'sản phẩm bán' }[k];
  const dd = (v) => (k === 'dt' ? tien(v) : fmt(Math.round(v)));
  const nay = phanChia(X.T, chonCo, mang, k);
  const truoc = phanChia(X.P, chonCo, mang, k);
  const [tro, setTro] = useState(null);
  // ---- vòng tròn ----
  const R = 92, r0 = 58, C = 110;
  let goc = -Math.PI / 2;
  const lat = nay.ds.filter((x) => x.v > 0).map((x) => {
    const a0 = goc; const a1 = goc + x.ty * Math.PI * 2; goc = a1;
    return { ...x, a0, a1 };
  });
  const cung = (a0, a1, ra, rb) => {
    const gap = lat.length > 1 ? 0.012 : 0;
    const b0 = a0 + gap, b1 = Math.max(b0 + 0.0001, a1 - gap);
    if (b1 - b0 >= Math.PI * 2 - 0.001) {   // 1 nhóm chiếm trọn: vẽ 2 nửa
      return cung(b0, b0 + Math.PI, ra, rb) + ' ' + cung(b0 + Math.PI, b0 + Math.PI * 2 - 0.0001, ra, rb);
    }
    const lon = b1 - b0 > Math.PI ? 1 : 0;
    const p = (a, rr) => `${(C + rr * Math.cos(a)).toFixed(2)} ${(C + rr * Math.sin(a)).toFixed(2)}`;
    return `M ${p(b0, ra)} A ${ra} ${ra} 0 ${lon} 1 ${p(b1, ra)} L ${p(b1, rb)} A ${rb} ${rb} 0 ${lon} 0 ${p(b0, rb)} Z`;
  };
  const dang = lat.find((x) => x.g === tro);
  const truocCua = (g) => truoc.ds.find((x) => x.g === g);
  const diemPt = (a, b) => { const v = (a - b) * 100; if (Math.abs(v) < 0.05) return <span className="tts-lech bang">= 0</span>;
    return <span className={'tts-lech ' + (v > 0 ? 'tang' : 'giam')} title="Đổi tỷ trọng so kỳ trước (điểm phần trăm)">{v > 0 ? '▲' : '▼'} {Math.abs(v).toLocaleString('vi', { maximumFractionDigits: 1 })} điểm</span>; };
  // ---- cột 100% theo mảng: kỳ này | kỳ trước ----
  const cotMang = ['*', 'live', 'video', 'the'].map((m) => ({ m, a: phanChia(X.T, chonCo, m, k), b: phanChia(X.P, chonCo, m, k) }));
  const [troCot, setTroCot] = useState(null);
  const Cot = ({ pc, nho, khoa }) => (
    <div className={'tss-c100' + (nho ? ' nho' : '')}>
      {pc.tong > 0 ? pc.ds.filter((x) => x.v > 0).map((x, i, arr) => (
        <i key={x.g} style={{ height: x.ty * 100 + '%', background: x.mau, opacity: troCot && troCot.g !== x.g ? 0.35 : 1 }}
          className={(i === 0 ? 'dau' : '') + (i === arr.length - 1 ? ' cuoi' : '')}
          onMouseEnter={() => setTroCot({ ...x, khoa })} onMouseLeave={() => setTroCot(null)}>
          {!nho && x.ty >= 0.08 ? <span>{(x.ty * 100).toLocaleString('vi', { maximumFractionDigits: x.ty >= 0.1 ? 0 : 1 })}%</span> : null}
        </i>)) : <em>Chưa có</em>}
    </div>);
  return (
    <div className="tss-khung">
      <div className="tss-khung-dau"><b>Tỷ trọng {tenCs} theo nhóm</b>
        <span>phần của từng nhóm trong toàn shop · kỳ này {ngan(kq.tu)}–{ngan(kq.den)} so với kỳ trước {ngan(kq.tu_truoc)}–{ngan(kq.den_truoc)}{cs === 'aov' ? ' · giá TB / đơn không cộng được nên vẽ theo doanh thu' : ''}</span></div>
      <div className="tss-tt">
        <div className="tss-vong">
          <svg viewBox="0 0 220 220" width="220" height="220" role="img" aria-label={`Tỷ trọng ${tenCs} ${mang === '*' ? 'tổng thể' : TEN_MANG[mang]} theo nhóm`}>
            {lat.length === 0 && <circle cx={C} cy={C} r={(R + r0) / 2} fill="none" stroke="#EEF1F4" strokeWidth={R - r0} />}
            {lat.map((x) => (
              <path key={x.g} d={cung(x.a0, x.a1, tro === x.g ? R + 5 : R, r0)} fill={x.mau} opacity={tro && tro !== x.g ? 0.4 : 1}
                onMouseEnter={() => setTro(x.g)} onMouseLeave={() => setTro(null)} style={{ transition: 'opacity .16s, d .16s' }}>
                <title>{`${x.ten}: ${dd(x.v)} · ${pctTxt(x.v, nay.tong)}`}</title></path>))}
            <text x={C} y={C - 10} textAnchor="middle" className="tss-vong-nhan">{dang ? dang.ten : mang === '*' ? 'Toàn shop' : TEN_MANG[mang]}</text>
            <text x={C} y={C + 14} textAnchor="middle" className="tss-vong-so">{dang ? (dang.ty * 100).toLocaleString('vi', { maximumFractionDigits: 1 }) + '%' : dd(nay.tong)}</text>
            <text x={C} y={C + 32} textAnchor="middle" className="tss-vong-phu">{dang ? dd(dang.v) : tenCs}</text>
          </svg>
        </div>
        <div className="tss-tt-ds">
          {nay.ds.map((x) => { const t = truocCua(x.g); return (
            <div key={x.g} className={'tss-tt-dong' + (tro === x.g ? ' on' : '')} onMouseEnter={() => setTro(x.g)} onMouseLeave={() => setTro(null)}>
              <span className="tss-tt-ten"><Cham mau={x.mau} />{x.ten}</span>
              <span className="tss-tt-thanh"><i style={{ width: x.ty * 100 + '%', background: x.mau }} /></span>
              <b className="tss-tt-pt">{(x.ty * 100).toLocaleString('vi', { maximumFractionDigits: 1 })}%</b>
              <span className="tss-tt-so">{dd(x.v)}</span>
              <span className="tss-tt-lech">{t ? diemPt(x.ty, t.ty) : <span className="tts-lech moi">mới</span>}<small>trước {t ? (t.ty * 100).toLocaleString('vi', { maximumFractionDigits: 1 }) + '%' : '0%'}</small></span>
            </div>); })}
        </div>
        <div className="tss-cot-khung">
          <div className="tss-cot-ds">
            {cotMang.map(({ m, a, b }) => (
              <div key={m} className={'tss-cot-cap' + (m === mang ? ' on' : '')}>
                <div className="tss-cot-hai"><Cot pc={a} khoa={m + '|nay'} /><Cot pc={b} nho khoa={m + '|truoc'} /></div>
                <div className="tss-cot-ten"><b>{m === '*' ? 'Tổng thể' : TEN_MANG[m]}</b><small>{dd(a.tong)}</small></div>
              </div>))}
          </div>
          <div className="tss-cot-ghi">{troCot ? <><Cham mau={troCot.mau} /><b>{troCot.ten}</b> · {TEN_MANG[troCot.khoa.split('|')[0]]} · {troCot.khoa.endsWith('truoc') ? 'kỳ trước' : 'kỳ này'}: <b>{(troCot.ty * 100).toLocaleString('vi', { maximumFractionDigits: 1 })}%</b> ({dd(troCot.v)})</>
            : <>Mỗi mảng: cột to = kỳ này, cột nhỏ = kỳ trước · rê chuột vào từng khúc để xem số</>}</div>
        </div>
      </div>
    </div>
  );
}

/* ================= ma trận nhóm × mảng ================= */
function MaTran({ X, chonCo, lay, n }) {
  const [kieu, setKieu] = useState('nhom');   // nhom = cơ cấu trong nhóm (theo hàng) · mang = thị phần trong mảng (theo cột)
  const cot = ['live', 'video', 'the', 'khac', '*'];
  const hang = [...chonCo, '*'];
  return (
    <div className="tss-khung">
      <div className="tss-khung-dau"><b>Nhóm × mảng</b>
        <div className="tss-seg nho">{[['nhom', 'Cơ cấu trong nhóm'], ['mang', 'Thị phần trong mảng']].map(([k, t]) => <button key={k} className={kieu === k ? 'on' : ''} onClick={() => setKieu(k)}>{t}</button>)}</div></div>
      <div className="tss-cuon">
        <table className="tss-bang tss-mt">
          <thead><tr><th>Nhóm</th>{cot.map((m) => <th key={m} className="g">{m === '*' ? 'Tổng' : <><i className="tss-cham" style={{ background: MAU_MANG[m] }} />{({ live: 'LIVE', video: 'Video', the: 'Trưng bày', khac: 'Chưa rõ' })[m]}</>}</th>)}</tr></thead>
          <tbody>{hang.map((g) => (
            <tr key={g} className={g === '*' ? 'tong' : ''}>
              <td>{g === '*' ? <b>Tổng</b> : <><Cham g={g} />{TEN[g]}</>}</td>
              {cot.map((m) => {
                const v = lay(X.T, g, m).dt, v0 = lay(X.P, g, m).dt;
                const mau = kieu === 'nhom' ? lay(X.T, g, '*').dt : lay(X.T, '*', m).dt;
                const ty = mau > 0 ? v / mau : 0;
                const to = m !== '*' && g !== '*' && ty > 0;
                return (
                  <td key={m} className="g tss-o" style={to ? { background: `rgba(30,95,99,${(0.08 + ty * 0.62).toFixed(3)})`, color: ty > 0.5 ? '#fff' : undefined } : undefined}
                    title={`${g === '*' ? 'Toàn shop' : TEN[g]} · ${m === '*' ? 'tổng' : TEN_MANG[m]}: ${tien(v)} (TB ${tbTien(v, n)}/ngày) · kỳ trước ${tien(v0)}`}>
                    <b>{v ? tien(v) : '—'}</b>{v > 0 && m !== '*' && <small>{pctTxt(v, mau)}</small>}{m === '*' && v > 0 && <small><Lech moi={v} cu={v0} /></small>}
                  </td>);
              })}
            </tr>))}</tbody>
        </table>
      </div>
      <div className="odn-phu">{kieu === 'nhom' ? 'Mỗi hàng cộng = 100%: nhóm đó bán qua mảng nào nhiều nhất.' : 'Mỗi cột: nhóm nào nắm phần lớn của mảng đó trong toàn shop.'} Ô càng đậm tỷ lệ càng cao.</div>
    </div>
  );
}

/* ================= kỳ này vs kỳ trước ================= */
function KyTruoc({ X, chonCo, lay, kq, n, mang }) {
  const ds = chonCo.map((g) => ({ g, a: lay(X.T, g).dt, b: lay(X.P, g).dt }));
  const max = Math.max(1, ...ds.flatMap((x) => [x.a, x.b]));
  return (
    <div className="tss-khung">
      <div className="tss-khung-dau"><b>Kỳ này so với kỳ trước</b><span>doanh thu {mang === '*' ? '' : TEN_MANG[mang] + ' '}· {ngan(kq.tu)}–{ngan(kq.den)} so với {ngan(kq.tu_truoc)}–{ngan(kq.den_truoc)}</span></div>
      <div className="tss-kt">{ds.map((x) => (
        <div key={x.g} className="tss-kt-dong">
          <div className="tss-kt-ten"><Cham g={x.g} />{TEN[x.g]}<Lech moi={x.a} cu={x.b} /></div>
          <div className="tss-kt-thanh"><i style={{ width: (x.a / max) * 100 + '%', background: MAU[x.g] }} /><b>{tien(x.a)}</b><small>TB {tbTien(x.a, n)}/ngày</small></div>
          <div className="tss-kt-thanh cu"><i style={{ width: (x.b / max) * 100 + '%', background: MAU[x.g] }} /><b>{tien(x.b)}</b><small>kỳ trước</small></div>
        </div>))}</div>
    </div>
  );
}

/* ================= giờ bán từng nhóm ================= */
function GioBan({ X, chonCo, mang }) {
  return (
    <div className="tss-khung">
      <div className="tss-khung-dau"><b>Giờ bán trong ngày</b><span>doanh thu theo giờ đặt đơn · mỗi nhóm tự so với giờ mạnh nhất của chính nó</span></div>
      <div className="tss-gio-ds">{chonCo.map((g) => {
        const v = Array.from({ length: 24 }, (_, h) => X.G.get(g + '|' + mang + '|' + h)?.dt || 0);
        const max = Math.max(...v); const dinh = max > 0 ? v.indexOf(max) : -1;
        return (
          <div key={g} className="tss-gio">
            <div className="tss-gio-ten"><Cham g={g} />{TEN[g]}{dinh >= 0 && <small>mạnh nhất {dinh}h–{dinh + 1}h</small>}</div>
            <div className="tss-gio-cot">{v.map((x, h) => <i key={h} title={`${h}h–${h + 1}h: ${tien(x)}`} style={{ height: Math.max(2, max ? (x / max) * 100 : 0) + '%', background: x ? MAU[g] : '#E6E9EE' }} />)}</div>
          </div>);
      })}</div>
      <div className="tss-gio-truc"><span>0h</span><span>6h</span><span>12h</span><span>18h</span><span>24h</span></div>
    </div>
  );
}

/* ================= cơ cấu ngành hàng ================= */
function NganhHang({ X, chonCo, mang }) {
  const hang = [...chonCo, '*'];
  const ten = (s) => (s === '?' ? 'Chưa rõ' : s);
  const tatCa = [...new Set(hang.flatMap((g) => (X.N.get(g + '|' + mang) || []).map((x) => x.ng)))].sort((a, b) => (a === '?') - (b === '?') || a.localeCompare(b));
  return (
    <div className="tss-khung">
      <div className="tss-khung-dau"><b>Cơ cấu ngành hàng</b><span>tỷ trọng doanh thu từng ngành trong mỗi nhóm</span></div>
      <div className="tss-ng-ds">{hang.map((g) => {
        const ds = X.N.get(g + '|' + mang) || []; const t = ds.reduce((s, x) => s + x.dt, 0);
        return (
          <div key={g} className="tss-ng">
            <div className="tss-ng-ten">{g === '*' ? <b>Toàn shop</b> : <><Cham g={g} />{TEN[g]}</>}</div>
            <div className="tss-ng-thanh" title={ds.map((x) => `${ten(x.ng)} ${pctTxt(x.dt, t)} · ${tien(x.dt)}`).join('\n')}>
              {t > 0 ? tatCa.map((k) => { const x = ds.find((y) => y.ng === k); return x && x.dt > 0 ? <i key={k} style={{ width: (x.dt / t) * 100 + '%', background: MAU_NGANH[k] || '#A7B0BF' }}>{x.dt / t >= 0.12 ? pctTxt(x.dt, t) : ''}</i> : null; }) : <em>Chưa có đơn</em>}
            </div>
          </div>);
      })}</div>
      <div className="tss-chu-giai">{tatCa.map((k) => <span key={k}><i style={{ borderTopColor: MAU_NGANH[k] || '#A7B0BF' }} />{ten(k)}</span>)}</div>
    </div>
  );
}

/* ================= hiệu quả LIVE & video ================= */
function NoiDung({ X, chonCo, lay, kq, n }) {
  const nd = kq.nd || {};
  const rows = [...chonCo.filter((g) => g !== 'KHONG'), '*'].map((g) => {
    const o = nd[g] || {}; const lv = lay(X.T, g, 'live'), lv0 = lay(X.P, g, 'live'), vd = lay(X.T, g, 'video'), vd0 = lay(X.P, g, 'video');
    return { g, ph: o.so_phien || 0, ph0: o.so_phien0 || 0, dl: lv.dt, dl0: lv0.dt, vdn: o.so_video || 0, vdn0: o.so_video0 || 0, dv: vd.dt, dv0: vd0.dt, xem: o.xem || 0 };
  });
  const coXem = rows.some((r) => r.xem > 0);
  return (
    <div className="tss-khung">
      <div className="tss-khung-dau"><b>Hiệu quả LIVE & video</b><span>phiên LIVE / lượt xem lấy từ thống kê TikTok · doanh thu tính từ đơn · video = video có đơn trong kỳ</span></div>
      <div className="tss-cuon">
        <table className="tss-bang">
          <thead><tr><th>Nhóm</th><th className="g">Phiên LIVE</th><th className="so">DT LIVE</th><th className="so">DT / ngày</th><th className="so">DT / phiên</th>
            <th className="g">Video có đơn</th><th className="so">DT video</th><th className="so">DT / ngày</th><th className="so">DT / video</th>{coXem && <th className="g">Người xem LIVE</th>}</tr></thead>
          <tbody>{rows.map((r) => (
            <tr key={r.g} className={r.g === '*' ? 'tong' : ''}>
              <td>{r.g === '*' ? <b>Tổng</b> : <><Cham g={r.g} />{TEN[r.g]}</>}</td>
              <td className="g">{fmt(r.ph)}<small> <Lech moi={r.ph} cu={r.ph0} /></small></td>
              <td className="so"><b>{tien(r.dl)}</b> <Lech moi={r.dl} cu={r.dl0} /></td><td className="so">{tbTien(r.dl, n)}</td>
              <td className="so">{r.ph ? tien(r.dl / r.ph) : '—'}<small className="tss-nho">{r.ph0 ? 'trước ' + tien(r.dl0 / r.ph0) : ''}</small></td>
              <td className="g">{fmt(r.vdn)}<small> <Lech moi={r.vdn} cu={r.vdn0} /></small></td>
              <td className="so"><b>{tien(r.dv)}</b> <Lech moi={r.dv} cu={r.dv0} /></td><td className="so">{tbTien(r.dv, n)}</td>
              <td className="so">{r.vdn ? tien(r.dv / r.vdn) : '—'}<small className="tss-nho">{r.vdn0 ? 'trước ' + tien(r.dv0 / r.vdn0) : ''}</small></td>
              {coXem && <td className="g">{r.xem ? fmt(r.xem) : '—'}</td>}
            </tr>))}</tbody>
        </table>
      </div>
      <div className="odn-phu">Phiên LIVE đếm cả phiên chưa ra đơn. TikTok chỉ trả số người xem cho tài khoản của shop nên các nhóm khác để trống.</div>
    </div>
  );
}

/* ================= xếp hạng ID ================= */
function BangId({ kq, chonCo, mang, n, chonNb, tongNhom }) {
  const [q, setQ] = useState('');
  const rows0 = useMemo(() => (kq.id || []).filter((r) => chonCo.includes(r.g)).map((r) => {
    const a = r.a?.[mang] || [0, 0, 0], b = r.b?.[mang] || [0, 0, 0];
    const l = (k) => soTo(r.a?.[k]?.[0]);
    return { nb: r.nb, ten: r.ten || '', g: r.g, ten_g: TEN[r.g], ch: r.ten_ch || '', kv: r.kv || '', dt: soTo(a[0]), sl: soTo(a[1]), don: soTo(a[2]), dt0: soTo(b[0]),
      tl: soTo(b[0]) > 0 ? (soTo(a[0]) - soTo(b[0])) / soTo(b[0]) : soTo(a[0]) > 0 ? 9e9 : 0, ty: tongNhom[r.g] > 0 ? soTo(a[0]) / tongNhom[r.g] : 0,
      live: l('live'), video: l('video'), the: l('the') };
  }).filter((r) => r.dt > 0 || r.dt0 > 0), [kq, chonCo, mang, tongNhom]);
  const loc = useMemo(() => { const k = q.trim().toLowerCase(); return k ? rows0.filter((r) => [r.nb, r.ten, r.ch, r.kv].some((s) => String(s).toLowerCase().includes(k))) : rows0; }, [rows0, q]);
  const [rows, th] = useSap(loc, { k: 'dt', d: -1 });
  const [hien, chan] = useHienDan(rows, 100);
  const tong = loc.reduce((s, r) => ({ dt: s.dt + r.dt, dt0: s.dt0 + r.dt0, don: s.don + r.don, sl: s.sl + r.sl }), { dt: 0, dt0: 0, don: 0, sl: 0 });
  return (
    <div className="tss-khung">
      <div className="tss-khung-dau"><b>Xếp hạng ID người bán</b><span>{mang === '*' ? 'tổng thể' : 'mảng ' + TEN_MANG[mang]} · bấm 1 dòng xem chi tiết đơn của ID</span>
        <label className="tss-tim"><IcSearch /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm ID, tên gọi, cửa hàng, khu vực…" /></label></div>
      <div className="tss-cuon cao">
        <table className="tss-bang tss-bang-id">
          <thead><tr><th className="stt">#</th>{th('nb', 'ID người bán')}{th('ten_g', 'Nhóm')}{th('ch', 'Cửa hàng · khu vực')}{th('dt', 'Doanh thu', 'so')}
            <th className="so">DT / ngày</th>{th('tl', '▲▼ kỳ trước', 'g')}{th('ty', 'Tỷ trọng trong nhóm', 'g')}{th('don', 'Đơn', 'g')}{th('sl', 'SP', 'g')}<th>LIVE · Video · Trưng bày</th></tr></thead>
          <tbody>
            {hien.length === 0 ? <tr><td colSpan={11} className="odn-trong">Không có ID nào trong nhóm đang chọn.</td></tr> : hien.map((r, i) => {
              const t = r.live + r.video + r.the;
              return (
                <tr key={r.nb} className="bam" onClick={() => chonNb?.(r.nb)}>
                  <td className="stt">{i + 1}</td>
                  <td><div className="odn-ten">{r.ten || '@' + r.nb}</div>{r.ten && <div className="odn-phu">@{r.nb}</div>}</td>
                  <td><Cham g={r.g} />{r.ten_g}</td>
                  <td>{r.ch || <span className="odn-phu">—</span>}{r.kv && <div className="odn-phu">{r.kv}</div>}</td>
                  <td className="so"><b>{tien(r.dt)}</b></td><td className="so">{tbTien(r.dt, n)}</td>
                  <td className="g"><Lech moi={r.dt} cu={r.dt0} /></td>
                  <td className="g"><span className="tss-ty"><i style={{ width: Math.min(100, r.ty * 100) + '%', background: MAU[r.g] }} /></span>{(r.ty * 100).toLocaleString('vi', { maximumFractionDigits: 1 })}%</td>
                  <td className="g">{fmt(r.don)}</td><td className="g">{fmt(r.sl)}</td>
                  <td>{t > 0 ? <div className="tss-mix nho" title={`LIVE ${pctTxt(r.live, t)} · Video ${pctTxt(r.video, t)} · Trưng bày ${pctTxt(r.the, t)}`}>
                    {['live', 'video', 'the'].map((k) => r[k] > 0 && <i key={k} style={{ width: (r[k] / t) * 100 + '%', background: MAU_MANG[k] }} />)}</div> : <span className="odn-phu">—</span>}</td>
                </tr>);
            })}
            {loc.length > 0 && (
              <tr className="tong"><td className="stt" /><td><b>Tổng</b> <span className="odn-phu">{fmt(loc.length)} ID</span></td><td /><td />
                <td className="so"><b>{tien(tong.dt)}</b></td><td className="so"><b>{tbTien(tong.dt, n)}</b></td><td className="g"><Lech moi={tong.dt} cu={tong.dt0} /></td><td />
                <td className="g"><b>{fmt(tong.don)}</b></td><td className="g"><b>{fmt(tong.sl)}</b></td><td /></tr>)}
          </tbody>
        </table>
      </div>
      {chan}
    </div>
  );
}

/* ================= khu vực (nhóm Cửa hàng) ================= */
function BangKv({ kq, mang, n }) {
  const rows0 = useMemo(() => (kq.kv || []).filter((r) => r[1] === mang).map((r) => ({ kv: r[0], dt: soTo(r[2]), sl: soTo(r[3]), id: soTo(r[4]), dt0: soTo(r[5]),
    tl: soTo(r[5]) > 0 ? (soTo(r[2]) - soTo(r[5])) / soTo(r[5]) : 0 })).filter((r) => r.dt || r.dt0), [kq, mang]);
  const tong = rows0.reduce((s, r) => ({ dt: s.dt + r.dt, dt0: s.dt0 + r.dt0, sl: s.sl + r.sl, id: s.id + r.id }), { dt: 0, dt0: 0, sl: 0, id: 0 });
  const [rows, th] = useSap(rows0, { k: 'dt', d: -1 });
  return (
    <div className="tss-khung">
      <div className="tss-khung-dau"><b><Cham g="CH" />Nhóm Cửa hàng theo khu vực</b><span>{mang === '*' ? 'tổng thể' : 'mảng ' + TEN_MANG[mang]} · ID gắn cửa hàng → khu vực của cửa hàng</span></div>
      <div className="tss-cuon">
        <table className="tss-bang">
          <thead><tr><th className="stt">#</th>{th('kv', 'Khu vực')}{th('dt', 'Doanh thu', 'so')}<th className="so">DT / ngày</th>{th('tl', '▲▼ kỳ trước', 'g')}<th className="g">Tỷ trọng</th>{th('sl', 'SP', 'g')}{th('id', 'ID có bán', 'g')}<th className="so">DT / ID / ngày</th></tr></thead>
          <tbody>{rows.map((r, i) => (
            <tr key={r.kv}><td className="stt">{i + 1}</td><td><b>{r.kv}</b></td><td className="so"><b>{tien(r.dt)}</b></td><td className="so">{tbTien(r.dt, n)}</td>
              <td className="g"><Lech moi={r.dt} cu={r.dt0} /></td>
              <td className="g"><span className="tss-ty"><i style={{ width: pct(r.dt, tong.dt) + '%', background: MAU.CH }} /></span>{pctTxt(r.dt, tong.dt)}</td>
              <td className="g">{fmt(r.sl)}</td><td className="g">{fmt(r.id)}</td><td className="so">{r.id ? tien(r.dt / r.id / n) : '—'}</td></tr>))}
            <tr className="tong"><td className="stt" /><td><b>Tổng</b></td><td className="so"><b>{tien(tong.dt)}</b></td><td className="so"><b>{tbTien(tong.dt, n)}</b></td>
              <td className="g"><Lech moi={tong.dt} cu={tong.dt0} /></td><td className="g">100%</td><td className="g"><b>{fmt(tong.sl)}</b></td><td className="g"><b>{fmt(tong.id)}</b></td>
              <td className="so">{tong.id ? tien(tong.dt / tong.id / n) : '—'}</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ================= sản phẩm dẫn đầu theo nhóm ================= */
function SanPham({ kq, chonCo, mang, n, Anh }) {
  const theo = useMemo(() => {
    const m = new Map();
    for (const r of kq.sp || []) { if (r[1] !== mang) continue; if (!m.has(r[0])) m.set(r[0], []); m.get(r[0]).push({ ma: r[2], ten: r[3], dt: soTo(r[4]), sl: soTo(r[5]) }); }
    for (const ds of m.values()) ds.sort((a, b) => b.dt - a.dt);
    return m;
  }, [kq, mang]);
  const hang = [...chonCo, '*'].filter((g) => (theo.get(g) || []).length);
  return (
    <div className="tss-khung">
      <div className="tss-khung-dau"><b>Sản phẩm dẫn đầu từng nhóm</b><span>8 mã doanh thu cao nhất · {mang === '*' ? 'tổng thể' : 'mảng ' + TEN_MANG[mang]} · mã gộp size</span></div>
      <div className="tss-sp-luoi">{hang.map((g) => {
        const ds = (theo.get(g) || []).slice(0, 8); const max = Math.max(1, ...ds.map((x) => x.dt));
        return (
          <div key={g} className="tss-sp" style={{ '--m': g === '*' ? MAU_TONG : MAU[g] }}>
            <div className="tss-sp-dau">{g === '*' ? <b>Toàn shop</b> : <><Cham g={g} /><b>{TEN[g]}</b></>}</div>
            {ds.map((x, i) => (
              <div key={x.ma} className="tss-sp-dong" title={x.ten || ''}>
                <span className="tss-sp-so">{i + 1}</span>
                {Anh ? <Anh ma={x.ma} ten={x.ten} co={34} /> : null}
                <span className="tss-sp-ma"><b>{x.ma}</b><small>{fmt(x.sl)} sp · {tbN(x.sl, n)}/ngày</small></span>
                <span className="tss-sp-dt"><b>{tien(x.dt)}</b><i style={{ width: (x.dt / max) * 100 + '%' }} /></span>
              </div>))}
          </div>);
      })}</div>
    </div>
  );
}
