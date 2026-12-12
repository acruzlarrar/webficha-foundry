import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  optimizeDeps: {
    exclude: ['@3d-dice/dice-box'],
  },
  build: {
    // El motor 3D de los dados (BabylonJS) va en trozos aparte que solo se cargan al tirar.
    chunkSizeWarningLimit: 1600,
  },
  test: {
    environment: 'jsdom',
  },
});
