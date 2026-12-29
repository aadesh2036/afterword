import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  resolve: { dedupe: ['react'] },
  server: {
    port: 5173,
    strictPort: false,
    fs: {
      allow: [
        '.',
        '../mobile/assets/guide',
        '../mobile/shared',
        '../mobile/assets/pip.json',
        '../mobile/assets/usePip.ts',
      ],
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
