#!/usr/bin/env bash
set -u
failed=0
for cmd in node npm java; do
  if command -v "$cmd" >/dev/null; then printf 'OK %s\n' "$cmd"; else printf 'ABSENT %s\n' "$cmd"; failed=1; fi
done
sdk=${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}
for part in platforms/android-35 build-tools/35.0.0/apksigner platform-tools/adb; do
  if [[ -n "$sdk" && -e "$sdk/$part" ]]; then printf 'OK %s\n' "$part"; else printf 'ABSENT %s\n' "$part"; failed=1; fi
done
if [[ ${VITE_API_BASE_URL:-} =~ ^https://[A-Za-z0-9.-]+(:[0-9]+)?/?$ ]]; then echo 'OK URL backend HTTPS'; else echo 'ABSENT ou invalide: URL backend HTTPS'; failed=1; fi
exit "$failed"
