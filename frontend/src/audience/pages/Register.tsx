import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowRight, Building2, ShieldCheck, Users } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { ChoiceCard, FieldError, PrimaryButton } from '../components/Controls'
import { Page, StartOverButton } from '../components/Page'
import { StatusScreen } from '../components/StatusScreen'
import { useAudience } from '../AudienceLayout'
import { LANGS, useI18n, type Lang } from '../i18n'
import { useFeedback } from '../state/FeedbackContext'
import { AGE_KEYS, isMinor, MIXED_AGES, type Participant } from '../types'

function makeSchema(t: ReturnType<typeof useI18n>['t']) {
  return z.object({
    full_name: z.string().transform((s) => s.trim().replace(/\s+/g, ' '))
      .pipe(z.string().min(1, t.errName).min(2, t.errNameShort).max(150, t.errNameLong).regex(/^[^<>]*$/, t.errNameChars)),
    participant_category: z.enum(['public', 'government', ''] as const),
    government_office: z.string().transform((s) => s.trim().replace(/\s+/g, ' ')),
    age_category: z.string(),
    under_18: z.boolean().nullable(),
    preferred_language: z.enum(['en', 'ta', 'si', ''] as const),
    consent: z.boolean(),
    guardian_consent: z.boolean(),
  }).superRefine((v, ctx) => {
    const issue = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message })
    if (!v.participant_category) issue('participant_category', t.errCategory)
    if (v.participant_category === 'government') {
      if (v.government_office.length < 2) issue('government_office', t.errOffice)
      else if (v.government_office.length > 190 || /[<>]/.test(v.government_office)) issue('government_office', t.errOffice)
    }
    if (!v.age_category) issue('age_category', t.errAge)
    if (MIXED_AGES.includes(v.age_category) && v.under_18 === null) issue('under_18', t.errUnder18)
    if (!v.preferred_language) issue('preferred_language', t.errLanguage)
    if (!v.consent) issue('consent', t.errConsent)
    if (isMinor(v) && !v.guardian_consent) issue('guardian_consent', t.errGuardian)
  })
}

