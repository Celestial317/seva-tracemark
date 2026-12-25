import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { hasToken, login, logout, me, setToken, whenSignedOut, type User } from './api'

type Auth = {
  user: User | null
  loading: boolean
  signIn: (username: string, password: string) => Promise<void>
  signOut: () => void
}
const Ctx = createContext<Auth>(null!)
export const useAuth = () => useContext(Ctx)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(hasToken)

  useEffect(() => {
    whenSignedOut(() => setUser(null))
    if (hasToken()) me().then(setUser).catch(() => {}).finally(() => setLoading(false))
  }, [])

  async function signIn(username: string, password: string) {
    const r = await login(username, password)
    setToken(r.token)
    setUser(r.user)
  }
  function signOut() {
    logout().catch(() => {}).finally(() => { setToken(null); setUser(null) })
  }
  return <Ctx.Provider value={{ user, loading, signIn, signOut }}>{children}</Ctx.Provider>
}
