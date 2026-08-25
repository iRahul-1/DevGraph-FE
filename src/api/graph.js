import { api } from './client.js'
import { normaliseGraph } from './shapes.js'

/**
 * GET /api/graph/me - the caller's neighbourhood.
 * Guaranteed by the backend: exactly one User node (the caller), unique node ids,
 * de-duplicated edges, no dangling edges, and a bounded payload (depth 4, 100 paths).
 * @returns {Promise<import('./shapes.js').GraphData>}
 */
export const fetchMyGraph = async () => normaliseGraph(await api.get('/api/graph/me'))

/**
 * GET /api/graph/roles/{roleId}/skill-tree - same shape, rooted at the role.
 * @param {string} roleId
 * @returns {Promise<import('./shapes.js').GraphData>}
 */
export const fetchRoleSkillTree = async (roleId) =>
  normaliseGraph(await api.get('/api/graph/roles/' + encodeURIComponent(roleId) + '/skill-tree'))
