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

## `index.html` — 9119 linii, ~130 tys. tokenow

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
| 1601 | 1710 | tab-diag |
| 1711 | 2037 | tab-help |
| 2038 | 2059 | tab-ev |
| 2060 | 2150 | tab-hist |
| 2151 | 2159 | JS — poczatek |
| 2160 | 2393 | KONFIGURACJA — wklej z Firebase Console → Ustawienia projektu |
| 2394 | 2468 | INFORMACJA ZWROTNA |
| 2469 | 2563 | STREFY CZASOWE |
| 2564 | 2591 | TABLETKA — rysowana, z nacięciem krzyżowym jak Warfin. |
| 2592 | 2658 | TABLETKA JAKO BRYŁA |
| 2659 | 2673 | LOGOWANIE |
| 2674 | 2813 | TEST POŁĄCZENIA — przechodzi całą drogę danych krok po kroku |
| 2814 | 3194 | START |
| 3195 | 3255 | OSŁONA RYSOWANIA |
| 3256 | 3314 | REKONCYLIACJA |
| 3315 | 3519 | ŻADEN ZAPIS DO BAZY NIE CZEKA W NIESKOŃCZONOŚĆ |
| 3520 | 3578 | KALENDARZ |
| 3579 | 3849 | HISTORIA ROZPISANIA DAWKI |
| 3850 | 4057 | ILE MINĘŁO OD POPRZEDNIEJ DAWKI |
| 4058 | 4209 | ARKUSZ DNIA |
| 4210 | 4309 | WZIĄŁEM TERAZ |
| 4310 | 4424 | INR |
| 4425 | 4564 | ODSTĘP MIĘDZY POMIARAMI INR |
| 4565 | 4577 | STATUS PUDEŁKA |
| 4578 | 4727 | DIAGNOSTYKA — surowe zdarzenia z pudełka obok tego, co aplikacja |
| 4728 | 4889 | KOLEJKA ZAPISÓW — to samo, co pudełko ma w pamięci nieulotnej. |
| 4890 | 5172 | OSTRZEŻENIA — celowo NIE schowane w Diagnostyce |
| 5173 | 5213 | KOLEJKA, KTÓRA NIE SCHODZI |
| 5214 | 5310 | EKRAN, KTÓRY SIĘ NIE NARYSOWAŁ |
| 5311 | 5996 | EKRAN ZDARZEN |
| 5997 | 6115 | ZAPAS TABLETEK |
| 6116 | 6470 | USTAWIENIA |
| 6471 | 6778 | POWIADOMIENIA NA TELEFON — BOT TELEGRAM (D67) |
| 6779 | 7254 | AKTUALIZACJA PROGRAMU PUDEŁKA (D59) |
| 7255 | 7626 | SIECI WIDZIANE PRZEZ PUDEŁKO |
| 7627 | 7837 | ANALIZA |
| 7838 | 8223 | WYKRESY ANALIZY |
| 8224 | 8380 | RAPORT |
| 8381 | 8442 | KONTEKST DNIA (TAGI) |
| 8443 | 8493 | KOPIA ZAPASOWA |
| 8494 | 8707 | KOPIA NA TELEGRAM |
| 8708 | 8773 | WIEK KOPII |
| 8774 | 8914 | ODTWARZANIE Z KOPII |
| 8915 | 8989 | KOPIE Z BAZY |
| 8990 | 9077 | NAWIGACJA |
| 9078 | 9119 | AUTOMATYCZNA AKTUALIZACJA |

**Funkcje** (231) — nazwa i linia deklaracji:

*KONFIGURACJA — wklej z Firebase Console → Ustawienia projektu* — `opisPlikFirmware`&nbsp;2201, `wersjaZTelegramem`&nbsp;2210, `wersjaZOtwarciem`&nbsp;2222, `pudelkoZnane`&nbsp;2228, `wybranePudelko`&nbsp;2230, `korzenDanych`&nbsp;2254, `odmowaRegul`&nbsp;2273, `sprawdzDostepPudelek`&nbsp;2278, `wybierzPudelko`&nbsp;2301, `profilTydzien`&nbsp;2363, `ustawProfil`&nbsp;2368

