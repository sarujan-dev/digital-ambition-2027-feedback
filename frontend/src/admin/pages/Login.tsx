import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2, Lock, Mail } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import logo from '../../assets/brand/logo-horizontal.svg'
import { errorMessage } from '../../lib/api'
import { useAuth } from '../lib/auth'

const schema = z.object({
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(1, 'Enter your password.'),
})
type Form = z.infer<typeof schema>

export default function Login() {
  const { user, login, expired } = useAuth()
  const navigate = useNavigate()
  const loc = useLocation()
  const [error, setError] = useState<string | null>(null)
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Form>({ resolver: zodResolver(schema) })

  if (user) return <Navigate to={(loc.state as { from?: string })?.from ?? '/admin/dashboard'} replace />

  const onSubmit = async (f: Form) => {
    setError(null)
    try {
      await login(f.email, f.password)
      navigate((loc.state as { from?: string })?.from ?? '/admin/dashboard', { replace: true })
    } catch (e) {
      setError(errorMessage(e, 'Sign-in failed.'))
    }
  }

  return (
    <div className="horizon-bg grid min-h-dvh place-items-center p-6">
      <div className="w-full max-w-md">
        <div className="card animate-rise p-8">
          <img src={logo} alt="AI Horizon 2026" className="h-14 w-auto" />
          <h1 className="mt-6 text-2xl font-bold text-navy-900">Organiser sign in</h1>
          <p className="mt-1 text-sm text-ink-muted">Digital Ambition 2027 – Feedback Management System</p>
          {expired && <p className="mt-4 rounded-lg bg-gold-400/15 px-3 py-2 text-sm text-gold-700">Your session has ended. Please sign in again.</p>}
          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
            <div>
              <label htmlFor="email" className="mb-1 block text-sm font-semibold text-navy-900">Email address</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-900/40" />
                <input id="email" type="email" autoComplete="username" {...register('email')} className="h-11 w-full rounded-lg border border-navy-900/15 pl-10 pr-3 focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-brand-blue/15" />
              </div>
              {errors.email && <p className="mt-1 text-sm text-red-700">{errors.email.message}</p>}
            </div>
            <div>
              <label htmlFor="password" className="mb-1 block text-sm font-semibold text-navy-900">Password</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-navy-900/40" />
                <input id="password" type="password" autoComplete="current-password" {...register('password')} className="h-11 w-full rounded-lg border border-navy-900/15 pl-10 pr-3 focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-brand-blue/15" />
              </div>
              {errors.password && <p className="mt-1 text-sm text-red-700">{errors.password.message}</p>}
            </div>
            {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
            <button type="submit" disabled={isSubmitting} className="sun-gradient inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg font-bold text-navy-900 disabled:opacity-60">
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />} Sign in
            </button>
          </form>
          <p className="mt-6 text-xs text-ink-muted">Authorised organisers only. Accounts are created by an administrator; there is no public registration.</p>
        </div>
        <p className="mt-4 text-center text-sm italic text-white/60">New minds. New dawn. New possibilities.</p>
      </div>
    </div>
  )
}
