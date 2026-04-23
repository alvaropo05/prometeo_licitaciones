# client.ts — Cliente HTTP del frontend

## Propósito

Centraliza todas las llamadas a la API REST del backend. Crea una instancia de Axios preconfigurada y exporta una función por cada endpoint. El resto del frontend nunca llama a Axios directamente; siempre usa estas funciones.

---

## Instancia Axios

```ts
const api = axios.create({ baseURL: '/api', timeout: 15000 })
```

- `baseURL: '/api'` — el proxy de Vite redirige en desarrollo a `http://127.0.0.1:8001`.
- `timeout: 15000` — si el backend no responde en 15 s se lanza un error de red.

---

## Constante `PAGE_SIZE`

```ts
export const PAGE_SIZE = 50
```

Tamaño de página usado por `fetchLicitaciones` y `LicitacionesTable`. Valor único para que cliente y UI estén siempre sincronizados.

---

## Interfaz `SyncResult`

```ts
export interface SyncResult {
  status: 'ok' | 'sin_correos' | 'bloqueado' | 'error'
  message: string
}
```

Respuesta de los endpoints `/sync` y `/sync/status`.

---

## Funciones exportadas

### `fetchLicitaciones(filtros)`

Listado paginado de licitaciones. Solo incluye en los query-params los filtros con valor (evita `?q=&area=` vacíos).

| Parámetro | Tipo | Descripción |
|---|---|---|
| `filtros` | `FiltrosState` | Estado de filtros completo de `LicitacionesPage` |

Devuelve `Promise<LicitacionesResponse>`.

---

### `fetchLicitacion(codigo)`

Detalle completo de una licitación. Usa `encodeURIComponent` porque el código puede contener barras (`2024/001234` → `2024%2F001234`).

---

### `fetchComunicaciones(codigo)`

Comunicaciones asociadas a una licitación.  
Devuelve `Promise<Comunicacion[]>` (puede estar vacío).

---

### `fetchDashboardStats()`

KPIs, top-10 y evolución mensual del dashboard.  
Devuelve `Promise<DashboardStats>`.

---

### `fetchMeta()`

Valores únicos de áreas y tipos de contrato para los `<select>` de filtros.  
Lanza **ambas** peticiones en paralelo con `Promise.all` para reducir latencia.  
Devuelve `Promise<{ areas: string[]; contratos: string[] }>`.

---

### `syncCorreo()`

Lanza la sincronización de correo Gmail en el servidor.  
Timeout de 90 s porque IMAP puede tardar 20-60 s.  
Devuelve `Promise<SyncResult>`.

---

### `fetchSyncStatus()`

Consulta el estado actual de la sincronización (poling cada 5 s desde `App.tsx`).

---

### `fetchLogs(nivel?, limit?)`

Últimas entradas de log. `nivel` filtra por severidad; `limit` por defecto 200.

---

### `fetchKanban()`

Devuelve todas las licitaciones agrupadas por estado en un `KanbanData`.

---

### `patchEstado(codigo, estado)`

Cambia el estado de una licitación en el backend.  
Usa `encodeURIComponent` en `codigo` por las mismas razones que `fetchLicitacion`.
