// NEW - 3.274.0: NHÂN SỰ CỬA HÀNG (trước 3.280.0 tên là Cửa hàng sáng đèn) — phép tính tại một thời điểm (SQL 488, fn_sd_tong). Máy chủ gửi từng ca có mặt và doanh thu theo giờ, máy người xem tự tính nên kéo thanh giờ là đổi ngay.
//   ca = [số thứ tự cửa hàng, ngày (0 ngày xem · 1 hôm trước · 2 cùng thứ tuần trước), người, phút vào, phút ra | null, thuộc đội sale]
//   ch = [mã, tên, khu vực, đã mở sale, có TikTok, TikTok trong ngày (nghìn), doanh thu quầy theo giờ, doanh thu đội theo giờ, hôm trước theo giờ, trung bình một ngày của tuần trước theo giờ] — giờ 6 tới 23, đơn vị nghìn đồng
export const PHUT_DAU = 390, PHUT_CUOI = 1380, GIO0 = 6;
export const gioPhut = (t) => String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(Math.round(t % 60)).padStart(2, '0');
export const gioChu = (t) => `${Math.floor(t / 60)} giờ${Math.round(t % 60) ? ' ' + String(Math.round(t % 60)).padStart(2, '0') : ''}`;

// cộng dồn theo giờ tới phút t (nghìn đồng). nay = phút hiện tại: giờ đang chạy mới có số tới lúc này nên không chia theo cả giờ
export function congDon(a, t, nay = null) {
  if (!Array.isArray(a)) return 0;
  let s = 0;
  for (let i = 0; i < a.length; i++) {
    const d = (GIO0 + i) * 60, c = nay != null && nay > d && nay < d + 60 ? nay : d + 60;
    if (t >= c) s += a[i]; else if (t > d) s += (a[i] * (t - d)) / (c - d);
  }
  return s;
}

// tên gọn dưới căn nhà: bỏ mã tỉnh và phần "Tỉnh 07 - " đứng trước ("HNI Hàng Bài" -> "Hàng Bài", "Đồng Nai 07 - Nhơn Trạch 2" -> "Nhơn Trạch 2")
export const tenNha = (t) => String(t || '').replace(/^[A-ZĐ]{2,3}\s+(?=\S)/, '').replace(/^\D+\s\d{2}\s*-\s*(?=\S)/, '').trim() || t;

const CHUA_DU = 500;   // tuần trước tới giờ này trung bình bán dưới 500 nghìn thì chưa đủ để so
export const mucDen = (n) => Math.min(4, n);
export const TEN_MUC = ['Chưa có người', '1 người', '2 người', '3 người', 'Từ 4 người'];
// MÁI NHÀ = tăng giảm doanh thu so với trung bình một ngày của tuần trước, thứ Hai đến Chủ nhật. Anh Hân chốt 30/12 10:09: tăng từ 50% mới xanh, giảm là đỏ, còn lại để màu trung tính
export const MAI = { tang: { ten: 'Tăng từ 50%', mau: '#34C98B' }, ngang: { ten: 'Tăng dưới 50%', mau: '#5D7698' }, giam: { ten: 'Giảm', mau: '#F0626A' }, chua: { ten: 'Chưa đủ để so', mau: '#3B4E69' } };
export const mucMai = (pt) => (pt == null ? 'chua' : Math.round(pt) >= 50 ? 'tang' : Math.round(pt) < 0 ? 'giam' : 'ngang');
export const lopPt = (pt) => ({ tang: 'tang', giam: 'giam' }[mucMai(pt)] || '');
export const ptChu = (v) => (v == null ? '' : (Math.round(v) > 0 ? '+' : Math.round(v) < 0 ? '−' : '±') + Math.abs(Math.round(v)).toLocaleString('vi-VN') + '%');

