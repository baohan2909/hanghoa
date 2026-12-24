// NEW - 3.243.0: BÁO CÁO AI — phần lõi 2/4: chuẩn hóa bản `bao_cao` do AI viết trước khi vẽ.
// Trang đọc và PDF chỉ nhận bản đã qua đây, nên AI trả thiếu khóa, sai kiểu, thừa khối lạ vẫn không vỡ trang.
// chuan(bao_cao, goi) → { v, kieu_bc, tieu_de, mot_cau, tom_tat, phan, viec, nhin_lai, gioi_han, canh: [điều đã sửa / bỏ] }
import { goiDh, coSo, oSo, timCh, TEN_KIEU, CHI_SO, thuCua, ngayVN } from './du_lieu.js';
import { coDuLieu, LOAI_BD } from './ve.js';

export const KIEU_BC = Object.keys(TEN_KIEU);
const LOAI_BANG = ['ch', 'ch_xep', 'sp_chinh', 'sp_sale', 'ns'];
export const COT_BANG = ['ten', 'xep', 'diem', 'dt', 'dt_doi', 'dt_diem', 'doi', 'dt_moc', 'lech', 'lech_pt', 'dt_truoc', 'dt_tb7', 'dt_t11', 'don', 'sl', 'gtd', 'spd', 'gio', 'gio_moc', 'gio_xua', 'gio_lech', 'nv', 'nv_moc', 'dt_gio', 'dt_gio_moc', 'bh_pt', 'sale_pt', 'sale_sl_pt', 'het', 'phien', 'mua', 'ly_do', 'sp14'];
const COT_DOI = { cua_hang: 'ten', doanh_thu: 'dt', gio_cong: 'gio', nhan_su: 'nv', xep_loai: 'xep', hieu_suat: 'dt_gio', chenh_lech: 'lech', ma: 'ten' };

// ký tự phông Be Vietnam Pro không có (mũi tên, dấu so sánh…) → chữ tương đương; bỏ thẻ HTML, tiêu đề markdown, emoji
const DOI_KT = [[/(\d[^\s→⇒➜➔]*)\s*[→⇒➜➔]\s*(?=[\d−-])/g, '$1 còn/lên '], [/\s*[→⇒➜➔]\s*/g, ' sang '], [/≥\s*/g, 'từ '], [/≤\s*/g, 'tối đa '], [/≈\s*|~\s*(?=\d)/g, 'khoảng '], [/≠/g, 'khác'], [/[\u2011\u2010]/g, '-'], [/[\u2009\u202f\u2007]/g, '\u00a0'], [/[\u200b-\u200d\ufeff\ufe0f]/g, ''],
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
const mang = (v) => (Array.isArray(v) ? v : v == null || v === '' ? [] : [v]);
const boCham = (s) => s.replace(/[.\s]+$/, '');
const loaiY = (v) => (/gia|thuyet|hypo|phong|doan/i.test(String(v || '')) ? 'gia_thuyet' : 'can_cu');
const tinY = (v) => (/cao|high/i.test(v || '') ? 'cao' : /thap|low/i.test(v || '') ? 'thap' : /vua|trung|med/i.test(v || '') ? 'vua' : null);
const muiVe = (v) => ({ tot: 'tot', xau: 'xau', thuong: 'thuong', tich_cuc: 'tot', tieu_cuc: 'xau', canh_bao: 'xau' }[v] || 'thuong');
const ngayOk = (v) => (/^\d{4}-\d{2}-\d{2}/.test(String(v || '')) && !Number.isNaN(Date.parse(String(v).slice(0, 10))) ? String(v).slice(0, 10) : null);
const y1 = (x) => {
  const chu = sach(typeof x === 'string' ? x : x?.chu ?? x?.y ?? x?.noi_dung ?? '', { toi: 900 });
  if (!chu) return null;
  const o = typeof x === 'object' && x ? x : {};
  return { chu, loai: loaiY(o.loai), tin: tinY(o.tin), kiem: sach(o.kiem, { toi: 400, dam: false }) || null };
};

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
      const ds = mang(k.ds).map((o) => (typeof o === 'string' ? { d: o } : o)).filter((o) => o?.d);
      const co = ds.filter((o) => oSo(goi, o)).slice(0, 6);
      if (co.length < ds.length) canh.push('Thẻ số không có trong gói: ' + ds.filter((o) => !oSo(goi, o)).map((o) => o.d).join(', '));
      return co.length ? { k: 'so', ds: co.map((o) => ({ d: String(o.d), ten: sach(o.ten, { toi: 60, dam: false }) || undefined, moc: o.moc })) } : null;
    }
    case 'bd': {
      const l = String(k.loai || ''), ts = { ...(k.ts && typeof k.ts === 'object' ? k.ts : {}) };
      if (!LOAI_BD.includes(l)) return bo('không có mã biểu đồ ' + l);
      if (!coDuLieu(l, goi, ts)) return bo(`biểu đồ ${l} thiếu dữ liệu`);
      return { k: 'bd', loai: l, tieu, chu: sach(k.chu, { toi: 600 }), ts };
    }
    case 'bang': {
      const l = LOAI_BANG.includes(k.loai) ? k.loai : k.loai === 'cua_hang' ? 'ch' : null;
      if (!l) return bo('không có mã bảng ' + k.loai);
      const cot = [...new Set(mang(k.cot).map((c) => COT_DOI[c] || c))].filter((c) => COT_BANG.includes(c) && c !== 'ten').slice(0, 7);
      const laCh = l === 'ch' || l === 'ch_xep';
      const o = { k: 'bang', loai: l, tieu, ds: mang(k.ds).map(String), cot, n: Math.min(30, Math.max(1, Number(k.n) || (laCh ? 10 : 8))) };
      if (laCh) { const c = goiDh(goi).ch || []; if (!c.length || (o.ds.length && !o.ds.some((m) => timCh(goi, m)))) return bo('bảng cửa hàng không có dòng nào'); }
      else if (!coDuLieu(l === 'sp_chinh' ? 'top_chinh' : l === 'sp_sale' ? 'top_sale' : 'ns_bang', goi, {})) return bo(`bảng ${l} thiếu dữ liệu`);
      return o;
    }
    case 'bang_rieng': {
      const cot = mang(k.cot).map((c) => sach(c, { toi: 40, dam: false })).slice(0, 7);
      const dong = mang(k.dong).filter(Array.isArray).slice(0, 24).map((r) => cot.map((_, i) => (typeof r[i] === 'number' && Number.isFinite(r[i]) ? r[i] : sach(r[i], { toi: 160 }) || '—')));
      if (cot.length < 2 || !dong.length) return bo('bảng riêng không đủ cột hoặc dòng');
      return { k: 'bang_rieng', tieu, cot, dong, nguon: sach(k.nguon, { toi: 300, dam: false }) };
    }
    case 'ho_so': return timCh(goi, k.ma) ? { k: 'ho_so', ma: k.ma, chu: sach(k.chu, { toi: 1200 }) } : bo('không có cửa hàng mã ' + k.ma);
    case 'gia_thuyet': {
      const chu = sach(k.chu, { toi: 900 });
      if (!chu) return null;
      const ds = (v) => mang(v).map((x) => sach(x, { toi: 400 })).filter(Boolean).slice(0, 5);
      return { k: 'gia_thuyet', chu, ung_ho: ds(k.ung_ho), phan_bac: ds(k.phan_bac), kiem: sach(k.kiem, { toi: 500 }) };
    }
    case 'nhan': { const chu = sach(k.chu, { toi: 420 }); return chu ? { k: 'nhan', chu, muc: muiVe(k.muc) } : null; }
    default:
      if (k.chu) { canh.push('Khối lạ ' + loai + ' chuyển thành đoạn văn'); return { k: 'van', chu: sach(k.chu) }; }
      return bo('không nhận ra loại khối');
  }
}