*INFORMACJA ZWROTNA* — `toast`&nbsp;2415, `busy`&nbsp;2431, `todayKey`&nbsp;2458, `dzisiajKey`&nbsp;2462, `inNightWindow`&nbsp;2465

*STREFY CZASOWE* — `tzOffsetFor`&nbsp;2520, `tzName`&nbsp;2536, `tzLabel`&nbsp;2537, `tzOffsetTxt`&nbsp;2538, `devDate`&nbsp;2544, `devKey`&nbsp;2549, `devHM`&nbsp;2554, `slotMin`&nbsp;2555, `pillColors`&nbsp;2557

*TABLETKA — rysowana, z nacięciem krzyżowym jak Warfin.* — `tabletSVG`&nbsp;2568

*TABLETKA JAKO BRYŁA* — `tablet3D`&nbsp;2605, `cieniuj`&nbsp;2632, `doseGraphic`&nbsp;2649

*LOGOWANIE* — `doLogin`&nbsp;2663

*TEST POŁĄCZENIA — przechodzi całą drogę danych krok po kroku* — `testPolaczenia`&nbsp;2683, `wyczyscCache`&nbsp;2778, `fbSignOut`&nbsp;2797

*START* — `boot`&nbsp;2815

*OSŁONA RYSOWANIA* — `rysuj`&nbsp;3222, `rysujWszystkie`&nbsp;3235, `renderAll`&nbsp;3239

*REKONCYLIACJA* — `brakujePokrycia`&nbsp;3262, `reconcileDecyzja`&nbsp;3301

*ŻADEN ZAPIS DO BAZY NIE CZEKA W NIESKOŃCZONOŚĆ* — `zTerminem`&nbsp;3336, `zapiszReconcile`&nbsp;3348, `doReconcile`&nbsp;3387, `doReconcileWewn`&nbsp;3397, `reconcile`&nbsp;3518

*KALENDARZ* — `tydzienDawek`&nbsp;3558

*HISTORIA ROZPISANIA DAWKI* — `planNaDzien`&nbsp;3604, `dawkaNaDzien`&nbsp;3615, `dzienBezLeku`&nbsp;3636, `wyjatekNaDzien`&nbsp;3641, `opisDawkowania`&nbsp;3647, `dayDose`&nbsp;3661, `dzienZamkniety`&nbsp;3695, `trackingSince`&nbsp;3701, `beforeTracking`&nbsp;3702, `dayStatus`&nbsp;3704, `renderCalendar`&nbsp;3745, `seriaDni`&nbsp;3810, `doNastepnej`&nbsp;3828, `opisCzasu`&nbsp;3843

*ILE MINĘŁO OD POPRZEDNIEJ DAWKI* — `ostatniaDawka`&nbsp;3858, `trwanieTxt`&nbsp;3873, `kiedyDawkaTxt`&nbsp;3884, `odswiezOdDawki`&nbsp;3892, `startTikOdDawki`&nbsp;3906, `renderToday`&nbsp;3916

*ARKUSZ DNIA* — `closeSheet`&nbsp;4069, `renderSheet`&nbsp;4071, `resetDose`&nbsp;4149, `resetPlan`&nbsp;4156, `commitPlan`&nbsp;4161, `clearPlan`&nbsp;4177, `commitDose`&nbsp;4189

*WZIĄŁEM TERAZ* — `wezTeraz`&nbsp;4230, `askConfirm`&nbsp;4299

*INR* — `inrState`&nbsp;4311, `odswiezTerminInr`&nbsp;4324, `addInr`&nbsp;4333, `inrKeysOk`&nbsp;4419

*ODSTĘP MIĘDZY POMIARAMI INR* — `inrOdstep`&nbsp;4434, `inrTerminKey`&nbsp;4442, `inrDoTerminu`&nbsp;4454, `dniTxt`&nbsp;4463, `renderInr`&nbsp;4465, `inrChart`&nbsp;4537

