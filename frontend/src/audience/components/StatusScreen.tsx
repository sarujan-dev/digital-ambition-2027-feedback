import { AlertTriangle, Ban, Loader2, Lock, QrCode, Settings2, WifiOff } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { DeviceStatus } from '../AudienceLayout'
import { useI18n } from '../i18n'
import { isQrMode } from '../../lib/device'
import { Logo } from './Brand'
import { SecondaryButton } from './Controls'

/** Shown instead of the form when the tablet (or QR phone) cannot accept feedback. */
export function StatusScreen({ status, onRetry }: { status: DeviceStatus; onRetry?: () => void }) {
  const { t } = useI18n()
  const map = {
    loading: { icon: Loader2, text: t.loading, spin: true },
    not_registered: { icon: Settings2, text: t.deviceNotRegistered },
    disabled: { icon: Ban, text: t.deviceDisabled },
    closed: { icon: Lock, text: t.portalClosed },
    offline: { icon: WifiOff, text: isQrMode() ? t.offlinePhone : t.offline },
    qr_invalid: { icon: QrCode, text: t.qrInvalid },
    qr_disabled: { icon: QrCode, text: t.qrDisabled },
    ready: { icon: AlertTriangle, text: '' },
  } as const
  const m = map[status]
  const Icon = m.icon
  return (
    <div className="horizon-bg grid min-h-dvh place-items-center p-6 text-center text-white">
      <div className="max-w-xl">
        <Logo plate className="h-16" />
        <Icon className={`mx-auto mt-10 h-14 w-14 text-gold-400 ${'spin' in m ? 'animate-spin' : ''}`} aria-hidden />
        <p className="mt-5 text-2xl font-semibold leading-snug">{m.text}</p>
        {(status === 'offline' || status === 'disabled' || status === 'closed' || status === 'qr_disabled') && onRetry && (
          <SecondaryButton className="mt-8" onClick={onRetry}>{t.retry}</SecondaryButton>
        )}
        {status === 'not_registered' && (
          <Link to="/device-setup" className="mt-10 inline-block text-sm text-white/50 underline underline-offset-4 hover:text-white">Organiser: set up this tablet</Link>
        )}
      </div>
    </div>
  )
}
