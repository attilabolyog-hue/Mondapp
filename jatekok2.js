// Monddapp – 9 új játék adatai. Sima script, a tartalom.js UTÁN töltendő (a „Melyiket hallod?” a TARTALOM.pairs-ből épül). → window.JATEKOK2
// Ellenőrzés: node cook/tools/check-content.mjs
//
// Játék: {id, title, icon, hue, how, items}.  how: egymondatos utasítás.  Minden elem: {id, level: 1–4, say, …}
//   say: amit a feladat végén ki kell mondani. Szöveg, vagy tömb (ilyenkor sorban mindegyiket).
//
// memoria     {title, pairs:[[a, b]], say:[…]}              a: szó, b: kép (emoji) vagy a szó párja. 3, 4 vagy 6 pár. Párosításkor a szó azonnal elhangzik, aztán ő is mondja.
// virag       {word, letters:[…], clue, e, say}             betűk kitalálása. Minden jó betűre kinyílik egy szirom; a rossz betű csak elhalványul, büntetés nincs.
//                                                           letters: magyar betűk (az „sz”, „ny” egy betű). Szirmok száma: new Set(letters).size
// kereszt     {title, rows, cols, words:[{w, r, c, d, e, clue}], say:[…]}   r, c: az első betű sora és oszlopa (0-tól); d: 'v' vízszintes, 'f' függőleges. Cellánként egy betű, kettős betű nincs.
// talalos     {q, a, opts:[jó, rossz, rossz], accept:[…], e, say}           opts-ot keverni kell. accept: kimondva ezek is jók.
// sorrend     {title, e, steps:[…], need:[null, …], say}    steps: a JÓ sorrend, keverni kell. need[i]: ami az i. lépéshez már kell („Ehhez előbb kell: forró víz.”) – ez a súgás.
// mondatrako  {tiles:[…], accept:[…], say}                  tiles: a jó sorrend, keverni kell. A nagybetűs az első, az írásjeles az utolsó. accept: minden elfogadott mondat.
// beturako    {word, tiles:[…], clue, e, say}               1–2. szinten betűk, 3–4. szinten szótagok. A képpel vagy a meghatározással együtt mutatandó.
// hallod      {a, b, ea, eb, ha, hb, contrast, say:[a, b]}  véletlenül az egyik szó hangzik el, a két kártyából kell választani; utána mindkettőt kimondja.
// ritmus      {t, beats:[[szótag, hangsúlyos?]], e, say}    szótagonként egy koppintás, a szó eleje erősebb. Lassú tempó: kb. 1 szótag / 0,8 mp.
(() => {
'use strict';
const DI = /dzs|cs|dz|gy|ly|ny|sz|ty|zs|./g;
const rows = text => text.trim().split('\n').map(l => l.split('|').map(x => x.trim()));
const game = (id, title, icon, hue, how, items) => ({id, title, icon, hue, how, items: items.map(i => ({...i, id: `j2:${id}:${i.key}`, key: undefined})).map(i => { delete i.key; return i; })});

const memoria = rows(`
Gyümölcsök|1|alma:🍎,banán:🍌,szőlő:🍇
Állatok|1|kutya:🐶,ló:🐴,hal:🐟
Reggeli|1|tej:🥛,tojás:🥚,kenyér:🍞
Az égen|1|nap:☀️,hold:🌙,felhő:☁️
Otthon|1|ház:🏠,ágy:🛏️,ajtó:🚪
A testünk|1|fül:👂,kéz:✋,orr:👃
Zöldségek|2|répa:🥕,hagyma:🧅,paradicsom:🍅,krumpli:🥔
A ház körül|2|macska:🐱,tehén:🐮,malac:🐷,kakas:🐓
Ruhák|2|cipő:👞,kabát:🧥,sapka:🧢,zokni:🧦
Úton|2|autó:🚗,busz:🚌,vonat:🚆,hajó:🚢
Időjárás|2|eső:🌧️,hóember:⛄,szivárvány:🌈,villám:⚡
Szerszámok|2|kalapács:🔨,olló:✂️,létra:🪜,kulcs:🔑
Az erdőben|3|róka:🦊,medve:🐻,nyúl:🐰,farkas:🐺,béka:🐸,bagoly:🦉
Ételek|3|sajt:🧀,leves:🍲,pizza:🍕,saláta:🥗,torta:🎂,fagylalt:🍦
Tárgyak|3|telefon:📱,óra:⌚,szemüveg:👓,esernyő:☂️,könyv:📖,kulcs:🔑
A kertben|3|rózsa:🌹,tulipán:🌷,gomba:🍄,kaktusz:🌵,fa:🌳,napraforgó:🌻
Szabadidő|3|labda:⚽,gitár:🎸,zongora:🎹,kocka:🎲,lufi:🎈,kép:🖼️
Ellentétek|4|nagy:kicsi,meleg:hideg,régi:új,gyors:lassú,tele:üres,nehéz:könnyű
Még több ellentét|4|magas:alacsony,hosszú:rövid,jó:rossz,erős:gyenge,tiszta:piszkos,nappal:éjszaka
Ami összetartozik|4|tű:cérna,kulcs:zár,ceruza:papír,kalapács:szög,láb:cipő,fej:kalap
Hol lakik?|4|madár:fészek,kutya:kutyaól,méh:kaptár,ló:istálló,pók:pókháló,hal:tó
Mivel dolgozik?|4|fodrász:olló,szakács:fazék,festő:ecset,postás:levél,kertész:ásó,pincér:tálca`)
  .map(([title, level, p]) => { const pairs = p.split(',').map(x => x.split(':')); return {key: title, level: +level, title, pairs, say: pairs.map(([a, b]) => +level === 4 ? `${a}, ${b}` : a)}; });

const virag = rows(`
híd|🌉|Ezen megyünk át a folyó fölött.|1
sál|🧣|Télen a nyakunkra tekerjük.|1
hold|🌙|Éjjel világít az égen.|1
óra|⌚|Megmutatja, mennyi az idő.|1
sajt|🧀|Tejből készül, kenyérre is tesszük.|1
kapu||Ezen megyünk be az udvarra.|1
torta|🎂|Születésnapkor gyertya van rajta.|2
kanál|🥄|Ezzel esszük a levest.|2
lámpa|💡|Este ezt kapcsoljuk fel.|2
kenyér|🍞|Szeletelve esszük, a pék süti.|2
vonat|🚆|Síneken jár.|2
felhő|☁️|Ebből esik az eső.|2
esernyő|☂️|Esőben a fejünk fölé tartjuk.|3
szemüveg|👓|Ezzel jobban látunk.|3
telefon|📱|Ezzel hívjuk fel a családot.|3
kórház|🏥|Itt gyógyítják a betegeket.|3
krumpli|🥔|A földben terem, püré is készül belőle.|3
csillag|⭐|Éjjel sok ragyog belőle az égen.|3
paprika|🫑|Zöldség. Lehet zöld, sárga vagy piros, és töltve is főzzük.|4
ajándék|🎁|Szép papírba csomagoljuk, és valaki örül neki.|4
villamos|🚋|Városban jár, síneken, és csenget.|4
repülő|✈️|A levegőben viszi az utasokat.|4
szalvéta||Evés után ezzel töröljük meg a szánkat.|4
fogkefe|🪥|Reggel és este ezzel tisztítjuk a fogunkat.|4`)
  .map(([word, e, clue, level]) => ({key: word, level: +level, word, letters: word.match(DI), clue, e, say: word}));

const rejtveny = (title, level, text) => {
  const words = rows(text).map(([w, p, e, clue]) => { const [r, c, d] = p.split(','); return {w, r: +r, c: +c, d, e, clue}; });
  return {key: title, level, title, rows: Math.max(...words.map(x => x.r + (x.d === 'f' ? x.w.length : 1))), cols: Math.max(...words.map(x => x.c + (x.d === 'v' ? x.w.length : 1))), words, say: words.map(x => x.w)};
};
const kereszt = [
rejtveny('Reggeli', 1, `
vaj|0,2,f|🧈|Ezt kenjük a kenyérre, tejből készül.
tea|1,0,v|🍵|Forró ital, filterből is készül.
tej|1,0,f|🥛|Fehér ital, a tehén adja.`),
rejtveny('Az arcunk és a testünk', 1, `
fül|0,0,v|👂|Ezzel hallunk.
fej|0,0,f||Erre tesszük a kalapot.
láb|0,2,f|🦵|Ezzel járunk.`),
rejtveny('Az égen', 1, `
köd|0,3,f|🌫️|Ősszel sűrű, alig látni benne.
hold|2,0,v|🌙|Éjjel világít az égen.
hó|2,0,f|❄️|Télen esik, fehér és hideg.`),
rejtveny('A család', 1, `
unoka|0,2,f||A gyermekem gyermeke.
baba|1,0,f|👶|Egészen kicsi gyerek.
apa|4,0,v|👨|Nem anya, hanem …`),
rejtveny('Gyümölcsök', 2, `
banán|0,1,f|🍌|Sárga, hosszúkás, meg kell hámozni.
barack|0,4,f|🍑|Bársonyos a héja, lekvár is készül belőle.
alma|1,1,v|🍎|Piros vagy zöld, a fán terem, ropogós.
málna|3,0,v||Apró, piros gyümölcs, szörp is készül belőle.`),
rejtveny('A ház körül', 2, `
kakas|0,3,f|🐓|Hajnalban kukorékol.
malac|1,0,v|🐷|Kicsi disznó.
liba|3,0,v||Nagy, fehér madár, azt mondja: gágá.
ló|3,0,f|🐴|Nagy állat, nyereg kerül a hátára.`),
rejtveny('Zöldségek', 2, `
paprika|0,3,f|🫑|Zöld, sárga vagy piros, töltve is főzzük.
répa|1,0,v|🥕|Narancssárga, a nyúl is szereti.
retek|1,0,f||Kicsi, piros, és egy kicsit csíp.
bab|6,2,v||Fehér vagy tarka szemű, levest főzünk belőle.`),
rejtveny('A konyhában', 2, `
fazék|0,1,f|🍲|Ebben fő a leves.
tál|0,3,f||Ebben visszük a levest az asztalra.
kanál|1,0,v|🥄|Ezzel esszük a levest.
kés|3,0,v|🔪|Ezzel vágunk.`),
rejtveny('Ruhák', 3, `
nadrág|0,1,f|👖|Két szára van.
kalap|0,4,f|👒|Karimája van, a fejünkön hordjuk.
sapka|1,0,v|🧢|Ezt húzzuk a fejünkre a hidegben.
ruha|3,1,v|👗|Egyberészes, nők hordják.`),
rejtveny('Az erdőben', 3, `
farkas|0,4,f|🐺|Kutyára hasonlít, és üvölt.
gomba|1,0,v|🍄|Eső után nő ki, kalapja van.
róka|3,2,f|🦊|Vörös a bundája, és ravasz.
mókus|5,0,v|🐿️|Fán ugrál, és mogyorót gyűjt.`),
rejtveny('Otthon', 3, `
kanapé|0,1,v|🛋️|Hosszú, puha ülőbútor.
ajtó|0,2,f|🚪|Ezen lépünk be a szobába.
ablak|0,4,f|🪟|Ezen nézünk ki az utcára.
fotel|2,0,v||Puha, karfás, egy ember ül benne.
kád|4,4,v|🛁|Ebben fürdünk.`),
rejtveny('A kertben', 3, `
fa|0,1,f|🌳|Törzse van, ágai és levelei.
tulipán|0,3,f|🌷|Tavaszi virág, hagymából nő.
kapu|1,0,v||Ezen megyünk be a kertbe az utcáról.
virág|5,0,v|🌼|Szép, illatos, csokorba is kötjük.`),
rejtveny('Úton', 4, `
térkép|0,0,f|🗺️|Megmutatja, merre menjünk.
villamos|0,4,f|🚋|Városban, sínen jár, csenget.
repülő|2,0,v|✈️|Az égen száll, utasokat visz.
hajó|4,3,v|🚢|A vízen jár, utasokat visz.
motor|6,1,v|🏍️|Két kereke van, és hangosan berreg.`),
rejtveny('Az orvosnál', 4, `
torok|0,2,v||Ez fáj, ha nehéz nyelni.
tabletta|0,2,f|💊|Ezt vízzel nyeljük le.
recept|0,4,f||Ezt írja az orvos, ezzel megyünk a patikába.
kórház|0,6,f|🏥|Itt fekszenek a betegek.
műtét|5,0,v||Az orvos végzi, közben altatnak minket.`),
rejtveny('Ünnep', 4, `
torta|0,0,v|🎂|Gyertya van rajta születésnapkor.
tánc|0,0,f|💃|Zenére mozgunk.
ajándék|0,4,f|🎁|Szép papírba csomagoljuk.
zene|3,2,v|🎵|Erre táncolunk.
vendég|5,0,v||Meghívjuk, és ő eljön.`),
rejtveny('Szabadidő', 4, `
foci|0,5,f|⚽|Labdával játsszák, két kapura.
torna|2,3,f||Mozgás, jót tesz a testnek.
vers|3,0,f||Rímel, a költő írja.
mozi|3,2,v|🎦|Itt nagy vásznon nézünk filmet.
séta|6,0,v|🚶|Lassú, kellemes gyaloglás.`),
];

const talalos = rows(`
Reggel felkel, este lenyugszik, nappal melegít. Mi az?|nap|cipő,lámpa||☀️|1
Fehér, hideg, és tavasszal elolvad. Mi az?|hó|tej,só|hóember|❄️|1
Kinyitjuk, ha esik az eső. Mi az?|esernyő|könyv,ajtó|ernyő|☂️|1
Tüskés a háta, és este indul vacsorázni. Mi az?|sün|kacsa,ló|sündisznó|🦔|1
Szárnya van, mégsem madár. Utasokat visz. Mi az?|repülő|vonat,galamb|repülőgép|✈️|1
Hosszú a nyaka, foltos, és a fa tetejéről eszik. Mi az?|zsiráf|egér,malac||🦒|1
Két kereke van, és pedálozni kell. Mi az?|bicikli|autó,hajó|kerékpár|🚲|1
Négy lába van, mégsem tud járni. Mi az?|asztal|kutya,madár|szék;ágy||2
Ha belenézek, magamat látom. Mi az?|tükör|ablak,lámpa||🪞|2
Megkönnyezem, amikor felvágom. Mi az?|hagyma|kenyér,alma||🧅|2
Kívül zöld, belül piros, nyáron hűsít. Mi az?|dinnye|uborka,eper|görögdinnye|🍉|2
Betűkkel van tele, és lapozni kell. Mi az?|könyv|torta,ablak|újság|📖|2
Hátán hordja a házát. Mi az?|csiga|hal,ló|teknős|🐌|2
Egész nap jár, mégis a falon marad. Mi az?|óra|kép,ajtó|falióra|🕰️|2
Foga van, de nem harap. Mi az?|fésű|cápa,kutya|fűrész;villa;gereblye||3
Minél többet szárít, annál vizesebb. Mi az?|törölköző|nap,szél|törülköző||3
Van füle, de nem hall. Kávét iszunk belőle. Mi az?|bögre|nyúl,telefon|csésze||3
Nappal alszik, fejjel lefelé lóg, éjjel repül. Mi az?|denevér|galamb,macska||🦇|3
Nyáron felöltözik, télen levetkőzik. Mi az?|fa|ember,medve|erdő|🌳|3
Nincs lába, mégis fut, egészen a tengerig. Mi az?|folyó|gyerek,hegy|víz;patak||3
Ablaka, ajtaja nincs, mégis lakik benne valami sárga. Mi az?|tojás|ház,doboz||🥚|3
Az enyém, mégis mások mondják ki többször. Mi az?|nevem|kabátom,cipőm|név;a nevem||4
Mindig közeleg, de sosem ér ide. Mi az?|holnap|busz,vendég|a holnap||4
Könnyű, mint a toll, mégsem tudom sokáig bent tartani. Mi az?|lélegzet|kő,táska|levegő;lélegzetem||4
Szája nincs, mégis visszamondja, amit kiáltok. Mi az?|visszhang|tükör,szék|a visszhang||4
Ha kimondom a nevét, máris vége. Mi az?|csend|ének,tánc|a csend||4`)
  .map(([q, a, wrong, acc, e, level]) => ({key: a, level: +level, q, a, opts: [a, ...wrong.split(',')], accept: [a, ...(acc ? acc.split(';') : [])], e, say: a}));

// cím|kép|szint|kimondandó mondat|lépés > [ami a következőhöz kell] lépés > …
const sorrend = rows(`
Kávézás|☕|1|Megiszom a kávét.|Megfőzöm a kávét. > [kész kávé] Kitöltöm a kész kávét. > [teli csésze] Megiszom a kávét a csészéből.
Fogmosás|🪥|1|Megmosom a fogamat.|Fogkrémet teszek a fogkefére. > [fogkrém a kefén] Megmosom a fogamat. > [habos száj] Kiöblítem a habot a számból.
Hazaérek|🔑|1|Hazaértem.|Előveszem a kulcsot. > [kulcs a kézben] Kinyitom az ajtót. > [nyitott ajtó] Belépek a lakásba.
Almaevés|🍎|1|Megeszem az almát.|Leszedem az almát a fáról. > [leszedett alma] Megmosom a leszedett almát. > [tiszta alma] Megeszem a tiszta almát.
Olvasás|📖|1|Elolvasom a könyvet.|Kikölcsönzöm a könyvet a könyvtárból. > [könyv otthon] Elolvasom a könyvet. > [elolvasott könyv] Visszaviszem az elolvasott könyvet.
Kézmosás|🧼|2|Tiszta a kezem.|Megnyitom a csapot. > [folyó víz] Beszappanozom a vizes kezemet. > [szappanos kéz] Leöblítem a szappant. > [tiszta, vizes kéz] Megtörlöm a tiszta kezemet.
Rántotta|🍳|2|Rántottát sütök.|Feltöröm a tojásokat. > [nyers tojás a tálban] Felverem a tojást a tálban. > [felvert tojás] Megsütöm a felvert tojást. > [kész rántotta] Megeszem a kész rántottát.
Zuhanyozás|🚿|2|Lezuhanyozom.|Levetkőzöm. > [ruha nélkül vagyok] Beállok a zuhany alá. > [folyik rám a víz] Megmosakszom a víz alatt. > [vizes vagyok] Megtörölközöm.
Buszozás|🚌|2|Busszal megyek.|Kimegyek a megállóba. > [ott vagyok a megállóban] Felszállok a buszra. > [fent vagyok a buszon] Utazom néhány megállót. > [megérkeztem] Leszállok a buszról.
Szendvics|🥪|2|Szendvicset készítek.|Levágok egy szelet kenyeret. > [egy szelet kenyér] Megvajazom a szeletet. > [vajas kenyér] Sonkát teszek a vajra. > [kész szendvics] Megeszem a szendvicset.
Reggel|🌅|2|Elindulok otthonról.|Felébredek. > [ébren vagyok] Kikelek az ágyból. > [már nem fekszem] Felveszem a kabátomat és a cipőmet. > [kabát és cipő rajtam] Elindulok otthonról.
Teafőzés|🍵|2|Teát főzök.|Vizet töltök a kannába. > [víz a kannában] Felforralom a vizet. > [forró víz] A forró vízbe teszem a teát. > [kész tea] Megiszom a kész teát.
Mosás|🧺|3|Kimosom a ruhát.|Beteszem a ruhát a mosógépbe. > [tele a mosógép] Elindítom a mosógépet. > [kimosott, vizes ruha] Kiteregetem a vizes ruhát. > [száraz ruha] Összehajtom a száraz ruhát.
Levélírás|✉️|3|Levelet küldök.|Megírom a levelet. > [megírt levél] Borítékba teszem a levelet. > [levél a borítékban] Leragasztom a borítékot. > [leragasztott boríték] Bedobom a borítékot a postaládába.
Bevásárlás|🛒|3|Bevásárolok.|Megírom a bevásárlólistát. > [kész lista] A boltban összeszedem, ami a listán van. > [teli kosár] Kifizetem a pénztárnál. > [kifizetett áru] Hazaviszem, amit vettem.
Telefonálás|📞|3|Felhívom a barátnőmet.|Kikeresem a barátnőm számát. > [megvan a szám] Felhívom a számot. > [felvette a telefont] Beszélgetünk. > [vége a beszélgetésnek] Elköszönünk.
Palacsinta|🥞|3|Palacsintát sütök.|Kikeverem a tésztát. > [kész tészta] Kisütöm a palacsintát. > [kisült palacsinta] Megkenem lekvárral a palacsintát. > [lekváros palacsinta] Feltekerem a lekváros palacsintát.
Mosogatás|🍽️|3|Elmosogatok.|Megeszem az ebédet. > [üres, piszkos tányér] Elmosogatom a piszkos tányért. > [tiszta, vizes tányér] Eltörlöm a vizes tányért. > [száraz tányér] Elteszem a száraz tányért.
Ajándék|🎁|3|Ajándékot adok.|Megveszem az ajándékot. > [itt az ajándék] Becsomagolom az ajándékot. > [becsomagolt ajándék] Átadom a csomagot. > [nála van a csomag] Az ünnepelt kibontja a csomagot.
Virágültetés|🌷|4|Virágot ültetek.|Gödröt ások a kertben. > [kész gödör] Beleteszem a virágot a gödörbe. > [virág a gödörben] Földdel betakarom a gyökerét. > [elültetett virág] Meglocsolom az elültetett virágot.
Krumplipüré|🥔|4|Krumplipürét főzök.|Meghámozom a krumplit. > [hámozott krumpli] Vízbe teszem a hámozott krumplit. > [krumpli a vízben] Puhára főzöm. > [puha krumpli] Összetöröm a puha krumplit. > [kész püré] Kiszedem a pürét a tányérra.
Az orvosnál|🩺|4|Elmegyek az orvoshoz.|Időpontot kérek telefonon. > [megvan az időpont] A megbeszélt napon elmegyek a rendelőbe. > [ott vagyok az orvosnál] Az orvos megvizsgál. > [kész a vizsgálat] Az orvos receptet ír. > [recept] A recepttel kiváltom a gyógyszert.
Családi kép|🖼️|4|Szép ez a családi kép.|Összehívom a családot. > [mindenki itt van] Lefényképezem a családot. > [kész fénykép] Kinyomtatom a fényképet. > [papírkép] Bekeretezem a kinyomtatott képet. > [bekeretezett kép] Felakasztom a keretet a falra.
Virág a magból|🌱|4|Kinyílt a virág.|Elvetem a magot. > [mag a földben] A magból kihajt egy kis növény. > [kis növény] A növényen bimbó jelenik meg. > [bimbó] A bimbóból virág nyílik.`)
  .map(([title, e, level, say, s]) => { const steps = s.split(' > ').map(x => x.match(/^(?:\[(.+?)\] )?(.+)$/)); return {key: title, level: +level, title, e, steps: steps.map(m => m[2]), need: steps.map(m => m[1] || null), say}; });

// darabok (/) | szint | más elfogadott sorrend (;)
const mondatrako = rows(`
Kérek / egy / kávét.|1|
A / kutya / ugat.|1|
Fáj / a / fejem.|1|
Süt / a / nap.|1|
Hol / van / anya?|1|
Jó / reggelt / kívánok!|1|
Kérek / egy / pohár / vizet.|2|
A / gyerek / almát / eszik.|2|
Hol / van / a / telefonom?|2|
Anya / finom / levest / főz.|2|
Nem / találom / a / kulcsomat.|2|
Ma / szép / idő / van.|2|
Mikor / jön / a / vonat?|2|
Kérlek, / nyisd ki / az / ablakot!|2|
A / nagymama / reggel / kávét / iszik.|3|A nagymama kávét reggel iszik.
A / postás / hozott / egy / levelet.|3|
Az / orvos / felírta / a / gyógyszert.|3|
Kérek / két / kiló / piros / almát.|3|
Mikor / jön / haza / a / lányom?|3|
Nagyon / örülök, / hogy / eljöttél / hozzánk.|3|
Ha / hazaértél, / hívj / fel, / kérlek!|3|
Tegnap / eső / esett, / ezért / itthon maradtam.|4|
Nem / jut / eszembe / ez / a / szó.|4|Nem eszembe jut ez a szó.
Szeretnék / a / jövő / hétre / időpontot / kérni.|4|Szeretnék időpontot a jövő hétre kérni.
Köszönöm, / hogy / ma / is / segítettél / nekem.|4|Köszönöm, hogy segítettél ma is nekem.
Reggel / bevettem / a / gyógyszert, / és utána / reggeliztem.|4|
Kérem, / beszéljen / egy / kicsit / lassabban!|4|Kérem, egy kicsit beszéljen lassabban!
Holnap / orvoshoz / megyek, / ezért korán / kelek.|4|`)
  .map(([t, level, alt]) => { const tiles = t.split(' / '), say = tiles.join(' '); return {key: say, level: +level, tiles, accept: [say, ...(alt ? alt.split(';') : [])], say}; });

const beturako = rows(`
k-é-z|✋|Öt ujj van rajta.|1
n-a-p|☀️|Nappal süt.|1
t-e-j|🥛|Fehér ital.|1
h-í-d|🌉|A folyó fölött vezet át.|1
f-e-j||Ezen van a hajunk.|1
s-ü-n|🦔|Tüskés állat.|1
k-u-ty-a|🐶|Ugat, és őrzi a házat.|2
t-o-r-t-a|🎂|Születésnapi sütemény.|2
v-i-r-á-g|🌼|Vázába tesszük.|2
k-a-n-á-l|🥄|Ezzel esszük a levest.|2
c-i-p-ő|👞|A lábunkra húzzuk.|2
k-ö-ny-v|📖|Olvassuk.|2
k-a-b-á-t|🧥|Hidegben ezt vesszük fel.|2
a-b-l-a-k|🪟|Kinézünk rajta.|2
te-le-fon|📱|Csörög, és felvesszük.|3
ka-la-pács|🔨|Ezzel verjük be a szöget.|3
e-ser-nyő|☂️|Esőben jó, ha nálunk van.|3
re-pü-lő|✈️|A levegőben utazunk rajta.|3
ke-rék-pár|🚲|Két kereke van, és pedálozni kell.|3
va-cso-ra||Este esszük.|3
pa-ra-di-csom|🍅|Piros zöldség, salátába is való.|4
cso-ko-lá-dé|🍫|Édes, barna, kakaóból készül.|4
pa-la-csin-ta|🥞|Serpenyőben sütjük, lekvárral is finom.|4
szü-le-tés-nap|🎂|Évente egyszer ünnepeljük, gyertyákkal.|4
ka-rá-csony-fa|🎄|Decemberben díszítjük fel.|4
hű-tő-szek-rény||Ebben hideg marad az étel.|4`)
  .map(([p, e, clue, level]) => { const tiles = p.split('-'), word = tiles.join(''); return {key: word, level: +level, word, tiles, clue, e, say: word}; });

// Hallás szerinti nehézség: a zöngésségben eltérő párokat (p–b) nehezebb megkülönböztetni, mint a több jegyben eltérőket (k–l).
const HALL = {'k–l': 1, 't–l': 1, 'a–á': 1, 'e–é': 1, 'a–o': 2, 'k–t': 2, 's–sz': 2, 'r–l': 2, 'o–ö': 2, 'ó–ő': 2, 'í–ű': 2, 'ú–ű': 3, 'm–n': 3, 't–d': 3, 'k–g': 3, 'p–b': 3, 's–zs': 3, 'f–v': 3, 'sz–z': 3};
const hallod = window.TARTALOM.pairs.flatMap(p => p.items.map(({a, b, ea, eb, ha, hb}) => ({key: `${a}-${b}`, level: HALL[p.contrast], contrast: p.contrast, a, b, ea, eb, ha, hb, say: [a, b]})));

const ritmus = rows(`
al-ma|🍎|1
ku-tya|🐶|1
ci-pő|👞|1
lám-pa|💡|1
vi-rág|🌼|1
tor-ta|🎂|1
te-le-fon|📱|2
re-pü-lő|✈️|2
e-ser-nyő|☂️|2
va-cso-ra|🍽️|2
ka-la-pács|🔨|2
Kö-szö-nöm!|💐|2
cso-ko-lá-dé|🍫|3
pa-ra-di-csom|🍅|3
Jó reg-gelt!|🌅|3
Jó ét-vá-gyat!|🍽️|3
Ké-rek vi-zet.|💧|3
Se-gíts, kér-lek!|🆘|3
Kö-szö-nöm szé-pen!|💐|4
Jó na-pot kí-vá-nok!|☀️|4
Ké-rek egy po-hár vi-zet.|💧|4
Hol van a te-le-fo-nom?|📱|4
Bol-dog szü-le-tés-na-pot!|🎂|4
Na-gyon sze-ret-lek.|❤️|4`)
  .map(([p, e, level]) => ({key: p.replace(/-/g, ''), level: +level, t: p.replace(/-/g, ''), e, beats: p.split(' ').flatMap(w => w.split('-').map((s, i) => [s.replace(/[.,!?]/g, ''), !i])), say: p.replace(/-/g, '')}));

window.JATEKOK2 = [
  game('memoria', 'Memória', '🃏', 265, 'Fordíts fel két kártyát, és keresd meg a párokat!', memoria),
  game('virag', 'Nyíló virág', '🌸', 330, 'Találd ki a szót betűnként! Minden jó betűre kinyílik egy szirom.', virag),
  game('kereszt', 'Kis keresztrejtvény', '✏️', 210, 'Olvasd el a meghatározást, és mondd ki a szót! A betűk maguktól beíródnak.', kereszt),
  game('talalos', 'Találós kérdések', '🤔', 45, 'Hallgasd meg a kérdést, és mondd ki a választ!', talalos),
  game('sorrend', 'Mi jön előbb?', '🪜', 150, 'Tedd sorrendbe a lépéseket!', sorrend),
  game('mondatrako', 'Mondatrakó', '🧱', 15, 'Rakd sorba a szavakat, aztán mondd ki a mondatot!', mondatrako),
  game('beturako', 'Szórakó', '🔤', 185, 'Rakd össze a szót a darabokból, aztán mondd ki!', beturako),
  game('hallod', 'Melyiket hallod?', '👂', 95, 'Hallgasd meg a szót, és koppints arra, amelyiket hallottad! Aztán mondd ki mindkettőt!', hallod),
  game('ritmus', 'Kopogós', '🥁', 290, 'Koppints minden szótagra, és közben mondd is!', ritmus),
];
})();
