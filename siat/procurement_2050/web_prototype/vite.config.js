import { defineConfig } from 'vite';

// GLB는 ../exports 에서 읽기 전용으로 import 한다(복사본을 두지 않음).
export default defineConfig({
  assetsInclude: ['**/*.glb'],
  server: {
    port: 5173,
    fs: { allow: ['..'] },
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 1500,
  },
});
