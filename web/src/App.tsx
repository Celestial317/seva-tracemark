import type { ReactNode } from 'react'
import { Link, Navigate, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { ROLE_NAME, type Role } from './api'
import { useAuth } from './auth'
import { Logo } from './components/ui'
import Account from './pages/Account'
import Activity from './pages/Activity'
import Login from './pages/Login'
import Papers from './pages/Papers'
import Release from './pages/Release'
import Start from './pages/Start'
import Trace from './pages/Trace'
import Users from './pages/Users'

// The server enforces the same rules; this only decides what to show.
const PAGES: { path: string; label: string; roles: Role[]; page: ReactNode }[] = [
  { path: '/papers', label: 'Papers', roles: ['authority'], page: <Papers /> },
  { path: '/release', label: 'Release', roles: ['authority', 'superintendent', 'observer'], page: <Release /> },
  { path: '/trace', label: 'Trace', roles: ['investigator', 'authority'], page: <Trace /> },
  { path: '/people', label: 'People', roles: ['authority'], page: <Users /> },
  { path: '/activity', label: 'Activity', roles: ['authority'], page: <Activity /> },
]

export default function App() {
  const { user, loading, signOut } = useAuth()
  const { pathname } = useLocation()
  if (loading) return null
  if (pathname === '/') return <Start />
  if (!user) return <Login />
  const pages = PAGES.filter((p) => p.roles.includes(user.role))
  return (
    <div className="min-h-screen">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-x-8 px-4 sm:px-6">
          <Link to="/" className="py-3" aria-label="TraceMark home"><Logo /></Link>
          <nav className="order-last -mx-1 flex w-full overflow-x-auto md:order-none md:w-auto" aria-label="Main">
            {pages.map((p) => (
              <NavLink
                key={p.path} to={p.path}
                className={({ isActive }) => `border-b-[3px] px-3 py-3.5 font-medium ${isActive ? 'border-omr text-pen' : 'border-transparent text-muted hover:text-pen'}`}
              >
                {p.label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-4 text-sm">
            <NavLink to="/account" className="text-right leading-tight hover:underline">
              <span className="block font-medium">{user.name}</span>
              <span className="text-muted">{ROLE_NAME[user.role]}{user.centre_id && `, ${user.centre_id}`}</span>
            </NavLink>
            <button className="btn-line btn-sm" onClick={signOut}>Sign out</button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[1200px] px-4 py-8 sm:px-6">
        <Routes>
          {pages.map((p) => <Route key={p.path} path={p.path} element={p.page} />)}
          <Route path="/account" element={<Account />} />
          <Route path="*" element={<Navigate to={pages[0].path} replace />} />
        </Routes>
      </main>
    </div>
  )
}
