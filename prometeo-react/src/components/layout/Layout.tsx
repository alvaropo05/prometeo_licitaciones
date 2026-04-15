import { Outlet } from 'react-router-dom'
import Sidebar from './Sidebar'

/**
 * @component
 * Shell principal de la aplicación. Define la estructura visual de dos columnas:
 * barra lateral fija a la izquierda y área de contenido desplazable a la derecha.
 *
 * Usa `<Outlet>` de React Router para inyectar la página activa en el área de contenido.
 * Todas las rutas hijas definidas en `App.tsx` renderizan dentro de este layout.
 *
 * @example
 * // En App.tsx:
 * <Route path="/" element={<Layout />}>
 *   <Route path="licitaciones" element={<LicitacionesPage />} />
 * </Route>
 */
export default function Layout() {
  return (
    <div className="flex h-screen bg-gray-50">
      <Sidebar />
      <main className="flex-1 overflow-y-auto p-6">
        <Outlet />
      </main>
    </div>
  )
}
