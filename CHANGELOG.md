# Historia zmian Lanwatch

## 1.25.5 — 2026-12-21

- Przeniesiono klienta API do osobnego `api.js`, ładowanego przed wszystkimi modułami interfejsu. Usuwa to zależność od kolejności i zakresu `app.js`, także dla narzędzi inwentaryzacji.
- Dodano test regresji kolejności ładowania i globalnej dostępności API.


## 1.25.4 — 2026-12-21

- Naprawiono dostępność wspólnego klienta API dla niezależnych modułów przeglądarki przez jawne udostępnienie `window.api`.
- Dodano test regresji sprawdzający eksport klienta API.


## 1.25.3 — 2026-12-21

- Naprawiono niezależny błąd `readPreference is not defined` w module zapisanych widoków. `workspace-tools.js` ma własne bezpieczne helpery preferencji i nie zależy od zakresu `app.js`.
- Dodano test regresji sprawdzający samodzielność modułu zapisanych widoków.


## 1.25.2 — 2026-12-21

- Naprawiono błąd `readPreference is not defined` w konfiguracji: osobny skrypt układu definiuje własne, bezpieczne odczytywanie i zapisywanie preferencji przeglądarki.
- Dodano test regresji sprawdzający dostępność helperów preferencji w skrypcie układu i obsługę zablokowanego magazynu przeglądarki.


## 1.25.1 — 2026-12-21

- Uporządkowano checklisty: podstawowe akcje są widoczne, rzadziej używane przeniesiono do menu „Więcej”.
- Opcje dodatkowe procedury i kroku są domyślnie zwinięte, dzięki czemu edytor jest krótszy i czytelniejszy.
- Po dodaniu kroku edytor automatycznie przewija do nowego elementu i ustawia na nim fokus.


## 1.25.0 — 2026-12-20

- Kody QR kart maszyn zawierają zaszyfrowaną migawkę danych, chronioną AES-256-GCM; dane nie są wysyłane do sieci.
- Dodano kod parowania Android do przekazania 256-bitowego klucza szyfrującego do aplikacji mobilnej.
- Dodano natywny projekt LANWatch Android: skanowanie QR, odszyfrowanie offline, karta maszyny, historia i ulubione.
- Klucz Android jest przechowywany lokalnie w postaci opakowanej kluczem Android Keystore.


## 1.24.0 — 2026-12-18

- Zastąpiono okno szczegółów rozbudowaną kartą urządzenia z identyfikacją, statusem, danymi ewidencyjnymi, producentem, modelem, numerem seryjnym i inwentarzowym.
- Karta jest dostępna z wiersza każdej maszyny, również wewnątrz grup; zachowano dotychczasowe akcje, zależności, tagi, dziennik i historię dostępności.
- Dodano lokalne zdjęcie urządzenia (JPG/PNG/WebP do 1,5 MB), drukowanie karty A4 i zapis PDF oraz pobieranie kodu QR PNG generowanego offline.
- Dodano bezpieczną migrację SQLite nowych pól bez utraty istniejących danych.

## 1.23.0 — 2026-12-18

- Rozbudowano bibliotekę checklist: widok listy/kafelków, sortowanie, filtrowanie archiwum oraz wyszukiwanie w treści kroków, ostrzeżeniach, komendach i tagach.
- Dodano zarządzanie kategoriami i podkategoriami: tworzenie, zmiana nazwy, kolor, ikona oraz bezpieczne przenoszenie procedur przy usuwaniu kategorii.
- Procedury mogą zawierać wymagania wstępne, tagi, szacowany czas i informację o wymaganych uprawnieniach administratora.
- Kroki obsługują oznaczenie opcjonalności, potwierdzenie wykonania i etykietę pola wyniku.
- Realizacje otrzymują własną nazwę i wykonawcę; można do nich dodawać osobne zdjęcia dokumentujące wykonanie.
- Dodano eksport pojedynczej procedury JSON obok eksportu całej biblioteki.

## 1.22.0 — 2026-12-18

