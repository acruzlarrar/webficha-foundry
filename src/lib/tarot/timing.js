// Tiempos de la mesa 3D (ms) y si se puede usar. Sin Three.js, para decidir antes de descargarlo.

export const DEAL = {
  riffle: 760, // barajado (riffle) del mazo
  step: 240, // separación entre carta y carta al repartir
  travel: 480, // vuelo del mazo a su posición
  flipGap: 380, // separación entre volteos
  flip: 620, // duración de un volteo
};

/** Cuándo se voltea la carta `i` de `n` tras barajar: cuando todas han llegado a la mesa, una a una. */
export function revealDelay3D(i, n) {
  return DEAL.riffle + (n - 1) * DEAL.step + DEAL.travel + 180 + i * DEAL.flipGap;
}

export function prefersReducedMotion() {
  return !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

let webgl;
export function hasWebGL() {
  if (webgl !== undefined) return webgl;
  // jsdom (tests) no tiene canvas de verdad.
  if (/jsdom/i.test(globalThis.navigator?.userAgent ?? '')) return (webgl = false);
  try {
    const canvas = document.createElement('canvas');
    webgl = !!(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    webgl = false;
  }
  return webgl;
}

/** Cartas 3D: con WebGL, sin "reducir movimiento" y si el ajuste "3D cards" está activado. */
export function supports3D(enabled) {
  return !!enabled && !prefersReducedMotion() && hasWebGL();
}
