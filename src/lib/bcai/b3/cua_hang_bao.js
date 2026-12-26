// NEW - 26/12/2026 (SQL 462, 463): CỬA HÀNG BÁO, dùng cho báo cáo phân tích riêng của TP.HCM (phan_tich.js), không vào báo cáo ngày của các khu vực.
//   Nguồn: cửa hàng trả lời bằng giọng nói ở app Chấm công (Chia sẻ bán hàng), đã chuyển thành chữ và biên tập → goi.bao; số liệu đối chiếu → goi.bao, goi.pt.
//   Mỗi lời kể được tách thành: tình hình, giờ đông, khách hỏi mua gì, đường đi, mặt tiền, cách làm. Viết như thông tin mình nhận được rồi phân tích, câu ngắn, ít số (anh Hân chỉnh 26/12):
//   không viết "cửa hàng kể", "khớp với", không nêu số người trả lời, không nói khách là ai. Số bán để ở bốn ô số của từng cửa hàng.
//   Chỉ viết điều chắc: không có câu nước đôi, không có câu "cần người xem lại". Không nêu tên nhân viên, không nhận xét người trả lời.
import { so, tien, lech, pt, C, ddmm, noi, sum } from './khung.js';
import { hoa, thuong, phanRa } from './chu.js';

export const don = (v) => (Math.abs(v || 0) < 0.05 ? '0' : so(v, 1));
const nhomTu = (ds) => (ds.length < 2 ? ds.join('') : `${ds.slice(0, -1).join(', ')} và ${ds[ds.length - 1]}`);
/* ---------- làm sạch câu ---------- */
const BO = /\d triệu[^.]*doanh thu|^có khoảng \d+ lượt|tiệm xung quanh[^.]*đóng cửa|(bán được|doanh thu|tổng)[^.]*\d[^.]*(triệu|nghìn đồng|đồng)|^khoảng \d+ lượt|\d{1,3}(\.\d{3}){2,}|cộng tác viên, không phải|người trả lời|chưa có nhiều kinh nghiệm|không nêu (con số|doanh thu)|không có gì đặc biệt|không có điều gì|không có ý kiến|(không bị|dễ nhận)[^.]*(che|diện)|mọi thứ đều ổn|mọi mặt[^.]*bình thường|hòa đồng/i;
export function cauSach(t, ngay) {
  return String(t || '').replace(/\s*\([^)]*(chưa rõ|nghe lại|có đoạn)[^)]*\)/g, '').split(/(?<=[.!?])\s+/).map((c) => c.replace(/[.\s]+$/, '').trim()
    .replace(/^(theo|như) (nhân viên|bạn)( thì| là)?,?\s*(là do |là |do )?/i, '').replace(/^(nhân viên|bạn)( bán hàng)?( (nói|cho biết|cho rằng|kể|quan sát thấy|thấy|nhận xét)( rằng| là)?:?)? /i, '').replace(/^cộng tác viên đội sale kể: /i, '')
    .replace(/(?<!\p{L})(sáng |chiều |tối )?hôm qua(?!\p{L})/giu, (_, b) => `${b || ''}ngày ${ddmm(ngay)}`)).filter((c) => c.length > 8 && !BO.test(c)).map(hoa);
}
const tuCua = (t) => new Set(t.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 1));
const trung = (a, b) => { const x = tuCua(a), y = tuCua(b); let n = 0; for (const w of x) if (y.has(w)) n++; return n / Math.max(1, Math.min(x.size, y.size)); };
function gop(ds, toi, dai = 330) { const r = []; let n = 0; for (const c of ds) { if (r.length >= toi) break; if ((n && n + c.length > dai) || r.some((q) => trung(q, c) > 0.45)) continue; r.push(c); n += c.length; } return r; }

