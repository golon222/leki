# Dziennik decyzji — indeks

Kod mówi *co* robi. Ten plik mówi **dlaczego akurat tak** — i czego nie cofać.

**Pełne wpisy leżą w `decyzje/`.** Tu jest jedna linijka na decyzję: numer, o co
chodziło, w którym pliku stoi rozwinięcie. Wchodząc w zadanie przeczytaj **ten
indeks w całości** i **tylko ten plik tematyczny**, którego zadanie dotyka —
zamiast 60 tys. tokenów wchodzi 2,5 tys. plus jeden obszar.

| plik | o czym | ile |
|---|---|---|
| `decyzje/pudelko.md` | Pudełko — sen, alarm, NVS, WiFi | 54 |
| `decyzje/ota.md` | Aktualizacja przez WiFi i skan sieci | 10 |
| `decyzje/telegram.md` | Powiadomienia Telegram | 6 |
| `decyzje/aplikacja.md` | Aplikacja — ekrany i wygląd | 48 |
| `decyzje/dane.md` | Dane, kolejka, dawkowanie | 20 |
| `decyzje/testy.md` | Testy, audyt, kompilacja | 16 |
| `decyzje/bugi.md` | Błędy **zamknięte** — historia objawów | 26 |
| `decyzje/cofniete.md` | Cofnięte — **nie próbować drugi raz** | 5 |

**Dopisując decyzję:** pełny wpis na górę właściwego pliku w `decyzje/`, jedna
linijka na górę indeksu poniżej. Cofniętej **nie kasuj** — przenieś do
`decyzje/cofniete.md`. Kontrola statyczna pilnuje, że indeks i pliki się zgadzają.

Szczegóły starszych błędów: `PROJEKT-PillBox-kontekst.md` sekcja 3.
Sprawy świadomie odłożone: tamże sekcja 8.

---

## 1. Tymczasowe — do usunięcia

> Ta sekcja ma być pusta. Jeśli coś stoi tu długo, stało się stałe przez
> zaniedbanie, a nie przez decyzję.

*(pusto — dziennik wieczka usunięty w 1.50.0, patrz **D109**)*

---

## 2. Błędy otwarte

Zamknięte (z objawami i przyczynami) — `decyzje/bugi.md`.

| # | Bug | Objaw | Czemu jeszcze stoi |
|---|---|---|---|
| **N3** | Test ikonki terminu INR renderował ją we „własnym" miesiącu, nie w tym, gdzie wypada „dziś" | Znaleziony przypadkiem: losowa strefa GMT-12 w teście 2b/10 przesunęła „dziś" testu na 11 sierpnia, a termin (dziś + 21 dni) wypadł we wrześniu. Kalendarz domyślnie renderuje miesiąc „teraz", więc dnia terminu nie było w ogóle w sprawdzanej siatce — test padał, choć kod był poprawny.<br>**To nie był traf losowej strefy — to była kwestia czasu.** Sierpień ma 31 dni, `31 − 21 = 10`: dla „dziś" ≥ 11 sierpnia test padłby w **dowolnej** strefie czasowej, bez żadnego udziwnienia. Złapane 10 sierpnia, dzień przed tym, jak zaczęłoby się psuć samo.<br>Naprawa: `__setView(rok, miesiac)` — nowy test-owy setter `viewYear`/`viewMonth` — i test renderuje teraz dwie osobne kratki, każdą we WŁAŚCIWYM dla niej miesiącu, zamiast zakładać, że „dziś" i termin zawsze mieszczą się w jednym. |
| **B20** | **Dziesięć zdarzeń nie zeszło z pudełka mimo internetu w domu** | Zgłoszone przez Kubę po powrocie z wyjazdu, 2026-08-10. Pudełko (firmware **1.22.0**) złapało WiFi, zameldowało się o 03:01 — i jedyne, co się zmieniło, to napis „10 zdarzeń w kolejce" oraz otwarcia z 7.08 i 9.08 w dzienniku wieczka. Dawki z 6–9.08 nie dojechały; kalendarz pokazuje cztery czerwone dni, choć tabletka była brana codziennie.<br>**Że pudełko miało łączność, wiadomo na pewno:** status idzie **po** próbie opróżnienia kolejki (`flushQueue(); pushStatus();`), więc świeży `lastSeen` z niezerowym `queued` to zapis z chwili, w której sieć, logowanie i reguły działały. To nie jest brak zasięgu. | **Przyczyna: 1.22.0 nie ma ani jednej z dwóch napraw, które dokładnie to opisują.** `flushQueue()` w tej wersji wychodzi na pierwszym wpisie bez HTTP 200 i **nigdy go nie zdejmuje** (**B3**), a `queuePush()` podnosi licznik nawet wtedy, gdy treść do NVS nie weszła — zostaje **wpis‑widmo**: `queuePeek()` nie ma czego odczytać, wysyłka staje w miejscu, licznik nigdy nie schodzi do zera (**B5/D14**). Obie dają dokładnie ten obraz: stała liczba w kolejce, zero błędów, zero pikania.<br>**Czego nie wiem:** która z dwóch. 1.22.0 nie miała czym tego zgłosić — `dropped`, `nvsFail` i log odpowiedzi bazy powstały później. Rozstrzygnie pierwszy log z kabla albo — po wgraniu **1.28.0** — same liczniki w aplikacji.<br>**To samo tłumaczy drugą połowę zgłoszenia:** dziennik wieczka ma tylko 3 otwarcia z pięciu dni, bo `lidLogAdd()` zapisuje przez ten sam nieopakowany `putString()`. |
| **B1** | Otwarte wieczko w porze dawki zapisuje „wzięte" bez udziału człowieka | `runAlarmWindow()` pyta „czy jest otwarte", nie „czy ktoś je otworzył". Przy przesuniętym magnesie pudełko **codziennie** zapisuje dawkę, której nie było, i **nie dzwoni**. W telefonie zielone „wzięte". | Trzy warianty naprawy, każdy z realnym kosztem (niżej). Alarm to najwrażliwsze miejsce w projekcie.<br>**Od D15 decyzja jest osobną funkcją `alarmPotwierdzony()` z testami** — każdy wariant to zmiana jednej linii, nie wejście w alarm po omacku.<br>**2026-08-11, po zdjęciu mechanizmu:** Kuba obejrzał fizycznie zatrzask magnetyczny i ocenił, że łapie zdecydowanie pewnie — mała szansa na przesunięcie. To **obserwacja wizualna, nie pomiar** z dziennika wieczka; nadal nie wiemy, co pokaże tydzień realnego noszenia. Decyzja o wariancie (A/B/C) czeka na te dane, nie na wygląd mechanizmu.<br>**2026-08-12 — Kuba zamyka temat jako nie-problem:** *„z zatrzaskiem ani razu nie było problemu, wszystko śmiga dobrze"*. To decyzja właściciela urządzenia i ryzyka, i tak ją traktujemy: **nie wdrażamy żadnego z wariantów A/B/C**. Nie ruszaj tego z własnej inicjatywy.<br>**Czego to zgłoszenie z natury nie może pokryć — do zapamiętania, nie do podważania:** B1 jest niewidoczny z zewnątrz. Fałszywy zapis daje zielony dzień i **ciszę** zamiast dzwonka, czyli wygląda dokładnie jak dzień, w którym wszystko poszło dobrze. „Nic nie zauważyłem" jest więc słabym dowodem **z konstrukcji błędu**, a nie dlatego, że Kuba obserwuje nieuważnie — jedynym świadkiem byłby dziennik wieczka — a ten, właśnie na podstawie tej decyzji Kuby, został usunięty w 1.50.0 (**D109**). Gdyby kiedyś pojawił się zielony dzień, którego Kuba nie pamięta, to jest ten trop i wtedy wraca wariant **C** (próg z danych, nie z sufitu).<br>Rekomendacja techniczna pozostaje bez zmian i leży niżej — gdyby temat wrócił, nie trzeba jej odtwarzać od zera. |
| **B18** | Podejrzenie dryfu zegara — **WYCOFANE, brak dowodu** | Policzyłem „3,2 % = 46 min/dobę" z jednego faktu: alarm zadzwonił o 18:30, a przypomnienie jest o 20:00. Kuba to zakwestionował — słusznie.<br>`MATCH_WINDOW_MIN` = 90 min, więc dla przypomnienia o 20:00 pudełko uznaje „teraz jest pora leku" **od 18:30 do 21:30**. Alarm o 18:30 wypada **dokładnie na krawędzi tego okna** i jest w pełni możliwy przy zegarze co do sekundy poprawnym. Powtórki o 19:30 tłumaczy **B17**, a nie rozjazd. | Zostaje jako podejrzenie **bez potwierdzenia**. Rozstrzygnie je pierwsza synchronizacja po długim offline: `syncTimeNTP()` liczy wtedy `delta = czas_po − czas_przed` i loguje ją przez `przesunZnaczniki()`. **To jest prawdziwy pomiar rozjazdu** — jedna liczba w logu, zamiast wnioskowania z godziny pikania. |

