import { api } from './client.js'
import { asArray, normaliseRole, normaliseRoleDetail } from './shapes.js'

/**
 * GET /api/roles - already sorted by name.
 * @returns {Promise<import('./shapes.js').JobRole[]>}
 */
export const fetchRoles = async () => asArray(await api.get('/api/roles')).map(normaliseRole)

/**
 * GET /api/roles/{roleId}
 * requiredSkills is sorted by category then name - NOT learning order. Only
 * skill-gap.missingSkills is learning-ordered.
 * @param {string} roleId
 * @returns {Promise<import('./shapes.js').RoleDetail>}
 */
export const fetchRole = async (roleId) =>
  normaliseRoleDetail(await api.get('/api/roles/' + encodeURIComponent(roleId)))
