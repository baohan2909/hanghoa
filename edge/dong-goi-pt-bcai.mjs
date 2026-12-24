// Đóng gói Edge Function pt-bcai và pt-bcai-viet: node edge/dong-goi-pt-bcai.mjs <thư mục ra>
//   → bcai.ts, bcai-viet.ts, bcai-sau.ts (index.ts của từng hàm, đã gộp phần dùng chung, rút gọn) · khoa.txt (cho pt-bcai), khoa-viet.txt (cho pt-bcai-viet, pt-bcai-sau): phần chạm khóa, để riêng cho dễ soát.
// verify_jwt = false (hàm tự kiểm khóa nội bộ). Lời dặn AI không nằm trong gói: chiahang.tham_so key 'pt_bcai_loi' (bản lưu: edge/pt-bcai-loi.json).
import { build } from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
const ra = process.argv[2] || '.', goc = path.dirname(new URL(import.meta.url).pathname); mkdirSync(ra, { recursive: true });
const khoa = { name: 'khoa', setup(b) { b.onResolve({ filter: /pt-bcai-khoa/ }, () => ({ path: './pt-bcai-khoa.ts', external: true })); } };
for (const [vao, ten] of [['pt-bcai.ts', 'bcai.ts'], ['pt-bcai-viet.ts', 'bcai-viet.ts'], ['pt-bcai-sau.ts', 'bcai-sau.ts']]) await build({ entryPoints: [path.join(goc, vao)], bundle: true, outfile: path.join(ra, ten), allowOverwrite: true, minify: true, charset: 'utf8', format: 'esm', target: 'es2022', plugins: [khoa] });
// mỗi hàm chỉ kèm đúng phần chạm khóa mà nó dùng (đã gộp ai-goi.ts, phần gọi AI dùng chung)
for (const [ten, ds] of [['khoa', 'che, daDung, goiHam, kiemKhoa, nghi, rpc, taiKho, tele'], ['khoa-viet', 'LoiAI, che, congCu, daDung, goiAI, goiCoCauTruc, goiHam, khoiTraLai, nghi, rpc']]) {
  writeFileSync(path.join(ra, ten + '.tmp.ts'), `export { ${ds} } from ${JSON.stringify(path.join(goc, 'pt-bcai-khoa.ts'))};`);
  await build({ entryPoints: [path.join(ra, ten + '.tmp.ts')], bundle: true, outfile: path.join(ra, ten + '.txt'), allowOverwrite: true, minifyWhitespace: true, minifySyntax: true, charset: 'utf8', format: 'esm', target: 'es2022' });
}
for (const t of ['bcai.ts', 'bcai-viet.ts', 'bcai-sau.ts', 'khoa.txt', 'khoa-viet.txt']) { const b = readFileSync(path.join(ra, t)); console.log(t.padEnd(13), String(b.length).padStart(6), createHash('sha256').update(b).digest('hex')); }