// tình hình từng cửa hàng tại phút t; ss = 1 so hôm trước, 2 so cùng thứ tuần trước
export function tinhLuc(D, t, ss) {
  // hôm nay số bán về chậm hơn chấm công vài phút: doanh thu và mức ngày thường chỉ tính tới đơn mới nhất đã về
  // Ngày đã qua: doanh thu và giờ công tính cả ngày, chỉ đèn (số người) theo thời điểm đang xem
  const nay = D.hom_nay ? D.ban_phut ?? 0 : null, tB = nay == null ? 1440 : Math.min(t, nay), tG = D.hom_nay ? t : 1440;
  const ds = D.ch.map((c, i) => ({ i, ma: c[0], ten: tenNha(c[1]), tenDu: c[1], kv: c[2], sale: !!c[3], tt: !!c[4], onl: c[5] * 1000, ng: new Set(), ngD: new Set(), ngDoi: new Set(), ng1: new Set(), phut: 0, phutB: 0 }));
  for (const [i, k, p, v, r, doi] of D.ca) {
    const x = ds[i]; if (!x) continue;
    const co = v <= t && (r == null ? true : r > t);
    if (k === 0) { if (doi) x.ngDoi.add(p); const c = Math.min(r ?? D.phut, tG); x.phut += Math.max(0, c - v); x.phutB += Math.max(0, Math.min(c, tB) - v); if (co) { x.ng.add(p); if (doi) x.ngD.add(p); } } else if (k === ss && co) x.ng1.add(p);
  }
  return ds.map((x) => {
    const c = D.ch[x.i], quay = congDon(c[6], tB, nay) * 1000, doi = congDon(c[7], tB, nay) * 1000, dt = quay + doi, tb = congDon(c[9], tB) * 1000, gio = x.phut / 60, gioB = x.phutB / 60;
    const n = x.ng.size, n1 = x.ng1.size, pt = tb < CHUA_DU * 1000 ? null : (dt / tb - 1) * 100;
    return { i: x.i, ma: x.ma, ten: x.ten, tenDu: x.tenDu, tB, gioB, kv: x.kv, sale: x.sale, tt: x.tt, onl: x.onl, n, nd: x.ngD.size, n1, lech: n - n1, gio, quay, doi, dt, tb, dg: gioB >= 0.5 ? dt / gioB : null,
      pt, mai: mucMai(pt), muc: mucDen(n), coDoi: x.ngDoi.size > 0 || doi > 0 };   // coDoi = trong ngày có đội sale (máy chủ chỉ gắn khi ngày đó có doanh thu đội, SQL 493)
  });
}
export const gop = (ds) => {
  const s = { ch: ds.length, n: 0, nd: 0, n1: 0, sang: 0, sang1: 0, gio: 0, gioB: 0, dt: 0, tb: 0, it: 0, nhieu: 0 };
  ds.forEach((x) => { s.n += x.n; s.nd += x.nd; s.n1 += x.n1; s.gio += x.gio; s.gioB += x.gioB; s.dt += x.dt; s.tb += x.tb; if (x.n) s.sang += 1; if (x.n1) s.sang1 += 1; if (x.lech < 0) s.it += 1; if (x.lech > 0) s.nhieu += 1; });
  s.dg = s.gioB >= 1 ? s.dt / s.gioB : null; return s;
};

// NHỊP NHÂN SỰ (3.280.0): số người của từng cửa hàng đổi lúc nào, từ mấy còn mấy. k = 0 ngày xem · 1 hôm trước · 2 cùng thứ tuần trước
//   buoc[i] = [[phút, số người từ phút đó], …] ; doi = mọi lần đổi [phút, cửa hàng, từ, thành], xếp theo giờ
export function nhip(D, k) {
  const ca = D.ch.map(() => []), buoc = [], doi = [];
  for (const [i, kk, p, v, r] of D.ca) if (kk === k && ca[i]) ca[i].push([p, v, r ?? 1e9]);
  ca.forEach((a, i) => {
    const moc = [...new Set(a.flatMap(([, v, r]) => [v, r]))].filter((x) => x < 1e9).sort((x, y) => x - y), b = []; let n = 0;
    moc.forEach((t) => { const m = new Set(a.filter(([, v, r]) => v <= t && r > t).map(([p]) => p)).size; if (m !== n) { b.push([t, m]); doi.push([t, i, n, m]); n = m; } });
    buoc[i] = b;
  });
  return { buoc, doi: doi.sort((x, y) => x[0] - y[0]) };
}
// đường số người của một nhóm cửa hàng, mỗi 10 phút một điểm
export function duongNguoi(N, trong) {
  const m = new Array(Math.floor((PHUT_CUOI - PHUT_DAU) / 10) + 1).fill(0);
  N.buoc.forEach((b, i) => { if (!trong(i)) return; let j = 0, n = 0; for (let k = 0; k < m.length; k++) { while (j < b.length && b[j][0] <= PHUT_DAU + k * 10) n = b[j++][1]; m[k] += n; } });
  return m;
}
// người vào và người ra trong từng nửa giờ
export function vaoRa(N, trong) {
  const O = Math.ceil((PHUT_CUOI - PHUT_DAU) / 30), a = Array.from({ length: O }, () => [0, 0]);
  N.doi.forEach(([t, i, tu, den]) => { if (!trong(i)) return; const o = a[Math.max(0, Math.min(O - 1, Math.floor((t - PHUT_DAU) / 30)))]; if (den > tu) o[0] += den - tu; else o[1] += tu - den; });
  return a;
}
// nét bậc thang số người trong ngày của một cửa hàng, khung 100 × 12
export function netNhip(b, cuoi) {
  const X = (t) => (((Math.max(PHUT_DAU, Math.min(cuoi, t)) - PHUT_DAU) / (PHUT_CUOI - PHUT_DAU)) * 100).toFixed(1), max = Math.max(2, ...b.map((x) => x[1])), Y = (n) => (11 - (n / max) * 10).toFixed(1);
  let s = `M0 ${Y(0)}`; b.forEach(([t, n]) => { if (t <= cuoi) s += `H${X(t)}V${Y(n)}`; });
  return s + `H${X(cuoi)}`;
}

