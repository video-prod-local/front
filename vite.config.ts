import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (!id.includes('node_modules')) return undefined;
          if (/node_modules[\\/](react|react-dom|react-router|react-router-dom)[\\/]/.test(id)) return 'react';
          if (id.includes('@tanstack')) return 'query';
          if (id.includes('lucide-react') || id.includes('sonner')) return 'ui';
          return undefined;
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      // Dev: /api/* e /files/* → API local (mesma origem no navegador; sem CORS).
      '/api': { target: 'http://localhost:3333', changeOrigin: true },
      '/files': { target: 'http://localhost:3333', changeOrigin: true },
    },
  },
});
