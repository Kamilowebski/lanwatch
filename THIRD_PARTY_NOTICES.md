# Zewnętrzne składniki

## Bootstrap 5.3.8

- Projekt: https://getbootstrap.com/
- Źródło: https://cdn.jsdelivr.net/npm/bootstrap@5.3.8/dist/css/bootstrap.min.css
- Repozytorium: https://github.com/twbs/bootstrap/tree/v5.3.8
- Plik lokalny: `public/vendor/bootstrap-5.3.8.min.css`
- Licencja MIT: `public/vendor/bootstrap-LICENSE`
- Copyright 2011–2025 The Bootstrap Authors.

Arkusz jest dołączony lokalnie. Usunięto jedynie odwołanie `sourceMappingURL`
do niedołączonej mapy źródeł; zachowano nagłówek licencji. Podczas działania
aplikacja nie pobiera tego arkusza z CDN. Nie dołączamy JavaScriptu Bootstrap,
fontów ani innych pakietów.

Kod Lanwatch jest osobno objęty licencją MIT z pliku `LICENSE`.
Node.js, Windows PowerShell, OpenSSH i systemowy ping są narzędziami środowiska
użytkownika, nie plikami dystrybuowanymi w paczce Lanwatch.


## QRCode.js

- Projekt: https://github.com/davidshimjs/qrcodejs
- Licencja: MIT
- Używany lokalnie do generowania kodów QR w przeglądarce; bez żądań do zewnętrznych usług.
