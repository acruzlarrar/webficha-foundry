import { describe, it, expect } from 'vitest';
import { RARITIES, CATEGORIES, EXCLUDED_CATEGORIES, MINOR_PROPERTY, HOURS_PER_DAY } from '../lib/enchant/rules.js';
import { projectCost, progress, applyTimeskip, splitEvenly, allToOne, validateProject, toProject, knowsSpell } from '../lib/enchant/projects.js';

const ring = { id: 'r1', name: 'Silver Ring', type: 'equipment' };

describe('reglas', () => {
  it('la tabla de la DMG 2024', () => {
    expect(RARITIES.map((r) => [r.key, r.days, r.gold])).toEqual([
      ['common', 5, 50],
      ['uncommon', 10, 200],
      ['rare', 50, 2000],
      ['veryRare', 125, 20000],
      ['legendary', 250, 100000],
    ]);
    expect(HOURS_PER_DAY).toBe(8);
    expect(MINOR_PROPERTY).toEqual({ days: 1, gold: 25 });
  });

  it('pociones y pergaminos ni se ofrecen', () => {
    const keys = CATEGORIES.map((c) => c.key);
    for (const k of EXCLUDED_CATEGORIES) expect(keys).not.toContain(k);
    expect(keys).toContain('tattoo');
  });
});

describe('coste de un proyecto', () => {
  it('sale de la tabla y un consumible cuesta la mitad', () => {
    expect(projectCost({ rarity: 'rare', category: 'ring' })).toMatchObject({ daysTotal: 50, goldTotal: 2000, hoursTotal: 400 });
    expect(projectCost({ rarity: 'rare', category: 'ring', consumable: true })).toMatchObject({ daysTotal: 25, goldTotal: 1000 });
    expect(projectCost({ rarity: 'common', category: 'wondrous', consumable: true })).toMatchObject({ daysTotal: 3, goldTotal: 25 });
  });

  it('el ayudante reparte el tiempo, no el oro', () => {
    const solo = projectCost({ rarity: 'uncommon', category: 'wand' });
    const helped = projectCost({ rarity: 'uncommon', category: 'wand', helpers: 1 });
    expect(solo).toMatchObject({ daysTotal: 10, goldTotal: 200 });
    expect(helped).toMatchObject({ daysTotal: 5, goldTotal: 200, workers: 2 });
    expect(projectCost({ rarity: 'common', category: 'ring', helpers: 1 }).daysTotal).toBe(3); // 5 / 2 → 2,5 → 3
  });

  it('cada propiedad menor suma 1 día y 25 GP', () => {
    const two = ['glows', 'whispers'];
    expect(projectCost({ rarity: 'uncommon', category: 'ring', minorProperties: two })).toMatchObject({ daysTotal: 12, goldTotal: 250 });
    expect(projectCost({ category: 'minor', minorProperties: two })).toMatchObject({ daysTotal: 2, goldTotal: 50 });
  });

  it('los tatuajes cuestan por rareza como el resto', () => {
    expect(projectCost({ rarity: 'uncommon', category: 'tattoo' })).toMatchObject({ daysTotal: 10, goldTotal: 200 });
  });
});

describe('progreso y saltos de tiempo', () => {
  const projects = [
    { id: 'a', daysDone: 0, daysTotal: 10, status: 'planned' },
    { id: 'b', daysDone: 8, daysTotal: 10, status: 'in_progress' },
    { id: 'c', daysDone: 5, daysTotal: 5, status: 'done' },
  ];

  it('progress da días hechos, restantes y porcentaje', () => {
    expect(progress(projects[1])).toEqual({ done: 8, total: 10, remaining: 2, percent: 80, complete: false });
    expect(progress(projects[2]).complete).toBe(true);
  });

  it('el timeskip no pasa del total y devuelve lo que sobra', () => {
    const r = applyTimeskip(projects, { a: 4, b: 5, c: 3 }, 14, 123);
    expect(r.applied).toEqual({ a: 4, b: 2 });
    expect(r.used).toBe(6);
    expect(r.leftover).toBe(8); // 14 días: 6 usados; sobran los 3 de b que no cabían, los 3 del terminado y 2 sin repartir
    const [a, b, c] = r.projects;
    expect(a).toMatchObject({ daysDone: 4, status: 'in_progress' });
    expect(b).toMatchObject({ daysDone: 10, status: 'done', finishedAt: 123 });
    expect(c).toBe(projects[2]);
    expect(r.finished).toEqual(['b']);
  });

  it('a partes iguales y todo a uno respetan lo que falta', () => {
    expect(splitEvenly(projects, 6)).toEqual({ a: 4, b: 2, c: 0 });
    expect(splitEvenly(projects, 30)).toEqual({ a: 10, b: 2, c: 0 });
    expect(allToOne(projects, 'a', 30)).toEqual({ a: 10, b: 0, c: 0 });
    expect(allToOne(projects, 'c', 3)).toEqual({ a: 0, b: 0, c: 0 });
  });
});

