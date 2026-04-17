import { createContext, useContext, useState } from 'react'
import type { ReactNode } from 'react'

export type SyncState = 'idle' | 'syncing' | 'ok' | 'sin_correos' | 'bloqueado' | 'error'

interface SyncContextValue {
  state: SyncState
  message: string
  setState: (s: SyncState) => void
  setMessage: (m: string) => void
}

const SyncContext = createContext<SyncContextValue | null>(null)

export function SyncProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SyncState>('idle')
  const [message, setMessage] = useState('')
  return (
    <SyncContext.Provider value={{ state, setState, message, setMessage }}>
      {children}
    </SyncContext.Provider>
  )
}

export function useSyncStatus() {
  const ctx = useContext(SyncContext)
  if (!ctx) throw new Error('useSyncStatus must be used inside SyncProvider')
  return ctx
}
