// NEW - 26/12/2026: CỬA HÀNG BÁO, chỉ dùng cho phần báo cáo phân tích riêng của TP.HCM và bản tổng hợp riêng (không vào mẫu chung các khu vực).
//   Nguồn: cửa hàng trả lời bằng giọng nói ở app Chấm công (Chia sẻ bán hàng), đã chuyển thành chữ và biên tập → _fn_b3_bao (SQL 462).
//   Mỗi lời kể được so lại với số bán, số khách, hàng sale ở gần và tồn kho, rồi mới kết luận cửa hàng đang vướng gì. Chỗ nào không có số để so thì nói rõ là cần người xem.
//   Không nêu tên nhân viên, không nhận xét người trả lời.
import { To, X0, W, DAY, C, so, tien, lech, pt, mauLech, ddmm, sum, noi } from './khung.js';
import { KHO } from './ve.js';
import { dungSo } from './so_lieu.js';
import { duLieu, hoa } from './chu.js';

const bo = (t) => String(t || '').replace(/\s*\((có đoạn|có đoạn về|số lượng|độ tuổi|tên các)[^)]*\)/g, '').replace(/[.\s]+$/, '').trim();
const cauDau = (t) => bo(String(t || '').split(/(?<=[.!?])\s+/)[0]);
const LOAI = { hang: 'Hàng khách cần', sale: 'Khách tìm hàng sale', duong: 'Đường đi, lối vào', sua: 'Mặt ngoài cửa hàng', khac: 'Việc khác' };
const loaiViec = (t) => (/đường|ngã tư|bị rào|bụi|mặt bằng|nhận biết|lối vào|để xe|chạy xe/i.test(t) && !/cửa cuốn/i.test(t) ? 'duong' : /cửa cuốn|bảng hiệu|logo|đèn|cửa kính|vệ sinh|hư hỏng/i.test(t) ? 'sua' : /^(bổ sung|thêm|hàng hóa)/i.test(t) ? 'hang' : /sale|ưu đãi|giá mềm|cạnh tranh giá/i.test(t) ? 'sale' : /mẫu|màu|size|nón|mũ|hàng hóa|hết hàng/i.test(t) ? 'hang' : 'khac');
const don = (v) => so(v, 1);

