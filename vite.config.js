import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

/** The deployed backend. Also the build-time default in src/api/client.js. */
const DEFAULT_API_TARGET = 'http://ec2-54-252-221-1.ap-southeast-2.compute.amazonaws.com:8080'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const target = env.VITE_API_PROXY_TARGET || DEFAULT_API_TARGET

  return {
    plugins: [react()],
    server: {
      port: 5173,
      strictPort: true,

      // Dev tunnels and other forwarders send their own Host header; without this Vite
      // rejects them with "Blocked request. This host is not allowed."
      allowedHosts: ['localhost', '127.0.0.1', '.devtunnels.ms', '.ngrok-free.app'],

      /**
       * All /api traffic is proxied through the dev server rather than called directly from
       * the browser. That is what makes the app work behind an HTTPS tunnel:
       *
       *   browser ──HTTPS──► tunnel ──► vite dev server ──HTTP──► EC2 backend
       *
       * Two rules that break a direct call do not apply to this hop:
       *   - Mixed content: the browser only ever talks HTTPS to the tunnel. The backend has
       *     no TLS on 8080, so an https page calling it directly is blocked before it is sent.
       *   - CORS: this is a server-to-server request, so the backend's FRONTEND_URL
       *     allow-list is not consulted at all. `changeOrigin` rewrites the Host header so
       *     the backend sees a request addressed to itself.
       *
       * The app opts into this by setting VITE_API_BASE_URL to an empty value, which makes
       * the client issue same-origin relative requests. See src/api/client.js.
       */
      proxy: {
        '/api': {
          target,
          changeOrigin: true,
          secure: false,
        },
      },
    },

    // `npm run preview` serves the production build, which is configured for same-origin
    // /api requests (see .env.production). Without the same proxy here, previewing the real
    // build locally would 404 on every call while the deployed site worked fine.
    preview: {
      port: 4173,
      proxy: {
        '/api': {
          target,
          changeOrigin: true,
          secure: false,
        },
      },
    },
    test: {
      globals: true,
      environment: 'jsdom',
      setupFiles: './src/test/setup.js',
      css: false,
    },
  }
})
