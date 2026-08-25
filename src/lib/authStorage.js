/**
 * Token storage.
 *
 * localStorage is XSS-readable - an httpOnly cookie set by the backend would be the
 * production choice. It is used here because the backend hands the JWT to the client in the
 * login response body. The in-memory copy is authoritative during a session, so a storage
 * failure (private mode, disabled storage) degrades instead of breaking the app.
 */

const TOKEN_KEY = 'devgraph.token'
const USER_KEY = 'devgraph.user'

let memoryToken = null
let memoryUser = null

const safeRead = (key) => {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

const safeWrite = (key, value) => {
  try {
    if (value === null) window.localStorage.removeItem(key)
    else window.localStorage.setItem(key, value)
  } catch {
    /* storage unavailable - the in-memory copy still carries the session */
  }
}

/** @returns {string|null} */
export const getToken = () => {
  if (memoryToken) return memoryToken
  memoryToken = safeRead(TOKEN_KEY)
  return memoryToken
}

/** @param {string} token */
export const setToken = (token) => {
  memoryToken = token
  safeWrite(TOKEN_KEY, token)
}

/** @returns {import('../api/shapes.js').AuthUser|null} */
export const getStoredUser = () => {
  if (memoryUser) return memoryUser
  const raw = safeRead(USER_KEY)
  if (!raw) return null
  try {
    memoryUser = JSON.parse(raw)
  } catch {
    memoryUser = null
  }
  return memoryUser
}

/** @param {import('../api/shapes.js').AuthUser} user */
export const setStoredUser = (user) => {
  memoryUser = user
  safeWrite(USER_KEY, JSON.stringify(user))
}

export const clearAuth = () => {
  memoryToken = null
  memoryUser = null
  safeWrite(TOKEN_KEY, null)
  safeWrite(USER_KEY, null)
}

/**
 * Decodes the JWT payload to pre-empt expiry. Never trust this for authorisation - that is
 * the server's job; this only avoids a round trip with a token we already know is stale.
 * @param {string|null} token
 * @returns {{ sub?: string, email?: string, exp?: number }|null}
 */
export const decodeToken = (token) => {
  if (!token) return null
  const parts = token.split('.')
  if (parts.length !== 3) return null
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/')
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4)
    return JSON.parse(atob(padded))
  } catch {
    return null
  }
}

/**
 * @param {string|null} token
 * @returns {boolean} true when the token is absent, unreadable, or past its exp claim.
 */
export const isTokenExpired = (token) => {
  const payload = decodeToken(token)
  if (!payload || typeof payload.exp !== 'number') return !token
  return payload.exp * 1000 <= Date.now()
}
