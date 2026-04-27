import { Routes, Route, Navigate } from 'react-router-dom'
import Layout from './components/layout/Layout'
import LicitacionesPage from './pages/LicitacionesPage'
import DetallePage from './pages/DetallePage'
import DashboardPage from './pages/DashboardPage'
import LogsPage from './pages/LogsPage'
import { useSyncOrchestrator } from './hooks/useSyncOrchestrator'

export default function App() {
  useSyncOrchestrator()

  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        <Route index element={<Navigate to="/recibidas" replace />} />
        <Route path="recibidas" element={<LicitacionesPage key="recibida" estado="recibida" />} />
        <Route path="en-analisis" element={<LicitacionesPage key="en_analisis" estado="en_analisis" />} />
        <Route path="en-preparacion" element={<LicitacionesPage key="en_preparacion" estado="en_preparacion" />} />
        <Route path="canceladas" element={<LicitacionesPage key="cancelada" estado="cancelada" />} />
        <Route path="licitaciones/:codigo" element={<DetallePage />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="logs" element={<LogsPage />} />
      </Route>
    </Routes>
  )
}
