/**
 * The backend has one error envelope for everything:
 * { error, message, details?, timestamp }. `details` is present only for validation
 * failures. `message` is always safe to display.
 */

export class ApiError extends Error {
  /**
   * @param {{ error?: string, message?: string, details?: Record<string,string>, status: number }} init
   */
  constructor({ error, message, details, status }) {
    super(message || 'Something went wrong.')
    this.name = 'ApiError'
    this.error = error || 'UNKNOWN'
    this.details = details || null
    this.status = status
  }

  /** A 401 from any protected route means: clear the token and go to /login. No refresh exists. */
  get isUnauthorized() {
    return this.status === 401
  }

  get isNotFound() {
    return this.status === 404
  }

  get isConflict() {
    return this.status === 409
  }

  get isValidation() {
    return this.status === 400 && this.error === 'VALIDATION_FAILED'
  }

  get isAiUnavailable() {
    return this.status === 503 && this.error === 'AI_UNAVAILABLE'
  }
}

/** Network failure, DNS failure, or a CORS rejection - the browser hides which. */
export class NetworkError extends ApiError {
  constructor(message) {
    super({ error: 'NETWORK_ERROR', message, status: 0 })
    this.name = 'NetworkError'
  }
}

/**
 * Maps an error onto per-field form errors. Only VALIDATION_FAILED carries details;
 * a 409 on register is mapped onto the email field by the caller's extra map.
 * @param {unknown} err
 * @param {Record<string,string>} [extra] additional error-code overrides
 * @returns {Record<string,string>}
 */
export const toFieldErrors = (err, extra = {}) => {
  if (!(err instanceof ApiError)) return {}
  if (err.details) return err.details
  const override = extra[err.error]
  return override || {}
}

/** @param {unknown} err @returns {string} */
export const toMessage = (err) => {
  if (err instanceof ApiError) return err.message
  if (err instanceof Error && err.message) return err.message
  return 'Something went wrong.'
}
