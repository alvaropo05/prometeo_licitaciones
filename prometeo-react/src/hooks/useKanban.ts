import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { fetchKanban, patchEstado } from '../api/client'
import type { KanbanData, Licitacion } from '../types'

const ESTADOS_ORDEN: (keyof KanbanData)[] = [
  'recibida', 'en_analisis', 'en_preparacion', 'presentada', 'cancelada',
]

export function useKanban() {
  const queryClient = useQueryClient()
  const [error, setError] = useState<string | null>(null)

  const query = useQuery({
    queryKey: ['kanban'],
    queryFn: fetchKanban,
    staleTime: 30_000,
  })

  async function moverEstado(codigo: string, nuevoEstado: string) {
    setError(null)

    // Actualización optimista: mueve la tarjeta localmente sin esperar al servidor
    queryClient.setQueryData<KanbanData>(['kanban'], (prev) => {
      if (!prev) return prev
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
    })

    try {
      await patchEstado(codigo, nuevoEstado)
    } catch {
      setError('Error al mover la licitación. Por favor, recarga la página.')
      queryClient.invalidateQueries({ queryKey: ['kanban'] })
    }
  }

  return {
    grupos: query.data,
    isLoading: query.isLoading,
    isError: query.isError,
    error,
    moverEstado,
  }
}
