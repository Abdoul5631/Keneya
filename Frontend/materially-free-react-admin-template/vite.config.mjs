import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import jsconfigPaths from 'vite-jsconfig-paths';

export default defineConfig({
  server: {
    open: true,
    port: 3000,
    host: true,
    allowedHosts: true,
    proxy: {
      '/api': { target: 'http://localhost:8000', changeOrigin: true },
      '/media': { target: 'http://localhost:8000', changeOrigin: true },
      '/peerjs': { target: 'http://localhost:9000', changeOrigin: true, ws: true },
    }
  },
  preview: {
    open: true,
    host: true,
    port: 4173,
    allowedHosts: true,
    proxy: {
      '/api': { target: 'http://localhost:8000', changeOrigin: true },
      '/media': { target: 'http://localhost:8000', changeOrigin: true },
      '/peerjs': { target: 'http://localhost:9000', changeOrigin: true, ws: true },
    }
  },
  define: {
    global: 'window'
  },
  base: '/',
  plugins: [react(), jsconfigPaths()]
});