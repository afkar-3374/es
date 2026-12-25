import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Served at town.electrosparkzz.in (the town is the home page)
export default defineConfig({
  server: { proxy: { '/api': 'http://127.0.0.1:8787' } },
  base: '/',
  plugins: [react()],
  build: {
    outDir: 'dist',
    chunkSizeWarningLimit: 2000,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
          r3f: ['@react-three/fiber', '@react-three/drei'],
          physics: ['@react-three/rapier'],
        },
      },
    },
  },
});
