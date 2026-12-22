#!/usr/bin/env bash
# A webes app fájljait az Android-projekt assets mappájába másolja (csak azt, ami futáskor kell).
set -euo pipefail
cd "$(dirname "$0")/.."
A=android/app/src/main/assets; rm -rf "$A"; mkdir -p "$A"
cp index.html manifest.json ./*.js ./*.css icon-*.png "$A" 2>/dev/null || true
rm -f "$A/sw.js"
for d in lib img hang font; do if [ -d "$d" ]; then cp -r "$d" "$A/"; fi; done
# Az élő hang modellje nagy, ezért nincs a repóban: egy kiadás mellékletéből jön, és csak változatlanul fogadja el.
[ -f beszelo.tar ] || curl -sfL --retry 5 --retry-all-errors -o beszelo.tar https://github.com/attilabolyog-hue/Mondapp/releases/download/beszelo-f3-1/beszelo.tar
echo "$(cat tools/hang/elo/beszelo.sha256)  beszelo.tar" | sha256sum -c -; tar -xf beszelo.tar -C "$A"
test -f "$A/index.html"; du -sh "$A"
