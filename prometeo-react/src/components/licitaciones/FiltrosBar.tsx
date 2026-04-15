import { useEffect, useState } from 'react'
import type { FiltrosState } from '../../types'

/** Milisegundos de espera antes de aplicar el filtro de texto libre. */
const DEBOUNCE_MS = 300

/** Props del componente FiltrosBar. */
interface FiltrosBarProps {
  /** Estado actual de los filtros (controlado por el padre). */
  filtros: FiltrosState
  /** Callback que se llama cuando el usuario modifica cualquier filtro. */
  onChange: (next: FiltrosState) => void
  /** Lista de áreas disponibles para el selector (viene de `useMeta`). */
  areas: string[]
  /** Lista de tipos de contrato disponibles para el selector (viene de `useMeta`). */
  contratos: string[]
}

/**
 * @component
 * Barra de filtros de la página de licitaciones.
 *
 * Contiene cuatro controles:
 * 1. **Input de texto** – búsqueda libre con debounce de 300 ms. El estado local
 *    `localQ` absorbe cada pulsación sin actualizar los filtros globales; solo tras
 *    300 ms de inactividad se propaga el cambio al padre y se vuelve a la página 1.
 * 2. **Select de área** – actualiza inmediatamente al cambiar (no necesita debounce).
 * 3. **Select de tipo de contrato** – igual que el de área.
 * 4. **Checkbox "Solo activas"** – filtra licitaciones con `f_limite` vigente.
 *
 * Todos los cambios resetean la paginación a página 1 para que el usuario
 * no quede en una página inexistente tras aplicar un filtro restrictivo.
 */
export default function FiltrosBar({ filtros, onChange, areas, contratos }: FiltrosBarProps) {
  // Estado local del campo de texto para absorber pulsaciones sin disparar la API en cada tecla
  const [localQ, setLocalQ] = useState(filtros.q)

  // Debounce: espera DEBOUNCE_MS sin cambios antes de propagar el texto al estado global
  useEffect(() => {
    const timer = setTimeout(() => {
      if (localQ !== filtros.q) {
        onChange({ ...filtros, q: localQ, page: 1 })
      }
    }, DEBOUNCE_MS)
    // Limpia el timer anterior en cada keystroke para reiniciar la cuenta atrás
    return () => clearTimeout(timer)
  }, [localQ, filtros, onChange])

  return (
    <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-gray-200 bg-white p-4">
      <input
        type="text"
        placeholder="Buscar por descripcion, organismo o codigo..."
        value={localQ}
        onChange={(e) => setLocalQ(e.target.value)}
        className="min-w-64 flex-1 rounded-md border border-gray-300 px-3 py-2 text-sm outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400"
      />

      <select
        value={filtros.area}
        onChange={(e) => onChange({ ...filtros, area: e.target.value, page: 1 })}
        className="rounded-md border border-gray-300 px-3 py-2 text-sm outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400"
      >
        <option value="">Todas las areas</option>
        {areas.map((a) => (
          <option key={a} value={a}>
            {a}
          </option>
        ))}
      </select>

      <select
        value={filtros.contrato}
        onChange={(e) => onChange({ ...filtros, contrato: e.target.value, page: 1 })}
        className="rounded-md border border-gray-300 px-3 py-2 text-sm outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400"
      >
        <option value="">Todos los tipos</option>
        {contratos.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </select>

      <label className="flex cursor-pointer items-center gap-2 text-sm text-gray-700">
        <input
          type="checkbox"
          checked={filtros.solo_activas}
          onChange={(e) => onChange({ ...filtros, solo_activas: e.target.checked, page: 1 })}
          className="h-4 w-4 rounded border-gray-300 accent-indigo-600"
        />
        Solo activas
      </label>
    </div>
  )
}
