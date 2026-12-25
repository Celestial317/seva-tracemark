import * as Print from 'expo-print'
import { usePreventScreenCapture } from 'expo-screen-capture'
import { useState } from 'react'
import { View } from 'react-native'
import { listPapers, openPaper, ROLE_NAME, submitKey, type Centre, type User } from '../api'
import { Bubble, Button, Card, Field, Notice, Screen, T, useLoad } from '../ui'

const tidy = (t: string) => {
  const raw = t.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8)
  return raw.length > 4 ? `${raw.slice(0, 4)}-${raw.slice(4)}` : raw
}
const left = (sec: number) => (sec >= 60 ? `${Math.ceil(sec / 60)} min` : `${sec} s`)

function CentreCard({ centre, user, reload }: { centre: Centre; user: User; reload: () => Promise<void> }) {
  const [key, setKey] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const mine = centre.slots.find((s) => s.role === user.role)!

  async function act(job: () => Promise<void>) {
    setBusy(true)
    setError('')
    try { await job() } catch (e) { setError((e as Error).message) }
    await reload()
    setBusy(false)
  }
  const print = () => act(async () => {
    const uri = await openPaper(centre.id)
    // Closing the print window without printing is not an error
    await Print.printAsync({ uri }).catch((e) => { if (!/did not complete|cancel/i.test(String(e))) throw e })
  })

  return (
    <Card>
      <T kind="h2">{centre.city} <T kind="mono" style={{ fontSize: 14 }}>{centre.id}</T></T>
      {centre.slots.map((s) => (
        <View key={s.role} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Bubble on={s.submitted} />
          <View style={{ flex: 1 }}>
            <T>{ROLE_NAME[s.role]}</T>
            <T kind="small">{s.submitted ? `${s.by}, valid for ${left(s.expires_in!)}` : 'Waiting for key'}</T>
          </View>
        </View>
      ))}
      {centre.locked_for > 0 ? <Notice>Too many wrong key sets. Try again in {centre.locked_for} seconds.</Notice> : error !== '' && <Notice>{error}</Notice>}
      {!mine.submitted && (
        <>
          <Field label={`Your ${ROLE_NAME[user.role].toLowerCase()} key`} mono value={key} onChangeText={(t) => setKey(tidy(t))} placeholder="XXXX-XXXX" autoCapitalize="characters" />
          <Button label="Submit key" busy={busy} disabled={key.length !== 9 || centre.locked_for > 0} onPress={() => act(async () => { await submitKey(centre.id, key); setKey('') })} />
        </>
      )}
      {mine.submitted && user.role === 'superintendent' && (
        <Button label={centre.ready ? 'Open paper to print' : 'Waiting for the other keys'} busy={busy} disabled={!centre.ready} onPress={print} />
      )}
      {mine.submitted && user.role !== 'superintendent' && (
        <T kind="muted">{centre.ready ? 'All three keys are in. The superintendent can open the paper.' : 'Your key is in. Waiting for the others.'}</T>
      )}
    </Card>
  )
}

export default function Release({ user }: { user: User }) {
  usePreventScreenCapture()
  const { data, error, reload } = useLoad(listPapers, 3000)
  return (
    <Screen title="Release a paper" intro="Three officials each submit their own key, within 10 minutes of each other. Only the superintendent can then open the paper." refresh={reload}>
      {error !== '' && <Notice>{error}</Notice>}
      {data?.centres.length === 0 && <T kind="muted">The exam authority has not created the papers yet.</T>}
      {data?.centres.map((c) => <CentreCard key={c.id} centre={c} user={user} reload={reload} />)}
    </Screen>
  )
}