// gói số liệu: bảo đảm các danh sách đúng là danh sách, bỏ phần tử rỗng (gói cũ hoặc thiếu phần vẫn đọc được)
const dsOk = (v) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
export function chuanGoi(goi) {
  const g = goi && typeof goi === 'object' && !Array.isArray(goi) ? goi : {}, dh = goiDh(g), h = g.hg && typeof g.hg === 'object' ? g.hg : {};
  return { ...g, dh: { ...dh, ch: dsOk(dh.ch).filter((c) => c.ma), ngay: dsOk(dh.ngay), gio: dsOk(dh.gio) }, hg: { ...h, top_chinh: dsOk(h.top_chinh ?? h.top?.chinh), top_sale: dsOk(h.top_sale ?? h.top?.sale) } };
}

export function chuan(bao_cao, goi) {
  let b = bao_cao;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch { b = { phan: [{ tieu_de: 'Nội dung', khoi: [b] }] }; } }
  b = b && typeof b === 'object' ? b : {};
  const canh = [], dh = goiDh(goi), daVe = new Set();
  const phan = mang(b.phan).map((p, i) => {
    if (typeof p === 'string') p = { tieu_de: '', khoi: [p] };
    const khoi = mang(p?.khoi ?? p?.noi_dung).map((k) => khoi1(k, goi, canh)).filter(Boolean).filter((k) => {
      if (k.k !== 'bd') return true;                      // cùng một hình không vẽ hai lần
      const m = k.loai + JSON.stringify(k.ts || {}); if (daVe.has(m)) { canh.push('Bỏ biểu đồ trùng ' + k.loai); return false; } daVe.add(m); return true;
    });
    return { tieu_de: boCham(sach(p?.tieu_de ?? p?.tieu, { toi: 220, dam: false })) || (i === 0 ? 'Diễn biến chính' : 'Phân tích thêm'), khoi };
  }).filter((p) => p.khoi.length).slice(0, 9);

  const viec = mang(b.viec).map((v) => {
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
  return {
    v: 1, kieu_bc: KIEU_BC.includes(b.kieu_bc) ? b.kieu_bc : phan.length > 3 ? 'chuyen_de' : 'diem_tin', tieu_de, mot_cau,
    tom_tat: mang(b.tom_tat).map(y1).filter(Boolean).slice(0, 6), phan, viec, nhin_lai,
    gioi_han: [...new Set(mang(b.gioi_han).map((x) => sach(x, { toi: 500 })).filter(Boolean))].slice(0, 8),
    so_dau: Array.isArray(b.so_dau) ? b.so_dau.filter((o) => oSo(goi, o)) : undefined, canh,
  };
}
