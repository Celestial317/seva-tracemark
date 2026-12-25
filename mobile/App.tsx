import { IBMPlexMono_500Medium } from '@expo-google-fonts/ibm-plex-mono/500Medium'
import { IBMPlexSans_400Regular } from '@expo-google-fonts/ibm-plex-sans/400Regular'
import { IBMPlexSans_500Medium } from '@expo-google-fonts/ibm-plex-sans/500Medium'
import { IBMPlexSans_600SemiBold } from '@expo-google-fonts/ibm-plex-sans/600SemiBold'
import Constants from 'expo-constants'
import { useFonts } from 'expo-font'
import { StatusBar } from 'expo-status-bar'
import { useEffect, useState } from 'react'
import { KeyboardAvoidingView, Pressable, Text, View } from 'react-native'
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context'
import { logout, me, restore, whenSignedOut, type User } from './src/api'
import Account from './src/screens/Account'
import Login from './src/screens/Login'
import { C, F } from './src/theme'
import { VARIANTS } from './src/variants'

const variant = VARIANTS[Constants.expoConfig!.extra!.variant]

export default function App() {
  const [fonts] = useFonts({ IBMPlexSans_400Regular, IBMPlexSans_500Medium, IBMPlexSans_600SemiBold, IBMPlexMono_500Medium })
  const [server, setServer] = useState<string | null>(null) // null until the saved session is read
  const [user, setUser] = useState<User | null>(null)
  const [tab, setTab] = useState(0)

  useEffect(() => {
    whenSignedOut(() => setUser(null))
    restore().then(async (saved) => {
      if (saved.hasToken) await me().then(setUser).catch(() => {})
      setServer(saved.server)
    })
  }, [])

  function signOut() { logout().then(() => { setUser(null); setTab(0) }) }
  if (!fonts || server === null) return <View style={{ flex: 1, backgroundColor: C.desk }} />

  const tabs = user && [...variant.tabs, { label: 'Account', render: (u: User) => <Account user={u} signOut={signOut} /> }]
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <SafeAreaView style={{ flex: 1, backgroundColor: C.desk }}>
        <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
          {user && tabs
            ? <View key={tab} style={{ flex: 1 }}>{tabs[tab].render(user)}</View>
            : <Login variant={variant} savedServer={server} onSignedIn={(u) => { setTab(0); setUser(u) }} />}
        </KeyboardAvoidingView>
        {tabs && (
          <View accessibilityRole="tablist" style={{ flexDirection: 'row', backgroundColor: C.white, borderTopWidth: 1, borderColor: C.line }}>
            {tabs.map((t, i) => (
              <Pressable
                key={t.label} accessibilityRole="tab" accessibilityState={{ selected: i === tab }} onPress={() => setTab(i)}
                style={{ flex: 1, minHeight: 56, alignItems: 'center', justifyContent: 'center', borderTopWidth: 3, borderColor: i === tab ? C.omr : C.white }}
              >
                <Text numberOfLines={1} style={{ fontFamily: i === tab ? F.bold : F.medium, fontSize: 14, color: i === tab ? C.pen : C.muted }}>{t.label}</Text>
              </Pressable>
            ))}
          </View>
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  )
}
