# Mapa kodu — gdzie co stoi

**Plik jest generowany** (`python3 tests/mapa.py`, robi to tez `tests/run_all.sh`).
Nie poprawiaj recznie — zmiany przepadna przy najblizszym przebiegu testow.

Po co: `index.html` i `PillBox.ino` maja razem ~220 tys. tokenow. Wczytanie
ktoregokolwiek w calosci kosztuje wiecej niz cale zadanie, ktore go dotyczy.
Majac zakres linii czyta sie fragment:

```bash
sed -n '2800,2960p' index.html          # jeden obszar
grep -n "nazwaFunkcji" index.html       # gdy znasz nazwe
```

## `index.html` — 9202 linii, ~130 tys. tokenow

Ekrany (`<section>`) i dwa duze bloki. Zakladki `tab-*` odpowiadaja
pozycjom w pasku nawigacji i podekranom Ustawien.

| od | do | co |
|---|---|---|
| 21 | 21 | CSS — poczatek |
| 22 | 263 | SYSTEM WIZUALNY PillBox |
| 264 | 360 | EKRAN GŁÓWNY — KARTA DNIA |
| 361 | 433 | INFORMACJA ZWROTNA |
| 434 | 904 | TABLETKA W 3D |
| 905 | 1065 | tab-cal |
| 1066 | 1114 | tab-inr |
| 1115 | 1205 | tab-ana |
| 1206 | 1314 | tab-set |
| 1315 | 1395 | tab-lek |
| 1396 | 1405 | tab-pud |
| 1406 | 1425 | tab-sinr |
| 1426 | 1465 | tab-wifi |
| 1466 | 1566 | tab-tg |
| 1567 | 1600 | tab-dev |
| 1601 | 1717 | tab-diag |
| 1718 | 2044 | tab-help |
| 2045 | 2066 | tab-ev |
| 2067 | 2157 | tab-hist |
| 2158 | 2166 | JS — poczatek |
| 2167 | 2400 | KONFIGURACJA — wklej z Firebase Console → Ustawienia projektu |
| 2401 | 2475 | INFORMACJA ZWROTNA |
| 2476 | 2570 | STREFY CZASOWE |
| 2571 | 2598 | TABLETKA — rysowana, z nacięciem krzyżowym jak Warfin. |
| 2599 | 2665 | TABLETKA JAKO BRYŁA |
| 2666 | 2680 | LOGOWANIE |
| 2681 | 2820 | TEST POŁĄCZENIA — przechodzi całą drogę danych krok po kroku |
| 2821 | 3201 | START |
| 3202 | 3262 | OSŁONA RYSOWANIA |
| 3263 | 3321 | REKONCYLIACJA |
| 3322 | 3526 | ŻADEN ZAPIS DO BAZY NIE CZEKA W NIESKOŃCZONOŚĆ |
| 3527 | 3585 | KALENDARZ |
| 3586 | 3856 | HISTORIA ROZPISANIA DAWKI |
| 3857 | 4064 | ILE MINĘŁO OD POPRZEDNIEJ DAWKI |
| 4065 | 4216 | ARKUSZ DNIA |
| 4217 | 4316 | WZIĄŁEM TERAZ |
| 4317 | 4431 | INR |
| 4432 | 4571 | ODSTĘP MIĘDZY POMIARAMI INR |
| 4572 | 4584 | STATUS PUDEŁKA |
| 4585 | 4734 | DIAGNOSTYKA — surowe zdarzenia z pudełka obok tego, co aplikacja |
| 4735 | 4896 | KOLEJKA ZAPISÓW — to samo, co pudełko ma w pamięci nieulotnej. |
| 4897 | 5186 | OSTRZEŻENIA — celowo NIE schowane w Diagnostyce |
| 5187 | 5227 | KOLEJKA, KTÓRA NIE SCHODZI |
| 5228 | 5389 | EKRAN, KTÓRY SIĘ NIE NARYSOWAŁ |
| 5390 | 6079 | EKRAN ZDARZEN |
| 6080 | 6198 | ZAPAS TABLETEK |
| 6199 | 6553 | USTAWIENIA |
| 6554 | 6861 | POWIADOMIENIA NA TELEFON — BOT TELEGRAM (D67) |
| 6862 | 7337 | AKTUALIZACJA PROGRAMU PUDEŁKA (D59) |
| 7338 | 7709 | SIECI WIDZIANE PRZEZ PUDEŁKO |
| 7710 | 7920 | ANALIZA |
| 7921 | 8306 | WYKRESY ANALIZY |
| 8307 | 8463 | RAPORT |
| 8464 | 8525 | KONTEKST DNIA (TAGI) |
| 8526 | 8576 | KOPIA ZAPASOWA |
| 8577 | 8790 | KOPIA NA TELEGRAM |
| 8791 | 8856 | WIEK KOPII |
| 8857 | 8997 | ODTWARZANIE Z KOPII |
| 8998 | 9072 | KOPIE Z BAZY |
| 9073 | 9160 | NAWIGACJA |
| 9161 | 9202 | AUTOMATYCZNA AKTUALIZACJA |

