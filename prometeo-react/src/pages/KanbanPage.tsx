import { useCallback, useState } from 'react'
import { useKanban } from '../hooks/useKanban'
import { useMeta } from '../hooks/useLicitaciones'
import KanbanColumn from '../components/kanban/KanbanColumn'
import FiltrosComunes, { type FiltrosBase } from '../components/ui/FiltrosComunes'
import Spinner from '../components/ui/Spinner'
import ErrorMessage from '../components/ui/ErrorMessage'
import type { KanbanData, Licitacion } from '../types'

const COLUMNAS = [
  { key: 'recibida'       as const, titulo: 'Recibidas',      colorClase: 'bg-gray-500'   },
  { key: 'en_analisis'    as const, titulo: 'En análisis',    colorClase: 'bg-blue-600'   },
  { key: 'en_preparacion' as const, titulo: 'En preparación', colorClase: 'bg-orange-500' },
  { key: 'presentada'     as const, titulo: 'Presentada',     colorClase: 'bg-green-600'  },
  { key: 'cancelada'      as const, titulo: 'Canceladas',     colorClase: 'bg-red-600'    },
]

const DEFAULT_FILTROS: FiltrosBase = { q: '', area: '', contrato: '', solo_activas: false }

function aplicarFiltros(grupos: KanbanData, filtros: FiltrosBase): KanbanData {
  const q = filtros.q.toLowerCase()
  const today = new Date().toISOString().slice(0, 10)

  const keep = (lic: Licitacion) => {
    if (q && !lic.descrip?.toLowerCase().includes(q) &&
              !lic.organismo?.toLowerCase().includes(q) &&
              !lic.codigo.toLowerCase().includes(q)) return false
    if (filtros.area && lic.area !== filtros.area) return false
    if (filtros.contrato && lic.contrato !== filtros.contrato) return false
    if (filtros.solo_activas && (!lic.f_limite || lic.f_limite < today)) return false
    return true
  }

  return {
    recibida:       grupos.recibida.filter(keep),
    en_analisis:    grupos.en_analisis.filter(keep),
    en_preparacion: grupos.en_preparacion.filter(keep),
    presentada:     grupos.presentada.filter(keep),
    cancelada:      grupos.cancelada.filter(keep),
  }
}

export default function KanbanPage() {
  const { grupos, isLoading, isError, error, moverEstado } = useKanban()
  const { data: meta } = useMeta()
  const [filtros, setFiltros] = useState<FiltrosBase>(DEFAULT_FILTROS)

  const handleFiltrosChange = useCallback((next: FiltrosBase) => setFiltros(next), [])

  if (isLoading) return <Spinner />
  if (isError) return <ErrorMessage message="Error al cargar el tablero" />

  const gruposFiltrados = grupos ? aplicarFiltros(grupos, filtros) : null

  return (
    <div>
      <h1 className="mb-4 text-xl font-bold text-gray-900">Tablero</h1>

      <FiltrosComunes
        filtros={filtros}
        onChange={handleFiltrosChange}
        areas={meta?.areas ?? []}
        contratos={meta?.contratos ?? []}
      />

      {error && (
        <div className="mb-3 rounded-md bg-red-50 border border-red-200 px-4 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="flex gap-4 overflow-x-auto pb-4">
        {COLUMNAS.map(({ key, titulo, colorClase }) => (
          <KanbanColumn
            key={key}
            titulo={titulo}
            colorClase={colorClase}
            licitaciones={gruposFiltrados?.[key] ?? []}
            onMover={moverEstado}
          />
        ))}
      </div>
    </div>
  )
}
