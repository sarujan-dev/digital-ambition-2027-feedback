import { isQrMode } from '../../lib/device'
import { WifiOff } from 'lucide-react'
import { useEffect, useState } from 'react'
import { publicApi } from '../../lib/api'
import { useI18n } from '../i18n'

/** Tracks whether the server is reachable: browser online events plus a periodic health check while offline. */
export function useServerReachable() {
  const [online, setOnline] = useState(true)
  useEffect(() => {
    let cancelled = false
    let timer: number | undefined
    const check = async () => {
      try {
        await publicApi.get('/health', { timeout: 6000 })
        if (!cancelled) setOnline(true)
      } catch {
        if (!cancelled) setOnline(false)
      }
    }
    const loop = async () => {
      await check()
      if (!cancelled) timer = window.setTimeout(loop, navigator.onLine ? 20000 : 5000)
    }
    const goOffline = () => setOnline(false)
    window.addEventListener('online', check)
    window.addEventListener('offline', goOffline)
    loop()
    return () => {
      cancelled = true
      window.clearTimeout(timer)
      window.removeEventListener('online', check)
      window.removeEventListener('offline', goOffline)
    }
  }, [])
  return online
}

export function ConnectionBanner({ online }: { online: boolean }) {
  const { t } = useI18n()
  if (online) return null
  return (
    <div role="status" className="no-print sticky top-0 z-40 flex items-center justify-center gap-3 bg-red-600 px-4 py-3 text-center text-[15px] font-semibold text-white shadow">
      <WifiOff className="h-5 w-5 shrink-0" aria-hidden /> {isQrMode() ? t.offlinePhone : t.offline}
    </div>
  )
}
