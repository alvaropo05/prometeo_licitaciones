import axios from 'axios'
import type {
  LicitacionesResponse,
  Licitacion,
  Comunicacion,
  DashboardStats,
  FiltrosState,
  LogEntry,
  KanbanData,
} from '../types'

/**
 * Instancia de Axios preconfigurada para comunicarse con la API de Prometeo.
 *
 * - `baseURL: '/api'` → todas las peticiones van a `/api/...`, que el proxy de Vite
 *   redirige a `http://127.0.0.1:8000` en desarrollo (ver `vite.config.ts`).
 * - `timeout: 15000` → si el backend no responde en 15 s, se lanza un error.
 */
const api = axios.create({
  baseURL: '/api',
  timeout: 15000,
})

/**
 * Obtiene la lista paginada de licitaciones aplicando los filtros activos.
 *
 * Solo incluye en los query-params los filtros que tienen valor para evitar
 * parámetros vacíos en la URL (ej. `?q=&area=` no se envían).
 *
 * @param filtros - Estado de filtros actual de `LicitacionesPage`.
 * @returns Promesa con la respuesta paginada (`total`, `page`, `items`…).
 */
export async function fetchLicitaciones(filtros: FiltrosState): Promise<LicitacionesResponse> {
  const params: Record<string, unknown> = {
    page: filtros.page,
    page_size: PAGE_SIZE,
  }
  if (filtros.q) params.q = filtros.q
  if (filtros.area) params.area = filtros.area
  if (filtros.contrato) params.contrato = filtros.contrato
  if (filtros.solo_activas) params.solo_activas = true
  if (filtros.estado) params.estado = filtros.estado
  params.sort_by = filtros.sort_by
  params.order = filtros.order

  const { data } = await api.get<LicitacionesResponse>('/licitaciones', { params })
  return data
}

/**
 * Obtiene el detalle completo de una licitación por su código único.
 *
 * Se usa `encodeURIComponent` porque el código puede contener barras inclinadas
 * (ej. "2024/001234"), que en una URL serían interpretadas como separadores de ruta.
 *
 * @param codigo - Código de la licitación (ej. "2024/001234").
 * @returns Promesa con todos los campos de la licitación, incluidos los de detalle.
 */
export async function fetchLicitacion(codigo: string): Promise<Licitacion> {
  const { data } = await api.get<Licitacion>(`/licitaciones/${encodeURIComponent(codigo)}`)
  return data
}

/**
 * Obtiene las comunicaciones asociadas a una licitación concreta.
 *
 * @param codigo - Código de la licitación.
 * @returns Promesa con el array de comunicaciones (puede estar vacío).
 */
export async function fetchComunicaciones(codigo: string): Promise<Comunicacion[]> {
  const { data } = await api.get<Comunicacion[]>(
    `/licitaciones/${encodeURIComponent(codigo)}/comunicaciones`
  )
  return data
}

/**
 * Obtiene las estadísticas agregadas para el dashboard.
 *
 * @returns Promesa con KPIs, datos de gráficas y top de organismos.
 */
export async function fetchDashboardStats(): Promise<DashboardStats> {
  const { data } = await api.get<DashboardStats>('/dashboard/stats')
  return data
}

/**
 * Obtiene los valores únicos de áreas y tipos de contrato para los selectores de filtro.
 *
 * Las dos peticiones se lanzan en paralelo con `Promise.all` para reducir
 * el tiempo de carga del formulario de filtros.
 *
 * @returns Promesa con `{ areas, contratos }` listos para poblar los `<select>`.
 */
export async function fetchMeta(): Promise<{ areas: string[]; contratos: string[] }> {
  const [areasRes, contratosRes] = await Promise.all([
    api.get<{ areas: string[] }>('/licitaciones/meta/areas'),
    api.get<{ contratos: string[] }>('/licitaciones/meta/contratos'),
  ])
  return { areas: areasRes.data.areas, contratos: contratosRes.data.contratos }
}

export const PAGE_SIZE = 50

export interface SyncResult {
  status: 'ok' | 'sin_correos' | 'bloqueado' | 'error'
  message: string
}

/**
 * Lanza la sincronización de correo Gmail en el servidor.
 * El backend solo permite una sincronización simultánea (Lock).
 * Usa timeout de 90 s porque IMAP puede tardar 20-60 s.
 */
export async function syncCorreo(): Promise<SyncResult> {
  const { data } = await api.post<SyncResult>('/sync', null, { timeout: 90_000 })
  return data
}

export async function fetchSyncStatus(): Promise<SyncResult> {
  const { data } = await api.get<SyncResult>('/sync/status')
  return data
}

export async function fetchLogs(nivel?: string, limit = 200): Promise<LogEntry[]> {
  const params: Record<string, unknown> = { limit }
  if (nivel) params.nivel = nivel
  const { data } = await api.get<LogEntry[]>('/logs', { params })
  return data
}

export async function fetchKanban(): Promise<KanbanData> {
  const { data } = await api.get<KanbanData>('/licitaciones/kanban')
  return data
}

export async function patchEstado(codigo: string, estado: string): Promise<{ estado: string }> {
  const { data } = await api.patch<{ estado: string }>(
    `/licitaciones/${encodeURIComponent(codigo)}/estado`,
    { estado }
  )
  return data
}
