import { useState } from 'react'
import { useLogs } from '../hooks/useLogs'
import Spinner from '../components/ui/Spinner'
import ErrorMessage from '../components/ui/ErrorMessage'

/**
 * @page LogsPage
 * Visor de logs del sistema con filtro por nivel de severidad.
 *
 * Los logs proceden del handler `DBLogHandler` del backend, que persiste
 * cada evento de la sincronización de correo y procesado de XMLs en SQLite.
 * La tabla se refresca automáticamente cada 10 s (controlado en `useLogs`).
 */

/** Niveles de severidad disponibles para filtrar. */
const NIVELES = ['INFO', 'WARNING', 'ERROR']

/** Clases de color por nivel para las etiquetas de la tabla. */
const nivelStyle: Record<string, string> = {
  INFO: 'bg-blue-100 text-blue-700',
  WARNING: 'bg-yellow-100 text-yellow-700',
  ERROR: 'bg-red-100 text-red-700',
}

export default function LogsPage() {
  const [nivel, setNivel] = useState<string>('')
  const { data, isLoading, isError } = useLogs(nivel || undefined)

  return (
    <div className="p-6">
      <div className="mb-4 flex items-center gap-4">
        <h1 className="text-xl font-semibold text-gray-800">Logs del sistema</h1>
        <select
          value={nivel}
          onChange={(e) => setNivel(e.target.value)}
          className="rounded-md border border-gray-300 px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
        >
          <option value="">Todos los niveles</option>
          {NIVELES.map((n) => (
            <option key={n} value={n}>{n}</option>
          ))}
        </select>
        <span className="ml-auto text-xs text-gray-400">Actualización automática cada 10 s</span>
      </div>

      {isLoading && <Spinner />}
      {isError && <ErrorMessage message="No se pudieron cargar los logs." />}

      {data && (
        <div className="overflow-x-auto rounded-lg border border-gray-200">
          <table className="min-w-full divide-y divide-gray-200 text-sm">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left font-medium text-gray-500 whitespace-nowrap">Timestamp</th>
                <th className="px-4 py-3 text-left font-medium text-gray-500">Nivel</th>
                <th className="px-4 py-3 text-left font-medium text-gray-500">Módulo</th>
                <th className="px-4 py-3 text-left font-medium text-gray-500">Mensaje</th>
                <th className="px-4 py-3 text-left font-medium text-gray-500 whitespace-nowrap">Fichero</th>
                <th className="px-4 py-3 text-left font-medium text-gray-500">Filas</th>
                <th className="px-4 py-3 text-left font-medium text-gray-500">CPV / Tema</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 bg-white">
              {data.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-6 text-center text-gray-400">
                    Sin entradas de log
                  </td>
                </tr>
              )}
              {data.map((entry) => (
                <tr key={entry.id} className="hover:bg-gray-50">
                  <td className="px-4 py-2 font-mono text-xs text-gray-500 whitespace-nowrap">
                    {entry.timestamp}
                  </td>
                  <td className="px-4 py-2">
                    <span
                      className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${
                        nivelStyle[entry.nivel] ?? 'bg-gray-100 text-gray-600'
                      }`}
                    >
                      {entry.nivel}
                    </span>
                  </td>
                  <td className="px-4 py-2 font-mono text-xs text-gray-600">{entry.modulo}</td>
                  <td className="px-4 py-2 text-gray-800">{entry.mensaje}</td>
                  <td className="px-4 py-2 font-mono text-xs text-gray-600 whitespace-nowrap">
                    {entry.nombre_fichero ?? '—'}
                  </td>
                  <td className="px-4 py-2 text-right text-gray-700">
                    {entry.filas != null ? entry.filas : '—'}
                  </td>
                  <td className="px-4 py-2 text-xs text-gray-600">{entry.cpv ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
