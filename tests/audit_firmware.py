#!/usr/bin/env python3
"""Kontrola firmware pod katem bledow, ktorych testy jednostkowe nie widza:
kolejnosc definicji, parowanie Preferences.begin/end, sciezki wyjscia z setup(),
petle bez ogranicznika, uzycie makr. Uruchom: python3 audit_firmware.py"""
import re, sys, pathlib

ROOT = pathlib.Path(__file__).parent.parent / "firmware" / "PillBox"
ino = (ROOT / "PillBox.ino").read_text(encoding="utf-8")
cfg = (ROOT / "config.h").read_text(encoding="utf-8")

PASS, FAIL, WARN = [], [], []
def ok(c, m):  (PASS if c else FAIL).append(m)
def warn(c, m):
    if c: WARN.append(m)

def strip(src):
    """Usuwa komentarze i literaly, zeby zostal sam kod.

    SKANER ZNAK PO ZNAKU, NIE CIAG WYRAZEN REGULARNYCH - i to jest naprawa
    bledu, ktory ta funkcja miala juz raz.

    Wzorce dzialaly osobno, a jezyk czyta sie po kolei. Wystarczyl adres
    w napisie - "https://" - zeby wzorzec kasujacy komentarze `//` zjadl
    reszte linii RAZEM z zamykajacym cudzyslowem. Od tego miejsca kolejny
    wzorzec liczyl napisy z przesunieciem o jeden i kasowal kod. Przy
    trzech takich adresach w pliku wychodzilo na zero i nikt nie zauwazyl;
    czwarty (bot Telegram, D67) urwal 32 kB zrodla - w tym CALY `switch
    (wakeReason)`, na ktorym stoi kilkanascie kontroli.

    To dokladnie ta sama klasa wpadki co poprzednio z apostrofem w HTML-u
    portalu: audyt sprawdzal wtedy tekst, ktorego w kodzie nie ma, i cicho
    przepuszczal bledy. Roznica jest taka, ze tamten raz objawil sie
    cisza, a ten wyjatkiem - bo `code.index()` nie znalazl czego szukal.
    Cichy wariant jest grozniejszy, wiec zamiast lepic trzeci wzorzec
    przechodzimy na skanowanie, ktore nie ma jak sie rozjechac.

    Zwraca kod z zachowanymi znakami nowej linii (numery linii i kolejnosc
    definicji musza sie zgadzac), pustymi napisami "" i pustymi literalami
    znakowymi ''.
    """
    out, i, n = [], 0, len(src)
    while i < n:
        c = src[i]
        if c == "/" and i + 1 < n and src[i+1] == "*":       # komentarz blokowy
            koniec = src.find("*/", i + 2)
            koniec = n if koniec < 0 else koniec + 2
            out.append("\n" * src.count("\n", i, koniec))
            i = koniec
        elif c == "/" and i + 1 < n and src[i+1] == "/":     # komentarz do konca linii
            koniec = src.find("\n", i)
            i = n if koniec < 0 else koniec
        elif c == '"' or c == "'":                           # literal
            out.append(c + c)
            poczatek = i
            i += 1
            while i < n and src[i] != c:
                i += 2 if src[i] == "\\" else 1
            i += 1                                           # zamykajacy znak
            # Niedomkniety cudzyslow to blad skladni, ktory zlapie kompilator -
            # ale numery linii w audycie maja sie zgadzac takze wtedy.
            out.append("\n" * src.count("\n", poczatek, min(i, n)))
        else:
            out.append(c)
            i += 1
    return "".join(out)

code = strip(ino)

def cialo(naglowek):
    """Cialo funkcji od jej DEFINICJI, a nie od deklaracji zapowiadajacej.

    Deklaracje w rodzaju 'bool syncTimeNTP();' stoja na poczatku pliku,
    wiec zwykle wyszukanie nazwy trafialo w nie i zwracalo kawalek
    zupelnie innego kodu. Kontrola sprawdzala wtedy nie to, co trzeba."""
    i = code.find(naglowek + " {")
    if i < 0: i = code.find(naglowek + "{")
    if i < 0: return ""
    reszta = code[i:]
    k = reszta.find("\n}")
    return reszta[:k] if k > 0 else reszta


# ---------- 1. Struktura ----------
def zbalansowany(src):
    """Liczy nawiasy znak po znaku, z prawdziwym sledzeniem napisow i komentarzy.

    Wyrazenia regularne sie tu nie nadaja: w kodzie strony portalu jest HTML
    z apostrofami wewnatrz napisow, a w komentarzach polskie slowa. Kazde
    uproszczenie konczylo sie falszywym alarmem albo - gorzej - cichym
    przepuszczeniem prawdziwego bledu.
    """
    i, n, depth, par, st = 0, len(src), 0, 0, "code"
    while i < n:
        c = src[i]
        if st == "code":
            if c == "/" and i+1 < n and src[i+1] == "*": st = "blk"; i += 2; continue
            if c == "/" and i+1 < n and src[i+1] == "/": st = "ln";  i += 2; continue
            if c == '"': st = "str"; i += 1; continue
            if c == "'": st = "chr"; i += 1; continue
            if   c == "{": depth += 1
            elif c == "}": depth -= 1
            elif c == "(": par += 1
            elif c == ")": par -= 1
        elif st == "blk":
            if c == "*" and i+1 < n and src[i+1] == "/": st = "code"; i += 2; continue
        elif st == "ln":
            if c == "\n": st = "code"
        elif st in ("str", "chr"):
            if c == "\\": i += 2; continue
            if (st == "str" and c == '"') or (st == "chr" and c == "'"): st = "code"
        i += 1
    return depth, par, st

d, pr, stan = zbalansowany(ino)
ok(d == 0 and pr == 0 and stan == "code",
   f"nawiasy zbilansowane (klamry {d}, okragle {pr}, stan {stan})")
ok(len(re.findall(r"^\s*#\s*if", ino, re.M)) == len(re.findall(r"^\s*#\s*endif", ino, re.M)),
   "kazdy #if ma swoj #endif")
ok(ino.count("void setup()") == 1 and ino.count("void loop()") == 1,
   "dokladnie jedno setup() i jedno loop()")
ok('#include "config.h"' in ino and "PILLBOX_CONFIG_VERSION" in cfg,
   "config.h dolaczony i oznaczony znacznikiem")

# ---------- 2. Kolejnosc definicji (C++ wymaga definicji przed uzyciem) ----------
defs = {}
for m in re.finditer(r"^(?:void|bool|int|uint\d+_t|int\d+_t|String|WakeReason|static\s+\w+)\s+"
                     r"(\w+)\s*\([^;{]*\)\s*\{", ino, re.M):
    defs.setdefault(m.group(1), m.start())
fwd = set(re.findall(r"^\s*(?:bool|void|int|String)\s+(\w+)\s*\([^)]*\)\s*;", ino, re.M))

# Pracujemy na kodzie bez komentarzy, zeby slowa w opisach nie udawaly wywolan.
# setup/loop wola Arduino, wiec ich kolejnosc nie ma znaczenia.
code_defs = {}
for m in re.finditer(r"^(?:void|bool|int|uint\d+_t|int\d+_t|String|WakeReason|static\s+\w+)\s+"
                     r"(\w+)\s*\([^;{]*\)\s*\{", code, re.M):
    code_defs.setdefault(m.group(1), m.start())

bad_order = []
for m in re.finditer(r"\b(\w+)\s*\(", code):
    callee = m.group(1)
    if callee in ("setup", "loop") or callee in fwd or callee not in code_defs:
        continue
    if m.start() < code_defs[callee] and m.start() != code_defs[callee]:
        # czy to wywolanie, czy sama definicja?
        if not re.match(r"\s*\{", code[m.end():m.end()+200].split(")")[-1][:5] or ""):
            bad_order.append(f"{callee} (poz. {m.start()}) przed definicja ({code_defs[callee]})")
ok(not bad_order, "wszystkie funkcje zdefiniowane przed uzyciem"
   + (f" — PROBLEM: {set(bad_order)}" if bad_order else ""))

# ---------- 2b. Typy zdefiniowane przed uzyciem ----------
# Kompilator czyta plik z gory na dol. Zmienna typu, ktory poznaje dopiero
# nizej, konczy sie bledem "does not name a type" - a to jest blad, ktory
# widac dopiero przy wgrywaniu, czyli najdrozej.
# Zmienne globalne tez: uzyte w funkcji zdefiniowanej WYZEJ = blad kompilacji.
glob = {}
for m in re.finditer(r"^(?:RTC_DATA_ATTR\s+)?(?:static\s+)?"
                     r"(?:bool|int|float|uint\d+_t|int\d+_t|String|Gest|WakeReason|Preferences)\s+"
                     r"(\w+)\s*(?:=|;|\[)", code, re.M):
    glob.setdefault(m.group(1), m.start())
zle_glob = []
for nazwa, gdzie in glob.items():
    if len(nazwa) < 4: continue
    for u in re.finditer(rf"\b{nazwa}\b", code):
        if u.start() < gdzie:
            zle_glob.append(nazwa); break
ok(not zle_glob, "zmienne globalne uzywane dopiero po deklaracji"
   + (f" — PROBLEM: {sorted(set(zle_glob))}" if zle_glob else ""))

for m in re.finditer(r"^(?:enum|struct)\s+(\w+)\s*\{", code, re.M):
    typ, gdzie = m.group(1), m.start()
    uzycia = [u.start() for u in re.finditer(rf"^{typ}\s+\w+", code, re.M)]
    wczesniej = [u for u in uzycia if u < gdzie]
    ok(not wczesniej,
       f"typ {typ} zdefiniowany przed uzyciem"
       + (f" — UZYTY WCZESNIEJ w {len(wczesniej)} miejscach" if wczesniej else ""))

# ---------- 3. Preferences: kazde begin() ma swoje end() ----------
for fn, pos in defs.items():
    end = ino.find("\n}", pos)
    body = strip(ino[pos:end])
    b, e = body.count("prefs.begin("), body.count("prefs.end()")
    ok(b == e, f"{fn}(): prefs.begin/end sparowane ({b}/{e})") if b or e else None
ok(code.count("prefs.begin(") == code.count("prefs.end()"),
   f"globalnie prefs.begin = prefs.end ({code.count('prefs.begin(')})")

# zagniezdzenie: begin bez end w tej samej funkcji przed kolejnym begin
nested = re.search(r"prefs\.begin\([^)]*\)(?:(?!prefs\.end).)*?prefs\.begin\(", code, re.S)
ok(nested is None, "brak zagniezdzonych prefs.begin() (NVS na to nie pozwala)")

# ---------- 4. Kazda petla oczekiwania ma ogranicznik ----------
def while_conditions(src):
    out = []
    for m in re.finditer(r"\bwhile\s*\(", src):
        i, depth = m.end() - 1, 0
        while i < len(src):
            if src[i] == "(": depth += 1
            elif src[i] == ")":
                depth -= 1
                if depth == 0:
                    out.append(src[m.end():i]); break
            i += 1
    return out

loops = while_conditions(code)
BOUNDED = ("millis()", "guard", "queuePeek", "queueCount", "start <", "i <", "provDone")
unbounded = [" ".join(l.split()) for l in loops if not any(b in l for b in BOUNDED)]
ok(not unbounded, "kazda petla ma ogranicznik czasu lub licznik"
   + (f" — PODEJRZANE: {unbounded}" if unbounded else ""))

# ---------- 5. setup() zawsze konczy sie snem ----------
si = ino.find("void setup()")
setup_body = ino[si:ino.find("\nvoid loop()")]
ok("goToSleep(planNextSleep());" in setup_body, "setup() konczy sie goToSleep()")
ok("return;" not in strip(setup_body), "brak przedwczesnego return w setup() (ominalby sen)")
ok(strip(setup_body).count("goToSleep(") >= 3,
   f"sciezki awaryjne tez zasypiaja ({strip(setup_body).count('goToSleep(')} wywolan)")

# ---------- 6. Deep sleep: wybudzanie ----------
gs = ino[ino.find("void goToSleep("):]
gs = gs[:gs.find("\n}")]
# Liczymy na kodzie BEZ komentarzy - opis bledu w komentarzu wymienia nazwe
# funkcji i inaczej sam podbijalby licznik wywolan.
gs_code = strip(gs)
# DOKLADNIE JEDNO wywolanie. esp_deep_sleep_enable_gpio_wakeup() nadpisuje
# maske przy kazdym wywolaniu, wiec drugie kasowalo pierwsze - i kontaktron
# nigdy nie budzil pudelka. Ten test pilnuje, zeby blad nie wrocil.
ok(gs_code.count("esp_deep_sleep_enable_gpio_wakeup(") == 1,
   f"tylko jedno uzbrojenie GPIO ({gs_code.count('esp_deep_sleep_enable_gpio_wakeup(')}) "
   "- kolejne nadpisuja poprzednie")
ok("GPIO_BUTTON" not in gs_code.split("esp_deep_sleep_enable_gpio_wakeup(")[-1][:200],
   "uzbrajany jest kontaktron, nie przycisk")
ok("ESP_GPIO_WAKEUP_GPIO_LOW" in gs_code and "ESP_GPIO_WAKEUP_GPIO_HIGH" in gs_code,
   "oba poziomy uzywane (otwarcie i zamkniecie wieczka)")
ok("esp_sleep_enable_timer_wakeup(" in gs, "timer wybudzania ustawiony")
ok("rtcArmedForClose" in gs, "obsluga pudelka juz otwartego przy zasypianiu")
ok("portalRequested" in ino, "portal WiFi ma zastepczy gest (przytrzymanie przy resecie)")

# Gesty serwisowe: pudelko bedzie sklejone, wiec musza dzialac bez RESETU.
ok("czekajNaZamkniecieIGest" in code,
   "przycisk obserwowany w oknie po otwarciu wieczka")
ok(code.count("czekajNaZamkniecieIGest(CZEKAJ_ZAMKNIECIE_MS)") >= 3,
   f"gest dziala po KAZDYM otwarciu "
   f"({code.count('czekajNaZamkniecieIGest(CZEKAJ_ZAMKNIECIE_MS)')} miejsc)")

# Pudelko ma czuwac przy otwartym wieczku, a nie zasypiac - inaczej
# aplikacja dowiaduje sie o zamknieciu z opoznieniem.
czek = code[code.find("Gest czekajNaZamkniecieIGest("):]
czek = czek[:czek.find("\n}")]
ok("extendAwake(limitMs + 30000)" in czek,
   "bezpiecznik czasowy odsuniety na czas czuwania")
ok("pushLidState(" in czek,
   "otwarcie zglaszane z KAZDEJ sciezki czekania, nie dopiero po zamknieciu")
# ...ale NIE ZA CENE SLEPOTY NA ZAMKNIECIE - I NIE ZA CENE DRUGIEGO,
# ROWNOLEGLEGO MECHANIZMU LACZENIA (D111).
#
# `wifiConnect()` blokuje do ~47 s. Postawione PRZED petla czekania robilo
# z pudelka slepca: przez ten czas nie widzialo, ze wieczko zamknieto (D97).
# Naprawa D98 - wlasne laczenie w tle - byla lekarstwem gorszym od choroby:
# przez SZESC wersji (D98, D99, D107, D108, D110) nie zameldowala otwarcia
# ANI RAZU, podczas gdy blokujace `wifiConnect()` obok, na tej samej
# plytce i w tej samej minucie, sciagalo 1,2 MB aktualizacji.
#
# Rozstrzygnela obserwacja Kuby: *"aktualizacja sie zrobila jak kliknalem
# w aplikacji i otworzylem pudelko"*. Zostaje wiec JEDNA droga do sieci -
# ta sprawdzona - a slepote zdejmuje dozorca wolany z wnetrza czekania.
ok("wifiConnect()" in czek,
   "meldunek o otwarciu idzie TA SAMA droga co zapis dawki i aktualizacja")
