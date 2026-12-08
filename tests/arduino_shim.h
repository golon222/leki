/* Minimalne atrapy Arduino/ESP32, zeby skompilowac PRAWDZIWE funkcje
   z PillBox.ino na komputerze i uruchomic na nich testy.
   Nie przepisujemy logiki - wycinamy ja skryptem prosto z .ino.        */
#pragma once
/* cstdint MUSI byc jawnie - uint8_t/uint32_t przychodzily tu kiedys tranzytywnie
   przez cstdio, ale od g++ 13 juz nie. Bez tego kompilacja sypie sie lawina
   ~150 bledow "does not name a type", wygladajaca na awarie logiki.          */
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <cstdlib>
#include <cmath>
#include <ctime>
#include <string>
#include <map>
#include <vector>
#include <utility>
#include <set>
#include <algorithm>

/* ---------- sterowany czas ---------- */
extern time_t FAKE_NOW;
inline time_t fake_time(void*) { return FAKE_NOW; }
#define time(x) fake_time(x)

/* ---------- Arduino String ---------- */
class String {
public:
  std::string s;
  String() {}
  String(const char* c) : s(c ? c : "") {}
  String(const std::string& c) : s(c) {}
  String(int v) { char b[24]; snprintf(b, sizeof b, "%d", v); s = b; }
  String(unsigned long v) { char b[24]; snprintf(b, sizeof b, "%lu", v); s = b; }
  /* Jawny przeciazenie dla uint32_t: na 64-bitowym Linuksie (na tym testy
     licza) to inny typ niz unsigned long (4 vs 8 bajtow), a rozdzielczosc
     miedzy String(int) i String(unsigned long) dla unsigned int bywa
     niejednoznaczna. Prawdziwy rdzen ESP32 ma ten przeciazenie wprost -
     tu bez niego kompilacja testow moglaby sie nie udac na tym samym
     kodzie, ktory na plytce dziala bez zarzutu.                        */
  String(uint32_t v) { char b[24]; snprintf(b, sizeof b, "%u", v); s = b; }
  int length() const { return (int)s.size(); }
  const char* c_str() const { return s.c_str(); }
  char charAt(int i) const { return i >= 0 && i < (int)s.size() ? s[i] : 0; }
  int indexOf(char c, int from = 0) const {
    auto p = s.find(c, from); return p == std::string::npos ? -1 : (int)p; }
  int indexOf(const String& c, int from = 0) const {
    auto p = s.find(c.s, from); return p == std::string::npos ? -1 : (int)p; }
  String substring(int a) const { return String(a >= (int)s.size() ? std::string() : s.substr(a)); }
  String substring(int a, int b) const {
    if (a >= (int)s.size() || b <= a) return String();
    return String(s.substr(a, b - a)); }
  long toInt() const { return atol(s.c_str()); }
  float toFloat() const { return (float)atof(s.c_str()); }
  void trim() {
    size_t a = s.find_first_not_of(" \t\r\n");
    size_t b = s.find_last_not_of(" \t\r\n");
    s = (a == std::string::npos) ? "" : s.substr(a, b - a + 1); }
  bool startsWith(const String& p) const { return s.rfind(p.s, 0) == 0; }
  String operator+(const String& o) const { return String(s + o.s); }
  String& operator+=(const String& o) { s += o.s; return *this; }
  /* Prawdziwy Arduino ma OSOBNE przeciazenia dla kazdego typu i to ma
     znaczenie: 'char' dokleja ZNAK, a liczby doklejaja swoj zapis dziesietny.
     Sam operator+=(char) nie wystarczy - uint16_t wolalby wtedy konwersje do
     char (wbudowana) niz do String (uzytkownika) i liczba doklejalaby sie
     jako smiec. Dlatego wyliczamy typy jawnie.                            */
  String& operator+=(char c)           { s += c; return *this; }
  String& operator+=(unsigned char v)  { s += std::to_string((unsigned)v); return *this; }
  String& operator+=(short v)          { s += std::to_string((int)v); return *this; }
  String& operator+=(unsigned short v) { s += std::to_string((unsigned)v); return *this; }
  String& operator+=(int v)            { s += std::to_string(v); return *this; }
  String& operator+=(unsigned int v)   { s += std::to_string(v); return *this; }
  String& operator+=(long v)           { s += std::to_string(v); return *this; }
  String& operator+=(unsigned long v)  { s += std::to_string(v); return *this; }
  bool operator==(const String& o) const { return s == o.s; }
  bool operator!=(const String& o) const { return s != o.s; }
};
inline String operator+(const char* a, const String& b) { return String(std::string(a) + b.s); }

