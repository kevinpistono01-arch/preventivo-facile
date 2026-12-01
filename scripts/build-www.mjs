// Copia i file della web app nella cartella www/, da cui Capacitor crea le app iPhone e Android.
// La web app su GitHub Pages resta servita dalla cartella principale, senza passaggi in più.
import { rmSync, mkdirSync, copyFileSync } from 'node:fs';
const files = ['index.html', 'app.css', 'app.js', 'jspdf.umd.min.js', 'manifest.webmanifest',
  'sw.js', 'icon-180.png', 'icon-512.png', 'icon-maskable-512.png'];
rmSync('www', { recursive: true, force: true });
mkdirSync('www');
for (const f of files) copyFileSync(f, `www/${f}`);
console.log(`www/ pronta (${files.length} file)`);
