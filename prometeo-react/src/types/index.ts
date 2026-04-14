export interface Licitacion {
  codigo: string
  expediente: string | null
  descrip: string | null
  contrato: string | null
  organismo: string | null
  imp_euros: number | null
  area: string | null
  f_publi: string | null
  f_limite: string | null
  f_aper: string | null
  modificada: string | null
  ampliada: string | null
  enlace: string | null
  // Detail-only fields
  tema?: string | null
  fecha?: string | null
  fmodif?: string | null
  forma?: string | null
  variantes?: string | null
  garantia?: string | null
  plazoejec?: string | null
  clasifica?: string | null
  info_aper?: string | null
  licita?: string | null
  administra?: string | null
  webinfo?: string | null
}

export interface Comunicacion {
  id: number
  codigo_licitacion: string
  tipo_comunicacion: string | null
  publica: string | null
  limite: string | null
  apertura: string | null
  observaciones: string | null
  info: string | null
  info_presentar: string | null
}

export interface LicitacionesResponse {
  total: number
  page: number
  page_size: number
  items: Licitacion[]
}

export interface DashboardStats {
  total_licitaciones: number
  importe_total: number
  organismos_distintos: number
  activas: number
  por_contrato: { name: string; value: number }[]
  por_area: { name: string; value: number }[]
  por_mes: { mes: string; value: number }[]
  top_organismos: { organismo: string; count: number }[]
}

export interface FiltrosState {
  q: string
  area: string
  contrato: string
  solo_activas: boolean
  page: number
}