/* ---------- tách ý trong lời kể ---------- */
const BUOI = [['sáng', 7, 10], ['trưa', 11, 13], ['chiều tối', 16, 20], ['chiều', 14, 17], ['tối', 18, 21]];
function gioKe(ds) {   // giờ đông khách theo lời cửa hàng → [chữ, giờ đầu, giờ cuối]
  for (const c of [...ds].sort((a, b) => /rất đông|đông nhất|nhiều nhất/i.test(b) - /rất đông|đông nhất|nhiều nhất/i.test(a))) {
    if (!/đông|tập trung|nhiều nhất|ra vào nhiều/i.test(c) || /đóng cửa/i.test(c)) continue; let m = c.match(/sau (\d{1,2}) giờ( \d+)?/i); if (m) return [`sau ${m[1]} giờ${m[2] || ''}`, +m[1], 21]; m = c.match(/(\d{1,2}) đến (\d{1,2}) giờ/); if (m) return [`${m[1]} đến ${m[2]} giờ`, +m[1], +m[2]];
    const b = []; let t = c.toLowerCase(); for (const x of BUOI) if (new RegExp(`(?<!\\p{L})${x[0]}(?!\\p{L})`, 'u').test(t)) { b.push(x); t = t.replaceAll(x[0], ''); } if (b.length && b.length < 3) return [`buổi ${nhomTu(b.map((x) => x[0]))}`, Math.min(...b.map((x) => x[1])), Math.max(...b.map((x) => x[2]))];
  } return null;
}
export function gioMay(g) {   // ba giờ liền nhau có nhiều đơn nhất → { tu, den, pt, n }
  const v = Object.entries(g || {}).map(([h, n]) => [+h, n]), n = sum(v, (x) => x[1]); if (n < 40) return null; let t = null; for (let h = 7; h <= 19; h++) { const s = sum(v, ([a, b]) => (a >= h && a < h + 3 ? b : 0)); if (!t || s > t.s) t = { tu: h, den: h + 3, s }; } return { ...t, n, pt: t.s / n * 100 };
}
const MAU = { đen: 'Đen', trắng: 'Trắng', kem: 'Kem', hồng: 'Hồng', xám: 'Xám', nâu: 'Nâu', đỏ: 'Đỏ' };
const loaiViec = (t) => (/che (hết |mất )?(đèn|logo|bảng)|cửa cuốn|bảng hiệu|logo|đèn|cửa kính|vệ sinh|hư hỏng/i.test(t) ? 'sua' : /đường|ngã tư|bị rào|bụi|mặt bằng|nhận biết|lối vào|để xe|chạy xe/i.test(t) ? 'duong' : /kinh nghiệm/i.test(t) ? 'khac' : /^(bổ sung|thêm|cần bổ sung|hàng hóa)/i.test(t) ? 'hang' : /sale|ưu đãi|giá mềm|cạnh tranh giá/i.test(t) ? 'sale' : /mẫu|màu|size|nón|mũ|hết hàng/i.test(t) ? 'hang' : 'khac');
// đường đi, mặt tiền: lời báo → câu gọn
const NGOAI = [[/bảng sale[^.]*che/i, 'bảng sale đang che hết đèn logo và bảng hiệu'], [/logo[^.]*(tháo|dấu)|dấu logo/i, 'logo vừa tháo, bảng hiệu còn dấu mờ'], [/cửa cuốn[^.]*(khó kéo|kẹt)/i, 'cửa cuốn lâu ngày, khó kéo'], [/cửa cuốn[^.]*bụi|vệ sinh mặt ngoài/i, 'cửa cuốn bám bụi phía ngoài'],
  [/bị rào|thi công|đường đang làm|đang làm đường/i, 'đường bên hông đang thi công, khách khó vào'], [/(lối|trước|đường)[^.]*bụi/i, 'mặt trước cửa hàng đang rất bụi'], [/khó nhận (biết|ra)|không biết (ở đây )?có cửa hàng/i, 'mặt bằng khó nhận ra, khách không biết có cửa hàng'], [/ngã tư[^.]*khó|khó chạy xe vào/i, 'nằm ngay ngã tư, khách khó chạy xe vào'],
  [/đường một chiều[^.]*khó|một chiều[^.]*tấp/i, 'nằm trên đường một chiều, khách khó tấp vào'], [/chỗ để xe[^.]*(nhỏ|chật|hẹp|hết chỗ)|không có chỗ để xe/i, 'chỗ để xe trước cửa hàng nhỏ'], [/mặt tiền[^.]*(chật|hẹp)/i, 'mặt tiền chật vì trưng bày hàng sale']];

