#!/usr/bin/env bash
# Emulátoron: telepít, elindít, képernyőképet készít, lefuttatja az app önellenőrzését, majd hálózat nélkül is elindítja.
set -uo pipefail
mkdir -p teszt; P=hu.monddapp
adb install -r out/debug.apk
adb shell pm grant $P android.permission.RECORD_AUDIO
inditas() { adb shell am force-stop $P; adb shell am start -W -n $P/.MainActivity; sleep "${1:-10}"; adb forward tcp:9222 localabstract:webview_devtools_remote_$(adb shell pidof $P | tr -d '\r'); }
inditas 12; adb exec-out screencap -p > teszt/1-indulas.png
node tools/apk-teszt.mjs; R=$?
adb exec-out screencap -p > teszt/2-utana.png
adb shell svc wifi disable; adb shell svc data disable; sleep 3
inditas 12; adb exec-out screencap -p > teszt/3-net-nelkul.png
node tools/apk-teszt.mjs offline || R=1
adb shell input keyevent 4; sleep 1; adb exec-out screencap -p > teszt/4-vissza.png
adb logcat -d > teszt/logcat.txt; grep -E "FATAL EXCEPTION|chromium.*(Uncaught|ERROR:CONSOLE)" teszt/logcat.txt && R=1
exit $R
