// ============================================================================
// NEW - 3.191.0: IN BÁO CÁO CỬA HÀNG — dựng file PDF A4 để in (bộ ghi PDF nhẹ src/lib/pdfNhe.js)
//   Lề: trái / phải 5 mm, trên / dưới 6 mm (sát mép in được của máy in thường) — KHÔNG có đầu / chân trang riêng,
//   mọi thứ nằm trong vùng in. Mỗi trang: dải tên cửa hàng + "Trang x / y" (+ số trang tính trong cả bản in) → 2 cột × 13 dòng (hình 19 mm).
//   Thứ tự đọc: hết cột trái (trên → dưới) rồi sang cột phải; số thứ tự #1 = bán chạy nhất.
//   Mỗi cửa hàng in trọn (trang 1 / n … n / n) rồi mới sang cửa hàng kế; in 2 mặt thì chèn trang trắng để cửa hàng
//   mới luôn bắt đầu ở tờ mới. Nhiều cửa hàng: thêm trang "Danh sách cửa hàng trong bản in" ở đầu.
// ============================================================================
import { PdfNhe, mm, mauHex } from '../../lib/pdfNhe.js';
import { NGANH_NGAN, DONG_TRANG, fmt, f1, ngayVN, tbThang, tbNgay, banHet, chuBanHet, chuBanHet1, tongCh, soTrangCh } from './tinh.js';

const W = 595.28, H = 841.89, LE = mm(5), TREN = mm(6);
const RONG = W - 2 * LE, KHE = 6, NUA = (RONG - KHE) / 2;
const CAO_DAU = 26, CAO_TD = 19, CAO_DONG = 58.6, SO_DONG = DONG_TRANG / 2;
const X_MA = 59, RONG_MA = 57, HINH = 54;
// 6 cột số (canh giữa): tồn CH · bán TB · đã tồn · bán hết · tồn hệ thống · kho tổng
const COT = [[117, 22], [139, 26], [165, 25], [190, 26], [216, 31], [247, NUA - 247]].map(([x, w]) => ({ x, w, c: x + w / 2 }));
const TD = [['Tồn', 'tại CH'], ['Bán TB', '/ tháng'], ['Đã tồn', '(ngày)'], ['Bán hết', 'sau'], ['Tồn hệ', 'thống'], ['Kho', 'tổng']];
const M = { muc: mauHex('#1A2433'), xam: mauHex('#6B7686'), nhat: mauHex('#9AA3B2'), net: mauHex('#D3D9E0'), nen: mauHex('#E9EFF0'), teal: mauHex('#1E5F63'), do: mauHex('#B0115C'), o: mauHex('#F1F3F6') };

let phongNho = null;
async function taiPhong() {
  if (!phongNho) phongNho = (async () => {
    const goc = (import.meta.env?.BASE_URL || '/') + 'fonts/';
    const lay = async (f) => { const r = await fetch(goc + f); if (!r.ok) throw new Error('Không tải được phông chữ ' + f); return new Uint8Array(await r.arrayBuffer()); };
    const [r, b] = await Promise.all([lay('BeVietnamPro-Regular.ttf'), lay('BeVietnamPro-Bold.ttf')]);
    return { r, b };
  })().catch((e) => { phongNho = null; throw e; });
  return phongNho;
}

// mã dài quá bề rộng cột → tách 2 dòng ở dấu gạch (NS008ATG- / XM156); vẫn dài thì thu nhỏ chữ
function dongMa(pdf, ma) {
  const CO = 9;
  if (pdf.rongChu(ma, 'b', CO) <= RONG_MA) return { ds: [ma], co: CO };
  const vt = [...ma].map((c, i) => (c === '-' ? i : -1)).filter((i) => i > 0 && i < ma.length - 1);
  let tot = null;
  for (const i of vt) {
    const a = ma.slice(0, i + 1), b = ma.slice(i + 1);
    const co = Math.min(pdf.coVua(a, RONG_MA, 'b', CO, 6.5), pdf.coVua(b, RONG_MA, 'b', CO, 6.5));
    if (!tot || co > tot.co) tot = { ds: [a, b], co };
  }
  if (tot && tot.co >= 7.5) return tot;
  return { ds: [ma], co: pdf.coVua(ma, RONG_MA, 'b', CO, 5.5) };
}

