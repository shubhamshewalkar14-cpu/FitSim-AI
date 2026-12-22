import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const srcDir = decodeURIComponent(
  new URL('./src', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')
);

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': srcDir,
    },
  },
  build: {
    rollupOptions: {
      output: {
        onlyExplicitManualChunks: true,
        // Keep shared React dependencies independent of feature routes. In particular,
        // loading a chart must never pull the WebGL renderer into the initial page.
        manualChunks(id) {
          if (id.includes('/node_modules/three/build/')) return 'three-core';
          if (id.includes('/node_modules/@react-three/')) return 'three-react';
          if (id.includes('/node_modules/recharts/')) return 'charts';
          if (id.includes('/node_modules/framer-motion/')) return 'motion';
        },
      },
    },
  },
});
