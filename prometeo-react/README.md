# Prometeo — Frontend

Interfaz web del sistema de seguimiento de licitaciones públicas. Construida con React 19, TypeScript y Vite.

## Tecnologías principales

| Librería | Versión | Uso |
|---|---|---|
| React | 19 | UI |
| TypeScript | 6 | Tipado estático |
| Vite | 8 | Bundler / dev server |
| React Router | 7 | Navegación cliente |
| TanStack Query | 5 | Fetching y caché de datos |
| Axios | 1 | Cliente HTTP |
| Recharts | 3 | Gráficas del dashboard |
| Tailwind CSS | 4 | Estilos |

## Requisitos previos

- Node.js 18+
- El backend de Prometeo corriendo en `http://127.0.0.1:8000` (ver `../prometeo-api/`)

## Instalación y arranque

```bash
# Instalar dependencias
npm install

# Servidor de desarrollo (con proxy al backend)
npm run dev
```

La app queda disponible en `http://localhost:5173`.

## Scripts disponibles

```bash
npm run dev       # Servidor de desarrollo con HMR
npm run build     # Compilación de producción (tsc + vite build)
npm run preview   # Vista previa del build de producción
npm run lint      # ESLint
```

## Estructura del proyecto

```
src/
├── api/
│   └── client.ts          # Instancia Axios + funciones de fetch
├── components/
│   ├── layout/
│   │   ├── Layout.tsx     # Shell con sidebar + Outlet
│   │   └── Sidebar.tsx    # Navegación lateral
│   ├── licitaciones/
│   │   ├── FiltrosBar.tsx        # Formulario de filtros (búsqueda, área, contrato, activas)
│   │   └── LicitacionesTable.tsx # Tabla paginada de resultados
│   └── ui/
│       ├── ErrorMessage.tsx  # Aviso de error genérico
│       ├── KpiCard.tsx       # Tarjeta de métrica para el dashboard
│       └── Spinner.tsx       # Indicador de carga
├── hooks/
│   ├── useComunicaciones.ts  # Query de comunicaciones de una licitación
│   ├── useDashboard.ts       # Query de estadísticas del dashboard
│   ├── useLicitacion.ts      # Query de detalle de una licitación
│   └── useLicitaciones.ts    # Query paginada + query de metadatos (áreas, contratos)
├── pages/
│   ├── DashboardPage.tsx     # KPIs + gráficas + top organismos
│   ├── DetallePage.tsx       # Ficha completa de una licitación + comunicaciones
│   └── LicitacionesPage.tsx  # Listado con filtros y paginación
├── types/
│   └── index.ts             # Interfaces TypeScript (Licitacion, Comunicacion, etc.)
├── utils/
│   └── format.ts            # Helpers de formato (euros, fechas, truncado)
├── App.tsx                  # Definición del árbol de rutas
└── main.tsx                 # Punto de entrada
```

## Rutas

| Ruta | Página | Descripción |
|---|---|---|
| `/` | — | Redirige a `/licitaciones` |
| `/licitaciones` | `LicitacionesPage` | Listado paginado con filtros |
| `/licitaciones/:codigo` | `DetallePage` | Detalle de una licitación (el código puede contener `/` codificado como `%2F`) |
| `/dashboard` | `DashboardPage` | Estadísticas agregadas y gráficas |

## Proxy de desarrollo

Vite redirige automáticamente cualquier petición a `/api/*` hacia `http://127.0.0.1:8000` (definido en `vite.config.ts`). En producción es necesario configurar este proxy en el servidor web (Nginx, Caddy, etc.).

## Comunicación con la API

Toda la comunicación con el backend pasa por `src/api/client.ts`. Las funciones disponibles son:

- `fetchLicitaciones(filtros)` — listado paginado con filtros opcionales
- `fetchLicitacion(codigo)` — detalle completo de una licitación
- `fetchComunicaciones(codigo)` — comunicaciones asociadas a una licitación
- `fetchDashboardStats()` — KPIs y datos de gráficas
- `fetchMeta()` — valores únicos de áreas y tipos de contrato (para los selectores)

Los hooks en `src/hooks/` envuelven estas funciones con TanStack Query para gestionar caché, estados de carga y error.

## Build de producción

```bash
npm run build
```

Genera la carpeta `dist/` con los assets estáticos. Sirve `dist/index.html` como punto de entrada y configura el servidor para redirigir cualquier ruta no encontrada a él (SPA fallback).