function veDong(pdf, t, x0, y, r, stt, n, tt) {
  // hình
  if (!(r.khoaAnh && t.anh(r.khoaAnh, x0 + 1, y + (CAO_DONG - HINH) / 2 - 0.4, HINH, HINH))) {
    t.hop(x0 + 1, y + (CAO_DONG - HINH) / 2 - 0.4, HINH, HINH, M.o);
    t.chu('chưa có hình', x0 + 1 + HINH / 2, y + CAO_DONG / 2 + 1.5, { co: 5.2, mau: M.nhat, canh: 'giua' });
  }
  // mã
  const m = dongMa(pdf, r.ma), xm = x0 + X_MA;
  t.chu('#' + stt, xm, y + 10.5, { co: 5.8, mau: M.nhat, f: 'b' });
  if (m.ds.length === 1) t.chu(m.ds[0], xm, y + 27, { f: 'b', co: m.co, mau: M.muc });
  else { t.chu(m.ds[0], xm, y + 22.5, { f: 'b', co: m.co, mau: M.muc }); t.chu(m.ds[1], xm, y + 22.5 + m.co + 1.5, { f: 'b', co: m.co, mau: M.muc }); }
  t.chu(`${NGANH_NGAN[r.ng] || r.ng} · ${r.ton > 0 ? fmt(r.bt) + ' mã lẻ' : 'hết hàng'}`, xm, y + 47.5, { co: 5.6, mau: M.xam });
  // 6 cột số
  const giua = y + CAO_DONG / 2;
  const o = (i, chinh, phu, kieu = {}) => {
    const c = x0 + COT[i].c;
    const co = pdf.coVua(chinh, COT[i].w - 1.5, kieu.f || 'r', kieu.co || 9, 5.5);
    t.chu(chinh, c, giua + (phu ? 0.5 : 3.2), { f: kieu.f || 'r', co, mau: kieu.mau || M.muc, canh: 'giua' });
    if (phu) t.chu(phu, c, giua + 9.5, { co: pdf.coVua(phu, COT[i].w - 0.5, 'r', 5.6, 4.6), mau: M.xam, canh: 'giua' });
  };
  o(0, fmt(r.ton), null, r.ton > 0 ? { f: 'b', co: 11.5 } : { co: 10, mau: M.nhat });
  o(1, fmt(tbThang(r.sl, tt.soThang)), r.sl > 0 ? f1(tbNgay(r.sl, tt.soNgay)) + '/ngày' : null, r.sl > 0 ? { f: 'b', co: 11.5 } : { co: 10, mau: M.nhat });
  if (r.ton > 0 && r.tuoi != null) o(2, fmt(r.tuoi) + (r.cong ? '+' : ''), r.cu != null && r.cu > r.tuoi ? `đến ${fmt(r.cu)}${r.cong ? '+' : ''}` : null, { co: 9.5, f: r.tuoi >= 90 ? 'b' : 'r' });
  else o(2, '—', null, { mau: M.nhat });
  const bh = chuBanHet(banHet(r.ton, r.sl, tt.soNgay, tt.soThang));
  o(3, bh.so, bh.dv, bh.nang ? { f: 'b', co: 8.2, mau: M.do } : { f: bh.cham ? 'b' : 'r', co: 9.5 });
  o(4, fmt(n?.ton_ht), null, { co: 8.4 });
  o(5, fmt(n?.kho), null, n?.kho > 0 ? { co: 8.4 } : { co: 8.4, mau: M.nhat });
  t.duong(x0, y + CAO_DONG, x0 + NUA, y + CAO_DONG, { day: 0.4, mau: M.net });
}

function veTieuDeCot(t, x0, y) {
  t.hop(x0, y, NUA, CAO_TD, M.nen);
  t.chu('Hình', x0 + 1 + HINH / 2, y + 11.8, { f: 'b', co: 6, mau: M.xam, canh: 'giua' });
  t.chu('Mã sản phẩm', x0 + X_MA, y + 11.8, { f: 'b', co: 6, mau: M.xam });
  TD.forEach((d, i) => { t.chu(d[0], x0 + COT[i].c, y + 8.2, { f: 'b', co: 5.8, mau: M.xam, canh: 'giua' }); t.chu(d[1], x0 + COT[i].c, y + 15.2, { f: 'b', co: 5.8, mau: M.xam, canh: 'giua' }); });
}

// dải đầu mỗi trang: tên cửa hàng + trang x / y (+ tờ trong cả bản in)
function veDau(pdf, t, { ten, phu, trang, tong, to, tongTo, dong2, phai2 }) {
  const y = TREN;
  const coTen = pdf.coVua(ten, RONG * 0.52, 'b', 13, 8.5);
  const w = t.chu(ten, LE, y + 11.6, { f: 'b', co: coTen, mau: M.muc });
  if (phu) t.chu(phu, LE + w + 7, y + 11.6, { co: 7.6, mau: M.xam });
  const wt = t.chu(`Trang ${trang} / ${tong}`, W - LE, y + 11.6, { f: 'b', co: 11.5, mau: M.teal, canh: 'phai' });
  if (tongTo > tong) t.chu(`cả bản in ${fmt(to)} / ${fmt(tongTo)}`, W - LE - wt - 7, y + 11.6, { co: 6.4, mau: M.xam, canh: 'phai' });
  const wp = phai2 ? t.chu(phai2, W - LE, y + 21.6, { co: 6, mau: M.xam, canh: 'phai' }) : 0;
  if (dong2) t.chu(dong2, LE, y + 21.6, { co: pdf.coVua(dong2, RONG - wp - 16, 'r', 6.3, 4.6), mau: M.xam });
  t.duong(LE, y + CAO_DAU - 0.6, W - LE, y + CAO_DAU - 0.6, { day: 0.9, mau: M.teal });
}