export function loiKe(S, ma) {   // gom lời kể + đối chiếu của một cửa hàng; không có lời kể thì trả null
  const x = S.goi.bao?.ch?.[ma]; if (!x || !(x.tra || []).length) return null; const kho = (S._ke ||= new Map()); if (kho.has(ma)) return kho.get(ma);
  const y = x.tra.flatMap((t) => t.y || []), mo = x.tra.map((t) => t.mo).filter(Boolean), can = x.tra.flatMap((t) => t.can || []).map((t) => ({ t: bo(t), l: loaiViec(t) })), chu = [...mo, ...y.map((v) => v[1]), ...can.map((v) => v.t)].join(' ').toLowerCase(), co = (re) => re.test(chu);
  const boTien = (t) => { const v = t.split(/(?<=[.!?])\s+/), c = v.filter((z) => !/bán được[^.]*(triệu|nghìn|đồng)/i.test(z)); return (c.length ? c : v).join(' '); }, nayNgay = (v) => String(v || '').replace(/(?<!\p{L})(sáng |chiều |tối )?hôm qua(?!\p{L})/giu, (_, b) => `${b || ''}ngày ${ddmm(x.ngay)}`).replace(/(^|[.!?]\s+)(\p{Ll})/gu, (z) => z.toUpperCase()), s = x.so || {}, d = x.doi, sa = s.sale, k = x.vao || {}, dang = d && Date.parse(S.D) - Date.parse(d.den) < 2 * 864e5, tb = (a, b) => (b > 0 ? a / b : null), g7 = tb(s.dt7, s.don7), g11 = tb(s.dt11, s.don11), hoiSale = can.some((v) => v.l === 'sale') || co(/(hỏi|tìm|kiếm)[^.]{0,30}(hàng sale|sale)/), kiem = []; let nhan, m, loai;
  if (dang) { loai = 'doi'; nhan = 'Khách mua bên đội sale'; m = C.vang; kiem.push(`đội sale bán tại đây từ ${ddmm(d.tu)}, mỗi ngày ${tien(d.dt)} và ${so(d.don)} đơn. Trong cửa hàng còn ${don(d.trong)} đơn mỗi ngày, tháng 11 là ${don(s.don11)}. Khách vẫn đến nhưng mua bên đội`); }
  else if (sa) {
    const r = tb(sa.don, s.don11), q = tb(sa.dt, s.dt11), gs = tb(sa.dt, sa.don);
    if (r >= 1.3 && q >= 1.2) { loai = 'sale_tot'; nhan = 'Mở sale có tác dụng'; m = C.xanh; kiem.push(`từ khi mở sale ${ddmm(sa.tu)}, số đơn từ ${don(s.don11)} lên ${don(sa.don)} mỗi ngày, doanh thu gấp ${don(q)} lần tháng 11`); }
    else if (r >= 1.3) { loai = 'sale_re'; nhan = 'Đông khách hơn nhưng tiền chưa tăng'; m = C.vang; kiem.push(`khách mua tăng thật, từ ${don(s.don11)} lên ${don(sa.don)} đơn mỗi ngày, nhưng doanh thu ${q < 0.97 || q > 1.03 ? `${pt(lech(sa.dt, s.dt11))} so với` : 'vẫn ngang'} tháng 11 (${tien(sa.dt)}, trước là ${tien(s.dt11)}) vì mỗi đơn chỉ còn ${tien(gs)}, trước là ${tien(g11)}`); }
    else { loai = 'sale_chua'; nhan = 'Mở sale chưa có tác dụng'; m = C.do; kiem.push(`mở sale từ ${ddmm(sa.tu)} mà mới ${don(sa.don)} đơn mỗi ngày, tháng 11 là ${don(s.don11)}`); }
  } else {
    const r = tb(s.don7, s.don11), q = lech(s.dt7, s.dt11), vao = k.n7 >= 5 && k.n11 >= 15 && k.v7 >= s.don7 ? `, khách vào ${don(k.v7)} người, tháng 11 là ${don(k.v11)}` : '';
    if (d) kiem.push(`đội sale bán tại đây ${ddmm(d.tu)} đến ${ddmm(d.den)}, mỗi ngày ${tien(d.dt)}`);
    const av = g7 / g11, daiDon = `${don(s.don7)} đơn mỗi ngày, tháng 11 là ${don(s.don11)}`, daiGia = `mỗi đơn còn ${tien(g7)}, trước là ${tien(g11)}`;
    if (q >= -9) { const it = r < 0.85; loai = 'giu'; nhan = q > 9 ? 'Đang bán tốt hơn tháng 11' : 'Giữ được mức bán'; m = C.xanh; kiem.push(`7 ngày qua ${tien(s.dt7)} mỗi ngày, ${Math.abs(q) < 3 ? 'ngang' : `${pt(q)} so với`} tháng 11${it ? `. Người mua ít hơn (${daiDon}) nhưng mỗi đơn cao hơn, ${tien(g7)} so với ${tien(g11)}` : `, ${daiDon}`}`); }
    else if (r < 0.8) { loai = 'mat'; nhan = 'Mất khách'; m = C.do; kiem.push(`khách mua ít hẳn đi, 7 ngày qua ${daiDon}${vao}. Doanh thu ${pt(q)}`); }
    else if (av < 0.9) { const it = r < 0.93; loai = it ? 'mat2' : 're'; nhan = it ? 'Ít khách hơn và mua rẻ hơn' : 'Còn khách nhưng mua rẻ hơn'; m = it ? C.do : C.vang; kiem.push(it ? `7 ngày qua ${daiDon}; ${daiGia}. Doanh thu ${pt(q)}` : `số người mua gần như không đổi, ${daiDon}, nhưng doanh thu ${pt(q)} vì ${daiGia}`); }
    else { loai = 'giam'; nhan = 'Giảm nhẹ'; m = C.vang; kiem.push(`7 ngày qua ${daiDon}${vao}. Doanh thu ${pt(q)}`); }
    if (hoiSale && x.gs?.[1] <= 6) kiem.push(`cửa hàng chưa mở sale, ${x.gs[2] === 'doi' ? `đội sale tại ${x.gs[0]}` : `${x.gs[0]} đang sale`} cách ${don(x.gs[1])} km`);
  }
  // hàng: so với tồn kho hiện tại
  const canHang = can.filter((v) => v.l === 'hang').map((v) => v.t.toLowerCase()).join(' '), sizeHoi = [...new Set([...canHang.matchAll(/size (xxl|xl|xs|s|m|l)(?![a-zà-ỹđ])/g)].map((v) => v[1].toUpperCase()))], conS = (z) => [x.sz?.[z] || 0, dang ? x.sz_doi?.[z] || 0 : 0], size = sizeHoi.filter((z) => conS(z)[0] + conS(z)[1] < 12).join(', '), het = (x.het || []).filter((h) => h[2] && h[1] >= 3), mauHoi = het.filter((h) => h[3] && canHang.includes(h[3].toLowerCase())), noiH = (h) => `${h[0]} hết size ${h[2].join(', ')} (30 ngày bán ${so(h[1])} cái)`;
  if (sizeHoi.length) kiem.push(`mũ bảo hiểm còn trong cửa hàng ${noi(sizeHoi.map((z) => `size ${z} ${so(conS(z)[0])} cái`))}${dang && x.sz_doi ? `, bên đội sale ${noi(sizeHoi.map((z) => `${z} ${so(conS(z)[1])}`))}` : ''}`);
  else if (canHang && mauHoi.length) kiem.push(`đúng là thiếu, ${noi(mauHoi.slice(0, 2).map(noiH))}`);
  const hetKhac = !canHang && !dang && het.length ? het.slice(0, 2).map(noiH) : null;
  // câu ngắn để ghép vào các phần khác: lấy câu nói về nguyên nhân, không có thì lấy câu mở đầu có ý (bỏ câu chỉ đọc lại doanh thu)
  const viDs = y.filter((v) => /vì sao|nguyên nhân|đường đi/i.test(v[0]) && v[1].length > 25), vi = (dang && viDs.find((v) => /sale/i.test(v[1]))) || viDs[0], cauMo = mo.flatMap((t) => t.split(/(?<=[.!?])\s+/)), ke = (mo.length > 2 ? mo.map(cauDau) : mo.map((t) => bo(boTien(t)))).map(nayNgay), coY = cauMo.filter((c) => !/bán được[^.]*(triệu|nghìn|đồng)|^khoảng \d+ lượt/i.test(c)), tot = loai === 'giu' || loai === 'sale_tot', chonY = tot ? coY.find((c) => /nhờ|từ khi/i.test(c)) || coY[0] : coY.find((c) => /hỏi hàng sale|chuyển sang|không có|đang hết|đã hết|thiếu|bị rào|thi công|giá sale/i.test(c)) || coY[0],
    ngan = nayNgay(bo(vi && !tot ? cauDau(vi[1]) : chonY || cauMo[0])).replace(/^(theo|như) (nhân viên|bạn)( là)?,?\s*(là )?/i, '').replace(/^nhân viên (nói|cho biết|cho rằng) /i, '');
  const kq = { ma, ten: x.ten, ngay: x.ngay, n: x.n, ke, ngan: hoa(ngan), can, kiem, nhan, m, loai, so: s, hoiSale, dang, x, het: hetKhac, mauHoi, size }; kho.set(ma, kq); return kq;
}
// câu ghép vào các phần khác; toi = chỉ dùng lời kể trong bấy nhiêu ngày gần đây. Lời kể của ngày khác ngày báo cáo thì ghi rõ ngày
export const cauKe = (S, ma, toi = 7) => { const k = loiKe(S, ma); return k && Date.parse(S.D) - Date.parse(k.ngay) < toi * 864e5 ? `**Cửa hàng báo${k.ngay === S.D ? '' : ` ngày ${ddmm(k.ngay)}`}:** ${k.ngan}` : null; };