*STATUS PUDEŁKA* — `relTime`&nbsp;4566, `devDayMon`&nbsp;4575

*DIAGNOSTYKA — surowe zdarzenia z pudełka obok tego, co aplikacja* — `renderTesty`&nbsp;4610, `renderBoxLog`&nbsp;4656, `logPrzelacz`&nbsp;4692, `renderNvsFailLog`&nbsp;4700

*KOLEJKA ZAPISÓW — to samo, co pudełko ma w pamięci nieulotnej.* — `magazyn`&nbsp;4745, `oczekWczytaj`&nbsp;4753, `oczekZapisz`&nbsp;4758, `oczekIle`&nbsp;4761, `zapiszPewnie`&nbsp;4771, `zapiszCfg`&nbsp;4809, `bazaOdmowila`&nbsp;4827, `oczekWyslij`&nbsp;4851, `oczekOdmowy`&nbsp;4888

*OSTRZEŻENIA — celowo NIE schowane w Diagnostyce* — `ostrzKolejka`&nbsp;4904, `ostrzReguly`&nbsp;4926, `lm`&nbsp;4965, `ostrzMilczy`&nbsp;4971, `nvsMalo`&nbsp;5051, `opisNvsFailKey`&nbsp;5063, `stratyDotyczaLeku`&nbsp;5116, `ostrzStraty`&nbsp;5128, `stratyCicho`&nbsp;5162

*KOLEJKA, KTÓRA NIE SCHODZI* — `ostrzZatkana`&nbsp;5194

*EKRAN, KTÓRY SIĘ NIE NARYSOWAŁ* — `ostrzRysowanie`&nbsp;5224, `renderOstrzezenia`&nbsp;5239, `bezPokrycia`&nbsp;5249, `wierszZdarzenia`&nbsp;5255, `renderDiag`&nbsp;5272

*EKRAN ZDARZEN* — `evFiltr`&nbsp;5327, `evPasuje`&nbsp;5332, `renderEvents`&nbsp;5344, `opisPomiaruBaterii`&nbsp;5404, `nazwaOtwarcia`&nbsp;5416, `opisOtwartej`&nbsp;5434, `renderOpenWarn`&nbsp;5441, `minutyDoPelna`&nbsp;5502, `opisLadowania`&nbsp;5514, `opisLadowaniaCzujnik`&nbsp;5539, `dni`&nbsp;5555, `opisLadowan`&nbsp;5558, `tempoZHistorii`&nbsp;5611, `prognozaDni`&nbsp;5620, `opisPrognozy`&nbsp;5632, `czasKrotko`&nbsp;5654, `opisCzuwania`&nbsp;5662, `renderStatus`&nbsp;5680

*ZAPAS TABLETEK* — `yesterdayKey`&nbsp;6000, `dayAfter`&nbsp;6003, `pillsBaseInfo`&nbsp;6014, `settlePills`&nbsp;6024, `dniZapasu`&nbsp;6064, `renderPills`&nbsp;6077, `savePills`&nbsp;6098, `setPills`&nbsp;6109

*USTAWIENIA* — `opisLeku`&nbsp;6127, `renderKafelki`&nbsp;6133, `renderPudelka`&nbsp;6168, `renderSettings`&nbsp;6210, `tydzienZPol`&nbsp;6269, `renderWeekEditor`&nbsp;6281, `odswiezPodpowiedzTygodnia`&nbsp;6298, `tydzienZmieniony`&nbsp;6312, `rownajTydzien`&nbsp;6313, `renderPlanList`&nbsp;6361, `renderExceptions`&nbsp;6388, `wyslijSiec`&nbsp;6446

*POWIADOMIENIA NA TELEFON — BOT TELEGRAM (D67)* — `tgTokenPoprawny`&nbsp;6488, `tgZapytaj`&nbsp;6498, `tgKodParowania`&nbsp;6538, `tgZnajdzCzat`&nbsp;6554, `tgPolacz`&nbsp;6622, `tgProbna`&nbsp;6655, `tgOdlacz`&nbsp;6662, `renderTgStan`&nbsp;6684

