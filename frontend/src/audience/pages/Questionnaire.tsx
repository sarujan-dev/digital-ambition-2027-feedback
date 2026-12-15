import { ArrowLeft, ArrowRight, ClipboardCheck } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { PrimaryButton, SecondaryButton } from '../components/Controls'
import { Page, StartOverButton } from '../components/Page'
import { QuestionField, validateAnswer } from '../components/QuestionField'
import { StatusScreen } from '../components/StatusScreen'
import { useAudience } from '../AudienceLayout'
import { useI18n } from '../i18n'
import { useFeedback } from '../state/FeedbackContext'

export default function Questionnaire() {
  const { t, pick } = useI18n()
  const { status, refresh } = useAudience()
  const fb = useFeedback()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [errors, setErrors] = useState<Record<string, string>>({})

  const sections = fb.questionnaire?.sections ?? []
  const index = Math.min(Math.max(0, Number(params.get('section') ?? 0) || 0), Math.max(0, sections.length - 1))
  const section = sections[index]

  // Global question numbering across sections.
  const numbering = useMemo(() => {
    const map: Record<string, number> = {}
    let n = 0
    sections.forEach((s) => s.questions.forEach((q) => { map[q.key] = ++n }))
    return { map, total: n }
  }, [sections])

  useEffect(() => { window.scrollTo({ top: 0 }); setErrors({}) }, [index])

  if (fb.reference) return <Navigate to="/feedback/success" replace />
  if (!fb.registered) return <Navigate to="/feedback" replace />
  if (status !== 'ready' && !fb.questionnaire) return <StatusScreen status={status} onRetry={refresh} />
  if (!section) return <StatusScreen status="loading" />

  const answeredBefore = sections.slice(0, index).reduce((a, s) => a + s.questions.length, 0)
  const progress = (100 * answeredBefore) / Math.max(1, numbering.total)

  const next = () => {
    const errs: Record<string, string> = {}
    section.questions.forEach((q) => {
      const e = validateAnswer(q, fb.answers[q.key], t)
      if (e) errs[q.key] = e
    })
    setErrors(errs)
    const first = Object.keys(errs)[0]
    if (first) {
      document.getElementById(`q-${first}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }
    if (index < sections.length - 1) setParams({ section: String(index + 1) })
    else navigate('/feedback/review')
  }
  const back = () => (index === 0 ? navigate('/feedback') : setParams({ section: String(index - 1) }))
  const isLast = index === sections.length - 1

  return (
    <Page progress={progress} step={`${t.section} ${section.key} · ${index + 1} ${t.of} ${sections.length}`}>
      <div className="mb-6 flex items-start justify-between gap-4">
        <div className="animate-rise">
          <p className="text-sm font-bold uppercase tracking-[0.18em] text-gold-700">{t.section} {section.key}</p>
          <h1 className="mt-1 text-3xl font-extrabold leading-tight text-navy-900">{pick(section.title)}</h1>
          {section.description && pick(section.description) && <p className="mt-2 max-w-2xl text-[17px] text-ink-muted">{pick(section.description)}</p>}
        </div>
        <StartOverButton />
      </div>

      {Object.keys(errors).length > 0 && (
        <p role="alert" className="mb-4 rounded-xl bg-red-50 px-4 py-3 font-semibold text-red-700">{t.errFix}</p>
      )}

      <div className="space-y-5">
        {section.questions.map((q) => (
          <QuestionField
            key={q.key}
            q={q}
            number={numbering.map[q.key]}
            total={numbering.total}
            answer={fb.answers[q.key]}
            error={errors[q.key] ?? null}
            onChange={(a) => {
              fb.setAnswer(q.key, a)
              if (errors[q.key]) setErrors((e) => { const c = { ...e }; delete c[q.key]; return c })
            }}
          />
        ))}
      </div>

      <div className="sticky bottom-0 -mx-5 mt-8 grid grid-cols-[auto_1fr] gap-3 bg-gradient-to-t from-mist via-mist to-mist/0 px-5 pb-5 pt-6">
        <SecondaryButton onClick={back}><ArrowLeft className="h-5 w-5" aria-hidden /> {t.back}</SecondaryButton>
        <PrimaryButton onClick={next}>
          {isLast ? <>{t.reviewAnswers} <ClipboardCheck className="h-6 w-6" aria-hidden /></> : <>{t.continue} <ArrowRight className="h-6 w-6" aria-hidden /></>}
        </PrimaryButton>
      </div>
    </Page>
  )
}
