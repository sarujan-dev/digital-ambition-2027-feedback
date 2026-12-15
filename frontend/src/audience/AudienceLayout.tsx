import { useCallback, useEffect, useState } from 'react'
import { Outlet, useLocation, useNavigate, useOutletContext } from 'react-router-dom'
import axios from 'axios'
import { publicApi } from '../lib/api'
import { I18nProvider } from './i18n'
import { FeedbackProvider, useFeedback } from './state/FeedbackContext'
import { ConnectionBanner, useServerReachable } from './components/Connection'
import { IdleGuard } from './components/IdleGuard'
import type { PublicSettings, Questionnaire } from './types'

export type DeviceStatus = 'loading' | 'ready' | 'not_registered' | 'disabled' | 'closed' | 'offline'
export type AudienceOutlet = { status: DeviceStatus; online: boolean; refresh: () => void }
export const useAudience = () => useOutletContext<AudienceOutlet>()

export default function AudienceLayout() {
  return (
    <I18nProvider>
      <FeedbackProvider>
        <Shell />
      </FeedbackProvider>
    </I18nProvider>
  )
}

function Shell() {
  const fb = useFeedback()
  const online = useServerReachable()
  const navigate = useNavigate()
  const location = useLocation()
  const [status, setStatus] = useState<DeviceStatus>('loading')

  const refresh = useCallback(async () => {
    try {
      const { data } = await publicApi.get<{ status: DeviceStatus }>('/device')
      if (data.status !== 'ready') { setStatus(data.status); return }
      const q = await publicApi.get<{ questionnaire: Questionnaire; settings: PublicSettings }>('/questionnaire')
      fb.setQuestionnaire(q.data.questionnaire, q.data.settings)
      setStatus('ready')
    } catch (e) {
      if (axios.isAxiosError(e) && e.response?.status === 401) setStatus('not_registered')
      else if (axios.isAxiosError(e) && e.response?.status === 403) setStatus((e.response.data as { code?: string })?.code === 'closed' ? 'closed' : 'disabled')
      else setStatus((s) => (s === 'ready' ? 'ready' : 'offline'))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fb.setQuestionnaire])

  // Re-check the tablet and reload the questionnaire whenever a new participant session starts.
  useEffect(() => {
    if (!fb.registered) refresh()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fb.clientId])

  // Retry automatically when the connection comes back.
  useEffect(() => { if (online && status === 'offline') refresh() }, [online, status, refresh])

  const inProgress = location.pathname.startsWith('/feedback') && !location.pathname.startsWith('/feedback/success')
  const hasData = fb.registered || fb.participant.full_name !== ''

  return (
    <div className="kiosk min-h-dvh">
      <ConnectionBanner online={online} />
      <Outlet context={{ status, online, refresh } satisfies AudienceOutlet} />
      <IdleGuard
        minutes={fb.settings?.idle_reset_minutes ?? 10}
        active={inProgress && hasData}
        onTimeout={() => { fb.reset(); navigate('/', { replace: true }) }}
      />
    </div>
  )
}