/* ---------- một cửa hàng ---------- */
export function loiKe(S, ma) {   // không có lời kể thì trả null
  const x = S.goi.bao?.ch?.[ma]; if (!x || !(x.tra || []).length) return null; const kho = (S._ke ||= new Map()); if (kho.has(ma)) return kho.get(ma);
  const P = S.goi.pt || {}, px = P.ch?.[ma] || {}, ngay = x.ngay, hs = S.them.n11?.[ma] && S.them.n11[ma] < 30 ? 30 / S.them.n11[ma] : 1, s = { ...x.so, dt11: (x.so?.dt11 || 0) * hs, don11: (x.so?.don11 || 0) * hs }, d = x.doi, sa = s.sale, k = x.vao || {}, dang = !!d && Date.parse(S.D) - Date.parse(d.den) < 2 * 864e5, tb = (a, b) => (b > 0 ? a / b : null), sap = (S.goi.sale?.sap_mo || []).find((v) => v.ma === ma)?.bat_dau;
  const y = x.tra.flatMap((t) => (t.y || []).map(([a, b]) => [a, cauSach(b, ngay)])), mo = x.tra.map((t) => cauSach(t.mo, ngay)), can = x.tra.flatMap((t) => t.can || []).map((t) => ({ t: String(t).replace(/[.\s]+$/, ''), l: loaiViec(t) }));
  const theo = (re, bo) => y.filter((v) => re.test(v[0]) && !(bo && bo.test(v[0]))).flatMap((v) => v[1]), tat = [...mo.flat(), ...y.flatMap((v) => v[1]), ...can.map((v) => v.t)], co = (re) => tat.some((c) => re.test(c));
  // giờ đông, hỏi mua gì
  const gioK = gioKe([...theo(/giờ|có khách/i), ...theo(/chia ca|khách|tình hình/i), ...mo.flat()]), gioM = gioMay(P.gio?.[ma]);
  const timCau = [...theo(/tìm|hỏi/i), ...[...theo(/nói gì|mua gì|bán chạy|thiếu|hàng hóa|nón vải sale|hàng sale/i, /tìm|hỏi/i), ...mo.flat()].filter((c) => /(tìm|hỏi|chọn|thích)[^.]*(màu|mẫu|mức giá|nghìn|size|nón|mũ|mã)|hết (size|màu|hàng)|màu[^.]*hết|không có size|(rất ít|lẻ) (mẫu|size|màu)|nhiều mẫu[^.]*hết|muốn[^.]*(ưu đãi|giá)/i.test(c))].filter((c) => !/chưa có (khách hỏi|mẫu nào hết)|xin hàng/i.test(c));
  const canHang = can.filter((v) => v.l === 'hang' && !/chưa lấp đầy/.test(v.t)).map((v) => v.t), tim = gop([...timCau, ...canHang], 3, 260), chuTim = [...timCau, ...canHang].join('. ').toLowerCase(), hoiSale = can.some((v) => v.l === 'sale') || tat.some((c) => /(hỏi|tìm|kiếm|muốn)[^.]{0,40}sale/i.test(c)), gia = [...new Set([...tat.join('. ').matchAll(/(\d{3})(?= (nghìn|đến \d+ nghìn|và \d+ nghìn))/g)].map((v) => +v[1]))].filter((v) => v < 700).sort((a, b) => a - b);
  // kho hàng cho điều khách hỏi
  const veCan = chuTim.split(/[.;]\s*|, còn /).filter((c) => /tìm|hỏi|hết|cần|thiếu|mua màu|mua gì|bổ sung|muốn/.test(c) && !/ngại|không thích|dễ bẩn/.test(c)), ton = [], het = px.het || [], hoiMau = Object.keys(MAU).filter((m) => veCan.some((c) => new RegExp(`màu[^.]{0,28}(?<!\\p{L})${m}(?!\\p{L})(?! đô| \\d)`, 'u').test(c))).slice(0, 3), sizeHoi = [...new Set([...chuTim.matchAll(/size ((?:xxl|xl|xs|s|m|l)(?:(?:,| và| hoặc) (?:size )?(?:xxl|xl|xs|s|m|l))*)(?![\p{L}\d])/gu)].flatMap((v) => v[1].split(/,| và| hoặc|size/).map((z) => z.trim().toUpperCase()).filter(Boolean)))];
  const nvHoi = (m) => new RegExp(`nón vải[^.]*màu[^.]*${m}`).test(chuTim), noiKho = dang ? 'đội sale' : 'cửa hàng', hetMau = [], thieuMau = [], maHoi = [];
  for (const m of hoiMau) { const nv = nvHoi(m), o = px.mau?.[nv ? 'NV' : 'BH']?.[MAU[m]]; if (!o) continue; const t = dang && o.doi ? o.doi : o.ton, sz = dang && o.sz_doi ? o.sz_doi : o.sz || {}, ht = dang ? [] : het.filter((h) => h.mau === MAU[m] && h.ng === (nv ? 'NV' : 'BH')); hetMau.push(...ht); const thieu = !nv && ['S', 'M', 'L', 'XL'].filter((z) => sizeHoi.includes(z) && (sz[z] || 0) < 3); if (thieu && thieu.length) thieuMau.push([m, thieu.join(', ')]); ton.push(`${nv ? 'nón vải' : 'mũ'} màu ${m} còn ${so(t)} cái${thieu && thieu.length ? `, hết size ${thieu.join(', ')}` : ''}${ht.length ? `, mẫu bán chạy ${gomHet(ht)} đã hết` : ''}`); }
  for (const m of (px.ma || []).filter((v) => !tat.some((c) => new RegExp(`tư vấn sang[^.]*${v.so}`).test(c)))) { const t = sum(m.co || [], (v) => v[1]); m.ma = (m.co || m.kho)?.[0]?.[0]?.split('-').pop() || m.so; m.t = t; maHoi.push(m); ton.push(`mũ ${m.ma} còn ${so(t)} cái`); }
  const sizeCon = sizeHoi.filter((z) => !hoiMau.length || !ton.some((t) => t.includes(`size ${z}`))), tonS = (z) => (dang ? x.sz_doi?.[z] || 0 : x.sz?.[z] || 0), sizeIt = sizeHoi.filter((z) => tonS(z) < 12); if (!hoiMau.length && sizeCon.length) { const h0 = sizeCon.filter((z) => !tonS(z)), c0 = sizeCon.filter((z) => tonS(z)); if (h0.length) ton.push(`${noiKho} hết mũ size ${h0.join(', ')}`); if (c0.length) ton.push(`${noiKho} còn ${noi(c0.map((z) => `${so(tonS(z))} mũ size ${z}`))}`); }
  // số bán
  const r7 = tb(s.don7, s.don11), q7 = lech(s.dt7, s.dt11), g7 = tb(s.dt7, s.don7), g11 = tb(s.dt11, s.don11), ra = phanRa(S, ma), so1 = []; let nhan, m, loai;
  const keGiam = co(/giảm dần|càng giảm|càng ngày càng|xu hướng giảm/i), mix = ra && (ra.hb < 0 && ra.hn < 0 ? 'mũ bảo hiểm và nón vải đều giảm' : ra.hb < 0 ? 'mũ bảo hiểm giảm, nón vải không giảm' : ra.hn < 0 ? 'nón vải giảm, mũ bảo hiểm không giảm' : ra.hb > 0 && ra.hn > 0 ? 'mũ bảo hiểm và nón vải đều tăng' : ''), don1 = `mỗi đơn ${tien(g7)}, tháng 11 là ${tien(g11)}`;
  if (dang) { const q = px.doi, gd = q && q.n >= 12 ? lech(q.cuoi, q.dau) : null; loai = 'doi'; nhan = 'Khách ưu tiên mua bên đội sale'; m = C.vang; so1.push('khách chọn sản phẩm ở quầy sale bên ngoài trước nên doanh thu bên trong thấp'); if (gd != null && Math.abs(gd) > 10) so1.push(gd < 0 ? 'sức mua bên đội sale đang giảm dần so với những ngày đầu' : 'sức mua bên đội sale đang tăng so với những ngày đầu'); }
  else if (sa) {
    const r = tb(sa.don, s.don11), q = tb(sa.dt, s.dt11), gs = tb(sa.dt, sa.don);
    if (r >= 1.3 && q >= 1.2) { loai = 'sale_tot'; nhan = 'Mở sale có hiệu quả'; m = C.xanh; so1.push(`mở sale từ ${ddmm(sa.tu)}, lượng khách và doanh thu đều tăng${ra?.hn < 0 ? ', chủ yếu nhờ mũ bảo hiểm' : ''}`); }
    else if (r >= 1.3) { loai = 'sale_re'; nhan = 'Khách tăng, doanh thu chưa tăng'; m = C.vang; so1.push(`mở sale từ ${ddmm(sa.tu)}, số đơn gấp ${don(r)} lần nhưng doanh thu ngày chỉ ngang trung bình tháng 11, vì khách chọn sản phẩm giá thấp thay vì mua hàng chính`); }
    else { loai = 'sale_chua'; nhan = 'Mở sale chưa có hiệu quả'; m = C.do; so1.push(`mở sale từ ${ddmm(sa.tu)} nhưng lượng khách chưa tăng`); }
  } else if (q7 >= -9) { loai = 'giu'; nhan = q7 > 9 ? 'Đang bán tốt hơn tháng 11' : 'Giữ được mức bán'; m = C.xanh; so1.push(`doanh thu ${q7 > 3 ? 'cao hơn' : q7 < -3 ? 'thấp hơn một chút so với' : 'ngang'} trung bình tháng 11${mix ? `, ${mix}` : ''}`); }
  else if (ra?.nv0 > 0 && ra.nv < ra.nv0 * 0.5 && ra.bh >= ra.bh0 * 0.95) { loai = 'nv'; nhan = 'Mũ bảo hiểm bán ổn, nón vải giảm'; m = C.vang; so1.push(`${r7 >= 0.93 ? 'lượng khách mua không giảm, ' : ''}doanh thu thấp hơn do nón vải bán chậm`); }
  else if (r7 < 0.8) { loai = 'mat'; nhan = 'Lượng khách giảm'; m = C.do; so1.push(`khách mua ít hơn tháng 11${mix ? `, ${mix}` : ''}`); }
  else if (g7 / g11 < 0.9) { const it = r7 < 0.93; loai = it ? 'mat2' : 're'; nhan = it ? 'Lượng khách và giá trị đơn đều giảm' : 'Khách còn đều, giá trị đơn giảm'; m = it ? C.do : C.vang; so1.push(`${it ? 'khách mua ít hơn, giá trị đơn cũng thấp hơn' : 'khách mua không giảm nhưng giá trị đơn thấp hơn'} (${don1})${mix ? `. ${hoa(mix)}` : ''}`); }
  else { loai = 'giam'; nhan = 'Giảm nhẹ'; m = C.vang; so1.push(`doanh thu thấp hơn tháng 11${mix ? `, ${mix}` : ''}`); }
  if (d && !dang) so1.push(`đội sale đã bán tại đây từ ${ddmm(px.doi?.tu || d.tu)} đến ${ddmm(d.den)}`);
  for (const n of px.nhac || []) if (n.dt7 > 0) so1.push(`${n.ten} cách ${don(n.km)} km ${n.tu ? 'đang sale' : ''}, doanh thu ngày ${tien(n.dt7)}, tháng 11 là ${tien(n.dt11)}`.replace(' ,', ','));
  if (!sa && !dang && hoiSale && x.gs && !(px.nhac || []).length && x.gs[1] <= 6) so1.push(`${x.gs[2] === 'doi' ? `đội sale đang bán tại ${x.gs[0]}` : `${x.gs[0]} đang sale`}, cách ${don(x.gs[1])} km`);
  // lời kể: câu mở đầu, rồi nguyên nhân và chuyện đường sá, sale nếu chưa có
  const viSao = theo(/vì sao|nguyên nhân/i), them = [...viSao, ...theo(/đường đi|xu hướng|lượng khách|hiệu quả|hàng sale|lối vào|mặt bằng|bảng hiệu|bên ngoài/i).filter((c) => /giảm|tăng|nhiều hơn|ít hơn|đông hơn|bị|khó|che|bụi|chưa|hết|rào|không biết/i.test(c) && !/bình thường|không hư/i.test(c))], ke = gop(x.tra.length > 2 ? [...mo.map((c) => c[0]).filter(Boolean), ...them] : [...mo.flat(), ...them], x.tra.length > 2 ? 4 : 4, 360);
  // câu ngắn để ghép vào bảng khác
  const tot = loai === 'giu' || loai === 'sale_tot', mm = mo.flat(), ngan = (tot ? mm.find((c) => /nhờ|từ khi/i.test(c)) : mm.find((c) => /hỏi hàng sale|chuyển sang|không có|đang hết|đã hết|thiếu|bị rào|thi công|giá sale|giảm/i.test(c)) || viSao[0]) || mm[0] || ke[0] || '';
  const cach = theo(/kinh nghiệm|chia ca|cách|phong cách|hàng hóa/i).sort((a, b) => /hiệu quả|^nên |chủ động/i.test(b) - /hiệu quả|^nên |chủ động/i.test(a)).filter((c) => /bán hiệu quả|nên |khóa xe|giữ xe|hai người|hỏi rõ|mua 2 tặng 1|xin hàng|chủ động|hẹn/i.test(c) && !/chưa có nhiều|mong được/i.test(c)), ngoai0 = NGOAI.filter(([re]) => tat.some((c) => re.test(c) && !/đỡ hơn$/.test(c))).map((v) => v[1]), ngoai = [...ngoai0, ...can.filter((c) => (c.l === 'duong' || c.l === 'sua') && !NGOAI.some(([re]) => re.test(c.t)) && !ngoai0.some((q) => trung(q, c.t) > 0.5)).map((c) => thuong(c.t))];
  const kq = { ma, ten: x.ten, ngay, n: x.n, ke, ngan, can, gioK, gioM, tim: tim.filter((c) => !ke.some((q) => trung(q, c) > 0.7)), ton, gia, so1, thieuMau, maHoi, keHoach: (S.them.kh_sale || []).includes(ma), nhan, m, loai, s, q7, r7, ra, hoiSale, dang, sale: sa, sap, x, px, het, hetMau, sizeIt, hoiMau, cach, ngoai, g: null, nvMau: hoiMau.filter(nvHoi), keGiam, keThieu: tat.some((c) => /số lượng hàng sale ít|hàng sale số lượng ít/i.test(c)) }; kq.viec = viecCan(S, kq); kho.set(ma, kq); return kq;
}
// các mẫu hết hàng, gộp size: "BTG-ĐN123 size L, XL"
export function gomHet(ds) { const m = new Map(); for (const h of ds) m.set(h.mm, [...(m.get(h.mm) || []), h.sz].filter(Boolean)); return [...m].slice(0, 2).map(([a, b]) => (b.length ? `${a} size ${b.join(', ')}` : a)).join(' và '); }