*AKTUALIZACJA PROGRAMU PUDEŁKA (D59)* — `sprawdzAktualizacje`&nbsp;6799, `pobierzOpisFirmware`&nbsp;6805, `wyslijAktualizacje`&nbsp;6828, `anulujAktualizacje`&nbsp;6873, `renderOta`&nbsp;6879, `renderNetStan`&nbsp;7181

*SIECI WIDZIANE PRZEZ PUDEŁKO* — `opisSygnalu`&nbsp;7266, `renderSkan`&nbsp;7272, `szukajSieci`&nbsp;7324, `wybierzSiec`&nbsp;7332, `wyslijPolecenieSieci`&nbsp;7350, `siecZIndeksu`&nbsp;7360, `tzChanged`&nbsp;7394, `cfgTime`&nbsp;7399, `addSlot`&nbsp;7407, `zapiszPlanDnia`&nbsp;7420, `saveConfig`&nbsp;7438, `inrKrokiZakresu`&nbsp;7509, `opcjeInr`&nbsp;7516, `inrZakresZmieniony`&nbsp;7527, `wypelnijListyZakresu`&nbsp;7540, `saveInrRange`&nbsp;7551, `wypelnijListeOdstepu`&nbsp;7585, `saveInrEvery`&nbsp;7598, `odswiezPodpowiedzInr`&nbsp;7608

*ANALIZA* — `openTimeOf`&nbsp;7633, `openMinutes`&nbsp;7639, `sredniaPora`&nbsp;7663, `kwantyl`&nbsp;7671, `dniMiedzy`&nbsp;7679, `odstepyZPunktow`&nbsp;7693, `analyze`&nbsp;7702, `inrContext`&nbsp;7804

*WYKRESY ANALIZY* — `komorkaRytmu`&nbsp;7863, `rytmSVG`&nbsp;7875, `poryWCzasieSVG`&nbsp;7937, `iskraSVG`&nbsp;8005, `dowSVG`&nbsp;8033, `dniRytmu`&nbsp;8069, `skutecznoscTygodniami`&nbsp;8090, `renderAnalysis`&nbsp;8118

*RAPORT* — `collectRows`&nbsp;8225, `makeReport`&nbsp;8262

*KONTEKST DNIA (TAGI)* — `tagiDnia`&nbsp;8413, `tagiPrzed`&nbsp;8421, `tagPrzelacz`&nbsp;8430

*KOPIA ZAPASOWA* — `zbierzKopie`&nbsp;8473, `opisKopii`&nbsp;8483

*KOPIA NA TELEGRAM* — `tgKopiaUst`&nbsp;8528, `tgCzatKopii`&nbsp;8535, `odswiezKopie`&nbsp;8542, `tgKopiaCzatZapisz`&nbsp;8550, `tgKopiaCzatZnajdz`&nbsp;8570, `tgKopiaWlacz`&nbsp;8600, `tgKopiaWylacz`&nbsp;8619, `kopiaNaTelegram`&nbsp;8628, `kopiaAutomat`&nbsp;8679

*WIEK KOPII* — `dniOdDaty`&nbsp;8726, `wiekKopiiTxt`&nbsp;8732, `renderKopiaStan`&nbsp;8740, `zapiszKopie`&nbsp;8755

*ODTWARZANIE Z KOPII* — `policzOdtworzenie`&nbsp;8789, `ustawieniaDoOdtworzenia`&nbsp;8837, `wczytajKopie`&nbsp;8852, `kopiaCzytelna`&nbsp;8857, `odtworzKopie`&nbsp;8867, `kopiaWybrana`&nbsp;8900

*KOPIE Z BAZY* — `kopieZBazy`&nbsp;8924, `odtworzZBazy`&nbsp;8956, `exportCsv`&nbsp;8968

*NAWIGACJA* — `wrocZEkranu`&nbsp;9076


---

## `firmware/PillBox/PillBox.ino` — 7062 linii

