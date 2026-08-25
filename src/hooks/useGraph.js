import { useQuery } from '@tanstack/react-query'
import { fetchMyGraph, fetchRoleSkillTree } from '../api/graph.js'
import { queryKeys } from '../lib/queryKeys.js'

export const useMyGraph = () => useQuery({ queryKey: queryKeys.myGraph, queryFn: fetchMyGraph })

/** @param {string|undefined} roleId */
export const useRoleSkillTree = (roleId) =>
  useQuery({
    queryKey: queryKeys.roleSkillTree(roleId),
    queryFn: () => fetchRoleSkillTree(roleId),
    enabled: Boolean(roleId),
  })
