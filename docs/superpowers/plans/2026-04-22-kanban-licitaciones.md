# Tablero Kanban de Licitaciones — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Añadir una página "Tablero" con Kanban de 5 columnas (Recibidas, En análisis, En preparación, Presentada, Canceladas) que permite mover licitaciones entre estados mediante botones.

**Architecture:** Nueva columna `estado` en SQLite con migración automática. Backend FastAPI añade endpoint `GET /api/licitaciones/kanban` (agrupado por estado) y `PATCH /api/licitaciones/{codigo}/estado` (transición validada). Frontend React añade hook `useKanban`, tres componentes (`KanbanPage`, `KanbanColumn`, `KanbanCard`) y una nueva ruta `/tablero`.

**Tech Stack:** Python 3 / FastAPI / SQLite · React 19 / TypeScript / TailwindCSS v4 / @tanstack/react-query v5 / axios / react-router-dom v7

---

## Mapa de ficheros

| Acción | Fichero |
|---|---|
| Modificar | `base_datos.py` |
| Modificar | `api.py` |
| Modificar | `prometeo-react/src/types/index.ts` |
| Modificar | `prometeo-react/src/api/client.ts` |
| Crear | `prometeo-react/src/hooks/useKanban.ts` |
| Crear | `prometeo-react/src/components/kanban/KanbanCard.tsx` |
| Crear | `prometeo-react/src/components/kanban/KanbanColumn.tsx` |
| Crear | `prometeo-react/src/pages/KanbanPage.tsx` |
| Modificar | `prometeo-react/src/App.tsx` |
| Modificar | `prometeo-react/src/components/layout/Sidebar.tsx` |

---

## Task 1: Migración de base de datos — columna `estado`

**Files:**
- Modify: `base_datos.py`

- [ ] **Step 1: Añadir migración de la columna `estado` al final del bloque de migraciones en `base_datos.py`**

Localiza el bloque de migraciones (línea ~158 en adelante) y añade al final, antes del `conn.commit()`:

```python
    # -----------------------------------------------------------------------
    # Migración: columna estado para el tablero Kanban
    # -----------------------------------------------------------------------
    try:
        cursor.execute(
            "ALTER TABLE licitaciones ADD COLUMN estado TEXT NOT NULL DEFAULT 'recibida'"
        )
    except sqlite3.OperationalError:
        pass  # columna ya existe

    cursor.execute("""
        CREATE INDEX IF NOT EXISTS idx_licitaciones_estado
        ON licitaciones (estado)
    """)
```

- [ ] **Step 2: Verificar que la migración se aplica correctamente**

Ejecuta desde el directorio raíz del proyecto:

```bash
python base_datos.py
```

Resultado esperado:
```
Base de datos y tablas creadas/actualizadas exitosamente.
```

Luego verifica la columna:

```bash
python -c "
import sqlite3
conn = sqlite3.connect('licitaciones.db')
cols = [r[1] for r in conn.execute('PRAGMA table_info(licitaciones)').fetchall()]
print('estado' in cols, cols)
conn.close()
"
```

Resultado esperado: `True` seguido de la lista de columnas con `estado` incluida.

- [ ] **Step 3: Verificar que licitaciones existentes tienen valor `recibida`**

```bash
python -c "
import sqlite3
conn = sqlite3.connect('licitaciones.db')
count = conn.execute(\"SELECT COUNT(*) FROM licitaciones WHERE estado != 'recibida'\").fetchone()[0]
print('Filas con estado distinto a recibida:', count)
conn.close()
"
```

Resultado esperado: `Filas con estado distinto a recibida: 0`

- [ ] **Step 4: Commit**

```bash
git add base_datos.py
git commit -m "feat: añadir columna estado a licitaciones para tablero Kanban"
```

---

## Task 2: Backend — modelos, endpoints kanban y PATCH estado

**Files:**
- Modify: `api.py`

- [ ] **Step 1: Añadir `estado` a los modelos Pydantic y permitir PATCH en CORS**

En `api.py`, localiza la clase `LicitacionListItem` y añade el campo `estado`:

```python
class LicitacionListItem(BaseModel):
    """Campos mínimos que se devuelven en el listado paginado."""
    codigo: str
    expediente: str | None = None
    descrip: str | None = None
    contrato: str | None = None
    organismo: str | None = None
    imp_euros: float | None = None
    area: str | None = None
    f_publi: str | None = None
    f_limite: str | None = None
    f_aper: str | None = None
    modificada: str | None = None
    ampliada: str | None = None
    enlace: str | None = None
    estado: str = 'recibida'
```