**Funkcje** (234) — nazwa i linia deklaracji:

*KONFIGURACJA — wklej z Firebase Console → Ustawienia projektu* — `opisPlikFirmware`&nbsp;2208, `wersjaZTelegramem`&nbsp;2217, `wersjaZOtwarciem`&nbsp;2229, `pudelkoZnane`&nbsp;2235, `wybranePudelko`&nbsp;2237, `korzenDanych`&nbsp;2261, `odmowaRegul`&nbsp;2280, `sprawdzDostepPudelek`&nbsp;2285, `wybierzPudelko`&nbsp;2308, `profilTydzien`&nbsp;2370, `ustawProfil`&nbsp;2375

*INFORMACJA ZWROTNA* — `toast`&nbsp;2422, `busy`&nbsp;2438, `todayKey`&nbsp;2465, `dzisiajKey`&nbsp;2469, `inNightWindow`&nbsp;2472

*STREFY CZASOWE* — `tzOffsetFor`&nbsp;2527, `tzName`&nbsp;2543, `tzLabel`&nbsp;2544, `tzOffsetTxt`&nbsp;2545, `devDate`&nbsp;2551, `devKey`&nbsp;2556, `devHM`&nbsp;2561, `slotMin`&nbsp;2562, `pillColors`&nbsp;2564

*TABLETKA — rysowana, z nacięciem krzyżowym jak Warfin.* — `tabletSVG`&nbsp;2575

*TABLETKA JAKO BRYŁA* — `tablet3D`&nbsp;2612, `cieniuj`&nbsp;2639, `doseGraphic`&nbsp;2656

*LOGOWANIE* — `doLogin`&nbsp;2670

*TEST POŁĄCZENIA — przechodzi całą drogę danych krok po kroku* — `testPolaczenia`&nbsp;2690, `wyczyscCache`&nbsp;2785, `fbSignOut`&nbsp;2804

*START* — `boot`&nbsp;2822

*OSŁONA RYSOWANIA* — `rysuj`&nbsp;3229, `rysujWszystkie`&nbsp;3242, `renderAll`&nbsp;3246

*REKONCYLIACJA* — `brakujePokrycia`&nbsp;3269, `reconcileDecyzja`&nbsp;3308

*ŻADEN ZAPIS DO BAZY NIE CZEKA W NIESKOŃCZONOŚĆ* — `zTerminem`&nbsp;3343, `zapiszReconcile`&nbsp;3355, `doReconcile`&nbsp;3394, `doReconcileWewn`&nbsp;3404, `reconcile`&nbsp;3525

*KALENDARZ* — `tydzienDawek`&nbsp;3565

*HISTORIA ROZPISANIA DAWKI* — `planNaDzien`&nbsp;3611, `dawkaNaDzien`&nbsp;3622, `dzienBezLeku`&nbsp;3643, `wyjatekNaDzien`&nbsp;3648, `opisDawkowania`&nbsp;3654, `dayDose`&nbsp;3668, `dzienZamkniety`&nbsp;3702, `trackingSince`&nbsp;3708, `beforeTracking`&nbsp;3709, `dayStatus`&nbsp;3711, `renderCalendar`&nbsp;3752, `seriaDni`&nbsp;3817, `doNastepnej`&nbsp;3835, `opisCzasu`&nbsp;3850

