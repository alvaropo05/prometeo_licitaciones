import { useNavigate } from 'react-router-dom'
import type { Licitacion } from '../../types'
import { formatDate, formatEuros } from '../../utils/format'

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
}

/**
 * Comprueba si una licitación ha superado su fecha límite de presentación.
 *
 * La comparación es lexicográfica sobre cadenas "YYYY-MM-DD", que produce
 * el mismo orden que la comparación numérica de fechas ISO 8601.
 *
 * @param f_limite - Fecha límite en formato "YYYY-MM-DD", o `null`.
 * @returns `true` si la fecha límite es anterior a hoy.
 */
function isExpired(f_limite: string | null): boolean {
  if (!f_limite) return false
  return f_limite < new Date().toISOString().slice(0, 10)
}

/**
 * @component
 * Tabla paginada de licitaciones con navegación al detalle al hacer clic en una fila.
 *
 * - Las filas caducadas (fecha límite pasada) se muestran en gris para indicar
 *   que ya no están activas.
 * - Los textos largos (descripción, organismo, área) se truncan con ellipsis y
 *   se muestra el texto completo en el tooltip nativo (`title`).
 * - El tipo de contrato se renderiza como una etiqueta (badge) índigo.
 * - La paginación calcula el rango mostrado (ej. "1–50 de 342") y deshabilita
 *   los botones Anterior/Siguiente cuando no hay más páginas.
 */
export default function LicitacionesTable({
  items,
  total,
  page,
  pageSize,
  onPageChange,
}: LicitacionesTableProps) {
  const navigate = useNavigate()
  // Número total de páginas para deshabilitar el botón "Siguiente" en la última
  const totalPages = Math.ceil(total / pageSize)
  // Rango de registros mostrados en la página actual (ej. "51–100")
  const from = (page - 1) * pageSize + 1
  const to = Math.min(page * pageSize, total)

  return (
    <div>
      <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white shadow-sm">
        <table className="w-full text-sm">
          <thead className="border-b border-gray-200 bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-500">
            <tr>
              <th className="px-4 py-3 text-left">Codigo</th>
              <th className="px-4 py-3 text-left">Descripcion</th>
              <th className="px-4 py-3 text-left">Organismo</th>
              <th className="px-4 py-3 text-left">Tipo</th>
              <th className="px-4 py-3 text-right">Importe</th>
              <th className="px-4 py-3 text-left">F. Limite</th>
              <th className="px-4 py-3 text-left">Area</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {items.map((item) => (
              <tr
                key={item.codigo}
                onClick={() => navigate(`/licitaciones/${encodeURIComponent(item.codigo)}`)}
                className={`cursor-pointer transition-colors hover:bg-indigo-50 ${
                  isExpired(item.f_limite) ? 'text-gray-400' : 'text-gray-800'
                }`}
              >
                <td className="px-4 py-3 font-mono text-xs">{item.codigo}</td>
                <td className="max-w-xs px-4 py-3">
                  <span title={item.descrip ?? ''}>
                    {item.descrip ? item.descrip.slice(0, 80) + (item.descrip.length > 80 ? '…' : '') : '—'}
                  </span>
                </td>
                <td className="max-w-xs px-4 py-3">
                  {item.organismo ? item.organismo.slice(0, 50) + (item.organismo.length > 50 ? '…' : '') : '—'}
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
                  {item.area ? item.area.slice(0, 40) + (item.area.length > 40 ? '…' : '') : '—'}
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
