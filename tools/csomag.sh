#!/usr/bin/env bash
# A webes app fájljait az Android-projekt assets mappájába másolja (csak azt, ami futáskor kell).
set -euo pipefail
cd "$(dirname "$0")/.."
A=android/app/src/main/assets; rm -rf "$A"; mkdir -p "$A"
cp index.html manifest.json ./*.js ./*.css icon-*.png "$A" 2>/dev/null || true
rm -f "$A/sw.js"
for d in lib img hang font; do if [ -d "$d" ]; then cp -r "$d" "$A/"; fi; done
test -f "$A/index.html"; du -sh "$A"
