import { describe, it, expect } from 'vitest';
import { applyEffects, changeType } from '../lib/foundry/effects.js';

const fx = (changes) => [{ effect: { system: { changes } } }];

describe('applyEffects', () => {
  it('soporta type en texto y mode numérico', () => {
    expect(changeType({ type: 'override' })).toBe('override');
    expect(changeType({ mode: 2 })).toBe('add');
    expect(changeType({ mode: 4 })).toBe('upgrade');
  });

  it('add sobre arrays, números y fórmulas', () => {
    const data = { system: { traits: { dr: { value: ['poison'] } }, bonuses: { mwak: { damage: '' } }, attributes: { movement: { walk: 30 } } } };
    applyEffects(data, fx([
      { key: 'system.traits.dr.value', value: 'fire', type: 'add' },
      { key: 'system.bonuses.mwak.damage', value: '+2', type: 'add' },
      { key: 'system.bonuses.mwak.damage', value: '1d4', mode: 2 },
      { key: 'system.attributes.movement.walk', value: '10', type: 'add' },
    ]));
    expect(data.system.traits.dr.value).toEqual(['poison', 'fire']);
    expect(data.system.bonuses.mwak.damage).toBe('+2 + 1d4');
    expect(data.system.attributes.movement.walk).toBe(40);
  });

  it('override, upgrade, downgrade y multiply', () => {
    const data = { system: { attributes: { ac: { calc: 'default' }, senses: { ranges: { darkvision: 60 } }, movement: { walk: 30, fly: 60 } } } };
    applyEffects(data, fx([
      { key: 'system.attributes.ac.calc', value: 'unarmoredBarb', mode: 5 },
      { key: 'system.attributes.senses.darkvision', value: 120, type: 'upgrade' },
      { key: 'system.attributes.movement.fly', value: 30, type: 'downgrade' },
      { key: 'system.attributes.movement.walk', value: 2, mode: 1 },
    ]));
    expect(data.system.attributes.ac.calc).toBe('unarmoredBarb');
    expect(data.system.attributes.senses.ranges.darkvision).toBe(120);
    expect(data.system.attributes.movement.fly).toBe(30);
    expect(data.system.attributes.movement.walk).toBe(60);
  });
});