- Przebudowano Checklisty na bibliotekę procedur, osobny widok wykonywania i historię zakończonych/anulowanych realizacji.
- Jedna procedura może mieć wiele niezależnych wykonań; każde zapisuje własny postęp, notatki, status, czas oraz opcjonalne powiązanie z maszyną z ewidencji (nazwa i IPv4 są zapisywane jako migawka).
- Dodano automatyczny zapis postępu, wstrzymywanie i wznawianie, kontrolowane zakończenie po wykonaniu wszystkich kroków oraz zachowanie historii po usunięciu procedury.
- Rozszerzono kroki o galerię do 20 zdjęć na checklistę, powiększanie, kopiowalne bloki kodu, ostrzeżenia, szacowany czas oraz formatowanie Markdown z bezpiecznymi linkami.
- Dodano import i eksport całej biblioteki procedur w formacie JSON.
- Dodano kategorie, ulubione, archiwum, duplikowanie, historię wersji i przywracanie poprzedniej wersji; rozpoczęte wykonania pozostają niezmiennymi migawkami procedury.
- Dotychczasowy postęp zaznaczony w starych checklistach jest przenoszony do osobnych aktywnych realizacji; istniejące dane i zdjęcia pozostają zachowane.

## 1.21.0 — 2026-12-17
## 1.21.0 — 2026-12-17

- Dodano osobny moduł LAN Scanner z wykrywaniem hostów IPv4, reverse DNS i rozpoznawaniem NetBIOS w Windows.
- Dodano skanowanie TCP w zatwierdzonych prywatnych podsieciach, skan portów pojedynczego IP, postęp i zatrzymywanie zadań.
- Dodano globalne wykluczenia IP/CIDR (m.in. kanarki), ręczne dodawanie wykrytych urządzeń do inwentarza i historię ostatnich skanów.
- Zabezpieczono skaner listą jawnie zatwierdzonych podsieci RFC1918, limitem 4096 adresów na skan i ograniczeniem współbieżności; brak zatwierdzonych podsieci blokuje skanowanie.

## 1.20.0 — 2026-12-17

- Dodano trwałe wyłączanie pingowania dla wybranej maszyny z poziomu szczegółów. Pomijana maszyna nie jest pingowana ręcznie ani automatycznie i nie wpływa na status grupy ani licznik dostępności.
- Dodano osobny szary status „Ping wyłączony”; ustawienie jest zachowywane w bazie i widoczne również w Monitorze.

## 1.19.0 — 2026-12-17

- Wydłużono ważność zielonego statusu online z 5 minut do 8 godzin; po tym czasie status przechodzi w nieustalony.
- Dodano trwałe ukrywanie maszyn w tabeli bez usuwania danych. Ukryte maszyny pozostają dostępne przez wyszukiwarkę, także po nazwie hosta i adresie IP, i są oznaczone w wynikach.
- Dodano przywracanie ukrytych maszyn do tabeli bezpośrednio z karty szczegółów.

## 1.18.0 — 2026-12-17

- Dodano przycisk SSH uruchamiający osobne, widoczne okno PowerShell z połączeniem `ssh -4 użytkownik@IPv4`, bez tunelowania portów.
- Dodano możliwość ustawienia innej nazwy użytkownika SSH dla każdej kategorii. Puste pole dziedziczy globalną nazwę z ustawień SSH.
- Nazwa kategorii jest stosowana zarówno przez przycisk SSH, jak i TunelVNC.


## 1.17.0 — 2026-12-17

- Dodano konfigurację przycisków akcji osobno dla każdej kategorii maszyn; dostępne akcje są definiowane w kodzie, a użytkownik może je przypisywać i usuwać w ustawieniach.
- Drukarki domyślnie otrzymują przycisk WWW otwierający panel pod adresem IPv4; terminale mają osobny przycisk TunelVNC, a TigerVNC uruchamia połączenie bezpośrednie.
- Konfiguracja przycisków jest przechowywana w SQLite i zachowuje się po restarcie aplikacji.


## 1.16.1 — 2026-12-17

- Checklisty obsługują zdjęcia przypisane do poszczególnych kroków: dodawanie, podgląd, zmiana i usuwanie.
- Zdjęcia są automatycznie zmniejszane w przeglądarce, przechowywane w SQLite razem z checklistą i uwzględniane w wydruku / PDF.
- Dodano walidację formatu i rozmiaru: JPG/PNG/WebP, maksymalnie 8 zdjęć na checklistę, 750 KB na zdjęcie i 5 MB łącznie.


## 1.16.0 — 2026-12-17

- Dodano zakładkę Checklisty: tworzenie, edycja i usuwanie instrukcji, dowolna kolejność kroków, zapisywanie postępu oraz drukowanie / zapis do PDF.
- Checklisty są przechowywane w SQLite i pozostają dostępne po restarcie aplikacji; dodano walidację danych i testy magazynu.
- Dodano responsywny widok zgodny z jasnym i ciemnym motywem Lanwatch oraz czysty układ wydruku.

