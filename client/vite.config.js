import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // strictPort: fail loudly instead of silently using another port (the API only allows port 5173)
  server: { port: 5173, strictPort: true },
});
