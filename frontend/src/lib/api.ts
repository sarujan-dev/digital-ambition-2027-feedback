import axios, { AxiosError } from 'axios'
import { getDeviceToken, getQrToken } from './device'

/** Audience API: stateless, no cookies. Tablets send their device token; QR phones send the event QR token. */
export const publicApi = axios.create({ baseURL: '/api/public', timeout: 20000, withCredentials: false })
publicApi.interceptors.request.use((config) => {
  const token = getDeviceToken()
  if (token) config.headers.set('X-Device-Token', token)
  else {
    const qr = getQrToken()
    if (qr) config.headers.set('X-QR-Token', qr)
  }
  config.headers.set('Accept', 'application/json')
  return config
})

/** Admin API: session cookie + CSRF (axios sends the XSRF-TOKEN cookie back as X-XSRF-TOKEN). */
export const adminApi = axios.create({
  baseURL: '/api/admin',
  timeout: 60000,
  withCredentials: true,
  withXSRFToken: true,
  xsrfCookieName: 'XSRF-TOKEN',
  xsrfHeaderName: 'X-XSRF-TOKEN',
  headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
})

let onUnauthorized: (() => void) | null = null
export function setUnauthorizedHandler(fn: () => void) { onUnauthorized = fn }

adminApi.interceptors.response.use(undefined, async (error: AxiosError) => {
  const cfg = error.config as (typeof error.config & { _csrfRetried?: boolean }) | undefined
  // Session/CSRF token expired: refresh the token once and retry.
  if (error.response?.status === 419 && cfg && !cfg._csrfRetried) {
    cfg._csrfRetried = true
    await adminApi.get('/csrf')
    return adminApi.request(cfg)
  }
  if (error.response?.status === 401 && onUnauthorized && !cfg?.url?.endsWith('/me')) onUnauthorized()
  return Promise.reject(error)
})

export function isNetworkError(e: unknown): boolean {
  return axios.isAxiosError(e) && (!e.response || e.code === 'ECONNABORTED' || e.code === 'ERR_NETWORK')
}

export function errorMessage(e: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (axios.isAxiosError(e)) {
    const data = e.response?.data as { message?: string; errors?: Record<string, string[]> } | undefined
    if (data?.errors) return Object.values(data.errors).flat()[0] ?? data.message ?? fallback
    if (data?.message) return data.message
    if (!e.response) return 'Cannot reach the server. Check the network connection.'
  }
  return fallback
}

/** Downloads a file from an admin endpoint (keeps the session cookie; works for PDF/XLSX/CSV). */
export async function downloadAdminFile(path: string, params?: Record<string, unknown>) {
  const res = await adminApi.get(path, { params, responseType: 'blob', timeout: 180000 })
  const disposition = String(res.headers['content-disposition'] ?? '')
  const match = /filename="?([^";]+)"?/.exec(disposition)
  const url = URL.createObjectURL(res.data as Blob)
  const a = document.createElement('a')
  a.href = url
  a.download = match?.[1] ?? path.split('/').pop() ?? 'download'
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}
