import { Link } from 'react-router-dom'
import { ChartCard, ColumnChart, DonutChart, HBarChart } from '../components/Charts'
import { FilterBar } from '../components/FilterBar'
import { Card, ErrorBox, Loading, PageHeader, SampleSize, StatCard } from '../components/ui'
import { toParams, useFilters } from '../lib/filters'
import { LANGUAGE_COLOR, RATING_COLOR, SUPPORT, SUPPORT_COLOR } from '../lib/labels'
import type { Overview } from '../lib/types'
import { useApi } from '../lib/useApi'

/** Analytics restricted to one participant category (used for Public Participants). */
export default function CategoryAnalysis({ category }: { category: 'public' | 'government' }) {
  const { filters, set, clear } = useFilters({ category: [category] })
  const { data, error, loading, reload } = useApi<Overview>('/analytics', toParams(filters), { live: true })
  const title = category === 'public' ? 'Public Participants' : 'Government Participants'
  return (
    <>
      <PageHeader title={title} subtitle={<>Responses from members of the public only. <Link to="/admin/analytics" className="font-semibold text-brand-blue hover:underline">Compare with government participants →</Link></>} />
      <FilterBar filters={filters} set={set} clear={clear} show={['age', 'language', 'date']} fixed={['category']} />
      {error && <ErrorBox message={error} onRetry={() => reload()} />}
      {loading && !data ? <Loading /> : data && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Public participants" value={data.summary.total_submissions} />
            <StatCard label="Average overall rating" value={data.summary.average_overall_rating ?? '—'} hint={`n = ${data.summary.rated_count}`} accent="gold" />
            <StatCard label="Support the plan" value={data.summary.supporters_pct !== null ? `${data.summary.supporters_pct}%` : '—'} hint={`${data.summary.supporters} of ${data.summary.support_answered}`} accent="teal" />
            <StatCard label="Under-18 participants" value={data.summary.minors} accent="navy" />
          </div>
          <div className="mt-6 grid gap-6 xl:grid-cols-2">
            <ChartCard title="Age groups" dist={data.age}><ColumnChart items={data.age.items} color="#00A39B" /></ChartCard>
            <ChartCard title="Preferred language" dist={data.language}><DonutChart items={data.language.items} colors={LANGUAGE_COLOR} /></ChartCard>
            <ChartCard title="Challenges most frequently selected" dist={data.challenges} multi><HBarChart items={data.challenges.items} /></ChartCard>
            <ChartCard title="Initiatives with most support" dist={data.initiatives} multi><HBarChart items={data.initiatives.items} color="#00A39B" /></ChartCard>
            <ChartCard title="AI acceptance" dist={data.ai_comfort}><HBarChart items={data.ai_comfort.items} color="#8A4FBF" /></ChartCard>
            <ChartCard title="AI concerns" dist={data.ai_concerns} multi><HBarChart items={data.ai_concerns.items} color="#E07800" /></ChartCard>
            <ChartCard title="Overall rating" dist={data.overall_rating}><ColumnChart items={data.overall_rating.items.map((i) => ({ ...i, label: i.key }))} colors={RATING_COLOR} height={220} /></ChartCard>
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
    </>
  )
}
