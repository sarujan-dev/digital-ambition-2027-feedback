import { ArrowDownUp, ChevronLeft, ChevronRight, Download, Eye, Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { downloadAdminFile } from '../../lib/api'
import { FilterBar } from '../components/FilterBar'
import { Badge, Button, Card, Empty, ErrorBox, inputCls, Loading, PageHeader } from '../components/ui'
import { toParams, useFilters } from '../lib/filters'
import { AGE, CATEGORY, fmtDate, LANGUAGE, SUPPORT } from '../lib/labels'
import { useApi } from '../lib/useApi'

type Row = {
  id: number; reference_number: string; full_name: string; participant_category: string; government_office: string | null
  age_category: string; preferred_language: string; overall_rating: number | null; support_level: string | null; is_minor: boolean
  submitted_at: string; tablet: { code: string; name: string } | null; channel: 'tablet' | 'qr'
}
type Page = { data: Row[]; total: number; current_page: number; last_page: number; per_page: number; from: number | null; to: number | null }

export default function Submissions() {
  const { filters, set, clear } = useFilters()
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = useState(params.get('search') ?? '')
  const page = Number(params.get('page') ?? 1)
  const sort = params.get('sort') ?? 'newest'

  // Debounced search kept in the URL.
  useEffect(() => {
    const id = window.setTimeout(() => setParams((p) => {
      const n = new URLSearchParams(p)
      if ((n.get('search') ?? '') === search) return p
      search ? n.set('search', search) : n.delete('search')
      n.delete('page')
      return n
    }, { replace: true }), 300)
    return () => window.clearTimeout(id)
  }, [search, setParams])

  const query = { ...toParams(filters), ...(params.get('search') ? { search: params.get('search')! } : {}), sort, page: String(page), per_page: '25' }
  const { data, error, loading, reload } = useApi<Page>('/submissions', query, { live: true })
  const go = (p: number) => setParams((prev) => { const n = new URLSearchParams(prev); n.set('page', String(p)); return n })
  const [exporting, setExporting] = useState<string | null>(null)
  const exp = async (fmt: 'csv' | 'xlsx') => { setExporting(fmt); try { await downloadAdminFile(`/exports/submissions.${fmt}`, toParams(filters)) } finally { setExporting(null) } }

  return (
    <>
      <PageHeader title="All Submissions" subtitle="Every submitted feedback record. Personal information – authorised organisers only."
        actions={<>
          <Button onClick={() => exp('csv')} disabled={!!exporting}><Download className="h-4 w-4" /> {exporting === 'csv' ? 'Preparing…' : 'CSV'}</Button>
          <Button onClick={() => exp('xlsx')} disabled={!!exporting}><Download className="h-4 w-4" /> {exporting === 'xlsx' ? 'Preparing…' : 'Excel'}</Button>
        </>} />
      <div className="no-print mb-3 flex flex-wrap items-center gap-2">
        <div className="relative w-full max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-900/40" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, reference or government office…" className={`${inputCls} pl-9`} aria-label="Search submissions" />
        </div>
        <Button variant="ghost" onClick={() => setParams((p) => { const n = new URLSearchParams(p); n.set('sort', sort === 'newest' ? 'oldest' : 'newest'); return n })}>
          <ArrowDownUp className="h-4 w-4" /> {sort === 'newest' ? 'Newest first' : 'Oldest first'}
        </Button>
      </div>
      <FilterBar filters={filters} set={set} clear={() => { clear(); setSearch('') }} show={['category', 'age', 'language', 'rating', 'support', 'office', 'date']} />

      <Card className="!p-0 overflow-hidden">
        {error && <div className="p-4"><ErrorBox message={error} onRetry={() => reload()} /></div>}
        {loading && !data ? <Loading /> : data && data.data.length === 0 ? <Empty>No submissions match these filters.</Empty> : data && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1100px] text-sm">
              <thead className="bg-navy-900 text-left text-xs uppercase tracking-wide text-white/85">
                <tr>
                  {['Reference', 'Participant', 'Category', 'Government office', 'Age', 'Language', 'Rating', 'Support', 'Submitted', 'Source', ''].map((h) => <th key={h} className="px-3 py-2.5 font-semibold">{h}</th>)}
                </tr>
              </thead>
              <tbody className={loading ? 'opacity-60' : ''}>
                {data.data.map((r) => (
                  <tr key={r.id} className="border-t border-navy-900/5 hover:bg-mist/60">
                    <td className="px-3 py-2.5 font-mono text-xs font-semibold text-navy-900">{r.reference_number}</td>
                    <td className="px-3 py-2.5 font-medium text-navy-900">{r.full_name}{r.is_minor && <Badge tone="teal">U18</Badge>}</td>
                    <td className="px-3 py-2.5"><Badge tone={r.participant_category === 'government' ? 'gold' : 'blue'}>{CATEGORY[r.participant_category]}</Badge></td>
                    <td className="max-w-56 truncate px-3 py-2.5 text-ink" title={r.government_office ?? ''}>{r.government_office ?? <span className="text-ink-muted">—</span>}</td>
                    <td className="px-3 py-2.5">{AGE[r.age_category]}</td>
                    <td className="px-3 py-2.5">{LANGUAGE[r.preferred_language]}</td>
                    <td className="px-3 py-2.5 tabular-nums">{r.overall_rating ? `★ ${r.overall_rating}` : '—'}</td>
                    <td className="px-3 py-2.5">{r.support_level ? SUPPORT[r.support_level] ?? r.support_level : '—'}</td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-ink-muted">{fmtDate(r.submitted_at)}</td>
                    <td className="px-3 py-2.5 text-ink-muted">{r.channel === 'qr' ? <Badge tone="teal">QR</Badge> : r.tablet?.code ?? '—'}</td>
                    <td className="px-3 py-2.5"><Link to={`/admin/submissions/${r.id}`} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-brand-blue hover:bg-brand-blue/10"><Eye className="h-4 w-4" /> View details</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data && data.total > 0 && (
          <div className="flex items-center justify-between border-t border-navy-900/5 px-4 py-3 text-sm text-ink-muted">
            <span>Showing {data.from}–{data.to} of {data.total}</span>
            <div className="flex items-center gap-2">
              <Button size="sm" disabled={page <= 1} onClick={() => go(page - 1)}><ChevronLeft className="h-4 w-4" /> Prev</Button>
              <span>Page {data.current_page} of {data.last_page}</span>
              <Button size="sm" disabled={page >= data.last_page} onClick={() => go(page + 1)}>Next <ChevronRight className="h-4 w-4" /></Button>
            </div>
          </div>
        )}
      </Card>
    </>
  )
}