# Szukamy DEFINICJI, nie samej nazwy - nazwy zostaly w komentarzach,
# ktore tlumacza, czemu tego kodu juz nie ma, i maja tam zostac.
for _zakazana in ("void wifiStart() {", "bool wifiKrokLaczenia() {",
                  "static void wifiZacznijProbe("):
    ok(_zakazana not in ino,
       f"nie ma juz drugiego mechanizmu laczenia ({_zakazana.split()[-2 if '{' in _zakazana else -1]})")
# DOZORCA - to on zdejmuje slepote, wiec bez niego cala zmiana jest
# powrotem do bledu D97.
ok("wifiDozorca = dozorKrok" in czek and "wifiDozorca = nullptr" in czek,
   "na czas laczenia wieczko pilnuje dozorca, a po nim jest zdejmowany")
_czekaj = cialo("static bool wifiCzekajNaLacze(uint32_t limitMs)")
ok(bool(_czekaj) and "wifiDozorca()" in _czekaj and "wifiDozorcaPrzerwal = true" in _czekaj,
   "czekanie na lacze naprawde wola dozorce i konczy sie na jego zadanie")
_sprobuj = cialo("static bool wifiSprobuj(const String& ssid, const String& pass, uint32_t limitMs)")
ok(bool(_sprobuj) and "wifiCzekajNaLacze(limitMs)" in _sprobuj and "while" not in _sprobuj,
   "i jest JEDNYM czekaniem na lacze - zadnej wlasnej petli obok")
# Werdykt dozorcy musi zatrzymac CALE `wifiConnect()`, nie tylko biezaca
# siec - inaczej po zamknieciu wieczka pudelko przemiela reszte listy.
_wc2 = cialo("bool wifiConnect()")
ok(_wc2.count("wifiDozorcaPrzerwal") >= 4,
   "zamkniecie wieczka przerywa CALE laczenie, nie tylko biezaca siec")
# JEDNA KOPIA OBSERWACJI. Gdyby petla i dozorca mialy osobne kopie,
# rozjechalyby sie przy pierwszej poprawce - a gest albo zamkniecie
# gubiloby sie w zaleznosci od tego, ktora akurat jest aktywna.
_doz = cialo("static bool dozorKrok()")
ok(bool(_doz) and "boxIsOpen()" in _doz and "buttonPressed()" in _doz,
   "dozorKrok() czyta i wieczko, i przycisk - jedna kopia obserwacji")
ok(czek.count("dozorKrok") >= 2,
   "i wola ja zarowno petla czekania, jak i laczenie")
# MELDUNEK PONAWIANY, NIE JEDNORAZOWY.
#
# TU BYL BLAD: znacznik "zgloszone" stawal PRZED proba, wiec jedno
# nieudane logowanie do bazy albo jeden nieprzyjety zapis oznaczaly cisze
# do konca czuwania - bez sladu i bez drugiej szansy.
# Liczymy WYSTAPIENIA, nie samo "czy jest po pushLidState". Pierwsza
# wersja tej kontroli przepuszczala mutacje, ktora DOKLADALA znacznik
# przed proba i zostawiala ten po niej - czyli dokladnie ten blad,
# ktory zamykal pudelku usta na cale czuwanie (zlapane mutacja).
_zgl = [i for i in range(len(czek)) if czek.startswith("zgloszonoOtwarcie = true", i)]
ok(len(_zgl) == 1 and 0 <= czek.find("if (pushLidState(") < _zgl[0],
   "za zgloszone uznajemy POTWIERDZONY zapis - i to w jednym jedynym miejscu")
ok("LID_PONOW_MS" in czek,
   "a nieudany meldunek jest ponawiany, dopoki wieczko jest otwarte")
# Oszczedzanie radia usypia odbiornik miedzy ramkami - w trakcie kojarzenia
# i DHCP to znaczy pominiete odpowiedzi. Wlaczamy je dopiero po polaczeniu.
ok("WiFi.setSleep(false)" in _wc2 and "WiFi.setSleep(true)" in _wc2,
   "laczymy sie z wylaczonym oszczedzaniem radia, wlaczamy je po polaczeniu")
# PODPOWIEDZ: kanal i BSSID z ostatniego udanego polaczenia. Bez niej
# sterownik po deep sleepie przemiata cale pasmo 2,4 GHz.
_hint = cialo("static bool wifiBeginZPodpowiedzia(const String& ssid, const String& pass)")
ok(bool(_hint) and "rtcApKanal" in _hint and "rtcApBssid" in _hint,
   "laczymy sie ze ZNANEGO kanalu, zamiast przemiatac pasmo")
ok(bool(_sprobuj) and "zapamietajAp()" in _sprobuj,
   "i zapamietujemy kanal routera po kazdym udanym polaczeniu")
# ═══ JEDEN ODCZYT KONTAKTRONU NA JEDEN MELDUNEK (D113) ═══
#
# TU BYL BLAD i tlumaczy zdanie Kuby: *"na sekunde bylo widac, ze otwarte,
# i zniklo na wziete, po czym za chwile pokazalo sie, ze pudelko otwarte"*.
#
# `pushLidState()` i `pushStatus()` pisza TO SAMO pole `boxOpen`, sekunde
# po sobie. Dopoki kazde czytalo kontaktron OSOBNO, drugie nadpisywalo
# pierwsze - a przy magnesie na granicy czulosci innym wynikiem. Potem
# `rtcOpenReported` zapisywalo sie z tego samego blednego odczytu, wiec
# warunek ponowienia (`rtcOpenReported != boxIsOpen()`) byl falszywy
# i NIKT juz bazy nie prostowal. D96 naprawilo trzy odczyty WEWNATRZ
# pushStatus(); te dwa POMIEDZY wywolaniami zostaly.
_ps = cialo("bool pushStatus(int stanWieczka)")
ok(bool(_ps), "pushStatus() przyjmuje zmierzony stan wieczka, zamiast czytac go sam")
ok(bool(_ps) and "stanWieczka < 0" in _ps and _ps.count("boxIsOpen()") <= 1,
   "i uzywa go zamiast drugiego odczytu pinu")
# Miejsce, w ktorym stan wieczka jedzie do aplikacji na godziny.
_setup_kon = cialo("void setup()")
_kon = _setup_kon[_setup_kon.find("const bool bazaGotowa"):] if _setup_kon else ""
_kon = _kon[:_kon.find("\n    }")] if _kon else ""
ok("boxIsOpenPewnie(&stanPewny)" in _kon,
   "stan koncowy mierzymy z rygorem przedsennym, nie odczytem 12 ms")
ok("pushLidState(stanKoncowy)" in _kon and "pushStatus(stanKoncowy)" in _kon,
   "i TEN SAM pomiar idzie do obu wysylek")
ok(_kon.count("boxIsOpen()") == 0,
   "zaden inny odczyt pinu nie wchodzi juz miedzy nie")
# Patrzymy WYLACZNIE w galaz sukcesu. Pierwsza wersja tej kontroli szukala
# `if (!stanPewny)` w calym bloku - i przechodzila, bo takie `if` stoi tam
# takze przy samym LOG-u. Mutacja "niepewny odczyt zamyka sprawe" przeszla
# przez nia bez mrugniecia (zlapane mutacja, nie okiem).
_sukces = _kon[_kon.find("pushStatus(stanKoncowy)"):]
_sukces = _sukces[:_sukces.find("} else {")] if "} else {" in _sukces else _sukces
ok("!stanPewny" in _sukces and "rtcStatusDirty = true" in _sukces,
   "a odczyt niepewny NIE zamyka sprawy - wroci przy nastepnym wybudzeniu")
# Ta sama para na sciezce zapisu dawki.
_re = cialo("void reportEvent(const char* type, int slot)")
ok(bool(_re) and "pushLidState(stanWieczkaTeraz)" in _re
   and "pushStatus(stanWieczkaTeraz ? 1 : 0)" in _re,
   "zapis dawki tez melduje wieczko z jednego pomiaru")
# Odczyt pewny ma byc surowszy od zwyklego, inaczej cala zmiana nic nie daje.
_bp = cialo("bool boxIsOpenPewnie(bool* pewny)")
ok(bool(_bp) and "REED_SPOKOJ_MS" in _bp and "REED_SPOKOJ_MAX_MS" in _bp,
   "boxIsOpenPewnie() uzywa progow przedsennych, nie zwyklych")

ok("msZamkniecia = millis();" in _doz,
   "zapamietujemy chwile zamkniecia - inaczej opoznienia nie da sie zmierzyc")
ok("zamkn->wyslane" in ino,
   "czas od zamkniecia do potwierdzenia trafia do czarnej skrzynki")
ok("wifiUspij();" in czek and "radioZgaszone" in czek,
   "radio uspione po dluzszym czekaniu - zjadaloby kilka razy wiecej pradu")
ok("RADIO_OTWARTE_S * 1000UL" in czek,
   "prog uspienia radia bierze sie z config.h, nie z liczby w kodzie")
ok("#define RADIO_OTWARTE_S" in cfg, "config.h ma RADIO_OTWARTE_S")
import re as _re
_m = _re.search(r"#define\s+RADIO_OTWARTE_S\s+(\d+)", cfg)
ok(_m and 60 <= int(_m.group(1)) <= int(_re.search(r"#define\s+OPEN_WARN_FIRST_S\s+(\d+)", cfg).group(1)),
   "radio gasnie pozniej niz po minucie, ale nie pozniej niz pierwsze ostrzezenie")
# esp_wifi_stop() ubija sterownik i powrot bywa zawodny, a zaraz po
# zamknieciu wieczka MUSIMY sie polaczyc. Stad lagodne uspienie.
ok("esp_wifi_stop" not in czek,
   "podczas czuwania NIE zatrzymujemy sterownika radia")
usp = code[code.find("void wifiUspij("):]
usp = usp[:usp.find("\n}")]
ok("esp_wifi_stop" not in usp, "wifiUspij tylko gasi nadajnik, nie ubija sterownika")
push = code[code.find("bool pushStatus("):]
push = push[:push.find("\n}")]
ok("bool pushStatus(" in code, "pushStatus melduje, czy wysylka sie udala")
ok("code >= 200 && code < 300" in push, "sukces = potwierdzony kod HTTP, nie sam fakt wyslania")
ok(push.find("rtdbSend") < push.find("rtcOpenReported ="),
   "rtcOpenReported ustawiane PO wyslaniu, nie przed")
ok("rtcStatusDirty" in push, "nieudana wysylka zostawia slad w rtcStatusDirty")
plan = code[code.find("uint32_t planNextSleep("):]
plan = plan[:plan.find("\n}")]
ok("rtcStatusDirty" in plan,
   "nieaktualny stan w aplikacji wymusza wczesniejsze wybudzenie")
ok("&& pushStatus(stanKoncowy)" in code,
   "komunikat o powiadomieniu aplikacji tylko po potwierdzonej wysylce")
# ── Token Firebase miedzy wybudzeniami ──
# idToken jest zwykla zmienna, wiec deep sleep go kasuje. Przy budzeniu co
# minute (podglad ladowania) dawaloby to 1440 logowan haslem na dobe -
# Google potrafi za to czasowo zablokowac konto.
ok("bool tokenZPamieci(" in code, "token przezywa deep sleep")
sig = code[code.find("bool firebaseSignIn("):]
sig = sig[:sig.find("\n}")]
ok("tokenZPamieci()" in sig, "logowanie haslem tylko gdy nie ma waznego tokenu")
ok("TOKEN_MARGIN_S" in code, "token odswiezany z zapasem przed wygasnieciem")
snd = code[code.find("int rtdbSend("):]
snd = snd[:snd.find("\n}")]
ok("zapomnijToken()" in snd, "odmowa z bazy uniewaznia zapamietany token")
ok(code.find("void zapomnijToken(") < code.find("int rtdbSend("),
   "zapomnijToken zdefiniowane przed uzyciem w rtdbSend")
# ── Ostrzezenie o powtorce musi byc PIERWSZE ──
# Ten sygnal ma zatrzymac reke przed druga dawka. Kazde 100 ms zwloki
# jest realne, bo wieczko odkreca sie szybciej, niz plytka wstaje.
_su = code[code.find("void setup() {"):]
_i_beep = _su.find("beepAlreadyTaken();")
_i_ser  = _su.find("Serial.begin(")
_i_bat  = _su.find("readBattery()")
_i_wake = _su.find("wakeReason = detectWakeReason();")
ok(_i_beep > 0 and _i_ser > 0 and _i_beep < _i_ser,
   "ostrzezenie o powtorce brzmi PRZED startem portu szeregowego")
ok(_i_bat < 0 or _i_beep < _i_bat,
   "i przed pomiarem baterii")
_i_load = _su.find("loadDayMarkers();")
ok(0 < _i_load < _i_beep,
   "znacznik dawki odtworzony z pamieci PRZED sygnalem - po resecie RTC jest puste")
ok(_su.count("loadDayMarkers();") == 1, "znacznik odtwarzany dokladnie raz")
ok(0 < _i_wake < _i_beep,
   "powod wybudzenia ustalany przed ostrzezeniem, nie po")
ok("if (!juzOstrzezono) beepAlreadyTaken();" in code,
   "sygnal nie odzywa sie dwa razy przy jednym otwarciu")
ok(code.count("wakeReason = detectWakeReason();") == 1,
   "powod wybudzenia ustalany dokladnie raz")
_cfgi = _su.find("configureInputs();")
ok(0 < _cfgi < _i_beep,
   "wejscia skonfigurowane zanim czytamy kontaktron i wlaczamy buzzer")

# ── Jedno polaczenie TLS na wybudzenie ──
# Uzgodnienie TLS na ESP32-C3 trwa okolo sekundy. Jedno otwarcie pudelka
# to szesc zapytan - wlasny klient na kazde oznaczal szesc uzgodnien.
_snd = cialo("int rtdbSend(const char* method, const String& path, const String& body, String* resp)")
if not _snd: _snd = cialo("int rtdbSend(const char* method, const String& path, const String& body, String* resp = nullptr)")
ok("WiFiClientSecure rtdbClient;" in code,
   "klient TLS jest jeden na cale wybudzenie, nie jeden na zapytanie")
ok("WiFiClientSecure client;" not in _snd,
   "rtdbSend nie tworzy nowego klienta przy kazdym wywolaniu")
ok("http.setReuse(true);" in _snd,
   "kanal nie jest zrywany po zapytaniu - kolejne ida gotowym polaczeniem")
ok("rtcLogWyslanyIdx" in code,
   "czarna skrzynka wysylana tylko gdy przybylo wpisow")

