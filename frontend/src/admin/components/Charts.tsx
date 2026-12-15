import { Table2, BarChart3 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, LabelList, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { Card, Empty, SampleSize } from './ui'

export type Item = { key: string; label: string; count: number; pct: number }
export type Dist = { n: number; items: Item[]; question?: string | null; average?: number | null }

const AXIS = { fontSize: 12, fill: '#5B6B80' }
const GRID = '#E6EAF0'

function TooltipBox({ active, payload, unit = 'responses', total }: { active?: boolean; payload?: { payload: Item & { color?: string } }[]; unit?: string; total?: string }) {
  if (!active || !payload?.length) return null
  const p = payload[0].payload
  return (
    <div className="rounded-lg bg-navy-900 px-3 py-2 text-xs text-white shadow-lg">
      <p className="font-semibold">{p.label}</p>
      <p className="mt-0.5 tabular-nums text-white/85">{p.count} {unit} · {p.pct}%{total ? ` ${total}` : ''}</p>
    </div>
  )
}

/** Card with chart ⇄ table toggle so every chart has an accessible table view. */
export function ChartCard({ title, subtitle, dist, children, multi = false, className = '' }: {
  title: ReactNode; subtitle?: ReactNode; dist: Dist | null | undefined; children: ReactNode; multi?: boolean; className?: string
}) {
  const [table, setTable] = useState(false)
  const n = dist?.n ?? 0
  return (
    <Card
      className={className}
      title={title}
      subtitle={<span className="flex flex-wrap items-center gap-2">{subtitle}{dist && <SampleSize n={n} threshold={0} />}{multi && <span>Multiple answers allowed – percentages are of respondents.</span>}</span>}
      actions={dist && n > 0 ? (
        <button onClick={() => setTable((v) => !v)} className="rounded-lg p-1.5 text-ink-muted hover:bg-mist hover:text-navy-900" aria-label={table ? 'Show chart' : 'Show table'} title={table ? 'Show chart' : 'Show table'}>
          {table ? <BarChart3 className="h-4 w-4" /> : <Table2 className="h-4 w-4" />}
        </button>
      ) : null}
    >
      {!dist || n === 0 ? <Empty>No responses yet.</Empty> : table ? <DataTable items={dist.items} /> : children}
    </Card>
  )
}

export function DataTable({ items }: { items: Item[] }) {
  return (
    <div className="max-h-80 overflow-auto">
      <table className="w-full text-sm">
        <thead><tr className="text-left text-xs uppercase tracking-wide text-ink-muted"><th className="py-1.5">Answer</th><th className="py-1.5 text-right">Count</th><th className="py-1.5 text-right">%</th></tr></thead>
        <tbody>{items.map((i) => <tr key={i.key} className="border-t border-navy-900/5"><td className="py-1.5 pr-3">{i.label}</td><td className="py-1.5 text-right tabular-nums">{i.count}</td><td className="py-1.5 text-right tabular-nums">{i.pct}%</td></tr>)}</tbody>
      </table>
    </div>
  )
}

/** Axis tick that wraps long category labels onto up to three lines instead of clipping them. */
function wrapLabel(text: string, max: number): string[] {
  const parts = text.split('\n')
  const lines: string[] = []
  for (const part of parts) {
    let line = ''
    for (const word of part.split(' ')) {
      if (line && (line + ' ' + word).length > max) { lines.push(line); line = word } else line = line ? `${line} ${word}` : word
    }
    if (line) lines.push(line)
  }
  if (lines.length > 3) { lines.length = 3; lines[2] = lines[2].replace(/.{0,1}$/, '…') }
  return lines
}
type TickProps = { x?: number | string; y?: number | string; payload?: { value: string } }
function makeTick(orientation: 'left' | 'bottom', max: number) {
  return function WrappedTick({ x = 0, y = 0, payload }: TickProps) {
    const lines = wrapLabel(String(payload?.value ?? ''), max)
    const lh = 14
    if (orientation === 'left') {
      const y0 = Number(y) - ((lines.length - 1) * lh) / 2
      return (
        <text x={Number(x) - 6} y={y0} textAnchor="end" dominantBaseline="central" fontSize={12} fill="#1D2A3A">
          {lines.map((l, i) => <tspan key={i} x={Number(x) - 6} dy={i ? lh : 0}>{l}</tspan>)}
        </text>
      )
    }
    return (
      <text x={x} y={Number(y) + 4} textAnchor="middle" fontSize={12} fill="#5B6B80">
        {lines.map((l, i) => <tspan key={i} x={x} dy={i ? lh : 10} fontWeight={i === 0 && lines.length > 1 ? 600 : 400}>{l}</tspan>)}
      </text>
    )
  }
}
const LeftTick = makeTick('left', 30)
const BottomTick = makeTick('bottom', 12)

export function DonutChart({ items, colors, centerLabel = 'total' }: { items: Item[]; colors: Record<string, string>; centerLabel?: string }) {
  const total = items.reduce((a, i) => a + i.count, 0)
  return (
    <div className="flex flex-col items-center gap-4">
      <div className="relative h-48 w-48 shrink-0">
        <ResponsiveContainer>
          <PieChart>
            <Pie data={items} dataKey="count" nameKey="label" innerRadius="62%" outerRadius="95%" paddingAngle={items.filter((i) => i.count).length > 1 ? 2 : 0} stroke="#fff" strokeWidth={2} isAnimationActive>
              {items.map((i) => <Cell key={i.key} fill={colors[i.key] ?? '#A3ACB9'} />)}
            </Pie>
            <Tooltip content={<TooltipBox />} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
          <div><p className="text-3xl font-bold tabular-nums text-navy-900">{total}</p><p className="text-xs text-ink-muted">{centerLabel}</p></div>
        </div>
      </div>
      <ul className="w-full space-y-2">
        {items.map((i) => (
          <li key={i.key} className="flex items-center gap-3 text-sm">
            <span className="h-3 w-3 shrink-0 rounded-sm" style={{ background: colors[i.key] ?? '#A3ACB9' }} />
            <span className="min-w-0 flex-1 text-ink">{i.label}</span>
            <span className="tabular-nums font-semibold text-navy-900">{i.count}</span>
            <span className="w-14 text-right tabular-nums text-ink-muted">{i.pct}%</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Horizontal bars for long option labels (challenges, initiatives, concerns). */
export function HBarChart({ items, color = '#0058A7', colors, unit = 'responses', hideZero = false }: { items: Item[]; color?: string; colors?: Record<string, string>; unit?: string; hideZero?: boolean }) {
  const data = hideZero ? items.filter((i) => i.count > 0) : items
  const height = Math.max(120, data.length * 42 + 20)
  return (
    <div style={{ height }}>
      <ResponsiveContainer>
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 56, bottom: 0, left: 0 }} barCategoryGap={8}>
          <CartesianGrid horizontal={false} stroke={GRID} />
          <XAxis type="number" allowDecimals={false} tick={AXIS} axisLine={false} tickLine={false} />
          <YAxis type="category" dataKey="label" width={200} tick={<LeftTick />} axisLine={false} tickLine={false} interval={0} />
          <Tooltip cursor={{ fill: 'rgba(0,35,76,0.04)' }} content={<TooltipBox unit={unit} />} />
          <Bar dataKey="count" radius={[0, 4, 4, 0]} maxBarSize={22}>
            {data.map((i) => <Cell key={i.key} fill={colors?.[i.key] ?? color} />)}
            <LabelList dataKey="pct" position="right" formatter={(v: unknown) => `${v}%`} style={{ fontSize: 12, fill: '#5B6B80' }} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

/** Vertical columns for short ordinal categories (age bands, ratings). */
export function ColumnChart({ items, color = '#0058A7', colors, height = 240 }: { items: Item[]; color?: string; colors?: string[] | Record<string, string>; height?: number }) {
  return (
    <div style={{ height }}>
      <ResponsiveContainer>
        <BarChart data={items} margin={{ top: 20, right: 8, bottom: 0, left: -16 }} barCategoryGap="22%">
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="label" tick={<BottomTick />} height={items.some((i) => i.label.includes('\n') || i.label.length > 12) ? 48 : 30} axisLine={{ stroke: GRID }} tickLine={false} interval={0} />
          <YAxis allowDecimals={false} tick={AXIS} axisLine={false} tickLine={false} />
          <Tooltip cursor={{ fill: 'rgba(0,35,76,0.04)' }} content={<TooltipBox />} />
          <Bar dataKey="count" radius={[4, 4, 0, 0]} maxBarSize={56}>
            {items.map((i, idx) => <Cell key={i.key} fill={Array.isArray(colors) ? colors[idx] : colors?.[i.key] ?? color} />)}
            <LabelList dataKey="count" position="top" style={{ fontSize: 12, fill: '#1D2A3A', fontWeight: 600 }} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export function TimelineChart({ items, granularity }: { items: { bucket: string; count: number; cumulative: number }[]; granularity: 'hour' | 'day' }) {
  const fmt = (b: string) => granularity === 'hour' ? b.slice(11, 16) + (b.slice(5, 10) !== items[0]?.bucket.slice(5, 10) ? ` ${b.slice(8, 10)}/${b.slice(5, 7)}` : '') : `${b.slice(8, 10)}/${b.slice(5, 7)}`
  return (
    <div className="h-60">
      <ResponsiveContainer>
        <AreaChart data={items} margin={{ top: 10, right: 12, bottom: 0, left: -16 }}>
          <defs>
            <linearGradient id="tl" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#0058A7" stopOpacity={0.28} /><stop offset="100%" stopColor="#0058A7" stopOpacity={0} /></linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke={GRID} />
          <XAxis dataKey="bucket" tickFormatter={fmt} tick={AXIS} axisLine={{ stroke: GRID }} tickLine={false} minTickGap={24} />
          <YAxis allowDecimals={false} tick={AXIS} axisLine={false} tickLine={false} />
          <Tooltip content={({ active, payload }) => active && payload?.length ? (
            <div className="rounded-lg bg-navy-900 px-3 py-2 text-xs text-white shadow-lg">
              <p className="font-semibold">{granularity === 'hour' ? `${(payload[0].payload as { bucket: string }).bucket}` : (payload[0].payload as { bucket: string }).bucket}</p>
              <p className="text-white/85">{(payload[0].payload as { count: number }).count} submissions · {(payload[0].payload as { cumulative: number }).cumulative} total</p>
            </div>) : null} />
          <Area type="monotone" dataKey="count" stroke="#0058A7" strokeWidth={2} fill="url(#tl)" dot={items.length < 40 ? { r: 3, fill: '#0058A7', stroke: '#fff', strokeWidth: 2 } : false} activeDot={{ r: 5 }} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}

/** 100%-stacked support breakdown per group (diverging colours, grey midpoint). */
export function StackedShareChart({ groups, keys, labels, colors }: {
  groups: { label: string; n: number; items: Item[] }[]; keys: string[]; labels: Record<string, string>; colors: Record<string, string>
}) {
  const data = groups.filter((g) => g.n > 0).map((g) => {
    const row: Record<string, string | number> = { label: `${g.label} (n=${g.n})` }
    keys.forEach((k) => { row[k] = g.items.find((i) => i.key === k)?.pct ?? 0 })
    return row
  })
  if (!data.length) return <Empty>No responses yet.</Empty>
  return (
    <div style={{ height: Math.max(140, data.length * 44 + 60) }}>
      <ResponsiveContainer>
        <BarChart data={data} layout="vertical" stackOffset="expand" margin={{ top: 0, right: 12, bottom: 0, left: 0 }}>
          <XAxis type="number" tickFormatter={(v) => `${Math.round(v * 100)}%`} tick={AXIS} axisLine={false} tickLine={false} />
          <YAxis type="category" dataKey="label" width={170} tick={<LeftTick />} axisLine={false} tickLine={false} interval={0} />
          <Tooltip formatter={(v: unknown, name: unknown) => [`${v}%`, labels[String(name)] ?? String(name)]} contentStyle={{ borderRadius: 8, fontSize: 12 }} />
          <Legend formatter={(v: string) => labels[v] ?? v} wrapperStyle={{ fontSize: 12 }} />
          {keys.map((k) => <Bar key={k} dataKey={k} stackId="s" fill={colors[k]} stroke="#fff" strokeWidth={1.5} maxBarSize={26} />)}
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
