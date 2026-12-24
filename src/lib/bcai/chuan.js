// NEW - 3.243.0: BÁO CÁO AI — phần lõi 2/4: chuẩn hóa bản `bao_cao` do AI viết trước khi vẽ.
// Trang đọc và PDF chỉ nhận bản đã qua đây, nên AI trả thiếu khóa, sai kiểu, thừa khối lạ vẫn không vỡ trang.
// chuan(bao_cao, goi) → { v, kieu_bc, tieu_de, mot_cau, tom_tat, phan, viec, nhin_lai, gioi_han, canh: [điều đã sửa / bỏ] }
import { goiDh, n0, coSo, so, oSo, timCh, TEN_KIEU, CHI_SO, thuCua, ngayVN, laTuan, trieu, ddmm } from './du_lieu.js';
import { coDuLieu, LOAI_BD, dsTuan, dsDoiNhom } from './ve.js';

export const KIEU_BC = Object.keys(TEN_KIEU);
const LOAI_BANG = ['ch', 'ch_xep', 'sp_chinh', 'sp_sale', 'ns', 'ngay'];
export const COT_BANG = ['ten', 'xep', 'dt', 'dt_doi', 'dt_diem', 'dt_onl', 'doi', 'dt_moc', 'lech', 'lech_pt', 'dt_truoc', 'dt_tb7', 'dt_t11', 'don', 'sl', 'gtd', 'spd', 'gio', 'gio_moc', 'gio_xua', 'gio_lech', 'nv', 'nv_moc', 'dt_gio', 'dt_gio_moc', 'dt_gio_ca', 'dt_gio_ca_moc', 'bh_pt', 'sale_pt', 'sale_sl_pt', 'het', 'phien', 'mua', 'ly_do', 'sp14'];
const COT_DOI = { cua_hang: 'ten', doanh_thu: 'dt', gio_cong: 'gio', nhan_su: 'nv', xep_loai: 'xep', hieu_suat: 'dt_gio', chenh_lech: 'lech', ma: 'ten' };

// ký tự phông Be Vietnam Pro không có (mũi tên, dấu so sánh…) → chữ tương đương; bỏ thẻ HTML, tiêu đề markdown, emoji
const DOI_KT = [[/(\d[^\s→⇒➜➔]*)\s*[→⇒➜➔]\s*(?=[\d−-])/g, '$1 còn/lên '], [/\s*[→⇒➜➔]\s*/g, ' sang '], [/≥\s*/g, 'từ '], [/≤\s*/g, 'tối đa '], [/≈\s*|~\s*(?=\d)/g, 'khoảng '], [/≠/g, 'khác'], [/[\u2011\u2010]/g, '-'], [/(\d)\s?–\s?(?=\d)/g, '$1-'], [/[\u2009\u202f\u2007]/g, '\u00a0'], [/[\u200b-\u200d\ufeff\ufe0f]/g, ''],
  [/[Δ∆]\s*/g, 'chênh lệch '], [/€/g, 'EUR '], [/[■◆●○□★☆▪▫✓✔✅❌⚠▲▼△▽]\s*/g, '']];
