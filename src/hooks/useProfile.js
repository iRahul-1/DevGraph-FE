import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { addSkill, fetchProfile, fetchSkillGap, removeSkill, setTargetRole } from '../api/users.js'
import { invalidateAfterMutation, queryKeys } from '../lib/queryKeys.js'

/** GET /api/users/me - targetRole is null until the user picks one. */
export const useProfile = () =>
  useQuery({ queryKey: queryKeys.profile, queryFn: fetchProfile, staleTime: 30_000 })

/**
 * GET /api/users/me/skill-gap. With no target role this is a 200 with a null targetRole and
 * two empty arrays, which is the default state of a brand-new account, not an error.
 */
export const useSkillGap = () =>
  useQuery({ queryKey: queryKeys.skillGap, queryFn: fetchSkillGap, staleTime: 30_000 })

/**
 * Optimistically appends the skill to the cached profile. The endpoint is idempotent, so
 * firing it without checking current state is safe. On error the snapshot is restored.
 */
export const useAddSkill = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (skill) => addSkill(typeof skill === 'string' ? skill : skill.id),
    onMutate: async (skill) => {
      if (typeof skill === 'string') return {}
      await queryClient.cancelQueries({ queryKey: queryKeys.profile })
      const previous = queryClient.getQueryData(queryKeys.profile)
      if (previous) {
        const already = previous.skills.some((s) => s.id === skill.id)
        if (!already) {
          queryClient.setQueryData(queryKeys.profile, {
            ...previous,
            skills: [...previous.skills, skill],
          })
        }
      }
      return { previous }
    },
    onError: (_err, _skill, context) => {
      if (context?.previous) queryClient.setQueryData(queryKeys.profile, context.previous)
    },
    onSettled: () => invalidateAfterMutation(queryClient),
  })
}

/** Optimistically drops the skill from the cached profile; rolled back on error. */
export const useRemoveSkill = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (skillId) => removeSkill(skillId),
    onMutate: async (skillId) => {
      await queryClient.cancelQueries({ queryKey: queryKeys.profile })
      const previous = queryClient.getQueryData(queryKeys.profile)
      if (previous) {
        queryClient.setQueryData(queryKeys.profile, {
          ...previous,
          skills: previous.skills.filter((s) => s.id !== skillId),
        })
      }
      return { previous }
    },
    onError: (_err, _skillId, context) => {
      if (context?.previous) queryClient.setQueryData(queryKeys.profile, context.previous)
    },
    onSettled: () => invalidateAfterMutation(queryClient),
  })
}

/**
 * PUT the target role, then invalidate profile + skill-gap: the gap is derived server-side
 * from this exact relationship, so it is stale the moment the role changes.
 */
export const useSetTargetRole = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (roleId) => setTargetRole(roleId),
    onSuccess: (role) => {
      const previous = queryClient.getQueryData(queryKeys.profile)
      if (previous) queryClient.setQueryData(queryKeys.profile, { ...previous, targetRole: role })
    },
    onSettled: () => invalidateAfterMutation(queryClient),
  })
}
