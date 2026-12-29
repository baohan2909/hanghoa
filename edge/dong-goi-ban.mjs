// Gói src/lib/ban-anh/loi.js (tờ Bàn làm việc của app và hình biểu đồ) thành MỘT tệp chạy được trên Edge: node edge/dong-goi-ban.mjs <thư mục ra>
import { build } from 'esbuild';
const ra = process.argv[2] || '.trien/bc-ban', trong = { react: 'const f=()=>{};export const useCallback=f,useEffect=f,useLayoutEffect=f,useRef=f,useState=f,useSyncExternalStore=f;export default {};', sb: 'export const sb={};export default {};' };
const gia = { name: 'gia', setup(b) { b.onResolve({ filter: /^react$/ }, () => ({ path: 'react', namespace: 'gia' })); b.onResolve({ filter: /lib\/supabase\.js$/ }, () => ({ path: 'sb', namespace: 'gia' })); b.onLoad({ filter: /.*/, namespace: 'gia' }, (a) => ({ contents: trong[a.path], loader: 'js' })); } };
await build({ entryPoints: ['src/lib/ban-anh/loi.js'], bundle: true, format: 'esm', target: 'es2022', minify: true, charset: 'utf8', outfile: `${ra}/loi.js`, plugins: [gia], external: ['pdfmake*'] });
