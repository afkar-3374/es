import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Served at town.electrosparkzz.in (the town is the home page)
export default defineConfig({
  server: { proxy: { '/newbiee/api': 'http://127.0.0.1:8787', '/api': 'http://127.0.0.1:8787' } },
  base: '/',
  plugins: [react()],
  build: { chunkSizeWarningLimit: 1200, rollupOptions: { output: { manualChunks: { three: ['three'] } } } },
});
