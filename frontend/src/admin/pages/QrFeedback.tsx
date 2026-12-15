import { AlertTriangle, Check, Copy, Download, Power, Printer, QrCode, RefreshCw } from 'lucide-react'
import QRCode from 'qrcode'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import logo from '../../assets/brand/logo-horizontal.svg'
import { adminApi, errorMessage } from '../../lib/api'
import { Badge, Button, Card, ErrorBox, Loading, PageHeader } from '../components/ui'
import { useApi } from '../lib/useApi'

type QrState = { enabled: boolean; submissions_open: boolean; url: string | null; submissions: number }

/** Phones cannot open addresses that only exist on the organiser's computer. */
function unreachableReason(url: string): string | null {
  try {
    const u = new URL(url)
    if (['localhost', '127.0.0.1', '::1', '[::1]'].includes(u.hostname)) return 'This address only works on the computer running the system, so phones that scan it will not reach the form.'
    if (u.protocol !== 'https:') return 'This address is not HTTPS. Phones may warn participants or block the page, and answers would travel unencrypted.'
  } catch { return 'The configured address is not valid.' }
  return null
}

export default function QrFeedback() {
  const { data, error, loading, reload, setData } = useApi<QrState>('/qr')
  const [img, setImg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!data?.url) { setImg(null); return }
    // High error correction so a printed code still scans if slightly damaged or photographed at an angle.
    QRCode.toDataURL(data.url, { errorCorrectionLevel: 'H', margin: 2, width: 1024, color: { dark: '#00234C', light: '#FFFFFF' } })
      .then(setImg).catch(() => setImg(null))
  }, [data?.url])

  const act = async (fn: () => Promise<{ data: QrState }>) => {
    setBusy(true); setErr(null)
    try { setData((await fn()).data) } catch (e) { setErr(errorMessage(e)) } finally { setBusy(false) }
  }

  const copy = async () => {
    if (!data?.url) return
    try { await navigator.clipboard.writeText(data.url); setCopied(true); setTimeout(() => setCopied(false), 2000) } catch { /* clipboard unavailable over http */ }
  }

  const download = () => {
    if (!img) return
    const a = document.createElement('a')
    a.href = img
    a.download = 'digital-ambition-2027-feedback-qr.png'
    a.click()
  }

  if (loading) return <Loading />
  if (error || !data) return <ErrorBox message={error ?? 'Could not load.'} onRetry={() => reload()} />

  const warning = data.url ? unreachableReason(data.url) : null

  return (
    <>
      <div className="print:hidden">
        <PageHeader
          title="QR Feedback"
          subtitle="One event QR code: participants scan it and fill in the same feedback form on their own phones. Event tablets are not affected by anything on this page."
        />

        {err && <div className="mb-4"><ErrorBox message={err} /></div>}

        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <Card title="Status">
            <div className="flex flex-wrap items-center gap-3">
              {data.enabled ? <Badge tone="green">QR feedback is ON</Badge> : <Badge tone="slate">QR feedback is OFF</Badge>}
              {!data.submissions_open && <Badge tone="red">All feedback collection is closed in Settings</Badge>}
            </div>
            <p className="mt-3 text-sm text-ink-muted">
              {data.enabled
                ? 'Anyone who scans the code below can submit feedback. Turn it off to stop QR responses immediately; tablets keep working.'
                : 'Phones that scan the code see “not available right now”. Tablets keep working as normal.'}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button variant={data.enabled ? 'secondary' : 'primary'} disabled={busy} onClick={() => act(() => adminApi.put('/qr', { enabled: !data.enabled }))}>
                <Power className="h-4 w-4" /> {data.enabled ? 'Turn off' : 'Turn on QR feedback'}
              </Button>
              {data.url && (
                <Button variant="ghost" disabled={busy} onClick={() => confirm('Create a new QR code? Every QR code printed or shared so far will stop working immediately.') && act(() => adminApi.post('/qr/regenerate'))}>
                  <RefreshCw className="h-4 w-4" /> New QR code
                </Button>
              )}
            </div>
            <div className="mt-6 rounded-xl bg-mist p-4 text-sm">
              <p className="font-semibold text-navy-900">{data.submissions} response{data.submissions === 1 ? '' : 's'} received via QR</p>
              <Link to="/admin/submissions?channel=qr" className="mt-1 inline-block font-semibold text-brand-blue hover:underline">View QR responses →</Link>
            </div>
            <div className="mt-6 space-y-2 text-sm text-ink-muted">
              <p className="font-semibold text-navy-900">Good to know</p>
              <ul className="list-disc space-y-1 pl-5">
                <li>Participants register exactly as on the tablets (name, category, age, language, consent).</li>
                <li>The same phone may submit more than once (e.g. family members sharing a phone).</li>
                <li>If a QR code leaks or is misused, click <b>New QR code</b> and replace the posters.</li>
                <li>QR responses are labelled “QR” everywhere; use the <b>Source</b> filter to compare them with tablet responses.</li>
              </ul>
            </div>
          </Card>

          <Card title="Event QR code">
            {!data.url ? (
              <div className="grid place-items-center py-14 text-center text-ink-muted">
                <QrCode className="h-12 w-12 opacity-40" aria-hidden />
                <p className="mt-3">Turn on QR feedback to create the event QR code.</p>
              </div>
            ) : (
              <>
                {warning && (
                  <div className="mb-4 flex gap-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900 ring-1 ring-amber-200">
                    <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
                    <p>{warning} Set <code className="rounded bg-white/70 px-1">APP_URL</code> to the event’s public https address (see docs/QR_FEEDBACK.md) before printing.</p>
                  </div>
                )}
                <div className={`mx-auto w-full max-w-xs rounded-2xl bg-white p-3 ring-1 ring-navy-900/10 ${data.enabled ? '' : 'opacity-40'}`}>
                  {img ? <img src={img} alt="Event feedback QR code" className="w-full" /> : <Loading />}
                </div>
                {!data.enabled && <p className="mt-2 text-center text-sm font-semibold text-ink-muted">Turned off – this code currently shows “not available”.</p>}
                <div className="mt-4 flex items-center gap-2 rounded-lg bg-mist px-3 py-2">
                  <code className="min-w-0 flex-1 truncate text-xs text-navy-900" title={data.url}>{data.url}</code>
                  <Button size="sm" variant="ghost" onClick={copy}>{copied ? <><Check className="h-3.5 w-3.5" /> Copied</> : <><Copy className="h-3.5 w-3.5" /> Copy link</>}</Button>
                </div>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <Button onClick={download} disabled={!img}><Download className="h-4 w-4" /> Download PNG</Button>
                  <Button variant="primary" onClick={() => window.print()} disabled={!img}><Printer className="h-4 w-4" /> Print poster</Button>
                </div>
              </>
            )}
          </Card>
        </div>
      </div>

      {/* Printable A4 poster (only visible when printing). */}
      {img && (
        <div className="hidden text-center text-navy-900 print:block">
          <img src={logo} alt="AI Horizon 2026" className="mx-auto h-24" />
          <p className="mt-6 text-sm font-semibold uppercase tracking-[0.3em] text-brand-blue">Digital Ambition 2027 · Public Consultation</p>
          <h1 className="mt-4 text-5xl font-extrabold">Your Voice. Our Digital Future.</h1>
          <p className="mt-6 text-2xl font-semibold">Scan to share your feedback</p>
          <p className="mt-2 text-xl">உங்கள் கருத்தைப் பகிர ஸ்கேன் செய்யவும் · ඔබේ අදහස් බෙදා ගැනීමට ස්කෑන් කරන්න</p>
          <img src={img} alt="" className="mx-auto mt-8 w-[11cm]" />
          <p className="mt-6 text-lg">English · தமிழ் · සිංහල — takes about 8–10 minutes</p>
          <p className="mt-10 text-sm italic text-ink-muted">AI Horizon 2026 · New minds. New dawn. New possibilities.</p>
        </div>
      )}
    </>
  )
}