# ── Stan wieczka wysylany osobno i natychmiast ──
ok("bool pushLidState(" in code, "stan wieczka ma wlasna, szybka wysylke")
lid = cialo("bool pushLidState()")
# Patrzymy na CALE cialo funkcji w SUROWYM zrodle, nie na okno 600 znakow
# od naglowka. Okno przesuwa sie przy kazdym dopisanym komentarzu, wiec
# kontrola zaczynala mierzyc dlugosc opisu zamiast tego, co robi kod -
# i wywrocila sie przy pierwszym dluzszym wyjasnieniu (D96).
# `lid` tu NIE wystarczy: pochodzi ze `strip()`, ktore kasuje takze
# literaly, wiec napisu "PATCH" juz w nim nie ma.
_lid_raw = ino[ino.find("bool pushLidState(bool stan) {"):]
_lid_raw = _lid_raw[:_lid_raw.find("\n}")]
ok('rtdbSend("PATCH"' in _lid_raw,
   "stan wieczka idzie PATCH-em - nie nadpisuje reszty statusu")
ok("logbookJson" not in lid, "szybka wysylka nie ciagnie za soba czarnej skrzynki")
rep = cialo("void reportEvent(const char* type, int slot)")
ok(rep.find("pushLidState()") < rep.find("fetchConfig()"),
   "przy otwarciu stan wieczka leci PRZED pobraniem ustawien i kolejka")
ok(re.search(r"pushLidState\([^)]*\)\s*&&\s*pushStatus\([^)]+\)", code) is not None,
   "przy zamknieciu tez najpierw krotki pakiet, potem pelny status")
# STAN WYSYLANY JEST TEN ZMIERZONY, a nie odczytany jeszcze raz w srodku.
# `pushLidState()` zapisuje go takze jako `rtcOpenReported` - czyli "co
# aplikacja juz wie". Gdy tresc i znacznik pochodza z dwoch roznych
# odczytow, obie wartosci sie rozjezdzaja i NIKT tego nie prostuje, bo
# ponowienie rusza wlasnie z ich porownania (D96).
ok("bool pushLidState(bool stan)" in ino,
   "stan wieczka jest ARGUMENTEM wysylki, nie odczytem w jej srodku")
_lid2 = ino[ino.find("bool pushLidState(bool stan) {"):]
_lid2 = _lid2[:_lid2.find("\n}")]
# Komentarze precz - opis bledu w naglowku funkcji wymienia `boxIsOpen()`
# z nazwy i bez tego kontrola lapalaby wlasne wyjasnienie zamiast kodu.
_lid2 = re.sub(r"/\*.*?\*/", "", _lid2, flags=re.S)
_lid2 = re.sub(r"//[^\n]*", "", _lid2)
ok("boxIsOpen()" not in _lid2,
   "wiec sama wysylka juz nie mierzy stanu po swojemu")

# ── Procent baterii przy ladowaniu ──
# Uklad ladujacy trzyma na ogniwie swoje napiecie, wiec kazdy pomiar
# wychodzi 100%. Pokazywanie tego byloby klamstwem.
_pr = ino[ino.find("bool pushStatus(int stanWieczka) {"):]
_pr = _pr[:_pr.find("\n}")]
ok('doc["chargeSince"]' in _pr and 'doc["chargeFromPct"]' in _pr,
   "pudelko podaje moment i punkt startowy ladowania - z tego liczy sie czas")
tc2 = cialo("bool trackCharging(float v, float prev)")
ok("if (!rtcCharging) {" in tc2 and "rtcChargeSinceTs =" in tc2,
   "moment startu zapisywany TYLKO przy wejsciu w tryb, nie co pomiar")
ok("rtcChargeSinceTs" in cialo("void przesunZnaczniki(int32_t delta)"),
   "korekta zegara obejmuje takze start ladowania")
ok("void zapiszKoniecLadowania(" in code, "koniec ladowania jest zapisywany")
zk = cialo("void zapiszKoniecLadowania()")
_zkRaw = ino[ino.find("void zapiszKoniecLadowania() {"):]
_zkRaw = _zkRaw[:_zkRaw.find("\n}")]
ok('"chgPrev"' in _zkRaw and '"chgEnd"' in _zkRaw,
   "trzymamy dwie ostatnie daty, nie jedna")
ok("prefs.begin" in zk and "prefs.end()" in zk,
   "data ladowania idzie do pamieci NIEULOTNEJ - RTC przepada przy pustym ogniwie")
ok("zapiszKoniecLadowania();" in tc2, "zapis nastepuje w chwili odlaczenia kabla")
_pl = cialo("void petlaLadowania()")
ok("CHARGE_SETTLE_S" in _pl,
   "po odlaczeniu czekamy na ustabilizowanie napiecia przed pomiarem")
ok("resetBatteryFilter();" in _pl and "batteryPercentage = batteryRawPercentage;" in _pl,
   "i dopiero wtedy przyjmujemy swiezy odczyt jako punkt wyjscia")

# ── Czuwanie na ladowarce ──
ok("void petlaLadowania(" in code, "na ladowarce pudelko czuwa zamiast usypiac")
petla = cialo("void petlaLadowania()")
ok("CHARGE_AWAKE_MAX_S" in petla,
   "jest bezpiecznik czasowy - nieudane wykrycie odlaczenia nie zjada ogniwa")
ok("goToSleep(1)" in petla,
   "otwarcie wieczka podczas ladowania wraca do normalnej obslugi dawki")
ok("boxIsOpen()" in petla,
   "wieczko pilnowane programowo - czuwajaca plytka nie dostanie przerwania")
ok("extendAwake(" in petla, "bezpiecznik czuwania nie przerywa ladowania")
ok("secondsToNextSlot(" in petla and "goToSleep(1)" in petla,
   "pora dawki podczas ladowania nie zostaje polknieta")
ok("secondsToDayBoundary(" in petla, "koniec doby lekowej tez nie")
# Korekta zegara musi objac wszystkie znaczniki, nie tylko kolejke
ok("void przesunZnaczniki(" in code, "korekta zegara ma wlasna funkcje")
ntp = cialo("bool syncTimeNTP()")
ok("przesunZnaczniki(delta)" in ntp and "queueShiftTimestamps(delta)" in ntp,
   "korekta zegara poprawia I kolejke, I znaczniki RTC")
prz = code[code.find("void przesunZnaczniki("):]
prz = prz[:prz.find("\n}")]
for zn in ["rtcNextWarnTs", "rtcOpenSinceTs", "rtcTokenExp", "rtcLastPushTs", "rtcLastOpenTs"]:
    ok(zn in prz, f"korekta zegara obejmuje {zn}")

# ── Znacznik zapisany bez zegara (D87) ──
# TESTY SPRAWDZAJA ARYTMETYKE, TE KONTROLE SPRAWDZAJA OKABLOWANIE.
# Dokladnie ta roznica kosztowala nas B19: przesuniecie backoffu bylo
# obliczane poprawnie i miala je kto sprawdzic, tylko nikt nie zapytal,
# czy licznik w ogole ma jak urosnac. Tu jest tak samo - queueNadajCzas()
# moze byc bez zarzutu i bezuzyteczna, jesli nikt jej nie wola.
ok("uint16_t queueNadajCzas(" in code, "ratunek dla znacznika ma wlasna funkcje")
ok("uint16_t queueEpokaSkasuj(" in code, "uniewaznienie epoki ma wlasna funkcje")
ok("queueNadajCzas(" in ntp,
   "synchronizacja zegara nadaje date zdarzeniom czekajacym w kolejce")
_war = "if (rtcTimeValid && !bylZegar && before > 0)"
ok(_war in ntp and ntp.split(_war, 1)[1].lstrip().startswith("queueNadajCzas("),
   "i robi to tylko wtedy, gdy zegar wlasnie sie pojawil")

setup_c = cialo("void setup()")
ok("queueEpokaSkasuj();" in setup_c,
   "twardy reset uniewaznia znaczniki wzgledne w kolejce")
ok("twardyReset" in setup_c and
   setup_c.find("const bool twardyReset") < setup_c.find("rtcBootCount++"),
   "znak twardego resetu czytany PRZED podniesieniem licznika startow")

# Znacznik wzgledny nie moze wyjsc do bazy jako data - w kalendarzu
# wyladowalby w 1970, czyli gorzej niz nigdzie.
ok("uint32_t tsDoBazy(" in code, "decyzja 'co wolno podac bazie' jest osobna funkcja")
push_ev = cialo("int pushEventRecord(const String& rec)")
ok("tsDoBazy(" in push_ev, "wysylka przepuszcza znacznik przez tsDoBazy()")

# makeRecord ma zapisywac licznik od startu, nie twarde zero - inaczej
# nie ma czego pozniej ratowac.
mk = cialo("String makeRecord(const char* type, int slot)")
ok("rtcTimeValid ?" not in mk,
   "makeRecord nie wyrzuca licznika od startu do kosza")
ok("time(nullptr)" in mk, "tylko zapisuje to, co zegar naprawde pokazuje")

# reportEvent nie moze rozpoznawac rekordu bez daty po literalnym "0;".
rep_ev = cialo("void reportEvent(const char* type, int slot)")
ok("rekordBezDaty(rec)" in rep_ev,
   "odtworzenie rekordu po zegarze rozstrzyga prog, nie literalne zero")
ok("fetchConfig();" in petla,
   "na ladowarce zmiany ustawien z telefonu wchodza od razu")
ok("flushQueue();" in petla, "i zaleglosci z kolejki tez sie doslaja")
ok("batterySaver" in petla, "przy chronionym ogniwie nie zostajemy na lacza")
ok(code.find("void petlaLadowania(") > code.find("void goToSleep("),
   "petlaLadowania zdefiniowana po funkcjach, ktorych uzywa")
sig2 = code[code.find("bool firebaseSignIn("):]
sig2 = sig2[:sig2.find("\n}")]
ok("TOKEN_MARGIN_S" in sig2,
   "przy wielogodzinnym czuwaniu token jest odswiezany zanim wygasnie")
ok("meldunekLadowania" in code and "CHARGE_PUSH_MAX_S" in code,
   "przy ladowaniu meldunek idzie na zmianie procentu, nie co minute")

# ── Podglad ladowania ──
ok("bool trackCharging(" in code, "stan ladowania jest osobna, testowalna funkcja")
ok("rtcCharging && CHARGE_POLL_S < s" in plan,
   "na ladowarce pudelko melduje sie czesto - prad jest za darmo")
# Nic nie budzi pudelka na wetkniecie wtyczki: nie ma przerwania od zasilania,
# a trackCharging() porownuje napiecie z POPRZEDNIM wybudzeniem. Przy niskiej
# baterii sen musi wiec byc krotki, inaczej podpiecie kabla widac dopiero po
# kilku godzinach - a wtedy nie wiadomo, czy pudelko sie laduje, czy padlo (D119).
ok("BATT_CRIT_PCT" in plan and "CUTOFF_RECHECK_S" in plan,
   "przy niskiej baterii pudelko dopytuje czesto, czy pojawil sie kabel (D119)")
ok("!rtcCharging" in plan,
   "i przestaje dopytywac, gdy kabel juz wykryty - dalej pyta punkt o ladowaniu")

# ── LICZNIKI CZUWANIA (1.55.0) ────────────────────────────────────────
# Odpowiadaja na jedyne pytanie, ktorego diagnostyka baterii nie umiala
# rozstrzygnac: czy prad zjada spoczynek plytki, czy czuwanie. Kazda z tych
# kontroli sprawdzona mutacja.
_sleep = code[code.find("void goToSleep("):]
_sleep = _sleep[:_sleep.find("esp_deep_sleep_start();")]
ok("radioDolicz();" in _sleep and "rtcCzuwanieS +=" in _sleep,
   "pomiar czuwania domyka sie przed snem - jedynym miejscem, przez ktore "
   "przechodzi kazda sciezka wybudzenia")
_wc = code[code.find("bool wifiConnect("):]
_wc = _wc[:_wc.find("\n}")]
ok("msRadioOd = millis();" in _wc,
   "czas radia liczy sie od wejscia w laczenie, nie od udanego polaczenia "
   "- proby NIEUDANE tez trzymaja nadajnik (D112)")
_us = code[code.find("void wifiUspij("):]
_us = _us[:_us.find("\n}")]
ok("radioDolicz();" in _us, "zgaszenie radia domyka jego pomiar")
_kl = code[code.find("void zapiszKoniecLadowania("):]
_kl = _kl[:_kl.find("\n}")]
ok("rtcCzuwanieS = 0;" in _kl and "rtcRadioS    = 0;" in _kl,
   "odpiecie kabla zaczyna nowy cykl licznikow - inaczej nie da sie ich "
   "zestawic ze spadkiem procentu")
# ZASADA 8: narzedzie diagnostyczne nie moze tykac drogi dawki. Dziennik
# wieczka polegl wlasnie na tym (D109) - dwa zapisy do flasha przy kazdym
# ruchu wieczka, przed startem radia. Te liczniki siedza w pamieci RTC.
_rtc = code[:code.find("void setup(")]
ok("RTC_DATA_ATTR uint32_t rtcCzuwanieS" in _rtc
   and "RTC_DATA_ATTR uint32_t rtcRadioS" in _rtc,
   "liczniki czuwania siedza w pamieci RTC, nie w NVS (zasada 8, D109)")
ok("nvsPutU32(\"awake" not in code and "nvsPutU32(\"radio" not in code,
   "i nic ich nie zapisuje do flasha przy zasypianiu")
_ps = ino[ino.find("bool pushStatus("):]
_ps = _ps[:_ps.find("\n}")]
ok('doc["awakeS"]' in _ps and 'doc["radioS"]' in _ps,
   "oba liczniki jada do aplikacji w statusie")
pushRaw = ino[ino.find("bool pushStatus("):]
pushRaw = pushRaw[:pushRaw.find("\n}")]
ok('doc["charging"] = rtcCharging' in pushRaw, "stan ladowania trafia do aplikacji")
ok("|| meldunekLadowania ||" in code, "ladowanie samo wymusza wyslanie statusu")
tc = code[code.find("bool trackCharging("):]
tc = tc[:tc.find("\n}")]
ok("CHARGE_IDLE_MAX" in tc,
   "jest bezpiecznik - zaklinowane wykrycie nie zjada ogniwa budzeniem co minute")
ok("zWysokiego" in tc and "rtcWysokieZRzedu" in tc,
   "kabel podpiety przed startem tez jest wykrywany, nie tylko wzrost")
ok("rtcBlokWysokie" in tc,
   "po odpieciu tryb nie wraca sam na wysokim napieciu")
ok("CHARGE_FULL_V" in tc,
   "plateau przy pelnym ogniwie nie jest mylone z odlaczeniem kabla")
ok("rtcVoltMax - CHARGE_DROP_V" in tc, "odlaczenie wykrywane po spadku od szczytu")
ok("byloOtwarte" in code,
   "pudelko pamieta, ze wieczko bylo otwarte w tym wybudzeniu")
ok("|| byloOtwarte" in code,
   "po zamknieciu stan jest wysylany ZAWSZE, bez dodatkowych warunkow")
# Czuwanie przy otwartym wieczku i prog ostrzezenia byly do 1.54.0 ta sama
# liczba. Sa rozdzielone, bo maja rozna cene - ale rozdzielenie tylko wtedy
# jest bezpieczne, gdy ostrzezenie NADAL dochodzi po zaparciu czuwania.
# Dlatego pilnujemy trzech rzeczy naraz, kazdej z osobna sprawdzonej mutacja.
_cz = re.search(r"#define CZEKAJ_ZAMKNIECIE_MS\s+\((\d+)UL \* 1000UL\)", cfg)
ok(_cz is not None, "czas czuwania przy otwartym wieczku jest podany wprost w sekundach")
_ow = re.search(r"#define OPEN_WARN_FIRST_S\s+(\d+)", cfg)
ok(_ow is not None, "prog pierwszego ostrzezenia o otwartym wieczku nadal istnieje")
if _cz and _ow:
    ok(int(_cz.group(1)) <= int(_ow.group(1)),
       "czuwanie nie trwa dluzej niz do pierwszego ostrzezenia (inaczej sygnal "
       "wypadalby w srodku czuwania i nie byloby wiadomo, co go dowozi)")
