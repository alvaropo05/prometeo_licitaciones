import { useQuery } from '@tanstack/react-query'
import { fetchLogs } from '../api/client'

export function useLogs(nivel?: string) {
  return useQuery({
    queryKey: ['logs', nivel],
    queryFn: () => fetchLogs(nivel),
    refetchInterval: 10_000,
  })
}
