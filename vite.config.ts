import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig({
  // GitHub Pages のプロジェクトサイト用。公開URLは
  // https://proglab-kyobashi.github.io/npb-pennant-sim/
  base: '/npb-pennant-sim/',
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    },
  },
});
