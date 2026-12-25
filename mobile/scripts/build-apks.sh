#!/usr/bin/env bash
# Build the release APKs into ../builds. Usage: scripts/build-apks.sh [authority centre investigator]
# Needs JAVA_HOME (JDK 17) and ANDROID_HOME. On Windows run it from Git Bash, and keep both paths free of spaces.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${JAVA_HOME:?Set JAVA_HOME to a JDK 17}" "${ANDROID_HOME:?Set ANDROID_HOME to the Android SDK}"
export NODE_ENV=production
[ $# -gt 0 ] || set -- authority centre investigator
version=$(node -p "require('./package.json').version")
mkdir -p ../builds keystore
out="$(cd ../builds && pwd)"

# One signing key for every release. Back up keystore/: without it, installed apps cannot be updated.
if [ ! -f keystore/release.jks ]; then
  pass=$(node -p "require('crypto').randomBytes(18).toString('hex')")
  "$JAVA_HOME/bin/keytool" -genkeypair -keystore keystore/release.jks -storetype PKCS12 -alias tracemark \
    -keyalg RSA -keysize 3072 -validity 10000 -storepass "$pass" -dname "CN=TraceMark"
  echo "KEYSTORE_PASSWORD=$pass" > keystore/signing.env
fi
. keystore/signing.env
store="$(node -p "require('path').resolve('keystore/release.jks')")"

# The C++ build breaks past Windows' 260-character paths, so there it runs from a short folder on the same drive.
if command -v cygpath >/dev/null; then
  work="${BUILD_DIR:-$(cygpath -u "$(cygpath -w "$PWD" | cut -c1-2)\\tm-build")}"
  mkdir -p "$work"
  if ! cmp -s package-lock.json "$work/package-lock.json"; then
    cp package.json package-lock.json "$work/"
    (cd "$work" && npm ci --no-audit --no-fund) || { rm -f "$work/package-lock.json"; exit 1; }
  fi
  rm -rf "$work/src" "$work/assets"
  cp -r src assets App.tsx index.ts app.config.ts tsconfig.json package.json "$work/"
  cd "$work"
fi

for variant in "$@"; do
  export APP_VARIANT=$variant
  echo "== $variant"
  CI=1 npx expo prebuild --platform android --clean --no-install
  (cd android && ./gradlew assembleRelease --console=plain --build-cache \
    -Pandroid.injected.signing.store.file="$store" -Pandroid.injected.signing.store.password="$KEYSTORE_PASSWORD" \
    -Pandroid.injected.signing.key.alias=tracemark -Pandroid.injected.signing.key.password="$KEYSTORE_PASSWORD" \
    -PreactNativeArchitectures="${ARCHS:-arm64-v8a,armeabi-v7a}")
  cp android/app/build/outputs/apk/release/app-release.apk "$out/tracemark-$variant-$version.apk"
done
ls -lh "$out"
