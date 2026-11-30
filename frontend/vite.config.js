import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// base './' => rutas relativas (obligatorio en itch.io, que sirve el juego desde una subruta)
export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    chunkSizeWarningLimit: 2500,
    rollupOptions: {
      input: {
        index: resolve(__dirname, 'index.html'),   // Observatorio (página principal)
        lab: resolve(__dirname, 'lab.html'),       // Laboratorio de simulación (práctica 5)
      },
    },
  },
});
