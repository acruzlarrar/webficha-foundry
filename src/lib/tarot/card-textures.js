// Dorso y cara de las cartas dibujados en un canvas (texturas de la mesa 3D).
import { SYMBOLS, symbolFor } from './symbols.js';

export const TEX_W = 512;
export const TEX_H = 768;

const VELVET = '#613f75';
const GOLD = '#c9a86a';
const NAME_FONT = '"Nodesto Caps Condensed", Georgia, serif';
const SUB_FONT = '"Mr Eaves Small Caps", Georgia, serif';

// Mismo ojo que EyeMark (caja de 48×48).
const EYE_OUTLINE = 'M4 24s7.5-12 20-12 20 12 20 12-7.5 12-20 12S4 24 4 24Z';
const EYE_RAYS = 'M24 4v4M24 40v4M10 9l2.5 3M38 9l-2.5 3M10 39l2.5-3M38 39l-2.5-3';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function makeCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = TEX_W;
  canvas.height = TEX_H;
  return canvas;
}

function frame(ctx, color, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = 6;
  roundRect(ctx, 18, 18, TEX_W - 36, TEX_H - 36, 26);
  ctx.stroke();
  ctx.lineWidth = 2;
  roundRect(ctx, 34, 34, TEX_W - 68, TEX_H - 68, 18);
  ctx.stroke();
  ctx.restore();
}

/** Dorso: el ojo dorado sobre violeta. */
export function drawBack(canvas = makeCanvas()) {
  const ctx = canvas.getContext('2d');
  const bg = ctx.createLinearGradient(0, 0, TEX_W * 0.6, TEX_H);
  bg.addColorStop(0, '#76508e');
  bg.addColorStop(1, '#382149');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, TEX_W, TEX_H);

  // Trama diagonal muy suave.
  ctx.save();
  ctx.strokeStyle = 'rgba(201, 168, 106, 0.09)';
  ctx.lineWidth = 2;
  for (let x = -TEX_H; x < TEX_W + TEX_H; x += 22) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + TEX_H, TEX_H);
    ctx.stroke();
  }
  ctx.restore();

  const glow = ctx.createRadialGradient(TEX_W / 2, TEX_H / 2, 10, TEX_W / 2, TEX_H / 2, 260);
  glow.addColorStop(0, 'rgba(230, 207, 156, 0.28)');
  glow.addColorStop(1, 'rgba(230, 207, 156, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, TEX_W, TEX_H);

  frame(ctx, GOLD, 0.85);

  ctx.save();
  ctx.translate(TEX_W / 2 - 6 * 24, TEX_H / 2 - 6 * 24);
  ctx.scale(6, 6);
  ctx.strokeStyle = '#e6cf9c';
  ctx.fillStyle = '#e6cf9c';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 1.6;
  ctx.stroke(new Path2D(EYE_OUTLINE));
  ctx.beginPath();
  ctx.arc(24, 24, 7, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(24, 24, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.75;
  ctx.lineWidth = 1.2;
  ctx.stroke(new Path2D(EYE_RAYS));
  ctx.restore();
  return canvas;
}

function fitText(ctx, text, weight, size, font, maxWidth) {
  let s = size;
  do {
    ctx.font = `${weight} ${s}px ${font}`;
    if (ctx.measureText(text).width <= maxWidth) break;
    s -= 2;
  } while (s > 18);
}

/** Cara: marco, símbolo y nombres; si hay ilustración propia (`art`), la ilustración con una banda para los nombres. */
export function drawFront(card, art = null, canvas = makeCanvas()) {
  const ctx = canvas.getContext('2d');
  const bg = ctx.createRadialGradient(TEX_W / 2, TEX_H * 0.36, 20, TEX_W / 2, TEX_H * 0.5, TEX_H * 0.7);
  bg.addColorStop(0, '#fffaf0');
  bg.addColorStop(1, '#ecdcc0');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, TEX_W, TEX_H);

  let nameY = 590;
  if (art) {
    ctx.save();
    roundRect(ctx, 34, 34, TEX_W - 68, TEX_H - 68, 18);
    ctx.clip();
    const scale = Math.max((TEX_W - 68) / art.width, (TEX_H - 68) / art.height);
    const w = art.width * scale;
    const h = art.height * scale;
    ctx.drawImage(art, (TEX_W - w) / 2, (TEX_H - h) / 2, w, h);
    ctx.fillStyle = 'rgba(255, 250, 240, 0.88)';
    ctx.fillRect(34, TEX_H - 210, TEX_W - 68, 176);
    ctx.restore();
    nameY = TEX_H - 128;
  } else {
    ctx.save();
    ctx.translate(TEX_W / 2 - 9.5 * 12, 150);
    ctx.scale(9.5, 9.5);
    ctx.strokeStyle = VELVET;
    ctx.lineWidth = 1.3;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke(new Path2D(SYMBOLS[symbolFor(card)]));
    ctx.restore();
  }

  frame(ctx, '#a88c5a');

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = VELVET;
  fitText(ctx, card.nombre, 700, 66, NAME_FONT, TEX_W - 110);
  ctx.fillText(card.nombre, TEX_W / 2, nameY);
  ctx.fillStyle = '#8a6e4c';
  fitText(ctx, card.nombreIngles, 400, 36, SUB_FONT, TEX_W - 130);
  ctx.fillText(card.nombreIngles, TEX_W / 2, nameY + 50);
  return canvas;
}

/** Ilustración propia en public/tarot/<id>.webp, si existe (si no, null). */
export function loadArt(id) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = `/tarot/${id}.webp`;
  });
}

/** Tapete de la mesa: violeta con un halo en el centro. */
export function drawCloth(canvas = document.createElement('canvas')) {
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(256, 256, 20, 256, 256, 360);
  g.addColorStop(0, '#4a2e5c');
  g.addColorStop(0.6, '#2d1b3a');
  g.addColorStop(1, '#1a0f22');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  return canvas;
}
