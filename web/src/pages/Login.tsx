import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth'
import { Logo, Notice, OmrSheet } from '../components/ui'

export default function Login() {
  const { signIn } = useAuth()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try { await signIn(username, password) } catch (err) { setError((err as Error).message); setBusy(false) }
  }

  return (
    <div className="grid min-h-screen bg-white md:grid-cols-2">
      <section className="hidden flex-col justify-center gap-8 border-r border-omr-line bg-omr-tint p-12 md:flex">
        <div className="self-center rounded-md border border-omr-line bg-white p-8"><OmrSheet code="AOOBCAOOCB" /></div>
        <p className="mx-auto max-w-[38ch] text-lg">
          Every centre gets the same exam in its own mix of question versions. A photo of a leaked page is enough to
          find the centre it came from.
        </p>
      </section>
      <section className="flex flex-col justify-center px-6 py-12">
        <form onSubmit={submit} className="mx-auto w-full max-w-[360px] space-y-5">
          <Link to="/" className="inline-block" aria-label="TraceMark home"><Logo /></Link>
          <h1>Sign in</h1>
          {error && <Notice>{error}</Notice>}
          <label className="block"><span className="label">Username</span>
            <input className="field" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoCapitalize="none" autoFocus required />
          </label>
          <label className="block"><span className="label">Password</span>
            <input className="field" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
          </label>
          <button className="btn-main w-full" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
          <p className="text-sm text-muted">Accounts are given out by the exam authority.</p>
        </form>
      </section>
    </div>
  )
}
