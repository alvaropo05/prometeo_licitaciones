import { useCallback, useState } from 'react'
import FiltrosBar from '../components/licitaciones/FiltrosBar'
import LicitacionesTable from '../components/licitaciones/LicitacionesTable'
import Spinner from '../components/ui/Spinner'
import ErrorMessage from '../components/ui/ErrorMessage'
import { useLicitaciones, useMeta } from '../hooks/useLicitaciones'
import { PAGE_SIZE } from '../api/client'
import type { FiltrosState } from '../types'

/** Estado de filtros inicial cuando se entra a la página por primera vez. */
const DEFAULT_FILTROS: FiltrosState = {
  q: '',
  area: '',
  contrato: '',
  solo_activas: false,
  page: 1,
  sort_by: 'f_publi',
  order: 'desc',
}

/**
 * @component
 * Página principal del listado de licitaciones públicas.
 *
 * Gestiona el estado de filtros (`filtros`) localmente y lo pasa hacia abajo:
 * - `FiltrosBar` lee y modifica los filtros.
 * - `LicitacionesTable` muestra los resultados y controla la paginación.
 *
 * El cambio de cualquier filtro resetea siempre a la página 1 para evitar
 * que el usuario se quede en una página que ya no existe con los nuevos filtros.
 * La paginación se maneja por separado (sin reset) mediante `onPageChange`.
 */
export default function LicitacionesPage() {
  const [filtros, setFiltros] = useState<FiltrosState>(DEFAULT_FILTROS)
  const { data, isLoading, isError } = useLicitaciones(filtros)
  const { data: meta } = useMeta()

  const handleFiltrosChange = useCallback((next: FiltrosState) => {
    setFiltros({ ...next, page: 1 })
  }, [])

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold text-gray-900">Licitaciones publicas</h1>

      <FiltrosBar
        filtros={filtros}
        onChange={handleFiltrosChange}
        areas={meta?.areas ?? []}
        contratos={meta?.contratos ?? []}
      />

      {isLoading && <Spinner />}
      {isError && <ErrorMessage message="Error al cargar las licitaciones. Asegúrate de que el servidor API está corriendo." />}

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
          />
        </>
      )}
    </div>
  )
}
