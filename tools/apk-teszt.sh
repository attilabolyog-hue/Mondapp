#!/usr/bin/env bash
# Emulátoron: telepít, elindít, képernyőképet készít, lefuttatja az app önellenőrzését, hálózat nélkül is elindítja,
# végül leállítja a folyamatot, ahogy az Android teszi, és megnézi, hogy az app magától visszajön-e.
set -uo pipefail
mkdir -p teszt; P=hu.monddapp
pid() { adb shell pidof $P | tr -d '\r'; }
csatlakozas() {   # megvárja, amíg az app böngészőmotorja válaszol (közben a rendszer újraindíthatja az appot)
  for _ in $(seq 1 30); do
    local p; p=$(pid); if [ -n "$p" ]; then adb forward tcp:9222 "localabstract:webview_devtools_remote_$p" >/dev/null; curl -sf -m 3 http://127.0.0.1:9222/json >/dev/null && return 0; fi
    sleep 1
  done; echo 'HIBA: az app nem válaszol'; return 1
}
# A Play-szolgáltatás újraindulása az appot is leállítja, az magától visszajön: ha épp ekkor szakad meg a kapcsolat, egyszer újra megnézzük.
vizsgal() { node tools/apk-teszt.mjs "$@" && return; echo 'megszakadt vagy hibás, egyszer újra'; sleep 12; csatlakozas && node tools/apk-teszt.mjs "$@"; }
inditas() { adb shell am force-stop $P; adb shell am start -W -n $P/.MainActivity; sleep 12; csatlakozas; }
R=0
adb install -r out/debug.apk
adb shell pm grant $P android.permission.RECORD_AUDIO
inditas || R=1; adb exec-out screencap -p > teszt/1-indulas.png
vizsgal || R=1
sleep 3; adb exec-out screencap -p > teszt/2-utana.png
adb shell svc wifi disable; adb shell svc data disable; sleep 3
inditas || R=1; adb exec-out screencap -p > teszt/3-net-nelkul.png
vizsgal offline || R=1
A=$(pid); adb shell run-as $P kill -9 "$A"; sleep 8; csatlakozas || R=1; B=$(pid); echo "leállítva: $A, újraindult: $B"
{ [ -n "$B" ] && [ "$A" != "$B" ] && adb shell dumpsys activity activities | grep -E "ResumedActivity.*$P"; } || { echo 'HIBA: nem jött vissza magától'; R=1; }
vizsgal offline || R=1
sleep 6; adb exec-out screencap -p > teszt/4-ujraindult.png
adb shell input keyevent 4; sleep 2; adb exec-out screencap -p > teszt/5-vissza.png
adb logcat -d > teszt/logcat.txt; grep -E "FATAL EXCEPTION|chromium.*(Uncaught|ERROR:CONSOLE)" teszt/logcat.txt && R=1
exit $R
