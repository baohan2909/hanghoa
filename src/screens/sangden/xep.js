// NEW - 3.278.0: XẾP NGƯỜI (SQL 490, fn_sd_xep) — phép tính cho bàn xếp người của Cửa hàng sáng đèn. Anh Hân 30/12: lên kế hoạch điều chuyển như chơi cờ.
//   Một "nước đi" = đưa một người của cửa hàng này sang cửa hàng khác: { nv, tu, den }. Chỉ là kế hoạch, không đổi gì bên chấm công.
//   Sức bán một người = doanh thu trung bình một ngày của tuần trước ÷ số người cửa hàng. So với mức chung của khu vực: từ 1,6 lần là thiếu người, tới 0,55 lần là dư người.
//   vuaDoi = tuần trước đội sale bán ở đây từ 30% so với quầy: số bán tại quầy thấp chưa chắc là dư người, nên không gọi là dư và không lấy người đi.
//   Cửa hàng đang có đội sale không xét thừa thiếu và không gợi ý (đội tự xếp người của đội); người của đội không chuyển ở đây.
import { kmCach } from '../pthcm/chung.js';
import { tenNha } from './tinh.js';

export const NGUONG = { thieu: 1.6, du: 0.55 };
export const TT = { thieu: { ten: 'Thiếu người', mau: '#E0393F' }, du: { ten: 'Dư người', mau: '#4C9BE8' }, vua: { ten: 'Vừa', mau: '#7C93B3' }, on: { ten: 'Vừa nhờ kế hoạch', mau: '#22A861' }, doi: { ten: 'Có đội sale, không xét', mau: '#55657E' } };

export function docThe(D) {
  const ch = new Map(), nv = new Map();
  (D?.ch || []).forEach((r) => ch.set(r[0], { ma: r[0], ten: tenNha(r[1]), tenDu: r[1], kv: r[2], lat: r[3], lng: r[4], dt: r[5] * 1000, goc: [], doi: 0, vuaDoi: r[6] >= 0.3 * Math.max(1, r[5]) }));
  (D?.nv || []).forEach((r) => { const c = ch.get(r[3]); if (!c) return; if (r[4]) { c.doi += 1; return; } const p = { nv: r[0], ten: r[1], chuc: r[2], ch: r[3], vao: r[5], gio: r[6], noi: r[7] || {} }; nv.set(r[0], p); c.goc.push(p); });
  const muc = {};
  [...ch.values()].forEach((c) => { if (c.doi || c.vuaDoi || !c.goc.length) return; const m = (muc[c.kv] ||= { dt: 0, n: 0 }); m.dt += c.dt; m.n += c.goc.length; });
  Object.keys(muc).forEach((k) => { muc[k] = muc[k].dt / muc[k].n; });
  return { ch, nv, muc };
}
const xet = (c, n, muc) => {
  if (c.doi) return 'doi';
  if (!n) return c.dt > 0 ? 'thieu' : 'vua';
  const l = c.dt / n; return l >= NGUONG.thieu * muc ? 'thieu' : l <= NGUONG.du * muc && n >= 2 && !c.vuaDoi ? 'du' : 'vua';
};
// thế cờ sau các nước đã đi
export function tinhThe(T, nuoc) {
  const di = new Map(nuoc.map((x) => [x.nv, x])), them = new Map();
  nuoc.forEach((x) => { const a = them.get(x.den) || []; a.push(x); them.set(x.den, a); });
  return [...T.ch.values()].map((c) => {
    const o = c.goc.filter((p) => !(di.has(p.nv) && di.get(p.nv).tu === c.ma)), toi = (them.get(c.ma) || []).map((x) => T.nv.get(x.nv) || { nv: x.nv, ten: x.ten || x.nv, noi: {}, ch: x.tu });
    const n = o.length + toi.length, n0 = c.goc.length, muc = T.muc[c.kv] || 0, tt0 = xet(c, n0, muc), tt = xet(c, n, muc);
    return { ...c, o, toi, n, n0, tong: n + c.doi, lech: n - n0, muc, tt0, tt, mau: tt === 'vua' && tt0 !== 'vua' ? 'on' : tt, suc: n ? c.dt / n : null, nen: muc ? c.dt / muc : null };
  });
}
export const dem = (ds) => ds.reduce((s, x) => { s[x.tt] += 1; s.t0[x.tt0] = (s.t0[x.tt0] || 0) + 1; s.n += x.tong; s.di += Math.max(0, x.lech); return s; }, { thieu: 0, du: 0, vua: 0, doi: 0, n: 0, di: 0, t0: {} });

