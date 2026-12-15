import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { adminApi } from '../../lib/api'

export type Pulse = { count: number; last_id: number }
const Ctx = createContext<{ pulse: Pulse | null; lastChange: number | null }>({ pulse: null, lastChange: null })

/** Polls a tiny endpoint (count + latest id) every few seconds. Pages re-fetch only when it changes. */
export function PulseProvider({ children, interval = 6000 }: { children: ReactNode; interval?: number }) {
  const [pulse, setPulse] = useState<Pulse | null>(null)
  const [lastChange, setLastChange] = useState<number | null>(null)
  useEffect(() => {
    let stop = false
    let timer: number
    const tick = async () => {
      if (document.visibilityState === 'visible') {
        try {
          const { data } = await adminApi.get<Pulse>('/pulse')
          setPulse((p) => {
            if (p && (p.count !== data.count || p.last_id !== data.last_id)) { setLastChange(Date.now()); return data }
            return p ?? data
          })
        } catch { /* transient; next tick retries */ }
      }
      if (!stop) timer = window.setTimeout(tick, interval)
    }
    tick()
    return () => { stop = true; window.clearTimeout(timer) }
  }, [interval])
  return <Ctx.Provider value={{ pulse, lastChange }}>{children}</Ctx.Provider>
}

export const usePulse = () => useContext(Ctx).pulse
export const useLastChange = () => useContext(Ctx).lastChange