/* ---------- Preferences (NVS) ---------- */
class Preferences {
public:
  std::map<std::string, std::string> str;
  std::map<std::string, unsigned short> us;
  std::map<std::string, short> sh;
  std::map<std::string, unsigned long> ul;
  /* --- Otwieranie uchwytu tak, jak robi to PRAWDZIWE Preferences --------
     To nie jest szczegol. Preferences w rdzeniu ESP32 to JEDEN globalny
     obiekt z JEDNYM uchwytem, a jego begin() wyglada tak:

         bool Preferences::begin(...) { if (_started) return false; ... }
         void Preferences::end()      { nvs_close(_handle); _started = false; }

     Czyli: begin() na juz otwartym uchwycie NIC nie robi i zwraca false,
     a end() tego zagniezdzonego wywolania ZAMYKA uchwyt funkcji nadrzednej.
     Wszystko, co ta funkcja zapisze pozniej, przepada.

     Atrapa zwracala dotad zawsze true i miala puste end(), wiec ta cala
     klasa bledow byla dla testow NIEWIDZIALNA - i faktycznie jeden taki
     siedzial w logbookAdd() (B22), przez co czarna skrzynka nie zapisala
     ani jednej linijki. Nikt tego nie zauwazyl, bo przed naprawa B5 zapis
     do NVS nie meldowal niepowodzenia.                                   */
  bool _started = false;
  int  zagniezdzoneBegin = 0;   // ile razy begin() trafil na otwarty uchwyt
  /* Gdy true, zapis przy zamknietym uchwycie zawodzi - jak w NVS. Domyslnie
     false, zeby przygotowanie danych w testach moglo pisac wprost.       */
  bool strict = false;

  bool begin(const char*, bool = false) {
    if (_started) { zagniezdzoneBegin++; return false; }
    _started = true; return true;
  }
  void end() { _started = false; }
  String getString(const char* k, const char* d = "") {
    auto it = str.find(k); return String(it == str.end() ? std::string(d) : it->second); }
  String getString(const char* k, const String& d) {
    auto it = str.find(k); return it == str.end() ? d : String(it->second); }
  /* Prawdziwe NVS zwraca liczbe zapisanych bajtow, a ZERO gdy zapis sie
     nie udal. Atrapa musi to odwzorowac, inaczej testy nie dotknelyby
     jedynej sciezki, w ktorej dane znikaja po cichu.
     failKeys pozwala udawac awarie konkretnego klucza.                 */
  std::set<std::string> failKeys;
  /* CICHA STRATA: zapis MELDUJE sukces, a wartosc nie zostaje.

     To jest jedyna awaria, przed ktora broni odczyt kontrolny w
     `hasloUtrwal()` i `tgUtrwal()` - i dopoki atrapa jej nie umiala,
     usuniecie tego odczytu przechodzilo przez wszystkie testy. Sprawdzone
     mutacja: `return zapisC;` zamiast porownania z odczytem nie psulo ani
     jednej kontroli, bo `failKeys` zwraca zero JUZ z samego zapisu, czyli
     testuje inna galaz niz ta, o ktora chodzi.

     Czwarty raz ta sama lekcja co w D30, tym razem od strony, ktorej
     wtedy nie zamknelismy: atrapa umiala zawiesc GLOSNO, a NVS w tym
     urzadzeniu potrafi zawiesc CICHO (D46, D47) - i wlasnie dlatego
     kod nie ufa wynikowi zapisu, tylko czyta z powrotem.               */
  std::set<std::string> cichoGubKlucze;
  /* PELNA PAMIEC (D149): kazdy zapis napisu zawodzi, DOPOKI ktos czegos
     nie skasuje. Tak zachowuje sie prawdziwe NVS - skasowany wpis zwalnia
     miejsce, ktore odzyska porzadkowanie strony. failKeys tego nie umie:
     zawodzi na zawsze, niezaleznie od tego, co zrobi kod.             */
  bool pelna = false;
  size_t putString(const char* k, const String& v) {
    if (failKeys.count(k)) return 0;
    if (pelna) return 0;
    if (strict && !_started) return 0;      // NVS: zapis bez uchwytu nie przechodzi
    if (cichoGubKlucze.count(k)) return v.s.size();   // "zapisalem" - i nic nie ma
    str[k] = v.s;
    /* PRAWDZIWE putString zwraca liczbe ZAPISANYCH BAJTOW, wiec dla pustego
       napisu ZERO - czyli tyle samo, co zapis nieudany. Atrapa zwracala tu
       `size()+1` i przez to pusty zapis wygladal na udany, a cala klasa
       bledow byla dla testow NIEWIDZIALNA. Kosztowalo to falszywy alarm
       "utrata danych" u Kuby i siec WiFi, ktora nie chciala sie przyjac.
       Trzeci raz ta sama lekcja co w D30: atrapa lagodniejsza od oryginalu
       mierzy inna rzecz niz sie mysli.                                   */
    return v.s.size(); }
  /*  int - uzywa go pudelko TYGODNIOWE (kolejka, harmonogram). Ta sama
      zasada co wyzej: zapis przy zamknietym uchwycie zawodzi, a wynik
      to liczba bajtow, nie "true".                                    */
  std::map<std::string, int> in;
  int getInt(const char* k, int d = 0) {
    auto it = in.find(k); return it == in.end() ? d : it->second; }
  size_t putInt(const char* k, int v) {
    if (failKeys.count(k)) return 0;
    if (strict && !_started) return 0;
    in[k] = v; return sizeof(int); }

