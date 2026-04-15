/** Props del componente KpiCard. */
interface KpiCardProps {
  /** Etiqueta descriptiva del indicador (ej. "Total licitaciones"). */
  label: string
  /** Valor principal del indicador; se muestra en grande. */
  value: string | number
  /** Texto auxiliar opcional en pequeño debajo del valor (ej. "f. limite vigente"). */
  subtext?: string
}

/**
 * @component
 * Tarjeta de indicador clave de rendimiento (KPI).
 *
 * Muestra tres niveles de texto sobre un fondo blanco con borde:
 * - `label` en gris pequeño (arriba)
 * - `value` en negro grande y negrita (centro)
 * - `subtext` en gris muy pequeño (abajo, opcional)
 *
 * @example
 * <KpiCard label="Importe total" value="1,2 M€" subtext="sin IVA" />
 */
export default function KpiCard({ label, value, subtext }: KpiCardProps) {
  return (
    <div className="rounded-lg border border-gray-200 bg-white p-5 shadow-sm">
      <p className="text-sm font-medium text-gray-500">{label}</p>
      <p className="mt-1 text-3xl font-bold text-gray-900">{value}</p>
      {subtext && <p className="mt-1 text-xs text-gray-400">{subtext}</p>}
    </div>
  )
}
