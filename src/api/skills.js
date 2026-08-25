import { api } from './client.js'
import {
  asArray,
  normaliseLearningPath,
  normaliseResource,
  normaliseSkill,
  normaliseSkillDetail,
  normaliseTechnology,
} from './shapes.js'

/**
 * GET /api/skills - all skills, sorted by category then name.
 * Fetch once and cache: this is the name -> id lookup table and the category grouping.
 * @returns {Promise<import('./shapes.js').Skill[]>}
 */
export const fetchSkills = async () => asArray(await api.get('/api/skills')).map(normaliseSkill)

/**
 * GET /api/skills/{skillId} - one hop of graph context in a single call.
 * @param {string} skillId
 * @returns {Promise<import('./shapes.js').SkillDetail>}
 */
export const fetchSkill = async (skillId) =>
  normaliseSkillDetail(await api.get('/api/skills/' + encodeURIComponent(skillId)))

/**
 * GET /api/skills/{skillId}/technologies
 * @param {string} skillId
 * @returns {Promise<import('./shapes.js').Technology[]>}
 */
export const fetchSkillTechnologies = async (skillId) =>
  asArray(await api.get('/api/skills/' + encodeURIComponent(skillId) + '/technologies')).map(
    normaliseTechnology,
  )

/**
 * GET /api/skills/{skillId}/resources
 * @param {string} skillId
 * @returns {Promise<import('./shapes.js').LearningResource[]>}
 */
export const fetchSkillResources = async (skillId) =>
  asArray(await api.get('/api/skills/' + encodeURIComponent(skillId) + '/resources')).map(
    normaliseResource,
  )

/**
 * GET /api/skills/learning-path?from=&to=
 * A 200 with { length: 0, steps: [] } means "not connected within five hops" - a successful
 * empty result, not an error. A 404 means one of the ids does not exist; a 400 means the
 * same id was passed twice.
 * @param {string} from
 * @param {string} to
 * @returns {Promise<import('./shapes.js').LearningPath>}
 */
export const fetchLearningPath = async (from, to) =>
  normaliseLearningPath(await api.get('/api/skills/learning-path', { query: { from, to } }))
