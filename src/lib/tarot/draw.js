// Barajar y robar con números aleatorios criptográficos (sin sesgo de módulo).

const UINT32 = 0x1_0000_0000;

/** Entero aleatorio en [0, max) usando crypto.getRandomValues, con rechazo para que no haya sesgo. */
export function randomInt(max) {
  if (!Number.isInteger(max) || max <= 0) throw new RangeError('max must be a positive integer');
  const limit = UINT32 - (UINT32 % max);
  const buf = new Uint32Array(1);
  let n;
  do {
    globalThis.crypto.getRandomValues(buf);
    n = buf[0];
  } while (n >= limit);
  return n % max;
}

/** Fisher–Yates: devuelve una copia barajada. `rand(max)` se puede inyectar en los tests. */
export function shuffle(items, rand = randomInt) {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Roba `n` cartas distintas. Con `reversed`, cada una sale invertida al 50 %.
 * Devuelve [{ card, reversed }] en el orden de las posiciones.
 */
export function drawCards(cards, n, { reversed = false, rand = randomInt } = {}) {
  if (n > cards.length) throw new RangeError(`cannot draw ${n} cards from a deck of ${cards.length}`);
  return shuffle(cards, rand)
    .slice(0, n)
    .map((card) => ({ card, reversed: reversed && rand(2) === 1 }));
}
