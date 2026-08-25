/**
 * JSDoc typedefs for every DTO in FRONTEND_INTEGRATION.md, plus the normalisers that
 * guarantee those shapes before data reaches a component.
 *
 * There is no compiler here, so the normalisers are the contract enforcement: they default
 * every array to `[]` and every nullable object to `null`. A component can then render
 * `profile.skills.map(...)` without guarding each access.
 */

/**
 * @typedef {object} Skill
 * @property {string} id
 * @property {string} name
 * @property {string} category
 * @property {string} description
 */

/**
 * @typedef {object} JobRole
 * @property {string} id
 * @property {string} name
 * @property {string} description
 */

/**
 * @typedef {object} Technology
 * @property {string} id
 * @property {string} name
 * @property {string} description
 */

/**
 * `type` is one of DOCUMENTATION | GUIDE | TUTORIAL | ARTICLE | BOOK.
 * @typedef {object} LearningResource
 * @property {string} id
 * @property {string} title
 * @property {string} url
 * @property {string} type
 */

/**
 * @typedef {object} AuthUser
 * @property {string} id
 * @property {string} name
 * @property {string} email
 */

/**
 * `POST /api/auth/login`
 * @typedef {object} LoginResponse
 * @property {string} token
 * @property {AuthUser} user
 */

/**
 * `GET /api/users/me` — `targetRole` is null until the user picks one.
 * @typedef {object} UserProfile
 * @property {string} id
 * @property {string} name
 * @property {string} email
 * @property {JobRole|null} targetRole
 * @property {Skill[]} skills
 */

/**
 * `GET /api/users/me/skill-gap` — arrays hold skill NAMES, not ids.
 * `missingSkills` is topologically sorted server-side: prerequisites first. Never re-sort it.
 * @typedef {object} SkillGap
 * @property {string|null} targetRole
 * @property {string[]} currentSkills
 * @property {string[]} missingSkills
 */

/**
 * `GET /api/roles/{roleId}`
 * @typedef {object} RoleDetail
 * @property {string} id
 * @property {string} name
 * @property {string} description
 * @property {Skill[]} requiredSkills
 * @property {string[]} hiringCompanies
 */

/**
 * `GET /api/skills/{skillId}` — one hop of graph context.
 * @typedef {object} SkillDetail
 * @property {string} id
 * @property {string} name
 * @property {string} category
 * @property {string} description
 * @property {Skill[]} prerequisites
 * @property {Skill[]} unlocks
 * @property {Technology[]} technologies
 * @property {LearningResource[]} resources
 */

/**
 * `GET /api/skills/learning-path` — `length` is the hop count (`steps.length - 1`).
 * `{ length: 0, steps: [] }` is a successful "not connected within 5 hops".
 * @typedef {object} LearningPath
 * @property {string} fromSkillId
 * @property {string} toSkillId
 * @property {number} length
 * @property {Skill[]} steps
 */

/**
 * `node.type` is one of User | JobRole | Skill | Technology.
 * @typedef {object} GraphNode
 * @property {string} id
 * @property {string} label
 * @property {string} type
 */

/**
 * `type` is one of HAS_SKILL | TARGETS | REQUIRES | PREREQUISITE_OF | USES.
 * @typedef {object} GraphRelationship
 * @property {string} source
 * @property {string} target
 * @property {string} type
 */

/**
 * @typedef {object} GraphData
 * @property {GraphNode[]} nodes
 * @property {GraphRelationship[]} relationships
 */

/**
 * `POST /api/ai/advice` — `answer` is Markdown; `recommendedSkills` holds names.
 * @typedef {object} AiAdvice
 * @property {string} answer
 * @property {string[]} recommendedSkills
 * @property {string[]} reasoning
 */

/**
 * `GET /api/health/db`
 * @typedef {object} HealthStatus
 * @property {string} status
 * @property {string} [graphDatabase]
 * @property {string} [aiAssistant]
 */

