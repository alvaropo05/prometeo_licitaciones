# pages/ — Páginas de la aplicación

Cada página es el componente raíz de una ruta. Se montan dentro del `<Outlet>` de `Layout`.

---

## `LicitacionesPage` — `pages/LicitacionesPage.tsx`

Página principal del listado de licitaciones públicas.

Gestiona el estado de filtros (`filtros: FiltrosState`) localmente y lo pasa hacia abajo:
- `FiltrosBar` — lee y modifica los filtros.
- `LicitacionesTable` — muestra resultados y controla la paginación.

**Estado inicial (`DEFAULT_FILTROS`):** sin filtros activos, ordenado por `f_publi` descendente, página 1.

Cualquier cambio de filtro resetea a la página 1 para evitar que el usuario quede en una página que ya no existe. La paginación se maneja por separado (sin reset) via `onPageChange`.

---

## `DetallePage` — `pages/DetallePage.tsx`

Página de detalle de una licitación individual.

- Extrae `codigo` de los params de la URL (`/licitaciones/:codigo`).
- Lanza en paralelo `useLicitacion` y `useComunicaciones`.

**Estructura:**
1. Botón "← Volver" (`navigate(-1)`).
2. Fila de KPIs: importe, fecha límite, fecha apertura.
3. Cabecera: descripción, código, expediente, organismo, enlace oficial.
4. Acordeón `<details>` "Ver todos los campos" — componente `AllFields`.
5. Sección de comunicaciones — lista de `ComunicacionCard`.

### Componente interno `AllFields`

Itera `FIELD_LABELS` para mostrar etiquetas legibles de cada campo de la licitación. Filtra valores nulos, vacíos o con valores "vacíos semánticos" (`'0'`, `'false'`) para no mostrar filas inútiles.

### Componente interno `ComunicacionCard`

Tarjeta colapsable `<details>/<summary>` para una comunicación individual. Solo muestra los campos que tienen valor.

---

## `DashboardPage` — `pages/DashboardPage.tsx`

Página de estadísticas agregadas de las licitaciones.

**Estructura:**
1. **Fila de KPIs** — total licitaciones, comunicaciones, organismos, activas.
2. **Gráficas de barras horizontales** (`layout="vertical"`) — top 10 por tipo de contrato y por área. Se usa `layout="vertical"` porque los nombres de categorías son largos; `truncate()` los recorta a 30 caracteres para que quepan en el eje Y.
3. **Gráfica de línea** (`type="monotone"`) — publicaciones por mes.
4. **Tabla de top 10 organismos** — ranking por número de licitaciones.

Todas las gráficas usan `ResponsiveContainer` para adaptarse al ancho del contenedor sin necesidad de fijar píxeles.

---

## `KanbanPage` — `pages/KanbanPage.tsx`

Tablero Kanban para gestionar el ciclo de vida de las licitaciones.

Delega toda la lógica en el hook `useKanban`. Renderiza las columnas a partir del array `COLUMNAS`:

| Clave | Título | Color |
|---|---|---|
| `recibida` | Recibidas | Gris |
| `en_analisis` | En análisis | Azul |
| `en_preparacion` | En preparación | Naranja |
| `presentada` | Presentada | Verde |
| `cancelada` | Canceladas | Rojo |

Si `useKanban` devuelve un error de PATCH, se muestra un banner rojo encima del tablero.

---

## `LogsPage` — `pages/LogsPage.tsx`

Visor de logs del sistema con filtro por nivel de severidad.

- Los logs proceden de `DBLogHandler` del backend (sincronización de correo y procesado de XMLs).
- La tabla se refresca automáticamente cada 10 s (controlado en `useLogs`).
- El usuario puede filtrar por INFO, WARNING o ERROR con un `<select>`.
- Las etiquetas de nivel se colorean: azul (INFO), amarillo (WARNING), rojo (ERROR).
