import { ChevronLeft, ChevronRight, Info, Quote, Search, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { FilterBar } from '../components/FilterBar'
import { Badge, Button, Card, Empty, ErrorBox, inputCls, Loading, Modal, PageHeader } from '../components/ui'
import { toParams, useFilters } from '../lib/filters'
import { AGE, CATEGORY, fmtDate, LANGUAGE, WRITTEN } from '../lib/labels'
import { useApi } from '../lib/useApi'

type Row = { id: number; question_key: string; question_text_snapshot: string; answer_text: string; submission_id: number; reference_number: string; participant_category: string; government_office: string | null; age_category: string; preferred_language: string; submitted_at: string }
type Page = { data: Row[]; total: number; current_page: number; last_page: number }
type Themes = {
  note: string; total: number; unthemed: number
  themes: { key: string; label: string; count: number; response_ids: number[] }[]
  frequent_terms: { term: string; count: number; response_ids: number[] }[]
  repeated: { example: string; count: number; response_ids: number[] }[]
  questions: Record<string, string>
  theme_keywords: Record<string, { label: string; keywords: string[] }>
}

export default function WrittenFeedback() {
  const { filters, set, clear } = useFilters()
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = useState(params.get('search') ?? '')
  const [showRules, setShowRules] = useState(false)
  const question = params.get('question') ?? ''
  const theme = params.get('theme') ?? ''
  const ids = params.get('ids') ?? ''
  const idsLabel = params.get('idsLabel') ?? ''
  const page = Number(params.get('page') ?? 1)

  const setParam = (patch: Record<string, string>) => setParams((p) => {
    const n = new URLSearchParams(p)
    Object.entries(patch).forEach(([k, v]) => (v ? n.set(k, v) : n.delete(k)))
    if (!('page' in patch)) n.delete('page')
    return n
  }, { replace: true })

  useEffect(() => {
    const id = window.setTimeout(() => { if ((params.get('search') ?? '') !== search) setParam({ search }) }, 300)
    return () => window.clearTimeout(id)
  }, [search]) // eslint-disable-line react-hooks/exhaustive-deps

  const base = { ...toParams(filters), ...(question ? { question } : {}), ...(params.get('search') ? { search: params.get('search')! } : {}) }
  const list = useApi<Page>('/written-feedback', { ...base, ...(theme ? { theme } : {}), ...(ids ? { ids } : {}), page: String(page) }, { live: true })
  const themes = useApi<Themes>('/written-feedback/themes', base, { live: true })
  const questions = themes.data?.questions ?? WRITTEN

  return (
    <>
      <PageHeader title="Written Feedback" subtitle="Participants' own words – shown exactly as written, in the original language." />
      <div className="no-print mb-3 flex flex-wrap items-center gap-2">
        <div className="relative w-full max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-900/40" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search written feedback…" className={`${inputCls} pl-9`} aria-label="Search written feedback" />
        </div>
        <select value={question} onChange={(e) => setParam({ question: e.target.value })} className={`${inputCls} !w-auto`} aria-label="Question">
          <option value="">All written questions</option>
          {Object.entries(questions).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
      </div>
      <FilterBar filters={filters} set={set} clear={() => { clear(); setSearch('') }} />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div>
          {(theme || ids) && (
            <div className="mb-3 flex items-center gap-2 text-sm">
              Showing responses for <Badge tone="blue">{theme ? themes.data?.themes.find((t) => t.key === theme)?.label ?? theme : idsLabel || 'selection'}</Badge>
              <button onClick={() => setParam({ theme: '', ids: '', idsLabel: '' })} className="inline-flex items-center gap-1 text-ink-muted hover:text-navy-900"><X className="h-4 w-4" /> clear</button>
            </div>
          )}
          {list.error && <ErrorBox message={list.error} onRetry={() => list.reload()} />}
          {list.loading && !list.data ? <Loading /> : !list.data?.data.length ? <Card><Empty>No written responses match.</Empty></Card> : (
            <>
              <p className="mb-2 text-sm text-ink-muted">{list.data.total} responses</p>
              <ul className="space-y-3">
                {list.data.data.map((r) => (
                  <li key={r.id} className="card p-4">
                    <p className="text-xs font-semibold uppercase tracking-wide text-brand-blue">{questions[r.question_key] ?? r.question_text_snapshot}</p>
                    <blockquote className="mt-2 flex gap-2 whitespace-pre-wrap text-[15px] leading-relaxed text-ink" lang={r.preferred_language}>
                      <Quote className="mt-0.5 h-4 w-4 shrink-0 text-brand-teal" aria-hidden />{r.answer_text}
                    </blockquote>
                    <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
                      <Badge tone={r.participant_category === 'government' ? 'gold' : 'blue'}>{CATEGORY[r.participant_category]}</Badge>
                      {r.government_office && <Badge>{r.government_office}</Badge>}
                      <Badge>{AGE[r.age_category]}</Badge><Badge>{LANGUAGE[r.preferred_language]}</Badge>
                      <span>{fmtDate(r.submitted_at)}</span>
                      <Link to={`/admin/submissions/${r.submission_id}`} className="ml-auto font-mono font-semibold text-brand-blue hover:underline">{r.reference_number}</Link>
                    </div>
                  </li>
                ))}
              </ul>
              {list.data.last_page > 1 && (
                <div className="mt-4 flex items-center justify-end gap-2 text-sm text-ink-muted">
                  <Button size="sm" disabled={page <= 1} onClick={() => setParam({ page: String(page - 1) })}><ChevronLeft className="h-4 w-4" /></Button>
                  Page {list.data.current_page} of {list.data.last_page}
                  <Button size="sm" disabled={page >= list.data.last_page} onClick={() => setParam({ page: String(page + 1) })}><ChevronRight className="h-4 w-4" /></Button>
                </div>
              )}
            </>
          )}
        </div>

        <div className="space-y-6">
          <Card title="Recurring themes" subtitle={themes.data ? `${themes.data.total} responses · ${themes.data.unthemed} matched no theme` : undefined}
            actions={<button onClick={() => setShowRules(true)} className="text-xs font-semibold text-brand-blue hover:underline">How themes work</button>}>
            <p className="mb-3 flex items-start gap-2 rounded-lg bg-mist p-2.5 text-xs text-ink-muted"><Info className="mt-0.5 h-3.5 w-3.5 shrink-0" /> Automatic keyword grouping in English, Tamil and Sinhala – <b>not AI</b>. Indicative only: open a theme to read the original responses.</p>
            {themes.loading && !themes.data ? <Loading /> : !themes.data?.themes.length ? <Empty>No themes yet.</Empty> : (
              <ul className="space-y-1">
                {themes.data.themes.map((t) => (
                  <li key={t.key}>
                    <button onClick={() => setParam({ theme: theme === t.key ? '' : t.key, ids: '', idsLabel: '' })} className={`flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-mist ${theme === t.key ? 'bg-brand-blue/10' : ''}`}>
                      <span className="flex-1">{t.label}</span>
                      <span className="h-1.5 w-20 rounded-full bg-navy-900/5"><span className="block h-full rounded-full bg-brand-blue" style={{ width: `${(100 * t.count) / themes.data!.themes[0].count}%` }} /></span>
                      <span className="w-8 text-right font-semibold tabular-nums">{t.count}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card title="Frequently repeated suggestions" subtitle="Responses with very similar wording (≥ 60% shared words)">
            {!themes.data?.repeated.length ? <Empty>No repeated suggestions yet.</Empty> : (
              <ul className="space-y-2">
                {themes.data.repeated.map((r, i) => (
                  <li key={i}>
                    <button onClick={() => setParam({ ids: r.response_ids.join(','), idsLabel: `${r.count} similar responses`, theme: '' })} className="w-full rounded-lg p-2.5 text-left text-sm ring-1 ring-navy-900/5 hover:bg-mist">
                      <span className="line-clamp-2 text-ink">“{r.example}”</span><span className="mt-1 block text-xs font-semibold text-brand-blue">{r.count} similar responses</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card title="Frequent words and phrases" subtitle="Appearing in two or more responses">
            {!themes.data?.frequent_terms.length ? <Empty>Not enough responses yet.</Empty> : (
              <div className="flex flex-wrap gap-1.5">
                {themes.data.frequent_terms.map((t) => (
                  <button key={t.term} onClick={() => setParam({ ids: t.response_ids.join(','), idsLabel: `“${t.term}”`, theme: '' })} className="rounded-full bg-mist px-2.5 py-1 text-xs hover:bg-brand-blue/10">
                    {t.term} <b className="tabular-nums">{t.count}</b>
                  </button>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>

      {showRules && themes.data && (
        <Modal title="How themes are detected" onClose={() => setShowRules(false)} wide>
          <p className="mb-3 text-sm text-ink-muted">A response joins a theme if it contains any of these keywords (English words match at the start of a word; Tamil and Sinhala match anywhere). No external service is used and responses are never changed.</p>
          <div className="max-h-[60vh] space-y-2 overflow-y-auto text-sm">
            {Object.values(themes.data.theme_keywords).map((t) => <div key={t.label}><b>{t.label}:</b> <span className="text-ink-muted">{t.keywords.join(', ')}</span></div>)}
          </div>
        </Modal>
      )}
    </>
  )
}
