import * as ImagePicker from 'expo-image-picker'
import { useState } from 'react'
import { Image, Share, View } from 'react-native'
import { traceImage, type TraceResult } from '../api'
import { C } from '../theme'
import { Bubble, Button, Card, Notice, Screen, T } from '../ui'

function summary(r: TraceResult) {
  return [`TraceMark case ${r.case_id}`, `Source: ${r.top!.city} (${r.top!.centre}), ${r.top!.confidence.toLowerCase()} confidence`,
    ...r.questions.map((q) => `Q${q.number}: ${q.label}, given to ${q.centres.join(', ')}`),
    'Investigative lead: an expert should confirm before any action.'].join('\n')
}

export function Result({ result }: { result: TraceResult }) {
  if (result.status !== 'traced' || !result.top) {
    return (
      <Card>
        <T kind="h2">{result.status === 'retake' ? 'Retake the photo' : 'No centre named'}</T>
        <T kind="muted">{result.status === 'retake' ? result.message
          : `${result.questions_read} question${result.questions_read === 1 ? '' : 's'} could be read, which is not enough to name a centre safely. Photograph the whole page, flat and in good light.`}</T>
      </Card>
    )
  }
  const cols = result.ranking.map((r) => r.centre).sort()
  const top = result.top.centre
  const cell = (c: string) => ({ width: 38, alignItems: 'center' as const, paddingVertical: 7, backgroundColor: c === top ? C.omrTint : undefined })
  return (
    <Card>
      <View>
        <T kind="muted">This page came from</T>
        <T kind="title" style={{ fontSize: 34, lineHeight: 42 }}>{result.top.city}</T>
        <T kind="muted">{top}, {result.top.confidence.toLowerCase()} confidence, {result.questions_read} of {result.page_total} questions read</T>
      </View>
      <View>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <T kind="small" style={{ flex: 1 }}>Version seen</T>
          {cols.map((c) => <View key={c} style={cell(c)}><T kind="mono" allowFontScaling={false} style={{ fontSize: 11, color: c === top ? C.omr : C.muted }}>{c}</T></View>)}
        </View>
        {result.questions.map((q) => (
          <View key={q.number} accessible accessibilityLabel={`Question ${q.number}, ${q.label}, matches ${q.centres.join(', ')}`} style={{ flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, borderColor: C.line }}>
            <T kind="small" style={{ flex: 1, color: C.pen, paddingRight: 6 }}>Q{q.number}  {q.label}</T>
            {cols.map((c) => <View key={c} style={cell(c)}><Bubble on={q.centres.includes(c)} color={c === top ? C.omr : C.pen} /></View>)}
          </View>
        ))}
      </View>
      <T kind="small">This is an investigative lead. An expert should confirm the matches before any action.</T>
      <Button line label="Share evidence" onPress={() => Share.share({ message: summary(result) })} />
    </Card>
  )
}

export default function Trace() {
  const [photo, setPhoto] = useState<{ uri: string; type: string } | null>(null)
  const [result, setResult] = useState<TraceResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function pick(camera: boolean) {
    setError('')
    try {
      if (camera && !(await ImagePicker.requestCameraPermissionsAsync()).granted) {
        setError('Camera access is off. Allow it in Android settings, or choose a photo instead.')
        return
      }
      const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.85 }
      const r = camera ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options)
      if (r.canceled) return
      setPhoto({ uri: r.assets[0].uri, type: r.assets[0].mimeType ?? 'image/jpeg' })
      setResult(null)
    } catch (e) { setError((e as Error).message) }
  }
  async function run() {
    setBusy(true)
    setError('')
    try { setResult(await traceImage(photo!.uri, photo!.type)) } catch (e) { setError((e as Error).message) }
    setBusy(false)
  }

  return (
    <Screen title="Trace a leak" intro="Photograph the leaked page. Keep it flat and fill the frame.">
      {error !== '' && <Notice>{error}</Notice>}
      {result && <Result result={result} />}
      {photo && !result && (
        <>
          <Image source={{ uri: photo.uri }} accessibilityLabel="Page to trace" resizeMode="contain" style={{ height: 380, borderRadius: 6, backgroundColor: C.line }} />
          <Button label={busy ? 'Reading the page' : 'Trace this page'} busy={busy} onPress={run} />
        </>
      )}
      <View style={{ gap: 12 }}>
        <Button label="Take a photo" line={!!photo && !result} disabled={busy} onPress={() => pick(true)} />
        <Button label="Choose a photo" line disabled={busy} onPress={() => pick(false)} />
      </View>
    </Screen>
  )
}
