# Refactor Código Espagueti — Prometeo Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Eliminar las 7 duplicaciones y acoplamientos identificados en el análisis de código espagueti, dejando el proyecto mantenible sin cambiar ningún comportamiento visible.

**Architecture:** Seis tareas independientes agrupadas en backend (Tareas 1–3) y frontend (Tareas 4–6). Cada tarea toca un conjunto distinto de archivos y puede verificarse de forma aislada. No se añade ninguna funcionalidad nueva.

**Tech Stack:** Python 3.11 + FastAPI + SQLite (backend); React 18 + TypeScript + TanStack Query v5 + Vite (frontend).

---

## Mapa de archivos

| Tarea | Crea | Modifica | Elimina |
|---|---|---|---|
| 1 | `utils.py` | `insertar_datos.py`, `api.py` | — |
| 2 | — | `db.py`, `api.py` | — |
| 3 | — | `api.py` | — |
| 4 | `src/components/ui/FiltrosComunes.tsx` | `src/components/licitaciones/FiltrosBar.tsx`, `src/pages/KanbanPage.tsx` | `src/components/kanban/KanbanFiltros.tsx` |
| 5 | `src/hooks/useSyncOrchestrator.ts` | `src/App.tsx` | — |
| 6 | — | `src/hooks/useKanban.ts` | — |

---

## Tarea 1 — Unificar `_float_or_none` / `_corregir_float` en `utils.py`

**Problema:** La conversión de float con formato español (1.234,56) está implementada dos veces:
- `api.py:225` — `_float_or_none()` (robusta, maneja None/int/float)
- `insertar_datos.py:47` — `_corregir_float()` (solo strings, lanza ValueError)

**Archivos:**
- Crea: `utils.py`
- Modifica: `insertar_datos.py:47-55` (elimina `_corregir_float`, importa de utils)
- Modifica: `api.py:225-241` (elimina `_float_or_none`, importa de utils)

- [ ] **Paso 1.1 — Crear `utils.py`**

```python
# utils.py
"""Utilidades compartidas entre módulos del backend."""


def float_or_none(value) -> float | None:
    """Convierte a float manejando el formato numérico español (1.234,56 → 1234.56).

    Devuelve None si el valor es None, vacío o no parseable.
    Acepta int, float y str como entrada.
    """
    if value is None:
        return None
    if isinstance(value, (int, float)):
        return float(value)
    try:
        clean = str(value).strip().replace(".", "").replace(",", ".")
        return float(clean)
    except (ValueError, TypeError):
        return None
```

- [ ] **Paso 1.2 — Actualizar `insertar_datos.py`**

Elimina `_corregir_float` (líneas 47-55) y añade el import en la sección de imports (tras `from db import ...`):

```python
from utils import float_or_none
```

Luego en `normalizar_campos` (línea 95-100), sustituye el bloque del try/except:

```python
        if nombre in CAMPOS_FLOAT:
            try:
                valor = _corregir_float(valor)
            except ValueError:
                logger.warning("[NORM] %s: '%s' no es numérico (%r), se guarda None", codigo, nombre, valor)
                valor = None
```

por:

```python
        if nombre in CAMPOS_FLOAT:
            converted = float_or_none(valor)
            if converted is None:
                logger.warning("[NORM] %s: '%s' no es numérico (%r), se guarda None", codigo, nombre, valor)
            valor = converted
```

- [ ] **Paso 1.3 — Actualizar `api.py`**

Añade el import de `utils` en la sección de imports locales de `api.py` (junto a `from base_datos import ...`):

```python
from utils import float_or_none
```

Elimina la función `_float_or_none` completa (líneas 225-241 de api.py):

```python
def _float_or_none(value) -> float | None:
    ...  # eliminar todo el bloque
```

En `_row_to_dict` (línea 248), el uso ya llama a `_float_or_none` — renómbralo:

```python
def _row_to_dict(row: sqlite3.Row) -> dict:
    """Convierte una fila SQLite en un dict listo para Pydantic."""
    d = dict(row)
    if "imp_euros" in d:
        d["imp_euros"] = float_or_none(d["imp_euros"])
    for col in ("modificada", "ampliada"):
        if col in d and isinstance(d[col], int):
            d[col] = str(d[col])
    return d
```

- [ ] **Paso 1.4 — Verificar**

