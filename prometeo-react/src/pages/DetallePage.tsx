import { useNavigate, useParams } from 'react-router-dom'
import KpiCard from '../components/ui/KpiCard'
import Spinner from '../components/ui/Spinner'
import ErrorMessage from '../components/ui/ErrorMessage'
import { useLicitacion } from '../hooks/useLicitacion'
import { useComunicaciones } from '../hooks/useComunicaciones'
import type { Licitacion, Comunicacion } from '../types'

function formatDate(d: string | null): string {
  if (!d) return '—'
  const [y, m, day] = d.split('-')
  return `${day}/${m}/${y}`
}

function formatEuros(n: number | null): string {
  if (n == null) return '—'
  return new Intl.NumberFormat('es-ES', {
    style: 'currency',
    currency: 'EUR',
    maximumFractionDigits: 0,
  }).format(n)
}

const FIELD_LABELS: Record<string, string> = {
  tema: 'Tema',
  fecha: 'Fecha',
  fmodif: 'F. modificacion',
  forma: 'Forma adjudicacion',
  variantes: 'Variantes',
  garantia: 'Garantia',
  plazoejec: 'Plazo ejecucion',
  clasifica: 'Clasificacion',
  info_aper: 'Info apertura',
  licita: 'Licitacion',
  organismo: 'Organismo',
  administra: 'Administracion',
  contrato: 'Tipo contrato',
  area: 'Area',
  f_publi: 'F. publicacion',
  f_limite: 'F. limite',
  f_aper: 'F. apertura',
  modificada: 'Modificada',
  ampliada: 'Ampliada',
  webinfo: 'Web info',
  expediente: 'Expediente',
}

function AllFields({ lic }: { lic: Licitacion }) {
  const entries = Object.entries(FIELD_LABELS)
    .map(([key, label]) => ({ label, value: lic[key as keyof Licitacion] }))
    .filter(({ value }) => value != null && value !== '' && value !== '0' && value !== 'false')

  if (entries.length === 0) return <p className="text-sm text-gray-500">Sin datos adicionales</p>

  return (
    <dl className="mt-3 grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
      {entries.map(({ label, value }) => (
        <div key={label} className="flex flex-col">
          <dt className="font-medium text-gray-500">{label}</dt>
          <dd className="text-gray-800">{String(value)}</dd>
        </div>
      ))}
    </dl>
  )
}

function ComunicacionCard({ com }: { com: Comunicacion }) {
  const fields: { label: string; value: string }[] = []
  if (com.tipo_comunicacion) fields.push({ label: 'Tipo', value: com.tipo_comunicacion })
  if (com.limite) fields.push({ label: 'F. limite', value: formatDate(com.limite) })
  if (com.apertura) fields.push({ label: 'F. apertura', value: formatDate(com.apertura) })
  if (com.observaciones) fields.push({ label: 'Observaciones', value: com.observaciones })
  if (com.info) fields.push({ label: 'Informacion', value: com.info })
  if (com.info_presentar) fields.push({ label: 'Presentar', value: com.info_presentar })

  return (
    <details className="rounded-lg border border-gray-200 bg-white">
      <summary className="cursor-pointer px-4 py-3 text-sm font-medium text-gray-700 hover:bg-gray-50">
        {com.tipo_comunicacion ? `${com.tipo_comunicacion} — ` : ''}{formatDate(com.publica)}
      </summary>
      {fields.length > 0 && (
        <div className="border-t border-gray-100 px-4 py-3">
          <dl className="space-y-2 text-sm">
            {fields.map(({ label, value }) => (
              <div key={label}>
                <dt className="font-medium text-gray-500">{label}</dt>
                <dd className="mt-0.5 text-gray-800">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </details>
  )
}

export default function DetallePage() {
  const { codigo } = useParams<{ codigo: string }>()
  const navigate = useNavigate()
  const { data: lic, isLoading, isError } = useLicitacion(codigo ?? '')
  const { data: comunicaciones } = useComunicaciones(codigo ?? '')

  if (isLoading) return <Spinner />
  if (isError || !lic) return <ErrorMessage message="Licitacion no encontrada" />

  return (
    <div className="max-w-4xl">
      <button
        onClick={() => navigate(-1)}
        className="mb-4 flex items-center gap-1 text-sm text-indigo-600 hover:text-indigo-800"
      >
        ← Volver
      </button>

      {/* KPI row */}
      <div className="mb-6 grid grid-cols-3 gap-4">
        <KpiCard label="Importe" value={formatEuros(lic.imp_euros)} />
        <KpiCard label="F. limite" value={formatDate(lic.f_limite)} />
        <KpiCard label="F. apertura" value={formatDate(lic.f_aper)} />
      </div>

      {/* Title and meta */}
      <h1 className="text-xl font-bold text-gray-900">{lic.descrip ?? 'Sin descripcion'}</h1>
      <p className="mt-1 text-sm text-gray-500">
        Codigo: <span className="font-mono">{codigo}</span>
        {lic.expediente && (
          <>
            {' '}| Expediente: <span className="font-mono">{lic.expediente}</span>
          </>
        )}
      </p>

      {/* Organismo */}
      {lic.organismo && (
        <p className="mt-2 text-sm font-medium text-indigo-700">{lic.organismo}</p>
      )}

      {/* External link */}
      {lic.enlace && (
        <a
          href={lic.enlace}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-block rounded-md border border-indigo-200 bg-indigo-50 px-4 py-2 text-sm font-medium text-indigo-700 hover:bg-indigo-100"
        >
          Abrir enlace oficial
        </a>
      )}

      {/* All fields expandable */}
      <details className="mt-5 rounded-lg border border-gray-200 bg-white">
        <summary className="cursor-pointer px-4 py-3 text-sm font-medium text-gray-700 hover:bg-gray-50">
          Ver todos los campos
        </summary>
        <div className="border-t border-gray-100 px-4 py-3">
          <AllFields lic={lic} />
        </div>
      </details>

      {/* Comunicaciones */}
      <hr className="my-6 border-gray-200" />
      <h2 className="mb-3 text-lg font-semibold text-gray-800">Comunicaciones</h2>

      {!comunicaciones || comunicaciones.length === 0 ? (
        <p className="text-sm text-gray-500">No hay comunicaciones registradas.</p>
      ) : (
        <div className="space-y-2">
          {comunicaciones.map((com) => (
            <ComunicacionCard key={com.id} com={com} />
          ))}
        </div>
      )}
    </div>
  )
}
