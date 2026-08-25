import { api } from './client.js'
import { normaliseAdvice } from './shapes.js'

/**
 * POST /api/ai/advice - send ONLY the question; the backend derives the user from the JWT.
 * Expect 2-10 seconds. answer is Markdown. recommendedSkills holds names (max 5) and is
 * learning-ordered. A 503 AI_UNAVAILABLE affects only this panel.
 * @param {string} question max 1000 chars
 * @returns {Promise<import('./shapes.js').AiAdvice>}
 */
export const askAdvice = async (question) =>
  normaliseAdvice(await api.post('/api/ai/advice', { question }))
