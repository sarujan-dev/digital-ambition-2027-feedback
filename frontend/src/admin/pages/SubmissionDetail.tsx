import { ArrowLeft, ChevronLeft, ChevronRight, FileDown, Printer, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { downloadAdminFile } from '../../lib/api'
import { Badge, Button, Card, ErrorBox, Loading, PageHeader } from '../components/ui'
import { AGE, CATEGORY_LONG, fmtDate, LANGUAGE } from '../lib/labels'
import { useApi } from '../lib/useApi'

type Answer = { question_key: string; question_text: string; type: string; value: unknown; display: string | null; options: { value: string; label: string }[] | null; other_text: string | null; numeric: number | null }
type Detail = {
  submission: {
    id: number; reference_number: string; full_name: string; participant_category: string; government_office: string | null; age_category: string
    preferred_language: string; is_minor: boolean; submitted_at: string; questionnaire_version: number; consent_status: string
    tablet: { code: string; name: string } | null; channel: 'tablet' | 'qr'; consents: { consent_type: string; consent_text_version: string; consent_given: boolean; created_at: string }[]
    answers: Answer[]
  }
  prev_id: number | null; next_id: number | null
}

export default function SubmissionDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { data, error, loading, reload } = useApi<Detail>(`/submissions/${id}`)
  const [pdf, setPdf] = useState(false)
  if (loading && !data) return <Loading />
  if (error) return <ErrorBox message={error} onRetry={() => reload()} />
  if (!data) return null
  const s = data.submission

  const info: [string, React.ReactNode][] = [
    ['Full name', <b>{s.full_name}</b>],
    ['Participant category', CATEGORY_LONG[s.participant_category]],
    ['Government office', s.government_office ?? '—'],
    ['Age category', <>{AGE[s.age_category]} {s.is_minor && <Badge tone="teal">Under 18 · guardian consent</Badge>}</>],
    ['Preferred language', LANGUAGE[s.preferred_language]],
    ['Collected via', s.channel === 'qr' ? 'QR code (participant’s own phone)' : `Event tablet${s.tablet ? ` ${s.tablet.code} – ${s.tablet.name}` : ''}`],
    ['Submission reference', <span className="font-mono font-semibold">{s.reference_number}</span>],
    ['Submitted', fmtDate(s.submitted_at)],
    ['Questionnaire version', `v${s.questionnaire_version}`],
  ]

  return (
    <>
      <PageHeader
        title={`Feedback ${s.reference_number}`}
        subtitle={<span className="inline-flex items-center gap-1"><ShieldCheck className="h-4 w-4 text-brand-teal" /> Confidential participant record</span>}
        actions={<>
          <Button variant="ghost" onClick={() => navigate(-1)}><ArrowLeft className="h-4 w-4" /> Back</Button>
          <Button disabled={!data.prev_id} onClick={() => navigate(`/admin/submissions/${data.prev_id}`)} aria-label="Previous submission"><ChevronLeft className="h-4 w-4" /></Button>
          <Button disabled={!data.next_id} onClick={() => navigate(`/admin/submissions/${data.next_id}`)} aria-label="Next submission"><ChevronRight className="h-4 w-4" /></Button>
          <Button onClick={() => window.print()}><Printer className="h-4 w-4" /> Print</Button>
          <Button variant="primary" disabled={pdf} onClick={async () => { setPdf(true); try { await downloadAdminFile(`/submissions/${s.id}/pdf`) } finally { setPdf(false) } }}>
            <FileDown className="h-4 w-4" /> {pdf ? 'Preparing…' : 'Export PDF'}
          </Button>
        </>}
      />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <Card title="Participant information" className="self-start">
          <dl className="divide-y divide-navy-900/5 text-sm">
            {info.map(([k, v]) => <div key={k} className="grid grid-cols-[9rem_1fr] gap-3 py-2"><dt className="text-ink-muted">{k}</dt><dd className="text-navy-900">{v}</dd></div>)}
          </dl>
          <div className="mt-4 rounded-lg bg-mist p-3 text-xs text-ink-muted">
            {s.consents.map((c) => <p key={c.consent_type}>✓ {c.consent_type === 'guardian' ? 'Parent/guardian' : 'Participant'} consent given · notice version {c.consent_text_version}</p>)}
          </div>
        </Card>
        <Card title="Questionnaire responses" subtitle="Questions are shown exactly as worded when this participant submitted. Written answers are preserved in the original language.">
          <ol className="space-y-4">
            {s.answers.map((a, i) => (
              <li key={a.question_key} className="rounded-xl border border-navy-900/5 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Question {i + 1}</p>
                <p className="mt-0.5 font-semibold text-navy-900">{a.question_text}</p>
                <div className="mt-2 text-sm">
                  {a.display === null ? <span className="italic text-ink-muted">No answer</span>
                    : a.type === 'rating' ? <span className="inline-flex items-center gap-2"><span className="sun-gradient grid h-8 w-8 place-items-center rounded-full font-bold text-navy-900">{a.numeric}</span> {a.display}</span>
                    : a.type === 'multiple' ? (
                      <ul className="flex flex-wrap gap-1.5">
                        {(a.value as string[]).map((v) => <li key={v}><Badge tone="blue">{a.options?.find((o) => o.value === v)?.label ?? v}</Badge></li>)}
                        {a.other_text && <li><Badge tone="gold">Other: “{a.other_text}”</Badge></li>}
                      </ul>
                    ) : a.type === 'single' || a.type === 'dropdown' ? <><Badge tone="blue">{a.options?.find((o) => o.value === a.value)?.label ?? String(a.value)}</Badge>{a.other_text && <Badge tone="gold">“{a.other_text}”</Badge>}</>
                    : <blockquote className="whitespace-pre-wrap rounded-lg border-l-4 border-brand-teal bg-brand-teal/5 px-4 py-3 text-[15px] leading-relaxed text-ink">{a.display}</blockquote>}
                </div>
              </li>
            ))}
          </ol>
        </Card>
      </div>
      <p className="no-print mt-6 text-sm"><Link to="/admin/submissions" className="font-semibold text-brand-blue hover:underline">← All submissions</Link></p>
    </>
  )
}