Localiza el middleware CORS y añade `"PATCH"` a `allow_methods`:

```python
app.add_middleware(
    CORSMiddleware,
    allow_origins=FRONTEND_ORIGINS,
    allow_methods=["GET", "POST", "PATCH"],
    allow_headers=["Content-Type", "Authorization", "Accept"],
)
```

- [ ] **Step 2: Añadir el modelo de request para PATCH y las constantes de transición**

Justo después de la clase `SyncStatus` en la sección de modelos Pydantic, añade:

```python
ESTADOS_VALIDOS = frozenset({
    'recibida', 'en_analisis', 'en_preparacion', 'presentada', 'cancelada'
})

TRANSICIONES_VALIDAS: dict[str, frozenset[str]] = {
    'recibida':       frozenset({'en_analisis', 'cancelada'}),
    'en_analisis':    frozenset({'en_preparacion', 'cancelada'}),
    'en_preparacion': frozenset({'presentada', 'cancelada'}),
    'presentada':     frozenset({'cancelada'}),
    'cancelada':      frozenset(),
}


class EstadoUpdate(BaseModel):
    """Body del PATCH /api/licitaciones/{codigo}/estado."""
    estado: str
```

- [ ] **Step 3: Añadir el tipo de respuesta del endpoint kanban**

Después de `LicitacionesResponse`, añade:

```python
class KanbanResponse(BaseModel):
    """Licitaciones agrupadas por estado para el tablero Kanban."""
    recibida: list[LicitacionListItem] = []
    en_analisis: list[LicitacionListItem] = []
    en_preparacion: list[LicitacionListItem] = []
    presentada: list[LicitacionListItem] = []
    cancelada: list[LicitacionListItem] = []
```

- [ ] **Step 4: Actualizar `_row_to_dict` para incluir `estado` en la SELECT de `_build_where`**

El campo `estado` ya está en la tabla. Solo hay que asegurarse de que la SELECT del listado lo incluya. Localiza en `list_licitaciones` la query y añade `estado` a la lista de columnas:

```python
        rows = conn.execute(
            f"""
            SELECT codigo, expediente, descrip, contrato, organismo, imp_euros,
                   area, f_publi, f_limite, f_aper, modificada, ampliada, enlace, estado
            FROM licitaciones {where}
            {order_clause}
            LIMIT ? OFFSET ?
            """,
            params + [page_size, offset],
        ).fetchall()
```

- [ ] **Step 5: Añadir el endpoint `GET /api/licitaciones/kanban`**

Este endpoint debe colocarse ANTES de `GET /api/licitaciones/{codigo}` para evitar colisión de rutas. Añádelo justo antes del endpoint de detalle:

```python
@app.get("/api/licitaciones/kanban", response_model=KanbanResponse)
def get_kanban():
    """Devuelve todas las licitaciones agrupadas por estado para el tablero Kanban."""
    with _conn() as conn:
        rows = conn.execute(
            """
            SELECT codigo, expediente, descrip, contrato, organismo, imp_euros,
                   area, f_publi, f_limite, f_aper, modificada, ampliada, enlace, estado
            FROM licitaciones
            ORDER BY f_publi DESC NULLS LAST
            """
        ).fetchall()
    grupos: dict[str, list] = {
        'recibida': [], 'en_analisis': [], 'en_preparacion': [],
        'presentada': [], 'cancelada': [],
    }
    for row in rows:
        item = LicitacionListItem(**_row_to_dict(row))
        grupos.get(item.estado, grupos['recibida']).append(item)
    return KanbanResponse(**grupos)
```

- [ ] **Step 6: Añadir el endpoint `PATCH /api/licitaciones/{codigo}/estado`**

Añade este endpoint justo después del anterior:

```python
@app.patch("/api/licitaciones/{codigo}/estado")
def patch_estado(body: EstadoUpdate, codigo: str = FPath(...)):
    """Actualiza el estado de una licitación validando que la transición sea legal."""
    nuevo = body.estado
    if nuevo not in ESTADOS_VALIDOS:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Estado '{nuevo}' no válido. Opciones: {sorted(ESTADOS_VALIDOS)}",
        )
    with _conn() as conn:
        row = conn.execute(
            "SELECT estado FROM licitaciones WHERE codigo = ?", (codigo,)
        ).fetchone()
        if row is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Licitación no encontrada")
        actual = row["estado"] or "recibida"
        if nuevo not in TRANSICIONES_VALIDAS.get(actual, frozenset()):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Transición '{actual}' → '{nuevo}' no permitida",
            )
        conn.execute(
            "UPDATE licitaciones SET estado = ? WHERE codigo = ?", (nuevo, codigo)
        )
        conn.commit()
    return {"estado": nuevo}
```

