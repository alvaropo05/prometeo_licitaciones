import { useQuery } from '@tanstack/react-query'
import { fetchComunicaciones } from '../api/client'

/**
 * Hook para obtener las comunicaciones asociadas a una licitación.
 *
 * - `enabled: !!codigo` → no lanza la petición hasta que `codigo` tenga valor.
 * - `staleTime: 60_000` → las comunicaciones se cachean 60 s.
 *
 * @param codigo - Código de la licitación.
 * @returns Objeto de React Query con `data: Comunicacion[]` (puede ser array vacío).
 */
export function useComunicaciones(codigo: string) {
  return useQuery({
    queryKey: ['comunicaciones', codigo],
    queryFn: () => fetchComunicaciones(codigo),
    enabled: !!codigo,
    staleTime: 60_000,
  })
}
