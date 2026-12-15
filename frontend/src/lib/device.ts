// The device token is issued to this tablet when an organiser pairs it (see /device-setup).
// It identifies the tablet on every submission; participants never see or enter it.
const KEY = 'da27.deviceToken'
const INFO = 'da27.deviceInfo'

export function getDeviceToken(): string | null {
  try { return localStorage.getItem(KEY) } catch { return null }
}

export function setDevice(token: string, info: { device_code: string; device_name: string }) {
  localStorage.setItem(KEY, token)
  localStorage.setItem(INFO, JSON.stringify(info))
}

export function clearDevice() {
  localStorage.removeItem(KEY)
  localStorage.removeItem(INFO)
}

export function getDeviceInfo(): { device_code: string; device_name: string } | null {
  try { return JSON.parse(localStorage.getItem(INFO) ?? 'null') } catch { return null }
}

// QR feedback: a participant's own phone that scanned the event QR code. The token comes from the
// QR link (/q/<token>) and is kept so a reload does not lose access. Tablets never use it: if a
// device token exists, the browser is a tablet.
const QR_KEY = 'da27.qrToken'

export function getQrToken(): string | null {
  try { return localStorage.getItem(QR_KEY) } catch { return null }
}

export function setQrToken(token: string) {
  try { localStorage.setItem(QR_KEY, token) } catch { /* private mode: the token still works for this page */ }
}

/** True on a participant's phone (QR link), false on a paired event tablet. */
export function isQrMode(): boolean {
  return !getDeviceToken() && !!getQrToken()
}
