import { useQuery } from '@tanstack/react-query'
import { fetchDashboardStats } from '../api/client'

export function useDashboard() {
  return useQuery({
    queryKey: ['dashboard'],
    queryFn: fetchDashboardStats,
    staleTime: 60_000,
  })
}
