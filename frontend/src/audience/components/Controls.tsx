import { Check, Star } from 'lucide-react'
import type { ReactNode } from 'react'

/** Large touch-friendly single-select card. */
export function ChoiceCard({ selected, onSelect, title, description, icon, multi = false }: {
  selected: boolean; onSelect: () => void; title: ReactNode; description?: ReactNode; icon?: ReactNode; multi?: boolean
}) {
  return (
    <button
      type="button"
      role={multi ? 'checkbox' : 'radio'}
      aria-checked={selected}
      onClick={onSelect}
      className={`group relative flex w-full items-start gap-4 rounded-2xl border-2 p-5 text-left transition active:scale-[0.99] ${
        selected ? 'border-brand-blue bg-brand-blue/5 shadow-md shadow-brand-blue/10' : 'border-navy-900/10 bg-white hover:border-brand-blue/40'
      }`}
    >
      {icon && <span className={`grid h-14 w-14 shrink-0 place-items-center rounded-xl ${selected ? 'bg-brand-blue text-white' : 'bg-mist text-brand-blue'}`}>{icon}</span>}
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-semibold leading-snug text-navy-900">{title}</span>
        {description && <span className="mt-1 block text-[15px] leading-snug text-ink-muted">{description}</span>}
      </span>
      <span className={`mt-1 grid h-7 w-7 shrink-0 place-items-center border-2 transition ${multi ? 'rounded-lg' : 'rounded-full'} ${
        selected ? 'border-brand-blue bg-brand-blue text-white' : 'border-navy-900/20 bg-white'
      }`}>
        {selected && <Check className="h-4 w-4" strokeWidth={3} />}
      </span>
    </button>
  )
}

/** Five-point scale: a row of five on tablets (sm and up), a vertical list on narrow phone screens. */
export function RatingScale({ value, onChange, labels, name }: { value: string | null; onChange: (v: string) => void; labels: string[]; name: string }) {
  return (
    <div role="radiogroup" aria-label={name} className="grid grid-cols-1 gap-2 sm:grid-cols-5 sm:gap-3">
      {labels.map((label, i) => {
        const v = String(i + 1)
        const active = value === v
        const filled = value !== null && Number(value) >= i + 1
        return (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={`${v} – ${label}`}
            onClick={() => onChange(v)}
            className={`flex min-h-14 flex-row items-center justify-start gap-3 rounded-2xl border-2 px-4 py-2.5 text-left transition active:scale-[0.98] sm:min-h-32 sm:flex-col sm:gap-2 sm:px-1.5 sm:py-4 sm:text-center ${
              active ? 'border-gold-500 bg-gold-400/15 shadow-md shadow-gold-500/20' : 'border-navy-900/10 bg-white hover:border-gold-500/50'
            }`}
          >
            <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full text-lg font-bold sm:h-12 sm:w-12 sm:text-xl ${active ? 'sun-gradient text-navy-900' : filled ? 'bg-gold-400/30 text-navy-900' : 'bg-mist text-navy-900/70'}`}>
              {v}
            </span>
            <Star className={`h-4 w-4 shrink-0 ${filled ? 'fill-gold-500 text-gold-500' : 'text-navy-900/20'}`} aria-hidden />
            <span className="text-[15px] font-medium leading-tight text-navy-900 sm:text-sm">{label}</span>
          </button>
        )
      })}
    </div>
  )
}

export function FieldError({ children, id }: { children?: ReactNode; id?: string }) {
  if (!children) return null
  return <p id={id} role="alert" className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-[15px] font-medium text-red-700">{children}</p>
}

export function PrimaryButton({ children, className = '', ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...rest}
      className={`inline-flex min-h-16 items-center justify-center gap-3 rounded-2xl px-8 text-lg font-bold tracking-wide text-navy-900 shadow-lg shadow-gold-600/25 transition sun-gradient hover:brightness-105 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60 ${className}`}
    >
      {children}
    </button>
  )
}

export function SecondaryButton({ children, className = '', ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...rest}
      className={`inline-flex min-h-16 items-center justify-center gap-2 rounded-2xl border-2 border-navy-900/15 bg-white px-6 text-lg font-semibold text-navy-900 transition hover:border-navy-900/30 active:scale-[0.99] disabled:opacity-50 ${className}`}
    >
      {children}
    </button>
  )
}
