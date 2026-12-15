import { useState } from 'react'
import { ChartCard, ColumnChart, DonutChart, HBarChart, TimelineChart } from '../components/Charts'
import { CausalityNote, CompareView } from '../components/Compare'
import { FilterBar } from '../components/FilterBar'
import { Card, Empty, ErrorBox, inputCls, Loading, PageHeader, SampleSize } from '../components/ui'
import { toParams, useFilters } from '../lib/filters'
import { CATEGORY_COLOR, LANGUAGE_COLOR, RATING_COLOR, SUPPORT, SUPPORT_COLOR } from '../lib/labels'
import type { Compare, Overview } from '../lib/types'
import { useApi } from '../lib/useApi'
import type { Dist } from '../components/Charts'

const DIMENSIONS = { category: 'Participant category', age: 'Age group', language: 'Preferred language', office: 'Government office' } as const

export default function Analytics() {
  const { filters, set, clear } = useFilters()
  const params = toParams(filters)
  const { data, error, loading, reload } = useApi<Overview>('/analytics', params, { live: true })
  const [dim, setDim] = useState<keyof typeof DIMENSIONS>('category')
  const compare = useApi<Compare>('/analytics/compare', { ...params, dimension: dim }, { live: true })

  return (
    <>
      <PageHeader title="Analytics" subtitle="Filter by participant category, age, language, government office and date. Every figure shows its sample size." />
      <FilterBar filters={filters} set={set} clear={clear} />
      {error && <ErrorBox message={error} onRetry={() => reload()} />}
      {loading && !data ? <Loading /> : data && (
        <>
          <div className="mb-6 flex flex-wrap items-center gap-3 text-sm text-ink-muted">
            <SampleSize n={data.summary.total_submissions} threshold={10} /> submissions match ·
            <span>Average overall rating <b className="text-navy-900">{data.summary.average_overall_rating ?? '—'}</b></span> ·
            <span>Support <b className="text-navy-900">{data.summary.supporters_pct !== null ? `${data.summary.supporters_pct}%` : '—'}</b></span> ·
            <span>Institutions <b className="text-navy-900">{data.summary.institutions}</b></span>
          </div>
          <div className="grid gap-6 xl:grid-cols-3">
            <ChartCard title="Participant category" dist={data.category}><DonutChart items={data.category.items} colors={CATEGORY_COLOR} /></ChartCard>
            <ChartCard title="Preferred language" dist={data.language}><DonutChart items={data.language.items} colors={LANGUAGE_COLOR} /></ChartCard>
            <ChartCard title="Overall plan rating" subtitle={`Average ${data.overall_rating.average ?? '—'} / 5`} dist={data.overall_rating}>
              <ColumnChart items={data.overall_rating.items.map((i) => ({ ...i, label: i.key }))} colors={RATING_COLOR} height={220} />
            </ChartCard>
          </div>
          <div className="mt-6 grid gap-6 xl:grid-cols-2">
            <ChartCard title="Age groups" dist={data.age}><ColumnChart items={data.age.items} color="#00A39B" /></ChartCard>
            <ChartCard title="Support for Digital Ambition 2027" dist={data.support}><HBarChart items={data.support.items.map((i) => ({ ...i, label: SUPPORT[i.key] ?? i.label }))} colors={SUPPORT_COLOR} /></ChartCard>
            <ChartCard title="Major challenges" dist={data.challenges} multi><HBarChart items={data.challenges.items} /></ChartCard>
            <ChartCard title="Most important initiatives" dist={data.initiatives} multi><HBarChart items={data.initiatives.items} color="#00A39B" /></ChartCard>
            <ChartCard title="AI acceptance" dist={data.ai_comfort}><HBarChart items={data.ai_comfort.items} color="#8A4FBF" /></ChartCard>
            <ChartCard title="AI concerns" dist={data.ai_concerns} multi><HBarChart items={data.ai_concerns.items} color="#E07800" /></ChartCard>
            <ChartCard title="Are the goals realistic and achievable?" dist={data.goals_realistic}><HBarChart items={data.goals_realistic.items} color="#0058A7" /></ChartCard>
            <Card title="Average ratings (1–5)">
              <table className="w-full text-sm">
                <tbody>
                  {Object.values({ ...data.ratings, overall_rating: data.overall_rating }).map((r) => (
                    <tr key={r.question} className="border-b border-navy-900/5"><td className="py-2.5 pr-3">{r.question}</td><td className="py-2.5 text-right text-lg font-bold tabular-nums text-navy-900">{r.average ?? '—'}</td><td className="py-2.5 pl-3 text-right"><SampleSize n={r.n} threshold={0} /></td></tr>
                  ))}
                </tbody>
              </table>
            </Card>
          </div>
          <Card className="mt-6" title="Submission timeline">{data.timeline.items.length ? <TimelineChart items={data.timeline.items} granularity={data.timeline.granularity} /> : <Empty />}</Card>
        </>
      )}

      <div className="mt-10">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold text-navy-900">Compare groups</h2>
          <select value={dim} onChange={(e) => setDim(e.target.value as keyof typeof DIMENSIONS)} className={`${inputCls} !w-auto`} aria-label="Compare by">
            {Object.entries(DIMENSIONS).map(([k, l]) => <option key={k} value={k}>Compare by {l.toLowerCase()}</option>)}
          </select>
        </div>
        <CausalityNote />
        {compare.loading && !compare.data ? <Loading /> : compare.data && <CompareView data={compare.data} groupLabel={DIMENSIONS[dim]} />}
      </div>

      <QuestionExplorer params={params} />
    </>
  )
}

function QuestionExplorer({ params }: { params: Record<string, string> }) {
  const list = useApi<{ questions: { question_key: string; question_text: string; question_type: string }[] }>('/analytics/questions')
  const [key, setKey] = useState('')
  const q = useApi<Dist & { type: string; other_texts: string[]; average?: number | null }>(key ? `/analytics/questions/${key}` : null, params, { live: true })
  return (
    <Card className="mt-10" title="Question explorer" subtitle="Distribution of any choice or rating question, including questions added later in Question Management.">
      <select value={key} onChange={(e) => setKey(e.target.value)} className={`${inputCls} mb-4 max-w-2xl`} aria-label="Question">
        <option value="">Choose a question…</option>
        {list.data?.questions.map((qq) => <option key={qq.question_key} value={qq.question_key}>{qq.question_text}</option>)}
      </select>
      {key && (q.loading && !q.data ? <Loading /> : q.data && (
        <>
          <div className="mb-2 flex items-center gap-2"><SampleSize n={q.data.n} threshold={0} />{q.data.average != null && <span className="text-sm text-ink-muted">Average {q.data.average}</span>}</div>
          {q.data.n ? <HBarChart items={q.data.items} /> : <Empty>No responses yet.</Empty>}
          {q.data.other_texts.length > 0 && (
            <div className="mt-4"><p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">“Other” answers (verbatim)</p>
              <ul className="flex flex-wrap gap-2">{q.data.other_texts.map((t, i) => <li key={i} className="rounded-lg bg-mist px-3 py-1.5 text-sm">{t}</li>)}</ul></div>
          )}
        </>
      ))}
    </Card>
  )
}