ok("openWarnSecondsLeft()" in plan,
   "po zasnieciu z otwartym wieczkiem sen jest skracany do chwili ostrzezenia "
   "- to jest jedyne, co dowozi sygnal po skroceniu czuwania")
ok("while (boxIsOpen() && millis()" not in code,
   "stare petle czekania zastapione - inaczej gest bylby ignorowany")
ok("autoTest();" in code and "GEST_TEST" in code, "trzy klikniecia uruchamiaja autotest")
ok("GEST_PORTAL" in code and code.count("startWifiPortal();") >= 2,
   "przytrzymanie otwiera portal WiFi")

# Przycisk musi byc probkowany ZANIM ruszy robota z siecia. Obserwowany
# dopiero w czekajNaZamkniecieIGest() gubil gest wykonany w naturalnym
# momencie ("otwieram wieczko i od razu przytrzymuje"), bo ta funkcja
# startuje po reportEvent() - czyli po kilkunastu sekundach radia.
_setup = cialo("void setup()")
_i_probka = _setup.find("msPrzyciskOd = millis()") if _setup else -1
_i_radio  = _setup.find("wifiConnect()") if _setup else -1
ok(_i_probka >= 0 and (_i_radio < 0 or _i_probka < _i_radio),
   "przycisk probkowany na poczatku wybudzenia, przed robota z siecia")
ok("msPrzyciskOd ? msPrzyciskOd : t0" in code,
   "przytrzymanie liczy sie od chwili wcisniecia, nie od startu petli")
# Klikniecie ma pikniecie od dawna; przytrzymanie musi miec swoje, inaczej
# do konca nie wiadomo, czy pudelko przyjelo gest.
_czek = cialo("static bool dozorKrok()")
ok(_czek and "GEST_PORTAL" in _czek and "buzzerTone" in
   _czek[:_czek.find("dozGest = GEST_PORTAL")],
   "przyjecie przytrzymania potwierdza sie dzwiekiem od razu")

# Punkt dostepowy to najdrozszy tryb pracy - zamkniecie wieczka musi go konczyc.
ap = code[code.find("void startWifiPortal("):]
ap = ap[:ap.find("\n}")]
ok("bylOtwarty" in ap and "zamknietoWieczko" in ap,
   "zamkniecie wieczka konczy parowanie")
ok("bylOtwarty && !boxIsOpen()" in ap,
   "warunek dziala tylko przy przejsciu otwarte -> zamkniete")
ok(re.search(r"if \(!boxIsOpen\(\)\) \{ zamknietoWieczko = true", ap) is not None,
   "stan potwierdzany dwa razy - odbicie styku nie przerywa wpisywania hasla")

# Autotest ma dawac znac po KAZDYM etapie - inaczej przy sklejonym pudelku
# nie wiadomo, czy w ogole ruszyl.
ok("void wynikEtapu" in code, "kazdy etap testu ma wspolne zakonczenie")
# Pikniecia numeruja etapy, zeby przy sklejonym pudelku bylo wiadomo,
# na czym stoimy i czy trzeba zareagowac.
ok("void pikNumer" in code, "etapy numerowane piknieciami")
numery = [int(m) for m in re.findall(r"pikNumer\((\d)\)", code)]
ok(numery == list(range(1, len(numery) + 1)),
   f"numery ida po kolei bez luk: {numery}")
ok(len(numery) == 2,
   f"tylko dwa sygnaly w trakcie: start i koniec czesci z Toba ({len(numery)})")
ok("pikEtapOK" not in code and "pikEtapZle" not in code,
   "brak piknięc po kazdym etapie - wyniki ogląda sie w aplikacji")
ok("void pikBrakSieci" in code and "buzzerTonCicho" in code,
   "jedyny sygnal bledu - brak sieci - jest lagodny (male wypelnienie)")
ok("pikBrakSieci();" in code and code.count("pikBrakSieci();") == 1,
   "i odzywa sie tylko wtedy, gdy wyniku naprawde nie da sie zobaczyc")
etapy = ino.count('wynikEtapu("')
ok(etapy >= 6, f"autotest ma {etapy} etapow")
# Przycisk celowo NIE jest testowany: test odpala sie trzema klknieciami,
# wiec zanim ruszy, przycisk juz sie udowodnil.
ok('wynikEtapu("przycisk"' not in ino,
   "nie sprawdzamy przycisku - jego dzialanie wynika z uruchomienia testu")
_at = ino[ino.find("void autoTest() {"):]
_at = _at[:_at.find("\n}")]
ok(_at.find("pikNumer(1);") < _at.find('wynikEtapu("kontaktron"'),
   "test zaczyna sie piknieciem - to jest zarazem dowod, ze buzzer dziala")
ok(_at.find('wynikEtapu("kontaktron"') < _at.find("pikNumer(2);"),
   "kontaktron jest PIERWSZYM etapem, bo tylko on wymaga Twojego udzialu")
ok(_at.find("pikNumer(2);") < _at.find('wynikEtapu("bateria"'),
   "dwa pikniecia oddzielaja czesc z Toba od samodzielnej")
ok(_at.count('etapTestu("') >= 6,
   "kazdy etap testu melduje sie w logu - inaczej 'przerwalo sie' jest nie do zdiagnozowania")
ok("extendAwake(120000)" in code,
   "zaden etap testu nie moze paść przez bezpiecznik czasowy")
ok("rtcLogWyslanyIdx = 0xFFFF;" in _at,
   "wyniki testu sa wysylane od razu, a nie czekaja na kolejna okazje")
ok('logbookAdd("test:START")' in ino and 'test:KONIEC' in ino,
   "przebieg ma poczatek i koniec, zeby aplikacja wiedziala, co pokazac")
ok("void pikKoniecTestu" in code, "koniec testu ma wlasna sygnature")
ok("pikKoniecTestu" in code.split("void pikNumer")[-1], "rozna od numerow etapow")
ok("esp_deep_sleep_start();" in gs, "faktyczne wejscie w deep sleep")

# Bez tych dwoch linii kontaktron NIE MA JAK obudzic pudelka: rdzen wlacza
# wewnetrzny rezystor 10k do masy, ktory wygrywa z zewnetrznym 100k
# podciagajacym i pin zostaje na ~0,4 V (espressif/esp-idf#12183).
ok("gpio_hold_en(" in gs_code, "podciagniecie kontaktronu zatrzasniete przed snem")
ok("gpio_deep_sleep_hold_en()" in gs_code, "zatrzask aktywny takze w deep sleep")
hold_pos = gs_code.find("gpio_hold_en(")
arm_pos  = gs_code.find("esp_deep_sleep_enable_gpio_wakeup(")
start_pos = gs_code.find("esp_deep_sleep_start()")
ok(arm_pos < hold_pos < start_pos,
   "kolejnosc: uzbrojenie -> zatrzask -> sen (inna nie zadziala)")
ok("gpio_hold_dis(" in code and "gpio_deep_sleep_hold_dis()" in code,
   "zatrzask zwalniany po wybudzeniu, inaczej pin zostaje zamrozony")
si_hold = code.find("gpio_deep_sleep_hold_dis()")
si_cfg  = code.find("configureInputs();")
ok(si_hold >= 0 and si_cfg >= 0 and si_hold < si_cfg,
   "zwolnienie zatrzasku przed configureInputs()")

# ---------- 6b. Alarm: gdzie zapada decyzja o dawce (B1) ----------
# Decyzja "otwarte wieczko = dawka wzieta" jest wydzielona z petli alarmu
# wylacznie po to, zeby dala sie przetestowac. Cala wartosc tego zabiegu
# znika, gdy petla zacznie pytac o pin z pominieciem tej funkcji: naprawa
# B1 wejdzie wtedy w jedno miejsce, a dzialac bedzie drugie.
alarm = cialo("bool runAlarmWindow()")
ok("bool alarmPotwierdzony(" in code,
   "decyzja o potwierdzeniu dawki jest osobna, testowalna funkcja")
ok(alarm.count("alarmPotwierdzony(") == 2,
   f"obie sciezki wyjscia z alarmu pytaja przez nia ({alarm.count('alarmPotwierdzony(')})")
ok("if (boxIsOpen()) { buzzerOff(); return true; }" not in alarm,
   "petla alarmu nie omija funkcji decyzyjnej skrotem do pinu")
ok("const bool byloOtwarteNaStarcie = boxIsOpen();" in alarm,
   "stan wieczka sprzed dzwonienia zapamietany, zanim cokolwiek zapiszczy")
ok(alarm.find("byloOtwarteNaStarcie = boxIsOpen()") < alarm.find("buzzerInit()"),
   "i zapamietany PRZED pierwszym pikiem, nie w trakcie")

# ---------- 6c. Ochrona przed druga dawka bez internetu ----------
# Zgloszenie Kuby z wyjazdu: bez sieci pudelko nie ostrzegalo o powtorce.
# Cala ochrona byla bramkowana rtcTimeValid, ktore ustawia WYLACZNIE NTP.
# Wycinanie galezi z setup() ma wlasna funkcje, bo recznie pomylilem sie
# przy tym TRZY RAZY. Wszystkie nazwy "case WAKE_*" wystepuja rowniez
# w wakeName(), ktore stoi WYZEJ - szukanie od poczatku pliku dawalo raz
# wycinek 61-znakowy, raz 105 000-znakowy, a kontrole na nim przechodzily
# nie sprawdzajac niczego. Teraz kotwiczymy od setup() i sprawdzamy
# rozmiar, wiec kolejna taka pomylka od razu sie zglosi.
def galaz(nazwa, konczy_sie):
    poczatek = ino.find("void setup()")
    i = ino.find(nazwa, poczatek)
    if i < 0: return ""
    j = ino.find(konczy_sie, i)
    return ino[i:j] if j > i else ino[i:]

reed = galaz("case WAKE_REED:", "case WAKE_BUTTON:")
ok(1000 < len(reed) < 20000,
   f"galaz kontaktronu wycieta poprawnie ({len(reed)} znakow)")
ok("void zapiszDawke()" in code,
   "zapis dawki jest osobna funkcja, dzialajaca takze bez zegara")
ok("bool juzDzisBrane()" in code,
   "decyzja 'juz dzis brane' jest osobna, testowalna funkcja")
ok("rtcTakenTs" in cialo("void zapiszDawke()"),
   "zapis dawki odnotowuje CZAS takze wtedy, gdy zegar jest nieznany")
ok("if (rtcTimeValid) setTakenDay(localDayNumber(time(nullptr)));" not in reed,
   "galaz kontaktronu nie bramkuje juz zapisu dawki zegarem")
ok("zapiszDawke();" in reed, "otwarcie odnotowuje dawke bezwarunkowo")
ok(reed.count("juzDzisBrane()") >= 1, "i pyta o powtorke przez wspolna funkcje")
# Bez zegara ostrzezenie to tylko PODEJRZENIE - wolno piknac, ale nie
# wolno wyrzucic otwarcia, bo prawdziwa dawka przepadlaby bez sladu.
_jd = reed[reed.find("if (juzDzisBrane())"):]
_jd = _jd[:_jd.find("\n      }")]
ok("if (rtcTimeValid) {" in _jd,
   "pominiecie zapisu tylko przy WIARYGODNYM zegarze, nie na podejrzenie")
ok("ONE_DOSE_WINDOW_S" in code, "okno podejrzenia jest nazwana stala z config.h")

# ---------- 6d. Alarm nie moze dzwonic w kolko w oknie dopasowania ----------
# Zgloszenie Kuby: "pika 3 raz od 18:30, o 19:30 tez". matchSlot() dopasowuje
# pore leku w oknie +/-MATCH_WINDOW_MIN, czyli dla 20:00 przez trzy godziny.
# Bez znacznika "odzwonione" kazde wybudzenie w tym oknie zaczyna alarm od nowa,
# a bez sieci pudelko budzi sie tam wielokrotnie (ponawianie kolejki).
tim = galaz("case WAKE_TIMER:", "gestPoOtwarciu == GEST_TEST")
ok(1000 < len(tim) < 20000,
   f"galaz timera wycieta poprawnie ({len(tim)} znakow)")
ok("void oznaczAlarmObsluzony(int slot)" in code,
   "istnieje znacznik 'to przypomnienie juz sie odbylo'")
ok("bool alarmJuzObsluzony(int slot)" in code, "i funkcja, ktora go czyta")
ok("alarmJuzObsluzony(slot)" in tim,
   "galaz alarmu sprawdza go PRZED zadzwonieniem - dla TEGO slotu")
# D56: znacznik per przypomnienie, nie per doba. Gdyby wrocil na cala dobe,
# drugie przypomnienie ("przypomnij jeszcze raz o 23:00") zamilkloby na
# zawsze - i to dokladnie wtedy, kiedy jest potrzebne.
ok("rtcAlarmDoneMask" in code, "znacznik jest maska slotow, nie flaga na dobe")
# Odleglosc liczymy w KODZIE, nie w surowym zrodle - inaczej kontrola mierzy
# dlugosc komentarzy zamiast tego, co robi program. To ta sama lekcja co D62:
# tam kontrola zaliczala sie na opisie naprawy stojacym obok niej, tu padala
# przez komentarz dolozony kilka linii wyzej (D67). Ani jedno, ani drugie nie
# jest wlasciwoscia programu.
_tim = strip(tim)
_ret = _tim[_tim.find("rtcAlarmRetries >= MAX_ALARM_RETRIES"):]
ok("oznaczAlarmObsluzony(slot);" in _ret[:700],
   "po wyczerpaniu prob alarm zostawia slad, ze TO przypomnienie juz dzwonilo")
ok("ostatniSlotDoby()" in _ret[:1200],
   "'missed' dopiero po OSTATNIM przypomnieniu doby, nie po pierwszym")
# Kolejnosc, nie samo wystapienie: warunek MUSI stac przed zapisem, inaczej
# "missed" leci zawsze, a ostatniSlotDoby() wisi obok jako ozdoba.
# Ta para pyta o TRESC napisu ("missed", a nie "open"), wiec pracuje na
# surowym zrodle - odleglosci nie mierzy, tylko kolejnosc, wiec komentarz
# dolozony w tym miejscu jej nie rusza.
_ret_zr = tim[tim.find("rtcAlarmRetries >= MAX_ALARM_RETRIES"):]
_i_war = _ret_zr.find("slot == ostatniSlotDoby()")
_i_miss = _ret_zr.find('reportEvent("missed"')
ok(0 <= _i_war < _i_miss, "zapis 'missed' stoi ZA tym warunkiem, nie obok niego")
# I stoi WEWNATRZ tej galezi, a nie za jej zamknieciem. Bez tego warunek
# mogl zostac ozdoba: `if (...) { LOG } else { LOG } reportEvent("missed")`
# przechodzi poprzednia kontrole i wysyla "missed" po KAZDYM przypomnieniu.
_i_else = _ret_zr.find("} else {", _i_war)
ok(0 <= _i_war < _i_miss < _i_else,
   "'missed' stoi WEWNATRZ galezi ostatniego przypomnienia, nie za nia")
