// Genera el fondo del modo oscuro a partir de assets-src/bg-library.png (que no se publica).
// Uso: npm run bg-image
import fs from 'node:fs';
import sharp from 'sharp';

const SOURCE = 'assets-src/bg-library.png';
const OUT_DIR = 'public/bg';
// Ancho de salida y tamaño máximo (KB); si se pasa, se baja la calidad de 5 en 5.
const TARGETS = [
  { width: 2560, maxKB: 300 },
  { width: 1280, maxKB: 120 },
];

fs.mkdirSync(OUT_DIR, { recursive: true });

for (const { width, maxKB } of TARGETS) {
  let quality = 70;
  let out;
  do {
    out = await sharp(SOURCE).resize({ width }).webp({ quality, effort: 6 }).toBuffer();
    if (out.length / 1024 <= maxKB) break;
    quality -= 5;
  } while (quality >= 30);
  const file = `${OUT_DIR}/library-${width}.webp`;
  fs.writeFileSync(file, out);
  const { height } = await sharp(out).metadata();
  console.log(`${file}: ${width}×${height}, calidad ${quality}, ${(out.length / 1024).toFixed(0)} KB (máx. ${maxKB})`);
}
