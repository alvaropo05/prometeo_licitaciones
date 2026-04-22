import type { Licitacion } from '../../types'
import KanbanCard from './KanbanCard'

interface Props {
  titulo: string
  colorClase: string
  licitaciones: Licitacion[]
  onMover: (codigo: string, estado: string) => void
}

export default function KanbanColumn({ titulo, colorClase, licitaciones, onMover }: Props) {
  return (
    <div className="flex w-72 shrink-0 flex-col rounded-xl border border-gray-200 bg-gray-50">
      <div className={`flex items-center justify-between rounded-t-xl px-4 py-3 ${colorClase}`}>
        <span className="text-sm font-semibold text-white">{titulo}</span>
        <span className="rounded-full bg-white/20 px-2 py-0.5 text-xs font-bold text-white">
          {licitaciones.length}
        </span>
      </div>

      <div className="flex flex-col gap-2 overflow-y-auto p-3" style={{ maxHeight: 'calc(100vh - 160px)' }}>
        {licitaciones.length === 0 ? (
          <p className="py-8 text-center text-xs text-gray-400">Sin licitaciones</p>
        ) : (
          licitaciones.map((lic) => (
            <KanbanCard key={lic.codigo} licitacion={lic} onMover={onMover} />
          ))
        )}
      </div>
    </div>
  )
}
