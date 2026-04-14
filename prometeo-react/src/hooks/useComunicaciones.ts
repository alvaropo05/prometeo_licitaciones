import { useQuery } from '@tanstack/react-query'
import { fetchComunicaciones } from '../api/client'

export function useComunicaciones(codigo: string) {
  return useQuery({
    queryKey: ['comunicaciones', codigo],
    queryFn: () => fetchComunicaciones(codigo),
    enabled: !!codigo,
    staleTime: 60_000,
  })
}