/** @param {unknown} value @returns {any[]} */
export const asArray = (value) => (Array.isArray(value) ? value : [])

/** @param {unknown} value @returns {string} */
export const asString = (value) => (typeof value === 'string' ? value : '')

/** @param {any} raw @returns {Skill} */
export const normaliseSkill = (raw) => ({
  id: asString(raw?.id),
  name: asString(raw?.name),
  category: asString(raw?.category),
  description: asString(raw?.description),
})

/** @param {any} raw @returns {JobRole} */
export const normaliseRole = (raw) => ({
  id: asString(raw?.id),
  name: asString(raw?.name),
  description: asString(raw?.description),
})

/** @param {any} raw @returns {Technology} */
export const normaliseTechnology = (raw) => ({
  id: asString(raw?.id),
  name: asString(raw?.name),
  description: asString(raw?.description),
})

/** @param {any} raw @returns {LearningResource} */
export const normaliseResource = (raw) => ({
  id: asString(raw?.id),
  title: asString(raw?.title),
  url: asString(raw?.url),
  type: asString(raw?.type) || 'ARTICLE',
})

/** @param {any} raw @returns {UserProfile} */
export const normaliseProfile = (raw) => ({
  id: asString(raw?.id),
  name: asString(raw?.name),
  email: asString(raw?.email),
  targetRole: raw?.targetRole ? normaliseRole(raw.targetRole) : null,
  skills: asArray(raw?.skills).map(normaliseSkill),
})

/**
 * Preserves `missingSkills` order exactly — it is the backend's topological sort.
 * @param {any} raw @returns {SkillGap}
 */
export const normaliseSkillGap = (raw) => ({
  targetRole: raw?.targetRole ?? null,
  currentSkills: asArray(raw?.currentSkills).map(asString),
  missingSkills: asArray(raw?.missingSkills).map(asString),
})

/** @param {any} raw @returns {RoleDetail} */
export const normaliseRoleDetail = (raw) => ({
  ...normaliseRole(raw),
  requiredSkills: asArray(raw?.requiredSkills).map(normaliseSkill),
  hiringCompanies: asArray(raw?.hiringCompanies).map(asString),
})

/** @param {any} raw @returns {SkillDetail} */
export const normaliseSkillDetail = (raw) => ({
  ...normaliseSkill(raw),
  prerequisites: asArray(raw?.prerequisites).map(normaliseSkill),
  unlocks: asArray(raw?.unlocks).map(normaliseSkill),
  technologies: asArray(raw?.technologies).map(normaliseTechnology),
  resources: asArray(raw?.resources).map(normaliseResource),
})

/** @param {any} raw @returns {LearningPath} */
export const normaliseLearningPath = (raw) => {
  const steps = asArray(raw?.steps).map(normaliseSkill)
  return {
    fromSkillId: asString(raw?.fromSkillId),
    toSkillId: asString(raw?.toSkillId),
    length: typeof raw?.length === 'number' ? raw.length : Math.max(0, steps.length - 1),
    steps,
  }
}

/** @param {any} raw @returns {GraphData} */
export const normaliseGraph = (raw) => ({
  nodes: asArray(raw?.nodes).map((n) => ({
    id: asString(n?.id),
    label: asString(n?.label),
    type: asString(n?.type) || 'Skill',
  })),
  relationships: asArray(raw?.relationships).map((r) => ({
    source: asString(r?.source),
    target: asString(r?.target),
    type: asString(r?.type),
  })),
})

/** @param {any} raw @returns {AiAdvice} */
export const normaliseAdvice = (raw) => ({
  answer: asString(raw?.answer),
  recommendedSkills: asArray(raw?.recommendedSkills).map(asString),
  reasoning: asArray(raw?.reasoning).map(asString),
})

/** @param {any} raw @returns {LoginResponse} */
export const normaliseLogin = (raw) => ({
  token: asString(raw?.token),
  user: {
    id: asString(raw?.user?.id),
    name: asString(raw?.user?.name),
    email: asString(raw?.user?.email),
  },
})
