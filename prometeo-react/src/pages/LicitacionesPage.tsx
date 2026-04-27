import { useCallback, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import FiltrosBar from '../components/licitaciones/FiltrosBar'
import LicitacionesTable from '../components/licitaciones/LicitacionesTable'
import Spinner from '../components/ui/Spinner'
import ErrorMessage from '../components/ui/ErrorMessage'
import { useLicitaciones, useMeta } from '../hooks/useLicitaciones'
import { PAGE_SIZE, patchEstado } from '../api/client'
import type { FiltrosState } from '../types'

const TITULOS: Record<string, string> = {
  recibida:       'Recibidas',
  en_analisis:    'En análisis',
  en_preparacion: 'En preparación',
  cancelada:      'Canceladas',
}

interface Props {
  estado?: string
}

export default function LicitacionesPage({ estado }: Props) {
  const queryClient = useQueryClient()

  const DEFAULT_FILTROS: FiltrosState = {
    q: '',
    area: '',
    contrato: '',
    solo_activas: false,
    page: 1,
    sort_by: 'f_publi',
    order: 'desc',
    estado,
  }
  const [filtros, setFiltros] = useState<FiltrosState>(DEFAULT_FILTROS)
  const { data, isLoading, isError } = useLicitaciones(filtros)
  const { data: meta } = useMeta()

  const mutation = useMutation({
    mutationFn: ({ codigo, nuevoEstado }: { codigo: string; nuevoEstado: string }) =>
      patchEstado(codigo, nuevoEstado),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['licitaciones'] })
    },
  })

  const handleFiltrosChange = useCallback((next: FiltrosState) => {
    setFiltros({ ...next, page: 1, estado })
  }, [estado])

  const handleMoverEstado = useCallback((codigo: string, nuevoEstado: string) => {
    mutation.mutate({ codigo, nuevoEstado })
  }, [mutation])

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold text-gray-900">
        {estado ? (TITULOS[estado] ?? estado) : 'Licitaciones públicas'}
      </h1>

      <FiltrosBar
        filtros={filtros}
        onChange={handleFiltrosChange}
        areas={meta?.areas ?? []}
        contratos={meta?.contratos ?? []}
      />

      {isLoading && <Spinner />}
      {isError && <ErrorMessage message="Error al cargar las licitaciones. Asegúrate de que el servidor API está corriendo." />}
      {mutation.isError && (
        <p className="my-2 text-sm text-red-600">Error al cambiar el estado. Inténtalo de nuevo.</p>
      )}

      {data && (
        <>
          <p className="my-3 text-sm text-gray-500">
            {data.total} licitaciones encontradas
          </p>
          <LicitacionesTable
            items={data.items}
            total={data.total}
            page={filtros.page}
            pageSize={PAGE_SIZE}
            onPageChange={(p) => setFiltros((prev) => ({ ...prev, page: p }))}
            sortBy={filtros.sort_by}
            sortOrder={filtros.order}
            onSortChange={(col, dir) =>
              setFiltros((prev) => ({ ...prev, sort_by: col, order: dir, page: 1 }))
            }
            onMoverEstado={estado ? handleMoverEstado : undefined}
            pageEstado={estado}
          />
        </>
      )}
    </div>
  )
}
