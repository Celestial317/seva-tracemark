import type { ExpoConfig } from 'expo/config'

// One codebase, three apps. scripts/build-apks.sh sets APP_VARIANT for each build.
const VARIANTS = {
  authority: { name: 'TraceMark Authority', color: '#B8174F' },
  centre: { name: 'TraceMark Centre', color: '#1B1D28' },
  investigator: { name: 'TraceMark Investigator', color: '#1B6E48' },
}
const variant = (process.env.APP_VARIANT ?? 'authority') as keyof typeof VARIANTS
if (!(variant in VARIANTS)) throw new Error(`Unknown APP_VARIANT: ${variant}`)
const { name, color } = VARIANTS[variant]

const config: ExpoConfig = {
  name,
  slug: 'tracemark',
  version: '1.0.0',
  orientation: 'portrait',
  userInterfaceStyle: 'light',
  icon: `./assets/${variant}-icon.png`,
  platforms: ['android'],
  android: {
    package: `com.invictus.tracemark.${variant}`,
    versionCode: 1,
    allowBackup: false,
    blockedPermissions: ['SYSTEM_ALERT_WINDOW', 'VIBRATE', 'READ_MEDIA_IMAGES', 'READ_EXTERNAL_STORAGE', 'WRITE_EXTERNAL_STORAGE'].map((p) => `android.permission.${p}`),
    adaptiveIcon: { backgroundColor: color, foregroundImage: './assets/foreground.png' },
  },
  plugins: [
    'expo-font',
    'expo-secure-store',
    ['expo-image-picker', { microphonePermission: false, cameraPermission: 'Used to photograph the leaked page.' }],
    // The exam server runs on the local network over plain http
    ['expo-build-properties', { android: { usesCleartextTraffic: true } }],
  ],
  extra: { variant },
}
export default config
