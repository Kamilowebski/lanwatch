# Kontekst projektu Lanwatch

Ostatnia aktualizacja: 2026-12-20, wersja 1.25.0.
Ten plik opisuje stan projektu i uzgodnienia z właścicielem; nie zawiera sekretów
ani rzeczywistych danych sieci. Przed kolejnymi zmianami sprawdź bieżący kod,
CHANGELOG i stan repozytorium — opis nie zastępuje ich weryfikacji.

## Projekt

- Checklisty 1.23.0: biblioteka list/kafelków, zarządzanie kategoriami z podkategoriami, tagi i metadane procedur, typy kroków, osobne zdjęcia z realizacji, nazwa i wykonawca realizacji, eksport pojedynczej procedury. Migracje SQLite są wykonywane przy starcie i zachowują istniejące rekordy.

- Repozytorium: https://github.com/Kamilowebski/lanwatch, gałąź `main`.
- Lokalna aplikacja po polsku: ewidencja maszyn, grupy i zależności, monitor,
  raporty dostępności, dziennik zmian, komendy do kopiowania, checklisty i konfiguracja.
- Node.js >=22.13.0, wbudowane SQLite, bez zależności npm do działania.
- Start: `npm start`; testy: `npm test` (`node --test`).
- Serwer: `server.js`; baza/migracje: `database.js`; LAN Scanner: `lan-scanner.js` (osobny plik konfiguracji `data/lan-scanner.json`); ICMP/DNS: `ping.js`;
  SSH/PowerShell: `terminal.js`; frontend: `public/` (bez bundlera).
- Pliki statyczne mają jawną mapę dozwolonych ścieżek w `server.js`.
  Nowy plik CSS/JS trzeba dopisać do tej mapy.
- Baza standardowo `data/lanwatch.sqlite`; testy izoluj przez `DB_PATH`.
  Port przez `PORT` (domyślnie 3000). Nigdy nie testuj destrukcyjnie na bazie użytkownika.

## Uzgodnienia właściciela

- Dostęp wyłącznie przez localhost `127.0.0.1`, bez udostępniania panelu przez LAN.
- Priorytet: systemowy ping, OpenSSH i Windows PowerShell. Zachować widoczność
  działań i walidację, nie dodawać mechanizmów ukrywania ruchu lub omijania kontroli.
- Przyciski akcji maszyn są implementowane w kodzie, ale ich przypisania konfiguruje się osobno dla każdej kategorii w Konfiguracja → Przyciski. Dostępny jest też przycisk SSH otwierający osobne okno PowerShell bez tunelu; nazwy użytkowników SSH można nadpisywać per kategoria, a puste pole dziedziczy ustawienie globalne. Nadpisanie działa dla SSH i TunelVNC. Konfiguracja jest przechowywana w SQLite; domyślne akcje: Drukarka → WWW, Terminal → TunelVNC, pozostałe → TigerVNC. TigerVNC oznacza połączenie bezpośrednie, TunelVNC uruchamia SSH i dopiero potem Viewer.
- Obsługujemy IPv4; walidacja również na serwerze. Operacje sieciowe ograniczone
  do dozwolonych adresów prywatnych/link-local.
- Biblioteka komend służy wyłącznie do kopiowania — bez uruchamiania snippetów.
- LAN Scanner jest osobnym modułem lokalnym; domyślnie nie ma zatwierdzonych podsieci. Wyłącznie prywatne IPv4 RFC1918, jawna lista allowlist, globalne wykluczenia, max 4096 adresów/skan, max 24 równoległe adresy i jeden aktywny job. TCP connect, ICMP, reverse DNS i fallback NetBIOS na Windows. Konfiguracja `lan-scanner.json` wymaga osobnej kopii obok SQLite.
- Wyszukiwanie i kopiowanie IP jest potrzebne. Dla hosta bez stałego IP zapisujemy
  osobno ostatni rozpoznany prywatny IPv4 i datę. Nadal sprawdzamy nazwę hosta;
  cache nie zastępuje `devices.ip`, nie staje się stałym IP w CSV/szablonach.
- Zachować backupy, historię, notatki monitora i dane użytkownika przy aktualizacji.
- Użytkownik preferuje wykonanie zmian i push po ich sprawdzeniu; każda wersja
  wymaga aktualizacji package.json, README i CHANGELOG, kontroli metadanych,
  taga `vX.Y.Z` i GitHub Release. Nie przesuwać ani nie nadpisywać istniejących tagów.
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

## Karty urządzeń i LANWatch Android 1.25.0

- Okno szczegółów jest kartą urządzenia. `public/machine-card.js` generuje lokalny QR na bazie `auditUid` i udostępnia wydruk A4/PDF oraz PNG.
- Pola ewidencyjne: producent, model, numer seryjny, numer inwentarzowy i zdjęcie JPG/PNG/WebP do 1,5 MB. Dane zapisuje SQLite w `devices`; migracje nie usuwają istniejących rekordów.
- Karta otwierana jest z przycisku nazwy hosta i menu akcji w wierszach, więc działa także dla maszyn należących do grup.
- `public/machine-card.js` szyfruje migawkę karty AES-256-GCM; format: `LANWATCH:1:<Base64(nonce || ciphertext || tag)>`. Klucz 32 B jest utrzymywany w localStorage przeglądarki desktop.
- Kod parowania: `LANWATCH-KEY:1:<Base64(32 B klucza)>`; należy go zeskanować tylko na zaufanym telefonie. Nie udostępniać zrzutów ekranu.
- Projekt Android znajduje się w `android/`, używa CameraX/ML Kit, Android Keystore oraz lokalnego zapisu historii i ulubionych. Nie łączy się z siecią.
- `public/machine-card.css` zawiera style ekranu i wydruku; `server.js` jawnie udostępnia nowe pliki statyczne.

