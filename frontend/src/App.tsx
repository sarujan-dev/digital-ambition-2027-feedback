import { lazy, Suspense } from 'react'
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom'
import AudienceLayout from './audience/AudienceLayout'
import Welcome from './audience/pages/Welcome'
import Register from './audience/pages/Register'
import Questionnaire from './audience/pages/Questionnaire'
import Review from './audience/pages/Review'
import Success from './audience/pages/Success'
import DeviceSetup from './audience/pages/DeviceSetup'
import QrEntry from './audience/pages/QrEntry'
import RouteError from './RouteError'

// The admin portal is a separate bundle: tablets never download admin code.
const AdminApp = lazy(() => import('./admin/AdminApp'))

const router = createBrowserRouter([
  {
    element: <AudienceLayout />,
    errorElement: <RouteError />,
    children: [
      { path: '/', element: <Welcome /> },
      { path: '/feedback', element: <Register /> },
      { path: '/feedback/questionnaire', element: <Questionnaire /> },
      { path: '/feedback/review', element: <Review /> },
      { path: '/feedback/success', element: <Success /> },
    ],
  },
  { path: '/q/:token', element: <QrEntry />, errorElement: <RouteError /> },
  { path: '/device-setup', element: <DeviceSetup />, errorElement: <RouteError /> },
  { path: '/admin/*', element: <Suspense fallback={<div className="grid min-h-dvh place-items-center text-ink-muted">Loading…</div>}><AdminApp /></Suspense>, errorElement: <RouteError /> },
  { path: '*', element: <Navigate to="/" replace /> },
])

export default function App() {
  return <RouterProvider router={router} />
}
