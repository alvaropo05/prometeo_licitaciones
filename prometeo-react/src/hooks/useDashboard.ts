import { useQuery } from '@tanstack/react-query'
import { fetchDashboardStats } from '../api/client'

/**
 * Hook para obtener las estadísticas agregadas del dashboard.
 *
 * `staleTime: 60_000` → los datos del dashboard se consideran frescos
 * durante 60 s; al navegar entre páginas no se recalculan innecesariamente.
 *
 * @returns Objeto de React Query con `data: DashboardStats`, `isLoading` e `isError`.
 */
export function useDashboard() {
  return useQuery({
    queryKey: ['dashboard'],
    queryFn: fetchDashboardStats,
    staleTime: 60_000,
  })
}
