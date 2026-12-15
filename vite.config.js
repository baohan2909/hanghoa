import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import pkg from './package.json';

// BH! 2026-12-15 (1): base tương đối './' để chạy được cả dphh.nonson.vn (tên miền riêng) lẫn baohan2909.github.io/hanghoa/
export default defineConfig({
  plugins: [react()],
  base: './',
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
});
