import { describe, expect, it } from 'vitest'
import {
  normaliseGraph,
  normaliseLearningPath,
  normaliseProfile,
  normaliseRoleDetail,
  normaliseSkillDetail,
  normaliseSkillGap,
} from './shapes.js'

describe('normaliseProfile', () => {
  it('keeps a null targetRole null instead of throwing', () => {
    const profile = normaliseProfile({
      id: 'user-1',
      name: 'Ada',
      email: 'a@b.c',
      targetRole: null,
    })
    expect(profile.targetRole).toBeNull()
    expect(profile.skills).toEqual([])
    // The whole point: a component can map without guarding.
    expect(() => profile.skills.map((s) => s.id)).not.toThrow()
  })

  it('defaults a missing skills array to an empty array', () => {
    const profile = normaliseProfile({ id: 'user-1', name: 'Ada', email: 'a@b.c' })
    expect(profile.skills).toEqual([])
  })

  it('survives a completely absent payload', () => {
    const profile = normaliseProfile(undefined)
    expect(profile).toEqual({ id: '', name: '', email: '', targetRole: null, skills: [] })
  })

  it('passes a populated profile through intact', () => {
    const profile = normaliseProfile({
      id: 'user-1',
      name: 'Rahul Kewat',
      email: 'fe@example.com',
      targetRole: { id: 'role-java-backend', name: 'Java Backend Developer', description: 'd' },
      skills: [{ id: 'skill-java', name: 'Java', category: 'Language', description: 'd' }],
    })
    expect(profile.targetRole.id).toBe('role-java-backend')
    expect(profile.skills).toHaveLength(1)
    expect(profile.skills[0].name).toBe('Java')
  })
})

describe('normaliseSkillGap', () => {
  it('preserves missingSkills order exactly - it is the backend topological sort', () => {
    const raw = {
      targetRole: 'Java Backend Developer',
      currentSkills: ['Java', 'SQL'],
      missingSkills: [
        'Git',
        'PostgreSQL',
        'Spring Boot',
        'REST APIs',
        'Microservices',
        'Docker',
        'Kafka',
      ],
    }
    const gap = normaliseSkillGap(raw)
    expect(gap.missingSkills).toEqual(raw.missingSkills)
    // Explicitly NOT alphabetised: Spring Boot must still follow Git and PostgreSQL.
    expect(gap.missingSkills).not.toEqual([...raw.missingSkills].sort())
    expect(gap.missingSkills.indexOf('Spring Boot')).toBeLessThan(
      gap.missingSkills.indexOf('REST APIs'),
    )
  })

  it('handles the no-target-role state as data, not an error', () => {
    const gap = normaliseSkillGap({ targetRole: null, currentSkills: [], missingSkills: [] })
    expect(gap.targetRole).toBeNull()
    expect(gap.currentSkills).toEqual([])
    expect(gap.missingSkills).toEqual([])
  })

  it('defaults missing arrays', () => {
    const gap = normaliseSkillGap({})
    expect(gap.currentSkills).toEqual([])
    expect(gap.missingSkills).toEqual([])
  })
})

describe('normaliseSkillDetail', () => {
  it('defaults every relationship array', () => {
    const skill = normaliseSkillDetail({ id: 'skill-java', name: 'Java', category: 'Language' })
    expect(skill.prerequisites).toEqual([])
    expect(skill.unlocks).toEqual([])
    expect(skill.technologies).toEqual([])
    expect(skill.resources).toEqual([])
  })

  it('defaults an unknown resource type rather than dropping the resource', () => {
    const skill = normaliseSkillDetail({
      id: 'skill-x',
      resources: [{ id: 'res-1', title: 't', url: 'https://x.dev' }],
    })
    expect(skill.resources[0].type).toBe('ARTICLE')
  })
})

describe('normaliseRoleDetail', () => {
  it('defaults requiredSkills and hiringCompanies', () => {
    const role = normaliseRoleDetail({ id: 'role-devops', name: 'DevOps', description: 'd' })
    expect(role.requiredSkills).toEqual([])
    expect(role.hiringCompanies).toEqual([])
  })
})

describe('normaliseLearningPath', () => {
  it('treats an empty path as a valid result', () => {
    const path = normaliseLearningPath({
      fromSkillId: 'skill-react',
      toSkillId: 'skill-kafka',
      length: 0,
      steps: [],
    })
    expect(path.length).toBe(0)
    expect(path.steps).toEqual([])
  })

  it('preserves step order start to end', () => {
    const path = normaliseLearningPath({
      fromSkillId: 'skill-java',
      toSkillId: 'skill-microservices',
      length: 3,
      steps: [
        { id: 'skill-java', name: 'Java' },
        { id: 'skill-spring-boot', name: 'Spring Boot' },
        { id: 'skill-rest-apis', name: 'REST APIs' },
        { id: 'skill-microservices', name: 'Microservices' },
      ],
    })
    expect(path.steps.map((s) => s.id)).toEqual([
      'skill-java',
      'skill-spring-boot',
      'skill-rest-apis',
      'skill-microservices',
    ])
    expect(path.length).toBe(path.steps.length - 1)
  })

  it('derives the hop count when the backend omits it', () => {
    const path = normaliseLearningPath({ steps: [{ id: 'a' }, { id: 'b' }] })
    expect(path.length).toBe(1)
  })
})

describe('normaliseGraph', () => {
  it('defaults both collections', () => {
    expect(normaliseGraph(null)).toEqual({ nodes: [], relationships: [] })
  })

  it('keeps node types and edge directions', () => {
    const graph = normaliseGraph({
      nodes: [
        { id: 'user-1', label: 'Ada', type: 'User' },
        { id: 'skill-java', label: 'Java', type: 'Skill' },
      ],
      relationships: [{ source: 'user-1', target: 'skill-java', type: 'HAS_SKILL' }],
    })
    expect(graph.nodes[0].type).toBe('User')
    expect(graph.relationships[0]).toEqual({
      source: 'user-1',
      target: 'skill-java',
      type: 'HAS_SKILL',
    })
  })
})
