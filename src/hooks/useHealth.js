import { useQuery } from '@tanstack/react-query'
import { fetchHealth } from '../api/auth.js'
import { queryKeys } from '../lib/queryKeys.js'

/** Dev-only status badge. Never blocks the UI, so failures are swallowed into the result. */
export const useHealth = () =>
  useQuery({
    queryKey: queryKeys.health,
    queryFn: fetchHealth,
    retry: false,
    refetchInterval: 60_000,
    staleTime: 30_000,
  })