**Warianty naprawy B1** — każdy zamienia jeden błąd na inny:

| | Co robi | Koszt |
|---|---|---|
| **A** | Liczy tylko przejście zamknięte→otwarte | Domyka dziurę całkowicie. Ale gdy naprawdę masz otwarte pudełko o porze dawki i bierzesz lek — dostaniesz „pominięte" |
| **B** | Gdy było otwarte, potwierdzeniem jest **zamknięcie** | Łapie „stoję nad otwartym pudełkiem". Ale ty bywasz tym, który zostawia wieczko otwarte |
| **C** | Nie ufaj kontaktronowi otwartemu od dawna (`rtcOpenSinceTs` już to wie) | Zachowuje obecne zachowanie w normalnych sytuacjach. Pokrycie częściowe, próg wzięty z sufitu |

---

## 3. Indeks decyzji

Od najnowszej. Kolumna „gdzie" mówi, który plik w `decyzje/` trzymać otwarty.

| # | O co chodziło | gdzie |
|---|---|---|
| **D152** | **Pamięć pudełka czytelna na pierwszy rzut oka: pasek z kreskami progów 10 i 25%, kolor i jedno zdanie, co robić** — prośba Kuby: *„zrób tak, żeby dało się łatwo ogarnąć, i zrób oznaczenia, kiedy się przejmować"*. Progi z rachunku (stałe zużycie po naprawie ~40%, pełna kolejka +25 pkt). Przy okazji: ostrzeżenie „pamięć prawie pełna" w Ustawieniach **nie miało jak zadziałać** (`nvsFree < 40`, a `nvsFree` wlicza ~126 wpisów rezerwy) — milczało przez 1205 nieudanych zapisów. Teraz rozstrzyga `nvsProc` (aplikacja `2026-12-08.111`) | `aplikacja` |
| **D151** | **Procent wolnej pamięci pudełka w Diagnostyce** — prośba Kuby. Liczy go pudełko (`nvsProc`) z `available_entries`, nie z `nvsFree`: to drugie wlicza stronę rezerwy NVS, więc pamięć zapchana do końca pokazywałaby ~20% wolnego — dokładnie stan z D149. Tylko pudełko dzienne; starszy program → „od programu 1.59.0", nie zero (firmware `1.59.0`, aplikacja `2026-12-08.110`) | `pudelko` |
| **D150** | **Kolejka pudełka ma 60 miejsc, nie 120** — prośba Kuby: *„tylko 60 się zapisuje, a jak jest już 60, to nowe się zapisują, a najstarsze kasują"*. Nadpisywanie najstarszych już było; mniejszy pierścień to pół pamięci mniej na zapas, który nigdy nie był potrzebny. Zmiana pojemności **przekłada** czekające wpisy przy starcie (`queueUklad()`, znacznik `qcap`, kopia `qm*` na zanik prądu) — bez tego dawka czekająca na wysłanie przepadłaby w chwili aktualizacji (firmware `1.58.0`) | `pudelko` |
| **D149** | **Wysłana dawka jest kasowana z pamięci pudełka, a przy pełnej pamięci dawka wygrywa z tokenem i historią** — `queuePop()` przesuwał tylko wskaźnik, więc po pierwszym obiegu pierścienia w NVS leżało 120 wysłanych dawek (pół partycji). Pamięć stanęła: 1205 nieudanych zapisów od września, historia zamrożona na 28.11, dawka z 7.12 bez sieci nie miała gdzie wejść. Sprzątanie zaległości po każdym twardym resecie, więc aktualizacja naprawia pudełko sama (firmware `1.57.0`) | `pudelko` |
| **D140** | **Komora przestaje znaczyć dzień tygodnia** — przypisanie żyło wyłącznie w kolejności rezystorów, czyli w czymś, czego pudełko nie umie sprawdzić, a mówiło o tym jak o fakcie. Przełożone lutowanie i powiadomienie wskazuje **złą** przegrodkę. Numer komory zostaje (napełnianie, powtórka, piknięcia), odpada tłumaczenie go na dzień — i samego numeru też człowiekowi nie pokazujemy | `pudelko` |
| **D144** | **Brak pola to trzeci stan, nie drugi** — wiersz „Wieczko/Klapka" znikał, gdy pudełko nie przysłało `boxOpen`, a ekran bez wiersza czyta się jak „zamknięte". Starszy program tego pola nie wysyła wcale, więc człowiek szukał usterki zamiast wgrać firmware. Teraz: „nie wiadomo — wymaga programu pudełka 0.8.0", z numerem właściwym dla TEGO pudełka | `aplikacja` |
| **D145** | **Przypomnienia nie działały przy więcej niż jednej godzinie** — pudełko znało 4 godziny, aplikacja dawała ustawić 12 i po cichu się rozjeżdżały; `slotTeraz()` brało pierwszy slot w oknie zamiast najbliższego (więc drugie przypomnienie nie dzwoniło nigdy) i mogło zadzwonić 25 minut za wcześnie. Przy okazji powstały **pierwsze testy jednostkowe pudełka tygodniowego** (krok 1c, 133 kontrole) | `pudelko` |
| **D148** | **Aplikacja pokazuje, która komora jest otwarta teraz** — to nie cofa D140 ani D147: odpadło tłumaczenie numeru na dzień i wypikiwanie go przy każdym otwarciu, a tu jedzie sam numer o stanie TERAZ, czyli coś, na czym da się działać (której klapki szukać). Sprawdzian: czy odbiorca może na tej podstawie coś zrobić | `pudelko` |
| **D147** | **Otwarcie brzmi dwoma dźwiękami, nie liczeniem komór** — numer komory zależy od kolejności rezystorów, więc nie niósł nic użytecznego, a dwie sekundy piknięć zagłuszały jedyną różnicę, która ma znaczenie. Dwa tony w górę = zapisane, trzy w dół = już dziś było. Liczenie zostaje tylko w autoteście | `pudelko` |
| **D146** | **Drugie otwarcie tej samej komory brzmi inaczej** — brzmiało identycznie jak pierwsze, czyli pudełko potwierdzało dźwiękiem dawkę, której nie zapisało. Trzy tony w dół: jedyny dźwięk, który nie idzie w górę | `pudelko` |
| **D143** | **Ładowanie zmierzone, nie zgadnięte** — rejestr CRATE daje tempo w %/h, więc pudełko tygodniowe nie musi wnioskować ze wzrostu napięcia jak dzienne. Procent przy kablu jest wtedy PRAWDZIWY, więc go nie wyszarzamy; czas do pełna liczymy z tempa. Na ładowarce pudełko melduje się co minutę, bo inaczej „pokaże się, że się ładuje" znaczyłoby „za cztery godziny" | `pudelko` |
| **D142** | **Diagnostyka czujnika baterii widoczna w aplikacji, nie w monitorze portu** — „czujnik jeszcze liczy" (odczekaj minutę) kontra „czujnik się nie odzywa" (lutownica) to ta sama liczba na ekranie, a dwie różne roboty. Pola `gauge` i `voltDz` w statusie; reguł bazy nie trzeba publikować (`$other: true`). Przy okazji: „Wieczko" w pudełku, które ma klapki | `pudelko` |
| **D141** | **Czujnik baterii: trzy próby, rejestr VERSION i dzielnik jako punkt porównania** — pierwsze włączenie po przylutowaniu jest najmniej pewną chwilą tej ścieżki. Log rozróżnia „czujnika nie ma" od „jest, ale jeszcze nie liczy", a iloraz dwóch pomiarów z tej samej chwili rozstrzyga zagadkę 2,32 V z dzielnika | `pudelko` |
| **D139** | **Czujnik MAX17048** w pudełku tygodniowym: ma pierwszeństwo przed dzielnikiem, ale jest **opcjonalny** — bez niego ten sam program działa jak dotąd. Podłączenie równoległe (nic nie przecinamy), dwa rejestry przez `Wire` bez biblioteki, a status mówi, SKĄD jest procent. `(Wire.read()<<8)|Wire.read()` ma nieokreśloną kolejność — kontrola statyczna tego zabrania | `pudelko` |
| **D138** | **Próg baterii dla OTA zniesiony w pudełku tygodniowym** — próg oparty na pomiarze, którego nie rozumiemy (D136), nie jest zabezpieczeniem, tylko loterią, a stawką jest jedyna zdalna droga naprawy. Wraca dopiero razem z naprawionym pomiarem i kontrola statyczna tego pilnuje. `otaDecyzja()` nietknięta — różnica siedzi w makrze | `ota` |
| **D137** | **„Nie pokazuje, że otwarte"** — pudełko tygodniowe nie wysyłało `boxOpen`, a chwilę „ostatnio widziane" słało jako `ts`, czyli pole, którego aplikacja nie czyta nigdzie (czyta `lastSeen`, w kilkunastu miejscach). Do tego czekanie na zamknięcie klapki stało ZA `wifiWylacz()` — nie było czym zgłosić zamknięcia. Kontrola statyczna porównuje teraz nazwy pól | `pudelko` |
| **D136** | **Brak pomiaru baterii to nie jest 0%** — pudełko uczciwie nie wysyła pola, a aplikacja robiła z tego czerwone „0%" i fałszywy alarm. Napięcie idzie teraz w statusie ZAWSZE, żeby dało się zrozumieć, czemu pomiar nie wychodzi. Plus: **pora brania** znika z pudełka tygodniowego — komora należy do dnia, nie do godziny | `aplikacja` |
| **D135** | **Nazwa leku znika z pudełka tygodniowego** — cofnięcie mojego własnego założenia z D126 („trzeba wiedzieć, co się bierze"): nazwa jest potrzebna tam, gdzie się jej UŻYWA, czyli w raporcie dla lekarza, którego to pudełko nie ma. Razem z nią „INR a regularność", „Historia rozpisania" i „Wyjątki na konkretne dni". Podpis z lekiem ma teraz jedno źródło | `aplikacja` |
| **D134** | **Domyślna nazwa leku („Warfin") należy do pudełka dziennego**, nie do każdego — zrzut pokazał „Warfin" na koncie dziewczyny. Każde inne pudełko zaczyna bez nazwy i pokazuje „Lek". Plus dwa puste miejsca pod Instrukcją (`visibility:hidden`, więc poza kolejnością dotykania) | `aplikacja` |
| **D133** | **Znika to, czego pudełko tygodniowe NIE UMIE** — sieć WiFi, autotest z bazy, historia wybudzeń. D126 zdjęło to, czego nie potrzebuje; to zdejmuje to, za czym nic nie stoi. Ekran, który nic nie robi, wygląda jak zepsuty i każe szukać usterki. `showTab()` odsyła z czterech ekranów, nie z dwóch | `aplikacja` |
| **D132** | **Telegram w pudełku tygodniowym**: nieodebrane przypomnienie (z **nazwą klapki**) i słaba bateria — bez zapasu i INR. `tgDecyzja()` znak w znak ta sama co w pudełku dziennym, wysyłka pierwsza i tylko ze snu, token ani do logu, ani do statusu. Sześć kontroli, pięć mutacji | `telegram` |
| **D131** | **Portal WiFi z przycisku** w pudełku tygodniowym, i przycisk **budzący z głębokiego snu** — tu się dało, bo oba piny budzą stanem niskim (w dziennym poziomy były przeciwne). Trzy drogi do portalu, sieć zapisywana dopiero po potwierdzonym połączeniu (zasada 9). Niesprawdzone na płytce | `pudelko` |
| **D130** | **Aktualizacja przez WiFi w pudełku tygodniowym.** Kod skopiowany, nie wspólny (ograniczenie 1) — ale `otaDecyzja()` musi być **znak w znak** ta sama i kontrola statyczna to porównuje. Każde pudełko pobiera własny plik i ma własny odcisk źródła w automacie; wgranie cudzego programu to dwie cegły. Enum musiał wyjechać na górę pliku — ścieżka `.ino` (B21) | `ota` |
| **D129** | **Motyw jasny, pudrowy** dla pudełka tygodniowego — tło jasne, karty białe, tekst ciemny, akcent śliwkowy. Cztery kolory ciemnego tła wpisane wprost (nagłówek, pasek, liczby w kalendarzu, poświata tła) pokazał dopiero **zrzut ekranu**; chrom ma teraz własne zmienne, a dwie kontrole **mierzą** jasność powierzchni i kontrast WCAG zamiast zakazywać | `aplikacja` |
| **D128** | Motyw **różowy** dla pudełka tygodniowego, standardowy u Kuby. Różowy wchodzi wyłącznie w **chrom** — zielony/żółty/czerwony zostają przy stanie dawki (zasada 14), a odcień jest orchideą, nie łososiem, żeby akcent nie zlewał się z „nie wzięte". Kontrola statyczna tego pilnuje | `aplikacja` |
| **D127** | Podgląd wyglądu w przeglądarce (`tests/podglad.mjs`) — zasada „sprawdzaj na renderze" była dotąd zakazem bez narzędzia. Pierwszy zrzut od razu pokazał cztery rzeczy, których nie widział żaden test | `testy` |
| **D126** | Pudełko tygodniowe **widzi mniej**: znika INR, raport dla lekarza, zapas tabletek i zmienne dawkowanie. Robi to **jedna reguła CSS**, nie warunek w każdym z kilkunastu renderów — zapomniany warunek przy leku przeciwzakrzepowym pokazuje nie te dane. Nazwa leku i godziny przypomnień zostają | `aplikacja` |
| **B30** | Pudełko tygodniowe budziło się w kółko i piszczało bez przerwy: `analogRead()` zostawia pin w trybie analogowym, a to wyłącza bufor wejścia cyfrowego, którym komparator wybudzania czyta stan pinu — stałe zero znaczy „warunek spełniony" od razu po zaśnięciu. **Naprawione**, `PillBoxWeek.ino` 0.2.0 | `bugi` |
| **D125** | Odtwarzanie z kopii przywraca też **ustawienia pudełka** — `Import JSON` z mojej instrukcji skasował gałąź `devices` i okazało się, że `cfg` leży w kopii, ale nie ma czym go wrócić. Historia leków przeżyła (inne drzewo), pudełko dalej dzwoni (config lokalny), dawki czekały w kolejce (401 to nie 400). Instrukcja dodaje teraz wszystko **polami**, nigdy importem | `dane` |
| **D124** | Dziewczyna dostaje **własne konto** (`owners` w regułach obok `owner`), a dane człowieka **rozdzielają się na pudełka** — bo `users/<uid>/doses` nie miało w ścieżce numeru urządzenia i jedno przełączenie wpisywałoby cudze tabletki do kalendarza Warfinu. Aplikacja sprawdza dostęp **przed** nasłuchami; jawna odmowa reguł odcina pudełko, błąd sieci nigdy | `dane` |
| **D123** | Binarka **nie może** być powtarzalna: rdzeń ESP32 wkompilowuje `__DATE__`/`__TIME__`, więc dwie kompilacje tego samego źródła w różne dni zawsze się różnią (zmierzone: 71 bajtów w trzech miejscach, jedno z nich to wprost `Sep  9 2026` kontra `Sep 22 2026`). Guard „binarka bez zmian" nie miał jak zadziałać — automat publikuje teraz według **odcisku źródła**, nie plików. Korekta D106 | `testy` |
| **D122** | Generator prototypów (`proto_arduino.py`) robił śmieć z funkcji jednolinijkowej zawierającej pętlę — brał **ostatnią** klamrę w linii zamiast pierwszej po nazwie. `PillBox.ino` takiej funkcji nie ma, więc wzorzec nie trafił ani razu; wyszło przy pierwszym nowym szkicu | `testy` |
| **D121** | Pudełko tygodniowe dostaje **własny szkic** (`PillBoxWeek.ino`), nie tryb w `PillBox.ino`: siedem klapek na jednym pinie, zasada „otwarte = wzięte”, odczyt ADC jako pierwsza instrukcja `setup()`, czekanie na zamknięcie klapki przed snem (wybudzanie reaguje na poziom, więc otwarta klapka budziłaby w kółko), doba domykana z jej **końcem** i numer komory w polu `slot`, bo `events` ma `$other: false` | `pudelko` |
| **D120** | Dochodzi **drugie pudełko — tygodniowe, siedem klapek, „otwarte = wzięte”**. Jedna aplikacja obsługuje oba: urządzenie wybiera się **w Ustawieniach** (jedno konto, dwa `deviceUid`), a `config/profil` decyduje, które ekrany powstają. Zmiana pudełka przeładowuje aplikację, żeby dane jednego nie zostały w pamięci pod datami drugiego (aplikacja `2026-09-22.81`) | `aplikacja` |
| **D119** | Przy niskiej baterii pudełko **dopytuje co 15 minut, czy pojawił się kabel** — nic nie budzi go na wetknięcie wtyczki, więc podpięcie ładowarki przy 5% było widoczne w aplikacji dopiero po kilku godzinach (firmware `1.56.0`) | `pudelko` |
| **D118** | Wskazanie baterii **zamarzało na 5% na całe dni**: martwa strefa filtru jest w punktach, a punkt na dole skali to 68 mV — trzy punkty znaczyły tam 204 mV nieczułości. Pudełko po cichu milkło z zamrożonym procentem na ekranie. Mutacja obaliła moją pierwszą diagnozę (firmware `1.56.0`) | `pudelko` |
| **D117** | Progi baterii i czasy czuwania przeliczone na **realne 14 dni** — pięć stałych stało na nieistniejących 90 z D116, przez co „naładuj teraz" znaczyło 1,4 dnia zamiast tygodnia. Do tego pudełko **mierzy wreszcie, ile czuwa** (`awakeS`/`radioS`) — bez tego nie dało się rozstrzygnąć, czy prąd zjada spoczynek, czy czuwanie (firmware `1.55.0`) | `pudelko` |
| **D116** | Prognoza „ile jeszcze do ładowania" liczona z **historii ładowań tego pudełka**, nie ze stałej z arkusza: pomiar dał 14 dni na pełnym ogniwie zamiast obiecywanych 90, a przy 58% ekran mówił 52 dni, gdy zostało osiem (aplikacja `2026-09-08.79`) | `aplikacja` |
| **D115** | Certyfikatów nie wgrywamy — **decyzja Kuby**. Wygasają, a pudełko ma stać zaklejone latami: zabezpieczenie z terminem ważności unieruchomiłoby je w losowym dniu. Przyjęte ryzyko, nie dług | `pudelko` |
| **D114** | Droga do sieci zapamiętana też w pamięci trwałej — RTC nie przeżywa restartu, więc po każdej aktualizacji pierwsze otwarcie znowu kosztowało ~30 s (firmware `1.54.0`) | `pudelko` |
| **D113** | `pushLidState()` i `pushStatus()` czytały kontaktron OSOBNO i pisały to samo pole — drugi odczyt nadpisywał pierwszy, a błąd zapisywał się jako prawda i nikt go już nie prostował. Niedokończone D96 (firmware `1.53.0`) | `pudelko` |
| **D112** | `radio 35,2 s` przy -51 dBm to suma prób NIEUDANYCH: pudełko co otwarcie szło przez podpowiedź i listę, zanim sięgnęło po poświadczenia sterownika, które jedyne działają. Pamiętamy, co zadziałało; do tego `netSkad` i `reedNiepewne` (firmware `1.52.0`, aplikacja `2026-08-31.77`) | `pudelko` |
| **D111** | Koniec drugiego mechanizmu łączenia: przez sześć wersji nie zameldował otwarcia ani razu, a blokujące `wifiConnect()` obok ściągało 1,2 MB aktualizacji. Ślepotę na wieczko zdejmuje dozorca wołany z wnętrza czekania (firmware `1.51.0`) | `pudelko` |
| **D110** | Ponawiamy łączenie po zdarzeniu `STA_DISCONNECTED`, nie po zegarze — 1.49.1 przy jednej zapisanej sieci nie ponawiało **ani razu** i otwarcie nie docierało nigdy (firmware `1.50.0`) | `pudelko` |
| **D109** | Dziennik wieczka usunięty z firmware, aplikacji i bazy — mierzył **B1**, który Kuba zamknął, a kosztował dwa zapisy do flasha na najszybszej ścieżce (firmware `1.50.0`, aplikacja `2026-08-30.76`) | `pudelko` |
| **D108** | Pomiar z pudełka (`radio 82,4 s`, -54 dBm) rozstrzygnął: to moje okna prób kasowały trwające skojarzenie. Przerywamy tylko, gdy jest co innego spróbować (firmware `1.49.1`) | `pudelko` |
| **D107** | Łączenie ze ZNANEGO kanału (BSSID w RTC) zamiast przemiatania pasma 2,4 GHz; okno próby 12→25 s i koniec restartowania trwającego skojarzenia — to ono dawało „minutę” (firmware `1.49.0`) | `pudelko` |
| **D106** | Binarka nie była powtarzalna (`mktemp -d` w ścieżce budowania) — każdy przebieg dawał inne md5, więc aplikacja pisała „jest nowa wersja” o tej samej wersji | `testy` |
| **D105** | Sześć zapisów do NVS omijało licznik strat — `nvsPutI16`/`nvsPutU8` domykają zasadę D46, atrapa `putShort` przestała zwracać `void` (firmware `1.48.4`) | `dane` |
| **D104** | Dwa pola bez walidacji: za długa notatka odrzucała CAŁY wpis o dawce, a data „śledzimy od” z przyszłości wygaszała kalendarz i raport dla lekarza (aplikacja `2026-08-30.75`) | `aplikacja` |
| **D103** | Szkic diagnostyczny: część Firebase (722 kB kodu) nigdy nie była kompilowana, nagłówek kazał wgrywać ze starym podziałem pamięci, a test hasła czytał `config.h` zamiast NVS | `testy` |
| **D102** | Aplikacja mówi, ilu wyjątków dawkowania pudełko nie zapamięta — RTC mieści 8 najbliższych, reszta znikała po cichu i pudełko dzwoniło w dni rozpisane bez leku (aplikacja `2026-08-29.74`) | `aplikacja` |
| **D101** | Pełny przegląd kodu: `almMask` zapisywane na zamkniętym uchwycie NVS (fałszywy `nvsFail` codziennie), `doReconcile()` wiszące przy Firebase offline, `lastSeen` bez zegara jako rok 1970 (firmware `1.48.3`, aplikacja `2026-08-29.73`) | `pudelko` |
| **D100** | Stan wieczka widać także w Diagnostyce — baner „otwarte" siedział w `tab-cal`, a sprawdza się z `tab-diag`/`tab-hist`, gdzie tamta sekcja jest schowana (aplikacja `2026-08-29.72`) | `aplikacja` |
| **D99** | Pętla czekania przestała przerywać własne łączenie — `WiFi.reconnect()` co 5 s kasowało próbę zaczętą w tle przez D98; do tego pomiar `netMs`/`lidMs` (firmware `1.48.2`) | `pudelko` |
| **D98** | Radio wstaje w tle, a pudełko przez ten czas pilnuje wieczka — próg czasowy z D97 dokładał sekundy zamiast usunąć blokadę (firmware `1.48.1`) | `pudelko` |
| **D97** | Pudełko było ślepe na zamknięcie wieczka przez ~47 s — blokujące `wifiConnect()` stało przed pętlą czekania (firmware `1.48.0`) | `pudelko` |
| **D96** | Stan wieczka czytany raz na krok — trzy odczyty w `pushLidState()` rozjeżdżały aplikację z pudełkiem; do tego pomiar powodu restartów (firmware `1.47.4`) | `pudelko` |
| **D95** | Kontaktron czytany z odbiciem — jeden goły `digitalRead()` kłamał przy zakręcaniu i uzbrajał wybudzanie na poziom, który już był na pinie (firmware `1.47.3`) | `pudelko` |
| **D94** | Żadna akcja użytkownika nie może wywalić się bez słowa — przycisk „Drukuj” przy pustej liście zakresu nie robił nic (aplikacja `2026-08-22.68`) | `aplikacja` |
| **D93** | Wpisany wynik INR przesuwa termin przez lokalną kopię, nie przez wyścig z nasłuchem — i dopiero teraz ma to test po stronie aplikacji (aplikacja `2026-08-22.67`) | `aplikacja` |
| **D92** | Powrót do aplikacji był traktowany jak ręczne odświeżenie — handler dostawał obiekt zdarzenia w miejsce flagi `recznie` (aplikacja `2026-08-22.66`) | `aplikacja` |
| **D91** | Godzina przypomnienia musi być godziną — „25:00” robiło z pół doby „porę leku”; przy okazji silnik reguł w testach nauczył się `matches()` (firmware `1.47.2`) | `pudelko` |
| **D90** | Podpowiedź przy każdej kropce wykresu pór mówiła „undefined” — `analyze()` nie zwracało pola, które wykres rysował (aplikacja `2026-08-22.65`) | `aplikacja` |
| **D89** | Kopia zapasowa wymieniała pole, którego nie ma — `inrInterval` zamiast `inrEveryDays`, czyli odstęp pomiarów INR nie był kopiowany (aplikacja `2026-08-22.64`) | `aplikacja` |
| **D88** | Domykanie doby liczone od północy DOBY LEKOWEJ, nie zegara; znaczniki doby w NVS zapisywane sprawdzanym `nvsPutU32()` (firmware `1.47.1`) | `dane` |
| **D87** | Dawka zapisana bez zegara odzyskuje datę, gdy zegar wróci — znacznik względny zamiast twardego zera (firmware `1.47.0`) | `dane` |
| **D86** | Dziennik rozbity na indeks + obszary, duże pliki dostają generowaną `MAPA.md` — wejście w zadanie 5,7 tys. zamiast 60 tys. tokenów | `testy` |
| **D85** | Cicha kopia na Telegram: `disable_notification` PLUS własny czat, który wolno wyciszyć (aplikacja… | `telegram` |
| **D84** | Przypomnienia o INR: cztery razy, i cisza od chwili wpisania wyniku (firmware `1.46.1`, aplikacja… | `telegram` |
| **D83** | Pudełko pisze o kończącym się opakowaniu i o terminie INR (firmware `1.46.0`, aplikacja `2026-08-21.58`) | `telegram` |
| **D82** | Okoliczności przy INR: zamknięta lista tagów na dniu, zestawiana z wynikiem (aplikacja `2026-08-21.57`) | `aplikacja` |
| **D81** | Kopia zapasowa trzema drogami: plik, baza, Telegram — i odtwarzanie, które dokłada zamiast zastępować… | `aplikacja` |
| **D80** | Trzy poprawki znalezione przy przeglądzie: goły `remove()` w usuwaniu INR, brak poprawiania pomiaru,… | `aplikacja` |
| **D79** | Historia rozpisania dawki — zmiana planu obowiązuje OD DNIA zmiany, nie wstecz (aplikacja… | `dane` |
| **D78** | Zakaz dotykania paska nawigacji ZDJĘTY; pasek dostaje rozmyte tło, pigułkę pod aktywną zakładką i… | `aplikacja` |
| **D77** | Analiza przestaje oceniać PORĘ brania — zostaje obraz, znika miara odchylenia (aplikacja… | `aplikacja` |
| **D76** | Wykresy w Analizie: siatka rytmu, pora brania w czasie, emfaza zamiast siedmiu kolorów (aplikacja… | `aplikacja` |
| **D75** | Wyjaśnienia przenoszą się do osobnego ekranu „Instrukcja"; na ekranach zostaje tylko to, czego brak… | `aplikacja` |
| **D74a** | Straty, które nie dotyczą leku, schodzą z Ustawień do Diagnostyki (aplikacja `2026-08-21.50`) | `aplikacja` |
| **D74** | Przebudowa wyglądu aplikacji: system wizualny zamiast zbioru poprawek (aplikacja `2026-08-20.49`) | `aplikacja` |
| **D73** | Przycisk „Wziąłem teraz" na ekranie głównym — jedno tapnięcie zamiast czterech kroków (aplikacja… | `aplikacja` |
| **D72** | Tabletka na ekranie głównym w WEBP — 135 kB zamiast 407 kB, GIF zostaje jako zapas (aplikacja… | `aplikacja` |
| **D71** | Osłona rysowania: jeden wysypany ekran nie zabiera ze sobą reszty ani zapisu (aplikacja `2026-08-20.48`) | `aplikacja` |
| **D70** | Backoff nie działał w życiu, choć miał test — i zjadał baterię: „meldunek bez sieci" co 17 minut przez… | `pudelko` |
| **D69** | „Aktualizacji nie zrobiło" wyskakiwało po UDANEJ aktualizacji — bo wiszące zlecenie stało wyżej niż… | `ota` |
| **D68** | Przytrzymanie przycisku gubiło się w czasie, gdy pudełko gadało z siecią — portal WiFi wstawał „po… | `pudelko` |
| **D67** | Powiadomienia na telefon — bot Telegram wysyłany PRZEZ PUDEŁKO (1.45.0). Hasło padło: *„Dobra czas… | `telegram` |
| **D67c** | Kod parowania bota — bo „Znajdź mnie" brało czat OBCEJ osoby (1.45.1) | `telegram` |
| **D67a** | `strip()` w audycie psuł się na `//` wewnątrz literału — i przez to audyt sprawdzał tekst, którego w… | `testy` |
| **D67b** | Atrapa NVS nie umiała zgubić danych po cichu — czyli nie umiała odtworzyć jedynej awarii, przed którą… | `testy` |
| **D66** | Zestaw testów cichy przy sukcesie, głośny przy błędzie — 9700 → 185 tokenów na przebieg, bez utraty… | `testy` |
| **D65** | Lista sieci WiFi widzianych PRZEZ PUDEŁKO, na żądanie z aplikacji — razem z siłą sygnału (1.44.0) | `ota` |
| **D64** | Dzień lekowy rozstrzyga się z końcem doby, a nie z ostatnim przypomnieniem — „missed" z pudełka nie… | `dane` |
| **D63** | 2026-08-16: aktualizacja z przycisku w aplikacji przeszła całą drogę — pierwszy raz (1.43.1 → 1.43.2).… | `ota` |
| **D62** | WŁAŚCIWA przyczyna: po wzięciu tabletki otwarcie wieczka NIE czytało ustawień, więc pudełko nie miało… | `ota` |
| **D61** | Zlecenie aktualizacji czytamy TUŻ PRZED próbą, a nie na początku wybudzenia (1.43.0) — to była właściwa… | `ota` |
| **D60** | Dlaczego aktualizacja przez WiFi nie przechodziła — i trzy naprawy, z których jedna jest przyczyną, a… | `ota` |
| **D59** | Aktualizacja firmware przez WiFi (OTA), zlecana przyciskiem w aplikacji — zdejmuje D18 (prośba Kuby:… | `ota` |
| **D58** | `kompiluj_firmware.sh` podstawia atrapę `ctags`, gdy nie ma go w systemie | `testy` |
| **D57** | Aplikacja liczy odstęp między dawkami i pokazuje żywy licznik od poprzedniej tabletki, tykający co… | `aplikacja` |
| **D56** | Znacznik „alarm już odzwoniony" jest maską slotów, nie flagą na całą dobę; „missed" leci dopiero po… | `pudelko` |
| **D55** | Analiza w ogóle nie wie o przypomnieniach — żadnej godziny z harmonogramu, ani w liczbach, ani w… | `aplikacja` |
| **D54** | Raport dla lekarza też przestaje mierzyć zgodność z godziną przypomnienia — zwartość liczy się względem… | `aplikacja` |
| **D53** | Kafelek analizy pokazuje średnią godzinę wzięcia leku, a nie odchylenie od 20:00 — i cała statystyka… | `aplikacja` |
| **D36** | Dawka przestaje być jedną liczbą — jest rozpisaniem tygodniowym plus wyjątkami na konkretne dni (prośba… | `dane` |
| **D49** | Dolny pasek nawigacji stracił `backdrop-filter` (rozmycie tła) w całości, tło zrobione nieprzezroczyste… | `aplikacja` |
| **D48** | Dolny pasek nawigacji dostał `backface-visibility:hidden` obok `translateZ(0)` — hipoteza, nie… | `aplikacja` |
| **D47** | Historia nieudanych zapisów NVS trafia teraz do bazy, nie tylko do RAM (prośba Kuby: *„może w bazie… | `pudelko` |
| **D46** | „Pudełko zgłasza utratę danych" po każdym incydencie brzmiało tak samo groźnie — teraz mówi, który… | `pudelko` |
| **D45** | Test na wstrzyknięcie HTML sprawdzał dwa duchy (odpowiedź na pytanie Kuby „czy mamy jakieś niepotrzebne… | `testy` |
| **D44** | Nad `<header>` nie wolno postawić niczego (naprawa dwóch objawów z D43) | `aplikacja` |
| **D43** | Ustawienia to spis treści, a nie ściana formularzy; listy dostają własne ekrany (prośba Kuby) | `aplikacja` |
| **D42** | Sieci da się usunąć i przełączyć z aplikacji (prośba Kuby) | `pudelko` |
| **D41** | Lista sieci nie odcina poświadczeń sterownika; stan „otwarte" mówi, jak jest stary (naprawa regresji z… | `pudelko` |
| **D40** | Ustawienia jako sekcje zwijane, ustawienia INR przeniesione na ekran INR (prośba Kuby) | `aplikacja` |
| **D39** | `nvsPutStr("")` to sukces, nie awaria (naprawa błędu z D36/D38, zgłoszonego przez Kubę) | `pudelko` |
| **D38** | Pudełko pamięta listę sieci, a nową dostaje z aplikacji (prośba Kuby) | `pudelko` |
| **D37** | Pudełko też zna rozpisanie i milczy w dniu bez leku (dokończenie D36) | `pudelko` |
| **D35** | Decyzja „nadpisać czy nie" przeniesiona z lokalnej kopii `doses` do transakcji na żywym stanie serwera… | `dane` |
| **D34** | `boot()` wysyła zaległą kolejkę na starcie, nie tylko przy powrocie łączności (naprawa B28) | `dane` |
| **D33** | Zdarzenie „pominięte" wolno tylko założyć brakujący wpis, nigdy zmienić istniejący (naprawa B27) | `dane` |
| **D32** | `zapiszPewnie()` odróżnia odmowę bazy od braku sieci (przy okazji B27) | `dane` |
| **D31** | Diagnostyka pokazuje to, co się nie zgadza, a nie wszystko po kolei (prośba Kuby) | `aplikacja` |
| **D30** | Atrapa Firebase odwzorowuje przerywanie `forEach`, a kontrola źródła zakazuje formy bez klamer (naprawa… | `testy` |
| **D29** | Nieudany zapis dawki ma własny sygnał dźwiękowy (naprawa B24) | `pudelko` |
| **D28** | Uzupełnianie kalendarza idzie przed rysowaniem, a siatka bezpieczeństwa liczy slot tak samo jak zapis… | `dane` |
| **D27** | Atrapa `Preferences` w testach zachowuje się jak prawdziwe NVS, a audyt zna pojęcie „funkcja… | `testy` |
| **D26** | Kompilacja sprawdza obie ścieżki: `.cpp` i tę, którą naprawdę wgrywa Arduino IDE (naprawa B21) | `testy` |
| **D25** | Aplikacja odróżnia „nie ma zasięgu" od „kolejka stoi mimo połączenia", a pudełko melduje, ile zostało… | `dane` |
| **D24** | Aplikacja mówi wprost, gdy pudełko przestało się odzywać | `aplikacja` |
| **D23** | Odzwoniony alarm zostawia znacznik „ta doba załatwiona" (naprawa B17) | `pudelko` |
| **D22** | Ochrona przed drugą dawką działa bez zegara — na czasie od poprzedniej dawki (naprawa B16) | `pudelko` |
| **D21** | Zakres INR i odstęp pomiarów wybiera się z list, nie wpisuje (prośba Kuby) | `aplikacja` |
| **D20** | Zakres terapeutyczny INR ograniczony do 1–5, z krokiem 0,1 (naprawa B15) | `aplikacja` |
| **D19** | Przegląd na żądanie: dwanaście błędów, w tym jeden groźny (naprawy B9–B14) | `aplikacja` |
| **D18** | OTA odłożone do czasu, aż B1 i B2 będą zrobione zdjęte — D59 (2026-08-12), oba warunki spełnione | `ota` |
| **D17** | Firmware jest teraz kompilowane prawdziwym toolchainem (`tests/kompiluj_firmware.sh`) | `testy` |
| **D16** | Odmowa bazy przesuwa nas do następnego wpisu, zamiast przerywać kolejkę (naprawa B6) | `dane` |
| **D15** | Testy wykonują kod tam, gdzie dotąd czytały jego treść | `testy` |
| **D15b** | Decyzja o potwierdzeniu dawki wydzielona z `runAlarmWindow()` (`alarmPotwierdzony()`) | `pudelko` |
| **D14** | Nieudany zapis do NVS jest liczony i widoczny (naprawa B5) | `pudelko` |
| **D13** | `queueDrop()` — jeden świadomy wyjątek od „nic przed 2xx" (naprawa B3) | `dane` |
| **D12** | Licznik tabletek liczy od bazy, nie różnicowo (naprawa B4) | `dane` |
| **D11** | Diagnostyka na osobnym ekranie, ale ostrzeżenia zostają w Ustawieniach | `aplikacja` |
| **D10** | Odstęp między pomiarami INR podaje użytkownik, nie aplikacja | `aplikacja` |
| **D9** | Aplikacja czyta oba formaty dziennika wieczka | `aplikacja` |
| **D8** | `CHARGE_AWAKE_MAX_S` = 4 h | `pudelko` |
| **D7** | `config.h` jest w repo, z placeholderem hasła | `pudelko` |
| **D6** | Znaczniki „to ja" w `users/<uid>/lidMarks`, nie przy zdarzeniu | `dane` |
| **D4** | Dziennik wieczka ma własny bufor, nie `queuePush()` | `pudelko` |
| **D3** | Dziennik wysyłany pod osobnymi kluczami paczek | `pudelko` |
| **D2** | Kasujemy z pamięci pudełka dopiero po potwierdzonym 2xx | `dane` |
| **D1** | Zapis „to ja" idzie przez `zapiszPewnie()` | `dane` |
| **N2** | `rtcStuckOpen` usunięty | `pudelko` |
| **N1** | `cstdint` w shimie + ścieżki po usunięciu `app/` | `testy` |