| od | do | blok |
|---|---|---|
| 1 | 64 | PillBox.ino  -  Inteligentne pudelko na leki / IoT Pill Reminder |
| 65 | 341 | PAMIEC RTC  (przezywa deep sleep, ginie po odlaczeniu zasilania) |
| 342 | 621 | STAN GLOBALNY |
| 622 | 884 | 1.  POMIAR BATERII |
| 885 | 1047 | 2.  BUZZER  (pasywny piezo -> PWM przez LEDC) |
| 1048 | 1235 | 3.  GPIO / WYBUDZANIE |
| 1236 | 1350 | 4.  HARMONOGRAM |
| 1351 | 1476 | 4a.  DNI BEZ LEKU |
| 1477 | 1498 | 4b.  PUDELKO ZOSTAWIONE OTWARTE |
| 1499 | 1631 | 4c.  DZIENNIK WIECZKA - USUNIETY (D109) |
| 1632 | 1944 | 5.  KOLEJKA OFFLINE  (Preferences / NVS - pierscien) |
| 1945 | 2461 | 6.  WiFi |
| 2462 | 3551 | 7.  FIREBASE  (REST: Auth email/haslo + Realtime Database) |
| 3552 | 3936 | 8.  ZDARZENIA |
| 3937 | 3992 | 9.  ALARM |
| 3993 | 4211 | 10.  PORTAL KONFIGURACJI WiFi  (zamiast Bluetooth) |
| 4212 | 4703 | 10a2. AKTUALIZACJA PROGRAMU PRZEZ WIFI  (OTA)   -  D59 |
| 4704 | 4838 | 10b. CZARNA SKRZYNKA |
| 4839 | 5235 | 10c. GESTY SERWISOWE I AUTOTEST |
| 5236 | 5658 | 10b. POWIADOMIENIA NA TELEFON  (bot Telegram, D67) |
| 5659 | 6289 | 11.  DEEP SLEEP |
| 6290 | 7062 | 12.  SETUP  =  cala logika (loop() nigdy nie jest osiagany) |

**Funkcje** (189):

*STAN GLOBALNY* — `zanotujNvsFail`&nbsp;420, `nvsPutStr`&nbsp;439, `nvsPutU16`&nbsp;462, `nvsPutU32`&nbsp;485, `nvsPutI16`&nbsp;511, `nvsPutU8`&nbsp;518, `nvsWolneWpisy`&nbsp;533, `radioDolicz`&nbsp;584, `syncTimeNTP`&nbsp;592, `logbookJson`&nbsp;593, `setTakenDay`&nbsp;598, `kolejkaZwolnijMiejsce`&nbsp;599, `note`&nbsp;601, `awakeTooLong`&nbsp;615, `extendAwake`&nbsp;617

*1.  POMIAR BATERII* — `readBatteryRaw`&nbsp;630, `battPercentFromCurve`&nbsp;686, `resetBatteryFilter`&nbsp;718, `zapiszKoniecLadowania`&nbsp;741, `trackCharging`&nbsp;756, `battSmooth`&nbsp;810, `readBattery`&nbsp;862

*2.  BUZZER  (pasywny piezo -> PWM przez LEDC)* — `buzzerInit`&nbsp;888, `buzzerTone`&nbsp;897, `buzzerTonCicho`&nbsp;908, `buzzerOff`&nbsp;917, `beepAck`&nbsp;929, `beepErr`&nbsp;953, `beepQueued`&nbsp;963, `beepAlreadyTaken`&nbsp;973, `beepNowaWersja`&nbsp;998, `beepLowStock`&nbsp;1008, `beepLowBattery`&nbsp;1017, `beepBoxOpen`&nbsp;1033, `beepCharging`&nbsp;1041

*3.  GPIO / WYBUDZANIE* — `configureInputs`&nbsp;1051, `powodResetuOpis`&nbsp;1073, `zanotujReset`&nbsp;1091, `reedPoziomStabilny`&nbsp;1136, `boxIsOpen`&nbsp;1160, `boxIsOpenPewnie`&nbsp;1179, `buttonPressed`&nbsp;1183, `wakeName`&nbsp;1185

