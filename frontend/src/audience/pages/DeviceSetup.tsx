import { CheckCircle2, KeyRound, Loader2, Tablet } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { errorMessage, publicApi } from '../../lib/api'
import { clearDevice, getDeviceInfo, setDevice } from '../../lib/device'
import { Logo } from '../components/Brand'
import { PrimaryButton, SecondaryButton } from '../components/Controls'

/**
 * Organiser-only screen (English) for provisioning a tablet. The organiser creates the tablet in
 * Admin → Tablet Management, which shows a one-time pairing code; entering it here stores a secret
 * device token on this tablet. Participants never use this screen.
 */
export default function DeviceSetup() {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState(getDeviceInfo())

  const pair = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true); setError(null)
    try {
      const { data } = await publicApi.post('/device/pair', { pairing_code: code })
      setDevice(data.device_token, { device_code: data.device_code, device_name: data.device_name })
      setInfo({ device_code: data.device_code, device_name: data.device_name })
      setCode('')
    } catch (err) {
      setError(errorMessage(err, 'Pairing failed.'))
    } finally { setBusy(false) }
  }

  return (
    <div className="horizon-bg grid min-h-dvh place-items-center p-6">
      <div className="card w-full max-w-lg p-8">
        <Logo className="h-12" />
        <h1 className="mt-6 flex items-center gap-2 text-2xl font-bold text-navy-900"><Tablet className="h-7 w-7 text-brand-blue" /> Tablet setup</h1>
        <p className="mt-2 text-ink-muted">For event organisers. Create the tablet in <b>Admin → Tablet Management</b>, then enter the pairing code shown there. Codes work once and expire after 24 hours.</p>

        {info && (
          <div className="mt-6 flex items-start gap-3 rounded-xl bg-brand-teal/10 p-4 text-navy-900 ring-1 ring-brand-teal/30">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-brand-teal" />
            <div>This tablet is paired as <b>{info.device_code}</b> – {info.device_name}.</div>
          </div>
        )}

        <form onSubmit={pair} className="mt-6">
          <label htmlFor="code" className="mb-2 block font-semibold text-navy-900">{info ? 'Re-pair with a new code' : 'Pairing code'}</label>
          <div className="relative">
            <KeyRound className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-navy-900/40" />
            <input id="code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="ABCD-2345" autoComplete="off" autoCapitalize="characters"
              className="min-h-14 w-full rounded-xl border-2 border-navy-900/15 pl-12 pr-4 font-mono text-xl tracking-widest focus:border-brand-blue focus:outline-none" />
          </div>
          {error && <p role="alert" className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-red-700">{error}</p>}
          <PrimaryButton type="submit" disabled={busy || code.replace(/[^A-Z0-9]/g, '').length < 8} className="mt-4 w-full">
            {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : null} Pair this tablet
          </PrimaryButton>
        </form>

        <div className="mt-6 flex flex-wrap gap-3">
          <Link to="/" className="inline-flex min-h-12 items-center rounded-xl bg-navy-900 px-5 font-semibold text-white">Open participant welcome screen</Link>
          {info && <SecondaryButton className="!min-h-12 !text-base" onClick={() => { clearDevice(); setInfo(null) }}>Forget pairing</SecondaryButton>}
        </div>
      </div>
    </div>
  )
}
