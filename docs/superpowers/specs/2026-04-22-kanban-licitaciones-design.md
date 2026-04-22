# Tablero Kanban de Licitaciones

**Fecha:** 2026-04-22  
**Estado:** Aprobado

## Resumen

Añadir una página nueva "Tablero" al sistema Prometeo que organiza las licitaciones en un tablero Kanban de 5 columnas según su estado de seguimiento. Las licitaciones nuevas entran automáticamente en "Recibidas" y pueden avanzar mediante botones en cada tarjeta.

## Estados y transiciones

| Estado | Valor BD | Transición válida |
|---|---|---|
| Recibidas | `recibida` | → `en_analisis` |
| En análisis | `en_analisis` | → `en_preparacion` |
| En preparación | `en_preparacion` | → `presentada` |
| Presentada | `presentada` | — |
| Canceladas | `cancelada` | — |

Cualquier estado puede transicionar a `cancelada`. No hay transiciones hacia atrás.

## Base de datos

### Migración en `base_datos.py`

Nueva columna en `licitaciones`:

```sql
ALTER TABLE licitaciones ADD COLUMN estado TEXT DEFAULT 'recibida'
    CHECK (estado IN ('recibida','en_analisis','en_preparacion','presentada','cancelada'))
```

Se añade via el bloque de migraciones existente (mismo patrón `try/except OperationalError`). Las licitaciones ya existentes quedan en `'recibida'` por el DEFAULT de SQLite.

Nuevo índice:

```sql
CREATE INDEX IF NOT EXISTS idx_licitaciones_estado ON licitaciones (estado)
```

### Asignación automática al insertar

En `insertar_datos.py`, las inserciones nuevas ya recibirán `'recibida'` por el DEFAULT de la columna. No requiere cambios en la lógica de inserción.

## Backend (api.py)

### Modelos actualizados

`LicitacionListItem` y `LicitacionDetail` añaden:
```python
estado: str = 'recibida'
```

### Nuevo endpoint

```
PATCH /api/licitaciones/{codigo}/estado
```

**Body:**
```json
{ "estado": "en_analisis" }
```

**Lógica de validación de transiciones:**
```python
TRANSICIONES_VALIDAS = {
    'recibida':       {'en_analisis', 'cancelada'},
    'en_analisis':    {'en_preparacion', 'cancelada'},
    'en_preparacion': {'presentada', 'cancelada'},
    'presentada':     {'cancelada'},
    'cancelada':      set(),
}
```

Si la transición no es válida → HTTP 422 con mensaje descriptivo.  
Si el código no existe → HTTP 404.  
Si la transición es válida → actualiza la BD y devuelve `{ "estado": nuevo_estado }`.

### Nuevo endpoint de listado por estado

```
GET /api/licitaciones/kanban
```

Devuelve todas las licitaciones agrupadas por estado:
```json
{
  "recibida": [...],
  "en_analisis": [...],
  "en_preparacion": [...],
  "presentada": [...],
  "cancelada": [...]
}
```

Cada ítem incluye los mismos campos que `LicitacionListItem` más el campo `estado`.

## Frontend (prometeo-react)

### Nuevos ficheros

```
src/
  pages/
    KanbanPage.tsx              — Página principal del tablero
  components/
    kanban/
      KanbanColumn.tsx          — Una columna del tablero
      KanbanCard.tsx            — Una tarjeta de licitación
  hooks/
    useKanban.ts                — Carga datos y expone moverEstado()
```

### Modificaciones a ficheros existentes

- `src/types/index.ts` — añadir `estado` a `Licitacion` y nuevo tipo `KanbanData`
- `src/api/client.ts` — añadir `fetchKanban()` y `patchEstado(codigo, estado)`
- `src/App.tsx` — nueva ruta `/tablero`
- `src/components/layout/Sidebar.tsx` — nuevo enlace "Tablero"

### `useKanban.ts`

- Llama a `GET /api/licitaciones/kanban` al montar
- Expone `grupos: Record<string, Licitacion[]>` y `moverEstado(codigo, nuevoEstado)`
- `moverEstado` actualiza optimistamente el estado local (mueve la tarjeta de columna inmediatamente) y luego llama a `PATCH /api/licitaciones/{codigo}/estado`; si falla, revierte

### `KanbanPage.tsx`

- Layout: fila horizontal de 5 columnas con `overflow-x-auto` en el contenedor
- Cada columna tiene scroll vertical propio (`overflow-y-auto`, altura fija relativa a la pantalla)
- Pasa a cada `KanbanColumn` su lista de licitaciones y el callback `moverEstado`

### `KanbanColumn.tsx`

Props: `titulo`, `color`, `licitaciones[]`, `onMover(codigo, estado)`

Cabecera con color distintivo y badge con el conteo de tarjetas:

| Columna | Color cabecera |
|---|---|
| Recibidas | Gris (`gray-500`) |
| En análisis | Azul (`blue-600`) |
| En preparación | Naranja (`orange-500`) |
| Presentada | Verde (`green-600`) |
| Canceladas | Rojo (`red-600`) |

### `KanbanCard.tsx`

Muestra:
- Descripción (2 líneas, `line-clamp-2`)
- Organismo (1 línea, truncada)
- Importe formateado + fecha límite
- **Botón avanzar**: texto dinámico según estado actual (ej. "→ En análisis"), oculto en columna Presentada y Canceladas
- **Botón cancelar**: texto "✕ Cancelar", visible en todas las columnas excepto Canceladas

Clic en la tarjeta (fuera de los botones) → navega a `/licitaciones/:codigo`.

## Flujo de datos

```
KanbanPage
  └── useKanban (GET /api/licitaciones/kanban)
        └── grupos: { recibida: [], en_analisis: [], ... }
  └── KanbanColumn × 5
        └── KanbanCard × N
              ├── onClick → navigate(/licitaciones/:codigo)
              ├── onAvanzar → useKanban.moverEstado(codigo, siguiente)
              └── onCancelar → useKanban.moverEstado(codigo, 'cancelada')
```

## Consideraciones

- **Rendimiento**: con miles de licitaciones en "Recibidas", la columna puede ser lenta. Aceptable por ahora; se puede añadir paginación por columna en el futuro sin cambiar la API (añadiendo `?estado=recibida&page=1` al endpoint de listado existente).
- **Sin drag & drop**: movimiento exclusivamente por botones, más simple y accesible.
- **Estado en URL**: no se persiste el scroll o filtros del tablero en la URL (fuera de scope).