/* ---------- phần tổng hợp ---------- */
const TT = ['mat', 'mat2', 'sale_chua', 're', 'giam', 'sale_re', 'doi', 'giu', 'sale_tot'];
export function xepKe(S) { const ds = Object.keys(S.goi.bao?.ch || {}).map((m) => loiKe(S, m)).filter(Boolean); return ds.sort((a, b) => TT.indexOf(a.loai) - TT.indexOf(b.loai) || lech(a.so.dt7, a.so.dt11) - lech(b.so.dt7, b.so.dt11)); }
const ten = (v) => noi(v.map((k) => k.ten));
export function rutRa(S, ds) {   // các điều rút ra, câu nào không đủ dữ kiện thì bỏ
  const B = (t) => `**${t}**`, r = [], hs = ds.filter((k) => k.can.some((c) => c.l === 'sale') && !k.dang), hsc = hs.filter((k) => !k.so.sale), lo = (l) => ds.filter((k) => k.loai === l), viec = (l, bo = () => false) => ds.filter((k) => !bo(k)).map((k) => [k, k.can.filter((c) => c.l === l).map((c) => c.t[0].toLowerCase() + c.t.slice(1))]).filter((v) => v[1].length), ke = (v) => v.map(([k, c]) => `${B(k.ten)}: ${c.join(', ')}`).join('. ');
  if (hsc.length) { const re = hsc.filter((k) => k.loai === 're'), mat = hsc.filter((k) => k.loai === 'mat' || k.loai === 'mat2'); r.push(['Khách đang tìm hàng sale', `${B(`${hsc.length} nơi chưa có sale`)} đều nói khách hỏi hàng sale: ${ten(hsc)}.${mat.length ? ` ${ten(mat)} đang mất khách, số đơn và doanh thu đều thấp hơn tháng 11.` : ''}${re.length ? ` ${ten(re)} vẫn giữ số người mua như tháng 11 nhưng mỗi đơn ít tiền hơn, tức là khách còn đến, chỉ chọn món rẻ.` : ''}`]); }
  const dg = lo('doi'); if (dg.length) r.push(['Nơi có đội sale đang bán', `${ten(dg)}: trong cửa hàng còn ${noi(dg.map((k) => `${so(k.x.doi.trong / k.so.don11 * 100)}%`))} số đơn tháng 11, còn bên đội mỗi ngày ${noi(dg.map((k) => so(k.x.doi.don)))} đơn. Doanh thu trong cửa hàng thấp ở đây không phải là bán kém.`]);
  const tot = lo('sale_tot'), sre = lo('sale_re'), sch = lo('sale_chua'); if (tot.length + sre.length + sch.length) r.push(['Nơi đã mở sale', [tot.length && `${ten(tot)} tăng cả khách lẫn tiền.`, sre.length && `${ten(sre)} đông khách hơn hẳn mà doanh thu chưa hơn tháng 11, vì khách chỉ lấy hàng sale giá thấp. Cần bán kèm nón vải hoặc hàng chính.`, sch.length && `${ten(sch)} chưa kéo được khách.`].filter(Boolean).join(' ')]);
  const dd = viec('duong'); if (dd.length) r.push(['Đường đi, lối vào', `${ke(dd)}. Số liệu không thấy được việc này, cần người đến xem.`]);
  const hh = ds.flatMap((k) => (k.size ? [`${B(k.ten)} thiếu mũ bảo hiểm size ${k.size}`] : k.mauHoi.length && k.can.some((c) => c.l === 'hang') ? [`${B(k.ten)} hết ${k.mauHoi[0][0]} size ${k.mauHoi[0][2].join(', ')}`] : [])), hk = viec('hang', (k) => k.size || k.mauHoi.length); if (hh.length || hk.length) r.push(['Hàng khách cần', `${hh.length ? `Đã kiểm tồn kho và đúng là thiếu: ${noi(hh)}. ` : ''}${hk.length ? `Chưa rõ mã nên chưa kiểm được. ${ke(hk)}.` : ''}`.trim()]);
  const sv = viec('sua'); if (sv.length) r.push(['Mặt ngoài cửa hàng', `${ke(sv)}.`]); return r;
}
const tieuChinh = (ds) => { const a = ds.filter((k) => k.can.some((c) => c.l === 'sale') && !k.dang).length, b = ds.filter((k) => k.can.some((c) => c.l === 'hang')).length, c = ds.filter((k) => k.can.some((v) => v.l === 'duong')).length, t = [[a, 'khách tìm hàng sale'], [b, 'thiếu hàng khách cần'], [c, 'khách khó ghé vào']].sort((p, q) => q[0] - p[0])[0]; return t[0] >= 2 ? `${ds.length} cửa hàng kể: ${t[1]}` : `${ds.length} cửa hàng đã kể tình hình của mình`; };
const luotKe = (ds) => sum(ds, (k) => k.n), ngayKe = (ds) => [...new Set(ds.map((k) => k.ngay))].sort();