*ILE MINĘŁO OD POPRZEDNIEJ DAWKI* — `ostatniaDawka`&nbsp;3865, `trwanieTxt`&nbsp;3880, `kiedyDawkaTxt`&nbsp;3891, `odswiezOdDawki`&nbsp;3899, `startTikOdDawki`&nbsp;3913, `renderToday`&nbsp;3923

*ARKUSZ DNIA* — `closeSheet`&nbsp;4076, `renderSheet`&nbsp;4078, `resetDose`&nbsp;4156, `resetPlan`&nbsp;4163, `commitPlan`&nbsp;4168, `clearPlan`&nbsp;4184, `commitDose`&nbsp;4196

*WZIĄŁEM TERAZ* — `wezTeraz`&nbsp;4237, `askConfirm`&nbsp;4306

*INR* — `inrState`&nbsp;4318, `odswiezTerminInr`&nbsp;4331, `addInr`&nbsp;4340, `inrKeysOk`&nbsp;4426

*ODSTĘP MIĘDZY POMIARAMI INR* — `inrOdstep`&nbsp;4441, `inrTerminKey`&nbsp;4449, `inrDoTerminu`&nbsp;4461, `dniTxt`&nbsp;4470, `renderInr`&nbsp;4472, `inrChart`&nbsp;4544

*STATUS PUDEŁKA* — `relTime`&nbsp;4573, `devDayMon`&nbsp;4582

*DIAGNOSTYKA — surowe zdarzenia z pudełka obok tego, co aplikacja* — `renderTesty`&nbsp;4617, `renderBoxLog`&nbsp;4663, `logPrzelacz`&nbsp;4699, `renderNvsFailLog`&nbsp;4707

*KOLEJKA ZAPISÓW — to samo, co pudełko ma w pamięci nieulotnej.* — `magazyn`&nbsp;4752, `oczekWczytaj`&nbsp;4760, `oczekZapisz`&nbsp;4765, `oczekIle`&nbsp;4768, `zapiszPewnie`&nbsp;4778, `zapiszCfg`&nbsp;4816, `bazaOdmowila`&nbsp;4834, `oczekWyslij`&nbsp;4858, `oczekOdmowy`&nbsp;4895

*OSTRZEŻENIA — celowo NIE schowane w Diagnostyce* — `ostrzKolejka`&nbsp;4911, `ostrzReguly`&nbsp;4933, `lm`&nbsp;4972, `ostrzMilczy`&nbsp;4978, `nvsMalo`&nbsp;5058, `opisNvsFailKey`&nbsp;5075, `stratyDotyczaLeku`&nbsp;5128, `ostrzStraty`&nbsp;5140, `stratyCicho`&nbsp;5176

*KOLEJKA, KTÓRA NIE SCHODZI* — `ostrzZatkana`&nbsp;5208

*EKRAN, KTÓRY SIĘ NIE NARYSOWAŁ* — `ostrzRysowanie`&nbsp;5238, `renderOstrzezenia`&nbsp;5253, `bezPokrycia`&nbsp;5263, `wierszZdarzenia`&nbsp;5269, `pamiecPoziom`&nbsp;5305, `pamiecPudelkaTekst`&nbsp;5315, `renderPamiec`&nbsp;5345, `renderDiag`&nbsp;5350

*EKRAN ZDARZEN* — `evFiltr`&nbsp;5406, `evPasuje`&nbsp;5411, `renderEvents`&nbsp;5423, `opisPomiaruBaterii`&nbsp;5483, `nazwaOtwarcia`&nbsp;5495, `opisOtwartej`&nbsp;5513, `renderOpenWarn`&nbsp;5520, `minutyDoPelna`&nbsp;5581, `opisLadowania`&nbsp;5593, `opisLadowaniaCzujnik`&nbsp;5618, `dni`&nbsp;5634, `opisLadowan`&nbsp;5637, `tempoZHistorii`&nbsp;5690, `prognozaDni`&nbsp;5699, `opisPrognozy`&nbsp;5711, `czasKrotko`&nbsp;5733, `opisCzuwania`&nbsp;5741, `renderStatus`&nbsp;5759

