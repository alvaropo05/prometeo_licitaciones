import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter } from 'react-router-dom'
import App from './App.tsx'
import { SyncProvider } from './context/SyncContext'
import './index.css'

/**
 * Instancia global de React Query. Configurada con `retry: 1` para que
 * las queries fallen rápido en lugar de reintentar 3 veces (comportamiento
 * por defecto), lo que mejora la experiencia cuando el backend no está disponible.
 */
const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1 },
  },
})

/**
 * Punto de entrada de la aplicación React.
 *
 * Árbol de providers (de más externo a más interno):
 * - `StrictMode` → activa advertencias adicionales y el doble render en desarrollo
 *   para detectar efectos secundarios no puros.
 * - `QueryClientProvider` → hace que todos los hooks `useQuery`/`useMutation`
 *   de TanStack Query estén disponibles en el árbol de componentes.
 * - `BrowserRouter` → habilita la navegación basada en la History API del navegador
 *   (URLs limpias sin `#`).
 */
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <SyncProvider>
          <App />
        </SyncProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
)
