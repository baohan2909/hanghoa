// NEW: BÀN LÀM VIỆC — cách xếp thẻ lên bàn và số liệu trên thẻ, dùng chung cho mô hình, danh sách để viết và bản in.
// Số liệu: fn_bc_banlv (SQL 457). Mỗi khu vực một bàn, đứng ở cửa nhìn vào:
//   mép gần (dưới) = thấp đặc biệt · mép xa (trên) = cao đặc biệt · mép trái = thấp · mép phải = cao.
//   Hai mép dài: cao xếp trên, giảm dần xuống dưới. Hai mép ngắn: từ phải qua trái, cao xuống thấp. Giữa bàn: đội sale, giảm dần từ trên xuống.
//   Nhóm và thứ tự theo doanh thu của KỲ XẾP BÀN (không theo ngày đang xem), nên thẻ đứng yên một chỗ khi đổi ngày. Doanh thu kỳ luôn ghi nhỏ trên thẻ.
//   Đội sale: chỉ để đội có doanh thu tại khu vực trong ngày đang xem; ngày hôm nay chưa chốt thì tính cả đội bán ngày liền trước (NEW - 3.255.1).
import { tenGon, tenDoi } from '../../../pthcm/chung.js';
import { fmt, ddmm, congNgay, KV_TEN } from '../../chung.js';
import { TEN, ngh, tenSo, tenKyTruoc } from '../../ten.js';

export const THU_TU_BAN = ['MB', 'TTN', 'DNB', 'HCM', 'TNB'];   // thứ tự bàn tính từ cửa vào
export const MAU_NHOM = { 4: '#1B7A4B', 3: '#7DBE9A', 2: '#EE9F99', 1: '#B4232A' };
export const CANH = [   // theo thứ tự viết: cao xuống thấp
  { k: 'tren', n: 4, ten: 'Cao đặc biệt', moc: 'trên 200.000', cho: 'Mép xa' },
  { k: 'phai', n: 3, ten: 'Cao', moc: '100.000 đến 200.000', cho: 'Mép phải' },
  { k: 'trai', n: 2, ten: 'Thấp', moc: '60.000 đến 100.000', cho: 'Mép trái' },
  { k: 'duoi', n: 1, ten: 'Thấp đặc biệt', moc: 'dưới 60.000', cho: 'Mép gần cửa' },
];
export const nhomCua = (v) => (v < 60e6 ? 1 : v < 100e6 ? 2 : v <= 200e6 ? 3 : 4);

// tên ngắn trên thẻ: bỏ mã tỉnh đứng đầu; điểm bán "Đồng Nai 07 - Nhơn Trạch 2" chỉ giữ tên riêng
export function tenThe(t) {
  const s = tenGon(t).replace(/\s*\([^)]*\)\s*$/, '').trim(), db = /^DB\s/.test(s), x = s.replace(/^[A-ZĐ]{2,3}\s+(?=\S)/, ''), m = /^(.*?\S)\s*-\s*(?=[^\d\s])(.*)$/.exec(x);
  return m ? (db ? m[2] : m[1]) : x;
}

export function docSo(d) {
  if (!d) return [];
  const sn = d.sn || 1, ten = new Map(d.ch.map((c) => [c[0], tenThe(c[1])])), dem = {};
  d.ch.forEach((c) => { const k = c[2] + ten.get(c[0]); dem[k] = (dem[k] || 0) + 1; });
  const doi = d.doi.map(([ma, t, kv, ky, dt, don, sl, d0, b7, n7, b30, n30, b11, n11, ns, gio, ch, tuNgay, cuoi, c, s, kc, ks]) => ({ loai: 'doi', sn, c, s, kc, ks, ma, tenDu: tenDoi(ma), ten: tenDoi(ma).replace(/ 0(\d)$/, ' $1'), kv, ky, dt, don, sl, d0, b7, n7, b30, n30, b11, n11, ns, gio, ch, tenCh: ten.get(ch) || tenThe(t), tuNgay, cuoi }));
  const dangDung = new Map(); doi.forEach((x) => { if (x.cuoi === d.ngay) dangDung.set(x.ch, [...(dangDung.get(x.ch) || []), x.ten]); });
  const ch = d.ch.map(([ma, t, kv, ky, c, s, don, sl, d0, b7, n7, b30, n30, b11, n11, ns, gio, cd, batDau, kc, ks]) => ({ loai: 'ch', sn, c, s, kc, ks, ma, tenDu: t, ten: dem[kv + ten.get(ma)] > 1 ? tenGon(t) : ten.get(ma), kv, ky, dt: c + s, don, sl, d0, b7, n7, b30, n30, b11, n11, ns, gio, cd, batDau, doi: dangDung.get(ma) || [] }));
  const giam = (a, b) => b.ky - a.ky || a.ma.localeCompare(b.ma), tong = (a, k) => a.reduce((s, x) => s + x[k], 0), hanDoi = d.ngay > d.chot ? congNgay(d.ngay, -1) : d.ngay, tenKy = `${ddmm(d.ky.tu)}–${ddmm(d.ky.den)}`;
  return THU_TU_BAN.filter((kv) => ch.some((c) => c.kv === kv)).map((kv) => {
    const a = ch.filter((c) => c.kv === kv).sort(giam), ds = doi.filter((x) => x.kv === kv).sort(giam), con = ds.filter((x) => x.dt || (sn === 1 && x.cuoi >= hanDoi));
    const canh = Object.fromEntries(CANH.map((c) => [c.k, a.filter((x) => nhomCua(x.ky) === c.n)]));
    return { kv, tenKy, so: THU_TU_BAN.indexOf(kv) + 1, ten: KV_TEN[kv], ...canh, doi: con, nghi: ds.filter((x) => !con.includes(x)), ch: a, dt: tong(a, 'dt'), d0: tong(a, 'd0'), c: tong(a, 'c'), s: tong(a, 's'), cDoi: tong(ds, 'c'), sDoi: tong(ds, 's'), dtDoi: tong(ds, 'dt'), d0Doi: tong(ds, 'd0') };
  });
}
// chỗ đứng của đội sale; ngày đó không bán thì ghi lần bán gần nhất
export const choDoi = (x) => (!x.dt && x.cuoi ? `Bán gần nhất ${ddmm(x.cuoi)}` : `Tại ${x.tenCh}`);
export const theCua = (b) => [...CANH.flatMap((c) => b[c.k]), ...b.doi];

