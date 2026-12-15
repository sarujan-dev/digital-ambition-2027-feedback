import { Hourglass } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { fmt, useI18n } from '../i18n'
import { PrimaryButton } from './Controls'

const COUNTDOWN = 60

/**
 * If a participant walks away mid-form, the next person must not see their details.
 * After `minutes` of no interaction a warning appears; without a response the session is cleared.
 */
export function IdleGuard({ minutes, active, onTimeout }: { minutes: number; active: boolean; onTimeout: () => void }) {
  const { t } = useI18n()
  const [warning, setWarning] = useState<number | null>(null)
  const last = useRef(Date.now())

  useEffect(() => {
    if (!active || minutes <= 0) return
    const bump = () => { last.current = Date.now() }
    const events = ['pointerdown', 'keydown', 'scroll', 'touchstart'] as const
    events.forEach((e) => window.addEventListener(e, bump, { passive: true }))
    const iv = window.setInterval(() => {
      if (Date.now() - last.current > minutes * 60000) setWarning((w) => (w === null ? COUNTDOWN : w))
    }, 5000)
    return () => { events.forEach((e) => window.removeEventListener(e, bump)); window.clearInterval(iv) }
  }, [active, minutes])

  useEffect(() => {
    if (warning === null) return
    if (warning <= 0) { setWarning(null); onTimeout(); return }
    const id = window.setTimeout(() => setWarning((w) => (w === null ? null : w - 1)), 1000)
    return () => window.clearTimeout(id)
  }, [warning, onTimeout])

  if (warning === null) return null
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-navy-950/70 p-6 backdrop-blur-sm" role="alertdialog" aria-modal="true" aria-labelledby="idle-title">
      <div className="card w-full max-w-lg animate-pop p-8 text-center">
        <Hourglass className="mx-auto h-12 w-12 text-gold-600" aria-hidden />
        <h2 id="idle-title" className="mt-4 text-2xl font-bold text-navy-900">{t.idleTitle}</h2>
        <p className="mt-2 text-lg text-ink-muted">{fmt(t.idleBody, { s: warning })}</p>
        <PrimaryButton className="mt-6 w-full" onClick={() => { last.current = Date.now(); setWarning(null) }}>{t.idleContinue}</PrimaryButton>
      </div>
    </div>
  )
}
