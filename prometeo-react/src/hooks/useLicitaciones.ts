import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { fetchLicitaciones, fetchMeta } from '../api/client'
import type { FiltrosState } from '../types'

export function useLicitaciones(filtros: FiltrosState) {
  return useQuery({
    queryKey: ['licitaciones', filtros],
    queryFn: () => fetchLicitaciones(filtros),
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  })
}

export function useMeta() {
  return useQuery({
    queryKey: ['meta'],
    queryFn: fetchMeta,
    staleTime: 5 * 60_000,
  })
}
