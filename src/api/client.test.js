import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { request, setUnauthorizedHandler } from './client.js'
import { removeSkill } from './users.js'
import { ApiError, NetworkError } from '../lib/errors.js'
import { clearAuth, getToken, setToken } from '../lib/authStorage.js'

const jsonResponse = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

describe('request', () => {
  beforeEach(() => {
    clearAuth()
  })

  afterEach(() => {
    setUnauthorizedHandler(null)
    clearAuth()
  })

  it('attaches the bearer token to protected calls', async () => {
    setToken('token-123')
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ ok: true }))
    vi.stubGlobal('fetch', fetchMock)

    await request('/api/users/me')

    const [, init] = fetchMock.mock.calls[0]
    expect(init.headers.Authorization).toBe('Bearer token-123')
  })

  it('omits the token on public calls', async () => {
    setToken('token-123')
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ token: 't' }))
    vi.stubGlobal('fetch', fetchMock)

    await request('/api/auth/login', { method: 'POST', body: {}, auth: false })

    const [, init] = fetchMock.mock.calls[0]
    expect(init.headers.Authorization).toBeUndefined()
  })

  it('appends query parameters and drops empty ones', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ steps: [] }))
    vi.stubGlobal('fetch', fetchMock)

    await request('/api/skills/learning-path', { query: { from: 'skill-java', to: '' } })

    const [url] = fetchMock.mock.calls[0]
    expect(url).toContain('/api/skills/learning-path?from=skill-java')
    expect(url).not.toContain('to=')
  })

  it('throws an ApiError carrying the whole envelope', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse(
          {
            error: 'VALIDATION_FAILED',
            message: 'One or more fields are invalid.',
            details: { email: 'Email must be a valid address.' },
            timestamp: '2026-08-24T16:46:22.987Z',
          },
          400,
        ),
      ),
    )

    const error = await request('/api/auth/register', { method: 'POST', body: {}, auth: false })
      .then(() => null)
      .catch((err) => err)

    expect(error).toBeInstanceOf(ApiError)
    expect(error.status).toBe(400)
    expect(error.error).toBe('VALIDATION_FAILED')
    expect(error.isValidation).toBe(true)
    expect(error.details.email).toBe('Email must be a valid address.')
  })

  // When a request fails without the backend's envelope, something between the browser and
  // the backend answered instead. A bare "Something went wrong." hides exactly that.
  describe('a failure that is not the backend error envelope', () => {
    const failWith = (body, status, contentType = 'text/html') => {
      vi.stubGlobal(
        'fetch',
        vi
          .fn()
          .mockResolvedValue(
            new Response(body, { status, headers: { 'Content-Type': contentType } }),
          ),
      )
      return request('/api/auth/register', { method: 'POST', body: {}, auth: false })
        .then(() => null)
        .catch((err) => err)
    }

    it('says so when a proxy returns an HTML page instead of API data', async () => {
      const error = await failWith('<!DOCTYPE html><html><body>404</body></html>', 404)
      expect(error.message).toMatch(/HTML page instead of API data/)
      expect(error.message).toMatch(/not reaching the backend/)
      expect(error.message).not.toBe('Something went wrong.')
    })

    it('names a gateway timeout as a slow backend rather than a generic failure', async () => {
      const error = await failWith('', 504)
      expect(error.status).toBe(504)
      expect(error.message).toMatch(/did not respond in time/)
    })

    it('still reports the status when the body is empty and unparseable', async () => {
      const error = await failWith('not json at all', 500, 'text/plain')
      expect(error.message).toMatch(/HTTP 500/)
      expect(error.message).not.toBe('Something went wrong.')
    })

    it('always prefers the backend message when there is one', async () => {
      const error = await failWith(
        JSON.stringify({
          error: 'CONFLICT',
          message: 'An account with this email already exists.',
        }),
        409,
        'application/json',
      )
      expect(error.message).toBe('An account with this email already exists.')
      expect(error.isConflict).toBe(true)
    })
  })

  it('clears the token and calls the handler on a 401 - there is no refresh endpoint', async () => {
    setToken('stale-token')
    const onUnauthorized = vi.fn()
    setUnauthorizedHandler(onUnauthorized)
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse({ error: 'UNAUTHORIZED', message: 'nope' }, 401)),
    )

    await expect(request('/api/users/me')).rejects.toBeInstanceOf(ApiError)
    expect(onUnauthorized).toHaveBeenCalledTimes(1)
    expect(getToken()).toBeNull()
  })

  it('reports an unreachable backend as a NetworkError rather than a parse failure', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))

    const error = await request('/api/health', { auth: false })
      .then(() => null)
      .catch((err) => err)

    expect(error).toBeInstanceOf(NetworkError)
    expect(error.status).toBe(0)
    // The browser reports a dead backend, a CORS rejection and a mixed-content block
    // identically, so the message must name the likely cause rather than say "failed".
    // Which hint applies depends on how VITE_API_BASE_URL is configured for this run.
    expect(error.message).toMatch(/FRONTEND_URL|dev proxy|HTTPS/)
  })
})

describe('removeSkill', () => {
  it('handles the 204 empty body without calling response.json()', async () => {
    const response = new Response(null, { status: 204 })
    const jsonSpy = vi.spyOn(response, 'json')
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response))

    await expect(removeSkill('skill-java')).resolves.toBeNull()
    expect(jsonSpy).not.toHaveBeenCalled()
  })
})
