# hooks/ — Hooks de React Query

## Propósito

Cada hook encapsula una query de TanStack React Query para un endpoint concreto. Ningún componente llama directamente a `client.ts`; siempre usa estos hooks. Esto centraliza la configuración de caché y separa la lógica de datos de la presentación.

---

## `useLicitaciones(filtros)` — `hooks/useLicitaciones.ts`

Lista paginada de licitaciones según los filtros activos.

- `queryKey: ['licitaciones', filtros]` — React Query relanza la petición automáticamente cada vez que cambia cualquier campo de `filtros`.
- `keepPreviousData` — mientras se carga la nueva página, se mantienen visibles los datos anteriores (evita el flash de pantalla vacía).
- `staleTime: 60_000` — los datos se consideran frescos 60 s; navegar entre páginas no repite la petición.

**Devuelve:** objeto React Query con `data: LicitacionesResponse`, `isLoading`, `isError`.

---

## `useMeta()` — `hooks/useLicitaciones.ts`

Valores únicos de áreas y tipos de contrato para poblar los `<select>` de `FiltrosBar`.

- `staleTime: 5 * 60_000` — 5 minutos, porque estas listas cambian muy raramente.

**Devuelve:** objeto React Query con `data: { areas, contratos }`.

---

## `useLicitacion(codigo)` — `hooks/useLicitacion.ts`

Detalle completo de una licitación.

- `enabled: !!codigo` — no lanza la petición si `codigo` es cadena vacía (caso en que `useParams` devuelve `undefined` antes de montar).
- `staleTime: 60_000` — volver atrás y regresar al detalle no repite la petición.

**Parámetros:**

| Parámetro | Tipo | Descripción |
|---|---|---|
| `codigo` | `string` | Código de la licitación extraído de la URL (`:codigo`) |

**Devuelve:** objeto React Query con `data: Licitacion`, `isLoading`, `isError`.

---

## `useComunicaciones(codigo)` — `hooks/useComunicaciones.ts`

Comunicaciones asociadas a una licitación.

- `enabled: !!codigo` — igual que `useLicitacion`.
- `staleTime: 60_000`.

**Devuelve:** objeto React Query con `data: Comunicacion[]` (puede ser array vacío).

---

## `useDashboard()` — `hooks/useDashboard.ts`

Estadísticas agregadas para el dashboard.

- `staleTime: 60_000` — los KPIs del dashboard no necesitan refrescarse en cada navegación.

**Devuelve:** objeto React Query con `data: DashboardStats`, `isLoading`, `isError`.

---

## `useKanban()` — `hooks/useKanban.ts`

Lógica completa del tablero Kanban: obtiene datos y gestiona los cambios de estado con **actualización optimista**.

- `queryKey: ['kanban']`, `staleTime: 30_000`.

### `moverEstado(codigo, nuevoEstado)`

Mueve una licitación de columna:

1. **Actualización optimista** — modifica la caché local (`setQueryData`) de inmediato para que la tarjeta se mueva sin esperar al servidor.
2. Lanza `PATCH /licitaciones/:codigo/estado` al backend.
3. Si el PATCH falla, invalida la query para que React Query recargue el estado real desde el servidor y muestra un mensaje de error.

**Devuelve:**

| Campo | Tipo | Descripción |
|---|---|---|
| `grupos` | `KanbanData \| undefined` | Licitaciones agrupadas por estado |
| `isLoading` | `boolean` | Carga inicial |
| `isError` | `boolean` | Error de red |
| `error` | `string \| null` | Mensaje de error del PATCH (si lo hay) |
| `moverEstado` | `function` | Callback para cambiar el estado de una tarjeta |

---

## `useLogs(nivel?)` — `hooks/useLogs.ts`

Entradas del log del sistema con filtro opcional por severidad.

- `refetchInterval: 10_000` — la tabla de logs se refresca automáticamente cada 10 s para mostrar actividad reciente.

**Parámetros:**

| Parámetro | Tipo | Descripción |
|---|---|---|
| `nivel` | `string \| undefined` | INFO, WARNING o ERROR. Si es `undefined`, devuelve todos |

**Devuelve:** objeto React Query con `data: LogEntry[]`, `isLoading`, `isError`.
