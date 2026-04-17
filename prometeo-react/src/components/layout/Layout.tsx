import { Outlet } from 'react-router-dom'
import Sidebar from './Sidebar'
import { useSyncStatus, type SyncState } from '../../context/SyncContext'

const SYNC_STYLES: Record<SyncState, string> = {
  idle:        '',
  syncing:     'bg-indigo-50 text-indigo-700 border-indigo-200',
  ok:          'bg-green-50 text-green-700 border-green-200',
  sin_correos: 'bg-gray-50 text-gray-500 border-gray-200',
  bloqueado:   'bg-yellow-50 text-yellow-700 border-yellow-200',
  error:       'bg-red-50 text-red-700 border-red-200',
}

const SYNC_LABELS: Record<SyncState, string> = {
  idle:        '',
  syncing:     'Comprobando correo...',
  ok:          'Correo sincronizado',
  sin_correos: 'Sin correos nuevos',
  bloqueado:   'Sincronización en curso',
  error:       'Error al sincronizar',
}

function SyncBadge() {
  const { state, message } = useSyncStatus()
  if (state === 'idle') return null

  return (
    <div
      className={`flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium ${SYNC_STYLES[state]}`}
      title={state === 'error' ? message : undefined}
    >
      {state === 'syncing' && (
        <span className="h-2 w-2 animate-spin rounded-full border border-indigo-400 border-t-transparent" />
      )}
      {state === 'error' ? (message || SYNC_LABELS[state]) : SYNC_LABELS[state]}
    </div>
  )
}

/**
 * @component
 * Shell principal de la aplicación. Define la estructura visual de dos columnas:
 * barra lateral fija a la izquierda y área de contenido desplazable a la derecha.
 *
 * Incluye una cabecera fina en la parte superior con el indicador de sync de correo.
 * Usa `<Outlet>` de React Router para inyectar la página activa en el área de contenido.
 * Todas las rutas hijas definidas en `App.tsx` renderizan dentro de este layout.
 */
export default function Layout() {
  return (
    <div className="flex h-screen bg-gray-50">
      <Sidebar />
      <div className="flex flex-1 flex-col overflow-hidden">
        <header className="flex items-center justify-end border-b border-gray-200 bg-white px-6 py-2">
          <SyncBadge />
        </header>
        <main className="flex-1 overflow-y-auto p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
