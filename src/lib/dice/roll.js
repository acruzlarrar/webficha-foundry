import { evaluateDice, formatDice } from '../foundry/formula.js';

export const STANDARD_DICE = [4, 6, 8, 10, 12, 20, 100];

/**
 * Prepara una tirada a partir de una petición:
 * { label, formula, kind: 'check'|'save'|'attack'|'damage'|'healing'|'custom', mode: -1|0|1 }
 * Con ventaja o desventaja, un único d20 pasa a tirarse dos veces y se queda el mejor o el peor.
 */
export function planRoll(request) {
  const parts = evaluateDice(request.formula ?? '');
  if (!parts) throw new Error(`Can't roll "${request.formula}"`);
  const mode = Math.sign(request.mode ?? 0);
  const dice = parts.dice.map(({ n, d }) => ({ sides: d, qty: Math.abs(n), sign: Math.sign(n) }));
  const d20 = dice.find((g) => g.sides === 20 && g.qty === 1 && g.sign > 0);
  let keep = null;
  if (mode !== 0 && d20) {
    d20.qty = 2;
    keep = { sides: 20, which: mode > 0 ? 'highest' : 'lowest' };
  }
  return {
    ...request,
    mode: keep ? mode : 0,
    dice: dice.filter((g) => g.qty > 0),
    flat: parts.flat,
    keep,
    notation: formatDice(parts),
  };
}

/** Valores aleatorios para cuando no hay dados 3D. */
export function randomValues(plan, rng = Math.random) {
  return plan.dice.flatMap((g) => Array.from({ length: g.qty }, () => ({ sides: g.sides, value: 1 + Math.floor(rng() * g.sides) })));
}

/** Calcula el total a partir de los valores de cada dado (en cualquier orden). */
export function resolveRoll(plan, values) {
  const pool = values.map((v) => ({ sides: Number(v.sides), value: Number(v.value) }));
  const take = (sides) => {
    const idx = pool.findIndex((v) => v.sides === sides);
    if (idx === -1) return 1 + Math.floor(Math.random() * sides);
    return pool.splice(idx, 1)[0].value;
  };

  let total = plan.flat;
  let natural = null;
  const terms = plan.dice.map((g) => {
    const rolls = Array.from({ length: g.qty }, () => ({ value: take(g.sides), dropped: false }));
    if (plan.keep && g.sides === plan.keep.sides && rolls.length === 2) {
      const [a, b] = rolls;
      const dropB = plan.keep.which === 'highest' ? b.value <= a.value : b.value >= a.value;
      (dropB ? b : a).dropped = true;
    }
    const kept = rolls.filter((r) => !r.dropped);
    const sum = kept.reduce((acc, r) => acc + r.value, 0);
    total += g.sign * sum;
    if (g.sides === 20 && kept.length === 1 && natural == null) natural = kept[0].value;
    return { sides: g.sides, sign: g.sign, rolls, sum };
  });

  const isD20 = ['check', 'save', 'attack', 'death', 'initiative'].includes(plan.kind);
  return {
    ...plan,
    terms,
    total,
    natural: isD20 ? natural : null,
    critical: isD20 && natural === 20,
    fumble: isD20 && natural === 1,
    at: Date.now(),
  };
}

/** Une la tirada base con un bonus "+7" o "-1" en una fórmula legible. */
export function withBonus(dice, bonus) {
  if (!bonus) return dice;
  return `${dice} ${bonus > 0 ? '+' : '-'} ${Math.abs(bonus)}`;
}

/** Fórmula de la bandeja: { 20: 2, 6: 1 }, modificador 3 → "2d20 + 1d6 + 3". */
export function poolFormula(pool, modifier = 0) {
  const dice = STANDARD_DICE.filter((s) => pool[s] > 0).map((s) => `${pool[s]}d${s}`);
  if (!dice.length && !modifier) return '';
  return withBonus(dice.join(' + ') || '0', modifier);
}