// chọn người đi: ưu tiên người từng làm ở nơi đến, giữ lại ít nhất một trưởng ca, rồi tới người ít gắn với cửa hàng hơn
export function chonNguoi(x, den, daDi) {
  const tc = x.o.filter((p) => p.chuc === 'TC').length;
  return x.o.filter((p) => !daDi.has(p.nv) && !(p.chuc === 'TC' && tc <= 1)).map((p) => ({ p, quen: p.noi[den] || 0, day: p.noi[x.ma] || 0 })).sort((a, b) => b.quen - a.quen || (a.p.chuc === 'TC') - (b.p.chuc === 'TC') || a.day - b.day)[0] || null;
}
// GỢI Ý NƯỚC ĐI: mỗi lượt lấy một người ở nơi mà bớt đi ít ảnh hưởng nhất, đưa tới nơi đỡ được nhiều việc nhất, trong cùng khu vực và trong quãng đường cho phép
export function goiY(T, nuoc, { giu = 2, xa = 20, kv = '', toi = 12 }) {
  const daDi = new Set(nuoc.map((x) => x.nv)), S = tinhThe(T, nuoc).filter((x) => x.tt !== 'doi' && (!kv || x.kv === kv)).map((x) => ({ ...x, o: [...x.o] })), kq = [];
  const nguon = S.filter((x) => x.n - 1 >= giu && !x.vuaDoi), dich = S.filter((x) => x.muc > 0 && x.dt > 0), D = new Map();
  const km = (a, b) => { const k = a.ma + b.ma; if (!D.has(k)) D.set(k, a.lat && b.lat ? kmCach(a, b) : 1e9); return D.get(k); };
  while (kq.length < toi) {
    let hay = null;
    for (const a of nguon) {
      if (a.n - 1 < giu || a.tt === 'thieu') continue;
      const mat = a.dt / (a.n * (a.n - 1 || 0.5));
      for (const b of dich) {
        if (a === b || a.kv !== b.kv) continue;
        const loi = ((b.n ? b.dt / (b.n * (b.n + 1)) : b.dt) - mat) / a.muc;
        if (loi < 0.25 || (b.n && b.dt / b.n < 1.25 * b.muc)) continue;
        const d = km(a, b); if (d > xa) continue;
        const diem = loi - d / 200; if (!hay || diem > hay.diem) hay = { a, b, d, diem };
      }
    }
    if (!hay) break;
    const { a, b, d } = hay, ng = chonNguoi(a, b.ma, daDi);
    if (!ng) { a.n = 0; continue; }   // cửa hàng này không còn ai nên chuyển: bỏ khỏi nguồn
    kq.push({ nv: ng.p.nv, p: ng.p, quen: ng.quen, tu: a.ma, den: b.ma, km: d, aTen: a.ten, bTen: b.ten, kv: a.kv, aN: a.n, bN: b.n, aDt: a.dt, bDt: b.dt });
    daDi.add(ng.p.nv); a.o = a.o.filter((p) => p !== ng.p); a.n -= 1; b.n += 1;
    a.tt = xet(a, a.n, a.muc); b.tt = xet(b, b.n, b.muc);
  }
  return kq;
}
// thêm một nước: đưa về đúng chỗ cũ thì bỏ nước đi
export const themNuoc = (nuoc, p, den) => { const goc = nuoc.find((x) => x.nv === p.nv)?.tu || p.ch, con = nuoc.filter((x) => x.nv !== p.nv); return den === goc ? con : [...con, { nv: p.nv, tu: goc, den }]; };