export function sach(v, { toi = 4000, dam = true } = {}) {
  if (v == null || typeof v === 'boolean' || (typeof v === 'number' && !Number.isFinite(v))) return '';
  if (typeof v === 'object') return Array.isArray(v) ? sach(v.slice(0, 40).map((x) => sach(x, { toi, dam })).filter(Boolean).join(' '), { toi, dam }) : sach(v.chu ?? v.text ?? v.noi_dung ?? '', { toi, dam });
  let s = String(v).normalize('NFC').replace(/<\/?[a-z][^<>]{0,200}>/gi, '').replace(/^\s{0,3}#{1,6}\s+/gm, '').replace(/`+/g, '').replace(/\[([^\]]+)\]\((?:https?:)?[^)]*\)/g, '$1');
  for (const [a, b] of DOI_KT) s = s.replace(a, b);
  s = s.replace(/ còn\/lên /g, ' sang ').replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '').replace(/__([^_]+)__/g, '**$1**').replace(/[ \t]{2,}/g, ' ').replace(/\s+([,.;:!?])(?=\s|$)/g, '$1').trim();
  if (!dam) s = s.replace(/\*\*/g, '');
  else if ((s.match(/\*\*/g) || []).length % 2) { const i = s.lastIndexOf('**'); s = s.slice(0, i) + s.slice(i + 2); }   // dấu ** lẻ
  s = s.replace(/(^|[^*])\*(?!\*)([^*\n]+)\*(?!\*)/g, '$1$2');
  s = s.replace(/(\d) (?=(?:triệu|tỷ|nghìn|đồng|giờ|đơn|người|cửa hàng|ngày|sản phẩm|chiếc|lượt)(?![\p{L}]))/gu, '$1\u00a0');   // không ngắt dòng giữa số và đơn vị
  return s.length > toi ? s.slice(0, toi).replace(/\s+\S*$/, '') + '…' : s;
}
// AI đôi khi trả danh sách dưới dạng chuỗi JSON, {item:[…]} hoặc {0:…,1:…}
const moJson = (v) => { if (typeof v === 'string' && /^\s*[[{]/.test(v)) { try { return JSON.parse(v); } catch { /* giữ nguyên chữ */ } } return v; };
const mang = (v0) => {
  const v = moJson(v0);
  if (Array.isArray(v)) return v;
  if (v == null || v === '') return [];
  if (typeof v === 'object') { const k = Object.keys(v); if (k.length === 1 && /^(item|items|ds|list|muc)$/.test(k[0]) && Array.isArray(v[k[0]])) return v[k[0]]; if (k.length && k.every((x) => /^\d+$/.test(x))) return Object.values(v); }
  return [v];
};
// khóa viết lệch ('vie', 'tieuDe', 'viecs'…) → đưa về đúng khóa khi khóa đúng đang trống và nội dung đúng dạng
const KHOA = ['kieu_bc', 'tieu_de', 'mot_cau', 'tom_tat', 'phan', 'viec', 'nhin_lai', 'gioi_han', 'so_dau', 'hinh_chinh'];
const DANG = { viec: (d) => d.some((x) => x?.viec), phan: (d) => d.some((x) => x?.khoi), nhin_lai: (d) => d.some((x) => x?.viec), tom_tat: (d) => d.some((x) => typeof x === 'string' || x?.chu), gioi_han: (d) => d.some((x) => typeof x === 'string'), so_dau: (d) => d.some((x) => x?.d) };
const tenTran = (k) => String(k).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z]/g, '');
const trong = (v) => v == null || v === '' || (typeof v === 'object' && !Object.keys(v).length);
function gomKhoa(b0, canh) {
  const b = { ...b0 }, la = Object.keys(b).filter((k) => !KHOA.includes(k) && k !== 'v');
  for (const K of KHOA) {
    if (!trong(moJson(b[K]))) continue;
    const c = tenTran(K), k = la.find((x) => { const a = tenTran(x); return a === c || (a.length >= 3 && c.startsWith(a)) || (a.startsWith(c) && a.length <= c.length + 2); });
    if (!k || trong(b[k]) || (DANG[K] && !DANG[K](mang(b[k])))) continue;
    b[K] = moJson(b[k]); la.splice(la.indexOf(k), 1); canh.push(`Khóa ${k} đọc thành ${K}`);
  }
  if (la.length) canh.push('Khóa lạ, không dùng: ' + la.join(', '));
  return b;
}
// 'Doanh thu cửa hàng (triệu mỗi ngày)' → đơn vị đã in cạnh số, không nhắc lại trong tên
const tenSo = (t, nhieu) => { const s = sach(t, { toi: 80, dam: false }), g = s.replace(/\s*\((?=[^()]*(?:triệu|nghìn|tỷ|đồng|giờ|đơn|%|lượt|người))[^()]*\)\s*$/i, ''); return (g && g !== s ? g + (nhieu && /mỗi ngày/i.test(s) && !/mỗi ngày/i.test(g) ? ' mỗi ngày' : '') : s) || undefined; };
const DIEM = /\.diem$/;   // điểm chấm chỉ để xếp nhóm, không đưa ra báo cáo
const kiemOk = (v, toi) => { const s = sach(v, { toi }); return s.replace(/\*/g, '').split(/\s+/).length >= 4 ? s : ''; };   // 'cao', 'vừa'… không phải cách kiểm chứng
const boCham = (s) => s.replace(/[.\s]+$/, '');
const loaiY = (v) => (/gia|thuyet|hypo|phong|doan/i.test(String(v || '')) ? 'gia_thuyet' : 'can_cu');
const tinY = (v) => (/cao|high/i.test(v || '') ? 'cao' : /thap|low/i.test(v || '') ? 'thap' : /vua|trung|med/i.test(v || '') ? 'vua' : null);
const muiVe = (v) => ({ tot: 'tot', xau: 'xau', thuong: 'thuong', tich_cuc: 'tot', tieu_cuc: 'xau', canh_bao: 'xau' }[v] || 'thuong');
const ngayOk = (v) => (/^\d{4}-\d{2}-\d{2}/.test(String(v || '')) && !Number.isNaN(Date.parse(String(v).slice(0, 10))) ? String(v).slice(0, 10) : null);
const y1 = (x) => {
  const chu = sach(typeof x === 'string' ? x : x?.chu ?? x?.y ?? x?.noi_dung ?? '', { toi: 900 });
  if (!chu) return null;
  const o = typeof x === 'object' && x ? x : {};
  return { chu, loai: loaiY(o.loai), tin: tinY(o.tin) || (kiemOk(o.kiem, 400) ? null : tinY(o.kiem)), kiem: kiemOk(o.kiem, 400).replace(/\*\*/g, '') || null };
};

