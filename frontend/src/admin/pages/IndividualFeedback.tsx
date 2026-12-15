import { Search } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { adminApi, errorMessage } from '../../lib/api'
import { Badge, Button, Card, Empty, inputCls, Loading, PageHeader } from '../components/ui'
import { AGE, CATEGORY, fmtDate } from '../lib/labels'
import { useApi } from '../lib/useApi'

type Row = { id: number; reference_number: string; full_name: string; participant_category: string; age_category: string; submitted_at: string; tablet: { code: string } | null }

export default function IndividualFeedback() {
  const navigate = useNavigate()
  const [ref, setRef] = useState('')
  const [error, setError] = useState<string | null>(null)
  const recent = useApi<{ data: Row[] }>('/submissions', { per_page: '10' }, { live: true })

  const open = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    try {
      const { data } = await adminApi.get<{ id: number }>('/submissions/lookup', { params: { reference: ref } })
      navigate(`/admin/submissions/${data.id}`)
    } catch (err) { setError(errorMessage(err)) }
  }

  return (
    <>
      <PageHeader title="Individual Feedback" subtitle="Open a single participant's complete response by its submission reference, or browse the latest ones." />
      <Card className="mb-6 max-w-2xl" title="Find by submission reference">
        <form onSubmit={open} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-900/40" />
            <input value={ref} onChange={(e) => setRef(e.target.value.toUpperCase())} placeholder="DA27-XXX-XXX" className={`${inputCls} pl-9 font-mono`} aria-label="Submission reference" />
          </div>
          <Button variant="primary" type="submit" disabled={ref.length < 5}>Open</Button>
        </form>
        {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
      </Card>
      <Card title="Latest submissions" subtitle="Use the arrows on a record to step through responses one by one.">
        {recent.loading && !recent.data ? <Loading /> : !recent.data?.data.length ? <Empty /> : (
          <ul className="divide-y divide-navy-900/5">
            {recent.data.data.map((r) => (
              <li key={r.id}>
                <Link to={`/admin/submissions/${r.id}`} className="flex flex-wrap items-center justify-between gap-3 px-1 py-3 hover:bg-mist/60">
                  <span className="flex items-center gap-3"><span className="font-mono text-sm font-semibold">{r.reference_number}</span><span className="text-navy-900">{r.full_name}</span></span>
                  <span className="flex items-center gap-2 text-xs text-ink-muted"><Badge tone={r.participant_category === 'government' ? 'gold' : 'blue'}>{CATEGORY[r.participant_category]}</Badge>{AGE[r.age_category]} · {fmtDate(r.submitted_at)} · {r.tablet?.code ?? '—'}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  )
}