## 1.15.0 — 2026-12-17

- Ujednolicono numer wersji w package.json, README i CHANGELOG.
- Dodano kontrolę spójności metadanych wydania oraz testy wykrywające rozjazd wersji i niezgodny tag.
- GitHub Actions sprawdza metadane podczas CI; workflow Release testuje wydanie, tworzy tag z ręcznego uruchomienia i publikuje GitHub Release z notatkami z CHANGELOG.
- Zaktualizowano opis aktualnego tunelu TigerVNC: IPv4 loopback, osobny dynamiczny port dla hosta i równoczesne połączenia.
- Uzupełniono kontekst projektu i opis wyszukiwania o numer linii oraz tagi.
- Diagnostyka konsolowa błędów i ostrzeżeń pokazuje teraz również requestId, ułatwiając powiązanie komunikatu z wpisami logu.


## 1.14.2 — 2026-12-17

- Wykrywanie tunelu SSH dla TigerVNC korzysta wyłącznie z IPv4: 127.0.0.1. Usunięto sprawdzanie IPv6.


## 1.14.1 — 2026-12-17

- Poprawiono wykrywanie tuneli SSH: kontrola lokalnego portu sprawdza teraz zarówno IPv4 (127.0.0.1), jak i IPv6 (::1). Komunikat błędu wskazuje sprawdzany port.


## 1.14.0 — 2026-12-17

- Automatyczne logowanie zmian statusów pingowania, problemów monitorowania i błędów aplikacji; pliki diagnostyczne tworzą się przy starcie i podlegają rotacji.
- Ograniczono zapisywanie oczekiwanych odpowiedzi HTTP 409 podczas oczekiwania na gotowość tunelu TigerVNC.

- Import XLSX: nowe nazwy hostów z poprawnym, wolnym IPv4 można teraz utworzyć przyciskiem po wybraniu kategorii i lokalizacji. Podobne nazwy nadal są wyłącznie sugestiami; aktualizacja istniejących IP pozostaje osobną akcją.
- TigerVNC dla terminali automatycznie uruchamia tunel SSH i otwiera Viewer po potwierdzeniu gotowości tunelu.
- Przydzielanie i zapamiętywanie lokalnych portów VNC umożliwia równoczesne połączenia z różnymi terminalami.
- Zachowano kopię bazy przed operacjami importu oraz kontrolę konfliktów nazw i IPv4.

## 1.13.0

- Import XLSX aktualizujący IPv4 istniejących hostów, z podglądem, sugestiami podobnych nazw i kopią bazy.

## 1.12.1 — 2026-12-03

- Usunięto wewnętrzne przewijanie głównej listy maszyn; lista przewija się ze stroną.
- Usunięto paski przewijania z komórek. Równe wiersze mają wizualnie skrócone długie wartości; dane pozostają dostępne w szczegółach i podpowiedzi.

## 1.12.0 — 2026-12-03

- Prosta rozwijana lista dodatkowych akcji maszyny.
- Stała wysokość wierszy i przewijany obszar tabeli stabilizują stronicowanie; długie wartości przewijają się w komórce.
- Import/eksport CSV i mapa przeniesione do Konfiguracja → Narzędzia.
- Ustawienia cyklu oraz sortowanie monitora wewnątrz zwijanego sterowania.
- Równa wysokość kafelków komend i przewijana pełna treść.

## 1.11.3 — 2026-12-03

- Szczegóły maszyny: dodatkowe akcje schowane pod „Więcej opcji”, edycja pozostaje dostępna. Kliknięcie przyciemnionego tła zamyka szczegóły. W tabeli widoczne Edytuj i menu pozostałych akcji.
- Niższe wiersze grup i maszyn, wyraźne zakończenie rozwiniętej grupy i boczne prowadzenie jej elementów.
- Usunięto mylące liczniki spod grupy; czas ostatniego pingowania jest krótki, pełne podsumowanie dostępne w podpowiedzi.

## 1.11.2 — 2026-12-03

- Usunięto dashboard z Maszyn, aby lista była wyżej na ekranie.
- Usunięto „Tylko problemy” z Monitora; stare zapisane widoki nie ukrywają już urządzeń online przez ten filtr. Wyszukiwarka pozostaje dostępna.
- Kompaktowe kafelki komend: mniejsze odstępy, więcej kolumn na szerokim ekranie, przewijany podgląd długich poleceń bez obcinania kopiowanej treści.