# Powiadomienie na telefon idzie odwrotnie niz "missed" - po KAZDYM
# nieodebranym przypomnieniu (wybor Kuby, D67). Wiec musi stac PRZED
# rozgalezieniem na ostatni slot, nie w jednej z jego polowek.
if re.search(r"#\s*define\s+TG_ENABLED\s+1", cfg):
    _i_tg = _ret_zr.find("tgZglosNieodebrane(slot);")
    ok(0 <= _i_tg < _i_war,
       "powiadomienie na telefon leci po KAZDYM nieodebranym przypomnieniu, "
       "nie tylko po ostatnim")
ok('nvsPutU16("almMask"' in ino, "maska przezywa reset - zapisywana w pamieci trwalej")
# Tu szukamy NAPISU, wiec na surowym zrodle - strip() zamienia literaly na "".
_ldm = ino[ino.find("void loadDayMarkers()"):]
ok('prefs.getULong("almDay"' in _ldm[:_ldm.find("\n}")],
   "znacznik przezywa reset - odtwarzany z pamieci trwalej")
ok('prefs.getUShort("almMask"' in _ldm[:_ldm.find("\n}")],
   "maska slotow odtwarzana RAZEM z dniem, nie osobno")

# ---------- 7. Znaczniki dobowe trwale ----------
ok("loadDayMarkers();" in setup_body, "znaczniki dobowe odtwarzane przy starcie")
allowed_fns = ("loadDayMarkers", "setTakenDay", "setRolloverDay", "clearDayMarkers")
def in_allowed(pos):
    for fn in allowed_fns:
        if fn in code_defs:
            start = code_defs[fn]
            end = code.find("\n}", start)
            if start <= pos <= end: return True
    return False
stray = [m.start() for m in re.finditer(r"\brtcTakenDay\s*=[^=]", code)
         if not in_allowed(m.start()) and "RTC_DATA_ATTR" not in code[max(0,m.start()-40):m.start()]]
ok(not stray, f"rtcTakenDay zmieniany wylacznie przez setTakenDay() ({len(stray)} obejsc)")
stray2 = [m.start() for m in re.finditer(r"\brtcRolloverDay\s*=[^=]", code)
          if not in_allowed(m.start()) and "RTC_DATA_ATTR" not in code[max(0,m.start()-45):m.start()]]
ok(not stray2, f"rtcRolloverDay zmieniany wylacznie przez setRolloverDay() ({len(stray2)} obejsc)")
# Znacznik dawki nie tylko MA byc zapisany w pamieci nieulotnej - zapis
# musi jeszcze umiec zawiesc GLOSNO. Do 1.47.1 szly tedy gole
# `prefs.putULong()`, ktorych wyniku nikt nie sprawdzal: nieudany zapis
# `takenDay` znaczy brak ostrzezenia przed druga dawka Warfinu po
# restarcie, a licznik `nvsFail` nawet nie drgal. Trzy klucze, jedna
# droga - `nvsPutU32()` liczy awarie i zapamietuje klucz (D46).
for _kl in ("takenDay", "rollDay", "almDay"):
    ok(f'nvsPutU32("{_kl}"' in ino and f'putULong("{_kl}"' not in ino,
       f"znacznik {_kl} zapisywany sprawdzanym nvsPutU32(), nie golym putULong()")
ok(re.search(r"bool nvsPutU32\(.*?zanotujNvsFail", ino, re.S) is not None,
   "nvsPutU32() melduje nieudany zapis licznikowi awarii")

# Domykanie dob liczy sie od polnocy DOBY LEKOWEJ, nie od polnocy zegara.
# Miedzy polnoca a DAY_START_HOUR te dwie chwile naleza do roznych dob, a
# punkt odniesienia wziety z zegara wskazywal wtedy na dobe, ktora WLASNIE
# TRWA - pudelko zglaszalo "missed" za dzien, w ktorym tabletke wolno bylo
# jeszcze wziac (a po granicy: drugi raz za ten sam dzien). Testy
# sprawdzaja arytmetyke, ten audyt - ze odjecie w ogole tam stoi (B19).
_m_roll = re.search(r"void checkDayRollover\(\)\s*\{(.*?)\n\}", ino, re.S)
if not _m_roll:
    ok(False, "znaleziono checkDayRollover()")
else:
    _ciało = _m_roll.group(1)
    ok("DAY_START_HOUR" in _ciało and "localMinutesOfDay" in _ciało,
       "checkDayRollover() liczy punkt odniesienia od granicy doby lekowej")
    ok(not re.search(r"=\s*now\s*-\s*\(time_t\)localMinutesOfDay\(now\)", _ciało),
       "i NIE od polnocy zegara (miedzy 00:00 a DAY_START_HOUR to inna doba)")

# Harmonogram sklada sie WYLACZNIE z prawdziwych godzin - i to musi byc
# sprawdzone w DWOCH miejscach, bo sa dwie drogi do slotow: `parseSchedule()`
# (pamiec pudelka) i `fetchConfig()` (baza). Pozycja typu "25:00" daje minute
# 1500, a `matchSlot()` liczy wtedy roznice przez polnoc na minus - i taka
# pozycja bije kazda poprawna godzine. Testy sprawdzaja arytmetyke; tu
# sprawdzamy okablowanie, bo `fetchConfig()` nie da sie uruchomic bez sieci
# (lekcja B19: mechanizm mial test, a licznik nie mial jak urosnac).
ok("godzinaPoprawna(item)" in ino,
   "parseSchedule() przepuszcza tylko prawdziwe godziny")
_m_fc = re.search(r"void fetchConfig\(\)\s*\{(.*?)\n  /\* --- Nowa siec", ino, re.S)
ok(_m_fc is not None and "godzinaPoprawna" in _m_fc.group(1),
   "fetchConfig() odsiewa z bazy pozycje, ktore nie sa godzina")
# KONTAKTRON: stan wieczka NIGDZIE nie moze stac na golym digitalRead().
#
# Zgloszenie Kuby: "jak zakrece, pokazuje sie zamkniete, a pozniej otwarte
# i pudelko dostaje zwiechy". Styk drga przy zakrecaniu, wiec jeden odczyt
# klamie - a na nim stoja: stan wysylany do aplikacji ORAZ poziom, na ktory
# uzbrajamy wybudzanie. Ten drugi jest grozniejszy: uzbrojenie na poziom,
# ktory juz jest na pinie, budzi uklad natychmiast po zasnieciu.
#
# Testy sprawdzaja arytmetyke odbic; tu sprawdzamy OKABLOWANIE, bo
# goToSleep() dotyka sprzetu i w tescie nie ruszy (lekcja B19).
ok(re.search(r"bool boxIsOpen\(\)\s*\{[^}]*reedPoziomStabilny", ino, re.S) is not None,
   "boxIsOpen() czyta styk z odbiciem, nie golym digitalRead()")
_m_gts = re.search(r"void goToSleep\(uint32_t seconds\)\s*\{(.*?)\n\}", ino, re.S)
if not _m_gts:
    ok(False, "znaleziono goToSleep()")
else:
    _g = _m_gts.group(1)
    ok("REED_SPOKOJ_MS" in _g and "reedPoziomStabilny" in _g,
       "goToSleep() czeka, az styk sie uspokoi, ZANIM uzbroi wybudzanie")
    ok(not re.search(r"if \(boxIsOpen\(\)\) \{\s*\n\s*/\* Pin jest juz", _g),
       "i nie decyduje o poziomie uzbrojenia jednym odczytem")
# POWOD TWARDEGO RESTARTU MUSI ZOSTAC ZAPISANY.
#
# Pamiec RTC nie przezywa resetu, wiec bez zapisu do NVS nie ma jak
# odroznic "pudelko sie zrestartowalo" od "pudelko zachowalo sie dziwnie".
# A te dwa prowadza w zupelnie rozne strony: brownout to zasilanie, panic
# to blad w programie. Zapis musi isc PRZED reszta rozruchu, bo pozniejsze
# kroki potrafia go przykryc (D96).
ok("void zanotujReset()" in ino, "pudelko umie zanotowac powod restartu")
_m_setup = re.search(r"void setup\(\)\s*\{(.*?)\n  bool juzOstrzezono", ino, re.S)
ok(_m_setup is not None and "zanotujReset()" in _m_setup.group(1),
   "i robi to na poczatku setup(), przy twardym resecie")
ok("esp_reset_reason()" in ino, "powod bierze sie z uk\u0142adu, nie ze zgadywania")
ok('doc["resetPowod"]' in ino and 'doc["resetow"]' in ino,
   "powod i licznik restartow ida do aplikacji")

# STAN WIECZKA W JEDNEJ FUNKCJI CZYTAMY RAZ.
#
# Od 1.47.3 `boxIsOpen()` to POMIAR z odbiciem, a nie jedno `digitalRead()`.
# Dwa wywolania w jednym kroku decyzyjnym to dwa rozne momenty i moga dac
# dwie rozne odpowiedzi. Tak powstal objaw zgloszony przez Kube: pudelko
# wysylalo do bazy "otwarte", a zapisywalo sobie "zglosilem zamkniete" -
# i nikt juz tego nie prostowal, bo ponowienie rusza tylko przy roznicy
# miedzy tymi dwiema wartosciami. Aplikacja zostawala ze stanem sprzed
# minut (D96).
#
# W petlach wielokrotny odczyt jest z definicji poprawny - tam pytamy
# "jak jest TERAZ" - wiec je pomijamy.
_fn = re.compile(r'^[A-Za-z_][\w:<>\*\s]*?\b(\w+)\s*\([^;{]*\)\s*\{', re.M)
_poz = [(m.group(1), m.start()) for m in _fn.finditer(ino)]
_wiele = []
for _i, (_nazwa, _start) in enumerate(_poz):
    _koniec = _poz[_i+1][1] if _i+1 < len(_poz) else len(ino)
    _cialo = ino[_start:_koniec]
    _bez = re.sub(r'/\*.*?\*/', '', _cialo, flags=re.S)
    _bez = re.sub(r'//[^\n]*', '', _bez)
    if re.search(r'\b(while|for)\b', _bez):      # petla: pytamy o "teraz"
        continue
    if len(re.findall(r'\bboxIsOpen\(\)', _bez)) > 1:
        _wiele.append(_nazwa)
ok(not _wiele,
   f"stan wieczka czytany raz na krok decyzyjny (wielokrotnie w: {_wiele})")

# Poza samym odczytem z odbiciem pin kontaktronu wolno czytac WYLACZNIE
# do logu - surowy stan pinu obok stanu wyliczonego jest tam cenny przy
# szukaniu usterki styku. Kazde inne uzycie to decyzja podjeta na jednym
# odczycie, czyli ten sam blad od nowa.
_m_rps = re.search(r"int reedPoziomStabilny\([^)]*\)\s*\{.*?\n\}", ino, re.S)
_poza = ino.replace(_m_rps.group(0), "") if _m_rps else ino
_golne = [l.strip() for l in _poza.splitlines()
          if "digitalRead(PIN_REED)" in l and not l.strip().startswith(("*", "//"))]
_niedozwolone = [l for l in _golne
                 if not re.search(r'(LOG|LOGLN|printf)\s*\(', l)
                 and not l.startswith(("digitalRead(PIN_REED),", '"'))
                 and not re.match(r'^[a-z]?\s*\?\s*"', l)]
ok(not _niedozwolone,
   f"pin kontaktronu czytany wprost tylko do logu ({len(_niedozwolone)} wyjatkow: {_niedozwolone[:2]})")

_m_ls = re.search(r"void loadSchedule\(\)\s*\{(.*?)\n\}", ino, re.S)
ok(_m_ls is not None and "slotCount == 0" in _m_ls.group(1)
   and "DEFAULT_SCHEDULE" in _m_ls.group(1),
   "loadSchedule() przy zerze slotow wraca do DEFAULT_SCHEDULE, nie do ciszy")

# ---------- 8. Makra z config.h faktycznie uzywane ----------
declared = set(re.findall(r"#\s*define\s+(\w+)", cfg))
ignore = {"LOG", "LOGLN", "REED_MODE", "BUTTON_MODE", "PILLBOX_CONFIG_VERSION"}
unused = sorted(d for d in declared - ignore if d not in ino)
warn(bool(unused), f"nieuzywane ustawienia w config.h: {unused}")
ok(True, f"config.h definiuje {len(declared)} ustawien")

# ---------- 9. Spojnosc wartosci ----------
def val(name, src=cfg):
    m = re.search(rf"#\s*define\s+{name}\s+([0-9.]+)", src)
    return float(m.group(1)) if m else None
ok(val("BATT_CUTOFF_V") < val("BATT_SAFE_V") < val("BATT_RECOVER_V"),
   "progi napiecia rosnaco: cutoff < safe < recover")
ok(val("BATT_CRIT_PCT") < val("BATT_WARN_PCT"), "prog krytyczny ponizej ostrzegawczego")
ok(val("RETRY_BASE_S") < val("RETRY_MAX_S"), "backoff ma sens")
ok(val("PORTAL_TIMEOUT_S") * 1000 > val("AWAKE_LIMIT_MS"),
   "portal dluzszy niz bazowy limit czuwania (dlatego limit jest ruchomy)")
ok('"' in re.search(r'#define AP_PASS\s+("[^"]*")', cfg).group(1)
   and len(re.search(r'#define AP_PASS\s+"([^"]*)"', cfg).group(1)) >= 8,
   "haslo punktu dostepowego spelnia wymog WPA2 (min. 8 znakow)")

# ---------- 9b. Granica doby: firmware i aplikacja musza sie zgadzac ----------
app = (pathlib.Path(__file__).parent.parent / "index.html").read_text(encoding="utf-8")
m_fw  = re.search(r"#\s*define\s+DAY_START_HOUR\s+(\d+)", cfg)
m_app = re.search(r"const\s+DAY_START_HOUR\s*=\s*(\d+)", app)
ok(bool(m_fw),  "config.h definiuje DAY_START_HOUR")
ok(bool(m_app), "aplikacja definiuje DAY_START_HOUR")
ok(bool(m_fw and m_app and m_fw.group(1) == m_app.group(1)),
   f"granica doby taka sama po obu stronach (firmware={m_fw and m_fw.group(1)}, "
   f"aplikacja={m_app and m_app.group(1)})")
ok(bool(m_fw and 0 <= int(m_fw.group(1)) <= 6),
   "granica doby w rozsadnym zakresie 0-6 godz.")
# Granica nie moze wpasc w pore brania leku - inaczej dawka wziete tuz przed
# nia i tuz po niej wygladalyby jak dwie rozne doby.
sched = re.search(r'#define DEFAULT_SCHEDULE\s+"([^"]*)"', cfg)
if sched and m_fw:
    hours = [int(h.split(":")[0]) for h in sched.group(1).split("|") if ":" in h]
    ok(all(abs(h - int(m_fw.group(1))) >= 2 for h in hours),
       f"granica doby ({m_fw.group(1)}:00) z dala od pory leku ({sched.group(1)})")

# ---------- 9c. Ostrzeganie o otwartym wieczku ----------
ok(val("OPEN_WARN_FIRST_S") > 0 and val("OPEN_WARN_REPEAT_S") > 0,
   "interwaly ostrzegania o otwartym pudelku sa dodatnie")
