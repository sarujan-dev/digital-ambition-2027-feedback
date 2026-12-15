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
