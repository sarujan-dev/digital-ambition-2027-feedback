import { Lock } from 'lucide-react'
import { useState } from 'react'
import { ChartCard, HBarChart } from '../components/Charts'
import { CausalityNote, CompareView } from '../components/Compare'
import { FilterBar } from '../components/FilterBar'
import { Card, Empty, ErrorBox, Loading, PageHeader, SampleSize, StatCard } from '../components/ui'
import { toParams, useFilters } from '../lib/filters'
import { SUPPORT, SUPPORT_COLOR } from '../lib/labels'
import type { Compare, Overview } from '../lib/types'
import { useApi } from '../lib/useApi'

export default function GovernmentAnalysis() {
  const { filters, set, clear } = useFilters({ category: ['government'] })
  const params = toParams(filters)
  const { data, error, loading, reload } = useApi<Overview>('/analytics', params, { live: true })
  const offices = useApi<{ offices: { name: string; count: number; variants: string[] }[] }>('/analytics/offices', { ...params, office: '' }, { live: true })
  const [showCompare, setShowCompare] = useState(false)
  const compare = useApi<Compare>(showCompare ? '/analytics/compare' : null, { ...params, office: '', dimension: 'office' }, { live: true })
  const max = Math.max(1, ...(offices.data?.offices.map((o) => o.count) ?? [1]))

  return (
    <>
      <PageHeader title="Government Participants" subtitle="Responses from government officers, grouped by office or institution." />
      <p className="mb-4 flex items-center gap-2 rounded-xl bg-navy-900 px-4 py-3 text-sm text-white">
        <Lock className="h-4 w-4 shrink-0 text-gold-400" /> Internal analysis. Do not publish individual office rankings or scores without authorisation.
      </p>
      <FilterBar filters={filters} set={set} clear={clear} show={['office', 'age', 'language', 'date']} fixed={['category']} />
      {error && <ErrorBox message={error} onRetry={() => reload()} />}
      {loading && !data ? <Loading /> : data && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label={filters.office ? 'Participants from this office' : 'Government participants'} value={data.summary.total_submissions} />
            <StatCard label="Offices represented" value={offices.data?.offices.length ?? '—'} hint="Similar spellings are grouped" accent="navy" />
            <StatCard label="Average overall rating" value={data.summary.average_overall_rating ?? '—'} hint={`n = ${data.summary.rated_count}`} accent="gold" />
            <StatCard label="Support the plan" value={data.summary.supporters_pct !== null ? `${data.summary.supporters_pct}%` : '—'} accent="teal" />
          </div>

          <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
            <Card title="Participants by office" subtitle="Click an office to filter this page.">
              {!offices.data?.offices.length ? <Empty>No government participants yet.</Empty> : (
                <ul className="max-h-[520px] space-y-1 overflow-y-auto pr-1">
                  {offices.data.offices.map((o) => (
                    <li key={o.name}>
                      <button onClick={() => set({ office: filters.office === o.name ? '' : o.name })}
                        className={`w-full rounded-lg px-2.5 py-2 text-left text-sm transition ${filters.office === o.name ? 'bg-brand-blue/10 ring-1 ring-brand-blue/30' : 'hover:bg-mist'}`}
                        title={o.variants.length > 1 ? `Grouped spellings: ${o.variants.join(' | ')}` : undefined}>
                        <div className="flex justify-between gap-3"><span className="truncate font-medium text-navy-900">{o.name}</span><span className="tabular-nums font-semibold">{o.count}</span></div>
                        <div className="mt-1 h-1.5 rounded-full bg-navy-900/5"><div className="h-full rounded-full bg-gold-500" style={{ width: `${(100 * o.count) / max}%` }} /></div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
            <div className="space-y-6">
              <ChartCard title="Most frequently reported challenges" dist={data.challenges} multi><HBarChart items={data.challenges.items} /></ChartCard>
              <ChartCard title="Proposed initiatives receiving most support" dist={data.initiatives} multi><HBarChart items={data.initiatives.items} color="#00A39B" /></ChartCard>
            </div>
          </div>
          <div className="mt-6 grid gap-6 xl:grid-cols-2">
            <ChartCard title="AI-related concerns" dist={data.ai_concerns} multi><HBarChart items={data.ai_concerns.items} color="#E07800" /></ChartCard>
            <ChartCard title="Support for the roadmap" dist={data.support}><HBarChart items={data.support.items.map((i) => ({ ...i, label: SUPPORT[i.key] ?? i.label }))} colors={SUPPORT_COLOR} /></ChartCard>
          </div>
          <Card className="mt-6" title="Average ratings">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {Object.values({ ...data.ratings, overall_rating: data.overall_rating }).map((r) => (
                <div key={r.question} className="rounded-xl bg-mist p-4"><p className="text-xs text-ink-muted">{r.question}</p><p className="mt-1 text-2xl font-bold text-navy-900">{r.average ?? '—'}</p><SampleSize n={r.n} threshold={0} /></div>
              ))}
            </div>
          </Card>
        </>
      )}
      <div className="mt-10">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="text-xl font-bold text-navy-900">Compare government offices</h2>
          {!showCompare && <button onClick={() => setShowCompare(true)} className="rounded-lg bg-navy-900 px-4 py-2 text-sm font-semibold text-white">Show office comparison</button>}
        </div>
        {showCompare && <>
          <CausalityNote />
          {compare.loading && !compare.data ? <Loading /> : compare.data && (compare.data.groups.length ? <CompareView data={compare.data} groupLabel="Office" /> : <Empty>No offices yet.</Empty>)}
          {compare.data && compare.data.groups.length >= 20 && <p className="mt-2 text-xs text-ink-muted">Showing the 20 offices with most participants. <SampleSize n={compare.data.groups.length} threshold={0} /></p>}
        </>}
      </div>
    </>
  )
}