// ---- trang danh sách cửa hàng (đầu bản in nhiều cửa hàng) ----
const DS_DONG = 62;
const DS_COT = [['#', 16, 'giua'], ['Cửa hàng', 140, 'trai'], ['Mã', 46, 'trai'], ['Khu vực', 78, 'trai'], ['Số mã', 34, 'giua'], ['Tồn (cái)', 44, 'giua'], ['Bán TB / tháng', 50, 'giua'], ['TB / ngày', 40, 'giua'], ['Bán hết sau', 52, 'giua'], ['Số trang', 32, 'giua'], ['Từ trang', RONG - 532, 'giua']];
function veDanhSach(pdf, ds, tt, tongTo, soTrangDs) {
  const tong = { so_ma: 0, ton: 0, sl: 0, trang: 0 };
  ds.forEach((c) => { tong.so_ma += c.tk.so_ma; tong.ton += c.tk.ton; tong.sl += c.tk.sl; tong.trang += c.soTrang; });
  const dong = [...ds.map((c, i) => ({ c, i })), { tong: true }];
  for (let p = 0; p < soTrangDs; p++) {
    const t = pdf.trangMoi();
    veDau(pdf, t, { ten: 'Danh sách cửa hàng trong bản in', phu: `${fmt(ds.length)} cửa hàng · ${fmt(tong.trang)} trang`, trang: p + 1, tong: soTrangDs, to: p + 1, tongTo,
      dong2: tt.ghiChuDs, phai2: tt.phai2 });
    let y = TREN + CAO_DAU + 2;
    t.hop(LE, y, RONG, 15, M.nen);
    let x = LE;
    DS_COT.forEach(([ten, w, canh]) => { t.chu(ten, canh === 'giua' ? x + w / 2 : x + 3, y + 10, { f: 'b', co: 6.2, mau: M.xam, canh }); x += w; });
    y += 15;
    for (const d of dong.slice(p * DS_DONG, (p + 1) * DS_DONG)) {
      const k = d.tong ? { ten: `Tổng ${fmt(ds.length)} cửa hàng`, ma: '', kv: '', tk: { so_ma: tong.so_ma, ton: tong.ton, sl: tong.sl }, soTrang: tong.trang, tu: '' } : { ten: d.c.ten, ma: d.c.ma_ch, kv: d.c.kv || '', tk: d.c.tk, soTrang: d.c.soTrang, tu: d.c.tuTo };
      if (d.tong) t.hop(LE, y, RONG, 12.2, M.o);
      const gt = [d.tong ? '' : String(d.i + 1), k.ten, k.ma, k.kv, fmt(k.tk.so_ma), fmt(k.tk.ton), fmt(tbThang(k.tk.sl, tt.soThang)), f1(tbNgay(k.tk.sl, tt.soNgay)),
        chuBanHet1(banHet(k.tk.ton, k.tk.sl, tt.soNgay, tt.soThang)), fmt(k.soTrang), d.tong ? '' : fmt(k.tu)];
      x = LE;
      DS_COT.forEach(([, w, canh], i) => {
        const fo = d.tong || i === 1 ? 'b' : 'r';
        t.chu(gt[i], canh === 'giua' ? x + w / 2 : x + 3, y + 8.8, { f: fo, co: pdf.coVua(gt[i], w - 4, fo, 7.2, 5), mau: i === 0 ? M.nhat : M.muc, canh });
        x += w;
      });
      t.duong(LE, y + 12.2, W - LE, y + 12.2, { day: 0.3, mau: M.net });
      y += 12.2;
    }
  }
}

