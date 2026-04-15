/** Props del componente ErrorMessage. */
interface ErrorMessageProps {
  /** Mensaje de error a mostrar. Por defecto: `"Ha ocurrido un error"`. */
  message?: string
}

/**
 * @component
 * Bloque de alerta para mostrar mensajes de error al usuario.
 *
 * Se renderiza como una caja con fondo rojo suave y borde rojo.
 * Si no se pasa `message`, muestra el texto genérico de fallback.
 *
 * @example
 * {isError && <ErrorMessage message="Error al cargar las licitaciones." />}
 */
export default function ErrorMessage({ message = 'Ha ocurrido un error' }: ErrorMessageProps) {
  return (
    <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
      {message}
    </div>
  )
}
