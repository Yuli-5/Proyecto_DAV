import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

//API_TARGET=http://backend:3000
const apiTarget = process.env.API_TARGET || 'http://localhost:3000';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: '0.0.0.0',
    // Necesario para que los cambios se detecten dentro de Docker en Windows
    watch: { usePolling: true },
    proxy: {
      '/api': { target: apiTarget, changeOrigin: true },
    },
  },
});