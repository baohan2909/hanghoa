// Chuẩn bị triển khai Edge Function pt-bcai-pdf (3.243.0): node edge/dong-goi-bcai.mjs <thư mục ra> <mã commit đầy đủ đã đẩy lên GitHub>
// Tạo index.ts từ edge/pt-bcai-pdf.ts, trỏ lõi src/lib/bcai/pdf.js về đúng commit đó. Dừng lại nếu lõi trong thư mục đang làm khác với commit (PDF sẽ khác trang đọc).
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const goc = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), [, , raT, commit = ''] = process.argv, ra = path.resolve(raT || 'dist-edge');
if (!/^[0-9a-f]{40}$/.test(commit)) throw new Error('Cần mã commit đầy đủ (40 ký tự)');
const khac = execFileSync('git', ['diff', '--name-only', commit, '--', 'src/lib/bcai'], { cwd: goc, encoding: 'utf8' }).trim();
if (khac) throw new Error('Lõi đang làm khác commit ' + commit.slice(0, 7) + ':\n' + khac);
mkdirSync(ra, { recursive: true });
writeFileSync(path.join(ra, 'index.ts'), readFileSync(path.join(goc, 'edge/pt-bcai-pdf.ts'), 'utf8').replaceAll('@__COMMIT__/', `@${commit}/`).replace("'__BAN__'", `'${commit.slice(0, 12)}'`));
console.log(path.join(ra, 'index.ts'), 'bản', commit.slice(0, 12));
