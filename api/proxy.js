/**
 * Vercel serverless proxy for /api/*.
 *
 * Two problems make this function necessary rather than a plain `rewrites` entry:
 *
 * 1. Browsers attach an `Origin` header to every request that is not a GET or HEAD, including
 *    same-origin POSTs. Forwarded untouched, the backend sees this deployment's origin rather
 *    than one on its FRONTEND_URL allow-list and answers `403 Invalid CORS request`. Reads keep
 *    working while every write fails, which is a confusing way to discover the problem.
 *    A rewrite cannot modify request headers; a function can.
 *
 * 2. The backend is plain HTTP and this deployment is HTTPS, so the browser may not call it
 *    directly at all. Doing the hop server-side sidesteps that.
 *
 * CORS is a browser policy for cross-origin calls and this hop is server-to-server, so
 * presenting an accepted origin here is not a bypass of anything meaningful: the browser still
 * only talks to this deployment, and real authorisation is the JWT, forwarded unchanged.
 *
 * Routing note: this is reached via a rewrite in vercel.json that carries the real path in
 * `apiPath`, rather than an `api/[...path].js` catch-all. Vercel matched that filename against
 * single-segment paths only, so `/api/health` proxied while `/api/health/db` returned NOT_FOUND.
 *
 * If you control the backend, adding this deployment's origin to FRONTEND_URL and reverting to
 * a plain rewrite is simpler. See the README.
 */

const BACKEND = (
  process.env.API_PROXY_TARGET ||
  'http://ec2-54-252-221-1.ap-southeast-2.compute.amazonaws.com:8080'
).replace(/\/$/, '')

/** The one origin the backend's allow-list is known to contain. */
const ALLOWED_ORIGIN = process.env.API_PROXY_ORIGIN || 'http://localhost:5173'

/** Hop-by-hop headers, plus the ones this proxy must set for itself. */
const STRIP_REQUEST_HEADERS = new Set([
  'host',
  'connection',
  'keep-alive',
  'transfer-encoding',
  'upgrade',
  'proxy-authorization',
  'proxy-connection',
  'te',
  'trailer',
  'content-length',
  'accept-encoding',
  'x-forwarded-host',
])

const STRIP_RESPONSE_HEADERS = new Set([
  'connection',
  'keep-alive',
  'transfer-encoding',
  'upgrade',
  'content-encoding',
  'content-length',
])

/** Vercel may or may not have already consumed the request stream, so both cases are handled. */
async function readBody(req) {
  if (req.method === 'GET' || req.method === 'HEAD') return undefined

  if (req.body !== undefined && req.body !== null && req.body !== '') {
    if (typeof req.body === 'string' || Buffer.isBuffer(req.body)) return req.body
    return JSON.stringify(req.body)
  }

  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  const raw = Buffer.concat(chunks)
  return raw.length ? raw : undefined
}

/**
 * Rebuilds the backend URL. The rewrite puts the real path in `apiPath`; every other query
 * parameter belongs to the original request and is passed straight through, which matters for
 * /api/skills/learning-path?from=&to=.
 */
function buildTargetUrl(req) {
  const incoming = new URL(req.url, 'http://placeholder.local')
  const apiPath = (incoming.searchParams.get('apiPath') || '').replace(/^\/+/, '')
  incoming.searchParams.delete('apiPath')

  const query = incoming.searchParams.toString()
  return BACKEND + '/api/' + apiPath + (query ? '?' + query : '')
}

export default async function handler(req, res) {
  const target = buildTargetUrl(req)

  const headers = {}
  for (const [name, value] of Object.entries(req.headers)) {
    if (STRIP_REQUEST_HEADERS.has(name.toLowerCase())) continue
    if (value !== undefined) headers[name] = Array.isArray(value) ? value.join(', ') : value
  }
  delete headers.Origin
  headers.origin = ALLOWED_ORIGIN

  let upstream
  try {
    upstream = await fetch(target, {
      method: req.method,
      headers,
      body: await readBody(req),
      redirect: 'manual',
    })
  } catch (cause) {
    // Shaped like the backend's error envelope so the client renders it normally.
    res.status(502).json({
      error: 'BAD_GATEWAY',
      message: 'The API proxy could not reach the backend at ' + BACKEND + '.',
      timestamp: new Date().toISOString(),
      cause: String(cause?.message || cause),
    })
    return
  }

  upstream.headers.forEach((value, name) => {
    if (STRIP_RESPONSE_HEADERS.has(name.toLowerCase())) return
    res.setHeader(name, value)
  })

  res.status(upstream.status)

  // 204 and 304 must not carry a body - DELETE /api/users/me/skills/{id} lands here.
  if (upstream.status === 204 || upstream.status === 304) {
    res.end()
    return
  }

  res.send(Buffer.from(await upstream.arrayBuffer()))
}
