import { Routes, Route, Navigate } from 'react-router-dom'
import Layout from './components/layout/Layout'
import LicitacionesPage from './pages/LicitacionesPage'
import DetallePage from './pages/DetallePage'
import DashboardPage from './pages/DashboardPage'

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