*ZAPAS TABLETEK* — `yesterdayKey`&nbsp;6083, `dayAfter`&nbsp;6086, `pillsBaseInfo`&nbsp;6097, `settlePills`&nbsp;6107, `dniZapasu`&nbsp;6147, `renderPills`&nbsp;6160, `savePills`&nbsp;6181, `setPills`&nbsp;6192

*USTAWIENIA* — `opisLeku`&nbsp;6210, `renderKafelki`&nbsp;6216, `renderPudelka`&nbsp;6251, `renderSettings`&nbsp;6293, `tydzienZPol`&nbsp;6352, `renderWeekEditor`&nbsp;6364, `odswiezPodpowiedzTygodnia`&nbsp;6381, `tydzienZmieniony`&nbsp;6395, `rownajTydzien`&nbsp;6396, `renderPlanList`&nbsp;6444, `renderExceptions`&nbsp;6471, `wyslijSiec`&nbsp;6529

*POWIADOMIENIA NA TELEFON — BOT TELEGRAM (D67)* — `tgTokenPoprawny`&nbsp;6571, `tgZapytaj`&nbsp;6581, `tgKodParowania`&nbsp;6621, `tgZnajdzCzat`&nbsp;6637, `tgPolacz`&nbsp;6705, `tgProbna`&nbsp;6738, `tgOdlacz`&nbsp;6745, `renderTgStan`&nbsp;6767

*AKTUALIZACJA PROGRAMU PUDEŁKA (D59)* — `sprawdzAktualizacje`&nbsp;6882, `pobierzOpisFirmware`&nbsp;6888, `wyslijAktualizacje`&nbsp;6911, `anulujAktualizacje`&nbsp;6956, `renderOta`&nbsp;6962, `renderNetStan`&nbsp;7264

*SIECI WIDZIANE PRZEZ PUDEŁKO* — `opisSygnalu`&nbsp;7349, `renderSkan`&nbsp;7355, `szukajSieci`&nbsp;7407, `wybierzSiec`&nbsp;7415, `wyslijPolecenieSieci`&nbsp;7433, `siecZIndeksu`&nbsp;7443, `tzChanged`&nbsp;7477, `cfgTime`&nbsp;7482, `addSlot`&nbsp;7490, `zapiszPlanDnia`&nbsp;7503, `saveConfig`&nbsp;7521, `inrKrokiZakresu`&nbsp;7592, `opcjeInr`&nbsp;7599, `inrZakresZmieniony`&nbsp;7610, `wypelnijListyZakresu`&nbsp;7623, `saveInrRange`&nbsp;7634, `wypelnijListeOdstepu`&nbsp;7668, `saveInrEvery`&nbsp;7681, `odswiezPodpowiedzInr`&nbsp;7691

*ANALIZA* — `openTimeOf`&nbsp;7716, `openMinutes`&nbsp;7722, `sredniaPora`&nbsp;7746, `kwantyl`&nbsp;7754, `dniMiedzy`&nbsp;7762, `odstepyZPunktow`&nbsp;7776, `analyze`&nbsp;7785, `inrContext`&nbsp;7887

*WYKRESY ANALIZY* — `komorkaRytmu`&nbsp;7946, `rytmSVG`&nbsp;7958, `poryWCzasieSVG`&nbsp;8020, `iskraSVG`&nbsp;8088, `dowSVG`&nbsp;8116, `dniRytmu`&nbsp;8152, `skutecznoscTygodniami`&nbsp;8173, `renderAnalysis`&nbsp;8201

*RAPORT* — `collectRows`&nbsp;8308, `makeReport`&nbsp;8345

*KONTEKST DNIA (TAGI)* — `tagiDnia`&nbsp;8496, `tagiPrzed`&nbsp;8504, `tagPrzelacz`&nbsp;8513

*KOPIA ZAPASOWA* — `zbierzKopie`&nbsp;8556, `opisKopii`&nbsp;8566

