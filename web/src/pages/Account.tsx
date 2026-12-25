import { useState, type FormEvent } from 'react'
import { changePassword } from '../api'
import { useAuth } from '../auth'
import { Notice } from '../components/ui'

export default function Account() {
  const { user, signOut } = useAuth()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [error, setError] = useState('')
  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    try { await changePassword(current, next); signOut() } catch (err) { setError((err as Error).message) }
  }
  return (
    <form onSubmit={submit} className="max-w-[360px] space-y-5">
      <div><h1>Change password</h1><p className="mt-1 text-muted">You will be signed out on every device, then sign in with the new password.</p></div>
      {error && <Notice>{error}</Notice>}
      <input type="text" hidden readOnly autoComplete="username" value={user!.username} />
      <label className="block"><span className="label">Current password</span><input className="field" type="password" value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" required /></label>
      <label className="block"><span className="label">New password</span><input className="field" type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" minLength={8} required /></label>
      <button className="btn-main">Change password</button>
    </form>
  )
}