## 1.11.1 — 2026-12-03

- Naprawiono kolor całego wiersza grupy podczas sprawdzania i po wyniku: styl prototypu oraz najechanie kursorem nie zasłaniają już kolorów statusu.

## 1.11.0 — 2026-12-03

- Interfejs na podstawie dostarczonego prototypu: boczna nawigacja z ikonami, grafitowy ciemny motyw i szałwiowy akcent, prostsze obramowania i typografia.
- Szczegóły maszyny otwierają się jako panel boczny; pozostałe istniejące okna i funkcje zachowane.
- Wąska nawigacja na małych ekranach i poprawione zawijanie narzędzi biblioteki komend.
- Zachowane rzeczywiste dane, API, logika monitora, raporty, konfiguracja, SSH i TigerVNC; przykładowa logika prototypu nie została przeniesiona.

## 1.10.0 — 2026-12-01

- TigerVNC w menu trzech kropek każdej maszyny; Viewer uruchamia się na komputerze z serwerem Lanwatch.
- Konfiguracja → TigerVNC: zapis ścieżki do vncviewer.exe; puste pole wyłącza uruchamianie, ustawienie jest częścią bazy i kopii.
- Terminale: połączenie wyłącznie przez istniejący tunel SSH do localhost:5900. Brak nasłuchującego portu wyświetla instrukcję otwarcia „Tunel VNC” i zalogowania się w PowerShell.
- Pozostałe kategorie: połączenie bezpośrednio do prywatnego IPv4, z pierwszeństwem wpisanego IP i rozpoznaniem nazwy przy jego braku; tymczasowe IP nie zastępuje nowego DNS.
- Uruchamianie bez powłoki, z osobną tablicą argumentów. Ścieżki do innych programów, argumenty w ścieżce i obce źródła żądań są odrzucane.
- Dodano testy ścieżek, argumentów procesu, zachowania terminali, błędów i trwałości ustawienia.

## 1.9.1 — 2026-12-01

- Dodano lokalną ikonę karty przeglądarki SVG, spójną ze znakiem Lanwatch.
- Uzupełniono tytuł strony, opis, autora Kamilowebski, nazwę aplikacji, słowa kluczowe i kolory przeglądarki. Lokalny panel ma znacznik noindex/nofollow.
- Legenda statusów w Maszynach i Monitorze jest domyślnie rozwinięta, z możliwością zwinięcia.
- Release zawiera również uproszczony interfejs 1.9.0 i przełącznik zapisanych widoków.

## 1.9.0 — 2026-12-01

- Nowy wspólny wygląd: morski akcent, spokojniejsze tła, czytelniejsza nawigacja, formularze i okna dialogowe w jasnym i ciemnym motywie.
- Uproszczony ekran Maszyny: jeden pasek podsumowania zamiast dużych kart; dodatkowe filtry, narzędzia CSV/mapy oraz legenda statusów są domyślnie zwinięte.
- Licznik aktywnych filtrów pozostaje widoczny po zwinięciu; dodano przycisk ich czyszczenia.
- Zapisane widoki domyślnie ukryte. Konfiguracja → Wygląd → Zapisane widoki włącza je od razu w Maszynach i Monitorze. Preferencja jest lokalna dla przeglądarki; zapisane widoki pozostają w bazie.
- Sterowanie pauzą monitora przeniesione do rozwijanej sekcji. Tabele na małych ekranach przewijają się we własnym obszarze.
- Dodano PROJECT_CONTEXT.md z ustaleniami projektu i procedurą weryfikacji.

## 1.8.1 — 2026-11-30

- Tymczasowy adres i data DNS aktualizują się w monitorze bez przebudowania wiersza, aby nie przerywać edycji notatki ani nie gubić kursora.
- Pełna paczka zawiera funkcje 1.8.0: zwarty dziennik zmian i wyszukiwalne, kopiowalne tymczasowe IP.

## 1.8.0 — 2026-11-30