  unsigned short getUShort(const char* k, unsigned short d = 0) {
    auto it = us.find(k); return it == us.end() ? d : it->second; }
  size_t putUShort(const char* k, unsigned short v) {
    if (failKeys.count(k)) return 0;
    if (strict && !_started) return 0;
    us[k] = v; return sizeof(unsigned short); }
  /* Licznik znanych sieci WiFi. Jak putUShort: prawdziwe NVS zwraca liczbe
     zapisanych bajtow, a ZERO przy niepowodzeniu - i na tym zerze opiera sie
     cala decyzja, czy wolno skasowac haslo z bazy.                       */
  std::map<std::string, unsigned char> uc;
  unsigned char getUChar(const char* k, unsigned char d = 0) {
    auto it = uc.find(k); return it == uc.end() ? d : it->second; }
  size_t putUChar(const char* k, unsigned char v) {
    if (failKeys.count(k)) return 0;
    if (strict && !_started) return 0;
    uc[k] = v; return sizeof(unsigned char); }
  /* Daty ladowania trzymamy jako 32-bitowe znaczniki czasu. */
  std::map<std::string, unsigned int> ui;
  unsigned int getUInt(const char* k, unsigned int d = 0) {
    auto it = ui.find(k); return it == ui.end() ? d : it->second;
  }
  /* TE DWA ZWRACALY `void`, i to bylo lagodniejsze od oryginalu.

     Prawdziwe `Preferences::putUInt/putULong` zwracaja liczbe zapisanych
     bajtow, a ZERO przy niepowodzeniu - dokladnie jak putString wyzej.
     Atrapa, ktora nie umie zawiesc, sprawia, ze cala galaz "zapis sie nie
     udal" jest dla testow NIEWIDZIALNA: na `takenDay` i `rollDay` opiera
     sie ostrzezenie "juz dzis brales", wiec ich cicha strata to ryzyko
     drugiej dawki Warfinu. Piaty raz ta sama lekcja co w D30.          */
  size_t putUInt(const char* k, unsigned int v) {
    if (failKeys.count(k)) return 0;
    if (strict && !_started) return 0;
    ui[k] = v; return sizeof(unsigned int); }
  unsigned long getULong(const char* k, unsigned long d = 0) {
    auto it = ul.find(k); return it == ul.end() ? d : it->second; }
  size_t putULong(const char* k, unsigned long v) {
    if (failKeys.count(k)) return 0;
    if (strict && !_started) return 0;
    if (cichoGubKlucze.count(k)) return sizeof(unsigned long);
    ul[k] = v; return sizeof(unsigned long); }
  short getShort(const char* k, short d = 0) {
    auto it = sh.find(k); return it == sh.end() ? d : it->second; }
  /* OSTATNI, KTORY ZWRACAL `void`. Ta sama lekcja co przy putUInt/putULong
     wyzej, tylko znaleziona pozniej: `tz` idzie tedy, a od niego zalezy,
     gdzie przebiega granica doby lekowej po twardym restarcie. Dopoki
     atrapa nie umiala tu zawiesc, `nvsPutI16()` nie mial jak byc
     sprawdzony - a bez niego zapis strefy przepadal po cichu.        */
  size_t putShort(const char* k, short v) {
    if (failKeys.count(k)) return 0;
    if (strict && !_started) return 0;
    sh[k] = v; return sizeof(short); }
  /* Czy klucz w ogole istnieje - prawdziwe Preferences maja isKey(). */
  bool isKey(const char* k) {
    return str.count(k) || us.count(k) || sh.count(k) || ul.count(k)
        || ui.count(k) || uc.count(k); }
  /* Kasowanie pojedynczego klucza. Musi czyscic WSZYSTKIE mapy, bo
     prawdziwe NVS nie wie, jakiego typu byl wpis.                      */
  bool remove(const char* k) {
    bool bylo = str.erase(k) || us.erase(k) || sh.erase(k) || ul.erase(k) || ui.erase(k);
    if (bylo) pelna = false;
    return bylo; }
  void wipe() { str.clear(); us.clear(); sh.clear(); ul.clear(); ui.clear();
                uc.clear();
                failKeys.clear(); cichoGubKlucze.clear(); pelna = false;
                _started = false; zagniezdzoneBegin = 0; }
};