function veRut(g, ds) { for (const [t, l] of ds) { const h = Math.max(26, g.caoDoan(l, W - 138, { c: 10, lh: 1.42 }) + 10); if (g.y + h > DAY) return false; g.ke(X0, g.y, X0 + W, g.y, C.ke, 0.6); g.doan(t, X0, g.y + 5, 126, { c: 10.4, k: 'B', lh: 1.3 }); g.doan(l, X0 + 138, g.y + 5, W - 138, { c: 10, lh: 1.42 }); g.y += h; } g.ke(X0, g.y, X0 + W, g.y, C.ke, 0.6); return true; }
// một cửa hàng: khung số bên trái; bên phải là kết luận, lời cửa hàng, số liệu đối chiếu, việc cần làm
function veThe(g, k, moi) {
  const xt = X0 + 128, r = W - 128, p = lech(k.so.dt7, k.so.dt11), viec = k.can.filter((c) => c.l !== 'sale' && c.l !== 'khac').map((c, i) => (i ? c.t[0].toLowerCase() + c.t.slice(1) : c.t)), doan = [`**Cửa hàng báo:** ${k.ke.map((t) => hoa(t) + '.').join(' ')}`, `**Số liệu:** ${[...k.kiem, ...(k.het ? [`tồn kho cho thấy ${noi(k.het)}`] : [])].map((t) => hoa(t) + '.').join(' ')}`, ...(viec.length ? [`**Cần xem:** ${viec.join('; ')}.`] : [])];
  const cao = 15 + sum(doan, (t) => g.caoDoan(t, r, { c: 9.4, lh: 1.36 }) + 2.5) + 5, h = Math.max(56, cao); if (g.y + h > DAY) moi(); const y = g.y; g.hopTron(X0, y, 116, h - 2, 4, C.nen);
  g.chuVua(k.ten, X0 + 8, y + 15, 102, { c: 10.4, k: 'B' }); g.chu(tien(k.so.dt7), X0 + 8, y + 32, { c: 15, k: 'B' }); g.chuVua(`mỗi ngày trong 7 ngày`, X0 + 8, y + 42, 102, { c: 7.8, m: C.chu3 }); g.chuVua(`${pt(p)} so với tháng 11`, X0 + 8, y + 52, 102, { c: 8.2, k: 'S', m: mauLech(p) });
  g.chu(k.nhan, xt, y + 11, { c: 10, k: 'B', m: k.m }); if (k.n > 1) g.chu(`${k.n} người trả lời`, X0 + W, y + 11, { c: 8.2, m: C.chu3, a: 'r' }); let z = y + 15; for (const t of doan) z += g.doan(t, xt, z, r, { c: 9.4, lh: 1.36 }) + 2.5; g.y += h + 2.5;
}
function chuaKe(S, ds) { if (!S.goi.nhom?.ch) return ''; const co = new Set(ds.map((k) => k.ma)), v = duLieu(S).ds.filter((d) => d.g === 1 && !co.has(d.ma)); return v.length ? `Nhóm thấp đặc biệt còn ${v.length} nơi chưa trả lời: ${noi(v.map((d) => d.ten))}.` : 'Cả nhóm thấp đặc biệt đã trả lời.'; }

