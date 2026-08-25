/**
 * Visual encoding for the graph. Kept out of the component module so the legend constants
 * can be imported anywhere without breaking Fast Refresh.
 */

/** node.type is one of User | JobRole | Skill | Technology. Colour is the primary encoding. */
export const NODE_TYPES = [
  { type: 'User', color: '#a855f7', label: 'You' },
  { type: 'JobRole', color: '#3369ff', label: 'Job role' },
  { type: 'Skill', color: '#22c55e', label: 'Skill' },
  { type: 'Technology', color: '#f59e0b', label: 'Technology' },
]

/**
 * relationship.type is one of HAS_SKILL | TARGETS | REQUIRES | PREREQUISITE_OF | USES.
 * Direction is semantic: HAS_SKILL and TARGETS point away from the user, PREREQUISITE_OF
 * points in learning order - so every edge is drawn with an arrow.
 */
export const EDGE_TYPES = [
  { type: 'HAS_SKILL', color: '#22c55e', dash: null, label: 'has skill' },
  { type: 'TARGETS', color: '#a855f7', dash: null, label: 'targets' },
  { type: 'REQUIRES', color: '#3369ff', dash: [6, 4], label: 'requires' },
  { type: 'PREREQUISITE_OF', color: '#f97316', dash: null, label: 'prerequisite of' },
  { type: 'USES', color: '#64748b', dash: [2, 3], label: 'uses' },
]

export const NODE_COLORS = Object.fromEntries(NODE_TYPES.map((n) => [n.type, n.color]))
export const EDGE_STYLES = Object.fromEntries(EDGE_TYPES.map((e) => [e.type, e]))
export const NODE_RADIUS = { User: 9, JobRole: 8, Skill: 6, Technology: 5 }