/* ---------- ADC / GPIO ---------- */
extern int FAKE_ADC;
inline int  analogRead(int) { return FAKE_ADC; }
inline void analogReadResolution(int) {}
inline void analogSetPinAttenuation(int, int) {}
inline void pinMode(int, int) {}
extern unsigned long FAKE_MILLIS;

/* DELAY MUSI PRZESUWAC CZAS.

   Do 1.47.3 byl pusta zaslepka, a `millis()` stal w miejscu - wiec kazda
   petla postaci "czytaj pin, odczekaj, czytaj znowu" wykonywala sie
   w tescie w ZEROWYM czasie. Odbicie styku, ktore trwa milisekundy, nie
   mialo jak sie w takim swiecie wydarzyc: atrapa nie umiala odtworzyc
   zjawiska, wiec cala klasa bledow byla niewidzialna. Ta sama lekcja co
   przy putString (D39), putULong (D88) i matches() (D91).             */
inline void delay(unsigned long ms) { FAKE_MILLIS += ms; }
inline void delayMicroseconds(unsigned long us) { FAKE_MILLIS += us / 1000; }
inline unsigned long millis() { return FAKE_MILLIS; }

/* ---------- KONTAKTRON I PRZYCISK: STAN ZMIENNY W CZASIE ----------

   Kontaktron to styk MECHANICZNY - jezyczki sprezynuja, a przy powolnym
   ruchu magnesu (zakrecanie wieczka!) przelaczaja sie wielokrotnie, przez
   setki milisekund. Zaslepka oddajaca jedna stala liczbe nie umie tego
   pokazac, a to wlasnie w tym oknie zapadaja w pudelku decyzje: jaki stan
   wyslac do aplikacji i na ktory poziom uzbroic wybudzanie.

   Dlatego pin ma tu HARMONOGRAM: pary (od ktorej milisekundy, jaki
   poziom). `digitalRead()` oddaje wartosc obowiazujaca dla biezacego
   `FAKE_MILLIS`, wiec test moze odtworzyc prawdziwy przebieg odbic.   */
struct FakePinPlan {
  int domyslny = 0;
  std::vector<std::pair<unsigned long,int>> zmiany;   // posortowane po czasie
};
extern std::map<int, FakePinPlan> FAKE_PINY;

inline void ustawPin(int pin, int poziom) {
  FakePinPlan p; p.domyslny = poziom; FAKE_PINY[pin] = p;
}
/* Przebieg odbic: lista (od ktorej ms, jaki poziom). */
inline void ustawPinPrzebieg(int pin, int domyslny,
                             std::vector<std::pair<unsigned long,int>> zmiany) {
  FakePinPlan p; p.domyslny = domyslny; p.zmiany = std::move(zmiany);
  FAKE_PINY[pin] = p;
}
inline int digitalRead(int pin) {
  auto it = FAKE_PINY.find(pin);
  if (it == FAKE_PINY.end()) return 0;
  int v = it->second.domyslny;
  for (const auto& z : it->second.zmiany) {
    if (FAKE_MILLIS >= z.first) v = z.second; else break;
  }
  return v;
}
#define INPUT 0
/* Poziomy i tryby pinow - bez nich config.h nie da sie policzyc w tescie.
   Wartosci jak w rdzeniu Arduino.                                      */
#define LOW  0
#define HIGH 1
#define INPUT_PULLUP  0x05
#define INPUT_PULLDOWN 0x09
#define ADC_11db 3

/* ---------- nazwy pinow plytki XIAO ESP32-C3 ---------- */
#define D0 2
#define D1 3
#define D2 4
#define D3 5

/* ---------- makra ---------- */
#define RTC_DATA_ATTR

/* Wyciszamy diagnostyke z config.h (chcemy czysty wynik testow). */
struct FakeSerial {
  template<class... A> void printf(A&&...) {}
  template<class A>    void println(A&&)   {}
};
extern FakeSerial Serial;

/* ---------- atrapa WiFi ----------
   Tylko tyle, ile potrzebuje logika listy sieci: czy jestesmy polaczeni
   i z czym. Zabezpieczenie "nie usuwaj jedynej sieci, przez ktora wlasnie
   gadamy" opiera sie dokladnie na tych dwoch odpowiedziach, wiec bez nich
   nie dalo by sie go przetestowac.                                      */
#define WL_IDLE_STATUS 0
#define WL_CONNECTED   3

struct FakeWiFi {
  int _status = WL_IDLE_STATUS;
  String _ssid = String("");
  int status() const { return _status; }
  String SSID() const { return _ssid; }
  /* Wygodne ustawianie stanu w testach. */
  void _polacz(const char* ssid) { _status = WL_CONNECTED; _ssid = String(ssid); }
  void _rozlacz() { _status = WL_IDLE_STATUS; _ssid = String(""); }
};
inline FakeWiFi WiFi;
