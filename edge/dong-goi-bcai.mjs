// Đóng gói Edge Function pt-bcai-pdf (3.243.0): node edge/dong-goi-bcai.mjs <thư mục ra>
// index.ts chép từ edge/pt-bcai-pdf.ts; pdf.js = cả lõi src/lib/bcai/*.js gộp thành một tệp đã rút gọn (chỉ giữ phần máy dựng PDF dùng tới).
// Triển khai cả 2 tệp cho hàm pt-bcai-pdf, verify_jwt = false. Sửa tệp nào trong src/lib/bcai/ cũng phải chạy lại, nếu không PDF khác trang đọc.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { buildSync } from 'esbuild';

const goc = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), ra = path.resolve(process.argv[2] || 'dist-edge');
mkdirSync(ra, { recursive: true });
const loi = buildSync({ stdin: { contents: "export { lapTaiLieu, PHONG_TEP, tenTepBcai } from './src/lib/bcai/pdf.js';", resolveDir: goc }, bundle: true, write: false, minify: true, format: 'esm', target: 'es2022', charset: 'utf8', legalComments: 'none' }).outputFiles[0].text.replace(/\u00a0/g, '\\u00a0');   // khoảng trắng dính viết thành mã để chép tệp không bị đổi thành dấu cách thường
const ban = createHash('sha256').update(loi).digest('hex').slice(0, 12);
const nd = [['index.ts', readFileSync(path.join(goc, 'edge/pt-bcai-pdf.ts'), 'utf8').replace("'__BAN__'", `'${ban}'`)], ['pdf.js', loi]];
let tong = 0;
for (const [f, s] of nd) { writeFileSync(path.join(ra, f), s); const b = Buffer.from(s); tong += b.length; console.log(f.padEnd(12), String(b.length).padStart(6), createHash('sha256').update(b).digest('hex')); }
console.log('tổng', tong, 'byte · bản', ban);
