import { ApiError, NetworkError } from '../lib/errors.js'
import { clearAuth, getToken } from '../lib/authStorage.js'

const BASE_URL = (import.meta.env?.VITE_API_BASE_URL || 'http://localhost:8080').replace(/\/$/, '')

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
    throw new NetworkError(
      'Cannot reach the DevGraph API. Check that the backend is running on ' +
        BASE_URL +
        ' and that this origin is in its FRONTEND_URL allow-list.',
    )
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
