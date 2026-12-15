import { Building2, ClipboardList, Landmark, Star, ThumbsUp, Users, UsersRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ChartCard, ColumnChart, DonutChart, HBarChart, TimelineChart } from '../components/Charts'
import { Badge, Card, Empty, ErrorBox, Loading, PageHeader, StatCard } from '../components/ui'
import { AGE, CATEGORY, CATEGORY_COLOR, fmtDate, LANGUAGE_COLOR, RATING_COLOR, SUPPORT, SUPPORT_COLOR } from '../lib/labels'
import type { Overview } from '../lib/types'
import { useApi } from '../lib/useApi'

export default function Dashboard() {
  const { data, error, loading, reload } = useApi<Overview>('/analytics', undefined, { live: true })
  if (loading && !data) return <Loading />
  if (error && !data) return <ErrorBox message={error} onRetry={() => reload()} />
  if (!data) return null
  const s = data.summary

  return (
    <>
      <PageHeader title="Dashboard" subtitle="Digital Ambition 2027 public consultation – all figures are calculated live from submitted records and update automatically." />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total participants" value={s.total_participants} icon={<UsersRound className="h-5 w-5" />} hint="One participant per submission (no accounts)" accent="navy" />
        <StatCard label="Total submissions" value={s.total_submissions} icon={<ClipboardList className="h-5 w-5" />} hint={`${s.today} today · ${s.via_tablet} on tablets · ${s.via_qr} via QR`} />
        <StatCard label="Public participants" value={s.public} icon={<Users className="h-5 w-5" />} hint={s.total_submissions ? `${Math.round((100 * s.public) / s.total_submissions)}% of total` : undefined} />
        <StatCard label="Government participants" value={s.government} icon={<Building2 className="h-5 w-5" />} hint={s.total_submissions ? `${Math.round((100 * s.government) / s.total_submissions)}% of total` : undefined} accent="gold" />
        <StatCard label="Average overall rating" value={s.average_overall_rating !== null ? <>{s.average_overall_rating.toFixed(2)}<span className="text-base font-medium text-ink-muted"> / 5</span></> : '—'} icon={<Star className="h-5 w-5" />} hint={`n = ${s.rated_count}`} accent="gold" />
        <StatCard label="Support the plan" value={s.supporters} icon={<ThumbsUp className="h-5 w-5" />} hint={s.supporters_pct !== null ? `${s.supporters_pct}% chose “support” or “strongly support” (n = ${s.support_answered})` : 'No answers yet'} accent="teal" />
        <StatCard label="Government institutions" value={s.institutions} icon={<Landmark className="h-5 w-5" />} hint="Distinct offices represented" accent="navy" />
        <StatCard label="Under-18 participants" value={s.minors} icon={<Users className="h-5 w-5" />} hint="With guardian consent recorded" accent="teal" />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <ChartCard title="Participant category" dist={data.category}><DonutChart items={data.category.items} colors={CATEGORY_COLOR} centerLabel="participants" /></ChartCard>
        <ChartCard title="Preferred language" dist={data.language}><DonutChart items={data.language.items} colors={LANGUAGE_COLOR} centerLabel="participants" /></ChartCard>
        <ChartCard title="Overall plan rating" subtitle={data.overall_rating.average !== null ? `Average ${data.overall_rating.average} / 5` : undefined} dist={data.overall_rating}>
          <ColumnChart items={data.overall_rating.items.map((i) => ({ ...i, label: `${i.key}\n${i.label}` }))} colors={RATING_COLOR} height={240} />
        </ChartCard>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <ChartCard title="Age group distribution" dist={data.age}><ColumnChart items={data.age.items} color="#00A39B" /></ChartCard>
        <ChartCard title="Support for Digital Ambition 2027" dist={data.support}>
          <HBarChart items={data.support.items.map((i) => ({ ...i, label: SUPPORT[i.key] ?? i.label }))} colors={SUPPORT_COLOR} />
        </ChartCard>
        <ChartCard title="Major challenges" subtitle="Which challenges require the most attention?" dist={data.challenges} multi><HBarChart items={data.challenges.items} /></ChartCard>
        <ChartCard title="Most important digital initiatives" subtitle="Greatest expected positive impact" dist={data.initiatives} multi><HBarChart items={data.initiatives.items} color="#00A39B" /></ChartCard>
        <ChartCard title="AI acceptance" subtitle="Comfort with AI in government services" dist={data.ai_comfort}><HBarChart items={data.ai_comfort.items} color="#8A4FBF" /></ChartCard>
        <ChartCard title="AI concerns to address first" dist={data.ai_concerns} multi><HBarChart items={data.ai_concerns.items} color="#E07800" /></ChartCard>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2" title="Submission timeline" subtitle={`Submissions per ${data.timeline.granularity}`}>
          {data.timeline.items.length ? <TimelineChart items={data.timeline.items} granularity={data.timeline.granularity} /> : <Empty />}
        </Card>
        <Card title="Recent submissions" actions={<Link to="/admin/submissions" className="text-xs font-semibold text-brand-blue hover:underline">View all</Link>}>
          {data.recent?.length ? (
            <ul className="divide-y divide-navy-900/5">
              {data.recent.map((r) => (
                <li key={r.id}>
                  <Link to={`/admin/submissions/${r.id}`} className="flex items-center justify-between gap-3 py-2.5 hover:bg-mist/60">
                    <div className="min-w-0">
                      <p className="font-mono text-sm font-semibold text-navy-900">{r.reference_number}</p>
                      <p className="text-xs text-ink-muted">{fmtDate(r.submitted_at)} · {r.channel === 'qr' ? 'QR (phone)' : r.tablet ?? '—'}</p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <Badge tone={r.participant_category === 'government' ? 'gold' : 'blue'}>{CATEGORY[r.participant_category]}</Badge>
                      <span className="text-xs text-ink-muted">{AGE[r.age_category]}{r.overall_rating ? ` · ★ ${r.overall_rating}` : ''}</span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          ) : <Empty />}
        </Card>
      </div>
    </>
  )
}
