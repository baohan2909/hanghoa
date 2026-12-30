// NEW - 3.274.0: CỬA HÀNG SÁNG ĐÈN — phép tính tại một thời điểm (SQL 488, fn_sd_tong). Máy chủ gửi từng ca có mặt và doanh thu theo giờ, máy người xem tự tính nên kéo thanh giờ là đổi ngay.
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
// MÁI NHÀ = tăng giảm doanh thu so với trung bình một ngày của tuần trước, thứ Hai đến Chủ nhật (anh Hân chốt 30/12). Màu đậm từ 30%, màu nhạt từ 10%, trong khoảng 10% coi là ngang
export const MAI = {
  tang2: { ten: 'Tăng từ 30%', mau: '#22A861' }, tang1: { ten: 'Tăng 10–30%', mau: '#8FD3AC' }, ngang: { ten: 'Ngang tuần trước', mau: '#7C93B3' },
  giam1: { ten: 'Giảm 10–30%', mau: '#F0A3A5' }, giam2: { ten: 'Giảm từ 30%', mau: '#E0393F' }, chua: { ten: 'Chưa đủ để so', mau: '#55657E' },
};
export const mucMai = (pt) => (pt == null ? 'chua' : pt >= 30 ? 'tang2' : pt >= 10 ? 'tang1' : pt <= -30 ? 'giam2' : pt <= -10 ? 'giam1' : 'ngang');
export const ptChu = (v) => (v == null ? '' : (Math.round(v) > 0 ? '+' : Math.round(v) < 0 ? '−' : '±') + Math.abs(Math.round(v)).toLocaleString('vi-VN') + '%');

// tình hình từng cửa hàng tại phút t; ss = 1 so hôm trước, 2 so cùng thứ tuần trước
export function tinhLuc(D, t, ss) {
  // hôm nay số bán về chậm hơn chấm công vài phút: doanh thu và mức ngày thường chỉ tính tới đơn mới nhất đã về
  // Ngày đã qua: doanh thu và giờ công tính cả ngày, chỉ đèn (số người) theo thời điểm đang xem
  const nay = D.hom_nay ? D.ban_phut ?? 0 : null, tB = nay == null ? 1440 : Math.min(t, nay), tG = D.hom_nay ? t : 1440;
  const ds = D.ch.map((c, i) => ({ i, ma: c[0], ten: tenNha(c[1]), tenDu: c[1], kv: c[2], sale: !!c[3], tt: !!c[4], onl: c[5] * 1000, ng: new Set(), ngD: new Set(), ng1: new Set(), phut: 0, phutB: 0 }));
  for (const [i, k, p, v, r, doi] of D.ca) {
    const x = ds[i]; if (!x) continue;
    const co = v <= t && (r == null ? true : r > t);
    if (k === 0) { const c = Math.min(r ?? D.phut, tG); x.phut += Math.max(0, c - v); x.phutB += Math.max(0, Math.min(c, tB) - v); if (co) { x.ng.add(p); if (doi) x.ngD.add(p); } } else if (k === ss && co) x.ng1.add(p);
  }
  return ds.map((x) => {
    const c = D.ch[x.i], quay = congDon(c[6], tB, nay) * 1000, doi = congDon(c[7], tB, nay) * 1000, dt = quay + doi, tb = congDon(c[9], tB) * 1000, gio = x.phut / 60, gioB = x.phutB / 60;
    const n = x.ng.size, n1 = x.ng1.size, pt = tb < CHUA_DU * 1000 ? null : (dt / tb - 1) * 100;
    return { i: x.i, ma: x.ma, ten: x.ten, tenDu: x.tenDu, tB, gioB, kv: x.kv, sale: x.sale, tt: x.tt, onl: x.onl, n, nd: x.ngD.size, n1, lech: n - n1, gio, quay, doi, dt, tb, dg: gioB >= 0.5 ? dt / gioB : null,
      pt, mai: mucMai(pt), muc: mucDen(n) };
  });
}
export const gop = (ds) => {
  const s = { ch: ds.length, n: 0, nd: 0, n1: 0, sang: 0, sang1: 0, gio: 0, gioB: 0, dt: 0, tb: 0, it: 0, nhieu: 0 };
  ds.forEach((x) => { s.n += x.n; s.nd += x.nd; s.n1 += x.n1; s.gio += x.gio; s.gioB += x.gioB; s.dt += x.dt; s.tb += x.tb; if (x.n) s.sang += 1; if (x.n1) s.sang1 += 1; if (x.lech < 0) s.it += 1; if (x.lech > 0) s.nhieu += 1; });
  s.dg = s.gioB >= 1 ? s.dt / s.gioB : null; return s;
};

