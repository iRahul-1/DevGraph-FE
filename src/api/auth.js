import { api } from './client.js'
import { normaliseLogin } from './shapes.js'

/**
 * POST /api/auth/register - public. Returns 201 { message } and NO token.
 * A login call must follow; see registerAndLogin.
 * @param {{ name: string, email: string, password: string }} payload
 * @returns {Promise<{ message: string }>}
 */
export const register = async (payload) => {
  const raw = await api.post('/api/auth/register', payload, { auth: false })
  return { message: raw?.message ?? 'Registration successful' }
}

/**
 * POST /api/auth/login - public.
 * A 401 covers both a wrong password and an unknown email; the message is identical on
 * purpose, so never tell the user which part was wrong.
 * @param {{ email: string, password: string }} payload
 * @returns {Promise<import('./shapes.js').LoginResponse>}
 */
export const login = async (payload) => {
  const raw = await api.post('/api/auth/login', payload, { auth: false })
  return normaliseLogin(raw)
}

/**
 * Register does not log you in, so the usual UX chains the two calls.
 * @param {{ name: string, email: string, password: string }} payload
 * @returns {Promise<import('./shapes.js').LoginResponse>}
 */
export const registerAndLogin = async ({ name, email, password }) => {
  await register({ name, email, password })
  return login({ email, password })
}

/**
 * GET /api/health/db - public, used for the dev status badge.
 * @returns {Promise<import('./shapes.js').HealthStatus>}
 */
export const fetchHealth = async () => {
  const raw = await api.get('/api/health/db', { auth: false })
  return {
    status: raw?.status ?? 'UNKNOWN',
    graphDatabase: raw?.graphDatabase ?? 'UNKNOWN',
    aiAssistant: raw?.aiAssistant ?? 'UNKNOWN',
  }
}
