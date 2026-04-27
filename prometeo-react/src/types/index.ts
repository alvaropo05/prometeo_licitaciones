/**
 * Representa una licitación pública tal como la devuelve la API.
 *
 * Los campos marcados como opcionales (`?`) solo están presentes en la respuesta
 * del endpoint de detalle (`GET /licitaciones/:codigo`), no en el listado paginado.
 */
export interface Licitacion {
  /** Identificador único de la licitación, ej. "2024/001234". Usado en las URLs. */
  codigo: string
  /** Número de expediente administrativo. */
  expediente: string | null
  /** Descripción del objeto del contrato. */
  descrip: string | null
  /** Tipo de contrato: "Servicios", "Obras", "Suministros", etc. */
  contrato: string | null
  /** Nombre del organismo convocante. */
  organismo: string | null
  /** Importe de licitación en euros (sin IVA). */
  imp_euros: number | null
  /** Área temática o sectorial de la licitación. */
  area: string | null
  /** Fecha de publicación en el boletín (formato "YYYY-MM-DD"). */
  f_publi: string | null
  /** Fecha límite de presentación de ofertas (formato "YYYY-MM-DD"). */
  f_limite: string | null
  /** Fecha de apertura de plicas (formato "YYYY-MM-DD"). */
  f_aper: string | null
  /** Fecha en que se publicó una modificación del anuncio. */
  modificada: string | null
  /** Fecha en que se amplió el plazo de presentación. */
  ampliada: string | null
  /** URL al anuncio oficial en el portal de contratación. */
  enlace: string | null
  /** Estado en el tablero Kanban. */
  estado: string

  // ── Campos solo disponibles en el endpoint de detalle ──────────────────────
  /** Tema o materia de la licitación (detalle). */
  tema?: string | null
  /** Fecha genérica adicional (detalle). */
  fecha?: string | null
  /** Fecha de la última modificación del expediente (detalle). */
  fmodif?: string | null
  /** Forma de adjudicación: "Abierto", "Negociado", etc. (detalle). */
  forma?: string | null
  /** Admisión de variantes en la oferta (detalle). */
  variantes?: string | null
  /** Tipo y cuantía de la garantía exigida (detalle). */
  garantia?: string | null
  /** Plazo de ejecución del contrato (detalle). */
  plazoejec?: string | null
  /** Clasificación empresarial requerida (detalle). */
  clasifica?: string | null
  /** Información sobre el acto de apertura (detalle). */
  info_aper?: string | null
  /** Datos adicionales de licitación (detalle). */
  licita?: string | null
  /** Unidad administrativa gestora (detalle). */
  administra?: string | null
  /** URL a la web informativa del organismo (detalle). */
  webinfo?: string | null
}

/**
 * Comunicación o notificación asociada a una licitación.
 * Devuelta por `GET /licitaciones/:codigo/comunicaciones`.
 */
export interface Comunicacion {
  /** Identificador interno de la comunicación. */
  id: number
  /** Código de la licitación a la que pertenece esta comunicación. */
  codigo_licitacion: string
  /** Tipo de comunicación: "Anuncio de licitación", "Adjudicación", etc. */
  tipo_comunicacion: string | null
  /** Fecha de publicación de la comunicación (formato "YYYY-MM-DD"). */
  publica: string | null
  /** Nueva fecha límite si la comunicación modifica el plazo. */
  limite: string | null
  /** Nueva fecha de apertura si la comunicación la modifica. */
  apertura: string | null
  /** Observaciones o notas adicionales de la comunicación. */
  observaciones: string | null
  /** Información principal del contenido de la comunicación. */
  info: string | null
  /** Instrucciones sobre documentación a presentar. */
  info_presentar: string | null
}

/**
 * Respuesta paginada del endpoint `GET /licitaciones`.
 */
export interface LicitacionesResponse {
  /** Número total de licitaciones que coinciden con los filtros aplicados. */
  total: number
  /** Página actual (base 1). */
  page: number
  /** Número de ítems por página (fijado a 50 en el cliente). */
  page_size: number
  /** Lista de licitaciones de la página actual. */
  items: Licitacion[]
}

/**
 * Estadísticas agregadas para el dashboard.
 * Devueltas por `GET /dashboard/stats`.
 */
export interface DashboardStats {
  /** Total de licitaciones en la base de datos. */
  total_licitaciones: number
  /** Suma del importe de licitación de todos los registros, en euros. */
  importe_total: number
  /** Número de organismos convocantes distintos. */
  organismos_distintos: number
  /** Licitaciones con fecha límite posterior a hoy. */
  activas: number
  /** Total de comunicaciones en la base de datos. */
  total_comunicaciones: number
  /** Top 10 tipos de contrato ordenados por frecuencia. */
  por_contrato: { name: string; value: number }[]
  /** Top 10 áreas temáticas ordenadas por frecuencia. */
  por_area: { name: string; value: number }[]
  /** Número de publicaciones agrupadas por mes (formato "YYYY-MM"). */
  por_mes: { mes: string; value: number }[]
  /** Los 10 organismos con más licitaciones publicadas. */
  top_organismos: { organismo: string; count: number }[]
}

/**
 * Entrada del log de actividad de la aplicación.
 * Devuelta por `GET /logs`.
 */
export interface LogEntry {
  id: number
  timestamp: string
  nivel: string
  modulo: string
  mensaje: string
  nombre_fichero: string | null
  filas: number | null
  cpv: string | null
}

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

/**
 * Estado actual de los filtros de búsqueda en la página de licitaciones.
 * Se persiste en el estado local de `LicitacionesPage` y se pasa a la API.
 */
export interface FiltrosState {
  /** Texto libre para buscar por descripción, organismo o código. */
  q: string
  /** Filtro por área temática (cadena vacía = todas). */
  area: string
  /** Filtro por tipo de contrato (cadena vacía = todos). */
  contrato: string
  /** Si es `true`, solo muestra licitaciones con `f_limite` posterior a hoy. */
  solo_activas: boolean
  /** Página actual de la paginación (base 1). */
  page: number
  /** Campo por el que se ordena la tabla. */
  sort_by: string
  /** Dirección de la ordenación. */
  order: 'asc' | 'desc'
  /** Filtro fijo por estado (recibida, en_analisis, en_preparacion, cancelada…). */
  estado?: string
}
