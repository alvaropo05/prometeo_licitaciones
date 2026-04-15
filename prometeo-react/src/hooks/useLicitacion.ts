import { useQuery } from '@tanstack/react-query'
import { fetchLicitacion } from '../api/client'

/**
 * Hook para obtener el detalle completo de una licitación por su código.
 *
 * - `enabled: !!codigo` → la petición no se lanza si `codigo` es una cadena
 *   vacía (caso en que `useParams` devuelve `undefined` antes de montar).
 * - `staleTime: 60_000` → los datos de detalle se cachean 60 s para que
 *   volver atrás y regresar al detalle no repida la petición.
 *
 * @param codigo - Código de la licitación extraído de la URL (`:codigo`).
 * @returns Objeto de React Query con `data: Licitacion`, `isLoading` e `isError`.
 */
export function useLicitacion(codigo: string) {
  return useQuery({
    queryKey: ['licitacion', codigo],
    queryFn: () => fetchLicitacion(codigo),
    enabled: !!codigo,
    staleTime: 60_000,
  })
}
