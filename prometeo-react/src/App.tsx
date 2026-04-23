import { Routes, Route, Navigate } from 'react-router-dom'
import Layout from './components/layout/Layout'
import LicitacionesPage from './pages/LicitacionesPage'
import DetallePage from './pages/DetallePage'
import DashboardPage from './pages/DashboardPage'
import LogsPage from './pages/LogsPage'
import KanbanPage from './pages/KanbanPage'
import { useSyncOrchestrator } from './hooks/useSyncOrchestrator'

export default function App() {
  useSyncOrchestrator()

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
