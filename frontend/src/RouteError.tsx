import { useRouteError } from 'react-router-dom'

/**
 * Shown if a screen crashes unexpectedly. On a shared tablet the safe recovery is to wipe the
 * in-progress participant session and return to the welcome screen (nothing is ever reported
 * as submitted unless the server confirmed it).
 */
export default function RouteError() {
  const error = useRouteError()
  if (import.meta.env.DEV) console.error(error)
  const admin = window.location.pathname.startsWith('/admin')
  const restart = () => {
    if (!admin) sessionStorage.removeItem('da27.session')
    window.location.assign(admin ? '/admin/dashboard' : '/')
  }
  return (
    <div className="grid min-h-dvh place-items-center bg-mist p-6 text-center">
      <div className="max-w-md">
        <h1 className="text-2xl font-bold text-navy-900">Something went wrong</h1>
        <p className="mt-2 text-ink-muted">
          ஏதோ தவறு நடந்துவிட்டது · යම් දෝෂයක් සිදු විය
        </p>
        <p className="mt-4 text-ink">
          {admin ? 'Please reload the page. If this keeps happening, contact the technical team.' : 'Please start again. Feedback is only recorded once you see the thank-you page with a reference number.'}
        </p>
        <button type="button" onClick={restart} className="mt-6 rounded-xl bg-navy-900 px-6 py-3 font-semibold text-white">
          {admin ? 'Reload' : 'Start again · மீண்டும் தொடங்கவும் · නැවත අරඹන්න'}
        </button>
      </div>
    </div>
  )
}
