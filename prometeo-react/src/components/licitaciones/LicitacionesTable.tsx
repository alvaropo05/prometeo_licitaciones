import { useNavigate } from 'react-router-dom'
import type { Licitacion } from '../../types'
import { formatDate, formatEuros, truncate } from '../../utils/format'

/** Props del componente LicitacionesTable. */
interface LicitacionesTableProps {
  /** Lista de licitaciones de la página actual. */
  items: Licitacion[]
  /** Total de licitaciones que coinciden con los filtros (para la paginación). */
  total: number
  /** Página actualmente visible (base 1). */
  page: number
  /** Número de ítems por página (normalmente 50). */
  pageSize: number
  /** Callback que se llama con la nueva página cuando el usuario pulsa Anterior/Siguiente. */
  onPageChange: (page: number) => void
  /** Campo actualmente activo para la ordenación. */
  sortBy: string
  /** Dirección de la ordenación actual. */
  sortOrder: 'asc' | 'desc'
  /** Callback que se llama cuando el usuario hace clic en una cabecera sortable. */
  onSortChange: (col: string, order: 'asc' | 'desc') => void
}

const ESTADO_STYLES: Record<string, string> = {
  recibida:       'bg-gray-100 text-gray-600',
  en_analisis:    'bg-blue-100 text-blue-700',
  en_preparacion: 'bg-orange-100 text-orange-700',
  presentada:     'bg-green-100 text-green-700',
  cancelada:      'bg-red-100 text-red-600',
}

const ESTADO_LABELS: Record<string, string> = {
  recibida:       'Recibida',
  en_analisis:    'En análisis',
  en_preparacion: 'En preparación',
  presentada:     'Presentada',
  cancelada:      'Cancelada',
}

/**
 * Comprueba si una licitación ha superado su fecha límite de presentación.
 */
function isExpired(f_limite: string | null, today: string): boolean {
  if (!f_limite) return false
  return f_limite < today
}

/** Props internas del componente de cabecera sortable. */
interface SortThProps {
  col: string
  label: string
  align?: 'left' | 'right'
  sortBy: string
  sortOrder: 'asc' | 'desc'
  onSortChange: (col: string, order: 'asc' | 'desc') => void
}

/**
 * Cabecera de columna clicable que muestra la dirección de ordenación activa.
 * Al hacer clic en la columna activa alterna entre asc/desc;
 * al hacer clic en una columna nueva aplica desc por defecto.
 */
function SortTh({ col, label, align = 'left', sortBy, sortOrder, onSortChange }: SortThProps) {
  const active = sortBy === col
  const icon = active ? (sortOrder === 'asc' ? '↑' : '↓') : '↕'
  const nextOrder: 'asc' | 'desc' = active && sortOrder === 'desc' ? 'asc' : 'desc'

  return (
    <th
      onClick={() => onSortChange(col, nextOrder)}
      className={`cursor-pointer select-none px-4 py-3 hover:text-gray-800 ${
        align === 'right' ? 'text-right' : 'text-left'
      } ${active ? 'text-indigo-600' : ''}`}
    >
      {label}{' '}
      <span className={active ? 'text-indigo-400' : 'text-gray-300'}>{icon}</span>
    </th>
  )
}

/**
 * @component
 * Tabla paginada de licitaciones con navegación al detalle al hacer clic en una fila.
 *
 * - Las columnas Codigo, Importe y F. Límite son sortables (clic en cabecera).
 * - Las filas caducadas (fecha límite pasada) se muestran en gris.
 * - Los textos largos se truncan con ellipsis y se muestra el texto completo en tooltip.
 */
export default function LicitacionesTable({
  items,
  total,
  page,
  pageSize,
  onPageChange,
  sortBy,
  sortOrder,
  onSortChange,
}: LicitacionesTableProps) {
  const navigate = useNavigate()
  const today = new Date().toISOString().slice(0, 10)
  const totalPages = Math.ceil(total / pageSize)
  const from = (page - 1) * pageSize + 1
  const to = Math.min(page * pageSize, total)

  return (
    <div>
      <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead className="border-b border-gray-200 bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-500">
            <tr>
              <SortTh col="codigo" label="Codigo" sortBy={sortBy} sortOrder={sortOrder} onSortChange={onSortChange} />
              <th className="px-4 py-3 text-left">Descripcion</th>
              <th className="px-4 py-3 text-left">Organismo</th>
              <th className="px-4 py-3 text-left">Tipo</th>
              <SortTh col="imp_euros" label="Importe" align="right" sortBy={sortBy} sortOrder={sortOrder} onSortChange={onSortChange} />
              <SortTh col="f_limite" label="F. Limite" sortBy={sortBy} sortOrder={sortOrder} onSortChange={onSortChange} />
              <th className="px-4 py-3 text-left">Area</th>
              <th className="px-4 py-3 text-left">Estado</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {items.map((item) => (
              <tr
                key={item.codigo}
                onClick={() => navigate(`/licitaciones/${encodeURIComponent(item.codigo)}`)}
                className={`cursor-pointer transition-colors hover:bg-indigo-50 ${
                  isExpired(item.f_limite, today) ? 'text-gray-400' : 'text-gray-800'
                }`}
              >
                <td className="px-4 py-3 font-mono text-xs">{item.codigo}</td>
                <td className="max-w-xs px-4 py-3">
                  <span title={item.descrip ?? ''}>
                    {item.descrip ? truncate(item.descrip, 80) : '—'}
                  </span>
                </td>
                <td className="max-w-xs px-4 py-3">
                  {item.organismo ? truncate(item.organismo, 50) : '—'}
                </td>
                <td className="px-4 py-3">
                  {item.contrato ? (
                    <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-medium text-indigo-700">
                      {item.contrato}
                    </span>
                  ) : (
                    '—'
                  )}
                </td>
                <td className="px-4 py-3 text-right font-mono text-xs">{formatEuros(item.imp_euros)}</td>
                <td className="px-4 py-3 whitespace-nowrap">{formatDate(item.f_limite)}</td>
                <td className="max-w-[160px] px-4 py-3 text-xs text-gray-500">
                  {item.area ? truncate(item.area, 40) : '—'}
                </td>
                <td className="px-4 py-3">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ${ESTADO_STYLES[item.estado] ?? 'bg-gray-100 text-gray-600'}`}>
                    {ESTADO_LABELS[item.estado] ?? item.estado}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Paginación */}
      <div className="mt-3 flex items-center justify-between text-sm text-gray-600">
        <span>
          Mostrando {from}–{to} de {total}
        </span>
        <div className="flex gap-2">
          <button
            onClick={() => onPageChange(page - 1)}
            disabled={page <= 1}
            className="rounded-md border border-gray-300 px-3 py-1 text-sm disabled:opacity-40 hover:bg-gray-50"
          >
            Anterior
          </button>
          <span className="px-2 py-1">
            Pag. {page} / {totalPages}
          </span>
          <button
            onClick={() => onPageChange(page + 1)}
            disabled={page >= totalPages}
            className="rounded-md border border-gray-300 px-3 py-1 text-sm disabled:opacity-40 hover:bg-gray-50"
          >
            Siguiente
          </button>
        </div>
      </div>
    </div>
  )
}
