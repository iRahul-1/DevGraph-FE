import { describe, expect, it } from 'vitest'
import {
  buildSkillIndex,
  filterSkills,
  groupByCategory,
  resolveSkillByName,
  resolveSkillId,
  resolveSkillNames,
} from './skillIndex.js'

const CATALOGUE = [
  { id: 'skill-java', name: 'Java', category: 'Language', description: 'JVM language.' },
  { id: 'skill-sql', name: 'SQL', category: 'Data', description: 'Query language.' },
  {
    id: 'skill-spring-boot',
    name: 'Spring Boot',
    category: 'Framework',
    description: 'Opinionated Spring.',
  },
  {
    id: 'skill-rest-apis',
    name: 'REST APIs',
    category: 'Architecture',
    description: 'HTTP services.',
  },
]

describe('buildSkillIndex', () => {
  it('indexes every skill by name', () => {
    const index = buildSkillIndex(CATALOGUE)
    expect(index.size).toBe(4)
  })

  it('returns an empty map while the catalogue is still loading', () => {
    expect(buildSkillIndex(undefined).size).toBe(0)
    expect(buildSkillIndex(null).size).toBe(0)
  })

  it('skips entries with no usable name instead of indexing an empty key', () => {
    const index = buildSkillIndex([...CATALOGUE, { id: 'skill-x' }, { id: 'skill-y', name: '  ' }])
    expect(index.size).toBe(4)
  })
})

describe('resolveSkillByName', () => {
  const index = buildSkillIndex(CATALOGUE)

  it('resolves the names that skill-gap returns', () => {
    expect(resolveSkillByName(index, 'Spring Boot').id).toBe('skill-spring-boot')
    expect(resolveSkillId(index, 'REST APIs')).toBe('skill-rest-apis')
  })

  it('is case and whitespace insensitive', () => {
    expect(resolveSkillId(index, 'spring boot')).toBe('skill-spring-boot')
    expect(resolveSkillId(index, '  JAVA  ')).toBe('skill-java')
  })

  it('returns null for an unknown name so the caller can fall back to a plain chip', () => {
    expect(resolveSkillByName(index, 'COBOL')).toBeNull()
    expect(resolveSkillId(index, 'COBOL')).toBeNull()
  })

  it('never throws on a missing index or a non-string name', () => {
    expect(resolveSkillByName(undefined, 'Java')).toBeNull()
    expect(resolveSkillByName(index, undefined)).toBeNull()
    expect(resolveSkillByName(index, 42)).toBeNull()
  })
})

describe('resolveSkillNames', () => {
  const index = buildSkillIndex(CATALOGUE)

  it('preserves input order - the backend learning order must survive resolution', () => {
    const ordered = ['Spring Boot', 'REST APIs', 'Java']
    const resolved = resolveSkillNames(index, ordered)
    expect(resolved.map((entry) => entry.name)).toEqual(ordered)
    expect(resolved.map((entry) => entry.id)).toEqual([
      'skill-spring-boot',
      'skill-rest-apis',
      'skill-java',
    ])
  })

  it('marks unresolvable names with a null id and keeps them in place', () => {
    const resolved = resolveSkillNames(index, ['Java', 'COBOL', 'SQL'])
    expect(resolved.map((entry) => entry.id)).toEqual(['skill-java', null, 'skill-sql'])
    expect(resolved).toHaveLength(3)
  })

  it('returns an empty array for a missing list', () => {
    expect(resolveSkillNames(index, undefined)).toEqual([])
  })
})

describe('groupByCategory', () => {
  it('groups in first-seen order, matching the backend category-then-name sort', () => {
    const groups = groupByCategory(CATALOGUE)
    expect(groups.map((group) => group.category)).toEqual([
      'Language',
      'Data',
      'Framework',
      'Architecture',
    ])
    expect(groups[0].skills).toHaveLength(1)
  })

  it('buckets a category-less skill under Other', () => {
    const groups = groupByCategory([{ id: 'skill-x', name: 'X' }])
    expect(groups[0].category).toBe('Other')
  })

  it('handles an absent catalogue', () => {
    expect(groupByCategory(undefined)).toEqual([])
  })
})

describe('filterSkills', () => {
  it('matches on name, category and description', () => {
    expect(filterSkills(CATALOGUE, 'spring').map((s) => s.id)).toEqual(['skill-spring-boot'])
    expect(filterSkills(CATALOGUE, 'Data').map((s) => s.id)).toEqual(['skill-sql'])
    expect(filterSkills(CATALOGUE, 'JVM').map((s) => s.id)).toEqual(['skill-java'])
  })

  it('returns everything for an empty term', () => {
    expect(filterSkills(CATALOGUE, '   ')).toHaveLength(4)
  })
})
