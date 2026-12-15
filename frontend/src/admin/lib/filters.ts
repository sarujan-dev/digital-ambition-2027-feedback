import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'

export type Filters = { category: string[]; age: string[]; language: string[]; office: string; from: string; to: string; rating: string[]; support: string[]; channel: string[] }
const LIST_KEYS = ['category', 'age', 'language', 'rating', 'support', 'channel'] as const

/** Analytics filters live in the URL, so views can be bookmarked and shared between organisers. */
export function useFilters(fixed: Partial<Filters> = {}) {
  const [params, setParams] = useSearchParams()
  const filters: Filters = useMemo(() => {
    const list = (k: string) => (params.get(k) ?? '').split(',').filter(Boolean)
    return {
      category: list('category'), age: list('age'), language: list('language'), rating: list('rating'), support: list('support'), channel: list('channel'),
      office: params.get('office') ?? '', from: params.get('from') ?? '', to: params.get('to') ?? '',
      ...fixed,
    }
  }, [params, JSON.stringify(fixed)]) // eslint-disable-line react-hooks/exhaustive-deps

  const set = useCallback((patch: Partial<Filters>) => {
    setParams((prev) => {
      const next = new URLSearchParams(prev)
      Object.entries(patch).forEach(([k, v]) => {
        const s = Array.isArray(v) ? v.join(',') : (v ?? '')
        if (s) next.set(k, s); else next.delete(k)
      })
      next.delete('page')
      return next
    }, { replace: true })
  }, [setParams])

  const clear = useCallback(() => setParams(new URLSearchParams(), { replace: true }), [setParams])

  return { filters, set, clear }
}

export function toParams(f: Partial<Filters>): Record<string, string> {
  const out: Record<string, string> = {}
  Object.entries(f).forEach(([k, v]) => {
    const s = Array.isArray(v) ? v.join(',') : (v ?? '')
    if (s) out[k] = s
  })
  return out
}

export const isFiltered = (f: Filters, fixedKeys: string[] = []) =>
  [...LIST_KEYS].some((k) => !fixedKeys.includes(k) && f[k].length) || !!f.office && !fixedKeys.includes('office') || !!f.from || !!f.to
