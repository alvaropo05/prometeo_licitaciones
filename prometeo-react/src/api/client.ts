import axios from 'axios'
import type {
  LicitacionesResponse,
  Licitacion,
  Comunicacion,
  DashboardStats,
  FiltrosState,
} from '../types'

const api = axios.create({
  baseURL: '/api',
  timeout: 15000,
})

export async function fetchLicitaciones(filtros: FiltrosState): Promise<LicitacionesResponse> {
  const params: Record<string, unknown> = {
    page: filtros.page,
    page_size: 50,
  }
  if (filtros.q) params.q = filtros.q
  if (filtros.area) params.area = filtros.area
  if (filtros.contrato) params.contrato = filtros.contrato
  if (filtros.solo_activas) params.solo_activas = true

  const { data } = await api.get<LicitacionesResponse>('/licitaciones', { params })
  return data
}

export async function fetchLicitacion(codigo: string): Promise<Licitacion> {
  const { data } = await api.get<Licitacion>(`/licitaciones/${encodeURIComponent(codigo)}`)
  return data
}

export async function fetchComunicaciones(codigo: string): Promise<Comunicacion[]> {
  const { data } = await api.get<Comunicacion[]>(
    `/licitaciones/${encodeURIComponent(codigo)}/comunicaciones`
  )
  return data
}

export async function fetchDashboardStats(): Promise<DashboardStats> {
  const { data } = await api.get<DashboardStats>('/dashboard/stats')
  return data
}

export async function fetchMeta(): Promise<{ areas: string[]; contratos: string[] }> {
  const [areasRes, contratosRes] = await Promise.all([
    api.get<{ areas: string[] }>('/licitaciones/meta/areas'),
    api.get<{ contratos: string[] }>('/licitaciones/meta/contratos'),
  ])
  return { areas: areasRes.data.areas, contratos: contratosRes.data.contratos }
}
