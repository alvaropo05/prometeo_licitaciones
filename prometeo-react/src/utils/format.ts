/**
 * Convierte una fecha en formato ISO ("YYYY-MM-DD") al formato europeo "DD/MM/YYYY".
 *
 * @param d - Fecha en formato "YYYY-MM-DD", o `null`/`undefined`.
 * @returns La fecha formateada, o `"—"` si el valor es nulo o vacío.
 * @example
 * formatDate('2024-03-15') // → '15/03/2024'
 * formatDate(null)         // → '—'
 */
export function formatDate(d: string | null): string {
  if (!d) return '—'
  const [y, m, day] = d.split('-')
  return `${day}/${m}/${y}`
}

/**
 * Formatea un número como moneda en euros con separadores de miles españoles.
 * No incluye decimales.
 *
 * @param n - Importe en euros, o `null`.
 * @returns La cadena formateada ("1.234.567 €"), o `"—"` si el valor es nulo.
 * @example
 * formatEuros(1234567) // → '1.234.567 €'
 * formatEuros(null)    // → '—'
 */
export function formatEuros(n: number | null): string {
  if (n == null) return '—'
  return new Intl.NumberFormat('es-ES', {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n)
}

/**
 * Formatea un número como moneda compacta en euros (K/M/B) para usar en KPIs.
 *
 * @param n - Importe en euros.
 * @returns La cadena formateada en notación compacta ("1,2 M€").
 * @example
 * formatEurosCompact(1234567) // → '1,2 M€'
 * formatEurosCompact(45000)   // → '45 mil €'
 */
export function formatEurosCompact(n: number): string {
  return new Intl.NumberFormat('es-ES', {
    style: 'currency',
    currency: 'EUR',
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(n)
}

/**
 * Recorta una cadena a la longitud máxima indicada, añadiendo "…" si se trunca.
 * Usado para que los textos largos no rompan el layout de tablas y gráficas.
 *
 * @param s - Cadena de entrada.
 * @param max - Longitud máxima de caracteres (por defecto 30).
 * @returns La cadena original si cabe, o los primeros `max` caracteres seguidos de "…".
 * @example
 * truncate('Contrato de servicios de limpieza', 20) // → 'Contrato de servicio…'
 * truncate('Obras', 20)                             // → 'Obras'
 */
export function truncate(s: string, max = 30): string {
  return s.length > max ? s.slice(0, max) + '…' : s
}
