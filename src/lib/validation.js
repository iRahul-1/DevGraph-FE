/**
 * Client-side validation mirroring the backend's rules, so the common mistakes are caught
 * before a round trip. The server still validates; a 400 VALIDATION_FAILED carries a
 * `details` map that overrides whatever these produce.
 */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** @param {string} name */
export const validateName = (name) => {
  const value = name.trim()
  if (!value) return 'Name is required.'
  if (value.length < 2) return 'Name must be at least 2 characters.'
  if (value.length > 100) return 'Name must be at most 100 characters.'
  return null
}

/** @param {string} email */
export const validateEmail = (email) => {
  const value = email.trim()
  if (!value) return 'Email is required.'
  if (!EMAIL_RE.test(value)) return 'Email must be a valid address.'
  return null
}

/** @param {string} password */
export const validatePassword = (password) => {
  if (!password) return 'Password is required.'
  if (password.length < 8) return 'Password must be at least 8 characters.'
  if (password.length > 128) return 'Password must be at most 128 characters.'
  return null
}

/**
 * @param {{ name: string, email: string, password: string }} values
 * @returns {Record<string,string>} empty when valid
 */
export const validateRegister = ({ name, email, password }) => {
  /** @type {Record<string,string>} */
  const errors = {}
  const nameError = validateName(name)
  const emailError = validateEmail(email)
  const passwordError = validatePassword(password)
  if (nameError) errors.name = nameError
  if (emailError) errors.email = emailError
  if (passwordError) errors.password = passwordError
  return errors
}

/**
 * @param {{ email: string, password: string }} values
 * @returns {Record<string,string>}
 */
export const validateLogin = ({ email, password }) => {
  /** @type {Record<string,string>} */
  const errors = {}
  const emailError = validateEmail(email)
  if (emailError) errors.email = emailError
  if (!password) errors.password = 'Password is required.'
  return errors
}

export const AI_QUESTION_MAX = 1000
