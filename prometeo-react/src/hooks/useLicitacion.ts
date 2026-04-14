import { useQuery } from '@tanstack/react-query'
import { fetchLicitacion } from '../api/client'

export function useLicitacion(codigo: string) {
  return useQuery({
    queryKey: ['licitacion', codigo],
    queryFn: () => fetchLicitacion(codigo),
    enabled: !!codigo,
    staleTime: 60_000,
  })
}
