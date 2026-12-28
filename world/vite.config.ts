import { Buffer } from 'node:buffer';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Served at town.electrosparkzz.in (the town is the home page)
export default defineConfig({
  server: { proxy: { '/newbiee/api':'http://127.0.0.1:8787', '/api': 'http://127.0.0.1:8787' } },
  base: '/',
  plugins: [react(), {
    // Rapier compat embeds a complete WASM binary inside its JS. Extract the
    // pinned build's base64 literal and leave unknown future versions intact.
    name: 'town-physics-asset',
    apply: 'build',
    transform(code, id) {
      if (!id.endsWith('/rapier3d-compat/rapier.es.js')) return;
      const inline = /\w+\.toByteArray\("(AGFzb[A-Za-z0-9+/=]{100000,})"\)\.buffer/;
      const match = inline.exec(code);
      if (!match || !/yield \w+\($/.test(code.slice(0,match.index))) {
        this.warn('Using upstream inline physics module');
        return;
      }
      const asset = this.emitFile({ type: 'asset', name: 'town-physics.wasm', source: Buffer.from(match[1],'base64') });
      const bytes = '(yield fetch(import.meta.ROLLUP_FILE_URL_'+asset+').then(response => {if(!response.ok) throw Error("Physics download failed");return response.arrayBuffer()}))';
      return { code: code.replace(inline,bytes), map: null };
    },
  }],
  build: {
    outDir: 'dist',
    chunkSizeWarningLimit: 2000,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
          r3f: ['@react-three/fiber', '@react-three/drei'],
          physics: ['@react-three/rapier'],
          rapier: ['@dimforge/rapier3d-compat'],
        },
      },
    },
  },
});