ok(val("OPEN_WARN_REPEAT_S") <= val("HOUSEKEEP_MAX_S"),
   "przerwa miedzy sygnalami nie dluzsza niz maksymalny sen")
ok(val("OPEN_WARN_MS") < 2000, "sygnal jest krotki, a nie syrena")
ok("trackBoxOpen()" in code and code.index("trackBoxOpen()") < code.index("switch (wakeReason)"),
   "trackBoxOpen wolane przed rozgalezieniem na powod wybudzenia")
ok("WAKE_CLOSED" in code and "rtcArmedForClose" in code,
   "zamkniecie wieczka ma wlasny powod wybudzenia (nie udaje przycisku)")
ok(code.count("rtcArmedForClose = false") >= 2,
   "flaga czekania na zamkniecie jest kasowana, a nie tylko ustawiana")
ok('doc["boxOpen"]' in ino, "status wysylany do aplikacji zawiera stan wieczka")
# Bez tego warunku aplikacja nie dowiadywala sie o ZAMKNIECIU wieczka po
# zwyklym otwarciu na lek - baner "otwarte" wisial godzinami.
ok("rtcOpenReported != boxIsOpen()" in code,
   "rozjazd miedzy prawda a obrazem w aplikacji wymusza wyslanie statusu")
# Stan zapamietujemy z chwili WYSYLKI (stanWyslany), nie z chwili zapisu -
# wieczko mogloby sie w miedzyczasie ruszyc i zapisalibysmy nieprawde.
# Od D113 pomiar moze przyjsc z zewnatrz (jeden na meldunek), ale zasada
# zostaje ta sama: zapamietujemy DOKLADNIE to, co poszlo do bazy.
ok("const bool stanWyslany = (stanWieczka < 0) ? boxIsOpen() : (stanWieczka != 0);" in push
   and "rtcOpenReported = stanWyslany;" in push,
   "pushStatus zapamietuje dokladnie ten stan, ktory poszedl do bazy")
warn(val("OPEN_WARN_MAX") * val("OPEN_WARN_REPEAT_S") > 24 * 3600,
     "pudelko moze pikac dluzej niz dobe - rozwaz mniejszy OPEN_WARN_MAX")

# ---------- 9d. Wskaznik baterii ----------
ok("BATT_CURVE" in ino and "battPercentFromCurve" in ino,
   "procent liczony z krzywej LiPo, a nie z prostej")
ok("(realBatteryVoltage - 3.3) / (4.2 - 3.3)" not in ino,
   "stare liniowe przeliczanie usuniete")
# Blok pomiaru napiecia: zakaz zmian ZNIESIONY przez Kube 2026-08-05
# (patrz decyzje/cofniete.md). Wolno go modyfikowac.
#
# Zostaje jednak TRIPWIRE zamiast zakazu: zmiana nie wywala audytu, ale zglasza
# sie jako uwaga. Powod - te liczby byly kalibrowane na sprzecie, wiec zmiana
# przypadkowa i zmiana swiadoma wygladaja w diffie identycznie. Uwaga kosztuje
# sekunde uwagi, a odroznia jedno od drugiego.
for frag in ["CALIBRATION_FACTOR = 0.921", "(rawValue / 4095.0) * 3.3",
             "pinVoltage * 2.0", "rawBatteryVoltage * CALIBRATION_FACTOR"]:
    warn(frag not in ino,
         f"zmieniony blok pomiaru napiecia: {frag} - swiadomie? (wolno, patrz decyzje/cofniete.md)")
ok(val("BATT_STEP_DOWN") > val("BATT_STEP_UP"),
   "wskazanie schodzi szybciej niz rosnie")
ok(val("BATT_STEP_UP") >= 1,
   "dopuszczony ruch w gore, zeby chwilowe zaklocenie samo sie zagoilo")
# Tabela musi byc uporzadkowana malejaco po napieciu - inaczej interpolacja klamie.
curve = re.findall(r"\{\s*(\d\.\d+)f\s*,\s*(\d+)\s*\}", ino)
volts = [float(a) for a, _ in curve]
pcts  = [int(b) for _, b in curve]
ok(len(curve) >= 10, f"krzywa ma {len(curve)} punktow")
ok(volts == sorted(volts, reverse=True), "punkty krzywej uporzadkowane malejaco po napieciu")
ok(pcts == sorted(pcts, reverse=True), "procenty tez maleja razem z napieciem")
ok(pcts and pcts[0] == 100 and pcts[-1] == 0, "krzywa zaczyna sie od 100% i konczy na 0%")

# ---------- 9b. Czy to sie W OGOLE wgra z Arduino IDE ----------
#
# Arduino IDE dopisuje prototypy wszystkich funkcji i wstawia je TUZ PRZED
# PIERWSZA DEFINICJA FUNKCJI w pliku. Typ wlasny uzyty w SYGNATURZE, ale
# zadeklarowany nizej niz ten punkt, daje przy wgrywaniu:
#     error: 'WakeReason' was not declared in this scope
# w miejscu, ktore wyglada na zupelnie poprawne.
#
# TO ZATRZYMALO PROJEKT NA MIESIAC. Naprawa B5 dolozyla nvsPutStr() na
# gorze pliku i przesunela punkt wstawiania prototypow ponad `enum
# WakeReason`. Od 1.23.0 do 1.28.0 zadna wersja nie dala sie wgrac, a
# kompilacja jako .cpp (D17) omija ten etap i przez caly czas meldowala
# sukces. Kuba zostal z firmware 1.22.0 w pudelku - nie dlatego, ze nie
# probowal, tylko dlatego, ze sie nie dalo.
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from proto_arduino import pierwsza_funkcja          # noqa: E402

_test_ino = (pathlib.Path(__file__).parent.parent / "firmware" / "PillBoxTest"
             / "PillBoxTest.ino").read_text(encoding="utf-8")

for nazwa, zrodlo in (("PillBox.ino", ino), ("PillBoxTest.ino", _test_ino)):
    granica = pierwsza_funkcja(zrodlo)
    ok(granica is not None, f"{nazwa} - znaleziono pierwsza definicje funkcji")
    if granica is None:
        continue
    linie = zrodlo.split("\n")
    # Typy wlasne zadeklarowane w tym pliku, z numerem linii.
    typy = {m.group(2): i + 1
            for i, l in enumerate(linie)
            for m in [re.match(r"^(enum|struct)\s+(\w+)", l)] if m}
    # Ktore z nich pojawiaja sie w SYGNATURZE jakiejkolwiek funkcji - bo
    # tylko takie trafiaja do wygenerowanych prototypow.
    for typ, gdzie in sorted(typy.items()):
        w_sygnaturze = re.search(
            r"^[A-Za-z_][\w \*&]*\**\w+\([^;{]*\b" + typ + r"\b[^;{]*\)\s*\{",
            zrodlo, re.M) or re.search(r"^" + typ + r"\s+\w+\([^;{]*\)\s*\{", zrodlo, re.M)
        if not w_sygnaturze:
            continue
        ok(gdzie < granica,
           f"{nazwa}: typ '{typ}' (linia {gdzie}) zadeklarowany przed pierwsza "
           f"funkcja (linia {granica}) - inaczej Arduino IDE nie wgra szkicu")

# ---------- 9c. Zagniezdzone prefs.begin() (B22) ----------
#
# Preferences to JEDEN globalny obiekt z JEDNYM uchwytem:
#     bool begin(...) { if (_started) return false; ... }
#     void end()      { nvs_close(_handle); _started = false; }
# begin() na juz otwartym uchwycie nic nie robi, ale end() zagniezdzonego
# wywolania ZAMYKA uchwyt funkcji nadrzednej - i wszystko, co ta funkcja
# zapisze pozniej, przepada.
#
# Tak zginela CALA czarna skrzynka: logbookAdd() wolalo queueCount()
# w argumentach snprintf, w srodku wlasnego bloku. Kazdy zapis po tym
# zawodzil, przy kazdym wybudzeniu, a pushStatus() nadpisywal historie
# w bazie pusta tablica.
_funkcje = {}          # nazwa -> (poczatek, koniec) w liniach
_def = re.compile(r'^[A-Za-z_][A-Za-z0-9_:<>, \*&]*?[ \*&]([A-Za-z_][A-Za-z0-9_]*)\s*\([^;]*\)\s*\{')
_linie = ino.split("\n")
_biezaca = None
for _i, _l in enumerate(_linie):
    _m = _def.match(_l)
    if _m:
        if _biezaca:
            _funkcje[_biezaca][1] = _i
        _biezaca = _m.group(1)
        _funkcje.setdefault(_biezaca, [_i, len(_linie)])
if _biezaca:
    _funkcje[_biezaca][1] = len(_linie)

def _bez_komentarzy(linie):
    """Zwraca linie z wyciętymi komentarzami /* */ i //.
       Nazwa funkcji wymieniona w komentarzu nie jest jej wywolaniem -
       bez tego kontrola nizej podnosi falszywy alarm na wlasnym opisie."""
    out, w_bloku = [], False
    for l in linie:
        buf, i = [], 0
        while i < len(l):
            if w_bloku:
                k = l.find("*/", i)
                if k < 0:
                    i = len(l)
                else:
                    w_bloku = False
                    i = k + 2
            elif l.startswith("/*", i):
                w_bloku = True
                i += 2
            elif l.startswith("//", i):
                break
            else:
                buf.append(l[i])
                i += 1
        out.append("".join(buf))
    return out


def _cialo(nazwa):
    a, b = _funkcje[nazwa]
    return _linie[a:b]

# Ktore funkcje otwieraja prefs - wprost albo przez inna taka funkcje.
_kod = {n: _bez_komentarzy(_cialo(n)) for n in _funkcje}

_otwiera = {n for n in _funkcje if any("prefs.begin(" in l for l in _kod[n])}
for _ in range(6):                       # domkniecie przechodnie
    _nowe = {n for n in _funkcje
             if any(re.search(r'\b' + f + r'\s*\(', l)
                    for l in _kod[n] for f in _otwiera if f != n)}
    if _nowe <= _otwiera:
        break
    _otwiera |= _nowe

_zagniezdzenia = []
for _n in sorted(_funkcje):
    _otwarty = False
    for _off, _goly in enumerate(_kod[_n]):
        if "prefs.begin(" in _goly:
            _otwarty = True
            continue
        if "prefs.end()" in _goly:
            _otwarty = False
            continue
        if not _otwarty:
            continue
        for _f in _otwiera:
            if _f != _n and re.search(r'\b' + _f + r'\s*\(', _goly):
                _zagniezdzenia.append(
                    f"{_n}() linia {_funkcje[_n][0] + _off + 1} wola {_f}(), "
                    f"ktore samo otwiera prefs")
ok(not _zagniezdzenia,
   "zaden blok prefs.begin()...end() nie wola funkcji otwierajacej prefs "
   f"(inaczej zapisy po niej przepadaja - B22){'; ' + '; '.join(_zagniezdzenia) if _zagniezdzenia else ''}")

# ---------- 9d. Wynik queuePush() nie moze byc ignorowany (B24) ----------
#
# queuePush() zwraca false, gdy zapis do NVS nie przeszedl - tresc nie
# zostaje wtedy NIGDZIE. reportEvent() ignorowal ten wynik i mimo to gral
# beepQueued(), czyli "mam to u siebie, wysle pozniej". Kuba slyszal to
# potwierdzenie codziennie przez caly wyjazd; dawek nie bylo.
#
# Sygnal dzwiekowy jest jedynym, co pudelko mowi bez internetu. Jesli
# klamie, nie ma zadnego innego sposobu, zeby sie o tym dowiedziec.
_rep = cialo("void reportEvent(const char* type, int slot)")
ok(bool(_rep), "znaleziono cialo reportEvent()")
if _rep:
    ok(not re.search(r"^\s*queuePush\(", _rep, re.M),
       "reportEvent() nie wyrzuca wyniku queuePush() do kosza (B24)")
    ok(re.search(r"(bool|auto)\s+\w+\s*=\s*queuePush\(", _rep) is not None,
       "reportEvent() zapamietuje, czy zapis do pamieci sie udal")
    _po = _rep[_rep.find("queuePush("):]
    ok("beepQueued()" in _po and re.search(r"if\s*\(\s*!\s*\w+\s*\)", _po) is not None,
       "i dzwiek zalezy od tego wyniku, a nie gra bezwarunkowo")

# ---------- 9b. Droga powrotu do sieci ----------
# Lista sieci NIE MOZE odcinac poswiadczen zapamietanych przez sterownik.
# Tak pudelko laczylo sie przez cale miesiace i to jest jedyna droga
# powrotu, gdy lista zawiera bledny wpis. Pierwsza wersja wifiConnect()
# probowala jej wylacznie przy PUSTEJ liscie - i jeden zly wpis odcinal
# pudelko calkiem, a aplikacja pokazywala stan zamrozony bez slowa
# wyjasnienia. Ta kontrola pilnuje, zeby to nie wrocilo.
_wc = cialo("bool wifiConnect()")
if _wc:
    _puste = list(re.finditer(r'wifiSprobuj\(\s*""\s*,\s*""', _wc))
    ok(bool(_puste),
       "wifiConnect() probuje poswiadczen zapamietanych przez sterownik")
    if _puste:
        # OSTATNIE wywolanie to deska ratunku i ono ma zostac tam, gdzie
        # bylo: PO petli po liscie i warunkowane niepowodzeniem, a nie
        # pustoscia listy. Bierzemy ostatnie, bo od D112 moze stac wyzej
        # takze proba "zacznij od tego, co zadzialalo ostatnio".
        _przed = _wc[:_puste[-1].start()]
        ok(re.search(r"if\s*\(\s*!\s*ok\b", _przed) is not None,
           "i robi to po nieudanych probach z listy, a nie tylko przy pustej liscie")
        ok("for (" in _przed,
           "czyli dopiero po przejrzeniu calej listy sieci")
    # ...a proba NA POCZATKU (D112) jest dozwolona WYLACZNIE wtedy, gdy
    # wiemy, ze poswiadczenia sterownika zadzialaly ostatnio. Bez tego
    # warunku byloby to ciche wylaczenie listy sieci.
    if len(_puste) > 1:
        ok("netSkadZnany() == NET_STEROWNIK" in _wc[:_puste[0].start()],
           "skrot na poczatku dziala tylko po POTWIERDZONYM sukcesie tej drogi")
    # I zapamietujemy wynik - inaczej skrot nigdy sie nie wlaczy.
    ok("netSkadZapamietaj(skad)" in _wc,
       "zapamietujemy, ktora droga zadzialala - i mowimy o tym aplikacji")
    # ...I PRZEZ RESTART, bo kazda aktualizacja konczy sie restartem, a ten
    # kasuje pamiec RTC. Bez tego pierwsze otwarcie po kazdej aktualizacji
    # znowu kosztowaloby ~30 s. Prosba Kuby wprost: "pierwsze otwarcie po
    # aktualizacji poprawiamy" (D114).
    def _surowe(naglowek):
        i = ino.find(naglowek + " {")
        if i < 0: return ""
        r = ino[i:]; k = r.find("\n}")
        return r[:k] if k > 0 else r
    _zap = _surowe("static void netSkadZapamietaj(uint8_t skad)")
    ok(bool(_zap) and 'nvsPutU8("netSkad"' in _zap,
       "droga do sieci przezywa restart, nie tylko deep sleep")
    ok(bool(_zap) and "skad == rtcNetSkad) return" in _zap,
       "a zapis do flasha idzie WYLACZNIE przy zmianie wartosci")
    _zna = _surowe("static uint8_t netSkadZnany()")
    ok(bool(_zna) and 'prefs.getUChar("netSkad"' in _zna
       and "netSkadSprawdzony" in _zna,
       "po restarcie czytamy ja z pamieci trwalej, i tylko raz na wybudzenie")
