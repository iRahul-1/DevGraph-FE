import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The backend CORS allow-list is exact — 5173 is what it permits by default.
// `strictPort` makes a port clash fail loudly instead of silently moving to 5174,
// which would surface as an opaque browser CORS error.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/test/setup.js',
    css: false,
  },
})
