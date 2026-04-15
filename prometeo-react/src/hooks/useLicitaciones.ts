import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { fetchLicitaciones, fetchMeta } from '../api/client'
import type { FiltrosState } from '../types'

/**
 * Hook para obtener la lista paginada de licitaciones según los filtros activos.
 *
 * - `queryKey: ['licitaciones', filtros]` → React Query relanza la petición
 *   automáticamente cada vez que cambia cualquier campo de `filtros`.
 * - `keepPreviousData` → mientras se carga la nueva página, se mantienen
 *   visibles los datos de la página anterior (evita el flash de pantalla vacía).
 * - `staleTime: 60_000` → los datos se consideran frescos durante 60 s;
 *   si el usuario vuelve a la misma vista antes de ese tiempo, no se repide la petición.
 *
 * @param filtros - Estado de filtros actual (búsqueda, área, tipo, página…).
 * @returns Objeto de React Query con `data`, `isLoading` e `isError`.
 */
export function useLicitaciones(filtros: FiltrosState) {
  return useQuery({
    queryKey: ['licitaciones', filtros],
    queryFn: () => fetchLicitaciones(filtros),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  })
}

/**
 * Hook para obtener los valores únicos de áreas y tipos de contrato.
 *
 * Se usa para poblar los `<select>` del componente `FiltrosBar`.
 * `staleTime` de 5 minutos porque estas listas cambian muy raramente.
 *
 * @returns Objeto de React Query con `data: { areas, contratos }`.
 */
export function useMeta() {
  return useQuery({
    queryKey: ['meta'],
    queryFn: fetchMeta,
    staleTime: 5 * 60_000,
  })
}