- Zwarta historia zmian: dane dodania, usunięcia i przywrócenia są domyślnie zwinięte, a szerokości kolumn i długie wartości nie rozciągają tabeli.
- Tymczasowy IPv4 z ostatniego rozpoznania DNS dla maszyn bez wpisanego IP: widoczny i kopiowalny w ewidencji oraz monitorze, dostępny w wyszukiwaniu i szczegółach.
- Tymczasowy IP nie zmienia stałego adresu ewidencji, nie trafia do CSV jako stałe IP i nie jest używany zamiast nazwy w następnych sprawdzeniach. Każda kolejna próba ponownie rozpoznaje host.
- Test odrzucania zbyt dużego JSON obsługuje również wcześniejsze zamknięcie połączenia przez serwer i sprawdza potwierdzenie HTTP 413 w logu.
- Trwające pingi rozróżniają trwałe identyfikatory maszyn, aby wynik starego wpisu nie trafił do nowej maszyny po ponownym użyciu numeru ID.
- Ostatni rozpoznany adres z datą pozostaje po błędzie DNS i restarcie; nowa odpowiedź go aktualizuje, a zmiana hosta lub stałego IP resetuje.

## 1.7.2 — 2026-11-25

- Poprawione sprzątanie procesu serwera w teście bezpieczeństwa HTTP na Windows: zakończenie sygnałem jest rozpoznawane bez ponownego oczekiwania na zakończony proces.
- Pełna paczka zawiera wszystkie poprawki bezpieczeństwa wersji 1.7.1; bez zmiany działania aplikacji względem 1.7.1.

## 1.7.1 — 2026-11-25

- Kontrola Host dla wszystkich zasobów i API: tylko literalne localhost i 127.0.0.1 z portem aplikacji; odrzucanie obcych, brakujących i powielonych Host oraz nieprawidłowych celów żądania.
- Kontrola Origin, Fetch Metadata i pomocniczo Referer obejmuje POST, PUT i DELETE. Odrzucone próby nie zmieniają danych; lokalne klienty bez nagłówków przeglądarki pozostają obsługiwane.
- Nagłówki CSP, nosniff, X-Frame-Options DENY, Referrer-Policy i Cross-Origin-Resource-Policy, również na odpowiedziach błędów.
- Limity JSON liczone w bajtach UTF-8; 900 KB dla importu snippetów, limit zagnieżdżenia 64 i czytelne odrzucenie zbyt dużych danych.
- SSH odrzuca użytkowników zaczynających się od myślnika i otrzymuje zweryfikowany prywatny IPv4 przez HostName, z zachowaniem nazwy HostKeyAlias do kontroli klucza.
- Testy HTTP prób rebinding/CSRF, w tym DELETE, oraz parametrów SSH i braku nagłówków uwierzytelniania w logach.

## 1.7.0 — 2026-11-25

- Trwały dziennik prac maszyny: wpisy do 5000 znaków, stronicowanie i usuwanie wpisów; niezależny od notatki monitora. Dostępny ze szczegółów i raportu.
- Tagi maszyn: do 12 tagów po 40 znaków, edycja w formularzu oraz dzienniku, widoczne oznaczenia, filtr ewidencji, wyszukiwanie w monitorze i obsługa zapisanych widoków.
- Szablony dodawania: kategoria, lokalizacja, grupa, opis, linia, numerator i tagi; tworzenie w konfiguracji lub z maszyny. Host i IP nie są kopiowane.
- Kosz zamiast bezpowrotnego usuwania: przywracanie historii, monitora, notatek, zdarzeń, dziennika, tagów, ulubionego i zależności. Konflikt hosta/IP blokuje przywrócenie bez nadpisywania. Osobna opcja trwałego usunięcia.
- Porównanie dwóch okresów w raporcie: liczby i procenty wyników, średnie opóźnienia i paski udziałów; dokładne statystyki, informacja o ograniczeniu retencją i obsługa wydruku PDF.

## 1.6.2 — 2026-11-25

- Kliknięcie pustego miejsca wiersza w monitorze otwiera raport maszyny bez wykonywania pingu.
- W ewidencji kliknięcie wiersza nadal sprawdza dostępność pojedynczej maszyny; przyciski, IP i edycja notatki zachowują własne działanie.

## 1.6.1 — 2026-11-25

- Wybór zapisanego widoku natychmiast stosuje filtry; usunięty przycisk „Zastosuj”.
- Kliknięcie nieinteraktywnego miejsca wiersza maszyny w ewidencji i monitorze sprawdza tylko tę maszynę, również wewnątrz rozwiniętej grupy.
- Przyciski, adres IP, checkboxy i zaznaczanie tekstu zachowują dotychczasowe działanie.
- Niebieski kolor podczas sprawdzania i blokada ponownego uruchomienia tej samej serii kliknięciem wiersza.

