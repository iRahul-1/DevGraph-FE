import { ApiError, NetworkError } from '../lib/errors.js'
import { clearAuth, getToken } from '../lib/authStorage.js'

/**
 * The deployed backend, used when VITE_API_BASE_URL is not defined at all.
 */
const DEFAULT_BASE_URL = 'http://ec2-54-252-221-1.ap-southeast-2.compute.amazonaws.com:8080'

/**
 * An explicitly EMPTY VITE_API_BASE_URL means "same origin" - requests go to /api/... on
 * whatever host is serving the app, and the Vite dev proxy forwards them to the backend.
 * That is the only arrangement that works behind an HTTPS dev tunnel, where a direct call to
 * the http:// backend is blocked as mixed content and its origin is not in the backend's
 * CORS allow-list. An undefined value falls back to the deployed backend.
 */
const configured = import.meta.env?.VITE_API_BASE_URL
const BASE_URL = (configured === undefined ? DEFAULT_BASE_URL : configured).replace(/\/$/, '')

/**
 * Called on any 401 from a protected route. There is no refresh endpoint, so the only
 * correct response is to drop the session. The auth provider installs a handler that also
 * redirects; the token is cleared here regardless so nothing retries with a dead token.
 * @type {null | (() => void)}
 */
let onUnauthorized = null

/** @param {() => void} handler */
export const setUnauthorizedHandler = (handler) => {
  onUnauthorized = handler
}

const handleUnauthorized = () => {
  clearAuth()
  if (onUnauthorized) onUnauthorized()
}

/**
 * The browser hides why a request failed - a dead backend, a CORS rejection and a
 * mixed-content block all surface as the same opaque TypeError. This picks the most likely
 * explanation from what we can see, because the wrong hint here costs real debugging time.
 * @returns {string}
 */
function describeNetworkFailure() {
  const pageIsHttps = typeof window !== 'undefined' && window.location?.protocol === 'https:'

  if (pageIsHttps && BASE_URL.startsWith('http://')) {
    return (
      'Blocked: this page is served over HTTPS but the API is configured as ' +
      BASE_URL +
      ' (plain HTTP), which browsers refuse to load. Set VITE_API_BASE_URL to an empty ' +
      'value so requests go through the dev proxy instead, then restart the dev server.'
    )
  }

  if (!BASE_URL) {
    return (
      'Cannot reach the DevGraph API through the dev proxy. Check that the Vite dev server ' +
      'is running and that its /api proxy target is reachable.'
    )
  }

  return (
    'Cannot reach the DevGraph API. Check that the backend is running on ' +
    BASE_URL +
    ' and that this origin is in its FRONTEND_URL allow-list.'
  )
}

/**
 * The single fetch wrapper. Attaches the bearer token, parses the standard error envelope,
 * and throws an ApiError carrying { error, message, details, status }.
 *
 * @param {string} path e.g. '/api/users/me'
 * @param {{ method?: string, body?: unknown, auth?: boolean, signal?: AbortSignal,
 *           query?: Record<string, string|undefined> }} [options]
 * @returns {Promise<any>} the parsed body, or null for 204
 */
export async function request(path, options = {}) {
  const { method = 'GET', body, auth = true, signal, query } = options

  let url = BASE_URL + path
  if (query) {
    const params = new URLSearchParams()
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== '') params.set(key, String(value))
    }
    const qs = params.toString()
    if (qs) url += '?' + qs
  }

  /** @type {Record<string,string>} */
  const headers = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (auth) {
    const token = getToken()
    if (token) headers.Authorization = 'Bearer ' + token
  }

  let response
  try {
    response = await fetch(url, {
      method,
      headers,
      signal,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch (cause) {
    if (cause?.name === 'AbortError') throw cause
    throw new NetworkError(describeNetworkFailure())
  }

  if (response.status === 401 && auth) {
    handleUnauthorized()
  }

  // 204 has an empty body - DELETE /api/users/me/skills/{id} lands here, and calling
  // response.json() on it throws.
  if (response.status === 204 || response.headers.get('content-length') === '0') {
    if (!response.ok) throw new ApiError({ status: response.status, message: 'Request failed.' })
    return null
  }

  const text = await response.text()
  /** @type {any} */
  let payload = null
  if (text) {
    try {
      payload = JSON.parse(text)
    } catch {
      payload = null
    }
  }

  if (!response.ok) {
    throw new ApiError({
      error: payload?.error,
      message: payload?.message,
      details: payload?.details,
      status: response.status,
    })
  }

  return payload
}

export const api = {
  get: (path, options) => request(path, { ...options, method: 'GET' }),
  post: (path, body, options) => request(path, { ...options, method: 'POST', body }),
  put: (path, body, options) => request(path, { ...options, method: 'PUT', body }),
  del: (path, options) => request(path, { ...options, method: 'DELETE' }),
}

export { BASE_URL }