// số người có mặt suốt ngày, mỗi 10 phút một điểm (cho hình trên thanh giờ)
export function dongNguoi(D, ss, kv) {
  const trong = (i) => !kv || D.ch[i]?.[2] === kv, m = [[], []];
  for (let t = PHUT_DAU; t <= PHUT_CUOI; t += 10) {
    const a = new Set(), b = new Set();
    for (const [i, k, p, v, r] of D.ca) if ((k === 0 || k === ss) && v <= t && (r == null || r > t) && trong(i)) (k === 0 ? a : b).add(i * 1e5 + p);
    m[0].push(a.size); m[1].push(b.size);
  }
  return m;
}

// ===== cách sắp xếp =====
export const CACH = [['kv', 'Khu vực'], ['nguoi', 'Số người'], ['hq', 'Hiệu quả giờ công'], ['ss', 'Thay đổi nhân sự']];
export const THU_TU = [['n', 'Đông người trước'], ['dt', 'Doanh thu cao trước'], ['dg', 'Hiệu quả giờ công cao trước'], ['tang', 'Tăng nhiều trước'], ['giam', 'Giảm nhiều trước'], ['ten', 'Theo tên']];
const sap = {
  n: (a, b) => b.n - a.n || b.dt - a.dt, dt: (a, b) => b.dt - a.dt || b.n - a.n, dg: (a, b) => (b.dg ?? -1) - (a.dg ?? -1) || b.dt - a.dt,
  tang: (a, b) => (b.pt ?? -1e6) - (a.pt ?? -1e6) || b.dt - a.dt, giam: (a, b) => (a.pt ?? 1e6) - (b.pt ?? 1e6) || b.tb - a.tb, ten: (a, b) => a.ten.localeCompare(b.ten, 'vi'), lech: (a, b) => Math.abs(b.lech) - Math.abs(a.lech) || b.n - a.n,
};
export function xepNhom(ds, cach, thu, kvDs, dgChung, chuSs) {
  const N = [];
  if (cach === 'kv') kvDs.forEach(([ma, ten]) => N.push({ k: ma, ten, ds: ds.filter((x) => x.kv === ma) }));
  else if (cach === 'nguoi') [4, 3, 2, 1, 0].forEach((m) => N.push({ k: 'm' + m, ten: TEN_MUC[m], ds: ds.filter((x) => x.muc === m) }));
  else if (cach === 'hq') {
    const g = dgChung || 0, q = (x) => (x.dt <= 0 || x.dg == null || !g ? 'khong' : x.dg >= g * 1.3 ? 'cao' : x.dg < g * 0.5 ? 'thap' : 'vua');
    [['cao', 'Cao hơn mức chung'], ['vua', 'Quanh mức chung'], ['thap', 'Thấp hơn mức chung'], ['khong', 'Chưa có doanh thu']].forEach(([k, ten]) => N.push({ k, ten, ds: ds.filter((x) => q(x) === k) }));
  } else [['it', `Ít người hơn ${chuSs}`, (x) => x.lech < 0], ['nhieu', `Nhiều người hơn ${chuSs}`, (x) => x.lech > 0], ['bang', `Như ${chuSs}`, (x) => !x.lech]].forEach(([k, ten, f]) => N.push({ k, ten, ds: ds.filter(f), lech: k !== 'bang' }));
  return N.filter((g) => g.ds.length).map((g) => ({ ...g, ds: [...g.ds].sort(g.lech && thu === 'n' ? sap.lech : sap[thu]), so: gop(g.ds) }));
}
export const LOC = [['toi', 'Chưa có người', (x) => !x.n], ['it', 'Ít người hơn', (x) => x.lech < 0], ['nhieu', 'Nhiều người hơn', (x) => x.lech > 0], ['tang', 'Doanh thu tăng', (x) => x.pt != null && x.pt >= 10], ['giam', 'Doanh thu giảm', (x) => x.pt != null && x.pt <= -10]];
