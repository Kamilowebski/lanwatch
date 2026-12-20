# LANWatch Android

Natywna aplikacja Android do odczytu kart maszyn z zaszyfrowanych kodów QR. Działa offline; nie łączy się z serwerem LANWatch ani z siecią.

## Otwieranie projektu

Otwórz katalog `android/` w Android Studio (JDK 17 lub nowszy). Gradle pobierze wymagane biblioteki przy pierwszej kompilacji. Wymagany Android 8.0 (API 26) lub nowszy.

## Format QR

- Parowanie: `LANWATCH-KEY:1:<Base64(32-bajtowy klucz AES)>`.
- Karta: `LANWATCH:1:<Base64(12-bajtowy nonce || ciphertext || 16-bajtowy tag GCM)>`.
- Plaintext karty: JSON `{"version":1,"device":{...}}`.
- Szyfrowanie danych: AES-256-GCM. Weryfikacja tagu odbywa się przed pokazaniem danych.
- Klucz importowany podczas parowania jest ponownie szyfrowany kluczem Android Keystore i nie jest zapisywany jawnie w preferencjach.

**Kod parowania zawiera klucz w postaci jawnej.** Pokazuj go wyłącznie na zaufanym ekranie, zeskanuj tylko własnym telefonem i nie udostępniaj zdjęcia ani zrzutu ekranu. Każdy, kto pozyska ten kod, może odczytywać karty zaszyfrowane tym kluczem. W razie podejrzenia ujawnienia wygeneruj nowy klucz i ponownie wydrukuj kody maszyn.

Historia i ulubione są przechowywane lokalnie na urządzeniu. Nie są synchronizowane.