// bản nằm trong báo cáo phân tích TP.HCM: muc, doan là hàm vẽ của chu.js
export function phanKe(g, S, { muc, doan, moi }) {
  const ds = xepKe(S); if (!ds.length) return; muc('Cửa hàng báo và đối chiếu số liệu'); const ng = ngayKe(ds);
  doan(`**${ds.length} cửa hàng** (${luotKe(ds)} người) đã trả lời bằng giọng nói hoặc gõ chữ về ngày ${noi(ng.map(ddmm))}. Mỗi lời kể được so lại với số bán, số khách và tồn kho để biết cửa hàng đang vướng ở đâu. ${chuaKe(S, ds)}`);
  g.y += 2; const r = rutRa(S, ds); if (!veRut(g, r)) { moi(); veRut(g, r); } g.y += 10; for (const k of ds) veThe(g, k, moi);
}
// bản tổng hợp riêng, in ra để cầm
export const tenTepKe = (S) => `Tong hop cua hang bao ${{ HCM: 'TPHCM' }[S.kv] || S.kv} ${S.D.slice(8, 10)}-${S.D.slice(5, 7)}-${S.D.slice(0, 4)}.pdf`;
export function dungKe(goi, PDFDocument, phong) {
  const S = dungSo(goi, 'ngay'), ds = xepKe(S); if (!ds.length) throw new Error('Chưa có cửa hàng nào trả lời'); const ng = ngayKe(ds), g = new To(PDFDocument, phong, { anh: new Map(), tieu: `Tổng hợp cửa hàng báo ${S.tenKv} ${ddmm(S.D)}/${S.D.slice(0, 4)}`, kieu: 'Cửa hàng báo', noi: `Khu vực ${S.tenKv}, trả lời về ngày ${noi(ng.map(ddmm))}` });
  g.moTrang('Tổng hợp', tieuChinh(ds), `${luotKe(ds)} người ở ${ds.length} cửa hàng đã trả lời bằng giọng nói hoặc gõ chữ. Mỗi lời kể được so lại với số bán, số khách và tồn kho. ${chuaKe(S, ds)}`);
  veRut(g, rutRa(S, ds)); g.y += 9; const moi = () => { g.moTrang('Từng cửa hàng, tiếp theo', '', ''); g.y -= 8; }; if (g.y + 90 > DAY) moi(); else { g.doan('Từng cửa hàng', X0, g.y, W, { c: 14, k: 'B' }); g.y += 23; } for (const k of ds) veThe(g, k, moi);
  const chan = (o, i, n) => { o.chu('Doanh thu bán tại cửa hàng, gồm hàng chính và hàng sale. Đơn vị tiền: nghìn đồng.', X0, KHO.cao - 20, { c: 8, m: C.chu3 }); o.chu(`Trang ${i}/${n}`, X0 + W, KHO.cao - 20, { c: 8, m: C.chu3, a: 'r' }); };
  return { doc: g.ghi(chan), trang: g.tr.length, canh: g.canh, ten: tenTepKe(S), ds };
}