// Báo cáo khu vực tập trung cửa hàng và đội sale; TikTok có báo cáo riêng, ở đây chỉ dùng để xét giờ công (người phát trực tiếp chấm công tại cửa hàng)
const TT_SO = /(^|\.)(dt|don)_onl(_moc)?$/;
const phanTiktok = (t) => /tik\s*tok|bán online|phát trực tiếp/i.test(t) && !/giờ công|giờ làm|nhân sự/i.test(t);

function khoi1(k, goi, canh) {
  if (typeof k === 'string') k = { k: 'van', chu: k };
  if (!k || typeof k !== 'object') return null;
  const bo = (vs) => { canh.push(`Bỏ khối ${k.k || '?'}: ${vs}`); return null; };
  const tieu = boCham(sach(k.tieu ?? k.tieu_de, { toi: 160, dam: false }));
  const loai = k.k || (k.chu ? 'van' : '');
  switch (loai) {
    case 'van': { const chu = sach(k.chu ?? k.noi_dung); return chu ? { k: 'van', chu } : null; }
    case 'y': { const ds = mang(k.ds ?? k.y).map(y1).filter(Boolean).slice(0, 8); return ds.length ? { k: 'y', ds } : null; }
    case 'so': {
      const ds = mang(k.ds).map((o) => (typeof o === 'string' ? { d: o } : o)).filter((o) => o?.d && !DIEM.test(o.d) && !(canh.kv && TT_SO.test(o.d)));
      const co = ds.filter((o) => oSo(goi, o)).slice(0, 6);
      if (co.length < ds.length) canh.push('Thẻ số không có trong gói: ' + ds.filter((o) => !oSo(goi, o)).map((o) => o.d).join(', '));
      return co.length ? { k: 'so', ds: co.map((o) => ({ d: String(o.d), ten: tenSo(o.ten, n0(goiDh(goi).n) > 1), moc: o.moc })) } : null;
    }
    case 'bd': {
      const l = String(k.loai || ''), t0 = moJson(k.ts), ts = { ...(t0 && typeof t0 === 'object' && !Array.isArray(t0) ? t0 : {}) };
      if (!LOAI_BD.includes(l)) return bo('không có mã biểu đồ ' + l);
      if (canh.kv && TT_SO.test(ts.chi_so || '')) return bo(`biểu đồ ${l} về TikTok, ngoài phạm vi báo cáo khu vực`);
      if (canh.kv) delete ts.onl;
      if (!coDuLieu(l, goi, ts)) return bo(`biểu đồ ${l} thiếu dữ liệu`);
      return { k: 'bd', loai: l, tieu, chu: sach(k.chu, { toi: 600 }), ts };
    }
    case 'bang': {
      const l = LOAI_BANG.includes(k.loai) ? k.loai : k.loai === 'cua_hang' ? 'ch' : null;
      if (!l) return bo('không có mã bảng ' + k.loai);
      const cot = [...new Set(mang(k.cot).map((c) => COT_DOI[c] || c))].filter((c) => COT_BANG.includes(c) && c !== 'ten').slice(0, 7);
      const laCh = l === 'ch' || l === 'ch_xep';
      const o = { k: 'bang', loai: l, tieu, ds: mang(k.ds).map(String), cot, n: Math.min(30, Math.max(1, Number(k.n) || (laCh ? 10 : 8))) };
      if (l === 'ngay') return dsTuan(goi) ? { ...o, ds: [], n: 8 } : bo('không đủ ngày để lập bảng ngày');
      if (laCh) { const c = goiDh(goi).ch || []; if (!c.length || (o.ds.length && !o.ds.some((m) => timCh(goi, m)))) return bo('bảng cửa hàng không có dòng nào'); }
      else if (!coDuLieu(l === 'sp_chinh' ? 'top_chinh' : l === 'sp_sale' ? 'top_sale' : 'ns_bang', goi, { ds: o.ds })) return bo(`bảng ${l} thiếu dữ liệu`);
      return o;
    }
    case 'bang_rieng': {
      let cot = mang(k.cot).map((c) => sach(typeof c === 'object' ? c?.ten ?? c?.chu : c, { toi: 40, dam: false })).slice(0, 7);
      const khoaC = mang(k.cot).map((c) => (typeof c === 'object' ? c?.k ?? c?.khoa ?? c?.ten : c));
      const TR = (v) => v === '—' || /^[-–−.?\s]*$/.test(String(v)) || /^(null|n\/a|không rõ|chưa rõ)$/i.test(String(v));
      let dong = mang(k.dong).map(moJson).filter((r) => r && typeof r === 'object').slice(0, 24).map((r) => cot.map((c, i) => { const v = Array.isArray(r) ? r[i] : r[khoaC[i]] ?? r[c]; return typeof v === 'number' && Number.isFinite(v) ? v : sach(v, { toi: 160 }) || '—'; }));
      // đơn vị đã nằm ở tiêu đề cột thì bỏ trong ô ('6,4 km' dưới cột 'Quãng đường (km)')
      cot.forEach((c, i) => { const dv = /\(([^()]{1,12})\)\s*$/.exec(c)?.[1]; if (dv) dong.forEach((r) => { if (typeof r[i] === 'string' && r[i].toLowerCase().endsWith(' ' + dv.toLowerCase())) r[i] = r[i].slice(0, -dv.length).trim(); else if (typeof r[i] === 'string' && r[i].toLowerCase().endsWith('\u00a0' + dv.toLowerCase())) r[i] = r[i].slice(0, -dv.length - 1).trim(); }); });
      const n0D = dong.length; dong = dong.filter((r) => r.filter((v) => !TR(v)).length >= Math.min(2, cot.length));   // dòng gần như trống
      if (dong.length < n0D) canh.push(`Bảng riêng bỏ ${n0D - dong.length} dòng trống`);
      const giu = cot.map((_, i) => i === 0 || dong.filter((r) => TR(r[i])).length * 2 < dong.length);                   // cột thiếu từ một nửa số ô trở lên
      if (giu.includes(false)) { canh.push('Bảng riêng bỏ cột thiếu số: ' + cot.filter((_, i) => !giu[i]).join(', ')); cot = cot.filter((_, i) => giu[i]); dong = dong.map((r) => r.filter((_, i) => giu[i])); }
      const thieu = dong.reduce((s, r) => s + r.filter(TR).length, 0); if (thieu) { canh.push(`Bảng riêng còn ${thieu} ô chưa có số`); dong = dong.map((r) => r.map((v) => (TR(v) ? 'chưa rõ' : v))); }
      if (cot.length < 2 || !dong.length) return bo('bảng riêng không đủ cột hoặc dòng');
      const nho = dong.some((r) => r.some((v) => /\S\s*\(trước[^()]*\)$/.test(String(v))));   // 'x (trước y)' được in y thành dòng nhỏ bên dưới
      return { k: 'bang_rieng', tieu: nho ? String(tieu || '').replace(/(số )?trong ngoặc là/i, 'số nhỏ là') : tieu, cot, dong, nguon: sach(k.nguon, { toi: 300, dam: false }) };
    }
    case 'ho_so': return timCh(goi, k.ma) ? { k: 'ho_so', ma: k.ma, chu: sach(k.chu, { toi: 1200 }) } : bo('không có cửa hàng mã ' + k.ma);
    case 'gia_thuyet': {
      const chu = sach(k.chu, { toi: 900 });
      if (!chu) return null;
      const ds = (v) => mang(v).map((x) => sach(x, { toi: 400 })).filter(Boolean).slice(0, 5);
      return { k: 'gia_thuyet', chu, ung_ho: ds(k.ung_ho), phan_bac: ds(k.phan_bac), kiem: kiemOk(k.kiem, 500) };
    }
    case 'nhan': { const chu = sach(k.chu, { toi: 420 }); return chu ? { k: 'nhan', chu, muc: muiVe(k.muc) } : null; }
    default:
      if (k.chu) { canh.push('Khối lạ ' + loai + ' chuyển thành đoạn văn'); return { k: 'van', chu: sach(k.chu) }; }
      return bo('không nhận ra loại khối');
  }
}

