import { Routes, Route, Navigate } from 'react-router-dom'
import Layout from './components/layout/Layout'
import LicitacionesPage from './pages/LicitacionesPage'
import DetallePage from './pages/DetallePage'
import DashboardPage from './pages/DashboardPage'

/**
 * Componente raíz de la aplicación. Define el árbol de rutas con React Router v6.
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
  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        <Route index element={<Navigate to="/licitaciones" replace />} />
        <Route path="licitaciones" element={<LicitacionesPage />} />
        <Route path="licitaciones/:codigo" element={<DetallePage />} />
        <Route path="dashboard" element={<DashboardPage />} />
      </Route>
    </Routes>
  )
}
