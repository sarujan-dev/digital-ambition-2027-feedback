import { ArrowRight, Clock, ShieldCheck } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Logo } from '../components/Brand'
import { LanguageSwitcher } from '../components/LanguageSwitcher'
import { PrimaryButton } from '../components/Controls'
import { StatusScreen } from '../components/StatusScreen'
import { useAudience } from '../AudienceLayout'
import { useI18n } from '../i18n'

export default function Welcome() {
  const { t } = useI18n()
  const { status, refresh } = useAudience()
  const navigate = useNavigate()
  if (status !== 'ready') return <StatusScreen status={status} onRetry={refresh} />

  return (
    <div className="horizon-bg relative flex min-h-dvh flex-col overflow-hidden text-white">
      {/* Horizon arc echoing the logo */}
      <div aria-hidden className="pointer-events-none absolute -bottom-[55vw] left-1/2 h-[80vw] w-[140vw] -translate-x-1/2 rounded-[50%] border-t-[3px] border-brand-teal/40" />
      <div aria-hidden className="pointer-events-none absolute -bottom-[57vw] left-1/2 h-[80vw] w-[140vw] -translate-x-1/2 rounded-[50%] border-t border-gold-400/30" />

      <header className="relative z-10 flex items-center justify-between gap-4 px-6 pt-6 sm:px-10">
        <p className="hidden text-sm font-medium text-white/70 sm:block">{t.organiser}</p>
        <LanguageSwitcher dark />
      </header>

      <main className="relative z-10 mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center px-6 py-10 text-center">
        <div className="animate-rise"><Logo plate className="h-20 sm:h-24" /></div>
        <p className="mt-6 animate-rise text-sm font-semibold uppercase tracking-[0.2em] text-gold-400">{t.event} · {t.eventDescription}</p>
        <p className="mt-2 animate-rise italic text-white/80">“{t.tagline}”</p>

        <h1 className="mt-8 animate-rise text-4xl font-extrabold leading-tight sm:text-6xl">
          <span className="block text-white">{t.project}</span>
          <span className="mt-1 block text-2xl font-semibold text-white/85 sm:text-3xl">{t.portalTitle}</span>
        </h1>
        <p className="mt-6 animate-rise bg-gradient-to-r from-gold-300 to-gold-600 bg-clip-text text-3xl font-extrabold text-transparent sm:text-4xl">{t.headline}</p>
        <p className="mx-auto mt-3 max-w-2xl animate-rise text-lg text-white/85">{t.supporting}</p>

        <div className="mt-8 max-w-2xl animate-rise space-y-3 rounded-3xl bg-white/[0.06] p-6 text-left text-[17px] leading-relaxed text-white/90 ring-1 ring-white/10 backdrop-blur-sm">
          {t.welcomeBody.map((p, i) => <p key={i} className={i === t.welcomeBody.length - 1 ? 'font-semibold text-gold-300' : ''}>{p}</p>)}
        </div>

        <PrimaryButton className="mt-10 min-w-72 animate-pop text-2xl" onClick={() => navigate('/feedback')}>
          {t.start} <ArrowRight className="h-7 w-7" aria-hidden />
        </PrimaryButton>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-white/65">
          <span className="inline-flex items-center gap-1.5"><Clock className="h-4 w-4" aria-hidden /> {t.takesAbout}</span>
          <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-4 w-4" aria-hidden /> {t.privacyTitle}</span>
        </div>
      </main>
    </div>
  )
}