// gói số liệu: bảo đảm các danh sách đúng là danh sách, bỏ phần tử rỗng (gói cũ hoặc thiếu phần vẫn đọc được)
const dsOk = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
// tổng cửa hàng, đội sale và TikTok; mỗi giờ công tính cả TikTok — máy chủ có sẵn thì giữ, chưa có thì tính từ các phần
const cong = (...ds) => (ds.some(coSo) ? ds.reduce((s, v) => s + n0(v), 0) : null);
function themCa(x) {
  if (!x || typeof x !== 'object' || !coSo(x.dt) || !coSo(x.dt_onl) || ('dt_ca' in x && x.dt_ca == null)) return x;   // trước 01/10/2026 TikTok chưa đủ số: máy chủ để trống
  const dt_ca = coSo(x.dt_ca) ? Number(x.dt_ca) : cong(coSo(x.dt_diem) ? x.dt_diem : cong(x.dt, x.dt_doi), x.dt_onl);
  return { ...x, dt_ca, dt_gio_ca: coSo(x.dt_gio_ca) ? Number(x.dt_gio_ca) : n0(x.gio) > 0 ? Math.round(dt_ca / x.gio) : null };
}
function themCaCh(c) {
  const x = themCa(c); if (!coSo(x.dt_ca) || !coSo(c.dt_moc)) return x;
  const m = coSo(c.dt_ca_moc) ? Number(c.dt_ca_moc) : cong(coSo(c.dt_diem_moc) ? c.dt_diem_moc : cong(c.dt_moc, c.dt_doi_moc), c.dt_onl_moc);
  return { ...x, dt_ca_moc: m, dt_gio_ca_moc: coSo(c.dt_gio_ca_moc) ? Number(c.dt_gio_ca_moc) : n0(c.gio_moc) > 0 ? Math.round(m / c.gio_moc) : null, co_tt: typeof c.co_tt === 'boolean' ? c.co_tt : m > 0 && n0(c.dt_onl_moc) / m >= 0.15 };
}
export function chuanGoi(goi) {
  const g = goi && typeof goi === 'object' && !Array.isArray(goi) ? goi : {}, dh = goiDh(g), h = g.hg && typeof g.hg === 'object' ? g.hg : {};
  const moc = dh.moc && typeof dh.moc === 'object' ? Object.fromEntries(Object.entries(dh.moc).map(([k, v]) => [k, themCa(v)])) : dh.moc;
  return { ...g, dh: { ...dh, tb: themCa(dh.tb), tong: themCa(dh.tong), moc, ch: dsOk(dh.ch).filter((c) => c.ma).map(themCaCh), ngay: dsOk(dh.ngay).map(themCa), gio: dsOk(dh.gio) }, hg: { ...h, top_chinh: dsOk(h.top_chinh ?? h.top?.chinh), top_sale: dsOk(h.top_sale ?? h.top?.sale) } };
}

