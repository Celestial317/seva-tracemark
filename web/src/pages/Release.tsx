import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { listPapers, openPaper, ROLE_NAME, submitKey, type Centre } from '../api'
import { useAuth } from '../auth'
import { Bubble, Notice } from '../components/ui'

const tidy = (s: string) => {
  const raw = s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8)
  return raw.length > 4 ? `${raw.slice(0, 4)}-${raw.slice(4)}` : raw
}
const mins = (s: number) => (s >= 60 ? `${Math.ceil(s / 60)} min` : `${s} s`)

function CentreCard({ centre, refresh }: { centre: Centre; refresh: () => Promise<void> }) {
  const user = useAuth().user!
  const [key, setKey] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [url, setUrl] = useState('')
  const mine = centre.slots.find((s) => s.role === user.role)!
  useEffect(() => () => { if (url) URL.revokeObjectURL(url) }, [url])

  async function send(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError('')
    try { await submitKey(centre.id, key); setKey('') } catch (err) { setError((err as Error).message) }
    await refresh()
    setBusy(false)
  }
  async function open() {
    const tab = window.open('', '_blank') // opened on the click so the browser allows it
    setBusy(true)
    setError('')
    try {
      const u = URL.createObjectURL(await openPaper(centre.id))
      setUrl(u)
      if (tab) tab.location.href = u
    } catch (err) {
      tab?.close()
      setError((err as Error).message)
    }
    await refresh()
    setBusy(false)
  }

  return (
    <section className="sheet min-w-0 p-5">
      <h2>{centre.city} <span className="font-mono text-sm font-medium text-muted">{centre.id}</span></h2>
      <ul className="mt-4 space-y-2.5">
        {centre.slots.map((s) => (
          <li key={s.role} className="flex items-center gap-3">
            <Bubble on={s.submitted} />
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block font-medium">{ROLE_NAME[s.role]}</span>
              <span className="text-sm text-muted">{s.submitted ? `${s.by}, valid for ${mins(s.expires_in!)}` : 'Waiting for key'}</span>
            </span>
          </li>
        ))}
      </ul>
      <div className="mt-5 space-y-3">
        {centre.locked_for > 0 && <Notice>Too many wrong key sets. Try again in {centre.locked_for} seconds.</Notice>}
        {error && centre.locked_for === 0 && <Notice>{error}</Notice>}
        {!mine.submitted && (
          <form onSubmit={send}>
            <label className="label" htmlFor={`key-${centre.id}`}>Your {ROLE_NAME[user.role].toLowerCase()} key</label>
            <div className="flex gap-2">
              <input
                id={`key-${centre.id}`} className="field min-w-0 font-mono text-lg tracking-wider" value={key}
                onChange={(e) => setKey(tidy(e.target.value))} placeholder="XXXX-XXXX" autoComplete="off" spellCheck={false}
              />
              <button className="btn-main" disabled={busy || key.length !== 9 || centre.locked_for > 0}>Submit key</button>
            </div>
          </form>
        )}
        {user.role === 'superintendent' && mine.submitted && (
          <button className="btn-main w-full" onClick={open} disabled={busy || !centre.ready}>
            {busy ? 'Opening…' : centre.ready ? 'Open paper to print' : 'Waiting for the other keys'}
          </button>
        )}
        {url && <Notice kind="ok">The paper is open. If no tab appeared, <a className="font-semibold underline" href={url} target="_blank" rel="noreferrer">open the PDF here</a>.</Notice>}
        {user.role !== 'superintendent' && mine.submitted && (
          <p className="text-sm text-muted">{centre.ready ? 'All three keys are in. The superintendent can open the paper.' : 'Your key is in. Waiting for the others.'}</p>
        )}
      </div>
    </section>
  )
}

export default function Release() {
  const [centres, setCentres] = useState<Centre[] | null>(null)
  const [error, setError] = useState('')
  const seq = useRef(0)
  const refresh = useCallback(async () => {
    const n = ++seq.current
    try {
      const r = await listPapers()
      if (n === seq.current) { setCentres(r.centres); setError('') }
    } catch (e) { setError((e as Error).message) }
  }, [])
  useEffect(() => {
    refresh()
    const t = setInterval(refresh, 3000)
    return () => clearInterval(t)
  }, [refresh])

  return (
    <div className="space-y-6">
      <div>
        <h1>Release a paper</h1>
        <p className="mt-1 max-w-[62ch] text-muted">Three officials each submit their own key from their own account, within 10 minutes of each other. Only the superintendent can then open the paper.</p>
      </div>
      {error && <Notice>{error}</Notice>}
      {centres?.length === 0 && <div className="sheet px-6 py-14 text-center text-muted">The exam authority has not created the papers yet.</div>}
      <div className={`grid gap-4 ${centres && centres.length > 1 ? 'md:grid-cols-2' : 'max-w-[560px]'}`}>
        {centres?.map((c) => <CentreCard key={c.id} centre={c} refresh={refresh} />)}
      </div>
    </div>
  )
}
