# pages/ — Páginas de la aplicación

Cada página es el componente raíz de una ruta. Se montan dentro del `<Outlet>` de `Layout`.

---

## `LicitacionesPage` — `pages/LicitacionesPage.tsx`

Página de listado parametrizada por estado. Se reutiliza para las cuatro secciones del sidebar: Recibidas, En análisis, En preparación y Canceladas.

### Props

| Prop | Tipo | Descripción |
|---|---|---|
| `estado?` | `string` | Estado fijo que filtra las licitaciones mostradas (`recibida`, `en_analisis`, `en_preparacion`, `cancelada`) |

Gestiona el estado de filtros (`filtros: FiltrosState`) localmente y lo pasa hacia abajo:
- `FiltrosBar` — lee y modifica los filtros.
- `LicitacionesTable` — muestra resultados, controla la paginación y ofrece botones de acción por fila.

**Estado inicial (`DEFAULT_FILTROS`):** sin filtros activos, ordenado por `f_publi` descendente, página 1, con `estado` fijo heredado del prop.

Cualquier cambio de filtro resetea a la página 1 y preserva el `estado` fijo. La paginación se maneja por separado (sin reset) via `onPageChange`.

Al cambiar el estado de una licitación (`onMoverEstado`), se usa `useMutation` + `patchEstado` e invalida la caché `['licitaciones']` para que la fila desaparezca automáticamente.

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

---

## `LogsPage` — `pages/LogsPage.tsx`

Visor de logs del sistema con filtro por nivel de severidad.

- Los logs proceden de `DBLogHandler` del backend (sincronización de correo y procesado de XMLs).
- La tabla se refresca automáticamente cada 10 s (controlado en `useLogs`).
- El usuario puede filtrar por INFO, WARNING o ERROR con un `<select>`.
- Las etiquetas de nivel se colorean: azul (INFO), amarillo (WARNING), rojo (ERROR).