describe('validación', () => {
  const base = { name: 'Ring of Quiet Steps', category: 'ring', rarity: 'uncommon', baseItem: ring, helpers: 0, minorProperties: [] };

  it('pociones y pergaminos se rechazan', () => {
    expect(validateProject({ ...base, category: 'potion' }).errors[0]).toMatch(/potions or scrolls/);
    expect(validateProject({ ...base, category: 'scroll' }).errors[0]).toMatch(/potions or scrolls/);
  });

  it('objeto base obligatorio salvo en los tatuajes', () => {
    expect(validateProject({ ...base, baseItem: null }).errors).toContain('Choose the item to enchant from the inventory.');
    expect(validateProject({ ...base, category: 'tattoo', baseItem: null }).errors).toEqual([]);
  });

  it('el conjuro que falta es un aviso, no un error', () => {
    const r = validateProject({ ...base, requiredSpell: 'Invisibility' }, { knownSpells: ['Mage Armor'] });
    expect(r.errors).toEqual([]);
    expect(r.warnings[0]).toMatch(/Invisibility/);
    expect(validateProject({ ...base, requiredSpell: 'invisibility' }, { knownSpells: [{ name: 'Invisibility' }] }).warnings).toEqual([]);
    expect(knowsSpell('Hechizo Ilusório', ['hechizo ilusorio'])).toBe(true);
  });

  it('respeta el número máximo de ayudantes', () => {
    expect(validateProject({ ...base, helpers: 2 }).errors[0]).toMatch(/At most 1 helper/);
    expect(validateProject({ ...base, helpers: 2 }, { maxHelpers: 2 }).errors).toEqual([]);
  });

  it('toProject guarda días y oro calculados; el tatuaje sin objeto base', () => {
    expect(toProject({ ...base, minorProperties: ['hums'] })).toMatchObject({ daysTotal: 11, goldTotal: 225, daysDone: 0, status: 'planned', baseItem: ring });
    expect(toProject({ ...base, category: 'tattoo', baseItem: ring }).baseItem).toBeNull();
  });
});

describe('propiedades menores de la DMG', async () => {
  const { OFFICIAL_MINOR_PROPERTIES, rollMinorProperty, asMinorProperty } = await import('../lib/enchant/minor-properties.js');

  it('la tabla d20 cubre del 1 al 19 sin huecos; el 20 es tirar dos veces', () => {
    const covered = OFFICIAL_MINOR_PROPERTIES.flatMap((p) => Array.from({ length: p.roll[1] - p.roll[0] + 1 }, (_, i) => p.roll[0] + i));
    expect(covered.sort((a, b) => a - b)).toEqual(Array.from({ length: 19 }, (_, i) => i + 1));
    expect(OFFICIAL_MINOR_PROPERTIES.map((p) => p.name)).not.toContain('Language');
  });

  it('tirar: un resultado normal da una propiedad; un 20 da dos distintas', () => {
    const seq = (...values) => {
      let i = 0;
      return () => values[i++] - 1; // rand(max) devuelve 0..max-1
    };
    expect(rollMinorProperty(seq(7)).properties.map((p) => p.name)).toEqual(['Harmonious']);
    const twice = rollMinorProperty(seq(20, 1, 20, 19));
    expect(twice.rolls).toEqual([20, 1, 20, 19]);
    expect(twice.properties.map((p) => p.name)).toEqual(['Beacon', 'Waterborne']);
    expect(asMinorProperty(OFFICIAL_MINOR_PROPERTIES[0])).toMatchObject({ id: 'dmg:beacon', name: 'Beacon', official: true });
  });

  it('cada propiedad menor elegida suma 1 día y 25 GP, también sobre un objeto ya mágico', () => {
    const props = OFFICIAL_MINOR_PROPERTIES.slice(0, 2).map(asMinorProperty);
    expect(projectCost({ category: 'minor', minorProperties: props })).toMatchObject({ daysTotal: 2, goldTotal: 50 });
  });
});
