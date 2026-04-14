import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  LineChart,
  Line,
  ResponsiveContainer,
} from 'recharts'
import KpiCard from '../components/ui/KpiCard'
import Spinner from '../components/ui/Spinner'
import ErrorMessage from '../components/ui/ErrorMessage'
import { useDashboard } from '../hooks/useDashboard'

function formatEuros(n: number): string {
  return new Intl.NumberFormat('es-ES', {
    style: 'currency',
    currency: 'EUR',
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(n)
}

function truncate(s: string, max = 30): string {
  return s.length > max ? s.slice(0, max) + '…' : s
}

export default function DashboardPage() {
  const { data, isLoading, isError } = useDashboard()

  if (isLoading) return <Spinner />
  if (isError || !data) return <ErrorMessage message="Error al cargar el dashboard" />

  return (
    <div>
      <h1 className="mb-6 text-2xl font-bold text-gray-900">Dashboard</h1>

      {/* KPI cards */}
      <div className="mb-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <KpiCard label="Total licitaciones" value={data.total_licitaciones.toLocaleString('es-ES')} />
        <KpiCard label="Importe total" value={formatEuros(data.importe_total)} />
        <KpiCard label="Organismos" value={data.organismos_distintos.toLocaleString('es-ES')} />
        <KpiCard label="Activas" value={data.activas.toLocaleString('es-ES')} subtext="f. limite vigente" />
      </div>

      {/* Charts row */}
      <div className="mb-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* By contract type */}
        <div className="rounded-lg border border-gray-200 bg-white p-5">
          <h2 className="mb-4 text-sm font-semibold text-gray-700">Por tipo de contrato (top 10)</h2>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart
              data={data.por_contrato.map((d) => ({ ...d, name: truncate(d.name) }))}
              layout="vertical"
              margin={{ top: 0, right: 20, left: 8, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 11 }} />
              <YAxis type="category" dataKey="name" width={150} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="value" fill="#6366f1" radius={[0, 3, 3, 0]} name="Licitaciones" />
            </BarChart>
          </ResponsiveContainer>
        </div>

        {/* By area */}
        <div className="rounded-lg border border-gray-200 bg-white p-5">
          <h2 className="mb-4 text-sm font-semibold text-gray-700">Por area (top 10)</h2>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart
              data={data.por_area.map((d) => ({ ...d, name: truncate(d.name) }))}
              layout="vertical"
              margin={{ top: 0, right: 20, left: 8, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 11 }} />
              <YAxis type="category" dataKey="name" width={150} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="value" fill="#8b5cf6" radius={[0, 3, 3, 0]} name="Licitaciones" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Publications timeline */}
      <div className="mb-8 rounded-lg border border-gray-200 bg-white p-5">
        <h2 className="mb-4 text-sm font-semibold text-gray-700">Publicaciones por mes</h2>
        <ResponsiveContainer width="100%" height={220}>
          <LineChart data={data.por_mes} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="mes" tick={{ fontSize: 11 }} />
            <YAxis tick={{ fontSize: 11 }} />
            <Tooltip />
            <Line
              type="monotone"
              dataKey="value"
              stroke="#6366f1"
              strokeWidth={2}
              dot={{ r: 3 }}
              name="Publicaciones"
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Top organisms table */}
      <div className="rounded-lg border border-gray-200 bg-white">
        <div className="border-b border-gray-200 px-5 py-3">
          <h2 className="text-sm font-semibold text-gray-700">Top 10 organismos</h2>
        </div>
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-500">
            <tr>
              <th className="px-5 py-3 text-left">#</th>
              <th className="px-5 py-3 text-left">Organismo</th>
              <th className="px-5 py-3 text-right">Licitaciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {data.top_organismos.map((row, i) => (
              <tr key={row.organismo} className="hover:bg-gray-50">
                <td className="px-5 py-3 text-gray-400">{i + 1}</td>
                <td className="px-5 py-3 text-gray-800">{row.organismo}</td>
                <td className="px-5 py-3 text-right font-semibold text-indigo-700">{row.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
