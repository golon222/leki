/* =====================================================================
 *  Testy aplikacji. Uruchamiaja PRAWDZIWY kod z index.html
 *  na atrapach Firebase i DOM.
 *      node build_app_module.mjs && node test_app.mjs
 * ===================================================================== */
import * as A from "./app_module.mjs";
import { readFileSync } from "node:fs";

let PASS = 0, FAIL = 0;
const check = (cond, msg) => cond ? PASS++ : (FAIL++, console.log("  FAIL  " + msg));
const head  = t => console.log("\n=== " + t + " ===");

/* trackingSince ustawiamy daleko w przeszlosci, zeby testy sprzed tej funkcji
   dalej sprawdzaly to, co mialy sprawdzac. Granice testujemy osobno. */
/* cfg z testu DOKLADA sie do domyslnego, a nie zastepuje go w calosci -
   inaczej pola pominiete w tescie zostawaly z testu poprzedniego i wynik
   zalezal od kolejnosci uruchomienia.                                    */
const DEF_CFG = { schedule:["08:00"], tz:"Europe/Warsaw",
  tzOffsetMin:120, trackingSince:"2000-01-01", defaultDose:1,
  drugName:"Warfin", drugStrength:5, inrMin:2.0, inrMax:3.0, pillsLeft:undefined,
  pillsCountedUntil:undefined, pillsBase:undefined, pillsBaseFrom:undefined,
  /* Bez tych dwoch schemat tygodniowy z jednego testu zostawalby w cfg na
     wszystkie nastepne - `__setState` DOKLADA pola, a nie podmienia calosc. */
  doseWeek:undefined, doseDays:undefined, wifiNowa:undefined, wifiCmd:undefined,
  /* Z tego samego powodu co wyzej: bez `profil:undefined` test, ktory ustawi
     profil tygodniowy, zostawialby go w cfg na wszystkie nastepne - i polowa
     zestawu sprawdzalaby nagle drugie pudelko zamiast pierwszego (D120). */
  profil:undefined };
const D = (o={}) => A.__setState({ doses:{}, inr:{}, events:[], ...o,
                                   cfg:{ ...DEF_CFG, ...(o.cfg||{}) } });

const today = A.todayKey();
/* Przesuniecie liczone od DOBY LEKOWEJ, nie od zegara - inaczej testy
   uruchomione miedzy polnoca a granica doby przesuwalyby sie o jeden dzien. */
const shift = n => { const d = A.medDate(new Date()); d.setDate(d.getDate()+n); return A.dateKey(d); };

/* ═══════════ 1. TABLETKA ═══════════ */
head("Rysowanie tabletki");
D();
const full = A.tabletSVG(1, 60, 0), half = A.tabletSVG(0.5, 60, 0), none = A.tabletSVG(0, 60, 0);
check(full.includes("#f0a6c0"), "Warfin 5 mg rysowany na rozowo");
check(half.includes('width="30"'), "polowka wypelniona w 50% szerokosci");
check(full.includes('width="60"'), "cala tabletka wypelniona w 100%");
check(none.includes('width="0"'), "zero = pusta tabletka");
check(none.includes("stroke-dasharray=\"3 3\""), "pusta ma przerywany obrys");
check(full.includes("stroke-dasharray=\"0\""), "pelna ma ciagly obrys");
A.__setState({ cfg:{ drugStrength:3 } });
check(A.tabletSVG(1,60,0).includes("#8ab4f8"), "3 mg rysowany na niebiesko");
A.__setState({ cfg:{ drugStrength:5 } });

head("Dawka jako zestaw tabletek");
check((A.doseGraphic(1,50).match(/<svg/g)||[]).length===1, "1 tabl. = jedna grafika");
check((A.doseGraphic(1.5,50).match(/<svg/g)||[]).length===2, "1,5 tabl. = dwie grafiki");
check((A.doseGraphic(2,50).match(/<svg/g)||[]).length===2, "2 tabl. = dwie grafiki");
check(A.doseGraphic(0,50).includes("brak"), "0 tabl. pokazuje 'brak'");
check(A.doseGraphic(7,50).includes("× 7"), "duza dawka skracana do 'x N'");
check(A.doseGraphic(1.5,50).includes('width="25"'), "druga tabletka wypelniona w polowie");

/* ═══════════ 2. STATUS DNIA ═══════════ */
head("Kolorowanie dni w kalendarzu");
D({ doses:{
  [shift(-3)]: { 0:{ status:"taken", dose:1, source:"device" } },
  [shift(-2)]: { 0:{ status:"taken", dose:0.5, source:"manual" } },
  [shift(-1)]: { 0:{ status:"missed", dose:0, source:"device" } },
}});
check(A.dayStatus(shift(-3))==="taken",   "pelna dawka -> zielony");
check(A.dayStatus(shift(-2))==="partial", "pol tabletki -> pomaranczowy");
check(A.dayStatus(shift(-1))==="missed",  "pominieta -> czerwony");
check(A.dayStatus(shift(-9))==="missed",  "przeszlosc bez wpisu -> czerwony");
check(A.dayStatus(shift(+3))==="future",  "przyszlosc -> neutralny");
check(A.dayStatus(today)==="future",      "dzis bez wpisu nie jest czerwony");
check(A.dayDose(shift(-2)).sum===0.5,     "suma dawki dnia = 0,5");
check(A.dayDose(shift(-1)).sum===0,       "pominiety dzien: 0 tabletek");
check(A.dayDose(shift(-9)).any===false,   "dzien bez wpisu: any=false");

/* ── "Missed" z pudelka DZIS nie zamyka jeszcze dnia ─────────────────
   Zgloszenie Kuby: "jak mam alarm o 20 i on przestanie dzwonic, to
   w kalendarzu dawka pokazuje sie jako nie wzieta - a to powinno sie
   pokazywac dopiero z koncem dnia".

   Ma racje i nie chodzi o estetyke. Pudelko wysyla "missed" po ostatnim
   przypomnieniu doby (D56), a przypomnienie NIE jest pora brania leku
   (CLAUDE.md 4b) - Kuba bierze tabletke takze o 22:00 albo o 1 w nocy.
   "Missed" o 20:06 znaczy tyle, ze o 20:06 jeszcze jej nie wzial.     */
D({ doses:{ [today]: { 0:{ status:"missed", dose:0, source:"device" } } } });
check(A.dayStatus(today)==="future",
      "'missed' z pudelka DZIS nie maluje kratki na czerwono");

D({ doses:{ [shift(-1)]: { 0:{ status:"missed", dose:0, source:"device" } } } });
check(A.dayStatus(shift(-1))==="missed",
      "...ale wczoraj, po zamknieciu doby lekowej, juz tak");

/* Tabletka wzieta pozniej tego samego dnia rozstrzyga dzien od razu. */
D({ doses:{ [today]: { 0:{ status:"missed", dose:0, source:"device" },
                       1:{ status:"taken",  dose:1, source:"device" } } } });
check(A.dayStatus(today)==="taken",
      "dawka wzieta po alarmie zamyka dzien na zielono");

/* Wpis RECZNY wygrywa takze dzis - skoro sam zaznaczyles "nie wziete",
   to wiesz lepiej niz regula (ta sama zasada co przy beforeTracking). */
D({ doses:{ [today]: { 0:{ status:"missed", dose:0, source:"manual" } } } });
check(A.dayStatus(today)==="missed",
      "reczne 'nie wziete' na dzis jest respektowane, a nie ukrywane");

/* Stan wyjsciowy z powrotem - kolejna sekcja liczy na te same wpisy. */
D({ doses:{
  [shift(-3)]: { 0:{ status:"taken", dose:1, source:"device" } },
  [shift(-2)]: { 0:{ status:"taken", dose:0.5, source:"manual" } },
  [shift(-1)]: { 0:{ status:"missed", dose:0, source:"device" } },
}});

head("Dawka standardowa 0,5 tabletki");
A.__setState({ cfg:{ defaultDose:0.5 } });
check(A.dayStatus(shift(-2))==="taken", "przy standardzie 0,5 pol tabletki to pelna dawka");
check(A.dayStatus(shift(-3))==="taken", "1 tabl. przy standardzie 0,5 nadal zielone");
A.__setState({ cfg:{ defaultDose:1 } });

/* ═══════════ 3. STREFA CZASOWA ═══════════ */
head("Przeliczanie czasu urzadzenia");
D();
const t0800 = Math.floor(Date.UTC(2026,6,31,6,0,0)/1000);   /* 08:00 czasu PL */
check(A.devKey(t0800)==="2026-07-31", "08:00 lokalnie -> " + A.devKey(t0800));
check(A.devHM(t0800)==="08:00", "godzina lokalna -> " + A.devHM(t0800));

const t2330 = Math.floor(Date.UTC(2026,6,31,21,30,0)/1000); /* 23:30 PL */
check(A.devKey(t2330)==="2026-07-31", "23:30 lokalnie to wciaz 31 lipca");
const t0030 = Math.floor(Date.UTC(2026,6,31,22,30,0)/1000); /* 00:30 PL 1 sierpnia */
check(A.devKey(t0030)==="2026-07-31",
      "00:30 nalezy jeszcze do doby z 31 lipca -> " + A.devKey(t0030));
check(A.devHM(t0030)==="00:30", "ale godzina otwarcia zostaje prawdziwa: " + A.devHM(t0030));
check(A.slotMin("08:30")===510, "08:30 = 510 min");

/* ═══════════ 4. REKONCYLIACJA ═══════════ */
head("Zdarzenia z pudelka -> wpisy w kalendarzu");
A.__resetDb();
D({ events:[ { ts:t0800, type:"open", slot:0, battery:80 } ] });
await globalThis.reconcile();
let w = A.__db.data.users.testuid.doses["2026-07-31"]["0"];
check(w.status==="taken" && w.dose===1 && w.source==="device", "otwarcie -> wzięte, 1 tabl., zrodlo=pudelko");

A.__resetDb();
D({ events:[ { ts:t0800, type:"missed", slot:0 } ] });
await globalThis.reconcile();
w = A.__db.data.users.testuid.doses["2026-07-31"]["0"];
check(w.status==="missed" && w.dose===0, "zdarzenie 'missed' -> nie wziete, 0 tabletek");

head("Recznej korekty nie wolno nadpisac");
A.__resetDb();
D({ events:[ { ts:t0800, type:"open", slot:0 } ],
    doses:{ "2026-07-31": { 0:{ status:"taken", dose:0.5, source:"manual" } } } });
await globalThis.reconcile();
check(A.__db.writes.length===0, "wpis reczny zostaje nietkniety (zapisow: " + A.__db.writes.length + ")");

A.__resetDb();
D({ events:[ { ts:t0800, type:"missed", slot:0 } ],
    doses:{ "2026-07-31": { 0:{ status:"taken", dose:1, source:"device" } } } });
await globalThis.reconcile();
check(A.__db.writes.length===0, "'missed' nie kasuje juz zapisanego przyjecia");

head("Odpornosc na duplikaty i brak numeru dawki");
/* Zapis idzie teraz TRANSAKCJA na sciezke (D35), nie jednym zbiorczym
   update() - kazdy wpis ma wiec wlasne pole `path`, a nie klucze wewnatrz
   `val`. Liczymy WIEC unikalne sciezki, nie klucze obiektu wartosci.    */
A.__resetDb();
D({ events:[ { ts:t0800, type:"open", slot:0 }, { ts:t0800+120, type:"open", slot:0 } ] });
await globalThis.reconcile();
const paths = new Set(A.__db.writes.map(x => x.path));
check(paths.size===1, "dwa otwarcia tego samego dnia -> jeden wpis (" + paths.size + ")");

A.__resetDb();
D({ events:[ { ts:t0800, type:"open", slot:-1 } ] });
await globalThis.reconcile();
check(!!A.__db.data.users?.testuid?.doses?.["2026-07-31"], "brak numeru dawki -> przy jednej dawce dziennie trafia do slotu 0");

A.__resetDb();
D({ events:[ { ts:0, type:"open", slot:0 } ] });
await globalThis.reconcile();
check(A.__db.writes.length===0, "zdarzenie bez czasu jest pomijane");

A.__resetDb();
D({ cfg:{ schedule:["08:00","20:00"] }, events:[ { ts:t0800, type:"open", slot:-1 } ] });
await globalThis.reconcile();
check(!!A.__db.data.users?.testuid?.doses?.["2026-07-31"]?.["0"], "dwie dawki: 08:00 dopasowane po godzinie do slotu 0");

/* ═══════════ 5. LICZNIK TABLETEK ═══════════ */
head("Odejmowanie tabletek z opakowania");
A.__resetDb();
D({ cfg:{ pillsLeft:100, pillsCountedUntil:shift(-4) },
    doses:{ [shift(-3)]:{0:{status:"taken",dose:1}},
            [shift(-2)]:{0:{status:"taken",dose:0.5}},
            [shift(-1)]:{0:{status:"missed",dose:0}},
            [today]:    {0:{status:"taken",dose:1}} } });
await A.settlePills();
check(A.cfg.pillsLeft===98.5, "100 - 1 - 0,5 = " + A.cfg.pillsLeft + " (dzis jeszcze nie odjete)");
check(A.cfg.pillsCountedUntil===shift(-1), "znacznik przesuniety na " + A.cfg.pillsCountedUntil);

const beforeSecond = A.cfg.pillsLeft;
await A.settlePills();
check(A.cfg.pillsLeft===beforeSecond, "powtorne przeliczenie nie odejmuje drugi raz");

A.__resetDb();
D({ cfg:{ pillsLeft:10, pillsCountedUntil:shift(-1) }, doses:{ [today]:{0:{status:"taken",dose:1}} } });
await A.settlePills();
check(A.cfg.pillsLeft===10, "dzisiejsza dawka nie jest jeszcze rozliczana");

A.__resetDb();
D({ cfg:{ pillsLeft:0.5, pillsCountedUntil:shift(-3) },
    doses:{ [shift(-2)]:{0:{status:"taken",dose:1}} } });
await A.settlePills();
check(A.cfg.pillsLeft===0, "licznik nie schodzi ponizej zera (" + A.cfg.pillsLeft + ")");

/* B4: dzien doslany WSTECZ, starszy od juz rozliczonych. Przy liczeniu
   roznicowym przepadal na zawsze i licznik pokazywal wiecej niz w pudelku. */
A.__resetDb();
D({ cfg:{ pillsLeft:100, pillsCountedUntil:shift(-4) },
    doses:{ [shift(-1)]:{0:{status:"taken",dose:1}} } });
await A.settlePills();
check(A.cfg.pillsLeft===99, "recznie dopisany wczorajszy dzien odjety (" + A.cfg.pillsLeft + ")");
check(A.cfg.pillsBase===100 && A.cfg.pillsBaseFrom===shift(-3),
      "migracja: baza 100 od " + A.cfg.pillsBaseFrom);
/* Teraz pudelko wraca z wyjazdu i dosyla dzien STARSZY niz wczoraj. */
A.__setState({ doses:{ [shift(-3)]:{0:{status:"taken",dose:1}},
                       [shift(-1)]:{0:{status:"taken",dose:1}} } });
await A.settlePills();
check(A.cfg.pillsLeft===98, "dzien doslany wstecz tez sie odejmuje (" + A.cfg.pillsLeft + ")");

/* Recznie policzone tabletki = stan TERAZ. Dni zamkniete wczesniej sa juz
   w tej liczbie, wiec pudelko dosylajac je pozniej nie moze odjac drugi raz. */
A.__resetDb();
D();
await globalThis.addPills(50);
check(A.cfg.pillsBaseFrom===today, "reczny wpis ustawia baze na dzis");
A.__setState({ doses:{ [shift(-2)]:{0:{status:"taken",dose:1}},
                       [shift(-1)]:{0:{status:"taken",dose:1}} } });
await A.settlePills();
check(A.cfg.pillsLeft===50, "dawki sprzed reczonego przeliczenia nie odejmuja sie (" + A.cfg.pillsLeft + ")");

/* ═══════════ 6. INR ═══════════ */
head("Ocena wyniku INR");
D({ cfg:{ inrMin:2.0, inrMax:3.0 } });
check(A.inrState(2.4).txt==="w zakresie",     "2,4 w zakresie 2,0-3,0");
check(A.inrState(2.0).txt==="w zakresie",     "2,0 na granicy = w zakresie");
check(A.inrState(3.0).txt==="w zakresie",     "3,0 na granicy = w zakresie");
check(A.inrState(1.7).txt==="poniżej zakresu","1,7 ponizej");
check(A.inrState(3.6).txt==="powyżej zakresu","3,6 powyzej");
A.__setState({ cfg:{ inrMin:2.5, inrMax:3.5 } });
check(A.inrState(2.4).txt==="poniżej zakresu","po zmianie zakresu 2,4 jest juz za nisko");
A.__setState({ cfg:{ inrMin:2.0, inrMax:3.0 } });

head("Wykres INR");
D({ inr:{ "2026-07-01":{value:2.1,ts:1}, "2026-07-15":{value:3.4,ts:2}, "2026-07-29":{value:2.4,ts:3} } });
const chart = A.inrChart(Object.keys(A.inr).sort());
check(chart.includes("<polyline"), "linia przebiegu narysowana");
check((chart.match(/<circle/g)||[]).length===3, "trzy punkty pomiarowe");
check(chart.includes("rgba(52,211,153,.14)"), "pasmo terapeutyczne obecne");
check(A.inrChart([]).includes("po pierwszym pomiarze"), "brak danych -> komunikat zamiast pustego wykresu");
check(A.inrChart(["2026-07-01"]).includes("<circle"), "pojedynczy pomiar tez sie rysuje");

/* ═══════════ 7. KALENDARZ + RENDER ═══════════ */
head("Renderowanie bez wyjatkow");
/* Kalendarz pokazuje BIEZACY miesiac, wiec do testu siatki uzywamy dni,
   ktore na pewno w nim wypadaja (1-28), a nie przesuniec wzgledem dzis.

   MIESIAC BIERZEMY Z `today`, NIE Z `new Date()` - to nie to samo.
   Doba lekowa konczy sie o DAY_START_HOUR (3:00), wiec miedzy polnoca
   a trzecia `todayKey()` wskazuje DZIEN POPRZEDNI. Pierwszego dnia
   miesiaca o 01:xx kalendarz rysuje wiec jeszcze miesiac miniony, a
   `new Date()` byloby juz w nowym - i test szukal dni w siatce, ktorej
   nigdy nie mial zobaczyc. Ten sam blad co N3, tylko od drugiej strony:
   test zakladal wlasny miesiac zamiast tego, ktory rysuje aplikacja.
   Zlapane 1 wrzesnia 2026 o 01:51 w strefie Etc/GMT-6.              */
const inMonth = d => { const [y, m] = today.split("-").map(Number);
  return A.dateKey(new Date(y, m - 1, d)); };

D({ doses:{ [inMonth(3)]:{0:{status:"taken",dose:1,source:"device",ts:t0800}} },
    inr:{ [inMonth(5)]:{value:2.4,ts:t0800} } });
let threw = null;
try { A.renderCalendar(); A.renderToday(); A.renderInr(); A.renderPills(); }
catch(e){ threw = e; }
check(!threw, "wszystkie ekrany renderuja sie bez bledu: " + (threw?.message||"ok"));
const grid = document.getElementById("calGrid").innerHTML;
check(grid.includes('class="day'), "siatka kalendarza wygenerowana");
check((grid.match(/data-k="/g)||[]).length >= 28, "miesiac ma komplet dni ("
      + (grid.match(/data-k="/g)||[]).length + ")");
check(grid.includes('class="inr"'), "dzien z pomiarem INR ma znacznik");
check(grid.includes(`data-k="${inMonth(15)}"`), "15. dzien miesiaca obecny w siatce");
check(grid.includes(`data-k="${today}"`), "dzisiejszy dzien obecny w siatce");
check(grid.includes("td\"") || grid.includes("today"), "dzis wyrozniony obwodka");
const adh = document.getElementById("adherence").textContent;
check(adh === "–" || adh.endsWith("%"), "skutecznosc: " + adh);

head("Puste dane nie wywalaja aplikacji");
D();
threw = null;
try { A.renderCalendar(); A.renderToday(); A.renderInr(); A.renderPills(); } catch(e){ threw = e; }
check(!threw, "brak jakichkolwiek danych: " + (threw?.message||"ok"));
check(document.getElementById("pillsBig").textContent==="–", "licznik pokazuje kreske zamiast NaN");

/* ═══════════ 8. RAPORT ═══════════ */
head("Raport dla lekarza");
D({ doses:{ [shift(-2)]:{0:{status:"taken",dose:1,source:"device",ts:t0800}},
            [shift(-1)]:{0:{status:"missed",dose:0,source:"device",ts:t0800}} },
    inr:{ [shift(-1)]:{value:2.4,ts:t0800} } });
const rows = A.collectRows(5);
check(rows.length===5, "5 dni = " + rows.length + " wierszy");
check(rows[rows.length-1].key===today, "ostatni wiersz to dzisiaj");
check(rows.find(r=>r.key===shift(-2)).status==="taken", "dzien przyjecia oznaczony");
check(rows.find(r=>r.key===shift(-1)).status==="missed", "dzien pominiety oznaczony");
check(rows.find(r=>r.key===shift(-1)).inr==="2,4", "INR trafil do raportu");
check(rows.find(r=>r.key===today).status==="", "dzis nie jest jeszcze oceniany");
check(rows.find(r=>r.key===shift(-4)).status==="missed", "starszy dzien bez wpisu = pominiety");
check(rows.find(r=>r.key===shift(-2)).src==="pudełko", "zrodlo wpisu w raporcie");

head("Formatowanie liczb i bezpieczenstwo HTML");
check(A.nf(0.5)==="0,5", "przecinek dziesietny: " + A.nf(0.5));
check(A.nf(1)==="1", "liczba calkowita bez przecinka");
check(A.nf(98.5)==="98,5", "98,5");
check(A.esc('<img src=x onerror="a">')==="&lt;img src=x onerror=&quot;a&quot;&gt;", "znaczniki HTML sa neutralizowane");
check(A.relTime(30)==="przed chwilą" && A.relTime(7200)==="2 godz. temu" && A.relTime(86400*2)==="2 dni temu",
      "opisy czasu: " + A.relTime(30) + " / " + A.relTime(7200) + " / " + A.relTime(86400*2));

/* ═══════════ 9. GODZINA PRZYJECIA ═══════════ */
head("Zapis rzeczywistej godziny otwarcia");
A.__resetDb();
D({ events:[ { ts:t0800, type:"open", slot:0 } ] });
await globalThis.reconcile();
let rec = A.__db.data.users.testuid.doses["2026-07-31"]["0"];
check(rec.openTs===t0800, "godzina otwarcia zapisana osobno jako openTs");
check(A.openTimeOf(rec)===t0800, "openTimeOf odczytuje godzine z pudelka");
check(A.openTimeOf({ source:"manual", ts:12345 })===null,
      "wpis czysto reczny nie udaje zmierzonej godziny");
check(A.openTimeOf({ source:"device", ts:t0800 })===t0800,
      "starszy wpis bez openTs nadal dziala (zgodnosc wstecz)");
check(A.openTimeOf(null)===null, "brak wpisu nie wywala funkcji");
check(A.openMinutes({ openTs:t0800 })===480, "08:00 = 480 minut");

head("Formatowanie godzin i odchylen");
check(A.hm(480)==="08:00", "480 min -> " + A.hm(480));
check(A.hm(495)==="08:15", "495 min -> " + A.hm(495));
check(A.hm(null)==="—", "brak danych -> kreska");
check(A.hm(0)==="00:00", "polnoc -> " + A.hm(0));

/* ═══════════ 10. ANALIZA ═══════════ */
head("Statystyki por przyjmowania");
const at = (dayOffset, hour, min) => {
  const d = new Date(); d.setDate(d.getDate()-dayOffset);
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), hour-2, min)/1000);
};
const dose = (o,h,m) => ({ 0:{ status:"taken", dose:1, source:"device",
                              ts:at(o,h,m), openTs:at(o,h,m) } });
D({ cfg:{ schedule:["08:00"], defaultDose:1 }, doses:{
  [shift(-1)]: dose(1, 8, 10),
  [shift(-2)]: dose(2, 8, 0),
  [shift(-3)]: dose(3, 7, 50),
  [shift(-4)]: dose(4,10, 30),
  [shift(-5)]: { 0:{ status:"missed", dose:0, source:"device", ts:at(5,8,0) } },
}});
let an = A.analyze(6);
check(an.n===4, "cztery dni z zarejestrowana godzina (" + an.n + ")");
check(an.taken===4 && an.missed===1, "4 wziete, 1 pominieta (" + an.taken + "/" + an.missed + ")");
check(an.median===485, "mediana 08:05 = " + A.hm(an.median));
check(an.earliest===470 && an.latest===630, "zakres " + A.hm(an.earliest) + "–" + A.hm(an.latest));
/* Zwartosc mierzona wzgledem WLASNEJ sredniej (517 min), nie wzgledem
   godziny przypomnienia - nikt Kubie pory nie zapisal. D54.          */
check(an.withinMean60===3, "trzy dawki w ±60 min od wlasnej sredniej (" + an.withinMean60 + ")");
/* Analiza nie wie nic o przypomnieniach: godzine mozna zmienic, a przypomnien
   moze byc kilka - kazda liczba od nich zalezna zestarzeje sie cicho. D55. */
check(an.plan===undefined && an.beforeReminder===undefined,
      "analiza nie zna godziny przypomnienia");
check(an.meanDev===undefined && an.within30===undefined,
      "odchylenie od planu i punktualnosc znikly z analizy");
check(an.hist[8]===2 && an.hist[7]===1 && an.hist[10]===1,
      "histogram: 7h=" + an.hist[7] + " 8h=" + an.hist[8] + " 10h=" + an.hist[10]);
check(an.sd > 0, "rozrzut policzony: ±" + Math.round(an.sd) + " min");

/* ── D53: godziny liczone w ramie DOBY LEKOWEJ, nie od polnocy ──
   Dwie dawki oddalone o 74 minuty (22:50 i 00:04). Liczone od polnocy daja
   srednia 11:27 i rozrzut ±683 min - liczby z sufitu, dokladnie te, ktore
   Kuba zobaczyl na ekranie ("± 387 min, od 00:04 do 22:50").          */
head("Godziny w ramie doby lekowej");
D({ cfg:{ schedule:["20:00"], defaultDose:1 }, doses:{
  [shift(-1)]: dose(1, 22, 50),
  [shift(-2)]: dose(2,  0,  4),
}});
an = A.analyze(4);
check(an.n===2, "dwie zarejestrowane godziny (" + an.n + ")");
check(A.hm(an.mean)==="23:27", "srednia 23:27, a nie poludnie: " + A.hm(an.mean));
check(Math.round(an.sd)===37, "rozrzut ±37 min zamiast ±683 (±" + Math.round(an.sd) + ")");
check(an.earliest===22*60+50 && an.latest===4,
      "najwczesniej 22:50, najpozniej 00:04: " + A.hm(an.earliest) + " – " + A.hm(an.latest));
/* Obie mieszcza sie w ±60 min od WLASNEJ sredniej (23:27), choc od godziny
   przypomnienia (20:00) dzieli je 3-4 godziny. Zwartosc to nie zgodnosc. */
check(an.withinMean60===2, "obie dawki w ±60 min od wlasnej sredniej (" + an.withinMean60 + ")");
check(A.sredniaPora([1435, 5])===0,
      "srednia z 23:55 i 00:05 to polnoc (" + A.hm(A.sredniaPora([1435,5])) + ")");
check(A.sredniaPora([])===null, "brak godzin nie daje zmyslonej sredniej");
check(A.kwantyl([], 0.25)===null, "kwantyl z pustej listy to null");

/* ═══════════ ODSTEP MIEDZY DAWKAMI (D57) ═══════════
   Godzina na zegarze jest Kuby. Ile godzin minelo od poprzedniej tabletki
   jest juz wlasnoscia leku - i tego nie mierzyl dotad nikt.           */
head("Odstep miedzy dawkami");
D({ cfg:{ schedule:["20:00"], defaultDose:1 }, doses:{
  [shift(-3)]: dose(3, 20, 0),
  [shift(-2)]: dose(2, 23, 0),   // 27 h po poprzedniej
  [shift(-1)]: dose(1, 14, 0),   // 15 h po poprzedniej
}});
an = A.analyze(5);
check(an.gapN===2, "dwie pary kolejnych dni (" + an.gapN + ")");
check(Math.round(an.gapAvg)===21*60, "sredni odstep 21 h (" + A.godzTxt(an.gapAvg) + ")");
check(Math.round(an.gapMin)===15*60 && Math.round(an.gapMax)===27*60,
      "od " + A.godzTxt(an.gapMin) + " do " + A.godzTxt(an.gapMax));
check(A.godzTxt(1445)==="24 h 05 min", "24 h 05 min zamiast zawinietych 5 min: " + A.godzTxt(1445));

/* Dzien pominiety w srodku: przerwa ~48 h to NIE jest nieregularnosc,
   tylko pominiecie - i mamy je liczone osobno. Wrzucone do sredniej
   przesunelaby ja o kilkanascie godzin i zamienila miare rytmu w miare
   pominiec, czyli w to samo, co pokazuje kafelek regularnosci.        */
D({ cfg:{ schedule:["20:00"], defaultDose:1 }, doses:{
  [shift(-3)]: dose(3, 20, 0),
  [shift(-2)]: { 0:{ status:"missed", dose:0, source:"device", ts:at(2,20,0) } },
  [shift(-1)]: dose(1, 20, 0),
}});
an = A.analyze(5);
check(an.gapN===0, "para przez dzien pominiety nie wchodzi do odstepow (" + an.gapN + ")");
check(an.gapAvg===null, "bez par nie ma zmyslonej sredniej");
check(A.dniMiedzy("2026-08-08","2026-08-09")===1, "sasiednie dni to jeden dzien roznicy");
check(A.dniMiedzy("2026-10-24","2026-10-26")===2, "przez zmiane czasu nadal dwa dni");
check(A.odstepyZPunktow([])!== null && A.odstepyZPunktow([]).length===0,
      "pusta lista punktow nie wywala odstepow");

head("Licznik od poprzedniej dawki");
check(A.trwanieTxt(0)==="0 min 00 s", "zero: " + A.trwanieTxt(0));
check(A.trwanieTxt(65)==="1 min 05 s", "sekundy dwucyfrowe: " + A.trwanieTxt(65));
check(A.trwanieTxt(3600*14 + 60*32 + 7)==="14 h 32 min 07 s",
      "14 h 32 min 07 s: " + A.trwanieTxt(3600*14+60*32+7));
check(A.trwanieTxt(86400*2 + 3600)==="2 d 1 h 0 min 00 s", "doby tez: " + A.trwanieTxt(86400*2+3600));


check(A.trwanieTxt(null)==="—", "brak danych to kreska");

D({ cfg:{ schedule:["20:00"], defaultDose:1 }, doses:{
  [shift(-2)]: dose(2, 20, 0), [shift(-1)]: dose(1, 22, 50) } });
let ost = A.ostatniaDawka();
check(ost.ts===at(1,22,50), "wybrana NAJPOZNIEJSZA dawka, nie ostatni klucz w obiekcie");
check(ost.zmierzona===true, "godzina pochodzi z pomiaru pudelka");
/* Reczna korekta nie ma zmierzonej godziny - wolno jej uzyc, ale nie wolno
   udawac, ze to pomiar. */
D({ doses:{ [shift(-1)]:{ 0:{ status:"taken", dose:1, source:"manual", ts:at(1,12,0) } } } });
ost = A.ostatniaDawka();
check(ost.zmierzona===false, "wpis reczny oznaczony jako nie-pomiar");
check(A.kiedyDawkaTxt(ost).includes("orientacyjna"), "i powiedziane wprost: " + A.kiedyDawkaTxt(ost));
D();
check(A.ostatniaDawka()===null, "bez dawek nie ma od czego liczyc");

/* Sekundy maja chodzic z PRAWDZIWEGO zegara, a nie z wartosci policzonej
   raz przy rysowaniu. Dwa odczyty w odstepie sekundy musza sie roznic. */
D({ cfg:{ schedule:["20:00"], defaultDose:1 },
    doses:{ [shift(-1)]: dose(1, 20, 0) } });
/* Zegar PRZYPINAMY do znacznika dawki, a nie do "teraz". run_all.sh puszcza
   testy o szesciu porach doby w losowych strefach - przy porze wczesniejszej
   niz dawka roznica wychodzila ujemna, licznik pokazywal 0 i test raz
   przechodzil, raz nie. To ta sama pulapka co N3: kontrola zalezna od
   godziny uruchomienia nie mierzy kodu, tylko zegar maszyny.          */
const prawdziweNow = Date.now;
const bazaTs = at(1, 20, 0) + 3600*14 + 60*32 + 7;   // 14 h 32 min 07 s po dawce
Date.now = () => bazaTs * 1000;
A.odswiezOdDawki();
const pierwszy = document.getElementById("odDawki").textContent;
Date.now = () => bazaTs * 1000 + 1000;
A.odswiezOdDawki();
const drugi = document.getElementById("odDawki").textContent;
Date.now = prawdziweNow;
check(pierwszy==="14 h 32 min 07 s", "licznik liczy od znacznika dawki: " + pierwszy);
check(pierwszy !== drugi, "po sekundzie licznik pokazuje inna wartosc: "
      + pierwszy + " -> " + drugi);
check(/\d+ h \d+ min \d\d s$/.test(drugi), "format licznika: " + drugi);

/* Licznik ma sie pokazac na ekranie glownym sam z siebie, a nie dopiero
   po wejsciu w analize - po to jest na karcie "Dzisiaj".              */
/* classList, nie className: atrapa DOM trzyma klasy w Secie i `className`
   nigdy ich nie widzi. Pierwsza wersja tego testu przechodzila zawsze,
   bo pytala o pusty napis - dokladnie pulapka z D45.                  */
A.renderToday();
check(!document.getElementById("odDawkiRow").classList.contains("hide"),
      "wiersz licznika widoczny po narysowaniu ekranu glownego");
check(document.getElementById("odDawkiKiedy").textContent.includes("o "),
      "z godzina poprzedniej dawki: " + document.getElementById("odDawkiKiedy").textContent);
D();
A.renderToday();
check(document.getElementById("odDawkiRow").classList.contains("hide"),
      "bez ani jednej dawki wiersz jest schowany, a nie pokazuje zera");

head("Ile przypomnien wolno ustawic");
check(A.MAX_PRZYPOMNIEN===12, "sufit taki sam jak w firmware (" + A.MAX_PRZYPOMNIEN + ")");
D({ cfg:{ schedule:["08:00"], defaultDose:1 } });
for (let i = 0; i < 20; i++) window.addSlot();
check(A.cfg.schedule.length===12, "dziesiec zmiesci sie z zapasem, trzynastego nie ma ("
      + A.cfg.schedule.length + ")");

head("Przedzial, w ktorym miesci sie polowa dawek");
D({ cfg:{ schedule:["20:00"], defaultDose:1 }, doses:{
  [shift(-1)]: dose(1, 14, 0), [shift(-2)]: dose(2, 18, 0),
  [shift(-3)]: dose(3, 20, 0), [shift(-4)]: dose(4, 23, 0),
}});
an = A.analyze(5);
check(A.hm(an.q1)==="17:00" && A.hm(an.q3)==="20:45",
      "polowa dawek miedzy " + A.hm(an.q1) + " a " + A.hm(an.q3));
/* Ta sama statystyka przy DWOCH przypomnieniach i przy zmienionej godzinie -
   liczby musza wyjsc identyczne, bo opisuja otwarcia, nie harmonogram. D55. */
const q1a = an.q1, q3a = an.q3, srA = an.mean, zwA = an.withinMean60;
D({ cfg:{ schedule:["07:30","23:00"], defaultDose:1 }, doses:{
  [shift(-1)]: dose(1, 14, 0), [shift(-2)]: dose(2, 18, 0),
  [shift(-3)]: dose(3, 20, 0), [shift(-4)]: dose(4, 23, 0),
}});
an = A.analyze(5);
check(an.q1===q1a && an.q3===q3a && an.mean===srA && an.withinMean60===zwA,
      "dwa przypomnienia o innych porach nie ruszaja statystyki godzin");

head("Dzisiejszy dzien wchodzi do skutecznosci dopiero, gdy sie rozstrzygnie");

/* Ten sam blad co czerwona kratka w kalendarzu, tylko drozszy: skutecznosc
   to liczba, ktora oglada lekarz. "Missed" przyslane przez pudelko po
   ostatnim przypomnieniu wciagalo DZISIAJ do mianownika jako pominiete -
   o 20:06, przy tabletce, ktora Kuba bierze o 22:00. Wynik spadal, a potem
   sam sie cofal.                                                        */
D({ cfg:{ schedule:["20:00"], defaultDose:1 }, doses:{
  [shift(-1)]: dose(1, 20, 0),
  [today]:     { 0:{ status:"missed", dose:0, source:"device" } },
}});
an = A.analyze(2);
check(an.taken===1 && an.missed===0,
      "dzisiejsze 'missed' z pudelka nie liczy sie jako pominieta dawka");
check(an.total===1, "...i nie wchodzi do mianownika (" + an.total + ")");

/* Wzieta dawka rozstrzyga dzien od razu - jest czym sie pochwalic. */
D({ cfg:{ schedule:["20:00"], defaultDose:1 }, doses:{
  [shift(-1)]: dose(1, 20, 0),
  [today]:     { 0:{ status:"missed", dose:0, source:"device" },
                 1:{ status:"taken",  dose:1, source:"device" } },
}});
an = A.analyze(2);
check(an.taken===2 && an.total===2,
      "ale tabletka wzieta po alarmie liczy sie tego samego dnia");

/* Okno 2 dni: dzis + wczoraj. Szersze wciagneloby dni bez wpisu, ktore
   slusznie licza sie jako pominiete i zaciemnilyby to, co tu mierzymy.

   Wczoraj rozstrzyga sie normalnie - inaczej pominiete dawki znikalyby. */
D({ cfg:{ schedule:["20:00"], defaultDose:1 }, doses:{
  [shift(-1)]: { 0:{ status:"missed", dose:0, source:"device" } },
}});
an = A.analyze(2);
check(an.missed===1 && an.total===1,
      "wczorajsze pominiecie nadal sie liczy - nie chowamy zlych dni");

head("Reczne korekty nie zaklamuja godzin");
D({ cfg:{ schedule:["08:00"] }, doses:{
  [shift(-1)]: { 0:{ status:"taken", dose:1, source:"manual",
                     ts:Math.floor(new Date(shift(-1)+"T12:00:00").getTime()/1000) } } }});
an = A.analyze(3);
check(an.taken===1, "reczny wpis liczy sie do regularnosci");
check(an.n===0, "ale NIE wchodzi do statystyki godzin (" + an.n + ")");
check(an.median===null, "brak zmyslonej mediany");

head("Podzial na dni tygodnia");
D({ cfg:{ schedule:["08:00"] }, doses:{
  [shift(-1)]: dose(1,8,0), [shift(-2)]: dose(2,8,0),
  [shift(-7)]: { 0:{ status:"missed", dose:0, source:"device", ts:at(7,8,0) } } }});
an = A.analyze(8);
const dowSum = an.byDow.reduce((a,d)=>a+d.total,0);
check(dowSum===7, "kazdy zamkniety dzien trafil do dnia tygodnia (" + dowSum + ")");
const d1 = (new Date(shift(-1)+"T12:00:00").getDay()+6)%7;
check(an.byDow[d1].taken===1, "wczorajszy dzien policzony we wlasciwym dniu tygodnia");

head("Analiza pustych danych");
D();
an = A.analyze(30);
check(an.n===0 && an.median===null && an.sd===null, "brak danych nie wywala statystyk");
check(an.hist.every(v=>v===0), "histogram wyzerowany");
check(!isNaN(an.taken) && !isNaN(an.missed), "liczniki nie sa NaN");

/* ═══════════ ODSTEP MIEDZY POMIARAMI INR ═══════════
   Aplikacja NIE decyduje, jak czesto mierzyc - odstep podaje uzytkownik.
   Tu sprawdzamy sama arytmetyke dat i to, ze nowy pomiar przesuwa termin. */
head("Odstep miedzy pomiarami INR");

D({ cfg:{}, inr:{} });
check(A.inrOdstep() === 21, "domyslnie 3 tygodnie (" + A.inrOdstep() + ")");
check(A.inrTerminKey() === null, "bez pomiarow nie ma terminu");
check(A.inrDoTerminu() === null, "i nie ma czego odliczac");

D({ cfg:{ inrEveryDays:0 }, inr:{ [shift(-5)]:{ value:2.4, ts:at(5,12,0) } } });
check(A.inrOdstep() === 0, "zero wylacza przypominanie");
check(A.inrTerminKey() === null, "wylaczone = brak terminu mimo pomiaru");

/* Pomiar 10 dni temu, odstep 21 -> termin za 11 dni. */
D({ cfg:{ inrEveryDays:21 }, inr:{ [shift(-10)]:{ value:2.4, ts:at(10,12,0) } } });
check(A.inrDoTerminu() === 11, "10 dni po pomiarze zostaje 11 dni (" + A.inrDoTerminu() + ")");

/* Dokladnie w dniu terminu: zero, nie liczba ujemna. */
D({ cfg:{ inrEveryDays:21 }, inr:{ [shift(-21)]:{ value:2.4, ts:at(21,12,0) } } });
check(A.inrDoTerminu() === 0, "w dniu terminu dokladnie 0 (" + A.inrDoTerminu() + ")");

/* Po terminie liczba UJEMNA - na tym opiera sie ostrzezenie w kafelku. */
D({ cfg:{ inrEveryDays:21 }, inr:{ [shift(-30)]:{ value:2.4, ts:at(30,12,0) } } });
check(A.inrDoTerminu() === -9, "9 dni po terminie to -9 (" + A.inrDoTerminu() + ")");

/* NAJWAZNIEJSZE: nowy pomiar przesuwa termin sam z siebie. Gdyby liczyl sie
   od pierwszego zamiast od ostatniego, termin zostawalby w przeszlosci na
   zawsze i ostrzezenie nigdy by nie zgaslo.                              */
D({ cfg:{ inrEveryDays:21 }, inr:{
  [shift(-30)]:{ value:2.4, ts:at(30,12,0) },
  [shift(-2)] :{ value:2.6, ts:at(2,12,0)  } } });
check(A.inrDoTerminu() === 19,
      "liczy od OSTATNIEGO pomiaru, nie pierwszego (" + A.inrDoTerminu() + ")");

/* Wpis bez liczbowego wyniku nie moze udawac pomiaru i przesuwac terminu. */
D({ cfg:{ inrEveryDays:21 }, inr:{
  [shift(-30)]:{ value:2.4, ts:at(30,12,0) },
  [shift(-1)] :{ ts:at(1,12,0) } } });
check(A.inrDoTerminu() === -9,
      "wpis bez pola value nie przesuwa terminu (" + A.inrDoTerminu() + ")");

check(A.dniTxt(1) === "1 dzień", "odmiana: 1 dzien");
check(A.dniTxt(5) === "5 dni",   "odmiana: 5 dni");

/* TU BYL BLAD: pierwsza wersja oznaczala termin sama przerywana ramka wokol
   kratki. Technicznie dzialalo, praktycznie Kuba tego NIE ZAUWAZYL - szukal
   ikonki, bo tak oznaczone sa dni z pomiarem. Test pilnuje teraz IKONKI,
   a nie samej klasy CSS, bo to ikonka jest tym, co widac.

   TU BYL DRUGI BLAD, tym razem w samym tescie: termin = dzis + 21 dni.
   Gdy "dzis" wypada w ostatniej dekadzie miesiaca (w sierpniu - od 11.),
   termin przeskakuje do nastepnego miesiaca, a kalendarz domyslnie
   pokazuje TEN "dzis" - wiec dnia terminu nie ma na siatce w ogole i test
   pada, choc kod jest poprawny. Zalapalo to dopiero losowe TZ w 2b/10,
   ale bez niego padloby samo, gdy tylko "dzis" przesunieloby sie za 10.
   Kazda z dwoch sprawdzanych kratek jest wiec renderowana we WLASCIWYM
   dla siebie miesiacu, a nie w tym, w ktorym akurat jest "teraz".        */
D({ cfg:{ inrEveryDays:21 }, inr:{ [today]:{ value:2.5, ts:at(0,12,0) } } });
const termKeyTest = A.inrTerminKey();
const [termRok, termMies] = termKeyTest.split("-").map(Number);

A.__setView(termRok, termMies - 1);
A.renderCalendar();
{
  const kal = document.getElementById("calGrid").innerHTML;
  check(kal.includes("inrdue-i"), "dzien terminu ma widoczna IKONKE, nie samo obramowanie");
  check((kal.match(/inrdue-i/g)||[]).length === 1, "dokladnie jeden dzien terminu");
}

const [dzisRok, dzisMies] = today.split("-").map(Number);
A.__setView(dzisRok, dzisMies - 1);
A.renderCalendar();
{
  const kal = document.getElementById("calGrid").innerHTML;
  const kratki = kal.split('<div class="day');
  const dzisiaj = kratki.find(k => k.includes('data-k="'+today+'"')) || "";
  check(/class="inr"/.test(dzisiaj) && !/inrdue-i/.test(dzisiaj),
        "dzien Z POMIAREM ma swoj znacznik, nie ikonke terminu");
}

/* Wylaczone przypominanie nie moze zostawiac znacznika na kalendarzu. */
D({ cfg:{ inrEveryDays:0 }, inr:{ [today]:{ value:2.5, ts:at(0,12,0) } } });
A.renderCalendar();
check(!document.getElementById("calGrid").innerHTML.includes("inrdue"),
      "przy wylaczonym przypominaniu kalendarz jest czysty");

head("INR a regularnosc z poprzedzajacego tygodnia");
D({ cfg:{ schedule:["08:00"] }, doses:{
  [shift(-1)]: dose(1,8,0), [shift(-2)]: dose(2,8,30), [shift(-3)]: dose(3,7,30),
  [shift(-4)]: { 0:{ status:"missed", dose:0, source:"device", ts:at(4,8,0) } },
  [shift(-5)]: dose(5,8,0), [shift(-6)]: dose(6,8,0), [shift(-7)]: dose(7,8,0) },
  inr:{ [today]:{ value:2.4, ts:at(0,12,0) } } });
const ctx = A.inrContext(today, 7);
check(ctx.total===7, "okno obejmuje 7 dni PRZED pomiarem (" + ctx.total + ")");
check(ctx.taken===6, "6 z 7 dni z przyjeta dawka (" + ctx.taken + ")");
check(ctx.adherence===86, "regularnosc 86% (" + ctx.adherence + "%)");
check(ctx.avgTime===480, "srednia godzina 08:00 (" + A.hm(ctx.avgTime) + ")");
check(ctx.doseSum===6, "6 tabletek w tygodniu (" + ctx.doseSum + ")");

const ctxEmpty = A.inrContext("2020-01-15", 7);
check(ctxEmpty.taken===0 && ctxEmpty.avgTime===null, "okres bez danych nie psuje wyliczen");

head("Ekran analizy renderuje sie");
D({ cfg:{ schedule:["08:00"] }, doses:{ [shift(-1)]: dose(1,8,10), [shift(-2)]: dose(2,8,40) },
    inr:{ [shift(-1)]:{ value:2.4, ts:at(1,12,0) } } });
document.getElementById("anRange").value = "90";
threw = null;
try { A.renderAnalysis(); } catch(e){ threw = e; }
check(!threw, "renderAnalysis bez wyjatku: " + (threw?.message||"ok"));
check(document.getElementById("anMean").textContent.includes(":"), "srednia godzina wyswietlona: "
      + document.getElementById("anMean").textContent);
check(document.getElementById("anHours").innerHTML.includes("<circle"),
      "wykres por narysowany (kropka na dawke)");
check(document.getElementById("anDow").innerHTML.includes("<rect"), "wykres dni tygodnia narysowany");
check(document.getElementById("anInr").innerHTML.includes("regularności"), "zestawienie INR obecne");
check(document.getElementById("anRytm").innerHTML.includes("rytm-k"), "siatka rytmu narysowana");

/* ANALIZA NIE OCENIA PORY. Sprostowanie Kuby: "jaka pora brania w czasie,
   jak ja moge wziasc o dowolnej godzinie - o 10, o 14, o 18, o 22, nawet
   o 2". Nikt mu nie zapisal pory; ma brac raz dziennie. Miary ODCHYLENIA
   od wlasnej sredniej ("rozrzut", "blisko sredniej", pasmo +-60 min na
   wykresie) oceniaja cos, czego nikt nie wymagal - i przecza instrukcji
   projektu (ograniczenie 4b), ktora mowi to samo od poczatku. D77.     */
const poraTxt = document.getElementById("anPora").innerHTML;
check(poraTxt === "", "przy danych nie ma juz zdania o sredniej porze");
check(!document.getElementById("anHours").innerHTML.includes("stroke-dasharray"),
      "wykres por nie ma linii sredniej");
check(!/opacity="\.1?3"/.test(document.getElementById("anHours").innerHTML),
      "ani pasma wokol niej");
check(document.getElementById("anPoryLeg").textContent.includes("kropka"),
      "podpis mowi, co znaczy kropka, a nie ktora pora jest dobra");
for (const id of ["anSpread","anNear"])
  check(document.getElementById(id).textContent === "",
        `kafelek ${id} (ocena zgodnosci z pora) nie jest juz wypelniany`);
check(!poraTxt.includes("zaplanowaną godziną") && !poraTxt.includes("przed zaplanowaną"),
      "kafelek nie ocenia juz odchylenia od planu");
/* Cala karta analizy - nie tylko zdanie pod kafelkami - ma milczec
   o przypomnieniach. Sprawdzamy tekst kafelkow razem z podpisami.      */
const kartaTxt = ["anMean","anMeanSub","anSpread","anSpreadSub","anNear","anNearSub"]
  .map(id => document.getElementById(id).textContent).join(" ") + " " + poraTxt;
check(!/przypomnien/i.test(kartaTxt) && !/przypomni/i.test(kartaTxt),
      "karta analizy nie wspomina o przypomnieniach: " + kartaTxt);

/* Os PIONOWA wykresu por idzie w kolejnosci DOBY LEKOWEJ: 22:50 stoi WYZEJ
   niz 00:04, bo to sasiadujace ze soba pory tego samego wieczora. Gdyby os
   szla od polnocy, te dwie dawki wyladowalyby na przeciwnych koncach
   wykresu, a on klamalby o rozrzucie. D53.

   Sprawdzamy na WSPOLRZEDNYCH punktow, nie na etykietach osi - etykiety
   zaleza od zakresu danych, niezmiennik nie.                           */
D({ cfg:{ schedule:["20:00"], defaultDose:1 }, doses:{
  [shift(-1)]: dose(1, 22, 50), [shift(-2)]: dose(2, 0, 4) } });
A.renderAnalysis();
{
  const osHtml = document.getElementById("anHours").innerHTML;
  const cy = klucz => {
    const m = osHtml.match(new RegExp(`cy="([\\d.]+)"[^>]*data-k="${klucz}"`));
    return m ? +m[1] : null;
  };
  const yWieczor = cy(shift(-1)), yPolnoc = cy(shift(-2));
  check(yWieczor != null && yPolnoc != null,
        "obie dawki maja swoje punkty na wykresie");
  check(yWieczor < yPolnoc,
        `22:50 wyzej niz 00:04 (${yWieczor} < ${yPolnoc}) - os idzie doba lekowa`);
  check(/data-k="/.test(osHtml), "punkt pamieta swoj dzien - da sie go dotknac");
}

D();
threw = null;
try { A.renderAnalysis(); } catch(e){ threw = e; }
check(!threw, "ekran analizy przy zerze danych: " + (threw?.message||"ok"));
check(document.getElementById("anHours").innerHTML.includes("kilku dawkach"),
      "zamiast pustego wykresu pokazuje sie komunikat");

head("Raport zawiera godziny z pudelka");
D({ cfg:{ schedule:["08:00"] }, doses:{ [shift(-1)]: dose(1,8,10) } });
const rr = A.collectRows(3).find(r=>r.key===shift(-1));
check(rr.time==="08:10", "godzina w raporcie: " + rr.time);
D({ doses:{ [shift(-1)]:{0:{status:"taken",dose:1,source:"manual",ts:at(1,12,0)}} } });
check(A.collectRows(3).find(r=>r.key===shift(-1)).time==="",
      "wpis reczny bez zmierzonej godziny zostawia kolumne pusta");

/* Lekarz nie zapisal zadnej pory - raport nie moze sugerowac, ze zapisal.
   Zostaja fakty o rozkladzie godzin, znika ocena wzgledem 20:00. D54. */
head("Raport nie ocenia wzgledem godziny przypomnienia");
D({ cfg:{ schedule:["08:00"], defaultDose:1 }, doses:{
  [shift(-1)]: dose(1, 8, 10), [shift(-2)]: dose(2, 22, 40) } });
document.getElementById("repRange").value = "30";
window.makeReport();
const rep = document.getElementById("report").innerHTML;
check(rep.includes("Godzina średnia"), "raport podaje godzine srednia");
check(rep.includes("Dawki w ±60 min od godziny średniej"), "zwartosc liczona wzgledem wlasnej sredniej");
check(rep.includes("Pory nie były zalecone"), "raport mowi wprost, ze pory nikt nie wyznaczyl");
check(!rep.includes("Zaplanowana godzina") && !rep.includes("od planu")
      && !rep.includes("Godzina przypomnienia") && !rep.includes("Ponad godzinę później"),
      "zadnego wiersza mierzacego zgodnosc z wyznaczona godzina");

/* ═══════════ 11. TRWALE LOGOWANIE ═══════════ */
head("Sesja i ekran powitalny");
const html = (await import("node:fs")).readFileSync(
  new URL("../index.html", import.meta.url), "utf8");
check(html.includes("indexedDBLocalPersistence"), "sesja zapisywana w IndexedDB");
check(html.includes("browserLocalPersistence"), "localStorage jako zapas");
check(html.includes("navigator.storage?.persist"), "prosba o nieusuwanie danych przez iOS");
check(html.includes('id="splash"'), "ekran powitalny obecny");
check(/<div id="login" class="hide"/.test(html), "ekran logowania startuje ukryty");
check(html.includes("await authReady"), "logowanie czeka na ustawienie trwalej sesji");
check(html.includes("Wylogować się?"), "wylogowanie wymaga potwierdzenia");

head("Karta pudelka");
const ids = new Set([...html.matchAll(/id="([\w-]+)"/g)].map(m => m[1]));
for (const el of ["batBig","batVolt","battFill","batBar","batEta","lastSync","lastSyncRel",
                  "queueInfo","devInfo","batChip"])
  check(ids.has(el), `element ${el} istnieje w HTML`);

D();
threw = null;
try { A.renderStatus(null); } catch(e){ threw = e; }
check(!threw, "brak danych z pudelka nie wywala karty: " + (threw?.message||"ok"));
check(document.getElementById("batVolt").textContent.includes("nie połączyło"),
      "czytelny komunikat zamiast pustego pola");
check(document.getElementById("lastSync").textContent === "nigdy", "ostatnia synchronizacja: nigdy");

threw = null;
try { A.renderStatus({ battery:63, volt:3.91, lastSeen:Math.floor(Date.now()/1000)-600,
                       fw:"1.0.0", ssid:"Dom", rssi:-58, boots:12, queued:0 }); }
catch(e){ threw = e; }
check(!threw, "karta z danymi renderuje sie: " + (threw?.message||"ok"));
check(document.getElementById("batBig").textContent === "63%", "procent baterii: "
      + document.getElementById("batBig").textContent);
check(document.getElementById("batEta").textContent.includes("dni"), "szacowany czas do ladowania");
check(document.getElementById("lastSyncRel").textContent.includes("min"), "opis wzgledny czasu");

head("Uklad: brak przepelnien");
const css = html.match(/<style>([\s\S]*?)<\/style>/)[1];
check(css.includes("repeat(6,minmax(0,1fr))"), "szesc przyciskow licznika w rownych kolumnach");
check(!/\.pillpad button\{[^}]*flex:1/.test(css), "przyciski nie rozpychaja sie trescia");
check(css.includes("calc(10px + env(safe-area-inset-top))"), "naglowek rezerwuje pasek statusu iOS");
/* Ten test wymagal `padding:0 0 env(safe-area-inset-bottom)` na body -
   i mial to za "brak dublowania". Ale pasek nawigacji jest position:fixed,
   wiec liczy sie wzgledem OKNA: wypelnienie body nie dawalo mu niczego,
   a dokladalo wysokosci pod trescia. Rezerwowac musi ten, kto naprawde
   stoi nad wcieciem - czyli sam pasek.                                  */
check(/nav\{[^}]*padding-bottom:env\(safe-area-inset-bottom\)/.test(css),
      "pasek nawigacji sam rezerwuje miejsce nad wcieciem ekranu");
check(!/body\{[^}]*env\(safe-area-inset-bottom\)/.test(css),
      "a body juz tego nie dubluje");
check((css.match(/min-width:0/g)||[]).length >= 4, "zabezpieczenia flexboxa obecne");
check(css.includes("overflow-wrap:anywhere"), "dlugi tekst sie lamie");

head("Uklad nie moze uciekac w bok");
check(/html,body\{[^}]*overflow-x:hidden/.test(css), "dokument nie przewija sie poziomo");
check(/html,body\{[^}]*max-width:100%/.test(css), "dokument nie jest szerszy niz ekran");
check(css.includes("svg{max-width:100%}"), "wykresy nie rozpychaja strony");
check(/main\{overflow-x:hidden\}/.test(css), "tresc glowna przycieta do szerokosci");

head("Odswiezanie w czasie rzeczywistym");
check(html.includes("goOnline(db)"), "polaczenie wznawiane po powrocie do aplikacji");
check(html.includes('addEventListener("visibilitychange", wakeUpWTle)'),
      "reakcja na powrot z tla");
check(html.includes('window.addEventListener("focus", wakeUpWTle)'), "reakcja na focus");
check(html.includes('window.addEventListener("pageshow", wakeUpWTle)'), "reakcja na pageshow");

/* POWROT DO APLIKACJI TO ODSWIEZENIE W TLE, NIE RECZNE.

   Podpiete wprost (`addEventListener("focus", wakeUp)`) handler dostawal
   od przegladarki OBIEKT ZDARZENIA jako pierwszy argument - czyli jako
   `recznie`. Obiekt jest prawdziwy, wiec kazde przelaczenie sie na
   aplikacje konczylo sie kreciolkiem i toastem „Dane aktualne · 12:34".
   Komunikat przy kazdym otwarciu uczy przewijac komunikaty, a wtedy
   przestaje dzialac ten jeden, ktory ma znaczenie (D11, D74a).       */
check(/const wakeUpWTle = \(\) => wakeUp\(\);/.test(html),
      "powrot z tla idzie przez opakowanie, ktore NIE przekazuje zdarzenia");
for (const zdarzenie of ["visibilitychange", "focus", "pageshow"])
  check(!new RegExp(`addEventListener\\("${zdarzenie}", wakeUp\\)`).test(html),
        `"${zdarzenie}" nie podaje obiektu zdarzenia jako "recznie"`);
check(/window\.odswiez = \(\) => wakeUp\(true\)/.test(html),
      "a przycisk nadal odswieza w trybie recznym");
check(html.includes("setInterval(wakeUp"), "okresowa siatka bezpieczenstwa");
check(html.includes('id="refreshBtn"') && html.includes('onclick="odswiez()"'),
      "reczny przycisk odswiezania w naglowku");
check(/window\.odswiez = \(\) => wakeUp\(true\)/.test(html),
      "odswiezanie dostepne z przycisku, w trybie recznym");

head("Bledy zapisu sa widoczne");
check(html.includes("Nie udało się zapisać do bazy"), "nieudany zapis pokazuje komunikat");
check(/console\.error\("zapis kalendarza:"/.test(html), "blad trafia takze do konsoli");

head("Stare reguly bazy nie moga blokowac kalendarza");
/* D35: zapis idzie teraz przez zapiszReconcile() (transakcja + ponowienie),
   nie jednym zbiorczym update() ze zbiorcza petla po `updates` - stad nowy
   ksztalt retry-bez-openTs.                                             */
check(html.includes("const { openTs, ...slim } = kandydat"),
      "przy odrzuceniu zapisu druga proba idzie bez pol dodanych pozniej");
check(/staleRules\s*=\s*przestarzale/.test(html),
      "staleRules odzwierciedla WYNIK ponowien, nie jest ustawiane na sztywno");
check(html.includes("staleRules = true"), "aplikacja zapamietuje, ze reguly sa stare");
check(/Regu\u0142y bezpiecze\u0144stwa s\u0105 przestarza\u0142e/.test(html),
      "i mowi o tym wprost w diagnostyce");
check(html.includes("database.rules.json"), "podaje nazwe pliku do wgrania");

head("Test polaczenia krok po kroku");
check(html.includes("window.testPolaczenia"), "funkcja testu istnieje");
check(html.includes('onclick="testPolaczenia()"'), "i przycisk, ktory ja uruchamia");
for (const krok of ["Zalogowany", "właścicielem pudełka",
                    "Zdarzeń z pudełka", "Ostatnie otwarcie",
                    "ZAPIS ODRZUCONY", "Odczytane z powrotem"])
  check(html.includes(krok), "test sprawdza krok: " + krok);
check(html.includes("poprawiony ręcznie"),
      "wykrywa takze reczna korekte blokujaca nadpisanie");

head("Pola formularzy nie rozpychaja kart");
check(css.includes(".pair{display:grid"), "pary pol na siatce, nie na flexie");
check(css.includes("minmax(0,1.25fr) minmax(0,1fr)"), "kolumny nie daja sie rozepchnac");
check(/input\[type=date\]/.test(css), "pole daty ma wlasne reguly dla iOS");
check(css.includes("min-width:0;outline:none") || /input,select\{[^}]*min-width:0/.test(css),
      "kazde pole moze sie zwezic ponizej swojej tresci");
/* Bylo tu twarde "dokladnie dwie pary". Kazde nowe pole w ustawieniach lamalo
   ten test bez zadnego zwiazku z tym, czego mial pilnowac. Sprawdzamy wiec
   INTENCJE: par jest co najmniej tyle co bylo, a zadna nie ma kolumn, ktore
   dalyby sie rozepchnac trescia.                                          */
{
  const pary = html.match(/class="pair"[^>]*/g) || [];
  check(pary.length >= 2, "pary pol sa uzyte (" + pary.length + ")");
  check(pary.every(p => !/grid-template-columns/.test(p) || /minmax\(0,/.test(p)),
        "kazda para ma kolumny minmax(0,...) - nie da sie ich rozepchnac");
}

head("Diagnostyka na osobnym ekranie");

/* Karty diagnostyczne przenioslo sie z Ustawien na wlasny ekran.
   Test pilnuje PODZIALU, bo bez niego pierwsza nowa karta wroci tam, gdzie
   bylo najblizej - czyli do Ustawien, ktore wlasnie odchudzilismy.       */
{
  const wytnij = (id) => {
    const od = html.indexOf(`<section id="${id}"`);
    return od < 0 ? "" : html.slice(od, html.indexOf("</section>", od));
  };
  const ust  = wytnij("tab-set");
  const diag = wytnij("tab-diag");

  check(diag.length > 0, "istnieje osobny ekran Diagnostyki");
  /* Szukamy NAGLOWKA karty, nie samej frazy - karta wejsciowa w Ustawieniach
     wymienia te nazwy w opisie ("Co przyslalo pudelko, autotest, ...") i to
     jest w porzadku. Chodzi o to, gdzie stoi KARTA.                       */
  const naglowek = (sekcja, karta) => sekcja.includes(`<h3>${karta}</h3>`);
  for (const karta of ["Co przysłało pudełko", "Autotest pudełka",
                       "Historia pudełka"]){
    check(naglowek(diag, karta) && !naglowek(ust, karta),
          `„${karta}" jest w Diagnostyce, nie w Ustawieniach`);
  }
  /* USTAWIENIA TO SPIS TRESCI (D43): kazda pozycja to kafelek, ktory tylko
     przenosi na swoj ekran. Wczesniej byly to sekcje rozwijane w miejscu -
     zeby dojsc do szostej rzeczy, trzeba bylo przewinac piec rozwinietych. */
  const kafelki = [...ust.matchAll(/showTab\('(\w+)'\)/g)].map(m => m[1]);
  for (const cel of ["lek", "sinr", "wifi", "dev", "diag"])
    check(kafelki.includes(cel), `Ustawienia maja kafelek prowadzacy na "${cel}"`);
  check(!ust.includes('<details class="card sek">'),
        "i zadnej sekcji rozwijanej w samych Ustawieniach");

  /* Kazdy kafelek musi prowadzic na ekran, ktory ISTNIEJE. Literowka w celu
     dawalaby pusty ekran bez slowa wyjasnienia - i to dopiero na telefonie. */
  for (const cel of new Set(kafelki))
    check(html.includes(`<section id="tab-${cel}"`),
          `ekran "${cel}" naprawde istnieje`);

  /* Tresc przeniosla sie na podekrany, a nie zniknela. */
  check(wytnij("tab-lek").includes('id="defDose"'), "dawkowanie ma swoj ekran");
  check(wytnij("tab-sinr").includes('id="inrMin"') &&
        wytnij("tab-sinr").includes('id="inrEvery"'),
        "obie opcje INR siedza razem na ekranie INR");
  check(wytnij("tab-wifi").includes('id="netSsid"'), "siec WiFi ma swoj ekran");
  check(wytnij("tab-dev").includes('id="appVersion"'), "urzadzenie ma swoj ekran");

  /* Wyjatki zostaja lista ROZWIJALNA, ale przy dawkowaniu - tam, gdzie
     dotycza (prosba Kuby). */
  check(wytnij("tab-lek").includes('id="exTytul"'),
        "wyjatki sa zwijana lista wewnatrz dawkowania");
  check(!ust.includes('id="exTytul"'), "a nie osobna pozycja w Ustawieniach");

  /* Raport zostaje w Ustawieniach i NA SAMYM DOLE - siega sie po niego
     rzadko i zwykle swiadomie. */
  check(naglowek(ust, "Raport dla lekarza"), "raport zostaje w Ustawieniach");
  check(ust.indexOf("Raport dla lekarza") > ust.lastIndexOf('class="kafel"'),
        "i stoi pod wszystkimi kafelkami");

  /* Podekrany musza miec jak wrocic - inaczej jedynym wyjsciem jest dolny
     pasek, ktory zabiera na sam poczatek. */
  check(html.includes('id="backBtn"'), "jest wspolny przycisk powrotu");
  for (const [id, def] of Object.entries(A.EKRANY))
    if (def.wraca)
      check(!!A.EKRANY[def.wraca], `ekran "${id}" wraca na istniejacy ekran`);

  /* Listy z Diagnostyki maja wlasne ekrany, a w Diagnostyce zostaly same
     przejscia. */
  check(wytnij("tab-ev").includes('id="evLista"'), "zdarzenia maja wlasny ekran");
  check(wytnij("tab-hist").includes('id="boxLog"'), "historia pudelka tez");
  check(!diag.includes('id="evLista"') && !diag.includes('id="boxLog"'),
        "a Diagnostyka nie trzyma juz zadnej z tych list u siebie");
  check(diag.includes("showTab('ev')") && diag.includes("showTab('hist')"),
        "tylko przyciski, ktore na nie przenosza");

  /* NAJWAZNIEJSZE: ostrzezenia nie moga sie schowac razem z kartami.
     Oznaczaja utrate danych, wiec musza byc widoczne bez wchodzenia glebiej. */
  check(ust.includes('id="setWarn"'),
        "miejsce na ostrzezenia zostalo w Ustawieniach");
  check(!diag.includes('id="setWarn"'),
        "ostrzezenia NIE przeniosly sie do Diagnostyki");
  check(/showTab\('diag'\)/.test(ust), "z Ustawien da sie wejsc w Diagnostyke");
  /* Powrot nie jest juz wklejany w kazda sekcje osobno - jest jeden wspolny
     przycisk, a cel bierze sie z definicji ekranu. Dzieki temu nie da sie
     dodac podekranu i ZAPOMNIEC o wyjsciu z niego.                       */
  check(A.EKRANY.diag?.wraca === "set", "z Diagnostyki da sie wrocic do Ustawien");
  check(A.EKRANY.ev?.wraca === "diag" && A.EKRANY.hist?.wraca === "diag",
        "a ze zdarzen i historii - do Diagnostyki, skad sie na nie wchodzi");
  for (const [id, def] of Object.entries(A.EKRANY))
    check(def.nav === undefined || ["cal","inr","ana","set"].includes(def.nav),
          `ekran "${id}" podswietla istniejacy przycisk dolnego paska`);
}

/* Ostrzezenia pokazuja sie tylko wtedy, gdy jest o czym ostrzegac. */
A.renderOstrzezenia();
{
  const w = document.getElementById("setWarn");
  check(!!w, "element ostrzezen istnieje w DOM");
  check(!w.innerHTML.trim(), "przy czystym stanie ostrzezenia sa puste");
}

/* Straty zgloszone przez pudelko (B3/B5). Bez tego komunikatu odrzucony
   albo niezapisany wpis znika bez sladu - kalendarz wyglada normalnie. */
check(A.ostrzStraty()==="", "gdy pudelko nic nie zglasza, nie strasza nikogo");
A.renderStatus({ battery:80, dropped:2, nvsFail:0 });
{
  const w = document.getElementById("setWarn").innerHTML;
  check(/utrat[eę] danych/.test(w), "odrzucone zdarzenia widoczne w Ustawieniach");
  check(/<b>2<\/b>/.test(w), "liczba odrzuconych podana wprost");
}
A.renderStatus({ battery:80, dropped:0, nvsFail:1 });
check(/pami[eę]ci pude[lł]ka si[eę] nie uda[lł]/.test(
        document.getElementById("setWarn").innerHTML),
      "nieudany zapis do pamieci tez widoczny");
A.renderStatus({ battery:80 });
check(!document.getElementById("setWarn").innerHTML.trim(),
      "status bez licznikow strat nie zostawia ostrzezenia");

/* Klucz nieudanego zapisu (D46). Sam licznik nvsFail mowi tylko "cos
   przepadlo" - "cos" bywa wpisem kolejki (realna strata dawki) albo
   tokenem logowania (bez znaczenia). Zgloszenie Kuby "to sie pojawilo
   po aktualizacji" pokazalo, ze bez rozroznienia kazdy pojedynczy
   incydent brzmi tak samo grozne, wiec doszla klasyfikacja klucza.     */
head("Ktory klucz nie zapisal sie - rozroznienie grozne/niegrozne");
/* D151: procent wolnej pamieci pudelka w Diagnostyce. */
check(A.pamiecPudelkaTekst({ nvsProc: 63 }).includes("63%"), "procent wolnej pamieci pokazany");
/* D152: progi i ostrzezenie, ktore wczesniej nie mialo jak zadzialac. */
check(A.pamiecPudelkaTekst({ nvsProc: 63 }).includes("W porządku"), "63% - w porzadku");
check(A.pamiecPudelkaTekst({ nvsProc: 20 }).includes("Zapełnia się"), "20% - zapelnia sie");
check(A.pamiecPudelkaTekst({ nvsProc: 5 }).includes("Prawie pełna"), "5% - prawie pelna");
check(A.pamiecPudelkaTekst({ nvsProc: 25 }).includes("W porządku")
      && A.pamiecPudelkaTekst({ nvsProc: 10 }).includes("Zapełnia się"), "progi wlacznie od gory");
check(A.nvsMalo({ nvsProc: 5, nvsFree: 200 }) === true,
      "5% bez rezerwy to malo, choc surowe nvsFree (z rezerwa) wyglada na duzo");
check(A.nvsMalo({ nvsProc: 60, nvsFree: 5 }) === false, "procent ma pierwszenstwo przed surowa liczba");
check(A.pamiecPudelkaTekst({ nvsProc: 0, nvsFree: 126 }).includes("0%")
      && !A.pamiecPudelkaTekst({ nvsProc: 0, nvsFree: 126 }).includes("126"),
      "zapchana pamiec: 0%, bez liczby wolnych wpisow z rezerwy obok");
check(A.pamiecPudelkaTekst({ nvsFree: 300 }).includes("1.59.0"),
      "starszy program bez nvsProc - mowimy od ktorej wersji, nie zero");
check(A.pamiecPudelkaTekst({ nvsProc: -1 }).includes("1.59.0"), "nieodczytane (-1) tak samo");
check(A.pamiecPudelkaTekst(null).includes("1.59.0"), "brak statusu nie wywraca ekranu");
check(A.opisNvsFailKey("") === null, "pusty klucz (starszy firmware) nie daje falszywej pewnosci");
check(A.opisNvsFailKey(null) === null, "brak klucza tez");

for (const k of ["q0", "q37", "q119"])
  check(A.opisNvsFailKey(k).grozne, `"${k}" (wpis kolejki) jest grozny`);
for (const k of ["n0s", "n3p", "netN"])
  check(A.opisNvsFailKey(k).grozne, `"${k}" (lista WiFi) jest grozny`);
for (const k of ["sched", "dw", "dex", "tok", "lb3", "lbIdx", "llCnt", "llLost"])
  check(!A.opisNvsFailKey(k).grozne, `"${k}" samo sie naprawia - nie jest grozny`);
check(A.opisNvsFailKey("cosdziwnego").grozne,
      "nierozpoznany klucz jest OSTROZNIE traktowany jako grozny, nie olewany");

/* ZNACZNIKI DOBY (1.47.1). Do tej wersji szly do NVS bez sprawdzania
   wyniku, wiec nie mialy jak sie tu pojawic. `takenDay` jest jedynym
   sladem wzietej dawki, ktory przezywa reset pudelka: bez niego drugie
   otwarcie tego samego dnia nie ostrzega przed powtorna tabletka -
   i to jest strata dotyczaca leku, nie diagnostyki.                   */
check(A.opisNvsFailKey("takenDay").grozne,
      '"takenDay" (znacznik wzietej dawki) jest grozny');
check(A.opisNvsFailKey("takenDay").co.includes("drug"),
      "i mowi wprost, czym to grozi: " + A.opisNvsFailKey("takenDay").co);
for (const k of ["rollDay", "almDay", "almMask"])
  check(!A.opisNvsFailKey(k).grozne, `"${k}" nie dotyczy dawek - nie jest grozny`);

/* Strata, ktora NIE dotyczy leku, schodzi z Ustawien do Diagnostyki
   (zgloszenie Kuby: "to wez schowaj w diagnostyce, zeby tak nie
   wyskakiwalo"). Czerwona ramka mowiaca w jednym oddechu "UTRATA DANYCH"
   i "to nie dotyczy dawek" uczy przewijac ostrzezenia - a wtedy przestaje
   dzialac to jedyne, ktore ma znaczenie. Nic nie znika: zmienia sie
   glosnosc.                                                            */
A.renderStatus({ battery:80, nvsFail:7, nvsFailKey:"tok" });
{
  const w = document.getElementById("setWarn").innerHTML;
  check(A.stratyDotyczaLeku() === false, "token logowania nie dotyka dawek");
  check(!/utratę danych/.test(w), "wiec nie wyskakuje w Ustawieniach");
  A.renderDiag();
  const d = document.getElementById("diagPodsum").innerHTML;
  check(/token logowania/.test(d), "ale w Diagnostyce jest, opisany po imieniu");
  check(/7/.test(d), "razem z liczba");
  check(!/Kalendarz może nie mieć kompletu/.test(d),
        "i NIE straszy kalendarzem, ktorego to nie dotyczy");
}
A.renderStatus({ battery:80, nvsFail:1, nvsFailKey:"q42" });
{
  const w = document.getElementById("setWarn").innerHTML;
  check(A.stratyDotyczaLeku() === true, "wpis kolejki dotyka dawek");
  check(/wpis kolejki/.test(w), "grozny klucz zostaje na wierzchu, opisany po imieniu");
  check(/Kalendarz może nie mieć kompletu/.test(w),
        "i straszy kalendarzem, bo tu naprawde moze brakowac dawki");
  A.renderDiag();
  check(A.stratyCicho() === "",
        "i NIE dubluje sie cicha wersja w Diagnostyce");
}
A.renderStatus({ battery:80, nvsFail:1 });
{
  const w = document.getElementById("setWarn").innerHTML;
  check(/Kalendarz może nie mieć kompletu/.test(w),
        "bez klucza (stary firmware) zostaje OSTROZNE ogolne ostrzezenie, nie cisza");
}

/* Historia nieudanych zapisow (D47). Kuba: "może w bazie damy jakiś zapis,
   żeby te nieudane tam wrzucał" - z gałęzi nvsfaillog, na ekranie Historii
   pudełka, obok wybudzen, zeby dalo sie porownac czasy golym okiem.     */
head("Historia nieudanych zapisow - karta w Historii pudelka");
const karta = () => document.getElementById("nvsFailLogCard");
const nvsL  = () => document.getElementById("nvsFailLog").innerHTML;

A.__setState({ nvsFailLog: {} });
A.renderNvsFailLog();
check(karta().style.display === "none", "bez historii karta jest ukryta, nie pusta");

A.__setState({ nvsFailLog: {
  p1: { wpisy: { 0: { ts: 1754935200, klucz: "tok" } } },
  p2: { wpisy: { 0: { ts: 1754938800, klucz: "q42" },
                 1: { ts: 0,          klucz: "dw"  } } },
} });
A.renderNvsFailLog();
check(karta().style.display !== "none", "z historia karta sie pokazuje");
check(nvsL().includes("Łącznie 3"), "paczki z roznych wezlow sklejone w jedna liste");
check(/tok/.test(nvsL()) && /q42/.test(nvsL()) && /dw/.test(nvsL()),
      "wszystkie trzy wpisy widoczne");
check(/czas nieznany/.test(nvsL()), "wpis bez zegara (ts=0) opisany, a nie zmyslony");
/* Sortowanie po czasie, najnowsze pierwsze - ten sam porzadek co Historia
   pudelka obok, zeby porownanie dwoch list bylo naturalne. */
check(nvsL().indexOf("q42") < nvsL().indexOf("tok"),
      "nowszy wpis (q42) pokazany przed starszym (tok)");
/* Ta sama klasyfikacja co w ostrzeżeniu Ustawień (D46) - jedna prawda
   o tym, co jest grozne, a nie dwie rozne oceny w dwoch miejscach. */
check(/token logowania/.test(nvsL()), "klucz opisany po imieniu, tak jak w D46");

head("Legenda kalendarza");
/* Ikonka bez podpisu to zagadka. Legenda pod kalendarzem musi ja tlumaczyc,
   i to tym samym ksztaltem, ktorego uzywa INR_DUE_MARK - inaczej te dwa
   miejsca rozjada sie po pierwszej zmianie wygladu.                      */
check(/czas na pomiar INR/.test(html), "legenda kalendarza tlumaczy nowa ikonke");
/* Okno powiekszone: pozycje legendy maja teraz klasy profilu (D126). */
check(/legend[\s\S]{0,1300}circle cx="6" cy="6" r="4\.4"/.test(html),
      "legenda uzywa TEJ SAMEJ ikonki co znacznik w kalendarzu");
/* Wyjasnienie nie stoi pod kalendarzem - tam zabieralo miejsce przy kazdym
   spojrzeniu, a potrzebne jest raz. Od D75 mieszka w Instrukcji: ekran
   zostawia sobie decyzje ("odstep ustala lekarz"), a to, co ta decyzja
   znaczy na kalendarzu, tlumaczy jedno miejsce dla calej aplikacji.     */
check(!/Pomarańczowy znak pokazuje dzień/.test(html),
      "pod kalendarzem NIE ma juz akapitu wyjasniajacego");
{
  const pomoc = html.slice(html.indexOf('id="tab-help"'), html.indexOf('id="tab-ev"'));
  check(/pomarańczowy znak/.test(pomoc), "wyjasnienie znaku INR jest w Instrukcji");
  check(/Odstęp ustala lekarz/.test(html), "a przy samym ustawieniu zostaje, kto o tym decyduje");
}

check(!/id="inrDate"[\s\S]{0,200}flex:1/.test(html), "stary uklad flex przy dacie usuniety");

head("Wersja aplikacji");
const vApp = html.match(/APP_VERSION = "([^"]+)"/)[1];
const swjs = (await import("node:fs")).readFileSync(
  new URL("../sw.js", import.meta.url), "utf8");
const vSw = swjs.match(/CACHE = "pillbox-([^"]+)"/)[1];
check(vApp === vSw, `numer wersji zgodny w index.html i sw.js (${vApp} / ${vSw})`);
check(html.includes('id="appVersion"'), "wersja widoczna w Ustawieniach");

head("Korekty licznika tabletek");
for (const v of ["-10","-1","-0.5","1","10","100"])
  check(html.includes(`addPills(${v})`), `przycisk ${v} obecny`);
check(!html.includes("addPills(-100)"), "usunieto -100 (za grube na korekte)");

A.__resetDb();
D({ cfg:{ pillsLeft:100, pillsCountedUntil:shift(-1) } });
await globalThis.addPills(-0.5);
check(A.cfg.pillsLeft===99.5, "100 − ½ = " + A.cfg.pillsLeft);
await globalThis.addPills(-0.5);
check(A.cfg.pillsLeft===99, "99,5 − ½ = " + A.cfg.pillsLeft);
await globalThis.addPills(100);
check(A.cfg.pillsLeft===199, "nowe opakowanie: " + A.cfg.pillsLeft);
A.__setState({ cfg:{ pillsLeft:0.5 } });
await globalThis.addPills(-1);
check(A.cfg.pillsLeft===0, "nie schodzi ponizej zera: " + A.cfg.pillsLeft);
A.__setState({ cfg:{ pillsLeft:99.5 } });
check(A.nf(99.5)==="99,5", "wyswietlanie polowki: " + A.nf(99.5));

/* ═══════════ 14. DOBA LEKOWA KONCZY SIE NAD RANEM ═══════════ */
head("Granica doby w aplikacji");

/* Ta sama liczba co DAY_START_HOUR w config.h - to najwazniejszy warunek
   calej funkcji. Rozjazd o jedna godzine oznacza, ze pudelko i telefon
   przypisza te sama tabletke do dwoch roznych dni.                      */
const cfgH = readFileSync(new URL("../firmware/PillBox/config.h", import.meta.url), "utf8");
const mDay = cfgH.match(/#define\s+DAY_START_HOUR\s+(\d+)/);
check(!!mDay, "config.h definiuje DAY_START_HOUR");
check(mDay && +mDay[1] === A.DAY_START_HOUR,
      `aplikacja (${A.DAY_START_HOUR}) i firmware (${mDay?.[1]}) licza dobe tak samo`);

/* Przesuniecie daty. */
const medAt = (h,mi=0) => { const d = new Date(2026,7,2,h,mi,0); return A.dateKey(A.medDate(d)); };
check(medAt(20)==="2026-08-02", "20:00 -> " + medAt(20));
check(medAt(23,59)==="2026-08-02", "23:59 -> " + medAt(23,59));
check(medAt(0,10)==="2026-08-01", "00:10 nalezy do 1 sierpnia -> " + medAt(0,10));
check(medAt(2)==="2026-08-01", "02:00 (dawka przed snem) -> " + medAt(2));
check(medAt(2,59)==="2026-08-01", "02:59 to ostatnia minuta starej doby -> " + medAt(2,59));
check(medAt(3)==="2026-08-02", "03:00 zaczyna nowa dobe -> " + medAt(3));
check(medAt(8)==="2026-08-02", "rano to juz nowy dzien -> " + medAt(8));

/* devKey (zdarzenia z pudelka) i medDate (zegar telefonu) musza sie zgadzac,
   inaczej kalendarz pokazalby co innego niz pudelko zapisalo.           */
const nightTs = Math.floor(Date.UTC(2026,7,2,0,0,0)/1000);   /* 02:00 czasu PL */
check(A.devKey(nightTs)==="2026-08-01",
      "zdarzenie o 02:00 trafia do 1 sierpnia -> " + A.devKey(nightTs));
check(A.devHM(nightTs)==="02:00", "a godzina w szczegolach zostaje prawdziwa");

/* Rekoncyliacja: nocne otwarcie nie moze zalozyc wpisu na nowy dzien. */
A.__resetDb();
D({ events:[ { ts:nightTs, type:"open", slot:0 } ] });
await globalThis.reconcile();
check(!!A.__db.data.users?.testuid?.doses?.["2026-08-01"],
      "nocna tabletka zapisana na 1 sierpnia");
check(!A.__db.data.users?.testuid?.doses?.["2026-08-02"],
      "i NIE na 2 sierpnia (to byloby zafalszowanie adherencji)");

/* yesterdayKey liczy sie od doby lekowej, nie od zegara. */
check(A.yesterdayKey() !== A.todayKey(), "wczoraj to nie dzis");
const dt = (new Date(A.todayKey()+"T12:00:00") - new Date(A.yesterdayKey()+"T12:00:00"))/86400000;
check(Math.round(dt) === 1, "wczoraj jest dokladnie dobe przed dzis (" + dt + ")");

head("Baner: pudelko zostalo otwarte");
const banner = document.getElementById("openWarn");
A.renderOpenWarn(null);
check(banner.classList.contains("hide"), "brak danych -> baner ukryty");
A.renderOpenWarn({ battery:80, boxOpen:false });
check(banner.classList.contains("hide"), "zamkniete -> baner ukryty");

const openedAt = Math.floor(Date.now()/1000) - 20*60;
A.renderOpenWarn({ battery:80, boxOpen:true, openSince:openedAt });
check(!banner.classList.contains("hide"), "otwarte -> baner widoczny");
const txt = document.getElementById("openWarnWhen").textContent;
check(/20 min/.test(txt), "podaje, od jak dawna: " + txt);
check(/od \d\d:\d\d/.test(txt), "i o ktorej zostalo otwarte: " + txt);

A.renderOpenWarn({ battery:80, boxOpen:true,
                   openSince: Math.floor(Date.now()/1000) - 150*60 });
check(/2 h 30 min/.test(document.getElementById("openWarnWhen").textContent),
      "dluzsze otwarcie liczone w godzinach: " + document.getElementById("openWarnWhen").textContent);

A.renderOpenWarn({ battery:80, boxOpen:true, openSince:1 });
check(document.getElementById("openWarnWhen").textContent.length > 0,
      "pudelko bez zegara i tak dostaje sensowny tekst");
A.renderOpenWarn({ battery:80, boxOpen:false });
check(banner.classList.contains("hide"), "po zamknieciu baner znika");

head("Dni sprzed uruchomienia pudelka");
D({ cfg:{ trackingSince: shift(-5) } });
check(A.dayStatus(shift(-9))==="nodata", "dzien przed startem -> brak danych, nie czerwony");
check(A.dayStatus(shift(-5))==="missed", "dzien startu juz sie liczy");
check(A.dayStatus(shift(-3))==="missed", "pozniejszy dzien bez wpisu nadal pominiety");

/* Reczny wpis wygrywa nawet przed data startu - skoro cos tam wpisales,
   to znaczy, ze wiesz lepiej niz domyslna regula. */
D({ cfg:{ trackingSince: shift(-5) },
    doses:{ [shift(-9)]: { 0:{ status:"taken", dose:1, source:"manual" } } } });
check(A.dayStatus(shift(-9))==="taken", "reczny wpis sprzed startu jest respektowany");

/* Adherencja nie moze karac za czasy, ktorych nikt nie mierzyl. */
D({ cfg:{ trackingSince: shift(-2) },
    doses:{ [shift(-1)]: { 0:{ status:"taken", dose:1, source:"device" } } } });
const anaT = A.analyze(30);
check(anaT.total === 2, "liczone tylko dni od startu (" + anaT.total + ")");
check(anaT.taken === 1, "w tym jedna dawka wzieta");

const rowsT = A.collectRows(10);
const nod = rowsT.filter(r => r.status === "nodata");
check(nod.length > 0, "raport oznacza dni sprzed startu jako brak danych");
check(nod.every(r => r.dose === ""), "i nie wpisuje im zera tabletek");

head("Strefy czasowe");
check(A.TZ_LIST.length >= 20, "lista ma " + A.TZ_LIST.length + " stref");
check(A.TZ_LIST.some(z => z[0] === "Europe/Warsaw"), "jest Polska");
check(A.TZ_DEFAULT === "Europe/Warsaw", "i jest domyslna");
check(A.TZ_LIST.every(z => Array.isArray(z) && z.length === 2 && z[0] && z[1]),
      "kazda pozycja ma identyfikator i nazwe");
check(new Set(A.TZ_LIST.map(z => z[0])).size === A.TZ_LIST.length, "bez powtorek");

/* Przesuniecia liczone z prawdziwego kalendarza - sprawdzamy na konkretnych
   datach, bo to jedyny sposob, zeby zlapac blad w czasie letnim. */
const lato = new Date(Date.UTC(2026, 6, 1, 12));
const zima = new Date(Date.UTC(2026, 0, 15, 12));
check(A.tzOffsetFor("Europe/Warsaw", lato) === 120, "Polska latem: +120 min");
check(A.tzOffsetFor("Europe/Warsaw", zima) === 60,  "Polska zima: +60 min");
check(A.tzOffsetFor("UTC", lato) === 0, "UTC zawsze 0");
check(A.tzOffsetFor("America/New_York", zima) === -300, "Nowy Jork zima: -300 min");
check(A.tzOffsetFor("Asia/Tokyo", lato) === 540, "Tokio bez czasu letniego: +540 min");
{ const err = console.error; console.error = () => {};   /* oczekiwany blad - nie zasmiecamy wyniku */
  check(A.tzOffsetFor("nie-ma-takiej", lato) === null, "nieznana strefa nie wywala aplikacji");
  console.error = err; }

check(A.tzOffsetTxt(120) === "UTC+02:00", "opis dodatniego: " + A.tzOffsetTxt(120));
check(A.tzOffsetTxt(-300) === "UTC−05:00", "opis ujemnego: " + A.tzOffsetTxt(-300));
check(A.tzOffsetTxt(0) === "UTC+00:00", "zero tez czytelne");
check(A.tzLabel("Europe/Warsaw").includes("Polska"), "nazwa po polsku");

head("Blokada obracania ekranu");
check(html.includes('id="rotateLock"'), "zaslona na poziom istnieje");
check(/orientation:landscape/.test(css), "wlacza sie tylko w poziomie");
check(/max-height:520px/.test(css), "i tylko na telefonach, nie na tablecie");
check(/#rotateLock\{display:none\}/.test(css), "w pionie ukryta");
check(/main,nav,header\{display:none/.test(css), "reszta aplikacji chowana, zeby sie nie rozjezdzala");
const mf = JSON.parse(readFileSync(new URL("../manifest.json", import.meta.url), "utf8"));
check(mf.orientation === "portrait", "manifest tez prosi o pion (dziala poza iOS)");

head("Diagnostyka: podsumowanie zamiast listy");
/* Diagnostyka pokazuje juz tylko jedno zdanie o pokryciu - cala lista ma
   wlasny ekran. Sprawdzamy, ze podsumowanie mowi prawde i ze nie zostala
   po staremu zadna lista wklejona po drodze.                            */
const podsum = document.getElementById("diagPodsum");

D({ events: [] });
A.renderDiag();
check(/nie przysłało jeszcze/.test(podsum.innerHTML), "brak zdarzen -> czytelny komunikat");

D({ events: [ { ts:t0800, type:"open", slot:0 } ], doses:{} });
A.renderDiag();
check(/nie ma pokrycia/.test(podsum.innerHTML.replace(/\s+/g," ")),
      "niepokryte zdarzenie widac juz w podsumowaniu");
check(!/doba lekowa/.test(podsum.innerHTML), "ale bez wklejania calej listy");

D({ events: [ { ts:t0800, type:"open", slot:0 } ],
    doses:{ "2026-07-31": { 0:{ status:"taken", dose:1, source:"device" } } } });
A.renderDiag();
check(/Wszystkie/.test(podsum.innerHTML), "gdy wszystko sie zgadza, mowi to jednym zdaniem");

head("Ekran zdarzen: lista i filtry");
const evL = () => document.getElementById("evLista").innerHTML;
const evP = () => document.getElementById("evPodsum").innerHTML;

/* Zdarzenie jest, wpisu w kalendarzu nie ma - to musi rzucac sie w oczy. */
D({ events: [ { ts:t0800, type:"open", slot:0 } ], doses:{} });
A.renderEvents();
check(/BRAK w kalendarzu/.test(evL()), "otwarcie bez wpisu oznaczone jako brakujace");
check(/2026-07-31/.test(evL()), "pokazana doba lekowa zdarzenia");
check(/08:00/.test(evL()), "pokazana prawdziwa godzina otwarcia");

D({ events: [ { ts:t0800, type:"open", slot:0 } ],
    doses:{ "2026-07-31": { 0:{ status:"taken", dose:1, source:"device" } } } });
A.renderEvents();
check(/jest w kalendarzu/.test(evL()), "zdarzenie rozliczone oznaczone na zielono");
check(!/BRAK w kalendarzu/.test(evL()), "i bez ostrzezenia");

/* Zdarzenia niedotyczace dawki nie moga straszyc czerwonym "BRAK". */
D({ events: [ { ts:t0800, type:"boot" } ], doses:{} });
A.renderEvents();
check(/nie dotyczy dawki/.test(evL()), "uruchomienie opisane jako nieistotne");
check(!/BRAK w kalendarzu/.test(evL()), "i nie liczone jako zgubiona dawka");

/* Nocne otwarcie ma trafic do doby poprzedniej takze tutaj. */
D({ events: [ { ts:nightTs, type:"open", slot:0 } ], doses:{} });
A.renderEvents();
check(/2026-08-01/.test(evL()), "otwarcie o 02:00 opisane jako doba z 1 sierpnia");
check(/02:00/.test(evL()), "z zachowaniem prawdziwej godziny");

/* --- FILTRY --- */
{
  const ter = Math.floor(Date.now()/1000);
  const zdarzenia = [
    { ts: ter - 600,          type:"open", slot:0 },   // 10 min temu
    { ts: ter - 5*3600,       type:"open", slot:0 },   // 5 h temu
    { ts: ter - 3*86400,      type:"open", slot:0 },   // 3 dni temu
    { ts: ter - 30*86400,     type:"open", slot:0 },   // 30 dni temu
  ];
  const ile = () => (evL().match(/doba lekowa/g) || []).length;

  D({ events: zdarzenia, doses:{} });
  window.evFiltr("stan","all"); window.evFiltr("czas","all");
  check(ile() === 4, `bez filtrow widac wszystkie cztery (${ile()})`);

  window.evFiltr("czas","1h");
  check(ile() === 1, `ostatnia godzina: jedno (${ile()})`);
  window.evFiltr("czas","1d");
  check(ile() === 2, `ostatni dzien: dwa (${ile()})`);
  window.evFiltr("czas","7d");
  check(ile() === 3, `ostatnie 7 dni: trzy (${ile()})`);
  window.evFiltr("czas","reszta");
  check(ile() === 1, `starsze: tylko to sprzed 30 dni (${ile()})`);

  /* Cztery przedzialy czasu musza pokrywac KOMPLET - inaczej zdarzenie
     wpadloby miedzy filtry i nie dalo sie go znalezc zadnym.            */
  const suma = ["1h","1d","7d"].map(f => { window.evFiltr("czas",f); return ile(); });
  window.evFiltr("czas","reszta");
  check(suma[2] + ile() === 4, "ostatnie 7 dni + starsze razem daja komplet");

  /* Filtr pokrycia dziala niezaleznie od czasu. */
  D({ events: zdarzenia,
      doses:{ [A.devKey(ter - 600)]: { 0:{ status:"taken", dose:1, source:"device" } } } });
  window.evFiltr("czas","all"); window.evFiltr("stan","brak");
  const bezPokr = ile();
  window.evFiltr("stan","ok");
  const zPokr = ile();
  /* Nie sprawdzamy konkretnych liczb: dwa najswiezsze zdarzenia moga wypasc
     w tej samej dobie lekowej i wtedy pokrycie ma nie jedno, tylko dwa.
     Sedno jest inne - filtr ma DZIELIC liste i nic przy tym nie gubic.  */
  check(bezPokr + zPokr === 4 && zPokr >= 1 && bezPokr >= 1,
        `filtr pokrycia dzieli liste bez gubienia (bez: ${bezPokr}, z: ${zPokr})`);
  check(/Pasuje/.test(evP()), "podsumowanie mowi, ile pasuje");

  /* Zdarzenie bez znacznika czasu nie moze udawac swiezego ani starego. */
  D({ events: [ { type:"open", slot:0 } ], doses:{} });
  window.evFiltr("stan","all"); window.evFiltr("czas","1h");
  check(ile() === 0, "zdarzenie bez czasu nie wpada do przedzialu czasowego");
  window.evFiltr("czas","all");
  check(ile() === 1, "ale widac je w „wszystkie”");
  window.evFiltr("stan","all");
}

head("Bledy odczytu z bazy sa widoczne");
check(html.includes("const onErr = where =>"), "kazdy nasluch ma obsluge bledu");
check((html.match(/onErr\("/g) || []).length >= 5,
      "wszystkie piec nasluchow: " + (html.match(/onErr\("/g) || []).length);
check(html.includes('id="diagErr"'), "miejsce na komunikat o odmowie dostepu");
check(html.includes("Baza odmówiła dostępu"), "komunikat mowi wprost, co sie stalo");

head("Ratunek, gdy w pamieci utknie zla wersja");
check(html.includes('onclick="wyczyscCache()"'), "przycisk czyszczenia pamieci w Ustawieniach");
check(html.includes("window.wyczyscCache"), "i jego definicja");
check(/getRegistrations\(\)[\s\S]{0,200}unregister/.test(html),
      "wyrejestrowuje service workera, nie tylko kasuje cache");
check(/caches\.keys\(\)[\s\S]{0,200}caches\.delete/.test(html), "kasuje wszystkie pamieci");
check(/location\.replace/.test(html), "i przeladowuje z pominieciem pamieci posredniej");

const swSrc = readFileSync(new URL("../sw.js", import.meta.url), "utf8");
check(swSrc.includes("worthCaching"), "service worker filtruje, co wolno zapamietac");
check(/res\.ok/.test(swSrc), "nie zapamietuje odpowiedzi bledu (404, strona awarii)");
check(/text\/html/.test(swSrc), "strony zapamietuje tylko gdy serwer mowi, ze to HTML");
check(swSrc.includes("wyczysc-cache"), "worker przyjmuje polecenie wyczyszczenia");

/* ── B25: aplikacja widziala JEDNO zdarzenie zamiast czterdziestu dwoch ──
   Kuba przyslal zrzut Diagnostyki, na ktorym stalo obok siebie:
       "Pokazano 1 z 1 zdarzen"      (tablica events w aplikacji)
       "Zdarzen z pudelka: 42"       (sprawdzenie polaczenia)
   To samo zapytanie, ta sama chwila, ten sam uzytkownik.

   Roznily sie JEDNYM znakiem - klamra:
       s.forEach(c => evs.push(...));      <- dziala, zwraca undefined
       s.forEach(c => events.push(...))    <- zwraca push() = dlugosc >= 1

   DataSnapshot.forEach PRZERYWA enumeracje, gdy callback zwroci true.
   push() zwraca liczbe, liczba >= 1 jest prawdziwa - wiec petla konczyla
   sie po pierwszym dziecku. ZAWSZE.

   Dlatego dni 6-9 sierpnia nie dawaly sie odtworzyc: uzupelnianie
   kalendarza dostawalo jedno zdarzenie i nie mialo z czego ich zrobic.  */
head("Zdarzenia z pudelka czytane w CALOSCI, nie pierwsze z brzegu");
{
  /* Zachowanie, nie zapis: atrapa Firebase przerywa forEach na true,
     tak jak prawdziwy SDK. Ten sam ksztalt bledu z klamrami i bez.    */
  const { get, __db } = await import("./firebase_stub.mjs");
  __db.data = { probka: { a:{ts:1}, b:{ts:2}, c:{ts:3}, d:{ts:4} } };
  const snap = await get({ path: "probka" });

  const zKlamrami = [];
  snap.forEach(c => { zKlamrami.push(c.key); });
  check(zKlamrami.length === 4, `z klamrami czyta wszystkie 4 (${zKlamrami.length})`);

  const bezKlamer = [];
  snap.forEach(c => bezKlamer.push(c.key));
  check(bezKlamer.length === 1,
        `bez klamer atrapa URYWA po pierwszym (${bezKlamer.length}) - tak jak Firebase`);
}

/* I kontrola samego zrodla: zaden odczyt zdarzen nie moze uzywac formy
   bez klamer. Regula jest prosta - callback forEach nie zwraca wartosci. */
{
  /* `\s*(?!\{)` NIE dziala: \s* moze sie cofnac do zera znakow i lookahead
     przechodzi na spacji. Wymagamy wprost, zeby pierwszy niebialy znak
     ciala nie byl klamra.                                              */
  const zle = [...html.matchAll(/\.forEach\(\s*\w+\s*=>[ \t]*([^\s{][^\n;]*)/g)]
    .filter(m => /\.push\(/.test(m[1]));
  check(zle.length === 0,
        `zaden forEach na danych z bazy nie zwraca wyniku push() (${zle.length}: ` +
        `${zle.map(m => m[0].slice(0, 45)).join(" | ")})`);
}

/* Pasek nawigacji "rozjezdzal sie przy scrollowaniu" na iPhonie (B26). */
head("Pasek nawigacji trzyma sie dolu ekranu");
{
  const css = html.slice(0, html.indexOf("</style>"));
  const bez = (css.match(/(?<!-)\bbackdrop-filter:/g) || []).length;
  const zPrefiksem = (css.match(/-webkit-backdrop-filter:/g) || []).length;
  check(zPrefiksem >= bez && zPrefiksem > 0,
        `kazde rozmycie tla ma prefiks -webkit- dla iOS (${zPrefiksem}/${bez})`);
  check(/nav\{[^}]*transform:translateZ\(0\)/.test(css),
        "pasek ma wlasna warstwe kompozycji - inaczej zostaje w tyle za przewijaniem");
  check(!/body\{[^}]*padding:0 0 env\(safe-area-inset-bottom\)/.test(css),
        "body nie rezerwuje juz safe-area drugi raz po pasku");
  check(/main\{[^}]*padding:[^;}]*env\(safe-area-inset-bottom\)/.test(css),
        "za to tresc rezerwuje miejsce na pasek RAZEM z safe-area");
}

/* Historia pudelka: 32 wiersze rutyny spychaly wszystko inne poza ekran. */
head("Historia pudelka zwinieta do ostatnich pieciu");
{
  const wpisy = [];
  for (let i = 0; i < 12; i++) wpisy.push(`${1786300000 + i*3600}|reed|wyslane|80|0`);
  A.__setState({ boxLog: wpisy });
  A.renderBoxLog();
  const el = document.getElementById("boxLog");
  const ile = h => (h.match(/w kolejce|· bateria/g) || []).length;
  check(ile(el.innerHTML) === 5, `domyslnie piec wpisow (${ile(el.innerHTML)})`);
  check(/Pokaż całą historię \(12\)/.test(el.innerHTML), "i przycisk z prawdziwa liczba");
  window.logPrzelacz();
  check(ile(el.innerHTML) === 12, `po rozwinieciu wszystkie (${ile(el.innerHTML)})`);
  window.logPrzelacz();

  /* Przy krotkiej historii przycisk bylby tylko halasem. */
  A.__setState({ boxLog: [`1786300000|reed|wyslane|80|0`] });
  A.renderBoxLog();
  check(!/Pokaż całą historię/.test(document.getElementById("boxLog").innerHTML),
        "przy jednym wpisie nie ma czego rozwijac");
  A.__setState({ boxLog: [] });
}

/* ── B27: odmowa bazy opisana jako "czeka na polaczenie" ──
   Kuba: "wpisuje recznie tego 8, a po wyjsciu z aplikacji mi sie to cofa
   do tego ze nie wzialem".

   Firebase pokazuje WLASNY zapis lokalnie od razu, wiec zmiana byla widoczna
   na ekranie. Dopiero serwer ja odrzucal, SDK cofal wartosc - i dzien wracal
   do "nie wziete". Aplikacja mowila przy tym "czeka na polaczenie, nie
   zginie", czyli doklandnie odwrotnie niz bylo: odmowa NIE minie sama.

   To samo rozroznienie robi juz oczekWyslij() (D16) i trwaleOdrzucony()
   w pudelku (D13) - tu go brakowalo.                                    */
/* ── B27: reczny wpis "cofal sie" po wyjsciu z aplikacji ──
   Kuba: "wpisuje recznie tego 8, a po wyjsciu z aplikacji mi sie to cofa
   do tego ze nie wzialem".

   doReconcile chronil reczna korekte warunkiem source === "manual", ale
   `cur` czyta LOKALNA kopie doses. Wystarczy, ze jest o chwile nieaktualna
   - a wakeUp() przeladowuje ja dokladnie przy powrocie do aplikacji - i
   "pominiete" z pudelka nadpisywalo wpis czlowieka.

   Teraz "pominiete" wolno wylacznie ZALOZYC brakujacy wpis.            */
head("Pominiete z pudelka nie kasuje tego, co juz jest w kalendarzu");
{
  const ts8 = 1786237200 + 3600;             // 8.08, w dobie lekowej 2026-08-08
  const dzien = A.devKey(ts8);
  const sciezka = `users/testuid/doses/${dzien}/0`;

  /* 1. Reczny wpis "wzialem" + zdarzenie "pominiete" z pudelka na ten dzien. */
  A.__resetDb();
  A.__setState({ events: [{ id:"m1", ts: ts8, type:"missed", slot:0 }],
                 doses: { [dzien]: { 0:{ status:"taken", dose:1, source:"manual", ts:ts8 } } } });
  await A.doReconcile(true);
  check(!A.__db.writes.some(w => JSON.stringify(w.val).includes("missed")),
        "reczne 'wzialem' przezywa zdarzenie 'pominiete'");

  /* 2. TEN SAM przypadek, ale lokalna kopia doses jest NIEAKTUALNA -
        dokladnie to, co robi wyscig przy powrocie do aplikacji.       */
  A.__resetDb();
  A.__setState({ events: [{ id:"m1", ts: ts8, type:"missed", slot:0 }],
                 doses: { [dzien]: { 0:{ status:"missed", dose:0, source:"device", ts:ts8 } } } });
  await A.doReconcile(true);
  check(A.__db.writes.length === 0,
        `nieaktualna kopia nie powoduje zadnego zapisu (${A.__db.writes.length})`);

  /* 3. Ale gdy dnia NIE MA w kalendarzu, pominiete musi go zalozyc -
        inaczej stracilibysmy jedyna informacje o niewzietej dawce.    */
  A.__resetDb();
  A.__setState({ events: [{ id:"m1", ts: ts8, type:"missed", slot:0 }], doses: {} });
  await A.doReconcile(true);
  check(A.__db.writes.some(w => JSON.stringify(w.val).includes("missed")),
        "brakujacy dzien nadal dostaje wpis 'pominiete'");

  /* 4. Otwarcie wciaz bije pominiete - tego nie wolno bylo zepsuc. */
  A.__resetDb();
  A.__setState({ events: [{ id:"m1", ts: ts8, type:"missed", slot:0 },
                          { id:"o1", ts: ts8 + 600, type:"open", slot:0 }], doses: {} });
  await A.doReconcile(true);
  const zapis = A.__db.writes.map(w => JSON.stringify(w.val)).join(" ");
  check(/taken/.test(zapis) && !/"status":"missed"/.test(zapis),
        `otwarcie nadal wygrywa z pominietym (${zapis.slice(0,80)})`);
  A.__resetDb(); A.__setState({ events: [], doses: {} });
}

/* ── B28: zalegla kolejka nigdy nie dostawala szansy na starcie ──
   Kuba: "aplikacja nie zmienia danych w bazie, przez co po wejsciu do
   aplikacji ponownie zczytuje mi dane z bazy gdzie nie jest to
   zaktualizowane" - trafna diagnoza, poprzednia byla bledna.

   Jedyny automatyczny trigger oczekWyslij() to `.info/connected` false->true
   W TRAKCIE dzialania aplikacji. Na swiezym uruchomieniu bylPolaczony
   startuje jako null, wiec ten warunek nigdy nie jest prawdziwy na
   pierwszym polaczeniu - kolejka nigdy nie dostawala szansy na starcie.  */
head("Kolejka zaleglych zapisow dostaje szanse na starcie aplikacji");
{
  const od = html.indexOf("async function boot(){");
  check(od >= 0, "boot() jest async - inaczej await na oczekWyslij() nie ma sensu");
  /* Komentarz przy tej naprawie CELOWO pisze `oczekWyslij()` w prozie -
     goly regex zlapalby wiec sam opis bledu, a nie prawdziwe wywolanie.
     Usuwamy komentarze blokowe przed szukaniem, tak jak audit_firmware.py
     robi to swoim strip() z tego samego powodu.                        */
  const bezKomentarzy = html.slice(od, od + 7000).replace(/\/\*[\s\S]*?\*\//g, "");
  /* SAM `await` JEST SEDNEM NAPRAWY (B28, druga runda).
     Pierwsza wersja wolala oczekWyslij() bez await - funkcja startowala,
     ale boot() lecial dalej i rejestrowal nasluchy, zanim zalegly zapis
     zdazyl dojsc do serwera. Test na samo WYSTAPIENIE wywolania (bez
     sprawdzenia await) przechodzil na tamtej wersji - i nie zlapalby jej. */
  const pierwszeWywolanie = bezKomentarzy.search(/\bawait\s+oczekWyslij\s*\(\s*\)/);
  check(pierwszeWywolanie >= 0, "boot() CZEKA na oczekWyslij(), nie tylko go woła");
  /* Musi byc PRZED nasluchami onValue - inaczej zdarzy sie ten sam wyscig,
     ktory naprawilismy juz w doReconcile (D33): nasluch doses zdazy
     przeczytac SERWEROWY stan zanim kolejka zdazy go poprawic.          */
  const pierwszyOnValue = bezKomentarzy.search(/\bonValue\s*\(/);
  check(pierwszeWywolanie >= 0 && pierwszyOnValue >= 0 && pierwszeWywolanie < pierwszyOnValue,
        `await oczekWyslij() (poz. ${pierwszeWywolanie}) przed pierwszym onValue (poz. ${pierwszyOnValue})`);

  /* Drugi call site: powrot laczności (.info/connected false->true) mial
     dokladnie ten sam blad - oczekWyslij() bez await, a wakeUp() zaraz
     obok pobieral dane natychmiast, wyscigajac sie z zalegloscia.       */
  const reconnect = html.slice(html.indexOf('".info/connected"'), html.indexOf('".info/connected"') + 1200);
  check(/await\s+oczekWyslij\s*\(\s*\)/.test(reconnect),
        "powrot polaczenia tez CZEKA na oczekWyslij() przed wakeUp()");
}

/* ── D35: koniec CALEJ RODZINY wyscigow B27/B28, nie tylko jednego objawu ──
   Kuba zgloscil DOKLADNY przebieg: recznie wpisuje 8 sierpnia, dziala,
   moze odswiezac wielokrotnie, wszystko OK. Twardy restart aplikacji -
   od razu po otwarciu WCIAZ widac poprawny wpis. Dopiero po kolejnym
   odswiezeniu (przyciskiem albo gestem) dawka znika, a Firebase Console
   w tym samym momencie pokazuje... poprawny reczny wpis w bazie. Czyli
   to NIE byl zapis nadpisany - to byl zly ODCZYT/RENDER po stronie
   telefonu z powodu nieaktualnej lokalnej kopii `doses` w chwili, gdy
   doReconcile() liczyl decyzje.

   Zamiast gonic KOLEJNA przyczyne tej nieaktualnosci (bylo ich juz
   kilka: kolejka offline, brak await, wyscig dwoch nasluchow po
   goOnline()), decyzja "czy nadpisac" przenosi sie do runTransaction() -
   ktora dostaje PRAWDZIWA, biezaca wartosc SERWERA, nie lokalny `doses`.
   Zamyka to CALA klase bledu, niezaleznie od tego, SKAD bierze sie
   kolejna nieaktualnosc telefonu.                                       */
head("reconcileDecyzja() - czysta logika transakcji");
{
  const taken   = { status:"taken", dose:1, source:"device", ts:1000 };
  const manual  = { status:"taken", dose:0.5, source:"manual", ts:1000 };
  const missed  = { status:"missed", dose:0, source:"device", ts:1000 };
  const openEv  = { status:"taken", dose:1, source:"device", ts:2000, openTs:2000 };

  check(A.reconcileDecyzja(null, missed) === missed,
        "pusta doba: 'pominiete' zaklada wpis");
  check(A.reconcileDecyzja(taken, missed) === undefined,
        "doba z jakimkolwiek wpisem: 'pominiete' nic nie rusza");
  check(A.reconcileDecyzja(missed, missed) === undefined,
        "'pominiete' nie rusza NAWET juz istniejacego 'pominietego' - " +
        "istnienie wpisu wystarcza, nie trzeba sprawdzac jego statusu");
  check(A.reconcileDecyzja(manual, missed) === undefined,
        "reczny wpis: 'pominiete' nic nie rusza");
  check(A.reconcileDecyzja(manual, openEv) === undefined,
        "reczny wpis: nawet fizyczne otwarcie pudelka go nie rusza");
  check(A.reconcileDecyzja(null, openEv) === openEv,
        "pusta doba: otwarcie zaklada wpis");
  check(A.reconcileDecyzja(taken, openEv) === undefined,
        "juz wziete: kolejne otwarcie tego samego dnia nic nie zmienia");
}

head("doReconcile() nie da sie oszukac nieaktualna lokalna kopia doses");
{
  const dzien = "2026-08-08", sciezka = `users/testuid/doses/${dzien}/0`;

  /* DOKLADNIE scenariusz Kuby: baza (SERWER) juz ma reczny wpis, ale
     lokalna zmienna `doses` w telefonie tego jeszcze nie wie - bo
     akurat wtedy uruchamia sie doReconcile z nieaktualnym stanem.       */
  A.__resetDb();
  A.__db.data = { users: { testuid: { doses: { [dzien]: { 0:
    { status:"taken", dose:1, source:"manual", ts:1786183200 } } } } } };
  A.__setState({ events: [{ id:"m1", ts:1786183200, type:"missed", slot:0 }],
                 doses: {} });                     // <- lokalna kopia PUSTA, celowo
  await A.doReconcile(true);

  check(A.__db.writes.length === 0,
        `zaden zapis nie poszedl mimo nieaktualnej lokalnej kopii (${A.__db.writes.length})`);
  check(A.__db.data.users.testuid.doses[dzien]["0"].source === "manual",
        "reczny wpis w bazie przezyl reconcile nietkniety");

  /* Ten sam wyscig, ale z otwarciem zamiast pominietego - tez nie moze
     przebic recznej korekty, choc lokalnie wyglada jak pusta doba.      */
  A.__resetDb();
  A.__db.data = { users: { testuid: { doses: { [dzien]: { 0:
    { status:"taken", dose:0.5, source:"manual", ts:1786183200 } } } } } };
  A.__setState({ events: [{ id:"o1", ts:1786183200, type:"open", slot:0 }],
                 doses: {} });
  await A.doReconcile(true);
  check(A.__db.writes.length === 0,
        "otwarcie tez nie przebija recznej korekty przy nieaktualnej kopii lokalnej");
  check(A.__db.data.users.testuid.doses[dzien]["0"].dose === 0.5,
        "dawka 0.5 z recznego wpisu zostaje taka, jaka byla");

  A.__resetDb(); A.__setState({ events: [], doses: {} });
}

head("Odmowa bazy nie udaje braku sieci");
{
  const box = document.getElementById("toasts");

  A.__db.tryb = "odmowa";
  await A.zapiszPewnie({ [`users/testuid/doses/2026-08-08/0`]:
    { status:"taken", dose:1, source:"manual", ts:1786237200 } }, "Zmiana dawki");
  check(/ODRZUCIŁA/.test(box.innerHTML),
        `odmowa nazwana po imieniu: ${box.textContent.slice(0,60)}`);
  check(!/nie zginie/.test(box.innerHTML),
        "i NIE obiecujemy, ze zapis sam dojdzie");

  A.__db.tryb = "blad";
  await A.zapiszPewnie({ [`users/testuid/doses/2026-08-08/0`]:
    { status:"taken", dose:1, source:"manual", ts:1786237200 } }, "Zmiana dawki");
  check(/nie zginie/.test(box.innerHTML),
        `brak sieci nadal opisany spokojnie: ${box.textContent.slice(0,60)}`);
  check(!/ODRZUCIŁA/.test(box.innerHTML), "bo tu zapis naprawde poczeka");

  A.__db.tryb = "ok";
  A.oczekZapisz([]);
}

head("Automatyczne uzupelnianie kalendarza");
/* Sedno: to ma dzialac bez klikania. Nasluch zdarzen i nasluch kalendarza
   MUSZA same wolac uzupelnianie, a jeden nieudany odczyt nie moze go zabic. */
check(/onValue\(query\(ref\(db, `devices\/\$\{DEVICE_ID\}\/events`[\s\S]{0,1400}doReconcile\(true\)/.test(html),
      "nasluch zdarzen sam uzupelnia kalendarz");
check(/\$\{korzenDanych\(\)\}\/doses`\), s => \{[\s\S]{0,400}doReconcile\(true\)/.test(html),
      "nasluch kalendarza tez - na wypadek innej kolejnosci nadejscia danych");
check(html.includes("Promise.allSettled"),
      "odswiezanie znosi pojedynczy nieudany odczyt");
check(!/await Promise\.all\(\[/.test(html),
      "nigdzie nie zostalo Promise.all, ktore przerywa wszystko");
/* TEN TEST UTRWALAL BLAD. Sprawdzal, ze doReconcile stoi na KONCU
   odswiezania - czyli za szescioma wywolaniami rysujacymi. Wyjatek
   w ktorymkolwiek z nich (brakujacy element, pole, ktorego starszy
   firmware nie przysyla) leci do catch i uzupelnianie sie nie wykonuje.
   Kuba zglosil dokladnie to: "dzisiejszy dzien zsynchronizowal sie
   dopiero po nacisnieciu przelicz, a to sie samo powinno robic".

   Wlasciwy niezmiennik jest odwrotny: dawka w kalendarzu przed
   kosmetyka. Rysowanie moze paść - uzupelnianie nie.                  */
check(/await doReconcile\(true\);\s*(?:\/\*[\s\S]*?\*\/\s*)?rysujWszystkie\(/.test(html),
      "uzupelnianie PRZED rysowaniem w odswiezaniu - wyjatek w renderze go nie zabija");
{
  /* Kolejnosc liczona wprost W CIELE wakeUp(), zeby test nie zalezal od
     jednego wzorca ani nie trafil w renderBoxLog z innego nasluchu.    */
  const od = html.indexOf("Promise.allSettled");
  const cialo = html.slice(od, od + 3000);
  const i = cialo.indexOf("await doReconcile(true);");
  const r = cialo.indexOf("rysujWszystkie([");
  check(i > 0 && r > i,
        `w odswiezaniu doReconcile (+${i}) wyprzedza rysowanie (+${r})`);
}
/* --- Siatka bezpieczenstwa musi patrzec TAM, GDZIE PISZE uzupelnianie ---
   brakujePokrycia() czytalo doses[dzien][ev.slot], a doReconcile() od
   naprawy B9 pisze ZAWSZE do slotu 0. Przy dwoch przypomnieniach
   zdarzenie ze `slot: 1` nie mialo wiec pokrycia NIGDY - siatka wolala
   uzupelnianie co minute bez konca i nigdy nie meldowala "pokryte".
   Dwie funkcje opisujace ten sam fakt musza liczyc go tak samo.       */
{
  const ts = Math.floor(Date.now()/1000);
  /* Klucz dnia liczymy DOKLADNIE tak, jak robi to brakujePokrycia() -
     przez devKey(ts), a nie todayKey(). Doba lekowa zaczyna sie o 3:00,
     wiec o 01:xx w niektorych strefach te dwa daja rozne dni i test
     padalby losowo w przebiegu 2b/10 (ta sama pulapka co N3).        */
  const dzis = A.devKey(ts);

  A.__setState({ events: [{ id:"e1", ts, type:"open", slot: 1 }], doses: {} });
  check(A.brakujePokrycia() === true, "brak wpisu w kalendarzu = brakuje pokrycia");

  /* Pudelko przyslalo slot 1, ale dawka siedzi - jak zawsze - w slocie 0. */
  A.__setState({ events: [{ id:"e1", ts, type:"open", slot: 1 }],
                 doses: { [dzis]: { 0: { status:"taken", source:"device" } } } });
  check(A.brakujePokrycia() === false,
        "dawka w slocie 0 pokrywa zdarzenie z dowolnym numerem przypomnienia");

  A.__setState({ events: [{ id:"e1", ts, type:"open", slot: 0 }],
                 doses: { [dzis]: { 0: { status:"missed", source:"device" } } } });
  check(A.brakujePokrycia() === true,
        "wpis 'pominiete' przy zdarzeniu otwarcia to nadal brak pokrycia");

  A.__setState({ events: [{ id:"e1", ts, type:"open", slot: 0 }],
                 doses: { [dzis]: { 0: { status:"missed", source:"manual" } } } });
  check(A.brakujePokrycia() === false, "reczna korekta zamyka sprawe");
  A.__setState({ events: [], doses: {} });
}

check(html.includes("lastRec = { at: Date.now()"), "kazde uzupelnienie zostawia slad");
check(html.includes("Ostatnie automatyczne uzupełnienie"), "i jest on widoczny w diagnostyce");
check(html.includes("nic nie wymagało zmiany"),
      "rozroznia 'nie zadzialalo' od 'nie bylo czego dopisac'");

head("Wyniki autotestu w aplikacji");
const tl = document.getElementById("testList");

D({ boxLog: [] });
A.renderTesty();
check(/nie był jeszcze uruchamiany/.test(tl.innerHTML), "brak testu -> czytelny tekst");

/* Pelny przebieg zakonczony sukcesem. */
const bazaT = t0800;
D({ boxLog: [
  `${bazaT}|KONTAKTRON (otwarto pudelko)|autotest|85|0`,
  `${bazaT}|KONTAKTRON (otwarto pudelko)|test:START|85|0`,
  `${bazaT+2}|KONTAKTRON (otwarto pudelko)|test:bateria OK|85|0`,
  `${bazaT+4}|KONTAKTRON (otwarto pudelko)|test:kontaktron OK|85|0`,
  `${bazaT+6}|KONTAKTRON (otwarto pudelko)|test:przycisk OK|85|0`,
  `${bazaT+8}|KONTAKTRON (otwarto pudelko)|test:pamiec OK|85|0`,
  `${bazaT+10}|KONTAKTRON (otwarto pudelko)|test:wifi OK|85|0`,
  `${bazaT+12}|KONTAKTRON (otwarto pudelko)|test:zegar OK|85|0`,
  `${bazaT+14}|KONTAKTRON (otwarto pudelko)|test:baza OK|85|0`,
  `${bazaT+16}|KONTAKTRON (otwarto pudelko)|test:KONIEC 0 bledow|85|0`
]});
A.renderTesty();
check(/Wszystko sprawne/.test(tl.innerHTML), "komplet bez bledow opisany wprost");
check((tl.innerHTML.match(/✓/g) || []).length === 7, "siedem etapow na zielono");
check(!/✗/.test(tl.innerHTML), "i ani jednego krzyzyka");
check(/kontaktron \(magnes\)/.test(tl.innerHTML), "nazwy etapow po polsku");
check(/08:00/.test(tl.innerHTML), "z godzina przebiegu");

/* Przebieg z bledem. */
D({ boxLog: [
  `${bazaT}|timer|test:START|85|0`,
  `${bazaT+2}|timer|test:bateria OK|85|0`,
  `${bazaT+4}|timer|test:kontaktron BLAD|85|0`,
  `${bazaT+6}|timer|test:KONIEC 1 bledow|85|0`
]});
A.renderTesty();
check(/1 błąd/.test(tl.innerHTML), "liczba bledow w naglowku");
check((tl.innerHTML.match(/✗/g) || []).length === 1, "nieudany etap oznaczony");
check((tl.innerHTML.match(/✓/g) || []).length === 1, "udany nadal na zielono");

/* Dwa przebiegi pod rzad - pokazujemy tylko OSTATNI. */
D({ boxLog: [
  `${bazaT}|timer|test:START|85|0`,
  `${bazaT+2}|timer|test:bateria BLAD|85|0`,
  `${bazaT+4}|timer|test:KONIEC 1 bledow|85|0`,
  `${bazaT+100}|timer|test:START|85|0`,
  `${bazaT+102}|timer|test:bateria OK|85|0`,
  `${bazaT+104}|timer|test:KONIEC 0 bledow|85|0`
]});
A.renderTesty();
check(/Wszystko sprawne/.test(tl.innerHTML), "widac wynik ostatniego przebiegu");
check((tl.innerHTML.match(/✗/g) || []).length === 0, "stary, nieudany przebieg nie miesza");

/* Przebieg przerwany - bez linii KONIEC. */
D({ boxLog: [ `${bazaT}|timer|test:START|85|0`,
              `${bazaT+2}|timer|test:bateria OK|85|0` ] });
A.renderTesty();
check(/przerwany/.test(tl.innerHTML), "przerwany przebieg opisany uczciwie");

/* Wpisy testowe nie moga zasmiecac zwyklej historii. */
D({ boxLog: [ `${bazaT}|timer|test:bateria OK|85|0`,
              `${bazaT+5}|timer|brak wifi|85|2` ] });
A.renderBoxLog();
const bl2 = document.getElementById("boxLog").innerHTML;
check(/brak wifi/.test(bl2), "zwykle wpisy zostaja w historii");
check(!/test:/.test(bl2), "a wyniki testu maja wlasna karte");

head("Instrukcja autotestu jest przy wynikach");
/* Przy sklejonym pudelku jedyna informacja w trakcie testu to pikniecia -
   wiec legenda MUSI byc tam, gdzie uzytkownik i tak patrzy.            */
/* Sygnaly sa teraz dwa: start i koniec czesci wymagajacej czlowieka.
   Legenda ma opisywac dokladnie to, co pudelko robi - ani wiecej.   */
for (const n of ["1×","2×"])
  check(html.includes(">" + n + "<"), "legenda wymienia sygnal " + n);
check(/rusz wieczkiem/.test(html), "jedyny etap z Twoim udzialem jest opisany");
check(/możesz odłożyć/.test(html), "i wiadomo, kiedy mozna odlozyc pudelko");
/* Od D75 ekran zostawia sobie PRZEBIEG (czyta sie go z palcem na przycisku),
   a wyjasnienia - po co ten test i co znaczy sygnatura na koncu - siedza
   w Instrukcji. Jedna rzecz musi zostac przy tescie: dlaczego wyniku moze
   nie byc widac. Bez niej udany test bez zasiegu wyglada jak nieudany.  */
{
  const pomoc = html.slice(html.indexOf('id="tab-help"'), html.indexOf('id="tab-ev"'));
  check(/Potrzebny jesteś tylko na początku/.test(pomoc) === false, "zasada nie dubluje sie na ekranie");
  check(/sygnatura/.test(pomoc), "sygnatura konca opisana w Instrukcji");
  check(/Reszta dzieje się sama|dalej radzi sobie samo/.test(html),
        "a na ekranie zostaje, ze dalej pudelko radzi sobie samo");
}
check(/Pulsowanie przez 5 sekund[\s\S]{0,120}brak sieci/.test(html),
      "brak sieci wprost tlumaczy, czemu wyniku nie widac");
check(/czeka w pudełku/.test(html), "i ze wynik nie zginal");

head("Historia pudelka (czarna skrzynka)");
const bl = document.getElementById("boxLog");

D({ boxLog: [] });
A.renderBoxLog();
check(/nie przysłało jeszcze historii/.test(bl.innerHTML), "brak historii -> czytelny tekst");

/* Format linii ustala firmware: czas|powod|co sie stalo|bateria|kolejka */
D({ boxLog: [
  `${t0800}|KONTAKTRON (otwarto pudelko)|wyslane|82|0`,
  `${t0800 + 3600}|timer|brak wifi|81|3`,
  `${t0800 + 7200}|timer|meldunek OK|81|0`
]});
A.renderBoxLog();
check(/otwarcie pude\u0142ka/.test(bl.innerHTML), "powod tlumaczony na polski");
check(/08:00/.test(bl.innerHTML), "pokazana godzina wybudzenia");
check(/bateria 82%/.test(bl.innerHTML), "pokazany stan baterii");
check(/3 w kolejce/.test(bl.innerHTML), "widac zalegle zdarzenia");
check(bl.innerHTML.indexOf("meldunek OK") < bl.innerHTML.indexOf("brak wifi"),
      "najnowsze wpisy na gorze");

/* Nieudane wybudzenia musza sie odrozniac kolorem - o to w tym chodzi. */
const czerwone = (bl.innerHTML.match(/var\(--bad\)/g) || []).length;
const zielone  = (bl.innerHTML.match(/var\(--ok\)/g)  || []).length;
check(czerwone === 1, "jeden wpis oznaczony jako nieudany (" + czerwone + ")");
check(zielone === 2, "dwa jako udane (" + zielone + ")");

/* Pudelko bez zegara zapisuje czas 0 - nie moze to dac "1970". */
D({ boxLog: [`0|reset/wlaczenie|start|100|0`] });
A.renderBoxLog();
check(/czas nieznany/.test(bl.innerHTML), "brak czasu opisany wprost");
check(!/1970/.test(bl.innerHTML), "i bez daty z 1970 roku");

check(html.includes('id="boxLog"'), "karta historii w Ustawieniach");
check(html.includes(`devices/${"${DEVICE_ID}"}/log`), "aplikacja czyta historie z bazy");

head("Tabletka jako bryla");
D();
{
  const b = A.tablet3D(1, 56, true);
  const paskow = (b.match(/<i style/g) || []).length;
  check(paskow === A.TAB3D_SEGMENTOW,
        `wieniec ma ${A.TAB3D_SEGMENTOW} paskow (jest ${paskow})`);
  check((b.match(/<svg/g) || []).length === 2, "awers i rewers, nie jedna scianka");
  check(/rotateY\(0.00deg\)/.test(b) && /rotateY\(350.00deg\)/.test(b),
        "paski rozlozone na pelnym obrocie");
  /* Tabletka ma wygladac na TABLETKE, a nie na monete - grubosc rzedu
     jednej osmej srednicy daje ten efekt.                             */
  const gr = +(/--gr:(\d+)px/.exec(b) || [0,0])[1];
  check(gr >= 6 && gr <= 9, `polowa grubosci to ${gr}px przy srednicy 56`);
  check(b.includes("translateZ(28.00px)"), "paski nadal na promieniu");
  check(b.includes("kreci"), "wzieta dawka sie obraca");
  check(!A.tablet3D(0, 56, false).includes("kreci"), "niewzieta stoi w miejscu");
  check(b.includes('onclick="pchnijTabletke(this)"'), "reaguje na dotkniecie");

  /* Bez cieniowania wieniec wyglada jak plaska obrecz i bryla sie rozsypuje. */
  const kolory = new Set((b.match(/--kol:rgb\([^)]*\)/g) || []));
  check(kolory.size > 10, `paski roznie cieniowane (${kolory.size} odcieni)`);
}

check(A.cieniuj("#d9799c", 1) === "rgb(217,121,156)", "mnoznik 1 nie zmienia koloru");
check(A.cieniuj("#d9799c", 0.5) === "rgb(109,61,78)", "polowa przyciemnia");
check(A.cieniuj("#ffffff", 2) === "rgb(255,255,255)", "nie przekracza 255");
check(A.cieniuj("nie-kolor", 0.5) === "nie-kolor", "smieciowy kolor nie wywala funkcji");

check(css.includes("transform-style:preserve-3d"), "bryla faktycznie w 3D");
check(css.includes("perspective:520px"), "z perspektywa, nie w rzucie plaskim");
check(/backface-visibility:hidden/.test(css), "tylnia scianka nie przeswituje przez przednia");
check(/@keyframes obrotTabletki/.test(css), "obrot wokol wlasnej osi");
check(/rotateX\(-16deg\)/.test(css), "krazek przechylony, zeby bylo widac grubosc");
check(/prefers-reduced-motion[\s\S]{0,220}animation:none/.test(css),
      "przy systemowym ograniczeniu animacji tabletka stoi");

head("Stale polaczenie z baza");
/* Ekran pokazujacy stan sprzed godziny wyglada dokladnie tak samo jak
   aktualny. Dlatego stan polaczenia musi byc WIDOCZNY, a zerwanie -
   prostowane samo, bez czekania na to, az ktos otworzy aplikacje.    */
check(html.includes('id="netDot"'), "kropka stanu polaczenia w naglowku");
check(/\.info\/connected/.test(html), "aplikacja slucha stanu polaczenia");
check(/kropka\.classList\.toggle\("zywe", teraz\)/.test(html),
      "kropka odzwierciedla prawde, a nie zaloznie");
check(/bylPolaczony === false && teraz[\s\S]{0,400}wakeUp\(\)/.test(html),
      "po powrocie polaczenia aplikacja sama dociaga zaleglosci");

/* ── Kolejka zapisow po stronie telefonu ──
   Pudelko ma kolejke w pamieci nieulotnej. Telefon dlugo nie mial nic:
   zapis bez sieci znikal po cichu, bo Firebase w trybie offline nie
   odrzuca obietnicy, tylko trzyma ja w nieskonczonosc.               */
/* ── Podglad ladowania ──
   Na kablu prad jest za darmo, wiec pudelko melduje sie co minute.
   Aplikacja ma to POKAZAC, zeby nie trzeba bylo nic odswiezac.     */
head("Podglad ladowania na zywo");
A.renderStatus({ battery: 62, volt: 3.95, lastSeen: Math.floor(Date.now()/1000), charging: true });
check(/Ładowanie/.test(document.getElementById("batVolt").textContent),
      "przy ladowaniu karta pisze wprost, ze trwa ladowanie");
/* Napiecie przy podlaczonym kablu to napiecie LADOWARKI. Pokazanie go
   jako stanu ogniwa byloby klamstwem - i to takim, ktore znika dopiero
   po odlaczeniu, wiec nie do wychwycenia na oko.                     */
check(!/3\.95 V/.test(document.getElementById("batVolt").textContent),
      "nie pokazujemy napiecia ladowarki jako napiecia ogniwa");
check(/nie da się zmierzyć/.test(document.getElementById("batEta").textContent),
      "uzytkownik wie, dlaczego procent stoi w miejscu");
check(/ładuje/.test(document.getElementById("batChip").textContent),
      "znacznik w naglowku tez to pokazuje");
A.renderStatus({ battery: 62, volt: 3.95, lastSeen: Math.floor(Date.now()/1000) });
check(/3\.95 V · ogniwo 470 mAh/.test(document.getElementById("batVolt").textContent),
      "bez ladowania karta wraca do prawdziwego napiecia");
check(!/ładuje/.test(document.getElementById("batChip").textContent),
      "i znacznik gasnie");
A.renderStatus({ battery: 62, volt: 3.95, charging: "tak" });
check(!/ładowanie w toku/.test(document.getElementById("batVolt").textContent),
      "smiec w polu charging nie zapala wskaznika");
check(/@keyframes ladowanie/.test(html) && /\.laduje\{animation/.test(html),
      "pasek pulsuje podczas ladowania");

/* ── Szacunek czasu ladowania ──
   Liczba ma byc ostrozna i monotoniczna. Zaniżony szacunek jest gorszy
   niz zaden: co pol godziny "jeszcze 10 minut" wyglada jak awaria.  */
/* ── Ile realnie starcza jedno ladowanie ──
   Deklarowane "trzy miesiace" to wyliczenie z poboru pradu. Ta linijka
   pokazuje, ile wychodzi naprawde - wiec musi byc odporna na smieci. */
head("Dni od ostatniego ladowania");
{
  const teraz = Math.floor(Date.now()/1000), doba = 86400;
  check(/nie zanotowano/.test(A.opisLadowan({})), "bez danych mowimy wprost, ze ich nie ma");
  check(/12 dni/.test(A.opisLadowan({ lastCharge: teraz - 12*doba })),
        "liczy dni od ostatniego ladowania");
  check(/1 dzień/.test(A.opisLadowan({ lastCharge: teraz - doba })),
        "jeden dzien odmieniony poprawnie");
  check(/starczyło na 74 dni/.test(
          A.opisLadowan({ lastCharge: teraz - 5*doba, prevCharge: teraz - 79*doba })),
        "pokazuje, ile starczylo poprzednim razem");
  check(A.opisLadowan({ lastCharge: teraz + 99*doba }) === "",
        "data z przyszlosci nie jest pokazywana");
  check(!/starczyło/.test(A.opisLadowan({ lastCharge: teraz - doba, prevCharge: teraz })),
        "poprzednie ladowanie pozniejsze niz ostatnie to smiec - pomijamy");
  check(!/NaN|undefined/.test(A.opisLadowan({ lastCharge: "wczoraj", prevCharge: {} })),
        "tekst zamiast daty nie produkuje NaN");
}

head("Odliczanie do pelna");
check(A.minutyDoPelna(100) === 0, "pelne ogniwo nie potrzebuje czasu");
check(A.minutyDoPelna(0) > A.minutyDoPelna(50), "z zera trwa dluzej niz z polowy");
check(A.minutyDoPelna(50) > A.minutyDoPelna(90), "z polowy dluzej niz z 90%");
let malejaco = true;
for (let p = 0; p < 100; p++) if (A.minutyDoPelna(p) < A.minutyDoPelna(p+1)) malejaco = false;
check(malejaco, "szacunek maleje monotonicznie z kazdym procentem");
check(A.minutyDoPelna(0) > 90 && A.minutyDoPelna(0) < 240,
      `pelne ladowanie w rozsadnym zakresie (${A.minutyDoPelna(0)} min)`);
/* Ostatnie procenty musza kosztowac WIECEJ niz srodkowe - inaczej wzor
   jest liniowy i konczy sie tym, ze "5 minut" trwa pol godziny.     */
check(A.minutyDoPelna(90) - A.minutyDoPelna(95) > A.minutyDoPelna(50) - A.minutyDoPelna(55),
      "faza koncowa liczona jako wolniejsza, bo taka jest");
check(A.minutyDoPelna(-50) === A.minutyDoPelna(0), "bzdurny procent nie wywraca wzoru");
check(A.minutyDoPelna(999) === 0, "ani z drugiej strony");

const teraz = Math.floor(Date.now()/1000);
check(A.opisLadowania({}) === null, "bez danych nie zgadujemy");
check(A.opisLadowania({ chargeSince: teraz, chargeFromPct: -1 }) === null,
      "nieznany punkt startowy tez nie");
check(/do pełna/.test(A.opisLadowania({ chargeSince: teraz, chargeFromPct: 60 })),
      "przy komplecie danych podajemy szacunek");
check(/Powinno być naładowane/.test(
        A.opisLadowania({ chargeSince: teraz - 99999, chargeFromPct: 60 })),
      "po przekroczeniu szacunku nie liczymy w minus");
A.renderStatus({ battery: 62, volt: 4.19, charging: true, chargeSince: teraz, chargeFromPct: 62 });
check(/do pełna/.test(document.getElementById("batEta").textContent),
      "odliczanie widac na karcie baterii");

/* ── Ile jeszcze do ladowania: PROGNOZA Z HISTORII, nie ze stalej ──

   Stary wzor `pct * 0.9` obiecywal 90 dni na pelnym ogniwie. Pomiar
   z zycia dal CZTERNASCIE: 25.08 pelne -> 31.08 58% -> 08.09 5%, czyli
   7,0 i 7,3 punktu na dobe na dwoch niezaleznych odcinkach. Przy 58%
   ekran mowil 52 dni, a zostalo osiem. Te testy pilnuja, ze prognoza
   liczy sie z dat pudelka i ze zapas jest zmierzony, a nie policzony. */
head("Prognoza czasu do ladowania");
{
  const doba = 86400, ter = Math.floor(Date.now()/1000);
  const cykl = (d) => ({ lastCharge: ter, prevCharge: ter - d*doba });

  check(A.tempoZHistorii({}) === 0, "bez dat nie ma czego liczyc");
  check(A.tempoZHistorii(cykl(13)) === 0.13, "cykl 13 dni to 0,13 dnia na procent");
  check(A.tempoZHistorii(cykl(1)) === 0, "kabel wpiety i wypiety tego samego dnia odpada");
  check(A.tempoZHistorii(cykl(500)) === 0, "cykl z niezsynchronizowanego zegara odpada");
  check(A.tempoZHistorii({ lastCharge: ter - doba, prevCharge: ter }) === 0,
        "poprzednie ladowanie pozniejsze niz ostatnie to smiec");
  check(A.tempoZHistorii({ lastCharge: "wczoraj", prevCharge: {} }) === 0,
        "tekst zamiast daty nie produkuje NaN");

  const bezHist = A.prognozaDni({}, 100);
  check(bezHist.dni === 14 && !bezHist.zHistorii,
        `zapas to 14 dni na pelnym ogniwie, nie 90 (${bezHist.dni})`);

  const zHist = A.prognozaDni(cykl(13), 58);
  check(zHist.dni === 8 && zHist.zHistorii && zHist.cykl === 13,
        `przy 58% i cyklu 13 dni zostaje osiem (${zHist.dni})`);

  /* REGRESJA, i to jest powod calej tej zmiany: stary wzor mowil tu 52. */
  check(A.prognozaDni(cykl(13), 58).dni < 15,
        "prognoza nie wraca do obietnicy z arkusza");

  check(A.prognozaDni(cykl(2), 16).dni >= 1,
        "nigdy nie mowimy 'ok. 0 dni' - to nie jest odpowiedz");
  let rosnie = true;
  for (let p = 1; p < 100; p++)
    if (A.prognozaDni(cykl(13), p).dni > A.prognozaDni(cykl(13), p+1).dni) rosnie = false;
  check(rosnie, "wiecej procentow nigdy nie znaczy mniej dni");

  check(/Poprzednie starczyło na 13 dni/.test(A.opisPrognozy(cykl(13), 58)),
        "ekran podaje, skad wzieta jest liczba");
  check(/wstępny/.test(A.opisPrognozy({}, 58)),
        "bez historii mowimy wprost, ze to szacunek wstepny");
  check(!/NaN|undefined/.test(A.opisPrognozy({ lastCharge: "x" }, "y")),
        "smiec w danych nie produkuje NaN na ekranie");

  A.renderStatus({ battery: 58, volt: 3.78, lastCharge: ter, prevCharge: ter - 13*doba });
  const txt = document.getElementById("batEta").textContent;
  check(/ok\. 8 dni/.test(txt) && /13 dni/.test(txt),
        `prognoza z historii widac na karcie baterii (${txt})`);
}

/* ── Czuwanie od ostatniego ladowania (firmware 1.55.0) ──

   Liczba, ktora rozstrzyga cala diagnostyke baterii: kilka minut na dobe
   znaczy, ze prad zjada spoczynek plytki (kod nic nie poradzi), godziny -
   ze zjada czuwanie (jest co poprawiac). Musi wiec byc czytelna i musi
   milczec, gdy pudelko jeszcze jej nie przysyla - stara wersja firmware
   nie ma tych pol i "0 s" byloby wtedy klamstwem.                     */
head("Czuwanie od ladowania");
{
  const doba = 86400, ter = Math.floor(Date.now()/1000);
  check(A.czasKrotko(45) === "45 s", "sekundy zostaja sekundami");
  check(A.czasKrotko(600) === "10 min", "minuty tam, gdzie sa czytelniejsze");
  check(A.czasKrotko(7200) === "2 h 0 min", "godziny przy dluzszym czuwaniu");
  check(A.czasKrotko(-5) === "0 s" && A.czasKrotko("x") === "0 s",
        "smiec nie produkuje NaN");

  check(A.opisCzuwania({}) === "",
        "starsze pudelko tych pol nie przysyla - wtedy milczymy zamiast pisac zero");
  check(A.opisCzuwania({ awakeS: 0 }) === "", "zero tez nie jest odpowiedzia");

  const st = { awakeS: 2280, radioS: 660, lastCharge: ter - 6*doba };
  const t = A.opisCzuwania(st);
  check(/38 min/.test(t), `suma czuwania widoczna (${t})`);
  check(/z radiem 11 min/.test(t), "i ile z tego zjadlo radio");
  check(/na dobę/.test(t), "przelicznik na dobe, bo to on odpowiada na pytanie");

  /* Przy cyklu krotszym niz doba dzielenie robi z kilku minut "godziny
     na dobe" - liczba prawdziwa arytmetycznie i myslaca w skutkach.  */
  check(!/na dobę/.test(A.opisCzuwania({ awakeS: 300, lastCharge: ter - 3600 })),
        "swiezo po ladowaniu nie przeliczamy na dobe");
  check(!/na dobę/.test(A.opisCzuwania({ awakeS: 300, lastCharge: 0 })),
        "bez daty ladowania tez nie ma z czego liczyc");
  check(!/NaN|undefined/.test(A.opisCzuwania({ awakeS: 60, radioS: "x", lastCharge: "y" })),
        "smiec w polach nie przecieka na ekran");

  A.renderStatus({ battery: 58, volt: 3.78, boots: 62,
                   awakeS: 2280, radioS: 660, lastCharge: ter - 6*doba });
  check(/Czuwanie od ładowania/.test(document.getElementById("devInfo").innerHTML),
        "czuwanie stoi w Diagnostyce obok liczby wybudzen");
  A.renderStatus({ battery: 58, volt: 3.78, boots: 62 });
  check(!/Czuwanie od ładowania/.test(document.getElementById("devInfo").innerHTML),
        "a bez danych wiersz w ogole sie nie pojawia");
}

/* ── Tabletka na ekranie glownym ── */
/* ── Siatka bezpieczenstwa uzupelniania ──
   Dawka, ktora nie trafila do kalendarza, wyglada jak zapomniana
   tabletka. To najgrozniejszy rodzaj cichej awarii w tym projekcie. */
head("Zdarzenie bez pokrycia w kalendarzu");
{
  const dzis = A.todayKey();
  const ts = Math.floor(Date.now()/1000) - 3600;
  D({ events:[{ ts, type:"open", slot:0 }], doses:{} });
  check(A.brakujePokrycia() === true, "otwarcie bez wpisu w kalendarzu jest wykrywane");

  D({ events:[{ ts, type:"open", slot:0 }],
      doses:{ [A.devKey(ts)]: { 0:{ status:"taken", dose:1, source:"device", ts } } } });
  check(A.brakujePokrycia() === false, "gdy wpis juz jest, nic nie zglaszamy");

  D({ events:[{ ts, type:"open", slot:0 }],
      doses:{ [A.devKey(ts)]: { 0:{ status:"missed", dose:0, source:"manual", ts } } } });
  check(A.brakujePokrycia() === false, "reczna korekta nie jest traktowana jak brak");

  D({ events:[{ ts, type:"missed", slot:0 }], doses:{} });
  check(A.brakujePokrycia() === false, "pominiecia nie wymagaja pokrycia");

  D({ events:[], doses:{} });
  check(A.brakujePokrycia() === false, "brak zdarzen to nie jest brak pokrycia");
  D({ events:[{ type:"open" }, { ts:"x", type:"open" }], doses:{} });
  let ocalalo = true;
  try { A.brakujePokrycia(); } catch { ocalalo = false; }
  check(ocalalo, "smieci w zdarzeniach nie wywalaja sprawdzenia");
}
check(/setInterval\([\s\S]{0,200}brakujePokrycia\(\)[\s\S]{0,80}60000\)/.test(html),
      "sprawdzenie chodzi cyklicznie, a nie tylko przy zdarzeniach");
check(/doReconcile\(true\);\s*rysuj\("ustawienia", renderSettings\); renderAll\(\);/.test(html),
      "zmiana ustawien tez uruchamia uzupelnianie - i to PRZED rysowaniem");

/* ═══ GRANICA PAMIECI PUDELKA NA WYJATKI (D102) ═══

   Pamiec RTC miesci PUDELKO_WYJATKOW_MAX wyjatkow na daty; fetchConfig()
   bierze tyle NAJBLIZSZYCH i reszte pomija po cichu. Dzien zapisany dalej
   jest w aplikacji "bez leku", a pudelko o nim nie wie - zadzwoni i zglosi
   "missed" w dniu odstawienia. Aplikacja ma o tej granicy mowic TAM, gdzie
   sie wyjatki zaklada, i nazwac pierwsza date, ktorej to dotyczy.      */
head("Aplikacja mowi, ilu wyjatkow pudelko nie zapamieta");
{
  const exList = () => document.getElementById("exList").innerHTML;
  const dzien = n => {
    const d = new Date(); d.setDate(d.getDate() + n);
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
  };
  const wyjatki = n => Object.fromEntries(
    Array.from({length:n}, (_, i) => [dzien(i + 1), 0]));

  A.__setState({ cfg: { doseDays: wyjatki(A.PUDELKO_WYJATKOW_MAX) } });
  A.renderExceptions();
  check(!/nie wie/.test(exList()),
        "przy komplecie mieszczacym sie w pudelku nie straszymy");

  A.__setState({ cfg: { doseDays: wyjatki(A.PUDELKO_WYJATKOW_MAX + 3) } });
  A.renderExceptions();
  check(/zapamięta tylko/.test(exList()),
        "powyzej granicy mowimy wprost, ze pudelko nie zapamieta wszystkich");
  check(exList().includes(dzien(A.PUDELKO_WYJATKOW_MAX + 1)),
        "i nazywamy PIERWSZA date, o ktorej pudelko nie bedzie wiedzialo");
  check(/zadzwoni/.test(exList()),
        "mowiac takze, co z tego wyniknie - a nie samo 'nie zmiesci sie'");
  check(!/undefined|NaN/.test(exList()), "bez undefined/NaN");

  A.__setState({ cfg: { doseDays: null } });
}

head("Instrukcja autotestu zgodna z firmware");
check(!/naciśnij raz/.test(html), "instrukcja nie kaze juz sprawdzac przycisku");
check(/rusz wieczkiem/.test(html), "kontaktron nadal wymaga reakcji");
check(/dowodem, że buzzer działa/.test(html),
      "pierwsze pikniecie opisane jako dowod dzialania buzzera");
check(!/7×/.test(html), "nie obiecujemy siedmiu piknięc, skoro sa dwa");

head("Tabletka na ekranie glownym");
check(/tabletka\.gif/.test(html), "uzywamy przygotowanego pliku, nie bryly CSS");
/* Rozmiar zmieniony przy przebudowie wyglądu (D74): tabletka siedzi teraz
   w okrągłym medalionie 72 px, wiec sam obrazek jest mniejszy. Test pilnuje,
   ze wymiary sa PODANE - bez nich obrazek "skacze" po wczytaniu i uklad
   karty przeskakuje w dol.                                              */
check(/width="46" height="46"/.test(html), "obrazek ma podany rozmiar");
check(/class="medalion"/.test(html), "i siedzi w medalionie");
check(/\.tabgif:not\(\.zazyta\)/.test(html),
      "przed wzieciem dawki tabletka wyglada inaczej niz po");

/* ── Cicha porazka zapisu ──
   Automat dziala w tle. Gdy zapis nie przechodzi, kalendarz zostaje pusty
   i wyglada to jak zepsuta synchronizacja - bez slowa wyjasnienia.    */
head("Nieudane uzupelnianie musi byc widoczne");
/* Sprawdzamy KOLEJNOSC, nie odleglosc w znakach.

   Poprzednia wersja wymagala `toast(` w 400 znakach za napisem "zapis
   kalendarza" - czyli mierzyla dlugosc komentarza, a nie zachowanie kodu.
   Dopisanie jednego akapitu wyjasnienia zapalalo ja bez zadnej zmiany
   dzialania. Teraz pytamy o rzecz, ktora naprawde ma byc prawdziwa:
   w galezi bledu `toast()` stoi PRZED `if (!silent)`, wiec komunikat
   idzie takze przy uzupelnianiu w tle.                               */
{
  const galaz = html.slice(html.indexOf("if (bledy.length) {"));
  const iToast  = galaz.indexOf("toast(");
  const iSilent = galaz.indexOf("if (!silent)");
  check(iToast >= 0 && iSilent > iToast,
        "blad zapisu pokazywany takze w trybie automatycznym");
}

/* ── Walidacja tego, co uzytkownik moze wpisac ──
   Kazdy z tych przypadkow konczyl sie CICHA szkoda: pusta godzina
   rozjezdzala numery przypomnien miedzy apka a pudelkiem, data z
   przyszlosci wylaczala przypomnienie o INR, pusty prompt zerowal
   licznik tabletek, a za duza dawka powodowala odrzucenie CALEGO
   zapisu ustawien z komunikatem "czeka na polaczenie".            */
head("Aplikacja nie wypuszcza danych, ktorych baza albo pudelko nie przyjmie");
check(/filter\(h => \/\^\(\[01\]\\d\|2\[0-3\]\):\[0-5\]\\d\$\/\.test\(h\)\)/.test(html),
      "godziny przypomnien filtrowane do formatu HH:MM");
check(/Podaj przynajmniej jedna godzine przypomnienia|Podaj przynajmniej jedną godzinę przypomnienia/.test(html),
      "brak poprawnej godziny konczy sie komunikatem, a nie pustym harmonogramem");
check(/Math\.min\(10, Math\.max\(0\.5, \+document\.getElementById\("defDose"\)/.test(html),
      "dawka przycinana do zakresu, ktory dopuszczaja reguly bazy (0,5-10)");
check(/max="10"/.test(html), "pole dawki ma gorny limit takze w HTML");
check(/date > dzisiajKey\(\)/.test(html), "data pomiaru INR nie moze byc z przyszlosci");
check(/pole\.max = dzisiajKey\(\)/.test(html), "kalendarz sam nie pozwala wybrac jutra");
check(/String\(v\)\.trim\(\) !== ""/.test(html),
      "pusty prompt nie zeruje licznika tabletek");
check(/id="inrVal"[^>]*max="15"/.test(html),
      "gorna granica INR w polu zgadza sie z regulami bazy (15)");

/* ── NOTATKA (D104) ──
   `note` ma w regulach limit 300 znakow, a wpis dawki ma obok
   `$other: false`. Za dluga notatka nie jest wiec obcinana - odrzuca CALY
   wpis o dawce. A `saveNote()` przepisuje przy tym cala dawke: status,
   liczbe tabletek i godzine. Wszystkie inne pola aplikacja przycina albo
   filtruje wlasnie z tego powodu; to jedno zostalo pominiete.        */
{
  const dlugie = "x".repeat(A.NOTATKA_MAX + 120);
  A.__resetDb();
  A.__setState({ cfg: { schedule:["20:00"], defaultDose:1, tzOffsetMin:120 },
                 doses: { "2026-08-20": { 0: { status:"taken", dose:1,
                                               source:"device", ts:1755000000 } } } });
  window.openSheet("2026-08-20");
  await window.saveNote(dlugie);
  const zapis = A.__db.data.users?.testuid?.doses?.["2026-08-20"]?.["0"];
  check(!!zapis, "za dluga notatka NIE odrzuca calego wpisu o dawce");
  check(zapis && zapis.note.length === A.NOTATKA_MAX,
        `notatka przycieta do limitu regul (${zapis ? zapis.note.length : "brak"})`);
  check(zapis && zapis.status === "taken" && zapis.dose === 1,
        "a sama dawka zostaje nietknieta");
  check(A.oczekIle() === 0, "i nic nie zostaje w kolejce odrzuconych");
  window.closeSheet();
}

/* ── OD KIEDY SLEDZIMY (D104) ──
   Dni wczesniejsze niz `trackingSince` sa "bez danych": wypadaja
   z kalendarza, ze skutecznosci i z raportu dla lekarza. Data z
   przyszlosci znaczy wiec "wszystko jest bez danych" - a to poprawnie
   wyliczony wynik ze zlej liczby, czyli awaria cicha. */
check(/ts\.max = dzisiajKey\(\)/.test(html),
      "kalendarz przy 'sledzimy od' sam nie pozwala wybrac jutra");
check(/odKiedy > dzisiajKey\(\)/.test(html),
      "i zapis odmawia daty z przyszlosci takze przy wpisaniu z klawiatury");

head("Zakres terapeutyczny INR wybiera sie z LIST, nie wpisuje");
{
  /* Wpisywanie liczby na telefonie to klawiatura, przecinek kontra kropka
     i literowka "25" zamiast "2,5". Lista tego nie dopuszcza.          */
  const el = id => document.getElementById(id);
  A.__setState({ cfg: { schedule:["20:00"], defaultDose:1, tzOffsetMin:120,
                        inrMin:2, inrMax:3, inrEveryDays:21 } });
  A.renderSettings();

  check(/<select id="inrMin"/.test(html), "pole Od to lista, nie input");
  check(/<select id="inrMax"/.test(html), "pole Do to lista, nie input");
  check(el("inrMin").value === "2", `lista Od pokazuje zapisana wartosc (${el("inrMin").value})`);
  check(el("inrMax").value === "3", `lista Do pokazuje zapisana wartosc (${el("inrMax").value})`);

  const kroki = A.inrKrokiZakresu();
  check(kroki[0] === A.INR_ZAKRES_MIN, `lista zaczyna sie od ${A.INR_ZAKRES_MIN}`);
  check(kroki[kroki.length-1] === A.INR_ZAKRES_MAX, `i konczy na ${A.INR_ZAKRES_MAX}`);
  check(kroki.includes(2.5), "2,5 jest na liscie - polowki maja byc mozliwe");
  check(kroki.every(v => Math.abs(v*10 - Math.round(v*10)) < 1e-9),
        "zadna wartosc nie ma ogona zmiennoprzecinkowego (0.1+0.2 != 0.3)");
  check(!kroki.some(v => v < 1 || v > 5), "nic poza 1-5 nie da sie wybrac");

  /* Sedno: odwrocony zakres ma byc NIE DO WYKLIKANIA, a nie lapany
     komunikatem po fakcie. Pusty przedzial oznaczalby, ze kazdy pomiar
     jest poza celem, a pasek celu na wykresie mialby ujemna wysokosc. */
  for (const od of ["1", "2.5", "4.9"]) {
    el("inrMin").value = od;
    globalThis.inrZakresZmieniony();
    const mozliwe = el("inrMax").options.map(o => +o.value);
    check(mozliwe.every(v => v > +od),
          `przy od=${od} lista Do ma wylacznie wartosci wieksze (najmniejsza ${Math.min(...mozliwe)})`);
    check(+el("inrMax").value > +od,
          `przy od=${od} wybrane Do (${el("inrMax").value}) jest wieksze od Od`);
  }

  /* Podniesienie Od ponad aktualne Do musi przesunac Do, a nie zostawic
     zakresu w stanie niemozliwym. */
  el("inrMin").value = "2"; globalThis.inrZakresZmieniony();
  el("inrMax").value = "2.4";
  el("inrMin").value = "3"; globalThis.inrZakresZmieniony();
  check(+el("inrMax").value > 3, `Do podnioslo sie razem z Od (${el("inrMax").value})`);

  const zapisz = async (od, doo) => {
    A.__resetDb();
    A.__setState({ cfg: { schedule:["20:00"], defaultDose:1, tzOffsetMin:120,
                          inrMin:2, inrMax:3 } });
    el("inrMin").value = od; el("inrMax").value = doo;
    await globalThis.saveInrRange();
    const w = A.__db.writes.at(-1)?.val;
    return w ? [w["devices/pillbox01/config/inrMin"], w["devices/pillbox01/config/inrMax"]] : null;
  };
  check(JSON.stringify(await zapisz("2","3")) === "[2,3]", "zakres 2-3 zapisany");
  check(JSON.stringify(await zapisz("2.5","3.5")) === "[2.5,3.5]", "zakres z polowkami zapisany");
  /* Listy tego nie dopuszczaja, ale zapis idzie do bazy medycznej -
     ostatnie sprawdzenie w kodzie ma zostac.                          */
  check(await zapisz("3","2") === null, "odwrocony zakres odrzucony takze w kodzie zapisu");
}

head("Odstep pomiarow INR wybiera sie z listy");
{
  const el = id => document.getElementById(id);
  check(/<select id="inrEvery"/.test(html), "odstep to lista, nie input");

  const dni = A.INR_ODSTEPY.map(o => o[0]);
  check(dni[0] === 0, "pierwsza pozycja wylacza przypominanie");
  check(A.INR_ODSTEPY[0][1] === "wyłączone", "i mowi to wprost, a nie zerem");
  check(dni.includes(21), "domyslne 21 dni jest na liscie");
  check(dni.every(d => d >= 0 && d <= 365), "wszystkie odstepy w rozsadnym zakresie");
  check(new Set(dni).size === dni.length, "bez duplikatow");
  check(dni.every((d, i) => i === 0 || d > dni[i-1]), "posortowane rosnaco");
  check(A.INR_ODSTEPY.every(([, opis]) => opis && opis.length < 20),
        "kazda pozycja ma krotki, ludzki podpis");

  A.__setState({ cfg: { schedule:["20:00"], defaultDose:1, tzOffsetMin:120,
                        inrMin:2, inrMax:3, inrEveryDays:14 } });
  A.renderSettings();
  check(el("inrEvery").value === "14", `lista pokazuje zapisany odstep (${el("inrEvery").value})`);
  check(/Co 14 dni/.test(el("inrEveryHint").textContent),
        `podpowiedz mowi, ile to dni ("${el("inrEveryHint").textContent}")`);

  /* Wartosc spoza listy - np. ustawiona starsza wersja aplikacji - ma
     zostac dopisana, a nie po cichu zmieniona na inna.               */
  A.__setState({ cfg: { inrEveryDays: 17 } });
  A.renderSettings();
  check(el("inrEvery").value === "17",
        `nietypowy odstep z bazy zostaje zachowany (${el("inrEvery").value})`);

  A.__setState({ cfg: { inrEveryDays: 0 } });
  A.renderSettings();
  check(/wyłączone/i.test(el("inrEveryHint").textContent),
        `zero opisane slowem, nie liczba ("${el("inrEveryHint").textContent}")`);
}

/* ── Milczace pudelko ──
   Powstalo z konkretnego zdarzenia: Kuba pojechal na wyjazd, pudelko
   stracilo WiFi w czwartek rano i przez 2,5 dnia nie odezwalo sie ani
   razu. Aplikacja pokazywala przez ten czas kalendarz jak zwykle -
   spokojny i kompletny - bez slowa, ze dane sa sprzed trzech dni.  */
head("Aplikacja mowi, gdy pudelko przestalo sie odzywac");
{
  const godz = h => Math.floor(Date.now()/1000 - h*3600);
  const przy = (h, extra = {}) => {
    A.renderStatus({ lastSeen: godz(h), ...extra });
    return A.ostrzMilczy();
  };

  check(A.MILCZY_PROG_H >= 24 && A.MILCZY_PROG_H <= 48,
        `prog miedzy doba a dwiema (${A.MILCZY_PROG_H} h) - pudelko melduje sie ` +
        `samo co 12 h, wiec krotsza cisza jest normalna`);

  /* Cisza, gdy jest cisza. Ostrzezenie, ktore pali sie zawsze, przestaje
     cokolwiek znaczyc - a to jest jedno z dwoch, ktore NIE sa schowane
     w Diagnostyce (D11).                                              */
  A.renderStatus(null);
  check(A.ostrzMilczy() === "", "brak statusu w ogole nie straszy przy pierwszym uruchomieniu");
  check(przy(0.5) === "", "swiezy kontakt - nic nie pokazujemy");
  check(przy(12)  === "", "12 godzin ciszy to normalny cykl snu");
  check(przy(A.MILCZY_PROG_H - 1) === "", "tuz pod progiem jeszcze cisza");
  A.renderStatus({ lastSeen: 0 });
  check(A.ostrzMilczy() === "", "lastSeen = 0 traktujemy jak brak danych, nie jak rok 1970");
  /* PUDELKO BEZ ZEGARA (D101). Od 1.48.3 firmware wysyla wtedy lastSeen = 0
     zamiast sekund od startu plytki - bo z tamtej liczby aplikacja robila
     "milczy od 20 tysiecy dni" stojac obok swiezego meldunku. Zero znaczy
     "nie wiadomo kiedy" i tak ma byc nazwane: "nigdy" byloby nieprawda,
     skoro meldunek wlasnie przyszedl, a to jest jedyny trop po ktorym
     poznac zablokowane NTP.                                            */
  A.renderStatus({ battery: 70, volt: 3.9, lastSeen: 0 });
  check(document.getElementById("lastSync").textContent === "pudełko nie zna godziny",
        "status bez zegara mowi wprost, ze pudelko nie zna godziny");
  check(document.getElementById("lastSyncRel").textContent === "",
        "i nie dokleja do tego wieku meldunku, ktorego nie da sie policzyc");

  /* I ostrzezenie, gdy jest o czym mowic. */
  const dzien = przy(A.MILCZY_PROG_H + 1);
  check(dzien !== "", "powyzej progu ostrzezenie sie pojawia");
  check(/milczy od/.test(dzien), "nazywa rzecz po imieniu");
  check(/nie trafi/.test(dzien),
        "i mowi, CO to znaczy: dawki nie sa w kalendarzu");
  check(/hotspot/.test(dzien), "podaje wyjscie, a nie tylko diagnoze");

  /* Scenariusz Kuby: 2,5 dnia bez sieci, trzy dawki czekaja w pudelku. */
  const wyjazd = przy(60, { queued: 3 });
  check(/2 dni/.test(wyjazd), `liczy doby w dol, nie zaokragla w gore (${wyjazd.match(/milczy od [^<]*/)})`);
  check(/3<\/b> zdarzenia/.test(wyjazd),
        "mowi, ile dawek czeka w pudelku - i odmienia to po polsku");

  /* Jedna liczba w calym komunikacie. Wczesniej naglowek liczyl doby
     w dol, a zdanie nizej bralo relTime(), ktore zaokragla - wychodzily
     dwie rozne liczby o tym samym w jednym akapicie.                  */
  const ileRazy = (wyjazd.match(/2 dni/g) || []).length;
  check(ileRazy === 2 && !/3 dni/.test(wyjazd),
        `ten sam okres opisany ta sama liczba (${ileRazy}x "2 dni", brak "3 dni")`);

  /* Dopelniacz: "od doby", nie "od 1 dzien". */
  check(/od doby/.test(dzien) && !/od 1 dzie/.test(dzien),
        `poprawna odmiana przy jednej dobie (${dzien.match(/milczy od [^<]*/)})`);

  /* Liczba mnoga po polsku: 1 zdarzenie, 2-4 zdarzenia, 5+ zdarzen. */
  for (const [n, forma] of [[1,"zdarzenie"], [3,"zdarzenia"], [5,"zdarzeń"], [12,"zdarzeń"]])
    check(new RegExp(`${n}<\\/b> ${forma}`).test(przy(30, { queued: n })),
          `${n} -> "${forma}"`);

  /* Ostrzezenie ma byc na wierzchu, nie w Diagnostyce (D11). */
  A.renderStatus({ lastSeen: godz(60) });
  A.renderOstrzezenia();
  check(/milczy od/.test(document.getElementById("setWarn").innerHTML),
        "trafia do bloku ostrzezen w Ustawieniach, a nie do Diagnostyki");
}

/* ── Zaleglosci, ktore nie schodza z pudelka (B20) ──
   Kuba wrocil z wyjazdu, pudelko zlapalo WiFi w domu, zameldowalo sie -
   i jedyne, co sie zmienilo, to napis "10 zdarzen czeka w pamieci
   pudelka". Dawki z czterech dni nie dojechaly ani wtedy, ani przy
   kolejnych polaczeniach, a aplikacja pisala o tym tym samym spokojnym
   zdaniem co o chwilowym braku zasiegu.

   Dowod, ze to awaria: pudelko wysyla status DOPIERO po probie
   oproznienia kolejki (flushQueue(); pushStatus();). Swiezy status
   z niezerowym `queued` jest wiec zapisem z chwili, w ktorej pudelko
   MIALO polaczenie i mimo to nic nie wyslalo.                         */
head("Aplikacja odroznia brak zasiegu od zatkanej kolejki");
{
  const godz = h => Math.floor(Date.now()/1000 - h*3600);
  const przy = (h, extra = {}) => {
    A.renderStatus({ lastSeen: godz(h), ...extra });
    return A.ostrzZatkana();
  };

  check(A.ZATKANA_SWIEZOSC_H > 4,
        `prog swiezosci (${A.ZATKANA_SWIEZOSC_H} h) wiekszy niz maksymalny ` +
        `backoff pudelka (4 h) - inaczej krzyczelibysmy na pudelko, ktore ` +
        `po prostu jeszcze nie sprobowalo`);
  check(A.ZATKANA_SWIEZOSC_H < A.MILCZY_PROG_H,
        "i mniejszy niz prog milczenia - te dwa ostrzezenia nie moga sie nakladac");

  A.renderStatus(null);
  check(A.ostrzZatkana() === "", "brak statusu nie straszy");
  check(przy(1) === "", "swiezy kontakt z pusta kolejka - cisza");
  check(przy(1, { queued: 0 }) === "", "queued = 0 to nie jest problem");
  check(przy(48, { queued: 10 }) === "",
        "stary kontakt zostawiamy ostrzMilczy() - jedno zdarzenie, jeden komunikat");
  A.renderStatus({ lastSeen: 0, queued: 10 });
  check(A.ostrzZatkana() === "", "lastSeen = 0 to brak danych, nie rok 1970");

  /* Scenariusz Kuby, co do liczby. */
  const zatkana = przy(5, { queued: 10 });
  check(zatkana !== "", "swiezy kontakt + niepusta kolejka = ostrzezenie");
  check(/10<\/b> zdarzeń/.test(zatkana), "podaje liczbe i odmienia ja po polsku");
  check(/nie jest brak zasięgu/.test(zatkana),
        "mowi WPROST, ze to nie jest brak sieci - inaczej powtarzalibysmy klamstwo");
  check(/ręcznie/.test(zatkana), "podaje wyjscie: wpisz dawki recznie");
  check(/firmware/.test(zatkana), "i druga polowe wyjscia: wgraj nowszy firmware");

  /* Oba ostrzezenia naraz byloby sprzeczne: "milczy od 2 dni" i
     "laczylo sie 5 godzin temu" nie moga byc prawda jednoczesnie.   */
  A.renderStatus({ lastSeen: godz(5), queued: 10 });
  check(A.ostrzMilczy() === "" && A.ostrzZatkana() !== "",
        "swiezy kontakt: mowi zatkana, milczy nie");
  A.renderStatus({ lastSeen: godz(60), queued: 10 });
  check(A.ostrzMilczy() !== "" && A.ostrzZatkana() === "",
        "dawny kontakt: mowi milczy, zatkana nie");

  /* Na wierzchu, nie w Diagnostyce - to samo kryterium co D11. */
  A.renderStatus({ lastSeen: godz(3), queued: 7 });
  A.renderOstrzezenia();
  check(/nie schodzą z pudełka/.test(document.getElementById("setWarn").innerHTML),
        "trafia do bloku ostrzezen w Ustawieniach");
}

/* ── Wolne miejsce w pamieci trwalej ──
   Cala pamiec pudelka to jedna partycja 20 kB na kolejke, dziennik
   wieczka, czarna skrzynke i token. Gdy sie zapelni, kazdy z tych
   mechanizmow zaczyna gubic wpisy po cichu. nvsFail mowi, ze to juz
   sie dzieje; nvsFree mowi, ze zaraz zacznie.                        */
head("Pudelko melduje, ile zostalo mu pamieci");
{
  check(A.NVS_MALO > 0 && A.NVS_MALO < 200, `prog "malo" jest sensowny (${A.NVS_MALO})`);
  check(A.nvsMalo({ nvsFree: 5 }) === true,  "5 wolnych wpisow to malo");
  check(A.nvsMalo({ nvsFree: 500 }) === false, "500 to duzo");
  /* Starszy firmware nie przysyla tego pola w ogole. Brak pomiaru NIE
     jest pomiarem rownym zeru - inaczej kazde stare pudelko krzyczaloby
     o pelnej pamieci, ktorej nikt nie zmierzyl.                        */
  check(A.nvsMalo({}) === false, "brak pola = brak pomiaru, nie alarm");
  check(A.nvsMalo({ nvsFree: -1 }) === false, "-1 znaczy 'nie dalo sie odczytac'");

  A.renderStatus({ battery: 80, nvsFree: 3 });
  const s = A.ostrzStraty();
  check(/prawie pełna/.test(s), "prawie pelna pamiec trafia do ostrzezen o utracie danych");
  check(/3 wolnych/.test(s), "z konkretna liczba, nie samym przymiotnikiem");
  A.renderStatus({ battery: 80, nvsFree: 600 });
  check(A.ostrzStraty() === "", "duzo miejsca - cisza");

  /* Diagnostyka pokazuje liczbe zawsze, gdy pudelko ja przysyla. */
  A.renderStatus({ battery: 80, lastSeen: Math.floor(Date.now()/1000), nvsFree: 512 });
  A.renderDiag();
  const info = document.getElementById("devInfo").innerHTML;
  /* Od przebudowy wygladu (D74) fakty o pudelku sa lista etykieta-wartosc,
     a nie akapitem z <br>. Liczba ma byc widoczna - to jest niezmiennik;
     jej oprawa juz nie.                                                */
  check(/Wolnej pamięci/.test(info) && />512</.test(info),
        "liczba wolnej pamieci widoczna w Diagnostyce");
  check(/class="fakt"/.test(info), "i podana jako wiersz etykieta-wartosc");
  A.renderStatus({ battery: 80, lastSeen: Math.floor(Date.now()/1000) });
  A.renderDiag();
  check(!/wolnej pamięci/.test(document.getElementById("devInfo").innerHTML),
        "starszy firmware bez tego pola nie dostaje pustego wiersza");
}

head("Kolejka zapisow w telefonie");
check(/async function zapiszPewnie\(/.test(html), "istnieje zapis z gwarancja");
check(!/await set\(ref\(db/.test(html) && !/await update\(ref\(db, `devices/.test(html),
      "zaden zapis uzytkownika nie omija kolejki");
check(/Promise\.race\(\[[\s\S]{0,200}setTimeout/.test(html),
      "zapis ma wlasny limit czasu - inaczej offline zawiesilby interfejs");
check(/oczekZapisz\(\[\.\.\.oczekWczytaj\(\), \{ id/.test(html),
      "wpis trafia do kolejki PRZED wyslaniem, nie po");
check(/oczekZapisz\(oczekWczytaj\(\)\.filter\(o => o\.id !== id\)\)/.test(html),
      "z kolejki znika dopiero po potwierdzeniu z bazy");
check(/bylPolaczony === false && teraz[\s\S]{0,200}oczekWyslij\(\)/.test(html),
      "powrot sieci wyzwala doslanie zaleglosci");
check(/oczekWyslij[\s\S]{0,900}break;/.test(html),
      "przy dalszym braku bazy przerywamy, zamiast probowac w kolko");
check(/devices\/\$\{DEVICE_ID\}\/config\/\$\{k\}/.test(html),
      "ustawienia zapisywane polami - ponowienie nie skasuje cudzej zmiany");
check(/localStorage\.setItem\("pillbox-test"/.test(html),
      "brak localStorage nie wywala aplikacji");
check(/oczekIle\(\)/.test(html) && /zapisów czeka/.test(html),
      "zaleglosci sa widoczne w diagnostyce, a nie tylko w konsoli");
check(/bylPolaczony === true && !teraz[\s\S]{0,200}goOnline\(db\)/.test(html),
      "po zerwaniu prosi o natychmiastowy powrot");
check(/devices\/\$\{DEVICE_ID\}\/status`\)\);[\s\S]{0,120}renderStatus/.test(html),
      "lekki dozor samego stanu pudelka");
check(/\}, 30 \* 1000\);/.test(html), "co pol minuty, gdy aplikacja jest widoczna");
check(/@keyframes tetno/.test(css), "zywe polaczenie widac po pulsowaniu");

head("Widac, ze aplikacja pracuje");
/* Sedno: klikniecie, po ktorym nic sie nie dzieje, jest odbierane jako
   awaria - nawet jesli w srodku wszystko idzie dobrze.                 */
check(html.includes('id="topbar"'), "pasek postepu istnieje");
check(html.includes('id="toasts"'), "miejsce na komunikaty istnieje");
check(html.includes('id="refreshIco"'), "ikona odswiezania da sie animowac");
check(/ico\.classList\.toggle\("spin"/.test(html), "ikona kreci sie podczas pracy");
check(/pasek\.classList\.toggle\("on"/.test(html), "pasek postepu wlacza sie podczas pracy");
check(/if \(recznie && zajete > 0\) return;/.test(html),
      "dwuklik nie uruchamia dwoch odswiezen naraz");

{
  const box = document.getElementById("toasts");
  A.toast("Wszystko aktualne", "ok");
  check(box.innerHTML.includes("Wszystko aktualne"), "komunikat sie pokazuje");
  check(box.innerHTML.includes("toast ok"), "z wlasciwym rodzajem");
  A.toast("Cos poszlo nie tak", "err");
  check(box.innerHTML.includes("Cos poszlo nie tak"), "nowy zastepuje poprzedni");
  check(!box.innerHTML.includes("Wszystko aktualne"), "i stary znika");
  check((box.innerHTML.match(/class="toast/g) || []).length === 1,
        "zawsze tylko jeden komunikat naraz");
  A.toast('<img src=x onerror="zle()">', "info");
  check(!box.innerHTML.includes("<img src=x"), "tresc komunikatu tez jest odkazana");
}

check(html.includes("Nowe zdarzenia z pudełka"), "mowi konkretnie, co przyszlo");
check(html.includes("Dane aktualne"),
      "i gdy nic sie nie zmienilo - o DANYCH, nie o wersji aplikacji");
check(html.includes("Odświeżono częściowo"), "oraz gdy czesc odczytow padla");

head("Gest pociagniecia w dol");
check(/addEventListener\("touchstart"/.test(html), "reaguje na dotkniecie");
check(/addEventListener\("touchmove"/.test(html),  "i na przeciagniecie");
check(/addEventListener\("touchend"/.test(html),   "i na puszczenie");
check(/window\.scrollY <= 0/.test(html), "tylko przy samej gorze strony");
check(html.includes("Puść, aby odświeżyć"), "podpowiada, kiedy pusci");
check(/passive: true/.test(html), "nasluchy nie blokuja przewijania");

head("Seria dni bez pominiecia");
D({ doses:{ [shift(-1)]:{0:{status:"taken",dose:1}},
            [shift(-2)]:{0:{status:"taken",dose:1}},
            [shift(-3)]:{0:{status:"taken",dose:1}},
            [shift(-4)]:{0:{status:"missed",dose:0}} } });
check(A.seriaDni() === 3, "trzy dni z rzedu (" + A.seriaDni() + ")");

D({ doses:{ [shift(-1)]:{0:{status:"missed",dose:0}} } });
check(A.seriaDni() === 0, "pominiecie wczoraj zeruje serie");

/* Dzis celowo nie liczy sie do serii - dzien jeszcze trwa. */
D({ doses:{ [today]:{0:{status:"taken",dose:1}},
            [shift(-1)]:{0:{status:"taken",dose:1}} } });
check(A.seriaDni() === 1, "dzisiejsza dawka nie zawyza serii (" + A.seriaDni() + ")");

D({ cfg:{ trackingSince: shift(-2) },
    doses:{ [shift(-1)]:{0:{status:"taken",dose:1}},
            [shift(-2)]:{0:{status:"taken",dose:1}} } });
check(A.seriaDni() === 2, "seria zatrzymuje sie na dacie uruchomienia pudelka");

head("Odliczanie do nastepnej dawki");
D({ cfg:{ schedule:["20:00"] } });
const nast = A.doNastepnej();
check(nast !== null, "jest nastepna dawka");
check(nast.h === "20:00", "o wlasciwej godzinie");
check(nast.za > 0 && nast.za <= 1440, `za ${nast.za} min - w granicach doby`);

D({ cfg:{ schedule:[] } });
check(A.doNastepnej() === null, "pusty harmonogram nie wywala odliczania");
D({ cfg:{ schedule:["zle","20:00"] } });
check(A.doNastepnej()?.h === "20:00", "smieciowa godzina jest pomijana");

check(A.opisCzasu(0) === "za chwilę", "zero minut opisane po ludzku");
check(A.opisCzasu(45) === "za 45 min", "minuty");
check(A.opisCzasu(60) === "za 1 h", "rowna godzina bez zerowych minut");
check(A.opisCzasu(135) === "za 2 h 15 min", "godziny i minuty");
check(html.includes("setInterval(() => { if (!document.hidden) renderToday(); }"),
      "odliczanie faktycznie odlicza, a nie stoi");

head("Pierscien skutecznosci");
check(html.includes('id="adhArc"'), "pierscien istnieje");
check(html.includes('id="adhSub"'), "z podpisem ile z ilu dni");
check(/strokeDashoffset/.test(html), "wypelnienie liczone z procentu");
check(/proc >= 90 \? "var\(--ok\)"/.test(html), "kolor zalezy od wyniku");
check(/st !== "future" && st !== "nodata"/.test(html),
      "dni sprzed uruchomienia nie zanizaja skutecznosci miesiaca");

/* ═══════════ ZMIENNA DAWKA ═══════════
   Warfaryne lekarz rozpisuje nierowno, a przed zabiegiem odstawia sie ja
   calkiem. Najgrozniejszy blad w tej okolicy to CICHE ZERO: dzien, ktory
   przez uszkodzone albo niepelne dane wyglada na "bez leku", choc lek tego
   dnia nalezalo wziac. Drugi w kolejnosci - dzien wolny liczony jako
   pominiety, bo zaniza skutecznosc w raporcie dla lekarza.              */
head("Zmienna dawka - schemat tygodniowy");

const dow = k => new Date(k + "T12:00:00").getDay();
/* Indeks 0 = niedziela, jak Date.getDay() i tm_wday w firmware. */
const TYDZ = [0, 1, 1, 0.5, 1, 1, 1.5];   // nd, pn, wt, sr, cz, pt, sb

D();
check(A.dawkaNaDzien(today) === 1, "bez schematu obowiazuje dawka standardowa");
check(A.tydzienDawek() === null, "i tydzien nie jest rozpisany");

D({ cfg:{ doseWeek: TYDZ } });
check(A.dawkaNaDzien(today) === TYDZ[dow(today)], "dawka brana z dnia tygodnia");
check(A.dawkaNaDzien(shift(-3)) === TYDZ[dow(shift(-3))], "takze dla dnia w przeszlosci");

/* Firebase oddaje tablice jako obiekt, gdy klucze nie sa kompletne od zera -
   obie postacie musza dzialac tak samo. */
D({ cfg:{ doseWeek: {0:0, 1:1, 2:1, 3:0.5, 4:1, 5:1, 6:1.5} } });
check(A.dawkaNaDzien(today) === TYDZ[dow(today)], "schemat zapisany jako obiekt czyta sie tak samo");

/* NAJWAZNIEJSZY TEST W TEJ SEKCJI. Schemat, w ktorym brakuje dnia, nie moze
   dac zera dla brakujacego dnia - to bylaby pominieta dawka leku
   przeciwzakrzepowego bez jednego slowa ostrzezenia.                    */
D({ cfg:{ doseWeek: [1,1,1,1,1,1], defaultDose: 2 } });
check(A.tydzienDawek() === null, "niekompletny schemat odrzucony w calosci");
check(A.dawkaNaDzien(today) === 2, "brakujacy dzien NIE daje zera, tylko dawke standardowa");
D({ cfg:{ doseWeek: [1,1,"pol",1,1,1,1], defaultDose: 2 } });
check(A.dawkaNaDzien(today) === 2, "smiec w schemacie tez cofa do dawki standardowej");
D({ cfg:{ doseWeek: [1,1,1,1,1,1,99], defaultDose: 2 } });
check(A.dawkaNaDzien(today) === 2, "wartosc poza zakresem regul bazy odrzuca caly schemat");

head("Zmienna dawka - wyjatki na konkretny dzien");
const jutro = shift(1);
D({ cfg:{ doseWeek: TYDZ, doseDays: { [jutro]: 0 } } });
check(A.dawkaNaDzien(jutro) === 0, "wyjatek na date bije schemat tygodniowy");
check(A.wyjatekNaDzien(jutro) === true, "i wiadomo, ze to wyjatek, a nie schemat");
check(A.wyjatekNaDzien(today) === false, "dzien bez wyjatku tego nie udaje");
check(A.dzienBezLeku(jutro) === true, "odstawienie przed zabiegiem to dzien bez leku");

D({ cfg:{ doseDays: { [jutro]: -1 } } });
check(A.dawkaNaDzien(jutro) === 1, "wyjatek z wartoscia spoza regul bazy jest ignorowany");

head("Dzien bez leku nie jest dniem pominietym");
/* Niedziela ma w TYDZ zero. Szukamy jej wstecz, zeby test nie zalezal od
   tego, ktory dzien tygodnia akurat jest dzis. */
let niedziela = null;
for (let i = 1; i <= 7 && !niedziela; i++) if (dow(shift(-i)) === 0) niedziela = shift(-i);

D({ cfg:{ doseWeek: TYDZ } });
check(A.dayStatus(niedziela) === "off", "dzien rozpisany bez leku ma wlasny status, nie 'missed'");
check(A.dayStatus(shift(-1)) !== "off" || dow(shift(-1)) === 0,
      "dzien z lekiem nie robi sie nagle wolny");

D({ cfg:{ doseWeek: TYDZ }, doses:{ [niedziela]: { 0:{ status:"taken", dose:1, source:"manual" } } } });
check(A.dayStatus(niedziela) === "taken",
      "ale gdy tabletka jednak poszla, wazniejsze jest to, co sie STALO");

/* Skutecznosc miesiaca ma wlasna petle liczaca w renderCalendar(), niezalezna
   od analyze() - wiec sprawdzamy ja osobno. Bierzemy miesiac w calosci
   wypelniony wzietymi dawkami POZA niedzielami: skutecznosc ma wyjsc 100%,
   a nie "6 z 7", bo niedziel w ogole nie bylo czego brac.               */
const mies = { rok: 2026, m: 5 };                       // czerwiec 2026
const dniMies = new Date(mies.rok, mies.m + 1, 0).getDate();
const dosesMies = {};
let dniZLekiem = 0;
for (let d = 1; d <= dniMies; d++){
  const k = `${mies.rok}-${String(mies.m+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
  if (dow(k) === 0) continue;
  dosesMies[k] = { 0:{ status:"taken", dose:1 } };
  dniZLekiem++;
}
D({ cfg:{ doseWeek: [0,1,1,1,1,1,1] }, doses: dosesMies });
A.__setView(mies.rok, mies.m);
A.renderCalendar();
check(document.getElementById("adherence").textContent === "100%",
      "niedziele bez leku nie zanizaja skutecznosci miesiaca");
check(document.getElementById("adhSub").textContent.includes(`z ${dniZLekiem} dni`),
      "i nie wchodza do mianownika");
check(document.getElementById("calGrid").innerHTML.includes("day off"),
      "kalendarz rysuje dzien bez leku wlasna klasa");

head("Dzien bez leku poza statystyka");
/* analyze() liczy dni tygodnia w porzadku pn..nd, wiec niedziela to indeks 6. */
const dosesPelne = {};
for (let i = 1; i <= 14; i++){
  const k = shift(-i);
  if (dow(k) !== 0) dosesPelne[k] = { 0:{ status:"taken", dose:1, source:"device", ts:1, openTs:1 } };
}
D({ cfg:{ doseWeek: [0,1,1,1,1,1,1] }, doses: dosesPelne });
const anOff = A.analyze(15);
check(anOff.byDow[6].total === 0, "niedziela bez leku nie wchodzi do statystyki dnia tygodnia");
check(anOff.missed === 0, "i nie jest liczona jako pominieta");

const rowsOff = A.collectRows(14).filter(r => dow(r.key) === 0);
check(rowsOff.length > 0, "w 14 dniach raportu jest przynajmniej jedna niedziela");
check(rowsOff.every(r => r.status === "off"), "raport oznacza ja jako dzien bez leku");
check(rowsOff.every(r => r.dose === ""), "i nie wpisuje jej zera tabletek");

/* Seria dni: dzien wolny jej nie przerywa i nie wydluza. */
let oczekiwanaSeria = 0;
const dosesSeria = {};
for (let i = 1; i <= 10; i++){
  const k = shift(-i);
  if (dow(k) !== 0){ dosesSeria[k] = { 0:{ status:"taken", dose:1 } }; oczekiwanaSeria++; }
}
D({ cfg:{ doseWeek: [0,1,1,1,1,1,1] }, doses: dosesSeria });
check(A.seriaDni() === oczekiwanaSeria, "dzien bez leku nie przerywa serii ani jej nie wydluza");

head("Zapas tabletek przy nierownym rozpisaniu");
D({ cfg:{ doseWeek: [1,1,1,1,1,1,1] } });
check(A.dniZapasu(10, true).dni === 10, "przy rownej dawce 10 tabletek to 10 dni");
check(A.dniZapasu(10, true).dlugo === false, "i nie jest to 'bardzo dlugo'");

D({ cfg:{ doseWeek: [0,1,1,1,1,1,1] } });
check(A.dniZapasu(7, true).dni >= 8, "dzien wolny w tygodniu wydluza zapas");

D({ cfg:{ doseWeek: [0,0,0,0,0,0,0], defaultDose:1 } });
check(A.dniZapasu(10, true).dlugo === true,
      "same dni bez leku - zapas nie konczy sie nigdy i nie zapetlamy sie w liczeniu");

D({ cfg:{ doseWeek: [2,2,2,2,2,2,2] } });
check(A.dniZapasu(7, true).dni === 3, "przy dwoch tabletkach dziennie 7 sztuk to 3 pelne dni");

head("Opis dawkowania");
D({ cfg:{ doseWeek: [1,1,1,1,1,1,1], defaultDose:1 } });
check(A.opisDawkowania().includes("tabl. dziennie"), "rowny schemat opisany jak jedna dawka");
D({ cfg:{ doseWeek: TYDZ } });
const op = A.opisDawkowania();
check(op.startsWith("wg schematu:"), "nierowny schemat wypisany po dniach");
check(op.split("·").length === 7, "siedem pozycji, po jednej na dzien");
check(op.trim().endsWith(A.nf(TYDZ[0])), "kolejnosc od poniedzialku - niedziela na koncu");

/* ═══════════ SIEC WiFi DLA PUDELKA ═══════════
   Jedyne miejsce w aplikacji, gdzie uzytkownik wpisuje cudze haslo. Testy
   pilnuja trzech rzeczy: ze haslo nie trafia na ekran, ze "czeka" nie miesza
   sie z "doszlo", i ze zapis ma ksztalt, ktory przyjma reguly bazy.     */
head("Siec WiFi dla pudelka");
const netHtml = () => document.getElementById("netStan").innerHTML;

D();
A.renderStatus({ battery:80, nets:"dom|hotspot Kuby", ssid:"dom" });
check(netHtml().includes("dom") && netHtml().includes("hotspot Kuby"),
      "znane sieci wypisane ze statusu pudelka");
check(netHtml().includes("połączone teraz"), "widac, przez ktora jest polaczone");
check(netHtml().includes("Przełącz"), "przy pozostalych sieciach jest przycisk przelaczenia");
/* Siec, przez ktora WLASNIE gadamy, nie dostaje "Przelacz" - nie ma na co. */
check((netHtml().match(/Przełącz/g) || []).length === 1,
      "ale nie przy tej, przez ktora pudelko juz jest polaczone");
check(netHtml().includes("siecUsun("), "i przycisk usuwania");
/* Nazwa sieci NIE MOZE trafiac do onclick - hotspot iPhone bywa nazwany
   "Kuba's iPhone", a esc() nie escapuje apostrofu. Do handlera idzie indeks. */
check(/siecUsun\(\d+\)/.test(netHtml()) && !/siecUsun\('/.test(netHtml()),
      "do handlera idzie INDEKS, nie nazwa sieci");
check(!netHtml().includes("Czeka na pudełko"), "nic nie czeka, wiec nie strasz");

D({ cfg:{ wifiNowa:{ ssid:"hotel-wifi", pass:"tajnehaslo123" } } });
A.renderStatus({ battery:80, nets:"dom", ssid:"dom" });
check(netHtml().includes("Czeka na pudełko"), "niedostarczona siec jest widoczna jako czekajaca");
check(netHtml().includes("hotel-wifi"), "razem z nazwa");
check(!netHtml().includes("tajnehaslo123"), "HASLO NIE POJAWIA SIE NA EKRANIE");

D();
A.renderStatus(null);
check(netHtml().includes("nie zgłosiło"), "pudelko, ktore nigdy sie nie odezwalo, mowi to wprost");

/* "Nie doszla" ma dwa znaczenia i tylko jedno kaze czekac. Bez tego
   rozroznienia ekran mowil "czeka" takze wtedy, gdy nic juz nie przyjdzie -
   i wlasnie na to Kuba patrzyl przez kwadrans.                          */
D({ cfg:{ wifiNowa:{ ssid:"iPhone", ts:1000 } } });
A.renderStatus({ battery:80, nets:"Orange", ssid:"Orange", lastSeen:5000,
                 netMsg:"zapis do pamieci NIEUDANY" });
check(netHtml().includes("nie przyjęło"),
      "pudelko polaczone PO wysylce, a siec nadal czeka = to nie jest czekanie");
check(netHtml().includes("zapis do pamieci NIEUDANY"), "powod prosto z pudelka");
check(!netHtml().includes("Czeka na pudełko"), "i nie usypia slowem 'czeka'");

D({ cfg:{ wifiNowa:{ ssid:"iPhone", ts:5000 } } });
A.renderStatus({ battery:80, nets:"Orange", ssid:"Orange", lastSeen:1000 });
check(netHtml().includes("Czeka na pudełko"),
      "ale gdy pudelko od wysylki milczy, czekanie jest prawda");

D({ cfg:{ wifiNowa:{ ssid:"iPhone" } } });
A.renderStatus({ battery:80, lastSeen:9999 });
check(netHtml().includes("Czeka na pudełko"),
      "wpis bez znacznika czasu (stara wersja) nie strasza falszywym bledem");

head("Zarzadzanie lista sieci z aplikacji");
/* Jedyna siec nie moze dostac przycisku kasowania: pudelko i tak by go nie
   wykonalo (i slusznie - to jedyna droga do niego), wiec przycisk tylko
   obiecywalby cos, co sie nie stanie.                                    */
D();
A.renderStatus({ battery:80, nets:"dom", ssid:"dom" });
check(!netHtml().includes("siecUsun("), "przy jedynej sieci nie ma czym jej usunac");
check(netHtml().includes("Jedynej sieci nie da się usunąć"), "i jest napisane dlaczego");

/* Polecenie idzie ta sama droga co nowa siec i tak samo widac, ze czeka. */
A.__resetDb();
D();
A.renderStatus({ battery:80, nets:"dom|hotspot Kuby", ssid:"dom" });
/* askConfirm() czeka na dotkniecie - w tescie potwierdzamy je recznie. */
const pUsun = window.siecUsun(1);
window.cfResolve(true);
await pUsun;
const cmd = A.__db.data?.devices?.pillbox01?.config?.wifiCmd;
check(cmd?.akcja === "usun" && cmd?.ssid === "hotspot Kuby",
      "usuniecie zapisane jako polecenie dla pudelka");
check(typeof cmd?.ts === "number", "ze znacznikiem czasu");
check(netHtml().includes("Czeka na pudełko"), "i widac, ze czeka na wykonanie");

A.__resetDb();
D();
A.renderStatus({ battery:80, nets:"dom|hotspot Kuby", ssid:"dom" });
const pPrzel = window.siecPrzelacz(1);
window.cfResolve(true);
await pPrzel;
const cmd2 = A.__db.data?.devices?.pillbox01?.config?.wifiCmd;
check(cmd2?.akcja === "priorytet" && cmd2?.ssid === "hotspot Kuby",
      "przelaczenie tez jest poleceniem, a nie natychmiastowa zmiana");

/* Indeks spoza listy nie moze wyslac polecenia z pusta nazwa - reguly bazy
   by je odrzucily, a uzytkownik zobaczylby blad bez zwiazku z tym, co zrobil. */
A.__resetDb();
D();
A.renderStatus({ battery:80, nets:"dom", ssid:"dom" });
await window.siecUsun(7);          // wychodzi przed pytaniem, wiec bez cfResolve
check(!A.__db.data?.devices?.pillbox01?.config?.wifiCmd,
      "klikniecie w nieistniejacy wiersz nie tworzy zapisu");

/* Zapis musi trafic dokladnie tam, skad czyta go firmware, i przejsc przez
   reguly bazy - atrapa sprawdza je prawdziwym database.rules.json.      */
A.__resetDb();
D();
document.getElementById("netSsid").value = "hotspot Kuby";
document.getElementById("netPass").value = "tajnehaslo";
await window.wyslijSiec();
const zapis = A.__db.data?.devices?.pillbox01?.config?.wifiNowa;
check(zapis?.ssid === "hotspot Kuby", "siec zapisana pod devices/<id>/config/wifiNowa");
check(zapis?.pass === "tajnehaslo", "razem z haslem - pudelko skasuje je po odebraniu");
check(document.getElementById("netPass").value === "",
      "pole hasla czysci sie po wyslaniu");

A.__resetDb();
D();
document.getElementById("netSsid").value = "otwarta-siec";
document.getElementById("netPass").value = "";
await window.wyslijSiec();
const zapis2 = A.__db.data?.devices?.pillbox01?.config?.wifiNowa;
check(zapis2 && !("pass" in zapis2),
      "siec bez hasla nie wysyla pustego pola (reguly wymagaja napisu)");

/* ═══════════ SIECI WIDZIANE PRZEZ PUDELKO ═══════════
   Aplikacja nie ma jak sama zeskanowac WiFi - Safari nie daje zadnej stronie
   takiego API. Skanuje wiec pudelko, i tak jest lepiej: to ono ma sie
   polaczyc, a stoi w innym miejscu niz telefon. Stad sila sygnalu przy
   kazdej sieci - przy -82 dBm to nie ciekawostka, tylko glowna informacja. */
head("Sieci widziane przez pudelko");
const skanHtml = () => document.getElementById("netSkan").innerHTML;

A.__resetDb();
D();
A.renderStatus({ battery:80, nets:"dom", ssid:"dom" });
check(skanHtml().includes("Pokaż sieci"), "przycisk szukania jest zawsze pod reka");

await window.szukajSieci();
const zlecSkan = A.__db.data?.devices?.pillbox01?.config?.wifiScan;
check(typeof zlecSkan?.ts === "number" && zlecSkan.ts > 0,
      "zlecSkanenie skanu ma znacznik czasu (bez niego nie odroznisz 'czeka' od 'nie przyszlo')");
check(skanHtml().includes("Szukam"), "ekran mowi, ze szuka");

/* Ten sam podzial co przy aktualizacji i nowej sieci: "jeszcze sie nie
   laczylo" to co innego niz "laczylo sie i nie przyslalo".              */
A.renderStatus({ battery:80, nets:"dom", ssid:"dom", lastSeen: zlecSkan.ts + 600 });
check(skanHtml().includes("listy nie przysłało"),
      "pudelko, ktore laczylo sie po zlecSkaneniu i nic nie przyslalo, jest rozliczane");

/* Lista z pudelka: najmocniejsze na gorze, bo po to sie na nia patrzy. */
A.__setSkan({ ts: Math.floor(Date.now()/1000),
              nets: [ { s:"slaba-siec", r:-88 }, { s:"dom", r:-55 },
                      { s:"sasiad", r:-70 } ] });
const h = skanHtml();
check(h.indexOf("dom") < h.indexOf("sasiad") && h.indexOf("sasiad") < h.indexOf("slaba-siec"),
      "sieci ustawione od najmocniejszej");
check(h.includes("-55 dBm") && h.includes("mocny"),
      "przy kazdej sieci sila sygnalu, slowem i liczba");
check(h.includes("słaby"), "...i uczciwie nazwana, gdy jest slaba");
/* Ta sama pulapka co przy liscie znanych sieci: "Kuba's iPhone" wyszedlby
   z atrybutu onclick i stal sie kodem. Do handlera idzie INDEKS.        */
check(/wybierzSiec\(\d+\)/.test(h) && !/wybierzSiec\('/.test(h),
      "do handlera idzie INDEKS, nie nazwa sieci");

window.wybierzSiec(0);
check(document.getElementById("netSsid").value === "dom",
      "wybor z listy wypelnia pole nazwy");

/* Klikniecie w nieistniejacy wiersz nie moze niczego nadpisac. */
document.getElementById("netSsid").value = "recznie-wpisana";
window.wybierzSiec(99);
check(document.getElementById("netSsid").value === "recznie-wpisana",
      "klikniecie w nieistniejacy wiersz nie czysci tego, co wpisales");

/* Sieci ukryte (pusta nazwa) firmware odsiewa, ale gdyby jakas przeszla -
   pusty wiersz z przyciskiem "Wybierz" bylby tylko myleniem.            */
A.__setSkan({ ts: Math.floor(Date.now()/1000), nets: [ { s:"", r:-60 } ] });
check(!skanHtml().includes("Wybierz"), "siec bez nazwy nie dostaje wiersza do wyboru");

A.__resetDb();
D();
document.getElementById("netSsid").value = "   ";
await window.wyslijSiec();
check(!A.__db.data?.devices?.pillbox01?.config?.wifiNowa,
      "sama spacja zamiast nazwy nie tworzy zapisu");

/* ═══════════ STAN OTWARCIA A SWIEZOSC STATUSU ═══════════
   Kuba zglosil: "caly czas jest ze otwarte jest pudelko i podlaczone do
   ladowania, tak jakby lapal to co bylo przy wgraniu firmware". Baner mowil
   o stanie sprzed godzin tak samo, jak o stanie sprzed minuty.          */
head("Otwarte wieczko: teraz czy kiedys");
const openTxt = () => document.getElementById("openWarnWhen").innerHTML;
const terazS = Math.floor(Date.now()/1000);

D();
A.renderStatus({ battery:80, boxOpen:true, openSince: terazS - 1800, lastSeen: terazS - 60 });
check(openTxt().includes("Otwarte od"), "swiezy status mowi wprost, od kiedy otwarte");
check(!openTxt().includes("milczy"), "i nie strasza cisza, ktorej nie ma");

A.renderStatus({ battery:80, boxOpen:true, openSince: terazS - 1800,
                 lastSeen: terazS - 6*3600 });
check(openTxt().includes("milczy"),
      "stan sprzed godzin jest opisany jako STARY, a nie jako fakt biezacy");
check(openTxt().includes("Ostatnia wiadomość"), "z podaniem, kiedy pudelko to widzialo");
check(!openTxt().includes("Otwarte od"), "i nie udaje, ze wie, co jest teraz");

/* Licznik "otwarte od X" nie moze rosnac, gdy nikt tego nie mierzy. */
A.renderStatus({ battery:80, boxOpen:true, openSince: terazS - 7200,
                 lastSeen: terazS - 3600 });
check(openTxt().includes("1 h"),
      `liczone do chwili, gdy pudelko to widzialo, a nie do "teraz" (${openTxt().trim()})`);

/* ═══════════ ZAPISY PO ROZBICIU USTAWIEN NA EKRANY ═══════════

   Pytanie Kuby po przebudowie brzmialo wprost: "czy sprawdziles, czy
   przeniesienie tego nie spowoduje, ze rzeczy beda sie zapisywac w zlym
   miejscu?". Samo sprawdzenie, ze pola ISTNIEJA, na to nie odpowiada -
   formularz moze byc kompletny i pisac nie tam, gdzie czyta go pudelko.
   Dlatego tu wypelniamy pola tak, jak robi to palec, wolamy prawdziwe
   funkcje zapisu i patrzymy, CO NAPRAWDE wyladowalo w bazie. Atrapa
   sprawdza przy tym kazdy zapis prawdziwym database.rules.json.        */
head("Zapisy z podekranow trafiaja tam, gdzie czyta je pudelko");
{
  const cfgWBazie = () => A.__db.data?.devices?.pillbox01?.config || {};

  /* --- ekran "Lek i dawkowanie" --- */
  A.__resetDb();
  D();
  A.renderSettings();                       // wypelnia pola z cfg, jak przy wejsciu
  document.getElementById("drugName").value = "Warfin";
  document.getElementById("drugStrength").value = "3";
  document.getElementById("defDose").value = "1.5";
  document.getElementById("dw3").value = "0";       // sroda bez leku
  await window.saveConfig();

  const c = cfgWBazie();
  check(c.drugName === "Warfin", "nazwa leku trafia do devices/<id>/config");
  check(c.drugStrength === 3, "moc tabletki tez");
  check(c.defaultDose === 1.5, `dawka standardowa (${c.defaultDose})`);
  check(Array.isArray(c.doseWeek) && c.doseWeek.length === 7,
        "rozpisanie tygodniowe idzie jako komplet siedmiu dni");
  check(c.doseWeek?.[3] === 0, "a zero ze srody nie gubi sie po drodze");
  check(Array.isArray(c.schedule) && c.schedule.length >= 1,
        "harmonogram przypomnien zapisany razem z reszta");

  /* --- ekran "INR" --- */
  A.__resetDb();
  D();
  A.renderSettings();
  document.getElementById("inrMin").value = "2.5";
  document.getElementById("inrMax").value = "3.5";
  await window.saveInrRange();
  check(cfgWBazie().inrMin === 2.5 && cfgWBazie().inrMax === 3.5,
        "zakres terapeutyczny zapisany z ekranu INR");

  A.__resetDb();
  D();
  A.renderSettings();
  document.getElementById("inrEvery").value = "28";
  await window.saveInrEvery();
  check(cfgWBazie().inrEveryDays === 28, "odstep pomiarow tez");

  /* --- ekran "Sieć WiFi" --- */
  A.__resetDb();
  D();
  document.getElementById("netSsid").value = "hotspot Kuby";
  document.getElementById("netPass").value = "tajnehaslo";
  await window.wyslijSiec();
  check(cfgWBazie().wifiNowa?.ssid === "hotspot Kuby",
        "siec z ekranu WiFi idzie do config/wifiNowa");

  /* --- ekran "Urządzenie": stan opakowania --- */
  A.__resetDb();
  D();
  await window.addPills(30);
  check(cfgWBazie().pillsBase === 30, "stan opakowania zapisany po staremu");

  /* Zaden z tych zapisow nie moze isc poza `devices/<id>/config` - to jedyne
     miejsce, z ktorego pudelko czyta ustawienia.                         */
  const sciezki = Object.keys(A.__db.zapisy || {});
  check(sciezki.every(k => !k.startsWith("users/") || k.includes("/doses/")
                        || k.includes("/inr/")),
        "nic nie wyladowalo w przypadkowej galezi bazy");
}

head("Komunikaty zamiast blokujacych okienek");
check(!/alert\(n \?/.test(html), "potwierdzenie uzupelnienia nie blokuje ekranu");
check(html.includes('toast("Zapisano · pudełko pobierze przy najbliższym połączeniu"'),
      "zapis ustawien tez");
check(/alert\("Nie udało się zapisać do bazy/.test(html),
      "ale prawdziwy blad nadal zatrzymuje");

/* ═══════ AKTUALIZACJA PUDELKA — EKRAN I ZAPIS (D59) ═══════
   Ekran ma odpowiadac na jedno pytanie: „nacisnalem, i co dalej". Pudelko
   spi, wiec miedzy nacisnieciem a skutkiem mija czesto pol dnia — bez
   zdania o tym przycisk wyglada na zepsuty.                            */
head("Aktualizacja pudelka: co pokazuje ekran");

const OPIS = { wersja: "1.39.0", md5: "a".repeat(32), rozmiar: 1200000 };
const otaHtml = () => document.getElementById("otaBox").innerHTML;

A.__setOpisFirmware(OPIS);
A.__setState({ cfg: {} });
A.renderStatus({ fw: "1.38.0", otaHaslo: true });
check(otaHtml().includes("Pobierz aktualizację pudełka"),
      "nowsza wersja na serwerze -> jest przycisk pobierania");

/* Firmware do 1.37.0 nie zna polecenia otaCmd i nie ma drugiej partycji.
   Zlecenie takiemu pudelku wisialoby w bazie w nieskonczonosc, a ekran
   pokazalby "laczylo sie i nie zrobilo" BEZ POWODU - bo stara wersja nie
   umie go podac. Wygladaloby to jak awaria, a jest tylko "za wczesnie". */
A.renderStatus({ fw: "1.37.0" });          // brak otaHaslo = nie slyszalo o OTA
check(!otaHtml().includes("Pobierz aktualizację"),
      "stary firmware bez OTA -> przycisku NIE ma");
check(otaHtml().includes("kablem"),
      "...i ekran mowi, ze potrzebne jest jedno wgranie kablem");
check(otaHtml().includes("WGRYWANIE.md"), "...ze wskazaniem instrukcji");

/* Bez hasla w pamieci pudelka aktualizacja odcielaby je od bazy. Ekran ma
   to powiedziec ZAMIAST przycisku, a nie obok niego.                   */
A.renderStatus({ fw: "1.38.0", otaHaslo: false });
check(!otaHtml().includes("Pobierz aktualizację"),
      "bez hasla w pudelku NIE ma przycisku aktualizacji");
check(otaHtml().includes("hasła do bazy"), "...i jest napisane dlaczego");

/* Suma bije numer wersji. Numer pisze czlowiek w config.h i da sie go
   zapomniec podbic — wtedy porownanie numerow klamie.                  */
A.renderStatus({ fw: "1.39.0", otaHaslo: true, otaMd5: "b".repeat(32) });
check(otaHtml().includes("Pobierz aktualizację pudełka"),
      "ten sam numer, ale inna suma -> nadal jest co wgrywac");
A.renderStatus({ fw: "1.39.0", otaHaslo: true, otaMd5: "a".repeat(32) });
check(!otaHtml().includes("Pobierz aktualizację") && otaHtml().includes("najnowszą"),
      "zgodna suma -> nie proponujemy tego samego drugi raz");

head("Aktualizacja pudelka: sprawdzanie na zadanie");

/* Przycisk sprawdzania jest ZAWSZE - takze wtedy, gdy nic nowego nie ma.
   Bez niego jedyna odpowiedzia na "czy jest cos nowego" bylo czekanie, az
   aplikacja sama zapyta, i nie dalo sie odroznic "sprawdzilem, nie ma" od
   "jeszcze nie patrzylem".                                              */
A.__setOpisFirmware(OPIS);
A.__setState({ cfg: {} });
A.renderStatus({ fw: "1.39.0", otaHaslo: true, otaMd5: OPIS.md5 });
check(otaHtml().includes("Sprawdź, czy jest nowa wersja"),
      "przycisk sprawdzania jest, gdy pudelko ma najnowsza wersje");
check(!otaHtml().includes("Pobierz aktualizację"),
      "...ale przycisku pobierania wtedy NIE ma - nie ma czego pobierac");

A.renderStatus({ fw: "1.38.1", otaHaslo: true });
check(otaHtml().includes("Jest nowa wersja") && otaHtml().includes("Pobierz aktualizację"),
      "gdy jest nowsza wersja: komunikat i przycisk pobierania");
check(otaHtml().includes("Sprawdź, czy jest nowa wersja"),
      "...a przycisk sprawdzania nie znika");

/* Stary firmware bez OTA tez musi miec czym sprawdzic - inaczej ekran
   wyglada na martwy.                                                    */
A.renderStatus({ fw: "1.37.0" });
check(otaHtml().includes("Sprawdź, czy jest nowa wersja"),
      "przycisk sprawdzania jest nawet na firmware bez OTA");

/* Warunki wypisane wprost. "Przy najblizszej okazji" nie odpowiada na
   pytanie "to mam teraz cos zrobic, czy czekac" - a to jedyne pytanie,
   ktore uzytkownik ma na tym ekranie po nacisnieciu przycisku.         */
A.renderStatus({ fw: "1.38.1", otaHaslo: true });
for (const [czego, wzor] of [["ZAMKNIECIA wieczka", /ZAMKNIESZ wieczko/],
                             ["ladowarki",        /ładowarce/],
                             ["progu baterii",    /25% baterii/],
                             ["pustej kolejki",   /zaległych dawek/]])
  check(wzor.test(otaHtml()), `ekran wymienia warunek: ${czego}`);

/* Te same warunki musza byc widoczne PO zleceniu - wtedy pytanie "na co
   to czeka" jest najostrzejsze.                                        */
const TS_ZLEC = 1_760_000_000;
A.__setState({ cfg: { otaCmd: { md5: OPIS.md5, wersja: "1.39.0", ts: TS_ZLEC } } });
A.renderStatus({ fw: "1.38.1", otaHaslo: true, lastSeen: TS_ZLEC - 100 });
check(/ZAMKNIESZ wieczko/.test(otaHtml()),
      "po zleceniu ekran nadal mowi, co musi sie zdarzyc");

/* Samo otwarcie nie wystarczy - pudelko czeka w petli na zamkniecie i
   dopiero potem dochodzi do goToSleep(), gdzie siedzi cala aktualizacja.
   Kuba zapytal wprost, czy moze zamknac; ekran ma odpowiadac sam.      */
check(/Samo otwarcie nie wystarczy/.test(otaHtml()),
      "ekran uprzedza, ze samo otwarcie wieczka nie uruchomi aktualizacji");
A.__setState({ cfg: {} });

head("Aktualizacja pudelka: zlecenie i zapis");

A.__resetDb();
A.__setState({ cfg: {} });
A.renderStatus({ fw: "1.38.0", otaHaslo: true });
await window.wyslijAktualizacje();

const zlec = A.__db.data?.devices?.pillbox01?.config?.otaCmd;
check(!!zlec, "zlecenie trafia do bazy");
check(zlec?.md5 === OPIS.md5, "razem z suma kontrolna (to ona chroni przed podmiana pliku)");
check(typeof zlec?.ts === "number" && zlec.ts > 0,
      "i ze znacznikiem czasu — bez niego nie odroznisz 'czeka' od 'nie doszlo'");
check(otaHtml().includes("Zlecone"),
      "ekran mowi wprost, ze pudelko zrobi to przy najblizszej okazji");
check(otaHtml().includes("wieczk") || otaHtml().includes("ładowar"),
      "...i KIEDY to bedzie, zamiast zostawiac uzytkownika z cisza");

/* Zasada 5: kazdy zapis uzytkownika idzie przez zapiszPewnie(). Firebase
   offline nie odrzuca obietnicy, tylko wisi — goly set() pokazalby sukces,
   a dane nie doszlyby nigdy.                                           */
const zrodlo = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const cialoWyslij = zrodlo.slice(zrodlo.indexOf("window.wyslijAktualizacje"),
                                zrodlo.indexOf("function renderOta"));
check(cialoWyslij.includes("zapiszCfg("),
      "zlecenie idzie przez zapiszCfg()/zapiszPewnie(), nie golym set()");
check(!/\bset\(/.test(cialoWyslij), "i nigdzie nie siega po gole set()");

/* Jedno nieudane pobranie przy starcie (aplikacja otwarta zanim automat
   wrzucil binarke, chwila bez zasiegu) zamrazalo "nie moge sprawdzic" na
   cale zycie zakladki - aplikacja twierdzila, ze nie ma czego wgrywac,
   choc plik lezal na serwerze. Ekran Urzadzenia otwiera sie wlasnie po to,
   zeby sprawdzic wersje, wiec pyta ponownie przy kazdym wejsciu.        */
check(/if \(t === "dev"\)\s*\{[^}]*pobierzOpisFirmware\(\)/.test(zrodlo),
      "wejscie na ekran Urzadzenie odswieza opis wersji, nie ufa pobraniu ze startu");


/* ═══════ GDY AKTUALIZACJA NIE PRZECHODZI ═══════
   Zgloszenie Kuby: „aplikacja musi jakos pokazac, ze nie przechodzi
   aktualizacja". Stawka jest ta sama co przy sieci WiFi (D25, D32):
   „czekam" i „stoje" wygladaja tak samo, a tylko drugie wymaga reakcji.  */
head("Aktualizacja pudelka: kiedy NIE przechodzi");

const ZLECONO = 1_760_000_000;
A.__setOpisFirmware(OPIS);
A.__setState({ cfg: { otaCmd: { md5: OPIS.md5, wersja: "1.39.0", ts: ZLECONO } } });

/* Pudelko od zlecenia jeszcze sie nie odezwalo - to normalne czekanie. */
A.renderStatus({ fw: "1.38.0", otaHaslo: true, lastSeen: ZLECONO - 100 });
check(otaHtml().includes("Zlecone"), "przed pierwszym polaczeniem: zwykle czekanie");
check(!otaHtml().includes("nie zrobiło"), "...bez straszenia, bo nic zlego sie nie stalo");

/* Pudelko BYLO online po zleceniu i nadal nie zaktualizowalo - to juz
   nie jest czekanie. Tu ekran musi zmienic ton i podac powod.          */
A.renderStatus({ fw: "1.38.0", otaHaslo: true, lastSeen: ZLECONO + 600,
                 otaMsg: "za malo baterii - postaw na ladowarke" });
check(otaHtml().includes("nie zrobiło"),
      "po polaczeniu bez skutku: ekran mowi wprost, ze NIE przeszlo");
check(otaHtml().includes("za malo baterii"),
      "...i podaje powod prosto z pudelka, zamiast kazac zgadywac");
check(!otaHtml().includes("nie ma czym się przejmować"),
      "...i nie uspokaja, gdy jest czym");

/* Pudelko sie polaczylo, nie zrobilo i NIE podalo powodu - brak
   informacji nie moze wygladac jak informacja o braku problemu.       */
A.renderStatus({ fw: "1.38.0", otaHaslo: true, lastSeen: ZLECONO + 600 });
check(otaHtml().includes("nie zrobiło") && otaHtml().includes("Nie podało powodu"),
      "bez powodu z pudelka ekran nadal ostrzega, zamiast milczec");

/* ...ale milczenie NIE moze byc traktowane jak wina, gdy pudelko wprost
   melduje, ze zlecenia jeszcze nie widzi. Pudelko czyta ustawienia na
   POCZATKU wybudzenia, a aktualizacje robi na KONCU; zlecenie zlozone
   pomiedzy tymi chwilami bylo juz w bazie, `lastSeen` bylo swieze, a
   pudelko o niczym nie wiedzialo. Ekran oskarzal wtedy o awarie cos,
   do czego wiadomosc po prostu nie doszla (zgloszenie Kuby).          */
A.renderStatus({ fw: "1.38.0", otaHaslo: true, lastSeen: ZLECONO + 600,
                 otaProsba: false });
check(otaHtml().includes("nie widzi jeszcze"),
      "pudelko, ktore zlecenia NIE widzi, nie jest oskarzane o awarie");
check(!otaHtml().includes("Nie podało powodu"),
      "...i nie dostaje przy okazji drugiego, sprzecznego komunikatu");

A.renderStatus({ fw: "1.38.0", otaHaslo: true, lastSeen: ZLECONO + 600,
                 otaProsba: true });
check(otaHtml().includes("Nie podało powodu") && !otaHtml().includes("nie widzi jeszcze"),
      "pudelko, ktore zlecenie WIDZI i nic nie zrobilo, nadal jest rozliczane");

/* ...ale nie wtedy, gdy wlasnie to robi. Zgloszenie Kuby z chwili, w ktorej
   aktualizacja SIE UDALA: "aplikacja pokazywala ze blad jest, a jak
   poczekalem chwile, to wgralo sie". Status leci na POCZATKU wybudzenia,
   a 1,24 MB pobiera sie na KONCU - przez cala te minute `lastSeen` jest
   juz swiezszy niz zlecenie, choc praca dopiero trwa.                 */
const TERAZ_S = Math.floor(Date.now()/1000);
A.__setState({ cfg: { otaCmd: { md5: OPIS.md5, wersja: OPIS.wersja, ts: TERAZ_S - 30 } } });
A.renderStatus({ fw: "1.38.0", otaHaslo: true, lastSeen: TERAZ_S - 10,
                 otaProsba: true });
check(otaHtml().includes("właśnie się nim zajmuje") && !otaHtml().includes("nie zrobiło"),
      "pudelko w trakcie pobierania nie jest oskarzane o awarie");

/* Powod od pudelka bije wszystko: nieudana proba melduje go od razu,
   wiec "pracuje" nie moze przykryc prawdziwej awarii.                 */
A.renderStatus({ fw: "1.38.0", otaHaslo: true, lastSeen: TERAZ_S - 10,
                 otaProsba: true, otaMsg: "pobieranie nie doszlo do konca" });
check(otaHtml().includes("nie zrobiło") && otaHtml().includes("pobieranie nie doszlo"),
      "...ale zgloszony powod natychmiast przebija 'pracuje'");

/* Cisza dluzsza niz przebieg aktualizacji przestaje znaczyc "pracuje".
   Zlecenie musi byc STARSZE od ostatniego polaczenia - inaczej mamy
   zwykle "jeszcze sie nie laczylo", czyli calkiem inny stan.          */
A.__setState({ cfg: { otaCmd: { md5: OPIS.md5, wersja: OPIS.wersja, ts: TERAZ_S - 7200 } } });
A.renderStatus({ fw: "1.38.0", otaHaslo: true, lastSeen: TERAZ_S - 3600,
                 otaProsba: true });
check(otaHtml().includes("nie zrobiło"),
      "...a po dluzszej ciszy wraca ostrzezenie, bo minuta dawno minela");

/* Rozjazd sum przestal istniec (D59, 1.40.0): pudelko ignoruje sume
   ze zlecenia, bo porownywanie jej z plikiem bylo obrona iluzoryczna -
   oba kanaly ida przez setInsecure(). Zostaje sam znacznik czasu, ktory
   mowi "czlowiek prosi teraz".                                        */
head("Aktualizacja pudelka: zlecenie niesie znacznik czasu");

A.__resetDb();
A.__setState({ cfg: {} });
A.renderStatus({ fw: "1.39.5", otaHaslo: true });
await window.wyslijAktualizacje();
const zl2 = A.__db.data?.devices?.pillbox01?.config?.otaCmd;
check(typeof zl2?.ts === "number" && zl2.ts > 0,
      "zlecenie niesie ts - po nim pudelko pozna swiadome zadanie");
check(zl2?.md5 === OPIS.md5,
      "md5 nadal wysylamy, ale wylacznie dla zgodnosci ze starszym firmware");

/* NAJWAZNIEJSZY test tej sekcji. Zlecenie nioslo sume z opisu pobranego
   KIEDYS - przy wejsciu na ekran albo przy starcie aplikacji. Gdy w
   miedzyczasie wyszla nowsza wersja, pudelko dostawalo sume niepasujaca
   do pliku i odmawialo: "suma z serwera inna niz zadana". Uzytkownik
   widzial blad, choc zrobil wszystko dobrze - i nie mial jak tego
   naprawic. Teraz suma pochodzi z chwili nacisniecia.                 */
const zrodloApp = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const cialoWys = zrodloApp.slice(zrodloApp.indexOf("window.wyslijAktualizacje"),
                                 zrodloApp.indexOf("function renderOta"));
check(/await pobierzOpisFirmware\(\)[\s\S]*cfg\.otaCmd\s*=/.test(cialoWys),
      "zlecenie pobiera SWIEZY opis, zanim zapisze sume");

head("Aktualizacja pudelka: odwolanie zlecenia");

A.__resetDb();
A.__setState({ cfg: { otaCmd: { md5: OPIS.md5, wersja:"1.39.4", ts: ZLECONO } } });
A.renderStatus({ fw:"1.39.4", otaHaslo:true, lastSeen: ZLECONO + 600 });
check(otaHtml().includes("Odwołaj zlecenie"),
      "przy czekajacym zleceniu jest przycisk odwolania");
await window.anulujAktualizacje();
check(!A.cfg.otaCmd, "odwolanie kasuje zlecenie z konfiguracji");
check(!otaHtml().includes("Odwołaj zlecenie"),
      "...i przycisk znika, bo nie ma juz czego odwolywac");

head("Aktualizacja pudelka: proby i poddanie sie");

A.renderStatus({ fw: "1.38.0", otaHaslo: true, lastSeen: ZLECONO + 600, otaFail: 1 });
check(otaHtml().includes("1</b> z 3"), "licznik prob widac, zanim pudelko sie podda");

/* ...ale gdy nie ma zlecenia I nie ma czego wgrywac, licznik jest juz tylko
   sladem po przeszlosci. Pudelko zeruje go dopiero przy nastepnym zleceniu
   zakonczonym dobrze, wiec potrafi wisiec dlugo po tym, jak wszystko sie
   zgadza - i straszyc na czystym ekranie (zgloszenie Kuby).            */
A.__setState({ cfg: {} });
A.renderStatus({ fw: OPIS.wersja, otaHaslo: true, otaFail: 1 });
check(otaHtml().includes("najnowszą"), "pudelko aktualne i bez zlecenia");
check(!otaHtml().includes("Nieudane próby"),
      "...wiec stary licznik prob nie straszy na czystym ekranie");

/* Po trzech probach pudelko samo juz nie wroci do tematu. To musi byc
   napisane, inaczej uzytkownik czeka na cos, co nigdy nie nastapi.    */
A.renderStatus({ fw: "1.38.0", otaHaslo: true, lastSeen: ZLECONO + 600, otaFail: 3,
                 otaMsg: "pobieranie nie doszlo do konca" });
check(otaHtml().includes("przestało"), "po trzech probach: pudelko sie poddalo");
check(otaHtml().includes("samo już nie") || otaHtml().includes("jeszcze raz"),
      "...i ekran mowi, co odblokowuje sprawe");

/* TU BYL BLAD, i to podwojny - zglosil go Kuba: "byla jedna proba, a tu od
   razu trzy sie naliczyly", pudelko nie pikalo i nic sie nie dzialo.

   Przy ZLECENIU W TOKU ekran pisal "Nacisnij przycisk jeszcze raz, zeby
   zlecic od nowa", a jedynym przyciskiem na ekranie bylo "Odwolaj
   zlecenie". Przycisku do ponowienia nie bylo w ogole. Rada byla wiec
   niewykonalna - i nawet gdyby ktos ja wykonal, firmware do 1.42.1 i tak
   trzymal licznik na trzech, wiec nowe zlecenie niczego nie ruszalo.    */
A.__setState({ cfg: { otaCmd: { md5: OPIS.md5, wersja: OPIS.wersja, ts: ZLECONO } } });
A.renderStatus({ fw: "1.38.0", otaHaslo: true, lastSeen: ZLECONO + 600, otaFail: 3,
                 otaMsg: "pobieranie nie doszlo do konca" });
check(otaHtml().includes("Zleć jeszcze raz"),
      "przy zleceniu w toku po poddaniu sie JEST przycisk ponowienia");

A.__resetDb();
await window.wyslijAktualizacje();
const zl3 = A.__db.data?.devices?.pillbox01?.config?.otaCmd;
check(typeof zl3?.ts === "number" && zl3.ts > ZLECONO,
      "...a nacisniecie zapisuje SWIEZY znacznik - po nim pudelko znosi blokade");

/* ZLECENIE WISI, ALE NIE MA JUZ CZEGO POBIERAC - i to NIE jest awaria.

   Zgloszenie Kuby ze zrzutu: wgrany 1.45.0, dostepny 1.45.0, a mimo to
   czerwone "Pudelko laczylo sie po zleceniu i aktualizacji NIE ZROBILO"
   plus "Nieudane proby: 1 z 3". Jego slowa: "blad ma wyskoczyc, jak
   faktycznie aktualizacja nie przejdzie".

   Przyczyna: warunek `czeka` stal WYZEJ niz sprawdzenie, czy w ogole jest
   co pobierac. Po UDANEJ aktualizacji zlecenie potrafi jeszcze chwile
   wisiec w bazie (pudelko kasuje je dopiero, gdy uzna sprawe za zamknieta),
   wiec ekran oskarzal pudelko, ktore wlasnie zrobilo wszystko, o co
   proszono.                                                            */
A.__setState({ cfg: { otaCmd: { md5: OPIS.md5, wersja: OPIS.wersja, ts: ZLECONO } } });
A.renderStatus({ fw: OPIS.wersja, otaHaslo: true, lastSeen: ZLECONO + 600,
                 otaProsba: false, otaFail: 1 });
check(otaHtml().includes("najnowszą"),
      "zgodne wersje: ekran mowi, ze nie ma czego pobierac");
check(!otaHtml().includes("nie zrobiło"),
      "...i NIE oskarza pudelka o nieudana aktualizacje");
check(!otaHtml().includes("Nieudane próby"),
      "...ani nie straszy licznikiem prob, gdy nie ma czego probowac");
check(otaHtml().includes("jeszcze") && otaHtml().includes("Odwołaj zlecenie"),
      "...ale mowi wprost, ze zlecenie jeszcze wisi, i pozwala je zdjac");

/* Gdy wersje sie ROZNIA, alarm ma dzialac dokladnie jak dotad. */
A.renderStatus({ fw: "1.38.0", otaHaslo: true, lastSeen: ZLECONO + 600,
                 otaProsba: true, otaFail: 1 });
check(otaHtml().includes("nie zrobiło"),
      "przy prawdziwej roznicy wersji ostrzezenie nadal wyskakuje");

/* Cofnieta wersja - pudelko dziala, ale nie na tym, co mu wgraliśmy. */
A.renderStatus({ fw: "1.38.0", otaHaslo: true, lastSeen: ZLECONO + 600,
                 otaBad: "c".repeat(32) });
check(otaHtml().includes("wróciło do poprzedniej"),
      "cofnieta wersja jest widoczna, a nie cicha");

/* ═══════ POWIADOMIENIA NA TELEFON — BOT TELEGRAM (D67) ═══════
   Aplikacja nie wysyla tu ani jednej wiadomosci - robi to pudelko. Jej
   robota to sprawdzic token, znalezc czat i przekazac jedno i drugie
   dalej. Wiec to wlasnie sprawdzamy, plus ekran, ktory ma odpowiadac na
   pytanie "podlaczylem, i co dalej".                                   */
head("Bot Telegram: token sprawdzany PRZED zapisem");

const TOKEN_OK = "1234567890:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw";
check(A.tgTokenPoprawny(TOKEN_OK), "prawdziwy token z BotFathera przechodzi");
check(!A.tgTokenPoprawny(""), "pusty nie");
check(!A.tgTokenPoprawny("1234567890"), "sam numer bez czesci tajnej nie");
check(!A.tgTokenPoprawny("AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw"), "sama czesc tajna nie");
check(!A.tgTokenPoprawny("123:abc"), "za krotki nie");
/* Spacje na koncach to najczestsza wpadka przy wklejaniu z Telegrama -
   dlatego pole jest przycinane, a sam wzorzec ich NIE toleruje.       */
check(!A.tgTokenPoprawny(" " + TOKEN_OK + " "), "z bialymi znakami nie (pole je przycina)");

const tgHtml = () => document.getElementById("tgStan").innerHTML;

head("Bot Telegram: co pokazuje ekran");

A.__setState({ cfg: {} });
A.cfg.tgNowy = null; A.cfg.tgCmd = null;
A.renderStatus({ fw: "1.45.0", tg: true });
check(tgHtml().includes("Bot podłączony"), "pudelko z botem -> ekran to potwierdza");

A.renderStatus({ fw: "1.45.0", tg: false });
check(tgHtml().includes("nie ma jeszcze bota"), "pudelko bez bota -> ekran mowi wprost");

/* "Nie wiem" jest OSOBNYM stanem, nie lagodniejsza odmiana "nie" - ta sama
   lekcja co przy WiFi (D25, D32), kalendarzu (D64) i aktualizacji.
   Starszy firmware nie przysyla `tg` wcale i nie wolno tego pokazac jako
   "bot niepodlaczony", bo kazaloby szukac usterki tam, gdzie jej nie ma. */
A.renderStatus({ fw: "1.44.0" });
check(!tgHtml().includes("nie ma jeszcze bota"),
      "starszy firmware NIE jest opisany jako 'bez bota'");
check(tgHtml().includes("1.45.0"), "...tylko jako program, ktory tego nie umie");

/* Czekajacy token: dwa rozne znaczenia i tylko jedno kaze czekac. */
const ZLECONO_TG = 1750000000;
A.cfg.tgNowy = { token: TOKEN_OK, chat: "123456789", ts: ZLECONO_TG };
A.renderStatus({ fw: "1.45.0", tg: false, lastSeen: ZLECONO_TG - 100 });
check(tgHtml().includes("czeka na pudełko") || tgHtml().includes("Token czeka"),
      "pudelko jeszcze sie nie laczylo -> czekamy i nic nie robimy");
check(!tgHtml().includes("nie przyjęło"), "...i NIE oskarzamy go o awarie");

A.renderStatus({ fw: "1.45.0", tg: false, lastSeen: ZLECONO_TG + 600,
                 tgMsg: "zapis bota do pamieci NIEUDANY" });
check(tgHtml().includes("nie przyjęło"),
      "laczylo sie PO wyslaniu i bota nie ma -> to juz stan wymagajacy reakcji");
check(tgHtml().includes("NIEUDANY"), "...z powodem prosto z pudelka");

A.cfg.tgNowy = null;
A.renderStatus({ fw: "1.45.0", tg: true, tgMsg: "wyslane: 1" });
check(tgHtml().includes("wyslane: 1"), "wynik ostatniej wiadomosci widac na ekranie");

/* ═══════ KOD PAROWANIA — OBRONA PRZED CUDZYM CZATEM ═══════
   Znalazl to Kuba jednym pytaniem: "a to nie jest tak, ze jak ktos podepnie
   tego bota, to bedzie dostawal moje wiadomosci?".

   Sam bot dziury nie ma - pudelko pisze na JEDEN zapisany czat. Dziura byla
   w tym ekranie: "Znajdz mnie" bralo czat z NAJNOWSZEJ wiadomosci od
   kogokolwiek, a nazwa bota jest publiczna z koniecznosci (Telegram wymaga
   globalnie unikalnej i pokazuje ja w wyszukiwarce). Wystarczylo, ze obcy
   napisze do bota chwile po Kubie.

   To najgrozniejszy mozliwy blad w tym obszarze: powiadomienia o dawkach
   Warfinu jechalyby do obcej osoby, cicho, i wygladaloby to jak sukces.  */
head("Bot Telegram: kod parowania odsiewa cudze czaty");

const KOD = A.tgKodParowania();
check(/^PB-\d{6}$/.test(KOD), "kod parowania ma czytelny, przepisywalny kszalt");
check(A.tgKodParowania() === KOD,
      "i jest STABILNY - inaczej czlowiek przepisze jeden, a aplikacja szuka drugiego");

const czat = (id, text, imie) => ({ message:{ chat:{ id, first_name:imie }, text } });
const ustawTg = (updates) => A.__setTelegram({ getUpdates:{ ok:true, result:updates } });
const tgMsgTxt = () => document.getElementById("tgMsg").textContent;

document.getElementById("tgToken").value = TOKEN_OK;
document.getElementById("tgChat").value  = "";

/* TO JEST TEN TEST. Obcy napisal do bota PO nas - i to jego wiadomosc jest
   najnowsza. Bez kodu aplikacja wzielaby 999, czyli czat obcej osoby.   */
ustawTg([ czat(111, "PB-000000 " + KOD, "Kuba"), czat(999, "czesc", "Obcy") ]);
await window.tgZnajdzCzat();
check(document.getElementById("tgChat").value === "111",
      "przy dwoch czatach wybrany jest TEN Z KODEM, nie najnowszy");
check(tgMsgTxt().includes("111"), "...i ekran pokazuje ktory to czat");
/* Sam fakt, ze kod ochronil parowanie, nie znaczy, ze wszystko jest w
   porzadku - obcy nadal zna nazwe bota. O tym trzeba powiedziec.        */
check(/UWAGA|różnych osób/.test(tgMsgTxt()),
      "...i ostrzega, ze do bota pisze ktos jeszcze");

/* Obcy pisze, my nie. Cisza ma dwa rozne powody i kazdy kaze zrobic co
   innego - zlanie ich w jedno "nie znalazlem" to piaty raz tego samego
   bledu w tym projekcie ("nie wiem" podane jako "nie").                 */
document.getElementById("tgChat").value = "";
ustawTg([ czat(999, "halo", "Obcy") ]);
await window.tgZnajdzCzat();
check(document.getElementById("tgChat").value === "",
      "wiadomosc bez kodu NIE paruje czatu, nawet gdy jest jedyna");
check(tgMsgTxt().includes(KOD), "...a ekran podaje kod, ktory nalezy wyslac");

ustawTg([]);
await window.tgZnajdzCzat();
check(document.getElementById("tgChat").value === "",
      "brak jakichkolwiek wiadomosci tez nie paruje niczego");
check(/nikt jeszcze/.test(tgMsgTxt()),
      "...i mowi wprost, ze nikt do bota nie napisal (inny powod, inny komunikat)");

/* Kod w dowolnym miejscu wiadomosci - ludzie dopisuja "czesc, PB-123456". */
document.getElementById("tgChat").value = "";
ustawTg([ czat(222, "czesc, mam kod " + KOD + " dzieki", "Kuba") ]);
await window.tgZnajdzCzat();
check(document.getElementById("tgChat").value === "222",
      "kod wsrod innego tekstu tez sie liczy");

/* Przy jednym czacie zadnego ostrzezenia byc nie moze - falszywy alarm
   przy normalnym parowaniu uczyloby go ignorowac.                       */
check(!/UWAGA/.test(tgMsgTxt()), "przy jednym czacie NIE ma ostrzezenia o obcych");

head("Bot Telegram: zapis idzie przez kolejke, nie golym set()");

A.__resetDb();
A.__setState({ cfg: {} });
document.getElementById("tgToken").value = TOKEN_OK;
document.getElementById("tgChat").value  = "123456789";
await window.tgPolacz();
const zapisany = A.__db.data?.devices?.pillbox01?.config?.tgNowy;
check(zapisany?.token === TOKEN_OK, "token dojechal do bazy");
check(zapisany?.chat === "123456789", "razem z czatem - jednym polem, nie dwoma");
check(typeof zapisany?.ts === "number" && zapisany.ts > 0,
      "ze znacznikiem czasu, bez ktorego nie da sie odroznic 'czeka' od 'odrzucone'");
check(document.getElementById("tgToken").value === "",
      "pole tokenu czysci sie po wyslaniu - sekret nie zostaje na ekranie");

/* Zly token nie ma prawa dojechac do bazy: reguly odrzucilyby go dopiero
   po zapisie, a odmowa bazy wyglada dla uzytkownika jak awaria i nie mowi,
   co poprawic.

   UWAGA NA TO, CO TEN TEST NAPRAWDE MIERZY. Pierwsza wersja podawala tu
   napis "bzdura" - i przechodzila takze po USUNIECIU calej walidacji
   z `tgPolacz()`, bo zapis odrzucaly wtedy reguly bazy (token krotszy niz
   21 znakow). Test pilnowal wiec regul, nie aplikacji. Dlatego oba
   przypadki ponizej sa tak dobrane, zeby REGULY JE PRZEPUSCILY: jedyna
   przeszkoda zostaje ta, o ktora chodzi. Sprawdzone mutacja.          */
A.__resetDb();
document.getElementById("tgToken").value = "AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsawQQQ"; // 37 znakow, bez dwukropka
document.getElementById("tgChat").value  = "123456789";
await window.tgPolacz();
check(!A.__db.data?.devices?.pillbox01?.config?.tgNowy,
      "token bez czesci numerycznej nie trafia do bazy - blokuje go APLIKACJA");

A.__resetDb();
document.getElementById("tgToken").value = "bzdura";
document.getElementById("tgChat").value  = "123456789";
await window.tgPolacz();
check(!A.__db.data?.devices?.pillbox01?.config?.tgNowy,
      "token nie z tej parafii nie trafia do bazy w ogole");

A.__resetDb();
document.getElementById("tgToken").value = TOKEN_OK;
document.getElementById("tgChat").value  = "nie-liczba";
await window.tgPolacz();
check(!A.__db.data?.devices?.pillbox01?.config?.tgNowy,
      "czat, ktory nie jest liczba, tez nie");

/* KAZDY zapis uzytkownika idzie przez zapiszPewnie() (zasada 5). Firebase
   offline nie odrzuca obietnicy, tylko wisi - gole set() pokazaloby sukces
   przy danych, ktore nigdzie nie dotarly.                              */
const zrodloTg = html.slice(html.indexOf("window.tgPolacz"),
                            html.indexOf("function renderTgStan"));
check(zrodloTg.includes("zapiszCfg("),
      "podlaczenie bota idzie przez zapiszCfg()/zapiszPewnie()");
check(!/\bset\(/.test(zrodloTg), "i nigdzie nie siega po gole set()");

/* ═══════════ OSLONA RYSOWANIA ═══════════
   Jeden ekran, ktory sie wysypal, nie moze zabierac ze soba reszty - ani,
   co gorsza, tego, co stoi za nim w tej samej linijce (settlePills(),
   czyli odliczanie tabletek). To ten sam ksztalt bledu co B23/D28.       */
head("Oslona rysowania");
D();
A.__resetRys();
check(A.rysuj("test", () => 42) === 42, "rysuj oddaje wynik, gdy nic sie nie stalo");
check(A.rysBledy.length === 0, "udany render nie zostawia sladu");

check(A.rysuj("zepsuty ekran", () => { throw new Error("bum"); }) === null,
      "wyjatek w renderze nie wychodzi na zewnatrz");
check(A.rysBledy.length === 1, "nieudany render zostawia wpis");
check(A.rysBledy[0].ekran === "zepsuty ekran", "wpis pamieta, KTORY ekran");
check(A.rysBledy[0].opis.includes("bum"), "wpis pamieta, co sie stalo");
check(A.__rysBledyRazem() === 1, "licznik liczy od uruchomienia aplikacji");
check(typeof A.rysBledy[0].ts === "number", "wpis ma czas");

for (let i = 0; i < A.RYS_BLEDY_LIMIT + 5; i++)
  A.rysuj("ekran " + i, () => { throw new Error("bum " + i); });
check(A.rysBledy.length === A.RYS_BLEDY_LIMIT,
      `lista nie rosnie w nieskonczonosc (limit ${A.RYS_BLEDY_LIMIT})`);
check(A.rysBledy[0].opis.includes("bum " + (A.RYS_BLEDY_LIMIT + 4)),
      "najnowszy blad jest pierwszy");

A.__resetRys();
let rysDrugi = 0;
A.rysujWszystkie([["pierwszy", () => { throw new Error("bum"); }],
                  ["drugi",    () => { rysDrugi = 1; }]]);
check(rysDrugi === 1, "ekran za tym, ktory sie wysypal, rysuje sie mimo to");
check(A.rysBledy.length === 1, "i tylko ten jeden zostawia slad");

/* Test na PRAWDZIWYM renderAll(): psujemy element kalendarza i sprawdzamy,
   ze reszta ekranu glownego mimo to sie narysowala.                     */
A.__resetRys();
D({ doses:{ [today]: { 0:{ status:"taken", dose:1, source:"device", ts: Math.floor(Date.now()/1000) } } },
    cfg:{ pillsLeft: 40 } });
globalThis.__zepsujEl("calGrid", true);
document.getElementById("todayState").textContent = "PRZED";
let wyjatekZRenderAll = null;
try { A.renderAll(); } catch (e) { wyjatekZRenderAll = e; }
globalThis.__zepsujEl("calGrid", false);
check(wyjatekZRenderAll === null, "renderAll() nie wypuszcza wyjatku z kalendarza");
check(A.rysBledy.some(b => b.ekran === "kalendarz"), "awaria kalendarza jest zapisana");
check(document.getElementById("todayState").textContent !== "PRZED",
      "ekran 'Dzisiaj' narysowal sie mimo awarii kalendarza");
check(document.getElementById("pillsBig").textContent === "39",
      "zapas tabletek narysowal sie mimo awarii kalendarza (40 - dzisiejsza)");

/* Cichy blad to dokladnie ta rzecz, ktora ten projekt zamienia w widoczna
   liczbe (D14) - ekran, ktory przestal sie rysowac, wyglada jak ekran bez
   nowych danych.                                                        */
A.__resetRys();
check(A.ostrzRysowanie() === "", "bez awarii nie ma o czym ostrzegac");
A.rysuj("kalendarz", () => { throw new Error("brak elementu"); });
const ostrzR = A.ostrzRysowanie();
check(ostrzR.includes("Nie udało się narysować ekranu"), "awaria trafia do ostrzezen");
check(ostrzR.includes("kalendarz"), "ostrzezenie mowi, ktory ekran");
check(ostrzR.includes("brak elementu"), "i podaje powod");
check(ostrzR.includes("var(--warn)") && !ostrzR.includes("var(--bad)"),
      "kolor zolty, nie czerwony - dane sa cale, zawodzi ich pokazanie");
A.renderOstrzezenia();
check(document.getElementById("setWarn").innerHTML.includes("Nie udało się narysować"),
      "ostrzezenie wchodzi na liste w Ustawieniach");
A.__resetRys();

/* Osloniete ma byc RYSOWANIE, i nic wiecej. Zapis, ktory sie nie udal, ma
   krzyczec - polkniety wyjatek jest tam cena, nie ratunkiem.            */
const zrodloNasluch = html.slice(html.indexOf("${korzenDanych()}/doses`), s => {"),
                                 html.indexOf("odczyt kalendarza dawek"));
check(/settlePills\(\);/.test(zrodloNasluch) && !/rysuj\("[^"]*", settlePills\)/.test(zrodloNasluch),
      "settlePills() NIE jest owiniety oslona rysowania");
check(!/rysuj\("[^"]*",\s*doReconcile\)/.test(html) && !/rysuj\([^)]*zapiszPewnie/.test(html),
      "doReconcile() ani zapiszPewnie() tez nie");
check(zrodloNasluch.includes('rysuj("diagnostyka", renderDiag)'),
      "renderDiag stojacy PRZED settlePills jest osloniety");

const zrodloAll = html.slice(html.indexOf("function renderAll(){"),
                             html.indexOf("REKONCYLIACJA"));
for (const r of ["renderCalendar", "renderToday", "renderPills", "renderInr", "renderKafelki"])
  check(new RegExp(`rysuj\\("[^"]+", ${r}\\)`).test(zrodloAll),
        `${r}() rysuje sie z wlasna oslona`);

/* ═══════════ TABLETKA NA EKRANIE GLOWNYM ═══════════
   Obrazek wazy dwie trzecie calej aplikacji, wiec idzie w WEBP - ale nie
   kosztem przegladarki, ktora WEBP nie umie: <img> zostaje na GIF-ie.  */
/* ═══════════ WZIALEM TERAZ ═══════════
   Skrot do zapisu dzisiejszej dawki. Chodzi o jedno tapniecie zamiast
   czterech krokow - ale przy leku przeciwzakrzepowym falszywe "wziete"
   jest gorsze niz brak wpisu, wiec pytanie jest zawsze, a stan sprawdzamy
   PONOWNIE po odpowiedzi (wyscig z zapisem pudelka - rodzina B27/B28).  */
head("Wzialem teraz");
const wezBtn = () => document.getElementById("wezTerazBtn");

D();
A.renderToday();
check(!wezBtn().classList.contains("hide"), "przed wzieciem przycisk jest widoczny");
check(wezBtn().textContent.includes("1 tabl."), "i mowi, ile tabletek zapisze");

D({ doses:{ [today]: { 0:{ status:"taken", dose:1, source:"device", ts: Math.floor(Date.now()/1000) } } } });
A.renderToday();
check(wezBtn().classList.contains("hide"), "po zapisanej dawce przycisk znika");

D({ cfg:{ doseWeek:[0,0,0,0,0,0,0] } });
A.renderToday();
check(wezBtn().classList.contains("hide"), "w dniu bez leku przycisku nie ma w ogole");

/* Sam zapis: reczny, z prawdziwa chwila, przez zapiszPewnie(). */
A.__resetDb(); D({ cfg:{ defaultDose:1.5 } });
const przedZapisem = Math.floor(Date.now()/1000);
const pWez = window.wezTeraz();
window.cfResolve(true);
await pWez;
const wpisWez = A.__db.data?.users?.testuid?.doses?.[today]?.[0];
check(wpisWez?.status === "taken", "dawka zapisana jako wzieta");
check(wpisWez?.dose === 1.5, "w ilosci z rozpisania na ten dzien");
check(wpisWez?.source === "manual", "jako wpis reczny - pudelko go nie nadpisze");
check(wpisWez?.ts >= przedZapisem, "ze znacznikiem TERAZ, nie z poludnia");

/* Odmowa musi znaczyc odmowe. */
A.__resetDb(); D();
const pNie = window.wezTeraz();
window.cfResolve(false);
await pNie;
check(!A.__db.data?.users?.testuid?.doses?.[today],
      "rezygnacja z potwierdzenia nie zapisuje nic");

/* WYSCIG: miedzy pytaniem a odpowiedzia dojezdza zapis z pudelka.
   Nadpisanie go zabraloby prawdziwa godzine otwarcia wieczka.        */
A.__resetDb(); D();
const pWysc = window.wezTeraz();
A.__setState({ doses:{ [today]: { 0:{ status:"taken", dose:1, source:"device", ts: 1600000000 } } } });
window.cfResolve(true);
await pWysc;
check(!A.__db.data?.users?.testuid?.doses?.[today],
      "wpis pudelka, ktory dojechal w miedzyczasie, zostaje nietkniety");

/* Dzien rozpisany na zero: nawet wywolane wprost nie moze nic zapisac. */
A.__resetDb(); D({ cfg:{ doseWeek:[0,0,0,0,0,0,0] } });
await window.wezTeraz();
check(!A.__db.data?.users?.testuid?.doses?.[today],
      "w dniu bez leku nie da sie zapisac dawki tym przyciskiem");

/* Godzina otwarcia wieczka i notatka z istniejacego wpisu maja przetrwac. */
A.__resetDb();
D({ doses:{ [today]: { 0:{ status:"missed", dose:0, source:"device",
                           ts: 1600000000, openTs: 1600000123, note:"po kolacji" } } } });
const pOpen = window.wezTeraz();
window.cfResolve(true);
await pOpen;
const wpisWez2 = A.__db.data?.users?.testuid?.doses?.[today]?.[0];
check(wpisWez2?.status === "taken", "pominiecie zgloszone przez pudelko da sie poprawic");
check(wpisWez2?.openTs === 1600000123, "godzina otwarcia wieczka zostaje");
check(wpisWez2?.note === "po kolacji", "notatka tez");

/* Ekran zielenieje po POTWIERDZENIU z bazy, nie po klikniecu. Zapis lezacy
   w kolejce albo odrzucony przez reguly nie moze wygladac jak wzieta
   tabletka - to dokladnie ta roznica, ktora kosztowala B27.            */
A.__resetDb(); D();
A.renderToday();
A.__db.tryb = "blad";                       // baza nieosiagalna
const pBlad = window.wezTeraz();
window.cfResolve(true);
await pBlad;
A.__db.tryb = null;
check(A.dayDose(today).sum === 0, "nieudany zapis nie zmienia lokalnego stanu");
check(!wezBtn().classList.contains("hide"),
      "i przycisk zostaje - dawki nadal nie ma zapisanej");

A.__resetDb(); D();
const pOk = window.wezTeraz();
window.cfResolve(true);
await pOk;
check(A.dayDose(today).sum === 1, "udany zapis widac od razu, bez czekania na nasluch");
check(wezBtn().classList.contains("hide"), "i przycisk znika");

/* Zasada 5: kazdy zapis uzytkownika przez zapiszPewnie(), nigdy gole set(). */
const zrodloWez = html.slice(html.indexOf("window.wezTeraz"), html.indexOf("window.saveNote"));
check(zrodloWez.includes("zapiszPewnie("), "zapis idzie przez zapiszPewnie()");
check(!/\bset\(/.test(zrodloWez), "i nigdzie nie siega po gole set()");
check(zrodloWez.includes("askConfirm("), "bez potwierdzenia nie zapisuje niczego");

/* Licznik od dawki tyka co sekunde (D57, prosba Kuby) i wlasnie dlatego
   ma na karcie WLASNY pas pelnej szerokosci, a nie kolumne w rzedzie
   faktow - w waskiej kolumnie napis lamal sie na dwa wiersze (D74).   */
check(/id="odDawkiRow"[\s\S]{0,400}id="odDawki"/.test(html),
      "licznik ma wlasny pas, nie kolumne w rzedzie faktow");
check(!/hero-fakt[^>]*id="odDawkiRow"/.test(html),
      "i nie siedzi juz miedzy faktami");

/* ═══════════ WYGLĄD: KARTA DNIA ═══════════
   Przebudowa wygladu (D74). Sprawdzamy to, co niesie ZNACZENIE, a nie
   upodobania: czy karta mowi kolorem to samo, co mowi tekstem, i czy
   liczby na niej znikaja wtedy, gdy nie ma czego pokazac.             */
head("Karta dnia - stan i fakty");
const kartaKl = () => [...document.getElementById("todayCard")._classes];

D();
A.renderToday();
check(kartaKl().includes("st-warn"), "dawka jeszcze nie wzieta - karta ostrzega");
check(document.getElementById("todayDate").textContent.startsWith("Dzisiaj · "),
      "naglowek podaje date: " + document.getElementById("todayDate").textContent);

D({ doses:{ [today]: { 0:{ status:"taken", dose:1, source:"device", ts:Math.floor(Date.now()/1000) } } } });
A.renderToday();
check(kartaKl().includes("st-ok"), "wzieta - karta na zielono");
check(!kartaKl().includes("st-warn"), "i bez sladu poprzedniego stanu");

D({ doses:{ [today]: { 0:{ status:"missed", dose:0, source:"device", ts:Math.floor(Date.now()/1000) } } } });
A.renderToday();
check(kartaKl().includes("st-bad"), "pominieta - karta na czerwono");

D({ cfg:{ doseWeek:[0,0,0,0,0,0,0] } });
A.renderToday();
check(kartaKl().includes("st-off"), "dzien bez leku ma wlasny, spokojny stan");
check(document.getElementById("faktNastBox").classList.contains("hide"),
      "i nie pokazuje godziny przypomnienia - nie ma czego przypominac");

/* Seria pokazuje sie dopiero wtedy, gdy jest czym sie chwalic. "1 dzien"
   po jednym dniu to nie seria, tylko wczoraj.                          */
const dawki = {};
for (let i = 1; i <= 6; i++)
  dawki[shift(-i)] = { 0:{ status:"taken", dose:1, source:"device", ts:Math.floor(Date.now()/1000) - i*86400 } };
D({ doses: dawki });
A.renderToday();
check(!document.getElementById("faktSeriaBox").classList.contains("hide"), "seria widoczna");
check(document.getElementById("faktSeria").textContent === "6 dni",
      "z liczba dni: " + document.getElementById("faktSeria").textContent);
D({ doses:{ [shift(-1)]:{ 0:{ status:"taken", dose:1, source:"device", ts:Math.floor(Date.now()/1000)-86400 } } } });
A.renderToday();
check(document.getElementById("faktSeriaBox").classList.contains("hide"),
      "jeden dzien to jeszcze nie seria");

head("Wyglad - system, nie upodobania");
/* Te kontrole pilnuja rzeczy, ktore latwo cofnac przypadkiem przy nastepnej
   zmianie wygladu, a ktore powstaly z konkretnego powodu.              */
check(/class="medalion"/.test(html), "tabletka ma oprawe, nie lezy na tle karty");
{
  /* `kafel` bywa teraz z druga klasa (`tylko-warfin`, D126) - liczymy
     kafelki po POCZATKU atrybutu, nie po dokladnym dopasowaniu. */
  const kafelki = (html.match(/class="kafel[ "]/g) || []).length;
  const ikony   = (html.match(/class="ikonka"/g) || []).length;
  check(kafelki === ikony && kafelki >= 7,
        `kazdy kafelek Ustawien ma swoja ikone (${ikony} z ${kafelki})`);
}
check(/\.fakt\{/.test(html), "fakty o pudelku maja uklad etykieta-wartosc");
check(/#todayCard\.st-ok/.test(html) && /#todayCard\.st-bad/.test(html),
      "karta dnia ma stany w kolorach znaczen");
/* 44 px to najmniejszy cel, w ktory palec trafia pewnie (wytyczne Apple). */
check(/button\{[^}]*min-height:44px/.test(html), "przyciski maja cel dotykowy");
check(/--s1:4px/.test(html) && /--r:20px/.test(html), "skale odstepow i promieni sa tokenami");
/* Zakaz dotykania paska ZDJETY (D78, prosba Kuby). Zostaja niezmienniki,
   ktore nie sa kwestia gustu: rezerwa na wciecie ekranu (bez niej dolny rzad
   przyciskow wchodzi pod pasek gestow iPhone'a) i prefiks -webkit- przy
   rozmyciu (bez niego iOS Safari nie rozmywa NIC - B26).               */
{
  const css = html.replace(/\/\*[\s\S]*?\*\//g, "");
  const nav = css.match(/\bnav\{([^}]*)\}/);
  check(!!nav, "regula paska nawigacji istnieje");
  check(/padding-bottom:env\(safe-area-inset-bottom\)/.test(nav[1]),
        "pasek rezerwuje miejsce nad wcieciem ekranu");
  check(!/background:rgba/.test(nav[1]) || /backdrop-filter/.test(nav[1]),
        "polprzezroczyste tlo tylko razem z rozmyciem");
  check(!/backdrop-filter/.test(nav[1]) || /-webkit-backdrop-filter/.test(nav[1]),
        "rozmycie ma prefiks -webkit- (iOS Safari go wymaga)");
  check(/@supports not/.test(css), "przegladarka bez rozmycia dostaje tlo nieprzezroczyste");
}

/* Kropka nad Kalendarzem gasnie i zapala sie razem z przyciskiem
   „Wzialem teraz" - to ta sama informacja widziana z kazdego ekranu. */
D();
A.renderToday();
check(!document.getElementById("navKropka").classList.contains("hide"),
      "dawka niewzieta - kropka w pasku swieci");
D({ doses:{ [today]: { 0:{ status:"taken", dose:1, source:"device", ts:Math.floor(Date.now()/1000) } } } });
A.renderToday();
check(document.getElementById("navKropka").classList.contains("hide"),
      "po zapisaniu dawki kropka gasnie");
D({ cfg:{ doseWeek:[0,0,0,0,0,0,0] } });
A.renderToday();
check(document.getElementById("navKropka").classList.contains("hide"),
      "w dniu bez leku nie ma o czym przypominac");

/* ═══════════ INSTRUKCJA (D75) ═══════════
   Zgloszenie Kuby: "aplikacja ma strasznie duzo tekstu" + jego wlasna
   propozycja rozwiazania: "tekst tlumaczacy co i jak powinien byc w nowej
   zakladce w ustawieniach pod tytulem instrukcja". Testy pilnuja jednego:
   ze przeniesione wyjasnienia NAPRAWDE gdzies sa - przeniesienie, ktore
   gubi tresc, jest kasowaniem pod inna nazwa.                          */
/* ═══════════ WYKRESY ANALIZY (D76) ═══════════
   Zgloszenie Kuby: "czy mozemy jakos w przyjemniejszy sposob pokazywac te
   dane w analizie... zeby az chcialo sie tam patrzec i monitorowac".
   Testy pilnuja tego, co wykres MOWI - nie tego, jak wyglada: czy kratka
   zgadza sie z kalendarzem, czy os idzie doba lekowa, czy da sie z wykresu
   wejsc w dzien i poprawic dawke.                                       */
{
  /* Kafelki oceniajace zgodnosc z wlasna srednia zniknely z HTML-a, nie
     tylko przestaly byc wypelniane (D77).                              */
  const ana = html.slice(html.indexOf('id="tab-ana"'), html.indexOf('id="tab-set"'));
  check(!/id="anSpread"/.test(ana) && !/id="anNear"/.test(ana),
        "kafelki rozrzutu i zgodnosci usuniete z ekranu analizy");
  check(!/blisko średniej/i.test(ana), "i nie zostal po nich napis");
  check(/id="anMean"/.test(ana), "srednia godzina zostaje jako obserwacja");
}

/* ═══════════ HISTORIA ROZPISANIA DAWKI (D79) ═══════════
   Znalezione przy przegladzie, nie zgloszone - i wlasnie dlatego grozne:
   zmiana dawki przepisywala CALA przeszlosc. Dzien, w ktorym wzieta byla
   jedna tabletka przy planie jednej, po korekcie planu na 1,5 robil sie
   wstecz "mniejsza dawka" - zolty w kalendarzu, gorszy w skutecznosci
   i taki sam w raporcie dla lekarza.                                   */
/* ═══════════ POMIAR INR: USUWANIE I POPRAWIANIE (D80) ═══════════
   Znalezione przy przegladzie: delInr() bylo JEDYNYM miejscem w calej
   aplikacji, ktore pisalo do bazy gołym remove(), z pominieciem
   zapiszPewnie(). Lamalo zasade 5 i miało dokladnie ten tryb awarii,
   przed ktorym ta zasada chroni (D1).                                  */
/* ═══════════ KONTEKST DNIA — TAGI (D82) ═══════════
   Warfaryna nie dziala w prozni: antybiotyk, infekcja, alkohol i nagla
   zmiana ilosci zielonych warzyw potrafia ruszyc INR bardziej niz pominieta
   dawka. Do tej pory dalo sie to zapisac tylko w wolnej notatce - czyli
   w tekscie, ktorego nie da sie zestawic z wynikami.                     */
head("Kontekst dnia (tagi)");
{
  const dzien = shift(-3);
  D({ tags:{ [dzien]: { abx:true, alko:true } } });
  check(A.tagiDnia(dzien).length === 2, "tagi dnia odczytane");
  check(A.tagiDnia(shift(-9)).length === 0, "dzien bez tagow zwraca pusto");
  check(A.tagiDnia("brak-takiego-dnia").length === 0, "i nie wywala sie na nieznanym dniu");
  D({ tags:{ [dzien]: { abx:false } } });
  check(A.tagiDnia(dzien).length === 0, "tag ustawiony na false nie liczy sie jako wlaczony");
  D({ tags:{ [dzien]: "smieci" } });
  check(A.tagiDnia(dzien).length === 0, "smieci w galezi nie wywalaja odczytu");

  /* Okno PRZED pomiarem, bez dnia badania: krew pobiera sie rano, zwykle
     przed wzieciem tabletki, wiec ten dzien opisuje juz stan PO wyniku. */
  D({ tags:{ "2026-08-05":{ abx:true }, "2026-08-09":{ chory:true },
             "2026-08-10":{ alko:true }, "2026-07-20":{ dieta:true } } });
  const przed = A.tagiPrzed("2026-08-10", 7);
  check(przed.includes("abx") && przed.includes("chory"), "tagi z tygodnia przed pomiarem: " + przed);
  check(!przed.includes("alko"), "dzien badania NIE wchodzi do okna");
  check(!przed.includes("dieta"), "ani dzien sprzed trzech tygodni");

  /* Lista jest zamknieta - tag spoza niej nie ma prawa trafic do bazy. */
  check(A.TAGI.length >= 4 && A.TAGI.length <= 8,
        `lista tagow jest krotka (${A.TAGI.length}) - dwudziestu nikt nie zaznacza`);
  A.__resetDb(); D({});
  await window.tagPrzelacz(dzien, "cos-wymyslonego");
  check(!A.__db.data?.users?.testuid?.tags, "nieznany tag nie trafia do bazy");

  /* Zapis i kasowanie ta sama droga co reszta: przez kolejke. */
  A.__resetDb(); D({});
  await window.tagPrzelacz(dzien, "abx");
  check(A.__db.data?.users?.testuid?.tags?.[dzien]?.abx === true, "wlaczony tag zapisany");
  check(A.tagiDnia(dzien).includes("abx"), "i widoczny od razu, bez czekania na nasluch");
  await window.tagPrzelacz(dzien, "abx");
  check(!A.tagiDnia(dzien).includes("abx"), "drugie dotkniecie wylacza tag");
  const zrodloTag = html.slice(html.indexOf("window.tagPrzelacz"), html.indexOf("window.tagPrzelacz") + 900);
  check(zrodloTag.includes("zapiszPewnie("), "tag idzie przez kolejke zapisow");

  /* Tagi NIE moga siedziec we wpisie dawki: ma on w regulach $other:false,
     wiec doklada sie do niego pole = baza odrzuca CALY wpis o tabletce. */
  A.__resetDb(); D({});
  await window.tagPrzelacz(dzien, "chory");
  const wpisDawki = A.__db.data?.users?.testuid?.doses?.[dzien];
  check(!wpisDawki, "tag nie dotyka galezi z dawkami");

  /* Raport i kopia zapasowa musza je znac - inaczej sa danymi, ktore
     istnieja tylko na ekranie.                                        */
  D({ tags:{ [shift(-1)]:{ abx:true } },
      doses:{ [shift(-1)]:{ 0:{ status:"taken", dose:1, source:"device", ts:at(1,20,0) } } } });
  const wiersz = A.collectRows(3).find(r => r.key === shift(-1));
  check(wiersz.tagi.includes("Antybiotyk"), "raport zna okolicznosci dnia: " + wiersz.tagi);
  check(Object.keys(A.zbierzKopie().tags || {}).length === 1, "kopia zapasowa zabiera tagi");
}

head("Kopia zapasowa");
{
  D({ cfg:{ defaultDose:1.5, drugName:"Warfin", inrMin:2, inrMax:3 },
      doses:{ [shift(-1)]:{ 0:{ status:"taken", dose:1, source:"device", ts:at(1,20,0) } } },
      inr:{ "2026-08-01":{ value:2.4, ts:1 } },
      dosePlans:{ "2026-07-01":{ dd:1 } } });
  const k = A.zbierzKopie();
  check(k.wersja === A.KOPIA_WERSJA, "kopia ma numer wersji");
  check(Object.keys(k.doses).length === 1 && Object.keys(k.inr).length === 1,
        "zawiera dawki i pomiary INR");
  check(Object.keys(k.dosePlans).length === 1, "oraz historie rozpisania");
  check(k.cfg.defaultDose === 1.5 && k.cfg.drugName === "Warfin", "i ustawienia leku");
  check(!!k.utworzona && !!k.aplikacja, "ze znacznikiem czasu i wersja aplikacji");

  /* SEKRETY NIE WYCHODZA Z APLIKACJI. Kopia, ktora wycieka, jest gorsza
     niz jej brak - a plik laduje w iCloud albo na Telegramie.          */
  A.__setState({ cfg:{ tgNowy:{ token:"123456:TAJNE", chat:"111" },
                       wifiNowa:{ ssid:"Dom", pass:"haslo123" } } });
  const kt = JSON.stringify(A.zbierzKopie());
  check(!kt.includes("TAJNE"), "token bota NIE trafia do kopii");
  check(!kt.includes("haslo123"), "haslo WiFi tez nie");
  check(!kt.includes("wifiNowa") && !kt.includes("tgNowy"), "ani same pola sekretow");
  for (const pole of ["schedule","defaultDose","drugName","inrMin"])
    check(A.KOPIA_CFG.includes(pole), `ustawienie "${pole}" jest na liscie do kopii`);

  /* KAZDA NAZWA Z LISTY MUSI ISTNIEC W `cfg` - inaczej whitelist milczy.
     Tak przepadl `inrEveryDays`: lista wolala go "inrInterval", czyli
     polem, ktorego w aplikacji nie ma, wiec kopia po prostu nie brala
     odstepu miedzy pomiarami INR. Nic nie krzyczalo - plik wygladal na
     kompletny az do odtworzenia.                                       */
  A.__setState({ cfg:{ inrEveryDays:42 } });
  check(A.inrOdstep() === 42, "odstep INR ustawiony na 42 dni");
  const kInr = A.zbierzKopie();
  check(kInr.cfg.inrEveryDays === 42,
        "ODSTEP MIEDZY POMIARAMI INR TRAFIA DO KOPII: " + kInr.cfg.inrEveryDays);
  /* Odtworzenie na czystej aplikacji ma dac te sama liczbe, nie domyslne 21. */
  A.__setState({ cfg:{ inrEveryDays: undefined } });
  Object.assign(A.cfg, kInr.cfg);
  check(A.inrOdstep() === 42, "i wraca z niej po odtworzeniu: " + A.inrOdstep());
  /* Zero znaczy "przypominanie wylaczone" i tez musi przezyc - inaczej
     pudelko zaczeloby pisac o INR po odtworzeniu kopii (D84).          */
  A.__setState({ cfg:{ inrEveryDays:0 } });
  check(A.zbierzKopie().cfg.inrEveryDays === 0,
        "swiadome wylaczenie przypominania o INR tez jest w kopii");
  A.__setState({ cfg:{ inrEveryDays: undefined } });

  /* ODTWARZANIE DOKLADA, NIE ZASTEPUJE - to jest ten scenariusz, w ktorym
     ludzie traca dane: "przywrocilem stara kopie i wszystko zniknelo".  */
  const stary = shift(-10), nowy = shift(-2), reczny = shift(-5);
  D({ doses:{
        [nowy]:   { 0:{ status:"taken", dose:1, source:"device", ts:at(2,20,0) } },
        [reczny]: { 0:{ status:"taken", dose:1, source:"manual", ts:at(5,20,0) } } },
      inr:{ "2026-08-02":{ value:2.2, ts:1 } } });
  const plan = A.policzOdtworzenie({
    doses:{ [stary]:  { 0:{ status:"taken", dose:1, source:"device", ts:1 } },
            [reczny]: { 0:{ status:"missed", dose:0, source:"device", ts:2 } } },
    inr:{ "2026-08-02":{ value:9.9, ts:3 }, "2026-07-15":{ value:2.8, ts:4 } } });
  check(!!plan.sciezki[`users/testuid/doses/${stary}/0`], "dzien z kopii, ktorego nie ma, dochodzi");
  check(!plan.sciezki[`users/testuid/doses/${nowy}/0`],
        "dzien, ktorego kopia nie zna, zostaje nietkniety");
  check(!plan.sciezki[`users/testuid/doses/${reczny}/0`],
        "WPIS RECZNY w telefonie wygrywa z wpisem z kopii");
  check(!plan.sciezki["users/testuid/inr/2026-08-02"],
        "istniejacy pomiar INR nie jest nadpisywany");
  check(!!plan.sciezki["users/testuid/inr/2026-07-15"], "brakujacy pomiar dochodzi");
  check(plan.dni === 1 && plan.noweInr === 1,
        "podglad liczy, co dojdzie: " + plan.dni + " dni / " + plan.noweInr + " INR");

  /* Automat do bazy: raz na dobe i nigdy z pustego kalendarza. */
  A.__resetDb();
  A.magazyn.removeItem("pillbox-kopia-dzien");
  D({ doses:{} });
  await A.kopiaAutomat();
  check(!A.__db.data?.users?.testuid?.backup, "pusty kalendarz NIE nadpisuje kopii w bazie");
  D({ doses:{ [shift(-1)]:{ 0:{ status:"taken", dose:1, source:"device", ts:at(1,20,0) } } } });
  await A.kopiaAutomat();
  check(!!A.__db.data?.users?.testuid?.backup?.[today], "kopia dobowa trafia do bazy");
  const ile = A.__db.writes.length;
  await A.kopiaAutomat();
  check(A.__db.writes.length === ile, "druga proba tego samego dnia nic nie zapisuje");
  check(A.KOPIE_W_BAZIE === 3, "trzymamy trzy ostatnie kopie");

  /* ODTWARZANIE Z BAZY (D85). Kuba: "a jak uzyskac ta kopie z bazy?".
     Do .63 nie bylo jak - kopia dobowa istniala, ale jedyna droga do niej
     szla przez konsole Firebase. Kopia, ktorej nie da sie odtworzyc, nie
     jest kopia.                                                        */
  check(A.kopiaCzytelna({ doses:{}, wersja:A.KOPIA_WERSJA }) === true, "kopia z ta wersja przechodzi");
  check(A.kopiaCzytelna({ doses:{}, wersja:A.KOPIA_WERSJA + 1 }) === false,
        "kopia z NOWSZEJ wersji aplikacji odrzucona");
  check(A.kopiaCzytelna({ wersja:A.KOPIA_WERSJA }) === false, "kopia bez dawek odrzucona");
  check(A.kopiaCzytelna(null) === false && A.kopiaCzytelna("smiec") === false,
        "smiec odrzucony");

  A.__resetDb();
  D({ doses:{ [shift(-1)]:{ 0:{ status:"taken", dose:1, source:"device", ts:at(1,20,0) } } } });
  A.magazyn.removeItem("pillbox-kopia-dzien");
  await A.kopiaAutomat();
  await window.kopieZBazy();
  const lista = document.getElementById("kopieBazaLista").innerHTML;
  check(lista.includes("odtworzZBazy("), "lista kopii z bazy daje sie kliknac");
  check(lista.includes("dzisiaj"), "z wiekiem kopii, nie sama data");
  check(lista.includes("1 dzień"), "i z tym, co w niej jest");

  /* Kopia uszkodzona ma byc WIDOCZNA. "Mam trzy kopie" i "mam trzy pliki,
     z ktorych dwa sa smieciem" nie moga wygladac tak samo.             */
  A.__db.sprawdzajReguly = false;
  A.__db.data.users.testuid.backup["2026-01-01"] = { wersja:99 };
  await window.kopieZBazy();
  const zeSmieciem = document.getElementById("kopieBazaLista").innerHTML;
  check(zeSmieciem.includes("nieczytelna"), "uszkodzona kopia jest widoczna, nie ukryta");
  check(!zeSmieciem.includes('odtworzZBazy(\'2026-01-01\')'), "i nie da sie jej kliknac");
  delete A.__db.data.users.testuid.backup["2026-01-01"];
  A.__db.sprawdzajReguly = true;

  /* Odtworzenie: kalendarz czysczymy, kopia w bazie zostaje - powinna
     dolozyc z powrotem ten jeden dzien.                                */
  D({ doses:{} });
  const pOdt = window.odtworzZBazy(today);
  /* odtworzZBazy() pyta baze ZANIM pokaze pytanie, wiec cfResolve musi
     poczekac, az pytanie w ogole wstanie - inaczej rozstrzygamy obietnice,
     ktorej jeszcze nie ma.                                             */
  for (let i = 0; i < 50 &&
       !document.getElementById("confirm").classList.contains("show"); i++)
    await new Promise(r => setTimeout(r, 0));
  window.cfResolve(true);
  await pOdt;
  check(A.__db.data?.users?.testuid?.doses?.[shift(-1)]?.["0"]?.status === "taken",
        "dzien z kopii w bazie wraca do kalendarza");

  /* Pytanie MUSI mowic, skad kopia - "z bazy" i "z pliku" to inne ryzyko. */
  const zrodloOdt = html.slice(html.indexOf("async function odtworzKopie"),
                               html.indexOf("window.kopiaWybrana"));
  check(zrodloOdt.includes("zapiszPewnie("), "odtwarzanie idzie przez kolejke zapisow");
  check(zrodloOdt.includes("${skad}"), "pytanie mowi, z ktorej kopii odtwarzamy");

  /* Jedno odtwarzanie na obie drogi. Druga kopia tego kodu zgubilaby
     ktorys z warunkow D81, a kazdy broni przed innym sposobem utraty. */
  {
    const js = html.slice(html.indexOf('<script type="module">'))
                   .replace(/\/\*[\s\S]*?\*\//g, "");
    check((js.match(/policzOdtworzenie\(/g) || []).length === 2,
          "policzOdtworzenie() wolane z jednego miejsca (plus definicja)");
    check((js.match(/kopiaCzytelna\(/g) || []).length === 4,
          "kontrola czytelnosci wspolna dla pliku i bazy");
  }

  /* Telegram: dopoki nie wlaczony, token nigdzie nie lezy. */
  check(A.tgKopiaUst() === null, "kopia na Telegram domyslnie wylaczona");
  const zrodloTgK = html.slice(html.indexOf("window.tgKopiaWlacz"),
                               html.indexOf("window.tgKopiaWylacz"));
  check(zrodloTgK.includes("askConfirm("), "wlaczenie pyta o zgode na token w telefonie");
  check(zrodloTgK.includes("tego telefonu"), "i mowi wprost, gdzie token zamieszka");

  /* Cicha kopia (D85). Kuba: "zeby nie pokazywala sie wiadomosc czy cos
     w powiadomieniach". Sprawdzamy OBIE polowy odpowiedzi - samo
     disable_notification zdejmuje tylko dzwiek.                       */
  const TOKEN = "1234567890:AAHtestowytokendlugimadwadziesciacos";
  A.__setTelegram({});
  A.magazyn.setItem(A.TG_KOPIA_KLUCZ, JSON.stringify({ token:TOKEN, chat:"111", dzien:"" }));
  D({ doses:{ [shift(-1)]:{ 0:{ status:"taken", dose:1, source:"device", ts:at(1,20,0) } } } });
  await window.kopiaNaTelegram(true);
  check(A.__tgWyslane.length === 1, "kopia poszla na Telegram");
  check(A.__tgWyslane[0].pola.disable_notification === "true",
        "i poszla po cichu (disable_notification)");
  check(A.__tgWyslane[0].pola.chat_id === "111",
        "bez osobnego czatu ladauje tam, gdzie powiadomienia");

  /* Osobny czat na kopie: to on daje cisze zupelna, bo wolno go wyciszyc. */
  check(A.tgCzatKopii({ chat:"111" }) === "111", "puste chatKopii = czat powiadomien");
  check(A.tgCzatKopii({ chat:"111", chatKopii:"-100222" }) === "-100222",
        "ustawiony chatKopii wygrywa");
  A.magazyn.setItem(A.TG_KOPIA_KLUCZ,
    JSON.stringify({ token:TOKEN, chat:"111", chatKopii:"-100222", dzien:"" }));
  A.__tgWyslane.length = 0;
  await window.kopiaNaTelegram(true);
  check(A.__tgWyslane[0]?.pola.chat_id === "-100222", "kopia idzie na osobny czat");
  check(A.__tgWyslane[0]?.pola.disable_notification === "true",
        "i tam tez po cichu");

  /* Zapis czatu: smiec odrzucamy, puste pole wraca do czatu powiadomien. */
  document.getElementById("tgKopiaChat").value = "abc";
  window.tgKopiaCzatZapisz();
  check(A.tgKopiaUst().chatKopii === "-100222", "smiec w polu nie nadpisuje czatu");
  document.getElementById("tgKopiaChat").value = "";
  window.tgKopiaCzatZapisz();
  check(A.tgKopiaUst().chatKopii === "", "puste pole wraca na czat powiadomien");
  check(A.tgKopiaUst().token === TOKEN, "i nie gubi tokenu przy okazji");
  check(A.tgKopiaUst().dzien === "", "zmiana czatu kasuje znacznik ostatniej wysylki");

  /* Szukanie grupy: czat PRYWATNY odrzucamy, bo jego wyciszenie zabraloby
     ostrzezenia o dawce - czyli to, czego ta funkcja ma nie ruszyc.     */
  const kod = A.tgKodParowania();
  A.__setTelegram({ getUpdates:{ ok:true, result:[
    { message:{ text:"kopie " + kod, chat:{ id:999, type:"private", first_name:"Kuba" } } } ] } });
  await window.tgKopiaCzatZnajdz();
  check(document.getElementById("tgKopiaChat").value === "",
        "czat prywatny nie zostaje czatem na kopie");
  A.__setTelegram({ getUpdates:{ ok:true, result:[
    { message:{ text:"/kopia " + kod, chat:{ id:-100333, type:"supergroup", title:"PillBox kopie" } } } ] } });
  await window.tgKopiaCzatZnajdz();
  check(document.getElementById("tgKopiaChat").value === "-100333", "grupa z kodem zostaje znaleziona");
  check(document.getElementById("tgKopiaCzatMsg").textContent.includes("PillBox kopie"),
        "i widac, ktora to grupa");

  /* Bez kodu nie ma czatu - ta sama zasada co przy parowaniu bota. */
  document.getElementById("tgKopiaChat").value = "";
  A.__setTelegram({ getUpdates:{ ok:true, result:[
    { message:{ text:"czesc", chat:{ id:-100444, type:"supergroup", title:"Obca grupa" } } } ] } });
  await window.tgKopiaCzatZnajdz();
  check(document.getElementById("tgKopiaChat").value === "",
        "grupa bez kodu parowania nie przechodzi");

  /* Kod parowania musi stac PRZY polu na czat. Bez niego "Znajdz grupe"
     nie ma czego szukac, a kod jest w zwinietej instrukcji nad spodem
     ekranu - Kuba: "ja nie rozumiem tej instrukcji".                  */
  A.magazyn.setItem(A.TG_KOPIA_KLUCZ, JSON.stringify({ token:TOKEN, chat:"111", dzien:"" }));
  document.getElementById("tgKopiaCzatMsg").textContent = "";
  A.renderTgStan();
  const pod = document.getElementById("tgKopiaCzatMsg").textContent;
  check(pod.includes(A.tgKodParowania()), "kod parowania stoi przy polu na czat");
  check(pod.includes("/kopia"), "razem z poleceniem, ktore ma wyslac");
  check(document.getElementById("tgKopiaCzatBox").hidden === false,
        "pole na czat widac, gdy kopia wlaczona");
  A.magazyn.removeItem(A.TG_KOPIA_KLUCZ);
  A.renderTgStan();
  check(document.getElementById("tgKopiaCzatBox").hidden === true,
        "i znika, gdy kopia wylaczona");

  /* Wlaczenie kopii MUSI odswiezyc karte w Powiadomieniach, nie tylko
     linijke w Diagnostyce - to sa dwa rozne ekrany i do D85 przelaczniki
     rysowaly tylko ten drugi.                                          */
  {
    const js = html.slice(html.indexOf('<script type="module">'));
    const bezKom = js.replace(/\/\*[\s\S]*?\*\//g, "");
    /* Poza samym helperem renderKopiaStan() wolno wolac JEDNEMU miejscu -
       ekranowi Diagnostyki, ktory rysuje wlasnie te linijke. Kazde inne
       wywolanie to znowu pomylka dwoch ekranow.                        */
    const bezHelpera = bezKom.replace(
      "function odswiezKopie(){ renderKopiaStan(); renderTgStan(); }", "");
    check((bezHelpera.match(/\brenderKopiaStan\(\);/g) || []).length === 1,
          "renderKopiaStan() wola juz tylko Diagnostyka");
    check((bezKom.match(/\bodswiezKopie\(\);/g) || []).length === 4,
          "cztery przelaczniki kopii odswiezaja oba ekrany naraz");
  }

  /* Wiek kopii zamiast surowej daty (D85). Kuba: "a jak nie otwieram apki
     codziennie" - odpowiedz musi byc WIDOCZNA na ekranie, nie tylko
     w rozmowie. Data "2026-07-30" wyglada identycznie jak dzisiejsza.  */
  check(A.wiekKopiiTxt(today) === "dzisiaj", "dzisiejsza kopia: 'dzisiaj'");
  check(A.wiekKopiiTxt(shift(-1)) === "wczoraj", "wczorajsza: 'wczoraj'");
  check(A.wiekKopiiTxt(shift(-19)) === "19 dni temu", "starsza: liczba dni");
  check(A.wiekKopiiTxt("") === "" && A.wiekKopiiTxt("smiec") === "",
        "brak daty nie udaje wieku");
  check(A.dniOdDaty(shift(-5)) === 5, "liczenie dni bez pomylki o jeden");
  check(A.dniOdDaty(shift(1)) === -1, "data z przyszlosci nie wywraca licznika");
  check(A.KOPIA_STARA_BAZA === 3 && A.KOPIA_STARA_TG === 14,
        "progi: doba x3 dla bazy, tydzien x2 dla Telegrama");

  /* Zolty kolor pojawia sie DOPIERO po progu - inaczej uczy przewijac. */
  A.magazyn.setItem("pillbox-kopia-dzien", shift(-1));
  A.renderKopiaStan();
  const swieza = document.getElementById("kopiaStan").innerHTML;
  check(swieza.includes("wczoraj"), "Diagnostyka podaje wiek kopii w bazie");
  check(!swieza.includes("--warn"), "swieza kopia nie krzyczy");
  A.magazyn.setItem("pillbox-kopia-dzien", shift(-A.KOPIA_STARA_BAZA));
  A.renderKopiaStan();
  const stara = document.getElementById("kopiaStan").innerHTML;
  check(stara.includes("--warn"), "kopia starsza niz prog robi sie zolta");
  check(stara.includes("przy otwarciu aplikacji"),
        "i mowi, co zrobic, zeby przestala");
  A.magazyn.removeItem("pillbox-kopia-dzien");

  /* To samo na karcie Telegrama, ale z wlasnym progiem. */
  A.magazyn.setItem(A.TG_KOPIA_KLUCZ,
    JSON.stringify({ token:TOKEN, chat:"111", dzien:shift(-A.KOPIA_STARA_TG) }));
  A.renderTgStan();
  check(document.getElementById("tgKopiaBox").innerHTML.includes("--warn"),
        "zalegla kopia na Telegram tez robi sie zolta");
  A.magazyn.setItem(A.TG_KOPIA_KLUCZ,
    JSON.stringify({ token:TOKEN, chat:"111", dzien:shift(-(A.KOPIA_STARA_TG - 1)) }));
  A.renderTgStan();
  check(!document.getElementById("tgKopiaBox").innerHTML.includes("--warn"),
        "dzien przed progiem jeszcze nie");

  /* Instrukcja mowi wprost, ze bot zostaje ten sam. To bylo pierwsze
     pytanie Kuby po przeczytaniu poprzedniej wersji.                  */
  const pomoc = html.slice(html.indexOf('id="tab-help"'), html.indexOf('id="tab-ev"'));
  check(/Nowego bota NIE zakładasz/.test(pomoc), "Instrukcja mowi, ze nowy bot nie jest potrzebny");
  check(/Same dawki są bezpieczne/.test(pomoc),
        "Instrukcja mowi, ze nieotwieranie apki nie gubi dawek");
  check(pomoc.includes("Wycisz"), "i konczy sie wyciszeniem grupy");
}

/* ═══ ZADNA AKCJA NIE MOZE WYWALIC SIE NA PUSTYM STANIE ═══

   Kontrola klasy, nie pojedynczego przypadku. Akcje uzytkownika NIE ida
   przez oslone rysowania (i slusznie - zapis, ktory sie nie udal, ma
   krzyczec), wiec wyjatek w takiej funkcji konczy sie tak: czlowiek
   naciska przycisk i NIE DZIEJE SIE NIC, bez slowa wyjasnienia. Slad
   zostaje wylacznie w konsoli przegladarki, do ktorej nikt nie zaglada.

   Tak wyszedl raport dla lekarza: `+select.value` przy pustej liscie daje
   zero dni, `collectRows(0)` zwraca zero wierszy, a `rows[0].key` leci
   wyjatkiem. `renderAnalysis()` dwie funkcje obok miala na to zapas od
   dawna - a raport i CSV nie.

   Bierzemy funkcje BEZARGUMENTOWE, czyli te, ktore przycisk woła wprost. */
/* ═══ DRGNIECIA STYKU KONTAKTRONU — POMIAR, NIE OZDOBA ═══

   Zgloszenie Kuby: "jak zakrece, to pudelko pokazuje sie jako zamkniete,
   a pozniej sie otwiera i dostaje zwiechy". Pudelko odfiltrowuje odbicia
   od 1.47.3, ale je LICZY - bo tylko ta liczba rozstrzyga, czy zostalo
   jeszcze cos sprzetowego (przesuniety magnes), czy sprawa byla w kodzie. */
head("Diagnostyka pokazuje drgniecia styku");
{
  const devInfo = () => document.getElementById("devInfo").innerHTML;
  const stan = d => ({ battery:80, volt:3.9, lastSeen:Math.floor(Date.now()/1000),
                       boots:10, queued:0, ssid:"Dom", rssi:-60, ...d });

  A.renderStatus(stan({}));
  check(!devInfo().includes("Drgnięć"),
        "starszy firmware nie przysyla licznika - nie zmyslamy pola");

  A.renderStatus(stan({ reedBounce: 0 }));
  check(!devInfo().includes("Drgnięć"),
        "zero drgnien to nie jest wiadomosc - nie zasmiecamy ekranu");

  A.renderStatus(stan({ reedBounce: 7 }));
  check(devInfo().includes("Drgnięć styku") && devInfo().includes("7"),
        "kilka drgnien widac jako liczbe, bez straszenia");
  check(!devInfo().includes("sprawdź magnes"),
        "i bez podpowiedzi, ktora przy siedmiu nic nie znaczy");

  /* TWARDE RESTARTY - drugi pomiar z tej samej serii (D96). Po restarcie
     pudelko zapomina, czy dawka byla dzis wzieta, wiec raz pika "juz
     brales", a raz nie. Bez tej liczby to wyglada na kaprys. */
  A.renderStatus(stan({ resetow: 0 }));
  check(!devInfo().includes("Restartów"), "zero restartow to nie jest wiadomosc");
  A.renderStatus(stan({ resetow: 3, resetPowod: "wybudzenie ze snu" }));
  check(devInfo().includes("Restartów pudełka") && devInfo().includes("3"),
        "liczba restartow widoczna");
  check(!devInfo().includes("to nie jest normalne"),
        "zwykly powod nie straszy");
  A.renderStatus(stan({ resetow: 5, resetPowod: "SPADEK NAPIĘCIA" }));
  check(devInfo().includes("SPADEK NAPIĘCIA") && devInfo().includes("to nie jest normalne"),
        "spadek napiecia mowi wprost, ze cos jest nie tak");
  A.renderStatus(stan({ resetow: 2, resetPowod: "BŁĄD PROGRAMU" }));
  check(devInfo().includes("to nie jest normalne"), "blad programu tak samo");

  /* CZUWANIE PRZY OTWARTYM WIECZKU - trzeci pomiar z tej serii (D99).
     Kuba trzy razy zglosil "otwieram, pika, i przez minute nic w
     aplikacji". Z zewnatrz "nic" wyglada tak samo, gdy nie wstaje radio,
     gdy nie odpowiada baza i gdy to telefon nie odswieza - a to trzy
     zupelnie rozne naprawy. Te dwie liczby je rozdzielaja.            */
  A.renderStatus(stan({}));
  check(!devInfo().includes("Po otwarciu"),
        "starszy firmware nie przysyla pomiaru - nie zmyslamy pola");

  /* STAN WIECZKA NA EKRANIE, NA KTORYM SIE SPRAWDZA (D100).
     Baner "Pudelko jest otwarte" stoi w sekcji tab-cal. Kuba sprawdzal
     pudelko z Diagnostyki i Historii - osobnych sekcji, przy schowanym
     tab-cal - wiec baner nie mial jak sie pokazac i "zameldowane w
     cwiercsekundy" wygladalo dokladnie tak samo jak zerwane WiFi. */
  A.renderStatus(stan({ boxOpen: true, openSince: 1750000000 }));
  check(devInfo().includes("Wieczko") && devInfo().includes("otwarte"),
        "otwarte wieczko widac takze w Diagnostyce, nie tylko w Kalendarzu");
  A.renderStatus(stan({ boxOpen: false }));
  check(devInfo().includes("Wieczko") && devInfo().includes("zamknięte"),
        "i zamkniete tak samo - inaczej brak wiersza znaczylby dwie rzeczy");
  /*  BRAK POLA TO TRZECI STAN, NIE DRUGI (D144).

      Do `2026-10-08.106` wiersz po prostu znikal - a ekran bez wiersza
      czyta sie jak "wszystko w porzadku". Starszy program pudelka
      `boxOpen` nie wysyla wcale (doszlo w 0.8.0), wiec czlowiek otwiera
      wieczko, patrzy w aplikacje i widzi to samo co przy zamknietym.
      Szuka wtedy usterki w aplikacji albo w kontaktronie, a brakuje
      WGRANIA PROGRAMU. Kuba zglosil ten objaw dwa razy, raz o kazdym
      pudelku - za pierwszym razem kosztowal cala runde diagnostyki.  */
  A.renderStatus(stan({}));
  check(devInfo().includes("Wieczko"), "wiersz zostaje takze bez pola z pudelka");
  check(!/zamknięte/.test(devInfo()), "ale nie zmyslamy 'zamkniete'");
  check(/1\.53\.0/.test(devInfo()),
        `mowi, ktorej wersji programu to wymaga ("${devInfo().match(/Wieczko[^<]*<[^>]*>([^<]*)/)?.[1]}")`);

  A.renderStatus(stan({ netMs: 1840, lidMs: 2610 }));
  check(devInfo().includes("Po otwarciu wieczka"), "pomiar widoczny w Diagnostyce");
  check(devInfo().includes("radio 1.8 s") && devInfo().includes("baza 2.6 s"),
        "obie liczby w sekundach, bo w milisekundach nikt tego nie czyta");
  check(!devInfo().includes("nie wstało"), "przy udanym czuwaniu nikt nie straszy");

  A.renderStatus(stan({ netMs: -1, lidMs: -1 }));
  check(devInfo().includes("nie wstało") && devInfo().includes("bez odpowiedzi"),
        "'nie zdazylo' mowi wprost, ktory z dwoch krokow zawiodl");

  A.renderStatus(stan({ netMs: 900, lidMs: -1 }));
  check(devInfo().includes("radio 0.9 s") && devInfo().includes("bez odpowiedzi"),
        "radio wstalo, a baza nie odpowiedziala - to osobny trop");

  A.renderStatus(stan({ reedBounce: A.REED_DRGANIA_DUZO + 1 }));
  check(devInfo().includes("sprawdź magnes"),
        "dopiero setki mowia wprost, ze to sprzet, a nie kod");
  check(!/undefined|NaN/.test(devInfo()), "i nigdzie nie ma undefined/NaN");
}

head("Zadna akcja uzytkownika nie wywala sie na pustym stanie");
{
  const bezArgumentow = [...html.matchAll(/window\.([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?\(\s*\)\s*=>/g)]
                          .map(m => m[1]);
  /* Te trzy wychodza poza aplikacje: przeladowanie strony, wylogowanie
     i czyszczenie pamieci podrecznej. W tescie nie ma czego przeladowac. */
  const pomijamy = new Set(["wyczyscCache", "fbSignOut", "odswiez"]);
  const doSprawdzenia = bezArgumentow.filter(n => !pomijamy.has(n));
  check(doSprawdzenia.length >= 15,
        `jest co sprawdzac: ${doSprawdzenia.length} akcji bezargumentowych`);

  /* DWA STANY, nie jeden. Pusty lapie „nie ma czego pokazac", ale wlasnie
     na PELNYM wychodzil raport dla lekarza: `rows[0].key` w `.filter()`
     po PUSTEJ liscie nigdy sie nie wykonuje, wiec przy zerze pomiarow
     i zerze wersji rozpisania blad byl niewidzialny. Wychodzil dopiero
     wtedy, gdy bylo co filtrowac - czyli u kogos, kto uzywa aplikacji. */
  const stany = {
    /* PUSTY znaczy TEZ puste listy wyboru. Element `<select>` w atrapie
       nie ma opcji dopoki ktos ich nie wstawi, a w przegladarce moze byc
       pusty po nieudanym renderze - i wtedy `+select.value` daje ZERO.
       Wlasnie tak wywracal sie raport dla lekarza. Bez wyzerowania tych
       pol test mierzylby wartosc zostawiona przez wczesniejszy blok.   */
    "pusty": () => { A.__resetDb(); D({ doses:{}, inr:{}, events:[] });
                     A.__setState({ dosePlans:{}, tags:{} });
                     for (const id of ["repRange", "anRange", "inrEvery"])
                       document.getElementById(id).value = ""; },
    "z danymi": () => {
      A.__resetDb();
      D({ doses:{ [shift(-1)]:{ 0:{ status:"taken", dose:1, source:"device",
                                    ts:at(1,20,0), openTs:at(1,20,0) } } },
          inr:{ "2026-08-01":{ value:2.4, ts:1 } },
          events:[{ id:"e1", type:"open", ts:at(1,20,0), battery:80, volt:3.9, slot:0 }] });
      A.__setState({ dosePlans:{ "2026-07-01":{ dd:1 } }, tags:{ [shift(-1)]:{ abx:true } } });
    }
  };

  for (const [opis, ustaw] of Object.entries(stany)){
    ustaw();
    const wywalone = [];
    for (const n of doSprawdzenia){
      const f = globalThis.window[n];
      if (typeof f !== "function"){ wywalone.push(`${n}: nie jest funkcja`); continue; }
      try {
        const w = f();
        /* Obietnicy nie czekamy do konca - askConfirm() czeka na czlowieka.
           Chodzi o wyjatek RZUCONY OD RAZU, przy pierwszym przebiegu.     */
        if (w && typeof w.catch === "function") w.catch(() => {});
      } catch (e){ wywalone.push(`${n}: ${e.message}`); }
    }
    check(wywalone.length === 0,
          `stan "${opis}": zadna akcja nie rzuca wyjatku ` +
          `(${wywalone.join("; ") || "czysto"})`);
  }
  document.getElementById("repRange").value = "30";   // dla dalszych blokow
}

head("Pomiar INR: usuwanie i poprawianie");
{
  A.__resetDb();
  D({ inr:{ "2026-08-10":{ value:3.6, ts:1 }, "2026-08-01":{ value:2.4, ts:2 } } });
  const pUsun = window.delInr("2026-08-10");
  window.cfResolve(true);
  await pUsun;
  check(A.__db.data?.users?.testuid?.inr?.["2026-08-10"] === null ||
        A.__db.data?.users?.testuid?.inr?.["2026-08-10"] === undefined,
        "usuniety pomiar znika z bazy");
  check(A.inr["2026-08-10"] === undefined, "i z lokalnej kopii, bez czekania na nasluch");
  check(A.inr["2026-08-01"]?.value === 2.4, "a pozostale zostaja");

  const zrodloDel = html.slice(html.indexOf("window.delInr"), html.indexOf("window.edytujInr"));
  check(zrodloDel.includes("zapiszPewnie("), "usuwanie idzie przez kolejke zapisow");
  check(!/\bremove\(ref\(/.test(zrodloDel), "i nie siega juz po gole remove()");

  /* Zadne inne miejsce nie moze omijac kolejki. Test-straznik na przyszlosc. */
  {
    const js = html.slice(html.indexOf('<script type="module">'));
    const bezKomentarzy = js.replace(/\/\*[\s\S]*?\*\//g, "");
    const gole = [...bezKomentarzy.matchAll(/\b(set|remove)\(ref\(/g)];
    check(gole.length === 0,
          `zaden zapis nie omija zapiszPewnie() (znaleziono ${gole.length})`);
  }

  /* Poprawianie: literowka w wyniku przesuwa termin nastepnego pomiaru
     i zmienia ocene "w zakresie / poza zakresem" - to nie jest drobiazg. */
  D({ inr:{ "2026-08-10":{ value:3.6, ts:1, note:"po antybiotyku" } } });
  window.edytujInr("2026-08-10");
  check(document.getElementById("inrDate").value === "2026-08-10", "data trafia do formularza");
  check(document.getElementById("inrVal").value === "3.6", "wartosc tez: " + document.getElementById("inrVal").value);
  check(document.getElementById("inrNote").value === "po antybiotyku", "razem z notatka");
  check(document.getElementById("inrAddMsg").textContent.includes("nadpisze"),
        "i widac, ze zapis nadpisze poprzedni wpis");
  window.edytujInr("2026-01-01");
  check(document.getElementById("inrDate").value === "2026-08-10",
        "poprawianie nieistniejacego pomiaru nic nie zmienia");
}

/* ═══ WPISANY WYNIK MUSI WYCISZYC PUDELKO (D84) ═══

   Cala konstrukcja przypomnien o INR stoi na jednym zdaniu: "po wpisaniu
   wyniku aplikacja przesuwa `inrDue` na nastepny termin, pudelko widzi
   inna date, zeruje maske i nie ma o czym pisac". Firmware mial na to
   23 kontrole. Aplikacja - czyli ta strona, ktora ma date PRZESUNAC -
   nie miala ani jednej; `addInr()` nie bylo dotkniete zadnym testem.
   Dokladnie lekcja B19: mechanizm sprawdzony, okablowanie nie.        */
head("Wpisany wynik INR przesuwa termin - i wycisza pudelko");
{
  A.__resetDb();
  const dzis = A.todayKey();
  const przes = (n) => { const d = new Date(dzis + "T12:00:00");
                         d.setDate(d.getDate() + n); return A.dateKey(d); };
  A.__setState({ cfg:{ inrEveryDays:21, inrMin:2, inrMax:3 },
                 inr:{ [przes(-21)]: { value:2.5, ts:1 } } });
  check(A.inrTerminKey() === dzis, "termin wypada dzis: " + A.inrTerminKey());

  document.getElementById("inrDate").value = dzis;
  document.getElementById("inrVal").value  = "2,6";
  document.getElementById("inrNote").value = "";
  await window.addInr();

  check(A.inr[dzis]?.value === 2.6,
        "wynik ODRAZU w lokalnej kopii, bez czekania na nasluch");
  check(A.inrTerminKey() === przes(21),
        "termin przesuniety o odstep: " + A.inrTerminKey() + " (oczekiwane " + przes(21) + ")");
  check(A.cfg.inrDue === przes(21), "cfg.inrDue zna nowy termin: " + A.cfg.inrDue);
  check(A.__db.data?.devices?.pillbox01?.config?.inrDue === przes(21),
        "I TRAFIL DO BAZY - bez tego pudelko pisze dalej: " +
        A.__db.data?.devices?.pillbox01?.config?.inrDue);

  /* Przecinek zamiast kropki, bo tak wpisuje sie na polskiej klawiaturze. */
  check(A.inr[dzis].ts > 0, "wpis ma znacznik czasu");

  /* Data z przyszlosci cicho wylaczalaby przypominanie: inrTerminKey()
     bierze NAJPOZNIEJSZY wpis, wiec literowka w roku przesuwa termin
     o rok i nikt sie o tym nie dowiaduje.                             */
  const ileByloPrzed = Object.keys(A.inr).length;
  document.getElementById("inrDate").value = przes(3);
  document.getElementById("inrVal").value  = "2,2";
  await window.addInr();
  check(Object.keys(A.inr).length === ileByloPrzed, "pomiar z przyszlosci nie wchodzi");
  check(document.getElementById("inrAddMsg").textContent.includes("przyszłości"),
        "i widac dlaczego: " + document.getElementById("inrAddMsg").textContent);

  /* Usuniecie ostatniego pomiaru musi termin COFNAC - inaczej po skasowaniu
     literowki pudelko milczaloby az do nastepnego wpisu.               */
  const pUsun2 = window.delInr(dzis);
  window.cfResolve(true);
  await pUsun2;
  check(A.cfg.inrDue === dzis,
        "po skasowaniu wyniku termin wraca na poprzedni: " + A.cfg.inrDue);
}

head("Historia rozpisania dawki");
{
  const wczoraj = shift(-1), dawno = shift(-30);

  /* Bez historii - zachowanie jak dotad (plan biezacy dla wszystkich dni).
     Zero regresji dla danych sprzed tej zmiany.                        */
  D({ cfg:{ defaultDose:1.5 }, dosePlans:{} });
  check(A.dawkaNaDzien(dawno) === 1.5, "bez historii liczy sie plan biezacy");
  check(A.planNaDzien(dawno) === null, "i nie ma czego szukac w historii");

  /* Z historia: 1 tabletka do wczoraj, 1,5 od dzis. */
  D({ cfg:{ defaultDose:1.5 },
      dosePlans:{ [shift(-60)]:{ dd:1 }, [today]:{ dd:1.5 } } });
  check(A.dawkaNaDzien(dawno) === 1, "dzien sprzed korekty ma SWOJ plan (1 tabl.)");
  check(A.dawkaNaDzien(wczoraj) === 1, "wczoraj tez");
  check(A.dawkaNaDzien(today) === 1.5, "dzis obowiazuje plan nowy");
  check(A.dawkaNaDzien(shift(3)) === 1.5, "i w przyszlosci tez");

  /* To jest sedno: dzien z jedna wzieta tabletka NIE robi sie zolty
     dlatego, ze pol roku pozniej lekarz podniosl dawke.                */
  D({ cfg:{ defaultDose:1.5 },
      dosePlans:{ [shift(-60)]:{ dd:1 }, [today]:{ dd:1.5 } },
      doses:{ [wczoraj]: { 0:{ status:"taken", dose:1, source:"device", ts:at(1,20,0) } } } });
  check(A.dayStatus(wczoraj) === "taken",
        "pelna dawka wedlug planu Z TAMTEGO DNIA zostaje pelna: " + A.dayStatus(wczoraj));

  /* Rozpisanie tygodniowe tez jest wersjonowane. */
  D({ cfg:{ defaultDose:1 },
      dosePlans:{ [shift(-60)]:{ dd:1, dw:[2,2,2,2,2,2,2] } } });
  check(A.dawkaNaDzien(dawno) === 2, "historia z rozpisaniem tygodniowym dziala");
  D({ cfg:{ defaultDose:1 }, dosePlans:{ [shift(-60)]:{ dd:1, dw:[0,1,2] } } });
  check(A.dawkaNaDzien(dawno) === 1,
        "niekompletne rozpisanie w historii odrzucamy w calosci (jak w cfg)");

  /* Wyjatek na konkretna date bije wszystko - to on jest najswiezsza
     wiedza o tym, co lekarz zalecil na TEN dzien.                      */
  D({ cfg:{ defaultDose:1.5, doseDays:{ [dawno]: 0 } },
      dosePlans:{ [shift(-60)]:{ dd:1 } } });
  check(A.dawkaNaDzien(dawno) === 0, "wyjatek na date wygrywa z historia planu");

  /* Zapis: nowa wersja tylko wtedy, gdy plan sie NAPRAWDE zmienil. */
  A.__resetDb();
  D({ cfg:{ defaultDose:1 }, dosePlans:{ [shift(-10)]:{ dd:1 } } });
  await A.zapiszPlanDnia();
  check(!A.__db.data?.users?.testuid?.dosePlans?.[today],
        "ten sam plan nie dokłada wpisu do historii");
  D({ cfg:{ defaultDose:2 }, dosePlans:{ [shift(-10)]:{ dd:1 } } });
  await A.zapiszPlanDnia();
  const wpisP = A.__db.data?.users?.testuid?.dosePlans?.[today];
  check(wpisP?.dd === 2, "zmieniony plan zapisuje sie z data OD DZIS");
  check(typeof wpisP?.ts === "number", "ze znacznikiem czasu");

  /* Historia mieszka pod uzytkownikiem, NIE w konfiguracji urzadzenia:
     pudelko pobiera config.json W CALOSCI i parsuje w RAM-ie ESP32,
     wiec rosnaca lista wersji planu przewrocilaby mu odczyt ustawien. */
  check(!A.__db.data?.devices?.pillbox01?.config?.dosePlans,
        "historia NIE trafia do konfiguracji pudelka");
  const zrodloPlan = html.slice(html.indexOf("async function zapiszPlanDnia"),
                                html.indexOf("window.saveConfig"));
  check(zrodloPlan.includes("zapiszPewnie("), "zapis idzie przez zapiszPewnie()");
  check(zrodloPlan.includes("${korzenDanych()}/dosePlans/"), "pod galaz uzytkownika");

  /* Widac ja w Ustawieniach - inaczej dane sa, ale nikt nie wie o ich
     istnieniu, a od nich zalezy, jak liczone sa dni sprzed korekty.   */
  A.__setState({ cfg:{}, dosePlans:{ "2026-07-01":{ dd:1 },
                                     "2026-08-01":{ dd:1.5, dw:[1.5,1.5,1,1.5,1.5,1.5,1.5] } } });
  A.renderPlanList();
  const lista = document.getElementById("planList").textContent;
  check(lista.includes("1 lipca 2026") && lista.includes("1 sierpnia 2026"),
        "lista pokazuje obie wersje planu");
  check(lista.includes("obowiązuje"), "i zaznacza, ktora obowiazuje teraz");
  check(/Wt 1(?!,)/.test(lista), "rozpisanie tygodniowe czytane od poniedzialku: " + lista.slice(0,90));
  A.__setState({ dosePlans:{} });
  A.renderPlanList();
  check(document.getElementById("planList").textContent.includes("nie zmieniało się"),
        "bez historii mowi wprost, ze zmian nie bylo");

  /* Raport dla lekarza: dawka 1 w czerwcu i 1,5 w sierpniu to nie ta sama
     terapia, choc obie sa "pelne". Bez tej tabeli kolumna tabletek myli. */
  D({ cfg:{ defaultDose:1.5 }, dosePlans:{ [shift(-10)]:{ dd:1.5 } },
      doses:{ [shift(-1)]: { 0:{ status:"taken", dose:1.5, source:"device", ts:at(1,20,0) } } } });
  document.getElementById("repRange").value = "30";
  window.makeReport();
  const rap = document.getElementById("report").innerHTML;
  check(/Zmiany rozpisania w tym okresie/.test(rap), "raport wymienia zmiany rozpisania");
  check(rap.includes(shift(-10)), "z data obowiazywania");
}

head("Wykresy analizy");
{
  /* Siatka rytmu liczy status TA SAMA funkcja co kalendarz. Gdyby liczyla
     inaczej, jedna z dwoch kratek klamalaby o wzietej dawce.           */
  D({ doses:{
    [shift(-1)]: { 0:{ status:"taken",  dose:1,   source:"device", ts:at(1,20,0) } },
    [shift(-2)]: { 0:{ status:"taken",  dose:0.5, source:"device", ts:at(2,20,0) } },
    [shift(-3)]: { 0:{ status:"missed", dose:0,   source:"device", ts:at(3,20,0) } } } });
  const dni = A.dniRytmu(10);
  const wg = k => dni.find(d => d.key === k);
  check(wg(shift(-1)).status === A.dayStatus(shift(-1)), "kratka bierze status z kalendarza");
  check(wg(shift(-2)).status === "partial", "mniejsza dawka ma wlasny status");
  check(wg(shift(-3)).status === "missed", "pominieta tez");
  check(wg(shift(-1)).opis.includes("tabl."), "kazda kratka ma opis pod palec: " + wg(shift(-1)).opis);

  const svg = A.rytmSVG(dni);
  check(svg.startsWith("<svg"), "siatka rysuje sie jako SVG");
  check((svg.match(/class="rytm-k"/g) || []).length === dni.length,
        "kazdy dzien ma swoja kratke");
  check(svg.includes(`data-k="${shift(-1)}"`), "kratka pamieta swoj dzien - da sie ja dotknac");
  check(/<title>/.test(svg), "i ma podpowiedz");

  /* Kolor NIE JEST jedynym nosnikiem: mniejsza dawka ma dodatkowo wciety
     ksztalt, bo zolty i zielony to para najblizsza sobie przy protanopii
     (zmierzone walidatorem: dE 10,6 - powyzej progu, ale bez zapasu).  */
  check(A.komorkaRytmu("partial").wciecie === true, "mniejsza dawka ma wtorne kodowanie ksztaltem");
  check(A.komorkaRytmu("taken").wciecie === false, "pelna dawka nie ma wciecia");
  check(A.komorkaRytmu("taken").kol === "var(--ok)" &&
        A.komorkaRytmu("missed").kol === "var(--bad)",
        "kolory kratek to te same tokeny stanu dawki co wszedzie indziej");
  check(A.komorkaRytmu("nodata").krycie < 0.3, "brak danych jest ledwie widoczny, a nie szary klocek");

  /* Iskra: tydzien bez ani jednego rozstrzygnietego dnia NIE jest zerem -
     zero znaczyloby "nic nie wziales", a znaczy "nie bylo czego liczyc".  */
  const tygodnie = A.skutecznoscTygodniami([
    ...Array(7).fill({ status:"taken" }),
    ...Array(7).fill({ status:"nodata" }),
    ...Array(7).fill({ status:"missed" })]);
  check(tygodnie.length === 2, "tydzien bez danych wypada z wykresu, nie laduje jako zero");
  check(tygodnie[0] === 100 && tygodnie[1] === 0, "reszta liczona poprawnie: " + tygodnie.join(","));
  check(A.iskraSVG([50, 80]).includes("<polyline"), "iskra rysuje linie");
  check(A.iskraSVG([50]) === "", "z jednego punktu nie ma czego rysowac");

  /* PODPOWIEDZI POD PALCEM MUSZA MIEC TRESC.

     Wykres por brania rysowal `<title>${p.opis}</title>`, a `analyze()`
     w ogole nie zwracalo pola `opis` - kazda kropka miala wiec podpowiedz
     o tresci "undefined" od dnia, w ktorym ten wykres powstal (D77).
     Na iPhonie nie bylo tego widac: Safari nie pokazuje `<title>` przy
     dotknieciu, a dotkniecie otwiera dzien. Kontrola jest wiec ogolna -
     ZADEN wykres nie ma prawa wypisac "undefined" ani "NaN".          */
  D({ doses:{
    [shift(-1)]: { 0:{ status:"taken", dose:1,   source:"device", ts:at(1,20,0), openTs:at(1,20,0) } },
    [shift(-2)]: { 0:{ status:"taken", dose:1.5, source:"device", ts:at(2,21,30), openTs:at(2,21,30) } },
    [shift(-3)]: { 0:{ status:"taken", dose:1,   source:"device", ts:at(3,19,5),  openTs:at(3,19,5) } } } });
  {
    const a = A.analyze(30);
    check(a.punkty.length === 3, "trzy dawki daja trzy punkty: " + a.punkty.length);
    check(a.punkty.every(p => typeof p.opis === "string" && p.opis.length > 0),
          "kazdy punkt wykresu por ma opis pod palec");
    /* String() zamiast golego `.opis` - brakujace pole ma dac czytelne
       FAIL, a nie wyjatek, ktory wywraca caly przebieg i zasłania to,
       co naprawde nie zagralo.                                        */
    check(String(a.punkty[0].opis).includes("tabl."),
          "opis mowi date, godzine i ile tabletek: " + a.punkty[0].opis);
    const wykresy = {
      "pory w czasie": A.poryWCzasieSVG(a.punkty, a.mean),
      "siatka rytmu":  A.rytmSVG(A.dniRytmu(30)),
      "iskra":         A.iskraSVG(A.skutecznoscTygodniami(A.dniRytmu(30))),
      "dni tygodnia":  A.dowSVG(a.byDow.map(d => d.total ? Math.round(d.taken/d.total*100) : 0),
                                a.byDow.map(d => d.total > 0),
                                ["Pn","Wt","Śr","Cz","Pt","So","Nd"]),
    };
    for (const [nazwa, svg] of Object.entries(wykresy))
      check(!/undefined|NaN/.test(svg),
            `wykres "${nazwa}" nie wypisuje undefined ani NaN`);
    check(/<title>[^<]{3,}<\/title>/.test(wykresy["pory w czasie"]),
          "kropka na wykresie por ma niepusta podpowiedz");
  }

  /* Dni tygodnia: emfaza (jeden odcien, wyrozniony najslabszy dzien),
     a nie siedem kolorow. Kolor stanu dawki nie jest tu na sprzedaz.   */
  const dow = A.dowSVG([100, 90, 40, 100, 100, 100, 100],
                       [true, true, true, true, true, true, true],
                       ["Pn","Wt","Śr","Cz","Pt","So","Nd"]);
  check(!/var\(--bad\)|var\(--warn\)/.test(dow), "slupki nie uzywaja kolorow stanu dawki");
  check((dow.match(/var\(--acc\)/g) || []).length === 7, "wszystkie w jednym odcieniu");
  check(dow.includes(">40%<") && dow.includes(">100%<"),
        "podpisane tylko skrajne wartosci, nie wszystkie siedem");
  check((dow.match(/<text[^>]*font-weight="700"/g) || []).length === 2,
        "dokladnie dwie liczby na wykresie");
  const dowBrak = A.dowSVG([0,0,0,0,0,0,0], [false,false,false,false,false,false,false],
                           ["Pn","Wt","Śr","Cz","Pt","So","Nd"]);
  check(!/>0%</.test(dowBrak), "dzien bez danych nie udaje zera procent");
}

head("Instrukcja");
{
  const pomoc = html.slice(html.indexOf('id="tab-help"'), html.indexOf('id="tab-ev"'));
  check(pomoc.length > 3000, "ekran Instrukcji ma tresc");
  check(html.includes("showTab('help')"), "i wejscie z Ustawien");
  check(/help:\s*\{ tytul:"Instrukcja"/.test(html), "jest w rejestrze ekranow");
  check(/wraca:"set"/.test(html.slice(html.indexOf('help:'), html.indexOf('help:') + 120)),
        "z powrotem do Ustawien");

  /* Kazda rzecz zdjeta z ekranow musi byc TUTAJ. Lista wprost z tego,
     co zostalo wyciete - gdyby ktos kiedys skrocil Instrukcje, test
     powie, ktora wiedza znika z aplikacji.                            */
  for (const [czego, wzor] of [
      ["hotspot na wyjezdzie",        /hotspot/i],
      ["2,4 GHz",                     /2,4 GHz/],
      ["tryb awaryjny PillBox-Setup", /PillBox-Setup/],
      ["kroki parowania bota",        /BotFather/],
      ["po co kod parowania",         /rozstrzyga, do <i>którego<\/i> czatu/],
      ["co daje wyciek tokenu",       /wyciekł/],
      ["kolory w kalendarzu",         /pełna dawka/],
      ["domykanie doby o 3:00",       /3:00/],
      ["autotest i sygnatura",        /sygnatura/],
      ["zapas i recepta",             /recept/i]])
    check(wzor.test(pomoc), `Instrukcja tlumaczy: ${czego}`);

  /* A na ekranach tego juz NIE MA - inaczej przeniesienie bylo kopiowaniem
     i tekstu przybylo zamiast ubyc.                                     */
  const bezPomocy = html.slice(0, html.indexOf('id="tab-help"')) +
                    html.slice(html.indexOf('id="tab-ev"'));
  check(!/Maksymalizuj zgodność/.test(bezPomocy), "2,4 GHz zniknelo z ekranu WiFi");
  check(!/pillbox123/.test(bezPomocy), "tryb awaryjny zniknal z ekranu WiFi");
  check(!/Gdyby token gdzieś wyciekł/.test(bezPomocy), "akapit o tokenie zniknal z ekranu bota");
}

head("Tabletka - lekka wersja WEBP");
D({ doses:{ [today]: { 0:{ status:"taken", dose:1, source:"device", ts: Math.floor(Date.now()/1000) } } } });
A.renderToday();
const pillHtml = document.getElementById("todayPill").innerHTML;
check(pillHtml.includes('<source srcset="tabletka.webp" type="image/webp">'),
      "przegladarka z WEBP dostaje lzejszy plik");
check(pillHtml.includes('src="tabletka.gif"'), "a bez WEBP zostaje GIF - obrazek nie znika");
check(pillHtml.includes("zazyta"), "wzieta dawka nadal kreci tabletka");
check(/<picture[^>]*>[\s\S]*<\/picture>/.test(pillHtml), "znacznik <picture> jest domkniety");
D({ doses:{} });
A.renderToday();
check(!document.getElementById("todayPill").innerHTML.includes("zazyta"),
      "przed wzieciem tabletka stoi");

/* =====================================================================
 *  PROFIL URZADZENIA — jedna aplikacja, dwa pudelka (D120)
 *
 *  Obie funkcje maja jedno zadanie: NIE zmienic niczego dla pudelka,
 *  ktore juz dziala. Dlatego wiekszosc testow sprawdza wlasnie to -
 *  co sie dzieje, gdy wejscie jest nieznane albo puste.
 * ===================================================================== */
head("Profil urzadzenia i wybor pudelka (D120)");

/* Nieznane, puste i podrobione wartosci MUSZA wrocic do pillbox01.
   To jest domyslne urzadzenie - pudelko Kuby, ktore juz dziala.
   `localStorage` na iOS w trybie prywatnym potrafi rzucic wyjatkiem
   zamiast zwrocic null, a aplikacja nie ma prawa zostac bez urzadzenia:
   DEVICE_ID wchodzi do sciezek wszystkich naslauchow i zapisow. */
check(A.pudelkoZnane("pillbox01") === true,  "pillbox01 jest na liscie");
check(A.pudelkoZnane("pillbox02") === true,  "pillbox02 jest na liscie");
check(A.pudelkoZnane("pillbox99") === false, "nieznane id odrzucone");
check(A.pudelkoZnane("")          === false, "puste id odrzucone");
check(A.pudelkoZnane(null)        === false, "null odrzucony");
check(A.pudelkoZnane("../admin")  === false, "sciezka w id odrzucona");

check(A.PUDELKA.length >= 2, "sa co najmniej dwa pudelka do wyboru");
check(A.PUDELKA[0].id === "pillbox01",
      "pierwsze na liscie to pudelko dzienne - ono jest domyslne przy braku wyboru");
check(A.PUDELKA.every(p => p.id && p.nazwa && p.opis),
      "kazde pudelko ma id, nazwe i opis");
check(new Set(A.PUDELKA.map(p => p.id)).size === A.PUDELKA.length,
      "identyfikatory pudelek sie nie powtarzaja");

/* Brak pola `profil` znaczy "warfin" i to nie jest wygoda. Config Kuby
   nie ma tego pola, wiec kazda inna wartosc domyslna zabralaby mu INR
   i raport dla lekarza przy pierwszym wczytaniu nowej wersji. */
D({});
check(A.profilTydzien() === false, "brak pola profil to pudelko dzienne");
D({ cfg:{ profil:"warfin" } });
check(A.profilTydzien() === false, "profil warfin to pudelko dzienne");
D({ cfg:{ profil:"tydzien" } });
check(A.profilTydzien() === true,  "profil tydzien to pudelko tygodniowe");
D({ cfg:{ profil:"Tydzien" } });
check(A.profilTydzien() === false, "wielka litera to nie jest profil tygodniowy");
D({ cfg:{ profil:"cokolwiek" } });
check(A.profilTydzien() === false, "nieznana wartosc profilu to pudelko dzienne");
D({ cfg:{ profil:null } });
check(A.profilTydzien() === false, "null w profilu to pudelko dzienne");
D({});

/* ═══════════ DWA PUDELKA, DWA KORZENIE DANYCH (D124) ═══════════

   TU BYL NAJGROZNIEJSZY BLAD, jaki ta aplikacja moze miec. Dawki, INR,
   rozpisania i kopie leza pod `users/<uid>/...`, czyli pod CZLOWIEKIEM -
   w sciezce nie bylo numeru pudelka. Wybor urzadzenia zmienial tylko to,
   skad czytane sa ZDARZENIA; kalendarz zapisywal sie dalej w to samo
   miejsce. Wystarczylo raz przelaczyc sie na pudelko tygodniowe, zeby
   doReconcile() wpisal jego otwarcia jako dawki do kalendarza WARFINU.

   Te testy sa jedyna rzecza, ktora pilnuje, zeby to nie wrocilo.      */
head("Dwa pudelka: dane czlowieka nie mieszaja sie");
{
  A.__setPudelko("pillbox01");
  check(A.korzenDanych() === "users/testuid",
        `pudelko dzienne zostaje tam, gdzie bylo (${A.korzenDanych()})`);
  A.__setPudelko("pillbox02");
  check(A.korzenDanych() === "users/testuid/pud/pillbox02",
        `kazde inne pudelko ma wlasna galaz (${A.korzenDanych()})`);

  /* SEDNO: otwarcie pudelka tygodniowego nie ma prawa dotknac kalendarza
     Warfinu. Sprawdzamy SCIEZKI ZAPISOW, nie ich tresc - bo to sciezka
     decyduje, czyj to dzien.                                          */
  const ts8  = 1786237200 + 3600;
  const dzien = A.devKey(ts8);
  A.__resetDb();
  A.__setState({ events: [{ id:"o1", ts: ts8, type:"open", slot:3 }], doses: {} });
  await A.doReconcile(true);
  const sciezki = A.__db.writes.flatMap(w => Object.keys(w.val && typeof w.val === "object"
                                                         && !Array.isArray(w.val) ? w.val : {})
                                            .concat(w.path ? [w.path] : []));
  check(A.__db.writes.length > 0, "zdarzenie z pudelka tygodniowego cos zapisuje");
  const doWarfinu = JSON.stringify(A.__db.writes).includes(`users/testuid/doses/${dzien}`);
  check(!doWarfinu, "zapis NIE trafia do kalendarza Warfinu");
  check(JSON.stringify(A.__db.writes).includes(`users/testuid/pud/pillbox02/doses/${dzien}`),
        "trafia do galezi pudelka tygodniowego");
  /* I to samo od drugiej strony: dane wyladowaly w bazie tam, gdzie maja. */
  check(!A.__db.data?.users?.testuid?.doses?.[dzien],
        "w bazie kalendarz Warfinu zostal pusty");
  check(!!A.__db.data?.users?.testuid?.pud?.pillbox02?.doses?.[dzien],
        "w bazie jest wpis pod pud/pillbox02");

  A.__setPudelko("pillbox01");
  A.__resetDb(); A.__setState({ events: [], doses: {} });
}

/* ═══════════ KTORE PUDELKA WIDZI TO KONTO (D124) ═══════════

   Dziewczyna ma wlasne konto i wlasne haslo - dopisane do
   `devices/pillbox02/owners`, bez dostepu do pudelka dziennego.
   Aplikacja startuje na PIERWSZEJ pozycji listy, czyli na pillbox01,
   wiec bez tego sprawdzenia jej konto dostawaloby sciane odmow.

   Rozroznienie "odmowa" kontra "siec" jest tu calym sednem: blad sieci
   nie ma prawa odciac nikogo od wlasnego pudelka.                     */
head("Konto widzi tylko swoje pudelka");
{
  check(A.odmowaRegul({ code:"PERMISSION_DENIED" }), "kod PERMISSION_DENIED to odmowa");
  check(A.odmowaRegul(new Error("permission_denied at /devices")), "tak samo po tresci bledu");
  check(!A.odmowaRegul(new Error("baza nie odpowiada")), "blad sieci to NIE odmowa");
  check(!A.odmowaRegul(undefined), "brak bledu to nie odmowa");

  A.__resetDb();
  A.__db.data = { devices: { pillbox01:{ owner:"ktos" }, pillbox02:{ owner:"testuid" } } };

  A.__db.odmowaSciezek = ["devices/pillbox01"];
  let widoczne = await A.sprawdzDostepPudelek();
  check(widoczne.length === 1 && widoczne[0] === "pillbox02",
        `odmowa na jedno pudelko zostawia drugie (${widoczne.join(",")})`);

  /* Blad SIECI na tej samej sciezce: pudelko zostaje widoczne. Inaczej
     slaby zasieg potrafilby przestawic komus aplikacje na cudze pudelko. */
  A.__db.odmowaSciezek = [];
  A.__db.bladSciezek   = ["devices/pillbox01"];
  widoczne = await A.sprawdzDostepPudelek();
  check(widoczne.length === 2, `blad sieci nie odcina pudelka (${widoczne.join(",")})`);

  A.__db.bladSciezek = [];
  widoczne = await A.sprawdzDostepPudelek();
  check(widoczne.length === 2, "bez przeszkod widac oba");
  A.__resetDb();
}

/* ═══════════ USTAWIENIA WRACAJA Z KOPII (D125) ═══════════

   Kopia zawsze zawierala `cfg`, ale odtwarzanie ruszalo tylko dawki, INR,
   rozpisania i znaczniki. Wyszlo to najgorsza droga: Import JSON w konsoli
   Firebase, zrobiony o pietro wyzej niz trzeba, skasowal cala galaz
   `devices` - harmonogram, dawkowanie, nazwe leku, stan opakowania.
   Dane o lekach przezyly (leza pod users/<uid>), ustawien nie bylo czym
   wrocic, choc siedzialy w kopii obok.                                 */
head("Ustawienia wracaja z kopii");
{
  const kopia = { wersja: A.KOPIA_WERSJA, doses: {}, cfg: {
    schedule: ["20:00","23:00"], defaultDose: 2, drugName: "Warfin",
    drugStrength: 5, inrEveryDays: 42, pillsLeft: 37, trackingSince: "2026-05-01" } };

  /* 1. Baza pusta - czyli dokladnie to, co zostalo po skasowaniu galezi. */
  A.__resetDb();
  let sciezki = await A.ustawieniaDoOdtworzenia(kopia);
  check(sciezki["devices/pillbox01/config/schedule"]?.join(",") === "20:00,23:00",
        "harmonogram wraca");
  check(sciezki["devices/pillbox01/config/defaultDose"] === 2, "dawkowanie wraca");
  check(sciezki["devices/pillbox01/config/inrEveryDays"] === 42, "odstep INR wraca");
  check(sciezki["devices/pillbox01/config/pillsLeft"] === 37, "stan opakowania wraca");
  check(Object.keys(sciezki).length === 7, `wszystkie pola z kopii (${Object.keys(sciezki).length})`);
  check(Object.keys(sciezki).every(k => k.startsWith("devices/pillbox01/config/")),
        "kazde pole idzie do konfiguracji pudelka");

  /* 2. Co w bazie JEST, tego kopia nie rusza - jest swiezsze. */
  A.__resetDb();
  A.__db.data = { devices: { pillbox01: { config: { schedule:["07:30"], defaultDose:1 } } } };
  sciezki = await A.ustawieniaDoOdtworzenia(kopia);
  check(!("devices/pillbox01/config/schedule" in sciezki),
        "harmonogram z bazy zostaje nietkniety");
  check(!("devices/pillbox01/config/defaultDose" in sciezki), "dawkowanie tez");
  check(sciezki["devices/pillbox01/config/pillsLeft"] === 37, "a brakujace nadal wraca");

  /* 3. PORNOWANIE Z BAZA, NIE Z `cfg`. W pamieci aplikacji cfg ma wartosci
        domyslne dla dziewieciu pol - patrzac na nie wyszloby, ze wszystko
        juz jest, i nie wrocilo by NIC. To jest ten test.               */
  A.__resetDb();
  A.__setState({ cfg: { schedule:["08:00"], defaultDose:1, drugName:"Warfin",
                        drugStrength:5, trackingSince:"2026-08-01" } });
  sciezki = await A.ustawieniaDoOdtworzenia(kopia);
  check(Object.keys(sciezki).length === 7,
        `domyslne wartosci w cfg nie blokuja odtworzenia (${Object.keys(sciezki).length})`);

  /* 4. Kopia bez ustawien (starsza wersja pliku) nie wywala odtwarzania. */
  A.__resetDb();
  check(Object.keys(await A.ustawieniaDoOdtworzenia({ doses:{} })).length === 0,
        "kopia bez cfg nie psuje niczego");
  check(Object.keys(await A.ustawieniaDoOdtworzenia({ doses:{}, cfg:"smiec" })).length === 0,
        "cfg, ktore nie jest obiektem, tez nie");

  /* 5. Odmowa bazy nie ma prawa skonczyc sie zapisem domyslnych ustawien
        na wierzch tych prawdziwych - lepiej nie odtworzyc nic.        */
  A.__resetDb();
  A.__db.odmowaSciezek = ["devices/pillbox01/config"];
  check(Object.keys(await A.ustawieniaDoOdtworzenia(kopia)).length === 0,
        "przy odmowie odczytu nie odtwarzamy nic");
  A.__resetDb();
}

/* ═══════════ LISTA PUDELEK NIE MOZE KLAMAC (D124, druga runda) ═══════════

   Zgloszenie Kuby z telefonu dziewczyny: "pokazuje sie jako pillbox01
   i nie ma dostepu do tygodniowego, a ma do dziennego". Nie miala dostepu
   do ZADNEGO - ale kafelek AKTUALNEGO pudelka rysowal sie na zielono bez
   sprawdzania uprawnien, bo warunek `teraz` wygrywal z `moze`. Wygladalo
   to na dostep do cudzych danych o leku, czyli na najgorsza mozliwa
   usterke w tej aplikacji.                                             */
head("Lista pudelek mowi prawde o dostepie");
{
  A.__setPudelko("pillbox01");

  /*  Konto bez dostepu do NICZEGO - dokladnie ten przypadek. */
  A.__setWidoczne([]);
  A.renderPudelka();
  let html = document.getElementById("pudList").innerHTML;
  check((html.match(/to konto nie ma dostępu/g) || []).length === 2,
        "oba pudelka opisane jako niedostepne");
  check(!html.includes("oglądane teraz"),
        "zadne nie udaje ogladanego, skoro nie ma do niego dostepu");
  check((html.match(/disabled/g) || []).length === 2, "oba kafelki nieklikalne");
  check(document.getElementById("pudStan").innerHTML.includes("nie ma dostępu do żadnego"),
        "ekran mowi wprost, ze to konto nic nie widzi");
  check(document.getElementById("pudStan").innerHTML.includes("testuid"),
        "i pokazuje identyfikator konta - to on idzie do `owners` w bazie");

  /*  Konto z dostepem tylko do tygodniowego: dzienne wygaszone,
      tygodniowe klikalne.                                            */
  A.__setWidoczne(["pillbox02"]);
  A.renderPudelka();
  html = document.getElementById("pudList").innerHTML;
  check((html.match(/to konto nie ma dostępu/g) || []).length === 1,
        "tylko jedno pudelko niedostepne");
  check(html.includes("wybierzPudelko('pillbox02')"), "dostepne da sie wybrac");
  check(!html.includes("oglądane teraz"),
        "ogladane pudelko, do ktorego nie ma dostepu, nie jest 'ogladane'");

  /*  Normalny przypadek - konto widzi oba. */
  A.__setWidoczne(["pillbox01","pillbox02"]);
  A.renderPudelka();
  html = document.getElementById("pudList").innerHTML;
  check(!html.includes("to konto nie ma dostępu"), "przy pelnym dostepie zadnych ostrzezen");
  check(html.includes("oglądane teraz"), "aktualne pudelko jest oznaczone");
  check(!document.getElementById("pudStan").innerHTML.includes("nie ma dostępu do żadnego"),
        "i nie ma ostrzezenia o braku dostepu");
}

/* ═══════════ PUDELKO TYGODNIOWE WIDZI MNIEJ (D126) ═══════════

   Kuba: "wyjebac trzeba inr i raport dla lekarza (...) nie trzeba w sumie
   ani ile jest tabletek w zapasie, trzeba jedynie przypominac o tym zeby
   brac tabletke". Wymagania sa WEZSZE, nie inne.

   Robi to jedna regula CSS zamiast warunku w kazdym renderze - bo renderow
   jest kilkanascie i kazdy warunek to kolejne miejsce, w ktorym mozna
   zapomniec. Te testy pilnuja, ze regula jest i ze obejmuje to, co trzeba. */
head("Pudelko tygodniowe: mniej ekranow");
{
  check(/body\[data-profil="tydzien"\] \.tylko-warfin\{display:none!important\}/.test(html),
        "jest regula chowajaca to, co nalezy tylko do pudelka dziennego");

  /* Co dokladnie ma znikac. Kazda z tych rzeczy byla wymieniona wprost. */
  const naWylot = [
    [/<!-- ZAPAS TABLETEK[^>]*-->\s*<div class="card tylko-warfin">/, "zapas tabletek"],
    [/<div class="card tylko-warfin">\s*<h3>INR a regularność<\/h3>/, "wykres INR a regularnosc"],
    [/<details class="card sek tylko-warfin">\s*<summary><h3>Historia rozpisania<\/h3>/, "historia rozpisania"],
    [/<details class="card sek tylko-warfin">\s*<summary><h3 id="exTytul">/, "wyjatki na konkretne dni"],
    [/<button id="nav-inr" class="tylko-warfin"/,                     "INR w pasku nawigacji"],
    [/<button class="kafel tylko-warfin" onclick="showTab\('sinr'\)"/, "kafelek INR w Ustawieniach"],
    [/<div class="card tylko-warfin"[^>]*>\s*<h3>Raport dla lekarza<\/h3>/, "raport dla lekarza"],
  ];
  for (const [re, co] of naWylot) check(re.test(html), `chowamy: ${co}`);

  /* NAZWA LEKU ZNIKA - cofniete na prosbe Kuby ("usun jeszcze nazwe leku,
     bo to tu niepotrzebne", D135). D126 zostawialo ja z uzasadnieniem
     "trzeba wiedziec, co sie bierze" - i to bylo moje zalozenie, nie jego
     potrzeba. Nazwa jest potrzebna tam, gdzie sie jej UZYWA: w raporcie
     dla lekarza, ktorego to pudelko nie ma.                           */
  const lek = html.slice(html.indexOf('id="tab-lek"'), html.indexOf('id="tab-sinr"'));
  check(/<div class="tylko-warfin">\s*<label>Nazwa leku<\/label>/.test(lek),
        "nazwa leku chowa sie razem z reszta pudelka dziennego");
  const poOslonie = lek.slice(lek.indexOf('</div><!-- /tylko-warfin -->'));
  check(poOslonie.includes("Godziny przypomnień"),
        "godziny przypomnien ZOSTAJA - po to jest to pudelko");
  const wOslonie = lek.slice(lek.indexOf('<div class="tylko-warfin">'),
                             lek.indexOf('</div><!-- /tylko-warfin -->'));
  check(wOslonie.includes('id="defDose"'),  "chowamy: standardowa dawka dzienna");
  check(wOslonie.includes('id="weekEditor"'), "chowamy: rozpisanie tygodniowe");

  /* Samo ukrycie przyciskow nie wystarcza: do ekranu wraca sie takze
     z pamieci przegladarki i z powrotu z podekranu.                  */
  const st = html.slice(html.indexOf("window.showTab = t =>"), html.indexOf("window.showTab = t =>") + 700);
  for (const e of ["inr", "sinr", "wifi", "hist"])
    check(new RegExp(`profilTydzien\\(\\)[\\s\\S]{0,160}t === "${e}"`).test(st),
          `showTab odsyla z ekranu ${e}, nie tylko chowa przycisk`);

  /* EKRAN SIECI WiFi NALEZY DO PUDELKA DZIENNEGO (D133).

     Stoi na trzech rzeczach, ktorych pudelko tygodniowe nie robi: skanie
     sieci na zadanie, liscie sieci w pamieci i poleceniach `wifiNowa` /
     `wifiCmd`. Zostawiony pokazywalby liste, ktora nigdy nie przyjdzie,
     i przyjmowal siec, ktorej nikt nie odczyta - czyli ekran udajacy,
     ze cos robi. Tam sluzy do tego portal z przycisku (D131).        */
  const kafel = html.slice(html.indexOf('onclick="showTab(\'wifi\')"') - 400,
                           html.indexOf('onclick="showTab(\'wifi\')"') + 40);
  check(/class="kafel tylko-warfin" onclick="showTab\('wifi'\)"/.test(kafel),
        "kafelek sieci WiFi chowa sie razem z reszta pudelka dziennego");
  check(/<details class="card sek tylko-warfin">\s*<summary><h3>Sieć WiFi pudełka<\/h3>/.test(html),
        "i rozdzial o niej w Instrukcji tez");
  check(/<details class="card sek tylko-tydzien">\s*<summary><h3>Zmiana WiFi w pudełku<\/h3>/.test(html),
        "a na jej miejscu stoi rozdzial o portalu z przycisku");

  /* Profil musi trafic na <body> przy KAZDYM przyjsciu konfiguracji -
     `cfg` na starcie ma wartosci domyslne, a prawdziwy profil przychodzi
     z bazy chwile pozniej.                                           */
  check(/config`\), s => \{[\s\S]{0,140}ustawProfil\(\);/.test(html),
        "profil trafia na <body> razem z konfiguracja z bazy");
  check(/const tydz = profilTydzien\(\);[\s\S]{0,80}dataset\.profil = tydz \? "tydzien" : "warfin"/.test(html),
        "i jest liczony z profilu, a nie ustawiany na sztywno");
}

/* ═══════════ WYGLAD PUDELKA TYGODNIOWEGO (D126) ═══════════

   Sprawdzone TAKZE NA RENDERZE (zasada 14): tests/podglad.mjs buduje
   strone, ktora otwiera sie bez Firebase, a zrzut pokazal dokladnie te
   cztery rzeczy do poprawy. Tu sa one zamkniete testem, zeby nie wrocily. */
head("Pudelko tygodniowe: liczby tabletek znikaja z ekranu");
{
  /*  ZNACZNIK MUSI LEZEC W DZISIEJSZEJ DOBIE LEKOWEJ, a nie "godzine temu":
      zestaw przechodzi aplikacje o szesciu porach doby i o 3:30 godzina
      wstecz wpada juz w dobe poprzednia - wtedy karta dnia pokazuje inny
      dzien niz ten, ktoremu podstawilismy otwarcie.                    */
  const ts = Math.floor(Date.now()/1000);
  const key = A.todayKey();
  /*  devKey() liczy dobe wedlug strefy PUDELKA (`cfg.tzOffsetMin`), a
      todayKey() wedlug zegara telefonu. W tescie musza mowic o tym samym
      dniu, inaczej karta dnia patrzy na inna dobe niz ta, ktorej
      podstawilismy otwarcie - i test mierzy strefe zamiast wygladu.    */
  const tz = -new Date().getTimezoneOffset();

  A.__setState({ cfg:{ profil:"tydzien", drugName:"Escitalopram", schedule:["20:00"],
                       tzOffsetMin: tz },
                 doses:{ [key]: { 0:{ status:"taken", dose:1, source:"device", ts, openTs:ts } } },
                 events:[{ id:"o1", ts, type:"open", slot:2 }] });

  check(A.opisDawkowania() === "jedna komora dziennie",
        `opis dawkowania nie wymysla tabletek (${A.opisDawkowania()})`);

  /*  ZADNEGO DNIA TYGODNIA PRZY KOMORZE (D140).

      Do `2026-10-08.103` karta dnia pisala "komora: środa" - dzien
      wyliczony z pola `slot`, czyli z KOLEJNOSCI REZYSTOROW w pudelku.
      Kuba: "chce zrezygnowac z tych dni, bo to i tak bez sensu, jak sie
      zmienia polaczenie". Przelozone lutowanie i aplikacja nazywa
      niedzielna przegrodke "środą" - z pelna pewnoscia, bo numer jest
      prawdziwy, tylko jego znaczenie nie.

      Test pilnuje tego z dwoch stron: zadnej nazwy dnia na karcie i
      zadnej funkcji, ktora by ja z numeru komory wyliczala. Druga
      polowa jest wazniejsza: dopoki taka funkcja istnieje, wroci na
      ekran przy pierwszej nastepnej poprawce.                        */
  check(A.komoraDnia === undefined && A.KOMORY_PL === undefined,
        "nie ma czym zamienic numeru komory na dzien tygodnia");

  /* Karta "dzisiaj" i kalendarz: zadnych "N tabl." */
  A.__setState({ events:[{ id:"o1", ts, type:"open", slot:2 }] });
  A.renderToday();
  const gdy = document.getElementById("todayWhen").textContent;
  check(!/tabl\./.test(gdy), `karta dnia bez liczby tabletek ("${gdy}")`);
  check(gdy.startsWith("otwarte"), `karta dnia mowi tylko "otwarte" ("${gdy}")`);
  for (const d of ["poniedziałek","wtorek","środa","czwartek","piątek","sobota","niedziela"])
    check(!gdy.includes(d), `bez nazwy dnia przy komorze (${d})`);

  const d = new Date(key + "T12:00:00");
  A.__setView(d.getFullYear(), d.getMonth());
  A.renderCalendar();
  const grid = document.getElementById("calGrid").innerHTML;
  check(!grid.includes('class="dose"'), "kratki kalendarza bez liczb - kolor wystarczy");

  /* A w pudelku dziennym wszystko zostaje po staremu. */
  A.__setState({ cfg:{ profil:"warfin", defaultDose:1.5, drugName:"Warfin", tzOffsetMin: tz },
                 doses:{ [key]: { 0:{ status:"taken", dose:1.5, source:"device", ts } } } });
  check(/tabl\./.test(A.opisDawkowania()), "warfin dalej liczy tabletki");
  A.renderCalendar();
  check(document.getElementById("calGrid").innerHTML.includes('class="dose"'),
        "i dalej pokazuje je w kalendarzu");
  /* EKRANY, KTORYCH PUDELKO TYGODNIOWE NIE ZASILA (D133).

     Uwaga Kuby, jednym zdaniem: "jak nie robimy skanu sieci, to nie
     pokazujemy tez tego w ustawieniach". Ma racje i to jest szersza
     zasada niz jeden kafelek: ekran, za ktorym nic nie stoi, wyglada
     jak zepsuty, a nie jak nieistniejacy - i kaze szukac usterki.    */
  A.__setState({ cfg:{ profil:"tydzien" }, doses:{}, inr:{}, events:[] });
  check(!/pomiarów INR/.test(A.opisKopii({ doses:{ "2026-09-27":{} }, inr:{} })),
        "opis kopii nie liczy pomiarow INR tam, gdzie INR nie ma");
  A.__setState({ cfg:{ profil:"warfin" }, doses:{}, inr:{}, events:[] });
  check(/pomiarów INR/.test(A.opisKopii({ doses:{ "2026-09-27":{} }, inr:{} })),
        "a w pudelku dziennym liczy je dalej");

  /* NAZWA LEKU NIE MA WARTOSCI DOMYSLNEJ POZA PUDELKIEM DZIENNYM (D134).

     Zrzut Kuby: naglowek na pudelku tygodniowym mowil "Warfin · jedna
     komora dziennie". Konfiguracja tamtego pudelka nie ma `drugName`, wiec
     zostawala wartosc domyslna - i aplikacja nazywala lek dziewczyny lekiem
     przeciwzakrzepowym. Zla nazwa leku w aplikacji od leku to dokladnie ten
     rodzaj klamstwa, ktorego ten projekt unika.                        */
  check(/drugName: DEVICE_ID === PUDELKA\[0\]\.id \? "Warfin" : ""/.test(html),
        "domyslna nazwa leku nalezy do pudelka dziennego, nie do kazdego");
  check(!/drugName\s*\|\|\s*"Warfin"/.test(html),
        "zadne pole nie podstawia Warfinu bez sprawdzenia profilu");
  /* A gdy nazwy nie ma, na ekranie stoi "Lek". Podpis powstaje teraz
     w JEDNYM miejscu (`opisLeku`) - stal w dwoch, slowo w slowo, i przy
     drugiej poprawce z rzedu rozjazd byl kwestia czasu.              */
  check((html.match(/cfg\.drugName \|\| "Lek"/g) || []).length === 1,
        "podpis z lekiem ma jedno zrodlo, nie dwa");
  check((html.match(/textContent = opisLeku\(\)/g) || []).length === 2,
        "i oba miejsca z niego korzystaja");

  A.__setState({ cfg:{ profil:undefined }, doses:{}, events:[] });
}

/* ═══════════ MOTYW ROZOWY RUSZA CHROM, NIE ZNACZENIA (D128) ═══════════

   Prosba Kuby: "zeby ta aplikacja byla bardziej damska, kolory na rozowe,
   tylko pasujace i tak do wszystkiego, a zarazem zeby u mnie byly
   standardowe kolory te co teraz".

   Cala trudnosc siedzi w zasadzie 14: kolor tu NIESIE ZNACZENIE. Zielony,
   zolty i czerwony naleza do stanu dawki - przemalowanie ich zabiera
   aplikacji jedyny kolor, ktory musi byc rozpoznany bez zastanowienia. */
head("Motyw pudelka tygodniowego");
{
  const m = html.match(/body\[data-profil="tydzien"\]\{([\s\S]*?)\n\}/);
  check(!!m, "motyw istnieje i jest jednym blokiem");
  const motyw = m ? m[1] : "";

  for (const t of ["--acc", "--acc-rgb", "--btn1", "--btn-txt", "--card", "--bg"])
    check(new RegExp(`${t}\\s*:`).test(motyw), `motyw ustawia ${t}`);

  /* SEDNO, po zmianie prosby Kuby ("odejdzmy od neonowych, dawaj pudrowe"):
     motyw MOZE przygasic kolory znaczen, ale nie moze zmienic ICH ROLI.
     Odcien wolno, przypisanie nie - zielony dalej znaczy "wziete".
     Czy kolory da sie od siebie odroznic, MIERZY kontrola statyczna
     w przestrzeni Lab; tu pilnujemy, ze komplet jest kompletny.       */
  for (const t of ["--ok", "--warn", "--bad"]) {
    const pelny = new RegExp(`(?<![\\w-])${t}\\s*:`).test(motyw);
    if (!pelny) { check(true, `${t} zostaje z palety podstawowej`); continue; }
    for (const w of ["-soft", "-edge"])
      check(new RegExp(`(?<![\\w-])${t}${w}\\s*:`).test(motyw),
            `skoro motyw zmienia ${t}, musi zmienic tez ${t}${w}`);
  }

  /* Kolor przygaszony niesie mniej sygnalu, wiec tlo kratki musi byc
     MOCNIEJSZE niz w palecie podstawowej - inaczej "wziete" i "pominiete"
     robia sie podobne dokladnie tam, gdzie sa najmniejsze: w kalendarzu. */
  const krycie = w => {
    const m2 = motyw.match(new RegExp(`--${w}-soft:\\s*rgba\\([^)]*,\\s*\\.(\\d+)\\)`));
    return m2 ? +("0." + m2[1]) : null;
  };
  const rootBlok = (html.match(/:root\{([\s\S]*?)\n\}/) || ["",""])[1];
  const krycieRoot = w => {
    const m2 = rootBlok.match(new RegExp(`--${w}-soft:\\s*rgba\\([^)]*,\\s*\\.(\\d+)\\)`));
    return m2 ? +("0." + m2[1]) : null;
  };
  for (const w of ["ok", "bad"]) {
    const a2 = krycie(w), b2 = krycieRoot(w);
    if (a2 === null) continue;
    check(a2 > b2, `tlo "${w}" w motywie mocniejsze niz w palecie (${a2} > ${b2})`);
  }

  /* Akcent musi sie od "nie wziete" ROZNIC, nie tylko nie byc nim.
     Oba sa rozowe; gdyby byly tym samym rozowym, przycisk i dzien
     pominiety wygladalyby jednakowo.                                  */
  const accMotyw = (motyw.match(/--acc:\s*(#[0-9a-f]{6})/i) || [])[1];
  const bad = (html.match(/--bad:\s*(#[0-9a-f]{6})/i) || [])[1];
  check(!!accMotyw && !!bad && accMotyw.toLowerCase() !== bad.toLowerCase(),
        `akcent motywu to nie jest kolor "nie wziete" (${accMotyw} kontra ${bad})`);

  /* Przycisk glowny i poswiaty musza isc ZA motywem. Gdy akcent zostaje
     tylko jako `--acc`, a rgba() ma wpisane skladowe, motyw konczy sie
     na przyciskach i polowa ekranu zostaje w starym kolorze.          */
  check(!/rgba\(94,234,212/.test(html),
        "zadna poswiata nie ma wpisanego starego akcentu wprost");
  check(/linear-gradient\(180deg,var\(--btn1\),var\(--btn2\)\)/.test(html),
        "przycisk glowny bierze kolory ze zmiennych");
  check(/linear-gradient\(180deg,var\(--card\) 0%,var\(--card-btm\) 100%\)/.test(html),
        "karta gasnie w kolor z motywu, nie w chlodny granat wpisany wprost");
}

/* ═══════════ MOTYW JASNY: CHROM TEZ MA ZMIENNE (D129) ═══════════

   Kuba: "przebuduj caly design aplikacji dla tego konta, zeby nie wygladalo
   to jak psychiatryk". Ciemny motyw przemalowany na jasny odslonil rzecz,
   ktorej nie widzial zaden test: kilkanascie regul mialo kolor ciemnego
   tla WPISANY WPROST. Naglowek zostawal czarny pod czarnym tytulem.

   Czy wynik da sie czytac, MIERZY kontrola statyczna (jasnosc powierzchni
   i kontrast WCAG). Tutaj pilnujemy tego, czego zmierzyc sie nie da:
   ze zadna z tych regul nie wrocila do koloru wpisanego wprost.        */
head("Chrom idzie przez zmienne");
{
  const motyw = (html.match(/body\[data-profil="tydzien"\]\{([\s\S]*?)\n\}/) || ["",""])[1];
  const rootB = (html.match(/:root\{([\s\S]*?)\n\}/) || ["",""])[1];

  for (const t of ["--aura", "--hdr-rgb", "--nav-bg", "--nav-pier", "--toast-bg",
                   "--zaslona", "--ok-txt", "--warn-txt", "--bad-txt"]) {
    check(new RegExp(`(?<![\\w-])${t}\\s*:`).test(rootB), `paleta definiuje ${t}`);
    check(new RegExp(`(?<![\\w-])${t}\\s*:`).test(motyw), `motyw jasny ustawia ${t}`);
  }

  /* Cztery powierzchnie chromu, kazda z wlasnym starym kolorem. Gdyby
     ktorakolwiek wrocila do wartosci wpisanej wprost, motyw skonczylby
     sie dokladnie na niej - i tak wlasnie wygladal pierwszy zrzut.    */
  const zakazane = [
    [/rgba\(7,\s*10,\s*17/,  "naglowek"],
    [/rgba\(11,\s*15,\s*24/, "pasek nawigacji"],
    [/rgba\(24,\s*32,\s*52/, "powiadomienie"],
    [/rgba\(3,\s*6,\s*12/,   "zaslona arkusza"],
    [/#16203a/,              "poswiata tla"],
  ];
  const cssTylko = html.slice(html.indexOf("<style>"), html.indexOf("</style>"))
                       .replace(/:root\{[\s\S]*?\n\}/, "")
                       .replace(/body\[data-profil="[^"]+"\]\{[\s\S]*?\n\}/g, "");
  for (const [re2, co] of zakazane)
    check(!re2.test(cssTylko), `${co} nie ma koloru wpisanego wprost w regule`);

  /* Pasek statusu telefonu (kolor paska iOS) musi isc za motywem - inaczej
     nad jasna aplikacja zostaje czarny pas.                            */
  check(/setAttribute\("content", tydz \? "#fbeef2" : "#0b1220"\)/.test(html),
        "kolor paska statusu telefonu zmienia sie razem z motywem");
  check(html.match(/--bg:#fbeef2/) && /content="#0b1220"/.test(html),
        "oba kolory paska statusu zgadzaja sie z tlem swojego motywu");
}

/* ═══════════ KAZDE PUDELKO MA SWOJ PROGRAM (D130) ═══════════

   Aplikacja pokazuje "jest nowa wersja" na podstawie opisu, ktory pobiera
   SAMA, a pudelko pobiera program na podstawie opisu, ktory pobiera SAMO.
   Gdyby te dwie nazwy sie rozjechaly, ekran mowilby o jednej wersji,
   a pudelko sciagaloby inna - w najgorszym razie program DRUGIEGO
   pudelka. Piny, drabinka i cala logika sa inne, wiec skonczyloby sie to
   dwiema ceglami, a OTA nie ma jak tego rozpoznac: sprawdza sume pliku,
   ktory sam wskazal.

   Czy nazwy zgadzaja sie z config.h obu szkicow, pilnuje kontrola
   statyczna. Tutaj pilnujemy tego, co widac z aplikacji.              */
head("Opis wersji osobny dla kazdego pudelka");
{
  check(/fetch\("\.\/firmware\/" \+ plik/.test(html),
        "aplikacja sklada sciezke z nazwy naleznej pudelku");
  check(!/fetch\("\.\/firmware\/PillBox\.json"/.test(html),
        "i nie ma juz nazwy wpisanej na sztywno");

  const m = html.match(/const PUDELKA = \[([\s\S]*?)\n\];/);
  check(!!m, "lista pudelek istnieje");
  const lista = m ? m[1] : "";
  const pary = [...lista.matchAll(/id:"(pillbox\d+)"[\s\S]*?fw:"([^"]+)"/g)].map(x => [x[1], x[2]]);
  check(pary.length >= 2, `kazde pudelko ma swoj opis wersji (${pary.length})`);
  check(new Set(pary.map(p => p[1])).size === pary.length,
        "zadne dwa pudelka nie pobieraja tego samego programu");

  /* Nieznane pudelko nie dostaje opisu pudelka dziennego. Lepiej nie
     zaproponowac aktualizacji wcale niz zaproponowac cudza.          */
  check(/return p && p\.fw \? p\.fw : null/.test(html),
        "pudelko bez wlasnego programu nie dziedziczy cudzego");

  /* Numer wersji "od ktorej dziala Telegram" tez jest OSOBNY: to dwa
     rozne programy i dwie rozne numeracje. "Wymaga 1.45.0" na pudelku,
     ktore ma 0.6.0, kazaloby szukac aktualizacji, ktorej nie ma. */
  const tgWer = [...lista.matchAll(/id:"(pillbox\d+)"[\s\S]*?fwTg:"([^"]+)"/g)];
  check(tgWer.length === pary.length, `kazde pudelko ma swoj numer wersji z botem (${tgWer.length})`);
  check(!/wymaga programu pudełka 1\.45\.0"/.test(html),
        "numer wersji nie stoi wpisany na sztywno w podpisie kafelka");
}

/* ═══════════ BRAK POMIARU TO NIE JEST ZERO PROCENT (D136) ═══════════

   Zgloszenie Kuby: jej pudelko pokazywalo czerwone "0%", choc ogniwo jest
   naladowane. Pudelko zachowalo sie uczciwie - nie umie zmierzyc napiecia
   (melduje 2,32 V, czyli wartosc niemozliwa przy dzialajacej plytce), wiec
   pola `battery` NIE WYSYLA w ogole. To aplikacja zamieniala brak pola na
   zero, bo `num(undefined)` daje 0.

   Zero procent to zdanie "naladuj natychmiast" - falszywy alarm o tym samym
   ciezarze co przegapiona dawka, bo uczy ignorowac czerwony kolor.      */
head("Brak pomiaru baterii nie jest zerem");
{
  const bat = () => document.getElementById("batBig").textContent;
  const chip = () => document.getElementById("battChip");

  A.renderStatus({ lastSeen: 1790000000, volt: 2.32 });       // bez pola battery
  check(bat() === "—", `bez pomiaru pokazujemy kreske (jest "${bat()}")`);
  check(/nie umie zmierzyć/.test(document.getElementById("batVolt").textContent),
        "i mowimy wprost, ze pudelko nie umie tego zmierzyc");
  check(/2\.32 V/.test(document.getElementById("batVolt").textContent),
        "a napiecie pokazujemy mimo to - to jedyny pomiar, jaki mamy");
  check(!/naładować/.test(document.getElementById("batEta").textContent),
        "i nie kazemy ladowac czegos, czego nie zmierzylismy");

  A.renderStatus({ lastSeen: 1790000000, battery: 0, volt: 3.3 });
  check(bat() === "0%", "prawdziwe zero nadal jest zerem");

  A.renderStatus({ lastSeen: 1790000000, battery: 62, volt: 3.9 });
  check(bat() === "62%", "a zwykly pomiar pokazujemy normalnie");
}

/* ═══════════ PORA BRANIA NALEZY DO PUDELKA DZIENNEGO (D136) ═══════════

   Kuba: "nie ma czegos takiego jak pora brania w czasie, to wazne, zeby
   wziasc danego dnia". To roznica w SAMYM POJECIU, nie w ilosci danych:
   przy siedmiu klapkach pudelko rejestruje otwarcie KOMORY, a komora
   nalezy do dnia, nie do godziny. Tabletka lezy w niej od niedzieli
   i mozna ja wyjac o dowolnej porze.                                   */
head("Godziny brania znikaja z analizy");
{
  for (const [re, co] of [
    [/<div class="card tylko-warfin">\s*<div class="row between"[^>]*>\s*<h3>Pora brania w czasie<\/h3>/, "wykres pory brania"],
    [/<div class="stat tylko-warfin"><div class="sv" id="anMean">/,  "srednia godzina"],
    [/<div class="stat tylko-warfin" style="grid-column:1\/-1"><div class="sv" id="anGap">/, "sredni odstep"],
    [/<div id="anPora" class="tylko-warfin"/,                        "zdanie o porze brania"],
  ]) check(re.test(html), `chowamy: ${co}`);

  /* Regularnosc zostaje sama w rzedzie - bez tego polowa karty stoi pusta. */
  check(/body\[data-profil="tydzien"\] \.stat-solo\{grid-column:1\/-1\}/.test(html),
        "regularnosc bierze cala szerokosc, gdy traci sasiada");
}

/* ═══════════ BANER "OTWARTE" DZIALA W OBU PUDELKACH (D137) ═══════════

   Zgloszenie Kuby: "w aplikacji nie pokazuje sie, ze jest otwarte, jak jest
   otwarte". Przyczyny byly dwie, obie po stronie pudelka tygodniowego:
   `boxOpen` nie bylo wysylane w ogole, a chwile "ostatnio widziane" slalo
   ono jako `ts` - pole, ktorego aplikacja nie czyta nigdzie.

   Czy pudelko je teraz wysyla, pilnuje kontrola statyczna. Tutaj pilnujemy
   tego, co robi z nimi aplikacja - bo baner sam w sobie dziala od dawna
   i nikt nie zauwazyl, ze druga polowa ukladu go nie karmi.           */
head("Baner o otwartej klapce");
{
  const baner = () => document.getElementById("openWarn").classList.contains("hide");
  const tekst = () => document.getElementById("openWarnWhen").textContent;
  const teraz = Math.round(Date.now()/1000);

  A.__setState({ cfg:{ profil:"tydzien" } });
  A.renderOpenWarn({ boxOpen:true, openSince: teraz - 600, lastSeen: teraz });
  check(!baner(), "otwarta klapka zapala baner");
  check(/Otwarte od 10 min/.test(tekst()), `i liczy czas od otwarcia ("${tekst()}")`);

  A.renderOpenWarn({ boxOpen:false, lastSeen: teraz });
  check(baner(), "zamknieta klapka gasi baner");

  /* Bez `openSince` zostaje samo zdanie - i ma mowic o KLAPCE, bo pudelko
     tygodniowe nie ma wieczka. Zdanie o cudzej czesci urzadzenia czyta sie
     jak blad aplikacji, a nie jak ostrzezenie. */
  A.renderOpenWarn({ boxOpen:true, lastSeen: teraz });
  check(/klapkę/.test(tekst()), `pudelko tygodniowe mowi o klapce ("${tekst()}")`);
  A.__setState({ cfg:{ profil:"warfin" } });
  A.renderOpenWarn({ boxOpen:true, lastSeen: teraz });
  check(/wieczko/.test(tekst()), "a dzienne dalej o wieczku");

  /* Milczace pudelko nie moze twierdzic, ze wie, co sie dzieje TERAZ. */
  A.renderOpenWarn({ boxOpen:true, openSince: teraz - 600, lastSeen: teraz - 6*3600 });
  check(/milczy/.test(tekst()), "po dlugiej ciszy baner mowi, ze nie wie");

  /* I to jest polowa, ktora byla zepsuta: bez `lastSeen` licznik rosnie
     sam z siebie, bo nie ma do czego liczyc.                          */
  check(/lastSeen/.test(html), "aplikacja liczy swiezosc z lastSeen");
  A.__setState({ cfg:{ profil:undefined } });
}

/* ═══════════ SKAD JEST PROCENT BATERII (D139) ═══════════

   Kuba dolozyl czujnik MAX17048, bo dzielnik na tej plytce melduje
   2,32 V i nie wiemy dlaczego (D136). "62%" z czujnika i "62%"
   z dzielnika wygladaja na ekranie identycznie - a to wlasnie ta roznica
   rozstrzyga jedyne pytanie, ktore w tej sprawie zostalo: czy czujnik
   w ogole sie odzywa.                                                 */
head("Zrodlo pomiaru baterii");
{
  const dev = () => document.getElementById("devInfo").innerHTML;
  const teraz = Math.round(Date.now()/1000);

  A.renderStatus({ lastSeen: teraz, battery: 62, volt: 3.9, battSrc: "max17048" });
  check(/Pomiar baterii/.test(dev()) && /MAX17048/.test(dev()),
        "pomiar z czujnika jest podpisany czujnikiem");

  A.renderStatus({ lastSeen: teraz, battery: 62, volt: 3.9, battSrc: "dzielnik" });
  check(/dzielnik napięcia/.test(dev()), "a pomiar z dzielnika - dzielnikiem");

  A.renderStatus({ lastSeen: teraz, volt: 2.32, battSrc: "brak" });
  check(/nie działa/.test(dev()), "zepsuty pomiar mowi wprost, ze nie dziala");
  check(document.getElementById("batBig").textContent === "—",
        "i nadal nie udaje zera procent");

  /* Starszy program pudelka tego pola nie przysyla. Wtedy wiersza nie
     ma - zamiast zgadywac za niego.                                  */
  A.renderStatus({ lastSeen: teraz, battery: 62, volt: 3.9 });
  check(!/Pomiar baterii/.test(dev()),
        "bez tego pola nie zmyslamy zrodla");

  /* Nazwa, ktorej nie znamy, idzie na ekran surowo - udawanie, ze ja
     rozumiemy, byloby gorsze niz przyznanie sie.                     */
  A.renderStatus({ lastSeen: teraz, battery: 62, volt: 3.9, battSrc: "cosNowego" });
  check(/cosNowego/.test(dev()), "nieznane zrodlo pokazujemy surowo");

  /*  DWA ROZNE KLOPOTY, DWIE ROZNE ROBOTY (D142).

      Kuba: "nie bede patrzyl na monitor, zobacze w aplikacji". Przy
      `czeka` i przy `cichy` procent przychodzi z dzielnika i wyglada
      identycznie - ale pierwsze naprawia sie odczekaniem minuty,
      a drugie lutownica. Bez tego rozroznienia czlowiek stojacy nad
      pudelkiem wybierze zle: rozlutuje dzialajacy modul albo bedzie
      czekal na czujnik, ktorego nikt nie podlaczyl.                  */
  A.renderStatus({ lastSeen: teraz, battery: 48, volt: 3.8,
                   battSrc: "dzielnik", gauge: "czeka" });
  check(/odczekaj/.test(dev()) && !/nie odzywa/.test(dev()),
        "czujnik, ktory jeszcze liczy, nie jest wzywaniem lutownicy");

  A.renderStatus({ lastSeen: teraz, battery: 48, volt: 3.8,
                   battSrc: "dzielnik", gauge: "cichy" });
  check(/nie odzywa/.test(dev()) && !/odczekaj/.test(dev()),
        "a milczacy czujnik mowi wprost, ze milczy");

  /* Pudelko bez czujnika (albo starszy program) nie dostaje zadnego
     dopisku - zgadywanie za nie byloby gorsze niz cisza.             */
  A.renderStatus({ lastSeen: teraz, battery: 48, volt: 3.8, battSrc: "dzielnik" });
  check(!/odczekaj/.test(dev()) && !/nie odzywa/.test(dev()),
        "bez pola o czujniku nie dopisujemy nic");

  /*  DWA POMIARY TEJ SAMEJ BATERII W JEDNEJ CHWILI (D141).

      To jedyna droga do odpowiedzi na pytanie wiszace od 0.3.0: czy
      2,32 V z dzielnika to zly wspolczynnik, czy brak kontaktu. Liczba
      ma sens TYLKO razem z ta druga, wiec stoja w jednym wierszu.    */
  A.renderStatus({ lastSeen: teraz, battery: 87, volt: 3.98,
                   battSrc: "max17048", gauge: "ok", voltDz: 2.32 });
  check(/Dzielnik obok czujnika/.test(dev()), "porownanie obu pomiarow jest w Urzadzeniu");
  check(/2\.32 V/.test(dev()) && /3\.98 V/.test(dev()),
        "i podaje obie liczby, bo kazda z osobna nie znaczy nic");

  A.renderStatus({ lastSeen: teraz, battery: 87, volt: 3.98, battSrc: "max17048", gauge: "ok" });
  check(!/Dzielnik obok czujnika/.test(dev()),
        "bez pomiaru porownawczego wiersza nie ma - zero wygladaloby jak pomiar");
}

/*  LADOWANIE ZMIERZONE, NIE ZGADNIETE (D143).

    Pytanie Kuby: "a jak bedzie mi sie ladowalo, to sie pokaze, ze sie
    laduje". Do 0.12.0 pudelko tygodniowe nie wysylalo `charging` w ogole
    - nie mialo czym tego poznac. Czujnik podaje TEMPO w %/h, wiec
    ladowanie jest pomiarem, a nie wnioskiem ze wzrostu napiecia.

    Przy czujniku procent przy kablu jest PRAWDZIWY i to odwraca
    zachowanie z pudelka dziennego: tam liczbe wyszarzamy jako "sprzed
    ladowania", bo dzielnik mierzy wtedy ladowarke.                   */
/*  TO SAMO W PUDELKU TYGODNIOWYM - z jego numerem wersji i jego slowem
    (D144). "wymaga 1.45.0" na pudelku, ktore ma 0.3.0, kazaloby szukac
    aktualizacji, ktorej nie ma i nigdy nie bedzie: to dwa osobne
    programy i dwie osobne numeracje.                                 */
/*  KILKA GODZIN PRZYPOMNIEN (D145). Prosba Kuby: "zeby dalo sie ustawic
    godziny przypomnien wiecej niz jedna". Dalo sie juz wczesniej, ale
    karta dnia pokazywala ZAWSZE pierwsza z listy - czyli o 19:00 pisala
    "przypomnienie o 08:00", podajac godzine, ktora dawno minela, jako to,
    co dopiero bedzie.                                                  */
head("Karta dnia przy kilku przypomnieniach");
{
  const key = A.todayKey();
  const tz = -new Date().getTimezoneOffset();
  const gdy = () => document.getElementById("todayWhen").textContent;
  const teraz = new Date();
  const hhmm = (m) => String(Math.floor(m/60)).padStart(2,"0") + ":" +
                      String(m%60).padStart(2,"0");
  const m = teraz.getHours()*60 + teraz.getMinutes();

  /* Jedna godzina ZA nami i jedna PRZED - karta ma pokazac te przed. */
  const minela  = hhmm((m + 1440 - 120) % 1440);
  const przyszla = hhmm((m + 90) % 1440);

  A.__setState({ cfg:{ profil:"tydzien", schedule:[minela, przyszla], tzOffsetMin: tz },
                 doses:{}, events:[] });
  A.renderToday();
  check(gdy().includes(przyszla), `karta pokazuje najblizsze przypomnienie ("${gdy()}")`);
  check(!gdy().includes(minela), "a nie to, ktore juz minelo");

  /* Przy jednej godzinie zachowanie bez zmian. */
  A.__setState({ cfg:{ profil:"tydzien", schedule:[przyszla], tzOffsetMin: tz },
                 doses:{}, events:[] });
  A.renderToday();
  check(gdy().includes(przyszla), "przy jednej godzinie nic sie nie zmienia");

  /* Pusty harmonogram nie moze wywalic ekranu ani pokazac "undefined". */
  A.__setState({ cfg:{ profil:"tydzien", schedule:[], tzOffsetMin: tz },
                 doses:{}, events:[] });
  A.renderToday();
  check(!/undefined/.test(gdy()), `bez godzin mowimy kreska ("${gdy()}")`);

  A.__setState({ cfg:{ profil:"warfin", schedule:["20:00"], tzOffsetMin: tz } });
}

/*  KTORA KOMORA JEST OTWARTA (D148). Prosba Kuby: "niech pokazuje, ktora
    komora jest otwarta, tak zebysmy wiedzieli".

    To NIE jest powrot do D140: tam odpadlo tlumaczenie numeru na DZIEN
    TYGODNIA, bo zalezalo od kolejnosci rezystorow i pudelko nie umialo
    tego sprawdzic. Tu jedzie sam numer i opisuje STAN TERAZ - ktorej
    klapki szukac. Test pilnuje obu polow naraz: numer JEST, nazwy dnia
    NIE MA.                                                            */
head("Ktora komora jest otwarta");
{
  const teraz = Math.round(Date.now()/1000);
  const baner = () => document.getElementById("openWarnWhen").textContent;
  const dev   = () => document.getElementById("devInfo").innerHTML;
  A.__setState({ cfg:{ profil:"tydzien" } });
  A.__setPudelko("pillbox02");

  A.renderStatus({ lastSeen: teraz - 60, battery: 70, boxOpen: true,
                   openSince: teraz - 600, openSlot: 2 });
  check(/Komora 3/.test(baner()), `baner mowi, ktora komora ("${baner()}")`);
  check(/komora 3/i.test(dev()), "i to samo stoi w Urzadzeniu");
  /* 9, nie 10: czas liczymy do chwili, w ktorej pudelko to WIDZIALO
     (lastSeen), a nie do "teraz" - licznik nie ma rosnac sam z siebie. */
  check(/9 min \(od /.test(baner()), `czas otwarcia zostaje obok numeru ("${baner()}")`);
  for (const d of ["poniedziałek","wtorek","środa","czwartek","piątek","sobota","niedziela"])
    check(!baner().includes(d), `bez nazwy dnia przy komorze (${d})`);

  /*  Numerujemy od JEDYNKI - tak samo, jak pudelko liczy pikniecia
      w autotescie. Dwie rozne numeracje tej samej przegrodki byly do
      pomylenia az nazbyt latwo.                                     */
  A.renderStatus({ lastSeen: teraz - 60, battery: 70, boxOpen: true, openSlot: 0 });
  check(/Komora 1/.test(baner()), `komora 0 z pudelka to komora 1 na ekranie ("${baner()}")`);
  A.renderStatus({ lastSeen: teraz - 60, battery: 70, boxOpen: true, openSlot: 6 });
  check(/Komora 7/.test(baner()), "a komora 6 to siodma");

  /*  KILKA NARAZ to napelnianie, nie dawka - i tak ma byc nazwane. */
  A.renderStatus({ lastSeen: teraz - 60, battery: 70, boxOpen: true, openSlot: -2 });
  check(/kilka klapek naraz/i.test(baner()), `napelnianie mowimy slowem ("${baner()}")`);

  /*  Starszy program pudelka tego pola nie przysyla - wtedy baner mowi
      tyle, co dotad, zamiast zgadywac numer.                        */
  A.renderStatus({ lastSeen: teraz - 60, battery: 70, boxOpen: true, openSince: teraz - 600 });
  check(/Otwarte od/.test(baner()) && !/omora/.test(baner()),
        `bez pola nie zmyslamy komory ("${baner()}")`);
  A.renderStatus({ lastSeen: teraz - 60, battery: 70, boxOpen: true, openSlot: 99 });
  check(!/omora/.test(baner()), "numer spoza zakresu to brak danych, nie smiec");

  A.__setPudelko("pillbox01");
  A.__setState({ cfg:{ profil:"warfin" } });
}

head("Stary program pudelka a meldunek o klapce");
{
  const teraz = Math.round(Date.now()/1000);
  const dev = () => document.getElementById("devInfo").innerHTML;
  A.__setState({ cfg:{ profil:"tydzien" } });
  A.__setPudelko("pillbox02");

  A.renderStatus({ lastSeen: teraz, battery: 60, volt: 3.9 });
  check(/Klapka/.test(dev()) && !/Wieczko/.test(dev()),
        "pudelko tygodniowe ma klapki, nie wieczko");
  check(/0\.8\.0/.test(dev()) && !/1\.53\.0/.test(dev()),
        "i swoj numer wersji, nie numer pudelka dziennego");

  A.renderStatus({ lastSeen: teraz, battery: 60, volt: 3.9, boxOpen: true });
  check(/otwarte/.test(dev()) && !/wymaga programu/.test(dev()),
        "a gdy pole przychodzi, mowimy stan zamiast o wersji");

  /* Wracamy do pudelka dziennego - stan globalny zostaje po tym bloku
     i nastepne testy mialyby cudze urzadzenie pod reka.              */
  A.__setPudelko("pillbox01");
  A.__setState({ cfg:{ profil:"warfin" } });
}

head("Ladowanie w pudelku z czujnikiem");
{
  const teraz = Math.round(Date.now()/1000);
  const big = () => document.getElementById("batBig");
  const txt = (id) => document.getElementById(id).textContent;

  A.renderStatus({ lastSeen: teraz, battery: 64, volt: 3.9, battSrc: "max17048",
                   gauge: "ok", charging: true, crate: 36 });
  check(txt("batChip").startsWith("ładuje"), "plakietka mowi, ze sie laduje");
  check(big().textContent === "64%", "a procent jest widoczny, nie schowany");
  check(!/sprzed ładowania/.test(txt("batEta")),
        "czujnik mierzy przy kablu, wiec nie straszymy odczytem sprzed ladowania");
  check(/Pełne za ok\./.test(txt("batEta")) && /36 %\/h/.test(txt("batEta")),
        `czas do pelna liczony z tempa ("${txt("batEta")}")`);
  check(big().style.color !== "var(--dim2)", "liczby nie wyszarzamy - ona jest prawdziwa");

  /* 64% przy 36 %/h to 60 minut do pelna. Liczba ma wyjsc z pomiaru,
     a nie z zaokraglenia w przyblizeniu.                             */
  check(/1 h 0 min/.test(txt("batEta")), `60 minut z 36 %/h ("${txt("batEta")}")`);

  /* Pudelko dzienne zostaje po staremu: tam procent przy kablu NIE jest
     pomiarem ogniwa, tylko napiecia ladowarki.                       */
  A.renderStatus({ lastSeen: teraz, battery: 64, volt: 4.2, battSrc: "dzielnik",
                   charging: true });
  check(/sprzed ładowania|nie da się go zmierzyć/.test(txt("batEta")),
        "przy dzielniku dalej mowimy, ze procentu przy kablu nie da sie zmierzyc");
  check(big().style.color === "var(--dim2)", "i dalej wyszarzamy liczbe");

  /* Tempa moze nie byc (starszy program, 17043 pod tym samym adresem).
     Wtedy mowimy tylko tyle, ile wiemy.                              */
  A.renderStatus({ lastSeen: teraz, battery: 64, volt: 3.9, battSrc: "max17048",
                   gauge: "ok", charging: true });
  check(txt("batEta") === "Ładuje się.", `bez tempa nie zmyslamy czasu ("${txt("batEta")}")`);

  /* Pudelko, ktore NIE laduje, nie moze o tym pisac - pole `charging`
     ma znaczyc dokladnie to, co znaczy.                              */
  A.renderStatus({ lastSeen: teraz, battery: 64, volt: 3.9, battSrc: "max17048",
                   gauge: "ok", charging: false, crate: -0.4 });
  check(!/ładuje|Ładuje/.test(txt("batChip") + txt("batEta")),
        "przy ujemnym tempie nie ma mowy o ladowaniu");
}

head("Zgodnosc wersji aplikacji");
check(/const APP_VERSION = "([\d.\-]+)"/.test(html), "index.html deklaruje wersje");
const av = html.match(/const APP_VERSION = "([\d.\-]+)"/)?.[1];
const sw = readFileSync(new URL("../sw.js", import.meta.url), "utf8");
const cv = sw.match(/const CACHE = "pillbox-([\d.\-]+)"/)?.[1];
check(av === cv, `wersja w index.html (${av}) zgadza sie z sw.js (${cv})`);

console.log("\n──────────────────────────────────────");
console.log(`  ZALICZONE: ${PASS}    BLEDY: ${FAIL}`);
console.log("──────────────────────────────────────");
process.exit(FAIL ? 1 : 0);
