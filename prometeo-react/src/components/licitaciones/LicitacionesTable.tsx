import { useNavigate } from 'react-router-dom'
import type { Licitacion } from '../../types'

interface LicitacionesTableProps {
  items: Licitacion[]
  total: number
  page: number
  pageSize: number
  onPageChange: (page: number) => void
}

function formatDate(d: string | null): string {
  if (!d) return '—'
  const [y, m, day] = d.split('-')
  return `${day}/${m}/${y}`
}

function formatEuros(n: number | null): string {
  if (n == null) return '—'
  return new Intl.NumberFormat('es-ES', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(n)
}

function isExpired(f_limite: string | null): boolean {
  if (!f_limite) return false
  return f_limite < new Date().toISOString().slice(0, 10)
}

export default function LicitacionesTable({
  items,
  total,
  page,
  pageSize,
  onPageChange,
}: LicitacionesTableProps) {
  const navigate = useNavigate()
  const totalPages = Math.ceil(total / pageSize)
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

      {/* Pagination */}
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
