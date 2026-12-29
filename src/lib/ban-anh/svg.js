// NEW - 3.270.0: mảnh vẽ SVG dùng chung cho các hình trợ lý gửi vào nhóm Zalo (máy chủ đổi SVG sang PNG ở Edge bc-ban). Chữ Be Vietnam Pro.
export const C = { chu: '#14213A', chu2: '#4F5B6C', mo: '#8A94A3', vien: '#E1E6EB', nen: '#F4F6F8', teal: '#1E5F63', tealNhat: '#CFE2E1', vang: '#E3A62F', hong: '#D6006C', tang: '#17693F', giam: '#B4232A', trang: '#FFFFFF' };
// bề rộng chữ (phần nghìn cỡ chữ) của nét đậm và nét vừa, để biết chữ dài thì thu nhỏ hoặc cắt
const KT = '0123456789.,:%+−-–—/()ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyzĐđƯưƠơ ', bangRong = (s) => Object.fromEntries(s.split(' ').map((v, i) => [KT[i], +v]));
const RD = bangRong('700 431 664 680 720 682 700 598 668 700 335 346 335 871 652 661 607 704 869 541 453 453 769 709 780 751 642 644 790 732 290 491 716 643 888 749 828 679 826 712 666 686 738 745 1057 769 718 667 658 668 629 668 618 409 659 608 296 301 599 288 896 598 658 668 668 429 537 438 588 594 884 608 597 521 784 684 746 592 828 669 230');
const RV = bangRong('684 400 655 667 713 667 687 595 645 687 302 317 302 856 623 644 608 689 868 516 444 444 747 686 777 736 627 637 785 717 269 474 691 630 865 738 827 656 823 683 645 662 729 719 1022 736 683 662 647 657 618 657 605 394 648 591 275 283 570 266 894 581 647 657 657 404 518 431 573 582 875 575 588 508 787 669 745 581 827 651 230');
const goc = (s) => s.normalize('NFD').replace(/[\u0300-\u0302\u0304-\u031a\u031c-\u036f]/g, '').normalize('NFC');
export const dai = (s, c, d = 700) => [...goc(String(s))].reduce((t, k) => t + ((d < 700 ? RV : RD)[k] ?? 640), 0) * c / 1000;
const an = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const chu = (s, x, y, c, { m = C.chu, d = 500, a = 'start', xoay = 0, vien } = {}) => `<text x="${r1(x)}" y="${r1(y)}" font-size="${r1(c)}" font-weight="${d}" fill="${m}" text-anchor="${a}"${vien ? ` stroke="${vien}" stroke-width="6" stroke-linejoin="round" paint-order="stroke"` : ''}${xoay ? ` transform="rotate(${xoay} ${r1(x)} ${r1(y)})"` : ''}>${an(s)}</text>`;
export const r1 = (v) => Math.round(v * 10) / 10;
export const o = (x, y, w, h, r, m, them = '') => (w > 0 && h > 0 ? `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" rx="${r}" fill="${m}" ${them}/>` : '');
export const ke = (x1, y1, x2, y2, m = C.vien, w = 1.5, dut = '') => `<path d="M${r1(x1)} ${r1(y1)}L${r1(x2)} ${r1(y2)}" stroke="${m}" stroke-width="${w}" fill="none"${dut ? ` stroke-dasharray="${dut}"` : ''}/>`;
// chữ một dòng trong bề rộng r: dài thì thu nhỏ tới 80%, vẫn dài thì cắt
export function vua(s, x, y, r, c, op = {}) { s = String(s ?? ''); const d = op.d || 500; let w = dai(s, c, d), c1 = c; if (w > r) { c1 = Math.max(c * 0.8, (c * r) / w); while (s.length > 2 && dai(s + '…', c1, d) > r && dai(s, c1, d) > r) s = s.slice(0, -1).trimEnd(); if (dai(s, c1, d) + 1 < w * c1 / c && !op.kocat) s += '…'; } return chu(s, x, y, c1, op); }
// ngắt đoạn thành nhiều dòng
export function ngat(s, r, c, d = 500, toi = 3) { const ra = []; let l = ''; for (const t of String(s || '').split(/\s+/)) { const n = l ? l + ' ' + t : t; if (l && dai(n, c, d) > r) { ra.push(l); l = t; if (ra.length === toi) break; } else l = n; } if (ra.length < toi && l) ra.push(l); else if (l && ra.length === toi) ra[toi - 1] = ra[toi - 1].replace(/[,.]?$/, '…'); return ra; }
export const fmt = (v, n = 0) => { const a = Math.abs(Number(v) || 0).toFixed(n), [p, l] = a.split('.'); return ((v < 0 && Number(a)) ? '−' : '') + p.replace(/\B(?=(\d{3})+$)/g, '.') + (l ? ',' + l : ''); };
export const ddmm = (s) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}` : '');
export const thuNgan = (s) => ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'][new Date(s + 'T12:00:00Z').getUTCDay()];
