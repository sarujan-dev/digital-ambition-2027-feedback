import { CheckCircle2, FileSpreadsheet, FileText, Loader2, Table } from 'lucide-react'
import { useState } from 'react'
import { downloadAdminFile, errorMessage } from '../../lib/api'
import { FilterBar } from '../components/FilterBar'
import { Button, Card, ErrorBox, PageHeader } from '../components/ui'
import { isFiltered, toParams, useFilters } from '../lib/filters'

const EXPORTS = [
  { id: 'xlsx', title: 'All submissions – Excel', desc: 'One row per participant with every answer, plus an “About” sheet.', path: '/exports/submissions.xlsx', icon: FileSpreadsheet },
  { id: 'csv', title: 'All submissions – CSV', desc: 'UTF-8 CSV (opens correctly in Excel with Tamil and Sinhala).', path: '/exports/submissions.csv', icon: Table },
  { id: 'overall', title: 'Overall analytics – PDF', desc: 'Branded report: demographics, ratings, challenges, initiatives, AI views, public vs government, key recommendations.', path: '/reports/overall.pdf', icon: FileText },
  { id: 'public', title: 'Public participant analysis – PDF', desc: 'The same analysis restricted to public participants.', path: '/reports/public.pdf', icon: FileText },
  { id: 'government', title: 'Government participant analysis – PDF', desc: 'Government participants with an institution table. Internal – not for publication.', path: '/reports/government.pdf', icon: FileText },
  { id: 'age', title: 'Age group analysis – PDF', desc: 'Profile plus a comparison across all age categories with sample sizes.', path: '/reports/age.pdf', icon: FileText },
  { id: 'institutions', title: 'Government institution summary – Excel', desc: 'Per office: participants, average rating, support %, top challenges, initiatives and AI concerns.', path: '/exports/institutions.xlsx', icon: FileSpreadsheet },
  { id: 'written', title: 'Written feedback report – PDF', desc: 'Every written answer, verbatim and grouped by question, with keyword themes and repeated suggestions.', path: '/reports/written.pdf', icon: FileText },
]

export default function Reports() {
  const { filters, set, clear } = useFilters()
  const [busy, setBusy] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const run = async (e: (typeof EXPORTS)[number]) => {
    setBusy(e.id); setError(null); setDone(null)
    try { await downloadAdminFile(e.path, toParams(filters)); setDone(e.id) } catch (err) { setError(errorMessage(err, 'The export failed.')) } finally { setBusy(null) }
  }

  return (
    <>
      <PageHeader title="Reports & Exports" subtitle="All figures are generated from the database at the moment you download. Exports contain personal information – store and share them securely." />
      <FilterBar filters={filters} set={set} clear={clear} />
      {isFiltered(filters) && <p className="mb-4 text-sm text-ink-muted">The filters above are applied to every export and report below.</p>}
      {error && <div className="mb-4"><ErrorBox message={error} /></div>}
      <div className="grid gap-4 md:grid-cols-2">
        {EXPORTS.map((e, i) => (
          <Card key={e.id} className="flex items-start gap-4">
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-blue/10 text-brand-blue"><e.icon className="h-5 w-5" /></div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-ink-muted">{i + 1}.</p>
              <h2 className="font-semibold text-navy-900">{e.title}</h2>
              <p className="mt-1 text-sm text-ink-muted">{e.desc}</p>
            </div>
            <Button variant={done === e.id ? 'secondary' : 'primary'} onClick={() => run(e)} disabled={!!busy}>
              {busy === e.id ? <><Loader2 className="h-4 w-4 animate-spin" /> Generating…</> : done === e.id ? <><CheckCircle2 className="h-4 w-4 text-brand-teal" /> Downloaded</> : 'Download'}
            </Button>
          </Card>
        ))}
      </div>
    </>
  )
}
