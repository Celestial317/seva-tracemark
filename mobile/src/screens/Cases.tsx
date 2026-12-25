import { useEffect, useState } from 'react'
import { BackHandler, Pressable } from 'react-native'
import { getCase, listCases, when, type TraceResult } from '../api'
import { Button, Card, Notice, Screen, T, useLoad } from '../ui'
import { Result } from './Trace'

export default function Cases() {
  const { data, error, reload } = useLoad(listCases)
  const [open, setOpen] = useState<TraceResult | null>(null)
  const [failed, setFailed] = useState('')

  useEffect(() => {
    if (!open) return
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { setOpen(null); return true })
    return () => sub.remove()
  }, [open])
  async function show(id: number) {
    setFailed('')
    try { setOpen((await getCase(id)).result) } catch (e) { setFailed((e as Error).message) }
  }

  if (open) {
    return <Screen title={`Case ${open.case_id}`}><Result result={open} /><Button line label="Back to all cases" onPress={() => setOpen(null)} /></Screen>
  }
  return (
    <Screen title="Cases" refresh={reload}>
      {(failed || error) !== '' && <Notice>{failed || error}</Notice>}
      {data?.cases.length === 0 && <T kind="muted">Traced photos will be listed here.</T>}
      {data?.cases.map((c) => (
        <Pressable key={c.id} accessibilityRole="button" onPress={() => show(c.id)} style={({ pressed }) => pressed && { opacity: 0.7 }}>
          <Card>
            <T kind="h2">{c.centre_id ? `${c.centre_id}, ${c.confidence?.toLowerCase()} confidence` : 'No centre named'}</T>
            <T kind="small">Case {c.id}, {c.username}, {when(c.at)}</T>
          </Card>
        </Pressable>
      ))}
    </Screen>
  )
}
