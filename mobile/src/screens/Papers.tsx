import { usePreventScreenCapture } from 'expo-screen-capture'
import { useState } from 'react'
import { Alert, Share, View } from 'react-native'
import { createPapers, listPapers, ROLE_NAME, type CreatedCentre } from '../api'
import { Button, Card, Notice, OmrSheet, Screen, T, useLoad } from '../ui'

export default function Papers() {
  usePreventScreenCapture() // keys and fingerprints are shown here
  const { data, error, reload } = useLoad(listPapers)
  const [fresh, setFresh] = useState<CreatedCentre[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState('')

  async function create() {
    setBusy(true)
    setFailed('')
    try { setFresh((await createPapers()).centres); await reload() } catch (e) { setFailed((e as Error).message) }
    setBusy(false)
  }
  const confirm = () => Alert.alert('Create new papers?', 'The current papers and their keys stop working, and photos of them can no longer be traced.', [
    { text: 'Cancel', style: 'cancel' }, { text: 'Create new papers', style: 'destructive', onPress: create },
  ])
  const exists = !!data?.centres.length
  const rows = fresh ?? data?.centres ?? []

  return (
    <Screen title="Papers" intro="One encrypted paper per centre. Filled bubbles show the question versions each centre was given." refresh={reload}>
      {(failed || error) !== '' && <Notice>{failed || error}</Notice>}
      {fresh && <Notice kind="warn">The keys are shown only now. Send each holder their own key before you leave this screen.</Notice>}
      {data && !exists && <T kind="muted">No papers yet. Creating them gives you 3 keys for each of the 5 centres.</T>}
      {data && <Button label={exists ? 'Create new papers' : 'Create 5 papers'} line={exists} busy={busy} onPress={exists ? confirm : create} />}
      {rows.map((r) => (
        <Card key={r.id}>
          <T kind="h2">{r.city} <T kind="mono" style={{ fontSize: 14 }}>{r.id}</T></T>
          <OmrSheet code={r.code!} />
          {fresh?.find((f) => f.id === r.id)?.keys.map((k) => (
            <View key={k.role} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <View style={{ flex: 1 }}><T kind="small">{ROLE_NAME[k.role]}</T><T kind="mono">{k.key}</T></View>
              <Button small line label="Send" onPress={() => Share.share({ message: `TraceMark ${ROLE_NAME[k.role].toLowerCase()} key for ${r.id} ${r.city}: ${k.key}` })} />
            </View>
          ))}
        </Card>
      ))}
    </Screen>
  )
}
