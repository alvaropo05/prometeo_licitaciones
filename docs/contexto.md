# context/SyncContext.tsx — Contexto de sincronización de correo

## Propósito

Gestiona el estado global de la sincronización de correo Gmail de forma que varios componentes (el badge de `Layout` y el orquestador de `App`) puedan leer y escribir ese estado sin prop-drilling.

---

## Tipo `SyncState`

```ts
type SyncState = 'idle' | 'syncing' | 'ok' | 'sin_correos' | 'bloqueado' | 'error'
```

| Valor | Significado |
|---|---|
| `idle` | Estado inicial; no se ha iniciado ninguna sincronización |
| `syncing` | Petición POST enviada, esperando respuesta |
| `ok` | Correos nuevos importados correctamente |
| `sin_correos` | No había correos nuevos |
| `bloqueado` | Otra sincronización está en curso (Lock del backend) |
| `error` | Error de red o del servidor |

---

## `SyncProvider`

Proveedor de contexto que envuelve toda la aplicación (montado en `main.tsx` dentro de `BrowserRouter`).

Mantiene dos estados locales: `state: SyncState` y `message: string`. Expone los setters `setState` y `setMessage` para que `App` los actualice durante el ciclo de sincronización.

---

## `useSyncStatus()`

Hook para consumir el contexto. Lanza un error si se usa fuera de `SyncProvider`.

```ts
const { state, message, setState, setMessage } = useSyncStatus()
```

**Usado en:**
- `App.tsx` — para actualizar el estado durante el polling.
- `Layout.tsx` → `SyncBadge` — para mostrar el badge visual.
