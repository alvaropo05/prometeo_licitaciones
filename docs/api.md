# api.py — Backend FastAPI de Prometeo

## Propósito

Es el punto de entrada del servidor. Expone la base de datos `licitaciones.db` como una API REST consumida por el frontend React. Se arranca con:

```
python -m uvicorn api:app --reload --host 127.0.0.1 --port 8001
```

---

## Dependencias externas

| Librería | Para qué se usa |
|---|---|
| `fastapi` | Framework web para definir rutas HTTP |
| `pydantic` | Validación y serialización de modelos de datos |
| `sqlite3` | Conexión a la base de datos local |
| `asyncio` | Control de concurrencia para la sincronización de correo |
| `base_datos` | Migración del esquema de la BD al arranque |
| `db_log_handler` | Persistir los logs de la aplicación en SQLite |
| `leer_correo_gmail` | Orquestar la descarga y procesado de correos |

---

## Constantes de configuración

```python
DB = Path(__file__).parent / "licitaciones.db"   # ruta a la BD
PORT = 8001                                        # puerto del backend
FRONTEND_PORT = 5173                               # puerto del frontend Vite
MAX_PAGE_SIZE = 200                                # máximo de registros por página
```

`FRONTEND_ORIGINS` lista las URLs del frontend que tienen permiso CORS para llamar a la API.

---

## Modelos Pydantic (tipos de respuesta)

### `LicitacionListItem`
Campos mínimos devueltos en el listado paginado: `codigo`, `descrip`, `organismo`, `imp_euros`, `f_publi`, `f_limite`, `estado`, etc.

### `LicitacionDetail`
Extiende `LicitacionListItem` con todos los campos de detalle: `tema`, `forma`, `garantia`, `plazoejec`, `clasifica`, `webinfo`, etc.

### `Comunicacion`
Una comunicación oficial asociada a una licitación: fechas de publicación, límite y apertura, observaciones e instrucciones para presentar.

### `LicitacionesResponse`
Envoltorio de respuesta paginada: incluye `total`, `page`, `page_size` e `items`.

### `KanbanResponse`
Licitaciones ya agrupadas por estado en cinco listas: `recibida`, `en_analisis`, `en_preparacion`, `presentada`, `cancelada`.

### `DashboardStats`
Estadísticas agregadas: totales, importe, organismos distintos, activas, top-10 por contrato/área/organismo y evolución mensual.

### `SyncStatus`
Estado de la sincronización de correo: `ok | sin_correos | bloqueado | error` con un campo `message` de texto libre.

### `LogEntry`
Una entrada de log: timestamp, nivel, módulo, mensaje y campos opcionales de importación (fichero, filas, cpv).

---

## Flujo de arranque

Al iniciar, FastAPI ejecuta `lifespan()`:

1. Llama a `_ensure_schema()` que:
   - Abre la BD y ejecuta `inicializar_esquema()` (crea/migra tablas).
   - Crea índices sobre las columnas más consultadas (`area`, `contrato`, `f_limite`, `f_publi`).
   - Registra el `DBLogHandler` en el logger raíz para que todos los módulos escriban en la tabla `logs`.

---

## Rutas de la API

### Licitaciones

| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/api/licitaciones` | Listado paginado con filtros y ordenación |
| `GET` | `/api/licitaciones/{codigo}` | Detalle completo de una licitación |
| `PATCH` | `/api/licitaciones/{codigo}/estado` | Cambia el estado de una licitación |
| `GET` | `/api/licitaciones/{codigo}/comunicaciones` | Comunicaciones de una licitación |
| `GET` | `/api/licitaciones/kanban` | Todas las licitaciones agrupadas por estado |
| `GET` | `/api/licitaciones/meta/areas` | Lista de áreas únicas (para el filtro) |
| `GET` | `/api/licitaciones/meta/contratos` | Lista de tipos de contrato únicos (para el filtro) |

> **Importante:** las rutas `/meta/areas`, `/meta/contratos` y `/kanban` están definidas **antes** de `/{codigo}` para que FastAPI no las interprete como un código de licitación.

#### Parámetros de `GET /api/licitaciones`

| Parámetro | Tipo | Por defecto | Descripción |
|---|---|---|---|
| `q` | string | — | Búsqueda en descripción, organismo y código |
| `area` | string | — | Filtro exacto por área |
| `contrato` | string | — | Filtro exacto por tipo de contrato |
| `solo_activas` | bool | `false` | Solo licitaciones con `f_limite >= hoy` |
| `estado` | string | — | Filtro por estado: `recibida`, `en_analisis`, `en_preparacion`, `cancelada`… |
| `page` | int | `1` | Página a devolver |
| `page_size` | int | `50` | Registros por página (máx. 200) |
| `sort_by` | string | `f_publi` | Columna de ordenación |
| `order` | `asc\|desc` | `desc` | Dirección de ordenación |

#### PATCH estado — transiciones válidas

```
recibida → en_analisis, cancelada
en_analisis → en_preparacion, cancelada
en_preparacion → presentada, cancelada
presentada → cancelada
cancelada → recibida
```

Cualquier transición no listada devuelve HTTP 422.

### Dashboard

| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/api/dashboard/stats` | KPIs, top-10 y evolución mensual |

### Logs

| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/api/logs` | Últimas entradas de log (máx. 1000) |

Parámetros opcionales: `nivel` (INFO / WARNING / ERROR) y `limit` (por defecto 200).

### Sincronización

| Método | Ruta | Descripción |
|---|---|---|
| `POST` | `/api/sync` | Lanza la sincronización en background |
| `GET` | `/api/sync/status` | Consulta el estado de la sincronización |

El endpoint `POST /api/sync` responde inmediatamente con `{"status": "ok"}` y ejecuta `_run_sync_background()` como tarea asíncrona. El frontend hace polling a `/api/sync/status` cada 5 segundos hasta recibir un estado diferente de `bloqueado`.

---

## Caché de valores distintos

Las listas de áreas y contratos (usadas para los desplegables del filtro) se calculan con `SELECT DISTINCT` y se guardan en `_DISTINCT_CACHE` durante 300 segundos. Al lanzar una sincronización, la caché se invalida para que los nuevos datos sean visibles en el siguiente refresco.

---

## Seguridad

- `_SORT_COLS` y `_TOP10_COLS` son listas blancas (_allowlists_) que impiden inyección SQL en las cláusulas `ORDER BY` y `GROUP BY`.
- `_build_where()` construye la cláusula `WHERE` usando siempre parámetros `?` vinculados, nunca interpolación directa de strings.

---

## Helpers internos

| Función | Qué hace |
|---|---|
| `_conn()` | Context manager: abre conexión SQLite con `row_factory`, la cierra al salir |
| `_float_or_none(value)` | Convierte string a float aceptando formato español (1.234,56) |
| `_row_to_dict(row)` | Convierte `sqlite3.Row` a dict, normalizando `imp_euros` y booleanos |
| `_top10(conn, col)` | Devuelve el top-10 de una columna por recuento |
| `_build_where(...)` | Construye la cláusula WHERE y la lista de parámetros |
| `_build_order(...)` | Construye ORDER BY validado contra la allowlist |
| `_query_distinct(col)` | SELECT DISTINCT con caché TTL de 300 s |
