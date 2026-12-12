// Genera public/og-image.jpg, la vista previa que muestran Discord, WhatsApp, etc.
// Uso: npm run og-image (después de npm run bg-image si cambia el fondo)
import fs from 'node:fs';
import sharp from 'sharp';
import { Resvg } from '@resvg/resvg-js';

const W = 1200;
const H = 630;
const fonts = fs.readdirSync('public/fonts').filter((f) => f.endsWith('.otf')).map((f) => `public/fonts/${f}`);

// Fondo: la misma biblioteca del modo oscuro de la web, con el tono llevado hacia el violeta de la paleta.
// El recorte va alineado a la derecha para conservar la firma del artista (esquina inferior derecha).
const library = await sharp('public/bg/library-2560.webp')
  .modulate({ hue: 25, saturation: 0.7, brightness: 0.8 })
  .resize(W, H, { fit: 'cover', position: 'right' })
  .jpeg({ quality: 88 })
  .toBuffer();
const libraryHref = `data:image/jpeg;base64,${library.toString('base64')}`;

const todo = [
  ['Ask the DM about the map', false],
  ['Buy healing potions', false],
  ['Trust the bard', true],
];

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <!-- oscurece la izquierda (texto) y deja ver la biblioteca a la derecha -->
    <linearGradient id="shade" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#1b1322" stop-opacity="0.94"/>
      <stop offset="0.45" stop-color="#1b1322" stop-opacity="0.8"/>
      <stop offset="0.75" stop-color="#1b1322" stop-opacity="0.35"/>
      <stop offset="1" stop-color="#1b1322" stop-opacity="0.2"/>
    </linearGradient>
    <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#1b1322" stop-opacity="0.35"/>
      <stop offset="0.3" stop-color="#1b1322" stop-opacity="0"/>
      <stop offset="0.8" stop-color="#1b1322" stop-opacity="0"/>
      <stop offset="1" stop-color="#1b1322" stop-opacity="0.45"/>
    </linearGradient>
    <radialGradient id="glowPink" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#ef798a" stop-opacity="0.45"/>
      <stop offset="1" stop-color="#ef798a" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="glowBlue" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#7d82b8" stop-opacity="0.4"/>
      <stop offset="1" stop-color="#7d82b8" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="note" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff6e4"/>
      <stop offset="1" stop-color="#fbe9cf"/>
    </linearGradient>
    <filter id="shadow" x="-20%" y="-20%" width="140%" height="150%">
      <feDropShadow dx="0" dy="18" stdDeviation="16" flood-color="#12091a" flood-opacity="0.55"/>
    </filter>
  </defs>

  <image href="${libraryHref}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice"/>
  <rect width="${W}" height="${H}" fill="url(#shade)"/>
  <rect width="${W}" height="${H}" fill="url(#fade)"/>
  <circle cx="1010" cy="120" r="420" fill="url(#glowPink)" opacity="0.6"/>
  <circle cx="120" cy="600" r="380" fill="url(#glowBlue)" opacity="0.7"/>

  <!-- marco fino -->
  <rect x="28" y="28" width="${W - 56}" height="${H - 56}" rx="22" fill="none" stroke="#e5c3d1" stroke-opacity="0.28" stroke-width="2"/>

  <!-- texto -->
  <text x="86" y="128" font-family="Mr Eaves Small Caps" font-size="30" letter-spacing="5" fill="#e5c3d1">Foundry VTT</text>
  <path d="M338 108 344 114 338 120 332 114Z" fill="#ef798a"/>
  <text x="364" y="128" font-family="Mr Eaves Small Caps" font-size="30" letter-spacing="5" fill="#e5c3d1">D&amp;D 5e</text>
  <text x="80" y="250" font-family="Nodesto Caps Condensed" font-weight="bold" font-size="116" fill="#fff6f8">Character Codex</text>

  <g transform="translate(86 292)">
    <line x1="0" y1="0" x2="200" y2="0" stroke="#ef798a" stroke-width="2.5"/>
    <path d="M216 -9 225 0 216 9 207 0Z" fill="#ef798a"/>
    <line x1="232" y1="0" x2="300" y2="0" stroke="#ef798a" stroke-width="2.5" stroke-opacity="0.5"/>
  </g>

  <text font-family="Bookinsanity" font-style="italic" font-size="50" fill="#f7a9a8">
    <tspan x="86" y="372">When the DM sleeps,</tspan>
    <tspan x="86" y="432">the party keeps plotting.</tspan>
  </text>

  <text x="86" y="530" font-family="Mr Eaves Small Caps" font-size="32" letter-spacing="1.5" fill="#e5c3d1">Your sheets</text>
  <text x="314" y="530" font-family="Mr Eaves Small Caps" font-size="32" letter-spacing="1.5" fill="#e5c3d1">3D dice</text>
  <text x="478" y="530" font-family="Mr Eaves Small Caps" font-size="32" letter-spacing="1.5" fill="#e5c3d1">Sticky notes</text>
  <path d="M289 510 295 516 289 522 283 516Z" fill="#ef798a"/>
  <path d="M453 510 459 516 453 522 447 516Z" fill="#ef798a"/>

  <!-- d20 -->
  <g transform="translate(1045 470) rotate(-14) scale(8.6) translate(-12 -12)" filter="url(#shadow)"
     stroke="#613f75" stroke-width="0.9" stroke-linejoin="round">
    <path fill="#e5c3d1" d="M12 2.5 20.5 7.3v9.4L12 21.5l-8.5-4.8V7.3Z"/>
    <path fill="#ef798a" d="M12 2.5 7.5 15h9Z"/>
    <path fill="none" d="M3.5 7.3 7.5 15M20.5 7.3 16.5 15M7.5 15 12 21.5 16.5 15"/>
    <text x="12" y="12.9" text-anchor="middle" font-family="Nodesto Caps Condensed" font-weight="bold" font-size="4.6" fill="#fff6f8" stroke="none">20</text>
  </g>

  <!-- sticky note -->
  <g transform="translate(812 112) rotate(5)" filter="url(#shadow)">
    <rect width="320" height="220" rx="6" fill="url(#note)"/>
    <rect x="120" y="-14" width="80" height="28" rx="3" fill="#e5c3d1" opacity="0.85" transform="rotate(-4 160 0)"/>
    <text x="24" y="52" font-family="Mr Eaves Small Caps" font-size="28" fill="#613f75">For next session</text>
    ${todo
      .map(([label, done], i) => {
        const y = 98 + i * 42;
        const box = `<rect x="24" y="${y - 18}" width="20" height="20" rx="4" fill="${done ? '#ef798a' : 'none'}" stroke="#b8435a" stroke-width="2"/>`;
        const tick = done ? `<path d="M28 ${y - 8} 33 ${y - 3} 41 ${y - 13}" fill="none" stroke="#fff6f8" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>` : '';
        const text = `<text x="56" y="${y}" font-family="Scaly Sans" font-size="21" fill="${done ? '#9a87a3' : '#34213f'}" ${done ? 'text-decoration="line-through"' : ''}>${label}</text>`;
                return box + tick + text;
      })
      .join('')}
  </g>
</svg>`;

const png = new Resvg(svg, {
  fitTo: { mode: 'width', value: W },
  font: { fontFiles: fonts, loadSystemFonts: false, defaultFontFamily: 'Scaly Sans' },
}).render().asPng();

// Con la ilustración de fondo un PNG pesaría demasiado: JPEG.
const jpg = await sharp(png).jpeg({ quality: 86, mozjpeg: true }).toBuffer();
fs.writeFileSync('public/og-image.jpg', jpg);
console.log(`public/og-image.jpg (${(jpg.length / 1024).toFixed(0)} KB)`);