*4.  HARMONOGRAM* — `godzinaPoprawna`&nbsp;1249, `parseSchedule`&nbsp;1258, `loadSchedule`&nbsp;1271, `saveSchedule`&nbsp;1294, `localMinutesOfDay`&nbsp;1305, `slotMinutes`&nbsp;1312, `localDayNumber`&nbsp;1321, `matchSlot`&nbsp;1329, `secondsToDayBoundary`&nbsp;1344

*4a.  DNI BEZ LEKU* — `localWeekday`&nbsp;1371, `dateKeyToNum`&nbsp;1379, `dawkaNaDobe`&nbsp;1392, `dzisBezLeku`&nbsp;1402, `parseDoseWeek`&nbsp;1411, `parseDoseEx`&nbsp;1429, `saveDosing`&nbsp;1451, `loadDosing`&nbsp;1464

*4b.  PUDELKO ZOSTAWIONE OTWARTE* — `openWarnSecondsLeft`&nbsp;1488

*4c.  DZIENNIK WIECZKA - USUNIETY (D109)* — `jsonEscape`&nbsp;1522, `nvsFailLogDoWyslania`&nbsp;1538, `nvsFailLogJson`&nbsp;1548, `nvsFailLogOznaczWyslany`&nbsp;1566, `trackBoxOpen`&nbsp;1570, `secondsToNextSlot`&nbsp;1617

*5.  KOLEJKA OFFLINE  (Preferences / NVS - pierscien)* — `rekordTs`&nbsp;1648, `rekordBezDaty`&nbsp;1655, `tsDoBazy`&nbsp;1664, `queuePush`&nbsp;1668, `queueCount`&nbsp;1706, `queuePeek`&nbsp;1713, `queuePop`&nbsp;1744, `queueSprzatnij`&nbsp;1769, `queueDrop`&nbsp;1793, `przesunZnaczniki`&nbsp;1817, `queueShiftTimestamps`&nbsp;1832, `queueNadajCzas`&nbsp;1880, `queueEpokaSkasuj`&nbsp;1923

*6.  WiFi* — `netKlucz`&nbsp;1962, `wifiSieciCount`&nbsp;1966, `wifiSiecSsid`&nbsp;1973, `wifiSiecPass`&nbsp;1982, `wifiListeZapisz`&nbsp;2009, `wifiListeCzytaj`&nbsp;2033, `wifiSiecDodaj`&nbsp;2046, `wifiSiecUsun`&nbsp;2077, `wifiSiecPriorytet`&nbsp;2110, `zapamietajAp`&nbsp;2140, `apPodpowiedzPasuje`&nbsp;2151, `wifiBeginZPodpowiedzia`&nbsp;2159, `wifiCzekajNaLacze`&nbsp;2192, `wifiSprobuj`&nbsp;2205, `netSkadZnany`&nbsp;2242, `netSkadZapamietaj`&nbsp;2257, `wifiConnect`&nbsp;2269, `wifiOff`&nbsp;2392, `wifiUspij`&nbsp;2406, `syncTimeNTP`&nbsp;2412

*7.  FIREBASE  (REST: Auth email/haslo + Realtime Database)* — `tokenZPamieci`&nbsp;2479, `zapomnijToken`&nbsp;2488, `hasloJestPrawdziwe`&nbsp;2533, `hasloZPamieci`&nbsp;2538, `hasloWPamieci`&nbsp;2547, `hasloUtrwal`&nbsp;2551, `hasloDoLogowania`&nbsp;2564, `tgTokenZPamieci`&nbsp;2584, `tgChatZPamieci`&nbsp;2591, `tgSkonfigurowany`&nbsp;2600, `tgUtrwal`&nbsp;2607, `tgZapomnij`&nbsp;2619, `firebaseSignIn`&nbsp;2653, `rtdbUrl`&nbsp;2748, `rtdbSend`&nbsp;2770, `rekordKompletny`&nbsp;2797, `pushEventRecord`&nbsp;2806, `pushLidState`&nbsp;2863, `otaSumaZPamieci`&nbsp;2914, `otaSumaWgranej`&nbsp;2936, `pushStatus`&nbsp;2959, `fetchConfig`&nbsp;3185, `trwaleOdrzucony`&nbsp;3509, `flushQueue`&nbsp;3513

