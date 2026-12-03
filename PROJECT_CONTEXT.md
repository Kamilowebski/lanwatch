# Kontekst projektu Lanwatch

Ostatnia aktualizacja: 2026-12-03, wersja 1.12.1.
Ten plik opisuje stan projektu i uzgodnienia z właścicielem; nie zawiera sekretów
ani rzeczywistych danych sieci. Przed kolejnymi zmianami sprawdź bieżący kod,
CHANGELOG i stan repozytorium — opis nie zastępuje ich weryfikacji.

## Projekt

- Repozytorium: https://github.com/Kamilowebski/lanwatch, gałąź `main`.
- Lokalna aplikacja po polsku: ewidencja maszyn, grupy i zależności, monitor,
  raporty dostępności, dziennik zmian, komendy do kopiowania, konfiguracja.
- Node.js >=22.13.0, wbudowane SQLite, bez zależności npm do działania.
- Start: `npm start`; testy: `npm test` (`node --test`).
- Serwer: `server.js`; baza/migracje: `database.js`; ICMP/DNS: `ping.js`;
  SSH/PowerShell: `terminal.js`; frontend: `public/` (bez bundlera).
- Pliki statyczne mają jawną mapę dozwolonych ścieżek w `server.js`.
  Nowy plik CSS/JS trzeba dopisać do tej mapy.
- Baza standardowo `data/lanwatch.sqlite`; testy izoluj przez `DB_PATH`.
  Port przez `PORT` (domyślnie 3000). Nigdy nie testuj destrukcyjnie na bazie użytkownika.

## Uzgodnienia właściciela

- Dostęp wyłącznie przez localhost `127.0.0.1`, bez udostępniania panelu przez LAN.
- Priorytet: systemowy ping, OpenSSH i Windows PowerShell. Zachować widoczność
  działań i walidację, nie dodawać mechanizmów ukrywania ruchu lub omijania kontroli.
- Obsługujemy IPv4; walidacja również na serwerze. Operacje sieciowe ograniczone
  do dozwolonych adresów prywatnych/link-local.
- Biblioteka komend służy wyłącznie do kopiowania — bez uruchamiania snippetów.
- Wyszukiwanie i kopiowanie IP jest potrzebne. Dla hosta bez stałego IP zapisujemy
  osobno ostatni rozpoznany prywatny IPv4 i datę. Nadal sprawdzamy nazwę hosta;
  cache nie zastępuje `devices.ip`, nie staje się stałym IP w CSV/szablonach.
- Zachować backupy, historię, notatki monitora i dane użytkownika przy aktualizacji.
- Użytkownik preferuje wykonanie zmian i push po ich sprawdzeniu; wersjonować
  zmiany i aktualizować CHANGELOG. Tworzyć Release, gdy o niego poprosi.
- Na prośbę właściciela utrzymywać ten plik jako pamięć kontekstu projektu.

## Interfejs od 1.9.0

- Mniej elementów widocznych jednocześnie. Wyszukiwarka i szybkie filtry zawsze
  dostępne; dodatkowe filtry, CSV/mapa oraz pauza monitora domyślnie zwinięte.
- Od 1.9.1 legenda statusów w obu zakładkach jest domyślnie rozwinięta.
- Ikona karty: `public/favicon.svg`; metadane opisu i autora Kamilowebski
  w `public/index.html`. Panel lokalny ma noindex/nofollow.
- Podsumowanie w jednym spokojnym pasku. Wspólny motyw w `public/modern.css`
  nakładany po bazowym `styles.css`, jasny/ciemny, morski akcent.
- Zapisane widoki istnieją w bazie, ale ich panel jest domyślnie ukryty.
  Konfiguracja → Wygląd → Zapisane widoki: checkbox `saved-views-setting`.
- Preferencja `lanwatch-saved-views-visible` w localStorage, działa natychmiast
  w obu zakładkach. Wyłączenie nie usuwa zapisów ani nie zmienia filtrów.
- `workspace-tools.js` obsługuje zapisane widoki; `layout.js` sekcje konfiguracji,
  legendę i licznik aktywnych dodatkowych filtrów.
- Kliknięcie pustego miejsca w wierszu maszyny uruchamia ping; grupę rozwija
  i sprawdza; w monitorze otwiera raport. Nie przechwytywać kontrolek i kopii IP.
- Aktualizacje statusu/IP nie mogą gubić kursora ani szkicu notatki w monitorze.

## Sprawdzanie i publikowanie

1. Sprawdź remote, branch, lokalne zmiany i ewentualne instrukcje AGENTS.md.
   Nie nadpisuj zmian użytkownika.
2. Zmień kod, wersję package.json, CHANGELOG i dokumentację stosownie do zakresu.
3. Uruchom `npm test` oraz sprawdź przepływy UI w przeglądarce przy zmianach UI.
   Testy HTTP potrzebują możliwości nasłuchiwania lokalnego; ograniczenie
   sandboxa nie oznacza błędu aplikacji.
4. Weryfikuj jasny/ciemny motyw, ekran 1440/1024 i wąski; przewijanie tabel
   powinno pozostać wewnątrz tabel, nie rozszerzać całej strony.
5. Commit i push zgodnie z żądaniem użytkownika. Sprawdź GitHub Actions po pushu.
   Nie przesuwaj opublikowanych tagów; poprawkę wydawaj z kolejnym numerem.
6. Przy zamówionym Release użyj zweryfikowanego taga i opisu po polsku.
   Archiwum źródeł GitHuba jest pełnym kodem projektu. Jeśli przesyłanie własnych
   assetów jest niedostępne, podaj Source code (zip) i/lub lokalną paczkę.