- [ ] **Step 7: Verificar que el backend arranca sin errores**

```bash
uvicorn api:app --reload --host 127.0.0.1 --port 8001
```

Resultado esperado: `Application startup complete.` sin errores.

- [ ] **Step 8: Probar el endpoint kanban**

Con el servidor arrancado, en otra terminal:

```bash
curl -s http://127.0.0.1:8001/api/licitaciones/kanban | python -m json.tool | head -40
```

Resultado esperado: JSON con claves `recibida`, `en_analisis`, `en_preparacion`, `presentada`, `cancelada`. La mayoría de licitaciones estarán en `recibida`.

- [ ] **Step 9: Probar el endpoint PATCH**

Obtén un código de licitación real de la BD:

```bash
python -c "
import sqlite3
conn = sqlite3.connect('licitaciones.db')
print(conn.execute('SELECT codigo FROM licitaciones LIMIT 1').fetchone()[0])
conn.close()
"
```

Luego prueba la transición (sustituye `TU_CODIGO` por el código obtenido, codificando `/` como `%2F`):

```bash
curl -s -X PATCH "http://127.0.0.1:8001/api/licitaciones/TU_CODIGO/estado" \
  -H "Content-Type: application/json" \
  -d '{"estado": "en_analisis"}'
```

Resultado esperado: `{"estado":"en_analisis"}`

Prueba una transición inválida:

```bash
curl -s -X PATCH "http://127.0.0.1:8001/api/licitaciones/TU_CODIGO/estado" \
  -H "Content-Type: application/json" \
  -d '{"estado": "recibida"}'
```

Resultado esperado: HTTP 422 con mensaje de error descriptivo.

- [ ] **Step 10: Commit**

```bash
git add api.py
git commit -m "feat: añadir endpoints kanban y PATCH estado con validación de transiciones"
```

---

## Task 3: TypeScript — tipos y funciones de API cliente

**Files:**
- Modify: `prometeo-react/src/types/index.ts`
- Modify: `prometeo-react/src/api/client.ts`

- [ ] **Step 1: Añadir `estado` a la interfaz `Licitacion` y el tipo `KanbanData`**

En `prometeo-react/src/types/index.ts`, añade `estado` al interface `Licitacion` (después del campo `enlace`):

```typescript
  /** URL al anuncio oficial en el portal de contratación. */
  enlace: string | null
  /** Estado en el tablero Kanban. */
  estado: string
```

Al final del fichero, añade el nuevo tipo:

```typescript
/**
 * Respuesta del endpoint GET /licitaciones/kanban.
 * Licitaciones agrupadas por estado.
 */
export interface KanbanData {
  recibida: Licitacion[]
  en_analisis: Licitacion[]
  en_preparacion: Licitacion[]
  presentada: Licitacion[]
  cancelada: Licitacion[]
}
```

- [ ] **Step 2: Añadir `fetchKanban` y `patchEstado` al cliente API**

En `prometeo-react/src/api/client.ts`, añade al final del fichero:

```typescript
/**
 * Obtiene todas las licitaciones agrupadas por estado para el tablero Kanban.
 */
export async function fetchKanban(): Promise<KanbanData> {
  const { data } = await api.get<KanbanData>('/licitaciones/kanban')
  return data
}

/**
 * Actualiza el estado de una licitación en el tablero Kanban.
 * El código puede contener barras (ej. "2024/001234"), por eso se codifica.
 */
export async function patchEstado(codigo: string, estado: string): Promise<{ estado: string }> {
  const { data } = await api.patch<{ estado: string }>(
    `/licitaciones/${encodeURIComponent(codigo)}/estado`,
    { estado }
  )
  return data
}
```

Añade `KanbanData` a los imports del fichero (primera línea):

```typescript
import type {
  LicitacionesResponse,
  Licitacion,
  Comunicacion,
  DashboardStats,
  FiltrosState,
  LogEntry,
  KanbanData,
} from '../types'
```

- [ ] **Step 3: Verificar que TypeScript compila sin errores**

