import { ChartCard, ColumnChart } from '../components/Charts'
import { CausalityNote, CompareView } from '../components/Compare'
import { FilterBar } from '../components/FilterBar'
import { Card, ErrorBox, Loading, PageHeader } from '../components/ui'
import { toParams, useFilters } from '../lib/filters'
import type { Compare, Overview } from '../lib/types'
import { useApi } from '../lib/useApi'

export default function AgeAnalysis() {
  const { filters, set, clear } = useFilters()
  const params = toParams(filters)
  const overview = useApi<Overview>('/analytics', params, { live: true })
  const { data, error, loading, reload } = useApi<Compare>('/analytics/compare', { ...params, dimension: 'age' }, { live: true })

  const best = data?.groups.filter((g) => g.n >= data.small_sample_threshold && g.average_overall_rating !== null)
    .sort((a, b) => (b.average_overall_rating ?? 0) - (a.average_overall_rating ?? 0))[0]
  const mostConcerned = data?.groups.filter((g) => g.n >= data.small_sample_threshold && g.ai_hesitant_pct !== null)
    .sort((a, b) => (b.ai_hesitant_pct ?? 0) - (a.ai_hesitant_pct ?? 0))[0]

  return (
    <>
      <PageHeader title="Age Group Analysis" subtitle="How responses vary across age categories." />
      <FilterBar filters={filters} set={set} clear={clear} show={['category', 'language', 'office', 'date']} />
      <CausalityNote />
      {error && <ErrorBox message={error} onRetry={() => reload()} />}
      {loading && !data ? <Loading /> : data && (
        <>
          <div className="mb-6 grid gap-4 md:grid-cols-2">
            <Card title="Highest average overall rating">
              {best ? <p className="text-lg"><b className="text-navy-900">{best.label}</b> – {best.average_overall_rating} / 5 <span className="text-sm text-ink-muted">(n = {best.n})</span></p>
                : <p className="text-sm text-ink-muted">No age group has 10 or more responses yet.</p>}
            </Card>
            <Card title="Greatest concern about AI">
              {mostConcerned ? <p className="text-lg"><b className="text-navy-900">{mostConcerned.label}</b> – {mostConcerned.ai_hesitant_pct}% AI-hesitant <span className="text-sm text-ink-muted">(n = {mostConcerned.ai_comfort_n})</span></p>
                : <p className="text-sm text-ink-muted">No age group has 10 or more responses yet.</p>}
            </Card>
          </div>
          {overview.data && <ChartCard className="mb-6" title="Participants by age group" dist={overview.data.age}><ColumnChart items={overview.data.age.items} color="#00A39B" /></ChartCard>}
          <CompareView data={data} groupLabel="Age group" />
        </>
      )}
    </>
  )
}
