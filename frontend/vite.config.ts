import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
// @ts-expect-error script simples, sem tipos
import { licenses } from './licenses.mjs';

export default defineConfig({
  plugins: [react(), tailwindcss(), licenses()],
  server: {
    port: 5173,
    proxy: {
      // dev: evita CORS; prod usa VITE_API_URL
      '/api': {
        target: process.env.VITE_API_PROXY ?? 'http://localhost:8080',
        changeOrigin: true,
      },
    },
  },
  preview: {
    port: 4173,
    proxy: {
      // permite validar o build de produção localmente sem CORS
      '/api': {
        target: process.env.VITE_API_PROXY ?? 'http://localhost:8080',
        changeOrigin: true,
      },
    },
  },
});