// thông tin thêm trên thẻ: mã, tên đầy đủ ở hộp chọn, nhãn trên thẻ, giá trị
const chia = (a, b) => (b ? ngh(a / b) : '—');
export const THONG = [
  { k: 'd0', o: 'dt', ten: tenSo(1) },
  { k: 'b7', o: 'dt', ten: TEN.tb7, nhan: '7 ngày', v: (x) => chia(x.b7, x.n7) },
  { k: 'b30', o: 'dt', ten: TEN.tb30, nhan: '30 ngày', v: (x) => chia(x.b30, x.n30) },
  { k: 'b11', o: 'dt', ten: TEN.tb11, nhan: 'Tháng 11', v: (x) => chia(x.b11, x.b11 ? x.n11 : 0) },
  { k: 'don', o: 'don', ten: TEN.don, nhan: TEN.don, v: (x) => fmt(x.don) },
  { k: 'gtd', o: 'don', ten: TEN.gtd, nhan: '1 đơn', v: (x) => chia(x.dt, x.don) },
  { k: 'gsp', o: 'don', ten: TEN.gsp, nhan: '1 sản phẩm', v: (x) => chia(x.dt, x.sl) },
  { k: 'ns', o: 'ns', ten: TEN.ns, nhan: TEN.ns, v: (x) => (x.ns == null ? '—' : fmt(x.ns / x.sn, x.sn > 1 ? 1 : 0)) },
  { k: 'gio', o: 'ns', ten: TEN.gio, nhan: TEN.gio, v: (x) => (x.gio == null ? '—' : fmt(x.gio / x.sn, 1)) },
  { k: 'dtg', o: 'ns', ten: TEN.dtg, nhan: '1 giờ công', v: (x) => (x.gio ? ngh(x.dt / x.gio) : '—') },
  { k: 'sale', o: 'sale', ten: TEN.moSale, nhan: 'Mở sale', v: (x) => (x.batDau ? ddmm(x.batDau) : '—'), chiCh: true },
  { k: 'doi', o: 'sale', ten: TEN.doiDung, nhan: 'Đội sale', v: (x) => (x.doi.length ? x.doi.map((t) => t.replace(/^Đội sale\s*/, 'Đội ')).join(', ') : '—'), chiCh: true },
];
export const NHOM_THONG = [['dt', 'Doanh thu'], ['don', 'Đơn hàng'], ['ns', 'Nhân sự mỗi ngày'], ['sale', 'Chiến dịch và đội sale']];
export const dongThem = (x, bat) => THONG.filter((t) => t.v && bat.includes(t.k) && !(t.chiCh && x.loai === 'doi')).map((t) => [t.k, t.nhan, t.v(x)]);

// "đã viết": nhớ trên máy này theo từng ngày, giữ 10 ngày gần nhất
const LS_VIET = 'ns_banlv_viet';
const docViet = () => { try { return JSON.parse(localStorage.getItem(LS_VIET) || '{}') || {}; } catch { return {}; } };
export const layViet = (ngay) => new Set(docViet()[ngay] || []);
export function luuViet(ngay, tap) {
  const m = docViet(); if (tap.size) m[ngay] = [...tap]; else delete m[ngay];
  Object.keys(m).sort().slice(0, -10).forEach((k) => delete m[k]);
  try { localStorage.setItem(LS_VIET, JSON.stringify(m)); } catch { /* máy chặn lưu: vẫn dùng được trong lần xem này */ }
}

const THU_DAY = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
export const thuDay = (iso) => THU_DAY[new Date(iso + 'T12:00:00Z').getUTCDay()];
export const huong = (x) => (x.dt > x.d0 ? 'tang' : x.dt < x.d0 ? 'giam' : 'bang');
export const lech = (x) => (x.dt === x.d0 ? 'không đổi' : `${x.dt > x.d0 ? '▲' : '▼'} ${ngh(Math.abs(x.dt - x.d0))}`);

// NEW - 3.256.0: xem một ngày hoặc một khoảng ngày (d.tu đến d.ngay, d.sn ngày); so với khoảng liền trước cùng số ngày
export const khoaXem = (d) => (d.sn > 1 ? `${d.tu}_${d.ngay}` : d.ngay);
export const tenXem = (d) => (d.sn > 1 ? `${ddmm(d.tu)} đến ${ddmm(d.ngay)}/${d.ngay.slice(0, 4)}, ${d.sn} ngày` : `ngày ${ddmm(d.ngay)}/${d.ngay.slice(0, 4)}`);
export const thongCua = (sn) => THONG.map((t) => (t.k === 'd0' ? { ...t, ten: tenSo(sn) } : t));
export const soVoi = (sn) => `so ${tenKyTruoc(sn)}`;
