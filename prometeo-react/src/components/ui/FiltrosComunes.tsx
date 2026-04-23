import { useEffect, useRef, useState } from 'react'

const DEBOUNCE_MS = 300

export interface FiltrosBase {
  q: string
  area: string
  contrato: string
  solo_activas: boolean
}

interface Props {
  filtros: FiltrosBase
  onChange: (next: FiltrosBase) => void
  areas: string[]
  contratos: string[]
}

export default function FiltrosComunes({ filtros, onChange, areas, contratos }: Props) {
  const [localQ, setLocalQ] = useState(filtros.q)
  const filtrosRef = useRef(filtros)
  filtrosRef.current = filtros

  useEffect(() => {
    const timer = setTimeout(() => {
      if (localQ !== filtrosRef.current.q) {
        onChange({ ...filtrosRef.current, q: localQ })
      }
    }, DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [localQ, onChange])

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
        onChange={(e) => onChange({ ...filtros, area: e.target.value })}
        className="rounded-md border border-gray-300 px-3 py-2 text-sm outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400"
      >
        <option value="">Todas las areas</option>
        {areas.map((a) => <option key={a} value={a}>{a}</option>)}
      </select>

      <select
        value={filtros.contrato}
        onChange={(e) => onChange({ ...filtros, contrato: e.target.value })}
        className="rounded-md border border-gray-300 px-3 py-2 text-sm outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400"
      >
        <option value="">Todos los tipos</option>
        {contratos.map((c) => <option key={c} value={c}>{c}</option>)}
      </select>

      <label className="flex cursor-pointer items-center gap-2 text-sm text-gray-700">
        <input
          type="checkbox"
          checked={filtros.solo_activas}
          onChange={(e) => onChange({ ...filtros, solo_activas: e.target.checked })}
          className="h-4 w-4 rounded border-gray-300 accent-indigo-600"
        />
        Solo activas
      </label>
    </div>
  )
}
