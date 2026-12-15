import { Info } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { SUPPORT, SUPPORT_COLOR } from '../lib/labels'
import type { Compare } from '../lib/types'
import { StackedShareChart } from './Charts'
import { Card, Empty, SampleSize } from './ui'

export function CausalityNote() {
  return (
    <p className="mb-4 flex items-start gap-2 rounded-xl bg-gold-400/10 px-4 py-3 text-sm text-gold-700 ring-1 ring-gold-500/20">
      <Info className="mt-0.5 h-4 w-4 shrink-0" />
      Differences between groups describe who answered this consultation – they are associations, not proof of cause. Groups with fewer than 10 responses are flagged; treat them with caution.
    </p>
  )
}

/** Metric per group as columns, each labelled with its sample size. */
export function GroupMetricChart({ data, metric, label, suffix = '', max, color = '#0058A7' }: {
  data: Compare; metric: (g: Compare['groups'][number]) => number | null; label: string; suffix?: string; max?: number; color?: string
}) {
  const rows = data.groups.filter((g) => g.n > 0).map((g) => ({ label: g.label, value: metric(g), n: g.n, small: g.n < data.small_sample_threshold }))
  if (!rows.length) return <Empty>No responses yet.</Empty>
  return (
    <div className="h-64">
      <ResponsiveContainer>
        <BarChart data={rows} margin={{ top: 24, right: 8, bottom: 0, left: -12 }}>
          <CartesianGrid vertical={false} stroke="#E6EAF0" />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#5B6B80' }} tickLine={false} axisLine={{ stroke: '#E6EAF0' }} interval={0} tickFormatter={(v: string) => (v.length > 18 ? v.slice(0, 17) + '…' : v)} />
          <YAxis domain={[0, max ?? 'auto']} tick={{ fontSize: 11, fill: '#5B6B80' }} tickLine={false} axisLine={false} />
          <Tooltip content={({ active, payload }) => active && payload?.length ? (() => { const p = payload[0].payload as (typeof rows)[number]; return (
            <div className="rounded-lg bg-navy-900 px-3 py-2 text-xs text-white shadow-lg"><p className="font-semibold">{p.label}</p><p>{label}: {p.value ?? '—'}{suffix}</p><p className="text-white/70">n = {p.n}{p.small ? ' · small sample' : ''}</p></div>) })() : null} />
          <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={48}>
            {rows.map((r) => <Cell key={r.label} fill={color} fillOpacity={r.small ? 0.45 : 1} />)}
            <LabelList dataKey="value" position="top" formatter={(v: unknown) => (v === null || v === undefined ? '' : `${v}${suffix}`)} style={{ fontSize: 11, fill: '#1D2A3A', fontWeight: 600 }} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export function CompareTable({ data, groupLabel }: { data: Compare; groupLabel: string }) {
  const rows = data.groups
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[900px] text-sm">
        <thead className="text-left text-xs uppercase tracking-wide text-ink-muted">
          <tr className="border-b border-navy-900/10">
            <th className="py-2 pr-3">{groupLabel}</th><th className="py-2 pr-3">Sample</th><th className="py-2 pr-3">Avg overall rating</th>
            <th className="py-2 pr-3">Support %</th><th className="py-2 pr-3">AI-hesitant %</th><th className="py-2 pr-3">Top challenges</th><th className="py-2">Top AI concerns</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((g) => (
            <tr key={g.key} className={`border-b border-navy-900/5 align-top ${g.n === 0 ? 'text-ink-muted' : ''}`}>
              <td className="py-2.5 pr-3 font-semibold text-navy-900">{g.label}</td>
              <td className="py-2.5 pr-3"><SampleSize n={g.n} threshold={data.small_sample_threshold} /></td>
              <td className="py-2.5 pr-3 tabular-nums">{g.average_overall_rating ?? '—'}</td>
              <td className="py-2.5 pr-3 tabular-nums">{g.supporters_pct !== null ? `${g.supporters_pct}%` : '—'}</td>
              <td className="py-2.5 pr-3 tabular-nums">{g.ai_hesitant_pct !== null ? `${g.ai_hesitant_pct}%` : '—'}</td>
              <td className="py-2.5 pr-3 text-xs">{g.top_challenges.slice(0, 3).map((c) => <div key={c.key}>{c.label} <span className="text-ink-muted">({c.pct}%)</span></div>)}</td>
              <td className="py-2.5 text-xs">{g.top_ai_concerns.slice(0, 3).map((c) => <div key={c.key}>{c.label} <span className="text-ink-muted">({c.pct}%)</span></div>)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-xs text-ink-muted">Support % = “support” or “strongly support”. AI-hesitant % = “concerns about privacy and accuracy” or “prefer not to use AI”. Percentages of multiple-choice items are of each group's respondents.</p>
    </div>
  )
}

export function CompareView({ data, groupLabel }: { data: Compare; groupLabel: string }) {
  const keys = Object.keys(SUPPORT)
  return (
    <div className="space-y-6">
      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="Average overall rating by group" subtitle="1 = very poor · 5 = excellent. Faded bars: fewer than 10 responses.">
          <GroupMetricChart data={data} metric={(g) => g.average_overall_rating} label="Average rating" max={5} />
        </Card>
        <Card title="Share concerned about AI by group" subtitle="Chose privacy/accuracy concerns or prefer no AI. Faded bars: fewer than 10 responses.">
          <GroupMetricChart data={data} metric={(g) => g.ai_hesitant_pct} label="AI-hesitant" suffix="%" max={100} color="#E07800" />
        </Card>
      </div>
      <Card title="Support for the roadmap by group" subtitle="Share of each group's answers">
        <StackedShareChart groups={data.groups.map((g) => ({ label: g.label, n: g.n, items: g.support }))} keys={keys} labels={SUPPORT} colors={SUPPORT_COLOR} />
      </Card>
      <Card title="Group comparison table"><CompareTable data={data} groupLabel={groupLabel} /></Card>
    </div>
  )
}