else:
    ok(False, "nie znaleziono wifiConnect() do sprawdzenia")

# ---------- 9b. Aktualizacja przez WiFi i haslo urzadzenia (D59) ----------
# Tego nie sprawdzi zadna czysta funkcja: chodzi o KOLEJNOSC i o to, skad
# co jest wolane. Kazda z ponizszych kontroli pilnuje zdania, ktorego
# zlamanie konczy sie pudelkiem odcietym od bazy albo dawka Warfinu
# przegrywajaca z wygoda.

# Haslo do logowania NIE moze isc wprost z config.h. Binarka budowana przez
# automat ma tam placeholder, wiec pominiecie pamieci trwalej znaczy
# "po pierwszej aktualizacji pudelko sie nie zaloguje".
# Ciala szukamy w SUROWYM zrodle, nie w `code`. strip() zamienia napisy na
# puste, a przy okazji rozjezdza sie na "https://" (dwa ukosniki wygladaja
# jak komentarz) - wiec kontrola dotykajaca tresci napisow musi omijac go
# bokiem. Komentarze usuwamy sami, zeby wzmianka w opisie nie liczyla sie
# jako kod.
def cialo_surowe(naglowek):
    i = ino.find(naglowek + " {")
    if i < 0: return ""
    reszta = ino[i:]
    k = reszta.find("\n}")
    tresc = reszta[:k] if k > 0 else reszta
    tresc = re.sub(r"/\*.*?\*/", "", tresc, flags=re.S)
    return re.sub(r"//[^\n]*", "", tresc)

_sign = cialo_surowe("bool firebaseSignIn()")
if _sign:
    ok('req["password"] = haslo' in _sign,
       "firebaseSignIn() loguje sie haslem z hasloDoLogowania(), nie wprost z config.h")
    ok("DEVICE_PASSWORD" not in _sign,
       "i nie siega po DEVICE_PASSWORD z pominieciem pamieci trwalej")
    # Utrwalenie PO udanym logowaniu, nie przed - inaczej bledne haslo
    # zapisaloby sie na stale i przykrylo to poprawne z config.h.
    _idx_tok = _sign.find("idToken = res")
    _idx_utrwal = _sign.find("hasloUtrwal(")
    ok(_idx_tok >= 0 and _idx_utrwal > _idx_tok,
       "haslo utrwala sie dopiero PO udanym logowaniu, nie przed proba")
else:
    ok(False, "nie znaleziono firebaseSignIn() do sprawdzenia")

# Zapis hasla musi byc potwierdzony odczytem. Od tej jednej wartosci zalezy
# zgoda na wgranie binarki, ktora hasla nie zna (D46, D47 - NVS potrafi
# zawiesc po cichu).
_utrwal = cialo("bool hasloUtrwal(const String& h)")
if _utrwal:
    ok("prefs.getString" in _utrwal and "kontrola" in _utrwal,
       "hasloUtrwal() sprawdza zapis odczytem zwrotnym, nie ufa samemu putString")
else:
    ok(False, "nie znaleziono hasloUtrwal() do sprawdzenia")

# Aktualizacja rusza WYLACZNIE z goToSleep(), czyli po tym, jak pudelko
# zrobilo wszystko, po co wstalo. Wywolanie z fetchConfig() albo z obslugi
# kontaktronu wcisnelo by ~minute radia miedzy otwarcie wieczka a zapis
# dawki - dokladnie tam, gdzie nie wolno.
# Definicja tez pasuje do wzorca, wiec odejmujemy ja po prefiksie "void ",
# a nie po samej pozycji - te roznia sie o dlugosc typu zwracanego i takie
# porownanie cicho przepuszczalo dodatkowe wywolania.
_wolania = [m.start() for m in re.finditer(r"\botaSprobuj\s*\(", code)
            if not code[:m.start()].rstrip().endswith("void")]
_sleep = cialo("void goToSleep(uint32_t seconds)")
ok(len(_wolania) == 1,
   "otaSprobuj() wolane z dokladnie jednego miejsca (nie rozsypane po sciezkach)")
if _sleep:
    ok("otaSprobuj();" in _sleep,
       "i tym miejscem jest goToSleep() - po zapisie dawki i wyslaniu statusu")
    # Potwierdzenie dzialajacej wersji musi poprzedzac probe nowej: dojscie
    # tutaj jest wlasnie dowodem, ze biezacy program nie wysypuje sie.
    _p, _s = _sleep.find("otaPotwierdzDzialanie()"), _sleep.find("otaSprobuj()")
    ok(_p >= 0 and _s > _p,
       "otaPotwierdzDzialanie() idzie PRZED otaSprobuj() (inaczej dobra wersja by sie cofala)")
    # Radio musi jeszcze zyc - wifiOff() przed OTA zabraloby polaczenie.
    ok(_sleep.find("wifiOff()") > _s,
       "aktualizacja dostaje jeszcze wlaczone radio (wifiOff() dopiero po niej)")
else:
    ok(False, "nie znaleziono goToSleep() do sprawdzenia")

# fetchConfig() ma tylko PODNIESC flage, nigdy pobierac.
_fc = cialo("void fetchConfig()")
if _fc:
    ok("otaSprobuj(" not in _fc,
       "fetchConfig() nie pobiera programu - tylko zapamietuje prosbe")

# Suma kontrolna musi trafic do Update: bez niej uszkodzony albo podmieniony
# plik zostalby przyjety i przelaczony jako nowy program.
_wgraj_raw = cialo_surowe("bool otaWgraj(const String& md5, uint32_t rozmiar)")
# HTTP/1.0 przy pobieraniu programu. W HTTP/1.1 serwer moze odpowiedziec
# "chunked", ktorego zapis firmware nie obsluguje - getSize() zwraca wtedy
# -1 i pobranie konczy sie, zanim ruszy. Tak samo robi oficjalny mechanizm
# aktualizacji w bibliotece ESP32.
ok("useHTTP10(true)" in _wgraj_raw,
   "pobieranie programu idzie po HTTP/1.0 (chunked psuje zapis firmware)")
# Dlugosc bierzemy z OPISU, nie z naglowka - brak Content-Length nie moze
# byc powodem odmowy.
ok("len > 0 &&" in _wgraj_raw,
   "brak Content-Length nie przerywa pobierania (dlugosc znamy z opisu)")

# HTTPClient::setTimeout() bierze uint16_t (rdzen 3.3.11, HTTPClient.h:217).
# Wieksza liczba NIE jest bledem kompilacji - obcina sie po cichu (90000 ->
# 24464 ms), wiec zrodlo zapowiada limit, ktorego program nie ma. Sprawdzamy
# kazde wywolanie w firmware, nie tylko to przy aktualizacji.
_zle_limity = []
for _arg in re.findall(r"\bhttp\.setTimeout\(\s*([A-Za-z_0-9]+)\s*\)", ino):
    _val = None
    if _arg.isdigit():
        _val = int(_arg)
    else:
        _d = re.search(rf"#\s*define\s+{_arg}\s+(\d+)", cfg)
        if _d:
            _val = int(_d.group(1))
    if _val is not None and _val > 65535:
        _zle_limity.append(f"{_arg}={_val}")
ok(not _zle_limity,
   "limity http.setTimeout() mieszcza sie w uint16_t (inaczej obcinaja sie po cichu)"
   + (" - za duze: " + ", ".join(_zle_limity) if _zle_limity else ""))

_wgraj = cialo("bool otaWgraj(const String& md5, uint32_t rozmiar)")
if _wgraj:
    ok("Update.setMD5(" in _wgraj,
       "otaWgraj() podaje ESP32 sume kontrolna do sprawdzenia przy zapisie")
    ok("Update.abort()" in _wgraj,
       "i porzuca niedokonczony zapis, zamiast zostawiac polowe programu")
else:
    ok(False, "nie znaleziono otaWgraj() do sprawdzenia")

# Proba liczy sie PRZED pobraniem. Gdyby licznik rosl dopiero po
# niepowodzeniu, aktualizacja wieszajaca pudelko nie podniosla by go nigdy.
_sprobuj = cialo("void otaSprobuj()")
if _sprobuj:
    _zanotuj, _wgrajw = _sprobuj.find("otaZanotujProbe(teraz)"), _sprobuj.find("otaWgraj(")
    ok(_zanotuj >= 0 and _wgrajw > _zanotuj,
       "proba zapisuje sie PRZED pobraniem, nie po nim")

    # Kazde wyjscie MUSI zostawic powod. "Nie podalo powodu" jest najgorsza
    # odpowiedzia dla kogos, kto stoi nad pudelkiem i czeka - a wlasnie to
    # zobaczyl Kuba, gdy brak sieci przy zasypianiu konczyl sie cichym
    # `return`. Jedyne dozwolone ciche wyjscie to brak zlecenia: wtedy
    # aplikacja o nic nie prosila i nie ma o czym meldowac.
    _ciche = []
    for _m in re.finditer(r"^\s*(?:if\s*\([^)]*\)\s*)?return\s*;", _sprobuj, re.M):
        _przed = _sprobuj[:_m.start()]
        _linia = _sprobuj[_m.start():_m.end()]
        if "rtcOtaProsba" in _linia: continue          # brak zlecenia - wolno
        _blok = _przed[_przed.rfind("\n\n"):]
        # Powod moze byc ustawiony wprost (rtcOtaMsg) albo wyslany przez
        # otaZglos(), ktory melduje stan ustawiony kilka linii wyzej.
        if "rtcOtaMsg" not in _blok and "otaZglos()" not in _blok:
            _ciche.append(_linia.strip())
    ok(not _ciche,
       "kazde wyjscie z otaSprobuj() zostawia powod dla aplikacji"
       + (f" — CICHE: {_ciche}" if _ciche else ""))

# Slyszalne potwierdzenie udanej aktualizacji. Bez niego jedynym sladem
# jest liczba w aplikacji, ktora przychodzi z opoznieniem i nie mowi, czy
# program naprawde wstal, czy tylko sie zapisal.
_potw = cialo("void otaPotwierdzDzialanie()")
if _potw:
    ok("beepNowaWersja()" in _potw,
       "udana aktualizacja odzywa sie dzwiekiem, a nie tylko liczba w aplikacji")
    # Suma zapisana bez wersji, dla ktorej obowiazuje, przezyje wgranie
    # kablem i zacznie klamac: aplikacja porowna ja z nowym plikiem
    # i w kolko bedzie proponowac wersje, ktora juz jest wgrana.
# Tresc napisow czytamy z surowego zrodla - strip() zamienia je na puste.
_potw_raw = cialo_surowe("void otaPotwierdzDzialanie()")
ok('nvsPutStr("otaFw"' in _potw_raw,
   "suma zapisuje sie razem z wersja, dla ktorej obowiazuje")

# Udana aktualizacja nie moze blokowac nastepnej. Doba przerwy istnieje
# przeciwko petli NIEUDANYCH prob; zostawiony po sukcesie znacznik czasu
# byl kara za wygrana - i tak to wygladalo na ekranie u Kuby.
ok('prefs.remove("otaTs")' in _potw_raw,
   "udana aktualizacja kasuje znacznik ostatniej proby, nie blokuje nastepnej")

# ...i nie wolno jej wyslac, gdy dotyczy innego programu.
# Jedno zrodlo prawdy dla obu stron. Wczesniej `pushStatus()` mialo wlasna
# kopie warunku, a `otaDecyzja()` czytala sume wprost z pamieci - i wychodzily
# z tego dwie rozne prawdy naraz: aplikacji pudelko meldowalo "nie znam
# wlasnej sumy", a samo sobie liczylo po sumie programu, ktorego juz nie ma.
_suma_raw = cialo_surowe("String otaSumaWgranej()")
ok('otaSumaZPamieci("otaFw")' in _suma_raw and "FW_VERSION" in _suma_raw,
   "otaSumaWgranej() oddaje sume tylko wtedy, gdy powstala dla biezacej wersji")

_st_raw = cialo_surowe("bool pushStatus(int stanWieczka)")
ok("otaSumaWgranej()" in _st_raw,
   "status bierze sume z otaSumaWgranej(), nie z wlasnej kopii warunku")

_spr_raw = cialo_surowe("void otaSprobuj()")
ok("otaSumaWgranej()" in _spr_raw and 'otaSumaZPamieci("otaMd5")' not in _spr_raw,
   "decyzja o OTA opiera sie na tym samym zrodle co status")

# Nieudana proba MUSI zostawic pomiar, nie tylko powod. "Naglowek -1" rozstrzyga
# hipoteze o odpowiedzi porcjowej, a wolny RAM - o braku pamieci. Bez tych
# dwoch liczb kazde kolejne dochodzenie zaczyna sie od zgadywania.
# Zlecenie czytamy JESZCZE RAZ tuz przed proba. Poleganie na tym, co
# `fetchConfig()` widzialo na poczatku wybudzenia, gubilo kazde zlecenie
# zlozone w trakcie - a ekran oskarzal wtedy pudelko o awarie.
# Backoff musi byc podnoszony na KAZDEJ sciezce wybudzenia, nie tylko przy
# otwarciu wieczka. Gdy rosl wylacznie w reportEvent(), wybudzenie z timera
# bez sieci w kolko liczylo 15 minut - i zjadalo bateria w dwa dni.
_gts_kol = cialo("void goToSleep(uint32_t seconds)")
ok(_gts_kol and "kolejnePrzesuniecie(" in _gts_kol,
   "backoff rozrzedza sie w goToSleep(), czyli na kazdej sciezce wybudzenia")
ok(len(re.findall(r"rtcRetryCount\s*\+\+", code)) == 0,
   "i nigdzie indziej licznik ponowien nie rosnie (jedno wybudzenie = jeden krok)")

ok("otaZlecenieWBazie(" in _spr_raw,
   "otaSprobuj() dopytuje baze o zlecenie, zamiast ufac pamieci sprzed wybudzenia")

# Skan sieci zabiera radio na kilka sekund i potrafi zerwac polaczenie, wiec
# obowiazuje go ta sama zasada co aktualizacje (zasada 11): wolno mu ruszyc
# dopiero z goToSleep(), czyli po zapisie dawki i wyslaniu statusu. Wywolanie
# z fetchConfig() albo z obslugi kontaktronu wcisneloby go miedzy otwarcie
# wieczka a zapis dawki Warfinu.
ok(len(re.findall(r"^\s*skanujSieci\(\);", code, re.M)) == 1,
   "skanujSieci() wolane z dokladnie jednego miejsca")
_gts = cialo("void goToSleep(uint32_t seconds)")
ok(_gts and "skanujSieci()" in _gts,
   "i tym miejscem jest goToSleep() - po zapisie dawki, nie w trakcie")