/* ---------- thực trạng và việc cần làm ---------- */
// trả { sale: [thực trạng, việc] | null, hang: [thực trạng, việc] | null, ngoai: thực trạng | '' }. Việc để trống thì trong báo cáo có dòng chấm để ghi tay
function viecCan(S, k) {
  const tt = [], vi = [], bs = [], soSanh = `doanh thu ngày ${tien(k.s.dt7)}, trung bình tháng 11 là ${tien(k.s.dt11)}`;
  const sale = !k.sale && (k.keHoach || k.sap || (k.hoiSale && !k.dang && k.q7 < -9)) ? [k.dang ? 'Đội sale đang bán tại cửa hàng' : `${k.hoiSale ? 'Khách hỏi hàng sale, ' : ''}${soSanh}`, k.keHoach || k.sap ? 'Đã có kế hoạch triển khai sale' : ''] : null;
  if (k.dang) { const hv = k.can.some((c) => /hoa văn|họa tiết/i.test(c.t)), sz = k.can.map((c) => c.t.match(/size ([A-Z]+)( và size ([A-Z]+))?[^.]*hoa văn/)).find(Boolean), z = sz ? [sz[1], sz[3]].filter(Boolean).join(', ') : '';
    for (const [m, t] of k.thieuMau) { tt.push(`đội sale hết mũ màu ${m} size ${t}`); bs.push(`mũ màu ${m} size ${t}`); }
    if (hv) { tt.push(z ? `mũ hoa văn, họa tiết hết size ${z}` : 'mũ họa tiết khách hỏi đã hết size'); bs.push(`mũ hoa văn, họa tiết ${z ? `size ${z}` : 'đủ size'}`); }
    if (k.keThieu) { tt.push('hàng sale số lượng ít, khách mua nhiều mẫu thì hết hàng'); if (!bs.length) vi.push('bổ sung thêm mũ sale cho đội sale'); } if (bs.length) vi.push(`bổ sung cho đội sale ${nhomTu(bs)}`); }
  const h = (k.hetMau.length ? k.hetMau : k.het.filter((t) => t.ban >= 5)).filter((t) => t.kho > 0).slice(0, 5), ma2 = [...new Set(h.map((t) => t.mm))].slice(0, 2), h2 = h.filter((t) => ma2.includes(t.mm)); if (h2.length) { tt.push(`${k.dang ? 'trong cửa hàng ' : ''}hết ${gomHet(h2)}`); vi.push(`xin kho ${gomHet(h2)} (kho còn hàng)`); }
  const coSan = [...k.maHoi.filter((m) => m.t >= 3).map((m) => `mũ ${m.ma}`), ...k.nvMau.filter((m) => (k.px.mau?.NV?.[MAU[m]]?.ton || 0) >= 3).map((m) => `nón vải màu ${m}`)]; if (coSan.length) { tt.push(`khách tìm ${nhomTu(coSan)}, cửa hàng đang có sẵn`); vi.push('bày các mẫu này ra chỗ dễ thấy'); }
  if (k.loai === 'sale_re') { tt.push('khách chủ yếu mua mũ sale giá thấp'); vi.push('bày nón vải và hàng chính cạnh quầy sale, mời khách mua kèm'); }
  if (!tt.length) { const c = k.can.filter((v) => v.l === 'hang' && /thiếu|không có|chưa có|hết/i.test(v.t) && !/chưa lấp đầy/.test(v.t)).map((v) => thuong(v.t)); tt.push(...c.slice(0, 2)); }   // chưa có hướng xử lý: để trống ô việc
  const C1 = (ds) => ds.map((t) => hoa(t) + '.').join(' '); return { sale: sale && [hoa(sale[0]) + '.', sale[1]], hang: tt.length ? [C1(tt), C1(vi)] : null, ngoai: k.ngoai.length ? C1(k.ngoai) : '' };
}
// câu ghép vào các phần khác; toi = chỉ dùng lời kể trong bấy nhiêu ngày gần đây. Lời kể của ngày khác ngày báo cáo thì ghi rõ ngày
export const cauKe = (S, ma, toi = 7) => { const k = loiKe(S, ma); return k && k.ngan && Date.parse(S.D) - Date.parse(k.ngay) < toi * 864e5 ? `**Cửa hàng báo${k.ngay === S.D ? '' : ` ngày ${ddmm(k.ngay)}`}:** ${k.ngan}` : null; };