```bash
cd prometeo-react
npx tsc --noEmit
```

Resultado esperado: sin output (sin errores).

- [ ] **Step 4: Commit**

```bash
git add prometeo-react/src/types/index.ts prometeo-react/src/api/client.ts
git commit -m "feat: añadir tipos KanbanData y funciones fetchKanban/patchEstado"
```

---

## Task 4: Hook `useKanban`

**Files:**
- Create: `prometeo-react/src/hooks/useKanban.ts`

- [ ] **Step 1: Crear el hook `useKanban.ts`**

Crea el fichero `prometeo-react/src/hooks/useKanban.ts`:

```typescript
import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { fetchKanban, patchEstado } from '../api/client'
import type { KanbanData, Licitacion } from '../types'

const ESTADOS_ORDEN: (keyof KanbanData)[] = [
  'recibida', 'en_analisis', 'en_preparacion', 'presentada', 'cancelada',
]

export function useKanban() {
  const queryClient = useQueryClient()
  const [error, setError] = useState<string | null>(null)

  const query = useQuery({
    queryKey: ['kanban'],
    queryFn: fetchKanban,
    staleTime: 30_000,
  })

  async function moverEstado(codigo: string, nuevoEstado: string) {
    setError(null)

    // Actualización optimista: mueve la tarjeta localmente sin esperar al servidor
    queryClient.setQueryData<KanbanData>(['kanban'], (prev) => {
      if (!prev) return prev
      let tarjeta: Licitacion | undefined

      // Busca y elimina la tarjeta de su columna actual
      const siguiente = { ...prev }
      for (const col of ESTADOS_ORDEN) {
        const idx = siguiente[col].findIndex((l) => l.codigo === codigo)
        if (idx !== -1) {
          tarjeta = { ...siguiente[col][idx], estado: nuevoEstado }
          siguiente[col] = siguiente[col].filter((l) => l.codigo !== codigo)
          break
        }
      }

      if (!tarjeta) return prev

      // Inserta en la columna destino
      const destino = nuevoEstado as keyof KanbanData
      if (destino in siguiente) {
        siguiente[destino] = [tarjeta, ...siguiente[destino]]
      }
      return siguiente
    })

    // Llama al servidor; si falla, revierte invalidando la caché
    try {
      await patchEstado(codigo, nuevoEstado)
    } catch (err) {
      setError('Error al mover la licitación. Por favor, recarga la página.')
      queryClient.invalidateQueries({ queryKey: ['kanban'] })
    }
  }

  return {
    grupos: query.data,
    isLoading: query.isLoading,
    isError: query.isError,
    error,
    moverEstado,
  }
}
```

- [ ] **Step 2: Verificar que TypeScript compila sin errores**

```bash
cd prometeo-react
npx tsc --noEmit
```

Resultado esperado: sin output (sin errores).

- [ ] **Step 3: Commit**

```bash
git add prometeo-react/src/hooks/useKanban.ts
git commit -m "feat: añadir hook useKanban con actualización optimista"
```

---

## Task 5: Componente `KanbanCard`

**Files:**
- Create: `prometeo-react/src/components/kanban/KanbanCard.tsx`

- [ ] **Step 1: Crear el componente `KanbanCard.tsx`**