*KOPIA NA TELEGRAM* — `tgKopiaUst`&nbsp;8611, `tgCzatKopii`&nbsp;8618, `odswiezKopie`&nbsp;8625, `tgKopiaCzatZapisz`&nbsp;8633, `tgKopiaCzatZnajdz`&nbsp;8653, `tgKopiaWlacz`&nbsp;8683, `tgKopiaWylacz`&nbsp;8702, `kopiaNaTelegram`&nbsp;8711, `kopiaAutomat`&nbsp;8762

*WIEK KOPII* — `dniOdDaty`&nbsp;8809, `wiekKopiiTxt`&nbsp;8815, `renderKopiaStan`&nbsp;8823, `zapiszKopie`&nbsp;8838

*ODTWARZANIE Z KOPII* — `policzOdtworzenie`&nbsp;8872, `ustawieniaDoOdtworzenia`&nbsp;8920, `wczytajKopie`&nbsp;8935, `kopiaCzytelna`&nbsp;8940, `odtworzKopie`&nbsp;8950, `kopiaWybrana`&nbsp;8983

*KOPIE Z BAZY* — `kopieZBazy`&nbsp;9007, `odtworzZBazy`&nbsp;9039, `exportCsv`&nbsp;9051

*NAWIGACJA* — `wrocZEkranu`&nbsp;9159


---

## `firmware/PillBox/PillBox.ino` — 7214 linii

| od | do | blok |
|---|---|---|
| 1 | 64 | PillBox.ino  -  Inteligentne pudelko na leki / IoT Pill Reminder |
| 65 | 341 | PAMIEC RTC  (przezywa deep sleep, ginie po odlaczeniu zasilania) |
| 342 | 639 | STAN GLOBALNY |
| 640 | 902 | 1.  POMIAR BATERII |
| 903 | 1065 | 2.  BUZZER  (pasywny piezo -> PWM przez LEDC) |
| 1066 | 1253 | 3.  GPIO / WYBUDZANIE |
| 1254 | 1368 | 4.  HARMONOGRAM |
| 1369 | 1494 | 4a.  DNI BEZ LEKU |
| 1495 | 1516 | 4b.  PUDELKO ZOSTAWIONE OTWARTE |
| 1517 | 1649 | 4c.  DZIENNIK WIECZKA - USUNIETY (D109) |
| 1650 | 2089 | 5.  KOLEJKA OFFLINE  (Preferences / NVS - pierscien) |
| 2090 | 2606 | 6.  WiFi |
| 2607 | 3697 | 7.  FIREBASE  (REST: Auth email/haslo + Realtime Database) |
| 3698 | 4082 | 8.  ZDARZENIA |
| 4083 | 4138 | 9.  ALARM |
| 4139 | 4357 | 10.  PORTAL KONFIGURACJI WiFi  (zamiast Bluetooth) |
| 4358 | 4849 | 10a2. AKTUALIZACJA PROGRAMU PRZEZ WIFI  (OTA)   -  D59 |
| 4850 | 4984 | 10b. CZARNA SKRZYNKA |
| 4985 | 5381 | 10c. GESTY SERWISOWE I AUTOTEST |
| 5382 | 5804 | 10b. POWIADOMIENIA NA TELEFON  (bot Telegram, D67) |
| 5805 | 6435 | 11.  DEEP SLEEP |
| 6436 | 7214 | 12.  SETUP  =  cala logika (loop() nigdy nie jest osiagany) |

**Funkcje** (191):

*STAN GLOBALNY* — `zanotujNvsFail`&nbsp;420, `nvsPutStr`&nbsp;439, `nvsPutU16`&nbsp;462, `nvsPutU32`&nbsp;485, `nvsPutI16`&nbsp;511, `nvsPutU8`&nbsp;518, `nvsWolneWpisy`&nbsp;533, `nvsWolneProcent`&nbsp;547, `radioDolicz`&nbsp;602, `syncTimeNTP`&nbsp;610, `logbookJson`&nbsp;611, `setTakenDay`&nbsp;616, `kolejkaZwolnijMiejsce`&nbsp;617, `note`&nbsp;619, `awakeTooLong`&nbsp;633, `extendAwake`&nbsp;635

