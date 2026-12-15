import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { adminApi, setUnauthorizedHandler } from '../../lib/api'

export type AdminUser = { id: number; name: string; email: string; last_login_at: string | null }
type Auth = { user: AdminUser | null; loading: boolean; login: (email: string, password: string) => Promise<void>; logout: () => Promise<void>; expired: boolean }
const Ctx = createContext<Auth | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AdminUser | null>(null)
  const [loading, setLoading] = useState(true)
  const [expired, setExpired] = useState(false)

  useEffect(() => {
    setUnauthorizedHandler(() => { setUser(null); setExpired(true) })
    adminApi.get('/csrf')
      .then(() => adminApi.get<{ admin: AdminUser }>('/me'))
      .then((r) => setUser(r.data.admin))
      .catch(() => setUser(null))
      .finally(() => setLoading(false))
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    await adminApi.get('/csrf')
    const r = await adminApi.post<{ admin: AdminUser }>('/login', { email, password })
    setExpired(false)
    setUser(r.data.admin)
  }, [])

  const logout = useCallback(async () => {
    try { await adminApi.post('/logout') } finally { setUser(null) }
  }, [])

  return <Ctx.Provider value={{ user, loading, login, logout, expired }}>{children}</Ctx.Provider>
}

export function useAuth() {
  const v = useContext(Ctx)
  if (!v) throw new Error('useAuth outside provider')
  return v
}
