import { useKanban } from '../hooks/useKanban'
import KanbanColumn from '../components/kanban/KanbanColumn'
import Spinner from '../components/ui/Spinner'
import ErrorMessage from '../components/ui/ErrorMessage'

/**
 * @page KanbanPage
 * Tablero Kanban para gestionar el ciclo de vida de las licitaciones.
 *
 * Cada columna representa un estado del flujo: recibida → en análisis →
 * en preparación → presentada. Las licitaciones canceladas tienen su propia
 * columna y pueden reactivarse volviendo a "recibida".
 *
 * Los cambios de estado se envían al backend vía PATCH y se reflejan
 * inmediatamente en la UI gracias al optimistic update de `useKanban`.
 */

/** Definición de las columnas del tablero: clave de estado, título visible y color de cabecera. */
const COLUMNAS = [
  { key: 'recibida'       as const, titulo: 'Recibidas',      colorClase: 'bg-gray-500'   },
  { key: 'en_analisis'    as const, titulo: 'En análisis',    colorClase: 'bg-blue-600'   },
  { key: 'en_preparacion' as const, titulo: 'En preparación', colorClase: 'bg-orange-500' },
  { key: 'presentada'     as const, titulo: 'Presentada',     colorClase: 'bg-green-600'  },
  { key: 'cancelada'      as const, titulo: 'Canceladas',     colorClase: 'bg-red-600'    },
]

export default function KanbanPage() {
  const { grupos, isLoading, isError, error, moverEstado } = useKanban()

  if (isLoading) return <Spinner />
  if (isError) return <ErrorMessage message="Error al cargar el tablero" />

  return (
    <div>
      <h1 className="mb-4 text-xl font-bold text-gray-900">Tablero</h1>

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
            licitaciones={grupos?.[key] ?? []}
            onMover={moverEstado}
          />
        ))}
      </div>
    </div>
  )
}