# Zlecenie kasujemy dopiero po potwierdzonym zapisie listy (zasada 6):
# skasowane wczesniej znikaloby bez sladu przy zerwanej sieci.
# cialo_surowe(), nie cialo(): sprawdzamy TRESC literalow ("PUT", "DELETE"),
# a strip() literaly zjada - kontrola szukalaby tekstu, ktorego juz nie ma.
_skan = cialo_surowe("void skanujSieci()")
if _skan:
    _put = _skan.find('rtdbSend("PUT"')
    _del = _skan.find('rtdbSend("DELETE"')
    ok(_put >= 0 and _del > _put and "code == 200" in _skan,
       "zlecenie skanu kasuje sie dopiero po potwierdzonym zapisie listy")
else:
    ok(False, "nie znaleziono skanujSieci() do sprawdzenia")

# Koncowy meldunek wybudzenia MUSI czytac takze ustawienia. Powtorne otwarcie
# wieczka w ciagu doby i odfiltrowane drgniecie styku omijaja reportEvent(),
# czyli jedyne inne miejsce z fetchConfig() na tej sciezce - pudelko
# aktualizowalo wtedy lastSeen, a zlecenia nie widzialo nigdy.
# Komentarze wycinamy, bo nazwa `fetchConfig()` pada kilka razy we WLASNYM
# opisie tej naprawy - bez tego kontrola zaliczylaby sie na samym komentarzu.
# `code` tu nie posluzy: strip() zjada literaly, a kotwica jest tekstem w logu.
_i = ino.find("wysylam stan koncowy")
_blok_konc = ("\n".join(_bez_komentarzy(ino[_i:ino.find("planNextSleep", _i)].split("\n")))
              if _i >= 0 else "")
ok(_blok_konc and "fetchConfig()" in _blok_konc and "pushStatus(stanKoncowy)" in _blok_konc,
   "koncowy meldunek czyta ustawienia, a nie tylko melduje stan wieczka")

ok("ota:naglowek" in _spr_raw and "getFreeHeap" in _spr_raw,
   "nieudana aktualizacja zostawia POMIAR (naglowek + wolny RAM), nie sam powod")
ok("rtcOtaNagl" in cialo_surowe("bool otaWgraj(const String& md5, uint32_t rozmiar)"),
   "i ten pomiar bierze sie z prawdziwej odpowiedzi serwera")

# Podzial pamieci musi zapowiadac OTA - na huge_app nie ma dokad pisac.
ok("with OTA" in ino[:3000],
   "naglowek szkicu zapowiada podzial pamieci z druga partycja programu")

# ---------- 9j. Powiadomienia na telefon - bot Telegram (D67) ----------
if re.search(r"#\s*define\s+TG_ENABLED\s+1", cfg):
    # Ta sama zasada 11 co przy aktualizacji i skanie sieci: radio wolno
    # zabrac dopiero z goToSleep(), czyli po zapisie dawki i wyslaniu
    # statusu. Wywolanie z obslugi kontaktronu wcisneloby uzgodnienie TLS
    # miedzy otwarcie wieczka a zapis dawki Warfinu.
    ok(len(re.findall(r"^\s*tgWyslijZalegle\(\);", code, re.M)) == 1,
       "tgWyslijZalegle() wolane z dokladnie jednego miejsca")
    ok(_gts and "tgWyslijZalegle()" in _gts,
       "i tym miejscem jest goToSleep() - po zapisie dawki, nie w trakcie")
    # KOLEJNOSC W GOTOSLEEP. Skan potrafi zerwac lacze, a udana aktualizacja
    # konczy sie restartem - wiadomosc puszczona za nimi nie poszlaby wcale.
    if _gts:
        _i_tg   = _gts.find("tgWyslijZalegle()")
        _i_skan = _gts.find("skanujSieci()")
        _i_ota  = _gts.find("otaSprobuj()")
        ok(0 <= _i_tg < _i_skan and _i_tg < _i_ota,
           "powiadomienie idzie PRZED skanem sieci i przed aktualizacja")

    _tgw = cialo_surowe("void tgWyslijZalegle()")
    # Pusta skrzynka nie moze kosztowac ani miliampera: wyjscie na TG_NIC
    # musi stac PRZED jakimkolwiek wifiConnect().
    if _tgw:
        _i_nic  = _tgw.find("d == TG_NIC")
        _i_wifi = _tgw.find("wifiConnect()")
        ok(0 <= _i_nic < _i_wifi,
           "pusta skrzynka wychodzi PRZED wlaczeniem radia")
        # Zasada 6: znacznik zdejmujemy dopiero po potwierdzonej wysylce.
        # Kasowanie przed proba gubiloby powiadomienie przy kazdym bledzie
        # sieci - a to jest jedyna droga, ktora ma dzialac bez telefonu.
        ok("if (tgWyslijTekst(" in _tgw and "rtcTgSlot   = -1;" in _tgw,
           "znacznik przypomnienia kasuje sie dopiero po udanej wysylce")
        ok("rtcTgBattZgloszona = true;" in _tgw,
           "ostrzezenie o baterii oznacza sie jako wyslane, zeby nie wracalo co dobe")
    else:
        ok(False, "nie znaleziono tgWyslijZalegle() do sprawdzenia")

    # ZASADA 9 (D38, D67): token kasujemy z bazy DOPIERO po potwierdzonym
    # zapisie w NVS. Odwrotna kolejnosc znaczy token stracony na zawsze -
    # trzeba by zakladac nowego bota u BotFathera.
    _fc = cialo_surowe("void fetchConfig()")
    _i_tgnowy = _fc.find('doc["tgNowy"]')
    if _i_tgnowy >= 0:
        _blok_tg = _fc[_i_tgnowy:_fc.find('doc["wifiScan"]', _i_tgnowy)]
        _i_zapis = _blok_tg.find("tgUtrwal(")
        _i_kas   = _blok_tg.find('config/tgNowy.json')
        ok(0 <= _i_zapis < _i_kas,
           "token kasujemy z bazy dopiero PO potwierdzonym zapisie w pamieci (zasada 9)")
        ok("else {" in _blok_tg and "ZOSTAJE w bazie" in _blok_tg,
           "nieudany zapis zostawia token w bazie do nastepnej proby")
    else:
        ok(False, "fetchConfig() nie czyta tgNowy")

    # Token nie ma prawa trafic ani do logu, ani do statusu. Log Kuba wkleja
    # w zgloszeniach, a status pudelko nadpisuje w bazie przy kazdym
    # wybudzeniu - oba miejsca zyja dluzej niz sam token.
    _tgt = cialo_surowe("bool tgWyslijTekst(const String& tekst)")
    ok(_tgt and "url" in _tgt and not re.search(r"LOG\w*\([^)]*url", _tgt),
       "adres z tokenem nie trafia do logu")
    ok('doc["tgTok"]' not in _st_raw and "tgTokenZPamieci()" not in _st_raw,
       "status wysylany do aplikacji nie zawiera tokenu bota")
    # Dwa kanaly TLS naraz to okolo 100 kB na ukladzie, ktory ma 400 kB -
    # na tym wywracalo sie pobieranie firmware (D60).
    ok(_tgt and "rtdbClient.stop()" in _tgt,
       "kanal do bazy zwalniany przed otwarciem polaczenia z Telegramem")

# ---------- 9c. ZAPIS DO NVS TYLKO PRZY OTWARTYM UCHWYCIE ----------
#
# TU BYL BLAD (D101), znaleziony przy pelnym przegladzie kodu.
# `oznaczAlarmObsluzony()` wolalo `nvsPutU16("almMask", ...)` juz ZA
# `prefs.end()`. Preferences zwraca wtedy zero i nic nie zapisuje - a zero
# to dokladnie ten sam wynik co zapis nieudany, wiec kazde odzwonione
# przypomnienie podnosilo licznik `nvsFail` i wpisywalo "almMask" do
# dziennika strat. Aplikacja krzyczala o utracie danych, ktorej nie bylo,
# czyli jedyny sygnal majacy znaczyc "dane gina" zaczal klamac codziennie.
# Do tego maska nie docierala do pamieci trwalej i po twardym restarcie
# przypomnienie odzywalo sie drugi raz w tej samej dobie (wbrew D23).
#
# Kontrola jest OGOLNA, nie punktowa: przechodzi przez kazda funkcje
# i pilnuje, ze `nvsPut*` oraz bezposrednie `prefs.get*/put*/remove`
# stoja miedzy `prefs.begin()` a `prefs.end()`. Wyjatkiem sa same
# funkcje piszace, ktore z zalozenia dzialaja na uchwycie wolajacego.
_PISZE   = re.compile(r"\b(nvsPutStr|nvsPutU16|nvsPutU32)\s*\(")
_WPROST  = re.compile(r"\bprefs\.(getString|getUShort|getULong|getUInt|getUChar"
                      r"|getShort|putString|putUShort|putULong|putUInt|putUChar"
                      r"|putShort|remove)\s*\(")
_WLASNE  = ("bool nvsPutStr(", "bool nvsPutU16(", "bool nvsPutU32(",
            "bool nvsPutI16(", "bool nvsPutU8(",
            # D149: queuePush() wola ja na WLASNYM otwartym uchwycie.
            "bool kolejkaZwolnijMiejsce(")

_poza = []
for _m in re.finditer(r"^[A-Za-z_][^\n;=]*\)\s*\{\s*$", code, re.M):
    _naglowek = _m.group(0)
    if any(_naglowek.startswith(w) for w in _WLASNE): continue
    _reszta = code[_m.start():]
    _k = _reszta.find("\n}")
    _cialo = _reszta[:_k] if _k > 0 else _reszta
    _glebokosc = 0
    for _ln in _cialo.split("\n"):
        _otw = len(re.findall(r"prefs\.begin\s*\(", _ln))
        _zam = len(re.findall(r"prefs\.end\s*\(", _ln))
        if _glebokosc + _otw <= 0 and (_PISZE.search(_ln) or _WPROST.search(_ln)):
            _poza.append(f"{_naglowek.strip()[:44]} -> {_ln.strip()[:44]}")
        _glebokosc += _otw - _zam
ok(not _poza,
   "kazdy zapis do pamieci trwalej stoi miedzy prefs.begin() a prefs.end()"
   + ("" if not _poza else f" (poza: {'; '.join(_poza[:3])})"))

# ...I ZADEN NIE OMIJA LICZNIKA STRAT.
#
# `prefs.put*` zwraca zero, gdy zapis przepadl - i tyle. Bez pomocnika
# nikt tego nie zauwaza: licznik `nvsFail` nie drgnie, dziennik nie
# dostanie wpisu, aplikacja nie ma o czym krzyczec. Zasada D46 mowi, ze
# zapisy do NVS "nie udaja, ze sie udaly", ale szesc wywolan chodzilo
# obok niej: daty ladowania, znacznik proby OTA, przesuniecie strefy
# czasowej i dlugosc listy sieci. Najwiecej wazyl `tz` - od niego zalezy,
# gdzie przebiega granica doby lekowej po twardym restarcie.
#
# Wyjatkiem sa same pomocniki (to one wolaja prefs.put*) oraz autotest,
# ktory pisze do WLASNEJ przestrzeni "pbtest" wlasnie po to, zeby
# sprawdzic, czy pamiec w ogole przyjmuje zapis.
_POMOCNIKI = ("bool nvsPutStr(", "bool nvsPutU16(", "bool nvsPutU32(",
              "bool nvsPutI16(", "bool nvsPutU8(")
_surowe = []
for _m in re.finditer(r"^[A-Za-z_][^\n;=]*\)\s*\{\s*$", code, re.M):
    _naglowek = _m.group(0)
    if any(_naglowek.startswith(w) for w in _POMOCNIKI): continue
    if _naglowek.startswith("void autoTest("): continue     # wlasna przestrzen pbtest
    _reszta = code[_m.start():]
    _k = _reszta.find("\n}")
    for _w in re.finditer(r"prefs\.put\w+\s*\(", _reszta[:_k] if _k > 0 else _reszta):
        _surowe.append(f"{_naglowek.strip()[:40]} -> {_w.group(0)}")
ok(not _surowe,
   "i zaden nie omija licznika strat (nvsPut* zamiast prefs.put*)"
   + ("" if not _surowe else f" (surowe: {'; '.join(_surowe[:3])})"))

# ---------- 9d. BEZ ZEGARA NIE PODAJEMY GODZINY MELDUNKU ----------
#
# `time(nullptr)` przed synchronizacja NTP zwraca sekundy od startu plytki.
# Wyslane jako `lastSeen` znaczy dla aplikacji rok 1970, a ta liczy z tego
# wiek meldunku i pisze "pudelko milczy od 20 tysiecy dni" - stojac obok
# swiezutkiego statusu. Zdarza sie realnie: WiFi dziala, NTP nie dochodzi.
# Patrzymy na CALA INSTRUKCJE, a nie na linijke: w pushLidState() nazwa
# pola stoi w formacie snprintf, a warunek trzy linijki nizej, w argumencie.
def _instrukcje_z(cialo, slowo):
    out, i = [], cialo.find(slowo)
    while i >= 0:
        k = cialo.find(";", i)
        out.append(cialo[i:k if k > 0 else len(cialo)])
        i = cialo.find(slowo, i + 1)
    return out

for _f, _nazwa in ((cialo_surowe("bool pushStatus(int stanWieczka)"), "pushStatus()"),
                   (cialo_surowe("bool pushLidState(bool stan)"), "pushLidState()")):
    _l = _instrukcje_z(_f, "lastSeen")
    ok(bool(_l) and all("rtcTimeValid" in x for x in _l),
       f"{_nazwa} podaje lastSeen tylko z wiarygodnym zegarem, inaczej zero")

# ---------- 10. HASLA W REPO NIE MA I BYC NIE MOZE ----------
#
# TU BYL MARTWY WARUNEK. Stalo tu `"TUTAJ_WPISZ_HASLO_C" in cfg` z ostrzezeniem
# "DEVICE_PASSWORD nie jest jeszcze uzupelnione" - a placeholder nazywa sie
# `TUTAJ_WPISZ_HASLO`, BEZ `_C`. Warunek nie mogl byc prawdziwy ani razu.
#
# Sama tresc ostrzezenia jest zreszta sprzed D59: od 1.38.0 placeholder
# w repo jest STANEM DOCELOWYM, a nie rzecza do uzupelnienia (ograniczenie 3).
# Prawdziwe haslo zyje w NVS pudelka; binarke buduje publicznie automat
# z tego repo, wiec wkompilowane haslo byloby jego wyciekiem.
#
# Zamiast martwego przypomnienia pilnujemy wiec rzeczy odwrotnej i
# naprawde grozniej: czy ktos nie wrzucil do repo PRAWDZIWEGO hasla.
# Ten sam guard ma workflow budujacy binarke, ale tam odpala sie dopiero
# po wypchnieciu - a `run_all.sh` chodzi przed kazdym commitem.
_ph_ino = re.search(r'#\s*define\s+PASSWORD_PLACEHOLDER\s+"([^"]+)"', ino)
_ph_cfg = re.search(r'#\s*define\s+DEVICE_PASSWORD\s+"([^"]*)"', cfg)
ok(bool(_ph_ino) and bool(_ph_cfg) and _ph_cfg.group(1) == _ph_ino.group(1),
   "config.h w repo trzyma sam placeholder hasla, nie prawdziwe haslo (D59)")

# ---------- wynik ----------
for m in PASS: print(f"  OK    {m}")
for m in WARN: print(f"  UWAGA {m}")
for m in FAIL: print(f"  BLAD  {m}")
print(f"\n  {len(PASS)} kontroli zaliczonych, {len(FAIL)} bledow, {len(WARN)} uwag")
sys.exit(1 if FAIL else 0)