## Sprawdzanie i publikowanie

1. Sprawdź remote, branch, lokalne zmiany i ewentualne instrukcje AGENTS.md.
   Nie nadpisuj zmian użytkownika.
2. Zmień kod, wersję package.json, CHANGELOG i dokumentację stosownie do zakresu.
3. Uruchom `npm test` oraz sprawdź przepływy UI w przeglądarce przy zmianach UI.
   Testy HTTP potrzebują możliwości nasłuchiwania lokalnego; ograniczenie
   sandboxa nie oznacza błędu aplikacji.
4. Weryfikuj jasny/ciemny motyw, ekran 1440/1024 i wąski; przewijanie tabel
   powinno pozostać wewnątrz tabel, nie rozszerzać całej strony.
5. Przed commitem zaktualizuj package.json, README i CHANGELOG; uruchom `npm test`
   oraz `npm run check:release`. Workflow CI sprawdza testy i zgodność metadanych.
6. Każde wydanie ma tag `vX.Y.Z`. Workflow `.github/workflows/release.yml` można
   uruchomić z Actions na `main`: testuje, tworzy nieużywany tag i GitHub Release.
   Push ręcznie utworzonego taga uruchamia ten sam proces. Nigdy nie przesuwaj
   opublikowanego taga; poprawkę wydawaj z kolejnym numerem. Release ma notatki
   wyciągnięte z CHANGELOG, a GitHub zapewnia Source code ZIP/TAR.GZ.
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

## TigerVNC — aktualny stan

- TigerVNC Viewer jest uruchamiany na komputerze z serwerem Lanwatch; ścieżka
  do lokalnego `vncviewer.exe` jest zapisywana w konfiguracji.
- Dla kategorii Terminal Lanwatch automatycznie otwiera widoczne okno PowerShell
  i uruchamia systemowy OpenSSH z `ssh -4`. Przekierowanie ma postać
  `-L 127.0.0.1:PORT:localhost:5900`; nasłuch jest wyłącznie na IPv4 loopback.
- Port lokalny jest przydzielany automatycznie i zapamiętywany osobno dla hosta,
  aby obsługiwać równoczesne tunele. TigerVNC otrzymuje cel
  `127.0.0.1::PORT`. Gotowość sprawdzana jest na dokładnym lokalnym porcie.
- Zamknięcie okna PowerShell kończy tunel. Lanwatch nie przechowuje haseł SSH
  ani VNC; uwierzytelnianie SSH obsługuje OpenSSH, a VNC sam Viewer.
- Inne kategorie łączą się do prywatnego IPv4 urządzenia; nazwa hosta jest
  rozwiązywana i walidowana przed uruchomieniem Viewera. Nie używać IPv6.
- Testy obejmują argumenty SSH, bezpieczne hosty/użytkowników, porty równoczesne,
  nasłuch loopback, błędy uruchomienia i ochronę endpointów HTTP.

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


## Stan projektu 1.15.0 — 2026-12-17

- Wersja aplikacji: 1.15.0. README, package.json i początek CHANGELOG muszą
  wskazywać tę samą wersję; `npm run check:release` sprawdza spójność.
- Wyszukiwanie ewidencji obejmuje numer linii; numer linii wyświetla się inline
  pomiędzy nazwą hosta a tagami.
- Tagi urządzeń są wyświetlane kompaktowo w tym samym wierszu co nazwa hosta.
- Tunel TigerVNC dla terminala wiąże port wyłącznie z 127.0.0.1; lokalny port
  jest odrębny dla hosta, a Viewer łączy się z 127.0.0.1 na tym porcie.
- Istniejące testy integracyjne/regresyjne obejmują m.in. API, migracje, bazę,
  backupy, historię, monitoring, bezpieczeństwo HTTP, SSH i TigerVNC.
- Diagnostyka serwera i przeglądarki zachowuje requestId; logi JSON można korelować
  przez to pole. Komunikaty ostrzeżeń i błędów w konsoli również je pokazują.
- 1.16.0: zakładka Checklisty korzysta z `checklist-store.js` i tabeli SQLite `checklists`;
  API `/api/checklists` obsługuje CRUD. Frontend `public/checklists.js` zapisuje
  również stan zaznaczonych kroków. Od 1.16.1 kroki mogą przechowywać zdjęcia JPG/PNG/WebP
  jako zmniejszone data URL w JSON kroków; limit to 8 zdjęć i 5 MB na checklistę.
  Podgląd zdjęć jest dostępny w edycji i widoku instrukcji, a wydruk zawiera zdjęcia.
  Endpoint checklist przyjmuje maksymalnie 8 MB JSON. Wydruk checklisty otwiera dokument do druku,
  który można zapisać jako PDF z poziomu przeglądarki.
- Wydania publikować workflow Release; nie tworzyć ponownie ani nie przesuwać
  taga, który już istnieje.
