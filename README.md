# Monddapp

Magyar beszédgyakorló felnőtteknek, akiknek egy betegség után újra kell tanulniuk beszélni. Ingyenes, reklám nélkül, regisztráció nélkül.

**Letöltés Androidra:** [Monddapp.apk](https://github.com/attilabolyog-hue/Mondapp/releases/latest/download/Monddapp.apk)
**Böngészőben:** https://attilabolyog-hue.github.io/Mondapp/

- Hangok: 3D-s száj mutatja, hová kerül a nyelv, a fogak és az ajkak.
- Szavak és mondatok: meghallgatja, kimondja, és akkor lép tovább, ha a telefon megértette.
- Játékok: memória, találós kérdés, keresztrejtvény és társaik, könnyűtől a nehezebbig.
- Beszélgetés: a segítő bármire felel (mesterséges intelligencia, net kell hozzá), és vannak rövid, vezetett párbeszédek is.
- A gyakorlás eredménye és a felvételek a telefonon maradnak. A szavak felismerését a telefon saját beszédfelismerője végzi (általában a Google szolgáltatása, net kell hozzá). Net nélkül felvétel és visszahallgatás van. Szabad beszélgetésnél a leírt szöveg a Cloudflare Workers AI szolgáltatásához megy (`felho/`), hang nem; a Család oldalon kikapcsolható.

Nem orvosi eszköz, és nem helyettesíti a logopédust.

## Fejlesztés

Nincs fordítási lépés: a gyökérmappa maga az app, az `android/` csak a keret. Ellenőrzés: `node motor.test.mjs` és a többi `*.test.mjs`. Az APK-t a GitHub Actions építi, próbálja ki emulátoron, és a `main` ágról adja ki. A rögzített hang készítése: `.github/workflows/hang.yml`.

## Források

Képek: Microsoft Fluent Emoji (MIT); piktogramok: Sergio Palao, ARASAAC (arasaac.org), Aragónia kormánya, CC BY-NC-SA. Betűk: Atkinson Hyperlegible Next, Schibsted Grotesk (OFL). 3D: three.js (MIT). Hang: Supertonic 3, Supertone Inc. (OpenRAIL-M), géppel készült; az élő hang ennek kicsinyített változata (`tools/hang/elo/OLVASS-EL.txt`), futtatja az ONNX Runtime (MIT).
