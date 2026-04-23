# components/layout/ — Shell y navegación

---

## `Layout` — `components/layout/Layout.tsx`

Shell principal de la aplicación. Define la estructura visual de dos columnas: barra lateral fija a la izquierda y área de contenido desplazable a la derecha.

- Usa `<Outlet>` de React Router para inyectar la página activa.
- Incluye una cabecera fina en la parte superior con el componente interno `SyncBadge`.
- Todas las rutas hijas de `App.tsx` renderizan dentro de este layout.

### Componente interno `SyncBadge`

Lee `state` y `message` de `SyncContext` y renderiza una pastilla coloreada en la cabecera.

| Estado | Estilo |
|---|---|
| `idle` | No se renderiza (retorna `null`) |
| `syncing` | Índigo, con spinner giratorio |
| `ok` | Verde |
| `sin_correos` | Gris |
| `bloqueado` | Amarillo |
| `error` | Rojo; muestra `message` en lugar del label genérico |

---

## `Sidebar` — `components/layout/Sidebar.tsx`

Barra de navegación lateral izquierda.

- Muestra el nombre de la app (`Prometeo`) y cuatro enlaces de navegación: Dashboard, Licitaciones, Tablero, Logs.
- Usa `NavLink` de React Router, que expone `isActive` en su `className` para aplicar estilos distintos al enlace de la ruta activa:
  - **Activo:** fondo índigo suave + texto índigo oscuro.
  - **Inactivo:** texto gris, hover con fondo gris claro.