```bash
cd /c/Users/alvar/OneDrive/Escritorio/prometeo_licitaciones-main
python -c "from utils import float_or_none; assert float_or_none('1.234,56') == 1234.56; assert float_or_none(None) is None; assert float_or_none(42) == 42.0; print('OK')"
python -c "import api; print('api OK')"
python -c "import insertar_datos; print('insertar_datos OK')"
```

Salida esperada:
```
OK
api OK
insertar_datos OK
```

- [ ] **Paso 1.5 — Commit**

```bash
git add utils.py insertar_datos.py api.py
git commit -m "refactor: centralizar float_or_none en utils.py"
```

---

## Tarea 2 — Unificar context managers SQLite (`_conn` / `_db`)

**Problema:** Dos context managers casi duplicados:
- `api.py:214` — `_conn()`: sets `row_factory=sqlite3.Row`, sin auto-commit
- `db.py:33` — `_db()`: sin row_factory, con auto-commit/rollback

**Solución:** Añadir `open_conn()` en `db.py` (igual que `_conn()` de api.py) y que api.py lo importe en lugar de definir el suyo.

**Archivos:**
- Modifica: `db.py` (añadir `open_conn`)
- Modifica: `api.py` (eliminar `_conn`, importar `open_conn` de db)

- [ ] **Paso 2.1 — Añadir `open_conn` en `db.py`**

Añade tras el bloque de `_db()` (después de la línea 43):

```python
@contextmanager
def open_conn(path: str | None = None):
    """Context manager para consultas con acceso por nombre de columna.

    Usa row_factory=sqlite3.Row. No hace commit automático; el llamador
    es responsable de hacer conn.commit() si escribe datos.
    """
    conn = sqlite3.connect(path or DB)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
    finally:
        conn.close()
```

- [ ] **Paso 2.2 — Actualizar `api.py`**

En la sección de imports locales de `api.py`, añade `open_conn` al import de `db`:

```python
from db import open_conn
```

Elimina la función `_conn()` completa de `api.py` (líneas 214-222):

```python
@contextmanager
def _conn():
    ...  # eliminar todo el bloque
```

Reemplaza **todas** las ocurrencias de `with _conn() as conn:` en api.py por `with open_conn() as conn:`.

Hay 7 usos (en `list_licitaciones`, `get_comunicaciones`, `get_kanban`, `patch_estado`, `get_licitacion`, `dashboard_stats`, `get_logs`, `_query_distinct`). Usa buscar y reemplazar: cambia `_conn()` → `open_conn()` en todo el archivo.

- [ ] **Paso 2.3 — Verificar**

```bash
python -c "import api; print('api OK')"
python -c "from db import open_conn; print('open_conn OK')"
```

Llama a un endpoint del backend en ejecución para confirmar que responde:

```bash
curl -s http://127.0.0.1:8001/api/licitaciones/meta/areas | python -c "import sys,json; d=json.load(sys.stdin); print('areas:', len(d['areas']))"
```

- [ ] **Paso 2.4 — Commit**

```bash
git add db.py api.py
git commit -m "refactor: unificar context managers SQLite en db.open_conn"
```

---

## Tarea 3 — Extraer constante `_LIST_COLS` para eliminar SELECT duplicado

**Problema:** La misma lista de 14 columnas de `licitaciones` aparece literalmente copiada en `list_licitaciones` (api.py:362) y en `get_kanban` (api.py:395).

**Archivos:**
- Modifica: `api.py`

- [ ] **Paso 3.1 — Añadir constante en `api.py`**

Añade justo antes de la sección de rutas (en torno a la línea 328, antes del primer `@app.get`):

```python
# Columnas devueltas en el listado y en el kanban (no incluye campos de detalle).
_LIST_COLS = """
    codigo, expediente, descrip, contrato, organismo, imp_euros,
    area, f_publi, f_limite, f_aper, modificada, ampliada, enlace, estado
"""
```

- [ ] **Paso 3.2 — Usar `_LIST_COLS` en `list_licitaciones`**

Sustituye el SELECT literal de `list_licitaciones` (api.py ~362-363):

```python
        rows = conn.execute(
            f"""
            SELECT {_LIST_COLS}
            FROM licitaciones {where}
            {order_clause}
            LIMIT ? OFFSET ?
            """,
            params + [page_size, offset],
        ).fetchall()
```

- [ ] **Paso 3.3 — Usar `_LIST_COLS` en `get_kanban`**

Sustituye el SELECT literal de `get_kanban` (api.py ~393-399):

```python
        rows = conn.execute(
            f"SELECT {_LIST_COLS} FROM licitaciones ORDER BY f_publi DESC NULLS LAST"
        ).fetchall()
```