// ===== cách sắp xếp =====
export const CACH = [['kv', 'Khu vực'], ['nguoi', 'Số người'], ['dt', 'Doanh thu tăng, giảm'], ['doi', 'Đội sale'], ['ss', 'Thay đổi nhân sự'], ['hq', 'Hiệu quả giờ công'], ['tat', 'Không chia nhóm']];
export const THU_TU = [['n', 'Đông người trước'], ['it', 'Ít người trước'], ['dt', 'Doanh thu cao trước'], ['thap', 'Doanh thu thấp trước'], ['tang', 'Doanh thu tăng nhiều trước'], ['giam', 'Doanh thu giảm nhiều trước'], ['lech', 'Thay đổi nhân sự nhiều trước'], ['dg', 'Hiệu quả giờ công cao trước'], ['ten', 'Theo tên']];
const sap = {
  n: (a, b) => b.n - a.n || b.dt - a.dt, it: (a, b) => a.n - b.n || b.dt - a.dt, thap: (a, b) => a.dt - b.dt || b.n - a.n, dt: (a, b) => b.dt - a.dt || b.n - a.n, dg: (a, b) => (b.dg ?? -1) - (a.dg ?? -1) || b.dt - a.dt,
  tang: (a, b) => (b.pt ?? -1e6) - (a.pt ?? -1e6) || b.dt - a.dt, giam: (a, b) => (a.pt ?? 1e6) - (b.pt ?? 1e6) || b.tb - a.tb, ten: (a, b) => a.ten.localeCompare(b.ten, 'vi'), lech: (a, b) => Math.abs(b.lech) - Math.abs(a.lech) || b.n - a.n,
};
export function xepNhom(ds, cach, thu, kvDs, dgChung, chuSs) {
  const N = [];
  if (cach === 'kv') kvDs.forEach(([ma, ten]) => N.push({ k: ma, ten, ds: ds.filter((x) => x.kv === ma) }));
  else if (cach === 'nguoi') [4, 3, 2, 1, 0].forEach((m) => N.push({ k: 'm' + m, ten: TEN_MUC[m], ds: ds.filter((x) => x.muc === m) }));
  else if (cach === 'dt') ['tang', 'ngang', 'giam', 'chua'].forEach((m) => N.push({ k: 'd' + m, ten: m === 'chua' ? MAI[m].ten : 'Doanh thu ' + MAI[m].ten.toLowerCase(), ds: ds.filter((x) => x.mai === m) }));
  else if (cach === 'doi') [['co', 'Có đội sale', true], ['ko', 'Không có đội sale', false]].forEach(([k, ten, v]) => N.push({ k, ten, ds: ds.filter((x) => x.coDoi === v) }));
  else if (cach === 'tat') N.push({ k: 'tat', ten: 'Tất cả cửa hàng', ds });
  else if (cach === 'hq') {
    const g = dgChung || 0, q = (x) => (x.dt <= 0 || x.dg == null || !g ? 'khong' : x.dg >= g * 1.3 ? 'cao' : x.dg < g * 0.5 ? 'thap' : 'vua');
    [['cao', 'Cao hơn mức chung'], ['vua', 'Quanh mức chung'], ['thap', 'Thấp hơn mức chung'], ['khong', 'Chưa có doanh thu']].forEach(([k, ten]) => N.push({ k, ten, ds: ds.filter((x) => q(x) === k) }));
  } else [['it', `Ít người hơn ${chuSs}`, (x) => x.lech < 0], ['nhieu', `Nhiều người hơn ${chuSs}`, (x) => x.lech > 0], ['bang', `Như ${chuSs}`, (x) => !x.lech]].forEach(([k, ten, f]) => N.push({ k, ten, ds: ds.filter(f), lech: k !== 'bang' }));
  return N.filter((g) => g.ds.length).map((g) => ({ ...g, ds: [...g.ds].sort(g.lech && thu === 'n' ? sap.lech : sap[thu]), so: gop(g.ds) }));
}
// BỘ LỌC (3.280.0): bốn nhóm, chọn được nhiều ô; cùng nhóm là hoặc, khác nhóm là và
export const LOC = [
  { k: 'ng', ten: 'Số người đang làm', o: [1, 2, 3, 4, 0].map((m) => ({ k: m, ten: m ? TEN_MUC[m] : 'Chưa có ai', f: (x) => x.muc === m })) },
  { k: 'dt', ten: 'Doanh thu so với tuần trước', o: ['tang', 'ngang', 'giam'].map((m) => ({ k: m, ten: MAI[m].ten, f: (x) => x.mai === m })) },
  { k: 'doi', ten: 'Đội sale', o: [{ k: 'co', ten: 'Có đội sale', f: (x) => x.coDoi }] },
  { k: 'ss', ten: 'Nhân sự', o: [{ k: 'nhieu', ten: 'Nhiều hơn', f: (x) => x.lech > 0 }, { k: 'it', ten: 'Ít hơn', f: (x) => x.lech < 0 }] },
];
// cửa hàng có qua được bộ lọc không; bo = bỏ qua một nhóm (để đếm số trên các ô của chính nhóm đó)
export const quaLoc = (x, loc, bo) => LOC.every((g) => g.k === bo || !loc[g.k]?.length || g.o.some((o) => loc[g.k].includes(o.k) && o.f(x)));
