import { BarChart3, Building2, ClipboardList, FileSpreadsheet, LayoutDashboard, ListChecks, LogOut, Menu, MessageSquareText, QrCode, Search, Settings, Tablet, UserRound, Users, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import logo from '../../assets/brand/logo-horizontal.svg'
import { useAuth } from '../lib/auth'
import { useLastChange, usePulse } from '../lib/pulse'

const NAV = [
  { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/admin/submissions', label: 'All Submissions', icon: ClipboardList, end: true },
  { to: '/admin/individual', label: 'Individual Feedback', icon: Search },
  { to: '/admin/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/admin/public', label: 'Public Participants', icon: Users },
  { to: '/admin/government', label: 'Government Participants', icon: Building2 },
  { to: '/admin/age-groups', label: 'Age Group Analysis', icon: UserRound },
  { to: '/admin/written-feedback', label: 'Written Feedback', icon: MessageSquareText },
  { to: '/admin/reports', label: 'Reports & Exports', icon: FileSpreadsheet },
  { to: '/admin/questions', label: 'Question Management', icon: ListChecks },
  { to: '/admin/tablets', label: 'Tablet Management', icon: Tablet },
  { to: '/admin/qr', label: 'QR Feedback', icon: QrCode },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
]

function LiveIndicator() {
  const pulse = usePulse()
  const last = useLastChange()
  const [fresh, setFresh] = useState(false)
  useEffect(() => {
    if (!last) return
    setFresh(true)
    const id = window.setTimeout(() => setFresh(false), 4000)
    return () => window.clearTimeout(id)
  }, [last])
  return (
    <div className={`flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold transition ${fresh ? 'bg-brand-teal text-white' : 'bg-white text-navy-900 ring-1 ring-navy-900/10'}`} aria-live="polite">
      <span className="relative flex h-2.5 w-2.5">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand-teal opacity-60" />
        <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${fresh ? 'bg-white' : 'bg-brand-teal'}`} />
      </span>
      {fresh ? 'New feedback received' : 'Live'} · {pulse?.count ?? '–'} submissions
    </div>
  )
}

export default function Layout() {
  const { user, logout } = useAuth()
  const [open, setOpen] = useState(false)
  const loc = useLocation()
  useEffect(() => setOpen(false), [loc.pathname])

  const sidebar = (
    <nav className="flex h-full flex-col bg-navy-900 text-white">
      <div className="px-5 pb-4 pt-5">
        <div className="rounded-xl bg-white px-3 py-2.5"><img src={logo} alt="AI Horizon 2026" className="h-10 w-auto" /></div>
        <p className="mt-3 text-sm font-bold">Digital Ambition 2027</p>
        <p className="text-xs text-white/60">Feedback Management · Admin</p>
      </div>
      <ul className="flex-1 space-y-0.5 overflow-y-auto px-3 pb-3">
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <li key={to}>
            <NavLink to={to} end={end}
              className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${isActive ? 'bg-white/10 text-white shadow-[inset_3px_0_0_#FFB400]' : 'text-white/70 hover:bg-white/5 hover:text-white'}`}>
              <Icon className="h-[18px] w-[18px]" aria-hidden /> {label}
            </NavLink>
          </li>
        ))}
        <li>
          <button onClick={logout} className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-white/70 hover:bg-white/5 hover:text-white">
            <LogOut className="h-[18px] w-[18px]" aria-hidden /> Logout
          </button>
        </li>
      </ul>
      <div className="border-t border-white/10 px-5 py-3 text-xs text-white/60">
        Signed in as <span className="font-semibold text-white/85">{user?.name}</span>
        <p className="mt-1 italic text-gold-300/80">New minds. New dawn. New possibilities.</p>
      </div>
    </nav>
  )

  return (
    <div className="min-h-dvh bg-mist">
      <aside className="no-print fixed inset-y-0 left-0 z-40 hidden w-64 lg:block">{sidebar}</aside>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-navy-950/50" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72">{sidebar}</aside>
        </div>
      )}
      <div className="lg:pl-64">
        <header className="no-print sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-navy-900/5 bg-mist/85 px-4 py-3 backdrop-blur sm:px-8">
          <button className="rounded-lg p-2 hover:bg-white lg:hidden" onClick={() => setOpen((o) => !o)} aria-label="Menu">{open ? <X /> : <Menu />}</button>
          <p className="hidden text-sm text-ink-muted sm:block">AI Horizon 2026 · Eastern Province AI Symposium &amp; Innovation Competition</p>
          <LiveIndicator />
        </header>
        <main className="px-4 py-6 sm:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