*1.  POMIAR BATERII* — `readBatteryRaw`&nbsp;648, `battPercentFromCurve`&nbsp;704, `resetBatteryFilter`&nbsp;736, `zapiszKoniecLadowania`&nbsp;759, `trackCharging`&nbsp;774, `battSmooth`&nbsp;828, `readBattery`&nbsp;880

*2.  BUZZER  (pasywny piezo -> PWM przez LEDC)* — `buzzerInit`&nbsp;906, `buzzerTone`&nbsp;915, `buzzerTonCicho`&nbsp;926, `buzzerOff`&nbsp;935, `beepAck`&nbsp;947, `beepErr`&nbsp;971, `beepQueued`&nbsp;981, `beepAlreadyTaken`&nbsp;991, `beepNowaWersja`&nbsp;1016, `beepLowStock`&nbsp;1026, `beepLowBattery`&nbsp;1035, `beepBoxOpen`&nbsp;1051, `beepCharging`&nbsp;1059

*3.  GPIO / WYBUDZANIE* — `configureInputs`&nbsp;1069, `powodResetuOpis`&nbsp;1091, `zanotujReset`&nbsp;1109, `reedPoziomStabilny`&nbsp;1154, `boxIsOpen`&nbsp;1178, `boxIsOpenPewnie`&nbsp;1197, `buttonPressed`&nbsp;1201, `wakeName`&nbsp;1203

*4.  HARMONOGRAM* — `godzinaPoprawna`&nbsp;1267, `parseSchedule`&nbsp;1276, `loadSchedule`&nbsp;1289, `saveSchedule`&nbsp;1312, `localMinutesOfDay`&nbsp;1323, `slotMinutes`&nbsp;1330, `localDayNumber`&nbsp;1339, `matchSlot`&nbsp;1347, `secondsToDayBoundary`&nbsp;1362

*4a.  DNI BEZ LEKU* — `localWeekday`&nbsp;1389, `dateKeyToNum`&nbsp;1397, `dawkaNaDobe`&nbsp;1410, `dzisBezLeku`&nbsp;1420, `parseDoseWeek`&nbsp;1429, `parseDoseEx`&nbsp;1447, `saveDosing`&nbsp;1469, `loadDosing`&nbsp;1482

*4b.  PUDELKO ZOSTAWIONE OTWARTE* — `openWarnSecondsLeft`&nbsp;1506

*4c.  DZIENNIK WIECZKA - USUNIETY (D109)* — `jsonEscape`&nbsp;1540, `nvsFailLogDoWyslania`&nbsp;1556, `nvsFailLogJson`&nbsp;1566, `nvsFailLogOznaczWyslany`&nbsp;1584, `trackBoxOpen`&nbsp;1588, `secondsToNextSlot`&nbsp;1635

*5.  KOLEJKA OFFLINE  (Preferences / NVS - pierscien)* — `rekordTs`&nbsp;1666, `rekordBezDaty`&nbsp;1673, `tsDoBazy`&nbsp;1682, `queuePush`&nbsp;1686, `queueCount`&nbsp;1724, `queuePeek`&nbsp;1731, `queuePop`&nbsp;1762, `queueUklad`&nbsp;1805, `queueSprzatnij`&nbsp;1905, `queueDrop`&nbsp;1938, `przesunZnaczniki`&nbsp;1962, `queueShiftTimestamps`&nbsp;1977, `queueNadajCzas`&nbsp;2025, `queueEpokaSkasuj`&nbsp;2068

*6.  WiFi* — `netKlucz`&nbsp;2107, `wifiSieciCount`&nbsp;2111, `wifiSiecSsid`&nbsp;2118, `wifiSiecPass`&nbsp;2127, `wifiListeZapisz`&nbsp;2154, `wifiListeCzytaj`&nbsp;2178, `wifiSiecDodaj`&nbsp;2191, `wifiSiecUsun`&nbsp;2222, `wifiSiecPriorytet`&nbsp;2255, `zapamietajAp`&nbsp;2285, `apPodpowiedzPasuje`&nbsp;2296, `wifiBeginZPodpowiedzia`&nbsp;2304, `wifiCzekajNaLacze`&nbsp;2337, `wifiSprobuj`&nbsp;2350, `netSkadZnany`&nbsp;2387, `netSkadZapamietaj`&nbsp;2402, `wifiConnect`&nbsp;2414, `wifiOff`&nbsp;2537, `wifiUspij`&nbsp;2551, `syncTimeNTP`&nbsp;2557

