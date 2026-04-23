import { useCallback } from 'react'
import FiltrosComunes, { type FiltrosBase } from '../ui/FiltrosComunes'
import type { FiltrosState } from '../../types'

interface FiltrosBarProps {
  filtros: FiltrosState
  onChange: (next: FiltrosState) => void
  areas: string[]
  contratos: string[]
}

export default function FiltrosBar({ filtros, onChange, areas, contratos }: FiltrosBarProps) {
  const base: FiltrosBase = {
    q: filtros.q,
    area: filtros.area,
    contrato: filtros.contrato,
    solo_activas: filtros.solo_activas,
  }

  const handleChange = useCallback(
    (next: FiltrosBase) => onChange({ ...filtros, ...next, page: 1 }),
    [filtros, onChange],
  )

  return (
    <FiltrosComunes
      filtros={base}
      onChange={handleChange}
      areas={areas}
      contratos={contratos}
    />
  )
}
