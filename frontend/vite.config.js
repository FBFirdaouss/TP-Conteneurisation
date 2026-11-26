import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    // Toute requête qui commence par /api est redirigée vers le back-end
    proxy: { '/api': 'http://127.0.0.1:5000' },
  },
});