## 1.6.0 — 2026-11-25

- Zapisane widoki ewidencji i monitora: nazwane zestawy filtrów, stosowanie i usuwanie; do 40 widoków w bazie, dostępnych po restarcie.
- Historia zdarzeń maszyny: pierwszy brak odpowiedzi w serii, potwierdzona awaria z progiem i powrót online. Dostęp ze szczegółów i raportu, stronicowanie po 50 zdarzeń.
- Ręczna kopia zapasowa z konfiguracji: za każdym razem nowy spójny plik SQLite w osobnym wątku, potwierdzenie ukończenia i zachowanie do 7 kopii ręcznych obok 7 dziennych.
- Podsumowania ręcznego sprawdzenia grup są zapisywane w bazie i odtwarzane po otwarciu karty i restarcie. Powiązanie przez trwałe identyfikatory składu grupy chroni przed pomieszaniem usuniętych i nowych maszyn.

## 1.5.4 — 2026-11-25

- Widoczne zapisane adresy IPv4 pod nazwami maszyn w ewidencji i monitorze; kliknięcie lub Enter kopiuje adres do schowka bez otwierania raportu i bez pingowania.
- Potwierdzenie kopiowania nie zmienia adresu ani szerokości kolumny.
- Przełączanie sekcji konfiguracji nie pozostawia identyfikatora w adresie. Wyjście z konfiguracji otwartej przez bezpośredni link usuwa jej fragment z URL, aby odświeżenie tabeli nie przenosiło do ustawień.

## 1.5.3 — 2026-11-25

- Przycisk „Zwiń wszystkie grupy” zamyka rozwinięcia na wszystkich stronach bez wysyłania pingów i bez przerywania trwających sprawdzeń.
- Podsumowanie ręcznego sprawdzenia grupy: wyniki online, bez odpowiedzi i nieustalone oraz czas zakończenia. Widoczne przy grupie do zamknięcia karty.
- Filtr „Grupy z problemami” uwzględnia brak odpowiedzi maszyny lub dowolnej zależności pośredniej spoza grupy, obsługuje cykle i aktualizuje listę podczas odświeżania.

## 1.5.2 — 2026-11-25

- Osobne kolory dla niesprawdzonych maszyn, sprawdzanej grupy i grupy z różnymi wynikami; legenda kolorów w monitorze i ewidencji.
- Kliknięcie pustego miejsca w wierszu grupy rozwija ją lub zwija; checkboxy, statusy i przyciski zachowują własne działanie.
- Każde ręczne rozwinięcie uruchamia sprawdzenie grupy i wszystkich jej zależności, również pośrednich, ze wskaźnikiem postępu i ochroną przed powieleniem trwającego sprawdzenia.
- Zwijanie i automatyczne odświeżanie nie uruchamiają pingowania. Duże serie nadal wymagają potwierdzenia liczby prób.

## 1.5.1 — 2026-11-25

- Konfiguracja z bocznym menu i jedną widoczną sekcją, zapamiętaniem wyboru oraz obsługą odnośników do sekcji.
- Kategorie i lokalizacje przewijają się razem ze stroną, bez osobnych pasków i pustych przestrzeni między kartami.
- Zwarty monitor ze stałymi proporcjami kolumn, krótszymi oznaczeniami pauzy i automatycznego dodania oraz widocznym przyciskiem wyłączenia.
- Raport otwierany nazwą maszyny; usunięty powielony link z każdego wiersza.
- Czytelniejsze kolory wierszy i paski statusu po lewej; długie nazwy oraz wskazówki zachowują pełną treść w podpowiedziach.

## 1.5.0 — 2026-11-25

- Konfigurowalny interwał 15–3600 s (domyślnie 60 s), 1–5 prób ICMP (domyślnie 3), limit 1–16 maszyn równolegle (domyślnie 8).
- Potwierdzenie ręcznych serii od 20 maszyn z liczbą maszyn i maksymalną liczbą prób ICMP.
- Trwała pauza całego monitora lub wybranej grupy, bez utraty maszyn, notatek i powiadomień. Oczekujące automatyczne zadania respektują pauzę; trwające kończą się normalnie, ręczny ping nadal działa.
- Powiadomienie o braku odpowiedzi dopiero po 1–10 kolejnych nieudanych sprawdzeniach (domyślnie 3). Pierwszy brak odpowiedzi jest widoczny od razu; online lub błąd polecenia przerywa serię.
- Wskazówka „Sprawdź najpierw” dla nieodpowiadającej zależności, z zaznaczeniem, że nie dowodzi przyczyny awarii.
- Wyszukiwanie monitora po hoście, IP, grupie i notatce oraz filtr problemów.
- Stan cyklu, postęp, kolejka, aktywne próby i czas zakończenia poprzedniego cyklu.
- Delikatne kolory wierszy według statusu w monitorze i ewidencji, również w ciemnym motywie.

