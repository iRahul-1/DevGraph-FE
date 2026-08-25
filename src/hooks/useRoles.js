import { useQuery } from '@tanstack/react-query'
import { fetchRole, fetchRoles } from '../api/roles.js'
import { queryKeys } from '../lib/queryKeys.js'

export const useRoles = () =>
  useQuery({ queryKey: queryKeys.roles, queryFn: fetchRoles, staleTime: 5 * 60 * 1000 })

/** @param {string|undefined} roleId */
export const useRole = (roleId) =>
  useQuery({
    queryKey: queryKeys.role(roleId),
    queryFn: () => fetchRole(roleId),
    enabled: Boolean(roleId),
  })
