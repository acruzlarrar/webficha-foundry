import { describe, it, expect } from 'vitest';
import wizard from '../../fixtures/wizard-sample.json';
import { exportItem, exportFileName, enchantmentBlock } from '../lib/enchant/foundry-export.js';

const dagger = wizard.items.find((i) => i.name === 'Dagger');
const ring = wizard.items.find((i) => i.name === 'Silver Ring');
const project = {
  id: 'proj-1',
  name: 'Dagger of Echoes',
  baseItem: dagger,
  category: 'weapon',
  rarity: 'uncommon',
  attunement: true,
  effect: 'Whispers the last words it heard.\n\nOnce per day <it> repeats them.',
  minorProperties: [{ name: 'Hums softly', description: 'Hums when danger is near.' }],
  finishedAt: Date.UTC(2026, 11, 23),
};

describe('export a Foundry', () => {
  const item = exportItem(project, { enchanter: 'Mirela Vantis' });

  it('quita lo que identifica al objeto original', () => {
    expect(item._id).toBeUndefined();
    expect(item._stats).toBeUndefined();
    expect(item.ownership).toBeUndefined();
    expect(JSON.stringify(item)).not.toContain(dagger._id);
  });

  it('pone nombre, rareza (formato de dnd5e 6), mgc y sintonía', () => {
    expect(item.name).toBe('Dagger of Echoes');
    expect(item.system.rarities).toEqual(['uncommon']);
    expect(item.system.properties).toEqual(['fin', 'lgt', 'thr', 'mgc']);
    expect(item.system.attunement).toBe('required');
    expect(item.flags['character-codex']).toEqual({ projectId: 'proj-1', enchantedAt: '2026-12-23T00:00:00.000Z' });
  });

  it('conserva los datos del objeto base y añade el bloque del encantamiento', () => {
    expect(item.type).toBe('weapon');
    expect(item.system.damage).toEqual(dagger.system.damage);
    expect(item.system.mastery).toBe('nick');
    expect(item.system.description.value.startsWith(dagger.system.description.value)).toBe(true);
    expect(item.system.description.value).toContain('<h3>Enchantment</h3>');
    expect(item.system.description.value).toContain('&lt;it&gt;'); // el texto del usuario va escapado
    expect(item.system.description.value).toContain('<strong>Hums softly</strong>: Hums when danger is near.');
    expect(item.system.description.value).toContain('Enchanted by Mirela Vantis, 23 December 2026.');
    expect(dagger.system.properties).toEqual(['fin', 'lgt', 'thr']); // no toca el original
  });

  it('respeta el campo de rareza antiguo (dnd5e 5.x) y no duplica mgc', () => {
    const legacy = { ...ring, system: { ...ring.system, rarity: '', properties: ['mgc'] } };
    delete legacy.system.rarities;
    const out = exportItem({ ...project, baseItem: legacy, rarity: 'rare', attunement: false });
    expect(out.system.rarity).toBe('rare');
    expect(out.system.rarities).toBeUndefined();
    expect(out.system.properties).toEqual(['mgc']);
    expect(out.system.attunement).toBe('');
  });

  it('un tatuaje sale como objeto maravilloso nuevo', () => {
    const out = exportItem({ ...project, baseItem: null, category: 'tattoo', name: 'Starlit Tattoo', rarity: 'common' });
    expect(out).toMatchObject({ name: 'Starlit Tattoo', type: 'equipment', system: { rarities: ['common'], properties: ['mgc'] } });
  });

  it('solo propiedades menores: la rareza del objeto o común', () => {
    const out = exportItem({ ...project, rarity: null });
    expect(out.system.rarities).toEqual(['common']);
  });

  it('nombre de archivo y bloque sin efecto', () => {
    expect(exportFileName({ name: 'Anillo del Silencio' })).toBe('fvtt-Item-anillo-del-silencio.json');
    expect(enchantmentBlock({ minorProperties: [] }, { enchanter: '' })).toContain('an unknown hand');
  });
});
