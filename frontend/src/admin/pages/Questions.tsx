import { ArrowDown, ArrowUp, Eye, EyeOff, History, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { adminApi, errorMessage } from '../../lib/api'
import { Badge, Button, Card, ErrorBox, Field, inputCls, Loading, Modal, PageHeader } from '../components/ui'
import { fmtDate } from '../lib/labels'
import { useApi } from '../lib/useApi'

type Tri = { en: string | null; ta: string | null; si: string | null }
type Opt = { value: string; label: Tri; is_other: boolean }
type Q = { id: number; key: string; type: string; required: boolean; active: boolean; text: Tri; description: Tri; options: Opt[]; display_order: number }
type Section = { id: number; key: string; title: Tri; description: Tri; questions: Q[] }
type Version = { id: number; version_number: number; title: string; active: boolean; submission_count?: number; sections: Section[] }
type Payload = { active: Version; versions: { id: number; version_number: number; active: boolean; created_at: string; updated_at: string; submissions_count: number }[]; types: string[]; message?: string; new_version?: boolean }

const TYPE_LABEL: Record<string, string> = { text: 'Text input', textarea: 'Multiline text', single: 'Single selection', multiple: 'Multiple selection', rating: 'Five-point rating', dropdown: 'Dropdown' }
const blankTri = (): Tri => ({ en: '', ta: '', si: '' })

export default function Questions() {
  const { data, error, loading, reload, setData } = useApi<Payload>('/questionnaire')
  const [editing, setEditing] = useState<{ q?: Q; sectionId: number } | null>(null)
  const [editingSection, setEditingSection] = useState<Section | null>(null)
  const [viewVersion, setViewVersion] = useState<number | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)

  const mutate = async (fn: () => Promise<{ data: Payload }>) => {
    setErr(null)
    try {
      const r = await fn()
      setData(r.data)
      setNotice(r.data.message ?? 'Saved.')
      return true
    } catch (e) { setErr(errorMessage(e)); return false }
  }

  if (loading && !data) return <Loading />
  if (error && !data) return <ErrorBox message={error} onRetry={() => reload()} />
  if (!data) return null
  const v = data.active
  let n = 0

  return (
    <>
      <PageHeader title="Question Management" subtitle={<>Active questionnaire: <b>version {v.version_number}</b> · {v.submission_count} submissions. Editing a version that already has submissions automatically creates a new version, so earlier answers keep the exact wording participants saw.</>} />
      {notice && <p className="mb-4 rounded-xl bg-brand-teal/10 px-4 py-3 text-sm text-[#00594F] ring-1 ring-brand-teal/20">{notice}</p>}
      {err && <div className="mb-4"><ErrorBox message={err} /></div>}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="space-y-6">
          {v.sections.map((s) => (
            <Card key={s.id} title={<>Section {s.key} · {s.title.en}</>} subtitle={s.title.ta || s.title.si ? `${s.title.ta ?? ''} · ${s.title.si ?? ''}` : 'No translations'}
              actions={<>
                <Button size="sm" variant="ghost" onClick={() => setEditingSection(s)}><Pencil className="h-3.5 w-3.5" /> Section</Button>
                <Button size="sm" onClick={() => setEditing({ sectionId: s.id })}><Plus className="h-3.5 w-3.5" /> Add question</Button>
              </>}>
              <ul className="divide-y divide-navy-900/5">
                {s.questions.map((q, qi) => {
                  if (q.active) n += 1
                  return (
                    <li key={q.id} className={`flex flex-wrap items-start gap-3 py-3 ${q.active ? '' : 'opacity-55'}`}>
                      <span className="w-8 pt-0.5 text-sm font-bold tabular-nums text-ink-muted">{q.active ? `Q${n}` : '—'}</span>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-navy-900">{q.text.en}</p>
                        <div className="mt-1 flex flex-wrap gap-1.5">
                          <Badge tone="blue">{TYPE_LABEL[q.type]}</Badge>
                          {q.required ? <Badge tone="gold">Required</Badge> : <Badge>Optional</Badge>}
                          {!q.active && <Badge tone="red">Disabled</Badge>}
                          {q.options.length > 0 && <Badge>{q.options.length} options</Badge>}
                          {(!q.text.ta || !q.text.si) && <Badge tone="red">Missing translation</Badge>}
                          <span className="font-mono text-[11px] text-ink-muted">{q.key}</span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button size="sm" variant="ghost" disabled={qi === 0} onClick={() => mutate(() => adminApi.post(`/questions/${q.id}/move`, { direction: 'up' }))} aria-label="Move up"><ArrowUp className="h-4 w-4" /></Button>
                        <Button size="sm" variant="ghost" disabled={qi === s.questions.length - 1} onClick={() => mutate(() => adminApi.post(`/questions/${q.id}/move`, { direction: 'down' }))} aria-label="Move down"><ArrowDown className="h-4 w-4" /></Button>
                        <Button size="sm" variant="ghost" onClick={() => mutate(() => adminApi.put(`/questions/${q.id}`, { active: !q.active }))} title={q.active ? 'Disable' : 'Enable'}>{q.active ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</Button>
                        <Button size="sm" variant="ghost" onClick={() => setEditing({ q, sectionId: s.id })}><Pencil className="h-4 w-4" /></Button>
                        <Button size="sm" variant="ghost" onClick={() => { if (confirm(`Remove “${q.text.en}” from the questionnaire? Answers already submitted are kept.`)) mutate(() => adminApi.delete(`/questions/${q.id}`)) }} aria-label="Delete"><Trash2 className="h-4 w-4 text-red-600" /></Button>
                      </div>
                    </li>
                  )
                })}
              </ul>
            </Card>
          ))}
        </div>
        <Card title="Version history" className="self-start" subtitle="Each version is frozen once it has submissions.">
          <ul className="space-y-2">
            {data.versions.map((ver) => (
              <li key={ver.id} className="flex items-center justify-between gap-2 rounded-lg p-2 text-sm ring-1 ring-navy-900/5">
                <div><p className="font-semibold text-navy-900">Version {ver.version_number} {ver.active && <Badge tone="teal">Active</Badge>}</p><p className="text-xs text-ink-muted">{ver.submissions_count} submissions · {fmtDate(ver.updated_at, false)}</p></div>
                <Button size="sm" variant="ghost" onClick={() => setViewVersion(ver.id)}><History className="h-4 w-4" /></Button>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {editing && <QuestionEditor initial={editing.q} sectionId={editing.sectionId} types={data.types} onClose={() => setEditing(null)}
        onSave={async (body) => (await mutate(() => (editing.q ? adminApi.put(`/questions/${editing.q.id}`, body) : adminApi.post('/questions', { ...body, section_id: editing.sectionId })))) && setEditing(null)} />}
      {editingSection && <SectionEditor section={editingSection} onClose={() => setEditingSection(null)}
        onSave={async (body) => (await mutate(() => adminApi.put(`/sections/${editingSection.id}`, body))) && setEditingSection(null)} />}
      {viewVersion && <VersionViewer id={viewVersion} onClose={() => setViewVersion(null)} />}
    </>
  )
}

function TriInputs({ label, value, onChange, multiline = false, required = false }: { label: string; value: Tri; onChange: (v: Tri) => void; multiline?: boolean; required?: boolean }) {
  const Comp = multiline ? 'textarea' : 'input'
  return (
    <div className="grid gap-2">
      {(['en', 'ta', 'si'] as const).map((l) => (
        <Field key={l} label={`${label} – ${l === 'en' ? 'English' : l === 'ta' ? 'Tamil' : 'Sinhala'}${l === 'en' && required ? ' *' : ''}`}>
          <Comp lang={l} value={value[l] ?? ''} onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange({ ...value, [l]: e.target.value })} className={`${inputCls} ${multiline ? '!h-16 py-2' : ''}`} />
        </Field>
      ))}
    </div>
  )
}

function QuestionEditor({ initial, types, onClose, onSave }: { initial?: Q; sectionId: number; types: string[]; onClose: () => void; onSave: (body: object) => void }) {
  const [type, setType] = useState(initial?.type ?? 'single')
  const [text, setText] = useState<Tri>(initial?.text ?? blankTri())
  const [description, setDescription] = useState<Tri>(initial?.description ?? blankTri())
  const [required, setRequired] = useState(initial?.required ?? false)
  const [options, setOptions] = useState<Opt[]>(initial?.options ?? (type === 'rating' ? [1, 2, 3, 4, 5].map((i) => ({ value: String(i), label: { en: String(i), ta: '', si: '' }, is_other: false })) : []))
  const hasOptions = !['text', 'textarea'].includes(type)
  const changeType = (t: string) => {
    setType(t)
    if (t === 'rating') setOptions(['Very poor', 'Poor', 'Average', 'Good', 'Excellent'].map((l, i) => ({ value: String(i + 1), label: { en: l, ta: '', si: '' }, is_other: false })))
    else if (options.length < 2 && t !== 'text' && t !== 'textarea') setOptions([{ value: '', label: blankTri(), is_other: false }, { value: '', label: blankTri(), is_other: false }])
  }
  return (
    <Modal title={initial ? 'Edit question' : 'Add question'} onClose={onClose} wide>
      <div className="max-h-[70vh] space-y-5 overflow-y-auto pr-1">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Question type" hint={initial ? 'The type cannot be changed once created (answers would become incomparable).' : undefined}>
            <select value={type} disabled={!!initial} onChange={(e) => changeType(e.target.value)} className={inputCls}>{types.map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}</select>
          </Field>
          <label className="flex items-center gap-2 self-end pb-2 text-sm font-medium"><input type="checkbox" checked={required} onChange={(e) => setRequired(e.target.checked)} className="h-4 w-4" /> Answer required</label>
        </div>
        <TriInputs label="Question" value={text} onChange={setText} multiline required />
        <TriInputs label="Description / help text" value={description} onChange={setDescription} />
        {hasOptions && (
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-ink-muted">{type === 'rating' ? 'Labels for 1 to 5' : 'Answer options'}</p>
            <div className="space-y-3">
              {options.map((o, i) => (
                <div key={i} className="rounded-lg p-3 ring-1 ring-navy-900/10">
                  <div className="grid gap-2 sm:grid-cols-3">
                    {(['en', 'ta', 'si'] as const).map((l) => (
                      <input key={l} lang={l} placeholder={`${type === 'rating' ? i + 1 + ' – ' : ''}${l.toUpperCase()} label`} value={o.label[l] ?? ''} onChange={(e) => setOptions(options.map((x, j) => (j === i ? { ...x, label: { ...x.label, [l]: e.target.value } } : x)))} className={inputCls} />
                    ))}
                  </div>
                  {type !== 'rating' && (
                    <div className="mt-2 flex items-center justify-between text-xs">
                      <label className="flex items-center gap-1.5"><input type="checkbox" checked={o.is_other} onChange={(e) => setOptions(options.map((x, j) => (j === i ? { ...x, is_other: e.target.checked } : x)))} /> “Other – please specify” text box</label>
                      <span className="flex items-center gap-2">
                        {o.value && <span className="font-mono text-ink-muted">{o.value}</span>}
                        <button type="button" onClick={() => setOptions(options.filter((_, j) => j !== i))} className="font-semibold text-red-600">Remove</button>
                      </span>
                    </div>
                  )}
                </div>
              ))}
            </div>
            {type !== 'rating' && <Button size="sm" className="mt-2" onClick={() => setOptions([...options, { value: '', label: blankTri(), is_other: false }])}><Plus className="h-3.5 w-3.5" /> Add option</Button>}
          </div>
        )}
      </div>
      <div className="mt-5 flex justify-end gap-2">
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="primary" disabled={!text.en?.trim()} onClick={() => onSave({
          ...(initial ? {} : { type }), text, description, required,
          ...(hasOptions ? { options: options.map((o) => ({ value: o.value || null, label: o.label, is_other: o.is_other })) } : {}),
        })}>Save</Button>
      </div>
    </Modal>
  )
}

function SectionEditor({ section, onClose, onSave }: { section: Section; onClose: () => void; onSave: (b: object) => void }) {
  const [title, setTitle] = useState<Tri>(section.title)
  const [description, setDescription] = useState<Tri>({ en: section.description.en ?? '', ta: section.description.ta ?? '', si: section.description.si ?? '' })
  return (
    <Modal title={`Edit section ${section.key}`} onClose={onClose} wide>
      <div className="space-y-4"><TriInputs label="Title" value={title} onChange={setTitle} required /><TriInputs label="Description" value={description} onChange={setDescription} multiline /></div>
      <div className="mt-5 flex justify-end gap-2"><Button onClick={onClose}>Cancel</Button><Button variant="primary" onClick={() => onSave({ title, description })}>Save</Button></div>
    </Modal>
  )
}

function VersionViewer({ id, onClose }: { id: number; onClose: () => void }) {
  const { data, loading } = useApi<{ version: Version }>(`/questionnaire/versions/${id}`)
  return (
    <Modal title={data ? `Questionnaire version ${data.version.version_number} (read-only)` : 'Version'} onClose={onClose} wide>
      {loading || !data ? <Loading /> : (
        <div className="max-h-[70vh] space-y-4 overflow-y-auto text-sm">
          {data.version.sections.map((s) => (
            <div key={s.id}>
              <p className="font-bold text-navy-900">Section {s.key} · {s.title.en}</p>
              <ol className="mt-1 list-decimal space-y-1 pl-6">
                {s.questions.map((q) => <li key={q.id} className={q.active ? '' : 'text-ink-muted line-through'}>{q.text.en} <span className="text-xs text-ink-muted">({TYPE_LABEL[q.type]}{q.options.length ? `: ${q.options.map((o) => o.label.en).join(' / ')}` : ''})</span></li>)}
              </ol>
            </div>
          ))}
        </div>
      )}
    </Modal>
  )
}
