/**
 * Every query key in one place. After any skill or target-role mutation the ['profile'] and
 * ['skill-gap'] queries must be invalidated - the gap is derived server-side and goes stale
 * otherwise. invalidateAfterMutation() is the single helper that does it.
 */
export const queryKeys = {
  profile: ['profile'],
  skillGap: ['skill-gap'],
  skills: ['skills'],
  skill: (id) => ['skill', id],
  skillTechnologies: (id) => ['skill', id, 'technologies'],
  skillResources: (id) => ['skill', id, 'resources'],
  learningPath: (from, to) => ['learning-path', from, to],
  roles: ['roles'],
  role: (id) => ['role', id],
  myGraph: ['graph', 'me'],
  roleSkillTree: (id) => ['graph', 'role', id],
  health: ['health'],
}

/**
 * @param {import('@tanstack/react-query').QueryClient} queryClient
 * @returns {Promise<void>}
 */
export const invalidateAfterMutation = async (queryClient) => {
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: queryKeys.profile }),
    queryClient.invalidateQueries({ queryKey: queryKeys.skillGap }),
    queryClient.invalidateQueries({ queryKey: queryKeys.myGraph }),
  ])
}