// Báo cáo tuần luôn có đủ bảy ngày và danh sách cửa hàng đổi nhóm, dù bài viết không nhắc tới (số do máy lấy từ gói, câu tiêu đề tính từ số)
function phanTuan(phan, goi, hinh_chinh) {
  const co = (f) => phan.some((p) => p.khoi.some(f)), dau = [], cuoi = [], t = dsTuan(goi), dn = dsDoiNhom(goi);
  if (t && !co((k) => k.k === 'bang' && k.loai === 'ngay')) {
    const x = [...t.ngay].sort((a, b) => b.tong - a.tong), a = x[0], b = x[x.length - 1], hinh = hinh_chinh?.loai !== 'tuan_ngay' && !co((k) => k.loai === 'tuan_ngay');
    dau.push({ tieu_de: `${thuCua(a.ngay)} bán cao nhất ${trieu(a.tong, 0)} triệu, ${thuCua(b.ngay)} thấp nhất ${trieu(b.tong, 0)} triệu`, may: true, khoi: [hinh && { k: 'bd', loai: 'tuan_ngay', tieu: '', chu: '', ts: {} }, { k: 'bang', loai: 'ngay', tieu: 'Từng ngày trong tuần', ds: [], cot: [], n: 8 }].filter(Boolean) });
  }
  if (dn && !co((k) => k.loai === 'doi_nhom')) cuoi.push({ tieu_de: dn.xuong.length && dn.len.length ? `${so(dn.xuong.length)} cửa hàng xuống nhóm, ${so(dn.len.length)} cửa hàng lên nhóm so với ngày ${ddmm(dn.tu)}` : `${so(dn.xuong.length || dn.len.length)} cửa hàng ${dn.xuong.length ? 'xuống' : 'lên'} nhóm so với ngày ${ddmm(dn.tu)}`, may: true, khoi: [{ k: 'bd', loai: 'doi_nhom', tieu: 'Cửa hàng đổi nhóm xếp loại trong tuần', chu: '', ts: {} }] });
  return [...dau, ...phan, ...cuoi];
}