- [ ] **Paso 3.4 — Verificar**

```bash
python -c "import api; print('api OK')"
curl -s "http://127.0.0.1:8001/api/licitaciones?page_size=1" | python -c "import sys,json; d=json.load(sys.stdin); print('total:', d['total'], '| campos:', list(d['items'][0].keys()))"
curl -s "http://127.0.0.1:8001/api/licitaciones/kanban" | python -c "import sys,json; d=json.load(sys.stdin); print('recibidas:', len(d['recibida']))"
```

- [ ] **Paso 3.5 — Commit**

```bash
git add api.py
git commit -m "refactor: extraer _LIST_COLS para eliminar SELECT duplicado"
```

---

## Tarea 4 — Componente compartido `FiltrosComunes` (eliminar duplicación FiltrosBar/KanbanFiltros)

**Problema:** `FiltrosBar.tsx` y `KanbanFiltros.tsx` son prácticamente idénticos: misma UI, mismo debounce de 300 ms, mismos 4 controles. Cualquier cambio de estilo o lógica debe aplicarse en dos sitios.

**Solución:** Crear `FiltrosComunes.tsx` con la UI y el debounce. `FiltrosBar` se convierte en un wrapper de 6 líneas. `KanbanFiltros.tsx` se elimina y `KanbanPage` usa `FiltrosComunes` directamente.

**Archivos:**
- Crea: `src/components/ui/FiltrosComunes.tsx`
- Modifica: `src/components/licitaciones/FiltrosBar.tsx`
- Modifica: `src/pages/KanbanPage.tsx`
- Elimina: `src/components/kanban/KanbanFiltros.tsx`

- [ ] **Paso 4.1 — Crear `FiltrosComunes.tsx`**

```tsx
// src/components/ui/FiltrosComunes.tsx
import { useEffect, useRef, useState } from 'react'

const DEBOUNCE_MS = 300

export interface FiltrosBase {
  q: string
  area: string
  contrato: string
  solo_activas: boolean
}

interface Props {
  filtros: FiltrosBase
  onChange: (next: FiltrosBase) => void
  areas: string[]
  contratos: string[]
}

export default function FiltrosComunes({ filtros, onChange, areas, contratos }: Props) {
  const [localQ, setLocalQ] = useState(filtros.q)
  const filtrosRef = useRef(filtros)
  filtrosRef.current = filtros

  useEffect(() => {
    const timer = setTimeout(() => {
      if (localQ !== filtrosRef.current.q) {
        onChange({ ...filtrosRef.current, q: localQ })
      }
    }, DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [localQ, onChange])

  return (
    <div className="mb-4 flex flex-wrap items-center gap-3 rounded-lg border border-gray-200 bg-white p-4">
      <input
        type="text"
        placeholder="Buscar por descripcion, organismo o codigo..."
        value={localQ}
        onChange={(e) => setLocalQ(e.target.value)}
        className="min-w-64 flex-1 rounded-md border border-gray-300 px-3 py-2 text-sm outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400"
      />

      <select
        value={filtros.area}
        onChange={(e) => onChange({ ...filtros, area: e.target.value })}
        className="rounded-md border border-gray-300 px-3 py-2 text-sm outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400"
      >
        <option value="">Todas las areas</option>
        {areas.map((a) => <option key={a} value={a}>{a}</option>)}
      </select>

      <select
        value={filtros.contrato}
        onChange={(e) => onChange({ ...filtros, contrato: e.target.value })}
        className="rounded-md border border-gray-300 px-3 py-2 text-sm outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400"
      >
        <option value="">Todos los tipos</option>
        {contratos.map((c) => <option key={c} value={c}>{c}</option>)}
      </select>

      <label className="flex cursor-pointer items-center gap-2 text-sm text-gray-700">
        <input
          type="checkbox"
          checked={filtros.solo_activas}
          onChange={(e) => onChange({ ...filtros, solo_activas: e.target.checked })}
          className="h-4 w-4 rounded border-gray-300 accent-indigo-600"
        />
        Solo activas
      </label>
    </div>
  )
}
```

- [ ] **Paso 4.2 — Refactorizar `FiltrosBar.tsx`**

Reemplaza el contenido completo del archivo:

```tsx
// src/components/licitaciones/FiltrosBar.tsx
import { useCallback } from 'react'
import FiltrosComunes, { type FiltrosBase } from '../ui/FiltrosComunes'
import type { FiltrosState } from '../../types'

interface FiltrosBarProps {
  filtros: FiltrosState
  onChange: (next: FiltrosState) => void
  areas: string[]
  contratos: string[]
}

export default function FiltrosBar({ filtros, onChange, areas, contratos }: FiltrosBarProps) {
  const base: FiltrosBase = {
    q: filtros.q,
    area: filtros.area,
    contrato: filtros.contrato,
    solo_activas: filtros.solo_activas,
  }

  const handleChange = useCallback(
    (next: FiltrosBase) => onChange({ ...filtros, ...next, page: 1 }),
    [filtros, onChange],
  )

  return (
    <FiltrosComunes
      filtros={base}
      onChange={handleChange}
      areas={areas}
      contratos={contratos}
    />
  )
}
```

- [ ] **Paso 4.3 — Actualizar `KanbanPage.tsx` para usar `FiltrosComunes` directamente**

Reemplaza el contenido completo del archivo (eliminando la dependencia de `KanbanFiltros`):

```tsx
// src/pages/KanbanPage.tsx
import { useCallback, useState } from 'react'
import { useKanban } from '../hooks/useKanban'
import { useMeta } from '../hooks/useLicitaciones'
import KanbanColumn from '../components/kanban/KanbanColumn'
import FiltrosComunes, { type FiltrosBase } from '../components/ui/FiltrosComunes'
import Spinner from '../components/ui/Spinner'
import ErrorMessage from '../components/ui/ErrorMessage'
import type { KanbanData, Licitacion } from '../types'

const COLUMNAS = [
  { key: 'recibida'       as const, titulo: 'Recibidas',      colorClase: 'bg-gray-500'   },
  { key: 'en_analisis'    as const, titulo: 'En análisis',    colorClase: 'bg-blue-600'   },
  { key: 'en_preparacion' as const, titulo: 'En preparación', colorClase: 'bg-orange-500' },
  { key: 'presentada'     as const, titulo: 'Presentada',     colorClase: 'bg-green-600'  },
  { key: 'cancelada'      as const, titulo: 'Canceladas',     colorClase: 'bg-red-600'    },
]

const DEFAULT_FILTROS: FiltrosBase = { q: '', area: '', contrato: '', solo_activas: false }

function aplicarFiltros(grupos: KanbanData, filtros: FiltrosBase): KanbanData {
  const q = filtros.q.toLowerCase()
  const today = new Date().toISOString().slice(0, 10)

  const keep = (lic: Licitacion) => {
    if (q && !lic.descrip?.toLowerCase().includes(q) &&
              !lic.organismo?.toLowerCase().includes(q) &&
              !lic.codigo.toLowerCase().includes(q)) return false
    if (filtros.area && lic.area !== filtros.area) return false
    if (filtros.contrato && lic.contrato !== filtros.contrato) return false
    if (filtros.solo_activas && (!lic.f_limite || lic.f_limite < today)) return false
    return true
  }

  return {
    recibida:       grupos.recibida.filter(keep),
    en_analisis:    grupos.en_analisis.filter(keep),
    en_preparacion: grupos.en_preparacion.filter(keep),
    presentada:     grupos.presentada.filter(keep),
    cancelada:      grupos.cancelada.filter(keep),
  }
}

export default function KanbanPage() {
  const { grupos, isLoading, isError, error, moverEstado } = useKanban()
  const { data: meta } = useMeta()
  const [filtros, setFiltros] = useState<FiltrosBase>(DEFAULT_FILTROS)

  const handleFiltrosChange = useCallback((next: FiltrosBase) => setFiltros(next), [])

  if (isLoading) return <Spinner />
  if (isError) return <ErrorMessage message="Error al cargar el tablero" />

  const gruposFiltrados = grupos ? aplicarFiltros(grupos, filtros) : null

  return (
    <div>
      <h1 className="mb-4 text-xl font-bold text-gray-900">Tablero</h1>

      <FiltrosComunes
        filtros={filtros}
        onChange={handleFiltrosChange}
        areas={meta?.areas ?? []}
        contratos={meta?.contratos ?? []}
      />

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
            licitaciones={gruposFiltrados?.[key] ?? []}
            onMover={moverEstado}
          />
        ))}
      </div>
    </div>
  )
}
```

- [ ] **Paso 4.4 — Eliminar `KanbanFiltros.tsx`**

```bash
rm prometeo-react/src/components/kanban/KanbanFiltros.tsx
```

