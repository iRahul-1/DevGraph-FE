import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  fetchLearningPath,
  fetchSkill,
  fetchSkillResources,
  fetchSkillTechnologies,
  fetchSkills,
} from '../api/skills.js'
import { queryKeys } from '../lib/queryKeys.js'
import { buildSkillIndex, groupByCategory } from '../lib/skillIndex.js'

/**
 * The full catalogue. Cached with an infinite staleTime - it is seed data that does not
 * change during a session, and it backs every name -> id resolution in the app.
 */
export const useSkills = () =>
  useQuery({
    queryKey: queryKeys.skills,
    queryFn: fetchSkills,
    staleTime: Infinity,
    gcTime: Infinity,
  })

/**
 * The name -> Skill map required by gotcha #1. Always returns a Map, empty while loading,
 * so callers never branch on undefined.
 */
export const useSkillIndex = () => {
  const { data, isPending, isError } = useSkills()
  const index = useMemo(() => buildSkillIndex(data), [data])
  return { index, skills: data ?? [], isPending, isError }
}

export const useSkillsByCategory = () => {
  const { data, ...rest } = useSkills()
  const categories = useMemo(() => groupByCategory(data), [data])
  return { categories, skills: data ?? [], ...rest }
}

/** @param {string|undefined} skillId */
export const useSkill = (skillId) =>
  useQuery({
    queryKey: queryKeys.skill(skillId),
    queryFn: () => fetchSkill(skillId),
    enabled: Boolean(skillId),
  })

/** @param {string|undefined} skillId */
export const useSkillTechnologies = (skillId) =>
  useQuery({
    queryKey: queryKeys.skillTechnologies(skillId),
    queryFn: () => fetchSkillTechnologies(skillId),
    enabled: Boolean(skillId),
  })

/** @param {string|undefined} skillId */
export const useSkillResources = (skillId) =>
  useQuery({
    queryKey: queryKeys.skillResources(skillId),
    queryFn: () => fetchSkillResources(skillId),
    enabled: Boolean(skillId),
  })

/**
 * Runs only when both ids are set and they differ - the backend answers a self-path with a
 * 400, so there is no point asking.
 * @param {string} from @param {string} to
 */
export const useLearningPath = (from, to) =>
  useQuery({
    queryKey: queryKeys.learningPath(from, to),
    queryFn: () => fetchLearningPath(from, to),
    enabled: Boolean(from && to && from !== to),
  })
