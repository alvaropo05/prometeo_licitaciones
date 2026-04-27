# main.tsx y App.tsx — Punto de entrada y enrutador

---

## `main.tsx` — Punto de entrada de React

Monta el árbol de providers y arranca la aplicación.

### Árbol de providers (de más externo a más interno)

```
StrictMode
  └─ QueryClientProvider (TanStack React Query)
       └─ BrowserRouter (React Router)
            └─ SyncProvider (contexto de sync de correo)
                 └─ App
```

| Provider | Propósito |
|---|---|
| `StrictMode` | Activa advertencias adicionales y doble render en desarrollo para detectar efectos no puros |
| `QueryClientProvider` | Hace que `useQuery`/`useMutation` estén disponibles en todo el árbol |
| `BrowserRouter` | Habilita navegación con la History API (URLs limpias sin `#`) |
| `SyncProvider` | Expone el estado de sincronización de correo a `App` y a `Layout` |

### `QueryClient`

```ts
new QueryClient({ defaultOptions: { queries: { retry: 1 } } })
```

`retry: 1` — las queries fallan rápido (un solo reintento) en lugar de los 3 por defecto, mejorando la experiencia cuando el backend no está disponible.

---

## `App.tsx` — Enrutador y orquestador de sincronización

Define el árbol de rutas con React Router v6 y lanza la sincronización de correo Gmail al montar.

### Árbol de rutas

| Ruta | Componente | Descripción |
|---|---|---|
| `/` | `Navigate to /recibidas` | Redirección automática sin historial extra |
| `/recibidas` | `LicitacionesPage estado="recibida"` | Licitaciones recién recibidas |
| `/en-analisis` | `LicitacionesPage estado="en_analisis"` | Licitaciones en fase de análisis |
| `/en-preparacion` | `LicitacionesPage estado="en_preparacion"` | Licitaciones en preparación de oferta |
| `/canceladas` | `LicitacionesPage estado="cancelada"` | Licitaciones descartadas |
| `/licitaciones/:codigo` | `DetallePage` | Detalle de una licitación. `:codigo` puede contener `%2F` |
| `/dashboard` | `DashboardPage` | Estadísticas y gráficas agregadas |
| `/logs` | `LogsPage` | Visor de logs del sistema |

Cada ruta de estado lleva `key={estado}` para forzar el remount del componente al navegar entre páginas y que los filtros se reinicialicen con el estado correcto.

Todas las rutas hijas renderizan dentro del shell `Layout`.

### Sincronización automática al arrancar

Al montar `App`, se lanza `syncCorreo()` una sola vez (controlado con `useRef` para evitar el doble render de `StrictMode`):

1. Se llama a `POST /api/sync`. El backend responde inmediatamente y lanza la sync en background.
2. Se inicia un polling a `GET /api/sync/status` cada 5 s hasta recibir un estado distinto de `bloqueado`.
3. Cuando termina, se actualizan `state` y `message` en `SyncContext` y se invalidan las cachés de React Query (`licitaciones`, `dashboard`, `meta`, `logs`) para que los nuevos datos aparezcan.
4. Si el POST falla, el estado pasa a `error` y se muestra el mensaje en el badge de `Layout`.
