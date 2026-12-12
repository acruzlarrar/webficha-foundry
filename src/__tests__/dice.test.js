import { describe, it, expect } from 'vitest';
import { planRoll, resolveRoll, randomValues, poolFormula, withBonus } from '../lib/dice/roll.js';

describe('planRoll', () => {
  it('convierte fórmulas en grupos de dados y bonus fijo', () => {
    const plan = planRoll({ formula: '1d12 + 6', kind: 'damage' });
    expect(plan.dice).toEqual([{ sides: 12, qty: 1, sign: 1 }]);
    expect(plan.flat).toBe(6);
    expect(plan.notation).toBe('1d12+6');
  });

  it('con ventaja tira 2d20 y se queda el mayor', () => {
    const plan = planRoll({ formula: '1d20 + 7', kind: 'save', mode: 1 });
    expect(plan.dice[0].qty).toBe(2);
    const result = resolveRoll(plan, [{ sides: 20, value: 4 }, { sides: 20, value: 17 }]);
    expect(result.total).toBe(24);
    expect(result.terms[0].rolls.map((r) => r.dropped)).toEqual([true, false]);
    expect(result.natural).toBe(17);
  });

  it('con desventaja se queda el menor', () => {
    const plan = planRoll({ formula: '1d20+2', kind: 'check', mode: -1 });
    const result = resolveRoll(plan, [{ sides: 20, value: 20 }, { sides: 20, value: 3 }]);
    expect(result.total).toBe(5);
    expect(result.critical).toBe(false);
  });

  it('el modo no afecta a tiradas sin un único d20', () => {
    expect(planRoll({ formula: '2d6', mode: 1 }).mode).toBe(0);
  });

  it('detecta 20 y 1 naturales solo en tiradas de d20', () => {
    const attack = resolveRoll(planRoll({ formula: '1d20+9', kind: 'attack' }), [{ sides: 20, value: 20 }]);
    expect(attack.critical).toBe(true);
    const fumble = resolveRoll(planRoll({ formula: '1d20+9', kind: 'attack' }), [{ sides: 20, value: 1 }]);
    expect(fumble.fumble).toBe(true);
    const damage = resolveRoll(planRoll({ formula: '1d20', kind: 'damage' }), [{ sides: 20, value: 20 }]);
    expect(damage.critical).toBe(false);
  });

  it('suma varios grupos y resta dados negativos', () => {
    const plan = planRoll({ formula: '2d6 + 1d4 - 1d4 + 2', kind: 'damage' });
    expect(plan.notation).toBe('2d6+2');
    const result = resolveRoll(planRoll({ formula: '2d6 + 1d8 + 2' }), [
      { sides: 8, value: 5 },
      { sides: 6, value: 3 },
      { sides: 6, value: 6 },
    ]);
    expect(result.total).toBe(16);
  });

  it('rechaza fórmulas imposibles', () => {
    expect(() => planRoll({ formula: '2d6 +' })).toThrow();
  });

  it('randomValues respeta el rango de cada dado', () => {
    const plan = planRoll({ formula: '20d6' });
    const values = randomValues(plan);
    expect(values).toHaveLength(20);
    expect(values.every((v) => v.value >= 1 && v.value <= 6)).toBe(true);
  });
});

describe('fórmulas auxiliares', () => {
  it('poolFormula y withBonus', () => {
    expect(poolFormula({ 20: 2, 6: 1 }, 3)).toBe('1d6 + 2d20 + 3');
    expect(poolFormula({}, 0)).toBe('');
    expect(withBonus('1d20', -1)).toBe('1d20 - 1');
    expect(withBonus('1d20', 0)).toBe('1d20');
  });
});