## 1.4.4 — 2026-11-25

- Krótkie oznaczenia liczników grup i zależności zamiast wielowierszowych opisów; pełne znaczenie w podpowiedzi i etykiecie dostępności.
- Uporządkowane odstępy i metadane grup w ewidencji.
- Mapa układa połączone zestawy osobno i rozmieszcza maszyny według odległości od centralnego urządzenia.
- Wskazanie maszyny myszą lub klawiaturą wyróżnia jej bezpośrednie relacje, przygaszając pozostałą część mapy.

## 1.4.3 — 2026-11-25

- Podświetlanie widocznych wierszy powiązanej maszyny po najechaniu lub ustawieniu fokusu na nazwie zależności.
- Oddzielne liczniki braku odpowiedzi i nieustalonych wyników dla maszyn grupy i zależności spoza grupy.
- Trwałe oznaczenie maszyn automatycznie dołączonych do monitora i lista aktywnych maszyn nadrzędnych, również przez zależności pośrednie.
- Naprawione odświeżanie tabeli z nagłówkami sekcji rozwiniętej grupy; liczniki aktualizują się bez przebudowania wierszy.
- Istniejące wpisy monitora zachowują dotychczasowe działanie; sposób ich wcześniejszego dodania nie jest odtwarzany.

## 1.4.2 — 2026-11-25

- Rozwinięta grupa rozdziela własne maszyny i zależności spoza grupy, bez powielania urządzeń wewnątrz rozwinięcia.
- Klikalne nazwy w kolumnie Zależności i lista „Wymagana przez” przy zewnętrznych zależnościach.
- Włączanie monitora pojedynczej maszyny również automatycznie obejmuje wszystkie zależności, z zachowaniem ich ustawień powiadomień i notatek.
- Wyłączanie monitora nadal dotyczy wyłącznie wskazanych maszyn.

## 1.4.1 — 2026-11-25

- Zbiorcze włączanie monitora dla zaznaczonych maszyn i grup dołącza wszystkie zależności, również pośrednie.
- Wspólne zależności i cykle nie powodują powtórzeń. Wyłączanie dotyczy wyłącznie zaznaczonych maszyn.
- Rozwinięta grupa pokazuje także zależności pośrednie z opisem, dla których maszyn są wymagane.
- Potwierdzenie i komunikat wyniku wyjaśniają dołączanie zależności.

## 1.4.0 — 2026-11-25

- Retencja historii pingowania: 1, 7 (domyślnie) lub 30 dni zamiast limitu 1000 wyników; usuwanie starszych danych partiami.
- Raport z zakresem 30 dni i wydrukiem do PDF przez przeglądarkę. Statystyki obejmują wszystkie pomiary, a duży wykres ma ograniczoną liczbę punktów.
- Trwałe oznaczanie ulubionych maszyn i szybki filtr w ewidencji.
- Graficzna mapa zależności ze statusami, powiększaniem i przechodzeniem do szczegółów maszyny.
- Zakładka Zmiany: historia edycji ewidencji, poprzednie i nowe wartości, filtrowanie po maszynie oraz zachowanie wpisów po usunięciu urządzenia.
- Testy retencji, dużych raportów, transakcyjności dziennika i ponownego użycia identyfikatorów usuniętych maszyn.

## 1.3.0 — 2026-11-25

- Lokalny Bootstrap 5.3.8 z licencją: interfejs nie wymaga internetu ani CDN.
- Kopiowanie hosta i IPv4 w szczegółach maszyny, również wewnątrz okna dialogowego.
- Eksport ewidencji CSV dla Excela (UTF-8 BOM, separator średnik) i import z podglądem.
- Import do 500 maszyn / 900 KB, automatyczne tworzenie kategorii i lokalizacji,
  przenoszenie zależności po nazwach hostów i transakcyjne odrzucanie błędnych plików.
- Zaznaczanie maszyn oraz całych grup, utrzymanie zaznaczeń między stronami
  i zbiorcza zmiana lokalizacji, kategorii lub stanu monitorowania.
