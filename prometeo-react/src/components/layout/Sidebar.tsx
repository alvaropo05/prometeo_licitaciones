import { NavLink } from 'react-router-dom'

/** Entradas de navegación del sidebar. */
const links = [
  { to: '/dashboard',       label: 'Dashboard'       },
  { to: '/recibidas',       label: 'Recibidas'       },
  { to: '/en-analisis',     label: 'En análisis'     },
  { to: '/en-preparacion',  label: 'En preparación'  },
  { to: '/canceladas',      label: 'Canceladas'      },
  { to: '/logs',            label: 'Logs'            },
]

/**
 * @component
 * Barra de navegación lateral izquierda de la aplicación.
 *
 * Muestra el nombre de la app ("Prometeo") y los enlaces principales.
 * Usa `NavLink` de React Router, que expone `isActive` en su `className`
 * para aplicar estilos distintos al enlace de la ruta actual:
 * - Activo: fondo índigo suave + texto índigo oscuro.
 * - Inactivo: texto gris, hover con fondo gris claro.
 */
export default function Sidebar() {
  return (
    <nav className="flex w-56 shrink-0 flex-col border-r border-gray-200 bg-white px-4 py-6">
      <div className="mb-8 px-2 text-xl font-bold text-indigo-700">Prometeo</div>
      <ul className="space-y-1">
        {links.map(({ to, label }) => (
          <li key={to}>
            <NavLink
              to={to}
              className={({ isActive }) =>
                `block rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                }`
              }
            >
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