7. Przy aktualizacji użytkownik zachowuje `data`, restartuje serwer i robi Ctrl+F5.

## Weryfikacja 1.9.0

- 75 testów Node przeszło lokalnie.
- Scenariusz UI sprawdza domyślne ukrycie widoków, ich włączenie/wyłączenie,
  pamiętanie ustawienia po odświeżeniu i zachowanie zapisów w bazie; dodatkowo
  filtry, licznik, reset oraz nawigację we wszystkich zakładkach i oba motywy.
- Dane i zrzuty używane do sprawdzenia UI są syntetyczne, w oddzielnej bazie.

## Weryfikacja 1.9.1

- 75 testów Node przeszło lokalnie.
- Sprawdzono w Chromium metadane autora/opisu/tytułu, poprawną odpowiedź SVG
  oraz domyślne rozwinięcie obu legend i ręczne zwijanie.
- Powtórzono scenariusz widoków, filtrów, obu motywów i szerokości 1440/1024/390.

## TigerVNC od 1.10.0 — ważne rozróżnienie

- Żądanie właściciela: przycisk TigerVNC w menu trzech kropek i konfigurowalna
  ścieżka do programu w osobnej sekcji Konfiguracja → TigerVNC.
- Wyraźne doprecyzowanie: **Terminale nie łączą się bezpośrednio po IP/hoście**.
  Najpierw użytkownik otwiera istniejącą akcję „Tunel VNC” i loguje się przez SSH
  w PowerShell. Dopiero TigerVNC łączy się do `localhost::5900` (jawny port TCP).
- `vnc.js` sprawdza lokalny port 127.0.0.1:5900 przed uruchomieniem dla Terminala.
  Sprawdzenie wykrywa nasłuch, nie identyfikuje docelowego terminala: użytkownik
  ma zamknąć poprzedni tunel przed przełączeniem. Nie uruchamiamy SSH automatycznie.
- Pozostałe kategorie: stały IP albo nowo rozpoznany prywatny IPv4 z hosta.
- `app_settings.tigervnc_path`, endpoint `/api/tigervnc/settings` GET/PUT;
  uruchomienie `/api/devices/:id/tigervnc` POST. Operacje natywne i zapis wymagają
  lokalnego, zgodnego Origin tak samo jak SSH. Nie naruszać istniejącego /api/settings.
- Ścieżka do lokalnego vncviewer.exe/tigervncviewer.exe, bez argumentów i UNC.
  `spawn` bez powłoki, osobna tablica argumentów, widoczne okno, tylko Windows.
- Program otwiera się na komputerze serwera; hasła i nawiązanie połączenia
  obsługuje TigerVNC, aplikacja potwierdza jedynie start procesu.
- Weryfikacja: 81 testów Node (w tym 6 nowych), VM sprawdza uruchamianie Windows,
  test HTTP trwałość ustawień i Origin; Chromium sprawdza formularz i menu.
  Rzeczywistego okna TigerVNC/PowerShell na Windows nie uruchamiano w środowisku Linux.

## Interfejs od 1.11.0

- Wzorzec: załączony przez właściciela lanwatch-prototype.html. Przeniesiono
  język wizualny, a nie demonstracyjne dane ani uproszczone operacje.
- Lewa nawigacja 190 px (52 px na małym ekranie), ikony SVG, grafitowy motyw
  ciemny i szałwiowy akcent. Zachowane oba motywy i zapisane preferencje.
- Szczegóły maszyny jako prawy panel boczny; wszystkie dotychczasowe dialogi
  oraz identyfikatory kontrolek i logika API pozostają.
- Weryfikacja: 81 testów Node; Chromium: pięć zakładek w obu motywach przy
  1440/1024/390 px, otwieranie i zamykanie wszystkich 10 dialogów w obu motywach,
  dodatkowo zapisane widoki, filtry i ich reset. Testy dialogów obejmują warstwę
  wizualną i otwieranie/zamykanie, nie każdą kombinację danych formularzy.

- Poprawka 1.11.1: tło grupy i hover nie mogą nadpisywać koloru data-status;
  kolor obejmuje wszystkie komórki również podczas najechania kursorem.

- 1.11.2: na żądanie właściciela usunięto dashboard Maszyn i filtr „Tylko problemy”
  z Monitora (również stosowanie go ze starych zapisanych widoków). Kafelki komend
  są bardziej zwarte; kopiowanie nadal obejmuje pełną treść.

- 1.11.3: szczegóły maszyny mają rozwijane dodatkowe akcje, niższe wiersze,
  obramowanie końca rozwiniętej grupy; bez liczników pod nazwą grupy.
- Kliknięcie przyciemnionego tła zamyka szczegóły maszyny; kliknięcia wewnątrz
  i przeciąganie od środka do tła nie zamykają panelu.

- 1.12.0: narzędzia CSV/mapa w konfiguracji; formularz cyklu monitora w zwijanym
  sterowaniu monitora. Wiersze mają wrapper o stałej wysokości, tabela stabilny
  obszar przewijania. Kafelki komend równej wysokości z przewijaniem.
- 1.12.0: właściciel zlecił połączenie gałęzi eksperymentalnej z main i Release.
  Sprawdzone 81 testów oraz UI obu motywów, równe wiersze, mapa z konfiguracji
  i zapis ustawień cyklu z rozwijanego sterowania monitora.

- Korekta właściciela 1.12.1: BEZ wewnętrznego przewijania głównej listy maszyn
  i BEZ scrollowania komórek. Lista przewija się z całą stroną; długie wartości
  wizualnie skrócone, pełne dane w szczegółach/podpowiedziach. Nie przywracać
  ograniczonej wysokości obszaru tabeli ani overflow:auto w komórkach.
