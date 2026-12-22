# Lanwatch

[![Tests](https://github.com/Kamilowebski/lanwatch/actions/workflows/test.yml/badge.svg)](https://github.com/Kamilowebski/lanwatch/actions/workflows/test.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**Wersja 1.26.0** · [Historia zmian](CHANGELOG.md) · [Licencja MIT](LICENSE)

Lokalna aplikacja do ewidencji urządzeń, monitorowania dostępności i przechowywania
komend administracyjnych. Działa w przeglądarce, z serwerem Node.js i bazą SQLite
na tym samym komputerze. Interfejs jest w języku polskim.

**Dostęp wyłącznie przez localhost.** Serwer nasłuchuje na `127.0.0.1`; nie udostępnia
panelu przez LAN. Na Windows korzysta z systemowego **`ping.exe`**, **OpenSSH (`ssh`)**
i **Windows PowerShell**. Biblioteka komend służy wyłącznie do kopiowania tekstu.

## Interfejs

Checklisty pokazują bezpośrednio najważniejsze akcje, a zarządzanie kategoriami i importem/eksportem jest dostępne z menu „Więcej”. LAN Scanner eksponuje podstawowe skanowanie sieci; ustawienia zakresów, wykluczenia, skanowanie pojedynczego IP i historia są zwijane, aby nie przeciążać widoku.

Ekran Maszyny pokazuje listę, szybkie filtry i wyszukiwarkę. Ukryte maszyny nie są wyświetlane w tabeli, ale nadal można je znaleźć przez wyszukiwarkę i przywrócić z karty szczegółów. Zielony status online pozostaje aktualny przez 8 godzin od ostatniego sprawdzenia. Dla maszyn, które nie wymagają sprawdzania sieci, można wyłączyć ping w szczegółach; są pomijane w monitoringu i agregacji dostępności grupy. Dodatkowe
opcje rozwiniesz przez **Filtry i grupowanie** i **Narzędzia**.
**Legenda statusów** jest domyślnie rozwinięta w Maszynach i Monitorze; można ją zwinąć.
Licznik przy filtrach informuje o aktywnych ograniczeniach również po ich zwinięciu.

Zapisane widoki są domyślnie ukryte. Przełącznik **Konfiguracja → Wygląd → Zapisane
widoki** pokazuje ich obsługę w Maszynach i Monitorze od razu. Ustawienie dotyczy
tej przeglądarki; ukrycie panelu nie usuwa widoków z bazy i nie zeruje filtrów.
Motyw i liczba pozycji na stronie również są preferencjami przeglądarki.

Kontekst do dalszej pracy nad kodem: [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md).

## Funkcje

Karta maszyny zastępuje dotychczasowe okno szczegółów: pokazuje status, identyfikację, dane ewidencyjne, producenta/model/numer seryjny, opis, zależności i historię. Kartę można otworzyć z wiersza maszyny (także w grupie), wydrukować lub zapisać do PDF. Wiersze grup mają osobną akcję „Karta grupy”, która otwiera podgląd zbiorczego zestawienia urządzeń; drukowanie lub zapis PDF uruchamia się dopiero z poziomu podglądu. Kod QR karty jest szyfrowany lokalnie algorytmem AES-256-GCM i zawiera migawkę danych ewidencyjnych. LANWatch Android odszyfrowuje go całkowicie offline; telefon można sparować przez osobny kod klucza, a historia i ulubione są przechowywane lokalnie na telefonie. Kod parowania zawiera klucz jawny — należy go pokazać wyłącznie zaufanemu telefonowi i nie udostępniać jego zrzutu ekranu. Opcjonalne zdjęcie urządzenia jest przechowywane lokalnie w SQLite.

| Zakładka | Możliwości |
| --- | --- |
| **Maszyny** | Ewidencja, grupy i zależności, numer linii i numerator, tagi, ulubione, wyszukiwanie i filtry, operacje zbiorcze, kosz oraz dziennik prac. |
| **Monitor** | Automatyczne i ręczne sprawdzanie ICMP, kolejka, pauzy, alerty, notatki, historia pomiarów i statusy zależności. |
| **LAN Scanner** | Osobny moduł wykrywania hostów w zatwierdzonych podsieciach IPv4, rozpoznawanie nazw DNS/NetBIOS, skanowanie portów TCP, wykluczenia IP i ręczne dodawanie urządzeń do inwentarza. |
| **Raport maszyny** | Historia i wykres dostępności, średnie opóźnienie, porównanie okresów oraz wydruk/zapis PDF. |
| **Zmiany** | Dziennik zmian ewidencji z poprzednimi i nowymi wartościami oraz historią konkretnej maszyny. |
| **Komendy** | Biblioteka snippetów z kategoriami, systemem, powłoką, tagami, ulubionymi oraz importem i eksportem JSON. |
| **Checklisty** | Biblioteka list/kafelków, wyszukiwanie również w krokach i komendach, sortowanie, archiwum oraz zarządzanie kategoriami i podkategoriami z ikoną/kolorem; wymagania wstępne, tagi, czas i wymóg administratora; kroki opcjonalne, potwierdzane i z polem wyniku; zdjęcia instruktażowe i z realizacji; niezależne wykonania z nazwą, wykonawcą, maszyną, postępem, notatkami i historią; eksport całej biblioteki lub pojedynczej procedury, PDF, wersje i przywracanie. |
| **Konfiguracja** | Kategorie i lokalizacje, przypisywanie przycisków akcji do kategorii, osobne terminale SSH i nazwy użytkowników SSH per kategoria, SSH/TigerVNC, import XLSX i CSV, mapa zależności, kopie, przywracanie i ustawienia monitora. |

Dodatkowo: automatyczne kopie SQLite, logi diagnostyczne z rotacją, migracje bazy,
walidacja danych, zabezpieczenia lokalnego API i testy regresyjne/integracyjne.

## Wymagania

- **Node.js 24 LTS — zalecany**, wraz z npm. Minimalna wersja: **22.13.0**,
  udostępniająca `node:sqlite` bez dodatkowej flagi uruchomieniowej.
- Windows do pełnej obsługi tuneli VNC w PowerShell oraz pełnego rozpoznawania nazw LAN Scanner przez nbtstat.exe. Skaner używa systemowego ping.exe i wbudowanych modułów Node.js; nie wymaga Nmap ani dodatkowych pakietów. Ewidencja, biblioteka i monitoring
  mogą działać także na Linuxie, jeśli dostępne jest systemowe polecenie `ping`.
- **Microsoft Edge — zalecana przeglądarka.** W dotychczasowym użytkowaniu Firefox
  wykazywał problemy z odświeżaniem; ich przyczyna nie została potwierdzona.
- Internet nie jest wymagany do działania interfejsu. Bootstrap 5.3.8 i ikony są
  dołączone lokalnie do projektu. Nazwy hostów mogą wymagać lokalnego DNS.
- Do tunelu VNC: klient OpenSSH, Windows PowerShell i osobny klient VNC, np. TigerVNC.
  Serwer należy uruchomić w aktywnej sesji użytkownika Windows.

Projekt korzysta z modułów wbudowanych w Node.js. **Nie wymaga `npm install`**
ani osobnej instalacji serwera bazy danych.

## Szybki start — Windows PowerShell

Zainstaluj [Node.js](https://nodejs.org/) i [Git for Windows](https://git-scm.com/downloads/win),
a następnie wykonaj:

```powershell
git clone https://github.com/Kamilowebski/lanwatch.git
cd lanwatch
node --version
npm start
```

Jeśli pobierasz projekt jako ZIP z GitHuba, rozpakuj go i otwórz PowerShell w katalogu
z plikiem `package.json`. Git nie jest wtedy potrzebny do uruchomienia.

Otwórz **http://127.0.0.1:3000** lub **http://localhost:3000** w Edge.
Zatrzymanie serwera: **Ctrl+C** w PowerShell. Nie otwieraj `public/index.html`
bezpośrednio z dysku — interfejs wymaga działającego serwera.

Przy pierwszym uruchomieniu powstają baza, domyślne kategorie i przykładowe snippety.
Kategorie i przykładowe komendy nie są odtwarzane przy każdym restarcie po ich usunięciu.

## Pierwsze użycie

1. W **Konfiguracji** dodaj lokalizacje i dostosuj kategorie.
2. W **Maszynach** wybierz „Dodaj maszynę”. Podaj host, lokalizację i kategorię;
   adres IPv4 jest opcjonalny, np. dla urządzeń z DHCP.
3. Kliknij status, aby sprawdzić maszynę, elementy jej grupy i bezpośrednie zależności.
   „Pinguj widoczne” sprawdza maszyny na bieżącej stronie bez rozszerzania zależności.
4. W menu „⋯” włącz monitorowanie wybranej maszyny. Nazwa i link pod nią w Monitorze
   otwierają raport pojedynczego urządzenia.
5. W **Checklistach** twórz instrukcje krok po kroku, zaznaczaj wykonane czynności i zapisuj widok do PDF przez drukowanie. Dane są przechowywane w bazie SQLite.
6. W **Komendach** dodaj własne wpisy lub skorzystaj z przykładów. „Kopiuj” przenosi
   dosłowny tekst do schowka; aplikacja go nie wykonuje ani nie podmienia parametrów.

### Adresy, grupy i podpowiedzi kategorii

- Obsługiwane są wyłącznie **IPv4**: cztery liczby 0–255, bez zer wiodących.
  Poprawny przykład: `192.168.1.10`. Puste IP jest dozwolone.
- Walidacja działa podczas wpisywania i na serwerze przy dodawaniu oraz edycji.
  IPv6, CIDR, porty i nazwy hostów w polu IP są odrzucane. Host ma osobne pole.
- Nazwa hosta i niepusty IP muszą być unikalne. Poprawny format IP nie oznacza,
  że urządzenie musi odpowiadać w chwili zapisu.
- Wspólna nazwa grupy łączy elementy urządzenia w zwijany wiersz. Wyszukiwanie
  uwzględnia także urządzenia połączone zależnościami.
- Prefiksy hosta podpowiadają kategorię: **T → Terminal, D/N → Komputer,
  P/Z → drukarka**, bez rozróżniania wielkości liter. Ręczny wybór ma pierwszeństwo;
  przy edycji istniejącej maszyny kategoria nie zmienia się automatycznie.
- Używanych kategorii i lokalizacji nie można usunąć bez zmiany przypisań maszyn.

Zaznacz maszyny lub całą grupę i wybierz **Włącz monitor** na pasku operacji
zbiorczych. Monitor obejmie także wszystkie ich zależności, również pośrednie.
Wspólne zależności pojawią się tylko raz. Po rozwinięciu grupy widać również
osobne sekcje „Maszyny grupy” i „Zależności spoza grupy”. Zewnętrzne urządzenia
mają opis „Wymagana przez”, a klikalne nazwy w kolumnie Zależności otwierają szczegóły.
Każde urządzenie pojawia się raz wewnątrz rozwinięcia grupy. Włączenie monitora
pojedynczej maszyny również automatycznie obejmuje jej zależności. Wyłączanie obejmuje jedynie zaznaczone
maszyny, aby nie zatrzymywać monitorowania zależności używanych przez inne urządzenia.

Nazwy zależności podświetlają widoczne wiersze wskazanej maszyny przy najechaniu
myszą i przy fokusie klawiatury. Nagłówek grupy pokazuje osobno brak odpowiedzi
i nieustalone wyniki dla jej maszyn oraz zależności spoza grupy; współdzielone
zależności są liczone raz w obrębie grupy.

Monitor oznacza nowo dołączone automatycznie maszyny i pokazuje aktywne maszyny
nadrzędne wynikające z obecnych zależności, również pośrednich. Oznaczenie przetrwa
restart. Zmiana powiadomień go nie usuwa; wyłączenie monitora je resetuje.
Jawne zaznaczenie maszyny i zbiorcze włączenie monitora oznacza dodanie ręczne.
Wcześniejsze wpisy monitora nie otrzymują odtworzonego oznaczenia. Po wyłączeniu
ostatniej maszyny nadrzędnej zależność pozostaje w monitorze z odpowiednim opisem.

### Monitoring i raporty

Monitoring domyślnie uruchamia cykle co **60 sekund**, a widok odświeża się co **5 sekund**.
W Konfiguracji → Monitorowanie ustawisz interwał **15–3600 sekund**, **1–5 prób ICMP**
na maszynę oraz **1–16 równoległych sprawdzeń** (domyślnie 3 próby i 8 maszyn).
Ustawienia obejmują automatyczne oraz ręczne sprawdzenia. Zmiana limitu nie przerywa
trwających prób; kolejne zadania respektują nowy limit. Ręczne żądania mają
pierwszeństwo przed oczekującymi automatycznymi, bez przerywania trwających prób.
Dłuższy cykl nie nakłada się na kolejny, więc przy dużej liczbie maszyn odstęp rośnie.

Przed ręcznym sprawdzeniem co najmniej 20 maszyn pojawia się potwierdzenie z liczbą
urządzeń i maksymalną liczbą prób ICMP. Systemowy ping nadal generuje widoczny ruch
sieciowy; monitoring należy uzgodnić z administratorem. Pingowanie jest ograniczone do prywatnych
oraz link-local adresów IPv4 i hostów rozpoznanych na taki adres. Aplikacja nie skanuje
portów ani nie wykonuje sond TCP/UDP w ramach monitorowania.

**„Brak odpowiedzi” nie dowodzi wyłączenia urządzenia** — ICMP może blokować firewall.
Status Online po pięciu minutach bez świeżego wyniku zmienia się na „Nieustalony”.
Samo wygaśnięcie statusu nie wykonuje pingu i nie dopisuje wyniku do historii.

Historia jest zachowywana przez **1, 7 (domyślnie) lub 30 dni**, zgodnie z ustawieniem
w Konfiguracji. Starsze dane są usuwane partiami. Skrócenie okresu usuwa starsze
pomiary; jego wydłużenie nie odzyskuje wcześniej usuniętych danych. Dłuższa historia
zwiększa rozmiar bazy i kopii. Historia w szczegółach jest stronicowana po 50 wpisów.
Raport obejmuje zarówno próby ręczne, jak i monitoring.
**Procenty to udział zapisanych sprawdzeń, nie procent czasu działania.** Luki między
pomiarami i usunięte starsze wyniki nie są odtwarzane.

Notatka monitora ma do 1000 znaków. Przetrwa odświeżenie i restart aplikacji,
ale **wyłączenie monitorowania usuwa notatkę**. Nie zmienia to opisu maszyny w ewidencji.
Powiadomienia wymagają otwartej karty; systemowe wymagają dodatkowo zgody przeglądarki.

Raport pozwala wybrać godzinę, dobę, tydzień, 30 dni lub zachowaną historię.
Przy dużej liczbie pomiarów wykres pokazuje do około 1800 reprezentatywnych punktów;
liczniki, procenty i średnia są liczone ze wszystkich wyników wybranego okresu.
Przycisk **Zapisz PDF / drukuj** otwiera okno drukowania przeglądarki. W Edge wybierz
**Zapisz jako PDF**. Wydruk zawiera nazwę maszyny, okres, datę wygenerowania i wykres.

### Ulubione, mapa i dziennik zmian

Gwiazdka obok nazwy maszyny zapisuje ją jako ulubioną. Filtr **Ulubione** pokazuje
również grupy zawierające ulubioną maszynę. Oznaczenia pozostają po restarcie.

**Mapa zależności** pokazuje strzałki od maszyny do jej zależności oraz zapisane
statusy. Można wybrać maszynę i jej powiązania, zmienić powiększenie oraz otworzyć
szczegóły kliknięciem lub klawiszem Enter. Mapa obsługuje cykle i pokazuje maksymalnie
120 urządzeń. Dane aktualizuje się przy otwarciu lub przyciskiem odświeżania.

Zakładka **Zmiany** przechowuje dodanie, usunięcie oraz rzeczywiste zmiany pól
ewidencji, wraz z poprzednią i nową wartością. Uwzględnia klasyfikację, zależności,
import CSV i operacje zbiorcze. Można szukać po nazwie hosta lub otworzyć historię
konkretnej maszyny ze szczegółów. Wpisy pozostają po usunięciu maszyny.
Dziennik powstaje od wersji 1.4.0; wcześniejsze edycje nie są odtwarzane.
Nie rejestruje wyników monitorowania ani przełączania gwiazdki.

Ulubione i dziennik są częścią bazy SQLite i jej pełnych kopii; eksport ewidencji
CSV ich nie zawiera. Aktualizacja zachowuje istniejące dane.


### LAN Scanner — wykrywanie sieci i portów

LAN Scanner jest osobną zakładką. Działa na komputerze uruchamiającym Lanwatch i nie wystawia żadnego dodatkowego serwera. Nie jest częścią automatycznego Monitora.

**Przed pierwszym skanem** dodaj w module zatwierdzone podsieci IPv4 (CIDR). Skanowanie jest domyślnie zablokowane, dopóki lista jest pusta. Akceptowane są wyłącznie prywatne zakresy RFC1918 (10/8, 172.16/12, 192.168/16) o prefiksie od /8 do /32; zakres jednego skanu musi w całości należeć do jednej zatwierdzonej podsieci. Zakresy publiczne, link-local, multicast i IPv6 są odrzucane. Maksymalny zakres jednego skanu sieci to 4096 adresów.

**Wykluczenia** przyjmują pojedyncze prywatne adresy IPv4 lub CIDR. Są stosowane do wykrywania, skanowania portów i dodawania urządzeń do inwentarza. Wpisz tu m.in. adresy kanarków. Wykluczone IP nie są pingowane, odpytywane DNS ani sprawdzane portami.

Skanowanie sieci używa ICMP oraz prób połączenia TCP na wybranych portach. Domyślny profil obejmuje porty 22, 23, 53, 80, 135, 139, 443, 445, 515, 631, 3389, 5900, 8080 i 9100; można podać własne porty. Nazwy są rozpoznawane przez reverse DNS (PTR), a w Windows dodatkowo przez nbtstat.exe, gdy DNS nie zwróci nazwy. Rozpoznawanie nazw może znacząco wydłużyć skan. Brak odpowiedzi ICMP nie oznacza, że urządzenie jest wyłączone — otwarty port lub nazwa również mogą ujawnić host.

Skanowanie portów pojedynczego IP obsługuje listy, zakresy i pełny zakres 1–65535. Jest to TCP connect scan: „otwarty” oznacza udane połączenie, „zamknięty” zwykle odmowę połączenia, a „filtrowany / timeout” brak rozstrzygającej odpowiedzi. Wynik nie jest testem podatności ani audytem bezpieczeństwa.

W danej chwili działa tylko jedno skanowanie. Można je zatrzymać; liczba równoległych adresów i timeout są ograniczone, a skan sieci sprawdza maksymalnie 64 porty na adres. Wyniki nie są automatycznie dodawane do ewidencji. Pojedyncze lub zaznaczone urządzenia można dodać po wskazaniu kategorii i lokalizacji; duplikaty są odrzucane przez walidację inwentarza.

Konfiguracja zakresów, wykluczeń i 20 ostatnich podsumowań historii jest zapisywana w pliku data/lan-scanner.json obok bazy SQLite (lub obok ścieżki ustawionej przez DB_PATH). Ten plik należy kopiować osobno — standardowa kopia SQLite go nie obejmuje. Pełny skan może generować zauważalny ruch sieciowy; korzystaj wyłącznie z podsieci zatwierdzonych przez administratora.

### Pauza, alerty i diagnostyka monitora

Przycisk **Wstrzymaj monitor** zatrzymuje nowe automatyczne próby. Można również
wstrzymać konkretną grupę (albo urządzenia bez grupy). Pauzy zapisują się w bazie
i pozostają po restarcie. Trwające próby kończą się normalnie; oczekujące automatyczne
zadania sprawdzają pauzę przed uruchomieniem. Ręczny ping nadal działa. Pauza grupy
dotyczy jej maszyn; współdzielone zależności poza tą grupą mogą nadal być sprawdzane.
Wznowienie całego monitora zachowuje indywidualne pauzy grup. Wyłączenie monitora
nadal usuwa notatkę — do tymczasowego zatrzymania używaj pauzy.

Pierwszy brak odpowiedzi jest widoczny od razu. Alert pojawia się po **3 kolejnych
nieudanych sprawdzeniach** (ustawiany próg 1–10). Liczą się zapisane wyniki zarówno
ręcznych, jak i automatycznych sprawdzeń, a nie odświeżenia przeglądarki. Online lub
wynik nieustalony zeruje serię; wyłączenie monitora i zmiana hosta/IP również ją zerują.
Licznik jest trwały, ale wcześniejsze wyniki sprzed 1.5.0 nie są odtwarzane.
Alerty wymagają otwartej karty; po otwarciu aplikacja przyjmuje bieżący stan jako punkt
początkowy, bez ponownego wysyłania starych alertów.

Pole wyszukiwania obejmuje nazwę hosta, IPv4, grupę, numer linii, tagi i notatkę. **Tylko problemy** pokazuje
brak odpowiedzi oraz nieustalone wyniki. Gdy maszyna i jej zależność nie odpowiadają,
monitor podpowiada, co sprawdzić najpierw; nie jest to automatyczna diagnoza przyczyny.
Pasek stanu pokazuje postęp cyklu, aktywne sprawdzenia, kolejkę (łącznie z ręcznymi),
czas ostatniego zakończenia oraz pauzy. Dane cyklu zerują się po restarcie serwera.
Delikatny kolor wiersza oznacza online, brak odpowiedzi lub wynik nieustalony;
status pozostaje również opisany tekstem.

### SSH i tunel VNC

Dla maszyn kategorii Terminal ustaw wspólnego użytkownika SSH w Konfiguracji.
Przycisk „TigerVNC” automatycznie uruchamia widoczne okno PowerShell z systemowym OpenSSH i tworzy tunel, np.:

```powershell
ssh -4 -L 5900:localhost:5900 UZYTKOWNIK@HOST
```

Po potwierdzeniu gotowości tunelu Lanwatch uruchamia TigerVNC na odpowiednim lokalnym porcie. Port jest przydzielany automatycznie i zapamiętywany dla hosta, dzięki czemu można utrzymywać równoczesne połączenia z różnymi terminalami. Uwierzytelnianie korzysta z konfiguracji OpenSSH, kluczy, agenta lub monitu w PowerShell. Lanwatch nie przechowuje haseł SSH. Zamknięcie okna z SSH kończy tunel.

### Biblioteka komend

Wpis zawiera nazwę, opis, system, powłokę, kategorię, tagi, treść i oznaczenie ulubionego.
Przykładowe `HOST` i `UZYTKOWNIK` zmień samodzielnie przed użyciem w swojej konsoli.

Eksport JSON obejmuje całą bibliotekę niezależnie od filtrów. Import wersji 1 dopisuje
do **200 wpisów** z pliku do **900 KB**; nie nadpisuje istniejących. Ponowny import
pomija duplikaty. Tożsamość wpisu określają system, powłoka (bez rozróżniania
wielkości liter) oraz treść komendy. Różnice CRLF/LF są pomijane przy porównaniu,
ale treść zapisanego wpisu nie jest zmieniana. Tytuł, opis, tagi i ulubione nie wpływają
na wykrywanie duplikatu; istniejący wpis nie jest nadpisywany. Import pokazuje liczby
dodanych i pominiętych wpisów. Niepoprawny import jest odrzucany przed zapisem całej partii.

## Przenoszenie ewidencji CSV

„Eksport CSV” w Maszynach zapisuje **całą ewidencję**, niezależnie od filtrów.
Plik jest w UTF-8 z BOM i separatorem średnik, odpowiednim dla polskiego Excela.
Zawiera kolumny:

```text
hostName;ip;groupName;location;category;description;lineNumber;numerator;dependencyHosts;_format
```

Przy własnym CSV wymagane są `hostName`, `location`, `category`. Pozostałe pola są
opcjonalne. Akceptowany jest separator średnik lub przecinek, pola w cudzysłowie,
podwojone cudzysłowy i opisy wielowierszowe. `dependencyHosts` jest tablicą JSON nazw
hostów, np. `["T01","D01"]`; zależność może wskazywać inną maszynę z tego samego pliku
albo maszynę istniejącą w bazie. `_format` to opcjonalny znacznik eksportu Lanwatch,
pozwalający odwrócić ochronę komórek przed interpretacją jako formuły arkusza.

„Import CSV” najpierw pokazuje podgląd: liczbę nowych maszyn i nazwy nowych
kategorii/lokalizacji. Podgląd **niczego nie zapisuje**. Potwierdzenie ponownie
waliduje i importuje wszystko w jednej transakcji. Niepoprawny IPv4, konflikt hosta
lub IP, błędna zależność albo inny błąd odrzuca cały plik bez częściowego zapisu.
Import tylko dodaje — nie nadpisuje istniejących maszyn. Limit: 500 maszyn, 900 KB.

CSV nie zawiera historii pingowania, notatek monitora, jego ustawień, tagów maszyn, dzienników prac, szablonów ani kosza. Do pełnego
odtworzenia aplikacji służy kopia SQLite. Kategorie i lokalizacje brakujące w bazie
zostaną utworzone po potwierdzeniu importu.

### Aktualizacja IPv4 z Excel (.xlsx)

W Konfiguracja → Narzędzia wybierz „Aktualizuj IP z Excela”. Wybierz arkusz i kolumny hosta oraz IPv4. Podgląd nie zapisuje danych. Dopasowanie ignoruje wielkość liter i skrajne spacje. Istniejące hosty można zaktualizować przyciskiem „Zapisz zmiany”. Nowe nazwy z poprawnym i wolnym IPv4 są oznaczane jako „Nowy wpis”; przycisk „Utwórz nowe wpisy” pozwala utworzyć je zbiorczo po wybraniu kategorii i lokalizacji. Podobne nazwy są wyłącznie sugestiami — nie powodują automatycznego dopasowania. Puste, błędne, powtórzone i konfliktowe wpisy są pomijane. Operacje wykonują kopię bazy i zapis transakcyjny. Limit 500 wierszy i 5 MB. Odczyt lokalny w Edge, bez dodatkowych zależności. Zamiana adresów między urządzeniami jest traktowana jako konflikt.

## Diagnostyka i logi

Logi tworzą się automatycznie przy każdym uruchomieniu serwera. Nie trzeba włączać trybu debugowania ani instalować dodatkowych narzędzi. Domyślna lokalizacja to `data/logs/lanwatch.log` (obok bazy SQLite); przy własnym `DB_PATH` katalog `logs` znajduje się obok wskazanego pliku bazy. Serwer zapisuje błędy API, wyjątki, kopie bazy, opóźnione żądania, problemy monitorowania oraz zmiany statusu pingowanych urządzeń. Przeglądarka automatycznie przekazuje błędy JavaScript i problemy z żądaniami.

Plik jest rotowany po osiągnięciu 5 MB; przechowywanych jest maksymalnie sześć plików: bieżący i pięć archiwalnych. W komunikatach aplikacji pokazywane są krótkie wskazówki, a szczegóły techniczne pozostają w logach. Logi mogą zawierać nazwy hostów, adresy IP i treść błędów — udostępniaj je tylko osobom uprawnionym.

## Operacje na wielu maszynach

Checkbox w wierszu zaznacza maszynę; checkbox grupy zaznacza wszystkie jej elementy.
Nagłówek zaznacza maszyny z bieżącej strony (także elementy zwiniętych grup).
Zaznaczenia pozostają przy filtrowaniu i zmianie strony, lecz nie po przeładowaniu
przeglądarki. Pasek podaje łączną liczbę zaznaczonych maszyn ze wszystkich stron.

Można zbiorczo zmienić lokalizację i/lub kategorię albo włączyć/wyłączyć monitoring.
Każda operacja obejmuje całe zaznaczenie, do 500 maszyn, i jest atomowa.
Wyłączenie monitora usuwa jego tymczasowe notatki. Checkboxy i pasek operacji są
blokowane na czas zapisu, aby uniknąć podwójnych żądań.

W szczegółach maszyny przy nazwie hosta i IPv4 znajduje się „Kopiuj”. Przycisk dla
pustego IP jest nieaktywny. Kopiowanie nie zmienia tekstu i nie uruchamia komendy.

## Ustawienia uruchomienia i dane

| Zmienna | Domyślnie | Znaczenie |
| --- | --- | --- |
| `PORT` | `3000` | Port lokalnego serwera HTTP. |
| `DB_PATH` | `data/lanwatch.sqlite` | Ścieżka bazy; względna jest rozwiązywana względem katalogu uruchomienia. |
| `HOST` | ignorowana | Serwer jest na stałe przypisany do `127.0.0.1`. |

Przykład w PowerShell:

```powershell
$env:PORT = "4000"
$env:DB_PATH = "C:\LanwatchData\lanwatch.sqlite"
npm start
```

Ewidencja, ustawienia SSH, monitoring, notatki, historia i snippety są w SQLite.
Motyw, filtry, rozmiar strony i rozwinięte grupy są przechowywane w przeglądarce.
Katalogi `data/` i `node_modules/` są pomijane przez Git.

Aplikacja nie ma logowania. Nasłuchuje tylko na 127.0.0.1. Każde żądanie musi mieć
Host `localhost` lub `127.0.0.1` z portem aplikacji; obce, brakujące i powielone Host
są odrzucane. Kontrola źródła obejmuje wszystkie metody zmieniające dane, także DELETE:
Origin musi być zgodny z adresem aplikacji, a obce Fetch Metadata lub Referer powodują
odmowę. Lokalne klienty bez tych nagłówków (np. PowerShell) pozostają obsługiwane.
Nie jest to uwierzytelnianie lokalnych procesów ani innych użytkowników komputera.
Funkcje SSH dodatkowo wymagają lokalnego Origin i adresu loopback. Nie wystawiaj panelu
przez reverse proxy ani tunel sieciowy.

Od 1.7.1 odpowiedzi, również błędy, zawierają CSP, `X-Content-Type-Options: nosniff`,
`X-Frame-Options: DENY`, `Referrer-Policy: no-referrer` i CORP `same-origin`.
CSP pozwala na skrypty i połączenia aplikacji tylko z własnego źródła, blokuje skrypty
inline/eval, obiekty i ramki. Style inline pozostają dozwolone dla dynamicznych wykresów
i elementów interfejsu; nie oznacza to dopuszczenia skryptów inline.
JSON ma limit zagnieżdżenia 64 oraz rozmiaru w bajtach UTF-8: import snippetów 900000 B,
import CSV w opakowaniu JSON 2 MiB, pozostałe żądania JSON 1 MiB.
Limit odczytu nagłówków to 10 s, całego żądania 30 s; nie ogranicza to czasu oczekiwania
na zakończenie już przyjętej serii pingów.

Tunel SSH używa prywatnego IPv4 zweryfikowanego przed uruchomieniem, przekazanego jako
`HostName`, oraz oryginalnej nazwy przez `HostKeyAlias`. Ogranicza to ponowne rozwiązywanie
DNS między sprawdzeniem a połączeniem, zachowując kontrolę klucza hosta. Nazwa użytkownika
nie może zaczynać się od myślnika. Skrypty PowerShell nadal korzystają z walidowanych
argumentów, a hasło SSH nie jest przechowywane w aplikacji.

## Kopie zapasowe i przywracanie

Kopia całej bazy powstaje przy pierwszym uruchomieniu danego dnia. Podczas pracy
aplikacja co godzinę sprawdza, czy rozpoczął się kolejny dzień. Wyłączona aplikacja
nie wykonuje kopii. Zachowywanych jest **7 ostatnich kopii**:

```text
data/
├── lanwatch.sqlite
├── backups/lanwatch-RRRR-MM-DD.sqlite
└── logs/lanwatch.log
```

Przy własnym `DB_PATH` katalogi `backups` i `logs` powstają obok bazy. Stan i lokalizację
ostatniej kopii sprawdzisz w Konfiguracji. Kopia jest wykonywana w osobnym wątku,
przez SQLite `VACUUM INTO`; baza pracuje w trybie WAL.

Przywracanie:

1. Zatrzymaj aplikację przez Ctrl+C.
2. Zachowaj kopię całego dotychczasowego katalogu danych, łącznie z ewentualnymi
   plikami `lanwatch.sqlite-wal` i `lanwatch.sqlite-shm`.
3. Zastąp roboczy plik `lanwatch.sqlite` wybraną kopią.
4. Usuń pozostałe pliki `lanwatch.sqlite-wal` i `lanwatch.sqlite-shm` z roboczego
   katalogu — nie łącz starego WAL z przywróconą bazą.
5. Uruchom ponownie aplikację. Dla `DB_PATH` zastosuj te kroki do wskazanej bazy.

## Aktualizacja

Każde wydanie ma wersję `X.Y.Z`, wpis w `CHANGELOG.md`, zgodną wersję w README,
tag Git `vX.Y.Z` i GitHub Release. Nie przesuwaj ani nie nadpisuj opublikowanych tagów.

**Aktualizacja istniejącej instalacji:**

1. Zatrzymaj serwer i wykonaj kopię danych.
2. Pobierz pełny kod wydania (Source code ZIP) albo zaktualizuj repozytorium.
3. Podmień pliki programu, **zachowując katalog `data`** lub własną bazę z `DB_PATH`.
4. Uruchom `npm start`; migracje SQLite wykonają się automatycznie.
5. Odśwież Edge przez **Ctrl+F5** i sprawdź wersję w stopce.

Dla repozytorium Git użyj `git pull --ff-only`. Numer w `package.json` zasila
stopkę, komunikat startowy, log `server.started` i nagłówek HTTP
`X-Lanwatch-Version`.

**Kontrola i publikacja wydania:**

```powershell
npm test
npm run check:release
```

Kontrola porównuje wersję z `package.json`, nagłówek README, początek CHANGELOG
oraz — podczas publikacji taga — nazwę taga. Workflow **Actions → Release** można
uruchomić ręcznie z gałęzi `main`: uruchomi testy, utworzy nieużywany wcześniej
tag `vX.Y.Z` i GitHub Release z treścią pobraną z CHANGELOG. Alternatywnie tag
można utworzyć i wysłać samodzielnie:

```powershell
git tag -a vX.Y.Z -m "Lanwatch vX.Y.Z"
git push origin vX.Y.Z
```

Wysłanie taga uruchamia ten sam workflow. Publikacja nie przesuwa istniejących
tagów; jeśli tag już istnieje, workflow kończy się błędem zamiast go nadpisywać.
GitHub automatycznie udostępnia archiwa źródeł dla opublikowanego taga.

## Diagnostyka

Logi są w `data/logs/lanwatch.log`. Zachowywanych jest do 7 plików po około 5 MB.
Zawierają błędy, czasy żądań i ich `requestId`, przebieg monitorowania i kopii.
Treści formularzy nie są logowane.

Podgląd na żywo z drugiego PowerShell w katalogu projektu:

```powershell
Get-Content .\data\logs\lanwatch.log -Tail 40 -Wait
```

Jeśli interfejs nie odpowiada:

- Sprawdź, czy PowerShell z serwerem nadal działa i czy dostępne jest
  `http://127.0.0.1:3000/api/categories`.
- W Edge otwórz **F12 → Console / Network**. Włącz zachowywanie dziennika przed odświeżeniem.
- W klasycznej konsoli Windows naciśnij Esc, jeśli zaznaczenie tekstu wstrzymało zapis do konsoli.
- Zachowaj logi przed restartem. Przeglądarka przechowuje też do 100 ostatnich wpisów
  sesji w `sessionStorage` pod kluczem `lanwatch-diagnostics`.

Ostrzeżenie o opóźnieniu pętli zdarzeń powstaje po odzyskaniu możliwości wykonania
kodu; całkowicie zablokowany proces nie może zgłosić błędu w czasie blokady.

## Testy i rozwój

```powershell
npm test
```

Testy używają wbudowanego `node:test` i izolowanych baz tymczasowych.
GitHub Actions uruchamia je na Windows i Linux z Node.js 22 oraz 24.
Testy jednostkowe nie zastępują sprawdzenia rzeczywistego tunelu PowerShell na Windows.

Najważniejsze pliki:

| Plik / katalog | Odpowiedzialność |
| --- | --- |
| `server.js` | Lokalny HTTP i API, kolejka pingowania, cykle monitora. |
| `database.js` | SQLite, migracje, ewidencja i historia. |
| `ping.js`, `terminal.js` | Systemowy ping oraz uruchamianie tunelu SSH w PowerShell. |
| `backup.js`, `diagnostics.js` | Kopie w osobnym wątku i logi. |
| `snippets.js`, `checklist-store.js` | Przechowywanie i walidacja komend oraz checklist. |
| `public/` | Interfejs HTML, CSS i JavaScript. |

Przy zmianie funkcji zaktualizuj README i `CHANGELOG.md`. Nowe wydania otrzymują
wersję w `package.json`, zgodny nagłówek README, tag `vX.Y.Z` i GitHub Release.
Poprawki podnoszą ostatnią część numeru (`1.2.1`), nowe funkcje środkową (`1.3.0`),
a niezgodne zmiany wymagające dodatkowych kroków aktualizacji — pierwszą (`2.0.0`).

## Licencja

Kod Lanwatch jest udostępniony na licencji **MIT** — zobacz [LICENSE](LICENSE).
Copyright © 2026 Kamilowebski. Zewnętrzne narzędzia i Bootstrap zachowują własne licencje.
Dołączony Bootstrap ma licencję MIT w `public/vendor/bootstrap-LICENSE`; źródło
i informacje o kopii znajdują się w [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

W licznikach grup zapis „Grupa 2/6” oznacza 2 maszyny bez odpowiedzi z 6;
„? 3” oznacza 3 nieustalone wyniki. Analogiczny licznik „Zależności” dotyczy
wyłącznie maszyn spoza grupy. Pełny opis jest dostępny po najechaniu na licznik.
Mapa rozdziela połączone zestawy i wyróżnia bezpośrednie relacje wskazanej maszyny
przy najechaniu lub fokusie klawiatury. Kliknięcie nadal otwiera szczegóły.

Konfiguracja ma boczne menu i jedną sekcję widoczną naraz; zapamiętuje ostatni wybór.
Listy kategorii i lokalizacji przewijają się razem ze stroną. W monitorze nazwę
maszyny można kliknąć, aby otworzyć raport. Skrócone oznaczenia automatycznego
dodania i wskazówki mają pełną treść w podpowiedzi po najechaniu.

Kliknięcie pustego miejsca w wierszu grupy lub przycisku „Rozwiń” otwiera jej listę
i wykonuje ręczne sprawdzenie maszyn oraz wszystkich zależności pośrednich.
Zwijanie i odświeżanie widoku nie wysyłają dodatkowych pingów. Ponowne rozwinięcie
w trakcie sprawdzania korzysta z trwającej serii. Checkboxy i statusy zachowują
własne działanie; zaznaczanie tekstu nie rozwija grupy. Duże serie nadal pokazują
potwierdzenie, a ręczne sprawdzanie działa także podczas pauzy monitora.

Kolory wierszy rozróżniają również maszyny bez żadnego wyniku (szary), trwające
sprawdzanie rozwiniętej grupy (niebieski) i grupy z różnymi wynikami (bursztynowy).
Wynik nieustalony po wykonanym sprawdzeniu pozostaje fioletowy. Legenda znajduje
się nad tabelami monitora i ewidencji.

Przycisk **Zwiń wszystkie grupy** zamyka rozwinięcia na wszystkich stronach;
nie wysyła pingów i nie przerywa już uruchomionych sprawdzeń. Po sprawdzeniu grupy
pod jej nazwą pojawia się czas zakończenia i podsumowanie wyników całej serii,
łącznie z zależnościami. Od wersji 1.6.0 podsumowanie jest zapisywane w bazie i przywracane po restarcie.
Dotyczy konkretnego składu grupy i jej zależności w chwili sprawdzenia; zmiana składu
nie przenosi starego podsumowania. Same pomiary zapisują się jak dotychczas.
Filtr **Grupy z problemami** obejmuje grupy z maszyną lub zależnością pośrednią
bez odpowiedzi. Nie traktuje niesprawdzonych i nieustalonych wyników jako awarii.
Współpracuje z pozostałymi filtrami i zapamiętuje wybór w przeglądarce.

Zapisany adres IPv4 jest widoczny pod nazwą maszyny w ewidencji i monitorze.
Kliknięcie lub Enter na adresie kopiuje sam adres do schowka, bez pingowania
i otwierania raportu. Brak zapisanego IP nie tworzy pustego przycisku.
Sekcje konfiguracji zapamiętują wybór bez dodawania identyfikatora do URL.
Bezpośrednie odnośniki do sekcji nadal działają, ale po przejściu do innej
zakładki ich fragment jest usuwany, aby nie wymuszał powrotu po odświeżeniu.

### Zapisane widoki, zdarzenia i ręczne kopie (1.6.0)

W ewidencji i monitorze pasek **Zapisane widoki** pozwala nazwać bieżący zestaw
filtrów, zastosować zapisany widok albo go usunąć. Widoki są osobne dla obu zakładek;
baza mieści łącznie do 40. Nie zawierają zaznaczeń maszyn ani pauzy monitorowania.
Zastosowanie widoku nie uruchamia pingów. Widoki oraz podsumowania grup są częścią
bazy i jej pełnych kopii. Podsumowania sprzed aktualizacji nie są odtwarzane.

Przycisk **Zdarzenia** w szczegółach lub raporcie maszyny pokazuje pierwsze nieudane
sprawdzenie w serii, potwierdzenie awarii i powrót online. Rejestr zaczyna się od 1.6.0,
bez odtwarzania wcześniejszych wydarzeń. Wyniki nieustalone przerywają serię kolejnych
niepowodzeń; powrót online zamyka otwarty incydent. Zdarzenia pokazują chwile pomiarów,
a nie dokładny początek czy czas trwania awarii. Wyłączenie monitora lub zmiana hosta/IP
resetuje stan incydentu. Lista jest stronicowana po 50 wpisów. Od 1.7.0 usunięcie maszyny przenosi jej
zdarzenia do kosza razem z pozostałymi danymi (dziennik zmian ewidencji pozostaje osobną funkcją).

W **Konfiguracja → Kopie zapasowe** przycisk **Utwórz kopię teraz** wykonuje świeżą
kopię, nawet jeżeli kopia dzienna już istnieje. Pliki `lanwatch-manual-*.sqlite` powstają
w tym samym katalogu `backups`. Zachowywanych jest do 7 kopii ręcznych oraz osobno
7 dziennych; nowsza kopia ręczna nie zastępuje dziennej. Kopiowanie działa w osobnym
wątku, obejmuje zatwierdzone dane WAL, a komunikat sukcesu pojawia się po ukończeniu.
Przy trwającej kopii kolejne żądanie jest odrzucane z komunikatem. Kopie nie są
wysyłane do internetu. Przywracanie wykonuje się zgodnie z wcześniejszą instrukcją.

Kliknięcie pustego miejsca w wierszu pojedynczej maszyny w ewidencji
uruchamia ping wyłącznie tej maszyny, także gdy należy do grupy. W monitorze
kliknięcie pustego miejsca wiersza otwiera raport bez wykonywania pingu. Kliknięcie wiersza
grupy nadal rozwija grupę i sprawdza ją wraz z zależnościami. Przyciski, kopiowanie IP,
checkboxy i zaznaczanie tekstu nie uruchamiają dodatkowego pingu wiersza. Niebieskie
tło wskazuje trwające sprawdzenie; kolejne kliknięcia wiersza nie dublują go.

Wybranie zapisanego widoku z listy natychmiast stosuje jego filtry, bez dodatkowego
przycisku. Zapisanie nowego widoku nie uruchamia sprawdzania dostępności.

### Dziennik prac, tagi, szablony i kosz (1.7.0)

**Dziennik prac i tagi** otworzysz ze szczegółów maszyny; dziennik jest dostępny także
z jej raportu. Trwałe wpisy (do 5000 znaków) nie znikają po wyłączeniu monitorowania.
Wpisy mają datę utworzenia, stronicowanie po 50 i możliwość usunięcia po potwierdzeniu.
Tagi wpisuj po przecinku: do 12 tagów po 40 znaków. Są normalizowane do małych liter
i deduplikowane. Widać je przy maszynie; ewidencja ma filtr tagu, a monitor wyszukuje
również po tagach. Zapisane widoki ewidencji zapamiętują filtr tagu.

**Konfiguracja → Szablony** pozwala zapisać do 50 zestawów domyślnych pól. Szablon
można też przygotować ze szczegółów istniejącej maszyny, a następnie nazwać i zapisać.
Przy dodawaniu nowej maszyny wybierz szablon z listy; host i IP pozostają do podania.
Szablon kopiuje kategorię, lokalizację, grupę, opis, linię, numerator i tagi. Jeśli jego
kategoria lub lokalizacja już nie istnieje, należy wybrać je ręcznie przed zapisem.
Zastosowanie szablonu samo nie dodaje maszyny ani nie uruchamia pingów.

Usunięcie maszyny przenosi ją do **Konfiguracja → Kosz**. Z aktywnego monitora
znika, lecz kosz przechowuje dane maszyny, historię pomiarów, ustawienia i notatkę
monitora, zdarzenia, dziennik prac, tagi oraz ulubione. Przywracanie nie nadpisuje
aktywnej maszyny o tym samym hoście lub IP — konflikt pozostawia dane w koszu.
Brakująca kategoria lub lokalizacja jest odtwarzana. Przywracany jest zapisany stan
monitorowania; globalne i grupowe pauzy nadal obowiązują. Zależności wracają, gdy oba
urządzenia są aktywne, także przy przywracaniu w różnej kolejności. Historię po
przywróceniu nadal ogranicza ustawiona retencja. Kosz nie jest opróżniany automatycznie;
**Usuń na zawsze** wymaga potwierdzenia i kasuje zapisane tam dane danej maszyny.
Maszyn usuniętych przed aktualizacją do 1.7.0 nie można odzyskać przez nowy kosz.

W raporcie **Porównaj okresy** pozwala wybrać dwa przedziały dat, każdy do 30 dni.
Domyślnie porównuje ostatnie 24 godziny z poprzednimi 24 godzinami. Przedziały obejmują
początek i wykluczają koniec, aby granicznego pomiaru nie liczyć dwa razy. Statystyki
obejmują wszystkie zachowane pomiary, nie próbkę punktów z wykresu. Pokazują liczbę
wyników online, bez odpowiedzi i nieustalonych, udział online oraz średnie opóźnienie
z poprawnych odpowiedzi. **To udział sprawdzeń, nie procent czasu działania.**
Brak pomiarów jest oznaczony kreską, a okres ucięty retencją ma wyraźny komunikat.
Wynik porównania można dołączyć do wydruku PDF, pozostawiając tę sekcję otwartą.

Wszystkie nowe dane są w bazie SQLite i pełnych kopiach. CSV ewidencji ich nie przenosi.

### Tymczasowy adres IPv4 z DNS (1.8.0)

Jeżeli maszyna nie ma wpisanego stałego IP, sprawdzenie nazwy hosta zapamiętuje
rozpoznany prywatny IPv4. Adres pojawia się pod nazwą z oznaczeniem **DNS · tymczasowe**,
można go skopiować i wyszukać w ewidencji, monitorze oraz wyborze zależności.
Podpowiedź przy oznaczeniu pokazuje datę ostatniego rozpoznania.

Nie jest to zmiana pola IP maszyny: kolejne sprawdzenia nadal zaczynają od nazwy
hosta i ponownego rozpoznania DNS. Adres zostaje odświeżony także wtedy, gdy DNS
zadziałał, ale ICMP nie odpowiedziało. Po błędzie DNS pozostaje ostatni znany adres
z dawną datą; nie dowodzi on bieżącego przypisania. Dane przetrwają restart.
Zmiana nazwy hosta lub wpisanego IP usuwa tymczasowy adres wraz z bieżącym statusem.
Stały IP, jeśli jest wpisany, nadal ma pierwszeństwo. CSV i szablony nie promują
tymczasowego adresu do stałego IP.

W historii zmian pełne dane dodanej, usuniętej lub przywróconej maszyny rozwija
się przyciskiem „Pokaż dane maszyny”. Długie pola mają ograniczony obszar
przewijania i nie powiększają całej tabeli.

## TigerVNC (Windows)

Zainstaluj **TigerVNC Viewer** na komputerze, na którym działa serwer Lanwatch.
W **Konfiguracja → TigerVNC** wpisz pełną ścieżkę, np.
`C:\Program Files\TigerVNC\vncviewer.exe`, bez cudzysłowów i argumentów, i kliknij
**Zapisz**. Wyczyszczenie i zapisanie pola wyłącza uruchamianie. Ścieżka pozostaje
w bazie danych, także po restarcie i w kopiach zapasowych.

Przy maszynie wybierz **⋯ → TigerVNC**:

- **Terminal:** Lanwatch otwiera widoczne okno PowerShell i uruchamia systemowy
  OpenSSH z tunelem IPv4, np. `ssh -4 -L 127.0.0.1:49675:localhost:5900 user@HOST`.
  Port lokalny jest przydzielany automatycznie i zapamiętywany osobno dla hosta,
  dzięki czemu można utrzymywać kilka połączeń jednocześnie. TigerVNC łączy się
  z `127.0.0.1::49675`. Tunel nasłuchuje wyłącznie na IPv4 loopback komputera
  z Lanwatch — nie jest udostępniany w LAN. Zamknięcie okna PowerShell kończy tunel.
  Aplikacja sprawdza gotowość konkretnego portu przed uruchomieniem Viewera.
- **Inne kategorie:** Viewer łączy się bezpośrednio do wpisanego IP, a bez niego
  do prywatnego IPv4 rozpoznanego z nazwy hosta. Domyślny port VNC: **5900**.
  Zapamiętane tymczasowe IP nie zastępuje aktualnego rozpoznania DNS.

Program uruchamia się **na komputerze z serwerem**, nie na innym komputerze
przeglądarki. Aplikacja nie instaluje Viewera i nie przechowuje hasła VNC;
uwierzytelnianie odbywa się w samym TigerVNC. Komunikat „uruchomiono” potwierdza
start programu, a nie zestawienie połączenia. Na systemach innych niż Windows
przycisk zwraca informację o braku obsługi uruchamiania.

## Autor

**Kamilowebski** · [GitHub](https://github.com/Kamilowebski) · licencja MIT.
