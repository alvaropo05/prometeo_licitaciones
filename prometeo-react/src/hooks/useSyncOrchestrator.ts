import { useEffect, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { syncCorreo, fetchSyncStatus } from '../api/client'
import { useSyncStatus } from '../context/SyncContext'

const POLL_INTERVAL_MS = 5_000

export function useSyncOrchestrator() {
  const queryClient = useQueryClient()
  const { setState, setMessage } = useSyncStatus()
  const hasSynced = useRef(false)

  useEffect(() => {
    if (hasSynced.current) return
    hasSynced.current = true

    const pollUntilDone = () => {
      const interval = setInterval(async () => {
        try {
          const result = await fetchSyncStatus()
          if (result.status !== 'bloqueado') {
            clearInterval(interval)
            setState(result.status)
            setMessage(result.message)
            queryClient.invalidateQueries({ queryKey: ['licitaciones'] })
            queryClient.invalidateQueries({ queryKey: ['dashboard'] })
            queryClient.invalidateQueries({ queryKey: ['meta'] })
            queryClient.invalidateQueries({ queryKey: ['logs'] })
          }
        } catch {
          clearInterval(interval)
          setState('error')
        }
      }, POLL_INTERVAL_MS)
    }

    setState('syncing')
    syncCorreo()
      .then(() => pollUntilDone())
      .catch((err: Error) => {
        setState('error')
        setMessage(err?.message ?? 'Error de red')
      })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
}