- [ ] **Paso 4.5 — Verificar que Vite compila sin errores**

Busca en la salida de Vite (terminal donde corre `npm run dev`) que no haya errores de TypeScript ni de módulos no encontrados. También verifica en el navegador que:
- `/licitaciones` sigue mostrando el buscador y los filtros.
- `/tablero` sigue mostrando el buscador y los filtros.

- [ ] **Paso 4.6 — Commit**

```bash
git add prometeo-react/src/components/ui/FiltrosComunes.tsx \
        prometeo-react/src/components/licitaciones/FiltrosBar.tsx \
        prometeo-react/src/pages/KanbanPage.tsx
git rm prometeo-react/src/components/kanban/KanbanFiltros.tsx
git commit -m "refactor: extraer FiltrosComunes para eliminar duplicación FiltrosBar/KanbanFiltros"
```

---

## Tarea 5 — Extraer `useSyncOrchestrator` de `App.tsx`

**Problema:** `App.tsx` mezcla definición de rutas con lógica de orquestación de sync: inicia la sincronización, hace polling con `setInterval`, invalida cachés de React Query, y actualiza el contexto global. Es difícil de leer y de testear.

**Solución:** Mover toda la lógica de sync a un hook `useSyncOrchestrator`. `App.tsx` solo llama al hook.

**Archivos:**
- Crea: `src/hooks/useSyncOrchestrator.ts`
- Modifica: `src/App.tsx`

- [ ] **Paso 5.1 — Crear `useSyncOrchestrator.ts`**

```ts
// src/hooks/useSyncOrchestrator.ts
import { useEffect, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { syncCorreo, fetchSyncStatus } from '../api/client'
import { useSyncStatus } from '../context/SyncContext'

const POLL_INTERVAL_MS = 5_000

export function useSyncOrchestrator() {
  const queryClient = useQueryClient()
  const { setState, setMessage } = useSyncStatus()
  const hasSynced = useRef(false)

  useEffect(() => {
    if (hasSynced.current) return
    hasSynced.current = true

    const pollUntilDone = () => {
      const interval = setInterval(async () => {
        try {
          const result = await fetchSyncStatus()
          if (result.status !== 'bloqueado') {
            clearInterval(interval)
            setState(result.status)
            setMessage(result.message)
            queryClient.invalidateQueries({ queryKey: ['licitaciones'] })
            queryClient.invalidateQueries({ queryKey: ['dashboard'] })
            queryClient.invalidateQueries({ queryKey: ['meta'] })
            queryClient.invalidateQueries({ queryKey: ['logs'] })
          }
        } catch {
          clearInterval(interval)
          setState('error')
        }
      }, POLL_INTERVAL_MS)
    }

    setState('syncing')
    syncCorreo()
      .then(() => pollUntilDone())
      .catch((err: Error) => {
        setState('error')
        setMessage(err?.message ?? 'Error de red')
      })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
}
```

- [ ] **Paso 5.2 — Simplificar `App.tsx`**

Reemplaza el contenido completo del archivo:

```tsx
// src/App.tsx
import { Routes, Route, Navigate } from 'react-router-dom'
import Layout from './components/layout/Layout'
import LicitacionesPage from './pages/LicitacionesPage'
import DetallePage from './pages/DetallePage'
import DashboardPage from './pages/DashboardPage'
import LogsPage from './pages/LogsPage'
import KanbanPage from './pages/KanbanPage'
import { useSyncOrchestrator } from './hooks/useSyncOrchestrator'

export default function App() {
  useSyncOrchestrator()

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
}
```

- [ ] **Paso 5.3 — Verificar**

En el navegador, recarga la app. El badge de sync en la cabecera debe aparecer ("Comprobando correo...") y desaparecer o cambiar a "Sin correos nuevos" / "Correo sincronizado" tras unos segundos. El comportamiento debe ser idéntico al anterior.

- [ ] **Paso 5.4 — Commit**

```bash
git add prometeo-react/src/hooks/useSyncOrchestrator.ts \
        prometeo-react/src/App.tsx
git commit -m "refactor: extraer useSyncOrchestrator de App.tsx"
```

---

## Tarea 6 — Refactorizar `useKanban` con `useMutation` y rollback correcto

**Problema:** `useKanban.ts` implementa la actualización optimista con un loop imperativo dentro de `setQueryData` y, en caso de error, hace `invalidateQueries` (fuerza refetch) en lugar de revertir al estado previo. Esto causa un flash visual innecesario.