// ds: [{ ma_ch, ten, kv, dong: [{ng, ma, ton, sl, tuoi, cu, cong, bt}] }] — đúng thứ tự in
// nhom: Map 'ngành|mã' → { hinh (đường dẫn đủ), ton_ht, kho } · anh: Map đường dẫn hình → Uint8Array JPEG
export async function taoPdfCuaHang({ ds, nhom, anh, tt, bao }) {
  const phong = await taiPhong();
  const pdf = new PdfNhe({ rong: W, cao: H, tieuDe: ds.length === 1 ? `Báo cáo hàng hóa — ${ds[0].ten}` : `Báo cáo hàng hóa ${ds.length} cửa hàng` });
  pdf.themPhong('r', 'BeVietnamPro-Regular', phong.r);
  pdf.themPhong('b', 'BeVietnamPro-Bold', phong.b);
  // hình: mỗi hình ghi 1 lần
  let thieuHinh = 0; const daXet = new Set();
  for (const c of ds) for (const r of c.dong) {
    const n = nhom.get(r.ng + '|' + r.ma);
    r.khoaAnh = n?.hinh || null;
    if (!daXet.has(r.ng + '|' + r.ma)) {
      daXet.add(r.ng + '|' + r.ma);
      if (!(r.khoaAnh && anh.has(r.khoaAnh) && pdf.themAnh(r.khoaAnh, anh.get(r.khoaAnh)))) thieuHinh++;
    }
  }
  // đánh số trang
  let to = 0;
  for (const c of ds) c.tk = tongCh(c.dong, tt.soNgay, tt.soThang);
  for (const c of ds) c.soTrang = soTrangCh(c.dong.length);
  const coDs = ds.length > 1;
  const soTrangDs = coDs ? Math.ceil((ds.length + 1) / DS_DONG) : 0;
  to = soTrangDs + (coDs && tt.haiMat && soTrangDs % 2 ? 1 : 0);
  for (const c of ds) { c.tuTo = to + 1; to += c.soTrang; if (tt.haiMat && c.soTrang % 2) to += 1; }
  const tongTo = to;
  const chuGiai = `Đã tồn: tuổi bình quân của hàng đang có (ngày) · dòng nhỏ "đến": lô lâu nhất · dấu +: có hàng nhận trước ${ngayVN(tt.nhapTu)}`;
  const phai2 = `Bán TB: ${tt.kyTen}${tt.soThang > 1 ? ' ÷ ' + tt.soThang : ''} · tồn lúc ${tt.tonLuc} · in ${tt.inLuc}`;
  if (coDs) {
    veDanhSach(pdf, ds, { ...tt, phai2, ghiChuDs: `Xếp theo khu vực rồi tên cửa hàng · "Từ trang": số trang tính trong cả bản in · Kho tổng gồm: ${tt.khoTong}` }, tongTo, soTrangDs);
    if (tt.haiMat && soTrangDs % 2) pdf.trangMoi();
  }
  let stt = 0;
  for (let i = 0; i < ds.length; i++) {
    const c = ds[i], k = c.tk;
    const tomTat = `${fmt(k.so_ma)} mã có hàng · tồn ${fmt(k.ton)} cái · bán TB ${fmt(k.tb_thang)} cái / tháng (${f1(k.tb_ngay)} / ngày) · dự kiến bán hết sau ${chuBanHet1(k.het)}`
      + (k.ma_khong ? ` · ${fmt(k.ma_khong)} mã không bán (${fmt(k.ton_khong)} cái)` : '') + (k.ma_het ? ` · ${fmt(k.ma_het)} mã hết hàng` : '');
    for (let p = 0; p < c.soTrang; p++) {
      const t = pdf.trangMoi();
      veDau(pdf, t, { ten: c.ten, phu: `${c.ma_ch}${c.kv ? ' · ' + c.kv : ''}`, trang: p + 1, tong: c.soTrang, to: c.tuTo + p, tongTo, dong2: p === 0 ? tomTat : chuGiai, phai2 });
      const yTd = TREN + CAO_DAU;
      const lo = c.dong.slice(p * DONG_TRANG, (p + 1) * DONG_TRANG);
      if (!lo.length) { t.chu('Cửa hàng không có mã nào còn hàng hoặc có bán trong kỳ.', LE, yTd + 30, { co: 9, mau: M.xam }); continue; }
      for (let cot = 0; cot < 2; cot++) {
        const x0 = LE + cot * (NUA + KHE), phan = lo.slice(cot * SO_DONG, (cot + 1) * SO_DONG);
        if (!phan.length) break;
        veTieuDeCot(t, x0, yTd);
        phan.forEach((r, j) => veDong(pdf, t, x0, yTd + CAO_TD + j * CAO_DONG, r, p * DONG_TRANG + cot * SO_DONG + j + 1, nhom.get(r.ng + '|' + r.ma), tt));
      }
    }
    if (tt.haiMat && c.soTrang % 2) pdf.trangMoi();
    stt += c.dong.length;
    if (bao && i % 4 === 3) { bao(`Đang dựng trang… ${i + 1} / ${ds.length} cửa hàng`, 0.1 + 0.6 * ((i + 1) / ds.length)); await new Promise((ok) => setTimeout(ok)); }
  }
  const soTrang = pdf.soTrang;
  const blob = await pdf.xuat((p) => bao && bao('Đang ghi file…', 0.7 + 0.3 * p));
  return { blob, soTrang, soDong: stt, thieuHinh, soHinh: daXet.size };
}
