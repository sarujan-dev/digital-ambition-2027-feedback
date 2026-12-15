import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { Logo } from './Brand'
import { LanguageSwitcher } from './LanguageSwitcher'
import { useI18n } from '../i18n'
import { useFeedback } from '../state/FeedbackContext'
import { PrimaryButton, SecondaryButton } from './Controls'

/** Light page frame used by the registration, questionnaire and review screens. */
export function Page({ children, progress, step }: { children: ReactNode; progress?: number; step?: string }) {
  const { t } = useI18n()
  return (
    <div className="min-h-dvh bg-mist">
      <header className="sticky top-0 z-30 border-b border-navy-900/5 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-5 py-3">
          <div className="flex items-center gap-4">
            <Logo className="h-10 sm:h-11" />
            <div className="hidden border-l border-navy-900/10 pl-4 md:block">
              <p className="text-sm font-bold text-navy-900">{t.project}</p>
              <p className="text-xs text-ink-muted">{t.portalTitle}</p>
            </div>
          </div>
          <LanguageSwitcher />
        </div>
        {progress !== undefined && (
          <div className="mx-auto max-w-4xl px-5 pb-3">
            <div className="mb-1.5 flex justify-between text-sm font-medium text-ink-muted"><span>{step}</span><span>{Math.round(progress)}%</span></div>
            <div className="h-2.5 overflow-hidden rounded-full bg-navy-900/10" role="progressbar" aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full rounded-full sun-gradient transition-all duration-500" style={{ width: `${progress}%` }} />
            </div>
          </div>
        )}
      </header>
      <main className="mx-auto max-w-4xl px-5 pb-16 pt-6">{children}</main>
    </div>
  )
}

export function StartOverButton() {
  const { t } = useI18n()
  const { reset } = useFeedback()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="inline-flex items-center gap-2 rounded-xl px-3 py-2 text-[15px] font-semibold text-ink-muted hover:bg-white hover:text-navy-900">
        <RotateCcw className="h-4 w-4" aria-hidden /> {t.startOver}
      </button>
      {open && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-navy-950/60 p-6" role="alertdialog" aria-modal="true">
          <div className="card w-full max-w-md animate-pop p-7">
            <p className="text-lg font-semibold text-navy-900">{t.startOverConfirm}</p>
            <div className="mt-6 grid grid-cols-2 gap-3">
              <SecondaryButton onClick={() => setOpen(false)}>{t.cancel}</SecondaryButton>
              <PrimaryButton className="!text-base" onClick={() => { reset(); navigate('/', { replace: true }) }}>{t.confirm}</PrimaryButton>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