**Solución:** Usar `useMutation` con `onMutate` (guarda snapshot + aplica update optimista) y `onError` (restaura snapshot), patrón oficial de TanStack Query.

**Archivos:**
- Modifica: `src/hooks/useKanban.ts`

- [ ] **Paso 6.1 — Reescribir `useKanban.ts`**

Reemplaza el contenido completo del archivo:

```ts
// src/hooks/useKanban.ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { fetchKanban, patchEstado } from '../api/client'
import type { KanbanData, Licitacion } from '../types'

const ESTADOS_ORDEN: (keyof KanbanData)[] = [
  'recibida', 'en_analisis', 'en_preparacion', 'presentada', 'cancelada',
]

function moverTarjeta(prev: KanbanData, codigo: string, nuevoEstado: string): KanbanData {
  let tarjeta: Licitacion | undefined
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

  const destino = nuevoEstado as keyof KanbanData
  if (destino in siguiente) {
    siguiente[destino] = [tarjeta, ...siguiente[destino]]
  }
  return siguiente
}

export function useKanban() {
  const queryClient = useQueryClient()

  const query = useQuery({
    queryKey: ['kanban'],
    queryFn: fetchKanban,
    staleTime: 30_000,
  })

  const mutation = useMutation({
    mutationFn: ({ codigo, estado }: { codigo: string; estado: string }) =>
      patchEstado(codigo, estado),

    onMutate: async ({ codigo, estado: nuevoEstado }) => {
      await queryClient.cancelQueries({ queryKey: ['kanban'] })
      const snapshot = queryClient.getQueryData<KanbanData>(['kanban'])
      queryClient.setQueryData<KanbanData>(['kanban'], (prev) =>
        prev ? moverTarjeta(prev, codigo, nuevoEstado) : prev,
      )
      return { snapshot }
    },

    onError: (_err, _vars, context) => {
      if (context?.snapshot) {
        queryClient.setQueryData(['kanban'], context.snapshot)
      }
    },

    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['kanban'] })
    },
  })

  return {
    grupos: query.data,
    isLoading: query.isLoading,
    isError: query.isError,
    error: mutation.isError ? 'Error al mover la licitación. Por favor, recarga la página.' : null,
    moverEstado: (codigo: string, estado: string) => mutation.mutate({ codigo, estado }),
  }
}
```

- [ ] **Paso 6.2 — Verificar**

En el navegador, abre `/tablero`. Mueve una tarjeta de columna:
- La tarjeta debe moverse inmediatamente (optimistic update).
- Si el backend está caído, la tarjeta debe volver a su columna original (rollback).

Para probar el rollback, detén el backend temporalmente, intenta mover una tarjeta y comprueba que vuelve a su posición original.

- [ ] **Paso 6.3 — Commit**

```bash
git add prometeo-react/src/hooks/useKanban.ts
git commit -m "refactor: useKanban con useMutation y rollback correcto en onError"
```

---

## Self-review

**Cobertura de los problemas identificados:**

| Problema | Tarea | Estado |
|---|---|---|
| `_float_or_none` + `_corregir_float` duplicados | 1 | ✅ Cubierto |
| `_conn()` vs `_db()` duplicados | 2 | ✅ Cubierto |
| SELECT de columnas repetido en 3 endpoints | 3 | ✅ Cubierto (list + kanban; get usa SELECT *) |
| `FiltrosBar` + `KanbanFiltros` idénticos | 4 | ✅ Cubierto |
| Polling `setInterval` acoplado a `App.tsx` | 5 | ✅ Cubierto |
| Optimistic update imperativo sin rollback | 6 | ✅ Cubierto |
| Pydantic + TypeScript duplicados | — | ⏭️ Requiere codegen (openapi-typescript); fuera de alcance de este refactor manual |
| Spread `{ ...filtros, page: 1 }` repetido ~15× | — | ⏭️ Menor; la solución sería un helper que añade complejidad sin reducirla |

**Notas de consistencia:**
- `float_or_none` se llama igual en `utils.py` y en todos los puntos de uso.
- `open_conn` exportado de `db.py` — `api.py` lo importa con ese nombre exacto.
- `FiltrosBase` definido en `FiltrosComunes.tsx` — importado como type en `FiltrosBar.tsx` y `KanbanPage.tsx`.
- `useSyncOrchestrator` no devuelve nada — solo se llama para el efecto secundario.
- `moverTarjeta` extraída como función pura en `useKanban.ts` — facilita futuros tests.
