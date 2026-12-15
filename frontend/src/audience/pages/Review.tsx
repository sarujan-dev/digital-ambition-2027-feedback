import { isQrMode } from '../../lib/device'
import axios from 'axios'
import { ArrowLeft, Loader2, Pencil, Send, WifiOff } from 'lucide-react'
import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { isNetworkError, publicApi } from '../../lib/api'
import { PrimaryButton, SecondaryButton } from '../components/Controls'
import { Page, StartOverButton } from '../components/Page'
import { validateAnswer } from '../components/QuestionField'
import { useI18n } from '../i18n'
import { useFeedback } from '../state/FeedbackContext'
import type { Answer, Question } from '../types'

type SubmitState = { kind: 'idle' } | { kind: 'sending' } | { kind: 'network' } | { kind: 'invalid'; keys: string[] } | { kind: 'error'; message: string }

export default function Review() {
  const { t, pick } = useI18n()
  const fb = useFeedback()
  const navigate = useNavigate()
  const [state, setState] = useState<SubmitState>({ kind: 'idle' })

  // After a confirmed submit the participant state is cleared before the route changes; go to the
  // thank-you page rather than bouncing back to the (now empty) registration form.
  if (fb.reference) return <Navigate to="/feedback/success" replace />
  if (!fb.registered || !fb.questionnaire) return <Navigate to="/feedback" replace />
  const q = fb.questionnaire
  const p = fb.participant

  // Final client-side check (the server validates again).
  const invalid = q.sections.flatMap((s, i) => s.questions.filter((qq) => validateAnswer(qq, fb.answers[qq.key], t)).map(() => i))

  const submit = async () => {
    if (state.kind === 'sending') return
    if (invalid.length) { navigate(`/feedback/questionnaire?section=${invalid[0]}`); return }
    setState({ kind: 'sending' })
    const answers: Record<string, Answer> = {}
    q.sections.forEach((s) => s.questions.forEach((qq) => {
      const a = fb.answers[qq.key]
      answers[qq.key] = { value: a?.value ?? null, ...(a?.other_text ? { other_text: a.other_text } : {}) }
    }))
    try {
      const { data } = await publicApi.post<{ reference_number: string }>('/submissions', {
        client_submission_id: fb.clientId, // same id on every retry → the server never stores a duplicate
        questionnaire_version_id: q.version_id,
        participant: {
          full_name: p.full_name,
          participant_category: p.participant_category,
          government_office: p.participant_category === 'government' ? p.government_office : null,
          age_category: p.age_category,
          under_18: p.under_18,
          preferred_language: p.preferred_language,
        },
        consent: { participant: p.consent, guardian: p.guardian_consent, consent_text_version: fb.settings?.consent_text_version ?? 'unknown' },
        answers,
      }, { timeout: 30000 })
      // Only now – after the server confirmed – is the participant told it worked.
      fb.complete(data.reference_number)
      navigate('/feedback/success', { replace: true })
    } catch (e) {
      if (isNetworkError(e)) setState({ kind: 'network' })
      else if (axios.isAxiosError(e) && e.response?.status === 422) {
        const errs = Object.keys((e.response.data as { errors?: Record<string, string[]> }).errors ?? {})
        const keys = errs.filter((k) => k.startsWith('answers.')).map((k) => k.split('.')[1])
        setState(keys.length ? { kind: 'invalid', keys } : { kind: 'error', message: Object.values((e.response.data as { errors: Record<string, string[]> }).errors).flat()[0] === 'minors_not_permitted' ? t.minorsNotPermitted : t.errFix })
      } else {
        const code = axios.isAxiosError(e) ? (e.response?.data as { code?: string } | undefined)?.code : undefined
        setState({ kind: 'error', message: code === 'qr_invalid' ? t.qrInvalid : code === 'qr_disabled' ? t.qrDisabled : t.errServer })
      }
    }
  }

  const display = (qq: Question, a: Answer | undefined) => {
    const v = a?.value
    if (v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length)) return <span className="italic text-ink-muted">{t.notAnswered}</span>
    if (qq.type === 'text' || qq.type === 'textarea') return <span className="whitespace-pre-wrap">{v as string}</span>
    const vals = Array.isArray(v) ? v : [v]
    const labels = vals.map((x) => {
      const o = qq.options.find((oo) => oo.value === x)
      const l = o ? pick(o.label) : x
      return qq.type === 'rating' ? `${x} – ${l}` : l
    })
    return (
      <ul className="flex flex-wrap gap-2">
        {labels.map((l, i) => <li key={i} className="rounded-full bg-brand-blue/10 px-3 py-1 font-medium text-navy-900">{l}</li>)}
        {a?.other_text && <li className="rounded-full bg-gold-400/20 px-3 py-1 font-medium text-navy-900">“{a.other_text}”</li>}
      </ul>
    )
  }

  let n = 0
  const detailRows: [string, string][] = [
    [t.fullName, p.full_name],
    [t.category, p.participant_category === 'government' ? t.catGov : t.catPublic],
    ...(p.participant_category === 'government' ? [[t.office, p.government_office] as [string, string]] : []),
    [t.age, t.ages[p.age_category] ?? p.age_category],
    [t.language, p.preferred_language === 'ta' ? 'தமிழ் – Tamil' : p.preferred_language === 'si' ? 'සිංහල – Sinhala' : 'English'],
  ]

  return (
    <Page progress={100} step={t.reviewTitle}>
      <div className="mb-6 flex items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-navy-900">{t.reviewTitle}</h1>
          <p className="mt-1 text-lg text-ink-muted">{t.reviewIntro}</p>
        </div>
        <StartOverButton />
      </div>

      <section className="card mb-5 p-6 sm:p-8">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-navy-900">{t.yourDetails}</h2>
          <EditLink onClick={() => navigate('/feedback')} label={t.edit} />
        </div>
        <dl className="mt-4 divide-y divide-navy-900/5">
          {detailRows.map(([k, v]) => (
            <div key={k} className="grid gap-1 py-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:gap-6">
              <dt className="text-[15px] text-ink-muted">{k}</dt><dd className="text-[17px] font-semibold text-navy-900">{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      {q.sections.map((s, si) => (
        <section key={s.key} className="card mb-5 p-6 sm:p-8">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-xl font-bold text-navy-900"><span className="text-gold-700">{t.section} {s.key} · </span>{pick(s.title)}</h2>
            <EditLink onClick={() => navigate(`/feedback/questionnaire?section=${si}`)} label={t.edit} />
          </div>
          <ol className="mt-4 space-y-5">
            {s.questions.map((qq) => {
              n += 1
              const flagged = state.kind === 'invalid' && state.keys.includes(qq.key)
              return (
                <li key={qq.key} className={flagged ? 'rounded-xl bg-red-50 p-3 ring-1 ring-red-200' : ''}>
                  <p className="text-[15px] font-semibold text-ink-muted">{n}. {pick(qq.text)}</p>
                  <div className="mt-1.5 text-[17px] text-navy-900">{display(qq, fb.answers[qq.key])}</div>
                </li>
              )
            })}
          </ol>
        </section>
      ))}

      {state.kind === 'network' && (
        <div role="alert" className="mb-4 flex items-start gap-3 rounded-2xl bg-red-50 p-5 text-red-800 ring-1 ring-red-200">
          <WifiOff className="mt-0.5 h-6 w-6 shrink-0" aria-hidden /><p className="text-[17px] font-semibold">{isQrMode() ? t.offlineSubmitPhone : t.offlineSubmit}</p>
        </div>
      )}
      {(state.kind === 'invalid' || state.kind === 'error') && (
        <p role="alert" className="mb-4 rounded-2xl bg-red-50 p-5 text-[17px] font-semibold text-red-800 ring-1 ring-red-200">{state.kind === 'error' ? state.message : t.errFix}</p>
      )}

      <div className="sticky bottom-0 -mx-5 grid grid-cols-[auto_1fr] gap-3 bg-gradient-to-t from-mist via-mist to-mist/0 px-5 pb-5 pt-6">
        <SecondaryButton onClick={() => navigate(`/feedback/questionnaire?section=${q.sections.length - 1}`)} disabled={state.kind === 'sending'}>
          <ArrowLeft className="h-5 w-5" aria-hidden /> {t.back}
        </SecondaryButton>
        <PrimaryButton onClick={submit} disabled={state.kind === 'sending'} aria-busy={state.kind === 'sending'}>
          {state.kind === 'sending'
            ? <><Loader2 className="h-6 w-6 animate-spin" aria-hidden /> {t.submitting}</>
            : <>{state.kind === 'network' ? t.retry : t.submit} <Send className="h-6 w-6" aria-hidden /></>}
        </PrimaryButton>
      </div>
    </Page>
  )
}

function EditLink({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-[15px] font-semibold text-brand-blue hover:bg-brand-blue/5">
      <Pencil className="h-4 w-4" aria-hidden /> {label}
    </button>
  )
}
