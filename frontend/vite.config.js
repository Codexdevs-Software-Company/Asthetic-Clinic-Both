import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Two pages in one app: the patient website (index.html) and the staff dashboard (admin.html).
// In development /api is proxied to the API on port 4000, so no VITE_API_URL is needed locally.
// base './' lets the built site run from any folder or sub-path.
export default defineConfig({
  plugins: [react()],
  base: './',
  server: { port: 5173, proxy: { '/api': { target: process.env.API_PROXY || 'http://localhost:4000', changeOrigin: true } } },
  preview: { port: 4173, proxy: { '/api': { target: process.env.API_PROXY || 'http://localhost:4000', changeOrigin: true } } },
  build: { assetsInlineLimit: 0, rollupOptions: { input: { main: 'index.html', admin: 'admin.html' } } },
});
