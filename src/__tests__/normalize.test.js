import { describe, it, expect } from 'vitest';
import { normalize, SheetError } from '../lib/foundry/normalize.js';
import braum from '../../fixtures/braum.json';

describe('normalize', () => {
  it('acepta a Braum', () => {
    const actor = normalize(braum);
    expect(actor.id).toBe('Actor.b18q4TnUxZjNpHAT');
    expect(actor.items.length).toBeGreaterThan(10);
  });

  it.each([
    ['no es JSON', '{'],
    ['es un NPC', { ...braum, type: 'npc' }],
    ['es de otro sistema', { ...braum, _stats: { systemId: 'pf2e' } }],
    ['es un array', []],
  ])('rechaza si %s', (_, input) => {
    expect(() => normalize(input)).toThrow(SheetError);
  });
});
