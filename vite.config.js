import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

/** The deployed backend. Also the build-time default in src/api/client.js. */
const DEFAULT_API_TARGET = 'http://ec2-54-252-221-1.ap-southeast-2.compute.amazonaws.com:8080'

/** The one origin the backend's FRONTEND_URL allow-list is known to contain. */
const ALLOWED_ORIGIN = 'http://localhost:5173'

/**
 * Browsers attach an Origin header to every request that is not a GET or HEAD - including
 * same-origin POSTs. A plain proxy forwards that header untouched, so when the page is served
 * from a tunnel or a deployment the backend sees an origin it does not recognise and answers
 * `403 Invalid CORS request`. GETs are unaffected, which makes it look like only writes break.
 *
 * The proxy is a server-to-server hop that CORS was never meant to police, so it presents the
 * one origin the backend accepts. The browser's own same-origin protection is untouched: it is
 * still talking only to the dev server it loaded the page from.
 */
const normaliseOrigin = (proxy) => {
  proxy.on('proxyReq', (proxyReq) => {
    if (proxyReq.getHeader('origin')) proxyReq.setHeader('origin', ALLOWED_ORIGIN)
  })
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const target = env.VITE_API_PROXY_TARGET || DEFAULT_API_TARGET

  const apiProxy = {
    '/api': {
      target,
      changeOrigin: true,
      secure: false,
      configure: normaliseOrigin,
    },
  }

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
       * This solves two separate problems:
       *   - Mixed content: the browser only ever talks HTTPS to the tunnel. The backend has
       *     no TLS on 8080, so an https page calling it directly is blocked before it is sent.
       *   - CORS: `changeOrigin` rewrites the Host header, and normaliseOrigin rewrites the
       *     Origin header the browser attaches to every POST. Without the second one the
       *     backend still sees the tunnel's origin and answers 403 Invalid CORS request -
       *     reads work, writes fail, which is a confusing way to find out.
       *
       * The app opts into this by setting VITE_API_BASE_URL to an empty value, which makes
       * the client issue same-origin relative requests. See src/api/client.js.
       */
      proxy: apiProxy,
    },

    // `npm run preview` serves the production build, which is configured for same-origin
    // /api requests (see .env.production). Without the same proxy here, previewing the real
    // build locally would 404 on every call while the deployed site worked fine.
    preview: {
      port: 4173,
      proxy: apiProxy,
    },
    test: {
      globals: true,
      environment: 'jsdom',
      setupFiles: './src/test/setup.js',
      css: false,
    },
  }
})
