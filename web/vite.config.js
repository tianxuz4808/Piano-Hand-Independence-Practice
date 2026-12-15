import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The production build goes straight into the Go server, which embeds it.
export default defineConfig({
  plugins: [react()],
  build: { outDir: '../server/dist', emptyOutDir: true },
  server: { port: 5173 },
});
