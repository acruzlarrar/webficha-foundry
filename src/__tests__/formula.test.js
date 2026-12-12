import { describe, it, expect } from 'vitest';
import { resolveFormula, evaluateDice, formatDice } from '../lib/foundry/formula.js';

const rollData = {
  prof: 3,
  mod: 2,
  abilities: { str: { mod: 4, value: 18 } },
  scale: { barbarian: { rages: 4, 'rage-damage': 2, 'brutal-strike': '1d10' } },
  classes: { barbarian: { levels: 6 } },
  details: { level: 6 },
  item: { level: 1 },
};

describe('resolveFormula', () => {
  it.each([
    ['@prof', 3],
    ['@scale.barbarian.rages', 4],
    ['+@scale.barbarian.rage-damage', 2],
    ['max(0, @abilities.str.mod - @mod)', 2],
    ['@abilities.str.value', 18],
    ['@classes.barbarian.levels * 2', 12],
    ['floor(@details.level / 4)', 1],
    ['25 + 5 * @item.level', 30],
    ['@mod-1', 1],
    ['', 0],
    ['2 + 1', 3],
    ['min(3, ceil(2.2)) + abs(-1) + round(0.6)', 5],
  ])('%s → %s', (formula, expected) => {
    expect(resolveFormula(formula, rollData)).toBe(expected);
  });

  it.each(['@desconocido', '2 +', 'alert(1)', 'constructor', 'constructor(1)', 'toString(1)', '1d6', '3 / 0', '(1'])('%s → null', (formula) => {
    expect(resolveFormula(formula, rollData)).toBeNull();
  });
});

describe('evaluateDice', () => {
  it('agrupa dados y modificadores', () => {
    expect(formatDice(evaluateDice('1d12 + 4 + 2 + @scale.barbarian.rage-damage', rollData))).toBe('1d12+8');
    expect(formatDice(evaluateDice('@scale.barbarian.brutal-strike + 1d10 + 1d6', rollData))).toBe('2d10+1d6');
    expect(formatDice(evaluateDice('1 + @mod', rollData))).toBe('3');
  });
});
