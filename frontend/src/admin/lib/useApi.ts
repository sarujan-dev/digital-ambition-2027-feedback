import { useCallback, useEffect, useRef, useState } from 'react'
import { adminApi, errorMessage } from '../../lib/api'
import { usePulse } from './pulse'

/**
 * GET an admin endpoint. With `live`, it refetches quietly (no loading flash) whenever the
 * submission pulse changes – i.e. only when new feedback actually arrives.
 */
export function useApi<T>(path: string | null, params?: Record<string, string>, opts: { live?: boolean } = {}) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const key = path ? path + JSON.stringify(params ?? {}) : null
  const pulse = usePulse()
  const seq = useRef(0)

  const load = useCallback(async (quiet = false) => {
    if (!path) return
    const id = ++seq.current
    if (!quiet) setLoading(true)
    try {
      const r = await adminApi.get<T>(path, { params })
      if (id === seq.current) { setData(r.data); setError(null) }
    } catch (e) {
      if (id === seq.current && !quiet) setError(errorMessage(e))
    } finally {
      if (id === seq.current) setLoading(false)
    }
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { load() }, [load])
  const firstPulse = useRef(true)
  useEffect(() => {
    if (!opts.live) return
    if (firstPulse.current) { firstPulse.current = false; return }
    load(true)
  }, [pulse?.last_id, pulse?.count]) // eslint-disable-line react-hooks/exhaustive-deps

  return { data, error, loading, reload: load, setData }
}
