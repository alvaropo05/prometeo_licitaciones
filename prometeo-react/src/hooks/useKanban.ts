import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { fetchKanban, patchEstado } from '../api/client'
import type { KanbanData, Licitacion } from '../types'

const ESTADOS_ORDEN: (keyof KanbanData)[] = [
  'recibida', 'en_analisis', 'en_preparacion', 'presentada', 'cancelada',
]

function moverTarjeta(prev: KanbanData, codigo: string, nuevoEstado: string): KanbanData {
  let tarjeta: Licitacion | undefined
  const siguiente = { ...prev }

  for (const col of ESTADOS_ORDEN) {
    const idx = siguiente[col].findIndex((l) => l.codigo === codigo)
    if (idx !== -1) {
      tarjeta = { ...siguiente[col][idx], estado: nuevoEstado }
      siguiente[col] = siguiente[col].filter((l) => l.codigo !== codigo)
      break
    }
  }

  if (!tarjeta) return prev

  const destino = nuevoEstado as keyof KanbanData
  if (destino in siguiente) {
    siguiente[destino] = [tarjeta, ...siguiente[destino]]
  }
  return siguiente
}

export function useKanban() {
  const queryClient = useQueryClient()

  const query = useQuery({
    queryKey: ['kanban'],
    queryFn: fetchKanban,
    staleTime: 30_000,
  })

  const mutation = useMutation({
    mutationFn: ({ codigo, estado }: { codigo: string; estado: string }) =>
      patchEstado(codigo, estado),

    onMutate: async ({ codigo, estado: nuevoEstado }) => {
      await queryClient.cancelQueries({ queryKey: ['kanban'] })
      const snapshot = queryClient.getQueryData<KanbanData>(['kanban'])
      queryClient.setQueryData<KanbanData>(['kanban'], (prev) =>
        prev ? moverTarjeta(prev, codigo, nuevoEstado) : prev,
      )
      return { snapshot }
    },

    onError: (_err, _vars, context) => {
      if (context?.snapshot) {
        queryClient.setQueryData(['kanban'], context.snapshot)
      }
    },

    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['kanban'] })
    },
  })

  return {
    grupos: query.data,
    isLoading: query.isLoading,
    isError: query.isError,
    error: mutation.isError ? 'Error al mover la licitación. Por favor, recarga la página.' : null,
    moverEstado: (codigo: string, estado: string) => mutation.mutate({ codigo, estado }),
  }
}