export default function Register() {
  const { t, lang, setLang } = useI18n()
  const { status, refresh } = useAudience()
  const fb = useFeedback()
  const navigate = useNavigate()
  const schema = useMemo(() => makeSchema(t), [t])

  const { control, register, handleSubmit, setValue, formState: { errors }, trigger, getValues } = useForm<Participant>({
    resolver: zodResolver(schema) as never,
    defaultValues: { ...fb.participant, preferred_language: fb.participant.preferred_language || lang },
    mode: 'onTouched',
  })
  const values = useWatch({ control }) as Participant

  // Keep the session copy current so nothing is lost when moving between screens.
  useEffect(() => { fb.setParticipant({ ...fb.participant, ...values }) }, [JSON.stringify(values)]) // eslint-disable-line react-hooks/exhaustive-deps
  // Re-translate visible validation messages when the language changes.
  useEffect(() => { if (Object.keys(errors).length) trigger() }, [t]) // eslint-disable-line react-hooks/exhaustive-deps

  // Navigate only once the "registered" state has been committed, so the questionnaire's guard never sees stale state.
  const [proceed, setProceed] = useState(false)
  useEffect(() => { if (proceed && fb.registered) navigate('/feedback/questionnaire') }, [proceed, fb.registered]) // eslint-disable-line react-hooks/exhaustive-deps

  if (status !== 'ready') return <StatusScreen status={status} onRetry={refresh} />

  const minor = isMinor(values)
  const blocked = minor && fb.settings?.minor_policy === 'not_permitted'


  const onSubmit = (data: Participant) => {
    fb.setParticipant({ ...data, government_office: data.participant_category === 'government' ? data.government_office : '' })
    fb.markRegistered()
    setProceed(true)
  }

  const label = 'mb-3 block text-lg font-bold text-navy-900'

  return (
    <Page>
      <div className="mb-6 flex items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-navy-900">{t.regTitle}</h1>
          <p className="mt-1 text-[17px] text-ink-muted">{t.regIntro}</p>
        </div>
        <StartOverButton />
      </div>

      <form onSubmit={handleSubmit(onSubmit, () => document.querySelector('[role="alert"]')?.scrollIntoView({ behavior: 'smooth', block: 'center' }))} noValidate className="space-y-5">
        <section className="card p-6 sm:p-8">
          <label htmlFor="full_name" className={label}>{t.fullName} <span className="text-red-600" aria-hidden>*</span></label>
          <input
            id="full_name"
            {...register('full_name')}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            maxLength={150}
            placeholder={t.fullNamePlaceholder}
            aria-invalid={!!errors.full_name}
            className="min-h-16 w-full rounded-2xl border-2 border-navy-900/15 bg-white px-5 text-xl text-navy-900 placeholder:text-navy-900/35 focus:border-brand-blue focus:outline-none"
          />
          <FieldError>{errors.full_name?.message}</FieldError>
        </section>

        <section className="card p-6 sm:p-8">
          <p className={label} id="cat-label">{t.category} <span className="text-red-600" aria-hidden>*</span></p>
          <Controller control={control} name="participant_category" render={({ field }) => (
            <div role="radiogroup" aria-labelledby="cat-label" className="grid gap-4 sm:grid-cols-2">
              <ChoiceCard selected={field.value === 'public'} icon={<Users className="h-7 w-7" />} title={t.catPublic} description={t.catPublicDesc}
                onSelect={() => { field.onChange('public'); setValue('government_office', '') }} />
              <ChoiceCard selected={field.value === 'government'} icon={<Building2 className="h-7 w-7" />} title={t.catGov} description={t.catGovDesc}
                onSelect={() => field.onChange('government')} />
            </div>
          )} />
          <FieldError>{errors.participant_category?.message}</FieldError>

          {values.participant_category === 'government' && (
            <div className="mt-6 animate-rise">
              <label htmlFor="government_office" className={label}>{t.office} <span className="text-red-600" aria-hidden>*</span></label>
              <input
                id="government_office"
                {...register('government_office')}
                autoComplete="off"
                maxLength={190}
                placeholder={t.officePlaceholder}
                aria-invalid={!!errors.government_office}
                className="min-h-16 w-full rounded-2xl border-2 border-navy-900/15 bg-white px-5 text-xl text-navy-900 placeholder:text-navy-900/35 focus:border-brand-blue focus:outline-none"
              />
              <FieldError>{errors.government_office?.message}</FieldError>
            </div>
          )}
        </section>

        <section className="card p-6 sm:p-8">
          <p className={label} id="age-label">{t.age} <span className="text-red-600" aria-hidden>*</span></p>
          <Controller control={control} name="age_category" render={({ field }) => (
            <div role="radiogroup" aria-labelledby="age-label" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {AGE_KEYS.map((k) => (
                <button key={k} type="button" role="radio" aria-checked={field.value === k}
                  onClick={() => { field.onChange(k); if (!MIXED_AGES.includes(k)) setValue('under_18', null); if (!isMinor({ age_category: k, under_18: getValues('under_18') })) setValue('guardian_consent', false) }}
                  className={`min-h-16 rounded-2xl border-2 px-3 text-lg font-semibold transition active:scale-[0.98] ${field.value === k ? 'border-brand-blue bg-brand-blue text-white shadow-md' : 'border-navy-900/10 bg-white text-navy-900 hover:border-brand-blue/40'}`}>
                  {t.ages[k]}
                </button>
              ))}
            </div>
          )} />
          <FieldError>{errors.age_category?.message}</FieldError>

          {MIXED_AGES.includes(values.age_category) && (
            <div className="mt-6 animate-rise">
              <p className={label} id="u18-label">{t.under18}</p>
              <Controller control={control} name="under_18" render={({ field }) => (
                <div role="radiogroup" aria-labelledby="u18-label" className="grid max-w-md grid-cols-2 gap-3">
                  {[true, false].map((v) => (
                    <ChoiceCard key={String(v)} selected={field.value === v} title={v ? t.yes : t.no} onSelect={() => { field.onChange(v); if (!v) setValue('guardian_consent', false) }} />
                  ))}
                </div>
              )} />
              <FieldError>{errors.under_18?.message}</FieldError>
            </div>
          )}
        </section>

        <section className="card p-6 sm:p-8">
          <p className={label} id="lang-label">{t.language} <span className="text-red-600" aria-hidden>*</span></p>
          <Controller control={control} name="preferred_language" render={({ field }) => (
            <div role="radiogroup" aria-labelledby="lang-label" className="grid gap-3 sm:grid-cols-3">
              {LANGS.map((l) => (
                <ChoiceCard key={l.code} selected={field.value === l.code}
                  title={<span lang={l.code}>{l.code === 'en' ? 'English' : `${l.native} – ${l.label}`}</span>}
                  onSelect={() => { field.onChange(l.code); setLang(l.code as Lang) }} />
              ))}
            </div>
          )} />
          <FieldError>{errors.preferred_language?.message}</FieldError>
        </section>

        <section className="card border-l-4 border-brand-teal p-6 sm:p-8">
          <h2 className="flex items-center gap-2 text-lg font-bold text-navy-900"><ShieldCheck className="h-6 w-6 text-brand-teal" aria-hidden /> {t.privacyTitle}</h2>
          <p className="mt-2 text-[17px] leading-relaxed text-ink">{t.privacy}</p>
          <p className="mt-2 text-[15px] text-ink-muted">{t.privacyMore}</p>
          <ConsentBox control={control} name="consent" text={t.consent} />
          <FieldError>{errors.consent?.message}</FieldError>

          {minor && !blocked && (
            <div className="mt-6 animate-rise rounded-2xl bg-gold-400/15 p-5 ring-1 ring-gold-500/30">
              <p className="text-[16px] font-semibold text-navy-900">{t.minorNotice}</p>
              <ConsentBox control={control} name="guardian_consent" text={t.guardianConsent} />
              <FieldError>{errors.guardian_consent?.message}</FieldError>
            </div>
          )}
          {blocked && <FieldError>{t.minorsNotPermitted}</FieldError>}
        </section>

        <PrimaryButton type="submit" disabled={blocked} className="w-full text-xl">
          {t.continueToFeedback} <ArrowRight className="h-6 w-6" aria-hidden />
        </PrimaryButton>
      </form>
    </Page>
  )
}

function ConsentBox({ control, name, text }: { control: ReturnType<typeof useForm<Participant>>['control']; name: 'consent' | 'guardian_consent'; text: string }) {
  return (
    <Controller control={control} name={name} render={({ field }) => (
      <button type="button" role="checkbox" aria-checked={field.value} onClick={() => field.onChange(!field.value)}
        className={`mt-4 flex w-full items-start gap-4 rounded-2xl border-2 p-4 text-left transition ${field.value ? 'border-brand-teal bg-brand-teal/5' : 'border-navy-900/15 bg-white'}`}>
        <span className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg border-2 ${field.value ? 'border-brand-teal bg-brand-teal text-white' : 'border-navy-900/25'}`}>
          {field.value && <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={3}><path d="M5 12l5 5L20 7" /></svg>}
        </span>
        <span className="text-[17px] font-medium leading-snug text-navy-900">{text}</span>
      </button>
    )} />
  )
}
