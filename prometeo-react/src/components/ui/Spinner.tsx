/**
 * @component
 * Indicador de carga giratorio centrado verticalmente.
 *
 * Implementado con CSS puro de Tailwind (`animate-spin` + borde con un cuadrante
 * de color distinto). No acepta props. Se usa en páginas mientras se espera
 * la respuesta de la API.
 *
 * @example
 * {isLoading && <Spinner />}
 */
export default function Spinner() {
  return (
    <div className="flex items-center justify-center py-16">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-indigo-200 border-t-indigo-600" />
    </div>
  )
}
