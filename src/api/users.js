import { api } from './client.js'
import { normaliseProfile, normaliseRole, normaliseSkill, normaliseSkillGap } from './shapes.js'

/**
 * GET /api/users/me
 * @returns {Promise<import('./shapes.js').UserProfile>}
 */
export const fetchProfile = async () => normaliseProfile(await api.get('/api/users/me'))

/**
 * POST /api/users/me/skills/{skillId} - idempotent, so optimistic updates are safe and
 * adding an already-held skill is not an error.
 * @param {string} skillId
 * @returns {Promise<import('./shapes.js').Skill>}
 */
export const addSkill = async (skillId) =>
  normaliseSkill(await api.post('/api/users/me/skills/' + encodeURIComponent(skillId)))

/**
 * DELETE /api/users/me/skills/{skillId} - 204 with an EMPTY body.
 * @param {string} skillId
 * @returns {Promise<null>}
 */
export const removeSkill = async (skillId) => {
  await api.del('/api/users/me/skills/' + encodeURIComponent(skillId))
  return null
}

/**
 * PUT /api/users/me/target-role/{roleId} - replaces any previous target.
 * @param {string} roleId
 * @returns {Promise<import('./shapes.js').JobRole>}
 */
export const setTargetRole = async (roleId) =>
  normaliseRole(await api.put('/api/users/me/target-role/' + encodeURIComponent(roleId)))

/**
 * GET /api/users/me/skill-gap
 * missingSkills arrives topologically sorted (prerequisites first) and holds NAMES, not ids.
 * The normaliser preserves that order; never alphabetise it.
 * @returns {Promise<import('./shapes.js').SkillGap>}
 */
export const fetchSkillGap = async () => normaliseSkillGap(await api.get('/api/users/me/skill-gap'))
