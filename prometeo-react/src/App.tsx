import { useEffect, useRef } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import Layout from './components/layout/Layout'
import LicitacionesPage from './pages/LicitacionesPage'
import DetallePage from './pages/DetallePage'
import DashboardPage from './pages/DashboardPage'
import LogsPage from './pages/LogsPage'
import KanbanPage from './pages/KanbanPage'
import { syncCorreo, fetchSyncStatus } from './api/client'
import { useSyncStatus } from './context/SyncContext'

/**
 * Componente raíz de la aplicación. Define el árbol de rutas con React Router v6.
 *
 * Al montar, lanza automáticamente la sincronización de correo Gmail en background:
 * el usuario ve la página de inmediato y un badge en la cabecera muestra el estado.
 * Cuando termina, invalida las cachés de React Query para que los nuevos datos aparezcan.
 *
 * Estructura del router:
 * - `/` → redirige automáticamente a `/licitaciones` (sin historial extra).
 * - `Layout` actúa como shell compartido para todas las rutas hijas; inyecta
 *   cada página en su `<Outlet>`.
 * - `/licitaciones` → listado paginado con filtros.
 * - `/licitaciones/:codigo` → detalle de una licitación individual. El segmento
 *   `:codigo` puede contener barras codificadas (`%2F`).
 * - `/dashboard` → estadísticas y gráficas agregadas.
 */
export default function App() {
  const queryClient = useQueryClient()
  const { setState, setMessage } = useSyncStatus()
  const hasSynced = useRef(false)

  useEffect(() => {
    if (hasSynced.current) return
    hasSynced.current = true

    const pollUntilDone = () => {
      const interval = setInterval(async () => {
        try {
          const status = await fetchSyncStatus()
          if (status.status !== 'bloqueado') {
            clearInterval(interval)
            setState(status.status)
            setMessage(status.message)
            queryClient.invalidateQueries({ queryKey: ['licitaciones'] })
            queryClient.invalidateQueries({ queryKey: ['dashboard'] })
            queryClient.invalidateQueries({ queryKey: ['meta'] })
            queryClient.invalidateQueries({ queryKey: ['logs'] })
          }
        } catch {
          clearInterval(interval)
          setState('error')
        }
      }, 5000)
    }

    setState('syncing')
    syncCorreo()
      .then(() => pollUntilDone())
      .catch((err: Error) => {
        setState('error')
        setMessage(err?.message ?? 'Error de red')
      })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        <Route index element={<Navigate to="/licitaciones" replace />} />
        <Route path="licitaciones" element={<LicitacionesPage />} />
        <Route path="licitaciones/:codigo" element={<DetallePage />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="logs" element={<LogsPage />} />
        <Route path="tablero" element={<KanbanPage />} />
      </Route>
    </Routes>
  )
}