```typescript
import { useNavigate } from 'react-router-dom'
import type { Licitacion } from '../../types'
import { formatDate, formatEuros } from '../../utils/format'

const SIGUIENTE_ESTADO: Record<string, { estado: string; label: string } | null> = {
  recibida:       { estado: 'en_analisis',    label: '→ En análisis' },
  en_analisis:    { estado: 'en_preparacion', label: '→ En preparación' },
  en_preparacion: { estado: 'presentada',     label: '→ Presentada' },
  presentada:     null,
  cancelada:      null,
}

interface Props {
  licitacion: Licitacion
  onMover: (codigo: string, estado: string) => void
}

export default function KanbanCard({ licitacion: lic, onMover }: Props) {
  const navigate = useNavigate()
  const siguiente = SIGUIENTE_ESTADO[lic.estado]
  const puedeAvanzar = siguiente !== null
  const puedeCancelar = lic.estado !== 'cancelada'

  function handleCardClick() {
    navigate(`/licitaciones/${encodeURIComponent(lic.codigo)}`)
  }

  function handleAvanzar(e: React.MouseEvent) {
    e.stopPropagation()
    if (siguiente) onMover(lic.codigo, siguiente.estado)
  }

  function handleCancelar(e: React.MouseEvent) {
    e.stopPropagation()
    onMover(lic.codigo, 'cancelada')
  }

  return (
    <div
      onClick={handleCardClick}
      className="cursor-pointer rounded-lg border border-gray-200 bg-white p-3 shadow-sm hover:shadow-md transition-shadow"
    >
      <p className="line-clamp-2 text-sm font-medium text-gray-900">
        {lic.descrip ?? 'Sin descripción'}
      </p>
      {lic.organismo && (
        <p className="mt-1 truncate text-xs text-indigo-600">{lic.organismo}</p>
      )}
      <div className="mt-2 flex items-center gap-3 text-xs text-gray-500">
        <span>{formatEuros(lic.imp_euros)}</span>
        {lic.f_limite && (
          <span>Límite: {formatDate(lic.f_limite)}</span>
        )}
      </div>

      {(puedeAvanzar || puedeCancelar) && (
        <div className="mt-3 flex gap-2">
          {puedeAvanzar && (
            <button
              onClick={handleAvanzar}
              className="flex-1 rounded bg-indigo-600 px-2 py-1 text-xs font-medium text-white hover:bg-indigo-700"
            >
              {siguiente!.label}
            </button>
          )}
          {puedeCancelar && (
            <button
              onClick={handleCancelar}
              className="rounded border border-red-300 px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
            >
              ✕ Cancelar
            </button>
          )}
        </div>
      )}
    </div>
  )
}
```

- [ ] **Step 2: Verificar que TypeScript compila sin errores**

```bash
cd prometeo-react
npx tsc --noEmit
```

Resultado esperado: sin output.

- [ ] **Step 3: Commit**

```bash
git add prometeo-react/src/components/kanban/KanbanCard.tsx
git commit -m "feat: añadir componente KanbanCard"
```

---

## Task 6: Componente `KanbanColumn`

**Files:**
- Create: `prometeo-react/src/components/kanban/KanbanColumn.tsx`

- [ ] **Step 1: Crear el componente `KanbanColumn.tsx`**

```typescript
import type { Licitacion } from '../../types'
import KanbanCard from './KanbanCard'

interface Props {
  titulo: string
  colorClase: string
  licitaciones: Licitacion[]
  onMover: (codigo: string, estado: string) => void
}

export default function KanbanColumn({ titulo, colorClase, licitaciones, onMover }: Props) {
  return (
    <div className="flex w-72 shrink-0 flex-col rounded-xl border border-gray-200 bg-gray-50">
      {/* Cabecera */}
      <div className={`flex items-center justify-between rounded-t-xl px-4 py-3 ${colorClase}`}>
        <span className="text-sm font-semibold text-white">{titulo}</span>
        <span className="rounded-full bg-white/20 px-2 py-0.5 text-xs font-bold text-white">
          {licitaciones.length}
        </span>
      </div>

      {/* Tarjetas */}
      <div className="flex flex-col gap-2 overflow-y-auto p-3" style={{ maxHeight: 'calc(100vh - 160px)' }}>
        {licitaciones.length === 0 ? (
          <p className="py-8 text-center text-xs text-gray-400">Sin licitaciones</p>
        ) : (
          licitaciones.map((lic) => (
            <KanbanCard key={lic.codigo} licitacion={lic} onMover={onMover} />
          ))
        )}
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Verificar que TypeScript compila sin errores**

```bash
cd prometeo-react
npx tsc --noEmit
```

Resultado esperado: sin output.

- [ ] **Step 3: Commit**

```bash
git add prometeo-react/src/components/kanban/KanbanColumn.tsx
git commit -m "feat: añadir componente KanbanColumn"
```

---

## Task 7: Página `KanbanPage`

**Files:**
- Create: `prometeo-react/src/pages/KanbanPage.tsx`

- [ ] **Step 1: Crear la página `KanbanPage.tsx`**

Nota: el `<main>` del Layout usa `overflow-y-auto`, por lo que no usamos `h-full`. Las columnas tienen altura máxima con `calc(100vh - 160px)` para tener scroll independiente sin depender de la altura del padre.

```typescript
import { useKanban } from '../hooks/useKanban'
import KanbanColumn from '../components/kanban/KanbanColumn'
import Spinner from '../components/ui/Spinner'
import ErrorMessage from '../components/ui/ErrorMessage'

