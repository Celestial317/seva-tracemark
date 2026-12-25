import { useState } from 'react'
import { View } from 'react-native'
import { login, logout, ROLE_NAME, setServer, type User } from '../api'
import { Button, Field, Notice, Screen, T } from '../ui'
import type { Variant } from '../variants'

export default function Login({ variant, savedServer, onSignedIn }: { variant: Variant; savedServer: string; onSignedIn: (u: User) => void }) {
  const [address, setAddress] = useState(savedServer)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit() {
    setBusy(true)
    setError('')
    try {
      await setServer(address)
      const user = await login(username.trim(), password)
      if (variant.roles.includes(user.role)) return onSignedIn(user)
      await logout()
      setError(`This is not the app for the ${ROLE_NAME[user.role].toLowerCase()} role. Use the ${user.role === 'investigator' ? 'TraceMark Investigator' : user.role === 'authority' ? 'TraceMark Authority' : 'TraceMark Centre'} app.`)
    } catch (e) { setError((e as Error).message) }
    setBusy(false)
  }

  return (
    <Screen title="Sign in" intro={variant.intro}>
      {error !== '' && <Notice>{error}</Notice>}
      <View style={{ gap: 16 }}>
        <Field label="Server address" value={address} onChangeText={setAddress} placeholder="192.168.1.10:8080" keyboardType="url" />
        <Field label="Username" value={username} onChangeText={setUsername} autoComplete="username" />
        <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" onSubmitEditing={submit} />
        <Button label="Sign in" onPress={submit} busy={busy} disabled={!address.trim() || !username.trim() || !password} />
      </View>
      <T kind="small">Accounts are given out by the exam authority.</T>
    </Screen>
  )
}
