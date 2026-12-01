# Stukko – preventivi per artigiani (beta)

App web per piccoli artigiani: preventivi in 4 passi, cantiere con lista della spesa e guadagno reale, fatture (file XML della fattura elettronica + copia PDF per il cliente) e ricevute per prestazione occasionale.

Funziona senza account e anche offline. I dati restano sul telefono; preventivi, PDF, XML e backup si salvano su iCloud Drive con il menu di condivisione.

## Installare sull'iPhone
1. Apri il link della app in **Safari**.
2. Tocca Condividi (quadrato con freccia) → **Aggiungi alla schermata Home**.
3. Aprila sempre dall'icona.

## File
- `index.html`, `app.css`, `app.js` – l'app
- `jspdf.umd.min.js` – creazione dei PDF (in locale, funziona offline)
- `sw.js` – funzionamento offline (cambia `pf-beta-5` a ogni nuova versione)
- `manifest.webmanifest`, `icon-*.png` – nome e icona

## Avvertenze della beta
- Il file XML della fattura va fatto controllare da un commercialista prima di usarlo per fatture vere.
- Diciture fiscali (regime forfettario, imposta di bollo, ricevuta occasionale) da confermare.
- Abbonamento disattivato: tutto sbloccato.

## App iPhone e Android (Capacitor)

Le app native usano lo stesso codice della web app, copiato in `www/` e messo dentro un guscio Capacitor.

- `npm run sync`: copia la web app in `www/` e aggiorna i progetti `android/` e `ios/` (serve Node 24).
- A ogni push su `main`, GitHub Actions (`.github/workflows/app-native.yml`):
  - compila un APK di prova e lo pubblica nella release **android-beta**;
  - controlla che il progetto iPhone compili. Per installarlo su iPhone serve l'account Apple Developer.
- Logo e icone si trovano in `brand/`.
