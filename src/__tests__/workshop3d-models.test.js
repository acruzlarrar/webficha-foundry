import { describe, expect, it } from 'vitest';
import { gemColor, modelFor, projectModel, shelfItems } from '../lib/enchant/workshop3d/models.js';

describe('taller 3D: qué modelo representa cada objeto', () => {
  it('reconoce el objeto por el nombre, en inglés o en español', () => {
    expect(modelFor({ name: 'Dagger', type: 'weapon' })).toEqual({ id: 'dagger', kind: 'long' });
    expect(modelFor({ name: 'Daga élfica', type: 'weapon' }).id).toBe('dagger');
    expect(modelFor({ name: 'Greatsword', type: 'weapon' }).id).toBe('greatsword');
    expect(modelFor({ name: 'Light Crossbow', type: 'weapon' }).id).toBe('crossbow');
    expect(modelFor({ name: 'Quarterstaff', type: 'weapon' }).id).toBe('staff');
    expect(modelFor({ name: 'Bastón de roble', type: 'weapon' }).id).toBe('staff');
    expect(modelFor({ name: 'Silver Ring', type: 'equipment' })).toEqual({ id: 'ring', kind: 'ring' });
    expect(modelFor({ name: 'Amulet of the Moon', type: 'equipment' }).id).toBe('amulet');
  });

  it('las cotas de malla no se confunden con anillos', () => {
    expect(modelFor({ name: 'Ring Mail', type: 'equipment' }).id).toBe('armor');
    expect(modelFor({ name: 'Chain Mail', type: 'equipment' }).id).toBe('armor');
    expect(modelFor({ name: 'Leather Armor', type: 'equipment' }).id).toBe('armor_leather');
  });

  it('si el nombre no dice nada, decide por el tipo de dnd5e (de Foundry o de la ficha calculada)', () => {
    expect(modelFor({ name: 'Thing', type: 'weapon' }).id).toBe('sword');
    expect(modelFor({ name: 'Thing', type: 'equipment', system: { type: { value: 'shield' } } }).id).toBe('shield_round');
    expect(modelFor({ name: 'Thing', type: 'equipment', subtype: 'heavy' }).id).toBe('armor');
    expect(modelFor({ name: 'Thing', type: 'equipment', subtype: 'ring' }).kind).toBe('ring');
    expect(modelFor({ name: 'Thing', type: 'container' }).id).toBe('pouch');
    expect(modelFor({ name: 'Thing', type: 'loot' }).id).toBe('amulet');
    expect(modelFor(null).id).toBe('pouch');
  });

  it('los tatuajes llevan el frasquito de tinta, también como proyecto', () => {
    expect(modelFor({ name: 'Dagger' }, { tattoo: true }).id).toBe('vial_alt');
    expect(projectModel({ category: 'tattoo', baseItem: null }).id).toBe('vial_alt');
    expect(projectModel({ category: 'weapon', baseItem: { name: 'Longsword', type: 'weapon' } }).id).toBe('sword');
  });

  it('la estantería quita los consumibles y ordena por tipo y nombre', () => {
    const items = [
      { name: 'Potion of Healing', type: 'consumable' },
      { name: 'Silver Ring', type: 'equipment' },
      { name: 'Backpack', type: 'container' },
      { name: 'Dagger', type: 'weapon' },
      { name: 'Amulet', type: 'equipment' },
    ];
    expect(shelfItems(items).map((i) => i.name)).toEqual(['Dagger', 'Amulet', 'Silver Ring', 'Backpack']);
    expect(shelfItems(items, 2)).toHaveLength(2);
    expect(items[0].name).toBe('Potion of Healing'); // no cambia la lista original
  });

  it('cada propiedad menor tiene siempre el mismo color de gema', () => {
    expect(gemColor('dmg:beacon')).toBe(gemColor('dmg:beacon'));
    expect(gemColor('dmg:beacon')).toMatch(/^#[0-9a-f]{6}$/);
  });
});