*8.  ZDARZENIA* — `makeRecordAt`&nbsp;3555, `makeRecord`&nbsp;3577, `loadDayMarkers`&nbsp;3587, `clearDayMarkers`&nbsp;3606, `setTakenDay`&nbsp;3620, `setRolloverDay`&nbsp;3628, `zapiszDawke`&nbsp;3658, `oznaczAlarmObsluzony`&nbsp;3701, `alarmJuzObsluzony`&nbsp;3734, `ostatniSlotDoby`&nbsp;3760, `juzDzisBrane`&nbsp;3770, `checkDayRollover`&nbsp;3777, `reportEvent`&nbsp;3859

*9.  ALARM* — `alarmPotwierdzony`&nbsp;3960, `runAlarmWindow`&nbsp;3965

*10.  PORTAL KONFIGURACJI WiFi  (zamiast Bluetooth)* — `htmlEscape`&nbsp;4006, `portalPage`&nbsp;4020, `startWifiPortal`&nbsp;4064

*10a2. AKTUALIZACJA PROGRAMU PRZEZ WIFI  (OTA)   -  D59* — `otaOpisDecyzji`&nbsp;4336, `otaZanotujProbe`&nbsp;4362, `otaWyzerujLicznik`&nbsp;4370, `otaZlecenieWBazie`&nbsp;4400, `otaPobierzOpis`&nbsp;4415, `otaWgraj`&nbsp;4459, `otaSprawdzPoStarcie`&nbsp;4617, `otaPotwierdzDzialanie`&nbsp;4650

*10b. CZARNA SKRZYNKA* — `kolejkaZwolnijMiejsce`&nbsp;4726, `note`&nbsp;4739, `wartoZapisac`&nbsp;4746, `logbookAdd`&nbsp;4758, `logbookPrint`&nbsp;4797, `logbookJson`&nbsp;4821

*10c. GESTY SERWISOWE I AUTOTEST* — `netSkadOpis`&nbsp;4864, `lidMeldunek`&nbsp;4872, `dozorKrok`&nbsp;4899, `pikNumer`&nbsp;5065, `pikKoniecTestu`&nbsp;5077, `pikBrakSieci`&nbsp;5088, `wynikEtapu`&nbsp;5100, `etapTestu`&nbsp;5119, `autoTest`&nbsp;5124

*10b. POWIADOMIENIA NA TELEFON  (bot Telegram, D67)* — `tgWyslijTekst`&nbsp;5271, `tgZglosNieodebrane`&nbsp;5317, `tgSprawdzBaterie`&nbsp;5337, `tgSprawdzZapas`&nbsp;5356, `dniOdEry`&nbsp;5379, `dniDoDaty`&nbsp;5390, `inrPrzypomnienieTeraz`&nbsp;5424, `tgOznaczInrMiniete`&nbsp;5444, `sekundyDoInrPrzypomnienia`&nbsp;5453, `tgSprawdzInr`&nbsp;5475, `tgTekstZapas`&nbsp;5489, `tgTekstInr`&nbsp;5498, `tgTekstNieodebrane`&nbsp;5518, `tgTekstBateria`&nbsp;5527, `tgWyslijZalegle`&nbsp;5546

*11.  DEEP SLEEP* — `otaZglos`&nbsp;5677, `skanujSieci`&nbsp;5705, `otaSprobuj`&nbsp;5754, `kolejnePrzesuniecie`&nbsp;5953, `goToSleep`&nbsp;5958, `planNextSleep`&nbsp;6186

*12.  SETUP  =  cala logika (loop() nigdy nie jest osiagany)* — `petlaLadowania`&nbsp;6302, `setup`&nbsp;6400, `loop`&nbsp;7059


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

## `firmware/PillBox/config.h` — 690 linii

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
| 666 | /* --------------------------------------------------------------------- |
| 672 | /* --------------------------------------------------------------------- |