- Import snippetów pomija duplikaty treści w tym samym systemie i powłoce,
  również w obrębie importowanego pliku, i pokazuje liczbę pominiętych wpisów.
- Usunięty zduplikowany pasek szybkich filtrów w tabeli maszyn.

## 1.2.1 — 2026-11-25

- Uporządkowane README: instalacja na Windows, wszystkie zakładki, IPv4, tunel VNC,
  kopie, przywracanie danych, aktualizacja, diagnostyka i rozwój projektu.
- Usunięte nieaktualne wzmianki o IPv6, dostępie przez LAN i dawnym układzie interfejsu.
- Dodana licencja MIT z plikiem LICENSE i oznaczeniem w package.json.
- Minimalna wersja Node.js skorygowana do 22.13.0, aby npm start działało
  z node:sqlite bez flagi eksperymentalnej; zalecana wersja to Node.js 24 LTS.
- Wydanie zawiera pełną funkcjonalność wersji 1.2.0; bez zmian schematu bazy.

## 1.2.0 — 2026-11-17

- Walidacja IPv4 w formularzu i na serwerze przy dodawaniu i edycji maszyny.
- Puste IP nadal dozwolone; błędne adresy i IPv6 blokują zapis z komunikatem.
- Rozpoznawanie hostów i pingowanie wyłącznie przez IPv4; SSH używa `-4`.
- Istniejąca ewidencja pozostaje zachowana; wcześniejsze błędne IP i IPv6 wymagają poprawienia przy edycji.

## 1.1.0 — 2026-11-17

Pierwsza numerowana pełna paczka przygotowana w tej rozmowie. Zawiera wszystkie
wcześniejsze poprawki i funkcje; nie wymaga pobierania poprzednich paczek.

### Dodane

- Wersja w stopce, komunikacie startowym, logach i nagłówkach odpowiedzi HTTP.
- Historia ostatnich 1000 sprawdzeń każdej maszyny i raport z wykresem,
  procentami wyników oraz średnim opóźnieniem.
- Tymczasowe notatki monitora, edytowane na żądanie i usuwane po wyłączeniu monitorowania.
- Lokalne dzienne kopie całej bazy, siedem ostatnich plików i status kopii w konfiguracji.
- Logi diagnostyczne przeglądarki i serwera z identyfikatorami żądań oraz rotacją plików.
- Biblioteka komend: wyłącznie kopiowanie, własne wpisy, filtry, ulubione,
  import i eksport JSON. Wpisy są objęte kopią SQLite.
- Ikony kategorii oraz podpowiedzi kategorii po prefiksie hosta:
  T — Terminal, D/N — Komputer, P/Z — drukarka.
- Szybkie filtry maszyn z licznikami i zapamiętywaniem widoku.
- Menu akcji maszyn, sekcje formularza, uporządkowana konfiguracja,
  liczniki przypisań i informacja o stanie zapisu SSH.
- Testy regresji i konfiguracja CI dla Windows oraz Linux.

### Poprawione

- Parser wyników pingowania Windows, polskie `czas=` i odpowiedzi IPv6.
- Aktualizacja filtra statusu i stabilność układu tabeli po pingowaniu.
- Kolejka pingowania z limitem ośmiu prób równoległych i priorytetem ręcznych żądań.
- Odświeżanie monitora bez przebudowy niezmienionych wierszy i rzadsze pobieranie ustawień.
- Widoczny stan połączenia, względny czas sprawdzenia i wyróżnienie maszyn bez odpowiedzi.
- Ochrona przed starszymi odpowiedziami, utratą wpisywanych danych i nieskończonym oczekiwaniem.
- Kopie bazy w osobnym wątku i SQLite WAL dla współbieżnych odczytów oraz zapisów.
- Trwałość zmian kategorii po restarcie i widoczne błędy w formularzach.

### Zasady działania

- Serwer nasłuchuje wyłącznie na `127.0.0.1`; `HOST` nie otwiera dostępu przez LAN.
- Ping, SSH i okna PowerShell nadal korzystają z narzędzi systemowych.
- Procenty w raporcie oznaczają udział zapisanych sprawdzeń, a nie procent czasu działania.

## 1.0.0 — wersja bazowa

Wersja oznaczona w pierwotnym `package.json` repozytorium. Nie była publikowana
jako oddzielna numerowana paczka w tej rozmowie.
