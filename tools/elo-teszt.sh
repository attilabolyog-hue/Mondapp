#!/usr/bin/env bash
# Emulátoron, net nélkül: az élő hang három mondatot mond; a kész hangot kimásolja, hogy a felismerő visszahallgathassa.
set -uo pipefail
mkdir -p teszt/wav; P=hu.monddapp; R=0
adb install -r out/debug.apk; adb shell pm grant $P android.permission.RECORD_AUDIO
adb shell svc wifi disable; adb shell svc data disable; adb logcat -c
adb shell am start -W -n $P/.MainActivity
for _ in $(seq 1 40); do   # a rendszer közben újraindíthatja az appot
  p=$(adb shell pidof $P | tr -d '\r'); [ -n "$p" ] && adb forward tcp:9222 "localabstract:webview_devtools_remote_$p" >/dev/null && curl -sf -m 3 http://127.0.0.1:9222/json | grep -q appassets && break; sleep 1
done; sleep 8
node tools/elo-teszt.mjs teszt/szovegek.json || R=1
adb shell dumpsys meminfo $P | grep -E "TOTAL PSS|Native Heap" | head -3
adb logcat -d > teszt/elo-logcat.txt; grep -E "Monddapp|FATAL EXCEPTION" teszt/elo-logcat.txt | cut -c1-220
adb exec-out run-as $P tar -c files 2>/dev/null | tar -x -C teszt/wav --strip-components=1 --wildcards 'files/elo-*'; ls -la teszt/wav
grep -q "FATAL EXCEPTION" teszt/elo-logcat.txt && R=1
exit $R
