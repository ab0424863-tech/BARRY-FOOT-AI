#!/usr/bin/env bash
set -euo pipefail

echo "=================================================="
echo "  BARRY FOOT AI - Compilation APK Android Native"
echo "=================================================="

if ! command -v node >/dev/null 2>&1; then
  echo "Erreur: Node.js 20+ est requis."
  exit 1
fi

SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
if [ -z "$SDK" ] || [ ! -d "$SDK/platforms" ]; then
  echo "Erreur : SDK Android absent ou incomplet." >&2
  exit 1
fi
command -v java >/dev/null || { echo "Java requis" >&2; exit 1; }
export ANDROID_HOME="$SDK"

if [[ ! "${VITE_API_BASE_URL:-}" =~ ^https://[^/]+/?$ ]]; then
  echo 'VITE_API_BASE_URL doit désigner le serveur HTTPS de production.' >&2
  exit 1
fi
bash scripts/check-build-env.sh
rm -f public/downloads/BARRY-FOOT-AI.apk public/downloads/BARRY-FOOT-AI.apk.sha256

echo "1/4 Installation des dépendances..."
if [ -f package-lock.json ]; then npm ci; else npm install; fi

echo "2/4 Compilation du frontend de production (dist/)..."
npm run build

echo "3/4 Initialisation de Capacitor Android..."
test -x node_modules/.bin/cap
if [ ! -d "android" ]; then
  ./node_modules/.bin/cap add android
fi
./node_modules/.bin/cap sync android

echo "4/4 Compilation du fichier APK Android..."
if [ -d "android" ]; then
  cd android
  chmod +x gradlew
  ./gradlew --no-daemon assembleDebug --stacktrace
  APK=app/build/outputs/apk/debug/app-debug.apk
  test -s "$APK"
  SIGNER=$(find "$SDK/build-tools" -name apksigner -type f | sort -V | tail -1)
  test -n "$SIGNER"
  "$SIGNER" verify --verbose "$APK"
  "$SDK/build-tools/35.0.0/aapt" dump badging "$APK" | grep -F "package: name='com.barryfootai.app'"
  mkdir -p ../public/downloads
  cp "$APK" ../public/downloads/BARRY-FOOT-AI.apk
  (cd ../public/downloads && sha256sum BARRY-FOOT-AI.apk > BARRY-FOOT-AI.apk.sha256)
  echo ""
  echo "SUCCES ! Votre APK Android est prêt ici :"
  echo "android/app/build/outputs/apk/debug/app-debug.apk"
fi
