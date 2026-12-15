import { CheckCircle2, Home, RotateCcw } from 'lucide-react'
import { isQrMode } from '../../lib/device'
import { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { Logo } from '../components/Brand'
import { PrimaryButton } from '../components/Controls'
import { fmt, useI18n } from '../i18n'
import { useFeedback } from '../state/FeedbackContext'

export default function Success() {
  const { t } = useI18n()
  const fb = useFeedback()
  const navigate = useNavigate()
  // On a participant's own phone there is no next person waiting: no automatic return.
  const qr = isQrMode()
  const seconds = qr ? 0 : fb.settings?.success_auto_reset_seconds ?? 90
  const [left, setLeft] = useState(seconds)

  const home = () => { fb.reset(); navigate('/', { replace: true }) }

  useEffect(() => {
    if (!fb.reference || seconds <= 0) return
    if (left <= 0) { home(); return }
    const id = window.setTimeout(() => setLeft((l) => l - 1), 1000)
    return () => window.clearTimeout(id)
  }, [left]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!fb.reference) return <Navigate to="/" replace />

  return (
    <div className="horizon-bg grid min-h-dvh place-items-center px-6 py-10 text-center text-white">
      <div className="w-full max-w-2xl">
        <Logo plate className="h-16 sm:h-20" />
        <p className="mt-4 text-sm font-semibold uppercase tracking-[0.2em] text-gold-400">{t.project}</p>
        <div className="mx-auto mt-8 grid h-28 w-28 animate-pop place-items-center rounded-full bg-brand-teal/20 ring-8 ring-brand-teal/10">
          <CheckCircle2 className="h-16 w-16 text-brand-teal" strokeWidth={2.2} aria-hidden />
        </div>
        <h1 className="mt-8 animate-rise text-4xl font-extrabold leading-tight sm:text-5xl">{t.thanksTitle}</h1>
        <div className="mx-auto mt-5 max-w-xl animate-rise space-y-3 text-lg leading-relaxed text-white/85">
          {t.thanksBody.map((p, i) => <p key={i}>{p}</p>)}
        </div>
        <div className="mx-auto mt-8 inline-block animate-rise rounded-2xl bg-white/10 px-8 py-5 ring-1 ring-white/15">
          <p className="text-sm uppercase tracking-wider text-white/70">{t.reference}</p>
          <p className="mt-1 font-mono text-3xl font-bold tracking-widest text-gold-300" aria-live="polite">{fb.reference}</p>
        </div>
        <div className="mt-10">
          {qr
            ? <PrimaryButton onClick={home} className="min-w-72 text-xl"><RotateCcw className="h-6 w-6" aria-hidden /> {t.submitAnother}</PrimaryButton>
            : <PrimaryButton onClick={home} className="min-w-72 text-xl"><Home className="h-6 w-6" aria-hidden /> {t.returnHome}</PrimaryButton>}
          {qr && <p className="mt-4 text-sm text-white/60">{t.qrDone}</p>}
          {seconds > 0 && <p className="mt-4 text-sm text-white/60">{fmt(t.autoReturn, { s: left })}</p>}
        </div>
      </div>
    </div>
  )
}
