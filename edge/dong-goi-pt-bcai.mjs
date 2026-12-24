// Đóng gói Edge Function pt-bcai và pt-bcai-viet: node edge/dong-goi-pt-bcai.mjs <thư mục ra>
//   → bcai.ts, bcai-viet.ts (index.ts của từng hàm, đã gộp phần dùng chung, rút gọn) · khoa.txt = pt-bcai-khoa.ts (phần chạm khóa, để riêng cho dễ soát, triển khai kèm cả hai hàm).
// verify_jwt = false (hàm tự kiểm khóa nội bộ). Lời dặn AI không nằm trong gói: chiahang.tham_so key 'pt_bcai_loi' (bản lưu: edge/pt-bcai-loi.json).
import { build, transform } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
const ra = process.argv[2] || '.', goc = path.dirname(new URL(import.meta.url).pathname); mkdirSync(ra, { recursive: true });
const khoa = { name: 'khoa', setup(b) { b.onResolve({ filter: /pt-bcai-khoa/ }, () => ({ path: './pt-bcai-khoa.ts', external: true })); } };
for (const [vao, ten] of [['pt-bcai.ts', 'bcai.ts'], ['pt-bcai-viet.ts', 'bcai-viet.ts']]) await build({ entryPoints: [path.join(goc, vao)], bundle: true, outfile: path.join(ra, ten), allowOverwrite: true, minify: true, charset: 'utf8', format: 'esm', target: 'es2022', plugins: [khoa] });
writeFileSync(path.join(ra, 'khoa.txt'), (await transform(readFileSync(path.join(goc, 'pt-bcai-khoa.ts'), 'utf8'), { loader: 'ts', minifyWhitespace: true, minifySyntax: true, charset: 'utf8', format: 'esm', target: 'es2022' })).code);
// pt-bcai-viet chỉ cần một phần của tệp khóa
writeFileSync(path.join(ra, 'kv.tmp.ts'), `export { LoiAI, che, daDung, goiCoCauTruc, goiHam, rpc } from ${JSON.stringify(path.join(goc, 'pt-bcai-khoa.ts'))};`);
await build({ entryPoints: [path.join(ra, 'kv.tmp.ts')], bundle: true, outfile: path.join(ra, 'khoa-viet.txt'), allowOverwrite: true, minifyWhitespace: true, minifySyntax: true, charset: 'utf8', format: 'esm', target: 'es2022' });
for (const t of ['bcai.ts', 'bcai-viet.ts', 'khoa.txt', 'khoa-viet.txt']) { const b = readFileSync(path.join(ra, t)); console.log(t.padEnd(13), String(b.length).padStart(6), createHash('sha256').update(b).digest('hex')); }
