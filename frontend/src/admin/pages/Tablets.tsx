import { KeyRound, Plus, Power, Trash2, Unlink } from 'lucide-react'
import { useState } from 'react'
import { adminApi, errorMessage } from '../../lib/api'
import { Badge, Button, Card, Empty, ErrorBox, Field, inputCls, Loading, Modal, PageHeader } from '../components/ui'
import { fmtDate } from '../lib/labels'
import { useApi } from '../lib/useApi'

type Tablet = { id: number; device_code: string; device_name: string; active: boolean; paired: boolean; paired_at: string | null; pairing_pending: boolean; pairing_expires_at: string | null; last_seen_at: string | null; submissions_count: number }
type Pairing = { tablet: Tablet; code: string; expires_at: string }

export default function Tablets() {
  const { data, error, loading, reload } = useApi<{ tablets: Tablet[] }>('/tablets', undefined, { live: true })
  const [adding, setAdding] = useState(false)
  const [pairing, setPairing] = useState<Pairing | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [edit, setEdit] = useState<Tablet | null>(null)

  const act = async (fn: () => Promise<unknown>) => { setErr(null); try { await fn(); await reload(true) } catch (e) { setErr(errorMessage(e)) } }
  const newCode = (t: Tablet) => act(async () => {
    if (t.paired && !confirm(`Generate a new pairing code for ${t.device_code}? The tablet will be signed out until it is paired again.`)) return
    const r = await adminApi.post(`/tablets/${t.id}/pairing-code`)
    setPairing({ tablet: r.data.tablet, ...r.data.pairing_code })
  })
  const setupUrl = `${window.location.origin}/device-setup`

  return (
    <>
      <PageHeader title="Tablet Management" subtitle="Register each event tablet and pair it securely. The tablet's identifier is stored with every submission; participants never enter it."
        actions={<Button variant="primary" onClick={() => setAdding(true)}><Plus className="h-4 w-4" /> Register tablet</Button>} />
      <Card className="mb-6" title="How to provision a tablet">
        <ol className="list-decimal space-y-1 pl-5 text-sm text-ink">
          <li>Register the tablet here (e.g. code <b>TAB-01</b>, name <b>Tablet 01 – Main hall</b>). A one-time pairing code is shown.</li>
          <li>On the tablet, open <span className="font-mono">{setupUrl}</span> and enter the code. Codes work once and expire after 24 hours.</li>
          <li>Tap <b>Open participant welcome screen</b> and leave the tablet on that page (ideally in kiosk / guided-access mode).</li>
        </ol>
        <p className="mt-2 text-xs text-ink-muted">The tablet keeps a secret token (only its hash is stored on the server). Deactivating a tablet blocks it immediately and shows participants an “unavailable” message; generating a new code revokes the old token.</p>
      </Card>
      {(error || err) && <div className="mb-4"><ErrorBox message={(error || err)!} /></div>}
      <Card className="!p-0 overflow-hidden">
        {loading && !data ? <Loading /> : !data?.tablets.length ? <Empty>No tablets registered yet.</Empty> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-sm">
              <thead className="bg-navy-900 text-left text-xs uppercase tracking-wide text-white/85">
                <tr>{['Code', 'Name', 'Status', 'Pairing', 'Last seen', 'Submissions', ''].map((h) => <th key={h} className="px-3 py-2.5">{h}</th>)}</tr>
              </thead>
              <tbody>
                {data.tablets.map((t) => (
                  <tr key={t.id} className="border-t border-navy-900/5">
                    <td className="px-3 py-3 font-mono font-semibold">{t.device_code}</td>
                    <td className="px-3 py-3"><button className="hover:underline" onClick={() => setEdit(t)}>{t.device_name}</button></td>
                    <td className="px-3 py-3">{t.active ? <Badge tone="green">Active</Badge> : <Badge tone="red">Inactive</Badge>}</td>
                    <td className="px-3 py-3">{t.paired ? <Badge tone="teal">Paired {fmtDate(t.paired_at, false)}</Badge> : t.pairing_pending ? <Badge tone="gold">Code issued · expires {fmtDate(t.pairing_expires_at)}</Badge> : <Badge>Not paired</Badge>}</td>
                    <td className="px-3 py-3 text-ink-muted">{fmtDate(t.last_seen_at)}</td>
                    <td className="px-3 py-3 tabular-nums">{t.submissions_count}</td>
                    <td className="px-3 py-3">
                      <div className="flex justify-end gap-1">
                        <Button size="sm" onClick={() => newCode(t)}><KeyRound className="h-3.5 w-3.5" /> {t.paired ? 'Re-pair' : 'Pairing code'}</Button>
                        <Button size="sm" variant={t.active ? 'secondary' : 'primary'} onClick={() => act(() => adminApi.put(`/tablets/${t.id}`, { active: !t.active }))}><Power className="h-3.5 w-3.5" /> {t.active ? 'Deactivate' : 'Activate'}</Button>
                        {t.paired && <Button size="sm" variant="ghost" title="Unpair" onClick={() => confirm(`Unpair ${t.device_code}? It will stop working until paired again.`) && act(() => adminApi.post(`/tablets/${t.id}/unpair`))}><Unlink className="h-3.5 w-3.5" /></Button>}
                        {t.submissions_count === 0 && <Button size="sm" variant="ghost" title="Delete" onClick={() => confirm(`Delete ${t.device_code}?`) && act(() => adminApi.delete(`/tablets/${t.id}`))}><Trash2 className="h-3.5 w-3.5 text-red-600" /></Button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {adding && <TabletForm title="Register tablet" onClose={() => setAdding(false)} onSave={async (b) => {
        try { const r = await adminApi.post('/tablets', b); setAdding(false); setPairing({ tablet: r.data.tablet, ...r.data.pairing_code }); reload(true); return null } catch (e) { return errorMessage(e) }
      }} />}
      {edit && <TabletForm title={`Edit ${edit.device_code}`} initial={edit} onClose={() => setEdit(null)} onSave={async (b) => {
        try { await adminApi.put(`/tablets/${edit.id}`, b); setEdit(null); reload(true); return null } catch (e) { return errorMessage(e) }
      }} />}
      {pairing && (
        <Modal title={`Pairing code for ${pairing.tablet.device_code}`} onClose={() => setPairing(null)}>
          <p className="text-sm text-ink-muted">On the tablet, open <span className="font-mono text-navy-900">{setupUrl}</span> and enter:</p>
          <p className="my-5 rounded-xl bg-navy-900 py-5 text-center font-mono text-4xl font-bold tracking-[0.3em] text-gold-300">{pairing.code}</p>
          <p className="text-xs text-ink-muted">Shown once only. Single use; expires {fmtDate(pairing.expires_at)}.</p>
          <div className="mt-4 flex justify-end"><Button variant="primary" onClick={() => setPairing(null)}>Done</Button></div>
        </Modal>
      )}
    </>
  )
}

function TabletForm({ title, initial, onClose, onSave }: { title: string; initial?: Tablet; onClose: () => void; onSave: (b: object) => Promise<string | null> }) {
  const [code, setCode] = useState(initial?.device_code ?? '')
  const [name, setName] = useState(initial?.device_name ?? '')
  const [err, setErr] = useState<string | null>(null)
  return (
    <Modal title={title} onClose={onClose}>
      <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); setErr(await onSave({ device_code: code.trim(), device_name: name.trim() })) }}>
        <Field label="Tablet code" hint="Letters, numbers, - and _ (e.g. TAB-01)"><input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} className={`${inputCls} font-mono`} required pattern="[A-Za-z0-9_\-]+" maxLength={40} /></Field>
        <Field label="Tablet name"><input value={name} onChange={(e) => setName(e.target.value)} className={inputCls} required maxLength={120} placeholder="Tablet 01 – Main hall" /></Field>
        {err && <ErrorBox message={err} />}
        <div className="flex justify-end gap-2"><Button type="button" onClick={onClose}>Cancel</Button><Button variant="primary" type="submit">Save</Button></div>
      </form>
    </Modal>
  )
}
