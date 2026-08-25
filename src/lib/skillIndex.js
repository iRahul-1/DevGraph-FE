/**
 * Skill name -> id resolution.
 *
 * skill-gap.currentSkills, skill-gap.missingSkills and ai.recommendedSkills are arrays of
 * skill NAMES (plain strings) with no id in the payload. To make any of them clickable the
 * name has to be resolved against GET /api/skills, which is fetched once and cached.
 *
 * Every function here tolerates an undefined catalogue (the query may still be loading) and
 * returns null rather than throwing, so callers can fall back to a non-clickable chip.
 */

/**
 * @param {import('../api/shapes.js').Skill[]} [skills]
 * @returns {Map<string, import('../api/shapes.js').Skill>} keyed by lower-cased, trimmed name
 */
export const buildSkillIndex = (skills) => {
  const index = new Map()
  if (!Array.isArray(skills)) return index
  for (const skill of skills) {
    const name = typeof skill?.name === 'string' ? skill.name.trim().toLowerCase() : ''
    if (!name || index.has(name)) continue
    index.set(name, skill)
  }
  return index
}

/**
 * @param {Map<string, import('../api/shapes.js').Skill>} index
 * @param {string} name
 * @returns {import('../api/shapes.js').Skill|null} null when the name does not resolve
 */
export const resolveSkillByName = (index, name) => {
  if (!(index instanceof Map) || typeof name !== 'string') return null
  return index.get(name.trim().toLowerCase()) ?? null
}

/**
 * @param {Map<string, import('../api/shapes.js').Skill>} index
 * @param {string} name
 * @returns {string|null}
 */
export const resolveSkillId = (index, name) => resolveSkillByName(index, name)?.id ?? null

/**
 * Turns a list of names into render-ready entries, preserving input order exactly - the
 * backend's topological sort of missingSkills carries the meaning.
 * @param {Map<string, import('../api/shapes.js').Skill>} index
 * @param {string[]} [names]
 * @returns {{ name: string, id: string|null, skill: import('../api/shapes.js').Skill|null }[]}
 */
export const resolveSkillNames = (index, names) => {
  if (!Array.isArray(names)) return []
  return names.map((name) => {
    const skill = resolveSkillByName(index, name)
    return { name, id: skill?.id ?? null, skill }
  })
}

/**
 * @param {import('../api/shapes.js').Skill[]} [skills]
 * @returns {{ category: string, skills: import('../api/shapes.js').Skill[] }[]}
 *   categories in first-seen order, which is the backend's category-then-name sort
 */
export const groupByCategory = (skills) => {
  /** @type {Map<string, import('../api/shapes.js').Skill[]>} */
  const groups = new Map()
  if (!Array.isArray(skills)) return []
  for (const skill of skills) {
    const category = skill?.category || 'Other'
    if (!groups.has(category)) groups.set(category, [])
    groups.get(category).push(skill)
  }
  return [...groups.entries()].map(([category, items]) => ({ category, skills: items }))
}

/**
 * @param {import('../api/shapes.js').Skill[]} [skills]
 * @param {string} term
 * @returns {import('../api/shapes.js').Skill[]}
 */
export const filterSkills = (skills, term) => {
  const list = Array.isArray(skills) ? skills : []
  const needle = term.trim().toLowerCase()
  if (!needle) return list
  return list.filter(
    (skill) =>
      skill.name.toLowerCase().includes(needle) ||
      skill.category.toLowerCase().includes(needle) ||
      skill.description.toLowerCase().includes(needle),
  )
}