const COLUMNAS = [
  { key: 'recibida'       as const, titulo: 'Recibidas',       colorClase: 'bg-gray-500'   },
  { key: 'en_analisis'    as const, titulo: 'En análisis',     colorClase: 'bg-blue-600'   },
  { key: 'en_preparacion' as const, titulo: 'En preparación',  colorClase: 'bg-orange-500' },
  { key: 'presentada'     as const, titulo: 'Presentada',      colorClase: 'bg-green-600'  },
  { key: 'cancelada'      as const, titulo: 'Canceladas',      colorClase: 'bg-red-600'    },
]

export default function KanbanPage() {
  const { grupos, isLoading, isError, error, moverEstado } = useKanban()

  if (isLoading) return <Spinner />
  if (isError) return <ErrorMessage message="Error al cargar el tablero" />

  return (
    <div>
      <h1 className="mb-4 text-xl font-bold text-gray-900">Tablero</h1>

      {error && (
        <div className="mb-3 rounded-md bg-red-50 border border-red-200 px-4 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="flex gap-4 overflow-x-auto pb-4">
        {COLUMNAS.map(({ key, titulo, colorClase }) => (
          <KanbanColumn
            key={key}
            titulo={titulo}
            colorClase={colorClase}
            licitaciones={grupos?.[key] ?? []}
            onMover={moverEstado}
          />
        ))}
      </div>
    </div>
  )
}
```

- [ ] **Step 2: Verificar que TypeScript compila sin errores**

```bash
cd prometeo-react
npx tsc --noEmit
```

Resultado esperado: sin output.

- [ ] **Step 3: Commit**

```bash
git add prometeo-react/src/pages/KanbanPage.tsx
git commit -m "feat: añadir página KanbanPage"
```

---

## Task 8: Routing y sidebar

**Files:**
- Modify: `prometeo-react/src/App.tsx`
- Modify: `prometeo-react/src/components/layout/Sidebar.tsx`

- [ ] **Step 1: Añadir la ruta `/tablero` en `App.tsx`**

Añade el import de `KanbanPage` al inicio del fichero, junto al resto de imports de páginas:

```typescript
import KanbanPage from './pages/KanbanPage'
```

Añade la nueva ruta dentro del bloque `<Route path="/" element={<Layout />}>`:

```tsx
<Route path="tablero" element={<KanbanPage />} />
```

El bloque de rutas completo quedará así:

```tsx
  return (
    <Routes>
      <Route path="/" element={<Layout />}>
        <Route index element={<Navigate to="/licitaciones" replace />} />
        <Route path="licitaciones" element={<LicitacionesPage />} />
        <Route path="licitaciones/:codigo" element={<DetallePage />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="logs" element={<LogsPage />} />
        <Route path="tablero" element={<KanbanPage />} />
      </Route>
    </Routes>
  )
```

- [ ] **Step 2: Añadir el enlace "Tablero" en `Sidebar.tsx`**

Localiza el array `links` y añade la entrada de Tablero:

```typescript
const links = [
  { to: '/dashboard',  label: 'Dashboard'   },
  { to: '/licitaciones', label: 'Licitaciones' },
  { to: '/tablero',    label: 'Tablero'      },
  { to: '/logs',       label: 'Logs'         },
]
```

- [ ] **Step 3: Verificar que TypeScript compila sin errores**

```bash
cd prometeo-react
npx tsc --noEmit
```

Resultado esperado: sin output.

- [ ] **Step 4: Arrancar el frontend y verificar visualmente**

Con el backend ya corriendo (`uvicorn api:app --reload --host 127.0.0.1 --port 8001`):

```bash
cd prometeo-react
npm run dev
```

Abre `http://localhost:5173` en el navegador y verifica:

1. El sidebar muestra el enlace "Tablero"
2. Al hacer clic en "Tablero", se carga la página con 5 columnas
3. Las licitaciones aparecen en la columna "Recibidas"
4. Los botones de avance y cancelar aparecen en cada tarjeta
5. Al pulsar "→ En análisis", la tarjeta se mueve instantáneamente a esa columna
6. Al pulsar "✕ Cancelar", la tarjeta se mueve a "Canceladas"
7. Al hacer clic en una tarjeta (fuera de los botones), navega al detalle de la licitación
8. El botón "← Volver" del detalle regresa al tablero

- [ ] **Step 5: Commit final**

```bash
git add prometeo-react/src/App.tsx prometeo-react/src/components/layout/Sidebar.tsx
git commit -m "feat: añadir ruta /tablero y enlace en sidebar"
```