export function chuan(bao_cao, goi) {
  let b = bao_cao;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = { phan: [{ tieu_de: 'Nội dung', khoi: [b] }] }; } }
  const canh = [], dh = goiDh(goi), daVe = new Set(), nhieu = n0(dh.n) > 1, tuan = laTuan(dh);
  b = gomKhoa(Array.isArray(b) ? { phan: b } : b && typeof b === 'object' ? b : {}, canh);
  Object.defineProperty(canh, 'kv', { value: b.pham_vi !== 'tiktok', enumerable: false });   // báo cáo khu vực: áp giới hạn phạm vi TikTok
  const so_dau = mang(b.so_dau).map((o) => (typeof o === 'string' ? { d: o } : o)).filter((o) => o?.d && !DIEM.test(o.d) && !(canh.kv && TT_SO.test(o.d)) && oSo(goi, o)).map((o) => ({ d: String(o.d), ten: tenSo(o.ten, nhieu), moc: o.moc })).slice(0, 6);
  const khoaSo = (o) => String(o.d).replace(/^dh\./, '').replace(/^tong\./, 'tb.'), daIn = new Set(so_dau.length >= 3 ? so_dau.map(khoaSo) : []);
  let phan = mang(b.phan).filter((p) => { const t = sach(p?.tieu_de ?? p?.tieu, { toi: 220, dam: false }); if (!canh.kv || !phanTiktok(t)) return true; canh.push('Bỏ phần riêng về TikTok (có báo cáo riêng): ' + t); return false; }).map((p, i) => {
    if (typeof p === 'string') p = { tieu_de: '', khoi: [p] };
    const khoi = mang(p?.khoi ?? p?.noi_dung).map((k) => khoi1(moJson(k), goi, canh)).filter(Boolean).filter((k) => {
      if (k.k === 'so' && k.ds.every((o) => daIn.has(khoaSo(o)))) { canh.push('Bỏ dải số trùng với số đầu báo cáo'); return false; }
      if (k.k !== 'bd') return true;                      // cùng một hình không vẽ hai lần
      const m = k.loai + JSON.stringify(k.ts || {}); if (daVe.has(m)) { canh.push('Bỏ biểu đồ trùng ' + k.loai); return false; } daVe.add(m); return true;
    });
    return { tieu_de: boCham(sach(p?.tieu_de ?? p?.tieu, { toi: 220, dam: false })) || (i === 0 ? 'Diễn biến chính' : 'Phân tích thêm'), khoi };
  }).filter((p) => p.khoi.length).slice(0, 9);

  // hình chủ đạo: sai mã biểu đồ thì đoán theo tiêu đề AI đặt, khi đó dùng tiêu đề chung của hình (không gán lời AI cho hình khác)
  const hc = moJson(b.hinh_chinh), hO = typeof hc === 'string' ? { loai: hc } : hc && typeof hc === 'object' && !Array.isArray(hc) ? hc : {}, hTs = moJson(hO.ts), hT = hTs && typeof hTs === 'object' && !Array.isArray(hTs) ? hTs : {};
  let hinh_chinh = null; const hL = [hO.loai, hO.bd, hO.ma, hT.loai].find((x) => LOAI_BD.includes(x)), hTieu = sach(hO.tieu ?? hO.tieu_de, { toi: 160, dam: false });
  if (canh.kv) delete hT.onl;
  if (hL && coDuLieu(hL, goi, hT) && !(canh.kv && TT_SO.test(hT.chi_so || ''))) hinh_chinh = { loai: hL, tieu: hTieu, chu: sach(hO.chu, { toi: 500 }), ts: hT };
  else if (!trong(hO)) {
    const doan = [[/đội sale/i, 'quay_doi'], [/bảy ngày|7 ngày trong tuần/i, 'tuan_ngay'], [/mỗi giờ công/i, 'dt_gio_ngay'], [/theo giờ|khung giờ/i, 'gio_trong_ngay'], [/do đâu|vì sao|nguyên nhân/i, 'vi_sao_cau'], [/cửa hàng/i, 'lech_ch']].find(([m, l]) => m.test(hTieu) && coDuLieu(l, goi, {}))?.[1];
    if (doan) hinh_chinh = { loai: doan, tieu: '', chu: '', ts: {} };
    canh.push(`Hình chủ đạo không vẽ được (${hO.loai || 'thiếu mã'}), ${doan ? 'thay bằng ' + doan : 'tự chọn theo kiểu báo cáo'}`);
  }

  // phần nói về giờ công luôn kèm hình hai cách tính (có và không có TikTok), để không kết luận vội về cửa hàng đang phát trực tiếp
  if (canh.kv && n0(dh.tb?.dt_onl) > 0 && coDuLieu('gio_hai_cach', goi, {}) && hinh_chinh?.loai !== 'gio_hai_cach' && !phan.some((p) => p.khoi.some((k) => k.loai === 'gio_hai_cach'))) {
    const coBd = (x, ...l) => x.khoi.some((k) => l.includes(k.loai)), noi = phan.filter((x) => /giờ công|giờ vào ca|đổi ca|xếp ca/i.test(x.tieu_de) || coBd(x, 'dt_gio_ngay', 'nguoi_theo_gio'));
    const p = noi.find((x) => coBd(x, 'dt_gio_ngay')) || noi.find((x) => coBd(x, 'nguoi_theo_gio')) || [...noi].reverse().find((x) => !x.khoi.some((k) => k.k === 'bang_rieng')) || noi[noi.length - 1];
    // chỉ đứng cuối một phần nói về giờ công hoặc cuối phần thân; bản in chọn trong các chỗ này chỗ để trống ít giấy nhất
    if (p) { noi.forEach((x) => { x.cho_gio = 1; }); if (!phan[phan.length - 1].cho_gio) phan[phan.length - 1].cho_gio = 2; p.khoi.push({ k: 'bd', loai: 'gio_hai_cach', tieu: '', chu: '', ts: { n: 8 }, tu_chen: true }); canh.push('Thêm hình giờ công theo hai cách tính vào phần: ' + p.tieu_de); }
  }
  if (tuan) { if (!hinh_chinh && !phan.some((p) => p.khoi.some((k) => k.loai === 'tuan_ngay')) && coDuLieu('tuan_ngay', goi, {})) hinh_chinh = { loai: 'tuan_ngay', tieu: '', chu: '', ts: {} }; phan = phanTuan(phan, goi, hinh_chinh); }

  const viec = mang(b.viec).map((v) => {
    v = moJson(v);
    if (typeof v === 'string') v = { viec: v };
    const t = sach(v?.viec, { toi: 400 }); if (!t) return null;
    return { viec: t, ai: sach(v.ai, { toi: 80, dam: false }) || 'Chưa phân công', han: ngayOk(v.han), ma_ch: timCh(goi, v.ma_ch) ? v.ma_ch : null, chi_so: CHI_SO[v.chi_so] ? v.chi_so : null,
      huong: v.huong === 'giam' ? 'giam' : 'tang', muc_tieu: coSo(v.muc_tieu) ? Number(v.muc_tieu) : null, vi_sao: sach(v.vi_sao, { toi: 500 }) };
  }).filter(Boolean).slice(0, 6);
  const nhin_lai = mang(b.nhin_lai).map((v) => { const t = sach(typeof v === 'string' ? v : v?.viec, { toi: 400 }); return t ? { viec: t, ket_qua: ['dat', 'chua', 'khong_do'].includes(v?.ket_qua) ? v.ket_qua : 'khong_do', chu: sach(v?.chu, { toi: 500 }) } : null; }).filter(Boolean).slice(0, 6);

  const ngay = dh.den ? `${thuCua(dh.den)} ${ngayVN(dh.den)}` : '';
  const kl = sach(dh.ket_luan, { toi: 300 });
  const tieu_de = boCham(sach(b.tieu_de, { toi: 220, dam: false })) || boCham(kl) || `Tình hình khu vực ${dh.ten_kv || ''} ${ngay}`.trim();
  const mot_cau = sach(b.mot_cau, { toi: 500 }) || (kl && boCham(kl) !== tieu_de ? kl : '');
  if (!b.tieu_de) canh.push('Thiếu tiêu đề, lấy câu kết luận của hệ thống');
  if (!viec.length) canh.push('Không có việc cần làm');
  return {
    v: 1, kieu_bc: tuan ? 'tuan' : KIEU_BC.includes(b.kieu_bc) ? b.kieu_bc : phan.length > 3 ? 'chuyen_de' : 'diem_tin', tieu_de, mot_cau,
    tom_tat: mang(b.tom_tat).map(y1).filter(Boolean).filter((y) => { if (!canh.kv || !/^\W*tik\s*tok/i.test(y.chu) || !phanTiktok(y.chu)) return true; canh.push('Bỏ ý tóm tắt riêng về TikTok'); return false; }).slice(0, 6), phan, viec, nhin_lai,
    gioi_han: [...new Set(mang(b.gioi_han).map((x) => sach(x, { toi: 500 })).filter(Boolean))].slice(0, 8),
    so_dau: so_dau.length ? so_dau : undefined, hinh_chinh, canh,
  };
}
