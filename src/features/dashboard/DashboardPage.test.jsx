import { describe, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import { DashboardPage } from './DashboardPage.jsx'
import { renderWithProviders, stubFetch } from '../../test/utils.jsx'

const PROFILE = {
  id: 'user-1',
  name: 'Rahul Kewat',
  email: 'fe@example.com',
  targetRole: {
    id: 'role-java-backend',
    name: 'Java Backend Developer',
    description: 'Backend developer specializing in Java and Spring.',
  },
  skills: [
    { id: 'skill-java', name: 'Java', category: 'Language', description: 'JVM language.' },
    { id: 'skill-sql', name: 'SQL', category: 'Data', description: 'Query language.' },
  ],
}

// Exactly the order the backend returns: prerequisites first, NOT alphabetical.
const MISSING = [
  'Git',
  'PostgreSQL',
  'Spring Boot',
  'REST APIs',
  'Microservices',
  'Docker',
  'Kafka',
]

const SKILLS = [
  { id: 'skill-java', name: 'Java', category: 'Language', description: 'JVM language.' },
  { id: 'skill-sql', name: 'SQL', category: 'Data', description: 'Query language.' },
  { id: 'skill-git', name: 'Git', category: 'Tooling', description: 'Version control.' },
  { id: 'skill-postgresql', name: 'PostgreSQL', category: 'Database', description: 'RDBMS.' },
  { id: 'skill-spring-boot', name: 'Spring Boot', category: 'Framework', description: 'Spring.' },
  { id: 'skill-rest-apis', name: 'REST APIs', category: 'Architecture', description: 'HTTP.' },
  {
    id: 'skill-microservices',
    name: 'Microservices',
    category: 'Architecture',
    description: 'Services.',
  },
  { id: 'skill-docker', name: 'Docker', category: 'DevOps', description: 'Containers.' },
  // Kafka is deliberately absent from the catalogue: an unresolvable name must still render.
]

const routes = (overrides = {}) => ({
  'GET /api/users/me': { body: PROFILE },
  'GET /api/users/me/skill-gap': {
    body: {
      targetRole: 'Java Backend Developer',
      currentSkills: ['Java', 'SQL'],
      missingSkills: MISSING,
    },
  },
  'GET /api/skills': { body: SKILLS },
  ...overrides,
})

describe('DashboardPage', () => {
  it('renders missingSkills in the backend order and never alphabetises it', async () => {
    vi.stubGlobal('fetch', vi.fn(stubFetch(routes())))
    renderWithProviders(<DashboardPage />, { route: '/dashboard' })

    // The stepper is an ordered list; reading its items back must give the payload order.
    const stepper = await screen.findByRole('list', { name: 'Your next steps' })
    const rendered = [...stepper.querySelectorAll('li')].map((item) =>
      item.querySelector('a, span.font-medium').textContent.trim(),
    )
    expect(rendered).toEqual(MISSING)
    // Guard against a well-meaning sort creeping in later.
    expect(rendered).not.toEqual([...MISSING].sort())
  })

  it('links resolvable gap names to their skill page and leaves unresolvable ones plain', async () => {
    vi.stubGlobal('fetch', vi.fn(stubFetch(routes())))
    renderWithProviders(<DashboardPage />, { route: '/dashboard' })

    const springBoot = await screen.findByRole('link', { name: 'Spring Boot' })
    expect(springBoot).toHaveAttribute('href', '/skills/skill-spring-boot')

    // Kafka is not in the catalogue, so it must degrade to plain text, not a broken link.
    const kafka = await screen.findByText('Kafka')
    expect(kafka.tagName).not.toBe('A')
    expect(screen.queryByRole('link', { name: 'Kafka' })).toBeNull()
  })

  it('shows the empty state when targetRole is null', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        stubFetch(
          routes({
            'GET /api/users/me': { body: { ...PROFILE, targetRole: null, skills: [] } },
            'GET /api/users/me/skill-gap': {
              body: { targetRole: null, currentSkills: [], missingSkills: [] },
            },
          }),
        ),
      ),
    )
    renderWithProviders(<DashboardPage />, { route: '/dashboard' })

    expect(await screen.findByText('No target role yet')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /choose a target role/i })).toHaveAttribute(
      'href',
      '/onboarding',
    )
  })
})
