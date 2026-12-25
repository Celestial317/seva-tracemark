import { useEffect, useState, type FormEvent } from 'react'
import { addUser, editUser, listUsers, ROLE_NAME, type Role, type User } from '../api'
import { useAuth } from '../auth'
import { Notice } from '../components/ui'

const BLANK = { username: '', name: '', role: 'superintendent' as Role, centre_id: 'C-01', password: '' }

export default function Users() {
  const me = useAuth().user!
  const [users, setUsers] = useState<User[]>([])
  const [centres, setCentres] = useState<{ id: string; city: string }[]>([])
  const [form, setForm] = useState(BLANK)
  const [note, setNote] = useState<{ kind: 'ok' | 'bad'; text: string } | null>(null)
  const atCentre = form.role === 'superintendent' || form.role === 'observer'

  const load = () => listUsers().then((r) => { setUsers(r.users); setCentres(r.centres) })
  const fail = (e: Error) => setNote({ kind: 'bad', text: e.message })
  useEffect(() => { load().catch(fail) }, [])

  async function act(job: Promise<unknown>, text: string) {
    try { await job; await load(); setNote({ kind: 'ok', text }); return true } catch (e) { fail(e as Error); return false }
  }
  async function add(e: FormEvent) {
    e.preventDefault()
    if (await act(addUser({ ...form, centre_id: atCentre ? form.centre_id : null }), `Account ${form.username} created.`)) setForm(BLANK)
  }
  function reset(u: User) {
    const password = prompt(`New password for ${u.username} (at least 8 characters)`)
    if (password) act(editUser(u.id, { password }), `Password for ${u.username} reset. They have been signed out.`)
  }
  const set = (patch: Partial<typeof BLANK>) => setForm((f) => ({ ...f, ...patch }))

  return (
    <div className="space-y-6">
      <h1>People</h1>
      {note && <Notice kind={note.kind}>{note.text}</Notice>}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section className="sheet overflow-x-auto">
          <table className="w-full min-w-[560px]">
            <thead><tr><th className="th">Name</th><th className="th">Role</th><th className="th">Centre</th><th className="th" /></tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className={u.active ? '' : 'text-muted'}>
                  <td className="td"><span className="block font-medium">{u.name}</span><span className="font-mono text-sm text-muted">{u.username}{!u.active && ', disabled'}</span></td>
                  <td className="td">{ROLE_NAME[u.role]}</td>
                  <td className="td font-mono">{u.centre_id}</td>
                  <td className="td">
                    {u.id !== me.id && (
                      <span className="flex justify-end gap-2">
                        <button className="btn-line btn-sm" onClick={() => reset(u)}>Reset password</button>
                        <button className="btn-line btn-sm" onClick={() => act(editUser(u.id, { active: !u.active }), `${u.username} ${u.active ? 'disabled and signed out' : 'enabled'}.`)}>{u.active ? 'Disable' : 'Enable'}</button>
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <form onSubmit={add} className="sheet space-y-4 p-5">
          <h2>Add a person</h2>
          <label className="block"><span className="label">Full name</span><input className="field" value={form.name} onChange={(e) => set({ name: e.target.value })} required maxLength={80} /></label>
          <label className="block"><span className="label">Username</span><input className="field" value={form.username} onChange={(e) => set({ username: e.target.value })} required pattern="[A-Za-z0-9._\-]{3,40}" title="3 to 40 letters, numbers, dots or dashes" autoComplete="off" autoCapitalize="none" /></label>
          <label className="block"><span className="label">Role</span>
            <select className="field" value={form.role} onChange={(e) => set({ role: e.target.value as Role })}>
              {Object.entries(ROLE_NAME).map(([r, n]) => <option key={r} value={r}>{n}</option>)}
            </select>
          </label>
          {atCentre && (
            <label className="block"><span className="label">Centre</span>
              <select className="field" value={form.centre_id} onChange={(e) => set({ centre_id: e.target.value })}>
                {centres.map((c) => <option key={c.id} value={c.id}>{c.id} {c.city}</option>)}
              </select>
            </label>
          )}
          <label className="block"><span className="label">First password</span><input className="field" type="password" value={form.password} onChange={(e) => set({ password: e.target.value })} required minLength={8} autoComplete="new-password" /></label>
          <button className="btn-main w-full">Add person</button>
        </form>
      </div>
    </div>
  )
}
