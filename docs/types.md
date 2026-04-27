# types/index.ts — Tipos TypeScript del frontend

## Propósito

Define todas las interfaces TypeScript que describen los datos que fluyen entre el backend (API REST) y el frontend React. Es la única fuente de verdad de la forma de los datos en el cliente; ningún componente debe definir sus propios tipos de dominio.

---

## Interfaces

### `Licitacion`

Representa una licitación pública tal como la devuelve la API.

Los campos sin `?` están siempre presentes (listado paginado y detalle).  
Los campos con `?` solo aparecen en la respuesta del endpoint de detalle (`GET /licitaciones/:codigo`).

| Campo | Tipo | Descripción |
|---|---|---|
| `codigo` | `string` | Identificador único, ej. "2024/001234". Usado en las URLs. |
| `expediente` | `string \| null` | Número de expediente administrativo |
| `descrip` | `string \| null` | Descripción del objeto del contrato |
| `contrato` | `string \| null` | Tipo: "Servicios", "Obras", "Suministros"… |
| `organismo` | `string \| null` | Nombre del organismo convocante |
| `imp_euros` | `number \| null` | Importe en euros sin IVA |
| `area` | `string \| null` | Área temática o sectorial |
| `f_publi` | `string \| null` | Fecha de publicación (YYYY-MM-DD) |
| `f_limite` | `string \| null` | Fecha límite de presentación de ofertas |
| `f_aper` | `string \| null` | Fecha de apertura de plicas |
| `modificada` | `string \| null` | Fecha de publicación de una modificación |
| `ampliada` | `string \| null` | Fecha de ampliación del plazo |
| `enlace` | `string \| null` | URL al anuncio oficial |
| `estado` | `string` | Estado en el tablero Kanban |
| `tema?` | `string \| null` | Tema/materia (solo detalle) |
| `forma?` | `string \| null` | Forma de adjudicación (solo detalle) |
| `garantia?` | `string \| null` | Tipo y cuantía de la garantía (solo detalle) |
| `plazoejec?` | `string \| null` | Plazo de ejecución (solo detalle) |
| `clasifica?` | `string \| null` | Clasificación empresarial requerida (solo detalle) |
| `webinfo?` | `string \| null` | URL a la web informativa del organismo (solo detalle) |

---

### `Comunicacion`

Comunicación o notificación asociada a una licitación.  
Devuelta por `GET /licitaciones/:codigo/comunicaciones`.

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | `number` | Identificador interno |
| `codigo_licitacion` | `string` | Código de la licitación padre |
| `tipo_comunicacion` | `string \| null` | "Anuncio de licitación", "Adjudicación"… |
| `publica` | `string \| null` | Fecha de publicación |
| `limite` | `string \| null` | Nueva fecha límite si la comunicación la modifica |
| `apertura` | `string \| null` | Nueva fecha de apertura si la modifica |
| `observaciones` | `string \| null` | Notas adicionales |
| `info` | `string \| null` | Información principal de la comunicación |
| `info_presentar` | `string \| null` | Instrucciones sobre documentación a presentar |

---

### `LicitacionesResponse`

Respuesta paginada de `GET /licitaciones`.

```ts
{ total: number; page: number; page_size: number; items: Licitacion[] }
```

---

### `DashboardStats`

Estadísticas agregadas de `GET /dashboard/stats`.

| Campo | Descripción |
|---|---|
| `total_licitaciones` | Total en BD |
| `importe_total` | Suma en euros de todos los importes |
| `organismos_distintos` | Número de organismos únicos |
| `activas` | Licitaciones con `f_limite` posterior a hoy |
| `total_comunicaciones` | Total de comunicaciones en BD |
| `por_contrato` | Top 10 tipos de contrato por frecuencia |
| `por_area` | Top 10 áreas por frecuencia |
| `por_mes` | Publicaciones agrupadas por mes (YYYY-MM) |
| `top_organismos` | Top 10 organismos con más licitaciones |

---

### `LogEntry`

Entrada del log de actividad. Devuelta por `GET /logs`.

| Campo | Tipo | Descripción |
|---|---|---|
| `id` | `number` | Identificador interno |
| `timestamp` | `string` | Marca temporal del evento |
| `nivel` | `string` | INFO / WARNING / ERROR |
| `modulo` | `string` | Módulo Python que generó el log |
| `mensaje` | `string` | Texto del evento |
| `nombre_fichero` | `string \| null` | Fichero XML procesado (si aplica) |
| `filas` | `number \| null` | Registros importados del fichero |
| `cpv` | `string \| null` | Código CPV del fichero |

---

### `KanbanData`

Respuesta de `GET /licitaciones/kanban`. Licitaciones agrupadas por estado.

```ts
{ recibida, en_analisis, en_preparacion, presentada, cancelada: Licitacion[] }
```

---

### `FiltrosState`

Estado completo de los filtros de búsqueda. Vive en `LicitacionesPage` y se pasa a `FiltrosBar` y a los hooks de React Query.

| Campo | Tipo | Descripción |
|---|---|---|
| `q` | `string` | Búsqueda libre |
| `area` | `string` | Filtro por área (vacío = todas) |
| `contrato` | `string` | Filtro por tipo (vacío = todos) |
| `solo_activas` | `boolean` | Solo licitaciones con plazo vigente |
| `page` | `number` | Página actual (base 1) |
| `sort_by` | `string` | Columna de ordenación |
| `order` | `'asc' \| 'desc'` | Dirección de ordenación |
| `estado?` | `string` | Filtro fijo por estado; lo fija `LicitacionesPage` según su ruta y el usuario no puede cambiarlo |
