import { ChevronDown } from 'lucide-react'
import { useI18n } from '../i18n'
import type { Answer, Question } from '../types'
import { ChoiceCard, FieldError, RatingScale } from './Controls'

export const TEXTAREA_MAX = 5000
export const TEXT_MAX = 500
export const OTHER_MAX = 500

/** Returns a translated error for one answer, or null if it is valid. Mirrors the server rules. */
export function validateAnswer(q: Question, a: Answer | undefined, t: ReturnType<typeof useI18n>['t']): string | null {
  const v = a?.value ?? null
  const empty = v === null || v === '' || (Array.isArray(v) && v.length === 0) || (typeof v === 'string' && v.trim() === '')
  if (q.required && empty) return t.errRequired
  const otherValues = q.options.filter((o) => o.is_other).map((o) => o.value)
  const selectedOther = (Array.isArray(v) ? v : v ? [v] : []).some((x) => otherValues.includes(x))
  if (selectedOther && (a?.other_text ?? '').length > OTHER_MAX) return t.errOther
  return null
}

export function QuestionField({ q, number, total, answer, onChange, error }: {
  q: Question; number: number; total: number; answer: Answer | undefined; onChange: (a: Answer) => void; error: string | null
}) {
  const { t, pick, lang } = useI18n()
  const value = answer?.value ?? null
  const errId = `err-${q.key}`
  const isText = q.type === 'text' || q.type === 'textarea'
  const otherOpt = q.options.find((o) => o.is_other)
  const selected = Array.isArray(value) ? value : value ? [value] : []
  const showOther = otherOpt && selected.includes(otherOpt.value)

  const toggle = (v: string) => {
    const set = new Set(selected)
    set.has(v) ? set.delete(v) : set.add(v)
    const next = q.options.map((o) => o.value).filter((x) => set.has(x))
    onChange({ value: next, other_text: next.includes(otherOpt?.value ?? '\0') ? answer?.other_text : undefined })
  }
  const choose = (v: string) => onChange({ value: v, other_text: v === otherOpt?.value ? answer?.other_text : undefined })

  return (
    <fieldset className="card animate-rise p-6 sm:p-8" aria-describedby={error ? errId : undefined} id={`q-${q.key}`}>
      <legend className="sr-only">{pick(q.text)}</legend>
      <div className="mb-1 flex flex-wrap items-center gap-2 text-sm font-semibold uppercase tracking-wider">
        <span className="text-brand-blue">{t.question} {number} {t.of} {total}</span>
        <span className={`rounded-full px-2.5 py-0.5 text-xs normal-case tracking-normal ${q.required ? 'bg-navy-900/5 text-navy-900/70' : 'bg-brand-teal/10 text-[#00756F]'}`}>
          {q.required ? t.required : t.optional}
        </span>
      </div>
      <h2 className="text-xl font-bold leading-snug text-navy-900 sm:text-2xl" lang={lang}>{pick(q.text)}</h2>
      {(pick(q.description) || q.type === 'multiple') && (
        <p className="mt-2 text-[15px] text-ink-muted">{pick(q.description) || t.selectAll}</p>
      )}
      {isText && !q.required && <p className="mt-2 text-[15px] text-ink-muted">{t.writtenEncourage}</p>}

      <div className="mt-6">
        {q.type === 'rating' && (
          <RatingScale name={pick(q.text)} value={typeof value === 'string' ? value : null} onChange={choose} labels={q.options.map((o) => pick(o.label))} />
        )}

        {q.type === 'single' && (
          <div role="radiogroup" className="grid gap-3 sm:grid-cols-2">
            {q.options.map((o) => (
              <ChoiceCard key={o.value} selected={value === o.value} onSelect={() => choose(o.value)} title={pick(o.label)} />
            ))}
          </div>
        )}

        {q.type === 'multiple' && (
          <div className="grid gap-3 sm:grid-cols-2">
            {q.options.map((o) => (
              <ChoiceCard key={o.value} multi selected={selected.includes(o.value)} onSelect={() => toggle(o.value)} title={pick(o.label)} />
            ))}
          </div>
        )}

        {q.type === 'dropdown' && (
          <div className="relative">
            <select
              value={typeof value === 'string' ? value : ''}
              onChange={(e) => choose(e.target.value)}
              className="min-h-16 w-full appearance-none rounded-2xl border-2 border-navy-900/15 bg-white px-5 pr-12 text-lg text-navy-900 focus:border-brand-blue focus:outline-none"
            >
              <option value="">—</option>
              {q.options.map((o) => <option key={o.value} value={o.value}>{pick(o.label)}</option>)}
            </select>
            <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-6 w-6 -translate-y-1/2 text-navy-900/50" />
          </div>
        )}

        {isText && (
          <TextAnswer
            multiline={q.type === 'textarea'}
            max={q.type === 'textarea' ? TEXTAREA_MAX : TEXT_MAX}
            value={typeof value === 'string' ? value : ''}
            onChange={(v) => onChange({ value: v })}
            placeholder={t.writtenPlaceholder}
            label={pick(q.text)}
          />
        )}

        {showOther && (
          <div className="mt-4 animate-rise">
            <label className="mb-2 block text-[15px] font-semibold text-navy-900" htmlFor={`other-${q.key}`}>{t.pleaseSpecify}</label>
            <input
              id={`other-${q.key}`}
              value={answer?.other_text ?? ''}
              maxLength={OTHER_MAX}
              onChange={(e) => onChange({ value, other_text: e.target.value })}
              className="min-h-14 w-full rounded-xl border-2 border-navy-900/15 bg-white px-4 text-lg focus:border-brand-blue focus:outline-none"
            />
          </div>
        )}
      </div>
      <FieldError id={errId}>{error}</FieldError>
    </fieldset>
  )
}

function TextAnswer({ multiline, max, value, onChange, placeholder, label }: {
  multiline: boolean; max: number; value: string; onChange: (v: string) => void; placeholder: string; label: string
}) {
  const { t } = useI18n()
  const common = 'w-full rounded-2xl border-2 border-navy-900/15 bg-white px-5 py-4 text-lg leading-relaxed text-navy-900 placeholder:text-navy-900/35 focus:border-brand-blue focus:outline-none'
  return (
    <div>
      {multiline
        ? <textarea aria-label={label} rows={6} maxLength={max} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className={`${common} min-h-44 resize-y`} />
        : <input aria-label={label} maxLength={max} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className={`${common} min-h-16`} />}
      <p className={`mt-1 text-right text-sm ${max - value.length < 100 ? 'text-gold-700' : 'text-ink-muted'}`}>{max - value.length} {t.charactersLeft}</p>
    </div>
  )
}
