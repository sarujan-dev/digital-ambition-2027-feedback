import { AlertTriangle, Inbox, Loader2 } from 'lucide-react'
import type { ReactNode } from 'react'

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-navy-900">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-ink-muted">{subtitle}</p>}
      </div>
      {actions && <div className="no-print flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}

export function Card({ children, className = '', title, subtitle, actions }: { children: ReactNode; className?: string; title?: ReactNode; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <section className={`card p-5 ${className}`}>
      {(title || actions) && (
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            {title && <h2 className="text-[15px] font-semibold text-navy-900">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-xs text-ink-muted">{subtitle}</p>}
          </div>
          {actions && <div className="no-print flex shrink-0 items-center gap-1">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  )
}

export function StatCard({ label, value, hint, icon, accent = 'blue' }: { label: string; value: ReactNode; hint?: ReactNode; icon?: ReactNode; accent?: 'blue' | 'gold' | 'teal' | 'navy' }) {
  const ring = { blue: 'bg-brand-blue/10 text-brand-blue', gold: 'bg-gold-400/20 text-gold-700', teal: 'bg-brand-teal/10 text-[#00756F]', navy: 'bg-navy-900/10 text-navy-900' }[accent]
  return (
    <div className="card flex items-start gap-4 p-5">
      {icon && <div className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${ring}`}>{icon}</div>}
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">{label}</p>
        <p className="mt-1 text-3xl font-bold tabular-nums text-navy-900">{value}</p>
        {hint && <p className="mt-1 text-xs text-ink-muted">{hint}</p>}
      </div>
    </div>
  )
}

export function Button({ variant = 'secondary', size = 'md', className = '', children, ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'gold'; size?: 'sm' | 'md' }) {
  const v = {
    primary: 'bg-navy-900 text-white hover:bg-navy-800',
    gold: 'sun-gradient text-navy-900 hover:brightness-105',
    secondary: 'bg-white text-navy-900 ring-1 ring-navy-900/15 hover:bg-mist',
    ghost: 'text-navy-900 hover:bg-navy-900/5',
    danger: 'bg-red-600 text-white hover:bg-red-700',
  }[variant]
  const s = size === 'sm' ? 'h-8 px-3 text-xs' : 'h-10 px-4 text-sm'
  return <button {...rest} className={`inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${v} ${s} ${className}`}>{children}</button>
}

export function Badge({ children, tone = 'slate' }: { children: ReactNode; tone?: 'slate' | 'blue' | 'gold' | 'teal' | 'red' | 'green' }) {
  const t = {
    slate: 'bg-navy-900/5 text-navy-900/80', blue: 'bg-brand-blue/10 text-brand-blue', gold: 'bg-gold-400/20 text-gold-700',
    teal: 'bg-brand-teal/10 text-[#00756F]', red: 'bg-red-50 text-red-700', green: 'bg-green-50 text-green-700',
  }[tone]
  return <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ${t}`}>{children}</span>
}

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return <div className="flex items-center justify-center gap-2 py-16 text-sm text-ink-muted"><Loader2 className="h-5 w-5 animate-spin" /> {label}</div>
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex items-center gap-3 rounded-xl bg-red-50 p-4 text-sm text-red-800 ring-1 ring-red-200">
      <AlertTriangle className="h-5 w-5 shrink-0" /> <span className="flex-1">{message}</span>
      {onRetry && <Button size="sm" onClick={onRetry}>Retry</Button>}
    </div>
  )
}

export function Empty({ children = 'No submissions yet.' }: { children?: ReactNode }) {
  return <div className="flex flex-col items-center justify-center gap-2 py-12 text-sm text-ink-muted"><Inbox className="h-8 w-8 text-navy-900/20" />{children}</div>
}

/** Sample-size badge; warns when a group is too small to generalise from. */
export function SampleSize({ n, threshold = 10 }: { n: number; threshold?: number }) {
  if (n > 0 && n < threshold) return <Badge tone="gold"><AlertTriangle className="h-3 w-3" /> n = {n} · small sample</Badge>
  return <Badge>n = {n}</Badge>
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-ink-muted">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-ink-muted">{hint}</span>}
    </label>
  )
}

export const inputCls = 'h-10 w-full rounded-lg border border-navy-900/15 bg-white px-3 text-sm text-navy-900 focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-brand-blue/15'

export function Modal({ title, children, onClose, wide = false }: { title: string; children: ReactNode; onClose: () => void; wide?: boolean }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-navy-950/50 p-4" role="dialog" aria-modal="true" aria-label={title} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`card w-full ${wide ? 'max-w-3xl' : 'max-w-lg'} animate-rise p-6`}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-navy-900">{title}</h2>
          <button onClick={onClose} className="rounded-lg px-2 py-1 text-ink-muted hover:bg-mist" aria-label="Close">✕</button>
        </div>
        {children}
      </div>
    </div>
  )
}
