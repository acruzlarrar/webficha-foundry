import { describe, it, expect } from 'vitest';
import wizard from '../../fixtures/wizard-sample.json';
import braum from '../../fixtures/braum.json';
import { derive } from '../lib/foundry/derive.js';
import { isWizard, hasSpells, bookSpells, filterSpells, buildPages, parseSpellList, copyCost, rebuildCost, isPrepared } from '../lib/grimoire/spellbook.js';

const mage = derive(wizard);
const spells = bookSpells(mage);

describe('grimorio', () => {
  it('detecta la clase Wizard', () => {
    expect(isWizard(mage)).toBe(true);
    expect(isWizard(derive(braum))).toBe(false);
    expect(isWizard({ header: { classes: [{ name: 'Wizard' }] } })).toBe(true);
    expect(hasSpells(mage)).toBe(true);
  });

  it('cada conjuro trae escuela, duración y si está preparado', () => {
    const inv = spells.find((s) => s.name === 'Invisibility');
    expect(inv).toMatchObject({ schoolKey: 'ill', school: 'Illusion', duration: '1 hour', concentration: true, level: 2 });
    expect(isPrepared(inv)).toBe(true);
    expect(isPrepared(spells.find((s) => s.name === 'Minor Illusion'))).toBe(false); // los trucos no cuentan
  });

  it('filtra por escuela, nivel, preparados, rituales, concentración y texto', () => {
    expect(filterSpells(spells, { school: 'ill' }).map((s) => s.name)).toEqual(['Minor Illusion', 'Silent Image', 'Invisibility', 'Major Image']);
    expect(filterSpells(spells, { ritual: true }).map((s) => s.name)).toEqual(['Detect Magic', 'Find Familiar']);
    expect(filterSpells(spells, { level: 3, prepared: true }).map((s) => s.name)).toEqual(['Fireball', 'Major Image']);
    expect(filterSpells(spells, { concentration: true, query: 'image' }).map((s) => s.name)).toEqual(['Silent Image', 'Major Image']);
  });

  it('cada nivel empieza en su página con su índice', () => {
    const pages = buildPages(spells, 3);
    const chapters = pages.filter((p) => p.kind === 'chapter');
    expect(chapters.map((c) => c.level)).toEqual([0, 1, 2, 3, 4]);
    const first = chapters.find((c) => c.level === 1);
    expect(first.entries.map((e) => e.name)).toEqual(['Detect Magic', 'Find Familiar', 'Mage Armor', 'Silent Image']);
    // 4 conjuros de nivel 1 a 3 por página: dos páginas tras el capítulo.
    expect(first.entries.map((e) => e.page)).toEqual([first.number + 1, first.number + 1, first.number + 1, first.number + 2]);
    expect(pages.map((p) => p.number)).toEqual(pages.map((_, i) => i + 1));
  });
});

describe('calculadora de copiar conjuros', () => {
  it('lee listas pegadas con el nivel en distintos formatos', () => {
    expect(parseSpellList('Fireball, 3\nCounterspell (3)\n- Fly - level 3\n4 Greater Invisibility\nShield 1st\nLight (cantrip)\nMystery spell')).toEqual([
      { name: 'Fireball', level: 3 },
      { name: 'Counterspell', level: 3 },
      { name: 'Fly', level: 3 },
      { name: 'Greater Invisibility', level: 4 },
      { name: 'Shield', level: 1 },
      { name: 'Light', level: 0 },
      { name: 'Mystery spell', level: null },
    ]);
  });

  it('2 h y 50 GP por nivel, sin contar los que ya están en el libro', () => {
    const list = [
      { name: 'Fireball', level: 3 }, // ya está en el libro
      { name: 'Counterspell', level: 3 },
      { name: 'Shield', level: 1 },
      { name: 'Light', level: 0 }, // truco: no se copia
    ];
    const r = copyCost(list, spells);
    expect(r.items.find((s) => s.name === 'Fireball')).toMatchObject({ known: true, hours: 0, gold: 0 });
    expect(r.hours).toBe(8); // (3 + 1) × 2 h
    expect(r.gold).toBe(200); // (3 + 1) × 50 GP
    expect(r.days).toBe(1);
  });

  it('rehacer el libro: 1 h y 10 GP por nivel de cada conjuro', () => {
    const r = rebuildCost(spells);
    const levels = spells.filter((s) => s.level > 0).reduce((a, s) => a + s.level, 0); // 4×1 + 3×2 + 3×3 + 1×4 = 23
    expect(levels).toBe(23);
    expect(r).toMatchObject({ hours: 23, gold: 230, days: 3 });
  });
});
