import { useNavigate } from 'react-router-dom'
import type { Licitacion } from '../../types'
import { formatDate, formatEuros } from '../../utils/format'

/**
 * Mapa de transiciones lineales del flujo Kanban.
 * `null` en "presentada" indica que es el estado final (no hay botón de avanzar).
 * "cancelada" permite reactivar la licitación volviendo al inicio del flujo.
 */
const SIGUIENTE_ESTADO: Record<string, { estado: string; label: string } | null> = {
  recibida:       { estado: 'en_analisis',    label: '→ En análisis' },
  en_analisis:    { estado: 'en_preparacion', label: '→ En preparación' },
  en_preparacion: { estado: 'presentada',     label: '→ Presentada' },
  presentada:     null,
  cancelada:      { estado: 'recibida', label: '↩ Volver a Recibidas' },
}

interface Props {
  licitacion: Licitacion
  /** Callback que lanza el PATCH al backend para cambiar el estado de la licitación. */
  onMover: (codigo: string, estado: string) => void
}

/**
 * @component KanbanCard
 * Tarjeta individual de una licitación dentro del tablero Kanban.
 *
 * Al hacer clic en el cuerpo de la tarjeta navega al detalle de la licitación.
 * Los botones de acción usan `stopPropagation` para que el clic no burbujee
 * hacia el manejador de navegación del contenedor.
 */
export default function KanbanCard({ licitacion: lic, onMover }: Props) {
  const navigate = useNavigate()
  const siguiente = SIGUIENTE_ESTADO[lic.estado]
  const puedeAvanzar = siguiente !== null
  // Las licitaciones canceladas no muestran el botón de cancelar (ya lo están)
  const puedeCancelar = lic.estado !== 'cancelada'

  function handleCardClick() {
    navigate(`/licitaciones/${encodeURIComponent(lic.codigo)}`)
  }

  function handleAvanzar(e: React.MouseEvent) {
    e.stopPropagation()
    if (siguiente) onMover(lic.codigo, siguiente.estado)
  }

  function handleCancelar(e: React.MouseEvent) {
    e.stopPropagation()
    onMover(lic.codigo, 'cancelada')
  }

  return (
    <div
      onClick={handleCardClick}
      className="cursor-pointer rounded-lg border border-gray-200 bg-white p-3 shadow-sm hover:shadow-md transition-shadow"
    >
      <p className="line-clamp-2 text-sm font-medium text-gray-900">
        {lic.descrip ?? 'Sin descripción'}
      </p>
      {lic.organismo && (
        <p className="mt-1 truncate text-xs text-indigo-600">{lic.organismo}</p>
      )}
      <div className="mt-2 flex items-center gap-3 text-xs text-gray-500">
        <span>{formatEuros(lic.imp_euros)}</span>
        {lic.f_limite && (
          <span>Límite: {formatDate(lic.f_limite)}</span>
        )}
      </div>

      {(puedeAvanzar || puedeCancelar) && (
        <div className="mt-3 flex gap-2">
          {puedeAvanzar && (
            <button
              onClick={handleAvanzar}
              className={`flex-1 rounded px-2 py-1 text-xs font-medium text-white ${lic.estado === 'cancelada' ? 'bg-gray-500 hover:bg-gray-600' : 'bg-indigo-600 hover:bg-indigo-700'}`}
            >
              {siguiente!.label}
            </button>
          )}
          {puedeCancelar && (
            <button
              onClick={handleCancelar}
              className="rounded border border-red-300 px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
            >
              ✕ Cancelar
            </button>
          )}
        </div>
      )}
    </div>
  )
}