*7.  FIREBASE  (REST: Auth email/haslo + Realtime Database)* — `tokenZPamieci`&nbsp;2624, `zapomnijToken`&nbsp;2633, `hasloJestPrawdziwe`&nbsp;2678, `hasloZPamieci`&nbsp;2683, `hasloWPamieci`&nbsp;2692, `hasloUtrwal`&nbsp;2696, `hasloDoLogowania`&nbsp;2709, `tgTokenZPamieci`&nbsp;2729, `tgChatZPamieci`&nbsp;2736, `tgSkonfigurowany`&nbsp;2745, `tgUtrwal`&nbsp;2752, `tgZapomnij`&nbsp;2764, `firebaseSignIn`&nbsp;2798, `rtdbUrl`&nbsp;2893, `rtdbSend`&nbsp;2915, `rekordKompletny`&nbsp;2942, `pushEventRecord`&nbsp;2951, `pushLidState`&nbsp;3008, `otaSumaZPamieci`&nbsp;3059, `otaSumaWgranej`&nbsp;3081, `pushStatus`&nbsp;3104, `fetchConfig`&nbsp;3331, `trwaleOdrzucony`&nbsp;3655, `flushQueue`&nbsp;3659

*8.  ZDARZENIA* — `makeRecordAt`&nbsp;3701, `makeRecord`&nbsp;3723, `loadDayMarkers`&nbsp;3733, `clearDayMarkers`&nbsp;3752, `setTakenDay`&nbsp;3766, `setRolloverDay`&nbsp;3774, `zapiszDawke`&nbsp;3804, `oznaczAlarmObsluzony`&nbsp;3847, `alarmJuzObsluzony`&nbsp;3880, `ostatniSlotDoby`&nbsp;3906, `juzDzisBrane`&nbsp;3916, `checkDayRollover`&nbsp;3923, `reportEvent`&nbsp;4005

*9.  ALARM* — `alarmPotwierdzony`&nbsp;4106, `runAlarmWindow`&nbsp;4111

*10.  PORTAL KONFIGURACJI WiFi  (zamiast Bluetooth)* — `htmlEscape`&nbsp;4152, `portalPage`&nbsp;4166, `startWifiPortal`&nbsp;4210

*10a2. AKTUALIZACJA PROGRAMU PRZEZ WIFI  (OTA)   -  D59* — `otaOpisDecyzji`&nbsp;4482, `otaZanotujProbe`&nbsp;4508, `otaWyzerujLicznik`&nbsp;4516, `otaZlecenieWBazie`&nbsp;4546, `otaPobierzOpis`&nbsp;4561, `otaWgraj`&nbsp;4605, `otaSprawdzPoStarcie`&nbsp;4763, `otaPotwierdzDzialanie`&nbsp;4796

*10b. CZARNA SKRZYNKA* — `kolejkaZwolnijMiejsce`&nbsp;4872, `note`&nbsp;4885, `wartoZapisac`&nbsp;4892, `logbookAdd`&nbsp;4904, `logbookPrint`&nbsp;4943, `logbookJson`&nbsp;4967

*10c. GESTY SERWISOWE I AUTOTEST* — `netSkadOpis`&nbsp;5010, `lidMeldunek`&nbsp;5018, `dozorKrok`&nbsp;5045, `pikNumer`&nbsp;5211, `pikKoniecTestu`&nbsp;5223, `pikBrakSieci`&nbsp;5234, `wynikEtapu`&nbsp;5246, `etapTestu`&nbsp;5265, `autoTest`&nbsp;5270

*10b. POWIADOMIENIA NA TELEFON  (bot Telegram, D67)* — `tgWyslijTekst`&nbsp;5417, `tgZglosNieodebrane`&nbsp;5463, `tgSprawdzBaterie`&nbsp;5483, `tgSprawdzZapas`&nbsp;5502, `dniOdEry`&nbsp;5525, `dniDoDaty`&nbsp;5536, `inrPrzypomnienieTeraz`&nbsp;5570, `tgOznaczInrMiniete`&nbsp;5590, `sekundyDoInrPrzypomnienia`&nbsp;5599, `tgSprawdzInr`&nbsp;5621, `tgTekstZapas`&nbsp;5635, `tgTekstInr`&nbsp;5644, `tgTekstNieodebrane`&nbsp;5664, `tgTekstBateria`&nbsp;5673, `tgWyslijZalegle`&nbsp;5692

