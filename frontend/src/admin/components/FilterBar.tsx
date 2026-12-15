import { ChevronDown, Filter, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { AGE, CATEGORY, LANGUAGE, SOURCE, SUPPORT } from '../lib/labels'
import { isFiltered, type Filters } from '../lib/filters'
import { useApi } from '../lib/useApi'
import { inputCls } from './ui'

function MultiSelect({ label, options, value, onChange }: { label: string; options: Record<string, string>; value: string[]; onChange: (v: string[]) => void }) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', h)
    return () => document.removeEventListener('mousedown', h)
  }, [])
  const summary = value.length === 0 ? 'All' : value.length === 1 ? options[value[0]] : `${value.length} selected`
  return (
    <div className="relative" ref={ref}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open}
        className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm ring-1 transition ${value.length ? 'bg-brand-blue/10 text-brand-blue ring-brand-blue/30' : 'bg-white text-navy-900 ring-navy-900/15 hover:bg-mist'}`}>
        <span className="text-ink-muted">{label}:</span> <span className="font-semibold">{summary}</span> <ChevronDown className="h-4 w-4 opacity-60" />
      </button>
      {open && (
        <div className="absolute left-0 top-11 z-30 min-w-52 rounded-xl bg-white p-1.5 shadow-xl ring-1 ring-navy-900/10">
          {Object.entries(options).map(([k, l]) => {
            const on = value.includes(k)
            return (
              <button key={k} type="button" onClick={() => onChange(on ? value.filter((x) => x !== k) : [...value, k])}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm hover:bg-mist">
                <span className={`grid h-4 w-4 place-items-center rounded border ${on ? 'border-brand-blue bg-brand-blue text-white' : 'border-navy-900/30'}`}>{on && '✓'}</span>{l}
              </button>
            )
          })}
          {value.length > 0 && <button type="button" onClick={() => onChange([])} className="mt-1 w-full rounded-lg px-2.5 py-1.5 text-left text-xs font-semibold text-ink-muted hover:bg-mist">Clear</button>}
        </div>
      )}
    </div>
  )
}

export type FilterKey = 'category' | 'age' | 'language' | 'office' | 'date' | 'rating' | 'support'

export function FilterBar({ filters, set, clear, show = ['category', 'age', 'language', 'office', 'date'], fixed = [] }: {
  filters: Filters; set: (p: Partial<Filters>) => void; clear: () => void; show?: FilterKey[]; fixed?: string[]
}) {
  const offices = useApi<{ offices: { name: string; count: number }[] }>(show.includes('office') ? '/analytics/offices' : null)
  return (
    <div className="no-print mb-6 flex flex-wrap items-center gap-2 rounded-xl bg-white/70 p-2 ring-1 ring-navy-900/5">
      <Filter className="ml-1 h-4 w-4 text-ink-muted" aria-hidden />
      {show.includes('category') && <MultiSelect label="Category" options={CATEGORY} value={filters.category} onChange={(v) => set({ category: v })} />}
      {show.includes('age') && <MultiSelect label="Age" options={AGE} value={filters.age} onChange={(v) => set({ age: v })} />}
      {show.includes('language') && <MultiSelect label="Language" options={LANGUAGE} value={filters.language} onChange={(v) => set({ language: v })} />}
      {show.includes('rating') && <MultiSelect label="Rating" options={{ 1: '1', 2: '2', 3: '3', 4: '4', 5: '5' }} value={filters.rating} onChange={(v) => set({ rating: v })} />}
      {show.includes('support') && <MultiSelect label="Support" options={SUPPORT} value={filters.support} onChange={(v) => set({ support: v })} />}
      {/* How the response was collected; shown on every page so tablet and QR responses can be compared. */}
      {!fixed.includes('channel') && <MultiSelect label="Source" options={SOURCE} value={filters.channel} onChange={(v) => set({ channel: v })} />}
      {show.includes('office') && (
        <select aria-label="Government office" value={filters.office} onChange={(e) => set({ office: e.target.value })} className={`${inputCls} !h-9 !w-auto max-w-64`}>
          <option value="">Office: All</option>
          {offices.data?.offices.map((o) => <option key={o.name} value={o.name}>{o.name} ({o.count})</option>)}
        </select>
      )}
      {show.includes('date') && (
        <div className="flex items-center gap-1 text-sm">
          <input type="date" aria-label="From date" value={filters.from} onChange={(e) => set({ from: e.target.value })} className={`${inputCls} !h-9 !w-auto`} />
          <span className="text-ink-muted">–</span>
          <input type="date" aria-label="To date" value={filters.to} onChange={(e) => set({ to: e.target.value })} className={`${inputCls} !h-9 !w-auto`} />
        </div>
      )}
      {isFiltered(filters, fixed) && (
        <button onClick={clear} className="inline-flex h-9 items-center gap-1 rounded-lg px-2.5 text-sm font-semibold text-ink-muted hover:bg-mist hover:text-navy-900"><X className="h-4 w-4" /> Clear filters</button>
      )}
    </div>
  )
}
