import { useState } from 'react'
import { View } from 'react-native'
import { addUser, editUser, listUsers, ROLE_NAME, type Role, type User } from '../api'
import { Button, Card, Choice, Field, Notice, Screen, T, useLoad } from '../ui'

const BLANK = { username: '', name: '', role: 'superintendent' as Role, centre_id: 'C-01', password: '' }

function Person({ u, act }: { u: User; act: (job: () => Promise<unknown>, text: string) => Promise<boolean> }) {
  const [resetting, setResetting] = useState(false)
  const [password, setPassword] = useState('')
  return (
    <Card>
      <View>
        <T kind="h2">{u.name}</T>
        <T kind="small">{u.username}, {ROLE_NAME[u.role].toLowerCase()}{u.centre_id && ` at ${u.centre_id}`}{!u.active && ', disabled'}</T>
      </View>
      {resetting && <Field label="New password (at least 8 characters)" value={password} onChangeText={setPassword} secureTextEntry />}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {resetting ? (
          <>
            <Button small label="Save password" disabled={password.length < 8} onPress={async () => { if (await act(() => editUser(u.id, { password }), `Password for ${u.username} reset. They have been signed out.`)) { setResetting(false); setPassword('') } }} />
            <Button small line label="Cancel" onPress={() => { setResetting(false); setPassword('') }} />
          </>
        ) : (
          <>
            <Button small line label="Reset password" onPress={() => setResetting(true)} />
            <Button small line label={u.active ? 'Disable' : 'Enable'} onPress={() => act(() => editUser(u.id, { active: !u.active }), `${u.username} ${u.active ? 'disabled and signed out' : 'enabled'}.`)} />
          </>
        )}
      </View>
    </Card>
  )
}

export default function People({ user }: { user: User }) {
  const { data, error, reload } = useLoad(listUsers)
  const [adding, setAdding] = useState(false)
  const [form, setForm] = useState(BLANK)
  const [note, setNote] = useState<{ kind: 'ok' | 'bad'; text: string } | null>(null)
  const set = (patch: Partial<typeof BLANK>) => setForm((f) => ({ ...f, ...patch }))
  const atCentre = form.role === 'superintendent' || form.role === 'observer'

  async function act(job: () => Promise<unknown>, text: string) {
    try { await job(); await reload(); setNote({ kind: 'ok', text }); return true } catch (e) { setNote({ kind: 'bad', text: (e as Error).message }); return false }
  }
  async function add() {
    if (await act(() => addUser({ ...form, username: form.username.trim(), centre_id: atCentre ? form.centre_id : null }), `Account ${form.username.trim()} created.`)) {
      setForm(BLANK)
      setAdding(false)
    }
  }

  return (
    <Screen title="People" refresh={reload}>
      {error !== '' && <Notice>{error}</Notice>}
      {note && <Notice kind={note.kind}>{note.text}</Notice>}
      {!adding ? <Button label="Add a person" onPress={() => setAdding(true)} /> : (
        <Card>
          <T kind="h2">Add a person</T>
          <Field label="Full name" value={form.name} onChangeText={(name) => set({ name })} autoCapitalize="words" />
          <Field label="Username" value={form.username} onChangeText={(username) => set({ username })} />
          <Choice label="Role" value={form.role} onChange={(role) => set({ role })} options={Object.entries(ROLE_NAME) as [Role, string][]} />
          {atCentre && <Choice label="Centre" value={form.centre_id} onChange={(centre_id) => set({ centre_id })} options={(data?.centres ?? []).map((c) => [c.id, c.city])} />}
          <Field label="First password (at least 8 characters)" value={form.password} onChangeText={(password) => set({ password })} secureTextEntry />
          <Button label="Add person" disabled={!form.name.trim() || form.username.trim().length < 3 || form.password.length < 8} onPress={add} />
          <Button line label="Cancel" onPress={() => setAdding(false)} />
        </Card>
      )}
      {data?.users.filter((u) => u.id !== user.id).map((u) => <Person key={u.id} u={u} act={act} />)}
    </Screen>
  )
}
