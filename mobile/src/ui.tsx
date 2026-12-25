import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps, type TextProps } from 'react-native'
import { C, F } from './theme'

type Kind = 'body' | 'title' | 'h2' | 'muted' | 'small' | 'mono' | 'label'
export function T({ kind = 'body', style, ...p }: TextProps & { kind?: Kind }) {
  return <Text {...p} style={[s[kind], style]} />
}

export function Screen({ title, intro, children, refresh }: { title: string; intro?: string; children: ReactNode; refresh?: () => Promise<unknown> }) {
  const [pulling, setPulling] = useState(false)
  const pull = async () => { setPulling(true); await refresh!(); setPulling(false) }
  return (
    <ScrollView
      contentContainerStyle={s.screen} keyboardShouldPersistTaps="handled"
      refreshControl={refresh && <RefreshControl refreshing={pulling} onRefresh={pull} colors={[C.omr]} />}
    >
      <View style={{ gap: 4 }}>
        <T kind="title" accessibilityRole="header">{title}</T>
        {intro && <T kind="muted">{intro}</T>}
      </View>
      {children}
    </ScrollView>
  )
}

export const Card = ({ children }: { children: ReactNode }) => <View style={s.card}>{children}</View>

export function Button({ label, onPress, disabled, busy, line, small }: { label: string; onPress: () => void; disabled?: boolean; busy?: boolean; line?: boolean; small?: boolean }) {
  const off = disabled || busy
  return (
    <Pressable
      accessibilityRole="button" accessibilityState={{ disabled: !!off, busy: !!busy }} disabled={off} onPress={onPress}
      style={({ pressed }) => [s.btn, line ? s.btnLine : s.btnMain, small && s.btnSmall, pressed && { opacity: 0.8 }, off && { opacity: 0.45 }]}
    >
      {busy && <ActivityIndicator size="small" color={line ? C.pen : C.white} />}
      <Text style={[s.btnText, line && { color: C.pen }, small && { fontSize: 14 }]}>{label}</Text>
    </Pressable>
  )
}

export function Field({ label, mono, ...p }: TextInputProps & { label: string; mono?: boolean }) {
  const [focus, setFocus] = useState(false)
  return (
    <View style={{ gap: 6 }}>
      <T kind="label">{label}</T>
      <TextInput
        accessibilityLabel={label} autoCapitalize="none" autoCorrect={false} placeholderTextColor={C.field}
        {...p} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
        style={[s.field, mono && { fontFamily: F.mono, fontSize: 20, letterSpacing: 2 }, focus && { borderColor: C.omr, borderWidth: 2, paddingHorizontal: 11 }]}
      />
    </View>
  )
}

export function Choice<V extends string>({ label, value, options, onChange }: { label: string; value: V; options: [V, string][]; onChange: (v: V) => void }) {
  return (
    <View style={{ gap: 6 }}>
      <T kind="label">{label}</T>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {options.map(([v, name]) => (
          <Pressable key={v} accessibilityRole="radio" accessibilityState={{ checked: v === value }} onPress={() => onChange(v)} style={[s.choice, v === value && { backgroundColor: C.pen, borderColor: C.pen }]}>
            <Text style={[s.label, v === value && { color: C.white }]}>{name}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  )
}

export function Notice({ kind = 'bad', children }: { kind?: 'bad' | 'ok' | 'warn'; children: ReactNode }) {
  const [fg, bg] = { bad: [C.omrDark, C.omrTint], ok: [C.ok, C.okTint], warn: [C.warn, C.warnTint] }[kind]
  return <View accessibilityLiveRegion="polite" style={[s.notice, { borderColor: fg, backgroundColor: bg }]}><T style={{ color: fg }}>{children}</T></View>
}

export function Bubble({ on, letter, color = C.pen }: { on: boolean; letter?: string; color?: string }) {
  return (
    <View style={[s.bubble, on && { backgroundColor: color, borderColor: color }]}>
      {letter && <Text allowFontScaling={false} style={[s.bubbleText, on && { color: C.white }]}>{letter}</Text>}
    </View>
  )
}

/** A centre's fingerprint drawn as a filled-in answer sheet. */
export function OmrSheet({ code }: { code: string }) {
  const half = Math.ceil(code.length / 2)
  return (
    <View accessible accessibilityLabel={`Fingerprint ${code.split('').join(' ')}`} style={{ flexDirection: 'row', gap: 20 }}>
      {[0, half].map((start) => (
        <View key={start} style={{ gap: 4 }}>
          {[...code.slice(start, start + half)].map((v, i) => (
            <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Text allowFontScaling={false} style={s.qno}>{start + i + 1}</Text>
              {['O', 'A', 'B', 'C'].map((x) => <Bubble key={x} on={x === v} letter={x} />)}
            </View>
          ))}
        </View>
      ))}
    </View>
  )
}

/** Loads on mount, optionally polls, and keeps the last good data when a reload fails. */
export function useLoad<D>(load: () => Promise<D>, every?: number) {
  const [data, setData] = useState<D | null>(null)
  const [error, setError] = useState('')
  const reload = useCallback(async () => {
    try { setData(await load()); setError('') } catch (e) { setError((e as Error).message) }
  }, [load])
  useEffect(() => {
    reload()
    if (!every) return
    const t = setInterval(reload, every)
    return () => clearInterval(t)
  }, [reload, every])
  return { data, error, reload }
}

const s = StyleSheet.create({
  body: { fontFamily: F.regular, fontSize: 16, lineHeight: 23, color: C.pen },
  title: { fontFamily: F.bold, fontSize: 28, lineHeight: 34, color: C.pen, letterSpacing: -0.4 },
  h2: { fontFamily: F.bold, fontSize: 18, lineHeight: 25, color: C.pen },
  muted: { fontFamily: F.regular, fontSize: 15, lineHeight: 21, color: C.muted },
  small: { fontFamily: F.regular, fontSize: 14, lineHeight: 19, color: C.muted },
  mono: { fontFamily: F.mono, fontSize: 16, lineHeight: 23, color: C.pen },
  label: { fontFamily: F.medium, fontSize: 14, lineHeight: 19, color: C.pen },
  screen: { padding: 16, paddingBottom: 40, gap: 16 },
  card: { backgroundColor: C.white, borderColor: C.line, borderWidth: 1, borderRadius: 6, padding: 16, gap: 12 },
  btn: { minHeight: 48, borderRadius: 6, paddingHorizontal: 18, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  btnMain: { backgroundColor: C.omr, borderColor: C.omr },
  btnLine: { backgroundColor: C.white, borderColor: C.line },
  btnSmall: { minHeight: 44, paddingHorizontal: 12 },
  btnText: { fontFamily: F.bold, fontSize: 16, color: C.white },
  field: { minHeight: 48, borderWidth: 1, borderColor: C.field, borderRadius: 6, paddingHorizontal: 12, backgroundColor: C.white, fontFamily: F.regular, fontSize: 16, color: C.pen },
  choice: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 6, borderWidth: 1, borderColor: C.field, backgroundColor: C.white },
  notice: { borderWidth: 1, borderRadius: 6, padding: 12 },
  bubble: { width: 24, height: 24, borderRadius: 12, borderWidth: 1, borderColor: C.omrLine, alignItems: 'center', justifyContent: 'center' },
  bubbleText: { fontFamily: F.mono, fontSize: 11, lineHeight: 14, color: C.omr },
  qno: { width: 18, textAlign: 'right', fontFamily: F.mono, fontSize: 12, color: C.muted },
})
