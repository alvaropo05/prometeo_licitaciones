import { useQuery } from '@tanstack/react-query'
import { fetchLogs } from '../api/client'

/**
 * Hook para obtener las entradas de log del sistema.
 *
 * - `nivel` opcional permite filtrar por severidad (INFO, WARNING, ERROR).
 * - `refetchInterval: 10_000` → la tabla de logs se refresca automáticamente
 *   cada 10 s para mostrar la actividad reciente sin que el usuario recargue.
 *
 * @param nivel - Nivel de log a filtrar. Si es `undefined`, devuelve todos.
 * @returns Objeto de React Query con `data: LogEntry[]`, `isLoading` e `isError`.
 */
export function useLogs(nivel?: string) {
  return useQuery({
    queryKey: ['logs', nivel],
    queryFn: () => fetchLogs(nivel),
    refetchInterval: 10_000,
  })
}
