import { useState } from 'react'
import { changePassword, ROLE_NAME, type User } from '../api'
import { Button, Card, Field, Notice, Screen, T } from '../ui'

export default function Account({ user, signOut }: { user: User; signOut: () => void }) {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [error, setError] = useState('')
  async function change() {
    setError('')
    try { await changePassword(current, next); signOut() } catch (e) { setError((e as Error).message) }
  }
  return (
    <Screen title={user.name} intro={`${ROLE_NAME[user.role]}${user.centre_id ? ` at ${user.centre_id}` : ''}, signed in as ${user.username}`}>
      <Button line label="Sign out" onPress={signOut} />
      <Card>
        <T kind="h2">Change password</T>
        <T kind="muted">You will be signed out on every device.</T>
        {error !== '' && <Notice>{error}</Notice>}
        <Field label="Current password" value={current} onChangeText={setCurrent} secureTextEntry />
        <Field label="New password (at least 8 characters)" value={next} onChangeText={setNext} secureTextEntry />
        <Button label="Change password" disabled={!current || next.length < 8} onPress={change} />
      </Card>
    </Screen>
  )
}
