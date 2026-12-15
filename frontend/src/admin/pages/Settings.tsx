import { Trash2, UserPlus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { adminApi, errorMessage } from '../../lib/api'
import { Badge, Button, Card, ErrorBox, Field, inputCls, Loading, PageHeader } from '../components/ui'
import { useAuth } from '../lib/auth'
import { fmtDate } from '../lib/labels'
import { useApi } from '../lib/useApi'

type S = { submissions_open: boolean; minor_policy: 'guardian_consent' | 'not_permitted'; consent_text_version: string; success_auto_reset_seconds: number; idle_reset_minutes: number }

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Settings" subtitle="Portal behaviour, your password and organiser accounts." />
      <div className="grid gap-6 xl:grid-cols-2">
        <PortalSettings />
        <div className="space-y-6"><PasswordCard /><AdminsCard /></div>
      </div>
    </>
  )
}

function PortalSettings() {
  const { data, loading, setData } = useApi<{ settings: S }>('/settings')
  const [form, setForm] = useState<S | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  useEffect(() => { if (data) setForm(data.settings) }, [data])
  if (loading || !form) return <Card title="Audience portal"><Loading /></Card>
  const save = async () => {
    setErr(null); setMsg(null)
    try { const r = await adminApi.put('/settings', form); setData(r.data); setMsg('Settings saved. Tablets pick them up when the next participant starts.') } catch (e) { setErr(errorMessage(e)) }
  }
  return (
    <Card title="Audience portal">
      <div className="space-y-5">
        <label className="flex items-start gap-3 rounded-lg p-3 ring-1 ring-navy-900/10">
          <input type="checkbox" className="mt-1 h-4 w-4" checked={form.submissions_open} onChange={(e) => setForm({ ...form, submissions_open: e.target.checked })} />
          <span><b>Accept feedback</b><br /><span className="text-sm text-ink-muted">When off, every tablet shows “Feedback collection is currently closed”.</span></span>
        </label>
        <Field label="Participants under 18" hint="Confirm this policy with the event organisers before the event. Selecting an age category is never treated as parental consent.">
          <select value={form.minor_policy} onChange={(e) => setForm({ ...form, minor_policy: e.target.value as S['minor_policy'] })} className={inputCls}>
            <option value="guardian_consent">Allowed when a parent/guardian is present and confirms consent on the tablet</option>
            <option value="not_permitted">Not permitted – ask them to speak to an organiser</option>
          </select>
        </Field>
        <Field label="Privacy notice version" hint="Recorded with every consent. Change it whenever the notice wording is changed.">
          <input value={form.consent_text_version} onChange={(e) => setForm({ ...form, consent_text_version: e.target.value })} className={inputCls} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Thank-you screen auto-return (seconds)" hint="0 = only the button.">
            <input type="number" min={0} max={600} value={form.success_auto_reset_seconds} onChange={(e) => setForm({ ...form, success_auto_reset_seconds: Number(e.target.value) })} className={inputCls} />
          </Field>
          <Field label="Clear abandoned forms after (minutes)" hint="A 60-second warning is shown first. 0 = off.">
            <input type="number" min={0} max={120} value={form.idle_reset_minutes} onChange={(e) => setForm({ ...form, idle_reset_minutes: Number(e.target.value) })} className={inputCls} />
          </Field>
        </div>
        {err && <ErrorBox message={err} />}{msg && <p className="text-sm text-[#00756F]">{msg}</p>}
        <Button variant="primary" onClick={save}>Save settings</Button>
      </div>
    </Card>
  )
}

function PasswordCard() {
  const [f, setF] = useState({ current_password: '', password: '', password_confirmation: '' })
  const [msg, setMsg] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  return (
    <Card title="Change your password">
      <form className="space-y-3" onSubmit={async (e) => {
        e.preventDefault(); setErr(null); setMsg(null)
        try { await adminApi.put('/password', f); setMsg('Password changed. Your other sessions were signed out.'); setF({ current_password: '', password: '', password_confirmation: '' }) } catch (er) { setErr(errorMessage(er)) }
      }}>
        <Field label="Current password"><input type="password" autoComplete="current-password" value={f.current_password} onChange={(e) => setF({ ...f, current_password: e.target.value })} className={inputCls} required /></Field>
        <Field label="New password" hint="At least 10 characters with letters and numbers."><input type="password" autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} className={inputCls} required minLength={10} /></Field>
        <Field label="Confirm new password"><input type="password" autoComplete="new-password" value={f.password_confirmation} onChange={(e) => setF({ ...f, password_confirmation: e.target.value })} className={inputCls} required /></Field>
        {err && <ErrorBox message={err} />}{msg && <p className="text-sm text-[#00756F]">{msg}</p>}
        <Button variant="primary" type="submit">Change password</Button>
      </form>
    </Card>
  )
}

function AdminsCard() {
  const { user } = useAuth()
  const { data, reload } = useApi<{ admins: { id: number; name: string; email: string; last_login_at: string | null }[] }>('/admins')
  const [f, setF] = useState({ name: '', email: '', password: '' })
  const [err, setErr] = useState<string | null>(null)
  return (
    <Card title="Organiser accounts" subtitle="Only signed-in administrators can create accounts. Share initial passwords securely and ask new organisers to change them.">
      <ul className="mb-4 divide-y divide-navy-900/5">
        {data?.admins.map((a) => (
          <li key={a.id} className="flex items-center justify-between gap-3 py-2 text-sm">
            <div><p className="font-semibold text-navy-900">{a.name} {a.id === user?.id && <Badge tone="teal">You</Badge>}</p><p className="text-xs text-ink-muted">{a.email} · last sign-in {fmtDate(a.last_login_at)}</p></div>
            {a.id !== user?.id && <Button size="sm" variant="ghost" onClick={async () => { if (!confirm(`Remove ${a.email}?`)) return; try { await adminApi.delete(`/admins/${a.id}`); reload(true) } catch (e) { setErr(errorMessage(e)) } }}><Trash2 className="h-4 w-4 text-red-600" /></Button>}
          </li>
        ))}
      </ul>
      <form className="grid gap-2 sm:grid-cols-3" onSubmit={async (e) => {
        e.preventDefault(); setErr(null)
        try { await adminApi.post('/admins', f); setF({ name: '', email: '', password: '' }); reload(true) } catch (er) { setErr(errorMessage(er)) }
      }}>
        <input placeholder="Name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} className={inputCls} required />
        <input placeholder="Email" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} className={inputCls} required />
        <input placeholder="Initial password" type="password" autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} className={inputCls} required minLength={10} />
        <div className="sm:col-span-3"><Button type="submit"><UserPlus className="h-4 w-4" /> Add organiser</Button></div>
      </form>
      {err && <div className="mt-3"><ErrorBox message={err} /></div>}
    </Card>
  )
}