*11.  DEEP SLEEP* — `otaZglos`&nbsp;5823, `skanujSieci`&nbsp;5851, `otaSprobuj`&nbsp;5900, `kolejnePrzesuniecie`&nbsp;6099, `goToSleep`&nbsp;6104, `planNextSleep`&nbsp;6332

*12.  SETUP  =  cala logika (loop() nigdy nie jest osiagany)* — `petlaLadowania`&nbsp;6448, `setup`&nbsp;6546, `loop`&nbsp;7211


---

## `firmware/PillBoxTest/PillBoxTest.ino` — 744 linii

| od | do | blok |
|---|---|---|
| 1 | 685 | PillBoxTest.ino  -  program DIAGNOSTYCZNY inteligentnego pudelka |
| 686 | 744 | SETUP |

**Funkcje** (28):

*PillBoxTest.ino  -  program DIAGNOSTYCZNY inteligentnego pudelka* — `naglowek`&nbsp;79, `wynik`&nbsp;83, `wynikF`&nbsp;88, `uwagaF`&nbsp;93, `info`&nbsp;99, `adcMediana`&nbsp;106, `napiecieOgniwa`&nbsp;115, `testBaterii`&nbsp;126, `ton`&nbsp;172, `ciszaBuzzera`&nbsp;180, `testBuzzera`&nbsp;191, `pudelkoOtwarte`&nbsp;216, `przyciskWcisniety`&nbsp;217, `testKontaktronu`&nbsp;219, `testPrzycisku`&nbsp;259, `testPamieci`&nbsp;284, `testWifi`&nbsp;314, `testCzasu`&nbsp;363, `wytnijPole`&nbsp;415, `hasloUrzadzenia`&nbsp;454, `firebaseLogowanie`&nbsp;468, `rtdb`&nbsp;535, `testFirebase`&nbsp;549, `testSnuStart`&nbsp;598, `testSnuKoniec`&nbsp;635, `podsumowanie`&nbsp;670

*SETUP* — `setup`&nbsp;689, `loop`&nbsp;743


---

## `firmware/PillBox/config.h` — 697 linii

| linia | grupa |
|---|---|
| 19 | /* --------------------------------------------------------------------- |
| 25 | /* --------------------------------------------------------------------- |
| 52 | /* --------------------------------------------------------------------- |
| 68 | /* --------------------------------------------------------------------- |
| 109 | /* --- ODBICIA STYKU KONTAKTRONU --------------------------------------- |
| 136 | /* --------------------------------------------------------------------- |
| 147 | /* --------------------------------------------------------------------- |
| 154 | /* --------------------------------------------------------------------- |
| 188 | /* --------------------------------------------------------------------- |
| 204 | /* --------------------------------------------------------------------- |
| 223 | /* --------------------------------------------------------------------- |
| 228 | /* --------------------------------------------------------------------- |
| 238 | /* --------------------------------------------------------------------- |
| 291 | /* --------------------------------------------------------------------- |
| 299 | /* --------------------------------------------------------------------- |
| 317 | /* --------------------------------------------------------------------- |
| 325 | /* --------------------------------------------------------------------- |
| 337 | /* --------------------------------------------------------------------- |
| 387 | /* --------------------------------------------------------------------- |
| 397 | /* --------------------------------------------------------------------- |
| 416 | /* --------------------------------------------------------------------- |
| 464 | /* --------------------------------------------------------------------- |
| 530 | /* --------------------------------------------------------------------- |
| 546 | /* --------------------------------------------------------------------- |
| 617 | /* --------------------------------------------------------------------- |
| 659 | /* --------------------------------------------------------------------- |
| 673 | /* --------------------------------------------------------------------- |
| 679 | /* --------------------------------------------------------------------- |