/* ---------- xếp và rút ra ---------- */
const TT = ['mat', 'mat2', 'sale_chua', 'nv', 're', 'giam', 'sale_re', 'doi', 'giu', 'sale_tot'];
export function xepKe(S) { return (S._xepKe ||= Object.keys(S.goi.bao?.ch || {}).map((m) => loiKe(S, m)).filter(Boolean).sort((a, b) => TT.indexOf(a.loai) - TT.indexOf(b.loai) || a.q7 - b.q7)); }
const ten = (v) => noi(v.map((k) => k.ten));
const monHoi = (k) => {   // những mẫu khách hỏi ở một cửa hàng, viết gọn
  const v = k.can.filter((c) => c.l === 'hang' && !/chưa lấp đầy/.test(c.t)).map((c) => thuong(c.t.replace(/^(khách tìm|khách cần|cần bổ sung thêm|cần bổ sung|bổ sung thêm|bổ sung|thêm) /i, '').replace(/,? ?(hiện )?(đã thu hồi|cửa hàng không có|đã hết|nhất là màu [^,]*đã hết)$/i, '').replace(/^size cho/i, 'đủ size cho'))).filter((t) => !/^(mũ bảo hiểm |mũ )?màu đen$/.test(t)); for (const m of k.maHoi) v.push(`mũ ${m.ma}`); for (const m of k.nvMau) v.push(`nón vải màu ${m}`); const r = []; for (const t of v) { const i = r.findIndex((q) => trung(q, t) > 0.75 && !/\d/.test(t)); if (i < 0) r.push(t); else if (t.length > r[i].length) r[i] = t; } return r.slice(0, 4);
};
export function rutRa(S, ds) {   // [tiêu đề, lời hoặc danh sách từng cửa hàng]; ý nào không đủ dữ kiện thì bỏ
  const B = (t) => `**${t}**`, r = [], P = S.goi.pt || {}, lo = (...l) => ds.filter((k) => l.includes(k.loai)), hs = ds.filter((k) => k.hoiSale && !k.dang && !k.sale), giam = hs.filter((k) => k.q7 < -3), on = hs.filter((k) => k.q7 >= -3), g = (P.gia?.BH?.top || []).slice(0, 2), nv = ds.filter((k) => k.ra && !k.dang && k.ra.nv0 > 3e5 && k.ra.nv < k.ra.nv0 * 0.6);
  if (hs.length) r.push(['Khách đang tìm hàng sale', `${B(`${hs.length} cửa hàng chưa mở sale:`)} ${ten(hs)}. Khách vào hỏi hàng sale mà chưa có${giam.length ? `, nên doanh thu bị ảnh hưởng, ${on.length ? `${giam.length} nơi ` : ''}đang bán thấp hơn trung bình ngày của tháng 11` : ''}${on.length && giam.length ? `, riêng ${ten(on)} vẫn giữ được mức bán` : ''}.${g.length ? ` Mức giá khách mua nhiều nhất là ${B(`${so(g[0][0])} nghìn`)}${g[1] ? `, tiếp theo là ${so(g[1][0])} nghìn` : ''}.` : ''}`]);
  if (nv.length >= 2) r.push(['Nón vải bán chậm', `Doanh thu nón vải của ${B(`${nv.length} cửa hàng`)} thấp hơn trung bình ngày của tháng 11: ${ten(nv)}. Cộng lại còn ${B(tien(sum(nv, (k) => k.ra.nv)))} mỗi ngày, tháng 11 là ${tien(sum(nv, (k) => k.ra.nv0))}.`]);
  const tot = lo('sale_tot'), sre = lo('sale_re'), sch = lo('sale_chua'), ms = [tot.length && `${B(`${ten(tot)}:`)} tăng cả lượng khách lẫn doanh thu.`, ...sre.map((k) => `${B(`${k.ten}:`)} số đơn gấp ${don(k.sale.don / k.s.don11)} lần nhưng doanh thu ngày không hơn trung bình ngày của tháng 11, vì khách chọn sản phẩm giá thấp thay vì mua hàng chính.`), sch.length && `${B(`${ten(sch)}:`)} lượng khách chưa tăng.`].filter(Boolean); if (ms.length) r.push(['Cửa hàng đã mở sale', ms]);
  const dg = lo('doi'), kg = dg.filter((k) => k.keGiam); if (dg.length) r.push(['Cửa hàng có đội sale', `${B(`${ten(dg)}.`)} Khách mua ở quầy sale bên ngoài trước khi vào cửa hàng và ưu tiên chọn sản phẩm bên ngoài nhiều hơn, nên doanh thu bên trong thấp.${kg.length ? ` ${ten(kg)}: lượng khách giảm dần so với những ngày đầu mở sale.` : ''}`]);
  const den = {}; for (const k of ds) for (const m of k.hoiMau) if (!k.nvMau.includes(m)) (den[m] ||= []).push(k); const mt = Object.entries(den).sort((a, b) => b[1].length - a[1].length)[0], mh = ds.map((k) => [k, monHoi(k)]).filter((v) => v[1].length), mk = [mt && mt[1].length >= 2 && `Hỏi nhiều nhất là ${B(`màu ${mt[0]}`)}: ${ten(mt[1])}.`, ...mh.map(([k, v]) => `${B(`${k.ten}:`)} ${v.join(', ')}.`)].filter(Boolean); if (mk.length) r.push(['Mẫu khách hay hỏi', mk]);
  const toi = ds.filter((k) => k.gioK && k.gioK[1] >= 14), som = ds.filter((k) => k.gioK && k.gioK[2] <= 13); if (toi.length || som.length) r.push(['Giờ khách mua', [toi.length && `${B(`${ten(toi)}:`)} đông vào chiều tối.`, som.length && `${B(`${ten(som)}:`)} đông vào buổi sáng và buổi trưa.`].filter(Boolean)]);
  const ng = ds.filter((k) => k.ngoai.length); if (ng.length) r.push(['Đường đi và mặt tiền', ng.map((k) => `${B(`${k.ten}:`)} ${k.ngoai.join('; ')}.`)]);
  const hay = ds.filter((k) => k.cach.length && (k.loai === 'sale_tot' || (k.loai === 'giu' && k.q7 > 3))); if (hay.length) r.push(['Cách làm đang có hiệu quả', hay.slice(0, 4).map((k) => `${B(`${k.ten}:`)} ${/^nên /i.test(k.cach[0]) ? `góp ý ${thuong(k.cach[0])}` : thuong(k.cach[0]).replace(/ nên bán hiệu quả hơn$/, ', nên bán hiệu quả hơn')}.`)]);
  return r;
}
export { nhomTu };
