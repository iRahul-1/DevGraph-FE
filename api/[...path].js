/**
 * Vercel serverless proxy for /api/*.
 *
 * A plain `rewrites` entry in vercel.json cannot modify request headers, and that turns out
 * to matter: browsers attach an `Origin` header to every request that is not a GET or HEAD,
 * including same-origin POSTs. Forwarded untouched, the backend sees this deployment's origin
 * rather than one on its FRONTEND_URL allow-list and answers `403 Invalid CORS request`.
 * Reads keep working while every write fails, which is a confusing way to discover the problem.
 *
 * This function does what the Vite dev proxy does with `configure`: forwards the request
 * server-side and presents an origin the backend accepts. CORS is a browser policy for
 * cross-origin calls; this hop is server-to-server, and the browser's own protection is
 * untouched because it only ever talks to this deployment. Real authorisation is the JWT,
 * which is forwarded unchanged.
 *
 * The alternative, if you control the backend, is to add this deployment's origin to
 * FRONTEND_URL and drop this function in favour of a rewrite. See the README.
 */

const BACKEND =
  process.env.API_PROXY_TARGET ||
  'http://ec2-54-252-221-1.ap-southeast-2.compute.amazonaws.com:8080'

/** The one origin the backend's allow-list is known to contain. */
const ALLOWED_ORIGIN = process.env.API_PROXY_ORIGIN || 'http://localhost:5173'

/** Hop-by-hop headers, plus the ones this proxy must set itself. */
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
  'x-vercel-id',
])

const STRIP_RESPONSE_HEADERS = new Set([
  'connection',
  'keep-alive',
  'transfer-encoding',
  'upgrade',
  'content-encoding',
  'content-length',
])

/** Vercel may or may not have consumed the request stream, so both cases are handled. */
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

export default async function handler(req, res) {
  // req.url arrives as the full /api/... path including the query string.
  const target = BACKEND.replace(/\/$/, '') + req.url

  const headers = {}
  for (const [name, value] of Object.entries(req.headers)) {
    if (STRIP_REQUEST_HEADERS.has(name.toLowerCase())) continue
    if (value !== undefined) headers[name] = Array.isArray(value) ? value.join(', ') : value
  }
  // The whole point of this function.
  if (headers.origin || headers.Origin) delete headers.Origin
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
    res.status(502).json({
      error: 'BAD_GATEWAY',
      message: 'The API proxy could not reach the backend at ' + BACKEND + '.',
      details: null,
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

  // 204 and 304 must not carry a body.
  if (upstream.status === 204 || upstream.status === 304) {
    res.end()
    return
  }

  res.send(Buffer.from(await upstream.arrayBuffer()))
}
