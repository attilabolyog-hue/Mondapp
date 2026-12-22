// Monddapp – terápiás tartalom (2. adag). Sima script: <script src="tartalom.js"></script> → window.TARTALOM
// Nem ismétli a words.js szavait. Ellenőrzés: node cook/tools/check-content.mjs
//
// words    [{name, icon, hue, items:[{id, t, e, en, track:'szo', level}]}]          sor: magyar|emoji|angol|szint   (üres emoji = képet kíván)
// phrases  [{name, icon, hue, items:[{id, t, e, track:'kifejezes', level}]}]        sor: mondat|emoji|szint
// verbs    [{verb, e, en, level, qWho, qWhat, pairs:[{who, what, s}], full, wrong, items:[{id, t, e, track:'mondat', level}]}]
//          VNeST menete: ki? → mit? → rövid mondat (s) → bővített mondat (full: mikor, hol). wrong: képtelen mondat a „Lehetséges?” kérdéshez (jó válasz: nem).
//          A „ki?” és „mit?” kérdésre más ésszerű válasz is jó (Ki főz? – „a férjem”), ezért ott ne legyen „nem jó” visszajelzés.
// pairs    [{contrast, hard, items:[{id, a, b, ea, eb, ha, hb, level}]}]            minimális párok; ha/hb: rövid példa a jelentéshez; hard: k, t, l
// auto     {series:[{id,title,icon,level,items}], replies:[{id,say,accept,model,level}], proverbs|songs:[{id,start,end,accept,say,level}]}
// scripts  [{id, title, level, icon, intro, turns, outro}]                          a beszelgetes.js Talk osztályához
//          turn = {id, say, expect[], hint, model, reply, choices[], quiz?, on?}
//          expect: ['*'] = nyitott kérdés, bármely válasz jó.  reply: minden elfogadott válaszra illik, akkor is, ha koppintással ment tovább.
//          on (elhagyható): [{if:[szótövek], reply}] – melegebb, a válaszhoz illő reakció. A sorrend számít: az első illeszkedő nyer, a tagadás van elöl.
//          Használata: const reply = TARTALOM.react(turn, heard).  Szótő végén * = bármilyen toldalék (kávé* → kávét).
//          quiz: a choices közül csak egy jó.
//          FIGYELEM: a párbeszédekben elhangzó „Elestem!”, „Szédülök.” gyakorlás. Válasz közben ne menjen a segito.js understand() vészjelzésére.
// assistant   a segítő mondatai (lásd ott)
//
// SZINT: szavaknál a nyelv.js difficulty() értéke. Kifejezéseknél 1 = 2 szó, 2 = 3 szó, 3 = 4–5 szó, 4 = 6–9 szó.
(() => {
'use strict';
const lines = text => text.trim().split('\n').map(l => l.split('|'));
const kat = (name, icon, hue, text) => ({name, icon, hue, items: lines(text).map(([t, e, en, l]) => ({id: t, t, e, en, track: 'szo', level: +l}))});
const mond = (name, icon, hue, text) => ({name, icon, hue, items: lines(text).map(([t, e, l]) => ({id: t, t, e, track: 'kifejezes', level: +l}))});
const ige = (verb, e, en, level, qWhat, text, full, wrong, qWho = `Ki ${verb}?`) => {
  const pairs = lines(text).map(([who, what, s]) => ({who, what, s}));
  return {verb, e, en, level, qWho, qWhat, pairs, full, wrong, items: [...pairs.map(p => [p.s, level]), [full, level + 1]].map(([t, l]) => ({id: t, t, e, track: 'mondat', level: l}))};
};
const par = (contrast, hard, text) => ({contrast, hard, items: lines(text).map(([a, ea, ha, b, eb, hb, l]) => ({id: `p:${a}-${b}`, a, b, ea, eb, ha, hb, level: +l}))});

const words = [
kat('Orvos, gyógyulás', '🩺', 190, `
láz|🤒|fever|1
seb||wound|1
recept||medical prescription|2
injekció|💉|injection|4
tabletta|💊|tablets|3
kenőcs||tube of ointment|2
sebtapasz|🩹|sticking plaster|3
kötés||bandage|2
gipsz||plaster cast on an arm|1
mankó||crutches|2
járókeret||walking frame|3
kerekesszék|🦽|wheelchair|3
gyógytorna||physiotherapy|4
logopédus||speech therapist|3
rendelő||doctor's surgery|3
váróterem||waiting room|3
beutaló||medical referral|3
lelet||medical test result|2
műtét||surgery|2
röntgen||x-ray picture|3
nátha|🤧|cold, runny nose|2
köhögés||cough|2
fejfájás|🤕|headache|3
hasfájás||stomach ache|3
szédülés|😵|dizziness|2
allergia||allergy|4
vérnyomás||blood pressure measurement|3
vérvétel||blood test|3
lázmérő|🌡️|thermometer|3
szemcsepp||eye drops|2
vitamin||vitamin tablets|2
pulzus||pulse|2
fogorvos|🦷|dentist|3
masszázs|💆|massage|2
pihenés|😌|rest|2
időpont||appointment|3
kontroll||medical check-up|3`),
kat('Fürdőszoba', '🛁', 200, `
mosdó||washbasin|2
vécépapír|🧻|toilet paper|3
tusfürdő|🧴|shower gel|4
hajszárító||hair dryer|4
hajkefe||hairbrush|3
körömolló||nail scissors|3
csipesz||tweezers|2
parfüm||perfume|2
dezodor||deodorant|2
rúzs|💄|lipstick|1
vatta||cotton wool|2
lavór||washbowl|2
mosószer||washing powder|2
csat||hair clip|1`),
kat('Telefon, gépek', '📞', 215, `
hívás|📞|phone call|2
üzenet|💬|message|2
telefonszám||phone number|4
név||name|1
töltő||phone charger|2
képernyő||phone screen|3
kamera|🎥|camera|2
fülhallgató|🎧|earphones|4
távirányító||remote control|4
számítógép|💻|computer|3
nyomtató|🖨️|printer|3
internet|🌐|internet|4
konnektor|🔌|wall socket|3
kapcsoló||light switch|3
hangerő|🔊|volume|3
jelszó||password|2
videó|🎬|video|2
zene|🎵|music|1
hírek|🗞️|news|2
film|🎞️|film|1
gép||machine|1
ébresztőóra|⏰|alarm clock|4`),
kat('Bolt, pénz', '🛒', 120, `
pénztár||checkout|3
pénztáros||cashier|4
eladó||shop assistant|2
vásárló||customer|3
lista|📝|shopping list|2
számla|🧾|bill, receipt|2
ár|🏷️|price tag|1
akció||special offer|3
szatyor|🛍️|shopping bag|2
bevásárlókocsi|🛒|shopping trolley|4
forint||Hungarian forint coins|2
aprópénz|🪙|coins|4
bankjegy|💶|banknote|3
visszajáró||change given back|3
csomag|📦|parcel|2
pékség|🥖|bakery|2
hentes|🥩|butcher|2
zöldséges|🥦|greengrocer|4
cukrászda|🍰|pastry shop|4
sor||queue of people|1`),
kat('Érzések', '💗', 350, `
nyugodt|😌|calm|2
ideges|😬|nervous|2
büszke||proud|2
kíváncsi|🤔|curious|3
hálás||grateful|2
álmos|🥱|sleepy|2
bátor||brave|2
türelmes||patient|3
magányos||lonely|2
csalódott|😞|disappointed|2
meglepett|😲|surprised|3
izgatott|🤩|excited|3
kedves||kind|2
okos||clever|1
vicces|😆|funny|2
jókedvű|😄|in a good mood|3
öröm|😀|joy|1
harag|😡|anger|2
félelem|😨|fear|2
bánat|😔|sorrow|2
remény||hope|2
szeretet|❤️|love|2
barátság|🤝|friendship|3
mosoly|😊|smile|2
nevetés|😂|laughter|2
ölelés|🤗|hug|2
puszi|😘|kiss|1
béke|🕊️|peace|1
álom|💭|dream|1`),
kat('Hasznos szavak', '🗨️', 40, `
segítség|🆘|help|3
kérem|🙏|please|2
rendben|👌|all right|3
persze||of course|2
talán|🤷|maybe|2
biztos||sure|2
kész|✅|done|1
várj|✋|wait|1
gyere||come here|1
állj|🛑|stop|1
vigyázz|⚠️|be careful|2
együtt|👫|together|2
egyedül|🧍|alone|2
lassabban|🐢|more slowly|2
halkabban|🤫|more quietly|3
hangosabban|📢|louder|4
mindjárt||in a moment|4
sok||a lot|1
kevés||few|2
minden||everything|2
semmi||nothing|2
mindig||always|2
soha||never|1
fent|⬆️|up|1
lent|⬇️|down|1
kint||outside|1
bent||inside|1
jobbra|➡️|to the right|2
balra|⬅️|to the left|2
előre||forward|2
hátra||backward|2
közel||near|2
messze||far|1
nyitva||open|2
zárva||closed|2
foglalt||occupied|3
szabad||free, not occupied|2`),
kat('Otthon', '🛋️', 255, `
nappali|🛋️|living room|2
hálószoba|🛏️|bedroom|3
fürdőszoba|🛁|bathroom|4
előszoba||hallway|3
kamra||pantry|2
padlás||attic|2
udvar||yard|2
terasz||terrace|2
lift|🛗|lift|1
postaláda|📬|letterbox|4
kilincs||door handle|2
villany|💡|electric light|2
fűtés||heating|2
radiátor||radiator|3
kandalló||fireplace|3
redőny||window shutter|2
fogas||coat rack|2
matrac||mattress|2
lepedő||bed sheet|2
pléd||throw blanket|1
ágynemű||bedding|3
váza|🏺|vase|1
virágcserép|🪴|flower pot|4
bútor||furniture|2
lakat|🔒|padlock|2
kulcstartó||key ring|4
rongy||cleaning cloth|1
lapát||dustpan|2
felmosó||mop|3
szemét|🗑️|rubbish|2
kuka||waste bin|1`),
kat('Konyha, ételek', '🍲', 60, `
húsleves|🍲|meat soup|3
tükörtojás|🍳|fried egg|4
pirítós||toast|2
fasírt||meatballs|2
lecsó||pepper and tomato stew|1
galuska||small dumplings|3
sütemény|🍰|cake|2
csokoládé|🍫|chocolate bar|3
cukorka|🍬|sweets|3
müzli|🥣|muesli|2
mustár||mustard|2
majonéz||mayonnaise|2
tejszín||cream|2
fahéj||cinnamon|2
mazsola||raisins|2
mandula||almonds|3
perec|🥨|pretzel|2
szósz||sauce|1
zsír||lard|1
szóda||soda water|1
ásványvíz||mineral water|4
narancslé|🧃|orange juice|4
tejeskávé|☕|milky coffee|4
jégkocka|🧊|ice cube|4
zöldség|🥦|vegetables|3
gyümölcs|🍎|fruit|2
fakanál||wooden spoon|2
tepsi||baking tray|2
reszelő||grater|2
kötény||apron|2
mérleg|⚖️|kitchen scales|2
kávéfőző||coffee maker|3
teáskanna|🫖|teapot|4
mikró||microwave oven|2
szűrő||strainer|1
termosz||thermos flask|2
dugóhúzó||corkscrew|3`),
kat('Emberek', '👥', 320, `
szülő||parent|1
húgom||my younger sister|2
öcsém||my younger brother|1
bátyám||my older brother|2
rokon||relative|2
sógor||brother-in-law|2
sógornő||sister-in-law|3
unokahúg||niece|3
ikrek|👯|twins|2
kisfiú|👦|little boy|3
kislány|👧|little girl|2
ismerős||acquaintance|3
kolléga||colleague|2
főnök||boss|2
szerelő|🧑‍🔧|mechanic|2
villanyszerelő||electrician|4
asztalos||carpenter|3
pék||baker|1
festő|🧑‍🎨|painter|2
énekes|🧑‍🎤|singer|2
színész|🎭|actor|2
zenész|🎻|musician|2
író|✍️|writer|1
pilóta|🧑‍✈️|pilot|2
gyógyszerész||pharmacist|3
ápoló|🧑‍⚕️|nurse, carer|2
gondozó||caregiver|3`),
kat('Szabadidő, ünnep', '🎻', 25, `
séta|🚶|walk|1
kirándulás|🥾|hike|4
nyaralás|🏖️|summer holiday|2
úszás|🏊|swimming|1
foci|⚽|football|1
sakk|♟️|chess|1
kocka|🎲|dice|2
keresztrejtvény||crossword puzzle|4
mese||tale|1
vers||poem|1
vicc|😂|joke|1
regény|📖|novel|2
dal|🎶|song|1
tánc|💃|dance|1
zongora|🎹|piano|3
gitár|🎸|guitar|2
hegedű|🎻|violin|2
dob|🥁|drum|1
színház|🎭|theatre|2
mozi|🎦|cinema|1
múzeum|🏛️|museum|2
koncert||concert|3
strand|🏖️|beach|3
sátor|⛺|tent|2
fonal|🧶|yarn|2
lufi|🎈|balloon|1
csokor|💐|bouquet|2
meghívó|💌|invitation|3
névnap||name day|2
karácsonyfa|🎄|Christmas tree|4
szilveszter|🎆|New Year's Eve|4
tűzijáték|🎆|fireworks|3`),
kat('Kert, természet', '🌿', 140, `
napsütés|🌞|sunshine|3
hőség|🥵|heat|2
zápor|🌧️|rain shower|2
jégeső||hail|2
hullám|🌊|wave|2
part||shore|1
sziget|🏝️|island|2
barlang||cave|3
völgy||valley|1
ösvény||path|2
mag||seed|1
ásó||spade|1
gereblye||rake|3
locsolókanna||watering can|4
muskátli||geranium|4
ibolya||violet flower|2
levendula||lavender|4
margaréta|🌼|daisy|4
pipacs||poppy flower|2
fenyő|🌲|pine tree|1
tölgy||oak tree|1
kaktusz|🌵|cactus|2
rigó||blackbird|1
cinke||great tit bird|2
harkály||woodpecker|2
tücsök|🦗|cricket|2
csikó||foal|1
hörcsög|🐹|hamster|2
borz|🦡|badger|1
hód|🦫|beaver|1
vidra|🦦|otter|2
denevér|🦇|bat|2
bálna|🐳|whale|2
fóka|🦭|seal|1
pingvin|🐧|penguin|3
flamingó|🦩|flamingo|4
kenguru|🦘|kangaroo|3
panda|🐼|panda|2
koala|🐨|koala|2
polip|🐙|octopus|2`),
kat('Város, utazás', '🧳', 225, `
metró|🚇|underground train|2
repülőtér|🛫|airport|3
szálloda|🏨|hotel|2
bőrönd|🧳|suitcase|2
hátizsák|🎒|backpack|2
útlevél|🛂|passport|3
jogosítvány||driving licence|4
robogó|🛵|scooter|2
roller|🛴|kick scooter|2
kormány||steering wheel|2
járda||pavement|2
tér||town square|1
szökőkút|⛲|fountain|2
szobor|🗿|statue|2
torony|🗼|tower|2
kastély|🏰|castle|2
gyár|🏭|factory|1
hivatal||public office|2
könyvtár|📚|library|3
óvoda||kindergarten|2
uszoda|🏊|swimming pool|2
temető||cemetery|2
fodrászat|💈|hairdresser's shop|3
jelzőlámpa|🚦|traffic lights|4
kanyar||bend in the road|2`),
kat('Idő, hónapok', '🕰️', 280, `
délelőtt||morning, before noon|2
délután||afternoon|2
hajnal|🌄|dawn|2
éjfél|🕛|midnight|2
hétvége||weekend|3
holnapután||the day after tomorrow|4
tegnapelőtt||the day before yesterday|4
tavaly||last year|2
jövőre||next year|2
január||January|2
február||February|3
március||March|3
április||April|3
május||May|2
június||June|2
július||July|2
augusztus||August|4
szeptember||September|4
október||October|3
november||November|3
december||December|3`),
kat('Mit csinál?', '🧑‍🍳', 30, `
süt||baking|1
vág|🔪|cutting|1
kever|🥣|stirring|2
tölt||pouring|1
hámoz||peeling|2
terít||setting the table|2
mosogat||washing dishes|2
vasal||ironing|2
locsol||watering|2
ültet||planting|2
rajzol|🖍️|drawing|2
fest|🎨|painting|1
varr|🪡|sewing|1
javít|🔧|repairing|2
épít|🧱|building|1
keres|🔍|searching|2
talál||finding|2
hív|📞|calling|1
kérdez|❓|asking a question|2
válaszol||answering|2
köszön|👋|greeting|2
tanul|📚|studying|2
számol|🔢|counting|2
gyakorol||practising|2
emlékszik||remembering|4
fizet|💳|paying|2
utazik|🧳|travelling|2
indul|🛫|departing|2
érkezik|🛬|arriving|3
siet||hurrying|1
felkel||getting up|2
lefekszik|🛌|going to bed|3
biciklizik|🚴|cycling|4
horgászik|🎣|fishing|3
kirándul|🥾|hiking|3
tapsol|👏|clapping|2
integet|👋|waving|3
bólint||nodding|2
köhög||coughing|2
tüsszent|🤧|sneezing|2
húz||pulling|1
tol||pushing|1
emel||lifting|1
örül|😄|being glad|1
esik||falling|1`),
kat('Milyen?', '🔶', 90, `
puha||soft|1
kemény||hard|2
száraz||dry|2
vizes|💦|wet|2
friss||fresh|2
világos|🔆|light, bright|2
sötét|🌑|dark|2
drága|💎|expensive|2
olcsó||cheap|2
széles||wide|2
keskeny||narrow|2
vastag||thick|2
vékony||thin|2
mély||deep|1
kerek|⚪|round|2
éles|🔪|sharp|1
színes|🌈|colourful|2
csípős|🌶️|spicy|2
langyos||lukewarm|2
hűvös||chilly|2
kényelmes||comfortable|3
érdekes||interesting|3
fontos|❗|important|2
egyszerű||simple|3
egészséges|🥗|healthy|4
veszélyes|⚠️|dangerous|2
törött||broken|2`),
];

const phrases = [
mond('Otthon', '🏠', 255, `
Gyere ide!|👋|1
Hol vagy?|🔍|1
Kapcsold be!|💡|1
Nyisd ki!|🚪|1
Hol a kulcs?|🔑|2
Add ide, kérlek!|🤲|2
Fázom egy kicsit.|🥶|2
Kérem a takarót.||2
Nyisd ki az ablakot!||3
Kapcsold le a villanyt!|💡|3
Nem találom a szemüvegemet.|👓|3
Lefekszem egy kicsit pihenni.|🛌|3
Légy szíves, hozd be a postát!|📬|4
Segíts, kérlek, felvenni a meleg kabátomat!|🧥|4
Csukd be az ajtót, mert hideg van!|🚪|4
Ma délután rendet rakok a szobában.|🧹|4`),
mond('Evés, ivás', '🍽️', 60, `
Kérek teát.|🍵|1
Kérek levest.|🍲|1
Kérek sót.|🧂|1
Jó étvágyat!|🍽️|1
Kérek egy kanalat.|🥄|2
Kérek egy szalvétát.||2
Nagyon finom volt.|😋|2
Még kérek egyet.|☝️|2
Kérek egy pohár vizet.|💧|3
Túl forró ez a leves.|♨️|3
Köszönöm, nem kérek többet.|✋|3
Kérek egy szelet kenyeret.|🍞|3
Reggelire vajas kenyeret kérek egy kávéval.|☕|4
Ma szívesen ennék egy jó húslevest.|🍲|4
Kérlek, vágd fel nekem a húst!|🥩|4
Cukor nélkül, sok tejjel kérem a kávét.|☕|4`),
mond('Orvosnál', '🩺', 190, `
Itt fáj.|👉|1
Rosszul vagyok.|🤢|1
Jobban vagyok.|🙂|1
Lázas vagyok.|🤒|1
Fáj a hátam.||2
Fáj a torkom.||2
Szédülök egy kicsit.|😵|2
Nem tudok aludni.|🌙|2
Tegnap óta fáj a fejem.|🤕|3
Mikor vegyem be a gyógyszert?|💊|3
Beszéljen egy kicsit lassabban, kérem!|🐢|3
Kérem, írja fel a gyógyszert!|📝|3
Reggel óta nem érzem jól magam.|🤒|4
Időpontot szeretnék kérni a jövő hétre.|📅|4
Kérem, írja le, hogyan szedjem a gyógyszert!|💊|4
A betegségem óta lassabban beszélek, kérem, várjon!|🗣️|4`),
mond('Család', '👪', 320, `
Hiányzol nekem.|❤️|1
Gyere haza!|🏠|1
Ölelj meg!|🤗|1
Vigyázz magadra!|❤️|1
Nagyon szeretlek titeket.|❤️|2
Büszke vagyok rád.|😊|2
Örülök, hogy jöttél.|🤗|2
Hogy van mindenki?|👪|2
Mi újság a munkában?|💼|3
Mikor jössz haza ma?|🏠|3
Hogy vannak a gyerekek?|🧒|3
Gyertek el hozzám vasárnap ebédre!|🍽️|3
Köszönöm, hogy mindennap ennyit segítesz nekem.|💐|4
Nagyon jó volt veled beszélgetni ma délután.|💬|4
Mesélj, mi történt veled ma a munkában!|💼|4
Este, ha hazaértél, hívj fel, kérlek!|📞|4`),
mond('Telefon', '📞', 215, `
Halló, tessék!|📞|1
Ki beszél?|❓|1
Jól hallak.|👂|1
Később visszahívlak.|📞|1
Hívj vissza, kérlek!|📞|2
Nem hallak jól.|👂|2
Kivel beszélek, kérem?|❓|2
Itthon vagyok, gyere!|🏠|2
Most nem tudok beszélni.|✋|3
Beszélj egy kicsit hangosabban!|📢|3
Várj, hozok egy tollat!|🖊️|3
Rossz számot hívott, sajnálom.|📵|3
Nehezen beszélek, kérem, legyen egy kicsit türelmes!|🗣️|4
Kérem, mondja el még egyszer, lassan!|🔁|4
Lemerült a telefonom, ezért nem tudtalak hívni.|🔋|4
Este hat óra után otthon vagyok.|🏠|4`),
mond('Boltban', '🛒', 120, `
Mennyibe kerül?|💰|1
Kártyával fizetek.|💳|1
Készpénzzel fizetek.|💵|1
Kérek szatyrot.|🛍️|1
Kérek egy kenyeret.|🍞|2
Kérek tíz tojást.|🥚|2
Hol a tej?|🥛|2
Ez túl drága.|💎|2
Kérek egy kiló almát.|🍎|3
Kérek húsz deka sonkát.||3
Hol találom a kenyeret?|🍞|3
Köszönöm, csak ennyi lesz.|👌|3
Elnézést, segítene levenni azt a dobozt?|📦|4
Ezt a pulóvert egy számmal nagyobban kérem.||4
Nem működik a kártyám, inkább készpénzzel fizetek.|💵|4
Kérek egy szatyrot, mert otthon hagytam a táskámat.|🛍️|4`),
mond('Érzések', '💗', 350, `
Boldog vagyok.|😊|1
Szomorú vagyok.|😢|1
Mérges vagyok.|😠|1
Álmos vagyok.|🥱|1
Nagyon hiányoztok nekem.|❤️|2
Ma jókedvem van.|😄|2
Kicsit elfáradtam ma.|😴|2
Nincs semmi baj.|👌|2
Örülök, hogy itt vagy.|🤗|3
Hálás vagyok a segítségért.|💐|3
Félek a holnapi vizsgálattól.|😨|3
Ma egy kicsit szomorú vagyok.|😔|3
Dühös vagyok, mert nem jut eszembe a szó.|😠|4
Jólesett, hogy ma ilyen sokat beszélgettünk.|💬|4
Néha nehéz, de mindennap egy kicsit jobb.|🌤️|4
Szeretnék most egy kicsit egyedül lenni, kérlek.|🧍|4`),
mond('Segítségkérés', '🆘', 5, `
Segítsen, kérem!|🆘|1
Nem értem.|🤷|1
Lassabban, kérem!|🐢|1
Még egyszer!|🔁|1
Várj egy kicsit!|✋|2
Nem jut eszembe.|💭|2
Tudnál segíteni nekem?|🤝|2
Hívd a mentőket!|🚑|2
Mutasd meg, hogy kell!|👉|3
Hívjon, kérem, egy orvost!|🧑‍⚕️|3
Elestem, segíts felállni, kérlek!|🆘|3
Nem tudom kinyitni az üveget.||3
Tudom, mit akarok mondani, csak adj időt!|⏳|4
Elnézést, meg tudná mutatni, merre van a mosdó?|🚻|4
Nagy baj van, kérem, hívják a mentőket!|🚑|4
Úgy kérdezz, hogy igennel vagy nemmel felelhessek!|❓|4`),
];

// VNeST: ki + mit + ige.
const verbs = [
ige('eszik', '🍽️', 'eating', 1, 'Mit eszik?', `
a gyerek|almát|A gyerek almát eszik.
a nyúl|répát|A nyúl répát eszik.
a nagypapa|levest|A nagypapa levest eszik.`,
  'A nagypapa délben levest eszik a konyhában.', 'A szék almát eszik.'),
ige('iszik', '🥤', 'drinking', 1, 'Mit iszik?', `
a baba|tejet|A baba tejet iszik.
anya|kávét|Anya kávét iszik.
a macska|vizet|A macska vizet iszik.`,
  'Anya reggel kávét iszik az erkélyen.', 'Az autó kávét iszik.'),
ige('főz', '🧑‍🍳', 'cooking', 1, 'Mit főz?', `
a szakács|levest|A szakács levest főz.
a nagymama|lekvárt|A nagymama lekvárt főz.
apa|teát|Apa teát főz.`,
  'A nagymama nyáron lekvárt főz a konyhában.', 'A kutya levest főz.'),
ige('süt', '🍞', 'baking', 1, 'Mit süt?', `
a pék|kenyeret|A pék kenyeret süt.
a nagymama|palacsintát|A nagymama palacsintát süt.
apa|húst|Apa húst süt.`,
  'A pék hajnalban kenyeret süt a pékségben.', 'A hal kenyeret süt.'),
ige('ad', '🤲', 'giving', 1, 'Mit ad?', `
a tehén|tejet|A tehén tejet ad.
az ápoló|gyógyszert|Az ápoló gyógyszert ad.
a nagymama|puszit|A nagymama puszit ad.`,
  'Az ápoló este gyógyszert ad a betegnek.', 'A szék gyógyszert ad.', 'Ki ad valamit?'),
ige('kér', '🙏', 'asking for something', 1, 'Mit kér?', `
a beteg|vizet|A beteg vizet kér.
a gyerek|fagyit|A gyerek fagyit kér.
a vendég|kávét|A vendég kávét kér.`,
  'A gyerek délután fagyit kér a cukrászdában.', 'A lámpa vizet kér.'),
ige('vesz', '🛒', 'buying', 1, 'Mit vesz?', `
anya|kenyeret|Anya kenyeret vesz.
a nagypapa|újságot|A nagypapa újságot vesz.
a lány|ruhát|A lány ruhát vesz.`,
  'Anya reggel kenyeret vesz a boltban.', 'A macska ruhát vesz.'),
ige('hoz', '📬', 'bringing', 1, 'Mit hoz?', `
a postás|levelet|A postás levelet hoz.
a pincér|levest|A pincér levest hoz.
a vendég|virágot|A vendég virágot hoz.`,
  'A vendég vasárnap virágot hoz a nagymamának.', 'Az asztal levelet hoz.'),
ige('visz', '🚚', 'carrying away', 2, 'Kit vagy mit visz?', `
a mentő|beteget|A mentő beteget visz.
a fiú|táskát|A fiú táskát visz.
a teherautó|bútort|A teherautó bútort visz.`,
  'A mentő éjjel beteget visz a kórházba.', 'A kanál beteget visz.', 'Ki vagy mi visz?'),
ige('mos', '🧼', 'washing', 1, 'Mit mos?', `
anya|ruhát|Anya ruhát mos.
apa|autót|Apa autót mos.
a gyerek|fogat|A gyerek fogat mos.`,
  'A gyerek este fogat mos a fürdőszobában.', 'A torta ruhát mos.'),
ige('vág', '🔪', 'cutting', 1, 'Mit vág?', `
a hentes|húst|A hentes húst vág.
a fodrász|hajat|A fodrász hajat vág.
a nagypapa|fát|A nagypapa fát vág.`,
  'A nagypapa ősszel fát vág az udvaron.', 'A párna fát vág.'),
ige('néz', '📺', 'watching', 1, 'Mit néz?', `
anya|filmet|Anya filmet néz.
a nagypapa|meccset|A nagypapa meccset néz.
a gyerek|mesét|A gyerek mesét néz.`,
  'A nagypapa este meccset néz a tévében.', 'A kenyér filmet néz.'),
ige('ír', '✍️', 'writing', 1, 'Mit ír?', `
az orvos|receptet|Az orvos receptet ír.
a gyerek|leckét|A gyerek leckét ír.
az író|könyvet|Az író könyvet ír.`,
  'Az orvos délelőtt receptet ír a rendelőben.', 'A cipő levelet ír.'),
ige('olvas', '📖', 'reading', 2, 'Mit olvas?', `
apa|újságot|Apa újságot olvas.
a tanár|könyvet|A tanár könyvet olvas.
a nagymama|receptet|A nagymama receptet olvas.`,
  'Apa reggel újságot olvas a konyhában.', 'A ló újságot olvas.'),
ige('hallgat', '🎧', 'listening to', 2, 'Mit hallgat?', `
a lány|zenét|A lány zenét hallgat.
a nagymama|rádiót|A nagymama rádiót hallgat.
a sofőr|híreket|A sofőr híreket hallgat.`,
  'A nagymama reggel rádiót hallgat a konyhában.', 'A fazék zenét hallgat.'),
ige('vezet', '🚗', 'driving', 2, 'Mit vezet?', `
a sofőr|buszt|A sofőr buszt vezet.
apa|autót|Apa autót vezet.
a pilóta|repülőt|A pilóta repülőt vezet.`,
  'A sofőr reggel buszt vezet a városban.', 'A tehén autót vezet.'),
ige('javít', '🔧', 'repairing', 2, 'Mit javít?', `
a szerelő|autót|A szerelő autót javít.
a cipész|cipőt|A cipész cipőt javít.
az órás|órát|Az órás órát javít.`,
  'A szerelő délelőtt autót javít a műhelyben.', 'Az alma autót javít.'),
ige('fest', '🎨', 'painting', 2, 'Mit fest?', `
a festő|képet|A festő képet fest.
apa|kerítést|Apa kerítést fest.
a gyerek|tojást|A gyerek tojást fest.`,
  'A gyerek húsvétkor tojást fest a konyhában.', 'A hal kerítést fest.'),
ige('varr', '🪡', 'sewing', 2, 'Mit varr?', `
a nagymama|gombot|A nagymama gombot varr.
a varrónő|ruhát|A varrónő ruhát varr.
az orvos|sebet|Az orvos sebet varr.`,
  'A nagymama este gombot varr a nappaliban.', 'A fagyi ruhát varr.'),
ige('ültet', '🌱', 'planting', 2, 'Mit ültet?', `
a kertész|rózsát|A kertész rózsát ültet.
a nagypapa|fát|A nagypapa fát ültet.
anya|paprikát|Anya paprikát ültet.`,
  'A nagypapa tavasszal fát ültet a kertben.', 'A kályha rózsát ültet.'),
ige('szed', '🌸', 'picking', 2, 'Mit szed?', `
a lány|virágot|A lány virágot szed.
a nagymama|meggyet|A nagymama meggyet szed.
a nagypapa|gombát|A nagypapa gombát szed.`,
  'A nagypapa ősszel gombát szed az erdőben.', 'A fotel virágot szed.'),
ige('etet', '🐦', 'feeding', 2, 'Kit vagy mit etet?', `
a néni|galambokat|A néni galambokat etet.
az anya|kisbabát|Az anya kisbabát etet.
a gazda|disznókat|A gazda disznókat etet.`,
  'A néni délelőtt galambokat etet a parkban.', 'A bögre galambokat etet.'),
ige('mér', '🌡️', 'measuring', 3, 'Mit mér?', `
az ápoló|lázat|Az ápoló lázat mér.
az eladó|sajtot|Az eladó sajtot mér.
az orvos|vérnyomást|Az orvos vérnyomást mér.`,
  'Az ápoló reggel lázat mér a kórházban.', 'A béka lázat mér.'),
ige('húz', '🛷', 'pulling', 2, 'Mit húz?', `
a ló|szekeret|A ló szekeret húz.
a gyerek|szánkót|A gyerek szánkót húz.
a traktor|pótkocsit|A traktor pótkocsit húz.`,
  'A gyerek télen szánkót húz a hóban.', 'A könyv szánkót húz.', 'Ki vagy mi húz?'),
ige('tol', '🛒', 'pushing', 3, 'Mit tol?', `
az anya|babakocsit|Az anya babakocsit tol.
az ápoló|kerekesszéket|Az ápoló kerekesszéket tol.
a vásárló|bevásárlókocsit|A vásárló bevásárlókocsit tol.`,
  'Az anya délután babakocsit tol a parkban.', 'A tojás babakocsit tol.'),
ige('épít', '🧱', 'building', 3, 'Mit épít?', `
a kőműves|házat|A kőműves házat épít.
a gólya|fészket|A gólya fészket épít.
a gyerek|homokvárat|A gyerek homokvárat épít.`,
  'A gyerek nyáron homokvárat épít a parton.', 'A szappan házat épít.'),
ige('tanul', '📚', 'learning', 3, 'Mit tanul?', `
a diák|verset|A diák verset tanul.
a színész|szerepet|A színész szerepet tanul.
a fiú|matematikát|A fiú matematikát tanul.`,
  'A diák délután verset tanul az iskolában.', 'A körte verset tanul.'),
ige('hív', '📞', 'calling', 3, 'Kit vagy mit hív?', `
a beteg|orvost|A beteg orvost hív.
a nagymama|taxit|A nagymama taxit hív.
a szomszéd|tűzoltókat|A szomszéd tűzoltókat hív.`,
  'A nagymama este taxit hív a színház elé.', 'A cipő taxit hív.'),
ige('küld', '✉️', 'sending', 3, 'Mit küld?', `
anya|üzenetet|Anya üzenetet küld.
a barátnőm|képeslapot|A barátnőm képeslapot küld.
a bolt|csomagot|A bolt csomagot küld.`,
  'A barátnőm nyáron képeslapot küld a Balatonról.', 'A hagyma csomagot küld.', 'Ki vagy mi küld?'),
ige('rajzol', '🖍️', 'drawing', 3, 'Mit rajzol?', `
a gyerek|házat|A gyerek házat rajzol.
a tanár|térképet|A tanár térképet rajzol.
a lány|virágot|A lány virágot rajzol.`,
  'A gyerek délelőtt házat rajzol az óvodában.', 'A kanapé virágot rajzol.'),
ige('énekel', '🎤', 'singing', 3, 'Mit énekel?', `
a kórus|népdalt|A kórus népdalt énekel.
a nagymama|altatót|A nagymama altatót énekel.
az énekes|slágert|Az énekes slágert énekel.`,
  'A nagymama este altatót énekel a babának.', 'A villa altatót énekel.'),
];

// Sor: a|emoji|szókapcsolat|b|emoji|szókapcsolat|szint.  A két szó pontosan egy hangban különbözik. hard: a k, t, l hangokat érinti.
const pairs = [
par('k–t', true, `
kép|🖼️|szép kép|tép|📄|papírt tép|1
kér|🙏|vizet kér|tér|⛲|széles tér|1
kör|⚪|kerek kör|tör|🔨|diót tör|1
kő|🪨|nehéz kő|tő|🌱|egy tő szőlő|1
kék|🟦|kék ég|két|2️⃣|két alma|1
csak|☝️|csak egy|csat||hajba való csat|1
szék|🪑|kényelmes szék|szét||szét, darabokra|1
köröm|💅|hosszú köröm|töröm|🔨|a diót töröm|1
költ|💸|sok pénzt költ|tölt||vizet tölt|2`),
par('t–l', true, `
tó|🏞️|mély tó|ló|🐴|barna ló|1
tép|📄|papírt tép|lép|👣|nagyot lép|1
tök|🎃|sárga tök|lök||arrébb lök|1
hat|6️⃣|öt, hat, hét|hal|🐟|úszik a hal|1
üt|🥁|dobot üt|ül|🪑|széken ül|1
tesz||asztalra tesz|lesz||holnap jó idő lesz|1
tánc|💃|vidám tánc|lánc|📿|vastag lánc|2`),
par('k–l', true, `
kép|🖼️|szép kép|lép|👣|nagyot lép|1
kap|🎁|ajándékot kap|lap|📄|üres lap|1
szék|🪑|kényelmes szék|szél|💨|fúj a szél|1
nyak|🧣|hosszú nyak|nyal|🍦|fagyit nyal|1
fék||jó a fék|fél||fél kiló|1
csak|☝️|csak egy|csal||kártyában csal|1
kopott||régi, kopott cipő|lopott||lopott pénz|1`),
par('r–l', true, `
rámpa|♿|meredek rámpa|lámpa|💡|ég a lámpa|2
ráz||fát ráz|láz|🤒|magas láz|1
rakás||egy rakás kő|lakás|🏢|szép lakás|1
sár||cipőn a sár|sál|🧣|meleg sál|1
tér|⛲|széles tér|tél|⛄|hideg tél|1
dér|❄️|reggeli dér|dél|🕛|pontosan dél|1
bár|🍸|éjszakai bár|bál|💃|farsangi bál|1
szór|🧂|sót szór|szól|🔔|szól a csengő|1`),
par('t–d', true, `
tél|⛄|hideg tél|dél|🕛|pontosan dél|1
tér|⛲|széles tér|dér|❄️|reggeli dér|1`),
par('k–g', true, `
kép|🖼️|szép kép|gép|⚙️|zajos gép|1
rák|🦀|piros rák|rág||csontot rág|1
fok|🌡️|húsz fok|fog|🦷|fáj a fog|1`),
par('p–b', false, `
por|🧹|az asztalon por|bor|🍷|vörös bor|1
pók|🕷️|nyolclábú pók|bók|💐|kedves bók|1
pár|🧦|egy pár zokni|bár|🍸|éjszakai bár|1
pont|⚫|a mondat végén pont|bont|📦|csomagot bont|2
panda|🐼|fekete-fehér panda|banda||vidám banda|2`),
par('s–sz', false, `
só|🧂|fehér só|szó|💬|rövid szó|1
kés|🔪|éles kés|kész|✅|kész az ebéd|1
hús|🥩|sült hús|húsz|🔢|tíz, húsz, harminc|1
sín|🛤️|a vonat alatt sín|szín|🎨|élénk szín|1
sál|🧣|meleg sál|szál|🧵|egy szál cérna|1
rés||szűk rés|rész|🧩|második rész|1`),
par('sz–z', false, `
húsz|🔢|tíz, húsz, harminc|húz|🛷|szánkót húz|1
ősz|🍂|esős ősz|őz|🦌|erdei őz|1
kész|✅|kész az ebéd|kéz|✋|tiszta kéz|1
szár|🌱|virág, levél, szár|zár|🔒|erős zár|1`),
par('s–zs', false, `
seb|🩹|gyógyuló seb|zseb|👖|mély zseb|1
sír|😢|könnyezik, sír|zsír||kenyér és zsír|1`),
par('f–v', false, `
fonat||hosszú fonat|vonat|🚆|gyors vonat|1
fonal|🧶|piros fonal|vonal|➖|egyenes vonal|1`),
par('m–n', false, `
méz|🍯|édes méz|néz|👀|messzire néz|1
szám|🔢|páros szám|szán|🛷|ló húzta szán|1`),
par('o–ö', false, `
sor|👫|hosszú sor|sör|🍺|hideg sör|1
kor|🎂|szép kor|kör|⚪|kerek kör|1
tok|👓|kemény tok|tök|🎃|sárga tök|1`),
par('ó–ő', false, `
hó|❄️|fehér hó|hő|🔥|nagy hő|1
ló|🐴|barna ló|lő|🎯|célba lő|1`),
par('ú–ű', false, `
szúr|🌵|a tüske szúr|szűr|🍵|teát szűr|1
túr||a földben túr|tűr||sokat tűr|1`),
par('a–á', false, `
hat|6️⃣|öt, hat, hét|hát|🎒|széles hát|1
agy|🧠|az emberi agy|ágy|🛏️|puha ágy|1
kar|💪|erős kar|kár||nagy kár|1
bab||főtt bab|báb||mesebeli báb|1`),
par('e–é', false, `
kerek|⚪|kerek asztal|kerék||gurul a kerék|1
fel|⬆️|fel a lépcsőn|fél||fél kiló|1`),
par('í–ű', false, `
tíz|🔟|kilenc, tíz|tűz|🔥|forró tűz|1`),
par('a–o', false, `
hal|🐟|úszik a hal|hol|❓|hol van|1
lap|📄|üres lap|lop|🕵️|pénzt lop|1`),
];

const auto = {
  // Közös számolás, felsorolás. A segítő kezdi, együtt mondják, aztán egyedül. A számjegyet a nyelv.js norm() írja szóvá.
  series: [
    {id: 'szam1', title: 'Számolás 1-től 10-ig', icon: '🔢', level: 1, items: 'egy kettő három négy öt hat hét nyolc kilenc tíz'},
    {id: 'napok', title: 'A hét napjai', icon: '📅', level: 1, items: 'hétfő kedd szerda csütörtök péntek szombat vasárnap'},
    {id: 'szam2', title: 'Számolás 11-től 20-ig', icon: '🔢', level: 2, items: 'tizenegy tizenkettő tizenhárom tizennégy tizenöt tizenhat tizenhét tizennyolc tizenkilenc húsz'},
    {id: 'evszak', title: 'Az évszakok', icon: '🍂', level: 1, items: 'tavasz nyár ősz tél'},
    {id: 'napszak', title: 'Egy nap részei', icon: '🌅', level: 2, items: 'reggel délelőtt dél délután este éjjel'},
    {id: 'honapok', title: 'A hónapok', icon: '🗓️', level: 3, items: 'január február március április május június július augusztus szeptember október november december'},
    {id: 'vissza', title: 'Visszaszámolás', icon: '🚀', level: 3, items: 'tíz kilenc nyolc hét hat öt négy három kettő egy'},
    {id: 'tizesek', title: 'Számolás tízesével', icon: '🔟', level: 3, items: 'tíz húsz harminc negyven ötven hatvan hetven nyolcvan kilencven száz'},
  ].map(s => ({...s, items: s.items.split(' ')})),

  // Sor: amit a segítő mond|elfogadott válaszok (pontosvesszővel; az első a minta)|szint
  replies: lines(`
Szia!|Szia!;Szervusz!;Helló!|1
Jó reggelt!|Jó reggelt!;Jó reggelt kívánok!|1
Jó napot!|Jó napot!;Jó napot kívánok!|1
Jó estét!|Jó estét!;Jó estét kívánok!|1
Jó éjszakát!|Jó éjszakát!;Szép álmokat!;Jó éjt!|1
Viszontlátásra!|Viszontlátásra!;Viszlát!|2
Hogy vagy?|Köszönöm, jól.;Jól vagyok.;Megvagyok.|1
Köszönöm!|Szívesen!;Nincs mit!;Máskor is!|1
Köszönöm szépen!|Szívesen!;Nagyon szívesen!;Nincs mit!|2
Jó étvágyat!|Köszönöm!;Köszönöm, neked is!;Jó étvágyat!|2
Egészségedre!|Egészségedre!;Köszönöm!|2
Boldog születésnapot!|Köszönöm!;Köszönöm szépen!|2
Bocsánat!|Semmi baj!;Nem történt semmi!;Nincs semmi baj!|2
Jobbulást!|Köszönöm!;Köszönöm szépen!|2
Kellemes ünnepeket!|Köszönöm, viszont!;Kellemes ünnepeket!;Köszönöm!|3
Boldog új évet!|Boldog új évet!;Köszönöm, viszont!;Köszönöm!|2
Szép napot kívánok!|Köszönöm, önnek is!;Szép napot!;Köszönöm!|3
Halló!|Halló!;Halló, tessék!;Tessék!|1`).map(([say, a, l]) => ({id: 'v:' + say, say, accept: a.split(';'), model: a.split(';')[0], level: +l})),

  // Közmondás, szólás: eleje|befejezés|más elfogadható befejezés (pontosvesszővel)|szint
  proverbs: lines(`
Jobb későn, mint|soha||1
Minden jó, ha a vége|jó||1
Aki mer, az|nyer||1
Ki mint vet, úgy|arat||1
Két szem többet lát, mint|egy||1
Kéz kezet|mos||1
A jó pap is holtig|tanul||1
Rossz pénz nem vész|el||1
Mindenütt jó, de legjobb|otthon||1
Jó munkához idő|kell||1
Hamar munka ritkán|jó||1
Aki másnak vermet ás, maga esik|bele||2
Több nap, mint|kolbász||2
Amit ma megtehetsz, ne halaszd|holnapra||2
Éhes disznó makkal|álmodik||2
Lassú víz partot|mos||1
Vak tyúk is talál|szemet||1
Kutyából nem lesz|szalonna||2
Evés közben jön meg az|étvágy||2
Az alma nem esik messze a|fájától|fától|2
Nem zörög a haraszt, ha a szél nem|fújja|fúj;fújja azt|2
Nagy fának nagy az|árnyéka||3
Olcsó húsnak híg a|leve||2
Segíts magadon, az Isten is|megsegít||3
Egyszer volt Budán|kutyavásár||3
Akinek nem inge, ne vegye|magára||3
Madarat tolláról, embert|barátjáról||3
Bagoly mondja verébnek, hogy|nagyfejű|nagy fejű|3
Nézd meg az anyját, vedd el a|lányát||2
Jó bornak nem kell|cégér||2`).map(([start, end, alt, l]) => ({id: 'k:' + start, start, end, accept: [end, ...(alt ? alt.split(';') : [])], say: `${start} ${end}.`, level: +l})),

  // Hagyományos népdal- és mondókakezdetek (népi, közkincs): eleje|befejezés|fajta|szint
  songs: lines(`
Süss fel, nap, fényes|nap|mondóka|1
Boci, boci tarka, se füle, se|farka|gyermekdal|2
Tavaszi szél vizet|áraszt|népdal|2
Hull a szilva a|fáról|népdal|1
Érik a szőlő, hajlik a|vessző|népdal|1
Megy a gőzös, megy a gőzös|Kanizsára|népdal|3
Hej, Dunáról fúj a|szél|népdal|1
A csitári hegyek alatt régen leesett a|hó|népdal|1
Kis kece lányom, fehérbe|vagyon|népdal|1
Erdő, erdő, erdő, marosszéki kerek|erdő|népdal|2
Csip-csip csóka, vak|varjúcska|mondóka|3
Bújj, bújj, zöld ág, zöld|levelecske|gyermekdal|4
Lánc, lánc, eszterlánc, eszterlánci|cérna|gyermekdal|2
Egy, megérett a|meggy|mondóka|1
Tente, baba, tente, itt van már az|este|altató|2
Zöld erdőben jártam, kék ibolyát|láttam|locsolóvers|1
Kiskarácsony, nagykarácsony, kisült-e már a|kalácsom|karácsonyi|2
Mennyből az|angyal|karácsonyi|2`).map(([start, end, kind, l]) => ({id: 'd:' + start, start, end, accept: [end], say: `${start} ${end}.`, kind, level: +l})),
};

// ---------- Párbeszédek ----------
const scripts = [
{id: 'igen-nem', title: 'Igen vagy nem?', level: 1, icon: '✅',
 intro: 'Kérdezek, te pedig igennel vagy nemmel felelsz. Ráérünk.',
 turns: [
  {id: 'k1', say: 'A cukor édes?', quiz: true, expect: ['igen', 'édes'], hint: 'I…', model: 'Igen.', reply: 'Igen, a cukor édes.', choices: ['Igen.', 'Nem.']},
  {id: 'k2', say: 'A hal a fán lakik?', quiz: true, expect: ['nem', 'vízben'], hint: 'Ne…', model: 'Nem.', reply: 'Nem bizony, a hal a vízben él.', choices: ['Igen.', 'Nem.']},
  {id: 'k3', say: 'Télen szokott havazni?', quiz: true, expect: ['igen', 'szokott'], hint: 'I…', model: 'Igen.', reply: 'Igen, télen eshet a hó.', choices: ['Igen.', 'Nem.']},
  {id: 'k4', say: 'A macska ugat?', quiz: true, expect: ['nem', 'nyávog'], hint: 'Ne…', model: 'Nem.', reply: 'Nem, a macska nyávog.', choices: ['Igen.', 'Nem.']},
  {id: 'k5', say: 'Beszélgessünk máskor is?', expect: ['igen', 'persze', 'jó', 'szívesen', 'beszélgessünk', 'nem'], hint: 'I…', model: 'Igen.', reply: 'Rendben.', choices: ['Igen.', 'Nem.'],
   on: [{if: ['nem'], reply: 'Rendben. Te döntöd el, mikor.'}, {if: ['igen', 'persze', 'jó', 'szívesen'], reply: 'Örülök neki.'}]}],
 outro: 'Köszönöm a válaszaidat!'},

{id: 'koszones', title: 'Köszönés', level: 1, icon: '👋',
 intro: 'Beszélgessünk egy kicsit! Nem kell sietni.',
 turns: [
  {id: 'szia', say: 'Szia! Köszönj nekem te is!', expect: ['szia', 'sziasztok', 'szervusz', 'szervusztok', 'helló', 'hello', 'jó napot', 'jó reggelt', 'jó estét', 'csókolom', 'üdvözlöm'], hint: 'Szi…', model: 'Szia!', reply: 'De jó hallani a hangodat!', choices: ['Szia!', 'Jó napot!']},
  {id: 'hogy', say: 'Hogy vagy ma?', expect: ['*'], hint: 'Köszönöm, …', model: 'Köszönöm, jól vagyok.', reply: 'Értem. Köszönöm, hogy elmondtad.', choices: ['Jól vagyok.', 'Fáradt vagyok.'],
   on: [{if: ['nem fáj*', 'nem vagyok fáradt*', 'nem vagyok beteg*', 'nem vagyok szomorú*'], reply: 'Ennek örülök.'}, {if: ['nem jól', 'nem vagyok jól', 'nem túl jól', 'nem a legjobban', 'rosszul', 'fáradt*', 'beteg*', 'fáj*', 'szomorú*', 'gyengén'], reply: 'Sajnálom. Akkor ma lassabban haladunk.'}, {if: ['jól', 'remekül', 'nagyszerűen', 'megvagyok', 'jobban', 'elég jól', 'kösz', 'köszönöm'], reply: 'Ennek örülök.'}]},
  {id: 'alvas', say: 'Jól aludtál az éjjel?', expect: ['igen', 'jól', 'aludtam', 'persze', 'nem', 'rosszul', 'alig', 'keveset'], hint: 'I…', model: 'Igen, jól aludtam.', reply: 'Értem.', choices: ['Igen, jól aludtam.', 'Nem, rosszul aludtam.'],
   on: [{if: ['nem', 'rosszul', 'alig', 'keveset'], reply: 'Sajnálom. Talán napközben tudsz egy kicsit pihenni.'}, {if: ['igen', 'jól', 'persze'], reply: 'Az jó. Az alvás sokat segít.'}]},
  {id: 'bucsu', say: 'Mára ennyi volt. Köszönj el tőlem!', expect: ['szia', 'sziasztok', 'viszlát', 'viszontlátásra', 'jó éjszakát', 'szép napot', 'helló', 'pá', 'holnap'], hint: 'Szi…', model: 'Szia, viszlát!', reply: 'Szia! Jó volt veled beszélgetni.', choices: ['Szia!', 'Viszlát!']}],
 outro: 'Ezt a beszélgetést bármikor megismételheted.'},

{id: 'reggeli', title: 'Reggeli', level: 1, icon: '☕',
 intro: 'Beszéljünk a reggeliről!',
 turns: [
  {id: 'evett', say: 'Reggeliztél ma már?', expect: ['igen', 'reggeliztem', 'ettem', 'már', 'nem', 'még nem'], hint: 'I…', model: 'Igen, reggeliztem.', reply: 'Értem.', choices: ['Igen, reggeliztem.', 'Még nem.'],
   on: [{if: ['nem'], reply: 'Akkor még előtted van a reggeli.'}, {if: ['igen', 'reggeliztem', 'ettem'], reply: 'Jól tetted.'}]},
  {id: 'mit', say: 'Mit szoktál reggelizni?', expect: ['*'], hint: 'Vajas ke…', model: 'Vajas kenyeret.', reply: 'Értem.', choices: ['Vajas kenyeret.', 'Tojást.', 'Kiflit.'],
   on: [{if: ['semmi*', 'nem'], reply: 'Értem. Van, akinek reggel elég egy kávé.'}, {if: ['keny*', 'kifli*', 'zseml*', 'tojás*', 'rántott*', 'vaj*', 'sajt*', 'sonk*', 'szalámi*', 'joghurt*', 'müzli*', 'lekvár*', 'pirítós*', 'gyümölcs*', 'alm*', 'kalács*', 'kakaó*', 'virsli*'], reply: 'Az finom reggeli.'}]},
  {id: 'ital', say: 'Mit iszol hozzá: kávét vagy teát?', expect: ['*'], hint: 'Ká…', model: 'Kávét iszom.', reply: 'Rendben.', choices: ['Kávét iszom.', 'Teát iszom.'],
   on: [{if: ['kávé*'], reply: 'A friss kávénak jó illata van.'}, {if: ['tea', 'teá*'], reply: 'A forró tea jól átmelegít.'}, {if: ['tej*', 'kakaó*', 'víz', 'viz*', 'semmi*', 'narancs*'], reply: 'Az is jó.'}]},
  {id: 'jo', say: 'Mit mondasz a többieknek, mielőtt enni kezdtek?', expect: ['jó étvágyat', 'étvágyat', 'egészségetekre'], hint: 'Jó ét…', model: 'Jó étvágyat!', reply: 'Úgy van: jó étvágyat!', choices: ['Jó étvágyat!', 'Jó étvágyat kívánok!']}],
 outro: 'Szép napot kívánok!'},

{id: 'idojaras', title: 'Milyen az idő?', level: 2, icon: '🌤️',
 intro: 'Nézz ki az ablakon, és mondd el, mit látsz!',
 turns: [
  {id: 'milyen', say: 'Milyen idő van most?', expect: ['*'], hint: 'Süt a …', model: 'Süt a nap.', reply: 'Értem. Köszönöm, hogy megnézted.', choices: ['Süt a nap.', 'Esik az eső.', 'Hideg van.'],
   on: [{if: ['nem esik', 'nem süt', 'nincs hideg', 'nincs meleg', 'nem hideg', 'nem meleg'], reply: 'Értem.'}, {if: ['havazik', 'hó', 'hideg*', 'fagy*'], reply: 'Akkor kell a meleg kabát.'}, {if: ['esik*', 'eső*', 'zuhog*'], reply: 'Akkor jól jön az esernyő.'}, {if: ['nem szép', 'csúnya', 'borús', 'felhős', 'köd*', 'fúj*', 'szeles'], reply: 'Ilyenkor jó bent, a melegben.'}, {if: ['süt*', 'napos*', 'szép*', 'jó', 'meleg*', 'nyári*'], reply: 'Az jó. Ilyenkor kellemes kint lenni.'}]},
  {id: 'ruha', say: 'Mit veszel fel, ha ma kimész?', expect: ['*'], hint: 'Kabá…', model: 'Kabátot veszek fel.', reply: 'Rendben.', choices: ['Kabátot veszek fel.', 'Pulóvert veszek fel.', 'Pólót veszek fel.'],
   on: [{if: ['kabát*', 'pulóver*', 'sapk*', 'sál*', 'cipő*', 'kesztyű*', 'póló*', 'ruh*', 'csizm*', 'esőkabát*', 'mellény*', 'szokny*', 'nadrág*', 'szandál*', 'kalap*'], reply: 'Jó ötlet.'}]},
  {id: 'evszak', say: 'Melyik évszakot szereted a legjobban?', expect: ['*'], hint: 'A tava…', model: 'A tavaszt szeretem.', reply: 'Értem.', choices: ['A tavaszt.', 'A nyarat.', 'Az őszt.'],
   on: [{if: ['tavasz*', 'nyár*', 'nyar*', 'ősz*', 'tél', 'tel*'], reply: 'Szép évszak.'}]},
  {id: 'miert', say: 'Mit szeretsz benne?', expect: ['*'], hint: 'A virá…', model: 'A virágokat szeretem.', reply: 'Köszönöm, hogy elmondtad.', choices: ['A virágokat.', 'A meleget.', 'A színes leveleket.'],
   on: [{if: ['meleg*', 'virág*', 'nap*', 'hó', 'hav*', 'szín*', 'levél*', 'level*', 'kert*', 'csend*', 'szép*', 'gyümölcs*', 'ünnep*', 'mert', 'karácsony*'], reply: 'Jó rágondolni.'}]}],
 outro: 'Jó volt az időről beszélgetni.'},

{id: 'telefon', title: 'Telefon a családnak', level: 2, icon: '📞',
 intro: 'Gyakoroljuk a telefonálást! Most én leszek egy rokonod, aki felhív téged.',
 turns: [
  {id: 'felvesz', say: 'Csörög a telefon, felveszed. Mit mondasz?', expect: ['halló', 'haló', 'tessék', 'igen', 'szia', 'jó napot', 'helló'], hint: 'Hal…', model: 'Halló, tessék!', reply: 'Szia! Én vagyok az. De jó, hogy felvetted!', choices: ['Halló, tessék!', 'Szia!']},
  {id: 'mitcsinal', say: 'Mit csinálsz éppen?', expect: ['*'], hint: 'Éppen pi…', model: 'Éppen pihenek.', reply: 'Értem. Nem zavarlak sokáig.', choices: ['Éppen pihenek.', 'Tévét nézek.', 'Gyakorolok.'],
   on: [{if: ['pihen*', 'tévé*', 'néz*', 'olvas*', 'főz*', 'esz*', 'ül*', 'gyakorol*', 'beszélget*', 'feksz*', 'semmi*', 'takarít*', 'kávé*'], reply: 'Az jó. Nem zavarlak sokáig.'}]},
  {id: 'mikor', say: 'Meglátogatnálak. Délelőtt vagy délután menjek?', expect: ['délelőtt', 'délután', 'reggel', 'este', 'délben', 'holnap', 'mindegy', 'bármikor'], hint: 'Délu…', model: 'Délután gyere!', reply: 'Jó, akkor úgy lesz.', choices: ['Délelőtt gyere!', 'Délután gyere!']},
  {id: 'vigyek', say: 'Vigyek neked valamit?', expect: ['igen', 'persze', 'hozz', 'gyümölcsöt', 'kenyeret', 'csokit', 'virágot', 'almát', 'süteményt', 'újságot', 'kávét', 'tejet', 'nem', 'semmit', 'semmi'], hint: 'Igen, hozz …', model: 'Igen, hozz gyümölcsöt!', reply: 'Rendben.', choices: ['Igen, hozz gyümölcsöt!', 'Köszönöm, nem kell semmi.'],
   on: [{if: ['nem', 'semmi*'], reply: 'Rendben, akkor csak magamat viszem.'}, {if: ['igen', 'hozz*', 'gyümölcs*', 'keny*', 'csoki*', 'virág*'], reply: 'Jó, hozok.'}]},
  {id: 'vege', say: 'Akkor leteszem. Köszönj el!', expect: ['szia', 'sziasztok', 'viszlát', 'viszontlátásra', 'viszonthallásra', 'puszi', 'várlak', 'helló'], hint: 'Szia, vá…', model: 'Szia, várlak!', reply: 'Szia, puszi!', choices: ['Szia, várlak!', 'Szia, puszi!']}],
 outro: 'Ez csak gyakorlás volt. Ha van kedved, hívj fel most igazából valakit a családból!'},

{id: 'seta', title: 'Séta', level: 2, icon: '🚶',
 intro: 'Beszéljünk a sétáról!',
 turns: [
  {id: 'volt', say: 'Voltál ma a szabad levegőn?', expect: ['igen', 'voltam', 'sétáltam', 'persze', 'nem', 'még nem'], hint: 'I…', model: 'Igen, voltam.', reply: 'Értem.', choices: ['Igen, voltam.', 'Még nem.'],
   on: [{if: ['nem'], reply: 'Nem baj. Egy nyitott ablak is jólesik.'}, {if: ['igen', 'voltam', 'sétáltam'], reply: 'Nagyszerű. A friss levegő jót tesz.'}]},
  {id: 'hol', say: 'Hol szeretsz sétálni?', expect: ['*'], hint: 'A park…', model: 'A parkban szeretek sétálni.', reply: 'Értem.', choices: ['A parkban.', 'A kertben.', 'Az erdőben.'],
   on: [{if: ['park*', 'erdő*', 'kert*', 'város*', 'utcá*', 'tó*', 'folyó*', 'víz*', 'udvar*', 'falu*', 'hegy*', 'duna*', 'balaton*', 'tisza*'], reply: 'Szép hely lehet.'}]},
  {id: 'kivel', say: 'Egyedül szoktál menni, vagy valakivel?', expect: ['*'], hint: 'Valaki…', model: 'Valakivel megyek.', reply: 'Értem.', choices: ['Egyedül megyek.', 'Valakivel megyek.'],
   on: [{if: ['egyedül*'], reply: 'Vidd magaddal a telefonodat is!'}, {if: ['valakivel', 'lány*', 'fiam*', 'férj*', 'barát*', 'unok*', 'család*', 'kutyá*', 'szomszéd*', 'segítő*', 'testvér*'], reply: 'Társaságban jobb a séta.'}]},
  {id: 'latsz', say: 'Mondj valamit, amit séta közben látsz!', expect: ['*'], hint: 'Fá…', model: 'Fákat látok.', reply: 'Értem.', choices: ['Fákat látok.', 'Virágokat látok.', 'Madarakat látok.'],
   on: [{if: ['fa', 'fá*', 'virág*', 'kuty*', 'pad*', 'madar*', 'madár*', 'ember*', 'gyerek*', 'fű', 'füv*', 'mókus*', 'galamb*', 'bok*', 'ház*', 'autó*', 'ég', 'eget'], reply: 'Igen, ilyet sokat látni.'}]},
  {id: 'faradt', say: 'Mit csinálsz, ha útközben elfáradsz?', expect: ['leülök', 'pihenek', 'megpihenek', 'megállok', 'hazamegyek', 'padra', 'leülni', 'pihenni'], hint: 'Leü…', model: 'Leülök egy padra.', reply: 'Okosan teszed.', choices: ['Leülök egy padra.', 'Megállok egy kicsit.']}],
 outro: 'Köszönöm, hogy elmesélted.'},

{id: 'bolt', title: 'A boltban', level: 2, icon: '🛒',
 intro: 'Most én vagyok az eladó, te pedig vásárolsz. Ez csak gyakorlás.',
 turns: [
  {id: 'mit', say: 'Jó napot! Mit adhatok?', expect: ['*'], hint: 'Kenyeret ké…', model: 'Kenyeret kérek.', reply: 'Máris nézem, van-e.', choices: ['Kenyeret kérek.', 'Sajtot kérek.', 'Tejet kérek.'],
   on: [{if: ['keny*', 'sajt*', 'sonk*', 'tej*', 'zseml*', 'kifli*', 'vaj*', 'alm*', 'tojás*', 'kérek', 'kérnék', 'szeretnék'], reply: 'Máris adom.'}]},
  {id: 'mennyi', say: 'Mennyit kér belőle?', expect: ['*'], hint: 'Csak egy…', model: 'Csak egyet kérek.', reply: 'Rendben, itt van.', choices: ['Csak egyet kérek.', 'Kettőt kérek.'],
   on: [{if: ['egy*', 'kett*', 'két*', 'fél*', 'kiló*', 'deka*', 'sok*', 'kicsi*', 'három*', 'tíz*', 'húsz*', '1', '2', '3', '10', '20'], reply: 'Tessék, itt van.'}]},
  {id: 'szatyor', say: 'Kér hozzá szatyrot?', expect: ['igen', 'kérek', 'szatyrot', 'persze', 'nem', 'van nálam'], hint: 'I…', model: 'Igen, kérek szatyrot.', reply: 'Rendben.', choices: ['Igen, kérek szatyrot.', 'Köszönöm, nem kérek.'],
   on: [{if: ['nem', 'van nálam'], reply: 'Rendben.'}, {if: ['igen', 'kérek'], reply: 'Tessék, a szatyor.'}]},
  {id: 'fizet', say: 'Készpénzzel vagy kártyával fizet?', expect: ['készpénzzel', 'készpénz', 'kártyával', 'kártya', 'bankkártyával', 'pénzzel'], hint: 'Kárty…', model: 'Kártyával fizetek.', reply: 'Köszönöm szépen.', choices: ['Kártyával fizetek.', 'Készpénzzel fizetek.']},
  {id: 'koszon', say: 'Viszontlátásra, szép napot!', expect: ['viszontlátásra', 'viszlát', 'köszönöm', 'önnek is', 'szép napot', 'jó napot'], hint: 'Köszö…', model: 'Köszönöm, önnek is!', reply: 'Viszontlátásra!', choices: ['Köszönöm, önnek is!', 'Viszontlátásra!']}],
 outro: 'Vége a bevásárlásnak. Ezeket a mondatokat az igazi boltban is használhatod.'},

{id: 'teve', title: 'Tévézés', level: 2, icon: '📺',
 intro: 'Beszéljünk a tévéről!',
 turns: [
  {id: 'szeret', say: 'Szeretsz tévét nézni?', expect: ['igen', 'szeretek', 'szoktam', 'nagyon', 'néha', 'nem', 'ritkán'], hint: 'I…', model: 'Igen, szeretek.', reply: 'Értem.', choices: ['Igen, szeretek.', 'Nem nagyon.'],
   on: [{if: ['nem', 'ritkán'], reply: 'Akkor most csak képzeljük el!'}, {if: ['igen', 'szeretek', 'szoktam', 'nagyon'], reply: 'Jó kikapcsolódás.'}]},
  {id: 'mit', say: 'Mit néznél: filmet, híreket vagy sportot?', expect: ['*'], hint: 'Fil…', model: 'Filmet néznék.', reply: 'Rendben.', choices: ['Filmet.', 'Híreket.', 'Sportot.'],
   on: [{if: ['film*', 'hír*', 'sport*', 'sorozat*', 'foci*', 'főző*', 'zen*', 'vetélked*', 'mes*'], reply: 'Jó választás.'}]},
  {id: 'mikor', say: 'Mikor szoktál tévét nézni?', expect: ['*'], hint: 'Es…', model: 'Este szoktam.', reply: 'Értem.', choices: ['Este szoktam.', 'Délután szoktam.']},
  {id: 'hangos', say: 'Túl hangos a tévé. Mit mondasz annak, akinél a távirányító van?', expect: ['halkítsd', 'halkítsd le', 'halkabbra', 'halkabban', 'vedd le', 'kapcsold ki', 'túl hangos'], hint: 'Halkí…', model: 'Halkítsd le, kérlek!', reply: 'Igen, így is kérheted: halkítsd le, kérlek!', choices: ['Halkítsd le, kérlek!', 'Kapcsold ki, kérlek!']},
  {id: 'kedvenc', say: 'Ki a kedvenc színészed? Ha nem jut eszedbe a neve, azt is mondhatod.', expect: ['*'], hint: 'Nem jut …', model: 'Nem jut eszembe.', reply: 'Köszönöm, hogy elmondtad.', choices: ['Nem jut eszembe.', 'Nincs kedvencem.'],
   on: [{if: ['nem jut eszembe', 'nem tudom', 'nincs*'], reply: 'Semmi baj. A nevek mindenkinek nehezek.'}]}],
 outro: 'Jó tévézést, ha ma nézel valamit!'},

{id: 'napirend', title: 'A mai napom', level: 2, icon: '🗓️',
 intro: 'Meséld el, hogyan telik a napod!',
 turns: [
  {id: 'kel', say: 'Hány órakor keltél fel ma?', expect: ['*'], hint: 'Hét …', model: 'Hét órakor keltem.', reply: 'Értem.', choices: ['Hét órakor.', 'Nyolc órakor.', 'Nem tudom pontosan.'],
   on: [{if: ['nem tudom*', 'nem emlékszem'], reply: 'Nem baj, nem kell pontosan.'}]},
  {id: 'elso', say: 'Mi volt az első dolgod?', expect: ['*'], hint: 'Ittam egy …', model: 'Ittam egy kávét.', reply: 'Értem.', choices: ['Ittam egy kávét.', 'Megmostam a fogamat.'],
   on: [{if: ['mosakod*', 'megmos*', 'fogat*', 'fogam*', 'kávé*', 'reggeli*', 'öltöz*', 'felöltöz*', 'vécé*', 'víz*', 'viz*', 'ittam*', 'ettem*', 'gyógyszer*'], reply: 'Jó kezdete a napnak.'}]},
  {id: 'delutan', say: 'Mit csinálsz ma délután?', expect: ['*'], hint: 'Délután pi…', model: 'Délután pihenek.', reply: 'Jól hangzik.', choices: ['Délután pihenek.', 'Sétálok egyet.', 'Vendég jön.'],
   on: [{if: ['pihen*', 'olvas*', 'sétál*', 'tévé*', 'gyakorol*', 'főz*', 'vendég*', 'alsz*', 'kert*', 'vásárol*', 'bolt*', 'semmi*', 'orvos*', 'torn*'], reply: 'Jó terv.'}]},
  {id: 'fekszik', say: 'Mikor szoktál lefeküdni?', expect: ['*'], hint: 'Tíz …', model: 'Tíz órakor.', reply: 'Értem.', choices: ['Kilenc órakor.', 'Tíz órakor.'],
   on: [{if: ['nyolc*', 'kilenc*', 'tíz*', 'tizenegy*', 'éjfél*', 'korán', 'későn', 'est*', '8', '9', '10', '11', '20', '21', '22', '23'], reply: 'Értem. A jó alvás sokat segít.'}]},
  {id: 'legjobb', say: 'Mi esett ma a legjobban?', expect: ['*'], hint: 'A ká…', model: 'A kávé esett a legjobban.', reply: 'Köszönöm, hogy elmesélted.', choices: ['A kávé.', 'A pihenés.', 'A beszélgetés.']}],
 outro: 'Ez volt a mai napod. Holnap újra elmesélheted.'},

{id: 'kerdezz', title: 'Kérdezz-felelek', level: 2, icon: '🎲',
 intro: 'Játsszunk! Kérdezek, te felelsz. A végén te kérdezel.',
 turns: [
  {id: 'citrom', say: 'Sárga, savanyú, és a teába is tesszük. Mi az?', quiz: true, expect: ['citrom', 'citromot'], hint: 'A cit…', model: 'A citrom.', reply: 'Igen, a citrom.', choices: ['A citrom.', 'A banán.']},
  {id: 'tehen', say: 'Melyik állat ad tejet, és azt mondja: „múú”?', quiz: true, expect: ['tehén', 'boci'], hint: 'A te…', model: 'A tehén.', reply: 'Igen, a tehén.', choices: ['A tehén.', 'A kutya.']},
  {id: 'szerda', say: 'Melyik nap jön kedd után?', quiz: true, expect: ['szerda'], hint: 'Szer…', model: 'Szerda.', reply: 'Igen, szerda.', choices: ['Szerda.', 'Péntek.']},
  {id: 'ot', say: 'Mennyi kettő meg három?', quiz: true, expect: ['öt'], hint: 'Ö…', model: 'Öt.', reply: 'Igen, öt.', choices: ['Öt.', 'Hat.']},
  {id: 'piros', say: 'Mondj valamit, ami piros!', expect: ['*'], hint: 'A paradi…', model: 'A paradicsom.', reply: 'Rendben, elfogadom.', choices: ['A paradicsom.', 'Az eper.', 'A rózsa.'],
   on: [{if: ['alm*', 'paprik*', 'paradicsom*', 'vér*', 'rózs*', 'eper*', 'epr*', 'cseresznye*', 'cseresznyé*', 'meggy*', 'szív*', 'tűz*', 'autó*', 'lámp*', 'málna', 'rúzs*', 'tulipán*'], reply: 'Igen, az lehet piros.'}]},
  {id: 'te', say: 'Most te kérdezz tőlem valamit!', expect: ['*'], hint: 'Hogy …', model: 'Hogy vagy?', reply: 'Jó kérdés! Ezen még gondolkodom.', choices: ['Hogy vagy?', 'Mi a neved?'],
   on: [{if: ['hogy vagy*'], reply: 'Köszönöm, jól. Szívesen beszélgetek veled.'}, {if: ['neved*', 'hogy hívnak', 'ki vagy*'], reply: 'Én vagyok a segítőd ebben az alkalmazásban.'}]}],
 outro: 'Jó játék volt. Köszönöm!'},

{id: 'vendeg', title: 'Vendég jön', level: 3, icon: '🚪',
 intro: 'Képzeld el, hogy vendég jön hozzád. Én leszek a vendég.',
 turns: [
  {id: 'ajto', say: 'Csengetnek, ajtót nyitsz. Mit mondasz a vendégnek?', expect: ['szia', 'sziasztok', 'gyere', 'gyertek', 'jó napot', 'isten hozott', 'szervusz', 'örülök', 'fáradj be', 'üdvözöllek'], hint: 'Szia, gye…', model: 'Szia, gyere be!', reply: 'Szia! Köszönöm, hogy meghívtál.', choices: ['Szia, gyere be!', 'Örülök, hogy jöttél!']},
  {id: 'kabat', say: 'Hova tegyem a kabátomat?', expect: ['*'], hint: 'Tedd a fo…', model: 'Tedd a fogasra!', reply: 'Köszönöm.', choices: ['Tedd a fogasra!', 'Add ide, kérlek!']},
  {id: 'kinal', say: 'Kínálj meg valamivel! Mit kérdezel tőlem?', expect: ['kérsz', 'kávét', 'teát', 'süteményt', 'sütit', 'vizet', 'megkínálhatlak', 'parancsolj', 'innál', 'ennél', 'éhes vagy', 'szomjas vagy'], hint: 'Kérsz egy ká…', model: 'Kérsz egy kávét?', reply: 'Köszönöm, szívesen elfogadom.', choices: ['Kérsz egy kávét?', 'Kérsz egy kis süteményt?']},
  {id: 'ujsag', say: 'Mi újság veled?', expect: ['*'], hint: 'Minden ren…', model: 'Minden rendben.', reply: 'Értem. Köszönöm, hogy elmondtad.', choices: ['Minden rendben.', 'Sokat gyakorolok.'],
   on: [{if: ['jól', 'megvagyok', 'semmi*', 'minden*', 'gyakorl*', 'gyakorol*', 'tanul*', 'pihen*', 'sok*', 'jobban*'], reply: 'Ennek örülök.'}]},
  {id: 'bucsu', say: 'Lassan indulok haza. Mit mondasz búcsúzóul?', expect: ['szia', 'viszlát', 'viszontlátásra', 'köszönöm', 'gyere', 'máskor is', 'jó utat', 'örültem', 'puszi'], hint: 'Gyere más…', model: 'Gyere máskor is!', reply: 'Szívesen jövök. Szia!', choices: ['Gyere máskor is!', 'Köszönöm, hogy jöttél!']}],
 outro: 'Ez csak gyakorlás volt. Jó házigazda voltál.'},

{id: 'fozes', title: 'Főzzünk valamit!', level: 3, icon: '🍲',
 intro: 'Találjuk ki együtt, mi legyen az ebéd!',
 turns: [
  {id: 'mi', say: 'Mi legyen az ebéd: leves vagy tészta?', expect: ['leves', 'levest', 'tészta', 'tésztát', 'húsleves', 'mindegy'], hint: 'Legyen le…', model: 'Legyen leves!', reply: 'Jó, legyen az!', choices: ['Legyen leves!', 'Legyen tészta!']},
  {id: 'kell', say: 'Mit vegyünk hozzá a boltban?', expect: ['*'], hint: 'Répá…', model: 'Répát és krumplit.', reply: 'Jó, felírom a listára.', choices: ['Répát.', 'Húst.', 'Sajtot.']},
  {id: 'kever', say: 'Mivel keverjük meg az ételt?', expect: ['kanállal', 'fakanállal', 'kanál', 'fakanál', 'merőkanállal'], hint: 'Faka…', model: 'Fakanállal.', reply: 'Igen, fakanállal jól meg lehet keverni.', choices: ['Kanállal.', 'Fakanállal.']},
  {id: 'kostol', say: 'Megkóstoltad. Mi hiányzik belőle?', expect: ['*'], hint: 'Egy kis …', model: 'Egy kis só.', reply: 'Rendben. Kész is az ebéd.', choices: ['Egy kis só.', 'Egy kis bors.', 'Semmi.'],
   on: [{if: ['semmi*', 'jó', 'finom*'], reply: 'Akkor kész az ebéd.'}, {if: ['só*', 'bors*', 'cukor*', 'cukr*', 'paprik*', 'fűszer*', 'hagym*'], reply: 'Beletesszük, és kész az ebéd.'}]},
  {id: 'kit', say: 'Kit hívnál meg erre az ebédre?', expect: ['*'], hint: 'A csalá…', model: 'A családomat.', reply: 'Jó ötlet. Együtt jobb ízű az ebéd.', choices: ['A családomat.', 'A barátnőmet.', 'A szomszédomat.'],
   on: [{if: ['senki*'], reply: 'Néha egyedül enni is jó.'}]}],
 outro: 'Jól megterveztük ezt az ebédet.'},

{id: 'segitseg', title: 'Segítségkérés', level: 3, icon: '🆘',
 intro: 'Ezek a mondatok nagyon hasznosak. Mondok egy helyzetet, te pedig segítséget kérsz.',
 turns: [
  {id: 'uveg', say: 'Nem tudod kinyitni az üveget. Mit mondasz annak, aki melletted van?', expect: ['segíts', 'segítsen', 'nyisd ki', 'kinyitni', 'nem megy'], hint: 'Segíts ki…', model: 'Segíts kinyitni, kérlek!', reply: 'Igen, így kérheted.', choices: ['Segíts kinyitni, kérlek!', 'Nyisd ki, kérlek!']},
  {id: 'gyors', say: 'Valaki túl gyorsan beszél. Mit kérsz tőle?', expect: ['lassabban', 'lassan', 'nem értem', 'még egyszer', 'ismételd meg', 'ismételje meg'], hint: 'Lassab…', model: 'Lassabban, kérem!', reply: 'Igen. Ezt bárkitől kérheted.', choices: ['Lassabban, kérem!', 'Nem értem.', 'Még egyszer, kérem!']},
  {id: 'szo', say: 'Nem jut eszedbe egy szó. Mit mondasz, hogy várjanak rád?', expect: ['nem jut eszembe', 'várj', 'várjatok', 'várjon', 'időt kérek', 'adj időt', 'keresem a szót', 'pillanat', 'mindjárt', 'nem tudom'], hint: 'Várj, nem …', model: 'Várj, nem jut eszembe.', reply: 'Így a másik tudja, hogy időt kérsz.', choices: ['Várj, nem jut eszembe.', 'Egy pillanat!']},
  {id: 'elestel', say: 'Elestél, és nem tudsz felállni. Mit kiáltasz?', expect: ['segítség', 'segíts', 'segítsen', 'segítsetek', 'elestem', 'gyere ide'], hint: 'Segít…', model: 'Segítség, elestem!', reply: 'Igen. Ezt jó hangosan mondd!', choices: ['Segítség, elestem!', 'Segítség!']},
  {id: 'szam', say: 'Nagy baj van, és egyedül vagy. Melyik számot hívod?', expect: ['száztizenkettő', 'száztizenkettőt', 'egy egy kettő', 'száznégy', 'száznégyet', 'mentőket', 'mentő'], hint: 'A száz…', model: 'A száztizenkettőt.', reply: 'Igen. A segélyhívó: egy, egy, kettő.', choices: ['A száztizenkettőt.', 'A mentőket.']}],
 outro: 'Ezt érdemes gyakran gyakorolni.'},

{id: 'etterem', title: 'Az étteremben', level: 3, icon: '🍽️',
 intro: 'Most én vagyok a pincér, te pedig a vendég. Ez csak gyakorlás.',
 turns: [
  {id: 'ital', say: 'Jó napot! Mit hozhatok inni?', expect: ['*'], hint: 'Egy pohár vi…', model: 'Egy pohár vizet kérek.', reply: 'Rögtön hozom.', choices: ['Egy pohár vizet kérek.', 'Egy limonádét kérek.']},
  {id: 'etel', say: 'És mit kér enni?', expect: ['*'], hint: 'Egy hús…', model: 'Egy húslevest kérek.', reply: 'Köszönöm, felírtam.', choices: ['Egy húslevest kérek.', 'Rántott húst kérek.', 'Egy pizzát kérek.']},
  {id: 'izlett', say: 'Hogy ízlett az étel?', expect: ['*'], hint: 'Nagyon fi…', model: 'Nagyon finom volt.', reply: 'Köszönöm, hogy elmondta.', choices: ['Nagyon finom volt.', 'Sajnos hideg volt.'],
   on: [{if: ['nem volt rossz', 'nem rossz'], reply: 'Örülök neki.'}, {if: ['nem*', 'hideg*', 'sós*', 'rossz*', 'csípős*'], reply: 'Elnézést kérek. Szólok a szakácsnak.'}, {if: ['finom*', 'jó', 'nagyon*', 'ízlett*', 'kitűnő*', 'köszönöm*', 'remek*'], reply: 'Örülök, hogy ízlett.'}]},
  {id: 'meg', say: 'Hozhatok még valamit?', expect: ['számlát', 'számla', 'fizetni', 'fizetek', 'nem', 'elég', 'semmit', 'kávét', 'süteményt', 'desszertet', 'vizet', 'fagyit', 'igen'], hint: 'A szám…', model: 'A számlát kérem.', reply: 'Rendben.', choices: ['A számlát kérem.', 'Egy kávét kérek.'],
   on: [{if: ['számla', 'számlá*', 'fizet*'], reply: 'Máris hozom a számlát.'}, {if: ['nem', 'elég', 'semmi*'], reply: 'Rendben. Akkor hozom a számlát.'}, {if: ['kávé*', 'süt*', 'desszert*', 'viz*', 'fagyi*'], reply: 'Rögtön hozom.'}]},
  {id: 'vege', say: 'Köszönjük, hogy itt evett. Viszontlátásra!', expect: ['viszontlátásra', 'viszlát', 'köszönöm', 'jó volt', 'szép napot'], hint: 'Köszö…', model: 'Köszönöm, viszontlátásra!', reply: 'Várjuk máskor is!', choices: ['Köszönöm, viszontlátásra!', 'Viszlát!']}],
 outro: 'Vége a gyakorlásnak. Jó volt a pincért játszani.'},

{id: 'orvos', title: 'Az orvosnál', level: 3, icon: '🩺',
 intro: 'Most én játszom az orvost, te pedig a beteget. Ez csak gyakorlás, nem igazi vizsgálat.',
 turns: [
  {id: 'panasz', say: 'Jó napot kívánok! Mi a panasza?', expect: ['*'], hint: 'Fáj a …', model: 'Fáj a fejem.', reply: 'Értem. Köszönöm, hogy elmondta.', choices: ['Fáj a fejem.', 'Szédülök.', 'Fáj a hátam.']},
  {id: 'miota', say: 'Mióta érzi ezt?', expect: ['*'], hint: 'Tegnap …', model: 'Tegnap óta.', reply: 'Értem, felírom.', choices: ['Tegnap óta.', 'Egy hete.', 'Ma reggel óta.']},
  {id: 'mennyire', say: 'Nagyon rossz, vagy csak egy kicsit?', expect: ['nagyon', 'kicsit', 'közepes', 'közepesen', 'erős', 'gyenge', 'elviselhető', 'rossz'], hint: 'Csak egy …', model: 'Csak egy kicsit.', reply: 'Köszönöm, ezt fontos tudni.', choices: ['Nagyon rossz.', 'Csak egy kicsit.']},
  {id: 'gyogyszer', say: 'Szed most valamilyen gyógyszert?', expect: ['igen', 'szedek', 'gyógyszert', 'nem'], hint: 'I…', model: 'Igen, szedek.', reply: 'Rendben, köszönöm.', choices: ['Igen, szedek.', 'Nem szedek.'],
   on: [{if: ['nem'], reply: 'Rendben, köszönöm.'}, {if: ['igen', 'szedek'], reply: 'Jó. A gyógyszerek listáját mindig hozza magával!'}]},
  {id: 'kerdes', say: 'Van még kérdése?', expect: ['*'], hint: 'Mikor jöj…', model: 'Mikor jöjjek vissza?', reply: 'Köszönöm, ezt megjegyzem.', choices: ['Mikor jöjjek vissza?', 'Nincs, köszönöm.'],
   on: [{if: ['mikor*', 'vissza*'], reply: 'Két hét múlva várom vissza.'}, {if: ['nem*', 'nincs*'], reply: 'Rendben. Akkor készen is vagyunk.'}, {if: ['igen', 'van', 'hogyan*', 'meddig*', 'mit*', 'mennyi*', 'szabad*', 'lehet*'], reply: 'Jó kérdés. Beszéljük meg legközelebb részletesen!'}]},
  {id: 'vege', say: 'Jobbulást kívánok! Viszontlátásra!', expect: ['köszönöm', 'viszontlátásra', 'viszlát'], hint: 'Köszö…', model: 'Köszönöm, viszontlátásra!', reply: 'Viszontlátásra!', choices: ['Köszönöm, viszontlátásra!', 'Viszlát!']}],
 outro: 'Vége a gyakorlásnak. Ha tényleg fáj valamid, szólj a családodnak, vagy hívd az orvosodat!'},

{id: 'idopont', title: 'Időpont kérése', level: 4, icon: '📅',
 intro: 'Gyakoroljuk, hogyan kérsz telefonon időpontot! Én veszem fel a telefont a rendelőben.',
 turns: [
  {id: 'miben', say: 'Rendelőintézet, jó napot kívánok! Miben segíthetek?', expect: ['időpontot', 'időpont', 'szeretnék', 'orvost', 'bejelentkezni', 'vizsgálatra'], hint: 'Időpontot sze…', model: 'Időpontot szeretnék kérni.', reply: 'Rendben, megnézem a naptárt.', choices: ['Időpontot szeretnék kérni.', 'Az orvost keresem.']},
  {id: 'nap', say: 'Melyik nap lenne jó önnek?', expect: ['*'], hint: 'A ked…', model: 'A kedd lenne jó.', reply: 'Rendben.', choices: ['A kedd lenne jó.', 'A csütörtök lenne jó.', 'Mindegy, melyik nap.']},
  {id: 'napszak', say: 'Délelőtt vagy délután tud jönni?', expect: ['délelőtt', 'délután', 'reggel', 'délben', 'mindegy', 'bármikor'], hint: 'Délelő…', model: 'Délelőtt tudok menni.', reply: 'Köszönöm.', choices: ['Délelőtt tudok menni.', 'Délután tudok menni.']},
  {id: 'ora', say: 'A legközelebbi szabad időpont tíz óra. Megfelel?', expect: ['igen', 'megfelel', 'jó', 'rendben', 'nem', 'később', 'korai'], hint: 'Igen, meg…', model: 'Igen, megfelel.', reply: 'Rendben.', choices: ['Igen, megfelel.', 'Nem jó, később lenne jó.'],
   on: [{if: ['nem', 'később*', 'korai'], reply: 'Semmi baj. Akkor keresek egy másik időpontot.'}, {if: ['igen', 'megfelel*', 'jó', 'rendben'], reply: 'Rendben, beírtam.'}]},
  {id: 'hoz', say: 'Kérem, hozza magával az iratait! Van még kérdése?', expect: ['*'], hint: 'Milyen ira…', model: 'Milyen iratokat vigyek?', reply: 'Rendben. A többit itt megbeszéljük.', choices: ['Milyen iratokat vigyek?', 'Nincs, köszönöm.'],
   on: [{if: ['milyen irat*', 'mit*', 'melyik*'], reply: 'A személyi igazolványát és a tajkártyáját.'}, {if: ['nem*', 'nincs*'], reply: 'Rendben, akkor várjuk.'}]},
  {id: 'vege', say: 'Köszönjük a hívását. Viszonthallásra!', expect: ['viszonthallásra', 'köszönöm', 'viszlát', 'viszontlátásra'], hint: 'Köszönöm, vi…', model: 'Köszönöm, viszonthallásra!', reply: 'Viszonthallásra!', choices: ['Köszönöm, viszonthallásra!', 'Viszlát!']}],
 outro: 'Ez csak gyakorlás volt, igazi időpontot nem kértünk. Az igazi hívás előtt érdemes még egyszer elgyakorolni.'},

{id: 'emlekek', title: 'Emlékek', level: 4, icon: '🖼️',
 intro: 'Meséljünk a régi időkről! Annyit mondj, amennyi jólesik.',
 turns: [
  {id: 'hol', say: 'Hol nőttél fel: városban vagy faluban?', expect: ['*'], hint: 'Falu…', model: 'Faluban nőttem fel.', reply: 'Köszönöm, hogy elmondtad.', choices: ['Faluban nőttem fel.', 'Városban nőttem fel.']},
  {id: 'jatek', say: 'Mit játszottál gyerekkorodban?', expect: ['*'], hint: 'Bújó…', model: 'Bújócskát játszottam.', reply: 'Értem. Szép emlék lehet.', choices: ['Bújócskát játszottam.', 'Labdáztam.', 'Babáztam.'],
   on: [{if: ['bab*', 'labd*', 'bújócsk*', 'fogócsk*', 'kárty*', 'társas*', 'ugró*', 'bicikli*', 'foci*'], reply: 'Biztosan jókat nevettetek.'}]},
  {id: 'etel', say: 'Mi volt a kedvenc ételed gyerekként?', expect: ['*'], hint: 'A pala…', model: 'A palacsinta volt a kedvencem.', reply: 'Jól hangzik.', choices: ['A palacsinta.', 'A húsleves.', 'A fánk.'],
   on: [{if: ['palacsint*', 'leves*', 'húsleves*', 'hús*', 'tészt*', 'süt*', 'kalács*', 'csoki*', 'gombóc*', 'fánk*', 'krumpli*', 'lángos*'], reply: 'Az nagyon finom.'}]},
  {id: 'kifozte', say: 'Ki főzött nálatok a legjobban?', expect: ['*'], hint: 'A nagyma…', model: 'A nagymamám főzött a legjobban.', reply: 'Szép emlék.', choices: ['A nagymamám.', 'Az édesanyám.', 'Én főztem.']},
  {id: 'unnep', say: 'Melyik ünnepet szereted a legjobban?', expect: ['*'], hint: 'A kará…', model: 'A karácsonyt szeretem a legjobban.', reply: 'Értem.', choices: ['A karácsonyt.', 'A húsvétot.', 'A születésnapomat.'],
   on: [{if: ['karácsony*', 'húsvét*', 'születésnap*', 'szilveszter*', 'névnap*', 'mikulás*', 'pünkösd*'], reply: 'Az valóban szép ünnep.'}]},
  {id: 'kivel', say: 'Kivel szeretnél erről még beszélgetni?', expect: ['*'], hint: 'A csalá…', model: 'A családommal.', reply: 'Jó ötlet. Meséld el neki is!', choices: ['A családommal.', 'Egy barátommal.'],
   on: [{if: ['senki*', 'veled'], reply: 'Én bármikor szívesen meghallgatlak.'}]}],
 outro: 'Köszönöm, hogy meséltél.'},

{id: 'este', title: 'Jó éjszakát!', level: 1, icon: '🌙',
 intro: 'Vége a napnak. Beszélgessünk még egy kicsit lefekvés előtt!',
 turns: [
  {id: 'nap', say: 'Milyen napod volt?', expect: ['*'], hint: 'Jó na…', model: 'Jó napom volt.', reply: 'Értem. Köszönöm, hogy elmondtad.', choices: ['Jó napom volt.', 'Nehéz napom volt.'],
   on: [{if: ['nem jó', 'nem volt jó', 'rossz*', 'nehéz*', 'fáraszt*', 'hosszú*', 'szomorú*', 'fárad*'], reply: 'Sajnálom. Most már pihenhetsz.'}, {if: ['jó', 'szép*', 'nagyon*', 'nyugodt*', 'vidám*', 'átlagos*', 'remek*'], reply: 'Ennek örülök.'}]},
  {id: 'faradt', say: 'Fáradt vagy?', expect: ['igen', 'nagyon', 'kicsit', 'fáradt', 'álmos', 'nem'], hint: 'I…', model: 'Igen, fáradt vagyok.', reply: 'Rendben.', choices: ['Igen, fáradt vagyok.', 'Nem vagyok fáradt.'],
   on: [{if: ['nem'], reply: 'Akkor még ráérünk.'}, {if: ['igen', 'nagyon', 'kicsit', 'fáradt', 'álmos'], reply: 'Akkor hamarosan befejezzük.'}]},
  {id: 'kinek', say: 'Kinek kívánsz ma jó éjszakát?', expect: ['*'], hint: 'Minden…', model: 'Mindenkinek.', reply: 'Ez kedves.', choices: ['A családomnak.', 'Mindenkinek.']},
  {id: 'jo', say: 'Jó éjszakát! Mondd te is!', expect: ['jó éjszakát', 'jó éjt', 'szép álmokat'], hint: 'Jó éj…', model: 'Jó éjszakát!', reply: 'Jó éjszakát! Pihenj jól!', choices: ['Jó éjszakát!', 'Szép álmokat!']}],
 outro: 'Holnap folytatjuk, ha van kedved.'},
];

// ---------- A segítő mondatai ----------
// {…} helyére az alkalmazás ír. {szo}: a szó vagy mondat, {hang}: egy hang, {szotagok}: pl. „ku-tya”, {n}: szám betűvel.
// A mondatok úgy készültek, hogy ne kelljen a/az közül választani.
const assistant = {
  // óra (0–23) → napszak: az első sor, amelynek a határa nagyobb az óránál
  times: [[5, 'ejjel'], [9, 'reggel'], [12, 'delelott'], [18, 'delutan'], [22, 'este'], [24, 'ejjel']],
  greet: {
    reggel: ['Jó reggelt! Örülök, hogy itt vagy.', 'Jó reggelt! Kezdhetjük, amikor szeretnéd.', 'Jó reggelt! Nézzük, mi vár ránk ma!'],
    delelott: ['Szia! Jó, hogy benéztél.', 'Szép délelőttöt! Mit gyakoroljunk ma?', 'Szia! Délelőtt még friss az ember. Kezdhetjük?'],
    delutan: ['Szia! Hogy telik a délután?', 'Szép délutánt! Gyakoroljunk egy kicsit?', 'Szia! Örülök, hogy délután is benéztél.'],
    este: ['Jó estét! Este elég néhány könnyű feladat.', 'Jó estét! Néhány perc is elég.', 'Jó estét! Beszélgessünk egy kicsit?'],
    ejjel: ['Szia! Késő van. Csak egy-két könnyű feladat legyen, aztán pihenj!', 'Szia! Ha nem tudsz aludni, beszélgethetünk egy kicsit.'],
  },
  first: 'Szia! Én a segítőd vagyok. Szavakat, mondatokat gyakorolunk együtt, a te tempódban. Koppints a nagy, kerek gombra, és beszélj!',
  back: ['Jó, hogy újra itt vagy. Ott folytatjuk, ahol abbahagytuk.', 'Örülök, hogy visszajöttél. Kezdjük könnyű szavakkal!', 'Nem baj, hogy kimaradt néhány nap. Kezdjük lassan!'],   // legalább 3 nap szünet után

  // Dicséret: csak azt mondja, ami igaz. A kulcs mondja meg, mikor használható.
  praise: {
    barmikor: ['Így van.', 'Úgy van.', 'Pontosan.', 'Jól értettem.', 'Ez érthető volt.', 'Szép volt.', 'Jól mondtad.', 'Értettem minden szavadat.', 'A telefon is megértette.', 'Ez rendben van. Mehetünk tovább.', 'Ezzel is megvagyunk.', 'Haladunk.'],
    elsore: ['Elsőre érthető volt.', 'Elsőre kimondtad.', 'Ez elsőre megvolt.', 'Segítség nélkül mondtad ki.', 'Ez most könnyen ment.', 'Az első próbálkozás is jó volt.'],
    kitartas: ['Nem adtad fel, és kimondtad.', 'Többször próbáltad, és megérte.', 'Nehéz volt, mégis kimondtad.', 'Ezért megdolgoztál.', 'A türelmed segített.', 'Minden próbálkozás számított.', 'Ez nem volt könnyű. Végül érthető lett.'],
    sugassal: ['Egy kis segítséggel kimondtad.', 'Együtt jól ment.', 'Lépésről lépésre haladunk.', 'A súgás arra van, hogy használd. Jól tetted.', 'Most segítséggel ment. Később újra megpróbáljuk.'],
    nehezhang: ['Ebben a szóban volt egy nehéz hang, és érthető volt.', 'Ez nehéz hang: {hang}. Most jól érthető volt.', 'Nehéz hanggal is jól értettem.'],
    ismetles: ['Ezt már régebben gyakoroltuk, és még mindig megy.', 'Ez a szó megmaradt.', 'Erre jól emlékeztél.', 'Ezt napok óta nem gyakoroltuk, mégis kimondtad.'],
    szint: ['Ezek már könnyen mennek. Kipróbálunk néhány nehezebbet.', 'Jól haladsz, ezért jöhetnek a hosszabb szavak.'],
    kor: ['Megvan egy kör. Tarts egy kis szünetet!', 'Vége ennek a körnek. Jól dolgoztál.', 'Ez a kör megvolt. Pihenj egy percet!'],
    nap: ['Megvan a mai gyakorlás. Köszönöm a munkádat.', 'Mára elég is ennyi. Szépen dolgoztál.', 'Kész a mai adag. Holnap folytatjuk.', 'Ma is tettél a beszédedért. Pihenj egyet!'],
  },

  // Ha a felismerő mást hallott. Sosem mondja, hogy rossz: lehet, hogy a telefon tévedett.
  // kozel: csak ha tényleg közel volt (nyelv.js closeness().sim >= 0,6)
  retry: {
    kozel: ['Majdnem. Mondd még egyszer, lassan!', 'Közel volt. Próbáld lassabban!', 'Már majdnem megvan. Még egyszer!'],
    mas: ['Nem értettem jól. Próbáljuk meg újra!', 'Lehet, hogy én hallottam rosszul. Mondd még egyszer!', 'Várj egy kicsit, vegyél levegőt, aztán mondd újra!'],
  },
  silence: ['Nem sietünk. Mondd, amikor készen állsz.', 'Hallgatlak. Van időd.', 'Gondolkodj nyugodtan, megvárlak.'],
  moveOn: ['Ezt most félretesszük. Később újra megpróbáljuk.', 'Ez ma nehéz. Jöjjön egy könnyebb!', 'Hagyjuk ezt most pihenni, és menjünk tovább!', 'Van ilyen nap. Nézzük a következőt!'],
  skip: ['Rendben, ezt kihagyjuk.', 'Jó, menjünk tovább!', 'Semmi baj. Jöjjön a következő!'],

  // Segítő lépések, sorban (lásd cook/research/terapia.md, súgólétra)
  cues: {
    hang: ['Így kezdődik: {hang}…', 'Az első hang: {hang}…', 'Segítek az elején: {hang}…'],
    szotag: ['Mondd szótagonként: {szotagok}.', 'Lassan, részekben: {szotagok}.', 'Koppints minden szótagra: {szotagok}.'],
    egyutt: ['Mondjuk együtt! Három, négy: {szo}.', 'Nézd a szájat, és mondd velem: {szo}.', 'Most ketten mondjuk: {szo}.'],
    utanam: ['Hallgasd meg, aztán mondd utánam: {szo}.', 'Én mondom, te ismétled: {szo}.', 'Figyelj, és mondd utánam: {szo}.'],
    szaj: ['Megmutatom, hogyan áll a száj és a nyelv.', 'Nézd meg, hol van a nyelv, amikor ezt mondjuk: {hang}.'],
    olvas: ['Olvasd el, ha úgy könnyebb: {szo}.'],
  },

  tired: {
    kerdes: ['Úgy látom, most nehezebben megy. Tartsunk szünetet?', 'Jól jönne egy kis pihenő?', 'Folytassuk, vagy elég volt mára?'],
    szunet: ['Pihenj néhány percet! Megvárlak.', 'Dőlj hátra, engedd le a vállad, és lélegezz lassan!', 'Nézz ki egy kicsit az ablakon! Utána folytathatjuk.'],
    konnyebb: ['Most jöjjön valami könnyebb!', 'Játsszunk egyet, az kevésbé fárasztó.', 'Hallgassunk most egy kicsit, beszélni sem kell.'],
    vege: ['Mára elég ennyi. A pihenés is a gyakorlás része.', 'Hagyjuk abba, amíg jólesik. Holnap folytatjuk.', 'Fáradtan nehezebb a beszéd. Ez természetes. Pihenj most!'],
  },

  // „Hogyan mondjam, hogy …?”
  howTo: {
    ask: 'Kérdezd így: „Hogyan mondjam, hogy kenyér?”',
    answer: ['Így mondjuk: {szo}.', 'Ezt így mondjuk: {szo}.'],
    slow: ['Lassan: {szotagok}.', 'Szótagonként: {szotagok}.'],
    repeat: ['Most te mondd!', 'Mondd utánam!', 'Próbáld ki te is!'],
    sound: ['Ez a hang így szól: {hang}. Megmutatom a száj és a nyelv helyét.'],
    unknown: ['Nem értettem, melyik szót szeretnéd. Mondd még egyszer, csak azt az egy szót!', 'Ezt nem értettem jól. Le is írhatod.'],
  },

  help: {
    main: 'Miben segítsek? Gyakorolhatunk, játszhatunk vagy beszélgethetünk.',
    canSay: ['Gyakoroljunk!', 'Játsszunk!', 'Beszélgessünk!', 'Hogyan mondjam, hogy kenyér?', 'Mondd még egyszer!', 'Mondd lassabban!', 'Mutasd a k hangot!', 'Hány óra van?', 'Elfáradtam.'],
    mic: 'Koppints a nagy, kerek gombra, és beszélj! Addig figyelek, amíg be nem fejezed.',
    stuck: 'Ha egy szó nem megy, koppints arra, hogy „Kihagyom”! Nem vész el, később újra megpróbáljuk.',
    notHeard: 'Nem hallok semmit. Tartsd közelebb a telefont, és nézd meg, be van-e kapcsolva a mikrofon!',
    doctor: 'Orvosi kérdésben nem tudok segíteni. Kérdezd meg az orvosodat vagy a logopédusodat!',
    danger: 'Ha hirtelen rosszul vagy, ha zsibbad vagy gyenge az egyik oldalad, vagy sokkal rosszabb lett a beszéded, azonnal hívd a száztizenkettőt!',
  },
  unknown: ['Ezt nem értettem. Mondd még egyszer, kérlek!', 'Nem vagyok biztos benne, mit szeretnél. Válassz a gombok közül!'],
  bye: ['Szia! Holnap is várlak.', 'Viszlát! Jó volt veled gyakorolni.', 'Szép napot! Itt leszek, ha gyakorolni szeretnél.'],
};

// A fordulóhoz illő reakció a hallottak alapján (heard: a felismerő szövege vagy szövegei). on nélkül: turn.reply.
const has = (pattern, text) => {
  const w = String(text).toLowerCase().replace(/[^a-záéíóöőúüű0-9]+/g, ' ').trim().split(' '), p = pattern.split(' ');
  return w.some((_, i) => p.every((x, j) => w[i + j] !== undefined && (x.endsWith('*') ? w[i + j].startsWith(x.slice(0, -1)) : w[i + j] === x)));
};
const react = (turn, heard) => (turn.on || []).find(b => b.if.some(p => [].concat(heard).some(h => has(p, h))))?.reply || turn.reply;

window.TARTALOM = {words, phrases, verbs, pairs, auto, scripts, assistant, react};
})();
